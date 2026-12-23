<template>
  <el-dialog
      v-model="visible"
      :title="mode === 'generate' ? 'AI 生成词集' : 'AI 修正词集'"
      width="min(680px, 92vw)"
      append-to-body
      destroy-on-close
  >
    <div class="ai-book-dialog" data-testid="ai-book-dialog">
      <template v-if="mode === 'generate'">
        <p class="ai-hint">描述词集主题，AI 会生成书名、说明和按章节编排的学习页。</p>
        <el-input
            v-model="prompt"
            type="textarea"
            :rows="3"
            maxlength="400"
            show-word-limit
            data-testid="ai-book-prompt"
            placeholder="如：生成一本按词根编排序的英语词集，2 章，每章 2 页"
        />
        <div class="ai-number-row">
          <span>章节 <el-input-number v-model="chapterCount" :min="1" :max="4" size="small" /></span>
          <span>每章页数 <el-input-number v-model="pagesPerChapter" :min="1" :max="5" size="small" /></span>
          <span>每页词数 <el-input-number v-model="wordsPerPage" :min="4" :max="12" size="small" /></span>
          <el-button
              type="primary"
              plain
              :loading="generating"
              :disabled="!prompt.trim()"
              data-testid="ai-book-generate"
              @click="generateBook"
          >生成预览</el-button>
        </div>
        <div v-if="bookDraft" class="ai-book-preview" data-testid="ai-book-preview">
          <strong>{{ bookDraft.name }}</strong>
          <span v-if="bookDraft.desc">{{ bookDraft.desc }}</span>
          <span>{{ bookDraft.chapters.length }} 章 · {{ previewPageCount }} 页 · {{ previewWordCount }} 词</span>
          <div v-for="chapter in bookDraft.chapters" :key="chapter.name" class="ai-book-chapter">
            <b>{{ chapter.name }}</b>
            <span v-for="page in chapter.pages" :key="page.name" class="ai-book-page-line">
              {{ page.name }}（{{ page.words.length }} 词）
            </span>
          </div>
        </div>
      </template>

      <template v-else>
        <p class="ai-hint">选择已有词集，AI 检查拼写、释义、音标、例句的缺失或错误；应用前可先预览修正结果。</p>
        <el-select v-model="selectedBookId" filterable placeholder="选择要修正的词集" style="width: 100%" data-testid="ai-book-fix-select">
          <el-option v-for="book in books" :key="book._id" :label="book.name" :value="book._id" />
        </el-select>
        <el-input
            v-model="prompt"
            type="textarea"
            :rows="2"
            maxlength="300"
            data-testid="ai-book-fix-prompt"
            placeholder="可选修正要求；留空时只检查有缺失/可疑项的学习页"
        />
        <div class="ai-actions">
          <el-button
              type="primary"
              plain
              :loading="generating"
              :disabled="!selectedBookId"
              data-testid="ai-book-fix-generate"
              @click="runFix"
          >检查并修正</el-button>
          <span v-if="generating" class="ai-hint">{{ fixProgress }}</span>
        </div>
        <div v-if="fixPlans.length" class="ai-book-preview" data-testid="ai-book-fix-preview">
          <strong>将修正 {{ fixPlans.length }} 个学习页，{{ changedWordCount }} 个词条有改动</strong>
          <div v-for="plan in fixPlans.slice(0, 6)" :key="plan.pageId" class="ai-book-chapter">
            <b>{{ plan.draft.name }}</b>
            <span v-for="item in plan.changes.slice(0, 4)" :key="item.text" class="ai-book-page-line">
              {{ item.text }}：{{ item.explains }}
            </span>
          </div>
        </div>
      </template>
    </div>
    <template #footer>
      <el-button :disabled="generating || applying" @click="visible = false">取消</el-button>
      <el-button
          v-if="mode === 'generate'"
          type="primary"
          :loading="applying"
          :disabled="!bookDraft"
          data-testid="ai-book-apply"
          @click="applyGenerate"
      >创建并打开词集</el-button>
      <el-button
          v-else
          type="primary"
          :loading="applying"
          :disabled="!fixPlans.length"
          data-testid="ai-book-fix-apply"
          @click="applyFix"
      >应用修正</el-button>
    </template>
  </el-dialog>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { ElMessage } from 'element-plus'
