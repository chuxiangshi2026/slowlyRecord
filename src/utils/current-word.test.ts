import {describe, expect, it} from 'vitest'
import {resolveCurrentWordId, type CurrentWordLike} from './current-word'

const w = (_id: string, text = _id): CurrentWordLike => ({_id, text})

const list = (ids: string[]): CurrentWordLike[] => ids.map(id => w(id))

describe('resolveCurrentWordId 定位规则', () => {
  it('规则1：pendingText 命中 → 返回该词 _id（优先于 prevId）', () => {
    const l = list(['a', 'b', 'c'])
    expect(resolveCurrentWordId({prevId: 'a', removedIndex: 0, list: l, pendingText: 'c'})).toBe('c')
    // 词文本按 text 匹配而不是 _id
    expect(resolveCurrentWordId({prevId: '', removedIndex: -1, list: [w('id1', 'hello')], pendingText: 'hello'})).toBe('id1')
  })

  it('规则1 未命中时落回后续规则', () => {
    const l = list(['a', 'b'])
    expect(resolveCurrentWordId({prevId: 'b', removedIndex: 1, list: l, pendingText: '不存在'})).toBe('b')
  })

  it('规则2：prevId 仍在列表中 → 保持不变', () => {
    const l = list(['a', 'b', 'c'])
    expect(resolveCurrentWordId({prevId: 'b', removedIndex: 1, list: l})).toBe('b')
  })

  it('规则3：prevId 被移除 → 按移除前索引取后一个词', () => {
    // 记住列表中间词 b：[a,b,c,d] → [a,c,d]
    expect(resolveCurrentWordId({prevId: 'b', removedIndex: 1, list: list(['a', 'c', 'd'])})).toBe('c')
  })

  it('规则3：移除的是最后一个词 → 索引夹紧到新末尾', () => {
    // 记住最后一个词 d：[a,b,c,d] → [a,b,c]
    expect(resolveCurrentWordId({prevId: 'd', removedIndex: 3, list: list(['a', 'b', 'c'])})).toBe('c')
  })

  it('规则3：removedIndex 查不到（-1）时按 0 处理', () => {
    expect(resolveCurrentWordId({prevId: 'x', removedIndex: -1, list: list(['a', 'b'])})).toBe('a')
  })

  it('规则4：无当前词且列表非空 → 第一项', () => {
    expect(resolveCurrentWordId({prevId: '', removedIndex: -1, list: list(['a', 'b'])})).toBe('a')
  })

  it('规则5：列表为空 → 空串（复习完成清空当前词）', () => {
    expect(resolveCurrentWordId({prevId: 'a', removedIndex: 0, list: []})).toBe('')
    expect(resolveCurrentWordId({prevId: '', removedIndex: -1, list: []})).toBe('')
  })
})

describe('resolveCurrentWordId 作答落点场景', () => {
  it('记住中间词 → 落点是后一个词', () => {
    const prev = list(['a', 'b', 'c', 'd'])
    expect(resolveCurrentWordId({prevId: 'b', removedIndex: prev.findIndex(x => x._id === 'b'), list: list(['a', 'c', 'd'])})).toBe('c')
  })

  it('记住最后一个词 → 落点仍是新的最后一个', () => {
    const prev = list(['a', 'b', 'c'])
    expect(resolveCurrentWordId({prevId: 'c', removedIndex: 2, list: list(['a', 'b'])})).toBe('b')
  })

  it('记住唯一词 → 空列表 → 清空当前词', () => {
    expect(resolveCurrentWordId({prevId: 'a', removedIndex: 0, list: []})).toBe('')
  })

  it('忘记后词仍在列表 → 保持该词不动', () => {
    // forget 只降等级不改 isReview，待复习列表不变
    expect(resolveCurrentWordId({prevId: 'b', removedIndex: 1, list: list(['a', 'b', 'c'])})).toBe('b')
  })

  it('记住后列表从中间清空到只剩前驱 → 夹紧取前驱', () => {
    expect(resolveCurrentWordId({prevId: 'c', removedIndex: 2, list: list(['a', 'b'])})).toBe('b')
  })
})
