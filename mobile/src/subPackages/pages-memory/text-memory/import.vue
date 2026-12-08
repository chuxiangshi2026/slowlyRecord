<template>
  <view class="import-page" :class="themeClass">
    <AppBackground variant="landscape" />
    <!-- Tab 切换 -->
    <view class="tabs">
      <view
        v-for="t in tabs"
        :key="t.value"
        class="tab"
        :class="{ active: activeTab === t.value }"
        @click="activeTab = t.value"
      >
        {{ t.label }}
      </view>
    </view>

    <!-- 粘贴批量 -->
    <view v-if="activeTab === 'paste'" class="tab-content">
      <view class="hint-box">
        <text class="hint-title">批量粘贴格式</text>
        <text class="hint-desc">每篇之间用三个连字符 (---) 分隔；每篇可在开头写「标题：」「作者：」「标签：」「来源：」等元信息，下面接正文。简单粘贴一段诗词也会作为单篇导入。</text>
        <text class="hint-example">{{ examplePaste }}</text>
      </view>

      <textarea
        class="paste-area"
        v-model="pasteContent"
        placeholder="粘贴文本内容..."
        auto-height
      />

      <button class="action-btn primary" @click="handlePasteImport">
        导入（{{ pasteCount }} 篇）
      </button>
    </view>

    <!-- 诗词库 -->
    <view v-if="activeTab === 'poetry'" class="tab-content">
      <view class="filter-row">
        <picker
          mode="selector"
          :range="dynastyLabels"
          :value="dynastyIndex"
          @change="onDynastyChange"
        >
          <view class="picker-display">
            朝代：{{ dynastyLabels[dynastyIndex] }}
          </view>
        </picker>
        <input
          class="filter-input"
          v-model="poetryKeyword"
          placeholder="搜索诗词/作者"
        />
      </view>

      <view class="loading" v-if="poetryLoading">
        <text>加载中...</text>
      </view>

      <view v-else class="lib-toolbar">
        <view class="select-info">
          已选 {{ selectedPoetryIds.size }} / {{ filteredPoetry.length }}
        </view>
        <text class="select-all" @click="togglePoetryAll">
          {{ allPoetrySelected ? '取消全选' : '全选当前' }}
        </text>
      </view>

      <scroll-view scroll-y class="lib-scroll" :show-scrollbar="false" :lower-threshold="120" @scrolltolower="poetryShowCount += LIB_PAGE_SIZE">
        <view
          v-for="poem in displayedPoetry"
          :key="poem.id"
          class="lib-item"
          :class="{ selected: selectedPoetryIds.has(poem.id) }"
          @click="togglePoetry(poem.id)"
        >
          <view class="lib-item-header">
            <text class="lib-item-title">{{ poem.title }}</text>
            <text class="lib-item-author">{{ poem.dynasty }} · {{ poem.author }}</text>
          </view>
          <text class="lib-item-content">{{ shortContent(poem.content) }}</text>
          <view class="lib-item-tags" v-if="poem.tags.length > 0">
            <text v-for="tag in poem.tags.slice(0, 3)" :key="tag" class="lib-mini-tag">
              {{ tag }}
            </text>
          </view>
        </view>
        <view v-if="displayedPoetry.length < filteredPoetry.length" class="lib-more-tip">
          上拉加载更多 · 还有 {{ filteredPoetry.length - displayedPoetry.length }} 篇
        </view>
      </scroll-view>

      <button
        class="action-btn primary"
        :disabled="selectedPoetryIds.size === 0"
        @click="handleImportPoetry"
      >
        导入选中（{{ selectedPoetryIds.size }} 首）
      </button>
    </view>

    <!-- 成语库 -->
    <view v-if="activeTab === 'idiom'" class="tab-content">
      <view class="filter-row">
        <picker
          mode="selector"
          :range="idiomCategoryLabels"
          :value="idiomCategoryIndex"
          @change="onIdiomCategoryChange"
        >
          <view class="picker-display">
            分类：{{ idiomCategoryLabels[idiomCategoryIndex] }}
          </view>
        </picker>
        <input
          class="filter-input"
          v-model="idiomKeyword"
          placeholder="搜索成语/释义"
        />
      </view>

      <view class="loading" v-if="idiomLoading">
        <text>加载中...</text>
      </view>

      <view v-else class="lib-toolbar">
        <view class="select-info">
          已选 {{ selectedIdiomIds.size }} / {{ filteredIdioms.length }}
        </view>
        <text class="select-all" @click="toggleIdiomAll">
          {{ allIdiomsSelected ? '取消全选' : '全选当前' }}
        </text>
      </view>

      <scroll-view scroll-y class="lib-scroll" :show-scrollbar="false" :lower-threshold="120" @scrolltolower="idiomShowCount += LIB_PAGE_SIZE">
        <view
          v-for="idiom in displayedIdioms"
          :key="idiom.id"
          class="lib-item"
          :class="{ selected: selectedIdiomIds.has(idiom.id) }"
          @click="toggleIdiom(idiom.id)"
        >
          <view class="lib-item-header">
            <text class="lib-item-title">{{ idiom.title }}</text>
            <text class="lib-item-author">{{ idiom.category }}</text>
          </view>
          <text class="lib-item-content">{{ idiom.meaning }}</text>
          <text v-if="idiom.source" class="lib-item-extra">出处：{{ idiom.source }}</text>
        </view>
        <view v-if="displayedIdioms.length < filteredIdioms.length" class="lib-more-tip">
          上拉加载更多 · 还有 {{ filteredIdioms.length - displayedIdioms.length }} 条
        </view>
      </scroll-view>

      <button
        class="action-btn primary"
        :disabled="selectedIdiomIds.size === 0"
        @click="handleImportIdiom"
      >
        导入选中（{{ selectedIdiomIds.size }} 条）
      </button>
    </view>

    <!-- 地图 -->
    <view v-if="activeTab === 'map'" class="tab-content map-content">
      <!-- 地图区域（sheet 打开时缩到上半部） -->
      <view class="map-area-wrap" :class="{ 'sheet-open': mapSheetVisible }">
        <PoetryMapTab
          v-if="mapTabVisible"
          :selected-poetry-ids="selectedPoetryIds"
          :selected-idiom-ids="selectedIdiomIds"
          :resize-key="mapResizeKey"
          @tap-marker="onMapMarkerTap"
          @filter-change="mapSheetVisible = false"
        />
      </view>

      <!-- 底部 sheet -->
      <view v-if="mapSheetVisible" class="map-sheet-wrap">
        <MapBottomSheet
          v-model:visible="mapSheetVisible"
          :payload="mapSheetPayload"
          :selected-poetry-ids="selectedPoetryIds"
          :selected-idiom-ids="selectedIdiomIds"
          @toggle-poetry="onSheetTogglePoetry"
          @toggle-idiom="onSheetToggleIdiom"
          @toggle-all="onSheetToggleAll"
        />
      </view>

      <!-- 底部导入按钮（地图 + sheet 共用） -->
      <view class="map-import-bar">
        <button
          class="action-btn primary"
          :disabled="selectedPoetryIds.size + selectedIdiomIds.size === 0"
          @click="handleImportFromMap"
        >
          导入选中（{{ selectedPoetryIds.size + selectedIdiomIds.size }}）
        </button>
      </view>
    </view>
  </view>
