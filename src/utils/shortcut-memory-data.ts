import type { ShortcutItem, ShortcutCategory, ShortcutGroup, CustomCategoryDoc, CategoryConfigMap, GroupConfigMap } from "@/types/shortcut-memory";
import { getAllCustomShortcuts, getAllCustomCategories, getHiddenCategories } from "@/utils/shortcut-memory-db";

/**
 * 分类配置映射（描述和图标）
 */
export const CATEGORY_CONFIG: CategoryConfigMap = {
  'Windows': { description: 'Windows 操作系统常用快捷键', icon: '🪟', group: '系统' },
  'VS Code': { description: 'Visual Studio Code 编辑器快捷键', icon: '📝', group: '开发' },
  'Chrome': { description: 'Chrome 浏览器快捷键', icon: '🌐', group: '开发' },
  'IntelliJ IDEA': { description: 'IntelliJ IDEA 开发工具快捷键', icon: '☕', group: '开发' },
  'Claude Code CLI': { description: 'Claude Code 命令行交互快捷键', icon: '🤖', group: '开发' },
  'Photoshop': { description: 'Adobe Photoshop 图像处理快捷键', icon: '🎨', group: '设计' },
  'Vim': { description: 'Vim 文本编辑器常用快捷键', icon: '🧙', group: '开发' },
  'Illustrator': { description: 'Adobe Illustrator 矢量设计快捷键', icon: '✒️', group: '设计' },
  'CAD': { description: 'AutoCAD 工程制图常用快捷键', icon: '📐', group: '设计' },
  'Obsidian': { description: 'Obsidian 笔记软件常用快捷键', icon: '📝', group: '办公' },
  '思源笔记': { description: '思源笔记本地块级笔记快捷键', icon: '📔', group: '办公' },
  'Word': { description: 'Microsoft Word 文档编辑快捷键', icon: '📘', group: '办公' },
  'Excel': { description: 'Microsoft Excel 表格处理快捷键', icon: '📗', group: '办公' },
  'PowerPoint': { description: 'Microsoft PowerPoint 演示文稿快捷键', icon: '📙', group: '办公' },
  'Outlook': { description: 'Microsoft Outlook 邮件与日程快捷键', icon: '📧', group: '办公' },
  '文件与视图': { description: 'WPS 文档打开、保存与查找', icon: '📄', group: '办公' },
  '编辑与排版': { description: 'WPS 文字排版与格式设置', icon: '✏️', group: '办公' },
  '表格与数据': { description: 'WPS 表格公式、格式与筛选', icon: '📊', group: '办公' },
  '演示与放映': { description: 'WPS 演示文稿编辑与放映', icon: '🎞️', group: '办公' },
  '全局与导航': { description: '飞书全局搜索、截图与标签切换', icon: '🧭', group: '办公' },
  '聊天与消息': { description: '飞书会话列表与消息分组导航', icon: '💬', group: '办公' },
  '文档编辑': { description: '飞书文档排版与文字格式', icon: '📝', group: '办公' },
  '会议控制': { description: '飞书会议音视频与窗口控制', icon: '🎥', group: '办公' },
  '表格操作': { description: '飞书表格编辑、排序与筛选', icon: '📊', group: '办公' },
  '工具与选择': { description: 'Figma 画布工具与图层选择', icon: '🛠️', group: '设计' },
  '编辑与排列': { description: 'Figma 图层编组、对齐与样式', icon: '🧩', group: '设计' },
  '组件与导出': { description: 'Figma 组件实例与资源导出', icon: '🧱', group: '设计' },
  '视图与缩放': { description: 'Figma 画布视图切换与缩放', icon: '🔍', group: '设计' },
  '文本排版': { description: 'Figma 文本样式与字号调整', icon: '🔤', group: '设计' },
  '页面与导航': { description: 'Notion 页面创建、搜索与切换', icon: '🗂️', group: '办公' },
  '文本与块编辑': { description: 'Notion 文本格式与内容块操作', icon: '✏️', group: '办公' },
  '块快捷创建': { description: 'Notion 各类内容块快速转换', icon: '🧱', group: '办公' },
  '选择与移动': { description: 'Notion 内容块选择与层级移动', icon: '🖱️', group: '办公' },
  '项目与文件': { description: 'Premiere 项目创建、保存与导入', icon: '📁', group: '设计' },
  '编辑与属性': { description: 'Premiere 片段复制、删除与属性', icon: '🎛️', group: '设计' },
  '剪辑与轨道': { description: 'Premiere 轨道剪辑与音频增益', icon: '🎬', group: '设计' },
  '序列与时间线': { description: 'Premiere 时间线编辑、过渡与导航', icon: '🕒', group: '设计' },
  '标记与导航': { description: 'Premiere 入出点与标记点管理', icon: '🚩', group: '设计' },
  '草稿与项目': { description: '剪映草稿新建、导入与导出', icon: '📁', group: '设计' },
  '时间线剪辑': { description: '剪映分割、组合与变速等剪辑', icon: '✂️', group: '设计' },
  '播放与标记': { description: '剪映逐帧预览、入出点与踩点', icon: '▶️', group: '设计' },
  '工具与字幕': { description: '剪映选择模式、缩放与字幕', icon: '🛠️', group: '设计' },
  '五笔86版': { description: '五笔输入法86版字根键位练习（逐个字根）', icon: '🖊️', group: '输入法' },
  '五笔98版': { description: '五笔输入法98版字根键位练习（逐个字根）', icon: '✒️', group: '输入法' },
  '双拼 · 小鹤': { description: '小鹤双拼声韵母键位练习', icon: '🕊️', group: '输入法' },
  '双拼 · 自然码': { description: '自然码双拼声韵母键位练习', icon: '🌿', group: '输入法' },
  '双拼 · 微软': { description: '微软双拼声韵母键位练习', icon: '🪟', group: '输入法' },
  '双拼 · 搜狗': { description: '搜狗双拼声韵母键位练习', icon: '🐾', group: '输入法' },
  '键位练习': { description: '随机练习键盘上的任意按键', icon: '⌨️', group: '系统' },
  '数字小键盘练习': { description: '专门练习数字小键盘区域按键', icon: '🔢', group: '财务' }
};

/**
 * 域（一级分组）配置：图标、描述、排序权重
 */
export const GROUP_CONFIG: GroupConfigMap = {
  '系统': { icon: '🪟', description: '操作系统与基础键位', order: 1 },
  '开发': { icon: '💻', description: '编辑器、IDE 与开发工具', order: 2 },
  '办公': { icon: '📂', description: '文档、表格、笔记与邮件', order: 3 },
  '设计': { icon: '🎨', description: '图像、矢量与工程制图', order: 4 },
  '财务': { icon: '💰', description: '数字录入与财务软件', order: 5 },
  '输入法': { icon: '⌨️', description: '五笔、双拼等输入法键位', order: 6 },
  '自定义': { icon: '📝', description: '用户自定义分类', order: 99 }
};

/**
 * 键位显示名称映射
 */
const KEY_DISPLAY_MAP: Record<string, string> = {
  'esc': 'Esc', 'f1': 'F1', 'f2': 'F2', 'f3': 'F3', 'f4': 'F4', 'f5': 'F5',
  'f6': 'F6', 'f7': 'F7', 'f8': 'F8', 'f9': 'F9', 'f10': 'F10', 'f11': 'F11', 'f12': 'F12',
  'tab': 'Tab', 'capslock': 'Caps Lock', 'enter': 'Enter', 'shift': 'Shift',
  'ctrl': 'Ctrl', 'alt': 'Alt', 'win': 'Win', 'space': 'Space',
  'backspace': 'Backspace', 'ins': 'Ins', 'del': 'Del',
  'home': 'Home', 'end': 'End', 'pageup': 'PgUp', 'pagedown': 'PgDn',
  'up': '↑', 'down': '↓', 'left': '←', 'right': '→',
  'numlock': 'NumLock', 'numpaddivide': '/', 'numpadmultiply': '*',
  'numpadsubtract': '-', 'numpadadd': '+', 'numpadenter': 'Enter',
  'numpaddecimal': '.', 'numpad0': '0', 'numpad1': '1', 'numpad2': '2',
  'numpad3': '3', 'numpad4': '4', 'numpad5': '5', 'numpad6': '6',
  'numpad7': '7', 'numpad8': '8', 'numpad9': '9',
};

/**
 * 键位练习默认键列表（不含数字小键盘键）
 */
export const DEFAULT_KEYBOARD_PRACTICE_KEYS = [
  'esc', 'f1', 'f2', 'f3', 'f4', 'f5', 'f6', 'f7', 'f8', 'f9', 'f10', 'f11', 'f12',
  '`', '1', '2', '3', '4', '5', '6', '7', '8', '9', '0', '-', '=', 'backspace',
  'tab', 'q', 'w', 'e', 'r', 't', 'y', 'u', 'i', 'o', 'p', '[', ']', '\\',
  'capslock', 'a', 's', 'd', 'f', 'g', 'h', 'j', 'k', 'l', ';', "'", 'enter',
  'shift', 'z', 'x', 'c', 'v', 'b', 'n', 'm', ',', '.', '/',
  'ctrl', 'win', 'alt', 'space',
  'ins', 'home', 'pageup', 'del', 'end', 'pagedown',
  'up', 'left', 'down', 'right'
];

/**
 * 数字小键盘练习默认键列表
 */
export const DEFAULT_NUMPAD_PRACTICE_KEYS = [
  'numlock', 'numpaddivide', 'numpadmultiply', 'numpadsubtract',
  'numpad7', 'numpad8', 'numpad9', 'numpadadd',
  'numpad4', 'numpad5', 'numpad6',
  'numpad1', 'numpad2', 'numpad3',
  'numpadenter', 'numpad0', 'numpaddecimal'
];

/**
 * 根据默认键列表生成分类练习数据
 */
function generatePracticeItems(category: string, keys: string[], prefix: string): ShortcutItem[] {
  const group = CATEGORY_CONFIG[category]?.group;
  return keys.map((key, index) => {
    const display = KEY_DISPLAY_MAP[key] || key.toUpperCase();
    return {
      id: `${prefix}-${index}`,
      category,
      group,
      functionName: `请按下 ${display} 键`,
      description: `认识并按下 ${display} 键`,
      keys: [key],
      platform: 'common'
    };
  });
}

/**
 * 内置预设快捷键数据（作为 fallback）
 */
