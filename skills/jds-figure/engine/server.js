import { createServer } from 'node:http'
import { randomBytes } from 'node:crypto'
import { watch, readFileSync, statSync } from 'node:fs'
import { join, basename } from 'node:path'
import {
  asset,
  boards,
  canvas,
  commit,
  getBoard,
  history,
  id,
  json,
  local,
  patch,
  project,
  root,
  uid,
  update,
  version,
} from './storage.js'
import { addBoard, applyTarget, changeImage, check, choose, makeTemplate, restore, stage, summary, undo } from './workflow.js'
import { journals, conferences, publication } from './profiles.js'
import { layout, publish } from './render.js'
import { compose } from './compose.js'
import { renderScenes } from './browser.js'
import { collaboration, comment, inventory, plan, progress, savePlan } from './planning.js'

async function mutate(dir, action, a) {
  const key = a.board
  if (action === 'plan') return { saved: savePlan(dir, a.content, a.revision, 'user').revision }
  if (action === 'collaboration') return collaboration(dir, a.mode)
  if (action === 'comment') return comment(dir, a)
  if (action === 'selection' || action === 'request') {
    const b = getBoard(dir, key)
    update(dir, 'canvas.json', (c) => {
      c.selection = { board: key, layers: a.layers || [] }
      if (action === 'request')
        c.requests.push({
          ...c.selection,
          id: uid(),
          action: a.intent,
          version: b.version,
          at: new Date().toISOString(),
        })
    })
    return { ok: true }
  }
  if (action === 'template') {
    const b = applyTarget(makeTemplate(dir, a.key, a.language), a, plan(dir).brief)
    return summary(addBoard(dir, (await renderScenes(dir, b)).board, 'template'))
  }
  if (action === 'blank') {
    const blank = { id: 'board-' + uid(), title: a.title || 'Figure', layers: [] }
    return summary(addBoard(dir, applyTarget(blank, a, plan(dir).brief)))
  }
  if (action === 'upload') {
    const bytes = Buffer.from(a.data, 'base64')
    if (!/\.(png|jpe?g|webp|svg|glb)$/i.test(a.name)) throw Error('Unsupported file')
    return { assetId: asset(dir, bytes, a.name, { type: 'upload' }) }
  }
  if (action === 'choose') return summary(choose(dir, key, a))
  if (action === 'patch') return summary(patch(dir, key, a.version, a.changes))
  if (action === 'undo') return summary(undo(dir, key, a.version))
  if (action === 'restore' || action === 'derive')
    return summary(restore(dir, key, a.file, action === 'derive', a.version))
  const b = getBoard(dir, key)
  if (b.version !== a.version) throw Error('Please refresh before editing')
  if (action === 'link') {
    const figureId = a.figureId ? id(a.figureId) : undefined
    if (figureId && !plan(dir).figures.some((f) => f.id === figureId)) throw Error('Unknown figure in plan')
    return summary(commit(dir, { ...b, figureId }, 'link figure to plan'))
  }
  if (action === 'unmatte' || action === 'split' || action === 'extract')
    return summary(await changeImage(dir, b, a.layer, action))
  if (action === 'layout') return summary(commit(dir, layout(b, a), 'layout'))
  if (action === 'orbit') {
    if (!Number.isFinite(a.azimuth) || !Number.isFinite(a.elevation)) throw Error('Invalid camera coordinates')
    const layer = b.layers.find((l) => l.kind === 'scene' && l.id === a.layer)
    if (!layer || layer.locked) throw Error('Select an unlocked scene')
    const controls = { azimuth: a.azimuth, elevation: Math.max(-89, Math.min(89, a.elevation)) }
    Object.assign(layer, controls)
    b.edits ??= {}
    b.edits[layer.id] = { ...b.edits[layer.id], ...controls }
    const { board, warnings } = await renderScenes(dir, b)
    return { ...summary(commit(dir, board, 'orbit')), issues: warnings }
  }
  if (action === 'render') {
    const { board, warnings } = await renderScenes(dir, b, true)
    return { ...summary(commit(dir, board, 'render')), issues: warnings }
  }
  if (action === 'check') return check(dir, b, a.fix)
  if (action === 'export') {
    const result = await publish(dir, b, {
      format: a.format,
      dpi: a.dpi,
      gray: a.gray,
      transparent: a.transparent,
    })
    if (result.path) stage(dir, 'delivered')
    return { ...result, file: result.path && basename(result.path) }
  }
  throw Error('Unknown action')
}

