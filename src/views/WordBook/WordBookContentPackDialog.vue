<template>
  <el-dialog :model-value="modelValue" title="学习页库" width="min(760px, 94vw)" class="sr-dialog-scroll-body"
             append-to-body :close-on-click-modal="false"
             @update:model-value="(value: boolean) => emit('update:modelValue', value)">
    <p class="library-intro">现成编排好的章节与学习页，勾选后导入即可开始学习。</p>

    <div v-loading="loading" class="library-body">
      <el-alert v-if="loadError" type="error" :closable="false" :title="loadError"/>
      <el-empty v-else-if="!loading && !packs.length" description="暂无可导入的学习页内容包"/>

      <template v-if="packs.length">
        <div class="pack-choices" aria-label="学习页内容包">
          <button v-for="item in packs" :key="item.id" type="button" class="pack-choice"
                  :class="{ active: selectedPackId === item.id }" @click="choosePack(item)">
            <strong>{{ item.name }}</strong>
            <span>{{ item.description }}</span>
          </button>
        </div>

        <template v-if="pack">
          <div class="selection-summary">
            <strong>{{ pack.name }}</strong>
            <span>已选 {{ selectedPageKeys.length }} 页 · {{ selectedWordCount }} 词</span>
          </div>

          <div class="content-tree">
            <section v-for="(chapter, chapterIndex) in pack.chapters" :key="`${chapter.name}-${chapterIndex}`" class="chapter-block">
              <el-checkbox :model-value="chapterChecked(chapterIndex)" :indeterminate="chapterIndeterminate(chapterIndex)"
                           @change="(checked: boolean) => toggleChapter(chapterIndex, checked)">
                <strong>{{ chapter.name }}</strong>
              </el-checkbox>
              <el-checkbox-group v-model="selectedPageKeys" class="page-checks">
                <el-checkbox v-for="(page, pageIndex) in chapter.pages" :key="pageKey(chapterIndex, pageIndex)"
                             :value="pageKey(chapterIndex, pageIndex)" class="page-check">
                  <span>{{ page.name }}</span>
                  <small>{{ page.words.length }} 词</small>
                </el-checkbox>
              </el-checkbox-group>
            </section>
          </div>

          <el-form label-position="top" class="import-form">
            <el-form-item label="导入位置">
              <el-radio-group v-model="targetType" @change="onTargetTypeChange">
                <el-radio-button value="new">新建词集</el-radio-button>
                <el-radio-button value="book" :disabled="!myBooks.length">已有词集，保留章节</el-radio-button>
                <el-radio-button value="chapter" :disabled="!myBooks.length">已有章节，追加页面</el-radio-button>
              </el-radio-group>
            </el-form-item>

            <el-form-item v-if="targetType === 'new'" label="新词集名称">
              <el-input v-model="newName" maxlength="80" placeholder="输入词集名称"/>
            </el-form-item>

            <el-form-item v-else label="目标词集">
              <el-select v-model="bookId" filterable placeholder="选择我的词集" @change="onBookChange">
                <el-option v-for="book in myBooks" :key="book._id" :label="book.name" :value="book._id"/>
              </el-select>
            </el-form-item>

            <el-form-item v-if="targetType === 'chapter'" label="目标章节">
              <el-select v-model="chapterId" filterable placeholder="选择章节" :disabled="!targetChapters.length">
                <el-option v-for="chapter in targetChapters" :key="chapter._id" :label="chapter.name" :value="chapter._id"/>
              </el-select>
              <p v-if="bookId && !targetChapters.length" class="field-tip">这本词集还没有章节，请改用“已有词集，保留章节”。</p>
            </el-form-item>
          </el-form>
        </template>
      </template>
    </div>

    <template #footer>
      <span class="footer-hint">导入生成可编辑副本，不影响原内容包。</span>
      <el-button :disabled="importing" @click="emit('update:modelValue', false)">取消</el-button>
      <el-button type="primary" :loading="importing" :disabled="!canImport" @click="importPack">导入并开始学习</el-button>
    </template>
  </el-dialog>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { ElMessage } from 'element-plus'
