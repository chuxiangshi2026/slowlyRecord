<template>
  <view class="words-container sr-page" :class="themeClass">
    <AppBackground />
    <view class="search-bar">
      <input class="search-input" v-model="searchInput" placeholder="搜索单词或释义" confirm-type="search" />
      <button class="filter-toggle" :class="{ active: showFilterPanel }" hover-class="press" @click="showFilterPanel = !showFilterPanel">筛选</button>
      <button class="add-btn" aria-label="添加单词" hover-class="press" @click="showAddDialog">+</button>
    </view>

    <view v-if="showFilterPanel" class="filter-panel sr-surface">
      <view class="filter-row">
        <text class="filter-label">当前词库</text>
        <view class="bank-entry" @click="goToWordBank">{{ currentBankName || '选择词库' }} ›</view>
      </view>
      <view class="filter-row">
        <text class="filter-label">长度</text>
        <input class="filter-input" type="number" v-model.number="filterState.minLength" placeholder="最短" />
        <text class="filter-sep">~</text>
        <input class="filter-input" type="number" v-model.number="filterState.maxLength" placeholder="不限" />
      </view>
      <view class="filter-row">
        <text class="filter-label">词根词缀</text>
        <picker :range="affixTypeOptions" range-key="label" :value="affixTypeIndex" @change="selectAffixType">
          <view class="affix-picker">{{ affixTypeLabel }}</view>
        </picker>
        <input class="filter-input wide" v-model="filterState.affixText" placeholder="如 spect, pre, tion" />
      </view>
      <view class="filter-row">
        <text class="filter-label">音标</text>
        <input class="filter-input wide" v-model="filterState.phonetic" placeholder="如 æ, ɪŋ" />
      </view>
      <view class="filter-row sort-row">
        <text class="filter-label">排序</text>
        <view class="sort-chips">
          <view v-for="opt in sortOptions" :key="opt.key" class="sort-chip" :class="{ on: filterState.sortBy === opt.key }" @click="toggleSort(opt.key)">
            <text>{{ opt.label }}</text>
            <text v-if="filterState.sortBy === opt.key" class="sort-arrow">{{ filterState.sortAsc ? '↑' : '↓' }}</text>
          </view>
        </view>
      </view>
      <view class="filter-row">
        <text class="filter-label">错题</text>
        <view class="wrong-words-entry" @click="goToWrongWords">
          <text class="wrong-entry-text">错题本（{{ wrongWordsCount }}）</text>
          <text class="wrong-entry-arrow">›</text>
        </view>
      </view>
      <view v-if="WORD_BOOK_ENABLED && wordBookModuleEnabled" class="filter-row word-book-row">
        <text class="filter-label">词集</text>
        <view class="word-book-actions">
          <button class="word-book-btn plain" @click="goWordBooks">打开词集</button>
          <button class="word-book-btn" :disabled="filteredWords.length === 0" @click="goCreateWordBook">筛选建学习页</button>
        </view>
      </view>
      <view class="filter-footer">
        <button v-if="hasAnyFilter" class="reset-btn" @click="resetFilter">清除筛选</button>
        <button class="filter-batch-btn" @click="toggleBatchMode">批量管理</button>
      </view>
    </view>

    <view class="mode-bar">
      <view class="mode-item" :class="{ active: listMode === 0 }" @click="listMode = 0">
        <text class="mode-label">待复习</text><text class="mode-count">{{ modeCounts.pending }}</text>
      </view>
      <view class="mode-item" :class="{ active: listMode === 1 }" @click="listMode = 1">
        <text class="mode-label">已复习</text><text class="mode-count">{{ modeCounts.reviewed }}</text>
      </view>
      <view class="mode-item" :class="{ active: listMode === 2 }" @click="listMode = 2">
        <text class="mode-label">已记完</text><text class="mode-count">{{ modeCounts.remembered }}</text>
      </view>
      <view class="mode-item" :class="{ active: listMode === 3 }" @click="listMode = 3">
        <text class="mode-label">全部</text><text class="mode-count">{{ modeCounts.total }}</text>
      </view>
    </view>

    <view v-if="hasAnyFilter || listMode !== 0" class="match-info">
      <text class="match-text">匹配 {{ filteredWords.length }} 个</text>
    </view>

    <view class="word-list sr-surface">
      <view
        v-for="word in displayedWords"
        :key="word.id"
        class="word-item"
        hover-class="word-item-hover"
        :hover-stay-time="120"
        @click="batchMode ? toggleSelectWord(word.id) : showWordDetail(word)"
        @longpress.stop="enterBatchFor(word.id)"
      >
        <view v-if="batchMode" class="batch-check" :class="{ checked: selectedIds.has(word.id) }">
          <text v-if="selectedIds.has(word.id)" class="batch-check-mark">✓</text>
        </view>
        <view class="word-info">
          <view class="word-line">
            <text class="word-text">{{ word.word }}</text>
            <text v-if="word.freq" class="word-freq">#{{ word.freq }}</text>
          </view>
          <text class="word-meaning">{{ word.meaning || '暂无释义' }}</text>
        </view>
        <view class="word-meta">
          <text class="word-status">{{ word.needsReview ? '待复习' : word.remembered ? '已记完' : '已复习' }} · Lv{{ word.level || 1 }}</text>
        </view>
      </view>
    </view>

    <view v-if="displayedWords.length < filteredWords.length" class="load-more-tip">
      <text>上拉加载更多 · 还有 {{ filteredWords.length - displayedWords.length }} 个</text>
    </view>

    <view v-if="filteredWords.length === 0" class="empty-state sr-surface">
      <text class="empty-text">{{ searchInput || hasAnyFilter ? '没有匹配的单词' : '当前还没有待复习单词' }}</text>
      <text class="empty-hint">可以调整筛选条件、切换词库或添加新单词</text>
      <view class="empty-actions">
        <button class="btn-goto-bank" @click="goToWordBank">管理词库</button>
        <button class="btn-add-empty" @click="showAddDialog">添加单词</button>
      </view>
    </view>

    <view v-if="batchMode" class="batch-bar">
      <view class="batch-info"><text class="batch-count">已选 {{ selectedIds.size }}</text></view>
      <view class="batch-actions">
        <text class="batch-action" @click="toggleSelectAllWords">{{ allDisplayedSelected ? '取消全选' : '全选' }}</text>
        <text class="batch-action" @click="selectedIds = new Set()">清空</text>
        <text class="batch-action primary" :class="{ disabled: !selectedIds.size }" @click="batchMoveWords">移动</text>
        <text class="batch-action danger" :class="{ disabled: !selectedIds.size }" @click="batchDeleteWords">删除</text>
        <text class="batch-action" @click="toggleBatchMode">退出</text>
      </view>
    </view>

    <view v-if="showDetail" class="popup-overlay" @click="closeDetail" @touchmove.stop.prevent="() => {}">
      <scroll-view scroll-y class="detail-content sr-surface" @click.stop @touchmove.stop>
        <view class="detail-word">{{ detailWord.word }}</view>
        <view v-if="detailWord.phonetic" class="detail-phonetic" @click="goPhonetic">
          <template v-if="detailPhonemes.length">[<text v-for="(ph, i) in detailPhonemes" :key="i" class="ph" :class="phonemeMasteryClass(ph.ipa)">{{ ph.ipa }}</text>]</template>
          <template v-else>[{{ detailWord.phonetic }}]</template>
        </view>
        <view class="detail-meaning">{{ detailWord.meaning }}</view>
        <view v-if="detailWord.example" class="detail-example">
          <text class="detail-example-label">例句</text>
          <text class="detail-example-text">{{ detailWord.example }}</text>
        </view>
        <view class="detail-meta">
          <text class="detail-meta-item">Lv{{ detailWord.level || 1 }}</text>
          <text class="detail-meta-item">复习 {{ detailWord.reviewCount || 0 }} 次</text>
        </view>
        <view class="detail-actions">
          <button class="btn-cancel" @click="goLetterMemory">字母助记</button>
          <button class="btn-cancel" @click="goWordAssistant">学习助手</button>
          <button class="btn-cancel" @click="closeDetail">关闭</button>
          <button class="btn-delete" @click="deleteCurrentWord">删除</button>
        </view>
      </scroll-view>
    </view>
  </view>
