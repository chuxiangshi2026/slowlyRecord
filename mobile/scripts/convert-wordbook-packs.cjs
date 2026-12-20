#!/usr/bin/env node
/**
 * 学习页内容包 JSON → 移动端词集分包 TS。
 * 源文件只维护 public/wordbook-packs/；小程序不运行时请求 JSON。
 */
const fs = require('node:fs')
const path = require('node:path')

const ROOT = path.resolve(__dirname, '..', '..')
const SOURCE = path.join(ROOT, 'public', 'wordbook-packs')
const OUTPUT = path.join(ROOT, 'mobile', 'src', 'subPackages', 'pages-memory', 'word-book', 'content-packs')
const SAFE_FILE = /^[a-z0-9][a-z0-9-]*\.json$/
const SAFE_ID = /^[a-z0-9][a-z0-9-]*$/

const index = JSON.parse(fs.readFileSync(path.join(SOURCE, 'index.json'), 'utf8'))
if (!Array.isArray(index)) throw new Error('学习页内容包清单必须是数组')
fs.mkdirSync(OUTPUT, { recursive: true })

const entries = index.map(meta => {
  if (!SAFE_ID.test(String(meta.id || '')) || !SAFE_FILE.test(String(meta.file || ''))) {
    throw new Error('学习页内容包 ID 或文件名无效')
  }
  const file = JSON.parse(fs.readFileSync(path.join(SOURCE, meta.file), 'utf8'))
  if (file.schemaVersion !== 1 || file.type !== 'slowlyrecord-word-book' || !file.book || !Array.isArray(file.book.chapters)) {
    throw new Error(`${meta.file} 不是有效的学习页内容包`)
  }
  const body = JSON.stringify(file.book, null, 2)
  fs.writeFileSync(path.join(OUTPUT, `${meta.id}.ts`),
    `/** 由 public/wordbook-packs/${meta.file} 生成，请勿手改。 */\n` +
    `import type { WordBookContentPackBook } from '@/types/word-book'\n\n` +
    `const pack: WordBookContentPackBook = ${body}\n\nexport default pack\n`)
  return meta
})

const imports = entries.map(meta => `import ${meta.id.replace(/-/g, '_')} from './${meta.id}'`).join('\n')
const rows = entries.map(meta => {
  const variable = meta.id.replace(/-/g, '_')
  return `  { id: ${JSON.stringify(meta.id)}, version: ${Number(meta.version)}, name: ${JSON.stringify(meta.name)}, description: ${JSON.stringify(meta.description)}, file: ${JSON.stringify(meta.file)}, book: ${variable} },`
}).join('\n')
fs.writeFileSync(path.join(OUTPUT, 'index.ts'),
  `/** 由 mobile/scripts/convert-wordbook-packs.cjs 生成，请勿手改。 */\n` +
  `import type { WordBookContentPack } from '@/types/word-book'\n${imports}\n\n` +
  `export const WORDBOOK_CONTENT_PACKS: WordBookContentPack[] = [\n${rows}\n]\n`)
console.log(`converted ${entries.length} word-book content pack(s)`)
