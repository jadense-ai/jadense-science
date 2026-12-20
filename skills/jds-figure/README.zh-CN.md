<p align="center">
  <img src="studio/jadense-logo.svg" width="64" alt="攻玉学术">
</p>

<h1 align="center">JDS Figure</h1>

<p align="center">
  <strong>让 AI 帮你画科研插图，细节由你来改。</strong><br>
  给出数据，先看三种构图，再在浏览器里改标注、调曲线。导出后还能接着改。
</p>

<p align="center"><a href="README.md">English</a> · <strong>简体中文</strong></p>

<p align="center">
  <a href="https://jadense-ai.github.io/jds-figure/?zh">项目首页</a> ·
  <a href="#快速开始">上手</a> ·
  <a href="#实机演示">演示</a> ·
  <a href="#样例展示">样例</a> ·
  <a href="#安装指南">安装</a> ·
  <a href="#导出文件">导出</a> ·
  <a href="#常见问题">常见问题</a>
</p>

[![JDS Figure 工作台。左侧是三份候选稿，中间是机器人抓取工位与神经网络五联图，右侧是可单独修改的图层](assets/readme/zh/canvas.png)](assets/readme/zh/canvas.png)

*上图为 [RGB-D 视觉引导的机器人抓取](templates/rgbd-grasp/zh.svg)。工位、齿轮和夹爪由 [Three.js](templates/atlas/grasp-cell.mjs) 建模，[神经网络架构](templates/atlas/grasp.js)可分层编辑。图像来自渲染，评分与抓取位姿仅供教学示意。[查看图注和来源](templates/rgbd-grasp/guide.json)。*

## 快速开始

JDS Figure 是一项可以装进 AI 助手的科研绘图技能。你在对话里说清楚想画什么，再打开本机浏览器里的工作台看图、改图。**整个过程不需要自己写代码。**

