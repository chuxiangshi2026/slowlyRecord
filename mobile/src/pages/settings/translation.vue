<template>
  <view class="settings-page sr-page" :class="themeClass">
    <AppBackground />
    <view class="panel sr-surface">
      <text class="panel-title">选择翻译引擎</text>
      <picker :range="platformOptions" range-key="label" :value="platformIndex" @change="onPlatformChange">
        <view class="select-box">
          <text>{{ platformNames[settingsPlatform] || '免费翻译' }}</text>
          <text class="select-arrow">›</text>
        </view>
      </picker>
      <text class="hint">{{ platformHint }}</text>

      <template v-if="canConfigureApiKey">
        <view class="field-label">
          <text>AppKey / SecretId</text>
          <text v-if="getPlatformLink(settingsPlatform)" class="link" @click="openPlatformLink(settingsPlatform)">获取密钥</text>
        </view>
        <input class="field-input" password v-model="translateForm.appkey" placeholder="留空则清除自配密钥" />
        <view class="field-label"><text>SecretKey / Key</text></view>
        <input class="field-input" password v-model="translateForm.key" placeholder="密钥或模型名称" />
        <view class="field-label"><text>服务地址（可选）</text></view>
        <input class="field-input" v-model="translateForm.baseUrl" placeholder="默认官方接口地址" />
      </template>

      <button class="sr-btn-primary save-btn" hover-class="press" @click="saveTranslation">保存并使用</button>
      <button v-if="canConfigureApiKey" class="sr-btn-secondary reset-btn" hover-class="press" @click="resetTranslationKey">清除自配密钥</button>
    </view>
  </view>
</template>

<script setup lang="ts">
import { ref, computed } from 'vue'
import { onLoad } from '@dcloudio/uni-app'
import {
  getTranslationPlatform,
  setTranslationPlatform,
  setTranslationApiKey,
  TRANSLATION_PLATFORM_LINKS,
  type TranslationPlatform,
} from '@/stores/useUtils/translation-settings'

const translateTick = ref(0)

const platformNames: Record<string, string> = {
  mymemory: 'MyMemory 免费翻译',
  youdao: '有道翻译',
  baidu: '百度翻译',
  ali: '阿里翻译',
  deepseek: 'DeepSeek 翻译',
  qwen: '通义千问翻译',
  kimi: 'Kimi 翻译',
  glm: '智谱 GLM 翻译',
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
  if (settingsPlatform.value === 'mymemory') return '免密钥公共翻译接口，额度有限。'
  if (settingsPlatform.value === 'local') return '只使用本机离线词典，不发起网络请求。'
  if (settingsPlatform.value === 'bilibili') return '免密钥公共翻译接口，无需配置。'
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
  uni.showToast({ title: `已使用${platformNames[settingsPlatform.value] || '所选翻译引擎'}`, icon: 'none' })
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

onLoad(() => {
  loadTranslateForm()
})
</script>

<style scoped>
.settings-page { padding-bottom: calc(48rpx + env(safe-area-inset-bottom)); }
.panel { padding: 30rpx 28rpx; margin-bottom: 24rpx; }
.panel-title { display: block; font-size: 30rpx; font-weight: 600; color: var(--sr-text); }
.select-box { margin-top: 22rpx; min-height: 88rpx; padding: 0 24rpx; border-radius: 16rpx; background: var(--sr-card-2); display: flex; align-items: center; justify-content: space-between; font-size: 28rpx; color: var(--sr-text); }
.select-arrow { color: var(--sr-text-3); font-size: 32rpx; }
.field-label { display: flex; justify-content: space-between; margin: 26rpx 0 10rpx; font-size: 25rpx; color: var(--sr-text); }
.link { color: var(--sr-primary); font-size: 24rpx; }
.field-input { width: 100%; height: 88rpx; box-sizing: border-box; padding: 0 22rpx; background: var(--sr-bg); border: 1rpx solid var(--sr-border); border-radius: 16rpx; font-size: 27rpx; color: var(--sr-text); }
.hint { display: block; margin-top: 14rpx; font-size: 24rpx; color: var(--sr-text-2); line-height: 1.6; }
.save-btn, .reset-btn { margin: 28rpx 0 0; width: 100%; }
.reset-btn { margin-top: 16rpx; }
.press { opacity: .78; }
</style>
