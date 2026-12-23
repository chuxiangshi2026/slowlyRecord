<template>
  <el-dialog
    :model-value="modelValue"
    @update:model-value="$emit('update:modelValue', $event)"
    :title="isEdit ? '编辑文本' : '添加文本'"
    width="700px"
    destroy-on-close
  >
    <TextEditForm
      ref="editFormRef"
      :article="article"
      @submit="handleSubmit"
    />

    <div v-if="showAiModify && aiAssistantEnabled" class="ai-edit-panel" data-testid="text-edit-ai-panel">
      <AiTextGeneratePanel :article="article || null" @saved="handleAiSaved" />
    </div>

    <template #footer>
      <div class="edit-dialog-footer">
        <AiInlineAction
            v-if="aiAssistantEnabled"
            label="AI 修改"
            data-testid="text-edit-ai-trigger"
            @click="showAiModify = !showAiModify"
        />
        <span class="edit-dialog-spacer"></span>
        <el-button @click="handleClose">取消</el-button>
        <el-button type="primary" @click="handleSave" :loading="saving">
          保存
        </el-button>
      </div>
    </template>
  </el-dialog>
</template>

<script setup lang="ts">
import { ref, computed, watch } from 'vue';
import type { TextArticle } from '@/types/text-memory';
import TextEditForm from './TextEditForm.vue';
import AiTextGeneratePanel from './AiTextGeneratePanel.vue';
import AiInlineAction from '@/components/AiInlineAction.vue';
import { useAiAssistantEnabled } from '@/utils/use-ai-assistant-enabled';

interface Props {
  modelValue: boolean;
  article?: TextArticle;
}

const props = defineProps<Props>();
const emit = defineEmits<{
  (e: 'update:modelValue', value: boolean): void;
  (e: 'save', article: any): void;
}>();

const editFormRef = ref<InstanceType<typeof TextEditForm>>();
const saving = ref(false);
const aiAssistantEnabled = useAiAssistantEnabled();
const showAiModify = ref(false);

watch(() => props.modelValue, (open) => {
  if (open) showAiModify.value = false;
});

// 判断是否为编辑模式
const isEdit = computed(() => !!props.article);

// 关闭对话框
function handleClose() {
  emit('update:modelValue', false);
}

// 保存：触发表单校验与提交
async function handleSave() {
  saving.value = true;
  try {
    await editFormRef.value?.submit();
  } finally {
    saving.value = false;
  }
}

// 表单校验通过后透传保存事件
function handleSubmit(article: any) {
  emit('save', article);
}

function handleAiSaved() {
  emit('update:modelValue', false);
}
</script>

<style scoped lang="scss">
.ai-edit-panel {
  margin-top: 12px;
  padding-top: 12px;
  border-top: 1px solid var(--utools-border-divider);
}

.edit-dialog-footer {
  display: flex;
  align-items: center;
  width: 100%;
  gap: 8px;
}

.edit-dialog-spacer {
  flex: 1;
}
</style>
