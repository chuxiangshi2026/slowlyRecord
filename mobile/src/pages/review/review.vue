<template>
  <view class="review-container sr-page" :class="themeClass">
    <AppBackground />
    <view v-if="!currentWord" class="empty-state sr-surface">
      <text class="empty-text">{{ emptyTitle }}</text>
      <text class="empty-hint">{{ emptyHint }}</text>
      <button v-if="wordsStore.customReviewWords !== null" class="btn-start-review" @click="goToWords">返回单词列表</button>
      <template v-else>
        <button v-if="canStartReview" class="btn-start-review" @click="onStartReviewClick">{{ earlyReviewText }}</button>
        <button v-else class="btn-start-review" @click="goToWords">去添加单词</button>
        <button v-if="wordsStore.words.length > 0" class="btn-secondary" @click="goToDictation">练拼写</button>
      </template>
    </view>

    <view v-else class="review-area">
      <view class="progress-bar-top">
        <text class="progress-text">{{ currentIndex + 1 }} / {{ sessionWords.length }}</text>
        <view class="progress-track"><view class="progress-fill" :style="{ width: progressPercent + '%' }"></view></view>
        <button class="more-btn" hover-class="press" :hover-stay-time="120" @click="openMoreMenu">更多</button>
      </view>

      <LevelUpFloat v-if="levelUpFloat" :from="levelUpFloat.from" :to="levelUpFloat.to" />

      <view v-if="showGestureHints" class="gesture-hints">
        <text class="hint-left">左划 忘记</text>
        <text class="hint-right">右划 认识</text>
      </view>

      <view class="card-wrapper">
        <view v-if="!cardFlipped" class="review-card card-front" :class="{ swiping: isSwiping }" :style="cardStyle" @touchstart.stop="handleTouchStart" @touchmove.stop="handleTouchMove" @touchend.stop="handleTouchEnd" @longpress.stop="handleLongPress" @tap="onCardTap">
          <view class="card-top-bar"><text class="level-badge">Lv{{ currentWord.level || 1 }}</text></view>
          <button class="btn-play" hover-class="press" @tap.stop="playWord(true)">发音</button>
          <view class="word-section">
            <text class="word-text">{{ currentWord.word }}</text>
            <text class="phonetic" v-if="currentWord.phonetic">{{ currentWord.phonetic }}</text>
            <text class="flip-hint">轻点查看释义 · 长按管理</text>
          </view>
          <view v-if="swipeDirection === 'left'" class="swipe-overlay left"><text class="swipe-text">忘记</text></view>
          <view v-if="swipeDirection === 'right'" class="swipe-overlay right"><text class="swipe-text">认识</text></view>
        </view>

        <view v-else class="review-card card-back" :class="{ swiping: isSwiping }" :style="cardStyle" @touchstart.stop="handleTouchStart" @touchmove.stop="handleTouchMove" @touchend.stop="handleTouchEnd" @longpress.stop="handleLongPress" @tap="onCardTap">
          <view class="card-top-bar"><text class="level-badge">Lv{{ currentWord.level || 1 }}</text></view>
          <button class="btn-play" hover-class="press" @tap.stop="playWord(true)">发音</button>
          <view class="word-section">
            <text class="word-text">{{ currentWord.word }}</text>
            <text v-if="currentWord.phonetic" class="phonetic">{{ currentWord.phonetic }}</text>
            <text class="word-meaning">{{ displayMeaning }}</text>
            <text v-if="currentWord.example" class="word-example">{{ currentWord.example }}</text>
            <text v-if="offlineDictMeaning && offlineDictMeaning !== currentWord.meaning" class="offline-meaning">补充释义：{{ offlineDictMeaning }}</text>
          </view>
          <view v-if="swipeDirection === 'left'" class="swipe-overlay left"><text class="swipe-text">忘记</text></view>
          <view v-if="swipeDirection === 'right'" class="swipe-overlay right"><text class="swipe-text">认识</text></view>
        </view>
      </view>

      <view class="action-buttons">
        <button class="btn-forget" hover-class="press" :hover-stay-time="120" @click="handleForget">忘记</button>
        <button class="btn-remember" hover-class="press" :hover-stay-time="120" @click="handleRemember">认识</button>
      </view>
    </view>

    <view v-if="showUndoBar && !showComplete" class="undo-bar" @click="undoLastJudgement">
      <text class="undo-text">{{ undoLabel }}</text>
      <text class="undo-btn">撤销</text>
    </view>

    <view v-if="showComplete" class="complete-overlay">
      <view class="complete-card sr-surface">
        <view class="complete-check">✓</view>
        <text class="complete-title">今日任务已完成</text>
        <view class="complete-stats">
          <view class="stat"><text class="stat-value">{{ sessionWords.length }}</text><text class="stat-label">本次学习</text></view>
          <view class="stat"><text class="stat-value success">{{ rememberCount }}</text><text class="stat-label">认识</text></view>
          <view class="stat"><text class="stat-value error">{{ forgetCount }}</text><text class="stat-label">忘记</text></view>
        </view>
        <view class="complete-guides">
          <button v-if="canGoDictation" class="btn-guide" @click="goAfterReview('/subPackages/pages-tools/dictation/dictation')">练拼写</button>
          <button v-if="wrongWordsCount > 0" class="btn-guide" @click="goAfterReview('/subPackages/pages-data/wrong-words/wrong-words')">看错题（{{ wrongWordsCount }}）</button>
          <button v-if="!signinStore.hasSignedToday" class="btn-guide" @click="goAfterReview('/subPackages/pages-data/signin/signin')">去打卡</button>
          <!-- #ifdef MP-WEIXIN || MP-TOUTIAO -->
          <button class="btn-guide" @click="handleShareResult">分享战绩</button>
          <!-- #endif -->
        </view>
        <button class="btn-done" @click="finishReviewAndExit">完成</button>
      </view>
    </view>

    <view v-if="showDeleteConfirm" class="complete-overlay">
      <view class="complete-card sr-surface">
        <text class="complete-title">删除这个单词？</text>
        <text class="delete-word">{{ currentWord?.word }}</text>
        <text class="delete-hint">删除后将无法恢复</text>
        <view class="popup-actions">
          <button class="btn-cancel" @click="showDeleteConfirm = false">取消</button>
          <button class="btn-confirm-delete" @click="confirmDelete">删除</button>
        </view>
      </view>
    </view>

    <!-- #ifdef MP-WEIXIN || MP-TOUTIAO -->
    <canvas type="2d" id="reviewShareCanvas" class="share-canvas" :style="{ width: REVIEW_CARD_WIDTH + 'px', height: REVIEW_CARD_HEIGHT + 'px' }" />
    <SharePreview v-model="sharePreviewVisible" :image="shareImage" />
    <!-- #endif -->
  </view>
