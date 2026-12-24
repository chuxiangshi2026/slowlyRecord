import { normalizeAnswer } from '@/utils/quiz-utils'
import { createSeededRng } from '@/utils/quiz-utils'
import type {
  QuizAnswer,
  QuizCategoryId,
  QuizLastResult,
  QuizMissionContext,
  QuizProgress,
  QuizProgressItem,
  QuizQuestion,
  QuizWrongQuestion,
} from '@/utils/quiz-types'

export const LEVEL_SIZE = 10
export const MAX_LEVEL_COUNT = 50
export const UNLOCK_MIN_STARS = 1
export const WRONG_BOOK_LIMIT = 200
export const QUIZ_RULE_VERSION = 2

function questionCorrectText(q: QuizQuestion): string {
  if (q.type === 'choice' && typeof q.answer === 'number') return String(q.options?.[q.answer] ?? '')
  return String(q.answer ?? '')
}

/** 单题难度分（0-100，越大越难）：题型 + 题干/选项长度 + 分类特征 - 答案熟悉度 */
export function questionDifficultyScore(q: QuizQuestion, familiarity = 0): number {
  const typeScore = q.type === 'judge' ? 8 : q.type === 'choice' ? 36 : 78
  const promptLen = Math.min(120, (q.prompt || '').length)
  const opts = Array.isArray(q.options) ? q.options : []
  const avgOptLen = opts.length ? opts.reduce((s, o) => s + String(o).length, 0) / opts.length : 0
  let categoryExtra = 0
  if (q.category === 'word') {
    const w = q.prompt.match(/[“"]([^”"]+)[”"]/)?.[1] ?? ''
    categoryExtra = Math.min(30, w.length * 2.4)
  } else if (q.category === 'sentence') {
    const en = q.prompt.match(/[“"]([^”"]+)[”"]/)?.[1] ?? ''
    categoryExtra = Math.min(30, en.split(/\s+/).filter(Boolean).length * 3)
  } else if (q.category === 'knowledge') {
    categoryExtra = Math.min(20, avgOptLen * 0.5)
  } else if (q.category === 'idiom') {
    categoryExtra = Math.min(15, avgOptLen * 0.25)
  }
  const score = typeScore + promptLen * 0.12 + avgOptLen * 0.15 + categoryExtra - Math.log2(1 + familiarity) * 12
  return Math.max(0, Math.min(100, score))
}

/** 按难度分升序排序（同分按 id 字典序稳定排序），同池内复用答案熟悉度统计 */
export function sortQuestionsByDifficulty(questions: readonly QuizQuestion[]): QuizQuestion[] {
  const freq = new Map<string, number>()
  for (const q of questions) {
    const key = questionCorrectText(q)
    freq.set(key, (freq.get(key) || 0) + 1)
  }
  return questions
    .map(q => ({ q, s: questionDifficultyScore(q, freq.get(questionCorrectText(q)) || 0) }))
    .sort((a, b) => a.s - b.s || (a.q.id < b.q.id ? -1 : a.q.id > b.q.id ? 1 : 0))
    .map(x => x.q)
}

export function getLevelCount(questions: readonly QuizQuestion[], size = LEVEL_SIZE): number {
  if (!questions.length) return 0
  return Math.max(1, Math.min(MAX_LEVEL_COUNT, Math.ceil(questions.length / size)))
}

export function levelTierLabel(level: number, totalLevels: number): string {
  if (totalLevels <= 1) return '入门'
  const r = (level - 1) / Math.max(1, totalLevels - 1)
  if (r < 0.2) return '入门'
  if (r < 0.4) return '基础'
  if (r < 0.6) return '进阶'
  if (r < 0.8) return '熟练'
  return '挑战'
}

export function isLevelUnlocked(progress: QuizProgress, categoryId: QuizCategoryId, level: number): boolean {
  if (level <= 1) return true
  return (progress[progressKey(categoryId, level - 1)]?.stars ?? 0) >= UNLOCK_MIN_STARS
}

export function canPlayNextLevel(
  progress: QuizProgress,
  categoryId: QuizCategoryId,
  currentLevel: number,
  totalLevels: number,
): boolean {
  if (currentLevel < 1 || currentLevel >= totalLevels) return false
  return (progress[progressKey(categoryId, currentLevel)]?.stars ?? 0) >= UNLOCK_MIN_STARS
}

/** 继续闯关推荐关卡：优先第一个未通关关卡，其次未刷满星关卡，全满星回最后一关 */
export function getRecommendedLevel(
  progress: QuizProgress,
  categoryId: QuizCategoryId,
  totalLevels: number,
): number {
  const max = Math.max(1, totalLevels)
  for (let lv = 1; lv <= max; lv++) {
    if (!isLevelUnlocked(progress, categoryId, lv)) return Math.max(1, lv - 1)
    const stars = progress[progressKey(categoryId, lv)]?.stars ?? 0
    if (stars < UNLOCK_MIN_STARS) return lv
  }
  for (let lv = 1; lv <= max; lv++) {
    if ((progress[progressKey(categoryId, lv)]?.stars ?? 0) < 3) return lv
  }
  return max
}

export function getCategoryProgressSummary(
  progress: QuizProgress,
  categoryId: QuizCategoryId,
  totalLevels: number,
): { totalLevels: number; clearedLevels: number; earnedStars: number; maxStars: number } {
  let clearedLevels = 0
  let earnedStars = 0
  for (let lv = 1; lv <= totalLevels; lv++) {
    const s = progress[progressKey(categoryId, lv)]?.stars ?? 0
    earnedStars += Math.min(3, Math.max(0, s))
    if (s >= UNLOCK_MIN_STARS) clearedLevels++
  }
  return { totalLevels, clearedLevels, earnedStars, maxStars: totalLevels * 3 }
}

export function shuffleInPlace<T>(pool: T[], rand: () => number): T[] {
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1))
    ;[pool[i], pool[j]] = [pool[j], pool[i]]
  }
  return pool
}

