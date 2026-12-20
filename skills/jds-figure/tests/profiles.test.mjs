import test from 'node:test'
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { mkdtempSync, readdirSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { init, root, json, getBoard } from '../engine/storage.js'
import { journal, journals, conference, conferences, publication } from '../engine/profiles.js'
import { columnLabel } from '../engine/profile-width.js'
import { layout, structural } from '../engine/render.js'
import { addBoard, applyTarget, restore } from '../engine/workflow.js'
import { savePlan } from '../engine/planning.js'

const base = {
  id: 'plate', title: 'Plate', width: 900, height: 420, printWidthMm: 183,
  layers: [
    { id: 'letter', kind: 'text', text: 'a', x: 20, y: 40, fontSize: 14, publicationRole: 'panel' },
    { id: 'axis', kind: 'text', text: '力', x: 30, y: 60, fontSize: 12 },
    { id: 'locked', kind: 'text', text: 'locked', x: 80, y: 200, fontSize: 12, locked: true },
  ],
}
function workspace(t) {
  const cwd = mkdtempSync(join(tmpdir(), 'jds-profiles-'))
  t.after(() => rmSync(cwd, { recursive: true, force: true, maxRetries: 4 }))
  return init(cwd)
}

test('publication catalog is complete and each rule has a valid source', () => {
  assert.equal(journals.length, 120)
  assert.equal(conferences.length, 24)
  assert.equal(new Set(conferences.map((p) => p.series)).size, conferences.length)
  const all = [...journals, ...conferences]
  assert.equal(new Set(all.map((p) => p.id)).size, all.length)
  assert.equal(new Set(all.map((p) => p.name.toLowerCase())).size, all.length)
  const schema = json(join(root, 'journals/schema.json'))
  for (const [folder, list, lookup] of [['journals', journals, journal], ['conferences', conferences, conference]]) {
    const files = readdirSync(join(root, folder)).filter((f) => f.endsWith('.json') && !['index.json', 'schema.json'].includes(f))
    const entries = list.flatMap((e) => [e, ...(e.history || [])])
    assert.deepEqual(files.sort(), entries.map((e) => e.file).sort())
    for (const e of entries) {
      const p = lookup(e.id)
      assert.match(p.id, new RegExp(schema.properties.id.pattern))
      assert.equal(e.file, p.id + '.json')
      assert.equal(e.name, p.name)
      for (const key of schema.required) assert.ok(Object.hasOwn(p, key), p.id + ' missing ' + key)
      assert.equal(new Date(p.checkedAt).toISOString().slice(0, 10), p.checkedAt)
      assert.ok(p.sources.length && p.rules.length, p.id)
      for (const { url, scope } of p.sources) {
        assert.match(new URL(url).protocol, /^https?:$/)
        assert.ok(scope)
      }
      for (const rule of p.rules) {
        for (const key of schema.properties.rules.items.required) assert.ok(Object.hasOwn(rule, key), p.id + ' rule ' + key)
        assert.ok(rule.sources.length && rule.sources.every((n) => Number.isInteger(n) && p.sources[n]?.url), p.id)
      }
      if (e.series) {
        assert.equal(conference(e.series).id, e.id)
        assert.equal(e.id, 'conf-' + e.series + '-' + e.year + '-main')
        assert.equal(e.track, p.track)
        assert.equal(p.year, e.year)
      }
    }
  }
  assert.throws(() => journal('index'))
  assert.throws(() => conference('../journals/nature'))
  assert.throws(() => publication({ journal: 'nature', conference: 'chi' }))
  assert.throws(() => publication({ conference: 'chi', publicationStage: 'bad' }))
})

test('all profiles and stages support print sizing, fallback and structural checks', (t) => {
  const dir = workspace(t)
  for (const entry of [...journals, ...conferences]) {
    const target = entry.series ? { conference: entry.id } : { journal: entry.id }
    for (const publicationStage of publication(target).stages || [undefined]) {
      const choice = { ...target, publicationStage }
      const p = publication(choice)
      assert.ok(p.rules.length, p.id)
      for (const range of [p.typography.fontPt, p.linePt]) {
        assert.ok(!range.min || !range.max || range.min <= range.max, p.id)
      }
      for (const column of [undefined, 'single', 'double']) {
        const b = layout(base, choice, column)
        const width = p.columnWidthsMm[b.publicationColumn]
        assert.equal(b.printWidthMm, width ?? base.printWidthMm, p.id)
        assert.ok(b.printWidthMm > 0)
        assert.deepEqual(b.layers[2], base.layers[2])
        assert.ok(b.layers.every((l) => Number.isFinite(l.fontSize)))
        for (const format of ['png', 'tiff', 'pdf']) {
          const issues = structural(dir, b, format, 150)
          assert.ok(!issues.some((x) => x.level === 'error'), p.id)
          if (!width) assert.ok(issues.some((x) => x.code === 'journal-uncertainty'), p.id)
        }
      }
    }
  }
})

test('rules distinguish ranges, figure type, captions, stage and template widths', (t) => {
  const dir = workspace(t)
  const codes = (b, format = 'tiff', dpi = 300) => structural(dir, b, format, dpi).map((i) => i.code)
  const jacs = layout(base, { journal: 'jacs', figureType: 'lineArt' }, 'single', 95)
  assert.equal(columnLabel(journal('jacs'), 'single'), '≤ 84.67')
  assert.equal(columnLabel(journal('jacs'), 'double'), '105.83–177.8')
  assert.equal(columnLabel(journal('nature-methods'), 'any'), '≤ 180')
  assert.ok(codes(jacs).includes('width-mm'))
  assert.ok(codes(jacs).includes('height-with-caption'))
  assert.ok(codes(jacs).includes('output-dpi'))
  assert.ok(!codes(layout(jacs, { figureType: 'color' })).includes('output-dpi'))
  assert.ok(codes(layout(base, 'jacs')).includes('resolution-by-type'))
  const ieee = layout(base, { journal: 'ieee-tpami', figureType: 'lineArt' })
  assert.ok(codes(ieee, 'png', 600).includes('output-dpi'))
  assert.ok(!codes(ieee, 'png', 601).includes('output-dpi'))
  const qje = layout(base, { journal: 'qje', figureType: 'photo' })
  assert.equal(layout(qje, { publicationStage: 'review' }).figureType, undefined)
  assert.equal(applyTarget(base, { publicationStage: 'review' }, qje).figureType, undefined)
  const wide = layout(base, 'nature', 'double')
  assert.equal(layout(wide, { conference: 'neurips' }).printWidthMm, 139.7)
  assert.equal(layout(layout(wide, { width: 91 }), { conference: 'neurips' }).printWidthMm, 91)
  assert.equal(layout(base, 'jacs').publicationColumn, 'double')
  assert.equal(layout(base, 'nature-methods').printWidthMm, 183)
  assert.equal(layout(base, 'chemical-science', 'double').printWidthMm, 171)
  assert.equal(layout(base, 'bmc-biology', 'single').printWidthMm, 85)
  assert.equal(layout(base, 'acta-automatica-sinica', 'single').layers[1].fontFamily, 'SimSun')
  assert.equal(layout(base, 'prl', 'single').printWidthMm, 85)
  assert.equal(publication({ journal: 'prl' }).typography.fontPt.min, null)
  assert.equal(publication({ journal: 'jmlr' }).typography.fontPt.min, 9)
  assert.ok(!codes(layout(base, { journal: 'plos-biology', publicationStage: 'review' }), 'png').includes('format'))
  assert.ok(codes(layout(base, { journal: 'plos-biology', publicationStage: 'final' }), 'png').includes('format'))
  assert.equal(publication({ conference: 'icml' }).typography.fontPt.default, null)
  assert.equal(publication({ conference: 'sigmod', publicationStage: 'final' }).columnWidthsMm.double, null)
  assert.equal(publication({ conference: 'sosp' }).linePt.min, null)
  assert.equal(publication({ conference: 'sosp', publicationStage: 'final' }).linePt.min, .5)
})

test('edition and width survive plan, CLI, stage changes, switching and history', (t) => {
  const dir = workspace(t)
  const cli = (...args) => JSON.parse(execFileSync(process.execPath,
    [join(root, 'scripts/jds-figure.mjs'), ...args, '--json'], { cwd: join(dir, '..'), encoding: 'utf8' }))
  assert.equal(cli('conferences').length, 24)
  assert.equal(cli('conferences', 'iccv').year, 2025)
  const { brief } = savePlan(dir, { brief: { question: 'How?', conference: 'chi', column: 'single' } })
  assert.equal(brief.conference, 'conf-chi-2026-main')
  const first = addBoard(dir, applyTarget(base, {}, brief))
  assert.equal(first.publicationStage, 'review')
  cli('layout', '--id', base.id, '--width', '83')
  const next = cli('layout', '--id', base.id, '--publication-stage', 'final')
  assert.equal(next.printWidthMm, 83)
  assert.equal(next.publicationStage, 'final')
  const sw = cli('layout', '--id', base.id, '--journal', 'nature', '--column', 'single')
  assert.equal(sw.printWidthMm, 89)
  assert.equal(sw.conference, undefined)
  const cleared = layout(getBoard(dir, base.id), '')
  assert.ok(!cleared.journal && !cleared.conference && !cleared.publicationStage)
  const restored = restore(dir, base.id, first.version)
  assert.equal(restored.conference, first.conference)
  assert.equal(restored.publicationStage, 'review')
  assert.equal(savePlan(dir, { brief: { journal: 'nature' } }, 1).brief.conference, undefined)
})
