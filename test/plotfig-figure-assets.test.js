import assert from 'node:assert/strict'
import { access, mkdir, mkdtemp, readFile, readdir, rm, stat, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import test from 'node:test'
import { PlotfigService } from '../src/plotfig-service.js'
import { createSolidPng } from '../src/plotfig-pixels.js'
import { seedArchive } from './plotfig-archive-fixture.js'

async function fixture(t) {
  const home = await mkdtemp(join(tmpdir(), 'jds-archive-'))
  t.after(() => rm(home, { recursive: true, force: true, maxRetries: 3 }))
  const service = new PlotfigService({ ctx: {}, dshHome: home, dataRoot: join(home, 'settings') })
  const session = { id: 'view', cwd: home }
  const run = input => service.handle(input, session)
  return { home, service, session, run }
}

test('view and download old image and vector versions without initializing, migrating or modifying either archive', async t => {
  const { home, service, run } = await fixture(t)
  assert.deepEqual((await run({ action: 'listRecords' })).records, [])
  assert.deepEqual(await readdir(home), [])
  const { file, content } = await seedArchive(home)
  const base = join(home, 'jadense', 'plotfig')
  const canvasId = 'session-view'
  const legacy = join(base, 'canvases', canvasId)
  const png = createSolidPng(32, 32, 10, 120, 30, 255)
  const assetId = 'aa1122334455'
  const assets = { [assetId]: { filename: 'old.png', mime: 'image/png' } }
  await mkdir(join(legacy, 'assets'), { recursive: true })
  await writeFile(join(legacy, 'assets/old.png'), png)
  const v1 = JSON.stringify({ assets, items: [{ id: 'bitmap', kind: 'image', assetId, width: 32, height: 32 }] })
  await writeFile(join(legacy, 'canvas.json'), v1)
  const original = await stat(file)
  const records = (await run({ action: 'listRecords' })).records
  assert.equal(records.length, 2)
  const rec = records.find(r => r.figureId === 'old-scan')
  assert.equal(rec.versions.length, 2)
  assert.equal(rec.item.id, 'old-scan-b')
  const request = { figureId: rec.figureId, itemId: 'old-scan' }
  const first = await run({ action: 'getRecordVersion', ...request })
  assert.equal(first.layers[1].text, 'Draft')
  const pdf = { action: 'printFigure', ...request }
  const printed = await run(pdf)
  assert.match(Buffer.from(printed.base64Data, 'base64').toString('latin1'), /\/ToUnicode/)
  const old = { canvasId, itemId: 'bitmap' }
  const saved = await run({ action: 'getRecordVersion', ...old })
  assert.equal(saved.assetId, assetId)
  assert.deepEqual((await service.store.readAssetBytes(canvasId, assetId)).bytes, png)
  const raster = await run({ action: 'printFigure', ...old })
  assert.equal(Buffer.from(raster.base64Data, 'base64').toString('ascii', 0, 5), '%PDF-')
  await assert.rejects(run({ ...pdf, sessionId: 'another' }))
  await assert.rejects(service.handle(pdf, null, undefined, { session: {} }))
  await assert.rejects(run({ action: 'getRecordVersion', figureId: '../outside', itemId: 'old-scan' }))
  await assert.rejects(service.store.readAssetBytes(canvasId, '../outside'))
  assert.deepEqual(await readdir(base), ['assets', 'canvases', 'figures'])
  assert.equal((await stat(file)).mtimeMs, original.mtimeMs)
  assert.equal(await readFile(file, 'utf8'), content)
  assert.equal(await readFile(join(legacy, 'canvas.json'), 'utf8'), v1)
  await assert.rejects(access(join(home, '.jds-figure')))
})

test('retired editor actions cannot mutate, duplicate, migrate or delete an old illustration', async t => {
  const { home, service, session, run } = await fixture(t)
  const { file, content } = await seedArchive(home)
  for (const action of [
    'updateRecord', 'deleteRecord', 'duplicateRecord', 'attachFigure', 'detachFigure',
    'createCanvas', 'deleteCanvas', 'saveCanvas', 'getCanvas', 'setActiveFigure', 'saveFigure',
    'prepareEditingSource', 'uploadAsset', 'addTemplate', 'pixelEdit', 'saveToWorkspace',
    'import_svg', 'import_asset', 'compose_artboard', 'update_layers', 'generate', 'openStudio',
  ]) {
    const input = { action, sessionId: session.id, figureId: 'old-scan', itemId: 'old-scan-b', title: 'Changed' }
    await assert.rejects(run(input), /仅支持查看和下载/)
    await assert.rejects(service.handle(input, session, undefined, { session }), /只能生成工作区图片素材/)
  }
  assert.equal(service.studios.size, 0)
  assert.equal(await readFile(file, 'utf8'), content)
  assert.deepEqual(await readdir(home), ['jadense'])
})
