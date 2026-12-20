<template>
  <view v-if="isMission" class="mission-shell" :class="themeClass">
    <view v-if="!packReady" class="mission-warning">
      <text>任务关联知识卡缺失，可直接体验自由实验或返回知识库。</text>
      <button class="mission-btn small" @click="goKnowledgePack">查看电学知识包</button>
    </view>

    <CircuitMissionGame
      :step="currentStep"
      :step-done="stepDone || missionDone"
      :run-key="runKey"
      @step-complete="onStepComplete"
      @next="nextStep"
    />

    <view v-if="missionDone" class="mission-panel">
      <text class="panel-title">🎉 挑战成功！</text>
      <text class="panel-text">电压不变，电阻加倍，电流减半！你已完成全部 3 步。</text>
      <view class="card-chips">
        <view v-for="card in missionCards" :key="card.id" class="card-chip">
          <text class="chip-icon">💡</text>
          <text class="chip-title">{{ card.question }}</text>
        </view>
      </view>
      <text class="summary-tip">领取这 3 张知识卡，再闯 3 关巩固一下（知识库会同时加入完整电学包）。</text>
      <button class="mission-btn primary" :disabled="claiming || !packReady" @click="claimAndQuiz">
        🎁 领取知识卡，做 3 题
      </button>
      <view class="panel-secondary">
        <button class="mission-btn" @click="replayMission">再玩一次</button>
        <button class="mission-btn" @click="goBack">返回</button>
      </view>
    </view>
  </view>

  <template v-else>
    <ElectricityLab v-if="scene === 'electricity'" id="electricityLab" :initial-preset="initialPreset" />
    <OpticsLab v-else-if="scene === 'optics'" id="opticsLab" :initial-preset="initialPreset" />
    <MagnetismLab v-else id="magnetismLab" :initial-preset="initialPreset" />
  </template>
</template>

<script setup lang="ts">
import { ref } from 'vue'
import { onLoad } from '@dcloudio/uni-app'
import ElectricityLab from './components/ElectricityLab.vue'
import CircuitMissionGame from './components/CircuitMissionGame.vue'
import OpticsLab from './components/OpticsLab.vue'
import MagnetismLab from './components/MagnetismLab.vue'
import { getSimulationScene, isSimulationId, type SimulationId, type SimulationScene } from './utils/physics/simulation-registry'
import {
  CIRCUIT_BASIC_MISSION_ID,
  CIRCUIT_BASIC_STEPS,
  CIRCUIT_MISSION_ITEM_IDS,
  CIRCUIT_MISSION_PACK_ID,
  isCircuitMissionId,
} from './utils/physics/circuit-missions'
import { fetchKnowledgePack } from './utils/knowledge-pack-loader'
import './knowledge-pack-data'
import { useKnowledgeMemory } from './useKnowledgeMemory'
import { PHYSICS_LAB_ENABLED, QUIZ_ENABLED } from '@/utils/feature-flags'
import { markLabMissionCompleted, markLabMissionStarted } from '@/utils/lab-mission-storage'
import { trackEvent } from '@/utils/stats'
import type { KnowledgeItem } from '@/stores/useUtils/types'

const scene = ref<SimulationScene>('electricity')
const initialPreset = ref<SimulationId>('circuit-series')
const isMission = ref(false)
const currentStep = ref(0)
const completedSteps = ref<number[]>([])
const stepDone = ref(false)
const missionDone = ref(false)
const runKey = ref(0)
const missionCards = ref<KnowledgeItem[]>([])
const packReady = ref(true)
const claiming = ref(false)

function onStepComplete(step: number) {
  if (!isMission.value || completedSteps.value.includes(step) || !CIRCUIT_BASIC_STEPS[step]) return
  completedSteps.value.push(step)
  trackEvent('lab', 'step_complete', `${CIRCUIT_BASIC_MISSION_ID}:${CIRCUIT_BASIC_STEPS[step].stepId}`, step + 1)
  if (step >= CIRCUIT_BASIC_STEPS.length - 1) {
    missionDone.value = true
    stepDone.value = false
    markLabMissionCompleted(CIRCUIT_BASIC_MISSION_ID)
    trackEvent('lab', 'complete', CIRCUIT_BASIC_MISSION_ID)
  } else {
    stepDone.value = true
  }
}

function nextStep() {
  if (currentStep.value < CIRCUIT_BASIC_STEPS.length - 1) {
    currentStep.value++
    stepDone.value = false
  }
}

function replayMission() {
  currentStep.value = 0
  completedSteps.value = []
  stepDone.value = false
  missionDone.value = false
  runKey.value++
  trackEvent('lab', 'start', CIRCUIT_BASIC_MISSION_ID)
}

function goKnowledgePack() {
  uni.redirectTo({ url: `/subPackages/pages-knowledge/knowledge-detail?packId=${CIRCUIT_MISSION_PACK_ID}` })
}

