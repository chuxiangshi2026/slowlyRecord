import { describe, it, expect } from 'vitest'
import { buildWordBookBankCandidates, filterNewBookWords } from './wordbook-bank-import'
import type { WordBookWord } from '@/types/word-book'

const make = (over: Partial<WordBookWord>): WordBookWord => ({
  sourceId: 'src-1', text: 'apple', explains: 'n. 苹果', ...over,
})

describe('学习页词条转入单词列表（纯转换）', () => {
  it('生成全新 _id 与初始学习状态，保留音标/释义/例句/词频，不复用 sourceId', () => {
    const { candidates } = buildWordBookBankCandidates([
      make({
        sourceId: 'words-list-existing-id', text: '  apple  pie ', explains: ' 苹果派 ',
        phonetic: '/ˈæpl paɪ/', freq: 42,
        examples: [{ english: 'I like apple pie.', chinese: '我喜欢苹果派' }, { english: '', chinese: '' }],
      }),
    ], { now: new Date('2026-12-25T00:00:00Z') })
    expect(candidates).toHaveLength(1)
    const w = candidates[0]
    expect(w._id).toBeTruthy()
    expect(w._id).not.toBe('words-list-existing-id')
    expect(w.text).toBe('apple pie')
    expect(w.explains).toBe('苹果派')
    expect(w.phonetic).toBe('/ˈæpl paɪ/')
    expect(w.level).toBe(1)
    expect(w.remember).toBe(false)
    expect(w.isReview).toBe(true)
    expect(w.freq).toBe(42)
    expect(w.examples).toEqual([{ english: 'I like apple pie.', chinese: '我喜欢苹果派' }])
  })

  it('页内大小写/空白变体去重，空文本计入 invalidCount', () => {
    const res = buildWordBookBankCandidates([
      make({ text: 'Apple' }),
      make({ text: '  apple ', explains: '另一个释义' }),
      make({ text: 'APPLE' }),
      make({ text: '   ' }),
      make({ text: 'banana' }),
    ])
    expect(res.candidates.map(c => c.text)).toEqual(['Apple', 'banana'])
    expect(res.duplicateInPage).toBe(2)
    expect(res.invalidCount).toBe(1)
  })

  it('过滤目标库已有词时只返回真正新增项，不修改传入 candidates', () => {
    const { candidates } = buildWordBookBankCandidates([
      make({ text: 'apple' }), make({ text: 'banana' }),
    ])
    const existing = [{ text: '  APPLE ' }]
    const { toAdd, existingSkipped } = filterNewBookWords(candidates, existing)
    expect(toAdd.map(w => w.text)).toEqual(['banana'])
    expect(existingSkipped).toBe(1)
    expect(candidates).toHaveLength(2)
  })
})
