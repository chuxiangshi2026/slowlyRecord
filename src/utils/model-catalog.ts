import type { CustomAiProtocol } from '@/types/words'
import { normalizeCustomAiProtocol } from './custom-ai-protocol'
import { BUNDLED_MODEL_CATALOG } from '../data/model-catalog'

export type ModelCatalogKind = 'chat' | 'embedding' | 'image' | 'audio' | 'rerank' | 'ocr' | 'other'

export interface ModelCatalogItem {
  id: string
  label?: string
  source: 'online' | 'bundled'
  kind?: ModelCatalogKind
  capabilities?: { chat?: boolean; vision?: boolean; tools?: boolean }
  recommended?: boolean
  note?: string
}

export interface ModelCatalogCredential {
  appkey?: string
  key?: string
  baseUrl?: string
  protocol?: CustomAiProtocol
}

export interface ModelCatalogOptions {
  force?: boolean
  fetchImpl?: typeof fetch
  hasUtoolsAi?: boolean
  now?: number
}

export interface ModelCatalogResult {
  provider: string
  items: ModelCatalogItem[]
  source: 'online' | 'bundled' | 'mixed'
  fetchedAt: number
  warning?: string
}

type CatalogErrorKind = 'config' | 'auth' | 'http' | 'network' | 'timeout' | 'empty' | 'format'

class ModelCatalogError extends Error {
  readonly kind: CatalogErrorKind

  constructor(message: string, kind: CatalogErrorKind) {
    super(message)
    this.name = 'ModelCatalogError'
    this.kind = kind
  }
}

const MODEL_CATALOG_TIMEOUT_MS = 12_000
const MAX_GEMINI_PAGES = 20
const catalogCache = new Map<string, ModelCatalogResult>()

const SUPPORTED_PROVIDERS = new Set<string>([
  'deepseek', 'openai', 'custom', 'qwen', 'kimi', 'glm', 'siliconflow',
  'minimax', 'hunyuan', 'qiniu', 'spark', 'ollama', 'utoolsai',
])

const PROVIDER_LABELS: Record<string, string> = {
  deepseek: 'DeepSeek',
  openai: 'OpenAI',
  custom: '自定义 AI',
  qwen: '通义千问',
  kimi: 'Kimi',
  glm: '智谱 GLM',
  siliconflow: '硅基流动',
  minimax: 'MiniMax',
  hunyuan: '腾讯混元',
  qiniu: '七牛 AI',
  spark: '讯飞星火',
  ollama: 'Ollama',
  utoolsai: 'uTools AI',
}

const DEFAULT_API_BASES: Record<string, string> = {
  openai: 'https://api.openai.com/v1',
  deepseek: 'https://api.deepseek.com',
  qwen: 'https://dashscope.aliyuncs.com/compatible-mode/v1',
  kimi: 'https://api.moonshot.cn/v1',
  glm: 'https://open.bigmodel.cn/api/paas/v4',
  siliconflow: 'https://api.siliconflow.cn/v1',
  minimax: 'https://api.minimaxi.com/v1',
  hunyuan: 'https://api.hunyuan.cloud.tencent.com/v1',
  qiniu: 'https://openai.qiniu.com/v1',
}

const DERIVED_ENDPOINT_PROVIDERS = new Set<string>([
  'qwen', 'kimi', 'glm', 'minimax', 'hunyuan', 'qiniu', 'spark',
])

const FALLBACK_ERROR_KINDS = new Set<CatalogErrorKind>(['network', 'timeout', 'http', 'format'])

const providerLabel = (provider: string) => PROVIDER_LABELS[provider] || provider

const trimUrl = (url: string) => url.trim().replace(/\/+$/, '')

const isValidHttpUrl = (url: string) => /^https?:\/\/[^\s]+$/i.test(url)

function hashIdentity(input: string): string {
  let h1 = 0xdeadbeef
  let h2 = 0x41c6ce57
  for (let index = 0; index < input.length; index++) {
    const code = input.charCodeAt(index)
    h1 = Math.imul(h1 ^ code, 2654435761)
    h2 = Math.imul(h2 ^ code, 1597334677)
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909)
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909)
  return `${(h1 >>> 0).toString(16).padStart(8, '0')}${(h2 >>> 0).toString(16).padStart(8, '0')}`
}

