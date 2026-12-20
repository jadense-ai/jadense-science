import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, mkdirSync, readFileSync, writeFileSync, rmSync, unlinkSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { execFileSync } from 'node:child_process'
import { root, init, canvas, getBoard, patch } from '../engine/storage.js'
import { indexMaterials, plan, savePlan, review, comment, reply } from '../engine/planning.js'
import { addBoard, context, check, propose } from '../engine/workflow.js'
import { pack, publish } from '../engine/render.js'
import { unzipSync } from '../dist/tools.js'
import { chromium } from '../dist/playwright/index.mjs'
import { executable } from '../engine/browser.js'
import { serve } from '../engine/server.js'

function project(t) {
  const cwd = mkdtempSync(join(tmpdir(), 'jds planning-'))
  t.after(() => rmSync(cwd, { recursive: true, force: true, maxRetries: 4 }))
  const dir = init(cwd)
  return { cwd, dir }
}
const source = { id: 'ref', name: 'Author notes', kind: 'Schematic' }
const figure = {
  id: 'device',
  title: 'Device layout',
  claim: 'How is the inlet connected?',
  rows: '1',
  panels: [
    { id: 'cell', intent: 'Locate the inlet', view: 'Section', sources: ['ref'], check: 'Trace the inlet' },
  ],
}
const outline = { figures: [figure], sources: [source], brief: { question: 'Where does fluid enter?' } }
const board = {
  id: 'one',
  figureId: 'device',
  title: 'Cell',
  layers: [{ id: 'label', kind: 'text', x: 90, y: 80, text: 'Cell' }],
}

test('CLI brief and outline examples, material scans, stable IDs and snapshot ordering', (t) => {
  const { dir, cwd } = project(t)
  const cli = (...args) =>
    JSON.parse(
      execFileSync(process.execPath, [join(root, 'scripts/jds-figure.mjs'), ...args, '--json'], { cwd }),
    )
  mkdirSync(join(cwd, 'data'))
  writeFileSync(join(cwd, 'data', 'a.csv'), 'not printed')
  writeFileSync(join(cwd, 'data', 'b.csv'), 'test')
  const inv = cli('index', '--file', 'data')
  assert.equal(inv.total, 2)
  assert.ok(!JSON.stringify(inv).includes('not printed'))
  unlinkSync(join(cwd, 'data', 'b.csv'))
  writeFileSync(join(cwd, 'data', 'a.csv'), 'modified')
  writeFileSync(join(cwd, 'data', 'c.svg'), '<svg/>')
  assert.deepEqual(
    indexMaterials(dir, 'data')
      .changes.map((e) => e.change)
      .sort(),
    ['added', 'modified', 'removed'],
  )
  assert.throws(() => indexMaterials(dir, '../data'))
  const guide = readFileSync(join(root, 'references/planning.md'), 'utf8')
  const blocks = [...guide.matchAll(/\x60\x60\x60json\r?\n([\s\S]*?)\x60\x60\x60/g)].map((m) =>
    JSON.parse(m[1]),
  )
  assert.equal(blocks.length, 3)
  for (const [i, data] of blocks.entries()) writeFileSync(join(cwd, i + '.json'), JSON.stringify(data))
  const first = cli('plan', '--file', '0.json')
  assert.equal(first.revision, 1)
  const second = cli('plan', '--file', '1.json', '--version', '1')
  assert.equal(second.revision, 2)
  assert.equal(second.brief.question, first.brief.question)
  assert.equal(cli('plan', '--version', '1').figures.length, 0)
  assert.deepEqual(cli('context').workflow.gaps, [])
  assert.throws(() => savePlan(dir, { story: 'Wrong' }, 1), /changed/)
  assert.throws(() => savePlan(dir, { sources: [] }, 2), /Unknown source/)
  assert.throws(() => savePlan(dir, { figures: [figure, figure], sources: [source] }, 2), /Duplicate ID/)
  assert.equal(plan(dir).revision, 2)
  addBoard(dir, { ...board, figureId: second.core })
  assert.equal(context(dir).workflow.timing, 'before')
  assert.equal(cli('review', '--version', '1', '--file', '2.json', '--id', 'one').caption, blocks[2].caption)
  savePlan(dir, { story: 'Changed' }, 2, 'user')
  assert.equal(plan(dir).revisions.at(-1).author, 'user')
  assert.equal(getBoard(dir, 'one').startPlan, 2)
  const files = unzipSync(pack(dir))
  assert.ok(files['.jds-figure/plans/2.json'])
  assert.ok(files['.jds-figure/records/one.json'])
})

