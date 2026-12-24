/**
 * 移动端适配器统一入口
 * 合并所有适配器到单文件，避免微信小程序模块加载顺序问题
 */

import { getUrlQueryParam } from '../utils/query-string'
import {
  beginOnlineStream,
  endOnlineStream,
  isOnlineStreaming,
  registerAudioDownloadGate,
  resetAudioNetworkCoordinator,
} from '../utils/audio-network-coordinator'

// ==================== 类型定义 ====================

export type DbDoc<T extends {} = Record<string, any>> = {
  _id: string
  _rev?: string
} & T

export interface DbReturn {
  id: string
  rev?: string
  ok?: boolean
  error?: boolean
  name?: string
  message?: string
}

export interface DbAdapter {
  get<T extends {} = Record<string, any>>(id: string): DbDoc<T> | null
  /** 异步读单条文档（可选实现）：分片文档异步重组，避免大词库同步 JSON.parse 阻塞 JS 线程 */
  getAsync?<T extends {} = Record<string, any>>(id: string): Promise<DbDoc<T> | null>
  put(doc: DbDoc): DbReturn
  allDocs<T extends {} = Record<string, any>>(prefix?: string): DbDoc<T>[]
  remove(doc: string | DbDoc): DbReturn
  bulkDocs(docs: DbDoc[]): DbReturn[]
  promises: {
    get<T extends {} = Record<string, any>>(id: string): Promise<DbDoc<T> | null>
    put(doc: DbDoc): Promise<DbReturn>
    asyncPut(doc: DbDoc): Promise<DbReturn>
    remove(doc: string | DbDoc): Promise<DbReturn>
    bulkDocs(docs: DbDoc[]): Promise<DbReturn[]>
    asyncBulkDocs(docs: DbDoc[]): Promise<DbReturn[]>
  }
}

export interface DbStorageAdapter {
  setItem(key: string, value: any): void
  getItem(key: string): any
  removeItem(key: string): void
}

// ==================== DbAdapter 注册 ====================

let _dbAdapter: DbAdapter | null = null

export function getDbAdapter(): DbAdapter {
  if (!_dbAdapter) {
    throw new Error('DbAdapter not initialized. Call setDbAdapter() first.')
  }
  return _dbAdapter
}

export function setDbAdapter(adapter: DbAdapter): void {
  _dbAdapter = adapter
}

export function resetDbAdapter(): void {
  _dbAdapter = null
}

// ==================== MiniProgramDbAdapter ====================

const STORAGE_PREFIX = 'slowlyrecord_'
const MAX_CHUNK_BYTES = 900 * 1024

/**
 * 按 UTF-8 字节切分字符串，且只在完整码点边界落刀。
 * 小程序 storage 限制按数据体积计算，不能直接用 string.length 当字节数。
 */
export function splitStringByUtf8Bytes(input: string, maxBytes: number): string[] {
  if (!input) return []
  if (!(maxBytes > 0)) throw new Error('maxBytes 必须大于 0')
  const chunks: string[] = []
  let start = 0
  let bytes = 0
  for (let i = 0; i < input.length;) {
    const code = input.codePointAt(i)!
    const charUnits = code > 0xffff ? 2 : 1
    const charBytes = code <= 0x7f ? 1 : code <= 0x7ff ? 2 : code <= 0xffff ? 3 : 4
    if (bytes > 0 && bytes + charBytes > maxBytes) {
      chunks.push(input.slice(start, i))
      start = i
      bytes = 0
    }
    bytes += charBytes
    i += charUnits
  }
  chunks.push(input.slice(start))
  return chunks
}

function utf8ByteLength(input: string): number {
  let bytes = 0
  for (const char of input) {
    const code = char.codePointAt(0)!
    bytes += code <= 0x7f ? 1 : code <= 0x7ff ? 2 : code <= 0xffff ? 3 : 4
  }
  return bytes
}

/** uni.getStorage 的 Promise 封装：文档不存在返回 null，其他失败 reject，避免把故障误当空数据 */
function getStorageAsync(key: string): Promise<any> {
  return new Promise((resolve, reject) => {
    uni.getStorage({
      key,
      success: (res: any) => resolve(res?.data ?? null),
      fail: (err: any) => {
        if (/not[_\s-]?found/i.test(String(err?.errMsg || ''))) resolve(null)
        else reject(err)
      },
    })
  })
}

export class MiniProgramDbAdapter implements DbAdapter {
  private prefix: string

  promises = {
    get: <T extends {} = Record<string, any>>(id: string): Promise<DbDoc<T> | null> => {
      return Promise.resolve(this.get<T>(id))
    },
    put: (doc: DbDoc): Promise<DbReturn> => {
      return Promise.resolve(this.put(doc))
    },
    asyncPut: (doc: DbDoc): Promise<DbReturn> => {
      return this.asyncPut(doc)
    },
    remove: (doc: string | DbDoc): Promise<DbReturn> => {
      return Promise.resolve(this.remove(doc))
    },
    bulkDocs: (docs: DbDoc[]): Promise<DbReturn[]> => {
      return Promise.resolve(this.bulkDocs(docs))
    },
    asyncBulkDocs: (docs: DbDoc[]): Promise<DbReturn[]> => {
      return this.asyncBulkDocs(docs)
    },
  }

  constructor(prefix: string = STORAGE_PREFIX) {
    this.prefix = prefix
  }

  private getKey(id: string): string {
    return `${this.prefix}${id}`
  }

  private chunkGeneration = 0

  private cleanupChunks(chunkKeys?: string[]): void {
    if (!Array.isArray(chunkKeys)) return
    for (const chunkKey of chunkKeys) {
      try { uni.removeStorageSync(chunkKey) } catch { /* ignore */ }
    }
  }

  /** 读取当前主键引用的旧分片；只读，不在新数据提交前删除 */
  private getExistingChunkKeys(key: string): string[] {
    try {
      const existing = uni.getStorageSync(key)
      if (existing && existing._chunks && Array.isArray(existing._chunkKeys)) {
        return [...existing._chunkKeys]
      }
    } catch { /* ignore */ }
    return []
  }

