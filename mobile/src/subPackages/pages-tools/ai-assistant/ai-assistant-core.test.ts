// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest'
import {
  MOBILE_AI_CACHE_KEY,
  buildMobileMnemonic,
  resetMobileAiRuntimeForTests,
  resolveMobileAiAccessStatus,
  resolveMobileAiConfig,
  type MobileAiDeps,
  type MobileAiStorage,
} from './ai-assistant-core'

function memoryStorage(): MobileAiStorage & { data: Map<string, unknown> } {
  const data = new Map<string, unknown>()
  return {
    data,
    get: (key: string) => data.get(key),
    set: (key: string, value: unknown) => { data.set(key, value) },
  }
}

const readyStatus = resolveMobileAiAccessStatus({
  enabled: true,
  userKeys: { deepseek: { appkey: 'sk-user', key: 'deepseek-chat' } },
  preferredProvider: 'deepseek',
})

function makeDeps(overrides: Partial<MobileAiDeps> = {}): MobileAiDeps {
  const storage = memoryStorage()
  const deps: MobileAiDeps = {
    getStatus: () => readyStatus,
    getConfig: () => ({
      provider: 'deepseek',
      apiKey: 'sk-user',
      model: 'deepseek-chat',
      endpoint: 'https://api.deepseek.com/v1/chat/completions',
    }),
    requestModel: vi.fn(async () => '想象一只戴帽子的猫在商店门口'),
    now: () => 1_000_000,
    storage,
    lookupLetter: (letters: string) => letters === 'sh' ? { name: '鞋子' } : { name: letters.toUpperCase() },
    lookupNumber: (num: string) => num === '13' ? '雨伞（13 谐音）' : undefined,
    ...overrides,
  }
  return deps
}

