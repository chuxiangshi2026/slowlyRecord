<template>
  <el-dialog
      v-model="visible"
      :title="dialogTitle"
      width="min(640px, 92vw)"
      append-to-body
      destroy-on-close
      class="ai-assistant-dialog"
  >
    <div class="ai-chat" :class="{ 'is-word-tutor': !!word }">
      <div v-if="word" class="word-ai-context">
        <div class="word-ai-heading">
          <strong>{{ word.text }}</strong>
          <span v-if="word.phonetic">{{ word.phonetic }}</span>
        </div>
        <p>{{ word.explains || '暂无释义，可让 AI 补充讲解' }}</p>
      </div>

      <section v-if="word && localMnemonic" class="word-ai-mnemonic" aria-label="字母联想">
        <div class="word-ai-section-title">
          <span>字母联想</span>
          <small>本地规则 · 不消耗模型额度</small>
        </div>
        <div v-if="localMnemonic.links?.length" class="word-ai-mnemonic-links">
          <div
              v-for="(link, index) in localMnemonic.links"
              :key="`${link.text}-${index}`"
              class="word-ai-mnemonic-link"
          >
            <template v-if="hasLinkImage(link) && !isLinkImageFailed(index)">
              <img
                  v-if="isDataImageUrl(link.imageUrl)"
                  class="word-ai-mnemonic-thumb"
                  :src="link.imageUrl"
                  :alt="linkAlt(link)"
                  @error="handleLinkImageError(index)"
              />
              <span v-else class="word-ai-mnemonic-thumb word-ai-mnemonic-glyph">{{ link.imageUrl }}</span>
            </template>
            <span
                v-else
                class="word-ai-mnemonic-thumb word-ai-mnemonic-glyph word-ai-mnemonic-fallback"
            >{{ linkPlaceholder(link) }}</span>
            <span class="word-ai-mnemonic-text">
              <b>{{ link.text }}</b>
              <span v-if="link.label" class="word-ai-mnemonic-label">{{ link.label }}</span>
              <span v-else class="word-ai-mnemonic-label word-ai-mnemonic-label-fallback">{{ link.text || '—' }}</span>
            </span>
          </div>
        </div>
        <p v-if="localMnemonic.story">{{ localMnemonic.story }}</p>
      </section>

      <section class="ai-model-summary" data-testid="ai-model-summary" aria-label="当前选择的 AI 模型">
        <span id="ai-model-summary-label" class="ai-model-summary-label">当前模型</span>
        <template v-if="modelSelection.provider">
          <strong v-if="!currentProviderConfigured">{{ providerLabel(modelSelection.provider) }}</strong>
          <AiModelSwitcher
              :provider="modelSelection.provider"
              :model="modelSelection.model"
              :credential="modelCredential"
              :providers="configuredProviders"
              providers-title="选择厂商"
              :has-utools-ai="hasUtoolsAiRuntime()"
              :disabled="sending"
              labelledby="ai-model-summary-label"
              @update:model-value="onSwitchModel"
              @update:provider="onSwitchProvider"
          />
          <span v-if="!accessStatus.customAiReady" class="ai-model-summary-warning">不可用</span>
        </template>
        <span v-else class="ai-model-summary-empty">尚未选择 AI 模型</span>
      </section>

      <div v-if="!enabled" class="ai-notice" role="status">
        AI 助手总开关尚未开启。请到「设置 → AI 助手」打开后再使用，关闭时不会调用任何模型。
      </div>
      <template v-else>
        <div v-if="!modelSelection.provider" class="ai-notice ai-model-select-hint" role="status" data-testid="ai-model-select-hint">
          <span>尚未选择 AI 模型。<template v-if="word">本地字母联想仍可使用；AI 讲解与连续问答需先在「设置 → AI 助手」选择模型。</template><template v-else>请先在「设置 → AI 助手」选择模型后再对话。</template></span>
          <button type="button" class="ai-model-settings-link" data-testid="ai-open-model-settings" @click="openModelSettings">去设置选择模型</button>
          <small class="ai-model-path">路径：设置 → AI 助手</small>
        </div>
        <div v-else-if="!accessStatus.customAiReady" class="ai-notice" role="status" data-testid="ai-model-unavailable">
          <span>所选模型 {{ providerLabel(modelSelection.provider) }} · {{ modelDisplay }} 当前不可用，请检查对应 API Key、服务地址或宿主 uTools AI。</span>
          <button type="button" class="ai-model-settings-link" data-testid="ai-open-model-settings" @click="openModelSettings">去设置选择模型</button>
        </div>
      </template>

      <div class="ai-examples" :class="{ 'word-ai-examples': !!word }">
        <span class="ai-examples-label">{{ word ? '想怎么学这个词？' : '试试这样说' }}</span>
        <button
            v-for="example in examples"
            :key="example.label"
            type="button"
            class="ai-example-chip"
            :disabled="sending"
            @click="applyExample(example.prompt)"
        >{{ example.label }}</button>
      </div>

      <div v-if="messages.length > 0 || sending" ref="scrollRef" class="ai-messages" aria-live="polite">
        <div
            v-for="(message, index) in messages"
            :key="index"
            class="ai-message"
            :class="`is-${message.role}`"
        >
          <span class="ai-message-role">{{ message.role === 'user' ? '你' : 'AI 助手' }}</span>
          <div class="ai-message-content">{{ message.content }}</div>
        </div>
        <div v-if="sending" class="ai-message is-assistant">
          <span class="ai-message-role">AI 助手</span>
          <div class="ai-message-content ai-thinking">{{ thinkingText }}</div>
        </div>
      </div>

      <div class="ai-composer">
        <label class="visually-hidden" :for="inputId">{{ word ? `关于 ${word.text} 的问题` : '向 AI 记忆助手提问' }}</label>
        <el-input
            ref="inputRef"
            :id="inputId"
            v-model="input"
            type="textarea"
            :rows="2"
            resize="none"
            maxlength="500"
            :disabled="sending"
            :placeholder="composerPlaceholder"
            @keydown="handleComposerKeydown"
        />
        <el-button
            type="primary"
            :loading="sending"
            :disabled="!enabled || !canSend || !input.trim()"
            data-testid="ai-assistant-send"
            @click="onSend"
        >发送</el-button>
      </div>
      <p v-if="errorMessage" class="ai-error" role="alert">{{ errorMessage }}</p>
      <p class="ai-chat-note">
        <template v-if="word">回车发送 · Shift+Enter 换行。对话仅围绕当前词条，回答可继续追问；字母联想由本地规则生成。</template>
        <template v-else>{{ chatNote }}</template>
      </p>
    </div>
  </el-dialog>
