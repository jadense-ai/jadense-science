import { existsSync } from 'node:fs'
import { stat } from 'node:fs/promises'
import { sessionWorkspace } from './plotfig-workspace-asset.js'
import { asset, boards, canvas, getBoard, hash, init, json, local, update } from '../skills/jds-figure/engine/storage.js'
import { raster } from '../skills/jds-figure/engine/render.js'
import { collectItemAssetIds, serializeItemToEditableSvg } from './plotfig-export.js'
import { readStaticSvg } from '../skills/jds-figure/engine/plotfig-svg-document.js'
import { serve } from '../skills/jds-figure/engine/server.js'

// Match only exports recorded by jds-figure. Opening a result should keep the native
// scene, source files, history and edits that happened after the export.
export async function studioDelivery(workspace, source, readArtwork) {
  const match = /^figures\/([a-zA-Z0-9][\w-]{0,127})\.svg$/.exec(source.filePath)
  if (!match || !source.available || workspace?.key !== source.workspaceKey) return null
  try {
    const dir = local(workspace.root, '.jds-figure')
    const boardId = match[1]
    const output = json(local(dir, 'records/' + boardId + '.json')).outputs.svg
    if (output?.file !== boardId + '.svg') return null
    const info = await stat(local(workspace.root, source.filePath))
    if (info.size !== output.bytes || !Number.isSafeInteger(output.version)) return null
    if (output.sha256) {
      const artwork = await readArtwork()
      if (artwork.workspaceKey !== workspace.key || hash(artwork.bytes) !== output.sha256) return null
    } else if (!(info.mtimeMs <= Date.parse(output.at) + 1)) return null
    const board = getBoard(dir, boardId)
    if (board.id !== boardId || board.version < output.version) return null
    return {
      studioBoard: boardId, workspaceKey: workspace.key, title: board.title || boardId,
      itemRevision: board.version, filePath: source.filePath, status: 'existing',
    }
  } catch {
    // Unrecognized files remain ordinary file links.
    return null
  }
}

export function archiveMaterial(workspace, bytes, name, model, prompt) {
  return asset(init(workspace), bytes, name, { type: 'ai', model, prompt })
}

// Browsing the library must never initialize a project or start a server.
export async function listStudioBoards(ctx, session) {
  const ws = await sessionWorkspace(ctx, session)
  if (!ws) return null
  const dir = local(ws.root, '.jds-figure')
  if (!existsSync(dir) || !existsSync(local(dir, 'figures'))) return null
  return {
    workspaceKey: ws.key,
    boards: boards(dir).map(({ id, title, version, at }) => ({ id, title: String(title || id), version, at }))
      .sort((a, b) => Date.parse(b.at) - Date.parse(a.at)),
  }
}

// Print the saved revision in memory without creating a project or importing it.
export async function printLegacyFigure(store, request) {
  const item = await store.getVersion(request)
  const urls = Object.create(null)
  for (const id of new Set(collectItemAssetIds(item))) {
    const { bytes, mime } = await store.readAssetBytes(request.canvasId, id)
    urls[id] = 'data:' + mime + ';base64,' + bytes.toString('base64')
  }
  const board = { ...item, printWidthMm: item.printWidthMm || 183 }
  const svg = serializeItemToEditableSvg(board, urls, { transparentBg: item.background === 'transparent' })
  readStaticSvg(svg)
  const { bytes } = await raster(svg, board, 'pdf')
  return { base64Data: bytes.toString('base64') }
}

export async function openStudio(service, input, session) {
  if (input.figureId || input.itemId || input.canvasId || input.legacy) throw Error('旧版插图仅支持查看和下载。')
  const ws = await sessionWorkspace(service.ctx, session)
  if (!ws) throw Error('请先打开一个本地科研工作区。')
  if (input.workspaceKey && ws.key !== input.workspaceKey) throw Error('请在交付插图的原工作区打开。')
  if (input.boardId) {
    const dir = local(ws.root, '.jds-figure')
    const board = getBoard(dir, input.boardId)
    if (board.id !== input.boardId) throw Error('画板与工程记录不一致。')
    update(dir, 'canvas.json', c => {
      if (c.selection?.board !== board.id) c.selection = { board: board.id, layers: [] }
    })
  }
  const dir = init(ws.root)
  if (!service.studios.has(ws.key)) {
    const pending = serve(dir).catch((e) => {
      service.studios.delete(ws.key)
      throw e
    })
    service.studios.set(ws.key, pending)
  }
  const studio = await service.studios.get(ws.key)
  if (input.boardId) await service.activateSessionFromSkill(session, 'studio')
  return { url: studio.url, selection: canvas(dir).selection, workspaceKey: ws.key }
}
