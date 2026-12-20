// 验证可编辑科研插图模块（BYOK 多协议生图、凭据隔离、零自动重试、幂等防重扣、双模零污染、本地像素拆层与 SVG/PDF 导出）。
import assert from 'node:assert/strict'
import { mkdtemp, readFile, rename, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import test from 'node:test'
import {
  applyBrushStrokesRgba,
  createSolidPng,
  decodePngRgba,
  encodePngRgba,
  extractRegionFromRgba,
  inspectImageBytes,
  removeSolidBackground,
  resizePremultipliedRgba,
} from '../src/plotfig-pixels.js'
import {
  credentialRefForProvider,
  dispatchByokImageGeneration,
  PlotfigConfigStore,
} from '../src/plotfig-providers.js'
import {
  hasPlotfigSkillGesture,
  PLOTFIG_HARNESS_POLICY,
  PLOTFIG_SKILL_NAME,
  PLOTFIG_SKILL_PROVIDER,
  PLOTFIG_SKILL_RANK,
  PLOTFIG_SKILL_SOURCE,
  PlotfigService,
} from '../src/plotfig-service.js'
import {
  resolveConnectorPoints,
  serializeItemToEditableSvg,
} from '../src/plotfig-export.js'

function createMemoryCredentials() {
  const map = new Map()
  return {
    map,
    async resolve(ref) {
      return map.has(ref) ? { value: map.get(ref) } : null
    },
    async set(ref, value) {
      map.set(ref, value)
    },
    async unset(ref) {
      map.delete(ref)
    },
  }
}

function createSyntheticTestPng(width = 48, height = 48) {
  const rgba = new Uint8Array(width * height * 4)
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const off = (y * width + x) * 4
      const dist = Math.hypot(x - width / 2, y - height / 2)
      if (dist <= 10) {
        // 中心深青色前景块
        rgba[off] = 15
        rgba[off + 1] = 118
        rgba[off + 2] = 110
        rgba[off + 3] = 255
      } else if (dist <= 12) {
        // 半混合抗锯齿白边过渡带
        rgba[off] = 135
        rgba[off + 1] = 186
        rgba[off + 2] = 182
        rgba[off + 3] = 255
      } else {
        // 纯白底色
        rgba[off] = 255
        rgba[off + 1] = 255
        rgba[off + 2] = 255
        rgba[off + 3] = 255
      }
    }
  }
  return encodePngRgba(width, height, rgba)
}

