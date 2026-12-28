<p align="center">
  <img src="./assets/logo.svg" width="80" height="80" alt="攻玉科研 Jadense Science 标志">
</p>

<h1 align="center">攻玉科研 · Jadense Science</h1>

<p align="center"><strong>在 DeepSeek Harness 里读论文、查原文出处、做可编辑科研配图</strong></p>

<p align="center">
  <a href="https://www.deepseek.com/harness/"><img src="https://img.shields.io/badge/DeepSeek_Harness-0.2.2--rc.3%20%7C%200.3.0--rc.4%20%7C%200.4.0--rc.1-0fa76e" alt="DeepSeek Harness ^0.2.2-rc.3 || ^0.3.0-rc.4 || ^0.4.0-rc.1"></a>
  <a href="https://github.com/jadense-ai/jadense-science/releases/latest"><img src="https://img.shields.io/github/v/release/jadense-ai/jadense-science?color=0fa76e" alt="GitHub Release"></a>
  <a href="./LICENSE"><img src="https://img.shields.io/badge/License-AGPL--3.0--only-475569" alt="AGPL-3.0-only"></a>
</p>

<p align="center">
  <strong>简体中文</strong> · <a href="./README.en.md">English</a>
</p>

<p align="center">
  <a href="https://github.com/jadense-ai/jadense-science/releases/download/v1.1.1/jadense-science-1.1.1.tgz"><strong>⬇️ 下载 v1.1.1 插件包 (.tgz)</strong></a> ·
  <a href="https://jadense-ai.github.io/jadense-science/">🌐 在线演示</a> ·
  <a href="#quick-start">⚡ 3 分钟上手</a> ·
  <a href="#可编辑论文图例">🎨 8 幅可编辑论文图例</a> ·
  <a href="https://jadense-ai.github.io/jadense-science/guide.html">📖 图文使用指南</a> ·
  <a href="https://github.com/jadense-ai/jadense-science/issues">💬 问题反馈</a>
</p>

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="./docs/readme/hero-banner-zh-dark.svg">
    <img src="./docs/readme/hero-banner-zh.svg" alt="攻玉科研主视觉：在 DeepSeek Harness 中核对论文原文出处并逐层编辑科研配图" width="100%">
  </picture>
</p>

**攻玉科研（Jadense Science）** 是为科研工作者与高校同学打造的 **DeepSeek Harness（DSH）** 本地科研插件。把课题 PDF 放进工作区，就能一边阅读做笔记、一边向 AI 提问并点击页码跳回原文核对数据，还能把实验结果整理成文字、箭头与曲线分层独立的矢量论文配图。**无需配置 Python 环境**，装好即可在本地工作区直接使用，论文与画板都保存在你的电脑硬盘里；平时打开普通代码项目写程序时插件会自动静默，互不打扰。

---

<a id="features"></a>

## 核心功能一览

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="./docs/readme/feature-panorama-zh-dark.svg">
    <img src="./docs/readme/feature-panorama-zh.svg" alt="攻玉科研四大日常科研场景：双栏论文轻松读、AI回答句句有出处、科研配图分层可改、查文献装技能开箱即用" width="100%">
  </picture>
</p>

| 日常科研痛点 | 普通网页聊天与拼图工具 | 攻玉科研（DeepSeek Harness 本地工作区） |
| --- | --- | --- |
| **核对文献数据** | AI 给出的数字不知道出自哪一页，得回 PDF 里手动搜索，容易漏看错漏 | 回答里的关键结论自带页码引用，悬停可看原句，点击直接跳到 PDF 对应段落；遇到无文字层的扫描页会主动提醒，不瞎编内容 |
| **修改论文配图** | 需要改字号、挪箭头或换一组新测数据 | 从回答打开分层 SVG，在编辑器点选标注和几何元素。也可以让 AI 用工作区脚本重画同一路径的源稿 |
| **兼顾日常写代码** | 全局科研提示词一直挂着，写普通工程代码时也占上下文、干扰回答 | 默认「自动」模式只在包含论文的课题目录中启用，平时写普通代码项目完全不注入额外提示词 |

