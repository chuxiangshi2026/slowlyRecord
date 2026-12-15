// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import OnboardingPage from './onboarding.vue'
import { useMobileWords } from '@/stores/useMobileWords'

vi.mock('@/stores/useMobileWords', () => {
  const store = {
    loadWords: vi.fn(async () => {}),
    setBankSource: vi.fn(),
    importWords: vi.fn(),
    setImportProgress: vi.fn(),
  }
  return { useMobileWords: () => store }
})

vi.mock('@/utils/wordbank-import-target', () => ({
  askImportTargetBank: vi.fn(async () => 'default'),
}))

describe('首次引导导入', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    vi.stubGlobal('uni', {
      getStorageSync: vi.fn(() => null),
      setStorageSync: vi.fn(),
      showToast: vi.fn(),
      switchTab: vi.fn(),
    })
  })

  afterEach(() => {
    vi.clearAllMocks()
    vi.clearAllTimers()
    vi.useRealTimers()
    vi.unstubAllGlobals()
  })

  it('写库失败时提示失败，不写导入进度也不进入首页', async () => {
    const store = useMobileWords() as any
    store.importWords.mockResolvedValue({ success: false, message: '词库写入失败', imported: [] })
    const wrapper = mount(OnboardingPage, {
      global: {
        mixins: [{ computed: { themeClass: () => '' } }],
        stubs: {
          AppBackground: true,
          swiper: { template: '<div><slot /></div>' },
          'swiper-item': { template: '<div><slot /></div>' },
          'scroll-view': { template: '<div><slot /></div>' },
        },
      },
    })

    await wrapper.findAll('.start-card')[0].trigger('click')
    await flushPromises()

    expect(uni.showToast).toHaveBeenCalledWith({ title: '词库写入失败', icon: 'none' })
    expect(store.setImportProgress).not.toHaveBeenCalled()
    expect(uni.switchTab).not.toHaveBeenCalled()
  })
})
