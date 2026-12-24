<template>
  <view class="page-container" :class="themeClass">
    <AppBackground />
    <view v-if="!page" class="empty-state">
      <text class="empty-title">学习页不存在</text>
      <button class="primary-btn" @click="goBack">返回</button>
    </view>

    <template v-else>
      <view class="page-header">
        <text class="back" @click="goBack">‹ 返回章节</text>
        <text class="page-title">{{ page.name }}</text>
        <text class="page-sub">{{ page.words.length }} 个单词 · {{ keyLabel }} · 已记住 {{ marked.size }}/{{ page.words.length }}</text>
      </view>

      <view class="toolbar">
        <view class="toolbar-switches">
          <view class="switch-row">
            <text class="switch-label">遮住释义</text>
            <switch :checked="hideMeaning" :color="theme.primaryColor" @change="onHideChange"/>
          </view>
          <view v-if="hideMeaning" class="switch-row">
            <text class="switch-label">直接显示释义</text>
            <switch :checked="directMeaning" :color="theme.primaryColor" @change="onDirectMeaningChange"/>
          </view>
        </view>
        <text class="link" @click="directoryVisible = !directoryVisible">章节目录</text>
        <text class="link" @click="toggleLayout">{{ layoutMode === 'map' ? '网格' : '导图' }}</text>
        <text class="link" @click="restart">重新开始</text>
        <text class="link" :class="{ active: organizeMode }" @click="toggleOrganize">编排</text>
      </view>

      <view class="bank-import-bar">
        <button class="bank-btn" size="mini" :disabled="!page.words.length || bankImporting"
                @click="addAllToWordBank">{{ bankImporting ? '加入中…' : `一键加入单词列表（${page.words.length} 词）` }}</button>
        <text class="bank-target" @click="chooseTargetBank">目标：{{ targetBankName }} ›</text>
      </view>

      <view v-if="directoryVisible" class="chapter-directory">
        <view v-for="(item, index) in chapterDirectory" :key="item.chapter._id" class="chapter-directory-group">
          <view class="chapter-directory-title" :class="{ current: item.chapter._id === page.chapterId }"
                @click="openChapter(item.chapter._id)">
            <text>{{ index + 1 }}. {{ item.chapter.name }}</text>
            <text class="chapter-directory-count">{{ item.pageCount }} 页 · {{ item.wordCount }} 词{{ item.hasSameName ? ' · 同名' : '' }}</text>
          </view>
          <text v-for="itemPage in item.pages" :key="itemPage._id" class="chapter-directory-page"
                :class="{ current: itemPage._id === pageId }" @click="openDirectoryPage(itemPage._id)">
            P{{ itemPage.order }} · {{ itemPage.name }}
          </text>
        </view>
      </view>

      <template v-if="!organizeMode">
      <view v-if="finished" class="finish-card">
        <text class="finish-title">本轮完成 · {{ page.lastScore ?? 0 }} 分</text>
        <text class="finish-desc">
          共 {{ page.lastRound?.total ?? page.words.length }} 词 · 首轮想起 {{ page.lastRound?.firstTryKnown ?? 0 }} · 重新回忆 {{ page.lastRound?.retriedCount ?? 0 }}
        </text>
        <text v-if="practiceRound" class="finish-desc">练习模式：已记录成绩，不调整正式复习时间</text>
        <text v-else class="finish-desc">下次复习：{{ dueLabel(page.nextReviewAt) }}</text>
        <button class="primary-btn" @click="restart">再记一遍</button>
        <button class="ghost-btn" @click="goBack">返回章节</button>
      </view>

      <template v-else>
        <view class="center-card">
          <text class="center-word">{{ page.key.value || '主题' }}</text>
          <text class="center-type">{{ keyTypeLabel }}</text>
        </view>

        <view v-if="saveError && marked.size === page.words.length" class="save-error">
          <text class="save-error-text">{{ saveError }}</text>
          <button size="mini" class="save-retry" @click="finish">重试保存</button>
        </view>

        <view v-if="layoutMode === 'grid'" class="node-grid">
          <view v-for="item in displayWords" :key="item.entryId"
                :class="['node-card', { marked: marked.has(item.entryId), wrong: firstWrong.has(item.entryId) }]"
                @click="reveal(item.entryId)">
            <text class="node-word"><text v-for="(part, partIndex) in rootParts(item.word.text)" :key="partIndex"
                  :class="{ 'root-match': part.matched }">{{ part.text }}</text></text>
            <text v-if="item.word.phonetic" class="node-phonetic">{{ item.word.phonetic }}</text>
            <text class="node-explains">{{ shouldHide(item.entryId) ? '点击显示释义' : (item.word.explains || '—') }}</text>
            <view class="node-actions">
              <text class="action ok" @click.stop="markRemembered(item.entryId)">✓ 记住了</text>
              <text class="action no" @click.stop="markForgot(item.entryId)">↺ 还没记住</text>
              <text class="action bank" @click.stop="addSingleToWordBank(item.word)">＋词库</text>
            </view>
          </view>
        </view>

        <!-- 导图布局：中心主题 + 环形词条，连线用旋转细条绘制（小程序不支持 SVG） -->
        <view v-else class="map-shell">
          <view class="map-canvas">
            <view class="map-center">
              <text class="map-center-word">{{ page.key.value || '主题' }}</text>
              <text class="map-center-type">{{ keyTypeLabel }}</text>
            </view>
            <view v-for="(item, index) in displayWords" :key="'line-' + item.entryId" class="map-line" :style="mapLineStyle(index, displayWords.length)"></view>
            <view v-for="(item, index) in displayWords" :key="item.entryId"
                  :class="['map-node', { marked: marked.has(item.entryId), wrong: firstWrong.has(item.entryId), revealed: shouldShowMeaning(item.entryId) }]"
                  :style="mapNodeStyle(index, displayWords.length)"
                  @click="reveal(item.entryId)">
              <text class="map-node-word"><text v-for="(part, partIndex) in rootParts(item.word.text)" :key="partIndex"
                    :class="{ 'root-match': part.matched }">{{ part.text }}</text></text>
              <text class="map-node-explains">{{ shouldHide(item.entryId) ? '点击显示' : (item.word.explains || '—') }}</text>
              <view class="map-node-actions">
                <text class="map-action ok" @click.stop="markRemembered(item.entryId)">✓</text>
                <text class="map-action no" @click.stop="markForgot(item.entryId)">↺</text>
              </view>
            </view>
          </view>
          <text class="map-hint">拖动不便时可切回网格；点击节点可显示释义</text>
        </view>
      </template>
      </template>
      <!-- 编排模式：词条编辑 / 移动 / 拆页（替代复习区展示） -->
      <view v-if="organizeMode && page" class="organize-panel">
        <view class="organize-head">
          <text class="organize-title">编排本页词条</text>
          <text class="organize-count">已选 {{ organizeSelected.size }} / {{ page.words.length }}</text>
        </view>
        <view v-for="entry in page.words" :key="entry.entryId" class="organize-row">
          <view class="organize-check" :class="{ checked: organizeSelected.has(entry.entryId || '') }" @click="toggleOrganizeSelect(entry.entryId || '')">
            <text v-if="organizeSelected.has(entry.entryId || '')" class="organize-check-mark">✓</text>
          </view>
          <view class="organize-main">
            <text class="organize-word">{{ entry.text }}</text>
            <text class="organize-explains">{{ entry.explains || '—' }}</text>
          </view>
          <view class="organize-ops">
            <text class="organize-op" @click="openEntryEditor(entry)">编辑</text>
            <text class="organize-op" @click="openMoveSheet(entry)">移动</text>
          </view>
        </view>
        <view class="organize-actions">
          <text class="organize-action" @click="toggleOrganizeSelectAll">{{ organizeSelected.size >= (page?.words.length || 0) ? '取消全选' : '全选' }}</text>
          <text class="organize-action" :class="{ disabled: !organizeSelected.size || bankImporting }" @click="addSelectedToWordBank">加入单词列表</text>
          <text class="organize-action primary" :class="{ disabled: !organizeSelected.size }" @click="splitSelectedEntries">拆成新页</text>
          <text class="organize-action" @click="toggleOrganize">完成</text>
        </view>
      </view>

      <!-- 词条编辑弹层 -->
      <view v-if="editorVisible" class="editor-mask" @click="editorVisible = false" @touchmove.stop.prevent="() => {}">
        <view class="editor-card" @click.stop @touchmove.stop>
          <text class="editor-title">编辑词条</text>
          <input class="editor-input" v-model="editorForm.text" placeholder="单词 / 词组"/>
          <input class="editor-input" v-model="editorForm.phonetic" placeholder="音标（可选）"/>
          <textarea class="editor-textarea" v-model="editorForm.explains" placeholder="释义"/>
          <textarea class="editor-textarea small" v-model="editorForm.note" placeholder="笔记 / 记忆点（可选）"/>
          <view class="editor-actions">
            <button class="editor-btn" @click="editorVisible = false">取消</button>
            <button class="editor-btn primary" @click="saveEntryEditor">保存</button>
          </view>
        </view>
      </view>

    </template>
  </view>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import { onLoad, onShow } from '@dcloudio/uni-app'
