<template>
  <view class="words-hub-container sr-page" :class="themeClass">
    <AppBackground />
    <text class="hub-intro">单词相关的全部功能</text>
    <view v-for="section in sections" :key="section.title" class="hub-section">
      <text class="hub-section-title">{{ section.title }}</text>
      <view class="sr-surface hub-list">
        <view
          v-for="item in section.items"
          :key="item.id"
          class="hub-row"
          hover-class="sr-row-hover"
          :hover-stay-time="120"
          :data-id="item.id"
          @click="openFeature(item.path)"
        >
          <view class="hub-icon-wrap"><text class="hub-icon-char">{{ iconCharOf(item.id) }}</text></view>
          <view class="hub-copy">
            <text class="hub-text">{{ item.text }}</text>
            <text class="hub-desc">{{ subtitleOf(item) }}</text>
          </view>
          <text class="hub-arrow">›</text>
        </view>
      </view>
    </view>
  </view>
</template>

<script setup lang="ts">
import { ref, computed, onMounted } from 'vue'
import { storeToRefs } from 'pinia'
import { onShow } from '@dcloudio/uni-app'
import { useTheme } from '@/stores/useTheme'
import { useMobileWords } from '@/stores/useMobileWords'
import { useWordBook } from '@/stores/useWordBook'
import { FEATURE_REGISTRY, isFeatureVisible, type FeatureItem } from '../../utils/feature-registry'
import { isModuleEnabled } from '../../utils/module-visibility'
import { openPage } from '../../utils/navigation'

const { themeClass } = storeToRefs(useTheme())
const wordsStore = useMobileWords()
const wordBookStore = useWordBook()
const tick = ref(0)

const HUB_SECTIONS: Array<{ title: string; ids: string[] }> = [
  { title: '学单词', ids: ['words', 'wordbank', 'wordbook'] },
  { title: '练单词', ids: ['dictation', 'focus', 'wrong-words'] },
]
const ICON_CHARS: Record<string, string> = {
  words: '单', wordbank: '库', wordbook: '集', dictation: '拼', focus: '专', 'wrong-words': '错',
}

onMounted(() => {
  void wordsStore.loadWords()
  if (isModuleEnabled('wordbook')) wordBookStore.load()
})

onShow(() => {
  tick.value++
  if (isModuleEnabled('wordbook')) wordBookStore.load(true)
})

const sections = computed(() => {
  void tick.value
  return HUB_SECTIONS.map((section) => ({
    title: section.title,
    items: section.ids
      .map((id) => FEATURE_REGISTRY.find((item) => item.id === id))
      .filter((item): item is FeatureItem => !!item && isFeatureVisible(item)),
  })).filter((section) => section.items.length > 0)
})

function iconCharOf(id: string): string {
  return ICON_CHARS[id] || '·'
}

const wrongWordCount = computed(() => {
  // 错题口径与错题本页/成就统计一致：低等级（<=2）且复习过
  void tick.value
  return wordsStore.allWords.filter((w) => (w.level || 1) <= 2 && (w.reviewCount || 0) > 0).length
})

function subtitleOf(item: FeatureItem): string {
  void tick.value
  switch (item.id) {
    case 'words': {
      const due = wordsStore.reviewWords.length
      return due > 0 ? `${wordsStore.wordCount} 词 · ${due} 待复习` : `${wordsStore.wordCount} 词`
    }
    case 'wordbank': {
      const name = wordsStore.getBankById(wordsStore.currentBankId)?.name || '默认词库'
      return `当前词库：${name}`
    }
    case 'wordbook': {
      const pages = wordBookStore.pages.length
      if (pages === 0) return item.desc
      const due = wordBookStore.dueCount
      return due > 0 ? `${pages} 个学习页 · ${due} 页待复习` : `${pages} 个学习页`
    }
    case 'wrong-words':
      return wrongWordCount.value > 0 ? `${wrongWordCount.value} 个错词待巩固` : item.desc
    default:
      return item.desc
  }
}

function openFeature(path: string) {
  void openPage(path)
}
</script>

<style scoped>
.words-hub-container { padding-top: 20rpx; }
.hub-intro { display: block; margin: 8rpx 6rpx 20rpx; font-size: 24rpx; color: var(--sr-text-2); }
.hub-section { margin-bottom: 28rpx; }
.hub-section-title { display: block; margin: 0 6rpx 14rpx; font-size: 26rpx; color: var(--sr-text-2); }
.hub-list { padding: 0 26rpx; }
.hub-row { min-height: 108rpx; display: flex; align-items: center; padding: 20rpx 0; border-bottom: 1rpx solid var(--sr-border); }
.hub-row:last-child { border-bottom: 0; }
.hub-icon-wrap { width: 64rpx; height: 64rpx; flex-shrink: 0; border-radius: 16rpx; background: var(--sr-primary-bg); display: flex; align-items: center; justify-content: center; margin-right: 22rpx; }
.hub-icon-char { font-size: 28rpx; font-weight: 600; color: var(--sr-primary); }
.hub-copy { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 8rpx; }
.hub-text { font-size: 29rpx; font-weight: 500; color: var(--sr-text); line-height: 1.3; }
.hub-desc { font-size: 24rpx; color: var(--sr-text-2); line-height: 1.4; }
.hub-arrow { margin-left: 18rpx; color: var(--sr-text-2); font-size: 34rpx; font-weight: 300; }
</style>
