import { beforeEach, describe, expect, it, vi } from 'vitest'
import {
  CIRCUIT_ADVENTURE_PACK,
  SCIENCE_ADVENTURE_PACKS,
  getScienceAdventurePack,
  loadScienceAdventureProgress,
  maxScienceStars,
  recommendedScienceLevel,
  saveScienceAdventureProgress,
  totalScienceStars,
  buildScienceAdventureUrl,
  resolveScienceAdventureTarget,
} from './science-adventure'
import { recordAdventureResult } from './adventure-progress'

describe('科学大冒险主题包注册表', () => {
  const storage = new Map<string, string>()

  beforeEach(() => {
    storage.clear()
    vi.stubGlobal('uni', {
      getStorageSync: (key: string) => storage.get(key) ?? '',
      setStorageSync: (key: string, value: string) => { storage.set(key, value) },
    })
  })

  it('注册表 id 与存档 key 唯一，电路包保留旧存档 key 与关卡数据', () => {
    const ids = SCIENCE_ADVENTURE_PACKS.map(item => item.id)
    const keys = SCIENCE_ADVENTURE_PACKS.map(item => item.storageKey)
    expect(new Set(ids).size).toBe(ids.length)
    expect(new Set(keys).size).toBe(keys.length)
    expect(CIRCUIT_ADVENTURE_PACK.storageKey).toBe('slowlyrecord_circuit_adventure_progress_v1')
    expect(CIRCUIT_ADVENTURE_PACK.levels).toHaveLength(8)
    expect(maxScienceStars(CIRCUIT_ADVENTURE_PACK)).toBe(24)
  })

  it('按 pack 参数选择主题包，未知或缺省回退到默认包', () => {
    expect(getScienceAdventurePack('circuit').id).toBe('circuit')
    expect(getScienceAdventurePack('not-exists').id).toBe('circuit')
    expect(getScienceAdventurePack(undefined).id).toBe('circuit')
  })

  it('存档按主题包隔离读写，星级与推荐关卡按包内关卡计算', () => {
    const progress = recordAdventureResult({}, 1, 3)
    saveScienceAdventureProgress(CIRCUIT_ADVENTURE_PACK, progress)
    expect(loadScienceAdventureProgress(CIRCUIT_ADVENTURE_PACK)).toEqual(progress)
    expect(totalScienceStars(CIRCUIT_ADVENTURE_PACK, progress)).toBe(3)
    expect(recommendedScienceLevel(CIRCUIT_ADVENTURE_PACK, progress)).toBe(2)
  })

  it('知识包深链只做语义一致的电学映射，非电学不生成跳转', () => {
    expect(buildScienceAdventureUrl('circuit-switch')).toContain('level=1')
    expect(buildScienceAdventureUrl('circuit-ohm')).toContain('level=4')
    expect(buildScienceAdventureUrl('circuit-series')).toContain('level=7')
    expect(buildScienceAdventureUrl('circuit-parallel')).toContain('level=8')
    expect(resolveScienceAdventureTarget('circuit-short')).toEqual({ pack: CIRCUIT_ADVENTURE_PACK })
    expect(resolveScienceAdventureTarget('optics-refraction')).toBeNull()
    expect(resolveScienceAdventureTarget('invalid')).toBeNull()
    expect(buildScienceAdventureUrl('optics-refraction')).toBeNull()
  })
})
