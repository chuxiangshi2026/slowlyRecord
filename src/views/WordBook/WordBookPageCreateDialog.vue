<template>
  <el-dialog :model-value="modelValue" title="添加学习页" width="min(500px, 92vw)" class="sr-dialog-scroll-body"
             append-to-body :close-on-click-modal="false" @open="reset"
             @update:model-value="(value: boolean) => emit('update:modelValue', value)">
    <el-tabs v-model="activeTab">
      <el-tab-pane label="手动创建" name="manual">
        <el-form label-position="top" class="create-form">
          <el-form-item label="学习页名称" required>
            <el-input v-model="name" maxlength="40" placeholder="如：old 篇" @input="nameTouched = true"/>
          </el-form-item>
          <el-form-item label="中心类型">
            <el-select v-model="keyType">
              <el-option v-for="option in keyTypeOptions" :key="option.value" :label="option.label" :value="option.value"/>
            </el-select>
          </el-form-item>
          <el-form-item label="中心文本">
            <el-input v-model="keyValue" maxlength="40" placeholder="如 old / port / əʊ / 身体" @input="syncName"/>
          </el-form-item>
          <el-form-item label="中心解释">
            <el-input v-model="keyDescription" maxlength="80" placeholder="如：本页单词都包含 old"/>
          </el-form-item>
        </el-form>
        <el-alert type="info" :closable="false" title="先创建空页，进入后即可搜索词库或直接输入单词。"/>
      </el-tab-pane>
      <el-tab-pane v-if="aiAssistantEnabled" label="AI 生成" name="ai">
        <div class="ai-page-create" data-testid="wordbook-create-ai-tab">
          <p class="ai-page-hint">描述主题、词根或词缀，AI 会生成页名、中心、构词提示和单词列表。</p>
          <el-input
              v-model="aiPrompt"
              type="textarea"
              :rows="3"
              maxlength="300"
              show-word-limit
              data-testid="wordbook-create-ai-prompt"
              placeholder="如：生成 port 词根高频词学习页，包含构词提示"
          />
          <div class="ai-page-count">
            <span>生成数量</span>
            <el-input-number v-model="aiCount" :min="3" :max="20" size="small" />
            <el-button
                type="primary"
                plain
                :loading="aiGenerating"
                :disabled="!aiPrompt.trim()"
                data-testid="wordbook-create-ai-generate"
                @click="runAiGenerate"
            >生成页面预览</el-button>
          </div>
          <template v-if="aiDraft">
            <div class="ai-page-preview" data-testid="wordbook-create-ai-preview">
              <strong>{{ aiDraft.name }}</strong>
              <span>中心：{{ keyTypeLabel(aiDraft.key.type) }} · {{ aiDraft.key.value }}</span>
              <span v-if="aiDraft.note">构词提示：{{ aiDraft.note }}</span>
              <div class="ai-page-words">
                <div v-for="word in aiDraft.words.slice(0, 8)" :key="word.text" class="ai-page-word">
                  <b>{{ word.text }}</b>
                  <span v-if="word.phonetic">{{ word.phonetic }}</span>
                  <span>{{ word.explains }}</span>
                </div>
                <p v-if="aiDraft.words.length > 8" class="ai-page-more">其余 {{ aiDraft.words.length - 8 }} 词将一并创建</p>
              </div>
            </div>
          </template>
        </div>
      </el-tab-pane>
    </el-tabs>
    <template #footer>
      <el-button :disabled="saving || aiGenerating" @click="emit('update:modelValue', false)">取消</el-button>
      <el-button type="primary" :disabled="!canCreate" :loading="saving" @click="createPage">
        {{ activeTab === 'ai' ? '创建并打开学习页' : '创建并添加单词' }}
      </el-button>
    </template>
  </el-dialog>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import { ElMessage } from 'element-plus'
import { useWordBookStore } from '@/stores/wordBook'
import { WORD_BOOK_KEY_TYPE_LABEL, getDefaultPageName } from '@/utils/word-book'
import { useAiAssistantEnabled } from '@/utils/use-ai-assistant-enabled'
import { generateWordBookPageDraft, type AiWordBookPageDraft } from '@/utils/ai-content-gen'
import type { WordBookKeyType } from '@/types/word-book'

