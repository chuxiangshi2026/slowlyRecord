/**
 * 词库远程下载（jsDelivr CDN 缓存 GitHub 仓库）
 *
 * 英语词库读取 mobile/wordbank-json/，多语言与口语句库（spoken-*）复用 public/wordbanks/。
 * jsDelivr 自动缓存 GitHub 内容，国内有 CDN 节点，比 raw.githubusercontent.com 稳定。
 * 首次下载后缓存到本地 storage，之后离线可用。
 * 主域在境内部分运营商网络不通（手机流量尤甚），下载/清单统一经 cdnUrlVariants 按
 * 主域 → jsd.onmicrosoft.cn → fastly.jsdelivr.net 依次重试（与音频链路一致的容灾）。
 *
 * 域名白名单：小程序后台需把 jsDelivr 主域与两个镜像域都加入 downloadFile 合法域名（已配置）。
 */

const JSDELIVR_BASE = 'https://cdn.jsdelivr.net/gh/chuxiangshi2026/slowlyRecord@master/mobile/wordbank-json'
const PUBLIC_WORDBANK_BASE = 'https://cdn.jsdelivr.net/gh/chuxiangshi2026/slowlyRecord@master/public/wordbanks'
const CACHE_KEY_PREFIX = 'slowlyrecord_remote_wordbank_'
const CACHE_INDEX_KEY = 'slowlyrecord_remote_wordbank_index'
// 微信 storage 单 key 上限按字节计 1MB，超出需分块；按 UTF-8 字节切分并留余量
//（多字节词库用字符数会严重低估体积，见 bug-list-2026-11-25 D15）
const CHUNK_SIZE = 800 * 1024

/** 词库清单条目（与 index.json 一致） */
import { splitStringByUtf8Bytes } from '@/adapters/index'
import { cdnUrlVariants } from '@/utils/cdn-mirror'
import { getProfile, type LanguageCode } from '@/utils/language'
import { sha256Hex, utf8Decode } from './sha256'
import remoteCatalogJson from '../data/remote-content-catalog.json'
// 随包内置的清单快照（约 5KB）：首屏先展示，远端刷新只负责更新，弱网/慢 CDN 时不再空白
import bundledIndexJson from '../../wordbank-json/index.json'

export interface RemoteWordBankInfo {
  id: string
  name: string
  wordCount: number
  sizeKB: number
  language?: LanguageCode
  /** 带预合成连读音频（public/speech-audio/<id>/），播放时优先于在线 TTS */
  speechAudio?: boolean
  /** 来自内嵌 L1 远程目录：按固定 commit URL + SHA-256 校验下载，界面显示「在线按需」 */
  onlineOnDemand?: boolean
}

/** 词库分类（英语按用途分，非英语按语种分） */
export interface BankCategory {
  id: string
  label: string
}

export const BANK_CATEGORIES: BankCategory[] = [
  { id: 'exam', label: '考试' },
  { id: 'level', label: '分级' },
  { id: 'oral', label: '口语句型' },
  { id: 'dev', label: '程序员' },
  { id: 'life', label: '生活场景' },
  { id: 'other', label: '其他' },
]

/** 英语词库 id → 分类 */
const EN_CATEGORY_BY_ID: Record<string, string> = {
  // 考试（中高考/四六级/考研/出国/公考）
  zhongkao: 'exam', gaokao: 'exam', cet4: 'exam', cet6: 'exam',
  kaoyan: 'exam', zsb: 'exam', kaogong: 'exam', ielts: 'exam',
  'ielts-topics': 'exam', toefl: 'exam', 'toefl-academic': 'exam',
  gre: 'exam', gmat: 'exam', sat: 'exam', bec: 'exam',
  // 分级词库
  level4: 'level', level8: 'level',
  // 口语与句型
  'oral-basic': 'oral', 'oral-intermediate': 'oral', 'oral-advanced': 'oral',
  'common-phrases': 'oral', collocations: 'oral', 'phrasal-verbs': 'oral',
  idioms: 'oral', 'sentence-patterns': 'oral', roots: 'oral',
  'spoken-reductions-1': 'oral', 'spoken-reactions-1': 'oral',
  'spoken-reductions-2': 'oral', 'spoken-elision-1': 'oral',
  'spoken-liaison-1': 'oral', 'spoken-reactions-2': 'oral',
  // 程序员
  'tech-vocab': 'dev', 'dev-phrases': 'dev', 'dev-status': 'dev',
  'dev-debugging': 'dev', 'dev-reading': 'dev', 'dev-discussion': 'dev',
  // 生活场景
  dining: 'life', shopping: 'life', transport: 'life',
}

