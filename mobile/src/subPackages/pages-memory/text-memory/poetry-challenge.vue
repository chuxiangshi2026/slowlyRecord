<template>
  <view class="challenge-page" :class="themeClass">
    <view class="poem-head">
      <text class="poem-title">{{ article?.title || '诗词闯关' }}</text>
      <text v-if="article?.author" class="poem-author">{{ article.author }}</text>
    </view>

    <TextPracticeNav v-if="article" :article-id="article._id" current="poetry-challenge" />

    <view v-if="!article && loaded" class="empty-card">
      <text class="empty-title">内容不存在或已删除</text>
      <button class="primary-btn" @click="goBack">返回</button>
    </view>

    <view v-else-if="article && !supported" class="empty-card">
      <text class="empty-title">这篇内容可切分的句子太少</text>
      <text class="empty-sub">试试五言/七言诗词，或先用遮挡背诵</text>
      <button class="primary-btn" @click="goRecall">去遮挡背诵</button>
      <button class="ghost-btn" @click="goBack">返回</button>
    </view>

    <view v-else-if="article" class="body-wrap">
      <view v-if="phase === 'play'" class="play-wrap">
        <view class="top-row">
          <view class="mode-switch">
            <view v-if="choices.length > 0" class="mode-item" :class="{ on: mode === 'choice' }" @click="setMode('choice')">诗句选择</view>
            <view v-if="puzzles.length > 0" class="mode-item" :class="{ on: mode === 'puzzle' }" @click="setMode('puzzle')">点字成句</view>
          </view>
          <text class="streak-text">{{ totalCount > 0 ? `${qIndex + 1}/${totalCount}` : '' }} · 连对 {{ stats.streak }}</text>
        </view>
        <view class="progress-track"><view class="progress-fill" :style="{ width: progressPercent + '%' }"></view></view>

        <template v-if="mode === 'choice' && currentChoice">
          <view class="q-card">
            <text class="q-label">{{ currentChoice.promptLabel }}</text>
            <text class="q-prompt">{{ currentChoice.prompt }}</text>
          </view>

          <view class="option-list">
            <view
              v-for="(opt, i) in currentChoice.options"
              :key="i"
              class="opt-card"
              :class="optionClass(i)"
              @click="pickOption(i)"
            >
              <text class="opt-letter">{{ letters[i] }}</text>
              <text class="opt-text">{{ opt }}</text>
              <text v-if="pickedIndex !== null && i === currentChoice.answerIndex" class="opt-mark">✓</text>
              <text v-else-if="pickedIndex === i" class="opt-mark wrong">✗</text>
            </view>
          </view>

          <view v-if="pickedIndex !== null" class="feedback-box" :class="pickedIndex === currentChoice.answerIndex ? 'ok' : 'bad'">
            <text class="feedback-title">{{ pickedIndex === currentChoice.answerIndex ? '🎉 答对啦！' : '正确答案' }}</text>
            <text class="feedback-text">{{ currentChoice.answer }}</text>
            <button class="primary-btn" @click="nextQuestion">{{ isLastQuestion ? '查看成绩 ›' : '下一题 ›' }}</button>
          </view>
        </template>

        <template v-else-if="mode === 'puzzle' && currentPuzzle">
          <view class="q-card puzzle-head">
            <view class="puzzle-head-row">
              <text class="q-label">点选下方字块，按顺序拼出诗句</text>
              <view class="mini-actions">
                <text class="mini-btn" @click="applyHint">提示</text>
                <text class="mini-btn" @click="resetPuzzle">重排</text>
              </view>
            </view>
            <view class="slot-row">
              <view
                v-for="(slot, si) in slots"
                :key="si"
                class="char-slot"
                :class="{ filled: !!slot, correct: puzzleResult === 'correct', wrong: puzzleResult === 'wrong' }"
                @click="removeSlot(si)"
              >{{ slot ? slot.char : '' }}</view>
            </view>
          </view>

          <view class="tile-grid">
            <view
              v-for="tile in currentPuzzle.pool"
              :key="tile.id"
              class="tile-btn"
              :class="{ used: isTileUsed(tile.id) }"
              @click="pickTile(tile)"
            >{{ tile.char }}</view>
          </view>

          <view v-if="puzzleResult" class="feedback-box" :class="puzzleResult === 'correct' ? 'ok' : 'bad'">
            <text class="feedback-title">{{ puzzleResult === 'correct' ? '🎉 拼对啦！' : '还差一点点' }}</text>
            <text class="feedback-text">{{ currentPuzzle.answerChars.join('') }}</text>
            <view class="feedback-actions">
              <button v-if="puzzleResult === 'wrong'" class="ghost-btn small" @click="resetPuzzle">重排再试</button>
              <button class="primary-btn small" @click="nextQuestion">{{ isLastQuestion ? '查看成绩 ›' : '下一句 ›' }}</button>
            </view>
          </view>
        </template>
      </view>

      <view v-else class="summary-card">
        <text class="sum-emoji">{{ stars >= 2 ? '🏆' : '💪' }}</text>
        <text class="sum-title">本轮挑战完成</text>
        <text class="sum-stars">{{ '★'.repeat(stars) }}{{ '☆'.repeat(3 - stars) }}</text>
        <view class="sum-stats">
          <view class="sum-stat"><text class="sum-num">{{ stats.correct }}/{{ totalCount }}</text><text class="sum-label">答对</text></view>
          <view class="sum-stat"><text class="sum-num">{{ accuracy }}%</text><text class="sum-label">正确率</text></view>
          <view class="sum-stat"><text class="sum-num">{{ stats.bestStreak }}</text><text class="sum-label">最高连对</text></view>
        </view>
        <view class="rate-row">
          <button class="ghost-btn rate-btn" :disabled="rating" @click="onRate(false)">还需巩固</button>
          <button class="primary-btn rate-btn" :disabled="rating" @click="onRate(true)">记住了</button>
        </view>
        <button class="ghost-btn" @click="resetRound">再来一轮</button>
      </view>
    </view>
  </view>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, reactive, ref } from 'vue'
