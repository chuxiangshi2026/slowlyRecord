/**
 * @vitest-environment jsdom
 */
import { beforeEach, describe, expect, it, vi } from 'vitest'

const calls: string[] = []
const registerLazyAIMemoryTools = vi.hoisted(() => vi.fn())
const mount = vi.fn(() => calls.push('mount'))
const syncBuiltinFreeTranslateFromUserSet = vi.fn(() => calls.push('sync-free-settings'))
const addAndUpdateSetDb = vi.fn(async () => ({ ok: true }))
const mergeHydratedApiKeys = vi.fn()
let mockSetDb: any = null
const store = {
  userApiKeys: {},
  userOcrApiKeys: {},
  syncBuiltinFreeTranslateFromUserSet,
  applyAppBg: vi.fn(),
  aiAssistantProvider: '',
  aiAssistantModel: '',
  translationModel: '',
  ocrModel: '',
}

vi.mock('vue', () => ({
  createApp: () => ({
    component: vi.fn(),
    use: vi.fn(),
    mount,
    config: {},
  }),
}))
vi.mock('./App.vue', () => ({ default: {} }))
vi.mock('./router', () => ({ default: { afterEach: vi.fn() } }))
vi.mock('pinia', () => ({ createPinia: () => ({ use: vi.fn() }) }))
vi.mock('pinia-plugin-persistedstate', () => ({ default: vi.fn() }))
vi.mock('vue-virtual-scroller', () => ({ default: {} }))
vi.mock('@element-plus/icons-vue', () => ({}))
vi.mock('element-plus/theme-chalk/dark/css-vars.css', () => ({}))
vi.mock('element-plus/es/components/message/style/css', () => ({}))
vi.mock('element-plus/es/components/message-box/style/css', () => ({}))
vi.mock('element-plus/es/components/loading/style/css', () => ({}))
vi.mock('vue-virtual-scroller/dist/vue-virtual-scroller.css', () => ({}))
vi.mock('@/stores/words', () => ({ useWordsStore: () => store }))
vi.mock('@/adapters/db', () => ({ getDbAdapterAsync: () => Promise.resolve({}) }))
vi.mock('@/adapters/local-bulk-store', () => ({
  isStoreLocalOnly: () => false,
  initLocalBulkStore: vi.fn(),
}))
vi.mock('@/adapters/platform', () => ({ getPlatform: () => 'utools' }))
vi.mock('@/utils/user-set-db-util', () => ({
  getSetDb: () => mockSetDb,
  decryptSyncedSecrets: async (doc: unknown) => doc,
  mergeHydratedApiKeys: (target: any, source: any) => mergeHydratedApiKeys(target, source),
  addAndUpdateSetDb: (doc: any) => addAndUpdateSetDb(doc),
}))
vi.mock('@/utils/stats', () => ({
  initStats: () => Promise.resolve(),
  trackRouterPageView: vi.fn(),
  trackError: vi.fn(),
  initErrorTracking: vi.fn(),
  applyPersistedStatsPrefs: vi.fn(),
}))
vi.mock('@/utils/persist-secret-cleanup', () => ({ scrubPersistedStoreSecrets: vi.fn() }))
vi.mock('@/utils/electron-titlebar', () => ({ syncElectronTitleBar: vi.fn() }))
vi.mock('@/utils/schedule-reminder', () => ({ registerScheduleTriggerHandler: vi.fn() }))
vi.mock('@/utils/app-bg-db', () => ({ invalidateAppBgImageCache: vi.fn() }))
vi.mock('@/utils/ai-tool-bridge', () => ({ registerLazyAIMemoryTools }))

describe('main 启动水合', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    calls.length = 0
    vi.resetModules()
    store.userApiKeys = {}
    store.userOcrApiKeys = {}
    store.aiAssistantProvider = ''
    store.aiAssistantModel = ''
    store.translationModel = ''
    store.ocrModel = ''
    window.matchMedia = vi.fn().mockReturnValue({
      matches: false,
      addEventListener: vi.fn(),
    })
  })

  it('在挂载前恢复内置免费开关、首次告知标记与已有 purpose 模型，不重复写回', async () => {
    mockSetDb = {
      builtinFreeTranslate: true,
      builtinFreeTranslateNoticeShown: true,
      aiProvider: 'deepseek',
      aiModel: 'deepseek-reasoner',
      translationModel: 'deepseek-v4-flash',
      ocrModel: 'deepseek-ai/DeepSeek-OCR',
    }

    await import('./main')
    await vi.waitFor(() => expect(mount).toHaveBeenCalled())

    expect(calls).toEqual(['sync-free-settings', 'mount'])
    expect(registerLazyAIMemoryTools).not.toHaveBeenCalled()
    expect(store.aiAssistantProvider).toBe('deepseek')
    expect(store.aiAssistantModel).toBe('deepseek-reasoner')
    expect(store.translationModel).toBe('deepseek-v4-flash')
    expect(store.ocrModel).toBe('deepseek-ai/DeepSeek-OCR')
    expect(addAndUpdateSetDb).not.toHaveBeenCalled()
  })

  it('启动水合时迁移旧显式模型字段并写回 user-set', async () => {
    mockSetDb = {
      _id: 'user-set',
      _rev: '1',
      builtinFreeTranslate: true,
      translationPlatform: 'deepseek',
      aiProvider: 'kimi',
      keys: {
        deepseek: { appkey: 'sk-deepseek', key: 'deepseek-v4-flash' },
        kimi: { appkey: 'sk-kimi', key: 'kimi-k2.6' },
      },
      ocrKeys: {},
    }

    await import('./main')
    await vi.waitFor(() => expect(mount).toHaveBeenCalled())

    expect(store.translationModel).toBe('deepseek-v4-flash')
    expect(store.aiAssistantModel).toBe('kimi-k2.6')
    expect(store.ocrModel).toBe('')
    expect(addAndUpdateSetDb).toHaveBeenCalledTimes(1)
    const saved = addAndUpdateSetDb.mock.calls[0][0]
    expect(saved).toMatchObject({
      _id: 'user-set',
      translationModel: 'deepseek-v4-flash',
      aiModel: 'kimi-k2.6',
      ocrModel: '',
    })
    expect(saved.keys.deepseek).toEqual({ appkey: 'sk-deepseek', key: 'deepseek-v4-flash' })
  })

  it('仅依赖旧代码默认模型时不迁移，升级后模型为空等待用户重新选择', async () => {
    mockSetDb = {
      _id: 'user-set',
      translationPlatform: 'deepseek',
      aiProvider: 'openai',
      keys: {
        deepseek: { appkey: 'sk-deepseek', key: '' },
        openai: { appkey: 'sk-openai', key: '' },
      },
      ocrKeys: {},
    }

    await import('./main')
    await vi.waitFor(() => expect(mount).toHaveBeenCalled())

    expect(store.translationModel).toBe('')
    expect(store.aiAssistantModel).toBe('')
    expect(store.ocrModel).toBe('')
    expect(addAndUpdateSetDb).not.toHaveBeenCalled()
  })
})
