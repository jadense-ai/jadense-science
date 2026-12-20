import assert from 'node:assert/strict'
import test from 'node:test'
import { serializeDoubleColumnSample, serializeItemToEditableSvg } from '../src/plotfig-export.js'

test('旧样例继承双栏宽度；旧图题裁切与用户新指定的字号同时保留', () => {
  const old = { kind: 'artboard', width: 1120, height: 500, layers: [
    { kind: 'text', id: 'old-title', text: '图题', publicationRole: 'title', x: 20, y: 5 },
    { kind: 'text', id: 'large', text: '标注', fontSize: 28, x: 20, y: 110 },
  ] }
  assert.match(serializeItemToEditableSvg({ ...old, sampleTemplateId: 'closed-loop' }), /width="183mm"/)
  const printed = serializeDoubleColumnSample({ ...old, printWidthMm: 183 })
  assert.match(printed, /<title>图题<\/title>/)
  assert.doesNotMatch(printed, /id="old-title"/)
  assert.match(printed, /font-size="28"/)
})
