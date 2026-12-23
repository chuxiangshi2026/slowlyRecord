<template>
  <view class="wordbank-container" :class="themeClass">
    <AppBackground />

    <!-- 当前词库切换 -->
<!--    <view class="current-bank-section">
      <view class="section-label">当前词库</view>
      <picker :range="bankNames" @change="onBankChange">
        <view class="bank-picker">
          <text class="bank-picker-text">{{ currentBankName }}</text>
          <text class="bank-picker-arrow">▼</text>
        </view>
      </picker>
    </view>-->

    <!-- 词库列表 -->
    <view class="section-header">
      <text class="section-title">我的词库</text>
      <text class="section-add" @click="showCreateDialog">+ 新建</text>
    </view>
    <view class="bank-list">
      <view v-for="bank in wordsStore.bankList" :key="bank.id" class="bank-item" :class="{ active: bank.id === wordsStore.currentBankId }" @click="onBankTap(bank)">
        <view class="bank-info">
          <view class="bank-name-row">
            <text class="bank-name">{{ bank.name }}</text>
            <text class="language-badge">{{ getProfile(bank.language).nameZh }}</text>
            <text v-if="bank.id === wordsStore.currentBankId" class="current-badge">当前</text>
          </view>
          <text class="bank-count">{{ getBankCount(bank.id) }} 个单词</text>
        </view>
        <view class="bank-actions" v-if="!bank.isDefault">
          <text class="action-text" @click.stop="onRenameBank(bank)">重命名</text>
          <text class="action-text danger" @click.stop="onDeleteBank(bank)">删除</text>
        </view>
        <view class="bank-actions" v-else>
          <text class="action-text muted">默认</text>
        </view>
      </view>
    </view>

    <!-- 已导入词库映射 -->
    <view v-if="bankMappings.length > 0" class="section-header">
      <text class="section-title">已导入内置词库</text>
    </view>
    <view v-for="mapping in bankMappings" :key="mapping.sourceId" class="mapping-item">
      <view class="mapping-left">
        <text class="mapping-source">{{ mapping.sourceName }}</text>
        <text class="mapping-arrow">→</text>
        <text class="mapping-bank">{{ mapping.bankName }}</text>
      </view>
      <text class="mapping-count">{{ mapping.wordCount }} 词</text>
    </view>

    <!-- 远程词库下载 -->
    <view class="section-header">
      <text class="section-title">下载词库</text>
      <text class="section-add" @click="refreshRemoteIndex">{{ refreshing ? '刷新中…' : '刷新' }}</text>
    </view>
    <view class="remote-tools">
      <input class="remote-search" v-model="remoteKeyword" placeholder="搜索词库，如：四级 / 口语 / 日语">
    </view>
    <scroll-view scroll-x class="cat-tabs" :show-scrollbar="false">
      <view class="cat-tab" :class="{ active: activeCat === 'all' }" @click="activeCat = 'all'">全部</view>
      <view
        v-for="c in catTabs"
        :key="c.id"
        class="cat-tab"
        :class="{ active: activeCat === c.id }"
        @click="activeCat = c.id"
      >{{ c.label }}</view>
    </scroll-view>
    <view class="remote-section">
      <view v-if="remoteList.length === 0" class="remote-loading">
        <text>{{ remoteError || '加载词库清单中…' }}</text>
      </view>
      <view v-else-if="filteredRemoteList.length === 0" class="remote-loading">
        <text>没有匹配的词库，换个关键词试试</text>
      </view>
      <view
        v-for="bank in filteredRemoteList"
        :key="bank.id"
        class="remote-item"
        hover-class="card-hover"
        @click="onRemoteBankTap(bank)"
      >
        <view class="remote-info">
          <text class="remote-name">{{ bank.name }}</text>
          <text class="remote-desc">{{ getProfile(bank.language).nameZh }} · {{ bank.wordCount }} 词 · {{ bank.sizeKB }}KB</text>
        </view>
        <view class="remote-status">
          <text v-if="bank.onlineOnDemand" class="online-tag">在线按需</text>
          <text v-if="EXAMPLES_VARIANT_BANK_IDS.has(bank.id)" class="examples-btn" @click.stop="onExamplesBankTap(bank)">带例句</text>
          <text v-if="downloadingId === bank.id" class="downloading">{{ downloadProgress }}%</text>
          <text v-else-if="cachedIds.includes(bank.id)" class="cached">已下载</text>
          <text v-else class="not-cached">下载</text>
        </view>
      </view>
    </view>

    <!-- 新建词库弹窗 -->
    <view v-if="createDialogVisible" class="dialog-mask" @click="createDialogVisible = false">
      <view class="dialog" @click.stop>
        <text class="dialog-title">新建词库</text>
        <input class="dialog-input" v-model="newBankName" placeholder="请输入词库名称" :focus="createDialogVisible" />
        <picker :range="languageOptions" range-key="nameZh" :value="languageIndex" @change="onLanguageChange">
          <view class="dialog-language">学习语言：{{ languageOptions[languageIndex].nameZh }}</view>
        </picker>
        <!-- 可选：同时导入一个内置词库（按所选语言过滤） -->
        <view class="import-picker">
          <text class="import-picker-label">同时导入词库（可选）</text>
          <scroll-view scroll-y class="import-list">
            <view class="import-option" :class="{ active: importBankId === '' }" @click="importBankId = ''">
              <text>不导入</text>
            </view>
            <view
              v-for="b in importCandidates"
              :key="b.id"
              class="import-option"
              :class="{ active: importBankId === b.id }"
              @click="importBankId = b.id"
            >
              <text class="import-name">{{ b.name }}</text>
              <text class="import-count">{{ b.wordCount }} 词</text>
            </view>
            <view v-if="!importCandidates.length" class="import-empty">该语言暂无可导入词库</view>
          </scroll-view>
        </view>
        <view class="dialog-buttons">
          <text class="dialog-btn cancel" @click="createDialogVisible = false">取消</text>
          <text class="dialog-btn confirm" @click="doCreateBank">创建</text>
        </view>
      </view>
    </view>
  </view>
