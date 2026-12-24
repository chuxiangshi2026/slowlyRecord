<template>
  <view class="assistant-page sr-page" :class="themeClass">
    <AppBackground />
    <view class="segment-bar sr-surface">
      <view class="segment-item" :class="{ active: activeMode === 'local' }" @click="switchMode('local')">本地工具</view>
      <view class="segment-item" :class="{ active: activeMode === 'custom' }" @click="switchMode('custom')">AI 对话</view>
    </view>

    <view v-if="activeMode === 'local'" class="local-body">
      <view class="free-banner">
        <text class="free-title">免费本地模式</text>
        <text class="free-desc">全部在本地处理，不调用模型、不上传内容</text>
      </view>

      <view v-for="tool in localTools" :key="tool.id" class="tool-card sr-surface">
        <view class="tool-head" hover-class="sr-row-hover" :hover-stay-time="120" @click="activeLocalTool = activeLocalTool === tool.id ? '' : tool.id">
          <view class="tool-head-copy">
            <text class="tool-title">{{ tool.title }}</text>
            <text class="tool-desc">{{ tool.desc }}</text>
          </view>
          <text class="tool-chevron">{{ activeLocalTool === tool.id ? '−' : '›' }}</text>
        </view>

        <view v-if="activeLocalTool === tool.id" class="tool-body">
          <template v-if="tool.id === 'search'">
            <view class="input-line">
              <input v-model="searchQuery" class="local-input" placeholder="输入单词、文章标题或关键词" confirm-type="search" @confirm="runSearch" />
              <button class="small-primary" hover-class="press" @click="runSearch">搜索</button>
            </view>
            <text v-if="searched && !searchHits.length" class="inline-hint">没有找到相关内容，换个关键词试试。</text>
            <view v-for="hit in searchHits" :key="hit.type + hit.id" class="hit-row" hover-class="sr-row-hover" @click="openLinkPath(hit.pagePath)">
              <view class="hit-copy">
                <text class="hit-title">{{ hit.title }}</text>
                <text class="hit-summary">{{ hit.summary }}</text>
              </view>
              <text class="hit-type">{{ hit.typeLabel }}</text>
            </view>
          </template>

          <template v-else-if="tool.id === 'mnemonic'">
            <text class="field-hint">支持字母串或数字串，例如 shop、139123</text>
            <textarea v-model="mnemonicInput" class="local-textarea" :auto-height="true" maxlength="120" placeholder="输入要编码的字母或数字" />
            <button class="small-primary wide-btn" hover-class="press" @click="runLocalMnemonic">生成规则助记</button>
            <view v-if="mnemonicOutput" class="result-box">
              <text class="result-story">{{ mnemonicOutput }}</text>
              <button class="text-btn" @click="copyText(mnemonicOutput)">复制助记</button>
            </view>
            <text v-if="mnemonicError" class="error-text">{{ mnemonicError }}</text>
          </template>

          <template v-else>
            <view class="sub-tabs">
              <text class="sub-tab" :class="{ on: palaceToolMode === 'mount' }" @click="palaceToolMode = 'mount'">文章挂宫殿</text>
              <text class="sub-tab" :class="{ on: palaceToolMode === 'pack' }" @click="palaceToolMode = 'pack'">知识包建宫</text>
            </view>

            <template v-if="palaceToolMode === 'mount'">
              <text class="field-hint">选择文章</text>
              <picker :range="articleTitles" :value="articlePickerIndex" @change="articlePickerIndex = Number($event.detail.value)">
                <view class="picker-box">{{ selectedArticle?.title || '请先添加一篇文章' }}<text>›</text></view>
              </picker>
              <text class="field-hint">目标宫殿</text>
              <picker :range="palacePickerLabels" :value="palacePickerIndex" @change="palacePickerIndex = Number($event.detail.value)">
                <view class="picker-box">{{ palacePickerLabels[palacePickerIndex] || '+ 新建宫殿' }}<text>›</text></view>
              </picker>
              <input v-if="isNewPalaceSelected" v-model="newPalaceName" class="local-input full-input" placeholder="给新宫殿起个名字" />
              <view class="sub-tabs compact">
                <text class="sub-tab" :class="{ on: mountMode === 'sentence' }" @click="mountMode = 'sentence'">按句切块</text>
                <text class="sub-tab" :class="{ on: mountMode === 'paragraph' }" @click="mountMode = 'paragraph'">按段切块</text>
              </view>
              <button class="small-primary wide-btn" hover-class="press" @click="previewArticleMount">生成挂载预览</button>
            </template>

            <template v-else>
              <text class="field-hint">选择知识包（只按名称选择，无需输入 ID）</text>
              <picker :range="packNames" :value="packPickerIndex" @change="packPickerIndex = Number($event.detail.value)">
                <view class="picker-box">{{ packNames[packPickerIndex] }}<text>›</text></view>
              </picker>
              <text class="inline-hint">{{ KNOWLEDGE_PACK_LIST[packPickerIndex]?.description }}（共 {{ KNOWLEDGE_PACK_LIST[packPickerIndex]?.itemCount }} 项）</text>
              <button class="small-primary wide-btn" hover-class="press" @click="previewPackPalace">生成建宫预览</button>
            </template>
          </template>
        </view>
      </view>

      <view v-if="manualAction" class="action-preview sr-surface">
        <text class="preview-title">{{ manualAction.title }}</text>
        <text class="preview-detail">{{ manualAction.detail }}</text>
        <view class="preview-actions">
          <button class="preview-cancel" :disabled="manualBusy" @click="manualAction = null">取消</button>
          <button class="preview-confirm" :disabled="manualBusy" hover-class="press" @click="confirmManualAction">{{ manualBusy ? '处理中…' : '确认执行' }}</button>
        </view>
      </view>
    </view>

    <view v-else class="custom-body">
      <view class="ai-gen-banner">
        <text class="ai-gen-banner-text">AI生成 · 人工智能生成内容，仅供参考</text>
      </view>
      <view class="model-bar sr-surface" hover-class="sr-row-hover" :hover-stay-time="120" @click="goModelSettings">
        <view class="model-copy">
          <text class="model-name">{{ modelConfig ? `${providerLabel(modelConfig.provider)} · ${modelConfig.model}` : '未配置自配模型' }}</text>
          <text class="model-sub">{{ modelConfig ? '按量计费 · 使用你自己的 Key' : '配置完成后才会发起任何付费请求' }}</text>
        </view>
        <text class="model-settings">模型设置 ›</text>
      </view>

      <view v-if="!modelConfig" class="config-empty sr-surface">
        <text class="config-title">还没有连接模型</text>
        <text class="config-desc">付费 AI 对话默认不启用。你可以去填写自己的 API Key；本地工具不需要任何配置。</text>
        <button class="small-primary config-btn" @click="goModelSettings">去配置模型</button>
      </view>

      <view v-else class="chat-list">
        <view v-if="!messages.length" class="chat-empty">
          <text class="empty-heading">想记什么？</text>
          <text class="empty-sub">可以直接提问，也可以让 AI 帮你整理功能入口。</text>
          <text class="permission-hint">{{ dataAccess ? '已允许模型查询本地学习数据' : '本地数据授权未开启，模型不会读取你的词库和文章' }}</text>
        </view>

        <view v-for="(msg, msgIndex) in messages" :key="msgIndex" class="msg-row" :class="msg.role">
          <view class="msg-content">
            <text v-if="msg.role === 'assistant'" class="msg-ai-tag">AI生成</text>
            <view v-if="msg.text" class="bubble"><text class="msg-text">{{ msg.text }}</text></view>

            <view v-for="(entry, actionIndex) in msg.actions || []" :key="'a' + actionIndex" class="action-card sr-surface">
              <text class="card-title">{{ entry.action.title }}</text>
              <text class="card-detail">{{ entry.action.detail }}</text>
              <template v-if="entry.state === 'pending' || entry.state === 'working' || entry.state === 'error'">
                <button class="card-primary" :disabled="entry.state === 'working'" @click="confirmChatAction(entry)">{{ entry.state === 'working' ? '执行中…' : entry.state === 'error' ? '重试' : confirmLabel(entry.action) }}</button>
                <button class="card-cancel" :disabled="entry.state === 'working'" @click="cancelChatAction(entry)">取消</button>
              </template>
              <text v-else class="card-result">{{ entry.result }}</text>
              <text v-if="entry.state === 'error' && entry.result" class="card-result">{{ entry.result }}</text>
            </view>

            <view v-for="(card, cardIndex) in msg.cards || []" :key="'c' + cardIndex" class="action-card sr-surface" @click="openLinkPath(card.path)">
              <text class="card-title">{{ card.title }}</text>
              <text class="card-detail">{{ card.description }}</text>
              <button class="card-primary" @click.stop="openLinkPath(card.path)">前往</button>
            </view>
          </view>
        </view>
        <view class="composer-space"></view>
      </view>
    </view>

    <view v-if="activeMode === 'custom' && modelConfig" class="chat-composer">
      <view class="composer-inner">
        <textarea v-model="draft" class="chat-input" :auto-height="true" :maxlength="1000" placeholder="发消息…" confirm-type="send" @confirm="sendMessage" />
        <button class="send-btn" :class="{ stopping: busy }" :disabled="!busy && !draft.trim()" @click="busy ? stopRequest() : sendMessage()">{{ busy ? '停' : '↑' }}</button>
      </view>
    </view>
  </view>
