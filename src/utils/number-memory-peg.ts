import type { NumberImageAssociation, NumberMemoryKind } from '@/types/number-memory'
import { getRecommendedImages } from './number-memory-preset'

export const NUMBER_MEMORY_EXAMPLES: Array<{
  key: string
  title: string
  numbers: string
  kind: NumberMemoryKind
  tags: string[]
  description: string
}> = [
  { key: 'pi', title: '圆周率前 10 位', numbers: '3.1415926535', kind: 'pi', tags: ['数学'], description: '用「3」开头后两位一组的经典编码示例' },
  { key: 'phone', title: '示例手机号（虚构）', numbers: '13800138000', kind: 'phone', tags: ['示例'], description: '练习奇数位号码「1+5×2」的拆分方式' },
  { key: 'date', title: '纪念日（示例日期）', numbers: '20260902', kind: 'date', tags: ['日期'], description: '先记示例结构，再换成自己的纪念日' },
]

export interface NumberPegDisplay {
  number: string
  label: string
  imageUrl: string
  isCustom: boolean
}

export function splitNumberGroups(text: string): string[] {
  const digits = String(text || '').replace(/\D/g, '')
  if (!digits) return []
  const groups: string[] = []
  let index = digits.length % 2
  if (index === 1) groups.push(digits[0])
  for (; index < digits.length; index += 2) groups.push(digits.slice(index, index + 2))
  return groups
}

function findAssociation(number: string, associations: NumberImageAssociation[]) {
  const exact = associations.find(a => a.number === number)
  if (exact) return exact
  const unpadded = String(parseInt(number, 10))
  return associations.find(a => a.number === unpadded || a.number === number.padStart(2, '0'))
}

function associationLabel(association: NumberImageAssociation, fallbackName: string, fallbackDescription: string): string {
  const description = (association.description || '').trim()
  if (description && description !== fallbackDescription) return description
  return fallbackName
}

export function buildNumberPegChain(
  text: string,
  associations: NumberImageAssociation[],
): NumberPegDisplay[] {
  return splitNumberGroups(text).map((number) => {
    const numeric = parseInt(number, 10)
    const preset = getRecommendedImages(numeric)[0]
    const association = findAssociation(number, associations)
    if (association) {
      return {
        number,
        label: associationLabel(association, preset?.name || number, preset?.description || ''),
        imageUrl: association.imageUrl || preset?.url || '',
        isCustom: true,
      }
    }
    return {
      number,
      label: preset?.name || preset?.description || number,
      imageUrl: preset?.url || '',
      isCustom: false,
    }
  })
}

export function pegStoryText(chain: NumberPegDisplay[]): string {
  return chain.map(item => item.label || item.number).join(' → ')
}

export function buildPegMnemonicPrompt(
  title: string,
  numbers: string,
  chain: NumberPegDisplay[],
): string {
  const chainText = chain.map(item => `${item.number}=${item.label || item.number}`).join('，')
  return [
    `记忆主题：${title.trim() || '数字记忆'}`,
    `要记的数字：${numbers.trim()}`,
    `对应数字桩：${chainText}`,
    '请把上述数字桩按顺序编成一句连贯、具体、有画面感的中文故事，情节要能自然串联，不要逐条解释谐音。',
    '只输出故事本身，不超过 100 个汉字，不要标题、序号或 Markdown。',
  ].join('\n')
}

export function normalizeRecallAnswer(value: string, kind: NumberMemoryKind = 'custom'): string {
  const text = String(value || '').normalize('NFKC').trim().toLowerCase()
  if (kind === 'pi') {
    return text.replace(/[\s\-—·,，]/g, '').replace(/^3\./, '')
  }
  return text.replace(/[\s\-—·,，]/g, '')
}

export function isRecallAnswerCorrect(
  expected: string,
  answer: string,
  kind: NumberMemoryKind = 'custom',
): boolean {
  const normalizedAnswer = normalizeRecallAnswer(answer, kind)
  return normalizedAnswer.length > 0 && normalizedAnswer === normalizeRecallAnswer(expected, kind)
}
