import { afterEach, describe, expect, it, vi } from 'vitest'
import { BackgroundWordPlayer } from './bg-audio-player'
import { ListenPlayer } from './listen-play'
import { isOnlineStreaming, resetAudioNetworkCoordinator } from '../../../utils/audio-network-coordinator'

afterEach(() => {
  resetAudioNetworkCoordinator()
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
    emit('canplay')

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
    emit('canplay')

    vi.advanceTimersByTime(2000)
    bg.paused = true
    emit('pause')
    expect(onPause).toHaveBeenCalledTimes(1)
    const p3 = player.playAudio('https://a/banana.mp3')
    expect(bg.play).toHaveBeenCalledTimes(1)
    expect(state.srcSets).toBe(2)
    emit('ended')
    await expect(p3).resolves.toBeUndefined()
  })

  it('暂停前尚未真正可播（弱网加载中），恢复必须重设 src 而非原位 play()', () => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date('2026-12-15T00:00:00Z'))
    const { bg, state, emit } = createBgMock()
    vi.stubGlobal('uni', { getBackgroundAudioManager: () => bg })
    const player = new BackgroundWordPlayer({})

    const p1 = player.playAudio('https://a/apple.mp3')
    p1.catch(() => {})
    expect(state.srcSets).toBe(1)
    // 还没收到 canplay/进度回调就暂停（弱网加载中）
    player.pause()
    const p2 = player.playAudio('https://a/apple.mp3')
    p2.catch(() => {})
    expect(bg.play).not.toHaveBeenCalled()
    expect(state.srcSets).toBe(2)
    emit('ended')
    return expect(p2).resolves.toBeUndefined()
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

describe('BackgroundWordPlayer 弱网看门狗', () => {
  it('持续 waiting 反复触发不得无限续命，15s 无进展即超时；用 pause 而非 stop 保住后台会话', async () => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date('2026-12-15T00:00:00Z'))
    const { bg, emit } = createBgMock()
    vi.stubGlobal('uni', { getBackgroundAudioManager: () => bg })
    const player = new BackgroundWordPlayer({})

    const p = player.playAudio('https://a/cached.mp3')
    const assertion = expect(p).rejects.toThrow('stall timeout')
    emit('play')
    emit('waiting')
    await vi.advanceTimersByTimeAsync(10000)
    emit('waiting')
    emit('waiting')
    await vi.advanceTimersByTimeAsync(4000)
    expect(bg.pause).not.toHaveBeenCalled()
    // 重复 waiting 不再重置计时：从首次 waiting 起满 15s 即超时
    await vi.advanceTimersByTimeAsync(1000)
    await assertion
    expect(bg.pause).toHaveBeenCalledTimes(1)
    expect(bg.stop).not.toHaveBeenCalled()
  })

  it('起播后超时（未收到 canplay/play）暂停死源，重试必须重设 src 而不是调 play()', async () => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date('2026-12-15T00:00:00Z'))
    const { bg, state, emit } = createBgMock()
    vi.stubGlobal('uni', { getBackgroundAudioManager: () => bg })
    const player = new BackgroundWordPlayer({})

    const p1 = player.playAudio('https://a/apple.mp3')
    const first = expect(p1).rejects.toThrow('stall timeout')
    emit('canplay')
    await vi.advanceTimersByTimeAsync(12000)
    await first
    expect(bg.pause).toHaveBeenCalledTimes(1)
    expect(bg.stop).not.toHaveBeenCalled()

    const p2 = player.playAudio('https://a/apple.mp3')
    p2.catch(() => {})
    expect(bg.play).not.toHaveBeenCalled()
    expect(state.srcSets).toBe(2)
    emit('ended')
    await expect(p2).resolves.toBeUndefined()
  })

  it('后台起播后没有 onTimeUpdate（微信官方仅前台回调），长音频播满 60s 也不会被看门狗误杀', async () => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date('2026-12-15T00:00:00Z'))
    const { bg, emit } = createBgMock()
    vi.stubGlobal('uni', { getBackgroundAudioManager: () => bg })
    const player = new BackgroundWordPlayer({})

    const p = player.playAudio('https://a/long-meaning.mp3')
    emit('canplay')
    emit('play')
    // 退后台：只有起播/结束等原生事件，没有 timeupdate，也没有 waiting
    await vi.advanceTimersByTimeAsync(60000)
    expect(bg.pause).not.toHaveBeenCalled()
    expect(bg.stop).not.toHaveBeenCalled()
    emit('ended')
    await expect(p).resolves.toBeUndefined()
  })

  it('后台丢了 onEnded（音频已播完但事件未回调）：按时长 + 余量兜底超时，避免连播链断掉', async () => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date('2026-12-15T00:00:00Z'))
    const { bg, emit } = createBgMock()
    bg.duration = 2
    vi.stubGlobal('uni', { getBackgroundAudioManager: () => bg })
    const player = new BackgroundWordPlayer({})

    const p = player.playAudio('https://a/apple.mp3')
    const assertion = expect(p).rejects.toThrow('stall timeout')
    emit('canplay')
    emit('play')
    // 2s 音频 + 8s 余量：未收到 ended 即判超时，由上层重试当前词接上连播
    await vi.advanceTimersByTimeAsync(9000)
    expect(bg.pause).not.toHaveBeenCalled()
    await vi.advanceTimersByTimeAsync(1000)
    await assertion
    expect(bg.pause).toHaveBeenCalledTimes(1)
    expect(bg.stop).not.toHaveBeenCalled()
  })

  it('时长未知时保留长兜底看门狗，长音频 60s 内不误杀、到上限后放出超时重试', async () => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date('2026-12-15T00:00:00Z'))
    const { bg, emit } = createBgMock()
    vi.stubGlobal('uni', { getBackgroundAudioManager: () => bg })
    const player = new BackgroundWordPlayer({})

    const p = player.playAudio('https://a/long.mp3')
    p.catch(() => {})
    emit('canplay')
    emit('play')
    await vi.advanceTimersByTimeAsync(60000)
    expect(bg.pause).not.toHaveBeenCalled()
    await vi.advanceTimersByTimeAsync(120000)
    expect(bg.pause).toHaveBeenCalledTimes(1)
  })

  it('播放中持续有进度回调则不会误超时', async () => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date('2026-12-15T00:00:00Z'))
    const { bg, emit } = createBgMock()
    vi.stubGlobal('uni', { getBackgroundAudioManager: () => bg })
    const player = new BackgroundWordPlayer({})

    const p = player.playAudio('https://a/apple.mp3')
    p.catch(() => {})
    for (let i = 0; i < 4; i++) {
      await vi.advanceTimersByTimeAsync(4000)
      emit('timeupdate')
    }
    emit('ended')
    await expect(p).resolves.toBeUndefined()
  })
})