/** 词库所属分类：非英语按语种（lang:ja 等），英语按用途，未收录 id 归「其他」 */
export function categoryIdOf(bank: RemoteWordBankInfo): string {
  const lang = bank.language || 'en'
  if (lang !== 'en') return `lang:${lang}`
  return EN_CATEGORY_BY_ID[bank.id] ?? 'other'
}

/** 从清单构建出现的分类 tab（固定顺序：英语汇总 → 英语用途分类 → 语种分类） */
export function buildCategoryTabs(list: RemoteWordBankInfo[]): BankCategory[] {
  const present = new Set(list.map(categoryIdOf))
  const tabs = BANK_CATEGORIES.filter((c) => present.delete(c.id))
  // 剩余的是语种分类，按清单中首次出现顺序补齐
  for (const bank of list) {
    const id = categoryIdOf(bank)
    if (present.has(id)) {
      present.delete(id)
      tabs.push({ id, label: getProfile(bank.language || 'en').nameZh })
    }
  }
  // 有英语词库时在最前面补「英语」汇总 tab（与非英语语种 tab 对齐，英语用途分类是其细分）
  if (list.some((bank) => (bank.language || 'en') === 'en')) {
    tabs.unshift({ id: 'lang:en', label: '英语' })
  }
  return tabs
}

/** 不在 mobile/wordbank-json 清单、数据复用桌面端 public/wordbanks 的词库（多语言词库 + 口语连读/反应句库） */
export const PUBLIC_HOSTED_BANKS: RemoteWordBankInfo[] = [
  { id: 'jlpt-n5', name: 'JLPT N5', wordCount: 700, sizeKB: 61, language: 'ja' },
  { id: 'jlpt-n4', name: 'JLPT N4', wordCount: 1169, sizeKB: 114, language: 'ja' },
  { id: 'jlpt-n3', name: 'JLPT N3', wordCount: 1441, sizeKB: 143, language: 'ja' },
  { id: 'ru-a1', name: '俄语 A1', wordCount: 471, sizeKB: 56, language: 'ru' },
  { id: 'ru-a2', name: '俄语 A2', wordCount: 303, sizeKB: 38, language: 'ru' },
  { id: 'es-a1', name: '西语 A1', wordCount: 391, sizeKB: 38, language: 'es' },
  { id: 'es-a2', name: '西语 A2', wordCount: 749, sizeKB: 76, language: 'es' },
  { id: 'fr-a1', name: '法语 A1', wordCount: 514, sizeKB: 51, language: 'fr' },
  { id: 'fr-a2', name: '法语 A2', wordCount: 799, sizeKB: 81, language: 'fr' },
  { id: 'ja-common-phrases', name: '日语常用短语', wordCount: 157, sizeKB: 12, language: 'ja' },
  { id: 'ja-collocations', name: '日语固定搭配', wordCount: 142, sizeKB: 11, language: 'ja' },
  { id: 'ja-sentences', name: '日语常用句子', wordCount: 167, sizeKB: 17, language: 'ja' },
  { id: 'ru-common-phrases', name: '俄语常用短语', wordCount: 204, sizeKB: 21, language: 'ru' },
  { id: 'ru-collocations', name: '俄语固定搭配', wordCount: 179, sizeKB: 17, language: 'ru' },
  { id: 'ru-sentences', name: '俄语常用句子', wordCount: 135, sizeKB: 18, language: 'ru' },
  { id: 'es-common-phrases', name: '西语常用短语', wordCount: 220, sizeKB: 20, language: 'es' },
  { id: 'es-collocations', name: '西语固定搭配', wordCount: 149, sizeKB: 13, language: 'es' },
  { id: 'es-sentences', name: '西语常用句子', wordCount: 136, sizeKB: 16, language: 'es' },
  { id: 'fr-common-phrases', name: '法语常用短语', wordCount: 213, sizeKB: 19, language: 'fr' },
  { id: 'fr-collocations', name: '法语固定搭配', wordCount: 166, sizeKB: 14, language: 'fr' },
  { id: 'fr-sentences', name: '法语常用句子', wordCount: 135, sizeKB: 16, language: 'fr' },
  // 英语口语（连读弱读 / 略读省音 / 连读规则 / 高频反应句），桌面端同文件，配套预合成自然连读音频（speechAudio）
  { id: 'spoken-reductions-1', name: '连读弱读 500 句', wordCount: 500, sizeKB: 54, language: 'en', speechAudio: true },
  { id: 'spoken-reactions-1', name: '口语反应 500 句', wordCount: 500, sizeKB: 43, language: 'en', speechAudio: true },
  { id: 'spoken-reductions-2', name: '连读弱读 500 句 II', wordCount: 500, sizeKB: 70, language: 'en', speechAudio: true },
  { id: 'spoken-elision-1', name: '略读省音 500 句', wordCount: 500, sizeKB: 79, language: 'en', speechAudio: true },
  { id: 'spoken-liaison-1', name: '连读规则 500 句', wordCount: 500, sizeKB: 53, language: 'en', speechAudio: true },
  { id: 'spoken-reactions-2', name: '口语反应 500 句 II', wordCount: 500, sizeKB: 45, language: 'en', speechAudio: true },
]

