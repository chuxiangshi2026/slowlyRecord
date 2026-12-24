<template>
  <view class="focus-page" :class="themeClass">
    <!-- 顶栏（右距/顶距按微信胶囊位置动态避让，防止设置按钮被胶囊盖住） -->
    <view class="top-bar" :style="topBarStyle">
      <text class="exit-btn" @click="exitFocus">✕ 退出</text>
      <text class="progress-text" v-if="wordList.length > 0">{{ currentIndex + 1 }} / {{ wordList.length }}</text>
      <text class="settings-btn" @click="showSettings = !showSettings">⚙ 设置</text>
    </view>

    <!-- 模式快捷切换：不用进设置即可在标准/拼写/听写/听词间切换 -->
    <view class="mode-bar">
      <view
        v-for="m in modeOptions"
        :key="m.value"
        class="mode-pill"
        :class="{ on: settings.mode === m.value }"
        @click="setMode(m.value)"
      >{{ m.label }}</view>
    </view>

    <!-- 设置面板 -->
    <view v-if="showSettings" class="settings-panel">
      <view class="setting-row">
        <text class="setting-label">模式</text>
        <view class="setting-chips">
          <view
            v-for="m in modeOptions"
            :key="m.value"
            class="chip"
            :class="{ on: settings.mode === m.value }"
            @click="setMode(m.value)"
          >
            <text>{{ m.label }}</text>
          </view>
        </view>
      </view>
      <view class="setting-row">
        <text class="setting-label">顺序</text>
        <view class="setting-chips">
          <view
            v-for="o in FOCUS_ORDERS"
            :key="o.value"
            class="chip"
            :class="{ on: settings.order === o.value }"
            @click="setOrder(o.value)"
          >
            <text>{{ o.label }}</text>
          </view>
        </view>
      </view>
      <view class="setting-row">
        <text class="setting-label">自动翻页</text>
        <view class="setting-chips">
          <view
            v-for="opt in intervalOptions"
            :key="opt.value"
            class="chip"
            :class="{ on: settings.intervalSec === opt.value }"
            @click="setIntervalSec(opt.value)"
          >
            <text>{{ opt.label }}</text>
          </view>
        </view>
      </view>
      <view class="setting-row">
        <text class="setting-label">自动发音</text>
        <view class="setting-chips">
          <view class="chip" :class="{ on: settings.autoPlay }" @click="toggleAutoPlay">
            <text>{{ settings.autoPlay ? '开' : '关' }}</text>
          </view>
        </view>
      </view>
      <view class="setting-row">
        <text class="setting-label">自动记住</text>
        <view class="setting-chips">
          <view class="chip" :class="{ on: settings.autoMark }" @click="toggleAutoMark">
            <text>{{ settings.autoMark ? '开' : '关' }}</text>
          </view>
        </view>
      </view>
      <view class="setting-row">
        <text class="setting-label">发音遍数</text>
        <view class="setting-chips">
          <view
            v-for="n in repeatOptions"
            :key="n"
            class="chip"
            :class="{ on: settings.repeatCount === n }"
            @click="setRepeatCount(n)"
          >
            <text>{{ n }}遍</text>
          </view>
        </view>
      </view>
      <view class="setting-row">
        <text class="setting-label">语速</text>
        <view class="setting-chips">
          <view
            v-for="opt in speechRateOptions"
            :key="opt.value"
            class="chip"
            :class="{ on: settings.speechRate === opt.value }"
            @click="setSpeechRate(opt.value)"
          >
            <text>{{ opt.label }}</text>
          </view>
        </view>
      </view>
      <view class="setting-row">
        <text class="setting-label">盲操作</text>
        <view class="setting-chips">
          <view class="chip" :class="{ on: settings.tapMark }" @click="toggleTapMark">
            <text>双击记住 / 长按永久</text>
          </view>
          <view class="chip" :class="{ on: settings.shakeMark }" @click="toggleShakeMark">
            <text>摇一摇记住</text>
          </view>
        </view>
      </view>
      <!-- 词间停顿：仅听词模式使用，与「自动翻页」相互独立 -->
      <view v-if="settings.mode === 'listen'" class="setting-row">
        <text class="setting-label">词间停顿</text>
        <view class="setting-chips">
          <view
            v-for="opt in listenPauseOptions"
            :key="opt.value"
            class="chip"
            :class="{ on: settings.listenPauseSec === opt.value }"
            @click="setListenPauseSec(opt.value)"
          >
            <text>{{ opt.label }}</text>
          </view>
        </view>
      </view>
      <!-- 读释义：单词（含重播）读完接着读中文释义，闭眼/锁屏也能跟上词义 -->
      <view v-if="settings.mode === 'listen'" class="setting-row">
        <text class="setting-label">读释义</text>
        <view class="setting-chips">
          <view class="chip" :class="{ on: settings.readMeaning }" @click="toggleReadMeaning">
            <text>{{ settings.readMeaning ? '开' : '关' }}</text>
          </view>
        </view>
      </view>
      <!-- 锁屏显示释义：控制中心/锁屏媒体面板的副标题显示中文；关闭时显示「慢记专注」 -->
      <view v-if="settings.mode === 'listen'" class="setting-row">
        <text class="setting-label">锁屏显示释义</text>
        <view class="setting-chips">
          <view class="chip" :class="{ on: settings.lockScreenMeaning }" @click="toggleLockScreenMeaning">
            <text>{{ settings.lockScreenMeaning ? '开' : '关' }}</text>
          </view>
        </view>
      </view>
      <text class="settings-hint">{{ scopeHintText }}</text>
    </view>

    <!-- 空状态 -->
    <view v-if="wordList.length === 0" class="empty-state">
      <text class="empty-icon">🌙</text>
      <text class="empty-text">{{ hasBankWords ? '当前词库暂时没有待复习单词' : '当前词库还没有单词' }}</text>
      <text class="empty-hint">{{ hasBankWords ? '可以直接练习本词库全部单词' : '先添加或导入单词后再来专注' }}</text>
      <button v-if="hasBankWords" class="btn-exit primary-empty" @click="startAllBankWords">练习本词库全部单词</button>
      <button v-else class="btn-exit primary-empty" @click="goAddWord">去添加单词</button>
      <button class="btn-exit" @click="exitFocus">返回</button>
    </view>

    <!-- 标准模式：逐词轮播（释义直接显示，无需点击揭示） -->
    <view v-else-if="settings.mode === 'standard' && currentWord" class="stage">
      <view class="word-stage" @click="onStageTap" @touchstart="onStageTouchStart" @touchend="onStageTouchEnd" @touchcancel="onStageTouchCancel">
        <text class="focus-word">{{ currentWord.word }}</text>
        <text v-if="currentWord.phonetic" class="focus-phonetic">{{ currentWord.phonetic }}</text>
        <text class="focus-meaning">{{ currentWord.meaning || '暂无释义' }}</text>
        <text v-if="currentWord.example" class="focus-example">{{ currentWord.example }}</text>
      </view>
      <view class="action-row">
        <button class="btn-forget" @click="markCurrent(false)">没记住</button>
        <button class="btn-play" @click.stop="playCurrent(true)">🔊</button>
        <button class="btn-remember" @click="markCurrent(true)">记住了</button>
      </view>
    </view>

    <!-- 连播听词模式：自动连续播放单词发音，屏幕大字显示释义 -->
    <view v-else-if="settings.mode === 'listen' && currentWord" class="stage">
      <view class="word-stage" @click="onStageTap" @touchstart="onStageTouchStart" @touchend="onStageTouchEnd" @touchcancel="onStageTouchCancel">
        <text class="listen-state">{{ listenPlaying ? '🔊 连播中' : '⏸ 已暂停' }}</text>
        <text class="focus-word">{{ currentWord.word }}</text>
        <text v-if="currentWord.phonetic" class="focus-phonetic">{{ currentWord.phonetic }}</text>
        <text class="focus-meaning">{{ currentWord.meaning || '暂无释义' }}</text>
        <text v-if="currentWord.example" class="focus-example">{{ currentWord.example }}</text>
        <text class="listen-hint">{{ listenHint }}</text>
      </view>
      <view class="listen-controls">
        <button class="listen-btn" @click="listenPrev">⏮</button>
        <button class="listen-btn main" @click="toggleListenPlay">{{ listenPlaying ? '⏸' : '▶' }}</button>
        <button class="listen-btn" @click="listenNext">⏭</button>
      </view>
    </view>

    <!-- 拼写/听写模式 -->
    <view v-else-if="currentWord" class="stage">
      <view class="word-stage">
        <!-- 提示区 -->
        <template v-if="settings.mode === 'spelling'">
          <text class="focus-meaning prompt">{{ currentWord.meaning || '（无释义提示）' }}</text>
          <text v-if="currentWord.phonetic" class="focus-phonetic">{{ currentWord.phonetic }}</text>
        </template>
        <template v-else>
          <view class="audio-trigger" @click="playCurrent(true)">
            <text class="audio-icon">🔊</text>
            <text class="audio-text">{{ played ? '再听一遍' : '点击播放' }}</text>
          </view>
        </template>

        <!-- 作答区 -->
        <template v-if="!checked">
          <input
            class="spell-input"
            v-model="userInput"
            :focus="inputFocus"
            placeholder="输入单词后回车"
            confirm-type="done"
            @confirm="checkAnswer"
          />
          <button class="btn-check" @click="checkAnswer">确定</button>
        </template>

        <!-- 判定结果 -->
        <template v-else>
          <text class="result-icon" :class="{ ok: isCorrect }">{{ isCorrect ? '✓' : '✗' }}</text>
          <text class="focus-word answer">{{ currentWord.word }}</text>
          <text v-if="!isCorrect" class="wrong-input">你的答案：{{ userInput || '（空）' }}</text>
          <button class="btn-next" @click="nextWord">下一个</button>
        </template>
      </view>
    </view>

    <!-- 盲操作轻反馈：双击/摇一摇标记记住（不用 toast，避免连点排队） -->
    <view v-if="markFlash" class="mark-flash">
      <text>✓ 已记住</text>
    </view>

    <!-- 完成弹层 -->
    <view v-if="showComplete" class="complete-overlay">
      <view class="complete-card">
        <text class="complete-icon">🌙</text>
        <text class="complete-title">本轮完成</text>
        <view class="complete-stats">
          <view class="stat">
            <text class="stat-value">{{ wordList.length }}</text>
            <text class="stat-label">过词</text>
          </view>
          <view class="stat">
            <text class="stat-value ok">{{ rememberCount }}</text>
            <text class="stat-label">记住</text>
          </view>
          <view class="stat">
            <text class="stat-value bad">{{ forgetCount }}</text>
            <text class="stat-label">忘记</text>
          </view>
          <view class="stat">
            <text class="stat-value skip">{{ skipCount }}</text>
            <text class="stat-label">跳过</text>
          </view>
        </view>
        <button class="btn-restart" @click="restart">再来一轮</button>
        <button class="btn-exit wide" @click="exitFocus">退出专注</button>
      </view>
    </view>
  </view>
