import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { buildWordAudioUrls, ListenPlayer, type WordAudioPlayer } from './listen-play'

// 源码已不含真实凭证：中文 TTS（有道智云）依赖注入密钥，测试用假密钥锁定音源链
vi.mock('@/config', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/config')>()
  return {
    ...actual,
    DefaultApiKeys: {
      ...actual.DefaultApiKeys,
      youdao: { appkey: 'test-youdao-appkey', key: 'test-youdao-secret' },
    },
  }
})

describe('buildWordAudioUrls', () => {
  it('应以有道音源为首选，百度 uk 次之并附带谷歌兜底音源', () => {
    const urls = buildWordAudioUrls('take care')
    expect(urls).toHaveLength(3)
    expect(urls[0]).toContain('dict.youdao.com')
    expect(urls[0]).toContain(encodeURIComponent('take care'))
    expect(urls[1]).toContain('fanyi.baidu.com/gettts')
    expect(urls[2]).toContain('translate.google.com')
  })

  it('中文词应走有道智云 TTS 与谷歌 zh-CN 兜底', () => {
    const urls = buildWordAudioUrls('你好')
    expect(urls[0]).toContain('openapi.youdao.com/ttsapi')
    expect(urls[0]).toContain(encodeURIComponent('你好'))
    expect(urls[urls.length - 1]).toContain('tl=zh-CN')
  })
})

