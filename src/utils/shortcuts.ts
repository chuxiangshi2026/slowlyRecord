/**
 * 页内快捷键配置核心：动作清单、默认键位、事件规范化、匹配、格式化、撞键与危险键校验。
 * 生效表（默认 + 用户覆盖）整体写入 localStorage['sr-shortcuts']，供专注窗（public/focus.html）读取。
 */

export const SHORTCUTS_STORAGE_KEY = 'sr-shortcuts'
export const SHORTCUTS_STORAGE_VERSION = 1

export type ShortcutScope = 'list' | 'dictation' | 'focus'

export interface ShortcutActionDefinition {
  id: string
  scope: ShortcutScope
  action: string
  label: string
  defaultBinding: string
}

export interface ShortcutKeyEventLike {
  key: string
  ctrlKey?: boolean
  altKey?: boolean
  shiftKey?: boolean
  metaKey?: boolean
}

export const SHORTCUT_SCOPE_LABELS: Readonly<Record<ShortcutScope, string>> = {
  list: '列表模式',
  dictation: '拼写模式',
  focus: '专注模式',
}

export const SHORTCUT_ACTIONS: readonly ShortcutActionDefinition[] = [
  {id: 'list.remember', scope: 'list', action: 'remember', label: '记得选中单词', defaultBinding: 'shift+r'},
  {id: 'list.forget', scope: 'list', action: 'forget', label: '忘记选中单词', defaultBinding: 'shift+f'},
  {id: 'list.play', scope: 'list', action: 'play', label: '选中单词发音', defaultBinding: 'shift+p'},
  {id: 'list.translation', scope: 'list', action: 'translation', label: '翻译选中单词', defaultBinding: 'shift+t'},

  {id: 'dictation.hint', scope: 'dictation', action: 'hint', label: '显示提示', defaultBinding: 'shift+h'},
  {id: 'dictation.prev', scope: 'dictation', action: 'prev', label: '上一个单词', defaultBinding: 'shift+arrowleft'},
  {id: 'dictation.next', scope: 'dictation', action: 'next', label: '跳过/下一个单词', defaultBinding: 'shift+arrowright'},
  {id: 'dictation.play', scope: 'dictation', action: 'play', label: '播放发音', defaultBinding: 'space'},
  {id: 'dictation.skip', scope: 'dictation', action: 'skip', label: '跳过单词', defaultBinding: 'enter'},
  {id: 'dictation.forget', scope: 'dictation', action: 'forget', label: '忘记（降级）', defaultBinding: 'shift+f'},

  {id: 'focus.remember', scope: 'focus', action: 'remember', label: '认识（升级）', defaultBinding: 'shift+r'},
  {id: 'focus.forget', scope: 'focus', action: 'forget', label: '忘记（降级）', defaultBinding: 'shift+f'},
  {id: 'focus.play', scope: 'focus', action: 'play', label: '播放发音', defaultBinding: 'shift+p'},
  {id: 'focus.translation', scope: 'focus', action: 'translation', label: '显示/隐藏释义', defaultBinding: 'shift+t'},
  {id: 'focus.lock', scope: 'focus', action: 'lock', label: '锁定/解锁', defaultBinding: 'ctrl+l'},
  {id: 'focus.prev', scope: 'focus', action: 'prev', label: '上一个单词', defaultBinding: 'arrowleft'},
  {id: 'focus.next', scope: 'focus', action: 'next', label: '下一个单词', defaultBinding: 'arrowright'},
  {id: 'focus.remembered', scope: 'focus', action: 'remembered', label: '永久记住', defaultBinding: 'arrowdown'},
  {id: 'focus.pause', scope: 'focus', action: 'pause', label: '暂停/继续自动播放（开启自动下一个时）', defaultBinding: 'space'},
  {id: 'focus.close', scope: 'focus', action: 'close', label: '关闭专注窗口', defaultBinding: 'escape'},
]

const ACTION_MAP = new Map(SHORTCUT_ACTIONS.map(item => [item.id, item]))