function buildCacheKey(
  provider: string,
  credential: ModelCatalogCredential = {},
  options: Pick<ModelCatalogOptions, 'hasUtoolsAi'> = {},
): string {
  const cred = credential || {}
  const protocol = provider === 'custom'
    ? normalizeCustomAiProtocol(cred.protocol)
    : (cred.protocol || '')
  const utoolsHost = provider === 'utoolsai'
    ? (options.hasUtoolsAi === false ? 'host:off' : 'host:on')
    : ''
  const identity = [
    provider,
    cred.appkey || '',
    cred.key || '',
    cred.baseUrl || '',
    protocol,
    utoolsHost,
  ].join('\u0000')
  return `${provider}:${hashIdentity(identity)}`
}

/** 测试专用：读取缓存标识以验证不含明文凭据/地址/协议。 */
export function __getModelCatalogCacheKeyForTests(
  provider: string,
  credential: ModelCatalogCredential = {},
  options: Pick<ModelCatalogOptions, 'hasUtoolsAi'> = {},
): string {
  return buildCacheKey(provider, credential, options)
}

function cloneItem(item: ModelCatalogItem): ModelCatalogItem {
  return {
    ...item,
    ...(item.capabilities ? { capabilities: { ...item.capabilities } } : {}),
  }
}

function cloneResult(result: ModelCatalogResult): ModelCatalogResult {
  return {
    ...result,
    items: result.items.map(cloneItem),
    ...(result.warning ? { warning: result.warning } : {}),
  }
}

export function getBundledProviderModels(provider: string): ModelCatalogItem[] {
  const seeds = BUNDLED_MODEL_CATALOG[provider]
  if (!seeds) return []
  return seeds.map(seed => {
    const kind: ModelCatalogKind = seed.kind || 'chat'
    const capabilities = { ...(seed.capabilities || {}) }
    if (capabilities.chat === undefined) capabilities.chat = kind === 'chat'
    return {
      id: seed.id,
      ...(seed.label ? { label: seed.label } : {}),
      source: 'bundled' as const,
      kind,
      capabilities,
      ...(seed.recommended ? { recommended: true } : {}),
      ...(seed.note ? { note: seed.note } : {}),
    }
  })
}

export function hasProviderCatalog(provider: string): boolean {
  return SUPPORTED_PROVIDERS.has(provider) && getBundledProviderModels(provider).length > 0
}

export function clearModelCatalogCacheForTests(): void {
  catalogCache.clear()
}

function classifyModelId(raw: string): ModelCatalogKind {
  const value = raw.trim().toLowerCase()
  if (!value) return 'other'
  if (/rerank/.test(value)) return 'rerank'
  if (/embedding|embed(?!ded)|text-embed|nomic-embed|(^|[/\-_.:])(bge|m3e|e5|gte)([/\-_.:]|$)/.test(value)) {
    return 'embedding'
  }
  if (/(^|[/\-_.:])(whisper|tts|speech|audio|asr|voice|cosyvoice|sensevoice|paraformer|chattts|music)([/\-_.:]|$)|tts-|gpt-4o-audio|realtime|transcribe/.test(value)) {
    return 'audio'
  }
  if (/(^|[/\-_.:])(dall-e|dalle|gpt-image|image|images|flux|sdxl|stable-diffusion|midjourney|imagen|seedream|wanx|cogview|kolors|recraft|ideogram)([/\-_.:]|$)|dall-e|gpt-image|flux|sdxl|stable-diffusion|midjourney|imagen|seedream|cogview/.test(value)) {
    return 'image'
  }
  if (/(^|[/\-_.:])(ocr)([/\-_.:]|$)|ocr/.test(value)) {
    return 'ocr'
  }
  if (/moderation|(^|[/\-_.:])(davinci|babbage|curie|ada)([/\-_.:]|$)|sora/.test(value)) {
    return 'other'
  }
  return 'chat'
}

