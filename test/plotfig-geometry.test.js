import assert from 'node:assert/strict'
import test from 'node:test'
import { serializeItemToEditableSvg } from '../src/plotfig-export.js'
import { computeResizeBox } from '../src/plotfig-geometry.js'

test('旧图下载保留小数图元、图片、细线与零线宽', () => {
  const dataUrl = 'data:image/svg+xml;base64,' + Buffer.from(
    '<svg xmlns="http://www.w3.org/2000/svg" width="10" height="4"><rect width="10" height="4"/></svg>').toString('base64')
  const asset = { id: 'sample' }
  const updated = { kind: 'artboard', width: 900, height: 500, layers: [
    { id: 'dot', kind: 'shape', shape: 'rect', x: 2, y: 3, width: 0.5, height: 1.75 },
    { id: 'tag', kind: 'text', text: 'μ', x: 1, y: 2, width: 1.5, height: 4.25, fontSize: 3.5, bgFill: '#fff' },
    { id: 'thin', kind: 'connector', strokeWidth: 0.3 },
    { id: 'off', kind: 'connector', strokeWidth: 0 },
    { id: 'img', kind: 'image', assetId: asset.id, width: 3.25, height: 0.75 },
  ] }
  const svg = serializeItemToEditableSvg(updated, { [asset.id]: dataUrl })
  for (const expected of ['width="0.5" height="1.75"', 'width="1.5" height="4.25"', 'font-size="3.5"',
    'stroke-width="0.3"', 'stroke-width="0"', 'width="3.25" height="0.75"']) assert.ok(svg.includes(expected), expected)
})

test('小图元拖动手柄沿原位置缩放，未拖动的尺寸保留小数，画幅仍使用整像素', () => {
  const box = { x: 1.25, y: 3.5, width: 7, height: 4.75 }
  assert.deepEqual(computeResizeBox(box, 's', 0, 0, false), box)
  assert.deepEqual(computeResizeBox(box, 'w', 0.5, 0, false),
    { x: 1.75, y: 3.5, width: 6.5, height: 4.75 })
  assert.deepEqual(computeResizeBox(box, 's', 0, 4.75, true),
    { x: -2.25, y: 3.5, width: 14, height: 9.5 })
  assert.equal(computeResizeBox({ x: 0, y: 0, width: 100, height: 80 }, 's', 0, -100, false, true).height, 24)
})