1. 按[安装指南](#安装指南)装好技能，在 AI 助手里打开研究项目文件夹。
2. 把实验数据和论文初稿放进去，告诉助手要用哪些文件、想让读者看出什么。
3. 把下面这段话发给助手，换成自己的研究问题就能用。

> 请用 jds-figure 根据我的实验数据和论文初稿，画一张组图，说明材料结构与性能之间的关系。缺少的数据请标出来。打开工作台，先让我看三种构图，等我选好再继续。

**手边没有数据？** 让助手在新文件夹里打开工作台。进入「正式绘制 → 模板」，选择「RGB-D 视觉引导的机器人抓取」。点选图 **e** 的「夹爪开度」，在右侧「文字」里修改，按回车键。再点「导出 → PNG → 保存到 figures/」，就能得到自己的第一张图。

| 你可以这样说 | 你会看到 |
| --- | --- |
| “把两组数据随时间的变化画在一起，保留表里的单位。” | 两条曲线、分组图例和带单位的坐标轴。 |
| “把这段摘要画成一张组会上能讲清楚的图。” | 依次呈现研究问题、方法和结果的图形摘要。 |
| “画出工位，让我看清相机与机械臂的位置。” | 可以在检查器里转动视角的三维装置图。 |
| “只把图 e 的开度标注改成深蓝色，其他地方保持原样。” | 只有指定的文字变色，连线和其他子图保持原样。 |
| “按目标期刊的双栏宽度排版，帮我找出印出来可能看不清的地方。” | 调整后的组图和需要按实际尺寸核对的项目。 |

## 实机演示

**机械臂怎样根据彩色图和深度图选择抓取齿轮的位姿和开度？** 下面用同一个教学工程，演示从研究问题到成图的过程。截图均来自本地工作台，点击可放大。

### 1. 先想好每张子图要讲什么

在「资料整理」里说明数据从哪来、能说明什么，再到「绘图规划」看阅读顺序。上排看工位、同一视角下的彩色图与深度图、夹爪特写。中排跟着两路特征读到交叉注意力模块，下排看解码器怎样给出 8 个候选抓取，再按评分选出一组位姿和开度。

[![绘图规划列出了上排三幅实物视图和下方两排网络架构，每张子图都能关联资料并注明要核对的细节](assets/readme/zh/outline.png)](assets/readme/zh/outline.png)

### 2. 对照三稿，选一张接着画

方案 **B** 单独展开网络，方便追踪注意力和残差连接。方案 **C** 放大工位和夹爪，便于查看接触位置。这里选 **A**，读者能把相机视图对应到两路输入，也能把开度预测对应到夹爪特写中的 *w*。点「选用此稿」进入画布。

[![初稿方案并排展示三种构图，每稿附有选用理由、取舍和选稿按钮](assets/readme/zh/drafts.png)](assets/readme/zh/drafts.png)

### 3. 只改一处标注

在「正式绘制」里点选图 **e** 的「夹爪开度」。我们把它改成「开度 w」，文字调成蓝色，字号调到 16。评分和位姿分支保持不变。

[![放大后的图 e 选中了开度标注，右侧检查器显示文字、字号和颜色](assets/readme/zh/edit.png)](assets/readme/zh/edit.png)

### 4. 看看印出来的字号是否合适

点「质量检查 → 运行检查」。这次的 `font-pt` 提示指向刚刚改过的开度标注。按 183 毫米宽度印刷时，这张画布上的字号 16 相当于约 7.4 磅。调到 15 再检查，就落在[示例所选期刊的字号范围](journals/nature.json)内了。投稿前还要按实际印刷尺寸读一遍图，核对期刊最新要求。

[![质量报告提示使用了教学示例，并标出字号超出范围的开度标注](assets/readme/zh/quality.png)](assets/readme/zh/quality.png)

### 5. 导出成稿，留好可继续修改的工程

复查后还剩一项教学示例提醒。正式使用前，请用真实的相机标定、网络定义和抓取记录替换示意内容。「最终成稿」里可以一起查看图注、版本和已导出的文件。想继续改，点「打开画板」即可。

[![最终成稿页显示第 3 版图件、图注、待核对事项和导出文件](assets/readme/zh/delivery.png)](assets/readme/zh/delivery.png)

## 样例展示

**[浏览 1000 张期刊样例](assets/gallery/README.md)**，选自 14 本期刊的 569 篇论文。每张都是一幅完整的论文配图截图，保留原始语言和排版，无需分图层。点击图片可放大，点击署名可查看论文。在工作台「正式绘制 → 模板 → 浏览期刊样例库」中可按期刊、题名、作者或 DOI 检索。

| 石英增强光声光谱装置 | 人类激酶的磷酸化位点基序树 |
| --- | --- |
| [![石英增强光声光谱装置](assets/gallery/light/pmc10957990-fig1.webp)](assets/gallery/light/pmc10957990-fig1.webp) | [![人类激酶的磷酸化位点基序树](assets/gallery/nature/pmc9876800-fig2.webp)](assets/gallery/nature/pmc9876800-fig2.webp) |
| [Jiapeng Wang 等 · *Light: Science & Applications* · 2024 · 图 1](https://doi.org/10.1038/s41377-024-01425-1) | [Jared L. Johnson 等 · *Nature* · 2023 · 图 2](https://doi.org/10.1038/s41586-022-05575-3) |
| **超疏水表面液滴冻结过程** | **脂质膜上可重构的 DNA 筏** |
| [![超疏水表面液滴冻结过程](assets/gallery/nature-physics/pmc10185467-fig1.webp)](assets/gallery/nature-physics/pmc10185467-fig1.webp) | [![脂质膜上可重构的 DNA 筏](assets/gallery/nature-materials/pmc11790494-fig1.webp)](assets/gallery/nature-materials/pmc11790494-fig1.webp) |
| [Henry Lambley 等 · *Nature Physics* · 2023 · 图 1](https://doi.org/10.1038/s41567-023-01946-3) | [Sisi Fan 等 · *Nature Materials* · 2025 · 图 1](https://doi.org/10.1038/s41563-024-02075-9) |
| **图聚类与神经脉冲分类** | **禾本科植物比较基因组分析** |
| [![图聚类与神经脉冲分类](assets/gallery/nature-methods/pmc11093732-fig2.webp)](assets/gallery/nature-methods/pmc11093732-fig2.webp) | [![禾本科植物比较基因组分析](assets/gallery/elife/pmc9462846-fig3.webp)](assets/gallery/elife/pmc9462846-fig3.webp) |
| [Marius Pachitariu 等 · *Nature Methods* · 2024 · 图 2](https://doi.org/10.1038/s41592-024-02232-7) | [John T Lovell 等 · *eLife* · 2022 · 图 3](https://doi.org/10.7554/eLife.78526) |

**版权与下架**　期刊样例图片的版权全部归原论文作者所有，JDS Figure 不主张这些图片的版权。收录依据为 [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)。截图以 WebP 保存，过大的图按比例缩小。项目的 AGPL 许可不适用于这些图片。再次使用时，请核对原文中的第三方材料说明，保留作者署名、原文出处和许可链接，并注明改动。[查看逐图来源和版权声明](assets/gallery/index.json)。

如有疑问、发现署名有误，或认为图片侵犯了您的权益，欢迎[联系维护者，申请更正或下架](https://github.com/jadense-ai/jds-figure/issues/new)。请提供论文 DOI、图号或样例链接，方便我们核实处理。

需要练习分层编辑时，可使用单独保留的 [45 组双语教学模板](templates/README.md)。这些模板不计入 1000 张期刊样例。

## 安装指南

### 让 AI 助手帮你安装

准备一个支持本地技能、能读写文件和运行程序的 AI 助手。用它打开已解压的 JDS Figure 文件夹。如果你是从 GitHub 仓库开始，可以先点「Code → Download ZIP」下载并解压源码。然后把这段话发给助手。

> 请把当前文件夹里的 jds-figure 安装为你可以使用的技能。先读 SKILL.md。如果有自带的运行环境就直接用。如果是源码，请检查 Node.js 是否为 22.12 或更新版本，安装依赖并构建。确认绘图所需的浏览器可以启动后，在一个新建的练习文件夹里打开工作台，把本机链接发给我。

页面上能看到从「资料整理」到「最终成稿」的六个步骤，就可以开始了。顶部的「中文」或「EN」可以切换界面语言。准备正式绘图时，让助手在你的研究项目文件夹里重新打开工作台。

### 使用打包好的发行版

如果手头已有发行包，请按电脑系统和处理器选择对应的 ZIP。主包自带 Node.js、编辑器和样例。

| 电脑 | 发行包示例 |
| --- | --- |
| Windows，Intel 或 AMD 64 位处理器 | `jds-figure-win32-x64.zip` |
| Mac，Apple 芯片 | `jds-figure-darwin-arm64.zip` |
| Linux，Intel 或 AMD 64 位处理器 | `jds-figure-linux-x64.zip` |

完整解压 `jds-figure` 文件夹。需要 AI 协作时，把整个文件夹放入助手的技能目录，让它能找到 `jds-figure/SKILL.md`。也可以单独打开工作台。绘图时需要 Edge、Chrome、Chromium 或下方介绍的离线渲染包。

<details>
<summary>自己在 Windows、macOS 或 Linux 上打开工作台</summary>

在**解压后的 `jds-figure` 文件夹**里打开终端。下面的命令会在旁边打开名为 `my-research` 的练习文件夹。要继续已有项目，把路径换成研究项目文件夹的完整路径。

**Windows PowerShell**

```powershell
.\scripts\jds-figure.cmd serve --project "..\my-research" --open
```

**macOS 或 Linux**

```sh
./scripts/jds-figure serve --project "../my-research" --open
```

使用期间保持终端运行。按 Ctrl+C 关闭服务。省略 `--open` 可以只显示本机链接，不弹出浏览器。请妥善保管这个链接。

</details>

<details>
<summary>体验完整的 RGB-D 机器人抓取教学工程</summary>

从解压后的发行包目录运行下面的命令。示例需要一个尚未创建的目标文件夹。

**Windows PowerShell**

```powershell
.\runtime\node.exe scripts/example.mjs "..\rgbd-grasp-demo"
.\scripts\jds-figure.cmd serve --project "..\rgbd-grasp-demo" --open
```

**macOS 或 Linux**

```sh
./runtime/node scripts/example.mjs "../rgbd-grasp-demo"
./scripts/jds-figure serve --project "../rgbd-grasp-demo" --open
```

[示例脚本](scripts/example.mjs)生成三份初稿，选用 A 稿，导出中英文 SVG、PDF、PNG 和彩色 TIFF，以及工位的 GLB 模型和工程 ZIP。默认用中文规划，生成命令末尾加 `en` 可使用英文。上方实机演示还修改了一次开度标注。[查看单图导入与模型导出方法](references/cli.md#rgb-d-机器人抓取案例)。

</details>

<details>
<summary>提示找不到绘图所需的浏览器怎么办？</summary>

可以使用 Edge、Chrome 或 Chromium。在发行包目录里，Windows 运行 `.\scripts\jds-figure.cmd browser --json`，macOS 或 Linux 运行 `./scripts/jds-figure browser --json`。这一步会尝试启动浏览器，不会创建工程。

指定了 `--browser "绝对路径"` 时优先使用该路径，未指定时读取 `JDS_BROWSER`。接着尝试系统浏览器和同级的离线渲染包，也兼容旧版 `runtime/browser.json`。程序不会自动下载浏览器。

在科研内网使用时，可提前备好主包和对应平台的 Chromium 离线包，解压到同一父目录，保留文件夹名称。Linux 还需要 Chromium 依赖的共享库和系统字体。

```text
Tools/
├── jds-figure/
│   ├── scripts/
│   └── runtime/
└── jds-figure-chromium/
    ├── browser.json
    └── browser/
```

</details>

## 导出文件

在画布上点「导出」，选好格式后点「保存到 figures/」。打开研究项目文件夹下的 `figures/` 就能找到文件。

| 格式 | 适合做什么 |
| --- | --- |
| **SVG** | 保留可编辑的文字和矢量线条，方便继续精修。 |
| **PDF** | 放进论文排版，或打印出来检查实际效果。 |
| **PNG** | 插入组会幻灯片，或发给合作者快速预览。 |
| **TIFF** | 按期刊要求的分辨率提交位图。 |
| **GLB** | 保存单个三维场景，例如抓取工位或夹爪特写。 |
| **ZIP** | 把原始素材和修改历史一起打包，留待下次继续编辑。 |

**分享工程 ZIP 前**，请检查里面的原始文件、提示词和历史版本。对方只需要看图时，发 PDF 或 PNG 即可。

## 常见问题

<details>
<summary>要单独注册账号、订阅 AI 或安装 DeepSeek Harness 吗？</summary>

本地工作台无需单独注册账号，也能脱离 DeepSeek Harness 使用。浏览模板、手动编辑和导出都可以在没有 AI 模型的情况下完成。需要 AI 协作时，沿用你的助手，登录和费用取决于所用服务。

</details>

<details>
<summary>研究数据存在哪里？断网还能用吗？</summary>

工作台只监听本机，工程保存在研究项目下的 `.jds-figure/`。绘图时使用独立的临时浏览器环境，禁用页面网络访问。准备好本地渲染环境后，可以离线编辑和导出。AI 助手和可选的生图服务各有数据处理规则，使用未发表资料前请先确认。

</details>

<details>
<summary>已有的论文插图还能改吗？</summary>

可以请助手导入 SVG，单独修改其中支持解析的元素。PNG 和 JPEG 是整张图片。要改其中一条数据曲线，最好提供原始数据或绘图源文件。编辑器一次显示一幅图，使用顶部列表切换图件。按 `0` 适应页面，按 `1` 显示实际大小，按 Ctrl+Z 或 Cmd+Z 撤销修改。

</details>

<details>
<summary>怎么给 AI 留修改意见？下次怎么接着画？</summary>

点「反馈」保存留言，再回到对话里请助手读取工程、继续修改。助手下次查看工程时才能读到留言。下次绘图时，重新打开同一个研究文件夹，或把工程 ZIP 解压到新文件夹后打开。遇到别人发来的工程，先检查绘图脚本，再决定是否让助手用 `redraw` 重新运行。

</details>

<details>
<summary>AI 生成的示意图可以用于投稿吗？</summary>

用原始观测支持研究结论，在图注里区分模拟结果和示意图。生图功能取决于助手或另行配置的服务。投稿前请确认素材授权、期刊现行政策和披露要求。科学结论和证据仍需作者核对。

</details>

## 期刊与会议绘图规范

在研究简报或画板中输入刊名、会议名或简称，可选择 [120 个期刊配置](journals/index.json)（119 本期刊及 1 个 IEEE Transactions 通用配置）和 [24 个计算机会议配置](conferences/index.json)，包括 NeurIPS、ICML、CVPR、ACL、CHI、SIGGRAPH 等。工程会保存具体届次。有分阶段或分图种要求时，可进一步选择送审、终稿和图件类型。

有明确栏宽时可一键套用。指南只规定范围时，画板保留当前宽度，检查时会提示超出范围的情况。投稿前可从界面打开官方指南，复核含图注高度、AI 图像披露等条件。用法见[命令行示例](references/cli.md)。

## 更多资料

[技能说明](SKILL.md) · [规划与协作](references/planning.md) · [图层与续改](references/editing.md) · [命令行](references/cli.md) · [期刊索引](journals/index.json) · [期刊配置结构](journals/schema.json)

<details>
<summary>从源码构建、测试与打包</summary>

在仓库根目录使用 Node.js 22.12 或更新版本，并准备本地浏览器。

```sh
npm ci
npm run build
node scripts/jds-figure.mjs browser --json
node scripts/jds-figure.mjs serve --project "../my-research" --open
```

- 运行 `npm test` 执行测试。运行 `npm run build:site` 后，打开 `site/index.html` 浏览本地展厅。
- 用 `node scripts/jds-figure.mjs gallery --journal "Nature Physics" --query droplet --json` 检索[期刊样例库](assets/gallery/README.md)。查看单图及其来源可运行 `node scripts/jds-figure.mjs gallery pmc10185467-fig1 --json`。
- 用 `node scripts/jds-figure.mjs templates --discipline "生命科学" --json` 筛选[教学模板](templates/index.json)。用 `node scripts/jds-figure.mjs propose --project "../my-research" --template pollination --language zh` 新建一张练习图。运行 `node scripts/templates.mjs` 可重建全部模板，需逐项复核两种语言的排版报告。
- 在目标平台原生构建。`npm run release` 仅打主包。缺少 Node.js 许可证时，用 `JDS_NODE_LICENSE` 指定与构建版本匹配的许可文件。打离线渲染包时，准备包含许可声明、允许分发的完整 Chromium Headless Shell 目录，设置 `JDS_HEADLESS_SHELL` 指向可执行文件，运行 `npm run release:chromium`。
- 备好依赖后，两种包均可离线构建。ZIP 输出到 `dist-release/`，展开目录为 `dist-release/<platform>-<arch>/`。已有构建会保留。追加 `-- <全新暂存目录>` 可指定其他目录，ZIP 输出到该目录的上一级。
- 在解压后的主包目录运行 `./runtime/node --test tests/*.test.mjs` 验证，Windows 使用 `.\runtime\node.exe --test tests/*.test.mjs`。

</details>

## 欢迎共建

绘图时遇到问题，或对工作流程有改进想法，欢迎[提交 Issue](https://github.com/jadense-ai/jds-figure/issues)。反馈故障时，请附上复现步骤、操作系统和 Node.js 版本，并使用可以公开分享的示例。

欢迎通过 [Pull Request](https://github.com/jadense-ai/jds-figure/pulls) 贡献代码、文档、翻译、[科研图件模板](templates/README.md)和[期刊配置](journals/index.json)。新增模板时，请附上可编辑源文件、图注和数据来源。更新期刊配置时，请附上期刊官方指南链接。

JDS Figure 源自 [Jadense Science 攻玉科研](https://github.com/jadense-ai/jadense-science) 的科研绘图模块，由[攻玉学术](https://jadense.cn/)维护。[GitHub 组织](https://github.com/jadense-ai) · [AGPL-3.0-only 许可](LICENSE)。发行包附带第三方组件的许可声明。

## 友情支持

感谢 [LINUX DO](https://linux.do/) 社区对开源项目的支持。
