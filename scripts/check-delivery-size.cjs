#!/usr/bin/env node
/**
 * 包体积分层门禁（阶段 1，计划 §9.3）。
 * 检查构建产物本地层裁剪、远程目录体积与内容约束、master public/ 兼容基线。
 */
const fs = require('node:fs')
const path = require('node:path')
const { ROOT } = require('./store-forbidden-lib.cjs')

const errors = []
const delivery = JSON.parse(fs.readFileSync(path.join(ROOT, 'src/constants/wordbank-delivery.json'), 'utf8'))
const catalog = JSON.parse(fs.readFileSync(path.join(ROOT, 'src/constants/remote-content-catalog.json'), 'utf8'))

// 商店构建（build:store）会剥离 plugin.json 的 development 字段，此时 dist 按 storeBundled 裁剪，跳过非商店 L0 断言
function isStoreDist() {
  const pluginJson = path.join(ROOT, 'dist', 'plugin.json')
  if (!fs.existsSync(pluginJson)) return false
  try {
    return !('development' in JSON.parse(fs.readFileSync(pluginJson, 'utf8')))
  } catch {
    return false
  }
}
const SKIP_NON_STORE_LAYER = isStoreDist() ? new Set(['dist']) : new Set()

// 1. 非商店产物 wordbanks/ 只含 bundled:true 文件
for (const outDir of ['dist', 'dist-web', 'dist-electron']) {
  const dir = path.join(ROOT, outDir, 'wordbanks')
  if (!fs.existsSync(dir)) continue
  const store = SKIP_NON_STORE_LAYER.has(outDir)
  for (const f of fs.readdirSync(dir)) {
    if (!f.endsWith('.json')) continue
    const id = f.replace(/\.json$/, '')
    if (store) {
      if (delivery.wordbanks[id]?.storeBundled !== true) {
        errors.push(`${outDir}/wordbanks/${f} -> 非 storeBundled:true 文件不应出现在商店本地层`)
      }
    } else if (delivery.wordbanks[id]?.bundled !== true) {
      errors.push(`${outDir}/wordbanks/${f} -> 非 bundled:true 文件不应出现在非商店本地层`)
    }
  }
}

// 2. 远程目录两端副本 ≤50KB 且不含词条正文
for (const rel of ['src/constants/remote-content-catalog.json', 'mobile/src/data/remote-content-catalog.json']) {
  const p = path.join(ROOT, rel)
  const buf = fs.readFileSync(p)
  if (buf.byteLength > 50 * 1024) errors.push(`${rel} 超过 50KB`)
  const data = JSON.parse(buf.toString('utf8'))
  for (const item of data.items || []) {
    if ('words' in item || 'explains' in item || 'items' in item) {
      errors.push(`${rel} 条目 ${item.id} 携带词条正文`)
    }
  }
}

// 3. storeBundled 不变量：原 32 项商店本地基线必须全部保留，且只允许新增 3 个场景库
//    （travel/medical/workplace）；storeRemoteEnabled=false 过渡期总数允许 32–35
const STORE_BUNDLED_BASELINE_IDS = [
  'zhongkao', 'gaokao', 'cet4', 'cet6', 'bec', 'gmat', 'gre', 'ielts',
  'kaogong', 'kaoyan', 'level4', 'level8', 'sat', 'toefl', 'ielts-topics', 'toefl-academic', 'zsb',
  'roots', 'phrasal-verbs', 'collocations', 'idioms', 'common-phrases', 'sentence-patterns',
  'jlpt-n5', 'jlpt-n4', 'jlpt-n3', 'ru-a1', 'ru-a2', 'es-a1', 'es-a2', 'fr-a1', 'fr-a2',
]
const STORE_BUNDLED_ALLOWED_EXTRA = ['travel-scenarios', 'medical-scenarios', 'workplace-communication']
if (delivery.storeRemoteEnabled === false) {
  const storeBundled = Object.entries(delivery.wordbanks)
    .filter(([, cfg]) => cfg.storeBundled === true).map(([id]) => id)
  const storeSet = new Set(storeBundled)
  for (const id of STORE_BUNDLED_BASELINE_IDS) {
    if (!storeSet.has(id)) errors.push(`storeBundled 基线项 ${id} 丢失（原 32 项商店本地库必须保留）`)
  }
  for (const id of storeBundled) {
    if (!STORE_BUNDLED_BASELINE_IDS.includes(id) && !STORE_BUNDLED_ALLOWED_EXTRA.includes(id)) {
      errors.push(`storeBundled 出现未批准的新增项 ${id}（仅允许 ${STORE_BUNDLED_ALLOWED_EXTRA.join(', ')}）`)
    }
  }
  if (storeBundled.length < STORE_BUNDLED_BASELINE_IDS.length || storeBundled.length > STORE_BUNDLED_BASELINE_IDS.length + STORE_BUNDLED_ALLOWED_EXTRA.length) {
    errors.push(`storeRemoteEnabled=false 时 storeBundled 应为 32–35 项，实际 ${storeBundled.length}`)
  }
}