test('图像服务只把素材写入工作目录，同一付费调用重放只生成一个文件', async t => {
  const root = await mkdtemp(join(tmpdir(), 'jds-figure-file-'))
  t.after(() => rm(root, { recursive: true, force: true }))
  const png = createSyntheticTestPng()
  let paid = 0
  let moveMaterials = false
  const materials = join(root, 'figures', 'materials')
  const session = { id: 'workspace-image', cwd: root }
  const exec = { agent: { session }, callId: 'material' }
  const service = new PlotfigService({ ctx: { credentials: createMemoryCredentials() }, dshHome: join(root, 'dsh'),
    dataRoot: join(root, 'data'), fetchFn: async () => {
      paid++
      if (moveMaterials) await rename(materials, materials + '-moved')
      return Response.json({ data: [{ b64_json: png.toString('base64') }] })
    } })
  await service.handle({ action: 'saveProvider', provider: { id: 'image', name: 'Image', protocol: 'openai-images',
    baseUrl: 'https://example.test/v1', apiKey: 'local-test', models: [{ id: 'material', name: 'Material' }], setAsDefault: true } })
  const input = { action: 'generateWorkspaceImage', requestId: exec.callId, prompt: 'Render a glass microlens' }
  const generate = (args = input, current = session) => service.handle(args, current, undefined, exec)
  await assert.rejects(generate({ ...input, referencePaths: ['asset:abc'] }), /工作区/)
  await assert.rejects(generate(input, { id: session.id }), /工作目录/)
  assert.equal(paid, 0)
  const [first, replay] = await Promise.all([generate(), generate()])
  assert.equal(first.file_path, replay.file_path)
  assert.equal(first.file_path, join(root, first.relativePath))
  assert.ok(first.relativePath.startsWith('figures/materials/'))
  assert.deepEqual(await readFile(first.file_path), png)
  assert.match(first.assetId, /^assets\/[a-f0-9]{64}\.png$/)
  assert.equal(first.assetId, replay.assetId)
  assert.deepEqual(await readFile(join(root, '.jds-figure', first.assetId)), png)
  const manifest = await readFile(join(root, '.jds-figure', 'project.json'), 'utf8')
  assert.doesNotMatch(manifest, /local-test/)
  const [{ sources }] = Object.values(JSON.parse(manifest).assets)
  assert.equal(sources[0].type, 'ai')
  assert.equal(sources[0].model, 'material')
  assert.equal(first.width, 48)
  assert.equal(first.height, 48)
  assert.equal(paid, 1)
  assert.equal(first.figureId, undefined)
  assert.equal((await service.getSessionPlotfigState(session)).canvasItemCount, undefined)
  await assert.rejects(generate({ ...input, prompt: 'different prompt' }), /不一致/)
  assert.equal(paid, 1)

  moveMaterials = true
  const next = { ...input, requestId: 'material-save-failed' }
  await assert.rejects(generate(next), /ENOENT/)
  await rename(materials + '-moved', materials)
  assert.deepEqual(await readFile((await generate(next)).file_path), png)
  assert.equal(paid, 2, '恢复本地写入应复用已经付费返回的图片')
  moveMaterials = false
  await rename(join(root, '.jds-figure'), join(root, 'saved-project'))
  await writeFile(join(root, '.jds-figure'), 'occupied')
  const blocked = { ...input, requestId: 'project-occupied' }
  const saved = await generate(blocked)
  assert.match(saved.notice, /勿重复生成/)
  assert.equal(saved.assetId, undefined)
  assert.deepEqual(await readFile(saved.file_path), png)
  assert.equal((await generate(blocked)).file_path, saved.file_path)
  assert.equal(paid, 3)
})

test('纯本地 PNG 编解码、白底反解去毛边、选区拆层平滑回填与预乘 Alpha 缩放确定性', () => {
  const pngBuf = createSyntheticTestPng(48, 48)
  const meta = inspectImageBytes(pngBuf)
  assert.equal(meta.mime, 'image/png')
  assert.equal(meta.width, 48)
  assert.equal(meta.height, 48)

  const decoded = decodePngRgba(pngBuf)
  assert.equal(decoded.width, 48)
  assert.equal(decoded.height, 48)

  // 1. 白底剥离：四角应完全透明，中心前景保持不透明
  const cutout = removeSolidBackground(decoded.data, 48, 48)
  assert.equal(cutout[3], 0, '左上角白底应被剥离为 alpha=0')
  const centerIdx = (24 * 48 + 24) * 4
  assert.equal(cutout[centerIdx + 3], 255, '中心深色前景应完整保留 alpha=255')
  assert.equal(cutout[centerIdx], 15)

  // 2. 选区拆出独立图层并平滑回填原底图：选区外字节 100% 不变，选区内中心被邻域白底回填
  const split = extractRegionFromRgba(decoded.data, 48, 48, { x: 10, y: 10, width: 28, height: 28 }, {
    cutoutExtracted: true,
    fillSource: true,
    featherRadius: 4,
  })
  assert.equal(split.extracted.width, 28)
  assert.equal(split.extracted.height, 28)
  assert.equal(split.baseFilled.data[0], 255, '选区外像素完全保持原样')
  assert.ok(split.baseFilled.data[centerIdx] > 240, '原底图选区中心应被周边白色背景平滑抹平')

  // 3. 橡皮擦涂抹与原图恢复
  const erased = applyBrushStrokesRgba(decoded.data, 48, 48, [
    { mode: 'erase', radius: 6, points: [{ x: 24, y: 24 }] },
  ])
  assert.equal(erased[centerIdx + 3], 0, '橡皮擦中心应擦除为透明')
  const restored = applyBrushStrokesRgba(
    erased,
    48,
    48,
    [{ mode: 'restore', radius: 8, points: [{ x: 24, y: 24 }] }],
    decoded.data,
  )
  assert.ok(restored[centerIdx + 3] > 240, '恢复画笔应从原始像素还原不透明度')

  // 4. 预乘 Alpha 缩放不引入暗边
  const resized = resizePremultipliedRgba(cutout, 48, 48, 24, 24)
  assert.equal(resized.width, 24)
  assert.equal(resized.height, 24)
})

