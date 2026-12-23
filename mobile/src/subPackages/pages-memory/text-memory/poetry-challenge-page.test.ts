// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { mount } from '@vue/test-utils'
import PoetryChallengePage from './poetry-challenge.vue'
import TextPracticeNav from './components/TextPracticeNav.vue'

const unloadCallbacks: Array<() => void> = []

vi.mock('@dcloudio/uni-app', () => ({
  onLoad: (callback: (opt?: any) => void) => callback({ id: 'a1' }),
  onUnload: (callback: () => void) => { unloadCallbacks.push(callback) },
}))

const textStore = vi.hoisted(() => ({ rateArticle: vi.fn() }))

vi.mock('@/stores/useTextMemory', () => ({
  useTextMemory: () => ({
    articles: [{ _id: 'a1', title: '静夜思', author: '李白', content: '床前明月光，疑是地上霜。举头望明月，低头思故乡。' }],
    load: vi.fn(),
    rateArticle: textStore.rateArticle,
  }),
}))

describe('诗词闯关页与练习切换条', () => {
  beforeEach(() => {
    unloadCallbacks.length = 0
    vi.stubGlobal('uni', {
      vibrateShort: vi.fn(),
      showToast: vi.fn(),
      navigateBack: vi.fn(),
      redirectTo: vi.fn(),
      navigateTo: vi.fn(),
    })
  })

  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('默认进入诗句选择，作答后给出反馈并支持切换点字成句', async () => {
    const wrapper = mount(PoetryChallengePage, {
      global: {
        mixins: [{ computed: { themeClass: () => '' } }],
        stubs: { TextPracticeNav: true },
      },
    })
    expect(wrapper.find('.q-prompt').exists()).toBe(true)
    expect(wrapper.findAll('.opt-card')).toHaveLength(4)

    const setupState: any = (wrapper.vm as any).$.setupState
    const answerIndex = setupState.currentChoice.answerIndex as number
    const wrongIndex = (answerIndex + 1) % 4
    const dimIndex = (answerIndex + 2) % 4
    await wrapper.findAll('.opt-card')[wrongIndex].trigger('click')
    expect(wrapper.find('.feedback-box').exists()).toBe(true)
    expect(wrapper.find('.feedback-box').classes()).toContain('bad')

    const cards = wrapper.findAll('.opt-card')
    expect(cards[answerIndex].classes()).toContain('correct')
    expect(cards[answerIndex].classes()).not.toContain('wrong')
    expect(cards[answerIndex].classes()).not.toContain('dim')
    expect(cards[answerIndex].find('.opt-mark').text()).toBe('✓')
    expect(cards[answerIndex].find('.opt-mark.wrong').exists()).toBe(false)

    expect(cards[wrongIndex].classes()).toContain('wrong')
    expect(cards[wrongIndex].classes()).not.toContain('correct')
    expect(cards[wrongIndex].find('.opt-mark.wrong').text()).toBe('✗')

    expect(cards[dimIndex].classes()).toContain('dim')
    expect(cards[dimIndex].classes()).not.toContain('correct')
    expect(cards[dimIndex].classes()).not.toContain('wrong')
    expect(cards[dimIndex].find('.opt-mark').exists()).toBe(false)

    const modeItems = wrapper.findAll('.mode-item')
    expect(modeItems.length).toBe(2)
    await modeItems[1].trigger('click')
    expect(wrapper.findAll('.char-slot').length).toBeGreaterThanOrEqual(3)
    expect(wrapper.findAll('.tile-btn').length).toBe(wrapper.findAll('.char-slot').length)
    wrapper.unmount()
  })

  it('顶部练习条切换到其他练习方式时使用 redirectTo 替换当前练习页', async () => {
    const wrapper = mount(TextPracticeNav, { props: { articleId: 'a 1', current: 'recall' } })
    const tabs = wrapper.findAll('.practice-tab')
    expect(tabs.map(t => t.text())).toEqual(['遮挡', '填空', '闯关', '默写'])
    await tabs[2].trigger('click')
    expect(uni.redirectTo).toHaveBeenCalledWith(expect.objectContaining({
      url: '/subPackages/pages-memory/text-memory/poetry-challenge?id=a%201',
    }))
    await tabs[0].trigger('click')
    expect(uni.redirectTo).toHaveBeenCalledTimes(1)
    wrapper.unmount()
  })
  it('点字成句目标字被占在其它错误槽位时，提示逐次推进直至拼对而不卡死', async () => {
    const wrapper = mount(PoetryChallengePage, {
      global: { stubs: { TextPracticeNav: true }, mixins: [{ computed: { themeClass: () => '' } }] },
    })
    await wrapper.findAll('.mode-item')[1].trigger('click')

    const setupState: any = (wrapper.vm as any).$.setupState
    const puzzle = setupState.currentPuzzle
    const answer: string[] = puzzle.answerChars
    // 循环左移答案填槽（含重复字也无妨），构造大量错位排列
    const used = new Set<number>()
    for (let i = 0; i < answer.length; i++) {
      const want = answer[(i + 1) % answer.length]
      const tile = puzzle.pool.find((t: { id: number; char: string }) => t.char === want && !used.has(t.id))
      expect(tile).toBeTruthy()
      used.add(tile.id)
      const btnIndex = puzzle.pool.findIndex((t: { id: number }) => t.id === tile.id)
      await wrapper.findAll('.tile-btn')[btnIndex].trigger('click')
    }

    for (let step = 0; step < answer.length && setupState.puzzleResult !== 'correct'; step++) {
      const hintBtn = wrapper.findAll('.mini-btn')[0]
      await hintBtn.trigger('click')
    }
    expect(setupState.puzzleResult).toBe('correct')
    const rendered = wrapper.findAll('.char-slot').map(el => el.text()).join('')
    expect(rendered).toBe(answer.join(''))
    expect(wrapper.find('.sum-stars').exists()).toBe(false)
    wrapper.unmount()
  })

  it('自评按钮连续点击只写一次复习记录并只返回一次', async () => {
    vi.useFakeTimers()
    try {
      textStore.rateArticle.mockClear()
      const wrapper = mount(PoetryChallengePage, {
        global: { stubs: { TextPracticeNav: true }, mixins: [{ computed: { themeClass: () => '' } }] },
      })
      const setupState: any = (wrapper.vm as any).$.setupState
      setupState.phase = 'done'
      await wrapper.vm.$nextTick()

      await wrapper.findAll('.rate-btn')[1].trigger('click')
      await wrapper.findAll('.rate-btn')[0].trigger('click')
      vi.advanceTimersByTime(600)

      expect(textStore.rateArticle).toHaveBeenCalledTimes(1)
      expect(uni.navigateBack).toHaveBeenCalledTimes(1)
      wrapper.unmount()
    } finally {
      vi.useRealTimers()
    }
  })

  it('自评后用户手动返回或页面卸载/onUnload，延时定时器被清理不再二次 navigateBack', async () => {
    vi.useFakeTimers()
    try {
      const manual = mount(PoetryChallengePage, {
        global: { stubs: { TextPracticeNav: true }, mixins: [{ computed: { themeClass: () => '' } }] },
      })
      const manualState: any = (manual.vm as any).$.setupState
      manualState.phase = 'done'
      await manual.vm.$nextTick()
      await manual.findAll('.rate-btn')[1].trigger('click')
      manualState.goBack()
      vi.advanceTimersByTime(1000)
      expect(uni.navigateBack).toHaveBeenCalledTimes(1)
      manual.unmount()

      vi.mocked(uni.navigateBack).mockClear()
      const unmounted = mount(PoetryChallengePage, {
        global: { stubs: { TextPracticeNav: true }, mixins: [{ computed: { themeClass: () => '' } }] },
      })
      const unmountState: any = (unmounted.vm as any).$.setupState
      unmountState.phase = 'done'
      await unmounted.vm.$nextTick()
      await unmounted.findAll('.rate-btn')[1].trigger('click')
      unmounted.unmount()
      vi.advanceTimersByTime(1000)
      expect(uni.navigateBack).not.toHaveBeenCalled()

      const unloaded = mount(PoetryChallengePage, {
        global: { stubs: { TextPracticeNav: true }, mixins: [{ computed: { themeClass: () => '' } }] },
      })
      const unloadState: any = (unloaded.vm as any).$.setupState
      unloadState.phase = 'done'
      await unloaded.vm.$nextTick()
      await unloaded.findAll('.rate-btn')[1].trigger('click')
      unloadCallbacks.forEach(cb => cb())
      vi.advanceTimersByTime(1000)
      expect(uni.navigateBack).not.toHaveBeenCalled()
      unloaded.unmount()
    } finally {
      vi.useRealTimers()
    }
  })
})