export const PRESET_SHORTCUTS: ShortcutItem[] = [
  { id: 'win-1', category: 'Windows', functionName: '复制', description: '复制选中的内容到剪贴板', keys: ['Ctrl', 'C'], platform: 'win' },
  { id: 'win-2', category: 'Windows', functionName: '粘贴', description: '将剪贴板内容粘贴到当前位置', keys: ['Ctrl', 'V'], platform: 'win' },
  { id: 'win-3', category: 'Windows', functionName: '剪切', description: '剪切选中的内容到剪贴板', keys: ['Ctrl', 'X'], platform: 'win' },
  { id: 'win-4', category: 'Windows', functionName: '撤销', description: '撤销上一步操作', keys: ['Ctrl', 'Z'], platform: 'win' },
  { id: 'win-5', category: 'Windows', functionName: '保存', description: '保存当前文件', keys: ['Ctrl', 'S'], platform: 'win' },
  { id: 'win-6', category: 'Windows', functionName: '全选', description: '选中当前页面或窗口中的所有内容', keys: ['Ctrl', 'A'], platform: 'win' },
  { id: 'win-7', category: 'Windows', functionName: '查找', description: '在当前页面或文档中查找内容', keys: ['Ctrl', 'F'], platform: 'win' },
  { id: 'win-8', category: 'Windows', functionName: '打印', description: '打开打印对话框', keys: ['Ctrl', 'P'], platform: 'win' },
  { id: 'win-9', category: 'Windows', functionName: '新建', description: '新建文件或窗口', keys: ['Ctrl', 'N'], platform: 'win' },
  { id: 'win-10', category: 'Windows', functionName: '打开', description: '打开文件对话框', keys: ['Ctrl', 'O'], platform: 'win' },
  { id: 'win-11', category: 'Windows', functionName: '关闭窗口', description: '关闭当前窗口', keys: ['Alt', 'F4'], platform: 'win' },
  { id: 'win-12', category: 'Windows', functionName: '切换窗口', description: '在打开的应用之间切换', keys: ['Alt', 'Tab'], platform: 'win' },
  { id: 'win-13', category: 'Windows', functionName: '锁定电脑', description: '锁定计算机屏幕', keys: ['Win', 'L'], platform: 'win' },
  { id: 'win-14', category: 'Windows', functionName: '打开资源管理器', description: '打开文件资源管理器', keys: ['Win', 'E'], platform: 'win' },
  { id: 'win-15', category: 'Windows', functionName: '显示桌面', description: '最小化所有窗口显示桌面', keys: ['Win', 'D'], platform: 'win' },
  { id: 'win-16', category: 'Windows', functionName: '截图', description: '打开截图工具', keys: ['Win', 'Shift', 'S'], platform: 'win' },
  { id: 'win-17', category: 'Windows', functionName: '任务管理器', description: '打开任务管理器', keys: ['Ctrl', 'Shift', 'Esc'], platform: 'win' },
  { id: 'win-18', category: 'Windows', functionName: '刷新', description: '刷新当前页面或窗口', keys: ['F5'], platform: 'win' },
  { id: 'win-19', category: 'Windows', functionName: '重命名', description: '重命名选中的文件或文件夹', keys: ['F2'], platform: 'win' },
  { id: 'win-20', category: 'Windows', functionName: '新建文件夹', description: '新建文件夹', keys: ['Ctrl', 'Shift', 'N'], platform: 'win' },
  { id: 'win-21', category: 'Windows', functionName: '运行', description: '打开运行对话框', keys: ['Win', 'R'], platform: 'win' },
  { id: 'win-22', category: 'Windows', functionName: '设置', description: '打开Windows设置', keys: ['Win', 'I'], platform: 'win' },
  { id: 'win-23', category: 'Windows', functionName: '搜索', description: '打开Windows搜索', keys: ['Win', 'S'], platform: 'win' },
  { id: 'win-24', category: 'Windows', functionName: '多任务视图', description: '打开多任务视图', keys: ['Win', 'Tab'], platform: 'win' },
  { id: 'win-25', category: 'Windows', functionName: '撤销关闭标签', description: '在浏览器中恢复刚关闭的标签页', keys: ['Ctrl', 'Shift', 'T'], platform: 'win' },

  { id: 'vscode-1', category: 'VS Code', functionName: '命令面板', description: '打开命令面板，快速执行命令', keys: ['Ctrl', 'Shift', 'P'], platform: 'common' },
  { id: 'vscode-2', category: 'VS Code', functionName: '快速打开文件', description: '通过文件名快速打开文件', keys: ['Ctrl', 'P'], platform: 'common' },
  { id: 'vscode-3', category: 'VS Code', functionName: '多光标选择', description: '在下一个匹配处添加光标', keys: ['Ctrl', 'D'], platform: 'common' },
  { id: 'vscode-4', category: 'VS Code', functionName: '格式化代码', description: '格式化当前文档或选中的代码', keys: ['Shift', 'Alt', 'F'], platform: 'common' },
  { id: 'vscode-5', category: 'VS Code', functionName: '切换注释', description: '注释或取消注释当前行', keys: ['Ctrl', '/'], platform: 'common' },
  { id: 'vscode-6', category: 'VS Code', functionName: '跳转行', description: '跳转到指定行号', keys: ['Ctrl', 'G'], platform: 'common' },
  { id: 'vscode-7', category: 'VS Code', functionName: '全局搜索', description: '在工作区所有文件中搜索', keys: ['Ctrl', 'Shift', 'F'], platform: 'common' },
  { id: 'vscode-8', category: 'VS Code', functionName: '切换侧边栏', description: '显示或隐藏侧边栏', keys: ['Ctrl', 'B'], platform: 'common' },
  { id: 'vscode-9', category: 'VS Code', functionName: '拆分编辑器', description: '将当前编辑器拆分为两个', keys: ['Ctrl', '\\'], platform: 'common' },
  { id: 'vscode-10', category: 'VS Code', functionName: '关闭编辑器', description: '关闭当前编辑器标签', keys: ['Ctrl', 'W'], platform: 'common' },
  { id: 'vscode-11', category: 'VS Code', functionName: '转到定义', description: '跳转到符号的定义位置', keys: ['F12'], platform: 'common' },
  { id: 'vscode-12', category: 'VS Code', functionName: '重命名符号', description: '重构重命名当前符号', keys: ['F2'], platform: 'common' },
  { id: 'vscode-13', category: 'VS Code', functionName: '展开/折叠', description: '折叠或展开代码块', keys: ['Ctrl', 'Shift', '['], platform: 'common' },
  { id: 'vscode-14', category: 'VS Code', functionName: '移动行', description: '将当前行向上移动', keys: ['Alt', 'Up'], platform: 'common' },
  { id: 'vscode-15', category: 'VS Code', functionName: '复制行', description: '向下复制当前行', keys: ['Shift', 'Alt', 'Down'], platform: 'common' },
  { id: 'vscode-16', category: 'VS Code', functionName: '终端', description: '打开或关闭集成终端', keys: ['Ctrl', '`'], platform: 'common' },
  { id: 'vscode-17', category: 'VS Code', functionName: '新建终端', description: '创建新的终端实例', keys: ['Ctrl', 'Shift', '`'], platform: 'common' },
  { id: 'vscode-18', category: 'VS Code', functionName: '转到文件', description: '快速导航到文件中的符号', keys: ['Ctrl', 'Shift', 'O'], platform: 'common' },
  { id: 'vscode-19', category: 'VS Code', functionName: '显示问题', description: '打开问题面板查看错误和警告', keys: ['Ctrl', 'Shift', 'M'], platform: 'common' },
  { id: 'vscode-20', category: 'VS Code', functionName: 'Emmet展开', description: '展开 Emmet 缩写', keys: ['Tab'], platform: 'common' },
  { id: 'vscode-21', category: 'VS Code', functionName: '查找替换', description: '在当前文件中查找并替换', keys: ['Ctrl', 'H'], platform: 'common' },
  { id: 'vscode-22', category: 'VS Code', functionName: '撤销', description: '撤销上一步操作', keys: ['Ctrl', 'Z'], platform: 'common' },
  { id: 'vscode-23', category: 'VS Code', functionName: '重做', description: '重做被撤销的操作', keys: ['Ctrl', 'Shift', 'Z'], platform: 'common' },
  { id: 'vscode-24', category: 'VS Code', functionName: '保存全部', description: '保存所有打开的文件', keys: ['Ctrl', 'K', 'S'], platform: 'common' },
  { id: 'vscode-25', category: 'VS Code', functionName: 'Zen模式', description: '进入禅模式全屏编辑', keys: ['Ctrl', 'K', 'Z'], platform: 'common' },

  { id: 'chrome-1', category: 'Chrome', functionName: '新标签页', description: '打开一个新的浏览器标签页', keys: ['Ctrl', 'T'], platform: 'common' },
  { id: 'chrome-2', category: 'Chrome', functionName: '关闭标签页', description: '关闭当前标签页', keys: ['Ctrl', 'W'], platform: 'common' },
  { id: 'chrome-3', category: 'Chrome', functionName: '恢复标签页', description: '重新打开刚关闭的标签页', keys: ['Ctrl', 'Shift', 'T'], platform: 'common' },
  { id: 'chrome-4', category: 'Chrome', functionName: '下一个标签页', description: '切换到右侧的标签页', keys: ['Ctrl', 'Tab'], platform: 'common' },
  { id: 'chrome-5', category: 'Chrome', functionName: '上一个标签页', description: '切换到左侧的标签页', keys: ['Ctrl', 'Shift', 'Tab'], platform: 'common' },
  { id: 'chrome-6', category: 'Chrome', functionName: '地址栏', description: '聚焦到地址栏', keys: ['Ctrl', 'L'], platform: 'common' },
  { id: 'chrome-7', category: 'Chrome', functionName: '刷新', description: '刷新当前页面', keys: ['Ctrl', 'R'], platform: 'common' },
  { id: 'chrome-8', category: 'Chrome', functionName: '强制刷新', description: '强制刷新页面并清除缓存', keys: ['Ctrl', 'Shift', 'R'], platform: 'common' },
  { id: 'chrome-9', category: 'Chrome', functionName: '开发者工具', description: '打开或关闭开发者工具', keys: ['F12'], platform: 'common' },
  { id: 'chrome-10', category: 'Chrome', functionName: '无痕窗口', description: '打开新的无痕浏览窗口', keys: ['Ctrl', 'Shift', 'N'], platform: 'common' },
  { id: 'chrome-11', category: 'Chrome', functionName: '书签', description: '为当前页面添加书签', keys: ['Ctrl', 'D'], platform: 'common' },
  { id: 'chrome-12', category: 'Chrome', functionName: '历史记录', description: '打开历史记录页面', keys: ['Ctrl', 'H'], platform: 'common' },
  { id: 'chrome-13', category: 'Chrome', functionName: '下载内容', description: '打开下载内容页面', keys: ['Ctrl', 'J'], platform: 'common' },
  { id: 'chrome-14', category: 'Chrome', functionName: '查找', description: '在页面中查找内容', keys: ['Ctrl', 'F'], platform: 'common' },
  { id: 'chrome-15', category: 'Chrome', functionName: '全屏', description: '切换全屏模式', keys: ['F11'], platform: 'common' },
  { id: 'chrome-16', category: 'Chrome', functionName: '放大', description: '放大页面内容', keys: ['Ctrl', '+'], platform: 'common' },
  { id: 'chrome-17', category: 'Chrome', functionName: '缩小', description: '缩小页面内容', keys: ['Ctrl', '-'], platform: 'common' },
  { id: 'chrome-18', category: 'Chrome', functionName: '恢复缩放', description: '将页面缩放恢复为默认', keys: ['Ctrl', '0'], platform: 'common' },
  { id: 'chrome-19', category: 'Chrome', functionName: '另存为', description: '保存当前网页到本地', keys: ['Ctrl', 'S'], platform: 'common' },
  { id: 'chrome-20', category: 'Chrome', functionName: '打印', description: '打印当前网页', keys: ['Ctrl', 'P'], platform: 'common' },
  { id: 'chrome-21', category: 'Chrome', functionName: '查看源码', description: '查看页面源代码', keys: ['Ctrl', 'U'], platform: 'common' },
  { id: 'chrome-22', category: 'Chrome', functionName: '开发者控制台', description: '打开开发者工具控制台', keys: ['Ctrl', 'Shift', 'J'], platform: 'common' },
  { id: 'chrome-23', category: 'Chrome', functionName: '切换第1个标签', description: '切换到第1个标签页', keys: ['Ctrl', '1'], platform: 'common' },
  { id: 'chrome-24', category: 'Chrome', functionName: '切换到最后标签', description: '切换到最后一个标签页', keys: ['Ctrl', '9'], platform: 'common' },
  { id: 'chrome-25', category: 'Chrome', functionName: '清除浏览数据', description: '打开清除浏览数据对话框', keys: ['Ctrl', 'Shift', 'Delete'], platform: 'common' },

  { id: 'idea-1', category: 'IntelliJ IDEA', functionName: '查找类', description: '通过类名查找并打开类文件', keys: ['Ctrl', 'N'], platform: 'common' },
  { id: 'idea-2', category: 'IntelliJ IDEA', functionName: '查找文件', description: '通过文件名查找任意文件', keys: ['Ctrl', 'Shift', 'N'], platform: 'common' },
  { id: 'idea-3', category: 'IntelliJ IDEA', functionName: '查找符号', description: '查找任意符号（类、方法、变量等）', keys: ['Ctrl', 'Alt', 'Shift', 'N'], platform: 'common' },
  { id: 'idea-4', category: 'IntelliJ IDEA', functionName: '转到定义', description: '跳转到光标下符号的定义', keys: ['Ctrl', 'B'], platform: 'common' },
  { id: 'idea-5', category: 'IntelliJ IDEA', functionName: '实现方法', description: '查看接口或抽象类的实现', keys: ['Ctrl', 'Alt', 'B'], platform: 'common' },
  { id: 'idea-6', category: 'IntelliJ IDEA', functionName: '重构重命名', description: '安全地重命名符号', keys: ['Shift', 'F6'], platform: 'common' },
  { id: 'idea-7', category: 'IntelliJ IDEA', functionName: '提取变量', description: '将选中的表达式提取为变量', keys: ['Ctrl', 'Alt', 'V'], platform: 'common' },
  { id: 'idea-8', category: 'IntelliJ IDEA', functionName: '提取方法', description: '将选中的代码提取为方法', keys: ['Ctrl', 'Alt', 'M'], platform: 'common' },
  { id: 'idea-9', category: 'IntelliJ IDEA', functionName: '智能补全', description: '基于上下文的智能代码补全', keys: ['Ctrl', 'Shift', 'Space'], platform: 'common' },
  { id: 'idea-10', category: 'IntelliJ IDEA', functionName: '快速修复', description: '显示当前问题的快速修复建议', keys: ['Alt', 'Enter'], platform: 'common' },
  { id: 'idea-11', category: 'IntelliJ IDEA', functionName: '格式化代码', description: '格式化当前文件或选中的代码', keys: ['Ctrl', 'Alt', 'L'], platform: 'common' },
  { id: 'idea-12', category: 'IntelliJ IDEA', functionName: '优化导入', description: '自动优化并整理 import 语句', keys: ['Ctrl', 'Alt', 'O'], platform: 'common' },
  { id: 'idea-13', category: 'IntelliJ IDEA', functionName: 'Surround With', description: '用 if、try-catch 等包裹选中的代码', keys: ['Ctrl', 'Alt', 'T'], platform: 'common' },
  { id: 'idea-14', category: 'IntelliJ IDEA', functionName: '生成代码', description: '生成 getter、setter、构造器等代码', keys: ['Alt', 'Insert'], platform: 'common' },
  { id: 'idea-15', category: 'IntelliJ IDEA', functionName: '运行', description: '运行当前配置', keys: ['Shift', 'F10'], platform: 'common' },
  { id: 'idea-16', category: 'IntelliJ IDEA', functionName: '调试', description: '以调试模式运行当前配置', keys: ['Shift', 'F9'], platform: 'common' },
  { id: 'idea-17', category: 'IntelliJ IDEA', functionName: '单步跳过', description: '执行当前行并进入下一行', keys: ['F8'], platform: 'common' },
  { id: 'idea-18', category: 'IntelliJ IDEA', functionName: '单步进入', description: '进入当前行调用的方法内部', keys: ['F7'], platform: 'common' },
  { id: 'idea-19', category: 'IntelliJ IDEA', functionName: '注释代码', description: '注释或取消注释当前行或选中代码', keys: ['Ctrl', '/'], platform: 'common' },
  { id: 'idea-20', category: 'IntelliJ IDEA', functionName: '最近文件', description: '显示最近打开的文件列表', keys: ['Ctrl', 'E'], platform: 'common' },
  { id: 'idea-21', category: 'IntelliJ IDEA', functionName: '扩展选择', description: '扩大当前选中的代码范围', keys: ['Ctrl', 'W'], platform: 'common' },
  { id: 'idea-22', category: 'IntelliJ IDEA', functionName: '缩小选择', description: '缩小当前选中的代码范围', keys: ['Ctrl', 'Shift', 'W'], platform: 'common' },
  { id: 'idea-23', category: 'IntelliJ IDEA', functionName: '查找动作', description: '通过名称查找并执行动作', keys: ['Ctrl', 'Shift', 'A'], platform: 'common' },
  { id: 'idea-24', category: 'IntelliJ IDEA', functionName: '文件结构', description: '弹出当前文件结构（类/方法列表）', keys: ['Ctrl', 'F12'], platform: 'common' },
  { id: 'idea-25', category: 'IntelliJ IDEA', functionName: '复制路径', description: '复制当前文件的完整路径', keys: ['Ctrl', 'Shift', 'C'], platform: 'common' },
  { id: 'idea-26', category: 'IntelliJ IDEA', functionName: '查找用法', description: '查找符号在项目中的所有使用位置', keys: ['Alt', 'F7'], platform: 'common' },
  { id: 'idea-27', category: 'IntelliJ IDEA', functionName: '全局搜索', description: 'Search Everywhere 全局搜索一切', keys: ['Shift', 'Shift'], platform: 'common' },
  { id: 'idea-28', category: 'IntelliJ IDEA', functionName: '补全语句', description: '补全当前语句（自动加分号/括号）', keys: ['Ctrl', 'Shift', 'Enter'], platform: 'common' },
  { id: 'idea-29', category: 'IntelliJ IDEA', functionName: '下方新行', description: '从当前行任意位置在下方开始新行', keys: ['Shift', 'Enter'], platform: 'common' },
  { id: 'idea-30', category: 'IntelliJ IDEA', functionName: '最大化编辑器', description: '切换编辑器最大化（隐藏工具窗口）', keys: ['Ctrl', 'Shift', 'F12'], platform: 'common' },

  // Claude Code CLI 快捷键
  { id: 'claude-code-1', category: 'Claude Code CLI', functionName: '中断响应', description: '打断 Claude 当前正在生成的回复或工具调用', keys: ['Esc'], platform: 'common' },
  { id: 'claude-code-2', category: 'Claude Code CLI', functionName: '退出会话', description: '退出 Claude Code 命令行（也可输入 /exit）', keys: ['Ctrl', 'C'], platform: 'common' },
  { id: 'claude-code-3', category: 'Claude Code CLI', functionName: '退出 / EOF', description: '在空输入时退出会话', keys: ['Ctrl', 'D'], platform: 'common' },
  { id: 'claude-code-4', category: 'Claude Code CLI', functionName: '清屏', description: '清除终端屏幕显示（不影响会话历史）', keys: ['Ctrl', 'L'], platform: 'common' },
  { id: 'claude-code-5', category: 'Claude Code CLI', functionName: '编辑上一条消息', description: '双击 Esc 跳回并编辑上一条用户消息', keys: ['Esc', 'Esc'], platform: 'common' },
  { id: 'claude-code-6', category: 'Claude Code CLI', functionName: '切换模式', description: '在默认 / 自动接受 / 计划模式之间循环切换', keys: ['Shift', 'Tab'], platform: 'common' },
  { id: 'claude-code-7', category: 'Claude Code CLI', functionName: '切换详细输出', description: '切换详细模式，展开/折叠工具调用细节', keys: ['Ctrl', 'R'], platform: 'common' },
  { id: 'claude-code-8', category: 'Claude Code CLI', functionName: '撤销编辑', description: '撤销输入框中的上一步编辑', keys: ['Ctrl', '_'], platform: 'common' },
  { id: 'claude-code-9', category: 'Claude Code CLI', functionName: '上一条历史', description: '浏览输入历史中的上一条命令', keys: ['Up'], platform: 'common' },
  { id: 'claude-code-10', category: 'Claude Code CLI', functionName: '下一条历史', description: '浏览输入历史中的下一条命令', keys: ['Down'], platform: 'common' },
  { id: 'claude-code-11', category: 'Claude Code CLI', functionName: '多行换行', description: '在输入框内插入新行（可使用反斜杠+回车）', keys: ['Shift', 'Enter'], platform: 'common' },
  { id: 'claude-code-12', category: 'Claude Code CLI', functionName: '提交消息', description: '提交当前输入的消息给 Claude', keys: ['Enter'], platform: 'common' },
  { id: 'claude-code-13', category: 'Claude Code CLI', functionName: '自动补全', description: '补全文件路径、斜杠命令或 @ 引用', keys: ['Tab'], platform: 'common' },
  { id: 'claude-code-14', category: 'Claude Code CLI', functionName: '斜杠命令', description: '触发斜杠命令菜单（如 /help、/clear、/model）', keys: ['/'], platform: 'common' },
  { id: 'claude-code-15', category: 'Claude Code CLI', functionName: '引用文件', description: '通过 @ 引用项目中的文件路径', keys: ['@'], platform: 'common' },
  { id: 'claude-code-16', category: 'Claude Code CLI', functionName: '运行 Bash', description: '以 ! 前缀直接运行 shell 命令', keys: ['!'], platform: 'common' },
  { id: 'claude-code-17', category: 'Claude Code CLI', functionName: '添加到记忆', description: '以 # 前缀将内容追加到 CLAUDE.md 记忆', keys: ['#'], platform: 'common' },
  { id: 'claude-code-18', category: 'Claude Code CLI', functionName: '粘贴图片', description: '在支持的终端中粘贴剪贴板里的图片', keys: ['Ctrl', 'V'], platform: 'common' },
  { id: 'claude-code-19', category: 'Claude Code CLI', functionName: '光标移到行首', description: '将输入框光标移动到行首', keys: ['Ctrl', 'A'], platform: 'common' },
  { id: 'claude-code-20', category: 'Claude Code CLI', functionName: '光标移到行尾', description: '将输入框光标移动到行尾', keys: ['Ctrl', 'E'], platform: 'common' },
  { id: 'claude-code-21', category: 'Claude Code CLI', functionName: '删除到行首', description: '删除光标至行首之间的字符', keys: ['Ctrl', 'U'], platform: 'common' },
  { id: 'claude-code-22', category: 'Claude Code CLI', functionName: '删除到行尾', description: '删除光标至行尾之间的字符', keys: ['Ctrl', 'K'], platform: 'common' },
  { id: 'claude-code-23', category: 'Claude Code CLI', functionName: '向前删除单词', description: '删除光标前一个单词', keys: ['Ctrl', 'W'], platform: 'common' },
  { id: 'claude-code-24', category: 'Claude Code CLI', functionName: '向后删除单词', description: '删除光标后一个单词', keys: ['Alt', 'D'], platform: 'common' },

  // Photoshop 快捷键
  { id: 'ps-1', category: 'Photoshop', functionName: '新建', description: '创建新的图像文档', keys: ['Ctrl', 'N'], platform: 'common' },
  { id: 'ps-2', category: 'Photoshop', functionName: '打开', description: '打开已有的图像文件', keys: ['Ctrl', 'O'], platform: 'common' },
  { id: 'ps-3', category: 'Photoshop', functionName: '保存', description: '保存当前文档', keys: ['Ctrl', 'S'], platform: 'common' },
  { id: 'ps-4', category: 'Photoshop', functionName: '另存为', description: '将文档另存为新文件', keys: ['Ctrl', 'Shift', 'S'], platform: 'common' },
  { id: 'ps-5', category: 'Photoshop', functionName: '撤销', description: '撤销上一步操作', keys: ['Ctrl', 'Z'], platform: 'common' },
  { id: 'ps-6', category: 'Photoshop', functionName: '重做', description: '重做被撤销的操作', keys: ['Ctrl', 'Shift', 'Z'], platform: 'common' },
  { id: 'ps-7', category: 'Photoshop', functionName: '剪切', description: '剪切选区内容到剪贴板', keys: ['Ctrl', 'X'], platform: 'common' },
  { id: 'ps-8', category: 'Photoshop', functionName: '复制', description: '复制选区内容到剪贴板', keys: ['Ctrl', 'C'], platform: 'common' },
  { id: 'ps-9', category: 'Photoshop', functionName: '粘贴', description: '粘贴剪贴板内容', keys: ['Ctrl', 'V'], platform: 'common' },
  { id: 'ps-10', category: 'Photoshop', functionName: '自由变换', description: '对图层进行自由变换', keys: ['Ctrl', 'T'], platform: 'common' },
  { id: 'ps-11', category: 'Photoshop', functionName: '取消选区', description: '取消当前的选区', keys: ['Ctrl', 'D'], platform: 'common' },
  { id: 'ps-12', category: 'Photoshop', functionName: '反向选择', description: '反选当前选区', keys: ['Ctrl', 'Shift', 'I'], platform: 'common' },
  { id: 'ps-13', category: 'Photoshop', functionName: '全选', description: '选中整个画布', keys: ['Ctrl', 'A'], platform: 'common' },
  { id: 'ps-14', category: 'Photoshop', functionName: '羽化', description: '对选区边缘进行羽化处理', keys: ['Shift', 'F6'], platform: 'common' },
  { id: 'ps-15', category: 'Photoshop', functionName: '填充前景色', description: '用前景色填充选区或图层', keys: ['Alt', 'Delete'], platform: 'common' },
  { id: 'ps-16', category: 'Photoshop', functionName: '填充背景色', description: '用背景色填充选区或图层', keys: ['Ctrl', 'Delete'], platform: 'common' },
  { id: 'ps-17', category: 'Photoshop', functionName: '色阶', description: '打开色阶调整对话框', keys: ['Ctrl', 'L'], platform: 'common' },
  { id: 'ps-18', category: 'Photoshop', functionName: '曲线', description: '打开曲线调整对话框', keys: ['Ctrl', 'M'], platform: 'common' },
  { id: 'ps-19', category: 'Photoshop', functionName: '色相/饱和度', description: '打开色相饱和度调整', keys: ['Ctrl', 'U'], platform: 'common' },
  { id: 'ps-20', category: 'Photoshop', functionName: '色彩平衡', description: '打开色彩平衡调整', keys: ['Ctrl', 'B'], platform: 'common' },
  { id: 'ps-21', category: 'Photoshop', functionName: '液化', description: '打开液化滤镜对话框', keys: ['Ctrl', 'Shift', 'X'], platform: 'common' },
  { id: 'ps-22', category: 'Photoshop', functionName: '放大画布', description: '放大显示画布', keys: ['Ctrl', '+'], platform: 'common' },
  { id: 'ps-23', category: 'Photoshop', functionName: '缩小画布', description: '缩小显示画布', keys: ['Ctrl', '-'], platform: 'common' },
  { id: 'ps-24', category: 'Photoshop', functionName: '实际像素', description: '以100%比例显示图像', keys: ['Ctrl', '1'], platform: 'common' },
  { id: 'ps-25', category: 'Photoshop', functionName: '抓手工具', description: '临时切换到抓手工具移动画布', keys: ['Space'], platform: 'common' },
  { id: 'ps-26', category: 'Photoshop', functionName: '移动工具', description: '切换到移动工具', keys: ['V'], platform: 'common' },
  { id: 'ps-27', category: 'Photoshop', functionName: '选框工具', description: '切换到矩形选框工具', keys: ['M'], platform: 'common' },
  { id: 'ps-28', category: 'Photoshop', functionName: '画笔工具', description: '切换到画笔工具', keys: ['B'], platform: 'common' },
  { id: 'ps-29', category: 'Photoshop', functionName: '橡皮擦工具', description: '切换到橡皮擦工具', keys: ['E'], platform: 'common' },
  { id: 'ps-30', category: 'Photoshop', functionName: '撤销多步', description: '连续撤销多步操作', keys: ['Ctrl', 'Alt', 'Z'], platform: 'common' },

  // Vim 快捷键
  { id: 'vim-1', category: 'Vim', functionName: '返回 normal 模式', description: '从插入/可视模式返回 normal 模式', keys: ['Esc'], platform: 'common' },
  { id: 'vim-2', category: 'Vim', functionName: '插入模式', description: '在光标处进入插入模式', keys: ['I'], platform: 'common' },
  { id: 'vim-3', category: 'Vim', functionName: '光标后插入', description: '在光标后进入插入模式', keys: ['A'], platform: 'common' },
  { id: 'vim-4', category: 'Vim', functionName: '下方新行', description: '在光标下方插入新行并进入插入模式', keys: ['O'], platform: 'common' },
  { id: 'vim-5', category: 'Vim', functionName: '可视模式', description: '进入字符可视模式', keys: ['V'], platform: 'common' },
  { id: 'vim-6', category: 'Vim', functionName: '粘贴', description: '在光标后粘贴剪贴板内容', keys: ['P'], platform: 'common' },
  { id: 'vim-7', category: 'Vim', functionName: '撤销', description: '撤销上一步操作', keys: ['U'], platform: 'common' },
  { id: 'vim-8', category: 'Vim', functionName: '删除字符', description: '删除光标处字符', keys: ['X'], platform: 'common' },
  { id: 'vim-9', category: 'Vim', functionName: '替换字符', description: '替换光标处单个字符', keys: ['R'], platform: 'common' },
  { id: 'vim-10', category: 'Vim', functionName: '重复修改', description: '重复上次修改操作', keys: ['.'], platform: 'common' },
  { id: 'vim-11', category: 'Vim', functionName: '左移', description: '光标向左移动一个字符', keys: ['H'], platform: 'common' },
  { id: 'vim-12', category: 'Vim', functionName: '下移', description: '光标向下移动一行', keys: ['J'], platform: 'common' },
  { id: 'vim-13', category: 'Vim', functionName: '上移', description: '光标向上移动一行', keys: ['K'], platform: 'common' },
  { id: 'vim-14', category: 'Vim', functionName: '右移', description: '光标向右移动一个字符', keys: ['L'], platform: 'common' },
  { id: 'vim-15', category: 'Vim', functionName: '下一个单词', description: '光标跳到下一个单词开头', keys: ['W'], platform: 'common' },
  { id: 'vim-16', category: 'Vim', functionName: '上一个单词', description: '光标跳到上一个单词开头', keys: ['B'], platform: 'common' },
  { id: 'vim-17', category: 'Vim', functionName: '单词尾部', description: '光标跳到当前单词尾部', keys: ['E'], platform: 'common' },
  { id: 'vim-18', category: 'Vim', functionName: '下一个搜索', description: '跳到下一个搜索结果', keys: ['N'], platform: 'common' },
  { id: 'vim-19', category: 'Vim', functionName: '重复搜索', description: '重复上次字符搜索', keys: [';'], platform: 'common' },
  { id: 'vim-20', category: 'Vim', functionName: '反向搜索', description: '反向重复上次字符搜索', keys: [','], platform: 'common' },
  { id: 'vim-21', category: 'Vim', functionName: '行首', description: '光标跳到行首', keys: ['0'], platform: 'common' },
  { id: 'vim-22', category: 'Vim', functionName: '自动缩进', description: '对选区或行自动缩进', keys: ['='], platform: 'common' },
  { id: 'vim-23', category: 'Vim', functionName: '搜索', description: '进入搜索模式', keys: ['/'], platform: 'common' },
  { id: 'vim-24', category: 'Vim', functionName: '重做', description: '重做被撤销的操作', keys: ['Ctrl', 'R'], platform: 'common' },
  { id: 'vim-25', category: 'Vim', functionName: '跳到文件尾', description: '光标跳到文件最后一行', keys: ['G'], platform: 'common' },

  // Illustrator 快捷键
  { id: 'ai-1', category: 'Illustrator', functionName: '选择工具', description: '切换到选择工具', keys: ['V'], platform: 'common' },
  { id: 'ai-2', category: 'Illustrator', functionName: '直接选择工具', description: '切换到直接选择工具', keys: ['A'], platform: 'common' },
  { id: 'ai-3', category: 'Illustrator', functionName: '矩形工具', description: '切换到矩形工具', keys: ['M'], platform: 'common' },
  { id: 'ai-4', category: 'Illustrator', functionName: '椭圆工具', description: '切换到椭圆工具', keys: ['L'], platform: 'common' },
  { id: 'ai-5', category: 'Illustrator', functionName: '钢笔工具', description: '切换到钢笔工具', keys: ['P'], platform: 'common' },
  { id: 'ai-6', category: 'Illustrator', functionName: '文字工具', description: '切换到文字工具', keys: ['T'], platform: 'common' },
  { id: 'ai-7', category: 'Illustrator', functionName: '吸管工具', description: '切换到吸管工具吸取颜色', keys: ['I'], platform: 'common' },
  { id: 'ai-8', category: 'Illustrator', functionName: '新建', description: '新建文档', keys: ['Ctrl', 'N'], platform: 'common' },
  { id: 'ai-9', category: 'Illustrator', functionName: '打开', description: '打开已有文件', keys: ['Ctrl', 'O'], platform: 'common' },
  { id: 'ai-10', category: 'Illustrator', functionName: '保存', description: '保存当前文档', keys: ['Ctrl', 'S'], platform: 'common' },
  { id: 'ai-11', category: 'Illustrator', functionName: '撤销', description: '撤销上一步操作', keys: ['Ctrl', 'Z'], platform: 'common' },
  { id: 'ai-12', category: 'Illustrator', functionName: '重做', description: '重做被撤销的操作', keys: ['Ctrl', 'Shift', 'Z'], platform: 'common' },
  { id: 'ai-13', category: 'Illustrator', functionName: '复制', description: '复制选中对象到剪贴板', keys: ['Ctrl', 'C'], platform: 'common' },
  { id: 'ai-14', category: 'Illustrator', functionName: '粘贴', description: '粘贴剪贴板内容', keys: ['Ctrl', 'V'], platform: 'common' },
  { id: 'ai-15', category: 'Illustrator', functionName: '原位粘贴', description: '在原始位置粘贴对象', keys: ['Ctrl', 'Shift', 'V'], platform: 'common' },
  { id: 'ai-16', category: 'Illustrator', functionName: '编组', description: '将选中对象编组', keys: ['Ctrl', 'G'], platform: 'common' },
  { id: 'ai-17', category: 'Illustrator', functionName: '取消编组', description: '取消选中对象的编组', keys: ['Ctrl', 'Shift', 'G'], platform: 'common' },
  { id: 'ai-18', category: 'Illustrator', functionName: '锁定', description: '锁定所选对象', keys: ['Ctrl', '2'], platform: 'common' },
  { id: 'ai-19', category: 'Illustrator', functionName: '再次变换', description: '重复上一次变换操作', keys: ['Ctrl', 'D'], platform: 'common' },
  { id: 'ai-20', category: 'Illustrator', functionName: '轮廓模式', description: '切换轮廓/预览显示模式', keys: ['Ctrl', 'Y'], platform: 'common' },
  { id: 'ai-21', category: 'Illustrator', functionName: '建立剪贴蒙版', description: '用上层对象建立剪贴蒙版', keys: ['Ctrl', '7'], platform: 'common' },
  { id: 'ai-22', category: 'Illustrator', functionName: '创建轮廓', description: '将文字转换为可编辑路径', keys: ['Ctrl', 'Shift', 'O'], platform: 'common' },
  { id: 'ai-23', category: 'Illustrator', functionName: '置于顶层', description: '将选中对象移到最上层', keys: ['Ctrl', 'Shift', ']'], platform: 'common' },
  { id: 'ai-24', category: 'Illustrator', functionName: '适合窗口', description: '将画面缩放至适合窗口大小', keys: ['Ctrl', '0'], platform: 'common' },
  { id: 'ai-25', category: 'Illustrator', functionName: '切换填充/描边', description: '切换填充和描边的编辑状态', keys: ['X'], platform: 'common' },

  // CAD 快捷键
  { id: 'cad-1', category: 'CAD', functionName: '直线', description: '绘制直线', keys: ['L'], platform: 'common' },
  { id: 'cad-2', category: 'CAD', functionName: '圆', description: '绘制圆', keys: ['C'], platform: 'common' },
  { id: 'cad-3', category: 'CAD', functionName: '矩形', description: '绘制矩形', keys: ['REC'], platform: 'common' },
  { id: 'cad-4', category: 'CAD', functionName: '多边形', description: '绘制正多边形', keys: ['POL'], platform: 'common' },
  { id: 'cad-5', category: 'CAD', functionName: '移动', description: '移动选中对象', keys: ['M'], platform: 'common' },
  { id: 'cad-6', category: 'CAD', functionName: '复制', description: '复制选中对象', keys: ['CO'], platform: 'common' },
  { id: 'cad-7', category: 'CAD', functionName: '旋转', description: '旋转选中对象', keys: ['RO'], platform: 'common' },
  { id: 'cad-8', category: 'CAD', functionName: '缩放', description: '缩放选中对象', keys: ['SC'], platform: 'common' },
  { id: 'cad-9', category: 'CAD', functionName: '镜像', description: '镜像复制选中对象', keys: ['MI'], platform: 'common' },
  { id: 'cad-10', category: 'CAD', functionName: '修剪', description: '修剪对象到边界', keys: ['TR'], platform: 'common' },
  { id: 'cad-11', category: 'CAD', functionName: '延伸', description: '延伸对象到边界', keys: ['EX'], platform: 'common' },
  { id: 'cad-12', category: 'CAD', functionName: '偏移', description: '创建等距偏移对象', keys: ['O'], platform: 'common' },
  { id: 'cad-13', category: 'CAD', functionName: '阵列', description: '创建对象阵列', keys: ['AR'], platform: 'common' },
  { id: 'cad-14', category: 'CAD', functionName: '拉伸', description: '拉伸对象', keys: ['S'], platform: 'common' },
  { id: 'cad-15', category: 'CAD', functionName: '倒角', description: '为对象添加倒角', keys: ['CHA'], platform: 'common' },
  { id: 'cad-16', category: 'CAD', functionName: '圆角', description: '为对象添加圆角', keys: ['F'], platform: 'common' },
  { id: 'cad-17', category: 'CAD', functionName: '打断', description: '在两点之间打断对象', keys: ['BR'], platform: 'common' },
  { id: 'cad-18', category: 'CAD', functionName: '删除', description: '删除选中对象', keys: ['E'], platform: 'common' },
  { id: 'cad-19', category: 'CAD', functionName: '撤销', description: '撤销上一步操作', keys: ['Ctrl', 'Z'], platform: 'common' },
  { id: 'cad-20', category: 'CAD', functionName: '重做', description: '重做被撤销的操作', keys: ['Ctrl', 'Y'], platform: 'common' },
  { id: 'cad-21', category: 'CAD', functionName: '特性匹配', description: '将源对象特性复制到目标对象', keys: ['MA'], platform: 'common' },
  { id: 'cad-22', category: 'CAD', functionName: '全选', description: '选中全部对象', keys: ['Ctrl', 'A'], platform: 'common' },
  { id: 'cad-23', category: 'CAD', functionName: '保存', description: '保存当前图纸', keys: ['Ctrl', 'S'], platform: 'common' },
  { id: 'cad-24', category: 'CAD', functionName: '正交模式', description: '开启/关闭正交模式', keys: ['F8'], platform: 'common' },
  { id: 'cad-25', category: 'CAD', functionName: '对象捕捉', description: '开启/关闭对象捕捉', keys: ['F3'], platform: 'common' },

  // Obsidian 快捷键
  { id: 'obsidian-1', category: 'Obsidian', functionName: '命令面板', description: '打开命令面板，快速执行命令', keys: ['Ctrl', 'P'], platform: 'common' },
  { id: 'obsidian-2', category: 'Obsidian', functionName: '快速打开', description: '快速打开文件或跳转到标题', keys: ['Ctrl', 'O'], platform: 'common' },
  { id: 'obsidian-3', category: 'Obsidian', functionName: '新建笔记', description: '创建新的笔记文件', keys: ['Ctrl', 'N'], platform: 'common' },
  { id: 'obsidian-4', category: 'Obsidian', functionName: '保存文件', description: '保存当前笔记', keys: ['Ctrl', 'S'], platform: 'common' },
  { id: 'obsidian-5', category: 'Obsidian', functionName: '关闭当前标签', description: '关闭当前打开的标签页', keys: ['Ctrl', 'W'], platform: 'common' },
  { id: 'obsidian-6', category: 'Obsidian', functionName: '删除当前文件', description: '删除当前笔记文件', keys: ['Delete'], platform: 'common' },
  { id: 'obsidian-7', category: 'Obsidian', functionName: '搜索', description: '在所有文件中搜索内容', keys: ['Ctrl', 'Shift', 'F'], platform: 'common' },
  { id: 'obsidian-8', category: 'Obsidian', functionName: '替换', description: '在当前文件中查找替换', keys: ['Ctrl', 'H'], platform: 'common' },
  { id: 'obsidian-9', category: 'Obsidian', functionName: '切换编辑/预览', description: '在编辑模式和预览模式间切换', keys: ['Ctrl', 'E'], platform: 'common' },
  { id: 'obsidian-10', category: 'Obsidian', functionName: '切换侧边栏', description: '显示或隐藏左侧边栏', keys: ['Ctrl', 'B'], platform: 'common' },
  { id: 'obsidian-11', category: 'Obsidian', functionName: '切换右侧边栏', description: '显示或隐藏右侧边栏', keys: ['Ctrl', 'Shift', 'R'], platform: 'common' },
  { id: 'obsidian-12', category: 'Obsidian', functionName: '新建标签页', description: '新建一个标签页', keys: ['Ctrl', 'T'], platform: 'common' },
  { id: 'obsidian-13', category: 'Obsidian', functionName: '切换到上一个标签', description: '切换到左侧标签页', keys: ['Ctrl', 'Shift', 'Tab'], platform: 'common' },
  { id: 'obsidian-14', category: 'Obsidian', functionName: '切换到下一个标签', description: '切换到右侧标签页', keys: ['Ctrl', 'Tab'], platform: 'common' },
  { id: 'obsidian-15', category: 'Obsidian', functionName: '分割面板', description: '将当前面板向右分割', keys: ['Ctrl', '\\'], platform: 'common' },
  { id: 'obsidian-16', category: 'Obsidian', functionName: '撤销', description: '撤销上一步操作', keys: ['Ctrl', 'Z'], platform: 'common' },
  { id: 'obsidian-17', category: 'Obsidian', functionName: '重做', description: '重做被撤销的操作', keys: ['Ctrl', 'Shift', 'Z'], platform: 'common' },
  { id: 'obsidian-18', category: 'Obsidian', functionName: '复制', description: '复制选中的内容', keys: ['Ctrl', 'C'], platform: 'common' },
  { id: 'obsidian-19', category: 'Obsidian', functionName: '粘贴', description: '粘贴剪贴板内容', keys: ['Ctrl', 'V'], platform: 'common' },
  { id: 'obsidian-20', category: 'Obsidian', functionName: '剪切', description: '剪切选中的内容', keys: ['Ctrl', 'X'], platform: 'common' },
  { id: 'obsidian-21', category: 'Obsidian', functionName: '全选', description: '选中所有内容', keys: ['Ctrl', 'A'], platform: 'common' },
  { id: 'obsidian-22', category: 'Obsidian', functionName: '加粗', description: '将选中文本加粗', keys: ['Ctrl', 'B'], platform: 'common' },
  { id: 'obsidian-23', category: 'Obsidian', functionName: '斜体', description: '将选中文本设为斜体', keys: ['Ctrl', 'I'], platform: 'common' },
  { id: 'obsidian-24', category: 'Obsidian', functionName: '插入链接', description: '插入或编辑链接', keys: ['Ctrl', 'K'], platform: 'common' },
  { id: 'obsidian-25', category: 'Obsidian', functionName: '插入代码块', description: '插入代码块', keys: ['Ctrl', 'Shift', 'C'], platform: 'common' },
  { id: 'obsidian-26', category: 'Obsidian', functionName: '切换复选框', description: '切换任务列表复选框状态', keys: ['Ctrl', 'Enter'], platform: 'common' },
  { id: 'obsidian-27', category: 'Obsidian', functionName: '向上移动行', description: '将当前行向上移动', keys: ['Alt', 'Up'], platform: 'common' },
  { id: 'obsidian-28', category: 'Obsidian', functionName: '向下移动行', description: '将当前行向下移动', keys: ['Alt', 'Down'], platform: 'common' },
  { id: 'obsidian-29', category: 'Obsidian', functionName: '折叠', description: '折叠当前标题或列表', keys: ['Ctrl', 'Shift', '['], platform: 'common' },
  { id: 'obsidian-30', category: 'Obsidian', functionName: '展开', description: '展开当前标题或列表', keys: ['Ctrl', 'Shift', ']'], platform: 'common' },

  // Word 快捷键
  { id: 'word-1', category: 'Word', functionName: '新建文档', description: '创建新的Word文档', keys: ['Ctrl', 'N'], platform: 'common' },
  { id: 'word-2', category: 'Word', functionName: '打开文档', description: '打开已有文档', keys: ['Ctrl', 'O'], platform: 'common' },
  { id: 'word-3', category: 'Word', functionName: '保存', description: '保存当前文档', keys: ['Ctrl', 'S'], platform: 'common' },
  { id: 'word-4', category: 'Word', functionName: '另存为', description: '将文档另存为新文件', keys: ['F12'], platform: 'common' },
  { id: 'word-5', category: 'Word', functionName: '打印', description: '打开打印对话框', keys: ['Ctrl', 'P'], platform: 'common' },
  { id: 'word-6', category: 'Word', functionName: '关闭文档', description: '关闭当前文档', keys: ['Ctrl', 'W'], platform: 'common' },
  { id: 'word-7', category: 'Word', functionName: '撤销', description: '撤销上一步操作', keys: ['Ctrl', 'Z'], platform: 'common' },
  { id: 'word-8', category: 'Word', functionName: '重做', description: '重做被撤销的操作', keys: ['Ctrl', 'Y'], platform: 'common' },
  { id: 'word-9', category: 'Word', functionName: '复制', description: '复制选中的内容', keys: ['Ctrl', 'C'], platform: 'common' },
  { id: 'word-10', category: 'Word', functionName: '粘贴', description: '粘贴剪贴板内容', keys: ['Ctrl', 'V'], platform: 'common' },
  { id: 'word-11', category: 'Word', functionName: '加粗', description: '将选中文本加粗', keys: ['Ctrl', 'B'], platform: 'common' },
  { id: 'word-12', category: 'Word', functionName: '斜体', description: '将选中文本设为斜体', keys: ['Ctrl', 'I'], platform: 'common' },
  { id: 'word-13', category: 'Word', functionName: '下划线', description: '为选中文本添加下划线', keys: ['Ctrl', 'U'], platform: 'common' },
  { id: 'word-14', category: 'Word', functionName: '居中对齐', description: '将段落居中对齐', keys: ['Ctrl', 'E'], platform: 'common' },
  { id: 'word-15', category: 'Word', functionName: '左对齐', description: '将段落左对齐', keys: ['Ctrl', 'L'], platform: 'common' },
  { id: 'word-16', category: 'Word', functionName: '右对齐', description: '将段落右对齐', keys: ['Ctrl', 'R'], platform: 'common' },
  { id: 'word-17', category: 'Word', functionName: '两端对齐', description: '将段落两端对齐', keys: ['Ctrl', 'J'], platform: 'common' },
  { id: 'word-18', category: 'Word', functionName: '全选', description: '选中整个文档内容', keys: ['Ctrl', 'A'], platform: 'common' },
  { id: 'word-19', category: 'Word', functionName: '查找', description: '在文档中查找内容', keys: ['Ctrl', 'F'], platform: 'common' },
  { id: 'word-20', category: 'Word', functionName: '替换', description: '查找并替换文本', keys: ['Ctrl', 'H'], platform: 'common' },
  { id: 'word-21', category: 'Word', functionName: '插入超链接', description: '插入或编辑超链接', keys: ['Ctrl', 'K'], platform: 'common' },
  { id: 'word-22', category: 'Word', functionName: '插入分页符', description: '在当前位置插入分页符', keys: ['Ctrl', 'Enter'], platform: 'common' },
  { id: 'word-23', category: 'Word', functionName: '字体对话框', description: '打开字体设置对话框', keys: ['Ctrl', 'D'], platform: 'common' },
  { id: 'word-24', category: 'Word', functionName: '字数统计', description: '打开字数统计对话框', keys: ['Ctrl', 'Shift', 'G'], platform: 'common' },
  { id: 'word-25', category: 'Word', functionName: '修订模式', description: '开启或关闭修订模式', keys: ['Ctrl', 'Shift', 'E'], platform: 'common' },

  // Excel 快捷键
  { id: 'excel-1', category: 'Excel', functionName: '新建工作簿', description: '创建新的Excel工作簿', keys: ['Ctrl', 'N'], platform: 'common' },
  { id: 'excel-2', category: 'Excel', functionName: '打开工作簿', description: '打开已有工作簿', keys: ['Ctrl', 'O'], platform: 'common' },
  { id: 'excel-3', category: 'Excel', functionName: '保存', description: '保存当前工作簿', keys: ['Ctrl', 'S'], platform: 'common' },
  { id: 'excel-4', category: 'Excel', functionName: '撤销', description: '撤销上一步操作', keys: ['Ctrl', 'Z'], platform: 'common' },
  { id: 'excel-5', category: 'Excel', functionName: '重做', description: '重做被撤销的操作', keys: ['Ctrl', 'Y'], platform: 'common' },
  { id: 'excel-6', category: 'Excel', functionName: '复制', description: '复制选中的单元格', keys: ['Ctrl', 'C'], platform: 'common' },
  { id: 'excel-7', category: 'Excel', functionName: '粘贴', description: '粘贴剪贴板内容', keys: ['Ctrl', 'V'], platform: 'common' },
  { id: 'excel-8', category: 'Excel', functionName: '全选', description: '选中整个工作表', keys: ['Ctrl', 'A'], platform: 'common' },
  { id: 'excel-9', category: 'Excel', functionName: '查找', description: '在工作表中查找内容', keys: ['Ctrl', 'F'], platform: 'common' },
  { id: 'excel-10', category: 'Excel', functionName: '替换', description: '查找并替换内容', keys: ['Ctrl', 'H'], platform: 'common' },
  { id: 'excel-11', category: 'Excel', functionName: '自动求和', description: '对选中单元格自动求和', keys: ['Alt', '='], platform: 'common' },
  { id: 'excel-12', category: 'Excel', functionName: '编辑单元格', description: '编辑选中的单元格', keys: ['F2'], platform: 'common' },
  { id: 'excel-13', category: 'Excel', functionName: '绝对引用', description: '切换单元格引用方式', keys: ['F4'], platform: 'common' },
  { id: 'excel-14', category: 'Excel', functionName: '填充向下', description: '向下填充内容', keys: ['Ctrl', 'D'], platform: 'common' },
  { id: 'excel-15', category: 'Excel', functionName: '填充向右', description: '向右填充内容', keys: ['Ctrl', 'R'], platform: 'common' },
  { id: 'excel-16', category: 'Excel', functionName: '插入新工作表', description: '插入新的工作表', keys: ['Shift', 'F11'], platform: 'common' },
  { id: 'excel-17', category: 'Excel', functionName: '切换到下一个工作表', description: '切换到右侧工作表', keys: ['Ctrl', 'PageDown'], platform: 'common' },
  { id: 'excel-18', category: 'Excel', functionName: '切换到上一个工作表', description: '切换到左侧工作表', keys: ['Ctrl', 'PageUp'], platform: 'common' },
  { id: 'excel-19', category: 'Excel', functionName: '选择整行', description: '选中整行', keys: ['Shift', 'Space'], platform: 'common' },
  { id: 'excel-20', category: 'Excel', functionName: '选择整列', description: '选中整列', keys: ['Ctrl', 'Space'], platform: 'common' },
  { id: 'excel-21', category: 'Excel', functionName: '打开筛选', description: '启用或关闭筛选', keys: ['Ctrl', 'Shift', 'L'], platform: 'common' },
  { id: 'excel-22', category: 'Excel', functionName: '创建图表', description: '基于选中数据创建图表', keys: ['F11'], platform: 'common' },
  { id: 'excel-23', category: 'Excel', functionName: '设置单元格格式', description: '打开单元格格式对话框', keys: ['Ctrl', '1'], platform: 'common' },
  { id: 'excel-24', category: 'Excel', functionName: '插入超链接', description: '插入或编辑超链接', keys: ['Ctrl', 'K'], platform: 'common' },
  { id: 'excel-25', category: 'Excel', functionName: '计算工作表', description: '重新计算整个工作表', keys: ['F9'], platform: 'common' },

  // PowerPoint 快捷键
  { id: 'ppt-1', category: 'PowerPoint', functionName: '新建演示文稿', description: '创建新的PPT演示文稿', keys: ['Ctrl', 'N'], platform: 'common' },
  { id: 'ppt-2', category: 'PowerPoint', functionName: '打开演示文稿', description: '打开已有演示文稿', keys: ['Ctrl', 'O'], platform: 'common' },
  { id: 'ppt-3', category: 'PowerPoint', functionName: '保存', description: '保存当前演示文稿', keys: ['Ctrl', 'S'], platform: 'common' },
  { id: 'ppt-4', category: 'PowerPoint', functionName: '新建幻灯片', description: '插入新的幻灯片', keys: ['Ctrl', 'M'], platform: 'common' },
  { id: 'ppt-5', category: 'PowerPoint', functionName: '复制幻灯片', description: '复制选中的幻灯片', keys: ['Ctrl', 'D'], platform: 'common' },
  { id: 'ppt-6', category: 'PowerPoint', functionName: '删除幻灯片', description: '删除选中的幻灯片', keys: ['Delete'], platform: 'common' },
  { id: 'ppt-7', category: 'PowerPoint', functionName: '撤销', description: '撤销上一步操作', keys: ['Ctrl', 'Z'], platform: 'common' },
  { id: 'ppt-8', category: 'PowerPoint', functionName: '重做', description: '重做被撤销的操作', keys: ['Ctrl', 'Y'], platform: 'common' },
  { id: 'ppt-9', category: 'PowerPoint', functionName: '复制', description: '复制选中的对象', keys: ['Ctrl', 'C'], platform: 'common' },
  { id: 'ppt-10', category: 'PowerPoint', functionName: '粘贴', description: '粘贴剪贴板内容', keys: ['Ctrl', 'V'], platform: 'common' },
  { id: 'ppt-11', category: 'PowerPoint', functionName: '全选', description: '选中所有对象', keys: ['Ctrl', 'A'], platform: 'common' },
  { id: 'ppt-12', category: 'PowerPoint', functionName: '加粗', description: '将选中文本加粗', keys: ['Ctrl', 'B'], platform: 'common' },
  { id: 'ppt-13', category: 'PowerPoint', functionName: '斜体', description: '将选中文本设为斜体', keys: ['Ctrl', 'I'], platform: 'common' },
  { id: 'ppt-14', category: 'PowerPoint', functionName: '下划线', description: '为选中文本添加下划线', keys: ['Ctrl', 'U'], platform: 'common' },
  { id: 'ppt-15', category: 'PowerPoint', functionName: '居中对齐', description: '将文本居中对齐', keys: ['Ctrl', 'E'], platform: 'common' },
  { id: 'ppt-16', category: 'PowerPoint', functionName: '左对齐', description: '将文本左对齐', keys: ['Ctrl', 'L'], platform: 'common' },
  { id: 'ppt-17', category: 'PowerPoint', functionName: '右对齐', description: '将文本右对齐', keys: ['Ctrl', 'R'], platform: 'common' },
  { id: 'ppt-18', category: 'PowerPoint', functionName: '组合对象', description: '将选中对象组合', keys: ['Ctrl', 'G'], platform: 'common' },
  { id: 'ppt-19', category: 'PowerPoint', functionName: '取消组合', description: '取消对象组合', keys: ['Ctrl', 'Shift', 'G'], platform: 'common' },
  { id: 'ppt-20', category: 'PowerPoint', functionName: '从当前放映', description: '从当前页开始放映', keys: ['Shift', 'F5'], platform: 'common' },
  { id: 'ppt-21', category: 'PowerPoint', functionName: '从头放映', description: '从第一张开始放映', keys: ['F5'], platform: 'common' },
  { id: 'ppt-22', category: 'PowerPoint', functionName: '结束放映', description: '退出放映模式', keys: ['Esc'], platform: 'common' },
  { id: 'ppt-23', category: 'PowerPoint', functionName: '上一张幻灯片', description: '切换到上一张幻灯片', keys: ['PageUp'], platform: 'common' },
  { id: 'ppt-24', category: 'PowerPoint', functionName: '下一张幻灯片', description: '切换到下一张幻灯片', keys: ['PageDown'], platform: 'common' },
  { id: 'ppt-25', category: 'PowerPoint', functionName: '插入超链接', description: '插入或编辑超链接', keys: ['Ctrl', 'K'], platform: 'common' },

  // 思源笔记快捷键
  { id: 'siyuan-1', category: '思源笔记', functionName: '新建文档', description: '创建新的文档或子文档', keys: ['Ctrl', 'N'], platform: 'common' },
  { id: 'siyuan-2', category: '思源笔记', functionName: '快速打开', description: '搜索并快速打开文档', keys: ['Ctrl', 'O'], platform: 'common' },
  { id: 'siyuan-3', category: '思源笔记', functionName: '命令面板', description: '打开命令面板，快速执行命令', keys: ['Ctrl', 'P'], platform: 'common' },
  { id: 'siyuan-4', category: '思源笔记', functionName: '保存', description: '保存当前文档', keys: ['Ctrl', 'S'], platform: 'common' },
  { id: 'siyuan-5', category: '思源笔记', functionName: '关闭标签', description: '关闭当前标签页', keys: ['Ctrl', 'W'], platform: 'common' },
  { id: 'siyuan-6', category: '思源笔记', functionName: '下一个标签', description: '切换到下一个标签页', keys: ['Ctrl', 'Tab'], platform: 'common' },
  { id: 'siyuan-7', category: '思源笔记', functionName: '上一个标签', description: '切换到上一个标签页', keys: ['Ctrl', 'Shift', 'Tab'], platform: 'common' },
  { id: 'siyuan-8', category: '思源笔记', functionName: '加粗', description: '将选中文本加粗', keys: ['Ctrl', 'B'], platform: 'common' },
  { id: 'siyuan-9', category: '思源笔记', functionName: '斜体', description: '将选中文本设为斜体', keys: ['Ctrl', 'I'], platform: 'common' },
  { id: 'siyuan-10', category: '思源笔记', functionName: '下划线', description: '为选中文本添加下划线', keys: ['Ctrl', 'U'], platform: 'common' },
  { id: 'siyuan-11', category: '思源笔记', functionName: '删除线', description: '为选中文本添加删除线', keys: ['Ctrl', 'Shift', 'X'], platform: 'common' },
  { id: 'siyuan-12', category: '思源笔记', functionName: '高亮', description: '高亮标记选中文本', keys: ['Ctrl', 'Shift', 'H'], platform: 'common' },
  { id: 'siyuan-13', category: '思源笔记', functionName: '插入链接', description: '插入或编辑链接', keys: ['Ctrl', 'L'], platform: 'common' },
  { id: 'siyuan-14', category: '思源笔记', functionName: '插入代码', description: '插入内联代码或代码块', keys: ['Ctrl', 'K'], platform: 'common' },
  { id: 'siyuan-15', category: '思源笔记', functionName: '公式', description: '插入或编辑数学公式', keys: ['Ctrl', 'Shift', 'M'], platform: 'common' },
  { id: 'siyuan-16', category: '思源笔记', functionName: '块引用', description: '引用其他文档块', keys: ['Ctrl', 'D'], platform: 'common' },
  { id: 'siyuan-17', category: '思源笔记', functionName: '创建新块', description: '在下方创建新块', keys: ['Ctrl', 'Enter'], platform: 'common' },
  { id: 'siyuan-18', category: '思源笔记', functionName: '块菜单', description: '触发斜杠菜单选择块类型', keys: ['/'], platform: 'common' },
  { id: 'siyuan-19', category: '思源笔记', functionName: '查找', description: '在当前文档中查找', keys: ['Ctrl', 'F'], platform: 'common' },
  { id: 'siyuan-20', category: '思源笔记', functionName: '替换', description: '查找并替换', keys: ['Ctrl', 'R'], platform: 'common' },
  { id: 'siyuan-21', category: '思源笔记', functionName: '撤销', description: '撤销上一步操作', keys: ['Ctrl', 'Z'], platform: 'common' },
  { id: 'siyuan-22', category: '思源笔记', functionName: '重做', description: '重做被撤销的操作', keys: ['Ctrl', 'Shift', 'Z'], platform: 'common' },
  { id: 'siyuan-23', category: '思源笔记', functionName: '全选', description: '选中当前块全部内容', keys: ['Ctrl', 'A'], platform: 'common' },
  { id: 'siyuan-24', category: '思源笔记', functionName: '切换侧边栏', description: '显示或隐藏侧边栏', keys: ['Ctrl', '\\'], platform: 'common' },
  { id: 'siyuan-25', category: '思源笔记', functionName: '全屏聚焦', description: '进入/退出全屏聚焦模式', keys: ['Alt', 'Enter'], platform: 'common' },
  { id: 'siyuan-26', category: '思源笔记', functionName: '导出', description: '导出当前文档', keys: ['Ctrl', 'Shift', 'E'], platform: 'common' },
  { id: 'siyuan-27', category: '思源笔记', functionName: '无序列表', description: '转为无序列表', keys: ['Ctrl', 'Shift', 'L'], platform: 'common' },
  { id: 'siyuan-28', category: '思源笔记', functionName: '有序列表', description: '转为有序列表', keys: ['Ctrl', 'Shift', 'O'], platform: 'common' },
  { id: 'siyuan-29', category: '思源笔记', functionName: '任务列表', description: '转为任务列表', keys: ['Ctrl', 'Shift', 'T'], platform: 'common' },
  { id: 'siyuan-30', category: '思源笔记', functionName: '标题', description: '设为标题（按多次切换级别）', keys: ['Ctrl', 'Shift', '1'], platform: 'common' },

  // Outlook 快捷键
  { id: 'outlook-1', category: 'Outlook', functionName: '新建邮件', description: '创建一封新邮件', keys: ['Ctrl', 'Shift', 'M'], platform: 'common' },
  { id: 'outlook-2', category: 'Outlook', functionName: '回复', description: '回复当前邮件发件人', keys: ['Ctrl', 'R'], platform: 'common' },
  { id: 'outlook-3', category: 'Outlook', functionName: '全部回复', description: '回复当前邮件所有人', keys: ['Ctrl', 'Shift', 'R'], platform: 'common' },
  { id: 'outlook-4', category: 'Outlook', functionName: '转发', description: '转发当前邮件', keys: ['Ctrl', 'F'], platform: 'common' },
  { id: 'outlook-5', category: 'Outlook', functionName: '发送', description: '发送当前邮件', keys: ['Ctrl', 'Enter'], platform: 'common' },
  { id: 'outlook-6', category: 'Outlook', functionName: '发送（备选）', description: '发送邮件（Alt+S）', keys: ['Alt', 'S'], platform: 'common' },
  { id: 'outlook-7', category: 'Outlook', functionName: '删除', description: '删除选中邮件', keys: ['Ctrl', 'D'], platform: 'common' },
  { id: 'outlook-8', category: 'Outlook', functionName: '保存草稿', description: '保存当前邮件为草稿', keys: ['Ctrl', 'S'], platform: 'common' },
  { id: 'outlook-9', category: 'Outlook', functionName: '标记已读', description: '将邮件标记为已读', keys: ['Ctrl', 'Q'], platform: 'common' },
  { id: 'outlook-10', category: 'Outlook', functionName: '标记未读', description: '将邮件标记为未读', keys: ['Ctrl', 'U'], platform: 'common' },
  { id: 'outlook-11', category: 'Outlook', functionName: '发送/接收', description: '发送/接收所有邮件', keys: ['F9'], platform: 'common' },
  { id: 'outlook-12', category: 'Outlook', functionName: '切换到邮件', description: '切换到邮件视图', keys: ['Ctrl', '1'], platform: 'common' },
  { id: 'outlook-13', category: 'Outlook', functionName: '切换到日历', description: '切换到日历视图', keys: ['Ctrl', '2'], platform: 'common' },
  { id: 'outlook-14', category: 'Outlook', functionName: '切换到联系人', description: '切换到联系人视图', keys: ['Ctrl', '3'], platform: 'common' },
  { id: 'outlook-15', category: 'Outlook', functionName: '切换到任务', description: '切换到任务视图', keys: ['Ctrl', '4'], platform: 'common' },
  { id: 'outlook-16', category: 'Outlook', functionName: '新建约会', description: '创建新的日程约会', keys: ['Ctrl', 'Shift', 'A'], platform: 'common' },
  { id: 'outlook-17', category: 'Outlook', functionName: '新建会议', description: '创建新的会议邀请', keys: ['Ctrl', 'Shift', 'Q'], platform: 'common' },
  { id: 'outlook-18', category: 'Outlook', functionName: '新建任务', description: '创建新的待办任务', keys: ['Ctrl', 'Shift', 'K'], platform: 'common' },
  { id: 'outlook-19', category: 'Outlook', functionName: '新建联系人', description: '创建新的联系人', keys: ['Ctrl', 'Shift', 'C'], platform: 'common' },
  { id: 'outlook-20', category: 'Outlook', functionName: '通讯簿', description: '打开通讯簿', keys: ['Ctrl', 'Shift', 'B'], platform: 'common' },
  { id: 'outlook-21', category: 'Outlook', functionName: '查找邮件', description: '在当前文件夹查找', keys: ['Ctrl', 'Shift', 'F'], platform: 'common' },
  { id: 'outlook-22', category: 'Outlook', functionName: '转到文件夹', description: '弹出文件夹选择对话框', keys: ['Ctrl', 'Y'], platform: 'common' },
  { id: 'outlook-23', category: 'Outlook', functionName: '搜索', description: '光标跳转到搜索框', keys: ['Ctrl', 'E'], platform: 'common' },
  { id: 'outlook-24', category: 'Outlook', functionName: '归档', description: '将邮件移到归档文件夹', keys: ['Backspace'], platform: 'common' },
  { id: 'outlook-25', category: 'Outlook', functionName: '撤销', description: '撤销上一步操作', keys: ['Ctrl', 'Z'], platform: 'common' },
  { id: 'outlook-26', category: 'Outlook', functionName: '复制', description: '复制选中内容', keys: ['Ctrl', 'C'], platform: 'common' },
  { id: 'outlook-27', category: 'Outlook', functionName: '粘贴', description: '粘贴剪贴板内容', keys: ['Ctrl', 'V'], platform: 'common' },
  { id: 'outlook-28', category: 'Outlook', functionName: '全选', description: '选中所有邮件', keys: ['Ctrl', 'A'], platform: 'common' },
  { id: 'outlook-29', category: 'Outlook', functionName: '打印', description: '打印当前邮件', keys: ['Ctrl', 'P'], platform: 'common' },
  { id: 'outlook-30', category: 'Outlook', functionName: '查找下一个', description: '查找下一个匹配项', keys: ['F3'], platform: 'common' },

  // 五笔86版字根快捷键（逐个字根）
  { id: 'wubi86-G-1', category: '五笔86版', functionName: 'G键 · 王', description: '【横区一键】字根：王', keys: ['G'], platform: 'common' },
  { id: 'wubi86-G-2', category: '五笔86版', functionName: 'G键 · 五', description: '【横区一键】字根：五', keys: ['G'], platform: 'common' },
  { id: 'wubi86-G-3', category: '五笔86版', functionName: 'G键 · 一', description: '【横区一键】字根：一', keys: ['G'], platform: 'common' },
  { id: 'wubi86-G-4', category: '五笔86版', functionName: 'G键 · 戋', description: '【横区一键】字根：戋', keys: ['G'], platform: 'common' },
  { id: 'wubi86-F-1', category: '五笔86版', functionName: 'F键 · 土', description: '【横区二键】字根：土', keys: ['F'], platform: 'common' },
  { id: 'wubi86-F-2', category: '五笔86版', functionName: 'F键 · 士', description: '【横区二键】字根：士', keys: ['F'], platform: 'common' },
  { id: 'wubi86-F-3', category: '五笔86版', functionName: 'F键 · 二', description: '【横区二键】字根：二', keys: ['F'], platform: 'common' },
  { id: 'wubi86-F-4', category: '五笔86版', functionName: 'F键 · 干', description: '【横区二键】字根：干', keys: ['F'], platform: 'common' },
  { id: 'wubi86-F-5', category: '五笔86版', functionName: 'F键 · 十', description: '【横区二键】字根：十', keys: ['F'], platform: 'common' },
  { id: 'wubi86-F-6', category: '五笔86版', functionName: 'F键 · 寸', description: '【横区二键】字根：寸', keys: ['F'], platform: 'common' },
  { id: 'wubi86-F-7', category: '五笔86版', functionName: 'F键 · 雨', description: '【横区二键】字根：雨', keys: ['F'], platform: 'common' },
  { id: 'wubi86-D-1', category: '五笔86版', functionName: 'D键 · 大', description: '【横区三键】字根：大', keys: ['D'], platform: 'common' },
  { id: 'wubi86-D-2', category: '五笔86版', functionName: 'D键 · 犬', description: '【横区三键】字根：犬', keys: ['D'], platform: 'common' },
  { id: 'wubi86-D-3', category: '五笔86版', functionName: 'D键 · 三', description: '【横区三键】字根：三', keys: ['D'], platform: 'common' },
  { id: 'wubi86-D-4', category: '五笔86版', functionName: 'D键 · 古', description: '【横区三键】字根：古', keys: ['D'], platform: 'common' },
  { id: 'wubi86-D-5', category: '五笔86版', functionName: 'D键 · 石', description: '【横区三键】字根：石', keys: ['D'], platform: 'common' },
  { id: 'wubi86-D-6', category: '五笔86版', functionName: 'D键 · 厂', description: '【横区三键】字根：厂', keys: ['D'], platform: 'common' },
  { id: 'wubi86-D-7', category: '五笔86版', functionName: 'D键 · 丆', description: '【横区三键】字根：丆（羊字底）', keys: ['D'], platform: 'common' },
  { id: 'wubi86-S-1', category: '五笔86版', functionName: 'S键 · 木', description: '【横区四键】字根：木', keys: ['S'], platform: 'common' },
  { id: 'wubi86-S-2', category: '五笔86版', functionName: 'S键 · 丁', description: '【横区四键】字根：丁', keys: ['S'], platform: 'common' },
  { id: 'wubi86-S-3', category: '五笔86版', functionName: 'S键 · 西', description: '【横区四键】字根：西', keys: ['S'], platform: 'common' },
  { id: 'wubi86-A-1', category: '五笔86版', functionName: 'A键 · 工', description: '【横区五键】字根：工', keys: ['A'], platform: 'common' },
  { id: 'wubi86-A-2', category: '五笔86版', functionName: 'A键 · 戈', description: '【横区五键】字根：戈', keys: ['A'], platform: 'common' },
  { id: 'wubi86-A-3', category: '五笔86版', functionName: 'A键 · 艹', description: '【横区五键】字根：艹（草头）', keys: ['A'], platform: 'common' },
  { id: 'wubi86-A-4', category: '五笔86版', functionName: 'A键 · 匚', description: '【横区五键】字根：匚（右框）', keys: ['A'], platform: 'common' },
  { id: 'wubi86-A-5', category: '五笔86版', functionName: 'A键 · 七', description: '【横区五键】字根：七', keys: ['A'], platform: 'common' },
  { id: 'wubi86-A-6', category: '五笔86版', functionName: 'A键 · 弋', description: '【横区五键】字根：弋', keys: ['A'], platform: 'common' },
  { id: 'wubi86-A-7', category: '五笔86版', functionName: 'A键 · 廿', description: '【横区五键】字根：廿', keys: ['A'], platform: 'common' },
  { id: 'wubi86-A-8', category: '五笔86版', functionName: 'A键 · 廾', description: '【横区五键】字根：廾', keys: ['A'], platform: 'common' },
  { id: 'wubi86-H-1', category: '五笔86版', functionName: 'H键 · 目', description: '【竖区一键】字根：目', keys: ['H'], platform: 'common' },
  { id: 'wubi86-H-2', category: '五笔86版', functionName: 'H键 · 丨', description: '【竖区一键】字根：丨（竖）', keys: ['H'], platform: 'common' },
  { id: 'wubi86-H-3', category: '五笔86版', functionName: 'H键 · 上', description: '【竖区一键】字根：上', keys: ['H'], platform: 'common' },
  { id: 'wubi86-H-4', category: '五笔86版', functionName: 'H键 · 止', description: '【竖区一键】字根：止', keys: ['H'], platform: 'common' },
  { id: 'wubi86-H-5', category: '五笔86版', functionName: 'H键 · 卜', description: '【竖区一键】字根：卜', keys: ['H'], platform: 'common' },
  { id: 'wubi86-H-6', category: '五笔86版', functionName: 'H键 · 虍', description: '【竖区一键】字根：虍（虎皮）', keys: ['H'], platform: 'common' },
  { id: 'wubi86-J-1', category: '五笔86版', functionName: 'J键 · 日', description: '【竖区二键】字根：日', keys: ['J'], platform: 'common' },
  { id: 'wubi86-J-2', category: '五笔86版', functionName: 'J键 · 早', description: '【竖区二键】字根：早', keys: ['J'], platform: 'common' },
  { id: 'wubi86-J-3', category: '五笔86版', functionName: 'J键 · 刂', description: '【竖区二键】字根：刂（立刀）', keys: ['J'], platform: 'common' },
  { id: 'wubi86-J-4', category: '五笔86版', functionName: 'J键 · 虫', description: '【竖区二键】字根：虫', keys: ['J'], platform: 'common' },
  { id: 'wubi86-J-5', category: '五笔86版', functionName: 'J键 · 曰', description: '【竖区二键】字根：曰', keys: ['J'], platform: 'common' },
  { id: 'wubi86-K-1', category: '五笔86版', functionName: 'K键 · 口', description: '【竖区三键】字根：口', keys: ['K'], platform: 'common' },
  { id: 'wubi86-K-2', category: '五笔86版', functionName: 'K键 · 川', description: '【竖区三键】字根：川', keys: ['K'], platform: 'common' },
  { id: 'wubi86-L-1', category: '五笔86版', functionName: 'L键 · 田', description: '【竖区四键】字根：田', keys: ['L'], platform: 'common' },
  { id: 'wubi86-L-2', category: '五笔86版', functionName: 'L键 · 甲', description: '【竖区四键】字根：甲', keys: ['L'], platform: 'common' },
  { id: 'wubi86-L-3', category: '五笔86版', functionName: 'L键 · 囗', description: '【竖区四键】字根：囗（方框）', keys: ['L'], platform: 'common' },
  { id: 'wubi86-L-4', category: '五笔86版', functionName: 'L键 · 四', description: '【竖区四键】字根：四', keys: ['L'], platform: 'common' },
  { id: 'wubi86-L-5', category: '五笔86版', functionName: 'L键 · 车', description: '【竖区四键】字根：车', keys: ['L'], platform: 'common' },
  { id: 'wubi86-L-6', category: '五笔86版', functionName: 'L键 · 力', description: '【竖区四键】字根：力', keys: ['L'], platform: 'common' },
  { id: 'wubi86-L-7', category: '五笔86版', functionName: 'L键 · 皿', description: '【竖区四键】字根：皿', keys: ['L'], platform: 'common' },
  { id: 'wubi86-L-8', category: '五笔86版', functionName: 'L键 · 罒', description: '【竖区四键】字根：罒（四字头）', keys: ['L'], platform: 'common' },
  { id: 'wubi86-M-1', category: '五笔86版', functionName: 'M键 · 山', description: '【竖区五键】字根：山', keys: ['M'], platform: 'common' },
  { id: 'wubi86-M-2', category: '五笔86版', functionName: 'M键 · 由', description: '【竖区五键】字根：由', keys: ['M'], platform: 'common' },
  { id: 'wubi86-M-3', category: '五笔86版', functionName: 'M键 · 贝', description: '【竖区五键】字根：贝', keys: ['M'], platform: 'common' },
  { id: 'wubi86-M-4', category: '五笔86版', functionName: 'M键 · 冂', description: '【竖区五键】字根：冂（下框）', keys: ['M'], platform: 'common' },
  { id: 'wubi86-M-5', category: '五笔86版', functionName: 'M键 · 几', description: '【竖区五键】字根：几', keys: ['M'], platform: 'common' },
  { id: 'wubi86-T-1', category: '五笔86版', functionName: 'T键 · 禾', description: '【撇区一键】字根：禾', keys: ['T'], platform: 'common' },
  { id: 'wubi86-T-2', category: '五笔86版', functionName: 'T键 · 竹', description: '【撇区一键】字根：竹', keys: ['T'], platform: 'common' },
  { id: 'wubi86-T-3', category: '五笔86版', functionName: 'T键 · 丿', description: '【撇区一键】字根：丿（撇）', keys: ['T'], platform: 'common' },
  { id: 'wubi86-T-4', category: '五笔86版', functionName: 'T键 · 彳', description: '【撇区一键】字根：彳（双人）', keys: ['T'], platform: 'common' },
  { id: 'wubi86-T-5', category: '五笔86版', functionName: 'T键 · 攵', description: '【撇区一键】字根：攵（反文）', keys: ['T'], platform: 'common' },
  { id: 'wubi86-T-6', category: '五笔86版', functionName: 'T键 · 夂', description: '【撇区一键】字根：夂', keys: ['T'], platform: 'common' },
  { id: 'wubi86-R-1', category: '五笔86版', functionName: 'R键 · 白', description: '【撇区二键】字根：白', keys: ['R'], platform: 'common' },
  { id: 'wubi86-R-2', category: '五笔86版', functionName: 'R键 · 手', description: '【撇区二键】字根：手', keys: ['R'], platform: 'common' },
  { id: 'wubi86-R-3', category: '五笔86版', functionName: 'R键 · 扌', description: '【撇区二键】字根：扌（提手）', keys: ['R'], platform: 'common' },
  { id: 'wubi86-R-4', category: '五笔86版', functionName: 'R键 · 斤', description: '【撇区二键】字根：斤', keys: ['R'], platform: 'common' },
  { id: 'wubi86-R-5', category: '五笔86版', functionName: 'R键 · 看', description: '【撇区二键】字根：𠂎（看头）', keys: ['R'], platform: 'common' },
  { id: 'wubi86-E-1', category: '五笔86版', functionName: 'E键 · 月', description: '【撇区三键】字根：月', keys: ['E'], platform: 'common' },
  { id: 'wubi86-E-2', category: '五笔86版', functionName: 'E键 · 彡', description: '【撇区三键】字根：彡', keys: ['E'], platform: 'common' },
  { id: 'wubi86-E-3', category: '五笔86版', functionName: 'E键 · 乃', description: '【撇区三键】字根：乃', keys: ['E'], platform: 'common' },
  { id: 'wubi86-E-4', category: '五笔86版', functionName: 'E键 · 用', description: '【撇区三键】字根：用', keys: ['E'], platform: 'common' },
  { id: 'wubi86-E-5', category: '五笔86版', functionName: 'E键 · 豕', description: '【撇区三键】字根：豕（家衣底）', keys: ['E'], platform: 'common' },
  { id: 'wubi86-E-6', category: '五笔86版', functionName: 'E键 · 彐', description: '【撇区三键】字根：彐', keys: ['E'], platform: 'common' },
  { id: 'wubi86-W-1', category: '五笔86版', functionName: 'W键 · 人', description: '【撇区四键】字根：人', keys: ['W'], platform: 'common' },
  { id: 'wubi86-W-2', category: '五笔86版', functionName: 'W键 · 八', description: '【撇区四键】字根：八', keys: ['W'], platform: 'common' },
  { id: 'wubi86-W-3', category: '五笔86版', functionName: 'W键 · 癶', description: '【撇区四键】字根：癶（登头）', keys: ['W'], platform: 'common' },
  { id: 'wubi86-Q-1', category: '五笔86版', functionName: 'Q键 · 金', description: '【撇区五键】字根：金', keys: ['Q'], platform: 'common' },
  { id: 'wubi86-Q-2', category: '五笔86版', functionName: 'Q键 · 勹', description: '【撇区五键】字根：勹（勺缺）', keys: ['Q'], platform: 'common' },
  { id: 'wubi86-Q-3', category: '五笔86版', functionName: 'Q键 · 鱼', description: '【撇区五键】字根：鱼（无尾鱼）', keys: ['Q'], platform: 'common' },
  { id: 'wubi86-Q-4', category: '五笔86版', functionName: 'Q键 · 乂', description: '【撇区五键】字根：乂', keys: ['Q'], platform: 'common' },
  { id: 'wubi86-Q-5', category: '五笔86版', functionName: 'Q键 · 儿', description: '【撇区五键】字根：儿', keys: ['Q'], platform: 'common' },
  { id: 'wubi86-Q-6', category: '五笔86版', functionName: 'Q键 · 夕', description: '【撇区五键】字根：夕', keys: ['Q'], platform: 'common' },
  { id: 'wubi86-Q-7', category: '五笔86版', functionName: 'Q键 · 钅', description: '【撇区五键】字根：钅（金字旁）', keys: ['Q'], platform: 'common' },
  { id: 'wubi86-Y-1', category: '五笔86版', functionName: 'Y键 · 言', description: '【捺区一键】字根：言', keys: ['Y'], platform: 'common' },
  { id: 'wubi86-Y-2', category: '五笔86版', functionName: 'Y键 · 文', description: '【捺区一键】字根：文', keys: ['Y'], platform: 'common' },
  { id: 'wubi86-Y-3', category: '五笔86版', functionName: 'Y键 · 方', description: '【捺区一键】字根：方', keys: ['Y'], platform: 'common' },
  { id: 'wubi86-Y-4', category: '五笔86版', functionName: 'Y键 · 广', description: '【捺区一键】字根：广', keys: ['Y'], platform: 'common' },
  { id: 'wubi86-Y-5', category: '五笔86版', functionName: 'Y键 · 亠', description: '【捺区一键】字根：亠（高头）', keys: ['Y'], platform: 'common' },
  { id: 'wubi86-Y-6', category: '五笔86版', functionName: 'Y键 · 丶', description: '【捺区一键】字根：丶（点）', keys: ['Y'], platform: 'common' },
  { id: 'wubi86-U-1', category: '五笔86版', functionName: 'U键 · 立', description: '【捺区二键】字根：立', keys: ['U'], platform: 'common' },
  { id: 'wubi86-U-2', category: '五笔86版', functionName: 'U键 · 辛', description: '【捺区二键】字根：辛', keys: ['U'], platform: 'common' },
  { id: 'wubi86-U-3', category: '五笔86版', functionName: 'U键 · 冫', description: '【捺区二键】字根：冫（两点水）', keys: ['U'], platform: 'common' },
  { id: 'wubi86-U-4', category: '五笔86版', functionName: 'U键 · 六', description: '【捺区二键】字根：六', keys: ['U'], platform: 'common' },
  { id: 'wubi86-U-5', category: '五笔86版', functionName: 'U键 · 门', description: '【捺区二键】字根：门', keys: ['U'], platform: 'common' },
  { id: 'wubi86-U-6', category: '五笔86版', functionName: 'U键 · 疒', description: '【捺区二键】字根：疒（病字头）', keys: ['U'], platform: 'common' },
  { id: 'wubi86-U-7', category: '五笔86版', functionName: 'U键 · 丬', description: '【捺区二键】字根：丬', keys: ['U'], platform: 'common' },
  { id: 'wubi86-I-1', category: '五笔86版', functionName: 'I键 · 水', description: '【捺区三键】字根：水', keys: ['I'], platform: 'common' },
  { id: 'wubi86-I-2', category: '五笔86版', functionName: 'I键 · 氵', description: '【捺区三键】字根：氵（三点水）', keys: ['I'], platform: 'common' },
  { id: 'wubi86-I-3', category: '五笔86版', functionName: 'I键 · 小', description: '【捺区三键】字根：小', keys: ['I'], platform: 'common' },
  { id: 'wubi86-I-4', category: '五笔86版', functionName: 'I键 · ⺳', description: '【捺区三键】字根：⺳（兴头）', keys: ['I'], platform: 'common' },
  { id: 'wubi86-O-1', category: '五笔86版', functionName: 'O键 · 火', description: '【捺区四键】字根：火', keys: ['O'], platform: 'common' },
  { id: 'wubi86-O-2', category: '五笔86版', functionName: 'O键 · 业', description: '【捺区四键】字根：业（业头）', keys: ['O'], platform: 'common' },
  { id: 'wubi86-O-3', category: '五笔86版', functionName: 'O键 · 灬', description: '【捺区四键】字根：灬（四点底）', keys: ['O'], platform: 'common' },
  { id: 'wubi86-O-4', category: '五笔86版', functionName: 'O键 · 米', description: '【捺区四键】字根：米', keys: ['O'], platform: 'common' },
  { id: 'wubi86-P-1', category: '五笔86版', functionName: 'P键 · 之', description: '【捺区五键】字根：之', keys: ['P'], platform: 'common' },
  { id: 'wubi86-P-2', category: '五笔86版', functionName: 'P键 · 宀', description: '【捺区五键】字根：宀（宝盖头）', keys: ['P'], platform: 'common' },
  { id: 'wubi86-P-3', category: '五笔86版', functionName: 'P键 · 冖', description: '【捺区五键】字根：冖（秃宝盖）', keys: ['P'], platform: 'common' },
  { id: 'wubi86-P-4', category: '五笔86版', functionName: 'P键 · 辶', description: '【捺区五键】字根：辶（走之）', keys: ['P'], platform: 'common' },
  { id: 'wubi86-P-5', category: '五笔86版', functionName: 'P键 · 廴', description: '【捺区五键】字根：廴（建之底）', keys: ['P'], platform: 'common' },
  { id: 'wubi86-N-1', category: '五笔86版', functionName: 'N键 · 已', description: '【折区一键】字根：已', keys: ['N'], platform: 'common' },
  { id: 'wubi86-N-2', category: '五笔86版', functionName: 'N键 · 己', description: '【折区一键】字根：己', keys: ['N'], platform: 'common' },
  { id: 'wubi86-N-3', category: '五笔86版', functionName: 'N键 · 巳', description: '【折区一键】字根：巳', keys: ['N'], platform: 'common' },
  { id: 'wubi86-N-4', category: '五笔86版', functionName: 'N键 · 尸', description: '【折区一键】字根：尸', keys: ['N'], platform: 'common' },
  { id: 'wubi86-N-5', category: '五笔86版', functionName: 'N键 · コ', description: '【折区一键】字根：コ（左框）', keys: ['N'], platform: 'common' },
  { id: 'wubi86-N-6', category: '五笔86版', functionName: 'N键 · 心', description: '【折区一键】字根：心', keys: ['N'], platform: 'common' },
  { id: 'wubi86-N-7', category: '五笔86版', functionName: 'N键 · 忄', description: '【折区一键】字根：忄（竖心旁）', keys: ['N'], platform: 'common' },
  { id: 'wubi86-B-1', category: '五笔86版', functionName: 'B键 · 子', description: '【折区二键】字根：子', keys: ['B'], platform: 'common' },
  { id: 'wubi86-B-2', category: '五笔86版', functionName: 'B键 · 耳', description: '【折区二键】字根：耳', keys: ['B'], platform: 'common' },
  { id: 'wubi86-B-3', category: '五笔86版', functionName: 'B键 · 了', description: '【折区二键】字根：了', keys: ['B'], platform: 'common' },
  { id: 'wubi86-B-4', category: '五笔86版', functionName: 'B键 · 也', description: '【折区二键】字根：也', keys: ['B'], platform: 'common' },
  { id: 'wubi86-B-5', category: '五笔86版', functionName: 'B键 · 凵', description: '【折区二键】字根：凵（框向上）', keys: ['B'], platform: 'common' },
  { id: 'wubi86-B-6', category: '五笔86版', functionName: 'B键 · 卩', description: '【折区二键】字根：卩（单耳）', keys: ['B'], platform: 'common' },
  { id: 'wubi86-B-7', category: '五笔86版', functionName: 'B键 · 阝', description: '【折区二键】字根：阝（双耳）', keys: ['B'], platform: 'common' },
  { id: 'wubi86-B-8', category: '五笔86版', functionName: 'B键 · 乃', description: '【折区二键】字根：乃', keys: ['B'], platform: 'common' },
  { id: 'wubi86-V-1', category: '五笔86版', functionName: 'V键 · 女', description: '【折区三键】字根：女', keys: ['V'], platform: 'common' },
  { id: 'wubi86-V-2', category: '五笔86版', functionName: 'V键 · 刀', description: '【折区三键】字根：刀', keys: ['V'], platform: 'common' },
  { id: 'wubi86-V-3', category: '五笔86版', functionName: 'V键 · 九', description: '【折区三键】字根：九', keys: ['V'], platform: 'common' },
  { id: 'wubi86-V-4', category: '五笔86版', functionName: 'V键 · 臼', description: '【折区三键】字根：臼', keys: ['V'], platform: 'common' },
  { id: 'wubi86-V-5', category: '五笔86版', functionName: 'V键 · 彐', description: '【折区三键】字根：彐（山朝西）', keys: ['V'], platform: 'common' },
  { id: 'wubi86-V-6', category: '五笔86版', functionName: 'V键 · 巛', description: '【折区三键】字根：巛（三折）', keys: ['V'], platform: 'common' },
  { id: 'wubi86-C-1', category: '五笔86版', functionName: 'C键 · 又', description: '【折区四键】字根：又', keys: ['C'], platform: 'common' },
  { id: 'wubi86-C-2', category: '五笔86版', functionName: 'C键 · 巴', description: '【折区四键】字根：巴', keys: ['C'], platform: 'common' },
  { id: 'wubi86-C-3', category: '五笔86版', functionName: 'C键 · 马', description: '【折区四键】字根：马', keys: ['C'], platform: 'common' },
  { id: 'wubi86-C-4', category: '五笔86版', functionName: 'C键 · 厶', description: '【折区四键】字根：厶（私字边）', keys: ['C'], platform: 'common' },
  { id: 'wubi86-X-1', category: '五笔86版', functionName: 'X键 · 纟', description: '【折区五键】字根：纟（绞丝旁）', keys: ['X'], platform: 'common' },
  { id: 'wubi86-X-2', category: '五笔86版', functionName: 'X键 · 弓', description: '【折区五键】字根：弓', keys: ['X'], platform: 'common' },
  { id: 'wubi86-X-3', category: '五笔86版', functionName: 'X键 · 匕', description: '【折区五键】字根：匕', keys: ['X'], platform: 'common' },
  { id: 'wubi86-X-4', category: '五笔86版', functionName: 'X键 · 幺', description: '【折区五键】字根：幺', keys: ['X'], platform: 'common' },
  { id: 'wubi86-X-5', category: '五笔86版', functionName: 'X键 · 母', description: '【折区五键】字根：母', keys: ['X'], platform: 'common' },
  { id: 'wubi86-Z-1', category: '五笔86版', functionName: 'Z键 · 万能键', description: '万能学习键，可代替任何字根进行查询', keys: ['Z'], platform: 'common' },

  // 五笔98版字根快捷键（逐个字根）
  { id: 'wubi98-G-1', category: '五笔98版', functionName: 'G键 · 王', description: '【横区一键】字根：王', keys: ['G'], platform: 'common' },
  { id: 'wubi98-G-2', category: '五笔98版', functionName: 'G键 · 五', description: '【横区一键】字根：五', keys: ['G'], platform: 'common' },
  { id: 'wubi98-G-3', category: '五笔98版', functionName: 'G键 · 一', description: '【横区一键】字根：一', keys: ['G'], platform: 'common' },
  { id: 'wubi98-G-4', category: '五笔98版', functionName: 'G键 · 夫', description: '【横区一键】字根：夫', keys: ['G'], platform: 'common' },
  { id: 'wubi98-G-5', category: '五笔98版', functionName: 'G键 · 牛', description: '【横区一键】字根：牛（牛字底）', keys: ['G'], platform: 'common' },
  { id: 'wubi98-G-6', category: '五笔98版', functionName: 'G键 · 戋', description: '【横区一键】字根：戋', keys: ['G'], platform: 'common' },
  { id: 'wubi98-F-1', category: '五笔98版', functionName: 'F键 · 土', description: '【横区二键】字根：土', keys: ['F'], platform: 'common' },
  { id: 'wubi98-F-2', category: '五笔98版', functionName: 'F键 · 士', description: '【横区二键】字根：士', keys: ['F'], platform: 'common' },
  { id: 'wubi98-F-3', category: '五笔98版', functionName: 'F键 · 二', description: '【横区二键】字根：二', keys: ['F'], platform: 'common' },
  { id: 'wubi98-F-4', category: '五笔98版', functionName: 'F键 · 干', description: '【横区二键】字根：干', keys: ['F'], platform: 'common' },
  { id: 'wubi98-F-5', category: '五笔98版', functionName: 'F键 · 十', description: '【横区二键】字根：十', keys: ['F'], platform: 'common' },
  { id: 'wubi98-F-6', category: '五笔98版', functionName: 'F键 · 寸', description: '【横区二键】字根：寸', keys: ['F'], platform: 'common' },
  { id: 'wubi98-F-7', category: '五笔98版', functionName: 'F键 · 雨', description: '【横区二键】字根：雨', keys: ['F'], platform: 'common' },
  { id: 'wubi98-F-8', category: '五笔98版', functionName: 'F键 · 未', description: '【横区二键】字根：未（98新增）', keys: ['F'], platform: 'common' },
  { id: 'wubi98-D-1', category: '五笔98版', functionName: 'D键 · 大', description: '【横区三键】字根：大', keys: ['D'], platform: 'common' },
  { id: 'wubi98-D-2', category: '五笔98版', functionName: 'D键 · 犬', description: '【横区三键】字根：犬', keys: ['D'], platform: 'common' },
  { id: 'wubi98-D-3', category: '五笔98版', functionName: 'D键 · 三', description: '【横区三键】字根：三', keys: ['D'], platform: 'common' },
  { id: 'wubi98-D-4', category: '五笔98版', functionName: 'D键 · 戌', description: '【横区三键】字根：戌（98新增）', keys: ['D'], platform: 'common' },
  { id: 'wubi98-D-5', category: '五笔98版', functionName: 'D键 · 古', description: '【横区三键】字根：古', keys: ['D'], platform: 'common' },
  { id: 'wubi98-D-6', category: '五笔98版', functionName: 'D键 · 石', description: '【横区三键】字根：石', keys: ['D'], platform: 'common' },
  { id: 'wubi98-D-7', category: '五笔98版', functionName: 'D键 · 厂', description: '【横区三键】字根：厂', keys: ['D'], platform: 'common' },
  { id: 'wubi98-S-1', category: '五笔98版', functionName: 'S键 · 木', description: '【横区四键】字根：木', keys: ['S'], platform: 'common' },
  { id: 'wubi98-S-2', category: '五笔98版', functionName: 'S键 · 丁', description: '【横区四键】字根：丁', keys: ['S'], platform: 'common' },
  { id: 'wubi98-S-3', category: '五笔98版', functionName: 'S键 · 西', description: '【横区四键】字根：西', keys: ['S'], platform: 'common' },
  { id: 'wubi98-S-4', category: '五笔98版', functionName: 'S键 · 甫', description: '【横区四键】字根：甫（98新增）', keys: ['S'], platform: 'common' },
  { id: 'wubi98-A-1', category: '五笔98版', functionName: 'A键 · 工', description: '【横区五键】字根：工', keys: ['A'], platform: 'common' },
  { id: 'wubi98-A-2', category: '五笔98版', functionName: 'A键 · 戈', description: '【横区五键】字根：戈', keys: ['A'], platform: 'common' },
  { id: 'wubi98-A-3', category: '五笔98版', functionName: 'A键 · 艹', description: '【横区五键】字根：艹（草头）', keys: ['A'], platform: 'common' },
  { id: 'wubi98-A-4', category: '五笔98版', functionName: 'A键 · 匚', description: '【横区五键】字根：匚（右框）', keys: ['A'], platform: 'common' },
  { id: 'wubi98-A-5', category: '五笔98版', functionName: 'A键 · 七', description: '【横区五键】字根：七', keys: ['A'], platform: 'common' },
  { id: 'wubi98-A-6', category: '五笔98版', functionName: 'A键 · 廿', description: '【横区五键】字根：廿', keys: ['A'], platform: 'common' },
  { id: 'wubi98-H-1', category: '五笔98版', functionName: 'H键 · 目', description: '【竖区一键】字根：目', keys: ['H'], platform: 'common' },
  { id: 'wubi98-H-2', category: '五笔98版', functionName: 'H键 · 丨', description: '【竖区一键】字根：丨（竖）', keys: ['H'], platform: 'common' },
  { id: 'wubi98-H-3', category: '五笔98版', functionName: 'H键 · 上', description: '【竖区一键】字根：上', keys: ['H'], platform: 'common' },
  { id: 'wubi98-H-4', category: '五笔98版', functionName: 'H键 · 止', description: '【竖区一键】字根：止', keys: ['H'], platform: 'common' },
  { id: 'wubi98-H-5', category: '五笔98版', functionName: 'H键 · 卜', description: '【竖区一键】字根：卜', keys: ['H'], platform: 'common' },
  { id: 'wubi98-H-6', category: '五笔98版', functionName: 'H键 · 虎', description: '【竖区一键】字根：虎', keys: ['H'], platform: 'common' },
  { id: 'wubi98-H-7', category: '五笔98版', functionName: 'H键 · 虍', description: '【竖区一键】字根：虍（虎皮）', keys: ['H'], platform: 'common' },
  { id: 'wubi98-J-1', category: '五笔98版', functionName: 'J键 · 日', description: '【竖区二键】字根：日', keys: ['J'], platform: 'common' },
  { id: 'wubi98-J-2', category: '五笔98版', functionName: 'J键 · 早', description: '【竖区二键】字根：早', keys: ['J'], platform: 'common' },
  { id: 'wubi98-J-3', category: '五笔98版', functionName: 'J键 · 虫', description: '【竖区二键】字根：虫', keys: ['J'], platform: 'common' },
  { id: 'wubi98-J-4', category: '五笔98版', functionName: 'J键 · 刂', description: '【竖区二键】字根：刂（立刀）', keys: ['J'], platform: 'common' },
  { id: 'wubi98-J-5', category: '五笔98版', functionName: 'J键 · 曰', description: '【竖区二键】字根：曰', keys: ['J'], platform: 'common' },
  { id: 'wubi98-K-1', category: '五笔98版', functionName: 'K键 · 口', description: '【竖区三键】字根：口', keys: ['K'], platform: 'common' },
  { id: 'wubi98-K-2', category: '五笔98版', functionName: 'K键 · 川', description: '【竖区三键】字根：川', keys: ['K'], platform: 'common' },
  { id: 'wubi98-L-1', category: '五笔98版', functionName: 'L键 · 田', description: '【竖区四键】字根：田', keys: ['L'], platform: 'common' },
  { id: 'wubi98-L-2', category: '五笔98版', functionName: 'L键 · 甲', description: '【竖区四键】字根：甲', keys: ['L'], platform: 'common' },
  { id: 'wubi98-L-3', category: '五笔98版', functionName: 'L键 · 囗', description: '【竖区四键】字根：囗（方框）', keys: ['L'], platform: 'common' },
  { id: 'wubi98-L-4', category: '五笔98版', functionName: 'L键 · 四', description: '【竖区四键】字根：四', keys: ['L'], platform: 'common' },
  { id: 'wubi98-L-5', category: '五笔98版', functionName: 'L键 · 车', description: '【竖区四键】字根：车', keys: ['L'], platform: 'common' },
  { id: 'wubi98-L-6', category: '五笔98版', functionName: 'L键 · 力', description: '【竖区四键】字根：力', keys: ['L'], platform: 'common' },
  { id: 'wubi98-L-7', category: '五笔98版', functionName: 'L键 · 罒', description: '【竖区四键】字根：罒（四字头）', keys: ['L'], platform: 'common' },
  { id: 'wubi98-L-8', category: '五笔98版', functionName: 'L键 · 皿', description: '【竖区四键】字根：皿', keys: ['L'], platform: 'common' },
  { id: 'wubi98-M-1', category: '五笔98版', functionName: 'M键 · 山', description: '【竖区五键】字根：山', keys: ['M'], platform: 'common' },
  { id: 'wubi98-M-2', category: '五笔98版', functionName: 'M键 · 由', description: '【竖区五键】字根：由', keys: ['M'], platform: 'common' },
  { id: 'wubi98-M-3', category: '五笔98版', functionName: 'M键 · 贝', description: '【竖区五键】字根：贝', keys: ['M'], platform: 'common' },
  { id: 'wubi98-M-4', category: '五笔98版', functionName: 'M键 · 冂', description: '【竖区五键】字根：冂（下框）', keys: ['M'], platform: 'common' },
  { id: 'wubi98-M-5', category: '五笔98版', functionName: 'M键 · 几', description: '【竖区五键】字根：几', keys: ['M'], platform: 'common' },
  { id: 'wubi98-T-1', category: '五笔98版', functionName: 'T键 · 禾', description: '【撇区一键】字根：禾', keys: ['T'], platform: 'common' },
  { id: 'wubi98-T-2', category: '五笔98版', functionName: 'T键 · 竹', description: '【撇区一键】字根：竹', keys: ['T'], platform: 'common' },
  { id: 'wubi98-T-3', category: '五笔98版', functionName: 'T键 · 丿', description: '【撇区一键】字根：丿（撇）', keys: ['T'], platform: 'common' },
  { id: 'wubi98-T-4', category: '五笔98版', functionName: 'T键 · 父', description: '【撇区一键】字根：父（98调整）', keys: ['T'], platform: 'common' },
  { id: 'wubi98-R-1', category: '五笔98版', functionName: 'R键 · 白', description: '【撇区二键】字根：白', keys: ['R'], platform: 'common' },
  { id: 'wubi98-R-2', category: '五笔98版', functionName: 'R键 · 手', description: '【撇区二键】字根：手', keys: ['R'], platform: 'common' },
  { id: 'wubi98-R-3', category: '五笔98版', functionName: 'R键 · 扌', description: '【撇区二键】字根：扌（提手）', keys: ['R'], platform: 'common' },
  { id: 'wubi98-R-4', category: '五笔98版', functionName: 'R键 · 斤', description: '【撇区二键】字根：斤', keys: ['R'], platform: 'common' },
  { id: 'wubi98-R-5', category: '五笔98版', functionName: 'R键 · 看', description: '【撇区二键】字根：𠂎（看头）', keys: ['R'], platform: 'common' },
  { id: 'wubi98-E-1', category: '五笔98版', functionName: 'E键 · 月', description: '【撇区三键】字根：月', keys: ['E'], platform: 'common' },
  { id: 'wubi98-E-2', category: '五笔98版', functionName: 'E键 · 彡', description: '【撇区三键】字根：彡', keys: ['E'], platform: 'common' },
  { id: 'wubi98-E-3', category: '五笔98版', functionName: 'E键 · 乃', description: '【撇区三键】字根：乃', keys: ['E'], platform: 'common' },
  { id: 'wubi98-E-4', category: '五笔98版', functionName: 'E键 · 用', description: '【撇区三键】字根：用', keys: ['E'], platform: 'common' },
  { id: 'wubi98-E-5', category: '五笔98版', functionName: 'E键 · 豕', description: '【撇区三键】字根：豕（家衣底）', keys: ['E'], platform: 'common' },
  { id: 'wubi98-E-6', category: '五笔98版', functionName: 'E键 · 毛', description: '【撇区三键】字根：毛（98调整）', keys: ['E'], platform: 'common' },
  { id: 'wubi98-W-1', category: '五笔98版', functionName: 'W键 · 人', description: '【撇区四键】字根：人', keys: ['W'], platform: 'common' },
  { id: 'wubi98-W-2', category: '五笔98版', functionName: 'W键 · 八', description: '【撇区四键】字根：八', keys: ['W'], platform: 'common' },
  { id: 'wubi98-W-3', category: '五笔98版', functionName: 'W键 · 癶', description: '【撇区四键】字根：癶（登头）', keys: ['W'], platform: 'common' },
  { id: 'wubi98-W-4', category: '五笔98版', functionName: 'W键 · 几', description: '【撇区四键】字根：几（98调整）', keys: ['W'], platform: 'common' },
  { id: 'wubi98-Q-1', category: '五笔98版', functionName: 'Q键 · 金', description: '【撇区五键】字根：金', keys: ['Q'], platform: 'common' },
  { id: 'wubi98-Q-2', category: '五笔98版', functionName: 'Q键 · 勹', description: '【撇区五键】字根：勹（勺缺）', keys: ['Q'], platform: 'common' },
  { id: 'wubi98-Q-3', category: '五笔98版', functionName: 'Q键 · 鱼', description: '【撇区五键】字根：鱼（无尾鱼）', keys: ['Q'], platform: 'common' },
  { id: 'wubi98-Q-4', category: '五笔98版', functionName: 'Q键 · 乂', description: '【撇区五键】字根：乂', keys: ['Q'], platform: 'common' },
  { id: 'wubi98-Q-5', category: '五笔98版', functionName: 'Q键 · 夕', description: '【撇区五键】字根：夕', keys: ['Q'], platform: 'common' },
  { id: 'wubi98-Q-6', category: '五笔98版', functionName: 'Q键 · 儿', description: '【撇区五键】字根：儿（98调整）', keys: ['Q'], platform: 'common' },
  { id: 'wubi98-Q-7', category: '五笔98版', functionName: 'Q键 · 钅', description: '【撇区五键】字根：钅（金字旁）', keys: ['Q'], platform: 'common' },
  { id: 'wubi98-Y-1', category: '五笔98版', functionName: 'Y键 · 言', description: '【捺区一键】字根：言', keys: ['Y'], platform: 'common' },
  { id: 'wubi98-Y-2', category: '五笔98版', functionName: 'Y键 · 文', description: '【捺区一键】字根：文', keys: ['Y'], platform: 'common' },
  { id: 'wubi98-Y-3', category: '五笔98版', functionName: 'Y键 · 方', description: '【捺区一键】字根：方', keys: ['Y'], platform: 'common' },
  { id: 'wubi98-Y-4', category: '五笔98版', functionName: 'Y键 · 广', description: '【捺区一键】字根：广', keys: ['Y'], platform: 'common' },
  { id: 'wubi98-Y-5', category: '五笔98版', functionName: 'Y键 · 亠', description: '【捺区一键】字根：亠（高头）', keys: ['Y'], platform: 'common' },
  { id: 'wubi98-U-1', category: '五笔98版', functionName: 'U键 · 立', description: '【捺区二键】字根：立', keys: ['U'], platform: 'common' },
  { id: 'wubi98-U-2', category: '五笔98版', functionName: 'U键 · 辛', description: '【捺区二键】字根：辛', keys: ['U'], platform: 'common' },
  { id: 'wubi98-U-3', category: '五笔98版', functionName: 'U键 · 冫', description: '【捺区二键】字根：冫（两点水）', keys: ['U'], platform: 'common' },
  { id: 'wubi98-U-4', category: '五笔98版', functionName: 'U键 · 六', description: '【捺区二键】字根：六', keys: ['U'], platform: 'common' },
  { id: 'wubi98-U-5', category: '五笔98版', functionName: 'U键 · 门', description: '【捺区二键】字根：门', keys: ['U'], platform: 'common' },
  { id: 'wubi98-U-6', category: '五笔98版', functionName: 'U键 · 疒', description: '【捺区二键】字根：疒（病字头）', keys: ['U'], platform: 'common' },
  { id: 'wubi98-U-7', category: '五笔98版', functionName: 'U键 · 羊', description: '【捺区二键】字根：羊（98新增）', keys: ['U'], platform: 'common' },
  { id: 'wubi98-I-1', category: '五笔98版', functionName: 'I键 · 水', description: '【捺区三键】字根：水', keys: ['I'], platform: 'common' },
  { id: 'wubi98-I-2', category: '五笔98版', functionName: 'I键 · 氵', description: '【捺区三键】字根：氵（三点水）', keys: ['I'], platform: 'common' },
  { id: 'wubi98-I-3', category: '五笔98版', functionName: 'I键 · 小', description: '【捺区三键】字根：小', keys: ['I'], platform: 'common' },
  { id: 'wubi98-I-4', category: '五笔98版', functionName: 'I键 · ⺳', description: '【捺区三键】字根：⺳（兴头）', keys: ['I'], platform: 'common' },
  { id: 'wubi98-O-1', category: '五笔98版', functionName: 'O键 · 火', description: '【捺区四键】字根：火', keys: ['O'], platform: 'common' },
  { id: 'wubi98-O-2', category: '五笔98版', functionName: 'O键 · 业', description: '【捺区四键】字根：业（业头）', keys: ['O'], platform: 'common' },
  { id: 'wubi98-O-3', category: '五笔98版', functionName: 'O键 · 灬', description: '【捺区四键】字根：灬（四点底）', keys: ['O'], platform: 'common' },
  { id: 'wubi98-O-4', category: '五笔98版', functionName: 'O键 · 米', description: '【捺区四键】字根：米', keys: ['O'], platform: 'common' },
  { id: 'wubi98-P-1', category: '五笔98版', functionName: 'P键 · 之', description: '【捺区五键】字根：之', keys: ['P'], platform: 'common' },
  { id: 'wubi98-P-2', category: '五笔98版', functionName: 'P键 · 宀', description: '【捺区五键】字根：宀（宝盖头）', keys: ['P'], platform: 'common' },
  { id: 'wubi98-P-3', category: '五笔98版', functionName: 'P键 · 冖', description: '【捺区五键】字根：冖（秃宝盖）', keys: ['P'], platform: 'common' },
  { id: 'wubi98-P-4', category: '五笔98版', functionName: 'P键 · 辶', description: '【捺区五键】字根：辶（走之）', keys: ['P'], platform: 'common' },
  { id: 'wubi98-P-5', category: '五笔98版', functionName: 'P键 · 廴', description: '【捺区五键】字根：廴（建之底）', keys: ['P'], platform: 'common' },
  { id: 'wubi98-N-1', category: '五笔98版', functionName: 'N键 · 已', description: '【折区一键】字根：已', keys: ['N'], platform: 'common' },
  { id: 'wubi98-N-2', category: '五笔98版', functionName: 'N键 · 己', description: '【折区一键】字根：己', keys: ['N'], platform: 'common' },
  { id: 'wubi98-N-3', category: '五笔98版', functionName: 'N键 · 巳', description: '【折区一键】字根：巳', keys: ['N'], platform: 'common' },
  { id: 'wubi98-N-4', category: '五笔98版', functionName: 'N键 · 尸', description: '【折区一键】字根：尸', keys: ['N'], platform: 'common' },
  { id: 'wubi98-N-5', category: '五笔98版', functionName: 'N键 · コ', description: '【折区一键】字根：コ（左框）', keys: ['N'], platform: 'common' },
  { id: 'wubi98-N-6', category: '五笔98版', functionName: 'N键 · 心', description: '【折区一键】字根：心', keys: ['N'], platform: 'common' },
  { id: 'wubi98-N-7', category: '五笔98版', functionName: 'N键 · 忄', description: '【折区一键】字根：忄（竖心旁）', keys: ['N'], platform: 'common' },
  { id: 'wubi98-B-1', category: '五笔98版', functionName: 'B键 · 子', description: '【折区二键】字根：子', keys: ['B'], platform: 'common' },
  { id: 'wubi98-B-2', category: '五笔98版', functionName: 'B键 · 耳', description: '【折区二键】字根：耳', keys: ['B'], platform: 'common' },
  { id: 'wubi98-B-3', category: '五笔98版', functionName: 'B键 · 了', description: '【折区二键】字根：了', keys: ['B'], platform: 'common' },
  { id: 'wubi98-B-4', category: '五笔98版', functionName: 'B键 · 也', description: '【折区二键】字根：也', keys: ['B'], platform: 'common' },
  { id: 'wubi98-B-5', category: '五笔98版', functionName: 'B键 · 乃', description: '【折区二键】字根：乃（98调整）', keys: ['B'], platform: 'common' },
  { id: 'wubi98-B-6', category: '五笔98版', functionName: 'B键 · 凵', description: '【折区二键】字根：凵（框向上）', keys: ['B'], platform: 'common' },
  { id: 'wubi98-B-7', category: '五笔98版', functionName: 'B键 · 卩', description: '【折区二键】字根：卩（单耳）', keys: ['B'], platform: 'common' },
  { id: 'wubi98-B-8', category: '五笔98版', functionName: 'B键 · 阝', description: '【折区二键】字根：阝（双耳）', keys: ['B'], platform: 'common' },
  { id: 'wubi98-V-1', category: '五笔98版', functionName: 'V键 · 女', description: '【折区三键】字根：女', keys: ['V'], platform: 'common' },
  { id: 'wubi98-V-2', category: '五笔98版', functionName: 'V键 · 刀', description: '【折区三键】字根：刀', keys: ['V'], platform: 'common' },
  { id: 'wubi98-V-3', category: '五笔98版', functionName: 'V键 · 九', description: '【折区三键】字根：九', keys: ['V'], platform: 'common' },
  { id: 'wubi98-V-4', category: '五笔98版', functionName: 'V键 · 臼', description: '【折区三键】字根：臼', keys: ['V'], platform: 'common' },
  { id: 'wubi98-V-5', category: '五笔98版', functionName: 'V键 · 彐', description: '【折区三键】字根：彐（山朝西）', keys: ['V'], platform: 'common' },
  { id: 'wubi98-V-6', category: '五笔98版', functionName: 'V键 · 巛', description: '【折区三键】字根：巛（三折）', keys: ['V'], platform: 'common' },
  { id: 'wubi98-C-1', category: '五笔98版', functionName: 'C键 · 又', description: '【折区四键】字根：又', keys: ['C'], platform: 'common' },
  { id: 'wubi98-C-2', category: '五笔98版', functionName: 'C键 · 巴', description: '【折区四键】字根：巴', keys: ['C'], platform: 'common' },
  { id: 'wubi98-C-3', category: '五笔98版', functionName: 'C键 · 马', description: '【折区四键】字根：马', keys: ['C'], platform: 'common' },
  { id: 'wubi98-C-4', category: '五笔98版', functionName: 'C键 · 厶', description: '【折区四键】字根：厶（私字边）', keys: ['C'], platform: 'common' },
  { id: 'wubi98-X-1', category: '五笔98版', functionName: 'X键 · 纟', description: '【折区五键】字根：纟（绞丝旁）', keys: ['X'], platform: 'common' },
  { id: 'wubi98-X-2', category: '五笔98版', functionName: 'X键 · 弓', description: '【折区五键】字根：弓', keys: ['X'], platform: 'common' },
  { id: 'wubi98-X-3', category: '五笔98版', functionName: 'X键 · 匕', description: '【折区五键】字根：匕', keys: ['X'], platform: 'common' },
  { id: 'wubi98-X-4', category: '五笔98版', functionName: 'X键 · 幺', description: '【折区五键】字根：幺', keys: ['X'], platform: 'common' },
  { id: 'wubi98-X-5', category: '五笔98版', functionName: 'X键 · 母', description: '【折区五键】字根：母', keys: ['X'], platform: 'common' },
  { id: 'wubi98-Z-1', category: '五笔98版', functionName: 'Z键 · 万能键', description: '万能学习键，可代替任何字根进行查询', keys: ['Z'], platform: 'common' },

  // 小鹤双拼快捷键（键位为主）
  { id: 'sp-xh-Q', category: '双拼 · 小鹤', functionName: 'Q键', description: '韵母：iu', keys: ['Q'], platform: 'common' },
  { id: 'sp-xh-W', category: '双拼 · 小鹤', functionName: 'W键', description: '韵母：ei', keys: ['W'], platform: 'common' },
  { id: 'sp-xh-E', category: '双拼 · 小鹤', functionName: 'E键', description: '零声母：e', keys: ['E'], platform: 'common' },
  { id: 'sp-xh-R', category: '双拼 · 小鹤', functionName: 'R键', description: '韵母：uan / üan', keys: ['R'], platform: 'common' },
  { id: 'sp-xh-T', category: '双拼 · 小鹤', functionName: 'T键', description: '韵母：ue / üe', keys: ['T'], platform: 'common' },
  { id: 'sp-xh-Y', category: '双拼 · 小鹤', functionName: 'Y键', description: '韵母：un / ün', keys: ['Y'], platform: 'common' },
  { id: 'sp-xh-U', category: '双拼 · 小鹤', functionName: 'U键', description: '声母：sh / 韵母：u', keys: ['U'], platform: 'common' },
  { id: 'sp-xh-I', category: '双拼 · 小鹤', functionName: 'I键', description: '声母：ch / 韵母：i', keys: ['I'], platform: 'common' },
  { id: 'sp-xh-O', category: '双拼 · 小鹤', functionName: 'O键', description: '韵母：uo / o', keys: ['O'], platform: 'common' },
  { id: 'sp-xh-P', category: '双拼 · 小鹤', functionName: 'P键', description: '韵母：ie', keys: ['P'], platform: 'common' },
  { id: 'sp-xh-A', category: '双拼 · 小鹤', functionName: 'A键', description: '零声母：a', keys: ['A'], platform: 'common' },
  { id: 'sp-xh-S', category: '双拼 · 小鹤', functionName: 'S键', description: '韵母：ong / iong', keys: ['S'], platform: 'common' },
  { id: 'sp-xh-D', category: '双拼 · 小鹤', functionName: 'D键', description: '韵母：ai', keys: ['D'], platform: 'common' },
  { id: 'sp-xh-F', category: '双拼 · 小鹤', functionName: 'F键', description: '韵母：en', keys: ['F'], platform: 'common' },
  { id: 'sp-xh-G', category: '双拼 · 小鹤', functionName: 'G键', description: '韵母：eng', keys: ['G'], platform: 'common' },
  { id: 'sp-xh-H', category: '双拼 · 小鹤', functionName: 'H键', description: '韵母：ang', keys: ['H'], platform: 'common' },
  { id: 'sp-xh-J', category: '双拼 · 小鹤', functionName: 'J键', description: '韵母：an', keys: ['J'], platform: 'common' },
  { id: 'sp-xh-K', category: '双拼 · 小鹤', functionName: 'K键', description: '韵母：ing / 韵母：uai', keys: ['K'], platform: 'common' },
  { id: 'sp-xh-L', category: '双拼 · 小鹤', functionName: 'L键', description: '韵母：iang / uang', keys: ['L'], platform: 'common' },
  { id: 'sp-xh-Z', category: '双拼 · 小鹤', functionName: 'Z键', description: '韵母：ou', keys: ['Z'], platform: 'common' },
  { id: 'sp-xh-X', category: '双拼 · 小鹤', functionName: 'X键', description: '韵母：ia / ua', keys: ['X'], platform: 'common' },
  { id: 'sp-xh-C', category: '双拼 · 小鹤', functionName: 'C键', description: '韵母：ao', keys: ['C'], platform: 'common' },
  { id: 'sp-xh-V', category: '双拼 · 小鹤', functionName: 'V键', description: '声母：zh / 韵母：ui / 韵母：ü', keys: ['V'], platform: 'common' },
  { id: 'sp-xh-B', category: '双拼 · 小鹤', functionName: 'B键', description: '韵母：in', keys: ['B'], platform: 'common' },
  { id: 'sp-xh-N', category: '双拼 · 小鹤', functionName: 'N键', description: '韵母：iao', keys: ['N'], platform: 'common' },
  { id: 'sp-xh-M', category: '双拼 · 小鹤', functionName: 'M键', description: '韵母：ian', keys: ['M'], platform: 'common' },

  // 自然码双拼快捷键（键位为主）
  { id: 'sp-zrm-Q', category: '双拼 · 自然码', functionName: 'Q键', description: '韵母：iu', keys: ['Q'], platform: 'common' },
  { id: 'sp-zrm-W', category: '双拼 · 自然码', functionName: 'W键', description: '韵母：ua / ia', keys: ['W'], platform: 'common' },
  { id: 'sp-zrm-E', category: '双拼 · 自然码', functionName: 'E键', description: '零声母：e', keys: ['E'], platform: 'common' },
  { id: 'sp-zrm-R', category: '双拼 · 自然码', functionName: 'R键', description: '韵母：uan / üan', keys: ['R'], platform: 'common' },
  { id: 'sp-zrm-T', category: '双拼 · 自然码', functionName: 'T键', description: '韵母：ue / üe', keys: ['T'], platform: 'common' },
  { id: 'sp-zrm-Y', category: '双拼 · 自然码', functionName: 'Y键', description: '韵母：uai / ing', keys: ['Y'], platform: 'common' },
  { id: 'sp-zrm-U', category: '双拼 · 自然码', functionName: 'U键', description: '声母：sh / 韵母：u', keys: ['U'], platform: 'common' },
  { id: 'sp-zrm-I', category: '双拼 · 自然码', functionName: 'I键', description: '声母：ch / 韵母：i', keys: ['I'], platform: 'common' },
  { id: 'sp-zrm-O', category: '双拼 · 自然码', functionName: 'O键', description: '韵母：uo / o', keys: ['O'], platform: 'common' },
  { id: 'sp-zrm-P', category: '双拼 · 自然码', functionName: 'P键', description: '韵母：un', keys: ['P'], platform: 'common' },
  { id: 'sp-zrm-A', category: '双拼 · 自然码', functionName: 'A键', description: '零声母：a', keys: ['A'], platform: 'common' },
  { id: 'sp-zrm-S', category: '双拼 · 自然码', functionName: 'S键', description: '韵母：ong / iong', keys: ['S'], platform: 'common' },
  { id: 'sp-zrm-D', category: '双拼 · 自然码', functionName: 'D键', description: '韵母：uang / iang', keys: ['D'], platform: 'common' },
  { id: 'sp-zrm-F', category: '双拼 · 自然码', functionName: 'F键', description: '韵母：en', keys: ['F'], platform: 'common' },
  { id: 'sp-zrm-G', category: '双拼 · 自然码', functionName: 'G键', description: '韵母：eng / ng', keys: ['G'], platform: 'common' },
  { id: 'sp-zrm-H', category: '双拼 · 自然码', functionName: 'H键', description: '韵母：ang', keys: ['H'], platform: 'common' },
  { id: 'sp-zrm-J', category: '双拼 · 自然码', functionName: 'J键', description: '韵母：an', keys: ['J'], platform: 'common' },
  { id: 'sp-zrm-K', category: '双拼 · 自然码', functionName: 'K键', description: '韵母：ao', keys: ['K'], platform: 'common' },
  { id: 'sp-zrm-L', category: '双拼 · 自然码', functionName: 'L键', description: '韵母：ai', keys: ['L'], platform: 'common' },
  { id: 'sp-zrm-Z', category: '双拼 · 自然码', functionName: 'Z键', description: '韵母：ei', keys: ['Z'], platform: 'common' },
  { id: 'sp-zrm-X', category: '双拼 · 自然码', functionName: 'X键', description: '韵母：ie', keys: ['X'], platform: 'common' },
  { id: 'sp-zrm-C', category: '双拼 · 自然码', functionName: 'C键', description: '韵母：iao', keys: ['C'], platform: 'common' },
  { id: 'sp-zrm-V', category: '双拼 · 自然码', functionName: 'V键', description: '声母：zh / 韵母：ui', keys: ['V'], platform: 'common' },
  { id: 'sp-zrm-B', category: '双拼 · 自然码', functionName: 'B键', description: '韵母：ou', keys: ['B'], platform: 'common' },
  { id: 'sp-zrm-N', category: '双拼 · 自然码', functionName: 'N键', description: '韵母：in', keys: ['N'], platform: 'common' },
  { id: 'sp-zrm-M', category: '双拼 · 自然码', functionName: 'M键', description: '韵母：ian', keys: ['M'], platform: 'common' },

  // 微软双拼快捷键（键位为主）
  { id: 'sp-ms-Q', category: '双拼 · 微软', functionName: 'Q键', description: '韵母：iu', keys: ['Q'], platform: 'common' },
  { id: 'sp-ms-W', category: '双拼 · 微软', functionName: 'W键', description: '韵母：ua / ia', keys: ['W'], platform: 'common' },
  { id: 'sp-ms-E', category: '双拼 · 微软', functionName: 'E键', description: '零声母：e', keys: ['E'], platform: 'common' },
  { id: 'sp-ms-R', category: '双拼 · 微软', functionName: 'R键', description: '韵母：uan / er', keys: ['R'], platform: 'common' },
  { id: 'sp-ms-T', category: '双拼 · 微软', functionName: 'T键', description: '韵母：ue', keys: ['T'], platform: 'common' },
  { id: 'sp-ms-Y', category: '双拼 · 微软', functionName: 'Y键', description: '韵母：uai / ü', keys: ['Y'], platform: 'common' },
  { id: 'sp-ms-U', category: '双拼 · 微软', functionName: 'U键', description: '声母：sh / 韵母：u', keys: ['U'], platform: 'common' },
  { id: 'sp-ms-I', category: '双拼 · 微软', functionName: 'I键', description: '声母：ch / 韵母：i', keys: ['I'], platform: 'common' },
  { id: 'sp-ms-O', category: '双拼 · 微软', functionName: 'O键', description: '韵母：uo / o', keys: ['O'], platform: 'common' },
  { id: 'sp-ms-P', category: '双拼 · 微软', functionName: 'P键', description: '韵母：un', keys: ['P'], platform: 'common' },
  { id: 'sp-ms-A', category: '双拼 · 微软', functionName: 'A键', description: '零声母：a', keys: ['A'], platform: 'common' },
  { id: 'sp-ms-S', category: '双拼 · 微软', functionName: 'S键', description: '韵母：ong / iong', keys: ['S'], platform: 'common' },
  { id: 'sp-ms-D', category: '双拼 · 微软', functionName: 'D键', description: '韵母：iang / uang', keys: ['D'], platform: 'common' },
  { id: 'sp-ms-F', category: '双拼 · 微软', functionName: 'F键', description: '韵母：en', keys: ['F'], platform: 'common' },
  { id: 'sp-ms-G', category: '双拼 · 微软', functionName: 'G键', description: '韵母：eng', keys: ['G'], platform: 'common' },
  { id: 'sp-ms-H', category: '双拼 · 微软', functionName: 'H键', description: '韵母：ang', keys: ['H'], platform: 'common' },
  { id: 'sp-ms-J', category: '双拼 · 微软', functionName: 'J键', description: '韵母：an', keys: ['J'], platform: 'common' },
  { id: 'sp-ms-K', category: '双拼 · 微软', functionName: 'K键', description: '韵母：ao', keys: ['K'], platform: 'common' },
  { id: 'sp-ms-L', category: '双拼 · 微软', functionName: 'L键', description: '韵母：ai', keys: ['L'], platform: 'common' },
  { id: 'sp-ms-Z', category: '双拼 · 微软', functionName: 'Z键', description: '韵母：ei', keys: ['Z'], platform: 'common' },
  { id: 'sp-ms-X', category: '双拼 · 微软', functionName: 'X键', description: '韵母：ie', keys: ['X'], platform: 'common' },
  { id: 'sp-ms-C', category: '双拼 · 微软', functionName: 'C键', description: '韵母：iao', keys: ['C'], platform: 'common' },
  { id: 'sp-ms-V', category: '双拼 · 微软', functionName: 'V键', description: '声母：zh / 韵母：ui', keys: ['V'], platform: 'common' },
  { id: 'sp-ms-B', category: '双拼 · 微软', functionName: 'B键', description: '韵母：ou', keys: ['B'], platform: 'common' },
  { id: 'sp-ms-N', category: '双拼 · 微软', functionName: 'N键', description: '韵母：in', keys: ['N'], platform: 'common' },
  { id: 'sp-ms-M', category: '双拼 · 微软', functionName: 'M键', description: '韵母：ian', keys: ['M'], platform: 'common' },

  // 搜狗双拼快捷键（键位为主）
  { id: 'sp-sg-Q', category: '双拼 · 搜狗', functionName: 'Q键', description: '韵母：iu', keys: ['Q'], platform: 'common' },
  { id: 'sp-sg-W', category: '双拼 · 搜狗', functionName: 'W键', description: '韵母：ei', keys: ['W'], platform: 'common' },
  { id: 'sp-sg-E', category: '双拼 · 搜狗', functionName: 'E键', description: '零声母：e', keys: ['E'], platform: 'common' },
  { id: 'sp-sg-R', category: '双拼 · 搜狗', functionName: 'R键', description: '韵母：uan / er', keys: ['R'], platform: 'common' },
  { id: 'sp-sg-T', category: '双拼 · 搜狗', functionName: 'T键', description: '韵母：ue / üe', keys: ['T'], platform: 'common' },
  { id: 'sp-sg-Y', category: '双拼 · 搜狗', functionName: 'Y键', description: '韵母：uai / ü', keys: ['Y'], platform: 'common' },
  { id: 'sp-sg-U', category: '双拼 · 搜狗', functionName: 'U键', description: '声母：sh / 韵母：u', keys: ['U'], platform: 'common' },
  { id: 'sp-sg-I', category: '双拼 · 搜狗', functionName: 'I键', description: '声母：ch / 韵母：i', keys: ['I'], platform: 'common' },
  { id: 'sp-sg-O', category: '双拼 · 搜狗', functionName: 'O键', description: '韵母：uo / o', keys: ['O'], platform: 'common' },
  { id: 'sp-sg-P', category: '双拼 · 搜狗', functionName: 'P键', description: '韵母：un', keys: ['P'], platform: 'common' },
  { id: 'sp-sg-A', category: '双拼 · 搜狗', functionName: 'A键', description: '零声母：a', keys: ['A'], platform: 'common' },
  { id: 'sp-sg-S', category: '双拼 · 搜狗', functionName: 'S键', description: '韵母：ong / iong', keys: ['S'], platform: 'common' },
  { id: 'sp-sg-D', category: '双拼 · 搜狗', functionName: 'D键', description: '韵母：iang / uang', keys: ['D'], platform: 'common' },
  { id: 'sp-sg-F', category: '双拼 · 搜狗', functionName: 'F键', description: '韵母：en', keys: ['F'], platform: 'common' },
  { id: 'sp-sg-G', category: '双拼 · 搜狗', functionName: 'G键', description: '韵母：eng', keys: ['G'], platform: 'common' },
  { id: 'sp-sg-H', category: '双拼 · 搜狗', functionName: 'H键', description: '韵母：ang', keys: ['H'], platform: 'common' },
  { id: 'sp-sg-J', category: '双拼 · 搜狗', functionName: 'J键', description: '韵母：an', keys: ['J'], platform: 'common' },
  { id: 'sp-sg-K', category: '双拼 · 搜狗', functionName: 'K键', description: '韵母：ao', keys: ['K'], platform: 'common' },
  { id: 'sp-sg-L', category: '双拼 · 搜狗', functionName: 'L键', description: '韵母：ai', keys: ['L'], platform: 'common' },
  { id: 'sp-sg-Z', category: '双拼 · 搜狗', functionName: 'Z键', description: '韵母：ou', keys: ['Z'], platform: 'common' },
  { id: 'sp-sg-X', category: '双拼 · 搜狗', functionName: 'X键', description: '韵母：ie', keys: ['X'], platform: 'common' },
  { id: 'sp-sg-C', category: '双拼 · 搜狗', functionName: 'C键', description: '韵母：iao', keys: ['C'], platform: 'common' },
  { id: 'sp-sg-V', category: '双拼 · 搜狗', functionName: 'V键', description: '声母：zh / 韵母：ui', keys: ['V'], platform: 'common' },
  { id: 'sp-sg-B', category: '双拼 · 搜狗', functionName: 'B键', description: '韵母：in', keys: ['B'], platform: 'common' },
  { id: 'sp-sg-N', category: '双拼 · 搜狗', functionName: 'N键', description: '韵母：ing', keys: ['N'], platform: 'common' },
  { id: 'sp-sg-M', category: '双拼 · 搜狗', functionName: 'M键', description: '韵母：ian', keys: ['M'], platform: 'common' },

  // WPS 快捷键（与 public/shortcuts/wps.json 保持一致）
  { id: 'wps-new', category: '文件与视图', functionName: '新建文档', description: '创建一个空白的文字文档', keys: ['Ctrl', 'N'], platform: 'win' },
  { id: 'wps-open', category: '文件与视图', functionName: '打开文件', description: '调出对话框选择要打开的文档', keys: ['Ctrl', 'O'], platform: 'win' },
  { id: 'wps-save', category: '文件与视图', functionName: '保存文档', description: '将当前修改写回原文件', keys: ['Ctrl', 'S'], platform: 'win' },
  { id: 'wps-save-as', category: '文件与视图', functionName: '另存为', description: '把当前文档另存为新的文件副本', keys: ['F12'], platform: 'win' },
  { id: 'wps-print', category: '文件与视图', functionName: '打印文档', description: '打开打印设置并预览打印效果', keys: ['Ctrl', 'P'], platform: 'win' },
  { id: 'wps-close', category: '文件与视图', functionName: '关闭文档', description: '关闭当前正在编辑的文档窗口', keys: ['Ctrl', 'W'], platform: 'win' },
  { id: 'wps-select-all', category: '文件与视图', functionName: '全选内容', description: '选中当前文档中的全部文字或对象', keys: ['Ctrl', 'A'], platform: 'win' },
  { id: 'wps-find', category: '文件与视图', functionName: '查找内容', description: '在当前文档中搜索指定文字', keys: ['Ctrl', 'F'], platform: 'win' },
  { id: 'wps-replace', category: '文件与视图', functionName: '替换内容', description: '搜索文字并批量替换为新的内容', keys: ['Ctrl', 'H'], platform: 'win' },
  { id: 'wps-undo', category: '文件与视图', functionName: '撤销操作', description: '回退上一步的编辑动作', keys: ['Ctrl', 'Z'], platform: 'win' },
  { id: 'wps-redo', category: '文件与视图', functionName: '恢复操作', description: '重新执行刚刚撤销的编辑动作', keys: ['Ctrl', 'Y'], platform: 'win' },
  { id: 'wps-help', category: '文件与视图', functionName: '打开帮助', description: '打开当前组件的帮助说明与搜索面板', keys: ['F1'], platform: 'win' },
  { id: 'wps-next-tab', category: '文件与视图', functionName: '下一个文档标签', description: '切换到右侧相邻的文档标签页', keys: ['Ctrl', 'Tab'], platform: 'win' },
  { id: 'wps-prev-tab', category: '文件与视图', functionName: '上一个文档标签', description: '切换到左侧相邻的文档标签页', keys: ['Ctrl', 'Shift', 'Tab'], platform: 'win' },
  { id: 'wps-cut', category: '编辑与排版', functionName: '剪切内容', description: '把选中内容移动到剪贴板', keys: ['Ctrl', 'X'], platform: 'win' },
  { id: 'wps-copy', category: '编辑与排版', functionName: '复制内容', description: '把选中内容复制到剪贴板', keys: ['Ctrl', 'C'], platform: 'win' },
  { id: 'wps-paste', category: '编辑与排版', functionName: '粘贴内容', description: '把剪贴板内容插入光标处', keys: ['Ctrl', 'V'], platform: 'win' },
  { id: 'wps-paste-special', category: '编辑与排版', functionName: '选择性粘贴', description: '以指定格式粘贴剪贴板内容', keys: ['Ctrl', 'Alt', 'V'], platform: 'win' },
  { id: 'wps-bold', category: '编辑与排版', functionName: '加粗文字', description: '为选中文字切换加粗样式', keys: ['Ctrl', 'B'], platform: 'win' },
  { id: 'wps-italic', category: '编辑与排版', functionName: '斜体文字', description: '为选中文字切换倾斜样式', keys: ['Ctrl', 'I'], platform: 'win' },
  { id: 'wps-underline', category: '编辑与排版', functionName: '下划线', description: '为选中文字添加或取消下划线', keys: ['Ctrl', 'U'], platform: 'win' },
  { id: 'wps-font-increase', category: '编辑与排版', functionName: '增大字号', description: '逐级放大选中文字的字号', keys: ['Ctrl', ']'], platform: 'win' },
  { id: 'wps-font-decrease', category: '编辑与排版', functionName: '减小字号', description: '逐级缩小选中文字的字号', keys: ['Ctrl', '['], platform: 'win' },
  { id: 'wps-align-center', category: '编辑与排版', functionName: '居中对齐', description: '让当前段落居中对齐', keys: ['Ctrl', 'E'], platform: 'win' },
  { id: 'wps-align-left', category: '编辑与排版', functionName: '左对齐', description: '让当前段落靠左对齐', keys: ['Ctrl', 'L'], platform: 'win' },
  { id: 'wps-align-right', category: '编辑与排版', functionName: '右对齐', description: '让当前段落靠右对齐', keys: ['Ctrl', 'R'], platform: 'win' },
  { id: 'wps-align-justify', category: '编辑与排版', functionName: '两端对齐', description: '让当前段落两端对齐排满行宽', keys: ['Ctrl', 'J'], platform: 'win' },
  { id: 'wps-link', category: '编辑与排版', functionName: '插入超链接', description: '为选中文字添加可点击的链接', keys: ['Ctrl', 'K'], platform: 'win' },
  { id: 'wps-page-break', category: '编辑与排版', functionName: '插入分页符', description: '在光标处另起一页开始新内容', keys: ['Ctrl', 'Enter'], platform: 'win' },
  { id: 'wps-format-painter', category: '编辑与排版', functionName: '复制格式', description: '拾取选中文字或段落的格式', keys: ['Ctrl', 'Shift', 'C'], platform: 'win' },
  { id: 'wps-paste-format', category: '编辑与排版', functionName: '粘贴格式', description: '把已复制的格式应用到新内容', keys: ['Ctrl', 'Shift', 'V'], platform: 'win' },
  { id: 'wps-font-dialog', category: '编辑与排版', functionName: '打开字体设置', description: '调出字体对话框调整字体与字号', keys: ['Ctrl', 'D'], platform: 'win' },
  { id: 'wps-superscript', category: '编辑与排版', functionName: '设置上标', description: '把选中文字设为上标显示', keys: ['Ctrl', 'Shift', '='], platform: 'win' },
  { id: 'wps-subscript', category: '编辑与排版', functionName: '设置下标', description: '把选中文字设为下标显示', keys: ['Ctrl', '='], platform: 'win' },
  { id: 'wps-decrease-indent', category: '编辑与排版', functionName: '减少缩进', description: '让当前段落向左收回一级缩进', keys: ['Ctrl', 'Shift', 'M'], platform: 'win' },
  { id: 'wps-paragraph-marks', category: '编辑与排版', functionName: '显示段落标记', description: '切换显示空格与回车等排版符号', keys: ['Ctrl', 'Shift', '8'], platform: 'win' },
  { id: 'wps-sum', category: '表格与数据', functionName: '自动求和', description: '为相邻数值区域生成求和公式', keys: ['Alt', '='], platform: 'win' },
  { id: 'wps-edit-cell', category: '表格与数据', functionName: '编辑单元格', description: '进入当前单元格的编辑状态', keys: ['F2'], platform: 'win' },
  { id: 'wps-cell-format', category: '表格与数据', functionName: '设置单元格格式', description: '打开单元格格式对话框', keys: ['Ctrl', '1'], platform: 'win' },
  { id: 'wps-absolute-ref', category: '表格与数据', functionName: '切换绝对引用', description: '在公式中轮换相对与绝对引用', keys: ['F4'], platform: 'win' },
  { id: 'wps-filter', category: '表格与数据', functionName: '开启筛选', description: '为数据表添加自动筛选下拉', keys: ['Ctrl', 'Shift', 'L'], platform: 'win' },
  { id: 'wps-next-sheet', category: '表格与数据', functionName: '下一个工作表', description: '切换到右侧相邻的工作表', keys: ['Ctrl', 'PageDown'], platform: 'win' },
  { id: 'wps-prev-sheet', category: '表格与数据', functionName: '上一个工作表', description: '切换到左侧相邻的工作表', keys: ['Ctrl', 'PageUp'], platform: 'win' },
  { id: 'wps-insert-sheet', category: '表格与数据', functionName: '插入工作表', description: '在当前工作簿中新增一张表', keys: ['Shift', 'F11'], platform: 'win' },
  { id: 'wps-current-date', category: '表格与数据', functionName: '输入当前日期', description: '在单元格中填入系统当前日期', keys: ['Ctrl', ';'], platform: 'win' },
  { id: 'wps-current-time', category: '表格与数据', functionName: '输入当前时间', description: '在单元格中填入系统当前时间', keys: ['Ctrl', 'Shift', ';'], platform: 'win' },
  { id: 'wps-recalc', category: '表格与数据', functionName: '重新计算', description: '强制刷新工作簿中的公式结果', keys: ['F9'], platform: 'win' },
  { id: 'wps-currency-format', category: '表格与数据', functionName: '设为货币格式', description: '给选中单元格套用货币数字格式', keys: ['Ctrl', 'Shift', '$'], platform: 'win' },
  { id: 'wps-percent-format', category: '表格与数据', functionName: '设为百分比格式', description: '给选中单元格套用百分比格式', keys: ['Ctrl', 'Shift', '%'], platform: 'win' },
  { id: 'wps-date-format', category: '表格与数据', functionName: '设为日期格式', description: '给选中单元格套用日期格式', keys: ['Ctrl', 'Shift', '#'], platform: 'win' },
  { id: 'wps-number-format', category: '表格与数据', functionName: '设为数字格式', description: '给选中单元格套用两位小数数字格式', keys: ['Ctrl', 'Shift', '!'], platform: 'win' },
  { id: 'wps-data-end', category: '表格与数据', functionName: '跳到数据区末尾', description: '移动到数据区域右下角的最后一个单元格', keys: ['Ctrl', 'End'], platform: 'win' },
  { id: 'wps-sheet-start', category: '表格与数据', functionName: '跳到工作表开头', description: '移动到当前工作表的起始单元格', keys: ['Ctrl', 'Home'], platform: 'win' },
  { id: 'wps-clear-content', category: '表格与数据', functionName: '清除单元格内容', description: '删除选中单元格里的内容', keys: ['Delete'], platform: 'win' },
  { id: 'wps-delete-cell', category: '表格与数据', functionName: '删除单元格', description: '从表格中删除选中单元格并移动周边', keys: ['Ctrl', '-'], platform: 'win' },
  { id: 'wps-new-slide', category: '演示与放映', functionName: '新建幻灯片', description: '在当前演示文稿中插入空白幻灯片', keys: ['Ctrl', 'M'], platform: 'win' },
  { id: 'wps-slideshow-start', category: '演示与放映', functionName: '从头开始放映', description: '从第一张幻灯片进入放映视图', keys: ['F5'], platform: 'win' },
  { id: 'wps-slideshow-current', category: '演示与放映', functionName: '从当前页放映', description: '从正在编辑的幻灯片开始放映', keys: ['Shift', 'F5'], platform: 'win' },
  { id: 'wps-slideshow-exit', category: '演示与放映', functionName: '退出幻灯片放映', description: '结束放映回到编辑界面', keys: ['Esc'], platform: 'win' },
  { id: 'wps-slide-next', category: '演示与放映', functionName: '下一张幻灯片', description: '放映或编辑时前进到下一页', keys: ['PageDown'], platform: 'win' },
  { id: 'wps-slide-prev', category: '演示与放映', functionName: '上一张幻灯片', description: '放映或编辑时回到前一页', keys: ['PageUp'], platform: 'win' },
  { id: 'wps-group', category: '演示与放映', functionName: '组合对象', description: '把多个选中对象合并为一个组合', keys: ['Ctrl', 'G'], platform: 'win' },
  { id: 'wps-ungroup', category: '演示与放映', functionName: '取消组合', description: '将选中的组合拆回独立对象', keys: ['Ctrl', 'Shift', 'G'], platform: 'win' },
  { id: 'wps-slide-first', category: '演示与放映', functionName: '跳到第一张幻灯片', description: '快速定位到文稿开头的幻灯片', keys: ['Home'], platform: 'win' },
  { id: 'wps-slide-last', category: '演示与放映', functionName: '跳到最后一张幻灯片', description: '快速定位到文稿结尾的幻灯片', keys: ['End'], platform: 'win' },

  // 飞书 快捷键（与 public/shortcuts/feishu.json 保持一致）
  { id: 'feishu-search', category: '全局与导航', functionName: '全局搜索', description: '调出搜索框查找消息与文档', keys: ['Ctrl', 'K'], platform: 'win' },
  { id: 'feishu-page-search', category: '全局与导航', functionName: '页面内查找', description: '在当前页面或文档中定位文字', keys: ['Ctrl', 'F'], platform: 'win' },
  { id: 'feishu-shortcuts', category: '全局与导航', functionName: '查看快捷键', description: '打开快捷键说明面板', keys: ['Ctrl', '/'], platform: 'win' },
  { id: 'feishu-screenshot', category: '全局与导航', functionName: '截取屏幕', description: '启动飞书截图并框选区域', keys: ['Ctrl', 'Shift', 'A'], platform: 'win' },
  { id: 'feishu-record', category: '全局与导航', functionName: '开始录屏', description: '启动屏幕录制并选择录制范围', keys: ['Alt', 'Shift', 'R'], platform: 'win' },
  { id: 'feishu-ocr', category: '全局与导航', functionName: '识别图片文字', description: '对截图或图片提取可复制文字', keys: ['Alt', 'Shift', 'O'], platform: 'win' },
  { id: 'feishu-settings', category: '全局与导航', functionName: '打开设置', description: '进入飞书的偏好设置面板', keys: ['Ctrl', ','], platform: 'win' },
  { id: 'feishu-help', category: '全局与导航', functionName: '打开帮助中心', description: '跳转飞书帮助与使用指引', keys: ['F1'], platform: 'win' },
  { id: 'feishu-status', category: '全局与导航', functionName: '设置个人状态', description: '快速切换在线与忙碌等状态', keys: ['Ctrl', 'Shift', 'Y'], platform: 'win' },
  { id: 'feishu-fullscreen', category: '全局与导航', functionName: '切换全屏', description: '让飞书窗口全屏或还原', keys: ['F11'], platform: 'win' },
  { id: 'feishu-close-tab', category: '全局与导航', functionName: '关闭当前页面', description: '关闭正在查看的标签或页面', keys: ['Ctrl', 'W'], platform: 'win' },
  { id: 'feishu-reopen-tab', category: '全局与导航', functionName: '恢复关闭的标签', description: '重新打开刚刚关闭的页面标签', keys: ['Ctrl', 'Shift', 'T'], platform: 'win' },
  { id: 'feishu-next-tab', category: '全局与导航', functionName: '下一个标签页', description: '切换到右侧相邻的标签页', keys: ['Ctrl', 'Tab'], platform: 'win' },
  { id: 'feishu-prev-tab', category: '全局与导航', functionName: '上一个标签页', description: '切换到左侧相邻的标签页', keys: ['Ctrl', 'Shift', 'Tab'], platform: 'win' },
  { id: 'feishu-copy-link', category: '全局与导航', functionName: '复制页面链接', description: '把当前页面地址复制到剪贴板', keys: ['Ctrl', 'Shift', 'C'], platform: 'win' },
  { id: 'feishu-prev-group', category: '聊天与消息', functionName: '上一个消息分组', description: '在会话列表里跳到上方分组', keys: ['Ctrl', 'Up'], platform: 'win' },
  { id: 'feishu-next-group', category: '聊天与消息', functionName: '下一个消息分组', description: '在会话列表里跳到下方分组', keys: ['Ctrl', 'Down'], platform: 'win' },
  { id: 'feishu-toggle-group', category: '聊天与消息', functionName: '展开或收起分组', description: '折叠或展开当前消息分组', keys: ['Ctrl', 'G'], platform: 'win' },
  { id: 'feishu-prev-unread', category: '聊天与消息', functionName: '上一个未读会话', description: '定位到列表里更早的未读聊天', keys: ['Ctrl', 'Shift', 'Up'], platform: 'win' },
  { id: 'feishu-next-unread', category: '聊天与消息', functionName: '下一个未读会话', description: '定位到列表里下一条未读聊天', keys: ['Ctrl', 'Shift', 'Down'], platform: 'win' },
  { id: 'feishu-complete-chat', category: '聊天与消息', functionName: '标记会话已完成', description: '把当前会话标记为处理完毕', keys: ['Ctrl', 'D'], platform: 'win' },
  { id: 'feishu-doc-bold', category: '文档编辑', functionName: '加粗文字', description: '为选中文字切换加粗样式', keys: ['Ctrl', 'B'], platform: 'win' },
  { id: 'feishu-doc-italic', category: '文档编辑', functionName: '斜体文字', description: '为选中文字切换斜体样式', keys: ['Ctrl', 'I'], platform: 'win' },
  { id: 'feishu-doc-underline', category: '文档编辑', functionName: '下划线', description: '为选中文字添加下划线', keys: ['Ctrl', 'U'], platform: 'win' },
  { id: 'feishu-doc-strike', category: '文档编辑', functionName: '删除线', description: '为选中文字添加删除线', keys: ['Ctrl', 'Shift', 'X'], platform: 'win' },
  { id: 'feishu-indent', category: '文档编辑', functionName: '增加缩进', description: '让当前段落向右缩进一级', keys: ['Ctrl', ']'], platform: 'win' },
  { id: 'feishu-outdent', category: '文档编辑', functionName: '减少缩进', description: '让当前段落向左收回一级', keys: ['Ctrl', '['], platform: 'win' },
  { id: 'feishu-ordered-list', category: '文档编辑', functionName: '有序列表', description: '把当前段落转为编号列表', keys: ['Ctrl', 'Shift', '7'], platform: 'win' },
  { id: 'feishu-bullet-list', category: '文档编辑', functionName: '无序列表', description: '把当前段落转为项目符号列表', keys: ['Ctrl', 'Shift', '8'], platform: 'win' },
  { id: 'feishu-quote', category: '文档编辑', functionName: '引用块', description: '把当前段落转换为引用样式', keys: ['Ctrl', 'Shift', '>'], platform: 'win' },
  { id: 'feishu-undo', category: '文档编辑', functionName: '撤销编辑', description: '回退最近一次文档修改', keys: ['Ctrl', 'Z'], platform: 'win' },
  { id: 'feishu-redo', category: '文档编辑', functionName: '重做编辑', description: '重新执行刚刚撤销的修改', keys: ['Ctrl', 'Shift', 'Z'], platform: 'win' },
  { id: 'feishu-mic', category: '会议控制', functionName: '开关麦克风', description: '在会议中静音或解除静音', keys: ['Alt', 'Shift', 'D'], platform: 'win' },
  { id: 'feishu-camera', category: '会议控制', functionName: '开关摄像头', description: '在会议中开启或关闭视频', keys: ['Alt', 'Shift', 'N'], platform: 'win' },
  { id: 'feishu-meeting-fullscreen', category: '会议控制', functionName: '会议全屏', description: '让当前会议画面进入全屏', keys: ['Ctrl', 'Shift', 'F'], platform: 'win' },
  { id: 'feishu-meeting-minimize', category: '会议控制', functionName: '最小化会议', description: '把会议窗口缩到后台继续会议', keys: ['Ctrl', 'Shift', 'M'], platform: 'win' },
  { id: 'feishu-sort', category: '表格操作', functionName: '排序数据', description: '按选定列升序或降序排列记录', keys: ['Alt', 'Shift', 'F'], platform: 'win' },
  { id: 'feishu-filter', category: '表格操作', functionName: '筛选数据', description: '按条件过滤表格中显示的行', keys: ['Alt', 'Shift', 'L'], platform: 'win' },
  { id: 'feishu-find-replace', category: '表格操作', functionName: '查找和替换', description: '在表格中搜索并替换指定内容', keys: ['Ctrl', 'Shift', 'H'], platform: 'win' },
  { id: 'feishu-sheet-list', category: '表格操作', functionName: '查看工作表列表', description: '展开全部工作表便于切换', keys: ['Alt', 'Shift', 'K'], platform: 'win' },
  { id: 'feishu-edit-cell', category: '表格操作', functionName: '编辑单元格', description: '进入当前单元格的编辑状态', keys: ['F2'], platform: 'win' },
  { id: 'feishu-cell-newline', category: '表格操作', functionName: '单元格内换行', description: '在同一个单元格里插入换行', keys: ['Alt', 'Enter'], platform: 'win' },
  { id: 'feishu-new-sheet', category: '表格操作', functionName: '新增工作表', description: '在表格文档中新建一张工作表', keys: ['Shift', 'F11'], platform: 'win' },
  { id: 'feishu-add-comment', category: '表格操作', functionName: '添加评论', description: '为选中单元格插入批注或评论', keys: ['Ctrl', 'Alt', 'M'], platform: 'win' },
  { id: 'feishu-paste-values', category: '表格操作', functionName: '仅粘贴值', description: '只粘贴内容而不带原有格式', keys: ['Ctrl', 'Shift', 'V'], platform: 'win' },
  { id: 'feishu-paste-format-only', category: '表格操作', functionName: '仅粘贴格式', description: '只把源单元格格式套过来', keys: ['Ctrl', 'Alt', 'V'], platform: 'win' },
  { id: 'feishu-absolute-ref', category: '表格操作', functionName: '切换绝对引用', description: '在单元格引用前切换锁定符号', keys: ['F4'], platform: 'win' },

  // Figma 快捷键（与 public/shortcuts/figma.json 保持一致）
  { id: 'figma-move-tool', category: '工具与选择', functionName: '移动工具', description: '切换为选择和移动图层模式', keys: ['V'], platform: 'win' },
  { id: 'figma-frame-tool', category: '工具与选择', functionName: '画框工具', description: '在画布上创建画框或容器', keys: ['F'], platform: 'win' },
  { id: 'figma-pen-tool', category: '工具与选择', functionName: '钢笔工具', description: '用钢笔绘制自定义矢量路径', keys: ['P'], platform: 'win' },
  { id: 'figma-text-tool', category: '工具与选择', functionName: '文字工具', description: '在画布上点击并输入文本', keys: ['T'], platform: 'win' },
  { id: 'figma-rectangle-tool', category: '工具与选择', functionName: '矩形工具', description: '拖拽绘制矩形形状', keys: ['R'], platform: 'win' },
  { id: 'figma-ellipse-tool', category: '工具与选择', functionName: '椭圆工具', description: '拖拽绘制圆形或椭圆', keys: ['O'], platform: 'win' },
  { id: 'figma-line-tool', category: '工具与选择', functionName: '直线工具', description: '绘制一条可调整的直线', keys: ['L'], platform: 'win' },
  { id: 'figma-select-all', category: '工具与选择', functionName: '全选图层', description: '选中画布里的全部对象', keys: ['Ctrl', 'A'], platform: 'win' },
  { id: 'figma-deselect', category: '工具与选择', functionName: '取消选择', description: '清空当前选中的图层', keys: ['Esc'], platform: 'win' },
  { id: 'figma-select-child', category: '工具与选择', functionName: '选择子图层', description: '进入并选中当前图层里的子元素', keys: ['Enter'], platform: 'win' },
  { id: 'figma-select-parent', category: '工具与选择', functionName: '选择父图层', description: '从当前元素跳到它的父级图层', keys: ['Shift', 'Enter'], platform: 'win' },
  { id: 'figma-next-layer', category: '工具与选择', functionName: '选择下一个图层', description: '按层级顺序切换到下一个图层', keys: ['Tab'], platform: 'win' },
  { id: 'figma-prev-layer', category: '工具与选择', functionName: '选择上一个图层', description: '按层级顺序切换到上一个图层', keys: ['Shift', 'Tab'], platform: 'win' },
  { id: 'figma-group', category: '编辑与排列', functionName: '编组选中图层', description: '把多个图层合并进一个组', keys: ['Ctrl', 'G'], platform: 'win' },
  { id: 'figma-ungroup', category: '编辑与排列', functionName: '取消编组', description: '把选中的组拆回独立图层', keys: ['Ctrl', 'Shift', 'G'], platform: 'win' },
  { id: 'figma-frame-selection', category: '编辑与排列', functionName: '为选区添加画框', description: '用新画框包住当前选中的内容', keys: ['Ctrl', 'Alt', 'G'], platform: 'win' },
  { id: 'figma-toggle-visible', category: '编辑与排列', functionName: '显示或隐藏选区', description: '切换选中图层的可见状态', keys: ['Ctrl', 'Shift', 'H'], platform: 'win' },
  { id: 'figma-toggle-lock', category: '编辑与排列', functionName: '锁定或解锁选区', description: '防止选中图层被误移动或修改', keys: ['Ctrl', 'Shift', 'L'], platform: 'win' },
  { id: 'figma-duplicate', category: '编辑与排列', functionName: '原位复制图层', description: '在原有位置生成一份相同图层', keys: ['Ctrl', 'D'], platform: 'win' },
  { id: 'figma-rename', category: '编辑与排列', functionName: '重命名图层', description: '给当前选中的图层修改名称', keys: ['Ctrl', 'R'], platform: 'win' },
  { id: 'figma-delete', category: '编辑与排列', functionName: '删除图层', description: '移除当前选中的图层', keys: ['Delete'], platform: 'win' },
  { id: 'figma-copy', category: '编辑与排列', functionName: '复制图层', description: '把选中图层复制到剪贴板', keys: ['Ctrl', 'C'], platform: 'win' },
  { id: 'figma-cut', category: '编辑与排列', functionName: '剪切图层', description: '把选中图层剪切到剪贴板', keys: ['Ctrl', 'X'], platform: 'win' },
  { id: 'figma-paste', category: '编辑与排列', functionName: '粘贴图层', description: '把剪贴板里的图层贴到画布', keys: ['Ctrl', 'V'], platform: 'win' },
  { id: 'figma-paste-over', category: '编辑与排列', functionName: '粘贴覆盖选区', description: '用剪贴板内容替换选中图层', keys: ['Ctrl', 'Shift', 'V'], platform: 'win' },
  { id: 'figma-copy-style', category: '编辑与排列', functionName: '复制样式属性', description: '复制选中对象的填充与描边等样式', keys: ['Ctrl', 'Alt', 'C'], platform: 'win' },
  { id: 'figma-paste-style', category: '编辑与排列', functionName: '粘贴样式属性', description: '把复制好的样式套用到选区', keys: ['Ctrl', 'Alt', 'V'], platform: 'win' },
  { id: 'figma-bring-forward', category: '编辑与排列', functionName: '上移一层', description: '让选中图层向前移动一个层级', keys: ['Ctrl', ']'], platform: 'win' },
  { id: 'figma-send-backward', category: '编辑与排列', functionName: '下移一层', description: '让选中图层向后移动一个层级', keys: ['Ctrl', '['], platform: 'win' },
  { id: 'figma-bring-to-front', category: '编辑与排列', functionName: '置于顶层', description: '把选中图层移到最前面', keys: ['Ctrl', 'Shift', ']'], platform: 'win' },
  { id: 'figma-send-to-back', category: '编辑与排列', functionName: '置于底层', description: '把选中图层移到最后面', keys: ['Ctrl', 'Shift', '['], platform: 'win' },
  { id: 'figma-tidy', category: '编辑与排列', functionName: '整理选区', description: '清理多余间距并对齐选中图层', keys: ['Ctrl', 'Alt', 'T'], platform: 'win' },
  { id: 'figma-create-component', category: '组件与导出', functionName: '创建组件', description: '把选中图层变为可复用组件', keys: ['Ctrl', 'Alt', 'K'], platform: 'win' },
  { id: 'figma-detach-instance', category: '组件与导出', functionName: '分离实例', description: '让组件实例变回普通图层', keys: ['Ctrl', 'Alt', 'B'], platform: 'win' },
  { id: 'figma-export', category: '组件与导出', functionName: '导出所选内容', description: '为选中图层准备导出资源', keys: ['Ctrl', 'Shift', 'E'], platform: 'win' },
  { id: 'figma-outline-stroke', category: '组件与导出', functionName: '轮廓化描边', description: '把描边转成可编辑的矢量轮廓', keys: ['Ctrl', 'Shift', 'O'], platform: 'win' },
  { id: 'figma-flatten', category: '组件与导出', functionName: '合并为矢量图形', description: '把多个形状合并成一个矢量路径', keys: ['Ctrl', 'E'], platform: 'win' },
  { id: 'figma-place-image', category: '组件与导出', functionName: '放置图片', description: '打开文件框插入图片素材', keys: ['Ctrl', 'Shift', 'K'], platform: 'win' },
  { id: 'figma-show-components', category: '组件与导出', functionName: '显示组件面板', description: '定位到可用的组件与资源', keys: ['Alt', '2'], platform: 'win' },
  { id: 'figma-quick-actions', category: '组件与导出', functionName: '打开快速操作', description: '唤出搜索框执行各类命令', keys: ['Ctrl', 'K'], platform: 'win' },
  { id: 'figma-shortcuts-panel', category: '组件与导出', functionName: '打开快捷键面板', description: '显示键盘快捷键速查窗口', keys: ['Ctrl', 'Shift', '?'], platform: 'win' },
  { id: 'figma-toggle-ui', category: '视图与缩放', functionName: '显示或隐藏界面', description: '隐藏工具栏查看完整画布', keys: ['Ctrl', '\\'], platform: 'win' },
  { id: 'figma-toggle-rulers', category: '视图与缩放', functionName: '显示或隐藏标尺', description: '在画布边缘显示测量标尺', keys: ['Shift', 'R'], platform: 'win' },
  { id: 'figma-outline-view', category: '视图与缩放', functionName: '显示轮廓视图', description: '用线框方式查看所有图层', keys: ['Ctrl', 'Y'], platform: 'win' },
  { id: 'figma-pixel-preview', category: '视图与缩放', functionName: '进入像素预览', description: '按像素密度预览设计效果', keys: ['Ctrl', 'P'], platform: 'win' },
  { id: 'figma-pixel-grid', category: '视图与缩放', functionName: '显示或隐藏像素网格', description: '开关画布上的像素对齐网格', keys: ['Ctrl', '\''], platform: 'win' },
  { id: 'figma-zoom-in', category: '视图与缩放', functionName: '放大画布', description: '拉近当前视图的比例', keys: ['Ctrl', '+'], platform: 'win' },
  { id: 'figma-zoom-out', category: '视图与缩放', functionName: '缩小画布', description: '拉远当前视图的比例', keys: ['Ctrl', '-'], platform: 'win' },
  { id: 'figma-zoom-100', category: '视图与缩放', functionName: '缩放到 100%', description: '把画布恢复到实际像素大小', keys: ['Shift', '0'], platform: 'win' },
  { id: 'figma-zoom-fit-all', category: '视图与缩放', functionName: '缩放到全部内容', description: '让所有设计图层完整填满窗口', keys: ['Shift', '1'], platform: 'win' },
  { id: 'figma-zoom-fit-selection', category: '视图与缩放', functionName: '缩放到所选内容', description: '让当前选区完整填满窗口', keys: ['Shift', '2'], platform: 'win' },
  { id: 'figma-text-bold', category: '文本排版', functionName: '加粗文字', description: '为富文本选区切换加粗', keys: ['Ctrl', 'B'], platform: 'win' },
  { id: 'figma-text-italic', category: '文本排版', functionName: '斜体文字', description: '为富文本选区切换斜体', keys: ['Ctrl', 'I'], platform: 'win' },
  { id: 'figma-text-underline', category: '文本排版', functionName: '下划线文字', description: '为富文本选区添加下划线', keys: ['Ctrl', 'U'], platform: 'win' },
  { id: 'figma-text-increase', category: '文本排版', functionName: '增大字号', description: '将选中文字的字号调大一级', keys: ['Ctrl', 'Shift', '>'], platform: 'win' },
  { id: 'figma-text-decrease', category: '文本排版', functionName: '减小字号', description: '将选中文字的字号调小一级', keys: ['Ctrl', 'Shift', '<'], platform: 'win' },
  { id: 'figma-undo', category: '文本排版', functionName: '撤销操作', description: '撤销最近一次画布修改', keys: ['Ctrl', 'Z'], platform: 'win' },
  { id: 'figma-redo', category: '文本排版', functionName: '重做操作', description: '恢复刚刚撤销的画布修改', keys: ['Ctrl', 'Shift', 'Z'], platform: 'win' },

  // Notion 快捷键（与 public/shortcuts/notion.json 保持一致）
  { id: 'notion-new-page', category: '页面与导航', functionName: '新建页面', description: '在工作区中创建空白页面', keys: ['Ctrl', 'N'], platform: 'win' },
  { id: 'notion-new-window', category: '页面与导航', functionName: '新建窗口', description: '打开一个新的 Notion 应用窗口', keys: ['Ctrl', 'Shift', 'N'], platform: 'win' },
  { id: 'notion-new-tab', category: '页面与导航', functionName: '新建标签页', description: '在当前窗口中再开一个标签', keys: ['Ctrl', 'T'], platform: 'win' },
  { id: 'notion-reopen-tab', category: '页面与导航', functionName: '恢复关闭的标签', description: '重新打开刚关掉的标签页', keys: ['Ctrl', 'Shift', 'T'], platform: 'win' },
  { id: 'notion-search', category: '页面与导航', functionName: '搜索或跳转', description: '快速搜索页面并直接前往', keys: ['Ctrl', 'P'], platform: 'win' },
  { id: 'notion-page-search', category: '页面与导航', functionName: '页内查找', description: '在当前页面里查找指定文字', keys: ['Ctrl', 'F'], platform: 'win' },
  { id: 'notion-copy-link', category: '页面与导航', functionName: '复制页面链接', description: '把当前页面链接复制到剪贴板', keys: ['Ctrl', 'L'], platform: 'win' },
  { id: 'notion-back', category: '页面与导航', functionName: '返回上一页', description: '回到浏览历史中的前一个页面', keys: ['Ctrl', '['], platform: 'win' },
  { id: 'notion-forward', category: '页面与导航', functionName: '前往下一页', description: '前进到浏览历史中的后一个页面', keys: ['Ctrl', ']'], platform: 'win' },
  { id: 'notion-toggle-theme', category: '页面与导航', functionName: '切换深浅色模式', description: '在浅色与深色主题间切换', keys: ['Ctrl', 'Shift', 'L'], platform: 'win' },
  { id: 'notion-bold', category: '文本与块编辑', functionName: '加粗文字', description: '为选中文字切换加粗样式', keys: ['Ctrl', 'B'], platform: 'win' },
  { id: 'notion-italic', category: '文本与块编辑', functionName: '斜体文字', description: '为选中文字切换斜体样式', keys: ['Ctrl', 'I'], platform: 'win' },
  { id: 'notion-underline', category: '文本与块编辑', functionName: '下划线文字', description: '为选中文字添加下划线', keys: ['Ctrl', 'U'], platform: 'win' },
  { id: 'notion-strikethrough', category: '文本与块编辑', functionName: '删除线文字', description: '为选中文字添加删除线', keys: ['Ctrl', 'Shift', 'S'], platform: 'win' },
  { id: 'notion-add-link', category: '文本与块编辑', functionName: '添加链接', description: '给选中文字附加超链接地址', keys: ['Ctrl', 'K'], platform: 'win' },
  { id: 'notion-inline-code', category: '文本与块编辑', functionName: '行内代码', description: '把选中文字标记为行内代码', keys: ['Ctrl', 'E'], platform: 'win' },
  { id: 'notion-add-comment', category: '文本与块编辑', functionName: '添加评论', description: '为当前内容添加一条评论', keys: ['Ctrl', 'Shift', 'M'], platform: 'win' },
  { id: 'notion-copy', category: '文本与块编辑', functionName: '复制内容', description: '把选中文字或块复制到剪贴板', keys: ['Ctrl', 'C'], platform: 'win' },
  { id: 'notion-paste', category: '文本与块编辑', functionName: '粘贴内容', description: '把剪贴板内容插入当前位置', keys: ['Ctrl', 'V'], platform: 'win' },
  { id: 'notion-cut', category: '文本与块编辑', functionName: '剪切内容', description: '把选中文字或块剪切到剪贴板', keys: ['Ctrl', 'X'], platform: 'win' },
  { id: 'notion-undo', category: '文本与块编辑', functionName: '撤销操作', description: '回退最近一次编辑动作', keys: ['Ctrl', 'Z'], platform: 'win' },
  { id: 'notion-redo', category: '文本与块编辑', functionName: '重做操作', description: '重新执行被撤销的编辑动作', keys: ['Ctrl', 'Shift', 'Z'], platform: 'win' },
  { id: 'notion-select-block', category: '文本与块编辑', functionName: '选中当前文本块', description: '只选中光标所在的这一段文本', keys: ['Ctrl', 'A'], platform: 'win' },
  { id: 'notion-duplicate-block', category: '文本与块编辑', functionName: '复制当前块', description: '在下方生成同样的内容块', keys: ['Ctrl', 'D'], platform: 'win' },
  { id: 'notion-block-menu', category: '文本与块编辑', functionName: '打开块菜单', description: '调出六点菜单做块操作', keys: ['Ctrl', '/'], platform: 'win' },
  { id: 'notion-open-block', category: '文本与块编辑', functionName: '打开或切换当前块', description: '展开或进入光标所在的块', keys: ['Ctrl', 'Enter'], platform: 'win' },
  { id: 'notion-last-color', category: '文本与块编辑', functionName: '套用上次文字颜色', description: '给选中文字沿用最近使用的颜色', keys: ['Ctrl', 'Shift', 'H'], platform: 'win' },
  { id: 'notion-toggle-all-collapse', category: '文本与块编辑', functionName: '展开或收起全部折叠块', description: '一次性开关当前页面所有折叠内容', keys: ['Ctrl', 'Alt', 'T'], platform: 'win' },
  { id: 'notion-up-level', category: '文本与块编辑', functionName: '返回上一级页面', description: '从子页面回到它的父级页面', keys: ['Ctrl', 'Shift', 'U'], platform: 'win' },
  { id: 'notion-move-block-up', category: '文本与块编辑', functionName: '向上移动选中块', description: '把选中的内容块上移一行', keys: ['Ctrl', 'Shift', 'Up'], platform: 'win' },
  { id: 'notion-move-block-down', category: '文本与块编辑', functionName: '向下移动选中块', description: '把选中的内容块下移一行', keys: ['Ctrl', 'Shift', 'Down'], platform: 'win' },
  { id: 'notion-block-text', category: '块快捷创建', functionName: '创建文本块', description: '把当前行转成普通文本块', keys: ['Ctrl', 'Shift', '0'], platform: 'win' },
  { id: 'notion-block-h1', category: '块快捷创建', functionName: '创建一级标题', description: '把当前行转成一级标题', keys: ['Ctrl', 'Shift', '1'], platform: 'win' },
  { id: 'notion-block-h2', category: '块快捷创建', functionName: '创建二级标题', description: '把当前行转成二级标题', keys: ['Ctrl', 'Shift', '2'], platform: 'win' },
  { id: 'notion-block-h3', category: '块快捷创建', functionName: '创建三级标题', description: '把当前行转成三级标题', keys: ['Ctrl', 'Shift', '3'], platform: 'win' },
  { id: 'notion-block-todo', category: '块快捷创建', functionName: '创建待办复选框', description: '把当前行转成可勾选的待办项', keys: ['Ctrl', 'Shift', '4'], platform: 'win' },
  { id: 'notion-block-bullet', category: '块快捷创建', functionName: '创建项目符号列表', description: '把当前行转成圆点列表', keys: ['Ctrl', 'Shift', '5'], platform: 'win' },
  { id: 'notion-block-number', category: '块快捷创建', functionName: '创建编号列表', description: '把当前行转成带序号的列表', keys: ['Ctrl', 'Shift', '6'], platform: 'win' },
  { id: 'notion-block-toggle', category: '块快捷创建', functionName: '创建折叠列表', description: '把当前行转成可展开的折叠块', keys: ['Ctrl', 'Shift', '7'], platform: 'win' },
  { id: 'notion-block-code', category: '块快捷创建', functionName: '创建代码块', description: '把当前行转成代码样式块', keys: ['Ctrl', 'Shift', '8'], platform: 'win' },
  { id: 'notion-block-page', category: '块快捷创建', functionName: '转成新页面', description: '把当前行内容设为独立子页面', keys: ['Ctrl', 'Shift', '9'], platform: 'win' },
  { id: 'notion-escape-select', category: '选择与移动', functionName: '选中当前块或取消选择', description: '在编辑与块选中之间切换', keys: ['Esc'], platform: 'win' },
  { id: 'notion-edit-block', category: '选择与移动', functionName: '编辑选中的文本块', description: '进入选中块的文字编辑状态', keys: ['Enter'], platform: 'win' },
  { id: 'notion-line-break', category: '选择与移动', functionName: '在块内换行', description: '在当前块内部另起一行', keys: ['Shift', 'Enter'], platform: 'win' },
  { id: 'notion-indent-block', category: '选择与移动', functionName: '缩进并嵌套当前块', description: '把当前块变成上一块的下级', keys: ['Tab'], platform: 'win' },
  { id: 'notion-outdent-block', category: '选择与移动', functionName: '取消当前块的嵌套', description: '把嵌套块退回上一层级', keys: ['Shift', 'Tab'], platform: 'win' },
  { id: 'notion-delete-block', category: '选择与移动', functionName: '删除选中的块', description: '删除当前选中的内容块', keys: ['Backspace'], platform: 'win' },

  // Premiere Pro 快捷键（与 public/shortcuts/premiere.json 保持一致）
  { id: 'premiere-new-project', category: '项目与文件', functionName: '新建项目', description: '创建一个全新的剪辑项目', keys: ['Ctrl', 'Alt', 'N'], platform: 'win' },
  { id: 'premiere-new-sequence', category: '项目与文件', functionName: '新建序列', description: '为项目添加新的时间线序列', keys: ['Ctrl', 'N'], platform: 'win' },
  { id: 'premiere-open-project', category: '项目与文件', functionName: '打开项目', description: '选择已有项目文件继续剪辑', keys: ['Ctrl', 'O'], platform: 'win' },
  { id: 'premiere-close', category: '项目与文件', functionName: '关闭项目或面板', description: '关闭当前项目或活动面板', keys: ['Ctrl', 'W'], platform: 'win' },
  { id: 'premiere-save', category: '项目与文件', functionName: '保存项目', description: '把当前工程修改写入磁盘', keys: ['Ctrl', 'S'], platform: 'win' },
  { id: 'premiere-save-as', category: '项目与文件', functionName: '另存为', description: '把项目保存为新的文件名', keys: ['Ctrl', 'Shift', 'S'], platform: 'win' },
  { id: 'premiere-save-copy', category: '项目与文件', functionName: '保存项目副本', description: '在保留原文件的同时另存一份', keys: ['Ctrl', 'Alt', 'S'], platform: 'win' },
  { id: 'premiere-import', category: '项目与文件', functionName: '导入素材', description: '把视频音频等文件放进项目', keys: ['Ctrl', 'I'], platform: 'win' },
  { id: 'premiere-export-media', category: '项目与文件', functionName: '导出媒体', description: '打开媒体导出界面输出成片', keys: ['Ctrl', 'M'], platform: 'win' },
  { id: 'premiere-queue-encoder', category: '项目与文件', functionName: '发送到媒体编码器', description: '把当前序列加入编码队列', keys: ['Alt', 'Shift', 'M'], platform: 'win' },
  { id: 'premiere-properties', category: '项目与文件', functionName: '查看所选素材属性', description: '打开素材的详细属性面板', keys: ['Ctrl', 'Shift', 'H'], platform: 'win' },
  { id: 'premiere-quit', category: '项目与文件', functionName: '退出软件', description: '关闭项目并退出 Premiere', keys: ['Ctrl', 'Q'], platform: 'win' },
  { id: 'premiere-undo', category: '编辑与属性', functionName: '撤销操作', description: '撤销最近一次剪辑操作', keys: ['Ctrl', 'Z'], platform: 'win' },
  { id: 'premiere-redo', category: '编辑与属性', functionName: '重做操作', description: '恢复被撤销的剪辑操作', keys: ['Ctrl', 'Shift', 'Z'], platform: 'win' },
  { id: 'premiere-cut', category: '编辑与属性', functionName: '剪切', description: '把选中的片段移到剪贴板', keys: ['Ctrl', 'X'], platform: 'win' },
  { id: 'premiere-copy', category: '编辑与属性', functionName: '复制', description: '把选中的片段复制到剪贴板', keys: ['Ctrl', 'C'], platform: 'win' },
  { id: 'premiere-paste', category: '编辑与属性', functionName: '粘贴', description: '把剪贴板片段贴到时间线', keys: ['Ctrl', 'V'], platform: 'win' },
  { id: 'premiere-paste-attributes', category: '编辑与属性', functionName: '粘贴属性', description: '把源片段的属性套到目标上', keys: ['Ctrl', 'Alt', 'V'], platform: 'win' },
  { id: 'premiere-clear', category: '编辑与属性', functionName: '清除所选', description: '把选中的片段从序列中移除', keys: ['Delete'], platform: 'win' },
  { id: 'premiere-ripple-delete', category: '编辑与属性', functionName: '波纹删除', description: '删除片段并自动合拢空位', keys: ['Shift', 'Delete'], platform: 'win' },
  { id: 'premiere-duplicate', category: '编辑与属性', functionName: '复制片段', description: '快速为选中片段生成副本', keys: ['Ctrl', 'Shift', '/'], platform: 'win' },
  { id: 'premiere-select-all', category: '编辑与属性', functionName: '全选片段', description: '选中时间线里全部片段', keys: ['Ctrl', 'A'], platform: 'win' },
  { id: 'premiere-deselect-all', category: '编辑与属性', functionName: '取消全选', description: '清空时间线上的选择状态', keys: ['Ctrl', 'Shift', 'A'], platform: 'win' },
  { id: 'premiere-find', category: '编辑与属性', functionName: '查找素材', description: '在项目里按要求搜索素材', keys: ['Ctrl', 'F'], platform: 'win' },
  { id: 'premiere-edit-source', category: '编辑与属性', functionName: '在源监视器中编辑', description: '把选中片段送到源监视器', keys: ['Ctrl', 'E'], platform: 'win' },
  { id: 'premiere-keyboard-shortcuts', category: '编辑与属性', functionName: '打开键盘快捷键设置', description: '进入快捷键自定义对话框', keys: ['Ctrl', 'Alt', 'K'], platform: 'win' },
  { id: 'premiere-make-subclip', category: '剪辑与轨道', functionName: '创建子剪辑', description: '从源素材中截取一段新片段', keys: ['Ctrl', 'U'], platform: 'win' },
  { id: 'premiere-audio-gain', category: '剪辑与轨道', functionName: '调整音频增益', description: '打开选中音频的音量调节', keys: ['G'], platform: 'win' },
  { id: 'premiere-speed-duration', category: '剪辑与轨道', functionName: '调整速度与持续时间', description: '改变选中片段播放快慢', keys: ['Ctrl', 'R'], platform: 'win' },
  { id: 'premiere-insert', category: '剪辑与轨道', functionName: '插入片段', description: '把剪辑插入时间线并后推后续', keys: [','], platform: 'win' },
  { id: 'premiere-overwrite', category: '剪辑与轨道', functionName: '覆盖片段', description: '在播放头位置覆盖已有内容', keys: ['.'], platform: 'win' },
  { id: 'premiere-link', category: '剪辑与轨道', functionName: '链接音视频', description: '把选中的视频与音频关联起来', keys: ['Ctrl', 'L'], platform: 'win' },
  { id: 'premiere-group', category: '剪辑与轨道', functionName: '编组', description: '把多个片段合并成一个整体', keys: ['Ctrl', 'G'], platform: 'win' },
  { id: 'premiere-ungroup', category: '剪辑与轨道', functionName: '取消编组', description: '把片段组拆成独立片段', keys: ['Ctrl', 'Shift', 'G'], platform: 'win' },
  { id: 'premiere-enable-clip', category: '剪辑与轨道', functionName: '启用或禁用片段', description: '切换选中片段是否参与输出', keys: ['Shift', 'E'], platform: 'win' },
  { id: 'premiere-nest', category: '剪辑与轨道', functionName: '封装为子序列', description: '把选中片段合并成新的子序列', keys: ['Shift', 'U'], platform: 'win' },
  { id: 'premiere-render-effects', category: '序列与时间线', functionName: '渲染选入点到出点效果', description: '对入出点区间的效果进行预览渲染', keys: ['Enter'], platform: 'win' },
  { id: 'premiere-match-frame', category: '序列与时间线', functionName: '匹配帧', description: '按源素材位置对齐当前播放头', keys: ['F'], platform: 'win' },
  { id: 'premiere-reverse-match-frame', category: '序列与时间线', functionName: '反向匹配帧', description: '把播放头对齐到源片段的第零帧', keys: ['Shift', 'R'], platform: 'win' },
  { id: 'premiere-add-edit', category: '序列与时间线', functionName: '添加编辑', description: '在所有目标轨道上切开片段', keys: ['Ctrl', 'K'], platform: 'win' },
  { id: 'premiere-add-edit-all', category: '序列与时间线', functionName: '在所有轨道添加编辑', description: '在播放头处切分所有尚未切开的轨道', keys: ['Ctrl', 'Shift', 'K'], platform: 'win' },
  { id: 'premiere-trim-edit', category: '序列与时间线', functionName: '修剪编辑', description: '以修剪模式调整切点两侧长度', keys: ['Shift', 'T'], platform: 'win' },
  { id: 'premiere-extend-edit', category: '序列与时间线', functionName: '延伸所选编辑', description: '把选中的切点延伸到播放头', keys: ['E'], platform: 'win' },
  { id: 'premiere-video-transition', category: '序列与时间线', functionName: '应用视频过渡', description: '在选中切点加入默认视频过渡', keys: ['Ctrl', 'D'], platform: 'win' },
  { id: 'premiere-audio-transition', category: '序列与时间线', functionName: '应用音频过渡', description: '在选中切点加入默认音频过渡', keys: ['Ctrl', 'Shift', 'D'], platform: 'win' },
  { id: 'premiere-default-transition', category: '序列与时间线', functionName: '应用默认过渡到所选', description: '为选中片段套用默认过渡效果', keys: ['Shift', 'D'], platform: 'win' },
  { id: 'premiere-lift', category: '序列与时间线', functionName: '提升片段', description: '移除所选区域内容并留下空白', keys: [';'], platform: 'win' },
  { id: 'premiere-extract', category: '序列与时间线', functionName: '提取片段', description: '移除所选区域并自动合拢空隙', keys: ['\''], platform: 'win' },
  { id: 'premiere-zoom-in', category: '序列与时间线', functionName: '放大时间线', description: '拉近时间线的时间刻度', keys: ['='], platform: 'win' },
  { id: 'premiere-zoom-out', category: '序列与时间线', functionName: '缩小时间线', description: '拉远时间线的时间刻度', keys: ['-'], platform: 'win' },
  { id: 'premiere-next-edit', category: '序列与时间线', functionName: '跳到下一个编辑点', description: '播放头定位到之后一个切点', keys: ['Shift', ';'], platform: 'win' },
  { id: 'premiere-prev-edit', category: '序列与时间线', functionName: '跳到上一个编辑点', description: '播放头定位到之前一个切点', keys: ['Ctrl', 'Shift', ';'], platform: 'win' },
  { id: 'premiere-snap', category: '序列与时间线', functionName: '时间线吸附开关', description: '切换时间线元素的自动吸附', keys: ['S'], platform: 'win' },
  { id: 'premiere-mark-in', category: '标记与导航', functionName: '标记入点', description: '为序列设置选区起始帧', keys: ['I'], platform: 'win' },
  { id: 'premiere-mark-out', category: '标记与导航', functionName: '标记出点', description: '为序列设置选区结束帧', keys: ['O'], platform: 'win' },
  { id: 'premiere-mark-clip', category: '标记与导航', functionName: '标记整个片段', description: '把当前选中片段的起止设为入出点', keys: ['X'], platform: 'win' },
  { id: 'premiere-add-marker', category: '标记与导航', functionName: '添加标记', description: '在播放头位置添加一个标记点', keys: ['M'], platform: 'win' },
  { id: 'premiere-next-marker', category: '标记与导航', functionName: '下一个标记', description: '跳转到时间线里的下一个标记', keys: ['Shift', 'M'], platform: 'win' },
  { id: 'premiere-prev-marker', category: '标记与导航', functionName: '上一个标记', description: '跳转到时间线里的上一个标记', keys: ['Ctrl', 'Shift', 'M'], platform: 'win' },

  // 剪映专业版 快捷键（与 public/shortcuts/jianying.json 保持一致）
  { id: 'jianying-new', category: '草稿与项目', functionName: '新建草稿', description: '在剪映中创建一个新的剪辑草稿', keys: ['Ctrl', 'N'], platform: 'win' },
  { id: 'jianying-import', category: '草稿与项目', functionName: '导入媒体', description: '选择本地视频或图片加入素材库', keys: ['Ctrl', 'I'], platform: 'win' },
  { id: 'jianying-export', category: '草稿与项目', functionName: '导出视频', description: '打开导出面板输出当前成片', keys: ['Ctrl', 'E'], platform: 'win' },
  { id: 'jianying-save', category: '草稿与项目', functionName: '保存草稿', description: '把当前剪辑进度保存到草稿', keys: ['Ctrl', 'S'], platform: 'win' },
  { id: 'jianying-quit', category: '草稿与项目', functionName: '退出应用', description: '关闭剪映并退出软件', keys: ['Ctrl', 'Q'], platform: 'win' },
  { id: 'jianying-panel', category: '草稿与项目', functionName: '切换素材面板', description: '在素材库面板与时间线之间切换', keys: ['Tab'], platform: 'win' },
  { id: 'jianying-fullscreen', category: '草稿与项目', functionName: '切换全屏预览', description: '让预览画面进入或退出全屏', keys: ['Ctrl', 'F'], platform: 'win' },
  { id: 'jianying-split', category: '时间线剪辑', functionName: '分割片段', description: '在播放头位置把片段切成两段', keys: ['Ctrl', 'B'], platform: 'win' },
  { id: 'jianying-batch-split', category: '时间线剪辑', functionName: '批量分割', description: '一次为多个选中片段执行分割', keys: ['Ctrl', 'Shift', 'K'], platform: 'win' },
  { id: 'jianying-copy', category: '时间线剪辑', functionName: '复制片段', description: '把选中的片段复制到剪贴板', keys: ['Ctrl', 'C'], platform: 'win' },
  { id: 'jianying-cut', category: '时间线剪辑', functionName: '剪切片段', description: '把选中的片段剪切到剪贴板', keys: ['Ctrl', 'X'], platform: 'win' },
  { id: 'jianying-paste', category: '时间线剪辑', functionName: '粘贴片段', description: '把剪贴板里的片段贴到时间线', keys: ['Ctrl', 'V'], platform: 'win' },
  { id: 'jianying-delete', category: '时间线剪辑', functionName: '删除片段', description: '把选中的片段从时间线移除', keys: ['Delete'], platform: 'win' },
  { id: 'jianying-undo', category: '时间线剪辑', functionName: '撤销操作', description: '回退最近一次剪辑动作', keys: ['Ctrl', 'Z'], platform: 'win' },
  { id: 'jianying-redo', category: '时间线剪辑', functionName: '恢复操作', description: '重新执行被撤销的剪辑动作', keys: ['Ctrl', 'Shift', 'Z'], platform: 'win' },
  { id: 'jianying-enable', category: '时间线剪辑', functionName: '启用或停用片段', description: '切换选中片段是否参与预览与导出', keys: ['Shift', 'E'], platform: 'win' },
  { id: 'jianying-link', category: '时间线剪辑', functionName: '切换联动开关', description: '控制音频和视频是否一起移动', keys: ['Ctrl', 'L'], platform: 'win' },
  { id: 'jianying-group', category: '时间线剪辑', functionName: '创建组合', description: '把多个片段打包成一个组合', keys: ['Ctrl', 'G'], platform: 'win' },
  { id: 'jianying-ungroup', category: '时间线剪辑', functionName: '解除组合', description: '把选中的组合拆回独立片段', keys: ['Ctrl', 'Shift', 'G'], platform: 'win' },
  { id: 'jianying-compound', category: '时间线剪辑', functionName: '新建复合片段', description: '为选中片段创建复合片段容器', keys: ['Alt', 'G'], platform: 'win' },
  { id: 'jianying-uncompound', category: '时间线剪辑', functionName: '解除复合片段', description: '把复合片段拆回原有内容', keys: ['Alt', 'Shift', 'G'], platform: 'win' },
  { id: 'jianying-speed', category: '时间线剪辑', functionName: '打开变速面板', description: '打开面板调整片段播放速度', keys: ['Ctrl', 'R'], platform: 'win' },
  { id: 'jianying-curve-shift', category: '时间线剪辑', functionName: '自定义曲线变速', description: '进入曲线变速界面自定义速度', keys: ['Shift', 'B'], platform: 'win' },
  { id: 'jianying-detach-audio', category: '时间线剪辑', functionName: '分离或还原音频', description: '把音频从视频中拆出或恢复', keys: ['Alt', 'Shift', 'L'], platform: 'win' },
  { id: 'jianying-magnet', category: '时间线剪辑', functionName: '切换主轨磁吸', description: '控制片段是否自动吸附主轨道', keys: ['Shift', 'Backspace'], platform: 'win' },
  { id: 'jianying-play', category: '播放与标记', functionName: '播放或暂停', description: '开始播放预览或停住画面', keys: ['Space'], platform: 'win' },
  { id: 'jianying-prev-frame', category: '播放与标记', functionName: '上一帧', description: '让播放头向前移动一帧', keys: ['Left'], platform: 'win' },
  { id: 'jianying-next-frame', category: '播放与标记', functionName: '下一帧', description: '让播放头向后移动一帧', keys: ['Right'], platform: 'win' },
  { id: 'jianying-prev-cut', category: '播放与标记', functionName: '上一分割点', description: '播放头跳到之前一个片段切点', keys: ['Up'], platform: 'win' },
  { id: 'jianying-next-cut', category: '播放与标记', functionName: '下一分割点', description: '播放头跳到之后一个片段切点', keys: ['Down'], platform: 'win' },
  { id: 'jianying-in', category: '播放与标记', functionName: '设置粗剪入点', description: '把当前帧记为粗剪区域起点', keys: ['I'], platform: 'win' },
  { id: 'jianying-out', category: '播放与标记', functionName: '设置粗剪出点', description: '把当前帧记为粗剪区域终点', keys: ['O'], platform: 'win' },
  { id: 'jianying-select-region', category: '播放与标记', functionName: '以片段选定区域', description: '按片段边界选出待处理区域', keys: ['Shift', 'X'], platform: 'win' },
  { id: 'jianying-cancel-region', category: '播放与标记', functionName: '取消选定区域', description: '清除已设置的粗剪选区', keys: ['Alt', 'X'], platform: 'win' },
  { id: 'jianying-snap', category: '播放与标记', functionName: '切换吸附开关', description: '控制片段摆放时是否自动对齐', keys: ['N'], platform: 'win' },
  { id: 'jianying-preview-axis', category: '播放与标记', functionName: '切换预览轴', description: '开关鼠标悬停时间线的划动预览', keys: ['Shift', 'P'], platform: 'win' },
  { id: 'jianying-marker', category: '播放与标记', functionName: '手动踩点', description: '在音频片段上打一个节奏点', keys: ['Ctrl', 'J'], platform: 'win' },
  { id: 'jianying-select-tool', category: '工具与字幕', functionName: '切换鼠标选择模式', description: '让鼠标恢复点击选择片段', keys: ['V'], platform: 'win' },
  { id: 'jianying-split-tool', category: '工具与字幕', functionName: '切换鼠标分割模式', description: '让鼠标移动时可直接切分片段', keys: ['C'], platform: 'win' },
  { id: 'jianying-zoom-in', category: '工具与字幕', functionName: '放大时间线轨道', description: '放大轨道显示更多细节', keys: ['Ctrl', '+'], platform: 'win' },
  { id: 'jianying-zoom-out', category: '工具与字幕', functionName: '缩小时间线轨道', description: '缩小轨道查看更长内容', keys: ['Ctrl', '-'], platform: 'win' },
  { id: 'jianying-subtitle-split', category: '工具与字幕', functionName: '字幕拆分', description: '在字幕面板把一条字幕拆成两条', keys: ['Enter'], platform: 'win' },
  { id: 'jianying-subtitle-wrap', category: '工具与字幕', functionName: '字幕折行', description: '在字幕面板把一行字幕分成两行', keys: ['Ctrl', 'Enter'], platform: 'win' },

  // 键位练习数据（从默认键列表动态生成）
  ...generatePracticeItems('键位练习', DEFAULT_KEYBOARD_PRACTICE_KEYS, 'kp'),
  // 数字小键盘练习数据（从默认键列表动态生成）
  ...generatePracticeItems('数字小键盘练习', DEFAULT_NUMPAD_PRACTICE_KEYS, 'np'),
];

