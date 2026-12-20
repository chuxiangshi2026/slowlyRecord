// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest'
import {
  AI_ASSISTANT_STORAGE_KEY,
  AI_GENERATIVE_CAPABILITIES,
  AI_LOCAL_CAPABILITIES,
  getAiAccessStatus,
  getAiModelSelection,
  getCustomAiConfig,
  readAiAssistantEnabled,
  resolveAiAccessStatus,
  resolveCustomAiConfig,
  writeAiAssistantEnabled,
} from './ai-access'

const mocks = vi.hoisted(() => ({
  store: {
    userApiKeys: {} as Record<string, any>,
    userOcrApiKeys: {} as Record<string, any>,
    aiAssistantProvider: '' as string,
    aiAssistantModel: '',
    currentTranslationPlatform: 'deepseek',
  },
}))

vi.mock('@/stores/words', () => ({
  useWordsStore: () => mocks.store,
}))

function memoryStorage(initial: Record<string, string> = {}) {
  const data = new Map(Object.entries(initial))
  return {
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => { data.set(key, value) },
    removeItem: (key: string) => { data.delete(key) },
  }
}

function setStoreSelection(provider: string, model = '', keys: Record<string, any> = {}) {
  mocks.store.aiAssistantProvider = provider
  mocks.store.aiAssistantModel = model
  mocks.store.userApiKeys = keys
  mocks.store.userOcrApiKeys = {}
}

