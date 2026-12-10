/**
 * 平台差异化文案的共用事实来源
 *
 * 同一份界面在 uTools 插件 / Electron 桌面应用 / Web 上使用，涉及"全局快捷键""退出插件"
 * 这类平台语义的文案必须按端区分，避免在桌面版里写"在 uTools 输入框输入…"。
 */
import { isElectron, isUtools, isWeb } from '@/adapters/platform'
import {
  GLOBAL_SHORTCUT_ACTIONS,
  mergeGlobalShortcutBindings,
} from '@/utils/global-shortcuts'
import { formatBinding } from '@/utils/shortcuts'

/** Electron 主进程注册的应用级全局快捷键（默认键位，真实生效值以用户配置为准） */
export const APP_GLOBAL_SHORTCUTS = GLOBAL_SHORTCUT_ACTIONS.map(item => ({
  keys: formatBinding(item.defaultBinding),
  desc: item.label,
}))

/**
 * 按平台生成全局快捷键一览；传入用户覆盖表时展示生效键位（停用项不显示）。
 * 键位展示统一走 formatBinding（mac 上 Ctrl 显示为 Cmd）。
 */
export function platformShortcutRows(bindings?: Record<string, string>): Array<{ desc: string; keys: string }> {
  const effective = mergeGlobalShortcutBindings(bindings)
  return GLOBAL_SHORTCUT_ACTIONS
    .filter(item => effective[item.id])
    .map(item => ({ desc: item.label, keys: formatBinding(effective[item.id]) }))
}

/**
 * 收集单词的全局唤起方式（引导提示用）
 * - uTools：输入框关键字
 * - Electron：应用级全局快捷键
 * - Web：仅页面内操作
 */
export function collectHint(): string {
  if (isUtools()) return '在 uTools 输入框输入「划词添加」「截图添加」可快速收集单词'
  if (isElectron()) return '任意程序里按 Ctrl+Shift+A 划词添加、Ctrl+Shift+T 划词翻译、Ctrl+Shift+S 截图翻译'
  if (isWeb()) return '网页版请在页面内输入或粘贴单词；安装桌面版可用全局快捷键'
  return '选中单词或截图后可快速加入词库'
}