</template>

<script setup lang="ts">
import { ref, computed, onMounted } from 'vue'
import { useMobileWords, type WordBankMeta } from '@/stores/useMobileWords'
import { fetchRemoteIndex, getBundledIndex, getWordBank, getCachedBankIds, removeCachedWordBank, categoryIdOf, buildCategoryTabs, hasSpeechAudio, EXAMPLES_VARIANT_BANK_IDS, type RemoteWordBankInfo } from '@/utils/remote-wordbank'
import { askImportTargetBank } from '@/utils/wordbank-import-target'
import { getProfile, listLanguages } from '@/utils/language'
import { DANGER_CONFIRM_COLOR } from '@/utils/ui-colors'
import { inferMobileItemType } from '@/stores/useUtils/text'

const wordsStore = useMobileWords()
const createDialogVisible = ref(false)
const newBankName = ref('')
const languageOptions = listLanguages()
const languageIndex = ref(0)
const importBankId = ref('')
const creating = ref(false)

/** 可随新建词库一起导入的候选（按所选语言过滤，词数降序） */
const importCandidates = computed(() => {
  const lang = languageOptions[languageIndex.value].code
  return remoteList.value
    .filter((b) => (b.language || 'en') === lang && b.wordCount > 0)
    .sort((a, b) => b.wordCount - a.wordCount)
})

// 远程词库下载
const remoteList = ref<RemoteWordBankInfo[]>(getBundledIndex())
const remoteError = ref('')
// 清单先展示随包快照，远端刷新成功后再覆盖，避免慢网时整块空白
const refreshing = ref(false)
const cachedIds = ref<string[]>([])
const downloadingId = ref('')
const downloadProgress = ref(0)
const remoteKeyword = ref('')
const activeCat = ref('all')

/** 清单里出现的分类 tab（英语按用途、非英语按语种） */
const catTabs = computed(() => buildCategoryTabs(remoteList.value))

/** 过滤 + 排序：空词库不展示；按分类/关键词过滤；词数多的排前面 */
const filteredRemoteList = computed(() => {
  const kw = remoteKeyword.value.trim().toLowerCase()
  return remoteList.value
    .filter((bank) => bank.wordCount > 0)
    .filter((bank) => {
      if (activeCat.value === 'all') return true
      // 「英语」汇总 tab 跨全部英语用途分类
      if (activeCat.value === 'lang:en') return (bank.language || 'en') === 'en'
      return categoryIdOf(bank) === activeCat.value
    })
    .filter((bank) => !kw || bank.name.toLowerCase().includes(kw) || bank.id.toLowerCase().includes(kw))
    .sort((a, b) => b.wordCount - a.wordCount)
})

