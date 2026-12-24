#!/usr/bin/env node
/**
 * L1 远程词库发布准备工具（计划 §3.4）。
 *
 * 在「数据提交 D 已推送」之后运行：本地计算每个目标 JSON 的 bytes / sha256 / wordCount，
 * 校验 licenses/datasets 溯源记录，逐一实测 jsDelivr 主域与镜像在
 * https://cdn.jsdelivr.net/gh/chuxiangshi2026/slowlyRecord@<commit>/<file>
 * 返回 HTTP 200 且 bytes、sha256、JSON 数组长度与本地完全一致，全部通过后才 upsert
 * src/constants/remote-content-catalog.json（并调用 sync-remote-content-catalog.cjs 同步移动端副本）。
 *
 * 用法：
 *   node scripts/prepare-remote-release.mjs --commit <40位hex> [--ids id1,id2,...] [--files path1.json,path2.json]
 *        [--map id=relpath,...] [--stock] [--dry-run] [--timeout-ms 60000]
 *
 * - 默认目标 content-remote/wordbanks/<id>.json；--stock 时 public/wordbanks/<id>.json
 * - --map 用于文件名与目录 id 不一致的扩充库（如 collocations-plus=content-remote/wordbanks/collocations.json）
 * - 未传 --ids / --files 时处理 content-remote/wordbanks/ 下全部 .json
 * - 任一文件缺溯源、CDN 未验证通过或 hash 不一致直接报错退出，不写目录
 */
import fs from 'node:fs'
import path from 'node:path'
import crypto from 'node:crypto'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { createRequire } from 'node:module'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const DEFAULT_ROOT = path.resolve(__dirname, '..')
const require = createRequire(import.meta.url)

const JSDELIVR_HOST = 'https://cdn.jsdelivr.net'
const MIRROR_HOSTS = ['https://fastly.jsdelivr.net', 'https://jsd.onmicrosoft.cn']
const ALLOWED_PREFIXES = ['content-remote/wordbanks/', 'public/wordbanks/']
const DEFAULT_TIMEOUT_MS = 60_000
const DEFAULT_CONCURRENCY = 4

function sha256Hex(buffer) {
  return crypto.createHash('sha256').update(buffer).digest('hex')
}

function fail(message) {
  const err = new Error(message)
  err.code = 'PREPARE_REMOTE_RELEASE_FAILED'
  throw err
}