// 五笔键位 -> 分区（横/竖/撇/捺/折区）。模块级：enrichPreset 与 loadAllShortcuts 共用
const WUBI_ZONE_MAP: Record<string, string> = {
  G: '横区', F: '横区', D: '横区', S: '横区', A: '横区',
  H: '竖区', J: '竖区', K: '竖区', L: '竖区', M: '竖区',
  T: '撇区', R: '撇区', E: '撇区', W: '撇区', Q: '撇区',
  Y: '捺区', U: '捺区', I: '捺区', O: '捺区', P: '捺区',
  N: '折区', B: '折区', V: '折区', C: '折区', X: '折区'
};
const WUBI_CATEGORIES = new Set(['五笔86版', '五笔98版']);

// 为 PRESET 中的五笔/双拼条目补 group 与 tags（保证兜底数据与 JSON 一致）
(function enrichPreset() {
  const shuangpinCats = new Set(['双拼 · 小鹤', '双拼 · 自然码', '双拼 · 微软', '双拼 · 搜狗']);
  for (const item of PRESET_SHORTCUTS) {
    if (WUBI_CATEGORIES.has(item.category)) {
      item.group = '输入法';
      if (!item.tags || item.tags.length === 0) {
        const k = (item.keys[0] || '').toUpperCase();
        if (k === 'Z') item.tags = ['万能键'];
        else if (WUBI_ZONE_MAP[k]) item.tags = [WUBI_ZONE_MAP[k]];
      }
    } else if (shuangpinCats.has(item.category)) {
      item.group = '输入法';
    }
  }
})();

