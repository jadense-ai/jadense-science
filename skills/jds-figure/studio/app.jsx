import React, { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { resolveConnectorPoints } from '../engine/plotfig-geometry.js'
import { Finding, Workspace, stages } from './workspace.jsx'
import { Icon } from './icon.jsx'
import { PublicationPicker } from './publication-picker.jsx'
import wordmark from './jadense-wordmark.woff2' with { type: 'bytes' }

document.fonts.add(new FontFace('Jadense Wordmark', wordmark, { weight: '700' }))
const compactLayout = matchMedia('(max-width: 840px)')

function Brand() {
  return (
    <strong className="brand">
      <img src="jadense-logo.svg" width="32" height="30" alt="" />
      Jadense
    </strong>
  )
}

function Btn({ icon, title, children, ...props }) {
  return (
    <button title={title} aria-label={title} {...props}>
      {icon && <Icon name={icon} />}
      {children}
    </button>
  )
}
async function api(route, data) {
  const r = await fetch(
    route,
    data && { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data) },
  )
  const result = await r.json()
  if (!r.ok) throw Error(result.error)
  return result
}
const newId = () => crypto.randomUUID().slice(0, 12)
const view = (b) => 'art?id=' + encodeURIComponent(b.id) + '&v=' + encodeURIComponent(b.mtime || b.at)
function bounds(l, b) {
  if (l.kind === 'connector') {
    const { x1, x2, y1, y2 } = resolveConnectorPoints(l, b.layers)
    return {
      x: Math.min(x1, x2) - 3,
      y: Math.min(y1, y2) - 3,
      width: Math.abs(x1 - x2) + 6,
      height: Math.abs(y1 - y2) + 6,
    }
  }
  return { x: l.x || 0, y: l.y || 0, width: l.width || 100, height: l.height || 22 }
}
function Field({ name, value, change, type = 'text', ...attrs }) {
  return (
    <label>
      {name}
      <input
        key={String(value)}
        type={type}
        defaultValue={value}
        onKeyDown={(e) => {
          if (e.key === 'Enter') e.currentTarget.blur()
        }}
        onBlur={(e) => {
          if (e.target.value !== String(value))
            change(type === 'number' ? Number(e.target.value) : e.target.value)
        }}
        {...attrs}
      />
    </label>
  )
}

