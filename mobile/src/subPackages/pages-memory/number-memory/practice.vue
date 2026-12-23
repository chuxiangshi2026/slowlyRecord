<template>
  <view class="page" :class="themeClass">
    <AppBackground />

    <view v-if="showSummary" class="summary">
      <text class="summary-kicker">本轮完成</text>
      <text class="summary-title">{{ MODE_LABELS[mode] }}</text>
      <view class="summary-stats">
        <view class="summary-stat remembered">
          <text class="summary-num">{{ summary.remembered }}</text>
          <text class="summary-label">{{ mode === 'entries' ? '答对' : '想起来了' }}</text>
        </view>
        <view class="summary-stat forgotten">
          <text class="summary-num">{{ summary.forgotten }}</text>
          <text class="summary-label">{{ mode === 'entries' ? '需复习' : '没想起来' }}</text>
        </view>
      </view>
      <button class="summary-btn primary" @click="restartRound">再来一轮</button>
      <button class="summary-btn secondary" @click="goBack">返回</button>
    </view>

    <template v-else>
      <view class="quiz-head">
        <text class="quiz-mode">{{ MODE_LABELS[mode] }}</text>
        <text class="quiz-progress">第 {{ Math.min(results.length + 1, roundLimit) }} / {{ roundLimit }} 题</text>
      </view>

      <view v-if="mode === 'pegs' || mode === 'choice'" class="range-bar">
        <view
          v-for="r in ranges"
          :key="r.value"
          class="range-chip"
          :class="{ active: pegRange === r.value }"
          @click="onChangeRange(r.value)"
        >{{ r.label }}</view>
      </view>

      <template v-if="mode === 'choice' && currentPeg">
        <view class="choice-card">
          <text class="peg-number">{{ currentPeg.number }}</text>
          <text class="choice-hint">这个数字的桩是？</text>
        </view>
        <view class="choice-list">
          <view
            v-for="desc in choiceOptions"
            :key="desc"
            class="choice-item"
            :class="choiceClassOf(desc)"
            @click="pickChoice(desc)"
          >
            <text class="choice-text">{{ desc }}</text>
          </view>
        </view>
        <button v-if="pickedWrong" class="summary-btn primary next-btn" @click="advanceQuestion">下一题</button>
      </template>

      <view v-if="mode !== 'choice' || !hasQuestion" class="quiz-card" @click="mode !== 'entries' && mode !== 'choice' && (revealed = true)">
        <template v-if="currentPeg">
          <text class="peg-number">{{ currentPeg.number }}</text>
          <view v-if="!revealed" class="peg-cover">
            <text class="peg-cover-hint">心里回忆这个数字的桩，点我揭示</text>
          </view>
          <template v-else>
            <image v-if="currentPeg.imageUrl" class="peg-image" :src="currentPeg.imageUrl" mode="aspectFit" />
            <text class="peg-answer">{{ currentPeg.description }}</text>
          </template>
        </template>

        <template v-else-if="currentEntry && mode === 'story'">
          <text class="story-numbers">{{ formatNumbers(currentEntry.numbers) }}</text>
          <view v-if="!revealed" class="peg-cover">
            <text class="peg-cover-hint">把这串数字在脑子里过成桩链故事，点我揭示</text>
          </view>
          <template v-else>
            <text class="story-chain">{{ currentStory }}</text>
            <text class="story-entry-title">{{ currentEntry.title }}</text>
          </template>
        </template>

        <template v-else-if="currentEntry && mode === 'entries'">
          <text class="entry-label">{{ currentEntry.title }}</text>
          <text class="recall-prompt">{{ entryChecked ? '' : '凭记忆输入完整内容，空格不影响判分' }}</text>
          <input
            class="entry-recall-input"
            type="text"
            v-model="entryAnswer"
            :disabled="entryChecked"
            placeholder="输入记忆中的完整数字"
            confirm-type="done"
            @confirm="submitEntryAnswer"
          />
          <view v-if="!entryChecked && entryHintVisible" class="entry-hint-box">
            <text class="hint-title">桩名提示</text>
            <text class="hint-content">{{ hintLabels }}</text>
          </view>
          <view v-if="entryChecked" class="entry-feedback" :class="{ correct: entryCorrect }">
            <text class="feedback-title">
              {{ entryCorrect ? (entryHintUsed ? '回答正确（使用了提示）' : '回答正确') : '还需要再记一次' }}
            </text>
            <text class="entry-answer">{{ formatNumbers(currentEntry.numbers) }}</text>
            <text class="story-chain small">{{ currentStory }}</text>
          </view>
        </template>

        <template v-else-if="currentEntry">
          <text class="entry-label">{{ currentEntry.title }}</text>
          <view v-if="!revealed" class="peg-cover">
            <text class="peg-cover-hint">回忆对应的数字，点我揭示</text>
          </view>
          <template v-else>
            <text class="entry-answer">{{ formatNumbers(currentEntry.numbers) }}</text>
            <text v-if="currentStory" class="story-chain small">{{ currentStory }}</text>
          </template>
        </template>

        <view v-if="!hasQuestion" class="quiz-empty">
          <text class="quiz-empty-title">{{ isPegMode ? '这个范围还没有可练的数字桩' : '当前范围没有可练条目' }}</text>
          <text class="quiz-empty-tip">{{ emptyTip }}</text>
          <button v-if="isPegMode" class="back-btn" @click.stop="goAddPeg">添加数字桩</button>
          <template v-else>
            <button class="back-btn" @click.stop="goAddEntry">添加数字条目</button>
            <button v-if="onlyDue && store.entries.length > 0" class="back-btn secondary" @click.stop="practiceAllEntries">练习全部 {{ store.entries.length }} 条</button>
          </template>
          <button class="back-btn secondary" @click.stop="goBack">返回</button>
        </view>
      </view>

      <view v-if="mode !== 'choice' && mode !== 'entries' && hasQuestion" class="rate-bar">
        <button class="rate-btn forgot" :disabled="!revealed" @click="onRate(false)">没想起来</button>
        <button class="rate-btn remembered" :disabled="!revealed" @click="onRate(true)">想起来了</button>
      </view>

      <view v-if="mode === 'entries' && hasQuestion" class="entry-actions">
        <template v-if="!entryChecked">
          <button class="entry-action secondary" :disabled="entryHintVisible" @click="showEntryHint">提示桩链</button>
          <button class="entry-action primary" :disabled="!entryAnswer.trim()" @click="submitEntryAnswer">提交答案</button>
        </template>
        <button v-else class="entry-action primary full" @click="advanceQuestion">
          {{ results.length >= roundLimit ? '查看本轮小结' : '下一条' }}
        </button>
      </view>
    </template>
  </view>