export function createLevelQuestions(
  questions: readonly QuizQuestion[],
  level: number,
  seed: string,
  size = LEVEL_SIZE,
  options?: { banded?: boolean },
): QuizQuestion[] {
  const rand = createSeededRng(`${QUIZ_RULE_VERSION}:${seed}:level-${level}`)
  const banded = options?.banded !== false
  if (!banded || questions.length <= size) {
    const pool = shuffleInPlace([...questions], rand)
    return pool.slice(0, Math.max(1, size))
  }
  // 关卡模式：全池按难度升序后均匀切分为 totalLevels 段（不重不漏、难度递进），关内再用种子打乱
  const totalLevels = getLevelCount(questions, size)
  const safeLevel = Math.min(Math.max(1, Math.floor(level) || 1), totalLevels)
  const sorted = sortQuestionsByDifficulty(questions)
  const start = Math.floor(((safeLevel - 1) * sorted.length) / totalLevels)
  const end = Math.floor((safeLevel * sorted.length) / totalLevels)
  return shuffleInPlace(sorted.slice(start, end), rand)
}

export function filterPackQuestions(questions: readonly QuizQuestion[], packId: string): QuizQuestion[] {
  if (!packId) return []
  const prefix = `knowledge:${packId}-`
  return questions.filter(q => q.category === 'knowledge' && q.id.startsWith(prefix))
}

export function createMissionQuestions(
  questions: readonly QuizQuestion[],
  packId: string,
  size = 3,
  seed = `mission:${packId}`,
): QuizQuestion[] {
  return createLevelQuestions(filterPackQuestions(questions, packId), 1, seed, size, { banded: false })
}

export function scoreAnswer(question: QuizQuestion, selected: QuizAnswer): boolean {
  if (question.type === 'choice') {
    return typeof selected === 'number' && selected === question.answer
  }
  if (question.type === 'judge') {
    return typeof selected === 'boolean' && selected === question.answer
  }
  return normalizeAnswer(String(selected)) === normalizeAnswer(String(question.answer))
}

export function calculateStars(correctCount: number, total: number): number {
  if (total <= 0 || correctCount <= 0) return 0
  if (total <= 3) return Math.min(3, correctCount)
  if (correctCount >= Math.min(9, total)) return 3
  if (correctCount >= Math.min(7, total)) return 2
  if (correctCount >= Math.min(5, total)) return 1
  return 0
}

export interface QuizSessionState {
  questions: QuizQuestion[]
  index: number
  correctCount: number
  wrongCount: number
  combo: number
  bestCombo: number
  points: number
  answers: Record<string, { selected: QuizAnswer; correct: boolean }>
  finished: boolean
}

export function createQuizSession(questions: readonly QuizQuestion[]): QuizSessionState {
  return {
    questions: [...questions],
    index: 0,
    correctCount: 0,
    wrongCount: 0,
    combo: 0,
    bestCombo: 0,
    points: 0,
    answers: {},
    finished: false,
  }
}

export function getCurrentQuestion(state: QuizSessionState): QuizQuestion | undefined {
  return state.questions[state.index]
}

