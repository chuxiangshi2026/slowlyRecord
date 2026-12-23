import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { useTheme } from './useTheme'

let storage: Record<string, unknown> = {}

beforeEach(() => {
  storage = {}
  setActivePinia(createPinia())
  ;(globalThis as any).uni = {
    getStorageSync: vi.fn((key: string) => storage[key] ?? ''),
    setStorageSync: vi.fn((key: string, value: unknown) => { storage[key] = value }),
    removeStorageSync: vi.fn(),
    setNavigationBarColor: vi.fn(() => Promise.resolve()),
    setTabBarStyle: vi.fn(() => Promise.resolve()),
    setTabBarItem: vi.fn(() => Promise.resolve()),
    setBackgroundColor: vi.fn(() => Promise.resolve()),
  }
})

afterEach(() => {
  delete (globalThis as any).uni
})

describe('useTheme 多配色包', () => {
  it('配色与明亮度独立组合，原生导航、tabBar 与选中图标同步更新', () => {
    const theme = useTheme()
    expect(theme.palette).toBe('jade')
    theme.setPalette('ocean')
    expect(theme.themeClass).toContain('sr-palette-ocean')
    expect(theme.themeClass).toContain('theme-light')
    expect(uni.setNavigationBarColor).toHaveBeenCalledWith(expect.objectContaining({ backgroundColor: '#EDF4F2' }))
    expect(uni.setTabBarItem).toHaveBeenCalledWith(expect.objectContaining({ selectedIconPath: '/static/tabbar/themes/ocean/home-active.png' }))

    theme.setMode('dark')
    expect(theme.themeClass).toContain('theme-dark')
    expect(theme.themeClass).toContain('sr-palette-ocean')
    expect(uni.setTabBarItem).toHaveBeenLastCalledWith(expect.objectContaining({
      iconPath: '/static/tabbar/themes/ocean-dark/profile.png',
      selectedIconPath: expect.stringContaining('ocean-dark'),
    }))
    expect(uni.setNavigationBarColor).toHaveBeenLastCalledWith(expect.objectContaining({ backgroundColor: '#131C1E', frontColor: '#ffffff' }))
  })
})