</template>

<script setup lang="ts">
import { ref, computed, nextTick } from 'vue'
import { onLoad, onShow, onUnload } from '@dcloudio/uni-app'
import { useMobileWords, type MobileWord } from '@/stores/useMobileWords'
import { useTextMemory } from '@/stores/useTextMemory'
import { useNumberMemory } from '@/stores/useNumberMemory'
import { useMemoryPalace } from '@/stores/useMemoryPalace'
import type { MobileTextArticle } from '@/stores/useUtils/types'
import {
  getMobileCustomAiConfig,
  readMobileAiDataAccess,
  type MobileAiConfig,
} from './ai-assistant-core'
import {
  buildAddWordsAction,
  buildAssistantTools,
  buildLocalMnemonic,
  executeAssistantTool,
  executeConfirmedAction,
  formatAiRequestError,
  prepareMountArticleAction,
  preparePackPalaceAction,
  resolveAddWordsBankTarget,
  runCustomChatTurn,
  searchLocalContent,
  type ActionExecutionDeps,
  type LocalSearchHit,
  type LocalSources,
  type PendingAction,
} from './ai-agent'
import { AI_CHAT_HISTORY_KEY, readAiChatGeneration, type ChatMessage } from '../../../utils/ai-connection'
import { buildTodayTaskSummary, type TaskCounts } from '../../../utils/today-tasks'
import { openPage } from '../../../utils/navigation'
import { KNOWLEDGE_PACK_LIST } from '../../../data/knowledge-pack-index'

