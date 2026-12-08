import { beforeEach, describe, expect, it, vi } from 'vitest'

import {
  applyMemoryFirmness,
  firmnessIncrement,
  getMemoryFirmness,
  setMemoryFirmness,
} from './memory-firmness'

describe('memory-firmness', () => {
  let storage: Record<string, string>

  beforeEach(() => {
    storage = {}
    vi.stubGlobal('uni', {
      getStorageSync: vi.fn((key: string) => storage[key] ?? ''),
      setStorageSync: vi.fn((key: string, value: string) => { storage[key] = value }),
    })
    // 模块级缓存需先复位到默认，再逐项验证
    setMemoryFirmness('正常')
  })

  it('默认正常，答对 +1', () => {
    expect(getMemoryFirmness()).toBe('正常')
    expect(firmnessIncrement()).toBe(1)
  })

  it('设置持久化并即时生效：较强 +2，极强 +3', () => {
    setMemoryFirmness('较强')
    expect(getMemoryFirmness()).toBe('较强')
    expect(firmnessIncrement()).toBe(2)
    expect(storage['slowlyrecord_memory_firmness']).toBe('较强')

    setMemoryFirmness('极强')
    expect(firmnessIncrement()).toBe(3)
  })

  it('firmnessIncrement 支持显式传档，不读全局', () => {
    setMemoryFirmness('极强')
    expect(firmnessIncrement('正常')).toBe(1)
    expect(firmnessIncrement('较强')).toBe(2)
  })

  it('同步应用：合法值写入，非法/缺失值保持本地', () => {
    applyMemoryFirmness('较强')
    expect(getMemoryFirmness()).toBe('较强')

    applyMemoryFirmness('超强')
    expect(getMemoryFirmness()).toBe('较强')

    applyMemoryFirmness(undefined)
    applyMemoryFirmness(null)
    applyMemoryFirmness(3)
    expect(getMemoryFirmness()).toBe('较强')
  })

  it('存储读取出错时回退默认正常', async () => {
    vi.resetModules()
    vi.stubGlobal('uni', {
      getStorageSync: vi.fn(() => { throw new Error('storage broken') }),
      setStorageSync: vi.fn(),
    })
    const mod = await import('./memory-firmness')
    expect(mod.getMemoryFirmness()).toBe('正常')
  })
})
