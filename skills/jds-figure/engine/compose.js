import { serializeItemToEditableSvg } from './svg.js'
import { readStaticSvg, serializer } from './plotfig-svg-document.js'
import { dataUrl } from './browser.js'

export function compose(dir, board, transparent = false) {
  const layers = structuredClone(board.layers)
  const urls = Object.create(null)
  for (const l of layers) {
    if (l.anchor) {
      const scene = layers.find((o) => o.id === l.anchor.scene)
      const point = scene?.points?.[l.anchor.name]
      if (point) {
        const x = scene.x + point[0] * scene.width,
          y = scene.y + point[1] * scene.height
        if (l.kind === 'connector') {
          Object.assign(l, { x1: x, y1: y })
          const label = layers.find((o) => o.id === l.anchor.label)
          if (label) {
            l.x2 = label.align === 'right' ? label.x + label.width + 4 : label.x - 3
            l.y2 = label.y + (label.height * 11) / 18
          }
        } else Object.assign(l, { x: x + (l.dx || 0), y: y + (l.dy || 0) })
      }
    }
    if (l.kind === 'scene') l.kind = 'image'
    if (l.kind === 'image' && l.visible !== false) {
      if (!l.assetId?.startsWith('assets/')) throw Error('Missing asset ' + l.id)
      urls[l.assetId] = dataUrl(dir, l.assetId)
      if (l.assetId.endsWith('.svg')) l.svgFragment = true
    }
    if (l.kind === 'svg') {
      const { root } = readStaticSvg(l.svg)
      l.kind = 'image'
      l.svgFragment = true
      l.assetId = 'inline-' + l.id
      urls[l.assetId] =
        'data:image/svg+xml;base64,' + Buffer.from(serializer.serializeToString(root)).toString('base64')
    }
    if (l.groupId) l.svgGroupPath = true
  }
  const svg = serializeItemToEditableSvg({ ...board, kind: 'artboard', layers }, urls, {
    transparentBg: transparent,
    svgTitle: board.title,
  })
  readStaticSvg(svg)
  return svg
}
