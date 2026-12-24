<template>
  <view class="quiz-home" :class="themeClass">
    <AppBackground />
    <view class="hero-card">
      <text class="hero-emoji">🎯</text>
      <text class="hero-title">知识闯关</text>
      <text class="hero-sub">每天十分钟，把知识变成闯关积分</text>
    </view>

    <view class="quick-actions">
      <button class="action-btn primary" @click="startDaily">📅 今日挑战</button>
      <button class="action-btn" @click="startWrong">
        📖 错题回炉（{{ wrongCount }}）
      </button>
    </view>

    <view class="section-title">选择分类</view>
    <view class="category-list">
      <view
        v-for="cat in categories"
        :key="cat.id"
        class="category-card"
        :class="{ disabled: !cat.enabled }"
        @click="startCategory(cat)"
      >
        <view class="cat-icon">{{ cat.icon }}</view>
        <view class="cat-info">
          <view class="cat-name-row">
            <text class="cat-name">{{ cat.name }}</text>
            <text v-if="!cat.enabled" class="cat-badge">即将开放</text>
            <text v-else class="cat-stars">{{ starsText(cat.id) }}</text>
          </view>
          <text class="cat-desc">{{ cat.desc }}</text>
          <view class="cat-bottom-row">
            <text class="cat-count">{{ cat.enabled ? catSummary(cat.id) : `${cat.count} 题 · 第 2 批开放` }}</text>
            <text v-if="cat.enabled" class="cat-levels-btn" @click.stop="openLevels(cat)">选关 ›</text>
          </view>
        </view>
        <text class="cat-arrow">›</text>
      </view>
    </view>
  </view>
</template>

<script setup lang="ts">
import { ref, computed } from 'vue'
import { onShow } from '@dcloudio/uni-app'
import { QUIZ_ENABLED } from '@/utils/feature-flags'
import { CATEGORY_DATA } from './data'
import { loadQuizProgress, loadQuizWrongQuestions } from './quiz-storage'
import { getCategoryProgressSummary, getLevelCount, getRecommendedLevel } from './quiz-engine'
import type { QuizCategoryId, QuizProgress } from '@/utils/quiz-types'

interface CategoryCard {
  id: QuizCategoryId
  icon: string
  name: string
  desc: string
  enabled: boolean
  count: number
  plays: number
}

const progress = ref<QuizProgress>({})
const wrongCount = ref(0)

const categories = computed<CategoryCard[]>(() => [
  {
    id: 'idiom',
    icon: '🀄',
    name: '成语闯关',
    desc: '看释义选成语，积累典故与用法',
    enabled: QUIZ_ENABLED,
    count: CATEGORY_DATA.idiom.questions.length,
    plays: categoryPlays('idiom'),
  },
  {
    id: 'word',
    icon: '🔤',
    name: '单词闯关',
    desc: '高频四级词速记，看单词选释义',
    enabled: QUIZ_ENABLED,
    count: CATEGORY_DATA.word.questions.length,
    plays: categoryPlays('word'),
  },
  {
    id: 'knowledge',
    icon: '📚',
    name: '知识库闯关',
    desc: '数学、物理、文史与常识混合挑战',
    enabled: QUIZ_ENABLED,
    count: CATEGORY_DATA.knowledge.questions.length,
    plays: categoryPlays('knowledge'),
  },
  {
    id: 'poetry',
    icon: '📜',
    name: '诗词闯关',
    desc: '补全诗句、作者与朝代配对',
    enabled: QUIZ_ENABLED,
    count: CATEGORY_DATA.poetry.questions.length,
    plays: categoryPlays('poetry'),
  },
  {
    id: 'sentence',
    icon: '💬',
    name: '句子闯关',
    desc: '常用英语句型与场景表达',
    enabled: QUIZ_ENABLED,
    count: CATEGORY_DATA.sentence.questions.length,
    plays: categoryPlays('sentence'),
  },
])

function categoryPlays(id: QuizCategoryId): number {
  return Object.entries(progress.value)
    .filter(([key]) => key.startsWith(`${id}:`))
    .reduce((sum, [, item]) => sum + (item.plays ?? 0), 0)
}

function totalLevelsOf(id: QuizCategoryId): number {
  return getLevelCount(CATEGORY_DATA[id].questions)
}

function catSummary(id: QuizCategoryId): string {
  const s = getCategoryProgressSummary(progress.value, id, totalLevelsOf(id))
  return `${s.totalLevels} 关 · 已通关 ${s.clearedLevels} 关`
}

function starsText(id: QuizCategoryId): string {
  const s = getCategoryProgressSummary(progress.value, id, totalLevelsOf(id))
  return s.earnedStars > 0 ? `★ ${s.earnedStars}` : '未挑战'
}

