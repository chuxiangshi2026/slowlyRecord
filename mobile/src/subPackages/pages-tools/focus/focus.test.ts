// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount, type VueWrapper } from '@vue/test-utils'
import FocusPage from './focus.vue'
import { loadSession, saveSession } from './focus-session'

const lifecycle = vi.hoisted(() => ({
  query: undefined as Record<string, unknown> | undefined,
  load: undefined as ((opt?: any) => void) | undefined,
  hide: undefined as (() => void) | undefined,
  show: undefined as (() => void) | undefined,
  unload: undefined as (() => void) | undefined,
}))

const audio = vi.hoisted(() => ({
  stop: vi.fn(),
  playAudio: vi.fn(() => Promise.resolve()),
  prefetchAudio: vi.fn(),
  getCachedPath: vi.fn(() => null),
  speakWord: vi.fn(),
  stopSpeaking: vi.fn(),
  prefetchWords: vi.fn(),
  listenCtor: vi.fn(),
  listenStart: vi.fn(),
  listenResume: vi.fn(),
  listenPause: vi.fn(),
  listenSkipPause: vi.fn(),
  listenInstances: [] as any[],
  interruptBegin: undefined as (() => void) | undefined,
  interruptEnd: undefined as (() => void) | undefined,
  offInterruptBegin: vi.fn(),
  offInterruptEnd: vi.fn(),
}))

vi.mock('@dcloudio/uni-app', () => ({
  onLoad: (callback: (opt?: any) => void) => { lifecycle.load = callback; callback(lifecycle.query) },
  onHide: (callback: () => void) => { lifecycle.hide = callback },
  onShow: (callback: () => void) => { lifecycle.show = callback },
  onUnload: (callback: () => void) => { lifecycle.unload = callback },
}))

vi.mock('@/stores/useTheme', () => ({
  useTheme: () => ({ themeClass: 'theme-light sr-palette-jade' }),
}))

vi.mock('@/stores/useMobileWords', async () => {
  const { ref } = await import('vue')
  const state = { words: ref<any[]>([]) }
  const store = {
    __state: state,
    currentBankId: 'default',
    currentLanguage: 'en',
    currentProfile: {},
    loadWords: vi.fn(async () => {}),
    get words() { return state.words.value },
    get reviewWords() { return state.words.value },
    getBankById: () => ({ id: 'default', name: '默认词库' }),
    markAsRemembered: vi.fn(),
    markAsForgotten: vi.fn(),
    updateWordLevel: vi.fn(),
  }
  return { useMobileWords: () => store }
})

vi.mock('@/adapters/index', () => ({
  getTtsAdapter: () => ({
    stop: audio.stop,
    playAudio: audio.playAudio,
    prefetchAudio: audio.prefetchAudio,
    getCachedPath: audio.getCachedPath,
  }),
}))

vi.mock('@/utils/word-audio', () => ({
  speakWord: audio.speakWord,
  stopSpeaking: audio.stopSpeaking,
  prefetchWords: audio.prefetchWords,
}))

vi.mock('./listen-play', () => ({
  ListenPlayer: class {
    isPlaying = false
    isFinished = false
    constructor() { audio.listenCtor(); audio.listenInstances.push(this) }
    start() { this.isPlaying = true; audio.listenStart() }
    resume() { this.isPlaying = true; audio.listenResume() }
    pause() { this.isPlaying = false; audio.listenPause() }
    destroy() { this.isPlaying = false }
    next() {}
    prev() {}
    skipScheduledPause() { audio.listenSkipPause() }
  },
}))

/** fake 原生 BackgroundAudioManager：捕获事件回调，可手动派发锁屏/系统事件 */
function createBgDouble() {
  const listeners = new Map<string, Array<(arg?: any) => void>>()
  const registered = (event: string) => (callback: (arg?: any) => void) => {
    const callbacks = listeners.get(event) || []
    callbacks.push(callback)
    listeners.set(event, callbacks)
  }
  const bg: any = {
    title: '',
    src: '',
    paused: false,
    onEnded: registered('ended'),
    onError: registered('error'),
    onCanplay: registered('canplay'),
    onTimeUpdate: registered('timeupdate'),
    onWaiting: registered('waiting'),
    onPlay: registered('play'),
    onPause: registered('pause'),
    onStop: registered('stop'),
    onNext: registered('next'),
    onPrev: registered('prev'),
    play: vi.fn(() => { bg.paused = false }),
    pause: vi.fn(() => { bg.paused = true }),
    stop: vi.fn(() => { bg.paused = true }),
  }
  const emit = (event: string, arg?: any) => {
    for (const cb of listeners.get(event) || []) cb(arg)
  }
  return { bg, emit }
}

