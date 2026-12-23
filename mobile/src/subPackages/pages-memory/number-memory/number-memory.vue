<template>
  <view class="page" :class="themeClass">
    <AppBackground />

    <view class="tabs" role="tablist">
      <view
        v-for="t in tabs"
        :key="t.value"
        class="tab"
        role="tab"
        :aria-selected="activeTab === t.value"
        :class="{ active: activeTab === t.value }"
        @click="activeTab = t.value"
      >{{ t.label }}</view>
    </view>

    <view v-if="activeTab === 'today'" class="content">
      <StatRow :items="[
        { value: store.dueEntries.length, label: '待复习', active: store.dueEntries.length > 0 },
        { value: store.totalEntries, label: '数字条目' },
        { value: masteredCount, label: '已掌握' },
      ]" />
      <view class="today-card">
        <button class="primary-action" @click="startTodayPractice">
          {{ store.totalEntries === 0 ? '先记一个数字' : store.dueEntries.length ? `开始复习（${store.dueEntries.length}）` : '练习全部条目' }}
        </button>
      </view>

      <view class="sample-card">
        <text class="eyebrow">新手示例 · 先看清原理</text>
        <view class="sample-title-row">
          <text class="sample-title">示例手机号（虚构）</text>
          <text class="sample-digits">139 1234 5678</text>
        </view>
        <view class="sample-chain">
          <view v-for="(item, index) in sampleChain" :key="index" class="sample-peg-node">
            <text class="sample-peg-num">{{ item.number }}</text>
            <text class="sample-peg-name">{{ shortLabel(item.description) }}</text>
          </view>
        </view>
        <text class="sample-story">图像顺序：{{ sampleStory }}</text>
        <text class="sample-tip">把它想成一幕连贯情节：{{ sampleNarrative }}</text>
        <view class="sample-actions">
          <button class="small-btn secondary" @click="loadPhoneExample">载入修改</button>
          <button class="small-btn primary-plain" @click="activeTab = 'pegs'">查看数字桩</button>
        </view>
      </view>

      <view class="today-section">
        <view class="section-head">
          <text class="section-title">四步练熟数字桩</text>
          <text class="section-note">从认桩到实战</text>
        </view>
        <view class="today-steps">
          <view class="today-step" @click="goPractice('choice')">
            <text class="step-num">1</text><text class="step-title">认桩</text><text class="step-desc">看数字选图像</text>
          </view>
          <view class="today-step" @click="goPractice('pegs')">
            <text class="step-num">2</text><text class="step-title">背桩</text><text class="step-desc">看数字说桩名</text>
          </view>
          <view class="today-step" @click="goPractice('story')">
            <text class="step-num">3</text><text class="step-title">编码复述</text><text class="step-desc">看数字背桩链</text>
          </view>
          <view class="today-step featured" @click="goPractice('entries')">
            <text class="step-num">4</text><text class="step-title">实战回忆</text><text class="step-desc">输入完整数字判对错</text>
          </view>
        </view>
      </view>

      <view class="today-section">
        <view class="section-head">
          <text class="section-title">最近条目</text>
          <text class="link-text" @click="activeTab = 'entries'">查看全部</text>
        </view>
        <view v-if="recentEntries.length" class="recent-list">
          <view v-for="entry in recentEntries" :key="entry._id" class="recent-card" @click="goEditEntry(entry._id)">
            <view class="recent-main">
              <text class="entry-title">{{ entry.title }}</text>
              <text class="recent-numbers">{{ formatNumbers(entry.numbers) }}</text>
            </view>
            <button class="recall-mini-btn" @click.stop="goEntryRecall(entry._id)">回忆</button>
          </view>
        </view>
        <view v-else class="empty-inline" @click="goAddEntry">
          <text>还没有自己的数字条目，点这里添加一个真实要记的号码或日期</text>
        </view>
      </view>
    </view>

    <view v-if="activeTab === 'pegs'" class="content">
      <view v-if="store.associationCount < 10" class="guide-bar">
        <text>推荐桩按 00–99 两位编码准备，一键填充不会覆盖你已修改的桩。</text>
      </view>
      <view class="peg-toolbar">
        <text class="peg-stat">已编 {{ store.associationCount }} / 100</text>
        <button v-if="store.associationCount < 100" class="fill-default-btn" @click="fillDefaults">一键填充推荐桩</button>
      </view>
      <view class="range-toggle">
        <view v-for="r in ranges" :key="r.value" class="range-chip" :class="{ active: pegRange === r.value }" @click="pegRange = r.value">{{ r.label }}</view>
      </view>
      <button class="practice-btn" @click="goPractice('pegs')">背桩练习：看数字回忆桩</button>

      <view class="peg-grid">
        <view v-for="num in pegNumbers" :key="num" class="peg-cell" :class="{ filled: store.hasAssociation(num) }" @click="onPegClick(num)">
          <template v-if="assoc(num)?.imageUrl">
            <image class="peg-thumb" :src="assoc(num)!.imageUrl" mode="aspectFill" />
            <text class="peg-number small">{{ num }}</text>
          </template>
          <template v-else>
            <text class="peg-number">{{ num }}</text>
            <text v-if="assoc(num)" class="peg-desc">{{ shortLabel(assoc(num)!.description) }}</text>
          </template>
        </view>
      </view>
      <view class="peg-footer-tip"><text>点任意数字编辑自己的文字或图片桩。练习和桩链优先使用你保存的版本。</text></view>
    </view>

    <view v-if="activeTab === 'entries'" class="content">
      <view class="entry-toolbar">
        <input class="entry-search" v-model="entryKeyword" placeholder="搜索标题或数字" />
        <button class="entry-add-btn" @click="goAddEntry">＋ 添加</button>
      </view>
      <view v-if="filteredEntries.length === 0" class="entry-empty">
        <text class="empty-title">{{ entryKeyword ? '没有匹配的条目' : '还没有数字条目' }}</text>
        <text class="empty-tip">添加想记的电话、日期或密码提示（不要直接存敏感密码）</text>
      </view>
      <view v-for="entry in filteredEntries" :key="entry._id" class="entry-card" @click="goEditEntry(entry._id)">
        <view class="entry-card-header">
          <text class="entry-title">{{ entry.title }}</text>
          <view class="more-btn" @click.stop="onEntryMore(entry)"><text class="more-icon">⋯</text></view>
        </view>
        <text class="entry-numbers">{{ formatNumbers(entry.numbers) }}</text>
        <text class="entry-chain">{{ entry.mnemonic || `桩链：${entryStory(entry.numbers)}` }}</text>
        <view class="entry-card-bottom">
          <view class="entry-meta">
            <text v-for="tag in entry.tags" :key="tag" class="entry-tag">{{ tag }}</text>
            <text v-if="store.isEntryDue(entry._id)" class="due-tag">待复习</text>
          </view>
          <button class="recall-mini-btn" @click.stop="goEntryRecall(entry._id)">开始回忆</button>
        </view>
      </view>
    </view>

    <view v-if="showGuide" class="guide-overlay">
      <view class="guide-card">
        <text class="guide-step-dot">第 {{ guideStep + 1 }} / 3 步</text>
        <template v-if="guideStep === 0">
          <text class="guide-title">什么是数字桩？</text>
          <text class="guide-body">给每个两位数字配一个熟悉的画面，例如 13 对应雨伞。长数字拆成小段后，每一对都有图像。</text>
          <view class="guide-demo-row"><text class="guide-demo-num">13</text><text class="guide-demo-arrow">→</text><text class="guide-demo-peg">雨伞</text></view>
        </template>
        <template v-else-if="guideStep === 1">
          <text class="guide-title">看个完整示例</text>
          <text class="guide-body">虚构示例号码 13912345678 会拆成：</text>
          <view class="guide-demo-row wrap"><text class="guide-demo-num small">1 · 39 · 12 · 34 · 56 · 78</text></view>
          <text class="guide-body">{{ sampleNarrative }}</text>
        </template>
        <template v-else>
          <text class="guide-title">先让常用桩就位</text>
          <text class="guide-body">可以一键填充 00–99 推荐桩，马上开始认桩；不填充也不影响示例和工作台试用。</text>
        </template>
        <view class="guide-actions">
          <button v-if="guideStep < 2" class="guide-btn primary" @click="guideStep++">下一步</button>
          <button v-else class="guide-btn primary" @click="finishGuide(true)">填充推荐桩并开始</button>
          <button class="guide-btn plain" @click="finishGuide(false)">{{ guideStep < 2 ? '跳过引导' : '先用示例，不填充' }}</button>
        </view>
      </view>
    </view>
  </view>
