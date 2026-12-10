import { app, BrowserWindow, ipcMain, dialog, clipboard, Tray, Menu, globalShortcut, screen, safeStorage } from 'electron'
import path from 'path'
import fs from 'fs'
import { fileURLToPath } from 'url'
import { resolveChildWindowTarget } from './child-window-target.mjs'

// ESM 兼容的 __dirname
const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)

// 保持对窗口对象的全局引用，避免被垃圾回收
let mainWindow = null
let tray = null

// 窗口状态文件路径
const windowStatePath = path.join(app.getPath('userData'), 'window-state.json')

// 全局快捷键配置路径：渲染进程改键后经 IPC 写入，下次启动在窗口就绪前先按此注册
const globalShortcutsPath = path.join(app.getPath('userData'), 'global-shortcuts.json')

function loadWindowState() {
  try {
    if (fs.existsSync(windowStatePath)) {
      return JSON.parse(fs.readFileSync(windowStatePath, 'utf-8'))
    }
  } catch (e) {
    console.error('加载窗口状态失败:', e)
  }
  return { width: 900, height: 680, x: undefined, y: undefined }
}

function saveWindowState() {
  if (!mainWindow) return
  const bounds = mainWindow.getBounds()
  try {
    fs.writeFileSync(windowStatePath, JSON.stringify(bounds), 'utf-8')
  } catch (e) {
    console.error('保存窗口状态失败:', e)
  }
}

function createWindow() {
  const state = loadWindowState()

  mainWindow = new BrowserWindow({
    width: state.width,
    height: state.height,
    x: state.x,
    y: state.y,
    minWidth: 700,
    minHeight: 500,
    // 无边框窗口：隐藏系统标题栏，保留右上角原生窗口控制按钮（仅 Windows/macOS 支持
    // Window Controls Overlay；Linux 保留系统边框，避免无按钮关不掉窗口）
    ...(process.platform === 'win32' || process.platform === 'darwin'
      ? {
          titleBarStyle: 'hidden',
          titleBarOverlay: { color: '#eaf1ea', symbolColor: '#2f3e39', height: 36 },
        }
      : {}),
    show: false, // 先不显示，等 ready-to-show 再显示
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      nodeIntegration: false,
      contextIsolation: true,
      sandbox: false,
    },
  })

  // 开发环境加载 dev server，生产环境加载打包后的 index.html
  if (process.env.VITE_DEV_SERVER_URL) {
    mainWindow.loadURL(process.env.VITE_DEV_SERVER_URL)
  } else {
    mainWindow.loadFile(path.join(__dirname, 'index.html'))
  }

  // 启动时热键可能因被其他程序占用而注册失败：页面就绪后通知渲染层提示用户
  mainWindow.webContents.on('did-finish-load', () => {
    if (pendingGlobalShortcutFailures.length === 0) return
    mainWindow?.webContents.send('global-shortcut-error', {failed: pendingGlobalShortcutFailures})
  })

  // 临时：打开 DevTools 便于调试白屏问题，调试完毕后删除此行
  // mainWindow.webContents.openDevTools()

  mainWindow.once('ready-to-show', () => {
    mainWindow?.show()
  })

  // 关闭时保存状态并最小化到托盘；无托盘（图标缺失）时直接退出，避免隐藏进程
  mainWindow.on('close', (event) => {
    if (!app.isQuiting && tray) {
      event.preventDefault()
      saveWindowState()
      mainWindow?.hide()
    }
  })

  mainWindow.on('closed', () => {
    mainWindow = null
  })
}

