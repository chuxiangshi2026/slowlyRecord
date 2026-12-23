export interface AdventureProgressItem {
  stars: number
  bestScore: number
  plays: number
}

export type AdventureProgress = Record<number, AdventureProgressItem>

export function calculateAdventureStars(mistakes: number): number {
  if (mistakes <= 0) return 3
  if (mistakes === 1) return 2
  return 1
}

export function adventureScore(stars: number): number {
  return Math.max(1, Math.min(3, stars)) * 100
}

export function isAdventureLevelUnlocked(progress: AdventureProgress, level: number, firstLevel = 1): boolean {
  if (level <= firstLevel) return true
  return (progress[level - 1]?.plays ?? 0) > 0
}

export function recommendedAdventureLevel(
  progress: AdventureProgress,
  levels: readonly { level: number }[],
  firstLevel?: number,
): number {
  for (const item of levels) {
    if (isAdventureLevelUnlocked(progress, item.level, firstLevel) && !(progress[item.level]?.plays > 0)) return item.level
  }
  return levels[levels.length - 1]?.level ?? 1
}

export function recordAdventureResult(
  progress: AdventureProgress,
  level: number,
  stars: number,
): AdventureProgress {
  const safeStars = Math.max(1, Math.min(3, Math.round(stars)))
  const prev = progress[level] ?? { stars: 0, bestScore: 0, plays: 0 }
  return {
    ...progress,
    [level]: {
      stars: Math.max(prev.stars, safeStars),
      bestScore: Math.max(prev.bestScore, adventureScore(safeStars)),
      plays: prev.plays + 1,
    },
  }
}

export function totalAdventureStars(progress: AdventureProgress, levels: readonly { level: number }[]): number {
  return levels.reduce((sum, item) => sum + (progress[item.level]?.stars ?? 0), 0)
}

export function parseAdventureProgress(raw: unknown): AdventureProgress {
  let value: unknown = raw
  if (typeof raw === 'string') {
    try {
      value = JSON.parse(raw)
    } catch {
      return {}
    }
  }
  if (!value || typeof value !== 'object' || Array.isArray(value)) return {}

  const result: AdventureProgress = {}
  for (const [key, item] of Object.entries(value)) {
    if (!/^[1-9]\d*$/.test(key)) continue
    const level = Number(key)
    if (!Number.isSafeInteger(level)) continue
    if (!item || typeof item !== 'object' || Array.isArray(item)) continue
    const candidate = item as Partial<AdventureProgressItem>
    if (typeof candidate.stars !== 'number' || !Number.isFinite(candidate.stars)) continue
    if (typeof candidate.bestScore !== 'number' || !Number.isFinite(candidate.bestScore) || candidate.bestScore < 0) continue
    if (typeof candidate.plays !== 'number' || !Number.isInteger(candidate.plays) || candidate.plays < 0) continue
    result[level] = {
      stars: Math.max(0, Math.min(3, Math.round(candidate.stars))),
      bestScore: candidate.bestScore,
      plays: candidate.plays,
    }
  }
  return result
}

export function mergeAdventureProgress(local: AdventureProgress, stored: AdventureProgress): AdventureProgress {
  const merged: AdventureProgress = {}
  for (const level of new Set([...Object.keys(local), ...Object.keys(stored)])) {
    const a = local[Number(level)]
    const b = stored[Number(level)]
    merged[Number(level)] = {
      stars: Math.max(a?.stars ?? 0, b?.stars ?? 0),
      bestScore: Math.max(a?.bestScore ?? 0, b?.bestScore ?? 0),
      plays: Math.max(a?.plays ?? 0, b?.plays ?? 0),
    }
  }
  return merged
}