</template>

<script setup lang="ts">
import { ref, computed, onMounted } from 'vue'
import { onShow } from '@dcloudio/uni-app'
import { useNumberMemory } from '../../../stores/useNumberMemory'
import { fillDefaultPegs, getPegSuggestion } from '@/utils/number-memory-preset'
import { DANGER_CONFIRM_COLOR } from '@/utils/ui-colors'
import { pegChainOf, chainToStory, pegNounOf, resolveMobilePegDescription, NUMBER_MEMORY_EXAMPLES } from './peg-chain'
import StatRow from '../../../components/StatRow.vue'

const store = useNumberMemory()
const GUIDE_FLAG = 'number-memory-guide-done'
const showGuide = ref(false)
const guideStep = ref(0)
const tabs = [
  { value: 'today', label: '今天' },
  { value: 'entries', label: '数字条目' },
  { value: 'pegs', label: '数字桩' },
] as const
const activeTab = ref<'today' | 'entries' | 'pegs'>('today')

const phoneExample = NUMBER_MEMORY_EXAMPLES[1]
const sampleChain = computed(() => pegChainOf(phoneExample.numbers, lookupLabel))
const sampleStory = computed(() => chainToStory(sampleChain.value))
const sampleNarrative = '小树苗顶起三角架，架上的椅儿滚进山寺，砸中蜗牛，惊得青蛙跳走。'

