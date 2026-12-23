export type TaskTagType = 'words' | 'wordbook' | 'text' | 'number' | 'letter' | 'palace'
export type MemoryTaskType = TaskTagType

export const ALL_TASK_TAG_TYPES: TaskTagType[] = ['words', 'text', 'number', 'wordbook', 'letter', 'palace']
export const DEFAULT_TASK_TAG_TYPES: TaskTagType[] = ['words', 'text', 'number']
export const TASK_TAG_LABELS: Record<TaskTagType, string> = {
  words: '单词',
  wordbook: '词集',
  text: '文本',
  number: '数字',
  letter: '字母',
  palace: '宫殿',
}
export const TASK_TAG_STORAGE_KEY = 'sr-home-task-tags'

export interface TaskCounts {
  words: number
  wordbook?: number
  text: number
  number: number
  letter: number
  palace: number
}

export interface TodayTaskInput {
  counts: TaskCounts
  hasAnyContent: boolean
  lastType?: string | null
  articleId?: string
  palaceId?: string
  wordbookPageId?: string
  selectedTags?: TaskTagType[]
}

export interface TaskBreakdownItem {
  type: TaskTagType
  label: string
  count: number
  displayCount: string
  url: string
}

export interface TodayTaskSummary {
  total: number
  displayTotal: string
  headline: string
  hasAnyContent: boolean
  breakdown: TaskBreakdownItem[]
  breakdownText: string
  primaryType: TaskTagType | null
  primaryText: string
  primaryUrl: string | null
  showCompletionNote: boolean
}

const ACTIONS: Record<TaskTagType, string> = {
  words: '复习单词',
  wordbook: '复习词集',
  text: '复习文本',
  number: '复习数字',
  letter: '复习字母',
  palace: '巡视宫殿',
}
const LETTER_PRACTICE_URL = '/subPackages/pages-memory/letter-memory/letter-practice?mode=recall'

export const LAST_MEMORY_TYPE_KEY = 'slowlyrecord_last_memory_type'

function normalizeTagTypes(value: unknown): TaskTagType[] {
  if (!Array.isArray(value)) return []
  const valid = value.filter((item): item is TaskTagType =>
    typeof item === 'string' && (ALL_TASK_TAG_TYPES as string[]).includes(item),
  )
  return ALL_TASK_TAG_TYPES.filter((type) => valid.includes(type))
}

export function loadTaskTagTypes(): TaskTagType[] {
  let raw: unknown
  try {
    raw = uni.getStorageSync(TASK_TAG_STORAGE_KEY)
  } catch {
    return [...DEFAULT_TASK_TAG_TYPES]
  }
  if (raw === '' || raw === null || raw === undefined) return [...DEFAULT_TASK_TAG_TYPES]
  if (typeof raw === 'string') {
    if (!raw.trim()) return [...DEFAULT_TASK_TAG_TYPES]
    try {
      raw = JSON.parse(raw)
    } catch {
      return [...DEFAULT_TASK_TAG_TYPES]
    }
  }
  if (!Array.isArray(raw)) return [...DEFAULT_TASK_TAG_TYPES]
  return normalizeTagTypes(raw)
}

export function saveTaskTagTypes(types: TaskTagType[]): void {
  try {
    uni.setStorageSync(TASK_TAG_STORAGE_KEY, normalizeTagTypes(types))
  } catch { /* 存储失败不影响页面内状态 */ }
}

export function formatTaskCount(value: number): string {
  const safe = Math.max(0, Math.floor(Number(value) || 0))
  return safe > 99 ? '99+' : String(safe)
}

export function isMemoryTaskType(value: unknown): value is TaskTagType {
  return typeof value === 'string' && (ALL_TASK_TAG_TYPES as string[]).includes(value)
}

export function getWordbookPracticeUrl(wordbookPageId?: string): string {
  return wordbookPageId
    ? `/subPackages/pages-memory/word-book/page?pageId=${encodeURIComponent(wordbookPageId)}`
    : '/subPackages/pages-memory/word-book/list'
}

export function getTaskPracticeUrl(
  type: TaskTagType,
  input?: Pick<TodayTaskInput, 'articleId' | 'palaceId' | 'wordbookPageId'>,
): string {
  switch (type) {
    case 'words':
      return '/pages/review/review'
    case 'wordbook':
      return getWordbookPracticeUrl(input?.wordbookPageId)
    case 'text':
      return input?.articleId
        ? `/subPackages/pages-memory/text-memory/recall?id=${encodeURIComponent(input.articleId)}`
        : '/subPackages/pages-memory/text-memory/text-memory'
    case 'number':
      return '/subPackages/pages-memory/number-memory/practice?mode=entries&due=1'
    case 'letter':
      return LETTER_PRACTICE_URL
    case 'palace':
      return input?.palaceId
        ? `/subPackages/pages-memory/memory-palace/review?palaceId=${encodeURIComponent(input.palaceId)}`
        : '/subPackages/pages-memory/memory-palace/list'
  }
}

export function buildTodayTaskSummary(input: TodayTaskInput): TodayTaskSummary {
  const selected = input.selectedTags ? normalizeTagTypes(input.selectedTags) : [...DEFAULT_TASK_TAG_TYPES]
  const counts: Record<TaskTagType, number> = {
    words: Math.max(0, input.counts.words || 0),
    wordbook: Math.max(0, input.counts.wordbook || 0),
    text: Math.max(0, input.counts.text || 0),
    number: Math.max(0, input.counts.number || 0),
    letter: Math.max(0, input.counts.letter || 0),
    palace: Math.max(0, input.counts.palace || 0),
  }
  const breakdown: TaskBreakdownItem[] = selected.map((type) => ({
    type,
    label: TASK_TAG_LABELS[type],
    count: counts[type],
    displayCount: formatTaskCount(counts[type]),
    url: getTaskPracticeUrl(type, input),
  }))
  // 标签只控制展示与主按钮目标，总数和完成态始终按全部六类真实到期计算
  const total = ALL_TASK_TAG_TYPES.reduce((sum, type) => sum + counts[type], 0)
  const positive = breakdown.filter((item) => item.count > 0)
  const lastType = isMemoryTaskType(input.lastType) ? input.lastType : null
  const preferredLast = lastType ? breakdown.find((item) => item.type === lastType) : undefined
  const primaryItem = preferredLast || breakdown.find((item) => item.count > 0) || breakdown[0]

  let primaryType: TaskTagType | null = primaryItem ? primaryItem.type : null
  let primaryText = primaryItem ? ACTIONS[primaryItem.type] : '管理复习标签'
  let primaryUrl: string | null = primaryItem ? primaryItem.url : '/pages/settings/task-tags'

  if (primaryItem?.type === 'number' && primaryItem.count === 0) {
    primaryText = '添加数字'
    primaryUrl = '/subPackages/pages-memory/number-memory/entry-edit'
  } else if (primaryItem && total === 0) {
    primaryType = null
    primaryText = '添加内容'
    primaryUrl = null
  }

  return {
    total,
    displayTotal: formatTaskCount(total),
    headline: total > 0 ? '今日待复习' : input.hasAnyContent ? '今日任务已完成' : '从一种内容开始',
    hasAnyContent: input.hasAnyContent,
    breakdown,
    breakdownText: positive.map((item) => `${item.label} ${item.displayCount}`).join(' · '),
    primaryType,
    primaryText,
    primaryUrl,
    showCompletionNote: total === 0 && input.hasAnyContent,
  }
}