/** 从 wordbank-service.ts 的展示元数据条目提取 id/name/language */
function loadWordbankMetadata(rootDir) {
  const servicePath = path.join(rootDir, 'src', 'utils', 'wordbank-service.ts')
  if (!fs.existsSync(servicePath)) fail(`未找到词库元数据文件: ${servicePath}`)
  const source = fs.readFileSync(servicePath, 'utf8')
  const map = new Map()
  const re = /\{\s*id:\s*'([^']+)',\s*name:\s*'((?:[^'\\]|\\.)*)',\s*description:\s*'((?:[^'\\]|\\.)*)',\s*wordCount:\s*(\d+),\s*language:\s*'([^']+)'/g
  for (const m of source.matchAll(re)) {
    const [, id, name, description, wordCount, language] = m
    map.set(id, {
      id,
      name: name.replace(/\\'/g, "'"),
      description: description.replace(/\\'/g, "'"),
      wordCount: Number(wordCount),
      language,
    })
  }
  return map
}

function loadLicenseRecords(rootDir) {
  const dir = path.join(rootDir, 'licenses', 'datasets')
  if (!fs.existsSync(dir)) return []
  return fs.readdirSync(dir).filter((f) => f.endsWith('.json')).map((f) => {
    const rec = JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8'))
    rec._recordFile = `licenses/datasets/${f}`
    return rec
  })
}

/** 找到覆盖该相对路径且通过合规校验的溯源记录 */
function findLicenseRecord(relFile, records, validateLicenseRecord) {
  const hits = records.filter((rec) => Array.isArray(rec.files) && rec.files.includes(relFile))
  if (hits.length === 0) fail(`缺少溯源记录: ${relFile}（licenses/datasets/*.json 的 files 须包含该路径）`)
  if (hits.length > 1) fail(`溯源记录重复覆盖 ${relFile}: ${hits.map((r) => r.id || r._recordFile).join(', ')}`)
  const rec = hits[0]
  const errors = validateLicenseRecord(rec)
  if (errors.length) fail(`溯源记录不合规（${rec.id || rec._recordFile}）: ${errors.join('; ')}`)
  return rec
}

function normalizeTargetPaths(options, rootDir) {
  if (options.files && options.files.length) {
    if (options.ids && options.ids.length) fail('--files 与 --ids 不能同时使用')
    return options.files.map((f) => {
      const rel = String(f).replace(/\\/g, '/')
      if (rel.includes('..') || !ALLOWED_PREFIXES.some((p) => rel.startsWith(p))) {
        fail(`非法目标路径: ${rel}（仅允许 content-remote/wordbanks/ 或 public/wordbanks/ 前缀，且不含 ..）`)
      }
      if (!rel.endsWith('.json')) fail(`目标必须是 .json 文件: ${rel}`)
      return rel
    })
  }
  if (options.ids && options.ids.length) {
    return options.ids.map((id) => {
      const clean = String(id).trim()
      if (!/^[a-z0-9][a-z0-9-]*$/i.test(clean)) fail(`非法词库 id: ${id}`)
      return `${options.stock ? 'public/wordbanks' : 'content-remote/wordbanks'}/${clean}.json`
    })
  }
  const dir = path.join(rootDir, 'content-remote', 'wordbanks')
  if (!fs.existsSync(dir)) fail(`默认目标目录不存在: ${dir}`)
  const files = fs.readdirSync(dir).filter((f) => f.endsWith('.json')).sort()
    .map((f) => `content-remote/wordbanks/${f}`)
  if (files.length === 0) fail('content-remote/wordbanks/ 下没有 .json 文件')
  return files
}

function buildTarget(rootDir, relFile, commit, metadata, delivery, idOverride) {
  const abs = path.join(rootDir, relFile)
  if (!fs.existsSync(abs)) fail(`本地数据文件不存在: ${relFile}`)
  const buffer = fs.readFileSync(abs)
  let data
  try {
    data = JSON.parse(buffer.toString('utf8'))
  } catch (e) {
    fail(`${relFile} JSON 解析失败: ${e.message}`)
  }
  if (!Array.isArray(data)) fail(`${relFile} 顶层必须是数组`)
  if (data.length === 0) fail(`${relFile} 词条数组为空`)
  const fileName = path.posix.basename(relFile)
  const id = idOverride || fileName.replace(/\.json$/, '')
  const meta = metadata.get(id)
  if (!meta) fail(`wordbank-service.ts 缺少 ${id} 的展示元数据（id/name/description/wordCount/language）`)
  const category = delivery.wordbanks[id]?.category || 'other'
  return {
    id,
    file: relFile,
    absPath: abs,
    bytes: buffer.byteLength,
    sha256: sha256Hex(buffer),
    wordCount: data.length,
    name: meta.name,
    language: meta.language,
    category,
    metadataWordCount: meta.wordCount,
    commit,
    url: `${JSDELIVR_HOST}/gh/chuxiangshi2026/slowlyRecord@${commit}/${relFile}`,
  }
}

function remoteUrlVariants(url) {
  return [url, ...MIRROR_HOSTS.map((h) => h + url.slice(JSDELIVR_HOST.length))]
}

/**
 * 实测单个目标：依次尝试主域与镜像，要求 HTTP 200、bytes 与 sha256 完全一致、
 * JSON 数组长度等于本地 wordCount。任一镜像通过即成功；全部失败抛出错误。
 */
async function verifyTargetOnCdn(target, options) {
  const fetchImpl = options.fetchImpl || globalThis.fetch
  if (typeof fetchImpl !== 'function') fail('当前运行环境没有全局 fetch（需要 Node 18+）')
  const timeoutMs = options.timeoutMs ?? DEFAULT_TIMEOUT_MS
  const urls = remoteUrlVariants(target.url)
  const errors = []

  for (const url of urls) {
    let res
    try {
      const signal = typeof AbortSignal !== 'undefined' && typeof AbortSignal.timeout === 'function'
        ? AbortSignal.timeout(timeoutMs)
        : undefined
      res = await fetchImpl(url, { method: 'GET', signal })
    } catch (e) {
      errors.push(`${url} -> 请求失败: ${e?.message || e}`)
      continue
    }
    if (!res || res.status !== 200 || res.ok === false) {
      errors.push(`${url} -> HTTP ${res?.status}`)
      continue
    }
    let buf
    try {
      buf = Buffer.from(await res.arrayBuffer())
    } catch (e) {
      errors.push(`${url} -> 读取响应体失败: ${e?.message || e}`)
      continue
    }
    if (buf.byteLength !== target.bytes) {
      errors.push(`${url} -> 字节数不符（本地 ${target.bytes}，远端 ${buf.byteLength}）`)
      continue
    }
    const remoteSha = sha256Hex(buf)
    if (remoteSha !== target.sha256) {
      errors.push(`${url} -> SHA-256 不符（本地 ${target.sha256}，远端 ${remoteSha}）`)
      continue
    }
    let parsed
    try {
      parsed = JSON.parse(buf.toString('utf8'))
    } catch (e) {
      errors.push(`${url} -> 远端 JSON 解析失败: ${e.message}`)
      continue
    }
    if (!Array.isArray(parsed) || parsed.length !== target.wordCount) {
      errors.push(`${url} -> 远端词条数不符（本地 ${target.wordCount}，远端 ${Array.isArray(parsed) ? parsed.length : '非数组'}）`)
      continue
    }
    return { url, sha256: remoteSha, bytes: buf.byteLength }
  }
  fail(`CDN 实测未通过: ${target.file}\n  - ${errors.join('\n  - ')}`)
}

async function mapWithConcurrency(items, limit, fn) {
  const results = new Array(items.length)
  let next = 0
  const workers = Array.from({ length: Math.min(limit, items.length) }, async () => {
    while (true) {
      const i = next++
      if (i >= items.length) return
      results[i] = await fn(items[i], i)
    }
  })
  await Promise.all(workers)
  return results
}

function buildCatalogItem(target, licenseId) {
  return {
    id: target.id,
    kind: 'wordbank',
    name: target.name,
    language: target.language,
    category: target.category,
    version: 1,
    file: target.file,
    wordCount: target.wordCount,
    bytes: target.bytes,
    sha256: target.sha256,
    dataCommit: target.commit,
    licenseId,
    storeRemoteApproved: false,
  }
}

/**
 * 可测试主入口：所有参数可选，默认读取仓库根。
 * @param {{
 *   rootDir?: string, commit?: string, ids?: string[], files?: string[], stock?: boolean,
 *   dryRun?: boolean, timeoutMs?: number, concurrency?: number,
 *   fetchImpl?: typeof fetch, syncCatalog?: boolean, silent?: boolean,
 *   log?: (msg: string) => void,
 * }} options
 */
export async function prepareRemoteRelease(options = {}) {
  const rootDir = options.rootDir ? path.resolve(options.rootDir) : DEFAULT_ROOT
  const log = options.log || ((msg) => console.log(msg))
  const commit = String(options.commit || '').toLowerCase()
  if (!/^[0-9a-f]{40}$/.test(commit)) {
    fail('--commit 必须提供 40 位十六进制数据提交 SHA（小写/大写均可）')
  }

  const { validateLicenseRecord } = require(path.join(rootDir, 'scripts', 'content-audit-lib.cjs'))
  const deliveryPath = path.join(rootDir, 'src', 'constants', 'wordbank-delivery.json')
  const delivery = fs.existsSync(deliveryPath)
    ? JSON.parse(fs.readFileSync(deliveryPath, 'utf8'))
    : { wordbanks: {} }
  const metadata = loadWordbankMetadata(rootDir)
  const licenseRecords = loadLicenseRecords(rootDir)

  const idOverrides = new Map()
  for (const entry of options.maps || []) {
    const raw = typeof entry === 'string' ? entry : `${entry?.id}=${entry?.file}`
    const eq = raw.indexOf('=')
    if (eq <= 0 || eq === raw.length - 1) fail(`--map 格式应为 id=relpath: ${raw}`)
    const id = raw.slice(0, eq).trim()
    const rel = raw.slice(eq + 1).trim().replace(/\\/g, '/')
    if (!/^[a-z0-9][a-z0-9-]*$/i.test(id)) fail(`非法词库 id: ${id}`)
    if (rel.includes('..') || !ALLOWED_PREFIXES.some((p) => rel.startsWith(p)) || !rel.endsWith('.json')) {
      fail(`--map 目标路径非法: ${rel}`)
    }
    if (idOverrides.has(rel)) fail(`--map 重复映射同一文件: ${rel}`)
    idOverrides.set(rel, id)
  }
  const mappedFiles = [...idOverrides.keys()]
  const files = options.files && options.files.length
    ? normalizeTargetPaths(options, rootDir)
    : [...new Set([...normalizeTargetPaths(options, rootDir), ...mappedFiles])].sort()
  if (files.length === 0) fail('没有可处理的目标文件')
  const seenFiles = new Set()
  const seenIds = new Set()
  for (const f of files) {
    if (seenFiles.has(f)) fail(`目标文件重复: ${f}`)
    seenFiles.add(f)
  }
  for (const f of files) {
    const id = idOverrides.get(f) || path.posix.basename(f).replace(/\.json$/, '')
    if (seenIds.has(id)) fail(`目标 id 重复: ${id}`)
    seenIds.add(id)
  }

  const targets = files.map((relFile) => buildTarget(rootDir, relFile, commit, metadata, delivery, idOverrides.get(relFile)))
  // 先校验全部溯源，任一缺失/不合规立即退出，不进入网络请求、不写任何文件
  for (const target of targets) {
    const rec = findLicenseRecord(target.file, licenseRecords, validateLicenseRecord)
    target.licenseId = rec.id
    if (target.metadataWordCount !== target.wordCount) {
      fail(`${target.id} 元数据 wordCount=${target.metadataWordCount} 与 JSON 实际条数 ${target.wordCount} 不一致，请先同步 wordbank-service.ts`)
    }
  }

  log(`[release] 待验证 ${targets.length} 个目标（commit=${commit}，并发 ${options.concurrency ?? DEFAULT_CONCURRENCY}）`)
  for (const t of targets) {
    log(`[release] 本地校验 ${t.file}: ${t.wordCount} 条，${t.bytes} bytes，sha256=${t.sha256}`)
  }

  const concurrency = Math.max(1, options.concurrency ?? DEFAULT_CONCURRENCY)
  const verified = await mapWithConcurrency(targets, concurrency, async (target) => {
    const ok = await verifyTargetOnCdn(target, options)
    log(`[release] CDN 验证通过 ${target.file}（${ok.url}）`)
    return { target, ok }
  })

  const newItems = verified.map(({ target }) => buildCatalogItem(target, target.licenseId))

  const catalogPath = path.join(rootDir, 'src', 'constants', 'remote-content-catalog.json')
  if (!fs.existsSync(catalogPath)) fail(`远程目录不存在: ${catalogPath}`)
  const catalog = JSON.parse(fs.readFileSync(catalogPath, 'utf8'))
  if (!Array.isArray(catalog.items)) catalog.items = []
  const byId = new Map(catalog.items.map((it) => [it.id, it]))
  for (const item of newItems) byId.set(item.id, item)
  const merged = Array.from(byId.values()).sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0))

  if (options.dryRun) {
    log(`[release] dry-run：将写入 ${newItems.length} 条目录条目（不写任何文件）：`)
    for (const item of newItems) log(`[release] dry-run item: ${JSON.stringify(item)}`)
    log(`[release] dry-run：合并后目录共 ${merged.length} 条（现有 ${catalog.items.length} 条）`)
    return { dryRun: true, written: false, items: newItems, total: merged.length, catalog: { ...catalog, items: merged } }
  }

  const nextCatalog = { ...catalog, items: merged }
  fs.writeFileSync(catalogPath, JSON.stringify(nextCatalog, null, 2) + '\n')
  log(`[release] 已写入 ${path.relative(rootDir, catalogPath)}：${catalog.items.length} -> ${merged.length} 条（本次 ${newItems.length} 条）`)

  if (options.syncCatalog !== false) {
    const syncScript = path.join(rootDir, 'scripts', 'sync-remote-content-catalog.cjs')
    if (!fs.existsSync(syncScript)) fail(`缺少同步脚本: ${syncScript}`)
    const { execFileSync } = await import('node:child_process')
    execFileSync(process.execPath, [syncScript], { cwd: rootDir, stdio: 'inherit' })
    log('[release] 已同步移动端远程目录与 sha256.ts 副本')
  }

  log(`[release] 完成：${newItems.map((it) => it.id).join(', ')}`)
  return { dryRun: false, written: true, items: newItems, total: merged.length, catalog: nextCatalog }
}

function parseCliArgs(argv) {
  const opts = { dryRun: false, stock: false, ids: [], files: [], maps: [] }
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i]
    if (a === '--dry-run') opts.dryRun = true
    else if (a === '--stock') opts.stock = true
    else if (a === '--commit') { opts.commit = argv[++i]; if (!opts.commit) fail('--commit 缺少参数值') }
    else if (a === '--ids') {
      const v = argv[++i]
      if (!v) fail('--ids 缺少参数值')
      opts.ids.push(...v.split(',').map((s) => s.trim()).filter(Boolean))
    } else if (a === '--files') {
      const v = argv[++i]
      if (!v) fail('--files 缺少参数值')
      opts.files.push(...v.split(',').map((s) => s.trim()).filter(Boolean))
    } else if (a === '--map') {
      const v = argv[++i]
      if (!v) fail('--map 缺少参数值')
      opts.maps.push(...v.split(',').map((s) => s.trim()).filter(Boolean))
    } else if (a === '--timeout-ms') {
      const v = Number(argv[++i])
      if (!Number.isFinite(v) || v <= 0) fail('--timeout-ms 必须是正数')
      opts.timeoutMs = v
    } else if (a === '--help' || a === '-h') {
      console.log('用法: node scripts/prepare-remote-release.mjs --commit <40位hex> [--ids id1,id2] [--files p1.json,p2.json] [--map id=relpath,...] [--stock] [--dry-run] [--timeout-ms 60000]')
      process.exit(0)
    } else {
      fail(`未知参数: ${a}`)
    }
  }
  return opts
}

async function main() {
  try {
    const opts = parseCliArgs(process.argv.slice(2))
    await prepareRemoteRelease(opts)
  } catch (e) {
    console.error(`[release] 失败: ${e?.message || e}`)
    process.exit(1)
  }
}

const isDirectRun = process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href
if (isDirectRun) {
  main()
}