function classifyRawModel(id: string, raw: any): ModelCatalogKind {
  const byId = classifyModelId(id)
  if (byId !== 'chat') return byId
  const hints = [
    raw?.type,
    raw?.task,
    raw?.sub_type,
    raw?.model_type,
    raw?.kind,
    typeof raw?.capabilities?.type === 'string' ? raw.capabilities.type : '',
  ].filter((value): value is string => typeof value === 'string' && value.trim() !== '')
  const hintText = hints.join(' ').trim()
  if (!hintText) return 'chat'
  const byHint = classifyModelId(hintText)
  if (byHint !== 'chat') return byHint
  if (raw?.capabilities && raw.capabilities.chat === false) return 'other'
  return 'chat'
}

function hasCapabilityToken(value: unknown, tokens: string[]): boolean {
  if (typeof value === 'string') {
    const lower = value.toLowerCase()
    return tokens.some(token => lower === token || lower.includes(token))
  }
  if (Array.isArray(value)) return value.some(entry => hasCapabilityToken(entry, tokens))
  if (value && typeof value === 'object') {
    return Object.entries(value as Record<string, unknown>).some(([key, flag]) => {
      if (flag !== true) return false
      const lower = key.toLowerCase()
      return tokens.some(token => lower === token || lower.includes(token))
    })
  }
  return false
}

function detectVision(raw: any): boolean | undefined {
  if (typeof raw?.vision === 'boolean') return raw.vision
  if (typeof raw?.capabilities?.vision === 'boolean') return raw.capabilities.vision
  const modalities = raw?.metadata?.input_modalities
    ?? raw?.input_modalities
    ?? raw?.architecture?.input_modalities
    ?? raw?.metadata?.modalities?.input
    ?? raw?.modalities?.input
  if (Array.isArray(modalities)) {
    return modalities.some(item => String(item).toLowerCase().includes('image')) ? true : undefined
  }
  if (raw?.metadata?.vision === true || raw?.supports_vision === true || raw?.vision_support === true) return true
  if (hasCapabilityToken(raw?.api_capabilities, ['vision', 'image'])) return true
  if (hasCapabilityToken(raw?.features, ['vision', 'image'])) return true
  return undefined
}

function detectTools(raw: any): boolean | undefined {
  if (typeof raw?.tools === 'boolean') return raw.tools
  if (typeof raw?.capabilities?.tools === 'boolean') return raw.capabilities.tools
  if (typeof raw?.capabilities?.function_calling === 'boolean') return raw.capabilities.function_calling
  if (typeof raw?.capabilities?.tool_use === 'boolean') return raw.capabilities.tool_use
  if (typeof raw?.supports_tools === 'boolean') return raw.supports_tools
  if (typeof raw?.tool_calling === 'boolean') return raw.tool_calling
  if (typeof raw?.tool_call === 'boolean') return raw.tool_call
  const tokens = ['tools', 'tool', 'function_calling', 'function-call', 'tool_use', 'tool-use', 'tool_calling', 'tool-calling', 'functions']
  if (hasCapabilityToken(raw?.api_capabilities, tokens)) return true
  if (hasCapabilityToken(raw?.capabilities, tokens)) return true
  if (hasCapabilityToken(raw?.features, tokens)) return true
  if (hasCapabilityToken(raw?.supported_features, tokens)) return true
  if (hasCapabilityToken(raw?.supported_parameters, tokens)) return true
  if (hasCapabilityToken(raw?.tools, tokens)) return true
  return undefined
}

function buildItemFromRaw(
  id: string,
  raw: any,
  source: 'online' | 'bundled',
  options: { label?: string; note?: string } = {},
): ModelCatalogItem {
  const kind = classifyRawModel(id, raw)
  const capabilities: { chat?: boolean; vision?: boolean; tools?: boolean } = { chat: kind === 'chat' }
  if (kind === 'chat') {
    const vision = detectVision(raw)
    const tools = detectTools(raw)
    if (vision !== undefined) capabilities.vision = vision
    if (tools !== undefined) capabilities.tools = tools
  } else if (kind === 'ocr') {
    capabilities.vision = true
  }
  const fallbackLabel = typeof raw?.display_name === 'string'
    ? raw.display_name.trim()
    : (typeof raw?.displayName === 'string' ? raw.displayName.trim() : '')
  const label = (options.label || fallbackLabel || (typeof raw?.label === 'string' ? raw.label.trim() : '')).trim()
  const note = (options.note || (typeof raw?.note === 'string' ? raw.note.trim() : '')).trim()
  const item: ModelCatalogItem = { id, source, kind, capabilities }
  if (label) item.label = label
  if (raw?.recommended === true) item.recommended = true
  if (note) item.note = note
  return item
}

