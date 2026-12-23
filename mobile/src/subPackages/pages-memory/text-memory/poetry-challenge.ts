export interface ChoiceQuestion {
  id: string
  kind: 'next' | 'prev'
  promptLabel: string
  prompt: string
  answer: string
  options: string[]
  answerIndex: number
}

export interface PoolTile {
  id: number
  char: string
}

export interface PuzzleItem {
  id: string
  answerChars: string[]
  pool: PoolTile[]
}

const CLASSIC_FALLBACK = [
  '床前明月光', '疑是地上霜', '举头望明月', '低头思故乡',
  '白日依山尽', '黄河入海流', '欲穷千里目', '更上一层楼',
  '春眠不觉晓', '处处闻啼鸟', '夜来风雨声', '花落知多少',
  '锄禾日当午', '汗滴禾下土', '谁知盘中餐', '粒粒皆辛苦',
  '好雨知时节', '当春乃发生', '随风潜入夜', '润物细无声',
  '海内存知己', '天涯若比邻', '明月松间照', '清泉石上流',
]

export function cleanChallengeChars(text: string): string[] {
  const chars = Array.from(text || '')
  const han = chars.filter(ch => /[一-龥]/.test(ch))
  if (han.length >= 2) return han
  return chars.filter(ch => !/[\s，。！？、；：,.!?;:（）()「」『』《》]/i.test(ch))
}

export function extractClauses(content: string, maxChars = 18): string[] {
  const seen = new Set<string>()
  const result: string[] = []
  for (const part of String(content || '').split(/[\n，。！？、；,.!?;:：]+/)) {
    const clause = part.trim()
    if (!clause || seen.has(clause)) continue
    const len = cleanChallengeChars(clause).length
    if (len >= 2 && len <= maxChars) {
      seen.add(clause)
      result.push(clause)
    }
  }
  return result
}

export function shuffleArray<T>(list: readonly T[], rng: () => number = Math.random): T[] {
  const arr = [...list]
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1))
    const tmp = arr[i]
    arr[i] = arr[j]
    arr[j] = tmp
  }
  return arr
}

function pickDistractors(answer: string, pool: readonly string[], rng: () => number, count = 3): string[] {
  const answerLen = cleanChallengeChars(answer).length
  const candidates = Array.from(new Set([...pool, ...CLASSIC_FALLBACK]))
    .filter(item => item !== answer)
  const sameLen = shuffleArray(candidates.filter(item => cleanChallengeChars(item).length === answerLen), rng)
  const nearLen = shuffleArray(candidates.filter(item => {
    const diff = Math.abs(cleanChallengeChars(item).length - answerLen)
    return diff > 0 && diff <= 3
  }), rng)
  const others = candidates.filter(item => Math.abs(cleanChallengeChars(item).length - answerLen) > 3)
  return [...sameLen, ...nearLen, ...others].slice(0, count)
}

export function buildChoiceQuestions(content: string, maxCount = 8, rng: () => number = Math.random): ChoiceQuestion[] {
  const clauses = extractClauses(content, 22)
  if (clauses.length < 2) return []
  const candidates: Array<{ kind: 'next' | 'prev'; prompt: string; answer: string }> = []
  for (let i = 0; i < clauses.length - 1; i++) {
    candidates.push({ kind: 'next', prompt: clauses[i], answer: clauses[i + 1] })
    candidates.push({ kind: 'prev', prompt: clauses[i + 1], answer: clauses[i] })
  }
  return shuffleArray(candidates, rng).slice(0, maxCount).map((item, index) => {
    const distractors = pickDistractors(item.answer, clauses, rng)
    const options = shuffleArray([item.answer, ...distractors], rng)
    return {
      id: `c-${index}-${item.prompt}`,
      kind: item.kind,
      promptLabel: item.kind === 'next' ? '选出下一句' : '选出上一句',
      prompt: item.prompt,
      answer: item.answer,
      options,
      answerIndex: options.indexOf(item.answer),
    }
  })
}

export function buildPuzzleItems(content: string, maxCount = 8, rng: () => number = Math.random): PuzzleItem[] {
  let clauses = extractClauses(content, 14).filter(c => cleanChallengeChars(c).length >= 3)
  if (clauses.length < 3) clauses = extractClauses(content, 20).filter(c => cleanChallengeChars(c).length >= 2)
  return shuffleArray(clauses, rng).slice(0, maxCount).map((clause, index) => {
    const answerChars = cleanChallengeChars(clause)
    let pool = shuffleArray(answerChars.map((char, id) => ({ id, char })), rng)
    if (pool.length >= 2 && pool.every((tile, i) => tile.char === answerChars[i])) {
      pool = [...pool]
      const tmp = pool[0]
      pool[0] = pool[1]
      pool[1] = tmp
    }
    return { id: `p-${index}-${clause}`, answerChars, pool }
  })
}

export function challengeStars(correct: number, total: number, hintsUsed = 0): number {
  if (total <= 0) return 1
  const ratio = correct / total
  const base = ratio >= 0.85 ? 3 : ratio >= 0.6 ? 2 : 1
  // 用过提示也能通关，但封顶 2 星，避免全程靠提示拿满星
  return hintsUsed > 0 ? Math.min(base, 2) : base
}
