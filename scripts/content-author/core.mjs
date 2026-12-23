/**
 * 内容生产核心（纯 Node，无 DOM/uni/Vue store），供 stdio MCP、CLI 与集成测试共用。
 * 设计依据：计划 §4.4。MCP 只写 .content-staging 草稿，不开放正式目录写入或 git push；
 * 唯一正式晋升入口是 CLI promote（须人类明确同意 + draftHash 一致）。
 */
import fs from 'node:fs'
import path from 'node:path'
import crypto from 'node:crypto'
import { createRequire } from 'node:module'

const require = createRequire(import.meta.url)
const auditLib = require('../content-audit-lib.cjs')
const forbiddenLib = require('../store-forbidden-lib.cjs')

export const ROOT = path.resolve(import.meta.dirname, '..', '..')
export const STAGING_DIR = '.content-staging'
export const MAX_REQUEST_BYTES = 256 * 1024
export const KINDS = ['wordbank', 'wordbook-pack', 'sample-book', 'knowledge-pack', 'shortcut-pack']
export const ALLOWED_LANGUAGES = ['en', 'ja', 'ru', 'es', 'fr']
export const KEY_TYPES = ['letters', 'root', 'prefix', 'suffix', 'phonetic', 'text']
export const CHUNK_LIMIT = { wordbank: 50, 'wordbook-pack': 30, 'sample-book': 30, 'knowledge-pack': 30, 'shortcut-pack': 30 }
const L0_WORDBANK_MAX_BYTES = 80 * 1024
const L0_WORDBANK_MAX_ITEMS = 250
const L1_WORDBANK_MAX_BYTES = 5 * 1024 * 1024
const PACK_MAX_BYTES = {
  'wordbook-pack': 40 * 1024,
  'sample-book': 250 * 1024,
  'knowledge-pack': 30 * 1024,
  'shortcut-pack': 30 * 1024,
}
const SHORTCUT_MIN_ITEMS = 30
const SHORTCUT_MAX_ITEMS = 80
const SHORTCUT_PLATFORMS = ['win', 'mac', 'linux', 'common']
const PACK_ID_PATTERN = /^[a-z0-9][a-z0-9-]*$/
const SAMPLE_BOOK_ID_PATTERN = /^[a-z0-9][a-z0-9_-]*$/
const SAMPLE_KEY_SLUG_PATTERN = /^[a-z0-9_]+$/
const MAX_CARD_BYTES = 6 * 1024

export class ContentAuthorError extends Error {
  constructor(code, issues, message) {
    super(message || (issues?.[0]?.message ?? code))
    this.name = 'ContentAuthorError'
    this.code = code
    this.issues = (issues || []).slice(0, 50)
  }
}

const issue = (p, message, code) => (code ? { path: p, message, code } : { path: p, message })
const isNonEmptyString = v => typeof v === 'string' && v.trim().length > 0
const maxBytesFor = (kind, delivery) =>
  kind === 'wordbank'
    ? (delivery === 'L0' ? L0_WORDBANK_MAX_BYTES : L1_WORDBANK_MAX_BYTES)
    : PACK_MAX_BYTES[kind]
const sha256 = (data) => crypto.createHash('sha256').update(Buffer.isBuffer(data) ? data : Buffer.from(data, 'utf8')).digest('hex')
const canonical = (v) => JSON.stringify(v, (k, val) =>
  k === 'notes' ? undefined : (val && typeof val === 'object' && !Array.isArray(val)
    ? Object.fromEntries(Object.keys(val).sort().map(key => [key, val[key]])) : val))

/** 递归拒绝 __proto__ / constructor / prototype 等危险键 */
export function assertSafeKeys(obj, p = '$') {
  if (Array.isArray(obj)) {
    obj.forEach((v, i) => assertSafeKeys(v, `${p}[${i}]`))
  } else if (obj && typeof obj === 'object') {
    for (const [k, v] of Object.entries(obj)) {
      if (k === '__proto__' || k === 'constructor' || k === 'prototype') {
        throw new ContentAuthorError('UNSAFE_KEY', [issue(p, `禁止的对象键: ${k}`)])
      }
      assertSafeKeys(v, `${p}.${k}`)
    }
  }
}

export function assertSafeSlug(value, field, maxLen = 48) {
  if (typeof value !== 'string' || !/^[a-z0-9][a-z0-9_-]*$/.test(value) || value.length > maxLen) {
    throw new ContentAuthorError('INVALID_PARAMS', [issue(field, `须为小写 slug（≤${maxLen} 字符，字母数字 _ -）`)])
  }
}

/** 严格路径包含检查：拒 ..、绝对路径、盘符反斜杠、符号链接逃逸 */
export function stagingDir(rootDir, batchId) {
  assertSafeSlug(batchId, 'batchId', 48)
  const base = path.resolve(rootDir, STAGING_DIR)
  const dir = path.join(base, batchId)
  if (!dir.startsWith(base + path.sep)) {
    throw new ContentAuthorError('PATH_ESCAPE', [issue('batchId', '路径逃逸')])
  }
  if (fs.existsSync(dir)) {
    const realBase = fs.realpathSync(base)
    const realDir = fs.realpathSync(dir)
    if (!realDir.startsWith(realBase + path.sep)) {
      throw new ContentAuthorError('PATH_ESCAPE', [issue('batchId', '符号链接逃逸')])
    }
  }
  return dir
}

function manifestPath(dir) { return path.join(dir, 'manifest.json') }
function partPath(dir, part) { return path.join(dir, `part-${String(part).padStart(4, '0')}.json`) }

function readManifest(dir) {
  const p = manifestPath(dir)
  if (!fs.existsSync(p)) return null
  try { return JSON.parse(fs.readFileSync(p, 'utf8')) } catch {
    throw new ContentAuthorError('MANIFEST_CORRUPT', [issue('manifest.json', 'manifest 解析失败')])
  }
}

function atomicWrite(file, content) {
  fs.mkdirSync(path.dirname(file), { recursive: true })
  const tmp = `${file}.tmp-${process.pid}-${Date.now()}`
  fs.writeFileSync(tmp, content)
  fs.renameSync(tmp, file)
}

/** 校验 provenance 核心许可字段（notes 措辞不同只作 warning） */
const CORE_PROVENANCE = ['origin', 'license', 'aiAssisted', 'externalSources']
function compareProvenance(oldP, newP) {
  const errors = []
  const warnings = []
  const norm = (p) => {
    const o = {}
    for (const k of CORE_PROVENANCE) {
      if (k === 'externalSources') {
        o[k] = (p.externalSources || []).map(s => ({
          title: s.title, author: s.author, url: s.url, license: s.license,
          licenseUrl: s.licenseUrl, proofFile: s.proofFile,
          authorDeathYear: s.authorDeathYear, publicationYear: s.publicationYear,
          publicDomainBasis: s.publicDomainBasis,
        }))
      } else o[k] = p[k]
    }
    return JSON.stringify(o, Object.keys(o).sort())
  }
  if (norm(oldP) !== norm(newP)) errors.push(issue('provenance', '核心许可字段与首块不一致，禁止中途篡改'))
  if (oldP?.notes && newP?.notes && oldP.notes !== newP.notes) {
    warnings.push(issue('provenance.notes', 'notes 措辞与首块不同（仅警告，沿用首块）'))
  }
  return { errors, warnings }
}