export const DEFAULT_SHORTCUT_BINDINGS: Readonly<Record<string, string>> = Object.freeze(
  Object.fromEntries(SHORTCUT_ACTIONS.map(item => [item.id, item.defaultBinding])),
)

/** 修饰键/锁键/IME 过程键不能单独作为主键 */
const IGNORED_MAIN_KEYS = new Set([
  'control', 'alt', 'shift', 'meta', 'os', 'command', 'cmd', 'win', 'super', 'hyper',
  'capslock', 'numlock', 'scrolllock', 'fn', 'fnlock', 'dead', 'unidentified', 'process',
])

/** 会关闭标签页/窗口、退出应用或刷新页面的组合键，禁止绑定以免丢失学习状态 */
const DANGEROUS_BINDINGS: Readonly<Record<string, string>> = {
  'ctrl+w': '关闭当前标签页/窗口',
  'ctrl+shift+w': '关闭整个窗口',
  'ctrl+t': '打开新标签页并离开当前页面',
  'ctrl+shift+t': '恢复已关闭的标签页',
  'ctrl+n': '打开新窗口',
  'ctrl+shift+n': '打开无痕/隐私窗口',
  'ctrl+q': '退出浏览器/应用',
  'ctrl+shift+q': '退出浏览器/应用',
  'alt+f4': '关闭当前窗口',
  'f5': '刷新页面',
  'ctrl+r': '刷新页面',
  'ctrl+shift+r': '强制刷新页面',
  'ctrl+f5': '强制刷新页面',
  'meta+w': '关闭当前标签页/窗口',
  'meta+shift+w': '关闭整个窗口',
  'meta+t': '打开新标签页并离开当前页面',
  'meta+shift+t': '恢复已关闭的标签页',
  'meta+n': '打开新窗口',
  'meta+q': '退出应用',
  'meta+r': '刷新页面',
}

const KEY_DISPLAY_NAMES: Readonly<Record<string, string>> = {
  space: 'Space',
  arrowleft: '←',
  arrowright: '→',
  arrowup: '↑',
  arrowdown: '↓',
  escape: 'Esc',
  enter: 'Enter',
  backspace: 'Backspace',
  delete: 'Delete',
  insert: 'Insert',
  home: 'Home',
  end: 'End',
  pageup: 'PageUp',
  pagedown: 'PageDown',
  tab: 'Tab',
}

function isMacPlatform(): boolean {
  return typeof navigator !== 'undefined' && /Mac/i.test(navigator.platform || '')
}

function normalizeMainKey(key: string): string {
  const lower = key.toLowerCase()
  if (lower === ' ' || lower === 'spacebar') return 'space'
  if (lower === 'esc') return 'escape'
  if (lower === '←') return 'arrowleft'
  if (lower === '→') return 'arrowright'
  if (lower === '↑') return 'arrowup'
  if (lower === '↓') return 'arrowdown'
  return lower
}

/**
 * 把键盘事件规范化为全小写键位字符串：
 * 修饰键固定按 ctrl+alt+shift+meta 顺序拼接；主键取 event.key.toLowerCase()，空格为 space。
 * 仅按下修饰键/锁键/IME 过程键时返回空字符串。
 */
export function normalizeBinding(event: ShortcutKeyEventLike): string {
  const mainKey = normalizeMainKey(event?.key || '')
  if (!mainKey || IGNORED_MAIN_KEYS.has(mainKey)) return ''
  return `${event.ctrlKey ? 'ctrl+' : ''}${event.altKey ? 'alt+' : ''}${event.shiftKey ? 'shift+' : ''}${event.metaKey ? 'meta+' : ''}${mainKey}`
}

