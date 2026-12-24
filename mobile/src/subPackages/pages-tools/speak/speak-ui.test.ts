// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'

vi.mock('@dcloudio/uni-app', () => ({
  onUnload: (cb: () => void) => { (globalThis as any).__speakUnload = cb },
}))
vi.mock('@/utils/quick-translate', () => ({
  askAi: vi.fn(async () => ({ ok: true, text: 'EN: That sounds great!\nZH: 太棒了' })),
}))
vi.mock('@/utils/word-audio', () => ({
  speakWord: vi.fn(),
  stopSpeaking: vi.fn(),
}))

import SpeakPage from './speak.vue'

describe('speak.vue AI生成 显著标识', () => {
  beforeEach(() => {
    vi.stubGlobal('uni', {
      showToast: vi.fn(),
      showModal: vi.fn(),
      setClipboardData: vi.fn(),
    })
  })

  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('页面有 AI生成 说明，生成结果顶部以高亮标识展示 AI生成 与 人工智能生成', async () => {
    const wrapper = mount(SpeakPage, { global: { mixins: [{ computed: { themeClass: () => '' } }], stubs: { AppBackground: true } } })
    await flushPromises()
    expect(wrapper.find('.intro-ai-note').exists()).toBe(true)
    expect(wrapper.find('.intro-ai-note').text()).toContain('AI生成')
    expect(wrapper.find('.intro-ai-note').text()).toContain('人工智能生成')

    await wrapper.find('textarea.input-area').setValue('这家餐厅不错')
    await wrapper.find('.btn-generate').trigger('click')
    await flushPromises()

    const card = wrapper.find('.reply-card')
    expect(card.exists()).toBe(true)
    const first = card.element.firstElementChild
    expect(first?.classList.contains('reply-ai')).toBe(true)
    expect(first?.textContent).toContain('AI生成')
    expect(first?.textContent).toContain('人工智能生成')
    wrapper.unmount()
  })
})
