<template>
  <view class="home-container" :class="themeClass">
    <AppBackground />
    <view class="header">
      <text class="title">慢记</text>
      <text class="subtitle">按遗忘曲线安排今天的复习</text>
    </view>

    <!-- 今日任务区：打开即见"今天该学什么"，一步直达 -->
    <view class="today-task">
      <!-- 主任务卡：每日目标进度环（词库为空时保持"开始记忆之旅"引导分支） -->
      <view class="task-main" :class="{ done: goalAchieved }" @click="goToMainTask">
        <view class="task-main-info">
          <text class="task-main-title">{{ mainTitle }}</text>
          <text class="task-main-num">{{ mainNum }}</text>
          <text class="task-main-hint">{{ mainHint }}</text>
          <text v-if="!isLibraryEmpty" class="task-main-due">待复习 {{ reviewCount }} 词</text>
        </view>
        <!-- 目标进度环：CSS 双层半圆旋转方案，兼容各小程序基础库（不用 canvas / conic-gradient） -->
        <view v-if="!isLibraryEmpty" class="goal-ring">
          <view class="ring-half ring-half-right">
            <view class="ring-fill" :style="rightFillStyle"></view>
          </view>
          <view class="ring-half ring-half-left">
            <view class="ring-fill" :style="leftFillStyle"></view>
          </view>
          <view class="ring-hole">
            <text class="ring-num">{{ todayReviewed }}/{{ dailyGoal }}</text>
          </view>
        </view>
        <view v-if="isLibraryEmpty" class="task-main-action">去选词库</view>
      </view>
      <!-- 次级任务：文本记忆 / 错题 / 连续打卡 -->
      <view class="task-sub-list">
        <view class="task-sub" @click="goToTextMemory">
          <text class="task-sub-num">{{ textDueCount }}</text>
          <text class="task-sub-label">待背文本</text>
        </view>
        <view class="task-sub" @click="goToWrongWords">
          <text class="task-sub-num">{{ wrongWordsCount }}</text>
          <text class="task-sub-label">错题</text>
        </view>
        <view class="task-sub" @click="goToSignin">
          <text class="task-sub-num">{{ streakDays }}</text>
          <text class="task-sub-label">连续打卡</text>
        </view>
      </view>
    </view>

    <!-- 场景任务入口：实验与闯关开关同时开启时展示 -->
    <view v-if="showLabMission" class="lab-mission-card" :class="{ done: labMissionCompleted }" @click="goLabMission">
      <view class="lab-mission-icon">⚡</view>
      <view class="lab-mission-info">
        <text class="lab-mission-title">3 分钟电路挑战</text>
        <text class="lab-mission-sub">{{ labMissionCompleted ? '电路挑战已完成 · 去复习' : '闭合电路，再用欧姆定律完成两次读数挑战' }}</text>
      </view>
      <text class="lab-mission-action">{{ labMissionCompleted ? '去复习' : (labMissionStarted ? '继续挑战' : '开始挑战') }}</text>
    </view>

    <view class="stats-grid">
      <view class="stat-card" @click="goToWords">
        <text class="stat-num">{{ wordCount }}</text>
        <text class="stat-label">单词总数</text>
      </view>
      <view class="stat-card" @click="goToReview">
        <text class="stat-num">{{ reviewCount }}</text>
        <text class="stat-label">待复习</text>
      </view>
      <view class="stat-card" @click="goToWords">
        <text class="stat-num">{{ masteredCount }}</text>
        <text class="stat-label">已掌握</text>
      </view>
      <view class="stat-card" @click="goToWords">
        <text class="stat-num">{{ todayLearned }}</text>
        <text class="stat-label">今日学习</text>
      </view>
      <view class="stat-card bank-card" @click="goToWordbank">
        <text class="stat-num bank-name">{{ currentBankName }}</text>
        <text class="stat-label">词库管理 ›</text>
      </view>
    </view>

    <!-- #ifdef MP-WEIXIN || MP-TOUTIAO -->
    <view class="share-entry" @click="handleShare">
      <text class="share-entry-icon">📤</text>
      <text class="share-entry-text">分享今日进度</text>
    </view>
    <!-- #endif -->

    <view class="quick-actions">
      <view class="action-title-row">
        <view class="action-title">快速入口</view>
        <view class="action-edit" @click="editingEntries = !editingEntries">{{ editingEntries ? '完成' : '编辑' }}</view>
      </view>
      <!-- 编辑面板：点选要在宫格显示的功能，立即生效并记住选择 -->
      <view v-if="editingEntries" class="entry-edit-panel">
        <view
          v-for="entry in QUICK_ENTRIES"
          :key="entry.id"
          class="entry-edit-chip"
          :class="{ on: selectedEntryIds.includes(entry.id) }"
          @click="toggleEntry(entry.id)"
        >
          <text>{{ entry.icon }} {{ entry.text }}</text>
        </view>
        <view class="entry-edit-hint">点选要显示的功能，顺序与上方列表一致</view>
      </view>
      <view class="action-list">
        <!-- 宫格与今日任务区去重：开始复习（主任务卡）与每日打卡（次级条）不再出现在宫格 -->
        <view v-for="entry in quickEntries" :key="entry.id" class="action-item" @click="goToEntry(entry)">
          <view class="action-icon" :class="entry.cls">{{ entry.icon }}</view>
          <text class="action-text">{{ entry.text }}</text>
        </view>
        <view class="action-item" @click="goToAllFeatures">
          <view class="action-icon all">⋯</view>
          <text class="action-text">全部功能</text>
        </view>
      </view>
    </view>

    <!-- #ifdef MP-WEIXIN || MP-TOUTIAO -->
    <canvas
      type="2d"
      id="homeShareCanvas"
      class="share-canvas"
      :style="{ width: REVIEW_CARD_WIDTH + 'px', height: REVIEW_CARD_HEIGHT + 'px' }"
    />
    <SharePreview v-model="sharePreviewVisible" :image="shareImage" />
    <!-- #endif -->
  </view>
