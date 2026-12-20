<template>
  <div class="ai-section">
    <div class="ai-assistant-block">
      <div class="setting-item">
        <div>
          <div class="ai-setting-title">AI 记忆助手总开关</div>
          <div class="ai-setting-subtitle">控制慢记 AI 工具、单词问答与生成式助记</div>
        </div>
        <el-switch
            :model-value="aiEnabled"
            aria-label="AI 记忆助手总开关"
            inline-prompt
            size="large"
            active-text="开"
            inactive-text="关"
            @update:model-value="onAiEnabledChange"
        />
      </div>
      <div class="ai-assistant-desc">
        <template v-if="aiEnabled">
          已开启。当前生成式模型：<strong>{{ aiStatusLabel }}</strong>；本地检索与规则助记不消耗模型额度。
        </template>
        <template v-else>
          默认关闭。关闭时不调用模型、不写入 AI 生成缓存；基础学习与翻译功能不受影响。
        </template>
      </div>
    </div>

    <div class="ai-provider-card">
      <div>
        <div class="ai-setting-title">生成式助记模型</div>
        <div class="ai-setting-subtitle">{{ aiStatusLabel }} · 在模型中心独立选择，支持 OpenAI Chat / Responses、Anthropic、Gemini</div>
      </div>
      <el-button data-testid="configure-ai" type="primary" plain @click="emit('open-api-key')">
        配置模型与密钥
      </el-button>
    </div>

    <div class="ai-quick-card">
      <div class="ai-quick-head">
        <div>
          <div class="ai-setting-title">在插件里直接使用</div>
          <div class="ai-setting-subtitle">{{ assistantEntryDescription }}</div>
        </div>
        <el-button data-testid="open-ai-assistant" type="primary" @click="openAssistant()">
          打开 AI 助手
        </el-button>
      </div>
      <ol class="ai-steps">
        <li>确认总开关已开启；默认未选择模型（不调用模型），需先在「配置模型与密钥」的模型中心为 AI 助手选择 provider。</li>
        <li>在单词卡片点 AI 图标，可围绕当前单词学习词义、搭配、辨析，或连续追问、做小测。</li>
        <li v-if="usesUtoolsAi">通用助手里可输入查找、建宫殿、文章挂载或生成助记需求，完成后到对应页面查看。</li>
        <li v-else>当前模型用于纯对话、单词讲解和个性助记；如需调用慢记工具，请显式选择 uTools AI。</li>
      </ol>
    </div>

    <div class="ai-usage-guide">
      <h5>典型场景 · 点击直接填入</h5>
      <div class="ai-scenarios">
        <button
            v-for="scene in scenes"
            :key="scene.title"
            type="button"
            class="ai-scene"
            @click="openAssistant(scene.prompt)"
        >
          <strong>{{ scene.title }}</strong>
          <span>{{ scene.prompt }}</span>
        </button>
      </div>
      <p class="ai-usage-note">也可以从「☰ 更多 → 工具与评估 → AI 助手」进入。这些能力通过 uTools 注册工具提供，开启 MCP 后第三方 AI Agent 也能调用；AI 助手使用模型中心里为「AI 助手」独立选择的 provider（默认未选择、不调用模型），uTools AI 会消耗 uTools AI 额度需手动选择。</p>
    </div>

    <AiAssistantDialog v-model="assistantVisible" :initial-prompt="assistantPrompt" />
  </div>
</template>

<script setup lang="ts">
import {computed, ref} from 'vue'
import {useWordsStore} from '@/stores/words'
import {readAiAssistantEnabled, writeAiAssistantEnabled, getCustomAiConfig} from '@/utils/ai-access'
import type {TranslationPlatform} from '@/types/words'
import AiAssistantDialog from '@/components/AiAssistantDialog.vue'
import {getAiProviderStatusText} from '@/utils/model-credentials'

const emit = defineEmits<{(event: 'open-api-key', engine?: TranslationPlatform): void}>()
const wordsStore = useWordsStore()
const aiEnabled = ref(readAiAssistantEnabled())
const assistantVisible = ref(false)
const assistantPrompt = ref('')
const usesUtoolsAi = computed(() => wordsStore.aiAssistantProvider === 'utoolsai')
const assistantEntryDescription = computed(() => usesUtoolsAi.value
  ? '打开 AI 助手，一句话让 AI 调用慢记工具完成操作'
  : '打开 AI 助手，当前模型以纯对话方式回答；工具操作需显式选择 uTools AI')
