/**
 * 移动端 AI 记忆助手核心逻辑（纯逻辑 + 可注入依赖）
 *
 * 约束与桌面端一致：
 * - 总开关默认关闭，仅按设备保存，不进入同步；
 * - 生成式能力只接受用户显式配置的模型，不读取 DefaultApiKeys；
 * - 本地规则免费，生成式结果缓存 24h、同键在途共享、全局 1 个在途、滑动窗口 5 次/分钟。
 */
import { COMBO_LIST, getDefaultSuggestion, type LetterSuggestion } from '@/utils/letter-preset'
import { getPegSuggestion } from '@/utils/number-memory-preset'
import { AI_DATA_ACCESS_KEY, AI_PREFERRED_PROVIDER_KEY, isModelProvider } from '../../../utils/ai-connection'

export const MOBILE_AI_STORAGE_KEY = 'slowlyrecord_ai_assistant_enabled'
export const MOBILE_AI_CACHE_KEY = 'slowlyrecord_ai_assistant_cache_v1'
export const MOBILE_AI_CACHE_TTL_MS = 24 * 60 * 60 * 1000
export const MOBILE_AI_CACHE_MAX_ENTRIES = 50
export const MOBILE_AI_RATE_LIMIT = 5
export const MOBILE_AI_RATE_WINDOW_MS = 60 * 1000
export const MOBILE_AI_TIMEOUT_MS = 20 * 1000
export const MOBILE_AI_TRANSLATION_PLATFORM_KEY = 'slowly_translation_platform'
export const MOBILE_AI_TRANSLATION_KEYS_KEY = 'slowly_translation_keys'

export const MOBILE_AI_LOCAL_CAPABILITIES = [
  'search_memory_content',
  'create_palace_from_knowledge',
  'mount_article_to_palace',
  'build_memory_mnemonic:local',
]
export const MOBILE_AI_GENERATIVE_CAPABILITIES = ['build_memory_mnemonic:custom']

export type MobileAiProvider = 'openai' | 'deepseek' | 'qwen' | 'kimi' | 'glm' | 'ollama'
export type MobileAiErrorCode = 'AI_DISABLED' | 'CUSTOM_AI_REQUIRED' | 'AI_LOCAL_GUARD' | 'INVALID_PARAMS' | 'AI_REQUEST_FAILED' | 'INVALID_AI_RESPONSE'

export interface MobileAiConfig {
  provider: MobileAiProvider
  apiKey: string
  model: string
  endpoint: string
}

export interface MobileAiAccessStatus {
  enabled: boolean
  customAiReady: boolean
  provider?: MobileAiProvider
  localCapabilities: string[]
  generativeCapabilities: string[]
}

export interface MobileAiResult<T = any> {
  content: Array<{ type: 'text'; text: string }>
  structuredContent?: T
  isError?: boolean
  code?: string
}

export interface MobileMnemonicInput {
  text: string
  mode?: 'local' | 'custom'
  provider?: string
}

export interface MobileMnemonicLink {
  text: string
  label: string
}

export interface MobileMnemonicPayload {
  source: 'local-rules' | 'custom-ai'
  story: string
  links?: MobileMnemonicLink[]
  provider?: string
  cached?: boolean
}

export interface MobileAiStorage {
  get(key: string): unknown
  set(key: string, value: unknown): void
}

export interface MobileAiDeps {
  getStatus: () => MobileAiAccessStatus
  getConfig: (provider?: string) => MobileAiConfig | null
  requestModel: (config: MobileAiConfig, prompt: string) => Promise<string>
  now: () => number
  storage: MobileAiStorage
  lookupLetter: (letters: string) => { name?: string; emoji?: string } | undefined
  lookupNumber: (num: string) => string | undefined
}

interface CacheEntry {
  story: string
  provider: string
  model: string
  createdAt: number
  lastUsedAt: number
}

export function okResult<T>(data: T, text?: string): MobileAiResult<T> {
  const content = text ?? (typeof data === 'string' ? data : JSON.stringify(data))
  return { content: [{ type: 'text', text: content }], structuredContent: data }
}

export function errorResult(code: MobileAiErrorCode, message: string): MobileAiResult {
  return { content: [{ type: 'text', text: message }], isError: true, code }
}

export function readMobileAiEnabled(storage: MobileAiStorage): boolean {
  try {
    const value = storage.get(MOBILE_AI_STORAGE_KEY)
    return value === true || value === 1 || value === '1' || value === 'true'
  } catch {
    return false
  }
}

