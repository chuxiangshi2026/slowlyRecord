<template>
  <view class="home-page sr-page" :class="themeClass">
    <AppBackground />
    <view class="home-topbar">
      <text class="today-title">今天</text>
      <button v-if="assistantEnabled" class="assistant-link" hover-class="press" :hover-stay-time="120" @click="openAssistant">学习助手 ›</button>
    </view>

    <view class="today-hero">
      <image class="memory-path" src="/static/ui/memory-path.png" mode="aspectFit" />
      <text class="hero-kicker">{{ summary.headline }}</text>
      <view v-if="summary.total > 0" class="hero-count-row">
        <text class="hero-count">{{ summary.displayTotal }}</text>
        <text class="hero-unit">个任务</text>
      </view>
      <view v-if="summary.breakdown.length > 0" class="due-chips">
        <view
          v-for="item in summary.breakdown"
          :key="item.type"
          class="due-chip"
          :class="{ active: item.type === activeTag }"
          hover-class="press"
          :hover-stay-time="100"
          :data-type="item.type"
          @click="openTaskType(item.type)"
          @longpress="openTaskTagSettings"
        >
          <text>{{ item.label }}{{ item.count > 0 ? ' ' + item.displayCount : '' }}</text>
        </view>
      </view>
      <text v-else class="hero-breakdown">未选择展示标签，可管理复习标签或直接使用下方按钮</text>
      <view class="tag-manage-row">
        <text v-if="summary.breakdown.length > 0" class="due-chips-hint">点击标签切换主按钮，长按也可管理</text>
        <text class="manage-tags-link" hover-class="press" :hover-stay-time="100" @click="openTaskTagSettings">管理复习标签</text>
      </view>
      <text v-if="summary.showCompletionNote && streakDays > 0" class="completion-note">已连续学习 {{ streakDays }} 天</text>
      <button class="hero-primary" hover-class="hero-primary-hover" :hover-stay-time="120" @click="startPrimary">{{ summary.primaryText }}</button>
    </view>

    <view class="quick-strip">
      <view class="quick-action" hover-class="press" :hover-stay-time="120" @click="openAddContent">
        <image class="quick-icon" src="/static/ui/add.png" mode="aspectFit" />
        <text>添加内容</text>
      </view>
      <view class="quick-action" hover-class="press" :hover-stay-time="120" @click="openFocus">
        <image class="quick-icon" src="/static/ui/focus.png" mode="aspectFit" />
        <text>专注模式</text>
      </view>
    </view>

    <view class="space-heading">
      <text class="sr-section-title">学习空间</text>
    </view>
    <view class="sr-surface space-card">
      <view
        v-for="space in spaces"
        :key="space.id"
        class="space-row"
        :data-id="space.id"
        hover-class="sr-row-hover"
        :hover-stay-time="120"
        @click="space.action"
      >
        <view class="space-icon-wrap">
          <image class="space-icon" :src="space.icon" mode="aspectFit" />
        </view>
        <view class="space-copy">
          <text class="space-title">{{ space.title }}</text>
          <text class="space-sub">{{ space.subtitle }}</text>
        </view>
        <text class="space-arrow">›</text>
      </view>
    </view>
  </view>
</template>

<script setup lang="ts">
import { ref, computed, onMounted, onUnmounted } from 'vue'
import { onLoad, onShow, onHide, onUnload, onShareAppMessage } from '@dcloudio/uni-app'
import { useMobileWords } from '@/stores/useMobileWords'
import { useTextMemory } from '@/stores/useTextMemory'
import { useSignin } from '@/stores/useSignin'
import { useNumberMemory } from '@/stores/useNumberMemory'
import { useLetterMemory } from '@/stores/useLetterMemory'
import { useMemoryPalace } from '@/stores/useMemoryPalace'
import { useWordBook } from '@/stores/useWordBook'
import { useSentences } from '@/stores/useSentences'
import { loadOnboarded } from '@/utils/onboarding'
import { openPage, openAddContentMenu } from '@/utils/navigation'
import { isModuleEnabled } from '../../utils/module-visibility'
import { isPracticeDue } from '../../utils/practice-srs'
import { isPageDue } from '../../utils/word-book'
import { LETTER_LIST } from '../../utils/letter-preset'
import {
  buildTodayTaskSummary,
  isMemoryTaskType,
  loadTaskTagTypes,
  LAST_MEMORY_TYPE_KEY,
  type TaskTagType,
  type TaskCounts,
} from '../../utils/today-tasks'

const wordsStore = useMobileWords()
const textStore = useTextMemory()
const signinStore = useSignin()
const numberStore = useNumberMemory()
const letterStore = useLetterMemory()
const palaceStore = useMemoryPalace()
const wordBookStore = useWordBook()
const sentencesStore = useSentences()

