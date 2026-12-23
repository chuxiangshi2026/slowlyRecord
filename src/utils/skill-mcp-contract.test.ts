import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { createRequire } from 'node:module'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'

const require = createRequire(import.meta.url)
const ROOT = path.resolve(__dirname, '..', '..')
const syncLib = require('../../scripts/check-skill-sync.cjs')

describe('Skill 同步与 MCP 契约', () => {
  let tmp: string
  beforeEach(() => { tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'sr-skill-sync-')) })
  afterEach(() => { fs.rmSync(tmp, { recursive: true, force: true }); vi.unstubAllGlobals() })

  it('现有共享 Skill 双端一致，且 minitool-zip-builder 不被误报', () => {
    const res = syncLib.checkAllSkills(ROOT)
    expect(res.issues).toEqual([])
    expect(res.shared).toEqual(['code-quality-review', 'utools-plugin-selfcheck', 'content-library-author'])
    expect(fs.existsSync(path.join(ROOT, '.agents/skills/minitool-zip-builder'))).toBe(true)
  })

  it('frontmatter 受限顶层解析器支持缩进续行', () => {
    const fm = syncLib.parseFrontmatter(
      '---\nname: demo\ndescription: 第一行说明\n  第二行续行\n---\n# body\n'
    )
    expect(fm.name).toBe('demo')
    expect(fm.description).toBe('第一行说明 第二行续行')
    expect(syncLib.parseFrontmatter('# no frontmatter')).toEqual({})
  })

  function seedSkill(dir: string, name: string, description: string) {
    const p = path.join(dir, 'SKILL.md')
    fs.mkdirSync(path.dirname(p), { recursive: true })
    fs.writeFileSync(p, `---\nname: ${name}\ndescription: ${description}\n---\n# ${name}\n`)
    return p
  }

  it('双端实体目录内容不一致、name/description 违规均报错', () => {
    const a = path.join(tmp, '.agents', 'skills', 'demo')
    const c = path.join(tmp, '.claude', 'skills', 'demo')
    seedSkill(a, 'demo', '足够长的描述文本用于满足三十字符下限要求')
    seedSkill(c, 'wrong-name', '短')
    const issues = syncLib.checkSkill('demo', tmp)
    expect(issues.some(i => i.includes('两端文件 SKILL.md 不一致'))).toBe(true)
    expect(issues.some(i => i.includes('name=wrong-name'))).toBe(true)
    expect(issues.some(i => i.includes('description 长度需 ≥30'))).toBe(true)
  })

  it('软链接必须在仓库内，两端指向同一有效软链接即视为同步', () => {
    fs.mkdirSync(path.join(tmp, '.agents', 'skills'), { recursive: true })
    fs.mkdirSync(path.join(tmp, '.claude', 'skills'), { recursive: true })
    const longDesc = '这是一段足够长的技能描述文本用于满足至少三十个字符的下限要求并验证解析'
    seedSkill(path.join(tmp, '.agents', 'skills', 'demo'), 'demo', longDesc)
    fs.symlinkSync(path.join(tmp, '.agents', 'skills', 'demo'), path.join(tmp, '.claude', 'skills', 'demo'), 'dir')
    expect(syncLib.checkSkill('demo', tmp)).toEqual([])
    expect(syncLib.isInsideRepo(path.join(tmp, 'x'), tmp)).toBe(true)
    expect(syncLib.isInsideRepo(path.join(os.tmpdir(), 'outside'), tmp)).toBe(false)
  })

  it('运行时 5 工具单一源同步到 plugin.json 与小程序 mcp.json，且无开发期工具混入', () => {
    const schemaTools = require('../../scripts/ai-memory-tool-schema.cjs').tools
    const names = schemaTools.map((t: any) => t.name).sort()
    expect(names).toEqual([
      'build_memory_mnemonic',
      'create_palace_from_knowledge',
      'get_ai_access_status',
      'mount_article_to_palace',
      'search_memory_content',
    ])
    const plugin = JSON.parse(fs.readFileSync(path.join(ROOT, 'public/plugin.json'), 'utf8'))
    expect(Object.keys(plugin.tools).sort()).toEqual(names)
    const mcpRaw = fs.readFileSync(path.join(ROOT, 'mobile/ai-skill/poetry/skill/mcp.json'), 'utf8')
    expect(Buffer.byteLength(mcpRaw, 'utf8')).toBeLessThan(24000)
    const mcpNames = (JSON.parse(mcpRaw).apis || []).map((a: any) => a.name).sort()
    expect(mcpNames).toEqual([...names, 'get_today_study_summary'].sort())
    for (const name of mcpNames) {
      expect(name).not.toMatch(/^content_/)
    }
  })

  it('.mcp.json 仅合并 slowrecap_content（stdio node），不动现有键', () => {
    const mcp = JSON.parse(fs.readFileSync(path.join(ROOT, '.mcp.json'), 'utf8'))
    expect(mcp.mcpServers.slowrecap_content).toEqual({
      type: 'stdio', command: 'node', args: ['scripts/mcp/content-author-server.mjs'],
    })
    expect(Object.keys(mcp.mcpServers)).toContain('winremote')
  })

  it('fake utools 宿主：只注册 5 个运行时工具、无开发期工具、AI 关闭时明确返回 AI_DISABLED', async () => {
    vi.stubGlobal('localStorage', { getItem: () => null, setItem: () => {}, removeItem: () => {} })
    const handlers: Record<string, any> = {}
    const fakeUtools = { registerTool: (name: string, handler: any) => { handlers[name] = handler } }
    const { registerLazyAIMemoryTools } = await import('./ai-tool-bridge')
    registerLazyAIMemoryTools(fakeUtools)
    expect(Object.keys(handlers).sort()).toEqual([
      'build_memory_mnemonic', 'create_palace_from_knowledge',
      'get_ai_access_status', 'mount_article_to_palace', 'search_memory_content',
    ])
    expect(Object.keys(handlers).some(n => n.startsWith('content_'))).toBe(false)
    expect(handlers['unknown_tool']).toBeUndefined()
    const res = await handlers['search_memory_content']({ query: 'x' })
    expect(res).toMatchObject({ isError: true, code: 'AI_DISABLED' })
  })
})
