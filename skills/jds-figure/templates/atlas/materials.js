import { study, line, blue, teal, coral, gold, colors, sin, exp, wave, pale } from './pen.js'
export default [
  study(
    'intercalation',
    'Ion transport in a layered electrode|层状电极中的离子传输',
    '层间嵌入怎样对应充放电与循环表现',
    '层间结构、电极电势、倍率和循环记录',
    '结构示意不能作为晶体学精修结果',
    'Gold spheres denote mobile ions. The two profiles share a state-of-charge axis. Rate steps and long-term cycling are separate simulated tests.|金色球体代表可移动离子。充放电曲线共用荷电状态横轴，倍率与长循环是两项独立模拟测试。',
    ({ panel, text, rule, orb, arrow, poly, plot, key, rect }) => {
      panel(0, 0, 'Layered host|层状主体')
      const project = (i, j, k) => [46 + 40 * i + 21 * j, 245 - 12 * j - 82 * k + 4 * i]
      for (let k = 0; k < 3; k++) {
        for (let j = 4; j >= 0; j--)
          for (let i = 0; i < 8; i++) {
            const a = project(i, j, k)
            if (i < 7 && j > 0)
              poly(
                [a, project(i + 1, j, k), project(i + 1, j - 1, k), project(i, j - 1, k)],
                pale(teal, 0.73),
                teal,
                0.8,
              )
            orb(...a, 9, (i + j) % 2 ? blue : teal)
          }
        if (k < 2) for (let i = 0; i < 5; i++) orb(...project(i * 1.35 + 0.4, 1 + (i % 2), k + 0.5), 12, gold)
      }
      for (let k = 0; k < 2; k++) {
        arrow(494, 130 + k * 82, 386, 130 + k * 82, coral, 2)
        orb(458, 130 + k * 82, 10, gold)
      }
      text(455, 89, 'Li⁺', coral, 15, true)
      panel(512, 0, 'Charge and discharge|充放电路径')
      rect(566, 78, 85, 173, pale(blue, 0.83), blue)
      rect(651, 78, 310, 173, '#eef6f6')
      rect(961, 78, 98, 173, pale(teal, 0.8), teal)
      for (let i = 0; i < 6; i++) {
        rule(579, 99 + i * 26, 641, 99 + i * 26, blue, 2.1)
        for (let j = 0; j < 3; j++) orb(977 + 31 * j, 99 + i * 26, 10, teal)
        if (i < 5) for (let j = 0; j < 3; j++) orb(588 + 21 * j, 112 + i * 26, 6, gold)
      }
      for (const x of [785, 790, 795, 800, 805]) rule(x, 78, x, 251, line, 1.4, true)
      for (let i = 0; i < 2; i++) {
        const c = colors[i],
          y = 126 + i * 73
        arrow(i ? 929 : 674, y, i ? 674 : 929, y, c, 1.8, !!i)
        for (let j = 0; j < 3; j++) orb(709 + j * 93, y, 8, gold)
        text(868, y - 24, i ? 'Charge|充电' : 'Discharge|放电', c)
      }
      text(610, 52, 'Negative|负极')
      text(800, 52, 'Separator|隔膜')
      text(1009, 52, 'Positive|正极')
      const a = plot(
        0,
        310,
        389,
        270,
        'State of charge (%)|荷电状态 (%)',
        'Voltage (V)|电压 (V)',
        [0, 25, 50, 75, 100],
        [3, 3.4, 3.8, 4.2],
        { top: 69 },
      )
      key(52, 349, ['Discharge|放电', 'Charge|充电'], 141)
      for (let i = 0; i < 2; i++)
        a.curve(
          wave(
            121,
            (x) => 3.08 + 0.27 * (1 - exp(-x / 5)) + 0.0035 * x + 0.28 * exp((x - 100) / 6) + i * 0.13,
            0,
            100,
          ),
          colors[i],
          !!i,
        )
      const b = plot(
        397,
        310,
        332,
        270,
        'Cycle|循环次数',
        'Capacity (mAh g⁻¹)|比容量 (mAh g⁻¹)',
        [0, 10, 20, 30, 40, 50],
        [80, 110, 140, 170],
      )
      for (let i = 0; i < 5; i++) {
        const y = [153, 144, 126, 102, 150][i]
        b.points(
          wave(10, (x) => y + 1.2 * sin(2 * x), i * 10 + 1, i * 10 + 10),
          teal,
          2.6,
        )
        text(b.X(i * 10 + 5), b.Y(y + 9), ['0.2C', '0.5C', '1C', '2C', '0.2C'][i], teal, 12)
      }
      const c = plot(
        745,
        310,
        375,
        270,
        'Cycle|循环次数',
        'Capacity retention (%)|容量保持率 (%)',
        [0, 100, 200, 300],
        [80, 85, 90, 95, 100],
      )
      c.curve(
        wave(301, (x) => 100 - 3 * (1 - exp(-x / 30)) - 0.028 * x + 0.3 * sin(1.6 * x), 0, 300),
        blue,
        false,
        1.5,
      )
    },
  ),
]
