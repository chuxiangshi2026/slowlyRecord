<template>
  <section class="adventure-panel" data-testid="circuit-adventure-panel" aria-label="电路大冒险闯关">
    <div v-if="view === 'map'" class="adventure-body">
      <div class="hero-card">
        <div class="hero-icon" aria-hidden="true">{{ pack.icon }}</div>
        <div>
          <div class="eyebrow">物理 · 闯关挑战</div>
          <h3>{{ pack.title }}</h3>
          <p>{{ pack.subtitle }}</p>
        </div>
      </div>

      <div v-if="lockedTarget" class="target-notice" data-testid="adv-target-notice" role="status">
        <div>
          <strong>目标：第 {{ lockedTarget.level }} 关 · {{ lockedTarget.title }}</strong>
          <p>需先完成第 1–{{ lockedTarget.level - 1 }} 关，通关后即可解锁挑战。</p>
        </div>
        <button type="button" class="btn secondary" data-testid="adv-target-recommended" @click="startRecommendedFromTarget">从推荐关卡开始</button>
      </div>

      <div class="summary-row">
        <div><strong>{{ totalStars }}/{{ maxStars }}</strong><span>星星</span></div>
        <div><strong>{{ completedCount }}/{{ levels.length }}</strong><span>已通关</span></div>
        <div><strong>{{ totalBestScore }}</strong><span>总分</span></div>
      </div>

      <div class="map-actions">
        <button type="button" class="btn primary" data-testid="adv-continue" @click="startLevel(recommendedLevel)">
          {{ completedCount > 0 ? `继续闯关 · 第 ${recommendedLevel} 关` : '开始第 1 关' }} →
        </button>
        <span class="muted-tip">通关前一关即可解锁下一关</span>
      </div>
      <p v-if="mapFeedback" class="feedback-message" role="status">{{ mapFeedback }}</p>

      <div class="level-grid">
        <button
          v-for="item in levels"
          :key="item.level"
          type="button"
          :class="['level-card', { locked: !isUnlocked(item.level), current: item.level === recommendedLevel, target: lockedTarget?.level === item.level }]"
          :data-testid="`adv-level-${item.level}`"
          :data-locked="!isUnlocked(item.level)"
          :aria-disabled="!isUnlocked(item.level)"
          @click="tryLevel(item.level)"
        >
          <span class="level-top"><span aria-hidden="true">{{ item.badge }}</span><span>{{ !isUnlocked(item.level) ? '未解锁' : `第 ${item.level} 关` }}</span></span>
          <strong>{{ item.title }}</strong>
          <span class="level-kind">{{ kindLabel(item.kind) }}</span>
          <span class="level-stars" :aria-label="`最佳成绩 ${progress[item.level]?.stars ?? 0} 星`">{{ starsText(progress[item.level]?.stars ?? 0) }}</span>
        </button>
      </div>
    </div>

    <div v-else-if="view === 'play'" class="adventure-body" data-testid="adv-play">
      <div class="play-top">
        <button type="button" class="text-btn" data-testid="adv-back-map" @click="goMap">← 返回地图</button>
        <span>第 {{ currentLevel.level }} / {{ levels.length }} 关</span>
        <span class="stars" :aria-label="`本次可得 ${potentialStars} 星`">{{ starsText(potentialStars) }}</span>
      </div>

      <div class="goal-card" data-testid="adv-goal">
        <span class="goal-badge" aria-hidden="true">{{ currentLevel.badge }}</span>
        <div>
          <h3>第 {{ currentLevel.level }} 关 · {{ currentLevel.title }}</h3>
          <p>{{ currentLevel.goal }}</p>
        </div>
      </div>

      <CircuitAdventureStageSvg
        :preset="currentLevel.stagePreset"
        :voltage="control.voltage"
        :resistance="control.resistance"
        :switch-closed="control.switchClosed"
        :target-current="currentLevel.targetCurrent"
        :celebrate-key="celebrateKey"
        @toggle-switch="toggleSwitch"
      />

      <div v-if="currentLevel.kind === 'switch'" class="control-card">
        <button type="button" class="btn primary switch-btn" data-testid="adv-switch-control" :disabled="levelCompleting" @click="toggleSwitch">
          {{ control.switchClosed ? '开关已闭合，点击断开' : '合上开关，点亮回路' }}
        </button>
      </div>

      <div v-else-if="currentLevel.kind === 'resistance'" class="control-card resistance-control">
        <div class="readout-row">
          <div><span>电压 U</span><strong>{{ control.voltage }} V</strong></div>
          <div><span>电阻 R</span><strong data-testid="adv-resistance-value">{{ control.resistance }} Ω</strong></div>
          <div><span>电流 I</span><strong data-testid="adv-current-value">{{ liveCurrent.toFixed(2) }} A</strong></div>
        </div>
        <label class="slider-label">
          <span>调整电阻 R</span>
          <input
            type="range"
            data-testid="adv-resistance-slider"
            :min="currentLevel.sliderMin ?? 1"
            :max="currentLevel.sliderMax ?? 99"
            step="1"
            :value="control.resistance"
            :disabled="levelCompleting"
            @input="onResistanceInput"
          />
        </label>
        <div class="step-row">
          <button type="button" class="btn secondary" :disabled="levelCompleting" @click="bumpResistance(-1)">减小电阻</button>
          <button type="button" class="btn secondary" :disabled="levelCompleting" @click="bumpResistance(1)">增大电阻</button>
        </div>
        <p class="inline-hint">{{ actionHint(currentLevel, liveCurrent) }}</p>
      </div>

      <div v-else class="choice-card-list">
        <button
          v-for="(option, index) in currentLevel.options || []"
          :key="option"
          type="button"
          :class="['choice-card', choiceClass(index)]"
          :data-testid="`adv-choice-${index}`"
          :disabled="levelCompleting"
          @click="pickChoice(index)"
        >
          <span class="choice-letter">{{ choiceLetters[index] }}</span>
          <span>{{ option }}</span>
          <strong v-if="choiceLocked && index === currentLevel.answer" aria-label="正确答案">✓</strong>
        </button>
        <div v-if="wrongPicks.length > 0 && !choiceLocked" class="feedback-box" role="status">
          <strong>再试一次</strong>
          <span>{{ currentLevel.hint }}</span>
        </div>
        <div v-if="choiceLocked" class="feedback-box success" role="status">
          <strong>答对了</strong>
          <span>{{ currentLevel.explain }}</span>
          <button type="button" class="btn primary" data-testid="adv-complete-choice" :disabled="levelCompleting" @click="scheduleFinish(250)">完成本关 →</button>
        </div>
      </div>

      <div class="hint-area">
        <button type="button" class="btn secondary small" data-testid="adv-hint-toggle" @click="hintVisible = !hintVisible">{{ hintVisible ? '收起提示' : '查看提示' }}</button>
        <p v-if="hintVisible" class="hint-text">{{ currentLevel.kind === 'resistance' ? actionHint(currentLevel, liveCurrent) : currentLevel.hint }}</p>
      </div>
    </div>

    <div v-else-if="view === 'clear'" class="result-wrap" data-testid="adv-clear">
      <div class="result-card">
        <span class="result-icon" aria-hidden="true">{{ earnedStars >= 2 ? '🎉' : '👏' }}</span>
        <h3>第 {{ currentLevel.level }} 关通过！</h3>
        <p class="result-stars" aria-label="本次获得星级">{{ starsText(earnedStars) }}</p>
        <p class="muted-tip">+{{ earnedStars * 100 }} 分</p>

        <div v-if="saveErrorVisible" class="save-error" data-testid="adv-save-error" role="alert">
          <strong>进度暂未保存</strong>
          <p>本次成绩保留在当前会话中。你可以重试保存，或选择先继续。</p>
          <button type="button" class="btn primary small" data-testid="adv-save-retry" @click="retrySaveProgress">重试保存</button>
          <button type="button" class="text-btn" data-testid="adv-save-continue" @click="continueWithoutSaving">继续但不保存</button>
        </div>

        <div class="explain-box">
          <strong>原理小结</strong>
          <p>{{ currentLevel.explain }}</p>
        </div>

        <div class="result-actions">
          <button v-if="nextLevelItem" type="button" class="btn primary" data-testid="adv-next-level" @click="startLevel(nextLevelItem.level)">下一关：{{ nextLevelItem.title }} →</button>
          <button v-else type="button" class="btn primary" data-testid="adv-finish-pack" @click="view = 'finish'">查看闯关战报 →</button>
          <button type="button" class="btn secondary" @click="startLevel(currentLevel.level)">再玩一次</button>
          <button type="button" class="text-btn" data-testid="adv-result-map" @click="goMap">返回地图</button>
        </div>
      </div>
    </div>

    <div v-else class="result-wrap" data-testid="adv-finish">
      <div class="result-card">
        <span class="result-icon" aria-hidden="true">🏆</span>
        <h3>{{ pack.title }}通关！</h3>
        <p class="result-stars">{{ totalStars }}/{{ maxStars }} ★</p>
        <p class="finish-summary">{{ pack.finishSummary }}</p>
        <div class="result-actions">
          <button type="button" class="btn primary" @click="startLevel(firstNotPerfectLevel)">{{ hasImperfectLevel ? '挑战未满三星关卡' : '再挑战一轮' }}</button>
          <button type="button" class="btn secondary" @click="startLevel(1)">从头再玩</button>
          <button type="button" class="text-btn" @click="goMap">回地图看看</button>
        </div>
      </div>
    </div>
  </section>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, reactive, ref, watch } from 'vue'