</template>


<script setup lang="ts">
import { goReview } from '@/utils/navigation'
import { DANGER_CONFIRM_COLOR } from '@/utils/ui-colors'
import { ref, computed, reactive, onMounted, watch } from 'vue'
import { onLoad, onReachBottom, onHide, onShow } from '@dcloudio/uni-app'
import { useMobileWords } from '@/stores/useMobileWords'
import { useWordBook } from '@/stores/useWordBook'
import { analyzeWord } from '@/utils/word-analysis'
import { breakdownPhonetic } from '@/utils/phoneme-breakdown'
import type { Phoneme } from '@/utils/phoneme-data'
import { usePhoneticMemory } from '@/stores/usePhoneticMemory'
import { buildWordBookSource, getDefaultPageName, resolveWordBookKey } from '@/utils/word-book'
import { WORD_BOOK_ENABLED } from '@/utils/feature-flags'
import { isModuleEnabled } from '../../utils/module-visibility'

const wordsStore = useMobileWords()
const phoneticStore = usePhoneticMemory()
const wordBookStore = useWordBook()
const wordBookModuleEnabled = ref(isModuleEnabled('wordbook'))

// ========== 筛选状态持久化 ==========
const FILTER_STORAGE_KEY = 'slowly-record-words-filter'

interface SavedFilterState {
  listMode: number
  minLength: number
  maxLength: number
  pattern: string
  affixType?: string
  affixText?: string
  phonetic: string
  sortBy: string
  sortAsc: boolean
  showFilterPanel: boolean
}

function loadFilterState(): SavedFilterState | null {
  try {
    const data = uni.getStorageSync(FILTER_STORAGE_KEY)
    if (data && typeof data === 'object') return data as SavedFilterState
  } catch {}
  return null
}

function saveFilterState() {
  try {
    uni.setStorageSync(FILTER_STORAGE_KEY, {
      listMode: listMode.value,
      minLength: filterState.minLength,
      maxLength: filterState.maxLength,
      pattern: filterState.pattern,
      affixType: filterState.affixType,
      affixText: filterState.affixText,
      phonetic: filterState.phonetic,
      sortBy: filterState.sortBy,
      sortAsc: filterState.sortAsc,
      showFilterPanel: false,
    })
  } catch {}
}

// ========== 单词详情弹窗 ==========
const showDetail = ref(false)
const detailWord = ref<any>({})

// ========== 批量选择 / 移动 / 删除 ==========
const batchMode = ref(false)
const selectedIds = ref<Set<string>>(new Set())

const allDisplayedSelected = computed(() =>
  displayedWords.value.length > 0 && displayedWords.value.every(w => selectedIds.value.has(w.id))
)

function toggleBatchMode() {
  batchMode.value = !batchMode.value
  if (!batchMode.value) selectedIds.value = new Set()
}

function enterBatchFor(id: string) {
  if (!batchMode.value) batchMode.value = true
  toggleSelectWord(id)
}

