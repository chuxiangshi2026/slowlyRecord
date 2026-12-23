<template>
  <view class="stat-row">
    <view v-for="(item, index) in items" :key="index" class="stat-cell">
      <text class="stat-num" :class="{ active: item.active }">
        {{ item.value }}<text v-if="item.total !== undefined" class="stat-total">/{{ item.total }}</text>
      </text>
      <text class="stat-label">{{ item.label }}</text>
    </view>
  </view>
</template>

<script setup lang="ts">
export interface StatRowItem {
  value: string | number
  label: string
  total?: string | number
  active?: boolean
}

defineProps<{ items: StatRowItem[] }>()
</script>

<style scoped>
.stat-row { display: flex; gap: 16rpx; margin-bottom: 20rpx; }
.stat-cell { flex: 1; background: var(--sr-card); border-radius: 16rpx; padding: 22rpx 12rpx; display: flex; flex-direction: column; align-items: center; gap: 6rpx; }
.stat-num { font-size: 44rpx; font-weight: bold; color: var(--sr-text); }
.stat-num.active { color: var(--sr-primary); }
.stat-total { font-size: 24rpx; color: var(--sr-text-3); font-weight: normal; }
.stat-label { font-size: 22rpx; color: var(--sr-text-2); }
</style>
