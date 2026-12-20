// 科研绘图技能、工作区图像素材生成及用户编辑器的宿主服务。
import { SCIENCE_COMMAND_BY_ID } from './science-commands.js'
import { hasScienceCommandGesture, ScienceCommandTurns } from './science-gestures.js'
import { createHash, randomUUID } from 'node:crypto'
import { mkdir, readFile, realpath, rename, rm, stat, writeFile } from 'node:fs/promises'
import { basename, isAbsolute, join, relative, resolve, sep } from 'node:path'
import { paperDirectory } from './files.js'
import { PlotfigAccount } from './plotfig-account.js'
import { PLOTFIG_HARNESS_POLICY, PLOTFIG_RESOURCE_BASE } from './plotfig-guides.js'
import { syncDeliveredSvg } from './plotfig-svg-delivery.js'
import { getSvc } from './research-mode.js'
import {
  decodePngRgba,
  encodePngRgba,
  hasMeaningfulTransparency,
  inspectImageBytes,
  removeSolidBackground,
} from './plotfig-pixels.js'
import {
  composeScientificPrompt,
  dispatchByokImageGeneration,
  PLOTFIG_ASPECT_RATIOS,
  PLOTFIG_STYLE_PRESETS,
  PlotfigConfigStore,
} from './plotfig-providers.js'
import { PlotfigStore } from './plotfig-store.js'
import { sessionWorkspace } from './plotfig-workspace-asset.js'

const MAX_LOCAL_REF_BYTES = 30 * 1024 * 1024

const PLOTFIG_COMMAND = SCIENCE_COMMAND_BY_ID['plotfig-sci']
export const PLOTFIG_SKILL_NAME = PLOTFIG_COMMAND.name
export const PLOTFIG_SKILL_PROVIDER = PLOTFIG_COMMAND.provider
export const PLOTFIG_SKILL_SOURCE = 'bundled'
export const PLOTFIG_SKILL_RANK = 600
export const PLOTFIG_SKILL_DESCRIPTION =
  '用 jds-figure 规划、绘制和续改科研插图，支持数据图、三维场景、期刊与会议规范检查和多格式导出。'

// 与 @deepseek-ai/dsh-tool-skill 的 SKILL_GESTURE 与用户源校验保持一致：
// 仅识别直接用户输入（source.kind === 'user'）中的独立空白边界 /jds-figure 词元，避免文件路径或工具输出伪造激发。
export function hasPlotfigSkillGesture(messages, skillName = PLOTFIG_SKILL_NAME) {
  return hasScienceCommandGesture(messages, PLOTFIG_COMMAND, skillName)
}

export { PLOTFIG_HARNESS_POLICY }

async function atomicWriteJson(filePath, data) {
  await mkdir(resolve(filePath, '..'), { recursive: true })
  const tmp = `${filePath}.tmp-${randomUUID()}`
  try {
    await writeFile(tmp, JSON.stringify(data, null, 2) + '\n', 'utf8')
    await rename(tmp, filePath)
  } finally {
    await rm(tmp, { force: true }).catch(() => {})
  }
}

async function writeWorkspaceImage(project, bytes, { mime, ext, width, height }, metadata) {
  const directory = await paperDirectory(project, 'figures/materials')
  const filePath = join(directory, 'figure-' + randomUUID() + '.' + ext)
  const temporary = filePath + '.tmp'
  try {
    await writeFile(temporary, bytes, { flag: 'wx' })
    await rename(temporary, filePath)
  } finally {
    await rm(temporary, { force: true }).catch(() => {})
  }
  return { file_path: filePath, relativePath: relative(project, filePath).split(sep).join('/'), mime, width, height, ...metadata }
}

export class PlotfigService {
  constructor({ ctx, account, dshHome, dataRoot, fetchFn }) {
    this.ctx = ctx
    this.fetchFn = fetchFn || fetch
    this.accountImages = new PlotfigAccount(account)
    this.configStore = new PlotfigConfigStore(dataRoot, ctx?.credentials, this.fetchFn, opts => this.accountImages.catalog(opts))
    this.store = new PlotfigStore(dshHome)
    this.modeFile = join(dataRoot, 'plotfig-mode.json')
    this.modeLoaded = false
    this.modeState = { version: 1, sessions: {} }
    this.promptCache = new WeakMap()
    this.commandTurns = new ScienceCommandTurns(PLOTFIG_COMMAND)
    this.inflight = new Map()
    this.receipts = new Map()
    this.skillInvalidators = new Set()
    this.studios = new Map()
  }

