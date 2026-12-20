import assert from 'node:assert/strict'
import test from 'node:test'
import { existsSync, mkdirSync, mkdtempSync, writeFileSync, realpathSync } from 'node:fs'
import { rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { basename, dirname, join } from 'node:path'
import { isolated } from '../engine/browser.js'
import { candidates, systemBrowsers, rendererArchive } from '../engine/browsers.js'

function fixture(t) {
  const temp = mkdtempSync(join(tmpdir(), 'figure browser-'))
  t.after(() => rm(temp, { recursive: true, force: true, maxRetries: 3 }))
  const skill = join(temp, 'jds-figure')
  const shell = join(temp, 'jds-figure-chromium')
  const create = (f, bytes = 'fixture') => {
    mkdirSync(dirname(f), { recursive: true })
    writeFileSync(f, bytes, { mode: 0o755 })
    return f
  }
  const path = 'browser/chrome-headless-shell' + (process.platform === 'win32' ? '.exe' : '')
  const manifest = { platform: process.platform, arch: process.arch, path }
  const install = (data = manifest) => create(join(shell, 'browser.json'), JSON.stringify(data))
  const binary = create(join(shell, path))
  install()
  return { skill, create, binary, temp, manifest, install }
}

test('explicit path, installed browsers, offline package and platform checks', (t) => {
  const { skill, create, binary, temp, manifest, install } = fixture(t)
  const override = create(join(temp, 'custom'))
  const system = ['Edge', 'Chrome', 'Chromium'].map((name) => ({
    path: create(join(temp, name)),
    name,
    source: 'system',
  }))
  const entries = candidates({ skill, system, override })
  assert.deepEqual(
    entries.map((e) => e.path),
    [override, ...system.map((e) => e.path), binary],
  )
  assert.equal(candidates({ skill, system, override: temp })[0].name, 'Edge')
  assert.equal(candidates({ skill, system: [], override: 'missing-browser' })[0].source, 'offline')
  install({ ...manifest, arch: 'other' })
  assert.deepEqual(candidates({ skill, system: [], override: '' }), [])
  install({ ...manifest, path: '../custom' })
  assert.deepEqual(candidates({ skill, system: [], override: '' }), [])
  for (const platform of ['win32', 'darwin', 'linux']) {
    const paths = systemBrowsers(platform, { ProgramFiles: temp }, temp)
    assert.deepEqual([...new Set(paths.map((e) => e.name))], ['Edge', 'Chrome', 'Chromium'])
  }
})

test('absence reports a platform-specific offline installation with no implicit download', async (t) => {
  const { skill, install, manifest } = fixture(t)
  install({ ...manifest, platform: 'wrong' })
  await assert.rejects(
    isolated(() => assert.fail('No browser should start'), false, { skill, system: [], override: '' }),
    (e) =>
      e.code === 'JDS_BROWSER_UNAVAILABLE' &&
      e.message.includes(rendererArchive) &&
      e.message.includes('JDS_BROWSER'),
  )
})

test('headless sessions use distinct temporary profiles, cleaned on success and render error', async () => {
  async function profile(page) {
    const session = await page.context().newCDPSession(page)
    const args = (await session.send('Browser.getBrowserCommandLine')).arguments
    const dir = args.find((a) => a.startsWith('--user-data-dir=')).slice('--user-data-dir='.length)
    assert.match(basename(dir), /^jds-figure-profile-/)
    assert.equal(realpathSync(dirname(dir)), realpathSync(tmpdir()))
    assert.ok(existsSync(dir))
    assert.equal(await page.evaluate(() => navigator.onLine), false)
    return dir
  }
  const first = await isolated(profile)
  assert.equal(existsSync(first), false)
  let second,
    calls = 0
  await assert.rejects(
    isolated(async (page) => {
      calls++
      second = await profile(page)
      throw Error('intentional render failure')
    }),
    /intentional render failure/,
  )
  assert.equal(calls, 1)
  assert.notEqual(first, second)
  assert.equal(existsSync(second), false)
})

test('startup failure falls through to a usable installation', async (t) => {
  const { temp, create } = fixture(t)
  const override = create(join(temp, 'unusable.exe'), 'exit 1\n')
  const working = candidates()[0]
  assert.ok(working)
  const entry = await isolated(async (_, entry) => entry, false, { override, system: [working] })
  assert.equal(entry.path, working.path)
})
