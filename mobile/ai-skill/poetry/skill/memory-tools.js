/**
 * 微信原生 AI Skill 的只读记忆工具。
 *
 * - 五个原子接口与桌面端共享同一 Schema；
 * - 只读本地数据，不写入 storage；
 * - 建宫殿/文章挂载只返回确认页链接；
 * - 生成式助记仅在用户开启总开关且显式配置自配模型时调用，结果仅进程内缓存。
 */
'use strict'

const store = require('./memory-store')
const aiProvider = require('./ai-provider')
const knowledgeIndex = require('./data/knowledge-index')
const presets = require('./data/memory-presets')

const CACHE_TTL_MS = 24 * 60 * 60 * 1000
const CACHE_MAX_ENTRIES = 50
const RATE_LIMIT = 5
const RATE_WINDOW_MS = 60 * 1000

const LOCAL_CAPABILITIES = [
  'search_memory_content',
  'create_palace_from_knowledge',
  'mount_article_to_palace',
  'build_memory_mnemonic:local',
  'get_today_study_summary',
]
const GENERATIVE_CAPABILITIES = ['build_memory_mnemonic:custom']

const sessionCache = new Map()
const inflight = new Map()
let generationTimestamps = []

function resetRuntimeForTests() {
  sessionCache.clear()
  inflight.clear()
  generationTimestamps = []
}

function okResult(data, text) {
  const contentText = text !== undefined ? text : (typeof data === 'string' ? data : JSON.stringify(data))
  return { content: [{ type: 'text', text: contentText }], structuredContent: data }
}

function errorResult(code, message) {
  return { content: [{ type: 'text', text: message }], isError: true, code }
}

function parseLimit(value) {
  const numeric = Number(value === undefined || value === null ? 5 : value)
  if (!Number.isFinite(numeric)) return 5
  return Math.min(10, Math.max(1, Math.trunc(numeric)))
}

function truncate(value, max) {
  const text = String(value === undefined || value === null ? '' : value).replace(/\s+/g, ' ').trim()
  return text.length > max ? text.slice(0, max) + '…' : text
}

function maskSensitiveDigits(value) {
  return String(value === undefined || value === null ? '' : value).replace(/\d{3,}/g, run => {
    const stars = run.length >= 6 ? 4 : 3
    return '*'.repeat(stars) + run.slice(-2)
  })
}

function getTranslationConfigSafe() {
  try {
    return store.readTranslationConfig()
  } catch {
    return { platform: '', keys: {} }
  }
}

function getAccessStatus() {
  const enabled = store.readAiEnabled()
  const translationConfig = getTranslationConfigSafe()
  const config = aiProvider.resolveCustomAiConfig(translationConfig)
  return {
    enabled,
    customAiReady: Boolean(config),
    ...(config ? { provider: config.provider } : {}),
    localCapabilities: LOCAL_CAPABILITIES.slice(),
    generativeCapabilities: GENERATIVE_CAPABILITIES.slice(),
  }
}

function requireEnabled() {
  if (!getAccessStatus().enabled) {
    return errorResult('AI_DISABLED', 'AI 助手未开启，请先在慢记「AI 记忆助手」页面打开总开关')
  }
  return null
}

function mapError(error, fallbackCode) {
  if (error && error.code === 'STORAGE_WRITE_FAILED') {
    return errorResult('STORAGE_WRITE_FAILED', '读取本地学习数据失败，请稍后重试')
  }
  return errorResult(fallbackCode, fallbackCode === 'STORAGE_WRITE_FAILED' ? '本地学习数据操作失败，请稍后重试' : 'AI 请求失败，请稍后重试')
}

