// @vitest-environment jsdom
import {afterEach, describe, expect, it, vi} from 'vitest'
import {
  DEFAULT_SHORTCUT_BINDINGS,
  SHORTCUT_ACTIONS,
  SHORTCUTS_STORAGE_KEY,
  buildShortcutPayload,
  findShortcutConflict,
  formatBinding,
  getShortcutActionName,
  hasVisibleBlockingOverlay,
  matchAction,
  mergeShortcutBindings,
  normalizeBinding,
  normalizeBindingString,
  parseStoredShortcutPayload,
  sanitizeShortcutOverrides,
  validateShortcutBinding,
  writeEffectiveShortcutBindings,
} from './shortcuts'

const keyEvent = (key: string, mods: Partial<{ctrlKey: boolean; altKey: boolean; shiftKey: boolean; metaKey: boolean}> = {}) => ({
  key,
  ...mods,
})

describe('shortcuts 默认表与契约', () => {
  it('默认键位与现状完全一致', () => {
    expect(DEFAULT_SHORTCUT_BINDINGS).toEqual({
      'list.remember': 'shift+r',
      'list.forget': 'shift+f',
      'list.play': 'shift+p',
      'list.translation': 'shift+t',
      'dictation.hint': 'shift+h',
      'dictation.prev': 'shift+arrowleft',
      'dictation.next': 'shift+arrowright',
      'dictation.play': 'space',
      'dictation.skip': 'enter',
      'dictation.forget': 'shift+f',
      'focus.remember': 'shift+r',
      'focus.forget': 'shift+f',
      'focus.play': 'shift+p',
      'focus.translation': 'shift+t',
      'focus.lock': 'ctrl+l',
      'focus.prev': 'arrowleft',
      'focus.next': 'arrowright',
      'focus.remembered': 'arrowdown',
      'focus.pause': 'space',
      'focus.close': 'escape',
    })
    expect(SHORTCUT_ACTIONS).toHaveLength(20)
  })

  it('合并表在默认与覆盖之间取值，空字符串表示禁用，重复合并幂等', () => {
    const merged = mergeShortcutBindings({'list.remember': 'r', 'list.play': ''})
    expect(merged['list.remember']).toBe('r')
    expect(merged['list.play']).toBe('')
    expect(merged['list.forget']).toBe('shift+f')
    expect(mergeShortcutBindings(merged)).toEqual(merged)
  })

  it('清洗覆盖时丢弃未知动作、默认值与非法值，保留禁用与自定义键位', () => {
    expect(sanitizeShortcutOverrides({
      'list.remember': 'R',
      'list.forget': 'shift+f',
      'list.play': '',
      'list.translation': 'Shift',
      'unknown.action': 'x',
    })).toEqual({'list.remember': 'r', 'list.play': ''})
    expect(sanitizeShortcutOverrides(null)).toEqual({})
    expect(sanitizeShortcutOverrides([])).toEqual({})
  })
})

