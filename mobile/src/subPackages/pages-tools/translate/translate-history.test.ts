import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { clearHistory, loadHistory, pushHistory, removeHistory, type TranslateHistoryItem } from './translate-history'

const HISTORY_KEY = 'slowlyrecord-translate-history'

function makeStorage() {
  const map = new Map<string, unknown>()
  return {
    getStorageSync: (key: string) => map.get(key) ?? '',
    setStorageSync: (key: string, value: unknown) => { map.set(key, value) },
    removeStorageSync: (key: string) => { map.delete(key) },
    __map: map
  }
}

function entry(text: string): Omit<TranslateHistoryItem, 'ts'> {
  return { text, translation: `译文-${text}` }
}

describe('translate-history', () => {
  let storage: ReturnType<typeof makeStorage>

  beforeEach(() => {
    storage = makeStorage()
    vi.stubGlobal('uni', storage)
  })

  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('push 置顶并持久化，可读回', () => {
    let list: TranslateHistoryItem[] = []
    list = pushHistory(list, entry('apple'))
    list = pushHistory(list, entry('banana'))
    expect(list.map(x => x.text)).toEqual(['banana', 'apple'])
    expect(loadHistory().map(x => x.text)).toEqual(['banana', 'apple'])
    expect(list[0].ts).toBeTypeOf('number')
  })

  it('同文本去重并置顶（大小写/首尾空白视为同一文本）', () => {
    let list: TranslateHistoryItem[] = []
    list = pushHistory(list, entry('apple'))
    list = pushHistory(list, entry('banana'))
    list = pushHistory(list, entry(' Apple '))
    expect(list.map(x => x.text)).toEqual([' Apple ', 'banana'])
    expect(list).toHaveLength(2)
  })

  it('超过 50 条截断尾部最旧记录', () => {
    let list: TranslateHistoryItem[] = []
    for (let i = 0; i < 55; i++) {
      list = pushHistory(list, entry(`word-${i}`))
    }
    expect(list).toHaveLength(50)
    expect(list[0].text).toBe('word-54')
    expect(loadHistory()).toHaveLength(50)
  })

  it('removeHistory 按规范化文本删除', () => {
    let list: TranslateHistoryItem[] = []
    list = pushHistory(list, entry('apple'))
    list = pushHistory(list, entry('banana'))
    list = removeHistory(list, 'APPLE')
    expect(list.map(x => x.text)).toEqual(['banana'])
    expect(loadHistory().map(x => x.text)).toEqual(['banana'])
  })

  it('clearHistory 清空持久化列表', () => {
    let list: TranslateHistoryItem[] = []
    list = pushHistory(list, entry('apple'))
    clearHistory()
    expect(loadHistory()).toEqual([])
  })

  it('坏数据项被过滤，非数组存储返回空列表', () => {
    storage.setStorageSync(HISTORY_KEY, [
      { text: 'ok', translation: '好', ts: 1 },
      { text: '', translation: 'x', ts: 2 },
      { translation: 'x', ts: 3 },
      'junk'
    ])
    expect(loadHistory().map(x => x.text)).toEqual(['ok'])
    storage.setStorageSync(HISTORY_KEY, 'not-an-array')
    expect(loadHistory()).toEqual([])
  })

  it('uni 不可用时静默降级', () => {
    vi.unstubAllGlobals()
    expect(loadHistory()).toEqual([])
    expect(() => clearHistory()).not.toThrow()
    expect(() => removeHistory([], 'x')).not.toThrow()
  })
})
