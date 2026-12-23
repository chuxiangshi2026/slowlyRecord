// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createRequire } from 'node:module'
import fs from 'node:fs'
import path from 'node:path'
import { pegPackToLoci } from '../../mobile/src/utils/memory-palace'
import { buildTodayTaskSummary } from '../../mobile/src/utils/today-tasks'

const require = createRequire(import.meta.url)
const SKILL_ROOT = path.resolve(process.cwd(), 'mobile/ai-skill/poetry/skill')

function readGenerated(file: string) {
  const text = fs.readFileSync(path.join(SKILL_ROOT, 'data', file), 'utf8')
  const marker = 'module.exports ='
  const at = text.indexOf(marker)
  return JSON.parse(text.slice(at + marker.length).trim().replace(/;\s*$/, ''))
}

function createFakeWx(storage: Record<string, any> = {}) {
  const store = new Map<string, any>(Object.entries(storage))
  const writes = vi.fn()
  const removes = vi.fn()
  const registered: Record<string, (...args: any[]) => any> = {}
  const wx: any = {
    getStorageSync: vi.fn((key: string) => store.has(key) ? store.get(key) : ''),
    setStorageSync: vi.fn((key: string, value: any) => { writes(key, value); store.set(key, value) }),
    removeStorageSync: vi.fn((key: string) => { removes(key); store.delete(key) }),
    modelContext: {
      createSkill: vi.fn(() => ({
        registerAPI: vi.fn((name: string, handler: (...args: any[]) => any) => {
          registered[name] = handler
        }),
      })),
    },
    request: vi.fn(),
  }
  return { wx, store, writes, removes, registered }
}

function loadSkill() {
  const files = ['index.js', 'memory-tools.js', 'memory-store.js', 'ai-provider.js']
  for (const name of files) {
    const resolved = require.resolve(path.join(SKILL_ROOT, name))
    delete require.cache[resolved]
  }
  return require(path.join(SKILL_ROOT, 'index.js'))
}

function loadMemoryTools() {
  return require(path.join(SKILL_ROOT, 'memory-tools.js'))
}

const AUTH = 'sk-test-user'

function authStorage(extra: Record<string, any> = {}) {
  return {
    slowlyrecord_ai_assistant_enabled: '1',
    slowly_translation_platform: 'openai',
    slowly_translation_keys: { openai: { appkey: AUTH, key: 'gpt-4o-mini' } },
    ...extra,
  }
}

