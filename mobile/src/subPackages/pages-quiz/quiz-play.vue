<template>
  <view class="quiz-play" :class="themeClass">
    <AppBackground />
    <view v-if="!loaded" class="loading">
      <text>正在准备题目…</text>
    </view>
    <template v-else-if="currentQuestion">
      <view class="header">
        <text class="title">{{ headerTitle }}</text>
        <view class="stats">
          <text class="stat ok">✓ {{ session.correctCount }}</text>
          <text class="stat bad">✗ {{ session.wrongCount }}</text>
          <text v-if="session.combo >= 2" class="stat combo">🔥 {{ session.combo }} 连击</text>
        </view>
      </view>
      <view class="progress-track">
        <view class="progress-fill" :style="{ width: progressPercent + '%' }"></view>
      </view>

      <view class="play-body">
        <view class="question-card">
          <text class="q-progress">第 {{ session.index + 1 }} / {{ session.questions.length }} 题 · {{ session.points }} 分</text>
          <text class="q-text">{{ currentQuestion.prompt }}</text>
          <text v-if="answered && currentQuestion.hint" class="q-hint">{{ currentQuestion.hint }}</text>
        </view>

        <view v-if="currentQuestion.type === 'choice'" class="choice-grid">
          <view
            v-for="(opt, idx) in currentQuestion.options"
            :key="idx"
            class="choice-item"
            :class="choiceClass(idx)"
            @click="choose(idx)"
          >
            <text class="choice-letter">{{ ['A', 'B', 'C', 'D'][idx] }}</text>
            <text class="choice-text">{{ opt }}</text>
          </view>
        </view>

        <view v-else-if="currentQuestion.type === 'judge'" class="judge-grid">
          <view class="judge-item" :class="judgeClass(true)" @click="chooseJudge(true)">✓ 正确</view>
          <view class="judge-item" :class="judgeClass(false)" @click="chooseJudge(false)">✗ 错误</view>
        </view>

        <view v-else class="fill-area">
          <input v-model="fillInput" class="fill-input" placeholder="输入答案后点提交" :disabled="answered" @confirm="submitFill" />
          <button class="next-btn" :disabled="!fillInput.trim() || answered" @click="submitFill">提交</button>
        </view>

        <button v-if="answered" class="next-btn primary" @click="nextStep">
          {{ session.index + 1 >= session.questions.length ? '查看结算' : '下一题' }}
        </button>
      </view>
    </template>
    <view v-else class="loading">
      <text>{{ loadError || '没有可挑战的题目' }}</text>
      <button v-if="mission" class="next-btn primary" @click="goKnowledgePack">返回知识包</button>
      <button v-else class="next-btn primary" @click="goBack">返回</button>
    </view>
  </view>
</template>

<script setup lang="ts">
import { ref, computed } from 'vue'
import { onLoad } from '@dcloudio/uni-app'
import { CATEGORY_DATA, getQuestionById } from './data'
import { loadQuizWrongQuestions, recordQuizResult } from './quiz-storage'
import {
  LEVEL_SIZE,
  advanceSession,
  buildLastResult,
  createLevelQuestions,
  createMissionQuestions,
  createQuizSession,
  getCurrentQuestion,
  resolveWrongQuestions,
  submitSessionAnswer,
  type QuizSessionState,
} from './quiz-engine'
import { removeWrongAnswer } from './quiz-engine'
import { QUIZ_ENABLED } from '@/utils/feature-flags'
import { trackEvent } from '@/utils/stats'
import type { QuizCategoryId, QuizMissionContext, QuizQuestion } from '@/utils/quiz-types'

const loaded = ref(false)
const loadError = ref('')
const categoryId = ref<QuizCategoryId>('idiom')
const level = ref(1)
const mode = ref<'level' | 'daily' | 'wrong'>('level')
const mission = ref<QuizMissionContext | null>(null)
const dateSeed = ref('')
const session = ref<QuizSessionState>(createQuizSession([]))
const answered = ref(false)
const fillInput = ref('')
const wrongIds = ref<Array<{ id: string; category: QuizCategoryId }>>([])

const currentQuestion = computed(() => getCurrentQuestion(session.value))
const statLabel = computed(() => mission.value ? `lab:${mission.value.missionId}` : categoryId.value)
const headerTitle = computed(() => {
  if (mission.value) return `电学挑战 · ${session.value.questions.length} 题检验`
  if (mode.value === 'daily') return '今日挑战'
  if (mode.value === 'wrong') return '错题回炉'
  const names: Record<QuizCategoryId, string> = { idiom: '成语闯关', word: '单词闯关', knowledge: '知识库闯关', poetry: '诗词闯关', sentence: '句子闯关' }
  return `${names[categoryId.value]} · 第 ${level.value} 关`
})