test('late planning never backdates work, no approvals required, stale checks and missing exports stay visible', async (t) => {
  const { dir } = project(t)
  const b = addBoard(dir, board)
  savePlan(dir, outline)
  assert.equal(context(dir).workflow.timing, 'after')
  const report = await check(dir, b)
  assert.ok(report.path)
  assert.equal(context(dir).workflow.stage, 'quality')
  review(dir, b.id, b.version, { visual: 'Checked title', remaining: 'No paper proof' })
  const out = await publish(dir, b, { format: 'svg' })
  assert.equal(context(dir).workflow.stage, 'delivery')
  savePlan(dir, { figures: [figure, { ...figure, id: 'other' }] }, 1)
  assert.deepEqual(context(dir).workflow.pending, ['other'])
  assert.notEqual(context(dir).workflow.stage, 'delivery')
  patch(dir, b.id, b.version, [{ id: 'label', set: { text: 'New cell' } }])
  const r = context(dir).workflow.records.one
  assert.ok(r.check.stale && r.review.stale && r.outputs.svg.stale)
  assert.throws(() => review(dir, b.id, b.version, { science: 'Wrong version' }), /current/)
  unlinkSync(out.path)
  assert.equal(context(dir).workflow.records.one.outputs.svg.available, false)
  assert.equal(context(dir).workflow.timing, 'after')
})

test('descending gradient offsets inside an SVG layer are flagged, ascending offsets are not', async (t) => {
  const { dir } = project(t)
  const svg = (first, last) =>
    '<svg xmlns="http://www.w3.org/2000/svg" width="100" height="100"><defs><linearGradient id="bar"><stop offset="' +
    first +
    '" stop-color="red"/><stop offset="' +
    last +
    '" stop-color="blue"/></linearGradient></defs><rect width="10" height="90" fill="url(#bar)"/></svg>'
  const b = addBoard(dir, {
    ...board,
    layers: [{ id: 'colour', kind: 'svg', width: 100, height: 100, x: 0, y: 0, svg: svg(1, 0) }],
  })
  assert.ok((await check(dir, b)).issues.some((i) => i.code === 'gradient-order'))
  const fixed = patch(dir, b.id, b.version, [{ id: 'colour', set: { svg: svg(0, 1) } }])
  assert.ok(!(await check(dir, fixed)).issues.some((i) => i.code === 'gradient-order'))
})

test('Studio separates the viewed step from saved progress, including projects without a plan', async (t) => {
  const { dir } = project(t)
  const b = addBoard(dir, board)
  await check(dir, b)
  await publish(dir, b, { format: 'svg' })
  const server = await serve(dir)
  t.after(server.close)
  const browser = await chromium.launch({ executablePath: executable() })
  t.after(() => browser.close())
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, locale: 'en-US' })
  page.setDefaultTimeout(8000)
  await page.goto(server.url)
  const nav = page.getByRole('navigation', { name: 'Workflow' })
  const current = nav.locator('[aria-current="step"]')
  const live = nav.locator('[data-live="true"]')
  assert.equal(await current.getAttribute('data-step'), 'canvas')
  assert.equal(await live.getAttribute('data-step'), 'delivery')
  assert.equal(await nav.locator('[data-step=drafts]').getAttribute('data-live'), 'false')
  assert.equal(await nav.locator('[data-step=quality] .step-detail').textContent(), 'Checked 1 / 1')
  assert.equal(await live.locator('.step-detail').textContent(), 'Exported 1 / 1')
  await page.getByRole('button', { name: 'Follow progress' }).click()
  assert.equal(await current.getAttribute('data-step'), 'delivery')
  await current.press('Home')
  await page.keyboard.press('ArrowRight')
  assert.equal(await nav.locator(':focus').getAttribute('data-step'), 'outline')
  await page.keyboard.press('Enter')
  assert.equal(await current.getAttribute('data-step'), 'outline')
  patch(dir, b.id, b.version, [{ id: 'label', set: { text: 'New cell' } }])
  await nav.locator('[data-step=canvas][data-live="true"]').waitFor()
  assert.equal(await current.getAttribute('data-step'), 'outline')
  assert.equal(await nav.locator('[data-step=quality] .step-detail').textContent(), 'Checked 0 / 1')
  assert.equal(await nav.locator('[data-step=delivery] .step-detail').textContent(), 'Exported 0 / 1')
  await live.click()
  await page.locator('.library').waitFor()
  const centered = (zoomedWidth) => {
    const board = document.querySelector('.board.current').getBoundingClientRect()
    const stage = document.querySelector('.stage').getBoundingClientRect()
    if (Math.abs(board.left + board.right - stage.left - stage.right) >= 2) return false
    return zoomedWidth ? board.width === zoomedWidth : board.width < stage.width
  }
  const inspector = page.getByRole('button', { name: 'Inspector' })
  await inspector.click()
  await page.waitForFunction(centered)
  await page.getByRole('button', { name: 'Zoom in' }).click()
  const zoomed = await page.locator('.board.current').boundingBox()
  await inspector.click()
  await page.waitForFunction(centered, zoomed.width)
  await page.setViewportSize({ width: 390, height: 760 })
  await page.locator('.library').waitFor({ state: 'hidden' })
  assert.ok(await page.locator('.brand img').evaluate((img) => img.naturalWidth > 0 && img.clientWidth > 0))
  const positions = await nav.getByRole('button').evaluateAll((buttons) =>
    buttons.map((button) => {
      const { left, right, top } = button.getBoundingClientRect()
      return { left, right, top }
    }),
  )
  assert.equal(positions.length, 6)
  positions.forEach(({ left, right, top }, i) => {
    assert.ok(left >= (positions[i - 1]?.right ?? 0) && right <= 390)
    assert.equal(top, positions[0].top)
  })
})

