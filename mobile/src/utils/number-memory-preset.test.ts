import { describe, it, expect } from 'vitest'
import { fillDefaultPegs, getPegSuggestion } from './number-memory-preset'

describe('number-memory-preset 桩库一致性', () => {
  it('单数字优先查两位规范桩，01 与 1 得到同一个桩', () => {
    expect(getPegSuggestion('1')).toBe(getPegSuggestion('01'))
    expect(getPegSuggestion('1')).toBeTruthy()
  })

  it('空表填充恰好 100 个两位桩且不重复回调', () => {
    const calls: Array<[string, string]> = []
    const count = fillDefaultPegs({}, (num, desc) => calls.push([num, desc]))
    expect(count).toBe(100)
    expect(calls).toHaveLength(100)
    expect(new Set(calls.map(item => item[0])).size).toBe(100)
    expect(calls.every(([num]) => num.length === 2)).toBe(true)
  })

  it('已有未补零用户桩时不重复填充对应两位桩', () => {
    const calls: string[] = []
    const count = fillDefaultPegs({ '1': { description: '我的树' } }, (num) => calls.push(num))
    expect(count).toBe(99)
    expect(calls).not.toContain('01')
  })
})
