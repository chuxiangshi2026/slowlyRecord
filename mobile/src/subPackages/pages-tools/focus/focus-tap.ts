/**
 * 专注模式词卡点击判定：单击 = 发音/暂停，双击 = 记住。
 *
 * 小程序没有 dblclick 事件，只能按两次点击的间隔手动判定；单击动作需延迟到
 * 双击窗口结束后再执行，否则双击的第一下会先触发一次发音。
 */
export const STAGE_DOUBLE_TAP_MS = 350

/** 长按判定：按住超过该时长视为「永久记住」，必须明显长于双击窗口 */
export const STAGE_LONG_PRESS_MS = 600

/** 距上次点击不足窗口判定为双击，否则视为新的单击 */
export function isStageDoubleTap(now: number, lastTapAt: number, windowMs = STAGE_DOUBLE_TAP_MS): boolean {
  return lastTapAt > 0 && now - lastTapAt < windowMs
}

/** 按住时长达到阈值视为长按 */
export function isStageLongPress(durationMs: number, thresholdMs = STAGE_LONG_PRESS_MS): boolean {
  return durationMs >= thresholdMs
}
