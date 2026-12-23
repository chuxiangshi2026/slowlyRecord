// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest'
import {
  AIToolFailure,
  createAIMemoryToolHandlers,
  maskSensitiveDigits,
  registerAIMemoryTools,
  type AIMemoryToolDeps,
} from './ai-memory-tools'
import type { AiAccessStatus } from './ai-access'

const enabledStatus: AiAccessStatus = {
  enabled: true,
  customAiReady: true,
  provider: 'deepseek',
  localCapabilities: ['search_memory_content', 'create_palace_from_knowledge', 'mount_article_to_palace', 'build_memory_mnemonic'],
  generativeCapabilities: ['personalized_mnemonic'],
}

function makeDeps(overrides: Partial<AIMemoryToolDeps> = {}) {
  const deps: AIMemoryToolDeps = {
    getAccessStatus: () => enabledStatus,
    listContent: vi.fn(async () => [
      { type: 'article', id: 'a1', title: '静夜思', summary: '床前明月光', matchText: '床前明月光', pagePath: '/text-memory' },
      { type: 'word', id: 'w1', title: 'shop', summary: '商店', matchText: 'shop 商店', pagePath: '/word' },
      { type: 'palace', id: 'p1', title: '物理定律宫殿', summary: '15 桩', pagePath: '/memory-palace/p1' },
      {
        type: 'number',
        id: 'n1',
        title: '银行卡 6222021234567890',
        summary: '银行卡 6222021234567890',
        matchText: '银行卡 6222021234567890',
        pagePath: '/number-memory/entries',
      },
    ]),
    findPalaceByPack: vi.fn(async () => null),
    createPalaceFromPack: vi.fn(async () => ({
      palaceId: 'p-new',
      name: '物理定律与原理',
      lociCount: 15,
      pagePath: '/memory-palace/p-new',
    })),
    mountArticle: vi.fn(async () => ({
      mounted: 2,
      totalChunks: 3,
      skipped: 1,
      pagePath: '/memory-palace/p1',
    })),
    generateMnemonic: vi.fn(async () => ({
      content: [{ type: 'text' as const, text: '鞋子 → 橙子 → 桃子' }],
      structuredContent: { source: 'local-rules', story: '鞋子 → 橙子 → 桃子' },
    })),
    ...overrides,
  }
  return deps
}

