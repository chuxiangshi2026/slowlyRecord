// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import ElementPlus, { ElButton } from 'element-plus'
import { createPinia, setActivePinia } from 'pinia'
import NumberFillBlanksDialog from './NumberFillBlanksDialog.vue'
import type { NumberMemoryEntry } from '@/types/number-memory'

const reviewEntryOnce = vi.fn(() => Promise.resolve({ ok: true }))

vi.mock('@/stores/numberMemory', () => ({
  useNumberMemoryStore: () => ({
    currentPrompts: [],
    loadPrompts: vi.fn(),
    reviewEntryOnce,
    markEntryCorrect: vi.fn(),
    markEntryWrong: vi.fn(),
    updateReviewCount: vi.fn(),
  }),
}))

const entry: NumberMemoryEntry = {
  _id: 'e1', type: 'number_memory_entry', title: '测试', numbers: '123456',
  kind: 'custom', tags: [], createdAt: 1, updatedAt: 1, reviewCount: 0, level: 1,
}

describe('NumberFillBlanksDialog 复习结算', () => {
  beforeEach(() => {
    reviewEntryOnce.mockClear()
    localStorage.clear()
  })

  it('同一组填空重复点击检查答案只结算一次复习', async () => {
    setActivePinia(createPinia())
    const wrapper = mount(NumberFillBlanksDialog, {
      props: { modelValue: true, entry },
      global: { plugins: [ElementPlus] },
      attachTo: document.body,
    })
    await flushPromises()
    const checkButton = wrapper.findAllComponents(ElButton).find(b => b.text().includes('检查答案'))!

    await checkButton.trigger('click')
    await checkButton.trigger('click')
    await flushPromises()

    expect(reviewEntryOnce).toHaveBeenCalledTimes(1)
    wrapper.unmount()
  })
})
