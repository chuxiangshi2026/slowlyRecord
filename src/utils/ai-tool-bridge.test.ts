// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { registerLazyAIMemoryTools } from './ai-tool-bridge'
import { AI_ASSISTANT_STORAGE_KEY } from './ai-assistant-flag'

const mocks = vi.hoisted(() => ({
  createDeps: vi.fn(() => ({ kind: 'deps' })),
  createHandlers: vi.fn(() => ({
    search_memory_content: vi.fn(async () => ({
      content: [{ type: 'text' as const, text: 'loaded' }],
      structuredContent: { loaded: true },
    })),
    create_palace_from_knowledge: vi.fn(),
    mount_article_to_palace: vi.fn(),
    build_memory_mnemonic: vi.fn(),
    get_ai_access_status: vi.fn(),
  })),
}))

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

describe('AI 工具延迟注册桥接', () => {
  beforeEach(() => {
    localStorage.clear()
    mocks.createDeps.mockClear()
    mocks.createHandlers.mockClear()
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
    }
    expect(mocks.createHandlers).not.toHaveBeenCalled()
    expect(mocks.createDeps).not.toHaveBeenCalled()
  })

  it('开启后首次调用按需加载并复用 handlers', async () => {
    const { api, registered } = fakeUtools()
    registerLazyAIMemoryTools(api)

    localStorage.setItem(AI_ASSISTANT_STORAGE_KEY, '1')
    const first = await registered.search_memory_content({ query: 'shop' })
    expect(first.structuredContent).toEqual({ loaded: true })
    expect(mocks.createHandlers).toHaveBeenCalledTimes(1)
    expect(mocks.createDeps).toHaveBeenCalledTimes(1)

    await registered.search_memory_content({ query: 'book' })
    expect(mocks.createHandlers).toHaveBeenCalledTimes(1)
    expect(mocks.createDeps).toHaveBeenCalledTimes(1)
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