import CircuitAdventureStageSvg from './CircuitAdventureStageSvg.vue'
import {
  CIRCUIT_ADVENTURE_PACK,
  actionCurrent,
  actionHint,
  calculateCircuitStars,
  isActionGoalComplete,
  isScienceLevelUnlocked,
  maxScienceStars,
  recommendedScienceLevel,
  recordAdventureResult,
  totalScienceStars,
  type AdventureProgress,
  type CircuitAdventureLevel,
  type CircuitLevelKind,
} from '@/utils/physics/science-adventure-shared'
import { loadDesktopAdventureProgress, saveDesktopAdventureProgress } from '@/utils/physics/adventure-storage'
import { trackEvent } from '@/utils/stats'

const props = defineProps<{ initialLevel?: number | null }>()
const pack = CIRCUIT_ADVENTURE_PACK
const levels = pack.levels
const choiceLetters = ['A', 'B', 'C', 'D']

const progress = ref<AdventureProgress>(loadDesktopAdventureProgress(pack.storageKey))
const view = ref<'map' | 'play' | 'clear' | 'finish'>('map')
const currentLevelNumber = ref(levels[0].level)
const control = reactive({ voltage: 12, resistance: 12, switchClosed: false })
const mistakes = ref(0)
const wrongPicks = ref<number[]>([])
const choiceLocked = ref(false)
const levelCompleting = ref(false)
const hintVisible = ref(false)
const celebrateKey = ref(0)
const earnedStars = ref(3)
const saveErrorVisible = ref(false)
const hasUnsavedProgress = ref(false)
const mapFeedback = ref('')
const lockedTarget = ref<CircuitAdventureLevel | null>(null)
let completeTimer: ReturnType<typeof setTimeout> | null = null

