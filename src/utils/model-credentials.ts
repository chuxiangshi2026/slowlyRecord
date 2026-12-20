import type {OcrPlatform, TranslationPlatform} from '@/types/words'
import {AppInfo, OcrKeyInfo} from '@/config.ts'
import {AI_MODEL_PROVIDER_OPTIONS, getOcrEngine, getTranslationEngine} from '@/utils/engine-options'

/** 翻译与 OCR 共用同一份凭据槽（user-set.keys / userApiKeys）的 provider */
export const SHARED_CREDENTIAL_PLATFORMS: TranslationPlatform[] = [
  'youdao', 'baidu', 'ali', 'siliconflow', 'deepseek', 'glm', 'utoolsai',
]

export const getSharedCredentialPlatforms = () => [...SHARED_CREDENTIAL_PLATFORMS]

export function isSharedCredentialPlatform(platform: string): boolean {
  return (SHARED_CREDENTIAL_PLATFORMS as string[]).includes(platform)
}

export type ModelPurpose = 'translation' | 'ocr'

/** 只有大模型 provider 支持模型 ID 覆盖；传统引擎第二个字段是 SecretKey，不能被覆盖 */
export function isModelEditablePlatform(platform: string, purpose: ModelPurpose): boolean {
  if (purpose === 'ocr') {
    const ocrPlatform = platform as OcrPlatform
    if (!getOcrEngine(ocrPlatform)) {
      const translation = getTranslationEngine(platform)
      return translation?.kind === 'llm'
    }
    return getOcrEngine(ocrPlatform)?.kind === 'llm'
  }
  const translation = getTranslationEngine(platform)
  if (translation) return translation.kind === 'llm'
  // 旧版遗留但不在设置页展示的 LLM 翻译平台（如 hunyuan）仍支持显式模型
  return AI_MODEL_PROVIDER_OPTIONS.some(option => option.value === platform)
}

/** provider 在每个用途下的默认模型（不含用户模型覆盖） */
export function getDefaultPlatformModel(platform: string, purpose: ModelPurpose): string {
  const translationModel = (AppInfo as Record<string, { key?: string } | undefined>)[platform]?.key?.trim() || ''
  const ocrModel = (OcrKeyInfo as Record<string, { key?: string } | undefined>)[platform]?.key?.trim() || ''
  if (purpose === 'ocr') return ocrModel || translationModel
  return translationModel || ocrModel
}

export function canApplyModelOverride(params: {
  provider: string
  purpose: ModelPurpose
  ownAppkey: boolean
  hasBuiltinAppkey: boolean
}): boolean {
  if (!isModelEditablePlatform(params.provider, params.purpose)) return false
  // 使用内置共享 key 时禁止覆盖模型，避免把内置 key 持有人的额度引向付费模型
  return params.ownAppkey || !params.hasBuiltinAppkey
}

/** 是否允许把用途级模型覆盖应用到当前请求 */
export function shouldApplyModelOverride(params: {
  provider: string
  selectedProvider: string
  purpose: ModelPurpose
  override: string
  ownAppkey: boolean
  hasBuiltinAppkey: boolean
}): boolean {
  const override = (params.override || '').trim()
  if (!override) return false
  if (params.provider !== params.selectedProvider) return false
  return canApplyModelOverride(params)
}

export function hasBuiltinAppkey(platform: string): boolean {
    // Ollama 的 appkey 是本地服务地址（有默认 localhost），不是内置共享凭证
    if (platform === 'ollama') return false
    const translationAppkey = (AppInfo as Record<string, { appkey?: string } | undefined>)[platform]?.appkey?.trim()
  const ocrAppkey = (OcrKeyInfo as Record<string, { appkey?: string } | undefined>)[platform]?.appkey?.trim()
  return Boolean(translationAppkey || ocrAppkey)
}

export interface AiProviderKeyLike {
  appkey?: string
  key?: string
  baseUrl?: string
}

/** AI 助手模型状态：按真实配置/可用性展示，缺 Key 或环境不可用时不伪装可用 */
export function getAiProviderStatusText(params: {
  provider: string
  label: string
  config: { model?: string } | null
  keyEntry?: AiProviderKeyLike
  modelOverride?: string
  hasUtoolsAi: boolean
}): string {
  const {provider, label, config} = params
  if (!provider) return '未选择（不调用模型）'
  if (config) {
    const model = (config.model || '').trim()
    return model ? `${label} · ${model}` : label
  }
  if (provider === 'utoolsai') {
    return params.hasUtoolsAi ? `${label} · 当前不可用` : `${label} · 当前环境不可用`
  }
  const appkey = params.keyEntry?.appkey?.trim() || ''
  if (!appkey) {
    return provider === 'ollama' ? `${label} · 未配置本地服务地址` : `${label} · 未配置 API Key`
  }
  if (provider === 'ollama') return `${label} · 服务地址无效`
  if (provider === 'custom') {
    const model = ((params.modelOverride || '').trim() || params.keyEntry?.key?.trim() || '')
    if (!model) return `${label} · 未填写模型 ID`
    if (!params.keyEntry?.baseUrl?.trim()) return `${label} · 未配置服务地址`
    return `${label} · 服务地址无效`
  }
  if (params.keyEntry?.baseUrl?.trim()) return `${label} · 服务地址无效`
  return `${label} · 配置不可用`
}