  private nextChunkKeys(key: string, count: number): string[] {
    const generation = `${Date.now().toString(36)}_${++this.chunkGeneration}`
    return Array.from({ length: count }, (_, index) => `${key}__chunk__${generation}__${index}`)
  }

  /**
   * 清理无主分片：只删除未被任何主键引用的旧格式分片，
   * 以及超过 24 小时的代次分片，避免误删正在提交的写事务。
   */
  cleanupOrphanChunks(now = Date.now(), minGenerationAgeMs = 24 * 60 * 60 * 1000): number {
    let removed = 0
    try {
      const keys = uni.getStorageInfoSync().keys || []
      const referenced = new Set<string>()
      for (const key of keys) {
        if (!key.startsWith(this.prefix) || key.includes('__chunk__')) continue
        try {
          const doc = uni.getStorageSync(key)
          if (Array.isArray(doc?._chunkKeys)) {
            for (const chunkKey of doc._chunkKeys) referenced.add(chunkKey)
          }
        } catch {
          // 主键读取失败时无法确认引用关系，宁可保留分片也不能误删
          return 0
        }
      }

      for (const key of keys) {
        if (!key.startsWith(this.prefix) || !key.includes('__chunk__') || referenced.has(key)) continue
        const rest = key.slice(key.indexOf('__chunk__') + '__chunk__'.length)
        const segments = rest.split('__')
        if (segments.length >= 2) {
          const generationStartedAt = parseInt(segments[0].split('_')[0], 36)
          if (Number.isFinite(generationStartedAt) && now - generationStartedAt < minGenerationAgeMs) {
            continue
          }
        }
        try {
          uni.removeStorageSync(key)
          removed++
        } catch { /* 删除失败留到下次启动 */ }
      }
    } catch { /* 存储信息不可用时跳过 */ }
    return removed
  }

  private saveWithChunks<T extends {}>(doc: DbDoc<T>): DbReturn {
    const key = this.getKey(doc._id)
    const dataStr = JSON.stringify(doc)

    if (utf8ByteLength(dataStr) <= MAX_CHUNK_BYTES) {
      const previousChunkKeys = this.getExistingChunkKeys(key)
      try {
        uni.setStorageSync(key, doc)
        this.cleanupChunks(previousChunkKeys)
        return { id: doc._id, rev: doc._rev || '1', ok: true }
      } catch (e) {
        return { id: doc._id, rev: doc._rev || '1', ok: false, error: true, message: String(e) }
      }
    }

    const chunks = splitStringByUtf8Bytes(dataStr, MAX_CHUNK_BYTES)

    const chunkKeys = this.nextChunkKeys(key, chunks.length)
    const chunkInfo = {
      _id: doc._id,
      _rev: doc._rev || '1',
      _chunks: chunks.length,
      _chunkKeys: chunkKeys
    }

    try {
      chunks.forEach((chunk, index) => {
        uni.setStorageSync(chunkKeys[index], chunk)
      })
      const previousChunkKeys = this.getExistingChunkKeys(key)
      uni.setStorageSync(key, chunkInfo)
      this.cleanupChunks(previousChunkKeys)
      return { id: doc._id, rev: chunkInfo._rev, ok: true }
    } catch (e) {
      this.cleanupChunks(chunkKeys)
      return { id: doc._id, rev: doc._rev || '1', ok: false, error: true, message: String(e) }
    }
  }

  private readWithChunksSync<T extends {}>(key: string): DbDoc<T> | null {
    try {
      const data = uni.getStorageSync(key)
      if (!data) {
        return null
      }

      if (data._chunks !== undefined || data._chunkKeys !== undefined) {
        if (!Array.isArray(data._chunkKeys) || data._chunkKeys.length !== data._chunks) return null
        let fullData = ''
        for (const chunkKey of data._chunkKeys) {
          const chunk = uni.getStorageSync(chunkKey)
          if (chunk === undefined || chunk === null) return null
          fullData += chunk
        }
        return JSON.parse(fullData) as DbDoc<T>
      }

      return data as DbDoc<T>
    } catch (e) {
      return null
    }
  }

  /** 异步分块读取：与 readWithChunksSync 逻辑一致，但读取走 uni.getStorage 异步接口 */
  private async readWithChunksAsync<T extends {}>(key: string): Promise<DbDoc<T> | null> {
    const data = await getStorageAsync(key)
    if (!data) return null

    if (data._chunks !== undefined || data._chunkKeys !== undefined) {
      if (!Array.isArray(data._chunkKeys) || data._chunkKeys.length !== data._chunks) {
        throw new Error('分片元数据不完整')
      }
      let fullData = ''
      for (const chunkKey of data._chunkKeys) {
        const chunk = await getStorageAsync(chunkKey)
        if (chunk === undefined || chunk === null) throw new Error(`分片缺失: ${chunkKey}`)
        fullData += chunk
      }
      return JSON.parse(fullData) as DbDoc<T>
    }

    return data as DbDoc<T>
  }

  get<T extends {} = Record<string, any>>(id: string): DbDoc<T> | null {
    return this.readWithChunksSync<T>(this.getKey(id))
  }

  /** 异步读单条文档：语义与 get 一致，但全程走 uni.getStorage，避免大词库阻塞首屏 JS 线程 */
  async getAsync<T extends {} = Record<string, any>>(id: string): Promise<DbDoc<T> | null> {
    return this.readWithChunksAsync<T>(this.getKey(id))
  }

  put(doc: DbDoc): DbReturn {
    return this.saveWithChunks(doc)
  }

  remove(doc: string | DbDoc): DbReturn {
    const id = typeof doc === 'string' ? doc : doc._id
    const key = this.getKey(id)
    try {
      const existing = uni.getStorageSync(key)
      if (existing && existing._chunks && existing._chunkKeys) {
        for (const chunkKey of existing._chunkKeys) {
          uni.removeStorageSync(chunkKey)
        }
      }
      uni.removeStorageSync(key)
      return { id, rev: '1', ok: true }
    } catch (e) {
      return { id, rev: '1', ok: false, error: true, message: String(e) }
    }
  }

