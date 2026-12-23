<template>
  <view class="practice-page" :class="themeClass">
    <AppBackground />
    <!-- 顶部进度 -->
    <view class="header">
      <text class="title">{{ modeTitle }}</text>
      <view class="stats">
        <text class="stat correct">✓ {{ correctCount }}</text>
        <text class="stat wrong">✗ {{ wrongCount }}</text>
      </view>
    </view>
    <view class="progress-track">
      <view class="progress-fill" :style="{ width: progressPercent + '%' }"></view>
    </view>

    <view v-if="isMissionReview && !loadError" class="mission-banner">
      已导入完整知识包（{{ store.getTotalCount(packId) }} 条），本次只复习任务关联的 {{ sessionItems.length || 3 }} 张卡，作答计入正常记忆进度。
    </view>

    <!-- 答题区 -->
    <view v-if="currentItem && !finished && !loadError" class="quiz">
      <!-- 拼答案模式（答案 token 数 2~8 时点选，否则回退翻卡自评） -->
      <template v-if="mode === 'spell' && !spellFallback">
        <view class="choice-prompt">
          <text class="q-label">按顺序点选碎片拼出答案</text>
          <text class="q-text">{{ currentItem.question }}</text>
          <text v-if="extrasText" class="q-extras">{{ extrasText }}</text>
        </view>

        <!-- 答题区：已点碎片序列，点按可撤回 -->
        <view
          class="spell-answer"
          :class="{ correct: spellDone && spellCorrect, wrong: spellDone && !spellCorrect }"
        >
          <view
            v-for="(tile, idx) in spellPlaced"
            :key="tile.id"
            class="spell-placed"
            @click="recallTile(idx)"
          >
            <text class="spell-placed-text">{{ tile.text }}</text>
          </view>
          <text v-if="spellPlaced.length === 0" class="spell-placeholder">点击下方碎片开始拼答案</text>
        </view>

        <!-- 判分反馈 -->
        <view v-if="spellDone" class="spell-feedback">
          <text v-if="spellCorrect" class="feedback-text ok">✓ 拼对了</text>
          <text v-else class="feedback-text bad">✗ 正确答案：{{ currentItem.answer }}</text>
        </view>

        <!-- 碎片格子区 -->
        <view class="spell-pool">
          <view
            v-for="tile in spellTiles"
            :key="tile.id"
            v-show="!tile.used"
            class="spell-tile"
            @click="pickTile(tile)"
          >
            <text class="spell-tile-text">{{ tile.text }}</text>
          </view>
        </view>

        <button v-if="spellDone" class="btn-next" @click="nextQuestion">下一题</button>
      </template>

      <!-- 翻卡模式（含拼答案回退条目） -->
      <template v-else-if="mode === 'flip' || spellFallback">
        <view class="flip-card" @click="reveal">
          <template v-if="!revealed">
            <text class="q-label">问题</text>
            <text class="q-text">{{ currentItem.question }}</text>
            <text v-if="extrasText" class="q-extras">{{ extrasText }}</text>
            <text class="flip-hint">点击查看答案</text>
          </template>
          <template v-else>
            <text class="q-label">{{ currentItem.question }}</text>
            <text class="a-text">{{ currentItem.answer }}</text>
            <image
              v-if="currentItem.image"
              class="formula-img"
              :src="formulaImageSrc(currentItem.image)"
              mode="widthFix"
            />
          </template>
        </view>

        <view v-if="revealed" class="flip-actions">
          <button class="btn-forget" @click="mark(false)">没记住</button>
          <button class="btn-remember" @click="mark(true)">记住了</button>
        </view>
        <text v-if="spellFallback" class="fallback-tip">该答案过长或过短，已切换为翻卡自评</text>
      </template>

      <!-- 四选一模式 -->
      <template v-else>
        <view class="choice-prompt">
          <text class="q-label">选择正确答案</text>
          <text class="q-text">{{ currentItem.question }}</text>
          <text v-if="extrasText" class="q-extras">{{ extrasText }}</text>
        </view>

        <view class="choice-options">
          <view
            v-for="(opt, idx) in options"
            :key="idx"
            class="choice-card"
            :class="choiceClass(idx)"
            @click="choose(idx)"
          >
            <text class="choice-text">{{ opt }}</text>
          </view>
        </view>

        <!-- 答题后才显示公式图：提问阶段展示会直接泄露正确答案 -->
        <image
          v-if="answered && currentItem.image"
          class="formula-img"
          :src="formulaImageSrc(currentItem.image)"
          mode="widthFix"
        />

        <button v-if="answered" class="btn-next" @click="nextQuestion">下一题</button>
      </template>

      <button
        v-if="PHYSICS_LAB_ENABLED && buildScienceAdventureUrl(currentItem?.simulationId)"
        class="btn-lab"
        @click="goCircuitQuiz(currentItem?.simulationId)"
      >⚡ 练一练</button>
    </view>

    <!-- 完成页 -->
    <view v-if="finished && !loadError" class="result">
      <text class="result-icon">{{ correctCount >= wrongCount ? '🎉' : '💪' }}</text>
      <text class="result-title">{{ isMissionReview ? '任务复习完成' : '本轮完成' }}</text>
      <view class="result-stats">
        <text class="result-num correct">{{ correctCount }}</text>
        <text class="result-label">答对</text>
        <text class="result-num wrong">{{ wrongCount }}</text>
        <text class="result-label">答错</text>
      </view>
      <text class="result-encourage">{{ encourageText }}</text>
      <view v-if="isMissionReview" class="result-guides">
        <button class="btn-guide" :disabled="sharing" @click="handleMissionShare">分享任务结果</button>
        <button class="btn-restart mission-home-btn" @click="goHome">返回首页</button>
        <view class="mission-minor">
          <button class="btn-back" @click="restart">再练一轮</button>
          <button class="btn-back" @click="goPackDetail">查看完整知识包</button>
        </view>
      </view>
      <template v-else>
        <view class="result-guides">
          <button v-if="nextPack" class="btn-guide" @click="goNextPack">📦 接着学：{{ nextPack.name }}</button>
          <button v-else class="btn-guide" @click="goReview">📚 去复习单词</button>
        </view>
        <button class="btn-restart" @click="restart">再来一轮</button>
        <button class="btn-back" @click="goBack">返回详情</button>
      </template>
    </view>

    <!-- 异常出口 -->
    <view v-if="loadError" class="result">
      <text class="result-icon">📭</text>
      <text class="result-title">{{ loadError }}</text>
      <view class="result-guides">
        <button class="btn-guide" @click="goPackDetail">返回知识包</button>
      </view>
      <button class="btn-back" @click="goHome">返回首页</button>
    </view>

    <!-- #ifdef MP-WEIXIN || MP-TOUTIAO -->
    <canvas
      type="2d"
      id="missionShareCanvas"
      class="share-canvas"
      :style="{ width: LAB_CARD_WIDTH + 'px', height: LAB_CARD_HEIGHT + 'px' }"
    />
    <SharePreview v-model="shareVisible" :image="shareImage" />
    <!-- #endif -->
  </view>
