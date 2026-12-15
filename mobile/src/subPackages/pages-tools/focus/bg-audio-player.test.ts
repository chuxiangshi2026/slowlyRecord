import { afterEach, describe, expect, it, vi } from 'vitest'
import { BackgroundWordPlayer } from './bg-audio-player'
import { ListenPlayer } from './listen-play'

afterEach(() => {
  vi.unstubAllGlobals()
  vi.useRealTimers()
})

describe('BackgroundWordPlayer 页面生命周期', () => {
  it('旧页面销毁后，全局 onPlay 不得恢复旧队列并覆盖新页面音频', () => {
    vi.useFakeTimers()
    const listeners = new Map<string, Array<() => void>>()
    const on = (event: string) => (callback: () => void) => {
      const callbacks = listeners.get(event) || []
      callbacks.push(callback)
      listeners.set(event, callbacks)
    }
    const bg = {
      title: '',
      src: '',
      onEnded: on('ended'),
      onError: on('error'),
      onCanplay: on('canplay'),
      onTimeUpdate: on('timeupdate'),
      onWaiting: on('waiting'),
      onPlay: on('play'),
      onPause: on('pause'),
      onStop: on('stop'),
      onNext: on('next'),
      onPrev: on('prev'),
      stop: vi.fn(),
      pause: vi.fn(),
    }
    vi.stubGlobal('uni', { getBackgroundAudioManager: () => bg })

    let oldListen!: ListenPlayer
    const oldBg = new BackgroundWordPlayer({
      onPlay: () => {
        if (oldListen && !oldListen.isPlaying) oldListen.resume()
      },
    })
    oldListen = new ListenPlayer(['old-word'], oldBg, () => 0)
    oldListen.start()
    oldListen.destroy()
    oldBg.stop()

    let currentListen!: ListenPlayer
    const currentBg = new BackgroundWordPlayer({
      onPlay: () => {
        if (currentListen && !currentListen.isPlaying) currentListen.resume()
      },
    })
    currentListen = new ListenPlayer(['new-word'], currentBg, () => 0)
    currentListen.start()
    expect(bg.src).toContain('new-word')

    for (const callback of listeners.get('play') || []) callback()

    expect(bg.src).toContain('new-word')
    currentListen.destroy()
    currentBg.stop()
  })
})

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
    play: vi.fn(),
    pause: vi.fn(),
    stop: vi.fn(),
  }
  Object.defineProperty(bg, 'src', {
    get: () => state.src,
    set: (value: string) => { state.src = value; state.srcSets++ },
  })
  const emit = (event: string, arg?: any) => {
    for (const cb of listeners.get(event) || []) cb(arg)
  }
  return { bg, state, emit }
}

describe('BackgroundWordPlayer 播放/暂停', () => {
  it('暂停后恢复同一词：调用 play() 续播且不重设 src，并抑制程序化 pause 回声', () => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date('2026-12-15T00:00:00Z'))
    const { bg, state, emit } = createBgMock()
    vi.stubGlobal('uni', { getBackgroundAudioManager: () => bg })
    const onPause = vi.fn()
    const player = new BackgroundWordPlayer({ onPause })

    const first = player.playAudio('https://a/apple.mp3')
    first.catch(() => {})
    expect(state.srcSets).toBe(1)

    player.pause()
    emit('pause')
    // 自己调 pause() 的异步回声不通知页面，避免快速恢复后被迟到事件掐断
    expect(onPause).not.toHaveBeenCalled()

    const resumed = player.playAudio('https://a/apple.mp3')
    expect(bg.play).toHaveBeenCalledTimes(1)
    expect(state.srcSets).toBe(1)
    emit('ended')
    return expect(resumed).resolves.toBeUndefined()
  })

  it('暂停后切到另一个词仍然重设 src；外部暂停会通知页面并允许 play() 续播', async () => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date('2026-12-15T00:00:00Z'))
    const { bg, state, emit } = createBgMock()
    vi.stubGlobal('uni', { getBackgroundAudioManager: () => bg })
    const onPause = vi.fn()
    const player = new BackgroundWordPlayer({ onPause })

    const p1 = player.playAudio('https://a/apple.mp3')
    p1.catch(() => {})
    player.pause()
    const p2 = player.playAudio('https://a/banana.mp3')
    p2.catch(() => {})
    expect(state.srcSets).toBe(2)

    vi.advanceTimersByTime(2000)
    emit('pause')
    expect(onPause).toHaveBeenCalledTimes(1)
    const p3 = player.playAudio('https://a/banana.mp3')
    expect(bg.play).toHaveBeenCalledTimes(1)
    expect(state.srcSets).toBe(2)
    emit('ended')
    await expect(p3).resolves.toBeUndefined()
  })

  it('stop() 后再次播放同一词必须重新设置 src（stop 后 play 无效）', () => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date('2026-12-15T00:00:00Z'))
    const { bg, state, emit } = createBgMock()
    vi.stubGlobal('uni', { getBackgroundAudioManager: () => bg })
    const onStop = vi.fn()
    const player = new BackgroundWordPlayer({ onStop })

    const p1 = player.playAudio('https://a/apple.mp3')
    p1.catch(() => {})
    player.stop()
    emit('stop')
    expect(onStop).not.toHaveBeenCalled()

    const p2 = player.playAudio('https://a/apple.mp3')
    p2.catch(() => {})
    expect(state.srcSets).toBe(2)
    expect(bg.play).not.toHaveBeenCalled()
  })
})