function createTray() {
  // 图标候选：打包后仅 dist-electron/** 进包（electron-builder files），仓库内
  // ../images 不随包分发，因此兜底用包内 public 拷贝来的 logo.png
  const iconCandidates = [
    path.join(__dirname, process.platform === 'win32' ? '../images/logo.ico' : '../images/logo.png'),
    path.join(__dirname, 'logo.png'),
  ]
  const iconPath = iconCandidates.find(p => fs.existsSync(p))

  try {
    tray = new Tray(iconPath)
  } catch (e) {
    // 图标缺失时不挂托盘：主窗口 close 将直接退出（见 createWindow），
    // 否则窗口隐藏后既无托盘也无进程入口，应用变成杀不掉的隐藏进程
    console.error('[Electron] 创建托盘失败（图标缺失）:', e)
    tray = null
    return
  }
  tray.setToolTip('慢记')

  const contextMenu = Menu.buildFromTemplate([
    {
      label: '显示窗口',
      click: () => {
        if (mainWindow) {
          mainWindow.show()
          mainWindow.focus()
        } else {
          createWindow()
        }
      }
    },
    { type: 'separator' },
    {
      label: '退出',
      click: () => {
        app.isQuiting = true
        saveWindowState()
        app.quit()
      }
    }
  ])

  tray.setContextMenu(contextMenu)
  tray.on('click', () => {
    if (mainWindow) {
      if (mainWindow.isVisible()) {
        mainWindow.hide()
      } else {
        mainWindow.show()
        mainWindow.focus()
      }
    } else {
      createWindow()
    }
  })
}

// 应用就绪时创建窗口
app.whenReady().then(() => {
  // 去掉系统菜单栏（File/Edit/View…）：本应用不需要菜单，Windows/Linux 下默认菜单栏很碍眼
  Menu.setApplicationMenu(null)
  createWindow()
  createTray()

  // 注册全局快捷键
  registerGlobalShortcuts()

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow()
    } else {
      mainWindow?.show()
    }
  })
})

// ==================== 应用级全局快捷键 ====================
// 与 src/utils/global-shortcuts.ts 的动作清单/默认键位/校验规则保持一致；
// 主进程侧独立实现是为了不依赖渲染层构建产物，也能在页面加载前完成注册。
const GLOBAL_SHORTCUT_ACTIONS = [
  { id: 'toggle-window', label: '显示 / 隐藏主窗口', defaultBinding: 'ctrl+shift+w' },
  { id: 'screen-capture', label: '截图翻译', defaultBinding: 'ctrl+shift+s' },
  { id: 'quick-translate', label: '划词翻译', defaultBinding: 'ctrl+shift+t' },
  { id: 'word-select', label: '划词添加', defaultBinding: 'ctrl+shift+a' },
]
const GLOBAL_SHORTCUT_DEFAULT_BINDINGS = Object.fromEntries(
  GLOBAL_SHORTCUT_ACTIONS.map(item => [item.id, item.defaultBinding]),
)
const ALLOWED_DEFAULT_GLOBAL_BINDINGS = new Set(Object.values(GLOBAL_SHORTCUT_DEFAULT_BINDINGS))
// 会直接关窗/退出应用/刷新的组合（默认组合除外），禁止注册为全局热键
const DANGEROUS_GLOBAL_BINDINGS = new Set([
  'ctrl+w', 'ctrl+q', 'ctrl+n', 'ctrl+t', 'ctrl+r', 'ctrl+f5', 'alt+f4',
  'meta+w', 'meta+q', 'meta+n', 'meta+t', 'meta+r',
])
const GLOBAL_NAMED_MAIN_KEYS = new Set([
  'space', 'arrowleft', 'arrowright', 'arrowup', 'arrowdown',
  'escape', 'enter', 'backspace', 'delete', 'insert',
  'home', 'end', 'pageup', 'pagedown', 'tab',
])
const GLOBAL_ACCELERATOR_KEY_NAMES = {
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
const GLOBAL_IGNORED_MAIN_KEYS = new Set([
  'control', 'alt', 'shift', 'meta', 'os', 'command', 'cmd', 'win', 'super', 'hyper',
  'capslock', 'numlock', 'scrolllock', 'fn', 'fnlock', 'dead', 'unidentified', 'process',
])

// 当前已成功注册的键位：action → {binding, accelerator}
let activeGlobalShortcuts = new Map()
// 最近一次成功应用（或从配置文件载入）的生效表，getGlobalShortcuts 返回给渲染层
let desiredGlobalShortcutBindings = { ...GLOBAL_SHORTCUT_DEFAULT_BINDINGS }
// 启动注册失败项：did-finish-load 时推送给渲染层提示用户
let pendingGlobalShortcutFailures = []

function normalizeGlobalBinding(raw) {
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
    else if (!mainKey) mainKey = part === 'esc' ? 'escape' : part
    else return ''
  }
  if (!mainKey || GLOBAL_IGNORED_MAIN_KEYS.has(mainKey)) return ''
  return `${ctrl ? 'ctrl+' : ''}${alt ? 'alt+' : ''}${shift ? 'shift+' : ''}${meta ? 'meta+' : ''}${mainKey}`
}

