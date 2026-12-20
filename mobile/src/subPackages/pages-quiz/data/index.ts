import type { QuizCategoryId, QuizCategoryData, QuizQuestion } from '@/utils/quiz-types'
import idiom from './idiom'
import word from './word'
import knowledge from './knowledge'
import poetry from './poetry'
import sentence from './sentence'

export const CATEGORY_DATA: Record<QuizCategoryId, QuizCategoryData> = {
  idiom,
  word,
  knowledge,
  poetry,
  sentence,
}

export function getCategoryData(category: QuizCategoryId): QuizCategoryData {
  return CATEGORY_DATA[category]
}

export function getQuestionById(questionId: string): QuizQuestion | undefined {
  const category = questionId.split(':')[0] as QuizCategoryId
  return CATEGORY_DATA[category]?.questions.find((q) => q.id === questionId)
}
