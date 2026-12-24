// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest'
import { nextTick } from 'vue'
import { flushPromises } from '@vue/test-utils'
import { mount } from '@vue/test-utils'
import ElementPlus from 'element-plus'
import WordBookWordPicker from './WordBookWordPicker.vue'

vi.mock('@/stores/words', () => ({
  useWordsStore: () => ({ words: [], count: 0, listWords: vi.fn() }),
}))

describe('WordBookWordPicker AI 生成选项', () => {
  afterEach(() => { document.body.innerHTML = ''; localStorage.clear() })

  it('AI 开启时底部显示生成词卡选项并抛事件，关闭时隐藏', async () => {
    localStorage.setItem('slowlyrecord_ai_assistant_enabled', '1')
    const wrapper = mount(WordBookWordPicker, {
      props: { modelValue: true, existingTexts: [] },
      attachTo: document.body,
      global: { plugins: [ElementPlus] },
    })
    await nextTick()
    await flushPromises()
    const btn = document.querySelector('[data-testid="wordbook-picker-ai-generate"]') as HTMLButtonElement | null
    expect(btn).toBeTruthy()
    btn!.click()
    await nextTick()
    expect(wrapper.emitted('ai-generate')).toHaveLength(1)
    wrapper.unmount()

    localStorage.removeItem('slowlyrecord_ai_assistant_enabled')
    const plain = mount(WordBookWordPicker, {
      props: { modelValue: true, existingTexts: [] },
      attachTo: document.body,
      global: { plugins: [ElementPlus] },
    })
    await nextTick()
    await flushPromises()
    expect(document.querySelector('[data-testid="wordbook-picker-ai-generate"]')).toBeNull()
    plain.unmount()
  })
})
