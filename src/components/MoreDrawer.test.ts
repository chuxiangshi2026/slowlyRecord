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
vi.mock('@/adapters/platform', () => ({ isElectron: () => false, isUtools: () => true }))

describe('MoreDrawer AI 模型设置入口', () => {
  beforeEach(() => {
    document.body.innerHTML = ''
    localStorage.clear()
    localStorage.setItem('slowlyrecord_ai_assistant_enabled', '1')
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

  it('选择 DeepSeek 时菜单标明纯对话，不宣称调用 uTools 工具', () => {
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
    expect(description).toContain('纯对话')
    expect(description).not.toContain('调用慢记工具')
    wrapper.unmount()
  })
})