describe('normalizeBinding / normalizeBindingString', () => {
  it('修饰键按 ctrl+alt+shift+meta 固定顺序拼接，全小写', () => {
    expect(normalizeBinding(keyEvent('R', {shiftKey: true}))).toBe('shift+r')
    expect(normalizeBinding(keyEvent('F', {ctrlKey: true, altKey: true, shiftKey: true, metaKey: true})))
      .toBe('ctrl+alt+shift+meta+f')
  })

  it('支持无修饰键单字母与特殊键规范化', () => {
    expect(normalizeBinding(keyEvent('r'))).toBe('r')
    expect(normalizeBinding(keyEvent(' '))).toBe('space')
    expect(normalizeBinding(keyEvent('Spacebar'))).toBe('space')
    expect(normalizeBinding(keyEvent('ArrowLeft', {shiftKey: true}))).toBe('shift+arrowleft')
    expect(normalizeBinding(keyEvent('ArrowRight'))).toBe('arrowright')
    expect(normalizeBinding(keyEvent('ArrowUp'))).toBe('arrowup')
    expect(normalizeBinding(keyEvent('ArrowDown'))).toBe('arrowdown')
    expect(normalizeBinding(keyEvent('Escape'))).toBe('escape')
    expect(normalizeBinding(keyEvent('Esc'))).toBe('escape')
    expect(normalizeBinding(keyEvent('Enter'))).toBe('enter')
  })

  it('单独按修饰键/锁键/IME 过程键不生成绑定', () => {
    expect(normalizeBinding(keyEvent('Shift', {shiftKey: true}))).toBe('')
    expect(normalizeBinding(keyEvent('Control', {ctrlKey: true}))).toBe('')
    expect(normalizeBinding(keyEvent('Alt', {altKey: true}))).toBe('')
    expect(normalizeBinding(keyEvent('Meta', {metaKey: true}))).toBe('')
    expect(normalizeBinding(keyEvent('CapsLock'))).toBe('')
    expect(normalizeBinding(keyEvent('Dead'))).toBe('')
    expect(normalizeBinding(keyEvent('Process'))).toBe('')
  })

  it('normalizeBindingString 兼容展示格式并拒绝多主键', () => {
    expect(normalizeBindingString('Ctrl + Shift + R')).toBe('ctrl+shift+r')
    expect(normalizeBindingString('Shift + ←')).toBe('shift+arrowleft')
    expect(normalizeBindingString('Cmd+R')).toBe('meta+r')
    expect(normalizeBindingString('Esc')).toBe('escape')
    expect(normalizeBindingString(' ')).toBe('space')
    expect(normalizeBindingString('a+b')).toBe('')
    expect(normalizeBindingString('')).toBe('')
  })
})

describe('matchAction', () => {
  it('默认配置命中各作用域动作，作用域之间互串', () => {
    expect(matchAction(null, 'list', keyEvent('R', {shiftKey: true}))).toBe('list.remember')
    expect(matchAction(null, 'list', keyEvent('F', {shiftKey: true}))).toBe('list.forget')
    expect(matchAction(null, 'list', keyEvent('P', {shiftKey: true}))).toBe('list.play')
    expect(matchAction(null, 'list', keyEvent('T', {shiftKey: true}))).toBe('list.translation')
    expect(matchAction(null, 'dictation', keyEvent(' '))).toBe('dictation.play')
    expect(matchAction(null, 'dictation', keyEvent('Enter'))).toBe('dictation.skip')
    expect(matchAction(null, 'focus', keyEvent('l', {ctrlKey: true}))).toBe('focus.lock')
    expect(matchAction(null, 'focus', keyEvent('ArrowDown'))).toBe('focus.remembered')
    expect(matchAction(null, 'focus', keyEvent('Escape'))).toBe('focus.close')
    // 列表默认要求 Shift，无修饰键不命中
    expect(matchAction(null, 'list', keyEvent('r'))).toBeNull()
    // 专注作用域不受 list 自定义影响
    expect(matchAction({'list.remember': 'r'}, 'focus', keyEvent('r'))).toBeNull()
  })

  it('支持单键（无修饰键）自定义与精确修饰键匹配', () => {
    const bindings = mergeShortcutBindings({'list.remember': 'r', 'dictation.hint': 'h'})
    expect(matchAction(bindings, 'list', keyEvent('r'))).toBe('list.remember')
    expect(matchAction(bindings, 'list', keyEvent('R', {shiftKey: true}))).toBeNull()
    expect(matchAction(bindings, 'list', keyEvent('r', {ctrlKey: true}))).toBeNull()
    expect(matchAction(bindings, 'dictation', keyEvent('h'))).toBe('dictation.hint')
  })

  it('禁用（空字符串）后不命中，也不回退默认键位', () => {
    const bindings = mergeShortcutBindings({'list.remember': '', 'dictation.play': ''})
    expect(matchAction(bindings, 'list', keyEvent('R', {shiftKey: true}))).toBeNull()
    expect(matchAction(bindings, 'dictation', keyEvent(' '))).toBeNull()
  })

  it('动作名提取', () => {
    expect(getShortcutActionName('list.remember')).toBe('remember')
    expect(getShortcutActionName('dictation.prev')).toBe('prev')
  })
})