- **个人总库与课题文献分开整理（6 级树形收藏夹与 AI 文献管理）**：常用文献可放入「全局文献库」跨课题复用，当前项目的文献放入「项目文献库」随课题归档；支持 PDF、BibTeX、RIS、CSL-JSON、CSV/TSV 混合导入、6 级树形收藏夹、双向无损同步与 `/jds-library`（`@文献管理`）AI 批量整理。阅读器同时提供 **PDF 原文**与**单栏阅读模式**（保留高清图表与规范三线表），四色划线高亮与 Markdown 读书笔记实时同步。[文献库指南 →](https://jadense-ai.github.io/jadense-science/guide.html#library) · [阅读与批注指南 →](https://jadense-ai.github.io/jadense-science/guide.html#reader)
- **论文全流程 13 项技能与零 Python 离线 Word 导出**：在对话输入 `/jds-` 即可调用从精读拆解（`/jds-xray`·`/jds-card`·`/jds-exemplar`）、选题开题（`/jds-ideate`·`/jds-proposal`）、起草润色（`/jds-write`·`/jds-polish`）、确定性核查（`/jds-refs`·`/jds-audit`·`/jds-check`）到模拟审稿与返修（`/jds-review`·`/jds-rebuttal`）的完整工作流；`/jds-docx` 可纯本地离线导出含双击可编辑 OMML 公式、三线表、4 套引文格式与高校封面模板的规范 Word（`.docx`）。[论文全流程指南 →](https://jadense-ai.github.io/jadense-science/guide.html#manuscript)
- **用 jds-figure 绘制论文插图**　输入 `/jds-figure`，在同一工程内整理资料、规划面板、比较草稿、编辑图层并核对期刊或会议规格。侧栏和对话共用画板、来源与版本记录。可导出 SVG、PDF、PNG、TIFF、三维场景 GLB 和可续改的工程 ZIP。[工作台指南](./skills/jds-figure/README.zh-CN.md)
- **25 源学术检索（含知网 / WoS）与开源科研技能**：输入 `/jds-search` 通过本机网络直连 19 个免密钥公开库与 4 个个人 Key 学术源，并支持通过本机浏览器复用校园网或登录态检索中国知网（CNKI）与 Web of Science；也可在「科研工坊」直接从 GitHub 安装开源科研技能。[25 源检索指南 →](https://jadense-ai.github.io/jadense-science/guide.html#search) · [科研工坊指南 →](https://jadense-ai.github.io/jadense-science/guide.html#workshop)
- **可选连接云端算力与课题迁移**：需要时可在设置中连接[攻玉中国站](https://jadense.cn)账号，直接使用账号下的对话与生图模型、个人云盘与论文收藏，或将云端研究课题完整下载到本地电脑继续推进（支持大文件断点续传）。不连接账号完全不影响所有本地功能。[课题迁移指南 →](https://jadense-ai.github.io/jadense-science/guide.html#migration) · [完整功能介绍 →](https://jadense-ai.github.io/jadense-science/features.html)

在对话中输入 `/jds-slides`，说明听众、时长和主要结果。技能会帮你安排讲述顺序，为每页选择论据和图表，并按学校或赛事的模板要求检查版式与可读性。制作 PowerPoint 文件时，DSH 可调用宿主内置的 `office-pptx` 技能。读取模板、制作可编辑的 PPTX、预览页面或导出 PDF 取决于当前会话启用的本地工具。[答辩演示指南 →](https://jadense-ai.github.io/jadense-science/guide.html#slides)

---

<a id="quick-start"></a>

## ⚡ 3 分钟上手

### 安装前准备

1. 安装 [DeepSeek Harness](https://www.deepseek.com/harness/)。攻玉科研 1.1.1 支持 `^0.2.2-rc.3 || ^0.3.0-rc.4 || ^0.4.0-rc.1`。
2. 绘图工作台使用同一台电脑上的 DSH 和浏览器。插件已包含 jds-figure 和依赖。命令行绘图需要 PATH 中可用的 Node.js 22.12 或更高版本，渲染需要本机 Edge、Chrome 或 Chromium，也可通过 `JDS_BROWSER` 指定浏览器。远程 Web Host 没有自动转发工作台端口。
3. **对话模型**：论文问答与脚本画图直接沿用你在 DSH 里已经配好的对话模型；如需 AI 生成位图插画，可在设置中填入你自己的 API 密钥（BYOK）或连接攻玉账号。

### 第一步：安装插件（桌面端 Desktop）

如果装过旧包 `@jadense/dsh-science`，请先按[升级步骤](https://jadense-ai.github.io/jadense-science/install.html#upgrade)移除旧包，再安装 `@jadense/science`。

通过 npm 安装公开发行版时，在 Windows 桌面端的「插件 → 添加插件」中输入 `@jadense/science@1.1.1`，安装后点「立即启用」。使用终端时，退出宿主后运行 `dsh plugin --profile desktop add @jadense/science@1.1.1`，完成后重新打开宿主。

也可下载安装包，保留原文件名，直接按下方步骤安装。[下载 jadense-science-1.1.1.tgz](https://github.com/jadense-ai/jadense-science/releases/download/v1.1.1/jadense-science-1.1.1.tgz)

**Windows 桌面端**

在 DSH 左侧栏打开 **「插件 → 添加插件」**。在 Windows 文件资源管理器中复制安装包的完整路径，粘贴到「包名或地址」并去掉两端引号，也可直接粘贴上方安装包的下载链接。点击「安装」，完成后点击 **「立即启用」**。

**使用终端安装（Windows / macOS）**

如果用终端安装，请先打开一次 DeepSeek Harness 桌面端，等主界面加载后完全退出。Windows 从系统托盘退出，macOS 按 `⌘Q`。在下载文件夹运行对应命令，等终端提示符重新出现，再打开 DSH。

**Windows PowerShell**

```powershell
dsh plugin --profile desktop add (Resolve-Path .\jadense-science-1.1.1.tgz).Path
```

**macOS 终端**

```sh
dsh plugin --profile desktop add "$PWD/jadense-science-1.1.1.tgz"
```

<details>
<summary><strong>使用本机 Web 版 · PowerShell 提示找不到 dsh · 从旧版升级 · 文件校验（点击展开）</strong></summary>

- **安装到本机 Web Host（Windows / macOS / Linux）**：下载同一个 `.tgz` 包，先停止正在运行的 Web Host，把上面命令里的 `--profile desktop` 改成 `--profile web` 执行，等命令结束后再重启 Web Host。如果平时用 `npx` 启动，请把命令开头的 `dsh` 换成 `npx @deepseek-ai/dsh@0.4.0-rc.1`。
- **Windows PowerShell 提示找不到 `dsh`？**：桌面版的命令行工具位于软件安装目录下的 `resources\runtime\cli\bin\dsh.cmd`。把命令开头的 `dsh` 换成 `& "C:\你的安装路径\resources\runtime\cli\bin\dsh.cmd"`，后面的参数保持不变即可。
- **从 `@jadense/dsh-science` 升级**：退出宿主，运行 `dsh plugin --profile desktop remove @jadense/dsh-science`（Web Host 改用 `--profile web`）。在原来的配置中安装并启用新版，继续使用原来的 `DSH_HOME`、个人文献库和工作区目录。
- **从早期内测版 `jadense-in-dsh` 升级**：如果之前装过旧版内测包，先运行 `dsh plugin --profile desktop remove jadense-in-dsh`（Web 版把 `desktop` 改为 `web`），再安装新版 `.tgz`。原有的文献库、高亮批注、画板和对话记录都会完整保留。
- **校验安装包完整性（SHA-256）**：把 [SHA256SUMS](https://github.com/jadense-ai/jadense-science/releases/download/v1.1.1/SHA256SUMS) 下载到同一目录。Windows PowerShell 运行 `(Get-FileHash -Algorithm SHA256 .\jadense-science-1.1.1.tgz).Hash` 比对结果；macOS 运行 `shasum -a 256 -c SHA256SUMS`；Linux 运行 `sha256sum -c SHA256SUMS`。也可打开 **[在线安装向导](https://jadense-ai.github.io/jadense-science/install.html)** 按系统一键复制命令。

</details>

### 第二步：读第一篇可查出处的论文

1. 在 DSH 中点击左侧栏 **「文献库」**，在顶部选择「全局个人文献库」或当前课题的工作区文献库。
2. 把任意可以正常选中文字的论文 PDF 拖进去，点击 **「打开学术阅读器」**，在右侧切换体验 **「原文」** 与单栏重排的 **「阅读模式」**。
3. 划选正文标上高亮，或在 **「笔记」** 里记几句要点；点击阅读器顶部的 **`@引用本篇`** 向 AI 提问，把鼠标停在或点击回答里的蓝色页码引用上，就能立即跳回原文对应段落核对。

### 第三步：做第一幅可编辑论文配图

- **打开绘图工作台**　在本机工作区打开对话，从「绘图库 → 打开绘图工作台」新建空白画板或浏览模板。工作台每次显示一幅图，从顶部列表切换。也可以从会话的「科研绘图」侧栏进入，点「在新窗口打开」扩大编辑区域。
- **用实验数据画图**　把 `measurements.csv` 放入工作区，发送「`/jds-figure` 请按 183 mm 双栏画均值曲线和误差带，用 7 pt 坐标字号，输出 `figures/mean.svg`」。在最终回复里点「打开插图」检查图层。选中要改的图层后，告诉 AI 要调整的范围或字号。
- **查看旧版插图**　在「绘图库 → 旧版插图」中选择插图和历史版本，可下载 PNG、SVG 或 PDF。旧版插图只读，原件保留在原目录。
- **分享工程前**　检查工程中保存的源数据、原图、脚本和生成提示词。工作台只监听本机回环地址，请勿公开带访问密钥的临时链接。

---

<a id="可编辑论文图例"></a>

## 界面预览与 8 幅可编辑论文图例

<p align="center">
  <img src="./docs/readme/workbench-showcase-zh.png" alt="攻玉科研在 DeepSeek Harness 中的实际界面：点击引用核对原文、修改科研配图、整理课题文献与安装科研技能" width="100%">
</p>

jds-figure 工作台提供 **8 类中英双语原创论文图例**，统一按学术期刊常见的 `183 mm` 双栏印刷宽度、面板字母 `8 pt`、常规标注 `5–7 pt` 排好版，直线、曲线与文字全部保留为可独立编辑的矢量图层。下面展示其中 4 幅，点击图片可查看清晰矢量原图，也可以去 **[在线图例展厅](https://jadense-ai.github.io/jadense-science/features.html#vector-gallery)** 切换中英文并查看逐面板说明：

<table>
  <tr>
    <td width="50%" valign="top">
      <a href="./docs/samples/zh/transport-section.svg"><img src="./docs/samples/zh/transport-section.svg" alt="机理剖面图：水如何穿过多孔陶板" width="100%"></a>
      <p align="center"><sub><strong>01 · 机理剖面图</strong>（多孔陶板毛细供水示意 · 196 个可编辑图层）</sub></p>
    </td>
    <td width="50%" valign="top">
      <a href="./docs/samples/zh/strategy-atlas.svg"><img src="./docs/samples/zh/strategy-atlas.svg" alt="分类对照图：同一屋面的三种被动降温策略" width="100%"></a>
      <p align="center"><sub><strong>02 · 分类对照图</strong>（三种屋面被动降温构造与温度曲线 · 388 个可编辑图层）</sub></p>
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <a href="./docs/samples/zh/ablation-compare.svg"><img src="./docs/samples/zh/ablation-compare.svg" alt="定量结果组合图：配对观测、深度剖面与置信带" width="100%"></a>
      <p align="center"><sub><strong>04 · 定量结果组合图</strong>（配对土柱观测、深度剖面与误差置信带）</sub></p>
    </td>
    <td width="50%" valign="top">
      <a href="./docs/samples/zh/thermal-storage-wheel.svg"><img src="./docs/samples/zh/thermal-storage-wheel.svg" alt="综述圆盘图：九扇区热储能介质与弧形文字排版" width="100%"></a>
      <p align="center"><sub><strong>08 · 综述圆盘图</strong>（九扇区热储能分类 · 可编辑弧形文字排版）</sub></p>
    </td>
  </tr>
</table>

<details>
<summary><strong>查看全部 8 类双语论文图例的适用场景与期刊版式参考（点击展开）</strong></summary>

| 图例类型 | 适用场景与内置示意内容（均为原创图形与模拟数据） | 期刊版式参考 |
| --- | --- | --- |
| **机理剖面图** | 展示材料内部结构与物理化学过程，如多孔陶板剖切、微孔弯月面与浸润前沿。 | *Nature Communications*，[被动辐射降温与取水，图 5](https://www.nature.com/articles/s41467-026-74110-z/figures/5) |
| **分类对照图** | 横向对比多种实验方案与实测曲线，如遮阳、通风与蒸发三种降温屋面及逐时温度。 | *Nature Reviews Clean Technology*，[建筑被动降温，图 1](https://www.nature.com/articles/s44359-026-00177-y/figures/1) |
| **实验流程图** | 串联从采样测量到数据校正的完整步骤，如探针扫描网格、原始高度场与残差分布。 | *Nature Photonics*，[压缩显微成像，图 1](https://www.nature.com/articles/s41566-026-01974-4/figures/1) |
| **定量结果组合图** | 多面板组合呈现实验统计结果，如配对观测、空间深度剖面、时间序列与置信区间。 | *Nature Climate Change*，[冠层与冻土气候反馈，图 3](https://www.nature.com/articles/s41558-026-02692-z/figures/3) |
| **闭环优化图** | 表达「实验测量 → 模型预测 → 下一轮采样」的迭代研究闭环。 | *Nature Synthesis*，[自驱动反应优化实验室，图 2](https://www.nature.com/articles/s44160-026-01053-0/figures/2) |
| **分支流程图** | 呈现带质量检查与分支判定的数据处理管线，如衍射环标定、全谱拟合与差谱核查。 | *Nature Communications*，[晶体结构解析，图 1](https://www.nature.com/articles/s41467-026-70035-9/figures/1) |
| **多尺度架构图** | 展示神经网络或算法模型结构及重建效果对比，如多尺度编码器、跳跃连接与高程剖线。 | *Nature Communications*，[Cross-Unet，图 9](https://www.nature.com/articles/s41467-026-73817-3/figures/9) |
| **综述圆盘图** | 在综述论文中按象限与扇区归纳学科体系，内置原生弧形文字排版。 | *Nature Reviews Clean Technology*，[电气化热储能，补充图 1，第 22 页](https://static-content.springer.com/esm/art%3A10.1038%2Fs44359-025-00131-4/MediaObjects/44359_2025_131_MOESM1_ESM.pdf#page=22) |

</details>

---

<a id="data-and-privacy"></a>

## 数据隐私与文件存储：未发表资料留在自己电脑里

| 使用方式 | 需要准备什么 | 数据去向与费用说明 |
| --- | --- | --- |
| **纯本地使用（默认）** | 无需额外配置 | PDF 文字解析、单栏重排阅读、高亮批注、读书笔记与 PNG / SVG / PDF 配图导出全部在你自己电脑上离线完成。公开文献检索、在线题录补全与 GitHub 技能下载仅由本机直连对应公开网站。 |
| **自备生图密钥（BYOK）** | 问答沿用你在 DSH 配好的对话模型；如需 AI 生图，可在「设置 → 图像模型」填入 OpenAI Images 兼容、火山方舟 Seedream 或 Google Gemini 密钥（默认模型在「设置 → 工具管理 → 科研绘图」设定） | API 密钥加密保存在系统凭据库中，不会明文暴露给界面或大模型；请求由本机直连你填写的服务商结算，且付费生图请求失败后**不会自动重试**，避免重复扣费。 |
| **可选连接攻玉账号** | 在「设置 → 连接攻玉」主动授权登录（目前开放[攻玉中国站](https://jadense.cn)） | 按你勾选的权限使用账号下的对话与生图模型、访问个人云盘与论文收藏、使用登录账号每日 10 次技能高速镜像，或将云端课题断点续传下载到本地。不登录对本地功能没有任何限制。 |

**本地文件默认保存在哪里（纯文本与标准格式，随时可备份迁移）：**

| 内容 | 默认保存目录 |
| --- | --- |
| 个人文献总库 | `$DSH_HOME/jadense/library/`（可在「设置 → 常规」改到你习惯的磁盘目录） |
| 课题目录内的论文、收藏夹与笔记 | `<课题目录>/papers/` 存 PDF 原件，`.jadense/papers/<id>/` 与 `.jadense/collections.json` 存题录、提取正文、高亮批注、Markdown 笔记与 6 级收藏夹 |
| 课题论文台账与个人范式库 | `<课题目录>/.jadense/paper-harness/` 存术语/证据/返修台账与精读卡，`$DSH_HOME/jadense/paper-harness/exemplars/` 存个人写作范式库 |
| jds-figure 工程与交付文件 | 工作区 `.jds-figure/` 与 `figures/`，其中 `figures/materials/` 存放生成素材 |
| 旧版插图（只读）与图像设置 | `$DSH_HOME/jadense/plotfig/` |
| 已安装的科研技能 | 当前课题 `.dsh/skills/` 或全局 `$DSH_HOME/skills/` |

---

<a id="architecture"></a>

## 从源码构建与技术细节

本项目已在 **Node.js 24.10.0** 与 **npm 11.6.1** 下完成独立构建验证。克隆仓库即可在本机完成编译、单元与站点契约测试并打出安装包，不依赖私有后端：

```sh
npm ci
npm test
npm pack
```

- `npm pack` 会在根目录生成可直接用 `dsh plugin add` 安装的 `jadense-science-1.1.1.tgz`。
- 新版 npm 包和 GitHub Release 附件都可下载后，更新 [官网公开发行配置](./tools/site-content/shared.mjs) 并运行 `npm run docs:build`，同步安装入口。
- 生成双语图文指南站（GitHub Pages `/docs`）可运行 `npm run docs:build`；更新 README 插图可运行 `node tools/build-readme-assets.mjs`。
- `npm run test:figure` 验证随包引擎。在有 Edge 的 Windows 上设置 `DSH_CLI_PATH` 指向 DSH 的 `lib/bin.js` 或设置 `DSH_DESKTOP_EXE`，运行 `node test/smoke.mjs --package ./jadense-science-1.1.1.tgz --plotfig-studio-only --oauth-only`，可隔离验证安装、画板重开和模拟账号连接。

<details>
<summary><strong>面向插件开发者的架构设计与 10 项受控 Agent 工具边界（点击展开）</strong></summary>

1. **按需激活科研提示**　科研模式依次检查会话开关、工作区 `.jadense/papers`、`jadense-research` 预设和默认设置。DSH 原生技能 `/jds-figure` 在绘图会话加载总则与分类指南，普通编程会话沿用宿主提示。包含文件路径与论文标题的动态提示使用 `interpolate: false`。
2. **开放五层本地论文存储**：每篇入库文献在 `.jadense/papers/<paperId>/` 下保存为人类与程序均可直接读取的文件：`meta.json`（标准题录与去重键）、`outline.json`（章节树、带归一化页内坐标的段落块 `blocks` 与三线表矩阵）、`fulltext.md`（按页锚定正文）、`annotations.jsonl`（四色批注）与 `notes.md`。未导入论文的普通文件夹不会生成隐藏目录。
3. **从成品回到画板**　插件根据当前工作区、导出记录和 SVG 内容识别 jds-figure 画板，打开最近保存的修订。同目录的同名预览也能关联 SVG。历史消息中的旧版插图链接打开只读预览。其他 SVG 保留为工作区文件，可用 `/jds-figure` 导入项目。

| 工具名称 | 核心职责 | 安全与权限边界 |
| --- | --- | --- |
| `jadense_paper_library` | 检索本地双域文献库、管理 6 级树形收藏夹、多格式导入、补挂 PDF、跨库同步与导出引文 | 仅限当前授权工作区或个人文献库（支持自动开放策略或 `/jds-library` 解锁）；禁止模型删除文献或读取任意系统路径 |
| `jadense_paper_read` | 按概览、页码范围、章节、全文搜索或批注分页读取论文 | 单次最多返回 8 页，附带 `jadense-cite://` 段落链接与扫描缺字页提示 `missingTextPages` |
| `queryScholar` | 检索 25 个学术来源（含 CNKI / WoS 本机浏览器检索规划与环境检测）并支持一键入库 | 走本机网络、加密个人 Key 或本机浏览器直连数据源，遵循各数据库自身访问与配额规则 |
| `jadense_paper_manuscript` | 维护课题术语/主张/返修台账、项目与全局写作范式库，并零 Python 离线导出原生公式 Word（`.docx`） | 严格限于当前授权工作区，严禁写入或覆写 `papers/` 目录下的原件 |
| `jadense_paper_audit` | 执行 12 轴一致性与统计规范扫描、引文与 DOI 核查、双盲匿名与返修三方同步预检 | 纯 Node 本地确定性审计，公网核验可关，不向外发送未发表手稿原文 |
| `jadense_plotfig_generate` | 通过攻玉或自备图像模型生成位图素材 | 返回工作区文件路径和工程 `assetId`。若归档失败，可直接导入已生成文件 |
| `jadense_search_skills` | 搜索公开开源科研技能目录与版本信息 | 只读查询公开目录元数据 |
| `jadense_install_skill` | 将指定技能安装到当前课题目录或全局目录 | 覆盖同名技能须经用户确认；高速 CDN 镜像登录后可用，每个北京时间自然日 10 次（与网站共用） |
| `jadense_cloud_files` | 浏览、上传与下载个人攻玉云盘文件 | 须用户主动登录授权，本地读写严格限制在授权工作区内 |
| `jadense_lab_resources` | 只读查询个人云端历史实验资源记录 | 须用户主动登录授权，仅支持只读查询（完整资料与附件可在网页端导出 ZIP） |

</details>

---

<a id="support"></a>

## 支持与鼓励

如果 **攻玉科研（Jadense Science）** 帮你省下了一点核对论文页码或调整配图版面的时间，欢迎在页面右上角点亮一颗 **Star ⭐**，或者把它分享给同课题组的师兄师姐、师弟师妹与同事。

如果你愿意请维护团队喝杯咖啡，也欢迎自愿赞赏支持本项目的长期开源维护：

- ☕ **[打开微信 / 支付宝赞赏说明页](./support/README.md)**（赞赏完全自愿，不是软件功能门槛，也不兑换任何模型额度、会员订阅或商业技术支持）。

## Star 增长趋势

<p align="center">
  <a href="https://www.star-history.com/#jadense-ai/jadense-science&Date">
    <picture>
      <source media="(prefers-color-scheme: dark)" srcset="https://api.star-history.com/svg?repos=jadense-ai/jadense-science&amp;type=Date&amp;theme=dark">
      <img alt="Jadense Science Star 增长趋势图" src="https://api.star-history.com/svg?repos=jadense-ai/jadense-science&amp;type=Date" width="100%">
    </picture>
  </a>
</p>

## 开源许可与问题反馈

- **开源协议与品牌说明**：本项目原创客户端代码采用 **[AGPL-3.0-only](./LICENSE)** 开源许可证，随包分发的第三方开源组件遵循各自原有许可（见 **[第三方声明](./THIRD_PARTY_NOTICES.md)**）。「攻玉」「攻玉科研」「Jadense Science」名称及「三鲸玉玦」图形标志受 **[品牌与商标政策](./BRAND.md)** 保护；界面设计规范见 **[DESIGN.md](./DESIGN.md)**。
- **问题反馈**：遇到安装或使用问题，欢迎前往 **[GitHub Issues](https://github.com/jadense-ai/jadense-science/issues)** 提交反馈，并附上你的操作系统、DSH 版本、插件版本、运行方式（`desktop` 或 `web`）及复现步骤（请勿在公开 Issue 中粘贴个人 API 密钥或未发表论文隐私内容）。
