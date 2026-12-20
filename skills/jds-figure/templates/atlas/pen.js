// Geometry in a 1120-unit double column. Values are computed once, before either translation.
import { drawing, mix, random, range, mean } from '../plotfig-scientific-drawing.js'
export { mix, random, range, mean }
export const ink = '#192f41',
  grey = '#526878',
  line = '#bbccd1',
  white = '#ffffff',
  blue = '#2863a2',
  teal = '#007e79',
  coral = '#c34d32',
  gold = '#d7922a',
  purple = '#76559b',
  leaf = '#719749',
  colors = [blue, coral, teal, purple, gold, leaf],
  ocean = ['#fff8d1', '#8fd6bd', '#209695', '#285794', '#27194f'],
  fire = ['#211943', '#473c90', '#b53e79', '#f58b4a', '#fff6ae'],
  diverge = ['#254d8f', '#70b7cc', '#fbf8ec', '#f4ae70', '#af3232']
export const { sin, cos, exp, sqrt, PI, abs, log, pow } = Math,
  tau = 2 * PI
export const seq = (n, f) => range(n).map((i) => f(i / (n - 1), i))
export const wave = (n, f, lo = 0, hi = 1) =>
  seq(n, (t, i) => {
    const x = lo + (hi - lo) * t
    return [x, f(x, i)]
  })
export const gauss = (x, m = 0, s = 1) => exp(-0.5 * ((x - m) / s) ** 2)
export const clamp = (x) => Math.max(0, Math.min(1, x))
export function shade(stops, t) {
  const u = clamp(t) * (stops.length - 1),
    i = Math.min(Math.floor(u), stops.length - 2)
  return mix(stops[i], stops[i + 1], u - i)
}
export const pale = (c, t = 0.8) => mix(c, white, t)
export const polar = (x, y, r, a) => [x + r * cos(a), y + r * sin(a)]
export const arc = (x, y, r, a, b) =>
  seq(Math.ceil(abs(b - a) * 18) + 2, (t) => polar(x, y, r, a + (b - a) * t))
export const loc = (s, lang) => String(s).split('|')[lang === 'zh' ? 1 : 0] ?? String(s)
export const study = (id, title, question, slots, avoid, caption, draw, height = 580, scene) => ({
  id,
  title,
  question,
  slots,
  avoid,
  caption,
  draw,
  height,
  scene,
})