function isSupportedGlobalMainKey(mainKey) {
  return /^[a-z0-9]$/.test(mainKey)
    || /^f([1-9]|1\d|2[0-4])$/.test(mainKey)
    || GLOBAL_NAMED_MAIN_KEYS.has(mainKey)
}

/** 校验键位：必须含 ctrl/alt/meta，主键受支持，且不是危险组合（默认组合放行） */
function isAllowedGlobalBinding(binding) {
  const parts = binding.split('+')
  const mainKey = parts[parts.length - 1]
  if (!isSupportedGlobalMainKey(mainKey)) return false
  if (!parts.slice(0, -1).some(part => part === 'ctrl' || part === 'alt' || part === 'meta')) return false
  if (ALLOWED_DEFAULT_GLOBAL_BINDINGS.has(binding)) return true
  return !DANGEROUS_GLOBAL_BINDINGS.has(binding)
}

function mergeGlobalShortcutBindings(raw) {
  const source = raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {}
  const merged = { ...GLOBAL_SHORTCUT_DEFAULT_BINDINGS }
  for (const def of GLOBAL_SHORTCUT_ACTIONS) {
    if (!Object.prototype.hasOwnProperty.call(source, def.id)) continue
    const value = source[def.id]
    if (value === '') {
      merged[def.id] = ''
    } else if (typeof value === 'string') {
      const normalized = normalizeGlobalBinding(value)
      if (normalized && isAllowedGlobalBinding(normalized)) merged[def.id] = normalized
    }
  }
  return merged
}

function toElectronAccelerator(binding) {
  if (!binding) return null
  const parts = binding.split('+')
  const mainKey = parts.pop()
  const keyName = GLOBAL_ACCELERATOR_KEY_NAMES[mainKey]
    || (/^[a-z0-9]$/.test(mainKey) || /^f\d{1,2}$/.test(mainKey) ? mainKey.toUpperCase() : null)
  if (!keyName) return null
  const modifiers = []
  for (const part of parts) {
    if (part === 'ctrl') modifiers.push('CommandOrControl')
    else if (part === 'alt') modifiers.push('Alt')
    else if (part === 'shift') modifiers.push('Shift')
    else if (part === 'meta') modifiers.push(process.platform === 'darwin' ? 'Command' : 'Super')
  }
  return [...modifiers, keyName].join('+')
}

function loadGlobalShortcutConfig() {
  try {
    if (!fs.existsSync(globalShortcutsPath)) return null
    return JSON.parse(fs.readFileSync(globalShortcutsPath, 'utf-8'))
  } catch (e) {
    console.error('[Electron] 读取全局快捷键配置失败，回退默认键位:', e)
    return null
  }
}

function saveGlobalShortcutConfig(bindings) {
  try {
    fs.writeFileSync(globalShortcutsPath, JSON.stringify({ version: 1, bindings }, null, 2), 'utf-8')
    return true
  } catch (e) {
    console.error('[Electron] 保存全局快捷键配置失败:', e)
    return false
  }
}

function runGlobalShortcutAction(action) {
  if (action === 'toggle-window') {
    if (!mainWindow) {
      createWindow()
      return
    }
    if (mainWindow.isVisible()) {
      mainWindow.hide()
    } else {
      mainWindow.show()
      mainWindow.focus()
    }
    return
  }
  // 截图翻译不需要剪贴板；划词翻译/添加读取剪贴板文本一并下发，渲染进程复用 uTools 划词流
  const text = action === 'screen-capture' ? '' : (clipboard.readText() || '')
  if (action === 'screen-capture') {
    mainWindow?.webContents.send('global-shortcut', 'screen-capture')
  } else if (action === 'quick-translate') {
    mainWindow?.webContents.send('global-shortcut', 'quick-translate', text)
  } else if (action === 'word-select') {
    mainWindow?.webContents.send('global-shortcut', 'word-select', text)
  }
  mainWindow?.show()
  mainWindow?.focus()
}