</template>

<script setup lang="ts">
import { computed, nextTick, ref, useId, watch } from 'vue'
import { readAiAssistantEnabled } from '@/utils/ai-assistant-flag'
import { useWordsStore } from '@/stores/words'
import AiModelSwitcher from './AiModelSwitcher.vue'
import type { ModelCatalogCredential } from '@/utils/model-catalog'
import { getAiModelProviderOptions } from '@/utils/engine-options'
import { getAiAccessStatus, getAiModelSelection, getCustomAiConfig } from '@/utils/ai-access'
import { runAiChatWithTools } from '@/utils/ai-tool-runner'
import { AI_CHAT_TOOL_DEFINITIONS } from '@/utils/ai-chat-tools'
import { askWordAiTutor, type WordAiMessage } from '@/utils/word-ai-tutor'
import { generateMnemonic, type MnemonicLink, type MnemonicPayload } from '@/utils/ai-mnemonic'
import type { TranslationPlatform, Word } from '@/types/words'

const props = defineProps<{
  modelValue: boolean
  initialPrompt?: string
  word?: Word
  examples?: Array<{ label: string; prompt: string }>
  contextLabel?: string
  context?: string
}>()
const emit = defineEmits<{
  (event: 'update:modelValue', value: boolean): void
  (event: 'open-settings'): void
}>()