</template>

<script setup lang="ts">
import { ref, computed, onBeforeUnmount } from 'vue'
import { onLoad, onUnload } from '@dcloudio/uni-app'
import { useNumberMemory } from '../../../stores/useNumberMemory'
import {
  ROUND_SIZE,
  pickPegQuestion,
  pickEntryQuestion,
  summarizeRound,
  buildPegChoiceOptions,
  type PracticeMode,
  type PegRange,
} from './practice'
import { pegChainOf, chainToStory, isMobileRecallCorrect, resolveMobilePegDescription } from './peg-chain'
import { getPegSuggestion } from '@/utils/number-memory-preset'
import { openPage } from '@/utils/navigation'

const store = useNumberMemory()

const mode = ref<PracticeMode>('pegs')
const MODE_LABELS: Record<PracticeMode, string> = {
  choice: '认桩练习',
  pegs: '背桩练习',
  story: '编码复述',
  entries: '整串回忆',
}
const pegRange = ref<PegRange>('all')
const ranges = [
  { value: 'single', label: '0–9' },
  { value: 'double', label: '10–99' },
  { value: 'all', label: '全部' },
] as const

const currentPeg = ref<ReturnType<typeof pickPegQuestion>>(null)
const currentEntry = ref<ReturnType<typeof pickEntryQuestion>>(null)
const choiceOptions = ref<string[]>([])
const picked = ref('')
const revealed = ref(false)
const asked = ref<Set<string>>(new Set())
const results = ref<boolean[]>([])
const showSummary = ref(false)
const roundLimit = ref(ROUND_SIZE)
const targetEntryId = ref('')
const onlyDue = ref(false)

const entryAnswer = ref('')
const entryChecked = ref(false)
const entryCorrect = ref(false)
const entryHintVisible = ref(false)
const entryHintUsed = ref(false)
let advanceTimer: ReturnType<typeof setTimeout> | null = null

function clearAdvanceTimer() {
  if (advanceTimer) {
    clearTimeout(advanceTimer)
    advanceTimer = null
  }
}