const progressPercent = computed(() => {
  if (!session.value.questions.length) return 0
  return Math.round(((session.value.index + (answered.value ? 1 : 0)) / session.value.questions.length) * 100)
})

function choiceClass(idx: number): string {
  const q = currentQuestion.value
  if (!q || !answered.value) return ''
  if (idx === q.answer) return 'correct'
  const picked = session.value.answers[q.id]?.selected
  if (picked === idx) return 'wrong'
  return 'disabled'
}

function judgeClass(val: boolean): string {
  const q = currentQuestion.value
  if (!q || !answered.value) return ''
  if (val === q.answer) return 'correct'
  const picked = session.value.answers[q.id]?.selected
  if (picked === val) return 'wrong'
  return 'disabled'
}

function choose(idx: number) {
  if (answered.value) return
  submit(idx)
}

function chooseJudge(val: boolean) {
  if (answered.value) return
  submit(val)
}

function submitFill() {
  if (answered.value || !fillInput.value.trim()) return
  submit(fillInput.value.trim())
}

function submit(selected: number | boolean | string) {
  const q = currentQuestion.value
  if (!q) return
  const res = submitSessionAnswer(session.value, selected)
  session.value = res.state
  answered.value = true
  if (!res.correct) {
    wrongIds.value.push({ id: q.id, category: q.category })
  } else if (mode.value === 'wrong') {
    const list = loadQuizWrongQuestions()
    const updated = removeWrongAnswer(list, q.id)
    try { uni.setStorageSync('slowlyrecord_quiz_wrong_v1', JSON.stringify(updated)) } catch { /* ignore */ }
  }
}

function nextStep() {
  if (!answered.value) return
  const next = advanceSession(session.value)
  session.value = next
  if (next.finished) {
    const result = buildLastResult(next, categoryId.value, level.value, mode.value, Date.now(), mission.value ?? undefined)
    recordQuizResult(result, wrongIds.value)
    trackEvent('quiz', 'complete', statLabel.value, next.correctCount)
    uni.redirectTo({ url: '/subPackages/pages-quiz/quiz-result' })
    return
  }
  answered.value = false
  fillInput.value = ''
}

function goBack() {
  if (getCurrentPages().length > 1) uni.navigateBack()
  else uni.switchTab({ url: '/pages/index/index' })
}

function goKnowledgePack() {
  if (!mission.value) return
  uni.redirectTo({ url: `/subPackages/pages-knowledge/knowledge-detail?packId=${mission.value.packId}` })
}

function loadQuestions(): QuizQuestion[] {
  if (mode.value === 'wrong') {
    return resolveWrongQuestions(loadQuizWrongQuestions(), getQuestionById)
  }
  if (mission.value && categoryId.value === 'knowledge') {
    const size = Math.max(1, mission.value.itemIds.length || 3)
    const pool = CATEGORY_DATA.knowledge.questions
    const questions = createMissionQuestions(pool, mission.value.packId, size, `mission:${mission.value.missionId}`)
    if (questions.length < size) {
      loadError.value = `题目数据不足（需要 ${size} 题，实际 ${questions.length} 题）`
      return []
    }
    return questions
  }
  const data = CATEGORY_DATA[categoryId.value]
  const seed = mode.value === 'daily' ? `daily:${dateSeed.value}` : `category:${categoryId.value}`
  return createLevelQuestions(data.questions, level.value, seed, LEVEL_SIZE, { banded: mode.value === 'level' })
}

onLoad((opt: any) => {
  if (!QUIZ_ENABLED) {
    loadError.value = '知识闯关暂未开放'
    loaded.value = true
    return
  }
  if (opt?.category && opt.category in CATEGORY_DATA) categoryId.value = opt.category
  if (opt?.level) level.value = Math.max(1, parseInt(opt.level, 10) || 1)
  if (opt?.mode === 'daily' || opt?.mode === 'wrong') mode.value = opt.mode
  if (opt?.date) dateSeed.value = opt.date
  if (opt?.origin === 'lab' && typeof opt.missionId === 'string' && opt.missionId && typeof opt.packId === 'string' && opt.packId) {
    const rawIds = typeof opt.itemIds === 'string' ? (opt.itemIds.includes('%') ? decodeURIComponent(opt.itemIds) : opt.itemIds) : ''
    const itemIds = rawIds ? rawIds.split(',').map((s: string) => s.trim()).filter(Boolean) : []
    mission.value = { origin: 'lab', missionId: opt.missionId, packId: opt.packId, itemIds }
    mode.value = 'level'
  }
  const questions = loadQuestions()
  if (!questions.length) {
    if (!loadError.value) loadError.value = '没有可挑战的题目'
    loaded.value = true
    return
  }
  session.value = createQuizSession(questions)
  loaded.value = true
  trackEvent('quiz', 'start', statLabel.value, questions.length)
})
</script>