import { onLoad, onUnload } from '@dcloudio/uni-app'
import { useTextMemory } from '@/stores/useTextMemory'
import type { MobileTextArticle } from '@/stores/useUtils/types'
import TextPracticeNav from './components/TextPracticeNav.vue'
import {
  buildChoiceQuestions,
  buildPuzzleItems,
  challengeStars,
  type ChoiceQuestion,
  type PoolTile,
  type PuzzleItem,
} from './poetry-challenge'

const store = useTextMemory()
const article = ref<MobileTextArticle | null>(null)
const loaded = ref(false)
const mode = ref<'choice' | 'puzzle'>('choice')
const phase = ref<'play' | 'done'>('play')
const choices = ref<ChoiceQuestion[]>([])
const puzzles = ref<PuzzleItem[]>([])
const qIndex = ref(0)
const pickedIndex = ref<number | null>(null)
const slots = ref<Array<{ tileId: number; char: string } | null>>([])
const puzzleResult = ref<'correct' | 'wrong' | null>(null)
const hintCount = ref(0)
const rating = ref(false)
const letters = ['A', 'B', 'C', 'D']
const stats = reactive({ correct: 0, streak: 0, bestStreak: 0 })
let backTimer: ReturnType<typeof setTimeout> | null = null

function clearBackTimer() {
  if (backTimer) {
    clearTimeout(backTimer)
    backTimer = null
  }
}

const ROUND_SIZE = 8
const currentListLength = computed(() => mode.value === 'choice' ? choices.value.length : puzzles.value.length)
const totalCount = computed(() => Math.min(ROUND_SIZE, currentListLength.value))
const currentChoice = computed(() => choices.value[qIndex.value] || null)
const currentPuzzle = computed(() => puzzles.value[qIndex.value] || null)
const isLastQuestion = computed(() => qIndex.value >= totalCount.value - 1)
const progressPercent = computed(() => totalCount.value > 0 ? Math.round((qIndex.value / totalCount.value) * 100) : 0)
const supported = computed(() => currentListLength.value > 0 || choices.value.length > 0 || puzzles.value.length > 0)
const stars = computed(() => challengeStars(stats.correct, totalCount.value, hintCount.value))
const accuracy = computed(() => totalCount.value > 0 ? Math.round((stats.correct / totalCount.value) * 100) : 0)

