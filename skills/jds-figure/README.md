<p align="center">
  <img src="studio/jadense-logo.svg" width="64" alt="Jadense">
</p>

<h1 align="center">JDS Figure</h1>

<p align="center">
  <strong>Draw scientific figures with AI. Edit the details yourself.</strong><br>
  Start with your data. Compare three drafts, edit labels and curves in your browser, and save a figure you can revise.
</p>

<p align="center"><strong>English</strong> · <a href="README.zh-CN.md">简体中文</a></p>

<p align="center">
  <a href="https://jadense-ai.github.io/jds-figure/">Project homepage</a> ·
  <a href="#quick-start">Quick start</a> ·
  <a href="#walkthrough">Walkthrough</a> ·
  <a href="#gallery">Gallery</a> ·
  <a href="#setup">Setup</a> ·
  <a href="#export">Export</a> ·
  <a href="#faq">FAQ</a>
</p>

[![The JDS Figure workspace with three drafts on the left, a five-panel figure on RGB-D robotic grasping in the center and editable layers on the right](assets/readme/en/canvas.png)](assets/readme/en/canvas.png)

*The [RGB-D grasping example](templates/rgbd-grasp/en.svg) combines a [Three.js model of a robot workcell](templates/atlas/grasp-cell.mjs) with an [editable neural network diagram](templates/atlas/grasp.js). The views are rendered. The grasp scores and pose are illustrative. [See the caption and sources](templates/rgbd-grasp/guide.json).*

## Quick start

JDS Figure is a skill for an AI assistant that can work with files on your computer. You describe the figure in chat and edit it in a local browser workspace. **You can do both without writing code.**

