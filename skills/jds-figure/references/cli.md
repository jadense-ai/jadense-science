# 独立运行

将对应系统发行目录复制到宿主的 skills/jds-figure 位置。Windows 使用 `<技能根>\scripts\jds-figure.cmd`，macOS 与 Linux 使用 `<技能根>/scripts/jds-figure`。下文用 `jds-figure` 代表该绝对路径。默认使用当前目录，可在任一命令上附加 `--project "科研项目路径"` 和 `--json`。输入文件相对于命令工作目录。主包自带 Node.js。运行 `browser --json` 诊断无头渲染。按 `--browser` 或 `JDS_BROWSER` 指定路径、系统 Edge/Chrome/Chromium、同级离线包的顺序查找。若无法启动，请按提示解压匹配平台的渲染包，详见[安装说明](../README.md)。运行时不会下载浏览器。无界面机器使用 `serve`，本地桌面用 `serve --open`，只向项目拥有者展示带随机密钥的本地 URL。关闭服务用 Ctrl+C。

```sh
jds-figure context --json
jds-figure init
jds-figure index --file data --json
jds-figure plan --file brief.json --json
jds-figure plan --file outline.json --version 1 --reason "说明阅读顺序与证据" --json
jds-figure plan --json
jds-figure gallery --journal "Nature Physics" --query droplet --json
jds-figure gallery pmc10185467-fig1 --json
jds-figure templates
jds-figure templates --discipline "Physics & Optics" --json
jds-figure templates rgbd-grasp
jds-figure journals nature
jds-figure conferences icml --publication-stage review --json
jds-figure propose --brief "Wetting front" --data measurements.csv --journal nature
jds-figure serve --open
jds-figure choose --id DRAFT --reason "以时间为共同横轴"
jds-figure inspect --id FIGURE
jds-figure render --id FIGURE
jds-figure check --id FIGURE --fix
jds-figure review --id FIGURE --version 3 --file review.json
jds-figure reply --id NOTE --reason "已按反馈调整并核对"
jds-figure export --id FIGURE --format svg,pdf,png,tiff,zip --dpi 600
```

用 `gallery` 浏览[期刊样例库](../assets/gallery/README.md)。`--journal` 匹配期刊全名，`--query` 可检索论文题名、作者、图题、年份或 DOI。按 ID 查看一张图时，`file` 指向本地 WebP，`source` 为原图链接。整图仅供参考，作者、许可与版权声明见各条记录。检索无需新建工程。

用 `journals --json` 或 `conferences --json` 查看[期刊索引](../journals/index.json)和[会议索引](../conferences/index.json)。查询、创建草稿或重新排版时使用索引中的 ID。会议还可用系列名，例如 `icml`。保存时会写入具体版本 `conf-icml-2026-main`。同一画板只能选择一种投稿目标。

```sh
jds-figure propose --template fourier-bench --conference icml --column single --json
jds-figure layout --id FIGURE --publication-stage final
jds-figure layout --id FIGURE --journal jacs --figure-type lineArt --column single --width 82
jds-figure layout --id FIGURE --journal ""
```

把 `FIGURE` 换成画板 ID。最后一行清除投稿预设。手动设置的 `--width` 单位为毫米，换目标、换阶段时保留。再次指定 `--column single` 或 `--column double` 可恢复按栏排版。未给出固定栏宽时会保留现有宽度，按已知范围提示复核。

查询结果中的 `stages` 列出可选阶段，首项为默认值。`--publication-stage review` 或 `final` 选择送审或终稿要求，工程进度仍用 `stage` 命令维护。分图种的分辨率见 `resolution.byType`（含下限）或 `resolution.greaterThan`（严格高于），`--figure-type` 使用所列键名，例如 `lineArt` 或 `color`。查阅 `rules`、`sources` 和 `checkedAt` 核对适用条件和原文。未核实的政策需人工确认。

