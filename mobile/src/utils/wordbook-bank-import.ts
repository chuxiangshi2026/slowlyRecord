import { getWordKey, normalizeWordText } from './text-utils'
import type { MobileWord } from '../stores/useMobileWords'
import type { WordBookWord } from '../types/word-book'
import type { LanguageCode } from './language'

export interface BuildMobileBankWordsResult {
  items: MobileWord[]
  invalidCount: number
  duplicateInPage: number
}

/**
 * 把词集学习页词条转为移动端 MobileWord 载荷（配合 importWords(..., { mergeExisting: false }) 使用）：
 * - id 置空交由 importWords 生成全新 id，不携带任何学习进度覆盖意图
 * - 初始化为 level 1 / 待复习 / 未记住，保留音标、释义、词频与首个英文例句
 * - 按目标词库语言规范化去重
 */
export function buildWordBookMobileWords(
  bookWords: readonly WordBookWord[],
  options: { bankId: string; language?: LanguageCode; now?: number },
): BuildMobileBankWordsResult {
  const now = options.now ?? Date.now()
  const language = options.language || 'en'
  const seen = new Set<string>()
  const items: MobileWord[] = []
  let invalidCount = 0
  let duplicateInPage = 0

  for (const w of bookWords) {
    const text = normalizeWordText(w?.text || '')
    if (!text) {
      invalidCount++
      continue
    }
    const key = getWordKey(text, language)
    if (seen.has(key)) {
      duplicateInPage++
      continue
    }
    seen.add(key)
    const firstExample = w.examples?.find(e => e && typeof e.english === 'string' && e.english.trim())
    const wordCount = text.split(/\s+/).length
    items.push({
      id: '',
      word: text,
      meaning: (w.explains || '').trim(),
      bankId: options.bankId,
      ...(w.phonetic ? { phonetic: w.phonetic } : {}),
      ...(firstExample ? { example: firstExample.english } : {}),
      itemType: wordCount <= 1 ? 'word' : 'phrase',
      ...(typeof w.freq === 'number' && w.freq > 0 ? { freq: w.freq } : {}),
      addTime: now,
      reviewCount: 0,
      nextReviewTime: now,
      needsReview: true,
      remembered: false,
      level: 1,
      lastReviewTime: 0,
      updatedAt: now,
    })
  }
  return { items, invalidCount, duplicateInPage }
}
