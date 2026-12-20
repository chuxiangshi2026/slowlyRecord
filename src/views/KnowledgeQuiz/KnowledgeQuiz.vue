<template>
  <div class="quiz-page">
    <!-- 首页 -->
    <template v-if="stage === 'home'">
      <div class="hero">
        <h2>🎯 知识闯关</h2>
        <p>每天十分钟，把知识变成闯关积分</p>
      </div>
      <div class="quick-row">
        <el-button type="primary" @click="startDaily">📅 今日挑战</el-button>
        <el-button @click="startWrong">📖 错题回炉（{{ wrongList.length }}）</el-button>
      </div>
      <div class="cat-grid">
        <div
          v-for="cat in categories"
          :key="cat.id"
          :class="['cat-card', { disabled: !cat.enabled }]"
          @click="startCategory(cat.id)"
        >
          <div class="cat-top">
            <span class="cat-icon">{{ cat.icon }}</span>
            <span class="cat-stars">{{ starsText(cat.id) }}</span>
          </div>
          <h3>{{ cat.name }}</h3>
          <p>{{ cat.desc }}</p>
          <small>{{ cat.enabled ? `已挑战 ${playsOf(cat.id)} 次` : '第 2 批开放' }}</small>
        </div>
      </div>
    </template>

    <!-- 答题 -->
    <template v-else-if="stage === 'play' && currentQuestion">
      <div class="play-header">
        <h3>{{ playTitle }}</h3>
        <div class="play-stats">
          <span class="ok">✓ {{ session.correctCount }}</span>
          <span class="bad">✗ {{ session.wrongCount }}</span>
          <span v-if="session.combo >= 2" class="combo">🔥 {{ session.combo }} 连击</span>
          <strong>{{ session.points }} 分</strong>
        </div>
      </div>
      <el-progress :percentage="progressPercent" :stroke-width="6" />
      <div class="question-box">
        <div class="q-index">第 {{ session.index + 1 }} / {{ session.questions.length }} 题</div>
        <div class="q-prompt">{{ currentQuestion.prompt }}</div>
        <div v-if="answered && currentQuestion.hint" class="q-hint">{{ currentQuestion.hint }}</div>
      </div>

      <div v-if="currentQuestion.type === 'choice'" class="option-list">
        <button
          v-for="(opt, idx) in currentQuestion.options"
          :key="idx"
          :class="['option-item', optionClass(idx)]"
          :disabled="answered"
          @click="submit(idx)"
        >
          <span class="opt-letter">{{ ['A', 'B', 'C', 'D'][idx] }}</span>
          <span>{{ opt }}</span>
        </button>
      </div>
      <div v-else-if="currentQuestion.type === 'judge'" class="judge-row">
        <el-button :class="judgeClass(true)" :disabled="answered" @click="submit(true)">✓ 正确</el-button>
        <el-button :class="judgeClass(false)" :disabled="answered" @click="submit(false)">✗ 错误</el-button>
      </div>
      <div v-else class="fill-row">
        <el-input v-model="fillInput" :disabled="answered" placeholder="输入答案" @keyup.enter="submit(fillInput.trim())" />
        <el-button type="primary" :disabled="!fillInput.trim() || answered" @click="submit(fillInput.trim())">提交</el-button>
      </div>

      <div v-if="answered" class="next-row">
        <el-button type="primary" @click="nextStep">
          {{ session.index + 1 >= session.questions.length ? '查看结算' : '下一题' }}
        </el-button>
      </div>
    </template>

    <!-- 结算 -->
    <template v-else-if="stage === 'result' && lastResult">
      <div class="result-card">
        <div class="result-emoji">{{ lastResult.stars >= 2 ? '🎉' : '💪' }}</div>
        <h3>{{ playTitle }}完成</h3>
        <div class="result-stars">{{ '★'.repeat(lastResult.stars) }}{{ '☆'.repeat(3 - lastResult.stars) }}</div>
        <div class="result-score">{{ lastResult.points }} 分</div>
        <p>答对 {{ lastResult.correctCount }} / {{ lastResult.total }} · 最高连击 {{ lastResult.bestCombo }}</p>
        <div class="result-actions">
          <el-button type="primary" @click="retry">再来一次</el-button>
          <el-button @click="stage = 'home'">返回知识闯关</el-button>
        </div>
      </div>
    </template>
  </div>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import { ElMessage } from 'element-plus'
import { quizDataLoaders } from '@/data/quiz'
import {
  advanceSession,
  buildLastResult,
  createLevelQuestions,
  createQuizSession,
  getCurrentQuestion,
  progressKey,
  recordLevelResult,
  recordWrongAnswer,
  removeWrongAnswer,
  resolveWrongQuestions,
  submitSessionAnswer,
  type QuizSessionState,
} from '@/utils/quiz-engine'
import type {
  QuizAnswer,
  QuizCategoryId,
  QuizLastResult,
  QuizProgress,
  QuizQuestion,
  QuizWrongQuestion,
} from '@/utils/quiz-types'

