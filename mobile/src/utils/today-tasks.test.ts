import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  ALL_TASK_TAG_TYPES,
  DEFAULT_TASK_TAG_TYPES,
  TASK_TAG_LABELS,
  TASK_TAG_STORAGE_KEY,
  buildTodayTaskSummary,
  getTaskPracticeUrl,
  getWordbookPracticeUrl,
  isMemoryTaskType,
  loadTaskTagTypes,
  saveTaskTagTypes,
} from './today-tasks'

describe('today-tasks 跨类型今日任务', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('默认标签为单词/文本/数字，各标签计数独立，总数统计全部六类', () => {
    expect(DEFAULT_TASK_TAG_TYPES).toEqual(['words', 'text', 'number'])
    expect(ALL_TASK_TAG_TYPES).toEqual(['words', 'text', 'number', 'wordbook', 'letter', 'palace'])
    expect(TASK_TAG_LABELS).toEqual({ words: '单词', wordbook: '词集', text: '文本', number: '数字', letter: '字母', palace: '宫殿' })

    const summary = buildTodayTaskSummary({
      counts: { words: 12, wordbook: 3, text: 3, number: 2, letter: 1, palace: 1 },
      hasAnyContent: true,
    })
    expect(summary.total).toBe(22)
    expect(summary.breakdownText).toBe('单词 12 · 文本 3 · 数字 2')
    expect(summary.breakdown.map((item) => item.type)).toEqual(['words', 'text', 'number'])
    expect(summary.breakdown[0]).toMatchObject({ type: 'words', count: 12, url: '/pages/review/review' })
    expect(summary.breakdown.map((item) => item.label)).not.toContain('词集')
    expect(summary.breakdown.map((item) => item.label)).not.toContain('字母')
    expect(summary.primaryType).toBe('words')
    expect(summary.primaryText).toBe('复习单词')
    expect(summary.primaryUrl).toBe('/pages/review/review')
  })

  it('到期为 0 的选中标签仍保留在 breakdown 中，无最近类型时不参与主按钮选择', () => {
    const summary = buildTodayTaskSummary({
      counts: { words: 0, wordbook: 0, text: 2, number: 0, letter: 0, palace: 1 },
      hasAnyContent: true,
    })
    const numberItem = summary.breakdown.find((item) => item.type === 'number')
    expect(numberItem).toBeDefined()
    expect(numberItem).toMatchObject({ label: '数字', count: 0, displayCount: '0' })
    expect(summary.primaryType).toBe('text')
    expect(summary.breakdownText).toBe('文本 2')
  })

  it('selectedTags 勾选词集、字母后生成独立标签、URL 与顺序', () => {
    const summary = buildTodayTaskSummary({
      counts: { words: 0, wordbook: 3, text: 0, number: 0, letter: 2, palace: 0 },
      hasAnyContent: true,
      wordbookPageId: 'wp 1',
      selectedTags: ['letter', 'wordbook'],
    })
    expect(summary.breakdown).toHaveLength(2)
    expect(summary.breakdown[0]).toMatchObject({
      type: 'wordbook',
      label: '词集',
      count: 3,
      url: '/subPackages/pages-memory/word-book/page?pageId=wp%201',
    })
    expect(summary.breakdown[1]).toMatchObject({
      type: 'letter',
      label: '字母',
      count: 2,
      url: '/subPackages/pages-memory/letter-memory/letter-practice?mode=recall',
    })
    expect(summary.primaryType).toBe('wordbook')
    expect(summary.primaryText).toBe('复习词集')
    expect(getWordbookPracticeUrl('p 9')).toBe('/subPackages/pages-memory/word-book/page?pageId=p%209')
    expect(getWordbookPracticeUrl()).toBe('/subPackages/pages-memory/word-book/list')
    expect(getTaskPracticeUrl('wordbook')).toBe('/subPackages/pages-memory/word-book/list')
    expect(getTaskPracticeUrl('letter')).toBe('/subPackages/pages-memory/letter-memory/letter-practice?mode=recall')
  })

  it('selectedTags 为空数组时 breakdown 为空、主按钮进标签设置且总数仍算全部到期', () => {
    const summary = buildTodayTaskSummary({
      counts: { words: 5, text: 3, number: 1, letter: 0, palace: 2 },
      hasAnyContent: true,
      selectedTags: [],
    })
    expect(summary.breakdown).toEqual([])
    expect(summary.total).toBe(11)
    expect(summary.headline).toBe('今日待复习')
    expect(summary.primaryType).toBeNull()
    expect(summary.primaryUrl).toBe('/pages/settings/task-tags')
    expect(summary.primaryText).toBe('管理复习标签')
  })

  it('只勾选无到期的标签时未勾选类型的到期数仍阻止误报完成', () => {
    const summary = buildTodayTaskSummary({
      counts: { words: 0, wordbook: 0, text: 4, number: 0, letter: 0, palace: 0 },
      hasAnyContent: true,
      selectedTags: ['words'],
    })
    expect(summary.total).toBe(4)
    expect(summary.headline).toBe('今日待复习')
    expect(summary.showCompletionNote).toBe(false)
    expect(summary.primaryType).toBe('words')
  })

  it('lastType 为 wordbook/letter 时直接优先对应标签，isMemoryTaskType 识别全部 6 类', () => {
    const counts = { words: 1, wordbook: 2, text: 10, number: 0, letter: 4, palace: 0 }
    const wb = buildTodayTaskSummary({ counts, hasAnyContent: true, lastType: 'wordbook', selectedTags: ['words', 'wordbook'] })
    expect(wb.primaryType).toBe('wordbook')
    const lt = buildTodayTaskSummary({ counts, hasAnyContent: true, lastType: 'letter', selectedTags: ['letter', 'text'] })
    expect(lt.primaryType).toBe('letter')
    // 数字标签选中但 count 为 0 时主按钮转为添加数字
    const zeroDue = buildTodayTaskSummary({ counts, hasAnyContent: true, lastType: 'number' })
    expect(zeroDue.primaryType).toBe('number')
    expect(zeroDue.primaryText).toBe('添加数字')
    expect(zeroDue.primaryUrl).toBe('/subPackages/pages-memory/number-memory/entry-edit')
    const nonZeroNumber = buildTodayTaskSummary({
      counts: { ...counts, number: 3 },
      hasAnyContent: true,
      lastType: 'number',
    })
    expect(nonZeroNumber.primaryText).toBe('复习数字')
    expect(nonZeroNumber.primaryUrl).toContain('number-memory/practice')
    // lastType 未选中或非法时按固定标签顺序回退到第一个选中标签
    expect(buildTodayTaskSummary({ counts, hasAnyContent: true, lastType: 'letter', selectedTags: ['words', 'text'] }).primaryType).toBe('words')
    expect(buildTodayTaskSummary({ counts, hasAnyContent: true, lastType: 'bad-type', selectedTags: ['words', 'text'] }).primaryType).toBe('words')

    for (const type of ALL_TASK_TAG_TYPES) expect(isMemoryTaskType(type)).toBe(true)
    expect(isMemoryTaskType('other')).toBe(false)
    expect(isMemoryTaskType(null)).toBe(false)
  })

  it('优先最近选中的标签，无有效最近类型时按固定标签顺序回退', () => {
    const counts = { words: 2, text: 5, number: 0, letter: 0, palace: 1 }
    expect(buildTodayTaskSummary({ counts, hasAnyContent: true, lastType: 'words' }).primaryText).toBe('复习单词')
    const fallback = buildTodayTaskSummary({ counts, hasAnyContent: true, lastType: 'unknown' })
    expect(fallback.primaryType).toBe('words')
    expect(fallback.primaryUrl).toBe('/pages/review/review')

    const tie = buildTodayTaskSummary({
      counts: { words: 3, text: 3, number: 0, letter: 0, palace: 0 },
      hasAnyContent: true,
    })
    expect(tie.primaryType).toBe('words')
  })

  it('空内容、全部完成与超大计数文案明确', () => {
    const zero = { words: 0, text: 0, number: 0, letter: 0, palace: 0 }
    const fresh = buildTodayTaskSummary({ counts: { ...zero, number: 0 }, hasAnyContent: false })
    expect(fresh.headline).toBe('从一种内容开始')
    expect(fresh.primaryText).toBe('添加内容')
    expect(fresh.primaryUrl).toBeNull()
    expect(fresh.breakdownText).toBe('')
    const done = buildTodayTaskSummary({ counts: zero, hasAnyContent: true })
    expect(done.headline).toBe('今日任务已完成')
    expect(done.showCompletionNote).toBe(true)

    const large = buildTodayTaskSummary({ counts: { ...zero, words: 105 }, hasAnyContent: true })
    expect(large.displayTotal).toBe('99+')
    expect(large.total).toBe(105)
  })

  it('各类型使用真实练习路由与正确参数', () => {
    expect(getTaskPracticeUrl('words')).toBe('/pages/review/review')
    expect(getTaskPracticeUrl('text', { articleId: 'article_1' })).toBe('/subPackages/pages-memory/text-memory/recall?id=article_1')
    expect(getTaskPracticeUrl('text')).toBe('/subPackages/pages-memory/text-memory/text-memory')
    expect(getTaskPracticeUrl('number')).toBe('/subPackages/pages-memory/number-memory/practice?mode=entries&due=1')
    const numberZero = buildTodayTaskSummary({
      counts: { words: 0, text: 0, number: 0, letter: 0, palace: 0 },
      hasAnyContent: false,
      lastType: 'number',
    })
    expect(numberZero.primaryText).toBe('添加数字')
    expect(numberZero.primaryUrl).toBe('/subPackages/pages-memory/number-memory/entry-edit')
    expect(getTaskPracticeUrl('palace', { palaceId: 'p 1' })).toContain('palaceId=p%201')
    expect(getTaskPracticeUrl('palace')).toBe('/subPackages/pages-memory/memory-palace/list')
  })

  it('loadTaskTagTypes：未设置、坏值、非数组回退默认拷贝', () => {
    const getStorageSync = vi.fn(() => '')
    vi.stubGlobal('uni', { getStorageSync, setStorageSync: vi.fn() })
    const first = loadTaskTagTypes()
    expect(first).toEqual(DEFAULT_TASK_TAG_TYPES)
    expect(first).not.toBe(DEFAULT_TASK_TAG_TYPES)

    for (const bad of [null, undefined, 123, '   ', '{bad json', '"words"', { a: 1 }]) {
      getStorageSync.mockReturnValueOnce(bad as any)
      expect(loadTaskTagTypes()).toEqual(DEFAULT_TASK_TAG_TYPES)
    }
    getStorageSync.mockImplementationOnce(() => { throw new Error('storage error') })
    expect(loadTaskTagTypes()).toEqual(DEFAULT_TASK_TAG_TYPES)
  })

  it('loadTaskTagTypes：尊重空数组、过滤非法值去重并按固定顺序排列，支持 JSON 字符串', () => {
    const getStorageSync = vi.fn()
    vi.stubGlobal('uni', { getStorageSync, setStorageSync: vi.fn() })

    getStorageSync.mockReturnValueOnce([])
    expect(loadTaskTagTypes()).toEqual([])

    getStorageSync.mockReturnValueOnce(['palace', 'bad', 'words', 'palace', 'letter'])
    expect(loadTaskTagTypes()).toEqual(['words', 'letter', 'palace'])

    getStorageSync.mockReturnValueOnce('["number","words"]')
    expect(loadTaskTagTypes()).toEqual(['words', 'number'])
  })

  it('saveTaskTagTypes：过滤去重排序后写入数组，存储异常不抛出', () => {
    const setStorageSync = vi.fn()
    vi.stubGlobal('uni', { getStorageSync: vi.fn(), setStorageSync })
    saveTaskTagTypes(['number', 'invalid' as any, 'words', 'number'])
    expect(setStorageSync).toHaveBeenCalledWith(TASK_TAG_STORAGE_KEY, ['words', 'number'])

    saveTaskTagTypes([])
    expect(setStorageSync).toHaveBeenLastCalledWith(TASK_TAG_STORAGE_KEY, [])

    setStorageSync.mockImplementationOnce(() => { throw new Error('quota') })
    expect(() => saveTaskTagTypes(['words'])).not.toThrow()
  })
})