function readLastMemoryType(): string | null {
  try {
    const saved = uni.getStorageSync(LAST_MEMORY_TYPE_KEY)
    return typeof saved === 'string' ? saved : null
  } catch {
    return null
  }
}

const nowTs = ref(Date.now())
const moduleTick = ref(0)
const tagTypes = ref<TaskTagType[]>(loadTaskTagTypes())
const initialLastType = readLastMemoryType()
const lastMemoryType = ref<string | null>(initialLastType)
const activeTag = ref<TaskTagType | null>(
  isMemoryTaskType(initialLastType) && tagTypes.value.includes(initialLastType)
    ? initialLastType
    : (tagTypes.value[0] ?? null),
)
let dayTimer: ReturnType<typeof setTimeout> | null = null

function clearDayTimer() {
  if (dayTimer !== null) {
    clearTimeout(dayTimer)
    dayTimer = null
  }
}

function scheduleDayTimer() {
  clearDayTimer()
  const now = Date.now()
  const nextMidnight = new Date(now)
  nextMidnight.setHours(24, 0, 0, 0)
  const delay = Math.max(1000, nextMidnight.getTime() - now + 50)
  dayTimer = setTimeout(() => {
    dayTimer = null
    nowTs.value = Date.now()
    scheduleDayTimer()
  }, delay)
}

onLoad(() => {
  if (!loadOnboarded()) uni.redirectTo({ url: '/pages/onboarding/onboarding' })
})

onMounted(() => {
  void wordsStore.loadWords()
  if (isModuleEnabled('text')) textStore.load()
  if (isModuleEnabled('number')) numberStore.load()
  if (isModuleEnabled('palace')) palaceStore.load()
  if (isModuleEnabled('wordbook')) wordBookStore.load()
  if (isModuleEnabled('sentences')) sentencesStore.load()
  void letterStore.ensureLoaded().catch(() => {})
  signinStore.refreshToday()
  scheduleDayTimer()
})

onShow(() => {
  nowTs.value = Date.now()
  scheduleDayTimer()
  moduleTick.value++
  tagTypes.value = loadTaskTagTypes()
  signinStore.refreshToday()
  if (isModuleEnabled('wordbook')) wordBookStore.load(true)
  const savedLast = readLastMemoryType()
  lastMemoryType.value = savedLast
  if (isMemoryTaskType(savedLast) && tagTypes.value.includes(savedLast)) {
    activeTag.value = savedLast
  } else if (!activeTag.value || !tagTypes.value.includes(activeTag.value)) {
    activeTag.value = tagTypes.value[0] ?? null
  }
})

onHide(() => {
  clearDayTimer()
})

onUnload(() => {
  clearDayTimer()
})

onUnmounted(() => {
  clearDayTimer()
})

const wordCount = computed(() => wordsStore.wordCount)
const wordsDue = computed(() => wordsStore.getDueWords(nowTs.value).length)
const dueTextArticles = computed(() => {
  const now = nowTs.value
  return textStore.articles
    .filter((article) => isPracticeDue(article.nextReview, now))
    .sort((a, b) => (a.nextReview || 0) - (b.nextReview || 0))
})
const textDue = computed(() => dueTextArticles.value.length)
const numberDue = computed(() => {
  const now = nowTs.value
  return numberStore.entries.filter((entry) => isPracticeDue(entry.nextReview, now)).length
})
const letterDue = computed(() => {
  const now = nowTs.value
  return LETTER_LIST.filter((letter) => {
    const entry = letterStore.getEntry(letter)
    return Boolean(entry) && isPracticeDue(entry?.nextReview, now)
  }).length
})

const palaceDueList = computed(() => {
  const now = nowTs.value
  return palaceStore.palaces
    .map((palace) => ({ id: palace._id, due: palaceStore.dueCount(palace._id, now) }))
    .filter((item) => item.due > 0)
    .sort((a, b) => b.due - a.due)
})
const palaceDue = computed(() => palaceDueList.value.reduce((sum, item) => sum + item.due, 0))
const dueWordbookPages = computed(() => {
  const now = nowTs.value
  return wordBookStore.pages
    .filter((page) => isPageDue(page, now))
    .sort((a, b) => a.nextReviewAt - b.nextReviewAt)
})
const wordbookDue = computed(() => dueWordbookPages.value.length)
const assistantEnabled = computed(() => {
  void moduleTick.value
  return isModuleEnabled('assistant')
})

const hasAnyContent = computed(() => {
  void moduleTick.value
  const core = wordsStore.wordCount > 0 || letterStore.hasAnyProgress || (isModuleEnabled('wordbook') && wordBookStore.pages.length > 0)
  return core
    || (isModuleEnabled('text') && textStore.totalArticles > 0)
    || (isModuleEnabled('number') && numberStore.totalEntries > 0)
    || (isModuleEnabled('palace') && palaceStore.palaces.length > 0)
})