describe('移动端 AI 记忆助手核心', () => {
  beforeEach(() => {
    resetMobileAiRuntimeForTests()
  })

  it('总开关关闭时返回 AI_DISABLED 且不请求模型', async () => {
    const requestModel = vi.fn()
    const deps = makeDeps({
      getStatus: () => ({ enabled: false, customAiReady: true, localCapabilities: [], generativeCapabilities: [] }),
      requestModel,
    })
    const result = await buildMobileMnemonic({ text: 'shop', mode: 'custom' }, deps)
    expect(result.isError).toBe(true)
    expect(result.code).toBe('AI_DISABLED')
    expect(requestModel).not.toHaveBeenCalled()
  })

  it('只认支持的国内模型显式配置，缺少 appkey 或模型名称都不当可用，历史 openai 配置不再读取', () => {
    expect(resolveMobileAiConfig({ openai: { appkey: '', key: 'gpt-4o-mini' } })).toBeNull()
    expect(resolveMobileAiConfig({ openai: { appkey: 'sk-user', key: 'gpt-4o-mini', baseUrl: 'https://example.com/v1' } })).toBeNull()
    expect(resolveMobileAiConfig({ deepseek: { appkey: 'sk-user', key: '' } })).toBeNull()
    const config = resolveMobileAiConfig({
      deepseek: { appkey: 'sk-user', key: 'deepseek-chat', baseUrl: 'https://example.com/v1' },
    })
    expect(config).toMatchObject({
      provider: 'deepseek',
      apiKey: 'sk-user',
      model: 'deepseek-chat',
      endpoint: 'https://example.com/v1/chat/completions',
    })
  })

  it('ollama 用 appkey 作为服务地址，非法地址不生效', () => {
    expect(resolveMobileAiConfig({ ollama: { appkey: 'not-a-url', key: 'qwen' } })).toBeNull()
    expect(resolveMobileAiConfig({ ollama: { appkey: 'http://127.0.0.1:11434', key: '' } })).toBeNull()
    expect(resolveMobileAiConfig({ ollama: { appkey: 'http://127.0.0.1:11434', key: 'qwen2.5' } }))
      .toMatchObject({ provider: 'ollama', endpoint: 'http://127.0.0.1:11434/api/chat', model: 'qwen2.5' })
  })

  it('本地规则助记支持数字串和字母串，不产生模型请求', async () => {
    const requestModel = vi.fn()
    const deps = makeDeps({ requestModel })
    const digit = await buildMobileMnemonic({ text: '13', mode: 'local' }, deps)
    expect(digit.isError).toBeFalsy()
    expect(digit.structuredContent?.story).toBe('雨伞')
    expect(digit.structuredContent?.source).toBe('local-rules')

    const letter = await buildMobileMnemonic({ text: 'shop', mode: 'local' }, deps)
    expect(letter.isError).toBeFalsy()
    expect(letter.structuredContent?.story).toContain('鞋子')
    expect(requestModel).not.toHaveBeenCalled()
  })

  it('未配置自配模型时生成式返回 CUSTOM_AI_REQUIRED', async () => {
    const deps = makeDeps({
      getStatus: () => resolveMobileAiAccessStatus({ enabled: true, userKeys: {} }),
      requestModel: vi.fn(),
    })
    const result = await buildMobileMnemonic({ text: 'shop', mode: 'custom' }, deps)
    expect(result.code).toBe('CUSTOM_AI_REQUIRED')
    expect(deps.requestModel).not.toHaveBeenCalled()
  })

  it('自配模型成功生成并写入缓存，第二次命中缓存不重复请求，缓存不含密钥', async () => {
    const requestModel = vi.fn(async () => '想象一只戴帽子的猫在商店门口')
    const deps = makeDeps({ requestModel })
    const first = await buildMobileMnemonic({ text: 'shop', mode: 'custom' }, deps)
    expect(first.code).toBeUndefined()
    expect(first.structuredContent?.story).toBe('想象一只戴帽子的猫在商店门口')
    expect(first.structuredContent?.cached).toBe(false)

    const second = await buildMobileMnemonic({ text: 'shop', mode: 'custom' }, deps)
    expect(second.structuredContent?.cached).toBe(true)
    expect(requestModel).toHaveBeenCalledTimes(1)
    const cacheRaw = String(deps.storage.get(MOBILE_AI_CACHE_KEY) || '')
    expect(cacheRaw).not.toContain('sk-user')
    expect(cacheRaw).not.toContain('api.deepseek.com')
  })

  it('相同内容并发复用在途请求，只调用一次模型', async () => {
    let resolveModel!: (value: string) => void
    const requestModel = vi.fn(() => new Promise<string>(resolve => { resolveModel = resolve }))
    const deps = makeDeps({ requestModel })
    const p1 = buildMobileMnemonic({ text: 'shop', mode: 'custom' }, deps)
    await Promise.resolve()
    const p2 = buildMobileMnemonic({ text: 'shop', mode: 'custom' }, deps)
    resolveModel('联想结果')
    const [r1, r2] = await Promise.all([p1, p2])
    expect(r1.structuredContent?.story).toBe('联想结果')
    expect(r2.structuredContent?.story).toBe('联想结果')
    expect(requestModel).toHaveBeenCalledTimes(1)
  })

  it('429 返回 AI_REQUEST_FAILED 且不重试，空响应返回 INVALID_AI_RESPONSE', async () => {
    const limited = vi.fn(async () => {
      throw Object.assign(new Error('AI HTTP 429'), { status: 429 })
    })
    const r1 = await buildMobileMnemonic({ text: 'shop', mode: 'custom' }, makeDeps({ requestModel: limited }))
    expect(r1.code).toBe('AI_REQUEST_FAILED')
    expect(limited).toHaveBeenCalledTimes(1)

    const empty = vi.fn(async () => '   ')
    const r2 = await buildMobileMnemonic({ text: 'book', mode: 'custom' }, makeDeps({ requestModel: empty }))
    expect(r2.code).toBe('INVALID_AI_RESPONSE')
  })

  it('滑动窗口超过 5 次返回 AI_LOCAL_GUARD', async () => {
    let now = 5_000_000
    const deps = makeDeps({
      requestModel: vi.fn(async (config, prompt) => `结果 ${prompt.slice(-3)}`),
      now: () => now,
    })
    for (let i = 0; i < 5; i++) {
      const result = await buildMobileMnemonic({ text: `word${i}`, mode: 'custom' }, deps)
      expect(result.code).toBeUndefined()
      now += 100
    }
    const blocked = await buildMobileMnemonic({ text: 'word9', mode: 'custom' }, deps)
    expect(blocked.code).toBe('AI_LOCAL_GUARD')
  })
})
