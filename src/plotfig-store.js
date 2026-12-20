// The two historical on-disk formats are read directly, including their original
// asset locations. Browsing an archive must never initialize or migrate it.
import { readFile, readdir } from 'node:fs/promises'
import { basename, join } from 'node:path'

const SAFE_CANVAS_ID = /^[a-zA-Z0-9_-]{3,110}$/
const SAFE_ASSET_ID = /^[a-f0-9]{12,64}$/i

function sessionToCanvasId(sessionId) {
  const cleaned = String(sessionId || '')
    .trim()
    .replace(/[^a-zA-Z0-9_-]+/g, '_')
    .slice(0, 84)
  if (!cleaned) return ''
  return `session-${cleaned}`
}

function assertSafeCanvasId(canvasId) {
  const id = String(canvasId || '').trim()
  if (!SAFE_CANVAS_ID.test(id)) {
    throw new Error('无效的旧版插图目录。')
  }
  return id
}

// Historical bitmaps may keep crop and size on the item, its only layer or the asset.
function archiveItem(raw, assets) {
  if (!raw || typeof raw !== 'object' || !raw.id) return null
  const layers = Array.isArray(raw.layers) ? raw.layers.filter(layer => layer?.id) : []
  const artboard = raw.kind === 'artboard' || layers.length > 1 ||
    layers.some(layer => layer.kind && layer.kind !== 'image')
  const width = Math.max(24, Math.round(Number(raw.width) || (artboard ? 1200 : 800)))
  const height = Math.max(24, Math.round(Number(raw.height) || (artboard ? 680 : 600)))
  if (artboard) {
    return { ...raw, kind: 'artboard', width, height, background: raw.background || '#ffffff', layers }
  }
  const base = layers[0]
  const assetId = raw.assetId || base?.assetId
  const asset = assets?.[assetId]
  return {
    ...raw, kind: 'image', width, height, layers, assetId,
    naturalWidth: raw.naturalWidth || base?.naturalWidth || asset?.width || width,
    naturalHeight: raw.naturalHeight || base?.naturalHeight || asset?.height || height,
    crop: raw.crop === undefined ? base?.crop : raw.crop,
    opacity: raw.opacity ?? base?.opacity ?? 1,
  }
}

async function readDocument(path) {
  try {
    return JSON.parse(await readFile(path, 'utf8'))
  } catch (error) {
    if (error.code === 'ENOENT' || error.code === 'EISDIR' || error instanceof SyntaxError) return null
    throw error
  }
}

async function directories(root) {
  try {
    const entries = await readdir(root, { withFileTypes: true })
    return entries.filter(e => e.isDirectory() && SAFE_CANVAS_ID.test(e.name)).map(e => e.name)
  } catch (error) {
    if (error.code === 'ENOENT') return []
    throw error
  }
}

function itemsOf(doc) {
  if (!Array.isArray(doc?.items)) return []
  return doc.items.map(item => archiveItem(item, doc.assets)).filter(Boolean)
}

function recordsOf(doc, figureId, canvasId) {
  const chains = new Map()
  for (const item of itemsOf(doc)) {
    const root = item.versionOf || item.id
    if (!chains.has(root)) chains.set(root, [])
    chains.get(root).push(item)
  }
  return Array.from(chains, ([root, chain]) => {
    const item = chain.findLast(it => !it.superseded) || chain.at(-1)
    const title = item.title || '未命名插图'
    return {
      id: (figureId ? 'figure-' + figureId : 'canvas-' + canvasId) + '::' + root,
      figureId, canvasId, itemId: item.id, item, title,
      updatedAt: item.updatedAt || doc.updatedAt || item.createdAt || doc.createdAt,
      versions: chain.map(({ id, title, createdAt }) => ({ id, title, createdAt })),
      searchableText: chain.flatMap(it => [it.title, it.prompt, it.modelLabel, it.sampleCaption,
        ...it.layers.map(l => l.text || l.label)]).filter(Boolean).join(' ').toLowerCase(),
    }
  })
}

export class PlotfigStore {
  constructor(dshHome) {
    const base = join(dshHome, 'jadense', 'plotfig')
    this.root = join(base, 'canvases')
    this.figuresRoot = join(base, 'figures')
    this.assetsRoot = join(base, 'assets')
  }

  canvasDir(id) {
    return join(this.root, assertSafeCanvasId(id))
  }

  async getFigure(id) {
    if (typeof id !== 'string' || !SAFE_CANVAS_ID.test(id)) return null
    return readDocument(join(this.figuresRoot, id, 'figure.json'))
  }

  async getVersion({ figureId, canvasId, itemId }) {
    const doc = figureId ? await this.getFigure(figureId)
      : await readDocument(join(this.canvasDir(canvasId), 'canvas.json'))
    const item = itemsOf(doc).find(it => it.id === itemId)
    if (!item) throw Error('未找到旧版插图的指定版本。')
    return item
  }

  async listRecords() {
    const records = []
    // v2 figures are global and can be detached from all sessions.
    for (const id of await directories(this.figuresRoot)) {
      const doc = await this.getFigure(id)
      records.push(...recordsOf(doc, id, doc?.origin?.canvasId || null))
    }
    for (const id of await directories(this.root)) {
      const doc = await readDocument(join(this.canvasDir(id), 'canvas.json'))
      if (!doc || Array.isArray(doc.figureRefs)) continue
      records.push(...recordsOf(doc, null, id))
    }
    records.sort((a, b) => String(b.updatedAt || '').localeCompare(String(a.updatedAt || '')))
    return { records, counts: { total: records.length } }
  }

  async linkedFigure(sessionId, key) {
    const id = sessionToCanvasId(sessionId)
    if (!id) return null
    const doc = await readDocument(join(this.canvasDir(id), 'canvas.json'))
    const figureId = doc?.svgFigureLinks?.[key]
    if (!figureId) return null
    const fig = await this.getFigure(figureId)
    const item = itemsOf(fig).findLast(it => !it.superseded)
    return item ? { figureId, title: item.title, status: 'existing' } : null
  }

  async readAssetBytes(canvasId, assetId) {
    const aId = String(assetId || '').trim().replace(/^asset:/, '').toLowerCase()
    if (!SAFE_ASSET_ID.test(aId)) {
      throw new Error('无效的图像资产 ID。')
    }
    const desc = await readDocument(join(this.assetsRoot, aId + '.json')).catch(() => null)
    if (desc?.filename) {
      try {
        const safeFile = basename(desc.filename)
        const bytes = await readFile(join(this.assetsRoot, safeFile))
        return { bytes, mime: desc.mime || 'image/png', filename: safeFile, width: desc.width, height: desc.height }
      } catch {
        // 回退旧目录
      }
    }
    if (canvasId) {
      const cId = assertSafeCanvasId(canvasId)
      for (const name of ['canvas.json', 'canvas.v1.json']) {
        const raw = await readDocument(join(this.canvasDir(cId), name)).catch(() => null)
        const asset = raw?.assets?.[aId]
        if (!asset?.filename) continue
        const safeFile = basename(asset.filename)
        try {
          const bytes = await readFile(join(this.canvasDir(cId), 'assets', safeFile))
          return { bytes, mime: asset.mime || 'image/png', filename: safeFile, width: asset.width, height: asset.height }
        } catch {
          // 继续尝试
        }
      }
    }
    throw new Error('未找到对应的旧版插图素材。')
  }
}