type AssistantMode = 'local' | 'custom'
interface ChatActionEntry { action: PendingAction; state: 'pending' | 'working' | 'done' | 'cancelled' | 'error'; result?: string }
interface ChatItem { role: 'user' | 'assistant'; text: string; actions?: ChatActionEntry[]; cards?: Array<{ kind: 'link'; title: string; description: string; path: string }> }

const MODE_STORAGE_KEY = 'slowlyrecord_ai_chat_mode'
const wordsStore = useMobileWords()
const textStore = useTextMemory()
const numberStore = useNumberMemory()
const palaceStore = useMemoryPalace()

const localTools = [
  { id: 'search', title: '搜索我的内容', desc: '按关键词查找本地单词、文章、数字条目和宫殿' },
  { id: 'mnemonic', title: '本地规则助记', desc: '把字母串或数字串转成形象联想' },
  { id: 'palace', title: '建宫殿 / 挂文章', desc: '按名称选择目标和内容，预览确认后执行' },
] as const

function readInitialMode(): AssistantMode {
  try { return uni.getStorageSync(MODE_STORAGE_KEY) === 'custom' ? 'custom' : 'local' } catch { return 'local' }
}

const activeMode = ref<AssistantMode>(readInitialMode())
const activeLocalTool = ref<string>('search')
const modelConfig = ref<MobileAiConfig | null>(getMobileCustomAiConfig())
const dataAccess = ref(readMobileAiDataAccess())

const searchQuery = ref('')
const searched = ref(false)
const searchHits = ref<LocalSearchHit[]>([])
const mnemonicInput = ref('')
const mnemonicOutput = ref('')
const mnemonicError = ref('')

const palaceToolMode = ref<'mount' | 'pack'>('mount')
const articlePickerIndex = ref(0)
const palacePickerIndex = ref(0)
const newPalaceName = ref('')
const mountMode = ref<'sentence' | 'paragraph'>('sentence')
const packPickerIndex = ref(0)
const manualAction = ref<PendingAction | null>(null)
const manualBusy = ref(false)

const messages = ref<ChatItem[]>(loadHistory())
const draft = ref('')
const busy = ref(false)
let abortController: AbortController | null = null
let sessionGeneration = readAiChatGeneration()
let disposed = false

let pendingContext: Record<string, unknown> = {}
let contextApplied = false

onLoad((query) => {
  if (query?.mode === 'custom' || query?.mode === 'local') activeMode.value = query.mode
  pendingContext = { ...(query || {}) }
  if (query?.keyword || query?.wordId || query?.articleId || query?.palaceId) activeMode.value = 'local'
})

