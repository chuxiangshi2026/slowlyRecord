import type { Word } from '@/types/words'
import { normalizeLearnDate, clampLevel } from '@/utils/srs'
import { DEFAULT_INTERVALS } from '@/constants'

/**
 * 本机首次完成一次复习的一次性标记（激活漏斗埋点 review.first_complete 用）
 *
 * 用 localStorage 防重：第一次进入「今日复习完成」态时返回 true 并落标记，
 * 之后永远返回 false。localStorage 不可用时保守返回 false（宁可漏报不可重报）。
 */
const FIRST_REVIEW_KEY = 'slowlyrecord-first-review-complete'

/** 标记本机首次复习完成；返回是否为本机第一次 */
export function markFirstReviewComplete(): boolean {
  try {
    if (localStorage.getItem(FIRST_REVIEW_KEY) === '1') return false
    localStorage.setItem(FIRST_REVIEW_KEY, '1')
    return true
  } catch {
    return false
  }
}

/** 参与「明日到期」统计的词所需字段 */
type DueCountableWord = Pick<Word, 'learnDate' | 'level' | 'remember'>

/**
 * 统计下次到期时间落在「明天」（本地时区 0 点到 24 点，含左端不含右端）的非满级词数。
 * 用于复习完成态的明日预告；now 由调用方传入，测试可固定时间，时区行为稳定。
 */
export function countDueNextDay(words: DueCountableWord[], now: Date): number {
  // 窗口端点都用本地日历构造：夏令时切换日「明天 0 点到后天 0 点」不是固定 24 小时
  const tomorrowStart = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1).getTime()
  const tomorrowEnd = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 2).getTime()
  let count = 0
  for (const w of words) {
    if (w.remember) continue
    const level = clampLevel(Number(w.level) || 0)
    const dueAt = normalizeLearnDate(w.learnDate) + DEFAULT_INTERVALS[level] * 60 * 1000
    if (dueAt >= tomorrowStart && dueAt < tomorrowEnd) count++
  }
  return count
}