/** 词库是否带预合成连读音频（public/speech-audio/<id>/，见 utils/speech-audio.ts） */
export function hasSpeechAudio(bankId: string): boolean {
  return !!bankId && PUBLIC_HOSTED_BANKS.some((bank) => bank.id === bankId && bank.speechAudio === true)
}

function readCachedIds(): string[] {
  try {
    const raw = uni.getStorageSync(CACHE_INDEX_KEY)
    const ids = Array.isArray(raw) ? raw : (typeof raw === 'string' && raw ? JSON.parse(raw) : [])
    return Array.isArray(ids) ? ids.filter((id: unknown): id is string => typeof id === 'string') : []
  } catch {
    return []
  }
}

/**
 * 已缓存的词库 id 列表。
 * 自愈：导入成功后会删除原始 JSON 缓存，若列表没同步就会显示「已下载」但点开重新下载，
 * 这里按缓存是否真的存在过滤一次（并回写），避免界面与实际状态不一致。
 */
export function getCachedBankIds(): string[] {
  const ids = readCachedIds()
  const alive = ids.filter((id) => {
    try { return !!uni.getStorageSync(CACHE_KEY_PREFIX + id) } catch { return false }
  })
  if (alive.length !== ids.length) {
    try { uni.setStorageSync(CACHE_INDEX_KEY, JSON.stringify(alive)) } catch { /* ignore */ }
  }
  return alive
}

/** 标记词库已缓存 */
function markCached(id: string) {
  const ids = readCachedIds()
  if (!ids.includes(id)) {
    ids.push(id)
    try { uni.setStorageSync(CACHE_INDEX_KEY, JSON.stringify(ids)) } catch { /* ignore */ }
  }
}

