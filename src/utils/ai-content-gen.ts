import { requestAiChat } from './ai-chat-client'
import { getCustomAiConfig } from './ai-access'
import { readAiAssistantEnabled } from './ai-assistant-flag'
import { chunkArticleContent, emojiToSvgDataUrl } from './memory-palace-util'
import { useMemoryPalaceStore } from '@/stores/memoryPalace'
import type { TextArticle, TextCategory } from '@/types/text-memory'
import type { WordBookKey, WordBookKeyType, WordBookWord } from '@/types/word-book'

const AI_CONTENT_MAX_TOKENS = 4096

const TEXT_CATEGORIES: TextCategory[] = [
  'poetry', 'idiom', 'article', 'politics', 'literature', 'science', 'thought', 'society',
]
const KEY_TYPES: WordBookKeyType[] = ['letters', 'root', 'prefix', 'suffix', 'phonetic', 'text']

export function extractAiJson(raw: string): unknown {
  const text = String(raw || '').trim()
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/```\s*$/i, '')
    .trim()
  if (!text) throw new Error('AI 没有返回内容，请重试')
  const tryParse = (candidate: string): unknown | undefined => {
    try { return JSON.parse(candidate) } catch { return undefined }
  }
  const direct = tryParse(text)
  if (direct !== undefined) return direct
  const starts = [text.indexOf('{'), text.indexOf('[')].filter(i => i >= 0)
  if (!starts.length) throw new Error('AI 返回的内容不是有效 JSON，请重试')
  const start = Math.min(...starts)
  const open = text[start]
  const close = open === '{' ? '}' : ']'
  const end = text.lastIndexOf(close)
  if (end <= start) throw new Error('AI 返回的内容不是有效 JSON，请重试')
  const sliced = tryParse(text.slice(start, end + 1))
  if (sliced !== undefined) return sliced
  throw new Error('AI 返回的内容不是有效 JSON，请重试')
}

function requireAiConfig() {
  if (!readAiAssistantEnabled()) throw new Error('AI 助手未开启，请先在设置中开启')
  const config = getCustomAiConfig()
  if (!config) throw new Error('请先在「设置 → 模型与密钥」为 AI 助手选择模型并配置密钥')
  return config
}

async function chatJson(systemPrompt: string, userPrompt: string): Promise<unknown> {
  const config = requireAiConfig()
  const raw = await requestAiChat({
    config,
    systemPrompt,
    messages: [{ role: 'user', content: userPrompt }],
    temperature: 0.2,
    maxTokens: AI_CONTENT_MAX_TOKENS,
    timeoutMs: 60_000,
  })
  return extractAiJson(raw)
}

function asRecord(value: unknown): Record<string, any> {
  return value && typeof value === 'object' && !Array.isArray(value) ? value as Record<string, any> : {}
}

function asText(value: unknown, max = 0): string {
  const text = typeof value === 'string' ? value.trim() : ''
  return max > 0 ? text.slice(0, max) : text
}

function asStringList(value: unknown, limit = 12): string[] {
  if (!Array.isArray(value)) return []
  return value.map(item => asText(item)).filter(Boolean).slice(0, limit)
}

function asWordList(value: unknown, limit = 40): WordBookWord[] {
  if (!Array.isArray(value)) return []
  const result: WordBookWord[] = []
  const seen = new Set<string>()
  for (const raw of value) {
    const item = asRecord(raw)
    const text = asText(item.text, 80)
    const explains = asText(item.explains, 200)
    if (!text || !explains) continue
    const key = text.toLowerCase()
    if (seen.has(key)) continue
    seen.add(key)
    const examples = Array.isArray(item.examples)
      ? item.examples
        .map((entry: any) => ({
          english: asText(entry?.english, 300),
          chinese: asText(entry?.chinese, 300),
        }))
        .filter(entry => entry.english)
        .slice(0, 4)
      : undefined
    result.push({
      sourceId: '',
      text,
      explains,
      ...(asText(item.phonetic, 80) ? { phonetic: asText(item.phonetic, 80) } : {}),
      ...(examples?.length ? { examples } : {}),
      ...(asText(item.memoryTip, 200) ? { memoryTip: asText(item.memoryTip, 200) } : {}),
      ...(asText(item.note, 200) ? { note: asText(item.note, 200) } : {}),
    })
    if (result.length >= limit) break
  }
  return result
}

function normalizeKey(raw: unknown, fallback?: WordBookKey): WordBookKey {
  const obj = asRecord(raw)
  const type = KEY_TYPES.includes(obj.type) ? obj.type as WordBookKeyType : (fallback?.type || 'text')
  const value = asText(obj.value, 60) || fallback?.value || ''
  const description = asText(obj.description, 200) || fallback?.description
  return { type, value, ...(description ? { description } : {}) }
}

export interface AiTextArticleDraft {
  title: string
  content: string
  author?: string
  dynasty?: string
  category?: TextCategory
  tags: string[]
  translation?: string
  year?: number
  reign?: string
  era?: string
  location?: string
  background?: string
  figures?: Array<{ name: string; title?: string; desc?: string }>
  relations?: Array<{ from: string; to: string; type: string; desc?: string }>
}

function normalizeTextDraft(raw: unknown, existing?: TextArticle): AiTextArticleDraft {
  const obj = asRecord(raw)
  const title = asText(obj.title, 120) || existing?.title || ''
  const content = asText(obj.content) || existing?.content || ''
  if (!title || !content) throw new Error('AI 没有返回有效的标题或正文，请重试')
  const category = TEXT_CATEGORIES.includes(obj.category) ? obj.category as TextCategory : existing?.category
  const yearNumber = typeof obj.year === 'number' && Number.isFinite(obj.year)
    ? Math.trunc(obj.year)
    : (typeof obj.year === 'string' && /^-?\d+$/.test(obj.year.trim()) ? Number(obj.year.trim()) : existing?.year)
  const figures = Array.isArray(obj.figures)
    ? obj.figures.map((item: any) => ({
      name: asText(item?.name, 60),
      ...(asText(item?.title, 80) ? { title: asText(item?.title, 80) } : {}),
      ...(asText(item?.desc, 300) ? { desc: asText(item?.desc, 300) } : {}),
    })).filter((item: any) => item.name).slice(0, 12)
    : existing?.figures
  const relations = Array.isArray(obj.relations)
    ? obj.relations.map((item: any) => ({
      from: asText(item?.from, 60),
      to: asText(item?.to, 60),
      type: asText(item?.type, 40),
      ...(asText(item?.desc, 200) ? { desc: asText(item?.desc, 200) } : {}),
    })).filter((item: any) => item.from && item.to && item.type).slice(0, 20)
    : existing?.relations
  const tags = Array.isArray(obj.tags) ? asStringList(obj.tags) : (existing?.tags || [])
  const draft: AiTextArticleDraft = {
    title,
    content,
    tags,
    ...(asText(obj.translation, 4000) || existing?.translation ? { translation: asText(obj.translation, 4000) || existing?.translation } : {}),
    ...(asText(obj.author, 80) || existing?.author ? { author: asText(obj.author, 80) || existing?.author } : {}),
    ...(asText(obj.dynasty, 40) || existing?.dynasty ? { dynasty: asText(obj.dynasty, 40) || existing?.dynasty } : {}),
    ...(category ? { category } : {}),
    ...(yearNumber !== undefined ? { year: yearNumber } : {}),
    ...(asText(obj.reign, 60) || existing?.reign ? { reign: asText(obj.reign, 60) || existing?.reign } : {}),
    ...(asText(obj.era, 60) || existing?.era ? { era: asText(obj.era, 60) || existing?.era } : {}),
    ...(asText(obj.location, 100) || existing?.location ? { location: asText(obj.location, 100) || existing?.location } : {}),
    ...(asText(obj.background, 1000) || existing?.background ? { background: asText(obj.background, 1000) || existing?.background } : {}),
    ...(figures?.length ? { figures } : {}),
    ...(relations?.length ? { relations } : {}),
  }
  return draft
}

const TEXT_EDITOR_SYSTEM_PROMPT = [
  '你是慢记（SlowRecap）的文本记忆内容编辑助手，只输出严格 JSON，不要 Markdown 或解释。',
  '返回结构：{"title":"标题","content":"正文（保留换行）","author":"作者可选","dynasty":"朝代可选","category":"poetry|idiom|article|politics|literature|science|thought|society 之一","tags":["标签"],"translation":"译文可选","year":年份数字可选,"era":"时代标签可选","reign":"年号可选","location":"地点可选","background":"事件背景可选","figures":[{"name":"人物","title":"身份","desc":"简介"}],"relations":[{"from":"甲","to":"乙","type":"关系","desc":"说明"}]}',
  '如果用户要求生成诗词，正文使用规范分行；如果用户要求生成历史事件/时间线条目，尽量补齐 year、era、location、background、figures、relations 等字段。不要编造明显的虚假史实。',
].join('\n')

export async function generateTextArticleDraft(input: {
  prompt: string
  existing?: TextArticle
}): Promise<AiTextArticleDraft> {
  const prompt = String(input.prompt || '').trim()
  if (!input.existing && !prompt) throw new Error('请先说明想生成什么内容')
  if (input.existing && !prompt) throw new Error('请填写修改要求')
  const userPrompt = input.existing
    ? [
      '请根据修改要求更新下面的文本记忆条目，返回完整的新 JSON（未要求修改的字段尽量保持不变）：',
      `当前条目：${JSON.stringify({
        title: input.existing.title,
        content: input.existing.content,
        author: input.existing.author,
        dynasty: input.existing.dynasty,
        category: input.existing.category,
        tags: input.existing.tags,
        translation: input.existing.translation,
        year: input.existing.year,
        reign: input.existing.reign,
        era: input.existing.era,
        location: input.existing.location,
        background: input.existing.background,
        figures: input.existing.figures,
        relations: input.existing.relations,
      })}`,
      `修改要求：${prompt}`,
    ].join('\n')
    : `生成要求：${prompt}`
  const raw = await chatJson(TEXT_EDITOR_SYSTEM_PROMPT, userPrompt)
  return normalizeTextDraft(raw, input.existing)
}

export interface AiPalacePegDraft {
  name: string
  description: string
  emoji: string
}

export async function generatePalacePlanForChunks(articleTitle: string, chunks: string[]): Promise<{
  palaceName: string
  pegs: AiPalacePegDraft[]
}> {
  if (!chunks.length) throw new Error('文本内容为空，无法生成记忆宫殿')
  const numbered = chunks.map((chunk, index) => `${index + 1}. ${chunk}`).join('\n')
  const raw = await chatJson(
    [
      '你是记忆宫殿设计师，根据文本分句挑选直观、有画面感、彼此容易区分的地点桩，并给每个地点桩配一个贴切的 emoji 作为图片线索。',
      '只输出严格 JSON，不要 Markdown 或解释。结构：{"palaceName":"宫殿名","pegs":[{"name":"地点桩名","description":"画面/联想理由","emoji":"单个emoji"}]}。',
      'pegs 数量必须与分句数量完全一致，按顺序一一对应；不要遗漏或合并分句。',
    ].join('\n'),
    `标题：${articleTitle}\n共 ${chunks.length} 句：\n${numbered}\n请生成记忆宫殿方案。`,
  )
  const obj = asRecord(raw)
  const rawPegs = Array.isArray(obj.pegs) ? obj.pegs : []
  const pegs: AiPalacePegDraft[] = chunks.map((chunk, index) => {
    const peg = asRecord(rawPegs[index])
    const name = asText(peg.name, 60) || `第 ${index + 1} 句`
    const description = asText(peg.description, 200) || asText(chunk, 80)
    const emoji = asText(peg.emoji, 8) || '📍'
    return { name, description, emoji }
  })
  const palaceName = asText(obj.palaceName, 40) || `《${articleTitle}》记忆宫殿`
  return { palaceName, pegs }
}

export interface AiPalaceCreationResult {
  palaceId: string
  palaceName: string
  mounted: number
  totalChunks: number
  pegs: AiPalacePegDraft[]
  pagePath: string
}

export async function createPalaceForTextArticle(article: TextArticle, mode: 'sentence' | 'paragraph' = 'sentence'): Promise<AiPalaceCreationResult> {
  if (!article || !article._id) throw new Error('文本文章不存在')
  const chunks = chunkArticleContent(article.content, mode)
  if (!chunks.length) throw new Error('文本内容为空，无法生成记忆宫殿')
  const plan = await generatePalacePlanForChunks(article.title, chunks)
  const palaceStore = useMemoryPalaceStore()
  await palaceStore.loadPalaces()
  let baseName = (plan.palaceName || `《${article.title}》记忆宫殿`).trim().slice(0, 40)
  if (!baseName) baseName = 'AI 记忆宫殿'
  let palaceName = baseName
  let suffix = 2
  while (palaceStore.palaces.some(item => item.name === palaceName)) {
    palaceName = `${baseName} ${suffix++}`
  }
  const loci = plan.pegs.map((peg, index) => ({
    order: index + 1,
    name: peg.name,
    description: peg.description,
    imageUrl: peg.emoji ? emojiToSvgDataUrl(peg.emoji) : undefined,
  }))
  const created = await palaceStore.createPalace(palaceName, loci)
  if (!created.result?.ok || !created.palace) {
    throw new Error(created.result?.message || '记忆宫殿创建失败')
  }
  const mounted = await palaceStore.mountArticle(created.palace, article, mode)
  if (!mounted.result?.ok) {
    throw new Error(mounted.result?.message || '文章挂载到宫殿失败')
  }
  const totalChunks = typeof mounted.totalChunks === 'number' ? mounted.totalChunks : chunks.length
  return {
    palaceId: created.palace._id,
    palaceName: created.palace.name,
    mounted: mounted.mounted,
    totalChunks,
    pegs: plan.pegs,
    pagePath: `/memory-palace/${created.palace._id}/review`,
  }
}

export interface AiWordBookPageDraft {
  name: string
  key: WordBookKey
  note?: string
  words: WordBookWord[]
}

export async function generateWordBookPageDraft(input: {
  prompt: string
  bookName?: string
  count?: number
}): Promise<AiWordBookPageDraft> {
  const prompt = String(input.prompt || '').trim()
  if (!prompt) throw new Error('请先说明想生成的词集页主题')
  const count = Math.min(20, Math.max(3, Math.trunc(input.count || 8)))
  const raw = await chatJson(
    [
      '你是慢记（SlowRecap）英语词汇学习内容编辑，只输出严格 JSON，不要 Markdown 或解释。',
      '结构：{"name":"学习页名称","key":{"type":"letters|root|prefix|suffix|phonetic|text","value":"中心词根/字母组合/主题","description":"中心解释"},"note":"构词与记忆提示可选","words":[{"text":"单词","explains":"中文释义","phonetic":"音标可选","examples":[{"english":"英文例句","chinese":"中文翻译"}],"memoryTip":"记忆点可选"}]}',
      '单词必须是真实常用词，释义准确，例句自然；同一页围绕同一主题/词根/词缀。不要输出重复单词。',
    ].join('\n'),
    `${input.bookName ? `所属词集：${input.bookName}\n` : ''}生成要求：${prompt}\n请生成 ${count} 个单词的学习页。`,
  )
  const obj = asRecord(raw)
  const words = asWordList(obj.words, 30)
  if (!words.length) throw new Error('AI 没有返回有效单词，请重试')
  const name = asText(obj.name, 40) || prompt.slice(0, 20) || 'AI 学习页'
  const key = normalizeKey(obj.key, { type: 'text', value: name })
  const note = asText(obj.note, 500)
  return { name, key, words, ...(note ? { note } : {}) }
}

export async function generateWordCardsDraft(input: {
  prompt?: string
  pageName: string
  key?: WordBookKey
  existingWords: string[]
  count?: number
}): Promise<WordBookWord[]> {
  const count = Math.min(12, Math.max(2, Math.trunc(input.count || 5)))
  const existing = input.existingWords.map(word => word.trim()).filter(Boolean)
  const raw = await chatJson(
    [
      '你是慢记（SlowRecap）英语词汇学习内容编辑，只输出严格 JSON，不要 Markdown 或解释。',
      '结构：{"words":[{"text":"单词","explains":"中文释义","phonetic":"音标可选","examples":[{"english":"英文例句","chinese":"中文翻译"}],"memoryTip":"记忆点可选"}]}',
      '单词必须真实、释义准确、例句自然，且不要与已有单词重复。',
    ].join('\n'),
    [
      `当前学习页：${input.pageName}`,
      `中心：${input.key?.type || 'text'} ${input.key?.value || ''}`,
      `已有单词：${existing.join('、') || '无'}`,
      input.prompt?.trim() ? `补充要求：${input.prompt.trim()}` : '',
      `请补充生成 ${count} 个与当前学习页主题相关的新单词。`,
    ].filter(Boolean).join('\n'),
  )
  const obj = asRecord(raw)
  const words = asWordList(obj.words, count + 4)
  const seen = new Set(existing.map(word => word.toLowerCase()))
  const filtered = words.filter(word => !seen.has(word.text.toLowerCase())).slice(0, count)
  if (!filtered.length) throw new Error('AI 没有返回新的有效单词，请重试')
  return filtered
}

export async function fixWordBookPageDraft(input: {
  pageName: string
  key?: WordBookKey
  note?: string
  words: WordBookWord[]
  prompt?: string
}): Promise<AiWordBookPageDraft> {
  if (!input.words.length) throw new Error('当前学习页没有单词可修正')
  const payload = {
    name: input.pageName,
    key: input.key,
    note: input.note,
    words: input.words.map(word => ({
      text: word.text,
      explains: word.explains,
      phonetic: word.phonetic,
      examples: word.examples,
      memoryTip: word.memoryTip,
      note: word.note,
    })),
  }
  const raw = await chatJson(
    [
      '你是慢记（SlowRecap）的内容校对助手，只输出严格 JSON，不要 Markdown 或解释。',
      '任务：修正单词拼写错误、错误或不准确的中文释义、错误音标、明显错误的例句或记忆点；保持单词顺序和数量不变。',
      '返回结构：{"name":"学习页名称","key":{"type":"letters|root|prefix|suffix|phonetic|text","value":"中心","description":"解释"},"note":"构词与演变可选","words":[{"text":"单词","explains":"中文释义","phonetic":"音标","examples":[{"english":"英文例句","chinese":"中文翻译"}],"memoryTip":"记忆点","note":"备注"}]}',
    ].join('\n'),
    [
      `当前学习页 JSON：${JSON.stringify(payload)}`,
      input.prompt?.trim() ? `额外修正要求：${input.prompt.trim()}` : '',
      '请返回修正后的完整 JSON。',
    ].filter(Boolean).join('\n'),
  )
  const obj = asRecord(raw)
  const fixedWords = asWordList(obj.words, input.words.length + 4)
  const words: WordBookWord[] = []
  for (let index = 0; index < input.words.length; index++) {
    const original = input.words[index]
    const candidate = fixedWords[index]
    // 保留原始条目 ID 与来源，避免复习记录丢失；AI 缺失时回退原文
    words.push({
      ...original,
      ...(candidate ? {
        text: candidate.text || original.text,
        explains: candidate.explains || original.explains,
        phonetic: candidate.phonetic ?? original.phonetic,
        examples: candidate.examples ?? original.examples,
        memoryTip: candidate.memoryTip ?? original.memoryTip,
        note: candidate.note ?? original.note,
      } : {}),
    })
  }
  const name = asText(obj.name, 40) || input.pageName
  const key = normalizeKey(obj.key, input.key)
  const note = asText(obj.note, 500) || input.note
  return { name, key, words, ...(note ? { note } : {}) }
}

export interface AiWordListItem {
  _id?: string
  text: string
  explains: string
  phonetic?: string
  examples?: { english: string; chinese: string }[]
}

export interface WordListIssueSource {
  _id?: string
  text: string
  explains?: string
  phonetic?: string
  examples?: { english: string; chinese: string }[]
}

/** 本地初步检查词库缺失/可疑项：缺释义、释义与单词相同、缺音标或文本为空 */
export function collectWordListIssues<T extends WordListIssueSource>(words: T[]): T[] {
  return words.filter(word => {
    const text = String(word.text || '').trim()
    const explains = String(word.explains || '').trim()
    const phonetic = String(word.phonetic || '').trim()
    if (!text) return true
    if (!explains) return true
    if (explains.toLowerCase() === text.toLowerCase()) return true
    if (!phonetic) return true
    return false
  })
}

function normalizeWordListItems(value: unknown, limit = 30): AiWordListItem[] {
  if (!Array.isArray(value)) return []
  const result: AiWordListItem[] = []
  const seen = new Set<string>()
  for (const raw of value) {
    const item = asRecord(raw)
    const text = asText(item.text, 80)
    const explains = asText(item.explains, 300)
    if (!text || !explains) continue
    const key = text.toLowerCase()
    if (seen.has(key)) continue
    seen.add(key)
    const examples = Array.isArray(item.examples)
      ? item.examples.map((entry: any) => ({
        english: asText(entry?.english, 300),
        chinese: asText(entry?.chinese, 300),
      })).filter(entry => entry.english).slice(0, 3)
      : undefined
    result.push({
      text,
      explains,
      ...(asText(item.phonetic, 80) ? { phonetic: asText(item.phonetic, 80) } : {}),
      ...(examples?.length ? { examples } : {}),
    })
    if (result.length >= limit) break
  }
  return result
}

export async function generateWordListDraft(input: {
  prompt?: string
  bankName?: string
  languageName?: string
  existingWords: string[]
  count?: number
}): Promise<AiWordListItem[]> {
  const count = Math.min(30, Math.max(3, Math.trunc(input.count || 8)))
  const language = input.languageName?.trim() || '英语'
  const existing = input.existingWords.map(word => String(word || '').trim()).filter(Boolean).slice(0, 200)
  const raw = await chatJson(
    [
      '你是慢记（SlowRecap）单词词库编辑，只输出严格 JSON，不要 Markdown 或解释。',
      `目标语言：${language}。词条 text 必须是${language}单词或词组，explains 为准确中文释义。`,
      `结构：{"words":[{"text":"单词或词组","explains":"准确的中文释义","phonetic":"音标/读音可选","examples":[{"english":"${language}例句（字段名固定为 english）","chinese":"中文翻译"}]}]}`,
      '词条必须真实常用、释义准确、例句自然，不要与已有词条重复；如生成词组请保持短语形式。',
    ].join('\n'),
    [
      `目标语言：${language}`,
      input.bankName ? `目标词库：${input.bankName}` : '',
      input.prompt?.trim() ? `生成要求：${input.prompt.trim()}` : `请生成一组主题明确、适合背诵的常用${language}单词。`,
      `已有单词（避免重复）：${existing.join('、') || '无'}`,
      `请生成 ${count} 个新词条。`,
    ].filter(Boolean).join('\n'),
  )
  const obj = asRecord(raw)
  const items = normalizeWordListItems(obj.words, count + 6)
  const seen = new Set(existing.map(word => word.toLowerCase()))
  const filtered = items.filter(item => !seen.has(item.text.toLowerCase())).slice(0, count)
  if (!filtered.length) throw new Error('AI 没有返回新的有效单词，请重试')
  return filtered
}

export async function fixWordListDraft(input: {
  words: AiWordListItem[]
  prompt?: string
  languageName?: string
}): Promise<AiWordListItem[]> {
  if (!input.words.length) throw new Error('没有可检查的词条')
  const language = input.languageName?.trim() || '英语'
  const raw = await chatJson(
    [
      '你是慢记（SlowRecap）词库校对助手，只输出严格 JSON，不要 Markdown 或解释。',
      `待校对词条的目标语言为${language}，不要翻译成另一种语言；examples.english 字段固定用来存放该语言的例句。`,
      '任务：检查并修正拼写错误、缺失或错误的中文释义、错误或缺失的音标、明显错误的例句；保持词条顺序和数量不变，并尽量保留原词条含义。',
      '返回结构：{"words":[{"text":"单词","explains":"中文释义","phonetic":"音标","examples":[{"english":"英文例句","chinese":"中文翻译"}]}]}。',
    ].join('\n'),
    [
      `待检查词条 JSON：${JSON.stringify(input.words.map(word => ({
        text: word.text,
        explains: word.explains,
        phonetic: word.phonetic,
        examples: word.examples,
      })))}`,
      input.prompt?.trim() ? `额外检查要求：${input.prompt.trim()}` : '',
      '请返回同样顺序、同样数量的修正后 JSON。',
    ].filter(Boolean).join('\n'),
  )
  const obj = asRecord(raw)
  const rawWords = Array.isArray(obj.words) ? obj.words : []
  return input.words.map((original, index) => {
    const candidate = asRecord(rawWords[index])
    const examples = Array.isArray(candidate.examples)
      ? candidate.examples.map((entry: any) => ({
        english: asText(entry?.english, 300),
        chinese: asText(entry?.chinese, 300),
      })).filter(entry => entry.english).slice(0, 3)
      : undefined
    const phonetic = asText(candidate.phonetic, 80)
    return {
      ...(original._id ? { _id: original._id } : {}),
      text: asText(candidate.text, 80) || original.text,
      explains: asText(candidate.explains, 300) || original.explains,
      ...(phonetic || original.phonetic ? { phonetic: phonetic || original.phonetic } : {}),
      ...(examples?.length || original.examples?.length ? { examples: examples?.length ? examples : original.examples } : {}),
    }
  })
}


export interface AiWordBookBookDraft {
  name: string
  desc?: string
  chapters: Array<{ name: string; pages: AiWordBookPageDraft[] }>
}

export async function generateWordBookDraft(input: {
  prompt: string
  chapterCount?: number
  pagesPerChapter?: number
  wordsPerPage?: number
}): Promise<AiWordBookBookDraft> {
  const prompt = String(input.prompt || '').trim()
  if (!prompt) throw new Error('请先说明想生成的词集主题')
  const chapterCount = Math.min(4, Math.max(1, Math.trunc(input.chapterCount || 2)))
  const pagesPerChapter = Math.min(5, Math.max(1, Math.trunc(input.pagesPerChapter || 2)))
  const wordsPerPage = Math.min(12, Math.max(4, Math.trunc(input.wordsPerPage || 8)))
  const raw = await chatJson(
    [
      '你是慢记（SlowRecap）词集编排助手，只输出严格 JSON，不要 Markdown 或解释。',
      '结构：{"name":"词集名称","desc":"词集说明","chapters":[{"name":"章节名","pages":[{"name":"学习页名","key":{"type":"letters|root|prefix|suffix|phonetic|text","value":"中心","description":"解释"},"note":"构词提示可选","words":[{"text":"单词","explains":"中文释义","phonetic":"音标可选","examples":[{"english":"英文例句","chinese":"中文翻译"}],"memoryTip":"记忆点可选"}]}]}]}',
      '每页围绕一个词根/词缀/字母组合/主题，单词真实准确、例句自然，不输出重复单词。',
    ].join('\n'),
    `生成要求：${prompt}\n请生成 ${chapterCount} 个章节，每章 ${pagesPerChapter} 个学习页，每页约 ${wordsPerPage} 个单词。`,
  )
  const obj = asRecord(raw)
  const rawChapters = Array.isArray(obj.chapters) ? obj.chapters : []
  const chapters: Array<{ name: string; pages: AiWordBookPageDraft[] }> = []
  for (let ci = 0; ci < rawChapters.length && chapters.length < chapterCount; ci++) {
    const rawChapter = asRecord(rawChapters[ci])
    const rawPages = Array.isArray(rawChapter.pages) ? rawChapter.pages : []
    const pages: AiWordBookPageDraft[] = []
    for (let pi = 0; pi < rawPages.length && pages.length < pagesPerChapter; pi++) {
      const rawPage = asRecord(rawPages[pi])
      const words = asWordList(rawPage.words, wordsPerPage + 4).slice(0, wordsPerPage)
      if (!words.length) continue
      const pageName = asText(rawPage.name, 40) || `第 ${pages.length + 1} 页`
      const key = normalizeKey(rawPage.key, { type: 'text', value: pageName })
      const note = asText(rawPage.note, 500)
      pages.push({ name: pageName, key, words, ...(note ? { note } : {}) })
    }
    if (!pages.length) continue
    chapters.push({ name: asText(rawChapter.name, 40) || `第 ${chapters.length + 1} 章`, pages })
  }
  if (!chapters.length) throw new Error('AI 没有返回有效词集内容，请重试')
  return {
    name: asText(obj.name, 40) || prompt.slice(0, 20) || 'AI 词集',
    ...(asText(obj.desc, 200) ? { desc: asText(obj.desc, 200) } : {}),
    chapters,
  }
}

export interface AiKnowledgePackDraft {
  name: string
  description?: string
  items: Array<{ question: string; answer: string; tags?: string[] }>
}

export async function generateKnowledgePackDraft(input: {
  prompt: string
  setName?: string
  count?: number
}): Promise<AiKnowledgePackDraft> {
  const prompt = String(input.prompt || '').trim()
  if (!prompt) throw new Error('请先说明想生成的知识集主题')
  const count = Math.min(30, Math.max(3, Math.trunc(input.count || 10)))
  const raw = await chatJson(
    [
      '你是慢记（SlowRecap）知识库内容编辑，只输出严格 JSON，不要 Markdown 或解释。',
      '结构：{"name":"知识集名称","description":"简介","items":[{"question":"名称/问题","answer":"答案/释义","tags":["标签"]}]}',
      '问答必须准确精炼、互不重复，适合背诵自测；只输出真实可靠的知识。',
    ].join('\n'),
    `${input.setName ? `知识集名称：${input.setName}\n` : ''}生成要求：${prompt}\n请生成 ${count} 条知识条目。`,
  )
  const obj = asRecord(raw)
  const rawItems = Array.isArray(obj.items) ? obj.items : []
  const items: AiKnowledgePackDraft['items'] = []
  const seen = new Set<string>()
  for (const rawItem of rawItems) {
    const item = asRecord(rawItem)
    const question = asText(item.question, 120) || asText(item.name, 120)
    const answer = asText(item.answer, 500)
    if (!question || !answer) continue
    const key = question.toLowerCase()
    if (seen.has(key)) continue
    seen.add(key)
    const tags = asStringList(item.tags, 8)
    items.push({ question, answer, ...(tags.length ? { tags } : {}) })
    if (items.length >= count) break
  }
  if (!items.length) throw new Error('AI 没有返回有效知识条目，请重试')
  const name = asText(obj.name, 40) || input.setName?.trim() || prompt.slice(0, 20) || 'AI 知识集'
  const description = asText(obj.description, 200)
  return { name, items, ...(description ? { description } : {}) }
}

export interface AiPalaceLocusDraft {
  name: string
  description?: string
  emoji?: string
}

export async function generatePalaceLociDraft(input: {
  prompt: string
  count?: number
}): Promise<AiPalaceLocusDraft[]> {
  const prompt = String(input.prompt || '').trim()
  if (!prompt) throw new Error('请先说明宫殿主题或路线')
  const count = Math.min(20, Math.max(3, Math.trunc(input.count || 8)))
  const raw = await chatJson(
    [
      '你是记忆宫殿设计师，只输出严格 JSON，不要 Markdown 或解释。',
      '结构：{"loci":[{"name":"地点桩名","description":"画面/联想说明","emoji":"单个emoji"}]}',
      '地点桩要有清晰空间顺序、彼此容易区分、便于按路线回忆；每个桩给一个贴切 emoji。',
    ].join('\n'),
    `宫殿主题/路线：${prompt}\n请生成 ${count} 个地点桩。`,
  )
  const obj = asRecord(raw)
  const rawLoci = Array.isArray(obj.loci) ? obj.loci : []
  const loci: AiPalaceLocusDraft[] = []
  for (const rawLocus of rawLoci) {
    const locus = asRecord(rawLocus)
    const name = asText(locus.name, 40)
    if (!name) continue
    const description = asText(locus.description, 120)
    const emoji = asText(locus.emoji, 8)
    loci.push({ name, ...(description ? { description } : {}), ...(emoji ? { emoji } : {}) })
    if (loci.length >= count) break
  }
  if (!loci.length) throw new Error('AI 没有返回有效地点桩，请重试')
  return loci
}

export interface AiSentenceDraft {
  text: string
  translation?: string
  tags?: string[]
  note?: string
  source?: string
}

export async function generateSentenceDraft(input: { prompt: string }): Promise<AiSentenceDraft> {
  const prompt = String(input.prompt || '').trim()
  if (!prompt) throw new Error('请先描述想生成的句子主题或风格')
  const raw = await chatJson(
    [
      '你是慢记（SlowRecap）句子库内容助手，只输出严格 JSON，不要 Markdown 或解释。',
      '结构：{"text":"句子原文","translation":"中文/英文译文可选","tags":["标签"],"note":"简短心得或记忆点可选","source":"出处可选"}',
      '句子要自然、准确、适合背诵收藏；不要编造名人出处，不确定时 source 留空。',
    ].join('\n'),
    `生成要求：${prompt}\n请生成一条句子。`,
  )
  const obj = asRecord(raw)
  const text = asText(obj.text, 500)
  if (!text) throw new Error('AI 没有返回有效句子，请重试')
  const tags = asStringList(obj.tags, 8)
  return {
    text,
    ...(asText(obj.translation, 500) ? { translation: asText(obj.translation, 500) } : {}),
    ...(tags.length ? { tags } : {}),
    ...(asText(obj.note, 300) ? { note: asText(obj.note, 300) } : {}),
    ...(asText(obj.source, 200) ? { source: asText(obj.source, 200) } : {}),
  }
}