</template>

<script setup lang="ts">
import { ref, computed, onMounted, nextTick, watch } from 'vue'
import { onHide, onLoad, onShow, onUnload } from '@dcloudio/uni-app'
import { useMobileWords, type MobileWord } from '@/stores/useMobileWords'
import { useTheme } from '@/stores/useTheme'
import { getTtsAdapter } from '@/adapters/index'
import { speakWord, stopSpeaking, prefetchWords } from '@/utils/word-audio'
import { ListenPlayer } from './listen-play'
import { BackgroundWordPlayer } from './bg-audio-player'
import { normalizeForCompare } from '@/utils/language'
import { buildChineseAudioUrls, splitChineseSpeechText } from '@/utils/youdao-tts'
import { saveSession, loadSession, clearSession } from './focus-session'
import { applyFocusOrder, isFocusOrder, FOCUS_ORDERS, type FocusOrder } from './focus-order'
import { isStageDoubleTap, isStageLongPress, STAGE_DOUBLE_TAP_MS, STAGE_LONG_PRESS_MS } from './focus-tap'

const wordsStore = useMobileWords()
const { themeClass } = useTheme()

// ========== 设置（持久化到 slowlyrecord-focus-settings） ==========
const SETTINGS_KEY = 'slowlyrecord-focus-settings'

type FocusMode = 'standard' | 'spelling' | 'dictation' | 'listen'

interface FocusSettings {
  mode: FocusMode
  order: FocusOrder       // 取词顺序：默认 / 随机 / 薄弱优先 / 字母序
  intervalSec: number     // 标准模式自动翻页间隔，0 = 手动
  listenPauseSec: number  // 听词模式词间停顿（秒）
  autoPlay: boolean       // 自动发音
  autoMark: boolean       // 自动切词（自动翻页/自动发音推进/连播）时记为「记住了」
  repeatCount: number     // 每词发音遍数
  speechRate: number      // 发音语速（0.5–2.0）
  readMeaning: boolean    // 听词模式：单词播完后读中文释义
  lockScreenMeaning: boolean // 听词模式：锁屏/控制中心副标题显示中文释义（默认显示，关闭时显示「慢记专注」）
  tapMark: boolean        // 双击屏幕 = 记住（盲操作）
  shakeMark: boolean      // 摇一摇 = 记住（盲操作）
  lockScreenMetaVersion?: number // 锁屏元数据迁移标记
}

const modeOptions: { value: FocusMode; label: string }[] = [
  { value: 'standard', label: '标准' },
  { value: 'spelling', label: '拼写' },
  { value: 'dictation', label: '听写' },
  { value: 'listen', label: '听词' }
]

const intervalOptions = [
  { value: 0, label: '手动' },
  { value: 5, label: '5s' },
  { value: 10, label: '10s' },
  { value: 20, label: '20s' },
  { value: 60, label: '60s' }
]

const listenPauseOptions = [
  { value: 1, label: '1s' },
  { value: 1.5, label: '1.5s' },
  { value: 2, label: '2s' },
  { value: 3, label: '3s' },
  { value: 5, label: '5s' }
]

// 发音遍数与语速档位（语速受微信 playbackRate 0.5–2.0 范围约束）
const repeatOptions = [1, 2, 3, 5, 10, 20]
const speechRateOptions = [
  { value: 0.5, label: '0.5x' },
  { value: 0.75, label: '0.75x' },
  { value: 1, label: '1x' },
  { value: 1.25, label: '1.25x' },
  { value: 1.5, label: '1.5x' },
  { value: 2, label: '2x' }
]

function loadSettings(): FocusSettings {
  try {
    const raw = uni.getStorageSync(SETTINGS_KEY)
    if (raw && typeof raw === 'object') {
      return {
        mode: ['standard', 'spelling', 'dictation', 'listen'].includes(raw.mode) ? raw.mode : 'standard',
        order: isFocusOrder(raw.order) ? raw.order : 'default',
        intervalSec: typeof raw.intervalSec === 'number' ? raw.intervalSec : 0,
        // 旧版本用 intervalSec 兼作听词停顿：无独立设置时沿用原秒数，否则取默认 1.5s
        listenPauseSec: typeof raw.listenPauseSec === 'number'
          ? raw.listenPauseSec
          : (typeof raw.intervalSec === 'number' && raw.intervalSec > 0 ? raw.intervalSec : 1.5),
        autoPlay: !!raw.autoPlay,
        autoMark: typeof raw.autoMark === 'boolean' ? raw.autoMark : true,
        repeatCount: typeof raw.repeatCount === 'number' && raw.repeatCount >= 1 ? Math.floor(raw.repeatCount) : 1,
        speechRate: typeof raw.speechRate === 'number' && raw.speechRate >= 0.5 && raw.speechRate <= 2 ? raw.speechRate : 1,
        readMeaning: typeof raw.readMeaning === 'boolean' ? raw.readMeaning : true,
        // 旧版默认关闭且副标题显示词库名：升级后一次性改为显示释义，之后尊重用户开关
        lockScreenMeaning: raw.lockScreenMetaVersion === 2
          ? (typeof raw.lockScreenMeaning === 'boolean' ? raw.lockScreenMeaning : true)
          : true,
        tapMark: typeof raw.tapMark === 'boolean' ? raw.tapMark : true,
        shakeMark: typeof raw.shakeMark === 'boolean' ? raw.shakeMark : true,
        lockScreenMetaVersion: 2
      }
    }
  } catch {}
  return { mode: 'standard', order: 'default', intervalSec: 0, listenPauseSec: 1.5, autoPlay: true, autoMark: true, repeatCount: 1, speechRate: 1, readMeaning: true, lockScreenMeaning: true, tapMark: true, shakeMark: true, lockScreenMetaVersion: 2 }
}

const settings = ref<FocusSettings>(loadSettings())
const showSettings = ref(false)

// 微信胶囊避让：自定义导航下胶囊浮在页面右上角，顶栏按胶囊实际位置留出顶部与右侧空间
const topBarStyle = ref({ paddingTop: '100rpx', paddingRight: '30rpx' })

function measureCapsule() {
  try {
    const rect = uni.getMenuButtonBoundingClientRect?.()
    const winW = uni.getWindowInfo?.().windowWidth || uni.getSystemInfoSync().windowWidth || 375
    if (rect && rect.left > 0 && winW > 0) {
      const toRpx = (px: number) => Math.round((px * 750) / winW)
      topBarStyle.value = {
        paddingTop: `${toRpx(rect.top)}rpx`,
        paddingRight: `${toRpx(winW - rect.left + 8)}rpx`
      }
    }
  } catch { /* 低版本基础库无胶囊 API，沿用默认间距 */ }
}

function persistSettings() {
  try {
    uni.setStorageSync(SETTINGS_KEY, settings.value)
  } catch (e) {
    console.error('保存专注模式设置失败:', e)
  }
}