describe('BackgroundWordPlayer 本地缓存', () => {
  it('命中本地缓存时播放本地文件；在线地址起播时不并行下载，播完后再补缓存', () => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date('2026-12-15T00:00:00Z'))
    const { bg, state, emit } = createBgMock()
    vi.stubGlobal('uni', { getBackgroundAudioManager: () => bg })
    const prefetch = vi.fn()
    const player = new BackgroundWordPlayer(
      {},
      prefetch,
      (url) => url.includes('cached') ? '/data/tts/apple.mp3' : null,
    )

    const p1 = player.playAudio('https://a/cached.mp3')
    p1.catch(() => {})
    expect(state.src).toBe('/data/tts/apple.mp3')
    expect(prefetch).not.toHaveBeenCalled()

    const p2 = player.playAudio('https://a/online.mp3')
    p2.catch(() => {})
    expect(state.src).toBe('https://a/online.mp3')
    // 播放中不并发下载同一地址，避免弱网抢带宽导致卡顿
    expect(prefetch).not.toHaveBeenCalled()
    emit('ended')
    expect(prefetch).toHaveBeenCalledWith('https://a/online.mp3')
  })

  it('同词重播同步换源立即起播（不等待网络缓存），本地缓存文件出错时自动回退在线原地址', async () => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date('2026-12-15T00:00:00Z'))
    const { bg, state, emit } = createBgMock()
    vi.stubGlobal('uni', { getBackgroundAudioManager: () => bg })
    const player = new BackgroundWordPlayer({}, undefined, () => 'http://store/apple.mpga')

    const p = player.playAudio('https://a/apple.mp3', { waitCache: true })
    // 同步设置 src（BG 后台播放不能跨异步空档换源）
    expect(state.src).toBe('http://store/apple.mpga')
    expect(state.srcSets).toBe(1)

    // 本地缓存文件损坏/0 字节导致解码失败：不切引擎，直接回退该音源在线原地址
    emit('error', { errCode: 10001 })
    expect(state.src).toBe('https://a/apple.mp3')
    expect(state.srcSets).toBe(2)

    emit('ended')
    await expect(p).resolves.toBeUndefined()
  })

  it('本地缓存文件起播前超时也自动回退在线原地址（不暂停原生播放器）', async () => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date('2026-12-15T00:00:00Z'))
    const { bg, state, emit } = createBgMock()
    vi.stubGlobal('uni', { getBackgroundAudioManager: () => bg })
    const player = new BackgroundWordPlayer({}, undefined, () => 'http://store/slow.mpga')

    const p = player.playAudio('https://a/slow.mp3')
    p.catch(() => {})
    expect(state.src).toBe('http://store/slow.mpga')
    await vi.advanceTimersByTimeAsync(12000) // 本地缓存加载超时

    expect(state.src).toBe('https://a/slow.mp3')
    expect(bg.pause).not.toHaveBeenCalled()
    emit('ended')
    await expect(p).resolves.toBeUndefined()
  })

  it('canplay 已到但原生仍为暂停态时补一次 play() 拉起，避免弱网缓冲后无声挂到超时', async () => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date('2026-12-15T00:00:00Z'))
    const { bg, emit } = createBgMock()
    vi.stubGlobal('uni', { getBackgroundAudioManager: () => bg })
    const player = new BackgroundWordPlayer({})

    const p = player.playAudio('https://a/apple.mp3')
    p.catch(() => {})
    bg.paused = true // 真机换源后原生仍处暂停态
    emit('canplay')
    expect(bg.play).toHaveBeenCalledTimes(1)

    bg.paused = false
    emit('play')
    emit('ended')
    await expect(p).resolves.toBeUndefined()
  })

  it('onEnded 后 1.5s 内原生补发的 onPause/onStop 不当成用户锁屏暂停/停止', async () => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date('2026-12-15T00:00:00Z'))
    const { bg, emit } = createBgMock()
    vi.stubGlobal('uni', { getBackgroundAudioManager: () => bg })
    const onPause = vi.fn()
    const onStop = vi.fn()
    const player = new BackgroundWordPlayer({ onPause, onStop })

    const p = player.playAudio('https://a/apple.mp3')
    p.catch(() => {})
    emit('play')
    emit('ended')
    await expect(p).resolves.toBeUndefined()

    bg.paused = true
    emit('pause')
    emit('stop')
    await vi.advanceTimersByTimeAsync(2000)
    expect(onPause).not.toHaveBeenCalled()
    expect(onStop).not.toHaveBeenCalled()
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
    emit('canplay')

    player.pause()
    const p2 = player.playAudio('https://a/apple.mp3')
    expect(bg.play).toHaveBeenCalledTimes(1)
    expect(state.srcSets).toBe(1)
    expect(state.src).toBe('/data/tts/apple.mp3')
    emit('ended')
    return expect(p2).resolves.toBeUndefined()
  })
})