export function pen(d, model) {
  const tr = (s) => loc(s, d.language)
  let n = 0,
    group,
    groupName
  const sections = []
  function label(x, y, s, align = 'center', color = ink, size = 14, bold = false) {
    const v = tr(s),
      w = Math.ceil([...v].reduce((a, c) => a + (/[^\x00-\xff]/.test(c) ? 1 : 0.6), 0) * size) + 1
    d.text(v, x - (align === 'center' ? w / 2 : align === 'right' ? w : 0), y - size * 0.65, w, size, {
      align,
      svgBaseline: true,
      color,
      fontWeight: bold ? 700 : 400,
    })
  }
  const text = (x, y, s, c, size, bold) => label(x, y, s, 'center', c, size, bold)
  const left = (x, y, s, c, size, bold) => label(x, y, s, 'left', c, size, bold)
  const right = (x, y, s, c, size, bold) => label(x, y, s, 'right', c, size, bold)
  function panel(x, y, title, heading = '') {
    group = String.fromCharCode(97 + n++)
    groupName = group.toUpperCase() + ' · ' + tr(title)
    sections.push(tr(title))
    d.panel(group, x + 10, y + 5, tr(title))
    if (heading) left(x + 34, y + 15, heading, ink, 15, true)
  }
  function scene(x, y, width, height, camera) {
    d.layers.push({
      id: 'model-' + group,
      groupId: group,
      groupName,
      kind: 'scene',
      name: sections.at(-1),
      module: model,
      x,
      y,
      width,
      height,
      renderWidth: 1800,
      visible: true,
      opacity: 1,
      ...camera,
    })
  }
  const rect = (x, y, w, h, c, s = '', sw = 1, opts = {}) =>
    w > 0 && h > 0 && d.rect('Region', x, y, w, h, c, { stroke: s, strokeWidth: s ? sw : 0, ...opts })
  const dot = (x, y, r, c, s = '', sw = 1, ry = r) =>
    d.oval('Point', x, y, r, ry, c, { stroke: s, strokeWidth: s ? sw : 0 })
  const rule = (x, y, u, v, c = grey, w = 1, dashed = false) => d.line('Rule', x, y, u, v, c, w, { dashed })
  const path = (pts, c = ink, w = 1.7, dashed = false, name = 'Trace') => d.trace(name, pts, c, w, { dashed })
  const poly = (pts, c, s = '', w = 1, opts = {}) => d.poly('Surface', pts, c, s, s ? w : 0, opts)
  function arrow(x, y, u, v, c = grey, w = 1.6, dashed = false) {
    const a = Math.atan2(y - v, x - u),
      r = 6 + w
    rule(x, y, ...polar(u, v, r * 0.6, a), c, w, dashed)
    poly([[u, v], polar(u, v, r, a - 0.4), polar(u, v, r, a + 0.4)], c)
  }
  function sector(x, y, r, R, a, b, c, s = white, w = 1) {
    poly([...arc(x, y, R, a, b), ...(r ? arc(x, y, r, b, a) : [[x, y]])], c, s, w)
  }
  function orb(x, y, r, c) {
    dot(x, y, r, mix(c, ink, 0.4))
    for (let k = 0; k < 6; k++)
      dot(x - r * k * 0.064, y - r * k * 0.073, r * (0.92 - 0.132 * k), pale(c, (k / 6) ** 2))
  }
  function box(x, y, w, h, dx, dy, c) {
    rect(x, y, w, h, pale(c, 0.63), c)
    poly(
      [
        [x, y],
        [x + dx, y - dy],
        [x + dx + w, y - dy],
        [x + w, y],
      ],
      pale(c, 0.82),
      c,
    )
    poly(
      [
        [x + w, y],
        [x + w + dx, y - dy],
        [x + w + dx, y + h - dy],
        [x + w, y + h],
      ],
      pale(c, 0.32),
      c,
    )
  }
  function key(x, y, items, step = 105) {
    items.forEach((v, i) => {
      const [s, c, dash] = Array.isArray(v) ? v : [v, colors[i], i % 2 === 1]
      const a = x + i * step
      rule(a, y, a + 22, y, c, 2.1, dash)
      left(a + 28, y, s, ink, 13)
    })
  }
  function plot(
    x,
    y,
    w,
    h,
    xTitle,
    yTitle,
    xt,
    yt,
    { margin = 52, top = 47, bottom = 52, end = 23, labels, ytLabels } = {},
  ) {
    panel(x, y, yTitle, yTitle)
    const l = x + margin,
      r = x + w - end,
      t = y + top,
      b = y + h - bottom
    const X = (v) => l + ((r - l) * (v - xt[0])) / (xt.at(-1) - xt[0])
    const Y = (v) => b - ((b - t) * (v - yt[0])) / (yt.at(-1) - yt[0])
    yt.forEach((v, i) => {
      if (i) rule(l, Y(v), r, Y(v), '#dbe3e6', 0.72)
      rule(l - 5, Y(v), l, Y(v))
      right(l - 9, Y(v), ytLabels?.[i] ?? v, grey, 13)
    })
    rule(l, t, l, b, ink, 1.2)
    rule(l, b, r, b, ink, 1.2)
    xt.forEach((v, i) => {
      if (labels && labels[i] == null) return
      rule(X(v), b, X(v), b + 5)
      text(X(v), b + 17, labels?.[i] ?? v, grey, 13)
    })
    if (xTitle) text((l + r) / 2, b + 39, xTitle)
    const at = ([a, v]) => [X(a), Y(v)]
    const curve = (pts, c = blue, dash = false, sw = 2.1) => path(pts.map(at), c, sw, dash, 'Series')
    const band = (lo, hi, c = blue) => poly([...lo.map(at), ...hi.map(at).reverse()], pale(c, 0.76))
    const points = (pts, c = blue, r = 3, open = false) =>
      pts.forEach((p) => dot(...at(p), r, open ? white : c, c, 1.2))
    return { X, Y, l, r, t, b, at, curve, band, points }
  }
  // Batch equal-colour cells into compound paths so dense fields stay manageable in the layer tree.
  function mesh(x, y, w, h, fn, palette = ocean, nx = 52, ny = 32, gap = 0) {
    if (!Number.isInteger(nx) || !Number.isInteger(ny) || nx < 2 || ny < 1)
      throw Error('Invalid field dimensions')
    const cells = new Map(),
      dx = w / nx,
      dy = h / ny
    for (let j = 0; j < ny; j++)
      for (let i = 0; i < nx; i++) {
        const z = fn(i / (nx - 1), j / Math.max(1, ny - 1), i, j)
        if (z == null) continue
        const c = typeof z === 'string' ? z : shade(palette, Math.round(clamp(z) * 63) / 63)
        const a = x + dx * i,
          b = y + dy * j,
          u = a + dx - gap,
          v = b + dy - gap
        if (!cells.has(c)) cells.set(c, [])
        cells.get(c).push(['M', a, b], ['L', u, b], ['L', u, v], ['L', a, v], ['Z'])
      }
    for (const [c, cmd] of cells) d.path('Field ' + c, cmd, c, gap ? '' : c, gap ? 0 : 0.55)
  }
  function scale(x, y, w, palette, lo, hi, title) {
    mesh(x, y, w, 9, (t) => t, palette, 60, 1)
    left(x, y + 22, lo, grey, 13)
    right(x + w, y + 22, hi, grey, 13)
    if (title) text(x + w / 2, y + 22, title, ink, 13)
  }
  function ridge(x, y, w, h, pts, c) {
    const q = pts.map(([a, b]) => [x + a * w, y - b * h])
    poly([[x, y], ...q, [x + w, y]], pale(c, 0.64))
    path(q, c, 1.8)
  }
  return {
    d,
    tr,
    sections,
    panel,
    scene,
    text,
    left,
    right,
    rule,
    rect,
    dot,
    path,
    poly,
    arrow,
    sector,
    orb,
    box,
    key,
    plot,
    mesh,
    scale,
    ridge,
  }
}

export function drawStudy(spec, language, model) {
  const d = drawing(spec.id, {}, { language })
  const p = pen(d, model)
  spec.draw(p)
  const zh = language === 'zh'
  const summary = p.sections
    .map((s, i) => String.fromCharCode(97 + i) + (zh ? ' ' : ', ') + s + (zh ? '。' : '. '))
    .join('')
  for (const l of d.layers) if (l.publicationRole === 'panel') l.fontSize = (8 * 25.4 * 1120) / (183 * 72)
  return {
    kind: 'artboard',
    sampleTemplateId: spec.id,
    sampleEdition: language,
    background: white,
    printWidthMm: 183,
    title: loc(spec.title, language),
    width: 1120,
    height: spec.height,
    layers: d.layers,
    sampleCaption:
      summary +
      loc(spec.caption, language) +
      (zh ? ' 教学示意与模拟数据。' : ' Synthetic data and schematic illustrations.'),
  }
}
