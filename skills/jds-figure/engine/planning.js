import { existsSync, lstatSync, readdirSync, statSync } from 'node:fs'
import { basename, dirname, extname } from 'node:path'
import { getBoard, id, json, local, project, transaction, uid, update, write } from './storage.js'
import { publication, publicationFields } from './profiles.js'

const empty = () => ({ revision: 0, brief: {}, sources: [], figures: [], core: '', story: '', revisions: [] })
const now = () => new Date().toISOString()
const load = (dir, name, fallback) => {
  const file = local(dir, name)
  return existsSync(file) ? json(file) : fallback
}

// Explicit CLI scan only. Do not read file contents or expose a filesystem browser over HTTP.
export function indexMaterials(dir, name) {
  const folder = name?.replaceAll('\\', '/').replace(/^\.\//, '').replace(/\/$/, '')
  if (
    !folder ||
    folder === 'figures' ||
    folder.split('/').some((s) => s.startsWith('.') || s === 'node_modules')
  )
    throw Error('Pass a relative input folder, for example --file data')
  const cwd = dirname(dir)
  const entries = []
  function walk(path) {
    const src = local(cwd, path)
    const info = lstatSync(src)
    if (info.isSymbolicLink()) throw Error('Use a project folder without symlinks')
    if (info.isDirectory()) {
      for (const child of readdirSync(src, { withFileTypes: true })) {
        if (!child.name.startsWith('.') && child.name !== 'node_modules' && !child.isSymbolicLink())
          walk(path + '/' + child.name)
      }
    } else if (info.isFile()) {
      if (entries.length >= 10000) throw Error('More than 10000 files. Index a smaller input folder.')
      entries.push({
        path,
        bytes: info.size,
        mtime: info.mtimeMs,
        type: extname(path).slice(1).toUpperCase(),
      })
    }
  }
  walk(folder)
  return transaction(dir, () => {
    const previous = load(dir, 'inventory.json', {})
    const prior = new Map(previous.folder === folder ? previous.entries.map((e) => [e.path, e]) : [])
    const comparable = previous.folder === folder
    const changes = []
    for (const e of entries) {
      const old = prior.get(e.path)
      if (comparable && (!old || e.bytes !== old.bytes || e.mtime !== old.mtime))
        changes.push({ path: e.path, change: old ? 'modified' : 'added' })
      prior.delete(e.path)
    }
    for (const path of prior.keys()) changes.push({ path, change: 'removed' })
    const result = { folder, at: now(), entries, changes }
    write(local(dir, 'inventory.json'), result)
    return inventory(dir)
  })
}

export function inventory(dir, full = false) {
  const data = load(dir, 'inventory.json', null)
  if (!data) return null
  const { entries, changes, ...meta } = data
  const counts = Object.create(null)
  for (const file of entries) counts[file.type] = (counts[file.type] || 0) + 1
  return {
    ...meta,
    counts,
    total: entries.length,
    changed: changes.length,
    entries: full ? entries : entries.slice(0, 12),
    changes: full ? changes : changes.slice(0, 20),
  }
}
export function plan(dir, revision) {
  if (revision == null) return load(dir, 'planning.json', empty())
  if (!Number.isSafeInteger(revision) || revision < 1) throw Error('Invalid plan revision')
  return json(local(dir, 'plans/' + revision + '.json'))
}

function text(value, required = false) {
  if (value == null && !required) return ''
  if (typeof value !== 'string' || value.length > 8000 || (required && !value.trim()))
    throw Error('Expected ' + (required ? 'nonempty ' : '') + 'text up to 8000 characters')
  return value.trim()
}
function fields(value, names) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw Error('Expected an object')
  return Object.fromEntries(names.split(' ').map((k) => [k, text(value[k])]))
}
function items(list, parse) {
  if (!Array.isArray(list) || list.length > 1000) throw Error('Expected an array of up to 1000 items')
  const seen = new Set()
  return list.map((v) => {
    const key = id(v.id)
    if (seen.has(key)) throw Error('Duplicate ID ' + key)
    seen.add(key)
    return { id: key, ...parse(v) }
  })
}