describe('BackgroundWordPlayer 锁屏元数据', () => {
  it('系统清空元数据后重试，换源前仍写回英文单词而不是兜底名称', () => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date('2026-12-15T00:00:00Z'))
    const { bg } = createBgMock()
    vi.stubGlobal('uni', { getBackgroundAudioManager: () => bg })
    const player = new BackgroundWordPlayer({})

    player.setNowPlaying({ title: 'apple', singer: '苹果', epname: '慢记专注 · 1/10' })
    const p1 = player.playAudio('https://a/apple.mp3')
    p1.catch(() => {})
    expect(bg.title).toBe('apple')
    expect(bg.singer).toBe('苹果')
    expect(bg.epname).toBe('慢记专注 · 1/10')

    // 模拟系统 stop 清空元数据，随后重试同一词（不能落成「慢记专注」）
    bg.title = ''
    bg.singer = ''
    bg.epname = ''
    const p2 = player.playAudio('https://a/apple.mp3')
    p2.catch(() => {})
    expect(bg.title).toBe('apple')
    expect(bg.singer).toBe('苹果')
    expect(bg.epname).toBe('慢记专注 · 1/10')
  })

  it('重设 src 换源后 600ms 内旧音源补发的 onStop/onPause 回声不会打断新播放', async () => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date('2026-12-15T00:00:00Z'))
    const { bg, emit } = createBgMock()
    const onPause = vi.fn()
    const onStop = vi.fn()
    vi.stubGlobal('uni', { getBackgroundAudioManager: () => bg })
    const player = new BackgroundWordPlayer({ onPause, onStop })

    const first = player.playAudio('https://a/one.mp3')
    first.catch(() => {})
    const second = player.playAudio('https://a/two.mp3')
    const settled = vi.fn()
    second.then(() => settled('ok'), () => settled('err'))

    emit('pause')
    emit('stop')
    await vi.advanceTimersByTimeAsync(0)
    expect(onPause).not.toHaveBeenCalled()
    expect(onStop).not.toHaveBeenCalled()
    expect(settled).not.toHaveBeenCalled()

    emit('ended')
    await vi.advanceTimersByTimeAsync(0)
    expect(settled).toHaveBeenCalledWith('ok')
  })
})

