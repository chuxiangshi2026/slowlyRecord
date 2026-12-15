/**
 * 后台音频播放器（微信小程序 BackgroundAudioManager）
 * 与 InnerAudioContext 播放器的差异：
 * 1. 锁屏/退后台仍可播放（需在 app.json 声明 requiredBackgroundModes: ["audio"]）；
 * 2. 锁屏界面与耳机媒体按键（播放/暂停/上一首/下一首）会派发事件，由页面映射为复习操作；
 * 3. 事件监听全局只能注册（无 off 方法），全部事件在构造时注册一次，经 pending 派发给当前播放。
 * 4. 锁屏封面为静态图手机内资源 /static/focus-cover.jpg（scripts/render-focus-cover.cjs 生成），元数据由 setNowPlaying 按词更新。
 * 实现 ListenPlayer 的 WordAudioPlayer 接口，可与 TtsAdapter 互换。
 */

export interface BgRemoteCallbacks {
  /** 锁屏/耳机「下一首」：页面映射为「切到下一词」 */
  onNext?: () => void
  /** 「上一首」：页面映射为「回到上一词」 */
  onPrev?: () => void
  onPlay?: () => void
  onPause?: () => void
  onStop?: () => void
}

/** 锁屏/控制中心展示的元数据 */
export interface BgNowPlaying {
  title: string
  singer?: string
  epname?: string
}

/** 无进展看门狗：加载/卡顿时长上限（与 InnerAudioContext 播放器同策略） */
const BG_PLAY_TIMEOUT = 15000

export class BackgroundWordPlayer {
  private bg: any = null
  /** 播放代次：每次 playAudio/stop 自增，旧代次事件一律丢弃 */
  private generation = 0
  /** 当前待落定的播放（事件全局唯一注册，经此派发给最近一次播放） */
  private pending: { gen: number; resolve: () => void; reject: (e: any) => void; timer: ReturnType<typeof setTimeout> } | null = null
  private rate = 1
  /** 当前已赋给 bg.src 的音频地址；暂停后恢复同一地址时改用 play()，避免部分机型重复赋同一 src 不起播 */
  private currentUrl = ''
  private paused = false
  /** 当前 src 是否已自然播完：播完后不能再 play() 续播（部分机型无效），必须重设 src */
  private ended = false
  /** 程序化 pause()/stop() 的时间戳：异步回声事件不重复通知页面（页面已自行更新状态），避免快速暂停/恢复时旧事件把新播放掐断 */
  private programmaticPauseAt = 0
  private programmaticStopAt = 0

  static isSupported(): boolean {
    try {
      return typeof (uni as any).getBackgroundAudioManager === 'function'
    } catch {
      return false
    }
  }

  constructor(
    private readonly remote: BgRemoteCallbacks = {},
    private readonly prefetchFn?: (url: string) => void,
    private readonly getCachedPathFn?: (url: string) => string | null,
  ) {
    try {
      this.bg = (uni as any).getBackgroundAudioManager()
    } catch {
      this.bg = null
      return
    }
    const bg = this.bg
    // 固定封面（iOS 会缓存封面图，整个会话不变；换图需改文件名）
    try { bg.coverImgUrl = '/static/focus-cover.jpg' } catch { /* 低版本基础库不支持本地封面，静默 */ }
    bg.onEnded(() => {
      this.paused = false
      this.ended = true
      this.settleOk()
    })
    bg.onError((err: any) => this.settleErr(err instanceof Error ? err : new Error(err?.errMsg || 'bg audio error')))
    bg.onCanplay(() => {
      this.applyRate()
      this.rearmWatchdog()
    })
    bg.onTimeUpdate(() => this.rearmWatchdog())
    bg.onWaiting(() => this.rearmWatchdog())
    bg.onPlay(() => {
      // 先通知页面再清 paused：锁屏/耳机恢复时页面会调 ListenPlayer.resume()，
      // 此时 playAudio 仍能识别「暂停后恢复同一词」而直接 play()，不重设 src
      this.remote.onPlay?.()
      this.paused = false
    })
    bg.onPause(() => {
      // 自己 pause() 触发的异步 onPause 回声直接丢弃：pause() 已处理旧 Promise 与状态；
      // 若用户快速恢复，迟到的回声不能再把新播放 reject / 置暂停
      if (Date.now() - this.programmaticPauseAt < 1000) return
      // 暂停后当前播放永远不会有 onEnded：立即作废旧 Promise（听词链按代次丢弃），不等看门狗
      this.settleErr(new Error('bg audio paused'))
      this.paused = true
      this.remote.onPause?.()
    })
    bg.onStop(() => {
      // 程序化 stop() 的回声同上，不得干扰随后立刻开始的新连播链
      if (Date.now() - this.programmaticStopAt < 1000) return
      // 系统侧停止（来电/锁屏停掉）作废旧播放，避免悬挂 Promise；之后必须重新设置 src 才能再播
      this.settleErr(new Error('bg audio stopped'))
      this.paused = false
      this.ended = false
      this.currentUrl = ''
      this.remote.onStop?.()
    })
    bg.onNext(() => this.remote.onNext?.())
    bg.onPrev(() => this.remote.onPrev?.())
  }