</template>


<script setup lang="ts">
import { backToWords } from "@/utils/navigation"
import { ref, computed, onMounted, onUnmounted, watch, getCurrentInstance } from 'vue'
import { onShow, onUnload, onShareAppMessage } from '@dcloudio/uni-app'
import { useMobileWords, type MobileWord, snapshotReviewState, type WordReviewState } from '@/stores/useMobileWords'
import { useTheme } from '@/stores/useTheme'
import { useSignin } from '@/stores/useSignin'
import { speakWord, stopSpeaking, prefetchWords } from '@/utils/word-audio'
import { queryOfflineDict } from '@/stores/useUtils/offline-dict'
import { vibrateOnJudge } from '@/utils/practice-feedback'
import LevelUpFloat from '@/components/LevelUpFloat.vue'
import SharePreview from '@/components/SharePreview.vue'
import { renderCanvasCard } from '@/utils/share-card-canvas'
import {
  buildReviewShareInfo,
  drawReviewCard,
  REVIEW_CARD_WIDTH,
  REVIEW_CARD_HEIGHT,
} from '@/utils/review-share-card'
import { loadDailyGoal, countReviewedToday, checkGoalJustAchieved, DEFAULT_DAILY_GOAL } from '@/utils/daily-goal'
import { useAchievements } from '@/stores/useAchievements'
import { trackEvent } from '@/utils/stats'
import { markFirstReviewComplete } from '@/utils/first-review'

const instance = getCurrentInstance()
const wordsStore = useMobileWords()
const signinStore = useSignin()
const themeStore = useTheme()
// 卡片模式专属背景（主包 static，主题双版由 scripts/render-card-bg-pngs.cjs 预渲染）
const currentIndex = ref(0)
const isFlipped = ref(false)
const showComplete = ref(false)
const showDeleteConfirm = ref(false)

watch(showComplete, (done) => {
  if (!done) return
  trackEvent('review', 'complete')
  if (markFirstReviewComplete()) trackEvent('review', 'first_complete')
})
const rememberCount = ref(0)
const forgetCount = ref(0)
const shareImage = ref('')
const sharePreviewVisible = ref(false)
const sharing = ref(false)

// 每日目标：判定后据此给出"目标达成"轻反馈，进入页面时读取
const dailyGoal = ref(DEFAULT_DAILY_GOAL)

/** 判定后检查今日复习数是否恰好跨过目标线，跨过则轻 toast（不打断判定流程） */
const checkGoalReached = (before: number) => {
  const after = countReviewedToday(wordsStore.allWords)
  if (checkGoalJustAchieved(before, after, dailyGoal.value)) {
    uni.showToast({ title: '🎯 今日目标达成', icon: 'none' })
  }
}

// 翻面自动发音开关：默认开，持久化到 storage
const AUTOPLAY_STORAGE_KEY = 'slowlyrecord-review-autoplay'
const autoPlay = ref(true)

// 卡片模式：学习模式（默认，直接显示释义）/ 复习模式（隐藏释义先回忆，点击翻面）；持久化到 storage
const DIRECT_MEANING_STORAGE_KEY = 'slowlyrecord-review-direct-meaning'
const directMeaning = ref(true)

// 卡片实际是否展示释义面：点击翻面 或 开启「直接释义」
const cardFlipped = computed(() => isFlipped.value || directMeaning.value)

const toggleAutoPlay = () => {
  autoPlay.value = !autoPlay.value
  try {
    uni.setStorageSync(AUTOPLAY_STORAGE_KEY, autoPlay.value)
  } catch {
    // 存储失败不影响本次使用
  }
}

const toggleDirectMeaning = () => {
  directMeaning.value = !directMeaning.value
  try {
    uni.setStorageSync(DIRECT_MEANING_STORAGE_KEY, directMeaning.value)
  } catch {
    // 存储失败不影响本次使用
  }
}

// 撤销：只保留最近一次的判定快照（字段快照 + 判定类型），配合浮动条撤回
interface LastJudgement {
  wordId: string
  state: WordReviewState
  label: string
  stat: 'remember' | 'forget' | 'forever'
}
const lastJudgement = ref<LastJudgement | null>(null)
const showUndoBar = ref(false)
const undoLabel = ref('')
let undoTimer: ReturnType<typeof setTimeout> | null = null
let cardAnimationTimer: ReturnType<typeof setTimeout> | null = null
let gestureHandled = false

