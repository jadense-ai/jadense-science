# Third-Party Notices

`@jadense/science` (**Jadense Science / 攻玉科研**) original source code is licensed under the **GNU Affero General Public License v3.0 only (`AGPL-3.0-only`)**; see [LICENSE](./LICENSE). Brand names and logos are governed separately by [BRAND.md](./BRAND.md).

Official build artifacts (`dist/`) include the following open-source components and their license notices.

| Component | License | Bundled Target | License File |
| --- | --- | --- | --- |
| `vendor/scholar` (Jadense scholarly search core) | MIT | `dist/scholar.js` | `vendor/scholar/LICENSE` |
| `pdfjs-dist` (`4.10.38`, Mozilla Foundation) | Apache-2.0 | `dist/client.js`, `dist/pdf-node.js` | `dist/LICENSE-pdfjs-dist.txt` |
| `fflate` (Arjun Barrett) | MIT | `dist/zip.js`, `dist/client.js` | `dist/LICENSE-fflate.txt` |
| `svgpath` (Vitaly Puzrin) | MIT | SVG path and transform normalization | `dist/LICENSE-svgpath.txt` |
| `marked` (MarkedJS) | MIT | Markdown figure links in `dist/client.js` | `dist/LICENSE-marked.txt` |
| `@xmldom/xmldom` | MIT | `dist/scholar.js`, `dist/xmldom.js` | `dist/LICENSE-xmldom.txt` |
| [resvg-js 2.6.2](https://github.com/thx/resvg-js/tree/9ca058462ac529120c8cc84ddcd6fef644cc5406) (unmodified WASM) | MPL-2.0 | Offline SVG renderer | `dist/LICENSE-resvg.txt` |
| Noto Sans Hans (Adobe and Google) | SIL OFL-1.1 | Offline preview fonts | `dist/LICENSE-noto.txt` |

## JDS Figure

The plugin includes [JDS Figure](https://github.com/jadense-ai/jds-figure/tree/70b92e7e7d0dd35e236333266eaa5083d0ceeb95) under [AGPL-3.0-only](./skills/jds-figure/LICENSE). The embedded version adds an SVG content digest to export records so that DSH can reopen the corresponding board.

The DSH client uses the host's React and `@deepseek-ai/*` interfaces. The separate Studio and rendering tools include their own dependencies in `skills/jds-figure/dist/`.

| Component | License | Notice relative to the engine's dist directory |
| --- | --- | --- |
| React, React DOM and Scheduler | MIT | `LICENSE-react.txt`, `LICENSE-react-dom.txt`, `LICENSE-scheduler.txt` |
| Three.js | MIT | `LICENSE-three.txt` |
| pngjs, csv-parse, fflate, svgpath and @xmldom/xmldom | MIT | `LICENSE-pngjs.txt`, `LICENSE-csv-parse.txt`, `LICENSE-fflate.txt`, `LICENSE-svgpath.txt`, `LICENSE-xmldom.txt` |
| Playwright Core | Apache-2.0 | `playwright/LICENSE`, `playwright/NOTICE`, `playwright/ThirdPartyNotices.txt` |
| Noto Sans Hans | SIL OFL-1.1 | `LICENSE-fonts-sc.txt` |
| resvg-js WASM | MPL-2.0 | See the resvg-js source and license above |

The 1,000 figures in the [journal gallery](./skills/jds-figure/assets/gallery/README.md) are credited to their respective authors under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Large screenshots were scaled down and encoded as WebP. See the [per-figure index](./skills/jds-figure/assets/gallery/index.json) for attribution and source information.