// Paths in the brief are citations. Never open them on behalf of a browser client.
function normalize(data) {
  const brief = fields(data.brief, 'question scope types journal conference publicationStage figureType column comparison limits')
  const target = publication(brief)
  if (target) Object.assign(brief, publicationFields(target, brief.figureType))
  const sources = items(data.sources, (s) => ({
    ...fields(s, 'kind location detail limits'),
    name: text(s.name, true),
  }))
  const known = new Set(sources.map((s) => s.id))
  const figures = items(data.figures, (f) => ({
    title: text(f.title, true),
    ...fields(f, 'claim layout rows'),
    panels: items(f.panels || [], (p) => {
      const refs = p.sources ?? []
      if (!Array.isArray(refs) || refs.some((key) => !known.has(key)))
        throw Error('Unknown source in ' + f.id + '/' + p.id)
      return { ...fields(p, 'view size check'), intent: text(p.intent, true), sources: [...new Set(refs)] }
    }),
  }))
  const core = data.core || (figures.length === 1 ? figures[0].id : '')
  if (core && !figures.some((f) => f.id === core)) throw Error('Unknown core figure')
  return { brief, sources, figures, core, story: text(data.story) }
}

export function savePlan(dir, input, base = input.revision ?? 0, author = 'agent') {
  return transaction(dir, () => {
    const prev = plan(dir)
    if (prev.revision !== base)
      throw Object.assign(Error('Plan changed. Read context again before saving.'), { conflict: true })
    if (
      !input ||
      typeof input !== 'object' ||
      Array.isArray(input) ||
      (input.brief !== undefined &&
        (!input.brief || typeof input.brief !== 'object' || Array.isArray(input.brief)))
    )
      throw Error('Expected a plan with structured fields')
    const change = input.brief || {}
    const switching = ('journal' in change && change.journal !== (prev.brief.journal || '')) ||
      ('conference' in change && change.conference !== (prev.brief.conference || ''))
    const stageChanged = 'publicationStage' in change && change.publicationStage !== prev.brief.publicationStage
    const reset = switching ? { journal: '', conference: '', publicationStage: '', figureType: '' }
      : stageChanged ? { figureType: '' } : {}
    const content = normalize({ ...prev, ...input, brief: { ...prev.brief, ...reset, ...change } })
    if (!prev.revision && !content.brief.question && !content.sources.length && !content.figures.length && !content.story)
      throw Error('Add a question, source, narrative or figure first')
    if (prev.revision && JSON.stringify(content) === JSON.stringify(normalize(prev))) return prev
    const revision = base + 1
    const outlined = content.figures.length > 0 && content.figures.every((f) => f.claim && f.panels.length)
    const meta = {
      revision,
      at: now(),
      author,
      reason: text(input.reason),
      figures: content.figures.length,
      outlined,
    }
    const snapshot = { ...content, revision, at: meta.at }
    const result = { ...snapshot, revisions: [...prev.revisions, meta] }
    write(local(dir, 'plans/' + revision + '.json'), snapshot)
    write(local(dir, 'planning.json'), result)
    return result
  })
}

export function collaboration(dir, mode) {
  if (!['default', 'auto', 'outline', 'drafts'].includes(mode)) throw Error('Invalid collaboration mode')
  update(dir, 'canvas.json', (c) => {
    c.collaboration = mode
  })
  return { ok: true }
}

export function comment(dir, { target, message }) {
  const note = { id: uid(), target: text(target, true), message: text(message, true), at: now() }
  update(dir, 'canvas.json', (c) => {
    note.revision = plan(dir).revision
    ;(c.feedback ??= []).push(note)
  })
  return { ok: true }
}

export function reply(dir, key, message) {
  return update(dir, 'canvas.json', (c) => {
    const note = c.feedback?.find((n) => n.id === key)
    if (!note || note.reply) throw Error('Unknown or resolved feedback')
    note.reply = text(message, true)
    note.resolvedAt = now()
  }).feedback.find((n) => n.id === key)
}

