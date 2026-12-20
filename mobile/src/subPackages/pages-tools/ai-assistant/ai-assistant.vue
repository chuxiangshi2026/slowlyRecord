<template>
  <view class="assistant-page" :class="themeClass">
    <AppBackground />
    <view class="intro">
      <text class="intro-title">AI 记忆助手</text>
      <text class="intro-desc">搜索学习内容、知识建宫殿、文章挂载与本地规则助记；生成式能力只使用你自己配置的模型。</text>
    </view>

    <view class="card switch-card">
      <view class="switch-row">
        <text class="switch-label">AI 助手总开关</text>
        <switch :checked="enabled" color="#52796f" @change="onToggleEnabled" />
      </view>
      <text class="hint" v-if="!enabled">默认关闭。关闭时不调用任何模型、不写入 AI 生成缓存，基础学习功能不受影响。</text>
      <text class="hint" v-else>已开启。本地能力可用；生成式助记仅使用自配模型，不占用免费翻译额度。</text>
    </view>

    <template v-if="enabled">
      <view class="card status-card">
        <text class="section-label">当前状态</text>
        <view class="status-line">
          <text class="status-key">本地能力</text>
          <text class="status-val">搜索 / 建宫殿 / 挂载 / 规则助记</text>
        </view>
        <view class="status-line">
          <text class="status-key">自配 AI</text>
          <text class="status-val" :class="{ ready: status.customAiReady }">
            {{ status.customAiReady ? providerLabel : '未配置（生成式不可用）' }}
          </text>
        </view>
        <button class="link-btn" @click="goTranslationSettings">
          {{ status.customAiReady ? '查看 / 更换自配模型' : '去「我的 → 翻译引擎」配置自配模型' }}
        </button>
      </view>

      <view class="card">
        <text class="section-label">🧠 生成助记</text>
        <textarea
          v-model="mnemonicText"
          class="input-area"
          placeholder="输入字母串或数字串，如 shop、13912345678"
          :maxlength="2000"
          auto-height
        />
        <view class="btn-row">
          <button class="action-btn" :disabled="busy" @click="onGenerateMnemonic('local')">本地规则助记</button>
          <button class="action-btn primary" :disabled="busy" @click="onGenerateMnemonic('custom')">自配 AI 生成</button>
        </view>
        <view v-if="mnemonicResult" class="result-box">
          <text class="result-story">{{ mnemonicResult.story }}</text>
          <text class="result-meta">
            来源：{{ mnemonicResult.source === 'local-rules' ? '本地规则' : `自配 AI${mnemonicResult.provider ? ' · ' + mnemonicResult.provider : ''}` }}{{ mnemonicResult.cached ? ' · 命中缓存' : '' }}
          </text>
        </view>
        <text v-if="errorMessage" class="error-text">{{ errorMessage }}</text>
      </view>

      <view class="card">
        <text class="section-label">🔍 搜索内容</text>
        <view class="inline-row">
          <input
            v-model="searchQuery"
            class="text-input"
            placeholder="搜索文章、单词、数字条目、宫殿"
            confirm-type="search"
            @confirm="onSearch"
          />
          <button class="small-btn" @click="onSearch">搜索</button>
        </view>
        <view v-if="searchHits.length" class="hit-list">
          <view v-for="hit in searchHits" :key="hit.type + hit.id" class="hit-item">
            <text class="hit-title">{{ hit.title }}</text>
            <text class="hit-summary">{{ hit.summary }}</text>
            <text class="hit-type">{{ hit.typeLabel }}</text>
          </view>
        </view>
        <text v-else-if="searched" class="hint">没有命中内容，或输入更具体的关键词。</text>
      </view>

      <view class="card">
        <text class="section-label">🏛️ 知识建宫殿</text>
        <input
          v-model="packId"
          class="text-input"
          placeholder="输入知识包 ID，如 physics-laws"
        />
        <button class="action-btn" @click="goConfirmPack">打开知识详情确认页</button>
        <text class="hint">会先打开知识详情，由你确认后再点击「用记忆宫殿」创建，不会自动写入。</text>
      </view>

      <view class="card">
        <text class="section-label">📖 文章挂载到宫殿</text>
        <input v-model="mountPalaceId" class="text-input" placeholder="宫殿 ID" />
        <input v-model="mountArticleId" class="text-input" placeholder="文章 ID" />
        <view class="mode-row">
          <view class="mode-chip" :class="{ on: mountMode === 'sentence' }" @click="mountMode = 'sentence'">按句切块</view>
          <view class="mode-chip" :class="{ on: mountMode === 'paragraph' }" @click="mountMode = 'paragraph'">按段切块</view>
        </view>
        <button class="action-btn" @click="onMountArticle">确认挂载到空桩</button>
        <text v-if="mountMessage" class="hint">{{ mountMessage }}</text>
      </view>
    </template>
  </view>