onLoad((opt: any) => {
  store.load()
  const id = opt?.id ? decodeURIComponent(opt.id) : ''
  article.value = store.articles.find(a => a._id === id) || null
  loaded.value = true
  if (article.value) startRound()
})

function startRound() {
  const content = article.value?.content || ''
  choices.value = buildChoiceQuestions(content, ROUND_SIZE)
  puzzles.value = buildPuzzleItems(content, ROUND_SIZE)
  if (mode.value === 'choice' && choices.value.length === 0 && puzzles.value.length > 0) mode.value = 'puzzle'
  resetRound()
}

function resetRound() {
  clearBackTimer()
  qIndex.value = 0
  phase.value = 'play'
  hintCount.value = 0
  rating.value = false
  stats.correct = 0
  stats.streak = 0
  stats.bestStreak = 0
  resetQuestionState()
}

function resetQuestionState() {
  pickedIndex.value = null
  puzzleResult.value = null
  slots.value = currentPuzzle.value ? currentPuzzle.value.answerChars.map(() => null) : []
}

function setMode(next: 'choice' | 'puzzle') {
  if (mode.value === next) return
  if (mode.value === 'puzzle' && puzzles.value.length === 0) return
  if (next === 'choice' && choices.value.length === 0) return
  mode.value = next
  resetRound()
}

function recordAnswer(isRight: boolean) {
  if (isRight) {
    stats.correct++
    stats.streak++
    stats.bestStreak = Math.max(stats.bestStreak, stats.streak)
    try { uni.vibrateShort?.({ type: 'light' }) } catch { /* 忽略 */ }
  } else {
    stats.streak = 0
    try { uni.vibrateShort?.({ type: 'medium' }) } catch { /* 忽略 */ }
  }
}

function pickOption(index: number) {
  if (!currentChoice.value || pickedIndex.value !== null) return
  pickedIndex.value = index
  recordAnswer(index === currentChoice.value.answerIndex)
}

function optionClass(index: number): string {
  if (!currentChoice.value || pickedIndex.value === null) return ''
  if (index === currentChoice.value.answerIndex) return 'correct'
  if (index === pickedIndex.value) return 'wrong'
  return 'dim'
}

function isTileUsed(tileId: number): boolean {
  return slots.value.some(s => s?.tileId === tileId)
}

function evaluatePuzzle() {
  if (!currentPuzzle.value || slots.value.some(s => s === null)) return
  const text = slots.value.map(s => s!.char).join('')
  const right = text === currentPuzzle.value.answerChars.join('')
  puzzleResult.value = right ? 'correct' : 'wrong'
  recordAnswer(right)
}

function pickTile(tile: PoolTile) {
  if (puzzleResult.value === 'correct' || isTileUsed(tile.id)) return
  const emptyIndex = slots.value.findIndex(s => s === null)
  if (emptyIndex < 0) return
  slots.value[emptyIndex] = { tileId: tile.id, char: tile.char }
  evaluatePuzzle()
}

function removeSlot(index: number) {
  if (puzzleResult.value === 'correct' || !slots.value[index]) return
  slots.value[index] = null
  if (puzzleResult.value === 'wrong') puzzleResult.value = null
}

function resetPuzzle() {
  puzzleResult.value = null
  slots.value = currentPuzzle.value ? currentPuzzle.value.answerChars.map(() => null) : []
}

function applyHint() {
  if (!currentPuzzle.value || puzzleResult.value === 'correct') return
  const answerChars = currentPuzzle.value.answerChars
  for (let i = 0; i < answerChars.length; i++) {
    if (slots.value[i]?.char === answerChars[i]) continue
    const expected = answerChars[i]
    slots.value[i] = null
    const usedIds = new Set(slots.value.filter(Boolean).map(s => s!.tileId))
    let tile = currentPuzzle.value.pool.find(t => t.char === expected && !usedIds.has(t.id))
    if (!tile) {
      // 目标字块正被占在其它错误槽位（如答案 ABC 填成 BAC 时 A 在槽 1）：从错误槽位移入当前槽
      const donorIndex = slots.value.findIndex((s, j) => j !== i && !!s && s.char === expected && s.char !== answerChars[j])
      if (donorIndex >= 0) {
        const donorId = slots.value[donorIndex]!.tileId
        tile = currentPuzzle.value.pool.find(t => t.id === donorId)
        slots.value[donorIndex] = null
      }
    }
    if (tile) {
      slots.value[i] = { tileId: tile.id, char: tile.char }
      hintCount.value++
    }
    puzzleResult.value = null
    break
  }
  evaluatePuzzle()
}