import { useWordBook } from '@/stores/useWordBook'
import { useMobileWords } from '@/stores/useMobileWords'
import { useTheme } from '@/stores/useTheme'
import { buildWordBookChapterDirectory, formatDueLabel } from '@/utils/word-book'
import { buildWordBookMobileWords } from '../../../utils/wordbook-bank-import'
import type { WordBookWord } from '@/types/word-book'

const theme = useTheme()
const store = useWordBook()
const wordsStore = useMobileWords()
const pageId = ref('')
const bankImporting = ref(false)
const targetBankId = ref('')
const hideMeaning = ref(false)
// R9：遮住释义时可再开「直接显示释义」，生词免点按（与桌面端复习模式同名开关同语义）
const directMeaning = ref(false)
// 学习状态一律按条目 ID（entryId）记录，增删排序后不串词；旧按下标的草稿（version 1）直接作废重开
const revealed = ref<Set<string>>(new Set())
const marked = ref<Set<string>>(new Set())
const firstWrong = ref<Set<string>>(new Set())
const finished = ref(false)
const practiceRound = ref(false)
const completedOnce = ref(false)
const directoryVisible = ref(false)
const saveError = ref('')
const order = ref<string[]>([])
const restored = ref(false)
const storageKey = computed(() => `sr_mobile_wordbook_round_${pageId.value}`)

