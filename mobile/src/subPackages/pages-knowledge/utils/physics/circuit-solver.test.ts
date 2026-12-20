import { describe, expect, it } from 'vitest'
import { createCircuitComponents, DEFAULT_CIRCUIT_STATE, hasMainSwitch, hasSecondLoad } from './circuit-model'
import { solveCircuit } from './circuit-solver'
import type { CircuitComponent } from './circuit-types'
import { ELECTRIC_SIMULATION_IDS, isSimulationId } from './simulation-registry'

const base = (id: string, type: CircuitComponent['type'], from: string, to: string, extra: Partial<CircuitComponent> = {}): CircuitComponent => ({
  id, type, from, to, ...extra,
})

describe('直流电路求解器（小程序 MNA）', () => {
  it('串联电路：总电阻、电流、分压与灯泡功率正确', () => {
    const r = solveCircuit([
      base('bat', 'battery', 'A', 'GND', { voltage: 12 }),
      base('r1', 'lamp', 'A', 'B', { resistance: 10 }),
      base('r2', 'lamp', 'B', 'GND', { resistance: 20 }),
    ])
    expect(r.status).toBe('ok')
    expect(r.totalResistance).toBeCloseTo(30, 5)
    expect(r.totalCurrent).toBeCloseTo(0.4, 5)
    expect(r.readings.r1.voltage).toBeCloseTo(4, 5)
    expect(r.readings.r2.voltage).toBeCloseTo(8, 5)
    expect(r.readings.r1.power).toBeCloseTo(1.6, 5)
    expect(r.readings.r2.power).toBeCloseTo(3.2, 5)
  })

  it('并联电路：各支路电压相等，总电流为支路之和', () => {
    const r = solveCircuit([
      base('bat', 'battery', 'A', 'GND', { voltage: 12 }),
      base('r1', 'resistor', 'A', 'GND', { resistance: 10 }),
      base('r2', 'resistor', 'A', 'GND', { resistance: 20 }),
    ])
    expect(r.status).toBe('ok')
    expect(r.readings.r1.current).toBeCloseTo(1.2, 5)
    expect(r.readings.r2.current).toBeCloseTo(0.6, 5)
    expect(r.totalCurrent).toBeCloseTo(1.8, 5)
    expect(r.totalResistance).toBeCloseTo(20 / 3, 5)
  })

  it('开关闭合导通，开关断开为断路（电流 0）', () => {
    const closed = solveCircuit([
      base('bat', 'battery', 'A', 'GND', { voltage: 6 }),
      base('sw', 'switch', 'A', 'B', { closed: true }),
      base('lamp', 'lamp', 'B', 'GND', { resistance: 6 }),
    ])
    expect(closed.status).toBe('ok')
    expect(closed.readings.lamp.current).toBeCloseTo(1, 5)
    expect(closed.readings.sw.current).toBeCloseTo(1, 5)

    const opened = solveCircuit([
      base('bat', 'battery', 'A', 'GND', { voltage: 6 }),
      base('sw', 'switch', 'A', 'B', { closed: false }),
      base('lamp', 'lamp', 'B', 'GND', { resistance: 6 }),
    ])
    expect(opened.status).toBe('open')
    expect(opened.totalCurrent).toBe(0)
    expect(opened.readings.lamp.brightness).toBe(0)
  })

  it('电源被理想导线直接短接时返回 short 状态且不产生 NaN', () => {
    const r = solveCircuit([
      base('bat', 'battery', 'A', 'GND', { voltage: 12 }),
      base('load', 'lamp', 'A', 'GND', { resistance: 6 }),
      base('w1', 'wire', 'A', 'X'),
      base('w2', 'wire', 'X', 'GND'),
    ])
    expect(r.status).toBe('short')
    expect(r.totalCurrent).toBe(0)
    expect(Object.values(r.readings).every((x) => Number.isFinite(x.current))).toBe(true)
  })

  it('负载两端被导线短接时，负载电流为 0，导线承担回路电流', () => {
    const r = solveCircuit([
      base('bat', 'battery', 'A', 'GND', { voltage: 6 }),
      base('limit', 'resistor', 'A', 'B', { resistance: 10 }),
      base('lamp', 'lamp', 'B', 'GND', { resistance: 6 }),
      base('w', 'wire', 'B', 'GND'),
    ])
    expect(r.status).toBe('ok')
    expect(r.readings.lamp.current).toBe(0)
    expect(r.readings.w.current).toBeCloseTo(0.6, 5)
  })

  it('电流表与电压表读数正确', () => {
    const r = solveCircuit([
      base('bat', 'battery', 'A', 'GND', { voltage: 12 }),
      base('am', 'ammeter', 'A', 'B'),
      base('lamp', 'lamp', 'B', 'GND', { resistance: 4 }),
      base('vm', 'voltmeter', 'B', 'GND'),
    ])
    expect(r.status).toBe('ok')
    expect(r.readings.am.current).toBeCloseTo(3, 5)
    expect(r.readings.vm.voltage).toBeCloseTo(12, 5)
    expect(r.readings.vm.current).toBe(0)
  })

  it('非法电阻与无解理想电源冲突返回结构化错误', () => {
    expect(solveCircuit([base('bat', 'battery', 'A', 'GND', { voltage: 12 }), base('bad', 'resistor', 'A', 'GND', { resistance: 0 })]).status).toBe('invalid')
    const conflict = solveCircuit([
      base('b1', 'battery', 'A', 'GND', { voltage: 6 }),
      base('b2', 'battery', 'A', 'GND', { voltage: 9 }),
    ])
    expect(conflict.status).toBe('unsolvable')
  })
})

describe('电学实验室预设', () => {
  it('五种预设均可求解，默认读数与桌面端一致', () => {
    const state = { ...DEFAULT_CIRCUIT_STATE }
    const expected = {
      'circuit-series': { status: 'ok', current: 0.4 },
      'circuit-parallel': { status: 'ok', current: 1.8 },
      'circuit-switch': { status: 'ok', current: 1.2 },
      'circuit-short': { status: 'short', current: 0 },
      'circuit-ohm': { status: 'ok', current: 1.2 },
    } as const
    for (const id of ELECTRIC_SIMULATION_IDS) {
      const result = solveCircuit(createCircuitComponents(id, state))
      expect(result.status, id).toBe(expected[id].status)
      expect(result.totalCurrent, id).toBeCloseTo(expected[id].current, 5)
      expect(Object.values(result.readings).every(r => Number.isFinite(r.current) && Number.isFinite(r.voltage)), id).toBe(true)
    }
    expect(solveCircuit(createCircuitComponents('circuit-ohm', state)).readings.vm.voltage).toBeCloseTo(12, 5)
    expect(hasMainSwitch('circuit-series')).toBe(true)
    expect(hasMainSwitch('circuit-short')).toBe(false)
    expect(hasSecondLoad('circuit-switch')).toBe(false)
    expect(isSimulationId('circuit-series')).toBe(true)
    expect(isSimulationId('unknown')).toBe(false)
  })

  it('带主开关的预设断开开关后均为断路', () => {
    for (const id of ELECTRIC_SIMULATION_IDS.filter(hasMainSwitch)) {
      const result = solveCircuit(createCircuitComponents(id, { ...DEFAULT_CIRCUIT_STATE, switchClosed: false }))
      expect(result.status, id).toBe('open')
      expect(result.totalCurrent, id).toBe(0)
    }
  })
})