</template>

<script setup lang="ts">
import { ref, computed, onMounted, watch, getCurrentInstance } from 'vue'
import { onShow, onLoad, onShareAppMessage } from '@dcloudio/uni-app'
import { useMobileWords } from '@/stores/useMobileWords'
import { useTextMemory } from '@/stores/useTextMemory'
import { useSignin } from '@/stores/useSignin'
import { loadDailyGoal, countReviewedToday, getGoalProgress } from '@/utils/daily-goal'
import { loadOnboarded } from '@/utils/onboarding'
import { QUICK_ENTRIES, loadQuickEntryIds, saveQuickEntryIds, type QuickEntry } from '@/utils/home-quick-entries'
import { getEncourageText } from '@/utils/encourage'
import SharePreview from '@/components/SharePreview.vue'
import { renderCanvasCard } from '@/utils/share-card-canvas'
import {
  buildReviewShareInfo,
  drawReviewCard,
  REVIEW_CARD_WIDTH,
  REVIEW_CARD_HEIGHT,
} from '@/utils/review-share-card'
import { PHYSICS_LAB_ENABLED, QUIZ_ENABLED } from '@/utils/feature-flags'
import { isLabMissionStarted, loadLabMission } from '@/utils/lab-mission-storage'

const showLabMission = computed(() => PHYSICS_LAB_ENABLED && QUIZ_ENABLED)
const labMissionCompleted = ref(false)
const labMissionStarted = ref(false)

const goLabMission = () => {
  const url = labMissionCompleted.value
    ? '/subPackages/pages-knowledge/knowledge-practice?packId=physics-electricity&itemIds=physics-electricity-1,physics-electricity-7,physics-electricity-12&missionId=circuit-basic'
    : '/subPackages/pages-knowledge/physics-lab?missionId=circuit-basic'
  uni.navigateTo({ url })
}

const instance = getCurrentInstance()
const wordsStore = useMobileWords()
const textStore = useTextMemory()
const signinStore = useSignin()

const shareImage = ref('')
const sharePreviewVisible = ref(false)
const sharing = ref(false)

const wordCount = computed(() => wordsStore.wordCount)
const reviewCount = computed(() => wordsStore.reviewWords.length)

