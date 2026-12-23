// @vitest-environment jsdom
import { beforeEach, afterEach, describe, expect, it, vi } from 'vitest'
import { mount } from '@vue/test-utils'

vi.mock('@dcloudio/uni-app', () => ({
  onShow: vi.fn(),
}))
vi.mock('@/stores/useTheme', () => ({
  useTheme: () => ({ themeClass: 'theme-light', primaryColor: '#52796f' }),
}))

import TaskTagsPage from './task-tags.vue'
import { TASK_TAG_STORAGE_KEY } from '../../utils/today-tasks'

let storage: Record<string, unknown>

beforeEach(() => {
  storage = {}
  vi.stubGlobal('uni', {
    getStorageSync: vi.fn((key: string) => (key in storage ? storage[key] : '')),
    setStorageSync: vi.fn((key: string, value: unknown) => { storage[key] = value }),
  })
})

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('复习标签设置页', () => {
  it('默认勾选单词、文本、数字，可勾选词集并取消数字后持久化', async () => {
    const wrapper = mount(TaskTagsPage, { global: { stubs: { AppBackground: true } } })
    expect(wrapper.findAll('.tag-row')).toHaveLength(6)
    const isChecked = (sel: string) => {
      const v = wrapper.find(sel).attributes('checked')
      return v === '' || v === 'true'
    }
    expect(isChecked('[data-tag="number"] switch')).toBe(true)
    expect(isChecked('[data-tag="text"] switch')).toBe(true)
    expect(isChecked('[data-tag="wordbook"] switch')).toBe(false)

    await wrapper.find('[data-tag="wordbook"] switch').trigger('change', { detail: { value: true } })
    await wrapper.find('[data-tag="number"] switch').trigger('change', { detail: { value: false } })

    expect(storage[TASK_TAG_STORAGE_KEY]).toEqual(['words', 'text', 'wordbook'])
    wrapper.unmount()
  })
})
