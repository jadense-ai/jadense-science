import {
  study,
  ink,
  grey,
  line,
  white,
  blue,
  teal,
  coral,
  colors,
  fire,
  sin,
  exp,
  sqrt,
  PI,
  wave,
  gauss,
  shade,
  pale,
  range,
} from './pen.js'
export default [
  study(
    'lattice',
    'From a cubic cell to a powder pattern|从立方晶胞到粉末衍射谱',
    '晶格常数如何影响粉末衍射峰位',
    '晶格常数、波长、晶面指数和峰强',
    '球半径和相对峰高为示意，不能据此定相',
    'Primitive cubic model with a = 0.42 nm and wavelength 0.154 nm. Peak centres follow Bragg’s law. Relative intensities are illustrative.|简单立方模型，晶格常数为 0.42 nm，波长为 0.154 nm。峰心按布拉格定律计算，峰强为示意。',
    ({ panel, rule, orb, text, poly, arrow, plot, key }) => {
      const a = 0.42,
        lambda = 0.154,
        angle = (q, v = a) => (360 / PI) * Math.asin((lambda * sqrt(q)) / (2 * v))
      panel(0, 0, 'Simple cubic lattice|简单立方点阵')
      const pt = (i, j, k) => [64 + 99 * i + 48 * j, 235 - 27 * j + 18 * i - 80 * k]
      for (let j = 2; j >= 0; j--)
        for (let k = 0; k < 3; k++)
          for (let i = 0; i < 3; i++) {
            const r = pt(i, j, k)
            if (i < 2) rule(...r, ...pt(i + 1, j, k), grey, 1.5)
            if (j) rule(...r, ...pt(i, j - 1, k), grey, 1.5)
            if (k < 2) rule(...r, ...pt(i, j, k + 1), grey, 1.5)
            orb(...r, 12, teal)
          }
      for (let i = 1; i < 3; i++) {
        poly([pt(i, 0, 0), pt(i, 2, 0), pt(i, 2, 2), pt(i, 0, 2)], coral, coral, 1.3, { opacity: 0.34 })
      }
      text(212, 301, '(100)', coral, 15, true)
      panel(417, 0, 'Path difference|光程差', '2d sin θ = λ')
      for (let i = 0; i < 3; i++) {
        const y = 134 + 59 * i
        rule(461, y, 1074, y, line)
        for (let k = 0; k < 14; k++) orb(480 + k * 44, y, 9, teal)
        const x = 744
        arrow(x - 187, y - 85, x, y, coral, 1.9)
        arrow(x, y, x + 187, y - 85, coral, 1.9)
      }
      text(685, 119, 'θ', coral, 15, true)
      rule(1082, 134, 1082, 193)
      text(1098, 163, 'd')
      const peaks = [1, 2, 3, 4, 5, 6, 8, 9, 10],
        names = ['100', '110', '111', '200', '210', '211', '220', '300', '310']
      const g = plot(
        0,
        333,
        702,
        244,
        '2θ (°)',
        'Intensity (a.u.)|强度 (a.u.)',
        [15, 25, 35, 45, 55, 65, 75],
        [0, 0.5, 1, 1.2],
      )
      const height = (i) => [1, 0.71, 0.49, 0.36, 0.6, 0.39, 0.48, 0.26, 0.35][i]
      g.curve(
        wave(
          1900,
          (x) => 0.03 + peaks.reduce((s, q, i) => s + height(i) * gauss(x, angle(q), 0.21), 0),
          15,
          75,
        ),
        blue,
        false,
        1.4,
      )
      peaks.forEach((q, i) => text(g.X(angle(q)), g.Y(height(i) + 0.112), names[i], grey, 12))
      const h = plot(724, 333, 396, 244, 'a (nm)', '2θ (°)', [0.38, 0.4, 0.42, 0.44, 0.46], [15, 25, 35, 45])
      key(837, 348, ['100', '110', '111'], 88)
      for (let i = 0; i < 3; i++)
        h.curve(
          wave(91, (x) => angle(i + 1, x), 0.38, 0.46),
          colors[i],
          i === 1,
        )
    },
  ),

  study(
    'absorbance',
    'Resolving overlapping absorption bands|重叠吸收带的光谱分解',
    '混合物中的两条吸收带怎样区分',
    '波长、吸光度、光程与参考谱',
    '浓度标定须使用相同光程和空白校正',
    'A two-band mixture evolves as the first component decays. Each time trace is extracted directly from the wavelength–time map.|首组分随时间衰减，第二组分同步增加。动力学曲线直接取自波长与时间矩阵。',
    ({ panel, plot, key, mesh, scale, rule, text }) => {
      const A = (x, t) => 0.91 * gauss(x, 462, 32) * exp(-t / 17)
      const B = (x, t) => 0.72 * gauss(x, 579, 45) * (1 - exp(-t / 17))
      const value = (x, t) => A(x, t) + B(x, t)
      const p = plot(
        0,
        0,
        589,
        286,
        'Wavelength (nm)|波长 (nm)',
        'Absorbance|吸光度',
        [350, 420, 490, 560, 630, 700],
        [0, 0.25, 0.5, 0.75, 1],
      )
      const pal = ['#304882', '#00a3a0', '#e6b14d', '#bc3c37']
      range(10).forEach((i) =>
        p.curve(
          wave(181, (x) => value(x, i * 6), 350, 700),
          shade(pal, i / 9),
          false,
          1.6,
        ),
      )
      scale(326, 6, 221, pal, 0, 54, 'Time (min)|时间 (min)')
      panel(604, 0, 'Time-resolved spectra|时间分辨吸收光谱', 'Time (min)|时间 (min)')
      mesh(664, 43, 418, 166, (x, y) => value(350 + 350 * x, 54 * (1 - y)), fire, 104, 42)
      for (let i = 0; i < 4; i++) text(642, 209 - i * 55.33, i * 18)
      for (let i = 0; i < 6; i++) text(664 + i * 83.6, 226, 350 + 70 * i)
      for (const x of [462, 579])
        rule(664 + (418 * (x - 350)) / 350, 43, 664 + (418 * (x - 350)) / 350, 209, white, 1, true)
      text(873, 251, 'Wavelength (nm)|波长 (nm)')
      scale(857, 6, 218, fire, 0, 1, 'Absorbance|吸光度')
      const b = plot(
        0,
        306,
        589,
        274,
        'Wavelength (nm)|波长 (nm)',
        'Absorbance at 12 min|12 min 吸光度',
        [350, 420, 490, 560, 630, 700],
        [0, 0.2, 0.4, 0.6],
      )
      key(
        308,
        322,
        [
          ['A', blue, true],
          ['B', coral, true],
          ['Sum|总和', ink],
        ],
        81,
      )
      ;[A, B, value].forEach((f, i) =>
        b.curve(
          wave(181, (x) => f(x, 12), 350, 700),
          [blue, coral, ink][i],
          i < 2,
        ),
      )
      const c = plot(
        604,
        306,
        516,
        274,
        'Time (min)|时间 (min)',
        'Absorbance|吸光度',
        [0, 9, 18, 27, 36, 45, 54],
        [0, 0.25, 0.5, 0.75, 1],
      )
      key(877, 322, ['462 nm', '579 nm'])
      ;[462, 579].forEach((x, i) => {
        c.curve(
          wave(100, (t) => value(x, t), 0, 54),
          colors[i],
          !!i,
        )
        c.points(
          wave(10, (t) => value(x, t), 0, 54),
          colors[i],
          3,
          true,
        )
      })
    },
  ),

  study(
    'chromatography',
    'Separating a three-component mixture|三组分色谱分离',
    '保留时间和峰宽怎样影响分离',
    '保留时间、信号、标准浓度与组分',
    '高斯峰和保留次序均为自构示例',
    'Zones migrate at different speeds. The traces show Gaussian peaks, an enlarged doublet and a calibration line for component A.|色带迁移速度不同。依次展示高斯峰、相邻双峰局部放大和 A 组分的标定线。',
    ({ panel, plot, text, rect, dot, arrow }) => {
      panel(0, 0, 'Column at successive times|色谱柱分带', 'Migration|迁移方向')
      arrow(166, 16, 396, 16, ink)
      for (let i = 0; i < 4; i++) {
        const y = 60 + i * 62
        text(50, y, i + ' min')
        rect(90, y - 16, 320, 32, '#f6f8f9', grey)
        for (let k = 0; k < 3; k++) {
          const x = 98 + (310 * i) / [3.6, 6, 6.65][k]
          for (let j = 0; j < 9; j++)
            dot(x, y, 6 + 3 * i - j * 0.61, pale(colors[k], 0.75 - j * 0.073), '', 0, 15)
        }
      }
      const times = [3.6, 6, 6.65],
        height = [0.94, 0.68, 0.52]
      const f = (x, i) => height[i] * gauss(x, times[i], 0.14 + i * 0.022)
      const total = (x) => f(x, 0) + f(x, 1) + f(x, 2)
      const a = plot(
        450,
        0,
        670,
        290,
        'Retention time (min)|保留时间 (min)',
        'Response (a.u.)|响应 (a.u.)',
        [0, 2, 4, 6, 8, 10],
        [0, 0.5, 1, 1.2],
      )
      times.forEach((v, i) => {
        const pts = wave(141, (x) => f(x, i), v - 1, v + 1)
        a.band(
          [
            [v - 1, 0],
            [v + 1, 0],
          ],
          pts,
          colors[i],
        )
        text(a.X(v), a.Y(height[i] + 0.1), 'ABC'[i], colors[i], 14, true)
      })
      a.curve(wave(560, total, 0, 10), ink)
      const b = plot(
        0,
        308,
        575,
        272,
        'Retention time (min)|保留时间 (min)',
        'Response (a.u.)|响应 (a.u.)',
        [5.4, 5.8, 6.2, 6.6, 7, 7.4],
        [0, 0.2, 0.4, 0.6, 0.8],
      )
      for (const i of [1, 2])
        b.curve(
          wave(121, (x) => f(x, i), 5.4, 7.4),
          colors[i],
          true,
        )
      b.curve(wave(121, total, 5.4, 7.4), ink)
      const c = plot(
        603,
        308,
        517,
        272,
        'Concentration (µM)|浓度 (µM)',
        'Peak area A (a.u. min)|峰面积 A (a.u. min)',
        [0, 2, 4, 6, 8, 10],
        [0, 0.2, 0.4, 0.6, 0.8],
      )
      c.curve(
        [
          [0, 0],
          [10, 0.73],
        ],
        blue,
      )
      c.points(
        wave(11, (x) => 0.073 * x + 0.012 * sin(x * 2), 0, 10),
        blue,
        4,
        true,
      )
    },
  ),
]