describe('ListenPlayer', () => {
  beforeEach(() => {
    vi.useFakeTimers()
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  it('播放成功后按停顿时长自动推进直至结束', async () => {
    const played: string[] = []
    const player: WordAudioPlayer = {
      playAudio: (url) => { played.push(url); return Promise.resolve() }
    }
    const onFinished = vi.fn()
    const p = new ListenPlayer(['apple', 'banana'], player, () => 1000, { onFinished })

    p.start()
    await vi.advanceTimersByTimeAsync(0)
    expect(played).toHaveLength(1)
    expect(played[0]).toContain('apple')

    await vi.advanceTimersByTimeAsync(1000)
    expect(played).toHaveLength(2)
    expect(played[1]).toContain('banana')

    await vi.advanceTimersByTimeAsync(1000)
    expect(onFinished).toHaveBeenCalledTimes(1)
    expect(p.isPlaying).toBe(false)
  })

  it('播放完成后自动推进时回调 onAutoAdvance，手动上/下一个不触发', async () => {
    const player: WordAudioPlayer = {
      playAudio: () => Promise.resolve()
    }
    const onAutoAdvance = vi.fn()
    const p = new ListenPlayer(['apple', 'banana', 'cherry'], player, () => 1000, { onAutoAdvance })

    p.start()
    await vi.advanceTimersByTimeAsync(0)
    expect(onAutoAdvance).not.toHaveBeenCalled()

    await vi.advanceTimersByTimeAsync(1000)
    expect(onAutoAdvance).toHaveBeenCalledTimes(1)
    expect(onAutoAdvance).toHaveBeenLastCalledWith(0)

    p.next()
    p.prev()
    expect(onAutoAdvance).toHaveBeenCalledTimes(1)
  })

  it('音源全部失败跳过该词时不触发 onAutoAdvance', async () => {
    const player: WordAudioPlayer = {
      playAudio: () => Promise.reject(new Error('network'))
    }
    const onAutoAdvance = vi.fn()
    const p = new ListenPlayer(['apple'], player, () => 1000, { onAutoAdvance })

    p.start()
    await vi.advanceTimersByTimeAsync(0)
    expect(onAutoAdvance).not.toHaveBeenCalled()
  })

  it('首选音源失败时应回退到兜底音源', async () => {
    const played: string[] = []
    const player: WordAudioPlayer = {
      playAudio: (url) => {
        played.push(url)
        return url.includes('youdao') ? Promise.reject(new Error('network')) : Promise.resolve()
      }
    }
    const onError = vi.fn()
    const p = new ListenPlayer(['apple'], player, () => 1000, { onError })

    p.start()
    await vi.advanceTimersByTimeAsync(0)
    expect(played).toHaveLength(2)
    expect(played[1]).toContain('fanyi.baidu.com')
    expect(onError).not.toHaveBeenCalled()
  })

  it('某词所有音源均失败时应跳过该词继续播放', async () => {
    const played: string[] = []
    const player: WordAudioPlayer = {
      playAudio: (url) => {
        played.push(url)
        return url.includes('apple') ? Promise.reject(new Error('network')) : Promise.resolve()
      }
    }
    const onError = vi.fn()
    const onIndexChange = vi.fn()
    const onFinished = vi.fn()
    const p = new ListenPlayer(['apple', 'banana'], player, () => 1000, { onError, onIndexChange, onFinished })

    p.start()
    await vi.advanceTimersByTimeAsync(0)
    // apple 两个音源都失败：触发 onError 并跳到 banana，不进入停顿时长
    expect(onError).toHaveBeenCalledTimes(1)
    expect(onError).toHaveBeenCalledWith(0)
    expect(onIndexChange).toHaveBeenCalledWith(1)
    expect(played.filter(u => u.includes('banana'))).toHaveLength(1)

    await vi.advanceTimersByTimeAsync(1000)
    expect(onFinished).toHaveBeenCalledTimes(1)
  })

  it('暂停后不再推进，恢复时从当前词重播', async () => {
    const played: string[] = []
    const player: WordAudioPlayer = {
      playAudio: (url) => { played.push(url); return Promise.resolve() }
    }
    const p = new ListenPlayer(['apple', 'banana'], player, () => 1000, {})

    p.start()
    await vi.advanceTimersByTimeAsync(0)
    expect(played).toHaveLength(1)

    p.pause()
    expect(p.isPlaying).toBe(false)
    await vi.advanceTimersByTimeAsync(5000)
    expect(played).toHaveLength(1)

    p.resume()
    await vi.advanceTimersByTimeAsync(0)
    // 恢复重播当前词 apple
    expect(played).toHaveLength(2)
    expect(played[1]).toContain('apple')
  })

  it('暂停期间旧播放回调 resolve 不应引发推进', async () => {
    let resolvePlay: (() => void) | null = null
    const player: WordAudioPlayer = {
      playAudio: () => new Promise<void>((resolve) => { resolvePlay = resolve })
    }
    const p = new ListenPlayer(['apple', 'banana'], player, () => 1000, {})

    p.start()
    p.pause()
    resolvePlay!()
    await vi.advanceTimersByTimeAsync(5000)
    expect(p.currentIndex).toBe(0)
  })

  it('next/prev 切换下标并从对应词重播，末尾 next 触发结束', async () => {
    const played: string[] = []
    const player: WordAudioPlayer = {
      playAudio: (url) => { played.push(url); return Promise.resolve() }
    }
    const onFinished = vi.fn()
    const p = new ListenPlayer(['apple', 'banana'], player, () => 1000, { onFinished })

    p.start()
    await vi.advanceTimersByTimeAsync(0)
    expect(p.currentIndex).toBe(0)

    p.next()
    await vi.advanceTimersByTimeAsync(0)
    expect(p.currentIndex).toBe(1)
    expect(played[played.length - 1]).toContain('banana')

    p.prev()
    await vi.advanceTimersByTimeAsync(0)
    expect(p.currentIndex).toBe(0)
    expect(played[played.length - 1]).toContain('apple')

    p.next()
    p.next()
    expect(onFinished).toHaveBeenCalledTimes(1)
  })

  it('播放当前词时预取下一词的首选音源', () => {
    const prefetched: string[] = []
    const player: WordAudioPlayer = {
      playAudio: () => new Promise<void>(() => {}),
      prefetchAudio: (url) => { prefetched.push(url) }
    }
    const p = new ListenPlayer(['apple', 'banana'], player, () => 1000)

    p.start()
    expect(prefetched).toHaveLength(1)
    expect(prefetched[0]).toContain('dict.youdao.com')
    expect(prefetched[0]).toContain('banana')
    p.destroy()
  })

  it('弱网只预取下一词，避免多个并发下载抢占播放带宽', () => {
    const prefetched: string[] = []
    const player: WordAudioPlayer = {
      playAudio: () => new Promise<void>(() => {}),
      prefetchAudio: (url) => { prefetched.push(url) }
    }
    const p = new ListenPlayer(['apple', 'banana', 'cherry', 'durian', 'eggplant'], player, () => 1000)

    p.start()
    expect(prefetched).toHaveLength(1)
    expect(prefetched[0]).toContain('banana')
    p.destroy()
  })

  it('切词后旧播放延迟失败不得回退抢播', async () => {
    const pending: { url: string; reject: () => void }[] = []
    const player: WordAudioPlayer = {
      playAudio: (url) => new Promise<void>((_resolve, reject) => {
        pending.push({ url, reject })
      })
    }
    const p = new ListenPlayer(['apple', 'banana'], player, () => 1000)

    p.start()
    p.next()
    pending[0].reject()
    await vi.advanceTimersByTimeAsync(0)
    expect(pending).toHaveLength(2)
    expect(pending[1].url).toContain('banana')
    p.destroy()
  })

  it('快速暂停恢复后旧播放延迟失败不得回退抢播', async () => {
    const pending: { url: string; reject: () => void }[] = []
    const player: WordAudioPlayer = {
      playAudio: (url) => new Promise<void>((_resolve, reject) => {
        pending.push({ url, reject })
      })
    }
    const p = new ListenPlayer(['apple', 'banana'], player, () => 1000)

    p.start()
    p.pause()
    p.resume()
    pending[0].reject()
    await vi.advanceTimersByTimeAsync(0)
    expect(pending).toHaveLength(2)
    expect(pending[1].url).toContain('apple')
    p.destroy()
  })

  it('destroy 后不再有任何回调', async () => {
    const player: WordAudioPlayer = { playAudio: () => Promise.resolve() }
    const onFinished = vi.fn()
    const onIndexChange = vi.fn()
    const p = new ListenPlayer(['apple'], player, () => 1000, { onFinished, onIndexChange })

    p.start()
    p.destroy()
    await vi.advanceTimersByTimeAsync(5000)
    expect(onFinished).not.toHaveBeenCalled()
    expect(onIndexChange).not.toHaveBeenCalled()
  })

  it('startIndex 从断点起播，越界自动钳制', async () => {
    const played: string[] = []
    const player: WordAudioPlayer = {
      playAudio: (url) => { played.push(url); return Promise.resolve() }
    }
    const onIndexChange = vi.fn()
    const p = new ListenPlayer(['apple', 'banana', 'cherry'], player, () => 1000, { onIndexChange }, 'en', () => 1, () => 1, [], undefined, 1)

    expect(p.currentIndex).toBe(1)
    p.start()
    await vi.advanceTimersByTimeAsync(0)
    expect(played[0]).toContain('banana')
    // prev 仍可回退到断点之前的词
    p.prev()
    await vi.advanceTimersByTimeAsync(0)
    expect(p.currentIndex).toBe(0)
    expect(played[played.length - 1]).toContain('apple')
    p.destroy()

    // 越界钳制：超过末位取末位，负数取 0
    const clamped = new ListenPlayer(['apple', 'banana'], player, () => 1000, {}, 'en', () => 1, () => 1, [], undefined, 99)
    expect(clamped.currentIndex).toBe(1)
    clamped.destroy()
    const negative = new ListenPlayer(['apple', 'banana'], player, () => 1000, {}, 'en', () => 1, () => 1, [], undefined, -5)
    expect(negative.currentIndex).toBe(0)
    negative.destroy()
  })

  it('播放和预取都使用会话语言', () => {
    const played: string[] = []
    const prefetched: string[] = []
    const player: WordAudioPlayer = {
      playAudio: (url) => { played.push(url); return Promise.resolve() },
      prefetchAudio: (url) => { prefetched.push(url) },
    }
    const p = new ListenPlayer(['こんにちは', '学生'], player, () => 1000, {}, 'ja')

    p.start()
    // 非英语链：有道 type=2 首发（不受 Referer 防盗链）、百度（lan=jp）流式兜底、谷歌（tl=ja）末位兜底
    expect(played[0]).toContain('dict.youdao.com/dictvoice')
    expect(played[0]).toContain('type=2')
    expect(played[0]).toContain(encodeURIComponent('こんにちは'))
    expect(prefetched[0]).toContain('dict.youdao.com/dictvoice')
    expect(prefetched[0]).toContain(encodeURIComponent('学生'))
    p.destroy()
  })

  it('发音遍数 >1 时同词重播指定遍数后再推进', async () => {
    const played: string[] = []
    const player: WordAudioPlayer = {
      playAudio: (url) => { played.push(url); return Promise.resolve() }
    }
    const onFinished = vi.fn()
    const p = new ListenPlayer(['apple', 'banana'], player, () => 1000, { onFinished }, 'en', () => 1, () => 3)

    p.start()
    await vi.advanceTimersByTimeAsync(0)
    // apple 连播 3 遍（同 URL 重复），然后才停顿推进
    expect(played).toHaveLength(3)
    expect(played.every(u => u.includes('apple'))).toBe(true)

    await vi.advanceTimersByTimeAsync(1000)
    expect(played).toHaveLength(6)
    expect(played.slice(3).every(u => u.includes('banana'))).toBe(true)

    await vi.advanceTimersByTimeAsync(1000)
    expect(onFinished).toHaveBeenCalledTimes(1)
  })

  it('发音遍数 >1 时首遍即预取下一词（串行缓存队列），重播带 waitCache', async () => {
    const waits: Array<boolean | undefined> = []
    const prefetched: string[] = []
    const resolvers: Array<() => void> = []
    const player: WordAudioPlayer = {
      playAudio: (_url, options) => {
        waits.push(options?.waitCache)
        return new Promise<void>(resolve => { resolvers.push(resolve) })
      },
      prefetchAudio: (url) => { prefetched.push(url) },
    }
    const onFinished = vi.fn()
    const p = new ListenPlayer(['apple', 'banana'], player, () => 1000, { onFinished }, 'en', () => 1, () => 2)

    p.start()
    await vi.advanceTimersByTimeAsync(0)
    expect(waits).toEqual([undefined])
    expect(prefetched).toHaveLength(1) // 首遍即开始后台预取下一词，串行队列保证不并发抢带宽
    expect(prefetched[0]).toContain('banana')

    resolvers.shift()!()
    await vi.advanceTimersByTimeAsync(0)
    expect(waits).toEqual([undefined, true]) // InnerAudioContext 端重播等本词缓存落盘

    resolvers.shift()!()
    await vi.advanceTimersByTimeAsync(1000)
    expect(waits).toEqual([undefined, true, undefined]) // banana 首遍
    resolvers.shift()!()
    await vi.advanceTimersByTimeAsync(0)
    expect(waits).toEqual([undefined, true, undefined, true]) // banana 末遍
    expect(prefetched).toHaveLength(1) // 已到末词，无下一词可预取
    resolvers.shift()!()
    await vi.advanceTimersByTimeAsync(1000)
    expect(onFinished).toHaveBeenCalledTimes(1)
  })

  it('预取下一词跳过百度 gettts，优先预取可落盘的有道音源', () => {
    const prefetched: string[] = []
    const player: WordAudioPlayer = {
      playAudio: () => new Promise<void>(() => {}),
      prefetchAudio: (url) => { prefetched.push(url) },
    }
    // 将偏好引擎指向百度（模拟此前偏好持久化）：下一词 urls 顺序为百度在前，但预取仍选可缓存的有道
    vi.stubGlobal('uni', {
      getStorageSync: () => ({ en: 'fanyi.baidu.com' }),
      setStorageSync: () => {},
      removeStorageSync: () => {},
    })
    try {
      const p = new ListenPlayer(['apple', 'banana'], player, () => 1000, {}, 'en')
      p.start()
      expect(prefetched).toHaveLength(1)
      expect(prefetched[0]).toContain('dict.youdao.com')
      expect(prefetched[0]).toContain('banana')
      p.destroy()
    } finally {
      vi.unstubAllGlobals()
    }
  })

  it('语速通过 playAudio options 透传到底层播放器', async () => {
    const rates: (number | undefined)[] = []
    const player: WordAudioPlayer = {
      playAudio: (_url, options) => { rates.push(options?.rate); return Promise.resolve() }
    }
    const p = new ListenPlayer(['apple'], player, () => 1000, {}, 'en', () => 0.75)

    p.start()
    await vi.advanceTimersByTimeAsync(0)
    expect(rates).toEqual([0.75])
    p.destroy()
  })

  it('口语句库词条首选音源为预合成录音，预取下一词同样生效', () => {
    const played: string[] = []
    const prefetched: string[] = []
    const player: WordAudioPlayer = {
      playAudio: (url) => { played.push(url); return new Promise<void>(() => {}) },
      prefetchAudio: (url) => { prefetched.push(url) },
    }
    const p = new ListenPlayer(
      ['I wanna go home', 'apple'],
      player,
      () => 1000,
      {},
      'en',
      () => 1,
      () => 1,
      ['spoken-reductions-1', undefined],
    )

    p.start()
    expect(played[0]).toContain('cdn.jsdmirror.com')
    expect(played[0]).toContain('spoken-reductions-1')
    // 下一词无 speechBankId：预取走有道音源
    expect(prefetched[0]).toContain('dict.youdao.com')
    p.destroy()
  })

  it('单词（含重播）播完后先读释义再进入词间停顿', async () => {
    const played: string[] = []
    const player: WordAudioPlayer = {
      playAudio: (url) => { played.push(url); return Promise.resolve() }
    }
    const p = new ListenPlayer(
      ['apple', 'banana'],
      player,
      () => 1000,
      {},
      'en',
      () => 1,
      () => 2,
      [undefined, undefined],
      (i) => (i === 0 ? [['https://tts.example/zh-1'], ['https://tts.example/zh-2']] : [])
    )

    p.start()
    await vi.advanceTimersByTimeAsync(0)
    // apple 播两遍 + 释义两段，释义时才进入停顿
    expect(played).toHaveLength(4)
    expect(played.slice(0, 2).every(u => u.includes('apple'))).toBe(true)
    expect(played[2]).toContain('zh-1')
    expect(played[3]).toContain('zh-2')

    await vi.advanceTimersByTimeAsync(1000)
    expect(played[played.length - 1]).toContain('banana')
    p.destroy()
  })

  it('释义音源全部失败时静默跳过，不触发整词失败流程', async () => {
    const played: string[] = []
    const onError = vi.fn()
    const player: WordAudioPlayer = {
      playAudio: (url) => {
        played.push(url)
        return url.includes('tts.example') ? Promise.reject(new Error('network')) : Promise.resolve()
      }
    }
    const p = new ListenPlayer(
      ['apple', 'banana'],
      player,
      () => 1000,
      { onError },
      'en',
      () => 1,
      () => 1,
      [undefined, undefined],
      (i) => (i === 0 ? [['https://tts.example/zh-1']] : [])
    )

    p.start()
    await vi.advanceTimersByTimeAsync(0)
    expect(onError).not.toHaveBeenCalled()

    await vi.advanceTimersByTimeAsync(1000)
    expect(played[played.length - 1]).toContain('banana')
    p.destroy()
  })

  it('skipScheduledPause：有待触发停顿时取消并立即接力；播放中/暂停中/已结束时不动作', async () => {
    const played: string[] = []
    const player: WordAudioPlayer = {
      playAudio: (url) => { played.push(url); return Promise.resolve() }
    }
    const onAutoAdvance = vi.fn()
    const onFinished = vi.fn()
    const p = new ListenPlayer(['apple', 'banana'], player, () => 30000, { onAutoAdvance, onFinished })

    p.start()
    await vi.advanceTimersByTimeAsync(0)
    expect(played).toHaveLength(1)
    expect(vi.getTimerCount()).toBe(1) // 30s 词间停顿待触发

    // 停顿未触发就退后台：立即接力 banana，不等 30s
    p.skipScheduledPause()
    expect(played).toHaveLength(2)
    expect(played[1]).toContain('banana')
    expect(onAutoAdvance).toHaveBeenCalledTimes(1)
    expect(onAutoAdvance).toHaveBeenLastCalledWith(0)

    // 暂停中：不动作
    p.pause()
    played.length = 0
    p.skipScheduledPause()
    await vi.advanceTimersByTimeAsync(0)
    expect(played).toHaveLength(0)
    expect(p.currentIndex).toBe(1)

    // 恢复后 banana 播完 → 停顿 → 接力后已是末词：结束；结束后不再动作
    p.resume()
    await vi.advanceTimersByTimeAsync(0)
    expect(vi.getTimerCount()).toBe(1)
    p.skipScheduledPause()
    expect(onFinished).toHaveBeenCalledTimes(1)
    expect(p.isFinished).toBe(true)
    p.skipScheduledPause()
    expect(onAutoAdvance).toHaveBeenCalledTimes(2)
    p.destroy()

    // 音频在播（无待触发停顿）：不动作
    let resolvePlay: (() => void) | null = null
    const pending: WordAudioPlayer = {
      playAudio: () => new Promise<void>((resolve) => { resolvePlay = resolve })
    }
    const p2 = new ListenPlayer(['apple', 'banana'], pending, () => 30000, {})
    p2.start()
    p2.skipScheduledPause()
    expect(p2.currentIndex).toBe(0)
    resolvePlay!()
    p2.destroy()
  })

  it('后台模式下词播完立即接力下一词，不排无声期 setTimeout（避免后台定时器挂起卡死）', async () => {
    const played: string[] = []
    const resolvers: Array<() => void> = []
    const onAutoAdvance = vi.fn()
    const player: WordAudioPlayer = {
      playAudio: (url) => {
        played.push(url)
        return new Promise<void>((resolve) => { resolvers.push(resolve) })
      }
    }
    let inBackground = true
    const p = new ListenPlayer(
      ['apple', 'banana', 'cherry'],
      player,
      () => 3000,
      { onAutoAdvance },
      'en',
      () => 1,
      () => 1,
      [],
      undefined,
      0,
      () => inBackground,
    )

    p.start()
    expect(played).toHaveLength(1)
    // apple 播完（模拟 onEnded）：无需推进任何时钟（连 0ms 定时器都不排），直接接力 banana
    resolvers[0]()
    await vi.advanceTimersByTimeAsync(0)
    expect(played).toHaveLength(2)
    expect(played[1]).toContain('banana')
    expect(vi.getTimerCount()).toBe(0)
    expect(onAutoAdvance).toHaveBeenCalledTimes(1)
    expect(onAutoAdvance).toHaveBeenLastCalledWith(0)

    // 回到前台后恢复按词间停顿推进
    inBackground = false
    resolvers[1]()
    await vi.advanceTimersByTimeAsync(0)
    expect(played).toHaveLength(2)
    expect(vi.getTimerCount()).toBe(1)
    await vi.advanceTimersByTimeAsync(3000)
    expect(played).toHaveLength(3)
    expect(played[2]).toContain('cherry')
    p.destroy()
  })

  it('断网连续 5 词全音源失败后自动暂停并回调 onQueueStalled，不再一路刷到队尾', async () => {
    const player: WordAudioPlayer = { playAudio: () => Promise.reject(new Error('offline')) }
    const onQueueStalled = vi.fn()
    const onStallResumed = vi.fn()
    const onIndexChange = vi.fn()
    const words = Array.from({ length: 20 }, (_, i) => `word${i}`)
    const p = new ListenPlayer(words, player, () => 1000, { onQueueStalled, onStallResumed, onIndexChange })

    p.start()
    await vi.advanceTimersByTimeAsync(10)

    expect(onQueueStalled).toHaveBeenCalledTimes(1)
    expect(p.isPlaying).toBe(false)
    expect(onIndexChange).toHaveBeenCalledTimes(4)
    p.destroy()
  })

  it('弱网暂停后定时自动重试当前词（锁屏无人点 ▶ 也能续播），网络未恢复再次暂停并继续重试', async () => {
    let offline = true
    const played: string[] = []
    const player: WordAudioPlayer = {
      playAudio: (url) => {
        if (offline) return Promise.reject(new Error('offline'))
        played.push(url)
        return Promise.resolve()
      }
    }
    const onQueueStalled = vi.fn()
    const onStallResumed = vi.fn()
    const onIndexChange = vi.fn()
    const words = Array.from({ length: 20 }, (_, i) => `word${i}`)
    const p = new ListenPlayer(words, player, () => 1000, { onQueueStalled, onStallResumed, onIndexChange })

    p.start()
    await vi.advanceTimersByTimeAsync(10)
    expect(onQueueStalled).toHaveBeenCalledTimes(1)
    expect(p.isPlaying).toBe(false)
    expect(vi.getTimerCount()).toBe(1)

    // 定时到点自动重试：仍断网 → 再次 5 词失败并暂停，继续排下一次重试
    await vi.advanceTimersByTimeAsync(15000)
    expect(onStallResumed).toHaveBeenCalledTimes(1)
    expect(onQueueStalled).toHaveBeenCalledTimes(2)
    expect(p.isPlaying).toBe(false)
    expect(vi.getTimerCount()).toBe(1)

    // 网络恢复后到点重试：从暂停时的当前词起播并继续推进
    offline = false
    await vi.advanceTimersByTimeAsync(15000)
    expect(onStallResumed).toHaveBeenCalledTimes(2)
    expect(p.isPlaying).toBe(true)
    expect(played[played.length - 1]).toContain(`word${p.currentIndex}`)
    p.destroy()
    expect(vi.getTimerCount()).toBe(0)
  })

  it('弱网暂停期间用户主动 pause 取消自动重试，不再自己起播', async () => {
    const player: WordAudioPlayer = { playAudio: () => Promise.reject(new Error('offline')) }
    const onQueueStalled = vi.fn()
    const words = Array.from({ length: 20 }, (_, i) => `word${i}`)
    const p = new ListenPlayer(words, player, () => 1000, { onQueueStalled })

    p.start()
    await vi.advanceTimersByTimeAsync(10)
    expect(onQueueStalled).toHaveBeenCalledTimes(1)
    p.pause()
    expect(vi.getTimerCount()).toBe(0)
    await vi.advanceTimersByTimeAsync(60000)
    expect(onQueueStalled).toHaveBeenCalledTimes(1)
    expect(p.isPlaying).toBe(false)
    p.destroy()
  })

  it('后台断网时保持连播会话不暂停，定时重试当前词，恢复后接上', async () => {
    let offline = true
    const played: string[] = []
    const player: WordAudioPlayer = {
      playAudio: (url) => {
        if (offline) return Promise.reject(new Error('offline'))
        played.push(url)
        return Promise.resolve()
      }
    }
    const onQueueStalled = vi.fn()
    const onIndexChange = vi.fn()
    const words = Array.from({ length: 20 }, (_, i) => `word${i}`)
    let inBackground = true
    const p = new ListenPlayer(
      words, player, () => 1000, { onQueueStalled, onIndexChange }, 'en', () => 1, () => 1, [], undefined, 0, () => inBackground,
    )

    p.start()
    await vi.advanceTimersByTimeAsync(10)
    // 后台不触发暂停（暂停后没有音频在播，JS 会被系统挂起），保持在播等定时重试
    expect(onQueueStalled).not.toHaveBeenCalled()
    expect(p.isPlaying).toBe(true)
    expect(onIndexChange).toHaveBeenLastCalledWith(4)

    offline = false
    await vi.advanceTimersByTimeAsync(3000)
    // 从卡住时的当前词（第 5 个，下标 4）续播，随后后台立即接力把剩余词播完
    expect(played[0]).toContain('word4')
    expect(played).toHaveLength(16)
    expect(p.isFinished).toBe(true)
    p.destroy()
    expect(vi.getTimerCount()).toBe(0)
  })
})

describe('ListenPlayer 弱网与音源链守卫', () => {
  beforeEach(() => {
    vi.useFakeTimers()
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  it('连播单词与释义链剔除谷歌 TTS，且 playAudio 一律传 silent（不弹节流错误、不原地 3 次重试）', async () => {
    const calls: { url: string; options?: { silent?: boolean } }[] = []
    const onError = vi.fn()
    const player: WordAudioPlayer = {
      playAudio: (url, options) => { calls.push({ url, options }); return Promise.reject(new Error('offline')) },
    }
    const meaningUnits = [[
      'https://fanyi.baidu.com/gettts?lan=zh&text=hello',
      'https://translate.google.com/translate_tts?tl=zh-CN&q=hello',
    ]]
    const p = new ListenPlayer(['hello'], player, () => 1000, { onError }, 'en', () => 1, () => 1, [], () => meaningUnits)

    p.start()
    await vi.advanceTimersByTimeAsync(50)

    expect(calls.length).toBeGreaterThan(0)
    expect(calls.every(c => !c.url.includes('translate.google.com'))).toBe(true)
    expect(calls.every(c => c.options?.silent === true)).toBe(true)
    expect(calls.some(c => c.url.includes('dict.youdao.com'))).toBe(true)
    expect(calls.some(c => c.url.includes('fanyi.baidu.com'))).toBe(true)
    expect(onError).toHaveBeenCalledTimes(1)
    p.destroy()
  })

  it('非英语 ru/es/fr 连播剔除谷歌后仍保留有道与百度两个国内音源', async () => {
    const tried: string[] = []
    const player: WordAudioPlayer = {
      playAudio: (url) => { tried.push(url); return Promise.reject(new Error('offline')) },
    }
    const p = new ListenPlayer(['привет'], player, () => 1000, {}, 'ru')

    p.start()
    await vi.advanceTimersByTimeAsync(50)

    expect(tried).toHaveLength(2)
    expect(tried[0]).toContain('dict.youdao.com/dictvoice')
    expect(tried[1]).toContain('fanyi.baidu.com/gettts')
    expect(tried[1]).toContain('lan=ru')
    p.destroy()
  })

  it('后台原地重试在失败后立即以 0ms 宏任务重设 src 起播，不等 3s 无音频长定时器', async () => {
    const pending: { url: string; reject: (e: Error) => void }[] = []
    const player: WordAudioPlayer = {
      playAudio: (url) => new Promise<void>((_resolve, reject) => { pending.push({ url, reject }) }),
    }
    const words = ['word0', 'word1', 'word2', 'word3', 'word4', 'word5']
    const p = new ListenPlayer(words, player, () => 1000, {}, 'en', () => 1, () => 1, [], undefined, 0, () => true)

    p.start()
    // 手动逐个拒绝每个词的国内音源（有道/百度），使 5 个词连续全部失败进入后台原地重试
    for (let i = 0; i < 10; i++) {
      const item = pending[pending.length - 1]
      expect(item).toBeDefined()
      item.reject(new Error('offline'))
      await vi.advanceTimersByTimeAsync(0)
    }

    // 第 10 次失败后的同一个 0ms tick 内已立即触发后台原地重试（起播第 11 次）；旧 3s 定时器此处仍停在 10
    expect(pending.length).toBe(11)
    expect(p.isPlaying).toBe(true)
    expect(p.currentIndex).toBe(4)
    expect(pending[pending.length - 1].url).toContain('word4')
    p.destroy()
  })
})
