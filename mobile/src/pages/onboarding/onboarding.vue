<template>
  <view class="onboarding-container" :class="themeClass">
    <AppBackground />
    <!-- 前 two 屏右上角的跳过入口 -->
    <text v-if="current < TOTAL - 1" class="skip-link" :style="{ top: skipTop + 'px' }" hover-class="press" @click="skip">跳过</text>

    <swiper class="swiper" :current="current" @change="onSwiperChange">
      <!-- 第一屏：欢迎 -->
      <swiper-item>
        <view class="screen">
          <view class="brand-mark"><image src="/static/ui/memory-path.png" mode="aspectFit" /></view>
          <text class="app-name">慢记</text>
          <text class="slogan">把想记住的内容，慢慢记牢</text>
          <text class="slogan-sub">单词、文章、数字与知识点，按遗忘节奏温习</text>
          <text class="next-hint">左滑了解能做什么 →</text>
        </view>
      </swiper-item>

      <!-- 第二屏：核心能力 -->
      <swiper-item>
        <view class="screen">
          <text class="screen-title">多种内容，一种节奏</text>
          <view class="feature-list">
            <view v-for="f in FEATURES" :key="f.name" class="feature-item">
              <view class="feature-icon-wrap"><image class="feature-icon" :src="f.icon" mode="aspectFit" /></view>
              <view class="feature-info">
                <text class="feature-name">{{ f.name }}</text>
                <text class="feature-desc">{{ f.desc }}</text>
              </view>
            </view>
          </view>
          <text class="next-hint">左滑开始 →</text>
        </view>
      </swiper-item>

      <!-- 第三屏：行动（多模块起点） -->
      <swiper-item>
        <view class="screen">
          <text class="screen-title">从哪儿开始？</text>
          <text class="screen-subtitle">选一个方向马上开始，其余功能之后随时可用</text>
          <scroll-view scroll-y class="start-scroll">
            <!-- 词表区 -->
            <view class="start-section">
              <text class="section-label">词表记忆</text>
              <view
                v-for="bank in recommendedBanks"
                :key="bank.sourceId"
                class="start-card"
                :class="{ disabled: importing !== '' }"
                @click="importBank(bank)"
              >
                <view class="start-dot"></view>
                <view class="start-info">
                  <text class="start-name">{{ bank.name }}</text>
                  <text class="start-desc">{{ bank.desc }} · 前 {{ STARTER_WORD_COUNT }} 词</text>
                </view>
                <text class="start-action">{{ importing === bank.sourceId ? '导入中…' : '开始' }}</text>
              </view>
            </view>
            <!-- 文本背诵区 -->
            <view class="start-section">
              <text class="section-label">文本背诵</text>
              <view class="start-card" @click="goTextMemory">
                <view class="start-dot"></view>
                <view class="start-info">
                  <text class="start-name">文本背诵</text>
                  <text class="start-desc">遮挡分段背，先逛逛内置诗词库</text>
                </view>
                <text class="start-action plain">去看看</text>
              </view>
            </view>
            <!-- 公式/知识库区 -->
            <view class="start-section">
              <text class="section-label">知识与公式</text>
              <view class="start-card" @click="goKnowledge">
                <view class="start-dot"></view>
                <view class="start-info">
                  <text class="start-name">知识库</text>
                  <text class="start-desc">数学公式、元素周期表等 93 个知识包</text>
                </view>
                <text class="start-action plain">去看看</text>
              </view>
            </view>
          </scroll-view>
          <text class="skip-btn" @click="skip">跳过，随便看看</text>
        </view>
      </swiper-item>
    </swiper>

    <!-- 指示点 -->
    <view class="dots">
      <view v-for="i in TOTAL" :key="i" class="dot" :class="{ active: i - 1 === current }"></view>
    </view>
  </view>
</template>

<script setup lang="ts">
import { ref, computed } from 'vue'
import { useMobileWords } from '@/stores/useMobileWords'
import { WORDBANK_LIST } from '@/stores/useUtils/wordbank'
import { inferMobileItemType, normalizeMobileItemText } from '@/stores/useUtils/text'
import { RECOMMENDED_BANKS, STARTER_WORD_COUNT, markOnboarded, type RecommendedBank } from '@/utils/onboarding'
import { STARTER_BANKS } from '@/utils/onboarding-starter-banks'
import { askImportTargetBank } from '@/utils/wordbank-import-target'

