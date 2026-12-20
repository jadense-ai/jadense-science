// 复用 DSH 页面内的 React，按官方客户端模块格式打包设置面板、主面板与保活学术阅读器（内嵌 PDF.js Worker 源码）。
import './skills/jds-figure/scripts/build.mjs'
import { build } from 'esbuild'
import { copyFile, readFile } from 'node:fs/promises'

const { name: packageName } = JSON.parse(await readFile(new URL('./package.json', import.meta.url), 'utf8'))

// 随宿主交付固定源码的 MIT 检索核心、解包器、XML 解析器与离线 PDF 引擎，使插件安装无需再联网解析 npm 包。
await build({
  entryPoints: {
    scholar: 'vendor/scholar/src/index.ts',
    zip: 'fflate',
    xmldom: 'vendor/xmldom-esm.js',
    'pdf-node': 'vendor/pdf-runtime-node.js',
  },
  outdir: 'dist',
  format: 'esm',
  platform: 'node',
  external: ['../dist/xmldom.js'],
  bundle: true,
  target: 'node22',
})

await build({
  entryPoints: ['src/client.jsx'],
  outfile: 'dist/client.js',
  bundle: true,
  format: 'cjs',
  platform: 'browser',
  external: ['react', '@deepseek-ai/*'],
  loader: { '.css': 'text', '.min.mjs': 'text' },
  banner: { js: `window.__ModuleLoader__.load({id:${JSON.stringify(packageName)},factory:(require)=>{const module={exports:{}}; const exports=module.exports;` },
  footer: { js: 'return module.exports;}});' },
})

// 发布包随附已打包第三方依赖的许可声明。
await Promise.all(['fflate', '@xmldom/xmldom', 'pdfjs-dist', 'svgpath', 'marked'].map(name =>
  copyFile('node_modules/' + name + '/LICENSE', 'dist/LICENSE-' + name.split('/').pop() + '.txt')))

// 保留旧版插图预览和下载所需的中英文字体。
for (const [source, filename] of [
  ['node_modules/@embedpdf/fonts-sc/fonts/NotoSansHans-Regular.otf', 'NotoSansHans-Regular.otf'],
  ['node_modules/@embedpdf/fonts-sc/fonts/NotoSansHans-Bold.otf', 'NotoSansHans-Bold.otf'],
  ['node_modules/@embedpdf/fonts-sc/LICENSE', 'LICENSE-noto.txt'],
  ['vendor/LICENSE-resvg.txt', 'LICENSE-resvg.txt'],
]) await copyFile(source, 'dist/' + filename)