const PROGRESS_KEY = 'slowlyrecord_quiz_progress_v1'
const WRONG_KEY = 'slowlyrecord_quiz_wrong_v1'

function readStorage<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key)
    return raw ? (JSON.parse(raw) as T) : fallback
  } catch {
    return fallback
  }
}
function writeStorage(key: string, value: unknown) {
  try { localStorage.setItem(key, JSON.stringify(value)) } catch { /* ignore */ }
}

const categories: Array<{ id: QuizCategoryId; icon: string; name: string; desc: string; enabled: boolean }> = [
  { id: 'idiom', icon: '🀄', name: '成语闯关', desc: '看释义选成语，积累典故与用法', enabled: true },
  { id: 'word', icon: '🔤', name: '单词闯关', desc: '高频四级词速记，看单词选释义', enabled: true },
  { id: 'knowledge', icon: '📚', name: '知识库闯关', desc: '数学、物理、文史与常识混合挑战', enabled: true },
  { id: 'poetry', icon: '📜', name: '诗词闯关', desc: '补全诗句、作者与朝代配对', enabled: true },
  { id: 'sentence', icon: '💬', name: '句子闯关', desc: '常用英语句型与场景表达', enabled: true },
]

const stage = ref<'home' | 'play' | 'result'>('home')
const categoryId = ref<QuizCategoryId>('idiom')
const level = ref(1)
const mode = ref<'level' | 'daily' | 'wrong'>('level')
const dateSeed = ref('')
const session = ref<QuizSessionState>(createQuizSession([]))
const answered = ref(false)
const fillInput = ref('')
const wrongIds = ref<Array<{ id: string; category: QuizCategoryId }>>([])
const progress = ref<QuizProgress>(readStorage(PROGRESS_KEY, {}))
const wrongList = ref<QuizWrongQuestion[]>(readStorage(WRONG_KEY, []))
const lastResult = ref<QuizLastResult | null>(null)

const currentQuestion = computed(() => getCurrentQuestion(session.value))
const playTitle = computed(() => {
  if (mode.value === 'daily') return '今日挑战'
  if (mode.value === 'wrong') return '错题回炉'
  return categories.find((c) => c.id === categoryId.value)?.name ?? '知识闯关'
})
const progressPercent = computed(() => session.value.questions.length
  ? Math.round(((session.value.index + (answered.value ? 1 : 0)) / session.value.questions.length) * 100)
  : 0)

function playsOf(id: QuizCategoryId): number {
  return Object.entries(progress.value)
    .filter(([k]) => k.startsWith(`${id}:`))
    .reduce((sum, [, v]) => sum + (v.plays ?? 0), 0)
}
function starsText(id: QuizCategoryId): string {
  const s = progress.value[progressKey(id, 1)]?.stars ?? 0
  return s > 0 ? '★'.repeat(s) + '☆'.repeat(3 - s) : '未挑战'
}

function todayStr(): string {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}
function dayOfYear(): number {
  const d = new Date()
  return Math.floor((d.getTime() - new Date(d.getFullYear(), 0, 0).getTime()) / 86400000)
}

async function startPlay(id: QuizCategoryId, lv: number, m: 'level' | 'daily' | 'wrong', date = '') {
  categoryId.value = id
  level.value = lv
  mode.value = m
  dateSeed.value = date
  wrongIds.value = []
  answered.value = false
  fillInput.value = ''
  let questions: QuizQuestion[] = []
  if (m === 'wrong') {
    questions = resolveWrongQuestions(wrongList.value, (qid) => {
      const cat = qid.split(':')[0] as QuizCategoryId
      return (quizCache[cat]?.questions ?? []).find((q) => q.id === qid)
    })
  } else {
    if (!quizCache[id]) quizCache[id] = (await quizDataLoaders[id]()).default
    const seed = m === 'daily' ? `daily:${date}` : `category:${id}`
    questions = createLevelQuestions(quizCache[id].questions, lv, seed)
  }
  if (!questions.length) {
    ElMessage.info('没有可挑战的题目')
    return
  }
  session.value = createQuizSession(questions)
  stage.value = 'play'
}

const quizCache: Partial<Record<QuizCategoryId, Awaited<ReturnType<typeof quizDataLoaders.word>>['default']>> = {}

function startCategory(id: QuizCategoryId) {
  const cat = categories.find((c) => c.id === id)
  if (!cat?.enabled) {
    ElMessage.info('该分类将在第 2 批开放')
    return
  }
  void startPlay(id, 1, 'level')
}
function startDaily() {
  void startPlay('knowledge', dayOfYear(), 'daily', todayStr())
}
function startWrong() {
  if (!wrongList.value.length) {
    ElMessage.info('还没有错题，先去闯一关吧')
    return
  }
  void startPlay('knowledge', 1, 'wrong')
}

