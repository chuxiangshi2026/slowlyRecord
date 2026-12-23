// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { mount } from '@vue/test-utils'
import IndexPage from './index.vue'
import { useMobileWords } from '@/stores/useMobileWords'
import { resetModuleVisibilityCache } from '../../utils/module-visibility'

const lifecycle = vi.hoisted(() => ({
  show: undefined as (() => void) | undefined,
  hide: undefined as (() => void) | undefined,
  unload: undefined as (() => void) | undefined,
  load: undefined as (() => void) | undefined,
}))
const storeLoads = vi.hoisted(() => ({
  text: vi.fn(),
  number: vi.fn(),
  palace: vi.fn(),
  wordBook: vi.fn(),
}))
const lazyStores = vi.hoisted(() => ({
  numberEntries: undefined as any,
  palaceList: undefined as any,
  palaceNextReview: 1,
}))

vi.mock('@dcloudio/uni-app', () => ({
  onShow: (callback: () => void) => { lifecycle.show = callback },
  onHide: (callback: () => void) => { lifecycle.hide = callback },
  onUnload: (callback: () => void) => { lifecycle.unload = callback },
  onLoad: (callback: () => void) => { lifecycle.load = callback },
  onMounted: (callback: () => void) => { callback() },
  onShareAppMessage: vi.fn(),
}))

vi.mock('@/stores/useMobileWords', async () => {
  const { ref } = await import('vue')
  const state = { words: ref<any[]>([]) }
  const filterDue = (list: any[], now = Date.now()) => list.filter((word) =>
    !word.remembered && ((word.nextReviewTime === undefined || word.nextReviewTime <= now) || word.needsReview === true))
  const store = {
    __state: state,
    currentBankId: 'default',
    customReviewWords: null as any[] | null,
    get words() { return state.words.value },
    get reviewWords() { return store.customReviewWords ?? filterDue(state.words.value) },
    get wordCount() { return state.words.value.length },
    getDueWords: (now?: number) => filterDue(state.words.value, now),
    setCustomReviewWords: vi.fn((next: any[] | null) => { store.customReviewWords = next }),
    loadWords: vi.fn(async () => {}),
    getBankById: () => ({ id: 'default', name: '默认词库' }),
  }
  return { useMobileWords: () => store }
})
vi.mock('@/stores/useTextMemory', () => ({
  useTextMemory: () => ({
    articles: [
      { _id: 'a1', nextReview: 1 },
      { _id: 'a2', nextReview: 2 },
      { _id: 'a3', nextReview: Date.now() + 86400000 },
      { _id: 'a4', nextReview: Date.now() + 86400000 },
      { _id: 'a5', nextReview: Date.now() + 86400000 },
    ],
    dueArticleCount: 2,
    totalArticles: 5,
    dueArticles: [{ _id: 'a1' }],
    load: storeLoads.text,
  }),
}))
vi.mock('@/stores/useSignin', () => ({ useSignin: () => ({ streakDays: 4, refreshToday: vi.fn() }) }))
vi.mock('@/stores/useNumberMemory', async () => {
  const { ref } = await import('vue')
  lazyStores.numberEntries = ref<any[]>([])
  const load = (...args: any[]) => {
    lazyStores.numberEntries.value = [{ _id: 'n1', nextReview: 1 }]
    storeLoads.number(...args)
  }
  return {
    useNumberMemory: () => ({
      get entries() { return lazyStores.numberEntries.value },
      get dueEntries() { return lazyStores.numberEntries.value },
      get totalEntries() { return lazyStores.numberEntries.value.length },
      load,
    }),
  }
})
vi.mock('@/stores/useLetterMemory', () => ({
  useLetterMemory: () => ({
    dueStartedCount: 1,
    hasAnyProgress: true,
    getEntry: (letter: string) => (letter === 'a' ? { nextReview: 1 } : undefined),
    ensureLoaded: vi.fn(async () => {}),
  }),
}))
vi.mock('@/stores/useMemoryPalace', async () => {
  const { ref } = await import('vue')
  lazyStores.palaceList = ref<any[]>([])
  const load = (...args: any[]) => {
    lazyStores.palaceList.value = [{ _id: 'p1' }]
    storeLoads.palace(...args)
  }
  return {
    useMemoryPalace: () => ({
      get palaces() { return lazyStores.palaceList.value },
      dueCount: (_id: string, now = Date.now()) =>
        (lazyStores.palaceList.value.length > 0 && lazyStores.palaceNextReview <= now ? 1 : 0),
      load,
    }),
  }
})
vi.mock('@/stores/useWordBook', () => ({
  useWordBook: () => ({
    books: [{ _id: 'b1' }],
    pages: [
      { _id: 'wp1', nextReviewAt: 1 },
      { _id: 'wp2', nextReviewAt: Date.now() + 86400000 },
    ],
    get duePages() { return this.pages.filter((p: any) => (p.nextReviewAt || 0) <= Date.now()) },
    get dueCount() { return this.duePages.length },
    load: storeLoads.wordBook,
  }),
}))
vi.mock('@/stores/useSentences', () => ({
  useSentences: () => ({ sentences: [{ id: 's1' }, { id: 's2' }], load: vi.fn() }),
}))
vi.mock('@/utils/onboarding', () => ({ loadOnboarded: () => true }))

