import { getAiAccessStatus, getCustomAiConfig, type AiAccessStatus, type CustomAiConfig } from './ai-access'
import { AiChatError, aiModelLabel, requestAiChat } from './ai-chat-client'
import { errorResult, okResult, type AiToolResult } from './ai-tool-result'
import { chainToStory, letterChainOf, type LetterChainMapping } from './letter-memory-chain'
import { getRecommendedImages as getRecommendedLetterImages } from './letter-memory-preset'
import { getRecommendedImages as getRecommendedNumberImages } from './number-memory-preset'
import { useLetterMemoryStore } from '@/stores/letterMemory'
import { useNumberMemoryStore } from '@/stores/numberMemory'

export const AI_MNEMONIC_CACHE_KEY = 'slowlyrecord_ai_mnemonic_cache_v1'
export const AI_MNEMONIC_CACHE_TTL_MS = 24 * 60 * 60 * 1000
export const AI_MNEMONIC_CACHE_MAX_ENTRIES = 50
export const AI_MNEMONIC_RATE_LIMIT = 5
export const AI_MNEMONIC_RATE_WINDOW_MS = 60 * 1000
export const AI_MNEMONIC_TIMEOUT_MS = 20 * 1000

interface StorageLike {
  getItem(key: string): string | null
  setItem(key: string, value: string): void
  removeItem(key: string): void
}

export interface MnemonicInput {
  text: string
  mode?: 'local' | 'custom'
  provider?: string
}

export interface MnemonicLink {
  text: string
  label: string
  imageUrl?: string
}

export interface MnemonicPayload {
  source: 'local-rules' | 'custom-ai'
  story: string
  links?: MnemonicLink[]
  provider?: string
  cached?: boolean
}

export interface MnemonicDeps {
  getStatus: () => AiAccessStatus
  getConfig: (provider?: string) => CustomAiConfig | null
  requestModel: (config: CustomAiConfig, prompt: string) => Promise<string>
  now: () => number
  storage: StorageLike
  lookupLetter: (letters: string) => LetterChainMapping | undefined
  lookupNumber: (num: string) => string | undefined
  /** 额外优先匹配的字母组合（如用户在字母映射里自定义的组合） */
  comboLetters?: () => string[]
}

interface CacheEntry {
  story: string
  provider: string
  model: string
  createdAt: number
  lastUsedAt: number
}

const cacheMemoryFallback = (() => {
  const data = new Map<string, string>()
  return {
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => { data.set(key, value) },
    removeItem: (key: string) => { data.delete(key) },
  }
})()

const inflight = new Map<string, Promise<AiToolResult<MnemonicPayload>>>()
let generationTimestamps: number[] = []