</template>

<script setup lang="ts">
import { goReview as openReviewPage } from '@/utils/navigation'
import { ref, computed, getCurrentInstance } from 'vue'
import { onLoad, onShow } from '@dcloudio/uni-app'
import { useKnowledgeMemory, normalizeAnswer } from './useKnowledgeMemory'
import './knowledge-pack-data'
import { formulaImageSrc } from './utils/knowledge-image'
import { tokenizeAnswer, type AnswerTile } from '@/utils/answer-tokens'
import { getEncourageText } from '@/utils/encourage'
import { vibrateOnJudge } from '@/utils/practice-feedback'
import { getPackDisplayCategory } from './utils/pack-category'
import { getProgressDoc } from '@/utils/knowledge-memory-db'
import { isRemembered } from '@/utils/knowledge-memory-srs'
import type { KnowledgeItem, KnowledgePackInfo } from '@/stores/useUtils/types'
import { PHYSICS_LAB_ENABLED } from '@/utils/feature-flags'
import { buildScienceAdventureUrl } from './utils/science-adventure-core'
import { CIRCUIT_BASIC_STEPS } from './utils/physics/circuit-missions'
import SharePreview from '@/components/SharePreview.vue'
import { renderCanvasCard } from '@/utils/share-card-canvas'
import { buildLabMissionShareInfo, drawLabMissionCard, LAB_CARD_WIDTH, LAB_CARD_HEIGHT } from '@/utils/lab-share-card'
import { trackEvent } from '@/utils/stats'

