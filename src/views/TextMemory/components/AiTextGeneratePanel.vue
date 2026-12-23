<template>
  <div class="ai-text-dialog" data-testid="ai-text-dialog">
    <p class="ai-step-hint">
      {{ isEdit
        ? '说明要修改什么，AI 会保留未要求修改的字段，生成后可直接编辑再保存。'
        : '描述要生成的诗词、文章或历史事件，例如「生成一首描写江南春雨的七言绝句」或「生成赤壁之战的事件条目」。' }}
    </p>
    <el-input
        v-model="prompt"
        type="textarea"
        :rows="3"
        maxlength="500"
        show-word-limit
        data-testid="ai-text-prompt"
        :placeholder="isEdit ? '如：改成五言绝句、修正错别字、补充创作背景与时间线信息' : '输入生成要求'"
    />
    <div class="ai-actions">
      <el-button
          type="primary"
          :loading="generating"
          :disabled="!prompt.trim()"
          data-testid="ai-text-generate"
          @click="runAi"
      >{{ isEdit ? 'AI 修改' : 'AI 生成' }}</el-button>
      <span class="ai-hint">生成结果可继续手动修改；保存后即可在文本记忆里练习或挂载到记忆宫殿。</span>
    </div>

    <template v-if="hasDraft">
      <el-form label-width="60px" class="draft-form">
        <el-form-item label="标题" required>
          <el-input v-model="title" data-testid="ai-text-title" maxlength="120" />
        </el-form-item>
        <el-form-item label="作者">
          <el-input v-model="author" maxlength="80" />
        </el-form-item>
        <el-form-item label="正文" required>
          <el-input v-model="content" type="textarea" :rows="10" data-testid="ai-text-content" />
        </el-form-item>
      </el-form>
      <p v-if="metaInfo" class="meta-hint" data-testid="ai-text-meta">{{ metaInfo }}</p>
    </template>

    <div class="ai-panel-footer">
      <el-button
          type="primary"
          :loading="saving"
          :disabled="!title.trim() || !content.trim()"
          data-testid="ai-text-save"
          @click="save"
      >{{ isEdit ? '保存修改' : '保存到文本记忆' }}</el-button>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import { ElMessage } from 'element-plus'
import { useTextMemoryStore } from '@/stores/textMemory'
import type { TextArticle } from '@/types/text-memory'
import { generateTextArticleDraft, type AiTextArticleDraft } from '@/utils/ai-content-gen'

const props = defineProps<{
  article?: TextArticle | null
  initialPrompt?: string
}>()

const emit = defineEmits<{
  (e: 'saved', article: TextArticle): void
}>()

const isEdit = computed(() => !!props.article)
const textStore = useTextMemoryStore()
const prompt = ref(props.initialPrompt || '')
const title = ref(props.article?.title || '')
const author = ref(props.article?.author || '')
const content = ref(props.article?.content || '')
const draftMeta = ref<AiTextArticleDraft | null>(null)
const generating = ref(false)
const saving = ref(false)

const hasDraft = computed(() => !!draftMeta.value || !!title.value || !!content.value)
const metaInfo = computed(() => {
  const meta = draftMeta.value
  if (!meta) return ''
  const parts = [
    meta.category ? `分类：${meta.category}` : '',
    meta.tags?.length ? `标签：${meta.tags.join('、')}` : '',
    meta.year !== undefined ? `年份：${meta.year}` : '',
    meta.era ? `时代：${meta.era}` : '',
    meta.location ? `地点：${meta.location}` : '',
    meta.figures?.length ? `人物：${meta.figures.map(item => item.name).join('、')}` : '',
  ].filter(Boolean)
  return parts.length ? `AI 已生成：${parts.join(' · ')}` : ''
})

async function runAi() {
  if (generating.value || !prompt.value.trim()) return
  generating.value = true
  try {
    const draft = await generateTextArticleDraft({
      prompt: prompt.value,
      existing: props.article || undefined,
    })
    draftMeta.value = draft
    title.value = draft.title
    author.value = draft.author || ''
    content.value = draft.content
  } catch (error) {
    ElMessage.error((error as Error)?.message || 'AI 生成失败，请稍后重试')
  } finally {
    generating.value = false
  }
}

async function save() {
  const nextTitle = title.value.trim()
  const nextContent = content.value.trim()
  if (!nextTitle || !nextContent) {
    ElMessage.warning('标题和正文不能为空')
    return
  }
  if (saving.value) return
  saving.value = true
  try {
    const meta = draftMeta.value
    let result: { success?: boolean; error?: string; data?: TextArticle }
    if (props.article) {
      const base = props.article
      result = await textStore.updateArticle({
        ...base,
        title: nextTitle,
        content: nextContent,
        author: author.value.trim() || base.author,
        tags: meta?.tags ?? base.tags,
        category: meta?.category ?? base.category,
        translation: meta?.translation ?? base.translation,
        dynasty: meta?.dynasty ?? base.dynasty,
        year: meta?.year ?? base.year,
        reign: meta?.reign ?? base.reign,
        era: meta?.era ?? base.era,
        location: meta?.location ?? base.location,
        background: meta?.background ?? base.background,
        figures: meta?.figures ?? base.figures,
        relations: meta?.relations ?? base.relations,
      })
    } else {
      result = await textStore.addArticle({
        title: nextTitle,
        content: nextContent,
        author: author.value.trim() || undefined,
        tags: meta?.tags || [],
        category: meta?.category,
        translation: meta?.translation,
        dynasty: meta?.dynasty,
        year: meta?.year,
        reign: meta?.reign,
        era: meta?.era,
        location: meta?.location,
        background: meta?.background,
        figures: meta?.figures,
        relations: meta?.relations,
      })
    }
    if (!result?.success) {
      ElMessage.error(result?.error || '保存失败')
      return
    }
    ElMessage.success(isEdit.value ? '已保存 AI 修改' : '已保存到文本记忆')
    if (result.data) emit('saved', result.data)
  } catch (error) {
    ElMessage.error((error as Error)?.message || '保存失败')
  } finally {
    saving.value = false
  }
}
</script>

<style scoped lang="scss">
.ai-text-dialog {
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

.draft-form {
  margin-top: 4px;
}

.meta-hint {
  margin: 0;
  color: var(--utools-text-tertiary);
  font-size: 12px;
  line-height: 1.5;
}

.ai-panel-footer {
  display: flex;
  justify-content: flex-end;
}
</style>