function collectSources() {
  const sources = []
  const text = store.readTextMemory()
  for (const article of text.articles) {
    if (!article || !article._id) continue
    sources.push({
      type: 'article',
      id: String(article._id),
      title: String(article.title || ''),
      summary: String(article.content || ''),
      matchText: `${article.title || ''}\n${article.content || ''}`,
      pagePath: '/subPackages/pages-memory/text-memory/text-memory',
    })
  }

  const bankId = store.readCurrentBankId()
  const words = store.readBankWords(bankId)
  for (const word of words) {
    if (!word) continue
    const id = String(word.id || word._id || '')
    if (!id) continue
    sources.push({
      type: 'word',
      id,
      title: String(word.word || ''),
      summary: String(word.meaning || ''),
      matchText: `${word.word || ''}\n${word.meaning || ''}`,
      pagePath: '/pages/words/words',
    })
  }

  const numbers = store.readNumberMemory()
  for (const entry of numbers.entries) {
    if (!entry || !entry._id) continue
    const tags = Array.isArray(entry.tags) ? entry.tags.join(' ') : ''
    const maskedNumbers = maskSensitiveDigits(entry.numbers || '')
    sources.push({
      type: 'number',
      id: String(entry._id),
      title: String(entry.title || ''),
      summary: [String(entry.title || ''), tags, maskedNumbers].filter(Boolean).join(' · '),
      matchText: `${entry.title || ''}\n${entry.numbers || ''}\n${entry.description || ''}\n${tags}`,
      pagePath: '/subPackages/pages-memory/number-memory/number-memory',
    })
  }

  for (const palace of store.readPalaces()) {
    if (!palace || !palace._id) continue
    const loci = Array.isArray(palace.loci) ? palace.loci : []
    sources.push({
      type: 'palace',
      id: String(palace._id),
      title: String(palace.name || ''),
      summary: `${loci.length} 个桩位`,
      matchText: `${palace.name || ''}`,
      pagePath: `/subPackages/pages-memory/memory-palace/review?palaceId=${encodeURIComponent(palace._id)}`,
    })
  }

  for (const pack of knowledgeIndex) {
    const itemsText = pack.items.map(item => `${item.question}\n${item.answer}`).join('\n')
    sources.push({
      type: 'knowledge',
      id: String(pack.id),
      title: String(pack.name || ''),
      summary: String(pack.description || `${pack.items.length} 条知识`),
      matchText: `${pack.name || ''}\n${pack.description || ''}\n${itemsText}`,
      pagePath: `/subPackages/pages-knowledge/knowledge-detail?packId=${encodeURIComponent(pack.id)}`,
    })
  }
  return sources
}

function splitNumberPairs(digits) {
  const clean = String(digits || '').replace(/\D/g, '')
  if (!clean) return []
  const pairs = []
  let index = clean.length % 2 === 1 ? 1 : 0
  if (index === 1) pairs.push(clean[0])
  for (; index < clean.length; index += 2) pairs.push(clean.slice(index, index + 2))
  return pairs
}

const COMBOS_BY_LENGTH = (presets.combos || []).slice().sort((a, b) => b.length - a.length)

function splitLetters(text) {
  const clean = String(text || '').toLowerCase().replace(/[^a-z]/g, '')
  const segments = []
  let index = 0
  while (index < clean.length) {
    const combo = COMBOS_BY_LENGTH.find(item => clean.startsWith(item, index))
    if (combo) {
      segments.push(combo)
      index += combo.length
    } else {
      segments.push(clean[index])
      index += 1
    }
  }
  return segments
}

function nounOf(description) {
  return String(description || '').split('（')[0].split('(')[0].trim()
}

