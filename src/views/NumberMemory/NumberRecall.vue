<template>
  <div class="number-recall-page">
    <header class="page-head">
      <div>
        <el-button text class="back-link" @click="router.push('/number-memory')">
          <el-icon><ArrowLeft /></el-icon> 返回数字记忆
        </el-button>
        <h1>整串回忆</h1>
        <p>{{ queueSummary }}</p>
      </div>
      <el-button v-if="currentEntry" text :disabled="isFinished" @click="quitSession">结束本轮</el-button>
    </header>

    <el-empty v-if="!currentEntry && !isFinished" description="当前没有可回忆的条目">
      <el-button type="primary" @click="startAll">练习全部条目</el-button>
      <el-button @click="router.push('/number-memory')">去添加数字</el-button>
    </el-empty>

    <section v-else-if="currentEntry && !isFinished" class="recall-workspace" aria-live="polite">
      <div class="progress-row">
        <span>第 {{ currentIndex + 1 }} / {{ queue.length }} 条</span>
        <el-progress :percentage="progressPercentage" :show-text="false" />
      </div>

      <article class="recall-card">
        <div class="entry-kicker">
          <span>{{ currentEntry.title }}</span>
          <span class="level-note">等级 L{{ currentEntry.level ?? 1 }} · {{ currentEntry.numbers.length }} 字符</span>
        </div>

        <template v-if="stage === 'study'">
          <div class="recall-number study-number">{{ currentEntry.numbers }}</div>
          <p class="study-tip">先观察数字分组和图像桩链，理解它如何对应，然后隐藏回忆。</p>
          <NumberPegChain :chain="currentChain" :show-numbers="true" />
          <div class="story-box">
            <span class="story-label">联想故事</span>
            <p>{{ currentStory }}</p>
          </div>
          <div class="center-actions">
            <el-button type="primary" size="large" @click="beginRecall">开始回忆</el-button>
          </div>
        </template>

        <template v-else>
          <div class="recall-number masked-number" aria-label="数字已隐藏">
            {{ maskDisplay(currentEntry.numbers) }}
          </div>
          <p v-if="usedHint" class="hint-note">已使用提示：本轮答对也不会升级，重点是把薄弱段落补上。</p>

          <div v-if="hintVisible && !submitted" class="hint-panel">
            <span class="story-label">桩名提示（未显示完整数字）</span>
            <div class="hint-chain">
              <span v-for="(item, index) in currentChain" :key="index" class="hint-item">
                <span class="hint-visual">{{ item.imageUrl || '·' }}</span>
                <span>{{ item.label }}</span>
              </span>
            </div>
          </div>

          <form class="recall-form" @submit.prevent="submitAnswer">
            <label for="recall-answer">回忆答案</label>
            <el-input
              id="recall-answer"
              v-model="answer"
              size="large"
              clearable
              autocomplete="off"
              inputmode="text"
              placeholder="输入完整内容，空格不影响判分"
              :disabled="submitted"
            />
            <div v-if="submitted" class="answer-feedback" :class="{ correct: isCorrect }">
              <strong>{{ isCorrect ? '回答正确' : '回答错误' }}</strong>
              <span v-if="isCorrect && usedHint">（使用了提示，本轮按需复习处理）</span>
              <p class="correct-value">{{ currentEntry.numbers }}</p>
              <p class="story-review">{{ currentStory }}</p>
            </div>
            <div class="action-row">
              <template v-if="!submitted">
                <el-button v-if="!hintVisible" @click="showHint">提示</el-button>
                <el-button type="primary" native-type="submit" :disabled="!answer.trim()">提交答案</el-button>
              </template>
              <el-button v-else type="primary" size="large" @click="nextQuestion">
                {{ currentIndex === queue.length - 1 ? '查看本轮结果' : '下一条' }}
              </el-button>
            </div>
          </form>
        </template>
      </article>
    </section>

    <section v-else class="result-card">
      <p class="result-eyebrow">本轮完成</p>
      <h2>{{ resultRate }}% 正确率</h2>
      <p>答对 {{ correctCount }} / {{ sessionResults.length }} 条 · 用时 {{ durationText }}</p>
      <div class="result-breakdown">
        <div><strong>{{ sessionResults.filter(r => r.remembered).length }}</strong><span>独立记住</span></div>
        <div><strong>{{ sessionResults.length - sessionResults.filter(r => r.remembered).length }}</strong><span>还需复习</span></div>
      </div>
      <div class="result-actions">
        <el-button v-if="wrongEntries.length" type="primary" @click="retryWrong">重练错题</el-button>
        <el-button @click="startQueue(true)">再来一轮</el-button>
        <el-button @click="router.push('/number-memory')">返回首页</el-button>
      </div>
    </section>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ArrowLeft } from '@element-plus/icons-vue'
import { useNumberMemoryStore } from '@/stores/numberMemory'
import type { NumberMemoryEntry } from '@/types/number-memory'
import { getEntryKind } from '@/utils/number-memory-format'
import { buildNumberPegChain, isRecallAnswerCorrect, pegStoryText } from '@/utils/number-memory-peg'
import NumberPegChain from './components/NumberPegChain.vue'

