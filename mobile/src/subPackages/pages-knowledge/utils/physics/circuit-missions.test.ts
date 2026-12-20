import { describe, expect, it } from 'vitest'
import {
  CIRCUIT_BASIC_STEPS,
  createCircuitSnapshot,
  getCircuitGameHint,
  getCircuitStepInitial,
  isCircuitStepComplete,
} from './circuit-missions'

describe('三步电学任务判定', () => {
  it('第一步：开关断开不完成，闭合且灯泡功率大于 0 才完成', () => {
    const initial = getCircuitStepInitial(0)
    expect(initial.preset).toBe('circuit-switch')
    expect(initial.state.switchClosed).toBe(false)

    const openSnap = createCircuitSnapshot(initial.preset, initial.state)
    expect(openSnap.solution.status).toBe('open')
    expect(isCircuitStepComplete(0, openSnap)).toBe(false)

    const closedSnap = createCircuitSnapshot('circuit-switch', { ...initial.state, switchClosed: true })
    expect(closedSnap.solution.status).toBe('ok')
    expect(closedSnap.solution.readings.lamp1.power).toBeGreaterThan(0)
    expect(isCircuitStepComplete(0, closedSnap)).toBe(true)
  })

  it('第一步：错误 preset 或灯泡功率为 0 时不完成', () => {
    const seriesClosed = createCircuitSnapshot('circuit-series', { voltage: 12, r1: 10, r2: 20, switchClosed: true })
    expect(seriesClosed.solution.status).toBe('ok')
    expect(isCircuitStepComplete(0, seriesClosed)).toBe(false)

    const shorted = createCircuitSnapshot('circuit-short', { voltage: 12, r1: 10, r2: 20, switchClosed: true })
    expect(shorted.solution.status).toBe('short')
    expect(isCircuitStepComplete(0, shorted)).toBe(false)
  })

  it('第二步：仅 12V / 12Ω / 1.00A 完成，其他电压或电阻给出方向提示', () => {
    const init = getCircuitStepInitial(1)
    expect(init).toMatchObject({ preset: 'circuit-ohm', state: { voltage: 12, r1: 10 } })
    const initSnap = createCircuitSnapshot(init.preset, init.state)
    expect(isCircuitStepComplete(1, initSnap)).toBe(false)
    expect(getCircuitGameHint(1, initSnap.solution.totalCurrent)).toContain('＋')

    const lowCurrent = createCircuitSnapshot('circuit-ohm', { ...init.state, r1: 20 })
    expect(isCircuitStepComplete(1, lowCurrent)).toBe(false)
    expect(getCircuitGameHint(1, lowCurrent.solution.totalCurrent)).toContain('−')

    const highCurrent = createCircuitSnapshot('circuit-ohm', { ...init.state, r1: 8 })
    expect(isCircuitStepComplete(1, highCurrent)).toBe(false)
    expect(getCircuitGameHint(1, highCurrent.solution.totalCurrent)).toContain('＋')

    const wrongVoltage = createCircuitSnapshot('circuit-ohm', { ...init.state, voltage: 24, r1: 24 })
    expect(wrongVoltage.solution.totalCurrent).toBeCloseTo(1, 6)
    expect(isCircuitStepComplete(1, wrongVoltage)).toBe(false)

    const target = createCircuitSnapshot('circuit-ohm', { ...init.state, r1: 12 })
    expect(target.solution.totalCurrent).toBeCloseTo(1, 6)
    expect(isCircuitStepComplete(1, target)).toBe(true)
    expect(getCircuitGameHint(1, target.solution.totalCurrent)).toContain('绿区')
  })

  it('第三步：从 12Ω 继续，仅 12V / 24Ω / 0.50A 完成', () => {
    const init = getCircuitStepInitial(2)
    expect(init.state).toMatchObject({ voltage: 12, r1: 12 })
    const startSnap = createCircuitSnapshot(init.preset, init.state)
    expect(isCircuitStepComplete(2, startSnap)).toBe(false)
    expect(isCircuitStepComplete(1, startSnap)).toBe(true)
    expect(getCircuitGameHint(2, startSnap.solution.totalCurrent)).toContain('＋')

    const wrongVoltage = createCircuitSnapshot('circuit-ohm', { voltage: 24, r1: 48, r2: 20, switchClosed: true })
    expect(wrongVoltage.solution.totalCurrent).toBeCloseTo(0.5, 6)
    expect(isCircuitStepComplete(2, wrongVoltage)).toBe(false)

    const tooLow = createCircuitSnapshot('circuit-ohm', { ...init.state, r1: 36 })
    expect(isCircuitStepComplete(2, tooLow)).toBe(false)
    expect(getCircuitGameHint(2, tooLow.solution.totalCurrent)).toContain('−')

    const target = createCircuitSnapshot('circuit-ohm', { ...init.state, r1: 24 })
    expect(target.solution.totalCurrent).toBeCloseTo(0.5, 6)
    expect(isCircuitStepComplete(2, target)).toBe(true)
    expect(CIRCUIT_BASIC_STEPS[2].conclusion).toBe('电压不变，电阻加倍，电流减半。')
  })

  it('非法步骤序号不完成，关联卡片去重后为 3 张', () => {
    const snap = createCircuitSnapshot('circuit-ohm', { voltage: 12, r1: 12, r2: 20, switchClosed: true })
    expect(isCircuitStepComplete(-1, snap)).toBe(false)
    expect(isCircuitStepComplete(3, snap)).toBe(false)
    const cardIds = new Set(CIRCUIT_BASIC_STEPS.flatMap(s => s.cardIds))
    expect([...cardIds].sort()).toEqual(['physics-electricity-1', 'physics-electricity-12', 'physics-electricity-7'])
  })
})