  invalidateSkillCatalog() {
    for (const invalidate of this.skillInvalidators) {
      try {
        invalidate()
      } catch {
        // 宿主技能缓存刷新失败不影响主流程
      }
    }
  }

  async ensureModeLoaded() {
    if (this.modeLoaded) return this.modeState
    try {
      const saved = JSON.parse(await readFile(this.modeFile, 'utf8'))
      if (saved && typeof saved === 'object' && saved.sessions && typeof saved.sessions === 'object') {
        this.modeState = {
          ...saved,
          version: 1,
          sessions: { ...saved.sessions },
        }
      }
    } catch {
      // 首次启动默认所有会话关闭科研绘图注入
    }
    this.modeLoaded = true
    return this.modeState
  }

  async saveModeState() {
    const entries = Object.entries(this.modeState.sessions || {})
    if (entries.length > 300) {
      this.modeState.sessions = Object.fromEntries(entries.slice(-300))
    }
    await atomicWriteJson(this.modeFile, this.modeState)
    this.ctx?.emit?.('system-prompt/change')
  }

  async getSessionPlotfigState(session) {
    await this.ensureModeLoaded()
    const pub = await this.configStore.getPublicConfig()
    const sessionId = session?.id || ''
    const saved = (sessionId && this.modeState.sessions[sessionId]) || {}
    const selectedModelKey = saved.modelKey || this.configStore.data.defaultModelKey || pub.defaultModelKey
    const stylePreset = PLOTFIG_STYLE_PRESETS.find(s => s.id === saved.stylePreset)?.id || ''
    const aspectRatio = Object.hasOwn(PLOTFIG_ASPECT_RATIOS, saved.aspectRatio) ? saved.aspectRatio : ''

    return {
      sessionId: sessionId || null,
      enabled: Boolean(saved.enabled),
      modelKey: selectedModelKey,
      stylePreset,
      aspectRatio,
      transparentBg: Boolean(saved.transparentBg),
      availableModels: pub.availableModels,
      accountModelNotice: pub.accountModelNotice,
      stylePresets: pub.stylePresets,
      aspectRatios: pub.aspectRatios,
    }
  }

  async buildPromptBlocks(session) {
    if (this.commandTurns.shadowed.has(session)) return { policy: '', context: '' }
    await this.ensureModeLoaded()
    if (!this.modeState.sessions[session?.id]?.enabled) return { policy: '', context: '' }
    const st = await this.getSessionPlotfigState(session)
    if (!st.enabled) return { policy: '', context: '' }

    const lines = ['## 当前会话科研绘图上下文', '绘图指南目录：' + PLOTFIG_RESOURCE_BASE.path]
    const workspace = await sessionWorkspace(this.ctx, session).catch(() => null)
    if (workspace) lines.push('jds-figure 工程根目录（--project 参数）：' + JSON.stringify(workspace.root.replaceAll('\\', '/')))
    if (workspace && workspace.cwd !== workspace.root) {
      lines.push('当前对话目录与工程根目录不同，最终回复请使用导出文件的绝对路径。')
    }
    if (st.availableModels.length) {
      lines.push('可用图像素材模型（显示名、modelKey）：' + JSON.stringify(st.availableModels.map(m => [m.modelName || m.label, m.modelKey])))
      lines.push('默认图像素材模型：' + (st.modelKey || '按图像设置选择'))
    }
    if (st.transparentBg) lines.push('生成配图素材时偏好透明背景。')

    return {
      policy: PLOTFIG_HARNESS_POLICY,
      context: lines.join('\n'),
    }
  }

  async activateSessionFromSkill(session, activatedBy = 'slash-skill') {
    if (!session?.id) return false
    await this.ensureModeLoaded()
    const prev = this.modeState.sessions[session.id]
    if (prev?.enabled) return false
    this.modeState.sessions[session.id] = {
      ...(prev || {}),
      enabled: true,
      activatedBy,
      activatedAt: new Date().toISOString(),
    }
    await this.saveModeState()
    return true
  }