describe('BackgroundWordPlayer 词间停顿期间暂停', () => {
  it('词已播完后暂停再恢复，必须重设 src 而不是对已结束音频调 play()', async () => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date('2026-12-15T00:00:00Z'))
    const { bg, state, emit } = createBgMock()
    vi.stubGlobal('uni', { getBackgroundAudioManager: () => bg })
    const player = new BackgroundWordPlayer({})
    const p1 = player.playAudio('https://a/apple.mp3')
    emit('ended')
    await expect(p1).resolves.toBeUndefined()

    player.pause()
    const p2 = player.playAudio('https://a/apple.mp3')
    p2.catch(() => {})
    expect(state.srcSets).toBe(2)
    expect(bg.play).not.toHaveBeenCalled()
  })
})

describe('BackgroundWordPlayer 程序化事件回声', () => {
  it('快速暂停后恢复：迟到的 onPause 回声不得 reject 新的播放 Promise', async () => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date('2026-12-15T00:00:00Z'))
    const { bg, emit } = createBgMock()
    vi.stubGlobal('uni', { getBackgroundAudioManager: () => bg })
    const onPause = vi.fn()
    const player = new BackgroundWordPlayer({ onPause })

    const p1 = player.playAudio('https://a/apple.mp3')
    p1.catch(() => {})
    player.pause()
    const p2 = player.playAudio('https://a/apple.mp3')
    emit('pause')
    emit('ended')
    await expect(p2).resolves.toBeUndefined()
    expect(onPause).not.toHaveBeenCalled()
  })

  it('程序化 stop 后立刻新起播：迟到的 onStop 回声不得把新播放判定为停止', async () => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date('2026-12-15T00:00:00Z'))
    const { bg, emit } = createBgMock()
    vi.stubGlobal('uni', { getBackgroundAudioManager: () => bg })
    const onStop = vi.fn()
    const player = new BackgroundWordPlayer({ onStop })

    const p1 = player.playAudio('https://a/apple.mp3')
    p1.catch(() => {})
    player.stop()
    const p2 = player.playAudio('https://a/banana.mp3')
    emit('stop')
    emit('ended')
    await expect(p2).resolves.toBeUndefined()
    expect(onStop).not.toHaveBeenCalled()
  })
})

describe('BackgroundWordPlayer 本地缓存', () => {
  it('命中本地缓存时播放本地文件，在线地址才后台补缓存', () => {
    const { bg, state } = createBgMock()
    vi.stubGlobal('uni', { getBackgroundAudioManager: () => bg })
    const prefetch = vi.fn()
    const player = new BackgroundWordPlayer(
      {},
      prefetch,
      (url) => url.includes('cached') ? '/data/tts/apple.mp3' : null,
    )

    const p1 = player.playAudio('https://a/cached.mp3')
    expect(state.src).toBe('/data/tts/apple.mp3')
    expect(prefetch).not.toHaveBeenCalled()

    const p2 = player.playAudio('https://a/online.mp3')
    expect(state.src).toBe('https://a/online.mp3')
    expect(prefetch).toHaveBeenCalledWith('https://a/online.mp3')
    p1.catch(() => {})
    p2.catch(() => {})
  })

  it('缓存命中后暂停再恢复同一词，直接 play() 且不重设 src', () => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date('2026-12-15T00:00:00Z'))
    const { bg, state, emit } = createBgMock()
    vi.stubGlobal('uni', { getBackgroundAudioManager: () => bg })
    const player = new BackgroundWordPlayer({}, undefined, () => '/data/tts/apple.mp3')
    const p1 = player.playAudio('https://a/apple.mp3')
    p1.catch(() => {})
    expect(state.srcSets).toBe(1)

    player.pause()
    const p2 = player.playAudio('https://a/apple.mp3')
    expect(bg.play).toHaveBeenCalledTimes(1)
    expect(state.srcSets).toBe(1)
    expect(state.src).toBe('/data/tts/apple.mp3')
    emit('ended')
    return expect(p2).resolves.toBeUndefined()
  })
})
