import { describe, expect, it, vi } from 'vitest'
import {
  buildAddWordsAction,
  buildAssistantTools,
  buildLocalMnemonic,
  executeAssistantTool,
  executeConfirmedAction,
  formatAiRequestError,
  prepareAddWords,
  prepareMountArticleAction,
  runCustomChatTurn,
  searchLocalContent,
  type LocalSources,
} from './ai-agent'

const sources: LocalSources = {
  words: [{ id: 'w1', word: 'apple', meaning: '苹果' }],
  articles: [{ _id: 'a1', title: '静夜思', content: '床前明月光。疑是地上霜。' }],
  numbers: [{ _id: 'n1', title: '电话13912345678', numbers: '13912345678' }],
  palaces: [{ _id: 'p1', name: '我的家', loci: new Array(12).fill({}) }],
}

describe('ai-agent 本地免费工具', () => {
  it('本地搜索明确只搜索，数字条目脱敏；不依赖 uni.request', () => {
    const req = vi.fn()
    ;(globalThis as any).uni = { request: req }
    const hits = searchLocalContent('139', sources)
    expect(hits).toHaveLength(1)
    expect(hits[0].title).not.toContain('13912345678')
    expect(JSON.stringify(hits)).not.toContain('13912345678')
    expect(searchLocalContent('apple', sources)[0].title).toBe('apple')
    expect(req).not.toHaveBeenCalled()
    delete (globalThis as any).uni
  })

  it('本地助记与搜索互不误猜，且无需旧 AI 开关', () => {
    const local = buildLocalMnemonic('shop')
    expect(local.ok).toBe(true)
    expect(local.story.length).toBeGreaterThan(1)
    expect(searchLocalContent('shop', sources)).toEqual([])
  })

  it('手动挂载准备不落库，确认后才调用 createPalace 和 mountArticle', async () => {
    const article = { _id: 'a1', title: '测试文', content: '第一句。第二句。' }
    const action = prepareMountArticleAction({ article, newPalaceName: '我的书房', mode: 'sentence' })
    const createPalace = vi.fn(() => ({ _id: 'new-p' }))
    const mountArticle = vi.fn(() => ({ mounted: 2, totalChunks: 2 }))
    const deps = { resolveBankId: () => 'b1', importWords: vi.fn(), getArticle: () => article, createPalace, mountArticle, openPackConfirmed: vi.fn() }
    expect(createPalace).not.toHaveBeenCalled()
    expect(mountArticle).not.toHaveBeenCalled()
    const result = await executeConfirmedAction(action, deps)
    expect(result.ok).toBe(true)
    expect(createPalace).toHaveBeenCalledTimes(1)
    expect(mountArticle).toHaveBeenCalledTimes(1)
  })
})

describe('ai-agent 数据权限与确认卡', () => {
  it('旧开关不相关，只有独立 dataAccess 开启才挂载数据工具并执行数据查询', () => {
    expect(buildAssistantTools(false).some((t) => t.function.name === 'search_memory')).toBe(false)
    expect(buildAssistantTools(true).some((t) => t.function.name === 'search_memory')).toBe(true)
    const today = { total: 3, breakdownText: '单词 3' } as any
    const deps = { dataAccess: false, getSources: () => sources, getTodaySummary: () => today }
    expect(executeAssistantTool('search_memory', { query: 'apple' }, deps).result).toMatchObject({ code: 'DATA_ACCESS_REQUIRED' })
  })

  it('prepare_add_words 只生成确认卡，确认前 0 写库，确认后只执行一次', async () => {
    const importWords = vi.fn(async (words) => ({ importedCount: words.length }))
    const deps = {
      resolveBankId: () => 'bank_1',
      importWords,
      getArticle: () => undefined,
      createPalace: vi.fn(),
      mountArticle: vi.fn(),
      openPackConfirmed: vi.fn(),
    }
    const prepared = prepareAddWords(['Apple', 'pear', 'apple'], ['APPLE'])
    const action = buildAddWordsAction(prepared.words, prepared.skipped)
    if (!action || action.kind !== 'add_words') throw new Error('expected add_words action')
    expect(action.words.map((w) => w.word)).toEqual(['pear'])
    expect(importWords).not.toHaveBeenCalled()

    const req = vi.fn()
      .mockResolvedValueOnce({ content: '', toolCalls: [{ id: 'c1', type: 'function', function: { name: 'prepare_add_words', arguments: '{"words":["pear"]}' } }] })
      .mockResolvedValueOnce({ content: '已为你准备确认卡。', toolCalls: [] })
    const turn = await runCustomChatTurn({
      messages: [{ role: 'user', content: '帮我加 pear' }],
      modelConfig: { provider: 'deepseek', apiKey: 'fake', model: 'm', endpoint: 'https://example.com/v1/chat/completions' },
      tools: buildAssistantTools(true),
      request: () => ({ promise: req() as any, abort: vi.fn() }),
      executeTool: (name, args) => executeAssistantTool(name, args, { dataAccess: true, getSources: () => sources, getTodaySummary: () => ({} as any) }),
    })
    expect(importWords).not.toHaveBeenCalled()
    expect(turn.actions).toHaveLength(1)
    expect(turn.text).toContain('确认卡')
    await executeConfirmedAction(turn.actions[0], deps)
    expect(importWords).toHaveBeenCalledTimes(1)
  })

  it('open_feature 只返回注册表白名单路径，陌生路径无法伪造卡片', () => {
    const ok = executeAssistantTool('open_feature', { featureName: '专注模式' }, { dataAccess: false, getSources: () => sources, getTodaySummary: () => ({} as any) })
    expect(ok.card?.path).toBe('/subPackages/pages-tools/focus/focus')
    const bad = executeAssistantTool('open_page', { pagePath: 'https://evil.example' }, { dataAccess: true, getSources: () => sources, getTodaySummary: () => ({} as any) })
    expect(bad.card).toBeUndefined()
  })
})

