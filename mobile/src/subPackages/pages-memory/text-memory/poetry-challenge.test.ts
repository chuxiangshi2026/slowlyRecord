import { describe, expect, it } from 'vitest'
import {
  buildChoiceQuestions,
  buildPuzzleItems,
  challengeStars,
  cleanChallengeChars,
  extractClauses,
} from './poetry-challenge'

const POEM = '床前明月光，疑是地上霜。举头望明月，低头思故乡。'
const CLAUSES = extractClauses(POEM)

describe('诗词闯关纯逻辑', () => {
  it('按句读切分并提取汉字，忽略标点与空白', () => {
    expect(extractClauses(POEM)).toEqual(['床前明月光', '疑是地上霜', '举头望明月', '低头思故乡'])
    expect(cleanChallengeChars('春眠不觉晓，处处闻啼鸟。')).toEqual(Array.from('春眠不觉晓处处闻啼鸟'))
  })

  it('选择题选项含唯一正确答案且互不重复，上下句方向正确', () => {
    const questions = buildChoiceQuestions(POEM, 8)
    expect(questions.length).toBeGreaterThanOrEqual(6)
    for (const q of questions) {
      expect(new Set(q.options).size).toBe(q.options.length)
      expect(q.options).toHaveLength(4)
      expect(q.options[q.answerIndex]).toBe(q.answer)
      if (q.kind === 'next') expect(CLAUSES.indexOf(q.answer)).toBe(CLAUSES.indexOf(q.prompt) + 1)
      else expect(CLAUSES.indexOf(q.answer)).toBe(CLAUSES.indexOf(q.prompt) - 1)
    }
  })

  it('短诗词干扰项不足时用经典句库补齐，仍保证答案有效', () => {
    const q = buildChoiceQuestions('春晓', 4)
    expect(q).toHaveLength(0)
    const one = buildChoiceQuestions('床前明月光', 4)
    expect(one).toHaveLength(0)
    const two = buildChoiceQuestions('白日依山尽，黄河入海流', 4)
    expect(two.length).toBe(2)
    for (const item of two) {
      expect(item.options[item.answerIndex]).toBe(item.answer)
      expect(new Set(item.options).size).toBe(item.options.length)
    }
  })

  it('点字成句字池不预排序成答案，且可还原目标字序列', () => {
    const items = buildPuzzleItems(POEM, 8)
    expect(items).toHaveLength(4)
    for (const item of items) {
      expect(item.pool.map(t => t.char).join('')).not.toBe(item.answerChars.join(''))
      expect(item.pool).toHaveLength(item.answerChars.length)
      expect(new Set(item.pool.map(t => t.id)).size).toBe(item.pool.length)
    }
  })

  it('星级按正确率分档', () => {
    expect(challengeStars(8, 8)).toBe(3)
    expect(challengeStars(6, 10)).toBe(2)
    expect(challengeStars(2, 10)).toBe(1)
    expect(challengeStars(8, 8, 2)).toBe(2)
    expect(challengeStars(5, 10, 1)).toBe(1)
  })
})
