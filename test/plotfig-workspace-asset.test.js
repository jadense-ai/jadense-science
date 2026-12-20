import assert from 'node:assert/strict'
import { mkdir, mkdtemp, readFile, rm, symlink, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import test from 'node:test'
import { sessionWorkspace, readWorkspaceArtwork, resolveDeliveredSvg } from '../src/plotfig-workspace-asset.js'

test('project links resolve relative to the chat, match same-name previews and reject linked paths outside the root', async t => {
  const root = await mkdtemp(join(tmpdir(), 'jds-workspace-'))
  t.after(() => rm(root, { recursive: true, force: true }))
  const project = join(root, 'project')
  const cwd = join(project, '研究')
  const session = { id: 'experiment', cwd }
  const ctx = { workspaceRegistry: { list: () => [{ path: project, sessionIds: [session.id] }] } }
  await mkdir(cwd, { recursive: true })
  await writeFile(join(cwd, 'test.svg'), 'correct')
  await writeFile(join(cwd, 'test.png'), 'preview')
  await writeFile(join(project, 'test.svg'), 'wrong')
  const ws = await sessionWorkspace(ctx, session)
  assert.equal(ws.root, project)
  const source = await resolveDeliveredSvg(ctx, session, { previewPath: 'test.png' }, ws)
  assert.equal(source.filePath, '研究/test.svg')
  assert.ok(source.available)
  assert.equal((await readWorkspaceArtwork(ctx, session, source, 100)).bytes.toString(), 'correct')
  await assert.rejects(readWorkspaceArtwork(ctx, session, source, 3), /30 MB/)
  await symlink(root, join(project, 'outside'), process.platform === 'win32' ? 'junction' : 'dir')
  await assert.rejects(resolveDeliveredSvg(ctx, session, { filePath: '../outside/missing.svg' }, ws), /超出/)
  await writeFile(join(root, 'secret.svg'), 'external artwork')
  await assert.rejects(readWorkspaceArtwork(ctx, session, { filePath: 'outside/secret.svg' }, 100), /超出/)
})
