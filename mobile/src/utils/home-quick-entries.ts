import { FEATURE_REGISTRY, isFeatureVisible } from './feature-registry'

export interface QuickEntry {
  id: string
  icon: string
  cls: string
  text: string
  url: string
}

export const QUICK_ENTRIES: QuickEntry[] = FEATURE_REGISTRY.map((item) => ({
  id: item.id,
  icon: '',
  cls: item.group,
  text: item.text,
  url: item.path,
}))

export const DEFAULT_QUICK_ENTRY_IDS = ['dictation', 'translate', 'text', 'number', 'phonetic', 'phonics', 'letter', 'add-content']

const STORAGE_KEY = 'home-quick-entries'
const QUICK_ENTRY_MAP = new Map(QUICK_ENTRIES.map((entry) => [entry.id, entry]))

function normalizeQuickId(id: string): string {
  return id === 'addword' ? 'add-content' : id
}

export function loadQuickEntryIds(): string[] {
  try {
    const raw = uni.getStorageSync(STORAGE_KEY)
    if (raw === '' || raw === null || raw === undefined) return [...DEFAULT_QUICK_ENTRY_IDS]
    if (!Array.isArray(raw)) return [...DEFAULT_QUICK_ENTRY_IDS]
    const result: string[] = []
    for (const item of raw) {
      if (typeof item !== 'string') continue
      const id = normalizeQuickId(item)
      if (QUICK_ENTRY_MAP.has(id) && !result.includes(id)) result.push(id)
    }
    return result
  } catch {
    return [...DEFAULT_QUICK_ENTRY_IDS]
  }
}

export function loadQuickEntries(ids?: string[]): QuickEntry[] {
  const source = ids ?? loadQuickEntryIds()
  const result: QuickEntry[] = []
  for (const rawId of source) {
    const id = normalizeQuickId(rawId)
    const entry = QUICK_ENTRY_MAP.get(id)
    if (!entry) continue
    const feature = FEATURE_REGISTRY.find((item) => item.id === id)
    if (!feature || !isFeatureVisible(feature)) continue
    result.push(entry)
  }
  return result
}

export function mergeQuickEntryIds(visibleIds: string[], preservedHiddenIds: string[]): string[] {
  const result: string[] = []
  for (const rawId of [...visibleIds, ...preservedHiddenIds]) {
    if (typeof rawId !== 'string') continue
    const id = normalizeQuickId(rawId)
    if (QUICK_ENTRY_MAP.has(id) && !result.includes(id)) result.push(id)
  }
  return result
}

export function saveQuickEntryIds(ids: string[]): void {
  try {
    uni.setStorageSync(STORAGE_KEY, ids)
  } catch { /* 存储失败不影响使用 */ }
}
