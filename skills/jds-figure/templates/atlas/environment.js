import {
  study,
  ink,
  grey,
  line,
  white,
  blue,
  teal,
  coral,
  gold,
  leaf,
  colors,
  sin,
  cos,
  exp,
  sqrt,
  abs,
  PI,
  seq,
  wave,
  gauss,
  shade,
  pale,
  random,
  range,
} from './pen.js'
export default [
  study(
    'plume',
    'Dispersion along a wind corridor|风场与扩散羽流',
    '风向与扩散宽度如何改变下风向分布',
    '风速、距离、排放位置和浓度',
    '仅演示归一化分布，不能推断暴露风险',
    'Across-wind profiles are Gaussian. Solid and dashed lines correspond to the marked transects 2 and 6 km downwind.|横风剖面为高斯分布，实线和虚线分别对应下风向 2 与 6 km。',
    ({ panel, mesh, arrow, rule, dot, text, scale, key, plot }) => {
      const width = (x) => 0.18 + 0.125 * x
      const c = (x, y) => (0.18 / width(x)) * gauss(y, 0.25 * sin(x), width(x))
      panel(0, 0, 'Normalized concentration|归一化浓度', 'Wind field|风场')
      mesh(
        47,
        44,
        605,
        293,
        (u, v) => sqrt(c(8 * u, v * 4 - 2)),
        ['#edf5f7', '#89ced1', '#277da3', '#514287', '#ee7737', '#ffc557'],
        122,
        60,
      )
      for (let i = 0; i < 12; i++)
        for (let j = 0; j < 7; j++) {
          const x = i * 49 + 59,
            y = 66 + j * 41
          if (abs(y - 190) > 40) arrow(x, y, x + 23, y + 6 * cos((8 * i) / 12), grey, 1.15)
        }
      for (const i of [2, 6]) {
        const x = 47 + (i * 605) / 8
        rule(x, 44, x, 337, ink, 1.6, i === 6)
        text(x, 25, i + ' km')
      }
      dot(48, 190, 6, white, ink, 2)
      scale(
        117,
        355,
        438,
        ['#edf5f7', '#89ced1', '#277da3', '#514287', '#ee7737', '#ffc557'],
        0,
        1,
        '√(C / C₀)',
      )
      const a = plot(
        672,
        0,
        448,
        284,
        'Crosswind distance (km)|横风距离 (km)',
        'C / C₀',
        [-2, -1, 0, 1, 2],
        [0, 0.1, 0.2, 0.3, 0.4, 0.5],
      )
      key(879, 16, ['2 km', '6 km'])
      ;[2, 6].forEach((x, i) =>
        a.curve(
          wave(161, (y) => c(x, y), -2, 2),
          colors[i],
          !!i,
        ),
      )
      const b = plot(
        672,
        298,
        448,
        282,
        'Downwind distance (km)|下风距离 (km)',
        'Plume width, σ (km)|扩散宽度 σ (km)',
        [0, 2, 4, 6, 8],
        [0, 0.4, 0.8, 1.2],
      )
      b.curve(wave(81, width, 0, 8), teal)
      b.points(wave(9, width, 0, 8), teal, 3, true)
      const g = plot(
        0,
        405,
        654,
        175,
        'Downwind distance (km)|下风距离 (km)',
        'Peak C / C₀|峰值 C / C₀',
        [0, 2, 4, 6, 8],
        [0, 0.5, 1],
      )
      g.curve(
        wave(121, (x) => 0.18 / width(x), 0, 8),
        blue,
      )
    },
  ),

  study(
    'lake-season',
    'Seasonal stratification in a lake|湖泊的季节性分层',
    '温度梯度如何随季节移动',
    '深度、采样日、温度与水层边界',
    '深度向下增加，插值不能替代未观测时段',
    'The dashed curve marks the transition depth in a temperature model. Profiles are sampled from the same grid. The lower strip shows surface minus bottom temperature.|虚线表示模型中的过渡层深度，三个剖面取自同一温度场。底部色带表示表底温差。',
    ({ panel, mesh, scale, rule, text, path, plot, key }) => {
      const center = (t) => 5 + 8 * t
      const temp = (t, z) =>
        5 + 1.5 * sin(PI * t) + (19 * sin(PI * t) ** 2) / (1 + exp((z - center(t)) / 1.1))
      const pal = ['#243d7a', '#3888bf', '#75c8bb', '#f7e89d', '#e9864b', '#ac313e']
      panel(0, 0, 'Temperature by day and depth|水温时深分布', 'Depth (m)|深度 (m)')
      mesh(55, 49, 660, 260, (t, z) => (temp(t, z * 20) - 5) / 21, pal, 132, 52)
      for (let i = 0; i < 5; i++) text(33, 49 + i * 65, i * 5)
      path(
        seq(100, (t) => [55 + 660 * t, 49 + 13 * center(t)]),
        white,
        2,
        true,
      )
      for (let i = 0; i < 12; i++) text(82 + 55 * i, 326, i + 1)
      scale(165, 352, 440, pal, 5, 26, 'Temperature (°C)|水温 (°C)')
      panel(739, 0, 'Seasonal profiles|季节剖面', 'Depth (m)|深度 (m)')
      key(756, 45, ['Apr|4 月', 'Jul|7 月', 'Oct|10 月'], 112)
      for (let k = 0; k <= 4; k++) {
        rule(802, 80 + k * 62, 1091, 80 + k * 62, line, 0.8)
        text(779, 80 + k * 62, k * 5)
        text(802 + k * 72.25, 347, 5 + k * 5.25)
      }
      ;[3, 6, 9].forEach((m, i) => {
        const x = 55 + (660 * (m + 0.5)) / 12
        rule(x, 49, x, 309, colors[i], 1.8, !!i)
        path(
          seq(100, (v) => [802 + (temp((m + 0.5) / 12, v * 20) - 5) * 13.76, 80 + v * 248]),
          colors[i],
          2.1,
          !!i,
        )
      })
      text(943, 373, 'Temperature (°C)|水温 (°C)')
      panel(0, 410, 'Surface–bottom contrast|表底温差', 'ΔT (°C)')
      mesh(47, 458, 479, 54, (t) => (temp(t, 0) - temp(t, 20)) / 19, pal, 105, 2)
      scale(68, 531, 440, pal, 0, 19, 'ΔT (°C)')
      const a = plot(
        552,
        405,
        568,
        175,
        'Day of year|年内日序',
        'Surface temperature (°C)|表层水温 (°C)',
        [1, 91, 182, 273, 365],
        [5, 15, 25, 30],
      )
      a.curve(
        wave(120, (x) => temp((x - 1) / 364, 0), 1, 365),
        coral,
      )
    },
  ),
  study(
    'riparian-buffer',
    'Runoff through riparian buffers|河岸缓冲带与地表径流',
    '不同缓冲带宽度怎样改变径流分配',
    '坡度、植被分带、入渗、径流量和降水量',
    '降雨、入渗和径流须在同一时间窗比较',
    'The transect runs from cropped land to a stream. Stacked bars close a water budget for a 40 mm event. The paired samples represent ten sites.|剖面从耕地延伸至河道。堆积柱表示一次 40 mm 降水的水量分配。配对观测来自十个虚拟样地。',
    ({ panel, poly, rule, dot, arrow, text, rect, plot, key, path }) => {
      panel(0, 0, 'Hillslope section|坡面剖面')
      const surface = [
        [37, 123],
        [248, 143],
        [502, 167],
        [564, 178],
        [598, 233],
        [713, 233],
        [757, 173],
      ]
      poly([...surface, [757, 276], [37, 276]], '#dbbc98', grey)
      poly([...surface.map(([x, y]) => [x, y + 26 * (x < 570 ? 1 : 0)]), [757, 276], [37, 276]], '#b49677')
      poly(
        [
          [577, 199],
          [738, 199],
          [713, 233],
          [598, 233],
        ],
        '#78bacd',
      )
      path(surface, leaf, 2.1)
      const rng = random(784)
      for (let i = 0; i < 41; i++) {
        const x = 51 + 12 * i,
          y = 124 + 1.1 * i,
          h = i < 17 ? 25 : 24 + rng() * 60
        rule(x, y, x, y - h, '#79573f', 1.7)
        for (let j = 0; j < 5; j++) {
          const a = x + (rng() - 0.5) * 25,
            b = y - h + 9 * rng()
          dot(a, b, 4 + rng() * 8, shade(['#436b46', '#b5cb68'], rng()), '', 0, 5 + rng() * 9)
          rule(x, y, a, y + 20 * rng(), grey, 0.7)
        }
      }
      for (let i = 0; i < 7; i++) arrow(80 + i * 71, 178 + i * 4, 85 + i * 71, 218 + i * 4, blue, 1.6)
      arrow(119, 251, 539, 265, blue, 2)
      arrow(509, 132, 610, 188, teal, 2)
      text(135, 50, 'Cropland|耕地')
      text(387, 35, 'Buffer|缓冲带')
      text(669, 164, 'Stream|河道')
      const widths = [0, 5, 10, 15, 20],
        flow = (x) => 8 + 18 * exp(-x / 9)
      const a = plot(
        775,
        0,
        345,
        303,
        'Buffer width (m)|宽度 (m)',
        'Water (mm)|水量 (mm)',
        [-2.5, ...widths, 22.5],
        [0, 10, 20, 30, 40],
        { margin: 60, end: 18, top: 73, labels: [null, ...widths, null] },
      )
      key(
        789,
        42,
        [
          ['Runoff|径流', blue],
          ['Infiltration|入渗', teal],
          ['Storage|蓄存', gold],
        ],
        103,
      )
      widths.forEach((x) => {
        let z = 0
        ;[flow(x), 36 - flow(x), 4].forEach((v, i) => {
          rect(a.X(x) - 16, a.Y(z + v), 32, (v * (a.b - a.t)) / 40, [blue, teal, gold][i])
          z += v
        })
      })
      const b = plot(
        0,
        323,
        532,
        257,
        'Buffer width (m)|缓冲带宽度 (m)',
        'Runoff (mm)|径流 (mm)',
        widths,
        [0, 10, 20, 30],
      )
      b.curve(wave(101, flow, 0, 20), blue)
      b.points(
        widths.map((x) => [x, flow(x)]),
        blue,
        4,
        true,
      )
      const c = plot(
        556,
        323,
        564,
        257,
        'Buffer width (m)|缓冲带宽度 (m)',
        'Site runoff (mm)|样地径流 (mm)',
        widths,
        [0, 10, 20, 30, 35],
      )
      range(10).forEach((i) => {
        const pts = widths.map((x) => [x, flow(x) + (i - 4.5) * 1.2 + 2 * rng() - 1])
        c.curve(pts, pale(teal, 0.4), false, 1.1)
        c.points(pts, teal, 2.5, true)
      })
    },
  ),
]
