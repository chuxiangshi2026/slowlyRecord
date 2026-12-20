import { createCircuitComponents, DEFAULT_CIRCUIT_STATE, type CircuitLabState } from './circuit-model'
import { solveCircuit } from './circuit-solver'
import type { CircuitSolution } from './circuit-types'
import type { ElectricSimulationId } from './simulation-registry'

export const CIRCUIT_BASIC_MISSION_ID = 'circuit-basic'
export const CIRCUIT_MISSION_PACK_ID = 'physics-electricity'
export const CIRCUIT_MISSION_ITEM_IDS = [
  'physics-electricity-1',
  'physics-electricity-7',
  'physics-electricity-12',
] as const

export interface CircuitSnapshot {
  preset: ElectricSimulationId
  state: CircuitLabState
  solution: CircuitSolution
}

export interface CircuitMissionStep {
  stepId: string
  preset: ElectricSimulationId
  title: string
  goal: string
  conclusion: string
  cardIds: readonly string[]
}

export const CIRCUIT_BASIC_STEPS: readonly CircuitMissionStep[] = [
  {
    stepId: 'switch-on',
    preset: 'circuit-switch',
    title: '让灯泡亮起来',
    goal: '闭合开关，让灯泡发光',
    conclusion: '电源、用电器、导线和开关构成闭合电路，开关闭合后灯泡发光。',
    cardIds: ['physics-electricity-1', 'physics-electricity-12'],
  },
  {
    stepId: 'ohm-1a',
    preset: 'circuit-ohm',
    title: '把电流调到 1.00 A',
    goal: '保持电压 12 V，调节电阻使电流达到 1.00 A',
    conclusion: '电压保持 12 V 时，电阻调到 12 Ω，电流为 1.00 A（I = U/R）。',
    cardIds: ['physics-electricity-7'],
  },
  {
    stepId: 'ohm-half',
    preset: 'circuit-ohm',
    title: '让电流减半',
    goal: '保持电压 12 V，让电流降到 0.50 A',
    conclusion: '电压不变，电阻加倍，电流减半。',
    cardIds: ['physics-electricity-7'],
  },
]

export function isCircuitMissionId(value: unknown): value is typeof CIRCUIT_BASIC_MISSION_ID {
  return value === CIRCUIT_BASIC_MISSION_ID
}

export function createCircuitSnapshot(preset: ElectricSimulationId, state: CircuitLabState): CircuitSnapshot {
  return {
    preset,
    state: { ...state },
    solution: solveCircuit(createCircuitComponents(preset, state)),
  }
}

export function getCircuitStepInitial(stepIndex: number): { preset: ElectricSimulationId; state: CircuitLabState } {
  if (stepIndex <= 0) {
    return {
      preset: 'circuit-switch',
      state: { ...DEFAULT_CIRCUIT_STATE, switchClosed: false },
    }
  }
  return {
    preset: 'circuit-ohm',
    state: { ...DEFAULT_CIRCUIT_STATE, voltage: 12, r1: stepIndex === 1 ? 10 : 12 },
  }
}

export function isCircuitStepComplete(stepIndex: number, snapshot: CircuitSnapshot): boolean {
  if (snapshot.solution.status !== 'ok') return false
  if (stepIndex === 0) {
    return snapshot.preset === 'circuit-switch'
      && snapshot.state.switchClosed
      && (snapshot.solution.readings.lamp1?.power ?? 0) > 0
  }
  if (stepIndex === 1) {
    return snapshot.preset === 'circuit-ohm'
      && snapshot.state.voltage === 12
      && snapshot.state.r1 === 12
      && Math.abs(snapshot.solution.totalCurrent - 1) < 1e-3
  }
  if (stepIndex === 2) {
    return snapshot.preset === 'circuit-ohm'
      && snapshot.state.voltage === 12
      && snapshot.state.r1 === 24
      && Math.abs(snapshot.solution.totalCurrent - 0.5) < 1e-3
  }
  return false
}

export function getCircuitGameHint(stepIndex: number, current: number): string {
  if (stepIndex === 0) {
    return current > 0 ? '看，光点绕着线圈跑起来了！' : '点一下开关，让光点跑起来'
  }
  if (stepIndex === 1) {
    if (Math.abs(current - 1) < 1e-3) return '就是现在，指针进绿区啦！'
    return current > 1 ? '光点跑得有点快，点 ＋ 把闸门调小一点' : '光点跑得有点慢，点 − 把闸门开大一点'
  }
  if (stepIndex === 2) {
    if (Math.abs(current - 0.5) < 1e-3) return '速度正好减半！'
    return current > 0.5 ? '还没慢下来，继续点 ＋ 增大电阻' : '有点太慢啦，点 − 减小一点电阻'
  }
  return ''
}