// 快速入口：用户可配置的宫格子集（uni storage 持久化），顺序固定为注册表顺序
const selectedEntryIds = ref<string[]>(loadQuickEntryIds())
const editingEntries = ref(false)
const quickEntries = computed(() => QUICK_ENTRIES.filter((e) => selectedEntryIds.value.includes(e.id)))
function toggleEntry(id: string) {
  const idx = selectedEntryIds.value.indexOf(id)
  if (idx >= 0) selectedEntryIds.value.splice(idx, 1)
  else selectedEntryIds.value.push(id)
  saveQuickEntryIds([...selectedEntryIds.value])
}
const goToEntry = (entry: QuickEntry) => {
  uni.navigateTo({ url: entry.url })
}

// 每日目标：默认 20 词，「我的」页可改；onShow 时重新读取（设置页返回后生效）
const dailyGoal = ref(loadDailyGoal())

// 连续打卡天数来自打卡 store
const streakDays = computed(() => signinStore.streakDays)

// 词库是否为空：新用户（0 词）与"今日已学完"是两种完全不同的状态，文案必须区分
const isLibraryEmpty = computed(() => wordsStore.wordCount === 0)

// 今日已复习数：与首页其他统计一致，仅统计当前词库
const todayStart = ref(new Date().setHours(0, 0, 0, 0))
const todayReviewed = computed(() => countReviewedToday(wordsStore.words, todayStart.value))

// 目标进度环状态与填充角度（0-360°）
const goalProgress = computed(() => getGoalProgress(todayReviewed.value, dailyGoal.value))
const goalAchieved = computed(() => goalProgress.value.achieved)
const ringAngle = computed(() => goalProgress.value.percent * 3.6)
// 右半环负责 0-180°：角度从 -180°（空）转到 0°（满）
const rightFillStyle = computed(() => ({
  transform: `rotate(${ringAngle.value <= 180 ? ringAngle.value - 180 : 0}deg)`
}))
// 左半环负责 180-360°：未过半时隐藏，过半后从 -180° 转到 0°
const leftFillStyle = computed(() => ({
  opacity: ringAngle.value > 180 ? 1 : 0,
  transform: `rotate(${ringAngle.value > 180 ? ringAngle.value - 360 : -180}deg)`
}))

// 达成时的鼓励语：达成瞬间随机取一句，之后保持稳定（不随 computed 重算而滚动）
const encourageText = ref('')
watch(goalAchieved, (achieved) => {
  if (achieved) encourageText.value = getEncourageText()
})

const mainTitle = computed(() => {
  if (isLibraryEmpty.value) return '开始你的记忆之旅'
  return goalAchieved.value ? '🎉 今日目标达成' : '今日目标'
})

const mainNum = computed(() => {
  if (isLibraryEmpty.value) return '词库还是空的'
  return goalAchieved.value ? `已复习 ${todayReviewed.value} 词` : `${todayReviewed.value} / ${dailyGoal.value}`
})

const mainHint = computed(() => {
  if (isLibraryEmpty.value) return '先导入一个内置词库，马上开始'
  if (goalAchieved.value) return encourageText.value || '太棒了，继续保持！'
  return reviewCount.value > 0 ? '点击继续复习 →' : '今天还没开始，点击复习 →'
})

// 文本记忆待背篇数（已接入遮挡回忆 SRS；无到期篇目时显示总篇数，保持入口可发现）
const textDueCount = computed(() => textStore.dueArticleCount || textStore.totalArticles)

// 错题数：低等级且复习过（与错题本页口径一致）
const wrongWordsCount = computed(() => {
  return wordsStore.words.filter(w => (w.level || 1) <= 2 && (w.reviewCount || 0) > 0).length
})
// 已掌握 = level ≥ 12（与桌面端 remember 口径一致），统计卡用，避免与上方次级任务的连续打卡重复
const masteredCount = computed(() => wordsStore.words.filter(w => (w.level || 0) >= 12).length)

// 今日学习 = 当前词库当天新增数 + 当天复习数
const todayLearned = computed(() => {
  const added = wordsStore.words.filter(w => w.addTime >= todayStart.value).length
  return added + todayReviewed.value
})

const currentBankName = computed(() => {
  const bank = wordsStore.getBankById(wordsStore.currentBankId)
  return bank?.name || '默认词库'
})

onMounted(() => {
  // 不 await，避免阻塞首屏渲染；数据加载后通过 watch 自动更新 UI
  wordsStore.loadWords()
  signinStore.refreshToday()
  textStore.load()
})

