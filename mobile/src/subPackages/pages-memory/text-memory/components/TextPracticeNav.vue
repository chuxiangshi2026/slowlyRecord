<template>
  <view class="practice-nav">
    <view
      v-for="item in items"
      :key="item.key"
      class="practice-tab"
      :class="{ active: current === item.key }"
      @click="switchTo(item.key)"
    >{{ item.label }}</view>
  </view>
</template>

<script setup lang="ts">
const props = defineProps<{
  articleId: string
  current: 'recall' | 'fill-blanks' | 'poetry-challenge' | 'write-dictation'
}>()

const items = [
  { key: 'recall', label: '遮挡' },
  { key: 'fill-blanks', label: '填空' },
  { key: 'poetry-challenge', label: '闯关' },
  { key: 'write-dictation', label: '默写' },
] as const

function switchTo(key: (typeof items)[number]['key']) {
  if (!props.articleId || key === props.current) return
  const url = `/subPackages/pages-memory/text-memory/${key}?id=${encodeURIComponent(props.articleId)}`
  uni.redirectTo({
    url,
    fail: () => uni.navigateTo({ url }),
  })
}
</script>

<style scoped>
.practice-nav {
  display: flex;
  gap: 12rpx;
  margin: 20rpx 24rpx 0;
  padding: 8rpx;
  border-radius: 20rpx;
  background: var(--sr-card-2);
}
.practice-tab {
  flex: 1;
  text-align: center;
  padding: 14rpx 0;
  border-radius: 14rpx;
  font-size: 26rpx;
  color: var(--sr-text-2);
}
.practice-tab.active {
  background: var(--sr-primary);
  color: var(--sr-on-primary);
  font-weight: 600;
}
</style>