export function writeMobileAiEnabled(enabled: boolean, storage: MobileAiStorage): void {
  try {
    storage.set(MOBILE_AI_STORAGE_KEY, enabled ? '1' : '0')
  } catch {
    // 本地存储失败时维持当前界面状态
  }
}

function resolveOpenAiEndpoint(baseUrl: unknown, fallback: string): string | null {
  const trimmed = String(baseUrl || '').trim().replace(/\/+$/, '')
  if (!trimmed) return fallback
  if (!/^https?:\/\//i.test(trimmed)) return null
  if (/\/chat\/completions$/i.test(trimmed)) return trimmed
  return /^[a-z]+:\/\/[^/]+$/i.test(trimmed) ? `${trimmed}/v1/chat/completions` : `${trimmed}/chat/completions`
}

function resolveOllamaEndpoint(rawUrl: unknown): string | null {
  const trimmed = String(rawUrl || '').trim().replace(/\/+$/, '')
  if (!trimmed || !/^https?:\/\//i.test(trimmed)) return null
  return /\/api\/chat$/i.test(trimmed) ? trimmed : `${trimmed}/api/chat`
}

const PROVIDER_ENDPOINTS: Record<Exclude<MobileAiProvider, 'ollama'>, string> = {
  openai: 'https://api.openai.com/v1/chat/completions',
  deepseek: 'https://api.deepseek.com/v1/chat/completions',
  qwen: 'https://dashscope.aliyuncs.com/compatible-mode/v1/chat/completions',
  kimi: 'https://api.moonshot.cn/v1/chat/completions',
  glm: 'https://open.bigmodel.cn/api/paas/v4/chat/completions',
}
const PROVIDER_SCAN_ORDER: MobileAiProvider[] = ['openai', 'deepseek', 'qwen', 'kimi', 'glm', 'ollama']

/** 只读取用户显式填写的密钥/地址与模型名称；ollama 的 appkey 视为服务地址，模型必须显式填写 */
export function resolveMobileProviderConfig(provider: string, entry: any): MobileAiConfig | null {
  if (!PROVIDER_SCAN_ORDER.includes(provider as MobileAiProvider) || !entry || typeof entry !== 'object') return null
  const appkey = String(entry.appkey || '').trim()
  if (!appkey) return null
  const model = String(entry.key || '').trim()
  if (!model) return null
  if (provider === 'ollama') {
    const endpoint = resolveOllamaEndpoint(appkey)
    if (!endpoint) return null
    return {
      provider: 'ollama',
      apiKey: '',
      model,
      endpoint,
    }
  }
  const endpoint = resolveOpenAiEndpoint(entry.baseUrl, PROVIDER_ENDPOINTS[provider as Exclude<MobileAiProvider, 'ollama'>])
  if (!endpoint) return null
  return { provider: provider as MobileAiProvider, apiKey: appkey, model, endpoint }
}

export function resolveMobileAiConfig(
  userKeys: Record<string, any> = {},
  preferredProvider?: string,
): MobileAiConfig | null {
  const ordered = preferredProvider && PROVIDER_SCAN_ORDER.includes(preferredProvider as MobileAiProvider)
    ? [preferredProvider as MobileAiProvider, ...PROVIDER_SCAN_ORDER.filter(provider => provider !== preferredProvider)]
    : PROVIDER_SCAN_ORDER
  for (const provider of ordered) {
    const config = resolveMobileProviderConfig(provider, userKeys?.[provider])
    if (config) return config
  }
  return null
}

export function resolveMobileAiAccessStatus(input: {
  enabled: boolean
  userKeys?: Record<string, any>
  preferredProvider?: string
}): MobileAiAccessStatus {
  const config = resolveMobileAiConfig(input.userKeys || {}, input.preferredProvider)
  return {
    enabled: input.enabled,
    customAiReady: Boolean(config),
    ...(config ? { provider: config.provider } : {}),
    localCapabilities: [...MOBILE_AI_LOCAL_CAPABILITIES],
    generativeCapabilities: [...MOBILE_AI_GENERATIVE_CAPABILITIES],
  }
}

function uniStorage(): MobileAiStorage {
  return {
    get(key: string) {
      return uni.getStorageSync(key)
    },
    set(key: string, value: unknown) {
      uni.setStorageSync(key, value)
    },
  }
}

function readRawStorage(key: string): any {
  try {
    return uni.getStorageSync(key)
  } catch {
    return undefined
  }
}

export function readMobileUserAiKeys(): Record<string, any> {
  const keys = readRawStorage(MOBILE_AI_TRANSLATION_KEYS_KEY)
  return keys && typeof keys === 'object' ? keys : {}
}

export function readMobilePreferredProvider(): string {
  const preferred = readRawStorage(AI_PREFERRED_PROVIDER_KEY)
  if (isModelProvider(preferred)) return preferred
  const legacy = readRawStorage(MOBILE_AI_TRANSLATION_PLATFORM_KEY)
  return isModelProvider(legacy) ? legacy : ''
}

export function writeMobilePreferredProvider(provider: string, storage: MobileAiStorage = uniStorage()): void {
  if (isModelProvider(provider)) storage.set(AI_PREFERRED_PROVIDER_KEY, provider)
}

export function readMobileAiDataAccess(storage: MobileAiStorage = uniStorage()): boolean {
  try {
    const value = storage.get(AI_DATA_ACCESS_KEY)
    return value === true || value === 1 || value === '1' || value === 'true'
  } catch {
    return false
  }
}

export function writeMobileAiDataAccess(enabled: boolean, storage: MobileAiStorage = uniStorage()): void {
  try { storage.set(AI_DATA_ACCESS_KEY, enabled ? '1' : '0') } catch { /* ignore */ }
}

export function getMobileAiAccessStatus(deps?: { storage?: MobileAiStorage; userKeys?: Record<string, any>; preferredProvider?: string }): MobileAiAccessStatus {
  const storage = deps?.storage || uniStorage()
  return resolveMobileAiAccessStatus({
    enabled: readMobileAiEnabled(storage),
    userKeys: deps?.userKeys ?? readMobileUserAiKeys(),
    preferredProvider: deps?.preferredProvider ?? readMobilePreferredProvider(),
  })
}

export function getMobileCustomAiConfig(provider?: string): MobileAiConfig | null {
  const userKeys = readMobileUserAiKeys()
  if (provider) return resolveMobileProviderConfig(provider, userKeys?.[provider])
  return resolveMobileAiConfig(userKeys, readMobilePreferredProvider())
}

function requestViaUni(config: MobileAiConfig, prompt: string): Promise<string> {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' }
  let data: Record<string, unknown>
  const messages = [
    { role: 'system', content: '你是记忆联想助手，只输出简短中文助记。' },
    { role: 'user', content: prompt },
  ]
  if (config.provider === 'ollama') {
    data = { model: config.model, stream: false, messages }
  } else {
    headers.Authorization = `Bearer ${config.apiKey}`
    data = { model: config.model, messages, temperature: 0.7, max_tokens: 300 }
  }

  return new Promise((resolve, reject) => {
    let settled = false
    let task: any
    const timer = setTimeout(() => {
      if (settled) return
      settled = true
      try { task?.abort?.() } catch { /* ignore */ }
      reject(new Error('timeout'))
    }, MOBILE_AI_TIMEOUT_MS)
    const finish = (fn: () => void) => {
      if (settled) return
      settled = true
      clearTimeout(timer)
      fn()
    }
    try {
      task = uni.request({
        url: config.endpoint,
        method: 'POST',
        header: headers,
        data,
        timeout: MOBILE_AI_TIMEOUT_MS,
        success: (res: any) => finish(() => {
          const status = Number(res?.statusCode || 0)
          if (status < 200 || status >= 300) {
            reject(Object.assign(new Error(`AI HTTP ${status}`), { status }))
            return
          }
          let payload = res?.data
          if (typeof payload === 'string') {
            try { payload = JSON.parse(payload) } catch { payload = null }
          }
          const content = config.provider === 'ollama'
            ? payload?.message?.content
            : payload?.choices?.[0]?.message?.content
          resolve(String(content || ''))
        }),
        fail: (err: any) => finish(() => reject(err instanceof Error ? err : new Error('request failed'))),
      })
    } catch (err) {
      finish(() => reject(err instanceof Error ? err : new Error('request failed')))
    }
  })
}

export const MOBILE_AI_CACHE_FALLBACK: MobileAiStorage = (() => {
  const map = new Map<string, unknown>()
  return {
    get: (key: string) => map.get(key),
    set: (key: string, value: unknown) => { map.set(key, value) },
  }
})()

const inflight = new Map<string, Promise<MobileAiResult<MobileMnemonicPayload>>>()
let generationTimestamps: number[] = []

export function resetMobileAiRuntimeForTests(): void {
  inflight.clear()
  generationTimestamps = []
}

function hashString(input: string): string {
  let hash = 0x811c9dc5
  for (let i = 0; i < input.length; i++) {
    hash ^= input.charCodeAt(i)
    hash = Math.imul(hash, 0x01000193)
  }
  return (hash >>> 0).toString(36)
}

function splitNumberPairs(digits: string): string[] {
  const clean = digits.replace(/\D/g, '')
  if (!clean) return []
  const pairs: string[] = []
  let index = clean.length % 2 === 1 ? 1 : 0
  if (index === 1) pairs.push(clean[0])
  for (; index < clean.length; index += 2) pairs.push(clean.slice(index, index + 2))
  return pairs
}

function nounOf(description: string): string {
  return description.split('（')[0].split('(')[0].trim()
}

const COMBOS_BY_LENGTH = [...COMBO_LIST].sort((a, b) => b.length - a.length)

function splitLetters(text: string): string[] {
  const clean = text.toLowerCase().replace(/[^a-z]/g, '')
  const segments: string[] = []
  let index = 0
  while (index < clean.length) {
    const combo = COMBOS_BY_LENGTH.find(item => clean.startsWith(item, index))
    if (combo) {
      segments.push(combo)
      index += combo.length
    } else {
      segments.push(clean[index])
      index += 1
    }
  }
  return segments
}

function letterStory(text: string, lookup: (letters: string) => { name?: string; emoji?: string } | undefined) {
  const links: MobileMnemonicLink[] = splitLetters(text).map(letters => {
    const mapping = lookup(letters)
    return { text: letters, label: mapping?.name || letters }
  })
  return { story: links.map(link => link.label).join(' → '), links }
}

function buildLocalMnemonic(text: string, deps: MobileAiDeps): MobileAiResult<MobileMnemonicPayload> {
  const compact = text.trim()
  if (/^[\d\s-]+$/.test(compact) && /\d/.test(compact)) {
    const links: MobileMnemonicLink[] = splitNumberPairs(compact).map(num => {
      const description = deps.lookupNumber(num) || deps.lookupNumber(num.replace(/^0/, '')) || ''
      return { text: num, label: description || num }
    })
    const story = links.map(link => link.label === link.text ? link.text : nounOf(link.label)).join(' → ')
    return okResult({ source: 'local-rules', story, links }, story)
  }

  if (/^[a-zA-Z\s'-]+$/.test(compact) && /[a-zA-Z]/.test(compact)) {
    const { story, links } = letterStory(compact, deps.lookupLetter)
    return okResult({ source: 'local-rules', story, links }, story)
  }

  return errorResult('INVALID_PARAMS', '本地规则仅支持字母串或数字串；生成其他内容的个性助记请先配置自配 AI')
}

export function buildLocalMnemonicResult(
  text: string,
  lookupLetter: MobileAiDeps['lookupLetter'] = (letters) => getDefaultSuggestion(letters),
  lookupNumber: MobileAiDeps['lookupNumber'] = (num) => getPegSuggestion(num) || undefined,
): MobileAiResult<MobileMnemonicPayload> {
  return buildLocalMnemonic(text, { lookupLetter, lookupNumber } as MobileAiDeps)
}

function readCache(storage: MobileAiStorage): Record<string, CacheEntry> {
  try {
    const raw = storage.get(MOBILE_AI_CACHE_KEY)
    const parsed = typeof raw === 'string' ? JSON.parse(raw || '{}') : raw
    return parsed && typeof parsed === 'object' ? parsed : {}
  } catch {
    return {}
  }
}

function writeCache(storage: MobileAiStorage, entries: Record<string, CacheEntry>): void {
  try {
    const sorted = Object.entries(entries).sort((a, b) => b[1].lastUsedAt - a[1].lastUsedAt)
    storage.set(MOBILE_AI_CACHE_KEY, JSON.stringify(Object.fromEntries(sorted.slice(0, MOBILE_AI_CACHE_MAX_ENTRIES))))
  } catch {
    // 缓存失败不影响本次结果
  }
}

function normalizeText(text: string): string {
  return text.trim().replace(/\s+/g, ' ')
}

function buildPrompt(text: string): string {
  return [
    '请为下面的记忆内容生成一句简短、具体、有画面感的中文联想助记。',
    '要求：只输出助记文本，不超过 80 个汉字；不要包含解释、标题或 Markdown；不要编造事实来源。',
    '',
    text,
  ].join('\n')
}

export function createDefaultMobileAiDeps(overrides: Partial<MobileAiDeps> = {}): MobileAiDeps {
  const storage = overrides.storage || (() => {
    try {
      return typeof uni !== 'undefined' ? uniStorage() : MOBILE_AI_CACHE_FALLBACK
    } catch {
      return MOBILE_AI_CACHE_FALLBACK
    }
  })()
  return {
    getStatus: () => getMobileAiAccessStatus({ storage }),
    getConfig: getMobileCustomAiConfig,
    requestModel: requestViaUni,
    now: () => Date.now(),
    storage,
    lookupLetter: (letters: string): LetterSuggestion | undefined => getDefaultSuggestion(letters),
    lookupNumber: (num: string) => getPegSuggestion(num) || undefined,
    ...overrides,
  }
}

export async function buildMobileMnemonic(
  input: MobileMnemonicInput,
  deps: MobileAiDeps,
): Promise<MobileAiResult<MobileMnemonicPayload>> {
  const status = deps.getStatus()
  if (!status.enabled) {
    return errorResult('AI_DISABLED', 'AI 助手未开启，请先打开开关')
  }
  const rawText = typeof input.text === 'string' ? input.text.trim() : ''
  if (!rawText || rawText.length > 2000) {
    return errorResult('INVALID_PARAMS', '需要生成助记的文本必须在 1–2000 字之间')
  }
  const mode = input.mode === 'custom' ? 'custom' : 'local'
  if (mode === 'local') return buildLocalMnemonic(rawText, deps)

  if (!status.customAiReady) {
    return errorResult('CUSTOM_AI_REQUIRED', '请先在「我的 → 翻译引擎」中配置自己的 AI 模型')
  }
  const config = deps.getConfig(input.provider)
  if (!config) {
    return errorResult('CUSTOM_AI_REQUIRED', '未找到可用的自配 AI 配置，请检查模型和 API Key')
  }

  const normalized = normalizeText(rawText)
  const cacheKey = hashString(`${normalized}\u0000${config.provider}\u0000${config.model}\u0000${config.endpoint}`)
  const now = deps.now()
  const cache = readCache(deps.storage)
  const hit = cache[cacheKey]
  if (hit && now - hit.createdAt <= MOBILE_AI_CACHE_TTL_MS) {
    hit.lastUsedAt = now
    writeCache(deps.storage, cache)
    const payload: MobileMnemonicPayload = {
      source: 'custom-ai',
      story: hit.story,
      provider: hit.provider,
      cached: true,
    }
    return okResult(payload, payload.story)
  }

  const existing = inflight.get(cacheKey)
  if (existing) return existing
  if (inflight.size > 0) {
    return errorResult('AI_LOCAL_GUARD', '已有 AI 助记任务正在进行，请稍候再试')
  }
  generationTimestamps = generationTimestamps.filter(timestamp => now - timestamp < MOBILE_AI_RATE_WINDOW_MS)
  if (generationTimestamps.length >= MOBILE_AI_RATE_LIMIT) {
    return errorResult('AI_LOCAL_GUARD', 'AI 助记调用过于频繁，请稍后再试')
  }
  generationTimestamps.push(now)

  const task = (async (): Promise<MobileAiResult<MobileMnemonicPayload>> => {
    try {
      const content = (await deps.requestModel(config, buildPrompt(rawText))).trim()
      if (!content || content.length > 1000) {
        return errorResult('INVALID_AI_RESPONSE', 'AI 返回的助记为空或过长，请稍后重试')
      }
      const entries = readCache(deps.storage)
      entries[cacheKey] = {
        story: content,
        provider: config.provider,
        model: config.model,
        createdAt: now,
        lastUsedAt: now,
      }
      writeCache(deps.storage, entries)
      const payload: MobileMnemonicPayload = {
        source: 'custom-ai',
        story: content,
        provider: config.provider,
        cached: false,
      }
      return okResult(payload, content)
    } catch (error: any) {
      if (error?.status === 429) {
        return errorResult('AI_REQUEST_FAILED', '自配 AI 请求被限流（429），请稍后重试或检查自己的模型额度')
      }
      return errorResult('AI_REQUEST_FAILED', '自配 AI 请求失败，请检查模型配置或网络后重试')
    } finally {
      inflight.delete(cacheKey)
    }
  })()
  inflight.set(cacheKey, task)
  return task
}