/** 从本地缓存读取词库（未缓存返回 null）；兼容分块与旧版整存两种形态 */
export function loadCachedWordBank(id: string): any[] | null {
  try {
    const raw = uni.getStorageSync(CACHE_KEY_PREFIX + id)
    if (!raw) return null
    // 分块形态：主 key 存 {_chunks, _chunkKeys} 元信息
    if (typeof raw === 'object' && raw._chunkKeys) {
      // 分片数与 key 列表必须一致，防止半截写入被误当完整缓存（bug-list-2026-11-25 14.4）
      if (!Array.isArray(raw._chunkKeys) || raw._chunkKeys.length !== raw._chunks) return null
      let joined = ''
      for (const chunkKey of raw._chunkKeys) {
        const part = uni.getStorageSync(chunkKey)
        if (typeof part !== 'string' || !part) return null
        joined += part
      }
      const data = JSON.parse(joined)
      return Array.isArray(data) ? data : null
    }
    const data = typeof raw === 'string' ? JSON.parse(raw) : raw
    return Array.isArray(data) ? data : null
  } catch {
    return null
  }
}

/** 写入缓存，超上限自动按 UTF-8 字节分块（level8 等大词库整存必然写失败） */
function saveCacheWithChunks(id: string, jsonStr: string): void {
  const key = CACHE_KEY_PREFIX + id
  const chunks = splitStringByUtf8Bytes(jsonStr, CHUNK_SIZE)
  if (chunks.length <= 1) {
    uni.setStorageSync(key, chunks[0] ?? jsonStr)
    markCached(id)
    return
  }
  const chunkKeys: string[] = []
  try {
    chunks.forEach((chunk, i) => {
      const chunkKey = `${key}__chunk__${i}`
      chunkKeys.push(chunkKey)
      uni.setStorageSync(chunkKey, chunk)
    })
    uni.setStorageSync(key, { _chunks: chunkKeys.length, _chunkKeys: chunkKeys })
    markCached(id)
  } catch (e) {
    // 失败清理残留分块，避免半成品缓存
    chunkKeys.forEach((chunkKey) => { try { uni.removeStorageSync(chunkKey) } catch { /* ignore */ } })
    throw e
  }
}

/** 删除词库缓存（含分块） */
export function removeCachedWordBank(id: string): void {
  const key = CACHE_KEY_PREFIX + id
  try {
    const raw = uni.getStorageSync(key)
    if (raw && typeof raw === 'object' && raw._chunkKeys) {
      for (const chunkKey of raw._chunkKeys) {
        try { uni.removeStorageSync(chunkKey) } catch { /* ignore */ }
      }
    }
    uni.removeStorageSync(key)
  } catch { /* ignore */ }
  // 同步从「已下载」列表移除：导入成功后缓存被删，界面若仍显示已下载，再点会重新下载并可能报错
  try {
    const ids = readCachedIds()
    const next = ids.filter((x) => x !== id)
    if (next.length !== ids.length) uni.setStorageSync(CACHE_INDEX_KEY, JSON.stringify(next))
  } catch { /* ignore */ }
}