function resolveApiBase(rawBaseUrl: string | undefined, defaultApiBase: string, label: string): string {
  const raw = trimUrl(rawBaseUrl || '')
  if (!raw) return defaultApiBase
  if (!isValidHttpUrl(raw)) {
    throw new ModelCatalogError(`${label}服务地址需以 http:// 或 https:// 开头`, 'config')
  }
  if (/\/chat\/completions$/i.test(raw)) return raw.replace(/\/chat\/completions$/i, '')
  if (/\/responses$/i.test(raw)) return raw.replace(/\/responses$/i, '')
  if (/\/messages$/i.test(raw)) return raw.replace(/\/messages$/i, '')
  if (/\/models$/i.test(raw)) return raw.replace(/\/models$/i, '')
  if (/^[a-z]+:\/\/[^/]+$/i.test(raw)) return `${raw}/v1`
  return raw
}

function resolveProviderModelsUrl(provider: string, credential: ModelCatalogCredential, apiKey: string): string {
  const label = providerLabel(provider)
  let defaultBase = DEFAULT_API_BASES[provider] || ''
  if (provider === 'spark') {
    defaultBase = apiKey.startsWith('ak-')
      ? 'https://maas-api.cn-huabei-1.xf-yun.com/v2'
      : 'https://spark-api-open.xf-yun.com/v1'
  }
  const apiBase = resolveApiBase(credential.baseUrl, defaultBase, label)
  if (provider === 'siliconflow') return `${apiBase}/models?sub_type=chat`
  return `${apiBase}/models`
}

function resolveOllamaTagsUrl(credential: ModelCatalogCredential): string {
  const raw = trimUrl((credential.appkey || '').trim() || (credential.baseUrl || '').trim())
  if (!raw) throw new ModelCatalogError('请先填写 Ollama 服务地址', 'config')
  if (!isValidHttpUrl(raw)) {
    throw new ModelCatalogError('Ollama 服务地址需以 http:// 或 https:// 开头', 'config')
  }
  if (/\/api\/tags$/i.test(raw)) return raw
  if (/\/api\/chat$/i.test(raw)) return raw.replace(/\/api\/chat$/i, '/api/tags')
  return `${raw}/api/tags`
}

function resolveGeminiModelsUrl(baseUrl: string): string {
  const raw = trimUrl(baseUrl)
  const label = providerLabel('custom')
  if (!raw) throw new ModelCatalogError('请先填写自定义服务的 API 地址', 'config')
  if (!isValidHttpUrl(raw)) {
    throw new ModelCatalogError(`${label}服务地址需以 http:// 或 https:// 开头`, 'config')
  }
  if (/\/models$/i.test(raw)) return raw
  if (/\/models\/[^/]+:generateContent(?:\?.*)?$/i.test(raw)) {
    return raw.replace(/\/models\/[^/]+:generateContent.*$/i, '/models')
  }
  if (/\/models\/[^/]+$/i.test(raw)) return raw.replace(/\/models\/[^/]+$/i, '/models')
  if (/^[a-z]+:\/\/[^/]+$/i.test(raw)) return `${raw}/v1beta/models`
  return `${raw}/models`
}

function requireApiKey(provider: string, credential: ModelCatalogCredential): string {
  const apiKey = (credential.appkey || '').trim()
  if (!apiKey) {
    throw new ModelCatalogError(`请先填写 ${providerLabel(provider)} API Key`, 'config')
  }
  return apiKey
}

function resolveFetchImpl(options: ModelCatalogOptions): typeof fetch {
  const fetchImpl = options.fetchImpl || (typeof fetch !== 'undefined' ? fetch : undefined)
  if (!fetchImpl) throw new ModelCatalogError('当前环境无法发起网络请求', 'network')
  return fetchImpl
}

const timeoutMessage = (provider: string) =>
  `${providerLabel(provider)} 模型列表请求超时（${Math.round(MODEL_CATALOG_TIMEOUT_MS / 1000)} 秒），请稍后重试`

