import { describe, expect, it } from 'vitest'
import {
  CIRCUIT_ADVENTURE_LEVELS,
  actionCurrent,
  actionHint,
  calculateCircuitStars,
  calculateStageCurrents,
  getCircuitLevel,
  isActionGoalComplete,
  recordCircuitLevelResult,
} from './circuit-adventure'

describe('电路大冒险关卡', () => {
  it('共 8 关且题型交替、数据完整、答案索引有效', () => {
    expect(CIRCUIT_ADVENTURE_LEVELS).toHaveLength(8)
    expect(CIRCUIT_ADVENTURE_LEVELS.map(item => item.level)).toEqual([1, 2, 3, 4, 5, 6, 7, 8])
    for (const level of CIRCUIT_ADVENTURE_LEVELS) {
      expect(level.title.length).toBeGreaterThan(2)
      expect(level.goal.length).toBeGreaterThan(5)
      expect(level.explain.length).toBeGreaterThan(10)
      expect(level.hint.length).toBeGreaterThan(5)
      if (level.kind === 'choice') {
        expect(level.options!.length).toBeGreaterThanOrEqual(3)
        expect(new Set(level.options).size).toBe(level.options!.length)
        expect(level.answer).toBeGreaterThanOrEqual(0)
        expect(level.answer).toBeLessThan(level.options!.length)
      }
    }
    const choiceAnswers = CIRCUIT_ADVENTURE_LEVELS.filter(level => level.kind === 'choice').map(level => level.answer)
    // 正确答案位置必须分散，不能全落在同一个字母上被“盲点 A”通关
    expect(new Set(choiceAnswers).size).toBeGreaterThanOrEqual(3)
    expect(CIRCUIT_ADVENTURE_LEVELS.some(level => level.kind === 'switch')).toBe(true)
    expect(CIRCUIT_ADVENTURE_LEVELS.filter(level => level.kind === 'resistance')).toHaveLength(2)
  })

  it('开关关初始未达标、闭合后达标；两个调阻关都能用滑杆整数电阻准确调到目标电流', () => {
    const switchLevel = getCircuitLevel(1)!
    expect(isActionGoalComplete(switchLevel, switchLevel.initial)).toBe(false)
    expect(isActionGoalComplete(switchLevel, { ...switchLevel.initial, switchClosed: true })).toBe(true)
    expect(actionCurrent(switchLevel, { ...switchLevel.initial, switchClosed: false })).toBe(0)

    for (const level of CIRCUIT_ADVENTURE_LEVELS.filter(item => item.kind === 'resistance')) {
      expect(isActionGoalComplete(level, level.initial)).toBe(false)
      const reachable = []
      for (let r = level.sliderMin!; r <= level.sliderMax!; r++) {
        const state = { ...level.initial, resistance: r }
        if (isActionGoalComplete(level, state)) reachable.push(r)
      }
      expect(reachable.length).toBeGreaterThan(0)
      const r = reachable[0]
      const current = actionCurrent(level, { ...level.initial, resistance: r })
      expect(actionHint(level, current)).toContain('就是现在')
    }
  })

  it('舞台读数公式与教学结论一致：断路为 0、串联相等、并联电流相加', () => {
    expect(calculateStageCurrents('broken', 12, 12, true).main).toBe(0)
    expect(calculateStageCurrents('lamp', 12, 12, false).main).toBe(0)
    expect(calculateStageCurrents('series', 12, 12, true)).toEqual({ main: 0.5, branch: 0.5 })
    expect(calculateStageCurrents('parallel', 12, 12, true)).toEqual({ main: 2, branch: 1 })
  })

  it('操作关通关给 3 星，问答关按失误给星且记录最佳成绩', () => {
    expect(calculateCircuitStars('switch', 5)).toBe(3)
    expect(calculateCircuitStars('choice', 0)).toBe(3)
    expect(calculateCircuitStars('choice', 1)).toBe(2)
    expect(calculateCircuitStars('choice', 3)).toBe(1)
    const progress = recordCircuitLevelResult(recordCircuitLevelResult({}, 2, 3), 2, 2)
    expect(progress[2]).toEqual({ stars: 3, bestScore: 300, plays: 2 })
  })
})
