// Display project results and read-only links from historical tool receipts.
import React, { useEffect, useState } from 'react'
import { DisclosureRow } from '@deepseek-ai/dsh-client-ui-primitives'
import { resultFigureUrl } from './plotfig-link.js'
import { extractFigureDelivery } from './plotfig-delivery.js'
import { PlotfigNavIcon } from './tab-icons.jsx'

export { PlotfigNavIcon }

function LayersMiniIcon({ size = 14 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"
      strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
      <path d="m12 3 9 4.8-9 4.8-9-4.8L12 3Z" />
      <path d="m3 12.4 9 4.8 9-4.8" />
      <path d="m3 16.8 9 4.8 9-4.8" />
    </svg>
  )
}

function parseToolInputJson(block) {
  if (!block) return {}
  // DSH 提供惰性参数读取，进度行只读取摘要所需字段，避免反复解码整套图层。
  if (typeof block.args?.text === 'function') {
    return {
      action: block.args.text('action'),
      title: block.args.text('title'), prompt: block.args.textPrefix?.('prompt', 32),
    }
  }
  const raw = block.call?.argsRaw ?? block.argsRaw ?? block.input ?? block.args ?? block.arguments ?? block.toolCall?.args ?? block.toolCall?.input ?? null
  if (!raw) return {}
  if (typeof raw === 'object') return raw
  if (typeof raw === 'string') {
    try {
      const parsed = JSON.parse(raw)
      return parsed && typeof parsed === 'object' ? parsed : {}
    } catch {
      return {}
    }
  }
  return {}
}

function toolResultText(block) {
  if (!block) return null
  const raw = block.content ?? block.output?.content ?? block.output
  if (!raw) return null
  const textPart = Array.isArray(raw)
    ? raw.find(c => c?.type === 'text' && typeof c.text === 'string')
    : (typeof raw === 'string' ? { text: raw } : null)
  return textPart?.text || ''
}

const settledResults = new WeakMap()
function parseToolResultJson(block) {
  if (!block) return null
  if (settledResults.has(block)) return settledResults.get(block)
  let result = null
  try {
    result = JSON.parse(toolResultText(block))
  } catch {
    // 工具出错可返回普通文本，仍通过原生消息行展示错误原因。
  }
  settledResults.set(block, result)
  return result
}

// Only decode former tool names in saved conversations. They have no live handlers.
const archivedResults = new Set(['preview', 'generate', 'compose_artboard', 'update_layers', 'import_asset', 'import_svg', 'set_typography'])

/** 历史回复会随界面状态反复投影，每条已完成的正文只需解析一次。 */
const deliveredMarkdown = new WeakMap()
function turnFigureLinks(chat, turn, sessionId) {
  const figures = new Map()
  let closing = null
  let drawingTurn = false
  function visit(call) {
    if (!call) return
    for (const child of call.subCalls || []) visit(child)
    const name = call.call?.name || call.name
    if (call.kind !== 'tool-result' || call.isError || !['jadense_plotfig_canvas', 'jadense_plotfig_generate'].includes(name)) return
    const data = parseToolResultJson(call)
    const url = resultFigureUrl(data)
    if (!url || data.needsPrintWidth) return
    const action = parseToolInputJson(call).action
    if (action && !archivedResults.has(action)) return
    if (!action && data.isolatedFigure) return
    figures.set(url, data.title || data.artboard?.title || data.item?.title || figures.get(url) || '')
  }
  for (const key of chat?.locations?.getTurn(turn.turn ?? turn) || []) {
    const node = chat.nodes.get(key)
    if (node?.kind === 'tool-call') visit(node.data.root)
    if (node?.kind === 'turn-tail' && !node.data.branchUnavailable) closing = node.data.closing
    // 普通会话遇到未匹配的链接时不显示绘图提示。
    if (node?.kind === 'system-prompt' && node.data.text?.includes('# 攻玉可编辑科研插图准则')) drawingTurn = true
    if (node?.kind === 'context') {
      const { source, content } = node.data
      if (source?.kind === 'skill-invocation' && source.name === 'jds-figure') drawingTurn = true
      if (source?.kind === 'runtime-context' && content?.some(b => b.text?.includes('当前会话科研绘图上下文'))) drawingTurn = true
    }
  }
  let delivery = { files: [], linkedFigures: [] }
  if (closing && !closing.finalNode?.interrupted) {
    if (!deliveredMarkdown.has(closing)) {
      const text = closing.blocks.filter(b => b.kind === 'text').map(b => b.text).join('\n')
      deliveredMarkdown.set(closing, extractFigureDelivery(text, sessionId))
    }
    delivery = deliveredMarkdown.get(closing)
  }
  const linked = new Set(delivery.linkedFigures)
  return JSON.stringify({
    links: [...figures].filter(([url]) => !linked.has(url)),
    // DSH 仅在收到 turn/end 时发布 turn-tail。明确等待正常完成，再交付工作区文件。
    files: turn.end?.data?.reason?.kind === 'completed' ? delivery.files : [],
    linked: delivery.linkedFigures,
    messageId: closing?.finalNode?.messageId,
    lookupOnly: !drawingTurn,
  })
}

