/**
 * 连播听词播放控制器（不直接依赖 uni API，可单测）
 * 流程：播放单词发音 → 停顿 → 自动推进下一个；发音失败按音源回退，全部失败则跳过该词。
 */

import { buildWordAudioUrls, buildPlayUrls } from '@/utils/word-audio'
import { getActiveLanguage, type LanguageCode } from '@/utils/language'

export { buildWordAudioUrls }

export interface WordAudioPlayer {
  playAudio(url: string, options?: { rate?: number; waitCache?: boolean }): Promise<void>
  prefetchAudio?(url: string): void
}

export interface ListenPlayCallbacks {
  /** 当前词下标变化（推进 / 上一个 / 下一个） */
  onIndexChange?: (index: number) => void
  /** 播完最后一个词 */
  onFinished?: () => void
  /** 某词所有音源均播放失败（已自动跳过） */
  onError?: (index: number) => void
  /** 单词播放完成后自动推进（不含手动上/下一个；音源失败跳过不触发），参数为刚播完的词下标 */
  onAutoAdvance?: (prevIndex: number) => void
  /** 连续多个词全部音源均失败（疑似断网/弱网），连播已自动暂停等待自动/手动重试 */
  onQueueStalled?: () => void
  /** 弱网暂停后的定时自动重试开始续播（页面同步播放状态） */
  onStallResumed?: () => void
}

/** 连续失败词数上限：断网时避免一路空转到队尾把列表刷空 */
const MAX_CONSECUTIVE_WORD_ERRORS = 5
/** 弱网暂停后的自动重试间隔：网络恢复或定时到点都重播当前词，不依赖用户手动点 ▶（锁屏时看不到提示） */
const STALL_RETRY_MS = 15000
/** 后台断网重试间隔：后台无音频在播时定时器可能被系统挂起，间隔要短，尽量在挂起前再次起播保持会话 */
const BG_STALL_RETRY_MS = 3000

export class ListenPlayer {
  private index = 0
  private pauseTimer: ReturnType<typeof setTimeout> | null = null
  /** 弱网暂停后的自动重试定时器 */
  private stallTimer: ReturnType<typeof setTimeout> | null = null
  private playing = false
  private finished = false
  /** 播放代次：每次起播、暂停或销毁后，旧 playAudio 的回调一律作废 */
  private session = 0
  /** 当前词剩余重播遍数（发音遍数 >1 时，播完一遍同词重播再推进） */
  private repeatLeft = 1
  /** 当前词的释义发音队列：单词（含重播）播完后逐段播放，播完再进入词间停顿 */
  private meaningQueue: string[][] = []
  /** 当前播放阶段：释义阶段音源失败只静默跳过，不当成整词失败 */
  private stage: 'word' | 'meaning' = 'word'
  private consecutiveWordErrors = 0
  /** 后台连续失败后进入「原地重试」：只重播当前词，不再跳词把队列刷空 */
  private bgRetrying = false
  /** 发音遍数 >1 时延后到末遍才预取的下一词首选音源 */
  private nextPrefetchUrl = ''

  constructor(
    private readonly words: string[],
    private readonly player: WordAudioPlayer,
    private readonly getPauseMs: () => number,
    private readonly callbacks: ListenPlayCallbacks = {},
    private readonly language: LanguageCode = getActiveLanguage(),
    /** 播放语速（0.5–2.0），getter 形式便于设置变更后下次起播即生效 */
    private readonly getRate: () => number = () => 1,
    /** 每词发音遍数，getter 形式同上 */
    private readonly getRepeatCount: () => number = () => 1,
    /** 与 words 对齐的预合成音频词库 id（口语句库词条优先播录音，缺失位置传 undefined） */
    private readonly speechBankIds: (string | undefined)[] = [],
    /** 释义（中文翻译）发音：返回按顺序播放的多个「音源回退链」单元，空数组表示该词不读释义 */
    private readonly getMeaningUnits?: (index: number) => string[][],
    /** 起始下标：恢复上次进度时从断点起播（越界自动钳制到有效范围），默认 0 */
    startIndex: number = 0,
    /**
     * 当前是否处于小程序后台（默认 false）。
     * 微信后台只在音频播放期间保证 JS 持续运行：无声停顿期的 setTimeout 退后台几分钟后会被系统挂起，
     * 导致词间停顿后再也不切下一词。后台模式下在 onEnded 回调链上同步接力下一词，保持音频会话连续。
     */
    private readonly getInBackground: () => boolean = () => false,
  ) {
    const maxIndex = Math.max(0, words.length - 1)
    this.index = Math.max(0, Math.min(Math.trunc(startIndex) || 0, maxIndex))
  }