function optionClass(idx: number): string {
  const q = currentQuestion.value
  if (!q || !answered.value) return ''
  if (idx === q.answer) return 'correct'
  return session.value.answers[q.id]?.selected === idx ? 'wrong' : 'disabled'
}
function judgeClass(val: boolean): string {
  const q = currentQuestion.value
  if (!q || !answered.value) return ''
  if (val === q.answer) return 'correct'
  return session.value.answers[q.id]?.selected === val ? 'wrong' : 'disabled'
}

function submit(selected: QuizAnswer) {
  const q = currentQuestion.value
  if (!q || answered.value) return
  const res = submitSessionAnswer(session.value, selected)
  session.value = res.state
  answered.value = true
  if (!res.correct) {
    wrongIds.value.push({ id: q.id, category: q.category })
  } else if (mode.value === 'wrong') {
    wrongList.value = removeWrongAnswer(wrongList.value, q.id)
    writeStorage(WRONG_KEY, wrongList.value)
  }
}

function nextStep() {
  if (!answered.value) return
  session.value = advanceSession(session.value)
  if (session.value.finished) {
    const result = buildLastResult(session.value, categoryId.value, level.value, mode.value)
    lastResult.value = result
    progress.value = recordLevelResult(progress.value, result)
    for (const item of wrongIds.value) {
      wrongList.value = recordWrongAnswer(wrongList.value, { id: item.id, category: item.category, type: 'choice', prompt: '', answer: 0 }, result.finishedAt)
    }
    writeStorage(PROGRESS_KEY, progress.value)
    writeStorage(WRONG_KEY, wrongList.value)
    stage.value = 'result'
    return
  }
  answered.value = false
  fillInput.value = ''
}

function retry() {
  void startPlay(categoryId.value, level.value, mode.value, dateSeed.value)
}
</script>

<style scoped lang="scss">
.quiz-page {
  max-width: 860px;
  margin: 0 auto;
  padding: 18px;
  display: flex;
  flex-direction: column;
  gap: 16px;
}
.hero { text-align: center; padding: 14px 0; h2 { margin: 0 0 6px; } p { margin: 0; color: var(--utools-text-secondary); } }
.quick-row { display: flex; justify-content: center; gap: 10px; }
.cat-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); gap: 12px; }
.cat-card {
  background: var(--utools-bg-card);
  border: 1px solid var(--utools-border-divider);
  border-radius: 10px;
  padding: 14px;
  cursor: pointer;
  &:hover { border-color: var(--utools-primary); }
  &.disabled { opacity: 0.55; cursor: not-allowed; }
  h3 { margin: 8px 0 4px; font-size: 16px; }
  p { margin: 0 0 8px; font-size: 13px; color: var(--utools-text-secondary); }
  small { color: var(--utools-text-tertiary); }
}
.cat-top { display: flex; justify-content: space-between; align-items: center; }
.cat-icon { font-size: 24px; }
.cat-stars { font-size: 12px; color: #d48806; }
.play-header { display: flex; justify-content: space-between; align-items: center; h3 { margin: 0; } }
.play-stats { display: flex; gap: 12px; align-items: center; .ok { color: var(--utools-primary); } .bad { color: #e64340; } .combo { color: #d48806; } }
.question-box { background: var(--utools-bg-card); border: 1px solid var(--utools-border-divider); border-radius: 10px; padding: 18px; display: flex; flex-direction: column; gap: 10px; }
.q-index { font-size: 12px; color: var(--utools-text-tertiary); }
.q-prompt { font-size: 18px; line-height: 1.5; color: var(--utools-text-primary); }
.q-hint { font-size: 13px; line-height: 1.5; color: var(--utools-text-secondary); background: var(--utools-primary-light); padding: 10px; border-radius: 6px; }
.option-list { display: flex; flex-direction: column; gap: 10px; }
.option-item {
  display: flex; gap: 10px; align-items: flex-start; text-align: left; padding: 12px 14px;
  border-radius: 8px; border: 1px solid var(--utools-border-divider); background: var(--utools-bg-card);
  color: var(--utools-text-primary); cursor: pointer;
  &.correct { border-color: var(--utools-primary); background: var(--utools-primary-light); }
  &.wrong { border-color: #e64340; background: #fef2f2; }
  &.disabled { opacity: 0.5; }
}
.opt-letter { font-weight: bold; color: var(--utools-primary); }
.judge-row { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; }
.fill-row { display: flex; gap: 10px; }
.next-row { display: flex; justify-content: flex-end; }
.result-card { background: var(--utools-bg-card); border: 1px solid var(--utools-border-divider); border-radius: 12px; padding: 30px; text-align: center; display: flex; flex-direction: column; align-items: center; gap: 8px; }
.result-emoji { font-size: 48px; }
.result-stars { font-size: 36px; color: #d48806; letter-spacing: 6px; }
.result-score { font-size: 28px; font-weight: bold; color: var(--utools-primary); }
.result-actions { margin-top: 12px; display: flex; gap: 10px; }
</style>