/** 单次下载（一个 URL）；retryable=true 的错误换镜像域可能有效，false 的（如解析失败）重试无意义 */
function downloadOnce(url: string, onProgress?: (percent: number) => void): Promise<{ data: any[]; raw: string }> {
  return new Promise((resolve, reject) => {
    const rejectRetryable = (e: Error) => { (e as any).retryable = true; reject(e) }
    if (typeof (uni as any).getFileSystemManager !== 'function') {
      uni.request({
        url,
        timeout: 60000,
        success: (res: any) => {
          if (res.statusCode !== 200) { rejectRetryable(new Error(`下载失败（${res.statusCode}）`)); return }
          try {
            const data = typeof res.data === 'string' ? JSON.parse(res.data) : res.data
            if (!Array.isArray(data) || data.length === 0) throw new Error('词库内容为空或格式错误')
            resolve({ data, raw: typeof res.data === 'string' ? res.data : JSON.stringify(res.data) })
          } catch (e: any) {
            reject(new Error(`解析失败：${e.message}`))
          }
        },
        fail: () => rejectRetryable(new Error('下载失败')),
      })
      return
    }
    const task = uni.downloadFile({
      url,
      success: (res) => {
        if (res.statusCode !== 200) {
          // 403/429 多为 jsDelivr 对同一出口 IP 的限流，换镜像域通常可绕过
          rejectRetryable(new Error(res.statusCode === 403 || res.statusCode === 429
            ? `下载被限流（${res.statusCode}），请稍后重试`
            : `下载失败（${res.statusCode}）`))
          return
        }
        // 读取文件内容并解析
        uni.getFileSystemManager().readFile({
          filePath: res.tempFilePath,
          encoding: 'utf-8',
          success: (readRes) => {
            try {
              const data = JSON.parse(readRes.data as string)
              if (!Array.isArray(data)) throw new Error('格式错误')
              // 空词库（如历史遗留的 newConcept.json = []）不能当成下载成功，否则会被标记已下载并导入 0 词
              if (data.length === 0) throw new Error('词库文件为空')
              resolve({ data, raw: readRes.data as string })
            } catch (e: any) {
              // 内容类错误：各镜像同一份内容，重试结果一样，直接失败
              reject(new Error(`解析失败：${e.message}`))
            }
          },
          fail: () => rejectRetryable(new Error('读取下载文件失败')),
        })
      },
      fail: (err) => {
        const msg = err.errMsg || ''
        // 网络层失败（主域不通/超时/未加白名单）：换镜像域重试
        rejectRetryable(new Error(msg.includes('domain') || msg.includes('url not')
          ? '请先在小程序后台把 jsDelivr 主域与镜像域加入 downloadFile 合法域名'
          : `下载失败：${msg}`))
      },
    })
    if (onProgress && task && typeof task.onProgressUpdate === 'function') {
      task.onProgressUpdate((res) => onProgress(res.progress))
    }
  })
}

/**
 * 带例句版词库白名单（大词库不随包附带例句，按需从 CDN 下载）。
 * 合成 id 规则：${baseId}-ex，对应文件 ${baseId}-examples.json，缓存 key 独立隔离。
 */
export const EXAMPLES_VARIANT_BANK_IDS: ReadonlySet<string> = new Set([
  'level8', 'toefl', 'gre', 'sat', 'kaoyan', 'ielts',
])

/** 合成 id（xxx-ex）→ 实际词库 id；用于分类/音频等依赖原始 id 的场景 */
export function baseBankId(id: string): string {
  return id.endsWith('-ex') ? id.slice(0, -3) : id
}

/** 是否带例句版合成 id */
export function isExamplesVariantId(id: string): boolean {
  return id.endsWith('-ex') && EXAMPLES_VARIANT_BANK_IDS.has(baseBankId(id))
}

/**
 * 下载词库 JSON（带进度回调），成功后写入缓存。
 * jsDelivr 主域在境内部分运营商网络（尤其手机流量）不通，按 主域 → 镜像域 依次重试（与音频链路一致）。
 */
export async function downloadWordBank(
  id: string,
  onProgress?: (percent: number) => void,
): Promise<any[]> {
  const isExamples = isExamplesVariantId(id)
  const baseId = baseBankId(id)
  // 带例句版文件名 ${baseId}-examples.json；缓存 key 用合成 id 天然隔离
  const fileName = isExamples ? `${baseId}-examples` : id
  const base = PUBLIC_HOSTED_BANKS.some(bank => bank.id === baseId) ? PUBLIC_WORDBANK_BASE : JSDELIVR_BASE
  const urls = cdnUrlVariants(`${base}/${fileName}.json`)
  let lastError: Error | null = null
  for (const url of urls) {
    try {
      const { data, raw } = await downloadOnce(url, onProgress)
      // 写缓存（超 1MB 自动分块，level8 等大词库整存必然写失败）
      try {
        saveCacheWithChunks(id, raw)
      } catch {
        // 缓存写失败不阻塞，下次重新下
      }
      return data
    } catch (e: any) {
      lastError = e
      if (!e?.retryable) break
    }
  }
  throw lastError ?? new Error('下载失败')
}

