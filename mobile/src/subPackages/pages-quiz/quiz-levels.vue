<template>
  <view class="quiz-levels" :class="themeClass">
    <AppBackground />
    <view class="map-header">
      <text class="map-title">{{ catName }} · 关卡地图</text>
      <text class="map-sub">共 {{ totalLevels }} 关（由易到难） · 已通关 {{ summary.clearedLevels }} 关 · ★ {{ summary.earnedStars }}/{{ summary.maxStars }}</text>
      <text class="map-tip">上一关获得 ≥1 星即可解锁下一关，每关 {{ LEVEL_SIZE }} 题；满三星后仍可重玩。</text>
    </view>

    <view v-if="loadError" class="empty-box">
      <text class="empty-text">{{ loadError }}</text>
      <button class="btn primary" @click="goBack">返回</button>
    </view>

    <view v-else class="level-grid">
      <view
        v-for="item in items"
        :key="item.level"
        class="level-card"
        :class="{ locked: !item.unlocked, cleared: item.stars > 0 }"
        :data-level="item.level"
        @click="playLevel(item)"
      >
        <view class="level-top">
          <text class="level-title">{{ item.unlocked ? `第 ${item.level} 关` : `🔒 ${item.level}` }}</text>
          <text class="level-tier">{{ item.tierLabel }}</text>
        </view>
        <text class="level-count">{{ item.count }} 题</text>
        <text class="level-stars">{{ '★'.repeat(item.stars) }}{{ '☆'.repeat(3 - item.stars) }}</text>
      </view>
    </view>
  </view>
</template>

<script setup lang="ts">
import { ref, computed } from 'vue'
import { onLoad, onShow } from '@dcloudio/uni-app'
import { QUIZ_ENABLED } from '@/utils/feature-flags'
import { CATEGORY_DATA } from './data'
import { loadQuizProgress } from './quiz-storage'
import {
  LEVEL_SIZE,
  getCategoryProgressSummary,
  getLevelCount,
  isLevelUnlocked,
  levelTierLabel,
  progressKey,
} from './quiz-engine'
import type { QuizCategoryId, QuizProgress } from '@/utils/quiz-types'

const categoryId = ref<QuizCategoryId>('idiom')
const progress = ref<QuizProgress>({})
const loadError = ref('')

const NAMES: Record<QuizCategoryId, string> = {
  idiom: '成语闯关', word: '单词闯关', knowledge: '知识库闯关', poetry: '诗词闯关', sentence: '句子闯关',
}

const catName = computed(() => NAMES[categoryId.value])
const totalLevels = computed(() => getLevelCount(CATEGORY_DATA[categoryId.value].questions))
const summary = computed(() => getCategoryProgressSummary(progress.value, categoryId.value, totalLevels.value))
const items = computed(() => {
  const total = totalLevels.value
  const count = CATEGORY_DATA[categoryId.value].questions.length
  return Array.from({ length: total }, (_, i) => {
    const lv = i + 1
    return {
      level: lv,
      count: Math.floor((lv * count) / total) - Math.floor(((lv - 1) * count) / total),
      tierLabel: levelTierLabel(lv, total),
      stars: progress.value[progressKey(categoryId.value, lv)]?.stars ?? 0,
      unlocked: isLevelUnlocked(progress.value, categoryId.value, lv),
    }
  })
})

onLoad((opt: any) => {
  if (!QUIZ_ENABLED) {
    loadError.value = '知识闯关暂未开放'
    return
  }
  if (opt?.category && opt.category in CATEGORY_DATA) categoryId.value = opt.category
})

onShow(() => {
  progress.value = loadQuizProgress()
})

function playLevel(item: { level: number; unlocked: boolean }) {
  if (!item.unlocked) {
    uni.showToast({ title: `先通关第 ${item.level - 1} 关（至少 1 星）`, icon: 'none' })
    return
  }
  uni.navigateTo({
    url: `/subPackages/pages-quiz/quiz-play?category=${categoryId.value}&level=${item.level}&mode=level`,
  })
}

function goBack() {
  if (getCurrentPages().length > 1) uni.navigateBack()
  else uni.redirectTo({ url: '/subPackages/pages-quiz/quiz-home' })
}
</script>

<style scoped>
.quiz-levels {
  min-height: 100vh;
  padding: 24rpx 24rpx calc(32rpx + env(safe-area-inset-bottom));
  box-sizing: border-box;
}
.map-header {
  background: var(--sr-card-glass);
  border-radius: 20rpx;
  padding: 28rpx;
  display: flex;
  flex-direction: column;
  gap: 10rpx;
}
.map-title { font-size: 34rpx; font-weight: bold; color: var(--sr-text-strong); }
.map-sub { font-size: 24rpx; color: var(--sr-primary); font-weight: bold; }
.map-tip { font-size: 22rpx; color: var(--sr-text-2); line-height: 1.5; }
.level-grid {
  margin-top: 24rpx;
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 16rpx;
}
.level-card {
  background: var(--sr-card);
  border: 2rpx solid var(--sr-border);
  border-radius: 16rpx;
  padding: 20rpx;
  display: flex;
  flex-direction: column;
  gap: 8rpx;
}
.level-card.cleared { border-color: var(--sr-primary); }
.level-card.locked { opacity: 0.5; }
.level-top { display: flex; justify-content: space-between; align-items: center; }
.level-title { font-size: 26rpx; font-weight: bold; color: var(--sr-text-strong); }
.level-tier { font-size: 20rpx; color: var(--sr-text-3); }
.level-count { font-size: 22rpx; color: var(--sr-text-2); }
.level-stars { font-size: 24rpx; color: #d48806; letter-spacing: 2rpx; }
.empty-box { margin-top: 60rpx; display: flex; flex-direction: column; align-items: center; gap: 24rpx; }
.empty-text { font-size: 28rpx; color: var(--sr-text-2); }
.btn { border-radius: 40rpx; font-size: 26rpx; }
.btn.primary { background: var(--sr-primary); color: var(--sr-on-primary); }
</style>
