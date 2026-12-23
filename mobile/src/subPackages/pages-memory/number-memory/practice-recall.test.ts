// @vitest-environment jsdom
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'

const loadOptions = { value: { mode: 'entries', entryId: 'e1' } as Record<string, string> }
const unloadCallbacks: Array<() => void> = []
const rateEntry = vi.fn()
const rateAssociation = vi.fn()
const openPageMock = vi.fn()

const mockStore = {
  entries: [{ _id: 'e1', title: '测试号码', numbers: '13912345678', tags: [], mnemonic: '蜡烛照亮三角' }] as any[],
  associations: [] as any[],
  dueEntries: [] as any[],
  getAssociation: (num: string) => mockStore.associations.find(a => a.number === num),
  rateEntry,
  rateAssociation,
  load: vi.fn(),
}

vi.mock('@dcloudio/uni-app', () => ({
  onLoad: (cb: (opt: any) => void) => cb(loadOptions.value),
  onUnload: (cb: () => void) => { unloadCallbacks.push(cb) },
  onShow: () => {},
}))
vi.mock('../../../stores/useNumberMemory', () => ({
  useNumberMemory: () => mockStore,
}))
vi.mock('@/utils/navigation', () => ({
  openPage: (...args: any[]) => openPageMock(...args),
}))

import Practice from './practice.vue'

function mountPractice() {
  return mount(Practice, { global: { stubs: { AppBackground: true }, config: { globalProperties: { themeClass: '' } } } })
}

describe('practice.vue 实战输入判分', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    loadOptions.value = { mode: 'entries', entryId: 'e1' }
    unloadCallbacks.length = 0
    mockStore.associations = []
    mockStore.entries = [{ _id: 'e1', title: '测试号码', numbers: '13912345678', tags: [], mnemonic: '蜡烛照亮三角' }]
    mockStore.dueEntries = []
    rateEntry.mockClear()
    rateAssociation.mockClear()
    openPageMock.mockClear()
    vi.stubGlobal('uni', { vibrateShort: vi.fn(), navigateBack: vi.fn(), showToast: vi.fn() })
  })

  afterEach(() => {
    vi.useRealTimers()
    vi.unstubAllGlobals()
  })

  it('输入完整数字后自动判对错并结算一次，不再只依赖自评按钮', async () => {
    const wrapper = mountPractice()
    await flushPromises()

    const input = wrapper.find('input.entry-recall-input')
    expect(input.exists()).toBe(true)
    expect(wrapper.find('.rate-bar').exists()).toBe(false)
    await input.setValue('13912345678')
    const submit = wrapper.findAll('button').find(b => b.text().includes('提交答案'))!
    await submit.trigger('click')
    await submit.trigger('click')
    await flushPromises()

    expect(wrapper.text()).toContain('回答正确')
    expect(rateEntry).toHaveBeenCalledTimes(1)
    expect(rateEntry).toHaveBeenCalledWith('e1', true)
  })

  it('choice 无可用数字桩时显示原因、添加桩与返回空态，不再空白', async () => {
    loadOptions.value = { mode: 'choice', range: 'double' }
    mockStore.associations = []
    const wrapper = mountPractice()
    await flushPromises()

    const empty = wrapper.find('.quiz-empty')
    expect(empty.exists()).toBe(true)
    expect(empty.text()).toContain('这个范围还没有可练的数字桩')
    expect(empty.text()).toContain('先添加数字桩')
    expect(wrapper.find('.choice-card').exists()).toBe(false)

    const addBtn = empty.findAll('button').find(b => b.text() === '添加数字桩')!
    await addBtn.trigger('click')
    expect(openPageMock).toHaveBeenCalledWith(expect.stringContaining('peg-edit'))

    const backBtn = empty.findAll('button').find(b => b.text() === '返回')!
    await backBtn.trigger('click')
    expect(uni.navigateBack).toHaveBeenCalledTimes(1)
  })

  it('choice 答对后的延时推进在卸载或 onUnload 后不再触发，手动返回也不二次推进', async () => {
    vi.useFakeTimers()
    loadOptions.value = { mode: 'choice' }
    mockStore.associations = [
      { number: '00', description: '小树', type: 'text' },
      { number: '01', description: '蜡烛', type: 'text' },
      { number: '02', description: '鸭子', type: 'text' },
      { number: '03', description: '耳朵', type: 'text' },
    ]
    const wrapper = mountPractice()
    await flushPromises()
    const setupState: any = (wrapper.vm as any).$.setupState

    expect(setupState.asked.size).toBe(1)
    const currentNumber = wrapper.find('.choice-card .peg-number').text()
    const targetDesc = mockStore.associations.find(a => a.number === currentNumber)!.description
    const correctItem = wrapper.findAll('.choice-item').find(item => item.text() === targetDesc)!
    await correctItem.trigger('click')
    expect(correctItem.classes()).toContain('correct')

    unloadCallbacks.forEach(cb => cb())
    await wrapper.unmount()
    vi.advanceTimersByTime(1000)
    expect(rateAssociation).toHaveBeenCalledTimes(1)
    expect(setupState.asked.size).toBe(1)
  })

  it('choice 答对后用户切范围重抽，旧延时器不再多推进一题', async () => {
    vi.useFakeTimers()
    loadOptions.value = { mode: 'choice' }
    mockStore.associations = [
      { number: '00', description: '小树', type: 'text' },
      { number: '01', description: '蜡烛', type: 'text' },
      { number: '02', description: '鸭子', type: 'text' },
      { number: '03', description: '耳朵', type: 'text' },
    ]
    const wrapper = mountPractice()
    await flushPromises()
    const setupState: any = (wrapper.vm as any).$.setupState

    const currentNumber = wrapper.find('.choice-card .peg-number').text()
    const target = mockStore.associations.find(a => a.number === currentNumber)!
    const correctItem = wrapper.findAll('.choice-item').find(item => item.text() === target.description)!
    await correctItem.trigger('click')
    await wrapper.findAll('.range-chip')[0].trigger('click')
    expect(setupState.asked.size).toBe(1)
    const pegAfterSwitch = setupState.currentPeg.number
    vi.advanceTimersByTime(600)

    expect(setupState.asked.size).toBe(1)
    expect(setupState.currentPeg.number).toBe(pegAfterSwitch)
    wrapper.unmount()
  })
})
