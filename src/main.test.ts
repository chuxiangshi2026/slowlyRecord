/**
 * @vitest-environment jsdom
 */
import { describe, expect, it, vi } from 'vitest'

const calls: string[] = []
const mount = vi.fn(() => calls.push('mount'))
const syncBuiltinFreeTranslateFromUserSet = vi.fn(() => calls.push('sync-free-settings'))
const store = {
  userApiKeys: {},
  userOcrApiKeys: {},
  syncBuiltinFreeTranslateFromUserSet,
  applyAppBg: vi.fn(),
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
  getSetDb: () => ({
    builtinFreeTranslate: true,
    builtinFreeTranslateNoticeShown: true,
  }),
  decryptSyncedSecrets: async (doc: unknown) => doc,
  mergeHydratedApiKeys: vi.fn(),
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

describe('main 启动水合', () => {
  it('在挂载前恢复内置免费开关与首次告知标记', async () => {
    window.matchMedia = vi.fn().mockReturnValue({
      matches: false,
      addEventListener: vi.fn(),
    })

    await import('./main')
    await vi.waitFor(() => expect(mount).toHaveBeenCalled())

    expect(calls).toEqual(['sync-free-settings', 'mount'])
  })
})
