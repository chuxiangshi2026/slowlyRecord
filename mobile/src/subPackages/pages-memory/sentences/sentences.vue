<template>
  <view class="sentences-page" :class="themeClass">
    <AppBackground />
    <!-- 头部 -->
    <view class="header">
      <text class="title">💬 句子收藏</text>
      <text class="subtitle">收藏喜欢的句子与译文</text>
    </view>

    <!-- 工具栏 -->
    <view class="toolbar">
      <view class="search-box">
        <input
          class="search-input"
          v-model="searchKeyword"
          placeholder="搜索句子或译文"
          confirm-type="search"
        />
      </view>
      <button class="btn-add" @click="toggleAddPanel">
        <text>{{ showAddPanel ? '收起' : '＋ 添加' }}</text>
      </button>
    </view>

    <!-- 添加/编辑面板 -->
    <view v-if="showAddPanel" class="add-panel">
      <textarea
        class="add-textarea"
        v-model="newText"
        placeholder="输入句子原文"
        :maxlength="500"
      />
      <input
        class="add-input"
        v-model="newTranslation"
        placeholder="译文（可选）"
        :maxlength="500"
      />
      <input
        class="add-input"
        v-model="newTags"
        placeholder="标签（逗号分隔，可选）"
        :maxlength="100"
      />
      <input
        class="add-input"
        v-model="newNote"
        placeholder="备注（可选）"
        :maxlength="200"
      />
      <view class="add-actions">
        <button class="btn-cancel" @click="cancelEdit">取消</button>
        <button class="btn-save" :disabled="!newText.trim()" @click="onSave">{{ editingId ? '保存修改' : '保存' }}</button>
      </view>
    </view>

    <!-- 标签筛选 -->
    <scroll-view scroll-x class="tag-bar" v-if="store.allTags.length > 0">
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
      <text class="stat-text">共 {{ filtered.length }} 句</text>
      <text class="stat-divider">·</text>
      <text class="stat-text">{{ favoriteCount }} 条收藏</text>
    </view>

    <!-- 列表 -->
    <view class="sentence-list" v-if="filtered.length > 0">
      <view v-for="s in filtered" :key="s.id" class="sentence-card">
        <view class="sentence-main">
          <text class="sentence-text" selectable>{{ s.text }}</text>
          <text v-if="s.translation" class="sentence-translation" selectable>{{ s.translation }}</text>
          <text v-if="s.note" class="sentence-note">备注：{{ s.note }}</text>
        </view>
        <view class="sentence-footer">
          <view class="footer-tags">
            <text class="lang-tag" :class="s.lang">{{ langLabel(s.lang) }}</text>
            <text
              v-for="tag in s.tags"
              :key="tag"
              class="sentence-tag"
              @click="selectedTag = tag"
            >#{{ tag }}</text>
          </view>
          <view class="footer-actions">
            <text class="card-action" @click="startEdit(s)">编辑</text>
            <text class="card-action danger" @click="onDelete(s)">删除</text>
            <view class="fav-btn" @click="store.toggleFavorite(s.id)">
              <text class="fav-icon" :class="{ active: s.favorite }">{{ s.favorite ? '★' : '☆' }}</text>
            </view>
          </view>
        </view>
      </view>
    </view>

    <!-- 空状态 -->
    <view v-else class="empty-state">
      <text class="empty-icon">💬</text>
      <text class="empty-title">{{ searchKeyword || selectedTag ? '没有匹配的句子' : '还没有收藏句子' }}</text>
      <text class="empty-tip">点击上方「添加」记录第一句</text>
    </view>
  </view>
</template>

<script setup lang="ts">
import { ref, computed, onMounted } from 'vue'
import { onShow } from '@dcloudio/uni-app'
import { useSentences } from '@/stores/useSentences'
import type { MobileSentence } from '@/stores/useSentences'
import { DANGER_CONFIRM_COLOR } from '@/utils/ui-colors'

const store = useSentences()

const searchKeyword = ref('')
const selectedTag = ref('')
const showAddPanel = ref(false)
const editingId = ref('')
const newText = ref('')
const newTranslation = ref('')
const newTags = ref('')
const newNote = ref('')

const filtered = computed(() => {
  let list = store.sortedSentences
  if (searchKeyword.value.trim()) {
    const kw = searchKeyword.value.trim().toLowerCase()
    list = list.filter(
      (s) =>
        s.text.toLowerCase().includes(kw) ||
        (s.translation || '').toLowerCase().includes(kw),
    )
  }
  if (selectedTag.value) {
    list = list.filter((s) => s.tags.includes(selectedTag.value))
  }
  return list
})

const favoriteCount = computed(() => store.sentences.filter((s) => s.favorite).length)

onMounted(() => store.load())
onShow(() => store.load())

function langLabel(lang: string): string {
  return lang === 'zh' ? '中文' : lang === 'en' ? '英文' : '其他'
}

/** 标签输入：中英文逗号/分号/空白均可分隔，去重去空 */
function parseTags(raw: string): string[] {
  return Array.from(
    new Set(raw.split(/[,，;；\s]+/).map((t) => t.trim()).filter(Boolean)),
  )
}

function resetForm() {
  editingId.value = ''
  newText.value = ''
  newTranslation.value = ''
  newTags.value = ''
  newNote.value = ''
}

