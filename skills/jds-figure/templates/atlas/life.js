import {
  study,
  ink,
  grey,
  white,
  blue,
  teal,
  coral,
  gold,
  purple,
  leaf,
  colors,
  ocean,
  sin,
  cos,
  exp,
  sqrt,
  PI,
  tau,
  log,
  seq,
  wave,
  gauss,
  pale,
  polar,
  range,
  mean,
} from './pen.js'
const habitat = ['Woodland|林地', 'Meadow|草甸', 'Wetland|湿地']
const letters = 'ABCDEFGHIJKLMNOP'
function flower(p, x, y, r, c, n) {
  for (let i = 0; i < n; i++) {
    const a = (i * tau) / n
    const at = (u, v) => [x + r * (u * cos(a) - v * sin(a)), y + r * (u * sin(a) + v * cos(a))]
    p.d.path(
      'Petal',
      [
        ['M', x, y],
        ['C', ...at(0.48, -0.45), ...at(1, -0.35), ...at(1, 0)],
        ['C', ...at(1, 0.35), ...at(0.48, 0.45), x, y],
      ],
      pale(c, 0.48),
      c,
      1,
    )
    p.rule(...at(0.18, 0), ...at(0.78, 0), c, 0.75)
  }
  p.dot(x, y, r * 0.28, '#e3a93e', '#8f712f')
  for (let j = 0; j < 7; j++) p.dot(...polar(x, y, r * 0.17, (tau * j) / 7), 1.5, ink)
}
function insect(p, x, y, k) {
  const c = [gold, teal, purple][k]
  for (let u of [-1, 1]) {
    p.d.path(
      'Wing',
      [
        ['M', x, y],
        ['C', x - 50, y + u * 48, x + 24, y + u * 48, x + 9, y],
      ],
      pale(c, 0.82),
      c,
      1.2,
    )
    p.rule(x, y, x - 8, y + u * 25, c)
    for (let j = -1; j <= 1; j++)
      p.path(
        [
          [x + j * 9, y],
          [x + j * 14, y + u * 12],
          [x + j * 19 - 4, y + u * 17],
        ],
        ink,
        1,
      )
    p.rule(x + 16, y, x + 29, y + 13 * u, ink)
  }
  p.dot(x - 5, y, 20, c, ink, 1, 10)
  if (!k) for (let i = 0; i < 3; i++) p.dot(x - 14 + i * 8, y, 2, ink, '', 0, 9)
  p.dot(x + 15, y, 8, ink)
  p.dot(x + 18, y - 3, 2, white)
}

