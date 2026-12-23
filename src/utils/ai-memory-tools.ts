import { getDbAdapterAsync } from '@/adapters/db'
import { getAiAccessStatus, type AiAccessStatus } from './ai-access'
import { generateMnemonic, type MnemonicInput } from './ai-mnemonic'
import { errorResult, okResult, type AiToolErrorCode, type AiToolResult } from './ai-tool-result'
import { AI_MEMORY_TOOL_NAMES } from './ai-tool-names'
import { listKnowledgePacks, fetchKnowledgePack } from './knowledge-pack-service'
import { knowledgePackToLoci, chunkArticleContent } from './memory-palace-util'
import { useMemoryPalaceStore } from '@/stores/memoryPalace'
import { useNumberMemoryStore } from '@/stores/numberMemory'
import { useTextMemoryStore } from '@/stores/textMemory'
import { useWordsStore } from '@/stores/words'

export type MemoryContentType = 'word' | 'article' | 'knowledge' | 'number' | 'palace'

export interface SearchMemorySource {
  type: MemoryContentType
  id: string
  title: string
  summary: string
  matchText?: string
  pagePath: string
}

export interface PalaceSummary {
  palaceId: string
  name: string
  lociCount: number
  pagePath: string
}

export interface MountArticleInput {
  palaceId?: string
  palaceName?: string
  articleId: string
  mode: 'sentence' | 'paragraph'
  createIfMissing?: boolean
}

export interface MountArticlePayload {
  mounted: number
  totalChunks: number
  skipped: number
  pagePath: string
  palaceId?: string
  palaceName?: string
  palaceCreated?: boolean
}

export interface AIMemoryToolDeps {
  getAccessStatus: () => AiAccessStatus
  listContent: (query?: string) => Promise<SearchMemorySource[]>
  findPalaceByPack: (packId: string) => Promise<PalaceSummary | null>
  createPalaceFromPack: (packId: string) => Promise<PalaceSummary>
  mountArticle: (input: MountArticleInput) => Promise<MountArticlePayload>
  generateMnemonic: (input: MnemonicInput) => Promise<AiToolResult<any>>
}

export class AIToolFailure extends Error {
  code: AiToolErrorCode

  constructor(code: AiToolErrorCode, message: string) {
    super(message)
    this.name = 'AIToolFailure'
    this.code = code
  }
}

export type AIMemoryToolHandler = (params: Record<string, any>) => Promise<AiToolResult<any>>
export type AIMemoryToolHandlers = Record<string, AIMemoryToolHandler>

export { AI_MEMORY_TOOL_NAMES } from './ai-tool-names'

export function maskSensitiveDigits(value: unknown): string {
  return String(value ?? '').replace(/\d{3,}/g, run => {
    const stars = run.length >= 6 ? 4 : 3
    return '*'.repeat(stars) + run.slice(-2)
  })
}

function truncate(value: string, max = 120): string {
  const text = String(value || '').replace(/\s+/g, ' ').trim()
  return text.length > max ? text.slice(0, max) + '…' : text
}

function domainError(error: unknown, fallbackCode: AiToolErrorCode): AiToolResult<any> {
  if (error instanceof AIToolFailure) {
    return errorResult(error.code, error.message)
  }
  return errorResult(
    fallbackCode,
    fallbackCode === 'STORAGE_WRITE_FAILED' ? '本地学习数据操作失败，请稍后重试' : 'AI 请求失败，请稍后重试',
  )
}

function invalid(message: string): AiToolResult<any> {
  return errorResult('INVALID_PARAMS', message)
}

function requireEnabled(deps: AIMemoryToolDeps): AiToolResult<any> | null {
  const status = deps.getAccessStatus()
  if (!status.enabled) {
    return errorResult('AI_DISABLED', 'AI 助手未开启，请先在设置中开启')
  }
  return null
}

function parseLimit(value: unknown): number {
  const numeric = Number(value ?? 5)
  if (!Number.isFinite(numeric)) return 5
  return Math.min(10, Math.max(1, Math.trunc(numeric)))
}

