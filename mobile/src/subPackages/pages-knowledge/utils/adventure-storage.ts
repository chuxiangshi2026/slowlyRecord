import {
  mergeAdventureProgress,
  parseAdventureProgress,
  type AdventureProgress,
} from './adventure-progress'

export function loadAdventureProgress(storageKey: string): AdventureProgress {
  try {
    return parseAdventureProgress(uni.getStorageSync(storageKey))
  } catch {
    return {}
  }
}

export function saveAdventureProgress(storageKey: string, progress: AdventureProgress): boolean {
  try {
    const merged = mergeAdventureProgress(progress, loadAdventureProgress(storageKey))
    uni.setStorageSync(storageKey, JSON.stringify(merged))
    return true
  } catch {
    return false
  }
}