function setMode(mode: FocusMode) {
  settings.value.mode = mode
  persistSettings()
  applyKeepScreenOn()
  resetWordState()
}

const usingAllWords = ref(false)
const hasBankWords = computed(() => wordsStore.words.length > 0)
const scopeHintText = computed(() =>
  `当前词库：${bankName.value} · ${usingAllWords.value ? '本词库全部' : '待复习'} ${wordList.value.length} 词`
)

/** 优先取待复习队列；无到期词但本词库有词时回退全词库，避免进入后面对空页 */
function buildRoundList(): MobileWord[] {
  const due = applyFocusOrder([...wordsStore.reviewWords], settings.value.order)
  if (due.length > 0) {
    usingAllWords.value = false
    return due
  }
  const all = applyFocusOrder([...wordsStore.words], settings.value.order)
  usingAllWords.value = all.length > 0
  return all
}

/** 按当前顺序设置重建词单并从头开始（首次进入/切换顺序/再来一轮共用）；无词返回 false */
function startFreshRound(): boolean {
  const list = buildRoundList()
  if (list.length === 0) return false
  clearSession()
  wordList.value = list
  currentIndex.value = 0
  rememberCount.value = 0
  forgetCount.value = 0
  skipCount.value = 0
  showComplete.value = false
  resetWordState()
  return true
}

function startAllBankWords() {
  const all = applyFocusOrder([...wordsStore.words], settings.value.order)
  if (all.length === 0) return
  clearSession()
  usingAllWords.value = true
  wordList.value = all
  currentIndex.value = 0
  rememberCount.value = 0
  forgetCount.value = 0
  skipCount.value = 0
  showComplete.value = false
  resetWordState()
}

function goAddWord() {
  uni.navigateTo({ url: '/subPackages/pages-tools/add-word/add-word' })
}

/** 切换取词顺序：旧队列顺序作废，按新顺序从头开始；随机档每点一次重洗一次 */
function setOrder(order: FocusOrder) {
  if (settings.value.order === order && order !== 'random') return
  settings.value.order = order
  persistSettings()
  if (startFreshRound()) {
    uni.showToast({ title: '已按新顺序开始', icon: 'none' })
  } else {
    // 本词库也没有词：只落设置，空状态照常显示
    wordList.value = []
    clearSession()
  }
}

/** 防熄屏只保到非听词模式：听词走后台音频，锁屏/息屏应可继续连播（常亮反而费电且挡住息屏听） */
function setScreenOnSafe(keepScreenOn: boolean) {
  try {
    const result = uni.setKeepScreenOn({ keepScreenOn, fail: () => {} }) as unknown
    if (result && typeof (result as Promise<unknown>).catch === 'function') {
      (result as Promise<unknown>).catch(() => {})
    }
  } catch { /* 浏览器/低版本不支持时忽略 */ }
}

function applyKeepScreenOn() {
  setScreenOnSafe(settings.value.mode !== 'listen')
}

function setIntervalSec(sec: number) {
  settings.value.intervalSec = sec
  persistSettings()
  scheduleAutoTimer()
}

function setListenPauseSec(sec: number) {
  settings.value.listenPauseSec = sec
  persistSettings()
  // 无需重启播放器：ListenPlayer 每次调度前都会重新读取停顿毫秒数
}

function setRepeatCount(count: number) {
  settings.value.repeatCount = count
  persistSettings()
}

function setSpeechRate(rate: number) {
  settings.value.speechRate = rate
  persistSettings()
}

function toggleAutoPlay() {
  settings.value.autoPlay = !settings.value.autoPlay
  persistSettings()
  if (settings.value.autoPlay) playCurrent()
}

function toggleAutoMark() {
  settings.value.autoMark = !settings.value.autoMark
  persistSettings()
}

function toggleTapMark() {
  settings.value.tapMark = !settings.value.tapMark
  persistSettings()
}

function toggleReadMeaning() {
  settings.value.readMeaning = !settings.value.readMeaning
  persistSettings()
}

function toggleLockScreenMeaning() {
  settings.value.lockScreenMeaning = !settings.value.lockScreenMeaning
  persistSettings()
  syncNowPlaying()
}

function toggleShakeMark() {
  settings.value.shakeMark = !settings.value.shakeMark
  persistSettings()
}

// ========== 会话状态 ==========
const wordList = ref<MobileWord[]>([])
const currentIndex = ref(0)
const showComplete = ref(false)
const rememberCount = ref(0)
const forgetCount = ref(0)
const skipCount = ref(0)

// 拼写/听写状态
const userInput = ref('')
const checked = ref(false)
const isCorrect = ref(false)
const inputFocus = ref(false)
const played = ref(false)

const currentWord = computed(() => wordList.value[currentIndex.value] || null)

const bankName = computed(() =>
  wordsStore.getBankById(wordsStore.currentBankId)?.name || '默认词库'
)

// ========== 自动翻页定时器 ==========
let autoTimer: ReturnType<typeof setTimeout> | null = null

function clearAutoTimer() {
  if (autoTimer) {
    clearTimeout(autoTimer)
    autoTimer = null
  }
}

/** 标准模式自动翻页：释义恒显示，到点直接切下一词；开启「自动记住」时按记住了记录 */
function scheduleAutoTimer() {
  clearAutoTimer()
  if (settings.value.mode !== 'standard' || settings.value.intervalSec <= 0) return
  if (!currentWord.value || showComplete.value) return
  autoTimer = setTimeout(() => {
    markAutoRemember()
    advance(settings.value.autoMark)
  }, settings.value.intervalSec * 1000)
}

/** 自动切词时按「记住了」记录：与手动按钮同一 SRS 口径 */
function markAutoRemember() {
  const word = currentWord.value
  if (!word || !settings.value.autoMark) return
  wordsStore.markAsRemembered(word.id)
  rememberCount.value++
}

// ========== 发音（全局统一入口：播前停旧音、代际防抢跑、预取下一词） ==========
function playCurrent(userInitiated = false, repeatLeft = settings.value.repeatCount, waitCache = userInitiated) {
  const word = currentWord.value
  if (!word?.word) return
  played.value = true
  const isLastRepeat = repeatLeft <= 1
  speakWord(word.word, {
    userInitiated,
    rate: settings.value.speechRate,
    // 重播/手动重发同一词时等待本词缓存落盘播本地文件，弱网下不再并发在线流媒体导致卡顿
    waitCache,
    // 口语句库词条优先播放预合成连读录音（含连读/弱读），失败回退在线 TTS
    speechBankId: word.speechBankId,
    // 还有重播遍数时不预取下一词（重播直接命中本次音频缓存）
    prefetchNext: isLastRepeat ? wordList.value[currentIndex.value + 1]?.word : undefined,
    prefetchNextSpeechBankId: wordList.value[currentIndex.value + 1]?.speechBankId,
    onEnded: () => {
      if (!isLastRepeat) {
        // 遍数未完：同词重播（切词/停止会作废旧代次，此回调不再触发）
        playCurrent(false, repeatLeft - 1, true)
      } else if (settings.value.autoPlay) {
        // 自动发音开启时，发音自然播完即切下一个并继续发音（自动连播）
        advanceByAudio()
      }
    }
  })
  // 再往后两个词也提前缓存（适配器按本地缓存去重），弱网连播不卡发音；重播遍数未完时先让出带宽
  if (isLastRepeat) prefetchWords(wordList.value.slice(currentIndex.value + 2, currentIndex.value + 4))
}

/** 发音播完自动推进：仅标准/听写模式生效，与「自动翻页」定时器相互独立，先到者生效 */
function advanceByAudio() {
  if (!settings.value.autoPlay || showComplete.value) return
  if (settings.value.mode !== 'standard' && settings.value.mode !== 'dictation') return
  // 拼写/听写模式发音只是题面，用户还没作答，不能替用户记「记住了」
  if (settings.value.mode === 'standard') markAutoRemember()
  clearAutoTimer()
  if (currentIndex.value < wordList.value.length - 1) {
    currentIndex.value++
    resetWordState()
  } else {
    showComplete.value = true
  }
}

// ========== 连播听词（微信端走 BackgroundAudioManager：锁屏/退后台仍可连播，锁屏与耳机按键控制上一/下一词；其他平台回退亮屏连播） ==========
let listenPlayer: ListenPlayer | null = null
const listenPlaying = ref(false)
/** 后台音频是否生效（决定听词页提示语与锁屏连播能力） */
const bgAudioActive = ref(false)
/** 单例后台播放器：BackgroundAudioManager 事件全局只能 on 一次，整个页面生命周期复用同一实例 */
let bgPlayer: BackgroundWordPlayer | null = null
/** 用户主动暂停（页面按钮/锁屏暂停）：回到前台不自动恢复 */
let listenUserPaused = false
/** 弱网/断网导致的自动暂停：不是用户意图，回到前台或网络恢复后要自动续播 */
let listenNetworkPaused = false
/** 系统侧停止（来电/闹钟/切后台被掐断，含 onAudioInterruptionBegin 系统打断）：非用户暂停时自动续播 */
let listenInterrupted = false
/** 非听词模式（标准/拼写/听写）当前词自动发音被系统打断：打断 end 后据此恢复当前词发音 */
let speechInterrupted = false
/** 系统打断后的延时自动续播定时器（打断 end 后稍作延迟再恢复，避免与系统音频会话争抢） */
let listenResumeTimer: ReturnType<typeof setTimeout> | null = null
/** 小程序当前是否处于后台：后台模式下听词连播取消无声期 setTimeout，直接在播完回调里接力下一首 */
let appInBackground = false