async function fetchCatalogJson(
  provider: string,
  url: string,
  headers: Record<string, string> | undefined,
  options: ModelCatalogOptions,
): Promise<any> {
  const label = providerLabel(provider)
  const fetchImpl = resolveFetchImpl(options)
  const controller = new AbortController()
  let timer: ReturnType<typeof setTimeout> | undefined
  let timedOut = false

  const timeoutPromise = new Promise<never>((_, reject) => {
    timer = setTimeout(() => {
      timedOut = true
      try {
        controller.abort()
      } catch {
        // 忽略宿主中止异常
      }
      reject(new ModelCatalogError(timeoutMessage(provider), 'timeout'))
    }, MODEL_CATALOG_TIMEOUT_MS)
  })

  try {
    const response = await Promise.race([
      Promise.resolve().then(() => fetchImpl(url, {
        method: 'GET',
        ...(headers ? { headers } : {}),
        signal: controller.signal,
      })),
      timeoutPromise,
    ])

    if (!response || typeof response !== 'object') {
      throw new ModelCatalogError(`${label} 模型列表响应格式异常`, 'format')
    }
    const status = typeof response.status === 'number' ? response.status : 0
    const ok = typeof response.ok === 'boolean' ? response.ok : status >= 200 && status < 300
    if (status === 401 || status === 403) {
      throw new ModelCatalogError(`${label} API Key 无效或无权限（HTTP ${status}），请检查设置`, 'auth')
    }
    if (!ok) {
      throw new ModelCatalogError(`${label} 模型列表请求失败（HTTP ${status || '未知'}），请稍后重试`, 'http')
    }

    try {
      return await Promise.race([
        Promise.resolve().then(() => response.json()),
        timeoutPromise,
      ])
    } catch (error) {
      if (error instanceof ModelCatalogError) throw error
      if (timedOut) throw new ModelCatalogError(timeoutMessage(provider), 'timeout')
      throw new ModelCatalogError(`${label} 模型列表响应格式异常`, 'format')
    }
  } catch (error) {
    if (error instanceof ModelCatalogError) throw error
    if (timedOut || (error as any)?.name === 'AbortError') {
      throw new ModelCatalogError(timeoutMessage(provider), 'timeout')
    }
    throw new ModelCatalogError(`${label} 模型列表请求失败，请检查网络或服务地址`, 'network')
  } finally {
    if (timer) clearTimeout(timer)
  }
}

function parseOpenAiStyleModels(provider: string, data: any): ModelCatalogItem[] {
  const label = providerLabel(provider)
  if (!data || !Array.isArray(data.data)) {
    throw new ModelCatalogError(`${label} 模型列表响应格式异常`, 'format')
  }
  if (data.data.length === 0) {
    throw new ModelCatalogError(`${label} 未返回可用模型`, 'empty')
  }
  const seen = new Set<string>()
  const items: ModelCatalogItem[] = []
  for (const entry of data.data) {
    const raw = typeof entry === 'string' ? { id: entry } : entry
    const id = typeof raw?.id === 'string' ? raw.id.trim() : ''
    if (!id || seen.has(id)) continue
    seen.add(id)
    items.push(buildItemFromRaw(id, raw, 'online'))
  }
  if (items.length === 0) {
    throw new ModelCatalogError(`${label} 模型列表响应格式异常`, 'format')
  }
  return items
}

function parseOllamaModels(data: any): ModelCatalogItem[] {
  const label = providerLabel('ollama')
  if (!data || !Array.isArray(data.models)) {
    throw new ModelCatalogError(`${label} 模型列表响应格式异常`, 'format')
  }
  if (data.models.length === 0) {
    throw new ModelCatalogError(`${label} 未返回可用模型`, 'empty')
  }
  const seen = new Set<string>()
  const items: ModelCatalogItem[] = []
  for (const entry of data.models) {
    const raw = typeof entry === 'string' ? { name: entry } : entry
    const id = typeof raw?.name === 'string' ? raw.name.trim() : ''
    if (!id || seen.has(id)) continue
    seen.add(id)
    items.push(buildItemFromRaw(id, raw, 'online', { label: id }))
  }
  if (items.length === 0) {
    throw new ModelCatalogError(`${label} 模型列表响应格式异常`, 'format')
  }
  return items
}

