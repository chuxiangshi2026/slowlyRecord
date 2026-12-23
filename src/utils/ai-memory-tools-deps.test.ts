// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest'

const state = vi.hoisted(() => ({
  palaces: [] as any[],
  pegs: [] as any[],
  articles: [] as any[],
  createPalace: vi.fn(),
  mountArticle: vi.fn(),
}))

vi.mock('@/adapters/db', () => ({ getDbAdapterAsync: vi.fn(async () => ({})) }))
vi.mock('@/utils/knowledge-pack-service', () => ({
  listKnowledgePacks: () => [],
  fetchKnowledgePack: vi.fn(),
}))
vi.mock('@/stores/memoryPalace', () => ({
  useMemoryPalaceStore: () => ({
    get palaces() { return state.palaces },
    pegs: state.pegs,
    async loadPalaces() {},
    async loadPegs() { state.pegs = [] },
    createPalace: state.createPalace,
    mountArticle: state.mountArticle,
  }),
}))
vi.mock('@/stores/textMemory', () => ({
  useTextMemoryStore: () => ({
    get articles() { return state.articles },
    async loadArticles() {},
  }),
}))
vi.mock('@/stores/words', () => ({ useWordsStore: () => ({ words: [] }) }))
vi.mock('@/stores/numberMemory', () => ({
  useNumberMemoryStore: () => ({ entries: [], async loadEntries() {} }),
}))

import { createAIMemoryToolHandlers, createDesktopAIMemoryToolDeps } from './ai-memory-tools'
import type { AiAccessStatus } from './ai-access'

const enabledStatus: AiAccessStatus = {
  enabled: true,
  customAiReady: true,
  provider: 'deepseek',
  localCapabilities: ['mount_article_to_palace'],
  generativeCapabilities: [],
}

function setup() {
  const deps = createDesktopAIMemoryToolDeps()
  deps.getAccessStatus = () => enabledStatus
  return createAIMemoryToolHandlers(deps)
}

describe('桌面 AI 工具挂载文章（按名查找/自动新建宫殿）', () => {
  beforeEach(() => {
    state.palaces = []
    state.pegs = []
    state.articles = [{
      _id: 'a1',
      title: '蜀道难',
      content: '噫吁嚱，危乎高哉！\n蜀道之难，难于上青天！',
    }]
    state.createPalace.mockReset()
    state.mountArticle.mockReset()
    state.mountArticle.mockImplementation(async (palace: any) => ({
      result: { ok: true },
      mounted: palace.loci.length,
      totalChunks: palace.loci.length,
    }))
    state.createPalace.mockImplementation(async (name: string, loci: any[]) => {
      const palace = { _id: 'p-created', name, loci, ctime: 1, utime: 1 }
      state.palaces.push(palace)
      return { result: { ok: true }, palace }
    })
  })

  it('用户指定不存在的宫殿名时按句数自动新建宫殿并挂载，不反问用户', async () => {
    const handlers = setup()
    const result = await handlers.mount_article_to_palace({
      palaceName: '我的诗词宫殿',
      articleId: 'a1',
      mode: 'sentence',
    })

    expect(result.isError).toBeUndefined()
    expect(state.createPalace).toHaveBeenCalledTimes(1)
    const [name, loci] = state.createPalace.mock.calls[0]
    expect(name).toBe('我的诗词宫殿')
    expect(loci).toHaveLength(2)
    expect(loci.map((l: any) => l.name)).toEqual(['第 1 句', '第 2 句'])
    expect(loci[0].description).toContain('噫吁嚱')
    expect(state.mountArticle).toHaveBeenCalledWith(
      expect.objectContaining({ _id: 'p-created', name: '我的诗词宫殿' }),
      expect.objectContaining({ _id: 'a1' }),
      'sentence',
    )
    expect(result.structuredContent).toMatchObject({
      execution: 'completed',
      palaceId: 'p-created',
      palaceName: '我的诗词宫殿',
      palaceCreated: true,
      articleId: 'a1',
      mounted: 2,
      totalChunks: 2,
      skipped: 0,
      pagePath: '/memory-palace/p-created',
    })
    expect(result.content[0].text).toContain('已新建宫殿「我的诗词宫殿」')
  })

  it('已有同名/包含名称的宫殿时直接复用，不重复新建', async () => {
    state.palaces = [{
      _id: 'p-existing',
      name: '诗词宫殿',
      loci: [{ order: 1, name: '一' }, { order: 2, name: '二' }, { order: 3, name: '三' }],
      ctime: 1,
      utime: 1,
    }]
    const handlers = setup()
    const result = await handlers.mount_article_to_palace({
      palaceName: '我的诗词宫殿',
      articleId: 'a1',
      mode: 'sentence',
    })

    expect(state.createPalace).not.toHaveBeenCalled()
    expect(result.structuredContent).toMatchObject({
      palaceId: 'p-existing',
      palaceName: '诗词宫殿',
      execution: 'completed',
    })
    expect(result.structuredContent?.palaceCreated).toBeUndefined()
    expect(state.mountArticle).toHaveBeenCalledWith(
      expect.objectContaining({ _id: 'p-existing' }),
      expect.objectContaining({ _id: 'a1' }),
      'sentence',
    )
  })

  it('createIfMissing=false 时找不到宫殿返回 NOT_FOUND 且不新建', async () => {
    const handlers = setup()
    const result = await handlers.mount_article_to_palace({
      palaceName: '诗词宫殿',
      articleId: 'a1',
      createIfMissing: false,
    })
    expect(result).toMatchObject({ isError: true, code: 'NOT_FOUND' })
    expect(state.createPalace).not.toHaveBeenCalled()
    expect(state.mountArticle).not.toHaveBeenCalled()
  })

  it('文章不存在时返回 NOT_FOUND，不创建宫殿', async () => {
    const handlers = setup()
    const result = await handlers.mount_article_to_palace({
      palaceName: '诗词宫殿',
      articleId: 'missing',
    })
    expect(result).toMatchObject({ isError: true, code: 'NOT_FOUND' })
    expect(state.createPalace).not.toHaveBeenCalled()
  })
})
