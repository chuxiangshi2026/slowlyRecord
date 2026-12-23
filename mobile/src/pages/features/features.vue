<template>
  <view class="features-container sr-page" :class="themeClass">
    <AppBackground />

    <view class="feature-group quick-section">
      <view class="section-header">
        <text class="sr-section-title group-title">快捷入口</text>
        <text class="edit-btn" data-testid="quick-edit-btn" @click="openQuickEditor">编辑</text>
      </view>
      <view v-if="quickEntries.length" class="quick-grid">
        <view
          v-for="entry in quickEntries"
          :key="entry.id"
          class="quick-card"
          :data-id="entry.id"
          @click="openQuickEntry(entry)"
        >
          <text class="quick-text">{{ entry.text }}</text>
        </view>
      </view>
      <view v-else class="quick-empty">还没有快捷入口，点右上角编辑添加</view>
    </view>

    <view v-for="group in groups" :key="group.name" class="feature-group" :data-group="group.name">
      <text class="sr-section-title group-title">{{ group.name }}</text>
      <view class="sr-surface feature-list">
        <view
          v-for="item in group.items"
          :key="item.id"
          class="feature-row"
          hover-class="sr-row-hover"
          :hover-stay-time="120"
          :data-id="item.id"
          @click="openFeatureItem(item)"
        >
          <view class="feature-copy">
            <text class="feature-text">{{ item.text }}</text>
            <text class="feature-desc">{{ item.id === 'memorytest' && testBestText ? testBestText : item.desc }}</text>
          </view>
          <text class="feature-arrow">›</text>
        </view>
      </view>
    </view>

    <view v-if="editorVisible" class="popup-overlay" @click="closeQuickEditor">
      <view class="quick-editor-sheet sr-surface" @click.stop>
        <view class="editor-header">
          <text class="editor-title">编辑快捷入口</text>
          <text class="editor-subtitle">勾选功能并通过箭头调整顺序</text>
        </view>
        <view class="editor-list">
          <view v-for="item in editorCandidates" :key="item.id" class="editor-row" :data-id="item.id">
            <view class="editor-copy">
              <text class="editor-name">{{ item.text }}</text>
              <text class="editor-desc">{{ item.desc }}</text>
            </view>
            <view class="editor-actions">
              <template v-if="draftIndex(item.id) >= 0">
                <view
                  class="order-btn move-up"
                  :class="{ disabled: draftIndex(item.id) === 0 }"
                  :data-testid="`move-up-${item.id}`"
                  data-action="up"
                  :data-id="item.id"
                  @click="moveDraft(item.id, -1)"
                >↑</view>
                <view
                  class="order-btn move-down"
                  :class="{ disabled: draftIndex(item.id) === draftIds.length - 1 }"
                  :data-testid="`move-down-${item.id}`"
                  data-action="down"
                  :data-id="item.id"
                  @click="moveDraft(item.id, 1)"
                >↓</view>
              </template>
              <view
                class="toggle-btn"
                :class="draftIndex(item.id) >= 0 ? 'remove' : 'add'"
                :data-testid="`toggle-${item.id}`"
                @click="toggleDraft(item.id)"
              >{{ draftIndex(item.id) >= 0 ? '移除' : '添加' }}</view>
            </view>
          </view>
        </view>
        <view class="editor-footer">
          <view class="footer-btn cancel-btn" data-testid="quick-cancel-btn" @click="closeQuickEditor">取消</view>
          <view class="footer-btn save-btn" data-testid="quick-save-btn" @click="saveQuickEditor">保存</view>
        </view>
      </view>
    </view>
  </view>
</template>

<script setup lang="ts">
import { ref, computed } from 'vue'
import { storeToRefs } from 'pinia'
import { onShow } from '@dcloudio/uni-app'
import { useTheme } from '@/stores/useTheme'
import { getMemoryTestBest } from '../../utils/memory-test-best'
import { getVisibleFeatures, type FeatureItem } from '../../utils/feature-registry'
import { loadQuickEntryIds, saveQuickEntryIds, loadQuickEntries, mergeQuickEntryIds, type QuickEntry } from '../../utils/home-quick-entries'
import { openPage, openAddContentMenu } from '../../utils/navigation'