describe('ai-agent 工具循环与容错', () => {
  it('最多 4 轮工具往返后追加一次无工具总结', async () => {
    const req = vi.fn().mockResolvedValue({ content: '', toolCalls: [{ id: 't', type: 'function', function: { name: 'build_local_mnemonic', arguments: '{"text":"shop"}' } }] })
    req.mockResolvedValueOnce({ content: '', toolCalls: [{ id: 't1', type: 'function', function: { name: 'build_local_mnemonic', arguments: '{"text":"shop"}' } }] })
      .mockResolvedValueOnce({ content: '', toolCalls: [{ id: 't2', type: 'function', function: { name: 'build_local_mnemonic', arguments: '{"text":"shop"}' } }] })
      .mockResolvedValueOnce({ content: '', toolCalls: [{ id: 't3', type: 'function', function: { name: 'build_local_mnemonic', arguments: '{"text":"shop"}' } }] })
      .mockResolvedValueOnce({ content: '', toolCalls: [{ id: 't4', type: 'function', function: { name: 'build_local_mnemonic', arguments: '{"text":"shop"}' } }] })
      .mockResolvedValueOnce({ content: '最终助记', toolCalls: [] })
    const result = await runCustomChatTurn({
      messages: [{ role: 'user', content: '连续调用' }],
      modelConfig: { provider: 'deepseek', apiKey: 'fake', model: 'm', endpoint: 'https://example.com' },
      tools: buildAssistantTools(false),
      request: () => ({ promise: req(), abort: vi.fn() }),
      executeTool: (name, args) => executeAssistantTool(name, args, { dataAccess: false, getSources: () => sources, getTodaySummary: () => ({} as any) }),
    })
    expect(req).toHaveBeenCalledTimes(5)
    expect(result.text).toBe('最终助记')
  })

  it('模型 400 报不支持 tools 时去 tools 重试一次；域名错误给出明确指引', async () => {
    const req = vi.fn()
      .mockRejectedValueOnce(Object.assign(new Error('tools unsupported'), { status: 400 }))
      .mockResolvedValueOnce({ content: '普通回复', toolCalls: [] })
    const result = await runCustomChatTurn({
      messages: [{ role: 'user', content: '你好' }],
      modelConfig: { provider: 'deepseek', apiKey: 'fake', model: 'm', endpoint: 'https://example.com' },
      tools: buildAssistantTools(false),
      request: (_c, opts) => ({ promise: opts.tools ? req() : req(), abort: vi.fn() }) as any,
      executeTool: vi.fn(),
    })
    expect(result.text).toBe('普通回复')
    expect(formatAiRequestError({ code: 'DOMAIN_ERROR' })).toContain('request 白名单')
  })

  it('单轮 8 个并行 tool_calls 截断到执行上限后再写入 assistant 消息，每个 tool_call_id 都有 tool 响应', async () => {
    const eightCalls = Array.from({ length: 8 }, (_, i) => ({
      id: `call_${i}`, type: 'function' as const,
      function: { name: 'build_local_mnemonic', arguments: '{"text":"shop"}' },
    }))
    const seenMessages: any[] = []
    const req = vi.fn()
      .mockResolvedValueOnce({ content: '', toolCalls: eightCalls })
      .mockImplementationOnce((opts: any) => {
        seenMessages.push(...opts.messages.map((m: any) => ({ ...m })))
        return Promise.resolve({ content: '已整理', toolCalls: [] })
      })
    const executeTool = vi.fn(() => ({ result: { ok: 1 } }))
    const result = await runCustomChatTurn({
      messages: [{ role: 'user', content: '连调八个' }],
      modelConfig: { provider: 'deepseek', apiKey: 'fake', model: 'm', endpoint: 'https://example.com' },
      tools: buildAssistantTools(false),
      request: (_c, opts) => ({ promise: req(opts), abort: vi.fn() }) as any,
      executeTool,
    })
    expect(result.text).toBe('已整理')
    expect(executeTool).toHaveBeenCalledTimes(6)
    const assistantIdx = seenMessages.findIndex((m) => m.role === 'assistant' && m.tool_calls?.length)
    expect(assistantIdx).toBeGreaterThan(-1)
    const assistantToolCalls = seenMessages[assistantIdx].tool_calls
    const toolReplies = seenMessages.slice(assistantIdx + 1).filter((m) => m.role === 'tool')
    expect(toolReplies).toHaveLength(assistantToolCalls.length)
    for (const call of assistantToolCalls) {
      expect(toolReplies.filter((m) => m.tool_call_id === call.id)).toHaveLength(1)
    }
  })
})

