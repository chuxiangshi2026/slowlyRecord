import type {
  QuizCategoryId,
  QuizLastResult,
  QuizProgress,
  QuizWrongQuestion,
} from '@/utils/quiz-types'
import { recordLevelResult, recordMissionResult, recordWrongAnswer } from './quiz-engine'

const PROGRESS_KEY = 'slowlyrecord_quiz_progress_v1'
const MISSION_PROGRESS_KEY = 'slowlyrecord_quiz_mission_progress_v1'
const WRONG_KEY = 'slowlyrecord_quiz_wrong_v1'
const LAST_RESULT_KEY = 'slowlyrecord_quiz_last_result_v1'

function readJson<T>(key: string, fallback: T): T {
  try {
    const raw = uni.getStorageSync(key)
    if (!raw) return fallback
    const value = typeof raw === 'string' ? JSON.parse(raw) : raw
    return value ?? fallback
  } catch {
    return fallback
  }
}

function writeJson(key: string, value: unknown): boolean {
  try {
    uni.setStorageSync(key, JSON.stringify(value))
    return true
  } catch (e) {
    console.warn('保存知识闯关数据失败:', e)
    return false
  }
}

export function loadQuizProgress(): QuizProgress {
  const raw = readJson<QuizProgress>(PROGRESS_KEY, {})
  return raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {}
}

export function loadQuizWrongQuestions(): QuizWrongQuestion[] {
  const raw = readJson<QuizWrongQuestion[]>(WRONG_KEY, [])
  return Array.isArray(raw) ? raw : []
}

export function loadMissionQuizProgress(): QuizProgress {
  const raw = readJson<QuizProgress>(MISSION_PROGRESS_KEY, {})
  return raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {}
}

export function loadLastQuizResult(): QuizLastResult | null {
  return readJson<QuizLastResult | null>(LAST_RESULT_KEY, null)
}

export function recordQuizResult(
  result: QuizLastResult,
  wrongQuestionIds: Array<{ id: string; category: QuizCategoryId }>,
): { ok: boolean } {
  const isMission = result.origin === 'lab' && Boolean(result.missionId)
  let wrongs = loadQuizWrongQuestions()
  const finishedAt = result.finishedAt
  for (const item of wrongQuestionIds) {
    wrongs = recordWrongAnswer(
      wrongs,
      { id: item.id, category: item.category, type: 'choice', prompt: '', answer: 0 },
      finishedAt,
    )
  }
  const progressOk = isMission
    ? writeJson(MISSION_PROGRESS_KEY, recordMissionResult(loadMissionQuizProgress(), result))
    : writeJson(PROGRESS_KEY, recordLevelResult(loadQuizProgress(), result))
  const wrongsOk = writeJson(WRONG_KEY, wrongs)
  writeJson(LAST_RESULT_KEY, result)
  return { ok: progressOk && wrongsOk }
}
