import { readFileSync, existsSync, readdirSync, lstatSync } from 'node:fs'
import { join, dirname } from 'node:path'
import { PNG, zipSync } from '../dist/tools.js'
import { root, local, atomic, id, validate, project, commit, hash } from './storage.js'
import { publication, publicationFields } from './profiles.js'
import { compose } from './compose.js'
import { isolated, renderScenes, sceneResult } from './browser.js'
import { pngDpi, tiff } from './print.js'
import { recordOutput } from './planning.js'

// Apply authored coordinates, retaining offsets of moved objects in both directions.
function arrange(b, mm) {
  if (!b.plateSizes) return b
  const target = mm <= b.plateSizes.maxSingleMm ? 'narrow' : 'wide'
  if (target === b.plateSize) return b
  const current = b.plateSizes[b.plateSize],
    next = b.plateSizes[target]
  const edits = structuredClone(b.edits || {})
  const layers = b.layers.map((l) => {
    const before = current.geometry[l.id],
      after = next.geometry[l.id]
    if (!before || !after || l.locked) return l
    const moved = { ...l }
    for (const [k, v] of Object.entries(after)) {
      if (!Number.isFinite(l[k])) continue
      const dimension = /^(width|height|fontSize|strokeWidth)$/.test(k)
      moved[k] = dimension && before[k] ? (v * l[k]) / before[k] : v + (l[k] - before[k])
      if (edits[l.id] && Object.hasOwn(edits[l.id], k)) edits[l.id][k] = moved[k]
    }
    return moved
  })
  return { ...b, layers, edits, height: next.height, plateSize: target }
}

export function layout(b, key, column, widthMm) {
  const opts = typeof key === 'object' && key ? key : { journal: key || '' }
  const explicit = opts.journal != null || opts.conference != null
  const selection = explicit ? opts : {
    ...b,
    publicationStage: opts.publicationStage ?? b.publicationStage,
    figureType: opts.figureType ?? (opts.publicationStage && opts.publicationStage !== b.publicationStage ? undefined : b.figureType),
  }
  const j = publication(selection)
  const requested = column || opts.column
  const widths = j?.columnWidthsMm
  const preferred = widths?.single && !widths.double ? 'single' : 'double'
  const changed = j && j.id !== (b.journal || b.conference)
  const retained = changed && widths[preferred] && !widths[b.publicationColumn] ? undefined : b.publicationColumn
  const mode = requested || retained || preferred
  if (!['single', 'double'].includes(mode)) throw Error('Invalid column')
  const manual = widthMm ?? opts.width ?? (requested ? undefined : b.manualWidthMm)
  const printWidthMm = Number(manual ?? j?.columnWidthsMm[mode] ?? b.printWidthMm)
  if (!Number.isFinite(printWidthMm) || printWidthMm <= 0) throw Error('Invalid print width')
  b = arrange(b, printWidthMm)
  b = { ...b, ...publicationFields(j, selection.figureType), printWidthMm,
    publicationColumn: j ? mode : undefined, manualWidthMm: manual == null ? undefined : printWidthMm }
  if (!j) return b
  const pt = (printWidthMm * 72) / 25.4 / b.width
  const { fontPt = {}, panelLabelPt, fontFamilies } = j?.typography || {}
  const layers = b.layers.map((l) => {
    const out = { ...l }
    if (l.locked) return out
    if (l.kind === 'text' || l.label) {
      const panel = l.publicationRole === 'panel'
      const size =
        (panel && panelLabelPt) ||
        fontPt.default ||
        Math.max(fontPt.min || 0, Math.min(fontPt.max || Infinity, (l.fontSize || 16) * pt))
      out.fontSize = size / pt
      if (j.typography.cjkFamily && /\p{Script=Han}/u.test(l.text)) out.fontFamily = j.typography.cjkFamily
      else if (fontFamilies?.length) out.fontFamily = fontFamilies[0]
      if (panel && j?.panelLabels) {
        if (j.panelLabels.bold) out.fontWeight = 700
        const letter = l.text.replace(/[()]/g, '')
        if (j.panelLabels.case)
          out.text = j.panelLabels.case.startsWith('upper') ? letter.toUpperCase() : letter.toLowerCase()
        if (j.panelLabels.pattern?.startsWith('(') || j.id === 'plos-one')
          out.text = '(' + out.text.replace(/[()]/g, '') + ')'
      }
    }
    if (l.strokeWidth > 0)
      out.strokeWidth = Math.max(j?.linePt.min || 0, Math.min(j?.linePt.max || Infinity, l.strokeWidth * pt)) / pt
    return out
  })
  return { ...b, layers }
}

