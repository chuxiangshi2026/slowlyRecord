<template>
  <view class="palace-review-container" :class="themeClass">
    <AppBackground />
    <!-- 顶部：进度 + 回忆模式开关 -->
    <view v-if="palace && !finished" class="review-header">
      <text class="header-exit" @click="goBack">‹ 退出</text>
      <text class="header-progress">{{ currentIndex + 1 }} / {{ total }}</text>
      <view class="recall-switch" @click="recallMode = !recallMode">
        <view class="recall-track" :class="{ on: recallMode }">
          <view class="recall-thumb" :class="{ on: recallMode }"></view>
        </view>
        <text class="recall-label">回忆模式</text>
      </view>
    </view>

    <view v-if="!palace" class="review-body">
      <text class="empty-text">宫殿不存在或已被删除</text>
    </view>

    <!-- 过一遍完成 -->
    <view v-else-if="finished" class="review-body finished">
      <text class="finished-icon">✅</text>
      <text class="finished-title">已经过完一遍</text>
      <text class="finished-stat">记住 {{ stats.remembered }} · 忘记 {{ stats.forgotten }} · 跳过 {{ stats.skipped }}</text>
      <view class="finished-actions">
        <button class="btn primary" @click="restart">再来一轮</button>
        <button v-if="!signinStore.hasSignedToday" class="btn guide" @click="goSignin">📅 去打卡</button>
        <button class="btn plain" @click="goBack">返回宫殿</button>
      </view>
    </view>

    <!-- 过一遍主体 -->
    <view v-else-if="currentLocus" class="review-body">
      <view class="locus-card" @click="reveal">
        <!-- 桩图：渲染失败（如抖音小程序不支持 SVG dataURL）时自动隐藏，只留文字 -->
        <image
          v-if="currentLocus.imageUrl && !imageFailed"
          class="locus-image"
          :src="currentLocus.imageUrl"
          mode="aspectFit"
          @error="imageFailed = true"
        />
        <text class="locus-order">#{{ currentLocus.order }}</text>
        <text class="locus-name">{{ currentLocus.name }}</text>
        <text v-if="currentLocus.description" class="locus-desc">{{ currentLocus.description }}</text>

        <!-- 答案区：回忆模式下点击卡片才揭示 -->
        <view v-if="answerVisible" class="answer-area">
          <template v-if="resolved.deleted">
            <text class="answer-deleted">内容已删除</text>
          </template>
          <template v-else-if="resolved.text">
            <text class="answer-text">{{ resolved.text }}</text>
            <text v-if="resolved.articleTitle" class="answer-source">—— 《{{ resolved.articleTitle }}》</text>
            <text v-if="currentPeg?.mnemonic" class="answer-mnemonic">助记：{{ currentPeg.mnemonic }}</text>
          </template>
          <text v-else class="answer-none">该桩未挂载内容</text>
        </view>
        <text v-else-if="recallMode" class="reveal-tip">口头回忆挂载的内容，点击卡片查看答案</text>
      </view>

      <!-- 自评 / 翻页 -->
      <view class="assess-actions">
        <template v-if="answerVisible && currentPeg && !resolved.deleted">
          <button class="btn danger" @click="assess(false)">忘记</button>
          <button class="btn primary" @click="assess(true)">记住</button>
        </template>
        <button v-else-if="answerVisible" class="btn plain" @click="next">下一个</button>
      </view>
      <view class="review-nav">
        <text class="nav-btn" :class="{ disabled: currentIndex === 0 }" @click="prev">‹ 上一个</text>
        <text class="nav-btn edit-content" @click="openPegEdit">自由文本</text>
        <text class="nav-btn edit-content" @click="openArticleMount">挂载文章</text>
        <text class="nav-btn" @click="next">跳过 ›</text>
      </view>
    </view>

    <!-- 桩内容编辑弹层 -->
    <view v-if="showPegEdit" class="peg-edit-overlay" @click="showPegEdit = false">
      <view class="peg-edit-sheet" @click.stop>
        <text class="peg-edit-title">#{{ currentLocus?.order }} {{ currentLocus?.name }}</text>
        <textarea v-model="pegFreeText" class="peg-edit-input" placeholder="要记的内容（如：圆周率前 10 位）" maxlength="200" />
        <input v-model="pegMnemonic" class="peg-edit-mnemonic" placeholder="助记口诀（可选）" maxlength="200" />
        <view class="peg-edit-actions">
          <button class="btn plain" @click="removePegContent" v-if="currentPeg">移除内容</button>
          <button class="btn primary" @click="savePegContent">保存</button>
        </view>
      </view>
    </view>

    <!-- 文章切块挂载弹层 -->
    <view v-if="showArticleMount" class="peg-edit-overlay" @click="showArticleMount = false">
      <view class="peg-edit-sheet" @click.stop>
        <text class="peg-edit-title">挂载文本记忆文章</text>
        <picker class="article-picker" :range="articleTitles" :value="articlePickerIndex" @change="onArticlePick">
          <view>{{ selectedArticle?.title || '请选择文章' }}</view>
        </picker>
        <view class="article-mode">
          <text :class="{ active: articleMode === 'sentence' }" @click="articleMode = 'sentence'">按句切块</text>
          <text :class="{ active: articleMode === 'paragraph' }" @click="articleMode = 'paragraph'">按段切块</text>
        </view>
        <text v-if="selectedArticle" class="article-mount-preview">
          将切为 {{ articleChunkCount }} 块，挂载到 {{ mountableCount }} 个空桩
          <template v-if="articleChunkCount > mountableCount">（多余部分不挂载）</template>
        </text>
        <view class="peg-edit-actions">
          <button class="btn plain" @click="showArticleMount = false">取消</button>
          <button class="btn primary" :disabled="!selectedArticle || mountableCount === 0" @click="saveArticleMount">挂载</button>
        </view>
      </view>
    </view>
  </view>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { onLoad } from '@dcloudio/uni-app'
