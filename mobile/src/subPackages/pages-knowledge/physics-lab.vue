<template>
  <view class="adventure-page" :class="themeClass">
    <view v-if="view === 'map'" class="page-body">
      <view v-if="adventurePacks.length > 1" class="pack-tabs">
        <button
          v-for="pack in adventurePacks"
          :key="pack.id"
          class="pack-tab"
          :class="{ active: pack.id === activePack.id }"
          @click="switchPack(pack.id)"
        >{{ pack.icon }} {{ pack.subjectLabel }}</button>
      </view>

      <view class="hero-card">
        <text class="hero-emoji">{{ activePack.icon }}</text>
        <view class="hero-copy">
          <text class="hero-eyebrow">科学大冒险 · {{ activePack.subjectLabel }}篇</text>
          <text class="hero-title">{{ activePack.title }}</text>
          <text class="hero-sub">{{ activePack.subtitle }}</text>
        </view>
      </view>

      <view v-if="lockedTargetNotice" class="target-notice" data-testid="adventure-target-notice" role="status">
        <text class="target-notice-title">{{ lockedTargetNotice.level !== undefined ? `目标：第 ${lockedTargetNotice.level} 关 · ${lockedTargetNotice.title}` : lockedTargetNotice.title }}</text>
        <text class="target-notice-text">{{ lockedTargetNotice.detail }}</text>
        <button class="secondary-btn target-notice-btn" data-testid="adventure-target-recommended" @click="startRecommendedFromTarget">从推荐关卡开始</button>
      </view>

      <view class="summary-row">
        <view class="summary-item">
          <text class="summary-value">{{ totalStars }}/{{ maxStars }}</text>
          <text class="summary-label">星星</text>
        </view>
        <view class="summary-item">
          <text class="summary-value">{{ completedCount }}/{{ levels.length }}</text>
          <text class="summary-label">已通关</text>
        </view>
        <view class="summary-item">
          <text class="summary-value">{{ totalBestScore }}</text>
          <text class="summary-label">总分</text>
        </view>
      </view>

      <button class="primary-btn continue-btn" @click="startLevel(recommendedLevel)">
        {{ completedCount > 0 ? `继续冒险 · 第 ${recommendedLevel} 关` : '开始第 1 关' }} →
      </button>

      <view class="level-grid">
        <view
          v-for="item in levels"
          :key="item.level"
          class="level-node"
          :class="{ locked: !isUnlocked(item.level), current: item.level === recommendedLevel }"
          :data-level="item.level"
          @click="tryLevel(item.level)"
        >
          <view class="node-top">
            <text class="node-badge">{{ item.badge }}</text>
            <text v-if="!isUnlocked(item.level)" class="node-lock">🔒</text>
            <text v-else class="node-num">{{ item.level }}</text>
          </view>
          <text class="node-title">{{ item.title }}</text>
          <text class="node-kind">{{ kindLabel(item.kind) }}</text>
          <text class="node-stars">{{ isUnlocked(item.level) ? starsText(progress[item.level]?.stars ?? 0) : '未解锁' }}</text>
        </view>
      </view>

    </view>

    <view v-else-if="view === 'play'" class="page-body play-body">
      <view class="play-top">
        <text class="back-btn" @click="goMap">‹ 地图</text>
        <view class="level-dots">
          <view v-for="dot in levels" :key="dot.level" class="level-dot" :class="{ on: dot.level === currentLevelNumber, done: progress[dot.level]?.plays }"></view>
        </view>
        <text class="potential-stars">{{ starsText(potentialStars) }}</text>
      </view>

      <view class="goal-card">
        <text class="goal-badge">{{ currentLevel.badge }}</text>
        <view class="goal-copy">
          <text class="goal-title">第 {{ currentLevel.level }} 关 · {{ currentLevel.title }}</text>
          <text class="goal-text">{{ currentLevel.goal }}</text>
        </view>
      </view>

      <CircuitAdventureStage
        class="stage"
        :preset="currentLevel.stagePreset"
        :voltage="control.voltage"
        :resistance="control.resistance"
        :switch-closed="control.switchClosed"
        :target-current="currentLevel.targetCurrent"
        :interactive="currentLevel.kind === 'switch' && !levelCompleting"
        :celebrate-key="celebrateKey"
        @toggle-switch="toggleSwitch"
      />

      <view v-if="currentLevel.kind === 'switch'" class="control-card">
        <button class="primary-btn switch-btn" :class="{ on: control.switchClosed }" :disabled="levelCompleting" @click="toggleSwitch">
          {{ control.switchClosed ? '⚡ 开关已合上，回路通电中' : '🔌 合上开关' }}
        </button>
      </view>

      <view v-else-if="currentLevel.kind === 'resistance'" class="control-card">
        <view class="readout-row">
          <view class="readout"><text class="readout-label">电压 U</text><text class="readout-value">{{ control.voltage }} V</text></view>
          <view class="readout"><text class="readout-label">电阻 R</text><text class="readout-value">{{ control.resistance }} Ω</text></view>
          <view class="readout highlight"><text class="readout-label">电流 I</text><text class="readout-value">{{ liveCurrent.toFixed(2) }} A</text></view>
        </view>
        <view class="slider-row">
          <button class="step-btn" :disabled="levelCompleting || control.resistance <= (currentLevel.sliderMin ?? 1)" @click="bumpResistance(-1)">−</button>
          <slider
            class="r-slider"
            :min="currentLevel.sliderMin"
            :max="currentLevel.sliderMax"
            :step="1"
            :value="control.resistance"
            :disabled="levelCompleting"
            :activeColor="sliderColor"
            backgroundColor="#cfe0d6"
            :block-size="22"
            @changing="onResistanceChange"
            @change="onResistanceChange"
          />
          <button class="step-btn" :disabled="levelCompleting || control.resistance >= (currentLevel.sliderMax ?? 99)" @click="bumpResistance(1)">＋</button>
        </view>
        <text class="action-hint">{{ actionHint(currentLevel, liveCurrent) }}</text>
      </view>

      <view v-else class="choice-list">
        <view
          v-for="(option, index) in currentLevel.options || []"
          :key="index"
          class="choice-card"
          :class="choiceClass(index)"
          @click="pickChoice(index)"
        >
          <text class="choice-letter">{{ ['A', 'B', 'C', 'D'][index] }}</text>
          <text class="choice-text">{{ option }}</text>
          <text v-if="choiceLocked && index === currentLevel.answer" class="choice-mark">✓</text>
        </view>

        <view v-if="wrongPicks.length > 0 && !choiceLocked" class="feedback-box try-again">
          <text class="feedback-title">🔄 差一点，再试一次</text>
          <text class="feedback-text">{{ currentLevel.hint }}</text>
        </view>
        <view v-if="choiceLocked" class="feedback-box success">
          <text class="feedback-title">🎉 答对啦！</text>
          <text class="feedback-text">{{ currentLevel.explain }}</text>
          <button class="primary-btn" :disabled="levelCompleting" @click="scheduleFinish(0)">完成本关 →</button>
        </view>
      </view>

      <view class="play-footer">
        <button class="hint-btn" @click="hintVisible = !hintVisible">{{ hintVisible ? '收起提示' : '💡 提示' }}</button>
        <text v-if="hintVisible" class="hint-text">{{ currentLevel.kind === 'resistance' ? actionHint(currentLevel, liveCurrent) : currentLevel.hint }}</text>
      </view>
    </view>

    <view v-else-if="view === 'clear'" class="page-body center-body">
      <view class="result-card">
        <text class="result-emoji">{{ earnedStars >= 2 ? '🎉' : '👏' }}</text>
        <text class="result-title">第 {{ currentLevel.level }} 关通过！</text>
        <text class="result-stars">{{ starsText(earnedStars) }}</text>
        <text class="result-score">+{{ earnedStars * 100 }} 分</text>
        <view class="learn-box">
          <text class="learn-label">💡 这一下你学会了</text>
          <text class="learn-text">{{ currentLevel.explain }}</text>
        </view>
        <view v-if="saveErrorVisible" class="save-error-box" data-testid="adventure-save-error" role="alert">
          <text class="save-error-title">进度暂未保存</text>
          <text class="learn-text">本次成绩已保留在当前页面，可重试保存或先继续。</text>
          <button class="primary-btn" data-testid="adventure-save-retry" @click="retrySaveProgress">重试保存</button>
          <button class="text-btn" data-testid="adventure-save-continue" @click="continueWithoutSaving">继续但不保存</button>
        </view>
        <button v-if="currentLevel.level < levels.length" class="primary-btn" @click="startLevel(currentLevel.level + 1)">下一关：{{ nextLevelTitle }} →</button>
        <button v-else class="primary-btn" @click="view = 'finish'">查看冒险战报 →</button>
        <button class="secondary-btn" @click="startLevel(currentLevel.level)">再玩一次</button>
        <button class="text-btn" @click="goMap">返回地图</button>
      </view>
    </view>

    <view v-else class="page-body center-body">
      <view class="result-card finish-card">
        <text class="result-emoji">🏆</text>
        <text class="result-title">{{ activePack.title }}通关！</text>
        <text class="result-stars">{{ totalStars }}/{{ maxStars }} ★</text>
        <text class="learn-text">{{ activePack.finishSummary }}</text>
        <view class="result-actions">
          <button class="primary-btn" @click="startLevel(firstNotPerfectLevel)">{{ hasImperfectLevel ? '去刷未满三星关卡' : '全部满星！再玩一轮' }}</button>
          <button class="secondary-btn" @click="startLevel(1)">从头再玩</button>
          <button class="text-btn" @click="goMap">回地图看看</button>
        </view>
      </view>
    </view>
  </view>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, reactive, ref } from 'vue'