describe('微信原生 AI Skill 契约', () => {
  beforeEach(() => {
    vi.restoreAllMocks()
  })

  it('能力探测并注册六个原子接口（含移动端今日概览），非宿主环境静默返回 null', () => {
    const fake = createFakeWx()
    globalThis.wx = fake.wx
    const skill = loadSkill()
    expect(skill).toBeTruthy()
    expect(fake.wx.modelContext.createSkill).toHaveBeenCalledWith('subPackages/ai-poetry/skill')
    expect(Object.keys(fake.registered).sort()).toEqual([
      'build_memory_mnemonic',
      'create_palace_from_knowledge',
      'get_ai_access_status',
      'get_today_study_summary',
      'mount_article_to_palace',
      'search_memory_content',
    ])

    delete globalThis.wx
    expect(loadSkill()).toBeNull()
  })

  it('总开关关闭时所有工具返回 AI_DISABLED，且不写入 storage', async () => {
    const fake = createFakeWx({})
    globalThis.wx = fake.wx
    loadSkill()
    const disabledCases: Array<[string, any]> = [
      ['search_memory_content', { query: 'abc' }],
      ['create_palace_from_knowledge', { packId: 'physics-laws' }],
      ['mount_article_to_palace', { palaceId: 'p1', articleId: 'a1' }],
      ['build_memory_mnemonic', { text: 'shop' }],
      ['get_ai_access_status', {}],
      ['get_today_study_summary', {}],
    ]
    for (const [name, params] of disabledCases) {
      const result = await fake.registered[name](params)
      expect(result.code).toBe('AI_DISABLED')
      expect(result.isError).toBe(true)
    }
    expect(fake.writes).not.toHaveBeenCalled()
    expect(fake.removes).not.toHaveBeenCalled()
  })

  it('只读搜索本地数据，数字条目脱敏且不写 storage', async () => {
    const fake = createFakeWx(authStorage({
      'slowlyrecord-textmemory-data': {
        articles: [{ _id: 'a1', title: '静夜思', content: '床前明月光，疑是地上霜。' }],
      },
      slowlyrecord_memory_palace_palaces: {
        _id: 'memory_palace_palaces',
        palaces: [{ _id: 'p1', name: '物理宫殿', loci: [{ order: 1, name: '牛顿' }], sourcePackId: 'physics-laws' }],
      },
      'slowlyrecord_numbermemory-data': {
        _id: 'numbermemory-data',
        data: {
          associations: [],
          entries: [{ _id: 'n1', title: '银行卡', numbers: '6222021234567890', tags: ['银行'], description: '' }],
        },
      },
      mobile_wordbanks: [{ id: 'default', name: '默认词库' }],
      mobile_current_bank: 'default',
      slowlyrecord_bank_default_words: { _id: 'bank_default_words', data: [{ id: 'w1', word: 'shop', meaning: '商店' }] },
    }))
    globalThis.wx = fake.wx
    loadSkill()
    const query = async (params: any) => fake.registered.search_memory_content(params)

    const numberResult = await query({ query: '6222', type: 'number' })
    expect(numberResult.isError).toBeFalsy()
    const serialized = JSON.stringify(numberResult)
    expect(serialized).not.toContain('6222021234567890')
    expect(numberResult.structuredContent.items[0].summary).toContain('****90')

    const wordResult = await query({ query: 'shop' })
    expect(wordResult.structuredContent.items[0]).toMatchObject({ type: 'word', id: 'w1', pagePath: '/pages/words/words' })

    const knowledgeResult = await query({ query: '物理定律', type: 'knowledge', limit: 3 })
    expect(knowledgeResult.structuredContent.total).toBeGreaterThan(0)
    expect(knowledgeResult.structuredContent.items.length).toBeLessThanOrEqual(3)

    const palaceResult = await query({ query: '物理宫殿' })
    expect(palaceResult.structuredContent.items[0].pagePath).toContain('palaceId=p1')
    expect(fake.writes).not.toHaveBeenCalled()
  })

  it('分片文档按顺序重组；分片缺失返回可见错误而不是空数据', async () => {
    const palaceDoc = {
      _id: 'memory_palace_palaces',
      palaces: [{ _id: 'p-chunk', name: '分片宫殿', loci: [{ order: 1, name: 'A' }] }],
    }
    const full = JSON.stringify(palaceDoc)
    const cut = Math.floor(full.length / 2)
    const fake = createFakeWx(authStorage({
      slowlyrecord_memory_palace_palaces: {
        _id: 'memory_palace_palaces',
        _rev: '1',
        _chunks: 2,
        _chunkKeys: ['slowlyrecord_memory_palace_palaces__chunk__g__0', 'slowlyrecord_memory_palace_palaces__chunk__g__1'],
      },
      'slowlyrecord_memory_palace_palaces__chunk__g__0': full.slice(0, cut),
      'slowlyrecord_memory_palace_palaces__chunk__g__1': full.slice(cut),
    }))
    globalThis.wx = fake.wx
    loadSkill()
    const ok = await fake.registered.search_memory_content({ query: '分片宫殿' })
    expect(ok.structuredContent.items[0].id).toBe('p-chunk')

    fake.store.delete('slowlyrecord_memory_palace_palaces__chunk__g__1')
    const broken = await fake.registered.search_memory_content({ query: '分片宫殿' })
    expect(broken.isError).toBe(true)
    expect(broken.code).toBe('STORAGE_WRITE_FAILED')
    expect(fake.writes).not.toHaveBeenCalled()
  })

  it('建宫殿与文章挂载只返回确认页，不伪造执行结果', async () => {
    const fake = createFakeWx(authStorage({
      'slowlyrecord-textmemory-data': {
        articles: [{ _id: 'a1', title: '长文', content: '第一句。第二句。第三句。' }],
      },
      slowlyrecord_memory_palace_palaces: {
        palaces: [{ _id: 'p1', name: '空宫殿', loci: [{ order: 1 }, { order: 2 }], sourcePackId: 'physics-laws' }],
      },
    }))
    globalThis.wx = fake.wx
    loadSkill()

    const created = await fake.registered.create_palace_from_knowledge({ packId: 'physics-laws', reuseExisting: false })
    expect(created.isError).toBeFalsy()
    expect(created.structuredContent.execution).toBe('confirmation_required')
    expect(created.structuredContent.reused).toBe(false)
    expect(created.structuredContent.pagePath).toContain('packId=physics-laws')
    expect(created.structuredContent.pagePath).toContain('aiConfirm=1')

    const reused = await fake.registered.create_palace_from_knowledge({ packId: 'physics-laws' })
    expect(reused.structuredContent.reused).toBe(true)
    expect(reused.structuredContent.palaceId).toBe('p1')

    const missingPack = await fake.registered.create_palace_from_knowledge({ packId: 'not-exist' })
    expect(missingPack.code).toBe('NOT_FOUND')

    const mounted = await fake.registered.mount_article_to_palace({ palaceId: 'p1', articleId: 'a1', mode: 'sentence' })
    expect(mounted.isError).toBeFalsy()
    expect(mounted.structuredContent.execution).toBe('confirmation_required')
    expect(mounted.structuredContent.totalChunks).toBe(3)
    expect(mounted.structuredContent.freeLoci).toBe(2)
    expect(mounted.structuredContent.skipped).toBe(1)
    expect(mounted.structuredContent.pagePath).toContain('palaceId=p1')
    expect(mounted.structuredContent.pagePath).toContain('articleId=a1')

    const mountedByName = await fake.registered.mount_article_to_palace({ palaceName: '我的空宫殿', articleId: 'a1' })
    expect(mountedByName.isError).toBeFalsy()
    expect(mountedByName.structuredContent.palaceId).toBe('p1')
    expect(mountedByName.structuredContent.pagePath).toContain('palaceId=p1')

    const missingName = await fake.registered.mount_article_to_palace({ palaceName: '不存在的宫殿', articleId: 'a1' })
    expect(missingName.code).toBe('NOT_FOUND')

    const missing = await fake.registered.mount_article_to_palace({ palaceId: 'p1', articleId: 'missing' })
    expect(missing.code).toBe('NOT_FOUND')
    expect(fake.writes).not.toHaveBeenCalled()
  })

  it('规则助记返回字母/数字故事；生成式未自配返回 CUSTOM_AI_REQUIRED', async () => {
    const fake = createFakeWx({ slowlyrecord_ai_assistant_enabled: '1' })
    globalThis.wx = fake.wx
    loadSkill()
    const local = await fake.registered.build_memory_mnemonic({ text: 'shop', mode: 'local' })
    expect(local.isError).toBeFalsy()
    expect(local.structuredContent.source).toBe('local-rules')
    expect(local.structuredContent.story.length).toBeGreaterThan(0)

    const digits = await fake.registered.build_memory_mnemonic({ text: '13912345678', mode: 'local' })
    expect(digits.structuredContent.story).toContain('→')

    const custom = await fake.registered.build_memory_mnemonic({ text: 'shop', mode: 'custom' })
    expect(custom.code).toBe('CUSTOM_AI_REQUIRED')
    expect(fake.wx.request).not.toHaveBeenCalled()
  })

  it('生成式只走自配模型，缓存命中不重复请求，429 不重试且不写 storage', async () => {
    const fake = createFakeWx(authStorage())
    fake.wx.request.mockImplementation((opts: any) => {
      opts.success({ statusCode: 200, data: { choices: [{ message: { content: '想象商店里的猫' } }] } })
      return { abort: vi.fn() }
    })
    globalThis.wx = fake.wx
    loadSkill()
    const tools = loadMemoryTools()
    tools.resetRuntimeForTests()

    const first = await fake.registered.build_memory_mnemonic({ text: 'shop', mode: 'custom' })
    expect(first.isError).toBeFalsy()
    expect(first.structuredContent.story).toBe('想象商店里的猫')
    expect(first.structuredContent.cached).toBe(false)
    expect(fake.wx.request).toHaveBeenCalledTimes(1)

    const second = await fake.registered.build_memory_mnemonic({ text: 'shop', mode: 'custom' })
    expect(second.structuredContent.cached).toBe(true)
    expect(fake.wx.request).toHaveBeenCalledTimes(1)
    expect(JSON.stringify(fake.wx.request.mock.calls[0][0])).toContain(AUTH)

    fake.wx.request.mockImplementation((opts: any) => {
      opts.success({ statusCode: 429, data: {} })
      return { abort: vi.fn() }
    })
    tools.resetRuntimeForTests()
    const limited = await fake.registered.build_memory_mnemonic({ text: 'other', mode: 'custom' })
    expect(limited.code).toBe('AI_REQUEST_FAILED')
    expect(fake.wx.request).toHaveBeenCalledTimes(2)
    expect(fake.writes).not.toHaveBeenCalled()
  })

  it('知识目录与移动端 pegPackToLoci 桩位映射一致', () => {
    const index = readGenerated('knowledge-index.js') as Array<any>
    const packFiles = fs.readdirSync(path.resolve(process.cwd(), 'public/knowledgebanks'))
      .filter(name => name.endsWith('.json'))
    expect(index.length).toBe(packFiles.length)

    for (const file of packFiles) {
      const raw = JSON.parse(fs.readFileSync(path.resolve(process.cwd(), 'public/knowledgebanks', file), 'utf8'))
      const indexed = index.find(pack => pack.id === raw.id)
      expect(indexed, raw.id).toBeTruthy()
      const loci = pegPackToLoci(raw as any)
      const items = [...raw.items]
        .map((item: any, i: number) => ({ item, key: item.order ?? i + 1 }))
        .sort((a: any, b: any) => a.key - b.key)
        .map((entry: any) => entry.item)
      expect(loci.length).toBe(items.length)
      loci.forEach((locus, i) => {
        const source = indexed.items.find((item: any) => item.id === items[i].id)
        expect(source, `${raw.id} / ${items[i].id}`).toBeTruthy()
        expect(locus.name).toBe(source.question)
        expect(locus.description).toBe(source.answer)
        expect(locus.imageUrl).toBe(source.pegImageUrl)
        expect((locus as any).emoji).toBe(source.pegEmoji)
      })
    }
  })

  it('SKILL.md / mcp.json 体积在限制内且工具声明与同步脚本一致', () => {
    expect(fs.statSync(path.join(SKILL_ROOT, 'SKILL.md')).size).toBeLessThanOrEqual(16000)
    const mcpRaw = fs.readFileSync(path.join(SKILL_ROOT, 'mcp.json'), 'utf8')
    expect(Buffer.byteLength(mcpRaw)).toBeLessThanOrEqual(24000)
    const mcp = JSON.parse(mcpRaw)
    expect(mcp.apis.map((api: any) => api.name).sort()).toEqual([
      'build_memory_mnemonic',
      'create_palace_from_knowledge',
      'get_ai_access_status',
      'get_today_study_summary',
      'mount_article_to_palace',
      'search_memory_content',
    ])
  })
})
