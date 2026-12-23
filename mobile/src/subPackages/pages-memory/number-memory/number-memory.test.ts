// @vitest-environment jsdom
import { describe, it, expect, beforeEach, vi } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'

const storeMock = {
  associations: [{ number: '01', description: '小树' }],
  entries: [{ _id: 'e1', title: '示例号码', numbers: '13912345678', tags: ['示例'], mnemonic: '小树顶起三角架' }],
  dueEntries: [{ _id: 'e1', title: '示例号码', numbers: '13912345678', tags: [] }],
  get associationCount() { return this.associations.length },
  get totalEntries() { return this.entries.length },
  get sortedEntries() { return this.entries },
  hasAssociation: () => true,
  getAssociation: () => undefined,
  isEntryDue: () => true,
  setAssociation: vi.fn(),
  setAssociations: vi.fn((_inputs: Array<{ number: string; description: string; source: string }>): boolean => true),
  persistError: false,
  deleteEntry: vi.fn(),
  load: vi.fn(),
}

vi.mock('@dcloudio/uni-app', () => ({ onShow: (cb: () => void) => cb() }))
vi.mock('../../../stores/useNumberMemory', () => ({ useNumberMemory: () => storeMock }))

import NumberMemoryPage from './number-memory.vue'

describe('小程序数字记忆今天页', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    storeMock.associations = [{ number: '01', description: '小树' }]
    storeMock.persistError = false
    storeMock.setAssociations.mockReset().mockImplementation(() => true)
    storeMock.setAssociation.mockClear()
    vi.stubGlobal('uni', {
      getStorageSync: () => '1',
      setStorageSync: vi.fn(),
      navigateTo: vi.fn(),
      showToast: vi.fn(),
      showModal: vi.fn(),
    })
  })

  it('默认进入今天页，展示完整示例桩链与四步路径', async () => {
    const wrapper = mount(NumberMemoryPage, {
      global: { stubs: { AppBackground: true }, config: { globalProperties: { themeClass: '' } } },
    })
    await flushPromises()
    expect(wrapper.text()).toContain('今天')
    expect(wrapper.text()).toContain('数字桩')
    expect(wrapper.findAll('.sample-peg-node')).toHaveLength(6)
    expect(wrapper.findAll('.today-step')).toHaveLength(4)
  })

  it('到期复习和示例修改分别跳到对应页面参数', async () => {
    const wrapper = mount(NumberMemoryPage, {
      global: { stubs: { AppBackground: true }, config: { globalProperties: { themeClass: '' } } },
    })
    await flushPromises()
    const reviewBtn = wrapper.findAll('button').find(b => b.text().includes('开始复习'))!
    await reviewBtn.trigger('click')
    expect(uni.navigateTo).toHaveBeenCalledWith(expect.objectContaining({ url: expect.stringContaining('due=1') }))

    const loadExample = wrapper.findAll('button').find(b => b.text() === '载入修改')!
    await loadExample.trigger('click')
    expect(uni.navigateTo).toHaveBeenCalledWith({ url: expect.stringContaining('entry-edit?example=phone') })
  })

  it('一键填充推荐桩走批量动作只写一次，成功提示填充数且不覆盖已有桩', async () => {
    const wrapper = mount(NumberMemoryPage, {
      global: { stubs: { AppBackground: true }, config: { globalProperties: { themeClass: '' } } },
    })
    await flushPromises()
    await wrapper.findAll('.tab').find(t => t.text() === '数字桩')!.trigger('click')
    await wrapper.find('.fill-default-btn').trigger('click')

    expect(storeMock.setAssociations).toHaveBeenCalledTimes(1)
    expect(storeMock.setAssociation).not.toHaveBeenCalled()
    const batch = storeMock.setAssociations.mock.calls[0]?.[0] ?? []
    expect(batch).toHaveLength(99)
    expect(batch.some(item => item.number === '01')).toBe(false)
    expect(batch.every(item => item.source === 'preset' && item.description)).toBe(true)
    expect(uni.showToast).toHaveBeenCalledWith({ title: '已填充 99 个推荐桩', icon: 'none' })
    wrapper.unmount()
  })

  it('一键填充落库失败时提示失败且不弹成功填充数', async () => {
    storeMock.setAssociations.mockImplementationOnce(() => {
      storeMock.persistError = true
      return false
    })
    const wrapper = mount(NumberMemoryPage, {
      global: { stubs: { AppBackground: true }, config: { globalProperties: { themeClass: '' } } },
    })
    await flushPromises()
    await wrapper.findAll('.tab').find(t => t.text() === '数字桩')!.trigger('click')
    await wrapper.find('.fill-default-btn').trigger('click')

    expect(storeMock.setAssociations).toHaveBeenCalledTimes(1)
    const titles = vi.mocked(uni.showToast).mock.calls.map(c => String((c[0] as any).title))
    expect(titles.some(t => t.includes('失败'))).toBe(true)
    expect(titles.some(t => t.includes('已填充'))).toBe(false)
    wrapper.unmount()
  })
})
