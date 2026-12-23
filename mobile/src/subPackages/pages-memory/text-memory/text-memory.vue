<template>
  <view class="text-memory-page" :class="themeClass">
    <AppBackground variant="landscape" />
    <!-- 头部 -->

    <!-- 工具栏 -->
    <view class="toolbar">
      <view class="search-box">
        <input
          class="search-input"
          v-model="searchKeyword"
          placeholder="搜索标题、作者或正文"
          confirm-type="search"
        />
      </view>
      <view class="action-btns">
        <button class="btn-add" @click="goAdd">
          <text>＋ 添加</text>
        </button>
        <button class="btn-import" @click="goImport">
          <text>↓ 导入</text>
        </button>
        <button class="btn-import" :class="{ active: batchMode }" @click="toggleBatchMode">
          <text>批量</text>
        </button>
      </view>
    </view>

    <!-- 标签筛选 -->
    <scroll-view scroll-x class="tag-bar" v-if="store.allTags.length > 0" :show-scrollbar="false">
      <view
        class="tag-chip"
        :class="{ active: !selectedTag }"
        @click="selectedTag = ''"
      >
        全部
      </view>
      <view
        v-for="tag in store.allTags"
        :key="tag"
        class="tag-chip"
        :class="{ active: selectedTag === tag }"
        @click="selectedTag = tag"
      >
        {{ tag }}
      </view>
    </scroll-view>

    <!-- 统计 -->
    <view class="stats-bar">
      <text class="stat-text">共 {{ filtered.length }} 篇</text>
      <text class="stat-divider" v-if="store.allTags.length > 0">·</text>
      <text class="stat-text" v-if="store.allTags.length > 0">{{ store.allTags.length }} 个标签</text>
    </view>

    <!-- 列表 -->
    <view class="article-list" v-if="filtered.length > 0">
      <view
        v-for="article in filtered"
        :key="article._id"
        class="article-card"
        :class="{ 'batch-selected': batchMode && selectedIds.has(article._id) }"
        @click="batchMode ? toggleSelectArticle(article._id) : onCardClick(article)"
      >
        <view v-if="batchMode" class="batch-check" :class="{ checked: selectedIds.has(article._id) }">
          <text v-if="selectedIds.has(article._id)" class="batch-check-mark">✓</text>
        </view>
        <view class="article-header">
          <text class="article-title">{{ article.title }}</text>
          <text v-if="store.isArticleDue(article)" class="due-badge">待复习</text>
          <view
            v-if="!batchMode"
            class="more-btn"
            @click.stop="onMoreClick(article)"
          >
            <text class="more-icon">⋯</text>
          </view>
        </view>

        <view class="article-meta">
          <text v-if="article.category === 'idiom'" class="meta-tag idiom">成语</text>
          <text v-else-if="article.dynasty" class="meta-tag dynasty">{{ article.dynasty }}</text>
          <text v-else-if="article.category === 'poetry'" class="meta-tag poetry">诗词</text>
          <text v-if="article.author" class="meta-text">{{ article.author }}</text>
          <text v-if="article.location" class="meta-text">📍 {{ article.location }}</text>
        </view>

        <text class="article-preview">
          {{ getPreview(article.content) }}
        </text>

        <view class="article-tags" v-if="article.tags.length > 0">
          <text v-for="tag in article.tags.slice(0, 4)" :key="tag" class="article-tag">
            {{ tag }}
          </text>
          <text v-if="article.tags.length > 4" class="article-tag">+{{ article.tags.length - 4 }}</text>
        </view>
      </view>
    </view>

    <!-- 空状态 -->
    <view v-else class="empty-state">
      <text class="empty-icon">📖</text>
      <text class="empty-title">{{ searchKeyword || selectedTag ? '没有匹配的文章' : '还没有文章' }}</text>
      <text class="empty-tip">点击上方「添加」或「导入」开始</text>
    </view>

    <!-- 批量操作栏 -->
    <view v-if="batchMode" class="batch-bar">
      <text class="batch-count">已选 {{ selectedIds.size }}</text>
      <view class="batch-actions">
        <text class="batch-action" @click="toggleSelectAllArticles">{{ allFilteredSelected ? '取消全选' : '全选' }}</text>
        <text class="batch-action" @click="selectedIds = new Set()">清空</text>
        <text class="batch-action danger" :class="{ disabled: !selectedIds.size }" @click="batchDeleteArticles">删除</text>
        <text class="batch-action" @click="toggleBatchMode">退出</text>
      </view>
    </view>

    <!-- 详情弹窗 -->
    <view v-if="detailArticle" class="detail-mask" @click="detailArticle = null">
      <view class="detail-card" @click.stop>
        <image class="detail-ink" :src="detailInkSrc" mode="aspectFill" />
        <text class="detail-close" @click="detailArticle = null">✕</text>
        <text class="detail-title">{{ detailArticle.title }}</text>
        <view class="detail-meta">
          <text v-if="detailArticle.category === 'idiom'" class="meta-tag idiom">成语</text>
          <text v-else-if="detailArticle.dynasty" class="meta-tag dynasty">{{ detailArticle.dynasty }}</text>
          <text v-if="detailArticle.author" class="meta-text">{{ detailArticle.author }}</text>
          <text v-if="detailArticle.location" class="meta-text">📍 {{ detailArticle.location }}</text>
        </view>
        <scroll-view scroll-y class="detail-content-wrap" :show-scrollbar="false">
          <text class="detail-content" selectable>{{ detailArticle.content }}</text>
        </scroll-view>
        <text v-if="detailArticle.source" class="detail-source">出处：{{ detailArticle.source }}</text>
        <text class="mode-label">选择练习方式</text>
        <view class="mode-grid">
          <view class="mode-card" @click="openDetailPractice('recall')">
            <text class="mode-name">遮挡背诵</text>
            <text class="mode-desc">首字提示 · 拼音</text>
          </view>
          <view class="mode-card" @click="openDetailPractice('fill-blanks')">
            <text class="mode-name">随机填空</text>
            <text class="mode-desc">挖空比例可调</text>
          </view>
          <view class="mode-card" @click="openDetailPractice('poetry-challenge')">
            <text class="mode-name">诗词闯关</text>
            <text class="mode-desc">选诗句 · 点字成句</text>
          </view>
          <view class="mode-card" @click="openDetailPractice('write-dictation')">
            <text class="mode-name">默写对比</text>
            <text class="mode-desc">打字默写判分</text>
          </view>
        </view>
        <view class="detail-actions">
          <button class="detail-btn secondary" @click="onPalaceFromDetail">记忆宫殿</button>
          <button class="detail-btn secondary" @click="onEditFromDetail">编辑</button>
        </view>
      </view>
    </view>
  </view>
