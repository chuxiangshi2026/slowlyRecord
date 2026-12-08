/**
 * focus-order.ts 单测：随机洗牌不改原数组、薄弱优先按等级升序且同级保序、字母序按词条排序。
 */
import { describe, it, expect } from 'vitest'
import { applyFocusOrder, shuffle, isFocusOrder } from './focus-order'

const words = (n: number) =>
  Array.from({ length: n }, (_, i) => ({ word: `w${i}`, level: i % 4 }))

describe('isFocusOrder', () => {
  it('只认四个合法档位', () => {
    expect(isFocusOrder('default')).toBe(true)
    expect(isFocusOrder('random')).toBe(true)
    expect(isFocusOrder('level')).toBe(true)
    expect(isFocusOrder('alpha')).toBe(true)
    expect(isFocusOrder('rand')).toBe(false)
    expect(isFocusOrder(undefined)).toBe(false)
    expect(isFocusOrder(1)).toBe(false)
  })
})

describe('applyFocusOrder', () => {
  it('default：原样返回（顺序与引用都不变）', () => {
    const list = words(5)
    expect(applyFocusOrder(list, 'default')).toBe(list)
  })

  it('random：同一份词、顺序大概率不同，且不改动入参', () => {
    const list = words(50)
    const snapshot = [...list]
    const out = applyFocusOrder(list, 'random')
    expect(out).toHaveLength(list.length)
    // 元素集合不变（w10 字典序在 w2 前，按数字部分排序比较）
    const byNum = (a: { word: string }, b: { word: string }) => Number(a.word.slice(1)) - Number(b.word.slice(1))
    expect([...out].sort(byNum)).toEqual(snapshot)
    // 洗牌不改入参
    expect(list).toEqual(snapshot)
    // 50 词洗成完全同序的概率可忽略
    expect(out).not.toEqual(snapshot)
  })

  it('level：等级升序，同等级保持原相对顺序', () => {
    const list = [
      { word: 'a', level: 3 },
      { word: 'b', level: 0 },
      { word: 'c' },
      { word: 'd', level: 3 },
      { word: 'e', level: 0 },
    ]
    const out = applyFocusOrder(list, 'level')
    expect(out.map(w => w.word)).toEqual(['b', 'c', 'e', 'a', 'd']) // c 无 level 按 0，且 b/c/e 间保序
    expect(list[0].word).toBe('a') // 不改入参
  })

  it('alpha：按词条字母序', () => {
    const list = [{ word: 'banana' }, { word: 'Apple' }, { word: 'cherry' }]
    expect(applyFocusOrder(list, 'alpha').map(w => w.word)).toEqual(['Apple', 'banana', 'cherry'])
  })
})

describe('shuffle', () => {
  it('保持元素集合不变', () => {
    const list = [1, 2, 3, 4, 5, 6, 7, 8]
    const out = shuffle(list)
    expect([...out].sort()).toEqual(list)
    expect(list).toEqual([1, 2, 3, 4, 5, 6, 7, 8])
  })
})