function lookupLabel(num: string): string | undefined {
  return resolveMobilePegDescription(num, key => store.getAssociation(key)?.description, getPegSuggestion)
}
function shortLabel(description: string): string {
  const noun = description ? pegNounOf(description) : ''
  return noun.length > 6 ? `${noun.slice(0, 6)}…` : noun || '未设'
}
function finishGuide(fill: boolean) {
  if (fill) fillDefaults()
  try { uni.setStorageSync(GUIDE_FLAG, '1') } catch {}
  showGuide.value = false
}

const ranges = [
  { value: 'single', label: '0–9' },
  { value: 'double', label: '10–99' },
  { value: 'all', label: '全部' },
] as const
const pegRange = ref<'single' | 'double' | 'all'>('all')
const pegNumbers = computed(() => {
  const list: string[] = []
  const start = pegRange.value === 'double' ? 10 : 0
  const end = pegRange.value === 'single' ? 9 : 99
  for (let i = start; i <= end; i++) list.push(String(i).padStart(2, '0'))
  return list
})
function assoc(num: string) { return store.getAssociation(num) }
function onPegClick(num: string) {
  uni.navigateTo({ url: `/subPackages/pages-memory/number-memory/peg-edit?number=${encodeURIComponent(num)}` })
}

function fillDefaults() {
  const existing: Record<string, { description: string }> = {}
  for (const a of store.associations) existing[a.number] = { description: a.description || '' }
  const batch: Array<{ number: string; description: string; source: 'preset' }> = []
  const filled = fillDefaultPegs(existing, (num, desc) => {
    batch.push({ number: num, description: desc, source: 'preset' })
  })
  if (filled === 0 || batch.length === 0) {
    uni.showToast({ title: '推荐桩已齐全', icon: 'none' })
    return
  }
  const ok = store.setAssociations(batch)
  if (!ok || store.persistError) {
    uni.showToast({ title: '推荐桩保存失败，请检查存储空间后重试', icon: 'none' })
    return
  }
  uni.showToast({ title: `已填充 ${filled} 个推荐桩`, icon: 'none' })
}

