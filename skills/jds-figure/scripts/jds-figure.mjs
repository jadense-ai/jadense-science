#!/usr/bin/env node
import { resolve, join, basename } from 'node:path'
import { readFileSync, existsSync } from 'node:fs'
import { spawn } from 'node:child_process'
import { parseArgs } from 'node:util'
import {
  init,
  root,
  asset,
  canvas,
  commit,
  getBoard,
  history,
  local,
  json,
  patch,
  project,
  version,
  id,
} from '../engine/storage.js'
import {
  addBoard,
  applyTarget,
  check,
  choose,
  context,
  importFile,
  importSvg,
  makeTemplate,
  propose,
  redraw,
  restore,
  stage,
  summary,
} from '../engine/workflow.js'
import { publish, layout } from '../engine/render.js'
import { isolated } from '../engine/browser.js'
import { serve } from '../engine/server.js'
import { indexMaterials, inventory, plan, reply, review, savePlan } from '../engine/planning.js'
import { capabilities, generate } from '../providers/index.js'
import { conferences, journals, publication } from '../engine/profiles.js'

const options = {}
options.query = { type: 'string' }
for (const name of ['conference', 'publication-stage', 'figure-type']) options[name] = { type: 'string' }
for (const name of 'project id file source data brief journal column width version layer layers from port format dpi template discipline language provider model prompt mask refs request ratio reason stage key browser figure'.split(
  ' ',
))
  options[name] = { type: 'string' }
for (const name of 'json open gray transparent fix force auto derive ai help'.split(' '))
  options[name] = { type: 'boolean' }
const help =
  'jds-figure <context|browser|init|serve|index|plan|reply|review|propose|choose|inspect|import|asset|generate|edit|redraw|layout|render|check|export|history|restore|gallery|templates|journals|conferences|stage> [--project DIR] [--browser PATH] [--id BOARD] [--journal ID | --conference ID] [--publication-stage review|final] [--figure-type TYPE] [--query TEXT] [--json]  ·  references/cli.md'
