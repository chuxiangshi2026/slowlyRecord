import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'

// 内存版 localStorage（usage-counter 依赖）
const storage: Record<string, string> = {}
globalThis.localStorage = {
  getItem: (k: string) => storage[k] ?? null,
  setItem: (k: string, v: string) => { storage[k] = String(v) },
  removeItem: (k: string) => { delete storage[k] },
  clear: () => { for (const k of Object.keys(storage)) delete storage[k] },
  length: 0,
  key: () => null
} as unknown as Storage

// 可编程的密钥桩：getTranslationApiKey / hasCustomApiKey 都经 useWordsStore().getApiKey 读取
const apiKeys: Record<string, { appkey: string, key: string, baseUrl?: string, protocol?: string }> = {}
// 可编程的商店版开关桩：未设置时 builtinFreeTranslate 为 undefined（模拟旧版本持久化数据）
const storeFlags: { builtinFreeTranslate?: boolean } = {}
// 模型中心：翻译用途显式选择的 provider 与模型
const storeState = {
  currentTranslationPlatform: '',
  translationModel: '',
}
const resetStoreState = () => {
  storeState.currentTranslationPlatform = ''
  storeState.translationModel = ''
}
const setTranslationModel = (platform: string, model: string) => {
  storeState.currentTranslationPlatform = platform
  storeState.translationModel = model
}
vi.mock('@/stores/words.ts', () => ({
  useWordsStore: () => ({
    getApiKey: (p: string) => apiKeys[p],
    get builtinFreeTranslate() { return storeFlags.builtinFreeTranslate },
    get currentTranslationPlatform() { return storeState.currentTranslationPlatform },
    get translationModel() { return storeState.translationModel },
  })
}))
vi.mock('@/utils/str-util.ts', () => ({ batchTranslateAndAddWords: vi.fn() }))
vi.mock('@/utils/local-dictionary', () => ({ translateWithLocalDictionaryAsync: vi.fn() }))
vi.mock('@/utils/http.ts', () => ({ default: { get: vi.fn() } }))

import { translateWithPlatform, translateBatchWithPlatform, fetchSiliconflowModels } from '@/utils/translation-api'
import { _setStoreLocalOnlyForTest } from '@/adapters/local-bulk-store'
import { RETIRED_MODEL_NAMES, AppInfo } from '@/config.ts'
import http from '@/utils/http.ts'

const fetchMock = vi.fn()
vi.stubGlobal('fetch', fetchMock)

function mockChatResponse(content: string) {
  fetchMock.mockResolvedValueOnce(new Response(JSON.stringify({
    choices: [{ message: { content } }]
  }), { status: 200 }))
}

function lastRequest() {
  const [url, init] = fetchMock.mock.lastCall!
  return { url, headers: init.headers as Record<string, string>, body: JSON.parse(init.body as string) }
}

// platform / 端点 / 默认模型 / 响应内容形状（单条路径为对象，批量兼容路径为数组）
const PLATFORM_MATRIX = [
  { platform: 'glm', url: 'https://open.bigmodel.cn/api/paas/v4/chat/completions', model: 'glm-4.7-flash', content: JSON.stringify({ translation: '你好' }) },
  { platform: 'deepseek', url: 'https://api.deepseek.com/v1/chat/completions', model: 'deepseek-v4-flash', content: JSON.stringify({ translation: '你好' }) },
  { platform: 'qwen', url: 'https://dashscope.aliyuncs.com/compatible-mode/v1/chat/completions', model: 'qwen-max', content: JSON.stringify({ translation: '你好' }) },
  { platform: 'kimi', url: 'https://api.moonshot.cn/v1/chat/completions', model: 'kimi-k2.6', content: JSON.stringify({ translation: '你好' }) },
  { platform: 'minimax', url: 'https://api.minimaxi.com/v1/chat/completions', model: 'MiniMax-M2.7', content: JSON.stringify([{ query: 'hello', translation: '你好' }]) },
  { platform: 'hunyuan', url: 'https://api.hunyuan.cloud.tencent.com/v1/chat/completions', model: 'hunyuan-lite', content: JSON.stringify([{ query: 'hello', translation: '你好' }]) },
  { platform: 'qiniu', url: 'https://openai.qiniu.com/v1/chat/completions', model: 'deepseek-v3', content: JSON.stringify([{ query: 'hello', translation: '你好' }]) },
  { platform: 'openai', url: 'https://api.openai.com/v1/chat/completions', model: 'gpt-4o-mini', content: JSON.stringify([{ query: 'hello', translation: '你好' }]) },
  { platform: 'spark', url: 'https://spark-api-open.xf-yun.com/v1/chat/completions', model: 'lite', content: JSON.stringify([{ query: 'hello', translation: '你好' }]) }
] as const