const currentLevel = computed(() => levels.find(item => item.level === currentLevelNumber.value) ?? levels[0])
const currentIndex = computed(() => Math.max(0, levels.findIndex(item => item.level === currentLevel.value.level)))
const nextLevelItem = computed(() => levels[currentIndex.value + 1])
const recommendedLevel = computed(() => recommendedScienceLevel(pack, progress.value))
const maxStars = computed(() => maxScienceStars(pack))
const totalStars = computed(() => totalScienceStars(pack, progress.value))
const completedCount = computed(() => levels.filter(item => (progress.value[item.level]?.plays ?? 0) > 0).length)
const totalBestScore = computed(() => levels.reduce((sum, item) => sum + (progress.value[item.level]?.bestScore ?? 0), 0))
const liveCurrent = computed(() => actionCurrent(currentLevel.value, control))
const potentialStars = computed(() => calculateCircuitStars(currentLevel.value.kind, mistakes.value))
const hasImperfectLevel = computed(() => levels.some(item => (progress.value[item.level]?.stars ?? 0) < 3))
const firstNotPerfectLevel = computed(() => levels.find(item => (progress.value[item.level]?.stars ?? 0) < 3)?.level ?? levels[0].level)

function starsText(stars: number): string {
  const value = Math.max(0, Math.min(3, Math.round(stars)))
  return `${'★'.repeat(value)}${'☆'.repeat(3 - value)}`
}

