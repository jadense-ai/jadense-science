// Downloads for saved figures. All input comes from the read-only archive.
import { bundledFontFamily, embedPlotfigFonts, hasNativeLabel, plotfigTextStyle } from './plotfig-typography.js'
import { serializeItemToEditableSvg } from '../skills/jds-figure/engine/svg.js'
export * from '../skills/jds-figure/engine/svg.js'

export async function renderFigurePdf(researchCall, { canvasId, figureId }, item) {
  const { base64Data } = await researchCall('plotfig', {
    action: 'printFigure', canvasId, figureId, itemId: item.id,
  })
  const blob = new Blob([Uint8Array.from(atob(base64Data), c => c.charCodeAt(0))], { type: 'application/pdf' })
  const filename = (item.title || 'figure').replace(/[\\/:*?"<>|\s]+/g, '-').slice(0, 48) + '.pdf'
  return { blob, filename }
}

export function assetUrl(canvasId, assetId) {
  if (!assetId) return ''
  const qs = new URLSearchParams({ assetId: String(assetId) })
  if (canvasId) qs.set('canvasId', String(canvasId))
  return `/api/jadensePlotfig/asset?${qs.toString()}`
}

function loadSvgAsImage(svgText) {
  return new Promise((resolve, reject) => {
    const blob = new Blob([svgText], { type: 'image/svg+xml;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const img = new Image()
    img.onload = () => {
      URL.revokeObjectURL(url)
      resolve(img)
    }
    img.onerror = () => {
      URL.revokeObjectURL(url)
      reject(new Error('离屏渲染画板图形失败。'))
    }
    img.src = url
  })
}

function blobDataUrl(blob) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(String(reader.result || ''))
    reader.onerror = () => reject(new Error('读取旧版插图素材失败。'))
    reader.readAsDataURL(blob)
  })
}

/** 浏览器解码独立 SVG 时与页面的 CSS 隔离，按需携带已选中的随包字体。 */
async function withBundledFonts(svg, item) {
  const weights = new Set((item.layers || []).filter(layer => layer.visible !== false && hasNativeLabel(layer) && layer.fontFamily === bundledFontFamily)
    .map(layer => plotfigTextStyle(layer).fontWeight > 500 ? 700 : 400))
  return embedPlotfigFonts(svg, weights, async (_file, weight) => {
    const response = await fetch('/api/jadensePlotfig/font?weight=' + weight)
    return response.ok ? blobDataUrl(await response.blob()) : null
  })
}

async function fetchAssetDataUrls(canvasId, assetIds) {
  const unique = [...new Set(assetIds.filter(Boolean))]
  const entries = await Promise.all(
    unique.map(async id => {
      const resp = await fetch(assetUrl(canvasId, id))
      if (!resp.ok) throw new Error('无法读取插图素材，请检查旧版文件是否完整。')
      const blob = await resp.blob()
      const dataUrl = await blobDataUrl(blob)
      return [id, dataUrl]
    }),
  )
  return Object.fromEntries(entries.filter(([, v]) => Boolean(v)))
}

export function collectItemAssetIds(item) {
  if (!item) return []
  if (item.kind === 'image') return item.assetId && item.layers?.[0]?.visible !== false ? [item.assetId] : []
  if (item.kind === 'artboard' && Array.isArray(item.layers)) {
    return item.layers.filter(l => l?.kind === 'image' && l.visible !== false && l.assetId).map(l => l.assetId)
  }
  return []
}

export async function renderItemExportBundle(canvasId, item, format, options = {}) {
  const { transparentBg } = options
  const safeStem = String(item?.title || 'scientific-figure')
    .trim()
    .replace(/[\\/:*?"<>|\s]+/g, '-')
    .slice(0, 48) || 'scientific-figure'
  const assetMap = await fetchAssetDataUrls(canvasId, collectItemAssetIds(item))
  const svgText = await withBundledFonts(serializeItemToEditableSvg(item, assetMap, { transparentBg, widthMm: format === 'svg' ? undefined : 0 }), item)

  if (format === 'svg') {
    return {
      filename: `${safeStem}.svg`,
      mime: 'image/svg+xml;charset=utf-8',
      blob: new Blob([svgText], { type: 'image/svg+xml;charset=utf-8' }),
    }
  }

  const baseW = Math.max(1, Math.round(item.width || 1024))
  const baseH = Math.max(1, Math.round(item.height || 768))
  const outW = Math.round(baseW * 2)
  const outH = Math.round(baseH * 2)

  const img = await loadSvgAsImage(svgText)
  const canvasEl = document.createElement('canvas')
  canvasEl.width = outW
  canvasEl.height = outH
  const ctx2d = canvasEl.getContext('2d')
  if (!transparentBg && item.background !== 'transparent') {
    ctx2d.fillStyle = item.background || '#ffffff'
    ctx2d.fillRect(0, 0, outW, outH)
  }
  ctx2d.drawImage(img, 0, 0, outW, outH)

  const blob = await new Promise(resolve => canvasEl.toBlob(resolve, 'image/png'))
  if (!blob) throw Error('无法生成 PNG，请尝试下载 SVG。')
  return { filename: safeStem + '.png', blob }
}

export function triggerLocalDownload(bundle) {
  if (!bundle?.blob) return
  const url = URL.createObjectURL(bundle.blob)
  const a = document.createElement('a')
  a.href = url
  a.download = bundle.filename || 'figure.png'
  document.body.append(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1500)
}
