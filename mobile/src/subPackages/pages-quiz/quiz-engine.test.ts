import { beforeEach, describe, it, expect } from 'vitest'
import {
  advanceSession,
  canPlayNextLevel,
  buildLastResult,
  calculateStars,
  createLevelQuestions,
  createMissionQuestions,
  createQuizSession,
  filterPackQuestions,
  getCategoryProgressSummary,
  getLevelCount,
  getRecommendedLevel,
  isLevelUnlocked,
  levelTierLabel,
  sortQuestionsByDifficulty,
  recordLevelResult,
  recordWrongAnswer,
  resolveWrongQuestions,
  scoreAnswer,
  submitSessionAnswer,
} from './quiz-engine'
import {
  loadLastQuizResult,
  loadMissionQuizProgress,
  loadQuizProgress,
  loadQuizWrongQuestions,
  recordQuizResult,
} from './quiz-storage'
import knowledgeData from './data/knowledge'
import { CATEGORY_DATA } from './data'
import { normalizeAnswer } from '@/utils/quiz-utils'
import type { QuizMissionContext, QuizProgress, QuizQuestion, QuizWrongQuestion } from '@/utils/quiz-types'

function makeQuestion(id: string, answer = '你好'): QuizQuestion {
  return {
    id: `idiom:${id}`,
    category: 'idiom',
    type: 'choice',
    prompt: `「${id}」的意思是？`,
    options: [answer, 'A2', 'A3', 'A4'],
    answer: 0,
    source: 'test',
  }
}

describe('知识闯关引擎（小程序）', () => {
  it('同种子同关卡抽题结果稳定且数量正确', () => {
    const pool = Array.from({ length: 30 }, (_, i) => makeQuestion(String(i)))
    const a = createLevelQuestions(pool, 1, 'seed')
    const b = createLevelQuestions(pool, 1, 'seed')
    const c = createLevelQuestions(pool, 2, 'seed')
    expect(a).toHaveLength(10)
    expect(a.map((q) => q.id)).toEqual(b.map((q) => q.id))
    expect(new Set(a.map((q) => q.id)).size).toBe(10)
    expect(a.map((q) => q.id)).not.toEqual(c.map((q) => q.id))
  })

  it('全半角与空白归一化正确', () => {
    expect(normalizeAnswer('  Ｈｅｌｌｏ　 Ｗｏｒｌｄ ')).toBe('hello world')
  })

  it('choice/judge/fill 判分正确', () => {
    const choice = makeQuestion('1', '你好')
    expect(scoreAnswer(choice, 0)).toBe(true)
    expect(scoreAnswer(choice, 1)).toBe(false)
    expect(scoreAnswer(choice, '你好')).toBe(false)

    const judge: QuizQuestion = { ...choice, type: 'judge', answer: true, options: undefined }
    expect(scoreAnswer(judge, true)).toBe(true)
    expect(scoreAnswer(judge, false)).toBe(false)

    const fill: QuizQuestion = { ...choice, type: 'fill', answer: '你好', options: undefined }
    expect(scoreAnswer(fill, ' 你好 ')).toBe(true)
  })

  it('星级与连击得分按规则计算', () => {
    expect(calculateStars(0, 10)).toBe(0)
    expect(calculateStars(5, 10)).toBe(1)
    expect(calculateStars(7, 10)).toBe(2)
    expect(calculateStars(9, 10)).toBe(3)
    expect(calculateStars(0, 3)).toBe(0)
    expect(calculateStars(1, 3)).toBe(1)
    expect(calculateStars(2, 3)).toBe(2)
    expect(calculateStars(3, 3)).toBe(3)

    const pool = Array.from({ length: 3 }, (_, i) => makeQuestion(String(i)))
    let session = createQuizSession(pool)
    expect(session.combo).toBe(0)
    let r = submitSessionAnswer(session, 0)
    expect(r.correct).toBe(true)
    expect(r.gainedPoints).toBe(110)
    session = advanceSession(r.state)
    r = submitSessionAnswer(session, 1)
    expect(r.correct).toBe(false)
    expect(r.state.combo).toBe(0)
    session = advanceSession(r.state)
    r = submitSessionAnswer(session, 0)
    session = advanceSession(r.state)
    expect(session.finished).toBe(true)
    const result = buildLastResult(session, 'idiom', 1, 'level', 123)
    expect(result.correctCount).toBe(2)
    expect(result.wrongCount).toBe(1)
    expect(result.stars).toBe(2)
  })

  it('重复提交同一题不重复计分', () => {
    const session = createQuizSession([makeQuestion('1')])
    const first = submitSessionAnswer(session, 0)
    const second = submitSessionAnswer(first.state, 0)
    expect(second.gainedPoints).toBe(0)
    expect(second.state.points).toBe(110)
  })

  it('进度只刷新最高星级与最佳分数，错题上限裁剪', () => {
    let progress: QuizProgress = {}
    progress = recordLevelResult(progress, {
      categoryId: 'idiom', level: 1, mode: 'level', total: 10,
      correctCount: 9, wrongCount: 1, bestCombo: 9, points: 1300, stars: 3, finishedAt: 100,
    })
    progress = recordLevelResult(progress, {
      categoryId: 'idiom', level: 1, mode: 'level', total: 10,
      correctCount: 6, wrongCount: 4, bestCombo: 4, points: 600, stars: 1, finishedAt: 200,
    })
    expect(progress['idiom:1'].stars).toBe(3)
    expect(progress['idiom:1'].bestScore).toBe(1300)
    expect(progress['idiom:1'].plays).toBe(2)

    let wrongs: QuizWrongQuestion[] = []
    for (let i = 0; i < 205; i++) {
      wrongs = recordWrongAnswer(wrongs, makeQuestion(`w${i}`), i + 1)
    }
    expect(wrongs).toHaveLength(200)
    expect(wrongs[0].questionId).toBe('idiom:w204')
    wrongs = recordWrongAnswer(wrongs, makeQuestion('w204'), 999)
    expect(wrongs.find((x) => x.questionId === 'idiom:w204')?.wrongCount).toBe(2)
    const resolved = resolveWrongQuestions(wrongs, (id) => makeQuestion(id.split(':')[1] || ''))
    expect(resolved).toHaveLength(200)
  })
})