const TOTAL = 3
const current = ref(0)
const importing = ref('')
const skipTop = ref(measureSkipTop())

function measureSkipTop(): number {
  try {
    const statusBar = Number(uni.getSystemInfoSync?.().statusBarHeight || 20)
    const rect = (uni as any).getMenuButtonBoundingClientRect?.()
    const capsuleBottom = rect?.bottom ? Number(rect.bottom) : statusBar + 36
    return Math.max(statusBar + 8, capsuleBottom + 8)
  } catch {
    return 92
  }
}

const wordsStore = useMobileWords()

// 核心能力列表：口语化一句话描述，第一次出现即解释
const FEATURES = [
  { icon: '/static/ui/word.png', name: '单词与拼写', desc: '按遗忘曲线复习，听读与拼写巩固' },
  { icon: '/static/ui/text.png', name: '文章与诗词', desc: '分段遮挡回忆，逐段背下来' },
  { icon: '/static/ui/number.png', name: '数字与公式', desc: '数字桩、公式和知识点都能记' },
  { icon: '/static/ui/palace.png', name: '记忆宫殿', desc: '熟悉的位置，串联抽象内容' },
]

// 推荐词库：与词库管理页同一份元数据，展示总词数；起步只导入前 STARTER_WORD_COUNT 词
const recommendedBanks = computed(() =>
  RECOMMENDED_BANKS.map(bank => ({
    ...bank,
    wordCount: WORDBANK_LIST.find(w => w.id === bank.sourceId)?.wordCount || 0,
  }))
)

function onSwiperChange(e: any) {
  current.value = e.detail.current
}

// 完成引导：无论导入还是跳过都写标记，之后启动不再进入
function finish() {
  markOnboarded()
  uni.switchTab({ url: '/pages/index/index' })
}

function skip() {
  finish()
}

// 文本背诵/知识库入口：写标记后跳对应模块（分包页用 navigateTo）
function goTextMemory() {
  markOnboarded()
  uni.navigateTo({ url: '/subPackages/pages-memory/text-memory/import' })
}

function goKnowledge() {
  markOnboarded()
  uni.navigateTo({ url: '/subPackages/pages-knowledge/knowledge-list' })
}

// 一键导入推荐词库的前 STARTER_WORD_COUNT 词，随后进首页
// 导入进度与 sourceId 按词库管理页的口径落库，用户之后可续导剩余部分
// 导入前询问目标词库（与词库管理页同一口径）：当前词库 / 新建词库 / 其他已有词库
async function importBank(bank: RecommendedBank & { wordCount: number }) {
  if (importing.value) return
  importing.value = bank.sourceId
  try {
    await wordsStore.loadWords()
    // 用户取消选择时停留在引导页，可重新选择
    const bankId = await askImportTargetBank(bank.name)
    if (!bankId) return
    const raw = STARTER_BANKS[bank.sourceId] || []
    const now = Date.now()
    const mobileWords = raw.map(w => {
      const wordText = normalizeMobileItemText(w.word || '')
      return {
        id: '',
        word: wordText,
        meaning: w.meaning || w.explains || '',
        phonetic: w.phonetic || undefined,
        example: w.example || undefined,
        itemType: inferMobileItemType(wordText),
        freq: typeof w.freq === 'number' && w.freq > 0 ? w.freq : undefined,
        addTime: now,
        reviewCount: 0,
        nextReviewTime: now,
        bankId,
      }
    })
    const result = await wordsStore.importWords(mobileWords, bankId)
    if (!result.success) throw new Error(result.message || '导入失败，请重试')
    wordsStore.setBankSource(bankId, 'builtin', bank.sourceId)
    wordsStore.setImportProgress(bankId, bank.sourceId, raw.length)
    uni.showToast({ title: `已导入 ${raw.length} 词，开始吧`, icon: 'success' })
    setTimeout(finish, 600)
  } catch (e: any) {
    uni.showToast({ title: e?.message || '导入失败，请重试', icon: 'none' })
  } finally {
    importing.value = ''
  }
}
</script>

