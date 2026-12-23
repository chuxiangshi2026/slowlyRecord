// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createRequire } from 'node:module'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { registerLazyAIMemoryTools } from './ai-tool-bridge'
import { AI_ASSISTANT_STORAGE_KEY } from './ai-assistant-flag'
import { AIToolFailure } from './ai-memory-tools'
import { AI_CHAT_TOOL_DEFINITIONS } from './ai-chat-tools'

const require = createRequire(import.meta.url)
const root = process.cwd()

const host = vi.hoisted(() => ({
  enabled: true,
  depsCreated: vi.fn(),
  listContent: vi.fn(),
  findPalaceByPack: vi.fn(),
  createPalaceFromPack: vi.fn(),
  mountArticle: vi.fn(),
  generateMnemonic: vi.fn(),
  getAccessStatusError: null as Error | null,
}))

vi.mock('./ai-memory-tools', async (importOriginal) => {
  const actual = await importOriginal<typeof import('./ai-memory-tools')>()
  return {
    ...actual,
    createDesktopAIMemoryToolDeps: () => {
      host.depsCreated()
      return {
        getAccessStatus: () => {
          if (host.getAccessStatusError) throw host.getAccessStatusError
          return {
            enabled: host.enabled,
            customAiReady: false,
            localCapabilities: [],
            generativeCapabilities: [],
          }
        },
        listContent: (...args: any[]) => host.listContent(...args),
        findPalaceByPack: (...args: any[]) => host.findPalaceByPack(...args),
        createPalaceFromPack: (...args: any[]) => host.createPalaceFromPack(...args),
        mountArticle: (...args: any[]) => host.mountArticle(...args),
        generateMnemonic: (...args: any[]) => host.generateMnemonic(...args),
      }
    },
  }
})

function registerHost() {
  const callbacks: Record<string, (params?: any) => Promise<any>> = {}
  const registerTool = vi.fn((name: string, handler: (params?: any) => Promise<any>) => {
    callbacks[name] = handler
  })
  const utoolsApi = { registerTool }
  registerLazyAIMemoryTools(utoolsApi)
  return { callbacks, registerTool, utoolsApi }
}

function enableAI() {
  localStorage.setItem(AI_ASSISTANT_STORAGE_KEY, '1')
}

function toolText(result: any): string {
  return result?.content?.[0]?.text ?? ''
}

beforeEach(() => {
  localStorage.clear()
  host.depsCreated.mockClear()
  for (const fn of [
    host.listContent,
    host.findPalaceByPack,
    host.createPalaceFromPack,
    host.mountArticle,
    host.generateMnemonic,
  ]) fn.mockReset()
  host.enabled = true
  host.getAccessStatusError = null
  host.listContent.mockResolvedValue([])
  host.findPalaceByPack.mockResolvedValue(null)
  host.createPalaceFromPack.mockResolvedValue({
    palaceId: 'p-new',
    name: '宫殿',
    lociCount: 2,
    pagePath: '/memory-palace/p-new',
  })
  host.mountArticle.mockResolvedValue({
    mounted: 1,
    totalChunks: 1,
    skipped: 0,
    pagePath: '/memory-palace/p1',
    palaceId: 'p1',
    palaceName: '宫殿',
  })
  host.generateMnemonic.mockResolvedValue({
    content: [{ type: 'text', text: '助记' }],
    structuredContent: { source: 'local-rules', story: '助记' },
  })
})

afterEach(() => {
  vi.restoreAllMocks()
})