onShow(() => {
  syncHistoryAndGeneration()
  refreshModel()
  textStore.load()
  numberStore.load()
  palaceStore.load()
  void wordsStore.loadWords().catch(() => {}).then(() => applyPendingContext())
})

onUnload(() => {
  // 页面真正卸载时取消未完成请求并阻止迟到回调回写；navigateTo 去设置页只触发 onHide 不会走到这里
  disposed = true
  try { abortController?.abort() } catch { /* ignore */ }
  abortController = null
  busy.value = false
})

function syncHistoryAndGeneration() {
  const latest = readAiChatGeneration()
  if (latest !== sessionGeneration) {
    // 外部已清空（代次变化）：以存储中的最新历史（空）为准，旧消息不复活
    sessionGeneration = latest
    messages.value = loadHistory()
  } else if (!busy.value) {
    messages.value = loadHistory()
  }
}

function refreshModel() {
  modelConfig.value = getMobileCustomAiConfig()
  dataAccess.value = readMobileAiDataAccess()
}

function switchMode(mode: AssistantMode) {
  if (busy.value && mode === 'local') stopRequest()
  activeMode.value = mode
  try { uni.setStorageSync(MODE_STORAGE_KEY, mode) } catch { /* ignore */ }
  refreshModel()
}

const sources = computed<LocalSources>(() => {
  const words = (wordsStore.allWords?.length ? wordsStore.allWords : wordsStore.words) || []
  return {
    words: words.map((word: MobileWord) => ({ id: word.id, word: word.word, meaning: word.meaning })),
    articles: (textStore.articles || []).map((article) => ({ _id: article._id, title: article.title, content: article.content })),
    numbers: (numberStore.entries || []).map((entry) => ({ _id: entry._id, title: entry.title, numbers: entry.numbers, description: entry.description })),
    palaces: (palaceStore.palaces || []).map((palace) => ({ _id: palace._id, name: palace.name, loci: palace.loci })),
  }
})

function compactTodaySummary() {
  const counts: TaskCounts = {
    words: wordsStore.reviewWords.length,
    text: textStore.dueArticleCount,
    number: numberStore.dueEntries.length,
    letter: 0,
    palace: palaceStore.palaces.reduce((sum, palace) => sum + palaceStore.dueCount(palace._id), 0),
  }
  const summary = buildTodayTaskSummary({ counts, hasAnyContent: sources.value.words.length + counts.text + counts.number > 0 })
  return { totalTasks: summary.total, summary: summary.headline, breakdown: summary.breakdownText }
}

function runSearch() {
  searchHits.value = searchLocalContent(searchQuery.value, sources.value, 10)
  searched.value = true
}

function runLocalMnemonic() {
  const result = buildLocalMnemonic(mnemonicInput.value)
  mnemonicOutput.value = result.ok ? result.story : ''
  mnemonicError.value = result.ok ? '' : result.message
}

const articleTitles = computed(() => textStore.articles.map((article) => article.title))
const selectedArticle = computed(() => textStore.articles[articlePickerIndex.value])
const palacePickerLabels = computed(() => [...palaceStore.palaces.map((palace) => palace.name), '+ 新建宫殿'])
const isNewPalaceSelected = computed(() => palacePickerIndex.value >= palaceStore.palaces.length)
const packNames = computed(() => KNOWLEDGE_PACK_LIST.map((pack) => pack.name))
const selectedPack = computed(() => KNOWLEDGE_PACK_LIST[packPickerIndex.value])

function freeCountOf(palaceId: string): number {
  const palace = palaceStore.getPalace(palaceId)
  if (!palace) return 0
  const occupied = new Set(palaceStore.pegsOf(palaceId).map((peg) => peg.locusOrder))
  return palace.loci.filter((locus) => !occupied.has(locus.order)).length
}

function previewArticleMount() {
  const article = selectedArticle.value
  if (!article) {
    uni.showToast({ title: '请先添加或选择一篇文章', icon: 'none' })
    return
  }
  try {
    const targetPalace = isNewPalaceSelected.value ? undefined : palaceStore.palaces[palacePickerIndex.value]
    manualAction.value = prepareMountArticleAction({
      article,
      ...(targetPalace ? { palace: { _id: targetPalace._id, name: targetPalace.name, freeCount: freeCountOf(targetPalace._id) } } : {}),
      newPalaceName: isNewPalaceSelected.value ? newPalaceName.value : undefined,
      mode: mountMode.value,
    })
  } catch (error: any) {
    uni.showToast({ title: error?.message || '无法生成预览', icon: 'none' })
  }
}