const hasQuestion = computed(() => currentPeg.value !== null || currentEntry.value !== null)
const isPegMode = computed(() => mode.value === 'pegs' || mode.value === 'choice')
const emptyTip = computed(() => {
  if (isPegMode.value) return '先添加数字桩，或到数字记忆首页填充推荐桩。'
  if (onlyDue.value && store.entries.length > 0) return '今日到期的条目都练完了，可以添加新条目，或直接练习全部条目。'
  return '先添加一个数字条目，或到数字记忆首页填充推荐桩。'
})
const summary = computed(() => summarizeRound(results.value))
const pickedWrong = computed(() => picked.value !== '' && picked.value !== currentPeg.value?.description)
const currentPegLinks = computed(() => currentEntry.value ? pegChainOf(currentEntry.value.numbers, lookupPeg) : [])
const currentStory = computed(() => currentEntry.value
  ? (currentEntry.value.mnemonic || chainToStory(currentPegLinks.value))
  : '')
const hintLabels = computed(() => currentPegLinks.value.map(item => item.description ? item.description.split('（')[0] : item.number).join(' → '))

function lookupPeg(num: string): string | undefined {
  return resolveMobilePegDescription(num, key => store.getAssociation(key)?.description, getPegSuggestion)
}

onLoad((opt: any) => {
  store.load()
  const m = opt?.mode
  mode.value = m === 'entries' || m === 'story' || m === 'choice' ? m : 'pegs'
  if (opt?.range === 'single' || opt?.range === 'double' || opt?.range === 'all') pegRange.value = opt.range
  targetEntryId.value = typeof opt?.entryId === 'string' ? decodeURIComponent(opt.entryId) : ''
  onlyDue.value = opt?.due === '1'
  configureRoundLimit()
  nextQuestion()
})

function entryPool() {
  if (targetEntryId.value) return store.entries.filter(item => item._id === targetEntryId.value)
  if (mode.value === 'entries' && onlyDue.value) return store.dueEntries
  return store.entries
}

function configureRoundLimit() {
  if (mode.value === 'entries') {
    roundLimit.value = Math.min(ROUND_SIZE, Math.max(1, entryPool().length))
  } else if (mode.value === 'story') {
    roundLimit.value = Math.min(ROUND_SIZE, Math.max(1, store.entries.length))
  } else {
    roundLimit.value = ROUND_SIZE
  }
}

function nextQuestion() {
  clearAdvanceTimer()
  revealed.value = false
  picked.value = ''
  entryAnswer.value = ''
  entryChecked.value = false
  entryCorrect.value = false
  entryHintVisible.value = false
  entryHintUsed.value = false
  if (mode.value === 'pegs' || mode.value === 'choice') {
    currentEntry.value = null
    currentPeg.value = pickPegQuestion(store.associations, pegRange.value, asked.value)
    if (currentPeg.value) {
      asked.value.add(currentPeg.value.number)
      if (mode.value === 'choice') {
        choiceOptions.value = buildPegChoiceOptions(currentPeg.value, store.associations, pegRange.value)
      }
    }
  } else {
    currentPeg.value = null
    currentEntry.value = pickEntryQuestion(entryPool(), asked.value)
    if (currentEntry.value) asked.value.add(currentEntry.value._id)
  }
}

function onChangeRange(range: PegRange) {
  pegRange.value = range
  asked.value = new Set()
  nextQuestion()
}

function pickChoice(desc: string) {
  if (!currentPeg.value || picked.value) return
  picked.value = desc
  const ok = desc === currentPeg.value.description
  store.rateAssociation(currentPeg.value.number, ok)
  results.value.push(ok)
  uni.vibrateShort?.({ type: ok ? 'light' : 'medium' })
  clearAdvanceTimer()
  if (ok) {
    advanceTimer = setTimeout(() => {
      advanceTimer = null
      advanceQuestion()
    }, 500)
  }
}

function choiceClassOf(desc: string): string {
  if (!picked.value) return ''
  if (desc === currentPeg.value?.description) return 'correct'
  if (desc === picked.value) return 'wrong'
  return 'dim'
}

function advanceQuestion() {
  if (results.value.length >= roundLimit.value) showSummary.value = true
  else nextQuestion()
}

function onRate(remembered: boolean) {
  if (!revealed.value) return
  if (currentPeg.value) store.rateAssociation(currentPeg.value.number, remembered)
  else if (currentEntry.value) store.rateEntry(currentEntry.value._id, remembered)
  results.value.push(remembered)
  uni.vibrateShort?.({ type: remembered ? 'light' : 'medium' })
  advanceQuestion()
}