const visible = computed({
  get: () => props.modelValue,
  set: (value: boolean) => emit('update:modelValue', value),
})

const dialogTitle = computed(() => {
  if (props.word) return `AI 学词 · ${props.word.text}`
  return props.contextLabel ? `AI 助手 · ${props.contextLabel}` : 'AI 记忆助手'
})

const examples = computed(() => {
  if (props.word) {
    const text = props.word.text
    return [
      { label: '词义与搭配', prompt: `讲解「${text}」的核心含义、常见搭配和基本用法。` },
      { label: '例句与翻译', prompt: `用「${text}」写 3 个贴近日常生活的例句，并附中文翻译。` },
      { label: '易混词辨析', prompt: `「${text}」有哪些常见易混词？用简短对照和例句说明区别。` },
      { label: '小测一下', prompt: `围绕「${text}」出 3 道小题检查我是否掌握，先不要给答案。` },
    ]
  }
  if (props.examples?.length) return props.examples
  return [
    { label: '查找学习内容', prompt: '帮我找一下和 apple 有关的单词或文章' },
    { label: '知识包建宫殿', prompt: '把「物理定律与原理」知识包建成记忆宫殿' },
    { label: '文章挂到宫殿', prompt: '把《静夜思》按句挂到我的诗词宫殿' },
    { label: '生成联想助记', prompt: '给 queue 编一个联想记忆故事' },
  ]
})

const AI_TOOLS_SYSTEM_PROMPT = [
  '你是慢记（SlowRecap）插件内的 AI 记忆助手。',
  '回答保持简洁中文；只处理慢记学习内容相关任务。',
  '需要查询内容、把知识包建成记忆宫殿、把文章挂到宫殿或生成助记时，必须调用提供的工具，不要编造 ID 或结果。',
  '把文章挂到宫殿时：先用 search_memory_content 找到文章的 articleId；用户已指定宫殿 ID 或名称时直接调用 mount_article_to_palace（palaceId 或 palaceName）。palaceName 不存在时默认会自动新建足够桩位并挂载，不要先停下来询问是否新建；只有用户既没指定宫殿 ID 也没指定宫殿名称时才追问。',
  '工具返回成功后，用一两句话说明已完成的操作，以及用户接下来可以在哪个页面查看。',
  '生成助记未指定方式时先用 local；需要个性化联想再用 custom。',
].join('\n')

const assistantSystemPrompt = computed(() => {
  const context = (props.context || '').trim()
  return context
    ? `${AI_TOOLS_SYSTEM_PROMPT}\n当前页面上下文（仅供回答参考，不要编造未提供的数据）：${context}`
    : AI_TOOLS_SYSTEM_PROMPT
})

const providerLabels: Record<string, string> = {
  utoolsai: 'uTools AI',
  openai: 'OpenAI',
  custom: '自定义接口',
  deepseek: 'DeepSeek',
  qwen: '通义千问',
  kimi: 'Kimi',
  glm: 'GLM',
  siliconflow: '硅基流动',
  minimax: 'MiniMax',
  hunyuan: '腾讯混元',
  qiniu: '七牛 AI',
  spark: '讯飞星火',
  ollama: '本地 Ollama',
}

const wordsStore = useWordsStore()
const inputId = `ai-question-${useId()}`
const enabled = ref(false)
const input = ref('')
const messages = ref<WordAiMessage[]>([])
const sending = ref(false)
const errorMessage = ref('')
const scrollRef = ref<HTMLElement | null>(null)
const inputRef = ref<{ focus?: () => void } | null>(null)
const localMnemonic = ref<MnemonicPayload | null>(null)
const failedLinkImages = ref<Record<number, boolean>>({})
const statusRevision = ref(0)
let sessionId = 0

