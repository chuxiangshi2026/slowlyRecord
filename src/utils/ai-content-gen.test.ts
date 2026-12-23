// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { TextArticle } from '@/types/text-memory'

const mocks = vi.hoisted(() => ({
  requestAiChat: vi.fn(),
  getCustomAiConfig: vi.fn(() => ({
    provider: 'deepseek',
    apiKey: 'sk-test',
    model: 'deepseek-flash',
    endpoint: 'https://api.deepseek.com/v1/chat/completions',
  })),
  readAiAssistantEnabled: vi.fn(() => true),
  palaceStore: {
    palaces: [] as any[],
    createPalace: vi.fn(),
    mountArticle: vi.fn(),
    loadPalaces: vi.fn(async () => {}),
  },
}))

vi.mock('./ai-chat-client', () => ({ requestAiChat: mocks.requestAiChat }))
vi.mock('./ai-access', () => ({ getCustomAiConfig: mocks.getCustomAiConfig }))
vi.mock('./ai-assistant-flag', () => ({ readAiAssistantEnabled: mocks.readAiAssistantEnabled }))
vi.mock('@/stores/memoryPalace', () => ({ useMemoryPalaceStore: () => mocks.palaceStore }))

import {
  createPalaceForTextArticle,
  extractAiJson,
  fixWordBookPageDraft,
  generatePalacePlanForChunks,
  generateTextArticleDraft,
  generateWordBookPageDraft,
  generateWordCardsDraft,
} from './ai-content-gen'

const article: TextArticle = {
  _id: 'article_1',
  title: '静夜思',
  content: '床前明月光，疑是地上霜。\n举头望明月，低头思故乡。',
  author: '李白',
  tags: ['诗'],
  ctime: 1,
  utime: 1,
  reviewCount: 0,
}

