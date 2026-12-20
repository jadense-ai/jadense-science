import { study, ink, grey, white, mix, pale } from './pen.js'

const rgb = '#3369ac',
  depth = '#007f7b',
  fusion = '#7958a1',
  grasp = '#bc5b25'
const wire = '#415873',
  frame = '#97adbf'
const eye = [1.4, 2.4, -1.1],
  focus = [0, 0.16, 0]
const [x, y, z] = eye.map((v, i) => v - focus[i])
const sensor = {
  azimuth: (Math.atan2(x, z) * 180) / Math.PI,
  elevation: (Math.atan2(y, Math.hypot(x, z)) * 180) / Math.PI,
  distance: Math.hypot(x, y, z),
  target: focus,
  fov: 43,
}

function model(p, view, x, y, w, h, camera) {
  const names = {
    cell: 'Robot workcell|机器人抓取工位',
    rgb: 'Color image|彩色图',
    depth: 'Depth map|深度图',
    grip: 'Gripper and gear|夹爪与齿轮',
  }
  p.scene(x, y, w, h, {
    id: 'grasp-' + view,
    name: p.tr(names[view]),
    renderWidth: Math.ceil(w * 3.5),
    ...camera,
    params: { view, teeth: 20, gearColor: '#178993', opening: 2, eye, focus },
  })
}

function station(p, large) {
  const title = 'Robot workcell|机器人抓取工位'
  p.panel(8, 3, title, title)
  const s = large ? 1.49 : 1
  model(p, 'cell', 0, 23, 430 * s, 244 * s, {
    azimuth: 18,
    elevation: 21,
    distance: 11.8,
    target: [-0.42, 0.9, 0],
    fov: 24,
  })
  for (const [name, label, u, v, end] of [
    ['arm', 'Arm|机械臂', 57, 55, 81],
    ['sensor', 'RGB-D', 253, 21, 280],
    ['gear', 'Gear|齿轮', 161, 226, 184],
  ]) {
    p.text(u * s, 23 + v * s, label, ink, 14)
    p.d.line(p.tr(label), 0, 0, end * s, 23 + v * s, wire, 1.1, {
      anchor: { scene: 'grasp-cell', name },
    })
  }
}

function pair(p) {
  const title = 'Aligned RGB-D inputs|配准的 RGB-D 输入'
  p.panel(426, 3, title, title)
  p.rule(422, 12, 422, 260, '#ccd7df')
  p.rule(801, 12, 801, 260, '#ccd7df')
  for (const [view, u, label, channels, c] of [
    ['rgb', 441, 'RGB', 3, rgb],
    ['depth', 621, 'Depth|深度', 1, depth],
  ]) {
    p.text(u + 81, 44, label, c, 14, true)
    model(p, view, u, 59, 162, 162, sensor)
    p.rect(u, 59, 162, 162, '', c, 1)
    p.text(u + 81, 237, '224 × 224 × ' + channels, ink, 13)
  }
  const stops = ['#261f59', '#2e6bb5', '#3bc4b3', '#fcde7d']
  p.left(623, 257, 'Far|远', grey, 12)
  p.right(781, 257, 'Near|近', grey, 12)
  for (let i = 0; i < 24; i++) {
    const k = Math.floor(i / 8)
    p.rect(651 + i * 4, 253, 4.2, 8, mix(stops[k], stops[k + 1], (i % 8) / 7))
  }
}

function detail(p, large) {
  const title = 'Grasp pose and jaw opening|抓取位姿与夹爪开度'
  const u = large ? 649 : 817,
    s = large ? 1.53 : 1
  p.panel(u - 7, 3, title, title)
  model(p, 'grip', u, 20, 292 * s, 244 * s, {
    azimuth: 24,
    elevation: 27,
    distance: 6.05,
    target: [0, 0.6, 0],
    fov: 25,
  })
  const h = 20 + 236 * s,
    mid = u + 145 * s
  for (const [name, dx, sign] of [
    ['left', 63, -1],
    ['right', 227, 1],
  ]) {
    const x = u + dx * s
    p.d.line(name, 0, 0, x, h + 5, wire, 1, { dashed: true, anchor: { scene: 'grasp-grip', name } })
    p.arrow(mid + 11 * sign, h, x, h, wire, 1.4)
  }
  p.text(mid, h, 'w', grasp, 15, true)
}