export function structural(dir, b, format, dpi) {
  validate(dir, b)
  const j = publication(b),
    issues = []
  const warn = (code, detail, layer, level = 'review') => issues.push({ code, detail, layer, level })
  const mm = b.printWidthMm / b.width
  if (j?.maxHeightMm && b.height * mm > j.maxHeightMm) warn('height-mm', j.maxHeightMm)
  if (j && (!j.columnWidthsMm[b.publicationColumn || 'double'] || j.id === 'cell' || j.id === 'science'))
    warn('journal-uncertainty', j.notes)
  const limits = j?.widthRangeMm?.[b.publicationColumn] || j?.widthRangeMm?.any
  if (limits && (b.printWidthMm < (limits.min ?? 0) || b.printWidthMm > (limits.max ?? Infinity) ||
      b.printWidthMm >= limits.lt || b.printWidthMm <= limits.gt))
    warn('width-mm', limits)
  if (j?.heightWithCaptionMm) warn('height-with-caption', { limit: j.heightWithCaptionMm, figure: b.height * mm })
  if (j?.id === 'plos-one' && (b.printWidthMm < 66.8 || b.printWidthMm > 190.5)) warn('width-mm', j.columnWidthsMm)
  const formats = j?.formats?.requiredOneOf || j?.formats?.accepted
  if (format && formats && !formats.includes(format.toUpperCase())) warn('format', formats)
  if (j?.id === 'nature' && ['png', 'tiff'].includes(format))
    warn('format', { preferred: j.formats.preferredVector, reason: j.notes[2] })
  if (j && ['png', 'tiff'].includes(format)) {
    const { byType, greaterThan, tiffMinDpi, maxDpi } = j.resolution
    const min = format === 'tiff' && tiffMinDpi ? tiffMinDpi : j.outputMinDpi
    if ((byType || greaterThan) && !b.figureType) warn('resolution-by-type', byType || { greaterThan })
    if (min && (j.outputDpiExclusive ? dpi <= min : dpi < min))
      warn('output-dpi', j.outputDpiExclusive ? { greaterThan: min } : min)
    if (maxDpi && dpi > maxDpi) warn('output-dpi-max', maxDpi)
  }
  if (b.sampleTemplateId || b.example) warn('illustrative-only', 'Replace all example content')
  if (b.data && !existsSync(local(dir, b.data))) warn('missing-data', b.data, null, 'error')
  if (b.source && !existsSync(local(dir, b.source))) warn('missing-source', b.source, null, 'error')
  if (!b.data && b.layers.some((l) => l.role === 'data')) warn('data-provenance', 'Missing data source')
  const assets = project(dir).assets
  let panel = 0
  for (const l of b.layers) {
    if (l.visible === false) continue
    for (const path of [l.assetId, l.module, l.model, ...Object.values(l.textures || {})].filter(Boolean)) {
      if (!existsSync(local(dir, path))) warn('missing-asset', path, l.id, 'error')
    }
    if (l.kind === 'image' || l.kind === 'scene') {
      const info = assets[l.assetId?.split('/').at(-1).split('.')[0]]
      if (l.ai || info?.sources.some((s) => s.type === 'ai'))
        warn(
          'ai-policy',
          {
            policy: j?.aiImagePolicy || 'Check journal policy',
            alternative: 'Use original observations or a labelled vector schematic.',
          },
          l.id,
        )
      if (!info?.sources.length) warn('provenance', l.assetId, l.id)
      if (!l.assetId?.endsWith('.svg') && l.assetId && existsSync(local(dir, l.assetId))) {
        const buf = readFileSync(local(dir, l.assetId))
        const png = buf.toString('ascii', 1, 4) === 'PNG'
        const width = l.crop?.width || (png ? buf.readUInt32BE(16) : l.naturalWidth)
        const height = l.crop?.height || (png ? buf.readUInt32BE(20) : l.naturalHeight)
        const effective = (Math.min(width / l.width, height / l.height) * 25.4) / mm
        const imageMin = j ? j.resolution.photographMinDpi : 300
        if (!effective || (imageMin && effective < imageMin))
          warn('effective-dpi', { actual: Math.floor(effective) || null, min: imageMin || null }, l.id)
      }
    }
    if (l.publicationRole === 'panel') {
      const expected = String.fromCharCode(97 + panel++)
      const value = l.text.replace(/[()]/g, '')
      if (
        value.toLowerCase() !== expected ||
        (j?.panelLabels?.case?.startsWith('upper') && value !== value.toUpperCase()) ||
        (j?.panelLabels?.case?.startsWith('lower') && value !== value.toLowerCase())
      )
        warn('panel-order', expected, l.id)
    }
  }
  if (j?.panelLabels?.maxPanels && panel > j.panelLabels.maxPanels) warn('panel-count', panel)
  if (!b.layers.some((l) => ['text', 'shape', 'svg'].includes(l.kind)))
    warn('editability', 'Only bitmap or scene layers')
  return issues
}