onMounted(async () => {
  await wordsStore.loadWords()
  // 词库管理页要展示各库词数：懒加载后内存只有当前词库，后台补读其余词库（不阻塞页面渲染）
  wordsStore.ensureAllBanksLoaded().catch(() => { /* 补读失败时词数显示 0，可刷新页面重试 */ })
  cachedIds.value = getCachedBankIds()
  refreshRemoteIndex()
})

async function refreshRemoteIndex() {
  if (refreshing.value) return
  refreshing.value = true
  remoteError.value = ''
  try {
    const list = await fetchRemoteIndex()
    if (list) {
      remoteList.value = list
    } else {
      remoteError.value = '刷新失败，当前显示内置清单，可稍后重试'
    }
  } finally {
    refreshing.value = false
  }
}

// 点击远程词库：已缓存的直接导入，未缓存的先下载再导入；导入前询问目标词库
async function onRemoteBankTap(bank: RemoteWordBankInfo) {
  if (downloadingId.value) return
  try {
    downloadingId.value = bank.id
    downloadProgress.value = 0
    const rawWords = await getWordBank(bank.id, (p) => { downloadProgress.value = p })
    cachedIds.value = getCachedBankIds()
    // 询问目标词库：导入当前 / 新建并导入 / 选择其他已有词库；取消则保留下载缓存（显示"已下载"）
    const targetBankId = await askImportTargetBank(bank.name, bank.language || 'en')
    if (!targetBankId) return
    await importToBank(bank, rawWords, targetBankId)
    // 导入成功后缓存已删（见 importToBank），刷新缓存标记
    cachedIds.value = getCachedBankIds()
  } catch (e: any) {
    uni.showToast({ title: e?.message || '下载失败', icon: 'none' })
  } finally {
    downloadingId.value = ''
    downloadProgress.value = 0
  }
}

// 点击「带例句」：下载 CDN 变体版（合成 id xxx-ex），再走同一导入流程
async function onExamplesBankTap(bank: RemoteWordBankInfo) {
  if (downloadingId.value) return
  const variantId = `${bank.id}-ex`
  try {
    downloadingId.value = variantId
    downloadProgress.value = 0
    uni.showToast({ title: '正在下载带例句版（体积较大）', icon: 'none' })
    const rawWords = await getWordBank(variantId, (p) => { downloadProgress.value = p })
    const targetBankId = await askImportTargetBank(`${bank.name}（带例句）`, bank.language || 'en')
    if (!targetBankId) return
    await importToBank(bank, rawWords, targetBankId)
  } catch (e: any) {
    uni.showToast({ title: e?.message || '带例句版下载失败', icon: 'none' })
  } finally {
    downloadingId.value = ''
    downloadProgress.value = 0
  }
}

// 把远程词库导入指定词库（与词库管理页导入内置词库同一口径）
async function importToBank(bank: RemoteWordBankInfo, rawWords: any[], bankId: string) {
  const now = Date.now()
  const targetLanguage = wordsStore.getBankById(bankId)?.language || 'en'
  // 口语句库词条记录来源库 id，复习/专注/听写发音据此优先播放预合成连读录音
  const speechBankId = hasSpeechAudio(bank.id) ? bank.id : undefined
  const mobileWords = rawWords.map(w => {
    const wordText = w.word || ''
    return {
      id: '',
      word: wordText,
      meaning: w.meaning || w.explains || '',
      phonetic: w.phonetic || undefined,
      // 内置词库例句（examples 数组），旧字段 example 保留兼容
      examples: Array.isArray(w.examples) && w.examples.length > 0
        ? w.examples.filter((e: any) => e && typeof e.english === 'string' && typeof e.chinese === 'string')
        : (w.example ? [{ english: String(w.example), chinese: '' }] : undefined),
      itemType: inferMobileItemType(wordText, targetLanguage),
      freq: typeof w.freq === 'number' && w.freq > 0 ? w.freq : undefined,
      addTime: now,
      reviewCount: 0,
      nextReviewTime: now,
      bankId,
      ...(speechBankId ? { speechBankId } : {}),
    }
  })
  const result = await wordsStore.importWords(mobileWords, bankId)
  if (!result.success) {
    uni.showToast({ title: result.message || '导入失败', icon: 'none' })
    return
  }
  // 导入成功后删除下载缓存：词库已进入分块存储，原始 JSON 缓存（GRE 级约 650KB）留着只占 storage 配额
  removeCachedWordBank(bank.id)
  // 提示用 importWords 实际新增/更新数，而非下载的原始条数（可能含去重与无效词）
  uni.showToast({
    title: result.updated > 0
      ? `已导入 ${result.imported.length} 词，更新 ${result.updated} 词`
      : `已导入 ${result.imported.length} 词`,
    icon: 'success',
  })
}

