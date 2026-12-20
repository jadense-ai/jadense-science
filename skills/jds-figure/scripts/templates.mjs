import { mkdtempSync, mkdirSync, writeFileSync, rmSync, readFileSync } from 'node:fs'
import { disciplines, atlas } from '../templates/atlas/index.js'
import { loc } from '../templates/atlas/pen.js'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { root, init, write } from '../engine/storage.js'
import { makeTemplate } from '../engine/workflow.js'
import { compose } from '../engine/compose.js'
import { renderScenes } from '../engine/browser.js'
import { raster, layout } from '../engine/render.js'
const temp = mkdtempSync(join(tmpdir(), 'jds-samples-'))
const dir = init(temp)
const specs = [
  [
    'transport-section',
    'review-figures',
    '多孔陶板中的跨尺度供液',
    '多孔介质如何供液',
    '左半剖面，右上微结构，右下浸润前沿',
    '孔径、润湿时刻与边界通量',
    '不要用示意孔径推断材料孔隙率',
  ],
  [
    'strategy-atlas',
    'review-figures',
    '三种屋面被动降温策略',
    '三种策略的边界条件如何不同',
    '整体建筑定位，三列同尺度截面，下方比较矩阵',
    '构造、边界条件与日内序列',
    '不同天气的温度不可直接并列',
  ],
  [
    'pipeline-3stage',
    'measurement-figure',
    '薄膜表面扫描与高度校正',
    '扫描信号如何变成高度场',
    '装置到采样轨迹再到残差，保留右侧剖线',
    '探针、信号矩阵、扫描路径',
    '不得混用校正前后色标',
  ],
  [
    'ablation-compare',
    'hydrology-figure',
    '不同深度的土壤含水率配对比较',
    '同一试样怎样响应处理',
    '左侧土柱剖面，中段时间序列，右侧配对差',
    '配对编号、观测时间、含水率',
    '独立组数据不能使用配对连线',
  ],
  [
    'closed-loop',
    'optimization-figure',
    '双轴反射镜的闭环对准',
    '测量怎样更新下一次设置',
    '光路与反馈占上半，预测和路径共用下半',
    '传感器、目标函数、迭代轨迹',
    '时间顺序不得因排序改变',
  ],
  [
    'thermal-storage-wheel',
    'thermal-wheel',
    '储热机制与代表性介质',
    '不同储能方法如何分类',
    '左侧按储热机制和介质分区，右侧三行依次给出同类归一化曲线',
    '分类树、实例与来源',
    '非计量扇区不表示占比',
  ],
  [
    'terrain-architecture',
    'terrain-architecture',
    '高程场重建的多尺度编码器与解码器',
    '地形如何进入预测模型',
    '左侧三维地形，中段并行编码，右侧预测',
    '高程、投影、模型输入及输出',
    '不要用透视投影比较绝对距离',
  ],
  [
    'diffraction-workflow',
    'diffraction-workflow',
    '粉末衍射谱的精修与核验',
    '采集信号如何支持结构判读',
    '左侧采集和拟合流程，右侧衍射谱与同轴残差',
    '角度、强度、索引和结构模型',
    '峰归属必须有独立证据',
  ],
  [
    'apparatus-section',
    'hybrid',
    '毛细浸润装置的三维剖面',
    '样品池内界面如何移动',
    '左侧三维样品池定位湿润前沿，右上为高度随时间变化，右下检验平方关系',
    'section.mjs 的 front、相机及实测 CSV',
    '截面示意不能推算液体体积',
  ],
  [
    'microstructure',
    'hybrid',
    '从孔隙形貌到毛细压力',
    '局部形态与宏观结构怎样对应',
    '上排由同源裁剪追到液面接触角，下排用半径与时间两套独立横轴比较压力和高度',
    '原始显微图、ROI、模型和尺度',
    '禁止为 AI 合成示意补造比例尺',
  ],
  [
    'graphical-abstract',
    'hybrid',
    '毛细传输的多尺度图形摘要',
    '如何串联装置、结构和响应',
    '上排从装置到孔隙和弯月面，下排将等比例截面的三帧前沿与动态模型并列',
    '模型、概念材质与 CSV',
    '假说不能标成已证实的因果关系',
  ],
  [
    'image-data',
    'hybrid',
    '浸润前沿的时序变化',
    '形态观察如何与定量结论并列',
    '上排固定颗粒位置比较五个时间点，下排同一数据作原坐标与平方变换',
    '配对图像、变量和原始数据',
    '不同样品不得暗示一一对应',
  ],
]
const index = []
const selected = new Set(process.argv.slice(2))
const catalog = disciplines.flatMap(({ id, en, zh, legacy, studies }) => {
  const entries = [
    ...legacy.map((key) => specs.find((s) => s[0] === key)),
    ...studies.map((s) => [s.id, 'atlas', loc(s.title, 'zh'), s.question, '', s.slots, s.avoid]),
  ]
  if (entries.length < 4) throw Error('Incomplete discipline ' + id)
  return entries.map((entry) => ({ discipline: { id, en, zh }, entry }))
})
const ids = new Set(catalog.map(({ entry }) => entry[0]))
if (
  ids.size !== catalog.length ||
  specs.some(([id]) => !ids.has(id)) ||
  [...selected].some((id) => !ids.has(id))
)
  throw Error('Duplicate, missing or unknown figure')
