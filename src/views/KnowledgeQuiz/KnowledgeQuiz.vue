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
          <div class="cat-bottom">
            <small>{{ catSummaryText(cat.id) }}</small>
            <button
              v-if="cat.enabled"
              type="button"
              class="level-map-btn"
              :data-category="cat.id"
              @click.stop="openLevelMap(cat.id)"
            >选关 ›</button>
          </div>
        </div>
      </div>
    </template>

    <!-- 关卡地图 -->
    <template v-else-if="stage === 'levels'">
      <div class="levels-header">
        <el-button @click="stage = 'home'">← 返回分类</el-button>
        <h3>{{ mapCategory?.name }} · 关卡地图</h3>
      </div>
      <div class="levels-summary" v-if="mapCategory">
        <span>共 {{ mapTotalLevels }} 关（由易到难） · 已通关 {{ mapSummary.clearedLevels }} 关</span>
        <span class="map-stars">★ {{ mapSummary.earnedStars }} / {{ mapSummary.maxStars }}</span>
        <small>上一关获得 ≥1 星即可解锁下一关；每关 {{ levelSize }} 题，全部通关后仍可刷满三星。</small>
      </div>
      <div class="level-grid">
        <button
          v-for="item in levelItems"
          :key="item.level"
          type="button"
          :data-level="item.level"
          :class="['level-tile', { locked: !item.unlocked, cleared: item.stars > 0 }]"
          :disabled="!item.unlocked"
          @click="playLevel(item.level)"
        >
          <span class="level-num">{{ item.unlocked ? `第 ${item.level} 关` : `🔒 第 ${item.level} 关` }}</span>
          <span class="level-tier">{{ item.tierLabel }} · {{ item.count }} 题</span>
          <span class="level-stars">{{ '★'.repeat(item.stars) }}{{ '☆'.repeat(3 - item.stars) }}</span>
        </button>
      </div>
    </template>

    <!-- 答题 -->
    <template v-else-if="stage === 'play' && currentQuestion">
      <div class="play-header">
        <h3>{{ playTitle }}</h3>
        <div class="play-stats">
          <el-button v-if="mode === 'level'" size="small" @click="openLevelMap(categoryId)">选关</el-button>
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
          <el-button v-if="canGoNextLevel" type="primary" @click="playLevel(level + 1)">下一关（第 {{ level + 1 }} 关）</el-button>
          <el-button v-if="!canGoNextLevel" type="primary" @click="retry">再来一次</el-button>
          <el-button v-if="canGoNextLevel" @click="retry">重刷本关</el-button>
          <el-button v-if="mode === 'level'" @click="openLevelMap(categoryId)">选关</el-button>
          <el-button @click="stage = 'home'">返回知识闯关</el-button>
        </div>
      </div>
    </template>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { ElMessage } from 'element-plus'
import { quizDataLoaders } from '@/data/quiz'
import {
  LEVEL_SIZE,
  advanceSession,
  buildLastResult,
  canPlayNextLevel,
  createLevelQuestions,
  createQuizSession,
  getCategoryProgressSummary,
  getCurrentQuestion,
  getLevelCount,
  getRecommendedLevel,
  isLevelUnlocked,
  levelTierLabel,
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

const stage = ref<'home' | 'levels' | 'play' | 'result'>('home')
const categoryId = ref<QuizCategoryId>('idiom')
const mapCategoryId = ref<QuizCategoryId>('idiom')
const level = ref(1)
const levelSize = LEVEL_SIZE
const categoryCounts = ref<Partial<Record<QuizCategoryId, number>>>({})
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
  const name = categories.find((c) => c.id === categoryId.value)?.name ?? '知识闯关'
  return `${name} · 第 ${level.value} 关（${levelTierLabel(level.value, totalLevelsOf(categoryId.value))}）`
})
const mapCategory = computed(() => categories.find((c) => c.id === mapCategoryId.value))
const mapTotalLevels = computed(() => totalLevelsOf(mapCategoryId.value))
const mapSummary = computed(() => getCategoryProgressSummary(progress.value, mapCategoryId.value, mapTotalLevels.value))
const levelItems = computed(() => {
  const total = mapTotalLevels.value
  const count = categoryCounts.value[mapCategoryId.value] ?? 0
  return Array.from({ length: total }, (_, i) => {
    const lv = i + 1
    const stars = progress.value[progressKey(mapCategoryId.value, lv)]?.stars ?? 0
    return {
      level: lv,
      tierLabel: levelTierLabel(lv, total),
      count: Math.max(1, Math.floor(((lv) * count) / total) - Math.floor(((lv - 1) * count) / total)),
      stars,
      unlocked: isLevelUnlocked(progress.value, mapCategoryId.value, lv),
    }
  })
})
const canGoNextLevel = computed(() =>
  mode.value === 'level' && canPlayNextLevel(progress.value, categoryId.value, level.value, totalLevelsOf(categoryId.value)))