  get currentIndex(): number {
    return this.index
  }

  get isPlaying(): boolean {
    return this.playing
  }

  get isFinished(): boolean {
    return this.finished
  }

  start(): void {
    if (this.playing || this.finished) return
    this.playing = true
    this.consecutiveWordErrors = 0
    this.playCurrent()
  }

  /** 暂停：停止调度；进行中的音频由调用方负责 stop，恢复时从当前词重播 */
  pause(): void {
    this.session++
    this.playing = false
    this.bgRetrying = false
    this.clearPauseTimer()
    this.clearStallTimer()
  }

  resume(): void {
    if (this.playing || this.finished) return
    this.playing = true
    this.consecutiveWordErrors = 0
    this.bgRetrying = false
    this.clearStallTimer()
    this.playCurrent()
  }

  /** 上一个词（到首个则重播当前词）；暂停状态下仅切换下标 */
  prev(): void {
    if (this.index > 0) {
      this.index--
      this.callbacks.onIndexChange?.(this.index)
    }
    this.replayCurrent()
  }

  /** 下一个词；已是最后一个则结束 */
  next(): void {
    if (this.index < this.words.length - 1) {
      this.index++
      this.callbacks.onIndexChange?.(this.index)
      this.replayCurrent()
    } else {
      this.finish()
    }
  }

  destroy(): void {
    this.session++
    this.playing = false
    this.finished = true
    this.clearPauseTimer()
    this.clearStallTimer()
  }

  /**
   * 前台词间停顿期间退入后台：取消待触发的停顿定时器，立即接力下一词。
   * 后台无声期的 setTimeout 会被系统挂起（停顿后再也不切词），必须趁音频会话还在立即续接；
   * 无待触发停顿（正在发音/已暂停/已结束）时不做任何事。
   */
  skipScheduledPause(): void {
    if (!this.playing || this.finished || !this.pauseTimer) return
    this.clearPauseTimer()
    this.callbacks.onAutoAdvance?.(this.index)
    this.advance()
  }

  private replayCurrent(): void {
    if (!this.playing || this.finished) return
    this.clearPauseTimer()
    this.playCurrent()
  }

  private playCurrent(): void {
    if (!this.playing || this.finished) return
    const session = ++this.session
    const word = this.words[this.index]
    if (!word) {
      this.finish()
      return
    }
    this.repeatLeft = Math.max(1, Math.floor(this.getRepeatCount()))
    this.stage = 'word'
    this.meaningQueue = this.getMeaningUnits?.(this.index) ?? []
    const urls = (buildPlayUrls(word, this.language, this.speechBankIds[this.index]) || []).filter(u => typeof u === 'string' && !!u)
    if (urls.length === 0) {
      this.handleWordError()
      return
    }
    this.playWithFallback(urls, 0, session)
    // 预取下一个词的首选音源（弱网只提前 1 词，避免并发下载抢占正在播放的音频带宽）
    const nextIndex = this.index + 1
    const nextWord = this.words[nextIndex]
    if (!nextWord) return
    const nextUrl = buildPlayUrls(nextWord, this.language, this.speechBankIds[nextIndex])[0]
    if (!nextUrl) return
    if (this.repeatLeft > 1) {
      // 还要重播：首遍期间不预取，把弱网带宽留给当前词，末遍开始前再预取下一词
      this.nextPrefetchUrl = nextUrl
      return
    }
    this.player.prefetchAudio?.(nextUrl)
  }

