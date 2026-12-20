// Generate the same editable study as the gallery, plus two alternative layouts.
import { existsSync } from 'node:fs'
import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { init, getBoard, update } from '../engine/storage.js'
import { propose, choose, makeTemplate, addBoard, stage, check } from '../engine/workflow.js'
import { savePlan, review } from '../engine/planning.js'
import { layout, publish } from '../engine/render.js'
import { loc } from '../templates/atlas/pen.js'
import grasp from '../templates/atlas/grasp.js'

export function planExample(dir, language) {
  const t = (s) => loc(s, language)
  const title = t(grasp.title)
  const question = t('How can a robot choose a grasp from color and depth images?|' + grasp.question)
  stage(dir, 'brief', { title })
  savePlan(dir, {
    brief: {
      question,
      scope: t('One five-panel figure in two languages|一张五联图，中英文版本'),
      types: t(
        'Three.js models and an editable neural network diagram|Three.js 实物模型与可编辑神经网络架构图',
      ),
      journal: 'nature',
      column: 'double',
      comparison: t(
        'Trace RGB and depth from matched views to a single grasp.|从同视角的彩色图和深度图追踪到一次抓取。',
      ),
      limits: t(
        'Synthetic views and proposed architecture. No learned predictions or robot trials.|合成视图与假设架构。没有训练记录、推理结果或实机抓取数据。',
      ),
    },
    sources: [
      {
        id: 'cell',
        name: t('Workcell geometry|抓取工位几何'),
        kind: 'Three.js',
        location: grasp.scene,
        detail: t('The gripper and gear are reused in the close-up.|工位和特写复用同一齿轮与夹爪。'),
      },
      {
        id: 'views',
        name: t('Paired RGB-D views|配准的彩色与深度图'),
        kind: t('Rendering|渲染'),
        location: grasp.scene,
        detail: t(
          'Depth is measured along the optical axis of the virtual camera.|深度按虚拟相机光轴方向计算。',
        ),
      },
      {
        id: 'network',
        name: t('Grasp transformer|抓取网络'),
        kind: t('Schematic|结构示意'),
        location: grasp.code + ' → atlas.mjs',
        limits: t('Scores are illustrative.|评分仅作示意。'),
      },
    ],
    reason: t('Define the model and its limits|说明几何模型和证据限制'),
  })
  const panels = [
    [
      'cell',
      'Locate the sensor and gear|定位相机与齿轮',
      '3D workcell|三维工位',
      ['cell'],
      'Sensor points at gear|相机朝向齿轮',
      'Top left|左上',
    ],
    [
      'inputs',
      'Compare color and depth|对照彩色与深度',
      'Paired views|配准视图',
      ['views'],
      'Identical camera pose|两路相机参数一致',
      'Top center|上中',
    ],
    [
      'grip',
      'Show jaw opening w|标出夹爪开度 w',
      '3D close-up|抓取特写',
      ['cell'],
      'Inner contact faces|对齐夹爪内侧',
      'Top right|右上',
    ],
    [
      'encoder',
      'Fuse both streams|融合两路特征',
      'Cross-attention|跨模态注意力',
      ['views', 'network'],
      '14 × 14 = 196 tokens|14 × 14 对应 196 个位置',
      'Middle|中排通栏',
    ],
    [
      'decoder',
      'Select a pose and width|选择位姿和开度',
      'Three heads|三个预测头',
      ['network'],
      'Same query index|三项输出对应同一查询',
      'Bottom|下排通栏',
    ],
  ].map(([id, intent, view, sources, check, size]) => ({
    id,
    intent: t(intent),
    view: t(view),
    sources,
    check: t(check),
    size: t(size),
  }))
  savePlan(
    dir,
    {
      story: t(
        'Read the workcell and paired inputs first, then follow the two streams to the grasp heads.|先看工位、输入与夹爪，再沿两路特征读到三个预测头。',
      ),
      figures: [
        {
          id: grasp.id,
          title,
          rows: '3+1+1',
          panels,
          claim: t(
            'How do the two views determine which pose and jaw opening to use?|两路输入如何共同决定抓取位姿和开度？',
          ),
          layout: t(
            'Three views above two full-width network diagrams.|上排三幅实物视图，下两排展开编码和解码。',
          ),
        },
      ],
      reason: t('Connect the physical setup to the architecture|串联实物建模与网络架构'),
    },
    1,
  )
}

export function proposeExample(dir, language) {
  const drafts = [
    [
      undefined,
      'Connect the sensor, both inputs and the grasp heads.|从相机和两路输入追踪到三个抓取预测头。',
      'Needs two columns.|需要双栏宽度。',
    ],
    [
      'network',
      'Follow the residual paths and attention blocks.|集中比较注意力和残差路径。',
      'Omits the workcell and images.|省略工位和成像视图。',
    ],
    [
      'hardware',
      'Enlarge the camera mount and finger contacts.|放大相机安装位置和夹爪接触面。',
      'Omits feature fusion.|省略网络的融合过程。',
    ],
  ].map(([variant, rationale, tradeoff]) => ({
    ...makeTemplate(dir, grasp.id, language, variant),
    rationale: loc(rationale, language),
    tradeoff: loc(tradeoff, language),
  }))
  return propose(dir, { drafts })
}

async function main(destination, language = 'zh') {
  if (!['en', 'zh'].includes(language)) throw Error('Use zh or en as the project language.')
  if (existsSync(destination)) throw Error('Choose a new directory for the worked example.')
  const dir = init(destination)
  planExample(dir, language)
  const drafts = await proposeExample(dir, language)
  const chosen = choose(dir, drafts[0].id, { by: 'example', rationale: drafts[0].rationale })
  const other = language === 'zh' ? 'en' : 'zh'
  const translation = addBoard(
    dir,
    layout(
      {
        ...makeTemplate(dir, grasp.id, other),
        id: 'example-' + other,
        figureId: grasp.id,
      },
      'nature',
    ),
  )
  const outputs = []
  for (const original of [chosen, translation]) {
    await check(dir, original)
    const b = getBoard(dir, original.id)
    review(dir, b.id, b.version, {
      caption: b.sampleCaption,
      science: loc(
        'Rendered geometry and illustrative network only.|三维几何渲染与网络结构均为教学示意。',
        b.sampleEdition,
      ),
      remaining: loc(
        'Verify against real camera calibration, network definitions and grasp trials.|正式使用前请核对真实相机标定、网络定义和抓取记录。',
        b.sampleEdition,
      ),
    })
    const formats = ['svg', 'pdf', 'png', 'tiff']
    if (b.id === chosen.id) formats.push('glb')
    for (const format of formats) {
      const result = await publish(dir, b, { format, layer: 'grasp-cell' })
      if (!result.path) throw Error(JSON.stringify(result.issues))
      outputs.push({ file: result.path, issues: (result.issues ?? []).map((i) => i.code) })
    }
  }
  stage(dir, 'delivered', { chosen: chosen.id })
  update(dir, 'canvas.json', (c) => {
    c.selection = { board: chosen.id, layers: [] }
  })
  const archive = await publish(dir, chosen, { format: 'zip' })
  console.log(JSON.stringify({ outputs, archive: archive.path }, null, 2))
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url))
  await main(resolve(process.argv[2] || 'rgbd-grasp-demo'), process.argv[3])