const router = useRouter()
const route = useRoute()
const store = useNumberMemoryStore()

const queue = ref<NumberMemoryEntry[]>([])
const originalQueue = ref<NumberMemoryEntry[]>([])
const currentIndex = ref(0)
const stage = ref<'study' | 'recall'>('recall')
const answer = ref('')
const submitted = ref(false)
const isCorrect = ref(false)
const usedHint = ref(false)
const hintVisible = ref(false)
const isFinished = ref(false)
const isDueSession = ref(false)
let sessionStart = Date.now()
const finishedAt = ref<number | null>(null)

const sessionResults = ref<Array<{
  entry: NumberMemoryEntry
  answer: string
  correct: boolean
  remembered: boolean
  responseTime: number
  startedAt: number
}>>([])

const currentEntry = computed(() => queue.value[currentIndex.value] || null)
const currentChain = computed(() => currentEntry.value ? buildNumberPegChain(currentEntry.value.numbers, store.associations) : [])
const currentStory = computed(() => currentEntry.value?.mnemonic || pegStoryText(currentChain.value) || '先记住这一段数字的结构')
const progressPercentage = computed(() => queue.value.length ? Math.round(currentIndex.value / queue.value.length * 100) : 0)
const queueSummary = computed(() => {
  if (isDueSession.value) return '到期内容直接回忆，不会先展示答案'
  return queue.value.length === 1 ? '先看分组和桩链，再隐藏回忆' : `共 ${originalQueue.value.length} 条内容，逐条完成`
})
const correctCount = computed(() => sessionResults.value.filter(r => r.correct).length)
const resultRate = computed(() => sessionResults.value.length ? Math.round(correctCount.value / sessionResults.value.length * 100) : 0)
const durationSeconds = computed(() => Math.max(1, Math.round(((finishedAt.value || Date.now()) - sessionStart) / 1000)))
const durationText = computed(() => `${Math.floor(durationSeconds.value / 60)}分${durationSeconds.value % 60}秒`)
const wrongEntries = computed(() => {
  const ids = new Set(sessionResults.value.filter(r => !r.correct).map(r => r.entry._id))
  return originalQueue.value.filter(entry => ids.has(entry._id))
})

function queryText(value: unknown): string {
  return typeof value === 'string' ? value : ''
}

function resetItemState(forceRecall: boolean) {
  answer.value = ''
  submitted.value = false
  isCorrect.value = false
  usedHint.value = false
  hintVisible.value = false
  const force = forceRecall || isDueSession.value
  stage.value = force ? 'recall' : 'study'
  itemStartedAt = Date.now()
}

let itemStartedAt = Date.now()

function startQueue(resetDue: boolean) {
  const entryId = queryText(route.query.entryId)
  isDueSession.value = queryText(route.query.due) === '1' || resetDue && isDueSession.value
  const source = entryId
    ? store.entries.filter(entry => entry._id === entryId)
    : isDueSession.value
      ? [...store.dueEntries].sort((a, b) => (a.learnDate || 0) - (b.learnDate || 0))
      : [...store.entries]
  queue.value = [...source]
  originalQueue.value = [...source]
  currentIndex.value = 0
  sessionResults.value = []
  isFinished.value = false
  finishedAt.value = null
  sessionStart = Date.now()
  if (source.length) resetItemState(false)
}

function startAll() {
  isDueSession.value = false
  queue.value = [...store.entries]
  originalQueue.value = [...store.entries]
  currentIndex.value = 0
  sessionResults.value = []
  isFinished.value = false
  finishedAt.value = null
  sessionStart = Date.now()
  if (queue.value.length) resetItemState(false)
}

function beginRecall() {
  if (stage.value === 'recall') return
  stage.value = 'recall'
  itemStartedAt = Date.now()
}

function showHint() {
  if (submitted.value) return
  usedHint.value = true
  hintVisible.value = true
}

function maskDisplay(text: string): string {
  return text.replace(/[0-9A-Za-z]/g, '•')
}

async function submitAnswer() {
  const entry = currentEntry.value
  if (!entry || submitted.value || stage.value !== 'recall' || !answer.value.trim()) return
  submitted.value = true
  isCorrect.value = isRecallAnswerCorrect(entry.numbers, answer.value, getEntryKind(entry))
  sessionResults.value.push({
    entry,
    answer: answer.value,
    correct: isCorrect.value,
    remembered: isCorrect.value && !usedHint.value,
    responseTime: Date.now() - itemStartedAt,
    startedAt: itemStartedAt,
  })
  await store.reviewEntryOnce(entry._id, isCorrect.value, usedHint.value)
}

function nextQuestion() {
  if (!submitted.value) return
  if (currentIndex.value >= queue.value.length - 1) {
    void finishSession()
    return
  }
  currentIndex.value++
  resetItemState(isDueSession.value)
}

async function finishSession() {
  if (isFinished.value) return
  isFinished.value = true
  finishedAt.value = Date.now()
  const details = sessionResults.value.map(item => ({
    number: item.entry.numbers,
    correct: item.correct,
    responseTime: item.responseTime,
  }))
  await store.saveResult('entryRecall', sessionResults.value.length, correctCount.value, durationSeconds.value, details)
}

