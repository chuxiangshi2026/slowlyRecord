/**
 * 主题管理：明亮度模式（跟随系统/浅色/深色）与配色包（四套）独立组合并持久化。
 */
import { computed, ref } from 'vue'
import { defineStore } from 'pinia'
import {
  getNormalTabIcon,
  getPaletteDefinition,
  getSelectedTabIcon,
  normalizePaletteId,
  THEME_PALETTES,
  type ThemePaletteId,
} from '../utils/theme-palettes'

export type ThemeMode = 'system' | 'light' | 'dark'

const THEME_STORAGE_KEY = 'slowlyrecord-theme-mode'

const uniStorage = {
  getItem: (key: string): string | null => {
    try {
      const value = uni.getStorageSync(key)
      return typeof value === 'string' && value ? value : null
    } catch {
      return null
    }
  },
  setItem: (key: string, value: string) => {
    try { uni.setStorageSync(key, value) } catch { /* 存储失败不影响切换 */ }
  },
  removeItem: (key: string) => {
    try { uni.removeStorageSync(key) } catch { /* ignore */ }
  },
}

function getSystemDark(): boolean {
  try {
    // #ifdef MP-WEIXIN || MP-TOUTIAO
    return (uni.getSystemInfoSync() as any).theme === 'dark'
    // #endif
    // #ifdef H5 || APP-PLUS
    return typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-color-scheme: dark)').matches
    // #endif
  } catch {
    return false
  }
  // eslint-disable-next-line no-unreachable
  return false
}

function syncH5ColorSchemeMeta(mode: ThemeMode) {
  if (typeof document === 'undefined') return
  try {
    let meta = document.querySelector('meta[name="color-scheme"]') as HTMLMetaElement | null
    if (!meta) {
      meta = document.createElement('meta')
      meta.setAttribute('name', 'color-scheme')
      document.head?.appendChild(meta)
    }
    meta.setAttribute('content', mode === 'system' ? 'light dark' : mode)
  } catch { /* 小程序无 DOM */ }
}

export const useTheme = defineStore('theme', () => {
  const mode = ref<ThemeMode>('system')
  const palette = ref<ThemePaletteId>('jade')
  const systemDark = ref(false)

  const paletteId = computed(() => normalizePaletteId(palette.value))
  const isDark = computed(() => mode.value === 'dark' || (mode.value === 'system' && systemDark.value))
  const themeClass = computed(() => `${isDark.value ? 'theme-dark' : 'theme-light'} sr-palette-${paletteId.value}`)
  const modeText = computed(() => ({ system: '跟随系统', light: '浅色', dark: '深色' } as Record<ThemeMode, string>)[mode.value])
  const paletteName = computed(() => getPaletteDefinition(paletteId.value).name)
  const primaryColor = computed(() => getPaletteDefinition(paletteId.value)[isDark.value ? 'dark' : 'light'].primary)

  function setMode(m: ThemeMode) {
    mode.value = m
    apply()
  }

  function setPalette(next: ThemePaletteId) {
    palette.value = normalizePaletteId(next)
    apply()
  }

  function syncSystemTheme(): boolean {
    const dark = getSystemDark()
    const changed = dark !== systemDark.value
    systemDark.value = dark
    if (changed) apply()
    return changed
  }

  function apply() {
    const dark = isDark.value
    const colors = getPaletteDefinition(paletteId.value)[dark ? 'dark' : 'light']
    const pages = typeof getCurrentPages === 'function' ? getCurrentPages() : []
    const route = pages[pages.length - 1]?.route || ''
    const inFocus = route === 'subPackages/pages-tools/focus/focus'
    syncH5ColorSchemeMeta(mode.value)
    try {
      Promise.resolve(uni.setNavigationBarColor({
        frontColor: (inFocus ? (dark ? '#ffffff' : '#000000') : colors.navFront) as '#ffffff' | '#000000',
        backgroundColor: inFocus ? colors.focusBg : colors.navBg,
      })).catch(() => { /* 平台不支持时忽略 */ })
    } catch { /* ignore */ }
    try {
      Promise.resolve(uni.setTabBarStyle({
        color: colors.tabColor,
        selectedColor: colors.tabSelected,
        backgroundColor: colors.tabBg,
        borderStyle: dark ? 'white' : 'black',
      })).catch(() => { /* 非 tabBar 环境忽略 */ })
    } catch { /* ignore */ }
    try {
      if (typeof uni.setTabBarItem === 'function') {
        const items: Array<{ index: number; name: 'home' | 'grid' | 'profile' }> = [
          { index: 0, name: 'home' },
          { index: 1, name: 'grid' },
          { index: 2, name: 'profile' },
        ]
        for (const item of items) {
          Promise.resolve(uni.setTabBarItem({
            index: item.index,
            iconPath: getNormalTabIcon(paletteId.value, item.name, dark),
            selectedIconPath: getSelectedTabIcon(paletteId.value, item.name, dark),
          })).catch(() => { /* 非 tab 页面忽略 */ })
        }
      }
    } catch { /* ignore */ }
    try {
      const backgroundColor = inFocus ? colors.focusBg : colors.bg
      Promise.resolve(uni.setBackgroundColor({ backgroundColor, backgroundColorTop: backgroundColor, backgroundColorBottom: backgroundColor })).catch(() => { /* ignore */ })
    } catch { /* ignore */ }
  }

  return {
    mode, palette, paletteId, paletteName, primaryColor, paletteOptions: THEME_PALETTES,
    systemDark, isDark, themeClass, modeText,
    setMode, setPalette, syncSystemTheme, apply,
  }
}, {
  persist: {
    key: THEME_STORAGE_KEY,
    storage: uniStorage,
  },
})
