// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { mount } from '@vue/test-utils'
import { nextTick } from 'vue'
import IndexPage from './index.vue'
import { useMobileWords } from '@/stores/useMobileWords'

const lifecycle = vi.hoisted(() => ({ show: undefined as (() => void) | undefined }))

vi.mock('@dcloudio/uni-app', () => ({
  onShow: (callback: () => void) => { lifecycle.show = callback },
  onLoad: vi.fn(),
  onShareAppMessage: vi.fn(),
}))

vi.mock('@/stores/useMobileWords', async () => {
  const { ref } = await import('vue')
  const state = { words: ref<any[]>([]) }
  const store = {
    __state: state,
    currentBankId: 'default',
    get words() { return state.words.value },
    get reviewWords() { return state.words.value.filter(word => word.nextReviewTime <= Date.now()) },
    get wordCount() { return state.words.value.length },
    loadWords: vi.fn(async () => {}),
    getBankById: () => ({ id: 'default', name: '默认词库' }),
  }
  return { useMobileWords: () => store }
})

vi.mock('@/stores/useTextMemory', () => ({
  useTextMemory: () => ({ dueArticleCount: 0, totalArticles: 0, load: vi.fn() }),
}))
vi.mock('@/stores/useSignin', () => ({
  useSignin: () => ({ streakDays: 0, refreshToday: vi.fn() }),
}))
vi.mock('@/utils/onboarding', () => ({ loadOnboarded: () => true }))

function mountIndex() {
  return mount(IndexPage, {
    global: {
      mixins: [{ computed: { themeClass: () => '' } }],
      stubs: { AppBackground: true, SharePreview: true },
    },
  })
}

describe('首页统计', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date(2026, 8, 11, 12, 0, 0))
    vi.stubGlobal('uni', {
      getStorageSync: vi.fn(() => null),
      setStorageSync: vi.fn(),
      showToast: vi.fn(),
      switchTab: vi.fn(),
      navigateTo: vi.fn(),
    })
    const store = useMobileWords() as any
    store.__state.words.value = [
      { id: 'w1', word: 'apple', addTime: 1, lastReviewTime: Date.now(), nextReviewTime: 1 },
      { id: 'w2', word: 'banana', addTime: 1, lastReviewTime: 0, nextReviewTime: Date.now() + 86400000 },
    ]
  })

  afterEach(() => {
    vi.clearAllMocks()
    vi.useRealTimers()
    vi.unstubAllGlobals()
    lifecycle.show = undefined
  })

  it('store 已有数据时首次挂载立即显示单词数和待复习数', () => {
    const wrapper = mountIndex()
    const stats = wrapper.findAll('.stat-card .stat-num')

    expect(stats[0].text()).toBe('2')
    expect(stats[1].text()).toBe('1')
    wrapper.unmount()
  })

  it('跨午夜后 onShow 清零昨日复习数，无需先修改单词', async () => {
    const wrapper = mountIndex()
    expect(wrapper.find('.ring-num').text()).toBe('1/20')

    vi.setSystemTime(new Date(2026, 8, 12, 0, 1, 0))
    lifecycle.show!()
    await nextTick()

    expect(wrapper.find('.ring-num').text()).toBe('0/20')
    wrapper.unmount()
  })
})
