<template>
  <el-dialog
      v-model="visible"
      :title="dialogTitle"
      width="min(680px, 92vw)"
      append-to-body
      destroy-on-close
  >
    <div class="ai-wordbook-dialog" data-testid="ai-wordbook-dialog">
      <p class="ai-step-hint">{{ hintText }}</p>
      <el-input
          v-model="prompt"
          type="textarea"
          :rows="3"
          maxlength="400"
          show-word-limit
          data-testid="ai-wordbook-prompt"
          :placeholder="placeholder"
      />
      <div v-if="mode !== 'fix'" class="ai-count-row">
        <span>生成数量</span>
        <el-input-number v-model="count" :min="2" :max="mode === 'page' ? 20 : 12" size="small" />
      </div>
      <div class="ai-actions">
        <el-button
            type="primary"
            :loading="generating"
            :disabled="mode !== 'fix' && !prompt.trim()"
            data-testid="ai-wordbook-generate"
            @click="runAi"
        >{{ generateLabel }}</el-button>
        <span class="ai-hint">{{ isFix ? '同一词条会保留原有 ID、来源和顺序。' : '生成后可先预览，再一键写入词集。' }}</span>
      </div>

      <template v-if="cardWords.length">
        <div class="draft-summary">
          <template v-if="mode === 'page' && pageDraft">
            <strong>{{ pageDraft.name }}</strong>
            <span>中心：{{ pageDraft.key.type }} · {{ pageDraft.key.value }}</span>
            <span v-if="pageDraft.note">构词提示：{{ pageDraft.note }}</span>
          </template>
          <template v-else-if="mode === 'cards'">
            <strong>将添加 {{ cardWords.length }} 张新词卡</strong>
          </template>
          <template v-else>
            <strong>修正后预览（共 {{ cardWords.length }} 词，{{ changedCount }} 条有改动）</strong>
          </template>
        </div>
        <div class="draft-list">
          <div v-for="(word, index) in previewWords" :key="`${word.text}-${index}`" class="draft-word">
            <div class="draft-word-head">
              <strong>{{ word.text }}</strong>
              <span v-if="word.phonetic">{{ word.phonetic }}</span>
              <span class="draft-explains">{{ word.explains }}</span>
            </div>
            <div v-if="word.memoryTip" class="draft-tip">💡 {{ word.memoryTip }}</div>
            <div v-if="word.examples?.length" class="draft-example">
              {{ word.examples[0].english }}<template v-if="word.examples[0].chinese"> — {{ word.examples[0].chinese }}</template>
            </div>
            <div v-if="mode === 'fix' && changeOf(index)" class="draft-change">
              原：{{ changeOf(index) }}
            </div>
          </div>
          <p v-if="mode === 'fix' && cardWords.length > previewWords.length" class="draft-more">
            其余 {{ cardWords.length - previewWords.length }} 个词未改动
          </p>
        </div>
      </template>
    </div>
    <template #footer>
      <el-button @click="visible = false">取消</el-button>
      <el-button
          type="primary"
          :loading="applying"
          :disabled="!canApply"
          data-testid="ai-wordbook-apply"
          @click="apply"
      >{{ applyLabel }}</el-button>
    </template>
  </el-dialog>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { ElMessage } from 'element-plus'
import type { WordBookPage, WordBookWord } from '@/types/word-book'
import {
  fixWordBookPageDraft,
  generateWordBookPageDraft,
  generateWordCardsDraft,
  type AiWordBookPageDraft,
} from '@/utils/ai-content-gen'

export type AiWordBookMode = 'cards' | 'page' | 'fix'

export interface AiWordBookApplyPayload {
  mode: AiWordBookMode
  words?: WordBookWord[]
  page?: AiWordBookPageDraft
  fix?: AiWordBookPageDraft
}

const props = defineProps<{
  modelValue: boolean
  mode: AiWordBookMode
  page: WordBookPage
  bookName?: string
}>()

const emit = defineEmits<{
  (e: 'update:modelValue', value: boolean): void
  (e: 'apply', payload: AiWordBookApplyPayload): void
}>()

const visible = computed({
  get: () => props.modelValue,
  set: (value: boolean) => emit('update:modelValue', value),
})

const prompt = ref('')
const count = ref(6)
const generating = ref(false)
const applying = ref(false)
const cardWords = ref<WordBookWord[]>([])
const pageDraft = ref<AiWordBookPageDraft | null>(null)
const fixDraft = ref<AiWordBookPageDraft | null>(null)

const dialogTitle = computed(() => {
  if (props.mode === 'page') return 'AI 生成新学习页'
  if (props.mode === 'fix') return 'AI 修正本页内容'
  return 'AI 生成词卡'
})
const hintText = computed(() => {
  if (props.mode === 'page') return '描述主题、词根或词缀，AI 会生成中心、构词提示和一整页可直接学习的单词。'
  if (props.mode === 'fix') return 'AI 会校对拼写、释义、音标、例句和记忆点；可补充修正要求，应用前可预览改动。'
  return '为当前学习页补充主题相关的新词卡，自动排除已有单词。'
})
const placeholder = computed(() => {
  if (props.mode === 'page') return '如：生成 port 词根的高频词学习页，包含构词提示'
  if (props.mode === 'fix') return '可选：如重点检查音标和例句翻译'
  return '可选：如补充 TOEFL 高频词、动词短语'
})
const generateLabel = computed(() => props.mode === 'fix' ? 'AI 修正' : 'AI 生成')
const applyLabel = computed(() => {
  if (props.mode === 'page') return '创建并打开'
  if (props.mode === 'fix') return '应用修正'
  return '添加到本页'
})
const isFix = computed(() => props.mode === 'fix')