describe('AI 内容生成：文本记忆', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mocks.getCustomAiConfig.mockReturnValue({
      provider: 'deepseek', apiKey: 'sk-test', model: 'deepseek-flash', endpoint: 'https://api.deepseek.com/v1/chat/completions',
    })
    mocks.readAiAssistantEnabled.mockReturnValue(true)
    mocks.palaceStore.palaces = []
    mocks.palaceStore.createPalace.mockImplementation(async (name: string, loci: any[]) => {
      const palace = { _id: 'palace_ai', name, loci }
      mocks.palaceStore.palaces.push(palace)
      return { result: { ok: true }, palace }
    })
    mocks.palaceStore.mountArticle.mockResolvedValue({ result: { ok: true }, mounted: 2, totalChunks: 2 })
  })

  it('从 Markdown 代码块或前后夹带文本中提取 JSON', () => {
    expect(extractAiJson('```json\n{"a":1}\n```')).toEqual({ a: 1 })
    expect(extractAiJson('结果如下：{"a":2} 完')).toEqual({ a: 2 })
    expect(() => extractAiJson('不是 JSON')).toThrow('不是有效 JSON')
  })

  it('未开启总开关或未配置模型时给出明确错误且不发请求', async () => {
    mocks.readAiAssistantEnabled.mockReturnValue(false)
    await expect(generateTextArticleDraft({ prompt: '生成一首诗' })).rejects.toThrow('AI 助手未开启')
    mocks.readAiAssistantEnabled.mockReturnValue(true)
    mocks.getCustomAiConfig.mockReturnValue(null)
    await expect(generateTextArticleDraft({ prompt: '生成一首诗' })).rejects.toThrow('选择模型')
    expect(mocks.requestAiChat).not.toHaveBeenCalled()
  })

  it('生成新的文本/事件草稿并规范化字段', async () => {
    mocks.requestAiChat.mockResolvedValue(JSON.stringify({
      title: '赤壁之战',
      content: '公元208年，孙刘联军在赤壁击败曹操。',
      category: 'politics',
      tags: ['三国', '战役'],
      year: 208,
      era: '东汉末年',
      location: '赤壁',
      background: '曹操南下',
      figures: [{ name: '周瑜', title: '东吴都督', desc: '联军统帅' }],
      relations: [{ from: '孙刘', to: '曹操', type: '敌对' }],
    }))
    const draft = await generateTextArticleDraft({ prompt: '生成赤壁之战事件条目' })
    expect(draft).toMatchObject({
      title: '赤壁之战',
      content: '公元208年，孙刘联军在赤壁击败曹操。',
      category: 'politics',
      tags: ['三国', '战役'],
      year: 208,
      era: '东汉末年',
      location: '赤壁',
    })
    expect(draft.figures?.[0].name).toBe('周瑜')
    expect(draft.relations?.[0].type).toBe('敌对')
    expect(mocks.requestAiChat.mock.calls[0][0].maxTokens).toBe(4096)
  })

  it('修改已有文本时保留未返回的旧字段', async () => {
    mocks.requestAiChat.mockResolvedValue(JSON.stringify({
      title: '静夜思（改）',
      content: '床前看月光，疑是地上霜。\n举头望山月，低头思故乡。',
      tags: ['诗', '唐诗'],
    }))
    const draft = await generateTextArticleDraft({ prompt: '改成更古的版本', existing: article })
    expect(draft.title).toBe('静夜思（改）')
    expect(draft.author).toBe('李白')
    expect(draft.tags).toEqual(['诗', '唐诗'])
    const prompt = mocks.requestAiChat.mock.calls[0][0].messages[0].content
    expect(prompt).toContain('修改要求：改成更古的版本')
    expect(prompt).toContain('床前明月光')
  })

  it('按分句生成与句数一致的桩位方案，缺失项自动补齐', async () => {
    mocks.requestAiChat.mockResolvedValue(JSON.stringify({
      palaceName: '静夜思宫殿',
      pegs: [{ name: '窗前月光', description: '月光洒在床前', emoji: '🌙' }],
    }))
    const plan = await generatePalacePlanForChunks('静夜思', ['床前明月光', '举头望明月'])
    expect(plan.palaceName).toBe('静夜思宫殿')
    expect(plan.pegs).toHaveLength(2)
    expect(plan.pegs[0]).toEqual({ name: '窗前月光', description: '月光洒在床前', emoji: '🌙' })
    expect(plan.pegs[1]).toMatchObject({ name: '第 2 句', description: '举头望明月', emoji: '📍' })
  })

  it('一键为文本生成记忆宫殿并挂载文章，emoji 转成 SVG 数据图', async () => {
    mocks.requestAiChat.mockResolvedValue(JSON.stringify({
      palaceName: '静夜思宫殿',
      pegs: [
        { name: '窗前', description: '床前月光', emoji: '🌙' },
        { name: '山月', description: '抬头看月', emoji: '⛰️' },
      ],
    }))
    mocks.palaceStore.palaces = [{ _id: 'old', name: '静夜思宫殿', loci: [] }]
    const result = await createPalaceForTextArticle(article)
    expect(result).toMatchObject({
      palaceId: 'palace_ai',
      palaceName: '静夜思宫殿 2',
      mounted: 2,
      totalChunks: 2,
      pagePath: '/memory-palace/palace_ai/review',
    })
    const [name, loci] = mocks.palaceStore.createPalace.mock.calls[0]
    expect(name).toBe('静夜思宫殿 2')
    expect(loci).toHaveLength(2)
    expect(loci[0].imageUrl).toMatch(/^data:image\/svg\+xml/)
    expect(decodeURIComponent(loci[0].imageUrl)).toContain('🌙')
    expect(mocks.palaceStore.mountArticle).toHaveBeenCalledWith(
      expect.objectContaining({ _id: 'palace_ai' }),
      expect.objectContaining({ _id: 'article_1' }),
      'sentence',
    )
  })
})

