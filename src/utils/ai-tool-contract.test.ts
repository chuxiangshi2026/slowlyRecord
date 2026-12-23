import { describe, expect, it } from 'vitest'
import { createRequire } from 'node:module'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { AI_CHAT_TOOL_DEFINITIONS } from './ai-chat-tools'

const require = createRequire(import.meta.url)
const root = process.cwd()

function loadSchemaSource(): any {
  return require(resolve(root, 'scripts/ai-memory-tool-schema.cjs'))
}

describe('AI 记忆工具声明契约', () => {
  it('Schema 源定义五个稳定工具名', () => {
    const source = loadSchemaSource()
    expect(source.tools.map((tool: any) => tool.name)).toEqual([
      'search_memory_content',
      'create_palace_from_knowledge',
      'mount_article_to_palace',
      'build_memory_mnemonic',
      'get_ai_access_status',
    ])
    for (const tool of source.tools) {
      expect(tool.description).toBeTruthy()
      expect(tool.inputSchema).toMatchObject({ type: 'object' })
      expect(tool.inputSchema.additionalProperties).toBe(false)
      expect(tool.outputSchema).toMatchObject({ type: 'object' })
    }
  })

  it('uTools plugin.json tools 与 Schema 源一致', () => {
    const source = loadSchemaSource()
    const plugin = JSON.parse(readFileSync(resolve(root, 'public/plugin.json'), 'utf8'))
    expect(Object.keys(plugin.tools || {})).toEqual(source.tools.map((tool: any) => tool.name))
    for (const tool of source.tools) {
      expect(plugin.tools[tool.name].description).toBe(tool.description)
      expect(plugin.tools[tool.name].inputSchema).toEqual(tool.inputSchema)
      expect(plugin.tools[tool.name].outputSchema).toEqual(tool.outputSchema)
    }
  })

  it('插件内 AI 助手 Function Calling 声明与 Schema 源一致', () => {
    const source = loadSchemaSource()
    expect(AI_CHAT_TOOL_DEFINITIONS).toHaveLength(source.tools.length)
    for (const tool of source.tools) {
      const def = AI_CHAT_TOOL_DEFINITIONS.find((item: any) => item.function.name === tool.name) as any
      expect(def).toBeTruthy()
      expect(def.type).toBe('function')
      expect(def.function.description).toBe(tool.description)
      expect(def.function.parameters).toEqual(tool.inputSchema)
    }
  })

  it('小程序 mcp.json 包含 5 个共享工具与移动端扩展，桌面 plugin.json 不含扩展', () => {
    const source = loadSchemaSource()
    const mobileSchema = require(resolve(root, 'scripts/ai-memory-mobile-schema.cjs'))
    const mcp = JSON.parse(readFileSync(resolve(root, 'mobile/ai-skill/poetry/skill/mcp.json'), 'utf8'))
    const plugin = JSON.parse(readFileSync(resolve(root, 'public/plugin.json'), 'utf8'))
    expect(mcp.apis.map((api: any) => api.name)).toEqual([
      ...source.tools.map((tool: any) => tool.name),
      'get_today_study_summary',
    ])
    for (const tool of source.tools) {
      const api = mcp.apis.find((item: any) => item.name === tool.name)
      expect(api).toMatchObject({
        description: mobileSchema.mobileDescriptionOverrides[tool.name] || tool.description,
        inputSchema: tool.inputSchema,
        outputSchema: mobileSchema.mobileOutputSchemas[tool.name],
      })
      expect(api._meta.ui.pagePath).toBeTruthy()
    }
    expect(plugin.tools.get_today_study_summary).toBeUndefined()
    expect(mcp.apis.find((item: any) => item.name === 'get_today_study_summary')._meta.ui.pagePath).toBeTruthy()
  })
})
