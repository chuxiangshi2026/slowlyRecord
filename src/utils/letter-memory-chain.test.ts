import { describe, expect, it } from 'vitest'
import { chainToStory, letterChainOf, splitLetters } from './letter-memory-chain'

describe('桌面字母编码链', () => {
  it('按最长组合切分并忽略非字母字符', () => {
    expect(splitLetters(' shop!')).toEqual(['sh', 'o', 'p'])
    expect(splitLetters('take care')).toEqual(['t', 'a', 'k', 'e', 'c', 'a', 'r', 'e'])
  })

  it('有字母组合时优先用最长组合，且不会跨单词边界误拼', () => {
    expect(splitLetters('kitchen')).toEqual(['k', 'i', 'tch', 'e', 'n'])
    expect(splitLetters('night')).toEqual(['n', 'igh', 't'])
    expect(splitLetters('not chair')).toEqual(['n', 'o', 't', 'ch', 'ai', 'r'])
    expect(splitLetters('hello', ['he', 'll'])).toEqual(['he', 'll', 'o'])
  })

  it('优先使用传入映射，缺失时保留字母占位', () => {
    const chain = letterChainOf('shop', (letters) => {
      if (letters === 'sh') return { imageUrl: '👟', description: '鞋子' }
      if (letters === 'o') return { imageUrl: '🍊', description: '橙子' }
      return undefined
    })

    expect(chain).toEqual([
      { letters: 'sh', imageUrl: '👟', description: '鞋子' },
      { letters: 'o', imageUrl: '🍊', description: '橙子' },
      { letters: 'p', imageUrl: '', description: '' },
    ])
    expect(chainToStory(chain)).toBe('鞋子 → 橙子 → p')
  })
})