function buildLocalMnemonic(text) {
  const compact = text.trim()
  if (/^[\d\s-]+$/.test(compact) && /\d/.test(compact)) {
    let associations = []
    try {
      associations = store.readNumberMemory().associations
    } catch {
      associations = []
    }
    const userMap = new Map()
    for (const item of associations) {
      if (item && item.number && item.description) userMap.set(String(item.number), String(item.description))
    }
    const links = splitNumberPairs(compact).map(num => {
      const description = userMap.get(num)
        || userMap.get(num.replace(/^0/, ''))
        || presets.numbers[num]
        || presets.numbers[num.replace(/^0/, '')]
        || ''
      return { text: num, label: description || num }
    })
    const story = links.map(link => (link.label === link.text ? link.text : nounOf(link.label))).join(' → ')
    return okResult({ source: 'local-rules', story, links }, story)
  }

  if (/^[a-zA-Z\s'-]+$/.test(compact) && /[a-zA-Z]/.test(compact)) {
    let userLetters = {}
    try {
      userLetters = store.readLetterMappings()
    } catch {
      userLetters = {}
    }
    const links = splitLetters(compact).map(letters => {
      const custom = userLetters && userLetters[letters]
      const fallback = presets.letters[letters]
      const label = (custom && custom.name) || (fallback && fallback.name) || letters
      return { text: letters, label }
    })
    const story = links.map(link => link.label).join(' → ')
    return okResult({ source: 'local-rules', story, links }, story)
  }

  return errorResult('INVALID_PARAMS', '本地规则仅支持字母或数字内容；生成其他助记请配置自配 AI')
}

function hashString(input) {
  let hash = 0x811c9dc5
  for (let i = 0; i < input.length; i++) {
    hash ^= input.charCodeAt(i)
    hash = Math.imul(hash, 0x01000193)
  }
  return (hash >>> 0).toString(36)
}

function buildPrompt(text) {
  return [
    '请为下面的记忆内容生成一句简短、具体、有画面感的中文联想助记。',
    '要求：只输出助记文本，不超过 80 个汉字；不要包含解释、标题或 Markdown；不要编造事实来源。',
    '',
    text,
  ].join('\n')
}

function writeSessionCache(cacheKey, entry) {
  sessionCache.set(cacheKey, entry)
  if (sessionCache.size > CACHE_MAX_ENTRIES) {
    const sorted = Array.from(sessionCache.entries()).sort((a, b) => b[1].lastUsedAt - a[1].lastUsedAt)
    sessionCache.clear()
    for (const [key, value] of sorted.slice(0, CACHE_MAX_ENTRIES)) sessionCache.set(key, value)
  }
}

async function generateMnemonic(params) {
  const status = getAccessStatus()
  const rawText = typeof params.text === 'string' ? params.text.trim() : ''
  if (!rawText || rawText.length > 2000) {
    return errorResult('INVALID_PARAMS', '需要生成助记的文本必须在 1–2000 字之间')
  }
  const mode = params.mode === 'custom' ? 'custom' : 'local'
  if (mode === 'local') return buildLocalMnemonic(rawText)

  if (!status.customAiReady) {
    return errorResult('CUSTOM_AI_REQUIRED', '请先在慢记「我的 → 翻译引擎」配置自己的 AI 模型')
  }
  const translationConfig = getTranslationConfigSafe()
  const requestedProvider = typeof params.provider === 'string' ? params.provider.trim() : ''
  const config = requestedProvider
    ? aiProvider.resolveProviderConfig(requestedProvider, translationConfig.keys[requestedProvider])
    : aiProvider.resolveCustomAiConfig(translationConfig)
  if (!config) {
    return errorResult('CUSTOM_AI_REQUIRED', '未找到可用的自配 AI 配置，请检查模型和 API Key')
  }

  const normalized = rawText.replace(/\s+/g, ' ')
  const cacheKey = hashString(`${normalized}\u0000${config.provider}\u0000${config.model}\u0000${config.endpoint}`)
  const now = Date.now()
  const hit = sessionCache.get(cacheKey)
  if (hit && now - hit.createdAt <= CACHE_TTL_MS) {
    hit.lastUsedAt = now
    const payload = { source: 'custom-ai', story: hit.story, provider: hit.provider, cached: true }
    return okResult(payload, payload.story)
  }

  const existing = inflight.get(cacheKey)
  if (existing) return existing
  if (inflight.size > 0) {
    return errorResult('AI_LOCAL_GUARD', '已有 AI 助记任务正在进行，请稍候再试')
  }
  generationTimestamps = generationTimestamps.filter(timestamp => now - timestamp < RATE_WINDOW_MS)
  if (generationTimestamps.length >= RATE_LIMIT) {
    return errorResult('AI_LOCAL_GUARD', 'AI 助记调用过于频繁，请稍后再试')
  }
  generationTimestamps.push(now)

  const task = (async () => {
    try {
      const content = String(await aiProvider.requestModel(config, buildPrompt(normalized))).trim()
      if (!content || content.length > 1000) {
        return errorResult('INVALID_AI_RESPONSE', 'AI 返回的助记为空或过长，请稍后重试')
      }
      writeSessionCache(cacheKey, {
        story: content,
        provider: config.provider,
        model: config.model,
        createdAt: now,
        lastUsedAt: now,
      })
      const payload = { source: 'custom-ai', story: content, provider: config.provider, cached: false }
      return okResult(payload, content)
    } catch (error) {
      if (error && error.status === 429) {
        return errorResult('AI_REQUEST_FAILED', '自配 AI 请求被限流（429），请稍后重试或检查自己的模型额度')
      }
      return errorResult('AI_REQUEST_FAILED', '自配 AI 请求失败，请检查模型配置或网络后重试')
    } finally {
      inflight.delete(cacheKey)
    }
  })()
  inflight.set(cacheKey, task)
  return task
}

const handlers = {
  async search_memory_content(params) {
    const blocked = requireEnabled()
    if (blocked) return blocked
    const query = typeof params.query === 'string' ? params.query.trim() : ''
    if (!query || query.length > 100) return errorResult('INVALID_PARAMS', 'query 必填且长度不能超过 100 字')
    const type = String(params.type || 'all')
    if (!['all', 'word', 'article', 'knowledge', 'number', 'palace'].includes(type)) {
      return errorResult('INVALID_PARAMS', '不支持的 content type')
    }
    try {
      const sources = collectSources()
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
        .filter(Boolean)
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
      return okResult({ items, total: items.length }, `找到 ${items.length} 条相关内容`)
    } catch (error) {
      return mapError(error, 'STORAGE_WRITE_FAILED')
    }
  },

  async create_palace_from_knowledge(params) {
    const blocked = requireEnabled()
    if (blocked) return blocked
    const packId = typeof params.packId === 'string' ? params.packId.trim() : ''
    if (!packId) return errorResult('INVALID_PARAMS', 'packId 必填')
    try {
      const pack = knowledgeIndex.find(item => item.id === packId)
      if (!pack) return errorResult('NOT_FOUND', '知识包不存在')
      if (!Array.isArray(pack.items) || pack.items.length === 0) {
        return errorResult('EMPTY_CONTENT', '知识包没有可用条目')
      }
      const reuseExisting = params.reuseExisting !== false
      const existing = reuseExisting
        ? store.readPalaces().find(palace => palace && palace.sourcePackId === packId)
        : null
      const lociCount = pack.items.length
      const pagePath = `/subPackages/pages-knowledge/knowledge-detail?packId=${encodeURIComponent(packId)}&aiConfirm=1`
      const payload = {
        execution: 'confirmation_required',
        reused: Boolean(existing),
        name: pack.name,
        lociCount,
        pagePath,
      }
      if (existing && existing._id) payload.palaceId = String(existing._id)
      return okResult(payload, existing
        ? `已存在宫殿「${pack.name}」，请打开确认页查看，未直接写入数据`
        : `请打开确认页并确认创建宫殿「${pack.name}」，未直接写入数据`)
    } catch (error) {
      return mapError(error, 'STORAGE_WRITE_FAILED')
    }
  },

  async mount_article_to_palace(params) {
    const blocked = requireEnabled()
    if (blocked) return blocked
    const palaceId = typeof params.palaceId === 'string' ? params.palaceId.trim() : ''
    const palaceName = typeof params.palaceName === 'string' ? params.palaceName.trim() : ''
    const articleId = typeof params.articleId === 'string' ? params.articleId.trim() : ''
    if (!articleId || (!palaceId && !palaceName)) return errorResult('INVALID_PARAMS', 'articleId 必填，且 palaceId 与 palaceName 至少填写一个')
    const mode = params.mode === 'paragraph' ? 'paragraph' : 'sentence'
    try {
      const normalizeName = value => String(value || '').trim().replace(/\s+/g, '').replace(/^我的/, '')
      const palaces = store.readPalaces()
      let palace = palaceId ? palaces.find(item => item && item._id === palaceId) : null
      if (!palace && palaceName) {
        const targetName = normalizeName(palaceName)
        palace = palaces.find(item => item && normalizeName(item.name) === targetName)
          || palaces.find(item => {
            if (!item) return false
            const current = normalizeName(item.name)
            if (!current) return false
            return (targetName.length >= 2 && current.includes(targetName))
              || (current.length >= 2 && targetName.includes(current))
          })
          || null
      }
      if (!palace) {
        return errorResult('NOT_FOUND', palaceName ? `未找到宫殿「${palaceName}」，请先在插件中创建同名宫殿` : '记忆宫殿不存在')
      }
      const resolvedPalaceId = palace._id
      const article = store.readTextMemory().articles.find(item => item && item._id === articleId)
      if (!article) return errorResult('NOT_FOUND', '文本文章不存在')
      const chunks = chunkContent(article.content || '', mode)
      if (chunks.length === 0) return errorResult('EMPTY_CONTENT', '文章内容为空')
      const loci = Array.isArray(palace.loci) ? palace.loci : []
      const occupied = new Set(store.readPalacePegs(resolvedPalaceId).map(peg => peg && peg.locusOrder))
      const freeLoci = loci.filter(locus => locus && !occupied.has(locus.order)).length
      if (freeLoci === 0) return errorResult('NO_FREE_LOCUS', '宫殿没有空桩，请先解除一个挂载')
      const totalChunks = chunks.length
      const payload = {
        execution: 'confirmation_required',
        palaceId: resolvedPalaceId,
        articleId,
        mode,
        name: `挂载到「${palace.name || '宫殿'}」`,
        totalChunks,
        freeLoci,
        skipped: Math.max(0, totalChunks - freeLoci),
        pagePath: `/subPackages/pages-memory/memory-palace/review?palaceId=${encodeURIComponent(resolvedPalaceId)}&articleId=${encodeURIComponent(articleId)}&mode=${mode}`,
      }
      return okResult(payload, '请打开确认页，在页面中确认后才会挂载；未直接写入数据')
    } catch (error) {
      return mapError(error, 'STORAGE_WRITE_FAILED')
    }
  },

  async build_memory_mnemonic(params) {
    const blocked = requireEnabled()
    if (blocked) return blocked
    try {
      return await generateMnemonic(params || {})
    } catch {
      return errorResult('AI_REQUEST_FAILED', '生成助记失败，请稍后重试')
    }
  },

  async get_ai_access_status() {
    const blocked = requireEnabled()
    if (blocked) return blocked
    const status = getAccessStatus()
    return okResult(status, status.customAiReady ? 'AI 助手已开启，自配 AI 可用' : 'AI 助手已开启，尚未配置自己的 AI')
  },

  async get_today_study_summary() {
    const blocked = requireEnabled()
    if (blocked) return blocked
    try {
      const { counts, total } = store.readTodayTaskCounts()
      const labels = [['words', '单词'], ['text', '文本'], ['number', '数字'], ['letter', '字母'], ['palace', '宫殿']]
      const items = labels.filter(([key]) => counts[key] > 0).map(([key, label]) => ({
        type: key, label, count: counts[key], displayCount: counts[key] > 99 ? '99+' : String(counts[key]),
      }))
      const breakdownText = items.map(item => `${item.label} ${item.displayCount}`).join(' · ')
      const payload = {
        totalTasks: total,
        breakdownText,
        items,
        pageTitle: '打开学习助手',
        pagePath: '/subPackages/pages-tools/ai-assistant/ai-assistant',
      }
      return okResult(payload, `今日待复习 ${total} 个任务${breakdownText ? `（${breakdownText}）` : ''}`)
    } catch (error) {
      return mapError(error, 'STORAGE_WRITE_FAILED')
    }
  },
}

const SENTENCE_ENDINGS = /(?:\d+\.\d+|[^.。！？；!?\n])+[.。！？；!?]*/g

function chunkContent(content, mode) {
  if (!content || typeof content !== 'string' || !content.trim()) return []
  if (mode === 'paragraph') {
    return content.split(/\n+/).map(item => item.trim()).filter(Boolean)
  }
  const matches = content.match(SENTENCE_ENDINGS)
  if (!matches) return []
  return matches.map(item => item.trim()).filter(Boolean)
}

module.exports = {
  handlers,
  getAccessStatus,
  maskSensitiveDigits,
  resetRuntimeForTests,
  _internal: { splitLetters, splitNumberPairs, chunkContent },
}
