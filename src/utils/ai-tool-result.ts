export type AiToolErrorCode =
  | 'AI_DISABLED'
  | 'CUSTOM_AI_REQUIRED'
  | 'AI_LOCAL_GUARD'
  | 'INVALID_PARAMS'
  | 'NOT_FOUND'
  | 'EMPTY_CONTENT'
  | 'NO_FREE_LOCUS'
  | 'STORAGE_WRITE_FAILED'
  | 'AI_REQUEST_FAILED'
  | 'INVALID_AI_RESPONSE'

export interface AiToolResult<T = unknown> {
  content: Array<{ type: 'text'; text: string }>
  structuredContent?: T
  isError?: boolean
  code?: AiToolErrorCode
}

export function okResult<T>(data: T, text?: string): AiToolResult<T> {
  return {
    content: [{ type: 'text', text: text || JSON.stringify(data) }],
    structuredContent: data,
  }
}

export function errorResult<T = unknown>(
  code: AiToolErrorCode,
  message: string,
  structuredContent?: T,
): AiToolResult<T> {
  return {
    content: [{ type: 'text', text: message }],
    ...(structuredContent !== undefined ? { structuredContent } : {}),
    isError: true,
    code,
  }
}