// 升级飘字：Lv 提升时短暂展示「Lv5 → 6」，1s 后消失（降级不飘，负反馈已有标红）
const levelUpFloat = ref<{ from: number; to: number } | null>(null)
let levelUpTimer: ReturnType<typeof setTimeout> | null = null
function triggerLevelUp(from: number, to: number) {
  levelUpFloat.value = { from, to }
  if (levelUpTimer) clearTimeout(levelUpTimer)
  levelUpTimer = setTimeout(() => {
    levelUpFloat.value = null
    levelUpTimer = null
  }, 1000)
}

// 会话快照：本次复习的单词列表，进入页面时冻结
// 用快照而不是 store.reviewWords，确保：
// 1) 中途退出再回来能保留进度（结合 localStorage 持久化）
// 2) 点"认识"后单词从 reviewWords 中消失时，不会导致跳卡
const sessionWords = ref<MobileWord[]>([])
const sessionBankId = ref<string>('')
const sessionIsCustom = ref(false)

const SESSION_STORAGE_KEY = 'mobile_review_session'

interface ReviewSession {
  bankId: string
  isCustom: boolean
  wordIds: string[]
  currentIndex: number
  rememberCount: number
  forgetCount: number
  isFlipped: boolean
  updatedAt: number
}

// 手势状态
const touchStartX = ref(0)
const touchStartY = ref(0)
const touchStartTime = ref(0)
const cardOffsetX = ref(0) // 保留声明兼容旧引用，实际使用 cardTransform
const cardOffsetY = ref(0)
const cardRotate = ref(0)
const cardRotateX = ref(0)
const cardRotateY = ref(0)
const isAnimating = ref(false)
const isSwiping = ref(false)

// 手势提示新手期：滑动判定满阈值后自动隐藏，减少常驻噪音
const SWIPE_HINT_THRESHOLD = 10
const swipeJudgeCount = ref(Number(uni.getStorageSync('slowlyrecord-review-swipe-count') || 0))
const showGestureHints = computed(() => swipeJudgeCount.value < SWIPE_HINT_THRESHOLD)
function showGestureHelp() {
  uni.showModal({ title: '手势说明', content: '左划等于忘记，右划等于认识；底部按钮可随时使用。', showCancel: false, confirmColor: themeStore.primaryColor })
}
function countSwipeJudge() {
  swipeJudgeCount.value++
  if (swipeJudgeCount.value === SWIPE_HINT_THRESHOLD) {
    uni.setStorageSync('slowlyrecord-review-swipe-count', swipeJudgeCount.value)
  }
}
const swipeDirection = ref<'left' | 'right' | ''>('')

// 卡片变换状态：合并为一个对象，减少 touchmove 期间的 setData 次数
const cardTransform = ref({
  x: 0, y: 0, rotate: 0, rotateX: 0, rotateY: 0,
})

const reviewWords = computed(() => wordsStore.reviewWords)

// 错题数：低等级且复习过（与错题本页口径一致），>0 时完成页才显示"看错题"
const wrongWordsCount = computed(() => {
  return wordsStore.words.filter(w => (w.level || 1) <= 2 && (w.reviewCount || 0) > 0).length
})

// 拼写练习需要当前词库有单词才显示引导
const canGoDictation = computed(() => wordsStore.words.length > 0)

const canStartReview = computed(() => reviewWords.value.length > 0 || wordsStore.words.length > 0)

// 空态主按钮文案：如实说明会把全库未到期的词也纳入本次复习
const earlyReviewText = computed(() => `提前复习全部 ${wordsStore.words.length} 词`)

const currentWord = computed(() => {
  return sessionWords.value[currentIndex.value]
})

// currentIndex 为 0 基下标，进度按「当前第几张（1 基）」计，最后一张 = 100%
const progressPercent = computed(() => {
  if (sessionWords.value.length === 0) return 0
  return Math.min(100, Math.round(((currentIndex.value + 1) / sessionWords.value.length) * 100))
})

const emptyTitle = computed(() => {
  if (wordsStore.customReviewWords !== null) return '筛选结果为空'
  return wordsStore.words.length === 0 ? '暂无单词' : '暂无待复习单词'
})

const emptyHint = computed(() => {
  if (wordsStore.customReviewWords !== null) return '当前筛选条件下没有单词，请返回调整筛选'
  return wordsStore.words.length === 0 ? '先去添加一些单词吧' : '所有单词都还没到复习时间'
})

// 离线词典释义（优先显示）
const offlineDictMeaning = computed(() => {
  if (!currentWord.value) return ''
  const dict = queryOfflineDict(currentWord.value.word)
  return dict || ''
})

// 显示的释义：优先离线词典，其次用户保存的释义
const displayMeaning = computed(() => {
  if (!currentWord.value) return ''
  return offlineDictMeaning.value || currentWord.value.meaning || '暂无释义'
})

// 卡片样式：touchmove 期间高频更新，合并为单次对象赋值减少 setData
const cardStyle = computed(() => {
  const { x, y, rotate, rotateX, rotateY } = cardTransform.value
  const baseTransform = `translateX(${x}px) translateY(${y}px) rotate(${rotate}deg) rotateX(${rotateX}deg) rotateY(${rotateY}deg)`
  if (isAnimating.value) {
    return {
      transform: baseTransform,
      transition: 'transform 0.3s ease-out',
      opacity: Math.max(0.3, 1 - Math.abs(x) / 300),
    }
  }
  return {
    transform: baseTransform,
    transition: x === 0 && y === 0 && rotateX === 0 && rotateY === 0 ? 'transform 0.3s ease-out' : 'none',
  }
})

