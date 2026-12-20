export interface AiConversationMessage {
  role: 'user' | 'assistant'
  content: string
}

export interface AiChatToolCall {
  id: string
  name: string
  arguments: string | Record<string, unknown>
}

export interface AiChatTurn {
  text: string
  toolCalls: AiChatToolCall[]
  raw?: unknown
}

export interface AiToolCallMessage {
  role: 'assistant'
  content: string
  toolCalls: AiChatToolCall[]
  /** 模型原始响应（OpenAI Responses 等用于保留 reasoning 输出项） */
  rawOutput?: unknown
}

export interface AiToolResultMessage {
  role: 'tool'
  toolCallId: string
  name?: string
  content: string
  isError?: boolean
}

export type AiChatHistoryMessage =
  | AiConversationMessage
  | AiToolCallMessage
  | AiToolResultMessage