  allDocs<T extends {} = Record<string, any>>(key?: string): DbDoc<T>[] {
    const items: DbDoc<T>[] = []
    try {
      const res = uni.getStorageInfoSync()
      const keys = res.keys || []

      for (const k of keys) {
        if (k.startsWith(this.prefix) && !k.includes('__chunk__')) {
          const doc = this.readWithChunksSync<T>(k)
          if (doc) {
            // 防御性处理：某些情况下 _id 可能丢失
            if (!doc._id) {
              doc._id = k.replace(this.prefix, '')
            }
            if (!key || doc._id.startsWith(key)) {
              items.push(doc)
            }
          }
        }
      }
    } catch (e) {
      // 静默处理
    }
    return items
  }

  bulkDocs(docs: DbDoc[]): DbReturn[] {
    return docs.map(doc => this.put(doc))
  }

  /** 异步批量写入，使用 uni.setStorage 避免阻塞主线程 */
  async asyncBulkDocs(docs: DbDoc[]): Promise<DbReturn[]> {
    const CONCURRENCY = 5
    const results: DbReturn[] = []
    for (let i = 0; i < docs.length; i += CONCURRENCY) {
      const chunk = docs.slice(i, i + CONCURRENCY)
      const chunkResults = await Promise.all(chunk.map(doc => this.asyncPut(doc)))
      results.push(...chunkResults)
    }
    return results
  }

  /** 异步写入单条文档，预检大小避免无效 setStorage 调用 */
  private async asyncPut(doc: DbDoc): Promise<DbReturn> {
    const key = this.getKey(doc._id)
    const dataStr = JSON.stringify(doc)

    // 大数据直接走分块写入，跳过必然失败的 setStorage
    if (utf8ByteLength(dataStr) > MAX_CHUNK_BYTES) {
      return this.asyncPutWithChunks(doc, key, dataStr)
    }

    const previousChunkKeys = this.getExistingChunkKeys(key)
    try {
      const result = await new Promise<DbReturn>((resolve, reject) => {
        uni.setStorage({
          key,
          data: doc,
          success: () => resolve({ id: doc._id, rev: doc._rev || '1', ok: true }),
          fail: reject,
        })
      })
      this.cleanupChunks(previousChunkKeys)
      return result
    } catch (e) {
      return { id: doc._id, rev: doc._rev || '1', ok: false, error: true, message: String(e) }
    }
  }

  /** 大数据分块异步写入：新分片写入成功并提交主元数据后，才清理旧分片 */
  private async asyncPutWithChunks(doc: DbDoc, key: string, dataStr: string): Promise<DbReturn> {
    const chunks = splitStringByUtf8Bytes(dataStr, MAX_CHUNK_BYTES)

    const chunkKeys = this.nextChunkKeys(key, chunks.length)
    const chunkInfo = {
      _id: doc._id,
      _rev: doc._rev || '1',
      _chunks: chunks.length,
      _chunkKeys: chunkKeys
    }

    try {
      for (let index = 0; index < chunks.length; index++) {
        await new Promise<void>((resolve, reject) => {
          uni.setStorage({ key: chunkKeys[index], data: chunks[index], success: resolve, fail: reject })
        })
      }
      const previousChunkKeys = this.getExistingChunkKeys(key)
      await new Promise<void>((resolve, reject) => {
        uni.setStorage({ key, data: chunkInfo, success: resolve, fail: reject })
      })
      this.cleanupChunks(previousChunkKeys)
      return { id: doc._id, rev: chunkInfo._rev, ok: true }
    } catch (e) {
      this.cleanupChunks(chunkKeys)
      return { id: doc._id, rev: doc._rev || '1', ok: false, error: true, message: String(e) }
    }
  }
}

// ==================== TtsAdapter ====================

export interface PlayAudioOptions {
  /** 静默模式：播放失败时不弹 toast（自动发音/自动连播用）；用户主动发音缺省会弹节流提示 */
  silent?: boolean
  /** 播放语速（0.5–2.0，超出范围自动钳制；低版本基础库不支持 playbackRate 时静默忽略） */
  rate?: number
  /** 同词重播等待缓存：同音源正在后台缓存下载时等它落盘后播本地文件，避免弱网下再次在线流媒体卡顿 */
  waitCache?: boolean
}

export interface TtsAdapter {
  speak(text: string, options?: { lang?: string; rate?: number; pitch?: number }): void
  stop(): void
  playAudio(url: string, options?: PlayAudioOptions): Promise<void>
  /** 预取音频到本地缓存（可选实现）：播当前词时提前缓存下一个词，降低切词后的发音延迟 */
  prefetchAudio?(url: string): void
  /** 查询某音源地址是否已有本地缓存（可选实现）：命中时调用方可优先播缓存，离线/弱网即时发音 */
  getCachedPath?(url: string): string | null
  /** 等待某音源正在进行的缓存下载完成（可选实现）：无在途下载时立即返回 null，不阻塞正常切词 */
  waitForCachedPath?(url: string): Promise<string | null>
}

// ---------- 音频本地缓存（纯函数部分，便于单测）----------

/** 缓存清单条目：key 为单词文本哈希，filePath 为本地持久文件路径 */
export interface AudioCacheEntry {
  key: string
  filePath: string
  lastUsed: number
  /** 本地文件字节数（有则记录，用于字节上限淘汰） */
  size?: number
}

/** FNV-1a 哈希：把任意单词文本映射为固定长度的缓存 key，规避特殊字符与超长 key */
export function hashAudioCacheKey(text: string): string {
  let hash = 0x811c9dc5
  for (let i = 0; i < text.length; i++) {
    hash ^= text.charCodeAt(i)
    hash = Math.imul(hash, 0x01000193) >>> 0
  }
  return hash.toString(36)
}

/** LRU 淘汰：清单超过上限时，按最久未用顺序挑出应淘汰的条目 */
export function pickLruEvictions(entries: AudioCacheEntry[], maxFiles: number): AudioCacheEntry[] {
  if (entries.length <= maxFiles) return []
  return [...entries]
    .sort((a, b) => a.lastUsed - b.lastUsed)
    .slice(0, entries.length - maxFiles)
}