function buildUtoolsNote(raw: any): string | undefined {
  const parts: string[] = []
  if (raw?.icon !== undefined && raw?.icon !== null && String(raw.icon).trim() !== '') {
    parts.push(`图标：${String(raw.icon)}`)
  }
  if (raw?.cost !== undefined && raw?.cost !== null && String(raw.cost).trim() !== '') {
    parts.push(`费用：${String(raw.cost)}`)
  }
  if (typeof raw?.note === 'string' && raw.note.trim()) parts.push(raw.note.trim())
  return parts.length ? parts.join(' · ') : undefined
}

function parseUtoolsModels(data: any): ModelCatalogItem[] {
  const label = providerLabel('utoolsai')
  let entries: any[] | null = null
  if (Array.isArray(data)) entries = data
  else if (Array.isArray(data?.models)) entries = data.models
  else if (Array.isArray(data?.data)) entries = data.data
  if (!entries) throw new ModelCatalogError(`${label} 模型列表响应格式异常`, 'format')
  if (entries.length === 0) throw new ModelCatalogError(`${label} 未返回可用模型`, 'empty')

  const seen = new Set<string>()
  const items: ModelCatalogItem[] = []
  for (const raw of entries) {
    const idValue = raw?.id ?? raw?.model
    const id = typeof idValue === 'string' ? idValue.trim() : ''
    if (!id || seen.has(id)) continue
    seen.add(id)
    const labelValue = [raw?.label, raw?.name].find(value => typeof value === 'string' && value.trim())
    items.push(buildItemFromRaw(id, raw, 'online', {
      label: typeof labelValue === 'string' ? labelValue.trim() : id,
      note: buildUtoolsNote(raw),
    }))
  }
  if (items.length === 0) throw new ModelCatalogError(`${label} 模型列表响应格式异常`, 'format')
  return items
}

function withPageToken(url: string, token: string): string {
  const separator = url.includes('?') ? '&' : '?'
  return `${url}${separator}pageToken=${encodeURIComponent(token)}`
}

