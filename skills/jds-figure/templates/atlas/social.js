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
  ocean,
  abs,
  PI,
  wave,
  gauss,
  shade,
  pale,
  polar,
  range,
} from './pen.js'
const modes = ['Walk|步行', 'Transit|公交', 'Car|汽车']
const names = 'ABCDEFGHIJKL'
export default [
  study(
    'survey',
    'Survey responses on a five-point scale|五级量表调查结果',
    '均分相近的题目是否具有相同的意见分布',
    '题项、等级频数、分母及缺答情况',
    '均分依赖等级编码，缺答不能并入中立选项',
    'Each question has 100 responses. Neutral responses straddle zero in the diverging bars. Scores run from 1 to 5. Dots compare the two most positive categories combined.|每题 100 份回答，分歧条形图的中立项以零为中心。等级赋分 1 至 5，圆点为两个正向等级的合计比例。',
    ({ panel, rect, text, rule, plot, dot }) => {
      const rows = [
        [4, 9, 12, 32, 43],
        [8, 9, 21, 39, 23],
        [9, 18, 24, 29, 20],
        [16, 22, 12, 23, 27],
        [14, 27, 25, 20, 14],
        [6, 31, 35, 23, 5],
        [21, 33, 14, 21, 11],
        [31, 27, 23, 12, 7],
      ]
      const col = ['#a73737', '#de8861', '#dce1e3', '#66b9b0', '#116867']
      panel(0, 0, 'Response distribution|回答分布', 'Responses (%)|回答占比 (%)')
      col.forEach((c, i) => {
        rect(112 + i * 89, 53, 28, 14, c)
        text(161 + i * 89, 60, i + 1)
      })
      const X = (x) => 344 + x * 3.31
      for (let i = -3; i <= 3; i++) {
        rule(X(25 * i), 94, X(25 * i), 501, line)
        text(X(i * 25), 524, abs(i * 25), grey)
      }
      rows.forEach((row, i) => {
        const y = 122 + i * 49
        text(48, y, 'Q' + (i + 1), ink, 14, true)
        let x = -row[0] - row[1] - row[2] / 2
        row.forEach((v, j) => {
          rect(X(x), y - 17, 3.31 * v, 34, col[j], white, 0.85)
          if (v >= 10) text(X(x + v / 2), y, v, [0, 4].includes(j) ? white : ink, 13)
          x += v
        })
      })
      rule(344, 85, 344, 101, grey, 1, true)
      text(181, 553, 'Disagree|不同意', coral, 14, true)
      text(496, 553, 'Agree|同意', teal, 14, true)
      const xt = range(8).map((i) => i + 1)
      const avg = rows.map((row) => row.reduce((a, n, i) => a + n * (i + 1), 0) / 100)
      const pos = rows.map((row) => row[3] + row[4])
      const a = plot(659, 0, 452, 200, '', 'Mean score|平均得分', xt, [1, 2, 3, 4, 5], {
        bottom: 32,
        labels: xt.map((x) => 'Q' + x),
      })
      a.curve(
        [
          [1, 3],
          [8, 3],
        ],
        grey,
        true,
        1,
      )
      a.points(
        avg.map((v, i) => [i + 1, v]),
        blue,
        5,
        true,
      )
      const b = plot(659, 201, 452, 182, '', 'Agreement (%)|同意比例 (%)', xt, [0, 25, 50, 75, 100], {
        bottom: 31,
        labels: xt.map((x) => 'Q' + x),
      })
      pos.forEach((v, i) => {
        const x = b.X(i + 1)
        rule(x, b.b, x, b.Y(v), teal, 2)
        dot(x, b.Y(v), 4, teal)
      })
      const c = plot(
        659,
        393,
        452,
        184,
        'Mean score|平均得分',
        'Agreement (%)|同意比例 (%)',
        [2, 2.5, 3, 3.5, 4, 4.5],
        [0, 40, 80],
      )
      c.points(
        avg.map((v, i) => [v, pos[i]]),
        teal,
        4,
        true,
      )
    },
  ),

  study(
    'path-model',
    'Direct and mediated paths to participation|社区参与的直接与间接路径',
    '如何分解直接路径与中介路径',
    '标准化系数、变量定义和抽样分布',
    '方向由假设设定，不代表观察数据证明因果',
    'The indirect coefficient is a × b and the total is c′ + a × b. Density curves are illustrative sampling distributions. The heatmap varies a and b independently.|间接系数为 a × b，总系数为 c′ + a × b。密度曲线为模拟抽样分布，热图独立改变 a 与 b。',
    ({ panel, text, arrow, rule, dot, path, plot, mesh, scale, rect, ridge }) => {
      panel(0, 0, 'Path diagram|路径模型')
      const node = (x, y, s, c) => {
        dot(x, y, 84, pale(c, 0.86), c, 1.6, 33)
        text(x, y, s, c, 15, true)
      }
      node(130, 213, 'Access|可达性', blue)
      node(341, 62, 'Trust|信任', teal)
      node(553, 213, 'Participation|社区参与', purple)
      arrow(163, 181, 298, 92, teal, 2)
      arrow(386, 92, 519, 181, teal, 2)
      arrow(215, 213, 467, 213, blue, 1.8)
      text(186, 114, 'a = 0.60', teal)
      text(489, 114, 'b = 0.45', teal)
      text(341, 191, 'c′ = 0.15', blue)
      const labels = ['Direct|直接', 'Indirect|间接', 'Total|总计'],
        values = [0.15, 0.27, 0.42]
      const g = plot(
        679,
        0,
        439,
        269,
        '',
        'Coefficient|标准化系数',
        [-1, 0, 1, 2, 3],
        [0, 0.15, 0.3, 0.45, 0.6],
        { labels: [null, ...labels, null], bottom: 40 },
      )
      values.forEach((v, i) => {
        const c = [blue, teal, purple][i]
        rect(g.X(i) - 29, g.Y(v), 58, g.b - g.Y(v), pale(c, 0.44), c)
        text(g.X(i), g.Y(v) - 13, v)
      })
      panel(0, 310, 'Sampling distributions|抽样分布', 'Relative density|相对密度')
      values.forEach((v, i) => {
        const c = [blue, teal, purple][i],
          y = 390 + i * 61
        ridge(
          144,
          y,
          470,
          55,
          wave(161, (x) => gauss(0.8 * x - 0.1, v, 0.05 + 0.011 * i)),
          c,
        )
        text(81, y - 16, labels[i], c, 14, true)
        rule(144 + (470 * (v + 0.1)) / 0.8, y - 55, 144 + (470 * (v + 0.1)) / 0.8, y, c, 1, true)
      })
      for (let i = 0; i < 4; i++) text(144 + (470 * (0.1 + i * 0.2)) / 0.8, 533, +(i * 0.2).toFixed(1))
      text(374, 563, 'Coefficient|系数')
      panel(679, 310, 'Indirect path|间接路径', 'a × b')
      mesh(751, 357, 312, 160, (x, y) => x * (1 - y), ocean, 60, 32)
      for (let i = 0; i < 3; i++) {
        text(751 + 156 * i, 536, i * 0.5)
        text(730, 517 - 80 * i, i * 0.5)
      }
      text(907, 560, 'a')
      text(704, 437, 'b')
      scale(853, 316, 210, ocean, 0, 1, 'a × b')
      dot(751 + 0.6 * 312, 517 - 0.45 * 160, 5, white, ink, 1.7)
    },
  ),

  study(
    'regional-access',
    'Regional gaps in service access|公共服务可达性的区域差异',
    '服务覆盖率的区域差异如何变化',
    '区域编号、分母、覆盖比例与年份',
    '六边形等面积排列，不表示真实地理边界',
    'Twelve fictitious districts have equal map area. Lines in the ranking show change in rank. Points share the same two annual coverage estimates.|地图将十二个虚构区域绘为等面积六边形。连线表示排序变化，各面板共用两年覆盖率。',
    ({ panel, text, poly, scale, rule, dot, plot, key }) => {
      const a = [42, 58, 73, 48, 54, 67, 39, 62, 71, 47, 51, 66],
        b = [59, 55, 79, 68, 74, 81, 53, 64, 87, 58, 62, 72]
      const pal = ['#f4e9c6', '#76c4b6', '#237697', '#232b62']
      ;[a, b].forEach((values, k) => {
        const x = 316 * k
        panel(x, 0, 'District coverage|区域覆盖率', k ? '2025' : '2020')
        values.forEach((v, i) => {
          const u = 57 + x + (i % 4) * 59 + (Math.floor(i / 4) % 2) * 29.5,
            y = 80 + Math.floor(i / 4) * 51
          poly(
            range(6).map((j) => polar(u, y, 33.5, PI / 6 + (j * PI) / 3)),
            shade(pal, (v - 30) / 60),
            white,
          )
          text(u, y, names[i], v >= 58 ? white : ink, 14, true)
        })
        scale(x + 53, 235, 217, pal, 30, 90, 'Coverage (%)|覆盖率 (%)')
      })
      panel(668, 0, 'District rank|区域排序', 'Rank|排名')
      const rank = (v) =>
        v.map((n) =>
          v
            .slice()
            .sort((a, b) => b - a)
            .indexOf(n),
        )
      const ra = rank(a),
        rb = rank(b)
      text(773, 46, '2020', blue, 15, true)
      text(1040, 46, '2025', teal, 15, true)
      a.forEach((v, i) => {
        const y = 86 + 41 * ra[i],
          z = 86 + 41 * rb[i]
        rule(792, y, 1016, z, ra[i] < rb[i] ? coral : teal, 1.6)
        text(731, y, ra[i] + 1, grey)
        text(768, y, names[i], ink, 14, true)
        text(1043, z, names[i], ink, 14, true)
        dot(792, y, 4, blue)
        dot(1016, z, 4, teal)
      })
      const g = plot(
        0,
        301,
        625,
        277,
        'District|区域',
        'Coverage (%)|覆盖率 (%)',
        range(12),
        [30, 45, 60, 75, 90],
        { labels: [...names] },
      )
      key(384, 318, [
        ['2020', blue],
        ['2025', teal],
      ])
      a.forEach((v, i) => {
        const x = g.X(i)
        rule(x, g.Y(v), x, g.Y(b[i]), grey, 1.6)
        dot(x, g.Y(v), 4, blue)
        dot(x, g.Y(b[i]), 4, teal)
      })
    },
  ),

  study(
    'mobility',
    'Changes in commuting mode|通勤方式的转移',
    '两次调查间有多少人更换了出行方式',
    '两轮配对调查、出行方式和转移人数',
    '流带宽度编码人数，不能用两轮独立横截面推导个体转移',
    'The same 300 fictional commuters are observed twice. Bands use the initial mode colour. Diagonal counts indicate retention. Net change is inflow minus outflow.|两轮各追踪同一批 300 名虚拟通勤者。流带按初始方式着色，对角为未转移人数，净变化为流入减流出。',
    ({ panel, d, rect, text, mesh, plot }) => {
      const counts = [
          [51, 16, 5],
          [12, 78, 14],
          [9, 37, 78],
        ],
        col = [teal, blue, coral]
      const sum = (row) => row.reduce((a, b) => a + b, 0),
        before = counts.map(sum),
        after = range(3).map((i) => sum(counts.map((r) => r[i])))
      panel(0, 0, 'Transition flows|转移流量')
      text(139, 29, 'Wave 1|第一轮', ink, 15, true)
      text(510, 29, 'Wave 2|第二轮', ink, 15, true)
      const start = (row, i) => 60 + 1.4 * sum(row.slice(0, i)) + i * 31
      const bottom = after.map((v, i) => start(after, i))
      counts.forEach((row, i) => {
        let y = start(before, i)
        row.forEach((v, j) => {
          const z = bottom[j],
            h = 1.4 * v
          d.path(
            'Flow ' + i + ' to ' + j,
            [
              ['M', 154, y],
              ['C', 323, y, 329, z, 497, z],
              ['L', 497, z + h],
              ['C', 329, z + h, 323, y + h, 154, y + h],
              ['Z'],
            ],
            col[i],
            white,
            0.8,
            { opacity: 0.52 },
          )
          bottom[j] += h
          y += h
        })
      })
      ;[before, after].forEach((row, k) =>
        row.forEach((n, i) => {
          const y = start(row, i),
            x = k ? 565 : 79
          rect(k ? 497 : 139, y, 15, n * 1.4, col[i])
          text(x, y + n * 0.7 - 10, modes[i], ink, 14, true)
          text(x, y + n * 0.7 + 13, n, col[i])
        }),
      )
      panel(644, 0, 'Transition counts|转移人数', 'Wave 1 × Wave 2|第一轮 × 第二轮')
      mesh(775, 65, 293, 135, (u, v, i, j) => counts[j][i] / 80, [white, '#64b5ba', '#173e70'], 3, 3, 2)
      modes.forEach((s, i) => {
        text(713, 87 + 45 * i, s)
        text(823 + 98 * i, 220, s)
        counts[i].forEach((v, j) => text(823 + 98 * j, 87 + 45 * i, v, v > 44 ? white : ink))
      })
      ;[before.map((n, i) => (counts[i][i] / n) * 100), after.map((n, i) => n - before[i])].forEach(
        (row, k) => {
          const g = plot(
            644,
            259 + 161 * k,
            466,
            160,
            '',
            k ? 'Net change (n)|净变化人数' : 'Retention (%)|留存率 (%)',
            [-0.5, 0, 1, 2, 2.5],
            k ? [-30, 0, 30] : [0, 40, 80, 100],
            { labels: [null, ...modes, null], top: 37, bottom: 32 },
          )
          row.forEach((v, i) => {
            const x = g.X(i),
              y = g.Y(v)
            rect(x - 20, Math.min(y, g.Y(0)), 40, abs(y - g.Y(0)), col[i])
          })
        },
      )
    },
  ),
]
