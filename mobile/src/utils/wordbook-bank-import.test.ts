import { describe, it, expect } from 'vitest'
import { buildWordBookMobileWords } from './wordbook-bank-import'
import type { WordBookWord } from '../types/word-book'

const make = (over: Partial<WordBookWord>): WordBookWord => ({
  sourceId: 'src-1', text: 'apple', explains: '苹果', ...over,
})

describe('学习页词条转移动端词库载荷', () => {
  it('不携带源 id 与学习进度，初始化 level 1 待复习，保留音标与例句', () => {
    const { items } = buildWordBookMobileWords([
      make({ sourceId: 'src-9', text: ' apple ', phonetic: '/æp/', freq: 7,
        examples: [{ english: 'An apple a day.', chinese: '每天一苹果' }] }),
    ], { bankId: 'bank-1', now: 1000 })
    expect(items).toHaveLength(1)
    expect(items[0]).toMatchObject({
      id: '', bankId: 'bank-1', word: 'apple', meaning: '苹果', phonetic: '/æp/', freq: 7,
      example: 'An apple a day.', level: 1, needsReview: true, remembered: false, reviewCount: 0,
      addTime: 1000, nextReviewTime: 1000, updatedAt: 1000,
    })
  })

  it('按词库语言键去重并跳过空文本', () => {
    const res = buildWordBookMobileWords([
      make({ text: 'Apple' }), make({ text: ' apple ' }), make({ text: ' ' }), make({ text: 'take off' }),
    ], { bankId: 'default' })
    expect(res.items.map(i => i.word)).toEqual(['Apple', 'take off'])
    expect(res.items[1].itemType).toBe('phrase')
    expect(res.duplicateInPage).toBe(1)
    expect(res.invalidCount).toBe(1)
  })
})
