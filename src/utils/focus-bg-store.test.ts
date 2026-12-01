/**
 * @vitest-environment jsdom
 *
 * 专注模式背景图本地存储：dataURL 不落 user-set（随账号同步），只留引用标记；
 * 图片本体写 getCacheStorage()（测试环境为 jsdom localStorage）。
 */
import { describe, it, expect, beforeEach } from 'vitest'
import {
    FOCUS_BG_CACHE_KEY,
    FOCUS_BG_REF,
    isFocusBgDataUrl,
    isFocusBgRef,
    normalizeFocusBgInDoc,
    normalizeFocusBgPayload,
    resolveFocusBgImage,
} from './focus-bg-store'
import { resetCacheStorage } from '@/adapters/local-cache'

const SAMPLE_DATA_URL = 'data:image/webp;base64,UklGRhYAAABXRUJQVlA4TAoAAAAvAAAAAA=='

beforeEach(() => {
    localStorage.clear()
    resetCacheStorage()
})

describe('normalizeFocusBgPayload', () => {
    it('dataURL 落缓存并替换为引用标记', () => {
        const next = normalizeFocusBgPayload({ backgroundImage: SAMPLE_DATA_URL, fontSize: 22 })
        expect(next.backgroundImage).toBe(FOCUS_BG_REF)
        expect(next.fontSize).toBe(22)
        // 缓存内容可被解析回原图（JSON 序列化）
        expect(resolveFocusBgImage(FOCUS_BG_REF)).toBe(SAMPLE_DATA_URL)
    })

    it('空串表示清除：删除缓存', () => {
        normalizeFocusBgPayload({ backgroundImage: SAMPLE_DATA_URL })
        const next = normalizeFocusBgPayload({ backgroundImage: '' })
        expect(next.backgroundImage).toBe('')
        expect(resolveFocusBgImage(FOCUS_BG_REF)).toBe('')
    })

    it('不含 backgroundImage 键时原样透传（同一引用）', () => {
        const payload = { opacity: 0.8 }
        expect(normalizeFocusBgPayload(payload)).toBe(payload)
    })

    it('已是引用标记时不再重复写缓存', () => {
        const next = normalizeFocusBgPayload({ backgroundImage: FOCUS_BG_REF })
        expect(next.backgroundImage).toBe(FOCUS_BG_REF)
        expect(localStorage.getItem(FOCUS_BG_CACHE_KEY)).toBeNull()
    })
})

describe('resolveFocusBgImage', () => {
    it('dataURL 原样返回', () => {
        expect(resolveFocusBgImage(SAMPLE_DATA_URL)).toBe(SAMPLE_DATA_URL)
    })
    it('引用标记未命中缓存时返回空串', () => {
        expect(resolveFocusBgImage(FOCUS_BG_REF)).toBe('')
    })
    it('非字符串返回空串', () => {
        expect(resolveFocusBgImage(undefined)).toBe('')
    })
})

describe('normalizeFocusBgInDoc', () => {
    it('user-set 文档残留 dataURL 时迁移为引用标记', () => {
        const doc = { focusMode: { backgroundImage: SAMPLE_DATA_URL, fontSize: 20 } }
        expect(normalizeFocusBgInDoc(doc)).toBe(true)
        expect(doc.focusMode.backgroundImage).toBe(FOCUS_BG_REF)
        expect(doc.focusMode.fontSize).toBe(20)
        expect(resolveFocusBgImage(FOCUS_BG_REF)).toBe(SAMPLE_DATA_URL)
    })

    it('无 dataURL 时不改动', () => {
        expect(normalizeFocusBgInDoc({ focusMode: { backgroundImage: FOCUS_BG_REF } })).toBe(false)
        expect(normalizeFocusBgInDoc({ focusMode: { backgroundImage: '' } })).toBe(false)
        expect(normalizeFocusBgInDoc({})).toBe(false)
        expect(normalizeFocusBgInDoc(null)).toBe(false)
    })
})

describe('标记判定', () => {
    it('isFocusBgDataUrl / isFocusBgRef', () => {
        expect(isFocusBgDataUrl(SAMPLE_DATA_URL)).toBe(true)
        expect(isFocusBgDataUrl(FOCUS_BG_REF)).toBe(false)
        expect(isFocusBgDataUrl('')).toBe(false)
        expect(isFocusBgRef(FOCUS_BG_REF)).toBe(true)
        expect(isFocusBgRef(SAMPLE_DATA_URL)).toBe(false)
    })
})