function goWordAssistant() {
  if (!detailWord.value?.id) return
  uni.navigateTo({
    url: `/subPackages/pages-tools/ai-assistant/ai-assistant?wordId=${encodeURIComponent(detailWord.value.id)}&keyword=${encodeURIComponent(detailWord.value.word || '')}`,
  })
}

function toggleSelectWord(id: string) {
  const next = new Set(selectedIds.value)
  if (next.has(id)) next.delete(id)
  else next.add(id)
  selectedIds.value = next
}

function toggleSelectAllWords() {
  selectedIds.value = allDisplayedSelected.value
    ? new Set()
    : new Set(displayedWords.value.map(w => w.id))
}

/** 批量移动：先选目标词库（排除当前库），逐词改挂 bankId，与单条移动同一口径 */
function batchMoveWords() {
  const ids = [...selectedIds.value]
  if (!ids.length) return
  const banks = wordsStore.bankList.filter(b => b.id !== wordsStore.currentBankId)
  if (!banks.length) {
    uni.showToast({ title: '没有其他词库可移动', icon: 'none' })
    return
  }
  uni.showActionSheet({
    itemList: banks.map(b => `移动到「${b.name}」`),
    success: async (res) => {
      const target = banks[res.tapIndex]
      if (!target) return
      let moved = 0
      try {
        for (const id of ids) {
          await wordsStore.moveWordToBank(id, target.id)
          moved++
        }
      } catch {
        // 中途失败：已成功的不回滚，提示用户重试剩余部分
        uni.showToast({ title: `移动中断：已移动 ${moved} 个，请重试剩余单词`, icon: 'none' })
        return
      }
      uni.showToast({ title: `已移动 ${ids.length} 个单词`, icon: 'none' })
      selectedIds.value = new Set()
      batchMode.value = false
    },
  })
}

/** 批量删除：二次确认后逐条走 deleteWord（含墓碑，防跨端复活） */
function batchDeleteWords() {
  const ids = [...selectedIds.value]
  if (!ids.length) return
  uni.showModal({
    title: '批量删除',
    content: `确定删除所选的 ${ids.length} 个单词？此操作不可恢复。`,
    confirmColor: DANGER_CONFIRM_COLOR,
    success: async (res) => {
      if (!res.confirm) return
      let deleted = 0
      try {
        for (const id of ids) {
          await wordsStore.deleteWord(id)
          deleted++
        }
      } catch {
        // 中途失败：已成功删除的不回滚（删除有墓碑防复活），提示用户重试剩余部分
        uni.showToast({ title: `删除中断：已删除 ${deleted} 个，请重试剩余单词`, icon: 'none' })
        return
      }
      uni.showToast({ title: `已删除 ${ids.length} 个单词`, icon: 'none' })
      selectedIds.value = new Set()
      batchMode.value = false
    },
  })
}


// ========== 列表模式（与桌面端一致）==========
// 0=待复习 1=已复习 2=已记完 3=全部
const savedFilter = loadFilterState()
const listMode = ref(savedFilter?.listMode ?? 0)

const currentBankName = computed(() => {
  const bank = wordsStore.getBankById(wordsStore.currentBankId)
  return bank?.name || ''
})

// ========== 筛选状态（与桌面端 WordFilter 对齐）==========
const filterState = reactive({
  minLength: savedFilter?.minLength ?? 0,
  maxLength: savedFilter?.maxLength ?? 0,
  pattern: savedFilter?.pattern ?? '',
  affixType: savedFilter?.affixType ?? '',
  affixText: savedFilter?.affixText ?? '',
  phonetic: savedFilter?.phonetic ?? '',
  sortBy: savedFilter?.sortBy ?? '',
  sortAsc: savedFilter?.sortAsc ?? true
})

const affixTypeOptions = [
  {value: '', label: '全部'},
  {value: 'root', label: '词根'},
  {value: 'prefix', label: '前缀'},
  {value: 'suffix', label: '后缀'},
]
const affixTypeIndex = computed(() => Math.max(0, affixTypeOptions.findIndex(option => option.value === filterState.affixType)))
const affixTypeLabel = computed(() => affixTypeOptions[affixTypeIndex.value].label)

function selectAffixType(event: any) {
  const option = affixTypeOptions[Number(event.detail.value)]
  if (option) filterState.affixType = option.value
}

const showFilterPanel = ref(false)

// 搜索输入防抖：输入框直连 searchInput，300ms 后才写入 filterState.pattern，
// 避免每次击键都触发全量过滤/排序 + deep watch 写 storage
const searchInput = ref(filterState.pattern)
let searchTimer: ReturnType<typeof setTimeout> | null = null
watch(searchInput, (v) => {
  if (searchTimer) clearTimeout(searchTimer)
  searchTimer = setTimeout(() => { filterState.pattern = v }, 300)
})

// 各模式计数一次遍历算完（模板内联 4 处 filter 每次渲染要扫 4 遍全库）
const modeCounts = computed(() => {
  let pending = 0, reviewed = 0, remembered = 0
  const now = Date.now()
  for (const w of wordsStore.words) {
    if (!w.remembered && (w.needsReview === true || w.nextReviewTime === undefined || w.nextReviewTime <= now)) pending++
    if (!w.needsReview && !w.remembered) reviewed++
    if (w.remembered) remembered++
  }
  return { pending, reviewed, remembered, total: wordsStore.words.length }
})

// ========== 排序选项 ==========
const sortOptions = [
  { key: 'alpha', label: 'A-Z' },
  { key: 'length', label: '长度' },
  { key: 'time', label: '时间' },
  { key: 'freq', label: '词频' },
  { key: 'level', label: '等级' }
]