const taskInput = computed(() => {
  void moduleTick.value
  return {
    counts: {
      words: wordsDue.value,
      wordbook: wordbookDue.value,
      text: textDue.value,
      number: numberDue.value,
      letter: letterDue.value,
      palace: palaceDue.value,
    } satisfies TaskCounts,
    hasAnyContent: hasAnyContent.value,
    lastType: activeTag.value,
    articleId: dueTextArticles.value[0]?._id,
    palaceId: palaceDueList.value[0]?.id,
    wordbookPageId: dueWordbookPages.value[0]?._id,
    selectedTags: tagTypes.value,
  }
})

const summary = computed(() => buildTodayTaskSummary(taskInput.value))

const currentBankName = computed(() => wordsStore.getBankById(wordsStore.currentBankId)?.name || '默认词库')
const streakDays = computed(() => signinStore.streakDays)

const spaces = computed(() => {
  void moduleTick.value
  let wordsSubtitle = `${currentBankName.value} · ${wordsDue.value > 0 ? `${wordsDue.value} 待复习` : `${wordCount.value} 词`}`
  if (isModuleEnabled('wordbook')) {
    if (wordbookDue.value > 0) wordsSubtitle += ` · 词集 ${wordbookDue.value} 页待复习`
    else if (wordBookStore.pages.length > 0) wordsSubtitle += ` · ${wordBookStore.pages.length} 个学习页`
  }
  const list = [
    {
      id: 'words',
      title: '单词学习',
      subtitle: wordsSubtitle,
      icon: '/static/ui/word.png',
      action: () => { void openPage('/pages/words-hub/words-hub') },
    },
  ]
  if (isModuleEnabled('text')) {
    list.push({
      id: 'text',
      title: '诗词与文章',
      subtitle: `${textStore.totalArticles} 篇${textDue.value > 0 ? ` · ${textDue.value} 待背` : ''} · 遮挡/填空/闯关/默写`,
      icon: '/static/ui/text.png',
      action: () => { void openPage('/subPackages/pages-memory/text-memory/text-memory') },
    })
  }
  if (isModuleEnabled('number')) {
    list.push({
      id: 'number',
      title: '数字记忆',
      subtitle: `${numberStore.totalEntries} 个条目${numberDue.value > 0 ? ` · ${numberDue.value} 待练` : ''}`,
      icon: '/static/ui/number.png',
      action: () => { void openPage('/subPackages/pages-memory/number-memory/number-memory') },
    })
  }
  if (isModuleEnabled('palace')) {
    list.push({
      id: 'palace',
      title: '记忆宫殿',
      subtitle: `${palaceStore.palaces.length} 座${palaceDue.value > 0 ? ` · ${palaceDue.value} 个桩待巡视` : ''}`,
      icon: '/static/ui/palace.png',
      action: () => { void openPage('/subPackages/pages-memory/memory-palace/list') },
    })
  }
  if (isModuleEnabled('sentences')) {
    list.push({
      id: 'sentences',
      title: '句子收藏',
      subtitle: `${sentencesStore.sentences.length} 句收藏 · 随时回顾`,
      icon: '/static/ui/sentence.png',
      action: () => { void openPage('/subPackages/pages-memory/sentences/sentences') },
    })
  }
  return list
})

function rememberType(type: TaskTagType) {
  lastMemoryType.value = type
  try { uni.setStorageSync(LAST_MEMORY_TYPE_KEY, type) } catch { /* 不影响后续操作 */ }
}

function startPrimary() {
  if (tagTypes.value.length === 0) {
    openTaskTagSettings()
    return
  }
  const type = summary.value.primaryType
  const url = summary.value.primaryUrl
  if (!type || !url) {
    openAddContent()
    return
  }
  activeTag.value = type
  rememberType(type)
  if (type === 'words') wordsStore.setCustomReviewWords(null)
  void openPage(url)
}

function openTaskType(type: TaskTagType) {
  if (!tagTypes.value.includes(type)) return
  activeTag.value = type
  rememberType(type)
}

function openTaskTagSettings() {
  void openPage('/pages/settings/task-tags')
}

function openAddContent() {
  openAddContentMenu()
}

function openFocus() {
  void openPage('/subPackages/pages-tools/focus/focus')
}

function openAssistant() {
  if (!isModuleEnabled('assistant')) return
  void openPage('/subPackages/pages-tools/ai-assistant/ai-assistant')
}

onShareAppMessage(() => ({
  title: streakDays.value > 0 ? `坚持记忆，连续学习 ${streakDays.value} 天` : '把想记住的内容，慢慢记住',
  path: '/pages/index/index',
}))
</script>