import { useMemoryPalace } from '@/stores/useMemoryPalace'
import { useTextMemory } from '@/stores/useTextMemory'
import { useNumberMemory } from '@/stores/useNumberMemory'
import { useSignin } from '@/stores/useSignin'
import { chunkArticleContent, resolvePegContent } from '../../../utils/memory-palace'
import { pegChainOf, chainToStory } from '../number-memory/peg-chain'
import { getPegSuggestion } from '@/utils/number-memory-preset'
import type { MobilePalaceLocus, MobileTextArticle } from '@/stores/useUtils/types'

// 宫殿过一遍复习（查看版精简实现，对应桌面端 MemoryPalaceReview）：
// 按桩顺序翻页过一遍，支持回忆模式（先桩位提示、点击揭示）与记住/忘记自评
const palaceStore = useMemoryPalace()
const textStore = useTextMemory()
const numberStore = useNumberMemory()
// 打卡数据用于完成页"去打卡"引导判断
const signinStore = useSignin()
signinStore.refreshToday()

const palaceId = ref('')
const palace = computed(() => palaceStore.getPalace(palaceId.value))

const currentIndex = ref(0)
const answerVisible = ref(false)
const recallMode = ref(true)
const imageFailed = ref(false)
const finished = ref(false)
const stats = ref({ remembered: 0, forgotten: 0, skipped: 0 })
// 已评/已跳过桩序号，返回重评时不重复累计
const assessedOrders = ref(new Set<number>())

// 桩内容编辑弹层
const showPegEdit = ref(false)
const pegFreeText = ref('')
const pegMnemonic = ref('')
const pegPrefill = ref<{ text: string; mnemonic: string } | null>(null)

// 文章切块挂载弹层
const showArticleMount = ref(false)
const articleId = ref('')
const articleMode = ref<'sentence' | 'paragraph'>('sentence')

watch(showPegEdit, (show) => {
  if (show) {
    pegFreeText.value = pegPrefill.value?.text ?? currentPeg.value?.freeText ?? ''
    pegMnemonic.value = pegPrefill.value?.mnemonic ?? currentPeg.value?.mnemonic ?? ''
    pegPrefill.value = null
  }
})

function openPegEdit() {
  pegPrefill.value = null
  showPegEdit.value = true
}

function savePegContent() {
  const order = currentLocus.value?.order
  if (order === undefined) return
  const text = pegFreeText.value.trim()
  if (!text) {
    uni.showToast({ title: '请输入内容', icon: 'none' })
    return
  }
  palaceStore.setPegContent(palaceId.value, order, text, pegMnemonic.value.trim() || undefined)
  showPegEdit.value = false
  uni.showToast({ title: '已保存', icon: 'success' })
}

