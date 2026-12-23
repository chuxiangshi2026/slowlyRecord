import {
  requestModel as defaultRequestModel,
  type ChatMessage,
  type ModelConnectionConfig,
} from '../../../utils/ai-connection'
import { buildLocalMnemonicResult } from './ai-assistant-core'
import { chunkArticleContent } from '../../../utils/memory-palace'
import { findFeatureByName } from '../../../utils/feature-registry'

export interface PreparedWord { word: string; meaning?: string }

export interface AddWordsBankTarget {
  bankId: string
  bankName: string
}

export type PendingAction =
  | { kind: 'add_words'; title: string; detail: string; words: PreparedWord[]; bankName?: string; bankId?: string }
  | {
      kind: 'mount_article'
      title: string
      detail: string
      articleId: string
      articleTitle: string
      palaceId?: string
      palaceName?: string
      newPalaceName?: string
      newLocusNames?: string[]
      mode: 'sentence' | 'paragraph'
      chunkCount: number
      plannedCount: number
    }
  | { kind: 'create_pack_palace'; title: string; detail: string; packId: string; packName: string; itemCount: number }

export interface LinkCard {
  kind: 'link'
  title: string
  description: string
  path: string
  isTab?: boolean
}

export interface LocalSources {
  words: Array<{ id: string; word: string; meaning?: string }>
  articles: Array<{ _id: string; title: string; content: string }>
  numbers: Array<{ _id: string; title: string; numbers: string; description?: string }>
  palaces: Array<{ _id: string; name: string; loci: unknown[] }>
}

export interface LocalSearchHit {
  id: string
  type: 'word' | 'article' | 'number' | 'palace'
  typeLabel: string
  title: string
  summary: string
  pagePath: string
}

export interface MountableArticle {
  _id: string
  title: string
  content: string
}

export interface ActionExecutionDeps {
  resolveBankId: (bankName?: string) => string
  importWords: (words: PreparedWord[], bankId: string) => Promise<{ importedCount: number; message?: string; success?: boolean }>
  getArticle: (articleId: string) => MountableArticle | undefined
  createPalace: (name: string, loci: Array<{ order: number; name: string }>) => { _id: string }
  mountArticle: (palaceId: string, article: MountableArticle, mode: 'sentence' | 'paragraph') => { mounted: number; totalChunks: number }
  openPackConfirmed: (packId: string) => void
}

export const DEFAULT_NEW_PALACE_LOCI = [
  '家门', '玄关鞋柜', '客厅沙发', '茶几', '电视柜', '阳台窗',
  '餐桌', '厨房灶台', '走廊挂画', '卧室门', '床头', '书桌',
]

export function maskDigits(value: unknown): string {
  return String(value ?? '').replace(/\d{3,}/g, (run) => '*'.repeat(run.length >= 6 ? 4 : 3) + run.slice(-2))
}

function cleanWordKey(value: string): string {
  return value.trim().toLowerCase().replace(/\s+/g, ' ')
}

export function prepareAddWords(input: unknown, existingWords: string[], bankName?: string) {
  const rawItems: Array<{ word: string; meaning?: string }> = []
  if (Array.isArray(input)) {
    for (const item of input) {
      if (typeof item === 'string') {
        for (const part of item.split(/[\n,，;；]+/)) rawItems.push({ word: part })
      } else if (item && typeof item === 'object') {
        const record = item as Record<string, unknown>
        rawItems.push({ word: String(record.word || ''), meaning: record.meaning ? String(record.meaning) : undefined })
      }
    }
  }
  const existing = new Set(existingWords.map(cleanWordKey))
  const seen = new Set<string>()
  const words: PreparedWord[] = []
  let skipped = 0
  for (const item of rawItems) {
    const word = item.word.trim().replace(/\s+/g, ' ').slice(0, 120)
    if (!word) continue
    const key = cleanWordKey(word)
    if (existing.has(key) || seen.has(key)) { skipped++; continue }
    seen.add(key)
    words.push(item.meaning ? { word, meaning: item.meaning.trim().slice(0, 500) } : { word })
    if (words.length >= 50) break
  }
  return { words, skipped }
}

