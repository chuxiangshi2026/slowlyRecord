<template>
  <view class="settings-page sr-page" :class="themeClass">
    <AppBackground />
    <view class="segment-bar sr-surface">
      <view class="segment-item" :class="{ active: activeTab === 'translate' }" @click="switchSegment('translate')">翻译引擎</view>
      <view class="segment-item" :class="{ active: activeTab === 'ai' }" @click="switchSegment('ai')">AI 对话模型</view>
    </view>

    <view v-if="activeTab === 'translate'" class="tab-body">
      <view class="sr-surface panel">
        <text class="panel-title">选择翻译引擎</text>
        <picker :range="platformOptions" range-key="label" :value="platformIndex" @change="onPlatformChange">
          <view class="select-box">
            <text>{{ platformNames[settingsPlatform] }}</text>
            <text class="select-arrow">›</text>
          </view>
        </picker>
        <text class="hint">{{ platformHint }}</text>

        <template v-if="canConfigureApiKey">
          <view class="field-label">
            <text>{{ settingsPlatform === 'openai' ? 'AppKey / API Key' : 'AppKey / SecretId' }}</text>
            <text v-if="getPlatformLink(settingsPlatform)" class="link" @click="openPlatformLink(settingsPlatform)">获取密钥</text>
          </view>
          <input class="field-input" password v-model="translateForm.appkey" placeholder="留空则清除自配密钥" />
          <view class="field-label"><text>{{ settingsPlatform === 'openai' ? '模型名称（如填写）' : 'SecretKey / Key' }}</text></view>
          <input class="field-input" password v-model="translateForm.key" placeholder="密钥或模型名称" />
          <view class="field-label"><text>服务地址（可选）</text></view>
          <input class="field-input" v-model="translateForm.baseUrl" placeholder="默认官方接口地址" />
        </template>

        <button class="sr-btn-primary save-btn" hover-class="press" @click="saveTranslation">保存并使用</button>
        <button v-if="canConfigureApiKey" class="sr-btn-secondary reset-btn" hover-class="press" @click="resetTranslationKey">清除自配密钥</button>
      </view>
    </view>

    <view v-else class="tab-body">
      <view class="sr-surface panel">
        <view class="field-label first-label"><text>AI 服务商</text></view>
        <view class="provider-grid">
          <view
            v-for="provider in AI_MODEL_PROVIDERS"
            :key="provider.id"
            class="provider-chip"
            :class="{ active: aiProvider === provider.id }"
            @click="selectAiProvider(provider.id)"
          >{{ provider.label }}</view>
        </view>

        <template v-if="aiProvider === 'ollama'">
          <view class="field-label"><text>服务地址（必填）</text></view>
          <input class="field-input" v-model="aiForm.baseUrl" placeholder="http://电脑局域网IP:11434" />
          <text class="hint">手机必须能访问这台电脑；仅限局域网测试时不要使用公网明文地址。</text>
        </template>
        <template v-else>
          <view class="field-label"><text>API Key（必填）</text></view>
          <input class="field-input" password v-model="aiForm.apiKey" placeholder="粘贴你自己的 API Key" />
          <view class="field-label"><text>服务地址（可选）</text></view>
          <input class="field-input" v-model="aiForm.baseUrl" placeholder="兼容接口地址，留空用官方地址" />
        </template>

        <view class="field-label"><text>模型名称（必填）</text></view>
        <input class="field-input" v-model="aiForm.model" :placeholder="modelPlaceholder" />
        <text class="hint">模型不会自动填写；请填你的账号实际支持的模型名。保存后不影响上面的翻译引擎选择。</text>

        <button class="sr-btn-primary save-btn" hover-class="press" @click="saveAiModel">保存模型</button>
        <button class="sr-btn-secondary test-btn" :disabled="testing" hover-class="press" @click="testConnection">{{ testing ? '正在测试…' : '测试连接' }}</button>
        <text class="cost-note">测试连接会发送极短测试请求，消耗少量你自己的模型额度。</text>
        <text class="cost-note">使用你自己的模型 Key，调用按厂商价格计费；慢记不提供免费 AI 模型。生产包需在小程序后台配置 request 合法域名。</text>
      </view>

      <view class="sr-surface panel">
        <view class="switch-row">
          <view class="switch-copy">
            <text class="panel-title">允许模型读取学习数据</text>
            <text class="hint">默认关闭。开启后，自配 AI 才可在对话中查询学习概览、搜索内容并准备加词；加词仍需你确认。旧 AI 开关不自动开启此权限。</text>
          </view>
          <switch :checked="dataAccess" :color="themeStore.primaryColor" @change="toggleDataAccess" />
        </view>
        <view class="switch-row second-switch">
          <view class="switch-copy">
            <text class="panel-title">AI 总开关（原生 Skill 与生成式数字助记）</text>
            <text class="hint">默认关闭。开启后允许微信小微通过原生 Skill 只读调用本机工具（不直接改你的数据），并允许数字记忆等模块用自配模型生成助记；关闭后两者均不可用。</text>
          </view>
          <switch :checked="nativeSkillEnabled" :color="themeStore.primaryColor" @change="toggleNativeSkill" />
        </view>
        <button class="sr-btn-secondary clear-history-btn" hover-class="press" @click="clearChatHistory">清空 AI 对话记录</button>
      </view>
    </view>
  </view>