const listenHint = computed(() =>
  bgAudioActive.value
    ? '双击/摇一摇 = 记住'
    : '亮屏连播，锁屏/退后台会中断'
)

function getOrCreateBgPlayer(): BackgroundWordPlayer | null {
  if (bgPlayer) return bgPlayer.available ? bgPlayer : null
  if (!BackgroundWordPlayer.isSupported()) return null
  const player = new BackgroundWordPlayer(
    {
      // 锁屏/耳机「下一首」= 切到下一词，「上一首」= 回到上一词：纯导航，不做 SRS 判定
      onNext: () => listenNext(),
      onPrev: () => listenPrev(),
      onPlay: () => {
        // 连播已结束或已销毁后的残余 onPlay（旧音源迟到事件）不再修改播放状态，更不得把结束态置回播放中
        if (!listenPlayer || listenPlayer.isFinished) return
        // 锁屏/耳机按播放：连播链处于暂停时续播当前词（正常起播也会触发，此时 isPlaying 已为 true 不重复调度）
        listenUserPaused = false
        listenNetworkPaused = false
        listenInterrupted = false
        clearListenResume()
        if (!listenPlayer.isPlaying) listenPlayer.resume()
        listenPlaying.value = true
      },
      onPause: () => {
        // 锁屏/耳机暂停必须同时停掉连播调度（词间停顿定时器/推进），否则几秒后音频自动恢复
        listenPlayer?.pause()
        listenUserPaused = true
        listenInterrupted = false
        listenPlaying.value = false
      },
      onStop: () => {
        // 锁屏/控制中心「停止」视为用户主动停止：连播链停下且不再自动续播，
        // 之后只有用户在锁屏/页面重新按播放才恢复；系统来电/闹钟走打断 begin/end 与 onShow 对账。
        // 程序化 stop 与旧音源换源回声已在 BackgroundWordPlayer 内按原生 paused 复核过滤。
        listenPlayer?.pause()
        listenUserPaused = true
        listenNetworkPaused = false
        listenInterrupted = false
        clearListenResume()
        listenPlaying.value = false
      }
    },
    // 预取与 InnerAudioContext 播放器共用同一份本地缓存清单
    (url) => { try { getTtsAdapter().prefetchAudio?.(url) } catch { /* 静默 */ } },
    // 命中缓存就播本地文件，弱网切词也能即时发音
    (url) => { try { return getTtsAdapter().getCachedPath?.(url) || null } catch { return null } },
    // 同词重播：等待在途的缓存下载落盘后再播本地文件
    (url) => {
      try {
        const tts = getTtsAdapter()
        return typeof tts.waitForCachedPath === 'function' ? tts.waitForCachedPath(url) : Promise.resolve(null)
      } catch {
        return Promise.resolve(null)
      }
    }
  )
  if (!player.available) return null
  bgPlayer = player
  return player
}

/** 锁屏副标题最多展示的释义字数（超出截断，避免把长释义挤进控制中心） */
const NOW_PLAYING_MEANING_MAX = 24

/** 同步锁屏/控制中心元数据：只在切词时调用，元数据不随每条音频改写（否则锁屏标题会闪） */
function syncNowPlaying() {
  const word = currentWord.value
  if (!bgAudioActive.value || !word) return
  const meaning = (word.meaning || '').replace(/\s+/g, ' ').trim()
  const showMeaning = settings.value.lockScreenMeaning && meaning
  bgPlayer?.setNowPlaying({
    title: word.word,
    // 锁屏副标题显示中文释义；关闭或无释义时用应用名兜底，不再暴露词库名
    singer: showMeaning
      ? (meaning.length > NOW_PLAYING_MEANING_MAX ? `${meaning.slice(0, NOW_PLAYING_MEANING_MAX)}…` : meaning)
      : '慢记专注',
    epname: `慢记专注 · ${currentIndex.value + 1}/${wordList.value.length}`
  })
}

/** 听词模式「记住」标记：双击/摇一摇共用；标记 SRS 后切到下一词 */
function markListenRemember() {
  if (settings.value.mode !== 'listen' || showComplete.value) return
  const word = wordList.value[currentIndex.value]
  if (!word) return
  wordsStore.markAsRemembered(word.id)
  rememberCount.value++
  flashMark()
  if (listenPlayer) {
    listenPlayer.next()
    listenPlaying.value = listenPlayer.isPlaying
  }
}

/** 盲操作轻反馈：轻振动 + 屏上短暂「✓ 已记住」（锁屏时以振动为准，亮屏时以浮层为准） */
const markFlash = ref(false)
let markFlashTimer: ReturnType<typeof setTimeout> | null = null

function flashMark() {
  try { uni.vibrateShort?.({ type: 'light' } as any) } catch { /* 不支持振动的平台静默 */ }
  markFlash.value = true
  if (markFlashTimer) clearTimeout(markFlashTimer)
  markFlashTimer = setTimeout(() => { markFlash.value = false }, 600)
}

/** 双击舞台区/摇一摇的快速标记入口：标准模式走完整标记流程，听词模式标记并切词 */
function quickMarkRemember() {
  if (showComplete.value) return
  if (settings.value.mode === 'standard') {
    markCurrent(true)
    flashMark()
  } else if (settings.value.mode === 'listen') {
    markListenRemember()
  }
}

// 点击判定：单击 = 发音（听词模式为暂停/继续），双击 = 记住。
// 小程序无双击事件，单击动作延迟到双击窗口结束后再执行，避免双击的第一下先响一声
let lastStageTapAt = 0
let singleTapTimer: ReturnType<typeof setTimeout> | null = null

function clearSingleTap() {
  if (singleTapTimer) {
    clearTimeout(singleTapTimer)
    singleTapTimer = null
  }
}

function onStageTap() {
  if (settings.value.mode !== 'standard' && settings.value.mode !== 'listen') return
  if (showComplete.value) return
  // 长按已触发（部分平台长按后仍会补发一次 tap）：吞掉这次点击
  if (stageLongPressFired) {
    stageLongPressFired = false
    return
  }
  const now = Date.now()
  if (settings.value.tapMark && isStageDoubleTap(now, lastStageTapAt)) {
    lastStageTapAt = 0
    clearSingleTap()
    quickMarkRemember()
    return
  }
  lastStageTapAt = now
  clearSingleTap()
  singleTapTimer = setTimeout(() => {
    singleTapTimer = null
    if (showComplete.value) return
    if (settings.value.mode === 'standard') {
      playCurrent(true)
    } else {
      toggleListenPlay()
    }
  }, STAGE_DOUBLE_TAP_MS)
}

// 长按 600ms = 永久记住（与双击 350ms 窗口拉开，避免手势互相误判）
let stageTouchStartAt = 0
let stageLongPressTimer: ReturnType<typeof setTimeout> | null = null
let stageLongPressFired = false

function clearLongPress() {
  if (stageLongPressTimer) {
    clearTimeout(stageLongPressTimer)
    stageLongPressTimer = null
  }
}

function onStageTouchStart() {
  if (settings.value.mode !== 'standard' && settings.value.mode !== 'listen') return
  if (showComplete.value || !settings.value.tapMark) return
  stageLongPressFired = false
  stageTouchStartAt = Date.now()
  clearLongPress()
  stageLongPressTimer = setTimeout(() => {
    stageLongPressTimer = null
    stageLongPressFired = true
    clearSingleTap()
    markPermanent()
  }, STAGE_LONG_PRESS_MS)
}

function onStageTouchEnd() {
  const held = stageTouchStartAt ? Date.now() - stageTouchStartAt : 0
  clearLongPress()
  stageTouchStartAt = 0
  // 兜底：计时器被系统节流时，松手按实际按住时长补判
  if (!stageLongPressFired && settings.value.tapMark && isStageLongPress(held)) {
    stageLongPressFired = true
    clearSingleTap()
    markPermanent()
  }
}

/** 触摸被打断（来电/滚动接管）：只清理状态，不判定长按 */
function onStageTouchCancel() {
  clearLongPress()
  stageTouchStartAt = 0
  stageLongPressFired = false
}