/** 按字节上限淘汰：总字节超过 maxBytes 时，按最久未用顺序淘汰，直到不超上限。返回应淘汰的条目 */
export function pickLruEvictionsForBytes(entries: AudioCacheEntry[], maxBytes: number): AudioCacheEntry[] {
  const total = entries.reduce((sum, e) => sum + (e.size || 0), 0)
  if (total <= maxBytes) return []
  const byUsed = [...entries].sort((a, b) => a.lastUsed - b.lastUsed)
  let acc = total
  const evicted: AudioCacheEntry[] = []
  for (const e of byUsed) {
    if (acc <= maxBytes) break
    acc -= e.size || 0
    evicted.push(e)
  }
  return evicted
}

/**
 * 从 TTS URL 提取缓存 key 用的单词文本（支持有道 dictvoice 的 audio、google tts 的 q、
 * 百度 gettts 的 text 参数；非英语/中文的 lan、tl 语种参数一并纳入 key）。
 * 无这些参数的 http(s) 直链（jsDelivr 预合成音频、诗词音频等）
 * 用完整 URL（去 hash）派生稳定 key；无法缓存的地址返回 null。
 */
/** 百度网页 gettts：微信强制 servicewechat Referer 触发防盗链返回 0 字节 HTML，downloadFile 缓存必然无效 */
export function isBaiduWebTtsUrl(url: string): boolean {
  return /^https?:\/\/fanyi\.baidu\.com\/gettts(?:[?#]|$)/i.test(url || '')
}

export function parseAudioCacheWord(url: string): string | null {
  try {
    const qIndex = url.indexOf('?')
    if (qIndex >= 0) {
      // 不用 URLSearchParams：微信小程序 JSCore 没有该全局，抛错被 catch 后会静默导致所有在线音频缓存失效
      const query = url.slice(qIndex + 1)
      const raw = getUrlQueryParam(query, 'audio') ?? getUrlQueryParam(query, 'q') ?? getUrlQueryParam(query, 'text')
      const word = raw?.trim().toLowerCase()
      if (word) {
        // 同一文本在不同语种发音不同：非英语/中文的 lan/tl 纳入 key，避免跨语种缓存串音（14.3）。
        // 只取语种主代码比较（谷歌为 zh-CN/ja 等带区域后缀形式），英语/中文维持原 key 兼容既有缓存
        const lan = (getUrlQueryParam(query, 'lan') ?? getUrlQueryParam(query, 'tl') ?? '').toLowerCase()
        const base = lan.split('-')[0]
        return base && base !== 'uk' && base !== 'zh' && base !== 'en' ? `${base}:${word}` : word
      }
    }
    if (/^https?:\/\//i.test(url)) {
      const hashIndex = url.indexOf('#')
      const stable = (hashIndex >= 0 ? url.slice(0, hashIndex) : url).trim()
      return stable ? `url:${stable}` : null
    }
    return null
  } catch {
    return null
  }
}

// ---------- 播放器实现 ----------

/** 缓存清单在 Storage 中的 key */
const AUDIO_CACHE_MANIFEST_KEY = 'slowlyrecord_audio_cache_manifest'
/** 本地音频缓存文件数上限，超出按最久未用淘汰 */
const AUDIO_CACHE_MAX_FILES = 400
/** 本地音频缓存总字节上限：微信本地持久文件与用户数据共用约 10MB 配额，留出余量防顶满 */
const AUDIO_CACHE_MAX_BYTES = 8 * 1024 * 1024

/** 存储配额告警阈值：currentSize/limitSize 超过此比例时提示清理 */
const STORAGE_QUOTA_RATIO = 0.8
/** 存储配额提示的最小间隔，避免连续弹 toast */
const QUOTA_TOAST_INTERVAL = 5 * 60 * 1000

/**
 * 存储配额检查（纯函数，便于单测）：超出阈值时返回提示文案，否则返回空串。
 * @param currentSize 已用字节
 * @param limitSize   配额上限字节
 */
export function storageQuotaWarning(currentSize: number, limitSize: number): string {
  if (!(limitSize > 0) || !(currentSize >= 0)) return ''
  if (currentSize / limitSize >= STORAGE_QUOTA_RATIO) {
    return `存储空间已用 ${Math.round((currentSize / limitSize) * 100)}%，建议清理音频缓存或精简词库`
  }
  return ''
}
/** 播放看门狗：按「无进展」计时（加载中/播放进度推进都会重置），弱网卡死才判失败 */
const AUDIO_PLAY_TIMEOUT = 15000
/** 播放失败的最大重试次数 */
const AUDIO_MAX_RETRY = 2
/** 重试基础间隔（毫秒），第 N 次重试等待 N 倍间隔 */
const AUDIO_RETRY_BASE_DELAY = 400
/** 单次缓存下载超时：弱网挂起的下载必须及时放弃并 abort，否则会卡住整条缓存队列 */
const AUDIO_DOWNLOAD_TIMEOUT = 8000
/** 预取队列上限：连续切词堆积时丢弃新的预取，避免弱网下积压过期下载 */
const AUDIO_PREFETCH_QUEUE_MAX = 8
/** 重播等待在途下载的上限：只短等正在跑的下载，超时/被流媒体抢占立即走在线兜底 */
const AUDIO_WAIT_CACHE_TIMEOUT = 1500

/** 待执行的缓存下载（全局串行，同一时间只跑一个） */
interface CacheDownloadItem {
  url: string
  key: string
  front: boolean
  task: Promise<string | null>
  resolve: (path: string | null) => void
}

/** 播放失败 toast 的最小间隔，避免连续弹窗 */
const AUDIO_FAIL_TOAST_INTERVAL = 3000

function delay(ms: number): Promise<void> {
  return new Promise(resolve => setTimeout(resolve, ms))
}

class MiniProgramTtsAdapter implements TtsAdapter {
  private innerAudio: any = null
  /** 缓存清单（null 表示尚未加载），缓存读写全部容错，绝不影响发音主流程 */
  /** 缓存清单在 Storage 中的 key */
  private cacheManifest: Record<string, AudioCacheEntry> | null = null
  private lastFailToastAt = 0
  private lastQuotaToastAt = 0
  /** 播放代次：每次 playAudio/stop 自增，旧代次的待重试与回调一律作废，防止过期音频抢跑 */
  private generation = 0
  /** 正在下载/排队中的缓存任务（按 key 去重，含排队）：播放补缓存、预取与重播等待共享同一任务 */
  private cacheTasks = new Map<string, Promise<string | null>>()
  /** 缓存下载队列：全局串行，同一时间最多 1 个下载，避免弱网下多个下载与流媒体播放抢带宽 */
  private downloadQueue: CacheDownloadItem[] = []
  private downloadRunning = false
  /** 正在执行的下载 key（排队未执行的 key 不算在途，waitCache 不为排队任务空等） */
  private runningDownloadKey: string | null = null
  /** 在线流结束后延迟到 0ms 宏任务再放行队列：让同步接力下一词的 microtask 先占位，避免刚起下载就被中止 */
  private downloadIdleTimer: ReturnType<typeof setTimeout> | null = null
  /** 中止当前在途 downloadFile（同时主动 finish 释放 Promise，兼容 abort 不回调的环境） */
  private abortActiveDownload: (() => void) | null = null
  /** 当前 InnerAudioContext 在线流在协调器中的注销函数 */
  private innerStreamCleanup: (() => void) | null = null

  constructor() {
    registerAudioDownloadGate((streaming) => this.handleOnlineStreamingChange(streaming))
  }
  /** 清单上次持久化时间：缓存命中刷新 lastUsed 是高频操作，同步写存储会卡 UI 线程，做节流 */
  private lastManifestPersistAt = 0

  speak(_text: string, _options?: { lang?: string; rate?: number; pitch?: number }): void {
    console.warn('MiniProgramTtsAdapter.speak: Use playAudio with TTS URL instead')
  }

  stop(): void {
    // 自增代次：进行中的播放与待重试的旧请求随之作废（拒绝时静默，不弹提示）
    this.generation++
    this.innerStreamCleanup?.()
    if (this.innerAudio) {
      try { this.innerAudio.stop() } catch { /* ignore */ }
      try { this.innerAudio.destroy?.() } catch { /* ignore */ }
      this.innerAudio = null
    }
  }

  async playAudio(url: string, options?: PlayAudioOptions): Promise<void> {
    const generation = ++this.generation
    // 命中本地缓存则直接播本地路径，弱网也能即时发音
    const cacheWord = parseAudioCacheWord(url)
    const cacheKey = cacheWord ? hashAudioCacheKey(cacheWord) : null
    let cachedPath = cacheKey ? this.readCachePath(cacheKey) : null
    // 同词重播（InnerAudioContext 播放器）：若本词缓存正在后台下载，先停旧音并等它落盘后播本地文件
    if (!cachedPath && cacheKey && options?.waitCache) {
      if (this.innerAudio) {
        try { this.innerAudio.stop() } catch { /* ignore */ }
        try { this.innerAudio.destroy?.() } catch { /* ignore */ }
        this.innerAudio = null
      }
      cachedPath = await this.waitForCachedPath(url)
      if (generation !== this.generation) throw new Error('stale audio play aborted')
    }
    // 优先播本地缓存；若缓存文件损坏/过期播放失败，清掉坏缓存并回退该音源在线地址，而不是直接换引擎
    const targets = cachedPath ? [cachedPath, url] : [url]
    // silent 自动发音/镜像探测由上层 speakWord 或调用方多 URL 链负责回退：单 URL 失败立即换下一个镜像/引擎，
    // 不在适配器内原地重试 3 次（弱网 TCP 黑洞下单 URL 3×15s=45s 才换源，多镜像叠加像完全断网）；非静默保留原地抗抖动重试
    const maxRetry = options?.silent ? 0 : AUDIO_MAX_RETRY
    let lastErr: any = null

    for (let ti = 0; ti < targets.length; ti++) {
      const targetUrl = targets[ti]
      // 断点续播位置：长音频（诗词朗读可达数分钟）中途卡顿重试时从上次进度继续，不从头再来
      let resumeAt = 0
      for (let attempt = 0; attempt <= maxRetry; attempt++) {
        // 代际校验：已被更新的播放取代（切词/手动停止）时，旧请求直接作废，不再重试
        if (generation !== this.generation) throw lastErr ?? new Error('stale audio play aborted')
        try {
          await this.playOnce(targetUrl, options?.rate, resumeAt, !(cachedPath && ti === 0))
          // 播的是在线地址且该音源可下载缓存时，排队补齐本地缓存（百度 gettts 下载必得空 HTML，跳过）
          if (targetUrl === url && cacheKey && !isBaiduWebTtsUrl(url)) {
            this.enqueueCacheDownload(url, cacheKey, true)
          }
          return
        } catch (e: any) {
          lastErr = e
          if (typeof e?.lastTime === 'number' && e.lastTime > 1) {
            resumeAt = Math.max(0, e.lastTime - 0.5)
          }
          if (attempt < maxRetry) {
            await delay(AUDIO_RETRY_BASE_DELAY * (attempt + 1))
          }
        }
      }
      if (generation !== this.generation) throw lastErr
      if (cachedPath && ti === 0 && cacheKey) {
        this.invalidateCacheKey(cacheKey)
      }
    }

    // 代际作废后的失败一律静默；仅用户主动发音（非静默）才节流提示，
    // 错误继续抛给调用方走备用音源等兜底
    if (generation !== this.generation) throw lastErr
    if (!options?.silent) {
      this.toastFailThrottled()
    }
    throw lastErr
  }

  /** 预取音频：本地缓存缺失且音源可下载时排队后台下载落盘；全局串行不并发抢带宽 */
  prefetchAudio(url: string): void {
    if (isBaiduWebTtsUrl(url)) return
    const word = parseAudioCacheWord(url)
    if (!word) return
    const key = hashAudioCacheKey(word)
    try {
      if (this.loadManifest()[key]?.filePath) return
    } catch {
      return
    }
    if (this.cacheTasks.has(key)) return
    if (this.downloadQueue.length >= AUDIO_PREFETCH_QUEUE_MAX) return
    this.enqueueCacheDownload(url, key, false)
  }

  /** 查询音源地址的本地缓存路径（命中即离线可播）；任何异常返回 null */
  getCachedPath(url: string): string | null {
    try {
      const word = parseAudioCacheWord(url)
      if (!word) return null
      return this.readCachePath(hashAudioCacheKey(word))
    } catch {
      return null
    }
  }

  /**
   * 等待某音源正在执行的缓存下载完成并返回本地路径；仅排队未执行/无任务时立即返回 null（不为排队任务空等）。
   * 最多等 AUDIO_WAIT_CACHE_TIMEOUT，超时或下载被在线流媒体中止返回 null，由调用方走在线兜底。
   */
  waitForCachedPath(url: string): Promise<string | null> {
    let key = ''
    try {
      const word = parseAudioCacheWord(url)
      if (!word) return Promise.resolve(null)
      key = hashAudioCacheKey(word)
      const hit = this.readCachePath(key)
      if (hit) return Promise.resolve(hit)
    } catch {
      return Promise.resolve(null)
    }
    const task = this.cacheTasks.get(key)
    if (!task || this.runningDownloadKey !== key) return Promise.resolve(null)
    return new Promise<string | null>((resolve) => {
      let settled = false
      const timer = setTimeout(() => {
        if (settled) return
        settled = true
        try { resolve(this.readCachePath(key)) } catch { resolve(null) }
      }, AUDIO_WAIT_CACHE_TIMEOUT)
      const done = (path: string | null) => {
        if (settled) return
        settled = true
        clearTimeout(timer)
        try { resolve(path || this.readCachePath(key)) } catch { resolve(path) }
      }
      task.then(done, () => done(null))
    })
  }

  /** 单次播放：出错或「长时间无进展」视为失败，由上层决定是否重试（可带断点续播） */
  private playOnce(url: string, rate = 1, startTime = 0, isOnline = true): Promise<void> {
    return new Promise((resolve, reject) => {
      this.innerStreamCleanup?.()
      // 先停止并销毁旧实例，避免旧实例的 onEnded 把新引用清掉导致 stop() 失效
      if (this.innerAudio) {
        try { this.innerAudio.stop() } catch { /* ignore */ }
        try { this.innerAudio.destroy?.() } catch { /* ignore */ }
        this.innerAudio = null
      }

      let audio: any
      try {
        audio = uni.createInnerAudioContext()
      } catch (e) {
        reject(e)
        return
      }
      this.innerAudio = audio
      // 不发送 servicewechat Referer：百度等免费 TTS 对微信 Referer 防盗链返回空 HTML
      try { audio.referrerPolicy = 'no-referrer' } catch { /* 低版本基础库忽略 */ }

      let settled = false
      let lastTime = 0
      let timer: ReturnType<typeof setTimeout> | null = null
      const token = isOnline ? {} : null
      let streamEnded = false
      const endOnline = () => {
        if (streamEnded) return
        streamEnded = true
        if (this.innerStreamCleanup === endOnline) this.innerStreamCleanup = null
        if (token) endOnlineStream(token)
      }
      if (token) {
        beginOnlineStream(token)
        this.innerStreamCleanup = endOnline
      }
      const clearWatchdog = () => {
        if (timer) { clearTimeout(timer); timer = null }
      }
      // 看门狗按「无进展」计时：时间推进/可播事件都会重置，长音频不会被误杀
      const armWatchdog = () => {
        clearWatchdog()
        timer = setTimeout(() => {
          if (settled) return
          settled = true
          endOnline()
          try { audio.stop() } catch { /* ignore */ }
          try { audio.destroy?.() } catch { /* ignore */ }
          if (this.innerAudio === audio) this.innerAudio = null
          const err: any = new Error('audio play stall timeout')
          err.lastTime = lastTime
          reject(err)
        }, AUDIO_PLAY_TIMEOUT)
      }
      armWatchdog()

      // 语速延迟到开始播放后再设置：部分机型 play 前赋 playbackRate 会导致全程无声
      const targetRate = typeof rate === 'number' ? Math.min(2, Math.max(0.5, rate)) : 1
      let rateApplied = false
      const applyRate = () => {
        if (rateApplied || targetRate === 1) return
        try { audio.playbackRate = targetRate; rateApplied = true } catch { /* 低版本基础库无 playbackRate，按原速播放 */ }
      }

      // 仅当回调来源仍是当前实例时才清理引用（防止重叠播放时互相覆盖）
      audio.onTimeUpdate(() => {
        if (settled) return
        applyRate() // 兜底：canplay/play 未触发的机型在首次进度回调时补设
        lastTime = Number(audio.currentTime) || lastTime
        armWatchdog()
      })
      audio.onCanplay(() => {
        if (settled) return
        applyRate()
        armWatchdog()
      })
      audio.onEnded(() => {
        if (settled) return
        settled = true
        clearWatchdog()
        endOnline()
        try { audio.destroy?.() } catch { /* ignore */ }
        if (this.innerAudio === audio) this.innerAudio = null
        resolve()
      })
      audio.onError((err: any) => {
        if (settled) return
        settled = true
        clearWatchdog()
        endOnline()
        try { audio.destroy?.() } catch { /* ignore */ }
        if (this.innerAudio === audio) this.innerAudio = null
        const e: any = err instanceof Error ? err : new Error(err?.errMsg || 'audio play error')
        e.lastTime = lastTime
        reject(e)
      })
      try {
        // 断点续播：InnerAudioContext 的 startTime 从指定秒数开始加载播放
        if (startTime > 0) {
          try { audio.startTime = startTime } catch { /* 低版本基础库不支持，退回从头播放 */ }
        }
        audio.src = url
        audio.play()
      } catch (e) {
        settled = true
        clearWatchdog()
        endOnline()
        reject(e)
      }
    })
  }

  /** 读取缓存路径并刷新 lastUsed；清理空文件/HTML 假音频/已丢失文件等坏缓存，任何异常返回 null 走在线播放 */
  private readCachePath(key: string): string | null {
    try {
      const entry = this.loadManifest()[key]
      if (!entry || !entry.filePath) return null
      if (entry.size === 0 || /\.html?(\?|#|$)/i.test(entry.filePath) || !this.localFileExists(entry.filePath)) {
        this.invalidateCacheKey(key)
        return null
      }
      entry.lastUsed = Date.now()
      // lastUsed 刷新只影响 LRU 顺序，允许落盘滞后：5 秒内多次命中合并成一次同步写
      if (Date.now() - this.lastManifestPersistAt > 5000) {
        this.persistManifest()
      }
      return entry.filePath
    } catch {
      return null
    }
  }

  /** 删除坏缓存清单项与本地文件（清理历史版本缓存的百度 0 字节 HTML 文件） */
  private invalidateCacheKey(key: string): void {
    try {
      const manifest = this.loadManifest()
      const entry = manifest[key]
      if (!entry) return
      delete manifest[key]
      if (entry.filePath) this.removeSavedFile(entry.filePath)
      this.persistManifest()
    } catch { /* 清理失败不影响播放 */ }
  }

  /** 本地文件是否仍存在（基础库支持 accessSync 时校验，避免系统清理文件后清单悬空） */
  private localFileExists(filePath: string): boolean {
    try {
      const fs = (uni as any).getFileSystemManager?.()
      if (fs && typeof fs.accessSync === 'function') {
        fs.accessSync(filePath)
      }
      return true
    } catch {
      return false
    }
  }

  /** 排队缓存下载：按 key 去重共享同一任务；front=true 插队（播放补缓存优先于后续预取） */
  private enqueueCacheDownload(url: string, key: string, front: boolean): Promise<string | null> {
    if (isBaiduWebTtsUrl(url)) return Promise.resolve(null)
    const existing = this.cacheTasks.get(key)
    if (existing) return existing
    let resolveTask!: (path: string | null) => void
    const task = new Promise<string | null>((resolve) => { resolveTask = resolve })
    this.cacheTasks.set(key, task)
    const item: CacheDownloadItem = { url, key, front, task, resolve: resolveTask }
    if (front) this.downloadQueue.unshift(item)
    else this.downloadQueue.push(item)
    this.scheduleIdlePump()
    return task
  }

  private scheduleIdlePump(): void {
    if (this.downloadIdleTimer) return
    this.downloadIdleTimer = setTimeout(() => {
      this.downloadIdleTimer = null
      this.pumpDownloadQueue()
    }, 0)
  }

  /** 在线流媒体与缓存下载互斥：有在线流时停掉在途下载并暂停队列；流全部结束后趁空闲间隙补缓存 */
  private handleOnlineStreamingChange(streaming: boolean): void {
    if (streaming) {
      if (this.downloadIdleTimer) {
        clearTimeout(this.downloadIdleTimer)
        this.downloadIdleTimer = null
      }
      try { this.abortActiveDownload?.() } catch { /* ignore */ }
      return
    }
    this.scheduleIdlePump()
  }

  /** 串行泵：同一时间只跑 1 个缓存下载且在线流媒体期间不启动，弱网不与流媒体抢带宽 */
  private pumpDownloadQueue(): void {
    if (this.downloadRunning) return
    if (isOnlineStreaming()) return
    const item = this.downloadQueue.shift()
    if (!item) return
    this.downloadRunning = true
    this.runningDownloadKey = item.key
    this.downloadAndCache(item.url, item.key)
      .then(path => item.resolve(path), () => item.resolve(null))
      .finally(() => {
        if (this.cacheTasks.get(item.key) === item.task) this.cacheTasks.delete(item.key)
        this.downloadRunning = false
        this.runningDownloadKey = null
        this.pumpDownloadQueue()
      })
  }

  /** 下载在线音频并保存为本地持久文件，全部容错：失败静默返回 null，不影响发音；返回本地路径供重播等待 */
  private async downloadAndCache(url: string, key: string): Promise<string | null> {
    try {
      const tempFilePath = await this.downloadFileWithTimeout(url)
      // 防盗链/错误页有时返回 200 但正文是 HTML/JSON（如百度带微信 Referer 返回 0 字节 .html），绝不当音频缓存
      if (/\.(?:html?|json)(\?|#|$)/i.test(tempFilePath)) return null

      const savedFilePath = await this.saveFileLocal(tempFilePath)
      if (!savedFilePath) return null

      this.toastQuotaIfHigh()
      const fileSize = await this.localFileSize(savedFilePath)
      if (fileSize === 0 || /\.html?(\?|#|$)/i.test(savedFilePath)) {
        this.removeSavedFile(savedFilePath)
        return null
      }
      const manifest = this.loadManifest()
      manifest[key] = { key, filePath: savedFilePath, lastUsed: Date.now(), size: fileSize ?? undefined }

      // 容量兜底：文件数或总字节任一超限，按最久未用淘汰并删除本地文件
      const byCount = pickLruEvictions(Object.values(manifest), AUDIO_CACHE_MAX_FILES)
      const byBytes = pickLruEvictionsForBytes(Object.values(manifest), AUDIO_CACHE_MAX_BYTES)
      const evicted = [...byBytes, ...byCount].filter(
        (item, i, arr) => arr.findIndex(x => x.key === item.key) === i,
      )
      for (const item of evicted) {
        delete manifest[item.key]
        this.removeSavedFile(item.filePath)
      }
      this.persistManifest()
      return savedFilePath
    } catch {
      // 缓存失败静默，下次播放仍走在线地址
      return null
    }
  }

  /** 下载临时文件（带超时与 abort）：弱网悬挂不得卡住整条缓存队列 */
  private downloadFileWithTimeout(url: string): Promise<string> {
    return new Promise<string>((resolve, reject) => {
      let settled = false
      let task: any = null
      const finish = (err: any, path?: string) => {
        if (settled) return
        settled = true
        clearTimeout(timer)
        if (this.abortActiveDownload === abortDownload) this.abortActiveDownload = null
        if (err) reject(err)
        else resolve(path as string)
      }
      const abortDownload = () => {
        try { task?.abort?.() } catch { /* ignore */ }
        finish(new Error('audio download aborted for online stream'))
      }
      this.abortActiveDownload = abortDownload
      const timer = setTimeout(() => {
        try { task?.abort?.() } catch { /* ignore */ }
        finish(new Error('audio download timeout'))
      }, AUDIO_DOWNLOAD_TIMEOUT)
      try {
        task = uni.downloadFile({
          url,
          success: (res: any) => {
            // dataLength 为 0 说明是空防盗链响应（如百度对微信 Referer 返回 0 字节），不当音频落盘
            const emptyBody = res && typeof res.dataLength === 'number' && res.dataLength === 0
            if (res && res.statusCode >= 200 && res.statusCode < 300 && res.tempFilePath && !emptyBody) {
              finish(null, res.tempFilePath)
            } else {
              finish(new Error(`downloadFile bad response status ${res?.statusCode}`))
            }
          },
          fail: (err: any) => finish(err instanceof Error ? err : new Error(err?.errMsg || 'downloadFile fail')),
        })
      } catch (e) {
        finish(e)
      }
    })
  }

  /** 保存临时文件为持久文件：优先 FileSystemManager.saveFile，缺失时回退 uni.saveFile（兼容抖音/微信差异），均失败返回 null */
  private async saveFileLocal(tempFilePath: string): Promise<string | null> {
    try {
      const fs = (uni as any).getFileSystemManager?.()
      if (fs && typeof fs.saveFile === 'function') {
        const saved = await new Promise<string | null>((resolve) => {
          fs.saveFile({
            tempFilePath,
            success: (res: any) => resolve(res?.savedFilePath || null),
            fail: () => resolve(null),
          })
        })
        if (saved) return saved
      }
    } catch {
      // 继续尝试 uni.saveFile
    }
    try {
      if (typeof (uni as any).saveFile === 'function') {
        return await new Promise<string | null>((resolve) => {
          uni.saveFile({
            tempFilePath,
            success: (res: any) => resolve(res?.savedFilePath || null),
            fail: () => resolve(null),
          })
        })
      }
    } catch {
      // ignore
    }
    return null
  }

  /** 删除本地持久文件，逐个 API 尝试，全部容错 */
  private removeSavedFile(filePath: string): void {
    try {
      const fs = (uni as any).getFileSystemManager?.()
      if (fs && typeof fs.removeSavedFile === 'function') {
        fs.removeSavedFile({ filePath, fail: () => { /* ignore */ } })
        return
      }
    } catch { /* ignore */ }
    try {
      if (typeof (uni as any).removeSavedFile === 'function') {
        uni.removeSavedFile({ filePath, fail: () => { /* ignore */ } })
      }
    } catch { /* ignore */ }
  }

  /** 查询本地文件字节数：优先 FileSystemManager.stat，缺失时回退 getFileInfo；拿不到返回 null */
  private localFileSize(filePath: string): Promise<number | null> {
    return new Promise((resolve) => {
      const fs = (uni as any).getFileSystemManager?.()
      if (fs && typeof fs.stat === 'function') {
        try {
          fs.stat({
            path: filePath,
            success: (res: any) => resolve(typeof res?.stats?.size === 'number' ? res.stats.size : null),
            fail: () => this.getFileInfoSize(filePath, resolve),
          })
          return
        } catch {
          // fall through
        }
      }
      this.getFileInfoSize(filePath, resolve)
    })
  }

  /** getFileInfo 兜底取文件大小 */
  private getFileInfoSize(filePath: string, resolve: (n: number | null) => void): void {
    try {
      const fs = (uni as any).getFileSystemManager?.()
      if (fs && typeof fs.getFileInfo === 'function') {
        fs.getFileInfo({
          filePath,
          success: (res: any) => resolve(typeof res?.size === 'number' ? res.size : null),
          fail: () => resolve(null),
        })
        return
      }
    } catch { /* ignore */ }
    resolve(null)
  }

  private loadManifest(): Record<string, AudioCacheEntry> {
    if (this.cacheManifest) return this.cacheManifest
    try {
      const data = uni.getStorageSync(AUDIO_CACHE_MANIFEST_KEY)
      this.cacheManifest = data && typeof data === 'object' ? data : {}
    } catch {
      this.cacheManifest = {}
    }
    return this.cacheManifest ?? {}
  }

  private persistManifest(): void {
    this.lastManifestPersistAt = Date.now()
    try {
      uni.setStorageSync(AUDIO_CACHE_MANIFEST_KEY, this.cacheManifest || {})
    } catch {
      // 清单写失败不影响发音，下次缓存命中失败会自动回退在线播放
    }
  }

  private toastFailThrottled(): void {
    const now = Date.now()
    if (now - this.lastFailToastAt < AUDIO_FAIL_TOAST_INTERVAL) return
    this.lastFailToastAt = now
    try {
      ;(uni as any).showToast?.({ title: '发音加载失败，请检查网络', icon: 'none', duration: 2000 })
    } catch {
      // ignore
    }
  }

  /** 存储配额过高时节流提示一次（只提示，不影响正常写入） */
  private toastQuotaIfHigh(): void {
    const now = Date.now()
    if (now - this.lastQuotaToastAt < QUOTA_TOAST_INTERVAL) return
    try {
      const info: any = (uni as any).getStorageInfoSync?.()
      const warning = storageQuotaWarning(Number(info?.currentSize), Number(info?.limitSize))
      if (!warning) return
      this.lastQuotaToastAt = now
      ;(uni as any).showToast?.({ title: warning, icon: 'none', duration: 2500 })
    } catch {
      // ignore
    }
  }
}

let _ttsAdapter: TtsAdapter | null = null

export function getTtsAdapter(): TtsAdapter {
  if (!_ttsAdapter) {
    _ttsAdapter = new MiniProgramTtsAdapter()
  }
  return _ttsAdapter
}

export function setTtsAdapter(adapter: TtsAdapter): void {
  resetAudioNetworkCoordinator()
  _ttsAdapter = adapter
}

// ==================== 适配器注册 ====================

export function registerMobileAdapters() {
  const adapter = new MiniProgramDbAdapter()
  setDbAdapter(adapter)
  // 延后执行，避开首屏读取；24 小时阈值由 cleanupOrphanChunks 内部保证不误删新写入
  setTimeout(() => {
    const removed = adapter.cleanupOrphanChunks()
    if (removed > 0) console.info(`[db] 已清理 ${removed} 个无主分片`)
  }, 5000)
}