import { onLoad, onUnload } from '@dcloudio/uni-app'
import CircuitAdventureStage from './components/CircuitAdventureStage.vue'
import { trackEvent } from '@/utils/stats'
import { useTheme } from '@/stores/useTheme'
import {
  actionCurrent,
  actionHint,
  calculateCircuitStars,
  type CircuitAdventureProgress,
  type CircuitLevelKind,
} from './utils/physics/circuit-adventure'
import { recordAdventureResult, type AdventureProgress } from './utils/adventure-progress'
import { CIRCUIT_BASIC_MISSION_ID } from './utils/physics/circuit-missions'
import type { ScienceAdventureTarget } from './utils/science-adventure-core'
import {
  SCIENCE_ADVENTURE_PACKS,
  getScienceAdventurePack,
  isScienceLevelUnlocked,
  resolveScienceAdventureTarget,
  loadScienceAdventureProgress,
  maxScienceStars,
  recommendedScienceLevel,
  saveScienceAdventureProgress,
  totalScienceStars,
} from './utils/science-adventure'

const theme = useTheme()
const sliderColor = computed(() => theme.primaryColor || (theme.isDark ? '#83c5a8' : '#52796f'))
const adventurePacks = SCIENCE_ADVENTURE_PACKS
const activePack = ref(getScienceAdventurePack())
const levels = computed(() => activePack.value.levels)
const maxStars = computed(() => maxScienceStars(activePack.value))
const view = ref<'map' | 'play' | 'clear' | 'finish'>('map')
const progress = ref<AdventureProgress>({})
const currentLevelNumber = ref(1)
const control = reactive({ voltage: 12, resistance: 12, switchClosed: false })
const mistakes = ref(0)
const wrongPicks = ref<number[]>([])
const choiceLocked = ref(false)
const levelCompleting = ref(false)
const celebrateKey = ref(0)
const hintVisible = ref(false)
const earnedStars = ref(3)
const saveErrorVisible = ref(false)
const hasUnsavedProgress = ref(false)
const lockedTargetNotice = ref<{ level?: number; title: string; detail: string } | null>(null)
let completeTimer: ReturnType<typeof setTimeout> | null = null