const page = computed(() => store.getPage(pageId.value))

// ========== 编排模式：词条编辑 / 移动 / 拆页 ==========
const organizeMode = ref(false)
const organizeSelected = ref<Set<string>>(new Set())
const editorVisible = ref(false)
const editingEntryId = ref('')
const editorForm = ref({ text: '', phonetic: '', explains: '', note: '' })

function toggleOrganize() {
  organizeMode.value = !organizeMode.value
  if (!organizeMode.value) organizeSelected.value = new Set()
}

function toggleOrganizeSelect(entryId: string) {
  if (!entryId) return
  const next = new Set(organizeSelected.value)
  if (next.has(entryId)) next.delete(entryId)
  else next.add(entryId)
  organizeSelected.value = next
}

function toggleOrganizeSelectAll() {
  const words = page.value?.words || []
  organizeSelected.value = organizeSelected.value.size >= words.length
    ? new Set()
    : new Set(words.map(w => w.entryId).filter(Boolean) as string[])
}

function openEntryEditor(entry: WordBookWord) {
  editingEntryId.value = entry.entryId || ''
  editorForm.value = {
    text: entry.text,
    phonetic: entry.phonetic || '',
    explains: entry.explains || '',
    note: entry.note || '',
  }
  editorVisible.value = true
}

function saveEntryEditor() {
  const pageValue = page.value
  if (!pageValue || !editingEntryId.value) return
  const result = store.updatePageEntry(pageValue._id, editingEntryId.value, {
    text: editorForm.value.text,
    phonetic: editorForm.value.phonetic,
    explains: editorForm.value.explains,
    note: editorForm.value.note,
  })
  if (!result.ok) {
    uni.showToast({ title: result.message || '保存失败', icon: 'none' })
    return
  }
  editorVisible.value = false
  uni.showToast({ title: '已保存', icon: 'success' })
}

/** 移动到本章其他页（编排场景按章内调整） */
function openMoveSheet(entry: WordBookWord) {
  const pageValue = page.value
  if (!pageValue || !entry.entryId) return
  const targets = store.pagesOf(pageValue.chapterId).filter(p => p._id !== pageValue._id)
  if (!targets.length) {
    uni.showToast({ title: '本章只有这一页，无法移动', icon: 'none' })
    return
  }
  uni.showActionSheet({
    itemList: targets.map(p => `移动到 P${p.order} ${p.name}`),
    success: (res) => {
      const target = targets[res.tapIndex]
      if (!target) return
      const result = store.moveEntryToPage(pageValue._id, entry.entryId!, target._id)
      if (!result.ok) {
        uni.showToast({ title: result.message || '移动失败', icon: 'none' })
        return
      }
      uni.showToast({ title: '已移动', icon: 'none' })
    },
  })
}

function splitSelectedEntries() {
  const pageValue = page.value
  if (!pageValue || organizeSelected.value.size === 0) return
  const newPage = store.splitPage(pageValue._id, [...organizeSelected.value])
  if (!newPage) {
    uni.showToast({ title: '拆分失败：不能拆出全部词条或写入失败', icon: 'none' })
    return
  }
  organizeSelected.value = new Set()
  uni.showModal({
    title: '已拆成新页',
    content: `新页「${newPage.name}」已创建，共 ${newPage.words.length} 个词条。`,
    showCancel: false,
  })
}

const entryMap = computed(() => new Map((page.value?.words || []).map(word => [word.entryId || '', word])))
const displayWords = computed(() => order.value.flatMap(entryId => {
  const word = entryMap.value.get(entryId)
  return word ? [{ entryId, word }] : []
}))

onLoad((options: any) => {
  pageId.value = String(options?.pageId || '')
})