  async buildSkillContent() {
    const pub = await this.configStore.getPublicConfig().catch(() => null)
    const defaultModel =
      pub?.availableModels?.find(m => m.modelKey === pub.defaultModelKey) ||
      pub?.availableModels?.[0] ||
      null
    const modelDesc = defaultModel
      ? `${defaultModel.modelName || defaultModel.label}${defaultModel.providerName ? ` (${defaultModel.providerName})` : ''} (${defaultModel.modelKey})`
      : (pub?.accountModelNotice || '尚未配置图像模型；定量数据图与矢量画板可直接免费构建，如需 AI 生图请引导用户在「设置 → 图像模型」配置供应商并在「设置 → 工具管理 → 科研绘图」选择默认模型。')
    const lines = [
      '绘图指南目录：' + PLOTFIG_RESOURCE_BASE.path,
      '默认图像素材模型：' + modelDesc,
    ]
    return `${PLOTFIG_HARNESS_POLICY}\n\n${lines.join('\n')}`
  }

  installPromptHooks(scopeCtx = this.ctx) {
    const mountSkill = targetCtx => {
      const skills = getSvc(targetCtx, 'skills')
      if (!skills) return
      let control = null
      const invocation = { modelInvocable: false, userInvocable: true }
      const candidate = {
        name: PLOTFIG_SKILL_NAME,
        description: PLOTFIG_SKILL_DESCRIPTION,
        invocation,
        provider: PLOTFIG_SKILL_PROVIDER,
        source: PLOTFIG_SKILL_SOURCE,
        rank: PLOTFIG_SKILL_RANK,
        resourceBase: PLOTFIG_RESOURCE_BASE,
        locator: PLOTFIG_RESOURCE_BASE.path + '/SKILL.md',
      }
      let disposeSkill = null
      if (typeof skills.registerProvider === 'function') {
        disposeSkill = skills.registerProvider(ctrl => {
          control = ctrl || null
          return {
            name: PLOTFIG_SKILL_PROVIDER,
            list: async () => [candidate],
            get: async cand => {
              const requested = typeof cand === 'string' ? cand : cand?.name
              if (requested && requested !== PLOTFIG_SKILL_NAME) return undefined
              return {
                name: PLOTFIG_SKILL_NAME,
                description: PLOTFIG_SKILL_DESCRIPTION,
                invocation,
                provider: PLOTFIG_SKILL_PROVIDER,
                source: PLOTFIG_SKILL_SOURCE,
                resourceBase: PLOTFIG_RESOURCE_BASE,
                content: await this.buildSkillContent(),
              }
            },
          }
        })
      } else if (typeof skills.register === 'function') {
        disposeSkill = skills.register({
          name: PLOTFIG_SKILL_NAME,
          description: PLOTFIG_SKILL_DESCRIPTION,
          invocation,
          provider: PLOTFIG_SKILL_PROVIDER,
          source: PLOTFIG_SKILL_SOURCE,
          resourceBase: PLOTFIG_RESOURCE_BASE,
          content: PLOTFIG_HARNESS_POLICY,
        })
      }
      const invalidate = () => {
        try {
          control?.invalidate?.()
        } catch {
          // 忽略宿主清理期间的缓存失效异常
        }
      }
      this.skillInvalidators.add(invalidate)
      targetCtx.effect?.(() => () => {
        this.skillInvalidators.delete(invalidate)
        disposeSkill?.()
      })
    }

    const mountSystemPrompt = targetCtx => {
      const systemPrompt = getSvc(targetCtx, 'systemPrompt')
      if (!systemPrompt) return

      const disposeSec = systemPrompt.section({
        name: 'jadense:plotfig-policy',
        order: 955,
        interpolate: false,
        text: context => {
          const session = context?.agent?.session
          return (session && this.promptCache.get(session)?.policy) || ''
        },
      })

      const disposeCtx = systemPrompt.context({
        name: 'jadense:plotfig-context',
        order: 155,
        interpolate: false,
        text: context => {
          const session = context?.agent?.session
          return (session && this.promptCache.get(session)?.context) || ''
        },
      })

      const disposeAssemble = targetCtx.on?.(
        'system-prompt/assemble',
        async (_assembly, context, next) => {
          const session = context?.agent?.session
          if (!session) return next()
          const computed = await this.buildPromptBlocks(session)
          this.promptCache.set(session, computed)
          const assembly = await next()

          const secIdx = assembly.sections.findIndex(s => s.name === 'jadense:plotfig-policy')
          if (computed.policy) {
            const entry = { name: 'jadense:plotfig-policy', text: computed.policy, interpolate: false }
            if (secIdx >= 0) assembly.sections[secIdx] = entry
            else assembly.sections.push(entry)
          } else if (secIdx >= 0) {
            assembly.sections.splice(secIdx, 1)
          }

          const ctxIdx = assembly.contexts.findIndex(c => c.name === 'jadense:plotfig-context')
          if (computed.context) {
            const entry = { name: 'jadense:plotfig-context', text: computed.context, interpolate: false }
            if (ctxIdx >= 0) assembly.contexts[ctxIdx] = entry
            else assembly.contexts.push(entry)
          } else if (ctxIdx >= 0) {
            assembly.contexts.splice(ctxIdx, 1)
          }

          return assembly
        },
        { prepend: true },
      )

      targetCtx.effect?.(() => () => {
        disposeAssemble?.()
        disposeSec?.()
        disposeCtx?.()
      })
    }

    // 监听原生 agent/pre-step：当用户消息中携带 /jds-figure 技能调用时，持久化激活当前会话的动态绘图上下文与多轮续期策略。
    const disposePreStep = scopeCtx?.on?.(
      'agent/pre-step',
      async (payload, next) => {
        const session = payload?.agent?.session
        if (session && await this.commandTurns.shouldActivate(scopeCtx, payload)) {
          await this.activateSessionFromSkill(session).catch(() => {})
        }
        return next()
      },
      { prepend: true },
    )
    scopeCtx?.effect?.(() => () => {
      disposePreStep?.()
      for (const pending of this.studios.values()) pending.then(s => s.close(), () => {})
      this.studios.clear()
    })

    if (typeof scopeCtx?.inject === 'function') {
      scopeCtx.inject(['skills'], sub => mountSkill(sub))
      scopeCtx.inject(['systemPrompt'], sub => mountSystemPrompt(sub))
    } else {
      if (getSvc(scopeCtx, 'skills')) mountSkill(scopeCtx)
      if (getSvc(scopeCtx, 'systemPrompt')) mountSystemPrompt(scopeCtx)
    }
  }

