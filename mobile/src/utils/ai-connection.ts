export const AI_PREFERRED_PROVIDER_KEY = 'slowly_ai_preferred_provider'
export const AI_DATA_ACCESS_KEY = 'slowlyrecord_ai_data_access'
export const AI_CHAT_HISTORY_KEY = 'slowlyrecord_ai_chat_history'
export const AI_CHAT_HISTORY_GENERATION_KEY = 'slowlyrecord_ai_chat_generation'

/** 对话历史会话代次：清空历史时递增，用于隔离助手页在途请求与旧页面状态 */
export function readAiChatGeneration(): number {
  try {
    const raw = Number(uni.getStorageSync(AI_CHAT_HISTORY_GENERATION_KEY))
    return Number.isFinite(raw) && raw >= 0 ? Math.floor(raw) : 0
  } catch {
    return 0
  }
}

export function bumpAiChatGeneration(): number {
  const next = readAiChatGeneration() + 1
  uni.setStorageSync(AI_CHAT_HISTORY_GENERATION_KEY, next)
  return next
}

export type ModelProviderId = 'openai' | 'deepseek' | 'qwen' | 'kimi' | 'glm' | 'ollama'

export interface ModelConnectionConfig {
  provider: ModelProviderId
  apiKey: string
  model: string
  endpoint: string
}

export interface ChatMessage {
  role: 'system' | 'user' | 'assistant' | 'tool'
  content: string | null
  tool_calls?: Array<{ id: string; type: 'function'; function: { name: string; arguments: string } }>
  tool_call_id?: string
  name?: string
}

export interface ModelRequestOptions {
  messages: ChatMessage[]
  tools?: Array<{ type: 'function'; function: { name: string; description?: string; parameters: Record<string, unknown> } }>
  maxTokens?: number
  timeoutMs?: number
  signal?: AbortSignal
}

export interface ModelResponse {
  content: string
  toolCalls: Array<{ id: string; type: 'function'; function: { name: string; arguments: string } }>
  raw: unknown
}

export const AI_MODEL_PROVIDERS: Array<{ id: ModelProviderId; label: string }> = [
  { id: 'deepseek', label: 'DeepSeek' },
  { id: 'openai', label: 'OpenAI' },
  { id: 'qwen', label: '通义千问' },
  { id: 'kimi', label: 'Kimi' },
  { id: 'glm', label: '智谱 GLM' },
  { id: 'ollama', label: '局域网 Ollama' },
]

export function isModelProvider(value: unknown): value is ModelProviderId {
  return typeof value === 'string' && AI_MODEL_PROVIDERS.some((item) => item.id === value)
}

const DEFAULT_ENDPOINTS: Record<Exclude<ModelProviderId, 'ollama'>, string> = {
  openai: 'https://api.openai.com/v1/chat/completions',
  deepseek: 'https://api.deepseek.com/v1/chat/completions',
  qwen: 'https://dashscope.aliyuncs.com/compatible-mode/v1/chat/completions',
  kimi: 'https://api.moonshot.cn/v1/chat/completions',
  glm: 'https://open.bigmodel.cn/api/paas/v4/chat/completions',
}

