<template>
  <view class="packs-container" :class="themeClass">
    <AppBackground />
    <view class="packs-header">
      <text class="back" @click="goBack">‹ 返回词集</text>
      <text class="packs-title">学习页库</text>
      <text class="packs-subtitle">现成编排好的章节与学习页，导入即可开始学习</text>
    </view>

    <view v-if="!packs.length" class="empty-state">
      <text class="empty-title">暂无内容包</text>
    </view>

    <template v-else>
      <scroll-view scroll-x class="pack-strip" :show-scrollbar="false">
        <view class="pack-strip-inner">
          <view v-for="(item, index) in packs" :key="item.id" class="pack-card"
                :class="{ active: selectedPackIndex === index }" @click="choosePack(index)">
            <text class="pack-name">{{ item.name }}</text>
            <text class="pack-desc">{{ item.description }}</text>
          </view>
        </view>
      </scroll-view>

      <view v-if="currentPack" class="selection-head">
        <text class="selection-title">{{ currentPack.book.name }}</text>
        <text class="selection-count">已选 {{ selectedPageKeys.length }} 页 · {{ selectedWordCount }} 词</text>
      </view>

      <view v-if="currentPack" class="content-tree">
        <view v-for="(chapter, chapterIndex) in currentPack.book.chapters" :key="chapterIndex" class="chapter-block">
          <view class="chapter-row" role="checkbox" :aria-checked="chapterChecked(chapterIndex)" @click="toggleChapter(chapterIndex)">
            <view class="check-box" :class="{ checked: chapterChecked(chapterIndex), partial: chapterIndeterminate(chapterIndex) }">
              <text v-if="chapterChecked(chapterIndex)">✓</text>
              <text v-else-if="chapterIndeterminate(chapterIndex)">−</text>
            </view>
            <text class="chapter-name">{{ chapter.name }}</text>
            <text class="chapter-count">{{ chapter.pages.length }} 页</text>
          </view>
          <view v-for="(page, pageIndex) in chapter.pages" :key="pageKey(chapterIndex, pageIndex)" class="page-row"
                role="checkbox" :aria-checked="isSelected(chapterIndex, pageIndex)" @click="togglePage(chapterIndex, pageIndex)">
            <view class="check-box" :class="{ checked: isSelected(chapterIndex, pageIndex) }">
              <text v-if="isSelected(chapterIndex, pageIndex)">✓</text>
            </view>
            <text class="page-name">{{ page.name }}</text>
            <text class="page-count">{{ page.words.length }} 词</text>
          </view>
        </view>
      </view>

      <view class="form-card">
        <text class="form-label">导入位置</text>
        <view class="target-modes">
          <text class="mode-chip" :class="{ on: targetType === 'new' }" @click="setTargetType('new')">新建词集</text>
          <text class="mode-chip" :class="{ on: targetType === 'book', disabled: !myBooks.length }" @click="setTargetType('book')">已有词集</text>
          <text class="mode-chip" :class="{ on: targetType === 'chapter', disabled: !myBooks.length }" @click="setTargetType('chapter')">已有章节</text>
        </view>
        <text class="target-tip">{{ targetType === 'new' ? '保留原章节结构' : targetType === 'book' ? '章节追加到所选词集' : '勾选页面直接追加到所选章节' }}</text>

        <template v-if="targetType === 'new'">
          <text class="form-label">新词集名称</text>
          <input v-model="newName" class="form-input" maxlength="80" placeholder="输入词集名称"/>
        </template>

        <template v-else>
          <text class="form-label">目标词集</text>
          <picker :range="myBooks" range-key="name" :value="bookIndex" @change="onBookChange">
            <view class="form-input picker-value">{{ selectedBook?.name || '选择我的词集' }}</view>
          </picker>
        </template>

        <template v-if="targetType === 'chapter'">
          <text class="form-label">目标章节</text>
          <picker :range="targetChapters" range-key="name" :value="chapterIndex" :disabled="!targetChapters.length" @change="onChapterChange">
            <view class="form-input picker-value">{{ selectedChapter?.name || '选择章节' }}</view>
          </picker>
          <text v-if="selectedBook && !targetChapters.length" class="target-tip">这本词集还没有章节，可改选“已有词集”保留内容包章节。</text>
        </template>

        <button class="primary-btn import-button" :disabled="!canImport" @click="importPack">
          {{ importing ? '正在导入…' : '导入并开始学习' }}
        </button>
      </view>
    </template>
  </view>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import { onLoad, onShow } from '@dcloudio/uni-app'
import { useWordBook } from '@/stores/useWordBook'
import type { WordBookContentPackTarget } from '@/stores/useWordBook'
import { WORDBOOK_CONTENT_PACKS } from './content-packs'

const store = useWordBook()
const packs = WORDBOOK_CONTENT_PACKS
const selectedPackIndex = ref(0)
const selectedPageKeys = ref<string[]>([])
const targetType = ref<'new' | 'book' | 'chapter'>('new')
const newName = ref('')
const bookIndex = ref(0)
const chapterIndex = ref(0)
const importing = ref(false)