describe('撞键与危险键校验', () => {
  it('同作用域撞键返回占用者，排除自身，不同作用域不算撞键', () => {
    const defaults = mergeShortcutBindings()
    expect(findShortcutConflict(defaults, 'list', 'shift+f', 'list.remember')?.id).toBe('list.forget')
    expect(findShortcutConflict(defaults, 'list', 'shift+r', 'list.remember')).toBeNull()
    expect(findShortcutConflict(defaults, 'list', 'shift+f', 'list.forget')).toBeNull()
    // list.remember 与 focus.remember 同为 shift+r，但跨作用域不冲突
    expect(findShortcutConflict(defaults, 'focus', 'shift+r', 'focus.play')?.id).toBe('focus.remember')
    expect(findShortcutConflict(defaults, 'dictation', 'shift+f', 'dictation.hint')?.id).toBe('dictation.forget')
  })

  it('拦截关闭/刷新/退出类危险组合键', () => {
    for (const bad of ['ctrl+w', 'ctrl+t', 'f5', 'ctrl+r', 'ctrl+shift+r', 'alt+f4', 'ctrl+q', 'meta+w']) {
      const res = validateShortcutBinding(bad)
      expect(res.valid).toBe(false)
    }
    expect(validateShortcutBinding('Shift').valid).toBe(false)
    expect(validateShortcutBinding('').valid).toBe(false)
  })

  it('放行默认键位、单字母与安全组合键', () => {
    for (const def of SHORTCUT_ACTIONS) {
      expect(validateShortcutBinding(def.defaultBinding).valid).toBe(true)
    }
    expect(validateShortcutBinding('r')).toEqual({valid: true, binding: 'r'})
    expect(validateShortcutBinding('Alt+P')).toEqual({valid: true, binding: 'alt+p'})
  })
})

describe('格式化与 sr-shortcuts 存储', () => {
  it('formatBinding 按平台与按键格式化', () => {
    expect(formatBinding('shift+r', false)).toBe('Shift + R')
    expect(formatBinding('ctrl+alt+shift+meta+f', false)).toBe('Ctrl + Alt + Shift + Meta + F')
    expect(formatBinding('ctrl+l', true)).toBe('Cmd + L')
    expect(formatBinding('meta+p', true)).toBe('Cmd + P')
    expect(formatBinding('space', false)).toBe('Space')
    expect(formatBinding('shift+arrowleft', false)).toBe('Shift + ←')
    expect(formatBinding('escape', false)).toBe('Esc')
    expect(formatBinding('', false)).toBe('未设置')
  })

  it('写入 { version: 1, bindings } 整体生效表并可解析', () => {
    const storage = {setItem: vi.fn()}
    writeEffectiveShortcutBindings({'list.remember': 'r', 'list.play': ''}, storage)
    expect(storage.setItem).toHaveBeenCalledTimes(1)
    const [key, raw] = storage.setItem.mock.calls[0]
    expect(key).toBe(SHORTCUTS_STORAGE_KEY)
    const parsed = JSON.parse(raw)
    expect(parsed.version).toBe(1)
    expect(parsed.bindings).toEqual(mergeShortcutBindings({'list.remember': 'r', 'list.play': ''}))
    expect(parseStoredShortcutPayload(raw)).toEqual(parsed.bindings)
    expect(parseStoredShortcutPayload('bad json')).toBeNull()
    expect(parseStoredShortcutPayload('{}')).toBeNull()
    expect(buildShortcutPayload().bindings).toEqual(DEFAULT_SHORTCUT_BINDINGS)
  })

  it('localStorage 写入异常时静默降级', () => {
    const storage = {setItem: vi.fn(() => { throw new Error('quota') })}
    expect(() => writeEffectiveShortcutBindings({}, storage)).not.toThrow()
  })
})

describe('hasVisibleBlockingOverlay', () => {
  afterEach(() => {
    document.body.innerHTML = ''
  })

  it('忽略 display:none 的隐藏遮罩，可见遮罩才判定为阻塞', () => {
    expect(hasVisibleBlockingOverlay()).toBe(false)
    document.body.innerHTML = '<div class="el-overlay" style="display: none;"></div>'
    expect(hasVisibleBlockingOverlay()).toBe(false)
    document.body.innerHTML = '<div class="el-overlay" style="display: none;"></div><div class="el-overlay"></div>'
    expect(hasVisibleBlockingOverlay()).toBe(true)
  })
})
