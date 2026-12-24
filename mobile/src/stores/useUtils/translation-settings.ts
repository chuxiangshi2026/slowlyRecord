/**
 * 翻译设置管理 - 轻量模块，主包 profile.vue 可安全引用
 * 仅包含平台选择、密钥管理、链接配置，不含翻译引擎和签名算法
 */

import type { TranslationPlatform } from './types'

export type { TranslationPlatform }

import { DefaultApiKeys } from '@/config'

// ==================== 翻译设置管理 ====================

const STORAGE_KEY_TRANSLATION_PLATFORM = 'slowly_translation_platform'
const STORAGE_KEY_TRANSLATION_KEYS = 'slowly_translation_keys'

export const TRANSLATION_PLATFORM_LINKS: { name: string; key: TranslationPlatform; content: string; url: string }[] = [
  { name: '有道', key: 'youdao', content: '申请有道密钥', url: 'https://ai.youdao.com/console/#/service-singleton/text-translation' },
  { name: '阿里', key: 'ali', content: '申请阿里密钥', url: 'https://mt.console.aliyun.com/service' },
  { name: '百度', key: 'baidu', content: '申请百度密钥', url: 'https://fanyi-api.baidu.com/choose' },
  { name: '阿里千问', key: 'qwen', content: '申请千问密钥', url: 'https://bailian.console.aliyun.com/cn-beijing/?tab=model#/efm/model_experience_center/text' },
  { name: 'DeepSeek', key: 'deepseek', content: '申请DeepSeek密钥', url: 'https://platform.deepseek.com/usage' },
  { name: 'Kimi', key: 'kimi', content: '申请Kimi密钥', url: 'https://platform.moonshot.cn/console/account' },
  { name: 'Ollama', key: 'ollama', content: '下载Ollama', url: 'https://ollama.com/download' },
  { name: '智谱GLM', key: 'glm', content: '申请GLM密钥（有免费额度）', url: 'https://open.bigmodel.cn/usercenter/apikeys' },
]

export let currentPlatform: TranslationPlatform = 'glm'

export interface TranslationKeyConfig {
  appkey: string
  key: string
  /** 兼容接口的服务地址（自定义网关时使用），其他平台一般不用 */
  baseUrl?: string
}

const SUPPORTED_PLATFORMS: readonly TranslationPlatform[] = [
  'mymemory', 'youdao', 'baidu', 'ali', 'tencent', 'deepseek',
  'qwen', 'kimi', 'glm', 'ollama', 'bilibili', 'local',
]

function isSupportedPlatform(value: unknown): value is TranslationPlatform {
  return typeof value === 'string' && (SUPPORTED_PLATFORMS as readonly string[]).includes(value)
}

function loadTranslationSettings() {
  try {
    const saved = uni.getStorageSync(STORAGE_KEY_TRANSLATION_PLATFORM)
    if (isSupportedPlatform(saved)) {
      currentPlatform = saved
    }
    // 已停服机器翻译引擎回退默认引擎
    if (currentPlatform === 'tencent') currentPlatform = 'glm'
  } catch { /* ignore */ }
}

try { loadTranslationSettings() } catch { /* ignore */ }

const userApiKeys: Record<TranslationPlatform, TranslationKeyConfig> = (() => {
  try {
    const saved = uni.getStorageSync(STORAGE_KEY_TRANSLATION_KEYS)
    if (saved && typeof saved === 'object') return saved
  } catch { /* ignore */ }
  return {} as Record<TranslationPlatform, TranslationKeyConfig>
})()

export function setTranslationPlatform(platform: TranslationPlatform) {
  // 停服或已从移动端移除的历史引擎统一回退默认引擎
  if (platform === 'tencent' || !isSupportedPlatform(platform)) platform = 'glm'
  currentPlatform = platform
  try { uni.setStorageSync(STORAGE_KEY_TRANSLATION_PLATFORM, platform) } catch { /* ignore */ }
}

export function getTranslationPlatform(): TranslationPlatform {
  return currentPlatform
}

export function getTranslationApiKey(provider: TranslationPlatform): TranslationKeyConfig {
  const userKey = userApiKeys[provider]
  const defaultKey = DefaultApiKeys[provider]
  const appkey = (userKey?.appkey?.trim()) ? userKey.appkey.trim() : (defaultKey?.appkey || '')
  const key = (userKey?.key?.trim()) ? userKey.key.trim() : (defaultKey?.key || '')
  const baseUrl = userKey?.baseUrl?.trim() || ''
  return baseUrl ? { appkey, key, baseUrl } : { appkey, key }
}

export function setTranslationApiKey(provider: TranslationPlatform, appkey: string, key: string, baseUrl = '') {
  if (!userApiKeys[provider]) userApiKeys[provider] = { appkey: '', key: '' }
  userApiKeys[provider].appkey = appkey
  userApiKeys[provider].key = key
  if (baseUrl.trim()) userApiKeys[provider].baseUrl = baseUrl.trim()
  else delete userApiKeys[provider].baseUrl
  try { uni.setStorageSync(STORAGE_KEY_TRANSLATION_KEYS, userApiKeys) } catch { /* ignore */ }
}

export function hasCustomTranslationApiKey(provider: TranslationPlatform): boolean {
  const uk = userApiKeys[provider]
  return !!(uk?.appkey?.trim())
}

/** 该引擎是否具备可用凭证（用户自填或非敏感默认值） */
export function hasUsableTranslationApiKey(provider: TranslationPlatform): boolean {
  return !!getTranslationApiKey(provider).appkey
}

/**
 * 解析实际使用的引擎：未配置凭证的在线引擎统一回落到 MyMemory 免费接口，
 * 避免内置密钥下线后翻译直接不可用；local / mymemory 原样返回。
 */
export function resolveEffectiveTranslationPlatform(provider: TranslationPlatform): TranslationPlatform {
  // local / mymemory / bilibili（免密钥）无需 API Key，直接生效
  if (provider === 'local' || provider === 'mymemory' || provider === 'bilibili') return provider
  return hasUsableTranslationApiKey(provider) ? provider : 'mymemory'
}

export function applyTranslationSettings(settings?: {
  translationPlatform?: TranslationPlatform
  keys?: Record<string, { appkey: string; key: string }>
}) {
  if (!settings) return

  if (settings.translationPlatform) {
    setTranslationPlatform(settings.translationPlatform)
  }

  if (settings.keys && typeof settings.keys === 'object') {
    Object.entries(settings.keys).forEach(([platform, value]) => {
      if (!value || typeof value !== 'object') return
      setTranslationApiKey(platform as TranslationPlatform, value.appkey || '', value.key || '', (value as any).baseUrl || '')
    })
  }
}