function removePegContent() {
  const order = currentLocus.value?.order
  if (order === undefined) return
  palaceStore.removePegContent(palaceId.value, order)
  showPegEdit.value = false
  uni.showToast({ title: '已移除', icon: 'success' })
}

const sortedLoci = computed<MobilePalaceLocus[]>(() => {
  if (!palace.value) return []
  return [...palace.value.loci].sort((a, b) => a.order - b.order)
})
const total = computed(() => sortedLoci.value.length)
const currentLocus = computed(() => sortedLoci.value[currentIndex.value] || null)
const currentPeg = computed(() => {
  if (!currentLocus.value) return undefined
  return palaceStore.pegsOf(palaceId.value).find(p => p.locusOrder === currentLocus.value!.order)
})

const articleTitles = computed(() => textStore.articles.map(article => article.title))
const selectedArticle = computed<MobileTextArticle | undefined>(() =>
  textStore.articles.find(article => article._id === articleId.value),
)
const articlePickerIndex = computed(() => Math.max(0, textStore.articles.findIndex(article => article._id === articleId.value)))
const mountableCount = computed(() => {
  const occupied = new Set(palaceStore.pegsOf(palaceId.value).map(peg => peg.locusOrder))
  return sortedLoci.value.filter(locus => !occupied.has(locus.order)).length
})
const articleChunkCount = computed(() =>
  selectedArticle.value ? chunkArticleContent(selectedArticle.value.content, articleMode.value).length : 0,
)

function openArticleMount() {
  if (textStore.articles.length === 0) {
    uni.showToast({ title: '请先在文本记忆中添加文章', icon: 'none' })
    return
  }
  showArticleMount.value = true
}

function onArticlePick(event: any) {
  const article = textStore.articles[Number(event.detail.value)]
  if (article) articleId.value = article._id
}

function saveArticleMount() {
  if (!selectedArticle.value) return
  const result = palaceStore.mountArticle(palaceId.value, selectedArticle.value, articleMode.value)
  if (result.mounted === 0) {
    uni.showToast({ title: '没有可挂载的空桩或文章内容为空', icon: 'none' })
    return
  }
  showArticleMount.value = false
  uni.showToast({ title: `已挂载 ${result.mounted} 块`, icon: 'success' })
}

const resolved = computed(() => {
  if (!currentPeg.value) return { text: '', deleted: false }
  return resolvePegContent(currentPeg.value, textStore.articles)
})

function numberMnemonic(numbers: string): string {
  return chainToStory(pegChainOf(numbers, (num) => {
    const association = numberStore.getAssociation(num)
    return association?.description || getPegSuggestion(num) || undefined
  }))
}

onLoad((query) => {
  palaceId.value = String(query?.palaceId || '')
  palaceStore.load()
  textStore.load()
  numberStore.load()
  if (total.value === 0) {
    finished.value = true
  }

  const firstEmptyIndex = sortedLoci.value.findIndex(locus =>
    !palaceStore.pegsOf(palaceId.value).some(peg => peg.locusOrder === locus.order),
  )
  if (firstEmptyIndex >= 0) currentIndex.value = firstEmptyIndex

  const sourceArticleId = String(query?.articleId || '')
  if (sourceArticleId) {
    articleId.value = sourceArticleId
    if (String(query?.mode || '') === 'paragraph') articleMode.value = 'paragraph'
    if (selectedArticle.value) showArticleMount.value = true
    else uni.showToast({ title: '要挂载的文章不存在或已删除', icon: 'none' })
  }

  const entryId = String(query?.entryId || '')
  if (entryId) {
    const entry = numberStore.entries.find(item => item._id === entryId)
    if (entry && currentLocus.value) {
      pegPrefill.value = {
        text: `${entry.title}\n${entry.numbers}`,
        mnemonic: numberMnemonic(entry.numbers),
      }
      showPegEdit.value = true
    } else if (!entry) {
      uni.showToast({ title: '要挂载的数字条目不存在或已删除', icon: 'none' })
    } else {
      uni.showToast({ title: '这座宫殿没有空桩，请先解除一个挂载', icon: 'none' })
    }
  }
})

function resetCard() {
  answerVisible.value = !recallMode.value
  imageFailed.value = false
}