describe('ai-agent 搜索类型过滤与 AI 加词一致性', () => {
  const richSources: LocalSources = {
    ...sources,
    words: [
      { id: 'w1', word: 'target', meaning: '目标' },
      { id: 'w2', word: 'target two', meaning: '目标二' },
      { id: 'w3', word: 'target three', meaning: '目标三' },
    ],
    articles: [
      { _id: 'a-target-1', title: 'target 文章一', content: '正文 target' },
      { _id: 'a-target-2', title: 'target 文章二', content: '正文 target' },
    ],
  }

  it('search_memory 先按 type 过滤再应用 limit，前 N 条都是其它类型也能返回目标类型', () => {
    const out = executeAssistantTool(
      'search_memory',
      { query: 'target', type: 'article', limit: 1 },
      { dataAccess: true, getSources: () => richSources, getTodaySummary: () => ({}) },
    )
    const hits = (out.result as { hits: Array<{ id: string; type: string }> }).hits
    expect(hits).toHaveLength(1)
    expect(hits[0]).toMatchObject({ id: 'a-target-1', type: 'article' })
  })

  it('prepare_add_words 阶段解析真实 bankId 与词库名，找不到目标时使用当前词库名而非模型名', async () => {
    const banks = [
      { id: 'bank-current', name: '我的当前词库' },
      { id: 'bank-cet4', name: '四级核心' },
    ]
    const deps = {
      dataAccess: true,
      getSources: () => sources,
      getTodaySummary: () => ({}),
      resolveBankTarget: (bankName?: string) => {
        const found = bankName?.trim() ? banks.find(b => b.name === bankName.trim()) : undefined
        const current = banks.find(b => b.id === 'bank-current') || banks[0]
        return found ? { bankId: found.id, bankName: found.name } : { bankId: current.id, bankName: current.name }
      },
    }
    const fallbackOut = executeAssistantTool('prepare_add_words', { words: ['pear'], bankName: '模型幻觉词库' }, deps)
    const fallbackAction = fallbackOut.action
    if (!fallbackAction || fallbackAction.kind !== 'add_words') throw new Error('expected add_words action')
    expect(fallbackAction.bankId).toBe('bank-current')
    expect(fallbackAction.bankName).toBe('我的当前词库')
    expect(fallbackAction.detail).toContain('「我的当前词库」')
    expect(fallbackAction.detail).not.toContain('模型幻觉词库')

    const namedOut = executeAssistantTool('prepare_add_words', { words: ['pear'], bankName: '四级核心' }, deps)
    const namedAction = namedOut.action
    if (!namedAction || namedAction.kind !== 'add_words') throw new Error('expected add_words action')
    expect(namedAction.bankId).toBe('bank-cet4')
    expect(namedAction.bankName).toBe('四级核心')

    // 确认执行直接走确认卡携带的 bankId，不再凭模型文本二次猜库
    const importWords = vi.fn(async (): Promise<{ importedCount: number; success: boolean; message?: string }> => ({ importedCount: 1, success: true }))
    const resolveBankId = vi.fn(() => 'wrong-bank')
    const execDeps = { resolveBankId, importWords, getArticle: () => undefined, createPalace: vi.fn(), mountArticle: vi.fn(), openPackConfirmed: vi.fn() }
    const ok = await executeConfirmedAction(fallbackAction, execDeps)
    expect(ok.ok).toBe(true)
    expect(importWords).toHaveBeenCalledWith(expect.any(Array), 'bank-current')
    expect(resolveBankId).not.toHaveBeenCalled()

    // 写库失败原样透传为 ok:false，不显示已加入
    importWords.mockResolvedValueOnce({ importedCount: 0, success: false, message: '词库写入失败' })
    const failed = await executeConfirmedAction(namedAction, { ...execDeps, importWords })
    expect(failed.ok).toBe(false)
    expect(failed.message).toBeTruthy()

    // importedCount 为 0（全部重复/空导入）时不能回退成候选词数
    importWords.mockResolvedValueOnce({ importedCount: 0, success: true, message: '均已存在' })
    const zero = await executeConfirmedAction(namedAction, { ...execDeps, importWords })
    expect(zero.message).not.toContain('已加入 1 个词条')
    expect(zero.message).toContain('0')
  })
})