describe('定向任务闯关', () => {
  const mission: QuizMissionContext = {
    origin: 'lab',
    missionId: 'circuit-basic',
    packId: 'physics-electricity',
    itemIds: ['physics-electricity-1', 'physics-electricity-7', 'physics-electricity-12'],
  }

  beforeEach(() => {
    const store: Record<string, any> = {}
    ;(globalThis as any).uni = {
      getStorageSync: (k: string) => store[k] ?? '',
      setStorageSync: (k: string, v: any) => { store[k] = v },
    }
  })

  it('只选 physics-electricity 前缀的 3 道题，不混入其他知识包', () => {
    const pool = filterPackQuestions(knowledgeData.questions, 'physics-electricity')
    expect(pool.length).toBeGreaterThanOrEqual(3)
    expect(pool.every(q => q.id.startsWith('knowledge:physics-electricity-'))).toBe(true)

    const picked = createMissionQuestions(knowledgeData.questions, 'physics-electricity', 3)
    expect(picked).toHaveLength(3)
    expect(new Set(picked.map(q => q.id)).size).toBe(3)
    expect(picked.every(q => q.id.startsWith('knowledge:physics-electricity-'))).toBe(true)
  })

  it('题目不足时不返回其他包的题凑数', () => {
    const onlyOne = knowledgeData.questions.filter(q => q.id === 'knowledge:physics-electricity-1')
    expect(createMissionQuestions(onlyOne, 'physics-electricity', 3)).toHaveLength(1)
    expect(createMissionQuestions(knowledgeData.questions, 'missing-pack', 3)).toEqual([])
  })

  it('任务结算保留来源上下文，进度与普通关卡分开且错题仍入错题本', () => {
    const questions = createMissionQuestions(knowledgeData.questions, 'physics-electricity', 3)
    let session = createQuizSession(questions)
    session = submitSessionAnswer(session, questions[0].answer).state
    session = advanceSession(session)
    session = submitSessionAnswer(session, -1).state
    session = advanceSession(session)
    session = submitSessionAnswer(session, questions[2].answer).state
    session = advanceSession(session)

    const result = buildLastResult(session, 'knowledge', 1, 'level', 5000, mission)
    expect(result.origin).toBe('lab')
    expect(result.missionId).toBe('circuit-basic')
    expect(result.itemIds).toEqual(mission.itemIds)
    expect(result.stars).toBe(2)

    recordQuizResult(result, [{ id: questions[1].id, category: 'knowledge' }])
    expect(loadQuizProgress()).toEqual({})
    expect(loadMissionQuizProgress()['circuit-basic']).toMatchObject({ plays: 1, bestCorrect: 2, stars: 2 })
    expect(loadQuizWrongQuestions().map(w => w.questionId)).toEqual([questions[1].id])
    expect(loadLastQuizResult()?.missionId).toBe('circuit-basic')

    recordQuizResult({ ...result, correctCount: 3, stars: 3, points: 360, finishedAt: 6000 }, [])
    expect(loadQuizProgress()).toEqual({})
    expect(loadMissionQuizProgress()['circuit-basic']).toMatchObject({ plays: 2, bestCorrect: 3, stars: 3 })
  })
})

