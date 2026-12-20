import type { CustomAiConfig } from './ai-access'
import { AiChatError, aiModelLabel, requestAiChat, requestAiChatTurn } from './ai-chat-client'
import type { AiChatHistoryMessage, AiConversationMessage } from './ai-chat-types'
import type { CustomAiToolDefinition } from './custom-ai-protocol'
import { AI_MEMORY_TOOL_NAMES } from './ai-tool-names'
import { errorResult, type AiToolResult } from './ai-tool-result'

export const AI_CHAT_TOOL_MAX_ROUNDS = 4
export const AI_CHAT_TOOL_TIMEOUT_MS = 60_000

export interface AiToolEvent {
  name: string
  arguments: Record<string, unknown> | string
  resultText: string
  isError?: boolean
}

export interface RunAiChatWithToolsResult {
  text: string
  toolEvents: AiToolEvent[]
}

export interface RunAiChatWithToolsOptions {
  config: CustomAiConfig
  systemPrompt: string
  messages: readonly AiConversationMessage[]
  tools?: readonly CustomAiToolDefinition[]
  maxRounds?: number
  timeoutMs?: number
  executeTool?: (name: string, args: Record<string, unknown>) => Promise<AiToolResult<unknown> | string>
  fetchImpl?: typeof fetch
  hasUtoolsAi?: boolean | (() => boolean)
  clock?: () => number
  now?: () => number
}

function resolveHasUtoolsAi(options: RunAiChatWithToolsOptions): boolean {
  if (typeof options.hasUtoolsAi === 'function') return options.hasUtoolsAi()
  if (typeof options.hasUtoolsAi === 'boolean') return options.hasUtoolsAi
  return typeof window !== 'undefined' && typeof (window as any).utools?.ai === 'function'
}

function isAllowedToolName(name: string): boolean {
  return (AI_MEMORY_TOOL_NAMES as readonly string[]).includes(name)
}

let defaultHandlersPromise: Promise<Record<string, (params: Record<string, any>) => Promise<AiToolResult<any>>>> | null = null

function loadDefaultHandlers() {
  if (!defaultHandlersPromise) {
    defaultHandlersPromise = import('./ai-memory-tools')
      .then(module => module.createAIMemoryToolHandlers(module.createDesktopAIMemoryToolDeps()))
      .catch(error => {
        defaultHandlersPromise = null
        throw error
      })
  }
  return defaultHandlersPromise
}

async function defaultExecuteTool(name: string, args: Record<string, unknown>): Promise<AiToolResult<unknown>> {
  const handlers = await loadDefaultHandlers()
  const handler = handlers[name]
  if (!handler) return errorResult('INVALID_PARAMS', `未知工具：${name}`)
  return handler(args)
}

function normalizeToolResult(result: unknown): { text: string; isError: boolean } {
  if (typeof result === 'string') return { text: result, isError: false }
  if (result && typeof result === 'object') {
    const record = result as any
    if (Array.isArray(record.content)) {
      const text = record.content
        .map((part: any) => typeof part?.text === 'string' ? part.text : '')
        .filter((partText: string) => partText.length > 0)
        .join('\n')
      if (text) return { text, isError: !!record.isError }
      if (record.structuredContent !== undefined) {
        try {
          return { text: JSON.stringify(record.structuredContent), isError: !!record.isError }
        } catch {
          // 回退到空文本
        }
      }
      return { text: '', isError: !!record.isError }
    }
    if (typeof record.text === 'string') return { text: record.text, isError: !!record.isError }
  }
  if (result === undefined || result === null) return { text: '', isError: false }
  try {
    return { text: JSON.stringify(result), isError: false }
  } catch {
    return { text: String(result), isError: false }
  }
}

function parseToolArguments(
  raw: string | Record<string, unknown>,
): { ok: true; value: Record<string, unknown> } | { ok: false; raw: string; error: string } {
  if (raw && typeof raw === 'object' && !Array.isArray(raw)) return { ok: true, value: raw }
  if (typeof raw === 'string') {
    const trimmed = raw.trim()
    if (!trimmed) return { ok: true, value: {} }
    try {
      const parsed = JSON.parse(trimmed)
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
        return { ok: true, value: parsed as Record<string, unknown> }
      }
      return { ok: false, raw, error: '参数必须是 JSON 对象' }
    } catch {
      return { ok: false, raw, error: '参数不是合法 JSON' }
    }
  }
  return { ok: false, raw: String(raw ?? ''), error: '参数必须是 JSON 对象' }
}

function timeoutError(config: CustomAiConfig): AiChatError {
  return new AiChatError(`AI 工具调用超时（${aiModelLabel(config)}），请稍后重试`, config)
}

function roundLimitError(config: CustomAiConfig, maxRounds: number): AiChatError {
  return new AiChatError(`AI 工具调用超过最多 ${maxRounds} 轮（${aiModelLabel(config)}），请稍后重试`, config)
}