describe('BackgroundWordPlayer 锁屏暂停与回声区分', () => {
  it('换源后 600ms 内的真实锁屏暂停不被吞：短暂复核原生仍暂停后落定 Promise 并通知页面', async () => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date('2026-12-15T00:00:00Z'))
    const { bg, emit } = createBgMock()
    vi.stubGlobal('uni', { getBackgroundAudioManager: () => bg })
    const onPause = vi.fn()
    const player = new BackgroundWordPlayer({ onPause })

    player.playAudio('https://a/one.mp3').catch(() => {})
    const second = player.playAudio('https://a/two.mp3')
    const settled = vi.fn()
    second.then(() => settled('ok'), (e) => settled(e?.message))

    // 换源后 50ms 用户在锁屏按暂停：原生 paused 变 true，补发 onPause
    await vi.advanceTimersByTimeAsync(50)
    bg.paused = true
    emit('pause')
    expect(onPause).not.toHaveBeenCalled() // 先等复核窗口，排除换源回声

    await vi.advanceTimersByTimeAsync(250)
    expect(onPause).toHaveBeenCalledTimes(1)
    expect(player.isBusy).toBe(false)
    expect(player.isNativePaused).toBe(true)
    expect(settled).toHaveBeenCalledWith('bg audio paused')
  })

  it('换源窗口内的 onPause 复核期间原生已恢复播放则判为回声，不打断当前词', async () => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date('2026-12-15T00:00:00Z'))
    const { bg, emit } = createBgMock()
    vi.stubGlobal('uni', { getBackgroundAudioManager: () => bg })
    const onPause = vi.fn()
    const player = new BackgroundWordPlayer({ onPause })

    player.playAudio('https://a/one.mp3').catch(() => {})
    const second = player.playAudio('https://a/two.mp3')

    bg.paused = true
    emit('pause')
    await vi.advanceTimersByTimeAsync(100)
    // 新音源随后真正起播，原生已恢复非暂停
    bg.paused = false
    emit('play')
    await vi.advanceTimersByTimeAsync(300)

    expect(onPause).not.toHaveBeenCalled()
    expect(player.isBusy).toBe(true)
    emit('ended')
    await expect(second).resolves.toBeUndefined()
  })

  it('看门狗超时内部调 pause() 的异步 onPause 回声不冒充用户锁屏暂停', async () => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date('2026-12-15T00:00:00Z'))
    const { bg, emit } = createBgMock()
    vi.stubGlobal('uni', { getBackgroundAudioManager: () => bg })
    const onPause = vi.fn()
    const player = new BackgroundWordPlayer({ onPause })

    const p = player.playAudio('https://a/slow.mp3')
    const assertion = expect(p).rejects.toThrow('stall timeout')
    await vi.advanceTimersByTimeAsync(12000)
    emit('pause') // bg.pause() 引发的回声
    await assertion
    expect(onPause).not.toHaveBeenCalled()
  })
})

describe('BackgroundWordPlayer 在线流与缓存下载互斥登记', () => {
  it('在线 bg.src 起播登记在线流，ended/pause/stop 释放；本地缓存播放不占在线流名额', () => {
    vi.useFakeTimers()
    const { bg, emit } = createBgMock()
    vi.stubGlobal('uni', { getBackgroundAudioManager: () => bg })
    const player = new BackgroundWordPlayer({}, undefined, (url) => url.includes('cached') ? 'http://store/a.mp3' : null)

    const p1 = player.playAudio('https://a/online1.mp3')
    p1.catch(() => {})
    expect(isOnlineStreaming()).toBe(true)
    emit('ended')
    expect(isOnlineStreaming()).toBe(false)

    const p2 = player.playAudio('https://a/online2.mp3')
    p2.catch(() => {})
    expect(isOnlineStreaming()).toBe(true)
    player.pause()
    expect(isOnlineStreaming()).toBe(false)

    const p3 = player.playAudio('https://a/online3.mp3')
    p3.catch(() => {})
    expect(isOnlineStreaming()).toBe(true)
    player.stop()
    expect(isOnlineStreaming()).toBe(false)

    const p4 = player.playAudio('https://a/cached.mp3')
    p4.catch(() => {})
    expect(isOnlineStreaming()).toBe(false)
    emit('ended')
  })
})
