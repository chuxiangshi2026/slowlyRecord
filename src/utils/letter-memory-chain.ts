import { getComboLetters } from './letter-memory-preset'

export interface LetterChainLink {
  letters: string
  imageUrl: string
  description: string
}

export interface LetterChainMapping {
  imageUrl: string
  description?: string
}

const PRESET_COMBOS = [...getComboLetters()].sort((a, b) => b.length - a.length)

function combosByLength(extraCombos: readonly string[] = []): string[] {
  const merged = new Set<string>(PRESET_COMBOS)
  for (const combo of extraCombos) {
    const normalized = String(combo || '').toLowerCase().replace(/[^a-z]/g, '')
    if (normalized.length > 1) merged.add(normalized)
  }
  return [...merged].sort((a, b) => b.length - a.length)
}

export function splitLetters(text: string, extraCombos: readonly string[] = []): string[] {
  const combos = combosByLength(extraCombos)
  const segments: string[] = []
  // 按非字母分隔成词，避免字母组合跨单词边界误拼（如 "not chair" 不应拆出 "tch"）
  const words = String(text || '').toLowerCase().split(/[^a-z]+/).filter(Boolean)
  for (const word of words) {
    let index = 0
    while (index < word.length) {
      const combo = combos.find(candidate => word.startsWith(candidate, index))
      if (combo) {
        segments.push(combo)
        index += combo.length
      } else {
        segments.push(word[index])
        index += 1
      }
    }
  }
  return segments
}

export function letterChainOf(
  text: string,
  lookup: (letters: string) => LetterChainMapping | undefined,
  extraCombos: readonly string[] = [],
): LetterChainLink[] {
  return splitLetters(text, extraCombos).map(letters => {
    const mapping = lookup(letters)
    return {
      letters,
      imageUrl: mapping?.imageUrl ?? '',
      description: mapping?.description ?? '',
    }
  })
}

export function chainToStory(chain: LetterChainLink[]): string {
  return chain.map(link => link.description || link.letters).join(' → ')
}
