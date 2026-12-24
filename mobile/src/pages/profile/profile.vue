<template>
  <view class="profile-container sr-page" :class="themeClass">
    <AppBackground />
    <view class="profile-header">
      <view class="name-line" hover-class="press" :hover-stay-time="120" @click="editUsername">
        <text class="username">{{ displayUsername }}</text>
        <text class="edit-mark">编辑</text>
      </view>
      <text class="streak-line">已连续学习 {{ signinStore.streakDays }} 天</text>
    </view>

    <view v-for="section in menuSections" :key="section.title" class="menu-group">
      <text class="sr-section-title group-title">{{ section.title }}</text>
      <view class="sr-surface menu-list">
        <template v-for="item in section.items" :key="item.key">
          <button v-if="item.share" class="menu-row menu-button" open-type="share" hover-class="sr-row-hover" :hover-stay-time="120">
            <text class="menu-text">{{ item.label }}</text>
          </button>
          <button v-else-if="item.feedback" class="menu-row menu-button" open-type="feedback" hover-class="sr-row-hover" :hover-stay-time="120">
            <text class="menu-text">{{ item.label }}</text>
          </button>
          <view v-else class="menu-row" hover-class="sr-row-hover" :hover-stay-time="120" @click="item.action">
            <text class="menu-text">{{ item.label }}</text>
            <view class="menu-right">
              <text v-if="item.value" class="menu-value">{{ item.value }}</text>
              <text class="menu-arrow">›</text>
            </view>
          </view>
        </template>
      </view>
    </view>

    <view class="danger-card sr-surface" hover-class="sr-row-hover" :hover-stay-time="120" @click="clearData">
      <text class="danger-text">清空学习数据</text>
    </view>

    <view v-if="showRemindModal" class="popup-overlay" @click="showRemindModal = false">
      <view class="popup-content sr-surface" @click.stop>
        <text class="popup-title">复习提醒</text>
        <view class="remind-desc">
          <text class="remind-item">微信工具类小程序只能使用「一次性订阅消息」：每次授权可接收一条提醒，不能自动每天无限推送。</text>
          <text class="remind-item">首页今日任务始终是主要提醒方式；订阅消息仅作辅助。</text>
          <text v-if="subscribeRecord.times > 0" class="remind-item">已授权 {{ subscribeRecord.times }} 次{{ lastSubscribeText }}。</text>
          <text v-if="subscribeStatusText" class="remind-item">最近授权结果：{{ subscribeStatusText }}</text>
        </view>
        <!-- #ifdef MP-WEIXIN -->
        <view class="popup-actions">
          <button class="btn-cancel" @click="showRemindModal = false">取消</button>
          <button class="btn-confirm" @click="enableRemind">开启提醒</button>
        </view>
        <!-- #endif -->
        <!-- #ifndef MP-WEIXIN -->
        <button class="btn-confirm full-btn" @click="showRemindModal = false">知道了</button>
        <!-- #endif -->
      </view>
    </view>
      <view v-if="showPaletteModal" class="palette-overlay" @click="showPaletteModal = false" @touchmove.stop.prevent>
      <view class="palette-sheet sr-surface" @click.stop>
        <view class="sheet-head">
          <view><text class="sheet-title">主题配色</text><text class="sheet-sub">配色与深色模式独立组合，专注模式也会同步</text></view>
          <button class="sheet-close" aria-label="关闭" @click="showPaletteModal = false">×</button>
        </view>
        <view class="palette-grid">
          <view
            v-for="item in theme.paletteOptions"
            :key="item.id"
            class="palette-option"
            :class="{ active: theme.palette === item.id }"
            hover-class="press"
            :hover-stay-time="120"
            @click="choosePalette(item.id)"
          >
            <view class="mini-preview" :style="{ backgroundColor: item.light.bg, borderColor: item.light.border }">
              <view class="mini-hero" :style="{ backgroundColor: item.light.primary }">
                <view class="mini-btn" :style="{ backgroundColor: item.light.card }"></view>
              </view>
              <view class="mini-card" :style="{ backgroundColor: item.light.card }">
                <view class="mini-dot" :style="{ backgroundColor: item.light.accent }"></view>
              </view>
            </view>
            <view class="option-name-line">
              <text class="option-name">{{ item.name }}</text>
              <text v-if="theme.palette === item.id" class="selected-mark">当前</text>
            </view>
            <text class="option-desc">{{ item.desc }}</text>
          </view>
        </view>
        <button class="done-btn" @click="showPaletteModal = false">完成预览</button>
      </view>
    </view>
</view>
</template>