// 4. master public/wordbanks 原有 61 个文件不删（保护旧客户端兼容）
const PUBLIC_WORDBANK_BASELINE_JSON = [
  'bec.json', 'cet4.json', 'cet6.json', 'collocations.json', 'common-phrases.json',
  'dev-debugging.json', 'dev-discussion.json', 'dev-phrases.json', 'dev-reading.json', 'dev-status.json',
  'dining.json', 'es-a1.json', 'es-a2.json', 'es-collocations.json', 'es-common-phrases.json',
  'es-sentences.json', 'fr-a1.json', 'fr-a2.json', 'fr-collocations.json', 'fr-common-phrases.json',
  'fr-sentences.json', 'gaokao.json', 'gmat.json', 'gre.json', 'idioms.json',
  'ielts-topics.json', 'ielts.json', 'ja-collocations.json', 'ja-common-phrases.json', 'ja-sentences.json',
  'jlpt-n3.json', 'jlpt-n4.json', 'jlpt-n5.json', 'kaogong.json', 'kaoyan.json',
  'level4.json', 'level8.json', 'oral-advanced.json', 'oral-basic.json', 'oral-intermediate.json',
  'phrasal-verbs.json', 'ru-a1.json', 'ru-a2.json', 'ru-collocations.json', 'ru-common-phrases.json',
  'ru-sentences.json', 'sat.json', 'sentence-patterns.json', 'shopping.json', 'spoken-elision-1.json',
  'spoken-liaison-1.json', 'spoken-reactions-1.json', 'spoken-reactions-2.json', 'spoken-reductions-1.json',
  'spoken-reductions-2.json', 'tech-vocab.json', 'toefl-academic.json', 'toefl.json', 'transport.json',
  'zhongkao.json', 'zsb.json',
]
const pubDir = path.join(ROOT, 'public', 'wordbanks')
const pubFiles = fs.readdirSync(pubDir).filter(f => f.endsWith('.json'))
if (pubFiles.length < PUBLIC_WORDBANK_BASELINE_JSON.length) {
  errors.push(`public/wordbanks 文件数 ${pubFiles.length} 少于原有 61 个基线（旧客户端兼容基线被破坏）`)
}
for (const name of PUBLIC_WORDBANK_BASELINE_JSON) {
  if (!pubFiles.includes(name)) errors.push(`public/wordbanks/${name} 源文件缺失（旧客户端兼容基线被破坏）`)
}
const deliveryBundledJsonIds = Object.entries(delivery.wordbanks)
  .filter(([id, cfg]) => cfg.bundled === true && id !== 'roots')
  .map(([id]) => `${id}.json`)
for (const id of deliveryBundledJsonIds) {
  if (!pubFiles.includes(id)) errors.push(`public/wordbanks/${id} 源文件缺失（旧客户端兼容基线被破坏）`)
}

// 5. content-remote/ 下的远程专用（bundled:false）词库文件名与 SHA 不得出现在构建产物里
//    存量 L0 过渡期同一 id 可能同时留在 public/ 与 content-remote/（构建产物按 bundled 裁剪），
//    仅对 bundled !== true 的远程条目做「不得随包分发」终态断言
const remoteDir = path.join(ROOT, 'content-remote', 'wordbanks')
if (fs.existsSync(remoteDir)) {
  const remoteNames = fs.readdirSync(remoteDir).filter(f => f.endsWith('.json'))
    .filter(f => delivery.wordbanks[f.replace(/\.json$/, '')]?.bundled !== true)
  const outDirs = ['dist', 'dist-web', 'dist-electron']
    .filter(d => !SKIP_NON_STORE_LAYER.has(d))
    .map(d => path.join(ROOT, d, 'wordbanks'))
    .filter(d => fs.existsSync(d))
  for (const name of remoteNames) {
    for (const dir of outDirs) {
      if (fs.existsSync(path.join(dir, name))) errors.push(`${path.relative(ROOT, dir)}/${name} 远程词库不应随包本地分发`)
    }
  }
}

console.log(`[delivery-size] 目录项 ${Object.keys(delivery.wordbanks).length}，远程目录项 ${(catalog.items || []).length}${SKIP_NON_STORE_LAYER.has('dist') ? '，dist 为商店构建（跳过非商店 L0 断言）' : ''}`)
if (errors.length) {
  console.error('[delivery-size] 未通过：')
  for (const e of errors) console.error(`  - ${e}`)
  process.exit(1)
}
console.log('[delivery-size] 通过：本地层裁剪、远程目录体积与 master 兼容基线均符合')