1. [Set up the skill](#setup) and open your research folder in your assistant.
2. Put your measurements and draft paper in that folder. Tell the assistant which files to use and what readers should notice.
3. Paste a request like this into the chat.

> Use jds-figure to show how the structure of my samples relates to their performance. Use my measurements and draft paper. Flag any missing data. Open the workspace, show me three layouts and wait for me to choose.

**No data handy?** Ask your assistant to open a new practice project. In **Canvas → Templates**, choose **RGB-D vision for robotic grasping**. Click **Jaw width** in panel **e**, edit **Label** in the right sidebar and press Enter. Choose **Export → PNG → Save to figures/** to save your first figure.

| Try asking | What to look for |
| --- | --- |
| “Plot both groups against time. Keep the units from my table.” | Two lines with a legend and labeled axes. |
| “Turn my abstract into one figure for a lab meeting.” | A visual sequence connecting the question, method and result. |
| “Show where the camera sits relative to the robot arm.” | A 3D view you can rotate in the inspector. |
| “Change only the jaw width label in panel e to dark blue.” | The label changes color. The arrows and other panels stay in place. |
| “Fit this to two columns and flag anything that will be hard to read.” | A resized figure and a list of items to check at print size. |

## Walkthrough

**How can a robot choose a grasp pose and jaw opening from color and depth images of a gear?** These screenshots follow one teaching project in the local workspace. Click any screenshot to enlarge it.

### 1. Decide what each panel should explain

In **Research brief**, identify the sources and what they can support. In **Figure plan**, check the reading order. The top row shows the robot workcell, two views from the same camera and a close-up of the gripper. The middle row traces both feature streams to the cross-attention block. The bottom row shows how the decoder scores eight candidate grasps and selects a pose and jaw opening.

[![Figure plan with three views above two rows of network modules and sources linked to individual panels](assets/readme/en/outline.png)](assets/readme/en/outline.png)

### 2. Compare three ways to tell the story

Draft **B** isolates the attention blocks and residual paths. **C** enlarges the workcell and gripper. We picked **A** so readers can connect the camera views to the two input branches and the predicted width *w* to the gripper. Click **Use draft** to open your choice on the canvas.

[![Three drafts side by side with a short explanation of what each shows and leaves out](assets/readme/en/drafts.png)](assets/readme/en/drafts.png)

### 3. Change a single label

In **Canvas**, click **Jaw width** in panel **e**. We changed it to “Width w”, made it blue and set **fontSize** to 16. The pose and score branches stayed in place.

[![Panel e enlarged with the width label selected and its text, size and color visible in the inspector](assets/readme/en/edit.png)](assets/readme/en/edit.png)

### 4. Check the figure at its final size

Choose **Quality → Run check**. Here, `font-pt` flags the label we just edited. When the figure is 183 mm wide, a font size of 16 on this canvas prints at about 7.4 pt. We lowered it to 15 and ran the check again to confirm the label fit the [selected journal profile](journals/nature.json). Always check the figure at print size and consult the journal’s current requirements.

[![The quality report flags the label size and the use of illustrative content](assets/readme/en/quality.png)](assets/readme/en/quality.png)

### 5. Save the figure and keep the project

One reminder remains after the second check. Replace the example content with your own camera calibration, network definition and grasp records. **Delivery** shows the caption, revision and exported files together. Use **Open canvas** to keep editing.

[![Delivery view for revision three with a caption, one reminder and links to the exported files](assets/readme/en/delivery.png)](assets/readme/en/delivery.png)

## Gallery

**[Browse 1,000 published figures](assets/gallery/README.md)** from 569 papers in 14 journals. Each screenshot preserves the complete figure in its original language and layout. Click an image to enlarge it or follow the credit to the paper. Search by journal, title, author or DOI in **Canvas → Templates → Browse journal figures**.

| Photoacoustic spectroscopy setup | Phosphorylation-site motif tree |
| --- | --- |
| [![Photoacoustic spectroscopy setup](assets/gallery/light/pmc10957990-fig1.webp)](assets/gallery/light/pmc10957990-fig1.webp) | [![Phosphorylation-site motif tree](assets/gallery/nature/pmc9876800-fig2.webp)](assets/gallery/nature/pmc9876800-fig2.webp) |
| [Jiapeng Wang et al. · *Light: Science & Applications* · 2024 · Fig. 1](https://doi.org/10.1038/s41377-024-01425-1) | [Jared L. Johnson et al. · *Nature* · 2023 · Fig. 2](https://doi.org/10.1038/s41586-022-05575-3) |
| **Freezing droplets on a superhydrophobic surface** | **Reconfigurable DNA rafts on lipid membranes** |
| [![Freezing droplets on a superhydrophobic surface](assets/gallery/nature-physics/pmc10185467-fig1.webp)](assets/gallery/nature-physics/pmc10185467-fig1.webp) | [![Reconfigurable DNA rafts on lipid membranes](assets/gallery/nature-materials/pmc11790494-fig1.webp)](assets/gallery/nature-materials/pmc11790494-fig1.webp) |
| [Henry Lambley et al. · *Nature Physics* · 2023 · Fig. 1](https://doi.org/10.1038/s41567-023-01946-3) | [Sisi Fan et al. · *Nature Materials* · 2025 · Fig. 1](https://doi.org/10.1038/s41563-024-02075-9) |
| **Graph-based spike clustering** | **Comparative genomics in grasses** |
| [![Graph-based spike clustering](assets/gallery/nature-methods/pmc11093732-fig2.webp)](assets/gallery/nature-methods/pmc11093732-fig2.webp) | [![Comparative genomics in grasses](assets/gallery/elife/pmc9462846-fig3.webp)](assets/gallery/elife/pmc9462846-fig3.webp) |
| [Marius Pachitariu et al. · *Nature Methods* · 2024 · Fig. 2](https://doi.org/10.1038/s41592-024-02232-7) | [John T Lovell et al. · *eLife* · 2022 · Fig. 3](https://doi.org/10.7554/eLife.78526) |

**Copyright and removal.** The paper authors retain copyright in the journal figures. JDS Figure claims no ownership of them. The gallery uses [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) figures, captured as WebP with large images scaled to fit. The project’s AGPL license does not cover these images. Before reuse, check the paper for third-party credits, cite the authors and original source, link the license and note any changes. [See individual sources and copyright notices](assets/gallery/index.json).

For questions, attribution corrections or concerns about infringement, please [contact the maintainers to request a correction or removal](https://github.com/jadense-ai/jds-figure/issues/new). Include the DOI, figure number or gallery link so we can review the request.

For layer editing, use the separate [45 bilingual teaching templates](templates/README.md). These are excluded from the 1,000 journal figures.

## Setup

### Ask your assistant to set it up

Use an assistant that supports local skills, file access and running programs. Open the extracted JDS Figure folder in it. If you only have the GitHub repository, use **Code → Download ZIP** and extract it first. Then send this message.

> Set up jds-figure from this folder as a skill for this assistant. Read SKILL.md. Use the bundled runtime if present. If this is the source code, check for Node.js 22.12 or later, install the dependencies and build it. Check that the renderer starts. Open the workspace in a new practice folder and give me the local link.

When you see the six steps from **Research brief** to **Delivery**, you're ready. Switch languages with **中文** or **EN** at the top. To work on your own data, ask the assistant to reopen the workspace in your research folder.

### Use a prebuilt package

If you have a release ZIP, pick the one matching your computer. The main package includes Node.js, the editor and the examples.

| Computer | Example package |
| --- | --- |
| Windows, Intel or AMD 64-bit | `jds-figure-win32-x64.zip` |
| Mac with Apple silicon | `jds-figure-darwin-arm64.zip` |
| Linux, Intel or AMD 64-bit | `jds-figure-linux-x64.zip` |

Extract the whole `jds-figure` folder. For AI assistance, place it in your assistant’s skills folder so it can find `jds-figure/SKILL.md`. You can also open the workspace on its own. For rendering, have Edge, Chrome, Chromium or the optional offline package available.

<details>
<summary>Open the workspace yourself on Windows, macOS or Linux</summary>

Open a terminal **in the extracted `jds-figure` folder**. These commands open a practice folder next to it. Replace `../my-research` with your research folder’s full path to resume a project.

**Windows PowerShell**

```powershell
.\scripts\jds-figure.cmd serve --project "..\my-research" --open
```

**macOS or Linux**

```sh
./scripts/jds-figure serve --project "../my-research" --open
```

Leave the terminal running. Press Ctrl+C to stop the workspace. Omit `--open` to print the local link without opening a window. Keep the link private.

</details>

<details>
<summary>Try the complete RGB-D grasping example</summary>

From the extracted package folder, use a destination that does not exist yet.

**Windows PowerShell**

```powershell
.\runtime\node.exe scripts/example.mjs "..\rgbd-grasp-demo" en
.\scripts\jds-figure.cmd serve --project "..\rgbd-grasp-demo" --open
```

**macOS or Linux**

```sh
./runtime/node scripts/example.mjs "../rgbd-grasp-demo" en
./scripts/jds-figure serve --project "../rgbd-grasp-demo" --open
```

The [example script](scripts/example.mjs) generates three drafts and selects A. It exports SVG, PDF, PNG and color TIFF in both languages, a GLB model of the workcell and the project ZIP. Omit `en` for a Chinese plan and drafts. The walkthrough includes an extra edit to the jaw width label.

</details>

<details>
<summary>If the renderer cannot find a browser</summary>

Use Edge, Chrome or Chromium. From the package folder, run `.\scripts\jds-figure.cmd browser --json` on Windows or `./scripts/jds-figure browser --json` on macOS or Linux to test the renderer without creating a project.

The renderer tries `--browser "absolute path"`, then `JDS_BROWSER` if no path was passed, installed browsers, and finally the optional offline browser. It also recognizes the older `runtime/browser.json`. It does not download a browser.

For an offline machine, extract the matching Chromium package next to the main package. Keep the folder names unchanged. Linux also needs Chromium’s shared libraries and system fonts.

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

## Export

On the canvas, choose **Export**, select a format, then click **Save to figures/**. Open `figures/` in your research folder to find the file.

| Choose | When you want to… |
| --- | --- |
| **SVG** | Keep text and vector lines editable. |
| **PDF** | Place a figure in a manuscript or check a printout. |
| **PNG** | Paste a preview into slides or share it with collaborators. |
| **TIFF** | Supply a raster image at the resolution your journal requests. |
| **GLB** | Save a single 3D scene, such as the workcell or gripper. |
| **ZIP** | Reopen the project with its sources and revision history. |

**Before sharing a ZIP**, check the original files, prompts and history it contains. If a colleague only needs to see the figure, send a PDF or PNG.

## FAQ

<details>
<summary>Do I need an account, an AI subscription or DeepSeek Harness?</summary>

The local workspace needs no separate account or DeepSeek Harness. You can browse templates, edit and export without an AI model. For AI help, use your existing assistant. Its sign-in and fees depend on the provider.

</details>

<details>
<summary>Where do my data go? Can I work offline?</summary>

The workspace listens only on your computer. Project files live in `.jds-figure/`. Rendering runs in a separate temporary browser profile with page network access disabled. With a local renderer, you can edit and export offline. Your AI assistant and optional image services have their own data policies. Check them before sharing unpublished material.

</details>

<details>
<summary>Can I edit a figure I already have?</summary>

Ask the assistant to import an SVG. You can edit supported elements individually. A PNG or JPEG is a single image. To change a plotted line, provide the underlying data or original drawing file. Select a figure from the list above the page. Press `0` to fit the page, `1` for actual size, and Ctrl+Z or Cmd+Z to undo an edit.

</details>

<details>
<summary>How do I ask for changes or come back later?</summary>

Use **Feedback** to save a note, then ask the assistant in chat to read the project and continue. Notes are read the next time the assistant checks the project. Reopen the same research folder to resume, or extract a project ZIP into a new folder and open it. Review unfamiliar scripts before asking the assistant to rerun them with `redraw`.

</details>

<details>
<summary>Can I use AI illustrations in a submitted paper?</summary>

Use original observations for evidence. Identify simulations and schematic illustrations in the caption. Image generation depends on your assistant or an optional service. Check permissions, the journal’s current policy and any disclosure requirements. Automated checks cannot verify scientific accuracy.

</details>

## Journal and conference profiles

In the brief or on the canvas, search by name or acronym. Choose from [120 journal profiles](journals/index.json) (119 titles and one general IEEE Transactions profile) and [24 computer science conferences](conferences/index.json), including NeurIPS, ICML, CVPR, ACL, CHI and SIGGRAPH. The project saves the conference edition. Where available, select the review or final stage and the image type.

The layout uses documented column widths. When a guide gives only a range, the canvas keeps its current width and flags values outside the range. Open the author guide to check conditions such as caption height and AI disclosures before submitting. See the [CLI examples](references/cli.md).

## Further reading

[Skill instructions](SKILL.md) · [Planning](references/planning.md) · [Editing](references/editing.md) · [Command line](references/cli.md) · [Journal profiles](journals/index.json) · [Profile schema](journals/schema.json)

The detailed guides are in Chinese. The workspace, the selected examples and this walkthrough are available in both languages.

<details>
<summary>Build from source, test and package</summary>

From the repository root, use Node.js 22.12 or later and a local rendering browser.

```sh
npm ci
npm run build
node scripts/jds-figure.mjs browser --json
node scripts/jds-figure.mjs serve --project "../my-research" --open
```

- Run `npm test` for the test suite. `npm run build:site` creates a local gallery at `site/index.html`.
- Search the [journal gallery](assets/gallery/README.md) with `node scripts/jds-figure.mjs gallery --journal "Nature Physics" --query droplet --json`. Run `node scripts/jds-figure.mjs gallery pmc10185467-fig1 --json` for one local file and its attribution.
- Run `node scripts/jds-figure.mjs templates --discipline "Life Sciences" --json` to filter the [teaching templates](templates/index.json). To create one practice figure, run `node scripts/jds-figure.mjs propose --project "../my-research" --template pollination --language en`. To rebuild the templates, use `node scripts/templates.mjs` and review both languages’ layout reports.
- Build on each target platform. `npm run release` packages the main ZIP. Set `JDS_NODE_LICENSE` to the matching Node.js license file if needed. For the optional browser ZIP, set `JDS_HEADLESS_SHELL` to the executable in a complete, redistributable Chromium Headless Shell folder with its licenses, then run `npm run release:chromium`.
- Both builds can run offline once dependencies are ready. ZIPs go to `dist-release/` and extracted folders to `dist-release/<platform>-<arch>/`. To preserve existing builds, append `-- <new-staging-directory>` to either command. The ZIP goes one level above that directory.
- From the extracted main package, run `./runtime/node --test tests/*.test.mjs` or `.\runtime\node.exe --test tests/*.test.mjs` on Windows.

</details>

## Contributions welcome

If you run into a problem or have an idea for the drawing workflow, [open an issue](https://github.com/jadense-ai/jds-figure/issues). For bugs, include the steps to reproduce the problem, your operating system and the Node.js version. Use a sample that can be shared publicly.

[Pull requests](https://github.com/jadense-ai/jds-figure/pulls) are welcome for code, documentation, translations, [figure templates](templates/README.md) and [journal profiles](journals/index.json). For new templates, include editable source, a figure legend and the source of the data. For journal profile updates, link to the journal’s official guidelines.

JDS Figure grew out of the scientific drawing tools in [Jadense Science](https://github.com/jadense-ai/jadense-science). Maintained by [Jadense](https://jadense.cn/) · [GitHub](https://github.com/jadense-ai) · [AGPL-3.0-only](LICENSE). Release packages include third-party license notices.

## Community support

Thanks to the [LINUX DO](https://linux.do/) community for supporting open-source projects.