test('Studio notifies clients after successive atomic replacements of canvas.json', async (t) => {
  const { dir } = project(t)
  const server = await serve(dir)
  t.after(server.close)
  const events = await fetch(server.url + 'events', { signal: AbortSignal.timeout(5000) })
  const reader = events.body.pipeThrough(new TextDecoderStream()).getReader()
  t.after(() => reader.cancel())
  async function waitForUpdate() {
    let data = ''
    while (!data.includes('data: update\n\n')) {
      const { value, done } = await reader.read()
      assert.equal(done, false, 'Studio event stream closed before the update')
      data += value
    }
  }
  comment(dir, { target: 'device/cell', message: 'Keep the inlet visible' })
  await waitForUpdate()
  reply(dir, canvas(dir).feedback[0].id, 'The inlet is visible')
  await waitForUpdate()
})

test('Studio planning, human feedback, concurrent revisions, draft selection and delivery', async (t) => {
  const { dir } = project(t)
  const server = await serve(dir)
  t.after(server.close)
  const browser = await chromium.launch({ executablePath: executable() })
  t.after(() => browser.close())
  const p = await browser.newPage({ viewport: { width: 1280, height: 840 }, locale: 'en-US' })
  const errors = []
  p.on('pageerror', (e) => errors.push(e.message))
  p.setDefaultTimeout(8000)
  const button = (name) => p.getByRole('button', { name, exact: true })
  const step = (name) => p.locator('[data-step=' + name + ']').click()
  await p.goto(server.url)
  await button('Edit brief').click()
  await p.getByLabel('Research question or purpose').fill('Why does it rise?')
  const picker = p.getByRole('combobox', { name: 'Journal or conference' })
  assert.equal(await picker.locator('optgroup option').count(), 144)
  const search = p.getByRole('searchbox', { name: 'Search profiles' })
  await search.fill('计算机视觉与模式识别')
  await search.press('Enter')
  assert.equal(await picker.inputValue(), 'conf-cvpr-2026-main')
  await p.getByLabel('Submission stage').selectOption('final')
  await picker.selectOption('nature')
  assert.equal(await p.getByLabel('Submission stage').count(), 0)
  await button('Save').click()
  await p.getByText('Why does it rise?', { exact: true }).waitFor()
  await p.getByText('89 / 183 mm').waitFor()
  await p.getByLabel('Collaboration').selectOption('auto')
  await p.waitForFunction(() => document.querySelector('.wf-mode').value === 'auto')
  assert.equal(canvas(dir).collaboration, 'auto')
  savePlan(dir, outline, 1)
  await p.locator('.wf-map').waitFor()
  await button('Comment on panel a').click()
  await p.locator('dialog textarea').fill('Keep the inlet visible')
  await button('Save feedback').click()
  await p.getByText('Keep the inlet visible').waitFor()
  const note = context(dir).canvas.feedback[0]
  assert.ok(note.target.includes('device/cell'))
  reply(dir, note.id, 'The inlet is visible')
  await p.getByText('The inlet is visible').waitFor()
  await button('Close').click()
  await button('Edit panel').click()
  savePlan(dir, { story: 'Changed by agent' }, 2)
  await p.getByRole('alert').waitFor()
  assert.ok(await button('Save').isDisabled())
  await button('Cancel').click()
  await p.setViewportSize({ width: 390, height: 750 })
  await p.getByText('Changed by agent').waitFor()
  assert.ok(await p.locator('.wf-scroll').evaluate((e) => e.scrollWidth <= e.clientWidth))
  await propose(dir, {
    drafts: ['one', 'two', 'three'].map((name) => ({ ...board, title: name, rationale: 'Option ' + name })),
  })
  await step('drafts')
  await p.getByText('Option three').waitFor()
  await button('Use draft').first().click()
  await p.locator('.board.current').waitFor()
  const chosen = getBoard(dir, context(dir).project.chosen)
  assert.equal(chosen.figureId, 'device')
  await step('quality')
  await button('Run check').click()
  await p.getByText(/Automatic check.*v1/).waitFor()
  await publish(dir, chosen, { format: 'svg' })
  await step('delivery')
  await p.locator('.wf-file a').waitFor()
  const href = await p.locator('.wf-file a').getAttribute('href')
  assert.equal((await fetch(server.url + href)).status, 200)
  await button('Export…').click()
  await button('Save to figures/').waitFor()
  assert.deepEqual(errors, [])
})
