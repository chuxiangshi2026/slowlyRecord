// @vitest-environment jsdom
/**
 * Word.vue 激活链路回归测试（空词库态挂载）。
 *
 * 覆盖：空态体验卡在 Web/桌面模板中只出现一次、点击体验卡的导入流程
 * （成功埋点/提示、进行中防重与 loading 态）、review.first_complete 现口径锁定
 * （待复习队列清零且词库非空时只上报一次）。大量子组件与平台能力打桩，只验证本页行为。
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { h, nextTick } from 'vue'
import { flushPromises, mount } from '@vue/test-utils'
import { createTestingPinia } from '@pinia/testing'
import ElementPlus, { ElMessage } from 'element-plus'
import Word from './Word.vue'
import { useWordsStore } from '@/stores/words'
import { useUiStore } from '@/stores/ui'
import AiAssistantDialog from '@/components/AiAssistantDialog.vue'
import AiWordListDialog from '@/views/Word/components/AiWordListDialog.vue'
import type { Word as WordType } from '@/types/words'

const mocks = vi.hoisted(() => ({ trackEvent: vi.fn(), routerPush: vi.fn(), showMainWindow: vi.fn() }))
vi.mock('@/utils/stats', () => ({ trackEvent: mocks.trackEvent }))
const actionMocks = vi.hoisted(() => ({ playWordPronunciation: vi.fn() }))
// 发音走共享实现的独立打桩：本文件只验证快捷键分派次数，不触发真实音频链路
vi.mock('@/views/Word/components/word-item-actions', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/views/Word/components/word-item-actions')>()
  return { ...actual, playWordPronunciation: actionMocks.playWordPronunciation }
})
vi.mock('vue-router', () => ({
  useRoute: () => ({ name: 'word', path: '/word', query: {}, meta: { title: '单词' }, params: {} }),
  useRouter: () => ({ push: mocks.routerPush, replace: vi.fn(), back: vi.fn() }),
}))
vi.mock('@/adapters/window', () => ({
  createElectronWindowProxy: vi.fn(),
  getCursorPointCandidates: vi.fn(() => []),
  applyChildWindowAlwaysOnTop: vi.fn(),
  persistChildDbPut: vi.fn(),
  hideMainWindow: vi.fn(),
  showMainWindow: mocks.showMainWindow,
  withMainWindowRestore: vi.fn((fn: () => void) => fn()),
}))
vi.mock('@/utils/pic-translate', () => ({ ocrTranslateMultiPlatform: vi.fn() }))
vi.mock('@/utils/wordbank-manager', () => ({
  importFromBuiltinWordBank: vi.fn(),
  getAllWordBanks: vi.fn(async () => []),
  createWordBank: vi.fn(),
  deleteWordBank: vi.fn(),
  getWordBank: vi.fn(),
  saveWordBank: vi.fn(async () => true),
  getCurrentWordBankId: vi.fn(async () => 'default'),
}))
vi.mock('@/adapters/platform', () => ({ isUtools: () => false, isElectron: () => true, isWeb: () => false }))

import { importFromBuiltinWordBank, getWordBank, getAllWordBanks } from '@/utils/wordbank-manager'
const importFromBuiltinWordBankMock = vi.mocked(importFromBuiltinWordBank)

// 虚拟滚动桩：按 items 渲染默认插槽并回传 slot props
const scrollerStub = {
  props: { items: { type: Array, default: () => [] } },
  setup(props: { items: any[] }, { slots }: any) {
    return () => h('div', (props.items ?? []).map((item: any, index: number) => slots.default?.({ item, index, active: true })))
  },
}

function mountWord(words: WordType[] = [], stubs: Record<string, any> = {}, configurePinia?: (pinia: ReturnType<typeof createTestingPinia>) => void) {
  const pinia = createTestingPinia({ initialState: { words: { words, currentWordBankId: 'default' } } })
  configurePinia?.(pinia)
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
        ...stubs,
      },
    },
  })
  return { wrapper, pinia }
}

function makeWord(text: string, overrides: Partial<WordType> = {}): WordType {
  return {
    _id: `id-${text}`,
    text,
    explains: '释义',
    isReview: true,
    remember: false,
    level: 1,
    ctime: new Date(),
    learnDate: new Date(),
    ...overrides,
  } as WordType
}

describe('Word.vue 空态体验卡', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    localStorage.setItem('slowlyrecord-onboarded', '1')
  })

  afterEach(() => {
    document.body.innerHTML = ''
  })

  it('桌面端空态只渲染一张体验卡（Web/桌面共享同一张）', async () => {
    const { wrapper } = mountWord()
    await flushPromises()
    const starterCards = wrapper.findAll('.guide-card').filter(c => c.text().includes('50 词轻量体验'))
    expect(starterCards).toHaveLength(1)
    expect(wrapper.findAll('.guide-card-primary')).toHaveLength(1)
    expect(wrapper.find('.guide-card-primary .g-cta').text()).toContain('免费开始')
    const guideCards = wrapper.findAll('.guide-card')
    expect(guideCards.every(c => c.element.tagName === 'BUTTON')).toBe(true)
    expect(wrapper.findAll('.guide-card .g-cta')).toHaveLength(guideCards.length)
    wrapper.unmount()
  })

  it('体验卡是原生 button（type=button，键盘原生可达），激活路径有效', async () => {
    importFromBuiltinWordBankMock.mockResolvedValue({ success: true, count: 50 })
    const { wrapper } = mountWord()
    await flushPromises()
    const card = wrapper.find('.guide-card-primary')

    // 原生 button 语义：Tab 可达，浏览器对 button 的 Enter/Space 原生激活（jsdom 不合成键盘点击，用 click() 验证激活路径）
    expect(card.element.tagName).toBe('BUTTON')
    expect(card.attributes('type')).toBe('button')
    ;(card.element as HTMLButtonElement).click()
    await flushPromises()
    expect(importFromBuiltinWordBankMock).toHaveBeenCalledTimes(1)
    wrapper.unmount()
  })

  it('导入中体验卡 disabled + aria-busy，激活被阻止且不重复导入', async () => {
    let resolveImport!: (v: { success: boolean; count: number }) => void
    importFromBuiltinWordBankMock.mockImplementation(
      () => new Promise((resolve) => { resolveImport = resolve })
    )
    const { wrapper } = mountWord()
    await flushPromises()

    const card = wrapper.find('.guide-card-primary')
    await card.trigger('click')
    await flushPromises()

    // 导入中：disabled + aria-busy，UA 激活（click()）被阻止
    expect(card.attributes('disabled')).toBeDefined()
    expect(card.attributes('aria-busy')).toBe('true')
    ;(card.element as HTMLButtonElement).click()
    expect(importFromBuiltinWordBankMock).toHaveBeenCalledTimes(1)

    resolveImport({ success: true, count: 50 })
    await flushPromises()
    expect(wrapper.find('.guide-card-primary').attributes('disabled')).toBeUndefined()
    expect(wrapper.find('.guide-card-primary').attributes('aria-busy')).toBe('false')
    wrapper.unmount()
  })

  it('点击体验卡导入成功：埋点 starter50 并给出开始提示', async () => {
    importFromBuiltinWordBankMock.mockResolvedValue({ success: true, count: 50 })
    const successSpy = vi.spyOn(ElMessage, 'success').mockImplementation(() => ({}) as any)
    const { wrapper } = mountWord()
    await flushPromises()

    await wrapper.find('.guide-card-primary').trigger('click')
    await flushPromises()

    expect(importFromBuiltinWordBankMock).toHaveBeenCalledWith('default', 'cet4', { limit: 50 })
    expect(mocks.trackEvent).toHaveBeenCalledWith('onboarding', 'bank_import', 'starter50', 50)
    expect(successSpy).toHaveBeenCalledWith(expect.stringContaining('认识'))
    // 导入结束后 loading 态移除
    expect(wrapper.find('.guide-card-primary').classes()).not.toContain('loading')
    wrapper.unmount()
  })

  it('导入进行中再次点击被忽略，且卡片处于禁用态', async () => {
    let resolveImport!: (v: { success: boolean; count: number }) => void
    importFromBuiltinWordBankMock.mockImplementation(
      () => new Promise((resolve) => { resolveImport = resolve })
    )
    const { wrapper } = mountWord()
    await flushPromises()

    await wrapper.find('.guide-card-primary').trigger('click')
    await flushPromises()
    // 导入中：disabled + aria-busy（dispatchEvent 绕过 disabled 时 runStarterImport 防重仍拦截）
    expect(wrapper.find('.guide-card-primary').attributes('disabled')).toBeDefined()
    expect(wrapper.find('.guide-card-primary').attributes('aria-busy')).toBe('true')

    await wrapper.find('.guide-card-primary').trigger('click')
    expect(importFromBuiltinWordBankMock).toHaveBeenCalledTimes(1)

    resolveImport({ success: true, count: 50 })
    await flushPromises()
    expect(wrapper.find('.guide-card-primary').attributes('disabled')).toBeUndefined()
    wrapper.unmount()
  })

  it('导入失败时给出可见错误提示', async () => {
    importFromBuiltinWordBankMock.mockResolvedValue({ success: false, count: 0, error: '词库加载失败' })
    const errorSpy = vi.spyOn(ElMessage, 'error').mockImplementation(() => ({}) as any)
    const { wrapper } = mountWord()
    await flushPromises()

    await wrapper.find('.guide-card-primary').trigger('click')
    await flushPromises()

    expect(errorSpy).toHaveBeenCalledWith('词库加载失败')
    expect(mocks.trackEvent).not.toHaveBeenCalledWith('onboarding', 'bank_import', expect.anything(), expect.anything())
    wrapper.unmount()
  })
})

describe('Word.vue 当前单词 AI 入口', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    localStorage.setItem('slowlyrecord-onboarded', '1')
    localStorage.setItem('slowlyrecord_ai_assistant_enabled', '1')
  })

  it('点击后在原列表打开当前词条对话，并恢复主窗口', async () => {
    const word = makeWord('shop', { learnDate: new Date(0) })
    const { wrapper, pinia } = mountWord([word], {
      MyListItem: { name: 'MyListItem', props: ['word'], emits: ['ai-tutor'], template: '<button />' },
      AiAssistantDialog: true,
    })
    wrapper.findComponent({ name: 'MyListItem' }).vm.$emit('ai-tutor', word._id)
    await nextTick()
    await flushPromises()

    expect(mocks.routerPush).not.toHaveBeenCalled()
    expect(mocks.showMainWindow).toHaveBeenCalled()
    const dialog = wrapper.findComponent(AiAssistantDialog)
    expect(dialog.props('modelValue')).toBe(true)
    expect(dialog.props('word')).toMatchObject({ _id: word._id, text: 'shop' })

    const uiStore = useUiStore(pinia)
    const openSettings = vi.spyOn(uiStore, 'openSettingsDrawer')
    dialog.vm.$emit('open-settings')
    await nextTick()
    expect(openSettings).toHaveBeenCalledWith('apikey')
    expect(dialog.props('modelValue')).toBe(false)
    wrapper.unmount()
  })
})

describe('Word.vue AI 词库入口收进快速添加', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    localStorage.setItem('slowlyrecord-onboarded', '1')
    localStorage.setItem('slowlyrecord_ai_assistant_enabled', '1')
  })

  it('底部不再有独立 AI 按钮，快速添加浮层提供生成与检查修正选项', async () => {
    const word = makeWord('shop')
    const { wrapper } = mountWord([word], {
      AiWordListDialog: { name: 'AiWordListDialog', props: ['modelValue', 'mode'], template: '<div />' },
    })
    await nextTick()
    expect(wrapper.find('[data-testid="word-ai-menu"]').exists()).toBe(false)
    await wrapper.find('[title="快速添加单词"]').trigger('click')
    await nextTick()
    await flushPromises()
    const generate = document.body.querySelector('[data-testid="word-quick-ai-generate"]') as HTMLElement | null
    const fix = document.body.querySelector('[data-testid="word-quick-ai-fix"]') as HTMLElement | null
    expect(generate).toBeTruthy()
    expect(fix).toBeTruthy()
    generate!.click()
    await nextTick()
    await flushPromises()
    const dialog = wrapper.findComponent(AiWordListDialog)
    expect(dialog.exists()).toBe(true)
    expect(dialog.props('modelValue')).toBe(true)
    expect(dialog.props('mode')).toBe('generate')
    wrapper.unmount()
  })
})

describe('Word.vue 导入路径 AI 词库入口', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    localStorage.setItem('slowlyrecord-onboarded', '1')
    localStorage.setItem('slowlyrecord_ai_assistant_enabled', '1')
  })
  afterEach(() => {
    document.body.innerHTML = ''
  })

  it('导入对话框与词库管理提供生成/修改入口，生成结果写入明确目标库', async () => {
    const existing = makeWord('hola', { level: 7 })
    const targetBank = { id: 'bank-es', name: '西语商务', language: 'es', words: [existing], createdAt: 1, updatedAt: 1 }
    vi.mocked(getAllWordBanks).mockResolvedValue([targetBank])
    vi.mocked(getWordBank).mockResolvedValue(targetBank)
    const { wrapper, pinia } = mountWord([], {
      AiWordListDialog: { name: 'AiWordListDialog', props: ['modelValue', 'mode', 'scopeWords', 'bankName', 'languageName', 'existingWords'], template: '<div />' },
    })
    await flushPromises()
    const wordsStore = useWordsStore(pinia)
    wordsStore.currentWordBankId = 'bank-es'
    const importCard = wrapper.findAll('.guide-card').find(c => c.text().includes('导入内置词库'))!
    await importCard.trigger('click')
    await nextTick()
    await flushPromises()
    const generate = wrapper.find('[data-testid="word-import-ai-generate"]')
    const fix = wrapper.find('[data-testid="word-import-ai-fix"]')
    expect(generate.exists()).toBe(true)
    expect(fix.exists()).toBe(true)
    await generate.trigger('click')
    await nextTick()
    await flushPromises()

    const dialog = wrapper.findComponent(AiWordListDialog)
    expect(dialog.props('modelValue')).toBe(true)
    expect(dialog.props('mode')).toBe('generate')
    expect(dialog.props('bankName')).toBe('西语商务')
    expect(dialog.props('languageName')).toBe('西班牙语')
    expect(dialog.props('existingWords')).toContain('hola')

    const applySpy = vi.spyOn(wordsStore, 'addAndUpdateWordsToBank').mockResolvedValue(true)
    dialog.vm.$emit('apply', { mode: 'generate', entries: [{ text: 'plazo', explains: '期限' }, { text: 'hola', explains: '你好' }] })
    await flushPromises()
    expect(applySpy).toHaveBeenCalledWith('bank-es', [expect.objectContaining({ text: 'plazo' })])
    wrapper.unmount()
  })

  it('AI 总开关关闭时导入对话框不显示模块内 AI 按钮', async () => {
    localStorage.setItem('slowlyrecord_ai_assistant_enabled', '0')
    const { wrapper } = mountWord([])
    await flushPromises()
    const importCard = wrapper.findAll('.guide-card').find(c => c.text().includes('导入内置词库'))!
    await importCard.trigger('click')
    await nextTick()
    expect(document.body.querySelector('[data-testid="word-import-ai-tools"]')).toBeNull()
    wrapper.unmount()
  })
})

describe('Word.vue review.first_complete 现口径', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    localStorage.clear()
    localStorage.setItem('slowlyrecord-onboarded', '1')
  })

  it('待复习队列清零且词库非空时只上报一次', async () => {
    const word = makeWord('hello')
    const { wrapper, pinia } = mountWord([word])
    const wordsStore = useWordsStore(pinia)

    // 初始有待复习词：不触发
    await flushPromises()
    expect(mocks.trackEvent).not.toHaveBeenCalledWith('review', 'first_complete')

    // 复习完成（队列清零）→ 上报一次
    wordsStore.words[0].isReview = false
    await flushPromises()
    expect(mocks.trackEvent).toHaveBeenCalledWith('review', 'first_complete')

    // 再次出现到期词又清零：不重复上报（本机一次性）
    wordsStore.words[0].isReview = true
    await flushPromises()
    wordsStore.words[0].isReview = false
    await flushPromises()
    const firstCompleteCalls = mocks.trackEvent.mock.calls.filter(c => c[0] === 'review' && c[1] === 'first_complete')
    expect(firstCompleteCalls).toHaveLength(1)
    wrapper.unmount()
  })

  it('词库为空时不误报（清空全部词后进入完成态不算首次复习）', async () => {
    const { wrapper } = mountWord([])
    await flushPromises()
    expect(mocks.trackEvent).not.toHaveBeenCalledWith('review', 'first_complete')
    wrapper.unmount()
  })
})

describe('Word.vue 首启引导标记', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    localStorage.clear()
  })

  afterEach(() => {
    document.body.innerHTML = ''
  })

  function onboardingVisible(wrapper: ReturnType<typeof mountWord>['wrapper']) {
    return wrapper.findComponent({ name: 'onboarding-overlay' }).props('modelValue')
  }

  it('老用户（无标记但词库有词）不显示引导，并补写已引导标记', async () => {
    const { wrapper } = mountWord([makeWord('hello')])
    await flushPromises()

    expect(onboardingVisible(wrapper)).toBe(false)
    expect(localStorage.getItem('slowlyrecord-onboarded')).toBe('1')
    wrapper.unmount()
  })

  it('首次加载未完成前只显示加载占位，不闪空态引导；加载出待复习词后直接进列表', async () => {
    localStorage.setItem('slowlyrecord-onboarded', '1')
    let releaseLoad!: () => void
    const { wrapper } = mountWord([], {}, (pinia) => {
      const store = useWordsStore(pinia)
      vi.spyOn(store, 'listWords').mockImplementation(() => new Promise(resolve => {
        releaseLoad = () => {
          store.words = [makeWord('loaded-word')]
          resolve(store.words)
        }
      }))
    })

    expect(wrapper.find('[data-testid="word-list-loading"]').exists()).toBe(true)
    expect(wrapper.find('.guide-cards').exists()).toBe(false)
    releaseLoad()
    await flushPromises()
    expect(wrapper.find('[data-testid="word-list-loading"]').exists()).toBe(false)
    expect(wrapper.find('.words-page').exists()).toBe(true)
    expect(wrapper.find('.guide-cards').exists()).toBe(false)
    wrapper.unmount()
  })

  it('新用户（无标记且词库为空）仍显示引导，且不写标记', async () => {
    const { wrapper } = mountWord([])
    await flushPromises()

    expect(onboardingVisible(wrapper)).toBe(true)
    expect(localStorage.getItem('slowlyrecord-onboarded')).toBeNull()
    wrapper.unmount()
  })
})

describe('Word.vue 当前词与页面快捷键', () => {
  // 带 isCurrent 类渲染的 MyListItem 桩，便于断言当前词落点
  const currentItemStub = {
    name: 'MyListItem',
    props: ['word', 'isCurrent', 'disableActions', 'showExplained', 'wordIndex', 'modelValue'],
    emits: ['delete', 'toggle-explained', 'answered', 'activate', 'update:modelValue'],
    setup(props: { word: WordType; isCurrent: boolean }) {
      return () => h('div', {class: ['stub-item', {'is-current': props.isCurrent}]}, props.word.text)
    },
  }

  const mountedWrappers: Array<ReturnType<typeof mount>> = []

  function mountCurrent(words: WordType[], shortcutBindings: Record<string, string> = {}, attachToBody = false) {
    const pinia = createTestingPinia({initialState: {words: {words, currentWordBankId: 'default', shortcutEnabled: true, shortcutBindings}}})
    const wrapper = mount(Word, {
      ...(attachToBody ? {attachTo: document.body} : {}),
      global: {
        plugins: [pinia, ElementPlus],
        stubs: {
          DetailDrawer: true,
          MyListItem: currentItemStub,
          WordFilter: true,
          WordBookCreateDialog: true,
          OnboardingOverlay: true,
          DynamicScroller: scrollerStub,
          DynamicScrollerItem: {setup(_: any, {slots}: any) { return () => h('div', slots.default?.()) }},
        },
      },
    })
    const wordsStore = useWordsStore(pinia)
    // addAndUpdateWord 打桩但同步反映到 state（模拟 store 内 splice 替换，不触 DB），让列表刷新链路真实走通
    vi.mocked(wordsStore.addAndUpdateWord).mockImplementation(async (w: WordType) => {
      const i = wordsStore.words.findIndex(x => x._id === w._id)
      if (i !== -1) wordsStore.words.splice(i, 1, w)
    })
    mountedWrappers.push(wrapper)
    return {wrapper, wordsStore}
  }

  const pressKey = (key: string, init: KeyboardEventInit = {}) => {
    window.dispatchEvent(new KeyboardEvent('keydown', {key, shiftKey: true, bubbles: true, ...init}))
  }

  const currentText = (wrapper: ReturnType<typeof mount> ) =>
    wrapper.findAll('.stub-item').filter(c => c.classes().includes('is-current')).map(c => c.text())

  beforeEach(() => {
    vi.clearAllMocks()
    localStorage.setItem('slowlyrecord-onboarded', '1')
  })

  afterEach(() => {
    // 断言失败时 unmount 会被跳过，统一兜底回收，避免 window 级 keydown 监听器泄漏到后续用例
    while (mountedWrappers.length) mountedWrappers.pop()!.unmount()
    document.body.innerHTML = ''
  })

  it('初始当前词为列表第一项', async () => {
    const {wrapper} = mountCurrent([makeWord('a'), makeWord('b')])
    await nextTick()
    expect(currentText(wrapper)).toEqual(['a'])
    wrapper.unmount()
  })

  it('Shift+R 连续快按：当前词顺序推进，每词等级只变一次', async () => {
    const {wrapper, wordsStore} = mountCurrent([makeWord('a'), makeWord('b'), makeWord('c')])
    await nextTick()

    pressKey('R')
    await nextTick()
    expect(currentText(wrapper)).toEqual(['b'])
    pressKey('R')
    await nextTick()
    expect(currentText(wrapper)).toEqual(['c'])
    pressKey('R')
    await nextTick()
    // 全部记住后列表清空：仅清空当前词，无额外交互
    expect(currentText(wrapper)).toEqual([])

    const answeredIds = vi.mocked(wordsStore.addAndUpdateWord).mock.calls.map(c => (c[0] as WordType)._id)
    expect(answeredIds).toEqual(['id-a', 'id-b', 'id-c'])
    // 每词只升级一次（level 1 → 2）
    vi.mocked(wordsStore.addAndUpdateWord).mock.calls.forEach(c => {
      expect((c[0] as WordType).level).toBe(2)
    })
    // 只看 review.answer 作答埋点（队列清零会额外上报一次 review.first_complete，属正常行为）
    const answerCalls = mocks.trackEvent.mock.calls.filter(c => c[0] === 'review' && c[1] === 'answer')
    expect(answerCalls).toHaveLength(3)
    wrapper.unmount()
  })

  it('待复习/已复习列表排除满级词，已记完只保留满级词', async () => {
    const {wrapper, wordsStore} = mountCurrent([
      makeWord('due-normal', {isReview: true, level: 5}),
      makeWord('due-level12', {isReview: true, level: 12, remember: false}),
      makeWord('due-remembered', {isReview: true, level: 5, remember: true}),
      makeWord('reviewed-normal', {isReview: false, level: 5}),
      makeWord('reviewed-level12', {isReview: false, level: 12, remember: false}),
    ])
    await nextTick()

    wordsStore.listMode = 0
    await nextTick()
    expect(wrapper.findAll('.stub-item').map(c => c.text())).toEqual(['due-normal'])

    wordsStore.listMode = 1
    await nextTick()
    expect(wrapper.findAll('.stub-item').map(c => c.text())).toEqual(['reviewed-normal'])

    wordsStore.listMode = 2
    await nextTick()
    expect(wrapper.findAll('.stub-item').map(c => c.text())).toEqual(['due-level12', 'due-remembered', 'reviewed-level12'])
    wrapper.unmount()
  })

  it('event.repeat 长按连发不触发作答', async () => {
    const {wrapper, wordsStore} = mountCurrent([makeWord('a'), makeWord('b')])
    await nextTick()

    pressKey('R', {repeat: true})
    await nextTick()

    expect(wordsStore.addAndUpdateWord).not.toHaveBeenCalled()
    // 当前词不变，未被连发重置
    expect(currentText(wrapper)).toEqual(['a'])
    wrapper.unmount()
  })

  it('IME 组合期（isComposing）不触发作答', async () => {
    const {wrapper, wordsStore} = mountCurrent([makeWord('a'), makeWord('b')])
    await nextTick()

    const event = new KeyboardEvent('keydown', {key: 'R', shiftKey: true, bubbles: true})
    Object.defineProperty(event, 'isComposing', {value: true})
    window.dispatchEvent(event)
    await nextTick()

    expect(wordsStore.addAndUpdateWord).not.toHaveBeenCalled()
    expect(currentText(wrapper)).toEqual(['a'])
    wrapper.unmount()
  })

  it('输入态（input / contenteditable）内按键不触发作答', async () => {
    const {wrapper, wordsStore} = mountCurrent([makeWord('a'), makeWord('b')])
    await nextTick()

    const input = document.createElement('input')
    document.body.appendChild(input)
    input.dispatchEvent(new KeyboardEvent('keydown', {key: 'R', shiftKey: true, bubbles: true}))
    await nextTick()
    expect(wordsStore.addAndUpdateWord).not.toHaveBeenCalled()

    const editable = document.createElement('div')
    // jsdom 不计算 isContentEditable，手动补丁模拟可编辑态
    Object.defineProperty(editable, 'isContentEditable', {value: true})
    document.body.appendChild(editable)
    editable.dispatchEvent(new KeyboardEvent('keydown', {key: 'F', shiftKey: true, bubbles: true}))
    await nextTick()
    expect(wordsStore.addAndUpdateWord).not.toHaveBeenCalled()
    expect(currentText(wrapper)).toEqual(['a'])
    wrapper.unmount()
  })

  it('切换 listMode 与列表变化不重置当前词', async () => {
    const {wrapper, wordsStore} = mountCurrent([makeWord('a'), makeWord('b'), makeWord('c')])
    await nextTick()

    // 模拟点击第二条：activate 设为当前词
    wrapper.findAllComponents(currentItemStub)[1].vm.$emit('activate', 'id-b')
    await nextTick()
    expect(currentText(wrapper)).toEqual(['b'])

    // 切换 listMode（全部模式下三个词都可见）→ 当前词保持 b
    wordsStore.listMode = 3
    await nextTick()
    expect(currentText(wrapper)).toEqual(['b'])

    // 其它词被移除（如删除第一条）→ 当前词仍保持 b
    wordsStore.words.splice(0, 1)
    await nextTick()
    expect(currentText(wrapper)).toEqual(['b'])
    wrapper.unmount()
  })

  it('作答移除当前词后按移除前索引落点（中间词→后一个）', async () => {
    const {wrapper, wordsStore} = mountCurrent([makeWord('a'), makeWord('b'), makeWord('c'), makeWord('d')])
    await nextTick()

    wrapper.findAllComponents(currentItemStub)[1].vm.$emit('activate', 'id-b')
    await nextTick()
    pressKey('R')
    await nextTick()

    expect(currentText(wrapper)).toEqual(['c'])
    // 记住的是 b，不是重置回第一个 a
    expect((vi.mocked(wordsStore.addAndUpdateWord).mock.calls[0][0] as WordType)._id).toBe('id-b')
    wrapper.unmount()
  })

  it('新词定位请求（pendingLocateWordText）消费后定位到该词', async () => {
    const {wrapper, wordsStore} = mountCurrent([makeWord('a'), makeWord('b')])
    await nextTick()
    expect(currentText(wrapper)).toEqual(['a'])

    wordsStore.pendingLocateWordText = 'b'
    await flushPromises()
    expect(currentText(wrapper)).toEqual(['b'])
    // 消费后清空
    expect(wordsStore.pendingLocateWordText).toBe('')
    wrapper.unmount()
  })

  it('定位目标被当前 listMode 过滤时切「全部」模式兜底', async () => {
    const {wrapper, wordsStore} = mountCurrent([makeWord('a'), makeWord('x', {isReview: false})])
    await nextTick()

    wordsStore.pendingLocateWordText = 'x'
    await flushPromises()

    expect(wordsStore.listMode).toBe(3)
    expect(currentText(wrapper)).toEqual(['x'])
    wrapper.unmount()
  })

  it('Shift+P 同一词连续两次都触发发音（不参与幂等，可重听）', async () => {
    const {wrapper} = mountCurrent([makeWord('a')])
    await nextTick()

    pressKey('P')
    await nextTick()
    pressKey('P')
    await nextTick()

    expect(actionMocks.playWordPronunciation).toHaveBeenCalledTimes(2)
    wrapper.unmount()
  })

  it('Shift+T 同一词连续两次：释义收起再展开，explainedHidden 回到原值（不参与幂等）', async () => {
    const {wrapper, wordsStore} = mountCurrent([makeWord('a', {explainedHidden: true})])
    await nextTick()

    pressKey('T')
    await nextTick()
    expect(wordsStore.words[0].explainedHidden).toBe(false)

    pressKey('T')
    await nextTick()
    expect(wordsStore.words[0].explainedHidden).toBe(true)
    wrapper.unmount()
  })

  it('幂等仍生效：同一词未切走前第二次 remember 被忽略', async () => {
    const {wrapper, wordsStore} = mountCurrent([makeWord('a'), makeWord('b')])
    await nextTick()

    // 模拟列表刷新滞后（异步落库未完成、词仍留在当前视图）：第一次 remember 后 currentWordId 未切走
    vi.mocked(wordsStore.addAndUpdateWord).mockImplementation(async () => {})
    pressKey('R')
    await nextTick()
    pressKey('R')
    await nextTick()

    expect(vi.mocked(wordsStore.addAndUpdateWord)).toHaveBeenCalledTimes(1)
    wrapper.unmount()
  })

  it('真实挂载到 document.body 时，隐藏的 el-overlay（display:none）不误拦截快捷键', async () => {
    const {wrapper, wordsStore} = mountCurrent([makeWord('a'), makeWord('b')], {}, true)
    await nextTick()
    const overlays = Array.from(document.querySelectorAll<HTMLElement>('.el-overlay'))
    expect(overlays.length).toBeGreaterThan(0)
    expect(overlays.every(el => el.style.display === 'none')).toBe(true)

    pressKey('R')
    await nextTick()
    expect(wordsStore.addAndUpdateWord).toHaveBeenCalledTimes(1)
    wrapper.unmount()
  })

  it('单字母（无修饰键）绑定：按 r 直接记住并推进，原 Shift+R 不再命中', async () => {
    const {wrapper, wordsStore} = mountCurrent([makeWord('a'), makeWord('b')], {'list.remember': 'r'})
    await nextTick()

    window.dispatchEvent(new KeyboardEvent('keydown', {key: 'R', shiftKey: true, bubbles: true}))
    await nextTick()
    expect(wordsStore.addAndUpdateWord).not.toHaveBeenCalled()
    expect(currentText(wrapper)).toEqual(['a'])

    window.dispatchEvent(new KeyboardEvent('keydown', {key: 'r', bubbles: true}))
    await nextTick()
    expect(currentText(wrapper)).toEqual(['b'])
    expect((vi.mocked(wordsStore.addAndUpdateWord).mock.calls[0][0] as WordType)._id).toBe('id-a')
    wrapper.unmount()
  })

  it('禁用单项（空字符串）后对应按键不触发，其他动作不受影响', async () => {
    const {wrapper, wordsStore} = mountCurrent([makeWord('a'), makeWord('b')], {'list.remember': '', 'list.play': 'p'})
    await nextTick()

    pressKey('R')
    await nextTick()
    expect(wordsStore.addAndUpdateWord).not.toHaveBeenCalled()
    expect(currentText(wrapper)).toEqual(['a'])

    window.dispatchEvent(new KeyboardEvent('keydown', {key: 'p', bubbles: true}))
    window.dispatchEvent(new KeyboardEvent('keydown', {key: 'p', bubbles: true}))
    await nextTick()
    expect(actionMocks.playWordPronunciation).toHaveBeenCalledTimes(2)
    wrapper.unmount()
  })

  it('单字母绑定在输入框内与 IME 组合期不触发', async () => {
    const {wrapper, wordsStore} = mountCurrent([makeWord('a'), makeWord('b')], {'list.remember': 'r'})
    await nextTick()

    const input = document.createElement('input')
    document.body.appendChild(input)
    input.dispatchEvent(new KeyboardEvent('keydown', {key: 'r', bubbles: true}))
    await nextTick()
    expect(wordsStore.addAndUpdateWord).not.toHaveBeenCalled()

    const composing = new KeyboardEvent('keydown', {key: 'r', bubbles: true})
    Object.defineProperty(composing, 'isComposing', {value: true})
    window.dispatchEvent(composing)
    await nextTick()
    expect(wordsStore.addAndUpdateWord).not.toHaveBeenCalled()
    expect(currentText(wrapper)).toEqual(['a'])
    wrapper.unmount()
  })
})
