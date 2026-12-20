import React, { useEffect, useState } from 'react'
import { Button } from '@deepseek-ai/dsh-client-ui-primitives'
import { PlotfigTabIcon } from './tab-icons.jsx'
import { PlotfigLibrary } from './plotfig-library.jsx'

export { PlotfigLibraryNavIcon, PLOTFIG_TARGET_EVENT } from './plotfig-library.jsx'
export const PLOTFIG_PANEL_ID = 'jadense-plotfig'
export const PLOTFIG_TAB_ID = 'jadense-in-dsh:plotfig'
export const PLOTFIG_TAB_KIND = 'jadense-plotfig'

export function PlotfigTabTitle() {
  return (
    <>
      <PlotfigTabIcon size={15} className="jds-tab-chip-icon" />
      <span className="jds-tab-title">科研绘图</span>
    </>
  )
}

export function PlotfigMainPage(props) {
  return <PlotfigLibrary {...props} />
}

export function PlotfigSidebarTab({ useTabInfo, sessionId, researchCall, onOpenPlotfigMain }) {
  const target = useTabInfo?.()?.tab?.navigation?.params
  return <FigureStudio sessionId={sessionId} researchCall={researchCall} target={target}
    onOpenLibrary={() => onOpenPlotfigMain(null)} />
}

function FigureStudio({ sessionId, researchCall, target, onOpenLibrary }) {
  const [result, setResult] = useState(null)
  const [attempt, retry] = useState(0)
  const { boardId, workspaceKey, editor, jumpSeq } = target || {}
  useEffect(() => {
    let active = true
    setResult(null)
    researchCall('plotfig', { action: 'openStudio', sessionId, boardId, workspaceKey })
      .then(({ url }) => {
        if (!/^http:\/\/127\.0\.0\.1:\d+\/[a-f0-9]{48}\/$/.test(url)) throw Error('无效的绘图工作台地址。')
        if (active) setResult({ url: url + (boardId || editor ? '#canvas' : '') })
      })
      .catch(error => { if (active) setResult({ error: error.message || '工作台启动失败。' }) })
    return () => { active = false }
  }, [sessionId, researchCall, boardId, workspaceKey, editor, jumpSeq, attempt])

  return <section className="jds-figure-studio" aria-label="科研绘图侧边面板">
    <div className="jds-actions">
      <Button size="sm" variant="outline" onClick={onOpenLibrary}>绘图库</Button>
      {result?.url && <a href={result.url} target="_blank" rel="noopener noreferrer">在新窗口打开</a>}
    </div>
    {result?.url
      ? <iframe src={result.url} title="jds-figure 科研绘图工作台" referrerPolicy="no-referrer"
          sandbox="allow-scripts allow-same-origin allow-forms allow-downloads allow-popups allow-popups-to-escape-sandbox" />
      : <div className="jds-figure-loading" role="status">
          {result?.error || '正在打开项目绘图工作台…'}
          {result?.error && <Button size="sm" onClick={() => retry(n => n + 1)}>重试</Button>}
        </div>}
  </section>
}