<style scoped>
.quiz-play {
  min-height: 100vh;
  display: flex;
  flex-direction: column;
  padding-bottom: calc(24rpx + env(safe-area-inset-bottom));
}

.loading {
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 24rpx;
  color: var(--sr-text-2);
}

.header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 24rpx 30rpx;
  background: var(--sr-card);
}

.title {
  font-size: 30rpx;
  font-weight: bold;
  color: var(--sr-text-strong);
}

.stats {
  display: flex;
  gap: 16rpx;
  font-size: 24rpx;
}

.stat.ok { color: var(--sr-primary); font-weight: bold; }
.stat.bad { color: #e64340; font-weight: bold; }
.stat.combo { color: #d48806; font-weight: bold; }

.progress-track {
  height: 8rpx;
  background: var(--sr-card-2);
}

.progress-fill {
  height: 100%;
  background: var(--sr-primary);
  transition: width 0.3s;
}

.play-body {
  flex: 1;
  padding: 32rpx 30rpx;
  display: flex;
  flex-direction: column;
  gap: 24rpx;
}

.question-card {
  background: var(--sr-card);
  border-radius: 20rpx;
  padding: 32rpx;
  display: flex;
  flex-direction: column;
  gap: 16rpx;
}

.q-progress {
  font-size: 22rpx;
  color: var(--sr-text-3);
}

.q-text {
  font-size: 36rpx;
  font-weight: bold;
  line-height: 1.5;
  color: var(--sr-text-strong);
  word-break: break-all;
}

.q-hint {
  margin-top: 8rpx;
  padding: 16rpx;
  border-radius: 12rpx;
  background: var(--sr-primary-bg);
  font-size: 24rpx;
  line-height: 1.5;
  color: var(--sr-text-2);
}

.choice-grid {
  display: flex;
  flex-direction: column;
  gap: 16rpx;
}

.choice-item {
  display: flex;
  align-items: flex-start;
  gap: 16rpx;
  padding: 24rpx;
  background: var(--sr-card);
  border: 2rpx solid var(--sr-border);
  border-radius: 16rpx;
}

.choice-letter {
  width: 40rpx;
  height: 40rpx;
  border-radius: 50%;
  background: var(--sr-card-2);
  color: var(--sr-primary);
  font-size: 24rpx;
  font-weight: bold;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}

.choice-text {
  flex: 1;
  font-size: 28rpx;
  line-height: 1.5;
  color: var(--sr-text);
}

.choice-item.correct { border-color: var(--sr-primary); background: var(--sr-primary-bg); }
.choice-item.wrong { border-color: #e64340; background: #fef2f2; }
.theme-dark .choice-item.wrong { background: rgba(255, 82, 82, 0.12); }
.choice-item.disabled { opacity: 0.45; }

.judge-grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 20rpx;
}

.judge-item {
  height: 96rpx;
  line-height: 96rpx;
  text-align: center;
  border-radius: 16rpx;
  background: var(--sr-card);
  border: 2rpx solid var(--sr-border);
  font-size: 30rpx;
  color: var(--sr-text-strong);
}

.judge-item.correct { border-color: var(--sr-primary); background: var(--sr-primary-bg); }
.judge-item.wrong { border-color: #e64340; background: #fef2f2; }
.theme-dark .judge-item.wrong { background: rgba(255, 82, 82, 0.12); }
.judge-item.disabled { opacity: 0.45; }

.fill-area {
  display: flex;
  flex-direction: column;
  gap: 16rpx;
}

.fill-input {
  height: 88rpx;
  padding: 0 24rpx;
  border-radius: 16rpx;
  background: var(--sr-card);
  border: 2rpx solid var(--sr-border);
  font-size: 28rpx;
}

.next-btn {
  margin-top: 12rpx;
  height: 88rpx;
  line-height: 88rpx;
  border-radius: 44rpx;
  background: var(--sr-card);
  color: var(--sr-primary);
  border: 2rpx solid var(--sr-primary);
  font-size: 28rpx;
  font-weight: bold;
}

.next-btn.primary {
  background: var(--sr-primary);
  color: var(--sr-on-primary);
}
</style>