  get available(): boolean {
    return !!this.bg
  }

  /** 语速 0.5–2.0（BackgroundAudioManager.playbackRate，低版本基础库静默忽略） */
  private applyRate(): void {
    if (this.rate === 1) return
    try {
      this.bg.playbackRate = this.rate
    } catch { /* 低版本基础库不支持，按原速播放 */ }
  }

  private rearmWatchdog(): void {
    const p = this.pending
    if (!p) return
    clearTimeout(p.timer)
    p.timer = setTimeout(() => {
      this.settleErr(new Error('bg audio stall timeout'))
    }, BG_PLAY_TIMEOUT)
  }

  /** 当前播放正常结束：落定 Promise（代次不符的事件直接丢弃） */
  private settleOk(): void {
    const p = this.pending
    if (!p || p.gen !== this.generation) return
    this.pending = null
    clearTimeout(p.timer)
    p.resolve()
  }

  private settleErr(err: any): void {
    const p = this.pending
    if (!p) return
    this.pending = null
    clearTimeout(p.timer)
    p.reject(err)
  }

  /** 预取音频：委托给共享本地缓存（InnerAudioContext 播放器的缓存清单同一份） */
  prefetchAudio(url: string): void {
    try {
      this.prefetchFn?.(url)
    } catch { /* 预取失败静默 */ }
  }

  /** 更新锁屏/控制中心元数据：只在切词时调用（每条音频都改写 title 会让锁屏标题闪烁） */
  setNowPlaying(meta: BgNowPlaying): void {
    const bg = this.bg
    if (!bg) return
    try {
      if (meta.title) bg.title = meta.title
      if (meta.singer) bg.singer = meta.singer
      if (meta.epname) bg.epname = meta.epname
    } catch { /* 低版本基础库字段只读时静默 */ }
  }

  playAudio(url: string, options?: { rate?: number }): Promise<void> {
    const bg = this.bg
    if (!bg) return Promise.reject(new Error('background audio unavailable'))
    // 被取代的旧播放以失败落定：上游代次校验会丢弃该失败，Promise 不悬挂
    this.settleErr(new Error('bg audio superseded'))
    const gen = ++this.generation
    this.rate = typeof options?.rate === 'number' ? Math.min(2, Math.max(0.5, options.rate)) : 1
    return new Promise<void>((resolve, reject) => {
      const timer = setTimeout(() => {
        this.settleErr(new Error('bg audio stall timeout'))
      }, BG_PLAY_TIMEOUT)
      this.pending = { gen, resolve, reject, timer }
      try {
        // title 为必填，缺失会直接报错不发声；正常由 setNowPlaying 在切词时写入，这里兜底首次起播
        if (!bg.title) bg.title = '慢记专注'
        // 命中本地缓存就播本地文件，弱网切词也能即时发音；只有在线地址才走网络加载
        let cachedPath = ''
        try { cachedPath = this.getCachedPathFn?.(url) || '' } catch { cachedPath = '' }
        const targetUrl = cachedPath || url
        const resumingSame = this.paused && !this.ended && this.currentUrl === targetUrl && typeof bg.play === 'function'
        if (resumingSame) {
          // 暂停后恢复同一词：继续当前进度，不重设 src（部分基础库重复赋同一 src 不会自动起播）
          try { bg.play() } catch {
            this.currentUrl = ''
            bg.src = targetUrl
          }
        } else {
          this.currentUrl = targetUrl
          this.ended = false
          bg.src = targetUrl
        }
        this.paused = false
        // 在线播放也后台落一份缓存：重播/暂停恢复/重进听词时命中本地文件，不再重复下载
        if (!cachedPath) this.prefetchAudio(url)
      } catch (e) {
        this.settleErr(e)
      }
    })
  }

  stop(): void {
    this.generation++
    this.currentUrl = ''
    this.paused = false
    this.ended = false
    this.programmaticStopAt = Date.now()
    this.settleErr(new Error('bg audio stopped'))
    try {
      this.bg?.stop?.()
    } catch { /* 静默 */ }
  }

  /** 暂停（保留锁屏控制条与当前进度）：作废旧播放 Promise，恢复时由调用方重新起播 */
  pause(): void {
    this.generation++
    this.paused = true
    this.programmaticPauseAt = Date.now()
    this.settleErr(new Error('bg audio paused'))
    try {
      this.bg?.pause?.()
    } catch { /* 静默 */ }
  }
}