// 记录上次用过的带筛选复习列表引用：同一引用（会话进行中切 tab 回来）不重置，新引用（再次「去复习」）才重开会话
let lastCustomWords: MobileWord[] | null = null

function clearCustomReviewPointer() {
  lastCustomWords = null
  if (wordsStore.customReviewWords !== null) {
    wordsStore.setCustomReviewWords(null)
  }
}

onShow(() => {
  // tab 页常驻不销毁：onShow 时若 store 中的带筛选列表是新引用，重开复习会话
  if (wordsStore.customReviewWords !== null && wordsStore.customReviewWords !== lastCustomWords) {
    lastCustomWords = wordsStore.customReviewWords
    initSessionFromReviewWords()
  } else if (wordsStore.customReviewWords === null && sessionIsCustom.value) {
    // 自定义筛选指针已被外部（如首页普通复习）清理，恢复常规复习会话
    initSessionFromReviewWords()
  } else if (
    wordsStore.customReviewWords === null &&
    sessionBankId.value &&
    sessionBankId.value !== wordsStore.currentBankId
  ) {
    clearSession()
    showComplete.value = false
    showDeleteConfirm.value = false
    lastJudgement.value = null
    showUndoBar.value = false
    if (undoTimer) {
      clearTimeout(undoTimer)
      undoTimer = null
    }
    initSessionFromReviewWords()
  }
})

onMounted(() => {
  // 打卡数据用于完成页"去打卡"引导判断
  signinStore.refreshToday()
  // 每日目标值（轻反馈用）
  dailyGoal.value = loadDailyGoal()
  // 恢复自动发音开关设置（默认开）
  try {
    const saved = uni.getStorageSync(AUTOPLAY_STORAGE_KEY)
    if (typeof saved === 'boolean') autoPlay.value = saved
  } catch {
    // 读取失败用默认值
  }
  // 恢复「直接显示释义」设置（默认关）
  try {
    const saved = uni.getStorageSync(DIRECT_MEANING_STORAGE_KEY)
    if (typeof saved === 'boolean') directMeaning.value = saved
  } catch {
    // 读取失败用默认值
  }
  // 数据由首页 loadWords 加载，通过 Pinia 响应式共享，无需重复调用
  // 等数据准备好后尝试恢复未完成的复习会话；恢复不到则自动按当前待复习列表新建会话
  const tryInit = () => {
    if (wordsStore.isLoading) return false
    if (wordsStore.allWords.length === 0 && wordsStore.customReviewWords === null) return false
    // 带筛选进入时优先使用 customReviewWords，覆盖任何保存的常规会话
    if (wordsStore.customReviewWords !== null) {
      lastCustomWords = wordsStore.customReviewWords
      initSessionFromReviewWords()
      return true
    }
    if (!restoreSession()) {
      initSessionFromReviewWords()
    }
    return true
  }
  if (!tryInit()) {
    const stop = watch(
      () => [wordsStore.isLoading, wordsStore.allWords.length, wordsStore.customReviewWords] as const,
      () => {
        if (tryInit()) stop()
      }
    )
  }
})

/** 用当前 store.reviewWords 初始化一个新的复习会话 */
function initSessionFromReviewWords() {
  const isCustom = wordsStore.customReviewWords !== null
  sessionIsCustom.value = isCustom
  const list = reviewWords.value
  if (list.length === 0) {
    sessionWords.value = []
    sessionBankId.value = wordsStore.currentBankId
    // 自定义会话不覆盖常规会话快照
    if (!isCustom) clearSession()
    return
  }
  // 复制一份，避免引用 store 的响应式数组，单词被 store 移出 reviewWords 时不影响快照
  sessionWords.value = [...list]
  sessionBankId.value = wordsStore.currentBankId
  currentIndex.value = 0
  rememberCount.value = 0
  forgetCount.value = 0
  isFlipped.value = false
  persistSession()
}

/** 从存储恢复上一次未完成的复习会话；返回是否恢复成功 */
function restoreSession(): boolean {
  let saved: ReviewSession | null = null
  try {
    const raw = uni.getStorageSync(SESSION_STORAGE_KEY)
    if (raw && typeof raw === 'object') saved = raw as ReviewSession
  } catch {
    return false
  }
  if (!saved || !Array.isArray(saved.wordIds) || saved.wordIds.length === 0) return false

  // 自定义复习列表（从筛选页面跳转）由 store 维护，不在这里恢复
  if (saved.isCustom) return false
  if (saved.bankId !== wordsStore.currentBankId) {
    // 词库已切换，丢弃旧会话
    clearSession()
    return false
  }

  const idMap = new Map(wordsStore.allWords.map(w => [w.id, w]))
  const restored: MobileWord[] = []
  for (const id of saved.wordIds) {
    const w = idMap.get(id)
    if (w) restored.push(w)
  }
  if (restored.length === 0) {
    clearSession()
    return false
  }

  sessionWords.value = restored
  sessionBankId.value = saved.bankId
  sessionIsCustom.value = false
  // 防止恢复到一个越界 / 已被删的下标
  currentIndex.value = Math.min(saved.currentIndex || 0, restored.length - 1)
  rememberCount.value = saved.rememberCount || 0
  forgetCount.value = saved.forgetCount || 0
  isFlipped.value = !!saved.isFlipped
  return true
}