function goPractice(mode: 'choice' | 'pegs' | 'story' | 'entries') {
  if ((mode === 'choice' || mode === 'pegs') && store.associationCount === 0) {
    activeTab.value = 'pegs'
    uni.showToast({ title: '先一键填充推荐桩，马上就能练', icon: 'none' })
    return
  }
  if ((mode === 'story' || mode === 'entries') && store.totalEntries === 0) {
    goAddEntry()
    return
  }
  uni.navigateTo({ url: `/subPackages/pages-memory/number-memory/practice?mode=${mode}&range=${pegRange.value}` })
}

function startTodayPractice() {
  if (store.totalEntries === 0) {
    goAddEntry()
    return
  }
  const dueQuery = store.dueEntries.length > 0 ? '&due=1' : ''
  uni.navigateTo({ url: `/subPackages/pages-memory/number-memory/practice?mode=entries${dueQuery}` })
}

function goEntryRecall(entryId: string) {
  uni.navigateTo({ url: `/subPackages/pages-memory/number-memory/practice?mode=entries&entryId=${encodeURIComponent(entryId)}` })
}

const entryKeyword = ref('')
const masteredCount = computed(() => store.entries.filter(item => (item.level || 0) >= 12).length)
const recentEntries = computed(() => store.sortedEntries.slice(0, 3))
const filteredEntries = computed(() => {
  let list = store.sortedEntries
  const kw = entryKeyword.value.trim().toLowerCase()
  if (kw) {
    list = list.filter(e => e.title.toLowerCase().includes(kw) || e.numbers.includes(kw) || (e.description || '').toLowerCase().includes(kw))
  }
  return list
})

function formatNumbers(nums: string): string { return nums.replace(/(\d{4})(?=\d)/g, '$1 ') }
function entryStory(numbers: string): string { return chainToStory(pegChainOf(numbers, lookupLabel)) }
function goAddEntry() { uni.navigateTo({ url: '/subPackages/pages-memory/number-memory/entry-edit' }) }
function loadPhoneExample() { uni.navigateTo({ url: '/subPackages/pages-memory/number-memory/entry-edit?example=phone' }) }
function goEditEntry(id: string) { uni.navigateTo({ url: `/subPackages/pages-memory/number-memory/entry-edit?id=${encodeURIComponent(id)}` }) }

function onEntryMore(entry: any) {
  uni.showActionSheet({
    itemList: ['回忆这个条目', '编辑', '挂载到记忆宫殿', '删除'],
    success: (res: any) => {
      if (res.tapIndex === 0) goEntryRecall(entry._id)
      else if (res.tapIndex === 1) goEditEntry(entry._id)
      else if (res.tapIndex === 2) goPalace(entry._id)
      else if (res.tapIndex === 3) confirmDelete(entry)
    },
  })
}
function goPalace(entryId: string) { uni.navigateTo({ url: `/subPackages/pages-memory/memory-palace/list?entryId=${encodeURIComponent(entryId)}` }) }
function confirmDelete(entry: any) {
  uni.showModal({
    title: '删除条目',
    content: `确定删除「${entry.title}」吗？`,
    confirmText: '删除',
    confirmColor: DANGER_CONFIRM_COLOR,
    success: (res: any) => {
      if (res.confirm) {
        store.deleteEntry(entry._id)
        uni.showToast({ title: '已删除', icon: 'success' })
      }
    },
  })
}

onMounted(() => {
  store.load()
  let guided = ''
  try { guided = uni.getStorageSync(GUIDE_FLAG) || '' } catch {}
  if (!guided && store.associationCount === 0) showGuide.value = true
})
onShow(() => store.load())
</script>

