/**
 * L1 远程内容按需下载、完整性校验与预览（阶段 1，计划 §3.4 / §3.5）。
 *
 * 不可变 commit + SHA-256：URL 固定为
 * https://cdn.jsdelivr.net/gh/chuxiangshi2026/slowlyRecord@<dataCommit>/<file>
 * 镜像仅替换域名，commit 与 path 不变；新 L1 一律不用可变 @master。
 * 下载失败或校验不通过时绝不写 DB、绝不写 localStorage 缓存、绝不调用 getFallbackWords。
 */
import type { Word } from '@/types/words'
import type { LanguageCode } from './language'
import { sha256Hex } from './sha256'
import catalogJson from '@/constants/remote-content-catalog.json'
import { STORE_REMOTE_ENABLED } from '@/constants/wordbank-delivery'

export interface RemoteContentItem {
  id: string
  kind: string
  name: string
  language: LanguageCode
  category: string
  version: number
  /** 仅允许 content-remote/wordbanks/... 或 public/wordbanks/... */
  file: string
  wordCount: number
  bytes: number
  sha256: string
  /** 40 位数据提交 SHA */
  dataCommit: string
  licenseId: string
  storeRemoteApproved: boolean
}

export interface RemoteContentCatalog {
  version: number
  note?: string
  items: RemoteContentItem[]
}

export type RemoteContentErrorCode =
  | 'REMOTE_DISABLED'
  | 'INVALID_CATALOG_ITEM'
  | 'TOO_LARGE'
  | 'SIZE_MISMATCH'
  | 'SHA_MISMATCH'
  | 'INVALID_JSON'
  | 'WORD_COUNT_MISMATCH'
  | 'INVALID_FIELDS'
  | 'TIMEOUT'
  | 'NETWORK_ERROR'

export class RemoteContentError extends Error {
  readonly code: RemoteContentErrorCode
  constructor(code: RemoteContentErrorCode, message: string) {
    super(message)
    this.name = 'RemoteContentError'
    this.code = code
  }
}

export const REMOTE_CONTENT_CATALOG = catalogJson as RemoteContentCatalog
const MAX_WORDBANK_BYTES = 5 * 1024 * 1024
const TIMEOUT_MS = 30_000
const ALLOWED_PREFIXES = ['content-remote/wordbanks/', 'public/wordbanks/']
const JSDELIVR_PREFIX = 'https://cdn.jsdelivr.net'
const MIRROR_HOSTS = ['https://jsd.onmicrosoft.cn', 'https://fastly.jsdelivr.net']

export function getRemoteCatalogItem(id: string): RemoteContentItem | undefined {
  return REMOTE_CONTENT_CATALOG.items.find(it => it.id === id && it.kind === 'wordbank')
}

/** 校验目录条目的路径前缀、commit 与 hash 格式；拒绝任意 URL */
export function validateCatalogItem(item: RemoteContentItem): void {
  if (!ALLOWED_PREFIXES.some(p => item.file.startsWith(p)) || item.file.includes('..')) {
    throw new RemoteContentError('INVALID_CATALOG_ITEM', `非法远程文件路径: ${item.file}`)
  }
  if (!/^[0-9a-f]{40}$/i.test(item.dataCommit)) {
    throw new RemoteContentError('INVALID_CATALOG_ITEM', `非法 dataCommit: ${item.dataCommit}`)
  }
  if (!/^[0-9a-f]{64}$/i.test(item.sha256)) {
    throw new RemoteContentError('INVALID_CATALOG_ITEM', `非法 sha256: ${item.sha256}`)
  }
}

/** 固定 commit 的 URL 及镜像变体（commit 与 path 均不随镜像变化） */
export function remoteUrlVariants(item: RemoteContentItem): string[] {
  const primary = `${JSDELIVR_PREFIX}/gh/chuxiangshi2026/slowlyRecord@${item.dataCommit}/${item.file}`
  return [primary, ...MIRROR_HOSTS.map(h => h + primary.slice(JSDELIVR_PREFIX.length))]
}

export interface RemotePreview {
  id: string
  name: string
  wordCount: number
  bytes: number
  language: LanguageCode
  licenseId: string
  samples: Array<{ word: string; explains: string }>
}

export interface RemoteDownloadResult {
  words: Word[]
  preview: RemotePreview
  bytes: number
  sha256: string
}

interface DownloadOptions {
  /** 仅用于测试注入；生产走全局 fetch */
  fetchImpl?: typeof fetch
  /** 外部取消信号 */
  signal?: AbortSignal
  timeoutMs?: number
  /** 商店构建下是否允许下载（默认按 STORE_REMOTE_ENABLED + storeRemoteApproved） */
  forStore?: boolean
}

/** 同 id+version 并发共享 Promise，结束即清理 */
const inflight = new Map<string, Promise<RemoteDownloadResult>>()