  async resolveReferenceImages(workspace, refs) {
    if (!Array.isArray(refs) || !refs.length) return []
    const resolved = []

    for (const rawRef of refs.slice(0, 6)) {
      const ref = String(rawRef || '').trim()
      if (!ref) continue
      const allowedRoot = workspace.root
      const candidatePath = resolve(workspace?.cwd || allowedRoot, ref)
      const realCandidate = await realpath(candidatePath)
      const rel = relative(allowedRoot, realCandidate)
      if (isAbsolute(rel) || rel === '..' || rel.startsWith('..' + sep)) {
        throw new Error('Agent 只能引用当前会话工作区目录内的参考图片。')
      }
      const info = await stat(realCandidate)
      if (!info.isFile() || info.size > MAX_LOCAL_REF_BYTES) {
        throw new Error('本地参考图片不存在或超过 30 MB 限制。')
      }
      const bytes = await readFile(realCandidate)
      const inspected = inspectImageBytes(bytes)
      resolved.push({
        mime: inspected.mime,
        bytes,
        dataUrl: `data:${inspected.mime};base64,${bytes.toString('base64')}`,
      })
    }

    return resolved
  }

  async generateWorkspaceImage(input, session, exec) {
    if (!exec) throw new Error('请通过当前会话的图像素材工具发起生成。')
    const initialConnection = this.accountImages.connection()
    const workspace = await sessionWorkspace(this.ctx, session)
    const project = workspace?.root
    if (!project) throw new Error('请先在 DSH 会话中打开工作目录。')
    if (input.referencePaths?.some(path => typeof path !== 'string' || /^(?:asset|data):/i.test(path.trim())))
      throw new Error('参考图需要使用当前工作区的文件路径。')
    await paperDirectory(project, 'figures/materials', true)

    await this.ensureModeLoaded()
    const config = await this.configStore.ensureLoaded()
    const sessionPrefs = this.modeState.sessions[session?.id]
    const modelKey = String(input.modelKey || sessionPrefs?.modelKey || config.defaultModelKey || '').trim()
    const stylePreset = String(input.stylePreset || sessionPrefs?.stylePreset || '').trim()
    const rawAspectRatio = String(input.aspectRatio || sessionPrefs?.aspectRatio || '').trim()
    const aspectRatio = Object.hasOwn(PLOTFIG_ASPECT_RATIOS, rawAspectRatio) ? rawAspectRatio : '16:9'
    const transparentBg = input.transparentBg !== undefined ? Boolean(input.transparentBg) : Boolean(sessionPrefs?.transparentBg)
    const rawPrompt = String(input.prompt || '').trim()
    if (!rawPrompt) throw new Error('请提供科研绘图描述（prompt）。')
    const targetModel = await this.configStore.resolveTargetModel(modelKey)
    const accountConnection = targetModel.source === 'account' ? this.accountImages.connection() : ''
    if (targetModel.source === 'account' && initialConnection && initialConnection !== accountConnection) {
      throw new Error('账号连接已更改，请重新选择攻玉绘图模型。')
    }

    const requestId = String(input.requestId || randomUUID()).trim()
    const fingerprint = createHash('sha256')
      .update(
        JSON.stringify({
          sessionId: session.id,
          project,
          cwd: workspace?.cwd,
          modelKey: targetModel.modelKey,
          accountConnection,
          referencePaths: input.referencePaths,
          rawPrompt,
          stylePreset,
          aspectRatio,
          transparentBg,
        }),
      )
      .digest('hex')

    const prevReceipt = this.receipts.get(requestId)
    if (prevReceipt) {
      if (prevReceipt.fingerprint !== fingerprint) {
        const err = new Error('相同 requestId 的绘图请求参数不一致，已拒绝重复执行以保护计费安全。')
        err.code = 'IDEMPOTENCY_MISMATCH'
        throw err
      }
      if (!prevReceipt.publish) return prevReceipt.value
    }

    const inflightEntry = this.inflight.get(requestId)
    if (inflightEntry) {
      if (inflightEntry.fingerprint !== fingerprint) {
        const err = new Error('飞行中的相同 requestId 参数不匹配，已拦截。')
        err.code = 'IDEMPOTENCY_MISMATCH'
        throw err
      }
      return inflightEntry.promise
    }

    const remember = receipt => {
      this.receipts.set(requestId, { fingerprint, ...receipt })
      if (this.receipts.size > 200) this.receipts.delete(this.receipts.keys().next().value)
    }
    const generate = async () => {
      const referenceImages = await this.resolveReferenceImages(workspace, input.referencePaths)
      const fullPrompt = composeScientificPrompt(rawPrompt, stylePreset, transparentBg)

      const params = { prompt: fullPrompt, aspectRatio, transparentBg, referenceImages }
      const generated = targetModel.source === 'account'
        ? await this.accountImages.generate(targetModel, params, requestId, accountConnection)
        : await dispatchByokImageGeneration(targetModel, params, { fetchFn: this.fetchFn })

      let finalBytes = generated.bytes
      const origInspect = inspectImageBytes(finalBytes)

      // 若请求了透明背景，但上游模型返回不透明白底 PNG，则自动执行本地确定性白底反解剥离
      if (transparentBg && origInspect.mime === 'image/png') {
        try {
          const decoded = decodePngRgba(finalBytes)
          if (!hasMeaningfulTransparency(decoded.data, decoded.width, decoded.height)) {
            const cutoutRgba = removeSolidBackground(decoded.data, decoded.width, decoded.height)
            finalBytes = encodePngRgba(decoded.width, decoded.height, cutoutRgba)
          }
        } catch {
          // 非标准 PNG 回退保留上游原图，不阻断生图主流程
        }
      }

      // Preserve a successful provider response if the workspace becomes unwritable.
      // Replaying this request then retries the local save without a second charge.
      const publish = async () => {
        const output = await writeWorkspaceImage(project, finalBytes, origInspect, {
          title: String(input.title || rawPrompt.slice(0, 36)),
          modelLabel: targetModel.modelName + ' · ' + targetModel.providerName,
        })
        try {
          const { archiveMaterial } = await import('./plotfig-studio.js')
          output.assetId = archiveMaterial(project, finalBytes, basename(output.file_path), targetModel.modelId, fullPrompt)
        } catch {
          // A broken project must not lose (or repeat) a successful paid request.
          output.notice = '已保存素材，未能归档至 jds-figure。修复工程后可从 file_path 导入，勿重复生成。'
        }
        return output
      }
      remember({ publish })
      return publish()
    }
    const taskPromise = (prevReceipt?.publish || generate)().then(value => {
      remember({ value })
      return value
    })

    this.inflight.set(requestId, { fingerprint, promise: taskPromise })
    try {
      return await taskPromise
    } finally {
      this.inflight.delete(requestId)
    }
  }