// ========== 双拼常用字/词组/一级简码（运行时按各方案声韵母映射生成编码） ==========
// 通用字表（字 + 拼音），4 方案共用；编码由 pinyinToShuangpin 按各方案映射生成
const SHUANGPIN_COMMON_CHARS: Array<[string, string]> = [
  ['的', 'de'], ['是', 'shi'], ['我', 'wo'], ['在', 'zai'], ['中', 'zhong'], ['国', 'guo'],
  ['人', 'ren'], ['们', 'men'], ['他', 'ta'], ['和', 'he'], ['有', 'you'], ['不', 'bu'],
  ['会', 'hui'], ['可', 'ke'], ['以', 'yi'], ['上', 'shang'], ['个', 'ge'], ['来', 'lai'],
  ['去', 'qu'], ['到', 'dao'], ['说', 'shuo'], ['也', 'ye'], ['里', 'li'], ['子', 'zi'],
  ['时', 'shi'], ['地', 'di'], ['着', 'zhe'], ['了', 'le'], ['你', 'ni'], ['就', 'jiu'],
  ['想', 'xiang'], ['起', 'qi'], ['过', 'guo'], ['发', 'fa'], ['成', 'cheng'], ['都', 'dou'],
  ['这', 'zhe'], ['看', 'kan'], ['好', 'hao'], ['大', 'da'], ['学', 'xue'], ['生', 'sheng'],
  ['工', 'gong'], ['作', 'zuo'], ['家', 'jia'], ['为', 'wei'], ['道', 'dao'], ['一', 'yi'],
  ['天', 'tian'], ['山', 'shan'], ['水', 'shui'], ['火', 'huo'], ['木', 'mu'], ['金', 'jin'],
  ['土', 'tu'], ['日', 'ri'], ['月', 'yue'], ['星', 'xing'], ['云', 'yun'], ['风', 'feng'],
  ['雨', 'yu'], ['雪', 'xue'], ['电', 'dian'], ['光', 'guang'], ['声', 'sheng'], ['花', 'hua'],
  ['草', 'cao'], ['树', 'shu'], ['鸟', 'niao'], ['鱼', 'yu'], ['虫', 'chong'], ['马', 'ma'],
  ['牛', 'niu'], ['羊', 'yang'], ['狗', 'gou'], ['猫', 'mao'], ['鸡', 'ji'], ['鸭', 'ya'],
  ['心', 'xin'], ['手', 'shou'], ['口', 'kou'], ['目', 'mu'], ['头', 'tou'], ['身', 'shen'],
  ['足', 'zu'], ['门', 'men'], ['窗', 'chuang'], ['房', 'fang'], ['楼', 'lou'], ['桥', 'qiao'],
  ['路', 'lu'], ['车', 'che'], ['船', 'chuan'], ['书', 'shu'], ['笔', 'bi'], ['纸', 'zhi'],
  ['画', 'hua'], ['歌', 'ge'], ['舞', 'wu'], ['诗', 'shi'], ['茶', 'cha'], ['饭', 'fan'],
  ['菜', 'cai'], ['米', 'mi'], ['面', 'mian'], ['肉', 'rou'], ['蛋', 'dan'], ['奶', 'nai'],
  ['汤', 'tang'], ['酒', 'jiu'], ['糖', 'tang'], ['盐', 'yan'], ['油', 'you'], ['果', 'guo'],
  ['瓜', 'gua'], ['桃', 'tao'], ['李', 'li'], ['豆', 'dou'], ['麦', 'mai'], ['衣', 'yi'],
  ['裤', 'ku'], ['鞋', 'xie'], ['帽', 'mao'], ['袜', 'wa'], ['被', 'bei'], ['枕', 'zhen'],
  ['桌', 'zhuo'], ['椅', 'yi'], ['床', 'chuang'], ['灯', 'deng'], ['钟', 'zhong'], ['镜', 'jing'],
  ['刀', 'dao'], ['剑', 'jian'], ['弓', 'gong'], ['箭', 'jian'], ['兵', 'bing'], ['王', 'wang'],
  ['将', 'jiang'], ['帅', 'shuai'], ['军', 'jun'], ['民', 'min'], ['农', 'nong'], ['商', 'shang'],
  ['医', 'yi'], ['师', 'shi'], ['友', 'you'], ['朋', 'peng'], ['亲', 'qin'], ['父', 'fu'],
  ['母', 'mu'], ['兄', 'xiong'], ['弟', 'di'], ['姐', 'jie'], ['妹', 'mei'], ['孙', 'sun'],
  ['祖', 'zu'], ['伯', 'bo'], ['叔', 'shu'], ['姨', 'yi'], ['龙', 'long'], ['虎', 'hu'],
  ['狼', 'lang'], ['鹿', 'lu'], ['兔', 'tu'], ['鼠', 'shu'], ['蛇', 'she'], ['蜂', 'feng'],
  ['蝶', 'die'], ['蚁', 'yi'], ['鸽', 'ge'], ['燕', 'yan'], ['鹰', 'ying'], ['猴', 'hou'],
  ['象', 'xiang'], ['狮', 'shi'], ['熊', 'xiong'], ['虾', 'xia'], ['蟹', 'xie'], ['贝', 'bei'],
  ['竹', 'zhu'], ['梅', 'mei'], ['兰', 'lan'], ['菊', 'ju'], ['松', 'song'], ['柏', 'bai'],
  ['柳', 'liu'], ['桐', 'tong'], ['禾', 'he'], ['苗', 'miao'], ['谷', 'gu'], ['棉', 'mian'],
  ['丝', 'si'], ['毛', 'mao'], ['皮', 'pi'], ['羽', 'yu'], ['角', 'jiao'], ['牙', 'ya'],
  ['骨', 'gu'], ['脑', 'nao'], ['腰', 'yao'], ['腿', 'tui'], ['脚', 'jiao'], ['指', 'zhi'],
  ['鼻', 'bi'], ['齿', 'chi'], ['舌', 'she'], ['眼', 'yan'], ['眉', 'mei'], ['须', 'xu'],
];
// 生僻字练习表（字 + 拼音），避开 ü 类各方案映射不一致的读音
export const SHUANGPIN_RARE_CHARS: [string, string][] = [
  ['耄', 'mao'], ['耋', 'die'], ['饕', 'tao'], ['餮', 'tie'], ['觊', 'ji'],
  ['鳏', 'guan'], ['寡', 'gua'], ['孀', 'shuang'], ['羸', 'lei'], ['霾', 'mai'],
  ['鼹', 'yan'], ['忖', 'cun'], ['惴', 'zhui'], ['斡', 'wo'], ['蹙', 'cu'],
  ['颦', 'pin'], ['谄', 'chan'], ['瞠', 'cheng'], ['辍', 'chuo'], ['踱', 'duo'],
  ['恪', 'ke'], ['谙', 'an'], ['迸', 'beng'], ['憧', 'chong'], ['怆', 'chuang'],
  ['玷', 'dian'], ['讹', 'e'], ['诽', 'fei'], ['缚', 'fu'], ['尴', 'gan'],
  ['诟', 'gou'], ['刽', 'gui'], ['酣', 'han'], ['躏', 'lin'], ['藐', 'miao'],
  ['馁', 'nei'], ['拗', 'niu'], ['抨', 'peng'], ['沏', 'qi'], ['擎', 'qing'],
];
// 易错字练习表（形近/常混淆单字 + 拼音）
export const SHUANGPIN_CONFUSED_CHARS: [string, string][] = [
  ['己', 'ji'], ['已', 'yi'], ['巳', 'si'], ['人', 'ren'], ['入', 'ru'],
  ['八', 'ba'], ['未', 'wei'], ['末', 'mo'], ['土', 'tu'], ['士', 'shi'],
  ['天', 'tian'], ['夫', 'fu'], ['牛', 'niu'], ['午', 'wu'], ['甲', 'jia'],
  ['申', 'shen'], ['由', 'you'], ['田', 'tian'], ['日', 'ri'], ['曰', 'yue'],
  ['目', 'mu'], ['自', 'zi'], ['丰', 'feng'], ['主', 'zhu'], ['干', 'gan'],
  ['千', 'qian'], ['大', 'da'], ['太', 'tai'], ['犬', 'quan'], ['白', 'bai'],
  ['百', 'bai'], ['力', 'li'], ['刀', 'dao'], ['刃', 'ren'], ['今', 'jin'],
  ['令', 'ling'], ['免', 'mian'], ['兔', 'tu'], ['崇', 'chong'], ['祟', 'sui'],
];
// 词组（词 + 每字拼音）
const SHUANGPIN_COMMON_WORDS: Array<[string, ...string[]]> = [
  ['我们', 'wo', 'men'], ['中国', 'zhong', 'guo'], ['他们', 'ta', 'men'], ['什么', 'shen', 'me'],
  ['时候', 'shi', 'hou'], ['因为', 'yin', 'wei'], ['所以', 'suo', 'yi'], ['可是', 'ke', 'shi'],
  ['但是', 'dan', 'shi'], ['现在', 'xian', 'zai'], ['这里', 'zhe', 'li'], ['一个', 'yi', 'ge'],
  ['可以', 'ke', 'yi'], ['这样', 'zhe', 'yang'], ['知道', 'zhi', 'dao'], ['学习', 'xue', 'xi'],
  ['工作', 'gong', 'zuo'], ['学生', 'xue', 'sheng'], ['朋友', 'peng', 'you'], ['时间', 'shi', 'jian'],
  ['国家', 'guo', 'jia'], ['自己', 'zi', 'ji'], ['还有', 'hai', 'you'], ['已经', 'yi', 'jing'],
  ['起来', 'qi', 'lai'],
  ['今天', 'jin', 'tian'], ['明天', 'ming', 'tian'], ['昨天', 'zuo', 'tian'], ['天气', 'tian', 'qi'],
  ['太阳', 'tai', 'yang'], ['月亮', 'yue', 'liang'], ['星星', 'xing', 'xing'], ['天空', 'tian', 'kong'],
  ['大海', 'da', 'hai'], ['山林', 'shan', 'lin'], ['树木', 'shu', 'mu'], ['昆虫', 'kun', 'chong'],
  ['蜜蜂', 'mi', 'feng'], ['蝴蝶', 'hu', 'die'], ['蚂蚁', 'ma', 'yi'], ['狮子', 'shi', 'zi'],
  ['老虎', 'lao', 'hu'], ['大象', 'da', 'xiang'], ['熊猫', 'xiong', 'mao'], ['孔雀', 'kong', 'que'],
  ['汽车', 'qi', 'che'], ['火车', 'huo', 'che'], ['飞机', 'fei', 'ji'], ['轮船', 'lun', 'chuan'],
  ['道路', 'dao', 'lu'], ['桥梁', 'qiao', 'liang'], ['城市', 'cheng', 'shi'], ['乡村', 'xiang', 'cun'],
  ['学校', 'xue', 'xiao'], ['医院', 'yi', 'yuan'], ['银行', 'yin', 'hang'], ['商店', 'shang', 'dian'],
  ['公园', 'gong', 'yuan'], ['花园', 'hua', 'yuan'], ['报纸', 'bao', 'zhi'], ['杂志', 'za', 'zhi'],
  ['电视', 'dian', 'shi'], ['电影', 'dian', 'ying'], ['音乐', 'yin', 'yue'], ['歌曲', 'ge', 'qu'],
  ['舞蹈', 'wu', 'dao'], ['绘画', 'hui', 'hua'], ['书法', 'shu', 'fa'], ['诗歌', 'shi', 'ge'],
  ['小说', 'xiao', 'shuo'], ['故事', 'gu', 'shi'], ['笑话', 'xiao', 'hua'], ['谜语', 'mi', 'yu'],
  ['游戏', 'you', 'xi'], ['运动', 'yun', 'dong'], ['篮球', 'lan', 'qiu'], ['足球', 'zu', 'qiu'],
  ['游泳', 'you', 'yong'], ['跑步', 'pao', 'bu'], ['登山', 'deng', 'shan'], ['钓鱼', 'diao', 'yu'],
  ['下棋', 'xia', 'qi'], ['唱歌', 'chang', 'ge'], ['跳舞', 'tiao', 'wu'], ['做饭', 'zuo', 'fan'],
  ['洗衣', 'xi', 'yi'], ['扫地', 'sao', 'di'], ['读书', 'du', 'shu'], ['写字', 'xie', 'zi'],
  ['听课', 'ting', 'ke'], ['考试', 'kao', 'shi'], ['成绩', 'cheng', 'ji'], ['进步', 'jin', 'bu'],
  ['成功', 'cheng', 'gong'], ['失败', 'shi', 'bai'], ['努力', 'nu', 'li'], ['坚持', 'jian', 'chi'],
  ['放弃', 'fang', 'qi'], ['勇敢', 'yong', 'gan'], ['聪明', 'cong', 'ming'], ['勤奋', 'qin', 'fen'],
  ['懒惰', 'lan', 'duo'], ['节约', 'jie', 'yue'], ['浪费', 'lang', 'fei'], ['诚实', 'cheng', 'shi'],
  ['谦虚', 'qian', 'xu'], ['骄傲', 'jiao', 'ao'], ['温柔', 'wen', 'rou'], ['高兴', 'gao', 'xing'],
  ['难过', 'nan', 'guo'], ['生气', 'sheng', 'qi'], ['害怕', 'hai', 'pa'], ['担心', 'dan', 'xin'],
  ['放心', 'fang', 'xin'], ['紧张', 'jin', 'zhang'], ['满意', 'man', 'yi'], ['失望', 'shi', 'wang'],
  ['希望', 'xi', 'wang'], ['梦想', 'meng', 'xiang'], ['理想', 'li', 'xiang'], ['目标', 'mu', 'biao'],
  ['方向', 'fang', 'xiang'], ['方法', 'fang', 'fa'], ['问题', 'wen', 'ti'], ['答案', 'da', 'an'],
  ['原因', 'yuan', 'yin'], ['结果', 'jie', 'guo'], ['开始', 'kai', 'shi'], ['结束', 'jie', 'shu'],
  ['过程', 'guo', 'cheng'], ['知识', 'zhi', 'shi'], ['文化', 'wen', 'hua'], ['科学', 'ke', 'xue'],
  ['技术', 'ji', 'shu'], ['艺术', 'yi', 'shu'], ['历史', 'li', 'shi'], ['数学', 'shu', 'xue'],
  ['化学', 'hua', 'xue'], ['生物', 'sheng', 'wu'], ['军事', 'jun', 'shi'], ['外交', 'wai', 'jiao'],
  ['贸易', 'mao', 'yi'], ['市场', 'shi', 'chang'], ['价格', 'jia', 'ge'], ['质量', 'zhi', 'liang'],
];
// 成语练习表（成语 + 每字拼音），避开 ü/er 等双拼映射易歧义的读音
const SHUANGPIN_IDIOMS: Array<[string, ...string[]]> = [
  ['一心一意', 'yi', 'xin', 'yi', 'yi'], ['十全十美', 'shi', 'quan', 'shi', 'mei'],
  ['不可思议', 'bu', 'ke', 'si', 'yi'], ['不知不觉', 'bu', 'zhi', 'bu', 'jue'],
  ['大吃一惊', 'da', 'chi', 'yi', 'jing'], ['千变万化', 'qian', 'bian', 'wan', 'hua'],
  ['万众一心', 'wan', 'zhong', 'yi', 'xin'], ['千军万马', 'qian', 'jun', 'wan', 'ma'],
  ['三心两意', 'san', 'xin', 'liang', 'yi'], ['四面八方', 'si', 'mian', 'ba', 'fang'],
  ['五光十色', 'wu', 'guang', 'shi', 'se'], ['七上八下', 'qi', 'shang', 'ba', 'xia'],
  ['九牛一毛', 'jiu', 'niu', 'yi', 'mao'], ['画蛇添足', 'hua', 'she', 'tian', 'zu'],
  ['守株待兔', 'shou', 'zhu', 'dai', 'tu'], ['亡羊补牢', 'wang', 'yang', 'bu', 'lao'],
  ['叶公好龙', 'ye', 'gong', 'hao', 'long'], ['自相矛盾', 'zi', 'xiang', 'mao', 'dun'],
  ['井底之蛙', 'jing', 'di', 'zhi', 'wa'], ['刻舟求剑', 'ke', 'zhou', 'qiu', 'jian'],
  ['狐假虎威', 'hu', 'jia', 'hu', 'wei'], ['胸有成竹', 'xiong', 'you', 'cheng', 'zhu'],
  ['闻鸡起舞', 'wen', 'ji', 'qi', 'wu'], ['画龙点睛', 'hua', 'long', 'dian', 'jing'],
  ['对牛弹琴', 'dui', 'niu', 'tan', 'qin'], ['老马识途', 'lao', 'ma', 'shi', 'tu'],
  ['前功尽弃', 'qian', 'gong', 'jin', 'qi'], ['坚持不懈', 'jian', 'chi', 'bu', 'xie'],
  ['一丝不苟', 'yi', 'si', 'bu', 'gou'], ['一马当先', 'yi', 'ma', 'dang', 'xian'],
  ['一箭双雕', 'yi', 'jian', 'shuang', 'diao'], ['一鼓作气', 'yi', 'gu', 'zuo', 'qi'],
  ['一鸣惊人', 'yi', 'ming', 'jing', 'ren'], ['一落千丈', 'yi', 'luo', 'qian', 'zhang'],
  ['一帆风顺', 'yi', 'fan', 'feng', 'shun'], ['无影无踪', 'wu', 'ying', 'wu', 'zong'],
  ['自由自在', 'zi', 'you', 'zi', 'zai'], ['自作自受', 'zi', 'zuo', 'zi', 'shou'],
  ['人山人海', 'ren', 'shan', 'ren', 'hai'], ['天长地久', 'tian', 'chang', 'di', 'jiu'],
];