const currentLevel = computed(() => levels.value.find(item => item.level === currentLevelNumber.value) ?? levels.value[0])
const recommendedLevel = computed(() => recommendedScienceLevel(activePack.value, progress.value))
const totalStars = computed(() => totalScienceStars(activePack.value, progress.value))
const completedCount = computed(() => levels.value.filter(item => (progress.value[item.level]?.plays ?? 0) > 0).length)
const totalBestScore = computed(() => levels.value.reduce((sum, item) => sum + (progress.value[item.level]?.bestScore ?? 0), 0))
const liveCurrent = computed(() => actionCurrent(currentLevel.value, control))
const potentialStars = computed(() => calculateCircuitStars(currentLevel.value.kind, mistakes.value))
const nextLevelTitle = computed(() => levels.value.find(item => item.level === currentLevel.value.level + 1)?.title ?? '')
const hasImperfectLevel = computed(() => levels.value.some(item => (progress.value[item.level]?.stars ?? 0) < 3))
const firstNotPerfectLevel = computed(() => levels.value.find(item => (progress.value[item.level]?.stars ?? 0) < 3)?.level ?? 1)

function starsText(stars: number): string {
  const n = Math.max(0, Math.min(3, stars))
  return `${'★'.repeat(n)}${'☆'.repeat(3 - n)}`
}