/** 解析加词目标词库：按名称命中已存在词库，否则落到当前词库（展示名与真实写入目标一致） */
export function resolveAddWordsBankTarget(
  banks: Array<{ id: string; name: string }>,
  currentBankId: string,
  bankName?: string,
): AddWordsBankTarget {
  const wanted = bankName?.trim()
  const matched = wanted ? banks.find(bank => bank.name === wanted) : undefined
  if (matched) return { bankId: matched.id, bankName: matched.name }
  const current = banks.find(bank => bank.id === currentBankId) || banks[0]
  if (current) return { bankId: current.id, bankName: current.name }
  return { bankId: currentBankId, bankName: '' }
}

export function buildAddWordsAction(words: PreparedWord[], skipped: number, target?: string | AddWordsBankTarget): PendingAction | null {
  if (!words.length) return null
  const resolved = typeof target === 'object' && target ? target : undefined
  const bankName = (resolved ? resolved.bankName : (typeof target === 'string' ? target : '')).trim()
  return {
    kind: 'add_words',
    title: `添加 ${words.length} 个新词条`,
    detail: `将加入${bankName ? `「${bankName}」` : '当前词库'}${skipped ? `；已跳过 ${skipped} 个重复项` : ''}。确认后才会写入词库。`,
    words,
    ...(bankName ? { bankName } : {}),
    ...(resolved?.bankId ? { bankId: resolved.bankId } : {}),
  }
}

export function prepareMountArticleAction(options: {
  article: MountableArticle
  palace?: { _id: string; name: string; freeCount: number }
  newPalaceName?: string
  mode: 'sentence' | 'paragraph'
}): PendingAction {
  const chunks = chunkArticleContent(options.article.content || '', options.mode)
  if (!chunks.length) throw new Error('这篇文章没有可挂载的正文')
  const newName = options.newPalaceName?.trim()
  const targetName = newName || options.palace?.name || ''
  const freeCount = newName ? DEFAULT_NEW_PALACE_LOCI.length : (options.palace?.freeCount || 0)
  if (!options.palace && !newName) throw new Error('请选择目标宫殿或输入新宫殿名称')
  if (freeCount <= 0) throw new Error(`「${targetName}」没有空桩可挂载，请先解除一个挂载`)
  const planned = Math.min(chunks.length, freeCount)
  const skipped = chunks.length - planned
  const where = newName ? `新建宫殿「${targetName}」（预生成 12 个基础位置桩）` : `宫殿「${targetName}」`
  return {
    kind: 'mount_article',
    title: `挂载《${options.article.title}》`,
    detail: `按${options.mode === 'sentence' ? '句' : '段'}切为 ${chunks.length} 块，将挂载 ${planned} 块到${where}的空桩${skipped ? `，剩余 ${skipped} 块因桩位不足跳过` : ''}。确认后才会写入。`,
    articleId: options.article._id,
    articleTitle: options.article.title,
    ...(options.palace && !newName ? { palaceId: options.palace._id, palaceName: options.palace.name } : { newPalaceName: newName }),
    ...(newName ? { newLocusNames: [...DEFAULT_NEW_PALACE_LOCI] } : {}),
    mode: options.mode,
    chunkCount: chunks.length,
    plannedCount: planned,
  }
}

export function preparePackPalaceAction(pack: { id: string; name: string; itemCount: number }): PendingAction {
  return {
    kind: 'create_pack_palace',
    title: `用《${pack.name}》建宫殿`,
    detail: `将以该知识包准备桩位并创建或复用宫殿（${pack.itemCount} 个条目）。确认后进入建宫流程。`,
    packId: pack.id,
    packName: pack.name,
    itemCount: pack.itemCount,
  }
}

