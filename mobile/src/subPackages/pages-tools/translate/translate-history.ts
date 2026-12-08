/**
 * 翻译页历史记录：本机 uni storage（不进同步包），上限 50 条。
 * 按规范化文本去重，新记录置顶；列表以参数传入、返回新列表，持久化在模块内完成。
 */

const HISTORY_KEY = 'slowlyrecord-translate-history'
const HISTORY_MAX = 50

export interface TranslateHistoryItem {
  text: string
  translation: string
  phonetic?: string
  examples?: { english: string; chinese: string }[]
  ts: number
}

function normalize(text: string): string {
  return text.trim().toLowerCase()
}

/** 读取历史列表；坏数据项过滤，uni 不可用时返回空列表 */
export function loadHistory(): TranslateHistoryItem[] {
  try {
    const raw = uni.getStorageSync(HISTORY_KEY)
    if (!Array.isArray(raw)) return []
    return raw.filter(item =>
      item && typeof item.text === 'string' && item.text &&
      typeof item.translation === 'string' && typeof item.ts === 'number'
    )
  } catch {
    return []
  }
}

function persist(list: TranslateHistoryItem[]): void {
  try {
    uni.setStorageSync(HISTORY_KEY, list)
  } catch { /* 存储失败不影响翻译主流程 */ }
}

/** 追加一条记录：同文本旧记录去重，新记录置顶，超过 50 条截断尾部，返回最新列表 */
export function pushHistory(list: TranslateHistoryItem[], entry: Omit<TranslateHistoryItem, 'ts'>): TranslateHistoryItem[] {
  const item: TranslateHistoryItem = { ...entry, ts: Date.now() }
  const key = normalize(entry.text)
  const next = [item, ...list.filter(x => normalize(x.text) !== key)]
  if (next.length > HISTORY_MAX) next.length = HISTORY_MAX
  persist(next)
  return next
}

/** 删除指定文本的记录，返回最新列表 */
export function removeHistory(list: TranslateHistoryItem[], text: string): TranslateHistoryItem[] {
  const key = normalize(text)
  const next = list.filter(x => normalize(x.text) !== key)
  persist(next)
  return next
}

/** 清空历史 */
export function clearHistory(): void {
  persist([])
}