// 摇一摇检测（仅前台亮屏可用；锁屏请用锁屏/耳机按键）
let lastShakeAt = 0
function onAccelerometer(res: { x: number; y: number; z: number }) {
  if (!settings.value.shakeMark) return
  if (settings.value.mode !== 'standard' && settings.value.mode !== 'listen') return
  if (showComplete.value) return
  const now = Date.now()
  if (now - lastShakeAt < 1000) return
  // 静止时三轴绝对值之和约为 1（重力），明显摇晃时显著超过阈值
  if (Math.abs(res.x) + Math.abs(res.y) + Math.abs(res.z) > 3.2) {
    lastShakeAt = now
    quickMarkRemember()
  }
}

/** 词间停顿：使用听词模式独立的停顿设置 */
function listenPauseMs(): number {
  return settings.value.listenPauseSec * 1000
}

/** 释义读音源单元：去掉词性缩写（n./v./adj. 等）后按句切段，每段给一条中文 TTS 回退链 */
function buildMeaningUnits(index: number): string[][] {
  if (!settings.value.readMeaning) return []
  const raw = wordList.value[index]?.meaning || ''
  // 去词性缩写：段首/分隔符后的 "n." "v." "adj." "prep." 等不读出来
  const text = raw.replace(/(^|[；;，,。！？\s])[a-zA-Z]{1,8}\.\s*/g, '$1').trim()
  if (!text) return []
  return splitChineseSpeechText(text).map(seg => buildChineseAudioUrls(seg))
}

function startListen() {
  if (pageUnloaded || settings.value.mode !== 'listen' || showComplete.value || wordList.value.length === 0) return
  stopListenPlayer()
  clearListenResume()
  listenUserPaused = false
  listenNetworkPaused = false
  listenInterrupted = false
  // 优先后台音频（锁屏可连播、锁屏/耳机按键可控）；不支持的平台回退亮屏连播
  const bg = getOrCreateBgPlayer()
  bgAudioActive.value = !!bg
  listenPlayer = new ListenPlayer(
    wordList.value.map(w => w.word),
    bg || getTtsAdapter(),
    listenPauseMs,
    {
      onIndexChange: (i) => {
        currentIndex.value = i
        syncNowPlaying()
      },
      onFinished: () => {
        // 最后一句若由手动「下一词/记住」触发结束，音频仍在播：一并停掉再弹完成层
        stopListenPlayer()
        showComplete.value = true
      },
      onError: () => {
        // 单词失败静默跳过（降噪：不弹 toast），连续失败过多由 onQueueStalled 统一提示并暂停
        console.warn('ListenPlayer: 单词发音全部音源失败，已跳过')
      },
      onQueueStalled: () => {
        listenPlaying.value = false
        listenNetworkPaused = true
        listenUserPaused = false
        uni.showToast({ title: '网络不佳，发音连续失败，恢复后自动续播', icon: 'none' })
      },
      onStallResumed: () => {
        listenNetworkPaused = false
        listenPlaying.value = true
      },
      onAutoAdvance: (i) => {
        if (!settings.value.autoMark) return
        const word = wordList.value[i]
        if (!word) return
        wordsStore.markAsRemembered(word.id)
        rememberCount.value++
      }
    },
    wordsStore.currentLanguage,
    () => settings.value.speechRate,
    () => settings.value.repeatCount,
    wordList.value.map(w => w.speechBankId),
    buildMeaningUnits,
    // 从当前下标起播：恢复上次进度（或切出重进听词模式）时从断点继续连播
    currentIndex.value,
    () => appInBackground
  )
  listenPlaying.value = true
  // 起播前先写好锁屏元数据（title 为必填，且首条音频起播后再改会闪）
  syncNowPlaying()
  listenPlayer.start()
}

function stopListenPlayer() {
  clearListenResume()
  listenNetworkPaused = false
  if (listenPlayer) {
    listenPlayer.destroy()
    listenPlayer = null
  }
  // 后台音频也要收掉（InnerAudioContext 由 getTtsAdapter().stop() 负责，两者互不影响）。
  // 程序化 stop 的异步回声由 BackgroundWordPlayer 内部过滤，不会误伤新连播链
  bgPlayer?.stop()
  listenPlaying.value = false
}

/** 系统/弱网中断后的自动续播（用户没主动暂停时重播当前词，锁屏无人守也接得上） */
function scheduleListenResume(delayMs: number) {
  clearListenResume()
  listenResumeTimer = setTimeout(() => {
    listenResumeTimer = null
    if (pageUnloaded || settings.value.mode !== 'listen' || showComplete.value) return
    if (!listenPlayer || listenPlayer.isFinished || listenPlayer.isPlaying) return
    if (listenUserPaused) return
    listenInterrupted = false
    listenNetworkPaused = false
    listenPlaying.value = true
    listenPlayer.resume()
  }, delayMs)
}

function clearListenResume() {
  if (listenResumeTimer) {
    clearTimeout(listenResumeTimer)
    listenResumeTimer = null
  }
}

/** 网络恢复：弱网暂停中的连播立即续播（不必等 15s 重试定时器） */
function onNetworkStatusChange(res?: { isConnected?: boolean }) {
  if (!res?.isConnected) return
  if (pageUnloaded || settings.value.mode !== 'listen' || showComplete.value) return
  if (!listenNetworkPaused || !listenPlayer || listenPlayer.isFinished) return
  clearListenResume()
  listenNetworkPaused = false
  listenInterrupted = false
  listenPlaying.value = true
  listenPlayer.resume()
}

/**
 * 系统音频打断开始（来电/闹钟等）：官方语义为 begin 后小程序内所有音频已暂停、end 后才可再次播放。
 * 听词模式：仅记录打断并暂停连播调度，不记为用户主动暂停；打断期间系统禁止播放，清掉待执行的恢复定时器。
 * 标准/拼写/听写模式：当前词正在自动发音（页面真实状态 played）时停掉发音链与自动翻页定时器并记录打断，
 * 由 end 决定是否恢复；用户没开自动播放或当前词未发音时不标记，end 不会误播。
 */
function onAudioInterruptionBegin() {
  if (pageUnloaded) return
  if (settings.value.mode !== 'listen') {
    if (!settings.value.autoPlay || showComplete.value) return
    // 当前词没有起播过发音（如拼写模式只看释义提示）：无可恢复对象，不标记打断
    if (!played.value || !currentWord.value) return
    speechInterrupted = true
    clearAutoTimer()
    // 停掉 InnerAudioContext 发音链与音源回退（代次作废，打断期间的 reject 不会误切词）
    stopSpeaking()
    try { getTtsAdapter().stop() } catch { /* 静默 */ }
    return
  }
  if (!listenPlayer || listenPlayer.isFinished) return
  if (listenUserPaused) return
  const wasPlaying = listenPlaying.value || listenPlayer.isPlaying
  // 本来就没在播：不标记打断，end/onShow 才不会误触发自动续播
  if (!wasPlaying) return
  listenInterrupted = true
  clearListenResume()
  // 暂停连播链（session 自增，打断期间音频 reject 不会误切词/计入断网重试）
  listenPlayer.pause()
  // bgPlayer.pause 内部已置 paused，可吞掉系统随后补发的 onPause 回声，不会误判为用户暂停
  bgPlayer?.pause()
  listenPlaying.value = false
}

/** 系统音频打断结束：只有打断前在播且用户期间没手动暂停/关闭自动播放时才自动续播，其余情况仅清标记 */
function onAudioInterruptionEnd() {
  if (pageUnloaded) return
  if (settings.value.mode !== 'listen') {
    // 打断前在自动发音、期间用户没有关闭自动播放/退出页面才恢复当前词发音（标准模式同时补回自动翻页定时器）
    const canResumeSpeech =
      speechInterrupted && settings.value.autoPlay && !showComplete.value && !!currentWord.value
    speechInterrupted = false
    listenInterrupted = false
    if (!canResumeSpeech) return
    playCurrent()
    if (settings.value.mode === 'standard') scheduleAutoTimer()
    return
  }
  speechInterrupted = false
  const canResume =
    listenInterrupted && !listenUserPaused && !showComplete.value &&
    !!listenPlayer && !listenPlayer.isFinished && !listenPlayer.isPlaying
  if (!canResume) {
    listenInterrupted = false
    return
  }
  // 复用现有自动续播路径：内部二次校验（用户暂停/完成/已在播）并清理标记，与 onShow 恢复幂等
  scheduleListenResume(300)
}

function toggleListenPlay() {
  if (!listenPlayer || listenPlayer.isFinished) {
    startListen()
    return
  }
  if (listenPlayer.isPlaying) {
    listenUserPaused = true
    listenNetworkPaused = false
    listenInterrupted = false
    clearListenResume()
    listenPlayer.pause()
    try { getTtsAdapter().stop() } catch { /* 静默 */ }
    // 后台音频用 pause 而非 stop：保留锁屏控制条，从锁屏/耳机可直接恢复
    bgPlayer?.pause()
    listenPlaying.value = false
  } else {
    listenUserPaused = false
    listenNetworkPaused = false
    listenInterrupted = false
    clearListenResume()
    listenPlaying.value = true
    listenPlayer.resume()
  }
}

