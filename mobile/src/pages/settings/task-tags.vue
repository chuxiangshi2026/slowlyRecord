<template>
  <view class="tags-page sr-page" :class="themeClass">
    <AppBackground />
    <view class="tip-card sr-surface">
      <text class="tip-text">标签只是首页的复习快捷入口，与「我的 → 功能管理」的模块开关互不影响。点击标签切换首页主按钮目标，再点主按钮开始练习；无到期的数字标签会显示「添加数字」。</text>
    </view>

    <view class="tag-list sr-surface">
      <view v-for="type in ALL_TASK_TAG_TYPES" :key="type" class="tag-row" :data-tag="type">
        <view class="tag-info">
          <text class="tag-label">{{ TASK_TAG_LABELS[type] }}</text>
          <text class="tag-desc">{{ TAG_DESCS[type] }}</text>
        </view>
        <switch
          class="tag-switch"
          :checked="selected.includes(type)"
          :color="primaryColor"
          @change="onToggle(type, $event)"
        />
      </view>
    </view>
  </view>
</template>

<script setup lang="ts">
import { ref, computed } from 'vue'
import { onShow } from '@dcloudio/uni-app'
import { useTheme } from '@/stores/useTheme'
import {
  ALL_TASK_TAG_TYPES,
  TASK_TAG_LABELS,
  loadTaskTagTypes,
  saveTaskTagTypes,
  type TaskTagType,
} from '../../utils/today-tasks'

const TAG_DESCS: Record<TaskTagType, string> = {
  words: '进入今日待复习单词',
  wordbook: '进入词集学习页',
  text: '进入诗词与文章背诵',
  number: '进入数字条目练习',
  letter: '进入字母映射练习',
  palace: '进入记忆宫殿巡视',
}

const theme = useTheme()
const themeClass = computed(() => theme.themeClass)
const primaryColor = computed(() => theme.primaryColor || '#52796f')

const selected = ref<TaskTagType[]>(loadTaskTagTypes())

onShow(() => {
  selected.value = loadTaskTagTypes()
})

function onToggle(type: TaskTagType, event: Event) {
  const value = Boolean((event as CustomEvent<{ value?: boolean }>).detail?.value)
  const next = value
    ? [...selected.value, type]
    : selected.value.filter((item) => item !== type)
  saveTaskTagTypes(next)
  selected.value = loadTaskTagTypes()
}
</script>

<style scoped>
.tags-page { padding: 24rpx; min-height: 100vh; box-sizing: border-box; }
.tip-card { padding: 22rpx 26rpx; margin-bottom: 24rpx; border-radius: 20rpx; background: var(--sr-card); border: 1rpx solid var(--sr-border); }
.tip-text { font-size: 25rpx; line-height: 1.6; color: var(--sr-text-2); }
.tag-list { padding: 0 26rpx; border-radius: 20rpx; background: var(--sr-card); border: 1rpx solid var(--sr-border); }
.tag-row { display: flex; align-items: center; justify-content: space-between; gap: 24rpx; padding: 26rpx 0; border-bottom: 1rpx solid var(--sr-border); }
.tag-row:last-child { border-bottom: 0; }
.tag-info { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 8rpx; }
.tag-label { font-size: 29rpx; font-weight: 600; color: var(--sr-text); }
.tag-desc { font-size: 24rpx; line-height: 1.45; color: var(--sr-text-2); }
.tag-switch { flex-shrink: 0; }
</style>