const { themeClass } = storeToRefs(useTheme())
const bestTick = ref(0)
const moduleTick = ref(0)
const quickIds = ref<string[]>(loadQuickEntryIds())
const editorVisible = ref(false)
const draftIds = ref<string[]>([])
const hiddenDraftIds = ref<string[]>([])

onShow(() => {
  bestTick.value++
  moduleTick.value++
  quickIds.value = loadQuickEntryIds()
})

const testBestText = computed(() => {
  void bestTick.value
  const color = getMemoryTestBest('color')
  const sequence = getMemoryTestBest('sequence')
  let best = color
  if (sequence && (!best || sequence.level > best.level || (sequence.level === best.level && sequence.score > best.score))) {
    best = sequence
  }
  return best ? `历史最佳：Lv ${best.level} · ${best.score} 分` : ''
})

const visibleFeatures = computed(() => {
  void moduleTick.value
  return getVisibleFeatures()
})

const quickEntries = computed<QuickEntry[]>(() => {
  void moduleTick.value
  return loadQuickEntries(quickIds.value)
})

const editorCandidates = computed<FeatureItem[]>(() => {
  void moduleTick.value
  return getVisibleFeatures()
})

const groups = computed(() => {
  const visible = visibleFeatures.value
  return ['记忆空间', '知识与闯关']
    .map((name) => ({ name, items: visible.filter((item) => item.group === name) }))
    .filter((group) => group.items.length > 0) as Array<{ name: string; items: FeatureItem[] }>
})

function openFeatureItem(item: FeatureItem) {
  if (item.id === 'add-content') {
    openAddContentMenu()
    return
  }
  void openPage(item.path)
}

function openQuickEntry(entry: QuickEntry) {
  if (entry.id === 'add-content') {
    openAddContentMenu()
    return
  }
  void openPage(entry.url)
}

function draftIndex(id: string): number {
  return draftIds.value.indexOf(id)
}

function openQuickEditor() {
  const candidateIds = new Set(editorCandidates.value.map((item) => item.id))
  const seen = new Set<string>()
  const next: string[] = []
  const hidden: string[] = []
  for (const id of loadQuickEntryIds()) {
    if (seen.has(id)) continue
    seen.add(id)
    if (candidateIds.has(id)) next.push(id)
    else hidden.push(id)
  }
  draftIds.value = next
  hiddenDraftIds.value = hidden
  editorVisible.value = true
}

function closeQuickEditor() {
  editorVisible.value = false
}

function toggleDraft(id: string) {
  const index = draftIndex(id)
  if (index >= 0) {
    draftIds.value.splice(index, 1)
  } else {
    draftIds.value.push(id)
  }
}

function moveDraft(id: string, delta: number) {
  const index = draftIndex(id)
  if (index < 0) return
  const target = index + delta
  if (target < 0 || target >= draftIds.value.length) return
  const next = [...draftIds.value]
  next[index] = next[target]
  next[target] = id
  draftIds.value = next
}

function saveQuickEditor() {
  const merged = mergeQuickEntryIds(draftIds.value, hiddenDraftIds.value)
  saveQuickEntryIds(merged)
  quickIds.value = merged
  editorVisible.value = false
}
</script>