describe('AI 内容生成：词集', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mocks.getCustomAiConfig.mockReturnValue({
      provider: 'deepseek', apiKey: 'sk-test', model: 'deepseek-flash', endpoint: 'https://api.deepseek.com/v1/chat/completions',
    })
    mocks.readAiAssistantEnabled.mockReturnValue(true)
  })

  it('生成新的学习页草稿：清洗单词、去重、校验 key 与空字段', async () => {
    mocks.requestAiChat.mockResolvedValue(JSON.stringify({
      name: 'port 词根页',
      key: { type: 'root', value: 'port', description: '搬运' },
      note: 'port = 搬运',
      words: [
        { text: 'export', explains: '出口', phonetic: '/ɪkˈspɔːt/', examples: [{ english: 'We export tea.', chinese: '我们出口茶叶。' }], memoryTip: 'ex 出 + port 搬' },
        { text: 'export', explains: '重复词应去重' },
        { text: 'import', explains: '进口' },
        { text: '', explains: '空词丢弃' },
      ],
    }))
    const draft = await generateWordBookPageDraft({ prompt: 'port 词根高频词', count: 6, bookName: '词根册' })
    expect(draft.name).toBe('port 词根页')
    expect(draft.key).toEqual({ type: 'root', value: 'port', description: '搬运' })
    expect(draft.note).toBe('port = 搬运')
    expect(draft.words.map(word => word.text)).toEqual(['export', 'import'])
    expect(draft.words[0].examples?.[0].english).toBe('We export tea.')
    const prompt = mocks.requestAiChat.mock.calls[0][0].messages[0].content
    expect(prompt).toContain('所属词集：词根册')
    expect(prompt).toContain('生成 6 个单词')
  })

  it('生成新词卡时排除当前页已有单词', async () => {
    mocks.requestAiChat.mockResolvedValue(JSON.stringify({
      words: [
        { text: 'export', explains: '出口' },
        { text: 'support', explains: '支持' },
      ],
    }))
    const words = await generateWordCardsDraft({
      pageName: 'port 词根页',
      key: { type: 'root', value: 'port' },
      existingWords: ['export'],
      count: 4,
    })
    expect(words.map(word => word.text)).toEqual(['support'])
  })

  it('修正学习页时保留原始条目 ID/来源与顺序，AI 缺项回退原文', async () => {
    mocks.requestAiChat.mockResolvedValue(JSON.stringify({
      name: '短语页',
      key: { type: 'root', value: 'port', description: '搬运' },
      note: '已校对',
      words: [
        { text: 'export', explains: '出口；输出', phonetic: '/ˈekspɔːt/' },
      ],
    }))
    const original: any[] = [
      { entryId: 'entry_1', sourceId: 'word_1', text: 'expot', explains: '出口（错）', memoryTip: '旧提示' },
      { entryId: 'entry_2', sourceId: 'word_2', text: 'import', explains: '进口' },
    ]
    const fixed = await fixWordBookPageDraft({
      pageName: '短语页',
      key: { type: 'root', value: 'port' },
      words: original,
    })
    expect(fixed.name).toBe('短语页')
    expect(fixed.note).toBe('已校对')
    expect(fixed.words).toHaveLength(2)
    expect(fixed.words[0]).toMatchObject({
      entryId: 'entry_1',
      sourceId: 'word_1',
      text: 'export',
      explains: '出口；输出',
      phonetic: '/ˈekspɔːt/',
      memoryTip: '旧提示',
    })
    expect(fixed.words[1]).toMatchObject({ entryId: 'entry_2', sourceId: 'word_2', text: 'import', explains: '进口' })
  })
})

