/**
 * 专注模式取词顺序：默认沿用复习队列原序（加入时间），随机/薄弱/字母序在开新一轮时重排，
 * 避免每次进入都是同一批词、同一个顺序。
 */

export type FocusOrder = 'default' | 'random' | 'level' | 'alpha'

export const FOCUS_ORDERS: { value: FocusOrder; label: string }[] = [
  { value: 'default', label: '默认' },
  { value: 'random', label: '随机' },
  { value: 'level', label: '薄弱优先' },
  { value: 'alpha', label: '字母序' }
]

export function isFocusOrder(v: unknown): v is FocusOrder {
  return v === 'default' || v === 'random' || v === 'level' || v === 'alpha'
}

/** Fisher–Yates 洗牌（不改动入参） */
export function shuffle<T>(list: T[]): T[] {
  const arr = [...list]
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[arr[i], arr[j]] = [arr[j], arr[i]]
  }
  return arr
}

interface OrderableWord {
  word: string
  level?: number
}

/** 按顺序设置重排列表；default 原样返回（不改引用，调用方自行拷贝） */
export function applyFocusOrder<T extends OrderableWord>(list: T[], order: FocusOrder): T[] {
  switch (order) {
    case 'random':
      return shuffle(list)
    case 'level':
      // 记忆等级低的在前（越不熟越先过）；sort 稳定，同等级保持原序
      return [...list].sort((a, b) => (a.level ?? 0) - (b.level ?? 0))
    case 'alpha':
      return [...list].sort((a, b) => a.word.localeCompare(b.word))
    default:
      return list
  }
}