const SESSION_SIZE = 10
const MISSION_SESSION_SIZE = 3
/** 拼答案长度闸：token 数 2~8 才点选，其余回退翻卡自评 */
const MIN_SPELL_TOKENS = 2
const MAX_SPELL_TOKENS = 8

const instance = getCurrentInstance()
const store = useKnowledgeMemory()
const packId = ref('')
const mode = ref<'flip' | 'choice' | 'spell'>('flip')
const missionId = ref('')
const rawItemIds = ref<string[]>([])
const validItemIds = ref<string[]>([])
const loadError = ref('')
const shareImage = ref('')
const shareVisible = ref(false)
const sharing = ref(false)

const sessionItems = ref<KnowledgeItem[]>([])
const currentIndex = ref(0)
const correctCount = ref(0)
const wrongCount = ref(0)
const finished = ref(false)
// 完成页鼓励语：每轮开始时刷新
const encourageText = ref(getEncourageText())
// 完成页引导：同类（同展示分类）里第一个未掌握的包，无则引导去复习单词
const nextPack = ref<KnowledgePackInfo | null>(null)

// 翻卡状态
const revealed = ref(false)

// 四选一状态
const options = ref<string[]>([])
const answered = ref(false)
const pickedIdx = ref<number | null>(null)

// 拼答案状态
const spellTiles = ref<(AnswerTile & { used: boolean })[]>([])
const spellPlaced = ref<AnswerTile[]>([])
const spellDone = ref(false)
const spellCorrect = ref(false)

const currentItem = computed(() => sessionItems.value[currentIndex.value] || null)
const isMissionReview = computed(() => Boolean(missionId.value && validItemIds.value.length))
const missionStatLabel = computed(() => `lab:${missionId.value}`)

const modeTitle = computed(() => {
  if (mode.value === 'flip') return '翻卡练习'
  if (mode.value === 'choice') return '四选一'
  return '拼答案'
})

/** 拼答案长度闸：答案 token 数不在 2~8 区间时，该条目回退为翻卡自评 */
const spellFallback = computed(() => {
  if (mode.value !== 'spell' || !currentItem.value) return false
  const n = tokenizeAnswer(currentItem.value.answer).length
  return n < MIN_SPELL_TOKENS || n > MAX_SPELL_TOKENS
})

const progressPercent = computed(() =>
  Math.round(((currentIndex.value + (answered.value || revealed.value || (spellDone.value && !spellFallback.value) ? 1 : 0)) / sessionItems.value.length) * 100),
)

const extrasText = computed(() => {
  const item = currentItem.value
  if (!item?.extras) return ''
  return Object.entries(item.extras)
    .slice(0, 2)
    .map(([k, v]) => `${k}:${v}`)
    .join(' · ')
})

function startSession() {
  const pack = store.getPack(packId.value)
  if (missionId.value) {
    validItemIds.value = [...new Set(rawItemIds.value)].filter(id => pack?.items.some(item => item.id === id))
    if (!validItemIds.value.length) {
      loadError.value = '未找到任务关联的知识卡'
      return
    }
  }
  sessionItems.value = store.pickItemsForSession(
    packId.value,
    isMissionReview.value ? MISSION_SESSION_SIZE : SESSION_SIZE,
    isMissionReview.value ? validItemIds.value : undefined,
  )
  if (!sessionItems.value.length) {
    loadError.value = '没有可练习的知识卡'
    return
  }
  currentIndex.value = 0
  correctCount.value = 0
  wrongCount.value = 0
  finished.value = false
  resetQuestionState()
  if (isMissionReview.value) trackEvent('review', 'start', missionStatLabel.value, sessionItems.value.length)
}