function kindLabel(kind: CircuitLevelKind): string {
  if (kind === 'switch') return '点按操作'
  if (kind === 'resistance') return '滑杆挑战'
  return '情景问答'
}

function isUnlocked(level: number): boolean {
  return isScienceLevelUnlocked(progress.value, level)
}

function switchPack(packId: string) {
  if (hasUnsavedProgress.value) {
    if (saveScienceAdventureProgress(activePack.value, progress.value)) {
      hasUnsavedProgress.value = false
    } else {
      uni.showToast({ title: '当前进度尚未保存成功，请先重试保存', icon: 'none' })
      return
    }
  }
  clearTimer()
  lockedTargetNotice.value = null
  activePack.value = getScienceAdventurePack(packId)
  progress.value = loadScienceAdventureProgress(activePack.value)
  view.value = 'map'
}

function showLockedTarget(level: { level: number; title: string }) {
  lockedTargetNotice.value = {
    level: level.level,
    title: level.title,
    detail: `需先完成第 1–${level.level - 1} 关。可从推荐关卡开始，或返回地图后逐关挑战。`,
  }
  view.value = 'map'
}

function startRecommendedFromTarget() {
  lockedTargetNotice.value = null
  startLevel(recommendedLevel.value)
}

function clearTimer() {
  if (completeTimer) {
    clearTimeout(completeTimer)
    completeTimer = null
  }
}

function tryLevel(level: number) {
  if (!isUnlocked(level)) {
    uni.showToast({ title: '先通过前一关就能解锁', icon: 'none' })
    return
  }
  startLevel(level)
}

function startLevel(level: number) {
  const item = levels.value.find(entry => entry.level === level) ?? levels.value[0]
  if (!isUnlocked(item.level)) {
    uni.showToast({ title: '先通过前一关就能解锁', icon: 'none' })
    return
  }
  clearTimer()
  lockedTargetNotice.value = null
  saveErrorVisible.value = false
  currentLevelNumber.value = item.level
  control.voltage = item.initial.voltage
  control.resistance = item.initial.resistance
  control.switchClosed = item.initial.switchClosed
  mistakes.value = 0
  wrongPicks.value = []
  choiceLocked.value = false
  levelCompleting.value = false
  hintVisible.value = false
  earnedStars.value = 3
  view.value = 'play'
  trackEvent(activePack.value.trackEvent, 'start', String(item.level), item.level)
}

function toggleSwitch() {
  if (view.value !== 'play' || currentLevel.value.kind !== 'switch' || levelCompleting.value) return
  control.switchClosed = !control.switchClosed
  if (control.switchClosed) scheduleFinish(850)
}

function bumpResistance(delta: number) {
  updateResistance(control.resistance + delta)
}

function onResistanceChange(event: any) {
  updateResistance(Number(event?.detail?.value))
}

function updateResistance(value: number) {
  if (view.value !== 'play' || currentLevel.value.kind !== 'resistance' || levelCompleting.value || !Number.isFinite(value)) return
  const min = currentLevel.value.sliderMin ?? 1
  const max = currentLevel.value.sliderMax ?? 99
  control.resistance = Math.max(min, Math.min(max, Math.round(value)))
  if (Math.abs(liveCurrent.value - (currentLevel.value.targetCurrent ?? -1)) < 0.001) scheduleFinish(850)
}

