export const AI_ASSISTANT_STORAGE_KEY = 'slowlyrecord_ai_assistant_enabled'

export interface StorageLike {
  getItem(key: string): string | null
  setItem(key: string, value: string): void
  removeItem(key: string): void
}

function browserStorage(): StorageLike | null {
  try {
    return typeof localStorage === 'undefined' ? null : localStorage
  } catch {
    return null
  }
}

export function readAiAssistantEnabled(storage: StorageLike | null = browserStorage()): boolean {
  if (!storage) return false
  try {
    const value = storage.getItem(AI_ASSISTANT_STORAGE_KEY)
    return value === '1' || value === 'true'
  } catch {
    return false
  }
}

export function writeAiAssistantEnabled(enabled: boolean, storage: StorageLike | null = browserStorage()): void {
  if (!storage) return
  try {
    storage.setItem(AI_ASSISTANT_STORAGE_KEY, enabled ? '1' : '0')
  } catch {
    return
  }
  try {
    if (typeof window !== 'undefined' && typeof window.dispatchEvent === 'function') {
      window.dispatchEvent(new CustomEvent('sr-ai-assistant-change', { detail: { enabled } }))
    }
  } catch {
    // 无页面环境时忽略事件通知
  }
}
