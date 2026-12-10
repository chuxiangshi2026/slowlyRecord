/**
 * 全局快捷键配置核心测试：默认键位、归一化、修饰键强制、危险键拦截、撞键、
 * 覆盖表清洗与 Electron accelerator 转换。
 */
import {describe, expect, it} from 'vitest'
import {
  DEFAULT_GLOBAL_SHORTCUT_BINDINGS,
  GLOBAL_SHORTCUT_ACTIONS,
  findGlobalShortcutConflict,
  formatGlobalShortcutFailureMessage,
  normalizeGlobalShortcutEvent,
  sanitizeGlobalShortcutOverrides,
  mergeGlobalShortcutBindings,
  toElectronAccelerator,
  validateGlobalShortcutBinding,
} from './global-shortcuts'

describe('global-shortcuts 全局快捷键配置', () => {
  it('默认键位与 Electron 主进程现状完全一致', () => {
    expect(DEFAULT_GLOBAL_SHORTCUT_BINDINGS).toEqual({
      'toggle-window': 'ctrl+shift+w',
      'screen-capture': 'ctrl+shift+s',
      'quick-translate': 'ctrl+shift+t',
      'word-select': 'ctrl+shift+a',
    })
    expect(GLOBAL_SHORTCUT_ACTIONS.map(item => item.id)).toEqual([
      'toggle-window', 'screen-capture', 'quick-translate', 'word-select',
    ])
  })

  it('把键盘事件归一化为固定顺序的键位字符串', () => {
    expect(normalizeGlobalShortcutEvent({key: 'W', shiftKey: true, ctrlKey: true})).toBe('ctrl+shift+w')
    expect(normalizeGlobalShortcutEvent({key: 'ArrowLeft', altKey: true})).toBe('alt+arrowleft')
    expect(normalizeGlobalShortcutEvent({key: 'Control', ctrlKey: true})).toBe('')
  })

  it('接受默认组合与含 Ctrl/Alt/Cmd 的合法组合', () => {
    for (const binding of Object.values(DEFAULT_GLOBAL_SHORTCUT_BINDINGS)) {
      expect(validateGlobalShortcutBinding(binding)).toEqual({valid: true, binding})
    }
    expect(validateGlobalShortcutBinding('Ctrl + Shift + K')).toEqual({valid: true, binding: 'ctrl+shift+k'})
    expect(validateGlobalShortcutBinding('alt+f8')).toEqual({valid: true, binding: 'alt+f8'})
    expect(validateGlobalShortcutBinding('meta+arrowup')).toEqual({valid: true, binding: 'meta+arrowup'})
  })

  it('拒绝无修饰键、仅 Shift 与危险关窗/退出组合', () => {
    expect(validateGlobalShortcutBinding('w').valid).toBe(false)
    expect(validateGlobalShortcutBinding('f5').valid).toBe(false)
    expect(validateGlobalShortcutBinding('shift+w').valid).toBe(false)
    expect(validateGlobalShortcutBinding('ctrl+w').valid).toBe(false)
    expect(validateGlobalShortcutBinding('alt+f4').valid).toBe(false)
    expect(validateGlobalShortcutBinding('ctrl+q').valid).toBe(false)
    expect(validateGlobalShortcutBinding('meta+r').valid).toBe(false)
    expect(validateGlobalShortcutBinding('ctrl+;').valid).toBe(false)
  })

  it('同时按修饰键等待，不返回半成品键位', () => {
    expect(normalizeGlobalShortcutEvent({key: 'Shift', shiftKey: true})).toBe('')
    expect(normalizeGlobalShortcutEvent({key: 'Meta', metaKey: true})).toBe('')
  })

  it('合并覆盖表：合法覆盖生效、空字符串停用、非法项回退默认', () => {
    const merged = mergeGlobalShortcutBindings({
      'toggle-window': 'ctrl+alt+space',
      'screen-capture': '',
      'quick-translate': 'ctrl+w',
      'word-select': 'ctrl+shift+a',
      'unknown': 'ctrl+u',
    })
    expect(merged).toEqual({
      'toggle-window': 'ctrl+alt+space',
      'screen-capture': '',
      'quick-translate': 'ctrl+shift+t',
      'word-select': 'ctrl+shift+a',
    })
    expect(mergeGlobalShortcutBindings(null)).toEqual(DEFAULT_GLOBAL_SHORTCUT_BINDINGS)
  })

  it('清洗持久化覆盖：丢弃未知动作、默认值、非法与危险键位，保留停用项', () => {
    expect(sanitizeGlobalShortcutOverrides({
      'toggle-window': 'ctrl+alt+space',
      'screen-capture': '',
      'quick-translate': 'ctrl+shift+t',
      'word-select': 'ctrl+w',
      'bad.action': 'ctrl+b',
    })).toEqual({
      'toggle-window': 'ctrl+alt+space',
      'screen-capture': '',
    })
    expect(sanitizeGlobalShortcutOverrides(null)).toEqual({})
  })

  it('全局动作之间撞键检测排除自身', () => {
    expect(findGlobalShortcutConflict(null, 'ctrl+shift+s', 'screen-capture')).toBeNull()
    expect(findGlobalShortcutConflict(null, 'ctrl+shift+s', 'toggle-window')?.id).toBe('screen-capture')
    expect(findGlobalShortcutConflict({'quick-translate': 'ctrl+alt+k'}, 'ctrl+alt+k', 'word-select')?.id).toBe('quick-translate')
    expect(findGlobalShortcutConflict(null, 'ctrl+alt+k')).toBeNull()
  })

  it('转换为 Electron accelerator：修饰键映射与特殊主键', () => {
    expect(toElectronAccelerator('ctrl+shift+w', 'win32')).toBe('CommandOrControl+Shift+W')
    expect(toElectronAccelerator('ctrl+shift+t', 'darwin')).toBe('CommandOrControl+Shift+T')
    expect(toElectronAccelerator('alt+arrowleft', 'linux')).toBe('Alt+Left')
    expect(toElectronAccelerator('meta+k', 'darwin')).toBe('Command+K')
    expect(toElectronAccelerator('meta+k', 'win32')).toBe('Super+K')
    expect(toElectronAccelerator('ctrl+alt+space', 'win32')).toBe('CommandOrControl+Alt+Space')
    expect(toElectronAccelerator('ctrl+alt+escape', 'win32')).toBe('CommandOrControl+Alt+Escape')
    expect(toElectronAccelerator('ctrl+;', 'win32')).toBeNull()
  })

  it('注册失败提示包含动作名与键位，并区分是否已回滚', () => {
    const message = formatGlobalShortcutFailureMessage(
      [{action: 'quick-translate', accelerator: 'ctrl+shift+t'}],
      true,
    )
    expect(message).toContain('划词翻译')
    expect(message).toContain('Ctrl + Shift + T')
    expect(message).toContain('已恢复原设置')
    expect(formatGlobalShortcutFailureMessage([])).toContain('请在设置中更换键位')
  })
})
