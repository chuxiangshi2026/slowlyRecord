<template>
  <view class="page" :class="themeClass">
    <AppBackground />
    <view class="header">
      <text class="title">🔢 数字记忆</text>
      <text class="subtitle">为每个数字编一个记忆桩，长串数字也能轻松记住</text>
    </view>

    <view class="tabs">
      <view
        v-for="t in tabs"
        :key="t.value"
        class="tab"
        :class="{ active: activeTab === t.value }"
        @click="activeTab = t.value"
      >
        {{ t.label }}
      </view>
    </view>

    <!-- 桩位配置 tab（默认折叠，前几次配置好后不用常来） -->
    <view v-if="activeTab === 'pegs'" class="content">
      <!-- 首次配置引导：桩少于 10 个时显示 -->
      <view v-if="store.associationCount < 10" class="guide-bar">
        <text>💡 点下方「一键填充推荐桩」即可补齐全部 100 个桩（已编 {{ store.associationCount }}/100），不用逐格手编</text>
      </view>
      <view class="peg-toolbar">
        <view class="peg-stat">
          已编辑 {{ store.associationCount }} / 100
        </view>
        <button v-if="store.associationCount < 100" class="fill-default-btn" @click="fillDefaults">
          ⚡ 一键填充推荐桩
        </button>
        <view class="range-toggle">
          <view
            v-for="r in ranges"
            :key="r.value"
            class="range-chip"
            :class="{ active: pegRange === r.value }"
            @click="pegRange = r.value"
          >
            {{ r.label }}
          </view>
        </view>
      </view>

      <button class="practice-btn" @click="goPractice('pegs')">
        <text>🧠 背桩练习（看数字回忆桩）</text>
      </button>

      <view class="peg-grid">
        <view
          v-for="num in pegNumbers"
          :key="num"
          class="peg-cell"
          :class="{ filled: store.hasAssociation(num) }"
          @click="onPegClick(num)"
        >
          <template v-if="assoc(num)?.imageUrl">
            <image class="peg-thumb" :src="assoc(num)!.imageUrl" mode="aspectFill" />
            <text class="peg-number small">{{ num }}</text>
          </template>
          <template v-else>
            <text class="peg-number">{{ num }}</text>
            <text class="peg-desc" v-if="assoc(num)">
              {{ shortDesc(assoc(num)!.description) }}
            </text>
          </template>
        </view>
      </view>

      <view class="peg-footer-tip">
        <text>💡 点击数字编辑桩位（文字/配图）。同步时会带到其它设备。</text>
      </view>
    </view>

    <!-- 条目 tab -->
    <view v-if="activeTab === 'entries'" class="content">
      <view class="entry-toolbar">
        <input
          class="entry-search"
          v-model="entryKeyword"
          placeholder="搜索标题或数字"
        />
        <button class="entry-add-btn" @click="goAddEntry">＋ 添加</button>
      </view>

      <!-- 四档渐进练习 -->
      <view class="practice-grid">
        <view class="practice-cell" @click="goPractice('choice')">
          <text class="practice-cell-icon">🎓</text>
          <text class="practice-cell-title">认桩</text>
          <text class="practice-cell-desc">看数字选桩</text>
        </view>
        <view class="practice-cell" @click="goPractice('pegs')">
          <text class="practice-cell-icon">🧠</text>
          <text class="practice-cell-title">背桩</text>
          <text class="practice-cell-desc">看数字回忆桩</text>
        </view>
        <view class="practice-cell" @click="goPractice('story')">
          <text class="practice-cell-icon">📖</text>
          <text class="practice-cell-title">编码复述</text>
          <text class="practice-cell-desc">看数字串背桩链</text>
        </view>
        <view class="practice-cell" @click="goPractice('entries')">
          <text class="practice-cell-icon">🎯</text>
          <text class="practice-cell-title">实战</text>
          <text class="practice-cell-desc">看标题背数字</text>
        </view>
      </view>

      <view v-if="filteredEntries.length === 0" class="entry-empty">
        <text class="empty-icon">🔢</text>
        <text class="empty-title">{{ entryKeyword ? '没有匹配的条目' : '还没有数字条目' }}</text>
        <text class="empty-tip">添加你想记忆的电话、密码、生日、银行卡号等</text>
      </view>

      <view
        v-for="entry in filteredEntries"
        :key="entry._id"
        class="entry-card"
        @click="goEditEntry(entry._id)"
      >
        <view class="entry-card-header">
          <text class="entry-title">{{ entry.title }}</text>
          <view
            class="more-btn"
            @click.stop="onEntryMore(entry)"
          >
            <text class="more-icon">⋯</text>
          </view>
        </view>
        <text class="entry-numbers">{{ formatNumbers(entry.numbers) }}</text>
        <!-- 编码视图：数字串对应的桩链故事 -->
        <text v-if="entryStory(entry.numbers)" class="entry-chain">🔗 {{ entryStory(entry.numbers) }}</text>
        <view class="entry-meta">
          <text v-for="tag in entry.tags" :key="tag" class="entry-tag">{{ tag }}</text>
          <text v-if="entry.description" class="entry-desc">{{ entry.description }}</text>
        </view>
      </view>
    </view>

    <!-- 首次使用引导 -->
    <view v-if="showGuide" class="guide-overlay">
      <view class="guide-card">
        <text class="guide-step-dot">第 {{ guideStep + 1 }} / 3 步</text>

        <template v-if="guideStep === 0">
          <text class="guide-title">🪝 什么是数字桩？</text>
          <text class="guide-body">给每个两位数配一张熟悉的图，比如：</text>
          <view class="guide-demo-row">
            <text class="guide-demo-num">13</text>
            <text class="guide-demo-arrow">→</text>
            <text class="guide-demo-peg">雨伞</text>
          </view>
          <text class="guide-body">再长的数字串，也能拆成一串图像，编成小故事就忘不掉。</text>
        </template>

        <template v-else-if="guideStep === 1">
          <text class="guide-title">📱 看个真例子</text>
          <text class="guide-body">妈妈的手机 139 1234 5678，自动切成：</text>
          <view class="guide-demo-row wrap">
            <text class="guide-demo-num small">1 · 39 · 12 · 34 · 56 · 78</text>
          </view>
          <view class="guide-demo-row wrap">
            <text class="guide-demo-peg">{{ demoStory }}</text>
          </view>
          <text class="guide-body">编故事：蜡烛烧穿三角架，架上的椅儿砸到山寺，寺里蜗牛骑着青蛙逃跑——号码就记住了。</text>
        </template>

        <template v-else>
          <text class="guide-title">⚡ 一键开始</text>
          <text class="guide-body">已为你准备好全部 100 个推荐桩（00–99），填充后马上可以练习，每个桩以后都能改成你自己的版本。</text>
        </template>

        <view class="guide-actions">
          <button v-if="guideStep < 2" class="guide-btn primary" @click="guideStep++">下一步</button>
          <button v-else class="guide-btn primary" @click="finishGuide(true)">⚡ 一键填充并开始</button>
          <button class="guide-btn plain" @click="finishGuide(false)">{{ guideStep < 2 ? '跳过引导' : '我自己慢慢编' }}</button>
        </view>
      </view>
    </view>
  </view>