const modelSelection = computed(() => {
  void statusRevision.value
  return getAiModelSelection()
})
const accessStatus = computed(() => {
  void statusRevision.value
  return getAiAccessStatus()
})
const canSend = computed(() => accessStatus.value.customAiReady)
const hasUtoolsAiRuntime = () =>
  typeof window !== 'undefined' && typeof (window as any).utools?.ai === 'function'
const credentialFor = (provider: string): ModelCatalogCredential => {
  const shared = (wordsStore.userApiKeys as any)?.[provider]
  const legacyOcr = (wordsStore as any).userOcrApiKeys?.[provider]
  const entry = shared || legacyOcr || {}
  return {
    appkey: entry.appkey || '',
    key: entry.key || '',
    baseUrl: entry.baseUrl || '',
    protocol: entry.protocol,
  }
}
const modelCredential = computed<ModelCatalogCredential>(() => {
  const provider = modelSelection.value.provider
  return provider ? credentialFor(provider) : {}
})
function isProviderConfigured(provider: string): boolean {
  if (provider === 'utoolsai') return hasUtoolsAiRuntime()
  const entry = (wordsStore.userApiKeys as any)?.[provider]
  const appkey = String(entry?.appkey || '').trim()
  if (!appkey) return false
  if (provider === 'custom') return !!String(entry?.baseUrl || '').trim()
  return true
}
// 只列已配置密钥/地址的厂商；未配置的厂商不显示
const configuredProviders = computed(() => getAiModelProviderOptions()
  .filter(option => isProviderConfigured(option.value))
  .map(option => ({
    value: option.value,
    label: providerLabels[option.value] || option.label,
    credential: credentialFor(option.value),
    hasUtoolsAi: option.value === 'utoolsai' && hasUtoolsAiRuntime(),
  })))
const currentProviderConfigured = computed(() =>
  configuredProviders.value.some(option => option.value === modelSelection.value.provider)
)
const sessionProviderModels = new Map<string, string>()
const onSwitchModel = (value: string) => {
  const provider = modelSelection.value.provider
  if (!provider) return
  sessionProviderModels.set(provider, value || '')
  wordsStore.setAiAssistantModel(provider as TranslationPlatform, value || '')
  statusRevision.value++
}
const onSwitchProvider = (nextProvider: string) => {
  const current = modelSelection.value.provider
  if (!nextProvider || nextProvider === current) return
  if (current && modelSelection.value.model) {
    sessionProviderModels.set(current, modelSelection.value.model)
  }
  const remembered = sessionProviderModels.get(nextProvider) || ''
  wordsStore.setAiAssistantModel(nextProvider as TranslationPlatform, remembered)
  statusRevision.value++
}

function providerLabel(provider: string): string {
  return providerLabels[provider] || provider
}

const modelDisplay = computed(() => {
  const { provider, model } = modelSelection.value
  if (!provider) return ''
  return model || '未选择模型'
})

const thinkingText = computed(() => {
  if (props.word) return '正在结合当前词条思考…'
  return '正在思考，必要时会调用慢记工具…'
})

const composerPlaceholder = computed(() => {
  if (props.word) return `问问 ${props.word.text} 的含义、搭配或用法…`
  return '例如：帮我找一下和 apple 有关的单词，或直接提问'
})

const chatNote = computed(() => {
  if (!enabled.value) return '总开关关闭时不会调用任何模型。'
  if (!modelSelection.value.provider) return '尚未选择 AI 模型：请前往「设置 → AI 助手」选择模型后再对话。'
  if (!accessStatus.value.customAiReady) return '所选模型当前不可用，请在「设置 → AI 助手」检查模型与 API Key 配置。'
  return '模型支持工具调用时可执行查找内容 / 建记忆宫殿 / 文章挂载 / 生成助记；涉及写入的操作完成后可在对应页面查看。'
})

