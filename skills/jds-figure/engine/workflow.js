import { readFileSync } from 'node:fs'
import { join, basename, extname } from 'node:path'
import { removeSolidBackground, extractRegionFromRgba, inspectImageBytes } from './plotfig-pixels.js'
import { parse, PNG } from '../dist/tools.js'
import {
  asset,
  boards,
  canvas,
  commit,
  getBoard,
  local,
  patch,
  project,
  regenerate,
  root,
  uid,
  update,
  version,
  write,
} from './storage.js'
import { layout, publish, structural } from './render.js'
import { inventory, plan, progress, recordCheck } from './planning.js'
import { parseLayeredSvg } from './plotfig-svg-import.js'
import { buildTemplateArtboard } from '../templates/plotfig-samples.js'
import { PLOTFIG_TEMPLATES } from '../templates/plotfig-templates.js'
import draw from '../templates/charts.mjs'
import { hybrid, examples } from '../templates/hybrid.mjs'
import generateStudy, { atlas } from '../templates/atlas/index.js'

export const stage = (dir, value, extra = {}) =>
  update(dir, 'project.json', (p) => Object.assign(p, { stage: value, ...extra }))
export function addBoard(dir, b, reason = 'create') {
  const saved = commit(
    dir,
    { kind: 'artboard', width: 900, height: 500, background: '#ffffff', printWidthMm: 183, ...b },
    reason,
    0,
  )
  update(dir, 'canvas.json', (c) => {
    c.selection = { board: b.id, layers: [] }
  })
  return saved
}
export const summary = (b) => ({
  id: b.id,
  title: b.title,
  version: b.version,
  proposal: b.proposal,
  figureId: b.figureId,
  startPlan: b.startPlan,
  rationale: b.rationale,
  tradeoff: b.tradeoff,
  layers: b.layers.length,
  source: b.source,
  data: b.data,
  journal: b.journal,
  conference: b.conference,
  publicationStage: b.publicationStage,
  figureType: b.figureType,
  printWidthMm: b.printWidthMm,
  preview: 'cache/' + b.id + '.png',
})
export function context(dir) {
  const errors = []
  const list = boards(dir, errors).map(summary)
  return {
    project: project(dir),
    canvas: canvas(dir),
    boards: list,
    inventory: inventory(dir),
    workflow: progress(dir, list),
    errors,
  }
}
const saveSource = (dir, file, type = 'source') =>
  asset(dir, readFileSync(join(root, file)), basename(file), { type })
export const readRows = (dir, path) =>
  path && parse(readFileSync(local(dir, path)), { bom: true, skip_empty_lines: true, trim: true })
export function makeTemplate(dir, key, language = 'en', variant) {
  if (atlas.has(key)) {
    const { scene } = atlas.get(key)
    const files = scene ? [saveSource(dir, 'templates/atlas/' + scene)] : []
    return {
      ...generateStudy({ board: { sampleTemplateId: key, sampleEdition: language, files, variant } }),
      variant,
      id: 'sample-' + uid(),
      source: saveSource(dir, 'dist/atlas.mjs'),
      files,
    }
  }
  if (!examples.includes(key)) {
    if (!PLOTFIG_TEMPLATES.some((t) => t.id === key)) throw Error('Unknown template')
    const generatorId = 'sample-' + key
    return {
      ...buildTemplateArtboard(key, 'nature-jade', generatorId, undefined, language),
      id: 'sample-' + uid(),
      generatorId,
      source: saveSource(dir, 'dist/samples.mjs'),
    }
  }
  const scene = ['graphical-abstract', 'apparatus-section'].includes(key)
    ? saveSource(dir, 'templates/section.mjs')
    : null
  const image = ['graphical-abstract', 'microstructure'].includes(key)
    ? asset(dir, readFileSync(join(root, 'assets/porous.png')), 'porous.png', {
        type: 'ai',
        model: 'host',
        prompt: 'Illustrative porous ceramic with turquoise liquid menisci. No labels or scale.',
      })
    : null
  const data = saveSource(dir, 'assets/illustration.csv', 'example')
  return {
    ...hybrid(key, { scene, image, rows: readRows(dir, data), language }),
    id: 'sample-' + uid(),
    template: key,
    data,
    language,
    source: saveSource(dir, 'dist/hybrid.mjs'),
    files: [saveSource(dir, 'templates/charts.mjs'), scene, image],
  }
}
export function applyTarget(b, opts, brief = {}) {
  const selected = opts.journal != null || opts.conference != null ? opts : b.journal || b.conference ? b : brief
  if (!selected.journal && !selected.conference && !opts.width && !opts.publicationStage && !opts.figureType) return b
  const stageChanged = opts.publicationStage && opts.publicationStage !== selected.publicationStage
  return layout({ width: 900, height: 500, printWidthMm: 183, ...b }, {
    journal: selected.journal, conference: selected.conference,
    publicationStage: opts.publicationStage ?? selected.publicationStage,
    figureType: opts.figureType ?? (stageChanged ? undefined : selected.figureType),
    column: opts.column || (selected === brief ? brief.column : undefined),
    width: opts.width,
  })
}

