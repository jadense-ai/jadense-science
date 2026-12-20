import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, readFileSync, cpSync, existsSync, writeFileSync, rmSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { execFileSync } from 'node:child_process'
import {
  asset,
  init,
  json,
  local,
  root,
  patch,
  getBoard,
  version,
  history,
  commit,
  canvas,
  project,
  hash,
  journal,
} from '../engine/storage.js'
import {
  addBoard,
  choose,
  restore,
  propose,
  redraw,
  makeTemplate,
  importFile,
  check,
  changeImage,
} from '../engine/workflow.js'
import { layout, publish, pack, structural, raster } from '../engine/render.js'
import { compose } from '../engine/compose.js'
import { renderScenes } from '../engine/browser.js'
import { PNG, unzipSync } from '../dist/tools.js'
import { generate } from '../providers/index.js'
import { planExample } from '../scripts/example.mjs'
import { plan } from '../engine/planning.js'
const workspace = (t) => {
  const cwd = mkdtempSync(join(tmpdir(), 'jds figure-'))
  t.after(() => rmSync(cwd, { recursive: true, force: true, maxRetries: 4 }))
  return cwd
}
const basic = (dir, key = 'test') =>
  addBoard(dir, {
    id: key,
    title: 'Test',
    layers: [
      { id: 'a', kind: 'text', x: 30, y: 60, text: 'A' },
      { id: 'b', kind: 'text', x: 320, y: 60, text: 'B' },
    ],
  })

test('CLI cross-session CSV drafts, human edits, regeneration, history and portable project', async (t) => {
  const cwd = workspace(t)
  const file = join(cwd, 'source.csv')
  writeFileSync(file, 't (s),d (m)\n0,0\n1,2\n2,3\n')
  const cli = (...args) =>
    JSON.parse(
      execFileSync(process.execPath, [join(root, 'scripts/jds-figure.mjs'), ...args, '--json'], {
        cwd,
        encoding: 'utf8',
      }),
    )
  assert.equal(cli('context').initialized, false)
  const drafts = cli('propose', '--brief', 'Front migration', '--data', file, '--journal', 'nature')
  assert.equal(drafts.length, 3)
  assert.equal(new Set(drafts.map((d) => hash(readFileSync(d.path)))).size, 3)
  const { id } = cli('choose', '--id', drafts[0].id, '--auto', '--reason', 'Time dependence')
  const dir = init(cwd)
  const before = getBoard(dir, id)
  patch(dir, id, 1, [{ id: 'x-label', set: { x: 201 } }])
  writeFileSync(join(cwd, 'edits.json'), JSON.stringify([{ id: 'x-label', set: { text: 'Time (s)' } }]))
  cli('edit', '--id', id, '--version', '2', '--file', 'edits.json', '--ai')
  writeFileSync(file, 't (s),d (m)\n0,0\n1,1\n2,3\n')
  cli('redraw', '--id', id, '--data', file)
  const current = getBoard(dir, id)
  assert.equal(current.layers.find((l) => l.id === 'x-label').x, 201)
  assert.equal(current.layers.find((l) => l.id === 'x-label').text, 'Time (s)')
  const delivery = cli('export', '--id', id, '--format', 'zip,svg')
  const archive = unzipSync(readFileSync(delivery.find((r) => r.path.endsWith('.zip')).path))
  assert.equal(JSON.parse(Buffer.from(archive['.jds-figure/project.json'])).stage, 'delivered')
  assert.notDeepEqual(
    current.layers.find((l) => l.id === 'curve'),
    before.layers.find((l) => l.id === 'curve'),
  )
  assert.equal(current.choice.board, drafts[0].id)
  assert.ok(existsSync(local(dir, current.source)))
  const zip = unzipSync(pack(dir))
  assert.ok(zip['.jds-figure/' + before.data])
  assert.ok(!Object.keys(zip).some((k) => k.includes('cache/')))
  const other = workspace(t)
  cpSync(dir, join(other, '.jds-figure'), { recursive: true })
  const copied = init(other)
  assert.equal(compose(copied, getBoard(copied, id)), compose(dir, current))
  const restored = restore(copied, id, 1)
  assert.deepEqual(restored.layers, before.layers)
  assert.equal(getBoard(dir, id).version, 4)
})
test('Windows Unicode project paths release normal and abandoned locks', (t) => {
  const cwd = join(workspace(t), '材料科学 图件')
  const dir = init(cwd)
  const lock = local(dir, '.lock')
  assert.equal(existsSync(lock), false)
  writeFileSync(lock, '2147483646')
  const b = basic(init(cwd))
  patch(dir, b.id, b.version, [{ id: 'a', set: { text: '浸润前沿' } }])
  assert.equal(getBoard(init(cwd), b.id).layers[0].text, '浸润前沿')
  assert.equal(existsSync(lock), false)
})