function reveal() {
  answerVisible.value = true
}

function bumpStat(key: 'remembered' | 'forgotten' | 'skipped', delta: 1 | -1) {
  stats.value = { ...stats.value, [key]: stats.value[key] + delta }
}

async function assess(remembered: boolean) {
  const order = currentLocus.value?.order
  if (order !== undefined) {
    if (!assessedOrders.value.has(order)) {
      assessedOrders.value.add(order)
      bumpStat(remembered ? 'remembered' : 'forgotten', 1)
    }
    palaceStore.assess(palaceId.value, order, remembered)
  }
  next()
}

function next() {
  const order = currentLocus.value?.order
  if (order !== undefined && !assessedOrders.value.has(order)) {
    assessedOrders.value.add(order)
    bumpStat('skipped', 1)
  }
  if (currentIndex.value >= total.value - 1) {
    finished.value = true
  } else {
    currentIndex.value++
    resetCard()
  }
}

function prev() {
  if (currentIndex.value > 0) {
    currentIndex.value--
    resetCard()
  }
}

function restart() {
  currentIndex.value = 0
  assessedOrders.value = new Set()
  stats.value = { remembered: 0, forgotten: 0, skipped: 0 }
  finished.value = false
  resetCard()
}

function goBack() {
  uni.navigateBack()
}

// 完成页引导：今日未打卡时引导去打卡页
function goSignin() {
  uni.navigateTo({ url: '/subPackages/pages-data/signin/signin' })
}

// 回忆模式开关切换时，按新模式重置当前卡片的揭示状态
watch(recallMode, () => {
  answerVisible.value = !recallMode.value
})
</script>

<style scoped>
.palace-review-container {
  min-height: 100vh;
  display: flex;
  flex-direction: column;
}

.review-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 20rpx 24rpx;
  background: var(--sr-card);
  border-bottom: 1rpx solid var(--sr-border);
}

.header-exit {
  font-size: 30rpx;
  color: var(--sr-primary);
  width: 140rpx;
}

.header-progress {
  font-size: 28rpx;
  color: var(--sr-text-3);
}

.recall-switch {
  display: flex;
  align-items: center;
  gap: 10rpx;
  width: 200rpx;
  justify-content: flex-end;
}

.recall-track {
  width: 56rpx;
  height: 32rpx;
  border-radius: 16rpx;
  background: var(--sr-border);
  position: relative;
  transition: background 0.2s;
}

.recall-track.on {
  background: var(--sr-primary);
}

.recall-thumb {
  width: 28rpx;
  height: 28rpx;
  border-radius: 50%;
  background: #fff;
  position: absolute;
  top: 2rpx;
  left: 2rpx;
  transition: left 0.2s;
}

.recall-thumb.on {
  left: 26rpx;
}

.recall-label {
  font-size: 24rpx;
  color: var(--sr-text-2);
}

.review-body {
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: 40rpx;
}

.empty-text {
  font-size: 28rpx;
  color: var(--sr-text-3);
}

.locus-card {
  width: 100%;
  background: var(--sr-card);
  border-radius: 20rpx;
  padding: 50rpx 40rpx;
  display: flex;
  flex-direction: column;
  align-items: center;
  box-shadow: var(--sr-shadow);
}

.locus-image {
  width: 300rpx;
  height: 300rpx;
  margin-bottom: 24rpx;
}

.locus-order {
  font-size: 26rpx;
  color: var(--sr-text-3);
}

.locus-name {
  font-size: 44rpx;
  font-weight: bold;
  color: var(--sr-text);
  margin-top: 8rpx;
}

.locus-desc {
  font-size: 28rpx;
  color: var(--sr-text-2);
  margin-top: 12rpx;
  text-align: center;
}

.reveal-tip {
  font-size: 26rpx;
  color: var(--sr-text-3);
  margin-top: 40rpx;
}

.answer-area {
  margin-top: 30rpx;
  width: 100%;
  background: var(--sr-primary-bg);
  border-radius: 12rpx;
  padding: 24rpx;
  display: flex;
  flex-direction: column;
  align-items: center;
}

.answer-text {
  font-size: 30rpx;
  color: var(--sr-text);
  text-align: center;
  line-height: 1.6;
}

