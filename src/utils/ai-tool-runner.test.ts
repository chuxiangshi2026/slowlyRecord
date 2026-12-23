// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { AiChatError } from './ai-chat-client'
import { runAiChatWithTools, AI_CHAT_TOOL_MAX_ROUNDS } from './ai-tool-runner'
import { AI_CHAT_TOOL_DEFINITIONS } from './ai-chat-tools'
import type { AiAccessStatus, CustomAiConfig } from './ai-access'
import type { AIMemoryToolDeps } from './ai-memory-tools'

const memoryMocks = vi.hoisted(() => ({
  createDeps: vi.fn(() => ({ fake: 'desktop-deps' })),
  createHandlers: vi.fn((_deps: any) => memoryMocks.handlers),
  handlers: {
    search_memory_content: vi.fn(async () => ({
      content: [{ type: 'text', text: 'mock-result' }],
      structuredContent: { items: [], total: 0 },
    })),
    create_palace_from_knowledge: vi.fn(),
    mount_article_to_palace: vi.fn(),
    build_memory_mnemonic: vi.fn(),
    get_ai_access_status: vi.fn(),
  } as Record<string, any>,
}))

vi.mock('./ai-memory-tools', () => ({
  createDesktopAIMemoryToolDeps: memoryMocks.createDeps,
  createAIMemoryToolHandlers: memoryMocks.createHandlers,
}))

const deepseekConfig: CustomAiConfig = {
  provider: 'deepseek',
  apiKey: 'sk-secret-deepseek',
  model: 'deepseek-v4-flash',
  endpoint: 'https://api.deepseek.com/v1/chat/completions',
}

const utoolsConfig: CustomAiConfig = {
  provider: 'utoolsai',
  apiKey: '',
  model: '',
  endpoint: 'utools.ai',
  useUtoolsAi: true,
}

function jsonResponse(body: unknown, status = 200) {
  return {
    ok: status >= 200 && status < 300,
    status,
    json: async () => body,
  } as Response
}

function openAiMessage(message: Record<string, unknown>) {
  return { choices: [{ message }] }
}

function hasToolCall(id: string, name: string, args: string) {
  return {
    choices: [{
      message: {
        content: null,
        tool_calls: [{ id, type: 'function', function: { name, arguments: args } }],
      },
    }],
  }
}

function scriptedFetch(responses: unknown[]) {
  const queue = [...responses]
  return vi.fn(async () => {
    const next = queue.shift()
    if (next instanceof Error) throw next
    return jsonResponse(next)
  })
}

async function loadActualMemoryTools() {
  return vi.importActual<typeof import('./ai-memory-tools')>('./ai-memory-tools')
}

function makeFakeDeps(overrides: Partial<AIMemoryToolDeps> = {}): AIMemoryToolDeps {
  const status: AiAccessStatus = {
    enabled: true,
    customAiReady: true,
    provider: 'deepseek',
    localCapabilities: ['search_memory_content'],
    generativeCapabilities: [],
  }
  return {
    getAccessStatus: () => status,
    listContent: vi.fn(async () => [{
      type: 'word' as const,
      id: 'w1',
      title: 'apple',
      summary: '苹果',
      matchText: 'apple 苹果',
      pagePath: '/word',
    }]),
    findPalaceByPack: vi.fn(async () => null),
    createPalaceFromPack: vi.fn(async () => { throw new Error('not used') }),
    mountArticle: vi.fn(async () => { throw new Error('not used') }),
    generateMnemonic: vi.fn(async () => ({ content: [{ type: 'text' as const, text: '' }] })),
    ...overrides,
  }
}

