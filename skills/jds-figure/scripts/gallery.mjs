// Regenerate the browsable attribution pages from the curated catalog, offline.
import { readFileSync, writeFileSync } from 'node:fs'

const root = new URL('../assets/gallery/', import.meta.url)
const rows = JSON.parse(readFileSync(new URL('index.json', root), 'utf8'))
const journals = Map.groupBy(rows, row => row.journal)
const paperCount = group => new Set(group.map(row => row.doi)).size
const write = (file, lines) => writeFileSync(new URL(file, root), lines.join('\n') + '\n')
const md = value => value.replace(/[\\[\]*_|`<>]/g, '\\$&')
const license = '[CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)'
const contact = 'https://github.com/jadense-ai/jds-figure/issues/new'
const notice = [
  '图片版权归原论文作者所有。JDS Figure 依据 ' + license + ' 收录完整配图截图，按比例缩小超大图片并以 WebP 保存。未拆分、翻译或重绘图中内容。项目的 AGPL 许可不适用于这些图片。',
  '',
  'The paper authors retain copyright. The gallery includes full-figure screenshots under ' + license + '. Large images were scaled to fit and all captures were encoded as WebP. The figures retain their original language and layout. The project’s AGPL license does not apply to them.',
  '',
  '[咨询、纠错或申请下架 · Questions, corrections or removal](' + contact + ') · 请附论文 DOI 和图号。Please include the DOI and figure number.',
]
const overview = [
  '# 期刊样例库 · Journal figures',
  '',
  rows.length + ' 张整图 · ' + paperCount(rows) + ' 篇论文 · ' + journals.size + ' 本期刊 · [逐图索引 / Full catalog](index.json)',
  '',
  '点刊名查看预览与署名，点图放大，点 DOI 返回论文。可在工作台「正式绘制 → 模板 → 浏览期刊样例库」中检索。',
  '',
  'Choose a journal for previews and credits. Click a figure to enlarge it or follow its DOI to read the paper. Search the collection in **Canvas → Templates → Browse journal figures**.',
  '',
  ...notice, '',
  '| 期刊 / Journal | 论文 / Papers | 图片 / Figures |',
  '| --- | ---: | ---: |',
]
for (const name of [...journals.keys()].sort((a, b) => a.localeCompare(b, 'en'))) {
  const group = journals.get(name)
  const folder = group[0].file.split('/')[0]
  overview.push('| [' + name + '](' + folder + '/README.md) | ' + paperCount(group) + ' | ' + group.length + ' |')
  const lines = ['# ' + name, '', '[全部期刊 · All journals](../README.md)', '', ...notice, '']
  for (const paper of Map.groupBy(group, row => row.doi).values()) {
    const { title, doi, authors, year, copyright } = paper[0]
    lines.push('## ' + md(title), '', md(authors.join(', ')) + ' (' + year + '). [' + doi + '](https://doi.org/' + doi + ')', '',
      md(copyright) + ' · ' + license, '', '| 图 / Figure | 来源 / Source |', '| --- | --- |')
    for (const row of paper.sort((a, b) => a.figure - b.figure)) {
      const file = row.file.split('/')[1]
      const label = 'Fig. ' + row.figure
      lines.push('| [![' + label + '](' + file + ')](' + file + ') | **' + label + '** ' + md(row.caption || '') +
        '<br>[' + row.id + '](' + file + ') · [PMC](' + row.source + ') |')
    }
    lines.push('')
  }
  write(folder + '/README.md', lines.slice(0, -1))
}
write('README.md', [
  ...overview, '',
  '## 收录与维护 · Selection and maintenance', '',
  '从 [Europe PMC](https://europepmc.org/) 检索论文，使用 [PMC 开放数据](https://pmc.ncbi.nlm.nih.gov/tools/cloud/)中的元数据和配图。筛选作者持有版权、标注 CC BY 4.0 的研究论文，排除图注另列授权或转载说明的候选图。再次使用前请核对原论文图注及第三方标识，并保留作者、论文出处、许可链接和修改说明。', '',
  'The collection uses research articles indexed by Europe PMC and figures from the PMC Open Access dataset. We checked article metadata for author copyright and CC BY 4.0 and screened figure captions for separate credits or permissions. Check the paper for exceptions before reuse. Credit the authors and source, link the license and describe any changes.', '',
  '更新或下架时，同步修改图片与 `index.json`，在仓库根目录运行 `node scripts/gallery.mjs` 重新生成署名页，并检查两份 README 中的精选图。', '',
  'For additions or removals, update the files and `index.json`, run `node scripts/gallery.mjs` from the repository root and check the featured images in both project READMEs.',
])