</template>

<script setup lang="ts">
import { ref, computed, watch, nextTick } from 'vue'
import { useTextMemory } from '@/stores/useTextMemory'
import type { MobileTextArticle } from '@/stores/useUtils/types'
import {
  loadPoetryByDynasty,
  loadAllIdioms,
  DYNASTIES,
  IDIOM_CATEGORIES,
  type MobilePoetryItem,
  type MobileIdiomItem,
} from './library'
import PoetryMapTab from './components/PoetryMapTab.vue'
import MapBottomSheet from './components/MapBottomSheet.vue'
import type { MarkerTapPayload } from './components/map-types'

const store = useTextMemory()
store.load()

/**
 * 导入统一入口：分片写入 + 「导入中 x/N」进度
 * 长诗/成语批量导入会一次性构建并序列化大量文本，同步执行会卡住主线程；addArticles 分片让出帧
 */
async function importWithProgress(
  inputs: Array<Partial<MobileTextArticle> & { title: string; content: string }>,
): Promise<MobileTextArticle[]> {
  if (inputs.length === 0) return []
  uni.showLoading({ title: `导入中 0/${inputs.length}`, mask: true })
  try {
    return await store.addArticles(inputs, (done, total) => {
      uni.showLoading({ title: `导入中 ${done}/${total}`, mask: true })
    })
  } finally {
    uni.hideLoading()
  }
}

