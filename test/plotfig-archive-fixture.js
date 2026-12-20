import { mkdir, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { createSolidPng } from '../src/plotfig-pixels.js'

export async function seedArchive(home) {
  const folder = join(home, 'jadense', 'plotfig', 'figures', 'old-scan')
  await mkdir(folder, { recursive: true })
  const pool = join(home, 'jadense', 'plotfig', 'assets')
  const assetId = 'bb1122334455'
  const filename = assetId + '.png'
  await mkdir(pool, { recursive: true })
  await writeFile(join(pool, filename), createSolidPng(32, 32, 254, 222, 125, 255), { flag: 'wx' })
  await writeFile(join(pool, assetId + '.json'), JSON.stringify({ filename, mime: 'image/png' }), { flag: 'wx' })
  const items = ['初稿', '定稿'].map((title, index) => ({
    id: index ? 'old-scan-b' : 'old-scan', title: '温度曲线 · ' + title,
    kind: 'artboard', width: 480, height: 260, background: '#ffffff',
    ...(index ? { versionOf: 'old-scan' } : { superseded: true }),
    layers: [
      { id: 'plot', kind: 'shape', shape: 'rect', fill: index ? '#137f68' : '#3f6795', x: 40, y: 40, width: 400, height: 180 },
      { id: 'marker', kind: 'text', text: index ? 'Final' : 'Draft', color: '#ffffff', fontSize: 32, x: 80, y: 92, width: 260, height: 60 },
      { id: 'sample', kind: 'image', assetId, x: 374, y: 107, width: 32, height: 32 },
      { id: 'hidden', kind: 'image', visible: false, assetId: '112233445566' },
    ],
  }))
  const file = join(folder, 'figure.json')
  const content = JSON.stringify({ id: 'old-scan', version: 2, items })
  await writeFile(file, content, { flag: 'wx' })
  return { file, content, items }
}
