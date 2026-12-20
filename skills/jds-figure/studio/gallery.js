// Shared by the local workspace and the offline / GitHub Pages build.
// Keep article metadata as text, including when a paper title contains markup.
function mountJournalGallery(host, catalog, base, lang, state = {}, onDialog = () => {}) {
  const t = (en, zh) => lang === 'zh' ? zh : en
  const pageSize = host.closest('main#standalone-gallery') ? 12 : 6
  const el = (tag, parent, text) => {
    const node = document.createElement(tag)
    if (text) node.textContent = text
    parent.append(node)
    return node
  }
  const link = (parent, label, url) => {
    const a = el('a', parent, label)
    a.href = url
    a.target = '_blank'
    a.rel = 'noreferrer'
    return a
  }
  const credit = row => row.authors[0] + (row.authors.length > 1 ? t(' et al.', ' 等') : '')
  const citation = row => [row.journal, row.year, t('Fig. ', '图 ') + row.figure].join(' · ')
  const issues = 'https://github.com/jadense-ai/jds-figure/issues/new'
  host.replaceChildren()
  const filters = el('div', host)
  filters.className = 'journal-filters'
  const journal = el('select', filters)
  journal.setAttribute('aria-label', t('Journal', '期刊'))
  journal.add(new Option(t('All journals', '全部期刊'), ''))
  for (const name of [...new Set(catalog.map(r => r.journal))].sort()) journal.add(new Option(name, name))
  journal.value = state.journal || ''
  const search = el('input', filters)
  search.type = 'search'
  search.placeholder = t('Title, author or DOI', '论文题名、作者或 DOI')
  search.setAttribute('aria-label', search.placeholder)
  search.value = state.query || ''
  const status = el('span', filters)
  status.role = 'status'
  const grid = el('div', host)
  grid.className = 'journal-grid'
  const pager = el('div', host)
  pager.className = 'journal-pages'
  const prev = el('button', pager, t('Previous', '上一页'))
  const page = el('select', pager)
  page.setAttribute('aria-label', t('Page', '页码'))
  const next = el('button', pager, t('Next', '下一页'))
  const note = el('p', host, t('Copyright remains with the paper authors. Full figures captured as WebP. ', '图片版权归原论文作者所有。整图截取并转为 WebP。'))
  link(note, 'CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/')
  note.append(' · ')
  link(note, t('Questions, corrections or removal', '咨询、纠错或申请下架'), issues)

  const dialog = el('dialog', host)
  dialog.setAttribute('aria-labelledby', 'journal-citation')
  const tools = el('div', dialog)
  tools.className = 'journal-tools'
  const heading = el('strong', tools)
  heading.id = 'journal-citation'
  const back = el('button', tools, t('Previous', '上一张'))
  const forward = el('button', tools, t('Next', '下一张'))
  const close = el('button', tools, t('Close', '关闭'))
  close.autofocus = true
  const preview = el('a', dialog)
  preview.target = '_blank'
  preview.rel = 'noreferrer'
  preview.title = t('Open full image', '打开大图')
  const image = el('img', preview)
  const details = el('div', dialog)
  details.className = 'journal-details'
  let results, current
  function show(i) {
    current = i
    const row = results[i]
    back.disabled = i === 0
    forward.disabled = i === results.length - 1
    heading.textContent = citation(row)
    image.alt = row.caption || row.title
    image.src = preview.href = base + row.file
    details.replaceChildren()
    if (row.caption) el('strong', details, row.caption)
    const paper = el('p', details)
    link(paper, row.title, 'https://doi.org/' + row.doi)
    paper.append(' · ' + row.doi)
    el('p', details, row.authors.join(', ') + ' · ' + row.copyright)
    const sources = el('p', details, t('Full figure captured as WebP. ', '整图截取并转为 WebP。'))
    link(sources, 'CC BY 4.0', row.license)
    sources.append(' · ')
    link(sources, t('Source image', '原始图片'), row.source)
    sources.append(' · ')
    link(sources, t('Contact / removal', '联系与下架'), issues + '?title=' + encodeURIComponent(row.doi + ' Fig. ' + row.figure))
    if (!dialog.open) dialog.showModal()
    dialog.scrollTop = 0
    onDialog()
  }
  back.onclick = () => show(current - 1)
  forward.onclick = () => show(current + 1)
  close.onclick = () => dialog.close()
  dialog.onclose = () => onDialog()
  dialog.onkeydown = e => {
    if (e.key === 'ArrowLeft') back.click()
    if (e.key === 'ArrowRight') forward.click()
  }

  function display(index, scroll = false) {
    state.page = index
    const start = index * pageSize
    grid.replaceChildren()
    page.value = String(index)
    prev.disabled = !index
    next.disabled = start + pageSize >= results.length
    pager.hidden = results.length <= pageSize
    status.textContent = t(results.length + ' figures', results.length + ' 张图')
    if (!results.length) {
      const reset = el('button', grid, t('No matches. Clear filters', '未找到样例，清除筛选'))
      reset.onclick = () => { journal.value = search.value = ''; filter(); search.focus() }
    }
    results.slice(start, start + pageSize).forEach((row, i) => {
      const card = el('button', grid)
      const img = el('img', card)
      img.loading = 'lazy'
      img.decoding = 'async'
      img.alt = ''
      img.src = base + row.file
      img.onerror = () => { img.alt = t('Preview unavailable. Open for source.', '预览无法加载，点击查看来源。') }
      el('strong', card, row.caption || row.title)
      el('small', card, citation(row) + ' · ' + credit(row))
      card.onclick = () => show(start + i)
    })
    if (scroll) {
      host.scrollIntoView({ block: 'start' })
      grid.firstElementChild.focus({ preventScroll: true })
    }
  }
  function filter(index = 0) {
    state.journal = journal.value
    state.query = search.value
    const terms = state.query.toLowerCase().trim().split(/\s+/)
    results = catalog.filter(row => {
      if (state.journal && state.journal !== row.journal) return false
      const text = [row.title, row.caption, row.doi, row.journal, row.year, row.id, ...row.authors].join(' ').toLowerCase()
      return terms.every(term => text.includes(term))
    })
    page.replaceChildren()
    const count = Math.ceil(results.length / pageSize)
    for (let i = 0; i < count; i++) page.add(new Option((i + 1) + ' / ' + count, String(i)))
    display(index)
  }
  journal.onchange = search.oninput = () => filter()
  prev.onclick = () => display(state.page - 1, true)
  next.onclick = () => display(state.page + 1, true)
  page.onchange = () => display(Number(page.value), true)
  filter(state.page || 0)
}

if (document.getElementById('standalone-gallery')) {
  const language = location.search === '?zh' ? 'zh' : 'en'
  document.documentElement.lang = language
  const title = language === 'zh' ? '期刊样例库' : 'Journal figures'
  document.querySelector('h1').textContent = title
  document.title = title + ' · JDS Figure'
  const host = document.getElementById('journal-gallery')
  fetch('gallery/index.json')
    .then(response => response.json())
    .then(rows => mountJournalGallery(host, rows, 'gallery/', language))
    .catch(() => { host.textContent = language === 'zh' ? '图库加载失败，请刷新重试。' : 'Could not load the gallery. Reload to retry.' })
}