function normalizeRemoteWords(raw: any[], language: LanguageCode): Word[] {
  const now = new Date()
  return raw.map(item => ({
    _id: `remote_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
    text: String(item.word || item.text || '').trim(),
    phonetic: item.phonetic || '',
    explains: Array.isArray(item.explains) ? item.explains.join('; ') : String(item.explains || ''),
    itemType: item.itemType,
    freq: typeof item.freq === 'number' && item.freq > 0 ? item.freq : undefined,
    examples: Array.isArray(item.examples)
      ? item.examples.filter((e: any) => e && typeof e.english === 'string' && typeof e.chinese === 'string')
      : undefined,
    language,
    isReview: true,
    ctime: now,
    learnDate: now,
    level: 1 as Word['level'],
    explainedHidden: false,
    remember: false,
  } as Word)).filter(w => w.text && w.explains.trim())
}

/** 校验字节数（偏差 >1% 或超 +2KB 拒绝）与 5MB 硬上限 */
function checkBytes(actual: number, declared: number): void {
  if (actual > MAX_WORDBANK_BYTES) {
    throw new RemoteContentError('TOO_LARGE', `远程词库超过 5MB 硬上限: ${actual}`)
  }
  if (Math.abs(actual - declared) > Math.min(declared * 0.01, 2048)) {
    throw new RemoteContentError('SIZE_MISMATCH', `远程词库字节数不符: 期望 ${declared}，实际 ${actual}`)
  }
}

/** 下载并校验 L1 词库；不写任何缓存或 DB，调用方确认后才落库 */
export function downloadRemoteWordbank(
  item: RemoteContentItem,
  options: DownloadOptions = {}
): Promise<RemoteDownloadResult> {
  if (options.forStore && (!STORE_REMOTE_ENABLED || !item.storeRemoteApproved)) {
    return Promise.reject(new RemoteContentError('REMOTE_DISABLED', '商店远程下载未开放'))
  }
  try { validateCatalogItem(item) } catch (e) { return Promise.reject(e) }

  const key = `${item.id}@${item.version}`
  const existing = inflight.get(key)
  if (existing) return existing

  const task = doDownload(item, options).finally(() => { inflight.delete(key) })
  inflight.set(key, task)
  return task
}

async function doDownload(item: RemoteContentItem, options: DownloadOptions): Promise<RemoteDownloadResult> {
  const fetchImpl = options.fetchImpl || fetch
  const urls = remoteUrlVariants(item)
  let lastError: RemoteContentError | null = null

  for (const url of urls) {
    const controller = new AbortController()
    const timer = setTimeout(() => controller.abort(), options.timeoutMs ?? TIMEOUT_MS)
    const onExternalAbort = () => controller.abort()
    options.signal?.addEventListener('abort', onExternalAbort, { once: true })
    try {
      const res = await fetchImpl(url, { method: 'GET', signal: controller.signal })
      if (!res.ok) {
        lastError = new RemoteContentError('NETWORK_ERROR', `远程词库请求失败: ${res.status}`)
        continue // 主域 502 切镜像，commit/path 不变
      }
      const buf = await res.arrayBuffer()
      const bytes = new Uint8Array(buf)
      checkBytes(bytes.byteLength, item.bytes)
      const hash = sha256Hex(bytes)
      if (hash !== item.sha256.toLowerCase()) {
        // 哈希不符立即中止，不切镜像（各镜像同一份内容），不写 DB/缓存
        throw new RemoteContentError('SHA_MISMATCH', '远程词库 SHA-256 校验失败，已中止')
      }
      let data: any
      try {
        data = JSON.parse(new TextDecoder('utf-8').decode(bytes))
      } catch {
        throw new RemoteContentError('INVALID_JSON', '远程词库 JSON 解析失败')
      }
      if (!Array.isArray(data)) {
        throw new RemoteContentError('INVALID_FIELDS', '远程词库顶层必须是数组')
      }
      if (data.length !== item.wordCount) {
        throw new RemoteContentError('WORD_COUNT_MISMATCH', `词条数不符: 期望 ${item.wordCount}，实际 ${data.length}`)
      }
      const invalid = data.some((e: any) => !e || typeof e.word !== 'string' || !e.word.trim()
        || !(typeof e.explains === 'string' ? e.explains.trim() : Array.isArray(e.explains) && e.explains.length))
      if (invalid) {
        throw new RemoteContentError('INVALID_FIELDS', '远程词库存在空 word 或 explains')
      }
      const words = normalizeRemoteWords(data, item.language)
      if (words.length !== item.wordCount) {
        throw new RemoteContentError('INVALID_FIELDS', '远程词库规范化后词条数变化')
      }
      return {
        words,
        preview: {
          id: item.id,
          name: item.name,
          wordCount: item.wordCount,
          bytes: bytes.byteLength,
          language: item.language,
          licenseId: item.licenseId,
          samples: data.slice(0, 5).map((e: any) => ({
            word: e.word,
            explains: Array.isArray(e.explains) ? e.explains.join('; ') : e.explains,
          })),
        },
        bytes: bytes.byteLength,
        sha256: hash,
      }
    } catch (e: any) {
      if (e instanceof RemoteContentError) {
        if (e.code === 'SHA_MISMATCH' || e.code === 'INVALID_JSON' || e.code === 'WORD_COUNT_MISMATCH'
          || e.code === 'INVALID_FIELDS' || e.code === 'SIZE_MISMATCH' || e.code === 'TOO_LARGE') {
          throw e // 内容类错误不切镜像
        }
        lastError = e
      } else if (options.signal?.aborted && !controller.signal.aborted) {
        throw new RemoteContentError('TIMEOUT', '远程词库下载已取消')
      } else {
        lastError = new RemoteContentError(
          controller.signal.aborted ? 'TIMEOUT' : 'NETWORK_ERROR',
          controller.signal.aborted ? '远程词库下载超时' : `远程词库下载失败: ${e?.message || e}`
        )
      }
    } finally {
      clearTimeout(timer)
      options.signal?.removeEventListener('abort', onExternalAbort)
    }
  }
  throw lastError ?? new RemoteContentError('NETWORK_ERROR', '远程词库下载失败')
}

/** 仅下载并返回预览摘要（供 UI 展示确认卡；不落库） */
export async function previewRemoteWordbank(
  item: RemoteContentItem,
  options: DownloadOptions = {}
): Promise<RemotePreview> {
  const res = await downloadRemoteWordbank(item, options)
  return res.preview
}
