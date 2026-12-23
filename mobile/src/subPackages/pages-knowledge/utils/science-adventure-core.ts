import {
  isAdventureLevelUnlocked,
  recommendedAdventureLevel,
  totalAdventureStars,
  type AdventureProgress,
} from './adventure-progress'
import {
  CIRCUIT_ADVENTURE_LEVELS,
  type CircuitAdventureLevel,
} from './physics/circuit-adventure'

export type ScienceSubjectId = 'electricity' | 'mechanics' | 'optics' | 'chemistry' | (string & {})
export type AdventureStageType = 'circuit'

export interface ScienceAdventurePack {
  id: string
  subjectId: ScienceSubjectId
  subjectLabel: string
  title: string
  subtitle: string
  icon: string
  stageType: AdventureStageType
  storageKey: string
  trackEvent: string
  finishSummary: string
  levels: readonly CircuitAdventureLevel[]
}

export interface ScienceAdventureTarget {
  pack: ScienceAdventurePack
  level?: number
}

export const CIRCUIT_ADVENTURE_PACK: ScienceAdventurePack = {
  id: 'circuit',
  subjectId: 'electricity',
  subjectLabel: '电学',
  title: '电路大冒险',
  subtitle: '点点开关、调调电阻，玩着就把电路学会',
  icon: '⚡',
  stageType: 'circuit',
  storageKey: 'slowlyrecord_circuit_adventure_progress_v1',
  trackEvent: 'circuit_adventure',
  finishSummary: '你已经玩转闭合电路、电表、欧姆定律和串并联。电路不是背公式，而是真的能动起来！',
  levels: CIRCUIT_ADVENTURE_LEVELS,
}

export const SCIENCE_ADVENTURE_PACKS: readonly ScienceAdventurePack[] = [
  CIRCUIT_ADVENTURE_PACK,
]

export const DEFAULT_SCIENCE_ADVENTURE_ID = CIRCUIT_ADVENTURE_PACK.id

const SIMULATION_ADVENTURE_TARGETS: Readonly<Record<string, { packId: string; level?: number }>> = {
  'circuit-switch': { packId: 'circuit', level: 1 },
  'circuit-ohm': { packId: 'circuit', level: 4 },
  'circuit-series': { packId: 'circuit', level: 7 },
  'circuit-parallel': { packId: 'circuit', level: 8 },
  'circuit-short': { packId: 'circuit' },
}

export function getScienceAdventurePack(id?: unknown): ScienceAdventurePack {
  if (typeof id === 'string' && id) {
    const found = SCIENCE_ADVENTURE_PACKS.find(item => item.id === id)
    if (found) return found
  }
  return SCIENCE_ADVENTURE_PACKS[0]
}

export function resolveScienceAdventureTarget(simulationId: unknown): ScienceAdventureTarget | null {
  if (typeof simulationId !== 'string') return null
  const mapped = SIMULATION_ADVENTURE_TARGETS[simulationId]
  if (!mapped) return null
  return {
    pack: getScienceAdventurePack(mapped.packId),
    ...(typeof mapped.level === 'number' ? { level: mapped.level } : {}),
  }
}

export function buildScienceAdventureUrl(simulationId: unknown): string | null {
  const target = resolveScienceAdventureTarget(simulationId)
  if (!target) return null
  const query = [
    `simulationId=${encodeURIComponent(String(simulationId))}`,
    `pack=${encodeURIComponent(target.pack.id)}`,
  ]
  if (target.level !== undefined) query.push(`level=${target.level}`)
  return `/subPackages/pages-knowledge/physics-lab?${query.join('&')}`
}

export function isScienceLevelUnlocked(progress: AdventureProgress, level: number): boolean {
  return isAdventureLevelUnlocked(progress, level)
}

export function recommendedScienceLevel(pack: ScienceAdventurePack, progress: AdventureProgress): number {
  return recommendedAdventureLevel(progress, pack.levels)
}

export function totalScienceStars(pack: ScienceAdventurePack, progress: AdventureProgress): number {
  return totalAdventureStars(progress, pack.levels)
}

export function maxScienceStars(pack: ScienceAdventurePack): number {
  return pack.levels.length * 3
}