function previewPackPalace() {
  if (!selectedPack.value) return
  manualAction.value = preparePackPalaceAction(selectedPack.value)
}

function resolveTargetBank(bankName?: string) {
  return resolveAddWordsBankTarget(wordsStore.bankList, wordsStore.currentBankId, bankName)
}

const actionDeps: ActionExecutionDeps = {
  resolveBankId: (bankName) => resolveTargetBank(bankName).bankId,
  importWords: async (words, bankId) => {
    const now = Date.now()
    const payload = words.map((item) => ({
      id: '', word: item.word, meaning: item.meaning || '', addTime: now, reviewCount: 0, nextReviewTime: now, bankId,
    })) as MobileWord[]
    const result = await wordsStore.importWords(payload, bankId)
    return {
      success: result.success,
      importedCount: Array.isArray(result.imported) ? result.imported.length : 0,
      ...(result.message ? { message: result.message } : {}),
    }
  },
  getArticle: (articleId) => textStore.articles.find((article) => article._id === articleId),
  createPalace: (name, loci) => palaceStore.createPalace(name, loci),
  mountArticle: (palaceId, article, mode) => palaceStore.mountArticle(palaceId, article as MobileTextArticle, mode),
  openPackConfirmed: (packId) => {
    uni.navigateTo({ url: `/subPackages/pages-knowledge/knowledge-detail?packId=${encodeURIComponent(packId)}&assistantConfirmed=1` })
  },
}

async function confirmManualAction() {
  if (!manualAction.value || manualBusy.value) return
  manualBusy.value = true
  try {
    const result = await executeConfirmedAction(manualAction.value, actionDeps)
    uni.showToast({ title: result.message.slice(0, 30), icon: result.ok ? 'success' : 'none' })
    if (result.ok) manualAction.value = null
  } catch (error: any) {
    uni.showToast({ title: error?.message || '执行失败，请重试', icon: 'none' })
  } finally {
    manualBusy.value = false
  }
}

function applyPendingContext() {
  if (contextApplied || !pendingContext) return
  contextApplied = true
  if (pendingContext.keyword) {
    searchQuery.value = decodeURIComponent(String(pendingContext.keyword))
    activeLocalTool.value = 'search'
    runSearch()
  }
  if (pendingContext.wordId) {
    const word = (wordsStore.allWords || wordsStore.words || []).find((item: MobileWord) => item.id === pendingContext.wordId)
    if (word) {
      activeLocalTool.value = 'mnemonic'
      mnemonicInput.value = word.word
      runLocalMnemonic()
    }
  }
  if (pendingContext.articleId) {
    const index = textStore.articles.findIndex((article) => article._id === pendingContext.articleId)
    if (index >= 0) {
      articlePickerIndex.value = index
      activeLocalTool.value = 'palace'
      palaceToolMode.value = 'mount'
    }
  }
  if (pendingContext.palaceId) {
    const index = palaceStore.palaces.findIndex((palace) => palace._id === pendingContext.palaceId)
    if (index >= 0) {
      palacePickerIndex.value = index
      activeLocalTool.value = 'palace'
      palaceToolMode.value = 'mount'
    }
  }
}

function goModelSettings() {
  uni.navigateTo({ url: '/pages/settings/translation?tab=ai' })
}

function providerLabel(provider: string): string {
  return ({ deepseek: 'DeepSeek', qwen: '通义千问', kimi: 'Kimi', glm: '智谱 GLM', ollama: 'Ollama' } as Record<string, string>)[provider] || provider
}

function loadHistory(): ChatItem[] {
  try {
    const raw = uni.getStorageSync(AI_CHAT_HISTORY_KEY)
    if (!Array.isArray(raw)) return []
    return raw.filter((item) => item && (item.role === 'user' || item.role === 'assistant') && typeof item.text === 'string').slice(-50)
  } catch {
    return []
  }
}

function saveHistory() {
  // 代次已在外部递增（历史被清空）或页面已卸载时，禁止把旧内存消息写回存储
  if (disposed || readAiChatGeneration() !== sessionGeneration) return
  try { uni.setStorageSync(AI_CHAT_HISTORY_KEY, messages.value.slice(-50)) } catch { /* 存储满时仅保留本次会话 */ }
}

