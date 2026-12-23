import { describe, expect, it } from 'vitest'
import fs from 'node:fs'
import path from 'node:path'
import { contrastRatio, getFocusCoverPath, getNormalTabIcon, getPaletteDefinition, getSelectedTabIcon, THEME_PALETTES } from './theme-palettes'

describe('主题配色包', () => {
  it('包含四套独立配色且明暗变体齐全', () => {
    expect(THEME_PALETTES.map((item) => item.id)).toEqual(['jade', 'ocean', 'terracotta', 'iris'])
    for (const item of THEME_PALETTES) {
      expect(item.light.primary).not.toBe(item.dark.primary)
      expect(getPaletteDefinition('unknown').id).toBe('jade')
    }
  })

  it('四套配色明暗两种模式的核心文本、按钮和专注 Token 均满足 WCAG 对比度', () => {
    for (const item of THEME_PALETTES) {
      for (const scheme of [item.light, item.dark]) {
        const pairs: Array<[string, string, number]> = [
          [scheme.text, scheme.card, 4.5],
          [scheme.text2, scheme.card, 4.5],
          [scheme.onPrimary, scheme.primary, 4.5],
          [scheme.primary, scheme.primaryBg, 4.5],
          [scheme.focusText, scheme.focusCard, 4.5],
          [scheme.focusText, scheme.focusBg, 4.5],
          [scheme.focusMuted, scheme.focusCard, 4.5],
          [scheme.focusAccent, scheme.focusCard, 4.5],
          [scheme.focusOnAccent, scheme.focusAccent, 4.5],
          [scheme.focusDanger, scheme.focusCard, 4.5],
          [scheme.tabSelected, scheme.tabBg, 4.5],
        ]
        for (const [fg, bg, min] of pairs) {
          expect(contrastRatio(fg, bg)).toBeGreaterThanOrEqual(min)
        }
      }
    }
  })

  it('生成的 CSS 与 tab 选中图标覆盖每个配色与深浅模式', () => {
    const css = fs.readFileSync(path.resolve(process.cwd(), 'mobile/src/assets/theme-palettes.css'), 'utf8')
    for (const item of THEME_PALETTES) {
      expect(css).toContain(`.sr-palette-${item.id} {`)
      expect(css).toContain(`.sr-palette-${item.id}.theme-dark {`)
      expect(fs.existsSync(path.resolve(process.cwd(), getFocusCoverPath(item.id).replace(/^\//, 'mobile/src/')))).toBe(true)
      for (const mode of [false, true]) {
        const icon = getSelectedTabIcon(item.id, 'home', mode).replace(/^\//, 'mobile/src/')
        const normalIcon = getNormalTabIcon(item.id, 'home', mode).replace(/^\//, 'mobile/src/')
        expect(fs.existsSync(path.resolve(process.cwd(), icon)), icon).toBe(true)
        expect(fs.existsSync(path.resolve(process.cwd(), normalIcon)), normalIcon).toBe(true)
      }
    }
  })
})
