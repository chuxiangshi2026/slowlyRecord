// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import ElementPlus, { ElMessageBox } from 'element-plus'
import ConfigSection from './ConfigSection.vue'
import { useWordsStore } from '@/stores/words'

const mocks = vi.hoisted(() => ({ doc: null as any }))
vi.mock('@/utils/user-set-db-util.ts', () => ({
  getSetDb: () => mocks.doc,
  addAndUpdateSetDb: vi.fn(async () => ({})),
}))
vi.mock('@/utils/stats', () => ({ trackEvent: vi.fn() }))
vi.mock('@/utils/local-backup', () => ({
  exportLocalBackupToFile: vi.fn(),
  parseLocalBackup: vi.fn(),
  applyLocalBackup: vi.fn(),
}))

function mountSection() {
  const pinia = createPinia()
  setActivePinia(pinia)
  const wrapper = mount(ConfigSection, { global: { plugins: [pinia, ElementPlus] } })
  return { wrapper, wordsStore: useWordsStore(pinia) }
}

describe('模型选择的配置导入导出', () => {
  beforeEach(() => {
    mocks.doc = null
    vi.clearAllMocks()
    localStorage.clear()
  })

  it('导出保留三用途模型选择且密钥为空', async () => {
    mocks.doc = {
      pluginStatus: false, shortcutEnabled: false,
      translationPlatform: 'deepseek', ocrPlatform: 'deepseek',
      aiProvider: 'deepseek', aiModel: 'deepseek-chat',
      translationModel: 'translate-model', ocrModel: 'vision-model',
      memoryFirmness: '正常', keys: { deepseek: { appkey: 'secret', key: 'model' } }, ocrKeys: {},
    }
    let json = ''
    const NativeBlob = Blob
    vi.stubGlobal('Blob', class extends NativeBlob {
      constructor(parts: BlobPart[], options?: BlobPropertyBag) {
        json = String(parts[0])
        super(parts, options)
      }
    })
    vi.stubGlobal('URL', { createObjectURL: vi.fn(() => 'blob:test'), revokeObjectURL: vi.fn() })
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {})
    const { wrapper } = mountSection()

    await wrapper.findAll('button').find(button => button.text() === '导出配置')!.trigger('click')
    const settings = JSON.parse(json).settings
    expect(settings).toMatchObject({
      aiProvider: 'deepseek', aiModel: 'deepseek-chat',
      translationModel: 'translate-model', ocrModel: 'vision-model',
      keys: {}, ocrKeys: {},
    })
    expect(json).not.toContain('secret')
    wrapper.unmount()
    vi.unstubAllGlobals()
  })

  it('导入恢复独立模型选择', async () => {
    vi.spyOn(ElMessageBox, 'confirm').mockResolvedValue('confirm')
    const { wrapper, wordsStore } = mountSection()
    const settings = {
      translationPlatform: 'deepseek', ocrPlatform: 'deepseek',
      aiProvider: 'deepseek', aiModel: 'deepseek-chat',
      translationModel: 'translate-model', ocrModel: 'vision-model',
    }
    const input = wrapper.find('input[type="file"]').element as HTMLInputElement
    const file = new File([JSON.stringify({ settings })], 'config.json', { type: 'application/json' })
    Object.defineProperty(input, 'files', { value: [file] })
    input.dispatchEvent(new Event('change', { bubbles: true }))
    await flushPromises()
    await vi.waitFor(() => expect(wordsStore.aiAssistantProvider).toBe('deepseek'))

    expect(wordsStore.aiAssistantProvider).toBe('deepseek')
    expect(wordsStore.aiAssistantModel).toBe('deepseek-chat')
    expect(wordsStore.translationModel).toBe('translate-model')
    expect(wordsStore.ocrModel).toBe('vision-model')
    wrapper.unmount()
  })
})