function validateProvenance(p, pPath = 'provenance') {
  const issues = []
  if (!p || typeof p !== 'object') return [issue(pPath, '首块 provenance 必填')]
  if (!['project-authored', 'cc0', 'public-domain', 'licensed-open'].includes(p.origin)) {
    issues.push(issue(`${pPath}.origin`, '非法 origin'))
  }
  if (typeof p.license !== 'string' || !p.license.trim()) issues.push(issue(`${pPath}.license`, 'license 必填'))
  if (p.externalSources !== undefined && !Array.isArray(p.externalSources)) {
    issues.push(issue(`${pPath}.externalSources`, '须为数组'))
  }
  if (/^(cc[ -]?by[ -]?nc|cc[ -]?by[ -]?nd|cc[ -]?by[ -]?sa|unknown)/i.test(p.license || '')) {
    issues.push(issue(`${pPath}.license`, '拒绝的许可证'))
  }
  for (const src of p.externalSources || []) {
    if (typeof src.proofFile === 'string' && src.proofFile.includes('archive/restricted-content')) {
      issues.push(issue(`${pPath}.externalSources`, '禁止引用受限归档路径'))
    }
  }
  return issues
}

/** 5 个开发工具定义（与 server 注册严格一致，无 promote / 任意路径写 / git） */
export function getToolDefinitions() {
  return [
    {
      name: 'content_catalog',
      description: '只读：查看现有内容 id、名称、语言、词数、大小、L0/L1 层级、商店是否本地、重叠候选与 L0 配额剩余，不返回全量词表。',
      annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true },
      inputSchema: {
        type: 'object', additionalProperties: false,
        properties: {
          kind: { type: 'string', enum: KINDS },
          language: { type: 'string', enum: ALLOWED_LANGUAGES },
          category: { type: 'string' },
          query: { type: 'string', maxLength: 80 },
        },
      },
    },
    {
      name: 'content_template',
      description: '只读：返回指定内容类型的紧凑字段契约、必填字段、允许语言与 keyType、块大小与体积上限、简短示例与晋升后生成命令。',
      annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true },
      inputSchema: {
        type: 'object', additionalProperties: false,
        properties: {
          kind: { type: 'string', enum: KINDS },
          targetLanguage: { type: 'string', enum: ALLOWED_LANGUAGES },
          delivery: { type: 'string', enum: ['L0', 'L1'] },
        },
        required: ['kind'],
      },
    },
    {
      name: 'content_draft_put_part',
      description: '写暂存（幂等）：把一小块内容（≤50 项）写入 .content-staging/<batchId>/part-NNNN.json，返回紧凑摘要；不会写入正式目录。',
      annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: true },
      inputSchema: {
        type: 'object', additionalProperties: false,
        properties: {
          batchId: { type: 'string', pattern: '^[a-z0-9][a-z0-9_-]{0,47}$', maxLength: 48 },
          kind: { type: 'string', enum: KINDS },
          targetId: { type: 'string', pattern: '^[a-z0-9][a-z0-9_-]{0,47}$', maxLength: 48 },
          part: { type: 'integer', minimum: 0, maximum: 999 },
          items: { type: 'array', minItems: 1, maxItems: 50 },
          finalPart: { type: 'boolean' },
          provenance: { type: 'object' },
        },
        required: ['batchId', 'kind', 'targetId', 'part', 'items'],
      },
    },
    {
      name: 'content_draft_status',
      description: '只读：返回暂存批次 manifest 摘要、已完成/缺失分片编号、每片条数与 sha、finalPart 状态与 nextSuggestedPart，供冷启动续做。',
      annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true },
      inputSchema: {
        type: 'object', additionalProperties: false,
        properties: { batchId: { type: 'string', pattern: '^[a-z0-9][a-z0-9_-]{0,47}$' } },
        required: ['batchId'],
      },
    },
    {
      name: 'content_draft_check',
      description: '只读：组装分片做版权、受限指纹、FORBIDDEN、schema、语言、去重、重叠率与体积预算检查，返回 ≤6KB 审阅卡与 draftHash。',
      annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true },
      inputSchema: {
        type: 'object', additionalProperties: false,
        properties: { batchId: { type: 'string', pattern: '^[a-z0-9][a-z0-9_-]{0,47}$' } },
        required: ['batchId'],
      },
    },
  ]
}

