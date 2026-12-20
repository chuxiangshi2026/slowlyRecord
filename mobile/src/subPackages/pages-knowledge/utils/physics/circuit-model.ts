import type { CircuitComponent } from './circuit-types'
import type { ElectricSimulationId, SimulationId } from './simulation-registry'

export interface CircuitLabState {
  voltage: number
  r1: number
  r2: number
  switchClosed: boolean
}

export const DEFAULT_CIRCUIT_STATE: CircuitLabState = {
  voltage: 12,
  r1: 10,
  r2: 20,
  switchClosed: true,
}

export const CIRCUIT_PRESETS: ReadonlyArray<{ id: ElectricSimulationId; label: string; tip: string }> = [
  { id: 'circuit-series', label: '串联电路', tip: '串联电路中电流处处相等，总电压等于各灯泡电压之和，总电阻为各电阻之和。改变 L₂ 阻值，可观察 L₁ 亮度变化。' },
  { id: 'circuit-parallel', label: '并联电路', tip: '并联电路各支路两端电压相等，干路电流等于各支路电流之和；总电阻小于任一支路电阻。' },
  { id: 'circuit-switch', label: '开关控制', tip: '串联电路中开关控制整个回路；开关断开时电流为 0，灯泡熄灭。' },
  { id: 'circuit-short', label: '短路演示', tip: '电源两极被理想导线直接连通时发生电源短路，电流过大；断开短路线后恢复为正常串联电路。' },
  { id: 'circuit-ohm', label: '欧姆定律 / 电表', tip: '欧姆定律 I=U/R：电流表串联测电流，电压表并联测电阻两端电压。调节电压或电阻验证正比、反比关系。' },
]

export function hasMainSwitch(preset: SimulationId): boolean {
  return preset === 'circuit-series' || preset === 'circuit-parallel' || preset === 'circuit-switch'
}

export function hasSecondLoad(preset: SimulationId): boolean {
  return preset === 'circuit-series' || preset === 'circuit-parallel' || preset === 'circuit-short'
}

export function createCircuitComponents(preset: ElectricSimulationId, state: CircuitLabState): CircuitComponent[] {
  const bat: CircuitComponent = { id: 'bat', type: 'battery', from: 'A', to: 'GND', voltage: state.voltage }
  const sw: CircuitComponent = { id: 'sw', type: 'switch', from: 'A', to: 'B', closed: state.switchClosed }
  switch (preset) {
    case 'circuit-series':
      return [
        bat, sw,
        { id: 'lamp1', type: 'lamp', from: 'B', to: 'C', resistance: state.r1 },
        { id: 'lamp2', type: 'lamp', from: 'C', to: 'GND', resistance: state.r2 },
      ]
    case 'circuit-parallel':
      return [
        bat, sw,
        { id: 'lamp1', type: 'lamp', from: 'B', to: 'GND', resistance: state.r1 },
        { id: 'lamp2', type: 'lamp', from: 'B', to: 'GND', resistance: state.r2 },
      ]
    case 'circuit-short':
      return [
        bat,
        { id: 'lamp1', type: 'lamp', from: 'A', to: 'B', resistance: state.r1 },
        { id: 'lamp2', type: 'lamp', from: 'B', to: 'GND', resistance: state.r2 },
        { id: 'sw', type: 'switch', from: 'A', to: 'GND', closed: state.switchClosed },
      ]
    case 'circuit-ohm':
      return [
        bat,
        { id: 'am', type: 'ammeter', from: 'A', to: 'B' },
        { id: 'r1', type: 'resistor', from: 'B', to: 'GND', resistance: state.r1 },
        { id: 'vm', type: 'voltmeter', from: 'B', to: 'GND' },
      ]
    case 'circuit-switch':
      return [
        bat, sw,
        { id: 'lamp1', type: 'lamp', from: 'B', to: 'GND', resistance: state.r1 },
      ]
  }
}