function toggleAddPanel() {
  if (showAddPanel.value) {
    resetForm()
    showAddPanel.value = false
  } else {
    showAddPanel.value = true
  }
}

function cancelEdit() {
  resetForm()
  showAddPanel.value = false
}

function startEdit(s: MobileSentence) {
  editingId.value = s.id
  newText.value = s.text
  newTranslation.value = s.translation || ''
  newTags.value = (s.tags || []).join('，')
  newNote.value = s.note || ''
  showAddPanel.value = true
}

function onSave() {
  const tags = parseTags(newTags.value)
  if (editingId.value) {
    if (!store.updateSentence(editingId.value, {
      text: newText.value,
      translation: newTranslation.value,
      tags,
      note: newNote.value,
    })) return
  } else {
    // 句子库按原设计「原句保留、不翻译」：原文与译文按用户输入原样保存
    if (!store.addSentence(newText.value, newTranslation.value, tags, newNote.value)) return
  }
  resetForm()
  showAddPanel.value = false
  uni.showToast({ title: '已保存', icon: 'success' })
}

function onDelete(s: MobileSentence) {
  uni.showModal({
    title: '删除句子',
    content: '删除后不可恢复，确定吗？',
    confirmColor: DANGER_CONFIRM_COLOR,
    success: (res) => {
      if (!res.confirm) return
      store.deleteSentence(s.id)
      if (editingId.value === s.id) cancelEdit()
      uni.showToast({ title: '已删除', icon: 'none' })
    },
  })
}
</script>

<style scoped>
.sentences-page {
  min-height: 100vh;
  padding-bottom: 40rpx;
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
.btn-add {
  height: 64rpx;
  line-height: 64rpx;
  padding: 0 22rpx;
  font-size: 24rpx;
  border-radius: 32rpx;
  border: none;
  margin: 0;
  background: var(--sr-primary);
  color: var(--sr-on-primary);
}

.add-panel {
  margin: 0 24rpx 12rpx;
  background: var(--sr-card);
  border-radius: 16rpx;
  padding: 20rpx;
  box-shadow: 0 1rpx 4rpx rgba(0, 0, 0, 0.05);
}
.add-textarea {
  width: 100%;
  min-height: 140rpx;
  font-size: 26rpx;
  color: var(--sr-text);
  background: var(--sr-card-2);
  border-radius: 12rpx;
  padding: 16rpx;
  box-sizing: border-box;
}
.add-input {
  width: 100%;
  height: 72rpx;
  font-size: 26rpx;
  color: var(--sr-text);
  background: var(--sr-card-2);
  border-radius: 12rpx;
  padding: 0 16rpx;
  margin-top: 16rpx;
  box-sizing: border-box;
}
.add-actions {
  display: flex;
  gap: 16rpx;
  margin-top: 16rpx;
}
.btn-save {
  flex: 1;
  height: 72rpx;
  line-height: 72rpx;
  border-radius: 36rpx;
  font-size: 28rpx;
  border: none;
  background: var(--sr-primary);
  color: var(--sr-on-primary);
}
.btn-save[disabled] {
  background: #c8cfcb;
  color: #fff;
}
.btn-cancel {
  width: 160rpx;
  height: 72rpx;
  line-height: 72rpx;
  border-radius: 36rpx;
  font-size: 28rpx;
  border: none;
  background: var(--sr-card-2);
  color: var(--sr-text-2);
}

.tag-bar {
  white-space: nowrap;
  padding: 4rpx 24rpx 12rpx;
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

.sentence-list {
  padding: 0 20rpx;
}
.sentence-card {
  background: var(--sr-card);
  border-radius: 16rpx;
  padding: 24rpx 28rpx;
  margin-bottom: 16rpx;
  box-shadow: 0 1rpx 4rpx rgba(0, 0, 0, 0.05);
}
.sentence-main {
  display: flex;
  flex-direction: column;
}
.sentence-text {
  font-size: 28rpx;
  color: var(--sr-text-strong);
  line-height: 1.7;
}
.sentence-translation {
  font-size: 24rpx;
  color: var(--sr-text-3);
  line-height: 1.6;
  margin-top: 10rpx;
}
.sentence-note {
  font-size: 22rpx;
  color: var(--sr-text-3);
  line-height: 1.5;
  margin-top: 8rpx;
}
.sentence-footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12rpx;
  margin-top: 16rpx;
}
.footer-tags {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8rpx;
}
.footer-actions {
  display: flex;
  align-items: center;
  flex-shrink: 0;
}
.card-action {
  font-size: 24rpx;
  color: var(--sr-text-3);
  padding: 24rpx 16rpx;

  &.danger {
    color: #c0564f;
  }
}
.sentence-tag {
  font-size: 20rpx;
  color: var(--sr-primary);
}
.lang-tag {
  font-size: 20rpx;
  padding: 2rpx 12rpx;
  border-radius: 8rpx;
  background: var(--sr-card-2);
  color: var(--sr-text-2);
}
.lang-tag.en {
  background: var(--sr-primary-bg);
  color: var(--sr-primary);
}
.fav-btn {
  width: 60rpx;
  height: 60rpx;
  display: flex;
  align-items: center;
  justify-content: center;
  margin-right: -16rpx;
}
.fav-icon {
  font-size: 40rpx;
  color: #ccc;
}
.fav-icon.active {
  color: #e6a23c;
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
</style>
