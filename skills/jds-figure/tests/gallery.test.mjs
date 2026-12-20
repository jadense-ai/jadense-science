import { strict as assert } from 'node:assert'
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { existsSync, mkdtempSync, readFileSync, readdirSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'

const root = fileURLToPath(new URL('../', import.meta.url))
const gallery = join(root, 'assets/gallery')
const catalog = JSON.parse(readFileSync(join(gallery, 'index.json'), 'utf8'))

test('each gallery entry is a unique local WebP with a source, license and credit', () => {
  const files = new Set(), hashes = new Set(), citations = new Set(), sources = new Set()
  const pages = new Map()
  for (const row of catalog) {
    const { id, file, journal, year, title, authors, doi, figure, copyright, license, source, sha256 } = row
    assert.match(id, /^pmc\d+-fig\d+$/)
    assert.match(file, /^[a-z0-9-]+\/pmc\d+-fig\d+\.webp$/)
    assert.ok(journal && title && Number.isInteger(year) && Number.isInteger(figure) && figure > 0)
    assert.ok(authors.length && authors.every(name => typeof name === 'string' && name.trim()))
    assert.match(doi, /^10\.\d+\/\S+$/)
    assert.match(copyright, /©/)
    assert.equal(license, 'https://creativecommons.org/licenses/by/4.0/')
    const from = new URL(source)
    assert.equal(from.origin, 'https://pmc-oa-opendata.s3.amazonaws.com')
    assert.equal(id, from.pathname.split('/')[1].split('.')[0].toLowerCase() + '-fig' + figure)
    const [folder, image] = file.split('/')
    assert.equal(image, id + '.webp')
    if (!pages.has(folder)) pages.set(folder, readFileSync(join(gallery, folder, 'README.md'), 'utf8'))
    const page = pages.get(folder)
    assert.ok([image, source, doi, license].every(s => page.includes(s)), id + ' missing credits')
    const bytes = readFileSync(join(gallery, file))
    assert.equal(bytes.toString('ascii', 0, 4), 'RIFF')
    assert.equal(bytes.readUInt32LE(4) + 8, bytes.length)
    assert.equal(bytes.toString('ascii', 8, 16), 'WEBPVP8X')
    assert.equal(bytes[20] & 2, 0, 'animated WebP')
    assert.equal(bytes.readUIntLE(24, 3) + 1, row.width)
    assert.equal(bytes.readUIntLE(27, 3) + 1, row.height)
    assert.equal(createHash('sha256').update(bytes).digest('hex'), sha256, file)
    files.add(file)
    hashes.add(sha256)
    citations.add(doi.toLowerCase() + '#' + figure)
    sources.add(source)
  }
  for (const set of [files, hashes, citations, sources]) assert.equal(set.size, catalog.length)
  const images = readdirSync(gallery, { recursive: true })
    .filter(path => path.endsWith('.webp')).map(path => path.replaceAll('\\', '/'))
  assert.deepEqual(new Set(images), files)
  for (const file of ['README.md', 'README.zh-CN.md']) {
    const readme = readFileSync(join(root, file), 'utf8')
    assert.ok(readme.replaceAll(',', '').includes(String(catalog.length)))
    for (const [, image] of readme.matchAll(/\(assets\/gallery\/([^)]+\.webp)\)/g)) assert.ok(files.has(image))
  }
})

test('gallery search and lookup do not initialize a project', t => {
  const cwd = mkdtempSync(join(tmpdir(), 'jds-gallery-'))
  t.after(() => rmSync(cwd, { recursive: true, force: true }))
  const cli = (...args) => JSON.parse(execFileSync(process.execPath,
    [join(root, 'scripts/jds-figure.mjs'), 'gallery', ...args, '--json'], { cwd, encoding: 'utf8' }))
  const record = catalog[0]
  const selected = cli('--journal', record.journal.toLowerCase(), '--query', record.doi)
  assert.ok(selected.length && selected.every(r => r.doi === record.doi && r.journal === record.journal))
  assert.deepEqual(cli(record.id), { ...record, file: join(gallery, record.file) })
  assert.ok(existsSync(selected[0].file))
  assert.deepEqual(cli('--query', 'no-such-figure-00000'), [])
  assert.deepEqual(readdirSync(cwd), [])
})