async function measure({ width, height, mm, j }) {
  await document.fonts.ready
  await Promise.all(
    [...document.querySelectorAll('image')].map(async (node) => {
      const img = new Image()
      img.src = node.href.baseVal
      await img.decode()
    }),
  )
  const ratio = (mm * 72) / (25.4 * width)
  const rects = [],
    issues = [],
    svg = document.querySelector('svg')
  // A curved baseline's bounding rectangle includes empty space between rings.
  const boxes = new Map()
  for (const gradient of svg.querySelectorAll('linearGradient, radialGradient')) {
    const stops = Array.from(gradient.querySelectorAll('stop'), (s) => s.offset.baseVal)
    if (stops.some((offset, i) => i > 0 && offset < stops[i - 1]))
      issues.push({ code: 'gradient-order', level: 'review', layer: gradient.id, detail: stops })
  }
  function glyphBoxes(node, r, ctm) {
    if (!node.querySelector('textPath')) return [r]
    return Array.from({ length: node.getNumberOfChars() }, (_, i) => {
      const box = node.getExtentOfChar(i)
      const corners = [box.x, box.x + box.width].flatMap((x) =>
        [box.y, box.y + box.height].map((y) => new DOMPoint(x, y).matrixTransform(ctm)),
      )
      const xs = corners.map((p) => p.x),
        ys = corners.map((p) => p.y)
      return { left: Math.min(...xs), right: Math.max(...xs), top: Math.min(...ys), bottom: Math.max(...ys) }
    })
  }
  const intersects = (a, b) =>
    Math.min(a.right, b.right) - Math.max(a.left, b.left) > bounds.width / width &&
    Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > bounds.height / height
  const bounds = svg.getBoundingClientRect()
  const compare = (range, value) =>
    range && (value + 0.005 < (range.min || 0) || value - 0.005 > (range.max || Infinity))
  for (const node of svg.querySelectorAll('text,path,rect,line,ellipse,circle,polyline,polygon')) {
    if (node.closest('defs,clipPath,mask,marker,symbol')) continue
    const style = getComputedStyle(node)
    const layer = node.closest('[id]')?.id
    const m = node.getScreenCTM()
    if (!m) continue
    const factor = (ratio * Math.hypot(m.a, m.b) * width) / bounds.width
    if (style.stroke !== 'none' && compare(j?.linePt, parseFloat(style.strokeWidth) * factor))
      issues.push({ code: 'line-pt', layer, actual: parseFloat(style.strokeWidth) * factor })
    if (node.tagName !== 'text') continue
    const r = node.getBoundingClientRect(),
      size = parseFloat(style.fontSize) * factor
    if (!r.width) continue
    const chars = glyphBoxes(node, r, m)
    const pos = {
      layer,
      text: node.textContent.trim(),
      x: ((r.left - bounds.left) * width) / bounds.width,
      y: ((r.top - bounds.top) * height) / bounds.height,
      w: (r.width * width) / bounds.width,
      h: (r.height * height) / bounds.height,
      pt: size,
    }
    if (pos.x < -0.5 || pos.y < -0.5 || pos.x + pos.w > width + 0.5 || pos.y + pos.h > height + 0.5)
      issues.push({ code: 'overflow', ...pos })
    boxes.set(pos, { r, chars })
    for (const other of rects)
      if (
        intersects(r, boxes.get(other).r) &&
        chars.some((a) => boxes.get(other).chars.some((b) => intersects(a, b)))
      )
        issues.push({ code: 'overlap', layer, with: other.layer })
    const label = j?.panels?.includes(layer)
    const panelPt = j?.typography.panelLabelPt
    if (label && panelPt ? Math.abs(size - panelPt) > 0.01 : compare(j?.typography.fontPt, size))
      issues.push({ code: 'font-pt', ...pos })
    if (
      /[\uFFFD\u25A1]/u.test(pos.text) ||
      !document.fonts.check(style.fontSize + ' ' + style.fontFamily, pos.text)
    )
      issues.push({ code: 'possible-missing-glyph', layer })
    rects.push(pos)
  }
  return { issues, rects }
}

