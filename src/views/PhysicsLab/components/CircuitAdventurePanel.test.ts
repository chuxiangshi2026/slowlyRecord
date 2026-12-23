// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { mount } from '@vue/test-utils'
import { nextTick } from 'vue'
import CircuitAdventurePanel from './CircuitAdventurePanel.vue'
import { getCircuitLevel } from '@/utils/physics/science-adventure-shared'

const trackEvent = vi.hoisted(() => vi.fn())
vi.mock('@/utils/stats', () => ({ trackEvent }))

const KEY = 'slowlyrecord_circuit_adventure_progress_v1'

async function passFirstLevel(wrapper: ReturnType<typeof mount>) {
  await wrapper.find('[data-testid="adv-level-1"]').trigger('click')
  await wrapper.find('[data-testid="adv-stage-switch"]').trigger('click')
  vi.advanceTimersByTime(700)
  await nextTick()
}

describe('桌面电路大冒险', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    localStorage.clear()
    trackEvent.mockClear()
  })

  afterEach(() => {
    vi.restoreAllMocks()
    vi.useRealTimers()
  })

  it('按顺序解锁，问答关扣星并持久化；重玩不降低最高成绩', async () => {
    const wrapper = mount(CircuitAdventurePanel)
    expect(wrapper.findAll('.level-card')).toHaveLength(8)
    expect(wrapper.find('[data-testid="adv-level-2"]').attributes('data-locked')).toBe('true')
    await wrapper.find('[data-testid="adv-level-2"]').trigger('click')
    expect(wrapper.find('[data-testid="adv-play"]').exists()).toBe(false)

    await passFirstLevel(wrapper)
    expect(wrapper.find('[data-testid="adv-clear"]').exists()).toBe(true)
    expect(JSON.parse(localStorage.getItem(KEY)!)[1]).toEqual({ stars: 3, bestScore: 300, plays: 1 })

    await wrapper.find('[data-testid="adv-next-level"]').trigger('click')
    const correctIndex = getCircuitLevel(2)?.answer ?? 0
    const wrongIndex = (correctIndex + 1) % (getCircuitLevel(2)?.options?.length ?? 3)
    await wrapper.find(`[data-testid="adv-choice-${wrongIndex}"]`).trigger('click')
    await wrapper.find(`[data-testid="adv-choice-${correctIndex}"]`).trigger('click')
    await wrapper.find('[data-testid="adv-complete-choice"]').trigger('click')
    vi.advanceTimersByTime(300)
    await nextTick()
    const saved = JSON.parse(localStorage.getItem(KEY)!)
    expect(saved[2]).toEqual({ stars: 2, bestScore: 200, plays: 1 })
    expect(trackEvent).toHaveBeenCalledWith('circuit_adventure', 'complete', '2', 2)

    await wrapper.find('[data-testid="adv-result-map"]').trigger('click')
    expect(wrapper.find('[data-testid="adv-level-3"]').attributes('data-locked')).toBe('false')
    wrapper.unmount()

    const replay = mount(CircuitAdventurePanel)
    await passFirstLevel(replay)
    expect(JSON.parse(localStorage.getItem(KEY)!)[1]).toEqual({ stars: 3, bestScore: 300, plays: 2 })
    replay.unmount()
  })

  it('initialLevel 处理解锁、锁定与动态前置条件', async () => {
    localStorage.setItem(KEY, JSON.stringify(
      Object.fromEntries(Array.from({ length: 6 }, (_, i) => [i + 1, { stars: 3, bestScore: 300, plays: 1 }])),
    ))
    const direct = mount(CircuitAdventurePanel, { props: { initialLevel: 7 } })
    expect(direct.text()).toContain('第 7 关 · 串联小分队')
    direct.unmount()

    const locked = mount(CircuitAdventurePanel, { props: { initialLevel: 8 } })
    const notice = locked.find('[data-testid="adv-target-notice"]')
    expect(notice.text()).toContain('第 8 关')
    expect(notice.text()).toContain('第 1–7 关')
    await locked.find('[data-testid="adv-target-recommended"]').trigger('click')
    expect(locked.find('[data-testid="adv-goal"]').text()).toContain('第 7 关')
    locked.unmount()
  })

  it('localStorage 写入失败时展示重试，成功后保留成绩且不清空', async () => {
    const spy = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('quota')
    })
    const wrapper = mount(CircuitAdventurePanel)
    await passFirstLevel(wrapper)
    expect(wrapper.find('[data-testid="adv-save-error"]').exists()).toBe(true)

    spy.mockRestore()
    await wrapper.find('[data-testid="adv-save-retry"]').trigger('click')
    expect(wrapper.find('[data-testid="adv-save-error"]').exists()).toBe(false)
    expect(JSON.parse(localStorage.getItem(KEY)!)[1].stars).toBe(3)
    wrapper.unmount()
  })

  it('坏存档安全回退，旧有效进度完整保留', () => {
    localStorage.setItem(KEY, '{broken')
    const bad = mount(CircuitAdventurePanel)
    expect(bad.text()).toContain('0/24')
    bad.unmount()

    localStorage.setItem(KEY, JSON.stringify({ 1: { stars: 2, bestScore: 200, plays: 4 } }))
    const valid = mount(CircuitAdventurePanel)
    expect(valid.text()).toContain('2/24')
    expect(valid.find('[data-testid="adv-level-2"]').attributes('data-locked')).toBe('false')
    valid.unmount()
  })
})
