<template>
  <div v-if="hasError" :class="compact ? 'err-boundary err-boundary-compact' : 'err-boundary err-boundary-card'" role="alert">
    <template v-if="!compact">
      <h3>{{ title }}</h3>
      <p>本页内容加载出现异常，应用其他功能不受影响。可以重试加载，或先返回单词列表。</p>
      <div class="err-actions">
        <button type="button" class="err-btn primary" @click="retry">重新加载本页</button>
        <button type="button" class="err-btn" @click="goWord">返回单词列表</button>
      </div>
    </template>
    <span v-else>组件加载异常</span>
    <button v-if="compact" type="button" class="err-btn small" @click="retry">重试</button>
  </div>
  <div v-else :key="retryToken" class="err-boundary-slot"><slot /></div>
</template>

<script setup lang="ts">
import { ref, onErrorCaptured } from 'vue'
import { useRouter } from 'vue-router'
import { trackError } from '@/utils/stats'

withDefaults(defineProps<{
  title?: string
  compact?: boolean
}>(), {
  title: '页面加载遇到问题',
  compact: false,
})

const router = useRouter()
const hasError = ref(false)
const retryToken = ref(0)

// 只接管会导致组件无法挂载/渲染的错误；事件回调（如音频播放）、watcher 等普通运行异常不替换页面，
// 交由全局 errorHandler 弹出非破坏性的节流提示，避免点一下按钮整页反而消失。
const RENDER_OR_MOUNT_ERRORS = new Set([
  'setup function', 'render function', 'component update', 'async component loader',
  'beforeCreate hook', 'created hook', 'beforeMount hook', 'mounted hook', 'beforeUpdate hook', 'updated',
])

onErrorCaptured((err, _instance, info) => {
  if (!RENDER_OR_MOUNT_ERRORS.has(info)) return
  hasError.value = true
  try { console.error('[ErrorBoundary] 捕获组件异常:', err) } catch { /* ignore */ }
  trackError('vue', err).catch(() => {})
  return false
})

function retry() {
  hasError.value = false
  retryToken.value++
}

function goWord() {
  router.push('/word')
}
</script>

<style scoped lang="scss">
.err-boundary-slot { display: contents; }
.err-boundary-card {
  margin: 24px auto;
  max-width: 440px;
  padding: 22px 24px;
  border-radius: 10px;
  border: 1px solid var(--utools-border-divider);
  background: var(--utools-bg-card);
  color: var(--utools-text-primary);
  h3 { margin: 0 0 8px; font-size: 16px; }
  p { margin: 0 0 14px; font-size: 13px; color: var(--utools-text-secondary); line-height: 1.6; }
}
.err-actions { display: flex; gap: 10px; }
.err-btn {
  padding: 6px 14px;
  border-radius: 6px;
  border: 1px solid var(--utools-border-divider);
  background: var(--utools-bg-card);
  color: var(--utools-text-primary);
  font-size: 13px;
  cursor: pointer;
  &.primary { background: var(--utools-primary); border-color: var(--utools-primary); color: #fff; }
  &.small { padding: 2px 10px; font-size: 12px; margin-left: 8px; }
}
.err-boundary-compact {
  display: inline-flex;
  align-items: center;
  padding: 4px 10px;
  border: 1px solid var(--utools-border-divider);
  border-radius: 6px;
  background: var(--utools-bg-card);
  color: var(--utools-text-secondary);
  font-size: 12px;
}
</style>
