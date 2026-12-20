import { build } from 'esbuild'
import { cpSync, copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'

const root = fileURLToPath(new URL('../', import.meta.url))
const dist = join(root, 'dist')
const require = createRequire(import.meta.url)
mkdirSync(dist, { recursive: true })
const dir = (name) => {
  let p = dirname(require.resolve(name))
  while (!existsSync(join(p, 'package.json')) || JSON.parse(readFileSync(join(p, 'package.json'))).name !== name) {
    if (dirname(p) === p) throw Error('Package root missing for ' + name)
    p = dirname(p)
  }
  return p
}
for (const name of [
  'react',
  'react-dom',
  'scheduler',
  'svgpath',
  'three',
  'fflate',
  '@xmldom/xmldom',
  'csv-parse',
  'pngjs',
  '@embedpdf/fonts-sc',
]) {
  const path = dir(name)
  const license = ['LICENSE', 'LICENSE.md', 'LICENSE.txt'].find((n) => existsSync(join(path, n)))
  if (!license) throw Error('Missing license for ' + name)
  copyFileSync(join(path, license), join(dist, 'LICENSE-' + name.split('/').pop() + '.txt'))
}
for (const weight of ['Regular', 'Bold']) {
  const font = 'NotoSansHans-' + weight + '.otf'
  copyFileSync(join(dir('@embedpdf/fonts-sc'), 'fonts', font), join(dist, font))
}
copyFileSync(join(dir('@resvg/resvg-wasm'), 'index_bg.wasm'), join(dist, 'resvg.wasm'))
cpSync(dir('playwright-core'), join(dist, 'playwright'), { recursive: true })
// Export self-contained, readable generators into the project alongside their input data.
for (const [file, contents] of Object.entries({
  atlas: "export { default } from './templates/atlas/index.js'",
  samples: `import {buildTemplateArtboard} from './templates/plotfig-samples.js'
    export default function({board:b}){
      return buildTemplateArtboard(b.sampleTemplateId,b.paletteId,b.generatorId,undefined,b.sampleEdition)
    }`,
  hybrid: `import {hybrid} from './templates/hybrid.mjs'
    export default function({board:b,rows}){
      const [,scene,image]=b.files
      return hybrid(b.template,{scene,image,rows,language:b.language})
    }`,
}))
  await build({
    stdin: { contents, resolveDir: root },
    outfile: join(dist, file + '.mjs'),
    bundle: true,
    platform: 'neutral',
    format: 'esm',
    charset: 'utf8',
  })
for (const [name, contents, platform] of [
  [
    'plotfig-svg-runtime',
    'export {default as svgPath} from "svgpath";export {default as transformMatrix} from "svgpath/lib/transform_parse.js";export {initWasm,Resvg} from "@resvg/resvg-wasm"',
    'node',
  ],
  ['xmldom', 'export {DOMParser,XMLSerializer} from "@xmldom/xmldom"', 'neutral'],
  [
    'tools',
    'export {zipSync,unzipSync} from "fflate";export {parse} from "csv-parse/sync";export {PNG} from "pngjs"',
    'node',
  ],
  [
    'three',
    'export * as THREE from "three";export {GLTFLoader} from "three/addons/loaders/GLTFLoader.js";export {GLTFExporter} from "three/addons/exporters/GLTFExporter.js"',
    'browser',
  ],
  ['studio', 'import "./studio/app.jsx"', 'browser'],
]) {
  await build({
    stdin: { contents, resolveDir: root },
    outfile: join(dist, name + '.js'),
    bundle: true,
    platform,
    format: 'esm',
    // Include esbuild's fallback for browsers without Uint8Array.fromBase64.
    target: name === 'studio' ? 'es2022' : 'esnext',
    mainFields: ['module', 'main'],
    minify: true,
    define: { 'process.env.NODE_ENV': '"production"' },
    banner:
      platform === 'node'
        ? { js: "import {createRequire} from 'node:module';const require=createRequire(import.meta.url);" }
        : {},
  })
}
writeFileSync(join(dist, 'runtime.json'), JSON.stringify({ platform: process.platform, arch: process.arch }))
