const MAX_IMAGE_BYTES = 64 * 1024 * 1024
const GENERATE_TIMEOUT_MS = 120_000
export const PLOTFIG_ASPECT_RATIOS = {
  '16:9': {
    id: '16:9',
    label: '16:9 横版总览',
    width: 1536,
    height: 1024,
    openaiSize: '1536x1024',
    dalleSize: '1792x1024',
    seedreamSize: '2560x1440',
  },
  '4:3': {
    id: '4:3',
    label: '4:3 期刊插图',
    width: 1440,
    height: 1080,
    openaiSize: '1536x1024',
    dalleSize: '1024x1024',
    seedreamSize: '2304x1728',
  },
  '1:1': {
    id: '1:1',
    label: '1:1 方幅子图',
    width: 1024,
    height: 1024,
    openaiSize: '1024x1024',
    dalleSize: '1024x1024',
    seedreamSize: '2048x2048',
  },
  '3:4': {
    id: '3:4',
    label: '3:4 竖版单栏',
    width: 1024,
    height: 1365,
    openaiSize: '1024x1536',
    dalleSize: '1024x1792',
    seedreamSize: '1728x2304',
  },
}

export async function readLimitedBytes(response, maxBytes = MAX_IMAGE_BYTES) {
  const contentLen = Number(response.headers?.get?.('content-length') || 0)
  if (contentLen > maxBytes) {
    throw new Error(`返回图像体积超出安全上限（${Math.round(maxBytes / (1024 * 1024))} MB）。`)
  }
  if (!response.body || typeof response.body.getReader !== 'function') {
    const ab = await response.arrayBuffer()
    if (ab.byteLength > maxBytes) {
      throw new Error(`返回图像体积超出安全上限（${Math.round(maxBytes / (1024 * 1024))} MB）。`)
    }
    return Buffer.from(ab)
  }
  const reader = response.body.getReader()
  const chunks = []
  let total = 0
  while (true) {
    const { done, value } = await reader.read()
    if (done) break
    if (value) {
      total += value.byteLength
      if (total > maxBytes) {
        await reader.cancel().catch(() => {})
        throw new Error(`返回图像体积超出安全上限（${Math.round(maxBytes / (1024 * 1024))} MB）。`)
      }
      chunks.push(Buffer.from(value))
    }
  }
  return Buffer.concat(chunks, total)
}

function parseDataUrlBytes(dataUrl) {
  const m = String(dataUrl || '').match(/^data:(image\/[a-zA-Z0-9.+-]+);base64,([\s\S]+)$/)
  if (!m) return null
  return {
    mime: m[1].toLowerCase(),
    bytes: Buffer.from(m[2].replace(/\s+/g, ''), 'base64'),
  }
}

async function extractOpenAiStyleImage(json, fetchFn, signal) {
  const item = Array.isArray(json?.data) ? json.data[0] : null
  if (!item) {
    throw new Error(json?.error?.message || '上游接口未返回有效的图像数据（data 为空）。')
  }
  if (typeof item.b64_json === 'string' && item.b64_json.trim()) {
    const cleanB64 = item.b64_json.replace(/^data:image\/[a-zA-Z0-9.+-]+;base64,/, '').replace(/\s+/g, '')
    return {
      bytes: Buffer.from(cleanB64, 'base64'),
      usage: json.usage, cost: json.cost, revisedPrompt: item.revised_prompt || '',
    }
  }
  if (typeof item.url === 'string' && item.url.startsWith('http')) {
    const dlResp = await fetchFn(item.url, { method: 'GET', signal })
    if (!dlResp.ok) {
      throw new Error(`拉取上游临时图像链接失败（HTTP ${dlResp.status}）。`)
    }
    return {
      bytes: await readLimitedBytes(dlResp),
      usage: json.usage, cost: json.cost, revisedPrompt: item.revised_prompt || '',
    }
  }
  throw new Error('上游生图响应既不含 b64_json 也不含可下载的 url。')
}

async function parseUpstreamError(resp) {
  try {
    const text = await resp.text()
    try {
      const parsed = JSON.parse(text)
      const msg = parsed?.error?.message || parsed?.message || text.slice(0, 240)
      return `上游生图接口返回错误（HTTP ${resp.status}）：${msg}`
    } catch {
      return `上游生图接口返回错误（HTTP ${resp.status}）：${text.slice(0, 200) || resp.statusText}`
    }
  } catch {
    return `上游生图接口返回错误（HTTP ${resp.status}）。`
  }
}

/**
 * 调用已解析的 BYOK 模型执行单次生图（严禁自动重试，确保计费确定性）。
 * @param {object} target - resolveTargetModel 返回的供应商与密钥对象
 * @param {object} params - { prompt, aspectRatio, transparentBg, referenceImages: [{ mime, bytes, dataUrl }] }
 * @param {object} options - { fetchFn, signal }
 */
