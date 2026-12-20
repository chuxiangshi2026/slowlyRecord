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

const COMBOS_BY_LENGTH = [...getComboLetters()].sort((a, b) => b.length - a.length)

export function splitLetters(text: string): string[] {
  const clean = text.toLowerCase().replace(/[^a-z]/g, '')
  const segments: string[] = []
  let index = 0
  while (index < clean.length) {
    const combo = COMBOS_BY_LENGTH.find(candidate => clean.startsWith(candidate, index))
    if (combo) {
      segments.push(combo)
      index += combo.length
    } else {
      segments.push(clean[index])
      index += 1
    }
  }
  return segments
}

export function letterChainOf(
  text: string,
  lookup: (letters: string) => LetterChainMapping | undefined,
): LetterChainLink[] {
  return splitLetters(text).map(letters => {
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