/**
 * 按生效表重新注册：先注销当前全部，再逐个注册。
 * 返回 {ok, failed}；调用方负责在失败时回滚到上一组键位。
 */
function registerGlobalShortcutSet(bindings) {
  for (const entry of activeGlobalShortcuts.values()) {
    globalShortcut.unregister(entry.accelerator)
  }
  activeGlobalShortcuts = new Map()
  const failed = []
  const seen = new Set()
  for (const def of GLOBAL_SHORTCUT_ACTIONS) {
    const binding = bindings[def.id]
    if (!binding) continue
    if (seen.has(binding)) {
      failed.push({ action: def.id, accelerator: binding })
      continue
    }
    seen.add(binding)
    const accelerator = toElectronAccelerator(binding)
    if (!accelerator) {
      failed.push({ action: def.id, accelerator: binding })
      continue
    }
    let registered = false
    try {
      registered = globalShortcut.register(accelerator, () => runGlobalShortcutAction(def.id))
    } catch (e) {
      console.error(`[Electron] 注册全局快捷键 ${accelerator} 失败:`, e)
    }
    if (!registered) {
      failed.push({ action: def.id, accelerator: binding })
      continue
    }
    activeGlobalShortcuts.set(def.id, { binding, accelerator })
  }
  return { ok: failed.length === 0, failed }
}

/**
 * IPC 传入的原始覆盖表里是否有非法键位：非法/危险/空键位必须明确拒绝，
 * 不能像启动读取配置文件那样静默回退默认（否则渲染层会以为改键成功）。
 */
function collectInvalidGlobalBindings(rawBindings) {
  const source = rawBindings && typeof rawBindings === 'object' && !Array.isArray(rawBindings) ? rawBindings : {}
  const invalid = []
  for (const def of GLOBAL_SHORTCUT_ACTIONS) {
    if (!Object.prototype.hasOwnProperty.call(source, def.id)) continue
    const value = source[def.id]
    if (value === '') continue
    if (typeof value !== 'string') {
      invalid.push({ action: def.id })
      continue
    }
    const normalized = normalizeGlobalBinding(value)
    if (!normalized || !isAllowedGlobalBinding(normalized)) {
      invalid.push({ action: def.id, accelerator: normalized || value })
    }
  }
  return invalid
}

/**
 * 应用一组新的全局快捷键（渲染进程改键/同步恢复都走这里）。
 * 任一键位注册失败都会整体回滚到上一组已生效键位，且不写配置文件。
 */
function applyGlobalShortcutBindings(rawBindings) {
  const invalid = collectInvalidGlobalBindings(rawBindings)
  if (invalid.length > 0) {
    pendingGlobalShortcutFailures = invalid
    return { ok: false, failed: invalid, bindings: { ...desiredGlobalShortcutBindings } }
  }

  const next = mergeGlobalShortcutBindings(rawBindings)
  const previous = new Map(activeGlobalShortcuts)
  const result = registerGlobalShortcutSet(next)
  if (result.ok) {
    desiredGlobalShortcutBindings = next
    pendingGlobalShortcutFailures = []
    saveGlobalShortcutConfig(next)
    return { ok: true, failed: [], bindings: next }
  }

  // 回滚：恢复改键前已成功注册的键位
  const rollbackBindings = Object.fromEntries(
    GLOBAL_SHORTCUT_ACTIONS.map(def => [def.id, previous.get(def.id)?.binding || '']),
  )
  const rollback = registerGlobalShortcutSet(rollbackBindings)
  if (!rollback.ok) {
    console.error('[Electron] 全局快捷键回滚失败:', rollback.failed)
  }
  pendingGlobalShortcutFailures = result.failed
  return { ok: false, failed: result.failed, bindings: { ...desiredGlobalShortcutBindings } }
}