export default [
  study(
    'pollination',
    'Plant–pollinator interactions|植物与传粉者的互作网络',
    '哪些传粉者在植物之间共享',
    '访花记录、物种编号和观察时长',
    '访花频率不等于传粉成功率',
    'Ribbon width represents visits. Rows are plants and columns are pollinator groups. Totals and partner counts are computed from the same visit table.|连线宽度表示访花次数。矩阵的行为植物，列为传粉者类群。访问总数及伙伴数从同一张访花表求得。',
    (p) => {
      const { panel, text, rule, dot, rect, mesh, plot, scale } = p
      const table = [
        [22, 8, 0],
        [14, 0, 4],
        [0, 18, 8],
        [3, 10, 18],
        [0, 0, 24],
      ]
      panel(0, 0, 'Interaction network|互作网络')
      text(107, 24, 'Plants|植物', ink, 15, true)
      text(458, 24, 'Visitors|访花者', ink, 15, true)
      table.forEach((row, i) =>
        row.forEach((v, j) => {
          if (!v) return
          const a = 81 + i * 110 + (j - 1) * 15,
            b = 121 + j * 172 + (i - 2) * 18
          const w = v * 0.46,
            c = [gold, teal, purple][j]
          p.d.path(
            'Visits ' + letters[i] + (j + 1),
            [
              ['M', 177, a - w],
              ['C', 274, a - w, 309, b - w, 401, b - w],
              ['L', 401, b + w],
              ['C', 309, b + w, 274, a + w, 177, a + w],
              ['Z'],
            ],
            pale(c, 0.43),
            c,
            0.8,
          )
        }),
      )
      table.forEach((row, i) => {
        const y = 81 + i * 110
        flower(p, 108, y, 38, [coral, blue, purple, gold, teal][i], 5 + i)
        text(47, y, letters[i], ink, 15, true)
        rect(161, y - 31, 9, 62, grey)
      })
      for (let j = 0; j < 3; j++) {
        const y = 121 + j * 172
        insect(p, 459, y, j)
        text(517, y, j + 1, ink, 15, true)
        rect(406, y - 49, 8, 98, [gold, teal, purple][j])
      }
      panel(557, 0, 'Visits|访花次数', 'Visits|访花次数')
      mesh(625, 52, 172, 198, (u, v, i, j) => table[j][i] / 24, [white, '#9ed6d2', teal], 3, 5, 2)
      range(3).forEach((i) => text(653 + 57.33 * i, 270, i + 1))
      table.forEach((row, j) => {
        text(602, 71 + j * 39.6, letters[j])
        row.forEach((v, i) => text(653 + 57.33 * i, 71 + j * 39.6, v, v > 17 ? white : ink))
      })
      ;[(row) => row.reduce((a, b) => a + b, 0), (row) => row.filter(Boolean).length].forEach((f, i) => {
        const a = plot(
          i ? 557 : 820,
          i ? 311 : 0,
          i ? 553 : 293,
          i ? 269 : 300,
          'Plant|植物',
          i ? 'Partner richness|伙伴数' : 'Total visits|访花总数',
          [-1, 0, 1, 2, 3, 4, 5],
          i ? [0, 1, 2, 3, 4] : [0, 10, 20, 30, 40],
          { labels: [null, ...'ABCDE', null] },
        )
        table.forEach((row, j) => {
          const x = a.X(j),
            y = a.Y(f(row))
          if (i) {
            rule(x, a.b, x, y, blue, 2)
            dot(x, y, 6, white, blue, 2)
          } else rect(x - 12, y, 24, a.b - y, teal)
        })
      })
    },
  ),

  study(
    'diversity',
    'Community diversity across habitats|三类生境的群落多样性',
    '丰度均匀度与物种丰富度怎样共同变化',
    '标准化样方、物种计数和抽样工作量',
    '跨生境比较应统一调查尺度及抽样努力',
    'The matrix shows counts of 16 taxa. Rank curves use relative abundance. Richness counts non-zero taxa and Shannon entropy uses natural logarithms.|矩阵为 16 个类群的计数。排序曲线使用相对丰度，丰富度为非零物种数，香农指数采用自然对数。',
    ({ panel, text, mesh, scale, plot, key, rect }) => {
      const numbers = range(3).map((i) =>
        range(16).map((j) => (j >= 16 - 3 * i ? 0 : Math.ceil(86 * exp(-j * (0.41 - 0.15 * i))))),
      )
      const fractions = numbers.map((arr) => arr.map((n) => n / (16 * mean(arr))))
      panel(0, 0, 'Taxon counts|类群计数', 'Abundance|丰度')
      mesh(132, 57, 479, 135, (u, v, i, j) => sqrt(numbers[j][i] / 90), ocean, 16, 3, 2)
      habitat.forEach((s, i) => text(75, 79 + i * 45, s, colors[i]))
      range(16).forEach((i) => text(147 + i * 29.94, 212, letters[i], grey, 13))
      scale(185, 239, 375, ocean, 0, 90, 'Count (√ scale)|计数 (平方根色阶)')
      const a = plot(
        645,
        0,
        475,
        295,
        'Rank|物种排序',
        'Relative abundance|相对丰度',
        [1, 4, 8, 12, 16],
        [0, 0.1, 0.2, 0.3, 0.4],
        { top: 71 },
      )
      key(683, 43, habitat, 135)
      fractions.forEach((row, i) => {
        const pts = row.filter(Boolean).map((v, j) => [j + 1, v])
        a.curve(pts, colors[i], i === 1)
        a.points(pts, colors[i], 3, true)
      })
      ;[
        (row) => row.filter(Boolean).length,
        (row) => -row.reduce((s, v) => (v ? s + v * log(v) : s), 0),
      ].forEach((f, i) => {
        const g = plot(
          i * 560,
          312,
          548,
          260,
          '',
          i ? 'Shannon entropy|香农指数' : 'Species richness|物种丰富度',
          [-0.5, 0, 1, 2, 2.5],
          i ? [0, 1, 2, 3] : [0, 4, 8, 12, 16, 20],
          { labels: [null, ...habitat, null], bottom: 36 },
        )
        fractions.forEach((row, j) => {
          const x = g.X(j),
            y = g.Y(f(row))
          rect(x - 37, y, 74, g.b - y, pale(colors[j], 0.48), colors[j])
          text(x, y - 13, i ? f(row).toFixed(2) : f(row))
        })
      })
    },
  ),

  study(
    'phenology',
    'Seasonal flowering windows|植物开花物候与季节窗口',
    '不同物种的花期如何重叠',
    '花期记录、样地和物种编号',
    '圆周均分为十二个月，角度不代表物种丰度',
    'The radial bands and ridgelines use the same monthly flowering envelopes. The overlap matrix reports cosine similarity. Richness uses a relative intensity threshold of 0.3.|圆环与山脊图共用逐月开花强度模型。矩阵为余弦相似度，丰富度按相对强度大于 0.3 统计。',
    (p) => {
      const { panel, text, sector, rule, ridge, mesh, plot, scale } = p
      const f = (x, i) => gauss(x, 3.3 + i * 1.19, 0.57 + 0.14 * (i % 3))
      panel(0, 0, 'Seasonal cycle|季节循环')
      const x = 260,
        y = 277
      for (let i = 0; i < 6; i++) {
        for (let j = 0; j < 72; j++) {
          const a = (tau * j) / 72 - PI / 2
          sector(
            x,
            y,
            61 + i * 27,
            86 + i * 27,
            a,
            a + tau / 72,
            pale(colors[i], 0.94 - 0.9 * f(0.5 + j / 6, i)),
            '',
            0,
          )
        }
        text(x + 11, y - 74 - i * 27, letters[i], colors[i], 13, true)
      }
      for (let i = 0; i < 12; i++) {
        const a = (i * tau) / 12 - PI / 2
        rule(...polar(x, y, 61, a), ...polar(x, y, 221, a), white, 1.3)
        text(...polar(x, y, 242, a + PI / 12), i + 1)
      }
      flower(p, x, y, 49, coral, 8)
      panel(520, 0, 'Flowering intensity|开花强度', 'Relative flowering intensity|相对开花强度')
      for (let i = 0; i < 6; i++) {
        text(560, 68 + 34 * i, letters[i], colors[i])
        ridge(
          590,
          82 + i * 34,
          482,
          43,
          wave(151, (t) => f(1 + 11 * t, i)),
          colors[i],
        )
      }
      for (let j = 0; j < 12; j++) text(590 + (482 * j) / 11, 274, j + 1)
      panel(520, 311, 'Overlap|重叠度', 'Overlap|重叠度')
      const a = range(6).map((i) => seq(120, (x) => f(1 + 11 * x, i)))
      const inner = (u, v) => mean(u.map((q, j) => q * v[j]))
      mesh(
        575,
        351,
        163,
        163,
        (u, v, i, j) => inner(a[i], a[j]) / sqrt(inner(a[i], a[i]) * inner(a[j], a[j])),
        ocean,
        6,
        6,
        1,
      )
      range(6).forEach((i) => {
        text(560, 364 + i * 27, letters[i])
        text(588 + i * 27, 528, letters[i])
      })
      scale(574, 541, 164, ocean, 0, 1, 'cos')
      const g = plot(
        766,
        311,
        354,
        269,
        'Month|月',
        'Flowering taxa|开花类群数',
        [1, 3, 6, 9, 12],
        [0, 1, 2, 3, 4],
      )
      const points = wave(12, (x) => range(6).filter((i) => f(x, i) > 0.3).length, 1, 12)
      g.curve(points, teal)
      g.points(points, teal, 4, true)
    },
  ),

  study(
    'trait-tree',
    'Branching lineages and leaf traits|谱系树与叶片性状',
    '叶片性状如何沿谱系排列',
    '树拓扑、叶长宽、叶面积和样本编号',
    '等长分支不代表进化时间',
    'The topology is illustrative. Colours indicate four clades. Trait columns are normalized independently and the silhouettes use the same length-to-width ratios.|拓扑为示意，颜色区分四个支系。性状列单独归一化，叶形使用对应的长宽比。',
    ({ panel, text, rule, mesh, plot, dot, d }) => {
      const rows = range(12).map((i) => [4 + i * 0.54 + sin(i), 1.4 + 0.8 * (i % 3) + 0.28 * i])
      const traits = rows.map(([l, w]) => [l, w, l / w, 0.68 * l * w])
      panel(0, 0, 'Lineages|谱系', 'Lineage|谱系')
      const Y = (i) => 64 + 43 * i
      for (let i = 0; i < 4; i++) {
        const c = colors[i],
          y = Y(i * 3 + 1)
        rule(108, y, 198, y, c, 1.6)
        rule(198, y - 43, 198, y + 21.5, c, 1.6)
        rule(198, y - 43, 332, y - 43, c, 1.6)
        rule(198, y + 21.5, 262, y + 21.5, c, 1.6)
        rule(262, y, 262, y + 43, c, 1.6)
        for (const dy of [0, 43]) rule(262, y + dy, 332, y + dy, c, 1.6)
        for (let j = 0; j < 3; j++) {
          const index = i * 3 + j,
            b = Y(index),
            w = 64 / traits[index][2]
          text(355, b, letters[index], c, 15, true)
          d.path(
            'Leaf ' + letters[index],
            [
              ['M', 391, b],
              ['Q', 423, b - w, 455, b],
              ['Q', 423, b + w, 391, b],
            ],
            pale(c, 0.56),
            c,
            1,
          )
          rule(381, b, 448, b, c, 1)
        }
      }
      for (const k of [1, 7]) {
        rule(108, Y(k), 108, Y(k + 3), grey, 1.5)
        rule(44, Y(k + 1.5), 108, Y(k + 1.5), grey, 1.5)
      }
      rule(44, Y(2.5), 44, Y(8.5), grey, 1.5)
      panel(482, 0, 'Trait matrix|性状矩阵')
      const cols = range(4).map((j) => traits.map((v) => v[j]))
      ;['L', 'W', 'L/W', 'A'].forEach((s, i) => text(535 + i * 51, 21, s))
      mesh(
        510,
        42.5,
        204,
        516,
        (u, v, i, j) => {
          const q = cols[i]
          return (q[j] - Math.min(...q)) / (Math.max(...q) - Math.min(...q))
        },
        ocean,
        4,
        12,
        2,
      )
      ;[1, 3].forEach((j, k) => {
        const g = plot(
          742,
          288 * k,
          378,
          278,
          'Length (cm)|叶长 (cm)',
          k ? 'Area (cm²)|面积 (cm²)' : 'Width (cm)|叶宽 (cm)',
          [3, 5, 7, 9, 11],
          k ? [0, 15, 30, 45] : [0, 2, 4, 6, 8],
        )
        traits.forEach((row, i) => dot(g.X(row[0]), g.Y(row[j]), 5, colors[Math.floor(i / 3)], white))
      })
    },
  ),
]
