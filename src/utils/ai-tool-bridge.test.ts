// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { registerLazyAIMemoryTools, sanitizeAiToolErrorText } from './ai-tool-bridge'
import { AI_ASSISTANT_STORAGE_KEY } from './ai-assistant-flag'

const mocks = vi.hoisted(() => {
  const handlers = {
    search_memory_content: vi.fn(),
    create_palace_from_knowledge: vi.fn(),
    mount_article_to_palace: vi.fn(),
    build_memory_mnemonic: vi.fn(),
    get_ai_access_status: vi.fn(),
  }
  return {
    createDeps: vi.fn(() => ({ kind: 'deps' })),
    createHandlers: vi.fn(() => handlers),
    handlers,
  }
})

vi.mock('./ai-memory-tools', () => ({
  createDesktopAIMemoryToolDeps: mocks.createDeps,
  createAIMemoryToolHandlers: mocks.createHandlers,
}))

function fakeUtools() {
  const registered: Record<string, (params?: any) => Promise<any>> = {}
  const api = {
    registerTool: vi.fn((name: string, handler: (params?: any) => Promise<any>) => {
      registered[name] = handler
    }),
  }
  return { api, registered }
}

function enableAI() {
  localStorage.setItem(AI_ASSISTANT_STORAGE_KEY, '1')
}