export async function executeConfirmedAction(action: PendingAction, deps: ActionExecutionDeps): Promise<{ ok: boolean; message: string }> {
  if (action.kind === 'add_words') {
    // 确认卡已在准备阶段核实 bankId，优先直接使用；仅旧卡无 bankId 时回退名称解析
    const bankId = action.bankId || deps.resolveBankId(action.bankName)
    const result = await deps.importWords(action.words, bankId)
    if (result.success === false) {
      return { ok: false, message: result.message || '词库写入失败，请重试' }
    }
    const importedCount = result.importedCount ?? 0
    if (importedCount <= 0) {
      return { ok: true, message: `实际新增 0 个词条${result.message ? `（${result.message}）` : ''}` }
    }
    return { ok: true, message: `已加入 ${importedCount} 个词条${result.message ? `，${result.message}` : ''}` }
  }
  if (action.kind === 'mount_article') {
    const article = deps.getArticle(action.articleId)
    if (!article) return { ok: false, message: '原文章已不存在，无法挂载' }
    let palaceId = action.palaceId || ''
    if (action.newPalaceName) {
      const loci = (action.newLocusNames || DEFAULT_NEW_PALACE_LOCI).map((name, index) => ({ order: index + 1, name }))
      palaceId = deps.createPalace(action.newPalaceName, loci)._id
    }
    if (!palaceId) return { ok: false, message: '目标宫殿已不存在，请重新选择' }
    const result = deps.mountArticle(palaceId, article, action.mode)
    if (result.mounted <= 0) return { ok: false, message: '没有可挂载的空桩或正文为空' }
    const skipped = Math.max(0, result.totalChunks - result.mounted)
    return { ok: true, message: `已挂载 ${result.mounted} 块${skipped ? `，跳过 ${skipped} 块` : ''}` }
  }
  deps.openPackConfirmed(action.packId)
  return { ok: true, message: '已确认，正在创建宫殿' }
}

export function searchLocalContent(query: string, sources: LocalSources, limit = 8, type?: string): LocalSearchHit[] {
  const keyword = query.trim().toLowerCase()
  if (!keyword) return []
  const max = Math.min(20, Math.max(1, Math.floor(limit)))
  const includes = (...values: unknown[]) => values.some((value) => String(value ?? '').toLowerCase().includes(keyword))
  const hits: LocalSearchHit[] = []
  for (const word of sources.words) {
    if (includes(word.word, word.meaning)) hits.push({
      id: word.id, type: 'word', typeLabel: '单词', title: word.word,
      summary: maskDigits(word.meaning || '').slice(0, 80),
      pagePath: `/pages/words/words?keyword=${encodeURIComponent(word.word)}`,
    })
  }
  for (const article of sources.articles) {
    if (includes(article.title, article.content)) hits.push({
      id: article._id, type: 'article', typeLabel: '文本', title: article.title,
      summary: article.content.replace(/\s+/g, ' ').slice(0, 80),
      pagePath: `/subPackages/pages-memory/text-memory/edit?id=${encodeURIComponent(article._id)}`,
    })
  }
  for (const entry of sources.numbers) {
    if (includes(entry.title, entry.numbers, entry.description)) hits.push({
      id: entry._id, type: 'number', typeLabel: '数字', title: maskDigits(entry.title).slice(0, 80),
      summary: maskDigits(entry.numbers).slice(0, 80),
      pagePath: `/subPackages/pages-memory/number-memory/entry-edit?id=${encodeURIComponent(entry._id)}`,
    })
  }
  for (const palace of sources.palaces) {
    if (includes(palace.name)) hits.push({
      id: palace._id, type: 'palace', typeLabel: '宫殿', title: palace.name,
      summary: `${palace.loci.length} 个桩位`,
      pagePath: `/subPackages/pages-memory/memory-palace/review?palaceId=${encodeURIComponent(palace._id)}`,
    })
  }
  return (type ? hits.filter((hit) => hit.type === type) : hits).slice(0, max)
}

export function buildLocalMnemonic(text: string): { ok: boolean; story: string; message: string } {
  const result = buildLocalMnemonicResult(text)
  const story = result.structuredContent?.story || ''
  return { ok: !result.isError, story, message: result.isError ? result.content[0]?.text || '无法生成助记' : story }
}

export interface ToolDefinition {
  type: 'function'
  function: { name: string; description: string; parameters: Record<string, unknown> }
}

