import { describe, expect, it } from 'vitest'
import { solveRefraction, solveThinLens } from './optics'
import { getBarMagnetModel, solveSolenoid } from './magnetism'

describe('光学实验计算', () => {
  it('反射角等于入射角，空气到玻璃折射角符合斯涅尔定律', () => {
    const r = solveRefraction({ incidenceDeg: 30, n1: 1, n2: 1.5 })
    expect(r.status).toBe('ok')
    expect(r.reflectedDeg).toBe(30)
    expect(r.refractedDeg).toBeCloseTo(19.4712, 3)
  })

  it('光密到光疏超过临界角时返回全反射', () => {
    const r = solveRefraction({ incidenceDeg: 50, n1: 1.5, n2: 1 })
    expect(r.status).toBe('total-internal-reflection')
    expect(r.refractedDeg).toBeNull()
    expect(r.criticalDeg).toBeCloseTo(41.8103, 3)
    expect(r.reflectedDeg).toBe(50)
  })

  it('凸透镜实像、虚像和无穷远状态正确', () => {
    const real = solveThinLens({ focalLength: 10, objectDistance: 30 })
    expect(real.status).toBe('real')
    expect(real.imageDistance).toBeCloseTo(15, 5)
    expect(real.magnification).toBeCloseTo(-0.5, 5)
    expect(real.inverted).toBe(true)
    expect(real.enlarged).toBe(false)

    const virtual = solveThinLens({ focalLength: 10, objectDistance: 5 })
    expect(virtual.status).toBe('virtual')
    expect(virtual.imageDistance).toBeCloseTo(-10, 5)
    expect(virtual.magnification).toBeCloseTo(2, 5)
    expect(virtual.inverted).toBe(false)

    expect(solveThinLens({ focalLength: 10, objectDistance: 10 }).status).toBe('at-infinity')
    expect(solveThinLens({ focalLength: 0, objectDistance: 10 }).status).toBe('invalid')
    expect(solveRefraction({ incidenceDeg: -1, n1: 1, n2: 1.5 }).status).toBe('invalid')
  })
})

describe('电磁实验计算', () => {
  it('通电螺线管磁感应强度、方向与磁极正确', () => {
    const r = solveSolenoid({ turns: 100, lengthM: 1, current: 2 })
    expect(r.status).toBe('ok')
    expect(r.fieldTesla).toBeCloseTo(4 * Math.PI * 1e-7 * 200, 12)
    expect(r.fieldDirection).toBe('right')
    expect(r.leftPole).toBe('S')
    expect(r.rightPole).toBe('N')

    const reversed = solveSolenoid({ turns: 100, lengthM: 1, current: -2, relativePermeability: 200 })
    expect(reversed.fieldDirection).toBe('left')
    expect(reversed.leftPole).toBe('N')
    expect(reversed.rightPole).toBe('S')
    expect(reversed.fieldTesla).toBeCloseTo(r.fieldTesla * 200, 12)
  })

  it('零电流与非法参数有结构化状态', () => {
    expect(solveSolenoid({ turns: 100, lengthM: 1, current: 0 }).status).toBe('off')
    expect(solveSolenoid({ turns: 0, lengthM: 1, current: 1 }).status).toBe('invalid')
    expect(getBarMagnetModel(true)).toEqual({ leftPole: 'S', rightPole: 'N', compassAngleDeg: 180 })
  })
})
