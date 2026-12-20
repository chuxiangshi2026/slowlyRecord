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

/**
 * 轻量注册五个 uTools 工具：
 * - 总开关关闭时直接返回 AI_DISABLED，不加载记忆工具与助记预设等重型依赖；
 * - 首次在开启状态下被调用时才按需加载 handlers，并复用到后续调用。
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
          return {
            content: [{ type: 'text', text: 'AI 助手未开启，请先在设置中开启' }],
            isError: true,
            code: 'AI_DISABLED',
          } satisfies ToolResult
        }
        try {
          const handlers = await loadHandlers()
          return await handlers[name](params && typeof params === 'object' ? params : {})
        } catch (error) {
          console.error(`[AI] 工具 ${name} 执行失败:`, error)
          return {
            content: [{ type: 'text', text: 'AI 工具执行失败，请稍后重试' }],
            isError: true,
            code: name.includes('create') || name.includes('mount') ? 'STORAGE_WRITE_FAILED' : 'AI_REQUEST_FAILED',
          } satisfies ToolResult
        }
      })
    } catch (error) {
      console.error(`[AI] 注册工具 ${name} 失败:`, error)
    }
  }
}
