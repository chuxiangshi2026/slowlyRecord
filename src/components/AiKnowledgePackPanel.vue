<template>
  <div class="ai-knowledge-panel" data-testid="ai-knowledge-panel">
    <p class="ai-hint">描述知识主题，AI 会生成一组问答条目，保存后成为可练习的自建知识集。</p>
    <el-input
        v-model="setName"
        size="small"
        maxlength="40"
        data-testid="ai-knowledge-set-name"
        placeholder="知识集名称（留空则使用 AI 生成名称）"
    />
    <el-input
        v-model="prompt"
        type="textarea"
        :rows="2"
        maxlength="300"
        show-word-limit
        data-testid="ai-knowledge-prompt"
        placeholder="如：常见物质化学式、唐宋八大家及代表作"
    />
    <div class="ai-knowledge-row">
      <span>生成数量 <el-input-number v-model="count" :min="3" :max="30" size="small" /></span>
      <el-button
          type="primary"
          plain
          :loading="generating"
          :disabled="!prompt.trim()"
          data-testid="ai-knowledge-generate"
          @click="generate"
      >生成预览</el-button>
    </div>
    <div v-if="draft" class="ai-knowledge-preview" data-testid="ai-knowledge-preview">
      <strong>{{ draft.name }}</strong>
      <span v-if="draft.description">{{ draft.description }}</span>
      <span>{{ draft.items.length }} 条</span>
      <div v-for="(item, index) in draft.items.slice(0, 6)" :key="index" class="ai-knowledge-item">
        <b>{{ item.question }}</b>
        <span>{{ item.answer }}</span>
      </div>
      <p v-if="draft.items.length > 6" class="ai-hint">其余 {{ draft.items.length - 6 }} 条将一并保存</p>
    </div>
    <div class="ai-knowledge-actions">
      <el-button
          type="primary"
          :loading="saving"
          :disabled="!draft"
          data-testid="ai-knowledge-save"
          @click="save"
      >保存为自建知识集</el-button>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref } from 'vue'
import { ElMessage } from 'element-plus'
import { useKnowledgeMemoryStore } from '@/stores/knowledgeMemory'
import { generateKnowledgePackDraft, type AiKnowledgePackDraft } from '@/utils/ai-content-gen'

const props = defineProps<{
  defaultSetName?: string
}>()

const emit = defineEmits<{
  (e: 'saved', name: string): void
}>()

const store = useKnowledgeMemoryStore()
const setName = ref(props.defaultSetName || '')
const prompt = ref('')
const count = ref(10)
const generating = ref(false)
const saving = ref(false)
const draft = ref<AiKnowledgePackDraft | null>(null)

async function generate() {
  if (!prompt.value.trim() || generating.value) return
  generating.value = true
  try {
    draft.value = await generateKnowledgePackDraft({
      prompt: prompt.value,
      setName: setName.value.trim() || undefined,
      count: count.value,
    })
    if (!setName.value.trim()) setName.value = draft.value.name
  } catch (error) {
    ElMessage.error((error as Error)?.message || 'AI 生成知识库失败')
  } finally {
    generating.value = false
  }
}

async function save() {
  const current = draft.value
  if (!current || saving.value) return
  const finalSetName = setName.value.trim() || current.name
  saving.value = true
  try {
    for (const item of current.items) {
      await store.addCustomItem({
        setName: finalSetName,
        question: item.question,
        answer: item.answer,
        tags: item.tags,
      })
    }
    if (typeof (store as any).loadCustomItems === 'function') {
      await (store as any).loadCustomItems()
    }
    ElMessage.success(`已保存自建知识集「${finalSetName}」（${current.items.length} 条）`)
    emit('saved', finalSetName)
    draft.value = null
  } catch (error) {
    ElMessage.error((error as Error)?.message || '保存知识集失败')
  } finally {
    saving.value = false
  }
}
</script>

<style scoped lang="scss">
.ai-knowledge-panel {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 10px;
  margin-bottom: 10px;
  border: 1px solid var(--utools-border-divider);
  border-radius: 8px;
  background: var(--utools-bg-card);
}

.ai-hint {
  margin: 0;
  color: var(--utools-text-tertiary);
  font-size: 12px;
  line-height: 1.5;
}

.ai-knowledge-row,
.ai-knowledge-actions {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 10px;
  font-size: 12px;
  color: var(--utools-text-secondary);

  span {
    display: inline-flex;
    align-items: center;
    gap: 4px;
  }
}

.ai-knowledge-preview {
  display: flex;
  flex-direction: column;
  gap: 4px;
  max-height: 220px;
  overflow-y: auto;
  padding: 8px 9px;
  border-radius: 8px;
  background: var(--utools-bg-secondary);
  font-size: 12px;
  color: var(--utools-text-secondary);
}

.ai-knowledge-item {
  display: flex;
  flex-direction: column;
  gap: 1px;
  font-size: 11px;

  b {
    color: var(--utools-text-primary);
    font-size: 12px;
  }
}
</style>
