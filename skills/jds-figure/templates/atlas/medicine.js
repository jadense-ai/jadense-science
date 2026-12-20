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
  ocean,
  exp,
  sqrt,
  log,
  pale,
  random,
  range,
  mean,
} from './pen.js'
const cohorts = ['Group A|A 组', 'Group B|B 组']
const synthetic =
  'Fictional study, no patient data or treatment claims.|虚构研究，不含真实患者数据或疗效结论。'
const months = [0, 6, 12, 18, 24, 30, 36]
function cohort(k) {
  const rng = random(740 + k)
  return range(120)
    .map(() => {
      const time = -log(1 - rng()) * (38 + 14 * k),
        cutoff = Math.min(36, 8 + 48 * rng())
      return { time: Math.min(time, cutoff), event: time < cutoff }
    })
    .sort((a, b) => a.time - b.time)
}
function survival(group) {
  let s = 1
  const points = [[0, 1]],
    ticks = []
  group.forEach(({ time, event }, i) => {
    if (event) {
      points.push([time, s])
      s *= 1 - 1 / (group.length - i)
      points.push([time, s])
    } else if (time < 36) ticks.push([time, s])
  })
  return { points: [...points, [36, s]], ticks }
}
export default [
  study(
    'cohort',
    'Recruitment and follow-up in two cohorts|双组研究队列与随访流程',
    '从初筛到末次随访各有多少人',
    '纳排人数、分组、访视记录和失访原因',
    '各阶段分母须明确，失访与排除分开记录',
    'The 60 exclusions precede allocation. A cell represents one participant at one visit. Missing visits remain missing thereafter.|60 人在分组前排除。每格代表一名参与者的一次访视，缺失从首次失访持续至末次。',
    ({ panel, text, rect, rule, arrow, mesh, plot, key, left }) => {
      const counts = [
        [120, 115, 111, 107],
        [120, 117, 109, 102],
      ]
      panel(0, 0, 'Participant flow|队列流程')
      function node(x, y, w, name, n, c) {
        rect(x - w / 2, y - 30, w, 60, pale(c, 0.94), c, 1.2)
        text(x, y - 11, name, ink, 15, true)
        text(x, y + 12, 'n = ' + n, c)
      }
      node(174, 63, 234, 'Screened|初筛', 300, grey)
      node(425, 143, 182, 'Excluded|排除', 60, grey)
      arrow(174, 143, 333, 143)
      arrow(174, 93, 174, 193)
      node(174, 224, 234, 'Enrolled|入组', 240, teal)
      rule(174, 254, 174, 291)
      rule(135, 291, 410, 291)
      counts.forEach((row, k) => {
        const x = 135 + 275 * k,
          c = colors[k]
        arrow(x, 291, x, 329, c)
        node(x, 360, 195, cohorts[k], 120, c)
        arrow(x, 390, x, 494, c)
        arrow(x, 436, x + 43, 436, c)
        left(x + 50, 436, '−' + (120 - row[3]), c, 15, true)
        node(x, 525, 195, 'Completed|完成', row[3], c)
      })
      panel(541, 0, 'Visit records|访视记录', 'Visit|访视')
      counts.forEach((row, k) => {
        const x = 623 + k * 252
        mesh(x, 52, 227, 130, (u, v, i, j) => (i < row[j] ? colors[k] : '#e2e8e8'), ocean, 120, 4, 0.48)
        text(x + 114, 203, cohorts[k], colors[k], 14, true)
      })
      range(4).forEach((i) => text(593, 68 + i * 32.5, i + 1))
      const a = plot(
        536,
        245,
        308,
        323,
        'Visit|访视',
        'Retained (n)|留存人数',
        [1, 2, 3, 4],
        [100, 105, 110, 115, 120],
        { top: 73 },
      )
      key(592, 288, cohorts, 117)
      const b = plot(
        853,
        245,
        267,
        323,
        'Interval|访视区间',
        'New losses (n)|新增失访人数',
        [0, 1, 2, 3, 4],
        [0, 2, 4, 6, 8, 10],
        { labels: [null, '1–2', '2–3', '3–4', null], top: 73 },
      )
      counts.forEach((row, k) => {
        const pts = row.map((v, i) => [i + 1, v])
        a.curve(pts, colors[k], !!k)
        a.points(pts, colors[k], 3, true)
        for (let i = 1; i < 4; i++) {
          const y = b.Y(row[i - 1] - row[i])
          rect(b.X(i) - 16 + 17 * k, y, 15, b.b - y, colors[k])
        }
      })
    },
  ),

  study(
    'survival',
    'Event-free survival and follow-up|无事件生存曲线与随访',
    '删失如何影响风险集与生存估计',
    '事件时间、删失标志、分组与风险集',
    '风险人数按时点前统计，删失不能计为事件',
    'Kaplan–Meier steps use 120 simulated records per group. Ticks indicate early censoring. Filled and open dots in c denote events and censoring. Counts are taken immediately before each time point.|每组 120 条模拟记录，按 Kaplan–Meier 法计算。短线表示提前删失。c 中实心点和空心点分别为事件与删失，风险人数在各时点前统计。',
    ({ panel, text, plot, key, rule, dot }) => {
      const groups = [cohort(0), cohort(1)]
      const g = plot(
        0,
        0,
        653,
        398,
        'Months|月',
        'Event-free probability|无事件生存概率',
        months,
        [0, 0.25, 0.5, 0.75, 1],
        { margin: 85, end: 37, top: 64 },
      )
      key(366, 17, cohorts, 128)
      groups.forEach((row, k) => {
        const s = survival(row)
        g.curve(s.points, colors[k], !!k)
        s.ticks.forEach(([t, v]) => rule(g.X(t), g.Y(v) - 5, g.X(t), g.Y(v) + 5, colors[k], 1.3))
      })
      panel(0, 415, 'Risk table|风险人数表', 'Number at risk|风险人数')
      groups.forEach((row, k) => {
        const y = 479 + 50 * k
        text(41, y, k ? 'B' : 'A', colors[k], 15, true)
        rule(65, y - 23, 637, y - 23, line)
        months.forEach((t) => text(g.X(t), y, row.filter((q) => q.time >= t).length, colors[k]))
      })
      panel(677, 0, 'Individual follow-up|个体随访', 'Follow-up (months)|随访时间 (月)')
      groups.forEach((row, k) => {
        const x = 733 + k * 198
        row
          .filter((v, i) => i % 6 === 0)
          .forEach(({ time, event }, j) => {
            const y = 50 + j * 10
            rule(x, y, x + time * 4.4, y, colors[k], 1.4)
            dot(x + time * 4.4, y, 2.6, event ? colors[k] : white, colors[k])
          })
        for (let t of [0, 12, 24, 36]) text(x + t * 4.4, 262, t, grey, 13)
      })
      const a = plot(
        675,
        300,
        445,
        273,
        'Months|月',
        'Cumulative events (n)|累计事件数',
        months,
        [0, 20, 40, 60, 80, 100],
      )
      groups.forEach((row, k) => {
        let count = 0
        const pts = [[0, 0]]
        row.forEach(({ time, event }) => {
          if (event) pts.push([time, count], [time, ++count])
        })
        a.curve([...pts, [36, count]], colors[k], !!k)
      })
    },
  ),

  study(
    'forest',
    'Effect estimates across eight studies|八项研究的效应量森林图',
    '单项研究如何影响合并效应量',
    '对数效应量、标准误与独立研究编号',
    '置信区间和模型权重按同一尺度计算',
    'The diamond is the inverse-variance fixed-effect estimate. Whiskers represent 95% intervals. The funnel limits use ±1.96 standard errors. Each sensitivity point omits one study.|菱形为逆方差固定效应合并值，横线为 95% 区间。漏斗边界为正负 1.96 倍标准误，敏感性图逐次剔除一项研究。',
    ({ panel, text, rule, rect, poly, plot, dot }) => {
      const effects = [0.72, 1.08, 0.84, 0.61, 1.21, 0.88, 0.96, 0.79],
        se = [0.16, 0.22, 0.11, 0.21, 0.19, 0.1, 0.135, 0.17]
      const weights = se.map((x) => 1 / x ** 2),
        sum = weights.reduce((a, b) => a + b, 0)
      const pooled = (omit) =>
        effects.reduce((a, v, i) => a + (i === omit ? 0 : log(v) * weights[i]), 0) /
        (sum - (weights[omit] || 0))
      const avg = pooled()
      panel(0, 0, 'Forest plot|森林图', 'Study|研究')
      text(318, 16, 'Risk ratio|风险比', ink, 15, true)
      text(572, 16, 'RR (95% CI)', ink, 15, true)
      const X = (v) => 318 + v * 173
      rule(30, 43, 664, 43, line)
      rule(X(0), 47, X(0), 459, grey, 1.4, true)
      rule(X(avg), 47, X(avg), 459, teal, 1)
      ;[...effects.map((q) => log(q)), avg].forEach((v, i) => {
        const y = i === 8 ? 438 : 70 + i * 42,
          c = i === 8 ? teal : blue,
          h = 1.96 * (se[i] ?? sqrt(1 / sum)),
          r = i < 8 ? 1.1 * sqrt(weights[i]) : 0
        text(64, y, i === 8 ? 'Pooled|合并' : 'S' + (i + 1), c, 14, true)
        if (i === 8) {
          rule(30, 398, 664, 398, line)
          poly(
            [
              [X(v - h), y],
              [X(v), y - 10],
              [X(v + h), y],
              [X(v), y + 10],
            ],
            teal,
          )
        } else {
          rule(X(v - h), y, X(v + h), y, ink, 1.4)
          rect(X(v) - r, y - r, 2 * r, 2 * r, c)
        }
        text(
          575,
          y,
          exp(v).toFixed(2) + ' (' + exp(v - h).toFixed(2) + '–' + exp(v + h).toFixed(2) + ')',
          ink,
        )
      })
      rule(122, 483, 479, 483, ink)
      for (const v of [0.4, 0.6, 0.8, 1, 1.5, 2]) {
        rule(X(log(v)), 483, X(log(v)), 489)
        text(X(log(v)), 505, v)
      }
      text(305, 542, 'Risk ratio (log scale)|风险比 (对数尺度)')
      panel(684, 0, 'Funnel plot|漏斗图', 'Standard error|标准误')
      const u = (v) => 918 + 211 * v
      for (let i = 0; i <= 2; i++) {
        rule(750, 48 + 70 * i, 1086, 48 + 70 * i, line)
        text(724, 48 + 70 * i, i / 10)
      }
      const bottom = 223
      poly(
        [
          [u(avg), 48],
          [u(avg - 0.49), bottom],
          [u(avg + 0.49), bottom],
        ],
        pale(blue, 0.9),
        blue,
      )
      rule(u(avg), 48, u(avg), bottom, teal, 1, true)
      effects.forEach((v, i) => dot(u(log(v)), 48 + 700 * se[i], 4, blue, white))
      for (const v of [-0.6, -0.3, 0, 0.3, 0.6]) text(u(v), 242, v)
      text(918, 263, 'log(RR)')
      const g = plot(
        686,
        294,
        426,
        139,
        '',
        'Weight (%)|权重 (%)',
        [0, 1, 2, 3, 4, 5, 6, 7, 8, 9],
        [0, 15, 30],
        { bottom: 34, top: 39, labels: [null, ...range(8).map((i) => 'S' + (i + 1)), null] },
      )
      weights.forEach((w, i) => {
        const y = g.Y((w / sum) * 100)
        rect(g.X(i + 1) - 10, y, 20, g.b - y, blue)
      })
      const h = plot(
        686,
        440,
        426,
        140,
        '',
        'RR after omission|剔除后风险比',
        [0, 1, 2, 3, 4, 5, 6, 7, 8, 9],
        [0.8, 0.85, 0.9, 0.95],
        { bottom: 34, top: 38, labels: [null, ...range(8).map((i) => 'S' + (i + 1)), null] },
      )
      h.curve(
        [
          [0, exp(avg)],
          [9, exp(avg)],
        ],
        grey,
        true,
        1,
      )
      h.points(
        range(8).map((i) => [i + 1, exp(pooled(i))]),
        teal,
        4,
        true,
      )
    },
  ),

  study(
    'agreement',
    'Agreement between two readings|两次测量的一致性分析',
    '两种读数之间是否存在系统偏差',
    '配对读数、单位与测量对象编号',
    '相关性不代表一致性，差值方向须注明',
    'The paired plot shows the first 15 of 80 records. Dotted limits are the mean difference ±1.96 sample standard deviations. ' +
      synthetic.split('|')[0] +
      '|配对图展示 80 条记录中前 15 条。虚线为平均差值上下 1.96 倍样本标准差。' +
      synthetic.split('|')[1],
    ({ plot, rule, rect }) => {
      const rng = random(781),
        pairs = range(80).map(() => {
          const a = 20 + 60 * rng()
          return [a, a + 2 + (rng() + rng() + rng() - 1.5) * 8]
        })
      const diff = pairs.map(([a, b]) => b - a),
        m = mean(diff),
        s = sqrt(diff.reduce((v, q) => v + (q - m) ** 2, 0) / 79)
      const a = plot(0, 0, 415, 279, 'A (a.u.)', 'B (a.u.)', [10, 30, 50, 70, 90], [10, 30, 50, 70, 90])
      a.curve(
        [
          [10, 10],
          [90, 90],
        ],
        grey,
        true,
        1.2,
      )
      a.points(pairs, blue, 3, true)
      const b = plot(
        437,
        0,
        681,
        279,
        'Mean of A and B (a.u.)|两次读数均值 (a.u.)',
        'B − A (a.u.)',
        [10, 30, 50, 70, 90],
        [-15, -10, -5, 0, 5, 10, 15],
      )
      for (let j = -1; j <= 1; j++) {
        const y = m + 1.96 * j * s
        b.curve(
          [
            [10, y],
            [90, y],
          ],
          j ? grey : coral,
          !!j,
          1.5,
        )
      }
      b.points(
        pairs.map((v, i) => [mean(v), diff[i]]),
        teal,
        3,
        true,
      )
      const c = plot(
        0,
        301,
        415,
        275,
        '',
        'Reading (a.u.)|读数 (a.u.)',
        [-0.4, 0, 1, 1.4],
        [10, 30, 50, 70, 90],
        { labels: [null, 'A', 'B', null], bottom: 40 },
      )
      pairs.slice(0, 15).forEach(([a, b]) => {
        c.curve(
          [
            [0, a],
            [1, b],
          ],
          line,
          false,
          1.5,
        )
        c.points([[0, a]], blue)
        c.points([[1, b]], coral)
      })
      const g = plot(
        437,
        301,
        681,
        275,
        'B − A (a.u.)',
        'Frequency|频数',
        [-12, -8, -4, 0, 4, 8, 12, 16],
        [0, 5, 10, 15, 20, 25],
      )
      for (let i = -12; i < 16; i += 2) {
        const y = g.Y(diff.filter((v) => v >= i && v < i + 2).length)
        rect(g.X(i) + 1, y, g.X(i + 2) - g.X(i) - 2, g.b - y, pale(teal, 0.36))
      }
      rule(g.X(m), g.b, g.X(m), g.t, coral, 1.8)
    },
  ),
]
