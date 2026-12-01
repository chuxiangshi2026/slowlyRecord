/**
 * 专注模式背景图本地存储
 *
 * 背景图（≤2MB dataURL）不进随账号同步的 user-set 文档：图片本体落
 * getCacheStorage()（uTools 为 userData 缓存文件，Electron/Web 为 localStorage），
 * user-set.focusMode.backgroundImage 只保存引用标记 FOCUS_BG_REF。
 * 专注窗（focus.html）按同一标记规则解析读取；旧版本文档中的 dataURL
 * 在读取（getSetDb）与写入（addAndUpdateSetDb / updateSetDbWithRetry）user-set 时
 * 自动迁移为引用标记。
 */
import { getCacheStorage } from '@/adapters/local-cache'

/** 缓存存储中的键（uTools 侧经 preload 转为同名缓存文件名，需保持 [A-Za-z0-9._-] 字符集） */
export const FOCUS_BG_CACHE_KEY = 'focus-bg-image'
/** user-set.focusMode.backgroundImage 中保存的引用标记 */
export const FOCUS_BG_REF = `cache:${FOCUS_BG_CACHE_KEY}`

/** 值是否为内联图片 dataURL（旧版本直接入库的形式） */
export function isFocusBgDataUrl(value: unknown): value is string {
    return typeof value === 'string' && value.startsWith('data:image/')
}

/** 值是否为背景图引用标记 */
export function isFocusBgRef(value: unknown): boolean {
    return value === FOCUS_BG_REF
}

/** 解析 backgroundImage 为可直接渲染的值：引用标记读本地缓存，dataURL/空串原样返回 */
export function resolveFocusBgImage(value: unknown): string {
    if (isFocusBgRef(value)) {
        try {
            return getCacheStorage().getItem(FOCUS_BG_CACHE_KEY) || ''
        } catch {
            return ''
        }
    }
    return typeof value === 'string' ? value : ''
}

/**
 * 归一化即将写入 user-set / focusMode 的负载：backgroundImage 为 dataURL 时落本地缓存
 * 并替换为引用标记；空串表示清除并删除缓存。不含 backgroundImage 键时原样透传。
 */
export function normalizeFocusBgPayload<T extends Record<string, any>>(settings: T): T {
    if (!settings || !('backgroundImage' in settings)) return settings
    const value = settings.backgroundImage
    if (isFocusBgDataUrl(value)) {
        try {
            getCacheStorage().setItem(FOCUS_BG_CACHE_KEY, value)
        } catch { /* 缓存失败仍写标记：绝不让 dataURL 进同步库 */ }
        return { ...settings, backgroundImage: FOCUS_BG_REF }
    }
    if (value === '') {
        try {
            getCacheStorage().removeItem(FOCUS_BG_CACHE_KEY)
        } catch { /* 忽略 */ }
    }
    return settings
}

/**
 * 归一化 user-set 文档的 focusMode（就地修改传入对象）：背景图为 dataURL 时落缓存并改标记。
 * @returns 是否发生了迁移修改
 */
export function normalizeFocusBgInDoc(doc: { focusMode?: { backgroundImage?: unknown } } | null | undefined): boolean {
    const fm = doc?.focusMode
    if (!fm || !isFocusBgDataUrl(fm.backgroundImage)) return false
    const next = normalizeFocusBgPayload({ backgroundImage: fm.backgroundImage })
    fm.backgroundImage = next.backgroundImage
    return true
}
