<template>
  <div class="model-catalog-select" :class="{ 'is-disabled': disabled }">
    <div class="catalog-toolbar">
      <el-select
          data-testid="model-catalog-select"
          class="catalog-select"
          :model-value="modelValue"
          :aria-labelledby="labelledby"
          :disabled="disabled"
          :placeholder="selectPlaceholder"
          filterable
          allow-create
          default-first-option
          clearable
          :teleported="false"
          @update:model-value="onSelect"
      >
        <el-option
            v-for="item in items"
            :key="item.id"
            data-testid="model-catalog-option"
            :data-model-id="item.id"
            :label="item.id"
            :value="item.id"
            :disabled="Boolean(disabledReason(item))"
        >
          <span class="catalog-option-main">
            <span class="catalog-option-id">{{ item.id }}</span>
            <span v-if="item.label" class="catalog-option-label">{{ item.label }}</span>
          </span>
          <span class="catalog-option-tags">
            <el-tag v-if="item.recommended" size="small" disable-transitions type="success">推荐</el-tag>
            <span v-if="disabledReason(item)" class="catalog-option-reason">{{ disabledReason(item) }}</span>
            <span v-else-if="item.capabilities?.vision" class="catalog-option-cap">支持图片</span>
          </span>
        </el-option>
      </el-select>
      <el-button
          data-testid="model-catalog-fetch"
          size="small"
          :loading="loading"
          :disabled="disabled"
          @click="loadModels"
      >{{ loaded ? '刷新模型' : '获取模型' }}</el-button>
    </div>
    <div class="catalog-meta">
      <span v-if="loaded" class="catalog-source" data-testid="model-catalog-source">{{ sourceText }}</span>
      <span v-if="itemCount > 0" class="catalog-hint">共 {{ itemCount }} 个模型，可手动输入目录外的模型 ID</span>
    </div>
    <p v-if="warning" class="catalog-warning" data-testid="model-catalog-warning">{{ warning }}</p>
    <p v-if="error" class="catalog-error" data-testid="model-catalog-error">{{ error }}</p>
    <p v-if="loaded && !items.length" class="catalog-empty">该服务返回的模型列表为空，请手动输入模型 ID</p>
  </div>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import {
  listProviderModels,
  type ModelCatalogCredential,
  type ModelCatalogItem,
  type ModelCatalogResult,
} from '@/utils/model-catalog'

type ModelPurpose = 'translation' | 'ocr' | 'ai'

const props = defineProps<{
  provider: string
  purpose: ModelPurpose
  modelValue: string
  credential: ModelCatalogCredential
  labelledby?: string
  fetchImpl?: typeof fetch
  hasUtoolsAi?: boolean
  disabled?: boolean
}>()

const emit = defineEmits<{
  (e: 'update:modelValue', value: string): void
}>()

const items = ref<ModelCatalogItem[]>([])
const source = ref<ModelCatalogResult['source'] | ''>('')
const warning = ref('')
const error = ref('')
const loading = ref(false)
const loaded = ref(false)
let requestId = 0

const itemCount = computed(() => items.value.length)
const sourceText = computed(() => {
  if (source.value === 'online') return '在线目录'
  if (source.value === 'bundled') return '内置官方目录'
  if (source.value === 'mixed') return '在线目录 + 内置官方目录'
  return ''
})
const selectPlaceholder = computed(() => {
  if (loaded.value && items.value.length === 0) return '请输入模型 ID'
  return '请获取并选择模型'
})

const disabledReason = (item: ModelCatalogItem) => {
  const kind = item.kind || 'chat'
  const canChat = kind === 'chat' && item.capabilities?.chat !== false
  if (!canChat) {
    return props.purpose === 'ocr' ? '非视觉模型，不能用于 OCR' : '非对话模型'
  }
  if (props.purpose === 'ocr') {
    return item.capabilities?.vision === true ? '' : '不支持图片识别'
  }
  return ''
}

const onSelect = (value: string) => {
  emit('update:modelValue', value || '')
}

const resetState = () => {
  requestId += 1
  items.value = []
  source.value = ''
  warning.value = ''
  error.value = ''
  loading.value = false
  loaded.value = false
}

const loadModels = async () => {
  if (props.disabled || loading.value) return
  const current = ++requestId
  loading.value = true
  error.value = ''
  try {
    const result = await listProviderModels(props.provider, props.credential || {}, {
      force: loaded.value,
      fetchImpl: props.fetchImpl,
      hasUtoolsAi: props.hasUtoolsAi,
    })
    if (current !== requestId) return
    items.value = result.items
    source.value = result.source
    warning.value = result.warning || ''
    error.value = ''
    loaded.value = true
  } catch (err) {
    if (current !== requestId) return
    error.value = (err as Error)?.message || '获取模型列表失败，请稍后重试'
  } finally {
    if (current === requestId) loading.value = false
  }
}

watch(() => props.provider, () => {
  resetState()
})
</script>

<style scoped lang="scss">
.model-catalog-select {
  flex: 1;
  min-width: 0;
}

.catalog-toolbar {
  display: flex;
  align-items: flex-start;
  gap: 6px;

  .catalog-select {
    flex: 1;
    min-width: 0;
  }

  .el-button {
    min-height: 32px;
    flex: 0 0 auto;
  }
}

.catalog-meta {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
  margin-top: 4px;
  font-size: 11px;
  line-height: 1.5;
  color: var(--utools-text-tertiary);
}

.catalog-source {
  color: var(--utools-primary);
}

.catalog-warning,
.catalog-error,
.catalog-empty {
  margin: 4px 0 0;
  font-size: 11px;
  line-height: 1.5;
  overflow-wrap: anywhere;
}

.catalog-warning {
  color: var(--utools-text-tertiary);
}

.catalog-error {
  color: var(--el-color-danger);
}

.catalog-empty {
  color: var(--utools-text-tertiary);
}

.catalog-option-main {
  display: inline-flex;
  align-items: baseline;
  gap: 6px;
  min-width: 0;
}

.catalog-option-id {
  font-weight: 500;
}

.catalog-option-label {
  font-size: 12px;
  color: var(--utools-text-tertiary);
}

.catalog-option-tags {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  margin-left: 6px;
  font-size: 11px;
}

.catalog-option-reason {
  color: var(--utools-text-tertiary);
}

.catalog-option-cap {
  color: var(--utools-primary);
}
</style>
