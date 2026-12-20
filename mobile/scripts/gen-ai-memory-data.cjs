/**
 * 生成小程序 AI 记忆 SKILL 的只读知识目录与本地助记预设。
 *
 * 源数据：
 * - public/knowledgebanks/*.json（双端共用知识包）
 * - mobile/src/utils/letter-preset.ts / number-memory-preset.ts
 * 产物：
 * - mobile/ai-skill/poetry/skill/data/knowledge-index.js（生成文件，勿手改）
 * - mobile/ai-skill/poetry/skill/data/memory-presets.js（生成文件，勿手改）
 *
 * 用法：node mobile/scripts/gen-ai-memory-data.cjs
 */
const fs = require('fs')
const path = require('path')
const esbuild = require('esbuild')

const ROOT = path.join(__dirname, '..', '..')
const PACK_DIR = path.join(ROOT, 'public/knowledgebanks')
const OUT_DIR = path.join(ROOT, 'mobile/ai-skill/poetry/skill/data')
const KNOWLEDGE_FILE = path.join(OUT_DIR, 'knowledge-index.js')
const PRESETS_FILE = path.join(OUT_DIR, 'memory-presets.js')
const KNOWLEDGE_STATIC_PREFIX = '/subPackages/pages-knowledge/static/'

function pegImageSrc(image) {
  if (!image) return ''
  if (/^https?:\/\//.test(image) || image.startsWith('data:')) return image
  const trimmed = image.replace(/^\/+/, '')
  if (trimmed.startsWith('static/')) return `/${trimmed}`
  return KNOWLEDGE_STATIC_PREFIX + trimmed
}

function isRenderableImage(url) {
  return url.startsWith('data:') || /^https?:\/\//.test(url) || url.startsWith('/')
}

function fail(message) {
  console.error(`[ai-memory-data] ${message}`)
  process.exit(1)
}

function loadTsModule(filePath) {
  const source = fs.readFileSync(filePath, 'utf8')
  const { code } = esbuild.transformSync(source, { loader: 'ts', format: 'cjs', target: 'node16' })
  const mod = { exports: {} }
  new Function('module', 'exports', code)(mod, mod.exports)
  return mod.exports
}

function buildKnowledgeIndex() {
  if (!fs.existsSync(PACK_DIR)) fail(`未找到知识包目录：${PACK_DIR}`)
  const files = fs.readdirSync(PACK_DIR).filter(name => name.endsWith('.json')).sort()
  const packIds = new Set()
  const itemIds = new Set()
  const packs = []

  for (const file of files) {
    const raw = JSON.parse(fs.readFileSync(path.join(PACK_DIR, file), 'utf8'))
    if (!raw || !raw.id || !raw.name) fail(`${file} 缺少 id/name`)
    if (packIds.has(raw.id)) fail(`重复知识包 ID：${raw.id}`)
    packIds.add(raw.id)
    if (!Array.isArray(raw.items) || raw.items.length === 0) fail(`${raw.id} 没有条目`)

    const items = raw.items.map((item, index) => {
      if (!item || !item.id) fail(`${raw.id} 第 ${index + 1} 条缺少 ID`)
      if (itemIds.has(item.id)) fail(`重复条目 ID：${item.id}`)
      itemIds.add(item.id)
      const question = String(item.question || '').trim()
      const answer = String(item.answer || '').trim()
      if (!question || !answer) fail(`${item.id} 题答为空`)
      const rawImageUrl = typeof item.imageUrl === 'string' ? item.imageUrl : ''
      const pegEmoji = rawImageUrl && !isRenderableImage(rawImageUrl) ? rawImageUrl : undefined
      const pegImageUrl = item.image
        ? pegImageSrc(String(item.image))
        : rawImageUrl && isRenderableImage(rawImageUrl) ? rawImageUrl : undefined

      const entry = { id: item.id, question, answer }
      if (item.order != null) entry.order = item.order
      if (Array.isArray(item.alternates) && item.alternates.length) entry.alternates = [...item.alternates]
      if (item.image) entry.image = String(item.image)
      if (rawImageUrl) entry.imageUrl = rawImageUrl
      if (pegImageUrl) entry.pegImageUrl = pegImageUrl
      if (pegEmoji) entry.pegEmoji = pegEmoji
      return entry
    })

    const pack = {
      id: raw.id,
      name: raw.name,
      description: raw.description || '',
      ordered: Boolean(raw.ordered),
      usableAsPeg: Boolean(raw.usableAsPeg),
      category: raw.category || '',
      items,
    }
    if (raw.version != null) pack.version = raw.version
    packs.push(pack)
  }

  const payload = `// 由 mobile/scripts/gen-ai-memory-data.cjs 生成，请勿手改。
// 源：public/knowledgebanks/*.json
module.exports = ${JSON.stringify(packs)}
`
  return { payload, packCount: packs.length, itemCount: itemIds.size }
}

function buildPresets() {
  const letterModule = loadTsModule(path.join(ROOT, 'mobile/src/utils/letter-preset.ts'))
  const numberModule = loadTsModule(path.join(ROOT, 'mobile/src/utils/number-memory-preset.ts'))

  const allLetters = [
    ...(letterModule.LETTER_PRESETS || []),
    ...(letterModule.COMBO_PRESETS || []),
  ]
  const letters = {}
  for (const preset of allLetters) {
    const first = preset?.suggestions?.[0]
    if (preset?.letter && first) {
      letters[preset.letter] = { name: first.name || '', emoji: first.emoji || '' }
    }
  }
  const combos = Object.keys(letters).filter(key => key.length > 1)
  const numbers = numberModule.DEFAULT_PEG_SUGGESTIONS || {}
  if (Object.keys(letters).length === 0) fail('字母预设为空')
  if (Object.keys(numbers).length === 0) fail('数字桩预设为空')

  const payload = `// 由 mobile/scripts/gen-ai-memory-data.cjs 生成，请勿手改。
// 源：mobile/src/utils/letter-preset.ts / number-memory-preset.ts
module.exports = ${JSON.stringify({ letters, combos, numbers })}
`
  return { payload, letterCount: Object.keys(letters).length, numberCount: Object.keys(numbers).length }
}

function main() {
  const knowledge = buildKnowledgeIndex()
  if (Buffer.byteLength(knowledge.payload) > 700 * 1024) {
    fail(`知识目录过大：${Buffer.byteLength(knowledge.payload)} 字节`)
  }
  const presets = buildPresets()

  fs.mkdirSync(OUT_DIR, { recursive: true })
  fs.writeFileSync(KNOWLEDGE_FILE, knowledge.payload)
  fs.writeFileSync(PRESETS_FILE, presets.payload)
  console.log(`知识目录生成完成：${knowledge.packCount} 包 / ${knowledge.itemCount} 条，${(Buffer.byteLength(knowledge.payload) / 1024).toFixed(1)}KB`)
  console.log(`助记预设生成完成：${presets.letterCount} 字母映射 / ${presets.numberCount} 数字桩`)
  console.log(`输出：${path.relative(ROOT, KNOWLEDGE_FILE)}`)
  console.log(`输出：${path.relative(ROOT, PRESETS_FILE)}`)
}

main()