// The grids are glyphs. The tensor shapes below them give the actual dimensions.
function diagram(p) {
  const { d, tr, text, rule, dot } = p
  const block = (x, y, w, h, color, name, tint = 0.86, dashed = false) =>
    d.rect(tr(name), x, y, w, h, tint ? pale(color, tint) : '', {
      shape: 'rounded',
      radius: dashed ? 12 : 7,
      stroke: color,
      strokeWidth: 1.15,
      dashed,
    })
  const arrow = (x, y, u, v = y, c = wire) => d.line('Flow', x, y, u, v, c, 1.55, { arrowEnd: true })
  function route(points, c = wire) {
    for (let i = 1; i < points.length - 1; i++) rule(...points[i - 1], ...points[i], c, 1.4)
    arrow(...points.at(-2), ...points.at(-1), c)
  }
  function op(x, y, w, a, b, color, h = 45) {
    block(x, y - h / 2, w, h, color, a)
    text(x + w / 2, y - (b ? 9 : 0), a, ink, 13.5, true)
    if (b) text(x + w / 2, y + 9, b, ink, 13)
  }
  function node(x, y, sign, c) {
    dot(x, y, 10, white, c, 1.5)
    text(x, y - 0.5, sign, c, 15, true)
  }
  function grid(x, y, w, h, cols, rows, c, value, gap = 1) {
    // Combine cells of the same shade into one editable vector path.
    const bins = new Map()
    for (let j = 0; j < rows; j++)
      for (let i = 0; i < cols; i++) {
        const color = pale(c, value(i, j))
        if (!bins.has(color)) bins.set(color, [])
        const l = x + (i * w) / cols,
          t = y + (j * h) / rows
        const r = l + w / cols - gap,
          b = t + h / rows - gap
        bins.get(color).push(['M', l, t], ['L', r, t], ['L', r, b], ['L', l, b], ['Z'])
      }
    for (const [color, commands] of bins) d.path('Tokens', commands, color, '', 0)
  }
  function tokens(x, y, color, rows = 4) {
    grid(x, y - 20, 54, 40, 6, rows, color, (i, j) => 0.13 + 0.13 * ((i * 3 + j * 5 + i * j) % 6), 1.4)
  }
  function features(x, y, size, index, color) {
    const planes = 2 + index
    for (let i = planes; i >= 0; i--)
      p.rect(
        x - size / 2 + (i - planes / 2) * 4,
        y - size / 2 - (i - planes / 2) * 3,
        size,
        size,
        pale(color, i ? 0.61 : 0.85),
        color,
        1,
      )
    grid(
      x - size / 2 - planes * 2 + 2,
      y - size / 2 + planes * 1.5 + 2,
      size - 3,
      size - 3,
      5,
      5,
      color,
      (i, j) => 0.28 + 0.11 * ((i + j * 2 + index + i * j) % 5),
    )
  }
  function band(title, h) {
    p.panel(11, 7, title, title)
    d.rect(tr(title), 8, 2, 1104, h - 4, '', {
      shape: 'rounded',
      radius: 17,
      stroke: frame,
      strokeWidth: 1.25,
    })
  }
  return { block, arrow, route, op, node, grid, tokens, features, band }
}