export async function dispatchByokImageGeneration(target, params, options = {}) {
  const fetchFn = options.fetchFn || fetch
  const ratioSpec = PLOTFIG_ASPECT_RATIOS[params.aspectRatio] || PLOTFIG_ASPECT_RATIOS['16:9']
  const timeout = AbortSignal.timeout(GENERATE_TIMEOUT_MS)
  const signal = options.signal ? AbortSignal.any([timeout, options.signal]) : timeout
  const refs = Array.isArray(params.referenceImages) ? params.referenceImages : []

  if (target.protocol === 'volcengine-seedream') {
    const body = {
      model: target.modelId,
      prompt: params.prompt,
      size: ratioSpec.seedreamSize,
      response_format: 'b64_json',
      watermark: false,
    }
    if (refs.length === 1) {
      body.image = refs[0].dataUrl
    } else if (refs.length > 1) {
      body.image = refs.slice(0, 6).map(r => r.dataUrl)
    }

    const resp = await fetchFn(`${target.baseUrl}/images/generations`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${target.apiKey}`,
      },
      body: JSON.stringify(body),
      signal,
    })
    if (!resp.ok) throw new Error(await parseUpstreamError(resp))
    const json = await resp.json()
    return extractOpenAiStyleImage(json, fetchFn, signal)
  }

  if (target.protocol === 'gemini-image') {
    const isImagen = /^imagen-/i.test(target.modelId)
    if (isImagen) {
      const resp = await fetchFn(
        `${target.baseUrl}/models/${encodeURIComponent(target.modelId)}:predict`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'x-goog-api-key': target.apiKey,
          },
          body: JSON.stringify({
            instances: [{ prompt: params.prompt }],
            parameters: {
              sampleCount: 1,
              aspectRatio: ratioSpec.id,
            },
          }),
          signal,
        },
      )
      if (!resp.ok) throw new Error(await parseUpstreamError(resp))
      const json = await resp.json()
      const pred = json?.predictions?.[0]
      if (!pred?.bytesBase64Encoded) {
        throw new Error('Imagen 接口未返回图像字节。')
      }
      return {
        bytes: Buffer.from(pred.bytesBase64Encoded, 'base64'),
        revisedPrompt: '',
      }
    }

    const parts = [
      ...refs.slice(0, 6).map(r => ({
        inlineData: {
          mimeType: r.mime || 'image/png',
          data: r.bytes.toString('base64'),
        },
      })),
      { text: `${params.prompt}\nAspect ratio preference: ${ratioSpec.id}.` },
    ]
    const resp = await fetchFn(
      `${target.baseUrl}/models/${encodeURIComponent(target.modelId)}:generateContent`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-goog-api-key': target.apiKey,
        },
        body: JSON.stringify({
          contents: [{ role: 'user', parts }],
          generationConfig: {
            responseModalities: ['TEXT', 'IMAGE'],
          },
        }),
        signal,
      },
    )
    if (!resp.ok) throw new Error(await parseUpstreamError(resp))
    const json = await resp.json()
    const candParts = json?.candidates?.[0]?.content?.parts || []
    const imgPart = candParts.find(p => p?.inlineData?.data || p?.inline_data?.data)
    const inline = imgPart?.inlineData || imgPart?.inline_data
    if (!inline?.data) {
      const textMsg = candParts.map(p => p?.text).filter(Boolean).join(' ')
      throw new Error(textMsg ? `Gemini 未返回图像：${textMsg.slice(0, 180)}` : 'Gemini 响应中未找到 inlineData 图像内容。')
    }
    return {
      bytes: Buffer.from(String(inline.data).replace(/\s+/g, ''), 'base64'),
      usage: json.usageMetadata, cost: json.cost, revisedPrompt: candParts.map(p => p?.text).filter(Boolean).join('\n'),
    }
  }

  // 默认协议：openai-images（/images/generations，含参考图且使用 gpt-image 时优先走 /images/edits）
  const isGptImage = /^gpt-image/i.test(target.modelId)
  const isDalle = /^dall-e/i.test(target.modelId)
  const size = isGptImage ? ratioSpec.openaiSize : isDalle ? ratioSpec.dalleSize : '1024x1024'

  if (refs.length > 0 && isGptImage && typeof FormData === 'function' && typeof Blob === 'function') {
    const form = new FormData()
    form.append('model', target.modelId)
    form.append('prompt', params.prompt)
    form.append('size', size)
    if(params.mask) form.append('mask',new Blob([params.mask],{type:'image/png'}),'mask.png')
    if (params.transparentBg) form.append('background', 'transparent')
    refs.slice(0, 4).forEach((r, idx) => {
      form.append('image[]', new Blob([r.bytes], { type: r.mime || 'image/png' }), `ref-${idx + 1}.png`)
    })
    const resp = await fetchFn(`${target.baseUrl}/images/edits`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${target.apiKey}` },
      body: form,
      signal,
    })
    if (!resp.ok) throw new Error(await parseUpstreamError(resp))
    const json = await resp.json()
    return extractOpenAiStyleImage(json, fetchFn, signal)
  }

  const body = isGptImage
    ? {
        model: target.modelId,
        prompt: params.prompt,
        size,
        output_format: 'png',
        ...(params.transparentBg ? { background: 'transparent' } : {}),
      }
    : {
        model: target.modelId,
        prompt: params.prompt,
        n: 1,
        size,
        response_format: 'b64_json',
      }

  const resp = await fetchFn(`${target.baseUrl}/images/generations`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${target.apiKey}`,
    },
    body: JSON.stringify(body),
    signal,
  })
  if (!resp.ok) throw new Error(await parseUpstreamError(resp))
  const json = await resp.json()

  // 部分兼容网关若返回 data URL 也一并兼容
  if (typeof json?.data?.[0]?.url === 'string' && json.data[0].url.startsWith('data:image/')) {
    const parsed = parseDataUrlBytes(json.data[0].url)
    if (parsed) return { bytes: parsed.bytes, revisedPrompt: json.data[0].revised_prompt || '' }
  }
  return extractOpenAiStyleImage(json, fetchFn, signal)
}