const words = [
  { id: 'w1', word: 'apple', meaning: '苹果', bankId: 'default' },
  { id: 'w2', word: 'banana', meaning: '香蕉', bankId: 'default' },
]

let storage: Map<string, any>
let wrappers: VueWrapper[]

function seedSettings(mode: 'standard' | 'listen') {
  storage.set('slowlyrecord-focus-settings', { mode, autoPlay: false, intervalSec: 0, order: 'default' })
}

function mountPage(loadQuery?: Record<string, unknown>) {
  lifecycle.query = loadQuery
  const wrapper = mount(FocusPage, { global: { mixins: [{ computed: { themeClass: () => '' } }] } })
  wrappers.push(wrapper)
  return wrapper
}

describe('focus.vue 会话与卸载生命周期', () => {
  beforeEach(async () => {
    const { useMobileWords } = await import('@/stores/useMobileWords')
    const store = useMobileWords() as any
    storage = new Map()
    wrappers = []
    lifecycle.query = undefined
    lifecycle.load = undefined
    lifecycle.hide = undefined
    lifecycle.show = undefined
    lifecycle.unload = undefined
    store.__state.words.value = []
    store.currentBankId = 'default'
    store.loadWords.mockReset()
    store.loadWords.mockImplementation(async () => {
      store.__state.words.value = words
    })
    audio.listenCtor.mockClear()
    audio.listenStart.mockClear()
    audio.listenResume.mockClear()
    audio.listenPause.mockClear()
    audio.listenSkipPause.mockClear()
    audio.listenInstances.length = 0
    audio.playAudio.mockClear()
    audio.speakWord.mockClear()
    audio.stopSpeaking.mockClear()
    audio.stop.mockClear()
    audio.interruptBegin = undefined
    audio.interruptEnd = undefined
    audio.offInterruptBegin.mockClear()
    audio.offInterruptEnd.mockClear()

    vi.stubGlobal('uni', {
      getStorageSync: (key: string) => storage.get(key) ?? '',
      setStorageSync: (key: string, value: unknown) => { storage.set(key, value) },
      removeStorageSync: (key: string) => { storage.delete(key) },
      getWindowInfo: () => ({ windowWidth: 375 }),
      setKeepScreenOn: vi.fn(),
      showToast: vi.fn(),
      navigateBack: vi.fn(),
      onAccelerometerChange: vi.fn(),
      offAccelerometerChange: vi.fn(),
      onAudioInterruptionBegin: vi.fn((cb: () => void) => { audio.interruptBegin = cb }),
      onAudioInterruptionEnd: vi.fn((cb: () => void) => { audio.interruptEnd = cb }),
      offAudioInterruptionBegin: audio.offInterruptBegin,
      offAudioInterruptionEnd: audio.offInterruptEnd,
    })
  })

  afterEach(() => {
    for (const wrapper of wrappers) {
      lifecycle.unload?.()
      wrapper.unmount()
    }
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
  })

  it('词库加载未完成就切后台并退出时保留旧进度，且加载完成后不会重新起播', async () => {
    const { useMobileWords } = await import('@/stores/useMobileWords')
    const store = useMobileWords() as any
    seedSettings('listen')
    saveSession({
      bankId: 'default',
      wordIds: ['w1', 'w2'],
      currentIndex: 1,
      rememberCount: 3,
      forgetCount: 1,
      skipCount: 2,
    })

    let finishLoad!: () => void
    store.loadWords.mockImplementation(() => new Promise<void>((resolve) => {
      finishLoad = () => {
        store.__state.words.value = words
        resolve()
      }
    }))

    mountPage()
    expect(store.loadWords).toHaveBeenCalledTimes(1)
    lifecycle.hide?.()
    lifecycle.unload?.()

    const kept = loadSession()
    expect(kept?.currentIndex).toBe(1)
    expect(kept?.rememberCount).toBe(3)

    finishLoad()
    await flushPromises()
    await new Promise(resolve => setTimeout(resolve, 0))

    expect(audio.listenCtor).not.toHaveBeenCalled()
    expect(audio.listenStart).not.toHaveBeenCalled()
    expect(loadSession()?.currentIndex).toBe(1)
  })

  it('正常完成初始化后，切后台仍会保存当前进度', async () => {
    seedSettings('standard')
    mountPage()
    await flushPromises()

    await wrappers[0].find('.btn-remember').trigger('click')
    lifecycle.hide?.()

    expect(loadSession()).toMatchObject({
      bankId: 'default',
      wordIds: ['w1', 'w2'],
      currentIndex: 1,
      rememberCount: 1,
    })
  })

  it('后台假死（连播状态仍 playing，但原生播放器已暂停且无待落定音频）回前台自动原地重推当前词', async () => {
    seedSettings('listen')
    const bg = {
      paused: true,
      src: '',
      title: '',
      onEnded: vi.fn(), onError: vi.fn(), onCanplay: vi.fn(), onTimeUpdate: vi.fn(),
      onWaiting: vi.fn(), onPlay: vi.fn(), onPause: vi.fn(), onStop: vi.fn(),
      onNext: vi.fn(), onPrev: vi.fn(),
      play: vi.fn(), pause: vi.fn(), stop: vi.fn(),
    }
    vi.stubGlobal('uni', { ...(uni as any), getBackgroundAudioManager: () => bg })

    mountPage()
    await flushPromises()
    await new Promise(resolve => setTimeout(resolve, 0))
    expect(audio.listenStart).toHaveBeenCalledTimes(1)
    audio.listenResume.mockClear()
    audio.listenPause.mockClear()

    lifecycle.hide?.()
    lifecycle.show?.()

    expect(audio.listenPause).toHaveBeenCalledTimes(1)
    expect(audio.listenResume).toHaveBeenCalledTimes(1)
  })

  it('支持 ?mode=listen 直接进入听词，顶部模式栏可一键切换模式且根节点不拦截滚动', async () => {
    seedSettings('standard')
    const wrapper = mountPage({ mode: 'listen' })
    await flushPromises()
    await new Promise(resolve => setTimeout(resolve, 0))

    expect(audio.listenStart).toHaveBeenCalledTimes(1)
    expect(wrapper.find('.mode-pill.on').text()).toBe('听词')
    expect(wrapper.find('.focus-page').attributes('catchtouchmove')).toBeUndefined()

    const standardPill = wrapper.findAll('.mode-pill')[0]
    await standardPill.trigger('click')
    expect(wrapper.find('.mode-pill.on').text()).toBe('标准')
    expect(wrapper.find('.btn-remember').exists()).toBe(true)
    wrapper.unmount()
  })

  it('无到期词但词库有词时自动回退本词库单词，不再停在空页', async () => {
    seedSettings('standard')
    const { useMobileWords } = await import('@/stores/useMobileWords')
    const store = useMobileWords() as any
    Object.defineProperty(store, 'reviewWords', { get: () => [], configurable: true })
    store.loadWords.mockImplementation(async () => { store.__state.words.value = words })

    const wrapper = mountPage()
    await flushPromises()
    await new Promise(resolve => setTimeout(resolve, 0))
    expect(wrapper.find('.empty-state').exists()).toBe(false)
    expect(wrapper.find('.focus-word').text()).toBe('apple')
    expect(uni.showToast).toHaveBeenCalledWith(expect.objectContaining({ title: expect.stringContaining('暂无到期词') }))
    wrapper.unmount()
    Object.defineProperty(store, 'reviewWords', { get() { return this.__state.words.value }, configurable: true })
  })
  it('有到期词时切换顺序仍保持待复习口径，不跳成全词库且范围提示同步', async () => {
    seedSettings('standard')
    const { useMobileWords } = await import('@/stores/useMobileWords')
    const store = useMobileWords() as any
    Object.defineProperty(store, 'reviewWords', { get: () => [words[0]], configurable: true })
    try {
      const wrapper = mountPage()
      await flushPromises()
      await new Promise(resolve => setTimeout(resolve, 0))
      expect(wrapper.find('.progress-text').text()).toBe('1 / 1')
      expect(wrapper.find('.focus-word').text()).toBe('apple')

      await wrapper.find('.settings-btn').trigger('click')
      const orderChips = wrapper.findAll('.setting-row')[1].findAll('.chip')
      await orderChips[1].trigger('click')
      await flushPromises()
      expect(wrapper.find('.progress-text').text()).toBe('1 / 1')
      expect(wrapper.find('.focus-word').text()).toBe('apple')
      wrapper.unmount()
    } finally {
      Object.defineProperty(store, 'reviewWords', { get() { return this.__state.words.value }, configurable: true })
    }
  })

  it('空词库去添加单词后返回：词库新增单词时 onShow 自动重建队列', async () => {
    seedSettings('standard')
    const { useMobileWords } = await import('@/stores/useMobileWords')
    const store = useMobileWords() as any
    store.loadWords.mockImplementation(async () => { store.__state.words.value = [] })

    const wrapper = mountPage()
    await flushPromises()
    await new Promise(resolve => setTimeout(resolve, 0))
    expect(wrapper.find('.empty-state').exists()).toBe(true)

    // 模拟在添加页写入新词并 navigateBack 回到专注页
    store.__state.words.value = words
    lifecycle.show?.()
    await flushPromises()
    await new Promise(resolve => setTimeout(resolve, 0))

    expect(wrapper.find('.empty-state').exists()).toBe(false)
    expect(wrapper.find('.focus-word').text()).toBe('apple')
    wrapper.unmount()
  })

  describe('系统音频打断（来电/闹钟）', () => {
  it('挂载注册 onAudioInterruptionBegin/End，卸载用同一函数引用 off', async () => {
    seedSettings('listen')
    mountPage()
    await flushPromises()

    expect(uni.onAudioInterruptionBegin).toHaveBeenCalledTimes(1)
    expect(uni.onAudioInterruptionEnd).toHaveBeenCalledTimes(1)
    const beginFn = (uni.onAudioInterruptionBegin as any).mock.calls[0][0]
    const endFn = (uni.onAudioInterruptionEnd as any).mock.calls[0][0]
    expect(typeof beginFn).toBe('function')
    expect(typeof endFn).toBe('function')

    lifecycle.unload?.()
    expect(audio.offInterruptBegin).toHaveBeenCalledWith(beginFn)
    expect(audio.offInterruptEnd).toHaveBeenCalledWith(endFn)
  })

  it('播放中来电视频打断：begin 暂停连播，end 延时自动续播', async () => {
    seedSettings('listen')
    mountPage()
    await flushPromises()
    await new Promise(resolve => setTimeout(resolve, 0))
    expect(audio.listenStart).toHaveBeenCalledTimes(1)
    audio.listenPause.mockClear()
    audio.listenResume.mockClear()

    audio.interruptBegin?.()
    expect(audio.listenPause).toHaveBeenCalledTimes(1)

    audio.interruptEnd?.()
    // 恢复走 scheduleListenResume(300)，立即断言尚未续播
    expect(audio.listenResume).not.toHaveBeenCalled()
    await new Promise(resolve => setTimeout(resolve, 350))
    expect(audio.listenResume).toHaveBeenCalledTimes(1)
  })

  it('打断期间用户手动暂停（▶ 后又按 ⏸），end 不自动恢复', async () => {
    seedSettings('listen')
    const wrapper = mountPage()
    await flushPromises()
    await new Promise(resolve => setTimeout(resolve, 0))
    audio.listenPause.mockClear()
    audio.listenResume.mockClear()

    audio.interruptBegin?.()
    expect(audio.listenPause).toHaveBeenCalledTimes(1)
    // 打断期间用户回到页面点了 ▶（mock 中可恢复），随后又按 ⏸ 手动暂停
    await wrapper.find('.listen-btn.main').trigger('click')
    expect(audio.listenResume).toHaveBeenCalledTimes(1)
    await wrapper.find('.listen-btn.main').trigger('click')
    expect(audio.listenPause).toHaveBeenCalledTimes(2)
    audio.listenResume.mockClear()

    audio.interruptEnd?.()
    await new Promise(resolve => setTimeout(resolve, 350))
    expect(audio.listenResume).not.toHaveBeenCalled()
  })

  it('用户已主动暂停时收到打断 begin/end：不重复暂停也不自动播放', async () => {
    seedSettings('listen')
    const wrapper = mountPage()
    await flushPromises()
    await new Promise(resolve => setTimeout(resolve, 0))
    expect(audio.listenStart).toHaveBeenCalledTimes(1)
    // 用户先手动暂停
    await wrapper.find('.listen-btn.main').trigger('click')
    expect(audio.listenPause).toHaveBeenCalledTimes(1)
    audio.listenPause.mockClear()
    audio.listenResume.mockClear()

    audio.interruptBegin?.()
    expect(audio.listenPause).not.toHaveBeenCalled()
    audio.interruptEnd?.()
    await new Promise(resolve => setTimeout(resolve, 350))
    expect(audio.listenResume).not.toHaveBeenCalled()
  })

  it('低版本基础库缺少音频打断 API 时挂载与卸载不抛错', async () => {
    seedSettings('listen')
    // 覆盖 beforeEach 的 stub：不带 onAudioInterruptionBegin/End 及对应 off
    vi.stubGlobal('uni', {
      getStorageSync: (key: string) => storage.get(key) ?? '',
      setStorageSync: (key: string, value: unknown) => { storage.set(key, value) },
      removeStorageSync: (key: string) => { storage.delete(key) },
      getWindowInfo: () => ({ windowWidth: 375 }),
      setKeepScreenOn: vi.fn(),
      showToast: vi.fn(),
      navigateBack: vi.fn(),
      onAccelerometerChange: vi.fn(),
      offAccelerometerChange: vi.fn(),
    })
    const wrapper = mountPage()
    await flushPromises()
    await new Promise(resolve => setTimeout(resolve, 0))
    expect(audio.listenStart).toHaveBeenCalledTimes(1)
    lifecycle.unload?.()
    wrapper.unmount()
  })
  })

  describe('锁屏/控制中心停止与播放', () => {
  it('锁屏停止视为用户停止：不自动续播、反复 onStop 不复播、回前台也不恢复', async () => {
    vi.useFakeTimers()
    try {
      seedSettings('listen')
      const { bg, emit } = createBgDouble()
      vi.stubGlobal('uni', { ...(uni as any), getBackgroundAudioManager: () => bg })

      const wrapper = mountPage()
      await flushPromises()
      await vi.advanceTimersByTimeAsync(0)
      expect(audio.listenStart).toHaveBeenCalledTimes(1)
      audio.listenPause.mockClear()
      audio.listenResume.mockClear()

      // 锁屏/控制中心按停止（原生已停）
      bg.paused = true
      emit('stop')
      await flushPromises()
      expect(audio.listenPause).toHaveBeenCalledTimes(1)
      expect(wrapper.find('.listen-state').text()).toContain('已暂停')

      // 旧逻辑 2s 后自动续播；现在推进 60s 也不得恢复
      await vi.advanceTimersByTimeAsync(60000)
      expect(audio.listenResume).not.toHaveBeenCalled()

      // 反复触发停止同样不复播
      emit('stop')
      emit('stop')
      await vi.advanceTimersByTimeAsync(60000)
      expect(audio.listenResume).not.toHaveBeenCalled()

      // 回前台对账：用户主动停止不自动恢复
      lifecycle.show?.()
      expect(audio.listenResume).not.toHaveBeenCalled()
      wrapper.unmount()
    } finally {
      vi.useRealTimers()
    }
  })

  it('连播结束后残余 onPlay 不再修改播放状态；卸载后 onPlay 不报错也不起播', async () => {
    seedSettings('listen')
    const { bg, emit } = createBgDouble()
    vi.stubGlobal('uni', { ...(uni as any), getBackgroundAudioManager: () => bg })

    mountPage()
    await flushPromises()
    await new Promise(resolve => setTimeout(resolve, 0))
    expect(audio.listenStart).toHaveBeenCalledTimes(1)
    audio.listenResume.mockClear()

    // 连播链已结束：残余 onPlay 不得把结束态置回播放中
    audio.listenInstances[0].isPlaying = false
    audio.listenInstances[0].isFinished = true
    emit('play')
    await flushPromises()
    expect(audio.listenResume).not.toHaveBeenCalled()

    // 页面卸载（listenPlayer 已销毁置空）后的残余 onPlay：静默忽略
    lifecycle.unload?.()
    emit('play')
    await flushPromises()
    expect(audio.listenResume).not.toHaveBeenCalled()
    expect(audio.listenStart).toHaveBeenCalledTimes(1)
  })
  })

  describe('标准/拼写/听写模式系统音频打断', () => {
  it('标准模式自动发音中被打断：begin 停发音并清自动翻页，end 恢复当前词并补回自动翻页', async () => {
    vi.useFakeTimers()
    try {
      storage.set('slowlyrecord-focus-settings', { mode: 'standard', autoPlay: true, intervalSec: 10, order: 'default' })
      const wrapper = mountPage()
      await flushPromises()
      await vi.advanceTimersByTimeAsync(0)
      expect(wrapper.find('.focus-word').text()).toBe('apple')
      expect(audio.speakWord).toHaveBeenCalledTimes(1)
      audio.speakWord.mockClear()
      audio.stop.mockClear()
      audio.stopSpeaking.mockClear()

      // 来电开始：停掉发音链与自动翻页定时器
      audio.interruptBegin?.()
      expect(audio.stop).toHaveBeenCalledTimes(1)
      expect(audio.stopSpeaking).toHaveBeenCalledTimes(1)
      await vi.advanceTimersByTimeAsync(60000)
      expect(wrapper.find('.focus-word').text()).toBe('apple') // 自动翻页已清，打断期间不切词
      expect(audio.speakWord).not.toHaveBeenCalled()

      // 来电结束：重播当前词发音并补回自动翻页（10s 后切到 banana）
      audio.interruptEnd?.()
      expect(audio.speakWord).toHaveBeenCalledTimes(1)
      expect(audio.speakWord.mock.calls[0][0]).toBe('apple')
      await vi.advanceTimersByTimeAsync(10000)
      await flushPromises()
      expect(wrapper.find('.focus-word').text()).toBe('banana')
      wrapper.unmount()
    } finally {
      vi.useRealTimers()
    }
  })

  it('打断期间用户关闭自动播放：end 不恢复发音', async () => {
    vi.useFakeTimers()
    try {
      storage.set('slowlyrecord-focus-settings', { mode: 'standard', autoPlay: true, intervalSec: 10, order: 'default' })
      const wrapper = mountPage()
      await flushPromises()
      await vi.advanceTimersByTimeAsync(0)
      expect(audio.speakWord).toHaveBeenCalledTimes(1)

      audio.interruptBegin?.()
      expect(audio.stop).toHaveBeenCalledTimes(1)

      // 用户在打断期间打开设置关掉「自动发音」
      await wrapper.find('.settings-btn').trigger('click')
      const autoPlayChip = wrapper.findAll('.setting-row')[3].find('.chip')
      await autoPlayChip.trigger('click')
      audio.speakWord.mockClear()

      audio.interruptEnd?.()
      await vi.advanceTimersByTimeAsync(60000)
      expect(audio.speakWord).not.toHaveBeenCalled()
      expect(wrapper.find('.focus-word').text()).toBe('apple')
      wrapper.unmount()
    } finally {
      vi.useRealTimers()
    }
  })

  it('听写模式自动发音中被打断：end 重播当前词题面发音', async () => {
    storage.set('slowlyrecord-focus-settings', { mode: 'dictation', autoPlay: true, intervalSec: 0, order: 'default' })
    mountPage()
    await flushPromises()
    await new Promise(resolve => setTimeout(resolve, 0))
    expect(audio.speakWord).toHaveBeenCalledTimes(1)
    expect(audio.speakWord.mock.calls[0][0]).toBe('apple')

    audio.interruptBegin?.()
    expect(audio.stop).toHaveBeenCalledTimes(1)
    audio.interruptEnd?.()
    expect(audio.speakWord).toHaveBeenCalledTimes(2)
    expect(audio.speakWord.mock.calls[1][0]).toBe('apple')
  })

  it('拼写模式当前词未发音：begin 不标记打断，end 不误播', async () => {
    storage.set('slowlyrecord-focus-settings', { mode: 'spelling', autoPlay: true, intervalSec: 0, order: 'default' })
    mountPage()
    await flushPromises()
    await new Promise(resolve => setTimeout(resolve, 0))
    expect(audio.speakWord).not.toHaveBeenCalled() // 拼写模式只显示释义提示，不自动发音

    audio.interruptBegin?.()
    expect(audio.stop).not.toHaveBeenCalled()
    audio.interruptEnd?.()
    expect(audio.speakWord).not.toHaveBeenCalled()
  })
  })

  describe('退后台词间停顿接力', () => {
  it('连播中退后台：通知连播链清理前台停顿并立即接力下一词', async () => {
    seedSettings('listen')
    mountPage()
    await flushPromises()
    await new Promise(resolve => setTimeout(resolve, 0))
    expect(audio.listenStart).toHaveBeenCalledTimes(1)

    lifecycle.hide?.()
    expect(audio.listenSkipPause).toHaveBeenCalledTimes(1)
  })

  it('用户已暂停时退后台：不接力', async () => {
    seedSettings('listen')
    const wrapper = mountPage()
    await flushPromises()
    await new Promise(resolve => setTimeout(resolve, 0))
    expect(audio.listenStart).toHaveBeenCalledTimes(1)

    await wrapper.find('.listen-btn.main').trigger('click')
    expect(audio.listenPause).toHaveBeenCalledTimes(1)

    lifecycle.hide?.()
    expect(audio.listenSkipPause).not.toHaveBeenCalled()
    wrapper.unmount()
  })
  })
})
