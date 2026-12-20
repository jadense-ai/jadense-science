import {
  study,
  ink,
  grey,
  line,
  white,
  blue,
  teal,
  coral,
  purple,
  colors,
  sin,
  cos,
  sqrt,
  PI,
  tau,
  wave,
  pale,
  polar,
  arc,
} from './pen.js'
const grating = (x, a = 1) => 0.5 + 0.27 * cos(6 * PI * x) + a * 0.21 * cos(36 * PI * x)
const modes = ['Imaging|成像', 'Interference|干涉', 'Diffraction|衍射', 'Polarization|偏振']
export default [
  study(
    'fourier-bench',
    'Spatial filtering in a 4f system|4f 系统中的空间滤波',
    '如何在傅里叶面抑制高频条纹',
    '焦距、光阑、空间频率和物面信号',
    '光束包络不表示实际辐照度',
    'The iris transmits the 3-cycle component and blocks the 18-cycle component. Matched lenses have focal length f. The 3D assembly is schematic.|光阑保留 3 周期分量，阻挡 18 周期分量。两透镜焦距均为 f，三维装置为示意。',
    ({ panel, scene, text, rule, dot, path, arrow, mesh, scale, plot, key }) => {
      panel(0, 0, 'Optical bench|三维光学平台')
      scene(3, 14, 673, 342, { azimuth: 24, elevation: 23, distance: 15.3, target: [0, 0.9, 0], fov: 23 })
      panel(0, 355, 'Conjugate planes|共轭平面')
      const xs = [61, 207, 353, 499, 645]
      rule(38, 464, 667, 464, grey, 1, true)
      for (const sign of [-1, 1]) {
        path(
          xs.map((x, i) => [x, 464 + [-22, -22 + 8 * sign, 8 * sign, 22 + 8 * sign, 22][i]]),
          coral,
          1.8,
        )
        path(
          xs.map((x, i) => [x, 464 + [22, 22 + 8 * sign, 8 * sign, -22 + 8 * sign, -22][i]]),
          blue,
          1.6,
          true,
        )
      }
      xs.forEach((x, i) => {
        text(x, 391, ['Object|物面', 'L₁', 'Iris|光阑', 'L₂', 'Image|像面'][i])
        if (i % 2) dot(x, 464, 10, pale(teal), teal, 1.4, 52)
        else if (i === 2) for (const k of [-1, 1]) rule(x, 464 + k * 9, x, 464 + k * 47, ink, 2.1)
        else arrow(x, 464, x, 464 + (i ? 22 : -22), ink, 2)
        if (i) {
          rule(x - 146, 540, x, 540)
          text(x - 73, 556, 'f')
        }
        rule(x, 534, x, 546)
      })
      panel(695, 0, 'Input and transmitted intensity|入射与透射强度')
      for (const i of [0, 1]) {
        const x = 726 + 201 * i
        text(x + 87, 24, i ? 'Filtered|滤波后' : 'Input|输入')
        mesh(x, 45, 174, 114, (u) => grating(u, 1 - i), ['#162e4a', '#bbe1de', '#fff7db'], 144, 2)
      }
      scale(740, 172, 340, ['#162e4a', '#bbe1de', '#fff7db'], 0, 1, 'Intensity (a.u.)|强度 (a.u.)')
      const g = plot(
        695,
        227,
        425,
        348,
        'Position (mm)|位置 (mm)',
        'Intensity (a.u.)|强度 (a.u.)',
        [0, 0.25, 0.5, 0.75, 1],
        [0, 0.25, 0.5, 0.75, 1],
        { top: 70 },
      )
      key(
        748,
        269,
        [
          ['Input|输入', blue],
          ['Filtered|滤波后', coral, true],
        ],
        145,
      )
      g.curve(
        wave(501, (x) => grating(x)),
        blue,
        false,
        1.35,
      )
      g.curve(
        wave(241, (x) => grating(x, 0)),
        coral,
        true,
      )
    },
    580,
    'bench.mjs',
  ),

  study(
    'fringe-phase',
    'Phase shifts in two-beam interference|双光束干涉与相位移动',
    '光程差怎样移动干涉条纹',
    '相位、光程差、振幅比和相机强度',
    '条纹可见度与相位不能互换',
    'Equal amplitudes give I = (1 + cos φ)/2. The visibility curve assumes coherent beams with amplitude ratio r.|等振幅时 I = (1 + cos φ)/2。可见度曲线采用振幅比为 r 的相干光束。',
    ({ panel, text, rule, arrow, mesh, plot, key, dot }) => {
      panel(0, 0, 'Crossing plane waves|交叉平面波')
      for (const s of [-1, 1]) {
        const c = s === 1 ? blue : coral
        for (let i = 0; i < 12; i++) {
          let x = 55 + i * 24,
            y = 145 + s * (x - 344) * 0.26
          rule(x - 9 * s, y + 35, x + 9 * s, y - 35, pale(c, 0.4), 1.3)
        }
        arrow(41, 145 - s * 79, 366, 145 + s * 6, c, 2)
        text(60, 145 - s * 118, s === 1 ? 'E₁' : 'E₂', c)
      }
      rule(353, 58, 353, 230, ink, 2)
      text(337, 251, 'Screen|屏幕')
      for (let i = 0; i < 2; i++) {
        const x = 403 + 359 * i
        panel(x, 0, 'Phase offset|相位差', 'Δφ = ' + (i ? 'π / 2' : '0'))
        mesh(
          x + 32,
          45,
          303,
          194,
          (u) => (1 + cos(12 * PI * u + (i * PI) / 2)) / 2,
          ['#14263f', '#196988', '#72d4cb', '#fffad5'],
          150,
          2,
        )
        text(x + 183, 258, '6 periods|6 个周期')
      }
      const g = plot(
        0,
        296,
        708,
        284,
        'Position (mm)|位置 (mm)',
        'Relative intensity|相对强度',
        [0, 1, 2, 3, 4, 5, 6],
        [0, 0.5, 1],
      )
      key(445, 312, [
        ['0', blue],
        ['π / 2', coral, true],
      ])
      for (let i = 0; i < 2; i++)
        g.curve(
          wave(401, (x) => (1 + cos(tau * x + (i * PI) / 2)) / 2, 0, 6),
          colors[i],
          !!i,
        )
      const h = plot(
        739,
        296,
        381,
        284,
        'Amplitude ratio, r|振幅比 r',
        'Visibility|可见度',
        [0, 1, 2, 3, 4],
        [0, 0.5, 1],
      )
      h.curve(
        wave(121, (x) => (2 * x) / (1 + x * x), 0, 4),
        teal,
      )
      dot(h.X(1), h.Y(1), 4, white, teal, 2)
    },
  ),
  study(
    'optics-wheel',
    'Four ways to control light|光场调控原理综述',
    '不同光学元件如何调控光场',
    '光学元件、角度、波长和孔径',
    '圆盘扇区等宽，仅表示分类',
    'The traces show a Gaussian beam envelope, a single-slit far-field profile and transmission through an ideal analyser, respectively.|依次绘制高斯光束包络、单缝远场强度和理想检偏器透射率。等角扇区表示分类。',
    ({ panel, text, sector, rule, path, dot, arrow, plot }) => {
      panel(0, 0, 'Optical principles|光学原理')
      const x = 302,
        y = 290
      modes.forEach((m, i) => {
        const a = ((i - 1) * PI) / 2,
          c = [teal, blue, purple, coral][i]
        sector(x, y, 68, 267, a, a + PI / 2, pale(c, 0.89), white, 2)
        sector(x, y, 235, 267, a, a + PI / 2, pale(c, 0.64))
        const [u, v] = polar(x, y, 158, a + PI / 4)
        text(u, v - 50, m, c, 15, true)
        text(u, v + 54, ['Thin lens|薄透镜', 'Two beams|双光束', 'Slit|狭缝', 'Analyser|检偏器'][i], ink, 13)
        for (let j = -2; j <= 2; j++) {
          if (!i)
            path(
              [
                [u - 57, v + j * 13],
                [u, v + j * 13],
                [u + 53, v],
              ],
              c,
              1.4,
            )
          if (i === 1)
            path(
              wave(80, (t) => v + 12 * sin(tau * t * 2 + j * 0.7), 0, 1).map(([t, z]) => [
                u - 58 + 116 * t,
                z + j * 9,
              ]),
              c,
              1.3,
            )
          if (i === 2) {
            rule(u - 55 + 9 * j, v - 30, u - 55 + 9 * j, v + 30, c, 1.3)
            path(arc(u - 13, v, 27 + j * 8, -1.04, 1.04), c, 1.4)
          }
          if (i === 3) {
            rule(u + j * 12 - 12, v + 28, u + j * 12 + 12, v - 28, pale(c, 0.25), 2)
          }
        }
        if (!i) dot(u, v, 9, pale(c, 0.62), c, 1.5, 37)
        if (i === 2) for (const s of [-1, 1]) rule(u - 22, v + s * 7, u - 22, v + s * 34, ink, 2.1)
        if (i === 3) {
          dot(u, v, 36, '', c, 1.5)
          arrow(u, v + 30, u, v - 30, blue, 2)
          arrow(u - 12, v + 28, u + 12, v - 28, c, 2)
        }
        for (let j = 1; j < 9; j++)
          rule(
            ...polar(x, y, 241, a + (j * PI) / 18),
            ...polar(x, y, j % 3 ? 248 : 258, a + (j * PI) / 18),
            c,
          )
      })
      dot(x, y, 63, '', line, 1.2)
      text(x, y - 15, 'Optical field|光场', ink, 15, true)
      text(x, y + 13, 'E(r, t)', teal, 15)
      const g = plot(
        592,
        0,
        528,
        193,
        'Axial position, z / zᵣ|轴向位置 z / zᵣ',
        'Beam radius, w / w₀|光束半径 w / w₀',
        [-3, -2, -1, 0, 1, 2, 3],
        [0, 2, 4],
      )
      g.band(
        wave(121, () => 0, -3, 3),
        wave(121, (x) => sqrt(1 + x * x), -3, 3),
        teal,
      )
      g.curve(
        wave(121, (x) => sqrt(1 + x * x), -3, 3),
        teal,
      )
      const j = plot(
        592,
        193,
        528,
        193,
        'Phase (rad)|相位 (rad)',
        'Relative intensity|相对强度',
        [-9, -6, -3, 0, 3, 6, 9],
        [0, 0.5, 1],
      )
      j.curve(
        wave(401, (x) => (x ? (sin(x) / x) ** 2 : 1), -9, 9),
        purple,
      )
      const k = plot(
        592,
        386,
        528,
        194,
        'Angle (°)|转角 (°)',
        'Transmission|透射率',
        [0, 45, 90, 135, 180],
        [0, 0.5, 1],
      )
      k.curve(
        wave(121, (x) => cos((x * PI) / 180) ** 2, 0, 180),
        coral,
      )
      k.points(
        wave(13, (x) => cos((x * PI) / 180) ** 2, 0, 180),
        coral,
        3,
        true,
      )
    },
  ),
]
