// 仅写入本插件拥有的原生供应商配置，模型生成始终由 DSH llm-pi-ai 派发。
const REF = 'JADENSE_DSH_MODEL_KEY'
const protocols = [
  ['chat_completions', 'openai-completions', 'jadense-api', '攻玉 · Jadense'],
  ['responses', 'openai-responses', 'jadense-responses', '攻玉 · Responses'],
  ['messages', 'anthropic-messages', 'jadense-messages', '攻玉 · Messages'],
]

const positive = n => Number.isSafeInteger(n) && n > 0

// Keep the established provider IDs and protocol priority, including for
// multi-protocol models. A malformed catalog entry must not disable its peers.
function providerOps(models, origin) {
  const used = new Set()
  return protocols.map(([protocol, api, id, displayName]) => {
    const path = ['providers', id]
    const compatible = []
    for (const row of models) {
      if (!Array.isArray(row?.supportedProtocols) || !row.supportedProtocols.includes(protocol)) continue
      if (row.status === 'unavailable' || row.enabled === false || (row.modality && row.modality !== 'text')) continue
      const modelId = typeof row.id === 'string' && row.id.trim()
      if (!modelId || used.has(modelId)) continue
      used.add(modelId)
      compatible.push({
        id: modelId,
        name: (typeof row.name === 'string' && row.name.trim()) || modelId,
        input: row.vision === true ? ['text', 'image'] : ['text'],
        ...(positive(row.contextWindow) && { contextWindow: row.contextWindow }),
        ...(positive(row.maxOutputTokens) && (!positive(row.contextWindow) || row.maxOutputTokens <= row.contextWindow)
          && { maxTokens: row.maxOutputTokens }),
      })
    }
    if (!compatible.length) return { op: 'unset', path }
    return { op: 'set', path, value: {
      displayName, api, apiKeyEnv: REF, models: compatible,
      // pi-ai 的 Anthropic SDK 自行追加 /v1/messages。
      baseURL: protocol === 'messages' ? origin : origin + '/v1',
    } }
  })
}

export class NativeModels {
  constructor(ctx, account) {
    this.ctx = ctx
    this.account = account
    this.pending = Promise.resolve()
  }
  sync({ force = false } = {}) {
    const next = this.pending.then(() => this.update(force))
    this.pending = next.catch(() => {})
    return next
  }
  async update(force) {
    const { credentials, settings } = this.ctx
    const { session, origin, connectionVersion } = this.account
    const current = () => session === this.account.session && origin === this.account.origin &&
      connectionVersion === this.account.connectionVersion
    const same = session === this.synced && origin === this.origin && connectionVersion === this.connectionVersion
    if (same && (!force || !session)) return
    if (!same) {
      await credentials.unset(REF)
      await settings.mutate('llm-pi-ai', providerOps([], origin))
      this.synced = undefined
      if (!current()) return
    }
    if (session) {
      const response = await this.account.authorizedFetch(
        '/api/extension/dsh/service/model-connection',
        { method: 'POST' },
        'models:execute',
      )
      const { key, models } = await response.json() || {}
      if (!current()) return
      if (typeof key !== 'string' || !key.startsWith('jdx_api_') || !Array.isArray(models))
        throw new Error('攻玉模型连接暂不可用。')
      const ops = providerOps(models, origin)
      await credentials.set(REF, key)
      if (!current()) return credentials.unset(REF)
      await settings.mutate('llm-pi-ai', ops)
    }
    this.synced = session
    this.origin = origin
    this.connectionVersion = connectionVersion
  }
}