export async function raster(svg, b, format = 'png', dpi = 150, gray = false) {
  const mm = b.printWidthMm,
    hh = (b.height / b.width) * mm
  const width = Math.round((mm * dpi) / 25.4),
    height = Math.round((hh * dpi) / 25.4)
  if (!Number.isInteger(dpi) || dpi < 1 || dpi > 4800 || width * height > 100000000 || Math.min(width, height) < 1)
    throw Error('Invalid print size or DPI')
  const j = publication(b)
  if (j) j.panels = b.layers.filter((l) => l.publicationRole === 'panel').map((l) => l.id)
  return isolated(async (page) => {
    const pdf = format === 'pdf'
    await page.setViewportSize({ width, height })
    const css =
      '@page{size:' +
      mm +
      'mm ' +
      hh +
      'mm;margin:0}html,body{margin:0;padding:0}body>svg{display:block;' +
      (pdf ? '' : 'width:100vw;height:100vh;') +
      '}'
    await page.addStyleTag({ content: css })
    await page.evaluate((xml) => {
      const doc = new DOMParser().parseFromString(xml, 'image/svg+xml')
      if (doc.documentElement.localName !== 'svg' || doc.querySelector('parsererror'))
        throw Error('Invalid SVG document')
      document.body.replaceChildren(document.importNode(doc.documentElement, true))
    }, svg)
    if (/\p{Script=Han}/u.test(svg)) {
      const fonts = ['Regular', 'Bold'].map((weight) =>
        readFileSync(join(root, 'dist/NotoSansHans-' + weight + '.otf')).toString('base64'),
      )
      await page.evaluate(async (encoded) => {
        for (const [index, src] of encoded.entries()) {
          const face = new FontFace('JDS Hans', 'url(data:font/otf;base64,' + src + ')', {
            weight: index ? '700' : '400',
            unicodeRange: 'U+3000-303F,U+3400-9FFF,U+FF00-FFEF',
          })
          document.fonts.add(await face.load())
        }
        for (const node of document.querySelectorAll('text,tspan,textPath'))
          if (/\p{Script=Han}/u.test(node.textContent))
            node.style.fontFamily = '"JDS Hans", ' + getComputedStyle(node).fontFamily
      }, fonts)
    }
    const report = await page.evaluate(measure, { width: b.width, height: b.height, mm, j })
    let bytes = pdf
      ? await page.pdf({ printBackground: true, preferCSSPageSize: true, tagged: true })
      : await page.screenshot({ omitBackground: true })
    if (!pdf) bytes = format === 'tiff' ? tiff(bytes, dpi, gray) : pngDpi(bytes, dpi)
    return { bytes, width, height, ...report }
  })
}

