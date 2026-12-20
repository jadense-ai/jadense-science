import test from 'node:test'
import assert from 'node:assert/strict'
import { access, mkdtemp, readFile, rm, symlink, utimes, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { PlotfigService } from '../src/plotfig-service.js'
import { commit, init } from '../skills/jds-figure/engine/storage.js'
import { addBoard } from '../skills/jds-figure/engine/workflow.js'
import { publish } from '../skills/jds-figure/engine/render.js'
import { resultFigureUrl } from '../src/plotfig-link.js'

async function workspace(t) {
  const cwd = await mkdtemp(join(tmpdir(), 'jds-adapter-'))
  t.after(() => rm(cwd, { recursive: true, force: true, maxRetries: 3 }))
  return cwd
}
test('opening a project reuses one server and rejects legacy entry points before initializing', async t => {
  const cwd = await workspace(t)
  const session = { id: 'science', cwd }
  const service = new PlotfigService({ ctx: {}, dshHome: join(cwd, 'home'), dataRoot: join(cwd, 'data') })
  t.after(async () => {
    for (const server of service.studios.values()) (await server).close()
  })
  const args = { action: 'openStudio', sessionId: session.id }
  for (const ref of [{ figureId: 'old' }, { itemId: 'old' }, { canvasId: 'old' }, { legacy: true }]) {
    await assert.rejects(service.handle({ ...args, ...ref }, session), /仅支持查看和下载/)
  }
  await assert.rejects(service.handle(args, session, undefined, { session, callId: 'agent' }))
  await assert.rejects(access(join(cwd, '.jds-figure')))
  const [first, second] = await Promise.all([service.handle(args, session), service.handle(args, session)])
  assert.equal(first.url, second.url)
  assert.deepEqual((await (await fetch(first.url + 'state')).json()).boards, [])
})

test('native SVG links reopen the latest project board and reject changed files or a different workspace', async t => {
  const cwd = await workspace(t)
  const session = { id: 'project', cwd }
  const cleanups = []
  const ctx = { effect: fn => cleanups.push(fn()) }
  const service = new PlotfigService({ ctx, dshHome: join(cwd, 'dsh'), dataRoot: join(cwd, 'data') })
  service.installPromptHooks()
  const dispose = () => { for (const fn of cleanups.splice(0)) fn?.() }
  t.after(dispose)
  const call = (action, params = {}) => service.handle({ action, sessionId: session.id, ...params }, session)
  assert.equal(await call('listStudioBoards'), null)
  await assert.rejects(access(join(cwd, '.jds-figure')))
  const dir = init(cwd)
  const board = addBoard(dir, { id: 'setup', title: 'Setup', layers: [
    { id: 'label', kind: 'text', text: 'Setup', fontSize: 16, x: 40, y: 30 },
  ] })
  const exported = await publish(dir, board, { format: 'svg' })
  assert.ok(exported.path, JSON.stringify(exported.issues))
  commit(dir, { ...board, title: 'Updated setup' }, 'edit')
  addBoard(dir, { id: 'other', title: 'Other', layers: [] })
  const list = await call('listStudioBoards')
  assert.equal(list.boards.length, 2)
  assert.ok(list.boards.every(b => !b.layers))
  assert.equal(service.studios.size, 0)
  const input = { filePath: 'figures/setup.svg', messageId: 'result' }
  const native = await call('syncWorkspaceSvg', input)
  assert.equal(resultFigureUrl(native), 'dsh-resource://jadense-studio/' + list.workspaceKey + '/setup')
  assert.equal(native.itemRevision, 2)
  assert.equal((await call('listRecords')).records.length, 0)
  const target = { boardId: native.studioBoard, workspaceKey: native.workspaceKey }
  const other = await workspace(t)
  await assert.rejects(service.handle({ action: 'openStudio', sessionId: session.id, ...target }, { ...session, cwd: other }), /原工作区/)
  await assert.rejects(access(join(other, '.jds-figure')))
  await assert.rejects(call('openStudio', { ...target, boardId: '../outside' }), /Invalid ID/)
  const opened = await call('openStudio', target)
  assert.equal(opened.selection.board, board.id)
  const state = await (await fetch(opened.url + 'state')).json()
  assert.equal(state.boards.find(b => b.id === board.id).title, 'Updated setup')
  const prompt = await service.buildPromptBlocks(session)
  assert.ok(prompt.context.includes(cwd.replaceAll('\\', '/')))
  assert.equal((prompt.policy.match(/scripts\/jds-figure\.mjs/g) || []).length, 1)
  const svg = await readFile(exported.path, 'utf8')
  assert.match(svg, /Setup/)
  await writeFile(exported.path, svg.replace('Setup', 'Other'))
  await utimes(exported.path, 1, 1)
  assert.equal(await call('syncWorkspaceSvg', { ...input, lookupOnly: true }), null)
  dispose()
  assert.equal(service.studios.size, 0)
  await assert.rejects(fetch(opened.url + 'state', { signal: AbortSignal.timeout(2000) }))
})

test('project access refuses a linked directory outside the session root', async t => {
  const cwd = await workspace(t)
  const outside = await workspace(t)
  await symlink(outside, join(cwd, '.jds-figure'), process.platform === 'win32' ? 'junction' : 'dir')
  const service = new PlotfigService({ ctx: {}, dshHome: join(cwd, 'dsh'), dataRoot: join(cwd, 'data') })
  for (const action of ['openStudio', 'listStudioBoards']) {
    await assert.rejects(service.handle({ action, sessionId: 'test' }, { id: 'test', cwd }), /Outside project/)
  }
  await assert.rejects(access(join(outside, 'project.json')))
})