async function sendMessage() {
  const text = draft.value.trim()
  if (!text || busy.value || !modelConfig.value) return
  syncHistoryAndGeneration()
  const requestGeneration = sessionGeneration
  draft.value = ''
  messages.value.push({ role: 'user', text })
  saveHistory()
  scrollChatToEnd()

  const modelMessages: ChatMessage[] = [
    { role: 'system', content: '你是慢记的学习助手。回答简洁、具体。需要写入学习数据时只调用准备工具生成确认卡，绝不要声称已经写入。跳转功能只能使用 open_feature。' },
    ...messages.value.slice(-15).map((item) => ({ role: item.role, content: item.text } as ChatMessage)),
  ]

  busy.value = true
  const controller = new AbortController()
  abortController = controller
  const isGenerationValid = () =>
    !disposed && sessionGeneration === requestGeneration && readAiChatGeneration() === requestGeneration
  const isActiveRequest = () => abortController === controller

  try {
    const result = await runCustomChatTurn({
      messages: modelMessages,
      modelConfig: modelConfig.value,
      tools: buildAssistantTools(dataAccess.value),
      signal: controller.signal,
      executeTool: (name, args) => executeAssistantTool(name, args, {
        dataAccess: dataAccess.value,
        getSources: () => sources.value,
        getTodaySummary: compactTodaySummary,
        resolveBankTarget: resolveTargetBank,
      }),
    })
    if (!isGenerationValid() || !isActiveRequest()) return
    messages.value.push({
      role: 'assistant',
      text: result.text,
      ...(result.actions.length ? { actions: result.actions.map((action) => ({ action, state: 'pending' as const })) } : {}),
      ...(result.cards.length ? { cards: result.cards } : {}),
    })
  } catch (error) {
    if (!isGenerationValid() || !isActiveRequest()) return
    messages.value.push({ role: 'assistant', text: formatAiRequestError(error) })
  } finally {
    const shouldPersist = isActiveRequest() && isGenerationValid()
    if (isActiveRequest()) {
      busy.value = false
      abortController = null
    }
    if (shouldPersist) {
      saveHistory()
      scrollChatToEnd()
    }
  }
}

function stopRequest() {
  abortController?.abort()
}

async function confirmChatAction(entry: ChatActionEntry) {
  if (entry.state !== 'pending' && entry.state !== 'error') return
  entry.state = 'working'
  entry.result = ''
  try {
    const result = await executeConfirmedAction(entry.action, actionDeps)
    entry.state = result.ok ? 'done' : 'error'
    entry.result = result.message
  } catch (error: any) {
    entry.state = 'error'
    entry.result = error?.message || '执行失败，请重试'
  }
  saveHistory()
}

function cancelChatAction(entry: ChatActionEntry) {
  if (entry.state !== 'pending' && entry.state !== 'error') return
  entry.state = 'cancelled'
  entry.result = '已取消，未做任何写入'
  saveHistory()
}

function confirmLabel(action: PendingAction): string {
  if (action.kind === 'add_words') return '确认加入'
  if (action.kind === 'mount_article') return '确认挂载'
  return '确认建宫'
}

function openLinkPath(path: string) {
  if (!path.startsWith('/')) return
  void openPage(path)
}

function copyText(value: string) {
  uni.setClipboardData({ data: value, success: () => uni.showToast({ title: '已复制', icon: 'none' }) })
}

function scrollChatToEnd() {
  nextTick(() => {
    try { uni.pageScrollTo?.({ scrollTop: 99999, duration: 160 }) } catch { /* ignore */ }
  })
}
</script>

