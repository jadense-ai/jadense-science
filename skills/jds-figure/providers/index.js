import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { asset, hash, json, local, write } from '../engine/storage.js'
import { dispatchByokImageGeneration, PLOTFIG_ASPECT_RATIOS } from './protocols.js'

const ratios = Object.values(PLOTFIG_ASPECT_RATIOS)
export const capabilities = {
  native: { text: true, references: 'host', mask: 'host', transparent: 'host', sizes: 'host' },
  'openai-images': {
    text: true,
    references: 4,
    mask: true,
    transparent: true,
    sizes: [...new Set(ratios.map((r) => r.openaiSize))],
  },
  'volcengine-seedream': {
    text: true,
    references: 6,
    mask: false,
    transparent: false,
    sizes: ratios.map((r) => r.seedreamSize),
  },
  'gemini-image': { text: true, references: 6, mask: false, transparent: false, sizes: ratios.map((r) => r.id) },
}
export async function generate(dir, params, { native, target, fetchFn } = {}) {
  const protocol = native ? 'native' : target?.protocol
  if (!Object.hasOwn(capabilities, protocol))
    throw Error('No image provider. Use a vector, a scene or an existing image.')
  const { prompt, refs = [], mask, transparent = false, ratio = '1:1', requestId } = params
  const spec = capabilities[protocol]
  const plain =
    !native &&
    (/^(dall-e|imagen-)/i.test(target.modelId) ||
      (protocol === 'openai-images' && !/^gpt-image/i.test(target.modelId)))
  if (
    !prompt ||
    !Object.hasOwn(PLOTFIG_ASPECT_RATIOS, ratio) ||
    refs.length > (plain ? 0 : spec.references) ||
    (mask && (!spec.mask || !refs.length)) ||
    (transparent && (!spec.transparent || plain))
  )
    throw Error('Unsupported generation parameters')
  // A cache path is mutable. Archive the exact reference image before keying a request.
  const archive = (p) =>
    p?.startsWith('cache/')
      ? asset(dir, readFileSync(local(dir, p)), p.split('/').at(-1), { type: 'reference' })
      : p
  const request = {
    protocol,
    model: target?.modelId,
    prompt,
    refs: refs.map(archive),
    mask: archive(mask),
    transparent,
    ratio,
  }
  const key = hash(JSON.stringify(requestId || request)),
    path = local(dir, 'requests/' + key + '.json')
  if (existsSync(path)) {
    const old = json(path)
    if (old.status === 'done' && JSON.stringify(old.request) === JSON.stringify(request)) return old
    throw Error('Request already recorded. Check billing before explicitly starting a different request.')
  }
  const read = (p) => {
    if (!p.startsWith('assets/') && !p.startsWith('cache/')) throw Error('Use a project image')
    return readFileSync(local(dir, p))
  }
  const referenceImages = request.refs.map((path) => {
    const bytes = read(path),
      mime = 'image/' + path.split('.').pop().replace('jpg', 'jpeg')
    if (!/^image\/(png|webp|jpeg)$/.test(mime)) throw Error('Render references to PNG first')
    return { mime, bytes, dataUrl: 'data:' + mime + ';base64,' + bytes.toString('base64') }
  })
  const input = {
    prompt,
    referenceImages,
    mask: request.mask && read(request.mask),
    transparentBg: transparent,
    aspectRatio: ratio,
  }
  writeFileSync(path, JSON.stringify({ request, status: 'pending' }), { flag: 'wx', flush: true })
  try {
    const result = native ? await native(input) : await dispatchByokImageGeneration(target, input, { fetchFn })
    const { bytes, usage, cost, revisedPrompt } = result
    if (!bytes || bytes.length > 64 * 1024 * 1024) throw Error('Invalid image size')
    const ext =
      bytes.toString('ascii', 1, 4) === 'PNG'
        ? 'png'
        : bytes[0] === 255 && bytes[1] === 216
          ? 'jpeg'
          : bytes.toString('ascii', 8, 12) === 'WEBP'
            ? 'webp'
            : null
    if (!ext) throw Error('Invalid image')
    const source = { type: 'ai', ...request, usage, cost, revisedPrompt }
    const record = { request, status: 'done', usage, cost, path: asset(dir, bytes, 'generated.' + ext, source) }
    write(path, record)
    return record
  } catch (e) {
    write(path, { request, status: 'failed' })
    throw e
  }
}
