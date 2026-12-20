import React, { useEffect, useId, useState } from 'react'
import { Button, Input } from '@deepseek-ai/dsh-client-ui-primitives'
import { PlotfigNavIcon } from './tab-icons.jsx'
import {
  assetUrl,
  buildConnectorSvgPath,
  renderFigurePdf,
  renderItemExportBundle,
  resolveConnectorPoints,
  triggerLocalDownload,
} from './plotfig-export.js'
import { CurvedPlotfigLabel, SvgBaselineLabel } from './plotfig-curved-label.jsx'
import { plotfigTextStyle } from './plotfig-typography.js'
import { pathPaint, shapePath } from './plotfig-path.js'
import { showToast } from './toast.jsx'

export const PLOTFIG_TARGET_EVENT = 'jadense-plotfig-select-target'

export function PlotfigLibraryNavIcon({ size = 16, active = false, className }) {
  return <PlotfigNavIcon size={size} active={active} className={className} branded />
}

export function PlotfigRecordThumbnail({ canvasId, item, className = '' }) {
  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, '')
  if (!item) return null

  if (item.kind !== 'artboard') {
    const src = item.layers?.[0]?.visible === false ? '' : assetUrl(canvasId, item.assetId)
    const natW = Math.max(1, Number(item.naturalWidth || item.width || 800))
    const natH = Math.max(1, Number(item.naturalHeight || item.height || 600))
    const crop = item.crop && item.crop.width > 0 && item.crop.height > 0 ? item.crop : null
    const vbX = crop ? crop.x : 0
    const vbY = crop ? crop.y : 0
    const vbW = crop ? crop.width : natW
    const vbH = crop ? crop.height : natH

    return (
      <div className={`jds-pflib-thumb is-image ${className}`.trim()}>
        {src ? (
          <svg
            className="jds-pflib-thumb-svg"
            viewBox={`${vbX} ${vbY} ${vbW} ${vbH}`}
            preserveAspectRatio="xMidYMid meet"
            aria-hidden="true"
          >
            <image
              href={src}
              x="0"
              y="0"
              width={natW}
              height={natH}
              opacity={item.opacity ?? 1}
              preserveAspectRatio="none"
            />
          </svg>
        ) : (
          <span className="jds-muted">无预览资产</span>
        )}
      </div>
    )
  }

  const bw = Math.max(1, Number(item.width) || 1200)
  const bh = Math.max(1, Number(item.height) || 680)
  const visibleLayers = (item.layers || []).filter(l => l && l.visible !== false)
  const isTransparent = item.background === 'transparent'

  return (
    <div className={`jds-pflib-thumb is-artboard ${isTransparent ? 'is-transparent' : ''} ${className}`.trim()}>
      <svg
        className="jds-pflib-thumb-svg"
        viewBox={`0 0 ${bw} ${bh}`}
        preserveAspectRatio="xMidYMid meet"
        aria-hidden="true"
      >
        <defs>
          {visibleLayers.map((con, idx) => con.kind === 'connector' && (con.arrowStart || con.arrowEnd !== false) && (
              <marker
                key={`mk-${con.id || idx}`}
                id={`pflib-mk-${uid}-${idx}`}
                viewBox="0 0 10 10"
                refX="8.5"
                refY="5"
                markerWidth="6.5"
                markerHeight="6.5"
                orient="auto-start-reverse"
              >
                <path d="M 0 1.2 L 9.2 5 L 0 8.8 z" fill={con.stroke || '#0f766e'} />
              </marker>
            ))}
        </defs>

        {!isTransparent && (
          <rect x="0" y="0" width={bw} height={bh} fill={item.background || '#ffffff'} />
        )}

        {visibleLayers.map((layer, idx) => {
          const op = layer.opacity ?? 1
          if (layer.kind === 'shape') {
            const lx = Number(layer.x) || 0
            const ly = Number(layer.y) || 0
            const lw = Math.max(layer.svgPaint || layer.shape === 'path' ? 0 : 4, Number(layer.width) || 120)
            const lh = Math.max(layer.svgPaint || layer.shape === 'path' ? 0 : 4, Number(layer.height) || 60)
            const cx = lx + lw / 2
            const cy = ly + lh / 2
            const rot = layer.rotation ? `rotate(${Number(layer.rotation)} ${cx} ${cy})` : undefined
            const sw = Number(layer.strokeWidth ?? 2)
            const dash = layer.dashed ? layer.svgDasharray || `${Math.max(4, sw * 3)} ${Math.max(3, sw * 2)}` : undefined
            if (layer.shape === 'path') {
              return <path key={layer.id || idx} d={shapePath(layer, lx, ly)} fill={layer.fill || 'none'}
                {...pathPaint(layer)} stroke={layer.stroke || 'none'} strokeWidth={sw}
                strokeDasharray={dash} opacity={op} transform={rot} />
            }
            if (layer.shape === 'ellipse') {
              return (
                <ellipse
                  {...(layer.svgPaint && pathPaint(layer))}
                  key={layer.id || idx}
                  cx={cx}
                  cy={cy}
                  rx={lw / 2}
                  ry={lh / 2}
                  fill={layer.fill || 'none'}
                  stroke={layer.stroke || 'none'}
                  strokeWidth={sw}
                  strokeDasharray={dash}
                  opacity={op}
                  transform={rot}
                />
              )
            }
            const rx = layer.shape === 'pill' ? Math.min(lw, lh) / 2 : layer.shape === 'rect' ? 0 : Math.max(0, Number(layer.radius ?? 10))
            return (
              <rect
                {...(layer.svgPaint && pathPaint(layer))}
                key={layer.id || idx}
                x={lx}
                y={ly}
                width={lw}
                height={lh}
                rx={rx}
                ry={rx}
                fill={layer.fill || 'none'}
                stroke={layer.stroke || 'none'}
                strokeWidth={sw}
                strokeDasharray={dash}
                opacity={op}
                transform={rot}
              />
            )
          }

          if (layer.kind === 'image') {
            const src = assetUrl(canvasId, layer.assetId)
            if (!src) return null
            const lx = Number(layer.x) || 0
            const ly = Number(layer.y) || 0
            const lw = Math.max(layer.svgFragment ? 0 : 8, Number(layer.width) || 160)
            const lh = Math.max(layer.svgFragment ? 0 : 8, Number(layer.height) || 120)
            const rot = layer.rotation ? `rotate(${Number(layer.rotation)} ${lx + lw / 2} ${ly + lh / 2})` : undefined
            if (layer.crop && layer.crop.width > 0 && layer.crop.height > 0 && layer.naturalWidth && layer.naturalHeight) {
              const clipId = `pflib-crop-${uid}-${idx}`
              const sx = lw / Math.max(1, layer.crop.width)
              const sy = lh / Math.max(1, layer.crop.height)
              return (
                <g key={layer.id || idx} opacity={op} transform={rot}>
                  <clipPath id={clipId}>
                    <rect x={lx} y={ly} width={lw} height={lh} />
                  </clipPath>
                  <image
                    href={src}
                    x={lx - layer.crop.x * sx}
                    y={ly - layer.crop.y * sy}
                    width={layer.naturalWidth * sx}
                    height={layer.naturalHeight * sy}
                    clipPath={`url(#${clipId})`}
                    preserveAspectRatio="none"
                  />
                </g>
              )
            }
            return (
              <image
                key={layer.id || idx}
                href={src}
                x={lx}
                y={ly}
                width={lw}
                height={lh}
                opacity={op}
                transform={rot}
                preserveAspectRatio="none"
              />
            )
          }

          if (layer.kind === 'connector') {
            const pts = resolveConnectorPoints(layer, visibleLayers)
            const d = buildConnectorSvgPath(pts, layer.curve || 'straight')
            const sw = Math.max(1.2, Number(layer.strokeWidth || 2.2))
            const stroke = layer.stroke || '#0f766e'
            return (
              <g key={layer.id || idx} opacity={op}>
                <path
                  d={d}
                  fill="none"
                  stroke={stroke}
                  strokeWidth={sw}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeDasharray={layer.dashed ? `${Math.max(4, sw * 3)} ${Math.max(3, sw * 2)}` : undefined}
                  markerStart={layer.arrowStart ? `url(#pflib-mk-${uid}-${idx})` : undefined}
                  markerEnd={layer.arrowEnd !== false ? `url(#pflib-mk-${uid}-${idx})` : undefined}
                />
                {layer.label ? (
                  <text
                    x={(pts.x1 + pts.x2) / 2}
                    y={(pts.y1 + pts.y2) / 2 - 8}
                    textAnchor="middle"
                    {...plotfigTextStyle(layer)}
                    fill={stroke}
                  >
                    {layer.label}
                  </text>
                ) : null}
              </g>
            )
          }

          if (layer.kind === 'text') {
            const lx = Number(layer.x) || 0
            const ly = Number(layer.y) || 0
            if (layer.svgBaseline) {
              const rotate = layer.rotation ? `rotate(${layer.rotation} ${lx + layer.width / 2} ${ly + layer.height / 2})` : undefined
              return <g key={layer.id || idx} opacity={op} transform={rotate}><SvgBaselineLabel layer={layer} x={lx} y={ly} /></g>
            }
            const lw = Math.max(24, Number(layer.width) || 240)
            const lh = Math.max(18, Number(layer.height) || 36)
            if (layer.pathCommands?.length) {
              return <g key={layer.id || idx} opacity={op} transform={layer.rotation ? 'rotate(' + layer.rotation + ' ' + (lx+lw/2) + ' ' + (ly+lh/2) + ')' : undefined}>
                <CurvedPlotfigLabel layer={layer} x={lx} y={ly} />
              </g>
            }
            const style = plotfigTextStyle(layer)
            const fs = style.fontSize
            const lineH = Math.round(fs * 1.36)
            const lines = String(layer.text || '').split(/\r?\n/)
            const anchor = layer.align === 'center' ? 'middle' : layer.align === 'right' ? 'end' : 'start'
            const tx = layer.align === 'center' ? lx + lw / 2 : layer.align === 'right' ? lx + lw - 6 : lx + 4
            const rot = layer.rotation ? `rotate(${Number(layer.rotation)} ${lx + lw / 2} ${ly + lh / 2})` : undefined
            return (
              <g key={layer.id || idx} opacity={op} transform={rot}>
                {layer.bgFill ? (
                  <rect
                    x={lx}
                    y={ly}
                    width={lw}
                    height={Math.max(lh, lines.length * lineH + 8)}
                    rx="6"
                    fill={layer.bgFill}
                  />
                ) : null}
                <text
                  {...style}
                  fill={layer.color || '#0f172a'}
                  textAnchor={anchor}
                >
                  {lines.map((ln, lineIdx) => (
                    <tspan key={lineIdx} x={tx} y={ly + fs + lineIdx * lineH}>
                      {ln || ' '}
                    </tspan>
                  ))}
                </text>
              </g>
            )
          }

          return null
        })}
      </svg>
    </div>
  )
}

