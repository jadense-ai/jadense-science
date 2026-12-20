// No synthetic observations here. The caller supplies the source CSV and column names.
export const label = (id, text, x, y, width, props = {}) => ({
  kind: 'text',
  id,
  text,
  x,
  y,
  width,
  height: 21,
  fontFamily: 'Arial',
  fontWeight: 400,
  fontSize: 14,
  color: '#20333d',
  ...props,
})
export const line = (id, x1, y1, x2, y2, props = {}) => ({
  kind: 'connector',
  id,
  x1,
  y1,
  x2,
  y2,
  stroke: '#516979',
  strokeWidth: 1.3,
  arrowEnd: false,
  ...props,
})
export function chart(rows, { x = 110, y = 100, w = 700, h = 295, variant = 0, nice = false } = {}) {
  const [names, ...values] = rows
  if (names.length !== 2 || values.length < 2)
    throw Error('Expected two CSV columns with headers and at least two rows')
  const pts = values.map((row) => row.slice(0, 2).map((v) => (v.trim() === '' ? NaN : Number(v))))
  if (pts.some((p) => p.length !== 2 || !p.every(Number.isFinite))) throw Error('Non-numeric observation')
  const min = (axis) => pts.reduce((a, p) => Math.min(a, p[axis]), Infinity)
  const max = (axis) => pts.reduce((a, p) => Math.max(a, p[axis]), -Infinity)
  const x0 = min(0),
    x1 = max(0),
    y0 = variant === 2 ? Math.min(0, min(1)) : min(1),
    y1 = variant === 2 ? Math.max(0, max(1)) : nice ? Math.ceil(max(1)) : max(1)
  // Keep the raw pairings in all three views. No inference or uncertainty is invented.
  if (variant === 1) w -= 160
  if (variant === 2) {
    const X = (v) => x + (w * (v - y0)) / (y1 - y0 || 1)
    const Y = (i) => y + (h * (i + 0.5)) / pts.length
    const zero = X(0),
      spacing = h / pts.length,
      step = Math.max(1, Math.ceil(28 / spacing))
    const out = [
      line('x-axis', x, y + h, x + w, y + h),
      line('y-axis', zero, y, zero, y + h),
      label('x-label', names[1], x, y + h + 35, w, { align: 'center' }),
      label('y-label', names[0], x - 100, y - 35, 88, { align: 'right' }),
    ]
    for (let i = 0; i <= 4; i++) {
      const u = x + (w * i) / 4
      out.push(
        line('tick-' + i, u, y + h, u, y + h + 6),
        label('xt-' + i, String(+(y0 + (i / 4) * (y1 - y0)).toPrecision(4)), u - 42, y + h + 8, 84, {
          align: 'center',
        }),
      )
    }
    pts.forEach(([a, b], i) => {
      const v = Y(i),
        u = X(b),
        r = Math.min(5, spacing * 0.35),
        color = b >= 0 ? '#235e8e' : '#b64629'
      if (i % step === 0) out.push(label('yt-' + i, String(a), x - 100, v - 10, 88, { align: 'right' }))
      out.push(line('stem-' + i, zero, v, u, v, { stroke: color, strokeWidth: Math.min(2, spacing / 2) }), {
        kind: 'shape',
        role: 'data',
        shape: 'ellipse',
        id: 'point-' + i,
        x: u - r,
        y: v - r,
        width: 2 * r,
        height: 2 * r,
        fill: color,
        stroke: 'none',
      })
    })
    return out.map((l) => ({ ...l, groupId: 'plot', groupName: 'Zero baseline' }))
  }
  const project = ([a, b]) => [x + (w * (a - x0)) / (x1 - x0 || 1), y + h - (h * (b - y0)) / (y1 - y0 || 1)]
  const layers = [
    line('y-axis', x, y, x, y + h),
    line('x-axis', x, y + h, x + w, y + h),
    label('x-label', names[0], x, y + h + 33, w, { align: 'center' }),
    label('y-label', names[1], x - 6, y - 33, w),
  ]
  for (let i = 0; i <= (nice ? 6 : 4); i++) {
    const f = i / (nice ? 6 : 4),
      tx = x + (w * i) / 4,
      ty = y + h - h * f
    const fmt = (v) => String(+v.toPrecision(4))
    if (y0 !== y1 || i === 0)
      layers.push(
        line('grid-' + i, x, ty, x + w, ty, { stroke: '#c5d2d6', strokeWidth: 0.72 }),
        label('yt-' + i, fmt(y0 + f * (y1 - y0)), x - 90, ty - 9, 85, { align: 'right' }),
      )
    if (i <= 4 && (x0 !== x1 || i === 0))
      layers.push(label('xt-' + i, fmt(x0 + (i / 4) * (x1 - x0)), tx - 40, y + h + 6, 80, { align: 'center' }))
  }
  const pos = pts.map(project)
  if (!variant)
    layers.push({
      kind: 'shape',
      shape: 'path',
      id: 'curve',
      x,
      y,
      width: w,
      height: h,
      stroke: '#087966',
      strokeWidth: 2,
      fill: 'none',
      role: 'data',
      pathCommands: pos.map(([a, b], i) => [i ? 'L' : 'M', (a - x) / w, (b - y) / h]),
    })
  if (variant || pos.length < 150)
    pos.forEach(([a, b], i) => {
      if (variant === 1)
        layers.push(
          line('strip-' + i, x + w + 60, b, x + w + 99, b, { stroke: '#365f99', strokeWidth: 1.65, role: 'data' }),
        )
      layers.push({
        kind: 'shape',
        role: 'data',
        shape: 'ellipse',
        id: 'point-' + i,
        x: a - 4,
        y: b - 4,
        width: 8,
        height: 8,
        fill: variant ? '#365f99' : '#087966',
        stroke: '#fff',
        strokeWidth: 0.9,
      })
    })
  if (variant === 1)
    layers.push(
      line('side-axis', x + w + 60, y, x + w + 60, y + h),
      label('sample-size', 'n = ' + pts.length, x + w + 34, y - 33, 100, { align: 'center', italic: true }),
    )
  return layers.map((l) => ({ ...l, groupId: 'plot', groupName: 'Observations' }))
}
export function concept(brief, variant) {
  const steps = brief.split(/\s*(?:→|->|=>|；|;)\s*/).filter(Boolean)
  if (steps.length !== 3)
    throw Error(
      'Supply three original boards via --file, two-column CSV via --data, or three terms separated by → for a relationship sketch',
    )
  const fields = steps
  const pos = [
    [
      [45, 210],
      [345, 210],
      [645, 210],
    ],
    [
      [345, 135],
      [85, 345],
      [605, 345],
    ],
    [
      [85, 155],
      [85, 345],
      [593, 250],
    ],
  ][variant]
  const layers = []
  for (const [i, [x, y]] of pos.entries()) {
    const accent = ['#177b70', '#376093', '#a4512e'][i]
    layers.push(
      {
        id: 'node-' + i,
        kind: 'shape',
        shape: variant === 1 ? 'ellipse' : 'rect',
        x,
        y,
        width: 210,
        height: 80,
        stroke: accent,
        strokeWidth: 2,
        fill: ['#e3f3ee', '#eaf0f7', '#fbefe4'][i],
      },
      label('topic-' + i, fields[i], x, y + 29, 210, { align: 'center', fontSize: 17, color: accent }),
    )
    if (i)
      layers.push(
        line('link-' + i, 0, 0, 0, 0, {
          fromLayerId: 'node-' + (variant === 1 ? 0 : variant === 2 ? i - 1 : i - 1),
          toLayerId: 'node-' + (variant === 2 ? 2 : i),
          arrowEnd: true,
          curve: variant ? 'curved' : 'straight',
        }),
      )
  }
  return layers
}
export default function ({ rows, brief, variant = 0 }) {
  const title = brief || 'Study design'
  return {
    title,
    width: 900,
    height: 500,
    printWidthMm: 183,
    background: '#ffffff',
    layers: rows ? chart(rows, { variant }) : concept(title, variant),
  }
}
