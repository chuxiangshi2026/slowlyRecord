/**
 * Electron 应用级全局快捷键配置核心：动作清单、默认键位、规范化、校验、撞键检测与加速键转换。
 *
 * 与页内快捷键（utils/shortcuts.ts）相互独立：
 * - 全局热键由操作系统层拦截，按键不会进入页面，也不受输入态/弹窗影响；
 * - 为防止误拦系统正常按键，全局键强制要求含 Ctrl / Alt / Cmd 主修饰键（仅 Shift 不算）；
 * - ctrl+shift+w / ctrl+shift+t 是既有默认组合（浏览器会解释为关窗/恢复标签），
 *   但全局热键不会触发浏览器行为，因此这里放行；ctrl+w、alt+f4 等仍继续拦截。
 *
 * 配置以用户覆盖表存储（与页内快捷键一致）：key 为动作 id，'' 表示单项停用，未列出的动作用默认键位。
 */

import {formatBinding, normalizeBinding, normalizeBindingString} from './shortcuts'

export type GlobalShortcutActionId = 'toggle-window' | 'screen-capture' | 'quick-translate' | 'word-select'

export interface GlobalShortcutActionDefinition {
  id: GlobalShortcutActionId
  label: string
  defaultBinding: string
}

export interface GlobalShortcutFailure {
  action: string
  /** 规范化后的键位（如 ctrl+shift+w），仅用于提示 */
  accelerator?: string
}

export interface GlobalShortcutKeyEventLike {
  key: string
  ctrlKey?: boolean
  altKey?: boolean
  shiftKey?: boolean
  metaKey?: boolean
}

/** 与 electron/main.cjs 的 GLOBAL_SHORTCUT_ACTIONS 保持一致 */
export const GLOBAL_SHORTCUT_ACTIONS: readonly GlobalShortcutActionDefinition[] = [
  {id: 'toggle-window', label: '显示 / 隐藏主窗口', defaultBinding: 'ctrl+shift+w'},
  {id: 'screen-capture', label: '截图翻译', defaultBinding: 'ctrl+shift+s'},
  {id: 'quick-translate', label: '划词翻译', defaultBinding: 'ctrl+shift+t'},
  {id: 'word-select', label: '划词添加', defaultBinding: 'ctrl+shift+a'},
]

const ACTION_MAP = new Map(GLOBAL_SHORTCUT_ACTIONS.map(item => [item.id, item]))

export const DEFAULT_GLOBAL_SHORTCUT_BINDINGS: Readonly<Record<string, string>> = Object.freeze(
  Object.fromEntries(GLOBAL_SHORTCUT_ACTIONS.map(item => [item.id, item.defaultBinding])),
)

/** 现有默认组合全量放行（即使后续危险键清单扩展，也不能把默认键位判为非法） */
const ALLOWED_DEFAULT_BINDINGS = new Set(Object.values(DEFAULT_GLOBAL_SHORTCUT_BINDINGS))

/** 会直接关窗/退出应用/刷新的组合，禁止注册为全局热键 */
const DANGEROUS_GLOBAL_BINDINGS: Readonly<Record<string, string>> = {
  'ctrl+w': '关闭当前窗口',
  'ctrl+q': '退出应用',
  'ctrl+n': '打开新窗口',
  'ctrl+t': '打开新标签页',
  'ctrl+r': '刷新页面',
  'ctrl+f5': '强制刷新页面',
  'alt+f4': '关闭当前窗口',
  'meta+w': '关闭当前窗口',
  'meta+q': '退出应用',
  'meta+n': '打开新窗口',
  'meta+t': '打开新标签页',
  'meta+r': '刷新页面',
}

/** 全局快捷键支持的主键：字母、数字、F1-F24 与常见导航键 */
const NAMED_MAIN_KEYS = new Set([
  'space', 'arrowleft', 'arrowright', 'arrowup', 'arrowdown',
  'escape', 'enter', 'backspace', 'delete', 'insert',
  'home', 'end', 'pageup', 'pagedown', 'tab',
])

/** Electron accelerator 主键名（特殊键需要转成 Electron 识别的写法） */
const ACCELERATOR_KEY_NAMES: Readonly<Record<string, string>> = {
  space: 'Space',
  arrowleft: 'Left',
  arrowright: 'Right',
  arrowup: 'Up',
  arrowdown: 'Down',
  escape: 'Escape',
  enter: 'Return',
  backspace: 'Backspace',
  delete: 'Delete',
  insert: 'Insert',
  home: 'Home',
  end: 'End',
  pageup: 'PageUp',
  pagedown: 'PageDown',
  tab: 'Tab',
}

export function isGlobalShortcutActionId(value: string): value is GlobalShortcutActionId {
  return ACTION_MAP.has(value as GlobalShortcutActionId)
}

export function getGlobalShortcutAction(actionId: string): GlobalShortcutActionDefinition | undefined {
  return ACTION_MAP.get(actionId as GlobalShortcutActionId)
}

/** 把键盘事件规范化为全局快捷键键位字符串；仅按修饰键时返回空字符串 */
export function normalizeGlobalShortcutEvent(event: GlobalShortcutKeyEventLike): string {
  return normalizeBinding(event)
}

export function normalizeGlobalShortcutBinding(raw: string): string {
  return normalizeBindingString(raw)
}

function isSupportedMainKey(mainKey: string): boolean {
  return /^[a-z0-9]$/.test(mainKey)
    || /^f([1-9]|1\d|2[0-4])$/.test(mainKey)
    || NAMED_MAIN_KEYS.has(mainKey)
}

