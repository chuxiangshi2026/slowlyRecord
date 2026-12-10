// @vitest-environment jsdom
/**
 * 每日目标 store 测试。
 *
 * 覆盖：默认目标与进度累计、goal.complete 每日首次达标只上报一次、
 * 跨天自动重置并可再次达标、goal.set 仅可选档位变化时上报。
 * 时间固定，stats 打点为 mock。
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { useGoalStore, GOAL_OPTIONS, DEFAULT_DAILY_GOAL } from './goal'

const mocks = vi.hoisted(() => ({ trackEvent: vi.fn() }))
vi.mock('@/utils/stats', () => ({ trackEvent: mocks.trackEvent }))

describe('goal store 每日目标', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    vi.useFakeTimers()
    vi.setSystemTime(new Date(2026, 11, 10, 9, 0, 0))
    mocks.trackEvent.mockClear()
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  it('默认目标 10，作答累计今日完成数', () => {
    const store = useGoalStore()
    expect(store.dailyGoal).toBe(DEFAULT_DAILY_GOAL)
    expect(GOAL_OPTIONS).toEqual([5, 10, 20, 30])
    expect(store.todayCount).toBe(0)
    expect(store.reached).toBe(false)

    store.recordReviewAnswer('w1')
    store.recordReviewAnswer('w2')
    expect(store.todayCount).toBe(2)
    expect(store.reached).toBe(false)
  })

  it('同一单词同日重复作答只计一次（level 1 反复点「不认识」不刷高今日进度）', () => {
    const store = useGoalStore()
    store.recordReviewAnswer('w-repeat')
    store.recordReviewAnswer('w-repeat')
    store.recordReviewAnswer('w-repeat')

    expect(store.todayCount).toBe(1)
    expect(store.today.ids).toEqual(['w-repeat'])
    expect(store.reached).toBe(false)

    // 不同单词各计一次
    store.recordReviewAnswer('w-other')
    expect(store.todayCount).toBe(2)
  })

  it('goal.complete 每日首次达标只上报一次，之后继续作答不重复', () => {
    const store = useGoalStore()
    for (let i = 0; i < 10; i++) store.recordReviewAnswer(`w${i}`)

    expect(store.reached).toBe(true)
    expect(mocks.trackEvent).toHaveBeenCalledTimes(1)
    expect(mocks.trackEvent).toHaveBeenCalledWith('goal', 'complete', '10', 10)

    store.recordReviewAnswer('w-extra')
    store.recordReviewAnswer('w-extra-2')
    expect(mocks.trackEvent).toHaveBeenCalledTimes(1)
  })

  it('跨天自动重置计数，次日达标可再次上报', () => {
    const store = useGoalStore()
    for (let i = 0; i < 10; i++) store.recordReviewAnswer(`w${i}`)
    expect(mocks.trackEvent).toHaveBeenCalledTimes(1)

    vi.setSystemTime(new Date(2026, 11, 11, 9, 0, 0))
    expect(store.todayCount).toBe(0)
    expect(store.reached).toBe(false)

    // 跨天后同一单词 id 也可重新计数
    for (let i = 0; i < 10; i++) store.recordReviewAnswer(`w${i}`)
    expect(store.reached).toBe(true)
    expect(mocks.trackEvent).toHaveBeenCalledTimes(2)
  })

  it('goal.set 仅在可选档位变化时上报，非法档位与相同值忽略', () => {
    const store = useGoalStore()
    store.setDailyGoal(20)
    expect(store.dailyGoal).toBe(20)
    expect(mocks.trackEvent).toHaveBeenCalledWith('goal', 'set', '20')

    // 相同值不重复上报
    store.setDailyGoal(20)
    // 非可选档位被拒绝
    store.setDailyGoal(7)
    store.setDailyGoal(0)
    store.setDailyGoal(-5)
    expect(store.dailyGoal).toBe(20)
    expect(mocks.trackEvent).toHaveBeenCalledTimes(1)
  })

  it('修改目标后达标也只按当日首次上报一次', () => {
    const store = useGoalStore()
    store.setDailyGoal(5)
    for (let i = 0; i < 5; i++) store.recordReviewAnswer(`w${i}`)

    const completes = mocks.trackEvent.mock.calls.filter(c => c[1] === 'complete')
    expect(completes).toHaveLength(1)
    expect(completes[0]).toEqual(['goal', 'complete', '5', 5])

    // 当日再次作答不重复达标上报
    store.recordReviewAnswer('w-extra')
    expect(mocks.trackEvent.mock.calls.filter(c => c[1] === 'complete')).toHaveLength(1)
  })

  it('先累计后改小目标，跨过新目标也只报一次（当日未达标过才报）', () => {
    const store = useGoalStore()
    // 累计 6 词（目标 10，未达标）
    for (let i = 0; i < 6; i++) store.recordReviewAnswer(`w${i}`)
    expect(mocks.trackEvent.mock.calls.filter(c => c[1] === 'complete')).toHaveLength(0)

    // 改为 5 词后立即处于达标态；下一次作答触发首次达标上报
    store.setDailyGoal(5)
    store.recordReviewAnswer('w-extra')
    expect(mocks.trackEvent.mock.calls.filter(c => c[1] === 'complete')).toHaveLength(1)
    expect(store.reached).toBe(true)
  })
})