export async function propose(dir, opts = {}) {
  let { brief, data, drafts, figure } = opts
  const planning = plan(dir)
  brief ??= planning.brief.question
  const figureId = figure || planning.core || undefined
  const round = uid(),
    rows = readRows(dir, data)
  if (drafts && (!Array.isArray(drafts) || drafts.length !== 3)) throw Error('Supply three draft boards')
  const source = !drafts && saveSource(dir, 'templates/charts.mjs')
  const inputs =
    drafts ||
    [0, 1, 2].map((variant) => ({
      ...draw({ rows, brief, variant }),
      source,
      data,
      variant,
      brief,
      title: (rows
        ? ['Trend', 'Scatter and marginal rug', 'Zero baseline']
        : ['Sequence', 'Branching', 'Convergence'])[variant],
    }))
  const out = []
  stage(dir, 'proposing', { brief, round })
  for (const input of inputs) {
    let b = {
      data,
      figureId,
      ...input,
      id: 'draft-' + round + '-' + (out.length + 1),
      proposal: round,
      version: 0,
    }
    b = applyTarget(b, opts, planning.brief)
    b = addBoard(dir, b, 'propose')
    const result = await publish(dir, b, { preview: true, dpi: 120 })
    if (!result.path) throw Error(JSON.stringify(result.issues))
    out.push({ ...summary(getBoard(dir, b.id)), path: result.path })
    write(local(dir, 'proposals/' + round + '.json'), {
      round,
      brief,
      boards: out.map(({ path, ...s }) => s),
    })
  }
  stage(dir, 'review')
  return out
}
export function choose(dir, key, { from, layers = [], rationale, by = 'user' } = {}) {
  const b = getBoard(dir, key)
  const other = from && getBoard(dir, from)
  const selected = other ? other.layers.filter((l) => layers.includes(l.id)) : []
  if (from && (!selected.length || selected.length !== layers.length)) throw Error('Select matching layer IDs')
  const choice = { board: b.id, version: b.version, round: b.proposal, by, rationale, from, layers }
  const edits = { ...b.edits }
  for (const layer of selected) edits[layer.id] = { ...layer }
  const result = addBoard(
    dir,
    {
      ...b,
      proposal: null,
      id: 'figure-' + uid(),
      choice,
      edits,
      added: [...new Set([...(b.added || []), ...layers])],
      layers: [...b.layers.filter((l) => !layers.includes(l.id)), ...selected],
    },
    'choose',
  )
  write(local(dir, 'proposals/' + result.id + '.json'), {
    ...choice,
    figure: result.id,
    structure: result.layers.map(({ id, kind, groupId }) => ({ id, kind, groupId })),
  })
  stage(dir, 'editing', { chosen: result.id })
  return result
}

