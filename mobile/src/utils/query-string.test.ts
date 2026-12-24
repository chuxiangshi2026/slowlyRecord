import { describe, expect, it, vi } from 'vitest'
import { getUrlQueryParam, toQueryString } from './query-string'

describe('query-string（兼容无 URLSearchParams 的小程序 JSCore）', () => {
  it("读取查询参数语义与 URLSearchParams.get 一致（空值 ''、不存在 null、解码 + 与 %）", () => {
    const q = 'audio=%20Hello%20&type=2&empty=&plus=a+b&bad=%E4&hash=%23x#frag'
    expect(getUrlQueryParam(q, 'audio')).toBe(' Hello ')
    expect(getUrlQueryParam(q, 'empty')).toBe('')
    expect(getUrlQueryParam(q, 'plus')).toBe('a b')
    expect(getUrlQueryParam(q, 'missing')).toBeNull()
    expect(getUrlQueryParam(q, 'hash')).toBe('#x')
    expect(getUrlQueryParam(q, 'bad')).toBe('%E4') // 非法编码不抛错
    expect(getUrlQueryParam('audio=apple', 'audio')).toBe('apple')
  })

  it('toQueryString 编码中文与特殊字符，可在 URLSearchParams 缺失环境下往返解析', () => {
    vi.stubGlobal('URLSearchParams', undefined)
    try {
      const qs = toQueryString({ q: '你好，apple & co', sign: 'abc+123' })
      expect(getUrlQueryParam(qs, 'q')).toBe('你好，apple & co')
      expect(getUrlQueryParam(qs, 'sign')).toBe('abc+123')
    } finally {
      vi.unstubAllGlobals()
    }
  })
})