</template>

<script setup lang="ts">
import { ref, computed, onMounted, onActivated } from 'vue'
import { onShow } from '@dcloudio/uni-app'
import { useTextMemory } from '@/stores/useTextMemory'
import { useTheme } from '@/stores/useTheme'
import type { MobileTextArticle } from '@/stores/useUtils/types'
import { DANGER_CONFIRM_COLOR } from '@/utils/ui-colors'

const theme = useTheme()
/** 详情弹窗内的淡墨背景图（跟随明暗主题） */
const detailInkSrc = computed(() =>
  theme.isDark
    ? '/subPackages/pages-memory/static/text-memory/ink-bg-dark.png'
    : '/subPackages/pages-memory/static/text-memory/ink-bg-light.png',
)

const store = useTextMemory()

const searchKeyword = ref('')
const selectedTag = ref('')
const detailArticle = ref<MobileTextArticle | null>(null)

const filtered = computed(() => {
  let list = store.sortedArticles
  if (searchKeyword.value.trim()) {
    const kw = searchKeyword.value.trim().toLowerCase()
    list = list.filter(a =>
      a.title.toLowerCase().includes(kw) ||
      (a.author || '').toLowerCase().includes(kw) ||
      a.content.toLowerCase().includes(kw)
    )
  }
  if (selectedTag.value) {
    list = list.filter(a => a.tags.includes(selectedTag.value))
  }
  return list
})