const currentPack = computed(() => packs[selectedPackIndex.value])
const myBooks = computed(() => store.sortedBooks.filter(book => !book.isSample))
const selectedBook = computed(() => myBooks.value[bookIndex.value] || myBooks.value[0])
const targetChapters = computed(() => selectedBook.value ? store.chaptersOf(selectedBook.value._id) : [])
const selectedChapter = computed(() => targetChapters.value[chapterIndex.value] || targetChapters.value[0])
const selectedWordCount = computed(() => {
  const book = currentPack.value?.book
  if (!book) return 0
  const selected = new Set(selectedPageKeys.value)
  return book.chapters.reduce((total, chapter, chapterIndex) => total + chapter.pages.reduce((count, page, pageIndex) => {
    return count + (selected.has(pageKey(chapterIndex, pageIndex)) ? page.words.length : 0)
  }, 0), 0)
})
const canImport = computed(() => {
  if (!currentPack.value || !selectedPageKeys.value.length || importing.value) return false
  if (targetType.value === 'new') return !!newName.value.trim()
  if (!selectedBook.value) return false
  return targetType.value === 'book' || !!selectedChapter.value
})

onLoad((options: any) => {
  store.load()
  const requestedBookId = String(options?.bookId || '')
  const requestedChapterId = String(options?.chapterId || '')
  const position = myBooks.value.findIndex(book => book._id === requestedBookId)
  if (position >= 0) {
    bookIndex.value = position
    if (requestedChapterId && store.getChapter(requestedChapterId)?.bookId === requestedBookId) {
      targetType.value = 'chapter'
      chapterIndex.value = Math.max(0, targetChapters.value.findIndex(chapter => chapter._id === requestedChapterId))
    } else {
      targetType.value = 'book'
    }
  }
  resetSelection()
})
onShow(() => store.load())

function pageKey(chapterIndex: number, pageIndex: number): string {
  return `${chapterIndex}:${pageIndex}`
}

function resetSelection() {
  const book = currentPack.value?.book
  selectedPageKeys.value = book?.chapters.flatMap((chapter, chapterIndex) =>
    chapter.pages.map((_, pageIndex) => pageKey(chapterIndex, pageIndex))) || []
  newName.value = book?.name || ''
}

function choosePack(index: number) {
  selectedPackIndex.value = index
  resetSelection()
}

function isSelected(chapterIndex: number, pageIndex: number): boolean {
  return selectedPageKeys.value.includes(pageKey(chapterIndex, pageIndex))
}

function chapterPageKeys(chapterIndex: number): string[] {
  return currentPack.value?.book.chapters[chapterIndex]?.pages.map((_, pageIndex) => pageKey(chapterIndex, pageIndex)) || []
}

function chapterChecked(chapterIndex: number): boolean {
  const keys = chapterPageKeys(chapterIndex)
  return !!keys.length && keys.every(key => selectedPageKeys.value.includes(key))
}

function chapterIndeterminate(chapterIndex: number): boolean {
  const keys = chapterPageKeys(chapterIndex)
  const count = keys.filter(key => selectedPageKeys.value.includes(key)).length
  return count > 0 && count < keys.length
}

function toggleChapter(chapterIndex: number) {
  const keys = new Set(chapterPageKeys(chapterIndex))
  selectedPageKeys.value = chapterChecked(chapterIndex)
    ? selectedPageKeys.value.filter(key => !keys.has(key))
    : [...new Set([...selectedPageKeys.value, ...keys])]
}

function togglePage(chapterIndex: number, pageIndex: number) {
  const key = pageKey(chapterIndex, pageIndex)
  selectedPageKeys.value = selectedPageKeys.value.includes(key)
    ? selectedPageKeys.value.filter(item => item !== key)
    : [...selectedPageKeys.value, key]
}

function setTargetType(type: 'new' | 'book' | 'chapter') {
  if (type !== 'new' && !myBooks.value.length) {
    uni.showToast({ title: '请先新建一本词集', icon: 'none' })
    return
  }
  targetType.value = type
  chapterIndex.value = 0
}

function onBookChange(event: any) {
  bookIndex.value = Number(event.detail.value) || 0
  chapterIndex.value = 0
}

function onChapterChange(event: any) {
  chapterIndex.value = Number(event.detail.value) || 0
}

function importPack() {
  if (!canImport.value || !currentPack.value) return
  const target: WordBookContentPackTarget = targetType.value === 'new'
    ? { type: 'new', name: newName.value.trim() }
    : targetType.value === 'book'
      ? { type: 'book', bookId: selectedBook.value!._id }
      : { type: 'chapter', bookId: selectedBook.value!._id, chapterId: selectedChapter.value!._id }
  importing.value = true
  try {
    const result = store.importContentPack(currentPack.value.book, target, selectedPageKeys.value)
    if (!result.ok || !result.item) {
      uni.showToast({ title: result.message || '导入内容包失败', icon: 'none' })
      return
    }
    uni.showToast({ title: `已导入 ${result.item.pageCount} 页`, icon: 'success' })
    uni.redirectTo({ url: `/subPackages/pages-memory/word-book/page?pageId=${result.item.pageId}` })
  } finally {
    importing.value = false
  }
}