describe('AI 总开关与自配模型判定', () => {
  beforeEach(() => {
    localStorage.clear()
    delete (window as any).utools
    setStoreSelection('', '', {})
    mocks.store.currentTranslationPlatform = 'deepseek'
  })

  it('默认关闭，显式开启后可读回', () => {
    const storage = memoryStorage()
    expect(readAiAssistantEnabled(storage)).toBe(false)
    writeAiAssistantEnabled(true, storage)
    expect(readAiAssistantEnabled(storage)).toBe(true)
    expect(storage.getItem(AI_ASSISTANT_STORAGE_KEY)).toBe('1')
    writeAiAssistantEnabled(false, storage)
    expect(readAiAssistantEnabled(storage)).toBe(false)
  })

  it('存储异常时回退关闭且不抛错', () => {
    expect(readAiAssistantEnabled({ getItem: () => { throw new Error('denied') } })).toBe(false)
  })

  it('未显式选择模型时返回 null：不扫描已配置 Key，也不默认 uTools AI', () => {
    const keys = {
      openai: { appkey: 'sk-openai', key: '' },
      deepseek: { appkey: 'sk-deepseek', key: '' },
      glm: { appkey: 'sk-glm', key: '' },
    }
    expect(resolveCustomAiConfig(keys, '', true)).toBeNull()
    expect(resolveCustomAiConfig(keys, undefined, true)).toBeNull()
    expect(resolveCustomAiConfig(keys)).toBeNull()

    const status = resolveAiAccessStatus({
      enabled: true,
      userKeys: keys,
      preferredProvider: '',
      hasUtoolsAi: true,
    })
    expect(status).toMatchObject({ enabled: true, customAiReady: false })
    expect(status.provider).toBeUndefined()
  })

  it('明确选择 DeepSeek 但未选择模型时不解析配置（不再隐式使用默认模型）', () => {
    const keys = {
      openai: { appkey: 'sk-openai', key: '' },
      deepseek: { appkey: 'sk-deepseek', key: '' },
    }
    expect(resolveCustomAiConfig(keys, 'deepseek', true)).toBeNull()
    const config = resolveCustomAiConfig(keys, 'deepseek', true, 'deepseek-reasoner')
    expect(config).toMatchObject({
      provider: 'deepseek',
      apiKey: 'sk-deepseek',
      model: 'deepseek-reasoner',
      endpoint: 'https://api.deepseek.com/v1/chat/completions',
    })
  })

  it('模型只取显式用途模型，忽略旧密钥槽里残留的模型名', () => {
    expect(resolveCustomAiConfig({
      deepseek: { appkey: 'sk-deepseek', key: 'ignored-legacy-model' },
    }, 'deepseek', false)).toBeNull()
    const config = resolveCustomAiConfig({
      deepseek: { appkey: 'sk-deepseek', key: 'ignored-legacy-model' },
    }, 'deepseek', false, 'deepseek-reasoner')
    expect(config).toMatchObject({ provider: 'deepseek', model: 'deepseek-reasoner' })
  })

  it('选中 provider 缺少 Key 时不回退其他 Key，也不回退 uTools AI', () => {
    const config = resolveCustomAiConfig({
      openai: { appkey: 'sk-openai', key: '' },
      glm: { appkey: 'sk-glm', key: 'glm-4.7-flash' },
      deepseek: { appkey: '', key: '' },
    }, 'deepseek', true)
    expect(config).toBeNull()
  })

  it('仅显式选择 utoolsai、宿主 utools.ai 存在且显式选择模型时才可用', () => {
    expect(resolveCustomAiConfig({}, 'utoolsai', false, 'utools-model')).toBeNull()
    expect(resolveCustomAiConfig({}, 'utoolsai', true, '')).toBeNull()
    expect(resolveCustomAiConfig({}, 'utoolsai', true, 'utools-model')).toMatchObject({
      provider: 'utoolsai',
      apiKey: '',
      model: 'utools-model',
      endpoint: 'utools.ai',
      useUtoolsAi: true,
    })
  })

  it('显式选择 utoolsai 不能留空依赖宿主默认模型', () => {
    expect(resolveCustomAiConfig({}, 'utoolsai', true, '')).toBeNull()
    expect(resolveCustomAiConfig({}, 'utoolsai', true, '  ')).toBeNull()
    expect(resolveCustomAiConfig({}, 'utoolsai', true, 'utools-model')).toMatchObject({ model: 'utools-model' })
  })

  it('不支持的 provider 即使有 Key 也不可用', () => {
    expect(resolveCustomAiConfig({
      youdao: { appkey: 'sk-youdao', key: 'model' },
    } as any, 'youdao', true)).toBeNull()
  })

  it('OpenAI 兼容自定义地址必须是 http/https，并规范到 chat/completions', () => {
    const config = resolveCustomAiConfig({
      openai: { appkey: 'sk-openai', key: '', baseUrl: 'https://gateway.example.com/v1' },
    }, 'openai', false, 'my-model')
    expect(config?.endpoint).toBe('https://gateway.example.com/v1/chat/completions')
    expect(resolveCustomAiConfig({
      openai: { appkey: 'sk', key: '', baseUrl: 'file:///etc/passwd' },
    }, 'openai', false, 'my-model')).toBeNull()
  })

  it('旧版 custom 配置缺省协议按 OpenAI Chat 处理', () => {
    const config = resolveCustomAiConfig({
      custom: { appkey: 'custom-key', key: '', baseUrl: 'https://gateway.example.com/v1' },
    }, 'custom', false, 'local-model')
    expect(config).toMatchObject({
      provider: 'custom',
      protocol: 'openai-chat',
      endpoint: 'https://gateway.example.com/v1/chat/completions',
    })
  })

  it.each([
    {
      protocol: 'openai-responses',
      model: 'gpt-4o-mini',
      baseUrl: 'https://gateway.example.com/v1',
      endpoint: 'https://gateway.example.com/v1/responses',
    },
    {
      protocol: 'anthropic',
      model: 'claude-sonnet-4-5',
      baseUrl: 'https://api.anthropic.com',
      endpoint: 'https://api.anthropic.com/v1/messages',
    },
    {
      protocol: 'gemini',
      model: 'gemini-2.5-flash',
      baseUrl: 'https://generativelanguage.googleapis.com/v1beta',
      endpoint: 'https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent',
    },
  ])('自定义 $protocol 配置可供 AI 助记使用', ({ protocol, model, baseUrl, endpoint }) => {
    const config = resolveCustomAiConfig({
      custom: { appkey: 'custom-key', key: model, baseUrl, protocol },
    }, 'custom', false, model)
    expect(config).toMatchObject({ provider: 'custom', protocol, model, endpoint })
  })

  it('Ollama 只有用户显式配置服务地址与模型时才放行', () => {
    expect(resolveCustomAiConfig({ ollama: { appkey: '', key: '' } }, 'ollama', false, 'qwen2.5:7b')).toBeNull()
    expect(resolveCustomAiConfig({
      ollama: { appkey: 'http://127.0.0.1:11434', key: 'qwen2.5:7b' },
    }, 'ollama', false)).toBeNull()
    const config = resolveCustomAiConfig({
      ollama: { appkey: 'http://127.0.0.1:11434', key: '' },
    }, 'ollama', false, 'qwen2.5:7b')
    expect(config).toMatchObject({
      provider: 'ollama',
      endpoint: 'http://127.0.0.1:11434/api/chat',
      model: 'qwen2.5:7b',
    })
  })

  it.each([
    {
      provider: 'siliconflow',
      endpoint: 'https://api.siliconflow.cn/v1/chat/completions',
      model: 'tencent/Hunyuan-MT-7B',
    },
    {
      provider: 'minimax',
      endpoint: 'https://api.minimaxi.com/v1/chat/completions',
      model: 'MiniMax-M2.7',
    },
    {
      provider: 'hunyuan',
      endpoint: 'https://api.hunyuan.cloud.tencent.com/v1/chat/completions',
      model: 'hunyuan-lite',
    },
    {
      provider: 'qiniu',
      endpoint: 'https://openai.qiniu.com/v1/chat/completions',
      model: 'deepseek-v3',
    },
  ])('显式选择 $provider 与模型时使用 OpenAI 兼容端点', ({ provider, endpoint, model }) => {
    expect(resolveCustomAiConfig({
      [provider]: { appkey: 'sk-new-provider', key: '' },
    }, provider, true)).toBeNull()
    const config = resolveCustomAiConfig({
      [provider]: { appkey: 'sk-new-provider', key: '' },
    }, provider, true, model)
    expect(config).toMatchObject({
      provider,
      apiKey: 'sk-new-provider',
      model,
      endpoint,
    })
  })

  it.each(['siliconflow', 'minimax', 'hunyuan', 'qiniu', 'spark'])(
    '显式选择 %s 但缺少 Key 时返回 null，不回落其他 Key 或 uTools AI',
    (provider) => {
      const config = resolveCustomAiConfig({
        [provider]: { appkey: '', key: '' },
        openai: { appkey: 'sk-openai', key: '' },
      }, provider, true)
      expect(config).toBeNull()
    },
  )

  it('新增 provider 的显式模型覆盖默认模型', () => {
    expect(resolveCustomAiConfig({
      minimax: { appkey: 'sk-minimax', key: '' },
    }, 'minimax', false, 'MiniMax-M3')).toMatchObject({
      provider: 'minimax',
      model: 'MiniMax-M3',
    })
  })

  it('Spark 旧平台也必须显式选模型，MaaS 按 ak- 前缀要求模型必填', () => {
    expect(resolveCustomAiConfig({
      spark: { appkey: 'legacy-spark-password', key: '' },
    }, 'spark', false)).toBeNull()
    expect(resolveCustomAiConfig({
      spark: { appkey: 'legacy-spark-password', key: 'lite' },
    }, 'spark', false)).toBeNull()
    expect(resolveCustomAiConfig({
      spark: { appkey: 'legacy-spark-password', key: '' },
    }, 'spark', false, 'lite')).toMatchObject({
      provider: 'spark',
      model: 'lite',
      endpoint: 'https://spark-api-open.xf-yun.com/v1/chat/completions',
    })
    expect(resolveCustomAiConfig({
      spark: { appkey: 'ak-maas-key', key: '' },
    }, 'spark', false)).toBeNull()
    expect(resolveCustomAiConfig({
      spark: { appkey: 'ak-maas-key', key: 'xspark13b6k' },
    }, 'spark', false)).toBeNull()
    expect(resolveCustomAiConfig({
      spark: { appkey: 'ak-maas-key', key: '' },
    }, 'spark', false, 'lite')).toBeNull()
    expect(resolveCustomAiConfig({
      spark: { appkey: 'ak-maas-key', key: '' },
    }, 'spark', false, 'xspark13b6k')).toMatchObject({
      provider: 'spark',
      model: 'xspark13b6k',
      endpoint: 'https://maas-api.cn-huabei-1.xf-yun.com/v2/chat/completions',
    })
  })

  it('新 provider 通过状态检查且不泄露 Key', () => {
    const status = resolveAiAccessStatus({
      enabled: true,
      userKeys: { siliconflow: { appkey: 'sk-siliconflow-secret', key: '' } },
      preferredProvider: 'siliconflow',
      modelOverride: 'deepseek-ai/DeepSeek-V3',
      hasUtoolsAi: false,
    })
    expect(status).toMatchObject({
      enabled: true,
      customAiReady: true,
      provider: 'siliconflow',
    })
    expect(JSON.stringify(status)).not.toContain('sk-siliconflow-secret')
  })

  it('状态只暴露能力与 provider，不泄露 Key、地址和配置原文', () => {
    const status = resolveAiAccessStatus({
      enabled: true,
      userKeys: { openai: { appkey: 'secret-key', key: '', baseUrl: 'https://private.example/v1' } },
      preferredProvider: 'openai',
      modelOverride: 'gpt-4.1-mini',
      hasUtoolsAi: false,
    })
    expect(status).toMatchObject({
      enabled: true,
      customAiReady: true,
      provider: 'openai',
      localCapabilities: AI_LOCAL_CAPABILITIES,
      generativeCapabilities: AI_GENERATIVE_CAPABILITIES,
    })
    const serialized = JSON.stringify(status)
    expect(serialized).not.toContain('secret-key')
    expect(serialized).not.toContain('private.example')
    expect(serialized).not.toContain('apiKey')
  })
})