function listenPrev() {
  if (!listenPlayer) return
  listenPlayer.prev()
  listenPlaying.value = listenPlayer.isPlaying
}

function listenNext() {
  if (!listenPlayer) {
    startListen()
    return
  }
  listenPlayer.next()
  listenPlaying.value = listenPlayer.isPlaying
}

// ========== 流程控制 ==========
function resetWordState() {
  // 切词/切模式先停旧朗读，并作废旧词待完成的音源回退
  speechInterrupted = false
  stopSpeaking()
  userInput.value = ''
  checked.value = false
  isCorrect.value = false
  played.value = false
  clearAutoTimer()
  clearSingleTap()
  stopListenPlayer()
  if (settings.value.mode === 'listen') {
    // 进入/重开听词：从当前下标自动连播
    nextTick(() => startListen())
    return
  }
  nextTick(() => {
    if (settings.value.mode !== 'standard') {
      inputFocus.value = true
    }
  })
  if (settings.value.mode === 'standard') {
    scheduleAutoTimer()
    if (settings.value.autoPlay) playCurrent()
  } else if (settings.value.mode === 'dictation' && settings.value.autoPlay) {
    playCurrent()
  }
}

/** 标准模式：记住/没记住，走 store 的 SRS 标准 */
function markCurrent(remembered: boolean) {
  const word = currentWord.value
  if (!word) return
  if (remembered) {
    wordsStore.markAsRemembered(word.id)
    rememberCount.value++
  } else {
    wordsStore.markAsForgotten(word.id)
    forgetCount.value++
  }
  advance(true)
}

/** 长按舞台：跳过剩余等级，直接标记为永久记住（12 级，之后不再复习） */
function markPermanent() {
  const word = currentWord.value
  if (!word || showComplete.value) return
  uni.showModal({
    title: '永久记住',
    content: `「${word.word}」之后不再进入复习，确定吗？`,
    confirmText: '永久记住',
    success: (res) => {
      if (!res.confirm) {
        // 取消后释放手势标记，避免下一次点击被吞
        stageLongPressFired = false
        return
      }
      wordsStore.updateWordLevel(word.id, 12)
      rememberCount.value++
      flashMark()
      uni.showToast({ title: '已永久记住', icon: 'none' })
      if (settings.value.mode === 'listen') {
        if (listenPlayer) {
          listenPlayer.next()
          listenPlaying.value = listenPlayer.isPlaying
        }
      } else {
        advance(true)
      }
    },
  })
}

/** 拼写/听写判定 */
function checkAnswer() {
  const word = currentWord.value
  if (!word || checked.value) return
  const profile = wordsStore.currentProfile
  const answer = normalizeForCompare(word.word, profile)
  const input = normalizeForCompare(userInput.value, profile)
  isCorrect.value = input === answer
  checked.value = true
  clearAutoTimer()
  if (isCorrect.value) {
    wordsStore.markAsRemembered(word.id)
    rememberCount.value++
    // 答对短暂停留后自动进入下一个
    if (settings.value.intervalSec > 0) {
      autoTimer = setTimeout(() => advance(true), 1200)
    }
  } else {
    wordsStore.markAsForgotten(word.id)
    forgetCount.value++
    if (settings.value.intervalSec > 0) {
      autoTimer = setTimeout(() => advance(true), 3000)
    }
  }
}

/** 进入下一个词；走完一轮弹出完成层。markDone 表示本词 SRS 已落盘 */
function advance(markDone: boolean) {
  if (!markDone) {
    // 自动翻页超时：记为"跳过"，不写 SRS 判定、不计入忘记
    skipCount.value++
  }
  if (currentIndex.value < wordList.value.length - 1) {
    currentIndex.value++
    resetWordState()
  } else {
    clearAutoTimer()
    showComplete.value = true
  }
}

function nextWord() {
  if (currentIndex.value < wordList.value.length - 1) {
    currentIndex.value++
    resetWordState()
  } else {
    clearAutoTimer()
    showComplete.value = true
  }
}

function restart() {
  // 重新拉取最新的待复习列表（本轮标记会改变队列），并按顺序设置重排
  if (!startFreshRound()) {
    uni.showToast({ title: '没有待复习单词了', icon: 'none' })
    exitFocus()
  }
}

// ========== 会话进度快照（退出/切后台后再次进入可续学） ==========
/** 首次词库加载与恢复完成后才可覆盖/清空旧快照，避免加载期退出误删进度 */
let sessionReady = false
let pageUnloaded = false

/** 保存进度快照；本轮已完成时清除快照，加载未完成或空词单时不触碰旧快照 */
function persistSession() {
  if (showComplete.value) {
    clearSession()
    return
  }
  if (!sessionReady || wordList.value.length === 0) return
  saveSession({
    bankId: wordsStore.currentBankId,
    wordIds: wordList.value.map(w => w.id),
    currentIndex: currentIndex.value,
    rememberCount: rememberCount.value,
    forgetCount: forgetCount.value,
    skipCount: skipCount.value
  })
}

// 进度变化后延迟落盘：不依赖退出钩子是否触发（系统返回/小程序被回收也能续学）
let persistTimer: ReturnType<typeof setTimeout> | null = null

function clearScheduledPersist() {
  if (persistTimer) {
    clearTimeout(persistTimer)
    persistTimer = null
  }
}

function schedulePersistSession() {
  if (persistTimer) return
  persistTimer = setTimeout(() => {
    persistTimer = null
    persistSession()
  }, 2000)
}

watch([currentIndex, rememberCount, forgetCount, skipCount], schedulePersistSession)
watch(showComplete, (done) => {
  if (!done) return
  clearScheduledPersist()
  clearSession()
})

/** 尝试恢复上次退出的会话进度：词库一致且快照词条仍可解析才恢复，成功返回 true */
function restoreSession(): boolean {
  const snap = loadSession()
  if (!snap || snap.bankId !== wordsStore.currentBankId) {
    if (snap) clearSession()
    return false
  }
  const byId = new Map(wordsStore.words.map(w => [w.id, w]))
  const resolved = snap.wordIds.map(id => byId.get(id as string)).filter((w): w is MobileWord => !!w)
  if (resolved.length === 0) {
    // 词条暂不可解析（如数据尚未加载）时保留快照，不能直接把上次进度清掉
    return false
  }
  wordList.value = resolved
  currentIndex.value = Math.max(0, Math.min(snap.currentIndex, resolved.length - 1))
  rememberCount.value = snap.rememberCount
  forgetCount.value = snap.forgetCount
  skipCount.value = snap.skipCount
  uni.showToast({ title: '已恢复上次进度', icon: 'none' })
  return true
}

function exitFocus() {
  clearScheduledPersist()
  persistSession()
  pageUnloaded = true
  clearAutoTimer()
  stopListenPlayer()
  try { getTtsAdapter().stop() } catch { /* 静默 */ }
  try {
    const pages = typeof getCurrentPages === 'function' ? getCurrentPages() : []
    if (Array.isArray(pages) && pages.length > 1) {
      uni.navigateBack({
        delta: 1,
        fail: () => {
          try { uni.reLaunch?.({ url: '/pages/index/index' }) } catch { /* 忽略 */ }
        },
      } as any)
      return
    }
  } catch { /* 忽略栈读取异常，走兜底退出 */ }
  try { uni.reLaunch?.({ url: '/pages/index/index' }) } catch { /* 忽略 */ }
  try { uni.navigateBack?.({ delta: 1 } as any) } catch { /* 忽略 */ }
}

onLoad((opt: any) => {
  const mode = String(opt?.mode || '') as FocusMode
  if (modeOptions.some(item => item.value === mode)) {
    settings.value.mode = mode
    persistSettings()
    applyKeepScreenOn()
  }
})

// ========== 生命周期 ==========
onMounted(async () => {
  // 防熄屏（听词模式除外：留给后台音频，允许息屏连播）
  applyKeepScreenOn()
  // 摇一摇 = 记住（盲操作；页面卸载时注销）
  try { uni.onAccelerometerChange?.(onAccelerometer) } catch {}
  // 网络恢复时立即续播弱网暂停的听词连播（页面卸载时注销）
  try { uni.onNetworkStatusChange?.(onNetworkStatusChange) } catch {}
  // 系统音频打断（来电/闹钟）：begin 后系统已暂停全部音频，end 后才允许恢复（页面卸载时注销）
  try { uni.onAudioInterruptionBegin?.(onAudioInterruptionBegin) } catch {}
  try { uni.onAudioInterruptionEnd?.(onAudioInterruptionEnd) } catch {}
  measureCapsule()
  // 数据由首页加载，这里兜底调用（幂等）；加载失败也要继续渲染页面而不是悬挂
  try { await wordsStore.loadWords() } catch (e) { console.warn('专注模式加载词库失败:', e) }
  if (pageUnloaded) return
  // 优先恢复上次退出的会话进度；无有效快照则按顺序设置从全新队列开始（无到期词回退全词库）
  if (!restoreSession()) {
    wordList.value = buildRoundList()
    if (usingAllWords.value) uni.showToast({ title: '暂无到期词，练习本词库单词', icon: 'none' })
  }
  sessionReady = true
  resetWordState()
})

