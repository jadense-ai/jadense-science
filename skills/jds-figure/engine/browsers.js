import { accessSync, constants, existsSync, readFileSync, statSync } from 'node:fs'
import { homedir } from 'node:os'
import { isAbsolute, join, resolve } from 'node:path'
import { root, local } from './storage.js'

export const rendererArchive = 'jds-figure-chromium-' + process.platform + '-' + process.arch + '.zip'

export function systemBrowsers(platform = process.platform, env = process.env, home = homedir()) {
  const windows = platform === 'win32'
  const apps = [
    [
      'Edge',
      'Microsoft/Edge/Application/msedge.exe',
      'Microsoft Edge',
      ['microsoft-edge', 'microsoft-edge-stable'],
    ],
    ['Chrome', 'Google/Chrome/Application/chrome.exe', 'Google Chrome', ['google-chrome', 'google-chrome-stable']],
    ['Chromium', 'Chromium/Application/chrome.exe', 'Chromium', ['chromium', 'chromium-browser']],
  ]
  const paths = (env.PATH || '').split(windows ? ';' : ':').filter(isAbsolute)
  return apps.flatMap(([name, win, mac, linux]) => {
    let files
    if (windows) {
      files = [env.ProgramFiles, env['ProgramFiles(x86)'], env.ProgramW6432, env.LOCALAPPDATA]
        .filter(Boolean)
        .map((base) => join(base, win))
      // chrome.exe on PATH may be either Chrome or Chromium.
      files.push(
        ...paths.map((dir) =>
          join(dir, name === 'Edge' ? 'msedge.exe' : name === 'Chrome' ? 'chrome.exe' : 'chromium.exe'),
        ),
      )
    } else if (platform === 'darwin') {
      files = ['/Applications', join(home, 'Applications')].map((dir) =>
        join(dir, mac + '.app', 'Contents', 'MacOS', mac),
      )
    } else {
      files = ['/usr/bin', '/usr/local/bin', '/snap/bin', ...paths].flatMap((dir) =>
        linux.map((bin) => join(dir, bin)),
      )
    }
    return files.map((path) => ({ source: 'system', name, path }))
  })
}

function runnable(path) {
  try {
    if (!statSync(path).isFile()) return false
    accessSync(path, constants.X_OK)
    return true
  } catch {
    return false
  }
}

function installed(dir, legacy = false) {
  const filename = legacy ? 'runtime/browser.json' : 'browser.json'
  if (!existsSync(join(dir, filename))) return
  try {
    const manifest = JSON.parse(readFileSync(local(dir, filename), 'utf8'))
    if (!legacy && (manifest.platform !== process.platform || manifest.arch !== process.arch)) return
    if (!/^(?:runtime\/)?browser\/(?:chrome-headless-shell|headless_shell)(?:\.exe)?$/.test(manifest.path)) return
    return { source: 'offline', name: 'Chromium Headless Shell', path: local(dir, manifest.path) }
  } catch {
    // A damaged optional installation must not prevent use of a working system browser.
  }
}

export function candidates({ override = process.env.JDS_BROWSER, system = systemBrowsers(), skill = root } = {}) {
  const entries = [
    override && { source: 'explicit', name: 'JDS_BROWSER', path: resolve(override) },
    ...system,
    installed(resolve(skill, '..', 'jds-figure-chromium')),
    installed(skill, true),
  ]
  const seen = new Set()
  return entries.filter((entry) => {
    if (!entry) return false
    const key = process.platform === 'win32' ? entry.path.toLowerCase() : entry.path
    if (seen.has(key)) return false
    seen.add(key)
    return runnable(entry.path)
  })
}

export function browserError(failed = []) {
  const failures = failed.length ? ' 启动失败的浏览器 / Launch failures: ' + failed.join(', ') : ''
  return Object.assign(
    new Error(
      '没有可用的渲染浏览器。请指定 JDS_BROWSER，或将 ' +
        rendererArchive +
        ' 解压到 jds-figure 的上级目录。No usable browser. Set JDS_BROWSER or extract the offline package next to jds-figure.' +
        failures,
    ),
    { code: 'JDS_BROWSER_UNAVAILABLE' },
  )
}

export function executable() {
  const entry = candidates()[0]
  if (!entry) throw browserError()
  return entry.path
}