export async function serve(dir, { port = 0 } = {}) {
  // The picker needs choices and the primary source, not every rule on each refresh.
  const describe = (entry) => {
    const key = entry.series ? { conference: entry.id } : { journal: entry.id }
    const profile = publication(key)
    const types = {}
    for (const stage of profile.stages || ['default']) {
      const active = stage === 'default' ? profile : publication({ ...key, publicationStage: stage })
      const byType = active.resolution.byType || active.resolution.greaterThan
      if (byType) types[stage] = Object.keys(byType)
    }
    return { ...entry, stages: profile.stages, types, url: profile.sources[0].url }
  }
  const catalog = { journals: journals.map(describe), conferences: conferences.map(describe) }
  const prefix = '/' + randomBytes(24).toString('hex') + '/'
  const clients = new Set()
  const server = createServer(async (req, res) => {
    const reply = (data) => {
      res.setHeader('Content-Type', 'application/json')
      res.end(JSON.stringify(data))
    }
    try {
      const host = '127.0.0.1:' + server.address().port
      res.setHeader('Cache-Control', 'no-store')
      res.setHeader('X-Content-Type-Options', 'nosniff')
      res.setHeader('Referrer-Policy', 'no-referrer')
      res.setHeader(
        'Content-Security-Policy',
        "default-src 'self'; style-src 'self' 'unsafe-inline'; img-src data: blob: 'self'; object-src 'none'; base-uri 'none'",
      )
      if (
        req.headers.host !== host ||
        !req.url.startsWith(prefix) ||
        (req.headers.origin && req.headers.origin !== 'http://' + host)
      ) {
        res.writeHead(403)
        res.end()
        return
      }
      const url = new URL(req.url, 'http://' + host),
        route = url.pathname.slice(prefix.length),
        q = url.searchParams
      if (req.method === 'POST') {
        if (req.headers['content-type'] !== 'application/json') throw Error('Expected JSON')
        const chunks = []
        let size = 0
        for await (const chunk of req) {
          if ((size += chunk.length) > 68000000) throw Error('Request too large')
          chunks.push(chunk)
        }
        reply(await mutate(dir, route, JSON.parse(Buffer.concat(chunks))))
        return
      }
      if (route === 'events') {
        res.writeHead(200, { 'Content-Type': 'text/event-stream', Connection: 'keep-alive' })
        res.write('retry: 1200\n\n')
        clients.add(res)
        res.on('close', () => clients.delete(res))
        return
      }
      if (route === 'state') {
        const errors = [],
          list = boards(dir, errors)
        return reply({
          project: project(dir),
          workflow: progress(dir, list),
          inventory: inventory(dir, true),
          canvas: canvas(dir),
          errors,
          boards: list.map((b) => ({
            ...b,
            mtime: statSync(local(dir, 'figures/' + b.id + '.json')).mtimeMs,
            history: history(dir, b.id),
          })),
          ...catalog,
          templates: json(join(root, 'templates/index.json')),
        })
      }
      if (route === 'journal' || route === 'conference')
        return reply(publication({ [route]: id(q.get('id')), publicationStage: q.get('stage'), figureType: q.get('type') }))
      if (route === 'plan') return reply(plan(dir, Number(q.get('revision'))))
      const send = (type, bytes) => {
        res.setHeader('Content-Type', type)
        res.end(bytes)
      }
      if (route === 'art') {
        const key = q.get('id'),
          file = q.get('file')
        const b = file ? version(dir, key, file) : getBoard(dir, key)
        return send('image/svg+xml', compose(dir, b))
      }
      if (route === 'download') {
        const name = q.get('name')
        if (!/^[\w-]+\.(svg|png|pdf|tiff|glb|zip)$/.test(name)) throw Error('Invalid download')
        res.setHeader('Content-Disposition', 'attachment; filename="' + name + '"')
        return send('application/octet-stream', readFileSync(local(join(dir, '..'), 'figures/' + name)))
      }
      if (route === 'asset') {
        const path = q.get('path')
        if (!/^assets\/[a-f0-9]{64}\.(png|webp|jpeg|jpg)$/.test(path)) throw Error('Invalid preview')
        return send('image/' + path.split('.').pop().replace('jpg', 'jpeg'), readFileSync(local(dir, path)))
      }
      if (route === 'thumb')
        return send('image/png', readFileSync(local(root, 'templates/' + id(q.get('id')) + '/preview.png')))
      if (route === 'gallery') return send('text/html;charset=utf-8', readFileSync(join(root, 'studio/gallery.html')))
      if (route === 'gallery.js' || route === 'gallery.css')
        return send(route.endsWith('js') ? 'text/javascript' : 'text/css', readFileSync(join(root, 'studio', route)))
      if (route === 'gallery/index.json' || /^gallery\/[a-z0-9-]+\/[a-z0-9-]+\.webp$/.test(route))
        return send(route.endsWith('json') ? 'application/json' : 'image/webp', readFileSync(local(root, 'assets/' + route)))
      if (!route) return send('text/html;charset=utf-8', readFileSync(join(root, 'studio/index.html')))
      if (route === 'jadense-logo.svg') return send('image/svg+xml', readFileSync(join(root, 'studio', route)))
      if (route === 'app.js') return send('text/javascript', readFileSync(join(root, 'dist/studio.js')))
      if (route === 'style.css') return send('text/css', readFileSync(join(root, 'studio/style.css')))
      if (route === 'workspace.css') return send('text/css', readFileSync(join(root, 'studio/workspace.css')))
      res.writeHead(404)
      res.end()
    } catch (e) {
      res.statusCode = e.branch || e.conflict ? 409 : 400
      reply({ error: e.message, branch: e.branch })
    }
  })
  await new Promise((done, fail) => server.once('error', fail).listen(Number(port), '127.0.0.1', done))
  let timer
  const notify = (_, filename) => {
    if (!filename || !/\.(json|mjs|csv|svg|png|glb)$/.test(filename)) return
    clearTimeout(timer)
    timer = setTimeout(() => {
      for (const client of clients) client.write('data: update\n\n')
    }, 80)
  }
  const watcher = watch(dir, { recursive: true }, notify)
  // On Linux the recursive watcher can lose track of a file after an atomic rename.
  // Watch the directory itself for repeated replacements of canvas.json and other project state.
  const rootWatcher = process.platform === 'linux' ? watch(dir, notify) : null
  const close = () => {
    watcher.close()
    rootWatcher?.close()
    clearTimeout(timer)
    for (const res of clients) res.end()
    server.close()
  }
  return { url: 'http://127.0.0.1:' + server.address().port + prefix, close }
}