onMounted(() => {
  store.load()
})

// 从编辑/导入页返回时刷新
onShow(() => {
  store.load()
})

function getPreview(content: string): string {
  const cleaned = content.replace(/\n/g, ' ').trim()
  return cleaned.length > 60 ? cleaned.slice(0, 60) + '…' : cleaned
}

function onCardClick(article: MobileTextArticle) {
  detailArticle.value = article
}

// ========== 批量选择 / 删除 ==========
const batchMode = ref(false)
const selectedIds = ref<Set<string>>(new Set())

const allFilteredSelected = computed(() =>
  filtered.value.length > 0 && filtered.value.every(a => selectedIds.value.has(a._id))
)

function toggleBatchMode() {
  batchMode.value = !batchMode.value
  if (!batchMode.value) selectedIds.value = new Set()
}

function toggleSelectArticle(id: string) {
  const next = new Set(selectedIds.value)
  if (next.has(id)) next.delete(id)
  else next.add(id)
  selectedIds.value = next
}

function toggleSelectAllArticles() {
  selectedIds.value = allFilteredSelected.value
    ? new Set()
    : new Set(filtered.value.map(a => a._id))
}

/** 批量删除：二次确认后逐篇删除（与单篇删除同一存储链路，含墓碑） */
function batchDeleteArticles() {
  const ids = [...selectedIds.value]
  if (!ids.length) return
  uni.showModal({
    title: '批量删除',
    content: `确定删除所选的 ${ids.length} 篇文章？关联笔记与提示词一并删除，不可恢复。`,
    confirmColor: DANGER_CONFIRM_COLOR,
    success: (res) => {
      if (!res.confirm) return
      for (const id of ids) store.deleteArticle(id)
      uni.showToast({ title: `已删除 ${ids.length} 篇`, icon: 'none' })
      selectedIds.value = new Set()
      batchMode.value = false
    },
  })
}

function onMoreClick(article: MobileTextArticle) {
  uni.showActionSheet({
    itemList: ['编辑', '学习助手', '删除'],
    success: (res) => {
      if (res.tapIndex === 0) goEdit(article)
      else if (res.tapIndex === 1) {
        uni.navigateTo({ url: `/subPackages/pages-tools/ai-assistant/ai-assistant?articleId=${encodeURIComponent(article._id)}` })
      } else if (res.tapIndex === 2) confirmDelete(article)
    },
  })
}

function onEditFromDetail() {
  if (!detailArticle.value) return
  const a = detailArticle.value
  detailArticle.value = null
  goEdit(a)
}

function onPalaceFromDetail() {
  if (!detailArticle.value) return
  const articleId = detailArticle.value._id
  detailArticle.value = null
  uni.navigateTo({
    url: `/subPackages/pages-memory/memory-palace/list?articleId=${encodeURIComponent(articleId)}`,
  })
}

function openDetailPractice(mode: 'recall' | 'fill-blanks' | 'poetry-challenge' | 'write-dictation') {
  if (!detailArticle.value) return
  const a = detailArticle.value
  detailArticle.value = null
  uni.navigateTo({
    url: `/subPackages/pages-memory/text-memory/${mode}?id=${encodeURIComponent(a._id)}`,
  })
}

function goAdd() {
  uni.navigateTo({ url: '/subPackages/pages-memory/text-memory/edit' })
}

function goEdit(article: MobileTextArticle) {
  uni.navigateTo({
    url: `/subPackages/pages-memory/text-memory/edit?id=${encodeURIComponent(article._id)}`,
  })
}

function goImport() {
  uni.navigateTo({ url: '/subPackages/pages-memory/text-memory/import' })
}

