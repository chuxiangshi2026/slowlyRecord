/**
 * 专注模式会话进度快照：退出/切后台后再次进入可从上次进度继续。
 * 存储在 uni storage（本机，不进同步包），7 天有效、按词库隔离（换词库后旧快照作废）。
 */

const SESSION_KEY = 'slowlyrecord-focus-session'
const SESSION_TTL = 7 * 24 * 3600 * 1000

export interface FocusSessionSnapshot {
  bankId: string
  /** 词 id：正常为字符串，兼容旧导出/导入数据里的数字 id */
  wordIds: Array<string | number>
  currentIndex: number
  rememberCount: number
  forgetCount: number
  skipCount: number
  savedAt: number
}

/** 写入快照（savedAt 由本函数补当前时间） */
export function saveSession(snapshot: Omit<FocusSessionSnapshot, 'savedAt'>): void {
  try {
    uni.setStorageSync(SESSION_KEY, { ...snapshot, savedAt: Date.now() })
  } catch { /* 存储失败不影响本次学习 */ }
}

/** 读取并校验快照；结构不合法或超过 7 天返回 null */
export function loadSession(): FocusSessionSnapshot | null {
  try {
    const raw = uni.getStorageSync(SESSION_KEY)
    if (!raw || typeof raw !== 'object') return null
    if (typeof raw.bankId !== 'string' || !raw.bankId) return null
    if (!Array.isArray(raw.wordIds) || raw.wordIds.length === 0) return null
    if (typeof raw.savedAt !== 'number' || Date.now() - raw.savedAt > SESSION_TTL) return null
    const wordIds = raw.wordIds.filter(
      (id: unknown) => (typeof id === 'string' && id) || (typeof id === 'number' && Number.isFinite(id))
    ) as Array<string | number>
    if (wordIds.length === 0) return null
    return {
      bankId: raw.bankId,
      wordIds,
      currentIndex: typeof raw.currentIndex === 'number' ? raw.currentIndex : 0,
      rememberCount: typeof raw.rememberCount === 'number' ? raw.rememberCount : 0,
      forgetCount: typeof raw.forgetCount === 'number' ? raw.forgetCount : 0,
      skipCount: typeof raw.skipCount === 'number' ? raw.skipCount : 0,
      savedAt: raw.savedAt
    }
  } catch {
    return null
  }
}

/** 清除快照（本轮完成/再来一轮/快照失效时调用） */
export function clearSession(): void {
  try {
    uni.removeStorageSync(SESSION_KEY)
  } catch { /* 忽略 */ }
}