/** 规范化已存储/外部传入的键位字符串（如 'Ctrl + Shift + R' → 'ctrl+shift+r'），非法返回 '' */
export function normalizeBindingString(raw: string): string {
  if (typeof raw !== 'string') return ''
  if (raw === ' ') return 'space'
  const trimmed = raw.trim().toLowerCase()
  if (!trimmed) return ''
  const parts = trimmed.split('+').map(part => part.trim()).filter(Boolean)
  if (parts.length === 0) return ''
  let ctrl = false
  let alt = false
  let shift = false
  let meta = false
  let mainKey = ''
  for (const part of parts) {
    if (part === 'ctrl' || part === 'control') ctrl = true
    else if (part === 'alt' || part === 'option') alt = true
    else if (part === 'shift') shift = true
    else if (part === 'meta' || part === 'cmd' || part === 'command' || part === 'win' || part === 'os') meta = true
    else if (!mainKey) mainKey = normalizeMainKey(part)
    else return ''
  }
  if (!mainKey || IGNORED_MAIN_KEYS.has(mainKey)) return ''
  return `${ctrl ? 'ctrl+' : ''}${alt ? 'alt+' : ''}${shift ? 'shift+' : ''}${meta ? 'meta+' : ''}${mainKey}`
}

export function getShortcutAction(actionId: string): ShortcutActionDefinition | undefined {
  return ACTION_MAP.get(actionId)
}

/** 从 'list.remember' 取出 'remember' 动作名 */
export function getShortcutActionName(actionId: string): string {
  return ACTION_MAP.get(actionId)?.action ?? actionId
}

/** 合并默认键位与用户覆盖；空字符串 '' 表示禁用该动作。对生效表重复调用幂等 */
export function mergeShortcutBindings(overrides?: Record<string, unknown> | null): Record<string, string> {
  const merged: Record<string, string> = {...DEFAULT_SHORTCUT_BINDINGS}
  if (!overrides || typeof overrides !== 'object') return merged
  for (const def of SHORTCUT_ACTIONS) {
    if (!Object.prototype.hasOwnProperty.call(overrides, def.id)) continue
    const value = overrides[def.id]
    if (value === '') {
      merged[def.id] = ''
    } else if (typeof value === 'string') {
      const normalized = normalizeBindingString(value)
      if (normalized) merged[def.id] = normalized
    }
  }
  return merged
}

/** 清洗持久化的用户覆盖：仅保留已知动作、合法且不同于默认值的键位，以及 ''（禁用） */
export function sanitizeShortcutOverrides(raw: unknown): Record<string, string> {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {}
  const source = raw as Record<string, unknown>
  const result: Record<string, string> = {}
  for (const def of SHORTCUT_ACTIONS) {
    const value = source[def.id]
    if (value === '') {
      result[def.id] = ''
    } else if (typeof value === 'string') {
      const normalized = normalizeBindingString(value)
      if (normalized && normalized !== def.defaultBinding) result[def.id] = normalized
    }
  }
  return result
}

/**
 * 在指定作用域内匹配按键，命中返回动作 id（如 'list.remember'），未命中/已禁用返回 null。
 * bindings 为合并后的生效表；缺省或缺少某个已知键时回退默认键位。
 */
export function matchAction(
  bindings: Record<string, string> | null | undefined,
  scope: ShortcutScope,
  event: ShortcutKeyEventLike,
): string | null {
  const pressed = normalizeBinding(event)
  if (!pressed) return null
  const table = bindings ?? DEFAULT_SHORTCUT_BINDINGS
  for (const def of SHORTCUT_ACTIONS) {
    if (def.scope !== scope) continue
    const bound = Object.prototype.hasOwnProperty.call(table, def.id) ? table[def.id] : def.defaultBinding
    if (bound && bound === pressed) return def.id
  }
  return null
}

/** 检测同一作用域内是否有其他动作占用了该键位 */
export function findShortcutConflict(
  bindings: Record<string, string> | null | undefined,
  scope: ShortcutScope,
  binding: string,
  excludeActionId?: string,
): ShortcutActionDefinition | null {
  const normalized = normalizeBindingString(binding)
  if (!normalized) return null
  const effective = mergeShortcutBindings(bindings)
  for (const def of SHORTCUT_ACTIONS) {
    if (def.scope !== scope || def.id === excludeActionId) continue
    if (effective[def.id] === normalized) return def
  }
  return null
}

