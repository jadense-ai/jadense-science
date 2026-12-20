import { createHash, randomUUID } from 'node:crypto'
import {
  existsSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  realpathSync,
  renameSync,
  unlinkSync,
  statSync,
  writeFileSync,
} from 'node:fs'
import { basename, dirname, extname, isAbsolute, relative, resolve, sep } from 'node:path'
import { fileURLToPath } from 'node:url'
import { publication } from './profiles.js'
export { journal } from './profiles.js'

export const root = fileURLToPath(new URL('../', import.meta.url))
export const hash = (data) => createHash('sha256').update(data).digest('hex')
export const uid = () => randomUUID().slice(0, 12)
export const json = (file) => JSON.parse(readFileSync(file, 'utf8').replace(/^\uFEFF/, ''))
export const id = (key) => {
  if (typeof key !== 'string' || !/^[a-zA-Z0-9][\w-]{0,127}$/.test(key) || Object.hasOwn(Object.prototype, key))
    throw Error('Invalid ID ' + key)
  return key
}
export function local(dir, name) {
  if (
    !name ||
    typeof name !== 'string' ||
    /[\\:\0]/.test(name) ||
    name.split('/').some((k) => ['.', '..', ''].includes(k))
  )
    throw Error('Invalid relative path')
  const file = resolve(dir, name)
  let parent = file
  while (!existsSync(parent)) parent = dirname(parent)
  const rel = relative(realpathSync(dir), realpathSync(parent))
  if (isAbsolute(rel) || rel === '..' || rel.startsWith('..' + sep)) throw Error('Outside project')
  return file
}
export function atomic(file, bytes) {
  mkdirSync(dirname(file), { recursive: true })
  const tmp = file + '.' + uid() + '.tmp'
  writeFileSync(tmp, bytes, { flag: 'wx', flush: true })
  renameSync(tmp, file)
}
export const write = (file, obj) => atomic(file, JSON.stringify(obj, null, 2) + '\n')
export function init(cwd) {
  mkdirSync(cwd, { recursive: true })
  const dir = local(cwd, '.jds-figure')
  mkdirSync(dir, { recursive: true })
  for (const sub of ['assets', 'figures', 'history', 'proposals', 'cache', 'requests'])
    mkdirSync(local(dir, sub), { recursive: true })
  mkdirSync(local(cwd, 'figures'), { recursive: true })
  transaction(dir, () => {
    if (!existsSync(local(dir, 'project.json')))
      write(local(dir, 'project.json'), {
        schema: 1,
        id: uid(),
        title: basename(resolve(cwd)),
        stage: 'brief',
        assets: {},
      })
    if (!existsSync(local(dir, 'canvas.json')))
      write(local(dir, 'canvas.json'), { selection: null, requests: [] })
  })
  return dir
}

// On Windows fs.rmSync({force:true}) can silently leave a lock in a non-ASCII path.
function releaseLock(file) {
  try {
    unlinkSync(file)
  } catch (error) {
    if (error.code !== 'ENOENT') throw error
  }
}