const tabs = [
  { value: 'paste', label: '粘贴批量' },
  { value: 'poetry', label: '诗词库' },
  { value: 'idiom', label: '成语库' },
  { value: 'map', label: '地图' },
] as const
type TabValue = (typeof tabs)[number]['value']
const activeTab = ref<TabValue>('paste')

// 地图 tab 可见性：切到地图时延迟挂载 map 组件，切走时立即销毁
// 微信小程序原生 map 组件销毁有延迟，不主动控制会残留遮挡其他 tab
const mapTabVisible = ref(false)
watch(activeTab, (tab) => {
  if (tab === 'map') {
    // 延迟一帧让外层 v-if 先渲染
    setTimeout(() => { mapTabVisible.value = true }, 50)
  } else {
    mapTabVisible.value = false
  }
}, { immediate: true })

// ============ 粘贴批量 ============

const examplePaste = `标题：静夜思
作者：李白
标签：唐诗,思乡
---
床前明月光，疑是地上霜。
举头望明月，低头思故乡。
---
标题：登鹳雀楼
作者：王之涣
---
白日依山尽，黄河入海流。
欲穷千里目，更上一层楼。`

const pasteContent = ref('')

const pasteCount = computed(() => parsePaste(pasteContent.value).length)

function parsePaste(text: string): Partial<MobileTextArticle>[] {
  if (!text.trim()) return []
  const sections = text
    .split(/-{3,}/g)
    .map((s) => s.trim())
    .filter(Boolean)
  const articles: Partial<MobileTextArticle>[] = []
  for (const section of sections) {
    const lines = section.split('\n')
    const meta: Record<string, string> = {}
    const contentLines: string[] = []
    for (const line of lines) {
      const m = line.match(/^(标题|作者|朝代|标签|来源|位置)[：:]\s*(.+)$/)
      if (m) {
        meta[m[1]] = m[2].trim()
      } else {
        contentLines.push(line)
      }
    }
    const content = contentLines.join('\n').trim()
    if (!content && !meta['标题']) continue
    articles.push({
      title: meta['标题'] || (content.split('\n')[0] || '').slice(0, 20) || '未命名',
      author: meta['作者'],
      dynasty: meta['朝代'],
      source: meta['来源'],
      location: meta['位置'],
      tags: meta['标签'] ? meta['标签'].split(/[,，]/).map((t) => t.trim()).filter(Boolean) : [],
      content,
    })
  }
  return articles
}

async function handlePasteImport() {
  const list = parsePaste(pasteContent.value)
  if (list.length === 0) {
    uni.showToast({ title: '没有可导入的内容', icon: 'none' })
    return
  }
  const created = await importWithProgress(
    list.map((a) => ({
      title: a.title || '未命名',
      content: a.content || '',
      author: a.author,
      dynasty: a.dynasty,
      source: a.source,
      location: a.location,
      tags: a.tags || [],
    })),
  )
  uni.showToast({ title: `已导入 ${created.length} 篇`, icon: 'success' })
  pasteContent.value = ''
  setTimeout(() => uni.navigateBack(), 600)
}

// ============ 诗词库 ============

const dynastyLabels = ['全部', ...DYNASTIES.map((d) => d.name)]
const dynastyIndex = ref(0)
const poetryKeyword = ref('')
const poetryAll = ref<MobilePoetryItem[]>([])
const poetryLoading = ref(false)
let poetryLoaded = false
const selectedPoetryIds = ref<Set<string>>(new Set())

