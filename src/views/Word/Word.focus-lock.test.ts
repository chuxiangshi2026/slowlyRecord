// @vitest-environment jsdom
/**
 * 单词专注窗锁定动作回归：
 * settingsChanged（子窗口 setLocked 与 settingsChanged 共用 DB pendingAction 单槽，
 * 后者覆盖前者）与 setLocked 两条通道都要立即切换鼠标穿透并持久化 locked。
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { h, nextTick } from 'vue'
import { flushPromises, mount } from '@vue/test-utils'
import { createTestingPinia } from '@pinia/testing'
import ElementPlus from 'element-plus'
import PipIcon from '@/components/icons/PipIcon.vue'
import { resyncFocusWindowCount, setWordFocusWindow } from '@/utils/focus-lock'
import Word from './Word.vue'
import type { Word as WordType } from '@/types/words'

const mocks = vi.hoisted(() => ({
  trackEvent: vi.fn(),
  updateSetDbWithRetry: vi.fn(async () => true),
  getSetDb: vi.fn(() => null as any),
  getCursorPointCandidates: vi.fn(async () => [] as any[]),
  focusWin: null as any,
}))

vi.mock('@/utils/stats', () => ({ trackEvent: mocks.trackEvent, FeatureEvents: { focusOpen: vi.fn() } }))
vi.mock('@/views/Word/components/word-item-actions', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/views/Word/components/word-item-actions')>()
  return { ...actual, playWordPronunciation: vi.fn() }
})
vi.mock('vue-router', () => ({
  useRoute: () => ({ name: 'word', path: '/word', query: {}, meta: { title: '单词' }, params: {} }),
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), back: vi.fn() }),
}))
vi.mock('@/adapters/platform', () => ({ isUtools: () => true, isElectron: () => false, isWeb: () => false }))
vi.mock('@/adapters/window', () => ({
  createElectronWindowProxy: vi.fn(),
  getCursorPointCandidates: mocks.getCursorPointCandidates,
  applyChildWindowAlwaysOnTop: vi.fn(() => true),
  persistChildDbPut: vi.fn(),
  hideMainWindow: vi.fn(),
  showMainWindow: vi.fn(),
  withMainWindowRestore: vi.fn((fn: () => void) => fn()),
}))
vi.mock('@/utils/user-set-db-util', async (importOriginal) => {
  const actual = await importOriginal<any>()
  return {
    ...actual,
    getSetDb: mocks.getSetDb,
    updateSetDbWithRetry: mocks.updateSetDbWithRetry,
  }
})
vi.mock('@/utils/pic-translate', () => ({ ocrTranslateMultiPlatform: vi.fn() }))
vi.mock('@/utils/speech-audio', () => ({ isSpeechAudioBank: () => false }))
vi.mock('@/utils/wordbank-manager', () => ({
  importFromBuiltinWordBank: vi.fn(),
  getAllWordBanks: vi.fn(async () => []),
  createWordBank: vi.fn(),
  deleteWordBank: vi.fn(),
  getWordBank: vi.fn(),
  saveWordBank: vi.fn(async () => true),
  getCurrentWordBankId: vi.fn(async () => 'default'),
}))

const scrollerStub = {
  props: { items: { type: Array, default: () => [] } },
  setup(props: { items: any[] }, { slots }: any) {
    return () => h('div', (props.items ?? []).map((item: any, index: number) => slots.default?.({ item, index, active: true })))
  },
}

function makeReviewWord(): WordType {
  return {
    _id: 'id-apple',
    text: 'apple',
    explains: '苹果',
    isReview: true,
    remember: false,
    level: 1,
    ctime: new Date(),
    learnDate: new Date(),
  } as WordType
}

function makeFocusWindow() {
  return {
    setIgnoreMouseEvents: vi.fn(),
    isDestroyed: vi.fn(() => false),
    isAlwaysOnTop: vi.fn(() => true),
    isFocused: vi.fn(() => false),
    setAlwaysOnTop: vi.fn(),
    moveTop: vi.fn(),
    show: vi.fn(),
    focus: vi.fn(),
    getBounds: vi.fn(() => ({ x: 0, y: 0, width: 320, height: 100 })),
    webContents: { executeJavaScript: vi.fn(async () => undefined) },
  }
}

const mountedWrappers: Array<{ unmount: () => void }> = []

async function openFocusAndGetWrapper() {
  const pinia = createTestingPinia({
    initialState: {
      words: {
        words: [makeReviewWord()],
        currentWordBankId: 'default',
        focusMode: { alwaysOnTop: true, edgeStickEnabled: false, opacity: 1 },
      },
    },
  })
  const wrapper = mount(Word, {
    global: {
      plugins: [pinia, ElementPlus],
      stubs: {
        DetailDrawer: true,
        MyListItem: true,
        WordFilter: true,
        WordBookCreateDialog: true,
        OnboardingOverlay: true,
        DynamicScroller: scrollerStub,
        DynamicScrollerItem: { setup(_: any, { slots }: any) { return () => h('div', slots.default?.()) } },
      },
    },
  })
  await flushPromises()
  await wrapper.findComponent(PipIcon).trigger('click')
  await flushPromises()
  await new Promise((resolve) => setTimeout(resolve, 0))
  await flushPromises()
  await nextTick()
  mountedWrappers.push(wrapper)
  expect((window as any).utools.createBrowserWindow).toHaveBeenCalled()
  return wrapper
}

function dispatchChildAction(detail: any) {
  window.dispatchEvent(new CustomEvent('slowlyrecord-focus-child-action', { detail }))
}

describe('Word.vue 专注窗锁定穿透', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    setWordFocusWindow(null)
    resyncFocusWindowCount('word', 0)
    mocks.focusWin = makeFocusWindow()
    localStorage.setItem('slowlyrecord-onboarded', '1')
    ;(window as any).utools = {
      createBrowserWindow: vi.fn((_url: string, _opts: any, cb: () => void) => {
        setTimeout(() => cb?.(), 0)
        return mocks.focusWin
      }),
      getCursorScreenPoint: vi.fn(() => ({ x: 100, y: 50 })),
      screenToDipPoint: vi.fn((p: any) => p),
      getDisplayMatching: vi.fn(() => ({ workArea: { x: 0, y: 0, width: 1280, height: 720 } })),
    }
  })

  afterEach(() => {
    for (const wrapper of mountedWrappers.splice(0).reverse()) wrapper.unmount()
    setWordFocusWindow(null)
    resyncFocusWindowCount('word', 0)
    delete (window as any).utools
    document.body.innerHTML = ''
  })

  it('settingsChanged 携带 locked=true 时立即开启穿透并写入设置', async () => {
    const wrapper = await openFocusAndGetWrapper()

    dispatchChildAction({ channel: 'settingsChanged', payload: { locked: true }, source: 'word', at: Date.now() })
    await flushPromises()

    expect(mocks.focusWin.setIgnoreMouseEvents).toHaveBeenCalledWith(true, { forward: true })
    expect(mocks.updateSetDbWithRetry).toHaveBeenCalled()

    dispatchChildAction({ channel: 'settingsChanged', payload: { locked: false }, source: 'word', at: Date.now() + 10 })
    await flushPromises()
    expect(mocks.focusWin.setIgnoreMouseEvents).toHaveBeenLastCalledWith(false)

    wrapper.unmount()
  })

  it('setLocked 通道也立即开启穿透并持久化 locked', async () => {
    const wrapper = await openFocusAndGetWrapper()

    dispatchChildAction({ channel: 'setLocked', payload: { locked: true }, source: 'word', at: Date.now() })
    await flushPromises()

    expect(mocks.focusWin.setIgnoreMouseEvents).toHaveBeenCalledWith(true, { forward: true })
    expect(mocks.updateSetDbWithRetry).toHaveBeenCalled()
    wrapper.unmount()
  })

  it('子窗口鼠标进入顶部按钮区时立即恢复点击，回到内容区恢复穿透', async () => {
    const wrapper = await openFocusAndGetWrapper()
    dispatchChildAction({ channel: 'setLocked', payload: { locked: true }, source: 'word', at: Date.now() })
    await flushPromises()

    dispatchChildAction({ channel: 'setMouseIgnore', payload: { ignore: false }, source: 'word', at: Date.now() + 1 })
    await flushPromises()
    expect(mocks.focusWin.setIgnoreMouseEvents).toHaveBeenLastCalledWith(false)

    dispatchChildAction({ channel: 'setMouseIgnore', payload: { ignore: true }, source: 'word', at: Date.now() + 2 })
    await flushPromises()
    expect(mocks.focusWin.setIgnoreMouseEvents).toHaveBeenLastCalledWith(true, { forward: true })
    wrapper.unmount()
  })

  it('锁定后主窗口获得焦点时不周期抢回专注窗焦点', async () => {
    const wrapper = await openFocusAndGetWrapper()
    mocks.getSetDb.mockReturnValue({ focusMode: { locked: true } })
    dispatchChildAction({ channel: 'settingsChanged', payload: { locked: true }, source: 'word', at: Date.now() })
    await flushPromises()
    const focusCalls = mocks.focusWin.focus.mock.calls.length

    await new Promise(resolve => setTimeout(resolve, 2200))
    expect(mocks.focusWin.focus.mock.calls.length).toBe(focusCalls)
    wrapper.unmount()
  }, 10000)
})
