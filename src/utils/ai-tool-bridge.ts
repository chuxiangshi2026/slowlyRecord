import { readAiAssistantEnabled } from './ai-assistant-flag'
import { AI_MEMORY_TOOL_NAMES } from './ai-tool-names'

type ToolResult = {
  content: Array<{ type: 'text'; text: string }>
  structuredContent?: unknown
  isError?: boolean
  code?: string
}

type ToolHandler = (params: Record<string, any>) => Promise<ToolResult>

const registeredApis = new WeakSet<object>()

const MAX_ERROR_TEXT_LENGTH = 160

const AI_TOOL_ERROR_CODES = new Set<string>([
  'AI_DISABLED',
  'CUSTOM_AI_REQUIRED',
  'AI_LOCAL_GUARD',
  'INVALID_PARAMS',
  'NOT_FOUND',
  'EMPTY_CONTENT',
  'NO_FREE_LOCUS',
  'STORAGE_WRITE_FAILED',
  'AI_REQUEST_FAILED',
  'INVALID_AI_RESPONSE',
])

function isKnownAiToolCode(code: unknown): code is string {
  return typeof code === 'string' && AI_TOOL_ERROR_CODES.has(code)
}

function maskSecrets(text: string): string {
  return text
    .replace(/\b(?:sk|ak|pk|rk|ghp|gho|xoxb|xoxp)[-_][A-Za-z0-9_-]{4,}/gi, match => `${match.slice(0, 2)}-***`)
    .replace(/\bBearer\s+[A-Za-z0-9._~+/=-]+/gi, 'Bearer ***')
    .replace(/((?:api[_-]?key|apikey|access[_-]?token|token|secret|authorization|password|appkey)\s*[:=：]\s*)[^\s,;，；&]+/gi, '$1***')
    .replace(/([?&](?:key|token|api_key|apikey|access_token|secret)=)[^&\s]+/gi, '$1***')
    .replace(/[A-Za-z0-9+/=_-]{32,}/g, '***')
}

/** 去掉换行堆栈、掩码密钥样式串并截断到指定上限 */
export function sanitizeAiToolErrorText(value: unknown, maxLength = MAX_ERROR_TEXT_LENGTH): string {
  const raw = String(value ?? '')
  const withoutStack = raw
    .split(/\r?\n/)
    .filter(line => !/^\s+at\s+/.test(line))
    .join(' ')
  const masked = maskSecrets(withoutStack).replace(/\s+/g, ' ').trim()
  if (!masked) return ''
  return masked.length > maxLength ? `${masked.slice(0, Math.max(0, maxLength - 1))}…` : masked
}

function formatErrorText(code: string, reason: unknown): string {
  const prefix = `[${code}] `
  const maxReason = Math.max(1, MAX_ERROR_TEXT_LENGTH - prefix.length)
  const clean = sanitizeAiToolErrorText(reason, maxReason) || '工具执行失败，请稍后重试'
  return `${prefix}${clean}`
}

function makeErrorResult(code: string, reason: unknown): ToolResult {
  return {
    content: [{ type: 'text', text: formatErrorText(code, reason) }],
    isError: true,
    code,
  }
}

function fallbackErrorCode(name: string): 'STORAGE_WRITE_FAILED' | 'AI_REQUEST_FAILED' {
  return name.includes('create') || name.includes('mount') ? 'STORAGE_WRITE_FAILED' : 'AI_REQUEST_FAILED'
}

function genericErrorMessage(code: string): string {
  return code === 'STORAGE_WRITE_FAILED' ? '本地学习数据操作失败，请稍后重试' : 'AI 工具执行失败，请稍后重试'
}

function isKnownFailure(error: unknown): error is { code: string; message: string } {
  if (!error || typeof error !== 'object') return false
  const candidate = error as { name?: unknown; code?: unknown; message?: unknown }
  return candidate.name === 'AIToolFailure'
    && isKnownAiToolCode(candidate.code)
    && typeof candidate.message === 'string'
}

function extractResultText(result: ToolResult): string {
  if (!Array.isArray(result.content)) return ''
  return result.content
    .map(part => (part && typeof part.text === 'string' ? part.text : ''))
    .filter(text => text.length > 0)
    .join(' ')
}

/**
 * 已知结构化错误保留稳定 code，只把脱敏后 ≤160 字符的原因写入返回文本；
 * 成功结果原样返回。
 */
function normalizeToolResult(name: string, raw: unknown): ToolResult {
  if (!raw || typeof raw !== 'object') {
    const code = fallbackErrorCode(name)
    return makeErrorResult(code, genericErrorMessage(code))
  }
  const result = raw as ToolResult
  if (!result.isError) return result
  if (!isKnownAiToolCode(result.code)) {
    const code = fallbackErrorCode(name)
    return makeErrorResult(code, genericErrorMessage(code))
  }
  const reason = extractResultText(result) || genericErrorMessage(result.code)
  return makeErrorResult(result.code, reason)
}

/**
 * 轻量注册五个 uTools 工具：
 * - 总开关关闭时直接返回 AI_DISABLED，不加载记忆工具与助记预设等重型依赖；
 * - 首次在开启状态下被调用时才按需加载 handlers，并复用到后续调用；
 * - 已知校验/权限/参数错误返回脱敏且 ≤160 字符的原因与稳定 code；
 * - 未知异常只返回通用提示，完整错误仅写本机日志。
 */
export function registerLazyAIMemoryTools(
  utoolsApi: any = typeof window !== 'undefined' ? (window as any).utools : undefined,
): void {
  if (!utoolsApi || typeof utoolsApi.registerTool !== 'function' || registeredApis.has(utoolsApi)) return
  registeredApis.add(utoolsApi)

  let handlersPromise: Promise<Record<string, ToolHandler>> | null = null
  const loadHandlers = () => {
    if (!handlersPromise) {
      handlersPromise = import('./ai-memory-tools')
        .then(module => module.createAIMemoryToolHandlers(module.createDesktopAIMemoryToolDeps()) as Record<string, ToolHandler>)
        .catch(error => {
          handlersPromise = null
          throw error
        })
    }
    return handlersPromise
  }

  for (const name of AI_MEMORY_TOOL_NAMES) {
    try {
      utoolsApi.registerTool(name, async (params: Record<string, any> = {}) => {
        if (!readAiAssistantEnabled()) {
          return makeErrorResult('AI_DISABLED', 'AI 助手未开启，请先在设置中开启')
        }
        try {
          const handlers = await loadHandlers()
          const handler = handlers[name]
          if (typeof handler !== 'function') {
            return makeErrorResult('AI_REQUEST_FAILED', 'AI 工具暂不可用，请稍后重试')
          }
          const result = await handler(params && typeof params === 'object' ? params : {})
          return normalizeToolResult(name, result)
        } catch (error) {
          if (isKnownFailure(error)) {
            return makeErrorResult(error.code, error.message)
          }
          console.error(`[AI] 工具 ${name} 执行失败:`, error)
          const code = fallbackErrorCode(name)
          return makeErrorResult(code, genericErrorMessage(code))
        }
      })
    } catch (error) {
      console.error(`[AI] 注册工具 ${name} 失败:`, error)
    }
  }
}