// 拼音声调符号 -> 无声调字母；ü 系列映射为 v（各方案 ü 键位不一，生成时会因映射不到而跳过）
const PINYIN_TONE_MAP: Record<string, string> = {
  ā: 'a', á: 'a', ǎ: 'a', à: 'a', ē: 'e', é: 'e', ě: 'e', è: 'e',
  ī: 'i', í: 'i', ǐ: 'i', ì: 'i', ō: 'o', ó: 'o', ǒ: 'o', ò: 'o',
  ū: 'u', ú: 'u', ǔ: 'u', ù: 'u', ǖ: 'v', ǘ: 'v', ǚ: 'v', ǜ: 'v',
  ü: 'v', ń: 'n', ň: 'n', ǹ: 'n',
};
/**
 * 把成语库 JSON（标题 + 带调拼音）解析为 [成语, ...无声调拼音] 练习池。
 * 仅收 4 字且音节数对齐的条目，按标题去重；多音字读音以成语语境为准。
 */
export function parseShuangpinIdiomPool(data: { idioms?: Array<{ title?: string; pinyin?: string }> }): Array<[string, ...string[]]> {
  const result: Array<[string, ...string[]]> = [];
  const seen = new Set<string>();
  for (const it of data?.idioms || []) {
    const title = (it.title || '').trim();
    if (!/^[\u4e00-\u9fff]{4}$/.test(title) || seen.has(title)) continue;
    const pys = (it.pinyin || '').trim().toLowerCase().split(/\s+/)
      .map(s => [...s].map(c => PINYIN_TONE_MAP[c] || c).join(''));
    if (pys.length !== 4 || pys.some(s => !/^[a-z]+$/.test(s))) continue;
    seen.add(title);
    result.push([title, ...pys]);
  }
  return result;
}
// 一级简码（单键高频字，非方案标准定义，需校对）
const SHUANGPIN_LEVEL1: Record<string, string> = {
  A: '啊', B: '不', C: '才', D: '的', E: '额', F: '发', G: '个', H: '好',
  I: '出', J: '就', K: '看', L: '了', M: '吗', N: '你', O: '哦', P: '平',
  Q: '去', R: '人', S: '是', T: '他', U: '上', V: '这', W: '我', X: '想',
  Y: '有', Z: '在',
};
const SHUANGPIN_SCHEME_PREFIX: Record<string, string> = {
  '双拼 · 小鹤': 'sp-xh',
  '双拼 · 自然码': 'sp-zr',
  '双拼 · 微软': 'sp-wr',
  '双拼 · 搜狗': 'sp-sg',
};
const SHUANGPIN_CATEGORIES = Object.keys(SHUANGPIN_SCHEME_PREFIX);