/**
 * 获取词库：优先本地缓存，未缓存则下载。
 * L1 远程目录中的条目走固定 commit URL + SHA-256 校验的 downloadRemoteCatalogBank，
 * 不调用旧的 downloadWordBank（旧 base 为 @master 且无目录校验）。
 */
export async function getWordBank(
  id: string,
  onProgress?: (percent: number) => void,
): Promise<any[]> {
  const cached = loadCachedWordBank(id)
  if (cached && cached.length > 0) return cached
  // 空缓存（旧版本把空文件写进了 storage）视为无效，清掉后重新下载
  if (cached) removeCachedWordBank(id)
  if (listRemoteCatalogBanks().some((bank) => bank.id === id)) {
    const words = await downloadRemoteCatalogBank(id)
    try {
      saveCacheWithChunks(id, JSON.stringify(words))
    } catch {
      // 缓存写失败不阻塞，下次重新下
    }
    return words
  }
  return downloadWordBank(id, onProgress)
}

/**
 * 上次成功拉到的清单（刷新失败时兜底，避免线上弱网/域名异常时列表整块消失）
 */
const INDEX_CACHE_KEY = 'slowlyrecord_remote_wordbank_index_list'

/** L1 远程目录条目 → 词库清单项（界面用「在线按需」标记） */
export function catalogBanksAsInfo(): RemoteWordBankInfo[] {
  return listRemoteCatalogBanks().map((item) => ({
    id: item.id,
    name: item.name,
    wordCount: item.wordCount,
    sizeKB: Math.ceil(item.bytes / 1024),
    language: item.language,
    onlineOnDemand: true,
  }))
}

/**
 * 合并旧远程/内置清单、托管词库与内嵌 L1 目录。
 * 同 id 时目录条目覆盖（目录是权威来源，含已降级的存量库），保证零重复。
 */
function mergeIndex(data: RemoteWordBankInfo[]): RemoteWordBankInfo[] {
  const merged = new Map<string, RemoteWordBankInfo>()
  for (const bank of data) {
    if (!merged.has(bank.id)) merged.set(bank.id, { ...bank, language: bank.language || 'en' })
  }
  for (const bank of PUBLIC_HOSTED_BANKS) {
    if (!merged.has(bank.id)) merged.set(bank.id, bank)
  }
  for (const bank of catalogBanksAsInfo()) {
    merged.set(bank.id, bank)
  }
  return [...merged.values()]
}

/** downloadFile 通道读 JSON：与词库下载共用 downloadFile 合法域名，不额外依赖 request 域名 */
function fetchJsonByDownload(url: string): Promise<any | null> {
  return new Promise((resolve) => {
    if (typeof (uni as any).getFileSystemManager !== 'function') {
      resolve(null)
      return
    }
    try {
      uni.downloadFile({
        url,
        success: (res) => {
          if (res.statusCode !== 200) return resolve(null)
          try {
            (uni as any).getFileSystemManager().readFile({
              filePath: res.tempFilePath,
              encoding: 'utf-8',
              success: (readRes: any) => { try { resolve(JSON.parse(String(readRes.data))) } catch { resolve(null) } },
              fail: () => resolve(null),
            })
          } catch {
            resolve(null)
          }
        },
        fail: () => resolve(null),
      })
    } catch {
      resolve(null)
    }
  })
}

/** request 通道读 JSON（备用）；部分环境把 JSON 当字符串返回，这里统一兜住 */
function fetchJsonByRequest(url: string): Promise<any | null> {
  return new Promise((resolve) => {
    uni.request({
      url,
      dataType: 'json',
      success: (res) => {
        if (res.statusCode !== 200) return resolve(null)
        const data: any = res.data
        if (typeof data === 'string') {
          try { resolve(JSON.parse(data)) } catch { resolve(null) }
          return
        }
        resolve(data)
      },
      fail: () => resolve(null),
    })
  })
}

/** 随包内置的清单（已补齐托管词库），首屏与所有网络通道失败时都用它 */
export function getBundledIndex(): RemoteWordBankInfo[] {
  const rows = Array.isArray(bundledIndexJson) ? bundledIndexJson as RemoteWordBankInfo[] : []
  return mergeIndex(rows)
}