onShow(() => {
  store.load()
  wordsStore.loadWords().then(() => {
    if (!targetBankId.value || !wordsStore.bankList.some(b => b.id === targetBankId.value)) {
      targetBankId.value = wordsStore.currentBankId
    }
  }).catch(() => { /* 词库读取失败不阻塞学习页 */ })
  restoreRound()
})

const effectiveBankId = computed(() => targetBankId.value || wordsStore.currentBankId || 'default')
const targetBankName = computed(() =>
  wordsStore.bankList.find(b => b.id === effectiveBankId.value)?.name || '当前词库')

function chooseTargetBank() {
  if (bankImporting.value) return
  const banks = wordsStore.bankList
  if (!banks.length) {
    uni.showToast({ title: '词库尚未加载完成，请稍后重试', icon: 'none' })
    return
  }
  uni.showActionSheet({
    itemList: banks.map(b => `${b.name}${b.id === effectiveBankId.value ? '（当前）' : ''}`),
    success: (res) => {
      const picked = banks[res.tapIndex]
      if (picked) targetBankId.value = picked.id
    },
  })
}

function addAllToWordBank() {
  const words = page.value?.words || []
  if (!words.length) return
  void importBookWordsToBank(words)
}

function addSingleToWordBank(word: WordBookWord) {
  void importBookWordsToBank([word])
}

function addSelectedToWordBank() {
  if (!organizeSelected.value.size) return
  const words = (page.value?.words || []).filter(w => organizeSelected.value.has(w.entryId || ''))
  void importBookWordsToBank(words)
}

async function importBookWordsToBank(words: WordBookWord[]) {
  if (bankImporting.value || !words.length) return
  bankImporting.value = true
  try {
    const bankId = effectiveBankId.value
    await wordsStore.ensureBankLoaded(bankId)
    const bank = wordsStore.getBankById(bankId)
    if (!bank) {
      uni.showToast({ title: '目标词库不存在', icon: 'none' })
      return
    }
    // mergeExisting: false —— 只新增不覆盖，已有单词的释义与学习进度一律保持不变
    const { items } = buildWordBookMobileWords(words, {
      bankId,
      language: bank.language || 'en',
    })
    const res = await wordsStore.importWords(items, bankId, { mergeExisting: false })
    if (!res.success) {
      uni.showToast({ title: res.message || '写入词库失败', icon: 'none' })
      return
    }
    const added = res.imported.length
    const skipped = res.skippedCount
    if (added === 0) {
      uni.showToast({ title: '所选单词已在该词库中', icon: 'none' })
      return
    }
    const skipNote = skipped > 0 ? `，${skipped} 个已存在自动跳过（原有进度不变）` : ''
    if (words.length === 1) {
      uni.showToast({ title: `已加入「${res.imported[0].word}」`, icon: 'success' })
      return
    }
    uni.showModal({
      title: '已加入单词列表',
      content: `已把 ${added} 个新词加入「${bank.name}」${skipNote}。`,
      confirmText: '去学习',
      cancelText: '继续看页',
      success: (modalRes) => {
        if (!modalRes.confirm) return
        try {
          if (wordsStore.currentBankId !== bankId) wordsStore.switchBank(bankId)
        } catch { /* 切换失败仍尝试打开单词列表 */ }
        uni.navigateTo({ url: '/pages/words/words' })
      },
    })
  } finally {
    bankImporting.value = false
  }
}
const chapterDirectory = computed(() => page.value
  ? buildWordBookChapterDirectory(store.chaptersOf(page.value.bookId), store.pages)
  : [])
const keyTypeLabel = computed(() => {
  const map: Record<string, string> = { root: '词根', prefix: '前缀', suffix: '后缀', phonetic: '音标', text: '主题' }
  return map[page.value?.key.type || 'text'] || '主题'
})
const keyLabel = computed(() => (page.value?.key.value ? `${keyTypeLabel.value} ${page.value.key.value}` : keyTypeLabel.value))

function openChapter(chapterId: string) {
  directoryVisible.value = false
  if (chapterId === page.value?.chapterId) return
  uni.navigateTo({ url: `/subPackages/pages-memory/word-book/pages?bookId=${page.value?.bookId}&chapterId=${chapterId}` })
}

function openDirectoryPage(targetPageId: string) {
  directoryVisible.value = false
  if (targetPageId === pageId.value) return
  uni.navigateTo({ url: `/subPackages/pages-memory/word-book/page?pageId=${targetPageId}` })
}

function rootParts(text: string): Array<{ text: string; matched?: boolean }> {
  const root = String(page.value?.key.type === 'root' ? page.value.key.value : '').toLowerCase()
  const index = root ? text.toLowerCase().indexOf(root) : -1
  if (index < 0) return [{ text }]
  return [
    ...(index > 0 ? [{ text: text.slice(0, index) }] : []),
    { text: text.slice(index, index + root.length), matched: true },
    ...(index + root.length < text.length ? [{ text: text.slice(index + root.length) }] : []),
  ]
}