export function buildAssistantTools(allowDataAccess: boolean): ToolDefinition[] {
  const tools: ToolDefinition[] = [
    {
      type: 'function',
      function: {
        name: 'build_local_mnemonic',
        description: '用免费本地字母/数字规则生成联想助记，不调用外部模型',
        parameters: { type: 'object', properties: { text: { type: 'string' } }, required: ['text'] },
      },
    },
    {
      type: 'function',
      function: {
        name: 'open_feature',
        description: '在慢记功能注册表中查找功能并生成安全跳转卡',
        parameters: { type: 'object', properties: { featureName: { type: 'string' } }, required: ['featureName'] },
      },
    },
  ]
  if (allowDataAccess) {
    tools.push(
      {
        type: 'function',
        function: {
          name: 'search_memory',
          description: '在本地单词、文章、数字条目和宫殿中按关键词搜索（数字会脱敏）',
          parameters: {
            type: 'object',
            properties: { query: { type: 'string' }, type: { type: 'string', enum: ['word', 'article', 'number', 'palace'] }, limit: { type: 'number' } },
            required: ['query'],
          },
        },
      },
      {
        type: 'function',
        function: {
          name: 'get_today_summary',
          description: '读取今日各类型待复习任务概览（只读本地统计）',
          parameters: { type: 'object', properties: {} },
        },
      },
      {
        type: 'function',
        function: {
          name: 'prepare_add_words',
          description: '准备要加入词库的候选单词，只返回确认卡，不直接写入',
          parameters: {
            type: 'object',
            properties: { words: { type: 'array', items: { type: 'string' } }, bankName: { type: 'string' } },
            required: ['words'],
          },
        },
      },
    )
  }
  return tools
}

export interface AssistantToolDeps {
  dataAccess: boolean
  getSources: () => LocalSources
  getTodaySummary: () => unknown
  resolveBankTarget?: (bankName?: string) => AddWordsBankTarget
}

export interface ToolExecutionOutput {
  result: unknown
  action?: PendingAction
  card?: LinkCard
}

export function executeAssistantTool(name: string, args: Record<string, unknown>, deps: AssistantToolDeps): ToolExecutionOutput {
  const dataTool = name === 'search_memory' || name === 'get_today_summary' || name === 'prepare_add_words'
  if (dataTool && !deps.dataAccess) return { result: { error: '尚未开启本地学习数据授权', code: 'DATA_ACCESS_REQUIRED' } }

  if (name === 'search_memory') {
    const type = typeof args.type === 'string' && args.type ? args.type : undefined
    const hits = searchLocalContent(String(args.query || ''), deps.getSources(), Number(args.limit) || 8, type)
    return { result: { hits } }
  }
  if (name === 'get_today_summary') return { result: deps.getTodaySummary() }
  if (name === 'build_local_mnemonic') {
    const local = buildLocalMnemonic(String(args.text || ''))
    return { result: local.ok ? { story: local.story, source: 'local-rules' } : { error: local.message } }
  }
  if (name === 'prepare_add_words') {
    const bankName = args.bankName ? String(args.bankName) : undefined
    const { words, skipped } = prepareAddWords(args.words, deps.getSources().words.map((w) => w.word), bankName)
    const target = deps.resolveBankTarget ? deps.resolveBankTarget(bankName) : undefined
    const action = buildAddWordsAction(words, skipped, target || bankName)
    if (!action) return { result: { error: '没有可添加的新词条（可能都已存在）' } }
    const resolvedBankName = action.kind === 'add_words' ? action.bankName : undefined
    return {
      result: { confirmationRequired: true, newCount: words.length, skippedCount: skipped, ...(resolvedBankName ? { bankName: resolvedBankName } : {}) },
      action,
    }
  }
  if (name === 'open_feature') {
    const feature = findFeatureByName(String(args.featureName || ''))
    if (!feature) return { result: { error: '没有找到这个功能名称' } }
    return {
      result: { pageTitle: feature.text },
      card: { kind: 'link', title: feature.text, description: feature.desc, path: feature.path, ...(feature.isTab ? { isTab: true } : {}) },
    }
  }
  return { result: { error: `不支持的工具：${name}` } }
}

export function formatAiRequestError(error: any): string {
  if (error?.code === 'ABORTED') return '已停止本次请求。'
  if (error?.code === 'DOMAIN_ERROR' || /domain list|url not in domain/i.test(String(error?.message || ''))) {
    return '模型域名未加入小程序 request 白名单，请到微信公众平台添加对应 https 域名，或在开发者工具中临时勾选「不校验合法域名」。'
  }
  return String(error?.message || '模型请求失败，请稍后重试')
}

