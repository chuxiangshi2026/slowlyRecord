import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  calculateAdventureStars,
  isAdventureLevelUnlocked,
  mergeAdventureProgress,
  parseAdventureProgress,
  recordAdventureResult,
  recommendedAdventureLevel,
  totalAdventureStars,
} from './adventure-progress'
import { loadAdventureProgress, saveAdventureProgress } from './adventure-storage'

describe('学科无关的冒险成长引擎', () => {
  const levels = [1, 2, 3].map(level => ({ level }))

  it('星级按错题数递减，错题不超过一次仍有 2 星', () => {
    expect(calculateAdventureStars(0)).toBe(3)
    expect(calculateAdventureStars(1)).toBe(2)
    expect(calculateAdventureStars(2)).toBe(1)
    expect(calculateAdventureStars(9)).toBe(1)
  })

  it('通关前一关才解锁下一关，推荐关卡跳过已完成关卡并保留历史最佳', () => {
    let progress = recordAdventureResult({}, 1, 2)
    expect(isAdventureLevelUnlocked(progress, 1)).toBe(true)
    expect(isAdventureLevelUnlocked(progress, 2)).toBe(true)
    expect(isAdventureLevelUnlocked(progress, 3)).toBe(false)
    expect(recommendedAdventureLevel(progress, levels)).toBe(2)

    progress = recordAdventureResult(progress, 1, 3)
    expect(progress[1]).toEqual({ stars: 3, bestScore: 300, plays: 2 })
    progress = recordAdventureResult(progress, 2, 1)
    expect(totalAdventureStars(progress, levels)).toBe(4)
    expect(recommendedAdventureLevel(progress, levels)).toBe(3)
  })

  it('存储读写隔离且能容忍损坏内容', () => {
    const map = new Map<string, unknown>()
    vi.stubGlobal('uni', {
      getStorageSync: (key: string) => map.get(key) ?? '',
      setStorageSync: (key: string, value: unknown) => { map.set(key, value) },
    })
    try {
      saveAdventureProgress('chemistry', recordAdventureResult({}, 1, 3))
      expect(loadAdventureProgress('chemistry')).toEqual({ 1: { stars: 3, bestScore: 300, plays: 1 } })
      expect(loadAdventureProgress('physics')).toEqual({})
      map.set('chemistry', '{bad')
      expect(loadAdventureProgress('chemistry')).toEqual({})
      map.set('chemistry', JSON.stringify({
        1: { stars: 2, bestScore: 200, plays: 4 },
        2: { stars: 9, bestScore: 100, plays: 2 },
        bad: { stars: 3, bestScore: 300, plays: 1 },
        3: { stars: 1, bestScore: -5, plays: 1 },
      }))
      expect(loadAdventureProgress('chemistry')).toEqual({
        1: { stars: 2, bestScore: 200, plays: 4 },
        2: { stars: 3, bestScore: 100, plays: 2 },
      })
      expect(mergeAdventureProgress(
        { 1: { stars: 3, bestScore: 300, plays: 2 }, 2: { stars: 2, bestScore: 200, plays: 1 } },
        { 2: { stars: 3, bestScore: 300, plays: 3 } },
      )).toEqual({
        1: { stars: 3, bestScore: 300, plays: 2 },
        2: { stars: 3, bestScore: 300, plays: 3 },
      })
      vi.stubGlobal('uni', { getStorageSync: () => '', setStorageSync: () => { throw new Error('quota') } })
      expect(saveAdventureProgress('quota', { 1: { stars: 3, bestScore: 300, plays: 1 } })).toBe(false)
      expect(parseAdventureProgress('{bad')).toEqual({})
      expect(parseAdventureProgress([])).toEqual({})
    } finally {
      vi.unstubAllGlobals()
    }
  })
})
