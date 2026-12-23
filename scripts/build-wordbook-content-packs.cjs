#!/usr/bin/env node
/**
 * 学习页内容包生成器（M1-Lite，计划 §6.2）。
 * 源：scripts/data/wordbook-packs/<id>.json（含 meta：id/version/name/description/sourceDate + 词集正文）
 * 产物：public/wordbook-packs/<id>.json 与 index.json
 * 之后由 mobile/scripts/convert-wordbook-packs.cjs（npm run gen:wordbook-packs）生成移动端分包 TS。
 *
 * 断言：单包源 JSON ≤40KB；不手改 public/wordbook-packs 生成物；导出 exportedAt 由 sourceDate 派生。
 */
const fs = require('node:fs')
const path = require('node:path')

const ROOT = path.resolve(__dirname, '..')
const SOURCE_DIR = path.join(ROOT, 'scripts/data/wordbook-packs')
const OUTPUT_DIR = path.join(ROOT, 'public/wordbook-packs')
const MAX_SOURCE_BYTES = 40 * 1024
const SAFE_ID = /^[a-z0-9][a-z0-9-]*$/
const SAFE_DATE = /^\d{4}-\d{2}-\d{2}$/

function fail(message) {
  console.error(`[build-wordbook-content-packs] ${message}`)
  process.exit(1)
}

if (!fs.existsSync(SOURCE_DIR)) fail(`缺少源目录 ${SOURCE_DIR}`)
const sourceFiles = fs.readdirSync(SOURCE_DIR).filter(name => name.endsWith('.json')).sort()
if (sourceFiles.length === 0) fail('源目录里没有学习页内容包')

const metas = []
for (const file of sourceFiles) {
  const full = path.join(SOURCE_DIR, file)
  const size = fs.statSync(full).size
  if (size > MAX_SOURCE_BYTES) fail(`${file} 源文件 ${size} 字节超过 40KB 单包预算`)
  const source = JSON.parse(fs.readFileSync(full, 'utf8'))
  const id = String(source.id || '')
  if (!SAFE_ID.test(id)) fail(`${file} id 无效`)
  if (`${id}.json` !== file) fail(`${file} 文件名必须与 id 一致（应为 ${id}.json）`)
  if (!Number.isInteger(source.version) || source.version < 1) fail(`${file} version 无效`)
  if (!source.name || !source.description) fail(`${file} 缺少 name 或 description`)
  if (!SAFE_DATE.test(String(source.sourceDate || ''))) fail(`${file} sourceDate 必须为 YYYY-MM-DD`)
  if (source.schemaVersion !== 1 || source.type !== 'slowlyrecord-word-book' || !source.book || !Array.isArray(source.book.chapters)) {
    fail(`${file} 不是有效的学习页内容包源`)
  }
  const exportedAt = Date.parse(`${source.sourceDate}T00:00:00.000Z`)
  if (!Number.isFinite(exportedAt)) fail(`${file} sourceDate 无法解析`)

  const exported = {
    schemaVersion: 1,
    type: 'slowlyrecord-word-book',
    exportedAt,
    book: source.book,
  }
  fs.mkdirSync(OUTPUT_DIR, { recursive: true })
  fs.writeFileSync(path.join(OUTPUT_DIR, `${id}.json`), JSON.stringify(exported, null, 2) + '\n')
  metas.push({
    id,
    version: source.version,
    name: source.name,
    description: source.description,
    file: `${id}.json`,
  })
}

// 清理已从源移除的旧生成文件（只删本目录内匹配 id 的 json；不删 index.json）
const keep = new Set(metas.map(m => m.file))
for (const file of fs.readdirSync(OUTPUT_DIR)) {
  if (file.endsWith('.json') && file !== 'index.json' && !keep.has(file)) {
    fs.unlinkSync(path.join(OUTPUT_DIR, file))
  }
}
metas.sort((a, b) => a.id.localeCompare(b.id))
fs.writeFileSync(path.join(OUTPUT_DIR, 'index.json'), JSON.stringify(metas, null, 2) + '\n')
console.log(`[build-wordbook-content-packs] ${metas.length} 个内容包 → public/wordbook-packs/（index.json 已更新）`)