const previewWords = computed(() => cardWords.value.slice(0, 8))
const canApply = computed(() => {
  if (generating.value) return false
  if (props.mode === 'page') return !!pageDraft.value && pageDraft.value.words.length > 0
  if (props.mode === 'fix') return !!fixDraft.value && fixDraft.value.words.length > 0
  return cardWords.value.length > 0
})

function wordChanged(original: WordBookWord, fixed: WordBookWord): boolean {
  return ['text', 'explains', 'phonetic', 'memoryTip', 'note'].some(key =>
    String((original as any)[key] || '') !== String((fixed as any)[key] || ''),
  ) || JSON.stringify(original.examples || []) !== JSON.stringify(fixed.examples || [])
}
const changedIndexes = computed(() => {
  if (props.mode !== 'fix' || !fixDraft.value) return []
  const indexes: number[] = []
  props.page.words.forEach((word, index) => {
    const fixed = fixDraft.value!.words[index]
    if (fixed && wordChanged(word, fixed)) indexes.push(index)
  })
  return indexes
})
const changedCount = computed(() => changedIndexes.value.length)
function changeOf(index: number): string {
  const original = props.page.words[index]
  if (!original) return ''
  return `${original.text}：${original.explains}${original.phonetic ? ` ${original.phonetic}` : ''}`
}

const reset = () => {
  prompt.value = ''
  count.value = props.mode === 'page' ? 8 : 5
  generating.value = false
  applying.value = false
  cardWords.value = []
  pageDraft.value = null
  fixDraft.value = null
}

watch(visible, (open) => {
  if (open) reset()
})

async function runAi() {
  if (generating.value) return
  if (props.mode !== 'fix' && !prompt.value.trim()) {
    ElMessage.warning('请先填写生成要求')
    return
  }
  generating.value = true
  cardWords.value = []
  pageDraft.value = null
  fixDraft.value = null
  try {
    if (props.mode === 'cards') {
      cardWords.value = await generateWordCardsDraft({
        prompt: prompt.value,
        pageName: props.page.name,
        key: props.page.key,
        existingWords: props.page.words.map(word => word.text),
        count: count.value,
      })
    } else if (props.mode === 'page') {
      const draft = await generateWordBookPageDraft({
        prompt: prompt.value,
        bookName: props.bookName,
        count: count.value,
      })
      pageDraft.value = draft
      cardWords.value = draft.words
    } else {
      const draft = await fixWordBookPageDraft({
        pageName: props.page.name,
        key: props.page.key,
        note: props.page.note,
        words: props.page.words,
        prompt: prompt.value,
      })
      fixDraft.value = draft
      cardWords.value = draft.words
    }
  } catch (error) {
    ElMessage.error((error as Error)?.message || 'AI 生成失败，请稍后重试')
  } finally {
    generating.value = false
  }
}

function apply() {
  if (!canApply.value) return
  applying.value = true
  if (props.mode === 'page' && pageDraft.value) {
    emit('apply', { mode: 'page', page: pageDraft.value })
  } else if (props.mode === 'fix' && fixDraft.value) {
    emit('apply', { mode: 'fix', fix: fixDraft.value })
  } else {
    emit('apply', { mode: 'cards', words: cardWords.value })
  }
  applying.value = false
  visible.value = false
}
</script>

<style scoped lang="scss">
.ai-wordbook-dialog {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.ai-step-hint {
  margin: 0;
  color: var(--utools-text-tertiary);
  font-size: 12px;
  line-height: 1.6;
}

.ai-count-row {
  display: flex;
  align-items: center;
  gap: 10px;
  font-size: 12px;
  color: var(--utools-text-secondary);
}

.ai-actions {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 10px;
}

.ai-hint {
  color: var(--utools-text-tertiary);
  font-size: 12px;
}

.draft-summary {
  display: flex;
  flex-direction: column;
  gap: 3px;
  padding: 8px 10px;
  border-radius: 8px;
  background: var(--utools-bg-card);
  border: 1px solid var(--utools-border-divider);
  font-size: 12px;
  color: var(--utools-text-secondary);
  line-height: 1.5;
}

.draft-list {
  max-height: 300px;
  overflow-y: auto;
  display: flex;
  flex-direction: column;
  gap: 6px;
  padding-right: 2px;
}

.draft-word {
  padding: 7px 9px;
  border-radius: 8px;
  border: 1px solid var(--utools-border-divider);
  background: var(--utools-bg-card);
  font-size: 12px;
  line-height: 1.5;
}

.draft-word-head {
  display: flex;
  align-items: baseline;
  flex-wrap: wrap;
  gap: 6px;
  color: var(--utools-text-primary);

  strong {
    font-size: 13px;
  }

  span {
    color: var(--utools-text-tertiary);
    font-size: 11px;
  }

  .draft-explains {
    color: var(--utools-text-secondary);
    font-size: 12px;
  }
}

.draft-tip,
.draft-example,
.draft-change,
.draft-more {
  margin-top: 3px;
  color: var(--utools-text-tertiary);
  font-size: 11px;
  overflow-wrap: anywhere;
}

.draft-change {
  color: var(--utools-text-secondary);
}
</style>
