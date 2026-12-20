import { label, line } from './charts.mjs'
export const examples = ['apparatus-section', 'microstructure', 'graphical-abstract', 'image-data']
const ink = '#19232a',
  blue = '#246598',
  red = '#b33536',
  sand = '#d6c5a5'
const range = (n) => Array.from({ length: n }, (_, i) => i)
const number = (v) => +v.toFixed(2)

// Reuse one deterministic grain section across time. Solid boundaries stay fixed.
function section(seed) {
  const random = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
  const sites = range(14 * 14).map((i) => [
    ((i % 14) - 1 + 0.84 * random()) * 18,
    (Math.floor(i / 14) - 1 + 0.84 * random()) * 18,
  ])
  let grains = ''
  for (const [x, y] of sites) {
    let poly = [
      [-36, -36],
      [260, -36],
      [260, 260],
      [-36, 260],
    ]
    for (const [a, b] of sites) {
      const dx = a - x,
        dy = b - y
      if ((!dx && !dy) || Math.hypot(dx, dy) > 53) continue
      const distance = ([u, v]) => (u - (a + x) / 2) * dx + (v - (b + y) / 2) * dy
      const clip = []
      poly.forEach((p, i) => {
        const q = poly[(i + 1) % poly.length],
          d = distance(p),
          e = distance(q)
        if (d <= 0) clip.push(p)
        if (d * e < 0) clip.push([p[0] + ((q[0] - p[0]) * d) / (d - e), p[1] + ((q[1] - p[1]) * d) / (d - e)])
      })
      poly = clip
    }
    const scale = 0.72 + 0.23 * random()
    const edges = poly.map(([u, v]) => [x + scale * (u - x), y + scale * (v - y)])
    const mid = (i) => edges[i].map((v, j) => number((v + edges[(i + 1) % edges.length][j]) / 2)).join(' ')
    if (edges.length > 2)
      grains +=
        'M' +
        mid(edges.length - 1) +
        edges.map((p, i) => 'Q' + p.map(number).join(' ') + ' ' + mid(i)).join('') +
        'Z'
  }
  return grains
}

// Alternate plate at single-column width. Preserve IDs, values and drawing order.
function plateSizes(layers) {
  const panels = {
    a: [0, 0, 70, 72, 1.58],
    b: [431, 22, 737, 42, 1.14],
    c: [831, 28, 746, 404, 1.28],
    d: [38, 369, 67, 816, 1.67],
    e: [744, 349, 157, 1217, 2.52],
  }
  const fixed = {
    'panel-a': { x: 8, y: 7 },
    'panel-b': { x: 670, y: 7 },
    'panel-c': { x: 670, y: 380 },
    'panel-d': { x: 8, y: 735 },
    'panel-e': { x: 8, y: 1155 },
    zoom1: { x1: 737 + 109 * 1.14, y1: 42 + 155 * 1.14, x2: 746 + 24 * 1.28, y2: 404 + 6 * 1.28 },
    zoom2: { x1: 737 + 180 * 1.14, y1: 42 + 155 * 1.14, x2: 746 + 194 * 1.28, y2: 404 + 6 * 1.28 },
  }
  const wide = {},
    narrow = {}
  for (const l of layers) {
    const [u, v, x, y, s] = panels[l.groupId]
    const original = {},
      next = {}
    for (const key of ['x', 'x1', 'x2', 'y', 'y1', 'y2', 'width', 'height', 'fontSize', 'strokeWidth']) {
      if (!Number.isFinite(l[key])) continue
      original[key] = l[key]
      if (fixed[l.id]?.[key] != null) next[key] = fixed[l.id][key]
      else if (key[0] === 'x') next[key] = x + (l[key] - u) * s
      else if (key[0] === 'y') next[key] = y + (l[key] - v) * s
      else next[key] = s * l[key]
    }
    wide[l.id] = original
    narrow[l.id] = next
  }
  return { maxSingleMm: 110, wide: { height: 584, geometry: wide }, narrow: { height: 1815, geometry: narrow } }
}

