// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { AiChatError, aiModelLabel, requestAiChat, requestAiChatTurn } from './ai-chat-client'
import type { CustomAiConfig } from './ai-access'
import { resolveCustomAiConfig } from './ai-access'

const utoolsConfig: CustomAiConfig = {
  provider: 'utoolsai',
  apiKey: '',
  model: '',
  endpoint: 'utools.ai',
  useUtoolsAi: true,
}

const deepseekConfig: CustomAiConfig = {
  provider: 'deepseek',
  apiKey: 'sk-secret-deepseek',
  model: 'deepseek-v4-flash',
  endpoint: 'https://api.deepseek.com/v1/chat/completions',
}

const history = [
  { role: 'user' as const, content: '第一问' },
  { role: 'assistant' as const, content: '第一答' },
  { role: 'user' as const, content: '第二问' },
]

function jsonResponse(body: unknown, status = 200) {
  return {
    ok: status >= 200 && status < 300,
    status,
    json: async () => body,
  } as Response
}

describe('AI 对话传输客户端', () => {
  beforeEach(() => {
    delete (window as any).utools
  })

  it('utoolsai 空模型不传 model，保留 tools 与连续消息', async () => {
    const ai = vi.fn(async () => ({ content: '宿主回答' }))
    ;(window as any).utools = { ai }
    const tools = [{ type: 'function', function: { name: 'search_memory_content' } }]
    const content = await requestAiChat({
      config: utoolsConfig,
      systemPrompt: '系统提示',
      messages: history,
      tools,
    })
    expect(content).toBe('宿主回答')
    const options = ai.mock.calls[0][0]
    expect('model' in options).toBe(false)
    expect(options.tools).toEqual(tools)
    expect(options.messages).toEqual([
      { role: 'system', content: '系统提示' },
      ...history,
    ])
  })

  it('utoolsai 指定具体模型时把 model 传给宿主', async () => {
    const ai = vi.fn(async () => ({ content: '指定模型回答' }))
    ;(window as any).utools = { ai }
    await requestAiChat({
      config: { ...utoolsConfig, model: 'utools-specific-model' },
      systemPrompt: '系统提示',
      messages: history,
    })
    expect(ai.mock.calls[0][0].model).toBe('utools-specific-model')
    expect(ai.mock.calls[0][0].tools).toBeUndefined()
  })

  it('utoolsai 不可用时给出含 provider 的明确错误', async () => {
    await expect(requestAiChat({
      config: utoolsConfig,
      systemPrompt: '系统提示',
      messages: history,
    })).rejects.toThrow(/无法调用.*utoolsai/)
  })

  it('DeepSeek 等 OpenAI 兼容接口走所选模型传输并保持连续对话', async () => {
    const fetchMock = vi.fn(async () => jsonResponse({
      choices: [{ message: { content: '自配回答' } }],
    }))
    const content = await requestAiChat({
      config: deepseekConfig,
      systemPrompt: '系统提示',
      messages: history,
      tools: [{ type: 'function', function: { name: 'should_not_send' } }],
    }, { fetch: fetchMock })

    expect(content).toBe('自配回答')
    expect(fetchMock).toHaveBeenCalledTimes(1)
    const [url, init] = fetchMock.mock.calls[0] as any
    expect(url).toBe(deepseekConfig.endpoint)
    expect(init.headers.Authorization).toBe('Bearer sk-secret-deepseek')
    const body = JSON.parse(init.body)
    expect(body.model).toBe('deepseek-v4-flash')
    expect(body.messages).toEqual([
      { role: 'system', content: '系统提示' },
      ...history,
    ])
    expect(body.tools).toBeUndefined()
    expect(JSON.stringify(init)).not.toContain('should_not_send')
  })

  it.each([
    {
      name: 'Anthropic',
      protocol: 'anthropic' as const,
      endpoint: 'https://api.anthropic.com/v1/messages',
      response: { content: [{ type: 'text', text: 'Anthropic 回答' }] },
      assert: (init: any) => {
        expect(init.headers['x-api-key']).toBe('sk-custom')
        const body = JSON.parse(init.body)
        expect(body.messages).toEqual(history)
        expect(body.system).toBe('系统提示')
      },
    },
    {
      name: 'OpenAI Responses',
      protocol: 'openai-responses' as const,
      endpoint: 'https://api.example.com/v1/responses',
      response: { output: [{ content: [{ type: 'output_text', text: 'Responses 回答' }] }] },
      assert: (init: any) => {
        expect(init.headers.Authorization).toBe('Bearer sk-custom')
        const body = JSON.parse(init.body)
        expect(body.instructions).toBe('系统提示')
        expect(body.input).toEqual(history)
      },
    },
    {
      name: 'Gemini',
      protocol: 'gemini' as const,
      endpoint: 'https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent',
      response: { candidates: [{ content: { parts: [{ text: 'Gemini 回答' }] } }] },
      assert: (init: any) => {
        expect(init.headers['x-goog-api-key']).toBe('sk-custom')
        const body = JSON.parse(init.body)
        expect(body.contents).toEqual([
          { role: 'user', parts: [{ text: '第一问' }] },
          { role: 'model', parts: [{ text: '第一答' }] },
          { role: 'user', parts: [{ text: '第二问' }] },
        ])
      },
    },
    {
      name: 'OpenAI Chat',
      protocol: 'openai-chat' as const,
      endpoint: 'https://api.example.com/v1/chat/completions',
      response: { choices: [{ message: { content: 'Chat 回答' } }] },
      assert: (init: any) => {
        expect(init.headers.Authorization).toBe('Bearer sk-custom')
        const body = JSON.parse(init.body)
        expect(body.messages).toEqual([
          { role: 'system', content: '系统提示' },
          ...history,
        ])
      },
    },
  ])('自定义 $name 协议复用连续对话请求与响应解析', async ({ protocol, endpoint, response, assert }) => {
    const fetchMock = vi.fn(async () => jsonResponse(response))
    const content = await requestAiChat({
      config: {
        provider: 'custom',
        apiKey: 'sk-custom',
        model: 'custom-model',
        endpoint,
        protocol,
      },
      systemPrompt: '系统提示',
      messages: history,
    }, { fetch: fetchMock })
    expect(content).toContain('回答')
    assert((fetchMock.mock.calls[0] as any[])[1])
  })

  it('Ollama 发送系统提示与连续消息', async () => {
    const fetchMock = vi.fn(async () => jsonResponse({ message: { content: '本地模型回答' } }))
    const content = await requestAiChat({
      config: {
        provider: 'ollama',
        apiKey: '',
        model: 'qwen2.5:7b',
        endpoint: 'http://127.0.0.1:11434/api/chat',
      },
      systemPrompt: '系统提示',
      messages: history,
    }, { fetch: fetchMock })
    expect(content).toBe('本地模型回答')
    const [url, init] = fetchMock.mock.calls[0] as any
    expect(url).toBe('http://127.0.0.1:11434/api/chat')
    const body = JSON.parse(init.body)
    expect(body.model).toBe('qwen2.5:7b')
    expect(body.messages[0]).toEqual({ role: 'system', content: '系统提示' })
    expect(body.messages.slice(1)).toEqual(history)
  })

  it.each([
    { status: 429, keyword: '限流' },
    { status: 401, keyword: '鉴权' },
    { status: 500, keyword: '请求失败' },
  ])('HTTP $status 错误文案包含 provider/model 且不泄露密钥', async ({ status, keyword }) => {
    const fetchMock = vi.fn(async () => jsonResponse({ error: 'sk-secret-deepseek leaked?' }, status))
    let caught: any
    try {
      await requestAiChat({
        config: deepseekConfig,
        systemPrompt: '系统提示',
        messages: history,
      }, { fetch: fetchMock })
    } catch (error) {
      caught = error
    }
    expect(caught).toBeInstanceOf(AiChatError)
    expect(caught.status).toBe(status)
    expect(caught.message).toContain(keyword)
    expect(caught.message).toContain('deepseek')
    expect(caught.message).toContain('deepseek-v4-flash')
    expect(caught.message).not.toContain('sk-secret-deepseek')
  })

  it('网络异常错误文案包含 provider/model 且不泄露密钥', async () => {
    const fetchMock = vi.fn(async () => {
      throw new Error('connect ECONNREFUSED with sk-secret-deepseek')
    })
    let caught: any
    try {
      await requestAiChat({
        config: deepseekConfig,
        systemPrompt: '系统提示',
        messages: history,
      }, { fetch: fetchMock })
    } catch (error) {
      caught = error
    }
    expect(caught).toBeInstanceOf(AiChatError)
    expect(caught.message).toContain('deepseek')
    expect(caught.message).toContain('deepseek-v4-flash')
    expect(caught.message).not.toContain('sk-secret-deepseek')
  })

  it('超时中止请求并给出含 provider/model 的可见错误', async () => {
    const fetchMock = vi.fn((_url: any, init: any) => new Promise((_resolve, reject) => {
      init.signal.addEventListener('abort', () => {
        reject(Object.assign(new Error('aborted'), { name: 'AbortError' }))
      })
    }))
    let caught: any
    try {
      await requestAiChat({
        config: deepseekConfig,
        systemPrompt: '系统提示',
        messages: history,
        timeoutMs: 10,
      }, { fetch: fetchMock as any })
    } catch (error) {
      caught = error
    }
    expect(caught).toBeInstanceOf(AiChatError)
    expect(caught.message).toContain('超时')
    expect(caught.message).toContain('deepseek')
    expect(caught.message).toContain('deepseek-v4-flash')
    expect(caught.message).not.toContain('sk-secret-deepseek')
  })

  it.each([
    {
      provider: 'siliconflow',
      key: 'sk-siliconflow',
      model: 'tencent/Hunyuan-MT-7B',
      endpoint: 'https://api.siliconflow.cn/v1/chat/completions',
      expectedModel: 'tencent/Hunyuan-MT-7B',
    },
    {
      provider: 'minimax',
      key: 'sk-minimax',
      model: 'MiniMax-M2.7',
      endpoint: 'https://api.minimaxi.com/v1/chat/completions',
      expectedModel: 'MiniMax-M2.7',
    },
    {
      provider: 'hunyuan',
      key: 'sk-hunyuan',
      model: 'hunyuan-lite',
      endpoint: 'https://api.hunyuan.cloud.tencent.com/v1/chat/completions',
      expectedModel: 'hunyuan-lite',
    },
    {
      provider: 'qiniu',
      key: 'sk-qiniu',
      model: 'deepseek-v3',
      endpoint: 'https://openai.qiniu.com/v1/chat/completions',
      expectedModel: 'deepseek-v3',
    },
    {
      provider: 'spark',
      key: 'legacy-spark-password',
      model: 'lite',
      endpoint: 'https://spark-api-open.xf-yun.com/v1/chat/completions',
      expectedModel: 'lite',
    },
  ])('$provider 使用显式选择的模型走 OpenAI 兼容 chat 传输', async ({ provider, key, model, endpoint, expectedModel }) => {
    const config = resolveCustomAiConfig({
      [provider]: { appkey: key, key: '' },
    }, provider, false, model)
    expect(config).not.toBeNull()
    const fetchMock = vi.fn(async () => jsonResponse({
      choices: [{ message: { content: `${provider} 回答` } }],
    }))
    const content = await requestAiChat({
      config: config!,
      systemPrompt: '系统提示',
      messages: history,
    }, { fetch: fetchMock })

    expect(content).toBe(`${provider} 回答`)
    expect(fetchMock).toHaveBeenCalledTimes(1)
    const [url, init] = fetchMock.mock.calls[0] as any
    expect(url).toBe(endpoint)
    expect(init.headers.Authorization).toBe(`Bearer ${key}`)
    const body = JSON.parse(init.body)
    expect(body.model).toBe(expectedModel)
    expect(body.messages).toEqual([
      { role: 'system', content: '系统提示' },
      ...history,
    ])
  })

  it.each(['deepseek', 'qwen', 'kimi', 'glm', 'siliconflow', 'minimax', 'hunyuan', 'qiniu', 'spark', 'openai', 'custom', 'ollama', 'utoolsai'])('%s 未显式选择模型时配置不可用，不自动填默认模型', (provider) => {
    const config = resolveCustomAiConfig({
      [provider]: { appkey: provider === 'ollama' ? 'http://localhost:11434' : 'sk-test', key: '' },
    }, provider, true, '')
    expect(config).toBeNull()
  })

  it('新 provider 请求失败时直接报错，不降级到 uTools AI', async () => {
    const utoolsAi = vi.fn(async () => ({ content: '不应调用' }))
    ;(window as any).utools = { ai: utoolsAi }
    const config = resolveCustomAiConfig({
      minimax: { appkey: 'sk-minimax', key: '' },
    }, 'minimax', true, 'MiniMax-M2.7')
    expect(config).not.toBeNull()
    const fetchMock = vi.fn(async () => jsonResponse({ error: 'boom' }, 500))

    await expect(requestAiChat({
      config: config!,
      systemPrompt: '系统提示',
      messages: history,
    }, { fetch: fetchMock })).rejects.toMatchObject({
      provider: 'minimax',
      status: 500,
    })
    expect(fetchMock).toHaveBeenCalledTimes(1)
    expect(utoolsAi).not.toHaveBeenCalled()
  })

  it('模型标签空模型标注默认模型', () => {
    expect(aiModelLabel({ provider: 'utoolsai', model: '' })).toBe('utoolsai/默认模型')
    expect(aiModelLabel({ provider: 'deepseek', model: 'deepseek-v4-flash' })).toBe('deepseek/deepseek-v4-flash')
  })
})

