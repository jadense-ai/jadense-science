import {
  study,
  ink,
  grey,
  white,
  blue,
  teal,
  coral,
  colors,
  diverge,
  sin,
  cos,
  exp,
  seq,
  wave,
  gauss,
  pale,
  random,
  range,
} from './pen.js'
import { elevation } from './relief.mjs'
const relief = ['#245977', '#43a19a', '#8eb477', '#dac693', '#ab7960', '#f7f6ee']
const grid = (f, n) => seq(n, (v) => seq(n, (u) => f(u, v)))
export default [
  study(
    'valley-relief',
    'Relief of an incised valley|河谷地貌与高程剖面',
    '河谷横剖面如何随下游位置改变',
    '高程网格、横断线和垂直夸张',
    '模型垂向夸张，不能量取真实坡角',
    'Horizontal distances span 5.6 × 4.5 km. The block exaggerates elevation. The two profiles sample the same surface at 30% and 75% of its length.|水平范围为 5.6 × 4.5 km。三维地形垂向夸张，剖线分别位于纵向长度的 30% 与 75%，三者使用同一高程函数。',
    ({ panel, scene, text, mesh, scale, rule, plot }) => {
      panel(0, 0, 'Valley model|河谷三维模型')
      scene(0, 18, 656, 432, { azimuth: 32, elevation: 34, target: [0, 0.37, 0], distance: 14.4, fov: 23.8 })
      scale(92, 469, 467, relief, 0, 1000, 'Elevation (m)|高程 (m)')
      panel(674, 0, 'Plan and transects|平面与剖线')
      mesh(733, 20, 330, 265, elevation, relief, 112, 90)
      ;[0.3, 0.75].forEach((v, i) => {
        const y = 20 + 265 * v,
          c = [blue, coral][i]
        rule(733, y, 1063, y, white, 2.1)
        rule(733, y, 1063, y, c, 1.4, !!i)
        text(717, y, 'AB'[i], c, 15, true)
        text(1081, y, 'AB'[i] + '′', c, 15, true)
        const a = plot(
          674,
          305 + i * 200,
          446,
          200,
          'Distance (km)|距离 (km)',
          'Elevation (m)|高程 (m)',
          [0, 1.4, 2.8, 4.2, 5.6],
          [0, 500, 1000],
        )
        const data = wave(241, (x) => elevation(x / 5.6, v) * 1000, 0, 5.6)
        a.band(
          [
            [0, 0],
            [5.6, 0],
          ],
          data,
          c,
        )
        a.curve(data, c, !!i)
        text(1045, 321 + i * 200, i ? 'B–B′' : 'A–A′', c, 15, true)
      })
      const f = plot(
        0,
        517,
        644,
        188,
        'Elevation (m)|高程 (m)',
        'Area above elevation (%)|高程以上面积占比 (%)',
        [0, 200, 400, 600, 800, 1000],
        [0, 50, 100],
      )
      const z = grid(elevation, 80).flat()
      f.curve(
        wave(121, (h) => (100 * z.filter((v) => v * 1000 >= h).length) / z.length, 0, 1000),
        teal,
      )
    },
    705,
    'relief.mjs',
  ),

  study(
    'field-interpolation',
    'Reconstructing a sparse gravity field|稀疏重力场的空间重建',
    '采样空区如何影响插值误差',
    '站点、重力异常值和留出区域',
    '残差与异常值使用不同色标',
    'Inverse-distance weights use the fourth power of distance. Residuals are estimates minus the reference. The dashed transect is at mid-height.|权重采用距离四次方的倒数。误差为估计减参考，虚线穿过场地中部。',
    ({ panel, mesh, dot, rule, scale, plot, key }) => {
      const rng = random(42),
        field = (u, v) =>
          24 * gauss(u, 0.34, 0.19) * gauss(v, 0.44, 0.21) - 18 * gauss(u, 0.74, 0.2) * gauss(v, 0.62, 0.24)
      const sites = range(52).map(() => [rng(), rng()])
      const estimate = (x, y) => {
        let a = 0,
          b = 0
        for (const [u, v] of sites) {
          const w = 1 / ((x - u) ** 2 + (y - v) ** 2 + 1e-6) ** 2
          a += field(u, v) * w
          b += w
        }
        return a / b
      }
      const err = (x, y) => estimate(x, y) - field(x, y)
      ;[field, estimate, err].forEach((f, i) => {
        const x = 374 * i,
          m = i === 2 ? 12 : 24,
          s = ['Reference|参考场', 'Interpolation|插值场', 'Residual|残差'][i]
        panel(x, 0, s, s)
        mesh(x + 32, 40, 315, 210, (u, v) => 0.5 + f(u, v) / (2 * m), diverge, 78, 52)
        rule(x + 32, 145, x + 347, 145, ink, 1, true)
        if (i === 1) for (const [u, v] of sites) dot(x + 32 + u * 315, 40 + v * 210, 3, ink, white)
        scale(x + 62, 260, 255, diverge, -m, m, 'mGal')
      })
      const a = plot(
        0,
        318,
        650,
        260,
        'Distance (km)|距离 (km)',
        'Anomaly (mGal)|异常 (mGal)',
        [0, 2, 4, 6, 8, 10],
        [-24, -12, 0, 12, 24],
      )
      key(350, 334, ['Reference|参考', 'Estimate|估计'], 139)
      ;[field, estimate].forEach((f, i) =>
        a.curve(
          wave(151, (x) => f(x / 10, 0.5), 0, 10),
          colors[i],
          !!i,
        ),
      )
      const b = plot(
        676,
        318,
        444,
        260,
        'Reference (mGal)|参考 (mGal)',
        'Estimate (mGal)|估计 (mGal)',
        [-24, -12, 0, 12, 24],
        [-24, -12, 0, 12, 24],
      )
      b.curve(
        [
          [-24, -24],
          [24, 24],
        ],
        grey,
        true,
        1,
      )
      b.points(grid((x, y) => [field(x, y), estimate(x, y)], 16).flat(), teal, 2, true)
    },
  ),

  study(
    'seismic-array',
    'Wave arrivals across a seismic array|地震台阵波形与走时',
    '如何从多台记录中识别传播速度',
    '台站间距、震相拾取与时间窗',
    '交叉走时或反射波存在时不能直接外推速度',
    'The two pulses travel at 6 and 3.5 km s⁻¹ in a uniform medium. The amplitude field and traces use the same pulse model.|两列脉冲在均匀介质中的速度为 6 与 3.5 km/s。振幅场和波形使用同一脉冲模型。',
    ({ panel, text, rule, path, mesh, scale, plot, key }) => {
      const pulse = (t) => (1 - 36 * t * t) * exp(-18 * t * t)
      const signal = (x, t) => pulse(t - x / 6) + 0.72 * pulse(t - x / 3.5) + 0.04 * sin(t * 30 + x * 7)
      panel(0, 0, 'Vertical displacement traces|垂向位移记录', 'Offset (km)|距离 (km)')
      for (let i = 0; i < 16; i++) {
        const x = 30 - i * 1.8,
          y = 53 + i * 30
        rule(65, y, 544, y, '#dfe7ea')
        if (i % 2 === 0) text(35, y, +x.toFixed(1), grey, 13)
        path(
          seq(410, (t) => [65 + 479 * t, y - 18 * signal(x, 10 * t)]),
          ink,
          1.1,
        )
      }
      for (let k = 0; k < 2; k++)
        path(
          [
            [65 + (479 * 3) / [60, 35][k], 503],
            [65 + (479 * 30) / [60, 35][k], 53],
          ],
          colors[k],
          1.7,
          true,
        )
      for (let i = 0; i <= 5; i++) text(65 + i * 95.8, 534, i * 2)
      text(301, 562, 'Time (s)|时间 (s)')
      panel(568, 0, 'Time–distance section|时间与距离剖面', 'Amplitude (a.u.)|振幅 (a.u.)')
      mesh(614, 45, 473, 162, (u, v) => 0.5 + 0.5 * signal(30 - 27 * v, u * 10), diverge, 160, 54)
      scale(697, 219, 290, diverge, '−1', 1, 'Amplitude|振幅')
      const a = plot(
        567,
        286,
        323,
        291,
        'Offset (km)|距离 (km)',
        'Arrival (s)|到时 (s)',
        [0, 10, 20, 30],
        [0, 3, 6, 9],
      )
      key(759, 302, ['P', 'S'], 57)
      ;[6, 3.5].forEach((v, i) => {
        a.curve(
          [
            [0, 0],
            [30, 30 / v],
          ],
          colors[i],
          !!i,
        )
        a.points(
          wave(12, (x) => x / v, 3, 30),
          colors[i],
          3,
          true,
        )
      })
      const b = plot(894, 286, 226, 291, 'Offset (km)|距离 (km)', 'S − P (s)', [0, 15, 30], [0, 1, 2, 3, 4])
      b.curve(
        wave(31, (x) => x / 3.5 - x / 6, 0, 30),
        teal,
      )
      b.points(
        wave(8, (x) => x / 3.5 - x / 6, 3, 30),
        teal,
      )
    },
  ),

  study(
    'fold-section',
    'Fold geometry and stratigraphic logs|褶皱地层与钻孔柱状图',
    '地层起伏怎样对应钻孔记录',
    '岩性、层界深度、钻孔位置',
    '示意剖面的垂向比例经过夸张',
    'The coloured intervals are correlated across three virtual boreholes. Depth increases downwards. The lower curves show the depth and thickness of the second interval.|三口虚拟钻孔按颜色对比层段，深度向下增加。下方给出第二层的顶界埋深与厚度。',
    ({ panel, text, poly, path, rect, rule, plot }) => {
      const beds = ['#e8d7ac', '#83bcb2', '#e7a577', '#909abe', '#c7b6a4']
      const z = (x, i) =>
        i === 0
          ? 0
          : i === 5
            ? 1
            : 0.18 * i + 0.09 * sin(9 * x + 0.3 * i) + 0.035 * cos(15 * x) - 0.05 * cos(4 * x)
      const logs = [0.18, 0.52, 0.87]
      panel(0, 0, 'Stratigraphic section|地层剖面')
      for (let i = 4; i >= 0; i--) {
        const layer = (v) => seq(140, (t) => [42 + t * 686, 57 + 230 * (z(t, i) * (1 - v) + z(t, i + 1) * v)])
        poly([...layer(0), ...layer(1).reverse()], beds[i], grey, 1)
        for (let j = 1; j < 6; j++) path(layer(j / 6), pale(beds[i], 0.35), 0.7, i % 2 === 0)
      }
      panel(752, 0, 'Borehole logs|钻孔柱状图', 'Depth (m)|埋深 (m)')
      logs.forEach((x, k) => {
        const a = 42 + x * 686,
          b = 843 + k * 111
        for (const q of [a, b]) text(q, 40, 'ABC'[k], ink, 14, true)
        rule(a, 57, a, 287, ink, 1.8, true)
        beds.forEach((c, i) => rect(b - 26, 57 + z(x, i) * 230, 52, (z(x, i + 1) - z(x, i)) * 230, c, grey))
      })
      for (let i = 0; i <= 4; i++) text(781, 57 + i * 57.5, 50 * i, grey)
      ;[(x) => 200 * z(x, 1), (x) => 200 * (z(x, 2) - z(x, 1))].forEach((fn, i) => {
        const a = plot(
          i * 564,
          325,
          553,
          250,
          'Distance (km)|距离 (km)',
          i ? 'Thickness (m)|厚度 (m)' : 'Top depth (m)|顶界埋深 (m)',
          [0, 1, 2, 3, 4],
          i ? [30, 33, 36, 39, 42] : [0, 20, 40, 60, 80],
        )
        a.curve(
          wave(160, (t) => fn(t / 4), 0, 4),
          teal,
        )
        a.points(
          logs.map((x) => [4 * x, fn(x)]),
          coral,
          4,
          true,
        )
      })
    },
  ),
]