function Studio() {
  const [state, set] = useState(),
    [key, pick] = useState(),
    [ids, select] = useState([])
  const [lang, locale] = useState(localStorage.lang || (/zh/i.test(navigator.language) ? 'zh' : 'en'))
  const [dark, theme] = useState(
    localStorage.dark ? localStorage.dark === 'true' : matchMedia('(prefers-color-scheme:dark)').matches,
  )
  const [left, showLeft] = useState(!compactLayout.matches),
    [right, showRight] = useState(false)
  const [screen, navigate] = useState(() => {
    const entry = location.hash.slice(1)
    return Object.hasOwn(
      stages((en) => en),
      entry,
    )
      ? entry
      : undefined
  })
  const [feedback, showFeedback] = useState(null)
  // Only the initial view of a project without a plan defaults to its canvas.
  const active =
    screen === undefined && !state?.workflow.plan.revision && state?.boards.length
      ? 'canvas'
      : (screen ?? state?.workflow.stage)
  const editing = !!state && active === 'canvas'
  const [angles, rotate] = useState(null)
  const [fitScale, setFitScale] = useState(1)
  const [manualScale, setManualScale] = useState(null)
  const z = manualScale ?? fitScale
  const [delta, drag] = useState(null)
  const [menu, popup] = useState(),
    [report, notify] = useState(),
    [busy, working] = useState(false)
  const [tab, section] = useState('boards'),
    [format, output] = useState('svg'),
    [dpi, resolution] = useState(300)
  const [gray, grayscale] = useState(false),
    [transparent, alpha] = useState(false),
    [preview, compare] = useState()
  const area = useRef(),
    gesture = useRef(),
    first = useRef(true),
    generation = useRef(0),
    input = useRef()
  const t = (en, zh) => (lang === 'zh' ? zh : en)
  const list = state?.boards || [],
    b = list.find((o) => o.id === key) || list[0],
    l = b?.layers.find((o) => o.id === ids[0])
  const fail = (e) => notify({ error: e.message })
  async function refresh() {
    const index = ++generation.current
    try {
      const s = await api('state')
      // A newer event owns the render, but run() still needs its own board list
      // to focus a newly created figure and close the template drawer.
      if (index !== generation.current) return s
      set(s)
      if (first.current && s.boards.length) {
        first.current = false
        pick(s.canvas.selection?.board || s.boards[0].id)
        select(s.canvas.selection?.layers || [])
      }
      return s
    } catch (e) {
      fail(e)
    }
  }
  useEffect(() => {
    refresh()
    const events = new EventSource('events')
    events.onmessage = refresh
    return () => events.close()
  }, [])
  useEffect(() => {
    document.documentElement.lang = localStorage.lang = lang
    localStorage.dark = dark
    document.documentElement.dataset.dark = String(dark)
  }, [lang, dark])
  useEffect(() => {
    const collapse = () => {
      if (compactLayout.matches) {
        showLeft(false)
        showRight(false)
      }
    }
    compactLayout.addEventListener('change', collapse)
    return () => compactLayout.removeEventListener('change', collapse)
  }, [])
  // One finite page. A larger zoom uses ordinary document scrollbars.
  useLayoutEffect(() => {
    const pane = area.current
    if (!pane || !b) return
    const observer = new ResizeObserver(([{ contentRect: { width, height } }]) => {
      if (width && height) setFitScale(Math.min(2, width / b.width, height / b.height))
    })
    observer.observe(pane)
    pane.scrollTo(0, 0)
    setManualScale(null)
    gesture.current = null
    drag(null)
    return () => observer.disconnect()
  }, [editing, b?.id, b?.width, b?.height])
  function zoom(factor) {
    setManualScale(Math.min(8, Math.max(Math.min(fitScale, 0.05), z * factor)))
  }
  function focus(board, selection = []) {
    pick(board.id)
    select(selection)
    compare(null)
    popup(null)
    api('selection', { board: board.id, layers: selection }).catch(fail)
    if (compactLayout.matches) showLeft(false)
  }
  async function run(action, args = {}, show = false) {
    working(true)
    popup(null)
    try {
      const result = await api(action, { board: b?.id, version: b?.version, ...args })
      const s = await refresh()
      if (result.id && s && result.id !== b?.id && s.boards.some((o) => o.id === result.id)) {
        pick(result.id)
        select([])
        if (compactLayout.matches) showLeft(false)
      }
      if (show || result.issues?.length) notify(result)
      return result
    } catch (e) {
      fail(e)
    } finally {
      working(false)
    }
  }
  const edit = (changes) => run('patch', { changes })
  const change = (values) => edit(ids.map((id) => ({ id, set: values })))
  function shift(board, keys, dx, dy) {
    return board.layers
      .filter((o) => keys.includes(o.id) && !o.locked)
      .map((o) => ({
        id: o.id,
        set:
          o.kind === 'connector'
            ? { x1: o.x1 + dx, x2: o.x2 + dx, y1: o.y1 + dy, y2: o.y2 + dy }
            : { x: (o.x || 0) + dx, y: (o.y || 0) + dy },
      }))
  }
  const add = async (obj) => {
    const layer = { id: newId(), x: 45, y: 55, width: 200, height: 40, ...obj }
    if (await edit([{ add: layer }])) {
      select([layer.id])
      showRight(true)
    }
  }
  const canUndo = (b?.undoCursor ?? b?.version) > 1
  const undo = () => canUndo && run('undo')
  useEffect(() => {
    const keydown = (e) => {
      if (document.querySelector('dialog[open]')) return
      if (e.target.closest('input,textarea,select') || e.defaultPrevented) return
      if (e.key === 'Escape') {
        popup(null)
        compare(null)
        notify(null)
        showRight(false)
        return
      }
      if (!editing || !b || report || preview) return
      if (e.key === '0') setManualScale(null)
      if (e.key === '1') setManualScale(1)
      if (['+', '='].includes(e.key)) zoom(1.2)
      if (e.key === '-') zoom(0.83)
      if ((e.ctrlKey || e.metaKey) && e.key === 'z') {
        e.preventDefault()
        undo()
      }
      if (e.key === 'Delete' && ids.length) edit(ids.map((id) => ({ id, remove: true })))
      if (e.key.startsWith('Arrow') && ids.length) {
        e.preventDefault()
        const d = e.shiftKey ? 10 : 1
        edit(
          shift(
            b,
            ids,
            (Number(e.key === 'ArrowRight') - Number(e.key === 'ArrowLeft')) * d,
            (Number(e.key === 'ArrowDown') - Number(e.key === 'ArrowUp')) * d,
          ),
        )
      }
    }
    window.addEventListener('keydown', keydown)
    return () => window.removeEventListener('keydown', keydown)
  })
  function begin(e, o) {
    if (e.button !== 0) return
    let selection = []
    const rect = e.currentTarget.getBoundingClientRect(),
      x = (e.clientX - rect.left) / z,
      y = (e.clientY - rect.top) / z
    const hit = o.layers
      .filter((k) => k.visible !== false)
      .reverse()
      .find((k) => {
        const p = bounds(k, o)
        if (k.kind === 'connector') return false
        return x >= p.x && x <= p.x + p.width && y >= p.y && y <= p.y + p.height
      })
    if (hit)
      selection =
        e.shiftKey && o.id === b.id
          ? [...new Set([...ids, hit.id])]
          : hit.groupId && !e.altKey && o.layers.some((k) => k.groupId === hit.groupId && k.manualGroup)
            ? o.layers.filter((k) => k.groupId === hit.groupId).map((k) => k.id)
            : [hit.id]
    focus(o, selection)
    if (!selection.length) return
    e.currentTarget.setPointerCapture(e.pointerId)
    gesture.current = { o, selection, x: e.clientX, y: e.clientY, z, pointerId: e.pointerId }
  }
  function advance(e) {
    const g = gesture.current
    if (g?.pointerId !== e.pointerId) return
    drag({ x: (e.clientX - g.x) / g.z, y: (e.clientY - g.y) / g.z })
  }
  function end(e) {
    const g = gesture.current
    if (g?.pointerId !== e.pointerId) return
    gesture.current = null
    drag(null)
    const dx = e.clientX - g.x, dy = e.clientY - g.y
    if (Math.hypot(dx, dy) > 3) {
      run('patch', {
        board: g.o.id,
        version: g.o.version,
        changes: shift(g.o, g.selection, dx / g.z, dy / g.z),
      })
    } else if (!compactLayout.matches) showRight(true)
  }
  const request = (intent) =>
    run('request', { intent, layers: ids }).then(
      (r) =>
        r &&
        notify({
          message: t('Added to the agent’s project context.', '已写入工程，AI 可在下次读取上下文时处理。'),
        }),
    )
  function place(path) {
    if (!b) return
    if (path.endsWith('.glb'))
      return add({ kind: 'scene', model: path, width: 340, height: 340 })
        .then(() => refresh())
        .then(async (s) => {
          const o = s.boards.find((k) => k.id === b.id)
          await run('render', { version: o.version })
        })
    const img = new Image()
    img.onload = () =>
      add({
        kind: 'image',
        assetId: path,
        naturalWidth: img.width,
        naturalHeight: img.height,
        width: 280,
        height: (280 * img.height) / img.width,
      })
    if (path.endsWith('.svg')) return add({ kind: 'image', assetId: path, width: 350, height: 240 })
    img.src = 'asset?path=' + path
  }
  const upload = async (e) => {
    const file = e.target.files[0]
    if (!file) return
    const reader = new FileReader()
    reader.onload = async () => {
      const r = await run('upload', { name: file.name, data: reader.result.split(',')[1] })
      if (r && b) place(r.assetId)
    }
    reader.readAsDataURL(file)
    e.target.value = ''
  }
  if (!state)
    return (
      <div className="opening" role="status">
        <Brand />
        <p>{report?.error || t('Opening project…', '正在打开工程…')}</p>
      </div>
    )
  const tabs = [
    ['boards', t('Figures', '图件')],
    ['assets', t('Assets', '素材')],
    ['templates', t('Templates', '模板')],
    ['history', t('History', '历史')],
  ]
  const openBoard = (board, download = false) => {
    navigate('canvas')
    focus(board)
    if (download) notify({ export: true })
  }
  const openNotes = state.canvas.feedback?.filter((note) => !note.reply).length || 0
  const live = state.workflow.stage
  const follow = t('Follow progress', '跟随当前进度')
  return (
    <div className="studio">
      <header>
        <div className="identity">
          <Brand />
          <span className="product">JDS Figure</span>
          <div className="project" title={state.project.title}>
            <Icon name="folder" />
            <span>{state.project.title}</span>
          </div>
          <div className="phase" role="status">
            {busy
              ? t('Working…', '处理中…')
              : active !== live && (
                  <Btn icon="follow" title={follow} onClick={() => navigate(null)}>
                    {t('Back to ', '回到') + stages(t)[live]}
                  </Btn>
                )}
          </div>
        </div>
        {editing && (
          <div className="canvas-actions" role="group" aria-label={t('Figure tools', '绘图工具')}>
            <Btn
              icon="boards"
              title={t('Resources', '资源栏')}
              aria-pressed={left}
              onClick={() => {
                showLeft(!left)
                if (compactLayout.matches) showRight(false)
              }}
            />
            <Btn icon="undo" disabled={!canUndo} title={t('Undo', '撤销')} onClick={undo} />
            <Btn
              icon="history"
              title={t('History', '历史版本')}
              onClick={() => {
                showLeft(true)
                if (compactLayout.matches) showRight(false)
                section('history')
              }}
            >
              {b && <span>v{b.version}</span>}
            </Btn>
            <Btn
              icon="check"
              title={t('Check', '检查')}
              disabled={!b || busy}
              onClick={() => run('check', {}, true)}
            >
              <span>{t('Check', '检查')}</span>
            </Btn>
            <Btn
              icon="download"
              title={t('Export', '导出')}
              disabled={!b}
              onClick={() => notify({ export: true })}
            >
              <span>{t('Export', '导出')}</span>
            </Btn>
            <Btn
              icon="settings"
              title={t('Inspector', '检查器')}
              disabled={!b}
              aria-pressed={right}
              onClick={() => {
                showRight(!right)
                if (compactLayout.matches) showLeft(false)
              }}
            />
          </div>
        )}
        <div className="studio-actions">
          <div className="collaboration" title={t('Collaboration', '协作方式')}>
            <Icon name="collaboration" />
            <select
              className="wf-mode"
              aria-label={t('Collaboration', '协作方式')}
              disabled={busy}
              value={state.canvas.collaboration || 'default'}
              onChange={(e) => run('collaboration', { mode: e.target.value })}
            >
              <option value="default">{t('Follow request', '按任务要求')}</option>
              <option value="auto">{t('AI may choose', 'AI 自主推进')}</option>
              <option value="outline">{t('Pause at outline', '规划后等我')}</option>
              <option value="drafts">{t('Pause at drafts', '选稿时等我')}</option>
            </select>
            <Icon name="more" />
          </div>
          <Btn
            icon="message"
            className="feedback-btn"
            title={t('Feedback', '反馈') + (openNotes ? ' · ' + openNotes : '')}
            onClick={() => showFeedback(stages(t)[active])}
          >
            <span>{t('Feedback', '反馈')}</span>
            {!!openNotes && <b>{openNotes}</b>}
          </Btn>
          <Btn className="language" onClick={() => locale(t('zh', 'en'))}>
            {t('中文', 'EN')}
          </Btn>
          <Btn icon={dark ? 'sun' : 'moon'} title={t('Theme', '主题')} onClick={() => theme(!dark)} />
        </div>
      </header>
      <Workspace
        {...{ state, t, active, navigate, run, api, busy, openBoard, feedback, showFeedback, view, refresh }}
      />
      {editing && (
        <main>
          {left && (
            <aside className="library">
              <nav>
                {tabs.map(([name, str]) => (
                  <Btn key={name} aria-pressed={tab === name} onClick={() => section(name)}>
                    {str}
                  </Btn>
                ))}
              </nav>
              {tab === 'boards' && (
                <>
                  <Btn
                    className="wide"
                    icon="plus"
                    onClick={() => run('blank', { title: t('Figure', '图件') + ' ' + (list.length + 1) })}
                  >
                    {t('New artboard', '新建画板')}
                  </Btn>
                  {list.map((o) => (
                    <button
                      className="card"
                      key={o.id}
                      aria-pressed={o === b}
                      onClick={() => focus(o)}
                    >
                      <img src={view(o)} alt="" />
                      <span>{o.title}</span>
                    </button>
                  ))}
                </>
              )}
              {tab === 'templates' && (
                <a href={'gallery?' + lang} target="_blank" rel="noopener">
                  {t('Browse journal figures', '浏览期刊样例库')}
                </a>
              )}
              {tab === 'templates' &&
                state.templates.map((o) => (
                  <button
                    className="card"
                    key={o.id}
                    disabled={busy}
                    onClick={() => run('template', { key: o.id, language: lang })}
                  >
                    <img src={'thumb?id=' + o.id} alt="" loading="lazy" />
                    <span>{t(o.title, o.name)}</span>
                  </button>
                ))}
              {tab === 'assets' && (
                <>
                  <Btn className="wide" icon="plus" onClick={() => input.current.click()}>
                    {t('Import image or GLB', '导入图片或 GLB')}
                  </Btn>
                  <input
                    hidden
                    ref={input}
                    type="file"
                    accept=".png,.jpg,.jpeg,.webp,.svg,.glb"
                    onChange={upload}
                  />
                  {Object.values(state.project.assets).map((a) => (
                    <button
                      className="card"
                      key={a.path}
                      disabled={!b || !/\.(glb|png|jpe?g|webp|svg)$/.test(a.path)}
                      onClick={() => place(a.path)}
                    >
                      {/^image\/(png|jpeg|webp)/.test(a.mime) && <img src={'asset?path=' + a.path} />}
                      <span>{a.name}</span>
                    </button>
                  ))}
                </>
              )}
              {tab === 'history' &&
                b?.history.map((h) => (
                  <section key={h.file}>
                    <button className="card" onClick={() => compare(h)}>
                      <img loading="lazy" src={view(b) + '&file=' + h.file} />
                      <span>
                        {h.branch ? t('Branch', '分支') : 'v' + h.version} · {h.reason}
                      </span>
                    </button>
                    <div className="tools">
                      <Btn onClick={() => run('restore', { file: h.file })}>{t('Restore', '恢复')}</Btn>
                      <Btn onClick={() => run('derive', { file: h.file })}>{t('Duplicate', '派生')}</Btn>
                    </div>
                  </section>
                ))}
            </aside>
          )}
          <div className="stage">
            {state.errors?.length > 0 && (
              <div className="warning" role="alert">
                {state.errors.map((e) => e.file + ' · ' + e.error).join(' / ')}
              </div>
            )}
            {!list.length && (
              <div className="empty">
                <h2>{t('Start a figure', '开始绘图')}</h2>
                <p>
                  {t('Agent drafts will appear here as they are saved.', 'AI 保存的方案会实时显示在这里。')}
                </p>
                <div className="tools">
                  <Btn
                    className="primary"
                    onClick={() => {
                      showLeft(true)
                      section('templates')
                    }}
                  >
                    {t('Browse templates', '浏览模板')}
                  </Btn>
                  <Btn onClick={() => run('blank')}>{t('Blank artboard', '空白画板')}</Btn>
                </div>
              </div>
            )}
            {b && <>
              <div className="sheet-heading">
                <select aria-label={t('Current figure', '当前图件')} value={b.id}
                  onChange={e => focus(list.find(o => o.id === e.target.value))}>
                  {list.map((o, index) =>
                    <option key={o.id} value={o.id}>{index + 1} / {list.length}　{o.title || o.id}</option>)}
                </select>
                {b.proposal && <Btn className="primary choose" onClick={() => run('choose', { board: b.id })}>
                  {t('Choose draft', '选用此稿')}
                </Btn>}
              </div>
              <div className="sheet-scroll" ref={area}>
                <div className="board current" key={b.id} style={{ width: b.width * z, height: b.height * z }}
                  onContextMenu={(e) => {
                    e.preventDefault()
                    popup({
                      left: Math.max(0, Math.min(innerWidth - 195, e.clientX)),
                      top: Math.max(0, Math.min(innerHeight - 230, e.clientY)),
                    })
                  }}
                >
                  <img draggable="false" alt={b.title} src={view(b)}
                    onPointerDown={e => begin(e, b)} onPointerMove={advance} onPointerUp={end}
                    onPointerCancel={() => { drag(null); gesture.current = null }} />
                  {b.layers.filter(k => ids.includes(k.id)).map(k => {
                    const rect = bounds(k, b)
                    const d = delta || { x: 0, y: 0 }
                    return <i key={k.id} style={{
                      left: (rect.x + d.x) * z, top: (rect.y + d.y) * z,
                      width: rect.width * z, height: rect.height * z,
                    }} />
                  })}
                </div>
              </div>
              <div className="dock">
                <Btn icon="fit" title={t('Fit page', '适应页面')} onClick={() => setManualScale(null)} />
                <Btn icon="minus" title={t('Zoom out', '缩小')} onClick={() => zoom(0.8)} />
                <Btn title={t('Actual size', '实际大小')} onClick={() => setManualScale(1)}>{Math.round(z * 100)}%</Btn>
                <Btn icon="plus" title={t('Zoom in', '放大')} onClick={() => zoom(1.25)} />
                <Btn icon="text" title={t('Add label', '添加文字')}
                  onClick={() => add({ kind: 'text', text: t('Label', '标注'), fontSize: 17, color: '#172b35' })} />
              </div>
            </>}
          </div>
          {right && b && (
            <aside className="inspector">
              <div className="tools">
                <strong>{t('Inspector', '检查器')}</strong>
                <span className="space" />
                <Btn icon="close" title={t('Close', '收起')} onClick={() => showRight(false)} />
              </div>
              <section>
                {!!state.workflow.plan.figures.length && (
                  <label>
                    {t('Planned figure', '规划图件')}
                    <select
                      aria-label={t('Planned figure', '规划图件')}
                      value={b.figureId || ''}
                      disabled={busy}
                      onChange={(e) => run('link', { figureId: e.target.value })}
                    >
                      <option value="">{t('Unlinked', '未关联')}</option>
                      {state.workflow.plan.figures.map((f, i) => (
                        <option value={f.id} key={f.id}>
                          {i + 1} · {f.title}
                        </option>
                      ))}
                    </select>
                  </label>
                )}
                <PublicationPicker key={b.id} t={t} state={state} value={b} disabled={busy}
                  change={(patch) => run('layout', patch)} />
                <Field
                  name={t('Width (mm)', '印刷宽度 (mm)')}
                  value={b.printWidthMm}
                  type="number"
                  change={(width) => run('layout', { width })}
                />
                {(b.journal || b.conference) && (
                  <div className="tools">
                    {['single', 'double'].map((col, i) => (
                      <Btn key={col} onClick={() => run('layout', { column: col })}>
                        {i ? t('Double', '双栏') : t('Single', '单栏')}
                      </Btn>
                    ))}
                  </div>
                )}
              </section>
              {l && (
                <section key={l.id}>
                  <strong>{l.name || l.kind}</strong>
                  {l.kind === 'text' && (
                    <Field name={t('Label', '文字')} value={l.text} change={(text) => change({ text })} />
                  )}
                  {[
                    'x',
                    'y',
                    'width',
                    'height',
                    'fontSize',
                    'fontFamily',
                    'color',
                    'fill',
                    'stroke',
                    'strokeWidth',
                    'rotation',
                    ...(l.kind === 'scene' ? ['azimuth', 'elevation', 'distance', 'intensity'] : []),
                  ]
                    .filter(
                      (k) => l[k] != null || ['azimuth', 'elevation', 'distance', 'intensity'].includes(k),
                    )
                    .map((k) => (
                      <Field
                        key={k}
                        name={t(
                          k,
                          {
                            width: '宽度',
                            height: '高度',
                            fontSize: '字号',
                            fontFamily: '字体',
                            color: '颜色',
                            fill: '填充',
                            stroke: '描边',
                            strokeWidth: '线宽',
                            rotation: '旋转',
                            azimuth: '方位角',
                            elevation: '仰角',
                            distance: '相机距离',
                            intensity: '光强',
                          }[k] || k,
                        )}
                        type={typeof l[k] === 'string' ? 'text' : 'number'}
                        value={l[k] ?? { azimuth: 30, elevation: 22, distance: 6, intensity: 2.4 }[k]}
                        change={(v) => change({ [k]: v })}
                      />
                    ))}
                  {l.kind === 'scene' && (
                    <>
                      <button
                        className="orbit wide"
                        disabled={busy || l.locked}
                        onPointerDown={(e) => {
                          e.currentTarget.setPointerCapture(e.pointerId)
                          rotate({
                            x: e.clientX,
                            y: e.clientY,
                            azimuth: l.azimuth ?? 30,
                            elevation: l.elevation ?? 22,
                          })
                        }}
                        onPointerMove={(e) => {
                          if (angles && e.currentTarget.hasPointerCapture(e.pointerId))
                            rotate({
                              ...angles,
                              azimuth: (l.azimuth ?? 30) + e.clientX - angles.x,
                              elevation: Math.min(
                                89,
                                Math.max(-89, (l.elevation ?? 22) + angles.y - e.clientY),
                              ),
                            })
                        }}
                        onPointerCancel={() => rotate(null)}
                        onPointerUp={() => {
                          if (angles)
                            run('orbit', {
                              layer: l.id,
                              azimuth: angles.azimuth,
                              elevation: angles.elevation,
                            })
                          rotate(null)
                        }}
                      >
                        {angles
                          ? Math.round(angles.azimuth) + '° / ' + Math.round(angles.elevation) + '°'
                          : t('Drag to orbit · release to render', '拖动旋转视角，松开渲染')}
                      </button>
                      {Object.entries(l.params || {}).map(([key, value]) => (
                        <Field
                          key={key}
                          name={key}
                          value={value}
                          type={typeof value === 'number' ? 'number' : 'text'}
                          change={(v) => change({ params: { ...l.params, [key]: v } })}
                        />
                      ))}
                      <Btn className="primary" disabled={busy} onClick={() => run('render')}>
                        {t('Render view', '重新渲染视角')}
                      </Btn>
                    </>
                  )}
                  {l.kind === 'image' && (
                    <>
                      {l.assetId.endsWith('.png') && (
                        <Btn onClick={() => run('unmatte', { layer: l.id })}>
                          {t('Remove white', '去白底')}
                        </Btn>
                      )}
                      {l.assetId.endsWith('.svg') && (
                        <Btn onClick={() => run('split', { layer: l.id })}>{t('Split SVG', '拆分 SVG')}</Btn>
                      )}
                      {l.crop && l.assetId.endsWith('.png') && (
                        <Btn onClick={() => run('extract', { layer: l.id })}>
                          {t('Extract crop', '裁剪区拆层')}
                        </Btn>
                      )}
                      {l.naturalWidth && (
                        <>
                          {Object.entries(
                            l.crop || { x: 0, y: 0, width: l.naturalWidth, height: l.naturalHeight },
                          ).map(([k, v]) => (
                            <Field
                              key={k}
                              name={t('Crop ', '裁剪 ') + k}
                              value={v}
                              type="number"
                              change={(newValue) =>
                                change({
                                  crop: {
                                    x: 0,
                                    y: 0,
                                    width: l.naturalWidth,
                                    height: l.naturalHeight,
                                    ...l.crop,
                                    [k]: newValue,
                                  },
                                })
                              }
                            />
                          ))}
                          <Btn onClick={() => change({ crop: null })}>{t('Reset crop', '还原裁剪')}</Btn>
                        </>
                      )}
                    </>
                  )}
                  <div className="tools">
                    <Btn onClick={() => change({ locked: !l.locked })}>
                      {l.locked ? t('Unlock', '解锁') : t('Lock', '锁定')}
                    </Btn>
                    {ids.length > 1 && (
                      <>
                        <Btn onClick={() => change({ groupId: newId(), manualGroup: true })}>
                          {t('Group', '编组')}
                        </Btn>
                        <Btn
                          onClick={() =>
                            add({
                              kind: 'connector',
                              fromLayerId: ids[0],
                              toLayerId: ids[1],
                              stroke: '#385664',
                            })
                          }
                        >
                          {t('Connect', '连线')}
                        </Btn>
                      </>
                    )}
                    {l.groupId && (
                      <Btn onClick={() => change({ groupId: null, manualGroup: false })}>
                        {t('Ungroup', '解组')}
                      </Btn>
                    )}
                    <Btn onClick={() => request('redraw')}>{t('Ask AI to edit', '请求 AI 重绘')}</Btn>
                  </div>
                  {b.proposal && (
                    <select
                      value=""
                      aria-label={t('Merge into', '融合到')}
                      onChange={(e) => run('choose', { board: e.target.value, from: b.id, layers: ids })}
                    >
                      <option value="">{t('Merge selection into…', '将选区融合到…')}</option>
                      {list
                        .filter((o) => o.proposal === b.proposal && o !== b)
                        .map((o) => (
                          <option key={o.id} value={o.id}>
                            {o.title}
                          </option>
                        ))}
                    </select>
                  )}
                </section>
              )}
              <h3>
                {t('Layers', '图层')} · {b.layers.length}
              </h3>
              {b.layers
                .slice()
                .reverse()
                .map((k) => (
                  <Btn
                    className="layer"
                    key={k.id}
                    aria-pressed={ids.includes(k.id)}
                    onClick={(e) => focus(b, e.shiftKey ? [...new Set([...ids, k.id])] : [k.id])}
                  >
                    {k.text || k.name || k.id}
                  </Btn>
                ))}
            </aside>
          )}
        </main>
      )}
      {menu && (
        <div className="menu" style={menu}>
          {[
            ['reference', t('Reference for AI', '引用给 AI')],
            ['redraw', t('Redraw selection', '局部重绘')],
            ['variant', t('Request variants', '生成变体')],
          ].map(([cmd, str]) => (
            <Btn key={cmd} onClick={() => request(cmd)}>
              {str}
            </Btn>
          ))}
          {l && (
            <Btn onClick={() => change({ locked: !l.locked })}>
              {l.locked ? t('Unlock', '解锁') : t('Lock', '锁定')}
            </Btn>
          )}
          <Btn
            onClick={() => {
              section('history')
              showLeft(true)
              popup(null)
            }}
          >
            {t('Restore version', '恢复版本')}
          </Btn>
        </div>
      )}
      {preview && (
        <div className="modal" onClick={() => compare(null)}>
          <div className="comparison">
            <img src={view(b) + '&file=' + preview.file} />
            <img src={view(b)} />
          </div>
        </div>
      )}
      {report && (
        <div className="modal" onClick={() => notify(null)}>
          <article onClick={(e) => e.stopPropagation()}>
            <div className="tools">
              <strong>{report.export ? t('Export figure', '导出图件') : t('Report', '报告')}</strong>
              <span className="space" />
              <Btn icon="close" title={t('Close', '关闭')} onClick={() => notify(null)} />
            </div>
            {report.export ? (
              <>
                <label>
                  {t('Format', '格式')}
                  <select value={format} onChange={(e) => output(e.target.value)}>
                    {['svg', 'pdf', 'png', 'tiff', 'zip', 'glb'].map((f) => (
                      <option key={f} value={f}>
                        {f.toUpperCase()}
                      </option>
                    ))}
                  </select>
                </label>
                <Field name="DPI" type="number" value={dpi} change={resolution} />
                {format === 'tiff' && (
                  <label>
                    <input type="checkbox" checked={gray} onChange={(e) => grayscale(e.target.checked)} />
                    {t('Grayscale', '灰度')}
                  </label>
                )}
                <label>
                  <input type="checkbox" checked={transparent} onChange={(e) => alpha(e.target.checked)} />
                  {t('Transparent background', '透明背景')}
                </label>
                <Btn
                  className="primary"
                  disabled={busy}
                  onClick={() => run('export', { format, dpi, gray, transparent }, true)}
                >
                  {t('Save to figures/', '保存到 figures/')}
                </Btn>
              </>
            ) : (
              <>
                {report.file && (
                  <a download href={'download?name=' + report.file}>
                    {report.file}
                  </a>
                )}
                <p>
                  {report.error ||
                    report.message ||
                    t('Findings', '检查项') + ' · ' + (report.issues?.length || 0)}
                </p>
                {report.issues?.map((issue, k) => (
                  <Finding key={k} issue={issue} t={t} />
                ))}
                {report.unchecked && (
                  <p>
                    {t('Review manually', '需人工核查')} · {report.unchecked.join(', ')}
                  </p>
                )}
                {report.text && (
                  <Btn disabled={busy} onClick={() => run('check', { fix: true }, true)}>
                    {t('Adjust and recheck', '自动校正并复查')}
                  </Btn>
                )}
              </>
            )}
          </article>
        </div>
      )}
    </div>
  )
}
createRoot(document.getElementById('root')).render(<Studio />)