function totalLevelsOf(id: QuizCategoryId): number {
  const count = categoryCounts.value[id] ?? 0
  return count > 0 ? getLevelCount(new Array(count) as QuizQuestion[]) : 1
}

onMounted(async () => {
  await Promise.all(categories.filter((c) => c.enabled).map(async (c) => {
    if (!quizCache[c.id]) quizCache[c.id] = (await quizDataLoaders[c.id]()).default
    categoryCounts.value = { ...categoryCounts.value, [c.id]: quizCache[c.id]!.questions.length }
  }))
})

function catSummaryText(id: QuizCategoryId): string {
  const cat = categories.find((c) => c.id === id)
  if (!cat?.enabled) return '第 2 批开放'
  const s = getCategoryProgressSummary(progress.value, id, totalLevelsOf(id))
  return `已通关 ${s.clearedLevels}/${s.totalLevels} 关 · ★ ${s.earnedStars}/${s.maxStars}`
}
const progressPercent = computed(() => session.value.questions.length
  ? Math.round(((session.value.index + (answered.value ? 1 : 0)) / session.value.questions.length) * 100)
  : 0)

function starsText(id: QuizCategoryId): string {
  const cat = categories.find((c) => c.id === id)
  if (!cat?.enabled) return ''
  const s = getCategoryProgressSummary(progress.value, id, totalLevelsOf(id))
  return s.earnedStars > 0 ? `★ ${s.earnedStars}` : '未挑战'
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
  if (m === 'level') mapCategoryId.value = id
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
    questions = createLevelQuestions(quizCache[id].questions, lv, seed, LEVEL_SIZE, { banded: m === 'level' })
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
  void startPlay(id, getRecommendedLevel(progress.value, id, totalLevelsOf(id)), 'level')
}

function openLevelMap(id: QuizCategoryId) {
  mapCategoryId.value = id
  stage.value = 'levels'
}

function playLevel(lv: number) {
  if (!isLevelUnlocked(progress.value, mapCategoryId.value, lv)) {
    ElMessage.info(`先通关第 ${lv - 1} 关（至少 1 星）即可解锁`)
    return
  }
  categoryId.value = mapCategoryId.value
  void startPlay(categoryId.value, lv, 'level')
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
.cat-bottom { display: flex; justify-content: space-between; align-items: center; margin-top: 8px; small { color: var(--utools-text-tertiary); } }
.level-map-btn {
  border: 1px solid var(--utools-border-divider); background: transparent; color: var(--utools-primary);
  border-radius: 6px; padding: 2px 8px; font-size: 12px; cursor: pointer;
  &:hover { border-color: var(--utools-primary); background: var(--utools-primary-light); }
}
.levels-header { display: flex; align-items: center; gap: 12px; h3 { margin: 0; } }
.levels-summary {
  display: flex; flex-direction: column; gap: 6px; padding: 12px 14px; border-radius: 10px;
  background: var(--utools-bg-card); border: 1px solid var(--utools-border-divider);
  color: var(--utools-text-primary); small { color: var(--utools-text-secondary); }
  .map-stars { color: #d48806; font-weight: bold; }
}
.level-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(150px, 1fr)); gap: 10px; }
.level-tile {
  display: flex; flex-direction: column; gap: 4px; align-items: flex-start; padding: 12px;
  border-radius: 10px; border: 1px solid var(--utools-border-divider); background: var(--utools-bg-card);
  color: var(--utools-text-primary); cursor: pointer; text-align: left;
  &:hover:not(:disabled) { border-color: var(--utools-primary); }
  &.cleared { border-color: var(--utools-primary); }
  &.locked { opacity: 0.55; cursor: not-allowed; }
}
.level-num { font-weight: bold; font-size: 14px; }
.level-tier { font-size: 12px; color: var(--utools-text-secondary); }
.level-stars { font-size: 13px; color: #d48806; letter-spacing: 2px; }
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
