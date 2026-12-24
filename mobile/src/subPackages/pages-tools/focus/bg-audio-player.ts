/**
 * 后台音频播放器（微信小程序 BackgroundAudioManager）
 * 与 InnerAudioContext 播放器的差异：
 * 1. 锁屏/退后台仍可播放（需在 app.json 声明 requiredBackgroundModes: ["audio"]）；
 * 2. 锁屏界面与耳机媒体按键（播放/暂停/上一首/下一首）会派发事件，由页面映射为复习操作；
 * 3. 事件监听全局只能注册（无 off 方法），全部事件在构造时注册一次，经 pending 派发给当前播放。
 * 4. 锁屏封面使用当前主题配色的纯色品牌图（/static/focus-covers/<palette>.png），元数据由 setNowPlaying 按词更新。
 * 实现 ListenPlayer 的 WordAudioPlayer 接口，可与 TtsAdapter 互换。
 */

import { getFocusCoverPath, normalizePaletteId, type ThemePaletteId } from '../../../utils/theme-palettes'
import { beginOnlineStream, endOnlineStream } from '../../../utils/audio-network-coordinator'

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

/**
 * 起播超时：从设置 src 到真正开始播放（onPlay/onTimeUpdate）的上限。
 * 注意：微信官方 BackgroundAudioManager.onTimeUpdate 只在前台回调，退后台后不会再有进度事件，
 * 因此一旦确认起播就撤掉硬超时（靠 onEnded/onError/onStop 推进），不能按「无进度回调」杀正在播的音频。
 */
const BG_START_TIMEOUT = 12000
/** 卡顿超时：起播后收到 onWaiting（缓冲不足）且持续无进展的上限；重复 waiting 不续命 */
const BG_WAITING_TIMEOUT = 15000
/** 播完兜底余量：后台无 onTimeUpdate，若系统丢了 onEnded，按音频总时长 + 余量判超时重试 */
const BG_COMPLETION_GRACE = 8000
/** 时长未知（后台拿不到 duration）时的播完兜底上限：只防 onEnded 彻底丢失导致连播断链 */
const BG_UNKNOWN_DURATION_TIMEOUT = 180000

/** 最新创建的播放器：BackgroundAudioManager 事件全局无法注销，旧页面实例收到事件时忽略 */
let activeBgPlayer: BackgroundWordPlayer | null = null