</template>

<script setup lang="ts">
import { ref, computed } from 'vue'
import { onLoad } from '@dcloudio/uni-app'
import { useTheme } from '@/stores/useTheme'
import {
  getTranslationPlatform,
  setTranslationPlatform,
  setTranslationApiKey,
  TRANSLATION_PLATFORM_LINKS,
  type TranslationPlatform,
} from '@/stores/useUtils/translation-settings'
import {
  AI_CHAT_HISTORY_KEY,
  AI_DATA_ACCESS_KEY,
  AI_MODEL_PROVIDERS,
  AI_PREFERRED_PROVIDER_KEY,
  buildModelConfig,
  bumpAiChatGeneration,
  isModelProvider,
  testModelConnection,
  type ModelProviderId,
} from '@/utils/ai-connection'

const themeStore = useTheme()
type SettingsTab = 'translate' | 'ai'

const activeTab = ref<SettingsTab>('translate')
const translateTick = ref(0)

const platformNames: Record<string, string> = {
  mymemory: 'MyMemory 免费翻译',
  openai: 'OpenAI',
  youdao: '有道翻译',
  baidu: '百度翻译',
  ali: '阿里翻译',
  deepseek: 'DeepSeek AI',
  qwen: '通义千问',
  kimi: 'Kimi 月之暗面',
  glm: '智谱 GLM',
  ollama: 'Ollama 本地模型',
  bilibili: 'B站 Index-Translate（免密钥）',
  local: '仅离线词典',
}
const platformOptions = Object.entries(platformNames).map(([value, label]) => ({ value, label }))
const settingsPlatform = ref<TranslationPlatform>(getTranslationPlatform())
const translateForm = ref({ appkey: '', key: '', baseUrl: '' })

const platformIndex = computed(() => Math.max(0, platformOptions.findIndex((item) => item.value === settingsPlatform.value)))
const canConfigureApiKey = computed(() => !['local', 'mymemory', 'bilibili'].includes(settingsPlatform.value))
const platformHint = computed(() => {
  void translateTick.value
  if (settingsPlatform.value === 'mymemory') return '免密钥公共接口，额度有限。'
  if (settingsPlatform.value === 'local') return '只使用本机离线词典，不发起网络请求。'
  if (settingsPlatform.value === 'bilibili') return '免密钥公共接口，无需配置。'
  return '密钥只保存在本机，同步与备份导出不会发送给翻译服务之外的接收方。'
})

function loadRawKeyEntry(provider: string): Record<string, string> {
  try {
    const all = uni.getStorageSync('slowly_translation_keys') || {}
    return all && typeof all === 'object' && all[provider] ? all[provider] : {}
  } catch {
    return {}
  }
}

function loadTranslateForm() {
  const entry = loadRawKeyEntry(settingsPlatform.value)
  translateForm.value = { appkey: entry.appkey || '', key: entry.key || '', baseUrl: entry.baseUrl || '' }
}

function onPlatformChange(event: any) {
  const option = platformOptions[Number(event.detail.value)]
  if (!option) return
  settingsPlatform.value = option.value as TranslationPlatform
  loadTranslateForm()
}

function saveTranslation() {
  const form = translateForm.value
  setTranslationApiKey(settingsPlatform.value, form.appkey.trim(), form.key.trim(), form.baseUrl.trim())
  setTranslationPlatform(settingsPlatform.value)
  translateTick.value++
  uni.showToast({ title: `已使用${platformNames[settingsPlatform.value]}`, icon: 'none' })
}