function pickChoice(index: number) {
  if (view.value !== 'play' || currentLevel.value.kind !== 'choice' || choiceLocked.value || levelCompleting.value) return
  if (index === currentLevel.value.answer) {
    choiceLocked.value = true
    try { uni.vibrateShort?.({ type: 'light' }) } catch { /* 不支持振动时忽略 */ }
  } else if (!wrongPicks.value.includes(index)) {
    wrongPicks.value = [...wrongPicks.value, index]
    mistakes.value++
    try { uni.vibrateShort?.({ type: 'medium' }) } catch { /* 不支持振动时忽略 */ }
  }
}

function choiceClass(index: number): string {
  if (choiceLocked.value) return index === currentLevel.value.answer ? 'correct' : 'disabled'
  if (wrongPicks.value.includes(index)) return 'wrong'
  return ''
}

function scheduleFinish(delay: number) {
  if (levelCompleting.value) return
  clearTimer()
  levelCompleting.value = true
  celebrateKey.value++
  completeTimer = setTimeout(finishLevel, delay)
}

function finishLevel() {
  clearTimer()
  if (view.value !== 'play') return
  earnedStars.value = calculateCircuitStars(currentLevel.value.kind, mistakes.value)
  progress.value = recordAdventureResult(progress.value, currentLevel.value.level, earnedStars.value)
  const saved = saveScienceAdventureProgress(activePack.value, progress.value)
  saveErrorVisible.value = !saved
  hasUnsavedProgress.value = !saved
  levelCompleting.value = false
  view.value = 'clear'
  trackEvent(activePack.value.trackEvent, 'complete', String(currentLevel.value.level), earnedStars.value)
}

function retrySaveProgress() {
  if (saveScienceAdventureProgress(activePack.value, progress.value)) {
    saveErrorVisible.value = false
    hasUnsavedProgress.value = false
  } else {
    uni.showToast({ title: '仍未保存成功，请稍后再试', icon: 'none' })
  }
}

function continueWithoutSaving() {
  saveErrorVisible.value = false
}

function goMap() {
  clearTimer()
  if (!hasUnsavedProgress.value) progress.value = loadScienceAdventureProgress(activePack.value)
  saveErrorVisible.value = false
  levelCompleting.value = false
  view.value = 'map'
}

function openResolvedTarget(target: ScienceAdventureTarget) {
  activePack.value = target.pack
  progress.value = loadScienceAdventureProgress(activePack.value)
  lockedTargetNotice.value = null
  view.value = 'map'
  if (target.level !== undefined) {
    const targetLevel = levels.value.find(item => item.level === target.level)
    if (targetLevel && isUnlocked(targetLevel.level)) startLevel(targetLevel.level)
    else if (targetLevel) showLockedTarget(targetLevel)
  }
}

function showLegacyPresetNotice(presetId: string) {
  const label = presetId.startsWith('optics-')
    ? '光学实验'
    : presetId.startsWith('magnetism-')
      ? '电磁实验'
      : '旧版实验'
  lockedTargetNotice.value = {
    title: `旧版「${label}」暂未接入闯关模式`,
    detail: `预设 ${presetId} 不属于电路大冒险关卡，当前展示电路大冒险地图，未自动替换目标。可点击下方关卡挑战，或从推荐关卡开始。`,
  }
  view.value = 'map'
}