export function PlotfigTurnAssets({ turn, useChat, sessionId, researchCall }) {
  const selection = useChat(chat => turnFigureLinks(chat, turn, sessionId))
  const { links, files, linked, messageId, lookupOnly } = JSON.parse(selection)
  const requestKey = JSON.stringify([sessionId, messageId, lookupOnly, files])
  const [received, setReceived] = useState(null)
  const [attempt, setAttempt] = useState(0)
  useEffect(() => {
    if (!sessionId || !messageId || !files.length) return
    let active = true
    async function synchronize() {
      const results = await Promise.all(files.map(async file => {
        const name = (file.filePath || file.previewPath).split('/').pop()
        try {
          const result = await researchCall('plotfig', { action: 'syncWorkspaceSvg', sessionId, messageId, lookupOnly, ...file })
          const url = resultFigureUrl(result)
          return url ? { url, title: result.title || name } : null
        } catch (error) {
          return lookupOnly ? null : { name, error: error.message || '未能读取 SVG' }
        }
      }))
      if (active) setReceived({ key: requestKey, results: results.filter(Boolean) })
    }
    void synchronize()
    return () => { active = false }
  }, [researchCall, requestKey, attempt])

  const assets = new Map(links)
  const errors = []
  if (received?.key === requestKey) for (const result of received.results) {
    if (result.error) errors.push(result)
    else if (!linked.includes(result.url)) assets.set(result.url, result.title)
  }
  if (!assets.size && !errors.length) return null
  return <nav className="jds-pf-result-links" aria-label="本轮科研插图">
    {[...assets].map(([url, title], i) => <a href={url} key={url}>
      <LayersMiniIcon />{title ? '打开插图 · ' + title : assets.size > 1 ? '打开插图 ' + (i + 1) : '打开插图'}
    </a>)}
    {errors.map(({ name, error }, i) => <span key={i}>未能载入 {name} · {error}</span>)}
    {errors.length > 0 && <button type="button" onClick={() => setAttempt(value => value + 1)}>重新载入插图</button>}
  </nav>
}

export function PlotfigToolView({ phase, block, useDisclosure, inspect }) {
  const { expanded, toggle } = useDisclosure()
  const args = parseToolInputJson(block)
  const data = phase === 'result' ? parseToolResultJson(block) : null
  const failed = phase === 'result' && (block?.isError || !data)
  const error = failed && (toolResultText(block) || block?.error?.reason || '生成素材失败')
  const summary = failed ? error.split('\n')[0] : data?.title || data?.relativePath || args.title || args.prompt
  const url = resultFigureUrl(data)
  const expandable = Boolean(inspect || error || url || data?.relativePath)
  return <DisclosureRow icon={<LayersMiniIcon />} title="生成配图素材"
    titleClassName="jds-pf-row-title" running={phase !== 'result'} open={expanded && expandable}
    expandable={expandable} expandOnRowClick keepContentWhenOpen onToggle={toggle}
    collapsedContent={summary && <>
      <span className="jds-pf-row-separator" data-shimmer-decoration aria-hidden="true" />
      <span className="jds-pf-row-summary" data-error={failed || undefined} title={summary}>{summary}</span>
    </>}>
    {expanded && expandable && <div className="jds-pf-row-detail">
      {error && <span>{error}</span>}
      {data?.relativePath && <span>{data.relativePath}</span>}
      {url && <a href={url}>查看插图</a>}
      {inspect && <button type="button" onClick={inspect}>查看调用详情</button>}
    </div>}
  </DisclosureRow>
}
