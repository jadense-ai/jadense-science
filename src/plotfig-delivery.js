import { marked } from 'marked'

function localPath(href, sessionId) {
  try {
    const destination = href.split(/[?#]/, 1)[0]
    if (href.startsWith('dsh-resource://file/')) {
      const [scope, ...segments] = destination.slice('dsh-resource://file/'.length).split('/').map(decodeURIComponent)
      if (scope === 'session') return segments.shift() === sessionId ? segments.join('/') : null
      if (scope !== 'absolute') return null
      return (/^[a-z]:$/i.test(segments[0]) ? '' : '/') + segments.join('/')
    }
    if (href.startsWith('file:///')) {
      return decodeURIComponent(new URL(href).pathname).replace(/^\/(?=[a-z]:\/)/i, '')
    }
    if (href.startsWith('/api/file?') || href.startsWith('dsh-app://app/api/file?')) {
      return new URL(href, 'dsh-app://app/').searchParams.get('path')
    }
    if (href.startsWith('//') || (/^[a-z][a-z\d+.\-]*:/i.test(href) && !/^[a-z]:[\\/]/i.test(href))) return null
    return decodeURIComponent(destination)
  } catch {
    return null
  }
}

/** 文件路径留给宿主校验工作区边界。同名预览只在没有明确的对应 SVG 时进行伴随文件查询。 */
export function extractFigureDelivery(text, sessionId) {
  const sources = new Map()
  const previews = new Map()
  const linkedFigures = new Set()
  if (text && (text.includes(']') || text.includes('<'))) {
    marked.walkTokens(marked.lexer(text), token => {
      if (token.type !== 'link' && token.type !== 'image') return
      if (token.type === 'link' && /^dsh-resource:\/\/jadense-figure\/[a-z\d_-]+$/i.test(token.href)) {
        linkedFigures.add(token.href)
        return
      }
      const path = localPath(token.href, sessionId)?.replaceAll('\\', '/').replace(/^(?:\.\/)+/, '')
      if (!path || /[\u0000-\u001f]/.test(path)) return
      const suffix = /\.(svg|png|jpe?g|webp)$/i.exec(path)
      if (!suffix) return
      const stem = path.slice(0, suffix.index)
      if (suffix[1].toLowerCase() === 'svg') sources.set(stem, { filePath: path })
      else previews.set(stem, { previewPath: path })
    })
  }
  const files = [...sources.values()]
  for (const [stem, preview] of previews) if (!sources.has(stem)) files.push(preview)
  return { files, linkedFigures: [...linkedFigures] }
}