export async function redraw(dir, b, { data, source, board } = {}) {
  let fresh = board
  if (
    !fresh &&
    !source &&
    b.template &&
    (!b.source || readFileSync(local(dir, b.source), 'utf8').includes("from './charts.mjs'"))
  ) {
    const [, scene, image] = b.files
    fresh = hybrid(b.template, { scene, image, rows: readRows(dir, data || b.data), language: b.language })
  }
  if (!fresh) {
    const path = source || b.source
    if (!path?.endsWith('.mjs')) throw Error('Pass a generated board with --file, or supply a trusted ES module')
    // Only called by an explicit CLI redraw, never from a Studio request.
    const code = readFileSync(local(dir, path)).toString('base64')
    const generate = (await import('data:text/javascript;base64,' + code)).default
    fresh = await generate({
      rows: readRows(dir, data || b.data),
      brief: b.brief,
      variant: b.variant,
      board: structuredClone(b),
    })
  }
  const drawn = {
    ...b,
    ...fresh,
    printWidthMm: b.printWidthMm,
    data: data || b.data,
    source: source || b.source,
  }
  const prepared = b.journal || b.conference || b.plateSizes ? reapplyLayout(drawn, b) : drawn
  const next = regenerate(b, { ...prepared, edits: b.edits })
  return commit(dir, next, 'redraw', b.version)
}

export async function importSvg(dir, bytes) {
  return parseLayeredSvg(
    bytes,
    async (buffer) => ({ id: asset(dir, buffer, 'fragment.svg', { type: 'svg-fragment' }) }),
    { allowSingleImage: true, preserveIds: true },
  )
}

export async function importFile(dir, file, { key, source, data, figure } = {}) {
  const bytes = readFileSync(file),
    ext = extname(file).toLowerCase()
  const raw = ext === '.json' ? JSON.parse(bytes.toString('utf8').replace(/^\uFEFF/, '')) : null
  if (raw && (raw.item || (raw.version === 1 && raw.exportedAt) || /\.plotfig\.json$/i.test(file)))
    throw Error('Old Plotfig illustrations are read-only. View or download them in the figure library.')
  const original = asset(dir, bytes, basename(file), { type: 'import' })
  const base = {
    id: key || 'figure-' + uid(),
    title: basename(file),
    original,
    source,
    data,
    figureId: figure,
  }
  if (ext === '.json') {
    return addBoard(
      dir,
      { ...base, ...raw, id: key || raw.id || base.id, source: source || raw.source, data: data || raw.data },
      'import',
    )
  }
  if (ext === '.svg') return addBoard(dir, { ...base, ...(await importSvg(dir, bytes)) }, 'import')
  const scene = ext === '.glb' || ext === '.mjs'
  const info = scene ? { width: 720, height: 720 } : inspectImageBytes(bytes)
  const height = Math.round((720 * info.height) / info.width)
  return addBoard(
    dir,
    {
      ...base,
      width: 720,
      height,
      layers: [
        {
          id: 'object',
          x: 0,
          y: 0,
          width: 720,
          height,
          naturalWidth: info.width,
          naturalHeight: info.height,
          ...(scene
            ? { kind: 'scene', [ext === '.glb' ? 'model' : 'module']: original }
            : { kind: 'image', assetId: original }),
        },
      ],
    },
    'import',
  )
}

export function restore(dir, key, v, derive = false, base) {
  const old = version(dir, key, v)
  return derive
    ? addBoard(dir, { ...old, id: 'copy-' + uid() }, 'derive')
    : commit(dir, old, 'restore ' + v, base ?? getBoard(dir, key).version)
}

export function undo(dir, key, base) {
  const b = getBoard(dir, key)
  const cursor = b.undoCursor ?? b.version
  if (cursor <= 1) throw Error('No earlier revision')
  const previous = version(dir, key, cursor - 1)
  return commit(dir, { ...previous, undoCursor: previous.undoCursor ?? previous.version }, 'undo', base)
}

