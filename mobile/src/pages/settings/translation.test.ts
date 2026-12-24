// @vitest-environment jsdom
import { beforeEach, afterEach, describe, expect, it, vi } from 'vitest'
import { mount } from '@vue/test-utils'
import { nextTick } from 'vue'
import { createPinia, setActivePinia } from 'pinia'

const lifecycle = vi.hoisted(() => ({ load: undefined as ((query: any) => void) | undefined }))

vi.mock('@dcloudio/uni-app', () => ({
  onLoad: (callback: (query: any) => void) => { lifecycle.load = callback },
}))

import SettingsPage from './translation.vue'

let storage: Record<string, any> = {}

beforeEach(() => {
  setActivePinia(createPinia())
  storage = {
    slowly_translation_platform: 'mymemory',
    slowly_translation_keys: { deepseek: { appkey: 'sk-user', key: 'deepseek-chat' } },
    slowly_ai_preferred_provider: 'deepseek',
    slowlyrecord_ai_assistant_enabled: '0',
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

describe('翻译与模型独立设置', () => {
  it('保存 AI 模型不改变翻译引擎，三类权限开关互不继承', async () => {
    const wrapper = mount(SettingsPage, { global: { mixins: [{ computed: { themeClass: () => '' } }], stubs: { AppBackground: true, picker: { template: '<div><slot /></div>' } } } })
    lifecycle.load!({ tab: 'ai' })
    await nextTick()

    await wrapper.find('.save-btn').trigger('click')
    expect(storage.slowly_ai_preferred_provider).toBe('deepseek')
    expect(storage.slowly_translation_platform).toBe('mymemory')
    expect(storage.slowly_translation_keys.deepseek.model || storage.slowly_translation_keys.deepseek.key).toBe('deepseek-chat')

    const switches = wrapper.findAll('switch')
    expect(switches).toHaveLength(2)
    await switches[0].trigger('change', { detail: { value: true } })
    expect(String(storage.slowlyrecord_ai_data_access)).toBe('1')
    expect(String(storage.slowlyrecord_ai_assistant_enabled)).toBe('0')

    await switches[1].trigger('change', { detail: { value: true } })
    expect(String(storage.slowlyrecord_ai_assistant_enabled)).toBe('1')
  })

  it('清空 AI 对话记录时递增独立会话代次且不改动其他 AI 配置，总开关文案涵盖原生 Skill 与生成式数字助记', async () => {
    storage.slowlyrecord_ai_chat_history = [{ role: 'user', text: '旧对话' }]
    storage.slowlyrecord_ai_chat_generation = 4
    storage.slowly_ai_preferred_provider = 'deepseek'
    const wrapper = mount(SettingsPage, { global: { mixins: [{ computed: { themeClass: () => '' } }], stubs: { AppBackground: true, picker: { template: '<div><slot /></div>' } } } })
    lifecycle.load!({ tab: 'ai' })
    await nextTick()

    const aiPanelText = wrapper.findAll('.panel')[1].text()
    expect(aiPanelText).toContain('原生 Skill')
    expect(aiPanelText).toContain('数字助记')

    await wrapper.find('.clear-history-btn').trigger('click')
    expect(storage.slowlyrecord_ai_chat_history).toEqual([])
    expect(storage.slowlyrecord_ai_chat_generation).toBe(5)
    expect(storage.slowly_ai_preferred_provider).toBe('deepseek')
    expect(storage.slowlyrecord_ai_assistant_enabled).toBe('0')

    await wrapper.find('.clear-history-btn').trigger('click')
    expect(storage.slowlyrecord_ai_chat_generation).toBe(6)
  })

  it('服务商与翻译引擎列表不含 OpenAI，模型输入无 gpt 示例提示', async () => {
    const wrapper = mount(SettingsPage, { global: { mixins: [{ computed: { themeClass: () => '' } }], stubs: { AppBackground: true, picker: { template: '<div><slot /></div>' } } } })
    lifecycle.load!({ tab: 'ai' })
    await nextTick()

    const labels = wrapper.findAll('.provider-chip').map(c => c.text())
    expect(labels.length).toBeGreaterThan(0)
    expect(labels.some(t => /openai|gpt/i.test(t))).toBe(false)
    const placeholders = wrapper.findAll('input').map(i => i.attributes('placeholder') || '')
    expect(placeholders.some(t => /gpt-/i.test(t))).toBe(false)
  })
})