interface ShuangpinMap {
  shengmu: Map<string, string>;
  yunmu: Map<string, string>;
  zeros: Map<string, string>;
}
// 从双拼键位条目（description 描述声韵母）解析 声母/韵母/零声母 -> 键 映射
export function buildShuangpinMap(keyItems: ShortcutItem[]): ShuangpinMap {
  const map: ShuangpinMap = { shengmu: new Map(), yunmu: new Map(), zeros: new Map() };
  const add = (type: string, val: string, key: string) => {
    const v = val.trim();
    if (!v) return;
    if (type === '声母') map.shengmu.set(v, key);
    else if (type === '韵母') map.yunmu.set(v, key);
    else if (type === '零声母') { map.zeros.set(v, key); map.yunmu.set(v, key); } // 单韵母 a/e/o 也作韵母
  };
  for (const item of keyItems) {
    const key = (item.keys[0] || '').toUpperCase();
    const segs = (item.description || '').split('/').map(s => s.trim());
    let cur = '';
    for (const seg of segs) {
      const m = seg.match(/^(声母|韵母|零声母)[：:]\s*(.+)$/);
      if (m) {
        cur = m[1];
        for (const v of m[2].split(/[\s,，]+/).filter(Boolean)) add(cur, v, key);
      } else if (cur && seg) {
        for (const v of seg.split(/[\s,，]+/).filter(Boolean)) add(cur, v, key);
      }
    }
  }
  // 默认声母（同字母键，JSON 未显式描述 b/p/m/...）
  for (const sm of 'bpmfdtnlgkhjqxrzcsyw'.split('')) {
    if (!map.shengmu.has(sm)) map.shengmu.set(sm, sm.toUpperCase());
  }
  return map;
}
// 拼音 -> 双拼编码（2 键）。零声母单韵母（啊/哦/鹅）跳过，多音字取常用音
export function pinyinToShuangpin(pinyin: string, map: ShuangpinMap): string[] | null {
  const py = pinyin.toLowerCase().replace(/[^a-z]/g, '');
  if (!py) return null;
  let shengmu = '', yunmu = '';
  if (py.startsWith('zh')) { shengmu = 'zh'; yunmu = py.slice(2); }
  else if (py.startsWith('ch')) { shengmu = 'ch'; yunmu = py.slice(2); }
  else if (py.startsWith('sh')) { shengmu = 'sh'; yunmu = py.slice(2); }
  else if ('bpmfdtnlgkhjqxrzcsyw'.includes(py[0])) { shengmu = py[0]; yunmu = py.slice(1); }
  else { yunmu = py; }
  if (shengmu) {
    const smKey = map.shengmu.get(shengmu);
    const ymKey = map.yunmu.get(yunmu);
    if (!smKey || !ymKey) return null;
    return [smKey, ymKey];
  }
  if (yunmu.length <= 1) return null; // 单韵母零声母跳过（各方案编码不一）
  const zeroKey = map.zeros.get(yunmu[0]) || yunmu[0].toUpperCase();
  const ymKey = map.yunmu.get(yunmu);
  if (!ymKey) return null;
  return [zeroKey, ymKey];
}
// 为一个双拼分类生成常用字/生僻字/易错字/词组/一级简码练习条目
export function generateShuangpinPracticeItems(category: string, keyItems: ShortcutItem[], idiomPool: Array<[string, ...string[]]> = SHUANGPIN_IDIOMS): ShortcutItem[] {
  const map = buildShuangpinMap(keyItems);
  const prefix = SHUANGPIN_SCHEME_PREFIX[category] || 'sp';
  const result: ShortcutItem[] = [];
  for (const [char, pinyin] of SHUANGPIN_COMMON_CHARS) {
    const keys = pinyinToShuangpin(pinyin, map);
    if (!keys) continue;
    result.push({
      id: `${prefix}-char-${char.charCodeAt(0)}-${keys.join('')}`,
      category, functionName: char,
      description: `常用字，${pinyin} -> ${keys.join('')}`,
      keys, platform: 'common', tags: ['常用字'],
    });
  }
  for (const [char, pinyin] of SHUANGPIN_RARE_CHARS) {
    const keys = pinyinToShuangpin(pinyin, map);
    if (!keys) continue;
    result.push({
      id: `${prefix}-rare-${char.charCodeAt(0)}-${keys.join('')}`,
      category, functionName: char,
      description: `生僻字，${pinyin} -> ${keys.join('')}`,
      keys, platform: 'common', tags: ['生僻字'],
    });
  }
  for (const [char, pinyin] of SHUANGPIN_CONFUSED_CHARS) {
    const keys = pinyinToShuangpin(pinyin, map);
    if (!keys) continue;
    result.push({
      id: `${prefix}-confused-${char.charCodeAt(0)}-${keys.join('')}`,
      category, functionName: char,
      description: `易错字，${pinyin} -> ${keys.join('')}`,
      keys, platform: 'common', tags: ['易错字'],
    });
  }
  for (const entry of SHUANGPIN_COMMON_WORDS) {
    const word = entry[0];
    const pinyins = entry.slice(1);
    const allKeys: string[] = [];
    let ok = true;
    for (const py of pinyins) {
      const ks = pinyinToShuangpin(py, map);
      if (!ks) { ok = false; break; }
      allKeys.push(...ks);
    }
    if (!ok) continue;
    result.push({
      id: `${prefix}-word-${word.split('').map(c => c.charCodeAt(0)).join('-')}`,
      category, functionName: word,
      description: `词组，${pinyins.join(' ')} -> ${allKeys.join('')}`,
      keys: allKeys, platform: 'common', tags: ['词组'],
    });
  }
  for (const [key, char] of Object.entries(SHUANGPIN_LEVEL1)) {
    result.push({
      id: `${prefix}-l1-${key}`,
      category, functionName: char,
      description: `一级简码，${key}键 + 空格`,
      keys: [key], platform: 'common', tags: ['一级简码'],
    });
  }
  for (const entry of idiomPool) {
    const idiom = entry[0];
    const pinyins = entry.slice(1) as string[];
    const allKeys: string[] = [];
    let ok = true;
    for (const py of pinyins) {
      const ks = pinyinToShuangpin(py, map);
      if (!ks) { ok = false; break; }
      allKeys.push(...ks);
    }
    if (!ok) continue;
    result.push({
      id: `${prefix}-idiom-${idiom.split('').map(c => c.charCodeAt(0)).join('-')}`,
      category, functionName: idiom,
      description: `成语，${pinyins.join(' ')} -> ${allKeys.join('')}`,
      keys: allKeys, platform: 'common', tags: ['成语'],
    });
  }
  // 兜底去重：内置表之间出现重复条目时 id 相同会撞键
  const seenIds = new Set<string>();
  return result.filter(i => seenIds.has(i.id) ? false : (seenIds.add(i.id), true));
}

