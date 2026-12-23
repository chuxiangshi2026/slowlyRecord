// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest'
import {
  AI_MNEMONIC_CACHE_TTL_MS,
  generateMnemonic,
  requestModelDefault,
  resetAiMnemonicRuntimeForTests,
  type MnemonicDeps,
} from './ai-mnemonic'
import type { AiAccessStatus, CustomAiConfig } from './ai-access'

function memoryStorage(initial: Record<string, string> = {}) {
  const data = new Map(Object.entries(initial))
  return {
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => { data.set(key, value) },
    removeItem: (key: string) => { data.delete(key) },
  }
}

const configured: CustomAiConfig = {
  provider: 'deepseek',
  apiKey: 'sk-user-test',
  model: 'deepseek-v4-flash',
  endpoint: 'https://api.deepseek.com/v1/chat/completions',
}

function makeDeps(overrides: Partial<MnemonicDeps> = {}) {
  const status: AiAccessStatus = {
    enabled: true,
    customAiReady: true,
    provider: 'deepseek',
    localCapabilities: ['search_memory_content'],
    generativeCapabilities: ['personalized_mnemonic'],
  }
  const requestModel = vi.fn(async () => '测试模型生成的联想故事')
  const deps: MnemonicDeps = {
    getStatus: () => status,
    getConfig: () => configured,
    requestModel,
    now: () => 1_000_000,
    storage: memoryStorage(),
    lookupLetter: letters => letters === 'sh'
      ? { imageUrl: '👟', description: '鞋子' }
      : letters === 'o'
        ? { imageUrl: '🍊', description: '橙子' }
        : letters === 'p'
          ? { imageUrl: '🍑', description: '桃子' }
          : undefined,
    lookupNumber: num => ({ '1': '蜡烛', '34': '山寺' } as Record<string, string>)[num],
    ...overrides,
  }
  return { deps, requestModel: deps.requestModel, status }
}