<script setup lang="ts">
import { ref, computed } from 'vue'
import { onShow, onShareAppMessage } from '@dcloudio/uni-app'
import { getZhEntryMode, setZhEntryMode } from '@/utils/zh-entry'
import { useMobileWords } from '@/stores/useMobileWords'
import { DANGER_CONFIRM_COLOR } from '@/utils/ui-colors'
import { askImportTargetBank } from '@/utils/wordbank-import-target'
import { useUserProfile } from '@/stores/useUserProfile'
import { useAchievements } from '@/stores/useAchievements'
import { useSignin } from '@/stores/useSignin'
import { loadDailyGoal, saveDailyGoal, DAILY_GOAL_OPTIONS } from '@/utils/daily-goal'
import { getMemoryFirmness, setMemoryFirmness, type MemoryFirmness } from '@/utils/memory-firmness'
import { useTheme, type ThemeMode } from '@/stores/useTheme'
import type { ThemePaletteId } from '@/utils/theme-palettes'
import { getSubscribeRecord, recordSubscribeOutcome, getSubscribeTemplateId, parseSubscribeResult, isSubscribeMessageSupported, syncSubscribeToServer, type SubscribeRecord } from '@/utils/subscribe-remind'
import { trackEvent } from '@/utils/stats'
import { countDisabledModules } from '@/utils/module-visibility'
import manifest from '../../manifest.json'

const wordsStore = useMobileWords()
const userProfile = useUserProfile()
const achievementStore = useAchievements()
const signinStore = useSignin()
const theme = useTheme()

const displayUsername = computed(() => userProfile.username || '慢记用户')
const dailyGoal = ref(loadDailyGoal())
const firmness = ref<MemoryFirmness>(getMemoryFirmness())
const zhEntryMode = ref(getZhEntryMode())
const disabledModuleCount = ref(0)

const dailyGoalText = computed(() => `${dailyGoal.value} 词`)
const firmnessText = computed(() => firmness.value)
const themeText = computed(() => theme.modeText)
const paletteText = computed(() => theme.paletteName)
const showPaletteModal = ref(false)
const zhEntryText = computed(() => zhEntryMode.value === 'zh2en' ? '译为英文主词' : '保留中文主词')
const achievementText = computed(() => `${achievementStore.unlockedCount}/${achievementStore.totalCount}`)

onShow(() => {
  achievementStore.load()
  void achievementStore.checkNow().catch(() => {})
  signinStore.refreshToday()
  dailyGoal.value = loadDailyGoal()
  firmness.value = getMemoryFirmness()
  zhEntryMode.value = getZhEntryMode()
  disabledModuleCount.value = countDisabledModules()
})

const editUsername = () => {
  uni.showModal({
    title: '设置用户名',
    content: userProfile.username,
    editable: true,
    placeholderText: '输入用户名，留空恢复默认',
    success: (res) => {
      if (!res.confirm) return
      userProfile.setUsername(res.content || '')
      uni.showToast({ title: userProfile.username ? '已保存' : '已恢复默认用户名', icon: 'none' })
    },
  })
}

const showDailyGoalPicker = () => {
  uni.showActionSheet({
    itemList: DAILY_GOAL_OPTIONS.map((n) => `${n} 词`),
    success: (res) => {
      const goal = DAILY_GOAL_OPTIONS[res.tapIndex]
      if (!goal) return
      dailyGoal.value = goal
      saveDailyGoal(goal)
    },
  })
}

const FIRMNESS_OPTIONS: MemoryFirmness[] = ['正常', '较强', '极强']
const showFirmnessPicker = () => {
  uni.showActionSheet({
    itemList: ['正常（答对 +1 级）', '较强（答对 +2 级）', '极强（答对 +3 级）'],
    success: (res) => {
      const value = FIRMNESS_OPTIONS[res.tapIndex]
      if (!value) return
      setMemoryFirmness(value)
      firmness.value = value
    },
  })
}

function choosePalette(id: ThemePaletteId) {
  theme.setPalette(id)
}

const showThemePicker = () => {
  const modes: ThemeMode[] = ['system', 'light', 'dark']
  uni.showActionSheet({
    itemList: ['跟随系统', '浅色', '深色'],
    success: (res) => {
      const mode = modes[res.tapIndex]
      if (mode && mode !== theme.mode) theme.setMode(mode)
    },
  })
}

function showZhEntryMode() {
  uni.showActionSheet({
    itemList: ['译为英文主词（推荐）', '保留中文主词'],
    success: (res) => {
      const mode = res.tapIndex === 1 ? 'keep-zh' : 'zh2en'
      setZhEntryMode(mode)
      zhEntryMode.value = mode
    },
  })
}