async function main() {
  const {
    values: a,
    positionals: [cmd, arg],
  } = parseArgs({ options, allowPositionals: true })
  if (!cmd || a.help || cmd === 'help') return help
  if (a.browser) process.env.JDS_BROWSER = resolve(a.browser)
  if (cmd === 'browser')
    return isolated(async (page, entry) => ({ ...entry, version: page.context().browser().version() }))
  const cwd = resolve(a.project || '.')
  const read = (file) => readFileSync(resolve(file))
  const input = (file) => json(resolve(file))
  a.publicationStage = a['publication-stage']
  a.figureType = a['figure-type']
  if (cmd === 'journals' || cmd === 'conferences') {
    if (!arg) return cmd === 'journals' ? journals : conferences
    return publication({ ...a, [cmd.slice(0, -1)]: arg })
  }
  if (cmd === 'gallery') {
    const catalog = json(join(root, 'assets/gallery/index.json'))
    const entry = (row) => ({ ...row, file: join(root, 'assets/gallery', row.file) })
    if (arg) {
      const match = catalog.find(row => row.id === arg)
      if (!match) throw Error('Unknown gallery figure ' + arg)
      return entry(match)
    }
    const terms = (a.query || '').toLowerCase().trim().split(/\s+/)
    return catalog.filter(row => {
      if (a.journal && row.journal.toLowerCase() !== a.journal.trim().toLowerCase()) return false
      const text = [row.title, row.caption, row.doi, row.journal, row.year, row.id, ...row.authors].join(' ').toLowerCase()
      return terms.every(term => text.includes(term))
    }).map(entry)
  }
  if (cmd === 'templates') {
    if (arg) return json(local(root, 'templates/' + id(arg) + '/guide.json'))
    const catalog = json(join(root, 'templates/index.json'))
    if (!a.discipline) return catalog
    const field = a.discipline.trim().toLowerCase()
    return catalog.filter(({ discipline }) =>
      [discipline.id, discipline.en, discipline.zh].some((name) => name.toLowerCase() === field),
    )
  }
  if (cmd === 'context' && !existsSync(join(cwd, '.jds-figure/project.json')))
    return { initialized: false, capabilities }
  const dir = init(cwd)
  const attach = (file, type) => file && asset(dir, read(file), basename(file), { type })
  const key = a.id || arg || canvas(dir).selection?.board || project(dir).chosen
  const selected = () => getBoard(dir, key)
  const layers = a.layers?.split(',') || []
  if (cmd === 'init' || cmd === 'context') return { ...context(dir), capabilities }
  if (cmd === 'index') return a.file ? indexMaterials(dir, a.file) : inventory(dir, true)
  if (cmd === 'plan') {
    const revision = a.version == null ? undefined : Number(a.version)
    if (!a.file) return plan(dir, revision)
    const data = input(a.file)
    return savePlan(dir, { ...data, reason: a.reason || data.reason }, revision)
  }
  if (cmd === 'reply') return reply(dir, a.id, a.reason)
  if (cmd === 'review') return review(dir, key, Number(a.version), input(a.file))
  if (cmd === 'serve') {
    const server = await serve(dir, a)
    if (a.open) {
      const [bin, args] =
        process.platform === 'win32'
          ? ['rundll32.exe', ['url.dll,FileProtocolHandler']]
          : [process.platform === 'darwin' ? 'open' : 'xdg-open', []]
      const child = spawn(bin, [...args, server.url], { windowsHide: true, detached: true, stdio: 'ignore' })
      child.on('error', (e) => console.error(e.message))
      child.unref()
    }
    process.once('SIGINT', server.close)
    process.once('SIGTERM', server.close)
    return { url: server.url }
  }
  if (cmd === 'stage') return stage(dir, a.stage || arg)
  if (cmd === 'asset')
    return {
      path: asset(dir, read(a.file), basename(a.file), {
        type: a.ai ? 'ai' : 'import',
        model: a.model,
        prompt: a.prompt,
      }),
    }
  if (cmd === 'generate') {
    const provider = a.provider || process.env.JDS_IMAGE_PROVIDER
    const modelId = a.model || process.env.JDS_IMAGE_MODEL
    const apiKey = process.env.JDS_IMAGE_KEY,
      baseUrl = process.env.JDS_IMAGE_URL
    if (!modelId || !apiKey || !baseUrl) throw Error('Configure JDS_IMAGE_MODEL, JDS_IMAGE_KEY and JDS_IMAGE_URL')
    return generate(
      dir,
      { ...a, refs: a.refs?.split(',') || [], requestId: a.request },
      { target: { protocol: provider, modelId, apiKey, baseUrl: baseUrl.replace(/\/$/, '') } },
    )
  }
  if (cmd === 'propose') {
    if (a.template) {
      const b = makeTemplate(dir, a.template, a.language)
      const saved = addBoard(dir, applyTarget(b, a, plan(dir).brief), 'template')
      const result = await publish(dir, saved, { preview: true })
      return { ...summary(getBoard(dir, b.id)), ...result }
    }
    return propose(dir, {
      ...a,
      brief: a.brief || arg,
      data: attach(a.data, 'data'),
      drafts: a.file && input(a.file),
    })
  }
  if (cmd === 'choose')
    return summary(choose(dir, key, { ...a, layers, rationale: a.reason, by: a.auto ? 'agent' : 'user' }))
  if (cmd === 'import')
    return summary(
      await importFile(dir, a.file, {
        key: a.id,
        figure: a.figure,
        source: attach(a.source, 'source'),
        data: attach(a.data, 'data'),
      }),
    )
  if (cmd === 'inspect')
    return {
      board: a.version ? version(dir, key, a.version) : selected(),
      canvas: canvas(dir),
      history: history(dir, key),
    }
  if (cmd === 'history') return history(dir, key)
  if (cmd === 'restore') return summary(restore(dir, key, a.version, a.derive))
  if (cmd === 'edit') return summary(patch(dir, key, Number(a.version), input(a.file), !a.ai))
  if (cmd === 'redraw')
    return summary(
      await redraw(dir, selected(), {
        data: attach(a.data, 'data'),
        source: attach(a.source, 'source'),
        board: a.file && (/\.svg$/i.test(a.file) ? await importSvg(dir, read(a.file)) : input(a.file)),
      }),
    )
  if (cmd === 'layout') return summary(commit(dir, layout(selected(), a), 'layout'))
  if (cmd === 'check') {
    const report = await check(dir, selected(), a.fix)
    if (report.issues.some((i) => i.level === 'error')) process.exitCode = 1
    return report
  }
  if (cmd === 'render' || cmd === 'export') {
    const results = []
    for (const format of (cmd === 'render' ? 'png' : a.format || 'svg')
      .split(',')
      .sort((x, y) => Number(x === 'zip') - Number(y === 'zip'))) {
      if (format === 'zip' && process.exitCode) continue
      let b = selected()
      if (a.layer || layers.length) {
        const ids = a.layer ? [a.layer] : layers
        b = { ...b, layers: b.layers.filter((l) => ids.includes(l.id)) }
        if (!b.layers.length) throw Error('Selection empty')
        b.id += '-selection'
      }
      const result = await publish(dir, b, {
        ...a,
        format,
        preview: cmd === 'render',
        transient: !!(a.layer || layers.length),
      })
      if (!result.path) process.exitCode = 1
      results.push(result)
    }
    if (cmd === 'export' && !process.exitCode) stage(dir, 'delivered')
    return results.length === 1 ? results[0] : results
  }
  throw Error(help)
}
try {
  const value = await main()
  console.log(
    typeof value === 'string' ? value : JSON.stringify(value, null, process.argv.includes('--json') ? 0 : 2),
  )
} catch (e) {
  console.error(JSON.stringify({ error: e.message, branch: e.branch, code: e.code }))
  process.exitCode = 1
}