function onDynastyChange(e: any) {
  dynastyIndex.value = e.detail.value
}

async function loadPoetry() {
  if (poetryLoaded || poetryLoading.value) return
  poetryLoading.value = true
  try {
    const lists = await Promise.all(DYNASTIES.map((d) => loadPoetryByDynasty(d.code)))
    poetryAll.value = lists.flat()
    poetryLoaded = true
  } catch (e) {
    uni.showToast({ title: '加载诗词库失败', icon: 'none' })
  } finally {
    poetryLoading.value = false
  }
}

watch(activeTab, (val) => {
  if (val === 'poetry') loadPoetry()
  if (val === 'idiom') loadIdioms()
})

const filteredPoetry = computed(() => {
  let list = poetryAll.value
  const dCode = dynastyIndex.value > 0 ? DYNASTIES[dynastyIndex.value - 1].code : ''
  if (dCode) list = list.filter((p) => p.dynastyCode === dCode)
  if (poetryKeyword.value.trim()) {
    const kw = poetryKeyword.value.trim().toLowerCase()
    list = list.filter(
      (p) =>
        p.title.toLowerCase().includes(kw) ||
        p.author.toLowerCase().includes(kw) ||
        p.content.toLowerCase().includes(kw),
    )
  }
  return list
})

const allPoetrySelected = computed(
  () =>
    filteredPoetry.value.length > 0 &&
    filteredPoetry.value.every((p) => selectedPoetryIds.value.has(p.id)),
)

// 长列表分页渲染：379+ 篇全量渲染会卡，首屏 60 条、滚到底再追加
const LIB_PAGE_SIZE = 60
const poetryShowCount = ref(LIB_PAGE_SIZE)
const displayedPoetry = computed(() => filteredPoetry.value.slice(0, poetryShowCount.value))
// 筛选条件变化时回到第一页（watch computed 引用变化即可，无需 deep）
watch(filteredPoetry, () => { poetryShowCount.value = LIB_PAGE_SIZE })

function togglePoetry(id: string) {
  const next = new Set(selectedPoetryIds.value)
  if (next.has(id)) next.delete(id)
  else next.add(id)
  selectedPoetryIds.value = next
}

function togglePoetryAll() {
  const next = new Set(selectedPoetryIds.value)
  if (allPoetrySelected.value) {
    filteredPoetry.value.forEach((p) => next.delete(p.id))
  } else {
    filteredPoetry.value.forEach((p) => next.add(p.id))
  }
  selectedPoetryIds.value = next
}

async function handleImportPoetry() {
  const picked = poetryAll.value.filter((p) => selectedPoetryIds.value.has(p.id))
  if (picked.length === 0) return
  const created = await importWithProgress(
    picked.map((p) => ({
      title: p.title,
      content: p.content,
      author: p.author,
      dynasty: p.dynasty,
      location: p.location,
      source: p.source || p.dynasty,
      year: typeof p.year === 'number' ? p.year : undefined,
      tags: p.tags,
      category: 'poetry',
      pinyin: p.pinyin,
      translation: p.translation,
      translationSource: p.translationSource,
    })),
  )
  uni.showToast({ title: `已导入 ${created.length} 首`, icon: 'success' })
  selectedPoetryIds.value = new Set()
  setTimeout(() => uni.navigateBack(), 600)
}

// ============ 成语库 ============

const idiomCategoryLabels = ['全部', ...IDIOM_CATEGORIES]
const idiomCategoryIndex = ref(0)
const idiomKeyword = ref('')
const idiomAll = ref<MobileIdiomItem[]>([])
const idiomLoading = ref(false)
let idiomLoaded = false
const selectedIdiomIds = ref<Set<string>>(new Set())

function onIdiomCategoryChange(e: any) {
  idiomCategoryIndex.value = e.detail.value
}