function nextQuestion() {
  if (isLastQuestion.value) {
    phase.value = 'done'
    return
  }
  qIndex.value++
  resetQuestionState()
}

function onRate(remembered: boolean) {
  if (rating.value || !article.value) return
  rating.value = true
  store.rateArticle(article.value._id, remembered)
  uni.showToast({ title: remembered ? '已记录掌握' : '下次继续巩固', icon: 'none' })
  clearBackTimer()
  backTimer = setTimeout(() => {
    backTimer = null
    uni.navigateBack()
  }, 500)
}

function goRecall() {
  clearBackTimer()
  if (!article.value) return
  uni.redirectTo({ url: `/subPackages/pages-memory/text-memory/recall?id=${encodeURIComponent(article.value._id)}` })
}

function goBack() {
  clearBackTimer()
  uni.navigateBack()
}

onUnload(clearBackTimer)
onBeforeUnmount(clearBackTimer)
</script>

<style scoped>
.challenge-page { min-height: 100vh; box-sizing: border-box; padding-bottom: calc(40rpx + env(safe-area-inset-bottom)); }
.poem-head { background: var(--sr-primary); padding: 44rpx 36rpx 28rpx; }
.poem-title { display: block; font-size: 36rpx; font-weight: 700; color: var(--sr-on-primary); }
.poem-author { display: block; margin-top: 8rpx; font-size: 24rpx; color: var(--sr-on-primary); }
.body-wrap { padding: 24rpx; }
.top-row { display: flex; align-items: center; justify-content: space-between; margin-bottom: 16rpx; }
.mode-switch { display: flex; gap: 8rpx; background: var(--sr-card); padding: 6rpx; border-radius: 30rpx; box-shadow: var(--sr-shadow); }
.mode-item { padding: 10rpx 24rpx; border-radius: 24rpx; font-size: 25rpx; color: var(--sr-text-2); }
.mode-item.on { background: var(--sr-primary); color: var(--sr-on-primary); font-weight: 600; }
.streak-text { font-size: 23rpx; color: var(--sr-text-2); }
.progress-track { height: 10rpx; border-radius: 6rpx; background: var(--sr-card); overflow: hidden; margin-bottom: 24rpx; }
.progress-fill { height: 100%; background: var(--sr-primary); transition: width .25s ease; }

.q-card { background: var(--sr-card); border-radius: 24rpx; padding: 34rpx 30rpx; box-shadow: var(--sr-shadow); margin-bottom: 24rpx; }
.q-label { display: block; font-size: 24rpx; color: var(--sr-text-3); margin-bottom: 18rpx; }
.q-prompt { display: block; font-size: 44rpx; font-weight: 700; line-height: 1.5; color: var(--sr-text-strong); letter-spacing: 4rpx; }

