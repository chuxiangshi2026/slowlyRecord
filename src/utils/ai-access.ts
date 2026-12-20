import { useWordsStore } from '@/stores/words'
import type {CustomAiProtocol} from '@/types/words'
import {normalizeCustomAiProtocol, resolveCustomAiEndpoint} from './custom-ai-protocol'
import { readAiAssistantEnabled } from './ai-assistant-flag'

export { AI_ASSISTANT_STORAGE_KEY, readAiAssistantEnabled, writeAiAssistantEnabled } from './ai-assistant-flag'

export const AI_LOCAL_CAPABILITIES = [
  'search_memory_content',
  'create_palace_from_knowledge',
  'mount_article_to_palace',
  'build_memory_mnemonic:local',
]

export const AI_GENERATIVE_CAPABILITIES = ['build_memory_mnemonic:custom']

export type AiProvider =
  | 'utoolsai'
  | 'openai'
  | 'custom'
  | 'deepseek'
  | 'qwen'
  | 'kimi'
  | 'glm'
  | 'ollama'
  | 'siliconflow'
  | 'minimax'
  | 'hunyuan'
  | 'qiniu'
  | 'spark'

export interface UserAiKey {
  appkey?: string
  key?: string
  baseUrl?: string
  protocol?: CustomAiProtocol
}

export interface CustomAiConfig {
  provider: AiProvider
  apiKey: string
  model: string
  endpoint: string
  protocol?: CustomAiProtocol
  useUtoolsAi?: boolean
}

export interface AiAccessStatus {
  enabled: boolean
  customAiReady: boolean
  provider?: AiProvider
  localCapabilities: string[]
  generativeCapabilities: string[]
}

interface ResolveAccessInput {
  enabled: boolean
  userKeys?: Record<string, UserAiKey | undefined>
  preferredProvider?: string
  modelOverride?: string
  hasUtoolsAi?: boolean
}


// 仅保留各 provider 的默认服务端点；模型必须由用户显式选择，不再隐式回退默认模型
const PROVIDER_DEFAULTS: Record<Exclude<AiProvider, 'utoolsai' | 'ollama'>, { endpoint: string }> = {
  openai: { endpoint: 'https://api.openai.com/v1/chat/completions' },
  custom: { endpoint: '' },
  deepseek: { endpoint: 'https://api.deepseek.com/v1/chat/completions' },
  qwen: { endpoint: 'https://dashscope.aliyuncs.com/compatible-mode/v1/chat/completions' },
  kimi: { endpoint: 'https://api.moonshot.cn/v1/chat/completions' },
  glm: { endpoint: 'https://open.bigmodel.cn/api/paas/v4/chat/completions' },
  siliconflow: { endpoint: 'https://api.siliconflow.cn/v1/chat/completions' },
  minimax: { endpoint: 'https://api.minimaxi.com/v1/chat/completions' },
  hunyuan: { endpoint: 'https://api.hunyuan.cloud.tencent.com/v1/chat/completions' },
  qiniu: { endpoint: 'https://openai.qiniu.com/v1/chat/completions' },
  spark: { endpoint: 'https://spark-api-open.xf-yun.com/v1/chat/completions' },
}

const SUPPORTED_PROVIDERS = new Set<string>([
  'openai', 'custom', 'deepseek', 'qwen', 'kimi', 'glm', 'ollama', 'utoolsai',
  'siliconflow', 'minimax', 'hunyuan', 'qiniu', 'spark',
])

