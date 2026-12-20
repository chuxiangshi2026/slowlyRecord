import { describe, expect, it } from 'vitest'
import {
  buildCustomAiRequest,
  buildCustomAiConversationRequest,
  CUSTOM_AI_PROTOCOL_OPTIONS,
  extractCustomAiContent,
  extractCustomAiTurn,
  normalizeCustomAiProtocol,
  resolveCustomAiEndpoint,
} from './custom-ai-protocol'

describe('custom-ai-protocol', () => {
  it('协议选项覆盖四种协议，非法值回落到 OpenAI Chat', () => {
    expect(CUSTOM_AI_PROTOCOL_OPTIONS.map(o => o.value)).toEqual([
      'openai-chat',
      'openai-responses',
      'anthropic',
      'gemini',
    ])
    expect(normalizeCustomAiProtocol(undefined)).toBe('openai-chat')
    expect(normalizeCustomAiProtocol('')).toBe('openai-chat')
    expect(normalizeCustomAiProtocol('unknown')).toBe('openai-chat')
    expect(normalizeCustomAiProtocol('anthropic')).toBe('anthropic')
  })

  it.each([
    ['openai-chat', 'https://api.example.com', 'm', 'https://api.example.com/v1/chat/completions'],
    ['openai-chat', 'https://api.example.com/v1', 'm', 'https://api.example.com/v1/chat/completions'],
    ['openai-chat', 'https://api.example.com/v1/chat/completions/', 'm', 'https://api.example.com/v1/chat/completions'],
    ['openai-responses', 'https://api.example.com', 'm', 'https://api.example.com/v1/responses'],
    ['openai-responses', 'https://api.example.com/v1', 'm', 'https://api.example.com/v1/responses'],
    ['openai-responses', 'https://api.example.com/v1/responses', 'm', 'https://api.example.com/v1/responses'],
    ['anthropic', 'https://api.anthropic.com', 'm', 'https://api.anthropic.com/v1/messages'],
    ['anthropic', 'https://gateway.example.com/v1', 'm', 'https://gateway.example.com/v1/messages'],
    ['anthropic', 'https://api.anthropic.com/v1/messages', 'm', 'https://api.anthropic.com/v1/messages'],
    ['gemini', 'https://generativelanguage.googleapis.com', 'gemini-2.5-flash', 'https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent'],
    ['gemini', 'https://gateway.example.com/v1beta', 'gemini-2.5-flash', 'https://gateway.example.com/v1beta/models/gemini-2.5-flash:generateContent'],
    ['gemini', 'https://gateway.example.com/v1beta/models', 'models/gemini-2.5-flash', 'https://gateway.example.com/v1beta/models/gemini-2.5-flash:generateContent'],
    ['gemini', 'https://gateway.example.com/v1beta/models/gemini-2.5-flash:generateContent', 'ignored', 'https://gateway.example.com/v1beta/models/gemini-2.5-flash:generateContent'],
  ])('解析 %s 端点：%s', (protocol, baseUrl, model, expected) => {
    expect(resolveCustomAiEndpoint(baseUrl, model, protocol)).toBe(expected)
  })

  it('缺失或非法协议地址抛出明确错误', () => {
    expect(() => resolveCustomAiEndpoint('', 'm', 'openai-chat')).toThrow(/API 地址/)
    expect(() => resolveCustomAiEndpoint('file:///etc/passwd', 'm', 'anthropic')).toThrow(/http/)
  })

  it('OpenAI Chat 请求体带 system/user 消息与可选参数', () => {
    const request = buildCustomAiRequest(
      { apiKey: 'k', model: 'm', endpoint: 'https://api.example.com/v1/chat/completions' },
      'sys',
      'user',
      { temperature: 0.2, maxTokens: 128 },
    )
    expect(request.headers).toEqual({
      'Content-Type': 'application/json',
      Authorization: 'Bearer k',
    })
    expect(request.body).toMatchObject({
      model: 'm',
      messages: [
        { role: 'system', content: 'sys' },
        { role: 'user', content: 'user' },
      ],
      temperature: 0.2,
      max_tokens: 128,
    })
  })

  it('OpenAI Responses 使用 instructions/input 与 max_output_tokens', () => {
    const request = buildCustomAiRequest(
      { apiKey: 'k', model: 'm', endpoint: 'https://api.example.com/v1/responses', protocol: 'openai-responses' },
      'sys',
      'user',
      { maxTokens: 256 },
    )
    expect(request.headers.Authorization).toBe('Bearer k')
    expect(request.body).toEqual({
      model: 'm',
      instructions: 'sys',
      input: 'user',
      max_output_tokens: 256,
    })
  })

  it('Anthropic 使用 x-api-key、版本头、system 与 messages', () => {
    const request = buildCustomAiRequest(
      { apiKey: 'k', model: 'claude', endpoint: 'https://api.anthropic.com/v1/messages', protocol: 'anthropic' },
      'sys',
      'user',
    )
    expect(request.headers).toMatchObject({
      'x-api-key': 'k',
      'anthropic-version': '2023-06-01',
    })
    expect(request.body).toMatchObject({
      model: 'claude',
      system: 'sys',
      messages: [{ role: 'user', content: 'user' }],
      max_tokens: 2048,
    })
    expect(request.body).not.toHaveProperty('temperature')
  })

  it('Gemini 使用 x-goog-api-key、systemInstruction 与 generationConfig', () => {
    const request = buildCustomAiRequest(
      { apiKey: 'k', model: 'gemini-2.5-flash', endpoint: 'https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent', protocol: 'gemini' },
      'sys',
      'user',
      { temperature: 0.5 },
    )
    expect(request.headers['x-goog-api-key']).toBe('k')
    expect(request.body).toEqual({
      systemInstruction: { parts: [{ text: 'sys' }] },
      contents: [{ role: 'user', parts: [{ text: 'user' }] }],
      generationConfig: { temperature: 0.5 },
    })
  })

  it.each([
    ['openai-chat', 'messages', ['user', 'assistant', 'user']],
    ['openai-responses', 'input', ['user', 'assistant', 'user']],
    ['anthropic', 'messages', ['user', 'assistant', 'user']],
    ['gemini', 'contents', ['user', 'model', 'user']],
  ] as const)('%s 对话保留历史轮次', (protocol, field, roles) => {
    const request = buildCustomAiConversationRequest(
      { apiKey: 'k', model: 'm', endpoint: 'https://api.example.com/v1/chat/completions', protocol },
      'sys',
      [{ role: 'user', content: '一' }, { role: 'assistant', content: '二' }, { role: 'user', content: '三' }],
    )
    const history = request.body[field] as any[]
    expect(history.filter(message => message.role !== 'system').map(message => message.role)).toEqual(roles)
    expect(history[history.length - 1]).toMatchObject(protocol === 'gemini' ? { parts: [{ text: '三' }] } : { content: '三' })
  })

  it.each([
    ['openai-chat', { choices: [{ message: { content: 'chat' } }] }, 'chat'],
    ['openai-responses', { output_text: 'direct' }, 'direct'],
    ['openai-responses', { output: [{ content: [{ type: 'output_text', text: 'a' }, { type: 'refusal', text: 'x' }, { type: 'output_text', text: 'b' }] }] }, 'ab'],
    ['anthropic', { content: [{ type: 'text', text: 'a' }, { type: 'tool_use' }, { type: 'text', text: 'b' }] }, 'ab'],
    ['gemini', { candidates: [{ content: { parts: [{ text: 'a' }, { text: 'b' }] } }] }, 'ab'],
    ['gemini', { candidates: [] }, ''],
    ['openai-chat', {}, ''],
  ])('解析 %s 响应内容为 %o', (protocol, response, expected) => {
    expect(extractCustomAiContent(protocol, response)).toBe(expected)
  })
})