import { useWordBookStore } from '@/stores/wordBook'
import type { WordBookContentPackImportResult, WordBookContentPackTarget } from '@/stores/wordBook'
import { listWordBookContentPacks, loadWordBookContentPack } from '@/utils/word-book-content-pack'
import type { WordBookContentPackMeta } from '@/utils/word-book-content-pack'
import type { WordBookShareBook } from '@/utils/word-book-share'
import { trackEvent } from '@/utils/stats'

const props = defineProps<{ modelValue: boolean }>()
const emit = defineEmits<{
  (e: 'update:modelValue', value: boolean): void
  (e: 'imported', result: WordBookContentPackImportResult): void
}>()

const store = useWordBookStore()
const packs = ref<WordBookContentPackMeta[]>([])
const selectedPackId = ref('')
const pack = ref<WordBookShareBook | null>(null)
const loading = ref(false)
const importing = ref(false)
const loadError = ref('')
const selectedPageKeys = ref<string[]>([])
const targetType = ref<'new' | 'book' | 'chapter'>('new')
const newName = ref('')
const bookId = ref('')
const chapterId = ref('')
let loadSequence = 0

const myBooks = computed(() => store.sortedBooks.filter(book => !book.isSample))
const targetChapters = computed(() => bookId.value ? store.chaptersOf(bookId.value) : [])
const selectedWordCount = computed(() => {
  if (!pack.value) return 0
  const selected = new Set(selectedPageKeys.value)
  return pack.value.chapters.reduce((total, chapter, chapterIndex) => total + chapter.pages.reduce((count, page, pageIndex) => {
    return count + (selected.has(pageKey(chapterIndex, pageIndex)) ? page.words.length : 0)
  }, 0), 0)
})
const canImport = computed(() => {
  if (!pack.value || !selectedPageKeys.value.length || loading.value || importing.value) return false
  if (targetType.value === 'new') return !!newName.value.trim()
  if (!bookId.value) return false
  return targetType.value === 'book' || !!chapterId.value
})

watch(() => props.modelValue, async open => {
  if (!open) return
  packs.value = []
  pack.value = null
  selectedPackId.value = ''
  selectedPageKeys.value = []
  targetType.value = 'new'
  bookId.value = ''
  chapterId.value = ''
  loadError.value = ''
  loading.value = true
  const sequence = ++loadSequence
  try {
    await store.loadAll()
    const items = await listWordBookContentPacks()
    if (sequence !== loadSequence) return
    packs.value = items
    if (items[0]) await choosePack(items[0])
  } catch (error) {
    if (sequence === loadSequence) loadError.value = error instanceof Error ? error.message : '学习页库读取失败'
  } finally {
    if (sequence === loadSequence) loading.value = false
  }
}, { immediate: true })

function pageKey(chapterIndex: number, pageIndex: number): string {
  return `${chapterIndex}:${pageIndex}`
}

function chapterPageKeys(chapterIndex: number): string[] {
  return pack.value?.chapters[chapterIndex]?.pages.map((_, pageIndex) => pageKey(chapterIndex, pageIndex)) || []
}

function chapterChecked(chapterIndex: number): boolean {
  const keys = chapterPageKeys(chapterIndex)
  return !!keys.length && keys.every(key => selectedPageKeys.value.includes(key))
}

function chapterIndeterminate(chapterIndex: number): boolean {
  const keys = chapterPageKeys(chapterIndex)
  const count = keys.filter(key => selectedPageKeys.value.includes(key)).length
  return count > 0 && count < keys.length
}

function toggleChapter(chapterIndex: number, checked: boolean) {
  const keys = new Set(chapterPageKeys(chapterIndex))
  selectedPageKeys.value = checked
    ? [...new Set([...selectedPageKeys.value, ...keys])]
    : selectedPageKeys.value.filter(key => !keys.has(key))
}

