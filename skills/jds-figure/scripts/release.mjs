import {
  chmodSync,
  closeSync,
  copyFileSync,
  cpSync,
  createReadStream,
  existsSync,
  lstatSync,
  mkdirSync,
  openSync,
  readdirSync,
  readFileSync,
  readlinkSync,
  renameSync,
  writeSync,
} from 'node:fs'
import { resolve, join, basename, dirname, relative, sep, isAbsolute } from 'node:path'
import { execFileSync } from 'node:child_process'
import { parseArgs } from 'node:util'
import { Zip, ZipDeflate } from 'fflate'
import { root, write } from '../engine/storage.js'

const { values, positionals } = parseArgs({ options: { chromium: { type: 'boolean' } }, allowPositionals: true })
if (positionals.length > 1) throw Error('Expected one optional staging directory.')
const platform = process.platform
const arch = process.arch
const target = platform + '-' + arch
const name = values.chromium ? 'jds-figure-chromium' : 'jds-figure'
const dest = resolve(positionals[0] || join(root, 'dist-release', target, name))
const output = join(positionals[0] ? dirname(dest) : join(root, 'dist-release'), name + '-' + target + '.zip')
if (existsSync(dest) || existsSync(output))
  throw Error('Choose a fresh output directory. Existing releases are preserved.')

async function mainPackage() {
  const nodeDir = dirname(process.execPath)
  const license = [process.env.JDS_NODE_LICENSE, join(nodeDir, 'LICENSE'), join(nodeDir, '..', 'LICENSE')].find(
    (p) => p && existsSync(p) && readFileSync(p, 'utf8').includes('Node.js is licensed'),
  )
  if (!license) throw Error('Set JDS_NODE_LICENSE to the LICENSE file for Node.js ' + process.version)
  await import('./build.mjs')
  const runtime = join(dest, 'runtime')
  mkdirSync(runtime, { recursive: true })
  for (const item of [
    'SKILL.md',
    'README.md',
    'README.zh-CN.md',
    'LICENSE',
    'assets',
    'engine',
    'templates',
    'scripts',
    'providers',
    'references',
    'journals',
    'conferences',
    'tests',
    'studio',
    'dist',
    'package.json',
    'package-lock.json',
  ]) {
    cpSync(join(root, item), join(dest, item), { recursive: true })
  }
  const node = join(runtime, platform === 'win32' ? 'node.exe' : 'node')
  copyFileSync(process.execPath, node)
  copyFileSync(license, join(runtime, 'LICENSE-node.txt'))
  chmodSync(node, 0o755)
  chmodSync(join(dest, 'scripts/jds-figure'), 0o755)
  for (const args of [['templates'], ['journals', 'nature'], ['conferences', 'icml']]) {
    execFileSync(node, [join(dest, 'scripts/jds-figure.mjs'), ...args, '--json'], {
      cwd: dest,
      env: { ...process.env, NODE_PATH: '' },
    })
  }
}

function rendererPackage() {
  const shell = process.env.JDS_HEADLESS_SHELL
  const binary =
    platform === 'win32'
      ? /^(?:chrome-headless-shell|headless_shell)\.exe$/
      : /^(?:chrome-headless-shell|headless_shell)$/
  if (!shell || !binary.test(basename(shell)) || !existsSync(shell) || !lstatSync(shell).isFile())
    throw Error('Set JDS_HEADLESS_SHELL to the executable in an unpacked Chromium Headless Shell distribution.')
  const executable = resolve(shell)
  const source = dirname(executable)
  if (!existsSync(join(source, 'icudtl.dat')) || !readdirSync(source).some((n) => /^LICENSE/i.test(n)))
    throw Error('The Chromium directory must contain its resources and license notices.')
  const rel = relative(source, dest)
  if (rel !== '..' && !rel.startsWith('..' + sep) && !isAbsolute(rel))
    throw Error('Keep the release directory separate from the Chromium distribution.')
  mkdirSync(dest, { recursive: true })
  cpSync(source, join(dest, 'browser'), { recursive: true, verbatimSymlinks: true })
  const path = 'browser/' + basename(executable)
  chmodSync(join(dest, path), 0o755)
  write(join(dest, 'browser.json'), { platform, arch, path })
}

// Store POSIX modes for the Node launcher, browser helpers and macOS symlinks.
// Stream large browser binaries instead of buffering the whole archive.
async function archive() {
  const temp = output + '.' + process.pid + '.tmp'
  const fd = openSync(temp, 'wx')
  try {
    const zip = new Zip((error, chunk) => {
      if (error) throw error
      let offset = 0
      while (offset < chunk.length) offset += writeSync(fd, chunk, offset, chunk.length - offset)
    })
    async function append(folder) {
      for (const child of readdirSync(folder).sort()) {
        const file = join(folder, child)
        const stat = lstatSync(file)
        if (stat.isDirectory()) {
          await append(file)
          continue
        }
        const entry = new ZipDeflate(name + '/' + relative(dest, file).split(sep).join('/'), { level: 5 })
        entry.os = 3
        entry.attrs = stat.mode << 16
        zip.add(entry)
        if (stat.isSymbolicLink()) entry.push(Buffer.from(readlinkSync(file)), true)
        else {
          for await (const bytes of createReadStream(file, { highWaterMark: 512 * 1024 })) entry.push(bytes)
          entry.push(new Uint8Array(), true)
        }
      }
    }
    await append(dest)
    zip.end()
  } finally {
    closeSync(fd)
  }
  renameSync(temp, output)
}
if (values.chromium) rendererPackage()
else await mainPackage()
await archive()
console.log(output)