/** 把当前会话快照写入存储（custom 筛选模式下不持久化，因为筛选列表本身不持久化） */
function persistSession() {
  if (sessionIsCustom.value || wordsStore.customReviewWords !== null) return
  if (sessionWords.value.length === 0) {
    clearSession()
    return
  }
  const session: ReviewSession = {
    bankId: sessionBankId.value,
    isCustom: false,
    wordIds: sessionWords.value.map(w => w.id),
    currentIndex: currentIndex.value,
    rememberCount: rememberCount.value,
    forgetCount: forgetCount.value,
    isFlipped: isFlipped.value,
    updatedAt: Date.now()
  }
  try {
    uni.setStorageSync(SESSION_STORAGE_KEY, session)
  } catch (e) {
    console.error('保存复习进度失败:', e)
  }
}

function clearSession() {
  try {
    uni.removeStorageSync(SESSION_STORAGE_KEY)
  } catch {
    // ignore
  }
}

// 空态按钮：先弹确认说明"会绕过遗忘曲线"，确认后才强制全库待复习
const onStartReviewClick = () => {
  uni.showModal({
    title: '提前复习',
    content: '这会把还没到复习时间的单词也纳入本次复习，确认继续吗？',
    confirmText: '开始复习',
    cancelText: '再想想',
    success: (res) => {
      if (res.confirm) startReview()
    }
  })
}

const goToDictation = () => {
  uni.navigateTo({ url: '/subPackages/pages-tools/dictation/dictation' })
}

const startReview = () => {
  trackEvent('review', 'start')
  if (wordsStore.words.length > 0 && reviewWords.value.length === 0) {
    // 单次遍历批量标脏，避免逐词 updateWord 的 O(n²) 全量拷贝冻结大词库
    wordsStore.markAllNeedsReview()
  }
  // 把当前待复习单词冻结为本次会话
  initSessionFromReviewWords()
}

const goToWords = () => {
  clearCustomReviewPointer()
  void backToWords()
}

const playWord = (userInitiated = false) => {
  const word = currentWord.value?.word
  if (!word) return
  const next = sessionWords.value[currentIndex.value + 1]
  // 全局统一发音入口：播前停旧音、代际防抢跑、预取下一词；自动发音失败静默
  // 口语句库词条带 speechBankId，优先播放预合成连读录音（含连读/弱读），失败回退在线 TTS
  speakWord(word, {
    userInitiated,
    prefetchNext: next?.word,
    speechBankId: currentWord.value?.speechBankId,
    prefetchNextSpeechBankId: next?.speechBankId,
  })
  // 再往后两个词也提前缓存（适配器按本地缓存去重），弱网下连续翻卡不卡发音
  prefetchWords(sessionWords.value.slice(currentIndex.value + 2, currentIndex.value + 4))
}

// 翻面显示释义时自动发音一次；新词出现（isFlipped 归 false）不播，先让用户回忆
watch(isFlipped, (flipped) => {
  if (flipped && autoPlay.value) playWord()
})

// 学习模式下新词一上卡释义即显示，视同翻面补一次自动发音
watch(currentWord, (word) => {
  if (word && directMeaning.value && autoPlay.value) playWord()
})

// ==================== 手势处理（微信小程序兼容）====================

const handleTouchStart = (e: any) => {
  if (isAnimating.value) return
  gestureHandled = false
  const t = e.touches[0]
  touchStartX.value = t.clientX
  touchStartY.value = t.clientY
  touchStartTime.value = Date.now()
  isSwiping.value = false
  swipeDirection.value = ''
}

const handleTouchMove = (e: any) => {
  if (isAnimating.value) return
  const t = e.touches[0]
  const deltaX = t.clientX - touchStartX.value
  const deltaY = t.clientY - touchStartY.value
  const absX = Math.abs(deltaX)
  const absY = Math.abs(deltaY)

  // 超过阈值才开始响应
  if (absX > 10 || absY > 10) {
    isSwiping.value = true
  }

  const horizontal = absX > absY
  cardTransform.value = {
    x: horizontal ? deltaX * 0.6 : 0,
    y: 0,
    rotate: horizontal ? deltaX * 0.03 : 0,
    rotateX: 0,
    rotateY: horizontal ? deltaX * 0.08 : 0,
  }
  swipeDirection.value = horizontal && absX > 40 ? (deltaX > 0 ? 'right' : 'left') : ''
}

const handleTouchEnd = (e: any) => {
  if (isAnimating.value) return
  gestureHandled = true
  const t = e.changedTouches[0]
  const deltaX = t.clientX - touchStartX.value
  const deltaY = t.clientY - touchStartY.value
  const absX = Math.abs(deltaX)
  const absY = Math.abs(deltaY)
  const duration = Date.now() - touchStartTime.value

  // 快速点击（短位移+短时间）= 翻转卡片
  if (absX < 30 && absY < 30 && duration < 300) {
    isSwiping.value = false
    swipeDirection.value = ''
    resetCard()
    flipCard()
    return
  }

  // 判断手势方向
  if (absX > absY && absX > 80) {
    countSwipeJudge()
    if (deltaX > 0) {
      animateCard('right', () => handleRemember())
    } else {
      animateCard('left', () => handleForget())
    }
  } else {
    resetCard()
  }
  isSwiping.value = false
  swipeDirection.value = ''
}

const onCardTap = () => {
  // H5 等平台 touchend 后还会派发 tap，同一手势只能翻转一次
  if (gestureHandled) {
    gestureHandled = false
    return
  }
  if (!isSwiping.value && !isAnimating.value) {
    flipCard()
  }
}

const flipCard = () => {
  isFlipped.value = !isFlipped.value
}

// 长按删除
const handleLongPress = () => {
  if (currentWord.value) {
    showDeleteConfirm.value = true
  }
}