function readCachedIndex(): RemoteWordBankInfo[] | null {
  try {
    const raw = uni.getStorageSync(INDEX_CACHE_KEY)
    const parsed = typeof raw === 'string' && raw ? JSON.parse(raw) : raw
    return Array.isArray(parsed) && parsed.length ? parsed : null
  } catch {
    return null
  }
}

/**
 * 拉取远程词库清单，并补齐清单外的托管词库（多语言 + 口语句库）。
 * 线上小程序 request 与 downloadFile 是两套合法域名，词库文件走 downloadFile 已配好，
 * 清单此前只走 request，缺 request 域名时整页刷不出来；现改为 downloadFile 优先、request 兜底，
 * 两者都失败再退回上次成功的清单。
 */
/** 远端清单成功：补齐托管词库并缓存，供下次网络失败时兜底 */
function mergeAndCacheIndex(data: RemoteWordBankInfo[]): RemoteWordBankInfo[] {
  const list = mergeIndex(data)
  try { uni.setStorageSync(INDEX_CACHE_KEY, JSON.stringify(list)) } catch { /* 超配额时忽略，不影响本次展示 */ }
  return list
}

export async function fetchRemoteIndex(): Promise<RemoteWordBankInfo[] | null> {
  // 主域不通时依次换镜像域；downloadFile 通道优先（词库文件本来就走这条域名白名单）
  const urls = cdnUrlVariants(`${JSDELIVR_BASE}/index.json`)
  for (const url of urls) {
    const data = await fetchJsonByDownload(url)
    if (Array.isArray(data)) return mergeAndCacheIndex(data as RemoteWordBankInfo[])
  }
  for (const url of urls) {
    const data = await fetchJsonByRequest(url)
    if (Array.isArray(data)) return mergeAndCacheIndex(data as RemoteWordBankInfo[])
  }
  return readCachedIndex() ?? getBundledIndex()
}

/** L1 远程按需内容目录条目（与 src/constants/remote-content-catalog.json 字节一致同步） */
export interface RemoteCatalogBank {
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
  dataCommit: string
  licenseId: string
  storeRemoteApproved: boolean
}

const CATALOG_ALLOWED_PREFIXES = ['content-remote/wordbanks/', 'public/wordbanks/']
const CATALOG_JSDELIVR_PREFIX = 'https://cdn.jsdelivr.net'
const CATALOG_MIRRORS = ['https://cdn.jsdmirror.com', 'https://jsd.onmicrosoft.cn', 'https://fastly.jsdelivr.net']
const CATALOG_MAX_BYTES = 5 * 1024 * 1024

/** 内嵌 L1 目录（不返回词条正文） */
export function listRemoteCatalogBanks(): RemoteCatalogBank[] {
  return ((remoteCatalogJson as any).items || []) as RemoteCatalogBank[]
}

function catalogUrlVariants(item: RemoteCatalogBank): string[] {
  const primary = `${CATALOG_JSDELIVR_PREFIX}/gh/chuxiangshi2026/slowlyRecord@${item.dataCommit}/${item.file}`
  return [primary, ...CATALOG_MIRRORS.map((h) => h + primary.slice(CATALOG_JSDELIVR_PREFIX.length))]
}

/**
 * 原生桥接返回的字节转 Uint8Array：兼容跨 realm ArrayBuffer（微信原生返回对象 instanceof ArrayBuffer 可能为 false）、
 * TypedArray/DataView 视图与普通数组。不能用 data instanceof ArrayBuffer 作为唯一判据。
 */
export function toRemoteBytes(data: unknown): Uint8Array | null {
  if (!data) return null
  try {
    if (ArrayBuffer.isView(data)) {
      return new Uint8Array(data.buffer, data.byteOffset, data.byteLength)
    }
    if (Object.prototype.toString.call(data) === '[object ArrayBuffer]') {
      return new Uint8Array(data as ArrayBuffer)
    }
    if (Array.isArray(data)) return new Uint8Array(data)
  } catch { /* 转换失败落 null */ }
  return null
}