</template>

<script setup lang="ts">
import { ref, computed } from 'vue'
import { onShow } from '@dcloudio/uni-app'
import { useMemoryPalace } from '@/stores/useMemoryPalace'
import { useTextMemory } from '@/stores/useTextMemory'
import { useNumberMemory } from '@/stores/useNumberMemory'
import { useLetterMemory } from '@/stores/useLetterMemory'
import { useMobileWords } from '@/stores/useMobileWords'
import { getDefaultSuggestion } from '@/utils/letter-preset'
import { getPegSuggestion } from '@/utils/number-memory-preset'
import {
  buildMobileMnemonic,
  createDefaultMobileAiDeps,
  getMobileAiAccessStatus,
  readMobileUserAiKeys,
  readMobilePreferredProvider,
  readMobileAiEnabled,
  writeMobileAiEnabled,
  type MobileAiAccessStatus,
  type MobileAiProvider,
  type MobileAiStorage,
  type MobileMnemonicPayload,
} from './ai-assistant-core'

interface SearchHit {
  type: string
  typeLabel: string
  id: string
  title: string
  summary: string
}

const palaceStore = useMemoryPalace()
const textStore = useTextMemory()
const numberStore = useNumberMemory()
const letterStore = useLetterMemory()
const wordsStore = useMobileWords()

const storage: MobileAiStorage = {
  get: (key: string) => uni.getStorageSync(key),
  set: (key: string, value: unknown) => uni.setStorageSync(key, value),
}

const enabled = ref(false)
const status = ref<MobileAiAccessStatus>({
  enabled: false,
  customAiReady: false,
  localCapabilities: [],
  generativeCapabilities: [],
})
const providerLabels: Record<MobileAiProvider, string> = {
  openai: 'OpenAI',
  deepseek: 'DeepSeek',
  qwen: '通义千问',
  kimi: 'Kimi',
  glm: '智谱 GLM',
  ollama: '本地 Ollama',
}
const providerLabel = computed(() => status.value.provider ? providerLabels[status.value.provider] : '')

const mnemonicText = ref('')
const mnemonicResult = ref<MobileMnemonicPayload | null>(null)
const errorMessage = ref('')
const busy = ref(false)

const searchQuery = ref('')
const searchHits = ref<SearchHit[]>([])
const searched = ref(false)

const packId = ref('')
const mountPalaceId = ref('')
const mountArticleId = ref('')
const mountMode = ref<'sentence' | 'paragraph'>('sentence')
const mountMessage = ref('')

function refreshStatus() {
  enabled.value = readMobileAiEnabled(storage)
  status.value = getMobileAiAccessStatus({
    storage,
    userKeys: readMobileUserAiKeys(),
    preferredProvider: readMobilePreferredProvider(),
  })
}

onShow(() => {
  refreshStatus()
  palaceStore.load()
  textStore.load()
  numberStore.load()
  void letterStore.ensureLoaded().catch(() => {})
  void wordsStore.loadWords().catch(() => {})
})

function onToggleEnabled(event: any) {
  const value = !!event?.detail?.value
  enabled.value = value
  writeMobileAiEnabled(value, storage)
  refreshStatus()
}

function goTranslationSettings() {
  try {
    uni.setStorageSync('slowly_open_translation_settings', '1')
    uni.switchTab({ url: '/pages/profile/profile' })
  } catch {
    uni.showToast({ title: '请到「我的 → 翻译引擎」配置', icon: 'none' })
  }
}

