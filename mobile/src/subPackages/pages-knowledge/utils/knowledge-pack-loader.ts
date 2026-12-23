/**
 * 内置知识包加载器（移动端）
 *
 * 桌面端用 fetch + localStorage 缓存加载 public/knowledgebanks/*.json；
 * 小程序无 fetch，改为：知识包转 TS 模块放本分包；本模块只保留静态元数据清单与缓存逻辑，
 * 条目数据由 knowledge-pack-data.ts 静态 import 并注册进来（该模块仅在 detail/practice/table 页引入），
 * 列表页因此不解析任何条目数据。
 * 7 天缓存逻辑从桌面端 knowledge-pack-service.ts 原样移植（localStorage → uni.*StorageSync）。
 */
import type { KnowledgePack, KnowledgePackCategory, KnowledgePackInfo } from '@/stores/useUtils/types'
import { isSimulationId } from './physics/simulation-registry'
import { KNOWLEDGE_PACK_LIST } from '../../../data/knowledge-pack-index'
export { KNOWLEDGE_PACK_LIST }

// 缓存配置（与桌面端一致）
const CACHE_KEY_PREFIX = 'slowlyrecord-knowledgebank-'
const CACHE_EXPIRY = 7 * 24 * 60 * 60 * 1000 // 7天
const MIN_PACK_SIZE = 1 // 最小有效条目数

// 内存缓存（本次会话内）
const memoryCache = new Map<string, KnowledgePack>()

/**
 * 内置知识包元数据（与桌面端 KNOWLEDGE_PACK_LIST 一一对应）
 * category: math 为数理化（数学/物理/化学/生物等），text 为文史常识；展示层再按桩库/数理化/文史常识过滤
 */

interface CacheData {
    timestamp: number
    /** 写入缓存时的包数据版本（旧缓存无此字段，视为 1） */
    version?: number
    pack: KnowledgePack
}

/** 获取包当前数据版本（元数据未显式声明时为 1） */
export function getPackVersion(id: string): number {
    return getKnowledgePackInfo(id)?.version ?? 1
}

/**
 * 缓存是否可用：未过期、版本与当前包一致、数据结构合法。
 * 版本不一致（如包内容升级后老缓存缺数据）视为失效。
 */
export function isCacheUsable(data: CacheData | null, expectedVersion: number, now: number = Date.now()): boolean {
    if (!data) return false
    if (now - data.timestamp > CACHE_EXPIRY) return false
    if ((data.version ?? 1) !== expectedVersion) return false
    if (!data.pack || !Array.isArray(data.pack.items) || data.pack.items.length < MIN_PACK_SIZE) return false
    return true
}

function buildCacheKey(id: string): string {
    return CACHE_KEY_PREFIX + id
}

/** 从 uni storage 读取缓存 */
function getFromCache(id: string): KnowledgePack | null {
    try {
        const cached = uni.getStorageSync(buildCacheKey(id))
        if (!cached) return null
        const data: CacheData = cached
        if (!isCacheUsable(data, getPackVersion(id))) {
            uni.removeStorageSync(buildCacheKey(id))
            return null
        }
        return data.pack
    } catch (error) {
        console.warn(`[KnowledgePack] 读取缓存失败: ${id}`, error)
        return null
    }
}

/** 写入 uni storage 缓存 */
function saveToCache(id: string, pack: KnowledgePack): void {
    try {
        const data: CacheData = {
            timestamp: Date.now(),
            version: getPackVersion(id),
            pack,
        }
        uni.setStorageSync(buildCacheKey(id), data)
    } catch (e) {
        console.warn('[KnowledgePack] 缓存失败:', e)
    }
}

// 数据模块注册：knowledgebanks/*.ts 条目数据不在本模块静态 import，
// 由 knowledge-pack-data.ts（仅在 detail/practice/table 页引入）静态 import 全部数据
// 并通过 registerKnowledgePackData 注册同步加载器，列表页因此只解析元数据、不解析条目数据。
// （试过动态 import()：uni-app 编译 mp-weixin 时会把 import('xx.js') 变成纯字符串字面量，
// 真机运行 .then 报错，此路不通，故采用注册模式。）
type PackDataLoaders = Record<string, () => KnowledgePack>

let packDataLoaders: PackDataLoaders | null = null

/** 数据模块导入时调用，注册各知识包的同步加载器 */
export function registerKnowledgePackData(loaders: PackDataLoaders): void {
    packDataLoaders = loaders
}

/** 数据模块是否已注册（未注册时 fetchKnowledgePack 无法取数） */
export function isKnowledgePackDataRegistered(): boolean {
    return packDataLoaders !== null
}

/**
 * 获取知识包（内存 → storage 缓存 → 数据模块）
 */
