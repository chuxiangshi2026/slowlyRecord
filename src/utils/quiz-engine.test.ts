import { describe, it, expect } from 'vitest'
import {
  advanceSession,
  buildLastResult,
  calculateStars,
  createLevelQuestions,
  createQuizSession,
  scoreAnswer,
  submitSessionAnswer,
} from '@/utils/quiz-engine'
import type { QuizQuestion } from '@/utils/quiz-types'

describe('知识闯关引擎（桌面/Web）', () => {
  const choice: QuizQuestion = {
    id: 'word:cet4-refuse',
    category: 'word',
    type: 'choice',
    prompt: '“refuse” 的意思是？',
    options: ['v. 拒绝', 'n. 书桌', 'adj. 明亮的', 'v. 接受'],
    answer: 0,
    source: 'public/wordbanks/cet4.json',
  }

  it('抽题种子稳定，判分与星级正确', () => {
    const pool = Array.from({ length: 20 }, (_, i) => ({ ...choice, id: `word:w${i}` }))
    expect(createLevelQuestions(pool, 1, 's').map((q) => q.id)).toEqual(createLevelQuestions(pool, 1, 's').map((q) => q.id))
    expect(scoreAnswer(choice, 0)).toBe(true)
    expect(scoreAnswer(choice, 1)).toBe(false)
    expect(calculateStars(9, 10)).toBe(3)
    expect(calculateStars(7, 10)).toBe(2)
    expect(calculateStars(5, 10)).toBe(1)
  })

  it('连击得分与结算正确', () => {
    let session = createQuizSession([choice, { ...choice, id: 'word:cet4-refuse-2' }])
    const r1 = submitSessionAnswer(session, 0)
    expect(r1.gainedPoints).toBe(110)
    session = advanceSession(r1.state)
    const r2 = submitSessionAnswer(session, 0)
    expect(r2.gainedPoints).toBe(120)
    session = advanceSession(r2.state)
    const result = buildLastResult(session, 'word', 1, 'level', 1000)
    expect(result.points).toBe(230)
    expect(result.stars).toBe(3)
  })
})