async function loadIdioms() {
  if (idiomLoaded || idiomLoading.value) return
  idiomLoading.value = true
  try {
    idiomAll.value = await loadAllIdioms()
    idiomLoaded = true
  } catch (e) {
    uni.showToast({ title: '加载成语库失败', icon: 'none' })
  } finally {
    idiomLoading.value = false
  }
}

const filteredIdioms = computed(() => {
  let list = idiomAll.value
  const cat = idiomCategoryIndex.value > 0 ? IDIOM_CATEGORIES[idiomCategoryIndex.value - 1] : ''
  if (cat) list = list.filter((it) => it.category === cat)
  if (idiomKeyword.value.trim()) {
    const kw = idiomKeyword.value.trim().toLowerCase()
    list = list.filter(
      (it) =>
        it.title.toLowerCase().includes(kw) ||
        it.meaning.toLowerCase().includes(kw) ||
        (it.pinyin || '').toLowerCase().includes(kw),
    )
  }
  return list
})

const allIdiomsSelected = computed(
  () =>
    filteredIdioms.value.length > 0 &&
    filteredIdioms.value.every((it) => selectedIdiomIds.value.has(it.id)),
)

// 成语列表同样分页渲染（与诗词共用步长；筛变化时重置回第一页）
const idiomShowCount = ref(LIB_PAGE_SIZE)
const displayedIdioms = computed(() => filteredIdioms.value.slice(0, idiomShowCount.value))
watch(filteredIdioms, () => { idiomShowCount.value = LIB_PAGE_SIZE })

function toggleIdiom(id: string) {
  const next = new Set(selectedIdiomIds.value)
  if (next.has(id)) next.delete(id)
  else next.add(id)
  selectedIdiomIds.value = next
}

function toggleIdiomAll() {
  const next = new Set(selectedIdiomIds.value)
  if (allIdiomsSelected.value) {
    filteredIdioms.value.forEach((it) => next.delete(it.id))
  } else {
    filteredIdioms.value.forEach((it) => next.add(it.id))
  }
  selectedIdiomIds.value = next
}

async function handleImportIdiom() {
  const picked = idiomAll.value.filter((it) => selectedIdiomIds.value.has(it.id))
  if (picked.length === 0) return
  const created = await importWithProgress(
    picked.map((it) => ({
      title: it.title,
      content: [
        it.pinyin && `【拼音】${it.pinyin}`,
        `【释义】${it.meaning}`,
        it.source && `【出处】${it.source}`,
        it.story && `【典故】${it.story}`,
        it.example && `【例句】${it.example}`,
      ]
        .filter(Boolean)
        .join('\n'),
      tags: ['成语', it.category, ...it.tags].filter(Boolean),
      source: it.source || '成语库',
      location: it.location,
      category: 'idiom',
    })),
  )
  uni.showToast({ title: `已导入 ${created.length} 条`, icon: 'success' })
  selectedIdiomIds.value = new Set()
  setTimeout(() => uni.navigateBack(), 600)
}

function shortContent(content: string): string {
  const t = content.replace(/\n/g, ' ').trim()
  return t.length > 50 ? t.slice(0, 50) + '…' : t
}

// ============ 地图 tab ============

/** 地图视图下单次最多选中数（防止小程序一次性导入卡顿） */
const MAP_SELECT_LIMIT = 50

const mapSheetVisible = ref(false)
const mapSheetPayload = ref<MarkerTapPayload | null>(null)
/** 地图容器尺寸变化信号：sheet 展开/收起后通知地图重新测量尺寸 */
const mapResizeKey = ref(0)

function onMapMarkerTap(payload: MarkerTapPayload) {
  mapSheetPayload.value = payload
  mapSheetVisible.value = true
}

// map 区域高度随 sheet 开关变化，布局完成后通知地图重测尺寸
watch(mapSheetVisible, async () => {
  await nextTick()
  mapResizeKey.value++
})

/** 当前已选总数 */
function totalSelected(): number {
  return selectedPoetryIds.value.size + selectedIdiomIds.value.size
}

