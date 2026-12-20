import type { CustomAiConfig } from './ai-access'
import {
  buildCustomAiConversationRequest,
  extractCustomAiTurn,
  type CustomAiToolDefinition,
} from './custom-ai-protocol'
import type {
  AiChatHistoryMessage,
  AiChatToolCall,
  AiChatTurn,
  AiConversationMessage,
} from './ai-chat-types'

export type {
  AiChatHistoryMessage,
  AiChatToolCall,
  AiChatTurn,
  AiConversationMessage,
  AiToolCallMessage,
  AiToolResultMessage,
} from './ai-chat-types'

export const AI_CHAT_TIMEOUT_MS = 60_000

export type AiChatMessage = AiConversationMessage

export interface AiChatRequestOptions {
  config: CustomAiConfig
  systemPrompt: string
  messages: readonly AiChatHistoryMessage[]
  tools?: readonly CustomAiToolDefinition[]
  temperature?: number
  maxTokens?: number
  timeoutMs?: number
}

export interface AiChatDeps {
  fetch?: typeof fetch
}

export class AiChatError extends Error {
  readonly isAiChatError = true
  readonly provider: string
  readonly model: string
  readonly status?: number

  constructor(
    message: string,
    config: Pick<CustomAiConfig, 'provider' | 'model'>,
    status?: number,
  ) {
    super(message)
    this.name = 'AiChatError'
    this.provider = config.provider
    this.model = config.model
    this.status = status
  }
}

export function aiModelLabel(config: Pick<CustomAiConfig, 'provider' | 'model'>): string {
  return `${config.provider}/${config.model || '默认模型'}`
}

function requestUtoolsAi(options: AiChatRequestOptions): Promise<string> {
  const { config, timeoutMs = AI_CHAT_TIMEOUT_MS } = options
  const label = aiModelLabel(config)
  const ai = typeof window !== 'undefined' ? (window as any).utools?.ai : undefined
  if (typeof ai !== 'function') {
    return Promise.reject(new AiChatError(`当前环境无法调用 uTools AI（${label}）`, config))
  }
  const payload: Record<string, unknown> = {
    messages: [
      { role: 'system', content: options.systemPrompt },
      ...options.messages,
    ],
  }
  if (config.model) payload.model = config.model
  if (options.tools?.length) payload.tools = options.tools

  let request: any
  try {
    request = ai(payload)
  } catch {
    return Promise.reject(new AiChatError(`AI 调用失败（${label}），请稍后重试`, config))
  }
  if (!request || typeof request.then !== 'function') {
    return Promise.resolve(String(request?.content || ''))
  }
  return new Promise((resolve, reject) => {
    let settled = false
    const timer = setTimeout(() => {
      if (settled) return
      settled = true
      try { request.abort?.() } catch { /* 超时结果已确定 */ }
      reject(new AiChatError(`AI 响应超时（${label}），请稍后重试`, config))
    }, timeoutMs)
    request.then((result: any) => {
      if (settled) return
      settled = true
      clearTimeout(timer)
      resolve(String(result?.content || ''))
    }, (error: any) => {
      if (settled) return
      settled = true
      clearTimeout(timer)
      if (error instanceof AiChatError) reject(error)
      else if (error?.name === 'AbortError') reject(new AiChatError(`AI 请求超时（${label}），请稍后重试`, config))
      else reject(new AiChatError(`AI 调用失败（${label}），请稍后重试`, config))
    })
  })
}

function buildHttpRequest(options: AiChatRequestOptions): {
  url: string
  headers: Record<string, string>
  body: Record<string, unknown>
} {
  const { config, systemPrompt, messages } = options
  if (config.provider === 'custom') {
    return buildCustomAiConversationRequest(config, systemPrompt, messages, {
      temperature: options.temperature ?? 0.4,
      maxTokens: options.maxTokens ?? 1600,
      tools: options.tools,
    })
  }
  if (config.provider === 'ollama') {
    const converted = buildCustomAiConversationRequest(
      { apiKey: '', model: config.model, endpoint: config.endpoint, protocol: 'openai-chat' },
      systemPrompt,
      messages,
    )
    return {
      url: config.endpoint,
      headers: { 'Content-Type': 'application/json' },
      body: {
        model: config.model,
        stream: false,
        messages: converted.body.messages,
      },
    }
  }
  return buildCustomAiConversationRequest(
    { apiKey: config.apiKey, model: config.model, endpoint: config.endpoint, protocol: 'openai-chat' },
    systemPrompt,
    messages,
    {
      temperature: options.temperature ?? 0.4,
      maxTokens: options.maxTokens ?? 1600,
      tools: options.tools,
    },
  )
}