import { useWordBookStore } from '@/stores/wordBook'
import type { WordBookPage } from '@/types/word-book'
import {
  collectWordListIssues,
  fixWordBookPageDraft,
  generateWordBookDraft,
  type AiWordBookBookDraft,
  type AiWordBookPageDraft,
} from '@/utils/ai-content-gen'

const props = defineProps<{
  modelValue: boolean
  mode: 'generate' | 'fix'
}>()

const emit = defineEmits<{
  (e: 'update:modelValue', value: boolean): void
  (e: 'created', bookId: string): void
  (e: 'applied'): void
}>()

const visible = computed({
  get: () => props.modelValue,
  set: (value: boolean) => emit('update:modelValue', value),
})

const store = useWordBookStore()
const prompt = ref('')
const chapterCount = ref(2)
const pagesPerChapter = ref(2)
const wordsPerPage = ref(8)
const generating = ref(false)
const applying = ref(false)
const bookDraft = ref<AiWordBookBookDraft | null>(null)
const selectedBookId = ref('')
const fixPlans = ref<Array<{ pageId: string; draft: AiWordBookPageDraft; changes: Array<{ text: string; explains: string }> }>>([])
const fixProgress = ref('')

const books = computed(() => store.sortedBooks || [])
const previewPageCount = computed(() => bookDraft.value
  ? bookDraft.value.chapters.reduce((sum, chapter) => sum + chapter.pages.length, 0)
  : 0)
const previewWordCount = computed(() => bookDraft.value
  ? bookDraft.value.chapters.reduce((sum, chapter) => sum + chapter.pages.reduce((s, page) => s + page.words.length, 0), 0)
  : 0)
const changedWordCount = computed(() => fixPlans.value.reduce((sum, plan) => sum + plan.changes.length, 0))

const reset = () => {
  prompt.value = ''
  chapterCount.value = 2
  pagesPerChapter.value = 2
  wordsPerPage.value = 8
  generating.value = false
  applying.value = false
  bookDraft.value = null
  fixPlans.value = []
  fixProgress.value = ''
  selectedBookId.value = books.value.find(book => !book.isSample)?._id || books.value[0]?._id || ''
}

watch(visible, (open) => {
  if (open) reset()
}, { immediate: true })

watch(books, (list) => {
  if (visible.value && !selectedBookId.value) {
    selectedBookId.value = list.find(book => !book.isSample)?._id || list[0]?._id || ''
  }
})

async function generateBook() {
  if (!prompt.value.trim() || generating.value) return
  generating.value = true
  bookDraft.value = null
  try {
    bookDraft.value = await generateWordBookDraft({
      prompt: prompt.value,
      chapterCount: chapterCount.value,
      pagesPerChapter: pagesPerChapter.value,
      wordsPerPage: wordsPerPage.value,
    })
  } catch (error) {
    ElMessage.error((error as Error)?.message || 'AI 生成词集失败')
  } finally {
    generating.value = false
  }
}

async function applyGenerate() {
  const draft = bookDraft.value
  if (!draft || applying.value) return
  applying.value = true
  let createdBookId = ''
  try {
    const bookResult = await store.createBook(draft.name, { desc: draft.desc })
    if (!bookResult.ok || !bookResult.item) {
      ElMessage.error(bookResult.message || '创建词集失败')
      return
    }
    const bookId = bookResult.item._id
    createdBookId = bookId
    for (const chapter of draft.chapters) {
      const chapterResult = await store.createChapter(bookId, chapter.name)
      if (!chapterResult.ok || !chapterResult.item) throw new Error(chapterResult.message || '创建章节失败')
      for (const page of chapter.pages) {
        const pageResult = await store.createPage({
          bookId,
          chapterId: chapterResult.item._id,
          name: page.name,
          key: page.key,
          words: page.words,
          note: page.note,
          source: { bankName: 'AI 生成' },
        })
        if (!pageResult.ok) throw new Error(pageResult.message || '创建学习页失败')
      }
    }
    ElMessage.success(`已生成词集「${draft.name}」`)
    visible.value = false
    emit('created', bookId)
  } catch (error) {
    if (createdBookId) {
      await store.deleteBook(createdBookId).catch(() => undefined)
    }
    ElMessage.error((error as Error)?.message || '创建词集失败')
  } finally {
    applying.value = false
  }
}

