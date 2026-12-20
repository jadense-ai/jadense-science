import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

const skillRoot = new URL('../skills/jds-figure/', import.meta.url)
export const PLOTFIG_RESOURCE_BASE = { kind: 'directory', path: fileURLToPath(skillRoot).replaceAll('\\', '/').replace(/\/$/, '') }
// Use Node on PATH. Desktop process.execPath can point to Electron.
export const PLOTFIG_CLI = 'node "' + PLOTFIG_RESOURCE_BASE.path + '/scripts/jds-figure.mjs"'
const PLOTFIG_DSH = [
  '在 DSH 中使用随插件安装的 jds-figure 绘图。命令前缀为 ' + PLOTFIG_CLI + '，使用本机 Node.js 22.12+，无需另装技能。',
  '从当前项目根目录执行 context --json，续改前核对选中画板、版本和请求。使用 import 导入工作区 SVG。绘图库中的旧版插图仅可查看和下载。',
  '科研绘图侧栏由宿主启动同一工程的工作台，已有工作台时不要重复启动 serve，也不要把本机访问密钥写进会话。',
  '用 export --format svg 导出可编辑插图，在最终回复中链接实际导出的 SVG，如 [装置图](figures/setup.svg)，以及用户要求的其他文件。',
  '需要生成位图素材时调用 jadense_plotfig_generate。返回的 assetId 可直接用作项目图片图层，缺少时才用 asset --file 文件路径 --ai 导入。',
].join('\n')
export const PLOTFIG_HARNESS_POLICY = readFileSync(new URL('SKILL.md', skillRoot), 'utf8')
  .replace(/^---\r?\n[\s\S]*?\r?\n---\r?\n/, '')
  .replace(/用户希望看进度或使用交互界面时，[^。]+。已有服务沿用，未要求时不强制弹窗。/, '用户希望看进度时，引导其打开 DSH 的「科研绘图」侧栏。')
  .trim() + '\n\n## DSH 接入\n\n' + PLOTFIG_DSH
