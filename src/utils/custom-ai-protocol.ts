import type { CustomAiProtocol } from '@/types/words'
import type {
  AiChatHistoryMessage,
  AiChatToolCall,
  AiConversationMessage,
  AiToolCallMessage,
  AiToolResultMessage,
} from './ai-chat-types'

export type { AiConversationMessage } from './ai-chat-types'

export const CUSTOM_AI_PROTOCOL_OPTIONS: Array<{ value: CustomAiProtocol; label: string }> = [
  {value: 'openai-chat', label: 'OpenAI Chat Completions'},
  {value: 'openai-responses', label: 'OpenAI Responses'},
  {value: 'anthropic', label: 'Anthropic Messages'},
  {value: 'gemini', label: 'Google Gemini'},
]

export interface CustomAiRequestConfig {
  apiKey: string
  model: string
  endpoint: string
  protocol?: CustomAiProtocol
}

export interface CustomAiToolDefinition {
  type: 'function'
  function: {
    name: string
    description?: string
    parameters?: Readonly<Record<string, unknown>>
  }
}

export function normalizeCustomAiProtocol(value?: string): CustomAiProtocol {
  return CUSTOM_AI_PROTOCOL_OPTIONS.some(option => option.value === value)
    ? value as CustomAiProtocol
    : 'openai-chat'
}

