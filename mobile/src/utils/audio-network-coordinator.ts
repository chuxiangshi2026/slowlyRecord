/**
 * 在线音频流媒体与后台缓存下载的带宽协调器（小程序端）
 *
 * 背景：InnerAudioContext / BackgroundAudioManager 在线流媒体播放时，若同时跑 downloadFile
 * 预取/补缓存，会在弱网（尤其手机蜂窝网络）下抢占带宽，导致播放缓冲卡顿；且每个词播完再二次下载
 * 会把音频流量放大数倍。这里统一登记当前在线流，通知缓存下载队列「有在线流时不启动新下载并中止
 * 在途下载，全部在线流结束且空闲后再补下载」。
 */

const activeTokens = new Set<object>()
let gateListener: ((streaming: boolean) => void) | null = null

function notify(): void {
  try { gateListener?.(activeTokens.size > 0) } catch { /* 监听异常不影响播放 */ }
}

/** 标记一路在线流媒体开始（token 由调用方持有并在结束/停止时传给 endOnlineStream） */
export function beginOnlineStream(token: object): void {
  activeTokens.add(token)
  notify()
}

/** 标记一路在线流媒体结束；重复 end 同一 token 幂等 */
export function endOnlineStream(token: object): void {
  activeTokens.delete(token)
  notify()
}

export function isOnlineStreaming(): boolean {
  return activeTokens.size > 0
}

/** 注册缓存下载门禁回调（单槽位：最新 TTS 适配器实例覆盖旧实例，避免多实例监听累积） */
export function registerAudioDownloadGate(listener: ((streaming: boolean) => void) | null): void {
  gateListener = listener
}

/** 测试/适配器替换时重置在途标记与门禁回调 */
export function resetAudioNetworkCoordinator(): void {
  activeTokens.clear()
  gateListener = null
}