function readStoredPalette(): ThemePaletteId {
  try {
    const raw = uni.getStorageSync('slowlyrecord-theme-mode')
    const data = typeof raw === 'string' ? JSON.parse(raw || '{}') : raw
    return normalizePaletteId(data?.palette)
  } catch {
    return 'jade'
  }
}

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
  /** 当前 src 是否已真正可播（canplay/进度回调）：仅此时暂停后才允许用 play() 原位续播 */
  private resumable = false
  /** 当前是否处于 waiting 卡顿阶段：重复 waiting 事件不再反复重置看门狗 */
  private waiting = false
  /** 当前源是否已确认起播（onPlay/onTimeUpdate）：起播后撤掉硬看门狗，后台没有 onTimeUpdate 也不会误杀长音频 */
  private started = false
  /** 本次在线播放的原始地址：播完后再后台补缓存，避免起播时并行下载抢占弱网带宽 */
  private lastOnlineUrl = ''
  /** 播本地缓存文件时的在线原地址：缓存文件损坏/空文件/解码失败时自动回退在线重试一次 */
  private pendingOnlineFallback = ''
  /** 最近一次 onEnded 时间：过滤自然播完后原生异步补发的 onPause/onStop 回声 */
  private endedAt = 0
  /** 当前词锁屏元数据：缓存/stop 后重设 src 前需重新写入，避免系统清空后只剩兜底标题 */
  private nowPlaying: BgNowPlaying | null = null
  /** 程序化 pause()/stop() 的时间戳：异步回声事件不重复通知页面（页面已自行更新状态），避免快速暂停/恢复时旧事件把新播放掐断 */
  private programmaticPauseAt = 0
  private programmaticStopAt = 0
  /** 最近一次在 playAudio 中重设 bg.src 的时间：窗口内的可疑暂停事件用原生 paused 复核是否为回声 */
  private srcSwitchAt = 0
  /** 当前在线流媒体在缓存下载协调器中的 token（本地缓存播放不占网络、不登记） */
  private onlineStreamToken: object | null = null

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
    if (activeBgPlayer && activeBgPlayer !== this) activeBgPlayer.endOnlineToken()
    activeBgPlayer = this
    const bg = this.bg
    // 不发送 servicewechat Referer（百度等免费 TTS 对微信 Referer 防盗链返回空响应）
    try { bg.referrerPolicy = 'no-referrer' } catch { /* 低版本基础库忽略 */ }
    this.applyCover()
    bg.onEnded(() => {
      if (activeBgPlayer !== this) return
      this.endOnlineToken()
      this.paused = false
      this.ended = true
      this.endedAt = Date.now()
      this.resumable = false
      this.waiting = false
      this.started = false
      // 正常播完再补缓存：重播/暂停恢复/重进听词命中本地文件，不再重复下载
      const onlineUrl = this.lastOnlineUrl
      this.lastOnlineUrl = ''
      if (onlineUrl) this.prefetchAudio(onlineUrl)
      this.settleOk()
    })
    bg.onError((err: any) => {
      if (activeBgPlayer !== this) return
      this.endOnlineToken()
      // 本地缓存文件播不了：不判该音源失败，直接回退它的在线地址重试一次
      if (this.tryOnlineFallback(this.pending)) return
      this.resumable = false
      this.waiting = false
      this.started = false
      this.lastOnlineUrl = ''
      this.currentUrl = ''
      this.settleErr(err instanceof Error ? err : new Error(err?.errMsg || 'bg audio error'))
    })
    bg.onCanplay(() => {
      if (activeBgPlayer !== this) return
      this.resumable = true
      this.waiting = false
      this.applyRate()
      // 部分真机原生停在暂停态导致仅赋 src 不起播：canplay 后原生仍 paused 时补一次 play() 拉起
      if (!this.started && !this.paused && this.nativePausedState() === true) {
        try { bg.play?.() } catch { /* 静默 */ }
      }
      // canplay 只代表缓冲到可播，不保证已起播：未收到 onPlay 前保留起播超时
      if (!this.started) this.rearmWatchdog(BG_START_TIMEOUT)
      else this.armCompletionWatchdog()
    })
    bg.onTimeUpdate(() => {
      if (activeBgPlayer !== this) return
      this.resumable = true
      this.waiting = false
      this.started = true
      this.armCompletionWatchdog()
    })
    bg.onWaiting(() => {
      if (activeBgPlayer !== this) return
      // 一个卡顿阶段只计一次（从开始 waiting 起重新计时），避免持续 waiting 无限续命
      if (!this.waiting) {
        this.waiting = true
        this.rearmWatchdog(BG_WAITING_TIMEOUT)
      }
    })
    bg.onPlay(() => {
      if (activeBgPlayer !== this) return
      this.started = true
      // 起播后撤掉起播硬超时；时长已知则按时长兜底（后台无进度回调，丢了 onEnded 也能重试）
      this.armCompletionWatchdog()
      // 先通知页面再清 paused：锁屏/耳机恢复时页面会调 ListenPlayer.resume()，
      // 此时 playAudio 仍能识别「暂停后恢复同一词」而直接 play()，不重设 src
      this.remote.onPlay?.()
      this.paused = false
      this.waiting = false
    })
    bg.onPause(() => {
      if (activeBgPlayer !== this) return
      // 已处于内部暂停：本次事件是 pause()/failStalled 自己的异步回声或重复事件
      if (this.paused) return
      this.handleExternalStopSignal('pause')
    })
    bg.onStop(() => {
      if (activeBgPlayer !== this) return
      this.handleExternalStopSignal('stop')
    })
    bg.onNext(() => {
      if (activeBgPlayer !== this) return
      this.remote.onNext?.()
    })
    bg.onPrev(() => {
      if (activeBgPlayer !== this) return
      this.remote.onPrev?.()
    })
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

  private clearPendingTimer(): void {
    const p = this.pending
    if (!p) return
    clearTimeout(p.timer)
    p.timer = null as unknown as ReturnType<typeof setTimeout>
  }

  private endOnlineToken(): void {
    if (!this.onlineStreamToken) return
    endOnlineStream(this.onlineStreamToken)
    this.onlineStreamToken = null
  }

  private syncOnlineToken(isOnline: boolean): void {
    this.endOnlineToken()
    if (!isOnline) return
    const token = {}
    this.onlineStreamToken = token
    beginOnlineStream(token)
  }

  private rearmWatchdog(ms: number): void {
    const p = this.pending
    if (!p) return
    clearTimeout(p.timer)
    p.timer = setTimeout(() => this.failStalled(p), ms)
  }

  /**
   * 起播后按音频时长兜底：后台没有 onTimeUpdate，若原生丢了 onEnded，
   * pending 会永远悬挂导致连播链断掉（停几分钟后不再继续）。拿不到时长时长兜底防彻底断链。
   */
  private armCompletionWatchdog(): void {
    const p = this.pending
    if (!p) return
    let duration = 0
    try {
      duration = Number(this.bg?.duration) || 0
      if (duration > 0) {
        const current = Number(this.bg?.currentTime) || 0
        duration = Math.max(0.5, duration - current)
      }
    } catch { duration = 0 }
    this.rearmWatchdog(duration > 0 ? duration * 1000 + BG_COMPLETION_GRACE : BG_UNKNOWN_DURATION_TIMEOUT)
  }

  /**
   * 起播/卡顿超时：作废当前源并复位状态，下一次重试必须重设 src（不能对死源调 play()）。
   * 用 pause 而非 stop：stop 会拆掉系统后台音频会话，退后台后 native 播放器可能不再允许重新起播。
   */
  private failStalled(p: { gen: number; timer: ReturnType<typeof setTimeout> } | null): void {
    if (!p || this.pending !== p) return
    if (this.tryOnlineFallback(p)) return
    this.endOnlineToken()
    this.resumable = false
    this.waiting = false
    this.started = false
    this.ended = false
    this.currentUrl = ''
    this.lastOnlineUrl = ''
    this.paused = true
    this.programmaticPauseAt = Date.now()
    try { this.bg?.pause?.() } catch { /* 静默 */ }
    this.settleErr(new Error('bg audio stall timeout'))
  }

  /** 原生 paused 字段不可用时返回 null，交由时间窗兜底 */
  private nativePausedState(): boolean | null {
    try {
      if (this.bg && typeof this.bg.paused === 'boolean') return this.bg.paused
    } catch { /* 读取异常按不可用处理 */ }
    return null
  }

  /**
   * 处理外部暂停/停止信号：以原生 paused 区分回声与真实锁屏操作，不能单靠时间窗吞掉锁屏暂停。
   * 换源/程序动作窗口内原生已暂停的，短暂延时复核，确认仍处于暂停且代次未变才落定。
   */
  private handleExternalStopSignal(kind: 'pause' | 'stop'): void {
    if (this.ended && Date.now() - this.endedAt < 1500) return // onEnded 后原生补发的 pause/stop 不是用户锁屏操作
    const sinceProgrammatic = kind === 'pause'
      ? Date.now() - this.programmaticPauseAt
      : Date.now() - this.programmaticStopAt
    const sinceSwitch = Date.now() - this.srcSwitchAt
    const native = this.nativePausedState()

    if (native === false) return // 原生仍在播新音源，属旧音源/旧动作的迟到回声

    if (native === null) {
      if (sinceProgrammatic < 1000 || sinceSwitch < 600) return
      this.commitExternalStop(kind)
      return
    }

    if (sinceProgrammatic < 1000 || sinceSwitch < 600) {
      if (kind === 'stop' && sinceProgrammatic < 1000 && !this.pending) return // 自己 stop() 的回声
      const gen = this.generation
      setTimeout(() => {
        if (gen !== this.generation || this.paused) return
        if (kind === 'stop' && !this.pending) return
        if (this.ended) return // 复核期间上一音源已自然播完：属于播完回声，不按外部停止处理
        if (this.nativePausedState() === false) return
        this.commitExternalStop(kind)
      }, 250)
      return
    }
    this.commitExternalStop(kind)
  }

  /** 本地缓存播放未起播即出错/超时：清掉缓存目标，改用在线原地址在同一 Promise 内重试一次 */
  private tryOnlineFallback(p: { gen: number; timer: ReturnType<typeof setTimeout> } | null): boolean {
    const online = this.pendingOnlineFallback
    if (!online || !p || this.pending !== p || this.started || p.gen !== this.generation) return false
    this.pendingOnlineFallback = ''
    this.resumable = false
    this.waiting = false
    this.started = false
    this.ended = false
    this.paused = false
    this.rearmWatchdog(BG_START_TIMEOUT)
    this.beginPlay(online, '', p)
    return true
  }

  private commitExternalStop(kind: 'pause' | 'stop'): void {
    this.endOnlineToken()
    if (kind === 'pause') {
      // 暂停后当前播放永远不会有 onEnded：立即作废旧 Promise（听词链按代次丢弃），不等看门狗
      this.settleErr(new Error('bg audio paused'))
      this.paused = true
      this.waiting = false
      this.started = false
      this.remote.onPause?.()
      return
    }
    // 系统侧停止（来电/锁屏停掉）作废旧播放，避免悬挂 Promise；之后必须重新设置 src 才能再播
    this.settleErr(new Error('bg audio stopped'))
    this.paused = false
    this.ended = false
    this.resumable = false
    this.waiting = false
    this.started = false
    this.currentUrl = ''
    this.lastOnlineUrl = ''
    this.remote.onStop?.()
  }

  /** 原生后台播放器当前是否处于暂停/停止（供页面回前台时与连播状态对账自愈） */
  get isNativePaused(): boolean {
    try {
      return this.bg ? !!this.bg.paused : true
    } catch {
      return true
    }
  }

  /** 当前是否还有未落定的播放 Promise（false 说明连播链不在等任何音频结束） */
  get isBusy(): boolean {
    return !!this.pending
  }

  /** 当前播放正常结束：落定 Promise（代次不符的事件直接丢弃） */
  private settleOk(): void {
    const p = this.pending
    if (!p || p.gen !== this.generation) return
    this.pending = null
    this.pendingOnlineFallback = ''
    clearTimeout(p.timer)
    p.resolve()
  }

  private settleErr(err: any): void {
    const p = this.pending
    if (!p) return
    this.pending = null
    this.pendingOnlineFallback = ''
    clearTimeout(p.timer)
    p.reject(err)
  }

  /** 预取音频：委托给共享本地缓存（InnerAudioContext 播放器的缓存清单同一份） */
  prefetchAudio(url: string): void {
    try {
      this.prefetchFn?.(url)
    } catch { /* 预取失败静默 */ }
  }

  /** 更新锁屏/控制中心元数据：只在切词时改变内容，字段写入重复使用同值不会导致换词闪烁 */
  private applyCover(): void {
    if (!this.bg) return
    try { this.bg.coverImgUrl = getFocusCoverPath(readStoredPalette()) } catch { /* 低版本基础库忽略 */ }
  }

  setNowPlaying(meta: BgNowPlaying): void {
    this.applyCover()
    this.nowPlaying = { ...meta }
    this.applyNowPlaying()
  }

  /** 将当前词元数据写入后台播放器；每次重设 src 前调用，抵消系统 stop/换源清空字段 */
  private applyNowPlaying(): void {
    const bg = this.bg
    if (!bg) return
    const meta = this.nowPlaying
    const write = (key: 'title' | 'singer' | 'epname', value?: string) => {
      if (!value) return
      try { bg[key] = value } catch { /* 低版本基础库字段只读时静默 */ }
    }
    write('title', meta?.title || '慢记专注')
    write('singer', meta?.singer)
    write('epname', meta?.epname)
  }

  playAudio(url: string, options?: { rate?: number; waitCache?: boolean; silent?: boolean }): Promise<void> {
    const bg = this.bg
    if (!bg) return Promise.reject(new Error('background audio unavailable'))
    if (typeof url !== 'string' || !url) return Promise.reject(new Error('empty audio url'))
    // 被取代的旧播放以失败落定：上游代次校验会丢弃该失败，Promise 不悬挂
    this.settleErr(new Error('bg audio superseded'))
    const gen = ++this.generation
    this.rate = typeof options?.rate === 'number' ? Math.min(2, Math.max(0.5, options.rate)) : 1
    return new Promise<void>((resolve, reject) => {
      const p = { gen, resolve, reject, timer: null as unknown as ReturnType<typeof setTimeout> }
      this.pending = p
      p.timer = setTimeout(() => this.failStalled(p), BG_START_TIMEOUT)
      this.started = false
      // 同步决定目标并立即赋 src：绝不 await 网络缓存下载（后台音频在音间空档异步等待会被微信拒绝换源，且造成数秒无声空档）
      let cachedPath = ''
      try { cachedPath = this.getCachedPathFn?.(url) || '' } catch { cachedPath = '' }
      this.pendingOnlineFallback = cachedPath ? url : ''
      this.beginPlay(url, cachedPath, p)
    })
  }

  /** 真正换源起播；已被新播放/停止取代（pending 不再是本次）则直接放弃 */
  private beginPlay(url: string, cachedPath: string, p: { gen: number; timer: ReturnType<typeof setTimeout> }): void {
    if (this.pending !== p) return
    const bg = this.bg
    if (!bg) {
      this.settleErr(new Error('background audio unavailable'))
      return
    }
    try {
      try { bg.referrerPolicy = 'no-referrer' } catch { /* 低版本基础库忽略 */ }
      // 先把当前词元数据（title 英文单词）写好再换源；不读 bg.title 判断，避免系统清空后被兜底标题覆盖
      this.applyNowPlaying()
      // 命中本地缓存就播本地文件，弱网切词也能即时发音；只有在线地址才走网络加载
      const targetUrl = cachedPath || url
      // 仅当当前音频已真正可播且确为暂停状态时才能原位 play() 续播；
      // 弱网加载中暂停/卡顿超时后的源不可续播，必须重设 src（否则会一直无声挂到看门狗超时）
      const resumingSame = this.paused && this.resumable && !this.ended && this.currentUrl === targetUrl && typeof bg.play === 'function'
      if (resumingSame) {
        // 暂停后恢复同一词：继续当前进度，不重设 src（部分基础库重复赋同一 src 不会自动起播）
        try { bg.play() } catch {
          this.currentUrl = ''
          this.resumable = false
          this.applyNowPlaying()
          bg.src = targetUrl
        }
      } else {
        this.currentUrl = targetUrl
        this.ended = false
        this.resumable = false
        this.waiting = false
        // 换 src 会让原生旧音源异步补发 onPause/onStop：用短窗口过滤回声，避免把新连播链误暂停
        this.srcSwitchAt = Date.now()
        this.applyNowPlaying()
        bg.src = targetUrl
      }
      this.paused = false
      this.waiting = false
      // 在线播放不在起播时并行下载同一地址（弱网会与流式播放抢带宽导致卡住），
      // 记下在线地址，正常播完后在 onEnded 再补缓存
      this.lastOnlineUrl = cachedPath ? '' : url
      this.syncOnlineToken(!cachedPath)
    } catch (e) {
      this.endOnlineToken()
      this.currentUrl = ''
      this.resumable = false
      this.lastOnlineUrl = ''
      this.settleErr(e)
    }
  }

  stop(): void {
    this.endOnlineToken()
    this.generation++
    this.currentUrl = ''
    this.paused = false
    this.ended = false
    this.resumable = false
    this.waiting = false
    this.started = false
    this.lastOnlineUrl = ''
    this.programmaticStopAt = Date.now()
    this.settleErr(new Error('bg audio stopped'))
    try {
      this.bg?.stop?.()
    } catch { /* 静默 */ }
  }

  /** 暂停（保留锁屏控制条与当前进度）：作废旧播放 Promise，恢复时由调用方重新起播 */
  pause(): void {
    this.endOnlineToken()
    this.generation++
    this.paused = true
    this.waiting = false
    this.started = false
    this.programmaticPauseAt = Date.now()
    this.settleErr(new Error('bg audio paused'))
    try {
      this.bg?.pause?.()
    } catch { /* 静默 */ }
  }
}