watch(visible, (open) => {
  sessionId++
  sending.value = false
  if (!open) return
  const currentSession = sessionId
  statusRevision.value++
  enabled.value = readAiAssistantEnabled()
  errorMessage.value = ''
  input.value = props.word ? '' : (props.initialPrompt || '')
  if (props.word) {
    messages.value = []
    localMnemonic.value = null
    failedLinkImages.value = {}
    void generateMnemonic({ text: props.word.text, mode: 'local' }).then(result => {
      if (currentSession !== sessionId || result.isError) return
      failedLinkImages.value = {}
      localMnemonic.value = result.structuredContent || null
    })
  }
}, { immediate: true })

watch(() => props.initialPrompt, (prompt) => {
  if (props.modelValue && !props.word && prompt) input.value = prompt
})

function isDataImageUrl(url?: string): boolean {
  return typeof url === 'string' && /^data:image\//i.test(url.trim())
}

function hasLinkImage(link: MnemonicLink): boolean {
  return typeof link.imageUrl === 'string' && link.imageUrl.trim().length > 0
}

function linkAlt(link: MnemonicLink): string {
  return `${link.text || ''} ${link.label || ''}`.trim()
}

function linkPlaceholder(link: MnemonicLink): string {
  return (link.text || link.label || '').trim() || '·'
}

function isLinkImageFailed(index: number): boolean {
  return !!failedLinkImages.value[index]
}

function handleLinkImageError(index: number) {
  failedLinkImages.value = { ...failedLinkImages.value, [index]: true }
}

function applyExample(prompt: string) {
  input.value = prompt
  void nextTick(() => {
    try {
      inputRef.value?.focus?.()
    } catch {
      // 测试或宿主无焦点能力时忽略
    }
  })
}

function openModelSettings() {
  emit('open-settings')
  try {
    if (typeof window !== 'undefined' && typeof window.dispatchEvent === 'function') {
      window.dispatchEvent(new CustomEvent('sr-open-ai-model-settings', {
        detail: { source: 'ai-assistant-dialog', provider: modelSelection.value.provider },
      }))
    }
  } catch {
    // 无自定义事件环境时保留可见路径提示
  }
}

async function scrollToBottom() {
  await nextTick()
  if (scrollRef.value) scrollRef.value.scrollTop = scrollRef.value.scrollHeight
}

function handleComposerKeydown(event: KeyboardEvent) {
  if (event.key !== 'Enter' || event.shiftKey || event.altKey) return
  if (event.isComposing || event.keyCode === 229) return
  event.preventDefault()
  void onSend()
}

async function onSend() {
  if (sending.value) return
  errorMessage.value = ''
  statusRevision.value++
  enabled.value = readAiAssistantEnabled()
  if (!enabled.value) {
    errorMessage.value = '请先在「设置 → AI 助手」打开总开关'
    return
  }
  if (!canSend.value) {
    errorMessage.value = modelSelection.value.provider
      ? `所选模型 ${providerLabel(modelSelection.value.provider)} · ${modelDisplay.value} 当前不可用，请检查配置或宿主能力`
      : '请先在「设置 → AI 助手」选择 AI 模型'
    return
  }
  const text = input.value.trim()
  if (!text) return

  messages.value.push({ role: 'user', content: text })
  input.value = ''
  sending.value = true
  const currentSession = sessionId
  void scrollToBottom()

  try {
    const history = messages.value.slice(-12).map(message => ({
      role: message.role,
      content: message.content,
    }))
    let content: string
    if (props.word) {
      content = await askWordAiTutor(props.word, history)
    } else {
      const config = getCustomAiConfig()
      if (!config) {
        throw new Error(`所选模型 ${providerLabel(modelSelection.value.provider)} · ${modelDisplay.value} 当前不可用，请检查配置`)
      }
      const result = await runAiChatWithTools({
        config,
        systemPrompt: assistantSystemPrompt.value,
        messages: history,
        tools: AI_CHAT_TOOL_DEFINITIONS,
        timeoutMs: 60_000,
      })
      content = result.text.trim() || '已完成处理，但没有返回文字说明。'
    }
    if (currentSession !== sessionId) return
    messages.value.push({ role: 'assistant', content })
  } catch (error: any) {
    if (currentSession !== sessionId) return
    errorMessage.value = error?.message || 'AI 请求失败，请稍后重试'
  } finally {
    if (currentSession === sessionId) {
      sending.value = false
      void scrollToBottom()
    }
  }
}
</script>