export function hybrid(type, { scene, image, rows, language = 'en' }) {
  const zh = language === 'zh',
    t = (en, cn) => (zh ? cn : en)
  const layers = []
  let groupId = 'a',
    height
  const put = (l) => layers.push({ ...l, groupId, groupName: 'Panel ' + groupId })
  const text = (key, str, x, y, w, align = 'left', props = {}) =>
    put(label(key, str, x, y, w, { color: ink, fontSize: 13.5, height: 18, align, svgBaseline: true, ...props }))
  const panel = (letter, x, y) => {
    groupId = letter
    text('panel-' + letter, letter, x, y, 20, 'left', {
      publicationRole: 'panel',
      fontWeight: 700,
      fontSize: 17.27,
    })
  }
  const rule = (key, x, y, u, v, props = {}) =>
    put(line(key, x, y, u, v, { stroke: ink, strokeWidth: 1, ...props }))
  const fragment = (id, x, y, w, h, svg) =>
    put({
      kind: 'svg',
      id,
      x,
      y,
      width: w,
      height: h,
      svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}">${svg}</svg>`,
    })
  const box = (id, x, y, width, height, fill, stroke = 'none', strokeWidth = 1) =>
    put({ id, x, y, width, height, kind: 'shape', shape: 'rect', fill, stroke, strokeWidth })
  const photo = (id, x, y, size, crop) =>
    put({
      kind: 'image',
      id,
      x,
      y,
      width: size,
      height: size,
      assetId: image,
      crop,
      ai: true,
      naturalWidth: 1254,
      naturalHeight: 1254,
    })
  const data = rows.slice(1).map((r) => r.map((v) => (String(v).trim() === '' ? NaN : Number(v))))
  if (
    !data.length ||
    !data.every(([x, y]) => Number.isFinite(x) && Number.isFinite(y) && x >= 0 && y >= 0) ||
    !data.some(([x, y]) => x > 0 && y > 0)
  )
    throw Error('Expected positive time and height')
  const k = data.reduce((s, [x, y]) => s + x * y * y, 0) / data.reduce((s, [x]) => s + x * x, 0)
  function chamber(x, y, s) {
    put({
      id: 'holder',
      kind: 'scene',
      x,
      y,
      width: s,
      height: s,
      module: scene,
      azimuth: 41,
      elevation: 20,
      distance: 7.1,
      target: [0, -0.11, 0],
      params: { front: 0.08, liquid: blue },
      renderWidth: 1500,
    })
    for (const [name, en, cn, u, v, right] of [
      ['sample', 'Porous bed', '多孔床', 0.22, 0.115, false],
      ['wall', 'Sleeve', '外壁', 0.815, 0.237, true],
      ['front', 'Wetting front', '浸润前沿', 0.195, 0.49, false],
      ['reservoir', 'Reservoir', '储液池', 0.192, 0.876, false],
    ]) {
      const px = x + u * s,
        py = y + v * s
      rule('guide-' + name, 0, 0, px, py, { anchor: { scene: 'holder', name, label: name } })
      text(name, t(en, cn), right ? px + 3 : px - 101, py - 11, 97, right ? 'left' : 'right')
    }
  }
  function capillary(x, y) {
    fragment(
      'meniscus',
      x,
      y,
      218,
      192,
      `<defs>
      <linearGradient id="water" x2="0" y2="1"><stop stop-color="#9bcadd"/><stop offset="1" stop-color="#4382ac"/></linearGradient>
      <pattern id="grain" width="6" height="6" patternUnits="userSpaceOnUse"><path d="M0 6L6 0" stroke="#b5a586" stroke-width=".8"/></pattern>
      </defs><rect x="24" y="6" width="23" height="181" fill="#ede4d4"/><rect x="171" y="6" width="23" height="181" fill="#ede4d4"/>
      <path d="M24 6h23v181H24zM171 6h23v181h-23z" fill="url(#grain)" stroke="#554d3d"/>
      <path d="M47 69 Q109 151 171 69V187H47Z" fill="url(#water)"/>
      <path d="M47 69Q109 151 171 69" fill="none" stroke="${blue}" stroke-width="2"/>
      <path d="M109 12V184M47 69l47 62" stroke="${ink}" stroke-dasharray="4 3" fill="none"/>
      <path d="M47 104A35 35 0 0 0 68 97M109 30H171" stroke="${red}" stroke-width="1.4" fill="none"/>
      <path d="M109 30l7 -3v6ZM171 30l-7 -3v6Z" fill="${red}"/>`,
    )
    text('radius', 'r', x + 135, y + 8, 20, 'left', { italic: true, color: red })
    text('angle', 'θ', x + 54, y + 105, 16, 'left', { italic: true, color: red })
    text('vapour', t('Gas', '气相'), x + 53, y + 37, 52, 'center')
    text('liquid', t('Liquid', '液相'), x + 118, y + 143, 48, 'center', { color: '#fff' })
  }
  function axis(key, x, y, w, h, xMax, yMax, xTitle, yTitle, nx, ny) {
    rule(key + '-x', x, y + h, x + w, y + h)
    rule(key + '-y', x, y, x, y + h)
    for (const i of range(nx + 1)) {
      const u = x + (i * w) / nx
      rule(key + '-tx' + i, u, y + h, u, y + h + 5)
      text(key + '-x' + i, String(number((xMax * i) / nx)), u - 26, y + h + 8, 52, 'center')
    }
    for (const i of range(ny + 1)) {
      const v = y + h - (i * h) / ny
      rule(key + '-ty' + i, x - 5, v, x, v)
      text(key + '-y' + i, String(number((yMax * i) / ny)), x - 50, v - 8, 41, 'right')
    }
    text(key + '-xt', xTitle, x, y + h + 30, w, 'center')
    text(key + '-yt', yTitle, x - 45 - h / 2, y + h / 2 - 9, h, 'center', { rotation: -90 })
    return ([a, b]) => [x + (a * w) / xMax, y + h - (b * h) / yMax]
  }
  function trace(key, points, color, dashed = false) {
    const x = Math.min(...points.map((p) => p[0])),
      y = Math.min(...points.map((p) => p[1]))
    const width = Math.max(...points.map((p) => p[0])) - x || 1,
      height = Math.max(...points.map((p) => p[1])) - y || 1
    put({
      kind: 'shape',
      shape: 'path',
      role: 'data',
      id: key,
      x,
      y,
      width,
      height,
      stroke: color,
      strokeWidth: 1.95,
      dashed,
      fill: 'none',
      pathCommands: points.map(([a, b], i) => [i ? 'L' : 'M', (a - x) / width, (b - y) / height]),
    })
  }
  function kinetics(key, x, y, w, h, squared = false) {
    const maxTime = Math.max(...data.map((p) => p[0])),
      xMax = Math.ceil(maxTime / 4) * 4
    const maxY = Math.max(...data.map((p) => p[1]), Math.sqrt(k * xMax))
    const yMax = squared ? Math.ceil(maxY ** 2 / 8 - 1e-9) * 8 : Math.ceil(maxY / 3) * 3
    const project = axis(
      key,
      x,
      y,
      w,
      h,
      xMax,
      yMax,
      t('Time, t (s)', '时间 t (s)'),
      squared
        ? t('Squared height, h² (mm²)', '浸润高度平方 h² (mm²)')
        : t('Front height, h (mm)', '浸润高度 h (mm)'),
      4,
      squared ? 4 : 3,
    )
    trace(
      key + '-model',
      range(121).map((i) => {
        const t = xMax * (i / 120) ** 2
        return project([t, squared ? k * t : Math.sqrt(k * t)])
      }),
      blue,
    )
    for (const [i, [a, b]] of data.entries()) {
      const [u, v] = project([a, squared ? b * b : b])
      put({
        kind: 'shape',
        role: 'data',
        shape: 'ellipse',
        id: key + '-obs-' + i,
        x: u - 3.9,
        y: v - 3.9,
        width: 7.8,
        height: 7.8,
        stroke: blue,
        strokeWidth: 1.6,
        fill: 'white',
      })
    }
    text(key + '-eq', squared ? 'h² = Kt' : 'h = √(Kt)', x + w * 0.46, y + h * 0.71, 120, 'center', {
      italic: true,
      color: blue,
      fontSize: 15,
    })
    if (squared) text(key + '-k', 'K = ' + k.toFixed(2) + ' mm² s⁻¹', x + w * 0.43, y + h * 0.83, 155, 'center')
  }
  function pressure(x, y, w, h) {
    const project = axis(
      'pc',
      x,
      y,
      w,
      h,
      50,
      32,
      t('Pore radius, r (µm)', '孔隙半径 r (µm)'),
      t('Capillary pressure (kPa)', '毛细压力 (kPa)'),
      5,
      4,
    )
    for (const [i, theta] of [30, 60, 80].entries()) {
      const color = [blue, '#368979', red][i]
      trace(
        'angle-' + theta,
        range(91).map((j) => project([5 + j * 0.5, (144 * Math.cos((theta * Math.PI) / 180)) / (5 + j * 0.5)])),
        color,
        i === 1,
      )
      rule('swatch-' + i, x + w - 104, y + 15 + i * 21, x + w - 76, y + 15 + i * 21, {
        stroke: color,
        strokeWidth: 2,
        dashed: i === 1,
      })
      text('legend-' + i, 'θ = ' + theta + '°', x + w - 70, y + 6 + i * 21, 70)
    }
  }
  function fields(x, y, size, gap, times) {
    const grains = section(328)
    for (const [i, time] of times.entries()) {
      const left = x + i * (size + gap),
        front = 200 - Math.min(200, (200 * Math.sqrt(k * time)) / 6)
      const edge = range(41)
        .map((j) => j * 5 + ' ' + number(time ? front + 3.5 * Math.sin(j * 0.41) + 3 * Math.sin(j * 1.1) : 200))
        .join(' ')
      fragment(
        'field-' + i,
        left,
        y,
        size,
        size,
        `<g transform="scale(${size / 200})"><rect width="200" height="200" fill="#f7f9fa"/><polygon points="0 200 ${edge} 200 200" fill="${blue}"/><path d="${grains}" fill="${sand}" stroke="#968b75" stroke-width=".84"/></g>`,
      )
      box('border-' + i, left, y, size, size, 'none', '#666f73', 0.8)
      text('time-' + i, 't = ' + time + ' s', left, y - 24, size, 'center')
      if (time > 0)
        rule('front-' + i, left - 2, y + (front * size) / 200, left + size + 2, y + (front * size) / 200, {
          stroke: red,
          dashed: true,
          strokeWidth: 1.5,
        })
    }
  }
  if (type === 'graphical-abstract') {
    height = 584
    panel('a', 6, 4)
    chamber(33, -3, 340)
    panel('b', 398, 4)
    photo('material', 431, 22, 263)
    box('region', 540, 106, 71, 71, 'none', red, 1.8)
    panel('c', 779, 4)
    capillary(831, 28)
    text('laplace', 'Δp = 2γ cos θ / r', 813, 243, 255, 'center', { italic: true, fontSize: 15 })
    rule('zoom1', 611, 106, 849, 34, { stroke: red, dashed: true })
    rule('zoom2', 611, 177, 849, 214, { stroke: red, dashed: true })
    panel('d', 6, 326)
    fields(38, 369, 178, 28, [0.5, 2, 8])
    panel('e', 662, 326)
    kinetics('rise', 744, 349, 345, 181)
  } else if (type === 'apparatus-section') {
    height = 570
    panel('a', 7, 8)
    chamber(52, 0, 510)
    panel('b', 599, 8)
    kinetics('height', 698, 26, 385, 188)
    panel('c', 599, 289)
    kinetics('linear', 698, 312, 385, 197, true)
    rule('inlet', 302, 530, 302, 466, { stroke: blue, arrowEnd: true, strokeWidth: 2 })
    text('inlet-label', t('Liquid supply', '液体供给'), 202, 533, 200, 'center', { color: blue })
  } else if (type === 'microstructure') {
    height = 636
    panel('a', 5, 6)
    photo('matrix', 37, 23, 289)
    panel('b', 417, 6)
    photo('zoom', 445, 23, 289, { x: 390, y: 243, width: 600, height: 600 })
    const u = 37 + (390 * 289) / 1254,
      v = 23 + (243 * 289) / 1254,
      size = (600 * 289) / 1254
    box('roi', u, v, size, size, 'none', red, 1.8)
    for (const i of [0, 1])
      rule('roi-' + i, u + size, v + i * size, 445, 23 + i * 289, { stroke: red, dashed: true })
    panel('c', 810, 6)
    capillary(859, 40)
    text('pressure', 'Δp = 2γ cos θ / r', 833, 260, 270, 'center', { italic: true, fontSize: 15 })
    panel('d', 5, 348)
    pressure(91, 375, 419, 200)
    panel('e', 569, 348)
    kinetics('height', 654, 375, 427, 200)
  } else {
    height = 581
    panel('a', 6, 6)
    fields(38, 45, 194, 20, [0, 0.5, 1, 2, 8])
    panel('b', 6, 284)
    kinetics('rise', 91, 314, 420, 204)
    panel('c', 565, 284)
    kinetics('linear', 652, 314, 433, 204, true)
    for (const [i, name] of [
      t('Solid', '固相'),
      t('Liquid', '液相'),
      t('Gas', '气相'),
      t('Wetting front', '浸润前沿'),
    ].entries()) {
      const x = 330 + 121 * i
      if (i === 3) rule('key-f', x, 266, x + 31, 266, { stroke: red, dashed: true, strokeWidth: 1.5 })
      else box('key-' + i, x, 259, 21, 13, [sand, blue, '#f7f9fa'][i], '#667079', 0.7)
      text('key-text-' + i, name, x + (i === 3 ? 36 : 28), 256, 115)
    }
  }
  const sampleCaption = {
    'graphical-abstract': t(
      'a, Section through an imbibition cell. b, AI-generated pore schematic. c, Meniscus in an ideal cylindrical pore. d, Calculated front positions in a fixed granular section. e, Model heights at integer times (circles) and square-root law (line).',
      'a 浸润池剖面。b 生成式 AI 绘制的孔隙示意。c 圆柱孔中的理想弯月面。d 固定颗粒截面上的模型前沿。e 整秒时刻的模型高度（圆点）及平方根规律（曲线）。',
    ),
    'image-data': t(
      'a, Simulated wetting front in a 6-mm-high granular section at five times. b, c, Model heights and their squares plotted against time. The through-origin slope is K.',
      'a 同一高度为 6 mm 的模拟颗粒截面在五个时刻的浸润前沿。b、c 模型高度及其平方与时间的关系，过原点拟合的斜率为 K。',
    ),
    'apparatus-section': t(
      'a, Section of a porous specimen and its liquid reservoir. b, c, Model front heights and their squares against time. The slope of the linearized curve gives K.',
      'a 多孔试样及储液池的剖面。b、c 模型前沿高度及其平方与时间的关系，线性化曲线的斜率为 K。',
    ),
    microstructure: t(
      'a, b, AI-generated pore schematic and crop from the boxed region. c, Contact angle measured through the liquid. d, Pressure difference for a surface tension of 72 mN/m. e, Model front height.',
      'a、b 生成式 AI 绘制的孔隙示意及框选区域原图裁剪。c 从液相一侧定义的接触角。d 表面张力为 72 mN/m 时的压差。e 模型前沿高度。',
    ),
  }[type]
  return {
    kind: 'artboard',
    sampleCaption,
    ...(type === 'graphical-abstract' ? { plateSizes: plateSizes(layers), plateSize: 'wide' } : {}),
    title: {
      'image-data': 'Front propagation',
      microstructure: 'Capillary pressure',
      'apparatus-section': 'Imbibition kinetics',
      'graphical-abstract': 'Capillary transport',
    }[type],
    example: true,
    width: 1120,
    height,
    printWidthMm: 183,
    background: '#fff',
    layers,
  }
}
