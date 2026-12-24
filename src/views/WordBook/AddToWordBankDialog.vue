<template>
  <el-dialog :model-value="modelValue" title="加入单词列表" width="min(480px, 92vw)" append-to-body
             @update:model-value="emit('update:modelValue', $event)">
    <div class="add-bank-body">
      <p class="tip">将「{{ sourceLabel }}」共 {{ words.length }} 个词条加入单词列表学习（按艾宾浩斯等级 1 开始）。</p>
      <div class="bank-row">
        <span class="label">目标词库</span>
        <el-select v-model="selectedBankId" filterable style="flex: 1" :disabled="saving">
          <el-option v-for="b in bankMetas" :key="b.id" :label="`${b.name}（已有 ${b.wordCount} 词）`" :value="b.id" />
        </el-select>
      </div>
      <el-alert v-if="previewLoaded" type="info" :closable="false" show-icon
                :title="`待新增 ${preview.toAdd} 个新词，已存在跳过 ${preview.existing} 个${preview.duplicateInPage ? `，本批重复 ${preview.duplicateInPage} 个` : ''}`"
                description="已存在的单词不会覆盖原释义与学习进度。" />
      <div class="actions">
        <el-button @click="emit('update:modelValue', false)">取消</el-button>
        <el-button type="primary" :loading="saving" :disabled="!selectedBankId || preview.toAdd === 0"
                   @click="confirmAdd">加入 {{ preview.toAdd }} 个新词</el-button>
      </div>
    </div>
  </el-dialog>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { ElMessage } from 'element-plus'
import { useWordsStore } from '@/stores/words'
import { getAllWordBanks } from '@/utils/wordbank-manager'
import { buildWordBookBankCandidates, filterNewBookWords } from '@/utils/wordbook-bank-import'
import type { WordBookWord } from '@/types/word-book'
import type { WordBank } from '@/utils/wordbank-manager'

const props = defineProps<{
  modelValue: boolean
  words: WordBookWord[]
  sourceLabel?: string
}>()

const emit = defineEmits<{
  (e: 'update:modelValue', value: boolean): void
  (e: 'done', payload: { added: number; skipped: number; bankName: string; bankId: string }): void
}>()

const wordsStore = useWordsStore()
const allBanks = ref<WordBank[]>([])
const selectedBankId = ref('')
const saving = ref(false)

const bankMetas = computed(() => allBanks.value.map(b => ({ id: b.id, name: b.name, wordCount: b.words?.length ?? 0 })))
const preview = computed(() => {
  const bank = allBanks.value.find(b => b.id === selectedBankId.value)
  if (!bank) return { toAdd: 0, existing: 0, duplicateInPage: 0 }
  const { candidates, duplicateInPage } = buildWordBookBankCandidates(props.words)
  const { toAdd, existingSkipped } = filterNewBookWords(candidates, bank.words || [])
  return { toAdd: toAdd.length, existing: existingSkipped, duplicateInPage }
})
const previewLoaded = computed(() => Boolean(selectedBankId.value && allBanks.value.some(b => b.id === selectedBankId.value)))

async function onOpen() {
  allBanks.value = await getAllWordBanks()
  const current = wordsStore.currentWordBankId || 'default'
  selectedBankId.value = allBanks.value.some(b => b.id === current) ? current : (allBanks.value[0]?.id || '')
}

watch(() => props.modelValue, (v) => { if (v) void onOpen() }, { immediate: true })

async function confirmAdd() {
  if (saving.value || !selectedBankId.value) return
  saving.value = true
  try {
    // 提交前重新读一次库，避免预览与落库之间被其它窗口改动
    const fresh = await getAllWordBanks()
    const bank = fresh.find(b => b.id === selectedBankId.value)
    if (!bank) {
      ElMessage.error('目标词库不存在或已被删除')
      return
    }
    const { candidates } = buildWordBookBankCandidates(props.words)
    const { toAdd, existingSkipped } = filterNewBookWords(candidates, bank.words || [])
    if (toAdd.length && !(await wordsStore.addAndUpdateWordsToBank(bank.id, toAdd))) {
      ElMessage.error('写入词库失败，请重试')
      return
    }
    emit('update:modelValue', false)
    emit('done', { added: toAdd.length, skipped: existingSkipped, bankName: bank.name, bankId: bank.id })
  } finally {
    saving.value = false
  }
}
</script>

<style scoped lang="scss">
.add-bank-body { display: flex; flex-direction: column; gap: 14px; }
.tip { margin: 0; font-size: 13px; color: var(--utools-text-secondary); line-height: 1.5; }
.bank-row { display: flex; align-items: center; gap: 10px; .label { font-size: 13px; white-space: nowrap; } }
.actions { display: flex; justify-content: flex-end; gap: 8px; }
</style>