/** 校验候选键位是否可绑定（非空、非纯修饰键、非关闭/刷新/退出类危险组合键） */
export function validateShortcutBinding(raw: string): {valid: true; binding: string} | {valid: false; reason: string} {
  const binding = normalizeBindingString(raw)
  if (!binding) return {valid: false, reason: '请按下包含主键的有效快捷键（不能单独使用修饰键）'}
  const dangerousAction = DANGEROUS_BINDINGS[binding]
  if (dangerousAction) {
    return {valid: false, reason: `${formatBinding(binding)} 会${dangerousAction}，可能导致学习进度丢失，请换一个键位`}
  }
  return {valid: true, binding}
}

/** 键位展示格式化；Mac 上 ctrl 按 platform-hints 约定显示为 Cmd */
export function formatBinding(binding: string, mac: boolean = isMacPlatform()): string {
  if (!binding) return '未设置'
  const normalized = normalizeBindingString(binding) || binding
  return normalized.split('+').map(part => {
    if (part === 'ctrl') return mac ? 'Cmd' : 'Ctrl'
    if (part === 'alt') return 'Alt'
    if (part === 'shift') return 'Shift'
    if (part === 'meta') return mac ? 'Cmd' : 'Meta'
    if (KEY_DISPLAY_NAMES[part]) return KEY_DISPLAY_NAMES[part]
    if (part.length === 1) return part.toUpperCase()
    if (/^f\d{1,2}$/.test(part)) return part.toUpperCase()
    return part.charAt(0).toUpperCase() + part.slice(1)
  }).join(' + ')
}

/** 输入态判断：input/textarea/select/contenteditable 内的按键不触发页内快捷键 */
export function isEditableShortcutTarget(target: EventTarget | null): boolean {
  if (typeof HTMLElement === 'undefined' || !(target instanceof HTMLElement)) return false
  return target instanceof HTMLInputElement
    || target instanceof HTMLTextAreaElement
    || target instanceof HTMLSelectElement
    || target.isContentEditable
    || !!target.closest?.('[contenteditable="true"]')
}

/**
 * 是否存在可见的 Element Plus 遮罩（el-dialog / el-drawer / ElMessageBox）。
 * el-dialog / el-drawer 关闭后仍在 DOM 中保留 display:none 的 .el-overlay，必须排除隐藏节点。
 */
export function hasVisibleBlockingOverlay(
  doc: Document | null = typeof document !== 'undefined' ? document : null,
): boolean {
  if (!doc) return false
  return Array.from(doc.querySelectorAll<HTMLElement>('.el-overlay')).some(el => {
    if (el.hidden || el.style.display === 'none') return false
    if (typeof getComputedStyle !== 'undefined' && getComputedStyle(el).display === 'none') return false
    return true
  })
}

export interface ShortcutStoragePayload {
  version: typeof SHORTCUTS_STORAGE_VERSION
  bindings: Record<string, string>
}

export function buildShortcutPayload(bindings?: Record<string, unknown> | null): ShortcutStoragePayload {
  return {
    version: SHORTCUTS_STORAGE_VERSION,
    bindings: mergeShortcutBindings(bindings),
  }
}

/** 整体重写 localStorage['sr-shortcuts']，供专注窗读取 */
export function writeEffectiveShortcutBindings(
  bindings?: Record<string, unknown> | null,
  storage: Pick<Storage, 'setItem'> | null = typeof localStorage !== 'undefined' ? localStorage : null,
): void {
  if (!storage) return
  try {
    storage.setItem(SHORTCUTS_STORAGE_KEY, JSON.stringify(buildShortcutPayload(bindings)))
  } catch {
    // localStorage 不可用/超限时静默降级，页内快捷键直接读 store 不受影响
  }
}

export function parseStoredShortcutPayload(raw: string | null): Record<string, string> | null {
  if (!raw) return null
  try {
    const data = JSON.parse(raw)
    if (!data || typeof data !== 'object' || !data.bindings || typeof data.bindings !== 'object') return null
    return mergeShortcutBindings(data.bindings)
  } catch {
    return null
  }
}
