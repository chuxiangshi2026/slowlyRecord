<template>
  <el-dialog
      v-model="visible"
      :title="dialogTitle"
      width="min(680px, 92vw)"
      append-to-body
      destroy-on-close
  >
    <div class="ai-word-dialog" data-testid="ai-word-dialog">
      <p class="ai-step-hint">{{ hintText }}</p>
      <el-input
          v-model="prompt"
          type="textarea"
          :rows="3"
          maxlength="400"
          show-word-limit
          data-testid="ai-word-prompt"
          :placeholder="mode === 'generate' ? '如：生成雅思高频形容词、商务英语动词短语' : '可选：如重点检查拼写、音标和释义准确性'"
      />
      <div v-if="mode === 'generate'" class="ai-count-row">
        <span>生成数量</span>
        <el-input-number v-model="count" :min="3" :max="30" size="small" />
      </div>
      <div v-else class="ai-fix-scope">
        <el-checkbox v-model="onlyIssues" data-testid="ai-word-only-issues">仅检查缺失/可疑项（缺释义、释义与单词相同、缺音标）</el-checkbox>
        <span class="ai-scope-hint">
          {{ scopeLabel || `当前范围 ${scopeWords.length} 词` }} · 待检查 {{ candidates.length }} 词
          <template v-if="candidates.length > MAX_FIX_WORDS">（单次最多检查 {{ MAX_FIX_WORDS }} 词，请用筛选或批量选择缩小范围）</template>
        </span>
      </div>
      <div class="ai-actions">
        <el-button
            type="primary"
            :loading="generating"
            :disabled="generateDisabled"
            data-testid="ai-word-generate"
            @click="runAi"
        >{{ mode === 'generate' ? 'AI 生成' : 'AI 检查并修正' }}</el-button>
        <span v-if="tooManyCandidates" class="ai-hint">范围较大时建议先用筛选/批量选择缩小到 {{ MAX_FIX_WORDS }} 词内。</span>
        <span v-else-if="mode === 'fix' && onlyIssues && !candidates.length" class="ai-hint">当前范围未发现缺失项，可取消勾选检查全部词条。</span>
      </div>

      <template v-if="previewItems.length">
        <div class="draft-summary">
          <template v-if="mode === 'generate'">
            <strong>将新增 {{ previewItems.length }} 个词条</strong>
          </template>
          <template v-else>
            <strong>修正后预览（检查 {{ checkedWords.length }} 词，{{ changedCount }} 条有改动）</strong>
          </template>
        </div>
        <div class="draft-list">
          <div v-for="(item, index) in previewList" :key="item._id || `${item.text}-${index}`" class="draft-word">
            <div class="draft-word-head">
              <strong>{{ item.text }}</strong>
              <span v-if="item.phonetic">{{ item.phonetic }}</span>
              <span class="draft-explains">{{ item.explains }}</span>
            </div>
            <div v-if="item.examples?.length" class="draft-example">
              {{ item.examples[0].english }}<template v-if="item.examples[0].chinese"> — {{ item.examples[0].chinese }}</template>
            </div>
            <div v-if="mode === 'fix' && originalOf(item)" class="draft-change">
              原：{{ originalLabel(originalOf(item)!) }}
            </div>
          </div>
          <p v-if="previewItems.length > previewList.length" class="draft-more">
            其余 {{ previewItems.length - previewList.length }} 条已省略预览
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
          data-testid="ai-word-apply"
          @click="apply"
      >{{ mode === 'generate' ? '添加到词库' : '应用修正' }}</el-button>
    </template>
  </el-dialog>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { ElMessage } from 'element-plus'
import type { Word } from '@/types/words'
import {
  collectWordListIssues,
  fixWordListDraft,
  generateWordListDraft,
  type AiWordListItem,
} from '@/utils/ai-content-gen'

export type AiWordListMode = 'generate' | 'fix'

export interface AiWordListApplyPayload {
  mode: AiWordListMode
  entries?: AiWordListItem[]
  fixed?: AiWordListItem[]
}

const MAX_FIX_WORDS = 40

const props = defineProps<{
  modelValue: boolean
  mode: AiWordListMode
  bankName?: string
  languageName?: string
  existingWords: string[]
  scopeWords: Word[]
  scopeLabel?: string
}>()

const emit = defineEmits<{
  (e: 'update:modelValue', value: boolean): void
  (e: 'apply', payload: AiWordListApplyPayload): void
}>()

const visible = computed({
  get: () => props.modelValue,
  set: (value: boolean) => emit('update:modelValue', value),
})