function resetQuestionState() {
  revealed.value = false
  answered.value = false
  pickedIdx.value = null
  spellPlaced.value = []
  spellDone.value = false
  spellCorrect.value = false
  if (mode.value === 'choice' && currentItem.value) {
    options.value = store.generateChoices(packId.value, currentItem.value)
  }
  if (mode.value === 'spell' && currentItem.value && !spellFallback.value) {
    spellTiles.value = store.generateFragments(packId.value, currentItem.value).map(t => ({ ...t, used: false }))
  }
}

function reveal() {
  // 翻卡模式 + 拼答案回退条目（长度闸外）都走翻卡自评
  if (mode.value === 'flip' || spellFallback.value) revealed.value = true
}

/** 翻卡自评 */
function mark(isCorrect: boolean) {
  const item = currentItem.value
  if (!item) return
  store.markItem(packId.value, item.id, isCorrect)
  if (isMissionReview.value) trackEvent('review', 'answer', missionStatLabel.value, isCorrect ? 1 : 0)
  vibrateOnJudge(isCorrect ? 'correct' : 'wrong')
  if (isCorrect) correctCount.value++
  else wrongCount.value++
  nextQuestion()
}

function choiceClass(idx: number) {
  if (!answered.value) return ''
  const correctText = currentItem.value?.answer
  if (options.value[idx] === correctText) return 'correct'
  if (idx === pickedIdx.value) return 'wrong'
  return 'disabled'
}

/** 四选一作答 */
function choose(idx: number) {
  if (answered.value || !currentItem.value) return
  pickedIdx.value = idx
  answered.value = true
  const isCorrect = options.value[idx] === currentItem.value.answer
  store.markItem(packId.value, currentItem.value.id, isCorrect)
  if (isMissionReview.value) trackEvent('review', 'answer', missionStatLabel.value, isCorrect ? 1 : 0)
  vibrateOnJudge(isCorrect ? 'correct' : 'wrong')
  if (isCorrect) correctCount.value++
  else wrongCount.value++
}

/** 拼答案：点选碎片放入答题区，放满自动判分 */
function pickTile(tile: AnswerTile & { used: boolean }) {
  const item = currentItem.value
  if (!item || spellDone.value || tile.used) return
  tile.used = true
  spellPlaced.value.push({ id: tile.id, text: tile.text })
  if (spellPlaced.value.length === tokenizeAnswer(item.answer).length) {
    gradeSpell()
  }
}

/** 拼答案：点按已放碎片撤回 */
function recallTile(idx: number) {
  if (spellDone.value) return
  const tile = spellPlaced.value[idx]
  if (!tile) return
  const poolTile = spellTiles.value.find(t => t.id === tile.id)
  if (poolTile) poolTile.used = false
  spellPlaced.value.splice(idx, 1)
}

/** 拼答案判分：比较归一化后的 token 拼接序列，与翻卡自评同等计入进度 */
function gradeSpell() {
  const item = currentItem.value
  if (!item || spellDone.value) return
  const joined = spellPlaced.value.map(t => t.text).join('')
  const isCorrect = normalizeAnswer(joined) === normalizeAnswer(item.answer)
  spellDone.value = true
  spellCorrect.value = isCorrect
  store.markItem(packId.value, item.id, isCorrect)
  if (isMissionReview.value) trackEvent('review', 'answer', missionStatLabel.value, isCorrect ? 1 : 0)
  vibrateOnJudge(isCorrect ? 'correct' : 'wrong')
  if (isCorrect) correctCount.value++
  else wrongCount.value++
}

function nextQuestion() {
  if (currentIndex.value + 1 >= sessionItems.value.length) {
    finished.value = true
    encourageText.value = getEncourageText()
    if (isMissionReview.value) {
      trackEvent('review', 'complete', missionStatLabel.value, sessionItems.value.length)
    } else {
      resolveNextPack()
    }
    return
  }
  currentIndex.value++
  resetQuestionState()
}

/** 同类包里第一个未掌握的包：进度文档中达到记住等级的条目数 < 包条目总数 */
function resolveNextPack() {
  const category = getPackDisplayCategory(packId.value)
  const candidates = store.packList.filter(
    info => info.id !== packId.value && getPackDisplayCategory(info.id) === category,
  )
  for (const info of candidates) {
    const mastered = Object.values(getProgressDoc(info.id).items).filter(p => isRemembered(p)).length
    if (mastered < info.itemCount) {
      nextPack.value = info
      return
    }
  }
  nextPack.value = null
}

