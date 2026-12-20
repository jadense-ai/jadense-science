import {
  study,
  ink,
  grey,
  white,
  blue,
  teal,
  coral,
  gold,
  colors,
  fire,
  sin,
  cos,
  exp,
  abs,
  PI,
  tau,
  wave,
  gauss,
  pale,
  polar,
  range,
} from './pen.js'
export default [
  study(
    'cold-plate',
    'Heat spreading in a liquid cold plate|液冷板的流道与散热',
    '并联流道如何改变温度和压降',
    '几何、入口温度、体积流量与压降',
    '热场为解析示意，不能当作流体仿真结果',
    'Eight parallel channels share two headers. The temperature field shows three heat sources. The pressure and thermal resistance curves are independent idealizations.|八条平行流道共用两个集流腔。温度场包含三个热源，压降和热阻曲线为独立理想模型。',
    ({ panel, box, arrow, rule, poly, text, mesh, scale, plot }) => {
      panel(0, 0, 'Exploded assembly|分层装配')
      for (let k = 0; k < 3; k++) {
        const y = 407 - 140 * k,
          c = [blue, teal, coral][k]
        box(41, y, 304, 26, 141, 83, c)
        const point = (u, v) => [41 + 304 * u + 141 * v, y - 83 * v]
        if (k === 1) {
          for (let i = 0; i < 8; i++) {
            const v = 0.1 + i * 0.112
            poly([point(0.09, v), point(0.91, v), point(0.91, v + 0.06), point(0.09, v + 0.06)], '#408a9b')
            arrow(...point(0.23, v + 0.03), ...point(0.7, v + 0.03), white, 1.1)
          }
          for (const x of [0.06, 0.9])
            poly([point(x, 0.06), point(x + 0.05, 0.06), point(x + 0.05, 0.96), point(x, 0.96)], blue)
        }
        if (k === 2) for (let i = 0; i < 3; i++) box(108 + 87 * i, y - 26, 66, 12, 58, 34, coral)
        text(217, y + 40, ['Base|底板', 'Flow channels|流道', 'Heat sources|热源'][k], c)
      }
      for (const x of [41, 345]) for (const y of [153, 293]) rule(x, y, x, y + 114, grey, 1, true)
      panel(507, 0, 'Surface temperature|表面温度', 'Temperature (°C)|温度 (°C)')
      const field = (x, y) =>
        0.08 +
        0.25 * x +
        0.56 * range(3).reduce((s, i) => s + gauss(x, 0.2 + 0.3 * i, 0.095) * gauss(y, 0.5, 0.27), 0) +
        0.045 * cos(16 * PI * y)
      mesh(548, 42, 543, 168, field, fire, 108, 36)
      scale(612, 220, 416, fire, 20, 60, '°C')
      const a = plot(
        510,
        280,
        294,
        263,
        'Flow (L min⁻¹)|流量 (L min⁻¹)',
        'Pressure drop (kPa)|压降 (kPa)',
        [0, 1, 2, 3, 4],
        [0, 10, 20, 30],
      )
      const b = plot(
        814,
        280,
        306,
        263,
        'Flow (L min⁻¹)|流量 (L min⁻¹)',
        'Resistance (K W⁻¹)|热阻 (K W⁻¹)',
        [0, 1, 2, 3, 4],
        [0, 0.2, 0.4, 0.6, 0.8],
      )
      ;[a, b].forEach((g, i) => {
        const f = i ? (x) => 0.08 + 0.28 / (0.35 + x) : (x) => x * x * 1.7
        g.curve(wave(100, f, 0.1, 4), colors[i])
        g.points(wave(9, f, 0.1, 4), colors[i], 3, true)
      })
    },
    550,
  ),

  study(
    'microgrid',
    'A day on an island microgrid|海岛微电网的一天',
    '风光出力如何与储能及负荷匹配',
    '逐时负荷、光伏、风电和电池功率',
    '必须区分充电与放电符号，跨时段核对储能平衡',
    'Storage absorbs surplus generation without loss in this example. Charging is positive. Stored energy is the cumulative hourly balance with a 150 kWh initial state.|储能吸收多余发电量，忽略损耗，充电为正。初始电量为 150 kWh，逐时累积净功率。',
    ({ panel, rule, arrow, poly, rect, dot, text, plot, key }) => {
      const hours = range(24),
        solar = hours.map((t) => Math.max(0, 46 * sin(((t - 6) * PI) / 12))),
        wind = hours.map((t) => 16 + 7 * cos(t * 0.49))
      const load = hours.map((t) => 24 + 9 * gauss(t, 9, 2) + 17 * gauss(t, 19, 2))
      const net = hours.map((t) => solar[t] + wind[t] - load[t])
      const energy = [150]
      net.forEach((v) => energy.push(energy.at(-1) + v))
      panel(0, 0, 'Energy network|能源网络')
      for (let i = 0; i < 3; i++) {
        const x = 61 + 47 * i,
          y = 79 + (i % 2) * 22
        rule(x, y, x, 157, grey, 2)
        for (let k = 0; k < 3; k++) {
          const a = (k * tau) / 3 - 0.8
          poly([[x, y], polar(x, y, 13, a + 0.21), polar(x, y, 30, a)], pale(blue, 0.55), blue)
        }
        dot(x, y, 3, ink)
      }
      for (let i = 0; i < 6; i++)
        for (let j = 0; j < 4; j++) {
          const x = 249 + i * 21 - j * 6,
            y = 64 + 19 * j
          poly(
            [
              [x, y],
              [x + 20, y],
              [x + 14, y + 18],
              [x - 6, y + 18],
            ],
            pale(gold, 0.52),
            gold,
          )
        }
      text(109, 184, 'Wind|风电', blue)
      text(297, 184, 'Solar|光伏', ink)
      for (let x of [109, 297]) arrow(x, 205, x, 250)
      rule(47, 253, 359, 253, ink, 2)
      for (let k = 0; k < 4; k++) {
        const x = 44 + k * 34
        rect(x, 354, 29, 89, pale(teal), teal)
        rect(x + 8, 347, 13, 7, teal)
        for (let j = 0; j < k + 2; j++) rect(x + 5, 425 - 14 * j, 19, 10, teal)
      }
      rect(236, 365, 117, 78, pale(coral), coral)
      poly(
        [
          [224, 365],
          [294, 311],
          [365, 365],
        ],
        coral,
      )
      for (let i = 0; i < 4; i++) rect(247 + 26 * i, 383, 16, 34, white, coral)
      arrow(99, 260, 99, 331, teal)
      arrow(118, 331, 118, 260, teal)
      arrow(297, 260, 297, 304, coral)
      text(109, 476, 'Storage|储能', teal)
      text(297, 476, 'Demand|负荷', coral)
      const a = plot(
        400,
        0,
        720,
        271,
        'Hour|小时',
        'Power (kW)|功率 (kW)',
        [0, 4, 8, 12, 16, 20, 24],
        [0, 20, 40, 60, 80],
      )
      key(
        775,
        16,
        [
          ['Wind|风电', blue],
          ['Solar|光伏', gold],
          ['Demand|负荷', coral],
        ],
        114,
      )
      const b = plot(
        400,
        288,
        350,
        250,
        'Hour|小时',
        'Battery power (kW)|电池功率 (kW)',
        [0, 6, 12, 18, 24],
        [-50, -25, 0, 25, 50],
      )
      const c = plot(
        763,
        288,
        357,
        250,
        'Hour|小时',
        'Stored energy (kWh)|电量 (kWh)',
        [0, 6, 12, 18, 24],
        [0, 100, 200, 300, 400],
      )
      hours.forEach((t) => {
        const v = wind[t] + solar[t]
        rect(a.X(t), a.Y(wind[t]), a.X(1) - a.X(0) - 1, a.b - a.Y(wind[t]), blue)
        rect(a.X(t), a.Y(v), a.X(1) - a.X(0) - 1, a.Y(wind[t]) - a.Y(v), gold)
        rect(
          b.X(t),
          b.Y(Math.max(0, net[t])),
          b.X(1) - b.X(0) - 1,
          abs(b.Y(net[t]) - b.Y(0)),
          net[t] > 0 ? teal : coral,
        )
      })
      a.curve(
        load.map((v, i) => [i + 0.5, v]),
        coral,
      )
      a.points(
        load.map((v, i) => [i + 0.5, v]),
        coral,
        3,
        true,
      )
      c.curve(
        energy.map((v, i) => [i, v]),
        teal,
      )
    },
    548,
  ),

  study(
    'fin-array',
    'Airflow through a fin array|翅片阵列与气流换热',
    '散热片间距如何影响流通与散热面积',
    '翅片间距、流速、温度和几何参数',
    '不同尺寸散热器之间不能直接比较总热流',
    'The streamlines indicate flow direction. The map shows temperature along eight channels. The final two panels compare independent normalized area and flow models.|流线表示气流方向，温度场沿八条通道展开。末两图给出独立归一化的面积和流通模型。',
    ({ panel, box, arrow, plot, mesh, scale }) => {
      panel(0, 0, 'Finned heat sink|翅片散热器')
      box(77, 250, 321, 20, 144, 84, grey)
      for (let i = 0; i < 9; i++) {
        const x = 81 + i * 39
        box(x, 129, 6, 121, 144, 84, blue)
        if (i < 8) arrow(x + 196, 19, x + 154, 43, teal, 1.8)
      }
      panel(578, 0, 'Channels viewed from above|通道俯视图')
      for (let i = 0; i < 8; i++) {
        mesh(
          631,
          43 + i * 23,
          432,
          20,
          (u, v) => 0.14 + 0.65 * (1 - exp(-u * 2)) + 0.19 * abs(2 * v - 1),
          fire,
          54,
          5,
        )
        arrow(593, 53 + i * 23, 624, 53 + i * 23, teal)
      }
      scale(681, 242, 344, fire, 20, 65, 'Temperature (°C)|温度 (°C)')
      const a = plot(
        0,
        311,
        380,
        269,
        'Channel length (cm)|通道长度 (cm)',
        'Air temperature (°C)|气温 (°C)',
        [0, 2, 4, 6, 8],
        [20, 30, 40, 50, 60],
      )
      a.curve(
        wave(101, (x) => 20 + 45 * (0.14 + 0.65 * (1 - exp(-x / 4))), 0, 8),
        coral,
      )
      ;[(x) => 2 / (1 + x), (x) => x ** 2 / (6 + x ** 2)].forEach((f, i) => {
        const b = plot(
          392 + 369 * i,
          311,
          359,
          269,
          'Fin gap (mm)|翅片间距 (mm)',
          i ? 'Relative flow|相对流量' : 'Relative area|相对面积',
          [1, 2, 3, 4, 5, 6],
          [0, 0.25, 0.5, 0.75, 1],
        )
        b.curve(wave(101, f, 1, 6), [blue, teal][i])
        b.points(wave(6, f, 1, 6), [blue, teal][i], 3, true)
      })
    },
  ),
]