function retryWrong() {
  if (!wrongEntries.value.length) return
  isDueSession.value = true
  queue.value = [...wrongEntries.value]
  currentIndex.value = 0
  sessionResults.value = []
  isFinished.value = false
  finishedAt.value = null
  sessionStart = Date.now()
  resetItemState(true)
}

function quitSession() {
  router.push('/number-memory')
}

onMounted(async () => {
  store.loadAssociations()
  await store.loadEntries()
  startQueue(false)
})
</script>

<style scoped lang="scss">
.number-recall-page {
  min-height: 100%;
  box-sizing: border-box;
  padding: 22px clamp(16px, 4vw, 40px) 40px;
  background: var(--utools-bg-primary);
  color: var(--utools-text-primary);
}

.page-head {
  max-width: 920px;
  margin: 0 auto 20px;
  display: flex;
  align-items: flex-start;
  justify-content: space-between;

  .back-link { margin: 0 0 4px -10px; color: var(--utools-text-secondary); }
  h1 { margin: 4px 0 8px; font-size: 26px; letter-spacing: 0.02em; }
  p { margin: 0; color: var(--utools-text-secondary); font-size: 14px; }
}

.recall-workspace, .result-card { max-width: 920px; margin: 0 auto; }

.progress-row {
  display: flex;
  align-items: center;
  gap: 18px;
  margin-bottom: 14px;
  color: var(--utools-text-secondary);
  font-variant-numeric: tabular-nums;
  .el-progress { flex: 1; }
}

.recall-card, .result-card {
  box-sizing: border-box;
  background: var(--utools-bg-card);
  border: 1px solid var(--utools-border-divider);
  border-radius: 16px;
  padding: clamp(22px, 4vw, 40px);
  box-shadow: var(--utools-shadow-sm);
}

.entry-kicker {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 12px;
  font-size: 18px;
  font-weight: 600;
  .level-note { font-size: 12px; font-weight: 400; color: var(--utools-text-tertiary); }
}

.recall-number {
  margin: 26px 0 18px;
  text-align: center;
  font-size: clamp(28px, 6vw, 48px);
  font-weight: 650;
  letter-spacing: 0.12em;
  font-variant-numeric: tabular-nums;
  word-break: break-all;
  color: var(--utools-primary);
}

.masked-number { color: var(--utools-text-tertiary); letter-spacing: 0.2em; }
.study-tip { text-align: center; color: var(--utools-text-secondary); font-size: 14px; }

.story-box, .hint-panel {
  margin: 20px 0;
  padding: 16px 18px;
  background: var(--utools-bg-tertiary);
  border-radius: 12px;
  border: 1px solid var(--utools-border-divider);
  p { margin: 6px 0 0; line-height: 1.7; }
}
.story-label { font-size: 12px; color: var(--utools-text-secondary); }
.center-actions { display: flex; justify-content: center; margin-top: 24px; }

.hint-chain { display: flex; flex-wrap: wrap; gap: 10px; margin-top: 10px; }
.hint-item {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 6px 10px;
  border-radius: 8px;
  background: var(--utools-bg-card);
  font-size: 13px;
}
.hint-visual { font-size: 20px; }
.hint-note { color: var(--utools-text-secondary); font-size: 13px; text-align: center; }

.recall-form {
  margin: 24px auto 0;
  max-width: 680px;
  label { display: block; margin-bottom: 8px; font-weight: 600; font-size: 14px; }
}

.answer-feedback {
  margin-top: 18px;
  padding: 16px 18px;
  border-radius: 12px;
  background: var(--utools-bg-secondary);
  border-left: 4px solid var(--utools-warning);
  &.correct { border-left-color: var(--utools-primary); }
  strong { font-size: 17px; }
  p { margin: 8px 0 0; line-height: 1.65; }
}
.correct-value { font-size: 24px; font-weight: 700; color: var(--utools-primary); letter-spacing: 0.08em; }
.story-review { color: var(--utools-text-secondary); font-size: 13px; }

.action-row { margin-top: 18px; display: flex; justify-content: flex-end; gap: 10px; }
.result-card { text-align: center; max-width: 680px; }
.result-eyebrow { color: var(--utools-text-secondary); }
.result-card h2 { font-size: 40px; margin: 10px 0; color: var(--utools-primary); }
.result-breakdown {
  display: flex; justify-content: center; gap: 48px; margin: 28px 0;
  div { display: flex; flex-direction: column; gap: 4px; }
  strong { font-size: 28px; } span { font-size: 13px; color: var(--utools-text-secondary); }
}
.result-actions { display: flex; flex-wrap: wrap; justify-content: center; gap: 8px; }

@media (max-width: 680px) {
  .number-recall-page { padding: 12px 12px 28px; }
  .entry-kicker { flex-direction: column; align-items: flex-start; gap: 4px; }
  .action-row { justify-content: stretch; }
  .action-row .el-button { flex: 1; margin-left: 0; }
}
</style>