export function createAIMemoryToolHandlers(deps: AIMemoryToolDeps): AIMemoryToolHandlers {
  return {
    async search_memory_content(params) {
      const blocked = requireEnabled(deps)
      if (blocked) return blocked
      const query = typeof params.query === 'string' ? params.query.trim() : ''
      if (!query || query.length > 100) return invalid('query 必填且长度不能超过 100 字')
      const type = String(params.type || 'all')
      if (!['all', 'word', 'article', 'knowledge', 'number', 'palace'].includes(type)) {
        return invalid('不支持的 content type')
      }
      try {
        const sources = await deps.listContent(query)
        const normalizedQuery = query.toLowerCase()
        const matched = sources
          .map((source, index) => {
            if (type !== 'all' && source.type !== type) return null
            const searchable = `${source.title}\n${source.summary}\n${source.matchText || ''}`.toLowerCase()
            if (!searchable.includes(normalizedQuery)) return null
            const title = source.title.toLowerCase()
            const rank = title === normalizedQuery ? 0 : title.startsWith(normalizedQuery) ? 1 : title.includes(normalizedQuery) ? 2 : 3
            return { source, index, rank }
          })
          .filter((item): item is { source: SearchMemorySource; index: number; rank: number } => Boolean(item))
          .sort((a, b) => a.rank - b.rank || a.index - b.index)
          .slice(0, parseLimit(params.limit))
        const items = matched.map(({ source }) => {
          const title = source.type === 'number' ? maskSensitiveDigits(source.title) : source.title
          const summary = source.type === 'number'
            ? truncate(maskSensitiveDigits(source.summary), 120)
            : truncate(source.summary, 120)
          return {
            type: source.type,
            id: source.id,
            title: truncate(title, 80),
            summary,
            pagePath: source.pagePath,
          }
        })
        return okResult({ items, total: items.length })
      } catch (error) {
        return domainError(error, 'STORAGE_WRITE_FAILED')
      }
    },

    async create_palace_from_knowledge(params) {
      const blocked = requireEnabled(deps)
      if (blocked) return blocked
      const packId = typeof params.packId === 'string' ? params.packId.trim() : ''
      if (!packId) return invalid('packId 必填')
      const reuseExisting = params.reuseExisting !== false
      try {
        if (reuseExisting) {
          const existing = await deps.findPalaceByPack(packId)
          if (existing) {
            return okResult({
              execution: 'completed',
              reused: true,
              ...existing,
            }, `已存在宫殿「${existing.name}」，直接复用`)
          }
        }
        const created = await deps.createPalaceFromPack(packId)
        return okResult({
          execution: 'completed',
          reused: false,
          ...created,
        }, `已创建宫殿「${created.name}」，共 ${created.lociCount} 桩`)
      } catch (error) {
        return domainError(error, 'STORAGE_WRITE_FAILED')
      }
    },

    async mount_article_to_palace(params) {
      const blocked = requireEnabled(deps)
      if (blocked) return blocked
      const palaceId = typeof params.palaceId === 'string' ? params.palaceId.trim() : ''
      const palaceName = typeof params.palaceName === 'string' ? params.palaceName.trim() : ''
      const articleId = typeof params.articleId === 'string' ? params.articleId.trim() : ''
      if (!articleId || (!palaceId && !palaceName)) {
        return invalid('articleId 必填，且 palaceId 与 palaceName 至少填写一个')
      }
      if (palaceName.length > 80) return invalid('palaceName 长度不能超过 80 字')
      const mode = params.mode === 'paragraph' ? 'paragraph' : 'sentence'
      const input: MountArticleInput = { articleId, mode }
      if (palaceId) input.palaceId = palaceId
      if (palaceName) {
        input.palaceName = palaceName
        input.createIfMissing = params.createIfMissing !== false
      }
      try {
        const mounted = await deps.mountArticle(input)
        const result = {
          execution: 'completed',
          palaceId: mounted.palaceId || palaceId,
          articleId,
          ...mounted,
        }
        if (mounted.palaceCreated) {
          return okResult(result, `已新建宫殿「${mounted.palaceName || palaceName}」并挂载 ${mounted.mounted} 块，共 ${mounted.totalChunks} 块`)
        }
        return okResult(result, `已挂载 ${mounted.mounted} 块，共 ${mounted.totalChunks} 块`)
      } catch (error) {
        return domainError(error, 'STORAGE_WRITE_FAILED')
      }
    },

    async build_memory_mnemonic(params) {
      const blocked = requireEnabled(deps)
      if (blocked) return blocked
      const text = typeof params.text === 'string' ? params.text.trim() : ''
      if (!text) return invalid('text 必填')
      try {
        return await deps.generateMnemonic({
          text,
          mode: params.mode === 'custom' ? 'custom' : 'local',
          provider: typeof params.provider === 'string' && params.provider.trim() ? params.provider.trim() : undefined,
        })
      } catch {
        return errorResult('AI_REQUEST_FAILED', '生成助记失败，请稍后重试')
      }
    },

    async get_ai_access_status() {
      const blocked = requireEnabled(deps)
      if (blocked) return blocked
      const status = deps.getAccessStatus()
      return okResult(status, status.customAiReady ? 'AI 助手已开启，自配 AI 可用' : 'AI 助手已开启，尚未配置自己的 AI')
    },
  }
}