const scenes = computed(() => usesUtoolsAi.value || !wordsStore.aiAssistantProvider ? [
  {title: '查找内容', prompt: '帮我找一下和 apple 有关的单词或文章'},
  {title: '整理记忆', prompt: '把「物理定律与原理」知识包建成记忆宫殿'},
  {title: '挂到宫殿', prompt: '把《静夜思》按句挂到我的诗词宫殿'},
  {title: '生成助记', prompt: '给 queue 编一个联想记忆故事'},
] : [
  {title: '词义与搭配', prompt: '讲解 shop 的核心含义和常见搭配'},
  {title: '易混词辨析', prompt: 'shop 和 store 有什么区别？用例句说明'},
  {title: '例句与翻译', prompt: '用 queue 写 3 个日常例句并附中文翻译'},
  {title: '单词小测', prompt: '围绕 queue 出 3 道小题，先不要给答案'},
])
const aiProviderLabels: Record<string, string> = {
  utoolsai: 'uTools AI',
  openai: 'OpenAI',
  custom: '自定义接口',
  deepseek: 'DeepSeek',
  qwen: '通义千问',
  kimi: 'Kimi',
  glm: 'GLM',
  ollama: '本地 Ollama',
}
const aiStatusLabel = computed(() => {
  const provider = wordsStore.aiAssistantProvider
  if (!provider) return '未选择（不调用模型）'
  const label = aiProviderLabels[provider] || provider
  const config = getCustomAiConfig()
  const keyEntry = (wordsStore.userApiKeys as Record<string, { appkey?: string; key?: string; baseUrl?: string } | undefined>)?.[provider]
  return getAiProviderStatusText({
    provider,
    label,
    config,
    keyEntry,
    modelOverride: wordsStore.aiAssistantModel,
    hasUtoolsAi: typeof window !== 'undefined' && typeof (window as any).utools?.ai === 'function',
  })
})
const onAiEnabledChange = (value: string | number | boolean | undefined) => {
  aiEnabled.value = !!value
  writeAiAssistantEnabled(aiEnabled.value)
}
const openAssistant = (prompt = '') => {
  assistantPrompt.value = prompt
  assistantVisible.value = true
}
</script>

<style scoped lang="scss">
.ai-section {
  padding: 0 20px;
  color: var(--utools-text-secondary);
  font-size: 12px;
}

.setting-item {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
}

.ai-setting-title {
  color: var(--utools-text-primary);
  font-size: 13px;
  font-weight: 600;
}

.ai-setting-subtitle {
  margin-top: 3px;
  color: var(--utools-text-tertiary);
  line-height: 1.5;
}

.ai-assistant-desc {
  margin-top: 8px;
  color: var(--utools-text-tertiary);
  font-size: 11px;
  line-height: 1.6;
}

.ai-provider-card {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  margin-top: 16px;
  padding: 12px;
  border: 1px solid var(--utools-border-divider);
  border-radius: 10px;
  background: var(--utools-bg-card);

  .el-button {
    flex-shrink: 0;
  }
}

.ai-quick-card {
  margin-top: 12px;
  padding: 12px;
  border: 1px solid var(--utools-border-divider);
  border-radius: 10px;
  background: var(--utools-bg-card);
}

.ai-quick-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;

  .el-button {
    flex-shrink: 0;
  }
}

.ai-steps {
  margin: 10px 0 0;
  padding-left: 18px;
  color: var(--utools-text-secondary);
  line-height: 1.7;

  li + li {
    margin-top: 3px;
  }
}

.ai-usage-guide {
  margin-top: 16px;
  line-height: 1.7;

  h5 {
    margin: 0 0 8px;
    color: var(--utools-text-primary);
    font-size: 13px;
  }

  .ai-scenarios {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
    gap: 8px;
  }

  .ai-scene {
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    gap: 3px;
    padding: 9px 10px;
    border: 1px solid var(--utools-border-divider);
    border-radius: 9px;
    background: var(--utools-bg-card);
    color: var(--utools-text-secondary);
    font-size: 11px;
    line-height: 1.5;
    text-align: left;
    cursor: pointer;
    transition: border-color 0.15s ease, color 0.15s ease;

    strong {
      color: var(--utools-text-primary);
      font-size: 12px;
      font-weight: 600;
    }

    &:hover {
      border-color: var(--utools-primary);
    }

    &:hover strong {
      color: var(--utools-primary);
    }
  }

  .ai-usage-note {
    margin: 10px 0 0;
    color: var(--utools-text-tertiary);
    font-size: 11px;
  }
}

.el-switch {
  --el-switch-on-color: var(--utools-primary);
  --el-switch-off-color: var(--utools-text-tertiary);
}
</style>