const currentBankName = computed(() => {
  const bank = wordsStore.getBankById(wordsStore.currentBankId)
  return bank?.name || '默认词库'
})

const bankNames = computed(() => wordsStore.bankList.map(b => b.name))

// 已导入的内置词库映射列表
const bankMappings = computed(() => wordsStore.getBankMappings())

function getBankCount(bankId: string): number {
  return wordsStore.getBankWordCount(bankId)
}

function onBankChange(e: any) {
  const index = e.detail.value
  const bank = wordsStore.bankList[index]
  if (bank) {
    wordsStore.switchBank(bank.id)
  }
}

function onBankTap(bank: WordBankMeta) {
  if (bank.id !== wordsStore.currentBankId) {
    wordsStore.switchBank(bank.id)
    uni.showToast({ title: `已切换到「${bank.name}」`, icon: 'none' })
  }
}

function showCreateDialog() {
  newBankName.value = ''
  languageIndex.value = 0
  importBankId.value = ''
  createDialogVisible.value = true
}

function onLanguageChange(e: any) {
  languageIndex.value = Number(e.detail.value)
  importBankId.value = '' // 语言变了候选跟着变，已选作废
}

async function doCreateBank() {
  if (creating.value) return
  const name = newBankName.value.trim()
  if (!name) {
    uni.showToast({ title: '请输入词库名称', icon: 'none' })
    return
  }
  // 检查重名
  if (wordsStore.bankList.some(b => b.name === name)) {
    uni.showToast({ title: '词库名称已存在', icon: 'none' })
    return
  }
  const bank = wordsStore.createBank(name, { language: languageOptions[languageIndex.value].code })
  wordsStore.switchBank(bank.id)
  const importId = importBankId.value
  createDialogVisible.value = false
  if (!importId) {
    uni.showToast({ title: '创建成功', icon: 'success' })
    return
  }
  // 选了导入：下载并导入新词库（失败不阻塞，词库已建好，可到下载区重试）
  const info = remoteList.value.find(b => b.id === importId)
  if (!info) return
  creating.value = true
  uni.showLoading({ title: '下载导入中…', mask: true })
  try {
    const rawWords = await getWordBank(info.id, () => {})
    await importToBank(info, rawWords, bank.id)
    cachedIds.value = getCachedBankIds()
  } catch (e: any) {
    uni.showToast({ title: e?.message || '导入失败，可到下载区重试', icon: 'none' })
  } finally {
    uni.hideLoading()
    creating.value = false
  }
}

function onRenameBank(bank: WordBankMeta) {
  uni.showModal({
    title: '重命名词库',
    editable: true,
    placeholderText: '请输入新名称',
    content: bank.name,
    success: (res) => {
      if (res.confirm && res.content?.trim()) {
        wordsStore.renameBank(bank.id, res.content.trim())
        uni.showToast({ title: '已重命名', icon: 'success' })
      }
    }
  })
}

function onDeleteBank(bank: WordBankMeta) {
  const count = getBankCount(bank.id)
  uni.showModal({
    title: '确认删除',
    content: `确定删除词库"${bank.name}"及其 ${count} 个单词吗？此操作不可恢复。`,
    confirmColor: DANGER_CONFIRM_COLOR,
    success: async (res) => {
      if (res.confirm) {
        try {
          await wordsStore.deleteBank(bank.id)
          uni.showToast({ title: '已删除', icon: 'success' })
        } catch (e: any) {
          uni.showToast({ title: e.message || '删除失败', icon: 'none' })
        }
      }
    }
  })
}

const goTo = (url: string) => {
  uni.navigateTo({ url })
}
</script>

<style scoped>
.wordbank-container { min-height: 100vh;  padding-bottom: 40rpx; }

.current-bank-section { margin: 20rpx; background: var(--sr-card); border-radius: 16rpx; padding: 30rpx; }
.section-label { font-size: 26rpx; color: var(--sr-text-3); margin-bottom: 16rpx; display: block; }
.bank-picker { display: flex; justify-content: space-between; align-items: center; padding: 16rpx 20rpx; background: var(--sr-primary-bg); border-radius: 12rpx; }
.bank-picker-text { font-size: 32rpx; font-weight: bold; color: var(--sr-primary); }
.bank-picker-arrow { font-size: 24rpx; color: var(--sr-primary); }

