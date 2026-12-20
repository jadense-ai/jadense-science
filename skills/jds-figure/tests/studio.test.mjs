import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { chromium } from '../dist/playwright/index.mjs'
import { executable } from '../engine/browser.js'
import { init, getBoard, patch, project, canvas } from '../engine/storage.js'
import { serve } from '../engine/server.js'
import { addBoard } from '../engine/workflow.js'
import draw from '../templates/charts.mjs'

test('Single-page Studio, bounded zoom, choose, edit, SSE, undo and session continuity', async (t) => {
  const cwd = mkdtempSync(join(tmpdir(), 'jds-studio-')),
    dir = init(cwd)
  t.after(() => rmSync(cwd, { recursive: true, force: true, maxRetries: 3 }))
  for (const variant of [0, 1, 2]) {
    const rows = [
      ['Time (s)', 'Height (mm)'],
      ['0', '0'],
      ['1', '1'],
      ['2', '3'],
      ['3', '5'],
    ]
    addBoard(dir, {
      ...draw({ rows, variant, brief: 'Imbibition kinetics' }),
      title: ['Time course', 'Distribution', 'Reference level'][variant],
      id: 'draft' + variant,
      proposal: 'test',
    })
  }
  const server = await serve(dir)
  t.after(server.close)
  assert.equal((await fetch(new URL('/state', server.url))).status, 403)
  assert.equal((await fetch(server.url + 'state', { headers: { Origin: 'https://example.org' } })).status, 403)
  const browser = await chromium.launch({ executablePath: executable() })
  t.after(() => browser.close())
  const page = await browser.newPage({ viewport: { width: 1280, height: 790 }, locale: 'en-US' })
  page.setDefaultTimeout(7000)
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  await page.goto(server.url)
  await page.locator('.board').first().waitFor()
  const shot = async (label) => {
    if (process.env.JDS_SHOTS) await page.screenshot({ path: join(process.env.JDS_SHOTS, label + '.png') })
  }
  const selector = page.getByRole('combobox', { name: 'Current figure' })
  assert.equal(await page.locator('.board').count(), 1)
  assert.equal(await selector.locator('option').count(), 3)
  await selector.selectOption('draft0')
  await page.locator('.board img[alt="Time course"]').waitFor()
  await shot('page')
  await page.setViewportSize({ width: 390, height: 690 })
  await page.waitForFunction(() => document.querySelector('.board').clientWidth > 260 &&
    document.querySelector('.board').getBoundingClientRect().right < 390)
  await shot('narrow')
  await page.getByRole('button', { name: 'Actual size' }).click()
  const pane = page.locator('.sheet-scroll')
  assert.ok(await pane.evaluate(el => el.scrollWidth > el.clientWidth))
  await page.getByRole('button', { name: 'Fit page' }).click()
  await page.waitForFunction(() => {
    const pane = document.querySelector('.sheet-scroll')
    return pane.scrollWidth === pane.clientWidth && pane.scrollHeight === pane.clientHeight
  })
  // Dragging the margin must not move a board or create workspace coordinates.
  const box = await page.locator('.board').boundingBox()
  const margin = await pane.boundingBox()
  await page.mouse.move(margin.x + 5, margin.y + 5)
  await page.mouse.down()
  await page.mouse.move(margin.x + 50, margin.y + 60, { steps: 4 })
  await page.mouse.up()
  assert.deepEqual(await page.locator('.board').boundingBox(), box)
  assert.equal(canvas(dir).positions, undefined)
  await page.locator('.sheet-heading .choose').click()
  await page.waitForFunction(() => document.querySelectorAll('.sheet-heading option').length === 4)
  assert.equal(await page.locator('.board').count(), 1)
  const key = project(dir).chosen
  assert.ok(key)
  await page.setViewportSize({ width: 1320, height: 820 })
  await page.reload()
  await page.getByRole('button', { name: 'Inspector', exact: true }).click()
  await page.locator('.layer').filter({ hasText: 'Time (s)' }).click()
  const field = page.getByLabel('Label', { exact: true })
  await field.fill('Wetting front')
  await field.press('Enter')
  await page.waitForFunction(
    () =>
      document.querySelector('.layer') && document.querySelector('.inspector').innerText.includes('Wetting front'),
  )
  const old = getBoard(dir, key)
  assert.equal(old.layers.find((o) => o.id === 'x-label').text, 'Wetting front')
  patch(dir, key, old.version, [{ id: 'x-label', set: { text: 'Agent update' } }], false)
  await page.getByText('Agent update', { exact: true }).waitFor()
  await shot('inspector')
  await page.getByRole('button', { name: 'Undo', exact: true }).click()
  await page.getByText('Wetting front', { exact: true }).waitFor()
  await page.reload()
  await page.locator('.board.current').waitFor()
  assert.equal(canvas(dir).selection.board, key)
  assert.equal(getBoard(dir, key).layers.find((o) => o.id === 'x-label').text, 'Wetting front')
  await page.getByRole('button', { name: 'Undo', exact: true }).click()
  await page.getByRole('button', { name: 'Inspector', exact: true }).click()
  await page.getByText('Time (s)', { exact: true }).waitFor()
  assert.equal(getBoard(dir, key).undoCursor, 1)
  assert.deepEqual(errors, [])
})