function showEntryHint() {
  if (entryChecked.value || entryHintVisible.value) return
  entryHintVisible.value = true
  entryHintUsed.value = true
}

function submitEntryAnswer() {
  const entry = currentEntry.value
  if (!entry || entryChecked.value || !entryAnswer.value.trim()) return
  entryChecked.value = true
  entryCorrect.value = isMobileRecallCorrect(entry.numbers, entryAnswer.value)
  const remembered = entryCorrect.value && !entryHintUsed.value
  store.rateEntry(entry._id, remembered)
  results.value.push(remembered)
  uni.vibrateShort?.({ type: entryCorrect.value ? 'light' : 'medium' })
}

function restartRound() {
  results.value = []
  asked.value = new Set()
  showSummary.value = false
  configureRoundLimit()
  nextQuestion()
}

function goBack() { clearAdvanceTimer(); uni.navigateBack() }
onUnload(clearAdvanceTimer)
onBeforeUnmount(clearAdvanceTimer)
function goAddEntry() { void openPage('/subPackages/pages-memory/number-memory/entry-edit') }
function goAddPeg() { void openPage('/subPackages/pages-memory/number-memory/peg-edit') }
function practiceAllEntries() {
  onlyDue.value = false
  configureRoundLimit()
  nextQuestion()
}
function formatNumbers(nums: string): string { return nums.replace(/(\d{4})(?=\d)/g, '$1 ') }
</script>

<style scoped>
.page { min-height: 100vh; padding-bottom: 40rpx; }
.quiz-head { background: var(--sr-primary); padding: 50rpx 36rpx 32rpx; display: flex; align-items: center; justify-content: space-between; }
.quiz-mode { font-size: 34rpx; font-weight: 600; color: var(--sr-on-primary); }
.quiz-progress { font-size: 24rpx; color: var(--sr-on-primary); }
.range-bar { display: flex; justify-content: center; gap: 16rpx; padding: 20rpx; }
.range-chip { padding: 10rpx 28rpx; background: var(--sr-card); border-radius: 28rpx; font-size: 24rpx; color: var(--sr-text-2); }
.range-chip.active { background: var(--sr-primary); color: var(--sr-on-primary); }

.quiz-card { margin: 16rpx 24rpx; background: var(--sr-card); border-radius: 20rpx; padding: 48rpx 32rpx; min-height: 380rpx; box-sizing: border-box; display: flex; flex-direction: column; align-items: center; justify-content: center; }
.peg-number { font-size: 92rpx; font-weight: 700; color: var(--sr-primary); font-family: 'Courier New', monospace; }
.peg-cover { margin-top: 36rpx; padding: 36rpx 44rpx; border-radius: 16rpx; background: var(--sr-primary-bg); border: 1rpx dashed var(--sr-primary); }
.peg-cover-hint { font-size: 25rpx; color: var(--sr-text-2); }
.peg-image { width: 320rpx; height: 240rpx; margin-top: 24rpx; border-radius: 12rpx; background: var(--sr-card-2); }
.peg-answer { margin-top: 28rpx; font-size: 32rpx; color: var(--sr-text-strong); line-height: 1.7; text-align: center; }
.entry-label { font-size: 36rpx; font-weight: 600; color: var(--sr-text-strong); text-align: center; }
.entry-answer { margin-top: 24rpx; font-size: 46rpx; font-weight: 600; color: var(--sr-primary); font-family: 'Courier New', monospace; letter-spacing: 4rpx; word-break: break-all; text-align: center; }