function emptyResponseError(config: CustomAiConfig): AiChatError {
  return new AiChatError(`AI 没有返回内容（${aiModelLabel(config)}），请换一个问法或稍后重试`, config)
}

function withTimeout<T>(promise: Promise<T>, ms: number, makeError: () => Error): Promise<T> {
  if (ms <= 0) return Promise.reject(makeError())
  return new Promise<T>((resolve, reject) => {
    let settled = false
    const timer = setTimeout(() => {
      if (settled) return
      settled = true
      reject(makeError())
    }, ms)
    promise.then(
      value => {
        if (settled) return
        settled = true
        clearTimeout(timer)
        resolve(value)
      },
      error => {
        if (settled) return
        settled = true
        clearTimeout(timer)
        reject(error)
      },
    )
  })
}

export async function runAiChatWithTools(
  options: RunAiChatWithToolsOptions,
): Promise<RunAiChatWithToolsResult> {
  const { config } = options
  const isUtoolsAi = !!config.useUtoolsAi || config.provider === 'utoolsai'
  if (isUtoolsAi) {
    if (!resolveHasUtoolsAi(options)) {
      throw new AiChatError(`当前环境无法调用 uTools AI（${aiModelLabel(config)}）`, config)
    }
    const rawText = await requestAiChat({
      config,
      systemPrompt: options.systemPrompt,
      messages: options.messages,
      tools: options.tools,
      timeoutMs: options.timeoutMs ?? AI_CHAT_TOOL_TIMEOUT_MS,
    }, { fetch: options.fetchImpl })
    const text = String(rawText || '').trim()
    if (!text) throw emptyResponseError(config)
    return { text, toolEvents: [] }
  }

  const getNow = options.clock || options.now || (() => Date.now())
  const timeoutMs = options.timeoutMs ?? AI_CHAT_TOOL_TIMEOUT_MS
  const rawMaxRounds = options.maxRounds ?? AI_CHAT_TOOL_MAX_ROUNDS
  const maxRounds = Number.isFinite(rawMaxRounds)
    ? Math.max(1, Math.trunc(rawMaxRounds))
    : AI_CHAT_TOOL_MAX_ROUNDS
  const start = getNow()
  const remaining = () => timeoutMs - (getNow() - start)
  const history: AiChatHistoryMessage[] = options.messages.map(message => ({
    role: message.role,
    content: message.content,
  }))
  const toolEvents: AiToolEvent[] = []
  const executeTool = options.executeTool || defaultExecuteTool

  for (let round = 0; round < maxRounds; round++) {
    const beforeRequest = remaining()
    if (beforeRequest <= 0) throw timeoutError(config)
    const turn = await requestAiChatTurn({
      config,
      systemPrompt: options.systemPrompt,
      messages: history,
      tools: options.tools,
      timeoutMs: beforeRequest,
    }, { fetch: options.fetchImpl })
    if (remaining() <= 0) throw timeoutError(config)

    const toolCalls = Array.isArray(turn.toolCalls) ? turn.toolCalls : []
    if (toolCalls.length === 0) {
      const text = String(turn.text || '').trim()
      if (text) return { text, toolEvents }
      if (toolEvents.length > 0) {
        return { text: '已完成处理，但没有返回文字说明。', toolEvents }
      }
      throw emptyResponseError(config)
    }

    if (round === maxRounds - 1) throw roundLimitError(config, maxRounds)
    history.push({
      role: 'assistant',
      content: String(turn.text || ''),
      toolCalls,
      ...(turn.raw !== undefined ? { rawOutput: turn.raw } : {}),
    })

    for (const call of toolCalls) {
      const parsed = parseToolArguments(call.arguments)
      let eventArgs: Record<string, unknown> | string
      let resultText: string
      let isError = false
      if (!parsed.ok) {
        eventArgs = parsed.raw
        resultText = `工具 ${call.name} ${parsed.error}`
        isError = true
      } else if (!isAllowedToolName(call.name)) {
        eventArgs = parsed.value
        resultText = `未知工具：${call.name}`
        isError = true
      } else {
        eventArgs = parsed.value
        let timedOut = false
        try {
          const toolPromise = Promise.resolve().then(() => executeTool(call.name, parsed.value))
          const rawResult = await withTimeout(toolPromise, remaining(), () => {
            timedOut = true
            return timeoutError(config)
          })
          const normalized = normalizeToolResult(rawResult)
          resultText = normalized.text
          isError = normalized.isError
        } catch (error) {
          if (timedOut) throw error
          resultText = `工具 ${call.name} 执行失败：${error instanceof Error && error.message ? error.message : '未知错误'}`
          isError = true
        }
      }
      toolEvents.push({
        name: call.name,
        arguments: eventArgs,
        resultText,
        ...(isError ? { isError: true } : {}),
      })
      history.push({
        role: 'tool',
        toolCallId: call.id,
        name: call.name,
        content: resultText,
        ...(isError ? { isError: true } : {}),
      })
    }
    if (remaining() <= 0) throw timeoutError(config)
  }
  throw roundLimitError(config, maxRounds)
}