// 运行时缓存，优先从 JSON 文件加载
/**
 * 为五笔/双拼条目补充难度等级 tag，使训练分类更细：
 * - 五笔 1 键常用字（高频单键字）补「一级简码」，与已有「二级简码」区分
 * - 词组按各分类内出现顺序拆为「一级词组」/「二级词组」（前一半更常见为一级）
 * 保留原「常用字」「词组」tag，便于粗筛与细筛并存。
 */
function enrichLevelTags(items: ShortcutItem[]) {
  // 五笔 1 键常用字 -> 一级简码
  for (const s of items) {
    if (WUBI_CATEGORIES.has(s.category)
      && (s.tags || []).includes('常用字')
      && s.keys.length === 1
      && !(s.tags || []).includes('一级简码')) {
      s.tags = [...(s.tags || []), '一级简码'];
    }
  }
  // 词组拆 一级词组 / 二级词组（按各分类内出现顺序前一半为一级）
  const cats = new Set([...WUBI_CATEGORIES, ...SHUANGPIN_CATEGORIES]);
  for (const cat of cats) {
    const wordItems = items.filter(s => s.category === cat && (s.tags || []).includes('词组'));
    if (wordItems.length === 0) continue;
    const half = Math.ceil(wordItems.length / 2);
    wordItems.forEach((s, i) => {
      const level = i < half ? '一级词组' : '二级词组';
      const tags = (s.tags || []).filter(t => t !== '一级词组' && t !== '二级词组');
      if (!tags.includes(level)) tags.push(level);
      s.tags = tags;
    });
  }
}

