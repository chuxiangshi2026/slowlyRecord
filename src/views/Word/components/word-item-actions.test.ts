// @vitest-environment jsdom
/**
 * playWordPronunciation 播放锁回归测试。
 *
 * 覆盖：新播放打断旧播放（不丢弃新播放）、播放锁兜底释放
 * （ended 不触发时的超时兜底、play() reject 的异常路径、提前 return 分支状态一致）、
 * 被打断旧播放的迟到回调不误清新播放的锁（代际守卫）。
 */
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { setActivePinia } from 'pinia'
import { createTestingPinia } from '@pinia/testing'

const mocks = vi.hoisted(() => ({
  speakWithEdgeTTS: vi.fn(),
  speakWithWebSpeech: vi.fn(),
  getPronunciationUrlSync: vi.fn(),
  downloadAndStoreAudio: vi.fn(),
}))
vi.mock('@/utils/translation-api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/utils/translation-api')>()
  return {
    ...actual,
    speakWithEdgeTTS: mocks.speakWithEdgeTTS,
    speakWithWebSpeech: mocks.speakWithWebSpeech,
    getPronunciationUrlSync: mocks.getPronunciationUrlSync,
  }
})
vi.mock('@/utils/audio-util', () => ({ downloadAndStoreAudio: mocks.downloadAndStoreAudio }))
vi.mock('@/utils/speech-audio', () => ({ getSpeechAudioHash: vi.fn(() => null), getSpeechAudioUrl: vi.fn(() => null) }))

import { isPronunciationPlaying, playWordPronunciation } from './word-item-actions'
import type { Word } from '@/types/words'

// jsdom 不实现媒体播放：打桩 play/pause，并捕获共享 audio 元素供事件驱动
const playStub = vi.fn<(this: HTMLMediaElement) => Promise<void>>(() => Promise.resolve())
const pauseStub = vi.fn<() => void>()
Object.defineProperty(window.HTMLMediaElement.prototype, 'play', { configurable: true, value: playStub })
Object.defineProperty(window.HTMLMediaElement.prototype, 'pause', { configurable: true, value: pauseStub })

// 模块级共享音频元素只创建一次：测试中通过 createElement 间谍拿到引用
const audioEls: HTMLAudioElement[] = []
const originalCreateElement = document.createElement.bind(document)
vi.spyOn(document, 'createElement').mockImplementation(((tagName: string, options?: ElementCreationOptions) => {
  const el = originalCreateElement(tagName, options)
  if (String(tagName).toLowerCase() === 'audio') audioEls.push(el as HTMLAudioElement)
  return el
}) as typeof document.createElement)

const makeWord = (text: string, pronunciation?: string): Word => ({
  _id: `id-${text}`,
  text,
  explains: '释义',
  isReview: true,
  remember: false,
  level: 1,
  ctime: new Date(),
  learnDate: new Date(),
  pronunciation: pronunciation ?? `data:audio/mpeg;base64,${btoa(text)}`,
}) as Word

const sharedAudio = () => audioEls[0]

describe('playWordPronunciation 播放锁', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    localStorage.clear()
    setActivePinia(createTestingPinia())
    // 默认：Edge TTS 失败 → 有道无地址 → Web Speech 失败（本地缓存命中时不会走到）
    mocks.speakWithEdgeTTS.mockResolvedValue(false)
    mocks.speakWithWebSpeech.mockReturnValue(false)
    mocks.getPronunciationUrlSync.mockReturnValue(null)
    mocks.downloadAndStoreAudio.mockResolvedValue(null)
  })

  it('上一个未播放结束时新播放不被丢弃：停止旧播放并改播新词', async () => {
    const p1 = playWordPronunciation(makeWord('alpha'))
    const audio = sharedAudio()
    expect(audio).toBeDefined()
    audio.dispatchEvent(new Event('canplay'))
    await p1
    expect(playStub).toHaveBeenCalledTimes(1)
    // ended 未触发：播放锁仍持有（中途可被打断）
    expect(isPronunciationPlaying()).toBe(true)

    const pausesBefore = pauseStub.mock.calls.length
    const p2 = playWordPronunciation(makeWord('beta'))
    // 打断而非丢弃：旧音频被停止，src 已切到新词
    expect(pauseStub.mock.calls.length).toBeGreaterThan(pausesBefore)
    expect(audio.src).toBe(`data:audio/mpeg;base64,${btoa('beta')}`)
    audio.dispatchEvent(new Event('canplay'))
    await p2

    expect(playStub).toHaveBeenCalledTimes(2)
    expect(isPronunciationPlaying()).toBe(true)
    audio.dispatchEvent(new Event('ended'))
    expect(isPronunciationPlaying()).toBe(false)
  })

  it('ended/error 均不触发时超时兜底释放播放锁，不会永久占用', async () => {
    vi.useFakeTimers()
    try {
      const p = playWordPronunciation(makeWord('alpha'))
      const audio = sharedAudio()
      audio.dispatchEvent(new Event('canplay'))
      await p
      expect(isPronunciationPlaying()).toBe(true)

      await vi.advanceTimersByTimeAsync(30_000)
      expect(isPronunciationPlaying()).toBe(false)
      // 兜底强制停止音频
      expect(pauseStub).toHaveBeenCalled()
    } finally {
      vi.useRealTimers()
    }
  })

  it('play() reject 时降级 Web Speech 且释放锁', async () => {
    playStub.mockRejectedValueOnce(new Error('AbortError'))
    const p = playWordPronunciation(makeWord('alpha'))
    sharedAudio().dispatchEvent(new Event('canplay'))
    await p

    expect(mocks.speakWithWebSpeech).toHaveBeenCalledTimes(1)
    expect(isPronunciationPlaying()).toBe(false)
  })

  it('被打断旧播放的加载超时不误清新播放的锁（代际守卫）', async () => {
    vi.useFakeTimers()
    try {
      // p1 卡在加载阶段（不派发 canplay）
      const p1 = playWordPronunciation(makeWord('alpha'))
      const audio = sharedAudio()
      const p2 = playWordPronunciation(makeWord('beta'))
      audio.dispatchEvent(new Event('canplay'))
      await p2
      expect(playStub).toHaveBeenCalledTimes(1)
      expect(isPronunciationPlaying()).toBe(true)

      // p1 的 5s 加载超时此刻才触发：旧流程整体让位，播放锁归 p2 所有
      await vi.advanceTimersByTimeAsync(5_000)
      await p1
      expect(isPronunciationPlaying()).toBe(true)

      audio.dispatchEvent(new Event('ended'))
      expect(isPronunciationPlaying()).toBe(false)
    } finally {
      vi.useRealTimers()
    }
  })

  it('Edge TTS 直接成功的提前 return 分支：锁状态一致释放', async () => {
    mocks.speakWithEdgeTTS.mockResolvedValue(true)
    const p = playWordPronunciation(makeWord('gamma', ''))
    await p

    expect(mocks.speakWithEdgeTTS).toHaveBeenCalledWith('gamma')
    // 未走 audio 元素播放，但锁已释放（状态一致）
    expect(playStub).not.toHaveBeenCalled()
    expect(isPronunciationPlaying()).toBe(false)
  })
})