function confirmDelete(article: MobileTextArticle) {
  uni.showModal({
    title: '删除文章',
    content: `确定删除「${article.title}」吗？`,
    confirmText: '删除',
    confirmColor: DANGER_CONFIRM_COLOR,
    success: (res) => {
      if (res.confirm) {
        store.deleteArticle(article._id)
        uni.showToast({ title: '已删除', icon: 'success' })
      }
    },
  })
}
</script>

<style scoped>
.text-memory-page {
  min-height: 100vh;
  padding-bottom: 40rpx;
  /* 建立层叠上下文，让内部 z-index:-1 的水墨背景压在页面底色之上 */
  position: relative;
  z-index: 0;
  /* 标签横向滚动只在 scroll-view 内部发生，不把页面撑出右侧空白条 */
  overflow-x: hidden;
}
/* H5 隐藏标签栏与详情内容的滚动条；小程序由 show-scrollbar=false 控制 */
.text-memory-page ::-webkit-scrollbar {
  display: none;
  width: 0;
  height: 0;
}

.header {
  background: var(--sr-primary);
  padding: 60rpx 40rpx 40rpx;
  text-align: center;
}
.title {
  font-size: 40rpx;
  font-weight: bold;
  color: var(--sr-on-primary);
  display: block;
}
.subtitle {
  font-size: 24rpx;
  color: var(--sr-on-primary);
  margin-top: 8rpx;
  display: block;
}

.toolbar {
  display: flex;
  align-items: center;
  gap: 16rpx;
  padding: 24rpx 24rpx 12rpx;
}
.search-box {
  flex: 1;
  background: var(--sr-card);
  border-radius: 32rpx;
  padding: 0 24rpx;
  height: 64rpx;
  display: flex;
  align-items: center;
  box-shadow: 0 1rpx 4rpx rgba(0, 0, 0, 0.04);
}
.search-input {
  flex: 1;
  font-size: 26rpx;
  color: var(--sr-text);
}
.action-btns {
  display: flex;
  gap: 10rpx;
}
.btn-add,
.btn-import {
  height: 64rpx;
  line-height: 64rpx;
  padding: 0 22rpx;
  font-size: 24rpx;
  border-radius: 32rpx;
  border: none;
  margin: 0;
}
.btn-add {
  background: var(--sr-primary);
  color: var(--sr-on-primary);
}
.btn-import {
  background: var(--sr-card);
  color: var(--sr-primary);
  border: 1rpx solid var(--sr-primary);

  &.active {
    background: var(--sr-primary);
    color: var(--sr-on-primary);
  }
}

.tag-bar {
  white-space: nowrap;
  padding: 4rpx 24rpx 12rpx;
  width: 100%;
  max-width: 100%;
  box-sizing: border-box;
  overflow-x: hidden;
}
.tag-chip {
  display: inline-block;
  padding: 8rpx 22rpx;
  background: var(--sr-card);
  color: var(--sr-text-2);
  border-radius: 24rpx;
  font-size: 24rpx;
  margin-right: 12rpx;
  border: 1rpx solid transparent;
}
.tag-chip.active {
  background: var(--sr-primary-bg);
  color: var(--sr-primary);
  border-color: var(--sr-primary);
}

.stats-bar {
  padding: 0 28rpx 12rpx;
  display: flex;
  align-items: center;
  gap: 8rpx;
}
.stat-text {
  font-size: 22rpx;
  color: var(--sr-text-3);
}
.stat-divider {
  color: #ccc;
}