function goSettings(tab: 'translate' | 'ai') {
  uni.navigateTo({ url: `/pages/settings/translation?tab=${tab}` })
}

function goSyncPage() { uni.navigateTo({ url: '/subPackages/pages-tools/sync/sync' }) }
function goAchievements() { uni.navigateTo({ url: '/subPackages/pages-data/signin/signin' }) }

function exportData() {
  const data = wordsStore.exportWords()
  uni.setClipboardData({
    data: JSON.stringify(data),
    success: () => uni.showToast({ title: '导出数据已复制到剪贴板', icon: 'none' }),
    fail: () => uni.showToast({ title: '导出失败，数据过大或剪贴板不可用', icon: 'none' }),
  })
}

function importData() {
  uni.showModal({
    title: '导入数据',
    content: '请粘贴之前导出的单词数据',
    editable: true,
    success: async (res) => {
      if (!res.confirm || !res.content) return
      let data: unknown
      try { data = JSON.parse(res.content) } catch {
        uni.showToast({ title: '数据格式错误', icon: 'none' })
        return
      }
      if (!Array.isArray(data) || data.length === 0) {
        uni.showToast({ title: '数据格式错误', icon: 'none' })
        return
      }
      const targetBankId = await askImportTargetBank('导入的单词')
      if (!targetBankId) return
      const result = await wordsStore.importWords(data, targetBankId)
      uni.showToast({ title: result.success ? '导入成功' : (result.message || '导入失败'), icon: result.success ? 'success' : 'none' })
    },
  })
}

function clearData() {
  const bankName = wordsStore.getBankById(wordsStore.currentBankId)?.name || '当前词库'
  uni.showActionSheet({
    itemList: [`清空「${bankName}」`, '清空所有词库'],
    success: (res) => {
      const content = res.tapIndex === 0 ? `清空「${bankName}」中的所有单词？` : '清空所有词库中的所有单词？此操作不可恢复。'
      uni.showModal({
        title: '确认清空',
        content,
        confirmColor: DANGER_CONFIRM_COLOR,
        success: async (confirmRes) => {
          if (!confirmRes.confirm) return
          if (res.tapIndex === 0) await wordsStore.clearBankWords(wordsStore.currentBankId)
          else for (const bank of wordsStore.bankList) await wordsStore.clearBankWords(bank.id)
          uni.showToast({ title: '已清空', icon: 'success' })
        },
      })
    },
  })
}

const showRemindModal = ref(false)
const subscribeRecord = ref<SubscribeRecord>({ times: 0, lastTime: 0, lastStatus: '', rejectTimes: 0 })
const subscribeTemplateId = ref(getSubscribeTemplateId())
const lastSubscribeText = computed(() => subscribeRecord.value.lastTime ? ` · 最近 ${new Date(subscribeRecord.value.lastTime).toLocaleDateString()}` : '')
const subscribeStatusText = computed(() => {
  const status = subscribeRecord.value.lastStatus
  return ({ accept: '已接受', reject: '已拒绝', ban: '订阅能力受限', expired: '授权已过期', unknown: '结果未知' } as Record<string, string>)[status] || ''
})

const showRemind = () => {
  trackEvent('reminder', 'click')
  subscribeRecord.value = getSubscribeRecord()
  subscribeTemplateId.value = getSubscribeTemplateId()
  showRemindModal.value = true
}

const enableRemind = () => {
  if (!isSubscribeMessageSupported()) {
    uni.showToast({ title: '当前平台不支持订阅消息', icon: 'none' })
    return
  }
  const tmplId = subscribeTemplateId.value
  uni.requestSubscribeMessage({
    tmplIds: [tmplId],
    success: async (res) => {
      const result = parseSubscribeResult(res as unknown as Record<string, unknown>, tmplId)
      subscribeRecord.value = recordSubscribeOutcome(result)
      showRemindModal.value = false
      if (result === 'accept' && await syncSubscribeToServer()) {
        uni.showToast({ title: '提醒已开启', icon: 'success' })
      } else if (result === 'accept') {
        uni.showModal({ title: '提醒暂未生效', content: '授权成功，但提醒服务暂时不可用，请稍后再试。', showCancel: false })
      } else if (result === 'reject') {
        uni.showModal({ title: '已拒绝授权', content: '可到右上角「···」→ 设置 → 订阅消息中重新开启。', showCancel: false })
      } else {
        uni.showToast({ title: '授权未完成', icon: 'none' })
      }
    },
    fail: () => uni.showToast({ title: '授权未完成', icon: 'none' }),
  })
}