describe('fake utools 宿主 5 工具集成', () => {
  it('注册工具集合与 plugin.json、mcp.json、Schema 源声明一一对应', () => {
    const schema = require(resolve(root, 'scripts/ai-memory-tool-schema.cjs'))
    const mobileSchema = require(resolve(root, 'scripts/ai-memory-mobile-schema.cjs'))
    const plugin = JSON.parse(readFileSync(resolve(root, 'public/plugin.json'), 'utf8'))
    const mcp = JSON.parse(readFileSync(resolve(root, 'mobile/ai-skill/poetry/skill/mcp.json'), 'utf8'))
    const { callbacks, registerTool } = registerHost()

    const schemaNames = schema.tools.map((tool: any) => tool.name).sort()
    expect(Object.keys(callbacks).sort()).toEqual(schemaNames)
    expect(Object.keys(plugin.tools).sort()).toEqual(schemaNames)
    expect(registerTool.mock.calls.map(call => call[0]).sort()).toEqual(schemaNames)
    expect(registerTool).toHaveBeenCalledTimes(5)

    for (const tool of schema.tools) {
      const declared = plugin.tools[tool.name]
      expect(declared.description).toBe(tool.description)
      expect(declared.inputSchema).toEqual(tool.inputSchema)
      expect(declared.outputSchema).toEqual(tool.outputSchema)

      const api = mcp.apis.find((item: any) => item.name === tool.name)
      expect(api, tool.name).toBeTruthy()
      expect(api.description).toBe(mobileSchema.mobileDescriptionOverrides[tool.name] || tool.description)
      expect(api.inputSchema).toEqual(declared.inputSchema)
      expect(api.outputSchema).toEqual(mobileSchema.mobileOutputSchemas[tool.name])
      expect(api._meta.ui.pagePath).toBeTruthy()

      const def = AI_CHAT_TOOL_DEFINITIONS.find((item: any) => item.function.name === tool.name) as any
      expect(def).toBeTruthy()
      expect(def.function.description).toBe(declared.description)
      expect(def.function.parameters).toEqual(declared.inputSchema)

      expect(typeof callbacks[tool.name]).toBe('function')
    }
    expect(mcp.apis.every((item: any) => !String(item.name).startsWith('content_'))).toBe(true)
    expect(mcp.apis.map((item: any) => item.name)).toContain('get_today_study_summary')
    expect(plugin.tools.get_today_study_summary).toBeUndefined()
  })

  it('AI 总开关关闭时全部工具返回 AI_DISABLED，且不加载依赖、不写库', async () => {
    const { callbacks } = registerHost()
    const cases: Array<[string, any]> = [
      ['search_memory_content', { query: '静夜思' }],
      ['create_palace_from_knowledge', { packId: 'physics-laws' }],
      ['mount_article_to_palace', { palaceId: 'p1', articleId: 'a1' }],
      ['build_memory_mnemonic', { text: 'shop', mode: 'local' }],
      ['get_ai_access_status', {}],
    ]
    for (const [name, params] of cases) {
      const result = await callbacks[name](params)
      expect(result.isError).toBe(true)
      expect(result.code).toBe('AI_DISABLED')
      expect(toolText(result).startsWith('[AI_DISABLED]')).toBe(true)
      expect(toolText(result)).toContain('AI 助手未开启')
    }
    expect(host.depsCreated).not.toHaveBeenCalled()
    expect(host.listContent).not.toHaveBeenCalled()
    expect(host.createPalaceFromPack).not.toHaveBeenCalled()
    expect(host.mountArticle).not.toHaveBeenCalled()
    expect(host.generateMnemonic).not.toHaveBeenCalled()
  })

  it('坏参数与非法类型返回 INVALID_PARAMS，不抛未捕获异常', async () => {
    enableAI()
    const { callbacks } = registerHost()
    const invalidCases: Array<[string, any]> = [
      ['search_memory_content', {}],
      ['search_memory_content', { query: '   ' }],
      ['search_memory_content', { query: 'x', type: 'bogus' }],
      ['search_memory_content', 'not-an-object'],
      ['create_palace_from_knowledge', {}],
      ['create_palace_from_knowledge', { packId: 123 }],
      ['create_palace_from_knowledge', null],
      ['mount_article_to_palace', { palaceId: 'p1' }],
      ['mount_article_to_palace', { articleId: 'a1' }],
      ['mount_article_to_palace', { palaceName: '   ', articleId: 'a1' }],
      ['mount_article_to_palace', { palaceId: 'p1', palaceName: 'x'.repeat(81), articleId: 'a1' }],
      ['build_memory_mnemonic', {}],
      ['build_memory_mnemonic', { text: 42 }],
    ]
    for (const [name, params] of invalidCases) {
      const result = await callbacks[name](params)
      expect(result.isError, `${name}:${JSON.stringify(params)}`).toBe(true)
      expect(result.code).toBe('INVALID_PARAMS')
      expect(toolText(result).startsWith('[INVALID_PARAMS]')).toBe(true)
      expect(toolText(result).length).toBeLessThanOrEqual(160)
    }
    expect(host.findPalaceByPack).not.toHaveBeenCalled()
    expect(host.createPalaceFromPack).not.toHaveBeenCalled()
    expect(host.mountArticle).not.toHaveBeenCalled()
    expect(host.generateMnemonic).not.toHaveBeenCalled()
  })

  it('不存在的知识包或宫殿/文章 id 返回稳定 NOT_FOUND', async () => {
    enableAI()
    const { callbacks } = registerHost()
    host.createPalaceFromPack.mockRejectedValue(new AIToolFailure('NOT_FOUND', '知识包不存在或无法读取'))
    const missingPack = await callbacks.create_palace_from_knowledge({ packId: 'gone' })
    expect(missingPack.isError).toBe(true)
    expect(missingPack.code).toBe('NOT_FOUND')
    expect(toolText(missingPack).startsWith('[NOT_FOUND]')).toBe(true)
    expect(missingPack.structuredContent).toBeUndefined()

    host.mountArticle.mockRejectedValue(new AIToolFailure('NOT_FOUND', '记忆宫殿不存在'))
    const missingPalace = await callbacks.mount_article_to_palace({ palaceId: 'missing', articleId: 'a1' })
    expect(missingPalace.code).toBe('NOT_FOUND')
    expect(toolText(missingPalace)).toContain('记忆宫殿不存在')

    host.mountArticle.mockRejectedValue(new AIToolFailure('NOT_FOUND', '文本文章不存在'))
    const missingArticle = await callbacks.mount_article_to_palace({ palaceId: 'p1', articleId: 'missing' })
    expect(missingArticle.code).toBe('NOT_FOUND')
    expect(toolText(missingArticle)).toContain('文本文章不存在')
  })

  it('权限拒绝（桌面端仅 AI 总开关，无独立数据授权开关）返回 AI_DISABLED', async () => {
    enableAI()
    const { callbacks } = registerHost()
    await callbacks.search_memory_content({ query: 'x' })
    expect(host.listContent).toHaveBeenCalledTimes(1)

    // 调用过程中关闭总开关：桥接层直接拒绝，不再调用已加载 handler
    localStorage.setItem(AI_ASSISTANT_STORAGE_KEY, '0')
    host.listContent.mockClear()
    const revoked = await callbacks.search_memory_content({ query: 'x' })
    expect(revoked.isError).toBe(true)
    expect(revoked.code).toBe('AI_DISABLED')
    expect(toolText(revoked)).toContain('[AI_DISABLED]')
    expect(host.listContent).not.toHaveBeenCalled()

    // localStorage 仍为开启但状态读取判定为未开启时，handler 层同样拒绝且不读取数据
    enableAI()
    host.enabled = false
    host.listContent.mockClear()
    const denied = await callbacks.search_memory_content({ query: 'x' })
    expect(denied.isError).toBe(true)
    expect(denied.code).toBe('AI_DISABLED')
    expect(toolText(denied)).toContain('[AI_DISABLED]')
    expect(host.listContent).not.toHaveBeenCalled()
  })

  it('存储写入失败返回 STORAGE_WRITE_FAILED，不泄漏底层异常文本或密钥', async () => {
    enableAI()
    const { callbacks } = registerHost()
    host.createPalaceFromPack.mockRejectedValue(
      new Error(`quota exceeded sk-write-secret-123456 ${'很敏感原文'.repeat(30)}`),
    )
    const failedCreate = await callbacks.create_palace_from_knowledge({ packId: 'physics-laws' })
    expect(failedCreate.isError).toBe(true)
    expect(failedCreate.code).toBe('STORAGE_WRITE_FAILED')
    expect(toolText(failedCreate).startsWith('[STORAGE_WRITE_FAILED]')).toBe(true)
    expect(toolText(failedCreate)).not.toContain('sk-write-secret')
    expect(toolText(failedCreate)).not.toContain('敏感原文')
    expect(toolText(failedCreate).length).toBeLessThanOrEqual(160)

    host.mountArticle.mockRejectedValue(
      new AIToolFailure('STORAGE_WRITE_FAILED', `保存失败 sk-mount-secret-9999 ${'长文本'.repeat(100)}`),
    )
    const failedMount = await callbacks.mount_article_to_palace({ palaceId: 'p1', articleId: 'a1' })
    expect(failedMount.code).toBe('STORAGE_WRITE_FAILED')
    expect(toolText(failedMount).startsWith('[STORAGE_WRITE_FAILED]')).toBe(true)
    expect(toolText(failedMount)).not.toContain('sk-mount-secret')
    expect(toolText(failedMount).length).toBeLessThanOrEqual(160)
  })

  it('未知异常返回通用提示与 AI_REQUEST_FAILED/STORAGE_WRITE_FAILED，仅写本机日志', async () => {
    enableAI()
    const { callbacks } = registerHost()
    const spy = vi.spyOn(console, 'error').mockImplementation(() => {})
    host.getAccessStatusError = new Error(`status boom sk-status-secret-123456 ${'敏感原文'.repeat(40)}`)

    const readResult = await callbacks.search_memory_content({ query: 'x' })
    expect(readResult.isError).toBe(true)
    expect(readResult.code).toBe('AI_REQUEST_FAILED')
    expect(toolText(readResult)).toContain('[AI_REQUEST_FAILED]')
    expect(toolText(readResult)).not.toContain('sk-status-secret')
    expect(toolText(readResult)).not.toContain('敏感原文')
    expect(toolText(readResult).length).toBeLessThanOrEqual(160)

    const writeResult = await callbacks.mount_article_to_palace({ palaceId: 'p1', articleId: 'a1' })
    expect(writeResult.code).toBe('STORAGE_WRITE_FAILED')
    expect(toolText(writeResult)).toContain('[STORAGE_WRITE_FAILED]')
    expect(toolText(writeResult)).not.toContain('sk-status-secret')
    expect(toolText(writeResult)).not.toContain('敏感原文')
    expect(spy).toHaveBeenCalled()
  })
})