<style scoped>
.page { min-height: 100vh; padding-bottom: 40rpx; }
.tabs { display: flex; background: var(--sr-card); position: sticky; top: 0; z-index: 20; }
.tab { flex: 1; padding: 24rpx 0; text-align: center; font-size: 26rpx; color: var(--sr-text-2); position: relative; }
.tab.active { color: var(--sr-primary); font-weight: 600; }
.tab.active::after { content: ''; position: absolute; bottom: 0; left: 30%; right: 30%; height: 4rpx; background: var(--sr-primary); border-radius: 2rpx; }
.content { padding: 24rpx; }

.today-card, .sample-card, .today-section { background: var(--sr-card); border-radius: 20rpx; padding: 26rpx; margin-bottom: 20rpx; }
.primary-action { height: 86rpx; line-height: 86rpx; border-radius: 43rpx; background: var(--sr-primary); color: var(--sr-on-primary); font-size: 28rpx; margin: 0; }
.primary-action::after, .small-btn::after, .recall-mini-btn::after { border: none; }

.eyebrow { display: block; font-size: 22rpx; color: var(--sr-primary); }
.sample-title-row { display: flex; flex-direction: column; margin-top: 10rpx; }
.sample-title { font-size: 28rpx; font-weight: 600; color: var(--sr-text-strong); }
.sample-digits { margin-top: 12rpx; font-size: 40rpx; font-weight: 700; color: var(--sr-primary); font-family: 'Courier New', monospace; letter-spacing: 3rpx; }
.sample-chain { display: flex; flex-wrap: wrap; gap: 12rpx; margin-top: 22rpx; }
.sample-peg-node { width: 98rpx; padding: 14rpx 4rpx; box-sizing: border-box; border-radius: 12rpx; background: var(--sr-primary-bg); display: flex; flex-direction: column; align-items: center; }
.sample-peg-num { font-size: 30rpx; font-weight: 700; color: var(--sr-primary); font-family: 'Courier New', monospace; }
.sample-peg-name { font-size: 21rpx; color: var(--sr-text-strong); margin-top: 6rpx; }
.sample-story { display: block; margin-top: 20rpx; font-size: 25rpx; color: var(--sr-text-strong); line-height: 1.6; }
.sample-tip { display: block; margin-top: 10rpx; font-size: 23rpx; color: var(--sr-text-2); line-height: 1.65; }
.sample-actions { display: flex; gap: 16rpx; margin-top: 22rpx; }
.small-btn { flex: 1; height: 70rpx; line-height: 70rpx; border-radius: 35rpx; font-size: 25rpx; margin: 0; }
.small-btn.secondary { background: var(--sr-card-2); color: var(--sr-text-strong); }
.small-btn.primary-plain { background: var(--sr-primary-bg); color: var(--sr-primary); }

.section-head { display: flex; justify-content: space-between; align-items: center; margin-bottom: 18rpx; }
.section-title { font-size: 28rpx; font-weight: 600; color: var(--sr-text-strong); }
.section-note, .link-text { font-size: 23rpx; color: var(--sr-text-3); }
.link-text { color: var(--sr-primary); }
.today-steps { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 14rpx; }
.today-step { padding: 20rpx; border-radius: 14rpx; background: var(--sr-card-2); display: flex; flex-direction: column; }
.today-step.featured { background: var(--sr-primary-bg); }
.step-num { font-size: 20rpx; color: var(--sr-primary); }
.step-title { font-size: 27rpx; font-weight: 600; color: var(--sr-text-strong); margin-top: 6rpx; }
.step-desc { font-size: 22rpx; color: var(--sr-text-2); margin-top: 6rpx; }
.recent-list { display: flex; flex-direction: column; gap: 12rpx; }
.recent-card { display: flex; align-items: center; justify-content: space-between; gap: 16rpx; padding: 18rpx; border-radius: 14rpx; background: var(--sr-card-2); }
.recent-main { display: flex; flex-direction: column; flex: 1; min-width: 0; }
.recent-numbers { font-size: 30rpx; color: var(--sr-primary); font-family: 'Courier New', monospace; margin-top: 6rpx; word-break: break-all; }
.empty-inline { padding: 28rpx 16rpx; text-align: center; font-size: 23rpx; color: var(--sr-text-2); background: var(--sr-card-2); border-radius: 14rpx; line-height: 1.6; }
.recall-mini-btn { margin: 0; padding: 0 22rpx; height: 60rpx; line-height: 60rpx; border-radius: 30rpx; background: var(--sr-primary-bg); color: var(--sr-primary); font-size: 23rpx; flex-shrink: 0; }

