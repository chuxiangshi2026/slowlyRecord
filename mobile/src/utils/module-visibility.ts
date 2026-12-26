export type ModuleId =
  | 'words' | 'add-content'
  | 'wordbook' | 'letter' | 'text' | 'number' | 'palace' | 'sentences'
  | 'phonetic' | 'phonics' | 'knowledge' | 'quiz' | 'physics-lab'
  | 'memorytest' | 'grapher' | 'translate' | 'speak' | 'assistant'

export interface ModuleInfo {
  id: ModuleId
  label: string
  desc: string
  core?: boolean
}

export const MODULES: ModuleInfo[] = [
  { id: 'words', label: '单词学习', desc: '含单词列表、词库、拼写、专注与错题本', core: true },
  { id: 'add-content', label: '添加内容', desc: '添加单词、文章、数字条目或新建宫殿', core: true },
  { id: 'wordbook', label: '词集', desc: '单词学习页，按页编排与复习' },
  { id: 'letter', label: '字母映射', desc: '字母组合图像编码，辅助拼写记忆' },
  { id: 'text', label: '诗词与文章', desc: '遮挡、填空、闯关与默写背诵' },
  { id: 'number', label: '数字记忆', desc: '数字桩编码与故事联想' },
  { id: 'palace', label: '记忆宫殿', desc: '创建宫殿、挂载内容与巡视' },
  { id: 'sentences', label: '句子收藏', desc: '收藏句子与译文并回顾' },
  { id: 'phonetic', label: '音标学习', desc: '音标识别、辨音与拆音练习' },
  { id: 'phonics', label: '自然拼读', desc: '拼读练习与听音选词' },
  { id: 'knowledge', label: '知识库', desc: '内置知识包浏览与练习' },
  { id: 'quiz', label: '知识闯关', desc: '多类知识挑战与错题回炉' },
  { id: 'physics-lab', label: '科学大冒险', desc: '边玩边学的科学互动闯关' },
  { id: 'memorytest', label: '记忆测试', desc: '测评当前记忆水平' },
  { id: 'grapher', label: '函数图像', desc: '公式与函数动态可视化' },
  { id: 'translate', label: '翻译取词', desc: '文本翻译与拍照取词' },
  { id: 'speak', label: '口语翻译', desc: '中文译英文口语与朗读' },
  { id: 'assistant', label: '学习助手', desc: '本地搜索、规则助记与建宫工具' },
]

export const MODULE_LABELS = Object.fromEntries(MODULES.map((m) => [m.id, m.label])) as Record<ModuleId, string>

export const MODULE_VISIBILITY_KEY = 'sr-module-visibility'

function defaultVisibility(): Record<ModuleId, boolean> {
  return Object.fromEntries(MODULES.map((m) => [m.id, true])) as Record<ModuleId, boolean>
}

function findModule(id: string): ModuleInfo | undefined {
  return MODULES.find((m) => m.id === id)
}

// 读取缓存：raw 用唯一哨兵，避免 undefined 与首次未缓存混淆
const CACHE_EMPTY = Symbol('module-visibility-cache-empty')
let cachedRaw: unknown = CACHE_EMPTY
let cachedParsed: Record<ModuleId, boolean> | null = null

export function resetModuleVisibilityCache(): void {
  cachedRaw = CACHE_EMPTY
  cachedParsed = null
}

export function loadModuleVisibility(): Record<ModuleId, boolean> {
  let raw: unknown
  try {
    raw = uni.getStorageSync(MODULE_VISIBILITY_KEY)
  } catch {
    return defaultVisibility()
  }
  if (cachedParsed !== null && Object.is(raw, cachedRaw)) {
    return { ...cachedParsed }
  }
  const result = parseVisibility(raw)
  cachedRaw = raw
  cachedParsed = result
  return { ...result }
}

function parseVisibility(raw: unknown): Record<ModuleId, boolean> {
  const result = defaultVisibility()
  try {
    let saved: unknown = raw
    if (typeof raw === 'string') {
      if (!raw.trim()) return result
      saved = JSON.parse(raw)
    }
    if (!saved || typeof saved !== 'object' || Array.isArray(saved)) return result
    const record = saved as Record<string, unknown>
    for (const mod of MODULES) {
      if (mod.core) {
        result[mod.id] = true
      } else {
        const value = record[mod.id]
        if (typeof value === 'boolean') result[mod.id] = value
      }
    }
  } catch {
    return defaultVisibility()
  }
  return result
}

export function isModuleEnabled(id?: string | null): boolean {
  if (!id) return true
  const mod = findModule(id)
  if (!mod || mod.core) return true
  return loadModuleVisibility()[mod.id]
}

export function setModuleEnabled(id: ModuleId, enabled: boolean): void {
  const mod = findModule(id)
  if (!mod) return
  const next = loadModuleVisibility()
  next[id] = mod.core ? true : enabled
  try {
    uni.setStorageSync(MODULE_VISIBILITY_KEY, next)
  } catch { /* 存储失败不阻塞当次操作 */ }
}

export function countDisabledModules(): number {
  const current = loadModuleVisibility()
  return MODULES.filter((m) => !m.core && !current[m.id]).length
}
