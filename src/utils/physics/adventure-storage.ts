import {
  mergeAdventureProgress,
  parseAdventureProgress,
  type AdventureProgress,
} from './science-adventure-shared'

export function loadDesktopAdventureProgress(storageKey: string): AdventureProgress {
  try {
    return parseAdventureProgress(localStorage.getItem(storageKey))
  } catch {
    return {}
  }
}

export function saveDesktopAdventureProgress(storageKey: string, progress: AdventureProgress): boolean {
  try {
    const merged = mergeAdventureProgress(progress, loadDesktopAdventureProgress(storageKey))
    localStorage.setItem(storageKey, JSON.stringify(merged))
    return true
  } catch {
    return false
  }
}