// 完成页引导：替换当前页进入同类下一个包的详情页
function goNextPack() {
  if (!nextPack.value) return
  uni.redirectTo({ url: `/subPackages/pages-knowledge/knowledge-detail?packId=${nextPack.value.id}` })
}

// 完成页引导：无同类可学包时去主复习页
function goReview() {
  void openReviewPage()
}

function restart() {
  startSession()
}

function goBack() {
  uni.navigateBack()
}

function goHome() {
  uni.switchTab({ url: '/pages/index/index' })
}

function goPackDetail() {
  uni.redirectTo({ url: `/subPackages/pages-knowledge/knowledge-detail?packId=${packId.value}` })
}

async function handleMissionShare() {
  if (sharing.value || !isMissionReview.value) return
  trackEvent('share', 'click', missionId.value)
  sharing.value = true
  uni.showLoading({ title: '生成中' })
  try {
    shareImage.value = await renderCanvasCard(
      instance,
      'missionShareCanvas',
      LAB_CARD_WIDTH,
      LAB_CARD_HEIGHT,
      ctx => drawLabMissionCard(
        ctx,
        buildLabMissionShareInfo(
          new Date(),
          '3 分钟电路挑战',
          CIRCUIT_BASIC_STEPS.map(s => ({ title: s.title, done: true })),
          validItemIds.value.length,
        ),
      ),
    )
    shareVisible.value = true
  } catch (e) {
    console.error('任务分享卡生成失败:', e)
    uni.showToast({ title: '分享图生成失败，可直接返回首页', icon: 'none' })
  } finally {
    uni.hideLoading()
    sharing.value = false
  }
}

function goCircuitQuiz(simulationId: unknown) {
  const url = PHYSICS_LAB_ENABLED ? buildScienceAdventureUrl(simulationId) : null
  if (!url) return
  uni.navigateTo({ url })
}

onLoad((opt: any) => {
  if (opt?.packId) packId.value = opt.packId
  if (opt?.mode === 'choice') mode.value = 'choice'
  if (opt?.mode === 'spell') mode.value = 'spell'
  if (typeof opt?.missionId === 'string') missionId.value = opt.missionId
  if (typeof opt?.itemIds === 'string') {
    const rawIds = opt.itemIds.includes('%') ? decodeURIComponent(opt.itemIds) : opt.itemIds
    rawItemIds.value = rawIds.split(',').map((s: string) => s.trim()).filter(Boolean)
  }
})

// 详情页 loadPack 是异步的，等包加载完再抽题
onShow(() => {
  if (finished.value || loadError.value) return
  const tryStart = () => {
    if (store.getPack(packId.value)) {
      if (sessionItems.value.length === 0) startSession()
      return true
    }
    return false
  }
  if (tryStart()) return
  store.loadPack(packId.value).then(tryStart).catch(() => {
    loadError.value = '知识包加载失败'
  })
})
</script>

<style scoped>
.practice-page {
  min-height: 100vh;
  display: flex;
  flex-direction: column;
  /* 底部安全区补偿：避免最底行被手势条遮挡 */
  box-sizing: border-box;
  padding-bottom: calc(24rpx + constant(safe-area-inset-bottom));
  padding-bottom: calc(24rpx + env(safe-area-inset-bottom));
}

.header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 24rpx 30rpx;
  background: var(--sr-card);
}

.title {
  font-size: 32rpx;
  font-weight: bold;
  color: var(--sr-text-strong);
}

.stats {
  display: flex;
  gap: 20rpx;
  font-size: 26rpx;
}

.stat.correct {
  color: var(--sr-primary);
  font-weight: bold;
}

.stat.wrong {
  color: #e64340;
  font-weight: bold;
}

.progress-track {
  height: 8rpx;
  background: var(--sr-card-2);
}

.progress-fill {
  height: 100%;
  background: var(--sr-primary);
  border-radius: 4rpx;
  transition: width 0.3s;
}

.quiz {
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: 40rpx 40rpx 60rpx;
}