  private playWithFallback(urls: string[], urlIndex: number, session: number, waitCache = false): void {
    if (session !== this.session || !this.playing) return
    const options = waitCache ? { rate: this.getRate(), waitCache: true } : { rate: this.getRate() }
    this.player.playAudio(urls[urlIndex], options).then(
      () => {
        if (session !== this.session || !this.playing) return
        if (this.stage === 'word') {
          this.consecutiveWordErrors = 0
          this.bgRetrying = false
        }
        // 遍数未完：同词重播一遍（末遍前预取下一词；重播等本词缓存落盘后播本地文件，弱网不重新在线流媒体）
        if (this.stage === 'word' && this.repeatLeft > 1) {
          this.repeatLeft--
          if (this.repeatLeft <= 1 && this.nextPrefetchUrl) {
            const nextUrl = this.nextPrefetchUrl
            this.nextPrefetchUrl = ''
            this.player.prefetchAudio?.(nextUrl)
          }
          this.playWithFallback(urls, 0, session, true)
          return
        }
        // 单词读完轮到释义：逐段连读中文翻译，全部读完再进入词间停顿
        if (this.stage === 'word' && this.meaningQueue.length > 0) {
          this.stage = 'meaning'
          this.playWithFallback(this.meaningQueue.shift()!, 0, session)
          return
        }
        if (this.stage === 'meaning' && this.meaningQueue.length > 0) {
          this.playWithFallback(this.meaningQueue.shift()!, 0, session)
          return
        }
        this.scheduleNext(session)
      },
      () => {
        if (session !== this.session || !this.playing) return
        if (urlIndex + 1 < urls.length) {
          // 当前音源失败，换兜底音源重试
          this.playWithFallback(urls, urlIndex + 1, session)
          return
        }
        if (this.stage === 'meaning') {
          // 释义音源全失败：静默跳过该段，继续后续段落或进入停顿（不惊动整词失败流程）
          if (this.meaningQueue.length > 0) {
            this.playWithFallback(this.meaningQueue.shift()!, 0, session)
            return
          }
          this.scheduleNext(session)
          return
        }
        // 全部音源失败：跳过该词，不卡住播放队列（连续失败过多则暂停等待网络恢复）
        this.handleWordError()
      }
    )
  }

  private handleWordError(): void {
    this.consecutiveWordErrors++
    this.callbacks.onError?.(this.index)
    if (this.consecutiveWordErrors >= MAX_CONSECUTIVE_WORD_ERRORS) {
      if (this.getInBackground()) {
        // 后台不能长时间暂停：没有音频在播时系统会挂起 JS，定时器与回调全部停摆，连播彻底卡死。
        // 留在当前词循环重试，保持音频会话连续，网络恢复后自然接上。
        this.bgRetrying = true
        this.scheduleBgRetry()
        return
      }
      this.pause()
      this.callbacks.onQueueStalled?.()
      this.scheduleStallRetry()
      return
    }
    if (this.bgRetrying && this.getInBackground()) {
      // 已判定断网：不再跳词把队列刷空，原地等下一次重试
      this.scheduleBgRetry()
      return
    }
    this.advance()
  }

  /** 后台断网重试：只重播当前词，间隔小于系统挂起阈值，保持后台音频会话 */
  private scheduleBgRetry(): void {
    this.consecutiveWordErrors = 0
    this.clearStallTimer()
    this.stallTimer = setTimeout(() => {
      this.stallTimer = null
      if (this.finished || !this.playing) return
      this.playCurrent()
    }, BG_STALL_RETRY_MS)
  }

  /** 弱网暂停后定时重试当前词：网络恢复或到点都自动续播，不依赖用户手动点 ▶（锁屏时看不到提示） */
  private scheduleStallRetry(): void {
    this.clearStallTimer()
    this.stallTimer = setTimeout(() => {
      this.stallTimer = null
      if (this.finished || this.playing) return
      this.callbacks.onStallResumed?.()
      this.resume()
    }, STALL_RETRY_MS)
  }

  private scheduleNext(session: number): void {
    this.clearPauseTimer()
    if (this.getInBackground()) {
      // 后台不做无声期 setTimeout：在 onEnded 的微任务链里直接推进并设置下一首 src，音频会话不中断
      this.callbacks.onAutoAdvance?.(this.index)
      this.advance()
      return
    }
    this.pauseTimer = setTimeout(() => {
      this.pauseTimer = null
      if (session !== this.session || !this.playing) return
      this.callbacks.onAutoAdvance?.(this.index)
      this.advance()
    }, Math.max(0, this.getPauseMs()))
  }

  private advance(): void {
    if (this.index < this.words.length - 1) {
      this.index++
      this.callbacks.onIndexChange?.(this.index)
      this.playCurrent()
    } else {
      this.finish()
    }
  }

  private finish(): void {
    this.finished = true
    this.playing = false
    this.clearPauseTimer()
    this.clearStallTimer()
    this.callbacks.onFinished?.()
  }

  private clearPauseTimer(): void {
    if (this.pauseTimer) {
      clearTimeout(this.pauseTimer)
      this.pauseTimer = null
    }
  }

  private clearStallTimer(): void {
    if (this.stallTimer) {
      clearTimeout(this.stallTimer)
      this.stallTimer = null
    }
  }
}
