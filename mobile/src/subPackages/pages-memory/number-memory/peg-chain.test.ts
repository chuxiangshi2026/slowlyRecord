import { describe, expect, it } from 'vitest'
import { splitIntoPairs, pegChainOf, pegNounOf, chainToStory, isMobileRecallCorrect, resolveMobilePegDescription, NUMBER_MEMORY_EXAMPLES } from './peg-chain'
import { DEFAULT_PEG_SUGGESTIONS, getPegSuggestion } from '@/utils/number-memory-preset'

const suggest = (num: string) => getPegSuggestion(num)

describe('splitIntoPairs', () => {
  it('偶数位两两一对', () => {
    expect(splitIntoPairs('1234')).toEqual(['12', '34'])
  })

  it('奇数位首段为单数字（手机号 11 位 = 1+5×2）', () => {
    expect(splitIntoPairs('13912345678')).toEqual(['1', '39', '12', '34', '56', '78'])
  })

  it('忽略空格等非数字字符', () => {
    expect(splitIntoPairs('139 1234 5678')).toEqual(['1', '39', '12', '34', '56', '78'])
  })

  it('空串返回空数组', () => {
    expect(splitIntoPairs('')).toEqual([])
    expect(splitIntoPairs('abc')).toEqual([])
  })
})

describe('pegChainOf / chainToStory', () => {
  it('手机号编码成桩链', () => {
    const chain = pegChainOf('13912345678', suggest)
    expect(chain).toHaveLength(6)
    expect(chain[0]).toEqual({ number: '1', description: '小树（0 是土，1 是苗）' })
    expect(chain[1].description).toBe('三角（39 谐音）')
    expect(chainToStory(chain)).toBe('小树 → 三角 → 椅儿 → 山寺 → 蜗牛 → 青蛙')
  })

  it('两位数字带前导零时先查原样再查去零', () => {
    const chain = pegChainOf('03', suggest)
    expect(chain[0].description).toBe('耳朵（3 像耳朵）')
  })

  it('查不到桩时描述为空、故事用数字占位', () => {
    const chain = pegChainOf('99', () => undefined)
    expect(chain[0].description).toBe('')
    expect(chainToStory(chain)).toBe('99')
  })

  it('默认桩表 00-99 全覆盖', () => {
    for (let i = 0; i <= 99; i++) {
      const num = String(i).padStart(2, '0')
      expect(DEFAULT_PEG_SUGGESTIONS[num], `${num} 缺默认桩`).toBeTruthy()
    }
  })
})

describe('整串回忆判分与内置示例', () => {
  it('数字忽略空格和连字符，圆周率可省略 3. 前缀', () => {
    expect(isMobileRecallCorrect('139 1234-5678', '13912345678')).toBe(true)
    expect(isMobileRecallCorrect('13912345678', '1391234567')).toBe(false)
    expect(isMobileRecallCorrect('3.1415926535', '14159 26535')).toBe(true)
  })

  it('字母保留并忽略大小写，邮箱的点不能被删掉', () => {
    expect(isMobileRecallCorrect('demo@example.com', 'DEMO@example.com')).toBe(true)
    expect(isMobileRecallCorrect('demo@example.com', 'demo@examplecom')).toBe(false)
  })

  it('用户自定义两位桩同时作用于奇数位的单段数字', () => {
    const getCustom = (key: string) => key === '01' ? '我的树桩' : undefined
    expect(resolveMobilePegDescription('1', getCustom, getPegSuggestion)).toBe('我的树桩')
    const chain = pegChainOf('139', num => resolveMobilePegDescription(num, getCustom, getPegSuggestion))
    expect(chain[0].description).toBe('我的树桩')
  })

  it('内置示例覆盖圆周率、虚构手机号和日期', () => {
    expect(NUMBER_MEMORY_EXAMPLES.map(item => item.key)).toEqual(['pi', 'phone', 'date'])
    expect(NUMBER_MEMORY_EXAMPLES[1].title).toContain('虚构')
  })
})

describe('pegNounOf', () => {
  it('去掉括号说明取主名词', () => {
    expect(pegNounOf('雨伞（13 谐音）')).toBe('雨伞')
    expect(pegNounOf('望远镜（两个圆）')).toBe('望远镜')
  })
})
