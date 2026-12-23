<template>
  <el-button
      class="ai-inline-action"
      size="small"
      plain
      :loading="loading"
      :disabled="disabled"
      @click="emit('click')"
  >
    <el-icon v-if="!loading"><MagicStick /></el-icon>
    <span>{{ label }}</span>
  </el-button>
</template>

<script setup lang="ts">
import { MagicStick } from '@element-plus/icons-vue'

withDefaults(defineProps<{
  label?: string
  loading?: boolean
  disabled?: boolean
}>(), {
  label: 'AI 生成',
  loading: false,
  disabled: false,
})

const emit = defineEmits<{
  (e: 'click'): void
}>()
</script>

<style scoped lang="scss">
.ai-inline-action {
  margin-left: 8px;
  border-color: var(--utools-border-divider);
  color: var(--utools-primary);
  background: var(--utools-bg-card);

  .el-icon {
    margin-right: 4px;
  }

  &:hover {
    border-color: var(--utools-primary);
    color: var(--utools-primary);
    background: var(--utools-primary-light, rgba(82, 121, 111, 0.08));
  }
}
</style>