export interface CustomChatTurnInput {
  messages: ChatMessage[]
  modelConfig: ModelConnectionConfig
  tools: ToolDefinition[]
  executeTool: (name: string, args: Record<string, unknown>) => unknown | Promise<unknown>
  signal?: AbortSignal
  request?: typeof defaultRequestModel
  totalTimeoutMs?: number
}

export interface CustomChatTurnResult {
  text: string
  actions: PendingAction[]
  cards: LinkCard[]
  messages: ChatMessage[]
}

export async function runCustomChatTurn(input: CustomChatTurnInput): Promise<CustomChatTurnResult> {
  const request = input.request || defaultRequestModel
  const controller = new AbortController()
  let timedOut = false
  const timer = setTimeout(() => { timedOut = true; controller.abort() }, input.totalTimeoutMs ?? 60000)
  const outerAbort = () => controller.abort()
  input.signal?.addEventListener('abort', outerAbort)

  const conversation: ChatMessage[] = input.messages.slice(-16)
  const actions: PendingAction[] = []
  const cards: LinkCard[] = []
  let usedToolRounds = 0

  const callModel = async (messages: ChatMessage[]) => {
    let allowTools = input.tools.length > 0
    while (true) {
      try {
        return await request(input.modelConfig, {
          messages,
          tools: allowTools ? input.tools : undefined,
          maxTokens: 800,
          timeoutMs: 30000,
          signal: controller.signal,
        }).promise
      } catch (error: any) {
        const detail = `${error?.message || ''} ${error?.detail || ''}`
        if (allowTools && error?.status === 400 && /tool/i.test(detail)) {
          allowTools = false
          continue
        }
        if (controller.signal.aborted) throw Object.assign(new Error(timedOut ? '模型回复超时，请稍后重试' : '请求已取消'), { code: timedOut ? 'TIMEOUT' : 'ABORTED' })
        throw error
      }
    }
  }

  try {
    while (usedToolRounds < 4) {
      const response = await callModel(conversation)
      // 单轮最多执行 6 个工具：先截断再写入 assistant 消息，保证每个 tool_call_id 都有对应 tool 响应
      const toolCalls = (response.toolCalls || []).slice(0, 6).map((call, index) => ({
        ...call,
        id: call.id || `tool_${Date.now()}_${index}`,
        type: 'function' as const,
      }))
      conversation.push({ role: 'assistant', content: response.content || '', ...(toolCalls.length ? { tool_calls: toolCalls } : {}) })
      if (!toolCalls.length) {
        return { text: response.content || '（模型未返回文字内容）', actions, cards, messages: conversation }
      }

      usedToolRounds++
      for (const call of toolCalls) {
        let result: unknown
        try {
          const args = JSON.parse(call.function.arguments || '{}')
          const output = await input.executeTool(call.function.name, args)
          if (output && typeof output === 'object' && 'result' in (output as Record<string, unknown>)) {
            const wrapped = output as ToolExecutionOutput
            result = wrapped.result
            if (wrapped.action && actions.length < 6) actions.push(wrapped.action)
            if (wrapped.card && cards.length < 6) cards.push(wrapped.card)
          } else {
            result = output
          }
        } catch (error: any) {
          result = { error: String(error?.message || error || '工具执行失败') }
        }
        const serialized = JSON.stringify(result ?? {})
        conversation.push({
          role: 'tool',
          tool_call_id: call.id,
          name: call.function.name,
          content: serialized.length > 8000 ? serialized.slice(0, 8000) : serialized,
        })
      }
    }

    const finalResponse = await request(input.modelConfig, {
      messages: conversation,
      maxTokens: 800,
      timeoutMs: 30000,
      signal: controller.signal,
    }).promise
    const text = finalResponse.content || '已整理工具结果，请查看上方卡片。'
    conversation.push({ role: 'assistant', content: text })
    return { text, actions, cards, messages: conversation }
  } finally {
    clearTimeout(timer)
    input.signal?.removeEventListener('abort', outerAbort)
  }
}