export function submitSessionAnswer(
  state: QuizSessionState,
  selected: QuizAnswer,
): { state: QuizSessionState; correct: boolean; gainedPoints: number } {
  const question = getCurrentQuestion(state)
  if (!question || state.finished || state.answers[question.id]) {
    return { state, correct: false, gainedPoints: 0 }
  }
  const correct = scoreAnswer(question, selected)
  const combo = correct ? state.combo + 1 : 0
  const gainedPoints = correct ? 100 + Math.min(10, combo) * 10 : 0
  return {
    correct,
    gainedPoints,
    state: {
      ...state,
      correctCount: state.correctCount + (correct ? 1 : 0),
      wrongCount: state.wrongCount + (correct ? 0 : 1),
      combo,
      bestCombo: Math.max(state.bestCombo, combo),
      points: state.points + gainedPoints,
      answers: { ...state.answers, [question.id]: { selected, correct } },
    },
  }
}

export function advanceSession(state: QuizSessionState): QuizSessionState {
  if (state.finished) return state
  if (state.index + 1 >= state.questions.length) {
    return { ...state, finished: true }
  }
  return { ...state, index: state.index + 1 }
}

export function buildLastResult(
  state: QuizSessionState,
  categoryId: QuizCategoryId,
  level: number,
  mode: QuizLastResult['mode'],
  finishedAt = Date.now(),
  mission?: QuizMissionContext,
): QuizLastResult {
  return {
    categoryId,
    level,
    mode,
    total: state.questions.length,
    correctCount: state.correctCount,
    wrongCount: state.wrongCount,
    bestCombo: state.bestCombo,
    points: state.points,
    stars: calculateStars(state.correctCount, state.questions.length),
    finishedAt,
    ...(mission ? {
      origin: mission.origin,
      missionId: mission.missionId,
      packId: mission.packId,
      itemIds: [...mission.itemIds],
    } : {}),
  }
}

export function progressKey(categoryId: QuizCategoryId, level: number): string {
  return `${categoryId}:${level}`
}

export function recordLevelResult(
  progress: QuizProgress,
  result: QuizLastResult,
): QuizProgress {
  // 仅普通关卡写入关卡星级/解锁进度；今日挑战与错题回炉只入结算与错题本，避免误通关/解锁普通关卡
  if (result.mode !== 'level') return progress
  const key = progressKey(result.categoryId, result.level)
  const prev: QuizProgressItem = progress[key] ?? {
    level: result.level,
    stars: 0,
    bestScore: 0,
    bestCorrect: 0,
    bestCombo: 0,
    plays: 0,
    lastPlayedAt: 0,
  }
  return {
    ...progress,
    [key]: {
      level: result.level,
      stars: Math.max(prev.stars, result.stars),
      bestScore: Math.max(prev.bestScore, result.points),
      bestCorrect: Math.max(prev.bestCorrect, result.correctCount),
      bestCombo: Math.max(prev.bestCombo, result.bestCombo),
      plays: prev.plays + 1,
      lastPlayedAt: result.finishedAt,
    },
  }
}

export function recordMissionResult(
  progress: QuizProgress,
  result: QuizLastResult,
): QuizProgress {
  const key = result.missionId
  if (!key) return progress
  const prev: QuizProgressItem = progress[key] ?? {
    level: 1,
    stars: 0,
    bestScore: 0,
    bestCorrect: 0,
    bestCombo: 0,
    plays: 0,
    lastPlayedAt: 0,
  }
  return {
    ...progress,
    [key]: {
      level: 1,
      stars: Math.max(prev.stars, result.stars),
      bestScore: Math.max(prev.bestScore, result.points),
      bestCorrect: Math.max(prev.bestCorrect, result.correctCount),
      bestCombo: Math.max(prev.bestCombo, result.bestCombo),
      plays: prev.plays + 1,
      lastPlayedAt: result.finishedAt,
    },
  }
}

export function recordWrongAnswer(
  list: readonly QuizWrongQuestion[],
  question: QuizQuestion,
  wrongAt = Date.now(),
): QuizWrongQuestion[] {
  const existing = list.find((x) => x.questionId === question.id)
  if (existing) {
    return list.map((x) => x.questionId === question.id
      ? { ...x, wrongAt, wrongCount: x.wrongCount + 1 }
      : x)
  }
  const next = [
    { questionId: question.id, category: question.category, wrongAt, wrongCount: 1 },
    ...list,
  ]
  return next
    .sort((a, b) => b.wrongAt - a.wrongAt)
    .slice(0, WRONG_BOOK_LIMIT)
}

export function removeWrongAnswer(
  list: readonly QuizWrongQuestion[],
  questionId: string,
): QuizWrongQuestion[] {
  return list.filter((x) => x.questionId !== questionId)
}

export function resolveWrongQuestions(
  wrongList: readonly QuizWrongQuestion[],
  lookup: (id: string) => QuizQuestion | undefined,
): QuizQuestion[] {
  return wrongList
    .map((x) => lookup(x.questionId))
    .filter((q): q is QuizQuestion => Boolean(q))
}