function encoder(p) {
  const { text, dot, rule } = p
  const { block, arrow, route, op, node, grid, tokens, features, band } = diagram(p)
  band('Dual-stream encoder and cross-modal attention|双分支编码与跨模态注意力', 214)
  const stages = [
    [224, 43, 56, 64],
    [311, 35, 28, 128],
    [398, 27, 14, 256],
  ]
  for (const [x] of stages) text(x, 44, 'Res × 2', grey, 12)
  for (const [y, label, c] of [
    [82, 'RGB', rgb],
    [164, 'Depth|深度', depth],
  ]) {
    text(49, y, label, c, 14, true)
    arrow(76, y, 95, y, c)
    op(97, y, 77, 'Conv', 'Pool ↓4', c)
    arrow(175, y, 196, y, c)
    stages.forEach(([x, size, res, channels], i) => {
      features(x, y, size, i, c)
      text(x, y + 36, res + '² × ' + channels, grey, 12.5)
      arrow(x + 29, y, x + 58, y, c)
    })
    op(458, y, 76, '1 × 1', 'Flatten|展平', c)
    arrow(535, y, 557, y, c)
    tokens(560, y, c)
    text(587, y + 35, '196 × 256', grey, 12.5)
  }
  block(650, 39, 311, 159, frame, 'Cross-attention|交叉注意力', 0, true)
  text(782, 56, '8 heads|8 个注意力头', fusion, 13, true)
  arrow(615, 82, 665, 82, rgb)
  dot(633, 82, 3.1, rgb)
  route(
    [
      [633, 82],
      [633, 24],
      [918, 24],
      [918, 96],
    ],
    rgb,
  )
  text(774, 15, 'Residual|残差连接', rgb, 12.5)
  rule(615, 164, 638, 164, depth, 1.55)
  dot(638, 164, 3, depth)
  for (const y of [132, 174])
    route(
      [
        [638, 164],
        [638, y],
        [665, y],
      ],
      depth,
    )
  for (const [y, k, c] of [
    [82, 'Q', rgb],
    [132, 'K', depth],
    [174, 'V', depth],
  ]) {
    op(667, y, 36, k, '', c, 29)
    if (k !== 'V') arrow(704, y, 745, k === 'Q' ? 91 : 123, c)
  }
  for (let i = 2; i >= 0; i--) p.rect(748 + 4 * i, 79 - 4 * i, 62, 62, pale(fusion, 0.88), fusion, 1)
  grid(750, 81, 59, 59, 7, 7, fusion, (i, j) => 0.12 + Math.min(4, Math.abs(i - j)) * 0.19)
  text(779, 154, 'Softmax', fusion, 12.5)
  arrow(819, 108, 845)
  route(
    [
      [704, 174],
      [857, 174],
      [857, 120],
    ],
    depth,
  )
  node(857, 108, '×', fusion)
  arrow(868, 108, 906)
  node(918, 108, '+', fusion)
  arrow(929, 108, 998, 108, fusion)
  text(1040, 56, 'Memory M|融合特征 M', fusion, 14, true)
  for (let i = 2; i >= 0; i--) p.rect(1003 + i * 5, 84 - i * 4, 70, 56, pale(fusion, 0.87), fusion, 1)
  grid(1006, 87, 65, 51, 7, 6, fusion, (i, j) => 0.1 + 0.12 * ((i * j + j + i * 3) % 6))
  text(1040, 161, '196 × 256', ink, 13)
}

function decoder(p) {
  const { text, dot, rule } = p
  const { block, arrow, route, op, node, tokens, band } = diagram(p)
  band('Query decoder and grasp selection|查询解码与抓取选择', 199)
  block(139, 45, 414, 137, frame, 'Decoder|解码器', 0, true)
  text(442, 26, 'Transformer × 3', fusion, 14, true)
  text(74, 46, 'Memory M|融合特征 M', fusion, 13, true)
  tokens(47, 76, fusion)
  route(
    [
      [102, 76],
      [119, 76],
      [119, 68],
      [349, 68],
      [349, 90],
    ],
    fusion,
  )
  text(220, 57, 'K, V', fusion, 12)
  tokens(47, 144, grasp, 8)
  text(74, 111, 'Queries|抓取查询', grasp, 13, true)
  text(74, 179, '8 × 256', grey, 12.5)
  route(
    [
      [102, 144],
      [122, 144],
      [122, 116],
      [156, 116],
    ],
    grasp,
  )
  op(158, 116, 92, 'Self-attn|自注意力', '8 heads|8 个头', grasp)
  arrow(251, 116, 268)
  node(280, 116, '+', grasp)
  text(297, 103, 'Q', grasp, 12)
  arrow(291, 116, 305)
  op(307, 116, 84, 'Cross-attn|交叉注意力', '8 heads|8 个头', fusion)
  arrow(392, 116, 407)
  node(419, 116, '+', fusion)
  arrow(430, 116, 444)
  op(446, 116, 54, 'FFN', '', fusion)
  arrow(501, 116, 516)
  node(528, 116, '+', fusion)
  for (const [start, end, c] of [
    [148, 280, grasp],
    [298, 419, fusion],
    [437, 528, fusion],
  ]) {
    dot(start, 116, 2.6, c)
    route(
      [
        [start, 116],
        [start, 160],
        [end, 160],
        [end, 128],
      ],
      c,
    )
  }
  arrow(539, 116, 572)
  tokens(575, 116, fusion, 8)
  text(602, 78, 'Grasps|候选抓取', ink, 13.5, true)
  text(602, 155, '8 × 256', grey, 12.5)
  rule(630, 111, 652, 111, wire, 1.5)
  rule(652, 61, 652, 161, wire, 1.5)
  dot(652, 111, 3, wire)
  const heads = [
    [61, 'Score|评分', 's', grasp, 'score'],
    [111, '6-DoF pose|六维位姿', 'R, t', rgb, 'pose'],
    [161, 'Jaw width|夹爪开度', 'w', depth, 'width'],
  ]
  for (const [y, name, value, c, key] of heads) {
    arrow(652, y, 674)
    op(676, y, 99, name, '', c, 36)
    p.d.layers.at(-1).id = 'grasp-' + key + '-label'
    arrow(776, y, 798, y, c)
    text(872, y, value, c, 14, true)
    arrow(898, y, 928, y, c)
  }
  for (const [i, h] of [10, 16, 8, 24, 15, 12, 6, 19].entries())
    p.rect(804 + i * 5.6, 73 - h, 4.2, h, i === 3 ? grasp : pale(grasp, 0.56))
  rule(802, 74, 850, 74)
  for (const [u, v, c] of [
    [845, 118, grasp],
    [824, 93, depth],
    [806, 123, rgb],
  ])
    arrow(824, 111, u, v, c)
  dot(824, 111, 2.8, ink)
  for (const x of [804, 843]) p.rect(x, 148, 5, 26, depth)
  p.d.line('w', 811, 161, 841, 161, depth, 1.35, { arrowStart: true, arrowEnd: true })
  block(930, 38, 158, 145, grasp, 'Selection|选择', 0.94)
  text(1009, 57, 'Top score|最高评分', grasp, 14, true)
  text(1009, 81, 'i* = arg maxᵢ sᵢ', ink, 14)
  rule(946, 99, 1072, 99, pale(grasp, 0.54))
  text(1009, 121, 'Selected grasp|选中抓取', ink, 14, true)
  text(1009, 151, '(R, t, w)ᵢ*', grasp, 15, true)
}

