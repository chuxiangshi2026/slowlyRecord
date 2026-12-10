// @vitest-environment jsdom
/**
 * 听写页（Dictation.vue）快捷键自定义与输入态守卫测试：
 * - 默认 Space 发音 / Enter 跳过 / Shift+H 提示在拼写输入框聚焦时保持原行为
 * - 单字母绑定在拼写输入框内不抢键（正常打字），焦点移出输入框后生效
 * - IME 组合期（isComposing）与长按连发（event.repeat）不触发
 * - 单项禁用与 shortcutEnabled 总开关
 */
import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest'
import {nextTick} from 'vue'
import {flushPromises, mount} from '@vue/test-utils'
import {createTestingPinia} from '@pinia/testing'
import ElementPlus from 'element-plus'
import {Edit} from '@element-plus/icons-vue'
import SpeakerIcon from '@/components/icons/SpeakerIcon.vue'
import Dictation from './Dictation.vue'
import {useWordsStore} from '@/stores/words'
import type {Word as WordType} from '@/types/words'

vi.mock('vue-router', () => ({
  useRoute: () => ({name: 'dictation', path: '/dictation', query: {}, meta: {}, params: {}}),
  useRouter: () => ({push: vi.fn(), replace: vi.fn(), back: vi.fn()}),
}))
vi.mock('@/utils/wordbank-manager', () => ({
  getCurrentWordBankId: vi.fn(async () => 'default'),
  getAllWordBanks: vi.fn(async () => []),
  createWordBank: vi.fn(),
  deleteWordBank: vi.fn(),
  importFromBuiltinWordBank: vi.fn(),
}))
vi.mock('@/adapters/platform', () => ({isUtools: () => false}))
vi.mock('@/adapters/window', () => ({showMainWindow: vi.fn()}))
vi.mock('@/utils/phonetic-util', () => ({
  ensurePhonetic: vi.fn(),
  isValidPhonetic: vi.fn(() => false),
  lookupPhoneticSync: vi.fn(() => ''),
}))

const speakMock = vi.fn()
const cancelMock = vi.fn()

function makeWord(text: string, overrides: Partial<WordType> = {}): WordType {
  return {
    _id: `id-${text}`,
    text,
    explains: '释义',
    isReview: true,
    remember: false,
    level: 5,
    ctime: new Date(Date.now() - 86400000),
    learnDate: new Date(Date.now() - 86400000),
    ...overrides,
  } as WordType
}

const mountedWrappers: Array<ReturnType<typeof mount>> = []

function mountDictation(options: {words?: WordType[]; shortcutEnabled?: boolean; shortcutBindings?: Record<string, string>} = {}) {
  const pinia = createTestingPinia({
    initialState: {
      words: {
        words: options.words ?? [makeWord('hello'), makeWord('world')],
        currentWordBankId: 'default',
        shortcutEnabled: options.shortcutEnabled ?? true,
        shortcutBindings: options.shortcutBindings ?? {},
      },
    },
  })
  const wrapper = mount(Dictation, {
    attachTo: document.body,
    global: {
      plugins: [pinia, ElementPlus],
      stubs: {
        DetailDrawer: true,
        WordFilter: true,
        ArrowLeft: true,
        VideoPlay: true,
      },
    },
  })
  mountedWrappers.push(wrapper)
  return {wrapper, wordsStore: useWordsStore(pinia)}
}

async function mountReadyDictation(options: Parameters<typeof mountDictation>[0] = {}) {
  const mounted = mountDictation(options)
  await flushPromises()
  // 关闭后续自动发音，并等挂载时已排定的 300ms 自动播放/100ms 聚焦定时器全部落地
  await mounted.wrapper.findComponent(SpeakerIcon).trigger('click')
  await new Promise(r => setTimeout(r, 350))
  speakMock.mockClear()
  return mounted
}

const dispatchKey = (target: EventTarget, key: string, init: KeyboardEventInit = {}) => {
  const event = new KeyboardEvent('keydown', {key, bubbles: true, cancelable: true, ...init})
  target.dispatchEvent(event)
  return event
}

