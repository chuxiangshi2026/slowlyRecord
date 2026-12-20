import type {OcrPlatform, TranslationPlatform} from '@/types/words'
import {isUtools, isWeb} from '@/adapters/platform'
import {AppInfo, OcrKeyInfo} from '../config'

export type EngineKind = 'traditional' | 'llm'
export type EngineConfig = 'none' | 'builtin' | 'required'

export interface EngineOption<T extends string = string> {
  value: T
  label: string
  kind: EngineKind
  config: EngineConfig
  /** 消耗宿主额度（如 uTools AI）：单独归入「消耗额度」分组，不放进免配置免费组 */
  quota?: boolean
}

export interface EngineGroup<T extends string = string> {
  label: string
  options: EngineOption<T>[]
}

export const TRANSLATION_ENGINE_OPTIONS: EngineOption<TranslationPlatform>[] = [
  {value: 'spark', label: '讯飞星火', kind: 'llm', config: 'builtin'},
  {value: 'local', label: '本地词典（离线）', kind: 'traditional', config: 'none'},
  {value: 'youdao', label: '有道翻译', kind: 'traditional', config: 'builtin'},
  {value: 'baidu', label: '百度翻译', kind: 'traditional', config: 'builtin'},
  {value: 'ali', label: '阿里翻译', kind: 'traditional', config: 'builtin'},
  {value: 'google', label: 'Google', kind: 'traditional', config: 'none'},
  {value: 'mymemory', label: 'MyMemory', kind: 'traditional', config: 'none'},
  {value: 'bing', label: 'Bing 网页版', kind: 'traditional', config: 'none'},
  {value: 'glm', label: '智谱 GLM', kind: 'llm', config: 'builtin'},
  {value: 'bilibili', label: 'B站 Index-Translate', kind: 'llm', config: 'none'},
  {value: 'utoolsai', label: 'uTools AI（消耗额度）', kind: 'llm', config: 'none', quota: true},
  {value: 'deepl', label: 'DeepL', kind: 'traditional', config: 'required'},
  {value: 'azure', label: '微软翻译', kind: 'traditional', config: 'required'},
  {value: 'xftrans', label: '讯飞机器翻译', kind: 'traditional', config: 'required'},
  {value: 'siliconflow', label: '硅基流动', kind: 'llm', config: 'required'},
  {value: 'deepseek', label: 'DeepSeek', kind: 'llm', config: 'required'},
  {value: 'qwen', label: '通义千问', kind: 'llm', config: 'required'},
  {value: 'kimi', label: 'Kimi', kind: 'llm', config: 'required'},
  {value: 'minimax', label: 'MiniMax', kind: 'llm', config: 'required'},
  {value: 'qiniu', label: '七牛 AI', kind: 'llm', config: 'required'},
  {value: 'openai', label: 'OpenAI', kind: 'llm', config: 'required'},
  {value: 'ollama', label: 'Ollama（需本地服务）', kind: 'llm', config: 'required'},
  {value: 'custom', label: '自定义 AI（四种协议）', kind: 'llm', config: 'required'},
]

export const OCR_ENGINE_OPTIONS: EngineOption<OcrPlatform>[] = [
  {value: 'local', label: '本地识别（离线）', kind: 'traditional', config: 'none'},
  {value: 'youdao', label: '有道 OCR', kind: 'traditional', config: 'builtin'},
  {value: 'baidu', label: '百度 OCR', kind: 'traditional', config: 'builtin'},
  {value: 'ali', label: '阿里 OCR', kind: 'traditional', config: 'builtin'},
  {value: 'bilibili', label: 'B站 Index（视觉）', kind: 'llm', config: 'none'},
  {value: 'glm', label: '智谱 GLM（视觉）', kind: 'llm', config: 'builtin'},
  {value: 'utoolsai', label: 'uTools AI（视觉，消耗额度）', kind: 'llm', config: 'none', quota: true},
  {value: 'siliconflow', label: '硅基流动 OCR', kind: 'llm', config: 'required'},
  {value: 'deepseek', label: 'DeepSeek（视觉）', kind: 'llm', config: 'required'},
]

export const TRANSLATION_KEY_PLATFORMS = TRANSLATION_ENGINE_OPTIONS
  .filter(option => option.config !== 'none')
  .map(option => option.value)
export const OCR_KEY_PLATFORMS: OcrPlatform[] = ['youdao', 'baidu', 'ali', 'siliconflow']

const hasBuiltinKey = (platform: string, ocr: boolean) => {
  const ocrKeys = OcrKeyInfo as Record<string, {appkey?: string}>
  const translationKeys = AppInfo as Record<string, {appkey?: string}>
  return Boolean((ocr ? ocrKeys[platform]?.appkey || translationKeys[platform]?.appkey : translationKeys[platform]?.appkey)?.trim())
}