async function fetchCustomGeminiModels(
  baseUrl: string,
  apiKey: string,
  options: ModelCatalogOptions,
): Promise<ModelCatalogItem[]> {
  const label = providerLabel('custom')
  const baseModelsUrl = resolveGeminiModelsUrl(baseUrl)
  const seen = new Set<string>()
  const items: ModelCatalogItem[] = []
  let pageToken = ''
  let pageCount = 0
  let sawAnyModels = false

  do {
    const requestUrl = pageToken ? withPageToken(baseModelsUrl, pageToken) : baseModelsUrl
    const data = await fetchCatalogJson('custom', requestUrl, { 'x-goog-api-key': apiKey }, options)
    if (!data || !Array.isArray(data.models)) {
      throw new ModelCatalogError(`${label} 模型列表响应格式异常`, 'format')
    }
    if (data.models.length > 0) sawAnyModels = true
    for (const raw of data.models) {
      const name = typeof raw?.name === 'string' ? raw.name.trim() : ''
      if (!name) continue
      const methods = raw?.supportedGenerationMethods
      const supportsGenerate = Array.isArray(methods)
        && methods.some((method: unknown) => typeof method === 'string' && method === 'generateContent')
      if (!supportsGenerate) continue
      const id = name.replace(/^models\//i, '').trim()
      if (!id || seen.has(id)) continue
      seen.add(id)
      const displayName = typeof raw?.displayName === 'string'
        ? raw.displayName.trim()
        : (typeof raw?.display_name === 'string' ? raw.display_name.trim() : '')
      items.push(buildItemFromRaw(id, raw, 'online', { label: displayName || undefined }))
    }
    const nextToken = typeof data.nextPageToken === 'string' ? data.nextPageToken.trim() : ''
    pageToken = nextToken
    pageCount++
  } while (pageToken && pageCount < MAX_GEMINI_PAGES)

  if (items.length === 0) {
    throw new ModelCatalogError(
      sawAnyModels
        ? `${label} 未返回可用模型（支持 generateContent 的模型）`
        : `${label} 未返回可用模型`,
      'empty',
    )
  }
  return items
}

async function fetchOnlineCatalog(
  provider: string,
  credential: ModelCatalogCredential,
  options: ModelCatalogOptions,
): Promise<ModelCatalogItem[]> {
  if (provider === 'ollama') {
    const tagsUrl = resolveOllamaTagsUrl(credential)
    const data = await fetchCatalogJson(provider, tagsUrl, undefined, options)
    return parseOllamaModels(data)
  }

  if (provider === 'utoolsai') {
    const utools = typeof window !== 'undefined' ? (window as any).utools : undefined
    const collector = utools?.allAiModels
    if (options.hasUtoolsAi === false || typeof collector !== 'function') {
      throw new ModelCatalogError('当前环境不支持 uTools AI 模型列表（需要 uTools 宿主提供 allAiModels）', 'config')
    }
    let data: any
    try {
      data = await Promise.resolve().then(() => collector.call(utools))
    } catch {
      throw new ModelCatalogError('uTools AI 模型列表获取失败，请检查 uTools 宿主环境', 'network')
    }
    return parseUtoolsModels(data)
  }

  if (provider === 'custom') {
    const baseUrl = (credential.baseUrl || '').trim()
    if (!baseUrl) throw new ModelCatalogError('请先填写自定义服务的 API 地址', 'config')
    const apiKey = requireApiKey(provider, credential)
    const protocol = normalizeCustomAiProtocol(credential.protocol)
    if (protocol === 'gemini') {
      return fetchCustomGeminiModels(baseUrl, apiKey, options)
    }
    const label = providerLabel(provider)
    const apiBase = resolveApiBase(baseUrl, '', label)
    const modelsUrl = `${apiBase}/models`
    const headers: Record<string, string> = protocol === 'anthropic'
      ? { 'x-api-key': apiKey, 'anthropic-version': '2023-06-01' }
      : { Authorization: `Bearer ${apiKey}` }
    const data = await fetchCatalogJson(provider, modelsUrl, headers, options)
    return parseOpenAiStyleModels(provider, data)
  }

  const apiKey = requireApiKey(provider, credential)
  const modelsUrl = resolveProviderModelsUrl(provider, credential, apiKey)
  const data = await fetchCatalogJson(provider, modelsUrl, { Authorization: `Bearer ${apiKey}` }, options)
  return parseOpenAiStyleModels(provider, data)
}

function bundledResult(provider: string, fetchedAt: number, warning?: string): ModelCatalogResult {
  return {
    provider,
    items: getBundledProviderModels(provider),
    source: 'bundled',
    fetchedAt,
    ...(warning ? { warning } : {}),
  }
}

export async function listProviderModels(
  provider: string,
  credential: ModelCatalogCredential,
  options: ModelCatalogOptions = {},
): Promise<ModelCatalogResult> {
  const normalizedProvider = typeof provider === 'string' ? provider.trim() : ''
  if (!SUPPORTED_PROVIDERS.has(normalizedProvider)) {
    throw new ModelCatalogError(`不支持的模型服务商：${provider || '未知'}`, 'config')
  }
  const cred = credential || {}
  const cacheKey = buildCacheKey(normalizedProvider, cred, options)
  if (!options.force) {
    const cached = catalogCache.get(cacheKey)
    if (cached) return cloneResult(cached)
  }
  const fetchedAt = typeof options.now === 'number' && Number.isFinite(options.now)
    ? options.now
    : Date.now()

  try {
    if (normalizedProvider === 'custom' && !trimUrl(cred.baseUrl || '')) {
      const result = bundledResult('custom', fetchedAt, '未配置自定义服务 Base URL，已显示内置模型目录')
      catalogCache.set(cacheKey, result)
      return cloneResult(result)
    }
    const items = await fetchOnlineCatalog(normalizedProvider, cred, options)
    const result: ModelCatalogResult = {
      provider: normalizedProvider,
      items,
      source: 'online',
      fetchedAt,
    }
    catalogCache.set(cacheKey, result)
    return cloneResult(result)
  } catch (error) {
    const catalogError = error instanceof ModelCatalogError
      ? error
      : new ModelCatalogError(`${providerLabel(normalizedProvider)} 模型列表请求失败，请检查网络或服务地址`, 'network')
    if (DERIVED_ENDPOINT_PROVIDERS.has(normalizedProvider) && FALLBACK_ERROR_KINDS.has(catalogError.kind)) {
      const result = bundledResult(normalizedProvider, fetchedAt, `${catalogError.message}，已显示内置模型目录`)
      catalogCache.set(cacheKey, result)
      return cloneResult(result)
    }
    throw catalogError
  }
}