从[可编辑教学模板](../templates/README.md)选择练习图。`templates --discipline` 接受目录中的学科 ID、中英文全名，例如 `physics`、`物理与光学` 或 `"Physics & Optics"`。用 `templates fourier-bench` 核对图注和图源，再用 `propose --template fourier-bench --language zh` 在工程中创建可重绘的教学画板。

索引、规划及核对记录的参数和完整示例见[规划与协作](planning.md)。版本号请从当前工程读取，规划和每块画板分别计数。工作台直接保存的资料与大纲会创建新的规划版本，所有绘制命令仍可独立运行。

- `stage editing` 等阶段持久化。`propose --file drafts.json` 接受三个完整画板组成的 JSON 数组。`propose --template image-data --language zh` 只用于创建可研究的样例。`choose --id A --from B --layers layer1,layer2` 选用 A 并以 B 的对象合并同名层。三稿继续保留。新一轮 propose 不覆盖上轮。
- `import --file figure.svg --source draw.py --data input.csv`、`import --file scene.mjs`、`import --file sample.glb` 或导入画板 JSON。`asset --file texture.png` 返回工程相对路径。`render --layers id1,id2` 单独渲染选区。`edit --id ID --version 3 --file changes.json --ai` 只提交 Agent 的改动。人工编辑省略 --ai。
- `redraw --data new.csv` 重跑既有可信单文件 JS 生成器。`redraw --file updated-board.json --source draw.R --data new.csv` 归档外部脚本及其新输出。`graphical-abstract` 含单栏与双栏两种构图，换栏后核对各面板顺序及手动偏移。未提供相应构图的模板只调整物理尺寸、面板编号和印刷样式，按检查结果重排拥挤区域。`layout --journal nature --column single` 或 `layout --width 150` 重新排版并另存版本。`check --fix` 尝试调整印刷字号、线宽、可移动的越界文字。其余问题依报告处理。`history` 列举版本。`restore --version 2` 或 `restore --version 分支文件名 --derive`。
- `export --format tiff --gray --dpi 600` 为灰度 LZW，默认 RGB 合并白底。PNG、SVG 可用 `--transparent`。`export --format glb --layer holder` 导出场景。`export --format zip` 包含完整 .jds-figure 及历史和原始素材，缓存可重建。解压到新目录后从新目录运行 context。工程包含原始数据和提示词，分享前核对授权。
- 源码开发在本目录使用 Node 22.12+，`npm ci`、`npm test`、`npm run release -- <全新输出目录>`。另行执行 `npm run release:chromium` 可打包由 `JDS_HEADLESS_SHELL` 指定的本地渲染器。发行包执行 `runtime/node --test tests/*.test.mjs`，Windows 使用 node.exe。在目标平台本机打包。Linux 需要 Chromium 的系统共享库。

## RGB-D 机器人抓取案例

从已构建的源码根目录运行 `node scripts/example.mjs "../rgbd-grasp-demo"`。发行包使用 `./runtime/node`，Windows 使用 `.\runtime\node.exe`。目标目录须尚未创建。末尾可加 `en` 切换规划和候选稿的语言，两种方式都保留双语成图。用 `jds-figure serve --project "../rgbd-grasp-demo"` 打开工作台。

只练习一张图时，在当前工程用 `jds-figure propose --template rgbd-grasp --language zh`。从[组图源码](../templates/atlas/grasp.js)查看两路编码器、交叉注意力、查询解码和三个预测头，从 [Three.js 源码](../templates/atlas/grasp-cell.mjs)查看齿轮、夹爪和工位。彩色与深度视图共用相机参数，改视角时同步调整。图中的 224 × 224 是网络输入尺寸。特征格和候选评分仅示意。

单独导出工位用 `jds-figure export --id FIGURE --format glb --layer grasp-cell`，夹爪特写用 `--layer grasp-grip`。保留工程 ZIP 可继续修改场景和网络图层。