describe('AI 内容生成：单词库', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mocks.getCustomAiConfig.mockReturnValue({
      provider: 'deepseek', apiKey: 'sk-test', model: 'deepseek-flash', endpoint: 'https://api.deepseek.com/v1/chat/completions',
    })
    mocks.readAiAssistantEnabled.mockReturnValue(true)
  })

  it('本地检查缺失与可疑项：缺释义、释义等于单词、缺音标', async () => {
    const { collectWordListIssues } = await import('./ai-content-gen')
    const issues = collectWordListIssues([
      { _id: 'a', text: 'apple', explains: '苹果', phonetic: '/ˈæpl/' },
      { _id: 'b', text: 'book', explains: '', phonetic: '/bʊk/' },
      { _id: 'c', text: 'desk', explains: 'desk', phonetic: '/desk/' },
      { _id: 'd', text: 'pen', explains: '钢笔', phonetic: '' },
      { _id: 'e', text: '', explains: '空词' },
    ])
    expect(issues.map(item => item._id)).toEqual(['b', 'c', 'd', 'e'])
  })

  it('AI 生成/扩展词库并排除已有单词，清洗空项与重复项', async () => {
    const { generateWordListDraft } = await import('./ai-content-gen')
    mocks.requestAiChat.mockResolvedValue(JSON.stringify({
      words: [
        { text: 'apple', explains: '苹果（重复）' },
        { text: 'resilient', explains: '有韧性的', phonetic: '/rɪˈzɪliənt/', examples: [{ english: 'She is resilient.', chinese: '她很有韧性。' }] },
        { text: 'resilient', explains: '重复项' },
        { text: 'candid', explains: '坦率的' },
        { text: '', explains: '空词丢弃' },
      ],
    }))
    const items = await generateWordListDraft({
      prompt: '雅思高频形容词',
      bankName: '雅思词库',
      existingWords: ['apple'],
      count: 5,
    })
    expect(items.map(item => item.text)).toEqual(['resilient', 'candid'])
    expect(items[0].examples?.[0].english).toBe('She is resilient.')
    const prompt = mocks.requestAiChat.mock.calls[0][0].messages[0].content
    expect(prompt).toContain('目标词库：雅思词库')
    expect(prompt).toContain('生成要求：雅思高频形容词')
    expect(prompt).toContain('已有单词（避免重复）：apple')
  })

  it('生成指定非英语词库时提示词携带目标语言而非写死英语', async () => {
    const { generateWordListDraft } = await import('./ai-content-gen')
    mocks.requestAiChat.mockResolvedValue(JSON.stringify({
      words: [{ text: 'plazo', explains: '期限', examples: [{ english: 'El plazo termina hoy.', chinese: '期限今天到期。' }] }],
    }))
    await generateWordListDraft({ languageName: '西班牙语', existingWords: [], count: 3 })
    const call = mocks.requestAiChat.mock.calls[0][0]
    expect(call.messages[0].content).toContain('目标语言：西班牙语')
    expect(call.systemPrompt).toContain('西班牙语例句')
  })

  it('AI 检查并修正词库保留顺序、ID 与缺项回退', async () => {
    const { fixWordListDraft } = await import('./ai-content-gen')
    mocks.requestAiChat.mockResolvedValue(JSON.stringify({
      words: [
        { text: 'apple', explains: '苹果', phonetic: '/ˈæpl/' },
        { text: 'candid', explains: '坦率的；直率的', phonetic: '/ˈkændɪd/' },
      ],
    }))
    const fixed = await fixWordListDraft({
      prompt: '检查拼写和音标',
      words: [
        { _id: 'w1', text: 'appel', explains: '苹果（错拼）', phonetic: '' },
        { _id: 'w2', text: 'candid', explains: '坦率', phonetic: '' },
        { _id: 'w3', text: 'extra', explains: '额外', phonetic: '/ˈekstrə/' },
      ],
    })
    expect(fixed).toHaveLength(3)
    expect(fixed[0]).toMatchObject({ _id: 'w1', text: 'apple', explains: '苹果', phonetic: '/ˈæpl/' })
    expect(fixed[1]).toMatchObject({ _id: 'w2', explains: '坦率的；直率的', phonetic: '/ˈkændɪd/' })
    expect(fixed[2]).toMatchObject({ _id: 'w3', text: 'extra', explains: '额外', phonetic: '/ˈekstrə/' })
    expect(mocks.requestAiChat.mock.calls[0][0].messages[0].content).toContain('额外检查要求：检查拼写和音标')
  })
})

