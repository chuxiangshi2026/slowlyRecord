<template>
  <view class="modules-page sr-page" :class="themeClass">
    <AppBackground />
    <view class="tip-card sr-surface">
      <text class="tip-text">关闭后首页「学习空间」与功能页不再显示或加载该模块（不影响首页复习标签）；已保存的学习数据保留，重新开启即可恢复。</text>
    </view>

    <view class="module-list sr-surface">
      <view v-for="mod in MODULES" :key="mod.id" class="module-row" :data-module="mod.id">
        <view class="module-info">
          <text class="module-label">{{ mod.label }}</text>
          <text class="module-desc">{{ mod.desc }}</text>
          <text v-if="mod.core" class="core-hint">核心功能 · 始终开启</text>
        </view>
        <switch
          class="module-switch"
          :checked="mod.core ? true : !!visibility[mod.id]"
          :disabled="!!mod.core"
          :color="primaryColor"
          @change="onToggle(mod.id, $event)"
        />
      </view>
    </view>
  </view>
</template>

<script setup lang="ts">
import { ref, computed } from 'vue'
import { onShow } from '@dcloudio/uni-app'
import { useTheme } from '@/stores/useTheme'
import { MODULES, isModuleEnabled, setModuleEnabled, type ModuleId } from '../../utils/module-visibility'

const theme = useTheme()
const themeClass = computed(() => theme.themeClass)
const primaryColor = computed(() => theme.primaryColor || '#52796f')

const visibility = ref<Record<string, boolean>>({})

function refreshVisibility() {
  const next: Record<string, boolean> = {}
  for (const mod of MODULES) next[mod.id] = isModuleEnabled(mod.id)
  visibility.value = next
}

refreshVisibility()

onShow(() => {
  refreshVisibility()
})

function onToggle(id: ModuleId, event: Event) {
  const value = Boolean((event as CustomEvent<{ value?: boolean }>).detail?.value)
  setModuleEnabled(id, value)
  refreshVisibility()
}
</script>

<style scoped>
.modules-page { padding: 24rpx; min-height: 100vh; box-sizing: border-box; }
.tip-card { padding: 22rpx 26rpx; margin-bottom: 24rpx; border-radius: 20rpx; background: var(--sr-card); border: 1rpx solid var(--sr-border); }
.tip-text { font-size: 25rpx; line-height: 1.6; color: var(--sr-text-2); }
.module-list { padding: 0 26rpx; border-radius: 20rpx; background: var(--sr-card); border: 1rpx solid var(--sr-border); }
.module-row { display: flex; align-items: center; justify-content: space-between; gap: 24rpx; padding: 26rpx 0; border-bottom: 1rpx solid var(--sr-border); }
.module-row:last-child { border-bottom: 0; }
.module-info { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 8rpx; }
.module-label { font-size: 29rpx; font-weight: 600; color: var(--sr-text); }
.module-desc { font-size: 24rpx; line-height: 1.45; color: var(--sr-text-2); }
.core-hint { font-size: 22rpx; color: var(--sr-primary); }
.module-switch { flex-shrink: 0; }
</style>