function httpStatusError(config: CustomAiConfig, status: number): AiChatError {
  const label = aiModelLabel(config)
  if (status === 429) {
    return new AiChatError(`AI 请求被限流（${label}，HTTP 429），请稍后重试或检查模型额度`, config, status)
  }
  if (status === 401 || status === 403) {
    return new AiChatError(`AI 鉴权失败（${label}，HTTP ${status}），请检查 API Key 和模型配置`, config, status)
  }
  return new AiChatError(`AI 请求失败（${label}，HTTP ${status}），请稍后重试`, config, status)
}

function extractHttpTurn(config: CustomAiConfig, data: any): AiChatTurn {
  if (config.provider === 'custom') {
    return { ...extractCustomAiTurn(config.protocol, data), raw: data }
  }
  if (config.provider === 'ollama') {
    return { text: String(data?.message?.content || ''), toolCalls: [], raw: data }
  }
  return { ...extractCustomAiTurn('openai-chat', data), raw: data }
}

async function requestHttpTurn(options: AiChatRequestOptions, deps: AiChatDeps): Promise<AiChatTurn> {
  const { config, timeoutMs = AI_CHAT_TIMEOUT_MS } = options
  const label = aiModelLabel(config)
  const fetchImpl = deps.fetch || (typeof fetch !== 'undefined'
    ? ((...args: Parameters<typeof fetch>) => fetch(...args))
    : undefined)
  if (!fetchImpl) {
    throw new AiChatError(`当前环境无法发起网络请求（${label}）`, config)
  }
  const request = buildHttpRequest(options)
  const controller = typeof AbortController !== 'undefined' ? new AbortController() : null
  let timedOut = false
  let timer: ReturnType<typeof setTimeout> | undefined
  const timeoutPromise = new Promise<never>((_, reject) => {
    timer = setTimeout(() => {
      timedOut = true
      controller?.abort()
      reject(new AiChatError(`AI 请求超时（${label}），请稍后重试`, config))
    }, timeoutMs)
  })

  let response: Response
  try {
    response = await Promise.race([
      fetchImpl(request.url, {
        method: 'POST',
        headers: request.headers,
        body: JSON.stringify(request.body),
        signal: controller?.signal,
      }),
      timeoutPromise,
    ])
  } catch (error) {
    if (error instanceof AiChatError) throw error
    if (timedOut || (error as any)?.name === 'AbortError') {
      throw new AiChatError(`AI 请求超时（${label}），请稍后重试`, config)
    }
    throw new AiChatError(`AI 请求失败（${label}），请检查网络或模型配置后重试`, config)
  } finally {
    if (timer) clearTimeout(timer)
  }

  if (!response.ok) throw httpStatusError(config, response.status)
  let data: any
  try {
    data = await response.json()
  } catch {
    throw new AiChatError(`AI 返回无法解析（${label}），请检查模型或服务配置后重试`, config)
  }
  return extractHttpTurn(config, data)
}

export async function requestAiChatTurn(options: AiChatRequestOptions, deps: AiChatDeps = {}): Promise<AiChatTurn> {
  if (options.config.useUtoolsAi || options.config.provider === 'utoolsai') {
    const text = await requestUtoolsAi(options)
    return { text, toolCalls: [] }
  }
  return requestHttpTurn(options, deps)
}

export async function requestAiChat(options: AiChatRequestOptions, deps: AiChatDeps = {}): Promise<string> {
  const isUtoolsAi = !!options.config.useUtoolsAi || options.config.provider === 'utoolsai'
  const turn = await requestAiChatTurn(
    isUtoolsAi ? options : { ...options, tools: undefined },
    deps,
  )
  return turn.text
}