export function resetAiMnemonicRuntimeForTests(): void {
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

function buildLocalMnemonic(text: string, deps: MnemonicDeps): AiToolResult<MnemonicPayload> {
  const compact = text.trim()
  if (/^[\d\s-]+$/.test(compact) && /\d/.test(compact)) {
    const chain = splitNumberPairs(compact).map(number => {
      const description = deps.lookupNumber(number) ?? deps.lookupNumber(number.replace(/^0/, '')) ?? ''
      return { number, description }
    })
    const links = chain.map(link => ({ text: link.number, label: link.description || link.number }))
    const story = chain.map(link => link.description ? nounOf(link.description) : link.number).join(' → ')
    return okResult({ source: 'local-rules', story, links }, story)
  }

  if (/^[a-zA-Z\s'-]+$/.test(compact) && /[a-zA-Z]/.test(compact)) {
    const chain = letterChainOf(compact, deps.lookupLetter, deps.comboLetters?.())
    const links = chain.map(link => ({
      text: link.letters,
      label: link.description || link.letters,
      ...(link.imageUrl ? { imageUrl: link.imageUrl } : {}),
    }))
    const story = chainToStory(chain)
    return okResult({ source: 'local-rules', story, links }, story)
  }

  return errorResult('INVALID_PARAMS', '本地规则仅支持字母串或数字串；生成其他内容的个性助记请先在「设置 → AI 助手」选择自配 AI 模型')
}

function readCache(storage: StorageLike): Record<string, CacheEntry> {
  try {
    const parsed = JSON.parse(storage.getItem(AI_MNEMONIC_CACHE_KEY) || '{}')
    return parsed && typeof parsed === 'object' ? parsed : {}
  } catch {
    return {}
  }
}

function writeCache(storage: StorageLike, entries: Record<string, CacheEntry>): void {
  try {
    const sorted = Object.entries(entries).sort((a, b) => b[1].lastUsedAt - a[1].lastUsedAt)
    storage.setItem(AI_MNEMONIC_CACHE_KEY, JSON.stringify(Object.fromEntries(sorted.slice(0, AI_MNEMONIC_CACHE_MAX_ENTRIES))))
  } catch {
    // 缓存失败不影响本次生成结果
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

export async function isUtoolsAiAvailable(): Promise<boolean> {
  return typeof window !== 'undefined' && typeof (window as any).utools?.ai === 'function'
}

export async function requestModelDefault(config: CustomAiConfig, prompt: string): Promise<string> {
  return requestAiChat({
    config,
    systemPrompt: '你是记忆联想助手，只输出简短中文助记。',
    messages: [{ role: 'user', content: prompt }],
    temperature: 0.7,
    maxTokens: 300,
    timeoutMs: AI_MNEMONIC_TIMEOUT_MS,
  })
}

function defaultLookupLetter(letters: string): LetterChainMapping | undefined {
  try {
    const saved = useLetterMemoryStore().getAssociation(letters)
    if (saved) {
      return {
        imageUrl: saved.imageUrl,
        description: saved.description || getRecommendedLetterImages(letters)[0]?.name || letters,
      }
    }
    const recommendation = getRecommendedLetterImages(letters)[0]
    return recommendation
      ? { imageUrl: recommendation.url, description: recommendation.description || recommendation.name }
      : undefined
  } catch {
    const recommendation = getRecommendedLetterImages(letters)[0]
    return recommendation
      ? { imageUrl: recommendation.url, description: recommendation.description || recommendation.name }
      : undefined
  }
}

function defaultLookupNumber(number: string): string | undefined {
  try {
    const saved = useNumberMemoryStore().getAssociation(number)
    if (saved?.description) return saved.description
  } catch {
    // store 未初始化时走推荐桩
  }
  const numeric = parseInt(number, 10)
  const recommendation = Number.isFinite(numeric) ? getRecommendedNumberImages(numeric)[0] : undefined
  return recommendation?.name || recommendation?.description || undefined
}

export function createDefaultMnemonicDeps(): MnemonicDeps {
  let storage: StorageLike = cacheMemoryFallback
  try {
    if (typeof localStorage !== 'undefined') storage = localStorage
  } catch {
    // 使用内存兜底存储
  }
  return {
    getStatus: getAiAccessStatus,
    getConfig: getCustomAiConfig,
    requestModel: requestModelDefault,
    now: () => Date.now(),
    storage,
    lookupLetter: defaultLookupLetter,
    lookupNumber: defaultLookupNumber,
    comboLetters: () => {
      try {
        return useLetterMemoryStore().associations
          .filter(item => item.letter.length > 1)
          .map(item => item.letter)
      } catch {
        return []
      }
    },
  }
}

export async function generateMnemonic(
  input: MnemonicInput,
  deps: MnemonicDeps = createDefaultMnemonicDeps(),
): Promise<AiToolResult<MnemonicPayload>> {
  const status = deps.getStatus()
  if (!status.enabled) {
    return errorResult('AI_DISABLED', 'AI 助手未开启，请在设置中开启后再使用')
  }

  const rawText = typeof input.text === 'string' ? input.text.trim() : ''
  if (!rawText || rawText.length > 2000) {
    return errorResult('INVALID_PARAMS', '需要生成助记的文本必须在 1–2000 字之间')
  }

  const mode = input.mode === 'custom' ? 'custom' : 'local'
  if (mode === 'local') return buildLocalMnemonic(rawText, deps)

  if (!status.customAiReady) {
    return errorResult('CUSTOM_AI_REQUIRED', '请先在「设置 → AI 助手」选择模型并配置对应的 API Key 后再使用生成式个性助记')
  }
  const config = deps.getConfig(input.provider)
  if (!config) {
    return errorResult('CUSTOM_AI_REQUIRED', '未找到可用的 AI 模型配置，请先在「设置 → AI 助手」选择模型并检查对应 API Key')
  }
  const modelLabel = aiModelLabel(config)

  const normalized = normalizeText(rawText)
  const cacheKey = hashString(`${normalized}\u0000${config.provider}\u0000${config.model}\u0000${config.endpoint}`)
  const now = deps.now()
  const cache = readCache(deps.storage)
  const hit = cache[cacheKey]
  if (hit && now - hit.createdAt <= AI_MNEMONIC_CACHE_TTL_MS) {
    hit.lastUsedAt = now
    writeCache(deps.storage, cache)
    const payload: MnemonicPayload = {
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
  generationTimestamps = generationTimestamps.filter(timestamp => now - timestamp < AI_MNEMONIC_RATE_WINDOW_MS)
  if (generationTimestamps.length >= AI_MNEMONIC_RATE_LIMIT) {
    return errorResult('AI_LOCAL_GUARD', 'AI 助记调用过于频繁，请稍后再试')
  }
  generationTimestamps.push(now)

  const task = (async (): Promise<AiToolResult<MnemonicPayload>> => {
    try {
      const content = (await deps.requestModel(config, buildPrompt(rawText))).trim()
      if (!content || content.length > 1000) {
        return errorResult('INVALID_AI_RESPONSE', `AI 返回的助记为空或过长（${modelLabel}），请稍后重试`)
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
      const payload: MnemonicPayload = {
        source: 'custom-ai',
        story: content,
        provider: config.provider,
        cached: false,
      }
      return okResult(payload, content)
    } catch (error: any) {
      if (error?.status === 429) {
        return errorResult('AI_REQUEST_FAILED', `自配 AI 请求被限流（${modelLabel}，HTTP 429），请稍后重试或检查自己的模型额度`)
      }
      if (error?.status === 401 || error?.status === 403) {
        return errorResult('AI_REQUEST_FAILED', `自配 AI 鉴权失败（${modelLabel}），请检查 API Key 和模型配置`)
      }
      if (error instanceof AiChatError || error?.isAiChatError) {
        return errorResult('AI_REQUEST_FAILED', error.message)
      }
      return errorResult('AI_REQUEST_FAILED', `自配 AI 请求失败（${modelLabel}），请检查模型配置或网络后重试`)
    } finally {
      inflight.delete(cacheKey)
    }
  })()
  inflight.set(cacheKey, task)
  return task
}