const confirmDelete = () => {
  if (currentWord.value) {
    const deletedId = currentWord.value.id
    wordsStore.deleteWord(deletedId)
    showDeleteConfirm.value = false
    uni.showToast({ title: '已删除', icon: 'success' })
    // 同步从会话快照中移除
    sessionWords.value = sessionWords.value.filter(w => w.id !== deletedId)
    if (sessionWords.value.length === 0) {
      showComplete.value = true
    } else if (currentIndex.value >= sessionWords.value.length) {
      currentIndex.value = sessionWords.value.length - 1
    }
    isFlipped.value = false
    persistSession()
  }
}

// 动画卡片滑出
const animateCard = (direction: 'left' | 'right', callback: () => void) => {
  isAnimating.value = true
  if (direction === 'right') {
    cardTransform.value = { x: 400, y: 0, rotate: 20, rotateX: 0, rotateY: 45 }
  } else if (direction === 'left') {
    cardTransform.value = { x: -400, y: 0, rotate: -20, rotateX: 0, rotateY: -45 }
  }

  if (cardAnimationTimer) clearTimeout(cardAnimationTimer)
  cardAnimationTimer = setTimeout(() => {
    cardAnimationTimer = null
    callback()
    cardTransform.value = { x: 0, y: 0, rotate: 0, rotateX: 0, rotateY: 0 }
    isAnimating.value = false
  }, 300)
}

const resetCard = () => {
  cardTransform.value = { x: 0, y: 0, rotate: 0, rotateX: 0, rotateY: 0 }
}

// ==================== 操作处理 ====================

/** 判定前记录快照（供撤销），只保留最近一份 */
const captureJudgement = (word: MobileWord, label: string, stat: LastJudgement['stat']) => {
  lastJudgement.value = {
    wordId: word.id,
    state: snapshotReviewState(word),
    label,
    stat
  }
}

/** 判定后弹出可撤销浮动条；最后一张牌弹完成弹窗时不出现 */
const showUndoIfNeeded = () => {
  if (showComplete.value || !lastJudgement.value) return
  undoLabel.value = lastJudgement.value.label
  showUndoBar.value = true
  if (undoTimer) clearTimeout(undoTimer)
  undoTimer = setTimeout(() => {
    showUndoBar.value = false
    undoTimer = null
  }, 3500)
}

const handleRemember = () => {
  trackEvent('review', 'answer', 'remember')
  if (currentWord.value) {
    const wordId = currentWord.value.id
    const beforeLevel = currentWord.value.level || 1
    const reviewedBefore = countReviewedToday(wordsStore.allWords)
    captureJudgement(currentWord.value, '已标记为认识', 'remember')
    wordsStore.markAsRemembered(wordId)
    checkGoalReached(reviewedBefore)
    vibrateOnJudge('correct')
    // 升级判定：会话快照可能是旧引用，从 store 取判定后的最新 level 比较
    const afterLevel = wordsStore.words.find(w => w.id === wordId)?.level ?? beforeLevel
    if (afterLevel > beforeLevel) triggerLevelUp(beforeLevel, afterLevel)
    rememberCount.value++
    nextWord()
    showUndoIfNeeded()
  }
}

const openMoreMenu = () => {
  uni.showActionSheet({
    itemList: [
      `${autoPlay.value ? '关闭' : '开启'}自动发音`,
      `切换到${directMeaning.value ? '复习模式（先词后义）' : '学习模式（直接释义）'}`,
      '已记完（标记为 Lv12）',
      '进入专注听词',
      '查看手势说明',
    ],
    success: (res) => {
      if (res.tapIndex === 0) toggleAutoPlay()
      else if (res.tapIndex === 1) toggleDirectMeaning()
      else if (res.tapIndex === 2) confirmRememberForever()
      else if (res.tapIndex === 3) uni.navigateTo({ url: '/subPackages/pages-tools/focus/focus?mode=listen' })
      else if (res.tapIndex === 4) showGestureHelp()
    },
  })
}

const confirmRememberForever = () => {
  if (!currentWord.value) return
  uni.showModal({
    title: '标记为已记完？',
    content: '会直接将这个词设为 Lv12，之后不再安排复习。完成后 3.5 秒内可以撤销。',
    confirmText: '确认',
    confirmColor: themeStore.primaryColor,
    success: (res) => { if (res.confirm) handleRememberForever() },
  })
}

const handleForget = () => {
  trackEvent('review', 'answer', 'forget')
  if (currentWord.value) {
    const reviewedBefore = countReviewedToday(wordsStore.allWords)
    captureJudgement(currentWord.value, '已标记为忘记 · 降级', 'forget')
    wordsStore.markAsForgotten(currentWord.value.id)
    // 忘记不更新 lastReviewTime（store 口径），此处前后数一致，不会误触发目标达成
    checkGoalReached(reviewedBefore)
    vibrateOnJudge('wrong')
    forgetCount.value++
    nextWord()
    showUndoIfNeeded()
  }
}

const handleRememberForever = () => {
  trackEvent('review', 'answer', 'remembered')
  if (currentWord.value) {
    const reviewedBefore = countReviewedToday(wordsStore.allWords)
    captureJudgement(currentWord.value, '已标记为已记完', 'forever')
    wordsStore.updateWord(currentWord.value.id, {
      remembered: true,
      needsReview: false,
      nextReviewTime: Date.now() + 100 * 365 * 24 * 60 * 60 * 1000,
      level: 12
    })
    // "已记完"同样不改 lastReviewTime，仅"认识"判定会计入今日目标进度
    checkGoalReached(reviewedBefore)
    vibrateOnJudge('correct')
    rememberCount.value++
    nextWord()
    showUndoIfNeeded()
  }
}