/** 读取现有内容目录（只汇总元数据，不返回词表正文） */
export function catalog(args = {}, ctx = {}) {
  const root = ctx.rootDir || ROOT
  const delivery = JSON.parse(fs.readFileSync(path.join(root, 'src/constants/wordbank-delivery.json'), 'utf8'))
  const rows = []
  if (!args.kind || args.kind === 'wordbank') {
    const dir = path.join(root, 'public/wordbanks')
    if (fs.existsSync(dir)) {
      for (const f of fs.readdirSync(dir).filter(x => x.endsWith('.json') && x !== 'index.json')) {
        const id = f.replace(/\.json$/, '')
        let count = 0
        try { const d = JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8')); count = Array.isArray(d) ? d.length : 0 } catch {}
        rows.push({
          id, kind: 'wordbank', wordCount: count,
          bytes: fs.statSync(path.join(dir, f)).size,
          delivery: delivery.wordbanks[id]?.bundled ? 'L0' : 'L1',
          storeBundled: delivery.wordbanks[id]?.storeBundled === true,
          category: delivery.wordbanks[id]?.category || 'other',
        })
      }
    }
  }
  const catalogFile = path.join(root, 'src/constants/remote-content-catalog.json')
  if ((!args.kind || args.kind === 'wordbank') && fs.existsSync(catalogFile)) {
    for (const it of JSON.parse(fs.readFileSync(catalogFile, 'utf8')).items || []) {
      rows.push({ id: it.id, kind: 'wordbank', wordCount: it.wordCount, bytes: it.bytes,
        delivery: 'L1', storeBundled: false, category: it.category })
    }
  }
  let filtered = rows.filter(r =>
    (!args.language || r.language === args.language) &&
    (!args.category || r.category === args.category) &&
    (!args.query || r.id.includes(args.query.toLowerCase()) || (r.name || '').includes(args.query)))
  const l0BudgetRemaining = Math.max(0, 320 * 1024 - rows.filter(r => r.delivery === 'L0' && r.newScenario).reduce((a, b) => a + b.bytes, 0))
  return {
    ok: true,
    total: filtered.length,
    items: filtered.slice(0, 80),
    l0ScenarioBudgetRemainingBytes: l0BudgetRemaining,
    overlapCandidates: args.query ? filtered.slice(0, 10).map(r => r.id) : [],
  }
}

/** 各类型最小字段契约与晋升命令 */
export function template(args = {}, ctx = {}) {
  const kind = args.kind
  if (!KINDS.includes(kind)) throw new ContentAuthorError('INVALID_PARAMS', [issue('kind', `须为 ${KINDS.join('|')}`)])
  const delivery = args.delivery || 'L1'
  const maxBytesByKind = {
    wordbank: maxBytesFor('wordbank', delivery),
    'wordbook-pack': PACK_MAX_BYTES['wordbook-pack'],
    'sample-book': PACK_MAX_BYTES['sample-book'],
    'knowledge-pack': PACK_MAX_BYTES['knowledge-pack'],
    'shortcut-pack': PACK_MAX_BYTES['shortcut-pack'],
  }
  const schemas = {
    wordbank: {
      items: '草稿 items 为词条数组（每条一个词条，可分多个 part）',
      shape: '顶层数组', required: ['word', 'explains'],
      fields: { word: '目标语单词或完整句', phonetic: '可选，有可靠来源才写', explains: '中文释义', examples: '可选 [{english,chinese}]' },
      samples: [{ word: 'boarding pass', explains: 'n. 登机牌' }, { word: 'Where is the gate?', explains: '登机口在哪里？' }],
      promote: 'node scripts/content-author-cli.mjs promote --batch <id> --hash <64hex> --confirm-user-approved',
    },
    'wordbook-pack': {
      items: '草稿 items 只放 1 个元素：完整源包对象（items[0]），items[0].id 必须等于 targetId；整个包一次写完',
      shape: 'items[0] = { id, version, name, description, sourceDate:"YYYY-MM-DD", schemaVersion:1, type:"slowlyrecord-word-book", book:{ name, desc, chapters:[{ name, order, pages:[{ name, order, language, key:{type,value,description?}, note?, words:[{text,explains,note?}|string] }] }] } }',
      required: ['id', 'version', 'name', 'description', 'sourceDate', 'schemaVersion', 'type', 'book', 'book.chapters', 'page.language', 'key.type', 'key.value', 'words'],
      fields: {
        keyType: KEY_TYPES, language: ALLOWED_LANGUAGES,
        exportedAt: '草稿源包禁止写入；生成 public/wordbook-packs/<id>.json 时由 sourceDate 派生',
      },
      samples: [{
        id: 'demo-pack', version: 1, name: '示例学习包', description: '示例说明',
        sourceDate: '2026-12-24', schemaVersion: 1, type: 'slowlyrecord-word-book',
        book: {
          name: '示例词集', desc: '示例词集说明',
          chapters: [{
            name: '第一章', order: 1,
            pages: [{
              name: '第一页', order: 1, language: 'en',
              key: { type: 'text', value: '第一页' }, note: '页说明',
              words: [{ text: 'hello', explains: '你好' }],
            }],
          }],
        },
      }],
      promote: 'node scripts/content-author-cli.mjs promote --batch <id> --hash <64hex> --confirm-user-approved（写 scripts/data/wordbook-packs/<targetId>.json，随后 npm run gen:wordbook-packs）',
    },
    'sample-book': {
      items: '草稿 items 为 1 本或多本书定义数组（每项一本书）；promote 按 name 合并进 scripts/data/wordbook-samples-extra.json（同名替换、未提及保留、新书追加）',
      shape: '数组，每项一本书：{ id, name, desc, language?, chapters:[{ id, name, pages:[{ keySlug, keyType, keyValue, note, language?, words:[{text,explains,examples?}] }] }] }',
      required: ['id', 'name', 'chapters', 'chapter.id', 'page.keySlug', 'page.note', 'page.words', 'words.length>=4'],
      fields: { idPattern: '^[a-z0-9][a-z0-9_-]*$', keySlugPattern: '^[a-z0-9_]+$', keyType: KEY_TYPES, language: ALLOWED_LANGUAGES },
      samples: [{
        id: 'demo-book', name: '示例书', desc: '示例说明',
        chapters: [{
          id: 'demo_chapter', name: '示例章节',
          pages: [{
            keySlug: 'demo_page', keyType: 'text', keyValue: '示例页', note: '页说明',
            words: [
              { text: 'apple', explains: '苹果' }, { text: 'banana', explains: '香蕉' },
              { text: 'orange', explains: '橙子' }, { text: 'pear', explains: '梨' },
            ],
          }],
        }],
      }],
      promote: 'node scripts/content-author-cli.mjs promote --batch <id> --hash <64hex> --confirm-user-approved（按 name 合并写 scripts/data/wordbook-samples-extra.json，随后 node scripts/gen-wordbook-samples.cjs）',
    },
    'knowledge-pack': {
      items: '草稿 items 只放 1 个元素：完整包对象（items[0]），items[0].id 必须等于 targetId；整个包一次写完',
      shape: '{ id, name, description, ordered, usableAsPeg, items:[{id,question,answer,extras?}] }',
      required: ['id', 'name', 'description', 'items', 'item.id', 'item.question', 'item.answer'],
      fields: { category: ['math', 'text', 'geo'] },
      samples: [{
        id: 'demo-pack', name: '示例知识包', description: '示例说明', ordered: true, usableAsPeg: false,
        items: [{ id: 'demo-pack-1', question: '示例问题', answer: '示例答案' }],
      }],
      promote: 'node scripts/content-author-cli.mjs promote --batch <id> --hash <64hex> --confirm-user-approved（写 public/knowledgebanks/<targetId>.json，随后 node mobile/scripts/convert-knowledgebanks.cjs <id>）',
    },
    'shortcut-pack': {
      items: '草稿 items 为 30–80 条快捷键条目数组',
      shape: '顶层数组，每项 { id, category, functionName, description, keys:[非空字符串], platform? }',
      required: ['id', 'category', 'functionName', 'description', 'keys'],
      fields: { platform: SHORTCUT_PLATFORMS, itemCount: `${SHORTCUT_MIN_ITEMS}-${SHORTCUT_MAX_ITEMS}` },
      samples: [],
      promote: 'node scripts/content-author-cli.mjs promote --batch <id> --hash <64hex> --confirm-user-approved（写 public/shortcuts/<targetId>.json）并手工同步 public/shortcuts/index.json 与 src/utils/shortcut-memory-data.ts',
    },
  }
  const s = schemas[kind]
  return { ok: true, kind, delivery, ...s, maxItemsPerPart: CHUNK_LIMIT[kind], maxFileBytes: maxBytesByKind[kind],
    allowedLanguages: ALLOWED_LANGUAGES }
}

function collectParts(dir) {
  const files = fs.existsSync(dir)
    ? fs.readdirSync(dir).filter(f => /^part-\d{4}\.json$/.test(f)).sort()
    : []
  return files.map(f => ({ part: Number(f.slice(5, 9)), file: path.join(dir, f) }))
}

function draftHashOf(items, provenance) {
  return sha256(canonical({ items, provenance }))
}

/** 写暂存分片（幂等） */
export function putPart(args = {}, ctx = {}) {
  const root = ctx.rootDir || ROOT
  assertSafeSlug(args.batchId, 'batchId', 48)
  assertSafeSlug(args.targetId, 'targetId', 48)
  if (!KINDS.includes(args.kind)) throw new ContentAuthorError('INVALID_PARAMS', [issue('kind', '非法 kind')])
  if (!Number.isInteger(args.part) || args.part < 0 || args.part > 999) {
    throw new ContentAuthorError('INVALID_PARAMS', [issue('part', '须为 0..999 整数')])
  }
  const maxItems = CHUNK_LIMIT[args.kind]
  if (!Array.isArray(args.items) || args.items.length < 1 || args.items.length > maxItems) {
    throw new ContentAuthorError('INVALID_PARAMS', [issue('items', `须为 1..${maxItems} 项`)])
  }
  assertSafeKeys(args)
  const dir = stagingDir(root, args.batchId)
  const existing = readManifest(dir)
  let provenance = args.provenance
  const localIssues = []
  if (args.part === 0) {
    const pIssues = validateProvenance(provenance)
    if (pIssues.length) throw new ContentAuthorError('INVALID_PROVENANCE', pIssues)
  } else if (!existing) {
    throw new ContentAuthorError('MISSING_MANIFEST', [issue('provenance', 'part=0 尚未写入，须先建立 manifest 与 provenance')])
  } else {
    provenance = existing.provenance
    if (args.provenance) {
      const cmp = compareProvenance(existing.provenance, args.provenance)
      if (cmp.errors.length) throw new ContentAuthorError('PROVENANCE_CHANGED', cmp.errors)
      localIssues.push(...cmp.warnings)
    }
  }
  if (existing && (existing.kind !== args.kind || existing.targetId !== args.targetId)) {
    throw new ContentAuthorError('BATCH_MISMATCH', [issue('batchId', 'kind/targetId 与 manifest 不一致')])
  }
  const manifest = existing || {
    batchId: args.batchId, kind: args.kind, targetId: args.targetId,
    provenance, createdAt: new Date().toISOString(), revision: 0, parts: {},
  }
  const content = JSON.stringify(args.items, null, 2) + '\n'
  const hash = sha256(content)
  const prev = manifest.parts[args.part]
  const sameContent = prev && prev.sha256 === hash
  if (!sameContent) {
    atomicWrite(partPath(dir, args.part), content)
    manifest.parts[args.part] = { sha256: hash, itemCount: args.items.length, bytes: Buffer.byteLength(content, 'utf8') }
    manifest.revision = (manifest.revision || 0) + 1
  }
  if (args.finalPart === true) manifest.finalPart = args.part
  atomicWrite(manifestPath(dir), JSON.stringify(manifest, null, 2) + '\n')

  const completedParts = Object.keys(manifest.parts).map(Number).sort((a, b) => a - b)
  const approxBytesSoFar = Object.values(manifest.parts).reduce((s, p) => s + p.bytes, 0)
  return {
    acceptedCount: args.items.length,
    partSha256: hash,
    completedParts,
    nextSuggestedPart: args.part + 1,
    localIssues: localIssues.slice(0, 20),
    approxBytesSoFar,
    idempotent: Boolean(sameContent),
    revision: manifest.revision,
  }
}

/** 只读状态（供冷启动续做） */
export function status(args = {}, ctx = {}) {
  const root = ctx.rootDir || ROOT
  assertSafeSlug(args.batchId, 'batchId', 48)
  const dir = stagingDir(root, args.batchId)
  const manifest = readManifest(dir)
  if (!manifest) throw new ContentAuthorError('BATCH_NOT_FOUND', [issue('batchId', '批次不存在')])
  const parts = collectParts(dir)
  const completed = parts.map(p => ({ part: p.part, ...manifest.parts[p.part] }))
  const end = manifest.finalPart ?? (completed.length ? completed[completed.length - 1].part : -1)
  const present = new Set(completed.map(c => c.part))
  const missing = []
  for (let i = 0; i <= end; i++) if (!present.has(i)) missing.push(i)
  return {
    ok: true,
    batchId: manifest.batchId, kind: manifest.kind, targetId: manifest.targetId,
    revision: manifest.revision, finalPart: manifest.finalPart ?? null,
    completedParts: completed, missingParts: missing,
    nextSuggestedPart: missing.length ? missing[0] : end + 1,
  }
}

/** 组装连续分片并生成审阅卡 */
function assembleDraft(dir, manifest) {
  const parts = collectParts(dir)
  const issues = []
  let items = []
  let expected = 0
  for (const p of parts) {
    if (p.part !== expected) {
      issues.push(issue(`part-${String(expected).padStart(4, '0')}.json`, '分片编号不连续或缺失'))
      break
    }
    expected++
    const content = fs.readFileSync(p.file, 'utf8')
    const meta = manifest.parts[p.part]
    if (!meta || meta.sha256 !== sha256(content)) {
      issues.push(issue(path.basename(p.file), '分片 sha256 与 manifest 不符'))
      continue
    }
    try {
      const arr = JSON.parse(content)
      if (!Array.isArray(arr)) issues.push(issue(path.basename(p.file), '分片必须是数组'))
      else items = items.concat(arr)
    } catch {
      issues.push(issue(path.basename(p.file), '分片 JSON 解析失败'))
    }
  }
  return { items, issues, draftHash: draftHashOf(items, manifest.provenance), estimatedBytes: Buffer.byteLength(JSON.stringify(items), 'utf8') }
}

/** 与现有词库的重叠率（按 kind 提取有效文本/ID，避免除零与空键误判） */
function collectExistingWordKeys(root, targetId) {
  const existing = new Set()
  const dir = path.join(root, 'public/wordbanks')
  if (!fs.existsSync(dir)) return existing
  for (const f of fs.readdirSync(dir).filter(x => x.endsWith('.json') && x !== 'index.json' && x !== `${targetId}.json`)) {
    try {
      const d = JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8'))
      for (const e of (Array.isArray(d) ? d : [])) {
        if (e && typeof e.word === 'string') existing.add(auditLib.normalizeWordKey(e.word))
      }
    } catch {}
  }
  return existing
}

function wordTextOf(w) {
  if (typeof w === 'string') return w
  if (!w || typeof w !== 'object') return ''
  if (typeof w.text === 'string') return w.text
  if (typeof w.word === 'string') return w.word
  return ''
}

function extractOverlapKeys(kind, items) {
  const keys = []
  const pushWord = (w) => {
    const k = auditLib.normalizeWordKey(wordTextOf(w))
    if (k) keys.push(k)
  }
  if (kind === 'wordbank') {
    for (const it of items) { const k = auditLib.normalizeWordKey(it?.word ?? ''); if (k) keys.push(k) }
  } else if (kind === 'wordbook-pack') {
    const pack = items[0]
    for (const ch of pack?.book?.chapters || []) for (const page of ch?.pages || []) for (const w of page?.words || []) pushWord(w)
  } else if (kind === 'sample-book') {
    for (const book of items) for (const ch of book?.chapters || []) for (const page of ch?.pages || []) for (const w of page?.words || []) pushWord(w)
  } else if (kind === 'knowledge-pack') {
    for (const it of items[0]?.items || []) { if (isNonEmptyString(it?.id)) keys.push(it.id) }
  } else if (kind === 'shortcut-pack') {
    for (const it of items) { if (isNonEmptyString(it?.id)) keys.push(it.id) }
  }
  return keys
}

function overlapStats(root, kind, targetId, items) {
  const compareExisting = kind === 'wordbank' || kind === 'wordbook-pack' || kind === 'sample-book'
  const existing = compareExisting ? collectExistingWordKeys(root, targetId) : new Set()
  const keys = extractOverlapKeys(kind, items)
  if (!keys.length) return { againstExistingRatio: 0, internalDuplicates: 0 }
  let hits = 0
  let dups = 0
  const seen = new Set()
  for (const key of keys) {
    if (compareExisting && existing.has(key)) hits++
    if (seen.has(key)) dups++
    else seen.add(key)
  }
  const againstExistingRatio = compareExisting ? Number((hits / keys.length).toFixed(4)) : 0
  return { againstExistingRatio, internalDuplicates: dups }
}

function validateWordbookPackDraft(items, targetId) {
  const errors = []
  const warnings = []
  if (!Array.isArray(items) || items.length !== 1) {
    errors.push(issue('items', 'wordbook-pack 草稿 items 只允许 1 个元素（完整源包对象 items[0]）'))
    if (!Array.isArray(items) || items.length === 0) return { errors, warnings }
  }
  const pack = items[0]
  if (!pack || typeof pack !== 'object' || Array.isArray(pack)) {
    errors.push(issue('items[0]', '须为完整源包对象'))
    return { errors, warnings }
  }
  if (!isNonEmptyString(pack.id)) errors.push(issue('items[0].id', 'id 必填'))
  else {
    if (!PACK_ID_PATTERN.test(pack.id)) errors.push(issue('items[0].id', 'id 须为小写 slug（字母数字 -）'))
    if (pack.id !== targetId) errors.push(issue('items[0].id', `id (${pack.id}) 与 targetId (${targetId}) 不一致`))
  }
  if (!Number.isInteger(pack.version) || pack.version < 1) errors.push(issue('items[0].version', 'version 须为正整数'))
  if (!isNonEmptyString(pack.name)) errors.push(issue('items[0].name', 'name 必填'))
  if (!isNonEmptyString(pack.description)) errors.push(issue('items[0].description', 'description 必填'))
  if (typeof pack.sourceDate !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(pack.sourceDate) ||
    !Number.isFinite(Date.parse(`${pack.sourceDate}T00:00:00.000Z`))) {
    errors.push(issue('items[0].sourceDate', 'sourceDate 须为 YYYY-MM-DD'))
  }
  if (pack.schemaVersion !== 1) errors.push(issue('items[0].schemaVersion', 'schemaVersion 须为 1'))
  if (pack.type !== 'slowlyrecord-word-book') errors.push(issue('items[0].type', "type 须为 'slowlyrecord-word-book'"))
  if ('exportedAt' in pack) warnings.push(issue('items[0].exportedAt', '源包不写 exportedAt，生成 public JSON 时由 sourceDate 派生'))
  const book = pack.book
  if (!book || typeof book !== 'object' || Array.isArray(book)) {
    errors.push(issue('items[0].book', 'book 必填'))
    return { errors, warnings }
  }
  if (!isNonEmptyString(book.name)) errors.push(issue('items[0].book.name', 'book.name 必填'))
  if (!Array.isArray(book.chapters) || !book.chapters.length) {
    errors.push(issue('items[0].book.chapters', 'book.chapters 须为非空数组'))
    return { errors, warnings }
  }
  book.chapters.forEach((ch, ci) => {
    const cp = `items[0].book.chapters[${ci}]`
    if (!ch || typeof ch !== 'object' || Array.isArray(ch)) { errors.push(issue(cp, '章节须为对象')); return }
    if (!isNonEmptyString(ch.name)) errors.push(issue(`${cp}.name`, '章节 name 必填'))
    if (ch.order !== undefined && !Number.isFinite(ch.order)) errors.push(issue(`${cp}.order`, '章节 order 须为有限数字'))
    if (!Array.isArray(ch.pages) || !ch.pages.length) { errors.push(issue(`${cp}.pages`, '章节 pages 须为非空数组')); return }
    ch.pages.forEach((page, pi) => {
      const pp = `${cp}.pages[${pi}]`
      if (!page || typeof page !== 'object' || Array.isArray(page)) { errors.push(issue(pp, '页须为对象')); return }
      if (!isNonEmptyString(page.name)) errors.push(issue(`${pp}.name`, '页 name 必填'))
      if (page.order !== undefined && !Number.isFinite(page.order)) errors.push(issue(`${pp}.order`, '页 order 须为有限数字'))
      if (!ALLOWED_LANGUAGES.includes(page.language)) errors.push(issue(`${pp}.language`, `language 须为 ${ALLOWED_LANGUAGES.join('|')}`))
      if (!page.key || typeof page.key !== 'object' || Array.isArray(page.key)) errors.push(issue(`${pp}.key`, 'key 必填（含 type 与 value）'))
      else {
        if (!KEY_TYPES.includes(page.key.type)) errors.push(issue(`${pp}.key.type`, `key.type 须为 ${KEY_TYPES.join('|')}`))
        if (!isNonEmptyString(page.key.value)) errors.push(issue(`${pp}.key.value`, 'key.value 必填'))
      }
      if (!Array.isArray(page.words) || !page.words.length) errors.push(issue(`${pp}.words`, 'words 须为非空数组'))
      else page.words.forEach((w, wi) => {
        const wp = `${pp}.words[${wi}]`
        if (typeof w === 'string') { if (!w.trim()) errors.push(issue(wp, '词文本为空')) }
        else if (!w || typeof w !== 'object' || (!isNonEmptyString(w.text) && !isNonEmptyString(w.word))) {
          errors.push(issue(wp, '词条目须为字符串或含 text/word 的对象'))
        }
      })
    })
  })
  return { errors, warnings }
}

function validateKnowledgePackDraft(items, targetId) {
  const errors = []
  const warnings = []
  if (!Array.isArray(items) || items.length !== 1) {
    errors.push(issue('items', 'knowledge-pack 草稿 items 只允许 1 个元素（完整包对象 items[0]）'))
    if (!Array.isArray(items) || items.length === 0) return { errors, warnings }
  }
  const pack = items[0]
  if (!pack || typeof pack !== 'object' || Array.isArray(pack)) {
    errors.push(issue('items[0]', '须为完整知识包对象'))
    return { errors, warnings }
  }
  if (!isNonEmptyString(pack.id)) errors.push(issue('items[0].id', 'id 必填'))
  else {
    if (!PACK_ID_PATTERN.test(pack.id)) errors.push(issue('items[0].id', 'id 须为小写 slug（字母数字 -）'))
    if (pack.id !== targetId) errors.push(issue('items[0].id', `id (${pack.id}) 与 targetId (${targetId}) 不一致`))
  }
  if (!isNonEmptyString(pack.name)) errors.push(issue('items[0].name', 'name 必填'))
  if (!isNonEmptyString(pack.description)) errors.push(issue('items[0].description', 'description 必填'))
  if (pack.ordered !== undefined && typeof pack.ordered !== 'boolean') errors.push(issue('items[0].ordered', 'ordered 须为布尔'))
  if (pack.usableAsPeg !== undefined && typeof pack.usableAsPeg !== 'boolean') errors.push(issue('items[0].usableAsPeg', 'usableAsPeg 须为布尔'))
  if (!Array.isArray(pack.items) || !pack.items.length) {
    errors.push(issue('items[0].items', 'items 须为非空数组'))
    return { errors, warnings }
  }
  pack.items.forEach((it, i) => {
    const ip = `items[0].items[${i}]`
    if (!it || typeof it !== 'object' || Array.isArray(it)) { errors.push(issue(ip, '条目须为对象')); return }
    if (!isNonEmptyString(it.id)) errors.push(issue(`${ip}.id`, '条目 id 必填'))
    if (!isNonEmptyString(it.question)) errors.push(issue(`${ip}.question`, 'question 必填'))
    if (!isNonEmptyString(it.answer)) errors.push(issue(`${ip}.answer`, 'answer 必填'))
  })
  return { errors, warnings }
}

function validateSampleBookDraft(items) {
  const errors = []
  const warnings = []
  if (!Array.isArray(items) || !items.length) {
    errors.push(issue('items', 'sample-book 草稿 items 须为 1 本或多本书定义数组'))
    return { errors, warnings }
  }
  const seenIds = new Set()
  const seenNames = new Set()
  items.forEach((book, bi) => {
    const bp = `items[${bi}]`
    if (!book || typeof book !== 'object' || Array.isArray(book)) { errors.push(issue(bp, '书定义须为对象')); return }
    if (typeof book.id !== 'string' || !SAMPLE_BOOK_ID_PATTERN.test(book.id)) {
      errors.push(issue(`${bp}.id`, 'id 须匹配 ^[a-z0-9][a-z0-9_-]*$'))
    } else if (seenIds.has(book.id)) {
      errors.push(issue(`${bp}.id`, `书 id 重复: ${book.id}`))
    } else seenIds.add(book.id)
    if (!isNonEmptyString(book.name)) errors.push(issue(`${bp}.name`, 'name 必填'))
    else if (seenNames.has(book.name)) errors.push(issue(`${bp}.name`, `书 name 重复: ${book.name}`))
    else seenNames.add(book.name)
    if (book.desc !== undefined && !isNonEmptyString(book.desc)) errors.push(issue(`${bp}.desc`, 'desc 若提供须为非空字符串'))
    if (book.language !== undefined && !ALLOWED_LANGUAGES.includes(book.language)) {
      errors.push(issue(`${bp}.language`, `language 须为 ${ALLOWED_LANGUAGES.join('|')}`))
    }
    if (!Array.isArray(book.chapters) || !book.chapters.length) { errors.push(issue(`${bp}.chapters`, 'chapters 须为非空数组')); return }
    book.chapters.forEach((ch, ci) => {
      const cp = `${bp}.chapters[${ci}]`
      if (!ch || typeof ch !== 'object' || Array.isArray(ch)) { errors.push(issue(cp, '章节须为对象')); return }
      if (typeof ch.id !== 'string' || !SAMPLE_BOOK_ID_PATTERN.test(ch.id)) {
        errors.push(issue(`${cp}.id`, '章节 id 须匹配 ^[a-z0-9][a-z0-9_-]*$'))
      }
      if (!isNonEmptyString(ch.name)) errors.push(issue(`${cp}.name`, '章节 name 必填'))
      if (!Array.isArray(ch.pages) || !ch.pages.length) { errors.push(issue(`${cp}.pages`, '章节 pages 须为非空数组')); return }
      ch.pages.forEach((page, pi) => {
        const pp = `${cp}.pages[${pi}]`
        if (!page || typeof page !== 'object' || Array.isArray(page)) { errors.push(issue(pp, '页须为对象')); return }
        if (typeof page.keySlug !== 'string' || !SAMPLE_KEY_SLUG_PATTERN.test(page.keySlug)) {
          errors.push(issue(`${pp}.keySlug`, 'keySlug 须匹配 ^[a-z0-9_]+$'))
        }
        if (!isNonEmptyString(page.note)) errors.push(issue(`${pp}.note`, 'note 必填（非空）'))
        if (page.language !== undefined && !ALLOWED_LANGUAGES.includes(page.language)) {
          errors.push(issue(`${pp}.language`, `language 须为 ${ALLOWED_LANGUAGES.join('|')}`))
        }
        if (page.keyType !== undefined && !KEY_TYPES.includes(page.keyType)) {
          errors.push(issue(`${pp}.keyType`, `keyType 须为 ${KEY_TYPES.join('|')}`))
        }
        if (!Array.isArray(page.words)) { errors.push(issue(`${pp}.words`, 'words 须为数组')); return }
        if (page.words.length < 4) errors.push(issue(`${pp}.words`, `words 至少 4 个（当前 ${page.words.length}）`))
        page.words.forEach((w, wi) => {
          const wp = `${pp}.words[${wi}]`
          if (!w || typeof w !== 'object' || Array.isArray(w) || !isNonEmptyString(w.text)) {
            errors.push(issue(wp, '词条目须为含 text 的非空对象'))
          }
        })
      })
    })
  })
  return { errors, warnings }
}

function validateShortcutPackDraft(items) {
  const errors = []
  const warnings = []
  if (!Array.isArray(items)) {
    errors.push(issue('items', 'shortcut-pack 草稿须为条目数组'))
    return { errors, warnings }
  }
  if (items.length < SHORTCUT_MIN_ITEMS) {
    warnings.push(issue('items', `条目数 ${items.length} 少于建议下限 ${SHORTCUT_MIN_ITEMS}`))
  }
  if (items.length > SHORTCUT_MAX_ITEMS) {
    errors.push(issue('items', `条目数 ${items.length} 超过硬顶 ${SHORTCUT_MAX_ITEMS}`))
  }
  items.forEach((it, i) => {
    const ip = `items[${i}]`
    if (!it || typeof it !== 'object' || Array.isArray(it)) { errors.push(issue(ip, '条目须为对象')); return }
    for (const field of ['id', 'category', 'functionName', 'description']) {
      if (!isNonEmptyString(it[field])) errors.push(issue(`${ip}.${field}`, `${field} 必填`))
    }
    if (!Array.isArray(it.keys) || !it.keys.length || !it.keys.every(k => isNonEmptyString(k))) {
      errors.push(issue(`${ip}.keys`, 'keys 须为非空字符串数组'))
    }
    if (it.platform !== undefined && !SHORTCUT_PLATFORMS.includes(it.platform)) {
      errors.push(issue(`${ip}.platform`, `platform 仅允许 ${SHORTCUT_PLATFORMS.join('|')}（不接受 'windows'）`))
    }
  })
  return { errors, warnings }
}

/** 即将落盘/生成文件的序列化字节数：单包按 items[0]、sample-book/shortcut-pack 按整组 */
function promotedPayload(items, kind) {
  if (kind === 'wordbook-pack' || kind === 'knowledge-pack') return items.length ? items[0] : undefined
  return items
}

function promotedSerializedBytes(kind, items) {
  const payload = promotedPayload(items, kind)
  if (payload === undefined) return 0
  return Buffer.byteLength(JSON.stringify(payload, null, 2) + '\n', 'utf8')
}

/** 审阅卡 samples 精简投影：wordbank { word, explains }（各≤120 字符），其他 kind 每条 ≤200 字符 */
const clipText = (v, n) => (typeof v === 'string' ? v : v == null ? '' : JSON.stringify(v)).slice(0, n)
const clipPreview = (obj) => {
  const s = JSON.stringify(obj)
  if (s.length <= 200) return obj
  return s.slice(0, 200)
}

function samplePreviews(kind, items) {
  if (kind === 'wordbank') {
    return items.slice(0, 5).map(it => ({
      word: clipText(it?.word, 120),
      explains: clipText(Array.isArray(it?.explains) ? it.explains.join(';') : it?.explains, 120),
    }))
  }
  if (kind === 'wordbook-pack') {
    const pack = items[0] || {}
    const chapters = pack?.book?.chapters || []
    const pages = chapters.flatMap(ch => ch?.pages || [])
    const wordCount = pages.reduce((n, p) => n + (Array.isArray(p?.words) ? p.words.length : 0), 0)
    const words = pages.flatMap(p => (p?.words || []).map(wordTextOf)).filter(Boolean).slice(0, 3)
    return [clipPreview({ id: pack.id, name: clipText(pack.name, 40), book: clipText(pack?.book?.name, 40), chapters: chapters.length, pages: pages.length, words: wordCount, sampleWords: words.map(w => clipText(w, 40)) })]
  }
  if (kind === 'sample-book') {
    return items.slice(0, 5).map(book => {
      const chapters = Array.isArray(book?.chapters) ? book.chapters : []
      const pages = chapters.flatMap(ch => ch?.pages || [])
      const wordCount = pages.reduce((n, p) => n + (Array.isArray(p?.words) ? p.words.length : 0), 0)
      return clipPreview({ id: book?.id, name: clipText(book?.name, 40), chapters: chapters.length, pages: pages.length, words: wordCount })
    })
  }
  if (kind === 'knowledge-pack') {
    const pack = items[0] || {}
    const packItems = Array.isArray(pack?.items) ? pack.items : []
    return [clipPreview({ id: pack.id, name: clipText(pack.name, 40), itemCount: packItems.length, sampleQuestions: packItems.slice(0, 3).map(it => clipText(it?.question, 30)) })]
  }
  if (kind === 'shortcut-pack') {
    return items.slice(0, 5).map(it => clipPreview({ id: it?.id, category: clipText(it?.category, 20), functionName: clipText(it?.functionName, 30), keys: Array.isArray(it?.keys) ? it.keys.slice(0, 4).map(k => clipText(k, 12)) : [] }))
  }
  return []
}

/** 把审阅卡压到 ≤6KB：优先缩减 samples/warnings，再压缩 errors 文案与条数，保留核心字段 */
function fitCard(card) {
  const bytes = () => Buffer.byteLength(JSON.stringify(card), 'utf8')
  if (bytes() <= MAX_CARD_BYTES) return card
  const clipIssues = (list, n) => list.map(e => ({ ...e, message: clipText(e.message, n) }))
  if (card.errors.some(e => (e.message || '').length > 300)) card.errors = clipIssues(card.errors, 300)
  if (card.warnings.some(e => (e.message || '').length > 300)) card.warnings = clipIssues(card.warnings, 300)
  while (bytes() > MAX_CARD_BYTES && card.samples.length > 1) card.samples.pop()
  if (bytes() > MAX_CARD_BYTES) card.samples = []
  while (bytes() > MAX_CARD_BYTES && card.warnings.length > 5) card.warnings = card.warnings.slice(0, 5)
  while (bytes() > MAX_CARD_BYTES && card.warnings.length > 0) card.warnings.pop()
  while (bytes() > MAX_CARD_BYTES && card.errors.length > 10) card.errors = card.errors.slice(0, 10)
  while (bytes() > MAX_CARD_BYTES && card.errors.length > 5) card.errors = card.errors.slice(0, 5)
  if (bytes() > MAX_CARD_BYTES) card.errors = clipIssues(card.errors, 160)
  while (bytes() > MAX_CARD_BYTES && card.errors.length > 2) card.errors.pop()
  while (bytes() > MAX_CARD_BYTES && card.errors.length > 1) card.errors.pop()
  while (bytes() > MAX_CARD_BYTES && card.errors.length > 0) card.errors.pop()
  return card
}

/** 只读检查：审阅卡 ≤6KB */
export function check(args = {}, ctx = {}) {
  const root = ctx.rootDir || ROOT
  assertSafeSlug(args.batchId, 'batchId', 48)
  const dir = stagingDir(root, args.batchId)
  const manifest = readManifest(dir)
  if (!manifest) throw new ContentAuthorError('BATCH_NOT_FOUND', [issue('batchId', '批次不存在')])
  const { items, issues, draftHash, estimatedBytes } = assembleDraft(dir, manifest)
  const errors = [...issues]
  const warnings = []
  const fingerprints = auditLib.buildRestrictedFingerprints(ctx.restrictedRootDir || root)

  // 版权与禁用内容审计
  for (let i = 0; i < items.length; i++) {
    const it = items[i]
    const p = `items[${i}]`
    for (const hit of auditLib.checkForbiddenContent(JSON.stringify(it), `wordbanks/${manifest.targetId}.json`)) {
      errors.push(issue(p, `禁用内容命中: ${hit}`))
    }
    for (const text of auditLib.collectStrings(it)) {
      const hits = auditLib.checkRestrictedText(text, fingerprints)
      if (hits.length) { errors.push(issue(p, `受限内容指纹命中: ${hits[0]}`)); break }
    }
  }
  // 按 kind 的结构校验
  if (manifest.kind === 'wordbank') {
    for (const e of auditLib.validateDataFile(`wordbanks/${manifest.targetId}.json`, items)) {
      errors.push(issue('items', e))
    }
    const lang = manifest.provenance?.targetLanguage
    if (lang && !ALLOWED_LANGUAGES.includes(lang)) errors.push(issue('provenance.targetLanguage', '不支持的语言'))
  } else if (manifest.kind === 'wordbook-pack') {
    const r = validateWordbookPackDraft(items, manifest.targetId)
    errors.push(...r.errors); warnings.push(...r.warnings)
  } else if (manifest.kind === 'knowledge-pack') {
    const r = validateKnowledgePackDraft(items, manifest.targetId)
    errors.push(...r.errors); warnings.push(...r.warnings)
  } else if (manifest.kind === 'sample-book') {
    const r = validateSampleBookDraft(items)
    errors.push(...r.errors); warnings.push(...r.warnings)
  } else if (manifest.kind === 'shortcut-pack') {
    const r = validateShortcutPackDraft(items)
    errors.push(...r.errors); warnings.push(...r.warnings)
  }

  const overlaps = overlapStats(root, manifest.kind, manifest.targetId, items)
  if (overlaps.internalDuplicates > 0) errors.push(issue('items', `内部重复 ${overlaps.internalDuplicates} 条`))
  if (overlaps.againstExistingRatio > 0.3) warnings.push(issue('items', `与现有词库重叠率 ${overlaps.againstExistingRatio}`))

  // 交付层与体积预算
  const deliverySuggestion = manifest.kind === 'wordbank' && estimatedBytes <= L0_WORDBANK_MAX_BYTES && items.length <= L0_WORDBANK_MAX_ITEMS ? 'L0' : 'L1'
  const requestedDelivery = args.delivery || manifest.delivery
  const selectedDelivery = requestedDelivery || deliverySuggestion
  const maxFileBytes = maxBytesFor(manifest.kind, selectedDelivery)
  if (manifest.kind === 'wordbank') {
    const explicitL0 = requestedDelivery === 'L0'
    if (explicitL0 && (estimatedBytes > L0_WORDBANK_MAX_BYTES || items.length > L0_WORDBANK_MAX_ITEMS)) {
      errors.push(issue('estimatedBytes', `L0 预算超限：${estimatedBytes} 字节 / ${items.length} 条（上限 ${L0_WORDBANK_MAX_BYTES} 字节且 ≤${L0_WORDBANK_MAX_ITEMS} 条）`, 'BUDGET_EXCEEDED'))
    } else if (estimatedBytes > maxFileBytes) {
      errors.push(issue('estimatedBytes', `序列化 ${estimatedBytes} 字节超过所选交付层 ${selectedDelivery} 的 maxFileBytes（${maxFileBytes} 字节）`, 'BUDGET_EXCEEDED'))
    }
  } else {
    const serializedBytes = promotedSerializedBytes(manifest.kind, items)
    if (serializedBytes > maxFileBytes) {
      errors.push(issue('items', `${manifest.kind} 序列化 ${serializedBytes} 字节超过预算上限 ${maxFileBytes} 字节`, 'BUDGET_EXCEEDED'))
    }
  }

  const ok = errors.length === 0
  const card = {
    ok,
    kind: manifest.kind,
    targetId: manifest.targetId,
    deliverySuggestion,
    itemCount: items.length,
    estimatedBytes,
    budgets: { l0WordbankMaxBytes: L0_WORDBANK_MAX_BYTES, l0WordbankMaxItems: L0_WORDBANK_MAX_ITEMS, maxFileBytes },
    licenseSummary: {
      origin: manifest.provenance?.origin, license: manifest.provenance?.license,
      aiAssisted: manifest.provenance?.aiAssisted ?? false,
      humanReviewed: manifest.provenance?.humanReviewed ?? false,
      externalSources: (manifest.provenance?.externalSources || []).length,
    },
    overlapStats: overlaps,
    warnings: warnings.slice(0, 20),
    errors: errors.slice(0, 50),
    samples: samplePreviews(manifest.kind, items),
    draftHash,
  }
  return fitCard(card)
}

/** 目标路径只能由 kind + targetId 的内置映射产生，禁止参数传任意路径 */
function promoteTargetPath(root, kind, targetId, delivery, allowReplace) {
  let rel
  if (kind === 'wordbank') {
    rel = delivery === 'L0' ? `public/wordbanks/${targetId}.json` : `content-remote/wordbanks/${targetId}.json`
  } else if (kind === 'wordbook-pack') rel = `scripts/data/wordbook-packs/${targetId}.json`
  else if (kind === 'sample-book') rel = 'scripts/data/wordbook-samples-extra.json'
  else if (kind === 'knowledge-pack') rel = `public/knowledgebanks/${targetId}.json`
  else if (kind === 'shortcut-pack') rel = `public/shortcuts/${targetId}.json`
  else throw new ContentAuthorError('INVALID_KIND', [issue('kind', '未知 kind')])
  const full = path.resolve(root, rel)
  if (!full.startsWith(path.resolve(root) + path.sep)) {
    throw new ContentAuthorError('PATH_ESCAPE', [issue('targetId', '路径逃逸')])
  }
  if (fs.existsSync(full) && !allowReplace && kind !== 'sample-book') {
    throw new ContentAuthorError('SOURCE_EXISTS', [issue('targetId', `目标已存在 ${rel}，覆盖须加 --replace-source-json`),
      issue('hint', '覆盖后须重新出审阅卡并向人确认')])
  }
  return { rel, full }
}

/** sample-book 按 name 合并：同名替换、未提及保留、新书追加；已有文件非数组则拒绝覆盖 */
function mergeSampleBooks(full, rel, incoming) {
  let existing = []
  if (fs.existsSync(full)) {
    let parsed
    try { parsed = JSON.parse(fs.readFileSync(full, 'utf8')) } catch {
      throw new ContentAuthorError('TARGET_NOT_ARRAY', [issue(rel, '现有目标 JSON 解析失败，拒绝覆盖')])
    }
    if (!Array.isArray(parsed)) {
      throw new ContentAuthorError('TARGET_NOT_ARRAY', [issue(rel, '现有目标不是数组，拒绝覆盖')])
    }
    existing = parsed
  }
  const incomingByName = new Map(incoming.map(b => [b.name, b]))
  const existingNames = new Set(existing.map(b => b?.name))
  const merged = existing.map(b => (incomingByName.has(b?.name) ? incomingByName.get(b.name) : b))
  for (const b of incoming) {
    if (!existingNames.has(b.name)) merged.push(b)
  }
  return merged
}

/** 唯一正式晋升入口（CLI 调用；须 draftHash 一致 + --confirm-user-approved） */
export function promote(args = {}, ctx = {}) {
  const root = ctx.rootDir || ROOT
  assertSafeSlug(args.batchId, 'batchId', 48)
  if (typeof args.hash !== 'string' || !/^[0-9a-f]{64}$/i.test(args.hash)) {
    throw new ContentAuthorError('INVALID_HASH', [issue('hash', '须为 64 位 hex')])
  }
  if (args.confirmUserApproved !== true) {
    throw new ContentAuthorError('USER_APPROVAL_REQUIRED', [issue('confirmUserApproved', '须由人类在对话中明确同意后加 --confirm-user-approved')])
  }
  const dir = stagingDir(root, args.batchId)
  const manifest = readManifest(dir)
  if (!manifest) throw new ContentAuthorError('BATCH_NOT_FOUND', [issue('batchId', '批次不存在')])
  const card = check({ batchId: args.batchId }, ctx)
  if (card.draftHash !== args.hash.toLowerCase()) {
    throw new ContentAuthorError('DRAFT_HASH_CHANGED', [issue('hash', `draftHash 已变化: 期望 ${args.hash}，实际 ${card.draftHash}`)])
  }
  if (!card.ok) {
    throw new ContentAuthorError('CHECK_FAILED', card.errors.slice(0, 50))
  }
  const delivery = args.delivery || card.deliverySuggestion
  const { rel, full } = promoteTargetPath(root, manifest.kind, manifest.targetId, delivery, args.replaceSourceJson === true)
  const { items } = assembleDraft(dir, manifest)
  let payload
  let mergeInfo
  if (manifest.kind === 'wordbank' || manifest.kind === 'shortcut-pack') {
    payload = items
  } else if (manifest.kind === 'sample-book') {
    payload = mergeSampleBooks(full, rel, items)
    mergeInfo = { incomingBooks: items.length, totalBooks: payload.length }
  } else {
    payload = items[0]
  }
  const text = JSON.stringify(payload, null, 2) + '\n'
  const beforeBytes = fs.existsSync(full) ? fs.statSync(full).size : 0
  atomicWrite(full, text)
  return {
    ok: true, wrote: rel, items: items.length, ...(mergeInfo || {}), beforeBytes, afterBytes: Buffer.byteLength(text, 'utf8'),
    nextSteps: [
      manifest.kind === 'wordbank' ? '更新 src/utils/wordbank-service.ts 的 WordBankType/EXTENDED_WORDBANKS 与 wordbank-delivery.json'
        : '按模板提示运行对应生成脚本',
      '手工 Edit 需显式注册的 TS 清单并跑相关单测与内容合规门禁',
      '不自动 git commit/push、不跑 build:upx、不碰用户运行数据库',
    ],
  }
}

/** 统一错误封装：返回 { code, issues } */
export function toErrorPayload(e) {
  if (e && typeof e.code === 'string' && Array.isArray(e.issues)) {
    return { code: e.code, issues: e.issues.slice(0, 50) }
  }
  if (e instanceof ContentAuthorError) return { code: e.code, issues: e.issues }
  return { code: 'INTERNAL_ERROR', issues: [issue('$', String(e?.message || e))] }
}