export async function fetchKnowledgePack(id: string): Promise<KnowledgePack> {
    const mem = memoryCache.get(id)
    if (mem) return mem

    const cached = getFromCache(id)
    if (cached) {
        memoryCache.set(id, cached)
        return cached
    }

    if (!packDataLoaders) {
        throw new Error('[KnowledgePack] 知识包数据模块未注册：当前页面未引入 knowledge-pack-data')
    }
    const loader = packDataLoaders[id]
    if (!loader) throw new Error(`[KnowledgePack] 未知知识包: ${id}`)
    const pack = normalizePack(loader())
    const validation = validateKnowledgePack(pack)
    if (!validation.valid) {
        throw new Error(`[KnowledgePack] 数据校验失败: ${id}, ${validation.error}`)
    }
    memoryCache.set(id, pack)
    saveToCache(id, pack)
    return pack
}

/** 校验知识包结构 */
export function validateKnowledgePack(data: unknown): { valid: boolean; error?: string } {
    if (!data || typeof data !== 'object') {
        return {valid: false, error: '知识包不是对象'}
    }
    const pack = data as Record<string, unknown>

    if (typeof pack.id !== 'string' || !pack.id) {
        return {valid: false, error: '缺少 id 或 id 不是字符串'}
    }
    if (typeof pack.name !== 'string' || !pack.name) {
        return {valid: false, error: '缺少 name 或 name 不是字符串'}
    }
    if (!Array.isArray(pack.items)) {
        return {valid: false, error: 'items 必须是数组'}
    }
    if (pack.items.length < MIN_PACK_SIZE) {
        return {valid: false, error: 'items 为空'}
    }

    const seenIds = new Set<string>()
    for (let i = 0; i < pack.items.length; i++) {
        const it = pack.items[i] as Record<string, unknown> | null
        if (!it || typeof it !== 'object') {
            return {valid: false, error: `items[${i}] 不是对象`}
        }
        if (typeof it.id !== 'string' || !it.id) {
            return {valid: false, error: `items[${i}] 缺少 id`}
        }
        if (typeof it.question !== 'string') {
            return {valid: false, error: `items[${i}] question 不是字符串`}
        }
        if (typeof it.answer !== 'string') {
            return {valid: false, error: `items[${i}] answer 不是字符串`}
        }
        if (it.simulationId !== undefined && !isSimulationId(it.simulationId)) {
            return {valid: false, error: `items[${i}] simulationId 未在模拟登记表中登记`}
        }
        if (seenIds.has(it.id as string)) {
            return {valid: false, error: `items 中存在重复 id: ${it.id}`}
        }
        seenIds.add(it.id as string)
    }

    return {valid: true}
}

/** 标准化知识包数据（给可选字段默认值） */
function normalizePack(pack: KnowledgePack): KnowledgePack {
    return {
        id: pack.id,
        name: pack.name,
        description: pack.description || '',
        ordered: !!pack.ordered,
        usableAsPeg: !!pack.usableAsPeg,
        mnemonics: Array.isArray(pack.mnemonics) ? pack.mnemonics : undefined,
        items: (pack.items || []).map(item => ({
            id: item.id,
            question: item.question,
            answer: item.answer,
            extras: item.extras && typeof item.extras === 'object' ? item.extras : undefined,
            alternates: Array.isArray(item.alternates) ? item.alternates : undefined,
            order: typeof item.order === 'number' ? item.order : undefined,
            imageUrl: typeof item.imageUrl === 'string' ? item.imageUrl : undefined,
            // 复杂公式：latex 源码 + 预渲染 PNG 相对路径
            latex: typeof item.latex === 'string' ? item.latex : undefined,
            image: typeof item.image === 'string' ? item.image : undefined,
            simulationId: item.simulationId,
        })),
    }
}

/** 清除知识包缓存 */
export function clearKnowledgePackCache(id?: string): void {
    if (id) {
        memoryCache.delete(id)
        try {
            uni.removeStorageSync(buildCacheKey(id))
        } catch {}
        return
    }
    memoryCache.clear()
    try {
        const res = uni.getStorageInfoSync()
        for (const key of res.keys || []) {
            if (key.startsWith(CACHE_KEY_PREFIX)) {
                uni.removeStorageSync(key)
            }
        }
    } catch {}
}

/** 获取知识包元数据 */
export function getKnowledgePackInfo(id: string): KnowledgePackInfo | undefined {
    return KNOWLEDGE_PACK_LIST.find(p => p.id === id)
}

/** 列出内置知识包元数据，可按 category 过滤 */
export function listKnowledgePacks(category?: KnowledgePackCategory): KnowledgePackInfo[] {
    return KNOWLEDGE_PACK_LIST
        .filter(p => !category || p.category === category)
        .map(p => ({...p}))
}