describe('AI 助记生成', () => {
  beforeEach(() => resetAiMnemonicRuntimeForTests())

  it('总开关关闭时返回 AI_DISABLED，不查规则也不调用模型', async () => {
    const lookupLetter = vi.fn()
    const { deps, requestModel } = makeDeps({
      getStatus: () => ({
        enabled: false,
        customAiReady: true,
        localCapabilities: [],
        generativeCapabilities: [],
      }),
      lookupLetter,
    })
    const result = await generateMnemonic({ text: 'shop', mode: 'local' }, deps)
    expect(result).toMatchObject({ isError: true, code: 'AI_DISABLED' })
    expect(lookupLetter).not.toHaveBeenCalled()
    expect(requestModel).not.toHaveBeenCalled()
  })

  it('本地字母规则免费生成，不触发模型', async () => {
    const { deps, requestModel } = makeDeps()
    const result = await generateMnemonic({ text: 'shop', mode: 'local' }, deps)
    expect(result.isError).toBeUndefined()
    expect(result.structuredContent).toMatchObject({
      source: 'local-rules',
      story: '鞋子 → 橙子 → 桃子',
    })
    expect(result.structuredContent?.links).toHaveLength(3)
    expect(requestModel).not.toHaveBeenCalled()
  })

  it('本地助记优先使用最长字母组合与自定义组合', async () => {
    const lookupLetter = vi.fn((letters: string) => {
      if (letters === 'tch') return { imageUrl: '🍳', description: '厨房' }
      if (letters === 'll') return { imageUrl: '🔔', description: '铃铛' }
      if (letters === 'ch') return { imageUrl: '🪑', description: '椅子' }
      return undefined
    })
    const { deps } = makeDeps({ lookupLetter })
    const kitchen = await generateMnemonic({ text: 'kitchen', mode: 'local' }, deps)
    expect(kitchen.structuredContent?.links?.map(link => link.text)).toEqual(['k', 'i', 'tch', 'e', 'n'])
    expect(kitchen.structuredContent?.story).toContain('厨房')

    const custom = await generateMnemonic({ text: 'hello', mode: 'local' }, makeDeps({
      lookupLetter,
      comboLetters: () => ['ll'],
    }).deps)
    expect(custom.structuredContent?.links?.map(link => link.text)).toEqual(['h', 'e', 'll', 'o'])
    expect(custom.structuredContent?.story).toContain('铃铛')
  })

  it('本地数字规则使用用户或推荐桩并生成故事', async () => {
    const { deps, requestModel } = makeDeps()
    const result = await generateMnemonic({ text: '134', mode: 'local' }, deps)
    expect(result.structuredContent).toMatchObject({
      source: 'local-rules',
      story: '蜡烛 → 山寺',
    })
    expect(requestModel).not.toHaveBeenCalled()
  })

  it('本地规则不支持任意文本时提示选择自配模型', async () => {
    const { deps, requestModel } = makeDeps()
    const result = await generateMnemonic({ text: '需要个性的中文长句', mode: 'local' }, deps)
    expect(result).toMatchObject({ isError: true, code: 'INVALID_PARAMS' })
    expect(result.content[0].text).toContain('自配 AI')
    expect(requestModel).not.toHaveBeenCalled()
  })

  it('生成式模式未自配 AI 时返回 CUSTOM_AI_REQUIRED 且零请求', async () => {
    const { deps, requestModel } = makeDeps({
      getStatus: () => ({
        enabled: true,
        customAiReady: false,
        localCapabilities: [],
        generativeCapabilities: [],
      }),
      getConfig: () => null,
    })
    const result = await generateMnemonic({ text: '任意文本', mode: 'custom' }, deps)
    expect(result).toMatchObject({ isError: true, code: 'CUSTOM_AI_REQUIRED' })
    expect(requestModel).not.toHaveBeenCalled()
  })

  it('自配模型成功后缓存，重复内容不再请求', async () => {
    const { deps, requestModel } = makeDeps()
    const first = await generateMnemonic({ text: '任意文本', mode: 'custom' }, deps)
    const second = await generateMnemonic({ text: '  任意文本  ', mode: 'custom' }, deps)
    expect(first.structuredContent).toMatchObject({
      source: 'custom-ai',
      story: '测试模型生成的联想故事',
      provider: 'deepseek',
      cached: false,
    })
    expect(second.structuredContent).toMatchObject({ cached: true })
    expect(requestModel).toHaveBeenCalledTimes(1)
  })

  it('缓存过期或清除自配后重新判定并可再次请求', async () => {
    let now = 1_000_000
    const { deps, requestModel } = makeDeps({ now: () => now })
    await generateMnemonic({ text: '过期测试', mode: 'custom' }, deps)
    now += AI_MNEMONIC_CACHE_TTL_MS + 1
    const again = await generateMnemonic({ text: '过期测试', mode: 'custom' }, deps)
    expect(again.structuredContent?.cached).toBe(false)
    expect(requestModel).toHaveBeenCalledTimes(2)
  })

  it('429 返回含 provider/model 的可见错误且不泄露密钥，不重试、不写失败缓存', async () => {
    const requestModel = vi.fn()
      .mockRejectedValueOnce(Object.assign(new Error('rate'), { status: 429 }))
      .mockResolvedValueOnce('重试后的故事')
    const { deps } = makeDeps({ requestModel })
    const failed = await generateMnemonic({ text: '限流测试', mode: 'custom' }, deps)
    expect(failed).toMatchObject({ isError: true, code: 'AI_REQUEST_FAILED' })
    expect(failed.content[0].text).toContain('稍后')
    expect(failed.content[0].text).toContain('deepseek')
    expect(failed.content[0].text).toContain('deepseek-v4-flash')
    expect(failed.content[0].text).not.toContain('sk-user-test')
    expect(requestModel).toHaveBeenCalledTimes(1)
    const success = await generateMnemonic({ text: '限流测试', mode: 'custom' }, deps)
    expect(success.isError).toBeUndefined()
    expect(success.structuredContent?.cached).toBe(false)
    expect(requestModel).toHaveBeenCalledTimes(2)
  })

  it('空响应返回 INVALID_AI_RESPONSE', async () => {
    const { deps } = makeDeps({ requestModel: vi.fn(async () => '   ') })
    const result = await generateMnemonic({ text: '空响应', mode: 'custom' }, deps)
    expect(result).toMatchObject({ isError: true, code: 'INVALID_AI_RESPONSE' })
    expect(result.content[0].text).toContain('deepseek')
  })

  it('通用失败文案包含 provider/model 且不泄露密钥', async () => {
    const { deps } = makeDeps({
      requestModel: vi.fn(async () => { throw new Error('boom sk-user-test') }),
    })
    const result = await generateMnemonic({ text: '失败文案测试', mode: 'custom' }, deps)
    expect(result).toMatchObject({ isError: true, code: 'AI_REQUEST_FAILED' })
    expect(result.content[0].text).toContain('deepseek')
    expect(result.content[0].text).toContain('deepseek-v4-flash')
    expect(result.content[0].text).not.toContain('sk-user-test')
  })

  it('同内容并发生成共享同一个在途请求', async () => {
    let release!: (value: string) => void
    const requestModel = vi.fn(() => new Promise<string>(resolve => { release = resolve }))
    const { deps } = makeDeps({ requestModel })
    const a = generateMnemonic({ text: '并发相同', mode: 'custom' }, deps)
    const b = generateMnemonic({ text: '并发相同', mode: 'custom' }, deps)
    await Promise.resolve()
    release('共享故事')
    const [ra, rb] = await Promise.all([a, b])
    expect(ra.structuredContent?.story).toBe('共享故事')
    expect(rb.structuredContent?.story).toBe('共享故事')
    expect(requestModel).toHaveBeenCalledTimes(1)
  })

  it('已有不同内容在途时返回 AI_LOCAL_GUARD', async () => {
    let release!: (value: string) => void
    const requestModel = vi.fn(() => new Promise<string>(resolve => { release = resolve }))
    const { deps } = makeDeps({ requestModel })
    const first = generateMnemonic({ text: '任务一', mode: 'custom' }, deps)
    await Promise.resolve()
    const second = await generateMnemonic({ text: '任务二', mode: 'custom' }, deps)
    expect(second).toMatchObject({ isError: true, code: 'AI_LOCAL_GUARD' })
    release('完成')
    await first
    expect(requestModel).toHaveBeenCalledTimes(1)
  })

  it('滑动窗口阻止脚本循环调用，时间推进后恢复', async () => {
    let now = 5_000_000
    const { deps, requestModel } = makeDeps({
      now: () => now,
      requestModel: vi.fn(async (_config, prompt) => '故事:' + prompt.slice(-10)),
    })
    for (let i = 0; i < 5; i++) {
      const result = await generateMnemonic({ text: `窗口文本${i}`, mode: 'custom' }, deps)
      expect(result.isError).toBeUndefined()
    }
    const blocked = await generateMnemonic({ text: '窗口文本5', mode: 'custom' }, deps)
    expect(blocked).toMatchObject({ isError: true, code: 'AI_LOCAL_GUARD' })
    expect(requestModel).toHaveBeenCalledTimes(5)
    now += 61_000
    const allowed = await generateMnemonic({ text: '窗口文本5', mode: 'custom' }, deps)
    expect(allowed.isError).toBeUndefined()
    expect(requestModel).toHaveBeenCalledTimes(6)
  })

  it('utoolsai 空模型不传 model，指定模型时传入 utools.ai', async () => {
    const ai = vi.fn(async () => ({ content: '宿主助记' }))
    ;(window as any).utools = { ai }
    try {
      const first = await requestModelDefault({
        provider: 'utoolsai',
        apiKey: '',
        model: '',
        endpoint: 'utools.ai',
        useUtoolsAi: true,
      }, '为 shop 生成助记')
      expect(first).toBe('宿主助记')
      expect('model' in ai.mock.calls[0][0]).toBe(false)

      await requestModelDefault({
        provider: 'utoolsai',
        apiKey: '',
        model: 'utools-chosen',
        endpoint: 'utools.ai',
        useUtoolsAi: true,
      }, '为 shop 生成助记')
      expect(ai.mock.calls[1][0].model).toBe('utools-chosen')
      expect(ai.mock.calls[0][0].messages.map((message: any) => message.role)).toEqual(['system', 'user'])
    } finally {
      delete (window as any).utools
    }
  })

  it('自配模型失败时错误含 provider/model 且不泄露密钥，不回退 uTools AI', async () => {
    const ai = vi.fn(async () => ({ content: '不应调用' }))
    ;(window as any).utools = { ai }
    const fetchMock = vi.fn(async () => new Response('{}', { status: 500 }))
    vi.stubGlobal('fetch', fetchMock)
    try {
      let caught: any
      try {
        await requestModelDefault({
          provider: 'deepseek',
          apiKey: 'sk-user-test',
          model: 'deepseek-v4-flash',
          endpoint: 'https://api.deepseek.com/v1/chat/completions',
        }, '为 shop 生成助记')
      } catch (error) {
        caught = error
      }
      expect(caught).toBeInstanceOf(Error)
      expect(caught.message).toContain('deepseek')
      expect(caught.message).toContain('deepseek-v4-flash')
      expect(caught.message).not.toContain('sk-user-test')
      expect(ai).not.toHaveBeenCalled()
      expect(fetchMock).toHaveBeenCalledTimes(1)
    } finally {
      delete (window as any).utools
      vi.unstubAllGlobals()
    }
  })

  it.each([
    {
      name: 'Anthropic',
      protocol: 'anthropic' as const,
      model: 'claude-sonnet-4-5',
      endpoint: 'https://api.anthropic.com/v1/messages',
      response: { content: [{ type: 'text', text: '想象一家装着鞋子的商店' }] },
      expectUrl: 'https://api.anthropic.com/v1/messages',
      expectHeader: ['x-api-key', 'custom-key'],
      expectBody: (body: any) => body.messages[0].content.includes('shop'),
    },
    {
      name: 'OpenAI Responses',
      protocol: 'openai-responses' as const,
      model: 'gpt-4o-mini',
      endpoint: 'https://api.openai.com/v1/responses',
      response: { output: [{ content: [{ type: 'output_text', text: '想象一家装着鞋子的商店' }] }] },
      expectUrl: 'https://api.openai.com/v1/responses',
      expectHeader: ['Authorization', 'Bearer custom-key'],
      expectBody: (body: any) => JSON.stringify(body.input).includes('shop'),
    },
    {
      name: 'Gemini',
      protocol: 'gemini' as const,
      model: 'gemini-2.5-flash',
      endpoint: 'https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent',
      response: { candidates: [{ content: { parts: [{ text: '想象一家装着鞋子的商店' }] } }] },
      expectUrl: 'https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent',
      expectHeader: ['x-goog-api-key', 'custom-key'],
      expectBody: (body: any) => body.contents[0].parts[0].text.includes('shop'),
    },
  ])('自定义 $name 协议可直接生成助记', async ({
    protocol,
    model,
    endpoint,
    response,
    expectUrl,
    expectHeader,
    expectBody,
  }) => {
    const fetchMock = vi.fn(async () => new Response(JSON.stringify(response), { status: 200 }))
    vi.stubGlobal('fetch', fetchMock)
    try {
      const story = await requestModelDefault({
        provider: 'custom',
        apiKey: 'custom-key',
        model,
        endpoint,
        protocol,
      }, '为 shop 生成助记')
      expect(story).toBe('想象一家装着鞋子的商店')
      const [url, init] = fetchMock.mock.calls[0] as any
      expect(url).toBe(expectUrl)
      expect(init.headers[expectHeader[0]]).toBe(expectHeader[1])
      expect(expectBody(JSON.parse(init.body))).toBe(true)
    } finally {
      vi.unstubAllGlobals()
    }
  })
})