describe('custom-ai-protocol 工具调用扩展', () => {
  const toolDefs = [
    {
      type: 'function' as const,
      function: {
        name: 'search_memory_content',
        description: '检索',
        parameters: {
          type: 'object',
          properties: { query: { type: 'string' } },
          required: ['query'],
          additionalProperties: false,
        },
      },
    },
    {
      type: 'function' as const,
      function: {
        name: 'get_ai_access_status',
        description: '状态',
        parameters: { type: 'object', properties: {}, additionalProperties: false },
      },
    },
  ]

  it('OpenAI Chat 工具声明与 assistant tool_calls / role:tool 往返历史', () => {
    const request = buildCustomAiConversationRequest(
      { apiKey: 'k', model: 'm', endpoint: 'https://api.example.com/v1/chat/completions', protocol: 'openai-chat' },
      'sys',
      [
        { role: 'user', content: '帮我找 apple' },
        {
          role: 'assistant',
          content: '',
          toolCalls: [
            { id: 'call_1', name: 'search_memory_content', arguments: '{"query":"apple"}' },
            { id: 'call_2', name: 'get_ai_access_status', arguments: {} },
          ],
        },
        { role: 'tool', toolCallId: 'call_1', name: 'search_memory_content', content: '找到 1 条' },
        { role: 'tool', toolCallId: 'call_2', name: 'get_ai_access_status', content: '已开启' },
      ],
      { tools: toolDefs, temperature: 0.2 },
    )
    expect(request.body.tools).toEqual([
      { type: 'function', function: { name: 'search_memory_content', description: '检索', parameters: toolDefs[0].function.parameters } },
      { type: 'function', function: { name: 'get_ai_access_status', description: '状态', parameters: toolDefs[1].function.parameters } },
    ])
    expect(request.body.messages).toEqual([
      { role: 'system', content: 'sys' },
      { role: 'user', content: '帮我找 apple' },
      {
        role: 'assistant',
        content: null,
        tool_calls: [
          { id: 'call_1', type: 'function', function: { name: 'search_memory_content', arguments: '{"query":"apple"}' } },
          { id: 'call_2', type: 'function', function: { name: 'get_ai_access_status', arguments: '{}' } },
        ],
      },
      { role: 'tool', tool_call_id: 'call_1', content: '找到 1 条' },
      { role: 'tool', tool_call_id: 'call_2', content: '已开启' },
    ])
    expect(request.body.temperature).toBe(0.2)
  })

  it('解析 OpenAI Chat 文本与并行 tool_calls', () => {
    const data = {
      choices: [{
        message: {
          content: '先查一下',
          tool_calls: [
            { id: 'call_1', type: 'function', function: { name: 'search_memory_content', arguments: '{"query":"apple"}' } },
            { id: 'call_2', type: 'function', function: { name: 'get_ai_access_status', arguments: '{}' } },
          ],
        },
      }],
    }
    expect(extractCustomAiTurn('openai-chat', data)).toEqual({
      text: '先查一下',
      toolCalls: [
        { id: 'call_1', name: 'search_memory_content', arguments: '{"query":"apple"}' },
        { id: 'call_2', name: 'get_ai_access_status', arguments: '{}' },
      ],
    })
  })

  it('OpenAI Responses 工具声明扁平成 function 并保留 reasoning 输出项与 function_call_output', () => {
    const reasoning = { id: 'rs_1', type: 'reasoning', summary: [] }
    const rawFunctionCall = {
      id: 'fc_1',
      type: 'function_call',
      call_id: 'call_1',
      name: 'search_memory_content',
      arguments: '{"query":"apple"}',
    }
    const request = buildCustomAiConversationRequest(
      { apiKey: 'k', model: 'm', endpoint: 'https://api.example.com/v1/responses', protocol: 'openai-responses' },
      'sys',
      [
        { role: 'user', content: '找 apple' },
        {
          role: 'assistant',
          content: '',
          toolCalls: [{ id: 'call_1', name: 'search_memory_content', arguments: '{"query":"apple"}' }],
          rawOutput: { output: [reasoning, rawFunctionCall] },
        },
        { role: 'tool', toolCallId: 'call_1', name: 'search_memory_content', content: '结果' },
      ],
      { tools: toolDefs },
    )
    expect(request.body.tools).toEqual([
      { type: 'function', name: 'search_memory_content', description: '检索', parameters: toolDefs[0].function.parameters },
      { type: 'function', name: 'get_ai_access_status', description: '状态', parameters: toolDefs[1].function.parameters },
    ])
    expect(request.body.input).toEqual([
      { role: 'user', content: '找 apple' },
      reasoning,
      rawFunctionCall,
      { type: 'function_call_output', call_id: 'call_1', output: '结果' },
    ])
  })

  it('解析 OpenAI Responses function_call（含并行调用）与文本', () => {
    const data = {
      output_text: '正在查',
      output: [
        { type: 'reasoning', id: 'rs_1', summary: [] },
        { type: 'function_call', id: 'fc_1', call_id: 'call_1', name: 'search_memory_content', arguments: '{"query":"apple"}' },
        { type: 'function_call', id: 'fc_2', call_id: 'call_2', name: 'get_ai_access_status', arguments: '{}' },
      ],
    }
    expect(extractCustomAiTurn('openai-responses', data)).toEqual({
      text: '正在查',
      toolCalls: [
        { id: 'call_1', name: 'search_memory_content', arguments: '{"query":"apple"}' },
        { id: 'call_2', name: 'get_ai_access_status', arguments: '{}' },
      ],
    })
  })

  it('Anthropic 工具声明 input_schema 与 tool_use / tool_result 往返历史', () => {
    const request = buildCustomAiConversationRequest(
      { apiKey: 'k', model: 'claude', endpoint: 'https://api.anthropic.com/v1/messages', protocol: 'anthropic' },
      'sys',
      [
        { role: 'user', content: '找 apple' },
        {
          role: 'assistant',
          content: '',
          toolCalls: [
            { id: 'toolu_1', name: 'search_memory_content', arguments: { query: 'apple' } },
            { id: 'toolu_2', name: 'get_ai_access_status', arguments: {} },
          ],
        },
        { role: 'tool', toolCallId: 'toolu_1', name: 'search_memory_content', content: '结果1' },
        { role: 'tool', toolCallId: 'toolu_2', name: 'get_ai_access_status', content: '结果2', isError: true },
      ],
      { tools: toolDefs },
    )
    expect(request.body.tools).toEqual([
      { name: 'search_memory_content', description: '检索', input_schema: toolDefs[0].function.parameters },
      { name: 'get_ai_access_status', description: '状态', input_schema: toolDefs[1].function.parameters },
    ])
    expect(request.body.messages).toEqual([
      { role: 'user', content: '找 apple' },
      {
        role: 'assistant',
        content: [
          { type: 'tool_use', id: 'toolu_1', name: 'search_memory_content', input: { query: 'apple' } },
          { type: 'tool_use', id: 'toolu_2', name: 'get_ai_access_status', input: {} },
        ],
      },
      {
        role: 'user',
        content: [
          { type: 'tool_result', tool_use_id: 'toolu_1', content: '结果1' },
          { type: 'tool_result', tool_use_id: 'toolu_2', content: '结果2', is_error: true },
        ],
      },
    ])
  })

  it('解析 Anthropic text 与并行 tool_use blocks', () => {
    const data = {
      content: [
        { type: 'text', text: '先查一下' },
        { type: 'tool_use', id: 'toolu_1', name: 'search_memory_content', input: { query: 'apple' } },
        { type: 'tool_use', id: 'toolu_2', name: 'get_ai_access_status', input: {} },
      ],
    }
    expect(extractCustomAiTurn('anthropic', data)).toEqual({
      text: '先查一下',
      toolCalls: [
        { id: 'toolu_1', name: 'search_memory_content', arguments: { query: 'apple' } },
        { id: 'toolu_2', name: 'get_ai_access_status', arguments: {} },
      ],
    })
  })

  it('Gemini 工具声明 functionDeclarations 与 functionCall / functionResponse 往返历史', () => {
    const request = buildCustomAiConversationRequest(
      {
        apiKey: 'k',
        model: 'gemini-2.5-flash',
        endpoint: 'https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent',
        protocol: 'gemini',
      },
      'sys',
      [
        { role: 'user', content: '找 apple' },
        {
          role: 'assistant',
          content: '',
          toolCalls: [
            { id: 'call_1', name: 'search_memory_content', arguments: { query: 'apple' } },
            { id: 'call_2', name: 'get_ai_access_status', arguments: {} },
          ],
        },
        { role: 'tool', toolCallId: 'call_1', name: 'search_memory_content', content: '结果1' },
        { role: 'tool', toolCallId: 'call_2', content: '结果2' },
      ],
      { tools: toolDefs },
    )
    expect(request.body.tools).toEqual([
      {
        functionDeclarations: [
          { name: 'search_memory_content', description: '检索', parameters: toolDefs[0].function.parameters },
          { name: 'get_ai_access_status', description: '状态', parameters: toolDefs[1].function.parameters },
        ],
      },
    ])
    expect(request.body.contents).toEqual([
      { role: 'user', parts: [{ text: '找 apple' }] },
      {
        role: 'model',
        parts: [
          { functionCall: { id: 'call_1', name: 'search_memory_content', args: { query: 'apple' } } },
          { functionCall: { id: 'call_2', name: 'get_ai_access_status', args: {} } },
        ],
      },
      {
        role: 'user',
        parts: [
          { functionResponse: { id: 'call_1', name: 'search_memory_content', response: { result: '结果1' } } },
          { functionResponse: { id: 'call_2', name: 'get_ai_access_status', response: { result: '结果2' } } },
        ],
      },
    ])
  })

  it('解析 Gemini functionCall（含并行与无 id 旧格式）', () => {
    const data = {
      candidates: [{
        content: {
          parts: [
            { text: '先查一下' },
            { functionCall: { id: 'call_1', name: 'search_memory_content', args: { query: 'apple' } } },
            { functionCall: { id: 'call_2', name: 'get_ai_access_status', args: {} } },
          ],
        },
      }],
    }
    expect(extractCustomAiTurn('gemini', data)).toEqual({
      text: '先查一下',
      toolCalls: [
        { id: 'call_1', name: 'search_memory_content', arguments: { query: 'apple' } },
        { id: 'call_2', name: 'get_ai_access_status', arguments: {} },
      ],
    })
    const legacy = {
      candidates: [{
        content: { parts: [{ functionCall: { name: 'search_memory_content', args: { query: 'apple' } } }] },
      }],
    }
    expect(extractCustomAiTurn('gemini', legacy)).toEqual({
      text: '',
      toolCalls: [{ id: '', name: 'search_memory_content', arguments: { query: 'apple' } }],
    })
    const legacyHistory = buildCustomAiConversationRequest(
      {
        apiKey: 'k',
        model: 'gemini-2.5-flash',
        endpoint: 'https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent',
        protocol: 'gemini',
      },
      'sys',
      [
        { role: 'user', content: '找' },
        {
          role: 'assistant',
          content: '',
          toolCalls: [{ id: '', name: 'search_memory_content', arguments: { query: 'apple' } }],
        },
        { role: 'tool', toolCallId: '', name: 'search_memory_content', content: '结果' },
      ],
    )
    expect(legacyHistory.body.contents).toEqual([
      { role: 'user', parts: [{ text: '找' }] },
      { role: 'model', parts: [{ functionCall: { name: 'search_memory_content', args: { query: 'apple' } } }] },
      { role: 'user', parts: [{ functionResponse: { name: 'search_memory_content', response: { result: '结果' } } }] },
    ])
  })
})