function startCategory(cat: CategoryCard) {
  if (!cat.enabled) {
    uni.showToast({ title: '该分类将在第 2 批开放', icon: 'none' })
    return
  }
  const level = getRecommendedLevel(progress.value, cat.id, totalLevelsOf(cat.id))
  uni.navigateTo({ url: `/subPackages/pages-quiz/quiz-play?category=${cat.id}&level=${level}&mode=level` })
}

function openLevels(cat: CategoryCard) {
  if (!cat.enabled) return
  uni.navigateTo({ url: `/subPackages/pages-quiz/quiz-levels?category=${cat.id}` })
}

function todaySeed(): string {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

function startDaily() {
  const d = new Date()
  const dayOfYear = Math.floor((d.getTime() - new Date(d.getFullYear(), 0, 0).getTime()) / 86400000)
  uni.navigateTo({
    url: `/subPackages/pages-quiz/quiz-play?category=knowledge&level=${dayOfYear}&mode=daily&date=${todaySeed()}`,
  })
}

function startWrong() {
  if (wrongCount.value === 0) {
    uni.showToast({ title: '还没有错题，先去闯一关吧', icon: 'none' })
    return
  }
  uni.navigateTo({ url: '/subPackages/pages-quiz/quiz-play?category=knowledge&level=1&mode=wrong' })
}

onShow(() => {
  progress.value = loadQuizProgress()
  wrongCount.value = loadQuizWrongQuestions().length
})
</script>

<style scoped>
.quiz-home {
  min-height: 100vh;
  padding: 24rpx 24rpx calc(32rpx + env(safe-area-inset-bottom));
  box-sizing: border-box;
}

.hero-card {
  background: var(--sr-card-glass);
  backdrop-filter: blur(16rpx);
  border-radius: 20rpx;
  padding: 32rpx;
  display: flex;
  flex-direction: column;
  align-items: center;
  box-shadow: var(--sr-shadow);
}

.hero-emoji {
  font-size: 56rpx;
}

.hero-title {
  margin-top: 8rpx;
  font-size: 40rpx;
  font-weight: bold;
  color: var(--sr-text-strong);
}

.hero-sub {
  margin-top: 8rpx;
  font-size: 24rpx;
  color: var(--sr-text-2);
}

.quick-actions {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 16rpx;
  margin-top: 24rpx;
}

.action-btn {
  height: 80rpx;
  line-height: 80rpx;
  border-radius: 16rpx;
  background: var(--sr-card);
  color: var(--sr-primary);
  border: 2rpx solid var(--sr-primary);
  font-size: 26rpx;
  font-weight: bold;
}

.action-btn.primary {
  background: var(--sr-primary);
  color: var(--sr-on-primary);
  border-color: var(--sr-primary);
}

.section-title {
  margin: 32rpx 8rpx 16rpx;
  font-size: 28rpx;
  font-weight: bold;
  color: var(--sr-text-strong);
}

.category-list {
  display: flex;
  flex-direction: column;
  gap: 16rpx;
}

.category-card {
  display: flex;
  align-items: center;
  gap: 20rpx;
  padding: 24rpx;
  background: var(--sr-card-glass);
  backdrop-filter: blur(16rpx);
  border-radius: 16rpx;
  border: 2rpx solid var(--sr-border);
}

.category-card.disabled {
  opacity: 0.55;
}

.cat-icon {
  width: 72rpx;
  height: 72rpx;
  border-radius: 16rpx;
  background: var(--sr-primary-bg);
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 36rpx;
}

.cat-info {
  flex: 1;
  display: flex;
  flex-direction: column;
  gap: 4rpx;
}

.cat-name-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.cat-name {
  font-size: 30rpx;
  font-weight: bold;
  color: var(--sr-text-strong);
}

.cat-badge {
  font-size: 20rpx;
  color: var(--sr-text-3);
  background: var(--sr-card-2);
  padding: 2rpx 10rpx;
  border-radius: 8rpx;
}

.cat-stars {
  font-size: 22rpx;
  color: #d48806;
}

.cat-desc {
  font-size: 24rpx;
  color: var(--sr-text-2);
}

.cat-count {
  font-size: 22rpx;
  color: var(--sr-text-3);
}

.cat-bottom-row {
  margin-top: 4rpx;
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.cat-levels-btn {
  font-size: 22rpx;
  color: var(--sr-primary);
  border: 1rpx solid var(--sr-primary);
  border-radius: 20rpx;
  padding: 2rpx 16rpx;
}

.cat-arrow {
  font-size: 40rpx;
  color: var(--sr-text-3);
}
</style>
