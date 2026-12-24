import { describe, it, expect } from 'vitest'
import {
  normalizeWordBookPage,
  normalizeWordBookBook,
  normalizeWordBookChapter,
  ensureWordBookEntryIds,
} from './word-book'

describe('词集旧数据读取归一化', () => {
  it('缺 key/words/名称的脏页文档补齐安全默认结构，且能继续回填 entryId 不抛错', () => {
    const page = normalizeWordBookPage({ _id: 'wb_page_1' })
    expect(page).not.toBeNull()
    expect(page!.key).toEqual({ type: 'text', value: '' })
    expect(page!.words).toEqual([])
    expect(page!.name).toBeTruthy()
    const res = ensureWordBookEntryIds(page!)
    expect(res.changed).toBe(false)
  })

  it('words 内 null/字符串/缺字段项被清洗为安全词对象，key.type 非法回退 text', () => {
    const page = normalizeWordBookPage({
      _id: 'wb_page_2',
      key: { type: 'invalid-type', value: 123 },
      words: [null, undefined, 'str', { explains: 123 }, { text: 'apple', explains: '苹果' }],
    })!
    expect(page.words).toHaveLength(2)
    expect(page.words[0]).toMatchObject({ text: '', explains: '' })
    expect(page.words[1]).toMatchObject({ text: 'apple', explains: '苹果' })
    expect(page.key).toEqual({ type: 'text', value: '123' })
    expect(() => ensureWordBookEntryIds(page)).not.toThrow()
  })

  it('非对象或缺 _id 返回 null；书与章节归一化补 name/order', () => {
    expect(normalizeWordBookPage(null)).toBeNull()
    expect(normalizeWordBookPage({})).toBeNull()
    expect(normalizeWordBookBook({ _id: 'b1' })?.name).toBe('未命名词集')
    expect(normalizeWordBookChapter({ _id: 'c1' })?.name).toBe('未命名章节')
    expect(normalizeWordBookChapter({ _id: 'c1', bookId: 'b1', order: 3 })?.order).toBe(3)
  })
})
