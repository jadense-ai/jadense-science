import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { unzipSync } from 'fflate'

export async function verifyFigureStudio(page, screenshots, checkArchive) {
  await page.setViewportSize({ width: 1580, height: 930 })
  const button = (scope, name) => scope.getByRole('button', { name, exact: true }).first()
  await button(page, '绘图库').click()
  const library = page.getByRole('region', { name: '科研绘图库', exact: true })
  if (checkArchive) {
    await button(library, '查看 温度曲线 · 定稿').click()
    const preview = library.getByRole('region', { name: '旧版插图预览' })
    await preview.getByText('Final', { exact: true }).waitFor()
    await preview.getByLabel('查看历史版本').selectOption('old-scan')
    await preview.getByText('Draft', { exact: true }).waitFor()
    assert.doesNotMatch(await preview.innerText(), /编辑|续改|删除|重命名|复制|迁移/)
    await page.screenshot({ path: join(screenshots, 'archive-preview.png'), animations: 'disabled' })
    for (const format of ['SVG', 'PNG', 'PDF']) {
      const pending = page.waitForEvent('download', { timeout: 30000 })
      await button(preview, '下载 ' + format).click()
      const download = await pending
      assert.ok(download.suggestedFilename().endsWith('.' + format.toLowerCase()))
      const contents = readFileSync(await download.path())
      if (format === 'SVG') {
        assert.match(contents.toString(), /Draft/)
        assert.match(contents.toString(), /data:image\/png;base64,/)
        assert.doesNotMatch(contents.toString(), /Final/)
      } else if (format === 'PDF') assert.equal(contents.toString('ascii', 0, 5), '%PDF-')
      else assert.equal(contents.toString('ascii', 1, 4), 'PNG')
    }
    await button(preview, '返回绘图库').click()
  }
  await button(library, '打开绘图工作台').click()
  const panel = page.getByRole('region', { name: '科研绘图侧边面板' })
  const studio = panel.frameLocator('iframe[title="jds-figure 科研绘图工作台"]')
  const state = () => studio.locator('body').evaluate(async () => (await fetch('state')).json())
  const expectImage = async () => {
    const image = studio.locator('main .board.current > img')
    await image.waitFor({ timeout: 30000 })
    await image.evaluate(img => img.decode())
  }
  const open = button(studio, '浏览模板')
  await open.waitFor({ timeout: 30000 })
  assert.equal((await state()).boards.length, 0)
  await open.click()
  const template = studio.locator('aside.library button.card').first()
  await template.click({ timeout: 20000 })
  await expectImage()
  if (await studio.locator('body').evaluate(() => matchMedia('(max-width: 840px)').matches)) {
    await studio.locator('aside.library').waitFor({ state: 'hidden', timeout: 10000 })
  }
  const created = await state()
  assert.equal(created.boards.length, 1)
  assert.ok(created.boards[0].layers.length > 1)
  await page.screenshot({ path: join(screenshots, 'jds-figure-studio.png'), animations: 'disabled' })
  assert.equal(await button(panel, '旧版插图').count(), 0)
  await button(panel, '绘图库').click()
  const projects = page.getByRole('navigation', { name: '当前项目画板' })
  await button(projects, created.boards[0].title).waitFor()
  await page.screenshot({ path: join(screenshots, 'library-and-archive.png'), animations: 'disabled' })
  await button(projects, created.boards[0].title).click()
  await expectImage()
  const reopened = await state()
  assert.deepEqual(reopened.boards, created.boards)
  assert.equal(reopened.canvas.selection.board, created.boards[0].id)
}

// Run outside the source checkout, with the actual package installed by DSH.
export function verifyInstalledFigureCli(home) {
  const skill = join(home, 'profiles/web/node_modules/@jadense/science/skills/jds-figure')
  const cwd = join(home, 'documents/figure-smoke')
  const call = (...args) => JSON.parse(execFileSync(process.execPath, [
    join(skill, 'scripts/jds-figure.mjs'), ...args, '--project', cwd, '--json',
  ], { cwd, windowsHide: true, encoding: 'utf8', maxBuffer: 16 * 1024 * 1024, timeout: 180000 }))
  const context = call('context')
  const id = context.canvas.selection.board
  assert.equal(context.boards[0].id, id)
  assert.equal(context.errors.length, 0)
  assert.ok(call('conferences', 'icml'))
  assert.ok(call('journals', 'nature'))
  const reference = call('gallery', 'pmc10185467-fig1')
  assert.equal(readFileSync(reference.file).toString('ascii', 8, 12), 'WEBP')
  const outputs = call('export', '--id', id, '--format', 'svg,pdf,png,zip', '--dpi', '150')
  assert.equal(outputs.length, 4)
  const [svg, pdf, png, zip] = outputs.map(o => readFileSync(o.path))
  assert.match(svg.toString(), /<svg\b/)
  assert.equal(pdf.toString('ascii', 0, 5), '%PDF-')
  assert.equal(png.toString('ascii', 1, 4), 'PNG')
  const files = unzipSync(zip)
  assert.ok(files['.jds-figure/figures/' + id + '.json'])
  const record = JSON.parse(new TextDecoder().decode(files['.jds-figure/records/' + id + '.json']))
  assert.equal(record.outputs.svg.sha256, createHash('sha256').update(svg).digest('hex'))
}