/** 撤销最近一次判定：恢复字段快照、卡片回到被判定位置（正面未答）、统计回退 */
const undoLastJudgement = () => {
  const j = lastJudgement.value
  if (!j) return
  if (undoTimer) {
    clearTimeout(undoTimer)
    undoTimer = null
  }
  wordsStore.updateWord(j.wordId, { ...j.state })
  if (j.stat === 'forget') {
    forgetCount.value = Math.max(0, forgetCount.value - 1)
  } else {
    rememberCount.value = Math.max(0, rememberCount.value - 1)
  }
  // nextWord 曾把下标推进一格，回退即插回队列当前位置
  currentIndex.value = Math.max(0, currentIndex.value - 1)
  isFlipped.value = false
  lastJudgement.value = null
  showUndoBar.value = false
  persistSession()
}

onUnload(() => {
  clearCustomReviewPointer()
})

onUnmounted(() => {
  clearCustomReviewPointer()
  stopSpeaking()
  if (undoTimer) clearTimeout(undoTimer)
  if (levelUpTimer) clearTimeout(levelUpTimer)
  if (cardAnimationTimer) clearTimeout(cardAnimationTimer)
})

const nextWord = () => {
  // 切词先停旧朗读，并作废旧词待完成的音源回退
  stopSpeaking()
  isFlipped.value = false
  if (currentIndex.value < sessionWords.value.length - 1) {
    currentIndex.value++
    persistSession()
  } else {
    showComplete.value = true
    if (sessionIsCustom.value) clearCustomReviewPointer()
    else clearSession()
  }
}

const finishReview = () => {
  showComplete.value = false
  currentIndex.value = 0
  rememberCount.value = 0
  forgetCount.value = 0
  sessionWords.value = []
  shareImage.value = ''
  sharePreviewVisible.value = false
  // 自定义会话没有独立持久化快照，不清除用户此前的常规会话快照
  if (!sessionIsCustom.value) clearSession()
  sessionIsCustom.value = false
  clearCustomReviewPointer()
  uni.showToast({ title: '复习完成', icon: 'success' })
  // 复习完成后检查成就（累计复习词次、词库学完、错题清零等）
  useAchievements().checkNow()
}