<style scoped>
.assistant-page { padding-top: 14rpx; padding-bottom: calc(36rpx + env(safe-area-inset-bottom)); }
.segment-bar { display: flex; padding: 8rpx; border-radius: 20rpx; margin-bottom: 22rpx; }
.segment-item { flex: 1; height: 76rpx; line-height: 76rpx; text-align: center; border-radius: 14rpx; color: var(--sr-text-2); font-size: 27rpx; }
.segment-item.active { background: var(--sr-primary-bg); color: var(--sr-primary); font-weight: 600; }
.press { opacity: .75; }
.free-banner { padding: 4rpx 4rpx 20rpx; }
.free-title { display: block; font-size: 28rpx; font-weight: 600; color: var(--sr-primary); }
.free-desc { display: block; margin-top: 6rpx; font-size: 24rpx; color: var(--sr-text-2); }
.tool-card { margin-bottom: 18rpx; padding: 0 24rpx; overflow: hidden; }
.tool-head { min-height: 104rpx; display: flex; align-items: center; justify-content: space-between; padding: 20rpx 0; border-radius: 12rpx; }
.tool-head-copy { flex: 1; display: flex; flex-direction: column; gap: 6rpx; }
.tool-title { font-size: 29rpx; font-weight: 500; color: var(--sr-text); }
.tool-desc { font-size: 24rpx; color: var(--sr-text-2); line-height: 1.4; }
.tool-chevron { font-size: 30rpx; color: var(--sr-text-3); margin-left: 16rpx; }
.tool-body { border-top: 1rpx solid var(--sr-border); padding: 22rpx 0 26rpx; }
.input-line { display: flex; align-items: center; gap: 14rpx; }
.local-input { flex: 1; min-width: 0; height: 84rpx; box-sizing: border-box; padding: 0 22rpx; border-radius: 16rpx; background: var(--sr-bg); border: 1rpx solid var(--sr-border); font-size: 26rpx; color: var(--sr-text); }
.full-input { width: 100%; margin-top: 12rpx; }
.small-primary { margin: 0; min-width: 112rpx; height: 84rpx; line-height: 84rpx; padding: 0 24rpx; border-radius: 16rpx; background: var(--sr-primary); color: var(--sr-on-primary); font-size: 26rpx; }
.small-primary::after, .send-btn::after { border: none; }
.wide-btn { width: 100%; margin-top: 20rpx; }
.inline-hint, .field-hint { display: block; margin-top: 14rpx; font-size: 24rpx; color: var(--sr-text-2); line-height: 1.5; }
.hit-row { min-height: 92rpx; padding: 20rpx 0; display: flex; align-items: center; border-bottom: 1rpx solid var(--sr-border); }
.hit-row:last-child { border-bottom: 0; }
.hit-copy { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 6rpx; }
.hit-title { font-size: 27rpx; color: var(--sr-text); font-weight: 500; }
.hit-summary { font-size: 23rpx; color: var(--sr-text-2); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.hit-type { font-size: 22rpx; color: var(--sr-text-3); margin-left: 16rpx; }
.local-textarea { width: 100%; box-sizing: border-box; min-height: 120rpx; margin-top: 14rpx; padding: 20rpx; background: var(--sr-bg); border: 1rpx solid var(--sr-border); border-radius: 16rpx; font-size: 27rpx; color: var(--sr-text); }
.result-box { margin-top: 20rpx; padding: 22rpx; border-radius: 16rpx; background: var(--sr-primary-bg); }
.result-story { display: block; font-size: 28rpx; color: var(--sr-text); line-height: 1.6; }
.text-btn { margin: 12rpx 0 0; padding: 0; width: auto; text-align: left; background: transparent; color: var(--sr-primary); font-size: 24rpx; line-height: 1.6; }
.text-btn::after { border: none; }
.error-text { display: block; margin-top: 16rpx; font-size: 24rpx; color: #b4554b; }
.sub-tabs { display: flex; gap: 12rpx; margin-bottom: 20rpx; }
.sub-tabs.compact { margin: 20rpx 0 0; }
.sub-tab { padding: 12rpx 20rpx; border-radius: 26rpx; background: var(--sr-card-2); color: var(--sr-text-2); font-size: 24rpx; }
.sub-tab.on { background: var(--sr-primary-bg); color: var(--sr-primary); font-weight: 600; }
.picker-box { min-height: 84rpx; box-sizing: border-box; padding: 0 20rpx; background: var(--sr-bg); border: 1rpx solid var(--sr-border); border-radius: 16rpx; display: flex; align-items: center; justify-content: space-between; font-size: 26rpx; color: var(--sr-text); }
.picker-box text { color: var(--sr-text-3); font-size: 28rpx; }
.action-preview { padding: 26rpx; margin-top: 8rpx; border: 1rpx solid var(--sr-primary); }
.preview-title, .card-title { display: block; font-size: 28rpx; font-weight: 600; color: var(--sr-text); }
.preview-detail, .card-detail { display: block; margin-top: 10rpx; font-size: 24rpx; line-height: 1.55; color: var(--sr-text-2); }
.preview-actions { display: flex; align-items: center; justify-content: flex-end; gap: 20rpx; margin-top: 22rpx; }
.preview-cancel { margin: 0; background: transparent; color: var(--sr-text-2); font-size: 26rpx; height: 80rpx; line-height: 80rpx; padding: 0 22rpx; }
.preview-confirm { margin: 0; background: var(--sr-primary); color: var(--sr-on-primary); font-size: 26rpx; height: 80rpx; line-height: 80rpx; padding: 0 30rpx; border-radius: 16rpx; }
.ai-gen-banner { margin-bottom: 18rpx; padding: 16rpx 22rpx; border-radius: 14rpx; background: var(--sr-primary-bg); border: 1rpx solid var(--sr-primary); }
.ai-gen-banner-text { display: block; font-size: 26rpx; font-weight: 600; color: var(--sr-primary); line-height: 1.4; }
.msg-ai-tag { display: inline-block; margin-bottom: 8rpx; padding: 4rpx 12rpx; border-radius: 8rpx; background: var(--sr-primary-bg); color: var(--sr-primary); font-size: 22rpx; font-weight: 600; line-height: 1.4; }
.model-bar { min-height: 96rpx; box-sizing: border-box; padding: 20rpx 24rpx; display: flex; align-items: center; justify-content: space-between; margin-bottom: 26rpx; }
.model-copy { display: flex; flex-direction: column; gap: 6rpx; min-width: 0; }
.model-name { font-size: 27rpx; color: var(--sr-text); font-weight: 600; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; max-width: 450rpx; }
.model-sub { font-size: 23rpx; color: #8a5d31; }
.model-settings { font-size: 24rpx; color: var(--sr-primary); margin-left: 12rpx; white-space: nowrap; }
.config-empty { margin-top: 48rpx; padding: 44rpx 32rpx; text-align: center; }
.config-title { display: block; font-size: 32rpx; font-weight: 600; color: var(--sr-text); }
.config-desc { display: block; margin: 16rpx 0 28rpx; font-size: 25rpx; color: var(--sr-text-2); line-height: 1.6; }
.config-btn { width: 320rpx; }
.chat-list { padding-top: 6rpx; }
.chat-empty { text-align: center; padding: 90rpx 30rpx 60rpx; }
.empty-heading { display: block; font-size: 40rpx; font-weight: 600; color: var(--sr-text); }
.empty-sub { display: block; margin-top: 18rpx; font-size: 25rpx; color: var(--sr-text-2); line-height: 1.5; }
.permission-hint { display: block; margin-top: 26rpx; font-size: 22rpx; color: var(--sr-text-3); }
.msg-row { display: flex; margin-bottom: 24rpx; }
.msg-row.user { justify-content: flex-end; }
.msg-content { max-width: 86%; }
.msg-row.user .msg-content { display: flex; flex-direction: column; align-items: flex-end; }
.bubble { padding: 18rpx 22rpx; border-radius: 20rpx; line-height: 1.6; }
.msg-row.user .bubble { background: var(--sr-primary-bg); border-bottom-right-radius: 6rpx; }
.msg-row.assistant .bubble { background: transparent; padding: 4rpx 0; }
.msg-text { font-size: 28rpx; color: var(--sr-text); line-height: 1.65; white-space: pre-wrap; word-break: break-word; }
.action-card { margin-top: 14rpx; padding: 22rpx; min-width: 480rpx; max-width: 560rpx; }
.card-primary { margin: 18rpx 0 0; width: 100%; height: 76rpx; line-height: 76rpx; border-radius: 14rpx; background: var(--sr-primary); color: var(--sr-on-primary); font-size: 25rpx; }
.card-cancel { margin: 8rpx 0 0; width: 100%; height: 64rpx; line-height: 64rpx; background: transparent; color: var(--sr-text-3); font-size: 23rpx; }
.card-result { display: block; margin-top: 16rpx; font-size: 24rpx; color: var(--sr-primary); }
.composer-space { height: 136rpx; }
.chat-composer { position: fixed; left: 0; right: 0; bottom: 0; z-index: 40; background: var(--sr-card); border-top: 1rpx solid var(--sr-border); padding: 14rpx 22rpx calc(14rpx + env(safe-area-inset-bottom)); }
.composer-inner { display: flex; align-items: flex-end; gap: 14rpx; max-width: 900rpx; margin: 0 auto; }
.chat-input { flex: 1; min-height: 48rpx; max-height: 150rpx; box-sizing: border-box; padding: 16rpx 24rpx; border-radius: 28rpx; background: var(--sr-bg); font-size: 27rpx; line-height: 1.4; color: var(--sr-text); }
.send-btn { flex-shrink: 0; width: 88rpx; height: 88rpx; line-height: 88rpx; padding: 0; border-radius: 50%; background: var(--sr-primary); color: var(--sr-on-primary); font-size: 34rpx; }
.send-btn[disabled] { opacity: .45; }
.send-btn.stopping { background: #7b857f; font-size: 25rpx; }
</style>