onLoad((opt: any) => {
  const simulationTarget = resolveScienceAdventureTarget(opt?.simulationId)
  if (simulationTarget) {
    openResolvedTarget(simulationTarget)
    return
  }

  const presetId = typeof opt?.presetId === 'string' ? opt.presetId.trim() : ''
  if (presetId) {
    const presetTarget = resolveScienceAdventureTarget(presetId)
    if (presetTarget) {
      openResolvedTarget(presetTarget)
    } else {
      activePack.value = getScienceAdventurePack()
      progress.value = loadScienceAdventureProgress(activePack.value)
      showLegacyPresetNotice(presetId)
    }
    return
  }

  const missionId = typeof opt?.missionId === 'string' ? opt.missionId.trim() : ''
  if (missionId) {
    activePack.value = getScienceAdventurePack('circuit')
    progress.value = loadScienceAdventureProgress(activePack.value)
    if (missionId === CIRCUIT_BASIC_MISSION_ID) {
      const firstLevel = levels.value.find(item => item.level === 1) ?? levels.value[0]
      if (isUnlocked(firstLevel.level)) startLevel(firstLevel.level)
      else showLockedTarget(firstLevel)
    } else {
      lockedTargetNotice.value = {
        title: '未找到对应的学习任务',
        detail: `旧版任务 ${missionId} 已失效或不存在，已回到电路大冒险地图，原有学习记录保持不变。可从推荐关卡或地图关卡继续。`,
      }
      view.value = 'map'
    }
    return
  }

  activePack.value = getScienceAdventurePack(opt?.pack)
  progress.value = loadScienceAdventureProgress(activePack.value)
  const requested = Number(opt?.level)
  const requestedLevel = Number.isInteger(requested) ? levels.value.find(item => item.level === requested) : undefined
  if (requestedLevel && isUnlocked(requestedLevel.level)) {
    startLevel(requestedLevel.level)
  } else if (requestedLevel) {
    showLockedTarget(requestedLevel)
  } else if (opt?.autostart === '1' || opt?.autostart === true) {
    startLevel(recommendedLevel.value)
  }
})

onUnload(clearTimer)
onBeforeUnmount(clearTimer)
</script>

<style scoped>
.adventure-page { position: relative; min-height: 100vh; z-index: 0; box-sizing: border-box; }
.page-body { position: relative; z-index: 1; padding: 24rpx 24rpx calc(40rpx + env(safe-area-inset-bottom)); box-sizing: border-box; }
.pack-tabs { display: flex; gap: 12rpx; margin-bottom: 18rpx; overflow-x: auto; }
.pack-tab { flex-shrink: 0; margin: 0; padding: 0 26rpx; min-height: 64rpx; line-height: 64rpx; border-radius: 32rpx; background: var(--sr-card); color: var(--sr-text-2); font-size: 25rpx; }
.pack-tab.active { background: var(--sr-primary); color: var(--sr-on-primary); }
.pack-tab::after { border: none; }
.hero-card { display: flex; align-items: center; gap: 20rpx; padding: 28rpx; border-radius: 24rpx; background: var(--sr-card-glass, var(--sr-card)); box-shadow: var(--sr-shadow); }
.hero-emoji { font-size: 64rpx; }
.hero-copy { flex: 1; }
.hero-eyebrow { display: block; margin-bottom: 4rpx; font-size: 22rpx; color: var(--sr-primary); }
.hero-title { display: block; font-size: 40rpx; font-weight: 700; color: var(--sr-text-strong); }
.hero-sub { display: block; margin-top: 8rpx; font-size: 24rpx; color: var(--sr-text-2); }

.target-notice { margin-top: 20rpx; padding: 22rpx; border-radius: 20rpx; background: var(--sr-primary-bg); border: 2rpx solid var(--sr-primary); display: flex; flex-direction: column; gap: 10rpx; }
.target-notice-title { color: var(--sr-text-strong); font-size: 28rpx; font-weight: 600; }
.target-notice-text { color: var(--sr-text-2); font-size: 25rpx; }
.target-notice-btn { align-self: flex-start; margin: 6rpx 0 0; padding: 0 28rpx; }
.save-error-box { margin: 18rpx 0; padding: 22rpx; border-radius: 20rpx; background: var(--sr-card-2); border: 2rpx solid var(--sr-primary); display: flex; flex-direction: column; gap: 12rpx; }
.save-error-title { color: var(--sr-primary); font-size: 28rpx; font-weight: 600; }