/** 启动时按配置文件注册；失败项等页面加载完成后通知渲染层 */
function registerGlobalShortcuts() {
  const saved = loadGlobalShortcutConfig()
  desiredGlobalShortcutBindings = mergeGlobalShortcutBindings(saved?.bindings)
  const result = registerGlobalShortcutSet(desiredGlobalShortcutBindings)
  if (result.ok) {
    console.log('[Electron] 全局快捷键已注册')
    return
  }
  pendingGlobalShortcutFailures = result.failed
  console.warn('[Electron] 部分全局快捷键注册失败（可能被其他程序占用）:', result.failed)
}

// 所有窗口关闭时不退出（由托盘控制）；托盘不可用时直接退出
app.on('window-all-closed', () => {
  if (!tray) {
    app.quit()
  }
})

// 退出前清理
app.on('before-quit', () => {
  app.isQuiting = true
  saveWindowState()
})

// 注销全局快捷键
app.on('will-quit', () => {
  globalShortcut.unregisterAll()
})

// ==================== IPC 处理 ====================

// 读取当前全局快捷键（生效表 + 启动/最近一次注册失败项），供设置页与 E2E 断言
ipcMain.handle('getGlobalShortcuts', () => ({
  bindings: { ...desiredGlobalShortcutBindings },
  failed: pendingGlobalShortcutFailures,
}))

// 应用新的全局快捷键：失败时主进程已回滚，返回 failed 供渲染层提示
ipcMain.handle('setGlobalShortcut', (_event, bindings) => applyGlobalShortcutBindings(bindings))

// 文件选择对话框
ipcMain.handle('showOpenDialog', async (_event, options) => {
  const result = await dialog.showOpenDialog(mainWindow, options)
  if (!result.canceled) {
    for (const p of result.filePaths || []) grantPath(p)
  }
  return result
})

// 文件保存对话框
ipcMain.handle('showSaveDialog', async (_event, options) => {
  const result = await dialog.showSaveDialog(mainWindow, options)
  if (!result.canceled && result.filePath) grantPath(result.filePath)
  return result
})

// ---------- 文件读写路径白名单 ----------
// readFile/writeFile 只允许：用户刚通过系统对话框选择/保存的路径、userData 与 temp 目录。
// 防止渲染层被注入后借助这两个 IPC 任意读写本机文件。

// 对话框授予的路径（渲染层选择/保存后立即读写，用量极小，超限直接清空即可）
const grantedPaths = new Set()
const GRANTED_PATHS_MAX = 500

function grantPath(target) {
  try {
    if (grantedPaths.size >= GRANTED_PATHS_MAX) grantedPaths.clear()
    grantedPaths.add(path.resolve(String(target)))
  } catch { /* 非法路径直接忽略 */ }
}

function isPathAllowed(target) {
  let resolved
  try {
    resolved = path.resolve(String(target))
  } catch {
    return false
  }
  if (grantedPaths.has(resolved)) return true
  const allowedRoots = [app.getPath('userData'), app.getPath('temp')]
  return allowedRoots.some((root) => {
    const rel = path.relative(path.resolve(root), resolved)
    return rel === '' || (!rel.startsWith('..') && !path.isAbsolute(rel))
  })
}

// 读取文件
ipcMain.handle('readFile', async (_event, filePath) => {
  if (!isPathAllowed(filePath)) {
    throw new Error(`readFile 路径不在允许范围内: ${filePath}`)
  }
  return fs.readFileSync(filePath, 'utf-8')
})

// 写入文件
ipcMain.handle('writeFile', async (_event, filePath, content) => {
  if (!isPathAllowed(filePath)) {
    throw new Error(`writeFile 路径不在允许范围内: ${filePath}`)
  }
  fs.writeFileSync(filePath, content, 'utf-8')
  return true
})

// 获取临时目录
ipcMain.handle('getPath', (_event, name) => {
  return app.getPath(name)
})

