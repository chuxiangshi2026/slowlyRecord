// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest'
import { nextTick } from 'vue'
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
    const btn = wrapper.find('[data-testid="wordbook-picker-ai-generate"]')
    expect(btn.exists()).toBe(true)
    await btn.trigger('click')
    expect(wrapper.emitted('ai-generate')).toHaveLength(1)
    wrapper.unmount()

    localStorage.removeItem('slowlyrecord_ai_assistant_enabled')
    const plain = mount(WordBookWordPicker, {
      props: { modelValue: true, existingTexts: [] },
      attachTo: document.body,
      global: { plugins: [ElementPlus] },
    })
    await nextTick()
    expect(plain.find('[data-testid="wordbook-picker-ai-generate"]').exists()).toBe(false)
    plain.unmount()
  })
})