// 页面切后台（用户直接退回桌面/切换小程序）时落盘进度，微信强杀也能续学
onHide(() => {
  appInBackground = true
  clearScheduledPersist()
  persistSession()
  // 前台已排的词间停顿定时器退后台后会被系统挂起（停顿后再也不切词）：
  // 连播中且用户没暂停时取消该停顿，趁音频会话还在立即接力下一词；之后由后台 onEnded 链路续播
  if (!listenUserPaused && listenPlayer?.isPlaying) {
    listenPlayer.skipScheduledPause()
  }
})

// 回到前台：后台期间被系统掐断或假死（状态在播但原生已停）的听词连播自动续上（用户主动暂停的不自动恢复）
onShow(() => {
  appInBackground = false
  if (pageUnloaded) return
  // 空词库跳去添加单词再返回：词库就绪后重建本轮队列（startFreshRound 内 resetWordState 会自动起播听词）
  if (sessionReady && wordList.value.length === 0 && !showComplete.value) {
    if (startFreshRound() && usingAllWords.value) {
      uni.showToast({ title: '暂无到期词，练习本词库单词', icon: 'none' })
    }
  }
  if (settings.value.mode !== 'listen' || showComplete.value) return
  if (!listenPlayer || listenUserPaused) return
  if (!listenPlayer.isPlaying) {
    if (!listenInterrupted && !listenNetworkPaused) return
    clearListenResume()
    listenInterrupted = false
    listenNetworkPaused = false
    listenPlaying.value = true
    listenPlayer.resume()
    return
  }
  if (bgAudioActive.value && bgPlayer && bgPlayer.isNativePaused && !bgPlayer.isBusy) {
    listenPlayer.pause()
    listenPlayer.resume()
    listenPlaying.value = true
  }
})

onUnload(() => {
  pageUnloaded = true
  clearScheduledPersist()
  persistSession()
  clearAutoTimer()
  clearSingleTap()
  stopListenPlayer()
  try { getTtsAdapter().stop() } catch { /* 静默 */ }
  try { uni.offAccelerometerChange?.(onAccelerometer) } catch {}
  try { uni.offNetworkStatusChange?.(onNetworkStatusChange) } catch {}
  try { uni.offAudioInterruptionBegin?.(onAudioInterruptionBegin) } catch {}
  try { uni.offAudioInterruptionEnd?.(onAudioInterruptionEnd) } catch {}
  if (markFlashTimer) clearTimeout(markFlashTimer)
  setScreenOnSafe(false)
})
</script>

<style scoped>
.focus-page {
  min-height: 100vh;
  display: flex;
  flex-direction: column;
  color: #eaf1ea;
  /* 建立层叠上下文，让固定背景图压在本页底色之上、内容之下 */
  position: relative;
  z-index: 0;
}


/* 顶栏 */
.top-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  /* 顶部与右侧间距由内联 style 按胶囊位置注入，这里只管左侧与底部 */
  padding: 0 30rpx 10rpx;
}

.exit-btn {
  font-size: 28rpx;
  color: rgba(234, 241, 234, 0.9);
  padding: 10rpx 20rpx;
}

.progress-text {
  font-size: 26rpx;
  color: rgba(234, 241, 234, 0.85);
}

.settings-btn {
  font-size: 28rpx;
  color: rgba(234, 241, 234, 0.9);
  padding: 10rpx 20rpx;
}

.mode-bar {
  display: flex;
  gap: 12rpx;
  margin: 12rpx 30rpx 6rpx;
}

.mode-pill {
  flex: 1;
  text-align: center;
  padding: 14rpx 0;
  border-radius: 30rpx;
  background: var(--sr-focus-panel, var(--sr-card));
  color: var(--sr-focus-muted, var(--sr-text-2));
  font-size: 25rpx;
  border: 1rpx solid var(--sr-focus-border, var(--sr-border));
}