export function resolveModelEndpoint(provider: ModelProviderId, baseUrl?: string): string {
  const raw = String(baseUrl || '').trim().replace(/\/+$/, '')
  if (provider === 'ollama') {
    if (!raw || !/^https?:\/\//i.test(raw)) throw new Error('请填写手机可访问的 http:// 或 https:// Ollama 局域网地址')
    return /\/api\/chat$/i.test(raw) ? raw : `${raw}/api/chat`
  }
  if (!raw) return DEFAULT_ENDPOINTS[provider]
  if (!/^https?:\/\//i.test(raw)) throw new Error('服务地址需以 http:// 或 https:// 开头')
  if (/\/chat\/completions$/i.test(raw)) return raw
  return /^[a-z]+:\/\/[^/]+$/i.test(raw) ? `${raw}/v1/chat/completions` : `${raw}/chat/completions`
}

export function buildModelConfig(provider: ModelProviderId, fields: { apiKey?: string; model?: string; baseUrl?: string }): ModelConnectionConfig {
  const model = String(fields.model || '').trim()
  if (!model) throw new Error('请填写模型名称')
  if (provider === 'ollama') {
    return { provider, apiKey: '', model, endpoint: resolveModelEndpoint(provider, fields.baseUrl || fields.apiKey) }
  }
  const apiKey = String(fields.apiKey || '').trim()
  if (!apiKey) throw new Error('请填写 API Key')
  return { provider, apiKey, model, endpoint: resolveModelEndpoint(provider, fields.baseUrl) }
}

export function requestModel(config: ModelConnectionConfig, options: ModelRequestOptions): { promise: Promise<ModelResponse>; abort: () => void } {
  const timeoutMs = options.timeoutMs ?? 30000
  let task: any
  let settled = false
  let timer: ReturnType<typeof setTimeout> | undefined
  let abortFn: () => void = () => {}

  const promise = new Promise<ModelResponse>((resolve, reject) => {
    const finish = (fn: () => void) => {
      if (settled) return
      settled = true
      if (timer) clearTimeout(timer)
      options.signal?.removeEventListener('abort', onAbort)
      fn()
    }
    const onAbort = () => {
      try { task?.abort?.() } catch { /* ignore */ }
      finish(() => reject(Object.assign(new Error('请求已取消'), { code: 'ABORTED' })))
    }
    abortFn = onAbort
    if (options.signal?.aborted) { onAbort(); return }
    options.signal?.addEventListener('abort', onAbort)

    timer = setTimeout(() => {
      try { task?.abort?.() } catch { /* ignore */ }
      finish(() => reject(new Error('模型请求超时，请检查网络后重试')))
    }, timeoutMs)

    const header: Record<string, string> = { 'Content-Type': 'application/json' }
    const body: Record<string, unknown> = config.provider === 'ollama'
      ? { model: config.model, stream: false, messages: options.messages }
      : { model: config.model, messages: options.messages, temperature: 0.4, max_tokens: options.maxTokens ?? 600 }
    if (config.provider !== 'ollama' && config.apiKey) header.Authorization = `Bearer ${config.apiKey}`
    if (options.tools?.length) {
      body.tools = options.tools
      body.tool_choice = 'auto'
    }

    try {
      task = uni.request({
        url: config.endpoint,
        method: 'POST',
        header,
        data: body,
        timeout: timeoutMs,
        success: (res: any) => finish(() => {
          const status = Number(res?.statusCode || 0)
          let payload = res?.data
          if (typeof payload === 'string') {
            try { payload = JSON.parse(payload) } catch { /* keep raw text */ }
          }
          if (status < 200 || status >= 300) {
            const detail = payload?.error?.message || payload?.message || ''
            reject(Object.assign(new Error(status === 429 ? '模型请求被限流（429），请稍后再试' : `模型请求失败（HTTP ${status}）${detail ? `：${String(detail).slice(0, 120)}` : ''}`), { status, detail, response: payload }))
            return
          }
          if (config.provider === 'ollama') {
            const content = String(payload?.message?.content || '')
            resolve({ content, toolCalls: payload?.message?.tool_calls || [], raw: payload })
            return
          }
          const message = payload?.choices?.[0]?.message || {}
          resolve({ content: String(message.content || ''), toolCalls: Array.isArray(message.tool_calls) ? message.tool_calls : [], raw: payload })
        }),
        fail: (err: any) => finish(() => {
          const message = String(err?.errMsg || err?.message || '网络请求失败')
          reject(Object.assign(new Error(message), { code: /domain list|url not in domain/i.test(message) ? 'DOMAIN_ERROR' : 'NETWORK_ERROR' }))
        }),
      })
    } catch (err: any) {
      finish(() => reject(err instanceof Error ? err : new Error(String(err))))
    }
  })

  return { promise, abort: () => abortFn() }
}

export async function testModelConnection(config: ModelConnectionConfig): Promise<string> {
  const { promise } = requestModel(config, {
    messages: [{ role: 'user', content: '只回复 ok' }],
    maxTokens: 8,
    timeoutMs: 15000,
  })
  const response = await promise
  return response.content.trim() || '连接成功'
}
