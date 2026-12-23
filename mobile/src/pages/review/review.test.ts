// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { mount } from '@vue/test-utils'
import { nextTick } from 'vue'
import ReviewPage from './review.vue'
import { useMobileWords } from '@/stores/useMobileWords'

const lifecycle = vi.hoisted(() => ({
  show: undefined as (() => void) | undefined,
  unload: undefined as (() => void) | undefined,
}))

vi.mock('@dcloudio/uni-app', () => ({
  onShow: (callback: () => void) => { lifecycle.show = callback },
  onUnload: (callback: () => void) => { lifecycle.unload = callback },
  onShareAppMessage: vi.fn(),
}))

vi.mock('@/stores/useMobileWords', async () => {
  const { ref } = await import('vue')
  const oldWords = [{ id: 'old', word: 'old-word', meaning: '旧词库', bankId: 'bank-1', addTime: 1, reviewCount: 0, nextReviewTime: 1 }]
  const newWords = [{ id: 'new', word: 'new-word', meaning: '新词库', bankId: 'bank-2', addTime: 1, reviewCount: 0, nextReviewTime: 1 }]
  const state = { currentBankId: ref('bank-1'), customReviewWords: ref<any[] | null>(null) }
  const store = {
    __state: state,
    isLoading: false,
    get customReviewWords() { return state.customReviewWords.value },
    get currentBankId() { return state.currentBankId.value },
    get words() { return state.currentBankId.value === 'bank-1' ? oldWords : newWords },
    get allWords() { return [...oldWords, ...newWords] },
    get reviewWords() { return state.customReviewWords.value ?? this.words },
    setCustomReviewWords: vi.fn((next: any[] | null) => { state.customReviewWords.value = next }),
    updateWord: vi.fn(),
    markAsRemembered: vi.fn(),
    markAsForgotten: vi.fn(),
    deleteWord: vi.fn(),
  }
  return { useMobileWords: () => store, snapshotReviewState: (word: any) => ({ ...word }) }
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
    const store = useMobileWords() as any
    store.__state.currentBankId.value = 'bank-1'
    store.__state.customReviewWords.value = null
    vi.stubGlobal('uni', {
      getStorageSync: vi.fn(() => null),
      setStorageSync: vi.fn(),
      removeStorageSync: vi.fn(),
      showToast: vi.fn(),
      showModal: vi.fn(),
      showActionSheet: vi.fn(),
      redirectTo: vi.fn(),
      navigateBack: vi.fn(),
      switchTab: vi.fn(),
      navigateTo: vi.fn(),
    })
  })

  afterEach(() => {
    vi.clearAllMocks()
    vi.unstubAllGlobals()
    lifecycle.show = undefined
    lifecycle.unload = undefined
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

  it('复习页只有忘记/认识两个主按钮，下划不会把单词设为 Lv12', async () => {
    const store = useMobileWords() as any
    const wrapper = mount(ReviewPage, {
      global: {
        mixins: [{ computed: { themeClass: () => '' } }],
        stubs: { AppBackground: true, LevelUpFloat: true, SharePreview: true },
      },
    })
    await nextTick()
    expect(wrapper.findAll('.action-buttons button').map((btn) => btn.text())).toEqual(['忘记', '认识'])
    expect(wrapper.find('.review-area').text()).not.toContain('下划')

    const card = wrapper.find('.review-card')
    await card.trigger('touchstart', { touches: [{ clientX: 10, clientY: 20 }] })
    await card.trigger('touchmove', { touches: [{ clientX: 10, clientY: 220 }] })
    await card.trigger('touchend', { changedTouches: [{ clientX: 10, clientY: 220 }] })
    expect(store.updateWord).not.toHaveBeenCalled()
  })

  it('「更多」里的已记完经二次确认后才写入', async () => {
    const store = useMobileWords() as any
    let sheetSuccess: ((res: { tapIndex: number }) => void) | undefined
    let modalSuccess: ((res: { confirm: boolean }) => void) | undefined
    vi.mocked(uni.showActionSheet).mockImplementation(((opts: any) => { sheetSuccess = opts.success }) as any)
    vi.mocked(uni.showModal).mockImplementation(((opts: any) => { modalSuccess = opts.success }) as any)
    const wrapper = mount(ReviewPage, {
      global: {
        mixins: [{ computed: { themeClass: () => '' } }],
        stubs: { AppBackground: true, LevelUpFloat: true, SharePreview: true },
      },
    })
    await nextTick()
    await wrapper.find('.more-btn').trigger('click')
    sheetSuccess!({ tapIndex: 2 })
    expect(uni.showModal).toHaveBeenCalledWith(expect.objectContaining({ title: '标记为已记完？' }))
    expect(store.updateWord).not.toHaveBeenCalled()
    modalSuccess!({ confirm: true })
    expect(store.updateWord).toHaveBeenCalledWith('old', expect.objectContaining({ remembered: true, level: 12 }))
  })

  it('自定义复习中途卸载/返回只清筛选指针，不删除常规会话快照', async () => {
    const store = useMobileWords() as any
    store.__state.customReviewWords.value = [
      { id: 'c1', word: 'custom-one', meaning: '自定义', bankId: 'bank-1', addTime: 1, reviewCount: 0, nextReviewTime: Date.now() + 999999 },
    ]
    const wrapper = mount(ReviewPage, {
      global: {
        mixins: [{ computed: { themeClass: () => '' } }],
        stubs: { AppBackground: true, LevelUpFloat: true, SharePreview: true },
      },
    })
    await nextTick()
    expect(wrapper.find('.word-text').text()).toBe('custom-one')

    lifecycle.unload?.()
    expect(store.customReviewWords).toBeNull()
    expect(uni.removeStorageSync).not.toHaveBeenCalledWith('mobile_review_session')

    store.__state.customReviewWords.value = [
      { id: 'c2', word: 'custom-two', meaning: '自定义2', bankId: 'bank-1', addTime: 1, reviewCount: 0, nextReviewTime: Date.now() + 999999 },
    ]
    wrapper.unmount()
    expect(store.customReviewWords).toBeNull()
    expect(uni.removeStorageSync).not.toHaveBeenCalledWith('mobile_review_session')
  })

  it('自定义复习最后一张判定后清理筛选指针，保留常规快照；返回后不再劫持', async () => {
    const store = useMobileWords() as any
    store.__state.customReviewWords.value = [
      { id: 'c1', word: 'custom-only', meaning: '唯一自定义词', bankId: 'bank-1', addTime: 1, reviewCount: 0, nextReviewTime: Date.now() + 999999 },
    ]
    vi.mocked(uni.getStorageSync).mockImplementation(((key: string) =>
      key === 'mobile_review_session'
        ? { bankId: 'bank-1', isCustom: false, wordIds: ['old'], currentIndex: 0, rememberCount: 0, forgetCount: 0, isFlipped: false, updatedAt: 1 }
        : null) as any)

    const wrapper = mount(ReviewPage, {
      global: {
        mixins: [{ computed: { themeClass: () => '' } }],
        stubs: { AppBackground: true, LevelUpFloat: true, SharePreview: true },
      },
    })
    await nextTick()
    expect(wrapper.find('.word-text').text()).toBe('custom-only')
    await wrapper.find('.btn-remember').trigger('click')
    await nextTick()
    expect(store.customReviewWords).toBeNull()
    expect(uni.removeStorageSync).not.toHaveBeenCalledWith('mobile_review_session')

    await wrapper.find('.btn-done').trigger('click')
    expect(store.customReviewWords).toBeNull()
    wrapper.unmount()
  })

  it('自定义指针被外部清理后再 onShow，会话恢复为常规待复习列表', async () => {
    const store = useMobileWords() as any
    store.__state.customReviewWords.value = [
      { id: 'c1', word: 'custom-one', meaning: '自定义', bankId: 'bank-1', addTime: 1, reviewCount: 0, nextReviewTime: Date.now() + 999999 },
    ]
    const wrapper = mount(ReviewPage, {
      global: {
        mixins: [{ computed: { themeClass: () => '' } }],
        stubs: { AppBackground: true, LevelUpFloat: true, SharePreview: true },
      },
    })
    await nextTick()
    expect(wrapper.find('.word-text').text()).toBe('custom-one')

    store.setCustomReviewWords(null)
    lifecycle.show?.()
    await nextTick()
    expect(wrapper.find('.word-text').text()).toBe('old-word')
    wrapper.unmount()
  })
})