.option-list { display: flex; flex-direction: column; gap: 18rpx; }
.opt-card { display: flex; align-items: center; gap: 20rpx; padding: 26rpx 28rpx; border: 2rpx solid var(--sr-border); border-radius: 20rpx; background: var(--sr-card); }
.opt-card.correct { border-color: var(--sr-primary); background: var(--sr-primary-bg); }
.opt-card.wrong { border-color: #d95f59; background: rgba(217,95,89,.08); }
.opt-card.dim { opacity: .55; }
.opt-letter { width: 48rpx; height: 48rpx; line-height: 48rpx; text-align: center; border-radius: 50%; background: var(--sr-card-2); color: var(--sr-primary); font-weight: 700; flex-shrink: 0; }
.opt-text { flex: 1; font-size: 31rpx; color: var(--sr-text-strong); letter-spacing: 2rpx; }
.opt-mark { font-size: 32rpx; font-weight: 700; color: var(--sr-primary); }
.opt-mark.wrong { color: #d95f59; }

.puzzle-head-row { display: flex; align-items: center; justify-content: space-between; margin-bottom: 24rpx; }
.puzzle-head-row .q-label { margin-bottom: 0; }
.mini-actions { display: flex; gap: 20rpx; }
.mini-btn { font-size: 24rpx; color: var(--sr-primary); padding: 4rpx 10rpx; }
.slot-row { display: flex; flex-wrap: wrap; gap: 12rpx; justify-content: center; }
.char-slot { width: 76rpx; height: 84rpx; line-height: 84rpx; text-align: center; font-size: 40rpx; font-weight: 600; border-radius: 14rpx; background: var(--sr-card-2); border-bottom: 4rpx solid var(--sr-border); color: var(--sr-text-strong); box-sizing: border-box; }
.char-slot.filled { border-bottom-color: var(--sr-primary); }
.char-slot.correct { background: var(--sr-primary-bg); color: var(--sr-primary); }
.char-slot.wrong { border-bottom-color: #d95f59; color: #d95f59; }
.tile-grid { display: flex; flex-wrap: wrap; gap: 18rpx; justify-content: center; padding: 10rpx 0 26rpx; }
.tile-btn { width: 86rpx; height: 92rpx; line-height: 92rpx; text-align: center; font-size: 42rpx; border-radius: 16rpx; background: var(--sr-card); color: var(--sr-text-strong); box-shadow: var(--sr-shadow); border: 2rpx solid var(--sr-border); }
.tile-btn.used { opacity: .16; box-shadow: none; }

.feedback-box { margin-top: 24rpx; padding: 26rpx 28rpx; border-radius: 20rpx; background: var(--sr-card); }
.feedback-box.ok { background: var(--sr-primary-bg); }
.feedback-box.bad { border: 2rpx solid rgba(217,95,89,.4); }
.feedback-title { display: block; font-size: 28rpx; font-weight: 700; color: var(--sr-primary); }
.feedback-box.bad .feedback-title { color: #d95f59; }
.feedback-text { display: block; margin-top: 10rpx; font-size: 30rpx; color: var(--sr-text-strong); }
.feedback-actions { display: flex; gap: 16rpx; margin-top: 20rpx; }
.feedback-actions button { flex: 1; margin-top: 0 !important; }
.feedback-box .primary-btn { margin-top: 20rpx; }

.primary-btn, .ghost-btn { min-height: 84rpx; line-height: 84rpx; border-radius: 42rpx; font-size: 28rpx; font-weight: 600; margin-top: 20rpx; }
.primary-btn { background: var(--sr-primary); color: var(--sr-on-primary); }
.ghost-btn { background: var(--sr-card); color: var(--sr-primary); border: 2rpx solid var(--sr-primary); }
.primary-btn::after, .ghost-btn::after { border: none; }
.primary-btn.small, .ghost-btn.small { flex: 1; min-height: 72rpx; line-height: 72rpx; font-size: 26rpx; }

.summary-card, .empty-card { margin: 24rpx; padding: 40rpx 30rpx; border-radius: 24rpx; background: var(--sr-card); box-shadow: var(--sr-shadow); text-align: center; }
.empty-card { margin-top: 40rpx; }
.empty-title { display: block; font-size: 30rpx; font-weight: 600; color: var(--sr-text-strong); }
.empty-sub { display: block; margin-top: 12rpx; font-size: 24rpx; color: var(--sr-text-2); }
.sum-emoji { display: block; font-size: 72rpx; }
.sum-title { display: block; margin-top: 12rpx; font-size: 34rpx; font-weight: 700; color: var(--sr-text-strong); }
.sum-stars { display: block; margin-top: 14rpx; font-size: 50rpx; color: #c58a12; letter-spacing: 8rpx; }
.sum-stats { display: grid; grid-template-columns: repeat(3, 1fr); gap: 14rpx; margin: 28rpx 0; }
.sum-num { display: block; font-size: 32rpx; font-weight: 700; color: var(--sr-primary); }
.sum-label { display: block; margin-top: 4rpx; font-size: 22rpx; color: var(--sr-text-3); }
.rate-row { display: flex; gap: 18rpx; }
.rate-btn { flex: 1; }
</style>