<style scoped>
.features-container { padding-top: 12rpx; }
.feature-group { margin-bottom: 30rpx; }
.section-header { display: flex; align-items: center; justify-content: space-between; margin: 18rpx 6rpx 14rpx; }
.section-header .group-title { margin: 0; }
.group-title { margin: 18rpx 6rpx 14rpx; font-size: 27rpx; color: var(--sr-text-2); font-weight: 600; }
.edit-btn { min-height: 72rpx; box-sizing: border-box; display: inline-flex; align-items: center; font-size: 25rpx; color: var(--sr-primary); padding: 0 24rpx; border-radius: 36rpx; background: var(--sr-primary-bg); }
.quick-grid { display: grid; grid-template-columns: repeat(2, 1fr); gap: 16rpx; }
.quick-card { background: var(--sr-card); border: 1rpx solid var(--sr-border); border-radius: 20rpx; box-shadow: var(--sr-shadow); padding: 28rpx 20rpx; display: flex; align-items: center; justify-content: center; text-align: center; box-sizing: border-box; min-height: 104rpx; }
.quick-text { font-size: 28rpx; color: var(--sr-text); line-height: 1.3; }
.quick-empty { background: var(--sr-card); border: 1rpx dashed var(--sr-border); border-radius: 20rpx; padding: 28rpx 24rpx; text-align: center; font-size: 24rpx; color: var(--sr-text-2); }
.feature-list { padding: 0 26rpx; }
.feature-row { min-height: 108rpx; display: flex; align-items: center; justify-content: space-between; padding: 22rpx 0; border-bottom: 1rpx solid var(--sr-border); border-radius: 12rpx; }
.feature-row:last-child { border-bottom: 0; }
.feature-copy { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 8rpx; }
.feature-text { font-size: 29rpx; font-weight: 500; color: var(--sr-text); line-height: 1.3; }
.feature-desc { font-size: 24rpx; color: var(--sr-text-2); line-height: 1.4; }
.feature-arrow { margin-left: 18rpx; color: var(--sr-text-2); font-size: 34rpx; font-weight: 300; }

/* 原生 tabBar 层级高于页内 DOM：底部预留 150rpx 避免「取消/保存」被 tabBar 遮挡 */
.popup-overlay { position: fixed; inset: 0; z-index: 1200; background: var(--sr-mask); display: flex; align-items: center; justify-content: center; padding: 34rpx 34rpx 150rpx; box-sizing: border-box; }
.quick-editor-sheet { width: 100%; max-height: 84vh; border-radius: 28rpx; padding: 28rpx 26rpx 26rpx; box-sizing: border-box; background: var(--sr-card); display: flex; flex-direction: column; }
.editor-header { display: flex; flex-direction: column; gap: 8rpx; margin-bottom: 20rpx; }
.editor-title { font-size: 30rpx; font-weight: 600; color: var(--sr-text); }
.editor-subtitle { font-size: 23rpx; color: var(--sr-text-2); }
.editor-list { flex: 1; min-height: 0; max-height: 46vh; overflow-y: auto; border-top: 1rpx solid var(--sr-border); }
.editor-row { display: flex; align-items: center; justify-content: space-between; gap: 16rpx; padding: 20rpx 0; border-bottom: 1rpx solid var(--sr-border); }
.editor-copy { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 4rpx; }
.editor-name { font-size: 27rpx; color: var(--sr-text); font-weight: 500; }
.editor-desc { font-size: 22rpx; color: var(--sr-text-2); }
.editor-actions { display: flex; align-items: center; gap: 10rpx; flex-shrink: 0; }
.order-btn { width: 72rpx; height: 72rpx; border-radius: 16rpx; background: var(--sr-primary-bg); color: var(--sr-primary); display: flex; align-items: center; justify-content: center; font-size: 28rpx; }
.order-btn.disabled { opacity: 0.4; }
.toggle-btn { min-width: 104rpx; height: 72rpx; padding: 0 20rpx; border-radius: 16rpx; box-sizing: border-box; display: flex; align-items: center; justify-content: center; font-size: 25rpx; }
.toggle-btn.add { background: var(--sr-primary); color: var(--sr-on-primary); }
.toggle-btn.remove { background: var(--sr-primary-bg); color: var(--sr-text-2); }
.editor-footer { display: flex; gap: 20rpx; margin-top: 24rpx; }
.footer-btn { flex: 1; height: 88rpx; border-radius: 20rpx; display: flex; align-items: center; justify-content: center; font-size: 27rpx; }
.cancel-btn { background: var(--sr-primary-bg); color: var(--sr-text-2); }
.save-btn { background: var(--sr-primary); color: var(--sr-on-primary); }
</style>