function goBack() {
  uni.navigateBack({ delta: 1 })
}
</script>

<style lang="scss" scoped>
.packs-container {
  min-height: 100vh;
  padding: 24rpx;
  box-sizing: border-box;
}

.packs-header {
  margin-bottom: 24rpx;
}

.back,
.packs-title,
.packs-subtitle {
  display: block;
}

.back {
  margin-bottom: 12rpx;
  color: var(--sr-primary);
  font-size: 24rpx;
}

.packs-title {
  color: var(--sr-text);
  font-size: 38rpx;
  font-weight: 600;
}

.packs-subtitle {
  margin-top: 8rpx;
  color: var(--sr-text-secondary);
  font-size: 25rpx;
}

.pack-strip {
  width: 100%;
  white-space: nowrap;
}

.pack-strip-inner {
  display: inline-flex;
  gap: 16rpx;
  padding-bottom: 4rpx;
}

.pack-card {
  display: inline-flex;
  flex-direction: column;
  width: 400rpx;
  padding: 22rpx;
  box-sizing: border-box;
  white-space: normal;
  vertical-align: top;
  background: var(--sr-card-glass);
  border: 2rpx solid var(--sr-border);
  border-radius: 18rpx;

  &.active {
    border-color: var(--sr-primary);
  }
}

.pack-name {
  color: var(--sr-text);
  font-size: 29rpx;
  font-weight: 600;
}

.pack-desc {
  margin-top: 10rpx;
  color: var(--sr-text-secondary);
  font-size: 23rpx;
  line-height: 1.5;
}

.selection-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16rpx;
  margin: 26rpx 0 14rpx;
}

.selection-title {
  color: var(--sr-text);
  font-size: 28rpx;
  font-weight: 600;
}

.selection-count,
.chapter-count,
.page-count {
  color: var(--sr-text-secondary);
  font-size: 22rpx;
}

.chapter-block {
  padding: 10rpx 20rpx;
  margin-bottom: 18rpx;
  background: var(--sr-card-glass);
  border: 1rpx solid var(--sr-border);
  border-radius: 18rpx;
}

.chapter-row,
.page-row {
  display: flex;
  align-items: center;
  min-height: 76rpx;
  gap: 14rpx;
}

.chapter-row {
  border-bottom: 1rpx solid var(--sr-border);
}

.page-row {
  padding-left: 22rpx;
}

.check-box {
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  width: 34rpx;
  height: 34rpx;
  box-sizing: border-box;
  border: 2rpx solid var(--sr-border);
  border-radius: 8rpx;
  color: var(--sr-card);
  font-size: 23rpx;

  &.checked,
  &.partial {
    background: var(--sr-primary);
    border-color: var(--sr-primary);
  }
}

.chapter-name,
.page-name {
  flex: 1;
  min-width: 0;
  color: var(--sr-text);
}

.chapter-name {
  font-weight: 600;
}

.page-name {
  font-size: 25rpx;
}

.form-card {
  padding: 24rpx;
  margin: 26rpx 0;
  background: var(--sr-card-glass);
  border: 1rpx solid var(--sr-border);
  border-radius: 18rpx;
}

.form-label {
  display: block;
  margin: 18rpx 0 10rpx;
  color: var(--sr-text);
  font-size: 25rpx;
  font-weight: 500;

  &:first-child {
    margin-top: 0;
  }
}

.target-modes {
  display: flex;
  flex-wrap: wrap;
  gap: 12rpx;
}

.mode-chip {
  min-height: 56rpx;
  padding: 12rpx 20rpx;
  box-sizing: border-box;
  border: 1rpx solid var(--sr-border);
  border-radius: 14rpx;
  color: var(--sr-text-secondary);
  font-size: 24rpx;

  &.on {
    color: var(--sr-primary);
    border-color: var(--sr-primary);
  }

  &.disabled {
    opacity: 0.5;
  }
}

.target-tip {
  display: block;
  margin-top: 10rpx;
  color: var(--sr-text-secondary);
  font-size: 22rpx;
  line-height: 1.5;
}

.form-input {
  min-height: 76rpx;
  padding: 18rpx 20rpx;
  box-sizing: border-box;
  background: var(--sr-bg);
  border: 1rpx solid var(--sr-border);
  border-radius: 14rpx;
  color: var(--sr-text);
  font-size: 26rpx;
}

.picker-value {
  display: flex;
  align-items: center;
}

.import-button {
  width: 100%;
  margin-top: 28rpx;
}

.empty-state {
  padding: 80rpx 0;
  text-align: center;
  color: var(--sr-text-secondary);
}
</style>