/** 单次下载原始字节（不指定 encoding 取 ArrayBuffer，保证 SHA 针对原始字节） */
function downloadCatalogOnce(url: string): Promise<Uint8Array> {
  return new Promise((resolve, reject) => {
    const fail = (retryable: boolean, msg: string) => {
      const e: any = new Error(msg)
      e.retryable = retryable
      reject(e)
    }
    if (typeof (uni as any).getFileSystemManager === 'function') {
      uni.downloadFile({
        url,
        success: (res) => {
          if (res.statusCode !== 200) return fail(true, `下载失败（${res.statusCode}）`)
          try {
            (uni as any).getFileSystemManager().readFile({
              filePath: res.tempFilePath,
              success: (readRes: any) => {
                const bytes = toRemoteBytes(readRes?.data)
                if (bytes) resolve(bytes)
                else fail(true, '读取下载文件字节失败')
              },
              fail: () => fail(true, '读取下载文件失败'),
            })
          } catch {
            fail(true, '读取下载文件异常')
          }
        },
        fail: (err: any) => fail(true, err?.errMsg || '下载失败'),
      })
      return
    }
    uni.request({
      url,
      responseType: 'arraybuffer',
      success: (res: any) => {
        if (res.statusCode !== 200) return fail(true, `下载失败（${res.statusCode}）`)
        const bytes = toRemoteBytes(res.data)
        if (bytes) resolve(bytes)
        else fail(true, '响应不是字节数组')
      },
      fail: () => fail(true, '下载失败'),
    })
  })
}

/**
 * 下载 L1 远程目录条目：固定 commit URL + 镜像容灾 + bytes/SHA-256 校验。
 * 绝不调用旧 downloadWordBank / saveCacheWithChunks，也不写旧缓存；
 * 校验通过后返回词库数组，由调用方按「只新增不覆盖」导入本地词库 DB。
 */
export async function downloadRemoteCatalogBank(id: string): Promise<any[]> {
  const item = listRemoteCatalogBanks().find((b) => b.id === id)
  if (!item) throw new Error(`L1 远程目录中不存在: ${id}`)
  if (!CATALOG_ALLOWED_PREFIXES.some((p) => item.file.startsWith(p)) || item.file.includes('..')) {
    throw new Error('非法远程文件路径')
  }
  if (!/^[0-9a-f]{40}$/i.test(item.dataCommit) || !/^[0-9a-f]{64}$/i.test(item.sha256)) {
    throw new Error('远程目录 commit 或 SHA 格式非法')
  }
  const urls = catalogUrlVariants(item)
  let lastError: Error | null = null
  for (const url of urls) {
    try {
      const bytes = await downloadCatalogOnce(url)
      if (bytes.byteLength > CATALOG_MAX_BYTES) throw new Error('远程词库超过 5MB 硬上限')
      if (Math.abs(bytes.byteLength - item.bytes) > Math.min(item.bytes * 0.01, 2048)) {
        throw new Error('远程词库字节数不符')
      }
      if (sha256Hex(bytes) !== item.sha256.toLowerCase()) {
        throw new Error('远程词库 SHA-256 校验失败，已中止')
      }
      let data: any
      try { data = JSON.parse(utf8Decode(bytes)) } catch { throw new Error('远程词库 JSON 解析失败') }
      if (!Array.isArray(data) || data.length !== item.wordCount) {
        throw new Error('远程词库词条数或格式不符')
      }
      if (data.some((e: any) => !e || typeof e.word !== 'string' || !e.word.trim() || !e.explains)) {
        throw new Error('远程词库存在空 word 或 explains')
      }
      return data
    } catch (e: any) {
      lastError = e
      if (!e?.retryable) break // 内容类错误（SHA/字节/格式）不切镜像
    }
  }
  throw lastError ?? new Error('下载失败')
}
