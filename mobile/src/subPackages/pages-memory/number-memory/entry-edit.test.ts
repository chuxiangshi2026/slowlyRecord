// @vitest-environment jsdom
import { describe, it, expect, beforeEach, vi } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'

const options = { value: { example: 'phone' } as Record<string, string> }
const addEntry = vi.fn(() => ({ _id: 'new-1' }))
const updateEntry = vi.fn(() => true)
let requestSpy: ReturnType<typeof vi.fn>

vi.mock('@dcloudio/uni-app', () => ({
  onLoad: (cb: (opt: any) => void) => cb(options.value),
}))
vi.mock('../../../stores/useNumberMemory', () => ({
  useNumberMemory: () => ({
    entries: [{ _id: 'old', title: '已有条目', numbers: '1234', tags: [], description: '', mnemonic: '旧故事' }],
    getAssociation: () => undefined,
    addEntry,
    updateEntry,
    deleteEntry: vi.fn(),
    load: vi.fn(),
  }),
}))

import EntryEdit from './entry-edit.vue'

describe('entry-edit.vue 数字桩本地故事编辑（无生成式调用）', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    addEntry.mockClear()
    updateEntry.mockClear()
    options.value = { example: 'phone' }
    requestSpy = vi.fn()
    vi.stubGlobal('uni', {
      getStorageSync: () => '',
      setNavigationBarTitle: vi.fn(),
      showToast: vi.fn(),
      navigateBack: vi.fn(),
      showModal: vi.fn(),
      request: requestSpy,
    })
  })

  it('示例参数回填表单并展示实时桩链，保存时写入故事字段', async () => {
    const wrapper = mount(EntryEdit, { global: { stubs: { AppBackground: true }, config: { globalProperties: { themeClass: '' } } } })
    await flushPromises()

    expect((wrapper.find('input.form-input').element as HTMLInputElement).value).toBeTruthy()
    expect(wrapper.findAll('.chain-node').length).toBe(6)
    const textarea = wrapper.findAll('textarea').find(t => t.classes().includes('story-input'))!
    expect((textarea.element as HTMLTextAreaElement).value).toBeTruthy()
    const save = wrapper.findAll('button').find(b => b.text() === '添加')!
    await save.trigger('click')
    await flushPromises()

    expect(addEntry).toHaveBeenCalledWith(expect.objectContaining({ numbers: expect.any(String), mnemonic: expect.any(String) }))
    expect(requestSpy).not.toHaveBeenCalled()
    wrapper.unmount()
  })

  it('仅提供本地桩链故事，不出现模型生成按钮、AI 标识或模型请求', async () => {
    const wrapper = mount(EntryEdit, { global: { stubs: { AppBackground: true }, config: { globalProperties: { themeClass: '' } } } })
    await flushPromises()

    expect(wrapper.find('.ai-story-btn').exists()).toBe(false)
    expect(wrapper.find('.ai-gen-tag').exists()).toBe(false)
    expect(wrapper.text()).not.toContain('AI')
    expect(wrapper.text()).not.toContain('人工智能生成')

    await wrapper.find('.mini-link-btn').trigger('click')
    await flushPromises()
    const story = (wrapper.find('textarea.story-input').element as HTMLTextAreaElement).value
    expect(story.length).toBeGreaterThan(0)
    expect(requestSpy).not.toHaveBeenCalled()
    wrapper.unmount()
  })
})