function warnLimitReached(): boolean {
  if (totalSelected() >= MAP_SELECT_LIMIT) {
    uni.showToast({
      title: `最多选择 ${MAP_SELECT_LIMIT} 项`,
      icon: 'none',
    })
    return true
  }
  return false
}

function onSheetTogglePoetry(item: MobilePoetryItem) {
  const willSelect = !selectedPoetryIds.value.has(item.id)
  if (willSelect && warnLimitReached()) return
  // 顺便把 item 缓存到 poetryAll，确保导入时能取到对象
  if (!poetryAll.value.some((p) => p.id === item.id)) {
    poetryAll.value = [...poetryAll.value, item]
  }
  togglePoetry(item.id)
}

function onSheetToggleIdiom(item: MobileIdiomItem) {
  const willSelect = !selectedIdiomIds.value.has(item.id)
  if (willSelect && warnLimitReached()) return
  if (!idiomAll.value.some((it) => it.id === item.id)) {
    idiomAll.value = [...idiomAll.value, item]
  }
  toggleIdiom(item.id)
}

function onSheetToggleAll(
  items: { poems: MobilePoetryItem[]; idioms: MobileIdiomItem[] },
  selectAll: boolean,
) {
  const nextPoetry = new Set(selectedPoetryIds.value)
  const nextIdiom = new Set(selectedIdiomIds.value)
  let total = nextPoetry.size + nextIdiom.size
  let truncated = false

  // 同步缓存
  for (const p of items.poems) {
    if (!poetryAll.value.some((x) => x.id === p.id)) poetryAll.value.push(p)
    if (selectAll) {
      if (!nextPoetry.has(p.id)) {
        if (total >= MAP_SELECT_LIMIT) {
          truncated = true
          continue
        }
        nextPoetry.add(p.id)
        total++
      }
    } else {
      nextPoetry.delete(p.id)
    }
  }
  for (const it of items.idioms) {
    if (!idiomAll.value.some((x) => x.id === it.id)) idiomAll.value.push(it)
    if (selectAll) {
      if (!nextIdiom.has(it.id)) {
        if (total >= MAP_SELECT_LIMIT) {
          truncated = true
          continue
        }
        nextIdiom.add(it.id)
        total++
      }
    } else {
      nextIdiom.delete(it.id)
    }
  }
  selectedPoetryIds.value = nextPoetry
  selectedIdiomIds.value = nextIdiom
  if (truncated) {
    uni.showToast({
      title: `已达上限 ${MAP_SELECT_LIMIT} 项，部分未加入`,
      icon: 'none',
    })
  }
}

/**
 * 地图视图的统一导入入口：
 * 同时把选中的诗词和成语作为一批导入，复用现有的 normalize 逻辑
 */
async function handleImportFromMap() {
  const pickedPoetry = poetryAll.value.filter((p) => selectedPoetryIds.value.has(p.id))
  const pickedIdiom = idiomAll.value.filter((it) => selectedIdiomIds.value.has(it.id))
  const total = pickedPoetry.length + pickedIdiom.length
  if (total === 0) return

  const poetryArticles = pickedPoetry.map((p) => ({
    title: p.title,
    content: p.content,
    author: p.author,
    dynasty: p.dynasty,
    location: p.location,
    source: p.source || p.dynasty,
    year: typeof p.year === 'number' ? p.year : undefined,
    tags: p.tags,
    category: 'poetry' as const,
    pinyin: p.pinyin,
    translation: p.translation,
    translationSource: p.translationSource,
  }))
  const idiomArticles = pickedIdiom.map((it) => ({
    title: it.title,
    content: [
      it.pinyin && `【拼音】${it.pinyin}`,
      `【释义】${it.meaning}`,
      it.source && `【出处】${it.source}`,
      it.story && `【典故】${it.story}`,
      it.example && `【例句】${it.example}`,
    ]
      .filter(Boolean)
      .join('\n'),
    tags: ['成语', it.category, ...it.tags].filter(Boolean),
    source: it.source || '成语库',
    location: it.location,
    category: 'idiom' as const,
  }))

  const created = await importWithProgress([...poetryArticles, ...idiomArticles])
  uni.showToast({ title: `已导入 ${created.length} 项`, icon: 'success' })

  // 重置选中
  selectedPoetryIds.value = new Set()
  selectedIdiomIds.value = new Set()
  mapSheetVisible.value = false

  setTimeout(() => uni.navigateBack(), 600)
}
</script>