describe('从 store 显式选择读取模型配置', () => {
  beforeEach(() => {
    localStorage.clear()
    localStorage.setItem(AI_ASSISTANT_STORAGE_KEY, '1')
    delete (window as any).utools
    setStoreSelection('', '', {})
    mocks.store.currentTranslationPlatform = 'deepseek'
  })

  it('store 未选择时外部 provider 参数不得覆盖，直接返回不可用', () => {
    mocks.store.userApiKeys = {
      deepseek: { appkey: 'sk-deepseek', key: '' },
      openai: { appkey: 'sk-openai', key: '' },
    }
    ;(window as any).utools = { ai: vi.fn() }
    expect(getCustomAiConfig()).toBeNull()
    expect(getCustomAiConfig('deepseek')).toBeNull()
    expect(getCustomAiConfig('openai')).toBeNull()
    expect(getAiAccessStatus()).toMatchObject({ enabled: true, customAiReady: false })
    expect(getAiModelSelection()).toEqual({ provider: '', model: '' })
  })

  it('选中服务的共用槽为空时可复用旧 OCR Key，但必须显式选择 AI 模型', () => {
    mocks.store.aiAssistantProvider = 'deepseek'
    mocks.store.aiAssistantModel = ''
    mocks.store.userApiKeys = { deepseek: { appkey: '', key: '' } }
    mocks.store.userOcrApiKeys = { deepseek: { appkey: 'legacy-ocr-key', key: 'deepseek-ai/DeepSeek-OCR' } }
    ;(window as any).utools = { ai: vi.fn() }

    expect(getCustomAiConfig()).toBeNull()

    mocks.store.aiAssistantModel = 'deepseek-reasoner'
    expect(getCustomAiConfig()).toMatchObject({
      provider: 'deepseek',
      apiKey: 'legacy-ocr-key',
      model: 'deepseek-reasoner',
    })
  })

  it('store 显式选择 DeepSeek 与模型后，外部 provider 参数不覆盖选择', () => {
    setStoreSelection('deepseek', 'deepseek-reasoner', {
      deepseek: { appkey: 'sk-deepseek', key: '' },
      openai: { appkey: 'sk-openai', key: '' },
    })
    ;(window as any).utools = { ai: vi.fn() }

    expect(getAiModelSelection()).toEqual({ provider: 'deepseek', model: 'deepseek-reasoner' })
    expect(getCustomAiConfig()).toMatchObject({
      provider: 'deepseek',
      model: 'deepseek-reasoner',
      endpoint: 'https://api.deepseek.com/v1/chat/completions',
    })
    expect(getCustomAiConfig('openai')).toMatchObject({
      provider: 'deepseek',
      model: 'deepseek-reasoner',
    })
    expect(getAiAccessStatus()).toMatchObject({
      enabled: true,
      customAiReady: true,
      provider: 'deepseek',
    })
  })

  it('store 显式选择 utoolsai 时依赖宿主能力，且模型必须显式选择', () => {
    setStoreSelection('utoolsai', '', {})
    expect(getCustomAiConfig()).toBeNull()
    expect(getAiAccessStatus().customAiReady).toBe(false)

    const ai = vi.fn()
    ;(window as any).utools = { ai }
    expect(getCustomAiConfig()).toBeNull()
    expect(getAiAccessStatus().customAiReady).toBe(false)

    setStoreSelection('utoolsai', 'utools-model')
    expect(getCustomAiConfig()).toMatchObject({ provider: 'utoolsai', model: 'utools-model' })
  })

  it('store 已选择 DeepSeek 但缺少 Key 时不回退 uTools 或其他 Key', () => {
    setStoreSelection('deepseek', 'deepseek-v4-flash', {
      openai: { appkey: 'sk-openai', key: '' },
    })
    ;(window as any).utools = { ai: vi.fn() }
    expect(getCustomAiConfig()).toBeNull()
    expect(getAiAccessStatus()).toMatchObject({ enabled: true, customAiReady: false })
  })
})
