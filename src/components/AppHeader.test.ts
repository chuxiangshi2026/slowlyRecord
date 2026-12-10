// @vitest-environment jsdom
/**
 * AppHeader 每日目标入口与达标鼓励测试。
 *
 * 覆盖：目标 chip 是原生 button（Tab 可达）、点击打开 dropdown 菜单展示并修改目标（与复习完成态
 * 共用 goal store 与 GOAL_OPTIONS）、达标鼓励与「已连续打卡」弹窗去重、应用启动 300ms 内不补弹。
 * el-dropdown 弹层基于 el-popper，在 jsdom 需要 ResizeObserver 桩。
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import ElementPlus, { ElMessage } from 'element-plus'
import AppHeader from './AppHeader.vue'
import { useGoalStore } from '@/stores/goal'
import { useSigninStore } from '@/stores/signin'
import { GOAL_OPTIONS } from '@/stores/goal'

const mocks = vi.hoisted(() => ({ trackEvent: vi.fn() }))
vi.mock('@/utils/stats', () => ({ trackEvent: mocks.trackEvent }))

// 固定路由：单词页（不触发 pageSummary 的懒加载分支）
vi.mock('vue-router', () => ({
  useRoute: () => ({ name: 'word', path: '/word', query: {}, meta: { title: '单词' } }),
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), back: vi.fn() }),
}))

class ResizeObserverStub {
  observe() {}
  unobserve() {}
  disconnect() {}
}

function mountHeader() {
  return mount(AppHeader, {
    attachTo: document.body,
    global: { plugins: [ElementPlus] },
  })
}

describe('AppHeader 每日目标入口（dropdown）', () => {
  beforeEach(() => {
    vi.stubGlobal('ResizeObserver', ResizeObserverStub)
    setActivePinia(createPinia())
    localStorage.clear()
    mocks.trackEvent.mockClear()
  })

  afterEach(() => {
    document.body.innerHTML = ''
    vi.unstubAllGlobals()
  })

  it('目标 chip 渲染为原生 button：Tab 可达、默认 aria-expanded=false', () => {
    const wrapper = mountHeader()
    const chip = wrapper.find('button.goal-chip')

    expect(chip.exists()).toBe(true)
    expect(chip.attributes('aria-expanded')).toBe('false')
    expect(chip.attributes('aria-label')).toContain('每日目标')
    expect(chip.text()).toContain('0/10')
    wrapper.unmount()
  })

  it('点击 chip 打开目标菜单，展示全部目标档位与今日进度', async () => {
    const wrapper = mountHeader()
    await wrapper.find('button.goal-chip').trigger('click')
    await flushPromises()

    const popper = document.querySelector('.el-popper')
    expect(popper).toBeTruthy()
    const optionTexts = Array.from(popper!.querySelectorAll('.el-dropdown-menu__item')).map(b => b.textContent?.trim())
    expect(optionTexts).toEqual(GOAL_OPTIONS.map(g => `${g} 词`))
    expect(popper!.textContent).toContain('今日 0/10')
    // 打开后 aria-expanded 同步为 true（visible-change 在弹层展开后异步发出，轮询等待）
    await vi.waitFor(() => {
      expect(wrapper.find('button.goal-chip').attributes('aria-expanded')).toBe('true')
    })
    wrapper.unmount()
  })

  it('在目标菜单中选择档位即修改每日目标并埋点 goal.set，当前档位高亮', async () => {
    const wrapper = mountHeader()
    const goalStore = useGoalStore()
    await wrapper.find('button.goal-chip').trigger('click')
    await flushPromises()

    const option = Array.from(document.querySelectorAll('.el-dropdown-menu__item'))
      .find(b => b.textContent?.trim() === '20 词') as HTMLElement
    option.click()
    await flushPromises()

    expect(goalStore.dailyGoal).toBe(20)
    expect(mocks.trackEvent).toHaveBeenCalledWith('goal', 'set', '20')
    // 当前档位高亮
    const active = document.querySelector('.el-dropdown-menu__item.is-active')
    expect(active?.textContent?.trim()).toBe('20 词')
    wrapper.unmount()
  })
})

describe('AppHeader 达标鼓励与打卡弹窗去重', () => {
  let successSpy: ReturnType<typeof vi.spyOn>

  beforeEach(() => {
    vi.stubGlobal('ResizeObserver', ResizeObserverStub)
    vi.useFakeTimers()
    setActivePinia(createPinia())
    localStorage.clear()
    successSpy = vi.spyOn(ElMessage, 'success').mockImplementation(() => ({}) as any)
  })

  afterEach(() => {
    vi.useRealTimers()
    document.body.innerHTML = ''
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
  })

  it('同一轮作答里打卡+达标只弹一次（合并消息含连续天数）', async () => {
    const wrapper = mountHeader()
    await vi.advanceTimersByTimeAsync(400) // headerMounted
    const signinStore = useSigninStore()
    signinStore.loadRecords()
    const goalStore = useGoalStore()

    // 模拟一次复习作答的完整副作用：先签到（words store 行为）再累计目标
    signinStore.signToday()
    for (let i = 0; i < 10; i++) goalStore.recordReviewAnswer(`w${i}`)
    await flushPromises()

    expect(successSpy).toHaveBeenCalledTimes(1)
    const message = String(successSpy.mock.calls[0][0])
    expect(message).toContain('今日目标达成')
    expect(message).toContain('连续打卡')
    wrapper.unmount()
  })

  it('先打卡弹出 streak 提示后，达标时再弹一次目标达成（不重复 streak 文案）', async () => {
    const wrapper = mountHeader()
    await vi.advanceTimersByTimeAsync(400)
    const signinStore = useSigninStore()
    signinStore.loadRecords()
    const goalStore = useGoalStore()

    signinStore.signToday()
    await flushPromises()
    expect(successSpy).toHaveBeenCalledTimes(1)
    expect(String(successSpy.mock.calls[0][0])).toContain('已连续打卡')

    for (let i = 0; i < 10; i++) goalStore.recordReviewAnswer(`w${i}`)
    await flushPromises()

    expect(successSpy).toHaveBeenCalledTimes(2)
    const second = String(successSpy.mock.calls[1][0])
    expect(second).toContain('今日目标达成')
    expect(second).not.toContain('已连续打卡')
    wrapper.unmount()
  })

  it('应用启动 300ms 内已有的打卡/达标状态不补弹', async () => {
    const wrapper = mountHeader()
    const signinStore = useSigninStore()
    signinStore.loadRecords()
    const goalStore = useGoalStore()

    signinStore.signToday()
    for (let i = 0; i < 10; i++) goalStore.recordReviewAnswer(`w${i}`)
    await flushPromises()
    await vi.advanceTimersByTimeAsync(400)

    expect(successSpy).not.toHaveBeenCalled()
    wrapper.unmount()
  })
})