// ---------- 打包资源读取 ----------
// file:// 协议下渲染层 fetch 拿不到本地打包资源（Chromium 禁止 fetch file: URL），
// preload 的 fetch 拦截改走本 IPC；仅允许打包目录内白名单前缀、禁目录穿越。
// 注意：不能用 app:// 自定义协议替代——换源会孤立既有用户 file:// 源下的
// localStorage/IndexedDB 数据，代价远大于收益。
const RESOURCE_PREFIXES = ['/wordbanks/', '/knowledgebanks/', '/datafile/', '/tessdata/']
const RESOURCE_MIME = {
  '.json': 'application/json',
  '.gz': 'application/gzip',
  '.traineddata': 'application/octet-stream',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
}

ipcMain.handle('readResource', (_event, relPath) => {
  try {
    let rel = '/' + String(relPath).replace(/^\.\//, '').replace(/^\/+/, '')
    if (rel.includes('..') || !RESOURCE_PREFIXES.some((p) => rel.startsWith(p))) return null
    // fs 对 app.asar 内文件透明可读
    const data = fs.readFileSync(path.join(__dirname, rel))
    const mime = RESOURCE_MIME[path.extname(rel).toLowerCase()] || 'application/octet-stream'
    return { data, mime }
  } catch {
    return null
  }
})

// 剪贴板：读取
ipcMain.handle('clipboardReadText', () => {
  return clipboard.readText()
})

// 剪贴板：写入
ipcMain.handle('clipboardWriteText', (_event, text) => {
  clipboard.writeText(text)
})

// 凭据静态加密：基于 OS 级密钥（Windows DPAPI / macOS Keychain / libsecret），
// 供渲染层加密存储 WebDAV 密码等敏感配置；加密不可用时返回 null 由渲染层回退
ipcMain.handle('safeStorageEncrypt', (_event, plain) => {
  try {
    if (!safeStorage.isEncryptionAvailable()) return null
    return safeStorage.encryptString(String(plain)).toString('base64')
  } catch {
    return null
  }
})

ipcMain.handle('safeStorageDecrypt', (_event, b64) => {
  try {
    if (!b64) return null
    return safeStorage.decryptString(Buffer.from(String(b64), 'base64'))
  } catch {
    return null
  }
})

// 窗口透明度：获取
ipcMain.handle('getWindowOpacity', () => {
  const opacity = mainWindow ? mainWindow.getOpacity() : 1.0
  console.log('[Electron] getWindowOpacity:', opacity)
  return opacity
})

// 获取鼠标屏幕坐标
ipcMain.handle('getCursorScreenPoint', () => {
  try {
    const pt = screen.getCursorScreenPoint()
    return { x: pt.x, y: pt.y }
  } catch (e) {
    console.error('[Electron] 获取鼠标坐标失败:', e)
    return null
  }
})

// 窗口标题栏覆盖层：无边框窗口右上角最小化/最大化/关闭按钮的底色与符号色，
// 由渲染进程按「主题 + 亚克力开关」下发（亚克力开启时传 transparent 让背景透出）
ipcMain.handle('setTitleBarOverlay', (_event, options = {}) => {
  if (!mainWindow || mainWindow.isDestroyed()) return false
  try {
    mainWindow.setTitleBarOverlay({
      color: typeof options.color === 'string' ? options.color : 'transparent',
      symbolColor: typeof options.symbolColor === 'string' ? options.symbolColor : '#2f3e39',
      height: Number(options.height) || 36,
    })
    return true
  } catch (e) {
    console.error('[Electron] setTitleBarOverlay 失败:', e)
    return false
  }
})

// 窗口透明度：设置
ipcMain.handle('setWindowOpacity', (_event, opacity) => {  console.log('[Electron] setWindowOpacity 收到请求:', opacity)
  if (mainWindow) {
    const validOpacity = Math.max(0.3, Math.min(1.0, Number(opacity) || 1.0))
    mainWindow.setOpacity(validOpacity)
    console.log('[Electron] 窗口透明度已应用:', validOpacity)
    return validOpacity
  }
  console.warn('[Electron] setWindowOpacity: mainWindow 不存在')
  return 1.0
})

// ==================== 子窗口管理（专注模式 / 输入法键盘悬浮窗） ====================
// 对齐 uTools 的 createBrowserWindow：父渲染进程通过 IPC 创建子 BrowserWindow 并操作，
// 子窗口通过 preload-child 注入 utools shim，业务 HTML（focus.html / input-method-helper.html）无需改动。
const childWindows = new Map() // winId -> BrowserWindow
let childWinSeq = 0

function resolveChildUrl(url) {
  const base = process.env.VITE_DEV_SERVER_URL.replace(/\/$/, '')
  return `${base}/${url}`
}

ipcMain.handle('createBrowserWindow', async (_event, { url, options }) => {
  const winId = ++childWinSeq
  const win = new BrowserWindow({
    ...options,
    webPreferences: {
      preload: path.join(__dirname, 'preload-child.js'),
      nodeIntegration: false,
      contextIsolation: true,
      sandbox: false,
    },
  })
  const forwardEvent = (event) => {
    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.webContents.send('focus-window-event', { winId, event })
    }
  }
  win.on('closed', () => { childWindows.delete(winId); forwardEvent('closed') })
  win.on('blur', () => forwardEvent('blur'))
  win.on('focus', () => forwardEvent('focus'))
  childWindows.set(winId, win)
  try {
    // 开发环境走 dev server；生产必须拆分文件路径与查询串后 loadFile，
    // 否则 ? 会被编码成 %3F 进入物理文件名并触发 ERR_FILE_NOT_FOUND。
    if (process.env.VITE_DEV_SERVER_URL) {
      await win.loadURL(resolveChildUrl(url))
    } else {
      const target = resolveChildWindowTarget(url)
      // Electron 对空 search 的 loadFile 会报 ERR_FAILED；无查询串时不要传 options
      const loadOptions = target.search ? { search: target.search } : undefined
      await win.loadFile(path.join(__dirname, target.filePath), loadOptions)
    }
    return winId
  } catch (error) {
    childWindows.delete(winId)
    if (!win.isDestroyed()) win.destroy()
    console.error('[Electron] 加载子窗口失败:', url, error)
    throw error
  }
})