describe('AI 翻译平台调用', () => {
  beforeEach(() => {
    fetchMock.mockReset()
    for (const k of Object.keys(apiKeys)) delete apiKeys[k]
    resetStoreState()
  })

  it.each(PLATFORM_MATRIX)('$platform 使用正确端点、显式模型和鉴权头', async ({ platform, url, model, content }) => {
    apiKeys[platform] = { appkey: 'test-api-key', key: '' }
    setTranslationModel(platform, model)
    mockChatResponse(content)

    const result = await translateWithPlatform(`hello-${platform}`, platform as any, 'auto', 'zh')

    expect(result.success).toBe(true)
    expect(result.explains).toBe('你好')
    const req = lastRequest()
    expect(req.url).toBe(url)
    expect(req.headers['Authorization']).toBe('Bearer test-api-key')
    expect(req.body.model).toBe(model)
  })

  it.each(PLATFORM_MATRIX)('$platform 缺少显式模型时不发请求并返回中文提示', async ({ platform }) => {
    apiKeys[platform] = { appkey: 'test-api-key', key: '' }
    setTranslationModel(platform, '')
    fetchMock.mockReset()

    const result = await translateWithPlatform(`missing-model-${platform}`, platform as any, 'auto', 'zh')

    expect(result.success).toBe(false)
    expect(result.errorMsg).toContain('请先在「设置 → 模型与密钥」为翻译选择模型')
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('openai 可覆盖服务地址与模型，留空使用官方端点', async () => {
    apiKeys.openai = { appkey: 'sk-openai', key: '', baseUrl: 'https://proxy.example.com/v1' }
    setTranslationModel('openai', 'gpt-4.1-mini')
    mockChatResponse(JSON.stringify([{ query: 'hello-openai', translation: '你好' }]))

    const result = await translateWithPlatform('hello-openai', 'openai', 'en', 'zh')

    expect(result.success).toBe(true)
    expect(result.explains).toBe('你好')
    const req = lastRequest()
    expect(req.url).toBe('https://proxy.example.com/v1/chat/completions')
    expect(req.headers['Authorization']).toBe('Bearer sk-openai')
    expect(req.body.model).toBe('gpt-4.1-mini')
  })

  it('custom 使用用户填写的服务地址与模型 ID，只在主机时补 /v1', async () => {
    apiKeys.custom = { appkey: 'custom-key', key: '', baseUrl: 'https://gateway.example.com/' }
    setTranslationModel('custom', 'gpt-4o-mini')
    mockChatResponse(JSON.stringify([{ query: 'hello-custom', translation: '你好' }]))

    const result = await translateWithPlatform('hello-custom', 'custom' as any, 'en', 'zh')

    expect(result.success).toBe(true)
    const req = lastRequest()
    expect(req.url).toBe('https://gateway.example.com/v1/chat/completions')
    expect(req.headers['Authorization']).toBe('Bearer custom-key')
    expect(req.body.model).toBe('gpt-4o-mini')
  })

  it('custom 支持完整 chat/completions 地址', async () => {
    apiKeys.custom = { appkey: 'custom-key', key: '', baseUrl: 'http://localhost:8000/v1/chat/completions' }
    setTranslationModel('custom', 'local-model')
    mockChatResponse(JSON.stringify([{ query: 'hello-custom-full', translation: '你好' }]))

    await translateWithPlatform('hello-custom-full', 'custom' as any, 'en', 'zh')

    expect(lastRequest().url).toBe('http://localhost:8000/v1/chat/completions')
  })

  it.each([
    {
      protocol: 'openai-responses',
      model: 'gpt-4o-mini',
      baseUrl: 'https://gateway.example.com/v1',
      endpoint: 'https://gateway.example.com/v1/responses',
      headers: { Authorization: 'Bearer custom-key' },
      body: { model: 'gpt-4o-mini', instructions: expect.stringContaining('专业翻译助手') },
      response: { output: [{ content: [{ type: 'output_text', text: JSON.stringify([{ query: 'protocol-probe', translation: '你好' }]) }] }] },
    },
    {
      protocol: 'anthropic',
      model: 'claude-sonnet-4-5',
      baseUrl: 'https://api.anthropic.com',
      endpoint: 'https://api.anthropic.com/v1/messages',
      headers: { 'x-api-key': 'custom-key', 'anthropic-version': '2023-06-01' },
      body: { model: 'claude-sonnet-4-5', system: expect.stringContaining('专业翻译助手'), messages: [{ role: 'user', content: expect.any(String) }] },
      response: { content: [{ type: 'text', text: JSON.stringify([{ query: 'protocol-probe', translation: '你好' }]) }] },
    },
    {
      protocol: 'gemini',
      model: 'gemini-2.5-flash',
      baseUrl: 'https://generativelanguage.googleapis.com/v1beta',
      endpoint: 'https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent',
      headers: { 'x-goog-api-key': 'custom-key' },
      body: { systemInstruction: { parts: [{ text: expect.stringContaining('专业翻译助手') }] }, contents: [{ role: 'user', parts: [{ text: expect.any(String) }] }] },
      response: { candidates: [{ content: { parts: [{ text: JSON.stringify([{ query: 'protocol-probe', translation: '你好' }]) }] } }] },
    },
  ])('custom 使用 $protocol 原生请求和响应格式', async ({ protocol, model, baseUrl, endpoint, headers, body, response }) => {
    apiKeys.custom = { appkey: 'custom-key', key: '', baseUrl, protocol } as any
    setTranslationModel('custom', model)
    fetchMock.mockResolvedValueOnce(new Response(JSON.stringify(response), { status: 200 }))

    const result = await translateWithPlatform('protocol-probe', 'custom' as any, 'en', 'zh')

    expect(result.success).toBe(true)
    expect(result.explains).toBe('你好')
    const req = lastRequest()
    expect(req.url).toBe(endpoint)
    expect(req.headers).toMatchObject(headers)
    expect(req.body).toMatchObject(body)
  })

  it('custom 未填服务地址时返回明确错误', async () => {
    apiKeys.custom = { appkey: 'custom-key', key: '', baseUrl: '' }
    setTranslationModel('custom', 'gpt-4o-mini')

    const result = await translateWithPlatform('hello-custom-missing', 'custom' as any, 'en', 'zh')

    expect(result.success).toBe(false)
    expect(result.errorMsg).toContain('API 地址')
  })

  it('custom 修改服务地址后缓存键随之变化，不复用旧地址结果', async () => {
    apiKeys.custom = { appkey: 'custom-cache-key', key: '', baseUrl: 'https://old-cache.example.com/v1' }
    setTranslationModel('custom', 'gpt-4o-mini')
    mockChatResponse(JSON.stringify([{ query: 'custom-cache-probe', translation: '旧地址译文' }]))
    const first = await translateWithPlatform('custom-cache-probe', 'custom' as any, 'en', 'zh')
    expect(first.success).toBe(true)
    expect(first.explains).toBe('旧地址译文')

    apiKeys.custom = { appkey: 'custom-cache-key', key: '', baseUrl: 'https://new-cache.example.com/v1' }
    mockChatResponse(JSON.stringify([{ query: 'custom-cache-probe', translation: '新地址译文' }]))
    const second = await translateWithPlatform('custom-cache-probe', 'custom' as any, 'en', 'zh')

    expect(second.success).toBe(true)
    expect(second.explains).toBe('新地址译文')
    expect(lastRequest().url).toBe('https://new-cache.example.com/v1/chat/completions')
  })

  it('custom 切换协议后缓存键变化，按新协议重新请求', async () => {
    apiKeys.custom = {
      appkey: 'custom-protocol-cache-key',
      key: '',
      baseUrl: 'https://api.anthropic.com',
      protocol: 'anthropic',
    }
    setTranslationModel('custom', 'claude-sonnet-4-5')
    fetchMock.mockResolvedValueOnce(new Response(JSON.stringify({
      content: [{ type: 'text', text: JSON.stringify([{ query: 'protocol-cache-probe', translation: '旧协议译文' }]) }],
    }), { status: 200 }))
    const first = await translateWithPlatform('protocol-cache-probe', 'custom' as any, 'en', 'zh')
    expect(first.success).toBe(true)
    expect(first.explains).toBe('旧协议译文')
    expect(lastRequest().url).toBe('https://api.anthropic.com/v1/messages')

    apiKeys.custom = {
      appkey: 'custom-protocol-cache-key',
      key: '',
      baseUrl: 'https://api.anthropic.com',
      protocol: 'openai-responses',
    }
    fetchMock.mockResolvedValueOnce(new Response(JSON.stringify({
      output: [{ content: [{ type: 'output_text', text: JSON.stringify([{ query: 'protocol-cache-probe', translation: '新协议译文' }]) }] }],
    }), { status: 200 }))
    const second = await translateWithPlatform('protocol-cache-probe', 'custom' as any, 'en', 'zh')
    expect(second.success).toBe(true)
    expect(second.explains).toBe('新协议译文')
    expect(lastRequest().url).toBe('https://api.anthropic.com/v1/responses')
  })

  it('bilibili 免费接口使用官方模型、单词级结构化 prompt 且无需鉴权', async () => {
    mockChatResponse('<think>内部分析</think>你好，世界')

    const result = await translateWithPlatform('hello-bilibili', 'bilibili', 'en', 'zh')

    expect(result.success).toBe(true)
    expect(result.explains).toBe('你好，世界')
    const req = lastRequest()
    expect(req.url).toBe('https://index-translate.bilibili.com/v1/chat/completions')
    expect(req.headers['Authorization']).toBeUndefined()
    // 浏览器 fetch 禁止设置 User-Agent，改发标准 Accept，让宿主保留正常浏览器 UA
    expect(req.headers['User-Agent']).toBeUndefined()
    expect(req.headers['Accept']).toBe('application/json')
    expect(req.body.model).toBe('Index-Translate-35B-A3B')
    expect(req.body.chat_template_kwargs).toEqual({ enable_thinking: false })
    expect(req.body.max_tokens).toBe(2048)
    expect(req.body.messages[0].role).toBe('system')
    expect(req.body.messages[0].content).toContain('"translation"')
    expect(req.body.messages[0].content).toContain('记忆提示')
    expect(req.body.messages[1]).toEqual({ role: 'user', content: 'hello-bilibili' })
  })

  it('bilibili 返回结构化 JSON 时解析出例句与记忆提示', async () => {
    const card = {
      translation: '有韧性的',
      phonetic: '/rɪˈzɪliənt/',
      examples: [{ english: 'She is resilient.', chinese: '她很有韧性。' }],
      synonyms: ['tough'],
      antonyms: ['fragile'],
      memoryTip: 're-回 + sili 跳 → 跳回来 → 有韧性的',
      memoryImage: '一根被压弯又弹回原状的竹子',
    }
    mockChatResponse('<think>思考</think>' + JSON.stringify(card))

    const result = await translateWithPlatform('resilient', 'bilibili', 'en', 'zh')

    expect(result.success).toBe(true)
    expect(result.explains).toBe('有韧性的')
    expect(result.phonetic).toBe('/rɪˈzɪliənt/')
    expect(result.examples).toEqual(card.examples)
    expect(result.synonyms).toEqual(['tough'])
    expect(result.antonyms).toEqual(['fragile'])
    expect(result.memoryTip).toBe(card.memoryTip)
    expect(result.memoryImage).toBe(card.memoryImage)
  })

  it('单引擎请求悬挂时超时落到可见错误，不无限等待', async () => {
    vi.useFakeTimers()
    try {
      fetchMock.mockReturnValue(new Promise(() => {})) // 永挂起
      // LLM 引擎放宽到 30s
      apiKeys['deepseek'] = { appkey: 'test-api-key', key: '' }
      setTranslationModel('deepseek', 'deepseek-v4-flash')
      const llmPending = translateWithPlatform('hang-llm', 'deepseek', 'en', 'zh')
      await vi.advanceTimersByTimeAsync(29999)
      let r = await Promise.race([llmPending, Promise.resolve('pending')])
      expect(r).toBe('pending')
      await vi.advanceTimersByTimeAsync(1)
      r = await llmPending
      expect(r.success).toBe(false)
      expect((r as any).errorMsg).toContain('翻译超时')
      // 非 LLM 引擎维持 12s（deepl 配了 key → 单引擎链，不再走免费降级）
      apiKeys['deepl'] = { appkey: 'test-key', key: '' }
      const fastPending = translateWithPlatform('hang-fast', 'deepl', 'en', 'zh')
      await vi.advanceTimersByTimeAsync(12000)
      const r2 = await fastPending
      expect(r2.success).toBe(false)
      expect((r2 as any).errorMsg).toContain('翻译超时')
    } finally {
      vi.useRealTimers()
    }
  }, 20000)

  it('siliconflow 使用显式模型、官方提示词和推理参数', async () => {
    apiKeys.siliconflow = { appkey: 'sf-test-key', key: '' }
    setTranslationModel('siliconflow', 'tencent/Hunyuan-MT-7B')
    mockChatResponse('你好，世界')

    const result = await translateWithPlatform('hello-siliconflow', 'siliconflow', 'en', 'zh')

    expect(result.success).toBe(true)
    expect(result.explains).toBe('你好，世界')
    const req = lastRequest()
    expect(req.url).toBe('https://api.siliconflow.cn/v1/chat/completions')
    expect(req.headers['Authorization']).toBe('Bearer sf-test-key')
    expect(req.body.model).toBe('tencent/Hunyuan-MT-7B')
    expect(req.body.messages).toEqual([{ role: 'user', content: '把下面的文本翻译成中文，不要额外解释。\n\nhello-siliconflow' }])
    expect(req.body.temperature).toBe(0.7)
    expect(req.body.top_p).toBe(0.6)
    expect(req.body.top_k).toBe(20)
    expect(req.body.repetition_penalty).toBe(1.05)
  })

  it('siliconflow 缺少显式模型时不发请求并返回中文提示', async () => {
    apiKeys.siliconflow = { appkey: 'sf-test-key', key: '' }
    setTranslationModel('siliconflow', '')
    fetchMock.mockReset()

    const result = await translateWithPlatform('hello-siliconflow-missing-model', 'siliconflow', 'en', 'zh')

    expect(result.success).toBe(false)
    expect(result.errorMsg).toContain('请先在「设置 → 模型与密钥」为翻译选择模型')
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('siliconflow 支持自定义模型和非中文语言组合提示词', async () => {
    apiKeys.siliconflow = { appkey: 'sf-test-key', key: '' }
    setTranslationModel('siliconflow', 'custom/translation-model')
    mockChatResponse('Bonjour')

    await translateWithPlatform('hello-custom-siliconflow', 'siliconflow', 'en', 'fr')

    const req = lastRequest()
    expect(req.body.model).toBe('custom/translation-model')
    expect(req.body.messages[0].content).toContain('Translate the following segment into French')
  })

  it('siliconflow 空译文返回明确错误', async () => {
    apiKeys.siliconflow = { appkey: 'sf-test-key', key: '' }
    setTranslationModel('siliconflow', 'tencent/Hunyuan-MT-7B')
    mockChatResponse('')

    const result = await translateWithPlatform('hello-empty-siliconflow', 'siliconflow', 'en', 'zh')

    expect(result.success).toBe(false)
    expect(result.errorMsg).toContain('硅基流动未返回译文')
  })

  it('用户选择的显式模型生效', async () => {
    apiKeys.minimax = { appkey: 'test-api-key', key: '' }
    setTranslationModel('minimax', 'MiniMax-M3')
    mockChatResponse(JSON.stringify([{ query: 'custom-model-query', translation: '你好' }]))

    await translateWithPlatform('custom-model-query', 'minimax' as any, 'auto', 'zh')

    expect(lastRequest().body.model).toBe('MiniMax-M3')
  })

  it('minimax/hunyuan 走 OpenAI 兼容批量通道，多条合并一次请求', async () => {
    for (const platform of ['minimax', 'hunyuan'] as const) {
      fetchMock.mockReset()
      apiKeys[platform] = { appkey: 'test-api-key', key: '' }
      setTranslationModel(platform, platform === 'minimax' ? 'MiniMax-M2.7' : 'hunyuan-lite')
      mockChatResponse(JSON.stringify([
        { query: `batch-a-${platform}`, translation: '你好A' },
        { query: `batch-b-${platform}`, translation: '你好B' }
      ]))

      const results = await translateBatchWithPlatform([`batch-a-${platform}`, `batch-b-${platform}`], platform as any, 'auto', 'zh')

      expect(fetchMock).toHaveBeenCalledTimes(1)
      expect(results.map(r => r?.explains)).toEqual(['你好A', '你好B'])
    }
  })

  it('不再保留已下线模型名的静默替换表', async () => {
    expect(RETIRED_MODEL_NAMES).toEqual({})
  })
})

describe('DeepL / 微软翻译 / Google 免费接口', () => {
  beforeEach(() => {
    fetchMock.mockReset()
    for (const k of Object.keys(apiKeys)) delete apiKeys[k]
    resetStoreState()
  })

  it('deepl 免费版 key（:fx 结尾）走 api-free 端点并带鉴权头', async () => {
    apiKeys.deepl = { appkey: 'test-deepl-key:fx', key: '' }
    fetchMock.mockResolvedValueOnce(new Response(JSON.stringify({
      translations: [{ text: '你好' }]
    }), { status: 200 }))

    const result = await translateWithPlatform('hello-deepl', 'deepl' as any, 'auto', 'zh')

    expect(result.success).toBe(true)
    expect(result.explains).toBe('你好')
    const req = lastRequest()
    expect(req.url).toBe('https://api-free.deepl.com/v2/translate')
    expect(req.headers['Authorization']).toBe('DeepL-Auth-Key test-deepl-key:fx')
    expect(req.body.target_lang).toBe('ZH')
    expect(req.body.source_lang).toBeUndefined()
  })

  it('deepl 未配置 key 时直接返回提示，不发请求', async () => {
    apiKeys.deepl = { appkey: '', key: '' } // 用户与内置均为空
    const result = await translateWithPlatform('hello-deepl-nokey', 'deepl' as any, 'auto', 'zh')
    expect(result.success).toBe(false)
    expect(result.errorMsg).toContain('DeepL')
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('deepl 返回 456 后标记额度耗尽，后续请求直接停服不再打 API', async () => {
    // 模拟内置共享 key 生效的场景（用户未自填）
    apiKeys.deepl = { appkey: '', key: '' }
    const originalBuiltin = AppInfo.deepl.appkey
    AppInfo.deepl.appkey = 'builtin-deepl-key:fx'
    try {
      fetchMock.mockResolvedValueOnce(new Response('quota exceeded', { status: 456 }))

      const first = await translateWithPlatform('hello-deepl-quota', 'deepl' as any, 'auto', 'zh')
      expect(first.success).toBe(false)
      expect(first.errorMsg).toContain('456')

      fetchMock.mockClear()
      const second = await translateWithPlatform('hello-deepl-quota-2', 'deepl' as any, 'auto', 'zh')
      expect(second.success).toBe(false)
      expect(second.errorMsg).toContain('内置免费额度已用完')
      expect(fetchMock).not.toHaveBeenCalled()
    } finally {
      AppInfo.deepl.appkey = originalBuiltin
    }
  })

  it('azure 使用正确端点、订阅头和语言代码', async () => {
    apiKeys.azure = { appkey: 'test-azure-key', key: 'eastasia' }
    fetchMock.mockResolvedValueOnce(new Response(JSON.stringify([
      { translations: [{ text: '你好', to: 'zh-Hans' }] }
    ]), { status: 200 }))

    const result = await translateWithPlatform('hello-azure', 'azure' as any, 'en', 'zh')

    expect(result.success).toBe(true)
    expect(result.explains).toBe('你好')
    const req = lastRequest()
    expect(req.url).toContain('https://api.cognitive.microsofttranslator.com/translate')
    expect(req.url).toContain('to=zh-Hans')
    expect(req.url).toContain('from=en')
    expect(req.headers['Ocp-Apim-Subscription-Key']).toBe('test-azure-key')
    expect(req.headers['Ocp-Apim-Subscription-Region']).toBe('eastasia')
  })

  it('google 免费接口无需 key，拼接 gtx 参数并解析分段译文', async () => {
    fetchMock.mockResolvedValueOnce(new Response(JSON.stringify([
      [['你好', 'hello', null, null, 10], ['世界', 'world', null, null, 10]],
      null, 'en'
    ]), { status: 200 }))

    const result = await translateWithPlatform('hello-google world', 'google' as any, 'auto', 'zh')

    expect(result.success).toBe(true)
    expect(result.explains).toBe('你好世界')
    const [url] = fetchMock.mock.lastCall!
    expect(url).toContain('client=gtx')
    expect(url).toContain('tl=zh-CN')
  })

  it('google 429 触发免费引擎降级链', async () => {
    fetchMock.mockResolvedValueOnce(new Response('rate limited', { status: 429 }))
    const result = await translateWithPlatform('hello-google-429', 'google' as any, 'auto', 'zh')
    expect(result.success).toBe(false)
    // 429 后应继续尝试 bing / glm，而不是直接返回 google 的错误
    expect(fetchMock.mock.calls.length).toBeGreaterThanOrEqual(2)
  })

  it('无内置 Key 的需 Key 引擎失败只返回当前错误，不进入免费降级链', async () => {
    // 模拟商店版：对应引擎内置 key 为空，被 engine-options 归为「需 Key」
    const originalSpark = AppInfo.spark.appkey
    const originalYoudao = AppInfo.youdao.appkey
    AppInfo.spark.appkey = ''
    AppInfo.youdao.appkey = ''
    const httpGet = vi.mocked(http.get)
    httpGet.mockReset()
    httpGet.mockRejectedValueOnce(new Error('请先配置有道 API Key'))
    try {
      const sparkResult = await translateWithPlatform('no-builtin-spark', 'spark' as any, 'en', 'zh')
      expect(sparkResult.success).toBe(false)
      expect(sparkResult.errorMsg).toContain('请先配置spark API Key')
      expect(sparkResult.errorMsg).not.toContain('自动降级')
      expect(fetchMock).not.toHaveBeenCalled()

      const youdaoResult = await translateWithPlatform('no-builtin-youdao', 'youdao' as any, 'en', 'zh')
      expect(youdaoResult.success).toBe(false)
      expect(youdaoResult.errorMsg).not.toContain('自动降级')
      expect(httpGet).toHaveBeenCalledTimes(1)
      expect(fetchMock).not.toHaveBeenCalled()
    } finally {
      AppInfo.spark.appkey = originalSpark
      AppInfo.youdao.appkey = originalYoudao
      httpGet.mockReset()
    }
  })

  it('mymemory 免费接口无需 key，auto 按字符猜源语言并解析译文', async () => {
    fetchMock.mockResolvedValueOnce(new Response(JSON.stringify({
      responseData: { translatedText: '你好 世界', match: 1 },
      quotaFinished: false, responseStatus: 200,
    }), { status: 200 }))

    const result = await translateWithPlatform('hello-mymemory world', 'mymemory' as any, 'auto', 'zh')

    expect(result.success).toBe(true)
    expect(result.explains).toBe('你好 世界')
    const [url] = fetchMock.mock.lastCall!
    expect(url).toContain('https://api.mymemory.translated.net/get')
    expect(url).toContain('langpair=en-US%7Czh-CN')
  })

  it('mymemory 业务错误（超长/语言对非法）判失败并触发降级链', async () => {
    fetchMock.mockResolvedValueOnce(new Response(JSON.stringify({
      responseData: { translatedText: 'QUERY LENGTH LIMIT EXCEEDED' },
      quotaFinished: false, responseStatus: 403, responseDetails: 'QUERY LENGTH LIMIT EXCEEDED',
    }), { status: 200 }))
    const invalid = await translateWithPlatform('hello-mymemory-invalid', 'mymemory' as any, 'auto', 'zh')
    expect(invalid.success).toBe(false)
    expect(fetchMock.mock.calls.length).toBeGreaterThanOrEqual(2)
  })

  it('mymemory 超过 500 字符时自然分段请求并合并完整译文', async () => {
    const longQuery = Array.from({ length: 18 }, (_, i) => `Sentence number ${i} is part of a longer memory passage.`).join(' ')
    let index = 0
    fetchMock.mockImplementation(async (input: any) => {
      const url = new URL(String(input))
      const q = url.searchParams.get('q') || ''
      expect(q.length).toBeLessThanOrEqual(450)
      index++
      return new Response(JSON.stringify({
        responseData: { translatedText: `第${index}段译文` }, quotaFinished: false, responseStatus: 200,
      }), { status: 200 })
    })

    const result = await translateWithPlatform(`${longQuery}-${Date.now()}`, 'mymemory', 'en', 'zh')
    expect(result.success).toBe(true)
    expect(index).toBeGreaterThanOrEqual(2)
    expect(result.explains).toContain('第1段译文')
    expect(result.explains).toContain(`第${index}段译文`)
  })

  it('长句 B站超时与 Google 失败后 MyMemory 分段兜底成功，且 B站句段用纯译文 prompt', async () => {
    storeFlags.builtinFreeTranslate = true
    const longQuery = 'Language memory improves when stories connect ideas clearly. '.repeat(11) + ` unique-${Date.now()}`
    const httpGet = vi.mocked(http.get)
    httpGet.mockReset()
    httpGet.mockRejectedValue(new Error('builtin http unavailable'))
    const mmLengths: number[] = []
    fetchMock.mockImplementation(async (input: any, init: any) => {
      const url = String(input)
      if (url.includes('index-translate')) return new Response('gateway timeout', { status: 504 })
      if (url.includes('translate.googleapis.com')) return new Response('bad gateway', { status: 502 })
      if (url.includes('mymemory.translated.net')) {
        const q = new URL(url).searchParams.get('q') || ''
        mmLengths.push(q.length)
        return new Response(JSON.stringify({
          responseData: { translatedText: `分段中文译文` }, quotaFinished: false, responseStatus: 200,
        }), { status: 200 })
      }
      return new Response('{}', { status: 503 })
    })

    try {
      const result = await translateWithPlatform(longQuery, 'bilibili', 'en', 'zh')
      expect(result.success).toBe(true)
      expect(result.explains).toContain('分段中文译文')
      const biliBody = JSON.parse(String(fetchMock.mock.calls.find(call => String(call[0]).includes('index-translate'))?.[1]?.body))
      expect(biliBody.messages[0].content).toContain('只输出译文纯文本')
      expect(biliBody.messages[0].content).not.toContain('memoryTip')
      expect(mmLengths.length).toBeGreaterThanOrEqual(2)
      expect(mmLengths.every(len => len <= 450)).toBe(true)
    } finally {
      httpGet.mockReset()
      storeFlags.builtinFreeTranslate = undefined
    }
  })

  it('降级链全部失败时错误信息保留各平台原因而非只显示最后一家', async () => {
    storeFlags.builtinFreeTranslate = true
    const httpGet = vi.mocked(http.get)
    httpGet.mockReset()
    httpGet.mockRejectedValue(new Error('youdao offline'))
    fetchMock.mockImplementation(async (input: any) => {
      const url = String(input)
      if (url.includes('mymemory.translated.net')) {
        return new Response(JSON.stringify({
          responseData: { translatedText: '' }, quotaFinished: false, responseStatus: 403, responseDetails: 'LANGUAGE PAIR ERROR',
        }), { status: 200 })
      }
      return new Response('bad gateway', { status: 502 })
    })
    try {
      const result = await translateWithPlatform(`chain-error-summary-${Date.now()}`, 'google', 'en', 'zh')
      expect(result.success).toBe(false)
      expect(result.errorMsg).toContain('自动降级均失败')
      expect(result.errorMsg).toContain('google:')
      expect(result.errorMsg).toContain('Google 翻译请求失败: 502')
      expect(result.errorMsg).toContain('mymemory:')
      expect(result.errorMsg).toContain('LANGUAGE PAIR ERROR')
    } finally {
      httpGet.mockReset()
      storeFlags.builtinFreeTranslate = undefined
    }
  })

  it('用户配置平台标识的非内置路径不套用分段与长句纯译文改造', async () => {
    apiKeys.google = { appkey: 'user-google-id', key: '' }
    apiKeys.mymemory = { appkey: 'user-mm-id', key: '' }
    apiKeys.bilibili = { appkey: 'user-bili-id', key: '' }
    const longText = `Custom path long query ${'abcdefgh '.repeat(90)}-${Date.now()}`
    const seenLengths: Record<string, number> = {}
    fetchMock.mockImplementation(async (input: any) => {
      const url = String(input)
      if (url.includes('index-translate')) {
        return new Response(JSON.stringify({ choices: [{ message: { content: JSON.stringify({ translation: '自定义路径译文' }) } }] }), { status: 200 })
      }
      if (url.includes('translate.googleapis.com')) {
        seenLengths.google = new URL(url).searchParams.get('q')?.length || 0
        return new Response(JSON.stringify([[['自定义 Google 译文']]]), { status: 200 })
      }
      if (url.includes('mymemory.translated.net')) {
        seenLengths.mymemory = new URL(url).searchParams.get('q')?.length || 0
        return new Response(JSON.stringify({ responseData: { translatedText: '自定义 MM 译文' }, responseStatus: 200 }), { status: 200 })
      }
      return new Response('{}', { status: 500 })
    })

    await translateWithPlatform(longText, 'bilibili', 'en', 'zh')
    const biliCall = fetchMock.mock.calls.find(call => String(call[0]).includes('index-translate'))
    const biliPrompt = JSON.parse(String(biliCall?.[1]?.body)).messages[0].content
    expect(biliPrompt).not.toContain('只输出译文纯文本')

    await translateWithPlatform(longText, 'google', 'en', 'zh')
    await translateWithPlatform(longText, 'mymemory', 'en', 'zh')
    expect(seenLengths.google).toBe(longText.length)
    expect(seenLengths.mymemory).toBe(longText.length)
  })

  it('mymemory 额度用尽判失败并触发降级链', async () => {
    // 注意：本用例会把 mymemory 标记进模块级 builtinQuotaExhausted（产品预期行为），
    // 因此必须作为最后一个使用 mymemory 的用例，避免污染其他用例
    fetchMock.mockResolvedValueOnce(new Response(JSON.stringify({
      responseData: { translatedText: '' }, quotaFinished: true, responseStatus: 429,
    }), { status: 200 }))
    const exhausted = await translateWithPlatform('hello-mymemory-quota', 'mymemory' as any, 'auto', 'zh')
    expect(exhausted.success).toBe(false)
    // 失败后继续降级（bing/glm），而不是直接返回
    expect(fetchMock.mock.calls.length).toBeGreaterThanOrEqual(2)
  })

  it('bing 网页接口先取授权令牌再翻译，无需 key', async () => {
    // 伪造 JWT：header.payload.signature，payload 带 exp
    const payload = btoa(JSON.stringify({ exp: Math.floor(Date.now() / 1000) + 600 }))
    const fakeToken = `header.${payload}.signature`
    fetchMock
      .mockResolvedValueOnce(new Response(fakeToken, { status: 200 }))
      .mockResolvedValueOnce(new Response(JSON.stringify([
        { translations: [{ text: '你好', to: 'zh-Hans' }] }
      ]), { status: 200 }))

    const result = await translateWithPlatform('hello-bing', 'bing' as any, 'auto', 'zh')

    expect(result.success).toBe(true)
    expect(result.explains).toBe('你好')
    expect(fetchMock.mock.calls[0][0]).toBe('https://edge.microsoft.com/translate/auth')
    const [url, init] = fetchMock.mock.calls[1]
    expect(url).toContain('https://api-edge.cognitive.microsofttranslator.com/translate')
    expect(url).toContain('to=zh-Hans')
    expect((init.headers as Record<string, string>)['Authorization']).toBe(`Bearer ${fakeToken}`)
  })

  it('bing 令牌缓存有效时不重复取令牌', async () => {
    fetchMock.mockResolvedValueOnce(new Response(JSON.stringify([
      { translations: [{ text: '世界', to: 'zh-Hans' }] }
    ]), { status: 200 }))

    const result = await translateWithPlatform('hello-bing-2', 'bing' as any, 'auto', 'zh')

    expect(result.success).toBe(true)
    expect(fetchMock).toHaveBeenCalledTimes(1) // 只有翻译请求，复用上一用例缓存的令牌
  })

  it('spark 模型名为 lite 时走旧的 spark-api-open 端点', async () => {
    apiKeys.spark = { appkey: 'test-spark-key', key: '' }
    setTranslationModel('spark', 'lite')
    mockChatResponse(JSON.stringify([{ query: 'hello-spark-lite', translation: '你好' }]))

    const result = await translateWithPlatform('hello-spark-lite', 'spark' as any, 'auto', 'zh')

    expect(result.success).toBe(true)
    expect(lastRequest().url).toBe('https://spark-api-open.xf-yun.com/v1/chat/completions')
    expect(lastRequest().body.model).toBe('lite')
  })

  it('spark 的 ak- 开头 key 走 MaaS v2 端点并使用用户 modelId', async () => {
    apiKeys.spark = { appkey: 'ak-test123', key: '' }
    setTranslationModel('spark', 'xspark13b6k')
    mockChatResponse(JSON.stringify([{ query: 'hello-spark-maas', translation: '你好' }]))

    const result = await translateWithPlatform('hello-spark-maas', 'spark' as any, 'auto', 'zh')

    expect(result.success).toBe(true)
    expect(lastRequest().url).toBe('https://maas-api.cn-huabei-1.xf-yun.com/v2/chat/completions')
    expect(lastRequest().body.model).toBe('xspark13b6k')
  })

  it('spark 的 ak- key 模型名留空时给出明确报错', async () => {
    apiKeys.spark = { appkey: 'ak-test123', key: '' }
    setTranslationModel('spark', '')

    const result = await translateWithPlatform('hello-spark-no-model', 'spark' as any, 'auto', 'zh')

    expect(result.success).toBe(false)
    expect(result.errorMsg).toContain('请先在「设置 → 模型与密钥」为翻译选择模型')
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('spark 旧平台缺少显式模型时也不回退 lite，不发请求', async () => {
    apiKeys.spark = { appkey: 'test-spark-key', key: '' }
    setTranslationModel('spark', '')

    const result = await translateWithPlatform('hello-spark-old-no-model', 'spark' as any, 'auto', 'zh')

    expect(result.success).toBe(false)
    expect(result.errorMsg).toContain('请先在「设置 → 模型与密钥」为翻译选择模型')
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('xftrans 讯飞机器翻译签名结构与请求体正确', async () => {
    apiKeys.xftrans = { appkey: 'myappid:myapikey', key: 'myapisecret' }
    // 讯飞响应：payload.result.text 是 JSON 的 base64
    const inner = btoa(unescape(encodeURIComponent(JSON.stringify({
      trans_result: { dst: '你好世界', src: 'hello world' }, from: 'en', to: 'zh'
    }))))
    fetchMock.mockResolvedValueOnce(new Response(JSON.stringify({
      header: { code: 0, message: 'success', sid: 'test' },
      payload: { result: { seq: '0', status: '3', text: inner } }
    }), { status: 200 }))

    const result = await translateWithPlatform('hello-xftrans world', 'xftrans' as any, 'auto', 'zh')

    expect(result.success).toBe(true)
    expect(result.explains).toBe('你好世界')

    const [url, init] = fetchMock.mock.lastCall!
    const u = new URL(url)
    expect(u.origin + u.pathname).toBe('https://itrans.xf-yun.com/v1/its')
    expect(u.searchParams.get('host')).toBe('itrans.xf-yun.com')
    const date = u.searchParams.get('date')!
    expect(date).toContain('GMT')

    // 用同样的 APISecret 重新计算签名，验证 authorization 中的签名一致
    const CryptoJS = (await import('crypto-js')).default
    const signatureOrigin = `host: itrans.xf-yun.com\ndate: ${date}\nPOST /v1/its HTTP/1.1`
    const expectedSig = CryptoJS.enc.Base64.stringify(CryptoJS.HmacSHA256(signatureOrigin, 'myapisecret'))
    const authOrigin = atob(u.searchParams.get('authorization')!)
    expect(authOrigin).toContain('api_key="myapikey"')
    expect(authOrigin).toContain(`signature="${expectedSig}"`)

    // 请求体：appid、英译中、base64 文本
    const body = JSON.parse(init.body as string)
    expect(body.header.app_id).toBe('myappid')
    expect(body.parameter.its.from).toBe('en') // 不含中文时 auto 推断为英文
    expect(body.parameter.its.to).toBe('zh')
    expect(atob(body.payload.input_data.text)).toBe('hello-xftrans world')
  })

  it('xftrans 缺凭证时直接返回提示，不发请求', async () => {
    apiKeys.xftrans = { appkey: 'onlyappid', key: '' }
    const result = await translateWithPlatform('hello-xftrans-nokey', 'xftrans' as any, 'auto', 'zh')
    expect(result.success).toBe(false)
    expect(result.errorMsg).toContain('讯飞机器翻译')
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('baidu q 参数不被双重编码：含空格的原文经一次解码后应等于原文', async () => {
    apiKeys.baidu = { appkey: 'test-baidu-appid', key: 'test-baidu-secret' }
    const httpGet = vi.mocked(http.get)
    httpGet.mockReset()
    httpGet.mockResolvedValueOnce({ data: { trans_result: [{ dst: '你好世界' }] } } as any)

    const result = await translateWithPlatform('hello world, 你好!', 'baidu' as any, 'auto', 'zh')

    expect(result.success).toBe(true)
    expect(httpGet).toHaveBeenCalledTimes(1)
    const [, params] = httpGet.mock.calls[0]
    // axios 会做一次编码，这里反向解码一次后应还原原文，证明没有叠加手工 encodeURIComponent
    expect(decodeURIComponent((params as any).q as string)).toBe('hello world, 你好!')
    // 且 q 内不出现双重编码痕迹（%25）
    expect(String((params as any).q)).not.toContain('%25')
  })
})

describe('配置测试与硅基流动模型列表', () => {
  beforeEach(() => {
    fetchMock.mockReset()
    for (const k of Object.keys(apiKeys)) delete apiKeys[k]
    resetStoreState()
  })

  it('配置测试绕过已有缓存，不自动降级且不增加使用计数', async () => {
    fetchMock.mockResolvedValueOnce(new Response(JSON.stringify([
      [['你好', 'hello', null, null, 10]], null, 'en'
    ]), { status: 200 }))
    const first = await translateWithPlatform('connection-cache-probe', 'google', 'auto', 'zh')
    expect(first.success).toBe(true)
    const countBefore = storage['usage_translation_counter']

    fetchMock.mockResolvedValueOnce(new Response('rate limited', { status: 429 }))
    const result = await translateWithPlatform('connection-cache-probe', 'google', 'auto', 'zh', { connectionTest: true })

    expect(result.success).toBe(false)
    expect(result.errorMsg).toContain('Google')
    expect(fetchMock).toHaveBeenCalledTimes(2)
    expect(storage['usage_translation_counter']).toBe(countBefore)
  })

  it('配置测试使用当前硅基流动模型', async () => {
    apiKeys.siliconflow = { appkey: 'sf-test-key', key: '' }
    setTranslationModel('siliconflow', 'custom/test-model')
    mockChatResponse('你好')
    const result = await translateWithPlatform('hello-test-model', 'siliconflow', 'en', 'zh', { connectionTest: true })
    expect(result.success).toBe(true)
    expect(lastRequest().body.model).toBe('custom/test-model')
  })

  it('模型列表使用 Bearer 鉴权、去重并排序', async () => {
    fetchMock.mockResolvedValueOnce(new Response(JSON.stringify({
      data: [{ id: 'z/model' }, { id: 'a/model' }, { id: 'z/model' }, {}]
    }), { status: 200 }))
    const models = await fetchSiliconflowModels(' sf-test-key ')
    expect(models).toEqual(['a/model', 'z/model'])
    const [url, init] = fetchMock.mock.calls[0]
    expect(url).toBe('https://api.siliconflow.cn/v1/models?sub_type=chat')
    expect(init.headers.Authorization).toBe('Bearer sf-test-key')
  })

  it('模型列表鉴权失败给出明确提示', async () => {
    fetchMock.mockResolvedValueOnce(new Response('Unauthorized', { status: 401 }))
    await expect(fetchSiliconflowModels('bad-key')).rejects.toThrow('API Key 无效或已过期')
  })

  it('模型列表响应格式异常时不返回伪数据', async () => {
    fetchMock.mockResolvedValueOnce(new Response(JSON.stringify({ message: 'unexpected' }), { status: 200 }))
    await expect(fetchSiliconflowModels('sf-test-key')).rejects.toThrow('响应格式异常')
  })
})

describe('内置免费额度闸门（商店版严格模式）', () => {
  beforeEach(() => {
    fetchMock.mockReset()
    for (const k of Object.keys(apiKeys)) delete apiKeys[k]
    resetStoreState()
    storeFlags.builtinFreeTranslate = undefined
  })

  afterEach(() => {
    _setStoreLocalOnlyForTest(null)
    storeFlags.builtinFreeTranslate = undefined
  })

  it('商店版：未显式开启（undefined，旧版持久化数据）时拦截免费引擎，不发请求', async () => {
    _setStoreLocalOnlyForTest(true)
    const result = await translateWithPlatform('gate-strict-undefined', 'bilibili', 'en', 'zh')
    expect(result.success).toBe(false)
    expect(result.errorMsg).toContain('内置免费翻译额度已关闭')
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('商店版：显式开启后放行免费引擎', async () => {
    _setStoreLocalOnlyForTest(true)
    storeFlags.builtinFreeTranslate = true
    mockChatResponse('你好')
    const result = await translateWithPlatform('gate-strict-on', 'bilibili', 'en', 'zh')
    expect(result.success).toBe(true)
    expect(fetchMock).toHaveBeenCalled()
  })

  it('商店版：批量路径同样拦截', async () => {
    _setStoreLocalOnlyForTest(true)
    const results = await translateBatchWithPlatform(['gate-batch'], 'bilibili', 'en', 'zh')
    expect(results[0].success).toBe(false)
    expect(results[0].errorMsg).toContain('内置免费翻译额度已关闭')
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('非商店版：undefined 按默认开启处理（旧行为保留）', async () => {
    mockChatResponse('你好')
    const result = await translateWithPlatform('gate-legacy-default', 'bilibili', 'en', 'zh')
    expect(result.success).toBe(true)
  })

  it('非商店版：显式关闭仍拦截', async () => {
    storeFlags.builtinFreeTranslate = false
    const result = await translateWithPlatform('gate-legacy-off', 'bilibili', 'en', 'zh')
    expect(result.success).toBe(false)
    expect(result.errorMsg).toContain('内置免费翻译额度已关闭')
    expect(fetchMock).not.toHaveBeenCalled()
  })
})

describe('翻译在途去重（预热与页面请求共享 Promise）', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    apiKeys['deepseek'] = { appkey: 'sk-test', key: '' }
    setTranslationModel('deepseek', 'deepseek-v4-flash')
  })

  it('相同请求并发时共享同一 Promise，只发起一次网络请求', async () => {
    let resolveFetch!: (r: Response) => void
    fetchMock.mockImplementationOnce(() => new Promise<Response>((resolve) => { resolveFetch = resolve }))

    const p1 = translateWithPlatform('inflight-hello', 'deepseek', 'en', 'zh')
    const p2 = translateWithPlatform('inflight-hello', 'deepseek', 'en', 'zh')
    // 去重命中：两个调用拿到同一个 Promise（截图/划词翻译预热与翻译页请求的场景）
    expect(p2).toBe(p1)

    resolveFetch(new Response(JSON.stringify({
      choices: [{ message: { content: JSON.stringify({ translation: '你好' }) } }]
    }), { status: 200 }))
    const [r1, r2] = await Promise.all([p1, p2])
    expect(fetchMock).toHaveBeenCalledTimes(1)
    expect(r1.explains).toBe('你好')
    expect(r2.explains).toBe('你好')
  })

  it('失败后清理在途记录，允许后续重试', async () => {
    fetchMock.mockRejectedValueOnce(new Error('network down'))
    const r1 = await translateWithPlatform('inflight-retry', 'deepseek', 'en', 'zh')
    expect(r1.success).toBe(false)

    mockChatResponse(JSON.stringify({ translation: '译文' }))
    const r2 = await translateWithPlatform('inflight-retry', 'deepseek', 'en', 'zh')
    expect(r2.success).toBe(true)
    expect(fetchMock).toHaveBeenCalledTimes(2)
  })
})
