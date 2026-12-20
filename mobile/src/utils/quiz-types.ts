export type QuizCategoryId = 'idiom' | 'word' | 'knowledge' | 'poetry' | 'sentence'

export type QuizQuestionType = 'choice' | 'judge' | 'fill'

export type QuizAnswer = number | boolean | string

export interface QuizQuestion {
  id: string
  category: QuizCategoryId
  type: QuizQuestionType
  prompt: string
  options?: string[]
  answer: QuizAnswer
  hint?: string
  source?: string
}

export interface QuizCategoryData {
  version: number
  category: QuizCategoryId
  questions: QuizQuestion[]
}

export interface QuizProgressItem {
  level: number
  stars: number
  bestScore: number
  bestCorrect: number
  bestCombo: number
  plays: number
  lastPlayedAt: number
}

export type QuizProgress = Record<string, QuizProgressItem>

export interface QuizWrongQuestion {
  questionId: string
  category: QuizCategoryId
  wrongAt: number
  wrongCount: number
}

export interface QuizMissionContext {
  origin: 'lab'
  missionId: string
  packId: string
  itemIds: string[]
}

export interface QuizLastResult {
  categoryId: QuizCategoryId
  level: number
  mode: 'level' | 'daily' | 'wrong'
  total: number
  correctCount: number
  wrongCount: number
  bestCombo: number
  points: number
  stars: number
  finishedAt: number
  origin?: 'lab'
  missionId?: string
  packId?: string
  itemIds?: string[]
}