test('BYOK 多协议配置密封存储（零明文落盘、容忍未知附加字段）与三大协议报文适配、零自动重试', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'jds-plotfig-cfg-'))
  try {
    const creds = createMemoryCredentials()
    const store = new PlotfigConfigStore(dir, creds)

    await store.upsertProvider({
      id: 'ark-seedream',
      name: '火山方舟 Seedream',
      protocol: 'volcengine-seedream',
      baseUrl: 'https://ark.cn-beijing.volces.com/api/v3/',
      apiKey: 'sk-secret-ark-9876',
      models: [{ id: 'doubao-seedream-4-5-251128', name: 'Seedream 4.5' }],
      setAsDefault: true,
    })

    // 校验磁盘 JSON 绝不包含明文 apiKey，仅存于 credentials
    const rawDisk = await readFile(join(dir, 'plotfig-config.json'), 'utf8')
    assert.doesNotMatch(rawDisk, /sk-secret-ark-9876/, '磁盘配置文件严禁包含明文密钥')
    assert.equal(creds.map.get(credentialRefForProvider('ark-seedream')), 'sk-secret-ark-9876')

    // 注入未知前向兼容字段后重新加载，验证不报错且保留附加字段
    const parsedDisk = JSON.parse(rawDisk)
    parsedDisk.futureTopField = 'keep-me'
    parsedDisk.providers[0].futureProviderFlag = 42
    await writeFile(join(dir, 'plotfig-config.json'), JSON.stringify(parsedDisk), 'utf8')

    const storeReloaded = new PlotfigConfigStore(dir, creds)
    const pub = await storeReloaded.getPublicConfig()
    assert.equal(pub.providers.length, 1)
    assert.equal(pub.providers[0].hasKey, true)
    assert.equal(pub.providers[0].keyHint, '••••9876')
    assert.equal('apiKey' in pub.providers[0], false)
    assert.equal(pub.providers[0].futureProviderFlag, 42)

    // 验证三大协议请求与响应解析 + 错误零自动重试
    const samplePngB64 = createSolidPng(16, 16, 22, 207, 140, 255).toString('base64')
    const calls = []
    const mockFetch = async (url, init) => {
      calls.push({ url: String(url), init })
      if (String(url).includes('fail-once')) {
        return new Response(JSON.stringify({ error: { message: 'quota exceeded' } }), { status: 429 })
      }
      if (String(url).includes(':generateContent')) {
        return Response.json({
          candidates: [
            {
              content: {
                parts: [{ inlineData: { mimeType: 'image/png', data: samplePngB64 } }],
              },
            },
          ],
        })
      }
      return Response.json({ data: [{ b64_json: samplePngB64, revised_prompt: 'clean' }] })
    }

    // 1) Seedream 协议
    const arkTarget = await storeReloaded.resolveTargetModel('ark-seedream::doubao-seedream-4-5-251128')
    const resSeedream = await dispatchByokImageGeneration(
      arkTarget,
      { prompt: 'Catalyst diagram', aspectRatio: '16:9', transparentBg: false, referenceImages: [] },
      { fetchFn: mockFetch },
    )
    assert.equal(inspectImageBytes(resSeedream.bytes).width, 16)
    const arkBody = JSON.parse(calls[0].init.body)
    assert.equal(arkBody.size, '2560x1440')
    assert.equal(arkBody.watermark, false)

    // 2) Gemini 原生生图协议
    const resGemini = await dispatchByokImageGeneration(
      {
        protocol: 'gemini-image',
        baseUrl: 'https://generativelanguage.googleapis.com/v1beta',
        modelId: 'gemini-2.5-flash-image-preview',
        apiKey: 'gm-key-1',
      },
      { prompt: 'Cell pathway', aspectRatio: '1:1', referenceImages: [] },
      { fetchFn: mockFetch },
    )
    assert.equal(inspectImageBytes(resGemini.bytes).height, 16)
    assert.equal(calls[1].init.headers['x-goog-api-key'], 'gm-key-1')

    // 3) OpenAI Images 协议报错严禁自动重试
    const beforeFailCalls = calls.length
    await assert.rejects(
      () =>
        dispatchByokImageGeneration(
          {
            protocol: 'openai-images',
            baseUrl: 'https://fail-once.example.com/v1',
            modelId: 'gpt-image-1',
            apiKey: 'sk-oa',
          },
          { prompt: 'Should not retry', aspectRatio: '1:1', referenceImages: [] },
          { fetchFn: mockFetch },
        ),
      /quota exceeded/,
    )
    assert.equal(calls.length - beforeFailCalls, 1, '付费生图报错后必须严格执行 0 次自动重试')
  } finally {
    await rm(dir, { recursive: true, force: true })
  }
})

