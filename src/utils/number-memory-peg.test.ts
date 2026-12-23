import { describe, expect, it } from 'vitest'
import {
  buildNumberPegChain,
  buildPegMnemonicPrompt,
  isRecallAnswerCorrect,
  normalizeRecallAnswer,
  splitNumberGroups,
} from './number-memory-peg'
import type { NumberImageAssociation } from '@/types/number-memory'

describe('number-memory-peg', () => {
  it('奇数位首段取一位，其余两位分组，并忽略显示分隔符', () => {
    expect(splitNumberGroups('139 1234-5678')).toEqual(['1', '39', '12', '34', '56', '78'])
    expect(splitNumberGroups('3.1415926535')).toEqual(['3', '14', '15', '92', '65', '35'])
    expect(splitNumberGroups('123456')).toEqual(['12', '34', '56'])
    expect(splitNumberGroups('abc')).toEqual([])
  })

  it('优先使用用户桩，前导零回退且缺桩时回落推荐图片', () => {
    const associations: NumberImageAssociation[] = [
      { number: '14', imageUrl: 'https://img.example/14.png', description: '我的钥匙', source: 'upload' },
    ]
    const chain = buildNumberPegChain('03 14 99', associations)
    expect(chain).toHaveLength(3)
    expect(chain[0]).toMatchObject({ number: '03', label: expect.any(String), isCustom: false })
    expect(chain[1]).toMatchObject({ number: '14', label: '我的钥匙', imageUrl: 'https://img.example/14.png', isCustom: true })
    expect(chain[2].label).not.toBe('')

    const zeroChain = buildNumberPegChain('03', [{ number: '3', imageUrl: '伞', description: '我的伞', source: 'preset' }])
    expect(zeroChain[0]).toMatchObject({ label: '我的伞', imageUrl: '伞', isCustom: true })
  })

  it('AI 提示词携带标题、数字与当前桩名，要求只输出故事', () => {
    const prompt = buildPegMnemonicPrompt('示例号码', '139', [
      { number: '1', label: '蜡烛', imageUrl: '🕯️', isCustom: false },
      { number: '39', label: '三角架', imageUrl: '📐', isCustom: true },
    ])
    expect(prompt).toContain('示例号码')
    expect(prompt).toContain('139')
    expect(prompt).toContain('1=蜡烛')
    expect(prompt).toContain('39=三角架')
    expect(prompt).toContain('只输出故事')
  })

  it('纯数字忽略空格和连字符，但不接受缺位或多余数字', () => {
    expect(isRecallAnswerCorrect('13800138000', '138 0013-8000', 'phone')).toBe(true)
    expect(isRecallAnswerCorrect('13800138000', '1380013800', 'phone')).toBe(false)
    expect(isRecallAnswerCorrect('13800138000', '138001380000', 'phone')).toBe(false)
  })

  it('圆周率允许省略 3. 前缀和分段空格，但正文必须一致', () => {
    expect(isRecallAnswerCorrect('3.1415926535', '3.14159 26535', 'pi')).toBe(true)
    expect(isRecallAnswerCorrect('3.1415926535', '1415926535', 'pi')).toBe(true)
    expect(isRecallAnswerCorrect('3.1415926535', '3.1415926534', 'pi')).toBe(false)
  })

  it('带字母内容保留有效字符并忽略大小写，邮箱的点不会被删掉', () => {
    expect(normalizeRecallAnswer('ab.12-x', 'custom')).toBe('ab.12x')
    expect(isRecallAnswerCorrect('11010119900101123X', '11010119900101123x', 'idcard')).toBe(true)
    expect(isRecallAnswerCorrect('demo@example.com', 'DEMO@example.com', 'email')).toBe(true)
    expect(isRecallAnswerCorrect('demo@example.com', 'demo@examplecom', 'email')).toBe(false)
  })
})