function network(p, top) {
  p.d.place([0, 0], [0, top], 1, () => encoder(p))
  p.d.place([0, 0], [0, top + 223], 1, () => decoder(p))
}

const spec = study(
  'rgbd-grasp',
  'RGB-D vision for robotic grasping|RGB-D 视觉引导的机器人抓取',
  '如何从彩色图与深度图选择齿轮的抓取位姿和夹爪开度？',
  '工位几何、配准的 RGB-D 输入、编码器尺寸、注意力方向和输出定义',
  '示意的候选分数与位姿不能当作训练、推理或实机抓取结果。',
  'RGB queries attend to depth keys and values. Eight grasp queries read the fused memory. The highest score selects one pose (R, t) and jaw width w. No trained model or physical trial is shown.|以彩色特征为查询，深度特征为键和值。8 个抓取查询读取融合特征，按最高评分选出位姿 (R, t) 和开度 w。未训练网络或进行实机实验。',
  (p) => {
    station(p, false)
    pair(p)
    detail(p, false)
    network(p, 277)
  },
  705,
  'grasp-cell.mjs',
)
spec.code = 'atlas/grasp.js'
spec.guide = {
  design:
    '蓝色和青色分别表示彩色与深度分支，紫色表示融合特征，橙色表示抓取查询。矩阵图案示意运算，实际形状见张量标注。',
  prompt:
    '使用 Three.js 建模工位、齿轮和夹爪。由同一相机生成配准的彩色图和相机空间深度图，保留独立矢量标注。',
  provenance:
    'grasp-cell.mjs 程序化建模。深度由片元的相机空间距离映射到色带。网络架构为教学设计，输入尺寸为网络约定，特征纹理、权重和评分仅示意。',
  strategy:
    '替换工位几何与相机参数时保持两种输入配准。同步调整各阶段大小、序列长度、注意力方向、候选数和预测头。按真实推理或实验记录更新图注。',
}
spec.variants = {
  network: { ...spec, title: 'Grasp transformer|抓取网络', draw: (p) => network(p, 5), height: 434 },
  hardware: {
    ...spec,
    title: 'Workcell and gripper|工位与夹爪',
    height: 399,
    draw: (p) => {
      station(p, true)
      detail(p, true)
    },
    caption: 'The two views share a single gear and gripper model.|两幅图共用同一齿轮和夹爪模型。',
  },
}
export default spec
