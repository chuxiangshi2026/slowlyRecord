<template>
  <view class="assistant-page sr-page" :class="themeClass">
    <AppBackground />
    <view class="local-body">
      <view class="free-banner">
        <text class="free-title">本地学习工具</text>
        <text class="free-desc">全部在本机处理，不调用在线模型、不上传内容</text>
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
  </view>
</template>

<script setup lang="ts">
import { ref, computed } from 'vue'
import { onLoad, onShow } from '@dcloudio/uni-app'
import { useMobileWords, type MobileWord } from '@/stores/useMobileWords'
import { useTextMemory } from '@/stores/useTextMemory'
import { useNumberMemory } from '@/stores/useNumberMemory'
import { useMemoryPalace } from '@/stores/useMemoryPalace'
import type { MobileTextArticle } from '@/stores/useUtils/types'
import {
  buildLocalMnemonic,
  executeConfirmedAction,
  prepareMountArticleAction,
  preparePackPalaceAction,
  resolveAddWordsBankTarget,
  searchLocalContent,
  type ActionExecutionDeps,
  type LocalSearchHit,
  type LocalSources,
  type PendingAction,
} from './ai-agent'
import { openPage } from '../../../utils/navigation'
import { KNOWLEDGE_PACK_LIST } from '../../../data/knowledge-pack-index'

const wordsStore = useMobileWords()
const textStore = useTextMemory()
const numberStore = useNumberMemory()
const palaceStore = useMemoryPalace()

const localTools = [
  { id: 'search', title: '搜索我的内容', desc: '按关键词查找本地单词、文章、数字条目和宫殿' },
  { id: 'mnemonic', title: '本地规则助记', desc: '把字母串或数字串转成形象联想' },
  { id: 'palace', title: '建宫殿 / 挂文章', desc: '按名称选择目标和内容，预览确认后执行' },
] as const

const activeLocalTool = ref<string>('search')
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

let pendingContext: Record<string, unknown> = {}
let contextApplied = false

onLoad((query) => {
  pendingContext = { ...(query || {}) }
})

onShow(() => {
  textStore.load()
  numberStore.load()
  palaceStore.load()
  void wordsStore.loadWords().catch(() => {}).then(() => applyPendingContext())
})

const sources = computed<LocalSources>(() => {
  const words = (wordsStore.allWords?.length ? wordsStore.allWords : wordsStore.words) || []
  return {
    words: words.map((word: MobileWord) => ({ id: word.id, word: word.word, meaning: word.meaning })),
    articles: (textStore.articles || []).map((article) => ({ _id: article._id, title: article.title, content: article.content })),
    numbers: (numberStore.entries || []).map((entry) => ({ _id: entry._id, title: entry.title, numbers: entry.numbers, description: entry.description })),
    palaces: (palaceStore.palaces || []).map((palace) => ({ _id: palace._id, name: palace.name, loci: palace.loci })),
  }
})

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

function openLinkPath(path: string) {
  if (!path.startsWith('/')) return
  void openPage(path)
}

function copyText(value: string) {
  uni.setClipboardData({ data: value, success: () => uni.showToast({ title: '已复制', icon: 'none' }) })
}
</script>

<style scoped>
.assistant-page { padding-top: 14rpx; padding-bottom: calc(36rpx + env(safe-area-inset-bottom)); }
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
.small-primary::after { border: none; }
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
.preview-title { display: block; font-size: 28rpx; font-weight: 600; color: var(--sr-text); }
.preview-detail { display: block; margin-top: 10rpx; font-size: 24rpx; line-height: 1.55; color: var(--sr-text-2); }
.preview-actions { display: flex; align-items: center; justify-content: flex-end; gap: 20rpx; margin-top: 22rpx; }
.preview-cancel { margin: 0; background: transparent; color: var(--sr-text-2); font-size: 26rpx; height: 80rpx; line-height: 80rpx; padding: 0 22rpx; }
.preview-confirm { margin: 0; background: var(--sr-primary); color: var(--sr-on-primary); font-size: 26rpx; height: 80rpx; line-height: 80rpx; padding: 0 30rpx; border-radius: 16rpx; }
</style>