export function pack(dir, delivered = false) {
  const files = {}
  function walk(sub = '') {
    for (const entry of readdirSync(join(dir, sub))) {
      if (entry === 'cache' || entry.startsWith('.') || entry.endsWith('.tmp')) continue
      const name = sub + entry,
        info = lstatSync(join(dir, name))
      if (info.isDirectory()) walk(name + '/')
      else if (info.isFile()) files['.jds-figure/' + name] = readFileSync(local(dir, name))
    }
  }
  walk()
  if (delivered)
    files['.jds-figure/project.json'] = Buffer.from(
      JSON.stringify({ ...project(dir), stage: 'delivered' }, null, 2) + '\n',
    )
  return zipSync(files, { level: 4 })
}

export async function publish(dir, original, opts = {}) {
  const format = opts.format || 'png',
    dpi = Number(opts.dpi || (opts.preview ? 150 : 300))
  if (!['svg', 'pdf', 'png', 'tiff', 'zip', 'glb'].includes(format)) throw Error('Unknown format')
  const key = id(original.id)
  const out = opts.preview
    ? local(dir, 'cache/' + key + '.png')
    : local(dirname(dir), 'figures/' + key + '.' + format)
  if (format === 'zip') {
    atomic(out, pack(dir, true))
    if (!opts.transient) recordOutput(dir, original, format, out)
    return { path: out }
  }
  if (format === 'glb') {
    const layer = original.layers.find((l) => l.kind === 'scene' && (!opts.layer || l.id === opts.layer))
    if (!layer) throw Error('No scene')
    atomic(out, await sceneResult(dir, layer, true))
    if (!opts.transient) recordOutput(dir, original, format, out)
    return { path: out }
  }
  const { board, warnings } = await renderScenes(dir, validate(dir, original), opts.force)
  if (JSON.stringify(board) !== JSON.stringify(original) && !opts.transient)
    Object.assign(board, commit(dir, board, 'render'))
  const b =
    opts.journal != null || opts.conference != null || opts.width || opts.column || opts.publicationStage || opts.figureType
      ? layout(board, opts) : board
  const issues = [...warnings, ...structural(dir, b, opts.preview ? undefined : format, dpi)]
  if (issues.some((i) => i.level === 'error')) return { issues, unchecked: ['visual', 'fonts', 'geometry'] }
  const svg = compose(dir, b, opts.transparent)
  const rendered = await raster(svg, b, format, dpi, opts.gray)
  const preview = opts.preview && existsSync(out) ? PNG.sync.read(readFileSync(out)) : null
  let changedPixels
  if (preview) {
    const after = PNG.sync.read(rendered.bytes)
    if (preview.width === after.width && preview.height === after.height) {
      changedPixels = 0
      for (let i = 0; i < after.data.length; i += 4)
        if (after.data.readUInt32LE(i) !== preview.data.readUInt32LE(i)) changedPixels++
    }
  }
  atomic(out, format === 'svg' ? svg : rendered.bytes)
  if (!opts.preview && !opts.transient)
    recordOutput(dir, b, format, out, issues.concat(rendered.issues), format === 'svg' ? hash(svg) : undefined)
  return {
    path: out,
    version: b.version,
    widthMm: b.printWidthMm,
    heightMm: (b.printWidthMm * b.height) / b.width,
    width: rendered.width,
    height: rendered.height,
    dpi,
    changedPixels,
    issues: issues.concat(rendered.issues),
    unchecked: ['human visual review', 'glyph coverage beyond browser font checks', 'scientific accuracy'],
    ...(opts.check ? { text: rendered.rects } : {}),
  }
}
