import { describe, it, expect } from 'vitest'
import fs from 'node:fs'
import path from 'node:path'
import {
  LEVEL_SIZE,
  advanceSession,
  canPlayNextLevel,
  buildLastResult,
  calculateStars,
  createLevelQuestions,
  createQuizSession,
  getCategoryProgressSummary,
  getLevelCount,
  getRecommendedLevel,
  isLevelUnlocked,
  levelTierLabel,
  recordLevelResult,
  scoreAnswer,
  sortQuestionsByDifficulty,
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

describe('知识闯关多关卡递进（桌面/Web）', () => {
  it('真实题库切关：不重不漏覆盖全池，第 N 关与第 N+1 关顺序无交叉且难度单调不减', () => {
    const cats = ['idiom', 'word', 'knowledge', 'poetry', 'sentence'] as const
    for (const cat of cats) {
      const data = JSON.parse(fs.readFileSync(path.resolve(__dirname, `../data/quiz/${cat}.json`), 'utf8'))
      const pool = data.questions as QuizQuestion[]
      const totalLevels = getLevelCount(pool)
      expect(totalLevels).toBeGreaterThan(1)
      const seen = new Set<string>()
      const sortedIds = sortQuestionsByDifficulty(pool).map(q => q.id)
      let lastMaxIdx = -1
      for (let lv = 1; lv <= totalLevels; lv++) {
        const qs = createLevelQuestions(pool, lv, `category:${cat}`)
        expect(qs.length).toBeGreaterThan(0)
        for (const q of qs) {
          expect(seen.has(q.id), `${cat} 第 ${lv} 关重复题 ${q.id}`).toBe(false)
          seen.add(q.id)
          lastMaxIdx = Math.max(lastMaxIdx, sortedIds.indexOf(q.id))
        }
        // 本关所有题在难度排序中的最大下标必须早于下一关的最小下标（由切分保证，再验证）
        const nextQs = lv < totalLevels ? createLevelQuestions(pool, lv + 1, `category:${cat}`) : []
        if (nextQs.length) {
          const maxCur = Math.max(...qs.map(q => sortedIds.indexOf(q.id)))
          const minNext = Math.min(...nextQs.map(q => sortedIds.indexOf(q.id)))
          expect(maxCur).toBeLessThan(minNext)
        }
      }
      expect(seen.size).toBe(pool.length)
      expect(createLevelQuestions(pool, 1, `category:${cat}`).map(q => q.id))
        .toEqual(createLevelQuestions(pool, 1, `category:${cat}`).map(q => q.id))
    }
  })

  it('非关卡模式（每日挑战/错题/任务）不按难度段截断', () => {
    const pool = Array.from({ length: 100 }, (_, i) => ({
      id: `word:${i}`, category: 'word' as const, type: 'choice' as const,
      prompt: `“${'a'.repeat(i + 2)}” 的意思是？`, options: ['甲', '乙', '丙', '丁'], answer: 0,
    }))
    const banded = createLevelQuestions(pool, 1, 'seed')
    const fullPool = createLevelQuestions(pool, 1, 'seed', LEVEL_SIZE, { banded: false })
    const sorted = sortQuestionsByDifficulty(pool)
    expect(banded.every(q => sorted.slice(0, 10).some(s => s.id === q.id))).toBe(true)
    expect(fullPool.some(q => !sorted.slice(0, 10).some(s => s.id === q.id))).toBe(true)
  })

  it('解锁链路、继续闯关推荐关卡与进度汇总正确', () => {
    const total = 5
    expect(isLevelUnlocked({}, 'word', 1)).toBe(true)
    expect(isLevelUnlocked({}, 'word', 2)).toBe(false)
    expect(getRecommendedLevel({}, 'word', total)).toBe(1)

    let p = recordLevelResult({}, { categoryId: 'word', level: 1, mode: 'level', total: 10, correctCount: 3, wrongCount: 7, bestCombo: 2, points: 330, stars: 0, finishedAt: 1 })
    expect(isLevelUnlocked(p, 'word', 2)).toBe(false)
    expect(canPlayNextLevel(p, 'word', 1, total)).toBe(false)
    expect(getRecommendedLevel(p, 'word', total)).toBe(1)

    p = recordLevelResult(p, { categoryId: 'word', level: 1, mode: 'level', total: 10, correctCount: 7, wrongCount: 3, bestCombo: 5, points: 800, stars: 2, finishedAt: 2 })
    expect(isLevelUnlocked(p, 'word', 2)).toBe(true)
    expect(canPlayNextLevel(p, 'word', 1, total)).toBe(true)
    expect(getRecommendedLevel(p, 'word', total)).toBe(2)
    expect(canPlayNextLevel(p, 'word', total, total)).toBe(false)

    const summary = getCategoryProgressSummary(p, 'word', total)
    expect(summary).toEqual({ totalLevels: 5, clearedLevels: 1, earnedStars: 2, maxStars: 15 })
    expect(levelTierLabel(1, total)).toBe('入门')
    expect(levelTierLabel(total, total)).toBe('挑战')
  })

  it('今日挑战/错题回炉不写普通关卡进度（不污染星级与解锁）', () => {
    const base = { level: 2, total: 10, correctCount: 10, wrongCount: 0, bestCombo: 10, points: 2000, stars: 3, finishedAt: 1 }
    let p = recordLevelResult({}, { ...base, categoryId: 'knowledge', mode: 'daily' })
    expect(p).toEqual({})
    expect(isLevelUnlocked(p, 'knowledge', 3)).toBe(false)
    p = recordLevelResult(p, { ...base, categoryId: 'word', level: 1, mode: 'wrong' })
    expect(p).toEqual({})
    expect(getRecommendedLevel(p, 'word', 10)).toBe(1)
    p = recordLevelResult(p, { ...base, categoryId: 'word', level: 1, mode: 'level' })
    expect(p['word:1']?.stars).toBe(3)
    expect(isLevelUnlocked(p, 'word', 2)).toBe(true)
  })
})