for (const {
  discipline,
  entry: [id, source, name, question, composition, slots, avoid],
} of catalog) {
  const folder = join(root, 'templates', id)
  mkdirSync(folder, { recursive: true })
  const study = atlas.get(id)
  const code = study
    ? study.code ?? 'atlas/' + discipline.id + '.js'
    : source === 'hybrid'
      ? 'hybrid.mjs'
      : 'plotfig-' + source + '.js'
  const guide = id + '/guide.json'
  const record = (meta) =>
    index.push({
      id,
      discipline,
      name,
      title: meta.title,
      question,
      code,
      guide,
      preview: id + '/preview.png',
      panels: meta.panels.length,
    })
  if (selected.size && !selected.has(id)) {
    record(JSON.parse(readFileSync(join(folder, 'guide.json'), 'utf8')))
    continue
  }
  const meta = {
    id,
    discipline,
    license: 'AGPL-3.0-only',
    name,
    question,
    composition,
    slots,
    avoid,
    code: '../' + code,
    design:
      (source === 'hybrid'
        ? '液相与动力学曲线用 #246598，固相用 #d6c5a5，ROI 框和界面用 #b33536。比较曲线同时区分虚实线。'
        : '对照同一序列的线型、符号、颜色和单位，保持跨面板一致。') +
      '按最终印刷宽度换算 pt，依据目标刊 JSON 调整面板字母、字号和描边。',
    prompt: name + '，仅生成独立的概念示意局部，白底、柔和漫射光，避免刻度、文字、标尺及水印。',
    strategy:
      '从 ' +
      slots +
      ' 提取新对象，保留标注和轴为 SVG。' +
      (study
        ? '按 ID 找到对应 study，替换参数、数据和图注，并核对每一组坐标与标尺。'
        : source === 'hybrid'
          ? '使用 section.mjs 或 GLB 生成空间层，局部位图单独归档。'
          : '对照源代码中的绘图函数及 sample-captions，替换原始参数和数据。'),
    provenance:
      source === 'hybrid'
        ? '示例数据由 h = 2√t 计算后取至两位小数，非实测。压力计算假定表面张力 72 mN/m。剖面时间序列为固定 Voronoi 颗粒场叠加带微扰的模型前沿，显示高度 6 mm。若使用 porous.png，须说明其为生成式 AI 概念图，禁止用作显微证据。'
        : '教学图例，数据与场景由所列源码计算或模拟。' + (study?.scene ? '三维场景源码见 ' + study.scene + '。' : ''),
    exampleOnly: true,
    preview: 'preview.png',
    editable: ['zh.svg', 'en.svg'],
    ...study?.guide,
  }
  meta.captions = {}
  for (const language of ['en', 'zh']) {
    const b = (await renderScenes(dir, makeTemplate(dir, id, language))).board
    meta.captions[language] = b.sampleCaption
    if (language === 'en') {
      const pts = (b.printWidthMm * 72) / (25.4 * b.width)
      const sizes = b.layers
        .filter((l) => l.kind === 'text' && l.publicationRole !== 'panel')
        .map((l) => l.fontSize * pts)
      const strokes = b.layers
        .filter((l) => l.strokeWidth > 0 && l.stroke !== 'none')
        .map((l) => l.strokeWidth * pts)
      const extent = (values) =>
        values.length ? [Math.min(...values), Math.max(...values)].map((v) => +v.toFixed(2)) : null
      meta.print = {
        widthMm: b.printWidthMm,
        heightMm: +((b.height * b.printWidthMm) / b.width).toFixed(2),
        textPt: extent(sizes),
        linePt: extent(strokes),
      }
      meta.panels = b.layers
        .filter((l) => l.publicationRole === 'panel')
        .map((l) => ({ letter: l.text, x: +(l.x / b.width).toFixed(3), y: +(l.y / b.height).toFixed(3) }))
      meta.media = [...new Set(b.layers.map((l) => l.kind))]
      meta.resources = study
        ? ['../atlas/pen.js', ...(study.scene ? ['../atlas/' + study.scene] : [])]
        : source === 'hybrid'
          ? [
              '../../assets/illustration.csv',
              '../charts.mjs',
              ...(meta.media.includes('image') ? ['../../assets/porous.png'] : []),
              ...(meta.media.includes('scene') ? ['../section.mjs'] : []),
            ]
          : ['../plotfig-samples.js', '../plotfig-sample-captions.js']
    }
    const svg = compose(dir, { ...b, id: 'sample-' + id })
    writeFileSync(join(folder, language + '.svg'), svg)
    if (b.plateSizes) {
      const narrow = layout(b, 'nature', 'single')
      const narrowSvg = compose(dir, narrow)
      const preview = await raster(narrowSvg, narrow, 'png', 300)
      if (preview.issues.length) throw Error('Single column checks: ' + JSON.stringify(preview.issues))
      writeFileSync(join(folder, language + '-single.svg'), narrowSvg)
      if (language === 'en') writeFileSync(join(folder, 'preview-single.png'), preview.bytes)
      meta.singleColumn = {
        widthMm: narrow.printWidthMm,
        preview: 'preview-single.png',
        editable: ['en-single.svg', 'zh-single.svg'],
        composition: '左上器件，右上形貌与弯月面纵向对齐，时间序列和动力学曲线各占一整行。',
      }
    }
    const result = await raster(svg, b, 'png', 300)
    if (result.issues.length) console.warn(id, language, result.issues)
    if (language === 'en') {
      writeFileSync(join(folder, 'preview.png'), result.bytes)
      console.log(id, 'rendered')
      meta.title =
        source === 'hybrid'
          ? {
              'apparatus-section': 'Inside an imbibition chamber',
              microstructure: 'From pore geometry to capillary pressure',
              'graphical-abstract': 'A multiscale view of capillary transport',
              'image-data': 'Tracking the wetting front',
            }[id]
          : b.title
    }
  }
  if (study) meta.composition = meta.captions.zh
  if (meta.panels.length < 3) throw Error('Missing panels in ' + id)
  write(join(folder, 'guide.json'), meta)
  record(meta)
}
if (index.filter((t) => t.panels === 3).length > index.length / 2) throw Error('Too many triptychs')
write(join(root, 'templates/index.json'), index)
const gallery = [
  '# 可编辑教学模板 · Editable teaching templates',
  '',
  '[浏览期刊样例库 · Browse published figures](../assets/gallery/README.md)',
  '',
  '图中数据和场景为模拟或示意，来源、使用限制与替换建议见各图说明。部分多孔材料示意使用了生成式 AI。',
  '',
]
for (const field of disciplines) {
  gallery.push(
    '## ' + field.zh + ' · ' + field.en,
    '',
    '| 组图 | 研究问题 | 子图 | 文件 |',
    '| --- | --- | --- | --- |',
  )
  for (const t of index.filter((t) => t.discipline.id === field.id))
    gallery.push(
      `| [${t.name}](${t.preview}) | ${t.question} | ${t.panels} | [中文](${t.id}/zh.svg) · [English](${t.id}/en.svg) · [说明](${t.guide}) · [源码](${t.code}) |`,
    )
  gallery.push('')
}
writeFileSync(join(root, 'templates/README.md'), gallery.join('\n'))
rmSync(temp, { recursive: true, force: true })