ipcMain.handle('focusWindowInvoke', async (_event, { winId, method, args }) => {
  const win = childWindows.get(winId)
  if (!win || win.isDestroyed()) {
    if (method === 'isDestroyed') return true
    return undefined
  }
  try {
    switch (method) {
      case 'setIgnoreMouseEvents': win.setIgnoreMouseEvents(args[0], args[1] || {}); return true
      case 'setAlwaysOnTop': win.setAlwaysOnTop(args[0]); return true
      case 'setResizable': win.setResizable(args[0]); return true
      case 'setBounds': win.setBounds(args[0]); return true
      case 'moveTop': win.moveTop(); return true
      case 'focus': win.focus(); return true
      case 'show': win.show(); return true
      case 'close': win.close(); return true
      case 'getBounds': return win.getBounds()
      case 'isAlwaysOnTop': return win.isAlwaysOnTop()
      case 'isDestroyed': return win.isDestroyed()
    }
  } catch (e) {
    console.error(`[Electron] focusWindowInvoke ${method} 失败:`, e)
  }
  return undefined
})

ipcMain.handle('focusWindowExecuteJS', async (_event, { winId, js }) => {
  const win = childWindows.get(winId)
  if (!win || win.isDestroyed()) return undefined
  try {
    return await win.webContents.executeJavaScript(js)
  } catch (e) {
    console.error('[Electron] focusWindowExecuteJS 失败:', e)
    return undefined
  }
})

// 子窗口 -> 父窗口：sendToParent 动作转发（at/source 由子窗口随载荷传入：
// at 用于父窗口多通道去重，source 区分单词/文本/输入法键盘窗口，避免误分发）
ipcMain.on('focusChildAction', (_event, { channel, payload, at, source }) => {
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.webContents.send('focus-child-action', { channel, payload, at, source })
  }
})

// 子窗口 -> 父窗口：db 写转发（utools shim 的 db.put 经此转发给父渲染进程持久化）
ipcMain.on('childDbPut', (_event, doc) => {
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.webContents.send('child-db-put', doc)
  }
})

// 子窗口 -> 主进程：显示主窗口
ipcMain.on('showMainWindow', () => {
  if (mainWindow) { mainWindow.show(); mainWindow.focus() }
})