</template>

<script setup lang="ts">
import { ref, computed, onMounted } from 'vue'
import { onShow } from '@dcloudio/uni-app'
import { useNumberMemory } from '@/stores/useNumberMemory'
import { fillDefaultPegs, getPegSuggestion } from '@/utils/number-memory-preset'
import { pegChainOf, chainToStory } from './peg-chain'

const store = useNumberMemory()

// ============ 首次使用引导 ============

const GUIDE_FLAG = 'number-memory-guide-done'
const showGuide = ref(false)
const guideStep = ref(0)

/** 引导页演示：手机号编码成桩链故事（直接查推荐桩表，填充前也能演示） */
const demoStory = computed(() => chainToStory(pegChainOf('13912345678', getPegSuggestion)))

function finishGuide(fill: boolean) {
  if (fill) fillDefaults()
  try {
    uni.setStorageSync(GUIDE_FLAG, '1')
  } catch {}
  showGuide.value = false
}

const tabs = [
  { value: 'entries', label: '数字条目' },
  { value: 'pegs', label: '桩位配置' },
] as const
const activeTab = ref<'entries' | 'pegs'>('entries')

// ============ 数字桩 ============

const ranges = [
  { value: 'single', label: '0–9' },
  { value: 'double', label: '10–99' },
  { value: 'all', label: '全部' },
] as const
const pegRange = ref<'single' | 'double' | 'all'>('all')

const pegNumbers = computed(() => {
  const list: string[] = []
  if (pegRange.value === 'single') {
    for (let i = 0; i <= 9; i++) list.push(String(i).padStart(2, '0'))
  } else if (pegRange.value === 'double') {
    for (let i = 10; i <= 99; i++) list.push(String(i))
  } else {
    for (let i = 0; i <= 99; i++) list.push(String(i).padStart(2, '0'))
  }
  return list
})