const registeredApis = new WeakSet<object>()

export function registerAIMemoryTools(
  utoolsApi: any = typeof window !== 'undefined' ? (window as any).utools : undefined,
  handlers: AIMemoryToolHandlers = createAIMemoryToolHandlers(createDesktopAIMemoryToolDeps()),
): void {
  if (!utoolsApi || typeof utoolsApi.registerTool !== 'function' || registeredApis.has(utoolsApi)) return
  registeredApis.add(utoolsApi)
  for (const name of AI_MEMORY_TOOL_NAMES) {
    try {
      utoolsApi.registerTool(name, async (params: Record<string, any> = {}) => {
        try {
          return await handlers[name](params || {})
        } catch (error) {
          return domainError(error, name.includes('create') || name.includes('mount') ? 'STORAGE_WRITE_FAILED' : 'INVALID_PARAMS')
        }
      })
    } catch (error) {
      console.error(`[AI] 注册工具 ${name} 失败:`, error)
    }
  }
}

let knowledgeSourceCache: Promise<SearchMemorySource[]> | null = null

function loadKnowledgeSources(): Promise<SearchMemorySource[]> {
  if (knowledgeSourceCache) return knowledgeSourceCache
  knowledgeSourceCache = (async () => {
    const packs = await Promise.all(listKnowledgePacks().map(async info => {
      try {
        return await fetchKnowledgePack(info.id)
      } catch {
        return null
      }
    }))
    const sources: SearchMemorySource[] = []
    for (const pack of packs) {
      if (!pack) continue
      sources.push({
        type: 'knowledge',
        id: pack.id,
        title: pack.name,
        summary: pack.description || `${pack.items.length} 条知识`,
        pagePath: `/knowledge-memory/${pack.id}`,
      })
      for (const item of pack.items) {
        sources.push({
          type: 'knowledge',
          id: `${pack.id}:${item.id}`,
          title: item.question,
          summary: item.answer,
          matchText: `${pack.name} ${item.question} ${item.answer}`,
          pagePath: `/knowledge-memory/${pack.id}`,
        })
      }
    }
    return sources
  })()
  knowledgeSourceCache.catch(() => { knowledgeSourceCache = null })
  return knowledgeSourceCache
}