.guide-bar { background: var(--sr-primary-bg); border-radius: 12rpx; padding: 18rpx; font-size: 23rpx; color: var(--sr-text-2); line-height: 1.55; margin-bottom: 16rpx; }
.peg-toolbar { display: flex; justify-content: space-between; align-items: center; margin-bottom: 16rpx; }
.peg-stat { font-size: 25rpx; color: var(--sr-text-2); }
.fill-default-btn { margin: 0; padding: 0 22rpx; height: 62rpx; line-height: 62rpx; background: var(--sr-primary); color: var(--sr-on-primary); font-size: 23rpx; border-radius: 31rpx; }
.range-toggle { display: flex; background: var(--sr-card); border-radius: 24rpx; padding: 6rpx; margin-bottom: 18rpx; }
.range-chip { flex: 1; text-align: center; padding: 12rpx 0; font-size: 24rpx; color: var(--sr-text-2); border-radius: 20rpx; }
.range-chip.active { background: var(--sr-primary); color: var(--sr-on-primary); }
.practice-btn { width: 100%; height: 84rpx; line-height: 84rpx; background: var(--sr-primary); color: var(--sr-on-primary); font-size: 26rpx; border-radius: 42rpx; border: none; margin: 0 0 20rpx; }
.peg-grid { display: grid; grid-template-columns: repeat(5, 1fr); gap: 12rpx; }
.peg-cell { background: var(--sr-card); border-radius: 12rpx; height: 128rpx; padding: 10rpx 6rpx; box-sizing: border-box; display: flex; flex-direction: column; align-items: center; justify-content: center; border: 2rpx solid transparent; }
.peg-cell.filled { background: var(--sr-primary-bg); border-color: var(--sr-primary); }
.peg-number { font-size: 30rpx; font-weight: 700; color: var(--sr-primary); }
.peg-number.small { font-size: 22rpx; margin-top: 6rpx; }
.peg-thumb { width: 100%; height: 80rpx; border-radius: 8rpx; background: var(--sr-card-2); }
.peg-desc { font-size: 20rpx; color: var(--sr-text-2); margin-top: 6rpx; text-align: center; }
.peg-footer-tip { font-size: 22rpx; color: var(--sr-text-3); text-align: center; margin-top: 24rpx; line-height: 1.6; }