.summary-row { display: grid; grid-template-columns: repeat(3, 1fr); gap: 14rpx; margin-top: 20rpx; }
.summary-item { padding: 20rpx 10rpx; border-radius: 18rpx; background: var(--sr-card); text-align: center; box-shadow: var(--sr-shadow); }
.summary-value { display: block; font-size: 32rpx; font-weight: 700; color: var(--sr-primary); }
.summary-label { display: block; margin-top: 4rpx; font-size: 22rpx; color: var(--sr-text-3); }

.primary-btn, .secondary-btn { min-height: 86rpx; line-height: 86rpx; border-radius: 43rpx; font-size: 28rpx; font-weight: 600; }
.primary-btn { background: var(--sr-primary); color: var(--sr-on-primary); }
.secondary-btn { background: var(--sr-card); color: var(--sr-primary); border: 2rpx solid var(--sr-primary); }
.primary-btn::after, .secondary-btn::after { border: none; }
.continue-btn { margin-top: 22rpx; box-shadow: 0 6rpx 0 rgba(45, 75, 62, 0.16); }

.level-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 16rpx; margin-top: 26rpx; }
.level-node { padding: 22rpx; border: 2rpx solid var(--sr-border); border-radius: 20rpx; background: var(--sr-card); box-shadow: var(--sr-shadow); }
.level-node.current { border-color: var(--sr-primary); background: var(--sr-primary-bg); }
.level-node.locked { opacity: 0.62; }
.node-top { display: flex; align-items: center; justify-content: space-between; }
.node-badge { font-size: 38rpx; }
.node-lock { font-size: 24rpx; }
.node-num { font-size: 25rpx; font-weight: 700; color: var(--sr-primary); }
.node-title { display: block; margin-top: 10rpx; font-size: 27rpx; font-weight: 600; color: var(--sr-text-strong); }
.node-kind { display: inline-block; margin-top: 8rpx; padding: 3rpx 12rpx; border-radius: 12rpx; background: var(--sr-card-2); font-size: 20rpx; color: var(--sr-text-2); }
.node-stars { display: block; margin-top: 10rpx; font-size: 25rpx; color: #c58a12; }


.play-top { display: flex; align-items: center; justify-content: space-between; margin-bottom: 18rpx; }
.back-btn { font-size: 26rpx; color: var(--sr-primary); width: 90rpx; }
.level-dots { display: flex; gap: 8rpx; }
.level-dot { width: 16rpx; height: 16rpx; border-radius: 50%; background: var(--sr-card); border: 1rpx solid var(--sr-border); }
.level-dot.done { background: var(--sr-primary); opacity: 0.5; }
.level-dot.on { background: var(--sr-primary); opacity: 1; transform: scale(1.25); }
.potential-stars { width: 90rpx; text-align: right; font-size: 22rpx; color: #c58a12; }

.goal-card { display: flex; gap: 16rpx; margin-bottom: 18rpx; padding: 22rpx; border-radius: 20rpx; background: var(--sr-card); box-shadow: var(--sr-shadow); }
.goal-badge { font-size: 40rpx; }
.goal-copy { flex: 1; }
.goal-title { display: block; font-size: 28rpx; font-weight: 700; color: var(--sr-primary); }
.goal-text { display: block; margin-top: 8rpx; font-size: 26rpx; line-height: 1.45; color: var(--sr-text-strong); }
.stage { margin-bottom: 18rpx; }

.control-card { padding: 22rpx; border-radius: 20rpx; background: var(--sr-card); box-shadow: var(--sr-shadow); }
.switch-btn { width: 100%; box-shadow: 0 5rpx 0 rgba(0,0,0,0.12); }
.switch-btn.on { background: var(--sr-primary-2, #6f9a8d); }
.readout-row { display: grid; grid-template-columns: repeat(3, 1fr); gap: 12rpx; }
.readout { padding: 14rpx 8rpx; border-radius: 14rpx; background: var(--sr-card-2); text-align: center; }
.readout.highlight { background: var(--sr-primary-bg); }
.readout-label { display: block; font-size: 21rpx; color: var(--sr-text-3); }
.readout-value { display: block; margin-top: 4rpx; font-size: 29rpx; font-weight: 700; color: var(--sr-text-strong); }
.slider-row { display: flex; align-items: center; gap: 12rpx; margin-top: 20rpx; }
.r-slider { flex: 1; margin: 0; }
.step-btn { width: 76rpx; height: 76rpx; line-height: 72rpx; padding: 0; border-radius: 50%; background: var(--sr-primary); color: var(--sr-on-primary); font-size: 40rpx; flex-shrink: 0; }
.step-btn::after { border: none; }
.step-btn[disabled] { opacity: 0.4; }
.action-hint { display: block; margin-top: 12rpx; text-align: center; font-size: 24rpx; color: var(--sr-primary); }

.choice-list { display: flex; flex-direction: column; gap: 14rpx; }
.choice-card { display: flex; align-items: center; gap: 16rpx; padding: 24rpx; border: 2rpx solid var(--sr-border); border-radius: 18rpx; background: var(--sr-card); box-shadow: var(--sr-shadow); }
.choice-card.correct { border-color: var(--sr-primary); background: var(--sr-primary-bg); }
.choice-card.wrong { border-color: #d95f59; opacity: 0.72; }
.choice-card.disabled { opacity: 0.55; }
.choice-letter { width: 42rpx; height: 42rpx; line-height: 42rpx; text-align: center; border-radius: 50%; background: var(--sr-card-2); color: var(--sr-primary); font-weight: 700; flex-shrink: 0; }
.choice-text { flex: 1; font-size: 27rpx; line-height: 1.45; color: var(--sr-text-strong); }
.choice-mark { font-size: 28rpx; font-weight: 700; color: var(--sr-primary); }
.feedback-box { margin-top: 4rpx; padding: 22rpx; border-radius: 18rpx; }
.feedback-box.try-again { background: var(--sr-card); border: 1rpx solid var(--sr-border); }
.feedback-box.success { background: var(--sr-primary-bg); }
.feedback-title { display: block; font-size: 27rpx; font-weight: 700; color: var(--sr-primary); }
.feedback-text { display: block; margin-top: 8rpx; font-size: 24rpx; line-height: 1.55; color: var(--sr-text-2); }
.feedback-box .primary-btn { margin-top: 18rpx; }

.play-footer { margin-top: 20rpx; display: flex; flex-direction: column; align-items: center; }
.hint-btn { padding: 0 28rpx; min-height: 60rpx; line-height: 60rpx; font-size: 24rpx; color: var(--sr-primary); background: var(--sr-card); border-radius: 30rpx; }
.hint-btn::after { border: none; }
.hint-text { margin-top: 12rpx; padding: 0 20rpx; text-align: center; font-size: 24rpx; line-height: 1.5; color: var(--sr-text-2); }

.center-body { min-height: calc(100vh - 48rpx); display: flex; align-items: center; }
.result-card { width: 100%; padding: 38rpx 30rpx; border-radius: 24rpx; background: var(--sr-card); box-shadow: var(--sr-shadow); text-align: center; box-sizing: border-box; }
.result-emoji { display: block; font-size: 72rpx; }
.result-title { display: block; margin-top: 10rpx; font-size: 36rpx; font-weight: 700; color: var(--sr-text-strong); }
.result-stars { display: block; margin-top: 18rpx; font-size: 54rpx; color: #c58a12; letter-spacing: 8rpx; }
.result-score { display: block; margin-top: 10rpx; font-size: 34rpx; font-weight: 700; color: var(--sr-primary); }
.learn-box { margin-top: 24rpx; padding: 22rpx; border-radius: 18rpx; background: var(--sr-primary-bg); text-align: left; }
.learn-label { display: block; font-size: 23rpx; font-weight: 700; color: var(--sr-primary); }
.learn-text { display: block; margin-top: 8rpx; font-size: 25rpx; line-height: 1.6; color: var(--sr-text-2); text-align: left; }
.result-card .primary-btn, .result-card .secondary-btn { margin-top: 20rpx; width: 100%; }
.text-btn { margin-top: 16rpx; background: transparent; color: var(--sr-primary); font-size: 26rpx; }
.text-btn::after { border: none; }
.finish-card .learn-text { margin-top: 22rpx; padding: 22rpx; border-radius: 16rpx; background: var(--sr-primary-bg); text-align: center; }
</style>