.article-list {
  padding: 0 20rpx;
}
.article-card {
  /* 半透明宣纸卡片：透出淡墨背景，backdrop-filter 仅作渐进增强，不依赖它保证可读性 */
  background: var(--sr-card-glass);
  -webkit-backdrop-filter: blur(14rpx);
  backdrop-filter: blur(14rpx);
  border: 1rpx solid var(--sr-border);
  border-radius: 16rpx;
  padding: 24rpx 28rpx;
  margin-bottom: 16rpx;
  box-shadow: 0 1rpx 4rpx rgba(0, 0, 0, 0.05);
  position: relative;

  &.batch-selected {
    border-color: var(--sr-primary);
    box-shadow: 0 0 0 2rpx var(--sr-primary) inset;
  }
}
.article-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 12rpx;
}
.article-title {
  font-size: 30rpx;
  font-weight: 600;
  color: var(--sr-text-strong);
  flex: 1;
  margin-right: 16rpx;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.due-badge {
  flex-shrink: 0;
  font-size: 20rpx;
  padding: 2rpx 14rpx;
  border-radius: 14rpx;
  background: #fdecec;
  color: #d4564e;
  margin-right: 8rpx;
}
.theme-dark .due-badge {
  background: rgba(255, 82, 82, 0.15);
  color: #e57373;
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
.article-meta {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8rpx;
  margin-bottom: 12rpx;
}
.meta-tag {
  display: inline-block;
  font-size: 20rpx;
  padding: 2rpx 12rpx;
  border-radius: 8rpx;
  font-weight: 500;
}
.meta-tag.idiom {
  background: #fef3e0;
  color: #e6a23c;
}
.theme-dark .meta-tag.idiom {
  background: rgba(230, 162, 60, 0.16);
  color: #f0b45f;
}
.meta-tag.dynasty,
.meta-tag.poetry {
  background: var(--sr-card-2);
  color: var(--sr-text-2);
}
.meta-text {
  font-size: 22rpx;
  color: var(--sr-text-2);
}
.article-preview {
  font-size: 26rpx;
  color: var(--sr-text-2);
  line-height: 1.6;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
}
.article-tags {
  display: flex;
  flex-wrap: wrap;
  gap: 8rpx;
  margin-top: 12rpx;
}
.article-tag {
  display: inline-block;
  font-size: 20rpx;
  padding: 2rpx 12rpx;
  background: var(--sr-card-2);
  color: var(--sr-text-2);
  border-radius: 6rpx;
}

.empty-state {
  text-align: center;
  padding: 120rpx 40rpx;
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

.detail-mask {
  position: fixed;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  background: var(--sr-mask);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 1000;
  padding: 40rpx;
}
.detail-card {
  /* 小程序默认 content-box：100% + 水平 padding 会撑出视口，产生右划空白条 */
  box-sizing: border-box;
  width: 100%;
  max-height: 70vh;
  background: var(--sr-card-glass);
  border-radius: 20rpx;
  padding: 32rpx;
  display: flex;
  flex-direction: column;
  position: relative;
  overflow: hidden;
}
/* 卡片内淡墨背景：压暗透明，不抢正文 */
.detail-ink {
  position: absolute;
  left: 0;
  top: 0;
  width: 100%;
  height: 100%;
  opacity: 0.2;
  pointer-events: none;
}
/* 内容提到背景图之上 */
.detail-card > text,
.detail-card > view,
.detail-card > scroll-view {
  position: relative;
}
.detail-title {
  font-size: 34rpx;
  font-weight: bold;
  color: var(--sr-text-strong);
  margin-bottom: 16rpx;
  display: block;
}
.detail-meta {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8rpx;
  margin-bottom: 20rpx;
}
.detail-close {
  position: absolute !important;
  top: 18rpx;
  right: 24rpx;
  z-index: 3;
  font-size: 30rpx;
  color: var(--sr-text-3);
  padding: 8rpx 14rpx;
}
.detail-title {
  padding-right: 56rpx;
}
.detail-content-wrap {
  max-height: 24vh;
  margin-bottom: 12rpx;
}
.mode-label {
  font-size: 24rpx;
  color: var(--sr-text-2);
  margin: 6rpx 0 14rpx;
  display: block;
}
.mode-grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 16rpx;
}
.mode-card {
  padding: 22rpx 20rpx;
  border-radius: 18rpx;
  background: var(--sr-card);
  border: 2rpx solid var(--sr-border);
  box-sizing: border-box;
}
.mode-card:active {
  background: var(--sr-primary-bg);
  border-color: var(--sr-primary);
}
.mode-name {
  display: block;
  font-size: 29rpx;
  font-weight: 600;
  color: var(--sr-primary);
}
.mode-desc {
  display: block;
  margin-top: 6rpx;
  font-size: 22rpx;
  color: var(--sr-text-2);
}
.detail-content {
  font-size: 28rpx;
  color: var(--sr-text-strong);
  line-height: 1.9;
  white-space: pre-line;
  display: block;
}
.detail-source {
  font-size: 22rpx;
  color: var(--sr-text-3);
  margin-bottom: 16rpx;
  display: block;
}
.detail-actions {
  display: flex;
  gap: 16rpx;
  margin-top: 20rpx;
}
.detail-btn {
  flex: 1;
  height: 76rpx;
  line-height: 76rpx;
  border-radius: 38rpx;
  font-size: 28rpx;
  border: none;
  margin: 0;
}
.detail-btn.secondary {
  background: var(--sr-card-2);
  color: var(--sr-text-2);
}
.detail-btn.primary {
  background: var(--sr-primary);
  color: var(--sr-on-primary);
}

/* ========== 批量选择 / 删除 ========== */
.batch-check {
  position: absolute;
  top: 16rpx;
  right: 16rpx;
  width: 40rpx;
  height: 40rpx;
  border-radius: 50%;
  border: 2rpx solid var(--sr-border);
  background: var(--sr-card);
  display: flex;
  align-items: center;
  justify-content: center;
  box-sizing: border-box;
  z-index: 2;

  &.checked {
    background: var(--sr-primary);
    border-color: var(--sr-primary);
  }
}

.batch-check-mark {
  color: var(--sr-on-primary);
  font-size: 24rpx;
  line-height: 1;
}

.batch-bar {
  position: fixed;
  left: 0;
  right: 0;
  bottom: 0;
  z-index: 20;
  padding: 16rpx 24rpx;
  padding-bottom: calc(16rpx + env(safe-area-inset-bottom));
  background: var(--sr-card);
  border-top: 1px solid var(--sr-border);
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16rpx;
}

.batch-count {
  font-size: 24rpx;
  color: var(--sr-text-2, #5f6f68);
  white-space: nowrap;
}

.batch-actions {
  display: flex;
  align-items: center;
  gap: 24rpx;
  flex-wrap: wrap;
  justify-content: flex-end;
}

.batch-action {
  font-size: 26rpx;
  color: var(--sr-text-2, #5f6f68);

  &.danger {
    color: #c0564f;
  }

  &.disabled {
    opacity: 0.4;
  }
}


.text-memory-page { min-height: 100vh; background: var(--sr-bg); padding: 20rpx 28rpx calc(40rpx + env(safe-area-inset-bottom)); }
.toolbar { background: transparent; padding: 0; border-radius: 0; box-shadow: none; }
.search-box { background: var(--sr-card); border: 1rpx solid var(--sr-border); border-radius: 18rpx; }
.search-input { font-size: 27rpx; color: var(--sr-text); }
.btn-add, .btn-import { border-radius: 16rpx; font-size: 25rpx; min-height: 76rpx; background: var(--sr-card-2); color: var(--sr-text-2); }
.btn-add { background: var(--sr-primary); color: var(--sr-on-primary); }
.stats-bar { padding: 8rpx 4rpx 18rpx; color: var(--sr-text-2); }
.article-card { background: var(--sr-card); border: 1rpx solid var(--sr-border); border-radius: 22rpx; box-shadow: var(--sr-shadow); backdrop-filter: none; }
.tag-chip { background: var(--sr-card); border: 1rpx solid var(--sr-border); color: var(--sr-text-2); }
.tag-chip.active { background: var(--sr-primary-bg); border-color: var(--sr-primary); color: var(--sr-primary); }

</style>