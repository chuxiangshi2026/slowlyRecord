import type {
  QuizAnswer,
  QuizCategoryId,
  QuizLastResult,
  QuizProgress,
  QuizProgressItem,
  QuizQuestion,
  QuizWrongQuestion,
} from '@/utils/quiz-types'

export const LEVEL_SIZE = 10
export const WRONG_BOOK_LIMIT = 200
export const QUIZ_RULE_VERSION = 1

export function normalizeAnswer(value: string): string {
  return value
    .toLowerCase()
    .split('')
    .map(c => {
      const code = c.charCodeAt(0)
      if (code >= 0xFF10 && code <= 0xFF19) return String.fromCharCode(code - 0xFEE0)
      if (code >= 0xFF21 && code <= 0xFF3A) return String.fromCharCode(code - 0xFEE0)
      if (code >= 0xFF41 && code <= 0xFF5A) return String.fromCharCode(code - 0xFEE0)
      return c
    })
    .join('')
    .replace(/\s+/g, ' ')
    .trim()
}

function xmur3(str: string): () => number {
  let h = 1779033703 ^ str.length
  for (let i = 0; i < str.length; i++) {
    h = Math.imul(h ^ str.charCodeAt(i), 3432918353)
    h = (h << 13) | (h >>> 19)
  }
  return () => {
    h = Math.imul(h ^ (h >>> 16), 2246822507)
    h = Math.imul(h ^ (h >>> 13), 3266489909)
    return (h ^= h >>> 16) >>> 0
  }
}

export function createSeededRng(seed: string): () => number {
  const seedFn = xmur3(seed)
  let a = seedFn()
  return () => {
    a |= 0
    a = (a + 0x6D2B79F5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

export function createLevelQuestions(
  questions: readonly QuizQuestion[],
  level: number,
  seed: string,
  size = LEVEL_SIZE,
): QuizQuestion[] {
  const rand = createSeededRng(`${QUIZ_RULE_VERSION}:${seed}:level-${level}`)
  const pool = [...questions]
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1))
    ;[pool[i], pool[j]] = [pool[j], pool[i]]
  }
  return pool.slice(0, Math.max(1, size))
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
  if (total <= 0) return 0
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
  }
}

export function progressKey(categoryId: QuizCategoryId, level: number): string {
  return `${categoryId}:${level}`
}

export function recordLevelResult(
  progress: QuizProgress,
  result: QuizLastResult,
): QuizProgress {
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