<style scoped lang="scss">
.ai-chat {
  display: flex;
  flex-direction: column;
  gap: 10px;
  color: var(--utools-text-secondary);
  font-size: 12px;
}

.ai-notice {
  padding: 9px 11px;
  border-radius: 8px;
  background: var(--utools-primary-light, rgba(82, 121, 111, 0.1));
  color: var(--utools-text-secondary);
  line-height: 1.6;
}

.ai-model-summary {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px;
  padding: 7px 10px;
  border: 1px solid var(--utools-border-divider);
  border-radius: 8px;
  background: var(--utools-bg-card);
  color: var(--utools-text-secondary);

  strong {
    color: var(--utools-text-primary);
    font-weight: 600;
  }

  code {
    padding: 1px 6px;
    border-radius: 4px;
    background: var(--utools-bg-tertiary);
    color: var(--utools-text-primary);
    font-size: 11px;
  }
}

.ai-model-summary-label,
.ai-model-summary-empty {
  color: var(--utools-text-tertiary);
  flex: 0 0 auto;
}

.ai-model-summary-warning {
  color: var(--el-color-danger);
  font-size: 11px;
}

.ai-model-settings-link {
  margin-left: 6px;
  padding: 0;
  border: 0;
  background: none;
  color: var(--utools-primary);
  font-size: inherit;
  text-decoration: underline;
  cursor: pointer;
}

.ai-model-path {
  display: inline-block;
  margin-left: 6px;
  color: var(--utools-text-tertiary);
}

.word-ai-context {
  padding: 2px 0 10px;
  border-bottom: 1px solid var(--utools-border-divider);

  p {
    margin: 5px 0 0;
    line-height: 1.6;
    white-space: pre-wrap;
    overflow-wrap: anywhere;
  }
}

.word-ai-heading {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  gap: 10px;

  strong {
    color: var(--utools-text-primary);
    font-size: 22px;
    line-height: 1.3;
    overflow-wrap: anywhere;
  }

  span {
    color: var(--utools-text-tertiary);
    font-size: 13px;
  }
}

.word-ai-mnemonic {
  padding: 9px 11px;
  border-left: 2px solid var(--utools-primary);
  border-radius: 4px 8px 8px 4px;
  background: var(--utools-primary-light, rgba(82, 121, 111, 0.08));

  > p {
    margin: 7px 0 0;
    color: var(--utools-text-secondary);
    line-height: 1.5;
  }
}

.word-ai-section-title {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  color: var(--utools-text-primary);
  font-weight: 600;

  small {
    color: var(--utools-text-tertiary);
    font-size: 10px;
    font-weight: 400;
  }
}

.word-ai-mnemonic-links {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  margin-top: 7px;
}

.word-ai-mnemonic-link {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
  max-width: 100%;
  padding: 4px 8px 4px 4px;
  border-radius: 7px;
  background: var(--utools-bg-card);
  color: var(--utools-text-secondary);
  font-size: 11px;
  box-sizing: border-box;
}

.word-ai-mnemonic-thumb {
  width: 44px;
  height: 44px;
  aspect-ratio: 1;
  flex: 0 0 44px;
  border-radius: 6px;
  overflow: hidden;
  background: var(--utools-bg-tertiary);
}