interface RoundDraft {
  version: 2
  order: string[]
  revealed: string[]
  marked: string[]
  wrong: string[]
  hideMeaning: boolean
  directMeaning: boolean
  practice: boolean
}

function pageEntryIds(): string[] {
  return (page.value?.words || []).map(word => word.entryId || '')
}

function shuffledEntryIds(): string[] {
  const list = pageEntryIds()
  for (let i = list.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[list[i], list[j]] = [list[j], list[i]]
  }
  return list
}

function persistRound() {
  if (!page.value || finished.value) return
  const draft: RoundDraft = {
    version: 2,
    order: order.value,
    revealed: [...revealed.value],
    marked: [...marked.value],
    wrong: [...firstWrong.value],
    hideMeaning: hideMeaning.value,
    directMeaning: directMeaning.value,
    practice: practiceRound.value,
  }
  try {
    uni.setStorageSync(storageKey.value, JSON.stringify(draft))
  } catch { /* 存储不可用时只保留在内存 */ }
}

function clearRoundStorage() {
  try {
    uni.removeStorageSync(storageKey.value)
  } catch { /* ignore */ }
}

function restoreRound() {
  if (restored.value || !page.value) return
  restored.value = true
  const ids = pageEntryIds()
  const fallback = () => {
    order.value = shuffledEntryIds()
  }
  try {
    const raw = uni.getStorageSync(storageKey.value)
    if (!raw) {
      fallback()
      return
    }
    const draft = (typeof raw === 'string' ? JSON.parse(raw) : raw) as RoundDraft
    if (draft.version !== 2 || !Array.isArray(draft.order)) throw new Error('invalid draft')
    const allIds = new Set(ids)
    const seen = new Set<string>()
    const validOrder: string[] = []
    for (const id of draft.order) {
      if (typeof id !== 'string' || !allIds.has(id) || seen.has(id)) continue
      seen.add(id)
      validOrder.push(id)
    }
    // 页面编辑过（增词）时把新词排到队尾，删词自然过滤，不再整轮作废
    order.value = [...validOrder, ...ids.filter(id => !seen.has(id))]
    const pickValid = (values: unknown) => new Set(
      (Array.isArray(values) ? values : []).filter((id): id is string => typeof id === 'string' && allIds.has(id)),
    )
    revealed.value = pickValid(draft.revealed)
    marked.value = pickValid(draft.marked)
    firstWrong.value = pickValid(draft.wrong)
    hideMeaning.value = !!draft.hideMeaning
    directMeaning.value = !!draft.directMeaning
    practiceRound.value = !!draft.practice
    saveError.value = ''
    if (ids.length > 0 && marked.value.size === ids.length) finish()
  } catch {
    clearRoundStorage()
    fallback()
  }
}

function onHideChange(event: any) {
  hideMeaning.value = !!event.detail.value
  persistRound()
}

function onDirectMeaningChange(event: any) {
  directMeaning.value = !!event.detail.value
  persistRound()
}

function shouldHide(entryId: string): boolean {
  return hideMeaning.value && !directMeaning.value && !revealed.value.has(entryId)
}

// ========== 导图布局 ==========
const layoutMode = ref<'grid' | 'map'>('grid')

function toggleLayout() {
  layoutMode.value = layoutMode.value === 'grid' ? 'map' : 'grid'
}

function shouldShowMeaning(entryId: string): boolean {
  return !shouldHide(entryId)
}

/** 环形半径（百分比）：节点越多越往外扩，保证不压中心节点 */
function mapRadius(total: number): number {
  if (total <= 4) return 30
  if (total <= 8) return 36
  return 41
}

function mapNodeStyle(index: number, total: number): string {
  const angle = (-90 + (360 / Math.max(total, 1)) * index) * Math.PI / 180
  const radius = mapRadius(total)
  const x = 50 + Math.cos(angle) * radius
  const y = 50 + Math.sin(angle) * radius
  return `left:${x.toFixed(2)}%;top:${y.toFixed(2)}%;`
}

function mapLineStyle(index: number, total: number): string {
  const angleDeg = -90 + (360 / Math.max(total, 1)) * index
  return `width:${mapRadius(total)}%;transform:rotate(${angleDeg}deg);`
}

function reveal(entryId: string) {
  if (!shouldHide(entryId)) return
  const next = new Set(revealed.value)
  next.add(entryId)
  revealed.value = next
  persistRound()
}

