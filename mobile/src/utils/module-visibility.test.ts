import { beforeEach, describe, expect, it, vi } from 'vitest'
import {
  MODULES,
  MODULE_LABELS,
  MODULE_VISIBILITY_KEY,
  loadModuleVisibility,
  isModuleEnabled,
  setModuleEnabled,
  countDisabledModules,
  resetModuleVisibilityCache,
} from './module-visibility'

describe('module-visibility', () => {
  let storage: Record<string, unknown>

  beforeEach(() => {
    storage = {}
    resetModuleVisibilityCache()
    vi.stubGlobal('uni', {
      getStorageSync: vi.fn((key: string) => (key in storage ? storage[key] : '')),
      setStorageSync: vi.fn((key: string, value: unknown) => { storage[key] = value }),
    })
  })

  it('缓存命中时重复读取返回不同副本，修改副本不影响后续读取', () => {
    storage[MODULE_VISIBILITY_KEY] = { number: false }
    const first = loadModuleVisibility()
    expect(first.number).toBe(false)
    // 缓存命中路径：返回新对象副本
    const second = loadModuleVisibility()
    expect(second).not.toBe(first)
    expect(second).toEqual(first)
    // 修改副本不污染缓存
    second.words = false
    second.number = true
    expect(loadModuleVisibility().number).toBe(false)
    expect(loadModuleVisibility().words).toBe(true)
    expect(storage[MODULE_VISIBILITY_KEY]).toEqual({ number: false })
  })

  it('setModuleEnabled 写入后立即读取拿到新值', () => {
    expect(isModuleEnabled('quiz')).toBe(true)
    setModuleEnabled('quiz', false)
    expect(isModuleEnabled('quiz')).toBe(false)
    expect(loadModuleVisibility().quiz).toBe(false)
    expect(countDisabledModules()).toBe(1)
  })

  it('模块清单顺序与标签映射正确，默认全开', () => {
    expect(MODULES.map((m) => m.id)).toEqual([
      'words', 'add-content',
      'wordbook', 'letter', 'text', 'number', 'palace', 'sentences',
      'phonetic', 'phonics', 'knowledge', 'quiz', 'physics-lab',
      'memorytest', 'grapher', 'translate', 'speak', 'assistant',
    ])
    expect(MODULE_LABELS.number).toBe('数字记忆')
    expect(MODULES.filter((m) => m.core).map((m) => m.id)).toEqual(['words', 'add-content'])
    const all = loadModuleVisibility()
    expect(Object.values(all).every(Boolean)).toBe(true)
    expect(countDisabledModules()).toBe(0)
  })

  it('开关持久化后 isModuleEnabled 反映新值', () => {
    setModuleEnabled('number', false)
    expect(isModuleEnabled('number')).toBe(false)
    expect(loadModuleVisibility().number).toBe(false)
    expect(storage[MODULE_VISIBILITY_KEY]).toMatchObject({ number: false })

    setModuleEnabled('number', true)
    expect(isModuleEnabled('number')).toBe(true)
    expect(countDisabledModules()).toBe(0)
  })

  it('core 模块设 false 仍为 true', () => {
    setModuleEnabled('words', false)
    setModuleEnabled('add-content', false)
    expect(isModuleEnabled('words')).toBe(true)
    expect(isModuleEnabled('add-content')).toBe(true)
    expect(loadModuleVisibility().words).toBe(true)
  })

  it('坏 storage 数据回退全开且全部 true', () => {
    for (const bad of ['not-json', [1, 2], 123, null, true]) {
      storage[MODULE_VISIBILITY_KEY] = bad
      expect(loadModuleVisibility().number).toBe(true)
      expect(Object.values(loadModuleVisibility()).every(Boolean)).toBe(true)
      expect(isModuleEnabled('number')).toBe(true)
    }
    storage[MODULE_VISIBILITY_KEY] = { words: false, number: false }
    const partial = loadModuleVisibility()
    expect(partial.words).toBe(true)
    expect(partial.number).toBe(false)
  })

  it('countDisabledModules 统计关闭的非核心模块数', () => {
    setModuleEnabled('text', false)
    setModuleEnabled('quiz', false)
    setModuleEnabled('words', false)
    expect(countDisabledModules()).toBe(2)
  })

  it('未知或空 id 的 isModuleEnabled 返回 true', () => {
    expect(isModuleEnabled('unknown-module')).toBe(true)
    expect(isModuleEnabled('')).toBe(true)
    expect(isModuleEnabled(null)).toBe(true)
    expect(isModuleEnabled(undefined)).toBe(true)
  })
})
