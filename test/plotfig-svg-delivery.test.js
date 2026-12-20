import assert from 'node:assert/strict'
import { mkdtemp, mkdir, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import test from 'node:test'
import { PlotfigService } from '../src/plotfig-service.js'
import { createHash } from 'node:crypto'
import { seedArchive } from './plotfig-archive-fixture.js'
import { sessionWorkspace } from '../src/plotfig-workspace-asset.js'
import { resultFigureUrl } from '../src/plotfig-link.js'

async function setup(t) {
  const dir = await mkdtemp(join(tmpdir(), 'jds-svg-delivery-'))
  t.after(() => rm(dir, { recursive: true, force: true }))
  const cwd = join(dir, 'paper')
  await mkdir(cwd)
  const session = { id: 'paper', cwd }
  const open = () => new PlotfigService({ ctx: {}, dshHome: join(dir, 'home'), dataRoot: join(dir, 'settings') })
  const service = open()
  const filePath = '结果.svg'
  const sync = (options = {}, host = service) => host.handle({ action: 'syncWorkspaceSvg', sessionId: session.id, filePath, ...options }, session)
  const draw = color => writeFile(join(cwd, filePath), '<svg xmlns="http://www.w3.org/2000/svg" width="200" height="100">' +
    '<g id="panel"><rect width="50" height="20" fill="' + color + '"/><text y="40">Sample</text></g></svg>')
  return { dir, cwd, session, open, service, filePath, sync, draw }
}

test('an unrelated SVG stays a file on initial delivery and chat replay', async t => {
  const { cwd, service, sync, draw } = await setup(t)
  await draw('red')
  assert.equal(await sync({ messageId: 'first' }), null)
  assert.equal(await sync({ messageId: 'first', lookupOnly: true }), null)
  assert.equal(await sync({ filePath: undefined, previewPath: 'preview.png' }), null)
  assert.equal((await service.handle({ action: 'listRecords' })).records.length, 0)
  await assert.rejects(sync({ sessionId: 'other' }))
  await assert.rejects(sync({ filePath: join(cwd, '../outside.svg') }), /超出/)
})

test('historical chat bindings still open an archived figure after a source file changes', async t => {
  const { dir, session, filePath, sync, draw, open } = await setup(t)
  const home = join(dir, 'home')
  const { file, content } = await seedArchive(home)
  const ws = await sessionWorkspace({}, session)
  const messageId = 'saved'
  const key = createHash('sha256').update(JSON.stringify([ws.key, filePath, messageId])).digest('hex')
  const folder = join(home, 'jadense/plotfig/canvases/session-paper')
  await mkdir(folder, { recursive: true })
  const manifest = JSON.stringify({ figureRefs: [{ figureId: 'old-scan' }], svgFigureLinks: { [key]: 'old-scan' } })
  await writeFile(join(folder, 'canvas.json'), manifest)
  await draw('blue')
  const saved = await sync({ messageId }, open())
  assert.equal(resultFigureUrl(saved), 'dsh-resource://jadense-figure/old-scan')
  assert.equal(await sync({ messageId: 'other' }), null)
  assert.equal(await readFile(file, 'utf8'), content)
  assert.equal(await readFile(join(folder, 'canvas.json'), 'utf8'), manifest)
})
