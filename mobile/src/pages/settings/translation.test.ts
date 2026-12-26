// @vitest-environment jsdom
import { beforeEach, afterEach, describe, expect, it, vi } from 'vitest'
import { mount } from '@vue/test-utils'
import { nextTick } from 'vue'
import { createPinia, setActivePinia } from 'pinia'

const lifecycle = vi.hoisted(() => ({ load: undefined as ((query?: any) => void) | undefined }))

vi.mock('@dcloudio/uni-app', () => ({
  onLoad: (callback: (query?: any) => void) => { lifecycle.load = callback },
}))

import SettingsPage from './translation.vue'

let storage: Record<string, any>

function mountPage() {
  return mount(SettingsPage, {
    global: {
      mixins: [{ computed: { themeClass: () => '' } }],
      stubs: {
        AppBackground: true,
        picker: { name: 'picker', props: ['range'], template: '<div class="picker-stub">{{ range.map(i => i.label).join(",") }}</div>' },
      },
    },
  })
}

beforeEach(() => {
  setActivePinia(createPinia())
  storage = {
    slowly_translation_platform: 'youdao',
    slowly_translation_keys: { youdao: { appkey: 'my-id', key: 'my-secret' } },
  }
  ;(globalThis as any).uni = {
    getStorageSync: vi.fn((key: string) => storage[key] ?? ''),
    setStorageSync: vi.fn((key: string, value: any) => { storage[key] = value }),
    showToast: vi.fn(),
    setClipboardData: vi.fn(),
  }
})

afterEach(() => {
  vi.restoreAllMocks()
  delete (globalThis as any).uni
  lifecycle.load = undefined
})

describe('翻译引擎设置页（仅翻译功能）', () => {
  it('只提供翻译引擎设置，不出现 AI 对话模型或 OpenAI 选项', async () => {
    const wrapper = mountPage()
    lifecycle.load?.({})
    await nextTick()

    expect(wrapper.find('.segment-bar').exists()).toBe(false)
    expect(wrapper.find('.provider-grid').exists()).toBe(false)
    expect(wrapper.text()).not.toContain('AI 对话')
    expect(wrapper.text()).not.toContain('AI 服务商')
    const pickerText = wrapper.find('.picker-stub').text()
    expect(pickerText).toContain('DeepSeek 翻译')
    expect(pickerText).not.toContain('OpenAI')
    wrapper.unmount()
  })

  it('切换并保存翻译引擎写入平台选择，不回退到已移除的平台', async () => {
    storage.slowly_translation_platform = 'youdao'
    const wrapper = mountPage()
    lifecycle.load?.({})
    await nextTick()

    wrapper.findComponent({ name: 'picker' }).vm.$emit('change', { detail: { value: 0 } })
    await nextTick()
    await wrapper.find('.save-btn').trigger('click')
    expect(storage.slowly_translation_platform).toBe('mymemory')
    expect(uni.showToast).toHaveBeenCalled()
    wrapper.unmount()
  })
})