.recall-prompt { margin-top: 16rpx; min-height: 36rpx; font-size: 24rpx; color: var(--sr-text-2); }
.entry-recall-input { box-sizing: border-box; width: 100%; margin-top: 28rpx; height: 96rpx; padding: 0 24rpx; border-radius: 14rpx; background: var(--sr-card-2); border: 2rpx solid var(--sr-primary); color: var(--sr-text-strong); font-size: 36rpx; text-align: center; }
.entry-hint-box { margin-top: 24rpx; width: 100%; padding: 20rpx; border-radius: 12rpx; background: var(--sr-primary-bg); box-sizing: border-box; }
.hint-title { display: block; font-size: 22rpx; color: var(--sr-primary); }
.hint-content { display: block; margin-top: 8rpx; font-size: 26rpx; color: var(--sr-text-strong); line-height: 1.6; }
.entry-feedback { width: 100%; margin-top: 24rpx; padding: 24rpx; box-sizing: border-box; border-radius: 14rpx; background: var(--sr-card-2); border-left: 6rpx solid #d4564e; }
.entry-feedback.correct { border-left-color: var(--sr-primary); }
.feedback-title { display: block; text-align: center; font-size: 28rpx; font-weight: 600; color: var(--sr-text-strong); }

.rate-bar, .entry-actions { display: flex; gap: 18rpx; padding: 24rpx; }
.rate-btn, .entry-action { flex: 1; height: 88rpx; line-height: 88rpx; border-radius: 44rpx; font-size: 28rpx; border: none; margin: 0; }
.rate-btn[disabled], .entry-action[disabled] { opacity: 0.45; }
.rate-btn.forgot, .entry-action.secondary { background: var(--sr-card-2); color: var(--sr-text-2); }
.rate-btn.remembered, .entry-action.primary { background: var(--sr-primary); color: var(--sr-on-primary); }
.entry-action.full { flex: 1; }

.quiz-empty { text-align: center; }
.quiz-empty-title { font-size: 28rpx; color: var(--sr-text-strong); display: block; line-height: 1.5; }
.quiz-empty-tip { font-size: 24rpx; color: var(--sr-text-3); display: block; margin-top: 12rpx; line-height: 1.6; }
.back-btn { margin-top: 30rpx; width: 100%; height: 84rpx; line-height: 84rpx; border-radius: 42rpx; background: var(--sr-primary); color: var(--sr-on-primary); font-size: 28rpx; border: none; }
.back-btn.secondary { margin-top: 18rpx; background: var(--sr-card-2); color: var(--sr-text); }

.summary { min-height: 100vh; display: flex; flex-direction: column; align-items: center; justify-content: center; padding: 40rpx; box-sizing: border-box; }
.summary-kicker { font-size: 24rpx; color: var(--sr-primary); }
.summary-title { font-size: 38rpx; font-weight: 600; color: var(--sr-text-strong); margin: 12rpx 0 40rpx; }
.summary-stats { display: flex; gap: 32rpx; margin-bottom: 56rpx; }
.summary-stat { width: 210rpx; background: var(--sr-card); border-radius: 20rpx; padding: 30rpx 0; display: flex; flex-direction: column; align-items: center; }
.summary-num { font-size: 54rpx; font-weight: 700; }
.summary-stat.remembered .summary-num { color: var(--sr-primary); }
.summary-stat.forgotten .summary-num { color: #d4564e; }
.summary-label { font-size: 24rpx; color: var(--sr-text-2); margin-top: 8rpx; }
.summary-btn { width: 100%; height: 88rpx; line-height: 88rpx; border-radius: 44rpx; font-size: 28rpx; border: none; margin: 0 0 20rpx; }
.summary-btn.primary { background: var(--sr-primary); color: var(--sr-on-primary); }
.summary-btn.secondary { background: var(--sr-card); color: var(--sr-text-2); }

.choice-card { margin: 12rpx 24rpx 0; background: var(--sr-card); border-radius: 20rpx; padding: 48rpx 32rpx; display: flex; flex-direction: column; align-items: center; }
.choice-hint { margin-top: 16rpx; font-size: 26rpx; color: var(--sr-text-2); }
.choice-list { margin: 24rpx; display: flex; flex-direction: column; gap: 16rpx; }
.choice-item { background: var(--sr-card); border-radius: 16rpx; padding: 24rpx 32rpx; border: 2rpx solid transparent; }
.choice-item.correct { border-color: var(--sr-primary); }
.choice-item.wrong { border-color: #d4564e; }
.choice-item.dim { opacity: 0.5; }
.choice-text { font-size: 28rpx; color: var(--sr-text-strong); line-height: 1.5; }
.next-btn { margin: 0 24rpx; width: calc(100% - 48rpx); }

.story-numbers { font-size: 48rpx; font-weight: 600; color: var(--sr-primary); font-family: 'Courier New', monospace; letter-spacing: 4rpx; text-align: center; word-break: break-all; }
.story-chain { margin-top: 28rpx; font-size: 28rpx; color: var(--sr-text-strong); line-height: 1.8; text-align: center; display: block; }
.story-chain.small { font-size: 24rpx; color: var(--sr-text-2); }
.story-entry-title { margin-top: 20rpx; font-size: 24rpx; color: var(--sr-text-3); display: block; }
</style>
