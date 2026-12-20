import { crc32 } from 'node:zlib'
import { PNG } from '../dist/tools.js'

export function pngDpi(bytes, dpi) {
  const chunk = Buffer.alloc(21)
  chunk.writeUInt32BE(9)
  chunk.write('pHYs', 4)
  for (const i of [8, 12]) chunk.writeUInt32BE(Math.round(dpi / 0.0254), i)
  chunk[16] = 1
  chunk.writeUInt32BE(crc32(chunk.subarray(4, 17)), 17)
  const parts = [bytes.subarray(0, 33), chunk]
  for (let pos = 33; pos < bytes.length; ) {
    const end = pos + 12 + bytes.readUInt32BE(pos)
    if (bytes.toString('ascii', pos + 4, pos + 8) !== 'pHYs') parts.push(bytes.subarray(pos, end))
    pos = end
  }
  return Buffer.concat(parts)
}

// TIFF 6.0 LZW uses most significant bit first and early width changes.
function lzw(bytes) {
  const out = Buffer.alloc(bytes.length * 2 + 16)
  let table = new Map(),
    width = 9,
    next = 258,
    bits = 0,
    buffer = 0,
    pos = 0
  const send = (value) => {
    buffer = (buffer << width) | value
    bits += width
    while (bits >= 8) {
      bits -= 8
      out[pos++] = buffer >>> bits
    }
  }
  send(256)
  let prefix = bytes[0]
  for (let i = 1; i < bytes.length; i++) {
    const b = bytes[i],
      pair = (prefix << 8) | b,
      code = table.get(pair)
    if (code !== undefined) {
      prefix = code
      continue
    }
    send(prefix)
    table.set(pair, next++)
    if (next === 1 << width && width < 12) width++
    if (next === 4094) {
      send(256)
      table.clear()
      next = 258
      width = 9
    }
    prefix = b
  }
  send(prefix)
  if (next === (1 << width) - 1 && width < 12) width++
  send(257)
  if (bits) out[pos++] = buffer << (8 - bits)
  return out.subarray(0, pos)
}
export function tiff(bytes, dpi, gray = false) {
  const { width, height, data } = PNG.sync.read(bytes)
  const channels = gray ? 1 : 3,
    raw = Buffer.alloc(width * height * channels)
  for (let i = 0, j = 0; i < data.length; i += 4) {
    const a = data[i + 3] / 255,
      white = (1 - a) * 255
    if (gray) raw[j++] = Math.round((data[i] * 0.2126 + data[i + 1] * 0.7152 + data[i + 2] * 0.0722) * a + white)
    else for (let c = 0; c < 3; c++) raw[j++] = Math.round(data[i + c] * a + white)
  }
  const compressed = lzw(raw)
  const entries = [
    [256, 4, width],
    [257, 4, height],
    [258, 3, gray ? 8 : 176, channels],
    [259, 3, 5],
    [262, 3, gray ? 1 : 2],
    [273, 4, 192],
    [277, 3, channels],
    [278, 4, height],
    [279, 4, compressed.length],
    [282, 5, 184],
    [283, 5, 184],
    [284, 3, 1],
    [296, 3, 2],
  ]
  const header = Buffer.alloc(192)
  header.write('II')
  header.writeUInt16LE(42, 2)
  header.writeUInt32LE(8, 4)
  header.writeUInt16LE(entries.length, 8)
  entries.forEach(([tag, type, value, count = 1], i) => {
    const p = 10 + i * 12
    header.writeUInt16LE(tag, p)
    header.writeUInt16LE(type, p + 2)
    header.writeUInt32LE(count, p + 4)
    header.writeUInt32LE(value, p + 8)
  })
  for (const i of [176, 178, 180]) header.writeUInt16LE(8, i)
  header.writeUInt32LE(dpi, 184)
  header.writeUInt32LE(1, 188)
  return Buffer.concat([header, compressed])
}