function resetTranslationKey() {
  setTranslationApiKey(settingsPlatform.value, '', '', '')
  loadTranslateForm()
  uni.showToast({ title: '已清除自配密钥', icon: 'none' })
}

function getPlatformLink(platform: TranslationPlatform) {
  return TRANSLATION_PLATFORM_LINKS.find((item) => item.key === platform)
}

function openPlatformLink(platform: TranslationPlatform) {
  const info = getPlatformLink(platform)
  if (!info) return
  // #ifdef H5
  window.open(info.url, '_blank')
  // #endif
  // #ifdef MP-WEIXIN || MP-TOUTIAO
  uni.setClipboardData({ data: info.url, success: () => uni.showToast({ title: '链接已复制，请在浏览器打开', icon: 'none' }) })
  // #endif
}

function switchSegment(tab: SettingsTab) {
  activeTab.value = tab
}

onLoad((query) => {
  activeTab.value = query?.tab === 'ai' ? 'ai' : 'translate'
  loadTranslateForm()
  loadAiForm()
  dataAccess.value = readDataAccess()
  try {
    const value = uni.getStorageSync(NATIVE_SKILL_KEY)
    nativeSkillEnabled.value = value === true || value === '1' || value === 1
  } catch { nativeSkillEnabled.value = false }
})

const aiProvider = ref<ModelProviderId>('deepseek')
const aiForm = ref({ apiKey: '', model: '', baseUrl: '' })
const testing = ref(false)
const dataAccess = ref(false)
const nativeSkillEnabled = ref(false)
const NATIVE_SKILL_KEY = 'slowlyrecord_ai_assistant_enabled'

const modelPlaceholder = computed(() => ({
  deepseek: '如 deepseek-chat', openai: '如 gpt-4o-mini', qwen: '如 qwen-plus',
  kimi: '如 moonshot-v1-8k', glm: '如 glm-4-flash', ollama: '如 qwen2.5:7b',
} as Record<ModelProviderId, string>)[aiProvider.value])

function preferredProvider(): ModelProviderId {
  try {
    const saved = uni.getStorageSync(AI_PREFERRED_PROVIDER_KEY)
    if (isModelProvider(saved)) return saved
  } catch { /* ignore */ }
  const legacy = getTranslationPlatform()
  return isModelProvider(legacy) ? legacy : 'deepseek'
}

function loadAiForm() {
  aiProvider.value = preferredProvider()
  const entry = loadRawKeyEntry(aiProvider.value)
  if (aiProvider.value === 'ollama') {
    aiForm.value = { apiKey: '', model: entry.key || '', baseUrl: entry.appkey || '' }
  } else {
    aiForm.value = { apiKey: entry.appkey || '', model: entry.key || '', baseUrl: entry.baseUrl || '' }
  }
}

function selectAiProvider(provider: ModelProviderId) {
  aiProvider.value = provider
  const entry = loadRawKeyEntry(provider)
  aiForm.value = provider === 'ollama'
    ? { apiKey: '', model: entry.key || '', baseUrl: entry.appkey || '' }
    : { apiKey: entry.appkey || '', model: entry.key || '', baseUrl: entry.baseUrl || '' }
}

function persistAiForm(): boolean {
  try {
    const config = buildModelConfig(aiProvider.value, aiForm.value)
    const appkey = config.provider === 'ollama' ? config.endpoint.replace(/\/api\/chat$/, '') : config.apiKey
    setTranslationApiKey(config.provider, appkey, config.model, config.provider === 'ollama' ? '' : aiForm.value.baseUrl.trim())
    uni.setStorageSync(AI_PREFERRED_PROVIDER_KEY, config.provider)
    return true
  } catch (error: any) {
    uni.showToast({ title: error?.message || '请检查模型配置', icon: 'none' })
    return false
  }
}

function saveAiModel() {
  if (!persistAiForm()) return
  uni.showToast({ title: '模型已保存', icon: 'success' })
}

async function testConnection() {
  if (testing.value) return
  let config
  try {
    config = buildModelConfig(aiProvider.value, aiForm.value)
  } catch (error: any) {
    uni.showToast({ title: error?.message || '请补全模型配置', icon: 'none' })
    return
  }
  testing.value = true
  uni.showLoading({ title: '测试连接中' })
  try {
    await testModelConnection(config)
    uni.hideLoading()
    persistAiForm()
    uni.showToast({ title: '连接成功', icon: 'success' })
  } catch (error: any) {
    uni.hideLoading()
    const code = error?.code
    const message = code === 'DOMAIN_ERROR'
      ? '域名未加入白名单，请到 mp 后台添加 request 域名'
      : (error?.message || '连接失败，请检查网络与配置')
    uni.showModal({ title: '连接失败', content: String(message).slice(0, 180), showCancel: false, confirmColor: themeStore.primaryColor })
  } finally {
    testing.value = false
    uni.hideLoading()
  }
}

