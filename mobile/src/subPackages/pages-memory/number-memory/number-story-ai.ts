import { AI_PREFERRED_PROVIDER_KEY, isModelProvider } from '../../../utils/ai-connection'

export interface NumberStoryAiConfig {
  provider: string
  apiKey: string
  model: string
  endpoint: string
}

const PROVIDER_ENDPOINTS: Record<string, string> = {
  openai: 'https://api.openai.com/v1/chat/completions',
  deepseek: 'https://api.deepseek.com/v1/chat/completions',
  qwen: 'https://dashscope.aliyuncs.com/compatible-mode/v1/chat/completions',
  kimi: 'https://api.moonshot.cn/v1/chat/completions',
  glm: 'https://open.bigmodel.cn/api/paas/v4/chat/completions',
}
const PROVIDER_ORDER = ['openai', 'deepseek', 'qwen', 'kimi', 'glm', 'ollama']
const AI_ENABLED_KEY = 'slowlyrecord_ai_assistant_enabled'
const AI_KEYS_KEY = 'slowly_translation_keys'
const AI_PROVIDER_KEY = 'slowly_translation_platform'

function readStorage(key: string): any {
  try { return uni.getStorageSync(key) } catch { return undefined }
}

function openAiEndpoint(value: unknown, fallback: string): string | null {
  const raw = String(value || '').trim().replace(/\/+$/, '')
  if (!raw) return fallback
  if (!/^https?:\/\//i.test(raw)) return null
  if (/\/chat\/completions$/i.test(raw)) return raw
  return /^[a-z]+:\/\/[^/]+$/i.test(raw) ? `${raw}/v1/chat/completions` : `${raw}/chat/completions`
}

function resolveProvider(provider: string, entry: any): NumberStoryAiConfig | null {
  if (!PROVIDER_ORDER.includes(provider) || !entry || typeof entry !== 'object') return null
  const appkey = String(entry.appkey || '').trim()
  const model = String(entry.key || '').trim()
  if (!appkey || !model) return null
  if (provider === 'ollama') {
    const base = appkey.replace(/\/+$/, '')
    if (!/^https?:\/\//i.test(base)) return null
    return { provider, apiKey: '', model, endpoint: /\/api\/chat$/.test(base) ? base : `${base}/api/chat` }
  }
  const endpoint = openAiEndpoint(entry.baseUrl, PROVIDER_ENDPOINTS[provider])
  return endpoint ? { provider, apiKey: appkey, model, endpoint } : null
}

export function resolveNumberStoryAiConfig(
  userKeys: Record<string, any> = {},
  preferredProvider = '',
): NumberStoryAiConfig | null {
  const order = preferredProvider && PROVIDER_ORDER.includes(preferredProvider)
    ? [preferredProvider, ...PROVIDER_ORDER.filter(item => item !== preferredProvider)]
    : PROVIDER_ORDER
  for (const provider of order) {
    const config = resolveProvider(provider, userKeys?.[provider])
    if (config) return config
  }
  return null
}

function currentPreferredProvider(): string {
  // 与 AI 对话一致：优先 AI 首选厂商键，仅在该键无有效模型厂商值时回退旧翻译平台键
  const preferred = readStorage(AI_PREFERRED_PROVIDER_KEY)
  if (isModelProvider(preferred)) return preferred
  const legacy = readStorage(AI_PROVIDER_KEY)
  return isModelProvider(legacy) ? legacy : ''
}

function currentConfig(): NumberStoryAiConfig | null {
  const keys = readStorage(AI_KEYS_KEY)
  return resolveNumberStoryAiConfig(keys && typeof keys === 'object' ? keys : {}, currentPreferredProvider())
}

export function readNumberStoryAiStatus(): { enabled: boolean; customAiReady: boolean } {
  const flag = readStorage(AI_ENABLED_KEY)
  const enabled = flag === true || flag === 1 || flag === '1' || flag === 'true'
  return { enabled, customAiReady: Boolean(currentConfig()) }
}

export function buildNumberStoryPrompt(input: { title: string; numbers: string; pegChain: string }): string {
  return [
    `记忆主题：${input.title.trim() || '数字记忆'}`,
    `数字：${input.numbers.trim()}`,
    `当前数字桩：${input.pegChain}`,
    '请把这些数字桩按顺序编成一个连贯、夸张、有画面感的短故事。',
    '只输出故事本身，不超过 100 个汉字，不要解释、标题或 Markdown。',
  ].join('\n')
}

interface StoryRequestOptions {
  url: string
  method: 'POST'
  header: Record<string, string>
  data: Record<string, unknown>
  timeout: number
  success: (res: any) => void
  fail: (err: any) => void
}

type StoryRequest = (options: StoryRequestOptions) => { abort?: () => void } | void

export async function generateNumberStory(
  input: { title: string; numbers: string; pegChain: string },
  deps: { config?: NumberStoryAiConfig | null; request?: StoryRequest } = {},
): Promise<string> {
  const config = deps.config !== undefined ? deps.config : currentConfig()
  if (!config) throw new Error('请先在「我的 → 翻译引擎」配置 AI 模型和 API Key')
  const requestFn = deps.request || ((options: StoryRequestOptions) => uni.request(options as any) as any)
  const prompt = buildNumberStoryPrompt(input)
  const headers: Record<string, string> = { 'Content-Type': 'application/json' }
  if (config.provider !== 'ollama') headers.Authorization = `Bearer ${config.apiKey}`
  const messages = [
    { role: 'system', content: '你是数字记忆教练，只输出简短连贯的中文图像故事。' },
    { role: 'user', content: prompt },
  ]
  const data = config.provider === 'ollama'
    ? { model: config.model, stream: false, messages }
    : { model: config.model, messages, temperature: 0.7, max_tokens: 300 }

  const content = await new Promise<string>((resolve, reject) => {
    let settled = false
    let task: { abort?: () => void } | void
    const finish = (fn: () => void) => {
      if (settled) return
      settled = true
      clearTimeout(timer)
      fn()
    }
    const timer = setTimeout(() => finish(() => {
      try { task?.abort?.() } catch { /* ignore */ }
      reject(new Error('AI 请求超时，请稍后重试'))
    }), 20000)
    try {
      task = requestFn({
        url: config.endpoint,
        method: 'POST',
        header: headers,
        data,
        timeout: 20000,
        success: (res: any) => finish(() => {
          const status = Number(res?.statusCode || 0)
          if (status < 200 || status >= 300) {
            reject(new Error(`AI 请求失败（HTTP ${status}）`))
            return
          }
          let payload = res?.data
          if (typeof payload === 'string') {
            try { payload = JSON.parse(payload) } catch { payload = null }
          }
          const text = String(config.provider === 'ollama' ? payload?.message?.content : payload?.choices?.[0]?.message?.content || '').trim()
          if (!text) reject(new Error('AI 没有返回有效故事'))
          else resolve(text.slice(0, 500))
        }),
        fail: () => finish(() => reject(new Error('AI 网络请求失败，请检查网络或域名白名单'))),
      })
    } catch (error) {
      finish(() => reject(error instanceof Error ? error : new Error('AI 请求失败')))
    }
  })
  return content
}
