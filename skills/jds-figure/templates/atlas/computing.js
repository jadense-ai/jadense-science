import {
  study,
  ink,
  grey,
  white,
  blue,
  teal,
  coral,
  purple,
  colors,
  ocean,
  diverge,
  sin,
  exp,
  abs,
  tau,
  gauss,
  shade,
  polar,
  random,
  range,
  mean,
} from './pen.js'
import grasp from './grasp.js'
export default [
  grasp,
  study(
    'attention',
    'Routing information across image patches|图像分块与注意力路由',
    '区域信息怎样进入多头注意力',
    '图像块、特征维数、注意力矩阵与查询行',
    '注意力权重不能单独证明因果关系',
    'Each attention row is normalized over 16 keys. The highlighted patch is query 7. The two heads weight local neighbours and distant context differently.|每行对 16 个键归一化，选中图块为查询 7。两组权重分别强调局部邻域和远处上下文。',
    ({ panel, text, mesh, rect, rule, arrow, box, plot, key }) => {
      panel(0, 0, 'Patch embedding|图块嵌入', 'Patch embedding|图块嵌入')
      mesh(
        47,
        56,
        184,
        184,
        (x, y) => 0.2 + 0.53 * gauss(y, 0.48 + 0.21 * sin(7 * x), 0.09) + 0.2 * x,
        ocean,
        56,
        56,
      )
      for (let i = 0; i < 5; i++) {
        rule(47 + 46 * i, 56, 47 + 46 * i, 240, white, 1.6)
        rule(47, 56 + 46 * i, 231, 56 + 46 * i, white, 1.6)
      }
      rect(139, 102, 46, 46, '', coral, 2.1)
      arrow(247, 147, 304, 147)
      range(16).forEach((i) =>
        rect(319, 48 + 13 * i, 114, 10, i === 6 ? coral : shade(ocean, 0.28 + (0.48 * i) / 16)),
      )
      text(139, 267, '4 × 4')
      text(376, 276, '16 × 64')
      panel(474, 0, 'Two-head attention|双头注意力', 'Multi-head attention|多头注意力')
      for (let k = 0; k < 2; k++) {
        const y = 100 + 116 * k,
          c = k ? teal : blue
        for (let i = 0; i < 3; i++) {
          box(527 + i * 57, y - 20, 26, 50, 10, 8, c)
          text(542 + i * 57, y + 5, 'QKV'[i], ink, 14, true)
        }
        arrow(693, y, 736, y, c)
        mesh(750, y - 42, 84, 84, (x, v) => gauss(v, k ? 1 - x : x, 0.13), [white, c], 16, 16, 1)
        arrow(846, y, 898, 155, c)
      }
      box(913, 105, 64, 114, 12, 9, purple)
      text(946, 163, 'Concat|拼接')
      arrow(996, 159, 1032, 159)
      box(1043, 82, 32, 157, 14, 10, teal)
      text(1063, 268, '16 × 64')
      const heads = [0, 1].map((k) =>
        range(16).map((i) => {
          const weights = range(16).map((j) => gauss(j, k ? 15 - i : i, k ? 2 : 1.45) + 0.23 * gauss(j, i, 3))
          return weights.map((q) => q / weights.reduce((s, v) => s + v, 0))
        }),
      )
      heads.forEach((a, k) => {
        const x = k * 316
        panel(x, 317, 'Attention weights|注意力权重', k ? 'Head 2|头 2' : 'Head 1|头 1')
        mesh(x + 59, 352, 189, 189, (u, v, i, j) => a[j][i] / 0.55, ocean, 16, 16, 1)
        rect(x + 59, 352 + (6 * 189) / 16, 189, 189 / 16, '', coral, 1.5)
        text(x + 34, 429, '7', coral)
        text(x + 153, 562, 'Key 1–16|键 1–16')
      })
      const g = plot(
        633,
        317,
        487,
        263,
        'Key index|键序号',
        'Query 7 weight|查询 7 的权重',
        [1, 4, 7, 10, 13, 16],
        [0, 0.1, 0.2, 0.3],
      )
      key(
        916,
        332,
        [
          ['1', blue],
          ['2', teal, true],
        ],
        78,
      )
      heads.forEach((a, i) => {
        const pts = a[6].map((v, k) => [k + 1, v])
        g.curve(pts, i ? teal : blue, !!i)
        g.points(pts, i ? teal : blue, 3, true)
      })
    },
  ),

  study(
    'graph-passing',
    'Message passing on a graph|图网络中的邻域聚合',
    '局部特征怎样沿边传播',
    '边集、节点属性、迭代规则',
    '节点位置仅用于布局，不表示特征距离',
    'Each step mixes half the node value with half the neighbour mean. Matrices use the same node order. Lines track nodes 1, 8 and 15.|每步取自身值与邻居均值的平均。矩阵共用节点顺序，曲线追踪节点 1、8 与 15。',
    ({ panel, rule, dot, mesh, scale, plot, key }) => {
      const rng = random(13),
        points = range(21).map((i) =>
          polar(0, 0, 33 + 64 * rng(), (i * tau) / 7 + 0.3 * rng()).map(
            (v, k) => v + (!k ? (Math.floor(i / 7) - 1) * 76 : 0),
          ),
        )
      const links = points.map(([x, y], i) =>
        points.map(([u, v], j) => Number(i !== j && (Math.hypot(x - u, y - v) < 69 || abs(i - j) === 1))),
      )
      const states = [range(21).map((i) => (i < 7 ? 0.95 : i < 14 ? 0.43 : 0.04))]
      for (let k = 1; k <= 12; k++)
        states.push(
          links.map((row, i) => 0.5 * (states[k - 1][i] + mean(states[k - 1].filter((v, j) => row[j])))),
        )
      ;[0, 2, 12].forEach((k, m) => {
        const x = m * 370 + 182
        panel(m * 370, 0, 'Node state|节点状态', 't = ' + k)
        points.forEach(([u, v], i) =>
          links[i].forEach((l, j) => {
            if (l && j < i) rule(x + u, v + 152, x + points[j][0], points[j][1] + 152, '#92aab8', 1.2)
          }),
        )
        points.forEach(([u, v], i) => dot(x + u, v + 152, 10, shade(diverge, states[k][i]), ink))
        scale(x - 115, 262, 230, diverge, 0, 1, 'Value|取值')
      })
      panel(0, 315, 'Adjacency|邻接矩阵', 'Adjacency|邻接矩阵')
      mesh(52, 356, 202, 202, (u, v, i, j) => links[j][i], ['#ecf2f5', blue], 21, 21, 1)
      panel(293, 315, 'Node histories|节点历史', 'Node × step|节点 × 步数')
      mesh(344, 356, 240, 202, (u, v, i, j) => states[i][j], diverge, 13, 21, 1)
      const a = plot(
        624,
        315,
        496,
        264,
        'Step|步数',
        'Value|节点值',
        [0, 3, 6, 9, 12],
        [0, 0.25, 0.5, 0.75, 1],
      )
      key(840, 330, ['1', '8', '15'], 75)
      ;[0, 7, 14].forEach((j, i) => {
        const pts = states.map((v, k) => [k, v[j]])
        a.curve(pts, colors[i], !!i)
        a.points(pts, colors[i], 3, true)
      })
    },
  ),

  study(
    'classifier',
    'Performance of a three-class classifier|三分类模型评估',
    '总体表现如何拆解到类别和阈值',
    '真实标签、类别概率、阈值和验证集',
    '使用独立验证数据，类别配色在各面板保持一致',
    'All panels use the same 360 examples. Rows are true classes. Curves use one class against the other two. Dots show empirical calibration in ten bins.|四图使用同一批 360 个模拟样本。矩阵行表示真实类别，曲线为一对其余分类，校准点按十分位宽分箱。',
    ({ panel, text, plot, mesh, key }) => {
      const rng = random(927)
      const data = range(360).map((i) => {
        const y = i % 3,
          raw = range(3).map((j) => exp(4 * (rng() - 0.5) + (y === j ? 2.5 - 0.43 * j : 0)))
        return { y, s: raw.map((q) => q / (3 * mean(raw))), pred: raw.indexOf(Math.max(...raw)) }
      })
      const count = (i, j) => data.filter((p) => p.y === i && p.pred === j).length
      panel(0, 0, 'Confusion matrix|混淆矩阵', 'True class|真实类别')
      mesh(86, 71, 360, 360, (u, v, i, j) => count(j, i) / 120, ['#ecf4f4', '#5fabb3', '#183967'], 3, 3, 3)
      for (let i = 0; i < 3; i++) {
        text(54, 131 + 120 * i, 'ABC'[i], colors[i], 15, true)
        text(146 + 120 * i, 454, 'ABC'[i], colors[i], 15, true)
        for (let j = 0; j < 3; j++)
          text(146 + 120 * i, 131 + 120 * j, count(j, i), i === j ? white : ink, 15, true)
      }
      text(266, 487, 'Predicted class|预测类别')
      const ticks = [0, 0.25, 0.5, 0.75, 1]
      const a = plot(
        483,
        0,
        316,
        276,
        'False positive rate|假阳性率',
        'True positive rate|真阳性率',
        ticks,
        ticks,
      )
      const b = plot(805, 0, 315, 276, 'Recall|召回率', 'Precision|精确率', ticks, ticks)
      const c = plot(
        483,
        294,
        637,
        276,
        'Mean predicted probability|平均预测概率',
        'Observed frequency|观测频率',
        ticks,
        ticks,
      )
      key(841, 309, ['A', 'B', 'C'], 82)
      for (const g of [a, c])
        g.curve(
          [
            [0, 0],
            [1, 1],
          ],
          grey,
          true,
          1,
        )
      range(3).forEach((i) => {
        const sorted = data.slice().sort((p, q) => q.s[i] - p.s[i])
        let tp = 0
        const roc = [[0, 0]],
          pr = [[0, 1]]
        sorted.forEach(({ y }, k) => {
          tp += Number(y === i)
          roc.push([(k + 1 - tp) / 240, tp / 120])
          pr.push([tp / 120, tp / (k + 1)])
        })
        a.curve(roc, colors[i], i === 1, 1.5)
        b.curve(pr, colors[i], i === 1, 1.5)
        const pts = range(10)
          .map((k) => data.filter((p) => Math.floor(p.s[i] * 10) === k))
          .filter((group) => group.length)
          .map((group) => [mean(group.map((p) => p.s[i])), mean(group.map((p) => Number(p.y === i)))])
        c.curve(pts, colors[i], i === 1)
        c.points(pts, colors[i], 3.5, true)
      })
    },
  ),
]