// 首次启动守卫：未写过引导标记则重定向到引导页；已引导用户读到标记即放行，无感
onLoad(() => {
  if (!loadOnboarded()) {
    uni.redirectTo({ url: '/pages/onboarding/onboarding' })
  }
})

// tab 页切回时刷新目标值（「我的」页修改后返回即生效）；复习进度本身由 store 响应式驱动
onShow(() => {
  signinStore.refreshToday()
  todayStart.value = new Date().setHours(0, 0, 0, 0)
  dailyGoal.value = loadDailyGoal()
  shareImage.value = ''
  sharePreviewVisible.value = false
  if (showLabMission.value) {
    labMissionCompleted.value = Boolean(loadLabMission('circuit-basic'))
    labMissionStarted.value = isLabMissionStarted('circuit-basic')
  }
})

/** 首页分享：生成今日复习卡并预览 */
async function handleShare() {
  if (isLibraryEmpty.value || todayReviewed.value <= 0) {
    uni.showToast({ title: '先复习几个词再分享吧', icon: 'none' })
    return
  }
  if (sharing.value) return
  sharing.value = true
  uni.showLoading({ title: '生成中' })
  try {
    shareImage.value = await renderCanvasCard(
      instance,
      'homeShareCanvas',
      REVIEW_CARD_WIDTH,
      REVIEW_CARD_HEIGHT,
      ctx => drawReviewCard(
        ctx,
        buildReviewShareInfo(
          new Date(),
          todayReviewed.value,
          streakDays.value,
          dailyGoal.value,
          wordsStore.wordCount
        )
      )
    )
    sharePreviewVisible.value = true
  } catch (e) {
    console.error('分享卡生成失败:', e)
    uni.showToast({ title: '分享图生成失败', icon: 'none' })
  } finally {
    uni.hideLoading()
    sharing.value = false
  }
}

onShareAppMessage(() => ({
  title: `我今天在慢记复习了 ${todayReviewed.value} 词，连续打卡 ${streakDays.value} 天`,
  path: '/pages/index/index',
  imageUrl: shareImage.value || '',
}))

const goToWords = () => {
  uni.switchTab({ url: '/pages/words/words' })
}

const goToReview = () => {
  uni.switchTab({ url: '/pages/review/review' })
}

// 主任务卡点击：空词库时引导去选词库，否则进入复习
const goToMainTask = () => {
  if (isLibraryEmpty.value) {
    goToWordbank()
  } else {
    goToReview()
  }
}

const goToSignin = () => {
  uni.navigateTo({ url: '/subPackages/pages-data/signin/signin' })
}

const goToWordbank = () => {
  uni.navigateTo({ url: '/subPackages/pages-data/wordbank/wordbank' })
}

const goToTextMemory = () => {
  uni.navigateTo({ url: '/subPackages/pages-memory/text-memory/text-memory' })
}

const goToWrongWords = () => {
  uni.navigateTo({ url: '/subPackages/pages-data/wrong-words/wrong-words' })
}

const goToAllFeatures = () => {
  uni.navigateTo({ url: '/pages/features/features' })
}
</script>

<style scoped>
.home-container {
  padding: 20rpx;
  min-height: 100vh;
}

.header {
  text-align: center;
  padding: 40rpx 0;
}

.title {
  font-size: 48rpx;
  font-weight: bold;
  color: var(--sr-primary);
  display: block;
}

.subtitle {
  font-size: 28rpx;
  color: var(--sr-text-2);
  margin-top: 10rpx;
  display: block;
}

/* ===== 今日任务区 ===== */
.today-task {
  margin-bottom: 30rpx;
}

.task-main {
  /* 毛玻璃卡片：透出背景图，支持 backdrop-filter 的平台呈磨砂质感 */
  background: var(--sr-card-glass);
  backdrop-filter: blur(16rpx);
  -webkit-backdrop-filter: blur(16rpx);
  border-radius: 24rpx;
  padding: 40rpx;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 20rpx;
  box-shadow: var(--sr-shadow);
}

/* 目标达成态：护眼绿底 */
.task-main.done {
  background: var(--sr-primary-bg);
}

.task-main-title {
  font-size: 28rpx;
  color: var(--sr-text-3);
  display: block;
}

.task-main-num {
  font-size: 56rpx;
  font-weight: bold;
  color: var(--sr-primary);
  margin-top: 10rpx;
  display: block;
}