export function engineRequiresKey<T extends string>(option: EngineOption<T>, ocr = false) {
  return option.config === 'required' || (option.config === 'builtin' && !hasBuiltinKey(option.value, ocr))
}

export type EngineGroupBucket = 'free' | 'quota' | 'key'

function engineBucket<T extends string>(option: EngineOption<T>, ocr: boolean): EngineGroupBucket {
  if (option.quota) return 'quota'
  return engineRequiresKey(option, ocr) ? 'key' : 'free'
}

function groupEngines<T extends string>(options: EngineOption<T>[], ocr: boolean): EngineGroup<T>[] {
  const groups: EngineGroup<T>[] = []
  for (const bucket of ['free', 'quota', 'key'] as const) {
    for (const kind of ['traditional', 'llm'] as const) {
      const groupOptions = options.filter(option => option.kind === kind && engineBucket(option, ocr) === bucket)
      if (!groupOptions.length) continue
      const configLabel = bucket === 'key' ? '需 Key' : bucket === 'quota' ? '消耗额度' : '免配置'
      const kindLabel = ocr
        ? (kind === 'llm' ? '视觉大模型' : '传统识别')
        : (kind === 'llm' ? '大模型' : '传统翻译')
      groups.push({label: `${configLabel} · ${kindLabel}`, options: groupOptions})
    }
  }
  return groups
}

export const getTranslationEngineGroups = () => groupEngines(TRANSLATION_ENGINE_OPTIONS, false)

/**
 * 设置页与翻译页共用的引擎列表：过滤当前平台不可用的引擎。
 * 必须在两端共用，否则两处下拉会逐渐漂移。
 */
export const getAvailableTranslationEngineGroups = () => {
  const web = isWeb()
  return getTranslationEngineGroups()
    .map(group => ({
      ...group,
      options: group.options.filter(option =>
        // 商店构建下架 Bing 网页版（审核合规），Web 端本就不支持该引擎
        (option.value !== 'utoolsai' || isUtools()) && (option.value !== 'bing' || (!web && !__STORE_BUILD__))
      ),
    }))
    .filter(group => group.options.length > 0)
}
export const getOcrEngineGroups = () => groupEngines(OCR_ENGINE_OPTIONS, true)

/**
 * AI 助手用途：只列支持对话的模型 provider，不提供任何免费分组。
 * uTools AI 只能手动选择，并明确标注消耗额度。
 */
export const AI_MODEL_PROVIDER_OPTIONS: EngineOption<TranslationPlatform>[] = [
  {value: 'utoolsai', label: 'uTools AI（消耗 uTools AI 额度）', kind: 'llm', config: 'none', quota: true},
  {value: 'openai', label: 'OpenAI', kind: 'llm', config: 'required'},
  {value: 'custom', label: '自定义 AI（四种协议）', kind: 'llm', config: 'required'},
  {value: 'deepseek', label: 'DeepSeek', kind: 'llm', config: 'required'},
  {value: 'qwen', label: '通义千问', kind: 'llm', config: 'required'},
  {value: 'kimi', label: 'Kimi', kind: 'llm', config: 'required'},
  {value: 'glm', label: '智谱 GLM', kind: 'llm', config: 'required'},
  {value: 'siliconflow', label: '硅基流动', kind: 'llm', config: 'required'},
  {value: 'minimax', label: 'MiniMax', kind: 'llm', config: 'required'},
  {value: 'hunyuan', label: '腾讯混元', kind: 'llm', config: 'required'},
  {value: 'qiniu', label: '七牛 AI', kind: 'llm', config: 'required'},
  {value: 'spark', label: '讯飞星火（自配 Key）', kind: 'llm', config: 'required'},
  {value: 'ollama', label: 'Ollama（本地服务）', kind: 'llm', config: 'required'},
]

export const getAiModelProviderOptions = () => [...AI_MODEL_PROVIDER_OPTIONS]
export const getAiModelProviderGroups = (): EngineGroup<TranslationPlatform>[] => [
  {label: '支持对话的模型', options: getAiModelProviderOptions()},
]
// 兼容调用侧命名
export const AI_CHAT_PROVIDER_OPTIONS = AI_MODEL_PROVIDER_OPTIONS
export const getAiProviderOptions = getAiModelProviderOptions
export const getAiProviderGroups = getAiModelProviderGroups

export const getTranslationEngine = (platform: string) =>
  TRANSLATION_ENGINE_OPTIONS.find(option => option.value === platform)

export const getOcrEngine = (platform: string) =>
  OCR_ENGINE_OPTIONS.find(option => option.value === platform)