function toggleSort(key: string) {
  if (filterState.sortBy === key) {
    filterState.sortAsc = !filterState.sortAsc
  } else {
    filterState.sortBy = key
    filterState.sortAsc = key === 'alpha' || key === 'level' || key === 'freq'
  }
}

// ========== 通配符转正则：仅含 * 的输入才返回 RegExp，普通文本返回 null 走下方 includes 分支（搜索单词+释义）==========
function patternToRegex(pattern: string): RegExp | null {
  const trimmed = pattern.trim()
  if (!trimmed || !trimmed.includes('*')) return null
  try {
    const escaped = trimmed.replace(/[.+^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*')
    return new RegExp(`^${escaped}$`, 'i')
  } catch {
    return null
  }
}

const hasAnyFilter = computed(() =>
  filterState.minLength > 0 || filterState.maxLength > 0 ||
  !!filterState.pattern || !!filterState.affixType || !!filterState.affixText ||
  !!filterState.phonetic || !!filterState.sortBy
)

// 筛选/排序/模式变化时自动持久化
watch([listMode, filterState, showFilterPanel], saveFilterState, { deep: true })

// ========== 长列表分页渲染：首屏 50 条，触底追加，避免大词库全量渲染卡顿 ==========
const PAGE_SIZE = 50
const showCount = ref(PAGE_SIZE)
const displayedWords = computed(() => filteredWords.value.slice(0, showCount.value))
// 筛选/模式变化时回到第一页
watch([listMode, filterState], () => { showCount.value = PAGE_SIZE }, { deep: true })
onReachBottom(() => {
  if (showCount.value < filteredWords.value.length) showCount.value += PAGE_SIZE
})

function resetFilter() {
  // 清掉未决的防抖定时器，避免旧输入在重置后被重新写入
  if (searchTimer) { clearTimeout(searchTimer); searchTimer = null }
  searchInput.value = ''
  filterState.minLength = 0
  filterState.maxLength = 0
  filterState.pattern = ''
  filterState.affixType = ''
  filterState.affixText = ''
  filterState.phonetic = ''
  filterState.sortBy = ''
  filterState.sortAsc = true
  showFilterPanel.value = false
}

function matchesAffix(wordText: string, affixType: string, affixText: string): boolean {
  const hasType = !!affixType
  const hasText = !!affixText.trim()
  if (!hasType && !hasText) return true
  const lower = affixText.toLowerCase().trim()
  const components = analyzeWord(wordText)
  if (hasType && !hasText) return components.some(component => component.type === affixType)
  if (!hasType) return components.some(component => component.text.toLowerCase().includes(lower))
  return components.some(component => component.type === affixType && component.text.toLowerCase().includes(lower))
}

// ========== 核心：筛选+排序 computed ==========
const filteredWords = computed(() => {
  // 第1步：根据 listMode 过滤
  let list = [...wordsStore.words]
  if (listMode.value === 0) {
    // 待复习：与 store.reviewWords 同口径，仅到期/显式标记且未记完
    const now = Date.now()
    list = list.filter(w => !w.remembered && (w.needsReview === true || w.nextReviewTime === undefined || w.nextReviewTime <= now))
  } else if (listMode.value === 1) {
    // 已复习（不需要复习但还没记完的）
    list = list.filter(w => !w.needsReview && !w.remembered)
  } else if (listMode.value === 2) {
    // 已记完
    list = list.filter(w => w.remembered)
  }
  // listMode === 3 全部，不过滤

  const f = filterState

  // 第2步：通配符/包含搜索（搜索单词+释义）
  if (f.pattern.trim()) {
    const regex = patternToRegex(f.pattern)
    if (regex) {
      // 通配符模式：仅匹配单词本身
      list = list.filter(w => regex.test(w.word.replace(/\s+/g, '')))
    } else {
      // 普通搜索：同时搜索单词和释义（meaning 兜底空串，兼容缺释义旧数据）
      const keyword = f.pattern.toLowerCase().trim()
      list = list.filter(w =>
        w.word.toLowerCase().includes(keyword) ||
        (w.meaning || '').toLowerCase().includes(keyword)
      )
    }
  }

  // 第3步：长度筛选
  if (f.minLength > 0 || f.maxLength > 0) {
    list = list.filter(w => {
      const len = w.word.replace(/\s+/g, '').length
      if (f.minLength > 0 && len < f.minLength) return false
      if (f.maxLength > 0 && len > f.maxLength) return false
      return true
    })
  }

  // 第4步：词根词缀（跳过词组）
  if (f.affixType || f.affixText.trim()) {
    list = list.filter(w => /\s/.test(w.word.trim()) ? false : matchesAffix(w.word, f.affixType, f.affixText))
  }

  // 第5步：音标筛选
  if (f.phonetic.trim()) {
    const ph = f.phonetic.trim().toLowerCase()
    list = list.filter(w => w.phonetic && w.phonetic.toLowerCase().includes(ph))
  }

  // 第6步：排序
  if (f.sortBy) {
    const dir = f.sortAsc ? 1 : -1
    list = [...list].sort((a, b) => {
      switch (f.sortBy) {
        case 'alpha': return dir * a.word.localeCompare(b.word, 'en')
        case 'length': return dir * (a.word.length - b.word.length)
        case 'time': return dir * (a.addTime - b.addTime)
        case 'level': return dir * ((a.level || 1) - (b.level || 1))
        case 'freq': {
          // 词频排名越小越常见；无数据的词无论升降序都排最后
          const fa = typeof a.freq === 'number' ? a.freq : null
          const fb = typeof b.freq === 'number' ? b.freq : null
          if (fa === null && fb === null) return 0
          if (fa === null) return 1
          if (fb === null) return -1
          return dir * (fa - fb)
        }
        default: return 0
      }
    })
  }

  return list
})

onMounted(() => {
  // 数据由首页 loadWords 加载，通过 Pinia 响应式共享
})

// 从词集页「添加学习页」跳回来：一次性打开筛选面板（switchTab 不能带参，用标记位）
onLoad((query) => {
  if (query?.openFilter) showFilterPanel.value = true
  if (query?.keyword) {
    const keyword = decodeURIComponent(String(query.keyword))
    searchInput.value = keyword
    filterState.pattern = keyword
    listMode.value = 3
  }
})

onShow(() => {
  wordBookModuleEnabled.value = isModuleEnabled('wordbook')
  try {
    if (uni.getStorageSync('sr_wb_open_word_filter') === '1') {
      uni.removeStorageSync('sr_wb_open_word_filter')
      showFilterPanel.value = true
    }
  } catch { /* storage 不可用时忽略 */ }
})

// 页面隐藏时立即落盘脏词库：App 级 onHide 在微信强杀时不保证执行，页面级兜底
onHide(() => {
  wordsStore.flushDirtyBanks()
})

const goCreateWordBook = () => {
  wordBookModuleEnabled.value = isModuleEnabled('wordbook')
  if (!wordBookModuleEnabled.value) return
  if (filteredWords.value.length === 0) {
    uni.showToast({title: '当前筛选没有单词', icon: 'none'})
    return
  }
  const key = resolveWordBookKey(filterState as any)
  wordBookStore.setDraft(
    filteredWords.value.map(word => ({
      sourceId: word.id,
      text: word.word,
      explains: word.meaning,
      phonetic: word.phonetic,
      freq: word.freq,
    })),
    getDefaultPageName(key, 1, 1),
    key,
    buildWordBookSource(wordsStore.currentBankId, currentBankName.value, filterState as any, wordsStore.currentLanguage),
  )
  uni.navigateTo({url: '/subPackages/pages-memory/word-book/edit'})
}

const goWordBooks = () => {
  wordBookModuleEnabled.value = isModuleEnabled('wordbook')
  if (!wordBookModuleEnabled.value) return
  uni.navigateTo({url: '/subPackages/pages-memory/word-book/list'})
}

const goToReview = () => {
  // 将当前筛选后的单词列表设为自定义复习列表
  wordsStore.setCustomReviewWords(filteredWords.value.length > 0 ? [...filteredWords.value] : null)
  void goReview()
}

const goToWordBank = () => {
  uni.navigateTo({ url: '/subPackages/pages-data/wordbank/wordbank' })
}

// 错题本：复习过但等级仍 ≤2 的单词（与错题本页面口径一致）
const wrongWordsCount = computed(() =>
  wordsStore.words.filter(w => (w.level || 1) <= 2 && (w.reviewCount || 0) > 0).length
)

const goToWrongWords = () => {
  uni.navigateTo({ url: '/subPackages/pages-data/wrong-words/wrong-words' })
}

const showAddDialog = () => {
  uni.navigateTo({ url: '/subPackages/pages-tools/add-word/add-word' }).catch((err) => {
    console.error('跳转添加单词页面失败:', err)
    uni.showToast({ title: '页面跳转失败，请重新编译小程序', icon: 'none' })
  })
}

// 添加单词已统一走分包 add-word 页面（带翻译功能）

const showWordDetail = (word: any) => {
  detailWord.value = { ...word }
  showDetail.value = true
  phoneticStore.ensureLoaded()
}

/** 详情音标切成音素（切分不完整时返回空数组，模板退回纯文本展示） */
const detailPhonemes = computed<Phoneme[]>(() => {
  const p: string = detailWord.value?.phonetic || ''
  if (!p) return []
  const { phonemes, complete } = breakdownPhonetic(p)
  return complete ? phonemes : []
})

function phonemeMasteryClass(ipa: string): string {
  const prog = phoneticStore.getPhonemeProgress(ipa)
  if (!prog) return ''
  if (prog.level >= phoneticStore.MASTERED_LEVEL) return 'mastered'
  return 'learning'
}

function goLetterMemory() {
  const wordId = String(detailWord.value?.id || '')
  if (!wordId) return
  uni.navigateTo({
    url: `/subPackages/pages-memory/letter-memory/letter-memory?wordId=${encodeURIComponent(wordId)}`,
  })
}

function goPhonetic() {
  uni.navigateTo({ url: '/subPackages/pages-memory/phonetic-memory/phonetic-memory' })
}

const closeDetail = () => {
  showDetail.value = false
}

const deleteCurrentWord = () => {
  uni.showModal({
    title: '确认删除',
    content: `确定删除单词「${detailWord.value.word}」吗？`,
    success: (res) => {
      if (res.confirm) {
        wordsStore.deleteWord(detailWord.value.id)
        closeDetail()
        uni.showToast({ title: '已删除', icon: 'success' })
      }
    }
  })
}

const formatDate = (timestamp: number): string => {
  if (!timestamp) return ''
  const date = new Date(timestamp)
  return `${date.getMonth() + 1}/${date.getDate()}`
}
</script>

<style scoped>
.words-container {
  min-height: 100vh;
}

.bank-selector {
  display: flex;
  align-items: center;
  padding: 16rpx 24rpx;
  /* 毛玻璃：透出背景图 */
  background: var(--sr-card-glass);
  backdrop-filter: blur(16rpx);
  -webkit-backdrop-filter: blur(16rpx);
  border-bottom: 1rpx solid var(--sr-border);
}

.bank-label {
  font-size: 26rpx;
  color: var(--sr-text-3);
}

.bank-name-text {
  font-size: 28rpx;
  color: var(--sr-primary);
  font-weight: bold;
  margin: 0 8rpx;
}

.bank-arrow {
  font-size: 28rpx;
  color: #ccc;
}

.search-bar {
  display: flex;
  padding: 20rpx;
  background: var(--sr-card-glass);
  backdrop-filter: blur(16rpx);
  -webkit-backdrop-filter: blur(16rpx);
  gap: 16rpx;
  align-items: center;
}

.search-input {
  flex: 1;
  height: 72rpx;
  background: var(--sr-card-2);
  color: var(--sr-text);
  border-radius: 36rpx;
  padding: 0 30rpx;
  font-size: 28rpx;
}

.search-actions {
  display: flex;
  gap: 12rpx;
  align-items: center;
}

.filter-toggle {
  width: 72rpx;
  height: 72rpx;
  display: flex;
  align-items: center;
  justify-content: center;
  background: var(--sr-primary-bg);
  border-radius: 50%;
  transition: all 0.2s;
}

.filter-toggle.active {
  background: var(--sr-primary);
}

.filter-toggle.active .filter-icon {
  color: var(--sr-on-primary);
}

.filter-icon {
  font-size: 32rpx;
  color: var(--sr-primary);
}

.add-btn {
  width: 72rpx;
  height: 72rpx;
  background: var(--sr-primary);
  color: var(--sr-on-primary);
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 40rpx;
  line-height: 72rpx;
}

.add-btn-text {
  color: var(--sr-on-primary);
  font-size: 40rpx;
  line-height: 72rpx;
}

/* 筛选面板 */
.filter-panel {
  background: var(--sr-card-glass);
  backdrop-filter: blur(16rpx);
  -webkit-backdrop-filter: blur(16rpx);
  padding: 20rpx 24rpx;
  border-bottom: 1rpx solid var(--sr-border);
}

.filter-row {
  display: flex;
  align-items: center;
  margin-bottom: 16rpx;
  gap: 12rpx;
}

.filter-row:last-child {
  margin-bottom: 0;
}

.filter-label {
  font-size: 26rpx;
  color: var(--sr-text-2);
  width: 110rpx;
  flex-shrink: 0;
}

.filter-input {
  width: 140rpx;
  height: 60rpx;
  background: var(--sr-card-2);
  color: var(--sr-text);
  border-radius: 8rpx;
  padding: 0 16rpx;
  font-size: 26rpx;
}

.filter-input.wide {
  flex: 1;
  width: auto;
}

.affix-picker {
  width: 120rpx;
  padding: 14rpx 12rpx;
  color: var(--sr-primary);
  background: var(--sr-primary-bg);
  border-radius: 8rpx;
  font-size: 24rpx;
  text-align: center;
}

.word-book-actions {
  flex: 1;
  display: flex;
  gap: 12rpx;
}

.word-book-btn {
  flex: 1;
  height: 60rpx;
  margin: 0;
  padding: 0 12rpx;
  color: var(--sr-on-primary);
  background: var(--sr-primary);
  border-radius: 30rpx;
  font-size: 24rpx;
  line-height: 60rpx;
}

.word-book-btn.plain {
  color: var(--sr-primary);
  background: var(--sr-card-2);
  border: 1rpx solid var(--sr-primary);
  line-height: 58rpx;
}

.word-book-btn::after {
  border: none;
}

.word-book-btn[disabled] {
  opacity: 0.45;
}

.filter-sep {
  font-size: 26rpx;
  color: var(--sr-text-3);
}

.sort-chips {
  display: flex;
  gap: 12rpx;
  flex: 1;
  flex-wrap: wrap;
}

.sort-chip {
  display: flex;
  align-items: center;
  padding: 8rpx 20rpx;
  border-radius: 24rpx;
  background: var(--sr-primary-bg);
  font-size: 24rpx;
  color: var(--sr-primary);
}

.sort-chip.on {
  background: var(--sr-primary);
  color: var(--sr-on-primary);
}

.sort-arrow {
  margin-left: 4rpx;
  font-size: 22rpx;
}

/* 错题本入口 */
.wrong-words-entry {
  flex: 1;
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 12rpx 24rpx;
  border-radius: 24rpx;
  background: var(--sr-danger-bg);
}

/* 浅红底暗色下刺眼，换深红半透明底（文字 danger 语义红保留） */
.theme-dark .wrong-words-entry {
  background: rgba(255, 82, 82, 0.15);
}

.wrong-entry-text {
  font-size: 24rpx;
  color: var(--sr-danger);
}

.wrong-entry-arrow {
  font-size: 26rpx;
  color: var(--sr-danger);
}

.reset-btn {
  padding: 8rpx 24rpx;
  border-radius: 24rpx;
  background: var(--sr-danger-bg);
}

/* 浅红底暗色下刺眼，换深红半透明底（文字 danger 语义红保留） */
.theme-dark .reset-btn {
  background: rgba(255, 82, 82, 0.15);
}

.reset-text {
  font-size: 24rpx;
  color: var(--sr-danger);
}

/* 列表模式切换 */
.mode-bar {
  display: flex;
  background: var(--sr-card-glass);
  backdrop-filter: blur(16rpx);
  -webkit-backdrop-filter: blur(16rpx);
  padding: 16rpx 0;
  border-bottom: 1rpx solid var(--sr-border);
}

.mode-item {
  flex: 1;
  text-align: center;
  border-right: 1rpx solid var(--sr-border);
}

.mode-item:last-child {
  border-right: none;
}

.mode-item.active {
  background: var(--sr-primary-bg);
}

.mode-num {
  font-size: 32rpx;
  font-weight: bold;
  color: var(--sr-primary);
  display: block;
}

.mode-item.active .mode-num {
  color: var(--sr-primary);
}

.mode-label {
  font-size: 22rpx;
  color: var(--sr-text-3);
  margin-top: 4rpx;
  display: block;
}

.mode-action {
  font-size: 26rpx;
  color: var(--sr-primary);
  font-weight: bold;
  line-height: 80rpx;
}

/* 匹配数 */
.match-info {
  padding: 12rpx 24rpx;
  background: var(--sr-card-2);
}

.match-text {
  font-size: 24rpx;
  color: var(--sr-text-3);
}

.btn-goto-bank {
  margin-top: 30rpx;
  background: var(--sr-primary);
  color: var(--sr-on-primary);
  border-radius: 40rpx;
  font-size: 28rpx;
  border: none;
  padding: 0 40rpx;
  height: 80rpx;
  line-height: 80rpx;
}

.word-list {
  padding: 20rpx;
}

.word-item {
  /* 列表行只用半透明显底色：长列表每行都 backdrop-filter 在低端机会掉帧 */
  background: var(--sr-card-glass);
  border-radius: 12rpx;
  padding: 24rpx;
  margin-bottom: 16rpx;
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.word-info {
  flex: 1;
}

.word-line {
  display: flex;
  align-items: baseline;
  gap: 8rpx;
}

.word-freq {
  font-size: 22rpx;
  color: var(--sr-text-3, #8a9a93);
}

.word-text {
  font-size: 32rpx;
  font-weight: bold;
  color: var(--sr-text);
  display: block;
}

.word-meaning {
  font-size: 26rpx;
  color: var(--sr-text-2);
  margin-top: 8rpx;
  display: block;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  max-width: 420rpx;
}

.word-meta {
  text-align: right;
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  gap: 8rpx;
}

.review-badge {
  background: var(--sr-danger);
  color: #fff;
  font-size: 20rpx;
  padding: 4rpx 12rpx;
  border-radius: 20rpx;
  display: inline-block;
}

.reviewed-badge {
  background: var(--sr-primary-bg);
  color: var(--sr-primary);
  font-size: 20rpx;
  padding: 4rpx 12rpx;
  border-radius: 20rpx;
  display: inline-block;
}

.remembered-badge {
  background: var(--sr-primary-bg);
  color: var(--sr-primary);
  font-size: 20rpx;
  padding: 4rpx 12rpx;
  border-radius: 20rpx;
  display: inline-block;
}

.word-level {
  font-size: 22rpx;
  color: var(--sr-text-3);
}

.empty-state {
  text-align: center;
  padding: 100rpx 40rpx;
}

.load-more-tip {
  text-align: center;
  padding: 24rpx;
  font-size: 24rpx;
  color: var(--sr-text-3);
}

.empty-text {
  font-size: 32rpx;
  color: var(--sr-text-3);
  display: block;
}

.empty-hint {
  font-size: 26rpx;
  color: var(--sr-text-3);
  margin-top: 20rpx;
  display: block;
}

.popup-overlay {
  position: fixed;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  background: var(--sr-mask);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 9999;
}

/* 单词详情弹窗 */
.detail-content {
  background: var(--sr-card-glass);
  border-radius: 16rpx;
  padding: 40rpx;
  width: 620rpx;
  max-height: 80vh;
  box-sizing: border-box;
}

.detail-word {
  font-size: 44rpx;
  font-weight: bold;
  color: var(--sr-text);
  text-align: center;
  margin-bottom: 8rpx;
}

.detail-phonetic {
  font-size: 28rpx;
  color: var(--sr-text-2);
  text-align: center;
  margin-bottom: 24rpx;
}

.detail-phonetic .ph {
  padding: 0 2rpx;
}

.detail-phonetic .ph.mastered {
  color: var(--sr-primary);
  font-weight: bold;
}

.detail-phonetic .ph.learning {
  color: var(--sr-warning);
}

.detail-meaning {
  font-size: 30rpx;
  color: var(--sr-text);
  line-height: 1.6;
  padding: 20rpx;
  background: var(--sr-card-2);
  border-radius: 12rpx;
  margin-bottom: 20rpx;
  word-break: break-all;
}

.detail-example {
  padding: 20rpx;
  background: var(--sr-primary-bg);
  border-radius: 12rpx;
  margin-bottom: 20rpx;
}

.detail-example-label {
  font-size: 24rpx;
  color: var(--sr-primary);
  font-weight: bold;
  display: block;
  margin-bottom: 8rpx;
}

.detail-example-text {
  font-size: 28rpx;
  color: var(--sr-text);
  line-height: 1.6;
  word-break: break-all;
  display: block;
}

.detail-meta {
  display: flex;
  justify-content: center;
  gap: 30rpx;
  margin-bottom: 24rpx;
}

.detail-meta-item {
  font-size: 24rpx;
  color: var(--sr-text-3);
}

.detail-actions {
  display: flex;
  gap: 20rpx;
}

.btn-delete {
  flex: 1;
  height: 80rpx;
  border-radius: 8rpx;
  font-size: 28rpx;
  border: none;
  background: #c0564f;
  color: #fff;
}

/* ========== 批量选择 / 移动 / 删除 ========== */
.batch-toggle-text {
  font-size: 24rpx;
  color: var(--sr-text-2, #5f6f68);
}

.batch-check {
  width: 40rpx;
  height: 40rpx;
  border-radius: 50%;
  border: 2rpx solid var(--sr-border, #dbe6df);
  background: var(--sr-card);
  margin-right: 20rpx;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  box-sizing: border-box;

  &.checked {
    background: var(--sr-primary, #52796f);
    border-color: var(--sr-primary, #52796f);
  }
}

.batch-check-mark {
  color: var(--sr-on-primary);
  font-size: 24rpx;
  line-height: 1;
}

.batch-bar {
  position: fixed;
  left: 0;
  right: 0;
  bottom: 0;
  z-index: 20;
  padding: 16rpx 24rpx;
  padding-bottom: calc(16rpx + env(safe-area-inset-bottom));
  background: var(--sr-card);
  border-top: 1px solid var(--sr-border, #dbe6df);
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16rpx;
}

.batch-info {
  font-size: 24rpx;
  color: var(--sr-text-2, #5f6f68);
  white-space: nowrap;
}

.batch-actions {
  display: flex;
  align-items: center;
  gap: 24rpx;
  flex-wrap: wrap;
  justify-content: flex-end;
}

.batch-action {
  font-size: 26rpx;
  color: var(--sr-text-2, #5f6f68);

  &.primary {
    color: var(--sr-primary, #52796f);
    font-weight: 600;
  }

  &.danger {
    color: #c0564f;
  }

  &.disabled {
    opacity: 0.4;
  }
}

.words-container { padding-top: 20rpx; padding-bottom: calc(140rpx + env(safe-area-inset-bottom)); }
.search-bar { display: flex; align-items: center; gap: 14rpx; margin-bottom: 20rpx; }
.search-input { flex: 1; min-width: 0; height: 84rpx; background: var(--sr-card); border: 1rpx solid var(--sr-border); border-radius: 18rpx; padding: 0 26rpx; font-size: 28rpx; color: var(--sr-text); }
.filter-toggle { min-width: 104rpx; height: 84rpx; padding: 0 22rpx; margin: 0; border-radius: 18rpx; background: var(--sr-card); color: var(--sr-text-2); border: 1rpx solid var(--sr-border); font-size: 26rpx; line-height: 82rpx; }
.filter-toggle::after, .add-btn::after, .filter-batch-btn::after, .word-book-btn::after { border: none; }
.filter-toggle.active { background: var(--sr-primary-bg); color: var(--sr-primary); border-color: var(--sr-primary); }
.add-btn { width: 84rpx; height: 84rpx; padding: 0; margin: 0; border-radius: 18rpx; background: var(--sr-primary); color: var(--sr-on-primary); font-size: 38rpx; font-weight: 400; line-height: 80rpx; }
.press { opacity: 0.72; }
.filter-panel { margin-bottom: 20rpx; padding: 6rpx 24rpx 20rpx; }
.filter-row { min-height: 84rpx; padding: 16rpx 0; border-bottom: 1rpx solid var(--sr-border); }
.filter-label { min-width: 112rpx; font-size: 25rpx; color: var(--sr-text-2); }
.bank-entry { color: var(--sr-primary); font-size: 26rpx; }
.filter-footer { display: flex; justify-content: flex-end; gap: 18rpx; padding-top: 20rpx; }
.reset-btn, .filter-batch-btn { margin: 0; height: 72rpx; line-height: 70rpx; padding: 0 24rpx; border-radius: 14rpx; font-size: 25rpx; background: var(--sr-card-2); color: var(--sr-text-2); }
.filter-batch-btn { background: var(--sr-primary-bg); color: var(--sr-primary); }
.mode-bar { display: flex; background: transparent; border-bottom: 1rpx solid var(--sr-border); margin: 4rpx 0 18rpx; }
.mode-item { flex: 1; min-height: 86rpx; display: flex; align-items: center; justify-content: center; gap: 8rpx; position: relative; background: transparent; border-radius: 0; }
.mode-item.active { color: var(--sr-primary); font-weight: 600; }
.mode-item.active::after { content: ''; position: absolute; left: 30%; right: 30%; bottom: -1rpx; height: 4rpx; border-radius: 4rpx; background: var(--sr-primary); }
.mode-label { font-size: 27rpx; color: inherit; }
.mode-count { font-size: 23rpx; color: var(--sr-text-3); font-weight: 400; }
.mode-item.active .mode-count { color: var(--sr-primary); }
.word-list { padding: 0 24rpx; }
.word-item { min-height: 112rpx; padding: 22rpx 0; background: transparent; border-bottom: 1rpx solid var(--sr-border); border-radius: 0; box-shadow: none; }
.word-item:last-child { border-bottom: 0; }
.word-item-hover { background: var(--sr-card-2); }
.word-text { font-size: 31rpx; font-weight: 600; color: var(--sr-text); }
.word-meaning { font-size: 25rpx; color: var(--sr-text-2); line-height: 1.45; margin-top: 8rpx; }
.word-meta { margin-left: 16rpx; }
.word-status { font-size: 23rpx; color: var(--sr-text-3); white-space: nowrap; }
.review-badge, .reviewed-badge, .remembered-badge { display: none; }
.empty-state { padding: 44rpx 28rpx; text-align: center; }
.empty-actions { display: flex; justify-content: center; gap: 20rpx; margin-top: 24rpx; }
.btn-goto-bank, .btn-add-empty { margin: 0; height: 80rpx; line-height: 78rpx; padding: 0 28rpx; border-radius: 16rpx; font-size: 26rpx; background: var(--sr-card-2); color: var(--sr-primary); }
.btn-add-empty { background: var(--sr-primary); color: var(--sr-on-primary); }
.detail-actions { flex-wrap: wrap; gap: 14rpx; }
.detail-actions button { margin: 0; font-size: 25rpx; }
.batch-bar { background: var(--sr-card); box-shadow: 0 -4rpx 20rpx rgba(42,73,59,.06); }
.batch-action { min-height: 64rpx; display: inline-flex; align-items: center; }
</style>
