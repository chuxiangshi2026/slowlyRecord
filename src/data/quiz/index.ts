import type { QuizCategoryId, QuizCategoryData } from '@/utils/quiz-types'

export const quizDataLoaders: Record<QuizCategoryId, () => Promise<{ default: QuizCategoryData }>> = {
  idiom: () => import('./idiom.json') as Promise<{ default: QuizCategoryData }>,
  word: () => import('./word.json') as Promise<{ default: QuizCategoryData }>,
  knowledge: () => import('./knowledge.json') as Promise<{ default: QuizCategoryData }>,
  poetry: () => import('./poetry.json') as Promise<{ default: QuizCategoryData }>,
  sentence: () => import('./sentence.json') as Promise<{ default: QuizCategoryData }>,
}
