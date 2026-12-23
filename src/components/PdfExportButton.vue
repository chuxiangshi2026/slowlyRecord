<template>
  <el-popover
      v-model:visible="visible"
      trigger="click"
      placement="bottom-end"
      :width="240"
      popper-class="pdf-export-popover"
  >
    <template #reference>
      <el-button
          size="small"
          :icon="Download"
          :loading="loading"
          :disabled="disabled"
          :title="tooltip"
          :aria-label="tooltip"
          data-testid="pdf-export-trigger"
      />
    </template>
    <div class="pdf-export-panel" data-testid="pdf-export-panel">
      <el-button
          type="primary"
          size="small"
          :loading="loading"
          :disabled="disabled"
          data-testid="pdf-export-action"
          @click="onExport"
      >导出 PDF</el-button>
      <p class="pdf-export-desc">通过系统打印另存为 PDF</p>
      <div class="pdf-export-option">
        <span>水印</span>
        <el-switch
            :model-value="switchValue"
            size="small"
            :disabled="forcedWatermark"
            aria-label="导出 PDF 水印"
            data-testid="pdf-export-watermark-switch"
            @update:model-value="onToggle"
        />
      </div>
      <p class="pdf-export-hint" data-testid="pdf-export-watermark-hint">{{ hintText }}</p>
    </div>
  </el-popover>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import { Download } from '@element-plus/icons-vue'
import type { PrintWatermarkMode } from '@/utils/print-export'
import { usePdfWatermarkEnabled, writePdfWatermarkEnabled } from '@/utils/pdf-export-preference'

const props = withDefaults(defineProps<{
  tooltip?: string
  forcedWatermark?: boolean
  forcedReason?: string
  disabled?: boolean
  loading?: boolean
}>(), {
  tooltip: '导出 PDF',
  forcedWatermark: false,
  disabled: false,
  loading: false,
})

const emit = defineEmits<{
  (e: 'export', mode: PrintWatermarkMode): void
}>()

const visible = ref(false)
const pref = usePdfWatermarkEnabled()
const switchValue = computed(() => props.forcedWatermark ? true : pref.value)
const hintText = computed(() => {
  if (props.forcedWatermark) {
    return props.forcedReason || '内置示例 / 分享内容强制每页水印'
  }
  return pref.value
    ? '默认带低透明度页脚标识：慢记 SlowRecap · 导出日期'
    : '当前无水印'
})

function onToggle(value: string | number | boolean) {
  if (props.forcedWatermark) return
  writePdfWatermarkEnabled(Boolean(value))
}

function onExport() {
  if (props.disabled) return
  const mode: PrintWatermarkMode = props.forcedWatermark ? 'full' : (pref.value ? 'footer' : 'none')
  visible.value = false
  emit('export', mode)
}
</script>

<style scoped lang="scss">
.pdf-export-panel {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.pdf-export-desc,
.pdf-export-hint {
  margin: 0;
  color: var(--utools-text-tertiary);
  font-size: 11px;
  line-height: 1.5;
}

.pdf-export-option {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding-top: 6px;
  border-top: 1px solid var(--utools-border-divider);
  font-size: 12px;
  color: var(--utools-text-secondary);
}
</style>
