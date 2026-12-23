<template>
  <div class="ai-model-switcher">
    <el-select
        v-if="providerOptions.length"
        data-testid="ai-provider-switcher"
        class="ai-provider-switcher-select"
        :model-value="provider"
        :disabled="disabled"
        :placeholder="providersTitle"
        filterable
        :teleported="false"
        aria-label="模型厂商"
        @update:model-value="onSelectProvider"
    >
      <el-option
          v-for="item in providerOptions"
          :key="item.value"
          :label="item.label"
          :value="item.value"
          :data-provider="item.value"
      />
    </el-select>
    <el-select
        data-testid="ai-model-switcher"
        class="ai-model-switcher-select"
        :model-value="model"
        :aria-labelledby="labelledby"
        :disabled="disabled"
        :loading="loading"
        :placeholder="loading ? '加载模型中…' : '选择模型'"
        filterable
        default-first-option
        :teleported="false"
        @visible-change="onVisibleChange"
        @update:model-value="onSelect"
    >
      <el-option
          v-if="model && !hasCurrentOption"
          data-testid="ai-model-current-option"
          :label="model"
          :value="model"
      />
      <el-option
          v-for="item in chatItems"
          :key="item.id"
          data-testid="ai-model-switcher-option"
          :data-model-id="item.id"
          :label="item.id"
          :value="item.id"
      >
        <span class="switcher-option">
          <span class="switcher-id">{{ item.id }}</span>
          <el-tag v-if="item.recommended" size="small" disable-transitions type="success">推荐</el-tag>
        </span>
      </el-option>
    </el-select>
    <span v-if="loading" class="switcher-hint">正在获取模型列表…</span>
    <span v-else-if="error" class="switcher-error" data-testid="ai-model-switcher-error">{{ error }}</span>
    <span v-else-if="warning" class="switcher-hint" data-testid="ai-model-switcher-warning">{{ warning }}</span>
    <span v-else-if="loaded" class="switcher-hint">{{ sourceText }}</span>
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

interface AiProviderOption {
  value: string
  label: string
  credential: ModelCatalogCredential
  hasUtoolsAi?: boolean
}

const props = defineProps<{
  provider: string
  model: string
  credential: ModelCatalogCredential
  providers?: AiProviderOption[]
  providersTitle?: string
  labelledby?: string
  hasUtoolsAi?: boolean
  fetchImpl?: typeof fetch
  disabled?: boolean
}>()

const emit = defineEmits<{
  (e: 'update:modelValue', value: string): void
  (e: 'update:provider', value: string): void
}>()

const items = ref<ModelCatalogItem[]>([])
const source = ref<ModelCatalogResult['source'] | ''>('')
const warning = ref('')
const error = ref('')
const loading = ref(false)
const loaded = ref(false)
let requestId = 0

const providerOptions = computed(() => props.providers || [])
const chatItems = computed(() => items.value.filter(isChatModel))
const hasCurrentOption = computed(() =>
  !props.model || chatItems.value.some(item => item.id === props.model)
)
const sourceText = computed(() => {
  if (source.value === 'online') return '在线目录'
  if (source.value === 'bundled') return '内置官方目录'
  if (source.value === 'mixed') return '在线目录 + 内置官方目录'
  return ''
})

function isChatModel(item: ModelCatalogItem): boolean {
  return (item.kind || 'chat') === 'chat' && item.capabilities?.chat !== false
}

const onSelect = (value: string) => {
  emit('update:modelValue', value || '')
}

const onSelectProvider = (value: string) => {
  emit('update:provider', value || '')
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
  if (loading.value || props.disabled) return
  const current = ++requestId
  loading.value = true
  error.value = ''
  try {
    const result = await listProviderModels(props.provider, props.credential || {}, {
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

function onVisibleChange(visible: boolean) {
  if (!visible || loaded.value || loading.value) return
  void loadModels()
}

watch(() => props.provider, () => {
  resetState()
})
</script>

<style scoped lang="scss">
.ai-model-switcher {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 6px;
  min-width: 0;
  flex: 1 1 220px;
}

.ai-provider-switcher-select {
  min-width: 120px;
  max-width: 100%;
  flex: 0 1 140px;
}

.ai-model-switcher-select {
  min-width: 180px;
  max-width: 100%;
  flex: 1 1 200px;
}

.switcher-option {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
}

.switcher-id {
  overflow: hidden;
  text-overflow: ellipsis;
}

.switcher-reason {
  font-size: 11px;
  color: var(--utools-text-tertiary);
}

.switcher-hint {
  font-size: 11px;
  color: var(--utools-text-tertiary);
  white-space: nowrap;
}

.switcher-error {
  font-size: 11px;
  color: var(--el-color-danger);
  overflow-wrap: anywhere;
}
</style>