let _cachedShortcuts: ShortcutItem[] | null = null;
let _cachedCategories: ShortcutCategory[] | null = null;
let _cachedGroups: ShortcutGroup[] | null = null;
let _cachedCustomCategories: CustomCategoryDoc[] | null = null;
let _jsonLoaded = false;

interface ShortcutIndexItem {
  name: string;
  file: string;
  icon: string;
  group?: string;
  description: string;
}

/**
 * 从 public/shortcuts/ 目录加载所有快捷键 JSON 文件
 * 如果加载失败，使用内置预设数据
 */
export async function loadAllShortcuts(force: boolean = false): Promise<ShortcutItem[]> {
  if (!force && _jsonLoaded && _cachedShortcuts) {
    return _cachedShortcuts;
  }

  if (force) {
    _jsonLoaded = false;
    _cachedShortcuts = null;
    _cachedCategories = null;
    _cachedGroups = null;
    _cachedCustomCategories = null;
  }

  let allShortcuts: ShortcutItem[] = [];

  try {
    const indexRes = await fetch('/shortcuts/index.json');
    if (indexRes.ok) {
      const index: ShortcutIndexItem[] = await indexRes.json();
      for (const item of index) {
        try {
          const res = await fetch(`/shortcuts/${item.file}`);
          if (!res.ok) continue;
          const data: ShortcutItem[] = await res.json();
          // 从 index 注入 group（JSON 内 item 可能不带 group）
          if (item.group) {
            for (const s of data) {
              if (!s.group) s.group = item.group;
            }
          }
          allShortcuts.push(...data);
        } catch (e) {
          console.warn(`加载快捷键文件失败: ${item.file}`, e);
        }
      }
    }
  } catch (e) {
    console.warn('从 JSON 加载快捷键失败', e);
  }

  // 如果 JSON 没加载到，使用内置预设数据
  if (allShortcuts.length === 0) {
    allShortcuts = [...PRESET_SHORTCUTS];
  }

  // 合并用户自定义快捷键
  try {
    const customShortcuts = getAllCustomShortcuts();
    allShortcuts = allShortcuts.filter(
      s => !customShortcuts.some(c => c.id === s.id)
    );
    allShortcuts.push(...customShortcuts);
  } catch (e) {
    console.warn('加载自定义快捷键失败', e);
  }

  // 合并 JSON 中没有的内置分类数据（如键位练习、数字小键盘练习）
  const loadedCategories = new Set(allShortcuts.map(s => s.category));
  const missingBuiltin = PRESET_SHORTCUTS.filter(s => !loadedCategories.has(s.category));
  if (missingBuiltin.length > 0) {
    allShortcuts.push(...missingBuiltin);
  }

  // 成语练习池扩充：拉取内置成语库（带拼音），失败退回内置小表
  let idiomPool: Array<[string, ...string[]]> = SHUANGPIN_IDIOMS;
  try {
    const res = await fetch('/datafile/idioms/idioms.json');
    if (res.ok) {
      const derived = parseShuangpinIdiomPool(await res.json());
      if (derived.length > 0) {
        const builtin = new Set(SHUANGPIN_IDIOMS.map(e => e[0]));
        idiomPool = [...SHUANGPIN_IDIOMS, ...derived.filter(e => !builtin.has(e[0]))];
      }
    }
  } catch (e) {
    console.warn('加载成语扩充池失败，使用内置表', e);
  }

  // 为双拼分类生成常用字/词组/一级简码练习条目（按各方案声韵母映射，运行时生成）
  for (const cat of SHUANGPIN_CATEGORIES) {
    const keyItems = allShortcuts.filter(s => s.category === cat && /^[A-Za-z]键$/.test(s.functionName || ''));
    if (keyItems.length === 0) continue;
    allShortcuts.push(...generateShuangpinPracticeItems(cat, keyItems, idiomPool));
  }

  // 统一为缺少 group 的 item 补 group（兜底数据/动态分类/自定义分类）
  for (const s of allShortcuts) {
    if (!s.group) s.group = getCategoryGroup(s.category);
  }

  // 为五笔条目按编码首字母补充分区 tag：常用字/词组/成语等原本只有类型 tag，
  // 补分区后才能在训练列表里"按类型 + 分区"组合筛选（如：常用字 + 撇区）
  for (const s of allShortcuts) {
    if (WUBI_CATEGORIES.has(s.category)) {
      const k = (s.keys[0] || '').toUpperCase();
      const zone = WUBI_ZONE_MAP[k];
      if (zone && !(s.tags || []).includes(zone)) {
        s.tags = [...(s.tags || []), zone];
      }
    }
  }

  // 难度等级细分：1键常用字补"一级简码"；词组按常见度拆"一级词组/二级词组"，
  // 让训练可按更细的分类筛选（如：一级简码、二级简码、一级词组、二级词组）
  enrichLevelTags(allShortcuts);

  _cachedShortcuts = allShortcuts;
  _jsonLoaded = true;

  // 加载自定义分类
  _cachedCustomCategories = getAllCustomCategories();
  // 刷新分类与域缓存
  _cachedCategories = buildCategories();
  _cachedGroups = buildGroups();

  return allShortcuts;
}

/**
 * 从 public/shortcuts/ 加载分类索引
 */
export async function loadShortcutCategories(): Promise<ShortcutCategory[]> {
  try {
    const indexRes = await fetch('/shortcuts/index.json');
    if (!indexRes.ok) throw new Error('无法加载索引文件');

    const index: ShortcutIndexItem[] = await indexRes.json();
    const shortcuts = await loadAllShortcuts();

    const categoryMap = new Map<string, number>();
    shortcuts.forEach(item => {
      categoryMap.set(item.category, (categoryMap.get(item.category) || 0) + 1);
    });

    return index.map(item => ({
      name: item.name,
      count: categoryMap.get(item.name) || 0,
      description: item.description,
      icon: item.icon
    }));
  } catch (e) {
    console.warn('加载分类索引失败，使用内置数据', e);
    return getCategoriesFromPreset();
  }
}

/**
 * 获取所有快捷键（同步，使用缓存或内置数据）
 */
export function getAllShortcuts(): ShortcutItem[] {
  if (_cachedShortcuts) return _cachedShortcuts;
  return [...PRESET_SHORTCUTS];
}

/**
 * 构建分类列表（内置 + 自定义），过滤隐藏的示例分类
 */
function buildCategories(): ShortcutCategory[] {
  // 获取隐藏的示例分类
  const hiddenCategories = getHiddenCategories();

  // 内置分类（优先用实际加载到的快捷键统计；尚未加载时退回 PRESET_SHORTCUTS）
  const builtinMap = new Map<string, ShortcutCategory>();
  const categoryCountMap = new Map<string, number>();
  const sourceShortcuts = _cachedShortcuts && _cachedShortcuts.length > 0
    ? _cachedShortcuts
    : PRESET_SHORTCUTS;
  const customNames = new Set((_cachedCustomCategories || []).map(c => c.name));
  sourceShortcuts.forEach(item => {
    // 自定义分类由后续步骤合并，这里只统计内置分类
    if (customNames.has(item.category)) return;
    categoryCountMap.set(item.category, (categoryCountMap.get(item.category) || 0) + 1);
  });
  categoryCountMap.forEach((count, name) => {
    // 过滤隐藏的示例分类
    if (!hiddenCategories.includes(name)) {
      builtinMap.set(name, {
        name,
        count,
        group: getCategoryGroup(name),
        description: getCategoryDescription(name),
        icon: getCategoryIcon(name)
      });
    }
  });

  // 合并自定义分类
  if (_cachedCustomCategories && _cachedCustomCategories.length > 0) {
    _cachedCustomCategories.forEach(cat => {
      const count = getShortcutsByCategory(cat.name).length;
      builtinMap.set(cat.name, {
        name: cat.name,
        group: '自定义',
        description: cat.description,
        icon: cat.icon,
        count
      });
    });
  }

  return Array.from(builtinMap.values());
}

/**
 * 获取所有分类（基于当前缓存的数据）
 */
export function getCategories(): ShortcutCategory[] {
  if (_cachedCategories) return _cachedCategories;
  return buildCategories();
}

function getCategoriesFromPreset(): ShortcutCategory[] {
  const categoryMap = new Map<string, number>();
  PRESET_SHORTCUTS.forEach(item => {
    categoryMap.set(item.category, (categoryMap.get(item.category) || 0) + 1);
  });

  return Array.from(categoryMap.entries()).map(([name, count]) => ({
    name,
    count,
    description: getCategoryDescription(name),
    icon: getCategoryIcon(name)
  }));
}

/**
 * 获取分类描述
 */
function getCategoryDescription(name: string): string {
  return CATEGORY_CONFIG[name]?.description || `${name} 快捷键`;
}

/**
 * 获取内置分类图标
 */
function getCategoryIcon(name: string): string {
  return CATEGORY_CONFIG[name]?.icon || '⌨️';
}

/**
 * 获取分类所属域（未配置的归「自定义」）
 */
function getCategoryGroup(name: string): string {
  return CATEGORY_CONFIG[name]?.group || '自定义';
}

/**
 * 获取域图标
 */
function getGroupIcon(name: string): string {
  return GROUP_CONFIG[name]?.icon || '📁';
}

/**
 * 构建域列表（聚合各分类的 count）
 */
function buildGroups(): ShortcutGroup[] {
  const categories = getCategories();
  const groupMap = new Map<string, { count: number; categoryCount: number }>();
  for (const cat of categories) {
    const g = cat.group || '自定义';
    const entry = groupMap.get(g) || { count: 0, categoryCount: 0 };
    entry.count += cat.count;
    entry.categoryCount += 1;
    groupMap.set(g, entry);
  }
  const groups: ShortcutGroup[] = [];
  for (const [name, v] of groupMap) {
    const cfg = GROUP_CONFIG[name];
    groups.push({
      name,
      icon: cfg?.icon || getGroupIcon(name),
      description: cfg?.description || `${name} 分类`,
      count: v.count,
      categoryCount: v.categoryCount
    });
  }
  groups.sort((a, b) => (GROUP_CONFIG[a.name]?.order ?? 100) - (GROUP_CONFIG[b.name]?.order ?? 100));
  return groups;
}

/**
 * 获取所有域（基于当前缓存的数据）
 */
export function getGroups(): ShortcutGroup[] {
  if (_cachedGroups) return _cachedGroups;
  return buildGroups();
}

/**
 * 判断是否为内置分类
 */
export function isBuiltinCategory(name: string): boolean {
  const builtinNames = new Set(PRESET_SHORTCUTS.map(s => s.category));
  return builtinNames.has(name);
}

/**
 * 判断是否为自定义分类
 */
export function isCustomCategory(name: string): boolean {
  return _cachedCustomCategories ? _cachedCustomCategories.some(c => c.name === name) : false;
}

/**
 * 根据分类获取快捷键列表
 */
export function getShortcutsByCategory(category: string): ShortcutItem[] {
  const data = getAllShortcuts();
  return data.filter(item => item.category === category);
}

/**
 * 根据ID获取快捷键
 */
export function getShortcutById(id: string): ShortcutItem | undefined {
  const data = getAllShortcuts();
  return data.find(item => item.id === id);
}

/**
 * 五笔分区标签（横/竖/撇/捺/折区），与 WUBI_ZONE_MAP 取值一致。
 * 用于把 tags 拆为「类型」与「分区」两维筛选。
 */
export const ZONE_TAGS = ['横区', '竖区', '撇区', '捺区', '折区'];

/**
 * 判断一个 tag 是否为分区标签
 */
export function isZoneTag(tag: string): boolean {
  return ZONE_TAGS.includes(tag);
}

/**
 * 标签筛选：按「类型」与「分区」两维 AND 组合过滤。
 * - typeTag === '字根'：tags 非空且只含分区标签（即字根条目）
 * - typeTag 为其它值：tags 含该类型标签
 * - zoneTag：tags 含该分区标签
 * 查看列表与训练初始化共用此逻辑，保证两处分类一致。
 */
export function filterByTags(
  items: ShortcutItem[],
  typeTag?: string,
  zoneTag?: string
): ShortcutItem[] {
  let list = items;
  if (typeTag === '字根') {
    list = list.filter(item => {
      const tags = item.tags || [];
      return tags.length > 0 && tags.every(t => ZONE_TAGS.includes(t));
    });
  } else if (typeTag) {
    list = list.filter(item => item.tags?.includes(typeTag));
  }
  if (zoneTag) {
    list = list.filter(item => item.tags?.includes(zoneTag));
  }
  return list;
}

/**
 * 洗牌算法，随机打乱数组
 */
export function shuffleArray<T>(array: T[]): T[] {
  const arr = [...array];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

/**
 * 为选择题生成干扰项
 * @param correctItem 正确答案
 * @param categoryItems 同一分类的所有项目
 * @param count 干扰项数量
 */
export function generateDistractors(
  correctItem: ShortcutItem,
  categoryItems: ShortcutItem[],
  count: number = 3
): ShortcutItem[] {
  const others = categoryItems.filter(item => item.id !== correctItem.id);
  if (others.length === 0) return [];

  const shuffled = shuffleArray(others);
  return shuffled.slice(0, Math.min(count, shuffled.length));
}

/**
 * 将按键数组格式化为显示字符串
 */
export function formatKeys(keys: string[]): string {
  return keys.join(' + ');
}

/**
 * 从输入法键位描述中提取韵母/零声母内容
 * 例如："韵母：iu" -> "iu"；"韵母：ue / ve" -> "ue\nve"
 * 又如："声母：sh / 韵母：ui" -> "ui"；"零声母：e" -> "e"
 * 自动过滤说明性汉字，只保留拼音字母。
 */
export function extractYunmu(description: string): string {
  if (!description) return '';

  // 只保留拼音字母（含 ü）
  const keepLetters = (s: string) => s.replace(/[^a-zA-Zü]/g, '');

  // 优先返回零声母
  const zeroMatch = description.match(/零声母[：:]\s*([^\n]+)/);
  if (zeroMatch) return keepLetters(zeroMatch[1]);

  // 去掉声母段
  const cleaned = description.replace(/声母[：:][^/]+/g, '').trim();

  // 提取韵母值并拆分多值（支持 " / " 或 "/"）
  const match = cleaned.match(/韵母[：:]\s*([^\n]+)/);
  if (!match) return '';
  return match[1]
    .split(/\s*\/\s*/)
    .map(s => keepLetters(s))
    .filter(Boolean)
    .join('\n');
}

/**
 * 获取双拼键位在键盘上显示的辅助标签
 * - U/I/V 代表特殊声母 sh/ch/zh，优先显示声母
 * - 其他键显示韵母/零声母
 */
export function extractShuangpinKeyHint(key: string, description: string): string {
  const upperKey = key.toUpperCase();
  if (['U', 'I', 'V'].includes(upperKey)) {
    const shengmuMatch = description.match(/声母[：:]\s*([a-zA-Z]+)/);
    if (shengmuMatch) return shengmuMatch[1];
  }
  return extractYunmu(description);
}

/**
 * 从五笔键位条目中提取字根提示
 * functionName 形如 "G键 · 王"，description 形如 "【横区一键】字根：王"
 */
export function extractWubiKeyHint(functionName: string): string {
  const match = functionName.match(/^[A-Z]键\s*[·•]\s*(.+)$/);
  return match ? match[1].trim() : '';
}

/**
 * 获取五笔分类下每个键位对应的全部字根（按数据中的练习/拆字顺序）
 */
export function getWubiKeyHints(category: string): Record<string, string[]> {
  const items = getShortcutsByCategory(category);
  const map: Record<string, string[]> = {};
  for (const item of items) {
    if (!/^[A-Z]键\s*[·•]\s*.+$/.test(item.functionName)) continue;
    const key = item.keys[0]?.toUpperCase();
    if (!key) continue;
    const hint = extractWubiKeyHint(item.functionName);
    if (!hint) continue;
    if (!map[key]) map[key] = [];
    map[key].push(hint);
  }
  return map;
}

/**
 * 获取五笔条目的拆字字根提示（按编码顺序）。
 * - 若条目已标注 rootHints，直接返回；
 * - 若为基础键位条目，返回当前字根；
 * - 否则按 keys 顺序，回退到每个键的第一个基础字根。
 */
export function getWubiRootHints(item: ShortcutItem, category: string): string[] {
  if (item.rootHints && item.rootHints.length > 0) return item.rootHints;
  const baseHint = extractWubiKeyHint(item.functionName);
  if (baseHint) return [baseHint];
  const keyHints = getWubiKeyHints(category);
  return item.keys.map(k => keyHints[k.toUpperCase()]?.[0] ?? '').filter(Boolean);
}

/**
 * 从输入法练习条目的 description 中提取拼音提示
 * 例如："常用字，zhong -> vs" -> "zhong"；"词组，wo men -> womf" -> "wo men"
 * 一级简码等无拼音映射时返回空字符串。
 */
export function extractPinyinHint(description: string): string {
  if (!description) return '';
  const match = description.match(/[，,]\s*([^->]+?)\s*->/);
  return match ? match[1].trim() : '';
}

/**
 * 标准化按键名称，用于比较
 */
export function normalizeKey(key: string): string {
  const keyMap: Record<string, string> = {
    'control': 'ctrl',
    'ctrl': 'ctrl',
    'alt': 'alt',
    'shift': 'shift',
    'meta': 'win',
    'win': 'win',
    'command': 'win',
    'cmd': 'win',
    'escape': 'esc',
    'esc': 'esc',
    'delete': 'del',
    'del': 'del',
    'insert': 'ins',
    'ins': 'ins',
    'pageup': 'pageup',
    'pagedown': 'pagedown',
    'home': 'home',
    'end': 'end',
    'arrowup': 'up',
    'arrowdown': 'down',
    'arrowleft': 'left',
    'arrowright': 'right',
    'up': 'up',
    'down': 'down',
    'left': 'left',
    'right': 'right',
    'backspace': 'backspace',
    'tab': 'tab',
    'enter': 'enter',
    'return': 'enter',
    'space': 'space',
    ' ': 'space',
    'spacebar': 'space',
    // Shift 符号映射为基础符号（组合键中 Shift 会影响 event.key）
    '{': '[',
    '}': ']',
    '|': '\\',
    ':': ';',
    '"': "'",
    '<': ',',
    '>': '.',
    '?': '/',
    '~': '`',
    '!': '1',
    '@': '2',
    '#': '3',
    '$': '4',
    '%': '5',
    '^': '6',
    '&': '7',
    '*': '8',
    '(': '9',
    ')': '0',
    '_': '-',
    '+': '=',
  };

  const lower = key.toLowerCase().trim();
  // 先对原始 key（trim 前）做映射查找，避免空格被 trim 成空字符串
  return keyMap[key.toLowerCase()] || keyMap[lower] || lower;
}

/**
 * 判断用户按下的按键组合是否与目标快捷键匹配
 */
export function matchShortcut(
  pressedKeys: Set<string>,
  targetKeys: string[]
): boolean {
  const normalizedTarget = targetKeys.map(k => normalizeKey(k));
  const normalizedPressed = Array.from(pressedKeys).map(k => normalizeKey(k));

  if (normalizedPressed.length !== normalizedTarget.length) {
    return false;
  }

  const sortedTarget = [...normalizedTarget].sort();
  const sortedPressed = [...normalizedPressed].sort();

  return sortedTarget.every((key, index) => key === sortedPressed[index]);
}

/**
 * 检查按键是否是修饰键
 */
export function isModifierKey(key: string): boolean {
  const modifiers = ['ctrl', 'alt', 'shift', 'win', 'meta', 'command', 'cmd'];
  return modifiers.includes(normalizeKey(key));
}
