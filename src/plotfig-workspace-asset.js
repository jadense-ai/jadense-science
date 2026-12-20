// Resolve project files without importing them into the archive.
import { createHash } from 'node:crypto'
import { constants } from 'node:fs'
import { lstat, open, realpath, stat } from 'node:fs/promises'
import { dirname, extname, isAbsolute, relative, resolve, sep } from 'node:path'
import { buffer } from 'node:stream/consumers'
import { getSvc } from './research-mode.js'
/** 从会话自己的工作区注册信息或 cwd 取得根；来源记录只持久化根指纹与相对路径。 */
export async function sessionWorkspace(ctx, session) {
  if (!session?.id) return null
  const registered = getSvc(ctx, 'workspaceRegistry')?.list?.().find(ws => ws.sessionIds?.includes(session.id))
  const rawCwd = getSvc(ctx, 'workingDirectory')?.get?.(session) || session.header?.cwd || session.cwd
  const raw = registered?.path || rawCwd
  if (!raw || !isAbsolute(raw)) return null
  const root = await realpath(raw)
  const key = createHash('sha256').update(process.platform === 'win32' ? root.toLowerCase() : root).digest('hex')
  const cwd = !rawCwd || rawCwd === raw || !isAbsolute(rawCwd) ? root : await realpath(rawCwd).catch(() => rawCwd)
  return { root, key, cwd }
}

function inside(root, path) {
  const rel = relative(root, path)
  if (isAbsolute(rel) || rel === '..' || rel.startsWith('..' + sep)) throw new Error('文件路径超出当前会话工作区。')
  return rel.split(sep).join('/')
}

/** 可选来源允许暂缺。验证最近存在的祖先，避免以缺失文件名记录跳出工作区的链接。 */
async function localFile(root, value, allowMissing = false) {
  if (typeof value !== 'string' || !value.trim()) throw new Error('请指定工作区文件路径。')
  const candidate = resolve(root, value)
  inside(root, candidate)
  let cursor = candidate
  for (;;) {
    try {
      await lstat(cursor)
      break
    } catch (error) {
      if (!allowMissing || error.code !== 'ENOENT' || cursor === root) throw error
      cursor = dirname(cursor)
    }
  }
  const canonical = await realpath(cursor)
  inside(root, canonical)
  const info = await stat(canonical, { bigint: true })
  const exists = cursor === candidate
  if (exists ? !info.isFile() : !info.isDirectory()) throw new Error('来源路径需要指向工作区中的文件。')
  const path = resolve(canonical, relative(cursor, candidate))
  return { path, relativePath: inside(root, path), info, exists }
}

/** Look up exactly the delivered SVG or the sibling SVG of a linked local preview.
 * Missing files keep their canonical identity so historical assets can still open. */
export async function resolveDeliveredSvg(ctx, session, input, workspace) {
  if (workspace === undefined) workspace = await sessionWorkspace(ctx, session)
  if (!workspace) throw new Error('科研插图需要当前对话的工作目录。')
  const companion = !input.filePath && typeof input.previewPath === 'string'
  const value = companion ? input.previewPath : input.filePath
  if (typeof value !== 'string' || !value.trim()) throw new Error('请指定工作区内的 SVG 成图。')
  const extension = extname(value)
  if (companion ? !/^\.(?:png|jpe?g|webp)$/i.test(extension) : !/^\.svg$/i.test(extension)) {
    throw new Error('成图需要 SVG 文件，预览可使用同名的 PNG、JPEG 或 WebP。')
  }
  // Native Markdown and the model's file tools resolve links from the chat's working directory.
  const path = resolve(workspace.cwd, value)
  const linkedFile = await localFile(workspace.root, path, true)
  const svg = companion ? await localFile(workspace.root, path.slice(0, -extension.length) + '.svg', true) : linkedFile
  return { workspaceKey: workspace.key, filePath: svg.relativePath, available: linkedFile.exists && svg.exists, companion }
}

export async function readWorkspaceArtwork(ctx, session, input, maxBytes) {
  const workspace = await sessionWorkspace(ctx, session)
  if (!workspace) throw new Error('请先在当前 DSH 会话打开工作目录。')
  const output = await localFile(workspace.root, input.filePath)
  const file = await open(output.path, constants.O_RDONLY | (constants.O_NOFOLLOW || 0) | (constants.O_NONBLOCK || 0))
  let bytes
  try {
    // 读同一打开句柄。再次核对真实路径与打开文件身份，避免解析之后目录或链接被换成另一份文件。
    const info = await file.stat({ bigint: true })
    const checked = await localFile(workspace.root, output.relativePath)
    if (output.info.dev !== info.dev || output.info.ino !== info.ino || checked.info.dev !== info.dev || checked.info.ino !== info.ino) {
      throw new Error('成图文件在读取时发生替换，请重新打开已保存的文件。')
    }
    if (!info.isFile() || info.size > maxBytes) throw new Error('本地成图应为不超过 30 MB 的图片文件。')
    bytes = await buffer(file.createReadStream({ start: 0, end: maxBytes, autoClose: false }))
    if (bytes.length > maxBytes) throw new Error('本地成图应为不超过 30 MB 的图片文件。')
    const after = await file.stat({ bigint: true })
    if (after.mtimeNs !== info.mtimeNs || after.size !== info.size || BigInt(bytes.length) !== info.size) {
      throw new Error('成图文件仍在写入，请等待保存完成后再打开。')
    }
  } finally {
    await file.close()
  }
  return { bytes, workspaceKey: workspace.key }
}
