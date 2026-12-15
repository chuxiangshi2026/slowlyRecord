// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { mount } from '@vue/test-utils'
import { nextTick } from 'vue'
import ReviewPage from './review.vue'
import { useMobileWords } from '@/stores/useMobileWords'

const lifecycle = vi.hoisted(() => ({ show: undefined as (() => void) | undefined }))

vi.mock('@dcloudio/uni-app', () => ({
  onShow: (callback: () => void) => { lifecycle.show = callback },
  onShareAppMessage: vi.fn(),
}))

vi.mock('@/stores/useMobileWords', async () => {
  const { ref } = await import('vue')
  const oldWords = [{ id: 'old', word: 'old-word', meaning: '旧词库', bankId: 'bank-1', addTime: 1, reviewCount: 0, nextReviewTime: 1 }]
  const newWords = [{ id: 'new', word: 'new-word', meaning: '新词库', bankId: 'bank-2', addTime: 1, reviewCount: 0, nextReviewTime: 1 }]
  const state = { currentBankId: ref('bank-1') }
  const store = {
    __state: state,
    customReviewWords: null,
    isLoading: false,
    get currentBankId() { return state.currentBankId.value },
    get words() { return state.currentBankId.value === 'bank-1' ? oldWords : newWords },
    get allWords() { return [...oldWords, ...newWords] },
    get reviewWords() { return this.words },
    setCustomReviewWords: vi.fn(),
  }
  return { useMobileWords: () => store }
})

vi.mock('@/stores/useSignin', () => ({
  useSignin: () => ({ hasSignedToday: true, streakDays: 0, refreshToday: vi.fn() }),
}))
vi.mock('@/stores/useAchievements', () => ({ useAchievements: () => ({ checkNow: vi.fn() }) }))
vi.mock('@/stores/useTheme', () => ({ useTheme: () => ({ isDark: false }) }))
vi.mock('@/stores/useUtils/offline-dict', () => ({ queryOfflineDict: () => '' }))
vi.mock('@/utils/word-audio', () => ({ speakWord: vi.fn(), stopSpeaking: vi.fn(), prefetchWords: vi.fn() }))
vi.mock('@/utils/practice-feedback', () => ({ vibrateOnJudge: vi.fn() }))

describe('复习页词库切换', () => {
  beforeEach(() => {
    vi.stubGlobal('uni', {
      getStorageSync: vi.fn(() => null),
      setStorageSync: vi.fn(),
      removeStorageSync: vi.fn(),
      showToast: vi.fn(),
      showModal: vi.fn(),
      switchTab: vi.fn(),
      navigateTo: vi.fn(),
    })
  })

  afterEach(() => {
    vi.clearAllMocks()
    vi.unstubAllGlobals()
    lifecycle.show = undefined
  })

  it('tab 再次显示且当前词库已变化时，重建成新词库会话', async () => {
    const store = useMobileWords() as any
    const wrapper = mount(ReviewPage, {
      global: {
        mixins: [{ computed: { themeClass: () => '' } }],
        stubs: { AppBackground: true, LevelUpFloat: true, SharePreview: true },
      },
    })
    await nextTick()
    expect(wrapper.find('.word-text').text()).toBe('old-word')

    store.__state.currentBankId.value = 'bank-2'
    lifecycle.show!()
    await nextTick()

    expect(wrapper.find('.word-text').text()).toBe('new-word')
  })
})