function validHttpUrl(rawUrl: string): string {
  const trimmed = rawUrl.trim().replace(/\/+$/, '')
  if (!trimmed) throw new Error('请先在设置中填写自定义服务的 API 地址')
  if (!/^https?:\/\//i.test(trimmed)) throw new Error('自定义服务地址需以 http:// 或 https:// 开头')
  return trimmed
}

export function resolveCustomAiEndpoint(baseUrl: string, model: string, rawProtocol?: string): string {
  const protocol = normalizeCustomAiProtocol(rawProtocol)
  const base = validHttpUrl(baseUrl)
  if (protocol === 'openai-chat') {
    if (/\/chat\/completions$/i.test(base)) return base
    return /^[a-z]+:\/\/[^/]+$/i.test(base) ? `${base}/v1/chat/completions` : `${base}/chat/completions`
  }
  if (protocol === 'openai-responses') {
    if (/\/responses$/i.test(base)) return base
    return /^[a-z]+:\/\/[^/]+$/i.test(base) ? `${base}/v1/responses` : `${base}/responses`
  }
  if (protocol === 'anthropic') {
    if (/\/messages$/i.test(base)) return base
    return /^[a-z]+:\/\/[^/]+$/i.test(base) ? `${base}/v1/messages` : `${base}/messages`
  }
  if (/:generateContent(?:\?.*)?$/i.test(base)) return base
  const modelPath = encodeURIComponent(model.trim().replace(/^models\//, ''))
  if (/\/models$/i.test(base)) return `${base}/${modelPath}:generateContent`
  return /^[a-z]+:\/\/[^/]+$/i.test(base)
    ? `${base}/v1beta/models/${modelPath}:generateContent`
    : `${base}/models/${modelPath}:generateContent`
}

export function buildCustomAiRequest(
  config: CustomAiRequestConfig,
  systemPrompt: string,
  userPrompt: string,
  options: { temperature?: number; maxTokens?: number } = {},
): { url: string; headers: Record<string, string>; body: Record<string, unknown> } {
  const protocol = normalizeCustomAiProtocol(config.protocol)
  const headers: Record<string, string> = {'Content-Type': 'application/json'}
  let body: Record<string, unknown>

  if (protocol === 'openai-responses') {
    headers.Authorization = `Bearer ${config.apiKey}`
    body = {
      model: config.model,
      instructions: systemPrompt,
      input: userPrompt,
      ...(options.temperature === undefined ? {} : {temperature: options.temperature}),
      ...(options.maxTokens === undefined ? {} : {max_output_tokens: options.maxTokens}),
    }
  } else if (protocol === 'anthropic') {
    headers['x-api-key'] = config.apiKey
    headers['anthropic-version'] = '2023-06-01'
    body = {
      model: config.model,
      system: systemPrompt,
      messages: [{role: 'user', content: userPrompt}],
      max_tokens: options.maxTokens ?? 2048,
      ...(options.temperature === undefined ? {} : {temperature: options.temperature}),
    }
  } else if (protocol === 'gemini') {
    headers['x-goog-api-key'] = config.apiKey
    body = {
      systemInstruction: {parts: [{text: systemPrompt}]},
      contents: [{role: 'user', parts: [{text: userPrompt}]}],
      generationConfig: {
        ...(options.temperature === undefined ? {} : {temperature: options.temperature}),
        ...(options.maxTokens === undefined ? {} : {maxOutputTokens: options.maxTokens}),
      },
    }
  } else {
    headers.Authorization = `Bearer ${config.apiKey}`
    body = {
      model: config.model,
      messages: [
        {role: 'system', content: systemPrompt},
        {role: 'user', content: userPrompt},
      ],
      ...(options.temperature === undefined ? {} : {temperature: options.temperature}),
      ...(options.maxTokens === undefined ? {} : {max_tokens: options.maxTokens}),
    }
  }
  return {url: config.endpoint, headers, body}
}

export interface CustomAiConversationOptions {
  temperature?: number
  maxTokens?: number
  tools?: readonly CustomAiToolDefinition[]
}

function isToolCallMessage(message: AiChatHistoryMessage): message is AiToolCallMessage {
  return message.role === 'assistant' && Array.isArray((message as AiToolCallMessage).toolCalls)
}

function isToolResultMessage(message: AiChatHistoryMessage): message is AiToolResultMessage {
  return message.role === 'tool'
}

function stringifyArguments(args: unknown): string {
  if (typeof args === 'string') return args
  if (args === undefined) return '{}'
  try {
    return JSON.stringify(args)
  } catch {
    return '{}'
  }
}

function toObjectArguments(args: unknown): Record<string, unknown> {
  if (args && typeof args === 'object' && !Array.isArray(args)) return args as Record<string, unknown>
  if (typeof args === 'string') {
    try {
      const parsed = JSON.parse(args)
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) return parsed as Record<string, unknown>
    } catch {
      // 非法 JSON 参数回退为空对象
    }
  }
  return {}
}

function buildToolDefinitions(
  protocol: CustomAiProtocol,
  tools?: readonly CustomAiToolDefinition[],
): unknown {
  if (!tools || tools.length === 0) return undefined
  if (protocol === 'openai-responses') {
    return tools.map(tool => ({
      type: 'function',
      name: tool.function.name,
      ...(tool.function.description === undefined ? {} : { description: tool.function.description }),
      ...(tool.function.parameters === undefined ? {} : { parameters: tool.function.parameters }),
    }))
  }
  if (protocol === 'anthropic') {
    return tools.map(tool => ({
      name: tool.function.name,
      ...(tool.function.description === undefined ? {} : { description: tool.function.description }),
      input_schema: tool.function.parameters ?? { type: 'object', properties: {} },
    }))
  }
  if (protocol === 'gemini') {
    return [{
      functionDeclarations: tools.map(tool => ({
        name: tool.function.name,
        ...(tool.function.description === undefined ? {} : { description: tool.function.description }),
        ...(tool.function.parameters === undefined ? {} : { parameters: tool.function.parameters }),
      })),
    }]
  }
  return tools.map(tool => ({
    type: 'function',
    function: {
      name: tool.function.name,
      ...(tool.function.description === undefined ? {} : { description: tool.function.description }),
      ...(tool.function.parameters === undefined ? {} : { parameters: tool.function.parameters }),
    },
  }))
}

function toOpenAiChatHistoryMessage(message: AiChatHistoryMessage): Record<string, unknown> {
  if (isToolResultMessage(message)) {
    return {
      role: 'tool',
      tool_call_id: message.toolCallId,
      content: message.content,
    }
  }
  if (isToolCallMessage(message)) {
    return {
      role: 'assistant',
      content: message.content ? message.content : null,
      tool_calls: message.toolCalls.map(call => ({
        id: call.id,
        type: 'function',
        function: {
          name: call.name,
          arguments: stringifyArguments(call.arguments),
        },
      })),
    }
  }
  return { role: message.role, content: message.content }
}

function getResponsesOutputItems(rawOutput: unknown): unknown[] {
  if (Array.isArray(rawOutput)) return rawOutput
  if (rawOutput && typeof rawOutput === 'object' && Array.isArray((rawOutput as any).output)) {
    return (rawOutput as any).output
  }
  return []
}

function responsesItemCallId(item: any): string | undefined {
  if (typeof item?.call_id === 'string' && item.call_id) return item.call_id
  if (typeof item?.id === 'string' && item.id) return item.id
  return undefined
}

function buildOpenAiResponsesInput(messages: readonly AiChatHistoryMessage[]): unknown[] {
  const input: unknown[] = []
  for (const message of messages) {
    if (isToolResultMessage(message)) {
      input.push({
        type: 'function_call_output',
        call_id: message.toolCallId,
        output: message.content,
      })
      continue
    }
    if (isToolCallMessage(message)) {
      const rawItems = getResponsesOutputItems(message.rawOutput)
      for (const item of rawItems) {
        if (item && typeof item === 'object' && (item as any).type === 'reasoning') input.push(item)
      }
      if (message.content) input.push({ role: 'assistant', content: message.content })
      for (const call of message.toolCalls) {
        const rawMatch = rawItems.find(item => (
          item
          && typeof item === 'object'
          && (item as any).type === 'function_call'
          && (responsesItemCallId(item) === call.id || (item as any).id === call.id)
        ))
        if (rawMatch) {
          input.push(rawMatch)
        } else {
          input.push({
            type: 'function_call',
            call_id: call.id,
            name: call.name,
            arguments: stringifyArguments(call.arguments),
          })
        }
      }
      continue
    }
    input.push({ role: message.role, content: message.content })
  }
  return input
}

function buildAnthropicMessages(messages: readonly AiChatHistoryMessage[]): unknown[] {
  const result: unknown[] = []
  for (let i = 0; i < messages.length; i++) {
    const message = messages[i]
    if (isToolResultMessage(message)) {
      const blocks: unknown[] = []
      while (i < messages.length && isToolResultMessage(messages[i])) {
        const toolResult = messages[i] as AiToolResultMessage
        blocks.push({
          type: 'tool_result',
          tool_use_id: toolResult.toolCallId,
          content: toolResult.content,
          ...(toolResult.isError ? { is_error: true } : {}),
        })
        i++
      }
      i--
      result.push({ role: 'user', content: blocks })
      continue
    }
    if (isToolCallMessage(message)) {
      const blocks: unknown[] = []
      if (message.content) blocks.push({ type: 'text', text: message.content })
      for (const call of message.toolCalls) {
        blocks.push({
          type: 'tool_use',
          id: call.id,
          name: call.name,
          input: toObjectArguments(call.arguments),
        })
      }
      result.push({ role: 'assistant', content: blocks })
      continue
    }
    result.push({ role: message.role, content: message.content })
  }
  return result
}

function buildGeminiContents(messages: readonly AiChatHistoryMessage[]): unknown[] {
  const result: unknown[] = []
  const nameById = new Map<string, string>()
  for (let i = 0; i < messages.length; i++) {
    const message = messages[i]
    if (isToolResultMessage(message)) {
      const parts: unknown[] = []
      while (i < messages.length && isToolResultMessage(messages[i])) {
        const toolResult = messages[i] as AiToolResultMessage
        const name = toolResult.name || (toolResult.toolCallId ? nameById.get(toolResult.toolCallId) || '' : '')
        parts.push({
          functionResponse: {
            ...(toolResult.toolCallId ? { id: toolResult.toolCallId } : {}),
            ...(name ? { name } : {}),
            response: { result: toolResult.content },
          },
        })
        i++
      }
      i--
      result.push({ role: 'user', parts })
      continue
    }
    if (isToolCallMessage(message)) {
      const parts: unknown[] = []
      if (message.content) parts.push({ text: message.content })
      for (const call of message.toolCalls) {
        if (call.id) nameById.set(call.id, call.name)
        parts.push({
          functionCall: {
            ...(call.id ? { id: call.id } : {}),
            name: call.name,
            args: toObjectArguments(call.arguments),
          },
        })
      }
      result.push({ role: 'model', parts })
      continue
    }
    result.push({
      role: message.role === 'assistant' ? 'model' : 'user',
      parts: [{ text: message.content }],
    })
  }
  return result
}

export function buildCustomAiConversationRequest(
  config: CustomAiRequestConfig,
  systemPrompt: string,
  messages: readonly AiChatHistoryMessage[],
  options: CustomAiConversationOptions = {},
): { url: string; headers: Record<string, string>; body: Record<string, unknown> } {
  const lastMessage = messages[messages.length - 1]
  const request = buildCustomAiRequest(config, systemPrompt, lastMessage?.content || '', options)
  const protocol = normalizeCustomAiProtocol(config.protocol)
  if (messages.length > 0) {
    if (protocol === 'openai-responses') {
      request.body.input = buildOpenAiResponsesInput(messages)
    } else if (protocol === 'openai-chat') {
      request.body.messages = [
        { role: 'system', content: systemPrompt },
        ...messages.map(toOpenAiChatHistoryMessage),
      ]
    } else if (protocol === 'anthropic') {
      request.body.messages = buildAnthropicMessages(messages)
    } else {
      request.body.contents = buildGeminiContents(messages)
    }
  }
  const tools = buildToolDefinitions(protocol, options.tools)
  if (tools !== undefined) request.body.tools = tools
  return request
}

function parseOpenAiChatToolCalls(data: any): AiChatToolCall[] {
  const calls = data?.choices?.[0]?.message?.tool_calls
  if (!Array.isArray(calls)) return []
  return calls.map((call: any, index: number) => ({
    id: typeof call?.id === 'string' && call.id ? call.id : `call_${index + 1}`,
    name: typeof call?.function?.name === 'string' ? call.function.name : '',
    arguments: typeof call?.function?.arguments === 'string'
      ? call.function.arguments
      : (call?.function?.arguments && typeof call.function.arguments === 'object'
        ? call.function.arguments
        : ''),
  }))
}

function parseOpenAiResponsesToolCalls(data: any): AiChatToolCall[] {
  const output = Array.isArray(data?.output) ? data.output : []
  return output
    .filter((item: any) => item && item.type === 'function_call')
    .map((item: any, index: number) => ({
      id: typeof item.call_id === 'string' && item.call_id
        ? item.call_id
        : (typeof item.id === 'string' && item.id ? item.id : `call_${index + 1}`),
      name: typeof item.name === 'string' ? item.name : '',
      arguments: typeof item.arguments === 'string'
        ? item.arguments
        : (item.arguments && typeof item.arguments === 'object' ? item.arguments : ''),
    }))
}

function parseAnthropicToolCalls(data: any): AiChatToolCall[] {
  const blocks = Array.isArray(data?.content) ? data.content : []
  return blocks
    .filter((block: any) => block && block.type === 'tool_use')
    .map((block: any, index: number) => ({
      id: typeof block.id === 'string' && block.id ? block.id : `toolu_${index + 1}`,
      name: typeof block.name === 'string' ? block.name : '',
      arguments: block.input && typeof block.input === 'object' && !Array.isArray(block.input)
        ? block.input
        : (typeof block.input === 'string' ? block.input : {}),
    }))
}

function parseGeminiToolCalls(data: any): AiChatToolCall[] {
  const parts = data?.candidates?.[0]?.content?.parts
  if (!Array.isArray(parts)) return []
  const calls: AiChatToolCall[] = []
  for (const part of parts) {
    const functionCall = part?.functionCall
    if (!functionCall || typeof functionCall !== 'object') continue
    calls.push({
      id: typeof functionCall.id === 'string' ? functionCall.id : '',
      name: typeof functionCall.name === 'string' ? functionCall.name : '',
      arguments: functionCall.args && typeof functionCall.args === 'object' && !Array.isArray(functionCall.args)
        ? functionCall.args
        : (typeof functionCall.args === 'string' ? functionCall.args : {}),
    })
  }
  return calls
}

export function extractCustomAiContent(rawProtocol: string | undefined, data: any): string {
  const protocol = normalizeCustomAiProtocol(rawProtocol)
  if (protocol === 'openai-responses') {
    if (typeof data?.output_text === 'string') return data.output_text
    return (data?.output || []).flatMap((item: any) => item?.content || [])
      .filter((item: any) => item?.type === 'output_text' && typeof item?.text === 'string')
      .map((item: any) => item.text).join('')
  }
  if (protocol === 'anthropic') {
    return (data?.content || []).filter((item: any) => item?.type === 'text' && typeof item?.text === 'string')
      .map((item: any) => item.text).join('')
  }
  if (protocol === 'gemini') {
    return (data?.candidates?.[0]?.content?.parts || []).filter((part: any) => typeof part?.text === 'string')
      .map((part: any) => part.text).join('')
  }
  return typeof data?.choices?.[0]?.message?.content === 'string' ? data.choices[0].message.content : ''
}

export function extractCustomAiToolCalls(rawProtocol: string | undefined, data: any): AiChatToolCall[] {
  const protocol = normalizeCustomAiProtocol(rawProtocol)
  if (protocol === 'openai-responses') return parseOpenAiResponsesToolCalls(data)
  if (protocol === 'anthropic') return parseAnthropicToolCalls(data)
  if (protocol === 'gemini') return parseGeminiToolCalls(data)
  return parseOpenAiChatToolCalls(data)
}

export function extractCustomAiTurn(
  rawProtocol: string | undefined,
  data: any,
): { text: string; toolCalls: AiChatToolCall[] } {
  return {
    text: extractCustomAiContent(rawProtocol, data),
    toolCalls: extractCustomAiToolCalls(rawProtocol, data),
  }
}