.answer-source {
  font-size: 24rpx;
  color: var(--sr-text-3);
  margin-top: 12rpx;
}

.answer-mnemonic {
  font-size: 26rpx;
  color: #c07a2b;
  margin-top: 12rpx;
}

.answer-deleted {
  font-size: 28rpx;
  color: #c07a2b;
}

.answer-none {
  font-size: 28rpx;
  color: var(--sr-text-3);
}

.assess-actions {
  display: flex;
  gap: 30rpx;
  margin-top: 40rpx;
}

.btn {
  width: 220rpx;
  height: 80rpx;
  line-height: 80rpx;
  border-radius: 40rpx;
  font-size: 30rpx;
  border: none;
}

.btn.primary {
  background: var(--sr-primary);
  color: var(--sr-on-primary);
}

.btn.danger {
  background: #fdf0ef;
  color: #c0574b;
}

/* 浅粉底在暗色下刺眼：保留亮色值，追加暗色覆盖 */
.theme-dark .btn.danger {
  background: rgba(255, 82, 82, 0.15);
  color: #e57373;
}

.btn.plain {
  background: var(--sr-card-2);
  color: var(--sr-text-2);
}

.btn.guide {
  background: var(--sr-primary-bg);
  color: var(--sr-primary);
}

.review-nav {
  display: flex;
  justify-content: space-between;
  width: 100%;
  margin-top: 30rpx;
  padding: 0 20rpx;
}

.nav-btn {
  font-size: 28rpx;
  color: var(--sr-primary);
}

.nav-btn.disabled {
  color: #ccc;
}

.nav-btn.edit-content {
  color: var(--sr-primary-2);
  font-size: 24rpx;
}

/* 桩内容编辑弹层 */
.peg-edit-overlay {
  position: fixed;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  background: var(--sr-mask);
  z-index: 100;
  display: flex;
  align-items: flex-end;
}

.peg-edit-sheet {
  width: 100%;
  background: var(--sr-card);
  border-radius: 24rpx 24rpx 0 0;
  padding: 40rpx 30rpx;
  padding-bottom: calc(40rpx + env(safe-area-inset-bottom));
}

.peg-edit-title {
  font-size: 32rpx;
  font-weight: bold;
  color: var(--sr-text);
  margin-bottom: 20rpx;
  display: block;
}

.peg-edit-input {
  width: 100%;
  height: 160rpx;
  border: 1rpx solid var(--sr-border);
  border-radius: 12rpx;
  padding: 20rpx;
  font-size: 28rpx;
  background: var(--sr-card-2);
  color: var(--sr-text);
  box-sizing: border-box;
}

.peg-edit-mnemonic {
  width: 100%;
  margin-top: 16rpx;
  border: 1rpx solid var(--sr-border);
  border-radius: 12rpx;
  padding: 16rpx 20rpx;
  font-size: 26rpx;
  background: var(--sr-card-2);
  color: var(--sr-text);
  box-sizing: border-box;
}

.article-picker {
  border: 1rpx solid var(--sr-border);
  border-radius: 12rpx;
  padding: 20rpx;
  background: var(--sr-card-2);
  color: var(--sr-text);
  font-size: 28rpx;
}

.article-mode {
  display: flex;
  gap: 16rpx;
  margin-top: 20rpx;
}

.article-mode text {
  padding: 12rpx 24rpx;
  border-radius: 24rpx;
  background: var(--sr-card-2);
  color: var(--sr-text-2);
  font-size: 26rpx;
}

.article-mode text.active {
  background: var(--sr-primary);
  color: var(--sr-on-primary);
}

.article-mount-preview {
  display: block;
  margin-top: 20rpx;
  color: var(--sr-text-3);
  font-size: 24rpx;
  line-height: 1.5;
}

.peg-edit-actions {
  display: flex;
  gap: 20rpx;
  margin-top: 24rpx;
}

.peg-edit-actions .btn {
  flex: 1;
}

.finished {
  gap: 20rpx;
}

.finished-icon {
  font-size: 80rpx;
}

.finished-title {
  font-size: 36rpx;
  font-weight: bold;
  color: var(--sr-text);
}

.finished-stat {
  font-size: 28rpx;
  color: var(--sr-text-2);
}

.finished-actions {
  display: flex;
  gap: 24rpx;
  margin-top: 30rpx;
}
</style>