function runningEnv(): string {
  try {
    // #ifdef MP-WEIXIN
    const mp = (wx as any).getAccountInfoSync?.()?.miniProgram || {}
    const env = mp.envVersion || 'develop'
    return ({ develop: '开发版', trial: '体验版', release: '线上版' } as Record<string, string>)[env] || env
    // #endif
  } catch { /* ignore */ }
  return '开发版'
}

const showAbout = () => {
  uni.showModal({
    title: '关于慢记',
    content: `慢记 v${manifest.versionName} · ${runningEnv()}\n\n本地优先的全能记忆工具，支持单词、文本、数字、字母与记忆宫殿训练。\n不提供课程、教学或培训服务。`,
    showCancel: false,
  })
}

const showPrivacyContract = () => {
  // #ifdef MP-WEIXIN
  try {
    uni.openPrivacyContract({
      fail: () => { uni.showToast({ title: '隐私协议加载失败，请稍后重试', icon: 'none' }) },
    })
  } catch {
    uni.showToast({ title: '当前微信版本不支持打开隐私协议', icon: 'none' })
  }
  // #endif
  // #ifndef MP-WEIXIN
  uni.showModal({
    title: '隐私说明',
    content: '慢记学习数据默认保存在本机；同步、翻译与 OCR 仅在你主动使用时传输对应内容，不收集通讯录、精确位置等信息。',
    showCancel: false,
  })
  // #endif
}

interface MenuItem { key: string; label: string; value?: string; action?: () => void; share?: boolean; feedback?: boolean }

const menuSections = computed<Array<{ title: string; items: MenuItem[] }>>(() => {
  const preferenceItems: MenuItem[] = [
    { key: 'goal', label: '每日单词目标', value: dailyGoalText.value, action: showDailyGoalPicker },
    { key: 'firmness', label: '记忆牢固度', value: firmnessText.value, action: showFirmnessPicker },
    { key: 'zh', label: '中文加词', value: zhEntryText.value, action: showZhEntryMode },
    { key: 'remind', label: '复习提醒', action: showRemind },
    { key: 'modules', label: '功能管理', value: disabledModuleCount.value > 0 ? `已隐藏 ${disabledModuleCount.value} 项` : '全部开启', action: () => uni.navigateTo({ url: '/pages/settings/modules' }) },
  ]
  const dataItems: MenuItem[] = [
    { key: 'sync', label: '数据同步', action: goSyncPage },
    { key: 'export', label: '导出数据', action: exportData },
    { key: 'import', label: '导入数据', action: importData },
    { key: 'achievement', label: '我的成就', value: achievementText.value, action: goAchievements },
    { key: 'share', label: '分享小程序', share: true },
    { key: 'about', label: '关于', action: showAbout },
    { key: 'privacy', label: '隐私政策', action: showPrivacyContract },
  ]
  // #ifdef MP-WEIXIN
  dataItems.splice(5, 0, { key: 'feedback', label: '意见反馈', feedback: true })
  // #endif
  return [
    { title: '学习偏好', items: preferenceItems },
    { title: '外观', items: [
      { key: 'palette', label: '主题配色', value: paletteText.value, action: () => { showPaletteModal.value = true } },
      { key: 'theme', label: '深色模式', value: themeText.value, action: showThemePicker },
    ] },
    { title: '翻译与模型', items: [
      { key: 'translate', label: '翻译引擎与密钥', action: () => goSettings('translate') },
      { key: 'ai-model', label: 'AI 模型与数据授权', action: () => goSettings('ai') },
    ] },
    { title: '数据与支持', items: dataItems },
  ]
})

onShareAppMessage(() => ({ title: '慢记 · 把想记住的内容，慢慢记住', path: '/pages/index/index' }))
</script>