test('field merge, conflict branch, unaffected board, abandoned lock and asset deduplication', (t) => {
  const dir = init(workspace(t))
  basic(dir)
  basic(dir, 'other')
  writeFileSync(local(dir, '.lock'), '2147483646')
  patch(dir, 'test', 1, [{ id: 'a', set: { x: 50 } }])
  const b = patch(dir, 'test', 1, [{ id: 'a', set: { text: 'C' } }])
  assert.equal(b.layers[0].x, 50)
  assert.equal(b.layers[0].text, 'C')
  assert.throws(() => patch(dir, 'test', 1, [{ id: 'a', set: { x: 51 } }]), /conflict/)
  const branch = history(dir, 'test').find((h) => h.branch)
  assert.equal(version(dir, 'test', branch.file).layers[0].x, 51)
  assert.equal(version(dir, 'test', 1).layers[0].x, 30)
  assert.equal(restore(dir, 'test', branch.file, true).layers[0].x, 51)
  assert.equal(patch(dir, 'other', 1, [{ id: 'b', set: { text: 'D' } }]).version, 2)
  assert.equal(asset(dir, Buffer.from('123'), 'abc.csv'), asset(dir, Buffer.from('123'), 'new.csv'))
  assert.equal(Object.keys(project(dir).assets).length, 1)
  assert.throws(() => local(dir, '../secret'))
  const locked = patch(dir, 'test', b.version, [{ id: 'a', set: { locked: true } }])
  assert.throws(() => patch(dir, 'test', locked.version, [{ id: 'a', remove: true }]), /Locked/)
  assert.throws(
    () => patch(dir, 'test', locked.version, [{ id: 'a', set: { locked: false, text: 'overwrite' } }]),
    /Locked/,
  )
})
test('old projects are read-only and static SVG imports preserve gradients, clipping and editability', async (t) => {
  const cwd = workspace(t),
    dir = init(cwd)
  const before = basic(dir)
  const file = join(cwd, 'old.plotfig.json')
  writeFileSync(file, JSON.stringify({ item: before }))
  await assert.rejects(importFile(dir, file), /read-only/)
  assert.deepEqual(JSON.parse(readFileSync(file)).item, before)
  const svg = join(cwd, 'old.svg')
  writeFileSync(
    svg,
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 100"><defs><linearGradient id="g"><stop stop-color="blue"/></linearGradient><clipPath id="c"><rect width="120" height="90"/></clipPath></defs><path id="body" fill="url(#g)" clip-path="url(#c)" d="M0 0H40V50Z"/><text id="label" x="20" y="40">abc</text></svg>',
  )
  const out = compose(dir, await importFile(dir, svg))
  assert.match(out, /linearGradient/)
  assert.match(out, /clipPath/)
  assert.match(out, /<text id="label"/)
  writeFileSync(svg, '<svg viewBox="0 0 1 1"><script>alert(1)</script></svg>')
  await assert.rejects(() => importFile(dir, svg))
})
test('Journal profiles, unresolved fields and print relayout', (t) => {
  const dir = init(workspace(t)),
    b = basic(dir)
  const profiles = json(join(root, 'journals/index.json'))
  assert.equal(profiles.length, 120)
  for (const p of profiles) {
    const j = journal(p.id)
    assert.doesNotThrow(() => structural(dir, layout(b, p.id), 'pdf', 300))
    assert.ok(j.sources.length && j.rules.every((r) => r.sources.every((i) => j.sources[i]?.url)))
  }
  assert.equal(journal('science').columnWidthsMm.single, null)
  assert.equal(journal('cell').typography.fontPt.min, null)
  assert.equal(journal('lancet').maxHeightMm, null)
  const a = layout(b, 'nature', 'single'),
    z = layout(b, 'plos-one', 'double')
  assert.equal(a.printWidthMm, 89)
  assert.equal(layout(a, '').journal, undefined)
  assert.equal(z.printWidthMm, 190.5)
  assert.ok(structural(dir, z, 'png', 150).some((i) => i.code === 'format'))
})
test('native provider, local image replacement, duplicate billing protection and failed request recovery', async (t) => {
  const dir = init(workspace(t)),
    b = basic(dir)
  const bytes = readFileSync(join(root, 'assets/porous.png'))
  let calls = 0
  const native = async () => {
    calls++
    return { bytes, cost: 0.1 }
  }
  const r = await generate(dir, { prompt: 'sample' }, { native })
  assert.equal((await generate(dir, { prompt: 'sample' }, { native })).path, r.path)
  assert.equal(calls, 1)
  const next = patch(dir, b.id, 1, [
    {
      add: {
        kind: 'image',
        id: 'sample',
        assetId: r.path,
        x: 0,
        y: 0,
        width: 12,
        height: 12,
        crop: { x: 0, y: 0, width: 20, height: 20 },
      },
    },
  ])
  const split = await changeImage(dir, next, 'sample', 'extract')
  assert.deepEqual(split.layers.slice(0, 3), next.layers)
  assert.equal(getBoard(dir, b.id).layers.length, 4)
  assert.deepEqual(version(dir, b.id, 1).layers, b.layers)
  const failure = {
    native: async () => {
      calls++
      throw Error('offline')
    },
  }
  await assert.rejects(generate(dir, { prompt: 'next' }, failure), /offline/)
  await assert.rejects(generate(dir, { prompt: 'next' }, failure), /already recorded/)
  await assert.rejects(generate(dir, { prompt: 'none' }), /No image provider/)
  assert.equal(calls, 2)
})
test('mixed proposals, projected labels, no-WebGL recovery, GLB, physical print and encoded outputs', async (t) => {
  const dir = init(workspace(t))
  const original = makeTemplate(dir, 'graphical-abstract')
  const drafts = await propose(dir, {
    brief: 'Explain capillary rise',
    drafts: [original, makeTemplate(dir, 'image-data'), makeTemplate(dir, 'microstructure')],
    journal: 'nature',
  })
  const chosen = choose(dir, drafts[0].id, { by: 'agent', rationale: 'Multiscale view' })
  const single = layout(chosen, 'nature', 'single')
  assert.equal(single.printWidthMm, 89)
  assert.ok(single.height > single.width)
  const report = await raster(compose(dir, single), single, 'png', 300)
  assert.deepEqual(report.issues, [])
  const old = chosen.layers.find((l) => l.kind === 'scene')
  assert.ok(old.points.front)
  const edit = patch(dir, chosen.id, chosen.version, [
    { id: old.id, set: { azimuth: 57 } },
    { id: 'front', set: { x: 31 } },
  ])
  const back = layout(layout(edit, 'nature', 'single'), 'nature', 'double')
  assert.equal(back.height, chosen.height)
  assert.ok(Math.abs(back.layers.find((l) => l.id === 'front').x - 31) < 1e-6)
  const next = await renderScenes(dir, edit)
  assert.notDeepEqual(next.board.layers.find((l) => l.kind === 'scene').points, old.points)
  assert.equal(next.board.layers.find((l) => l.id === 'front').x, 31)
  process.env.JDS_NO_WEBGL = '1'
  try {
    const regenerated = await redraw(dir, edit)
    const fallback = await renderScenes(dir, regenerated)
    assert.equal(fallback.warnings[0].code, 'last-render')
    assert.equal(fallback.board.layers.find((l) => l.kind === 'scene').assetId, old.assetId)
  } finally {
    delete process.env.JDS_NO_WEBGL
  }
  const board = commit(dir, next.board, 'scene', getBoard(dir, edit.id).version)
  const save = async (format, opts = {}) =>
    readFileSync((await publish(dir, board, { format, dpi: 150, ...opts })).path)
  const svg = (await save('svg')).toString()
  assert.match(svg, /data:image\/png;base64/)
  assert.match(svg, /<text/)
  assert.match(svg, /<path/)
  const pdf = await save('pdf')
  assert.equal(pdf.toString('ascii', 0, 4), '%PDF')
  assert.match(pdf.toString('latin1'), /\/ToUnicode/)
  const png = await save('png', { transparent: true })
  assert.ok(png.includes(Buffer.from('pHYs')))
  assert.equal(PNG.sync.read(png).width, 1081)
  const tif = await save('tiff', { gray: true })
  assert.equal(tif.readUInt32LE(18), 1081)
  assert.equal(tif.readUInt32LE(184), 150)
  assert.equal(tif.readUInt16LE(54), 5)
  const glb = await save('glb')
  assert.equal(glb.toString('ascii', 0, 4), 'glTF')
  const scene = await importFile(dir, join(dir, '../figures', board.id + '.glb'))
  assert.ok((await renderScenes(dir, scene)).board.layers[0].assetId)
  assert.equal(
    (await check(dir, board)).issues.some((i) => i.code === 'overflow'),
    false,
  )
})
test('RGB-D example pairs registered views and preserves each draft and its edits on redraw', async (t) => {
  const dir = init(workspace(t))
  planExample(dir, 'zh')
  const { core, figures } = plan(dir)
  const full = makeTemplate(dir, core, 'zh')
  const scenes = full.layers.filter(l => l.kind === 'scene')
  assert.equal(new Set(scenes.map(l => l.module)).size, 1)
  assert.deepEqual(scenes.map(l => l.params.view), ['cell', 'rgb', 'depth', 'grip'])
  const [, color, depth] = scenes
  for (const key of ['azimuth', 'elevation', 'distance', 'target', 'fov', 'width', 'height'])
    assert.deepEqual(color[key], depth[key])
  assert.equal(full.layers.filter(l => l.publicationRole === 'panel').length, figures[0].panels.length)
  const en = makeTemplate(dir, core, 'en')
  assert.deepEqual(en.layers.map(l => l.id), full.layers.map(l => l.id))
  for (const [variant, views] of [['network', []], ['hardware', ['cell', 'grip']]]) {
    const board = addBoard(dir, makeTemplate(dir, core, 'zh', variant))
    const edit = variant === 'network'
      ? { id: 'grasp-width-label', set: { text: '开度 w' } }
      : { id: 'grasp-cell', set: { azimuth: 27 } }
    const changed = patch(dir, board.id, board.version, [edit])
    await redraw(dir, changed)
    const next = getBoard(dir, board.id)
    assert.deepEqual(next.layers.filter(l => l.kind === 'scene').map(l => l.params.view), views)
    assert.deepEqual(next.layers, changed.layers)
  }
})

test('archived generators reproduce every gallery template after relocation', async (t) => {
  const dir = init(workspace(t))
  const samples = []
  for (const { id } of json(join(root, 'templates/index.json')))
    samples.push(addBoard(dir, (await renderScenes(dir, makeTemplate(dir, id))).board))
  const other = workspace(t)
  cpSync(dir, join(other, '.jds-figure'), { recursive: true })
  const dest = init(other)
  for (const b of samples) {
    assert.ok(b.source?.endsWith('.mjs'))
    const copy = await redraw(dest, getBoard(dest, b.id))
    assert.equal(compose(dest, copy), compose(dir, b), b.title)
  }
})
test('template lookup accepts a stable key and the bilingual discipline names', () => {
  const lookup = (label) => JSON.parse(execFileSync(process.execPath,
    [join(root, 'scripts/jds-figure.mjs'), 'templates', '--discipline', label, '--json'], { encoding: 'utf8' }))
  const optics = lookup('physics')
  assert.ok(optics.some(t => t.id === 'fourier-bench'))
  assert.ok(optics.every(t => t.discipline.id === 'physics'))
  assert.deepEqual(lookup('Physics & Optics'), optics)
  assert.deepEqual(lookup('物理与光学'), optics)
})
test('journal gallery contains bilingual vector sources and real high-resolution previews', () => {
  const catalog = json(join(root, 'templates/index.json'))
  assert.equal(new Set(catalog.map(t => t.id)).size, catalog.length)
  const fields = Map.groupBy(catalog, t => t.discipline.en)
  assert.deepEqual([...fields.keys()], [
    'Materials Science', 'Environmental Science', 'Physics & Optics', 'Computer Science',
    'Earth Science', 'Energy & Engineering', 'Chemistry', 'Life Sciences', 'Medicine', 'Social Sciences',
  ])
  for (const [name, group] of fields) assert.ok(group.length >= 4, name)
  assert.ok(catalog.filter(t => t.panels === 3).length * 2 <= catalog.length)
  for (const t of catalog) {
    const p = join(root, 'templates', t.id)
    const guide = json(join(p, 'guide.json'))
    assert.deepEqual(guide.discipline, t.discipline)
    assert.ok(t.panels >= 3 && t.panels === guide.panels.length, t.id)
    assert.equal(guide.panels.map(panel => panel.letter).join(''), 'abcdefghijklmnopqrstuvwxyz'.slice(0,t.panels))
    assert.equal(guide.print.widthMm, 183)
    assert.ok(guide.print.heightMm <= 170 && guide.print.textPt[0] >= 5 && guide.print.textPt[1] <= 7)
    assert.ok(readFileSync(join(p, 'preview.png')).readUInt32BE(16) >= 2000)
    assert.equal(join(p, guide.code), join(root, 'templates', t.code))
    for (const resource of [guide.code, ...guide.resources]) assert.ok(existsSync(join(p, resource)), resource)
    for (const locale of ['en', 'zh']) {
      const svg = readFileSync(join(p, locale + '.svg'), 'utf8')
      assert.ok(guide.captions[locale] && svg.includes('<desc>'), t.id)
      assert.doesNotMatch(svg, /\b(NaN|Infinity|undefined)\b/)
      assert.match(svg, /<text/)
      assert.doesNotMatch(svg, /Illustrative model|AI illustration|AI 示意|非实验观测/)
    }
  }
})