function shortDesc(d: string): string {
  if (!d) return ''
  return d.length > 8 ? d.slice(0, 8) + '…' : d
}

function assoc(num: string) {
  return store.getAssociation(num)
}

function onPegClick(num: string) {
  uni.navigateTo({
    url: `/subPackages/pages-memory/number-memory/peg-edit?number=${encodeURIComponent(num)}`,
  })
}

/** 一键填充推荐桩：只填还没有桩的数字，不覆盖已有 */
function fillDefaults() {
  const existing: Record<string, { description: string }> = {}
  for (const a of store.associations) {
    existing[a.number] = { description: a.description || '' }
  }
  const filled = fillDefaultPegs(existing, (num, desc) => {
    store.setAssociation({ number: num, description: desc, source: 'preset' })
  })
  uni.showToast({ title: filled > 0 ? `已填充 ${filled} 个推荐桩` : '没有可填充的推荐桩', icon: 'none' })
}

// 四档练习：认桩（选择）/ 背桩（回忆）/ 编码复述（桩链）/ 实战（条目）
function goPractice(mode: 'choice' | 'pegs' | 'story' | 'entries') {
  if ((mode === 'choice' || mode === 'pegs') && store.associationCount === 0) {
    uni.showToast({ title: '先在桩位配置里一键填充推荐桩吧', icon: 'none' })
    return
  }
  if ((mode === 'story' || mode === 'entries') && store.totalEntries === 0) {
    uni.showToast({ title: '先添加几条数字条目吧', icon: 'none' })
    return
  }
  uni.navigateTo({
    url: `/subPackages/pages-memory/number-memory/practice?mode=${mode}&range=${pegRange.value}`,
  })
}

// ============ 条目 ============

const entryKeyword = ref('')

const filteredEntries = computed(() => {
  let list = store.sortedEntries
  if (entryKeyword.value.trim()) {
    const kw = entryKeyword.value.trim().toLowerCase()
    list = list.filter(
      (e) =>
        e.title.toLowerCase().includes(kw) ||
        e.numbers.includes(kw) ||
        (e.description || '').toLowerCase().includes(kw),
    )
  }
  return list
})

function formatNumbers(nums: string): string {
  // 每 4 位加一个空格，提升可读性
  return nums.replace(/(\d{4})(?=\d)/g, '$1 ')
}

/** 条目数字串 → 桩链故事（优先用户桩，没编的号回落推荐桩） */
function entryStory(numbers: string): string {
  const chain = pegChainOf(numbers, (num) => {
    const a = store.getAssociation(num)
    if (a?.description) return a.description
    return getPegSuggestion(num) || undefined
  })
  return chainToStory(chain)
}

function goAddEntry() {
  uni.navigateTo({ url: '/subPackages/pages-memory/number-memory/entry-edit' })
}

function goEditEntry(id: string) {
  uni.navigateTo({
    url: `/subPackages/pages-memory/number-memory/entry-edit?id=${encodeURIComponent(id)}`,
  })
}

function onEntryMore(entry: any) {
  uni.showActionSheet({
    itemList: ['编辑', '挂载到记忆宫殿', '删除'],
    success: (res) => {
      if (res.tapIndex === 0) goEditEntry(entry._id)
      else if (res.tapIndex === 1) goPalace(entry._id)
      else if (res.tapIndex === 2) confirmDelete(entry)
    },
  })
}

function goPalace(entryId: string) {
  uni.navigateTo({
    url: `/subPackages/pages-memory/memory-palace/list?entryId=${encodeURIComponent(entryId)}`,
  })
}

function confirmDelete(entry: any) {
  uni.showModal({
    title: '删除条目',
    content: `确定删除「${entry.title}」吗？`,
    confirmText: '删除',
    confirmColor: '#e64340',
    success: (res) => {
      if (res.confirm) {
        store.deleteEntry(entry._id)
        uni.showToast({ title: '已删除', icon: 'success' })
      }
    },
  })
}

onMounted(() => {
  store.load()
  // 首次进入（且还没编过桩）时弹三步引导
  let guided = ''
  try {
    guided = uni.getStorageSync(GUIDE_FLAG) || ''
  } catch {}
  if (!guided && store.associationCount === 0) {
    showGuide.value = true
  }
})
onShow(() => store.load())
</script>

<style scoped>
.page {
  min-height: 100vh;
  padding-bottom: 40rpx;
}