.entry-toolbar { display: flex; gap: 12rpx; margin-bottom: 20rpx; }
.entry-search { flex: 1; background: var(--sr-card); border-radius: 12rpx; padding: 0 24rpx; height: 76rpx; line-height: 76rpx; font-size: 26rpx; color: var(--sr-text); }
.entry-add-btn { height: 76rpx; line-height: 76rpx; padding: 0 28rpx; background: var(--sr-primary); color: var(--sr-on-primary); font-size: 26rpx; border-radius: 38rpx; border: none; margin: 0; }
.entry-empty { text-align: center; padding: 80rpx 30rpx; }
.empty-title { font-size: 28rpx; color: var(--sr-text-strong); display: block; }
.empty-tip { font-size: 23rpx; color: var(--sr-text-3); display: block; margin-top: 12rpx; line-height: 1.6; }
.entry-card { background: var(--sr-card); border-radius: 16rpx; padding: 24rpx; margin-bottom: 16rpx; }
.entry-card-header { display: flex; justify-content: space-between; align-items: center; margin-bottom: 12rpx; }
.entry-title { font-size: 28rpx; font-weight: 600; color: var(--sr-text-strong); flex: 1; margin-right: 16rpx; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.more-btn { width: 60rpx; height: 60rpx; display: flex; align-items: center; justify-content: center; margin-right: -16rpx; }
.more-icon { font-size: 36rpx; color: var(--sr-text-3); }
.entry-numbers { font-size: 36rpx; font-weight: 500; color: var(--sr-primary); font-family: 'Courier New', monospace; letter-spacing: 3rpx; display: block; margin-bottom: 12rpx; word-break: break-all; }
.entry-chain { display: block; font-size: 23rpx; color: var(--sr-text-2); line-height: 1.55; margin-bottom: 16rpx; }
.entry-card-bottom { display: flex; justify-content: space-between; align-items: center; gap: 12rpx; }
.entry-meta { display: flex; flex-wrap: wrap; gap: 8rpx; flex: 1; }
.entry-tag { font-size: 20rpx; background: var(--sr-card-2); color: var(--sr-text-2); border-radius: 4rpx; padding: 4rpx 12rpx; }
.due-tag { font-size: 20rpx; color: var(--sr-primary); background: var(--sr-primary-bg); border-radius: 4rpx; padding: 4rpx 12rpx; }

.guide-overlay { position: fixed; inset: 0; background: rgba(0, 0, 0, 0.55); display: flex; align-items: center; justify-content: center; z-index: 200; padding: 36rpx; box-sizing: border-box; }
.guide-card { width: 100%; background: var(--sr-card); border-radius: 24rpx; padding: 36rpx 32rpx; box-sizing: border-box; }
.guide-step-dot { font-size: 20rpx; color: var(--sr-text-3); display: block; margin-bottom: 14rpx; }
.guide-title { font-size: 34rpx; font-weight: bold; color: var(--sr-text-strong); display: block; margin-bottom: 16rpx; }
.guide-body { font-size: 26rpx; color: var(--sr-text-2); line-height: 1.7; display: block; margin-bottom: 14rpx; }
.guide-demo-row { display: flex; align-items: center; justify-content: center; gap: 16rpx; background: var(--sr-primary-bg); border-radius: 14rpx; padding: 20rpx; margin-bottom: 16rpx; }
.guide-demo-row.wrap { flex-wrap: wrap; }
.guide-demo-num { font-size: 42rpx; font-weight: bold; color: var(--sr-primary); font-family: 'Courier New', monospace; }
.guide-demo-num.small { font-size: 30rpx; }
.guide-demo-arrow { font-size: 30rpx; color: var(--sr-text-3); }
.guide-demo-peg { font-size: 32rpx; font-weight: bold; color: var(--sr-text-strong); }
.guide-actions { margin-top: 24rpx; }
.guide-btn { width: 100%; height: 84rpx; line-height: 84rpx; border-radius: 42rpx; font-size: 28rpx; border: none; margin: 0 0 16rpx; }
.guide-btn.primary { background: var(--sr-primary); color: var(--sr-on-primary); }
.guide-btn.plain { background: transparent; color: var(--sr-text-3); font-size: 24rpx; }


.page { background: var(--sr-bg); padding: 20rpx 28rpx calc(40rpx + env(safe-area-inset-bottom)); }
.tabs { background: var(--sr-card); border: 1rpx solid var(--sr-border); border-radius: 20rpx; padding: 8rpx; margin: 0 0 22rpx; }
.tab { border-radius: 14rpx; color: var(--sr-text-2); font-size: 26rpx; }
.tab.active { background: var(--sr-primary-bg); color: var(--sr-primary); box-shadow: none; }
.today-card, .sample-card, .today-section { background: var(--sr-card); border: 1rpx solid var(--sr-border); border-radius: 24rpx; padding: 28rpx; margin-bottom: 22rpx; box-shadow: var(--sr-shadow); }
.primary-action { background: var(--sr-primary); color: var(--sr-on-primary); border-radius: 20rpx; min-height: 90rpx; }
.eyebrow { color: var(--sr-primary); font-size: 23rpx; }
.section-title { font-size: 29rpx; }
.today-step, .recent-card { border-radius: 18rpx; background: var(--sr-bg); border: 1rpx solid var(--sr-border); }
.recent-card { background: var(--sr-card); }

</style>