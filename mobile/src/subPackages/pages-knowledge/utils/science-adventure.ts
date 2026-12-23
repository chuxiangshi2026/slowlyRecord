import type { AdventureProgress } from './adventure-progress'
import { loadAdventureProgress, saveAdventureProgress } from './adventure-storage'
import type { ScienceAdventurePack } from './science-adventure-core'

export * from './science-adventure-core'

export function loadScienceAdventureProgress(pack: ScienceAdventurePack): AdventureProgress {
  return loadAdventureProgress(pack.storageKey)
}

export function saveScienceAdventureProgress(pack: ScienceAdventurePack, progress: AdventureProgress): boolean {
  return saveAdventureProgress(pack.storageKey, progress)
}