function kindLabel(kind: CircuitLevelKind): string {
  if (kind === 'switch') return '开关操作'
  if (kind === 'resistance') return '调阻挑战'
  return '情景问答'
}

function isUnlocked(level: number): boolean {
  return isScienceLevelUnlocked(progress.value, level)
}

function clearTimer() {
  if (completeTimer) {
    clearTimeout(completeTimer)
    completeTimer = null
  }
}

function tryLevel(level: number) {
  if (!isUnlocked(level)) {
    mapFeedback.value = '先通过前一关就能解锁'
    return
  }
  mapFeedback.value = ''
  startLevel(level)
}

function startLevel(level: number) {
  const target = levels.find(item => item.level === level)
  if (!target) {
    lockedTarget.value = null
    mapFeedback.value = '关卡参数无效'
    view.value = 'map'
    return
  }
  if (!isUnlocked(target.level)) {
    showLockedTarget(target)
    return
  }
  clearTimer()
  lockedTarget.value = null
  saveErrorVisible.value = false
  mapFeedback.value = ''
  currentLevelNumber.value = target.level
  control.voltage = target.initial.voltage
  control.resistance = target.initial.resistance
  control.switchClosed = target.initial.switchClosed
  mistakes.value = 0
  wrongPicks.value = []
  choiceLocked.value = false
  levelCompleting.value = false
  hintVisible.value = false
  earnedStars.value = 3
  view.value = 'play'
  trackEvent(pack.trackEvent, 'start', String(target.level), target.level)
}

function showLockedTarget(target: CircuitAdventureLevel) {
  clearTimer()
  lockedTarget.value = target
  mapFeedback.value = ''
  levelCompleting.value = false
  view.value = 'map'
}

function startRecommendedFromTarget() {
  const next = recommendedLevel.value
  lockedTarget.value = null
  startLevel(next)
}

function applyInitialLevel(level?: number | null) {
  if (typeof level !== 'number' || !Number.isInteger(level)) return
  startLevel(level)
}

watch(() => props.initialLevel, (next, prev) => {
  if (next !== prev) applyInitialLevel(next)
})
applyInitialLevel(props.initialLevel)

function toggleSwitch() {
  if (view.value !== 'play' || currentLevel.value.kind !== 'switch' || levelCompleting.value) return
  control.switchClosed = !control.switchClosed
  if (isActionGoalComplete(currentLevel.value, control)) scheduleFinish(650)
}

function bumpResistance(delta: number) {
  updateResistance(control.resistance + delta)
}

function onResistanceInput(event: Event) {
  updateResistance(Number((event.target as HTMLInputElement).value))
}

function updateResistance(value: number) {
  if (view.value !== 'play' || currentLevel.value.kind !== 'resistance' || levelCompleting.value || !Number.isFinite(value)) return
  const min = currentLevel.value.sliderMin ?? 1
  const max = currentLevel.value.sliderMax ?? 99
  control.resistance = Math.max(min, Math.min(max, Math.round(value)))
  if (isActionGoalComplete(currentLevel.value, control)) scheduleFinish(650)
}

function pickChoice(index: number) {
  if (view.value !== 'play' || currentLevel.value.kind !== 'choice' || choiceLocked.value || levelCompleting.value) return
  if (index === currentLevel.value.answer) {
    choiceLocked.value = true
  } else if (!wrongPicks.value.includes(index)) {
    wrongPicks.value = [...wrongPicks.value, index]
    mistakes.value += 1
  }
}

function choiceClass(index: number): string {
  if (choiceLocked.value) return index === currentLevel.value.answer ? 'correct' : 'disabled'
  if (wrongPicks.value.includes(index)) return 'wrong'
  return ''
}

function scheduleFinish(delay: number) {
  if (view.value !== 'play' || levelCompleting.value) return
  clearTimer()
  levelCompleting.value = true
  celebrateKey.value += 1
  completeTimer = setTimeout(finishLevel, delay)
}