describe('AI 工具延迟注册桥接', () => {
  beforeEach(() => {
    localStorage.clear()
    mocks.createDeps.mockClear()
    mocks.createHandlers.mockClear()
    for (const handler of Object.values(mocks.handlers)) handler.mockReset()
    mocks.handlers.search_memory_content.mockResolvedValue({
      content: [{ type: 'text', text: 'loaded' }],
      structuredContent: { loaded: true },
    })
    for (const name of [
      'create_palace_from_knowledge',
      'mount_article_to_palace',
      'build_memory_mnemonic',
      'get_ai_access_status',
    ]) {
      ;(mocks.handlers as Record<string, any>)[name].mockResolvedValue({
        content: [{ type: 'text', text: 'ok' }],
      })
    }
  })

  it('总开关关闭时直接返回 AI_DISABLED，不加载记忆工具依赖', async () => {
    const { api, registered } = fakeUtools()
    registerLazyAIMemoryTools(api)
    expect(Object.keys(registered).sort()).toEqual([
      'build_memory_mnemonic',
      'create_palace_from_knowledge',
      'get_ai_access_status',
      'mount_article_to_palace',
      'search_memory_content',
    ])
    for (const name of Object.keys(registered)) {
      const result = await registered[name]({ query: 'x', packId: 'p', palaceId: 'p', articleId: 'a', text: 't' })
      expect(result.code).toBe('AI_DISABLED')
      expect(result.isError).toBe(true)
      expect(result.content[0].text).toContain('[AI_DISABLED]')
    }
    expect(mocks.createHandlers).not.toHaveBeenCalled()
    expect(mocks.createDeps).not.toHaveBeenCalled()
  })

  it('开启后首次调用按需加载并复用 handlers', async () => {
    const { api, registered } = fakeUtools()
    registerLazyAIMemoryTools(api)

    enableAI()
    const first = await registered.search_memory_content({ query: 'shop' })
    expect(first.structuredContent).toEqual({ loaded: true })
    expect(mocks.createHandlers).toHaveBeenCalledTimes(1)
    expect(mocks.createDeps).toHaveBeenCalledTimes(1)

    await registered.search_memory_content({ query: 'book' })
    expect(mocks.createHandlers).toHaveBeenCalledTimes(1)
    expect(mocks.createDeps).toHaveBeenCalledTimes(1)
  })

  it('已知结构化错误脱敏并截断到 160 字符，文本携带稳定 code', async () => {
    const { api, registered } = fakeUtools()
    registerLazyAIMemoryTools(api)
    enableAI()
    mocks.handlers.search_memory_content.mockResolvedValue({
      content: [{
        type: 'text',
        text: `坏参数 sk-super-secret-token 与 Bearer abc.def?token=xyz123\n    at foo (/tmp/stack.ts:1:2)\n${'敏感内容'.repeat(80)}`,
      }],
      isError: true,
      code: 'INVALID_PARAMS',
    })

    const result = await registered.search_memory_content({ query: 'x' })
    expect(result.isError).toBe(true)
    expect(result.code).toBe('INVALID_PARAMS')
    const text = result.content[0].text
    expect(text.startsWith('[INVALID_PARAMS] ')).toBe(true)
    expect(text.length).toBeLessThanOrEqual(160)
    expect(text).toContain('坏参数')
    expect(text).not.toContain('sk-super-secret')
    expect(text).not.toContain('Bearer abc.def')
    expect(text).not.toContain('token=xyz123')
    expect(text).not.toContain('\n')
    expect(text).not.toContain('at foo')
  })

  it('未知异常返回通用提示与 fallback code，不带密钥或堆栈，并写本机日志', async () => {
    const { api, registered } = fakeUtools()
    registerLazyAIMemoryTools(api)
    enableAI()
    const spy = vi.spyOn(console, 'error').mockImplementation(() => {})
    const sensitive = `sk-leak-1234567890 ${'很敏感的用户原文'.repeat(40)}`
    mocks.handlers.mount_article_to_palace.mockRejectedValue(new Error(sensitive))

    const writeResult = await registered.mount_article_to_palace({ palaceId: 'p1', articleId: 'a1' })
    expect(writeResult.isError).toBe(true)
    expect(writeResult.code).toBe('STORAGE_WRITE_FAILED')
    expect(writeResult.content[0].text).toContain('[STORAGE_WRITE_FAILED]')
    expect(writeResult.content[0].text).not.toContain('sk-leak')
    expect(writeResult.content[0].text).not.toContain('敏感的用户原文')
    expect(writeResult.content[0].text.length).toBeLessThanOrEqual(160)

    const logged = spy.mock.calls.find(call => String(call[0]).includes('mount_article_to_palace'))
    expect(logged).toBeTruthy()
    expect((logged![1] as Error).message).toContain('sk-leak')

    mocks.handlers.search_memory_content.mockRejectedValue(new Error('read boom'))
    const readResult = await registered.search_memory_content({ query: 'x' })
    expect(readResult.code).toBe('AI_REQUEST_FAILED')
    expect(readResult.content[0].text).toContain('[AI_REQUEST_FAILED]')
    expect(readResult.content[0].text).not.toContain('read boom')
    spy.mockRestore()
  })

  it('已知 AIToolFailure 异常保留 code，文本脱敏并截断', async () => {
    const { api, registered } = fakeUtools()
    registerLazyAIMemoryTools(api)
    enableAI()
    const failure = Object.assign(
      new Error(`未找到知识包 sk-abc12345XYZ\n    at resolve (/tmp/a.ts:1:1)\n${'长文本'.repeat(100)}`),
      { name: 'AIToolFailure', code: 'NOT_FOUND' },
    )
    mocks.handlers.create_palace_from_knowledge.mockRejectedValue(failure)

    const result = await registered.create_palace_from_knowledge({ packId: 'gone' })
    expect(result.isError).toBe(true)
    expect(result.code).toBe('NOT_FOUND')
    expect(result.content[0].text.startsWith('[NOT_FOUND] ')).toBe(true)
    expect(result.content[0].text.length).toBeLessThanOrEqual(160)
    expect(result.content[0].text).not.toContain('sk-abc12345XYZ')
    expect(result.content[0].text).not.toContain('at resolve')
  })

  it('未知错误 code 的结构化错误归为 fallback 通用提示', async () => {
    const { api, registered } = fakeUtools()
    registerLazyAIMemoryTools(api)
    enableAI()
    mocks.handlers.search_memory_content.mockResolvedValue({
      content: [{ type: 'text', text: '敏感原文 sk-x123456789' }],
      isError: true,
      code: 'UNEXPECTED_CODE',
    })
    const result = await registered.search_memory_content({ query: 'x' })
    expect(result.code).toBe('AI_REQUEST_FAILED')
    expect(result.content[0].text).toContain('[AI_REQUEST_FAILED]')
    expect(result.content[0].text).not.toContain('敏感原文')
    expect(result.content[0].text).not.toContain('sk-x123456789')
  })

  it('脱敏函数掩码密钥样式串并截断', () => {
    const text = sanitizeAiToolErrorText('api_key=abcdef123456 Bearer abc.def token: xyz987\n at stack')
    expect(text).not.toContain('abcdef123456')
    expect(text).not.toContain('abc.def')
    expect(text).not.toContain('xyz987')
    expect(text).not.toContain('at stack')
    expect(sanitizeAiToolErrorText('长'.repeat(500), 20)).toHaveLength(20)
  })

  it('非 uTools 环境、缺少 registerTool 或重复注册时静默跳过', () => {
    expect(() => registerLazyAIMemoryTools(undefined)).not.toThrow()
    expect(() => registerLazyAIMemoryTools({})).not.toThrow()

    const { api } = fakeUtools()
    registerLazyAIMemoryTools(api)
    registerLazyAIMemoryTools(api)
    expect(api.registerTool).toHaveBeenCalledTimes(5)
  })
})
