import test from 'node:test'
import assert from 'node:assert/strict'
import { NativeModels } from '../src/native-models.js'

function fixture() {
  const keys = new Map()
  const providers = new Map()
  const account = {
    origin: 'https://jadense.test',
    connectionVersion: 1,
    session: { kind: 'oauth', user: { id: 'test' } },
    calls: 0,
    catalog: [],
    async authorizedFetch(path, init) {
      assert.equal(path, '/api/extension/dsh/service/model-connection')
      assert.equal(init.method, 'POST')
      this.calls++
      return Response.json({ key: 'jdx_api_test', models: this.catalog })
    },
  }
  const models = new NativeModels({
    credentials: { unset: key => keys.delete(key), set: (key, value) => keys.set(key, value) },
    settings: { mutate(scope, ops) {
      assert.equal(scope, 'llm-pi-ai')
      assert.doesNotMatch(JSON.stringify(ops), /jdx_api_/)
      for (const { op, path, value } of ops) {
        assert.equal(path[0], 'providers')
        if (op === 'set') providers.set(path[1], value)
        else providers.delete(path[1])
      }
    } },
  }, account)
  return { keys, account, providers, models }
}

test('Jadense 模型目录按 DSH 原生协议去重，并保留可用的视觉和上下文参数', async () => {
  const { keys, account, providers, models } = fixture()
  const chat = { id: 'chat', supportedProtocols: ['chat_completions', 'messages', 'responses'] }
  account.catalog = [
    { ...chat, name: 'Chat', vision: true, contextWindow: 128000, maxOutputTokens: 4096 },
    chat, null, { ...chat, id: '' }, { ...chat, id: 'offline', status: 'unavailable' },
    { ...chat, id: 'draw', modality: 'image' }, { id: 'invalid', supportedProtocols: 'messages' },
    { id: 'responses', supportedProtocols: ['responses'], contextWindow: -2, maxOutputTokens: 1.5 },
    { id: 'messages', supportedProtocols: ['messages'] },
  ]
  await Promise.all([models.sync(), models.sync()])
  assert.equal(account.calls, 1)
  assert.equal(keys.get('JADENSE_DSH_MODEL_KEY'), 'jdx_api_test')
  assert.deepEqual(providers.get('jadense-api').models, [
    { id: 'chat', name: 'Chat', input: ['text', 'image'], contextWindow: 128000, maxTokens: 4096 },
  ])
  assert.equal(providers.get('jadense-responses').baseURL, account.origin + '/v1')
  assert.deepEqual(providers.get('jadense-responses').models, [{ id: 'responses', name: 'responses', input: ['text'] }])
  assert.equal(providers.get('jadense-messages').api, 'anthropic-messages')
  assert.equal(providers.get('jadense-messages').baseURL, account.origin)
  assert.equal(providers.get('jadense-messages').apiKeyEnv, 'JADENSE_DSH_MODEL_KEY')
  assert.deepEqual(providers.get('jadense-messages').models.map(m => m.id), ['messages'])
})

test('手动刷新同步同账号目录，临时故障保留配置，切换连接不保留旧密钥', async () => {
  const { account, keys, providers, models } = fixture()
  account.catalog = [{ id: 'old', supportedProtocols: ['messages'] }]
  await models.sync()
  account.catalog = [{ id: 'new', supportedProtocols: ['responses'] }]
  await models.sync({ force: true })
  assert.equal(account.calls, 2)
  assert.equal(providers.has('jadense-messages'), false)
  assert.equal(providers.get('jadense-responses').models[0].id, 'new')
  account.catalog = null
  await assert.rejects(models.sync({ force: true }), /连接暂不可用/)
  assert.equal(providers.size, 1)
  assert.equal(keys.size, 1)
  account.connectionVersion++
  await assert.rejects(models.sync(), /连接暂不可用/)
  assert.equal(keys.size, 0)
  assert.equal(providers.size, 0)
  account.authorizedFetch = async () => {
    account.session = null
    return Response.json({ key: 'jdx_api_stale', models: [] })
  }
  await models.sync()
  assert.equal(keys.size, 0)
})