/**
 * 校验候选键位是否可注册为全局热键：
 * 非空、主键受支持、必须含 ctrl/alt/meta（Shift 单独不算）、非关窗/退出/刷新类危险组合。
 */
export function validateGlobalShortcutBinding(raw: string): {valid: true; binding: string} | {valid: false; reason: string} {
  const binding = normalizeGlobalShortcutBinding(raw)
  if (!binding) return {valid: false, reason: '请按下包含主键的有效快捷键（不能单独使用修饰键）'}
  const parts = binding.split('+')
  const mainKey = parts[parts.length - 1]
  if (!isSupportedMainKey(mainKey)) {
    return {valid: false, reason: `${formatBinding(binding)} 不是全局快捷键支持的主键，请换字母、数字、F1-F24 或方向键`}
  }
  const hasPrimaryModifier = parts.slice(0, -1).some(part => part === 'ctrl' || part === 'alt' || part === 'meta')
  if (!hasPrimaryModifier) {
    return {valid: false, reason: '全局快捷键必须包含 Ctrl / Alt / Cmd 修饰键，避免拦截系统正常按键'}
  }
  if (!ALLOWED_DEFAULT_BINDINGS.has(binding) && DANGEROUS_GLOBAL_BINDINGS[binding]) {
    return {
      valid: false,
      reason: `${formatBinding(binding)} 会${DANGEROUS_GLOBAL_BINDINGS[binding]}，可能导致学习进度丢失，请换一个键位`,
    }
  }
  return {valid: true, binding}
}

/** 合并默认键位与用户覆盖；非法/危险的覆盖项回退默认值。对生效表重复调用幂等 */
export function mergeGlobalShortcutBindings(overrides?: Record<string, unknown> | null): Record<string, string> {
  const merged: Record<string, string> = {...DEFAULT_GLOBAL_SHORTCUT_BINDINGS}
  if (!overrides || typeof overrides !== 'object' || Array.isArray(overrides)) return merged
  for (const def of GLOBAL_SHORTCUT_ACTIONS) {
    if (!Object.prototype.hasOwnProperty.call(overrides, def.id)) continue
    const value = overrides[def.id]
    if (value === '') {
      merged[def.id] = ''
    } else if (typeof value === 'string') {
      const check = validateGlobalShortcutBinding(value)
      if (check.valid) merged[def.id] = check.binding
    }
  }
  return merged
}

/** 清洗持久化/同步来的用户覆盖：仅保留已知动作、合法且不同于默认值的键位，以及 ''（停用） */
export function sanitizeGlobalShortcutOverrides(raw: unknown): Record<string, string> {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {}
  const source = raw as Record<string, unknown>
  const result: Record<string, string> = {}
  for (const def of GLOBAL_SHORTCUT_ACTIONS) {
    const value = source[def.id]
    if (value === '') {
      result[def.id] = ''
    } else if (typeof value === 'string') {
      const check = validateGlobalShortcutBinding(value)
      if (check.valid && check.binding !== def.defaultBinding) result[def.id] = check.binding
    }
  }
  return result
}

/** 检测全局动作之间是否撞键（全局动作共用一个作用域） */
export function findGlobalShortcutConflict(
  bindings: Record<string, string> | null | undefined,
  binding: string,
  excludeActionId?: string,
): GlobalShortcutActionDefinition | null {
  const normalized = normalizeGlobalShortcutBinding(binding)
  if (!normalized) return null
  const effective = mergeGlobalShortcutBindings(bindings)
  for (const def of GLOBAL_SHORTCUT_ACTIONS) {
    if (def.id === excludeActionId) continue
    if (effective[def.id] === normalized) return def
  }
  return null
}

/**
 * 把规范化键位转成 Electron accelerator（如 ctrl+shift+w → CommandOrControl+Shift+W）。
 * 无法转换时返回 null；platform 缺省按当前运行平台推断。
 */
export function toElectronAccelerator(
  binding: string,
  platform: string = typeof process !== 'undefined' ? process.platform : '',
): string | null {
  const normalized = normalizeGlobalShortcutBinding(binding)
  if (!normalized) return null
  const parts = normalized.split('+')
  const mainKey = parts.pop() as string
  const keyName = ACCELERATOR_KEY_NAMES[mainKey]
    || (/^[a-z0-9]$/.test(mainKey) || /^f\d{1,2}$/.test(mainKey) ? mainKey.toUpperCase() : null)
  if (!keyName) return null
  const modifiers: string[] = []
  for (const part of parts) {
    if (part === 'ctrl') modifiers.push('CommandOrControl')
    else if (part === 'alt') modifiers.push('Alt')
    else if (part === 'shift') modifiers.push('Shift')
    else if (part === 'meta') modifiers.push(platform === 'darwin' ? 'Command' : 'Super')
  }
  return [...modifiers, keyName].join('+')
}

/**
 * 汇总注册失败提示。
 * rolledBack 为 true 时说明主进程已回滚并保留原键位，用于用户主动改键的场景。
 */
export function formatGlobalShortcutFailureMessage(
  failed?: GlobalShortcutFailure[] | null,
  rolledBack = false,
): string {
  const items = (failed || []).map(item => {
    const def = getGlobalShortcutAction(item.action)
    const binding = item.accelerator ? formatBinding(item.accelerator) : ''
    const name = def ? `「${def.label}」` : item.action
    return binding ? `${name}（${binding}）` : name
  })
  const suffix = rolledBack ? '，已恢复原设置' : '，请在设置中更换键位'
  if (items.length === 0) return `全局快捷键注册失败${suffix}`
  return `全局快捷键注册失败：${items.join('、')} 可能已被其他程序占用${suffix}`
}