.task-main-hint {
  font-size: 24rpx;
  color: var(--sr-text-3);
  margin-top: 16rpx;
  display: block;
}

/* 待复习数：主卡小字，保持可见但不抢进度环的视觉重心 */
.task-main-due {
  font-size: 22rpx;
  color: var(--sr-text-3);
  margin-top: 12rpx;
  display: block;
}

/* ===== 目标进度环：双层半圆旋转方案 =====
   外圈为轨道（--sr-primary-bg），左右两个半环各藏一个整圆色块（--sr-primary），
   按进度角度旋转拼出圆环，兼容所有小程序基础库 */
.goal-ring {
  position: relative;
  width: 160rpx;
  height: 160rpx;
  border-radius: 50%;
  background: var(--sr-primary-bg);
  flex-shrink: 0;
}

.ring-half {
  position: absolute;
  top: 0;
  width: 50%;
  height: 100%;
  overflow: hidden;
}

.ring-half-right {
  left: 50%;
}

.ring-half-left {
  left: 0;
}

.ring-fill {
  width: 200%;
  height: 100%;
  border-radius: 50%;
  background: var(--sr-primary);
}

.ring-half-right .ring-fill {
  transform-origin: left center;
}

.ring-half-left .ring-fill {
  margin-left: -100%;
  transform-origin: right center;
}

/* 中心遮罩圆：颜色跟随主卡底色（达成态同步变绿） */
.ring-hole {
  position: absolute;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  margin: auto;
  width: 116rpx;
  height: 116rpx;
  border-radius: 50%;
  background: var(--sr-card);
  display: flex;
  align-items: center;
  justify-content: center;
}

.task-main.done .ring-hole {
  background: var(--sr-primary-bg);
}

.ring-num {
  font-size: 24rpx;
  font-weight: bold;
  color: var(--sr-primary);
}

.task-main-action {
  background: var(--sr-primary);
  color: var(--sr-on-primary);
  font-size: 28rpx;
  font-weight: bold;
  padding: 20rpx 36rpx;
  border-radius: 50rpx;
  flex-shrink: 0;
}

.task-sub-list {
  display: flex;
  gap: 20rpx;
  margin-top: 20rpx;
}

.task-sub {
  flex: 1;
  background: var(--sr-card-glass);
  backdrop-filter: blur(16rpx);
  -webkit-backdrop-filter: blur(16rpx);
  border-radius: 16rpx;
  padding: 24rpx 0;
  text-align: center;
  box-shadow: var(--sr-shadow);
}

.task-sub-num {
  font-size: 40rpx;
  font-weight: bold;
  color: var(--sr-primary);
  display: block;
}

.task-sub-label {
  font-size: 24rpx;
  color: var(--sr-text-3);
  margin-top: 8rpx;
  display: block;
}

/* 场景任务卡 */
.lab-mission-card {
  display: flex;
  align-items: center;
  gap: 20rpx;
  margin-top: 20rpx;
  padding: 26rpx 28rpx;
  border-radius: 20rpx;
  background: var(--sr-card-glass);
  backdrop-filter: blur(16rpx);
  -webkit-backdrop-filter: blur(16rpx);
  box-shadow: var(--sr-shadow);
  border: 1rpx solid var(--sr-border);
}

.lab-mission-card.done {
  background: var(--sr-primary-bg);
  border-color: var(--sr-primary);
}

.lab-mission-icon {
  width: 72rpx;
  height: 72rpx;
  border-radius: 18rpx;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 36rpx;
  background: var(--sr-primary-bg);
  flex-shrink: 0;
}

.lab-mission-info {
  flex: 1;
  min-width: 0;
}

.lab-mission-title {
  display: block;
  font-size: 29rpx;
  font-weight: bold;
  color: var(--sr-text-strong);
}

.lab-mission-sub {
  display: block;
  margin-top: 8rpx;
  font-size: 23rpx;
  line-height: 1.45;
  color: var(--sr-text-2);
}

.lab-mission-action {
  flex-shrink: 0;
  padding: 12rpx 22rpx;
  border-radius: 30rpx;
  font-size: 24rpx;
  font-weight: bold;
  color: var(--sr-on-primary);
  background: var(--sr-primary);
}

.stats-grid {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 20rpx;
  margin: 30rpx 0;
}