<style scoped>
.profile-container { padding-top: 24rpx; }
.profile-header { padding: 28rpx 8rpx 36rpx; }
.name-line { display: inline-flex; align-items: center; gap: 20rpx; min-height: 80rpx; }
.username { font-size: 42rpx; font-weight: 600; color: var(--sr-text); }
.edit-mark { font-size: 24rpx; color: var(--sr-primary); }
.streak-line { display: block; margin-top: 10rpx; font-size: 25rpx; color: var(--sr-text-2); }
.press { opacity: .75; }
.menu-group { margin-bottom: 28rpx; }
.group-title { margin: 0 6rpx 14rpx; font-size: 26rpx; color: var(--sr-text-2); }
.menu-list { padding: 0 26rpx; }
.menu-row { min-height: 96rpx; box-sizing: border-box; display: flex; align-items: center; justify-content: space-between; padding: 22rpx 0; border-bottom: 1rpx solid var(--sr-border); border-radius: 10rpx; }
.menu-row:last-child { border-bottom: 0; }
.menu-button { width: 100%; margin: 0; background: transparent; text-align: left; line-height: normal; font-size: inherit; }
.menu-button::after { border: none; }
.menu-text { font-size: 29rpx; color: var(--sr-text); }
.menu-right { display: flex; align-items: center; gap: 12rpx; }
.menu-value { font-size: 25rpx; color: var(--sr-text-2); }
.menu-arrow { font-size: 32rpx; color: var(--sr-text-3); font-weight: 300; }
.danger-card { min-height: 96rpx; padding: 0 26rpx; display: flex; align-items: center; justify-content: center; }
.danger-text { font-size: 27rpx; color: #b4554b; }
.popup-overlay { position: fixed; inset: 0; z-index: 1000; background: var(--sr-mask); display: flex; align-items: center; justify-content: center; padding: 34rpx; }
.popup-content { width: 100%; max-width: 620rpx; padding: 36rpx 30rpx; }
.popup-title { display: block; text-align: center; font-size: 32rpx; font-weight: 600; color: var(--sr-text); margin-bottom: 24rpx; }
.remind-desc { display: flex; flex-direction: column; gap: 14rpx; }
.remind-item { font-size: 25rpx; line-height: 1.6; color: var(--sr-text-2); }
.popup-actions { display: flex; gap: 18rpx; margin-top: 30rpx; }
.btn-cancel, .btn-confirm { flex: 1; margin: 0; height: 86rpx; line-height: 86rpx; border-radius: 18rpx; font-size: 27rpx; }
.btn-cancel { background: var(--sr-card-2); color: var(--sr-text); }
.btn-confirm { background: var(--sr-primary); color: var(--sr-on-primary); }
.full-btn { width: 100%; margin-top: 30rpx; }

.palette-overlay { position: fixed; inset: 0; z-index: 1200; background: var(--sr-mask); display: flex; align-items: center; justify-content: center; padding: 24rpx 28rpx 150rpx; box-sizing: border-box; }
.palette-sheet { width: 100%; max-height: 80vh; overflow-y: auto; border-radius: 28rpx; padding: 28rpx 26rpx 26rpx; box-sizing: border-box; background: var(--sr-card); }
.sheet-head { display: flex; align-items: flex-start; justify-content: space-between; margin-bottom: 24rpx; }
.sheet-title { display: block; font-size: 34rpx; font-weight: 600; color: var(--sr-text); }
.sheet-sub { display: block; margin-top: 8rpx; font-size: 23rpx; color: var(--sr-text-2); }
.sheet-close { width: 76rpx; height: 76rpx; line-height: 72rpx; padding: 0; margin: 0; border-radius: 50%; background: var(--sr-card-2); color: var(--sr-text-2); font-size: 34rpx; }
.sheet-close::after { border: none; }
.palette-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 20rpx; }
.palette-option { padding: 18rpx; border-radius: 22rpx; background: var(--sr-bg); border: 2rpx solid var(--sr-border); box-sizing: border-box; }
.palette-option.active { border-color: var(--sr-primary); background: var(--sr-primary-bg); }
.mini-preview { height: 150rpx; border-radius: 16rpx; padding: 14rpx; box-sizing: border-box; border: 1rpx solid; overflow: hidden; }
.mini-hero { height: 74rpx; border-radius: 12rpx; padding: 14rpx; box-sizing: border-box; }
.mini-btn { width: 70%; height: 20rpx; border-radius: 8rpx; }
.mini-card { margin-top: 10rpx; height: 38rpx; border-radius: 10rpx; padding: 9rpx 12rpx; box-sizing: border-box; }
.mini-dot { width: 20rpx; height: 20rpx; border-radius: 50%; }
.option-name-line { display: flex; align-items: center; justify-content: space-between; margin-top: 16rpx; }
.option-name { font-size: 28rpx; font-weight: 600; color: var(--sr-text); }
.selected-mark { font-size: 21rpx; color: var(--sr-primary); background: var(--sr-primary-bg); border-radius: 10rpx; padding: 3rpx 10rpx; }
.option-desc { display: block; margin-top: 8rpx; font-size: 22rpx; color: var(--sr-text-2); line-height: 1.45; min-height: 64rpx; }
.done-btn { margin: 28rpx 0 0; width: 100%; height: 88rpx; line-height: 88rpx; border-radius: 20rpx; background: var(--sr-primary); color: var(--sr-on-primary); font-size: 28rpx; }
.done-btn::after { border: none; }
</style>