.header {
  background: var(--sr-header-grad);
  padding: 60rpx 40rpx 40rpx;
  text-align: center;
}
.title {
  font-size: 40rpx;
  font-weight: bold;
  color: #fff;
  display: block;
}
.subtitle {
  font-size: 24rpx;
  color: rgba(255, 255, 255, 0.85);
  margin-top: 8rpx;
  display: block;
}

.tabs {
  display: flex;
  background: var(--sr-card);
  margin: 0;
}
.tab {
  flex: 1;
  padding: 24rpx 0;
  text-align: center;
  font-size: 26rpx;
  color: var(--sr-text-2);
  position: relative;
}
.tab.active {
  color: var(--sr-primary);
  font-weight: 600;
}
.tab.active::after {
  content: '';
  position: absolute;
  bottom: 0;
  left: 30%;
  right: 30%;
  height: 4rpx;
  background: var(--sr-primary);
  border-radius: 2rpx;
}

.content {
  padding: 20rpx;
}

/* 数字桩 */
.peg-toolbar {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 8rpx 8rpx 20rpx;
}
.peg-stat {
  font-size: 24rpx;
  color: var(--sr-text-2);
}
.guide-bar {
  background: #fdf6ec;
  border: 1rpx solid #ffe2b8;
  border-radius: 12rpx;
  padding: 16rpx 20rpx;
  font-size: 24rpx;
  color: #8a6d1a;
  margin-bottom: 16rpx;
}
.theme-dark .guide-bar {
  background: rgba(230, 162, 60, 0.15);
  border-color: rgba(230, 162, 60, 0.3);
  color: #e0b563;
}
.fill-default-btn {
  background: var(--sr-primary);
  color: var(--sr-on-primary);
  font-size: 22rpx;
  border-radius: 28rpx;
  padding: 0 20rpx;
  height: 48rpx;
  line-height: 48rpx;
  margin-left: 12rpx;
}
.range-toggle {
  display: flex;
  background: var(--sr-card);
  border-radius: 24rpx;
  padding: 4rpx;
}
.range-chip {
  padding: 6rpx 18rpx;
  font-size: 22rpx;
  color: var(--sr-text-2);
  border-radius: 20rpx;
}
.range-chip.active {
  background: var(--sr-primary);
  color: var(--sr-on-primary);
}

.peg-grid {
  display: grid;
  grid-template-columns: repeat(5, 1fr);
  gap: 12rpx;
}
.peg-cell {
  background: var(--sr-card);
  border-radius: 12rpx;
  height: 130rpx;
  padding: 12rpx 8rpx;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  border: 2rpx solid transparent;
}
.peg-cell.filled {
  background: var(--sr-primary-bg);
  border-color: var(--sr-primary);
}
.peg-number {
  font-size: 32rpx;
  font-weight: bold;
  color: var(--sr-primary);
}
.peg-number.small {
  font-size: 22rpx;
  margin-top: 6rpx;
}
.peg-thumb {
  width: 100%;
  height: 84rpx;
  border-radius: 8rpx;
  background: var(--sr-card-2);
}
.peg-desc {
  font-size: 20rpx;
  color: var(--sr-text-2);
  margin-top: 4rpx;
  text-align: center;
  line-height: 1.3;
}

.peg-footer-tip {
  font-size: 22rpx;
  color: var(--sr-text-3);
  text-align: center;
  margin-top: 24rpx;
  padding: 0 24rpx;
  line-height: 1.6;
}

/* 条目 */
.entry-toolbar {
  display: flex;
  gap: 12rpx;
  margin-bottom: 20rpx;
}
.entry-search {
  flex: 1;
  background: var(--sr-card);
  border-radius: 12rpx;
  padding: 0 24rpx;
  height: 76rpx;
  line-height: 76rpx;
  font-size: 26rpx;
  color: var(--sr-text);
}
.entry-add-btn {
  height: 76rpx;
  line-height: 76rpx;
  padding: 0 28rpx;
  background: var(--sr-primary);
  color: var(--sr-on-primary);
  font-size: 26rpx;
  border-radius: 38rpx;
  border: none;
  margin: 0;
}

/* 自测练习入口 */
.practice-btn {
  width: 100%;
  height: 84rpx;
  line-height: 84rpx;
  background: var(--sr-primary);
  color: var(--sr-on-primary);
  font-size: 26rpx;
  border-radius: 42rpx;
  border: none;
  margin: 0 0 20rpx;
}

.entry-empty {
  text-align: center;
  padding: 100rpx 40rpx;
}
.empty-icon {
  font-size: 80rpx;
  display: block;
  margin-bottom: 16rpx;
}
.empty-title {
  font-size: 28rpx;
  color: var(--sr-text-2);
  display: block;
  margin-bottom: 8rpx;
}
.empty-tip {
  font-size: 24rpx;
  color: var(--sr-text-3);
  display: block;
}