.bank-card {
  grid-column: span 2;
}

.bank-name {
  font-size: 36rpx !important;
  color: var(--sr-primary) !important;
}

.stat-card {
  background: var(--sr-card-glass);
  backdrop-filter: blur(16rpx);
  -webkit-backdrop-filter: blur(16rpx);
  border-radius: 16rpx;
  padding: 30rpx;
  text-align: center;
  box-shadow: var(--sr-shadow);
}

.stat-num {
  font-size: 48rpx;
  font-weight: bold;
  color: var(--sr-primary);
  display: block;
}

.stat-label {
  font-size: 24rpx;
  color: var(--sr-text-2);
  margin-top: 10rpx;
  display: block;
}

.quick-actions {
  background: var(--sr-card-glass);
  backdrop-filter: blur(16rpx);
  -webkit-backdrop-filter: blur(16rpx);
  border-radius: 16rpx;
  padding: 30rpx;
  margin-top: 20rpx;
  box-shadow: var(--sr-shadow);
}

.action-title-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 20rpx;
}

.action-title {
  font-size: 32rpx;
  font-weight: bold;
  color: var(--sr-text);
}

.action-edit {
  font-size: 24rpx;
  color: var(--sr-primary);
  padding: 6rpx 20rpx;
  border-radius: 24rpx;
  background: var(--sr-primary-bg);
}

/* 快速入口编辑面板 */
.entry-edit-panel {
  display: flex;
  flex-wrap: wrap;
  gap: 12rpx;
  padding: 16rpx;
  margin-bottom: 20rpx;
  background: var(--sr-card-2);
  border-radius: 16rpx;
}

.entry-edit-chip {
  font-size: 24rpx;
  color: var(--sr-text-3);
  padding: 10rpx 20rpx;
  border-radius: 28rpx;
  background: var(--sr-card);
  border: 1rpx solid var(--sr-border);
}

.entry-edit-chip.on {
  color: var(--sr-primary);
  background: var(--sr-primary-bg);
  border-color: var(--sr-primary);
  font-weight: bold;
}

.entry-edit-hint {
  width: 100%;
  font-size: 20rpx;
  color: var(--sr-text-3);
}

.action-list {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 16rpx;
}

.action-item {
  text-align: center;
  padding: 20rpx 0;
}

.action-icon {
  width: 80rpx;
  height: 80rpx;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  margin: 0 auto;
  font-size: 32rpx;
  color: #fff;
  font-weight: bold;
}

/* 主色 #52796f 系列的低饱和同族色（分类配色，暗色下保留） */
.action-icon.dictation { background: #3d5a52; }
.action-icon.translate { background: var(--sr-primary-2); }
.action-icon.text { background: #6f9a8d; }
.action-icon.memory { background: #5c7a6b; }
.action-icon.addword { background: var(--sr-primary-2); }
.action-icon.all { background: #97b1a6; }
.action-icon.phonetic { background: #6f9a8d; }
.action-icon.phonics { background: #74937d; }
.action-icon.letter { background: #83a89a; }
.action-icon.speak { background: #5f8577; }
.action-icon.focus { background: #3d5a52; }
.action-icon.sentences { background: #8ba89c; }
.action-icon.palace { background: #4a6b62; }
.action-icon.knowledge { background: #83a89a; }
.action-icon.memorytest { background: #5c7a6b; }
.action-icon.grapher { background: #6b8f7f; }
.action-icon.wordbook { background: #74937d; }

.action-text {
  font-size: 24rpx;
  color: var(--sr-text-2);
  margin-top: 10rpx;
  display: block;
}

/* 分享入口：弱化于主任务卡，只作为传播动作 */
.share-entry {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 10rpx;
  margin-top: 24rpx;
  padding: 20rpx;
  border-radius: 20rpx;
  background: var(--sr-card-glass);
  backdrop-filter: blur(16rpx);
  -webkit-backdrop-filter: blur(16rpx);
  border: 1rpx solid var(--sr-border);
}

.share-entry-icon {
  font-size: 28rpx;
}

.share-entry-text {
  font-size: 26rpx;
  color: var(--sr-primary);
}

/* 离屏画布：只用于生成分享图，不占布局 */
.share-canvas {
  position: fixed;
  left: -9999px;
  top: -9999px;
}
</style>