  // Only the project engine can edit figures. The archive has no write operations.
  async handle(input = {}, session = null, signal = undefined, exec = null) {
    const action = String(input.action || '')
    if (action === 'generateWorkspaceImage') return this.generateWorkspaceImage(input, session, exec)
    if (action === 'list_models') {
      const pub = await this.configStore.getPublicConfig()
      const defaultModel = pub.availableModels.find(m => m.modelKey === pub.defaultModelKey) || pub.availableModels[0] || null
      return {
        defaultModelKey: pub.defaultModelKey || '',
        defaultModelName: defaultModel?.modelName || defaultModel?.label || '',
        availableModels: pub.availableModels.map(m => ({
          modelKey: m.modelKey,
          modelId: m.modelId,
          modelName: m.modelName || m.label,
          providerName: m.providerName,
          source: m.source === 'account' ? 'account' : 'byok',
          supportsReferenceImages: m.source !== 'account',
        })),
        lockedAccountModels: (pub.account?.lockedModels || []).map(m => ({
          modelId: m.modelId,
          modelName: m.modelName,
          requiredPlan: m.requiredPlan,
        })),
        notice: pub.accountModelNotice || '',
      }
    }
    if (exec) throw Error('绘图工具只能生成工作区图片素材。')
    if (action === 'getRecordVersion') return this.store.getVersion(input)
    if (action === 'listRecords') return this.store.listRecords()
    if (action === 'printFigure') {
      if (input.sessionId && input.sessionId !== session?.id) throw Error('请从绘图库或当前工作区导出。')
      const { printLegacyFigure } = await import('./plotfig-studio.js')
      return printLegacyFigure(this.store, input)
    }
    if (action === 'listStudioBoards') {
      if (!session?.id || input.sessionId !== session.id) throw Error('请从当前工作区查看项目画板。')
      const { listStudioBoards } = await import('./plotfig-studio.js')
      return listStudioBoards(this.ctx, session)
    }
    if (action === 'openStudio') {
      if (!session?.id || input.sessionId !== session.id) throw Error('请从当前工作区的绘图入口打开工程。')
      const { openStudio } = await import('./plotfig-studio.js')
      return openStudio(this, input, session)
    }
    if (action === 'syncWorkspaceSvg') {
      return syncDeliveredSvg(this, input, session, MAX_LOCAL_REF_BYTES)
    }
    if (action === 'getConfig') {
      return this.configStore.getPublicConfig({ refreshAccount: Boolean(input.refreshAccount) })
    }
    if (action === 'saveProvider') {
      const out = await this.configStore.upsertProvider(input.provider || input)
      this.invalidateSkillCatalog()
      this.ctx?.emit?.('system-prompt/change')
      return out
    }
    if (action === 'deleteProvider') {
      const out = await this.configStore.deleteProvider(input.providerId || input.id)
      this.invalidateSkillCatalog()
      this.ctx?.emit?.('system-prompt/change')
      return out
    }
    if (action === 'setDefaults') {
      const out = await this.configStore.setDefaults(input)
      this.invalidateSkillCatalog()
      this.ctx?.emit?.('system-prompt/change')
      return out
    }
    if (action === 'testProvider') {
      return this.configStore.testProvider(input.providerId || input.id, signal)
    }
    if (action === 'sessionState') return this.getSessionPlotfigState(session)
    throw Error('旧版插图仅支持查看和下载。请使用 jds-figure 绘制新图。')
  }
}