describe('知识闯关多关卡递进（小程序）', () => {
  it('五个分类切关不重不漏覆盖全部题库，关卡顺序严格按难度段递增', () => {
    const cats = ['idiom', 'word', 'knowledge', 'poetry', 'sentence'] as const
    for (const cat of cats) {
      const pool = CATEGORY_DATA[cat].questions
      const total = getLevelCount(pool)
      expect(total).toBeGreaterThan(1)
      const sortedIds = sortQuestionsByDifficulty(pool).map(q => q.id)
      const seen = new Set<string>()
      for (let lv = 1; lv <= total; lv++) {
        const qs = createLevelQuestions(pool, lv, `category:${cat}`)
        for (const q of qs) {
          expect(seen.has(q.id)).toBe(false)
          seen.add(q.id)
        }
        if (lv < total) {
          const next = createLevelQuestions(pool, lv + 1, `category:${cat}`)
          expect(Math.max(...qs.map(q => sortedIds.indexOf(q.id)))).toBeLessThan(
            Math.min(...next.map(q => sortedIds.indexOf(q.id))),
          )
        }
      }
      expect(seen.size).toBe(pool.length)
    }
  })

  it('普通关卡按切分抽题，错题回炉模式保留全池随机', () => {
    const pool = CATEGORY_DATA.word.questions
    const lv1 = createLevelQuestions(pool, 1, 'category:word')
    const wrongLike = createLevelQuestions(pool, 1, 'daily:2026-12-25', 10, { banded: false })
    const topIds = new Set(sortQuestionsByDifficulty(pool).slice(0, 10).map(q => q.id))
    expect(lv1.every(q => topIds.has(q.id))).toBe(true)
    expect(wrongLike.some(q => !topIds.has(q.id))).toBe(true)
  })

  it('关卡解锁与推荐进度在小程序存储读写后生效', () => {
    let p: QuizProgress = {}
    expect(isLevelUnlocked(p, 'idiom', 2)).toBe(false)
    const makeResult = (level: number, correct: number, stars: number) => ({
      categoryId: 'idiom' as const, level, mode: 'level' as const, total: 10,
      correctCount: correct, wrongCount: 10 - correct, bestCombo: 3, points: correct * 110, stars, finishedAt: level,
    })
    p = recordLevelResult(p, makeResult(1, 7, 2))
    expect(isLevelUnlocked(p, 'idiom', 2)).toBe(true)
    expect(canPlayNextLevel(p, 'idiom', 1, 30)).toBe(true)
    expect(getRecommendedLevel(p, 'idiom', 30)).toBe(2)
    expect(getCategoryProgressSummary(p, 'idiom', 30).clearedLevels).toBe(1)
    expect(levelTierLabel(30, 30)).toBe('挑战')
  })

  it('非 level 模式（今日挑战/错题回炉）不写入普通关卡星级与解锁', () => {
    const base = { level: 1, total: 10, correctCount: 9, wrongCount: 1, bestCombo: 5, points: 900, stars: 3, finishedAt: 1 }
    const startP: QuizProgress = {}
    const afterWrong = recordLevelResult(startP, { ...base, categoryId: 'idiom', mode: 'wrong' })
    expect(afterWrong).toEqual({})
    const afterDaily = recordLevelResult(afterWrong, { ...base, categoryId: 'knowledge', level: 2, mode: 'daily' })
    expect(afterDaily).toEqual({})
    expect(isLevelUnlocked(afterDaily, 'knowledge', 3)).toBe(false)
    const afterLevel = recordLevelResult(afterDaily, { ...base, categoryId: 'idiom', level: 1, mode: 'level' })
    expect(afterLevel['idiom:1']?.stars).toBe(3)
  })
})