export function resolveOpenAiEndpoint(baseUrl?: string, fallback = 'https://api.openai.com/v1/chat/completions'): string | null {
  const trimmed = (baseUrl || '').trim().replace(/\/+$/, '')
  if (!trimmed) return fallback
  if (!/^https?:\/\//i.test(trimmed)) return null
  if (/\/chat\/completions$/i.test(trimmed)) return trimmed
  return /^[a-z]+:\/\/[^/]+$/i.test(trimmed) ? `${trimmed}/v1/chat/completions` : `${trimmed}/chat/completions`
}

function resolveOllamaEndpoint(rawUrl: string): string | null {
  const trimmed = rawUrl.trim().replace(/\/+$/, '')
  if (!trimmed) return null
  if (!/^https?:\/\//i.test(trimmed)) return null
  return /\/api\/chat$/i.test(trimmed) ? trimmed : `${trimmed}/api/chat`
}

export function resolveProviderConfig(
  provider: string,
  entry: UserAiKey | undefined,
  modelOverride = '',
): CustomAiConfig | null {
  if (!SUPPORTED_PROVIDERS.has(provider) || provider === 'utoolsai' || !entry) return null
  const key = (entry.appkey || '').trim()
  if (!key) return null
  const override = (modelOverride || '').trim()
  // 只接受显式用途模型；旧 entry.key 不再隐式充当模型
  if (!override) return null

  if (provider === 'ollama') {
    const endpoint = resolveOllamaEndpoint(key)
    if (!endpoint) return null
    return {
      provider: 'ollama',
      apiKey: '',
      model: override,
      endpoint,
    }
  }

  if (provider === 'spark') {
    if (key.startsWith('ak-')) {
      // MaaS 平台 modelId 按用户领取的服务必填，旧平台默认 lite 对 MaaS 无意义
      if (override === 'lite') return null
      const endpoint = resolveOpenAiEndpoint(entry.baseUrl, 'https://maas-api.cn-huabei-1.xf-yun.com/v2/chat/completions')
      if (!endpoint) return null
      return { provider: 'spark', apiKey: key, model: override, endpoint }
    }
    const endpoint = resolveOpenAiEndpoint(entry.baseUrl, 'https://spark-api-open.xf-yun.com/v1/chat/completions')
    if (!endpoint) return null
    return { provider: 'spark', apiKey: key, model: override, endpoint }
  }

  const defaults = PROVIDER_DEFAULTS[provider as Exclude<AiProvider, 'utoolsai' | 'ollama'>]
  const model = override
  if (provider === 'custom') {
    const protocol = normalizeCustomAiProtocol(entry.protocol)
    try {
      return {
        provider: 'custom',
        apiKey: key,
        model,
        endpoint: resolveCustomAiEndpoint(entry.baseUrl || '', model, protocol),
        protocol,
      }
    } catch {
      return null
    }
  }
  const endpoint = resolveOpenAiEndpoint(entry.baseUrl, defaults.endpoint)
  if (!endpoint) return null
  return {
    provider: provider as AiProvider,
    apiKey: key,
    model,
    endpoint,
  }
}

export function resolveCustomAiConfig(
  userKeys: Record<string, UserAiKey | undefined> = {},
  preferredProvider?: string,
  hasUtoolsAi = false,
  modelOverride = '',
): CustomAiConfig | null {
  if (!preferredProvider || !SUPPORTED_PROVIDERS.has(preferredProvider)) return null
  if (preferredProvider === 'utoolsai') {
    const model = (modelOverride || '').trim()
    if (!hasUtoolsAi || !model) return null
    return {
      provider: 'utoolsai',
      apiKey: '',
      model,
      endpoint: 'utools.ai',
      useUtoolsAi: true,
    }
  }
  return resolveProviderConfig(preferredProvider, userKeys[preferredProvider], modelOverride)
}

export function resolveAiAccessStatus(input: ResolveAccessInput): AiAccessStatus {
  const config = resolveCustomAiConfig(
    input.userKeys || {},
    input.preferredProvider,
    !!input.hasUtoolsAi,
    input.modelOverride || '',
  )
  return {
    enabled: input.enabled,
    customAiReady: Boolean(config),
    ...(config ? { provider: config.provider } : {}),
    localCapabilities: [...AI_LOCAL_CAPABILITIES],
    generativeCapabilities: [...AI_GENERATIVE_CAPABILITIES],
  }
}

export function getAiModelSelection(): { provider: string; model: string } {
  try {
    const store = useWordsStore()
    return {
      provider: store.aiAssistantProvider || '',
      model: store.aiAssistantModel || '',
    }
  } catch {
    return { provider: '', model: '' }
  }
}

function currentDesktopAccessInput(): ResolveAccessInput {
  let userKeys: Record<string, UserAiKey | undefined> = {}
  let preferredProvider = ''
  let modelOverride = ''
  try {
    const store = useWordsStore()
    userKeys = (store.userApiKeys || {}) as unknown as Record<string, UserAiKey | undefined>
    preferredProvider = store.aiAssistantProvider || ''
    modelOverride = store.aiAssistantModel || ''
    const shared = userKeys[preferredProvider]
    const legacyOcr = (store as any).userOcrApiKeys?.[preferredProvider]
    if (preferredProvider && !shared?.appkey?.trim() && legacyOcr?.appkey?.trim()) {
      userKeys[preferredProvider] = {
        ...shared,
        appkey: legacyOcr.appkey,
        key: shared?.key || '',
      }
    }
  } catch {
    // Pinia 尚未初始化时视为未选择模型
  }
  const hasUtoolsAi = typeof window !== 'undefined' && typeof (window as any).utools?.ai === 'function'
  return {
    enabled: readAiAssistantEnabled(),
    userKeys,
    preferredProvider,
    modelOverride,
    hasUtoolsAi,
  }
}

export function getAiAccessStatus(): AiAccessStatus {
  return resolveAiAccessStatus(currentDesktopAccessInput())
}

export function getCustomAiConfig(_provider?: string): CustomAiConfig | null {
  const input = currentDesktopAccessInput()
  return resolveCustomAiConfig(
    input.userKeys || {},
    input.preferredProvider,
    !!input.hasUtoolsAi,
    input.modelOverride || '',
  )
}