<style scoped>
.home-page { padding-top: 16rpx; }
.home-topbar { min-height: 88rpx; display: flex; align-items: center; justify-content: space-between; margin-bottom: 12rpx; }
.today-title { font-size: 38rpx; font-weight: 600; color: var(--sr-text); letter-spacing: 1rpx; }
.assistant-link { margin: 0; height: 80rpx; line-height: 80rpx; padding: 0 4rpx 0 24rpx; background: transparent; color: var(--sr-primary); font-size: 26rpx; }
.assistant-link::after, .hero-primary::after { border: none; }
.press { opacity: .72; }
.today-hero { position: relative; overflow: hidden; border-radius: 28rpx; padding: 34rpx 32rpx 30rpx; background: var(--sr-primary-deep); color: #f7fbf8; box-shadow: 0 18rpx 38rpx rgba(42, 78, 62, .14); }
.memory-path { position: absolute; right: -16rpx; top: -2rpx; width: 300rpx; height: 150rpx; opacity: .18; pointer-events: none; }
.hero-kicker, .hero-count-row, .hero-breakdown, .completion-note, .hero-primary { position: relative; z-index: 1; }
.hero-kicker { display: block; font-size: 26rpx; color: rgba(247,251,248,.86); }
.hero-count-row { display: flex; align-items: baseline; gap: 14rpx; margin-top: 14rpx; }
.hero-count { font-size: 64rpx; font-weight: 600; line-height: 1.12; font-variant-numeric: tabular-nums; letter-spacing: -1rpx; }
.hero-unit { font-size: 24rpx; color: rgba(247,251,248,.82); }
.hero-breakdown { display: block; min-height: 38rpx; margin-top: 16rpx; font-size: 24rpx; line-height: 1.55; color: rgba(247,251,248,.82); }
.due-chips { position: relative; z-index: 1; display: flex; flex-wrap: wrap; gap: 14rpx; margin-top: 16rpx; }
.tag-manage-row { position: relative; z-index: 1; display: flex; align-items: center; flex-wrap: wrap; gap: 16rpx; margin-top: 10rpx; }
.due-chips-hint { font-size: 22rpx; color: rgba(247, 251, 248, .68); }
.manage-tags-link { font-size: 23rpx; color: #f7fbf8; text-decoration: underline; padding: 8rpx 0; }
.due-chip { display: flex; align-items: center; min-height: 56rpx; box-sizing: border-box; padding: 8rpx 22rpx; border-radius: 28rpx; border: 2rpx solid rgba(255, 255, 255, .24); background: rgba(255, 255, 255, .12); color: rgba(247, 251, 248, .88); font-size: 24rpx; line-height: 1.4; }
.due-chip.active { background: #f7fbf8; border-color: #f7fbf8; color: var(--sr-primary-deep); font-weight: 600; box-shadow: 0 4rpx 14rpx rgba(0, 0, 0, .14); }
.completion-note { display: block; margin-top: 10rpx; font-size: 24rpx; color: #cde6d8; }
.hero-primary { margin: 28rpx 0 0; width: 100%; height: 92rpx; line-height: 92rpx; border-radius: 20rpx; background: var(--sr-card); color: var(--sr-primary); font-size: 29rpx; font-weight: 600; transition: transform .12s ease, opacity .12s ease; }
.hero-primary-hover { opacity: .92; transform: scale(.99); }
.quick-strip { display: grid; grid-template-columns: 1fr 1fr; gap: 20rpx; margin-top: 22rpx; }
.quick-action { min-height: 88rpx; display: flex; align-items: center; justify-content: center; gap: 14rpx; border-radius: 20rpx; background: var(--sr-card-2); color: var(--sr-text); font-size: 27rpx; font-weight: 500; }
.quick-icon { width: 38rpx; height: 38rpx; }
.space-heading { margin: 36rpx 4rpx 18rpx; }
.space-card { padding: 0 24rpx; }
.space-row { min-height: 116rpx; display: flex; align-items: center; padding: 22rpx 0; border-bottom: 1rpx solid var(--sr-border); border-radius: 14rpx; }
.space-row:last-child { border-bottom: 0; }
.space-icon-wrap { width: 64rpx; height: 64rpx; flex-shrink: 0; border-radius: 16rpx; background: var(--sr-primary-bg); display: flex; align-items: center; justify-content: center; margin-right: 22rpx; }
.space-icon { width: 38rpx; height: 38rpx; }
.space-copy { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 8rpx; }
.space-title { font-size: 29rpx; font-weight: 500; color: var(--sr-text); }
.space-sub { font-size: 24rpx; color: var(--sr-text-2); line-height: 1.35; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.space-arrow { margin-left: 14rpx; color: var(--sr-text-3); font-size: 34rpx; font-weight: 300; }
</style>