describe('AI 对话传输客户端：结构化回合与工具', () => {
  beforeEach(() => {
    delete (window as any).utools
  })

  it('OpenAI 兼容服务通过 requestAiChatTurn 发送工具声明并返回并行 tool_calls', async () => {
    const tools = [{
      type: 'function' as const,
      function: {
        name: 'search_memory_content',
        description: '检索',
        parameters: { type: 'object', properties: { query: { type: 'string' } } },
      },
    }]
    const fetchMock = vi.fn(async () => jsonResponse({
      choices: [{
        message: {
          content: null,
          tool_calls: [
            { id: 'call_1', type: 'function', function: { name: 'search_memory_content', arguments: '{"query":"apple"}' } },
            { id: 'call_2', type: 'function', function: { name: 'get_ai_access_status', arguments: '{}' } },
          ],
        },
      }],
    }))
    const turn = await requestAiChatTurn({
      config: deepseekConfig,
      systemPrompt: '系统提示',
      messages: history,
      tools,
    }, { fetch: fetchMock })
    expect(turn.text).toBe('')
    expect(turn.toolCalls).toEqual([
      { id: 'call_1', name: 'search_memory_content', arguments: '{"query":"apple"}' },
      { id: 'call_2', name: 'get_ai_access_status', arguments: '{}' },
    ])
    expect((turn.raw as any).choices[0].message.tool_calls[0]).toMatchObject({ id: 'call_1' })
    const [, init] = fetchMock.mock.calls[0] as any
    const body = JSON.parse(init.body)
    expect(body.tools).toEqual(tools)
    expect(body.messages).toEqual([
      { role: 'system', content: '系统提示' },
      ...history,
    ])
  })

  it('自定义 Anthropic 协议通过 requestAiChatTurn 传递工具历史并解析 tool_use', async () => {
    const tools = [{
      type: 'function' as const,
      function: {
        name: 'search_memory_content',
        description: '检索',
        parameters: { type: 'object', properties: { query: { type: 'string' } }, additionalProperties: false },
      },
    }]
    const toolHistory = [
      { role: 'user' as const, content: '查 apple' },
      {
        role: 'assistant' as const,
        content: '',
        toolCalls: [{ id: 'toolu_1', name: 'search_memory_content', arguments: { query: 'apple' } }],
      },
      { role: 'tool' as const, toolCallId: 'toolu_1', name: 'search_memory_content', content: '结果' },
    ]
    const fetchMock = vi.fn(async () => jsonResponse({
      content: [
        { type: 'text', text: '查询完成' },
        { type: 'tool_use', id: 'toolu_2', name: 'get_ai_access_status', input: {} },
      ],
    }))
    const turn = await requestAiChatTurn({
      config: {
        provider: 'custom',
        apiKey: 'sk-custom',
        model: 'claude',
        endpoint: 'https://api.anthropic.com/v1/messages',
        protocol: 'anthropic',
      },
      systemPrompt: '系统提示',
      messages: toolHistory,
      tools,
    }, { fetch: fetchMock })
    expect(turn.text).toBe('查询完成')
    expect(turn.toolCalls).toEqual([
      { id: 'toolu_2', name: 'get_ai_access_status', arguments: {} },
    ])
    const [, init] = fetchMock.mock.calls[0] as any
    expect(init.headers['x-api-key']).toBe('sk-custom')
    const body = JSON.parse(init.body)
    expect(body.tools).toEqual([
      { name: 'search_memory_content', description: '检索', input_schema: tools[0].function.parameters },
    ])
    expect(body.messages).toEqual([
      { role: 'user', content: '查 apple' },
      {
        role: 'assistant',
        content: [{ type: 'tool_use', id: 'toolu_1', name: 'search_memory_content', input: { query: 'apple' } }],
      },
      {
        role: 'user',
        content: [{ type: 'tool_result', tool_use_id: 'toolu_1', content: '结果' }],
      },
    ])
  })

  it('requestAiChatTurn 的 utoolsai 分支返回文本且无工具调用', async () => {
    const ai = vi.fn(async () => ({ content: '宿主回答' }))
    ;(window as any).utools = { ai }
    const turn = await requestAiChatTurn({
      config: utoolsConfig,
      systemPrompt: '系统提示',
      messages: history,
    })
    expect(turn.text).toBe('宿主回答')
    expect(turn.toolCalls).toEqual([])
    expect(ai).toHaveBeenCalledTimes(1)
  })

  it('响应体 JSON 解析失败时返回含 provider/model 的明确错误且不泄露密钥', async () => {
    const fetchMock = vi.fn(async () => ({
      ok: true,
      status: 200,
      json: async () => { throw new Error('invalid json sk-secret-deepseek') },
    } as unknown as Response))
    let caught: any
    try {
      await requestAiChat({
        config: deepseekConfig,
        systemPrompt: '系统提示',
        messages: history,
      }, { fetch: fetchMock })
    } catch (error) {
      caught = error
    }
    expect(caught).toBeInstanceOf(AiChatError)
    expect(caught.message).toContain('无法解析')
    expect(caught.message).toContain('deepseek')
    expect(caught.message).toContain('deepseek-v4-flash')
    expect(caught.message).not.toContain('sk-secret-deepseek')
  })
})