/* 翻卡 */
.flip-card {
  width: 100%;
  min-height: 560rpx;
  background: var(--sr-card);
  border-radius: 24rpx;
  padding: 50rpx 40rpx;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  text-align: center;
  box-shadow: 0 6rpx 24rpx rgba(102, 126, 234, 0.08);
}

.q-label {
  font-size: 24rpx;
  color: var(--sr-text-3);
  margin-bottom: 24rpx;
}

.q-text {
  font-size: 52rpx;
  font-weight: bold;
  color: var(--sr-text-strong);
  line-height: 1.5;
  word-break: break-all;
}

.q-extras {
  font-size: 24rpx;
  color: var(--sr-text-3);
  margin-top: 16rpx;
}

.flip-hint {
  font-size: 24rpx;
  color: var(--sr-text-3);
  margin-top: 70rpx;
}

.a-text {
  font-size: 48rpx;
  color: var(--sr-primary);
  font-weight: bold;
  line-height: 1.5;
  word-break: break-all;
}

/* 复杂公式预渲染 PNG */
.formula-img {
  display: block;
  width: 100%;
  max-width: 520rpx;
  margin-top: 24rpx;
  background: #fff;
}

.flip-actions {
  display: flex;
  gap: 24rpx;
  width: 100%;
  margin-top: 40rpx;
}

.btn-forget,
.btn-remember {
  flex: 1;
  height: 96rpx;
  border-radius: 48rpx;
  font-size: 30rpx;
  border: none;
  line-height: 96rpx;
}

.btn-forget {
  background: #fee;
  color: #e64340;
  border: 2rpx solid #e64340;
}

/* 暗色下浅红底刺眼：降饱和 */
.theme-dark .btn-forget {
  background: rgba(255, 82, 82, 0.12);
}

.btn-remember {
  background: var(--sr-primary);
  color: var(--sr-on-primary);
}

/* 四选一 */
.choice-prompt {
  width: 100%;
  background: var(--sr-card);
  border-radius: 24rpx;
  padding: 40rpx;
  display: flex;
  flex-direction: column;
  align-items: center;
  text-align: center;
  margin-bottom: 30rpx;
}

.choice-options {
  width: 100%;
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 20rpx;
}

.choice-card {
  background: var(--sr-card);
  border: 3rpx solid var(--sr-border);
  border-radius: 16rpx;
  padding: 34rpx 20rpx;
  text-align: center;
}

.choice-card.correct {
  border-color: var(--sr-primary);
  background: var(--sr-primary-bg);
}

.choice-card.wrong {
  border-color: #e64340;
  background: #fef2f2;
}

/* 暗色下浅红底刺眼：降饱和 */
.theme-dark .choice-card.wrong {
  background: rgba(255, 82, 82, 0.12);
}

.choice-card.disabled {
  opacity: 0.45;
}

.choice-text {
  font-size: 32rpx;
  font-weight: bold;
  color: var(--sr-text-strong);
  word-break: break-all;
}

.btn-next {
  margin-top: 40rpx;
  background: var(--sr-primary);
  color: var(--sr-on-primary);
  border-radius: 44rpx;
  height: 88rpx;
  font-size: 30rpx;
  border: none;
  padding: 0 90rpx;
}

/* 拼答案 */
.spell-answer {
  width: 100%;
  min-height: 130rpx;
  background: var(--sr-card);
  border: 3rpx dashed var(--sr-border);
  border-radius: 20rpx;
  padding: 24rpx 20rpx;
  display: flex;
  flex-wrap: wrap;
  align-content: center;
  justify-content: center;
  gap: 14rpx;
  margin-bottom: 26rpx;
  transition: border-color 0.2s;
}

.spell-answer.correct {
  border-color: var(--sr-primary);
  border-style: solid;
  background: var(--sr-primary-bg);
}

.spell-answer.wrong {
  border-color: #e64340;
  border-style: solid;
  background: #fef2f2;
}

/* 暗色下浅红底刺眼：降饱和 */
.theme-dark .spell-answer.wrong {
  background: rgba(255, 82, 82, 0.12);
}

.spell-placeholder {
  font-size: 26rpx;
  color: var(--sr-text-3);
  align-self: center;
}