describe('AI 工具运行器', () => {
  beforeEach(() => {
    delete (window as any).utools
    memoryMocks.createDeps.mockClear()
    memoryMocks.createHandlers.mockClear()
    memoryMocks.handlers.search_memory_content.mockReset()
    memoryMocks.handlers.search_memory_content.mockImplementation(async () => ({
      content: [{ type: 'text', text: 'mock-result' }],
      structuredContent: { items: [], total: 0 },
    }))
  })

  it('非 utools 模型执行真实本地 handler 并把工具结果回传同一模型返回最终文本', async () => {
    const actual = await loadActualMemoryTools()
    const deps = makeFakeDeps()
    const handlers = actual.createAIMemoryToolHandlers(deps)
    const executeTool = vi.fn(async (name: string, args: Record<string, unknown>) => handlers[name](args))
    const utoolsAi = vi.fn(async () => ({ content: '不应调用' }))
    ;(window as any).utools = { ai: utoolsAi }
    const fetchMock = scriptedFetch([
      hasToolCall('call_1', 'search_memory_content', '{"query":"apple"}'),
      openAiMessage({ content: '已找到 apple' }),
    ])

    const result = await runAiChatWithTools({
      config: deepseekConfig,
      systemPrompt: '系统提示',
      messages: [{ role: 'user', content: '帮我找 apple' }],
      tools: AI_CHAT_TOOL_DEFINITIONS,
      fetchImpl: fetchMock as unknown as typeof fetch,
      executeTool,
    })

    expect(result.text).toBe('已找到 apple')
    expect(result.toolEvents).toHaveLength(1)
    expect(result.toolEvents[0]).toMatchObject({
      name: 'search_memory_content',
      arguments: { query: 'apple' },
    })
    expect(result.toolEvents[0].isError).toBeUndefined()
    expect(result.toolEvents[0].resultText).toContain('apple')
    expect(executeTool).toHaveBeenCalledWith('search_memory_content', { query: 'apple' })
    expect(deps.listContent).toHaveBeenCalledWith('apple')
    expect(utoolsAi).not.toHaveBeenCalled()
    expect(fetchMock).toHaveBeenCalledTimes(2)

    const firstBody = JSON.parse((fetchMock.mock.calls[0] as any)[1].body)
    expect(firstBody.tools).toEqual(AI_CHAT_TOOL_DEFINITIONS)
    const secondBody = JSON.parse((fetchMock.mock.calls[1] as any)[1].body)
    expect(secondBody.messages).toEqual([
      { role: 'system', content: '系统提示' },
      { role: 'user', content: '帮我找 apple' },
      {
        role: 'assistant',
        content: null,
        tool_calls: [{
          id: 'call_1',
          type: 'function',
          function: { name: 'search_memory_content', arguments: '{"query":"apple"}' },
        }],
      },
      { role: 'tool', tool_call_id: 'call_1', content: result.toolEvents[0].resultText },
    ])
  }, 15000)

  it('模型直接返回最终文本时不会懒加载本地 AI 记忆工具', async () => {
    const fetchMock = scriptedFetch([openAiMessage({ content: '直接回答' })])
    const result = await runAiChatWithTools({
      config: deepseekConfig,
      systemPrompt: '系统提示',
      messages: [{ role: 'user', content: '你好' }],
      tools: AI_CHAT_TOOL_DEFINITIONS,
      fetchImpl: fetchMock as unknown as typeof fetch,
    })
    expect(result).toEqual({ text: '直接回答', toolEvents: [] })
    expect(memoryMocks.createDeps).not.toHaveBeenCalled()
    expect(memoryMocks.createHandlers).not.toHaveBeenCalled()
  })

  it('默认 executeTool 懒加载 ai-memory-tools 并保留 handler 原始 isError/result', async () => {
    memoryMocks.handlers.search_memory_content.mockImplementation(async (params: Record<string, unknown>) => {
      expect(params).toEqual({ query: 'x' })
      return {
        content: [{ type: 'text', text: 'AI 助手未开启，请先在设置中开启' }],
        isError: true,
        code: 'AI_DISABLED',
      }
    })
    const fetchMock = scriptedFetch([
      hasToolCall('call_1', 'search_memory_content', '{"query":"x"}'),
      openAiMessage({ content: '收到错误' }),
    ])
    const result = await runAiChatWithTools({
      config: deepseekConfig,
      systemPrompt: '系统提示',
      messages: [{ role: 'user', content: '查一下' }],
      tools: AI_CHAT_TOOL_DEFINITIONS,
      fetchImpl: fetchMock as unknown as typeof fetch,
    })
    expect(memoryMocks.createDeps).toHaveBeenCalledTimes(1)
    expect(memoryMocks.createHandlers).toHaveBeenCalledWith({ fake: 'desktop-deps' })
    expect(memoryMocks.handlers.search_memory_content).toHaveBeenCalledWith({ query: 'x' })
    expect(result.text).toBe('收到错误')
    expect(result.toolEvents).toEqual([{
      name: 'search_memory_content',
      arguments: { query: 'x' },
      resultText: 'AI 助手未开启，请先在设置中开启',
      isError: true,
    }])
  })

  it('总开关关闭时真实本地 handler 的 AI_DISABLED 原始结果回传给模型', async () => {
    const actual = await loadActualMemoryTools()
    const deps = makeFakeDeps({
      getAccessStatus: () => ({
        enabled: false,
        customAiReady: true,
        provider: 'deepseek',
        localCapabilities: [],
        generativeCapabilities: [],
      }),
    })
    const handlers = actual.createAIMemoryToolHandlers(deps)
    const executeTool = vi.fn(async (name: string, args: Record<string, unknown>) => handlers[name](args))
    const fetchMock = scriptedFetch([
      hasToolCall('call_1', 'search_memory_content', '{"query":"apple"}'),
      openAiMessage({ content: '当前未开启' }),
    ])
    const result = await runAiChatWithTools({
      config: deepseekConfig,
      systemPrompt: '系统提示',
      messages: [{ role: 'user', content: '找 apple' }],
      tools: AI_CHAT_TOOL_DEFINITIONS,
      fetchImpl: fetchMock as unknown as typeof fetch,
      executeTool,
    })
    expect(deps.listContent).not.toHaveBeenCalled()
    expect(result.toolEvents[0].isError).toBe(true)
    expect(result.toolEvents[0].resultText).toContain('AI 助手未开启')
  })

  it('一轮内多个并行 tool calls 全部执行并按顺序回传结果', async () => {
    const executeTool = vi.fn(async (name: string, args: Record<string, unknown>) => `${name}:${JSON.stringify(args)}`)
    const fetchMock = scriptedFetch([
      {
        choices: [{
          message: {
            content: null,
            tool_calls: [
              { id: 'call_1', type: 'function', function: { name: 'search_memory_content', arguments: '{"query":"apple"}' } },
              { id: 'call_2', type: 'function', function: { name: 'get_ai_access_status', arguments: '{}' } },
            ],
          },
        }],
      },
      openAiMessage({ content: '并行完成' }),
    ])
    const result = await runAiChatWithTools({
      config: deepseekConfig,
      systemPrompt: '系统提示',
      messages: [{ role: 'user', content: '查状态和词' }],
      tools: AI_CHAT_TOOL_DEFINITIONS,
      fetchImpl: fetchMock as unknown as typeof fetch,
      executeTool,
    })
    expect(executeTool).toHaveBeenCalledTimes(2)
    expect(result.text).toBe('并行完成')
    expect(result.toolEvents.map(event => event.name)).toEqual(['search_memory_content', 'get_ai_access_status'])
    expect(result.toolEvents.map(event => event.resultText)).toEqual([
      'search_memory_content:{"query":"apple"}',
      'get_ai_access_status:{}',
    ])
    const secondBody = JSON.parse((fetchMock.mock.calls[1] as any)[1].body)
    expect(secondBody.messages.slice(-3)).toEqual([
      {
        role: 'assistant',
        content: null,
        tool_calls: [
          { id: 'call_1', type: 'function', function: { name: 'search_memory_content', arguments: '{"query":"apple"}' } },
          { id: 'call_2', type: 'function', function: { name: 'get_ai_access_status', arguments: '{}' } },
        ],
      },
      { role: 'tool', tool_call_id: 'call_1', content: 'search_memory_content:{"query":"apple"}' },
      { role: 'tool', tool_call_id: 'call_2', content: 'get_ai_access_status:{}' },
    ])
  })

  it('超过最大轮次时抛出含 provider/model 的明确错误', async () => {
    expect(AI_CHAT_TOOL_MAX_ROUNDS).toBe(4)
    const executeTool = vi.fn(async () => 'ok')
    const fetchMock = vi.fn(async () => jsonResponse(
      hasToolCall('call_1', 'search_memory_content', '{"query":"loop"}'),
    ))
    let caught: any
    try {
      await runAiChatWithTools({
        config: deepseekConfig,
        systemPrompt: '系统提示',
        messages: [{ role: 'user', content: '循环调用' }],
        tools: AI_CHAT_TOOL_DEFINITIONS,
        maxRounds: 2,
        fetchImpl: fetchMock as unknown as typeof fetch,
        executeTool,
      })
    } catch (error) {
      caught = error
    }
    expect(caught).toBeInstanceOf(AiChatError)
    expect(caught.provider).toBe('deepseek')
    expect(caught.model).toBe('deepseek-v4-flash')
    expect(caught.message).toMatch(/轮|上限/)
    expect(caught.message).toContain('2')
    expect(caught.message).not.toContain('sk-secret-deepseek')
    expect(fetchMock).toHaveBeenCalledTimes(2)
    expect(executeTool).toHaveBeenCalledTimes(1)
  })

  it('总超时通过可注入时钟检查，超时后不再发起下一次模型请求', async () => {
    let now = 10_000
    const clock = () => now
    const executeTool = vi.fn(async () => {
      now += 5_000
      return 'ok'
    })
    const fetchMock = scriptedFetch([
      hasToolCall('call_1', 'search_memory_content', '{"query":"slow"}'),
      openAiMessage({ content: '不应到达' }),
    ])
    let caught: any
    try {
      await runAiChatWithTools({
        config: deepseekConfig,
        systemPrompt: '系统提示',
        messages: [{ role: 'user', content: '慢查询' }],
        tools: AI_CHAT_TOOL_DEFINITIONS,
        timeoutMs: 1_000,
        clock,
        fetchImpl: fetchMock as unknown as typeof fetch,
        executeTool,
      })
    } catch (error) {
      caught = error
    }
    expect(caught).toBeInstanceOf(AiChatError)
    expect(caught.message).toContain('超时')
    expect(caught.message).toContain('deepseek')
    expect(caught.message).toContain('deepseek-v4-flash')
    expect(fetchMock).toHaveBeenCalledTimes(1)
    expect(executeTool).toHaveBeenCalledTimes(1)
  })

  it('未知工具不抛到崩溃也不调用 executeTool，而以工具错误结果回传模型', async () => {
    const executeTool = vi.fn(async () => '不应执行')
    const fetchMock = scriptedFetch([
      hasToolCall('call_1', 'delete_all_data', '{}'),
      openAiMessage({ content: '无法执行该操作' }),
    ])
    const result = await runAiChatWithTools({
      config: deepseekConfig,
      systemPrompt: '系统提示',
      messages: [{ role: 'user', content: '删除数据' }],
      tools: AI_CHAT_TOOL_DEFINITIONS,
      fetchImpl: fetchMock as unknown as typeof fetch,
      executeTool,
    })
    expect(executeTool).not.toHaveBeenCalled()
    expect(result.text).toBe('无法执行该操作')
    expect(result.toolEvents).toHaveLength(1)
    expect(result.toolEvents[0]).toMatchObject({
      name: 'delete_all_data',
      arguments: {},
      isError: true,
    })
    expect(result.toolEvents[0].resultText).toContain('未知工具')
    const secondBody = JSON.parse((fetchMock.mock.calls[1] as any)[1].body)
    expect(secondBody.messages[secondBody.messages.length - 1]).toEqual({
      role: 'tool',
      tool_call_id: 'call_1',
      content: result.toolEvents[0].resultText,
    })
  })

  it('非法 JSON 参数以工具错误结果回传模型，不调用 executeTool', async () => {
    const executeTool = vi.fn(async () => '不应执行')
    const fetchMock = scriptedFetch([
      hasToolCall('call_1', 'search_memory_content', '{"query":'),
      openAiMessage({ content: '参数有误' }),
    ])
    const result = await runAiChatWithTools({
      config: deepseekConfig,
      systemPrompt: '系统提示',
      messages: [{ role: 'user', content: '查' }],
      tools: AI_CHAT_TOOL_DEFINITIONS,
      fetchImpl: fetchMock as unknown as typeof fetch,
      executeTool,
    })
    expect(executeTool).not.toHaveBeenCalled()
    expect(result.text).toBe('参数有误')
    expect(result.toolEvents).toEqual([{
      name: 'search_memory_content',
      arguments: '{"query":',
      resultText: expect.stringContaining('JSON'),
      isError: true,
    }])
  })

  it('工具执行抛出异常时以工具错误结果回传，不中断回合', async () => {
    const executeTool = vi.fn(async () => { throw new Error('boom') })
    const fetchMock = scriptedFetch([
      hasToolCall('call_1', 'search_memory_content', '{"query":"apple"}'),
      openAiMessage({ content: '执行失败但继续' }),
    ])
    const result = await runAiChatWithTools({
      config: deepseekConfig,
      systemPrompt: '系统提示',
      messages: [{ role: 'user', content: '查' }],
      tools: AI_CHAT_TOOL_DEFINITIONS,
      fetchImpl: fetchMock as unknown as typeof fetch,
      executeTool,
    })
    expect(result.text).toBe('执行失败但继续')
    expect(result.toolEvents).toHaveLength(1)
    expect(result.toolEvents[0].isError).toBe(true)
    expect(result.toolEvents[0].resultText).toContain('执行失败')
  })

  it('有工具执行但模型最终无文字时返回可见兜底文本', async () => {
    const executeTool = vi.fn(async () => 'ok')
    const fetchMock = scriptedFetch([
      hasToolCall('call_1', 'search_memory_content', '{"query":"apple"}'),
      openAiMessage({ content: '   ' }),
    ])
    const result = await runAiChatWithTools({
      config: deepseekConfig,
      systemPrompt: '系统提示',
      messages: [{ role: 'user', content: '查' }],
      tools: AI_CHAT_TOOL_DEFINITIONS,
      fetchImpl: fetchMock as unknown as typeof fetch,
      executeTool,
    })
    expect(result.text).toContain('已完成')
    expect(result.toolEvents).toHaveLength(1)
  })

  it('无工具且最终无文字时抛出含 provider/model 的明确错误', async () => {
    const fetchMock = scriptedFetch([openAiMessage({ content: '' })])
    let caught: any
    try {
      await runAiChatWithTools({
        config: deepseekConfig,
        systemPrompt: '系统提示',
        messages: [{ role: 'user', content: '你好' }],
        fetchImpl: fetchMock as unknown as typeof fetch,
      })
    } catch (error) {
      caught = error
    }
    expect(caught).toBeInstanceOf(AiChatError)
    expect(caught.message).toContain('没有返回内容')
    expect(caught.message).toContain('deepseek')
    expect(caught.message).toContain('deepseek-v4-flash')
  })

  it('OpenAI Responses 经运行器回传时保留 reasoning 输出项与 function_call_output', async () => {
    const responsesConfig: CustomAiConfig = {
      provider: 'custom',
      apiKey: 'sk-custom',
      model: 'gpt-5',
      endpoint: 'https://api.example.com/v1/responses',
      protocol: 'openai-responses',
    }
    const reasoning = { id: 'rs_1', type: 'reasoning', summary: [] }
    const rawFunctionCall = {
      id: 'fc_1',
      type: 'function_call',
      call_id: 'call_1',
      name: 'search_memory_content',
      arguments: '{"query":"apple"}',
    }
    const fetchMock = scriptedFetch([
      { output_text: '', output: [reasoning, rawFunctionCall] },
      { output_text: '查询完成', output: [] },
    ])
    const executeTool = vi.fn(async () => '结果文本')
    const result = await runAiChatWithTools({
      config: responsesConfig,
      systemPrompt: '系统提示',
      messages: [{ role: 'user', content: '找 apple' }],
      tools: AI_CHAT_TOOL_DEFINITIONS,
      fetchImpl: fetchMock as unknown as typeof fetch,
      executeTool,
    })
    expect(result.text).toBe('查询完成')
    expect(result.toolEvents).toEqual([{
      name: 'search_memory_content',
      arguments: { query: 'apple' },
      resultText: '结果文本',
    }])
    const secondBody = JSON.parse((fetchMock.mock.calls[1] as any)[1].body)
    expect(secondBody.input).toEqual([
      { role: 'user', content: '找 apple' },
      reasoning,
      rawFunctionCall,
      { type: 'function_call_output', call_id: 'call_1', output: '结果文本' },
    ])
  })

  it('utoolsai 显式分支调用宿主 AI 并保留 tools，工具事件为空且不发 HTTP', async () => {
    const ai = vi.fn(async () => ({ content: '宿主回答' }))
    ;(window as any).utools = { ai }
    const fetchMock = vi.fn()
    const executeTool = vi.fn()
    const result = await runAiChatWithTools({
      config: utoolsConfig,
      systemPrompt: '系统提示',
      messages: [{ role: 'user', content: '帮我找' }],
      tools: AI_CHAT_TOOL_DEFINITIONS,
      fetchImpl: fetchMock as unknown as typeof fetch,
      executeTool,
    })
    expect(result).toEqual({ text: '宿主回答', toolEvents: [] })
    expect(fetchMock).not.toHaveBeenCalled()
    expect(executeTool).not.toHaveBeenCalled()
    expect(ai).toHaveBeenCalledTimes(1)
    const payload = ai.mock.calls[0][0] as any
    expect('model' in payload).toBe(false)
    expect(payload.tools).toEqual(AI_CHAT_TOOL_DEFINITIONS)
    expect(payload.messages).toEqual([
      { role: 'system', content: '系统提示' },
      { role: 'user', content: '帮我找' },
    ])
  })

  it('非 utools 分支 HTTP 失败直接报错且不降级调用宿主 uTools AI', async () => {
    const ai = vi.fn(async () => ({ content: '不应调用' }))
    ;(window as any).utools = { ai }
    const fetchMock = vi.fn(async () => jsonResponse({ error: 'boom sk-secret-deepseek' }, 500))
    let caught: any
    try {
      await runAiChatWithTools({
        config: deepseekConfig,
        systemPrompt: '系统提示',
        messages: [{ role: 'user', content: '你好' }],
        tools: AI_CHAT_TOOL_DEFINITIONS,
        fetchImpl: fetchMock as unknown as typeof fetch,
        hasUtoolsAi: true,
      })
    } catch (error) {
      caught = error
    }
    expect(caught).toBeInstanceOf(AiChatError)
    expect(caught.provider).toBe('deepseek')
    expect(caught.model).toBe('deepseek-v4-flash')
    expect(caught.status).toBe(500)
    expect(caught.message).not.toContain('sk-secret-deepseek')
    expect(fetchMock).toHaveBeenCalledTimes(1)
    expect(ai).not.toHaveBeenCalled()
  })
})
