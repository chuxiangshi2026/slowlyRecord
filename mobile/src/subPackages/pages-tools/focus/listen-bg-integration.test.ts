/**
 * ListenPlayer + BackgroundWordPlayer（fake 原生 BackgroundAudioManager）集成测试：
 * 不 mock ListenPlayer，覆盖后台词间停顿切换、锁屏 onStop 后不再自动起播、快速暂停/恢复的真实链路。
 * 页面回调（onPlay/onPause/onStop 的分派逻辑）按 focus.vue 的接线方式复刻，页面自身行为见 focus.test.ts。
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { BackgroundWordPlayer } from './bg-audio-player'
import { ListenPlayer } from './listen-play'

function createBgMock() {
  const listeners = new Map<string, Array<(arg?: any) => void>>()
  const registered = (event: string) => (callback: (arg?: any) => void) => {
    const callbacks = listeners.get(event) || []
    callbacks.push(callback)
    listeners.set(event, callbacks)
  }
  const state = { src: '', srcSets: 0 }
  const bg: any = {
    title: '',
    paused: true,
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
  Object.defineProperty(bg, 'src', {
    get: () => state.src,
    set: (value: string) => { state.src = value; state.srcSets++; bg.paused = false },
  })
  const emit = (event: string, arg?: any) => {
    for (const cb of listeners.get(event) || []) cb(arg)
  }
  return { bg, state, emit }
}

/** 按 focus.vue 的接线复刻页面分派：onStop 视为用户停止（不自动续播），onPlay 残余事件不落状态 */
function wirePageLike() {
  let listen: ListenPlayer | null = null
  let userPaused = false
  const remote = {
    onPlay: () => {
      if (!listen || listen.isFinished) return
      userPaused = false
      if (!listen.isPlaying) listen.resume()
    },
    onPause: () => {
      listen?.pause()
      userPaused = true
    },
    onStop: () => {
      listen?.pause()
      userPaused = true
    },
  }
  return {
    remote,
    setListen: (p: ListenPlayer | null) => { listen = p },
    isUserPaused: () => userPaused,
  }
}