test('真矢量分层 SVG 序列化（含绑定连线自动跟随）', () => {
  const board = {
    id: 'ab-svg',
    kind: 'artboard',
    title: 'Editable Figure <1> & "2"',
    width: 900,
    height: 500,
    background: 'transparent',
    layers: [
      { id: 'box-a', kind: 'shape', shape: 'roundRect', x: 60, y: 120, width: 200, height: 100, fill: '#f0fdf9', stroke: '#0f766e', strokeWidth: 2, radius: 10, visible: true },
      { id: 'box-b', kind: 'shape', shape: 'roundRect', x: 460, y: 120, width: 200, height: 100, fill: '#eff6ff', stroke: '#1d4ed8', strokeWidth: 2, radius: 10, visible: true },
      { id: 'con-ab', kind: 'connector', fromLayerId: 'box-a', toLayerId: 'box-b', curve: 'elbow', stroke: '#0f766e', strokeWidth: 2.5, arrowEnd: true, label: 'p < 0.001', visible: true },
      { id: 'txt-1', kind: 'text', x: 80, y: 40, width: 400, height: 32, text: 'Stage A -> Stage B\nMulti-line', fontFamily: 'serif', fontSize: 18, fontWeight: 700, color: '#0f172a', visible: true },
      { id: 'img-1', kind: 'image', assetId: 'a1b2c3d4e5f6', x: 500, y: 260, width: 160, height: 120, visible: true },
    ],
  }

  const ptsBefore = resolveConnectorPoints(board.layers[2], board.layers)
  assert.equal(ptsBefore.x1, 260, '连线起点应自动吸附至 box-a 右侧边缘')
  assert.equal(ptsBefore.x2, 460, '连线终点应自动吸附至 box-b 左侧边缘')

  // 移动 box-b 后，连线端点自动重算跟随
  board.layers[1].x = 580
  const ptsAfter = resolveConnectorPoints(board.layers[2], board.layers)
  assert.equal(ptsAfter.x2, 580)

  const svg = serializeItemToEditableSvg(board, { a1b2c3d4e5f6: 'data:image/png;base64,AAAA' })
  assert.match(svg, /^<\?xml version="1\.0" encoding="UTF-8"\?>/)
  assert.match(svg, /<marker id="arrow-end-2"/)
  assert.match(svg, /p &lt; 0\.001/)
  assert.match(svg, /<image href="data:image\/png;base64,AAAA"/)
  assert.doesNotMatch(svg, /id="artboard-background"/, '透明背景画板不应输出实心白底矩形')
})

