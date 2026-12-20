<template>
  <view class="quiz-result" :class="themeClass">
    <AppBackground />
    <view v-if="result" class="result-card">
      <text class="result-emoji">{{ result.stars >= 2 ? '🎉' : '💪' }}</text>
      <text class="result-title">{{ titleText }}</text>
      <text class="result-stars">{{ '★'.repeat(result.stars) }}{{ '☆'.repeat(3 - result.stars) }}</text>
      <text class="result-score">{{ result.points }} 分</text>
      <view class="result-stats">
        <view class="stat-box">
          <text class="num ok">{{ result.correctCount }}</text>
          <text class="label">答对</text>
        </view>
        <view class="stat-box">
          <text class="num bad">{{ result.wrongCount }}</text>
          <text class="label">答错</text>
        </view>
        <view class="stat-box">
          <text class="num combo">{{ result.bestCombo }}</text>
          <text class="label">最高连击</text>
        </view>
      </view>
      <view class="result-actions">
        <button v-if="isMission" class="btn primary" @click="goMissionReview">
          去复习本次 {{ result.itemIds?.length || 3 }} 张卡
        </button>
        <button v-else class="btn primary" @click="retry">再来一次</button>
        <button v-if="isMission" class="btn" @click="retry">再答一次</button>
        <button class="btn" @click="goHome">{{ isMission ? '返回知识包' : '返回知识闯关' }}</button>
      </view>
    </view>
    <view v-else class="result-card empty-card">
      <text class="result-title">暂无结算结果</text>
      <button class="btn" @click="goHome">返回知识闯关</button>
    </view>
  </view>
</template>

<script setup lang="ts">
import { ref, computed } from 'vue'
import { onLoad } from '@dcloudio/uni-app'
import { loadLastQuizResult } from './quiz-storage'
import type { QuizLastResult } from '@/utils/quiz-types'

const result = ref<QuizLastResult | null>(null)
const isMission = computed(() => result.value?.origin === 'lab' && Boolean(result.value.missionId))

onLoad(() => {
  result.value = loadLastQuizResult()
})

const titleText = computed(() => {
  if (!result.value) return '本轮完成'
  if (isMission.value) return '电路挑战检验完成'
  if (result.value.mode === 'daily') return '今日挑战完成'
  if (result.value.mode === 'wrong') return '错题回炉完成'
  return `第 ${result.value.level} 关完成`
})

function retry() {
  if (!result.value) return
  const r = result.value
  const d = new Date(r.finishedAt)
  const date = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
  const missionQuery = isMission.value
    ? `&origin=lab&missionId=${encodeURIComponent(r.missionId!)}&packId=${encodeURIComponent(r.packId || '')}&itemIds=${encodeURIComponent((r.itemIds || []).join(','))}`
    : ''
  const url = `/subPackages/pages-quiz/quiz-play?category=${r.categoryId}&level=${r.level}&mode=${r.mode}&date=${date}&retry=${Date.now()}${missionQuery}`
  uni.redirectTo({ url })
}

function goMissionReview() {
  const r = result.value
  if (!r?.packId) return
  const itemIds = (r.itemIds || []).join(',')
  uni.redirectTo({
    url: `/subPackages/pages-knowledge/knowledge-practice?packId=${r.packId}&itemIds=${itemIds}&missionId=${r.missionId || ''}`,
  })
}

function goHome() {
  if (isMission.value && result.value?.packId) {
    uni.redirectTo({ url: `/subPackages/pages-knowledge/knowledge-detail?packId=${encodeURIComponent(result.value.packId)}` })
    return
  }
  uni.navigateBack({ delta: 2 })
}
</script>

<style scoped>
.quiz-result {
  min-height: 100vh;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 40rpx;
  box-sizing: border-box;
}

.result-card {
  width: 100%;
  background: var(--sr-card-glass);
  backdrop-filter: blur(16rpx);
  border-radius: 24rpx;
  padding: 48rpx 36rpx;
  display: flex;
  flex-direction: column;
  align-items: center;
  box-shadow: var(--sr-shadow);
}

.empty-card {
  gap: 36rpx;
}

.result-emoji {
  font-size: 72rpx;
}

.result-title {
  margin-top: 16rpx;
  font-size: 36rpx;
  font-weight: bold;
  color: var(--sr-text-strong);
}

.result-stars {
  margin-top: 16rpx;
  font-size: 52rpx;
  color: #d48806;
  letter-spacing: 8rpx;
}

.result-score {
  margin-top: 12rpx;
  font-size: 40rpx;
  font-weight: bold;
  color: var(--sr-primary);
}

.result-stats {
  width: 100%;
  margin-top: 32rpx;
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 16rpx;
}

.stat-box {
  background: var(--sr-card);
  border-radius: 16rpx;
  padding: 20rpx;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 6rpx;
}

.num {
  font-size: 40rpx;
  font-weight: bold;
}

.num.ok { color: var(--sr-primary); }
.num.bad { color: #e64340; }
.num.combo { color: #d48806; }

.label {
  font-size: 22rpx;
  color: var(--sr-text-3);
}

.result-actions {
  width: 100%;
  margin-top: 40rpx;
  display: flex;
  flex-direction: column;
  gap: 16rpx;
}

.btn {
  height: 88rpx;
  line-height: 88rpx;
  border-radius: 44rpx;
  background: var(--sr-card);
  color: var(--sr-primary);
  border: 2rpx solid var(--sr-primary);
  font-size: 28rpx;
  font-weight: bold;
}

.btn.primary {
  background: var(--sr-primary);
  color: var(--sr-on-primary);
}
</style>