describe('Dictation.vue 快捷键与输入态守卫', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    localStorage.clear()
    ;(globalThis as any).SpeechSynthesisUtterance = class {
      text: string
      lang = ''
      rate = 1
      constructor(text: string) { this.text = text }
    }
    Object.defineProperty(window, 'speechSynthesis', {
      configurable: true,
      value: {speak: speakMock, cancel: cancelMock},
    })
  })

  afterEach(() => {
    while (mountedWrappers.length) mountedWrappers.pop()!.unmount()
    document.body.innerHTML = ''
    vi.useRealTimers()
  })

  it('拼写输入框聚焦时，默认 Space 发音、Enter 跳过、Shift+H 提示、Shift+F 忘记保持原行为', async () => {
    const {wrapper, wordsStore} = await mountReadyDictation()
    vi.mocked(wordsStore.addAndUpdateWord).mockResolvedValue(undefined)
    vi.mocked(wordsStore.upReview).mockResolvedValue(undefined)

    // 1. 给一半字母模式：拼写输入框聚焦时 Shift+H 触发提示闪烁
    const letterInput = wrapper.find('.letter-input')
    expect(letterInput.exists()).toBe(true)
    ;(letterInput.element as HTMLInputElement).focus()
    const hintEvent = dispatchKey(letterInput.element, 'H', {shiftKey: true})
    await nextTick()
    expect(hintEvent.defaultPrevented).toBe(true)
    expect(wrapper.findAll('.letter-slot.flashing').length).toBeGreaterThan(0)
    // 等 showPartialHint 的 900ms 恢复定时器执行完，避免切换模式后回写已清空的 partialSlots
    await new Promise(r => setTimeout(r, 950))

    // 2. 切到全盲模式：.hidden-input 聚焦时 Space 发音、Shift+F 忘记
    await wrapper.findComponent(Edit).trigger('click')
    await nextTick()
    const input = wrapper.find('.hidden-input')
    expect(input.exists()).toBe(true)
    ;(input.element as HTMLInputElement).focus()

    const spaceEvent = dispatchKey(input.element, ' ')
    await nextTick()
    expect(spaceEvent.defaultPrevented).toBe(true)
    expect(speakMock).toHaveBeenCalledTimes(1)
    expect((input.element as HTMLInputElement).value).toBe('')

    const forgetEvent = dispatchKey(input.element, 'F', {shiftKey: true})
    await flushPromises()
    expect(forgetEvent.defaultPrevented).toBe(true)
    expect(wordsStore.addAndUpdateWord).toHaveBeenCalledTimes(1)
    expect((vi.mocked(wordsStore.addAndUpdateWord).mock.calls[0][0] as WordType).level).toBe(1)
  })

  it('单字母绑定：拼写输入框内正常打字不抢键，焦点移出输入框后触发动作', async () => {
    const {wrapper, wordsStore} = await mountReadyDictation({
      shortcutBindings: {'dictation.hint': 'h', 'dictation.forget': 'f'},
    })
    vi.mocked(wordsStore.addAndUpdateWord).mockResolvedValue(undefined)
    vi.mocked(wordsStore.upReview).mockResolvedValue(undefined)

    // 1. 给一半字母模式：在 .letter-input 中键入 h / f 不触发提示或忘记
    const letterInputs = wrapper.findAll('.letter-input')
    expect(letterInputs.length).toBeGreaterThanOrEqual(2)
    for (const [i, key] of ['h', 'f'].entries()) {
      const slot = letterInputs[i]
      ;(slot.element as HTMLInputElement).focus()
      dispatchKey(slot.element, key)
      await slot.setValue(key)
    }
    await flushPromises()
    expect(wordsStore.addAndUpdateWord).not.toHaveBeenCalled()
    expect(wrapper.findAll('.letter-slot.flashing')).toHaveLength(0)

    // 2. 焦点移到非输入态容器后，单字母 h 在拼写模式下触发提示闪烁
    const panel = wrapper.find('.review-panel')
    ;(panel.element as HTMLElement).focus()
    dispatchKey(panel.element, 'h')
    await nextTick()
    expect(wrapper.findAll('.letter-slot.flashing').length).toBeGreaterThan(0)
    await new Promise(r => setTimeout(r, 950))

    // 3. 全盲模式：在 .hidden-input 中键入 h / f 同样不抢键，移出输入框后 f 触发忘记
    await wrapper.findComponent(Edit).trigger('click')
    await nextTick()
    const input = wrapper.find('.hidden-input')
    const el = input.element as HTMLInputElement
    el.focus()
    el.value = 'h'
    dispatchKey(el, 'h')
    await input.trigger('input')
    await nextTick()
    expect(wordsStore.addAndUpdateWord).not.toHaveBeenCalled()
    expect(wrapper.findAll('.input-slot.flashing')).toHaveLength(0)

    el.value = 'hf'
    dispatchKey(el, 'f')
    await input.trigger('input')
    await flushPromises()
    expect(wordsStore.addAndUpdateWord).not.toHaveBeenCalled()

    ;(panel.element as HTMLElement).focus()
    dispatchKey(panel.element, 'f')
    await flushPromises()
    expect(wordsStore.addAndUpdateWord).toHaveBeenCalledTimes(1)
  })

  it('IME 组合期与 event.repeat 长按连发不触发快捷键', async () => {
    const {wrapper} = await mountReadyDictation({
      shortcutBindings: {'dictation.hint': 'h', 'dictation.play': 'p'},
    })
    const panel = wrapper.find('.review-panel').element

    const composing = new KeyboardEvent('keydown', {key: 'h', bubbles: true, cancelable: true})
    Object.defineProperty(composing, 'isComposing', {value: true})
    panel.dispatchEvent(composing)
    await nextTick()
    expect(wrapper.findAll('.input-slot.flashing')).toHaveLength(0)

    dispatchKey(panel, 'p', {repeat: true})
    await nextTick()
    expect(speakMock).not.toHaveBeenCalled()

    dispatchKey(panel, 'p')
    await nextTick()
    expect(speakMock).toHaveBeenCalledTimes(1)
  })

  it('单项禁用后不触发；shortcutEnabled 总开关关闭时全部不触发', async () => {
    const {wrapper} = await mountReadyDictation({shortcutBindings: {'dictation.play': ''}})
    const panel = wrapper.find('.review-panel').element

    dispatchKey(panel, ' ')
    dispatchKey(panel, 'Enter')
    await flushPromises()
    expect(speakMock).not.toHaveBeenCalled()

    const {wrapper: disabledWrapper} = await mountReadyDictation({shortcutEnabled: false})
    const disabledPanel = disabledWrapper.find('.review-panel').element
    dispatchKey(disabledPanel, ' ')
    dispatchKey(disabledPanel, 'h', {shiftKey: true})
    await nextTick()
    expect(speakMock).not.toHaveBeenCalled()
    expect(disabledWrapper.findAll('.input-slot.flashing')).toHaveLength(0)
  })
})