describe('AI 内容生成：词集 / 知识库 / 宫殿桩扩展', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mocks.getCustomAiConfig.mockReturnValue({
      provider: 'deepseek', apiKey: 'sk-test', model: 'deepseek-flash', endpoint: 'https://api.deepseek.com/v1/chat/completions',
    })
    mocks.readAiAssistantEnabled.mockReturnValue(true)
  })

  it('生成整本词集草稿：限制章节/页数并清洗单词', async () => {
    const { generateWordBookDraft } = await import('./ai-content-gen')
    mocks.requestAiChat.mockResolvedValue(JSON.stringify({
      name: '词根册',
      desc: '常见词根词缀',
      chapters: [
        { name: 'port', pages: [{ name: 'port 篇', key: { type: 'root', value: 'port' }, words: [{ text: 'export', explains: '出口' }, { text: 'export', explains: '重复' }, { text: 'import', explains: '进口' }] }] },
        { name: 'spect', pages: [{ name: 'spect 篇', key: { type: 'root', value: 'spect' }, words: [{ text: 'inspect', explains: '检查' }, { text: 'expect', explains: '期待' }] }] },
      ],
    }))
    const draft = await generateWordBookDraft({ prompt: '词根词缀', chapterCount: 2, pagesPerChapter: 2, wordsPerPage: 8 })
    expect(draft.name).toBe('词根册')
    expect(draft.desc).toBe('常见词根词缀')
    expect(draft.chapters).toHaveLength(2)
    expect(draft.chapters[0].pages[0].words.map(w => w.text)).toEqual(['export', 'import'])
    expect(mocks.requestAiChat.mock.calls[0][0].messages[0].content).toContain('生成 2 个章节')
  })

  it('生成知识集草稿并去重、补默认名称', async () => {
    const { generateKnowledgePackDraft } = await import('./ai-content-gen')
    mocks.requestAiChat.mockResolvedValue(JSON.stringify({
      name: '化学常识',
      description: '常见化学式',
      items: [
        { question: '水的化学式', answer: 'H₂O', tags: ['化学'] },
        { question: '水的化学式', answer: '重复' },
        { question: '', answer: '空问题' },
        { question: '二氧化碳的化学式', answer: 'CO₂' },
      ],
    }))
    const draft = await generateKnowledgePackDraft({ prompt: '化学常识', count: 5 })
    expect(draft.name).toBe('化学常识')
    expect(draft.items).toHaveLength(2)
    expect(draft.items[0]).toEqual({ question: '水的化学式', answer: 'H₂O', tags: ['化学'] })
    expect(mocks.requestAiChat.mock.calls[0][0].messages[0].content).toContain('请生成 5 条知识条目')
  })

  it('生成记忆宫殿地点桩草稿：限制数量并保留 emoji', async () => {
    const { generatePalaceLociDraft } = await import('./ai-content-gen')
    mocks.requestAiChat.mockResolvedValue(JSON.stringify({
      loci: [
        { name: '大门', description: '入口', emoji: '🚪' },
        { name: '客厅', description: '沙发', emoji: '🛋️' },
        { name: '', description: '空名丢弃' },
      ],
    }))
    const loci = await generatePalaceLociDraft({ prompt: '我的家', count: 4 })
    expect(loci).toEqual([
      { name: '大门', description: '入口', emoji: '🚪' },
      { name: '客厅', description: '沙发', emoji: '🛋️' },
    ])
  })
})

describe('AI 内容生成：句子草稿', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mocks.getCustomAiConfig.mockReturnValue({
      provider: 'deepseek', apiKey: 'sk-test', model: 'deepseek-flash', endpoint: 'https://api.deepseek.com/v1/chat/completions',
    })
    mocks.readAiAssistantEnabled.mockReturnValue(true)
  })

  it('生成句子并规范化字段，空文本报错', async () => {
    const { generateSentenceDraft } = await import('./ai-content-gen')
    mocks.requestAiChat.mockResolvedValue(JSON.stringify({
      text: 'The early bird catches the worm.',
      translation: '早起的鸟儿有虫吃。',
      tags: ['谚语', '英语'],
      note: '用于写作开头',
    }))
    const draft = await generateSentenceDraft({ prompt: '英语谚语' })
    expect(draft).toEqual({
      text: 'The early bird catches the worm.',
      translation: '早起的鸟儿有虫吃。',
      tags: ['谚语', '英语'],
      note: '用于写作开头',
    })
    mocks.requestAiChat.mockResolvedValue(JSON.stringify({ text: '' }))
    await expect(generateSentenceDraft({ prompt: '空句子' })).rejects.toThrow('没有返回有效句子')
  })
})