async function onGenerateMnemonic(mode: 'local' | 'custom') {
  if (busy.value) return
  errorMessage.value = ''
  busy.value = true
  try {
    palaceStore.load()
    textStore.load()
    numberStore.load()
    await letterStore.ensureLoaded().catch(() => {})
    const deps = createDefaultMobileAiDeps({
      storage,
      lookupLetter: (letters: string) => letterStore.getDisplay(letters) || getDefaultSuggestion(letters),
      lookupNumber: (num: string) => {
        const association = numberStore.getAssociation(num)
        return association?.description || getPegSuggestion(num) || undefined
      },
    })
    const result = await buildMobileMnemonic({ text: mnemonicText.value, mode }, deps)
    if (result.isError) {
      mnemonicResult.value = null
      errorMessage.value = `${result.code ? `[${result.code}] ` : ''}${result.content[0]?.text || '生成失败'}`
      return
    }
    mnemonicResult.value = result.structuredContent || null
  } catch (e: any) {
    mnemonicResult.value = null
    errorMessage.value = e?.message || '生成失败，请稍后重试'
  } finally {
    busy.value = false
  }
}

function maskDigits(value: unknown): string {
  return String(value ?? '').replace(/\d{3,}/g, run => '*'.repeat(run.length >= 6 ? 4 : 3) + run.slice(-2))
}

function onSearch() {
  const query = searchQuery.value.trim().toLowerCase()
  searched.value = true
  if (!query) {
    searchHits.value = []
    return
  }
  palaceStore.load()
  textStore.load()
  numberStore.load()
  const hits: SearchHit[] = []
  const matches = (...values: unknown[]) => values.some(value => String(value ?? '').toLowerCase().includes(query))

  for (const article of textStore.articles) {
    if (matches(article.title, article.content)) {
      hits.push({
        type: 'article',
        typeLabel: '文本',
        id: article._id,
        title: article.title,
        summary: article.content.replace(/\s+/g, ' ').slice(0, 80),
      })
    }
  }
  for (const word of wordsStore.allWords) {
    if (matches(word.word, word.meaning)) {
      hits.push({
        type: 'word',
        typeLabel: '单词',
        id: word.id,
        title: word.word,
        summary: maskDigits(word.meaning || '').slice(0, 80),
      })
    }
  }
  for (const entry of numberStore.entries) {
    if (matches(entry.title, entry.numbers, entry.description)) {
      hits.push({
        type: 'number',
        typeLabel: '数字',
        id: entry._id,
        title: maskDigits(entry.title),
        summary: maskDigits(entry.numbers),
      })
    }
  }
  for (const palace of palaceStore.palaces) {
    if (matches(palace.name)) {
      hits.push({
        type: 'palace',
        typeLabel: '宫殿',
        id: palace._id,
        title: palace.name,
        summary: `${palace.loci.length} 个桩位`,
      })
    }
  }
  searchHits.value = hits.slice(0, 10)
}

function goConfirmPack() {
  const id = packId.value.trim()
  if (!id) {
    uni.showToast({ title: '请输入知识包 ID', icon: 'none' })
    return
  }
  uni.navigateTo({
    url: `/subPackages/pages-knowledge/knowledge-detail?packId=${encodeURIComponent(id)}&aiConfirm=1`,
  })
}

function onMountArticle() {
  mountMessage.value = ''
  palaceStore.load()
  textStore.load()
  const palaceIdValue = mountPalaceId.value.trim()
  const articleIdValue = mountArticleId.value.trim()
  if (!palaceIdValue || !articleIdValue) {
    mountMessage.value = '需要同时填写宫殿 ID 和文章 ID'
    return
  }
  const palace = palaceStore.getPalace(palaceIdValue)
  if (!palace) {
    mountMessage.value = '[NOT_FOUND] 记忆宫殿不存在'
    return
  }
  const article = textStore.articles.find(item => item._id === articleIdValue)
  if (!article) {
    mountMessage.value = '[NOT_FOUND] 文本文章不存在'
    return
  }
  if (!article.content || !article.content.trim()) {
    mountMessage.value = '[EMPTY_CONTENT] 文章内容为空'
    return
  }
  const occupied = new Set(palaceStore.pegsOf(palaceIdValue).map(peg => peg.locusOrder))
  if (!palace.loci.some(locus => !occupied.has(locus.order))) {
    mountMessage.value = '[NO_FREE_LOCUS] 宫殿没有空桩，请先解除一个挂载'
    return
  }
  const result = palaceStore.mountArticle(palaceIdValue, article, mountMode.value)
  if (result.mounted <= 0) {
    mountMessage.value = '[STORAGE_WRITE_FAILED] 没有可挂载的内容或保存失败'
    return
  }
  const skipped = Math.max(0, result.totalChunks - result.mounted)
  mountMessage.value = `已挂载 ${result.mounted}/${result.totalChunks} 块${skipped ? `，跳过 ${skipped} 块` : ''}`
  uni.showToast({ title: '已挂载到空桩', icon: 'success' })
}
</script>