function readDataAccess(): boolean {
  try {
    const value = uni.getStorageSync(AI_DATA_ACCESS_KEY)
    return value === true || value === '1' || value === 1
  } catch {
    return false
  }
}

function toggleDataAccess(event: any) {
  dataAccess.value = !!event?.detail?.value
  try { uni.setStorageSync(AI_DATA_ACCESS_KEY, dataAccess.value ? '1' : '0') } catch { /* ignore */ }
}

function toggleNativeSkill(event: any) {
  nativeSkillEnabled.value = !!event?.detail?.value
  try { uni.setStorageSync(NATIVE_SKILL_KEY, nativeSkillEnabled.value ? '1' : '0') } catch { /* ignore */ }
}

function clearChatHistory() {
  try {
    // 先递增会话代次再清空内容：助手页在途请求据此判定旧会话已失效，不会回写复活
    bumpAiChatGeneration()
    uni.setStorageSync(AI_CHAT_HISTORY_KEY, [])
    uni.showToast({ title: '对话记录已清空', icon: 'none' })
  } catch {
    uni.showToast({ title: '清理失败，请重试', icon: 'none' })
  }
}
</script>

<style scoped>
.settings-page { padding-bottom: calc(48rpx + env(safe-area-inset-bottom)); }
.segment-bar { display: flex; padding: 8rpx; border-radius: 20rpx; margin-bottom: 26rpx; }
.segment-item { flex: 1; height: 76rpx; line-height: 76rpx; text-align: center; border-radius: 14rpx; color: var(--sr-text-2); font-size: 27rpx; }
.segment-item.active { background: var(--sr-primary-bg); color: var(--sr-primary); font-weight: 600; }
.panel { padding: 30rpx 28rpx; margin-bottom: 24rpx; }
.panel-title { display: block; font-size: 30rpx; font-weight: 600; color: var(--sr-text); }
.select-box { margin-top: 22rpx; min-height: 88rpx; padding: 0 24rpx; border-radius: 16rpx; background: var(--sr-card-2); display: flex; align-items: center; justify-content: space-between; font-size: 28rpx; color: var(--sr-text); }
.select-arrow { color: var(--sr-text-3); font-size: 32rpx; }
.field-label { display: flex; justify-content: space-between; margin: 26rpx 0 10rpx; font-size: 25rpx; color: var(--sr-text); }
.first-label { margin-top: 6rpx; }
.link { color: var(--sr-primary); font-size: 24rpx; }
.field-input { width: 100%; height: 88rpx; box-sizing: border-box; padding: 0 22rpx; background: var(--sr-bg); border: 1rpx solid var(--sr-border); border-radius: 16rpx; font-size: 27rpx; color: var(--sr-text); }
.hint { display: block; margin-top: 14rpx; font-size: 24rpx; color: var(--sr-text-2); line-height: 1.6; }
.save-btn, .reset-btn, .test-btn { margin: 28rpx 0 0; width: 100%; }
.reset-btn, .test-btn { margin-top: 16rpx; }
.press { opacity: .78; }
.provider-grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 14rpx; margin-top: 16rpx; }
.provider-chip { min-height: 72rpx; display: flex; align-items: center; justify-content: center; padding: 0 8rpx; border-radius: 14rpx; background: var(--sr-bg); border: 1rpx solid var(--sr-border); color: var(--sr-text-2); font-size: 24rpx; text-align: center; }
.provider-chip.active { background: var(--sr-primary-bg); border-color: var(--sr-primary); color: var(--sr-primary); font-weight: 600; }
.cost-note { display: block; margin-top: 12rpx; font-size: 23rpx; color: var(--sr-text-3); line-height: 1.6; }
.switch-row { display: flex; align-items: flex-start; gap: 20rpx; }
.switch-copy { flex: 1; }
.second-switch { margin-top: 26rpx; padding-top: 24rpx; border-top: 1rpx solid var(--sr-border); }
.clear-history-btn { margin-top: 28rpx; width: 100%; }
</style>