function record(dir, board, save) {
  transaction(dir, () => {
    const file = 'records/' + id(board) + '.json'
    const data = load(dir, file, { outputs: {} })
    save(data)
    write(local(dir, file), data)
  })
}
export function recordCheck(dir, b, report) {
  const { issues = [], unchecked = [], widthMm, heightMm, dpi } = report
  record(dir, b.id, (r) => {
    const version = report.version ?? b.version
    if (r.check?.version > version) return
    r.check = {
      at: now(),
      version,
      widthMm,
      heightMm,
      dpi,
      count: issues.length,
      issues: issues.slice(0, 100),
      unchecked,
    }
  })
}

export function recordOutput(dir, b, format, path, issues = [], sha256) {
  if (!b.version) return
  record(dir, b.id, (r) => {
    r.outputs[format] = {
      at: now(),
      version: b.version,
      file: basename(path),
      bytes: statSync(path).size,
      ...(sha256 && { sha256 }),
      issues: [...new Set(issues.map((i) => i.code))],
    }
  })
}

export function review(dir, key, version, input) {
  const data = { ...fields(input, 'science visual remaining caption'), at: now(), version }
  if (!data.science && !data.visual && !data.remaining && !data.caption) throw Error('Empty review')
  record(dir, key, (r) => {
    if (getBoard(dir, key).version !== version) throw Error('Review must match the current board version')
    r.review = data
  })
  return data
}

export function progress(dir, list) {
  const current = plan(dir)
  const records = {}
  const gaps = []
  if (!current.brief.question) gaps.push({ code: 'question' })
  if (!current.figures.length) gaps.push({ code: 'outline' })
  if (current.figures.length > 1 && !current.story) gaps.push({ code: 'story' })
  if (current.figures.length > 1 && !current.core) gaps.push({ code: 'core' })
  for (const f of current.figures) {
    if (!f.claim || !f.panels.length) gaps.push({ code: 'figure', figure: f.id })
    for (const p of f.panels) {
      for (const field of ['sources', 'view', 'check']) {
        if (!p[field].length) gaps.push({ code: field, figure: f.id, panel: p.id })
      }
    }
  }
  for (const b of list) {
    const info = load(dir, 'records/' + id(b.id) + '.json', { outputs: {} })
    for (const [format, out] of Object.entries(info.outputs)) {
      out.available =
        out.file === b.id + '.' + format &&
        /^[a-z]+$/.test(format) &&
        existsSync(local(dirname(dir), 'figures/' + out.file))
      out.stale = out.version !== b.version
    }
    for (const item of [info.check, info.review]) if (item) item.stale = item.version !== b.version
    records[b.id] = info
  }
  const p = project(dir)
  const firstPlan = current.revisions.find((r) => r.outlined)
  let timing = 'missing'
  if (firstPlan) {
    timing = list.length ? 'before' : 'planned'
    if (list.some((b) => b.startPlan == null)) timing = 'unknown'
    if (list.some((b) => b.startPlan != null && b.startPlan < firstPlan.revision)) timing = 'after'
  }
  const mains = list.filter((b) => !b.proposal)
  const pending = current.figures.filter((f) => !mains.some((b) => b.figureId === f.id)).map((f) => f.id)
  const delivered =
    !pending.length &&
    mains.length &&
    mains.every((b) =>
      Object.values(records[b.id].outputs).some((o) => !o.stale && o.available && !o.file.endsWith('.zip')),
    )
  const checked = mains.some((b) => records[b.id].check && !records[b.id].check.stale)
  let stage = current.figures.length ? 'outline' : 'brief'
  if (list.length) stage = mains.length ? 'canvas' : 'drafts'
  if (checked) stage = 'quality'
  if (delivered) stage = 'delivery'
  if (p.round && ['review', 'proposing'].includes(p.stage) && list.some((b) => b.proposal === p.round))
    stage = 'drafts'
  return { plan: current, records, gaps, pending, timing, stage }
}