.mode-pill.on {
  background: var(--sr-focus-accent, var(--sr-primary));
  color: var(--sr-focus-on-accent, #fff);
  font-weight: 600;
}

.primary-empty {
  background: var(--sr-focus-accent, var(--sr-primary)) !important;
  color: var(--sr-focus-on-accent, #fff) !important;
}

/* 设置面板 */
.settings-panel {
  margin: 10rpx 30rpx 0;
  background: rgba(16, 36, 30, 0.72);
  border: 1rpx solid rgba(131, 197, 168, 0.18);
  border-radius: 16rpx;
  padding: 24rpx;
}

.setting-row {
  display: flex;
  align-items: center;
  margin-bottom: 20rpx;
}

.setting-row:last-of-type {
  margin-bottom: 0;
}

.setting-label {
  width: 140rpx;
  font-size: 26rpx;
  color: rgba(234, 241, 234, 0.92);
  flex-shrink: 0;
}

.setting-chips {
  display: flex;
  gap: 14rpx;
  flex-wrap: wrap;
}

.chip {
  padding: 8rpx 26rpx;
  border-radius: 28rpx;
  background: rgba(255, 255, 255, 0.16);
  font-size: 24rpx;
  color: rgba(234, 241, 234, 0.9);
}

.chip.on {
  background: #83c5a8;
  color: #10241e;
  font-weight: bold;
}

.settings-hint {
  display: block;
  margin-top: 20rpx;
  font-size: 22rpx;
  color: rgba(234, 241, 234, 0.7);
}

/* 空状态 */
.empty-state {
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: 60rpx;
}

.empty-icon {
  font-size: 90rpx;
}

.empty-text {
  font-size: 34rpx;
  color: rgba(234, 241, 234, 0.95);
  margin-top: 30rpx;
}

.empty-hint {
  font-size: 26rpx;
  color: rgba(234, 241, 234, 0.8);
  margin-top: 16rpx;
}

.btn-exit {
  margin-top: 50rpx;
  background: rgba(255, 255, 255, 0.16);
  color: #eaf1ea;
  border-radius: 44rpx;
  height: 84rpx;
  font-size: 28rpx;
  border: 1rpx solid rgba(131, 197, 168, 0.35);
  padding: 0 60rpx;
}

.btn-exit.wide {
  width: 100%;
  margin-top: 20rpx;
}

/* 主舞台 */
.stage {
  flex: 1;
  display: flex;
  flex-direction: column;
  justify-content: center;
  padding: 30rpx;
}

.word-stage {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  min-height: 55vh;
  text-align: center;
  padding: 48rpx 32rpx;
  border: 1rpx solid rgba(131, 197, 168, 0.16);
  border-radius: 28rpx;
  box-shadow: inset 0 0 80rpx rgba(131, 197, 168, 0.045);
}

.focus-word {
  font-size: 88rpx;
  font-weight: bold;
  color: #f2f7f3;
  word-break: break-all;
}

.focus-word.answer {
  font-size: 64rpx;
  color: #8fd4b5;
}

.focus-phonetic {
  font-size: 32rpx;
  color: rgba(143, 212, 181, 0.95);
  margin-top: 24rpx;
  font-family: 'Times New Roman', serif;
}

.focus-meaning {
  font-size: 40rpx;
  color: rgba(234, 241, 234, 0.96);
  margin-top: 36rpx;
  line-height: 1.6;
}

.focus-meaning.prompt {
  color: #f2f7f3;
}

.focus-example {
  font-size: 28rpx;
  color: rgba(234, 241, 234, 0.82);
  margin-top: 30rpx;
  font-style: italic;
  line-height: 1.5;
}

.focus-hint {
  font-size: 26rpx;
  color: rgba(234, 241, 234, 0.75);
  margin-top: 70rpx;
}

/* 拼写/听写 */
.audio-trigger {
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: 40rpx;
}

.audio-icon {
  font-size: 100rpx;
}

.audio-text {
  font-size: 26rpx;
  color: rgba(234, 241, 234, 0.8);
  margin-top: 16rpx;
}

.spell-input {
  width: 70%;
  height: 96rpx;
  margin-top: 60rpx;
  background: rgba(255, 255, 255, 0.16);
  border: 1rpx solid rgba(131, 197, 168, 0.3);
  border-radius: 16rpx;
  padding: 0 30rpx;
  font-size: 40rpx;
  color: #f2f7f3;
  text-align: center;
}

.btn-check {
  margin-top: 40rpx;
  background: #83c5a8;
  color: #10241e;
  border-radius: 44rpx;
  height: 84rpx;
  font-size: 30rpx;
  border: none;
  padding: 0 80rpx;
}

.result-icon {
  font-size: 80rpx;
  margin-top: 40rpx;
}

.result-icon.ok {
  color: #83c5a8;
}

.result-icon.bad,
.wrong-input {
  color: #d9a29c;
}

.wrong-input {
  font-size: 26rpx;
  margin-top: 20rpx;
}

.btn-next {
  margin-top: 50rpx;
  background: rgba(255, 255, 255, 0.18);
  color: #f2f7f3;
  border-radius: 44rpx;
  height: 84rpx;
  font-size: 30rpx;
  border: 1rpx solid rgba(131, 197, 168, 0.3);
  padding: 0 90rpx;
}

/* 标准模式操作按钮 */
.action-row {
  display: flex;
  gap: 20rpx;
  align-items: center;
  justify-content: center;
  padding-bottom: 40rpx;
}

.btn-forget,
.btn-remember {
  flex: 1;
  max-width: 260rpx;
  height: 92rpx;
  border-radius: 46rpx;
  font-size: 30rpx;
  border: none;
}

.btn-forget {
  background: rgba(192, 143, 138, 0.3);
  color: #d9a29c;
  border: 1rpx solid rgba(217, 162, 156, 0.8);
}

.btn-remember {
  background: rgba(131, 197, 168, 0.3);
  color: #8fd4b5;
  border: 1rpx solid rgba(143, 212, 181, 0.8);
}

.btn-play {
  width: 92rpx;
  height: 92rpx;
  border-radius: 50%;
  background: rgba(255, 255, 255, 0.18);
  border: 1rpx solid rgba(131, 197, 168, 0.28);
  color: #f2f7f3;
  font-size: 36rpx;
  display: flex;
  align-items: center;
  justify-content: center;
  line-height: 92rpx;
  padding: 0;
}

/* 连播听词 */
.listen-state {
  font-size: 26rpx;
  color: rgba(143, 212, 181, 0.95);
  margin-bottom: 30rpx;
}

.listen-hint {
  font-size: 22rpx;
  color: rgba(234, 241, 234, 0.65);
  margin-top: 50rpx;
}

.listen-controls {
  display: flex;
  gap: 40rpx;
  align-items: center;
  justify-content: center;
  padding-bottom: 60rpx;
}

.listen-btn {
  width: 96rpx;
  height: 96rpx;
  border-radius: 50%;
  background: rgba(255, 255, 255, 0.18);
  border: 1rpx solid rgba(131, 197, 168, 0.28);
  color: #f2f7f3;
  font-size: 36rpx;
  display: flex;
  align-items: center;
  justify-content: center;
  line-height: 96rpx;
  padding: 0;
}

.listen-btn.main {
  width: 120rpx;
  height: 120rpx;
  line-height: 120rpx;
  font-size: 48rpx;
  background: #83c5a8;
  color: #10241e;
}

/* 盲操作轻反馈：屏上短暂「✓ 已记住」（锁屏时以振动反馈为主） */
.mark-flash {
  position: fixed;
  left: 50%;
  top: 36%;
  transform: translate(-50%, -50%);
  z-index: 900;
  padding: 18rpx 44rpx;
  border-radius: 44rpx;
  background: rgba(131, 197, 168, 0.92);
  color: #10241e;
  font-size: 30rpx;
  font-weight: bold;
  pointer-events: none;
  box-shadow: 0 8rpx 30rpx rgba(0, 0, 0, 0.3);
}

/* 完成弹层 */
.complete-overlay {
  position: fixed;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  background: rgba(8, 20, 16, 0.9);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 1000;
}

.complete-card {
  background: #1a332b;
  border-radius: 24rpx;
  padding: 60rpx;
  text-align: center;
  width: 560rpx;
}

.complete-icon {
  font-size: 80rpx;
}

.complete-title {
  font-size: 40rpx;
  font-weight: bold;
  color: #eaf1ea;
  margin-top: 20rpx;
  display: block;
}

.complete-stats {
  display: flex;
  justify-content: center;
  gap: 40rpx;
  margin: 40rpx 0;
}

.stat {
  text-align: center;
}

.stat-value {
  font-size: 48rpx;
  font-weight: bold;
  color: #eaf1ea;
  display: block;
}

.stat-value.ok {
  color: #83c5a8;
}

.stat-value.bad {
  color: #d9a29c;
}

.stat-value.skip {
  color: rgba(234, 241, 234, 0.7);
}

.stat-label {
  font-size: 24rpx;
  color: rgba(234, 241, 234, 0.75);
  margin-top: 8rpx;
  display: block;
}

.btn-restart {
  background: #83c5a8;
  color: #10241e;
  border-radius: 44rpx;
  height: 88rpx;
  font-size: 30rpx;
  border: none;
  width: 100%;
}

/* 专注页全部配色跟随主题配色包（--sr-focus-*），不再使用独立古风底图或全局 page 样式 */
.focus-page {
  background: var(--sr-focus-bg, var(--sr-bg));
  color: var(--sr-focus-text, var(--sr-text));
  min-height: 100vh;
  box-sizing: border-box;
  padding-bottom: env(safe-area-inset-bottom);
}
.exit-btn, .settings-btn {
  color: var(--sr-focus-text, var(--sr-text));
  background: var(--sr-focus-panel, var(--sr-card));
  border: 1rpx solid var(--sr-focus-border, var(--sr-border));
  border-radius: 18rpx;
  padding: 12rpx 22rpx;
}
.progress-text, .settings-hint, .listen-hint, .audio-text { color: var(--sr-focus-muted, var(--sr-text-2)); }
.settings-panel {
  background: var(--sr-focus-panel, var(--sr-card));
  border: 1rpx solid var(--sr-focus-border, var(--sr-border));
  border-radius: 22rpx;
  box-shadow: 0 10rpx 28rpx rgba(20, 36, 30, .08);
}
.setting-label { color: var(--sr-focus-text, var(--sr-text)); }
.chip { position: relative; background: var(--sr-focus-soft, var(--sr-card-2)); color: var(--sr-focus-text, var(--sr-text)); border: 1rpx solid transparent; }
.chip::after { content: ''; position: absolute; top: -16rpx; right: 0; bottom: -16rpx; left: 0; }
.chip.on { background: var(--sr-focus-accent, var(--sr-primary)); color: var(--sr-focus-on-accent, #fff); border-color: transparent; }
.word-stage {
  background: var(--sr-focus-card, var(--sr-card));
  border: 1rpx solid var(--sr-focus-border, var(--sr-border));
  border-top: 6rpx solid var(--sr-focus-accent, var(--sr-primary));
  box-shadow: 0 20rpx 48rpx rgba(20, 36, 30, .12);
  border-radius: 30rpx;
}
.focus-word, .focus-meaning, .focus-meaning.prompt { color: var(--sr-focus-text, var(--sr-text)); }
.focus-word.answer, .focus-phonetic, .listen-state, .result-icon.ok { color: var(--sr-focus-accent, var(--sr-primary)); }
.focus-meaning { color: var(--sr-focus-text, var(--sr-text)); }
.focus-example { color: var(--sr-focus-muted, var(--sr-text-2)); }
.spell-input { background: var(--sr-focus-soft, var(--sr-bg)); color: var(--sr-focus-text, var(--sr-text)); border-color: var(--sr-focus-border, var(--sr-border)); }
.btn-check, .listen-btn.main, .btn-restart { background: var(--sr-focus-accent, var(--sr-primary)); color: var(--sr-focus-on-accent, #fff); }
.btn-remember { background: var(--sr-focus-accent, var(--sr-primary)); color: var(--sr-focus-on-accent, #fff); border: 1rpx solid var(--sr-focus-accent, var(--sr-primary)); }
.empty-text { color: var(--sr-focus-text, var(--sr-text)); }
.empty-hint { color: var(--sr-focus-muted, var(--sr-text-2)); }
.btn-forget { background: var(--sr-focus-card, var(--sr-card)); color: var(--sr-focus-danger, #b34f47); border: 1rpx solid var(--sr-focus-danger, #b34f47); }
.btn-play, .listen-btn, .btn-next, .btn-exit { background: var(--sr-focus-soft, var(--sr-card-2)); color: var(--sr-focus-text, var(--sr-text)); border: 1rpx solid var(--sr-focus-border, var(--sr-border)); }
.result-icon.bad, .wrong-input { color: var(--sr-focus-danger, #b34f47); }
.mark-flash { background: var(--sr-focus-accent, var(--sr-primary)); color: var(--sr-focus-on-accent, #fff); }
.complete-overlay { background: var(--sr-focus-overlay, rgba(15, 28, 24, .72)); }
.complete-card { background: var(--sr-focus-card, var(--sr-card)); border: 1rpx solid var(--sr-focus-border, var(--sr-border)); border-radius: 28rpx; box-shadow: 0 20rpx 50rpx rgba(0,0,0,.2); }
.complete-title, .stat-value { color: var(--sr-focus-text, var(--sr-text)); }
.stat-value.ok { color: var(--sr-focus-accent, var(--sr-primary)); }
.stat-value.bad { color: var(--sr-focus-danger, #b34f47); }
.stat-value.skip, .stat-label { color: var(--sr-focus-muted, var(--sr-text-2)); }
</style>
