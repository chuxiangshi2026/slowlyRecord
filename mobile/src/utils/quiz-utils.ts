import type { KnowledgeItem } from '@/stores/useUtils/types'

export function normalizeAnswer(value: string): string {
  return value
    .toLowerCase()
    .split('')
    .map(c => {
      const code = c.charCodeAt(0)
      if (code >= 0xFF10 && code <= 0xFF19) return String.fromCharCode(code - 0xFEE0)
      if (code >= 0xFF21 && code <= 0xFF3A) return String.fromCharCode(code - 0xFEE0)
      if (code >= 0xFF41 && code <= 0xFF5A) return String.fromCharCode(code - 0xFEE0)
      return c
    })
    .join('')
    .replace(/\s+/g, ' ')
    .trim()
}

export function levenshtein(a: string, b: string): number {
  const m = a.length
  const n = b.length
  if (m === 0) return n
  if (n === 0) return m
  let prev = Array.from({ length: n + 1 }, (_, j) => j)
  for (let i = 1; i <= m; i++) {
    const cur: number[] = [i]
    for (let j = 1; j <= n; j++) {
      cur[j] = Math.min(
        prev[j] + 1,
        cur[j - 1] + 1,
        prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1),
      )
    }
    prev = cur
  }
  return prev[n]
}

export function getOrdinal(item: KnowledgeItem): number {
  const raw = item.extras?.['序数']
  if (!raw) return NaN
  const n = parseInt(raw, 10)
  return Number.isFinite(n) ? n : NaN
}

export function scoreDistractor(
  correctItem: KnowledgeItem,
  correctText: string,
  candidateItem: KnowledgeItem,
  candidateText: string,
): number {
  const correctOrdinal = getOrdinal(correctItem)
  const candidateOrdinal = getOrdinal(candidateItem)
  if (!Number.isNaN(correctOrdinal) && !Number.isNaN(candidateOrdinal)) {
    return Math.abs(candidateOrdinal - correctOrdinal) * 10000
  }
  const dist = levenshtein(normalizeAnswer(correctText), normalizeAnswer(candidateText))
  return dist * 1000 + Math.abs(candidateText.length - correctText.length)
}

function xmur3(str: string): () => number {
  let h = 1779033703 ^ str.length
  for (let i = 0; i < str.length; i++) {
    h = Math.imul(h ^ str.charCodeAt(i), 3432918353)
    h = (h << 13) | (h >>> 19)
  }
  return () => {
    h = Math.imul(h ^ (h >>> 16), 2246822507)
    h = Math.imul(h ^ (h >>> 13), 3266489909)
    return (h ^= h >>> 16) >>> 0
  }
}

export function createSeededRng(seed: string): () => number {
  const seedFn = xmur3(seed)
  let a = seedFn()
  return () => {
    a |= 0
    a = (a + 0x6D2B79F5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

export function shuffleWithSeed<T>(items: readonly T[], seed: string): T[] {
  const result = [...items]
  const rand = createSeededRng(seed)
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1))
    ;[result[i], result[j]] = [result[j], result[i]]
  }
  return result
}
