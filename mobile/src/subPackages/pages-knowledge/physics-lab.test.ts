// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { mount } from '@vue/test-utils'
import { nextTick } from 'vue'
import CircuitAdventurePage from './physics-lab.vue'
import { getCircuitLevel } from './utils/physics/circuit-adventure'

const loadOptions = vi.hoisted(() => ({ current: {} as Record<string, any> }))

vi.mock('@dcloudio/uni-app', () => ({
  onLoad: (callback: (opt: any) => void) => callback(loadOptions.current),
  onUnload: vi.fn(),
}))
vi.mock('@/utils/stats', () => ({ trackEvent: vi.fn() }))
vi.mock('@/stores/useTheme', () => ({ useTheme: () => ({ isDark: false }) }))

const StageStub = {
  name: 'CircuitAdventureStage',
  template: '<view class="stage-stub" />',
  emits: ['toggle-switch'],
}

function mountPage(options: Record<string, any> = {}) {
  loadOptions.current = options
  return mount(CircuitAdventurePage, {
    global: {
      stubs: { slider: true, CircuitAdventureStage: StageStub },
      mixins: [{ computed: { themeClass: () => '' } }],
    },
  })
}

describe('physics-lab.vue 电路大冒险', () => {
  const storage = new Map<string, unknown>()

  beforeEach(() => {
    vi.useFakeTimers()
    storage.clear()
    vi.stubGlobal('uni', {
      getStorageSync: (key: string) => storage.get(key) ?? '',
      setStorageSync: (key: string, value: unknown) => { storage.set(key, value) },
      showToast: vi.fn(),
      vibrateShort: vi.fn(),
    })
  })

  afterEach(() => {
    vi.unstubAllGlobals()
    vi.useRealTimers()
  })

  it('默认是科学大冒险下的 8 关电路地图，单包时不显示方向切换栏，锁定关卡不能跳关', async () => {
    const wrapper = mountPage()
    expect(wrapper.text()).toContain('科学大冒险')
    expect(wrapper.text()).toContain('电路大冒险')
    expect(wrapper.find('.pack-tabs').exists()).toBe(false)
    expect(wrapper.findAll('.level-node')).toHaveLength(8)
    expect(wrapper.text()).toContain('0/24')
    expect(wrapper.text()).not.toContain('自由实验')
    expect(wrapper.text()).not.toContain('领取知识卡')
    expect(wrapper.text()).not.toContain('敬请期待')

    await wrapper.findAll('.level-node')[3].trigger('click')
    expect(uni.showToast).toHaveBeenCalledWith(expect.objectContaining({ title: '先通过前一关就能解锁' }))
    expect(wrapper.find('.stage-stub').exists()).toBe(false)
    wrapper.unmount()
  })

  it('点开关通关第一关后解锁第二关；问答关允许试错并记录扣星成绩', async () => {
    const wrapper = mountPage()
    await wrapper.find('.continue-btn').trigger('click')
    expect(wrapper.text()).toContain('第 1 关 · 点亮第一盏灯')

    await wrapper.find('.switch-btn').trigger('click')
    vi.advanceTimersByTime(900)
    await nextTick()
    expect(wrapper.find('.result-title').text()).toBe('第 1 关通过！')

    await wrapper.find('.result-card .primary-btn').trigger('click')
    expect(wrapper.text()).toContain('第 2 关 · 灯泡为什么罢工')

    const answerIndex = getCircuitLevel(2)!.answer!
    const wrongIndex = (answerIndex + 1) % 3
    await wrapper.findAll('.choice-card')[wrongIndex].trigger('click')
    expect(wrapper.text()).toContain('差一点，再试一次')
    await wrapper.findAll('.choice-card')[answerIndex].trigger('click')
    expect(wrapper.text()).toContain('答对啦')
    await wrapper.find('.feedback-box .primary-btn').trigger('click')
    vi.advanceTimersByTime(10)
    await nextTick()

    expect(wrapper.find('.result-title').text()).toBe('第 2 关通过！')
    const raw = storage.get('slowlyrecord_circuit_adventure_progress_v1') as string
    const saved = JSON.parse(raw)
    expect(saved[1]).toEqual({ stars: 3, bestScore: 300, plays: 1 })
    expect(saved[2]).toEqual({ stars: 2, bestScore: 200, plays: 1 })

    await wrapper.find('.text-btn').trigger('click')
    await nextTick()
    await wrapper.findAll('.level-node')[2].trigger('click')
    expect(wrapper.text()).toContain('第 3 关 · 电流表找位置')
    wrapper.unmount()
  })

  it('支持 ?pack=circuit 指定主题包，未知 pack 回退默认包且沿用原存档', async () => {
    storage.set('slowlyrecord_circuit_adventure_progress_v1', JSON.stringify({ 1: { stars: 3, bestScore: 300, plays: 1 } }))
    const wrapper = mountPage({ pack: 'circuit' })
    expect(wrapper.text()).toContain('电路大冒险')
    expect(wrapper.text()).toContain('3/24')
    expect(wrapper.text()).toContain('1/8')
    wrapper.unmount()

    const fallback = mountPage({ pack: 'chemistry-unknown' })
    expect(fallback.text()).toContain('电路大冒险')
    expect(fallback.text()).toContain('3/24')
    fallback.unmount()
  })

  it('深链目标未解锁时显示持续提示并可从推荐关卡开始；解锁后直接进入', async () => {
    const locked = mountPage({ simulationId: 'circuit-series' })
    expect(locked.find('.stage-stub').exists()).toBe(false)
    const notice = locked.find('[data-testid="adventure-target-notice"]')
    expect(notice.exists()).toBe(true)
    expect(notice.text()).toContain('第 7 关')
    expect(notice.text()).toContain('第 1–6 关')
    await locked.find('[data-testid="adventure-target-recommended"]').trigger('click')
    expect(locked.text()).toContain('第 1 关 · 点亮第一盏灯')
    locked.unmount()

    storage.set('slowlyrecord_circuit_adventure_progress_v1', JSON.stringify(
      Object.fromEntries(Array.from({ length: 6 }, (_, i) => [i + 1, { stars: 3, bestScore: 300, plays: 1 }])),
    ))
    const unlocked = mountPage({ simulationId: 'circuit-series' })
    expect(unlocked.text()).toContain('第 7 关 · 串联小分队')
    unlocked.unmount()

    const shortMap = mountPage({ simulationId: 'circuit-short' })
    expect(shortMap.find('[data-testid="adventure-target-notice"]').exists()).toBe(false)
    expect(shortMap.find('.stage-stub').exists()).toBe(false)
    shortMap.unmount()
  })

  it('兼容旧 presetId：电学映射复用 simulationId 规则，circuit-short 只回地图', async () => {
    const switchPage = mountPage({ presetId: 'circuit-switch' })
    expect(switchPage.text()).toContain('第 1 关 · 点亮第一盏灯')
    expect(switchPage.find('.stage-stub').exists()).toBe(true)
    switchPage.unmount()

    const shortPage = mountPage({ presetId: 'circuit-short' })
    expect(shortPage.find('.stage-stub').exists()).toBe(false)
    expect(shortPage.find('[data-testid="adventure-target-notice"]').exists()).toBe(false)
    expect(shortPage.findAll('.level-node')).toHaveLength(8)
    shortPage.unmount()

    const locked = mountPage({ presetId: 'circuit-series' })
    expect(locked.find('.stage-stub').exists()).toBe(false)
    expect(locked.find('[data-testid="adventure-target-notice"]').text()).toContain('第 7 关')
    locked.unmount()
  })

  it('旧 presetId 为光学/电磁或不支持项时显示持续说明，不冒充电路关卡', async () => {
    for (const presetId of ['optics-reflection', 'optics-lens', 'magnetism-bar', 'old-unknown-preset']) {
      const wrapper = mountPage({ presetId })
      await nextTick()
      vi.advanceTimersByTime(2000)
      await nextTick()
      expect(wrapper.find('.stage-stub').exists()).toBe(false)
      expect(wrapper.findAll('.level-node')).toHaveLength(8)
      const notice = wrapper.find('[data-testid="adventure-target-notice"]')
      expect(notice.exists()).toBe(true)
      expect(notice.text()).toContain(presetId)
      expect(wrapper.text()).toContain('0/24')
      wrapper.unmount()
    }
  })

  it('兼容旧 missionId：circuit-basic 进入第 1 关，未知 missionId 有提示且不崩溃、不伪造星级', async () => {
    const basic = mountPage({ missionId: 'circuit-basic' })
    expect(basic.text()).toContain('第 1 关 · 点亮第一盏灯')
    basic.unmount()

    const legacyRaw = JSON.stringify({ 'circuit-basic': { missionId: 'circuit-basic', startedAt: 100, completedAt: 200 } })
    storage.set('slowlyrecord_lab_missions_v1', legacyRaw)
    const withLegacy = mountPage({ missionId: 'circuit-basic' })
    expect(withLegacy.text()).toContain('第 1 关 · 点亮第一盏灯')
    expect(storage.get('slowlyrecord_lab_missions_v1')).toBe(legacyRaw)
    expect(storage.get('slowlyrecord_circuit_adventure_progress_v1')).toBeUndefined()
    withLegacy.unmount()

    const unknown = mountPage({ missionId: 'mission-not-exist' })
    await nextTick()
    expect(unknown.find('.stage-stub').exists()).toBe(false)
    expect(unknown.findAll('.level-node')).toHaveLength(8)
    const notice = unknown.find('[data-testid="adventure-target-notice"]')
    expect(notice.exists()).toBe(true)
    expect(notice.text()).toContain('mission-not-exist')
    expect(unknown.text()).toContain('0/24')
    unknown.unmount()
  })

  it('存档写入失败时提供重试与继续选项，返回地图不会丢掉内存进度', async () => {
    let failWrites = true
    const baseUni = (globalThis as any).uni
    ;(globalThis as any).uni = {
      ...baseUni,
      setStorageSync: (key: string, value: unknown) => {
        if (failWrites) throw new Error('quota')
        storage.set(key, value)
      },
    }
    const wrapper = mountPage()
    await wrapper.find('.continue-btn').trigger('click')
    await wrapper.find('.switch-btn').trigger('click')
    vi.advanceTimersByTime(900)
    await nextTick()

    expect(wrapper.find('[data-testid="adventure-save-error"]').exists()).toBe(true)
    await wrapper.find('[data-testid="adventure-save-retry"]').trigger('click')
    expect(wrapper.find('[data-testid="adventure-save-error"]').exists()).toBe(true)
    await wrapper.find('[data-testid="adventure-save-continue"]').trigger('click')
    const mapButtons = wrapper.findAll('button').filter(item => item.text().includes('返回地图'))
    await mapButtons[0].trigger('click')
    expect(wrapper.text()).toContain('3/24')
    expect(wrapper.findAll('.level-node')[1].text()).not.toContain('未解锁')

    failWrites = false
    await wrapper.findAll('.level-node')[1].trigger('click')
    await wrapper.findAll('.choice-card')[getCircuitLevel(2)!.answer!].trigger('click')
    await wrapper.find('.feedback-box .primary-btn').trigger('click')
    vi.advanceTimersByTime(20)
    await nextTick()
    expect(wrapper.find('[data-testid="adventure-save-error"]').exists()).toBe(false)
    wrapper.unmount()
  })
})