/** 复习完成页分享：生成今日战绩卡并预览 */
async function handleShareResult() {
  if (sharing.value) return
  sharing.value = true
  uni.showLoading({ title: '生成中' })
  try {
    const reviewed = countReviewedToday(wordsStore.allWords) || sessionWords.value.length
    shareImage.value = await renderCanvasCard(
      instance,
      'reviewShareCanvas',
      REVIEW_CARD_WIDTH,
      REVIEW_CARD_HEIGHT,
      ctx => drawReviewCard(
        ctx,
        buildReviewShareInfo(
          new Date(),
          reviewed,
          signinStore.streakDays,
          dailyGoal.value,
          wordsStore.words.length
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
  title: `今天我复习了 ${countReviewedToday(wordsStore.allWords) || sessionWords.value.length} 词，连续打卡 ${signinStore.streakDays} 天`,
  path: '/pages/index/index',
  imageUrl: shareImage.value || '',
}))

const finishReviewAndExit = () => {
  finishReview()
  void backToWords()
}

const goAfterReview = (url: string) => {
  finishReview()
  uni.navigateTo({ url })
}
</script>

<style scoped>
.review-container { min-height: 100vh; background: var(--sr-bg); display: flex; flex-direction: column; padding-bottom: calc(32rpx + env(safe-area-inset-bottom)); }
.review-area { flex: 1; display: flex; flex-direction: column; }
.progress-bar-top { display: flex; align-items: center; gap: 20rpx; min-height: 88rpx; }
.progress-text { font-size: 25rpx; color: var(--sr-text-2); font-variant-numeric: tabular-nums; min-width: 78rpx; }
.progress-track { flex: 1; height: 6rpx; border-radius: 6rpx; background: var(--sr-card-2); overflow: hidden; }
.progress-fill { height: 100%; background: var(--sr-primary); border-radius: 6rpx; transition: width .2s ease; }
.more-btn { margin: 0; min-width: 96rpx; height: 80rpx; line-height: 80rpx; padding: 0 18rpx; background: transparent; color: var(--sr-text-2); font-size: 26rpx; }
.more-btn::after, .btn-play::after, .btn-forget::after, .btn-remember::after { border: none; }
.press { opacity: .7; }
.gesture-hints { display: flex; justify-content: space-between; padding: 6rpx 22rpx 0; font-size: 23rpx; color: var(--sr-text-3); }
.card-wrapper { flex: 1; display: flex; align-items: center; justify-content: center; min-height: 620rpx; padding: 24rpx 0; }
.review-card { position: relative; width: 100%; min-height: 600rpx; box-sizing: border-box; border-radius: 28rpx; background: var(--sr-card); border: 1rpx solid var(--sr-border); box-shadow: 0 14rpx 38rpx rgba(42,73,59,.06); display: flex; flex-direction: column; align-items: center; justify-content: center; padding: 88rpx 38rpx 60rpx; transition: transform .16s ease; }
.review-card.swiping { transition: none; }
.card-top-bar { position: absolute; left: 32rpx; top: 28rpx; }
.level-badge { font-size: 23rpx; color: var(--sr-text-3); background: var(--sr-card-2); border-radius: 12rpx; padding: 6rpx 16rpx; }
.btn-play { position: absolute; right: 26rpx; top: 22rpx; margin: 0; height: 68rpx; line-height: 66rpx; padding: 0 24rpx; border-radius: 34rpx; background: var(--sr-primary-bg); color: var(--sr-primary); font-size: 25rpx; }
.word-section { display: flex; flex-direction: column; align-items: center; text-align: center; max-width: 100%; }
.word-text { font-size: 58rpx; font-weight: 600; color: var(--sr-text); line-height: 1.22; word-break: break-word; }
.phonetic { margin-top: 20rpx; font-size: 28rpx; color: var(--sr-text-2); line-height: 1.4; }
.flip-hint { margin-top: 56rpx; font-size: 23rpx; color: var(--sr-text-3); }
.word-meaning { margin-top: 36rpx; font-size: 32rpx; color: var(--sr-text); line-height: 1.55; }
.word-example, .offline-meaning { margin-top: 26rpx; font-size: 25rpx; color: var(--sr-text-2); line-height: 1.6; }
.swipe-overlay { position: absolute; inset: 0; display: flex; align-items: center; justify-content: center; border-radius: 28rpx; font-size: 40rpx; font-weight: 600; pointer-events: none; }
.swipe-overlay.left { background: rgba(191, 91, 82, .1); color: #a64b43; }
.swipe-overlay.right { background: rgba(82, 121, 111, .1); color: var(--sr-primary); }
.action-buttons { display: grid; grid-template-columns: 1fr 1fr; gap: 24rpx; padding: 16rpx 0 12rpx; }
.btn-forget, .btn-remember { margin: 0; height: 100rpx; border-radius: 20rpx; font-size: 30rpx; font-weight: 600; line-height: 98rpx; }
.btn-forget { background: var(--sr-card); color: var(--sr-text); border: 1rpx solid var(--sr-border); }
.btn-remember { background: var(--sr-primary); color: var(--sr-on-primary); }
.theme-dark .btn-remember { color: var(--sr-on-primary); }
.empty-state { margin-top: 120rpx; padding: 56rpx 34rpx; display: flex; flex-direction: column; align-items: center; text-align: center; }
.empty-text { font-size: 34rpx; font-weight: 600; color: var(--sr-text); }
.empty-hint { margin: 20rpx 0 36rpx; font-size: 26rpx; color: var(--sr-text-2); line-height: 1.5; }
.btn-start-review, .btn-secondary { margin: 10rpx 0 0; width: 100%; height: 92rpx; line-height: 92rpx; border-radius: 20rpx; font-size: 28rpx; }
.btn-start-review { background: var(--sr-primary); color: var(--sr-on-primary); }
.btn-secondary { background: var(--sr-card-2); color: var(--sr-primary); }
.undo-bar { position: fixed; left: 50%; bottom: calc(150rpx + env(safe-area-inset-bottom)); transform: translateX(-50%); z-index: 30; display: flex; align-items: center; gap: 24rpx; background: #243b32; color: #fff; padding: 20rpx 28rpx; border-radius: 40rpx; box-shadow: 0 8rpx 24rpx rgba(0,0,0,.16); }
.undo-text { font-size: 25rpx; white-space: nowrap; }
.undo-btn { font-size: 25rpx; color: #bfe0d1; font-weight: 600; }
.complete-overlay, .popup-overlay { position: fixed; inset: 0; z-index: 50; background: var(--sr-mask); display: flex; align-items: center; justify-content: center; padding: 36rpx; }
.complete-card { width: 100%; max-width: 620rpx; padding: 44rpx 34rpx 32rpx; display: flex; flex-direction: column; align-items: center; }
.complete-check { width: 80rpx; height: 80rpx; border-radius: 40rpx; background: var(--sr-primary-bg); color: var(--sr-primary); display: flex; align-items: center; justify-content: center; font-size: 40rpx; margin-bottom: 22rpx; }
.complete-title { font-size: 34rpx; font-weight: 600; color: var(--sr-text); }
.complete-stats { width: 100%; display: flex; justify-content: space-around; margin: 36rpx 0 24rpx; }
.stat { display: flex; flex-direction: column; align-items: center; gap: 8rpx; }
.stat-value { font-size: 40rpx; font-weight: 600; color: var(--sr-text); }
.stat-value.success { color: var(--sr-primary); }
.stat-value.error { color: #b4554b; }
.stat-label, .delete-hint { font-size: 24rpx; color: var(--sr-text-2); }
.complete-guides { display: flex; flex-wrap: wrap; justify-content: center; gap: 14rpx; margin-bottom: 26rpx; }
.btn-guide { margin: 0; background: var(--sr-card-2); color: var(--sr-text-2); font-size: 24rpx; border-radius: 28rpx; padding: 0 22rpx; height: 66rpx; line-height: 66rpx; }
.btn-done { width: 100%; height: 90rpx; line-height: 90rpx; background: var(--sr-primary); color: var(--sr-on-primary); border-radius: 20rpx; font-size: 28rpx; }
.delete-word { margin-top: 22rpx; font-size: 34rpx; color: var(--sr-text); }
.delete-hint { margin: 14rpx 0 30rpx; }
.popup-actions { width: 100%; display: flex; gap: 18rpx; }
.popup-actions button { flex: 1; margin: 0; height: 84rpx; line-height: 84rpx; border-radius: 18rpx; font-size: 27rpx; }
.btn-cancel { background: var(--sr-card-2); color: var(--sr-text); }
.btn-confirm-delete { background: #b4554b; color: #fff; }
.share-canvas { position: fixed; left: -9999px; top: -9999px; }
</style>