img.word-ai-mnemonic-thumb {
  display: block;
  object-fit: cover;
}

.word-ai-mnemonic-glyph {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  color: var(--utools-text-primary);
  font-size: 22px;
  line-height: 1;
  text-align: center;
  word-break: break-all;
}

.word-ai-mnemonic-text {
  min-width: 0;
  line-height: 1.4;
  overflow-wrap: anywhere;

  b {
    margin-right: 4px;
    color: var(--utools-primary);
    font-weight: 600;
  }
}

.ai-examples {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px;
}

.ai-examples-label {
  color: var(--utools-text-tertiary);
  font-size: 11px;
}

.ai-example-chip {
  padding: 4px 9px;
  border: 1px solid var(--utools-border-divider);
  border-radius: 999px;
  background: var(--utools-bg-card);
  color: var(--utools-text-secondary);
  font-size: 11px;
  line-height: 1.4;
  cursor: pointer;
  transition: border-color 0.15s ease, color 0.15s ease;

  &:hover:not(:disabled) {
    border-color: var(--utools-primary);
    color: var(--utools-primary);
  }

  &:focus-visible {
    outline: 2px solid var(--utools-primary);
    outline-offset: 2px;
  }

  &:disabled {
    opacity: 0.6;
    cursor: default;
  }
}

.word-ai-examples {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 7px;

  .ai-examples-label {
    grid-column: 1 / -1;
  }

  .ai-example-chip {
    padding: 7px 10px;
    border-radius: 7px;
    text-align: left;
  }
}

.ai-messages {
  min-height: 150px;
  max-height: 320px;
  overflow-y: auto;
  overscroll-behavior: contain;
  padding: 12px;
  border: 1px solid var(--utools-border-divider);
  border-radius: 10px;
  background: var(--utools-bg-tertiary);
}

.ai-message {
  display: flex;
  flex-direction: column;
  gap: 4px;

  & + & {
    margin-top: 12px;
  }

  &.is-user .ai-message-role {
    text-align: right;
  }

  &.is-user .ai-message-content {
    align-self: flex-end;
    max-width: 86%;
    padding: 8px 10px;
    border-radius: 10px 10px 2px 10px;
    background: var(--utools-primary);
    color: #fff;
    white-space: pre-wrap;
    overflow-wrap: anywhere;
  }

  &.is-assistant .ai-message-content {
    padding: 8px 10px;
    border-radius: 10px 10px 10px 2px;
    background: var(--utools-bg-card);
    color: var(--utools-text-primary);
    border: 1px solid var(--utools-border-divider);
    line-height: 1.65;
    white-space: pre-wrap;
    overflow-wrap: anywhere;
  }
}

.ai-message-role {
  color: var(--utools-text-tertiary);
  font-size: 11px;
}

.ai-thinking {
  color: var(--utools-text-tertiary) !important;
}

.ai-composer {
  display: flex;
  align-items: flex-end;
  gap: 8px;

  :deep(.el-textarea__inner) {
    font-size: 12px;
  }

  .el-button {
    flex-shrink: 0;
  }
}

.visually-hidden {
  position: absolute;
  width: 1px;
  height: 1px;
  padding: 0;
  margin: -1px;
  overflow: hidden;
  clip-path: inset(50%);
  white-space: nowrap;
  border: 0;
}

.ai-error {
  margin: 0;
  color: var(--el-color-danger);
  font-size: 12px;
}

.ai-chat-note {
  margin: 0;
  color: var(--utools-text-tertiary);
  font-size: 11px;
  line-height: 1.6;
}

@media (max-width: 480px) {
  .word-ai-examples {
    grid-template-columns: 1fr;
  }

  .word-ai-mnemonic-link {
    flex: 1 1 100%;
  }

  .word-ai-section-title {
    align-items: flex-start;
    flex-direction: column;
    gap: 3px;
  }
}
</style>