function finishLevel() {
  clearTimer()
  if (view.value !== 'play') return
  earnedStars.value = calculateCircuitStars(currentLevel.value.kind, mistakes.value)
  progress.value = recordAdventureResult(progress.value, currentLevel.value.level, earnedStars.value)
  const saved = saveDesktopAdventureProgress(pack.storageKey, progress.value)
  saveErrorVisible.value = !saved
  hasUnsavedProgress.value = !saved
  levelCompleting.value = false
  view.value = 'clear'
  trackEvent(pack.trackEvent, 'complete', String(currentLevel.value.level), earnedStars.value)
}

function retrySaveProgress() {
  if (saveDesktopAdventureProgress(pack.storageKey, progress.value)) {
    saveErrorVisible.value = false
    hasUnsavedProgress.value = false
  }
}

function continueWithoutSaving() {
  saveErrorVisible.value = false
}

function goMap() {
  clearTimer()
  if (!hasUnsavedProgress.value) progress.value = loadDesktopAdventureProgress(pack.storageKey)
  saveErrorVisible.value = false
  levelCompleting.value = false
  view.value = 'map'
}

onBeforeUnmount(clearTimer)
</script>

<style scoped lang="scss">
.adventure-panel, .adventure-panel * { box-sizing: border-box; }
.adventure-panel { width: 100%; }
.adventure-body { display: flex; flex-direction: column; gap: 16px; }
.hero-card, .goal-card, .control-card, .result-card, .target-notice {
  background: var(--utools-bg-card);
  border: 1px solid var(--utools-border-primary);
  border-radius: 12px;
  padding: 18px;
}
.hero-card { display: flex; align-items: center; gap: 16px; }
.hero-icon { font-size: 42px; }
.eyebrow { color: var(--utools-primary); font-size: 13px; margin-bottom: 4px; }
h3 { margin: 0 0 6px; color: var(--utools-text-primary); font-size: 19px; }
p { margin: 0; color: var(--utools-text-secondary); line-height: 1.6; }
.target-notice { border-color: var(--utools-primary); display: flex; align-items: center; justify-content: space-between; flex-wrap: wrap; gap: 12px; }
.target-notice strong { color: var(--utools-text-primary); }
.summary-row { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 12px; }
.summary-row > div { background: var(--utools-bg-card); border: 1px solid var(--utools-border-primary); border-radius: 10px; padding: 14px 10px; display: flex; flex-direction: column; align-items: center; gap: 4px; }
.summary-row strong { color: var(--utools-primary); font-size: 22px; }
.summary-row span, .muted-tip { color: var(--utools-text-secondary); font-size: 13px; }
.map-actions { display: flex; align-items: center; flex-wrap: wrap; gap: 12px; }
.feedback-message { padding: 8px 12px; border-radius: 8px; background: var(--utools-bg-card); color: var(--utools-text-primary); }
.level-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(min(100%, 220px), 1fr)); gap: 12px; }
.level-card { text-align: left; display: flex; flex-direction: column; gap: 8px; padding: 16px; border: 1px solid var(--utools-border-primary); border-radius: 12px; background: var(--utools-bg-card); color: var(--utools-text-primary); cursor: pointer; min-width: 0; }
.level-card:hover, .level-card.current, .level-card.target { border-color: var(--utools-primary); }
.level-card.locked { opacity: 0.68; }
.level-card strong { font-size: 15px; }
.level-top { display: flex; justify-content: space-between; color: var(--utools-text-secondary); font-size: 13px; }
.level-kind { font-size: 12px; color: var(--utools-text-secondary); }
.level-stars, .stars, .result-stars { color: var(--el-color-warning); letter-spacing: 1px; }
.btn, .text-btn { min-height: 40px; border-radius: 8px; padding: 8px 16px; font-size: 14px; cursor: pointer; border: 1px solid transparent; }
.btn.primary { background: var(--utools-primary); border-color: var(--utools-primary); color: var(--utools-text-inverse); }
.btn.secondary { background: var(--utools-bg-card); border-color: var(--utools-border-primary); color: var(--utools-primary); }
.btn.small { min-height: 34px; padding: 5px 12px; font-size: 13px; }
.btn:disabled { opacity: 0.6; cursor: not-allowed; }
.text-btn { background: transparent; color: var(--utools-primary); border-color: transparent; }
button:focus-visible, input:focus-visible { outline: 3px solid color-mix(in srgb, var(--utools-primary) 45%, transparent); outline-offset: 2px; }
.play-top { display: flex; align-items: center; justify-content: space-between; gap: 10px; color: var(--utools-text-secondary); font-size: 14px; }
.goal-card { display: flex; align-items: center; gap: 14px; }
.goal-badge { font-size: 32px; }
.control-card { display: flex; flex-direction: column; gap: 14px; }
.switch-btn { width: 100%; }
.resistance-control { gap: 16px; }
.readout-row { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 10px; }
.readout-row > div { display: flex; flex-direction: column; gap: 4px; padding: 10px; border-radius: 8px; background: var(--utools-bg-page, var(--utools-bg-card)); }
.readout-row span { color: var(--utools-text-secondary); font-size: 12px; }
.readout-row strong { color: var(--utools-text-primary); font-size: 18px; }
.slider-label { display: flex; flex-direction: column; gap: 8px; color: var(--utools-text-primary); font-size: 14px; }
.slider-label input { width: 100%; accent-color: var(--utools-primary); }
.step-row { display: flex; flex-wrap: wrap; gap: 10px; }
.inline-hint, .hint-text { color: var(--utools-text-primary); font-size: 14px; }
.choice-card-list { display: flex; flex-direction: column; gap: 10px; }
.choice-card { display: flex; align-items: center; gap: 12px; min-height: 54px; padding: 12px 14px; border-radius: 10px; border: 1px solid var(--utools-border-primary); background: var(--utools-bg-card); color: var(--utools-text-primary); text-align: left; font-size: 14px; cursor: pointer; }
.choice-letter { display: inline-flex; align-items: center; justify-content: center; width: 28px; height: 28px; flex: 0 0 28px; border-radius: 50%; background: var(--utools-bg-page, var(--utools-bg-card)); color: var(--utools-primary); font-weight: 600; }
.choice-card.correct { border-color: var(--utools-primary); background: color-mix(in srgb, var(--utools-primary) 10%, var(--utools-bg-card)); }
.choice-card.wrong { border-color: var(--el-color-danger); opacity: 0.75; }
.choice-card.disabled { cursor: default; opacity: 0.7; }
.feedback-box { display: flex; flex-direction: column; align-items: flex-start; gap: 8px; padding: 14px; border-radius: 10px; background: var(--utools-bg-card); border: 1px solid var(--utools-border-primary); color: var(--utools-text-primary); }
.feedback-box span { color: var(--utools-text-secondary); font-size: 14px; line-height: 1.6; }
.feedback-box.success { border-color: var(--utools-primary); }
.hint-area { display: flex; flex-direction: column; align-items: flex-start; gap: 8px; }
.result-wrap { display: flex; justify-content: center; padding: 8px 0; }
.result-card { width: min(100%, 640px); text-align: center; display: flex; flex-direction: column; align-items: center; gap: 10px; padding: 26px; }
.result-icon { font-size: 44px; }
.result-stars { font-size: 28px; margin: 0; }
.explain-box { width: 100%; text-align: left; background: var(--utools-bg-page, var(--utools-bg-card)); border-radius: 10px; padding: 14px; margin: 6px 0; color: var(--utools-text-primary); }
.explain-box p, .finish-summary { margin-top: 6px; }
.save-error { width: 100%; padding: 14px; border: 1px solid var(--utools-primary); border-radius: 10px; text-align: left; display: flex; flex-direction: column; gap: 8px; color: var(--utools-text-primary); }
.result-actions { display: flex; flex-wrap: wrap; justify-content: center; gap: 10px; }
@media (max-width: 560px) {
  .hero-card, .goal-card { align-items: flex-start; padding: 14px; }
  .hero-icon { font-size: 30px; }
  .readout-row { grid-template-columns: 1fr; }
  .play-top { flex-wrap: wrap; }
  .summary-row { gap: 8px; }
  .summary-row strong { font-size: 19px; }
}
</style>