function ArchivePreview({ record, initialVersion, researchCall, onBack }) {
  const [version, setVersion] = useState(initialVersion)
  const [loaded, setLoaded] = useState(null)
  const [busy, setBusy] = useState(false)
  const item = version === record.item.id ? record.item : loaded?.id === version ? loaded.item : null
  const error = loaded?.id === version && loaded.error
  useEffect(() => {
    if (version === record.item.id) return
    let active = true
    setLoaded(null)
    researchCall('plotfig', {
      action: 'getRecordVersion', figureId: record.figureId, canvasId: record.canvasId, itemId: version,
    }).then(item => {
      if (active) setLoaded({ id: version, item })
    }).catch(err => {
      if (active) setLoaded({ id: version, error: err.message })
    })
    return () => { active = false }
  }, [version, record, researchCall])

  async function download(format) {
    if (!item || busy) return
    setBusy(true)
    try {
      const bundle = format === 'pdf'
        ? await renderFigurePdf(researchCall, record, item)
        : await renderItemExportBundle(record.canvasId, item, format, {
            transparentBg: item.background === 'transparent',
          })
      triggerLocalDownload(bundle)
    } catch (error) {
      showToast({ id: 'plotfig-download', tone: 'error', text: error.message || '下载失败，请重试。' })
    } finally {
      setBusy(false)
    }
  }

  return <section className="jds-archive-preview" aria-label="旧版插图预览">
    <div className="jds-lib-topbar">
      <Button size="sm" variant="outline" onClick={onBack}>返回绘图库</Button>
      <h3>{item?.title || record.title}</h3>
      {record.versions.length > 1 && (
        <select aria-label="查看历史版本" value={version} onChange={e => setVersion(e.target.value)}>
          {record.versions.map((v, index) => <option key={v.id} value={v.id}>
            版本 {index + 1}{v.createdAt ? ' · ' + String(v.createdAt).slice(0, 10) : ''}
          </option>)}
        </select>
      )}
      <div className="jds-lib-topbar-actions">
        {['png', 'svg', 'pdf'].map(format =>
          <Button key={format} size="sm" variant="outline" disabled={!item || busy}
            onClick={() => void download(format)}>下载 {format.toUpperCase()}</Button>)}
      </div>
    </div>
    {item ? <>
      <div className="jds-archive-image" role="img" aria-label={item.title || record.title}>
        <PlotfigRecordThumbnail canvasId={record.canvasId} item={item} />
      </div>
      <p className="jds-muted">旧版插图 · 只读　{item.width} × {item.height}
        {item.modelLabel && ' · ' + item.modelLabel}</p>
      {item.prompt && <details><summary>生成提示词</summary><p>{item.prompt}</p></details>}
    </> : <p role="status">{error || '正在读取插图…'}</p>}
  </section>
}