.spell-placed {
  min-width: 72rpx;
  height: 88rpx;
  padding: 0 16rpx;
  background: var(--sr-primary-bg);
  border: 3rpx solid var(--sr-primary);
  border-radius: 14rpx;
  display: flex;
  align-items: center;
  justify-content: center;
}

.spell-placed-text {
  font-size: 38rpx;
  font-weight: bold;
  color: var(--sr-primary);
}

.spell-feedback {
  width: 100%;
  margin-bottom: 24rpx;
  text-align: center;
}

.feedback-text {
  font-size: 30rpx;
  font-weight: bold;
}

.feedback-text.ok {
  color: var(--sr-primary);
}

.feedback-text.bad {
  color: #e64340;
}

.spell-pool {
  width: 100%;
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: 18rpx;
  padding: 30rpx 10rpx;
  background: var(--sr-card-2);
  border-radius: 20rpx;
}

.spell-tile {
  min-width: 88rpx;
  height: 96rpx;
  padding: 0 20rpx;
  background: var(--sr-card);
  border: 3rpx solid var(--sr-border);
  border-radius: 16rpx;
  display: flex;
  align-items: center;
  justify-content: center;
  box-shadow: 0 3rpx 8rpx rgba(82, 121, 111, 0.12);
}

.spell-tile:active {
  transform: scale(0.92);
}

.spell-tile-text {
  font-size: 40rpx;
  font-weight: bold;
  color: var(--sr-text-strong);
}

.fallback-tip {
  font-size: 24rpx;
  color: var(--sr-text-3);
  margin-top: 24rpx;
}

.btn-lab {
  min-width: 180rpx;
  height: 68rpx;
  line-height: 68rpx;
  margin-top: 28rpx;
  padding: 0 28rpx;
  border: 1rpx solid var(--sr-primary);
  border-radius: 34rpx;
  font-size: 25rpx;
  color: var(--sr-primary);
  background: var(--sr-primary-bg);
}

.mission-banner {
  margin: 20rpx 30rpx 0;
  padding: 16rpx 22rpx;
  border-radius: 14rpx;
  background: var(--sr-primary-bg);
  color: var(--sr-primary);
  font-size: 23rpx;
  line-height: 1.5;
}

.mission-home-btn {
  margin-top: 20rpx;
}

.mission-minor {
  display: flex;
  gap: 16rpx;
  margin-top: 16rpx;
}

.mission-minor .btn-back {
  flex: 1;
  margin-top: 0;
}

.share-canvas {
  position: fixed;
  left: -9999px;
  top: -9999px;
}

/* 结果页 */
.result {
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: 60rpx;
}

.result-icon {
  font-size: 100rpx;
}

.result-title {
  font-size: 40rpx;
  font-weight: bold;
  color: var(--sr-text-strong);
  margin-top: 20rpx;
}

.result-stats {
  display: flex;
  align-items: baseline;
  gap: 14rpx;
  margin-top: 36rpx;
}

.result-num {
  font-size: 56rpx;
  font-weight: bold;
}

.result-num.correct {
  color: var(--sr-primary);
}

.result-num.wrong {
  color: #e64340;
}

.result-label {
  font-size: 26rpx;
  color: var(--sr-text-3);
  margin-right: 20rpx;
}

.result-encourage {
  font-size: 26rpx;
  color: var(--sr-primary);
  margin-top: 24rpx;
  text-align: center;
  line-height: 1.6;
  padding: 0 30rpx;
}

.result-guides {
  width: 100%;
  margin-top: 30rpx;
}

.btn-guide {
  width: 100%;
  height: 88rpx;
  line-height: 88rpx;
  background: var(--sr-primary);
  color: var(--sr-on-primary);
  border-radius: 44rpx;
  font-size: 30rpx;
  border: none;
}

.btn-restart {
  margin-top: 60rpx;
  background: var(--sr-primary);
  color: var(--sr-on-primary);  border-radius: 44rpx;
  height: 88rpx;
  font-size: 30rpx;
  border: none;
  width: 100%;
}

.btn-back {
  margin-top: 20rpx;
  background: var(--sr-card-2);
  color: var(--sr-text-2);
  border-radius: 44rpx;
  height: 88rpx;
  font-size: 30rpx;
  border: none;
  width: 100%;
}
</style>