function bookPages(bookId: string): WordBookPage[] {
  const chapterIds = new Set((store.chaptersOf(bookId) || []).map(chapter => chapter._id))
  return (store.pages || []).filter(page => chapterIds.has(page.chapterId))
}

async function runFix() {
  if (!selectedBookId.value || generating.value) return
  const book = books.value.find(item => item._id === selectedBookId.value)
  if (!book) return
  const pages = bookPages(book._id)
  if (!pages.length) {
    ElMessage.warning('该词集还没有学习页')
    return
  }
  const hasPrompt = !!prompt.value.trim()
  const candidates = pages
    .filter(page => hasPrompt || collectWordListIssues(page.words as any).length > 0)
    .slice(0, 8)
  if (!candidates.length) {
    ElMessage.info('未发现明显缺失项；可填写修正要求检查全部学习页')
    return
  }
  generating.value = true
  fixPlans.value = []
  try {
    for (let i = 0; i < candidates.length; i++) {
      const page = candidates[i]
      fixProgress.value = `正在检查 ${i + 1}/${candidates.length}：${page.name}`
      const draft = await fixWordBookPageDraft({
        pageName: page.name,
        key: page.key,
        note: page.note,
        words: page.words,
        prompt: prompt.value,
      })
      const changes: Array<{ text: string; explains: string }> = []
      page.words.forEach((word, index) => {
        const fixed = draft.words[index]
        if (!fixed) return
        if (word.text !== fixed.text || word.explains !== fixed.explains
          || String(word.phonetic || '') !== String(fixed.phonetic || '')
          || JSON.stringify(word.examples || []) !== JSON.stringify(fixed.examples || [])) {
          changes.push({ text: `${word.text} → ${fixed.text}`, explains: fixed.explains })
        }
      })
      fixPlans.value.push({ pageId: page._id, draft, changes })
    }
    if (!fixPlans.value.length) {
      ElMessage.info('检查完成，没有需要修正的词条')
    }
  } catch (error) {
    fixPlans.value = []
    ElMessage.error((error as Error)?.message || 'AI 检查修正失败')
  } finally {
    generating.value = false
    fixProgress.value = ''
  }
}

async function applyFix() {
  if (!fixPlans.value.length || applying.value || !selectedBookId.value) return
  applying.value = true
  try {
    const bookId = selectedBookId.value
    const book = books.value.find(item => item._id === bookId)
    if (book?.isSample) {
      const claimed = await store.claimSampleBook(bookId)
      if (!claimed.ok) {
        ElMessage.error(claimed.message || '示例转换失败')
        return
      }
    }
    const pagesById = new Map(bookPages(bookId).map(page => [page._id, page]))
    let updatedPages = 0
    for (const plan of fixPlans.value) {
      const original = pagesById.get(plan.pageId)
      if (!original) continue
      const result = await store.updatePageContent(original._id, {
        name: plan.draft.name,
        key: plan.draft.key,
        words: plan.draft.words,
        note: plan.draft.note ?? original.note,
      })
      if (!result.ok) throw new Error(result.message || '保存失败')
      updatedPages++
    }
    ElMessage.success(`已修正 ${updatedPages} 个学习页，${changedWordCount.value} 个词条有改动`)
    visible.value = false
    emit('applied')
  } catch (error) {
    ElMessage.error((error as Error)?.message || '应用修正失败')
  } finally {
    applying.value = false
  }
}
</script>

<style scoped lang="scss">
.ai-book-dialog {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.ai-hint {
  margin: 0;
  color: var(--utools-text-tertiary);
  font-size: 12px;
  line-height: 1.6;
}

.ai-number-row,
.ai-actions {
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

.ai-book-preview {
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding: 10px;
  border: 1px solid var(--utools-border-divider);
  border-radius: 8px;
  background: var(--utools-bg-card);
  font-size: 12px;
  color: var(--utools-text-secondary);
  max-height: 300px;
  overflow-y: auto;
}

.ai-book-chapter {
  display: flex;
  flex-direction: column;
  gap: 3px;
  margin-top: 4px;

  b {
    color: var(--utools-text-primary);
  }
}

.ai-book-page-line {
  color: var(--utools-text-tertiary);
  font-size: 11px;
  overflow-wrap: anywhere;
}
</style>
