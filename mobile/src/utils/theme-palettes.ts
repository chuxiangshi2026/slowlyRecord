import rawPalettes from '../data/theme-palettes.json'

export type ThemePaletteId = 'jade' | 'ocean' | 'terracotta' | 'iris'

export interface PaletteScheme {
  bg: string; card: string; cardRaised: string; card2: string; border: string
  primary: string; primaryDeep: string; primaryBg: string; onPrimary: string
  text: string; text2: string; text3: string; accent: string; accentBg: string
  focusBg: string; focusCard: string; focusPanel: string; focusText: string; focusMuted: string
  focusAccent: string; focusOnAccent: string; focusBorder: string; focusSoft: string
  focusOverlay: string; focusDanger: string
  navBg: string; navFront: string; tabBg: string; tabColor: string; tabSelected: string
}

export interface PaletteDefinition {
  id: ThemePaletteId
  name: string
  desc: string
  light: PaletteScheme
  dark: PaletteScheme
}

export const THEME_PALETTES = (rawPalettes as { THEME_PALETTES: PaletteDefinition[] }).THEME_PALETTES

export function isThemePaletteId(value: unknown): value is ThemePaletteId {
  return typeof value === 'string' && THEME_PALETTES.some((item) => item.id === value)
}

export function normalizePaletteId(value: unknown): ThemePaletteId {
  return isThemePaletteId(value) ? value : 'jade'
}

export function getPaletteDefinition(value: unknown): PaletteDefinition {
  const id = normalizePaletteId(value)
  return THEME_PALETTES.find((item) => item.id === id) || THEME_PALETTES[0]
}

function luminance(hex: string): number {
  const clean = hex.replace('#', '')
  const channels = [0, 2, 4].map((index) => {
    const value = parseInt(clean.slice(index, index + 2), 16) / 255
    return value <= 0.04045 ? value / 12.92 : Math.pow((value + 0.055) / 1.055, 2.4)
  })
  return 0.2126 * channels[0] + 0.7152 * channels[1] + 0.0722 * channels[2]
}

export function contrastRatio(foreground: string, background: string): number {
  const a = luminance(foreground)
  const b = luminance(background)
  return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05)
}

export function getSelectedTabIcon(palette: ThemePaletteId, baseName: 'home' | 'grid' | 'profile', isDark = false): string {
  const dir = isDark ? `${palette}-dark` : palette
  return `/static/tabbar/themes/${dir}/${baseName}-active.png`
}

export function getNormalTabIcon(palette: ThemePaletteId, baseName: 'home' | 'grid' | 'profile', isDark = false): string {
  return isDark ? `/static/tabbar/themes/${palette}-dark/${baseName}.png` : `/static/tabbar/${baseName}.png`
}

export function getFocusCoverPath(palette: unknown): string {
  return `/static/focus-covers/${normalizePaletteId(palette)}.png`
}