function goBack() {
  if (getCurrentPages().length > 1) {
    uni.navigateBack()
  } else {
    uni.switchTab({ url: '/pages/index/index' })
  }
}

async function claimAndQuiz() {
  if (claiming.value) return
  if (!QUIZ_ENABLED || !packReady.value) {
    uni.showToast({ title: '闯关暂不可用，已打开知识包', icon: 'none' })
    goKnowledgePack()
    return
  }
  claiming.value = true
  try {
    const store = useKnowledgeMemory()
    store.loadImportedIds()
    await store.importPack(CIRCUIT_MISSION_PACK_ID)
    trackEvent('lab', 'card_save', CIRCUIT_BASIC_MISSION_ID, missionCards.value.length)
    uni.navigateTo({
      url: `/subPackages/pages-quiz/quiz-play?category=knowledge&origin=lab&missionId=${CIRCUIT_BASIC_MISSION_ID}&packId=${CIRCUIT_MISSION_PACK_ID}&itemIds=${CIRCUIT_MISSION_ITEM_IDS.join(',')}`,
      fail: () => uni.showToast({ title: '闯关页打开失败，可从知识包进入', icon: 'none' }),
    })
  } finally {
    claiming.value = false
  }
}

onLoad(async (opt: any) => {
  const presetId = opt?.presetId ?? opt?.preset
  if (isSimulationId(presetId)) {
    initialPreset.value = presetId
    scene.value = getSimulationScene(presetId)
  } else if (opt?.scene === 'electricity' || opt?.scene === 'optics' || opt?.scene === 'magnetism') {
    scene.value = opt.scene
  }

  if (!opt?.missionId) return
  if (!PHYSICS_LAB_ENABLED || !QUIZ_ENABLED || !isCircuitMissionId(opt.missionId) || scene.value !== 'electricity') {
    uni.showToast({ title: '任务模式暂不可用，已进入自由实验', icon: 'none' })
    return
  }

  isMission.value = true
  markLabMissionStarted(CIRCUIT_BASIC_MISSION_ID)
  trackEvent('lab', 'start', CIRCUIT_BASIC_MISSION_ID)
  try {
    const pack = await fetchKnowledgePack(CIRCUIT_MISSION_PACK_ID)
    missionCards.value = CIRCUIT_MISSION_ITEM_IDS
      .map(id => pack.items.find(item => item.id === id))
      .filter((item): item is KnowledgeItem => Boolean(item))
    packReady.value = missionCards.value.length === CIRCUIT_MISSION_ITEM_IDS.length
  } catch {
    packReady.value = false
  }
})
</script>

<style scoped>
.mission-shell {
  position: relative;
  min-height: 100vh;
  z-index: 0;
}

.mission-warning,
.mission-panel {
  margin: 0 16rpx 18rpx;
  padding: 24rpx 28rpx;
  border-radius: 16rpx;
  background: var(--sr-card);
  box-shadow: var(--sr-shadow);
}

.mission-warning {
  margin-top: 16rpx;
  margin-bottom: 0;
  font-size: 24rpx;
  color: var(--sr-text-2);
}

.panel-title {
  display: block;
  font-size: 32rpx;
  font-weight: 600;
  color: var(--sr-primary);
}

.panel-text {
  display: block;
  margin-top: 10rpx;
  font-size: 26rpx;
  line-height: 1.6;
  color: var(--sr-text);
}

.card-chips {
  display: flex;
  flex-direction: column;
  gap: 12rpx;
  margin-top: 18rpx;
}

.card-chip {
  display: flex;
  align-items: center;
  gap: 12rpx;
  padding: 16rpx 20rpx;
  border-radius: 14rpx;
  background: var(--sr-card-2);
}

.chip-icon {
  font-size: 28rpx;
}

.chip-title {
  flex: 1;
  font-size: 25rpx;
  font-weight: 600;
  color: var(--sr-text-strong);
}

.summary-tip {
  display: block;
  margin-top: 14rpx;
  font-size: 22rpx;
  line-height: 1.5;
  color: var(--sr-text-3);
}

.mission-btn {
  min-height: 76rpx;
  line-height: 76rpx;
  margin-top: 18rpx;
  border-radius: 38rpx;
  font-size: 26rpx;
  color: var(--sr-primary);
  background: var(--sr-card-2);
  border: 1rpx solid var(--sr-border);
}

.mission-btn.primary {
  color: var(--sr-on-primary);
  background: var(--sr-primary);
  border-color: var(--sr-primary);
}

.mission-btn.small {
  min-height: 64rpx;
  line-height: 64rpx;
  font-size: 24rpx;
}

.mission-btn::after {
  border: none;
}

.panel-secondary {
  display: flex;
  gap: 16rpx;
}

.panel-secondary .mission-btn {
  flex: 1;
}
</style>