describe('ListenPlayer × BackgroundWordPlayer 集成', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date('2026-12-24T00:00:00Z'))
  })

  afterEach(() => {
    vi.unstubAllGlobals()
    vi.useRealTimers()
  })

  it('前台词间停顿已排定时器后退后台：取消停顿并立即接力下一词，之后后台 onEnded 继续接力', async () => {
    const { bg, state, emit } = createBgMock()
    vi.stubGlobal('uni', { getBackgroundAudioManager: () => bg })
    const bgPlayer = new BackgroundWordPlayer({})
    const onAutoAdvance = vi.fn()
    let inBackground = false
    const listen = new ListenPlayer(
      ['apple', 'banana', 'cherry'],
      bgPlayer,
      () => 30000,
      { onAutoAdvance },
      'en',
      () => 1,
      () => 1,
      [],
      undefined,
      0,
      () => inBackground,
    )

    listen.start()
    expect(state.srcSets).toBe(1)
    expect(state.src).toContain('apple')

    // apple 播完（前台）：排 30s 词间停顿定时器，未触发前不切词
    emit('ended')
    await vi.advanceTimersByTimeAsync(0)
    expect(vi.getTimerCount()).toBe(1)
    await vi.advanceTimersByTimeAsync(29000)
    expect(state.srcSets).toBe(1)

    // 退后台（页面 onHide）：停顿定时器若被挂起将永远不切词，必须立即接力
    inBackground = true
    listen.skipScheduledPause()
    expect(state.srcSets).toBe(2)
    expect(state.src).toContain('banana')
    expect(onAutoAdvance).toHaveBeenCalledTimes(1)
    expect(onAutoAdvance).toHaveBeenLastCalledWith(0)
    // 停顿定时器已清，只剩新播放的看门狗
    expect(vi.getTimerCount()).toBe(1)

    // 后台 onEnded：不排无声期定时器，直接接力 cherry
    emit('ended')
    await vi.advanceTimersByTimeAsync(0)
    expect(state.srcSets).toBe(3)
    expect(state.src).toContain('cherry')
    expect(onAutoAdvance).toHaveBeenCalledTimes(2)

    listen.destroy()
    bgPlayer.stop()
    expect(vi.getTimerCount()).toBe(0)
  })

  it('锁屏 onStop 视为用户停止：不自动续播、反复 onStop 不复播；用户再按播放才从当前词重新起播', async () => {
    const { bg, state, emit } = createBgMock()
    vi.stubGlobal('uni', { getBackgroundAudioManager: () => bg })
    const page = wirePageLike()
    const bgPlayer = new BackgroundWordPlayer(page.remote)
    const listen = new ListenPlayer(['apple', 'banana'], bgPlayer, () => 1000, {}, 'en')
    page.setListen(listen)

    listen.start()
    expect(state.srcSets).toBe(1)
    // 越过换源回声窗口，模拟真实锁屏停止（原生已停）
    await vi.advanceTimersByTimeAsync(1000)
    bg.paused = true
    emit('stop')
    await vi.advanceTimersByTimeAsync(0)
    expect(listen.isPlaying).toBe(false)
    expect(page.isUserPaused()).toBe(true)

    // 旧逻辑会排 2s 自动续播；现在推进 60s 也不得重新起播
    await vi.advanceTimersByTimeAsync(60000)
    expect(state.srcSets).toBe(1)
    expect(bg.play).not.toHaveBeenCalled()

    // 锁屏上反复触发停止：同样不复播
    emit('stop')
    emit('stop')
    await vi.advanceTimersByTimeAsync(60000)
    expect(state.srcSets).toBe(1)
    expect(bg.play).not.toHaveBeenCalled()

    // 用户在锁屏重新按播放：onPlay 恢复连播（当前源已被 stop 作废，必须重设 src）
    bg.paused = false
    emit('play')
    await vi.advanceTimersByTimeAsync(0)
    expect(listen.isPlaying).toBe(true)
    expect(state.srcSets).toBe(2)
    expect(state.src).toContain('apple')

    listen.destroy()
    bgPlayer.stop()
  })

  it('锁屏快速暂停后恢复：原位 play() 续播同一词不重设 src，播完后连播链继续推进', async () => {
    const { bg, state, emit } = createBgMock()
    vi.stubGlobal('uni', { getBackgroundAudioManager: () => bg })
    const page = wirePageLike()
    const bgPlayer = new BackgroundWordPlayer(page.remote)
    const listen = new ListenPlayer(['apple', 'banana'], bgPlayer, () => 1000, {}, 'en')
    page.setListen(listen)

    listen.start()
    emit('canplay') // 确认可播，之后暂停才允许原位 play() 续播
    await vi.advanceTimersByTimeAsync(1000)

    // 锁屏按暂停
    bg.paused = true
    emit('pause')
    await vi.advanceTimersByTimeAsync(0)
    expect(listen.isPlaying).toBe(false)
    expect(page.isUserPaused()).toBe(true)

    // 很快又按播放：恢复同一词，直接 play() 不重设 src
    bg.paused = false
    emit('play')
    await vi.advanceTimersByTimeAsync(0)
    expect(listen.isPlaying).toBe(true)
    expect(bg.play).toHaveBeenCalledTimes(1)
    expect(state.srcSets).toBe(1)

    // 连播链仍然活着：当前词播完按停顿推进到 banana
    emit('ended')
    await vi.advanceTimersByTimeAsync(0)
    await vi.advanceTimersByTimeAsync(1000)
    expect(state.srcSets).toBe(2)
    expect(state.src).toContain('banana')

    listen.destroy()
    bgPlayer.stop()
  })
})