.entry-card {
  background: var(--sr-card);
  border-radius: 16rpx;
  padding: 24rpx;
  margin-bottom: 16rpx;
  box-shadow: 0 1rpx 4rpx rgba(0, 0, 0, 0.05);
}
.entry-card-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 12rpx;
}
.entry-title {
  font-size: 28rpx;
  font-weight: 600;
  color: var(--sr-text-strong);
  flex: 1;
  margin-right: 16rpx;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.more-btn {
  width: 60rpx;
  height: 60rpx;
  display: flex;
  align-items: center;
  justify-content: center;
  margin-right: -16rpx;
}
.more-icon {
  font-size: 36rpx;
  color: var(--sr-text-3);
}
.entry-numbers {
  font-size: 36rpx;
  font-weight: 500;
  color: var(--sr-primary);
  font-family: 'Courier New', monospace;
  letter-spacing: 4rpx;
  display: block;
  margin-bottom: 12rpx;
  word-break: break-all;
}
.entry-meta {
  display: flex;
  flex-wrap: wrap;
  gap: 8rpx;
}
.entry-tag {
  font-size: 20rpx;
  background: var(--sr-primary-bg);
  color: var(--sr-primary);
  border-radius: 4rpx;
  padding: 2rpx 12rpx;
}
.entry-desc {
  font-size: 22rpx;
  color: var(--sr-text-2);
  line-height: 1.5;
}

/* 四档练习入口 */
.practice-grid {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 12rpx;
  margin-bottom: 20rpx;
}
.practice-cell {
  background: var(--sr-card);
  border-radius: 14rpx;
  padding: 18rpx 6rpx;
  text-align: center;
}
.practice-cell-icon {
  font-size: 36rpx;
  display: block;
}
.practice-cell-title {
  font-size: 24rpx;
  font-weight: 600;
  color: var(--sr-text-strong);
  display: block;
  margin-top: 4rpx;
}
.practice-cell-desc {
  font-size: 18rpx;
  color: var(--sr-text-3);
  display: block;
  margin-top: 2rpx;
}

/* 条目桩链 */
.entry-chain {
  display: block;
  font-size: 22rpx;
  color: var(--sr-text-2);
  line-height: 1.5;
  margin-bottom: 10rpx;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

/* 首次使用引导 */
.guide-overlay {
  position: fixed;
  inset: 0;
  background: rgba(0, 0, 0, 0.55);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 200;
  padding: 40rpx;
  box-sizing: border-box;
}
.guide-card {
  width: 100%;
  background: var(--sr-card);
  border-radius: 24rpx;
  padding: 40rpx 36rpx;
  box-sizing: border-box;
}
.guide-step-dot {
  font-size: 20rpx;
  color: var(--sr-text-3);
  display: block;
  margin-bottom: 16rpx;
}
.guide-title {
  font-size: 34rpx;
  font-weight: bold;
  color: var(--sr-text-strong);
  display: block;
  margin-bottom: 20rpx;
}
.guide-body {
  font-size: 26rpx;
  color: var(--sr-text-2);
  line-height: 1.7;
  display: block;
  margin-bottom: 16rpx;
}
.guide-demo-row {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 16rpx;
  background: var(--sr-primary-bg);
  border-radius: 14rpx;
  padding: 20rpx;
  margin-bottom: 16rpx;
}
.guide-demo-row.wrap {
  flex-wrap: wrap;
}
.guide-demo-num {
  font-size: 44rpx;
  font-weight: bold;
  color: var(--sr-primary);
  font-family: 'Courier New', monospace;
}
.guide-demo-num.small {
  font-size: 30rpx;
}
.guide-demo-arrow {
  font-size: 32rpx;
  color: var(--sr-text-3);
}
.guide-demo-peg {
  font-size: 34rpx;
  font-weight: bold;
  color: var(--sr-text-strong);
}
.guide-actions {
  margin-top: 28rpx;
}
.guide-btn {
  width: 100%;
  height: 84rpx;
  line-height: 84rpx;
  border-radius: 42rpx;
  font-size: 28rpx;
  border: none;
  margin: 0 0 16rpx;
}
.guide-btn.primary {
  background: var(--sr-primary);
  color: var(--sr-on-primary);
}
.guide-btn.plain {
  background: transparent;
  color: var(--sr-text-3);
  font-size: 24rpx;
}
</style>