function markRemembered(entryId: string) {
  const next = new Set(marked.value)
  if (next.has(entryId)) {
    next.delete(entryId)
    marked.value = next
    persistRound()
    return
  }
  next.add(entryId)
  marked.value = next
  if (next.size === (page.value?.words.length || 0)) finish()
  else persistRound()
}

function markForgot(entryId: string) {
  const next = new Set(marked.value)
  next.delete(entryId)
  marked.value = next
  const nextWrong = new Set(firstWrong.value)
  nextWrong.add(entryId)
  firstWrong.value = nextWrong
  const nextRevealed = new Set(revealed.value)
  nextRevealed.add(entryId)
  revealed.value = nextRevealed
  order.value = [...order.value.filter(item => item !== entryId), entryId]
  persistRound()
}

function finish() {
  if (!page.value || finished.value || marked.value.size !== page.value.words.length) return
  saveError.value = ''
  const total = page.value.words.length
  const result = store.completeRound(page.value._id, {
    total,
    firstTryKnown: Math.max(0, total - firstWrong.value.size),
    retriedCount: firstWrong.value.size,
    firstTryWrongEntryIds: [...firstWrong.value],
    finishedAt: Date.now(),
  }, { practice: practiceRound.value })
  if (!result.ok) {
    saveError.value = result.message || '保存失败'
    persistRound()
    uni.showToast({ title: saveError.value, icon: 'none' })
    return
  }
  finished.value = true
  completedOnce.value = true
  clearRoundStorage()
}

function restart() {
  revealed.value = new Set()
  marked.value = new Set()
  firstWrong.value = new Set()
  order.value = shuffledEntryIds()
  saveError.value = ''
  finished.value = false
  // 已完成过一轮后再练：只记录成绩，不调整正式复习时间
  practiceRound.value = completedOnce.value
  clearRoundStorage()
}

function dueLabel(nextReviewAt: number): string {
  return formatDueLabel(nextReviewAt)
}

function goBack() {
  uni.navigateBack({ delta: 1 })
}
</script>

<style lang="scss" scoped>
.page-container {
  min-height: 100vh;
  padding: 24rpx;
  box-sizing: border-box;
  
}

.page-header {
  margin-bottom: 16rpx;
}

.back {
  display: block;
  font-size: 24rpx;
  color: var(--sr-primary);
  margin-bottom: 8rpx;
}

.page-title {
  display: block;
  font-size: 34rpx;
  font-weight: 600;
  color: var(--sr-text);
}

.page-sub {
  display: block;
  margin-top: 6rpx;
  font-size: 24rpx;
  color: var(--sr-text-2);
}

.toolbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 16rpx;
}

.toolbar-switches {
  display: flex;
  flex-direction: column;
  gap: 8rpx;
}

.switch-row {
  display: flex;
  align-items: center;
  gap: 12rpx;
}

.switch-label {
  font-size: 24rpx;
  color: var(--sr-text-2);
}

.link {
  font-size: 24rpx;
  color: var(--sr-primary);
}

.center-card {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 12rpx;
  padding: 22rpx;
  margin-bottom: 16rpx;
  border-radius: 20rpx;
  background: var(--sr-card-glass);
  border: 1rpx solid var(--sr-primary);
}

.center-word {
  font-size: 34rpx;
  font-weight: 600;
  color: var(--sr-primary);
}

.center-type {
  font-size: 22rpx;
  color: var(--sr-text-2);
}

.save-error {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16rpx;
  padding: 16rpx 20rpx;
  margin-bottom: 16rpx;
  color: var(--sr-danger);
  background: var(--sr-card);
  border: 1rpx solid var(--sr-danger);
  border-radius: 16rpx;
}

.save-error-text {
  flex: 1;
  font-size: 24rpx;
}

.save-retry {
  flex: none;
  margin: 0;
}

.node-grid {
  display: flex;
  flex-wrap: wrap;
  gap: 16rpx;
}

.node-card {
  width: calc(50% - 8rpx);
  box-sizing: border-box;
  padding: 20rpx 18rpx;
  border-radius: 18rpx;
  background: var(--sr-card);
  border: 1rpx solid var(--sr-border);

  &.marked {
    border-color: var(--sr-primary);
  }

  &.wrong {
    border-color: var(--sr-danger);
  }
}

.node-word {
  display: block;
  font-size: 30rpx;
  font-weight: 600;
  color: var(--sr-text);
}

.root-match {
  color: var(--sr-danger);
  font-weight: 700;
}

.node-phonetic {
  display: block;
  margin-top: 4rpx;
  font-size: 22rpx;
  color: var(--sr-text-2);
}

.node-explains {
  display: block;
  margin-top: 8rpx;
  font-size: 24rpx;
  color: var(--sr-text-2);
  line-height: 1.4;
  min-height: 2.8em;
}

.node-actions {
  display: flex;
  gap: 16rpx;
  margin-top: 10rpx;
}

