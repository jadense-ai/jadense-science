import assert from 'node:assert/strict'
import { readdir, readFile } from 'node:fs/promises'
import { join } from 'node:path'
import test from 'node:test'
import { PLOTFIG_HARNESS_POLICY, PLOTFIG_RESOURCE_BASE } from '../src/plotfig-guides.js'

test('图类指南可以用宿主文件工具按目录读取，总则只加载一次', async () => {
  const guides = [...PLOTFIG_HARNESS_POLICY.matchAll(/\(references\/([a-z-]+)\.md\)/g)].map(match => match[1])
  const files = await readdir(join(PLOTFIG_RESOURCE_BASE.path, 'references'))
  assert.ok(guides.includes('curves') && guides.includes('multipanel'))
  assert.deepEqual(guides.map(guide => guide + '.md').sort(), files.sort())
  for (const guide of guides) {
    const content = await readFile(join(PLOTFIG_RESOURCE_BASE.path, 'references', guide + '.md'), 'utf8')
    assert.match(content, /^# /m)
    assert.ok(!PLOTFIG_HARNESS_POLICY.includes(content.trim()))
  }
  assert.doesNotMatch(PLOTFIG_HARNESS_POLICY, /jadense_plotfig_canvas|read_guide|set_typography/)
})