<style scoped>
.import-page {
  height: 100vh;
  overflow: hidden;
  background: var(--sr-bg);
  display: flex;
  flex-direction: column;
  position: relative;
  z-index: 0;
}

.tabs {
  display: flex;
  background: var(--sr-card);
  border-bottom: 1rpx solid var(--sr-border);
}
.tab {
  flex: 1;
  padding: 24rpx 0;
  text-align: center;
  font-size: 26rpx;
  color: var(--sr-text-2);
  position: relative;
}
.tab.active {
  color: var(--sr-primary);
  font-weight: 600;
}
.tab.active::after {
  content: '';
  position: absolute;
  bottom: 0;
  left: 30%;
  right: 30%;
  height: 4rpx;
  background: var(--sr-primary);
  border-radius: 2rpx;
}

.tab-content {
  flex: 1;
  min-height: 0;
  min-width: 0;
  padding: 24rpx;
  display: flex;
  flex-direction: column;
  box-sizing: border-box;
  overflow-x: hidden;
}

/* 地图 tab 需要去掉 padding 给 map 全宽全高 */
.map-content {
  padding: 0;
  position: relative;
  overflow: hidden;
}

/* 地图区域：默认满高，sheet 展开时缩到上半部。
   注意不要用 flex 居中/过渡动画驱动原生 map 的尺寸，否则原生层容易渲染错位 */
.map-area-wrap {
  flex: 1;
  min-height: 0;
  position: relative;
}
.map-area-wrap.sheet-open {
  /* sheet 用确定 vh 高度后，map 保持 flex:1 拿剩余空间即可；
     真机上对不确定高度父容器用百分比 flex-basis 会坍缩，不能再依赖 */
  flex: 1;
  min-height: 0;
}

/* sheet 容器：占据下半部，不浮在 map 上方（避免 native 组件层级冲突） */
.map-sheet-wrap {
  /* 确定高度：bottom-sheet height:100% → sheet-list flex:1+height:0 的高度链
     在真机微信里需要每层都是确定高度，百分比 flex-basis 会让列表拿到 0 高（列表渲染了但不可见） */
  flex: none;
  height: 56vh;
  max-height: 60vh;
  display: flex;
  flex-direction: column;
  background: var(--sr-card);
}

/* 底部导入栏 */
.map-import-bar {
  padding: 16rpx 24rpx calc(16rpx + env(safe-area-inset-bottom));
  background: var(--sr-card);
  border-top: 1rpx solid var(--sr-border);
}
.map-import-bar .action-btn {
  width: 100%;
  margin: 0;
}

/* 粘贴 */
.hint-box {
  background: #fffaf0;
  border: 1rpx solid #ffe2b8;
  border-radius: 12rpx;
  padding: 20rpx;
  margin-bottom: 20rpx;
}
.theme-dark .hint-box {
  background: rgba(230, 162, 60, 0.12);
  border-color: rgba(230, 162, 60, 0.3);
}
.hint-title {
  font-size: 26rpx;
  font-weight: 600;
  color: #e6a23c;
  display: block;
  margin-bottom: 8rpx;
}
.theme-dark .hint-title {
  color: #f0b45f;
}
.hint-desc {
  font-size: 24rpx;
  color: var(--sr-text-2);
  line-height: 1.6;
  display: block;
  margin-bottom: 12rpx;
}
.hint-example {
  font-size: 22rpx;
  color: var(--sr-text-2);
  line-height: 1.6;
  white-space: pre-line;
  display: block;
  background: var(--sr-card-2);
  padding: 12rpx;
  border-radius: 8rpx;
  font-family: monospace;
}
.paste-area {
  background: var(--sr-card);
  border-radius: 12rpx;
  padding: 20rpx;
  font-size: 26rpx;
  color: var(--sr-text-strong);
  width: 100%;
  min-height: 320rpx;
  line-height: 1.7;
  box-sizing: border-box;
  margin-bottom: 24rpx;
}

