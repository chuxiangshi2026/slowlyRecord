export const ELECTRIC_SIMULATION_IDS = [
  'circuit-series',
  'circuit-parallel',
  'circuit-switch',
  'circuit-short',
  'circuit-ohm',
] as const

export type ElectricSimulationId = (typeof ELECTRIC_SIMULATION_IDS)[number]

export const SIMULATION_IDS = [
  ...ELECTRIC_SIMULATION_IDS,
  'optics-reflection',
  'optics-refraction',
  'optics-lens',
  'magnetism-bar',
  'magnetism-electromagnet',
] as const

export type SimulationId = (typeof SIMULATION_IDS)[number]
export type SimulationScene = 'electricity' | 'optics' | 'magnetism'

export const DEFAULT_PRESET_BY_SCENE: Record<SimulationScene, SimulationId> = {
  electricity: 'circuit-series',
  optics: 'optics-refraction',
  magnetism: 'magnetism-bar',
}

export function getSimulationScene(id: SimulationId): SimulationScene {
  if (id.startsWith('optics-')) return 'optics'
  if (id.startsWith('magnetism-')) return 'magnetism'
  return 'electricity'
}

export function isSimulationId(value: unknown): value is SimulationId {
  return typeof value === 'string' && (SIMULATION_IDS as readonly string[]).includes(value)
}

export function isElectricSimulationId(value: unknown): value is ElectricSimulationId {
  return typeof value === 'string' && (ELECTRIC_SIMULATION_IDS as readonly string[]).includes(value)
}