export async function changeImage(dir, b, layerId, mode) {
  const layer = b.layers.find((l) => l.id === layerId)
  const path = layer?.assetId
  if (!path) throw Error('Select an image')
  if (mode === 'split') {
    const parts = await importSvg(dir, readFileSync(local(dir, path)))
    const sx = layer.width / parts.width,
      sy = layer.height / parts.height
    const changes = parts.layers.map((l) => ({
      add: {
        ...l,
        id: layerId + '-' + l.id,
        x: layer.x + l.x * sx,
        y: layer.y + l.y * sy,
        width: l.width * sx,
        height: l.height * sy,
        ...(l.fontSize && { fontSize: l.fontSize * sy }),
        ...(l.strokeWidth && { strokeWidth: l.strokeWidth * sx }),
      },
    }))
    return patch(dir, b.id, b.version, [{ id: layerId, remove: true }, ...changes])
  }
  const png = PNG.sync.read(readFileSync(local(dir, path)))
  if (mode === 'extract') {
    if (!layer.crop) throw Error('Choose a crop first')
    const { extracted } = extractRegionFromRgba(png.data, png.width, png.height, layer.crop, {
      cutoutExtracted: false,
      fillSource: false,
    })
    const assetId = asset(dir, PNG.sync.write({ ...extracted, data: Buffer.from(extracted.data) }), 'region.png', {
      type: 'extract',
      original: path,
    })
    return patch(dir, b.id, b.version, [
      {
        add: {
          ...layer,
          assetId,
          id: 'region-' + uid(),
          crop: null,
          naturalWidth: extracted.width,
          naturalHeight: extracted.height,
        },
      },
    ])
  }
  png.data = Buffer.from(
    removeSolidBackground(png.data, png.width, png.height, { backgroundRgb: [255, 255, 255] }),
  )
  const assetId = asset(dir, PNG.sync.write(png), 'cutout.png', { type: 'white-key', original: path })
  return patch(dir, b.id, b.version, [{ id: layerId, set: { assetId } }])
}
function reapplyLayout(drawn, original) {
  const target = { journal: original.journal || '', conference: original.conference,
    publicationStage: original.publicationStage, figureType: original.figureType }
  return { ...layout(drawn, target, original.publicationColumn, original.printWidthMm),
    manualWidthMm: original.manualWidthMm }
}

export async function check(dir, b, fix = false) {
  const report = await runCheck(dir, b, fix)
  recordCheck(dir, b, report)
  return report
}
async function runCheck(dir, b, fix) {
  const opts = { preview: true, check: true }
  try {
    const issues = structural(dir, b)
    if (issues.some((i) => i.level === 'error')) return { issues, unchecked: ['render', 'visual'] }
    if (fix && (b.journal || b.conference)) b = commit(dir, reapplyLayout(b, b), 'publication corrections')
    let report = await publish(dir, b, opts)
    if (fix) {
      b = getBoard(dir, b.id)
      const changes = []
      for (const i of report.issues.filter((i) => i.code === 'overflow')) {
        const l = b.layers.find((l) => l.id === i.layer && l.kind === 'text' && !l.locked && !l.rotation)
        if (!l || i.w > b.width || i.h > b.height) continue
        changes.push({
          id: l.id,
          set: {
            x: l.x + Math.max(-i.x, Math.min(0, b.width - i.x - i.w)),
            y: l.y + Math.max(-i.y, Math.min(0, b.height - i.y - i.h)),
          },
        })
      }
      if (changes.length) report = await publish(dir, patch(dir, b.id, b.version, changes, false), opts)
    }
    return report
  } catch (error) {
    if (error.branch) throw error
    return {
      issues: [{ code: 'render', level: 'error', detail: error.message }],
      unchecked: ['render', 'visual', 'geometry'],
    }
  }
}