/* 库类共用 */
.filter-row {
  display: flex;
  gap: 12rpx;
  margin-bottom: 16rpx;
}
.picker-display {
  background: var(--sr-card);
  border-radius: 12rpx;
  padding: 0 24rpx;
  height: 64rpx;
  line-height: 64rpx;
  font-size: 26rpx;
  color: var(--sr-text-strong);
  min-width: 200rpx;
}
.filter-input {
  flex: 1;
  background: var(--sr-card);
  border-radius: 12rpx;
  padding: 0 24rpx;
  height: 64rpx;
  line-height: 64rpx;
  font-size: 26rpx;
  color: var(--sr-text-strong);
}

.loading {
  flex: 1;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 26rpx;
  color: var(--sr-text-2);
}

.lib-toolbar {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 8rpx 4rpx 16rpx;
  font-size: 24rpx;
}
.select-info {
  color: var(--sr-text-2);
}
.select-all {
  color: var(--sr-primary);
}

.lib-scroll {
  flex: 1;
  margin-bottom: 20rpx;
  height: 0; /* flex 子项 scroll-view 需要明确高度约束 */
  width: 100%;
  max-width: 100%;
  box-sizing: border-box;
  overflow-x: hidden;
}

.lib-more-tip {
  text-align: center;
  padding: 24rpx;
  font-size: 24rpx;
  color: var(--sr-text-3);
}
/* H5 隐藏纵向滚动条；小程序由 show-scrollbar=false 控制 */
.lib-scroll::-webkit-scrollbar {
  display: none;
  width: 0;
  height: 0;
}

.lib-item {
  background: var(--sr-card-glass);
  -webkit-backdrop-filter: blur(12rpx);
  backdrop-filter: blur(12rpx);
  border-radius: 12rpx;
  padding: 20rpx;
  margin-bottom: 12rpx;
  border: 2rpx solid transparent;
  width: 100%;
  max-width: 100%;
  box-sizing: border-box;
  overflow: hidden;
}
.lib-item.selected {
  border-color: var(--sr-primary);
  background: var(--sr-primary-bg);
}
.lib-item-header {
  display: flex;
  justify-content: space-between;
  align-items: baseline;
  flex-wrap: wrap;
  gap: 4rpx 12rpx;
  margin-bottom: 8rpx;
}
.lib-item-title {
  font-size: 28rpx;
  font-weight: 600;
  color: var(--sr-text-strong);
  min-width: 0;
  overflow-wrap: anywhere;
}
.lib-item-author {
  font-size: 22rpx;
  color: var(--sr-text-2);
  margin-left: auto;
  max-width: 100%;
  overflow-wrap: anywhere;
}
.lib-item-content {
  font-size: 24rpx;
  color: var(--sr-text-2);
  line-height: 1.6;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
}
.lib-item-extra {
  font-size: 22rpx;
  color: var(--sr-text-3);
  display: block;
  margin-top: 6rpx;
}
.lib-item-tags {
  margin-top: 8rpx;
  display: flex;
  flex-wrap: wrap;
  gap: 6rpx;
  max-width: 100%;
}
.lib-mini-tag {
  font-size: 20rpx;
  background: var(--sr-card-2);
  color: var(--sr-text-2);
  border-radius: 4rpx;
  padding: 0 8rpx;
  flex-shrink: 0;
  max-width: 100%;
  overflow-wrap: anywhere;
}

.action-btn {
  height: 88rpx;
  line-height: 88rpx;
  border-radius: 44rpx;
  font-size: 30rpx;
  border: none;
  margin: 0;
}
.action-btn.primary {
  background: var(--sr-primary);
  color: var(--sr-on-primary);
}
.action-btn[disabled] {
  background: #e5e5e5;
  color: #999;
}
</style>