<style scoped>
.onboarding-container { position: relative; min-height: 100vh;  }
.skip-link { position: absolute; top: 40rpx; right: 40rpx; z-index: 10; font-size: 28rpx; color: var(--sr-primary); padding: 12rpx 24rpx; }
.swiper { height: 100vh; }
.screen { height: 100%; display: flex; flex-direction: column; align-items: center; justify-content: center; padding: 80rpx 60rpx 160rpx; box-sizing: border-box; }

.hero { width: 220rpx; height: 220rpx; border-radius: 50%; background: var(--sr-card); display: flex; align-items: center; justify-content: center; box-shadow: 0 8rpx 32rpx rgba(82, 121, 111, 0.15); }
.hero-emoji { font-size: 110rpx; }
.app-name { font-size: 64rpx; font-weight: bold; color: var(--sr-primary); margin-top: 50rpx; }
.slogan { font-size: 34rpx; color: var(--sr-text); margin-top: 24rpx; font-weight: bold; }
.slogan-sub { font-size: 28rpx; color: var(--sr-text-2); margin-top: 16rpx; }
.next-hint { font-size: 24rpx; color: var(--sr-text-3); margin-top: 90rpx; }

.screen-title { font-size: 44rpx; font-weight: bold; color: var(--sr-text); margin-bottom: 16rpx; }
.screen-subtitle { font-size: 24rpx; color: var(--sr-text-2); margin-bottom: 40rpx; text-align: center; }
.feature-list { width: 100%; margin-top: 30rpx; }
.feature-item { display: flex; align-items: center; background: var(--sr-card); border-radius: 20rpx; padding: 30rpx; margin-bottom: 24rpx; box-shadow: 0 4rpx 16rpx rgba(82, 121, 111, 0.06); }
.feature-emoji { font-size: 48rpx; margin-right: 24rpx; }
.feature-info { flex: 1; }
.feature-name { font-size: 32rpx; font-weight: bold; color: var(--sr-text); display: block; }
.feature-desc { font-size: 26rpx; color: var(--sr-text-2); margin-top: 6rpx; display: block; }

.bank-list { width: 100%; }
.bank-card { display: flex; align-items: center; background: var(--sr-card); border-radius: 20rpx; padding: 30rpx; margin-bottom: 24rpx; box-shadow: 0 4rpx 16rpx rgba(82, 121, 111, 0.06); }
.bank-card.disabled { opacity: 0.6; }
.bank-emoji { font-size: 48rpx; margin-right: 24rpx; }
.bank-info { flex: 1; }
.bank-name { font-size: 32rpx; font-weight: bold; color: var(--sr-text); display: block; }
.bank-desc { font-size: 24rpx; color: var(--sr-text-2); margin-top: 6rpx; display: block; }
.bank-action { font-size: 26rpx; color: var(--sr-on-primary); background: var(--sr-primary); border-radius: 32rpx; padding: 14rpx 28rpx; }
.skip-btn { font-size: 28rpx; color: var(--sr-text-3); margin-top: 20rpx; padding: 16rpx 40rpx; }

/* 行动屏多模块起点 */
.start-scroll { width: 100%; max-height: 55vh; }
.start-section { margin-bottom: 28rpx; }
.section-label { font-size: 26rpx; color: var(--sr-primary-2); font-weight: bold; margin-bottom: 12rpx; display: block; }
.start-card { display: flex; align-items: center; background: var(--sr-card); border-radius: 20rpx; padding: 24rpx 30rpx; margin-bottom: 16rpx; box-shadow: 0 4rpx 16rpx rgba(82, 121, 111, 0.06); }
.start-card.disabled { opacity: 0.6; }
.start-emoji { font-size: 44rpx; margin-right: 20rpx; }
.start-info { flex: 1; }
.start-name { font-size: 30rpx; font-weight: bold; color: var(--sr-text); display: block; }
.start-desc { font-size: 24rpx; color: var(--sr-text-2); margin-top: 4rpx; display: block; }
.start-action { font-size: 24rpx; color: var(--sr-on-primary); background: var(--sr-primary); border-radius: 28rpx; padding: 10rpx 24rpx; }
.start-action.plain { background: var(--sr-primary-bg); color: var(--sr-primary); }