async function choosePack(item: WordBookContentPackMeta) {
  if (loading.value && selectedPackId.value) return
  selectedPackId.value = item.id
  pack.value = null
  loadError.value = ''
  loading.value = true
  const sequence = ++loadSequence
  try {
    const loaded = await loadWordBookContentPack(item)
    if (sequence !== loadSequence) return
    pack.value = loaded
    newName.value = loaded.name
    selectedPageKeys.value = loaded.chapters.flatMap((chapter, chapterIndex) =>
      chapter.pages.map((_, pageIndex) => pageKey(chapterIndex, pageIndex)))
  } catch (error) {
    if (sequence === loadSequence) loadError.value = error instanceof Error ? error.message : '内容包读取失败'
  } finally {
    if (sequence === loadSequence) loading.value = false
  }
}

function onTargetTypeChange() {
  if (targetType.value !== 'new' && !bookId.value && myBooks.value[0]) bookId.value = myBooks.value[0]._id
  if (targetType.value === 'chapter') chapterId.value = targetChapters.value[0]?._id || ''
}

function onBookChange() {
  chapterId.value = targetChapters.value[0]?._id || ''
}

async function importPack() {
  if (!canImport.value || !pack.value) return
  const target: WordBookContentPackTarget = targetType.value === 'new'
    ? { type: 'new', name: newName.value.trim() }
    : targetType.value === 'book'
      ? { type: 'book', bookId: bookId.value }
      : { type: 'chapter', bookId: bookId.value, chapterId: chapterId.value }
  importing.value = true
  try {
    const result = await store.importContentPack(pack.value, target, selectedPageKeys.value)
    if (!result.ok || !result.item) {
      ElMessage.error(result.message || '导入内容包失败')
      return
    }
    trackEvent('feature', 'word_book_content_pack_import', selectedPackId.value, result.item.pageCount)
    ElMessage.success(`已导入 ${result.item.pageCount} 个学习页`)
    emit('update:modelValue', false)
    emit('imported', result.item)
  } finally {
    importing.value = false
  }
}
</script>

<style scoped lang="scss">
.library-intro {
  margin: 0 0 16px;
  color: var(--utools-text-secondary);
  font-size: 13px;
}

.library-body {
  min-height: 180px;
}

.pack-choices {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
  gap: 10px;
  margin-bottom: 16px;
}

.pack-choice {
  padding: 14px;
  text-align: left;
  cursor: pointer;
  background: var(--utools-bg-card);
  border: 1px solid var(--utools-border-divider);
  border-radius: 10px;
  color: var(--utools-text-primary);

  &.active {
    border-color: var(--utools-primary);
    background: var(--utools-bg-secondary);
  }

  &:focus-visible {
    outline: 2px solid var(--utools-primary);
    outline-offset: 2px;
  }

  strong,
  span {
    display: block;
  }

  span {
    margin-top: 6px;
    color: var(--utools-text-tertiary);
    font-size: 12px;
    line-height: 1.5;
  }
}

.selection-summary {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 8px;
  color: var(--utools-text-secondary);
  font-size: 13px;
}

.content-tree {
  max-height: 290px;
  padding-right: 4px;
  overflow-y: auto;
  overscroll-behavior: contain;
}

.chapter-block {
  padding: 12px 14px;
  margin-bottom: 10px;
  background: var(--utools-bg-secondary);
  border-radius: 10px;
}

.page-checks {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 4px 16px;
  padding: 6px 0 0 24px;
}

.page-check {
  min-width: 0;
  margin-right: 0;

  small {
    margin-left: 6px;
    color: var(--utools-text-tertiary);
  }
}

.import-form {
  padding-top: 16px;
  margin-top: 4px;
  border-top: 1px solid var(--utools-border-divider);

  :deep(.el-form-item) {
    margin-bottom: 12px;
  }

  :deep(.el-select) {
    width: 100%;
  }

  :deep(.el-radio-group) {
    flex-wrap: wrap;
  }
}

.field-tip {
  margin: 6px 0 0;
  color: var(--utools-text-tertiary);
  font-size: 12px;
}

.footer-hint {
  float: left;
  padding-top: 6px;
  color: var(--utools-text-tertiary);
  font-size: 12px;
}

@media (max-width: 600px) {
  .page-checks {
    grid-template-columns: 1fr;
  }

  .footer-hint {
    display: none;
  }
}
</style>
