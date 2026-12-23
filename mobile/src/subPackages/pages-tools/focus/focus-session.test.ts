import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { clearSession, loadSession, saveSession, type FocusSessionSnapshot } from './focus-session'

const SESSION_KEY = 'slowlyrecord-focus-session'

function makeStorage() {
  const map = new Map<string, unknown>()
  return {
    getStorageSync: (key: string) => map.get(key) ?? '',
    setStorageSync: (key: string, value: unknown) => { map.set(key, value) },
    removeStorageSync: (key: string) => { map.delete(key) },
    __map: map
  }
}

describe('focus-session', () => {
  let storage: ReturnType<typeof makeStorage>

  beforeEach(() => {
    storage = makeStorage()
    vi.stubGlobal('uni', storage)
  })

  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('保存后可读回完整快照，savedAt 自动补齐', () => {
    saveSession({
      bankId: 'default',
      wordIds: ['w1', 'w2'],
      currentIndex: 1,
      rememberCount: 3,
      forgetCount: 1,
      skipCount: 2
    })
    const snap = loadSession()
    expect(snap).not.toBeNull()
    expect(snap!.bankId).toBe('default')
    expect(snap!.wordIds).toEqual(['w1', 'w2'])
    expect(snap!.currentIndex).toBe(1)
    expect(snap!.rememberCount).toBe(3)
    expect(snap!.forgetCount).toBe(1)
    expect(snap!.skipCount).toBe(2)
    expect(typeof snap!.savedAt).toBe('number')
  })

  it('无快照或存储为空时返回 null', () => {
    expect(loadSession()).toBeNull()
  })

  it('结构不合法（缺 bankId / wordIds 为空）返回 null', () => {
    storage.setStorageSync(SESSION_KEY, { wordIds: ['w1'], savedAt: Date.now() })
    expect(loadSession()).toBeNull()
    storage.setStorageSync(SESSION_KEY, { bankId: 'b', wordIds: [], savedAt: Date.now() })
    expect(loadSession()).toBeNull()
    storage.setStorageSync(SESSION_KEY, 'not-an-object')
    expect(loadSession()).toBeNull()
  })

  it('超过 7 天的快照返回 null', () => {
    storage.setStorageSync(SESSION_KEY, {
      bankId: 'b',
      wordIds: ['w1'],
      currentIndex: 0,
      savedAt: Date.now() - 8 * 24 * 3600 * 1000
    } satisfies Partial<FocusSessionSnapshot>)
    expect(loadSession()).toBeNull()
  })

  it('wordIds 过滤掉非法项，保留字符串与数字 id；过滤后为空则判无效', () => {
    storage.setStorageSync(SESSION_KEY, {
      bankId: 'b',
      wordIds: ['w1', null, 2, 'w2', NaN, ''],
      savedAt: Date.now()
    })
    expect(loadSession()!.wordIds).toEqual(['w1', 2, 'w2'])
    storage.setStorageSync(SESSION_KEY, { bankId: 'b', wordIds: [null], savedAt: Date.now() })
    expect(loadSession()).toBeNull()
  })

  it('clearSession 删除快照', () => {
    saveSession({ bankId: 'b', wordIds: ['w1'], currentIndex: 0, rememberCount: 0, forgetCount: 0, skipCount: 0 })
    clearSession()
    expect(loadSession()).toBeNull()
  })

  it('uni 不可用时读写静默降级', () => {
    vi.unstubAllGlobals()
    expect(loadSession()).toBeNull()
    expect(() => saveSession({ bankId: 'b', wordIds: ['w1'], currentIndex: 0, rememberCount: 0, forgetCount: 0, skipCount: 0 })).not.toThrow()
    expect(() => clearSession()).not.toThrow()
  })
})
