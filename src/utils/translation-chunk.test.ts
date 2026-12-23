import { describe, expect, it } from 'vitest'
import { splitTranslationText } from './translation-chunk'

describe('长文本翻译切分', () => {
  it('优先按句末标点切分且每段不超上限，拼接后保留完整句子内容', () => {
    const sentence = 'Learning words with stories makes memory stronger.'
    const text = Array.from({ length: 15 }, (_, i) => `${sentence} ${i}`).join(' ')
    const parts = splitTranslationText(text, 180)
    expect(parts.length).toBeGreaterThan(1)
    expect(parts.every(part => part.length > 0 && part.length <= 180)).toBe(true)
    const normalized = (s: string) => s.replace(/\s+/g, '')
    expect(normalized(parts.join(''))).toBe(normalized(text))
  })

  it('中文无空格长句与 emoji 切分不拆断代理对、不丢字', () => {
    const text = '这是一个很长的句子用来测试切分功能😀'.repeat(30)
    const parts = splitTranslationText(text, 100)
    expect(parts.every(part => part.length <= 100)).toBe(true)
    expect(parts.join('')).toBe(text)
    expect(parts.join('')).not.toContain('\uFFFD')
  })

  it('空文本与短文本直接返回', () => {
    expect(splitTranslationText('  ', 450)).toEqual([])
    expect(splitTranslationText('hello', 450)).toEqual(['hello'])
  })
})