.dots { position: absolute; bottom: 60rpx; left: 0; right: 0; display: flex; justify-content: center; gap: 16rpx; }
.dot { width: 16rpx; height: 16rpx; border-radius: 50%; background: #c8d6d0; }
.theme-dark .dot { background: #3d4a44; }
.dot.active { background: var(--sr-primary); width: 36rpx; border-radius: 8rpx; }

.onboarding-container { background: var(--sr-bg); }
.press { opacity: .65; }
.skip-link { position: absolute; right: 28rpx; z-index: 20; min-width: 96rpx; min-height: 72rpx; line-height: 72rpx; text-align: center; font-size: 26rpx; color: var(--sr-primary); padding: 0 16rpx; background: var(--sr-card); border-radius: 36rpx; border: 1rpx solid var(--sr-border); box-sizing: border-box; }
.swiper { height: 100vh; }
.screen { padding: 150rpx 44rpx calc(120rpx + env(safe-area-inset-bottom)); }
.brand-mark { width: 190rpx; height: 190rpx; border-radius: 48rpx; background: var(--sr-primary-deep); display: flex; align-items: center; justify-content: center; box-shadow: 0 18rpx 40rpx rgba(42,78,62,.16); overflow: hidden; }
.brand-mark image { width: 170rpx; height: 90rpx; opacity: .85; }
.app-name { font-size: 58rpx; font-weight: 600; color: var(--sr-text); margin-top: 42rpx; letter-spacing: 4rpx; }
.slogan { font-size: 32rpx; font-weight: 500; margin-top: 22rpx; color: var(--sr-text); }
.slogan-sub { font-size: 25rpx; color: var(--sr-text-2); margin-top: 16rpx; text-align: center; line-height: 1.55; }
.next-hint { font-size: 24rpx; color: var(--sr-text-3); margin-top: 72rpx; }
.screen-title { font-size: 38rpx; font-weight: 600; margin-bottom: 14rpx; }
.feature-list { margin-top: 22rpx; }
.feature-item { background: var(--sr-card); border: 1rpx solid var(--sr-border); border-radius: 24rpx; padding: 24rpx; margin-bottom: 18rpx; box-shadow: var(--sr-shadow); }
.feature-icon-wrap { width: 72rpx; height: 72rpx; border-radius: 18rpx; background: var(--sr-primary-bg); display: flex; align-items: center; justify-content: center; margin-right: 22rpx; }
.feature-icon { width: 42rpx; height: 42rpx; }
.feature-name { font-size: 29rpx; font-weight: 600; }
.feature-desc { font-size: 24rpx; color: var(--sr-text-2); }
.screen-subtitle { font-size: 25rpx; color: var(--sr-text-2); margin-bottom: 24rpx; }
.start-section { margin-bottom: 22rpx; }
.section-label { font-size: 25rpx; color: var(--sr-text-2); font-weight: 600; margin-bottom: 12rpx; }
.start-card { background: var(--sr-card); border: 1rpx solid var(--sr-border); border-radius: 22rpx; padding: 22rpx 24rpx; margin-bottom: 14rpx; box-shadow: var(--sr-shadow); min-height: 108rpx; box-sizing: border-box; }
.start-dot { width: 14rpx; height: 14rpx; border-radius: 50%; background: var(--sr-primary); margin-right: 22rpx; flex-shrink: 0; }
.start-name { font-size: 28rpx; font-weight: 500; }
.start-desc { font-size: 23rpx; color: var(--sr-text-2); line-height: 1.4; }
.start-action { font-size: 24rpx; padding: 12rpx 22rpx; }
.skip-btn { min-height: 88rpx; line-height: 88rpx; margin-top: 16rpx; padding: 0 32rpx; font-size: 25rpx; color: var(--sr-text-2); }
.dots { bottom: calc(32rpx + env(safe-area-inset-bottom)); }
</style>