export function PlotfigLibrary({ researchCall, initialTarget, onClosePreview, onOpenStudio, getStudioSessionId }) {
  const [target, select] = useState(initialTarget)
  const [query, search] = useState('')
  const [archive, setArchive] = useState(null)
  const [studio, setStudio] = useState(null)
  const [attempt, retry] = useState(0)
  const sessionId = getStudioSessionId?.()
  useEffect(() => {
    const jump = e => { select(e.detail); search('') }
    window.addEventListener(PLOTFIG_TARGET_EVENT, jump)
    return () => window.removeEventListener(PLOTFIG_TARGET_EVENT, jump)
  }, [])
  useEffect(() => {
    let active = true
    setArchive(null)
    researchCall('plotfig', { action: 'listRecords' })
      .then(data => { if (active) setArchive(data) })
      .catch(err => { if (active) setArchive({ error: err.message }) })
    return () => { active = false }
  }, [researchCall, attempt])
  useEffect(() => {
    let active = true
    setStudio(null)
    if (!sessionId) return
    researchCall('plotfig', { action: 'listStudioBoards', sessionId })
      .then(data => { if (active) setStudio(data || { boards: [] }) })
      .catch(err => { if (active) setStudio({ error: err.message }) })
    return () => { active = false }
  }, [researchCall, attempt, sessionId])

  const records = archive?.records || []
  const record = target && records.find(r => target.id ? r.id === target.id :
    (r.figureId && r.figureId === target.itemId) || r.versions.some(v => v.id === target.itemId))
  const version = record && record.figureId !== target.itemId && record.versions.some(v => v.id === target.itemId)
    ? target.itemId : record?.item.id
  const filter = query.trim().toLowerCase()
  const matches = records.filter(r => !filter || r.searchableText.includes(filter))
  const boards = (studio?.boards || []).filter(b => b.title.toLowerCase().includes(filter))
  const failure = message => <div className="jds-actions" role="alert">
    {message}<Button size="sm" variant="outline" onClick={() => retry(n => n + 1)}>重试</Button>
  </div>

  return <section className="jds-library-shell is-main" aria-label="科研绘图库">
    {!record && <header className="jds-lib-topbar">
      <h2 className="jds-lib-title">绘图库</h2>
      <div className="jds-lib-topbar-actions">
        <Input type="search" aria-label="检索绘图库" placeholder="搜索标题或提示词"
          value={query} onChange={e => search(e.target.value)} />
        <Button size="sm" variant="primary" onClick={() => void onOpenStudio({ editor: true })}>
          <PlotfigNavIcon size={14} />打开绘图工作台
        </Button>
      </div>
    </header>}
    {record
      ? <ArchivePreview key={record.id + ':' + version} record={record} initialVersion={version}
          researchCall={researchCall} onBack={() => { select(null); onClosePreview?.() }} />
      : <div className="jds-pflib-scroll">
          <nav className="jds-studio-boards" aria-label="当前项目画板">
            <h3>项目画板</h3>
            {studio?.error ? failure(studio.error) : !sessionId
              ? <p>打开本地工作区的对话后，可查看项目画板。</p>
              : !studio ? <p role="status">正在读取项目画板…</p>
              : boards.length ? boards.map(board =>
                <Button key={board.id} size="sm" variant="outline" title={board.title + ' · v' + board.version}
                  onClick={() => void onOpenStudio({ boardId: board.id, workspaceKey: studio.workspaceKey })}>
                  <span>{board.title}</span>
                </Button>)
              : <p>{filter ? '没有匹配的画板。' : '当前项目还没有画板。打开绘图工作台即可新建或选择模板。'}</p>}
          </nav>
          {archive?.error ? failure(archive.error) : !archive
            ? <p role="status">正在读取旧版插图…</p>
            : <>
                {target && <p role="status">找不到这幅旧版插图。</p>}
                {records.length > 0 && <>
                  <h3>旧版插图 <span>仅可查看和下载</span></h3>
                  {matches.length === 0 && <p>没有匹配的旧版插图。</p>}
                  <div className="jds-pflib-grid">
                    {matches.map(r => <button type="button" className="jds-pflib-card" key={r.id}
                      aria-label={'查看 ' + r.title} onClick={() => select({ id: r.id })}>
                      <div className="jds-pflib-card-stage">
                        <PlotfigRecordThumbnail canvasId={r.canvasId} item={r.item} />
                      </div>
                      <span className="jds-pflib-card-title">{r.title}</span>
                      <span className="jds-muted">{r.item.width} × {r.item.height}
                        {r.versions.length > 1 && ' · ' + r.versions.length + ' 个版本'}</span>
                    </button>)}
                  </div>
                </>}
              </>}
        </div>}
  </section>
}