function mountIndex() {
  return mount(IndexPage, {
    global: {
      mixins: [{ computed: { themeClass: () => '' } }],
      stubs: { AppBackground: true },
    },
  })
}

describe('跨类型今日首页', () => {
  beforeEach(() => {
    lazyStores.numberEntries.value = []
    lazyStores.palaceList.value = []
    lazyStores.palaceNextReview = 1
    resetModuleVisibilityCache()
    vi.stubGlobal('getCurrentPages', () => [{ route: 'pages/index/index' }])
    vi.stubGlobal('uni', {
      getStorageSync: vi.fn(() => ''),
      setStorageSync: vi.fn(),
      removeStorageSync: vi.fn(),
      redirectTo: vi.fn((opts: any) => opts?.success?.()),
      navigateTo: vi.fn((opts: any) => opts?.success?.()),
      switchTab: vi.fn((opts: any) => opts?.success?.()),
      navigateBack: vi.fn((opts: any) => opts?.success?.()),
      showActionSheet: vi.fn(),
    })
    const store = useMobileWords() as any
    store.customReviewWords = null
    store.setCustomReviewWords.mockClear()
    store.__state.words.value = [
      { id: 'w1', word: 'apple', nextReviewTime: 1, needsReview: false },
      { id: 'w2', word: 'banana', nextReviewTime: Date.now() + 86400000, needsReview: false },
    ]
  })

  afterEach(() => {
    vi.useRealTimers()
    vi.clearAllMocks()
    vi.unstubAllGlobals()
    lifecycle.show = undefined
    lifecycle.hide = undefined
    lifecycle.unload = undefined
    lifecycle.load = undefined
  })

  it('默认三项标签（单词/文本/数字），hero 总数统计全部六类真实到期', async () => {
    const wrapper = mountIndex()
    await wrapper.vm.$nextTick()
    expect(wrapper.find('.hero-count').text()).toBe('7')
    expect(wrapper.find('.hero-kicker').text()).toBe('今日待复习')
    const chips = wrapper.findAll('.due-chip')
    expect(chips.map((chip) => chip.attributes('data-type'))).toEqual(['words', 'text', 'number'])
    expect(chips.map((chip) => chip.find('text').text())).toEqual(['单词 1', '文本 2', '数字 1'])
    expect(wrapper.find('.due-chip-arrow').exists()).toBe(false)
    expect(wrapper.find('.due-chips').text()).not.toContain('词集')
    expect(wrapper.find('.due-chips').text()).not.toContain('字母')

    const rows = wrapper.findAll('.space-row')
    expect(rows.map((row) => row.attributes('data-id'))).toEqual(['words', 'text', 'number', 'palace', 'sentences'])
    expect(wrapper.find('.hero-primary').text()).toBe('复习单词')

    await wrapper.find('.space-row[data-id="words"]').trigger('click')
    expect(uni.navigateTo).toHaveBeenCalledWith(expect.objectContaining({ url: '/pages/words-hub/words-hub' }))
    wrapper.unmount()
  })

  it('点击标签只原地更新选中态与主按钮，主按钮才导航，最近类型持久化', async () => {
    const wrapper = mountIndex()
    await wrapper.vm.$nextTick()

    await wrapper.find('.due-chip[data-type="text"]').trigger('click')
    expect(uni.navigateTo).not.toHaveBeenCalled()
    expect(uni.redirectTo).not.toHaveBeenCalled()
    expect(uni.setStorageSync).toHaveBeenCalledWith('slowlyrecord_last_memory_type', 'text')
    expect(wrapper.find('.due-chip[data-type="text"]').classes()).toContain('active')
    expect(wrapper.find('.due-chip[data-type="words"]').classes()).not.toContain('active')
    expect(wrapper.find('.hero-primary').text()).toBe('复习文本')

    await wrapper.find('.hero-primary').trigger('click')
    expect(uni.navigateTo).toHaveBeenCalledWith(expect.objectContaining({
      url: expect.stringContaining('text-memory/recall?id=a1'),
    }))

    vi.clearAllMocks()
    await wrapper.find('.due-chip[data-type="words"]').trigger('click')
    await wrapper.find('.due-chip[data-type="number"]').trigger('click')
    expect(uni.navigateTo).not.toHaveBeenCalled()
    expect(wrapper.find('.hero-primary').text()).toBe('复习数字')
    await wrapper.find('.hero-primary').trigger('click')
    expect(uni.navigateTo).toHaveBeenCalledWith(expect.objectContaining({
      url: expect.stringContaining('number-memory/practice'),
    }))

    await wrapper.find('.due-chip[data-type="words"]').trigger('longpress')
    expect(uni.navigateTo).toHaveBeenCalledWith(expect.objectContaining({ url: '/pages/settings/task-tags' }))
    wrapper.unmount()
  })

  it('数字标签 0 到期主按钮显示添加数字并直达录入页，有到期才复习数字', async () => {
    lazyStores.numberEntries.value = []
    ;(uni.getStorageSync as any).mockImplementation((key: string) =>
      key === 'sr-module-visibility' ? { number: true } : '')
    const wrapper = mountIndex()
    await wrapper.vm.$nextTick()
    // 模块加载会在 onMounted 填入 1 条，清空模拟真实 0 到期
    lazyStores.numberEntries.value = []
    await wrapper.vm.$nextTick()

    await wrapper.find('.due-chip[data-type="number"]').trigger('click')
    expect(wrapper.find('.hero-primary').text()).toBe('添加数字')
    await wrapper.find('.hero-primary').trigger('click')
    expect(uni.navigateTo).toHaveBeenCalledWith(expect.objectContaining({
      url: '/subPackages/pages-memory/number-memory/entry-edit',
    }))

    lazyStores.numberEntries.value = [{ _id: 'n-due', nextReview: 1 }]
    await wrapper.vm.$nextTick()
    expect(wrapper.find('.hero-primary').text()).toBe('复习数字')
    wrapper.unmount()
  })

  it('全部标签关闭时保留管理入口，主按钮进入标签设置且仍展示真实到期数', async () => {
    ;(uni.getStorageSync as any).mockImplementation((key: string) =>
      key === 'sr-home-task-tags' ? [] : '')
    const wrapper = mountIndex()
    await wrapper.vm.$nextTick()

    expect(wrapper.findAll('.due-chip')).toHaveLength(0)
    expect(wrapper.find('.hero-count').text()).toBe('7')
    expect(wrapper.find('.manage-tags-link').isVisible()).toBe(true)
    expect(wrapper.find('.hero-primary').text()).toBe('管理复习标签')
    await wrapper.find('.manage-tags-link').trigger('click')
    expect(uni.navigateTo).toHaveBeenCalledWith(expect.objectContaining({ url: '/pages/settings/task-tags' }))

    vi.clearAllMocks()
    await wrapper.find('.hero-primary').trigger('click')
    expect(uni.navigateTo).toHaveBeenCalledWith(expect.objectContaining({ url: '/pages/settings/task-tags' }))
    expect(uni.navigateTo).not.toHaveBeenCalledWith(expect.objectContaining({ url: expect.stringContaining('add-word') }))
    wrapper.unmount()
  })

  it('只选单词且单词无到期时，文本到期仍阻止误报今日已完成', async () => {
    ;(uni.getStorageSync as any).mockImplementation((key: string) =>
      key === 'sr-home-task-tags' ? ['words'] : '')
    const store = useMobileWords() as any
    store.__state.words.value = [{ id: 'w-future', nextReviewTime: Date.now() + 86400000, needsReview: false }]
    const wrapper = mountIndex()
    await wrapper.vm.$nextTick()
    expect(wrapper.find('.hero-kicker').text()).toBe('今日待复习')
    expect(wrapper.find('.completion-note').exists()).toBe(false)
    expect(wrapper.find('.hero-count').text()).toBe('6')
    wrapper.unmount()
  })

  it('首页发起普通单词复习前清理 customReviewWords', async () => {
    const store = useMobileWords() as any
    store.customReviewWords = [{ id: 'custom-1' }]
    const wrapper = mountIndex()
    await wrapper.vm.$nextTick()
    await wrapper.find('.hero-primary').trigger('click')
    expect(store.setCustomReviewWords).toHaveBeenCalledWith(null)
    expect(uni.navigateTo).toHaveBeenCalledWith(expect.objectContaining({ url: '/pages/review/review' }))
    wrapper.unmount()
  })

  it('关闭数字与宫殿模块只影响加载与学习空间，默认标签仍独立显示', async () => {
    ;(uni.getStorageSync as any).mockImplementation((key: string) => {
      if (key === 'sr-module-visibility') return { number: false, palace: false }
      return ''
    })
    const wrapper = mountIndex()
    await wrapper.vm.$nextTick()
    const rows = wrapper.findAll('.space-row')
    expect(rows.map((row) => row.attributes('data-id'))).toEqual(['words', 'text', 'sentences'])
    expect(storeLoads.number).not.toHaveBeenCalled()
    expect(storeLoads.palace).not.toHaveBeenCalled()
    expect(storeLoads.text).toHaveBeenCalled()

    const chips = wrapper.findAll('.due-chip')
    expect(chips.map((chip) => chip.attributes('data-type'))).toEqual(['words', 'text', 'number'])
    expect(chips.map((chip) => chip.find('text').text())).toEqual(['单词 1', '文本 2', '数字'])
    expect(wrapper.find('.hero-count').text()).toBe('5')
    wrapper.unmount()
  })

  it('学习助手按 assistant 开关隐藏并做动作守卫，开关刷新不重置标签或快捷入口', async () => {
    let assistantOn = false
    ;(uni.getStorageSync as any).mockImplementation((key: string) => {
      if (key === 'sr-module-visibility') return { assistant: assistantOn }
      if (key === 'sr-home-task-tags') return ['words', 'text', 'number']
      return ''
    })
    const wrapper = mountIndex()
    await wrapper.vm.$nextTick()
    expect(wrapper.find('.assistant-link').exists()).toBe(false)

    assistantOn = true
    lifecycle.show?.()
    await wrapper.vm.$nextTick()
    expect(wrapper.find('.assistant-link').exists()).toBe(true)

    assistantOn = false
    await wrapper.find('.assistant-link').trigger('click')
    expect(uni.navigateTo).not.toHaveBeenCalledWith(expect.objectContaining({
      url: expect.stringContaining('ai-assistant'),
    }))
    lifecycle.show?.()
    await wrapper.vm.$nextTick()
    expect(wrapper.find('.assistant-link').exists()).toBe(false)

    const writtenKeys = (uni.setStorageSync as any).mock.calls.map(([key]: [string]) => key)
    expect(writtenKeys).not.toContain('sr-home-task-tags')
    expect(writtenKeys).not.toContain('home-quick-entries')
    wrapper.unmount()
  })

  it('非法或未选中的最近类型回退第一个选中标签，onShow 重读存储标签', async () => {
    let savedTags: unknown = ['words', 'text']
    ;(uni.getStorageSync as any).mockImplementation((key: string) => {
      if (key === 'sr-home-task-tags') return savedTags
      if (key === 'slowlyrecord_last_memory_type') return 'letter'
      return ''
    })
    const wrapper = mountIndex()
    await wrapper.vm.$nextTick()
    expect(wrapper.find('.due-chip.active').attributes('data-type')).toBe('words')
    expect(wrapper.find('.hero-primary').text()).toBe('复习单词')

    savedTags = ['letter']
    lifecycle.show?.()
    await wrapper.vm.$nextTick()
    expect(wrapper.findAll('.due-chip').map((chip) => chip.attributes('data-type'))).toEqual(['letter'])
    expect(wrapper.find('.hero-primary').text()).toBe('复习字母')
    wrapper.unmount()
  })

  it('跨午夜定时器在 store 数组引用不变时刷新到期数，onHide/onUnload 清理且仅单个 timer', async () => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date(2026, 11, 24, 23, 59, 50).getTime())
    const store = useMobileWords() as any
    const midnightWord = {
      id: 'w-mid', word: 'midnight', nextReviewTime: new Date(2026, 11, 25, 0, 0, 0).getTime(), needsReview: false,
    }
    const wordsRef = [store.__state.words.value[0], midnightWord]
    store.__state.words.value = wordsRef
    const storedWordsRef = store.__state.words.value

    const wrapper = mountIndex()
    await wrapper.vm.$nextTick()
    expect(wrapper.find('.due-chip[data-type="words"]').text()).toContain('1')
    expect(vi.getTimerCount()).toBe(1)

    await vi.advanceTimersByTimeAsync(20_000)
    expect(store.__state.words.value).toBe(storedWordsRef)
    expect(wrapper.find('.due-chip[data-type="words"]').text()).toContain('2')
    expect(vi.getTimerCount()).toBe(1)

    lifecycle.hide?.()
    expect(vi.getTimerCount()).toBe(0)
    lifecycle.show?.()
    expect(vi.getTimerCount()).toBe(1)
    lifecycle.unload?.()
    expect(vi.getTimerCount()).toBe(0)

    wrapper.unmount()
    expect(vi.getTimerCount()).toBe(0)
  })
})