export function createDesktopAIMemoryToolDeps(): AIMemoryToolDeps {
  return {
    getAccessStatus: getAiAccessStatus,

    async listContent() {
      await getDbAdapterAsync()
      const sources: SearchMemorySource[] = []
      try {
        const wordsStore = useWordsStore()
        if (wordsStore.words.length === 0) {
          await wordsStore.initWordBankInfo()
          await wordsStore.listWords()
        }
        for (const word of wordsStore.words) {
          sources.push({
            type: 'word',
            id: word._id,
            title: word.text,
            summary: word.explains || '',
            matchText: `${word.text} ${word.explains || ''}`,
            pagePath: '/word',
          })
        }
      } catch { /* 单个模块失败不阻断其他结果 */ }

      try {
        const textStore = useTextMemoryStore()
        await textStore.loadArticles()
        for (const article of textStore.articles) {
          sources.push({
            type: 'article',
            id: article._id,
            title: article.title,
            summary: article.content,
            matchText: `${article.title} ${article.content}`,
            pagePath: '/text-memory',
          })
        }
      } catch { /* ignore */ }

      try {
        const numberStore = useNumberMemoryStore()
        await numberStore.loadEntries()
        for (const entry of numberStore.entries) {
          sources.push({
            type: 'number',
            id: entry._id,
            title: entry.title,
            summary: [entry.tags?.join(' '), maskSensitiveDigits(entry.numbers)].filter(Boolean).join(' · '),
            matchText: `${entry.title} ${entry.numbers} ${entry.description || ''}`,
            pagePath: '/number-memory/entries',
          })
        }
      } catch { /* ignore */ }

      try {
        const palaceStore = useMemoryPalaceStore()
        await palaceStore.loadPalaces()
        for (const palace of palaceStore.palaces) {
          sources.push({
            type: 'palace',
            id: palace._id,
            title: palace.name,
            summary: `${palace.loci.length} 桩`,
            matchText: `${palace.name} ${palace.loci.map(locus => locus.name).join(' ')}`,
            pagePath: `/memory-palace/${palace._id}`,
          })
        }
      } catch { /* ignore */ }

      try {
        sources.push(...await loadKnowledgeSources())
      } catch { /* ignore */ }

      return sources
    },

    async findPalaceByPack(packId) {
      await getDbAdapterAsync()
      const store = useMemoryPalaceStore()
      await store.loadPalaces()
      const existing = store.palaces.find(palace => palace.sourcePackId === packId)
      if (!existing) return null
      return {
        palaceId: existing._id,
        name: existing.name,
        lociCount: existing.loci.length,
        pagePath: `/memory-palace/${existing._id}`,
      }
    },

    async createPalaceFromPack(packId) {
      await getDbAdapterAsync()
      let pack
      try {
        pack = await fetchKnowledgePack(packId)
      } catch {
        throw new AIToolFailure('NOT_FOUND', '知识包不存在或无法读取')
      }
      if (!pack || !Array.isArray(pack.items) || pack.items.length === 0) {
        throw new AIToolFailure('EMPTY_CONTENT', '知识包没有可用条目')
      }
      const loci = knowledgePackToLoci(pack)
      if (loci.length === 0) throw new AIToolFailure('EMPTY_CONTENT', '知识包没有有效条目')
      const store = useMemoryPalaceStore()
      const { result, palace } = await store.createPalace(pack.name, loci, pack.id)
      if (!result.ok || !palace) {
        throw new AIToolFailure('STORAGE_WRITE_FAILED', '宫殿保存失败')
      }
      return {
        palaceId: palace._id,
        name: palace.name,
        lociCount: palace.loci.length,
        pagePath: `/memory-palace/${palace._id}`,
      }
    },

    async mountArticle({ palaceId, palaceName, articleId, mode, createIfMissing = true }) {
      await getDbAdapterAsync()
      const palaceStore = useMemoryPalaceStore()
      const textStore = useTextMemoryStore()
      await palaceStore.loadPalaces()
      await textStore.loadArticles()
      const article = textStore.articles.find(item => item._id === articleId)
      if (!article) throw new AIToolFailure('NOT_FOUND', '文本文章不存在')
      const chunks = chunkArticleContent(article.content, mode)
      if (chunks.length === 0) throw new AIToolFailure('EMPTY_CONTENT', '文章内容为空')

      const normalizeName = (value: string) => value.trim().replace(/\s+/g, '').replace(/^我的/, '')
      let palace = palaceId ? palaceStore.palaces.find(item => item._id === palaceId) : undefined
      let palaceCreated = false
      if (!palace && palaceName) {
        const targetName = normalizeName(palaceName)
        if (!targetName) throw new AIToolFailure('INVALID_PARAMS', '宫殿名称不能为空')
        const exactMatch = palaceStore.palaces.find(item => normalizeName(item.name) === targetName)
        const fuzzyMatch = palaceStore.palaces.find(item => {
          const current = normalizeName(item.name)
          if (!current) return false
          return (targetName.length >= 2 && current.includes(targetName))
            || (current.length >= 2 && targetName.includes(current))
        })
        palace = exactMatch || fuzzyMatch
        if (!palace) {
          if (!createIfMissing) throw new AIToolFailure('NOT_FOUND', `未找到宫殿「${palaceName}」`)
          const unit = mode === 'paragraph' ? '段' : '句'
          const loci = chunks.map((chunk, index) => ({
            order: index + 1,
            name: `第 ${index + 1} ${unit}`,
            description: truncate(chunk, 30),
          }))
          const { result, palace: created } = await palaceStore.createPalace(palaceName.trim(), loci)
          if (!result.ok || !created) throw new AIToolFailure('STORAGE_WRITE_FAILED', '新建宫殿失败')
          palace = created
          palaceCreated = true
        }
      }
      if (!palace) throw new AIToolFailure('NOT_FOUND', '记忆宫殿不存在')
      const targetPalaceId = palace._id
      await palaceStore.loadPegs(targetPalaceId)
      const occupied = new Set(palaceStore.pegs.map(peg => peg.locusOrder))
      const freeCount = palace.loci.filter(locus => !occupied.has(locus.order)).length
      if (freeCount === 0) throw new AIToolFailure('NO_FREE_LOCUS', '宫殿没有空桩，请先解除一个挂载')
      const { result, mounted, totalChunks } = await palaceStore.mountArticle(palace, article, mode)
      if (!result.ok) throw new AIToolFailure('STORAGE_WRITE_FAILED', '文章挂载保存失败')
      const total = typeof totalChunks === 'number' ? totalChunks : chunks.length
      return {
        mounted,
        totalChunks: total,
        skipped: Math.max(0, total - mounted),
        pagePath: `/memory-palace/${targetPalaceId}`,
        palaceId: targetPalaceId,
        palaceName: palace.name,
        ...(palaceCreated ? { palaceCreated: true } : {}),
      }
    },

    generateMnemonic(input) {
      return generateMnemonic(input)
    },
  }
}

// 供页面或后续调试显式清空知识检索缓存
export function clearKnowledgeSourceCache(): void {
  knowledgeSourceCache = null
}