describe('AI 记忆工具 handlers', () => {
  it('总开关关闭时所有工具返回 AI_DISABLED，数据与生成器均不执行', async () => {
    const deps = makeDeps({
      getAccessStatus: () => ({ ...enabledStatus, enabled: false }),
    })
    const handlers = createAIMemoryToolHandlers(deps)
    const calls = [
      handlers.search_memory_content({ query: '静夜思' }),
      handlers.create_palace_from_knowledge({ packId: 'physics-laws' }),
      handlers.mount_article_to_palace({ palaceId: 'p1', articleId: 'a1' }),
      handlers.build_memory_mnemonic({ text: 'shop', mode: 'local' }),
      handlers.get_ai_access_status({}),
    ]
    for (const result of await Promise.all(calls)) {
      expect(result).toMatchObject({ isError: true, code: 'AI_DISABLED' })
    }
    expect(deps.listContent).not.toHaveBeenCalled()
    expect(deps.createPalaceFromPack).not.toHaveBeenCalled()
    expect(deps.mountArticle).not.toHaveBeenCalled()
    expect(deps.generateMnemonic).not.toHaveBeenCalled()
  })

  it('检索限制范围、类型并稳定排序，数字条目完整脱敏', async () => {
    const deps = makeDeps({
      listContent: vi.fn(async () => Array.from({ length: 12 }, (_, i) => ({
        type: 'word' as const,
        id: `w${i}`,
        title: `match-${i}`,
        summary: '摘要',
        pagePath: '/word',
      })).concat([{
        type: 'number' as const,
        id: 'n1',
        title: '银行卡 6222021234567890',
        summary: '6222021234567890',
        matchText: '6222021234567890',
        pagePath: '/number-memory/entries',
      }] as any)),
    })
    const handlers = createAIMemoryToolHandlers(deps)
    const limited = await handlers.search_memory_content({ query: 'match', limit: 50 })
    expect(limited.isError).toBeUndefined()
    expect(limited.structuredContent?.total).toBe(10)
    expect(limited.structuredContent?.items).toHaveLength(10)

    const secret = await handlers.search_memory_content({ query: '6222021234567890', type: 'number' })
    const serialized = JSON.stringify(secret)
    expect(secret.structuredContent?.items[0].id).toBe('n1')
    expect(serialized).not.toContain('6222021234567890')
    expect(serialized).toContain('****90')

    const invalid = await handlers.search_memory_content({ query: '   ' })
    expect(invalid).toMatchObject({ isError: true, code: 'INVALID_PARAMS' })
  })

  it('脱敏函数覆盖短号码、长号码和混合文本', () => {
    expect(maskSensitiveDigits('123456')).toBe('****56')
    expect(maskSensitiveDigits('尾号 6222021234567890 请查收')).toBe('尾号 ****90 请查收')
    expect(maskSensitiveDigits('abc123')).toBe('abc***23')
  })

  it('知识包建宫殿默认复用同来源，显式 false 才新建', async () => {
    const existing = {
      palaceId: 'p-old',
      name: '已有宫殿',
      lociCount: 15,
      pagePath: '/memory-palace/p-old',
    }
    const deps = makeDeps({ findPalaceByPack: vi.fn(async () => existing) })
    const handlers = createAIMemoryToolHandlers(deps)
    const reused = await handlers.create_palace_from_knowledge({ packId: 'physics-laws' })
    expect(reused.structuredContent).toMatchObject({ execution: 'completed', reused: true, palaceId: 'p-old' })
    expect(deps.createPalaceFromPack).not.toHaveBeenCalled()

    const created = await handlers.create_palace_from_knowledge({ packId: 'physics-laws', reuseExisting: false })
    expect(created.structuredContent).toMatchObject({ execution: 'completed', reused: false, palaceId: 'p-new' })
    expect(deps.createPalaceFromPack).toHaveBeenCalledWith('physics-laws')
  })

  it('知识包不存在或写入失败返回稳定错误，不伪造 palaceId', async () => {
    const deps = makeDeps({
      createPalaceFromPack: vi.fn(async () => { throw new AIToolFailure('NOT_FOUND', '知识包不存在') }),
    })
    const handlers = createAIMemoryToolHandlers(deps)
    const missing = await handlers.create_palace_from_knowledge({ packId: 'gone' })
    expect(missing).toMatchObject({ isError: true, code: 'NOT_FOUND' })
    expect(JSON.stringify(missing)).not.toContain('palaceId')

    deps.createPalaceFromPack = vi.fn(async () => { throw new Error('quota exceeded at secret path') })
    const failed = await handlers.create_palace_from_knowledge({ packId: 'x' })
    expect(failed).toMatchObject({ isError: true, code: 'STORAGE_WRITE_FAILED' })
    expect(JSON.stringify(failed)).not.toContain('secret path')
  })

  it('文章挂载返回真实数量、跳过数和路径', async () => {
    const deps = makeDeps()
    const handlers = createAIMemoryToolHandlers(deps)
    const result = await handlers.mount_article_to_palace({
      palaceId: 'p1',
      articleId: 'a1',
      mode: 'paragraph',
    })
    expect(deps.mountArticle).toHaveBeenCalledWith({ palaceId: 'p1', articleId: 'a1', mode: 'paragraph' })
    expect(result.structuredContent).toEqual({
      execution: 'completed',
      palaceId: 'p1',
      articleId: 'a1',
      mounted: 2,
      totalChunks: 3,
      skipped: 1,
      pagePath: '/memory-palace/p1',
    })
  })

  it('只给 palaceName 时按名称挂载并支持自动新建宫殿', async () => {
    const mountArticle = vi.fn(async () => ({
      mounted: 3,
      totalChunks: 3,
      skipped: 0,
      pagePath: '/memory-palace/p-new',
      palaceId: 'p-new',
      palaceName: '诗词宫殿',
      palaceCreated: true,
    }))
    const deps = makeDeps({ mountArticle })
    const handlers = createAIMemoryToolHandlers(deps)
    const result = await handlers.mount_article_to_palace({
      palaceName: '我的诗词宫殿',
      articleId: 'a1',
      mode: 'sentence',
    })
    expect(mountArticle).toHaveBeenCalledWith({
      articleId: 'a1',
      mode: 'sentence',
      palaceName: '我的诗词宫殿',
      createIfMissing: true,
    })
    expect(result.isError).toBeUndefined()
    expect(result.structuredContent).toMatchObject({
      execution: 'completed',
      palaceId: 'p-new',
      palaceName: '诗词宫殿',
      palaceCreated: true,
      articleId: 'a1',
      mounted: 3,
      totalChunks: 3,
    })
    expect(result.content[0].text).toContain('已新建宫殿「诗词宫殿」')

    await handlers.mount_article_to_palace({
      palaceName: '诗词宫殿',
      articleId: 'a1',
      createIfMissing: false,
    })
    expect(mountArticle).toHaveBeenLastCalledWith({
      articleId: 'a1',
      mode: 'sentence',
      palaceName: '诗词宫殿',
      createIfMissing: false,
    })
  })

  it('挂载缺少 articleId 或既没 palaceId 也没 palaceName 时返回 INVALID_PARAMS', async () => {
    const deps = makeDeps()
    const handlers = createAIMemoryToolHandlers(deps)
    expect(await handlers.mount_article_to_palace({ palaceId: 'p1' })).toMatchObject({ isError: true, code: 'INVALID_PARAMS' })
    expect(await handlers.mount_article_to_palace({ articleId: 'a1' })).toMatchObject({ isError: true, code: 'INVALID_PARAMS' })
    expect(await handlers.mount_article_to_palace({ palaceName: '   ', articleId: 'a1' })).toMatchObject({ isError: true, code: 'INVALID_PARAMS' })
    expect(deps.mountArticle).not.toHaveBeenCalled()
  })

  it('挂载领域错误透传稳定 code，参数缺失返回 INVALID_PARAMS', async () => {
    const deps = makeDeps({
      mountArticle: vi.fn(async () => { throw new AIToolFailure('NO_FREE_LOCUS', '无空桩') }),
    })
    const handlers = createAIMemoryToolHandlers(deps)
    const noLocus = await handlers.mount_article_to_palace({ palaceId: 'p1', articleId: 'a1' })
    expect(noLocus).toMatchObject({ isError: true, code: 'NO_FREE_LOCUS' })
    const invalid = await handlers.mount_article_to_palace({ palaceId: '', articleId: 'a1' })
    expect(invalid).toMatchObject({ isError: true, code: 'INVALID_PARAMS' })
    expect(deps.mountArticle).toHaveBeenCalledTimes(1)
  })

  it('助记委托独立服务并保持统一返回', async () => {
    const deps = makeDeps()
    const handlers = createAIMemoryToolHandlers(deps)
    const result = await handlers.build_memory_mnemonic({ text: 'shop', mode: 'local' })
    expect(deps.generateMnemonic).toHaveBeenCalledWith({ text: 'shop', mode: 'local', provider: undefined })
    expect(result.structuredContent).toEqual({ source: 'local-rules', story: '鞋子 → 橙子 → 桃子' })
  })

  it('状态工具只返回能力和 provider，不含密钥地址', async () => {
    const deps = makeDeps()
    const handlers = createAIMemoryToolHandlers(deps)
    const result = await handlers.get_ai_access_status({})
    expect(result.structuredContent).toMatchObject({
      enabled: true,
      customAiReady: true,
      provider: 'deepseek',
    })
    expect(JSON.stringify(result)).not.toContain('sk-')
    expect(JSON.stringify(result)).not.toContain('http')
  })
})

describe('uTools registerTool 注册器', () => {
  it('注册全部五个工具，重复调用同一 API 不重复注册', () => {
    const registerTool = vi.fn()
    const utoolsApi = { registerTool }
    const handlers = createAIMemoryToolHandlers(makeDeps())
    registerAIMemoryTools(utoolsApi, handlers)
    registerAIMemoryTools(utoolsApi, handlers)
    expect(registerTool).toHaveBeenCalledTimes(5)
    expect(registerTool.mock.calls.map(call => call[0])).toEqual([
      'search_memory_content',
      'create_palace_from_knowledge',
      'mount_article_to_palace',
      'build_memory_mnemonic',
      'get_ai_access_status',
    ])
  })

  it('非 uTools 环境或缺少 registerTool 时静默跳过', () => {
    expect(() => registerAIMemoryTools(undefined, createAIMemoryToolHandlers(makeDeps()))).not.toThrow()
    expect(() => registerAIMemoryTools({}, createAIMemoryToolHandlers(makeDeps()))).not.toThrow()
  })
})