.section-header { display: flex; justify-content: space-between; align-items: center; padding: 20rpx 30rpx 10rpx; }
.section-title { font-size: 30rpx; font-weight: bold; color: var(--sr-text); }
.section-add { font-size: 28rpx; color: var(--sr-primary); }

.bank-list { padding: 0 20rpx; }
.bank-item { background: var(--sr-card); border-radius: 16rpx; padding: 24rpx 30rpx; margin-bottom: 12rpx; display: flex; justify-content: space-between; align-items: center; border-left: 16rpx solid transparent; box-sizing: border-box; }
.bank-item.active { border-left-color: var(--sr-primary); background: var(--sr-primary-bg); }
.bank-info { flex: 1; }
.bank-name-row { display: flex; align-items: center; gap: 14rpx; }
.bank-name { font-size: 30rpx; font-weight: bold; color: var(--sr-text); }
.language-badge { font-size: 20rpx; color: var(--sr-primary); background: var(--sr-primary-bg); border-radius: 20rpx; padding: 4rpx 12rpx; }
.current-badge { font-size: 20rpx; color: var(--sr-on-primary); background: var(--sr-primary); border-radius: 20rpx; padding: 4rpx 16rpx; }
.bank-count { font-size: 24rpx; color: var(--sr-text-3); margin-top: 6rpx; display: block; }
.bank-actions { display: flex; gap: 20rpx; }
.action-text { font-size: 24rpx; color: var(--sr-primary); }
.action-text.danger { color: #c0564f; }
.action-text.muted { color: #ccc; }

.mapping-item {
  background: var(--sr-primary-bg);
  border-radius: 12rpx;
  padding: 20rpx 30rpx;
  margin: 0 20rpx 12rpx;
  display: flex;
  justify-content: space-between;
  align-items: center;
}
.mapping-left {
  display: flex;
  align-items: center;
  gap: 12rpx;
}
.mapping-source {
  font-size: 26rpx;
  font-weight: bold;
  color: var(--sr-primary);
}
.mapping-arrow {
  font-size: 24rpx;
  color: var(--sr-text-3);
}
.mapping-bank {
  font-size: 26rpx;
  color: var(--sr-text);
}
.mapping-count {
  font-size: 24rpx;
  color: var(--sr-text-3);
}

.remote-section { padding: 0 20rpx; }
.remote-tools { padding: 0 20rpx 14rpx; }
.remote-search { background: var(--sr-card); border-radius: 999rpx; padding: 16rpx 32rpx; font-size: 26rpx; color: var(--sr-text); }
.cat-tabs { white-space: nowrap; padding: 0 20rpx 16rpx; box-sizing: border-box; }
.cat-tab { display: inline-block; font-size: 24rpx; color: var(--sr-text-2); background: var(--sr-card); border-radius: 999rpx; padding: 10rpx 28rpx; margin-right: 14rpx; }
.cat-tab.active { color: var(--sr-on-primary); background: var(--sr-primary); font-weight: bold; }
.card-hover { opacity: 0.75; }
.remote-loading { text-align: center; color: var(--sr-text-3); font-size: 26rpx; padding: 40rpx 0; }
.remote-item {
  background: var(--sr-card);
  border-radius: 16rpx;
  padding: 30rpx;
  margin-bottom: 16rpx;
  display: flex;
  justify-content: space-between;
  align-items: center;
}
.remote-info { flex: 1; }
.remote-name { font-size: 32rpx; font-weight: bold; color: var(--sr-text); display: block; }
.remote-desc { font-size: 24rpx; color: var(--sr-text-3); margin-top: 6rpx; display: block; }
.remote-status {
  font-size: 26rpx;
  padding: 10rpx 24rpx;
  border-radius: 28rpx;
  white-space: nowrap;
}
.remote-status { display: flex; align-items: center; gap: 12rpx; }
.remote-status .cached { color: var(--sr-primary); }
.remote-status .not-cached { color: var(--sr-on-primary); background: var(--sr-primary); }
.remote-status .downloading { color: var(--sr-primary-2); }
.remote-status .examples-btn {
  color: var(--sr-primary);
  border: 2rpx solid var(--sr-primary);
  border-radius: 20rpx;
  padding: 6rpx 16rpx;
  font-size: 24rpx;
}
.remote-status .online-tag {
  color: var(--sr-primary);
  background: var(--sr-primary-bg);
  border-radius: 20rpx;
  padding: 4rpx 14rpx;
  font-size: 22rpx;
}

.builtin-section { padding: 0 20rpx; }
.section-item { background: var(--sr-card); border-radius: 16rpx; padding: 36rpx 30rpx; margin-bottom: 16rpx; display: flex; justify-content: space-between; align-items: center; }
.section-info { flex: 1; }
.section-name { font-size: 34rpx; font-weight: bold; color: var(--sr-text); display: block; }
.section-desc { font-size: 24rpx; color: var(--sr-text-3); margin-top: 8rpx; display: block; }
.arrow { font-size: 40rpx; color: var(--sr-text-3); }

.dialog-mask { position: fixed; top: 0; left: 0; right: 0; bottom: 0; background: var(--sr-mask); display: flex; align-items: center; justify-content: center; z-index: 999; }
.dialog { background: var(--sr-card); border-radius: 24rpx; padding: 40rpx; width: 80%; }
.dialog-title { font-size: 34rpx; font-weight: bold; color: var(--sr-text); text-align: center; display: block; margin-bottom: 30rpx; }
.dialog-input { border: 2rpx solid var(--sr-border); border-radius: 12rpx; padding: 20rpx; font-size: 30rpx; width: 100%; box-sizing: border-box; height: 80rpx; line-height: 40rpx; color: var(--sr-text); }
.dialog-language { margin-top: 20rpx; padding: 20rpx; border: 2rpx solid var(--sr-border); border-radius: 12rpx; color: var(--sr-text); font-size: 28rpx; }
.import-picker { margin-top: 20rpx; }
.import-picker-label { font-size: 26rpx; color: var(--sr-text-3); display: block; margin-bottom: 10rpx; }
.import-list { max-height: 340rpx; border: 2rpx solid var(--sr-border); border-radius: 12rpx; }
.import-option { display: flex; justify-content: space-between; align-items: center; padding: 18rpx 24rpx; font-size: 28rpx; color: var(--sr-text); border-bottom: 1rpx solid var(--sr-border); }
.import-option.active { background: var(--sr-primary-bg); color: var(--sr-primary); font-weight: bold; }
.import-count { font-size: 22rpx; color: var(--sr-text-3); }
.import-empty { padding: 24rpx; text-align: center; font-size: 24rpx; color: var(--sr-text-3); }
.dialog-buttons { display: flex; justify-content: space-between; margin-top: 30rpx; gap: 20rpx; }
.dialog-btn { flex: 1; text-align: center; padding: 20rpx; border-radius: 12rpx; font-size: 30rpx; }
.dialog-btn.cancel { background: var(--sr-card-2); color: var(--sr-text-2); }
.dialog-btn.confirm { background: var(--sr-primary); color: var(--sr-on-primary); }


.wordbank-container { min-height: 100vh; background: var(--sr-bg); padding: 20rpx 28rpx calc(40rpx + env(safe-area-inset-bottom)); }
.section-header { margin: 24rpx 4rpx 16rpx; }
.section-title { font-size: 29rpx; font-weight: 600; color: var(--sr-text); }
.section-add { color: var(--sr-primary); font-size: 26rpx; padding: 12rpx 0 12rpx 24rpx; }
.bank-item, .mapping-item, .remote-section, .remote-tools { background: var(--sr-card); border: 1rpx solid var(--sr-border); border-radius: 22rpx; box-shadow: var(--sr-shadow); backdrop-filter: none; }
.bank-item { border-left: 6rpx solid transparent; padding: 24rpx; margin-bottom: 14rpx; min-height: 104rpx; box-sizing: border-box; }
.bank-item.active { border-left-color: var(--sr-primary); background: var(--sr-card); }
.bank-name { font-size: 29rpx; color: var(--sr-text); }
.bank-count { font-size: 24rpx; color: var(--sr-text-2); }
.current-badge, .language-badge { border-radius: 10rpx; font-size: 21rpx; }
.action-text { padding: 18rpx 0 18rpx 20rpx; font-size: 24rpx; }
.remote-search { background: var(--sr-card); border: 1rpx solid var(--sr-border); border-radius: 16rpx; height: 84rpx; }

</style>