<style scoped>
.assistant-page {
  min-height: 100vh;
  box-sizing: border-box;
  padding: 24rpx 24rpx calc(32rpx + env(safe-area-inset-bottom));
}
.intro { margin-bottom: 20rpx; }
.intro-title { display: block; font-size: 40rpx; font-weight: bold; color: var(--sr-text-strong); }
.intro-desc { display: block; margin-top: 10rpx; font-size: 24rpx; line-height: 1.6; color: var(--sr-text-3); }
.card {
  background: var(--sr-card);
  border-radius: 18rpx;
  padding: 24rpx;
  margin-bottom: 20rpx;
}
.switch-row { display: flex; align-items: center; justify-content: space-between; }
.switch-label { font-size: 30rpx; color: var(--sr-text-strong); }
.section-label { display: block; font-size: 28rpx; font-weight: 600; color: var(--sr-text-strong); margin-bottom: 16rpx; }
.hint { display: block; margin-top: 12rpx; font-size: 23rpx; line-height: 1.6; color: var(--sr-text-3); }
.status-line { display: flex; justify-content: space-between; margin-bottom: 10rpx; font-size: 25rpx; }
.status-key { color: var(--sr-text-3); }
.status-val { color: var(--sr-text-2); }
.status-val.ready { color: #52796f; }
.link-btn { margin-top: 12rpx; background: transparent; color: #52796f; font-size: 25rpx; text-align: left; padding: 0; line-height: 1.6; }
.link-btn::after { border: none; }
.input-area, .text-input {
  box-sizing: border-box;
  width: 100%;
  background: var(--sr-card-2);
  border-radius: 12rpx;
  padding: 18rpx;
  font-size: 27rpx;
  color: var(--sr-text-strong);
  min-height: 80rpx;
}
.input-area { min-height: 140rpx; margin-bottom: 16rpx; }
.text-input { margin-bottom: 14rpx; }
.btn-row { display: flex; gap: 16rpx; }
.action-btn {
  flex: 1;
  background: var(--sr-card-2);
  color: var(--sr-text-strong);
  border-radius: 12rpx;
  font-size: 26rpx;
  padding: 14rpx 0;
  margin: 0;
}
.action-btn.primary { background: #52796f; color: #fff; }
.inline-row { display: flex; gap: 12rpx; align-items: center; }
.inline-row .text-input { flex: 1; margin-bottom: 0; }
.small-btn { background: #52796f; color: #fff; border-radius: 12rpx; font-size: 25rpx; padding: 0 26rpx; margin: 0; }
.result-box { margin-top: 16rpx; padding: 18rpx; border-radius: 12rpx; background: var(--sr-card-2); }
.result-story { display: block; font-size: 28rpx; line-height: 1.7; color: var(--sr-text-strong); }
.result-meta { display: block; margin-top: 10rpx; font-size: 22rpx; color: var(--sr-text-3); }
.error-text { display: block; margin-top: 14rpx; font-size: 24rpx; line-height: 1.6; color: #c45656; }
.hit-list { margin-top: 16rpx; }
.hit-item { padding: 14rpx 0; border-bottom: 1rpx solid var(--sr-line, rgba(128, 128, 128, 0.16)); }
.hit-title { display: block; font-size: 27rpx; color: var(--sr-text-strong); }
.hit-summary { display: block; margin-top: 4rpx; font-size: 23rpx; color: var(--sr-text-2); }
.hit-type { display: inline-block; margin-top: 6rpx; font-size: 21rpx; color: var(--sr-text-3); }
.mode-row { display: flex; gap: 12rpx; margin-bottom: 14rpx; }
.mode-chip { padding: 10rpx 22rpx; border-radius: 22rpx; background: var(--sr-card-2); font-size: 24rpx; color: var(--sr-text-2); }
.mode-chip.on { background: #52796f; color: #fff; }
</style>
