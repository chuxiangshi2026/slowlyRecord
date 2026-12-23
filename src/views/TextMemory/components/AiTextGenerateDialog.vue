<template>
  <el-dialog
      v-model="visible"
      :title="isEdit ? 'AI 修改文本记忆' : 'AI 生成文本记忆'"
      width="min(680px, 92vw)"
      append-to-body
      destroy-on-close
  >
    <AiTextGeneratePanel :article="article" @saved="onSaved" />
    <template #footer>
      <el-button @click="visible = false">关闭</el-button>
    </template>
  </el-dialog>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import type { TextArticle } from '@/types/text-memory'
import AiTextGeneratePanel from './AiTextGeneratePanel.vue'

const props = defineProps<{
  modelValue: boolean
  article?: TextArticle | null
}>()

const emit = defineEmits<{
  (e: 'update:modelValue', value: boolean): void
  (e: 'saved', article: TextArticle): void
}>()

const visible = computed({
  get: () => props.modelValue,
  set: (value: boolean) => emit('update:modelValue', value),
})
const isEdit = computed(() => !!props.article)

function onSaved(article: TextArticle) {
  emit('saved', article)
  visible.value = false
}
</script>