const props = defineProps<{
  modelValue: boolean
  bookId: string
  chapterId: string
}>()
const emit = defineEmits<{
  (e: 'update:modelValue', value: boolean): void
  (e: 'created', pageId: string, addWord?: boolean): void
}>()
const store = useWordBookStore()
const aiAssistantEnabled = useAiAssistantEnabled()
const activeTab = ref<'manual' | 'ai'>('manual')
const aiPrompt = ref('')
const aiCount = ref(8)
const aiGenerating = ref(false)
const aiDraft = ref<AiWordBookPageDraft | null>(null)
const name = ref('')
const nameTouched = ref(false)
const keyType = ref<WordBookKeyType>('letters')
const keyValue = ref('')
const keyDescription = ref('')
const saving = ref(false)

const keyTypeOptions = computed(() => (Object.keys(WORD_BOOK_KEY_TYPE_LABEL) as WordBookKeyType[]).map(value => ({
  value,
  label: WORD_BOOK_KEY_TYPE_LABEL[value],
})))

function keyTypeLabel(type: WordBookKeyType) {
  return WORD_BOOK_KEY_TYPE_LABEL[type] || '主题'
}

function reset() {
  name.value = ''
  nameTouched.value = false
  keyType.value = 'letters'
  keyValue.value = ''
  keyDescription.value = ''
  activeTab.value = 'manual'
  aiPrompt.value = ''
  aiCount.value = 8
  aiGenerating.value = false
  aiDraft.value = null
}

const canCreate = computed(() => activeTab.value === 'ai' ? !!aiDraft.value : !!name.value.trim())

async function runAiGenerate() {
  if (!aiPrompt.value.trim() || aiGenerating.value) return
  aiGenerating.value = true
  try {
    aiDraft.value = await generateWordBookPageDraft({
      prompt: aiPrompt.value,
      count: aiCount.value,
    })
  } catch (error) {
    ElMessage.error((error as Error)?.message || 'AI 生成失败，请稍后重试')
  } finally {
    aiGenerating.value = false
  }
}

function syncName() {
  if (!nameTouched.value) name.value = getDefaultPageName({ type: keyType.value, value: keyValue.value.trim() }, 1, 1)
}

async function createPage() {
  const useAi = activeTab.value === 'ai' && !!aiDraft.value
  if (!canCreate.value || saving.value) return
  saving.value = true
  try {
    const claimed = await store.claimSampleBook(props.bookId)
    if (!claimed.ok) {
      ElMessage.error(claimed.message || '示例转换失败')
      return
    }
    const draft = useAi ? aiDraft.value! : null
    const result = await store.createPage({
      bookId: props.bookId,
      chapterId: props.chapterId,
      name: draft ? draft.name : name.value.trim(),
      key: draft ? draft.key : {
        type: keyType.value,
        value: keyValue.value.trim(),
        description: keyDescription.value.trim() || undefined,
      },
      words: draft ? draft.words : [],
      ...(draft?.note ? { note: draft.note } : {}),
      source: { bankName: draft ? 'AI 生成' : '手动编排' },
    })
    if (!result.ok || !result.item) {
      ElMessage.error(result.message || '创建学习页失败')
      return
    }
    emit('update:modelValue', false)
    emit('created', result.item._id, !useAi)
  } finally {
    saving.value = false
  }
}
</script>

<style scoped lang="scss">
.create-form {
  :deep(.el-form-item) {
    margin-bottom: 12px;
  }

  :deep(.el-select) {
    width: 100%;
  }
}

.ai-page-create {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.ai-page-hint {
  margin: 0;
  color: var(--utools-text-tertiary);
  font-size: 12px;
  line-height: 1.6;
}

.ai-page-count {
  display: flex;
  align-items: center;
  gap: 10px;
  font-size: 12px;
  color: var(--utools-text-secondary);
}

.ai-page-preview {
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding: 10px;
  border: 1px solid var(--utools-border-divider);
  border-radius: 8px;
  background: var(--utools-bg-card);
  font-size: 12px;
  color: var(--utools-text-secondary);
}

.ai-page-words {
  display: flex;
  flex-direction: column;
  gap: 4px;
  max-height: 180px;
  overflow-y: auto;
  margin-top: 4px;
}

.ai-page-word {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  align-items: baseline;
  font-size: 12px;

  b { color: var(--utools-text-primary); }
  span { color: var(--utools-text-tertiary); }
}

.ai-page-more {
  margin: 2px 0 0;
  font-size: 11px;
  color: var(--utools-text-tertiary);
}
</style>
