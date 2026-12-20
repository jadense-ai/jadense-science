// Resolve only native project exports or previously recorded archive links.
// A plain SVG stays a workspace file, even when a chat is replayed.
import { createHash } from 'node:crypto'
import { readWorkspaceArtwork, resolveDeliveredSvg, sessionWorkspace } from './plotfig-workspace-asset.js'

const digest = value => createHash('sha256').update(value).digest('hex')
const pathKey = path => process.platform === 'win32' ? path.toLowerCase() : path

export async function syncDeliveredSvg(service, input, session, maxBytes) {
  if (!session?.id || (input.sessionId && input.sessionId !== session.id)) throw Error('请先打开交付这幅插图的对话。')
  const workspace = await sessionWorkspace(service.ctx, session)
  const source = await resolveDeliveredSvg(service.ctx, session, input, workspace)
  if (input.messageId) {
    const key = digest(JSON.stringify([source.workspaceKey, pathKey(source.filePath), String(input.messageId)]))
    const archived = await service.store.linkedFigure(session.id, key)
    if (archived) return archived
  }
  if (!source.available || !source.filePath.startsWith('figures/')) return null
  const { studioDelivery } = await import('./plotfig-studio.js')
  return studioDelivery(workspace, source, () =>
    readWorkspaceArtwork(service.ctx, session, { filePath: source.filePath }, maxBytes))
}
