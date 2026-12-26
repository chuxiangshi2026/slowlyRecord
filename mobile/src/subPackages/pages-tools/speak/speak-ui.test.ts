// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'

const mocks = vi.hoisted(() => ({ translateText: vi.fn(), speakWord: vi.fn(), stopSpeaking: vi.fn() }))

vi.mock('@dcloudio/uni-app', () => ({ onUnload: vi.fn() }))
vi.mock('../utils/translation', () => ({ translateText: mocks.translateText }))
vi.mock('@/utils/word-audio', () => ({ speakWord: mocks.speakWord, stopSpeaking: mocks.stopSpeaking }))

import SpeakPage from './speak.vue'

describe('speak.vue 机器翻译口语页（无文本深度合成）', () => {
  beforeEach(() => {
    mocks.translateText.mockReset()
    mocks.speakWord.mockReset()
    vi.stubGlobal('uni', {
      showToast: vi.fn(),
      showModal: vi.fn(),
      setClipboardData: vi.fn(),
    })
  })

  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('页面不含 AI 字样或 AI 生成标签，翻译走机器翻译接口并朗读', async () => {
    mocks.translateText.mockResolvedValueOnce({ success: true, explains: 'The food here is great.', translatedText: 'The food here is great.', platform: 'mymemory' })
    const wrapper = mount(SpeakPage, { global: { mixins: [{ computed: { themeClass: () => '' } }], stubs: { AppBackground: true } } })

    expect(wrapper.text()).not.toContain('AI')
    expect(wrapper.text()).not.toContain('人工智能生成')

    await wrapper.find('textarea.input-area').setValue('这家餐厅不错')
    await wrapper.find('.btn-generate').trigger('click')
    await flushPromises()

    expect(mocks.translateText).toHaveBeenCalledWith('这家餐厅不错', 'zh', 'en')
    expect(wrapper.find('.reply-en').text()).toBe('The food here is great.')
    expect(wrapper.text()).not.toContain('AI')
    expect(mocks.speakWord).toHaveBeenCalledWith('The food here is great.', expect.objectContaining({ language: 'en' }))
    wrapper.unmount()
  })
})
