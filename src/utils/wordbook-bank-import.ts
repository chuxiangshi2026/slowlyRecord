import { v4 as uuidv4 } from 'uuid'
import { DB_KEY } from '@/constants'
import { normalizeItemText, getItemKey, inferItemType } from './text-utils'
import type { Word } from '@/types/words'
import type { WordBookWord } from '@/types/word-book'

export interface BuildBankWordsResult {
  candidates: Word[]
  invalidCount: number
  duplicateInPage: number
}

export interface FilterNewWordsResult {
  toAdd: Word[]
  existingSkipped: number
}

/**
 * 把词集学习页的词条转换为「新词」Word 对象：
 * - 生成全新 _id（绝不复用 sourceId，避免撞库替换已有词条进度）
 * - level 重置为 1、未记住、待复习；保留音标、释义、有效例句与词频
 * - 页内按规范化文本去重，空白文本计入 invalidCount
 */
export function buildWordBookBankCandidates(
  bookWords: readonly WordBookWord[],
  options: { now?: Date } = {},
): BuildBankWordsResult {
  const now = options.now ?? new Date()
  const seen = new Set<string>()
  const candidates: Word[] = []
  let invalidCount = 0
  let duplicateInPage = 0

  for (const item of bookWords) {
    const text = normalizeItemText(item?.text || '')
    if (!text) {
      invalidCount++
      continue
    }
    const key = getItemKey(text)
    if (seen.has(key)) {
      duplicateInPage++
      continue
    }
    seen.add(key)
    const examples = (Array.isArray(item.examples) ? item.examples : []).filter(
      e => e && typeof e.english === 'string' && e.english.trim() && typeof e.chinese === 'string',
    ).map(e => ({ english: e.english, chinese: e.chinese }))

    candidates.push({
      _id: `${DB_KEY}${uuidv4()}`,
      text,
      itemType: inferItemType(text),
      explains: (item.explains || '').trim(),
      explainedHidden: false,
      pronunciation: '',
      isReview: true,
      ctime: new Date(now),
      learnDate: new Date(now),
      level: 1,
      image: '',
      phonetic: item.phonetic || '',
      remember: false,
      ...(examples.length ? { examples } : {}),
      ...(typeof item.freq === 'number' && item.freq > 0 ? { freq: item.freq } : {}),
    })
  }
  return { candidates, invalidCount, duplicateInPage }
}

/** 过滤目标词库已存在的词（按规范化文本键），只返回真正需要新增的词条 */
export function filterNewBookWords(
  candidates: readonly Word[],
  existingBankWords: readonly Pick<Word, 'text'>[],
): FilterNewWordsResult {
  const existingKeys = new Set(existingBankWords.map(w => getItemKey(normalizeItemText(w.text || ''))))
  const toAdd = candidates.filter(w => !existingKeys.has(getItemKey(w.text)))
  return { toAdd, existingSkipped: candidates.length - toAdd.length }
}