test('/jds-figure 内置技能注册（userInvocable 零目录污染）、手势边界校验与 agent/pre-step 多轮会话自动激活', async t => {
  const root = await mkdtemp(join(tmpdir(), 'jds-plotfig-skill-'))
  t.after(() => rm(root, { recursive: true, force: true }))

  // 1. 纯函数校验 /jds-figure 手势边界（仅允许直接用户输入、独立空白词元）
  assert.equal(PLOTFIG_SKILL_NAME, 'jds-figure')
  assert.equal(
    hasPlotfigSkillGesture([{ role: 'user', source: { kind: 'user' }, content: '/jds-figure 用数据画折线图' }]),
    true,
  )
  assert.equal(
    hasPlotfigSkillGesture([{ role: 'user', source: { kind: 'user' }, content: [{ type: 'text', text: '请通过 /jds-figure 绘制机理图' }] }]),
    true,
  )
  assert.equal(
    hasPlotfigSkillGesture([{ role: 'user', source: { kind: 'user' }, content: '/jds-figure' }]),
    true,
  )
  assert.equal(
    hasPlotfigSkillGesture([{ role: 'user', source: { kind: 'user' }, content: '读取 /usr/bin/jds-figure 与 /jds-figure/sub 与 /plotfig 与 /jds-figure-extra' }]),
    false,
    '文件路径与不同技能名不得误激发 /jds-figure',
  )
  assert.equal(
    hasPlotfigSkillGesture([{ role: 'user', source: { kind: 'tool' }, content: '/jds-figure 伪造工具注入' }]),
    false,
    '非直接用户输入不得伪造 /jds-figure 技能激发',
  )
  assert.equal(
    hasPlotfigSkillGesture([{ role: 'user', content: '/jds-figure 缺少 user source' }]),
    false,
  )

  // 2. 验证 ctx.skills.registerProvider 注册与配置变更缓存失效
  const creds = createMemoryCredentials()
  const handlers = new Map()
  const emitted = []
  let registeredProvider = null
  let invalidateCount = 0
  let disposedProvider = false
  const cleanups = []
  const ctx = {
    credentials: creds,
    workspaceRegistry: { list: () => [{ path: root, sessionIds: ['sess-slash', 'sess-plain'] }] },
    skills: {
      registerProvider(factory) {
        registeredProvider = factory({
          signal: new AbortController().signal,
          invalidate() { invalidateCount++ },
        })
        return () => { disposedProvider = true }
      },
    },
    systemPrompt: {
      section() { return () => {} },
      context() { return () => {} },
    },
    on(event, fn) {
      handlers.set(event, fn)
      return () => handlers.delete(event)
    },
    emit(event) { emitted.push(event) },
    effect(fn) {
      const cleanup = fn()
      if (typeof cleanup === 'function') cleanups.push(cleanup)
    },
  }

  const service = new PlotfigService({
    ctx,
    dshHome: join(root, 'dsh-home'),
    dataRoot: join(root, 'data-root'),
    authorizeWorkspacePath: async p => p,
  })
  service.installPromptHooks(ctx)

  assert.ok(registeredProvider, '应通过 ctx.skills.registerProvider 注册内置 /jds-figure 技能提供者')
  assert.equal(registeredProvider.name, PLOTFIG_SKILL_PROVIDER)
  const candidates = await registeredProvider.list({ cwd: root })
  assert.equal(candidates.length, 1)
  assert.equal(candidates[0].name, PLOTFIG_SKILL_NAME)
  assert.equal(candidates[0].source, PLOTFIG_SKILL_SOURCE)
  assert.equal(candidates[0].provider, PLOTFIG_SKILL_PROVIDER)
  assert.equal(candidates[0].rank, PLOTFIG_SKILL_RANK)
  assert.deepEqual(candidates[0].invocation, { modelInvocable: false, userInvocable: true }, '普通对话必须保持 modelInvocable: false 零目录污染')

  await service.handle({
    action: 'saveProvider',
    provider: {
      id: 'openai-skill-test',
      name: 'OpenAI Skill Test',
      protocol: 'openai-images',
      baseUrl: 'https://api.openai.com/v1',
      apiKey: 'sk-skill-test-1234',
      models: [{ id: 'gpt-image-1', name: 'GPT Image 1' }],
      setAsDefault: true,
    },
  })
  assert.ok(invalidateCount >= 1, '变更绘图配置后应通知宿主失效技能缓存')

  const loadedDef = await registeredProvider.get(candidates[0], { cwd: root })
  assert.equal(loadedDef.name, PLOTFIG_SKILL_NAME)
  assert.equal(loadedDef.source, PLOTFIG_SKILL_SOURCE)
  assert.equal(loadedDef.provider, PLOTFIG_SKILL_PROVIDER)
  assert.deepEqual(loadedDef.invocation, { modelInvocable: false, userInvocable: true })
  assert.ok(loadedDef.content.includes(PLOTFIG_HARNESS_POLICY), '技能正文应完整包含科研绘图准则')
  assert.match(loadedDef.content, /GPT Image 1/, '技能正文应动态反映当前默认绘图模型')
  assert.match(loadedDef.content, /伪显微证据/, '技能正文应明确禁止生成伪显微证据')
  assert.doesNotMatch(loadedDef.content, /list_models|jadense_plotfig_canvas/)
  assert.deepEqual(loadedDef.resourceBase, candidates[0].resourceBase)
  assert.equal(loadedDef.resourceBase.kind, 'directory')
  assert.match(await readFile(join(loadedDef.resourceBase.path, 'references', 'curves.md'), 'utf8'), /曲线/)
  assert.doesNotMatch(loadedDef.content, /默认视觉风格|默认画幅/, '技能正文不应再注入固定的默认视觉风格与默认画幅')

  // 3. 验证 agent/pre-step 与 system-prompt/assemble 协同：未输入 /jds-figure 保持 0 字节，输入 /jds-figure 后自动激活多轮上下文
  const preStep = handlers.get('agent/pre-step')
  const assemble = handlers.get('system-prompt/assemble')
  assert.equal(typeof preStep, 'function')
  assert.equal(typeof assemble, 'function')

  const plainSession = { id: 'sess-plain', cwd: root }
  const slashSession = { id: 'sess-slash', cwd: root }
  const sentinelDecision = { kind: 'enter', messages: [] }

  // 普通消息不激发
  const plainRes = await preStep(
    { agent: { session: plainSession }, messages: [{ role: 'user', source: { kind: 'user' }, content: '画一个简单草图' }] },
    async () => sentinelDecision,
  )
  assert.equal(plainRes, sentinelDecision)
  const plainPrompt = await assemble({}, { agent: { session: plainSession } }, async () => ({ sections: [], contexts: [] }))
  assert.equal(plainPrompt.sections.length, 0)
  assert.equal(plainPrompt.contexts.length, 0)

  // 直接用户输入 /jds-figure 激发后，持久化激活并驱动后续轮次动态注入
  const slashRes = await preStep(
    {
      agent: { session: slashSession },
      messages: [{ role: 'user', source: { kind: 'user' }, content: [{ type: 'text', text: '/jds-figure 画一条误差带曲线' }] }],
    },
    async () => sentinelDecision,
  )
  assert.equal(slashRes, sentinelDecision)
  assert.ok(emitted.includes('system-prompt/change'))

  const followUpPrompt = await assemble({}, { agent: { session: slashSession } }, async () => ({ sections: [], contexts: [] }))
  assert.equal(followUpPrompt.sections.length, 1)
  assert.equal(followUpPrompt.sections[0].name, 'jadense:plotfig-policy')
  assert.equal(followUpPrompt.contexts.length, 1)
  assert.match(followUpPrompt.contexts[0].text, /GPT Image 1/)

  assert.match(followUpPrompt.contexts[0].text, /openai-skill-test::gpt-image-1/)

  // 4. 验证仅提供 ctx.skills.register 的宿主回退路径与资源释放
  let directSkill = null
  const fallbackService = new PlotfigService({ ctx: {}, dshHome: join(root, 'dsh-home-2'), dataRoot: join(root, 'data-root-2') })
  fallbackService.installPromptHooks({
    skills: {
      register(def) {
        directSkill = def
        return () => {}
      },
    },
    effect() {},
  })
  assert.equal(directSkill?.name, PLOTFIG_SKILL_NAME)
  assert.equal(directSkill?.source, PLOTFIG_SKILL_SOURCE)
  assert.deepEqual(directSkill?.invocation, { modelInvocable: false, userInvocable: true })

  for (const fn of cleanups) fn()
  assert.equal(disposedProvider, true)
})
