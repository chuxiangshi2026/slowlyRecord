import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  clearModelCatalogCacheForTests,
  getBundledProviderModels,
  hasProviderCatalog,
  listProviderModels,
  __getModelCatalogCacheKeyForTests,
  type ModelCatalogCredential,
  type ModelCatalogItem,
} from './model-catalog'

const PROVIDERS = [
  'deepseek', 'openai', 'custom', 'qwen', 'kimi', 'glm', 'siliconflow',
  'minimax', 'hunyuan', 'qiniu', 'spark', 'ollama', 'utoolsai',
] as const

const jsonResponse = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } })

const mockFetch = (...responses: Array<Response | Promise<Response>>) => {
  const fetchImpl = vi.fn()
  for (const response of responses) fetchImpl.mockImplementationOnce(() => Promise.resolve(response))
  return fetchImpl
}

const findItem = (items: ModelCatalogItem[], id: string) => {
  const item = items.find(entry => entry.id === id)
  expect(item, `缺少模型 ${id}`).toBeTruthy()
  return item!
}

beforeEach(() => {
  clearModelCatalogCacheForTests()
})

afterEach(() => {
  clearModelCatalogCacheForTests()
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

describe('内置模型目录', () => {
  it.each(PROVIDERS)('%s 有可用的内置目录且只把聊天模型列为可聊', (provider) => {
    expect(hasProviderCatalog(provider)).toBe(true)
    const items = getBundledProviderModels(provider)
    expect(items.length).toBeGreaterThan(0)
    for (const item of items) {
      expect(item.id.trim()).not.toBe('')
      expect(item.source).toBe('bundled')
      expect(item.kind).not.toBe('other')
      expect(item.capabilities?.chat).toBe(item.kind === 'chat')
      if (item.kind === 'ocr') expect(item.capabilities?.vision).toBe(true)
    }
  })

  it('DeepSeek 内置目录包含推荐的 deepseek-flash（经济通用别名）与 deepseek-v4-pro', () => {
    const items = getBundledProviderModels('deepseek')
    const flash = findItem(items, 'deepseek-flash')
    expect(flash.recommended).toBe(true)
    expect(flash.note).toContain('经济通用别名')
    expect(findItem(items, 'deepseek-v4-pro').capabilities?.chat).toBe(true)
  })

  it('硅基流动内置目录包含 OCR 专用模型，且不能用于对话', () => {
    const items = getBundledProviderModels('siliconflow')
    const ocr = findItem(items, 'deepseek-ai/DeepSeek-OCR')
    expect(ocr.kind).toBe('ocr')
    expect(ocr.capabilities?.chat).toBe(false)
    expect(ocr.capabilities?.vision).toBe(true)
    expect(ocr.recommended).toBeUndefined()
  })

  it('不存在的 provider 没有目录并返回空数组', () => {
    expect(hasProviderCatalog('not-a-provider')).toBe(false)
    expect(getBundledProviderModels('not-a-provider')).toEqual([])
  })

  it('返回的内置目录是副本，外部修改不会污染后续查询', () => {
    const first = getBundledProviderModels('openai')
    first[0].label = '被改坏'
    first.splice(0, first.length)
    const second = getBundledProviderModels('openai')
    expect(second.length).toBeGreaterThan(0)
    expect(second[0].label).not.toBe('被改坏')
  })
})

describe('OpenAI 与 OpenAI 兼容列表', () => {
  it('OpenAI 默认请求 GET /v1/models，标记非聊天模型且不编造未知能力', async () => {
    const fetchImpl = mockFetch(jsonResponse({
      object: 'list',
      data: [
        { id: 'gpt-4o-mini' },
        { id: 'text-embedding-3-small' },
        { id: 'whisper-1' },
        { id: 'dall-e-3' },
        { id: 'bge-reranker-v2' },
      ],
    }))

    const result = await listProviderModels('openai', { appkey: 'sk-openai-secret' }, {
      fetchImpl,
      now: 1700000000000,
    })

    expect(fetchImpl).toHaveBeenCalledTimes(1)
    const [url, init] = fetchImpl.mock.calls[0]
    expect(url).toBe('https://api.openai.com/v1/models')
    expect(init.method).toBe('GET')
    expect(init.headers.Authorization).toBe('Bearer sk-openai-secret')
    expect(init.signal).toBeInstanceOf(AbortSignal)
    expect(result.provider).toBe('openai')
    expect(result.source).toBe('online')
    expect(result.fetchedAt).toBe(1700000000000)
    expect(result.warning).toBeUndefined()

    const chat = findItem(result.items, 'gpt-4o-mini')
    expect(chat.kind).toBe('chat')
    expect(chat.capabilities?.chat).toBe(true)
    expect(chat.capabilities).not.toHaveProperty('vision')
    expect(chat.capabilities).not.toHaveProperty('tools')

    for (const [id, kind] of [
      ['text-embedding-3-small', 'embedding'],
      ['whisper-1', 'audio'],
      ['dall-e-3', 'image'],
      ['bge-reranker-v2', 'rerank'],
    ] as const) {
      const item = findItem(result.items, id)
      expect(item.kind).toBe(kind)
      expect(item.capabilities?.chat).toBe(false)
    }
  })

  it('OpenAI 自定义 baseUrl 由 chat/completions 或根地址安全推导 /models', async () => {
    const first = mockFetch(jsonResponse({ data: [{ id: 'gpt-4o-mini' }] }))
    await listProviderModels('openai', { appkey: 'sk-a', baseUrl: 'https://proxy.example.com/v1/chat/completions' }, { fetchImpl: first })
    expect(first.mock.calls[0][0]).toBe('https://proxy.example.com/v1/models')

    const second = mockFetch(jsonResponse({ data: [{ id: 'gpt-4o-mini' }] }))
    await listProviderModels('openai', { appkey: 'sk-b', baseUrl: 'https://proxy.example.com' }, { fetchImpl: second })
    expect(second.mock.calls[0][0]).toBe('https://proxy.example.com/v1/models')
  })

  it('DeepSeek 官方端点使用 /models 与 Bearer，并解析 metadata 视觉与工具能力', async () => {
    const fetchImpl = mockFetch(jsonResponse({
      data: [
        {
          id: 'deepseek-flash',
          metadata: { input_modalities: ['text'] },
          api_capabilities: ['chat'],
        },
        {
          id: 'deepseek-v4-pro',
          metadata: { input_modalities: ['text', 'image'] },
          api_capabilities: ['chat', 'tools', 'function_calling'],
        },
        {
          id: 'deepseek-v4-flash',
          metadata: { input_modalities: ['image', 'text'] },
          capabilities: { tools: true },
        },
        { id: 'deepseek-embedding-v2' },
      ],
    }))

    const result = await listProviderModels('deepseek', { appkey: 'sk-deepseek-secret' }, { fetchImpl })

    const [url, init] = fetchImpl.mock.calls[0]
    expect(url).toBe('https://api.deepseek.com/models')
    expect(init.headers.Authorization).toBe('Bearer sk-deepseek-secret')

    const flash = findItem(result.items, 'deepseek-flash')
    expect(flash.kind).toBe('chat')
    expect(flash.capabilities?.chat).toBe(true)
    expect(flash.capabilities).not.toHaveProperty('vision')
    expect(flash.capabilities).not.toHaveProperty('tools')

    const pro = findItem(result.items, 'deepseek-v4-pro')
    expect(pro.capabilities?.vision).toBe(true)
    expect(pro.capabilities?.tools).toBe(true)

    const v4Flash = findItem(result.items, 'deepseek-v4-flash')
    expect(v4Flash.capabilities?.vision).toBe(true)
    expect(v4Flash.capabilities?.tools).toBe(true)

    const embedding = findItem(result.items, 'deepseek-embedding-v2')
    expect(embedding.kind).toBe('embedding')
    expect(embedding.capabilities?.chat).toBe(false)
  })

  it.each([
    ['qwen', 'https://dashscope.aliyuncs.com/compatible-mode/v1/models'],
    ['kimi', 'https://api.moonshot.cn/v1/models'],
    ['glm', 'https://open.bigmodel.cn/api/paas/v4/models'],
    ['minimax', 'https://api.minimaxi.com/v1/models'],
    ['hunyuan', 'https://api.hunyuan.cloud.tencent.com/v1/models'],
    ['qiniu', 'https://openai.qiniu.com/v1/models'],
    ['spark', 'https://spark-api-open.xf-yun.com/v1/models'],
  ])('%s 按现有 chat endpoint 安全推导 /models', async (provider, expectedUrl) => {
    const fetchImpl = mockFetch(jsonResponse({ data: [{ id: `${provider}-chat` }] }))
    const result = await listProviderModels(provider, { appkey: 'sk-derived-secret' }, { fetchImpl })

    expect(fetchImpl).toHaveBeenCalledTimes(1)
    const [url, init] = fetchImpl.mock.calls[0]
    expect(url).toBe(expectedUrl)
    expect(init.headers.Authorization).toBe('Bearer sk-derived-secret')
    expect(result.source).toBe('online')
    expect(findItem(result.items, `${provider}-chat`).capabilities?.chat).toBe(true)
  })

  it('讯飞星火 ak- 密钥走 MaaS 端点推导', async () => {
    const fetchImpl = mockFetch(jsonResponse({ data: [{ id: 'maas-model' }] }))
    await listProviderModels('spark', { appkey: 'ak-maas-secret' }, { fetchImpl })
    expect(fetchImpl.mock.calls[0][0]).toBe('https://maas-api.cn-huabei-1.xf-yun.com/v2/models')
  })

  it('硅基流动复用 ?sub_type=chat 响应并去重', async () => {
    const fetchImpl = mockFetch(jsonResponse({
      data: [
        { id: 'deepseek-ai/DeepSeek-V3' },
        { id: 'BAAI/bge-m3' },
        { id: 'deepseek-ai/DeepSeek-V3' },
      ],
    }))
    const result = await listProviderModels('siliconflow', { appkey: ' sf-secret ' }, { fetchImpl })

    const [url, init] = fetchImpl.mock.calls[0]
    expect(url).toBe('https://api.siliconflow.cn/v1/models?sub_type=chat')
    expect(init.headers.Authorization).toBe('Bearer sf-secret')
    expect(result.items.map(item => item.id)).toEqual(['deepseek-ai/DeepSeek-V3', 'BAAI/bge-m3'])
    expect(findItem(result.items, 'deepseek-ai/DeepSeek-V3').capabilities?.chat).toBe(true)
    expect(findItem(result.items, 'BAAI/bge-m3').kind).toBe('embedding')
    expect(findItem(result.items, 'BAAI/bge-m3').capabilities?.chat).toBe(false)
  })
})

describe('Ollama 与 uTools AI', () => {
  it('Ollama 请求服务地址 /api/tags，解析 models[].name 并筛选非聊天模型', async () => {
    const fetchImpl = mockFetch(jsonResponse({
      models: [
        { name: 'qwen2.5:0.5b', size: 397000000 },
        { name: 'nomic-embed-text:latest' },
        { name: 'llama3.2:3b' },
      ],
    }))
    const result = await listProviderModels('ollama', { appkey: 'http://localhost:11434/' }, { fetchImpl })

    expect(fetchImpl).toHaveBeenCalledTimes(1)
    const [url, init] = fetchImpl.mock.calls[0]
    expect(url).toBe('http://localhost:11434/api/tags')
    expect(init.headers?.Authorization).toBeUndefined()
    expect(findItem(result.items, 'qwen2.5:0.5b').capabilities?.chat).toBe(true)
    expect(findItem(result.items, 'llama3.2:3b').capabilities?.chat).toBe(true)
    expect(findItem(result.items, 'nomic-embed-text:latest').kind).toBe('embedding')
    expect(findItem(result.items, 'nomic-embed-text:latest').capabilities?.chat).toBe(false)
  })

  it('Ollama 兼容 baseUrl 与服务地址以 /api/chat 结尾的写法', async () => {
    const fetchImpl = mockFetch(jsonResponse({ models: [{ name: 'qwen2.5:0.5b' }] }))
    await listProviderModels('ollama', { baseUrl: 'http://127.0.0.1:11434/api/chat' }, { fetchImpl })
    expect(fetchImpl.mock.calls[0][0]).toBe('http://127.0.0.1:11434/api/tags')
  })

  it('Ollama 未填服务地址时报中文错误且不发请求', async () => {
    const fetchImpl = vi.fn()
    await expect(listProviderModels('ollama', { key: 'qwen2.5:0.5b' }, { fetchImpl }))
      .rejects.toThrow(/服务地址/)
    expect(fetchImpl).not.toHaveBeenCalled()
  })

  it('uTools AI 调用宿主 allAiModels，映射 icon/cost/vision 且无需 Key', async () => {
    const allAiModels = vi.fn().mockResolvedValue([
      { id: 'utools-vision', name: '视觉模型', vision: true, icon: 'eye-icon', cost: 2 },
      { id: 'utools-chat', label: '通用模型', vision: false, icon: 'chat-icon', cost: 0 },
    ])
    vi.stubGlobal('window', { utools: { allAiModels } })

    const result = await listProviderModels('utoolsai', {}, { hasUtoolsAi: true })

    expect(allAiModels).toHaveBeenCalledTimes(1)
    expect(result.source).toBe('online')
    const vision = findItem(result.items, 'utools-vision')
    expect(vision.label).toBe('视觉模型')
    expect(vision.capabilities?.chat).toBe(true)
    expect(vision.capabilities?.vision).toBe(true)
    expect(vision.note).toContain('eye-icon')
    expect(vision.note).toContain('2')

    const chat = findItem(result.items, 'utools-chat')
    expect(chat.label).toBe('通用模型')
    expect(chat.capabilities?.vision).toBe(false)
    expect(chat.note).toContain('chat-icon')
    expect(chat.note).toContain('0')
  })

  it('uTools AI 宿主不可用或缺少 allAiModels 时报中文错误', async () => {
    vi.stubGlobal('window', { utools: {} })
    await expect(listProviderModels('utoolsai', {}, { hasUtoolsAi: false }))
      .rejects.toThrow(/uTools AI/)
    await expect(listProviderModels('utoolsai', {}))
      .rejects.toThrow(/allAiModels/)
  })
})

describe('custom 四协议', () => {
  it('OpenAI Chat 协议从 baseUrl 推导 /models 并使用 Bearer', async () => {
    const fetchImpl = mockFetch(jsonResponse({
      data: [{ id: 'gpt-4o-mini' }, { id: 'text-embedding-3-large' }],
    }))
    const result = await listProviderModels('custom', {
      appkey: 'custom-chat-secret',
      baseUrl: 'https://custom.example.com/v1',
      protocol: 'openai-chat',
    }, { fetchImpl })

    const [url, init] = fetchImpl.mock.calls[0]
    expect(url).toBe('https://custom.example.com/v1/models')
    expect(init.headers.Authorization).toBe('Bearer custom-chat-secret')
    expect(findItem(result.items, 'text-embedding-3-large').capabilities?.chat).toBe(false)
  })

  it('OpenAI Responses 协议从 /responses 地址推导 /models', async () => {
    const fetchImpl = mockFetch(jsonResponse({ data: [{ id: 'gpt-4.1-mini' }] }))
    await listProviderModels('custom', {
      appkey: 'custom-responses-secret',
      baseUrl: 'https://custom.example.com/v1/responses',
      protocol: 'openai-responses',
    }, { fetchImpl })
    expect(fetchImpl.mock.calls[0][0]).toBe('https://custom.example.com/v1/models')
    expect(fetchImpl.mock.calls[0][1].headers.Authorization).toBe('Bearer custom-responses-secret')
  })

  it('Anthropic 协议使用 x-api-key 与 anthropic-version 请求 /models', async () => {
    const fetchImpl = mockFetch(jsonResponse({
      data: [{ id: 'claude-sonnet-4-5', display_name: 'Claude Sonnet 4.5', type: 'model' }],
    }))
    const result = await listProviderModels('custom', {
      appkey: 'anthropic-secret',
      baseUrl: 'https://api.anthropic.com',
      protocol: 'anthropic',
    }, { fetchImpl })

    const [url, init] = fetchImpl.mock.calls[0]
    expect(url).toBe('https://api.anthropic.com/v1/models')
    expect(init.headers['x-api-key']).toBe('anthropic-secret')
    expect(init.headers['anthropic-version']).toBe('2023-06-01')
    expect(init.headers.Authorization).toBeUndefined()
    const item = findItem(result.items, 'claude-sonnet-4-5')
    expect(item.label).toBe('Claude Sonnet 4.5')
    expect(item.capabilities?.chat).toBe(true)
  })

  it('Gemini 协议使用 x-goog-api-key、过滤 generateContent 并支持分页', async () => {
    const fetchImpl = mockFetch(
      jsonResponse({
        models: [
          {
            name: 'models/gemini-2.5-flash',
            displayName: 'Gemini 2.5 Flash',
            supportedGenerationMethods: ['generateContent', 'countTokens'],
          },
          {
            name: 'models/text-embedding-004',
            displayName: 'Text Embedding 004',
            supportedGenerationMethods: ['embedContent'],
          },
        ],
        nextPageToken: 'page-2',
      }),
      jsonResponse({
        models: [
          {
            name: 'models/gemini-2.5-pro',
            displayName: 'Gemini 2.5 Pro',
            supportedGenerationMethods: ['generateContent'],
          },
        ],
      }),
    )

    const result = await listProviderModels('custom', {
      appkey: 'gemini-secret',
      baseUrl: 'https://generativelanguage.googleapis.com/v1beta',
      protocol: 'gemini',
    }, { fetchImpl })

    expect(fetchImpl).toHaveBeenCalledTimes(2)
    const [firstUrl, firstInit] = fetchImpl.mock.calls[0]
    expect(firstUrl).toBe('https://generativelanguage.googleapis.com/v1beta/models')
    expect(firstInit.headers['x-goog-api-key']).toBe('gemini-secret')
    expect(firstInit.headers.Authorization).toBeUndefined()
    const secondUrl = new URL(fetchImpl.mock.calls[1][0])
    expect(secondUrl.origin + secondUrl.pathname).toBe('https://generativelanguage.googleapis.com/v1beta/models')
    expect(secondUrl.searchParams.get('pageToken')).toBe('page-2')

    expect(result.items.map(item => item.id)).toEqual(['gemini-2.5-flash', 'gemini-2.5-pro'])
    expect(result.items.some(item => item.id.includes('embedding'))).toBe(false)
    expect(findItem(result.items, 'gemini-2.5-flash').label).toBe('Gemini 2.5 Flash')
    expect(findItem(result.items, 'gemini-2.5-flash').capabilities?.chat).toBe(true)
  })

  it('custom 没有 baseUrl 时不发请求并回退内置目录标注 warning', async () => {
    const fetchImpl = vi.fn()
    const result = await listProviderModels('custom', { appkey: 'should-not-leak' }, { fetchImpl })
    expect(fetchImpl).not.toHaveBeenCalled()
    expect(result.provider).toBe('custom')
    expect(result.source).toBe('bundled')
    expect(result.items.length).toBeGreaterThan(0)
    expect(result.warning).toContain('内置')
    expect(result.warning).not.toContain('should-not-leak')
  })

  it('custom 有 baseUrl 但缺 Key 时报中文错误且不发请求', async () => {
    const fetchImpl = vi.fn()
    await expect(listProviderModels('custom', {
      baseUrl: 'https://custom.example.com/v1',
      protocol: 'openai-chat',
    }, { fetchImpl })).rejects.toThrow(/API Key/)
    expect(fetchImpl).not.toHaveBeenCalled()
  })
})

describe('缓存与 force 刷新', () => {
  it('相同 provider 与凭据命中内存缓存，force 时重新请求', async () => {
    const firstFetch = mockFetch(jsonResponse({ data: [{ id: 'gpt-4o-mini' }] }))
    const first = await listProviderModels('openai', { appkey: 'sk-cache-secret' }, {
      fetchImpl: firstFetch,
      now: 1000,
    })
    expect(firstFetch).toHaveBeenCalledTimes(1)
    expect(first.fetchedAt).toBe(1000)

    const secondFetch = vi.fn()
    const second = await listProviderModels('openai', { appkey: 'sk-cache-secret' }, {
      fetchImpl: secondFetch,
      now: 2000,
    })
    expect(secondFetch).not.toHaveBeenCalled()
    expect(second.fetchedAt).toBe(1000)
    expect(second.items).toEqual(first.items)

    const thirdFetch = mockFetch(jsonResponse({ data: [{ id: 'gpt-4.1-mini' }] }))
    const third = await listProviderModels('openai', { appkey: 'sk-cache-secret' }, {
      fetchImpl: thirdFetch,
      force: true,
      now: 3000,
    })
    expect(thirdFetch).toHaveBeenCalledTimes(1)
    expect(third.fetchedAt).toBe(3000)
    expect(third.items.map(item => item.id)).toEqual(['gpt-4.1-mini'])
  })

  it('凭据、地址或协议不同不会共享缓存', async () => {
    const fetchA = mockFetch(jsonResponse({ data: [{ id: 'a' }] }))
    await listProviderModels('openai', { appkey: 'key-a' }, { fetchImpl: fetchA })
    const fetchB = mockFetch(jsonResponse({ data: [{ id: 'b' }] }))
    await listProviderModels('openai', { appkey: 'key-b' }, { fetchImpl: fetchB })
    const fetchC = mockFetch(jsonResponse({ data: [{ id: 'c' }] }))
    await listProviderModels('openai', { appkey: 'key-a', baseUrl: 'https://proxy.example.com/v1' }, { fetchImpl: fetchC })
    expect(fetchA).toHaveBeenCalledTimes(1)
    expect(fetchB).toHaveBeenCalledTimes(1)
    expect(fetchC).toHaveBeenCalledTimes(1)

    const protoA = mockFetch(jsonResponse({ data: [{ id: 'claude-a' }] }))
    await listProviderModels('custom', {
      appkey: 'same-key',
      baseUrl: 'https://api.example.com',
      protocol: 'anthropic',
    }, { fetchImpl: protoA })
    const protoB = mockFetch(jsonResponse({ data: [{ id: 'gpt-b' }] }))
    await listProviderModels('custom', {
      appkey: 'same-key',
      baseUrl: 'https://api.example.com',
      protocol: 'openai-chat',
    }, { fetchImpl: protoB })
    expect(protoA).toHaveBeenCalledTimes(1)
    expect(protoB).toHaveBeenCalledTimes(1)
  })

  it('缓存标识使用非可逆短 hash，不包含密钥、地址或协议原文', () => {
    const secret = 'sk-ultra-secret-value'
    const key = __getModelCatalogCacheKeyForTests('openai', { appkey: secret, baseUrl: 'https://secret-host.example.com/v1/chat/completions' })
    expect(key).toMatch(/^openai:[0-9a-f]{8,}$/)
    expect(key).not.toContain(secret)
    expect(key).not.toContain('secret-host')
    expect(key).not.toContain('/v1')
    expect(key).not.toBe(__getModelCatalogCacheKeyForTests('openai', { appkey: 'sk-other' }))
    expect(key).not.toBe(__getModelCatalogCacheKeyForTests('deepseek', { appkey: secret, baseUrl: 'https://secret-host.example.com/v1/chat/completions' }))

    const anthropicKey = __getModelCatalogCacheKeyForTests('custom', {
      appkey: 'same-key',
      baseUrl: 'https://api.example.com',
      protocol: 'anthropic',
    })
    const chatKey = __getModelCatalogCacheKeyForTests('custom', {
      appkey: 'same-key',
      baseUrl: 'https://api.example.com',
      protocol: 'openai-chat',
    })
    expect(anthropicKey).not.toBe(chatKey)
  })

  it('clearModelCatalogCacheForTests 清空缓存', async () => {
    const firstFetch = mockFetch(jsonResponse({ data: [{ id: 'gpt-4o-mini' }] }))
    await listProviderModels('openai', { appkey: 'sk-clear' }, { fetchImpl: firstFetch })
    clearModelCatalogCacheForTests()
    const secondFetch = mockFetch(jsonResponse({ data: [{ id: 'gpt-4o-mini' }] }))
    await listProviderModels('openai', { appkey: 'sk-clear' }, { fetchImpl: secondFetch })
    expect(secondFetch).toHaveBeenCalledTimes(1)
  })
})

describe('错误处理与密钥脱敏', () => {
  it.each([
    'openai', 'deepseek', 'qwen', 'kimi', 'glm', 'siliconflow', 'minimax', 'hunyuan', 'qiniu', 'spark',
  ])('%s 缺少 API Key 时报中文错误且不发请求', async (provider) => {
    const fetchImpl = vi.fn()
    await expect(listProviderModels(provider, { appkey: '   ' }, { fetchImpl }))
      .rejects.toThrow(/API Key/)
    expect(fetchImpl).not.toHaveBeenCalled()
  })

  it.each([401, 403])('鉴权失败 HTTP %s 报中文错误且不泄露密钥、不回退其他 provider', async (status) => {
    const secret = 'sk-auth-secret-123'
    const fetchImpl = vi.fn().mockResolvedValue(new Response(JSON.stringify({ error: `bad key ${secret}` }), { status }))
    let caught: Error | undefined
    try {
      await listProviderModels('openai', { appkey: secret }, { fetchImpl })
    } catch (error) {
      caught = error as Error
    }
    expect(caught).toBeTruthy()
    expect(caught!.message).toMatch(/无效|鉴权|无权限/)
    expect(caught!.message).not.toContain(secret)
    expect(fetchImpl).toHaveBeenCalledTimes(1)
  })

  it('无法确认的 provider 遇到鉴权失败也直接报错，不回退内置目录', async () => {
    const secret = 'sk-derived-auth-secret'
    const fetchImpl = vi.fn().mockResolvedValue(new Response(JSON.stringify({ error: secret }), { status: 401 }))
    await expect(listProviderModels('qwen', { appkey: secret }, { fetchImpl })).rejects.toThrow(/HTTP 401|无效|鉴权/)
    expect(fetchImpl).toHaveBeenCalledTimes(1)
  })

  it('空模型列表报中文错误', async () => {
    const fetchImpl = mockFetch(jsonResponse({ data: [] }))
    await expect(listProviderModels('openai', { appkey: 'sk-empty' }, { fetchImpl }))
      .rejects.toThrow(/未返回可用模型/)
  })

  it('派生 provider 空模型列表同样报错，不当作在线成功', async () => {
    const fetchImpl = mockFetch(jsonResponse({ data: [] }))
    await expect(listProviderModels('qwen', { appkey: 'sk-empty-derived' }, { fetchImpl }))
      .rejects.toThrow(/未返回可用模型/)
    expect(fetchImpl).toHaveBeenCalledTimes(1)
  })

  it('响应格式异常时报中文错误', async () => {
    const fetchImpl = mockFetch(jsonResponse({ data: 'unexpected' }))
    await expect(listProviderModels('openai', { appkey: 'sk-format' }, { fetchImpl }))
      .rejects.toThrow(/响应格式异常/)
  })

  it('超时通过 AbortController 中止并报中文错误，不泄露密钥', async () => {
    vi.useFakeTimers()
    const secret = 'sk-timeout-secret'
    let aborted = false
    const fetchImpl = vi.fn((_url: string, init: RequestInit) => new Promise<Response>((_resolve, reject) => {
      init.signal?.addEventListener('abort', () => {
        aborted = true
        reject(Object.assign(new Error('Aborted'), { name: 'AbortError' }))
      })
    }))

    const promise = listProviderModels('openai', { appkey: secret }, { fetchImpl })
    const assertion = expect(promise).rejects.toThrow(/超时/)
    await vi.advanceTimersByTimeAsync(15000)
    await assertion
    expect(aborted).toBe(true)
    expect(fetchImpl).toHaveBeenCalledTimes(1)
    await promise.catch((error: Error) => {
      expect(error.message).not.toContain(secret)
    })
  })

  it('网络错误报中文错误且不泄露原始错误里的密钥', async () => {
    const secret = 'sk-network-secret'
    const fetchImpl = vi.fn().mockRejectedValue(new TypeError(`fetch failed for ${secret}`))
    let caught: Error | undefined
    try {
      await listProviderModels('openai', { appkey: secret }, { fetchImpl })
    } catch (error) {
      caught = error as Error
    }
    expect(caught?.message).toMatch(/网络|请求失败/)
    expect(caught?.message).not.toContain(secret)
  })

  it('派生 provider 网络失败时回退内置目录并标注中文 warning', async () => {
    const fetchImpl = vi.fn().mockRejectedValue(new TypeError('fetch failed'))
    const result = await listProviderModels('qwen', { appkey: 'sk-qwen-fallback' }, { fetchImpl })
    expect(result.provider).toBe('qwen')
    expect(result.source).toBe('bundled')
    expect(result.items.length).toBeGreaterThan(0)
    expect(result.warning).toMatch(/在线模型列表|内置模型目录/)
    expect(result.warning).not.toContain('sk-qwen-fallback')
  })

  it('不支持的 provider 报中文错误', async () => {
    await expect(listProviderModels('unknown-provider', { appkey: 'x' }))
      .rejects.toThrow(/不支持/)
  })
})