const prompt = ref('')
const count = ref(8)
const onlyIssues = ref(true)
const generating = ref(false)
const applying = ref(false)
const generated = ref<AiWordListItem[]>([])
const fixed = ref<AiWordListItem[]>([])

const dialogTitle = computed(() => props.mode === 'generate' ? 'AI 生成 / 扩展词库' : 'AI 检查缺失与错误')
const hintText = computed(() => props.mode === 'generate'
  ? `输入主题或要求，AI 会生成可加入「${props.bankName || '当前词库'}」的${props.languageName || '英语'}词条（自动排除已有单词）。`
  : `AI 会检查「${props.bankName || '当前词库'}」词条拼写/书写、中文释义、读音和例句问题，保持词条顺序不变；可先预览再应用。`)
const candidates = computed(() => props.mode !== 'fix'
  ? []
  : (onlyIssues.value ? collectWordListIssues(props.scopeWords) : props.scopeWords))
const tooManyCandidates = computed(() => candidates.value.length > MAX_FIX_WORDS)
const checkedWords = computed(() => candidates.value.slice(0, MAX_FIX_WORDS))
const generateDisabled = computed(() => {
  if (generating.value) return true
  if (props.mode === 'generate') return !prompt.value.trim()
  return !checkedWords.value.length
})
const previewItems = computed(() => props.mode === 'generate' ? generated.value : fixed.value)
const previewList = computed(() => previewItems.value.slice(0, 8))
const canApply = computed(() => !generating.value && previewItems.value.length > 0)

const scopeById = computed(() => new Map(props.scopeWords.map(word => [word._id, word])))

function originalOf(item: AiWordListItem): Word | undefined {
  return item._id ? scopeById.value.get(item._id) : undefined
}

function originalLabel(word: Word): string {
  return `${word.text}：${word.explains}${word.phonetic ? ` ${word.phonetic}` : ''}`
}

function wordDiffers(original: Word, item: AiWordListItem): boolean {
  return original.text !== item.text
    || original.explains !== item.explains
    || String(original.phonetic || '') !== String(item.phonetic || '')
    || JSON.stringify(original.examples || []) !== JSON.stringify(item.examples || [])
}
const changedCount = computed(() => {
  if (props.mode !== 'fix') return 0
  return fixed.value.filter(item => {
    const original = originalOf(item)
    return original ? wordDiffers(original, item) : false
  }).length
})

const reset = () => {
  prompt.value = ''
  count.value = props.mode === 'generate' ? 8 : 5
  onlyIssues.value = true
  generating.value = false
  applying.value = false
  generated.value = []
  fixed.value = []
}

watch(visible, (open) => {
  if (open) reset()
})

async function runAi() {
  if (generating.value) return
  if (props.mode === 'generate' && !prompt.value.trim()) {
    ElMessage.warning('请先填写生成要求')
    return
  }
  const words = checkedWords.value
  if (props.mode === 'fix' && !words.length) {
    ElMessage.info('当前范围没有需要检查的词条')
    return
  }
  generating.value = true
  generated.value = []
  fixed.value = []
  try {
    if (props.mode === 'generate') {
      generated.value = await generateWordListDraft({
        prompt: prompt.value,
        bankName: props.bankName,
        languageName: props.languageName,
        existingWords: props.existingWords,
        count: count.value,
      })
    } else {
      fixed.value = await fixWordListDraft({
        words: words.map(word => ({
          _id: word._id,
          text: word.text,
          explains: word.explains,
          phonetic: word.phonetic,
          examples: word.examples,
        })),
        prompt: prompt.value,
        languageName: props.languageName,
      })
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
  if (props.mode === 'generate') {
    emit('apply', { mode: 'generate', entries: generated.value })
  } else {
    emit('apply', { mode: 'fix', fixed: fixed.value })
  }
  applying.value = false
  visible.value = false
}
</script>

<style scoped lang="scss">
.ai-word-dialog {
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

.ai-fix-scope {
  display: flex;
  flex-direction: column;
  gap: 3px;
}

.ai-scope-hint {
  font-size: 11px;
  color: var(--utools-text-tertiary);
  line-height: 1.5;
}

.ai-actions {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 10px;
}

.ai-hint {
  font-size: 12px;
  color: var(--utools-text-tertiary);
}

.draft-summary {
  padding: 8px 10px;
  border-radius: 8px;
  background: var(--utools-bg-card);
  border: 1px solid var(--utools-border-divider);
  font-size: 12px;
  color: var(--utools-text-secondary);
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