.action {
  flex: 1;
  min-height: 88rpx;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 26rpx;
  border-radius: 12rpx;
  background: var(--sr-card-2);

  &.ok {
    color: var(--sr-primary);
  }

  &.no {
    color: var(--sr-text-2);
  }

  &:active {
    opacity: 0.7;
  }
}

.chapter-directory {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 12rpx;
  margin-bottom: 16rpx;
  padding: 16rpx;
  border-radius: 16rpx;
  background: var(--sr-card-glass);
  border: 1rpx solid var(--sr-border);
}

.chapter-directory-group {
  min-width: 0;
  padding: 12rpx;
  border-radius: 12rpx;
  background: var(--sr-bg);
}

.chapter-directory-title {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 8rpx;
  padding-bottom: 8rpx;
  color: var(--sr-text);
  font-size: 24rpx;
  font-weight: 600;
  border-bottom: 1rpx solid var(--sr-border);

  &.current {
    color: var(--sr-primary);
  }
}

.chapter-directory-count {
  flex-shrink: 0;
  color: var(--sr-text-2);
  font-size: 18rpx;
  font-weight: 400;
}

.chapter-directory-page {
  display: block;
  padding: 10rpx 6rpx;
  color: var(--sr-text-2);
  font-size: 22rpx;
  line-height: 1.3;

  &.current {
    color: var(--sr-primary);
    font-weight: 600;
  }
}

.finish-card {
  padding: 40rpx 24rpx;
  border-radius: 20rpx;
  background: var(--sr-card-glass);
  border: 1rpx solid var(--sr-border);
  text-align: center;
}

.finish-title {
  display: block;
  font-size: 34rpx;
  color: var(--sr-text);
  font-weight: 600;
}

.finish-desc {
  display: block;
  margin: 14rpx 0 30rpx;
  font-size: 24rpx;
  color: var(--sr-text-2);
  line-height: 1.5;
}

.empty-state {
  padding: 100rpx 0;
  text-align: center;
}

.empty-title {
  display: block;
  font-size: 30rpx;
  color: var(--sr-text);
  margin-bottom: 24rpx;
}

.primary-btn {
  width: 100%;
  height: 76rpx;
  line-height: 76rpx;
  border-radius: 38rpx;
  background: var(--sr-primary);
  color: var(--sr-on-primary);
  font-size: 28rpx;
  margin-bottom: 16rpx;
}

.ghost-btn {
  width: 100%;
  height: 76rpx;
  line-height: 76rpx;
  border-radius: 38rpx;
  background: transparent;
  border: 1rpx solid var(--sr-border);
  color: var(--sr-text-2);
  font-size: 28rpx;
}

/* ========== 编排模式 ========== */
.link.active {
  color: var(--sr-primary);
  font-weight: 600;
}

.organize-panel {
  margin: 16rpx 24rpx 120rpx;
  background: var(--sr-card-glass);
  border-radius: 16rpx;
  padding: 20rpx 24rpx;
  box-sizing: border-box;
}

.organize-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding-bottom: 12rpx;
  border-bottom: 1rpx solid var(--sr-border);
}

.organize-title {
  font-size: 28rpx;
  font-weight: 600;
  color: var(--sr-text);
}

.organize-count {
  font-size: 24rpx;
  color: var(--sr-text-2);
}

.organize-row {
  display: flex;
  align-items: center;
  gap: 16rpx;
  padding: 16rpx 0;
  border-bottom: 1rpx solid var(--sr-border);
  box-sizing: border-box;
  width: 100%;
}

.organize-check {
  width: 40rpx;
  height: 40rpx;
  border-radius: 50%;
  border: 2rpx solid var(--sr-border);
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  box-sizing: border-box;

  &.checked {
    background: var(--sr-primary);
    border-color: var(--sr-primary);
  }
}

.organize-check-mark {
  color: var(--sr-on-primary);
  font-size: 24rpx;
  line-height: 1;
}

.organize-main {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
}

.organize-word {
  font-size: 28rpx;
  color: var(--sr-text);
  font-weight: 600;
}

.organize-explains {
  font-size: 24rpx;
  color: var(--sr-text-2);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.organize-ops {
  display: flex;
  gap: 20rpx;
  flex-shrink: 0;
}

.organize-op {
  font-size: 24rpx;
  color: var(--sr-primary);
}

.organize-actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: flex-end;
  gap: 20rpx;
  padding-top: 20rpx;
}

.bank-import-bar {
  margin-top: 16rpx;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16rpx;
  background: var(--sr-card);
  border-radius: 16rpx;
  padding: 16rpx 20rpx;
}

.bank-btn {
  margin: 0;
  background: var(--sr-primary);
  color: var(--sr-on-primary);
  font-size: 24rpx;
  border-radius: 32rpx;
}