// A single short synchronous commit. Long-running renders never hold the lock.
export function transaction(dir, fn) {
  const lock = local(dir, '.lock')
  for (let retry = 0; ; retry++) {
    try {
      writeFileSync(lock, String(process.pid), { flag: 'wx' })
      break
    } catch (e) {
      if (e.code !== 'EEXIST' || retry > 300) throw e
      try {
        const pid = Number(readFileSync(lock, 'utf8'))
        if (pid > 0) process.kill(pid, 0)
        else if (Date.now() - statSync(lock).mtimeMs > 1000) releaseLock(lock)
      } catch (err) {
        if (err.code === 'ESRCH') releaseLock(lock)
      }
      Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 10)
    }
  }
  try {
    return fn()
  } finally {
    releaseLock(lock)
  }
}
export const project = (dir) => json(local(dir, 'project.json'))
export const canvas = (dir) => json(local(dir, 'canvas.json'))
export function update(dir, file, fn) {
  return transaction(dir, () => {
    const path = local(dir, file),
      data = json(path)
    fn(data)
    write(path, data)
    return data
  })
}
export const mime = {
  png: 'image/png',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  webp: 'image/webp',
  svg: 'image/svg+xml',
  glb: 'model/gltf-binary',
  csv: 'text/csv',
  js: 'text/javascript',
  mjs: 'text/javascript',
}
export function asset(dir, bytes, filename, source = {}) {
  const key = hash(bytes)
  const extension = extname(filename).slice(1).toLowerCase()
  if (!/^[a-z0-9]{1,12}$/.test(extension)) throw Error('Missing asset extension')
  const path = 'assets/' + key + '.' + extension
  const info = update(dir, 'project.json', (p) => {
    if (!p.assets[key])
      p.assets[key] = {
        path,
        name: basename(filename),
        mime: mime[extension] || 'application/octet-stream',
        sources: [],
      }
    const entry = p.assets[key]
    if (!existsSync(local(dir, entry.path))) atomic(local(dir, entry.path), bytes)
    if (!entry.sources.some((s) => JSON.stringify(s) === JSON.stringify(source))) entry.sources.push(source)
  })
  return info.assets[key].path
}
export const fileList = (dir, sub) => readdirSync(local(dir, sub)).filter((n) => n.endsWith('.json'))
export const getBoard = (dir, key) => json(local(dir, 'figures/' + id(key) + '.json'))
export function boards(dir, errors = []) {
  return fileList(dir, 'figures').flatMap((n) => {
    try {
      return [validate(dir, getBoard(dir, n.slice(0, -5)))]
    } catch (e) {
      errors.push({ file: n, error: e.message })
      return []
    }
  })
}
export function history(dir, key) {
  return fileList(dir, 'history')
    .filter((n) => n.startsWith(id(key) + '.'))
    .map((file) => {
      const { title, version, reason, at, branch } = json(local(dir, 'history/' + file))
      return { file, title, version, reason, at, branch }
    })
    .sort((a, b) => b.version - a.version)
}
export function version(dir, key, v) {
  const file = String(v).endsWith('.json') ? v : id(key) + '.' + Number(v) + '.json'
  if (!file.startsWith(id(key) + '.') || !/^[\w.-]+\.json$/.test(file)) throw Error('Invalid revision')
  return json(local(dir, 'history/' + file))
}
export function validate(dir, b) {
  id(b.id)
  if (
    ![b.width, b.height, b.printWidthMm].every((n) => Number.isFinite(n) && n > 0 && n <= 100000) ||
    !Array.isArray(b.layers)
  )
    throw Error('Invalid artboard')
  publication(b)
  const ids = new Set()
  for (const l of b.layers) {
    if (
      !l.id ||
      typeof l.id !== 'string' ||
      /[<>\s"']/.test(l.id) ||
      ids.has(l.id) ||
      Object.hasOwn(Object.prototype, l.id) ||
      l.id === '__proto__'
    )
      throw Error('Invalid or duplicate layer ID ' + l.id)
    ids.add(l.id)
    for (const k of ['x', 'y', 'width', 'height', 'fontSize', 'strokeWidth'])
      if (l[k] != null && !Number.isFinite(l[k])) throw Error('Invalid ' + k)
  }
  for (const path of [
    b.source,
    b.data,
    ...(b.files || []),
    ...b.layers.flatMap((l) => [l.assetId, l.module, l.model, ...Object.values(l.textures || {})]),
  ].filter(Boolean)) {
    if (!path.startsWith('assets/')) throw Error('Use a project asset')
    local(dir, path)
  }
  return b
}
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b)
export function commit(dir, board, reason, base = board.version || 0) {
  return transaction(dir, () => {
    const file = local(dir, 'figures/' + id(board.id) + '.json')
    const old = existsSync(file) ? json(file) : null
    const current = old?.version || 0
    const next = validate(dir, { ...board, version: current + 1, at: new Date().toISOString(), reason })
    // Capture ordering inside the commit lock. Later plan edits cannot backdate this board.
    const planning = local(dir, 'planning.json')
    if (old) next.startPlan = old.startPlan
    else next.startPlan = existsSync(planning) ? json(planning).revision : 0
    delete next.branch
    if (reason !== 'undo') delete next.undoCursor
    if (current !== base) {
      const branch = board.id + '.' + current + '.' + uid() + '.json'
      write(local(dir, 'history/' + branch), { ...next, branch, base })
      throw Object.assign(Error('Version conflict. Saved ' + branch), { branch })
    }
    if (old) {
      const prev = local(dir, 'history/' + board.id + '.' + current + '.json')
      if (!existsSync(prev) || !same(json(prev), old))
        write(local(dir, 'history/' + board.id + '.' + current + '.direct-' + uid() + '.json'), {
          ...old,
          branch: 'direct',
        })
    }
    write(local(dir, 'history/' + board.id + '.' + next.version + '.json'), next)
    write(file, next)
    return next
  })
}
export function patch(dir, key, base, changes, manual = true) {
  if (!Number.isInteger(base) || base < 1) throw Error('Expected base version')
  for (let attempt = 0; attempt < 4; attempt++) {
    const head = getBoard(dir, key)
    const original = base === head.version ? head : version(dir, key, base)
    let conflict = false
    function apply(b, check) {
      const out = structuredClone(b)
      out.edits ??= {}
      for (const { id: layerId, set = {}, add, remove } of changes) {
        const prev = original.layers.find((l) => l.id === layerId)
        const layer = out.layers.find((l) => l.id === layerId)
        if (add) {
          if (original.layers.some((l) => l.id === add.id)) throw Error('Duplicate layer ID ' + add.id)
          if (layer || out.layers.some((l) => l.id === add.id)) {
            conflict = true
            continue
          }
          out.layers.push(add)
          ;(out.added ??= []).push(add.id)
        } else if (remove) {
          if (!prev) throw Error('Unknown layer ' + layerId)
          if (layer?.locked) throw Error('Locked layer ' + layerId)
          if (check && !same(prev, layer)) conflict = true
          out.layers = out.layers.filter((l) => l.id !== layerId)
          ;(out.removed ??= []).push(layerId)
        } else {
          if (!prev) throw Error('Unknown layer ' + layerId)
          if (!layer) {
            conflict = true
            continue
          }
          if (layer.locked && (set.locked !== false || Object.keys(set).length !== 1))
            throw Error('Locked layer ' + layerId)
          for (const [k, v] of Object.entries(set)) {
            if (['id', '__proto__', 'constructor', 'prototype'].includes(k)) throw Error('Reserved field')
            if (check && !same(prev[k], layer[k]) && !same(layer[k], v)) conflict = true
            layer[k] = v
          }
          out.edits[layerId] = { ...out.edits[layerId], ...set }
        }
      }
      return out
    }
    const result = apply(head, true)
    if (conflict) return commit(dir, apply(original, false), 'conflict', base)
    try {
      return commit(dir, result, manual ? 'edit' : 'agent', head.version)
    } catch (e) {
      if (!e.branch || attempt === 3) throw e
    }
  }
}
export function regenerate(board, fresh) {
  const layers = fresh.layers
    .filter((l) => !board.removed?.includes(l.id))
    .map((l) => {
      const prior = board.layers.find((n) => n.id === l.id)
      if (prior?.locked) return prior
      let cached = {}
      if (l.kind === 'scene' && prior?.kind === 'scene' && !l.assetId) {
        const { assetId, points, signature, naturalWidth, naturalHeight } = prior
        cached = { assetId, points, signature, naturalWidth, naturalHeight }
      }
      return { ...cached, ...l, ...board.edits?.[l.id] }
    })
  for (const l of board.layers)
    if ((board.added?.includes(l.id) || l.locked) && !layers.some((n) => n.id === l.id)) layers.push(l)
  return { ...board, ...fresh, id: board.id, version: board.version, layers }
}
