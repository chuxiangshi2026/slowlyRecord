// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { mount } from '@vue/test-utils'
import { createTestingPinia } from '@pinia/testing'
import ElementPlus from 'element-plus'
import MoreDrawer from './MoreDrawer.vue'
import AiAssistantDialog from './AiAssistantDialog.vue'
import { useUiStore } from '@/stores/ui'
import { useWordsStore } from '@/stores/words'

vi.mock('vue-router', () => ({
  useRouter: () => ({ push: vi.fn() }),
  useRoute: () => ({ fullPath: '/word' }),
}))
vi.mock('@/adapters/db', () => {
  const adapter = {
    allDocs: () => [], get: () => null,
    put: () => ({ ok: true }), remove: () => ({ ok: true }),
    promises: {
      get: async () => null,
      put: async () => ({ ok: true }),
      remove: async () => ({ ok: true }),
      bulkDocs: async () => [],
    },
  }
  return {
    getDbStorage: () => ({ getItem: vi.fn(() => null), setItem: vi.fn() }),
    getDbAdapter: () => adapter,
    getDbAdapterAsync: async () => adapter,
  }
})
const platformState = vi.hoisted(() => ({ utools: true, electron: false }))
vi.mock('@/adapters/platform', () => ({ isElectron: () => platformState.electron, isUtools: () => platformState.utools }))

describe('MoreDrawer AI 模型设置入口', () => {
  beforeEach(() => {
    document.body.innerHTML = ''
    localStorage.clear()
    localStorage.setItem('slowlyrecord_ai_assistant_enabled', '1')
    platformState.utools = true
    platformState.electron = false
  })

  it('从 AI 对话进入模型与密钥，并关闭对话和更多抽屉', async () => {
    const pinia = createTestingPinia({ stubActions: false })
    const wrapper = mount(MoreDrawer, {
      props: { modelValue: true },
      attachTo: document.body,
      global: {
        plugins: [pinia, ElementPlus],
        stubs: { AiAssistantDialog: true },
      },
    })

    wrapper.findComponent(AiAssistantDialog).vm.$emit('open-settings')
    await wrapper.vm.$nextTick()

    const uiStore = useUiStore(pinia)
    expect(uiStore.settingsDrawerVisible).toBe(true)
    expect(uiStore.settingsInitialGroup).toBe('apikey')
    expect(uiStore.moreDrawerVisible).toBe(false)
    expect(wrapper.findComponent(AiAssistantDialog).props('modelValue')).toBe(false)
    wrapper.unmount()
  })

  it('选择 DeepSeek 时菜单说明支持工具调用的模型可直接执行慢记工具', () => {
    const pinia = createTestingPinia({ stubActions: false })
    const wordsStore = useWordsStore(pinia)
    wordsStore.aiAssistantProvider = 'deepseek'
    const wrapper = mount(MoreDrawer, {
      props: { modelValue: true },
      attachTo: document.body,
      global: {
        plugins: [pinia, ElementPlus],
        stubs: {
          AiAssistantDialog: true,
          'el-drawer': { template: '<div><slot /></div>' },
        },
      },
    })

    const description = wrapper.find('[data-testid="open-ai-assistant-menu"] small').text()
    expect(description).toContain('支持工具调用')
    expect(description).toContain('慢记工具')
    expect(description).not.toContain('需显式选择 uTools AI')
    wrapper.unmount()
  })

  it('非 uTools 的桌面环境同样展示 AI 助手入口', () => {
    platformState.utools = false
    platformState.electron = true
    const pinia = createTestingPinia({ stubActions: false })
    const wrapper = mount(MoreDrawer, {
      props: { modelValue: true },
      attachTo: document.body,
      global: {
        plugins: [pinia, ElementPlus],
        stubs: {
          AiAssistantDialog: true,
          'el-drawer': { template: '<div><slot /></div>' },
        },
      },
    })
    expect(wrapper.find('[data-testid="open-ai-assistant-menu"]').exists()).toBe(true)
    wrapper.unmount()
  })
})