.bank-target {
  font-size: 22rpx;
  color: var(--sr-primary);
  flex-shrink: 0;
}

.node-actions .action.bank {
  flex-basis: 100%;
  min-height: 64rpx;
  font-size: 24rpx;
  color: var(--sr-primary);
  border: 1rpx solid var(--sr-primary);
}

.organize-action {
  font-size: 26rpx;
  color: var(--sr-text-2);

  &.primary {
    color: var(--sr-primary);
    font-weight: 600;
  }

  &.disabled {
    opacity: 0.4;
  }
}

.editor-mask {
  position: fixed;
  inset: 0;
  z-index: 50;
  background: rgba(0, 0, 0, 0.45);
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 40rpx;
  box-sizing: border-box;
}

.editor-card {
  width: 100%;
  max-width: 640rpx;
  background: var(--sr-card-glass);
  border-radius: 16rpx;
  padding: 28rpx;
  box-sizing: border-box;
  display: flex;
  flex-direction: column;
  gap: 16rpx;
}

.editor-title {
  font-size: 30rpx;
  font-weight: 600;
  color: var(--sr-text);
}

.editor-input,
.editor-textarea {
  width: 100%;
  box-sizing: border-box;
  border: 1rpx solid var(--sr-border);
  border-radius: 10rpx;
  padding: 14rpx 16rpx;
  font-size: 26rpx;
  color: var(--sr-text);
  background: var(--sr-bg);
}

.editor-textarea {
  min-height: 120rpx;

  &.small {
    min-height: 88rpx;
  }
}

.editor-actions {
  display: flex;
  justify-content: flex-end;
  gap: 20rpx;
}

.editor-btn {
  font-size: 26rpx;
  padding: 12rpx 40rpx;
  border-radius: 10rpx;
  background: var(--sr-bg);
  color: var(--sr-text);
  border: 1rpx solid var(--sr-border);

  &.primary {
    background: var(--sr-primary);
    color: var(--sr-on-primary);
    border-color: var(--sr-primary);
  }
}
/* ========== 导图布局 ========== */
.map-shell {
  padding: 0 24rpx 40rpx;
  display: flex;
  flex-direction: column;
  align-items: center;
}

.map-canvas {
  position: relative;
  width: 100%;
  height: 640rpx;
  margin-top: 8rpx;
}

.map-center {
  position: absolute;
  left: 50%;
  top: 50%;
  transform: translate(-50%, -50%);
  min-width: 150rpx;
  max-width: 220rpx;
  padding: 16rpx 20rpx;
  border-radius: 16rpx;
  background: var(--sr-primary);
  color: var(--sr-on-primary);
  display: flex;
  flex-direction: column;
  align-items: center;
  z-index: 3;
  box-sizing: border-box;
}

.map-center-word {
  font-size: 26rpx;
  font-weight: 600;
}

.map-center-type {
  font-size: 20rpx;
  opacity: 0.85;
}

/* 连线：从中心出发的细条，transform-origin 在左端 */
.map-line {
  position: absolute;
  left: 50%;
  top: 50%;
  height: 2rpx;
  background: var(--sr-border);
  transform-origin: left center;
  z-index: 1;
}

.map-node {
  position: absolute;
  transform: translate(-50%, -50%);
  width: 30%;
  min-height: 96rpx;
  box-sizing: border-box;
  padding: 10rpx 12rpx;
  border-radius: 14rpx;
  background: var(--sr-card-glass);
  border: 1rpx solid var(--sr-border);
  display: flex;
  flex-direction: column;
  align-items: center;
  text-align: center;
  z-index: 2;

  &.marked {
    border-color: var(--sr-primary);
    box-shadow: 0 0 0 1rpx var(--sr-primary) inset;
  }

  &.wrong {
    border-color: #c0564f;
  }
}

.map-node-word {
  font-size: 22rpx;
  font-weight: 600;
  color: var(--sr-text);
  word-break: break-all;
}

.map-node-explains {
  font-size: 20rpx;
  color: var(--sr-text-2);
  line-height: 1.3;
  max-height: 52rpx;
  overflow: hidden;
}

.map-node-actions {
  display: flex;
  gap: 4rpx;
  margin-top: 4rpx;
}

.map-action {
  /* 视觉上仍是小图标，用内边距把点击区撑到 88rpx（≈44px）；负外边距保证不撑高节点 */
  padding: 32rpx 24rpx;
  margin: -24rpx 0;
  font-size: 26rpx;
  line-height: 1;

  &.ok {
    color: var(--sr-primary);
  }

  &.no {
    color: #c0564f;
  }

  &:active {
    opacity: 0.7;
  }
}

.map-hint {
  font-size: 20rpx;
  color: var(--sr-text-2);
  margin-top: 8rpx;
}
</style>
