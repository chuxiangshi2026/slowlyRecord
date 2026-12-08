/**
 * 记忆牢固度（移动端全局设置，与桌面端 user-set 的 memoryFirmness 语义一致）
 *
 * 答对升级步长：正常 +1 / 较强 +2 / 极强 +3（对齐桌面端 src/utils/srs.ts 的
 * computeLevelUp 口径），封顶 12 级由 updateWordLevel 统一钳制。
 * 该设置随同步包 userSettings 双端互通：桌面端推送已携带（src/utils/sync-manager.ts），
 * 移动端拉取时经 applyMemoryFirmness 应用；移动端推送时在 collectSyncData 带上，
 * 桌面端 restoreUserSettings 已能读取，无需改桌面端。
 */

export type MemoryFirmness = '正常' | '较强' | '极强'

const STORAGE_KEY = 'slowlyrecord_memory_firmness'
const VALID_VALUES: readonly string[] = ['正常', '较强', '极强']

let cache: MemoryFirmness | null = null

export function getMemoryFirmness(): MemoryFirmness {
  if (cache) return cache
  try {
    const saved = uni.getStorageSync(STORAGE_KEY)
    cache = VALID_VALUES.includes(saved) ? (saved as MemoryFirmness) : '正常'
  } catch {
    cache = '正常'
  }
  return cache
}

export function setMemoryFirmness(firmness: MemoryFirmness): void {
  cache = firmness
  try {
    uni.setStorageSync(STORAGE_KEY, firmness)
  } catch { /* 存储失败不影响本次行为 */ }
}

/** 答对升级步长：正常 +1，较强 +2，极强 +3（封顶由调用方钳制到 12 级） */
export function firmnessIncrement(firmness: MemoryFirmness = getMemoryFirmness()): number {
  if (firmness === '较强') return 2
  if (firmness === '极强') return 3
  return 1
}

/** 同步拉取时应用远端设置：非法/缺失值忽略，保持本地当前值 */
export function applyMemoryFirmness(value: unknown): void {
  if (typeof value === 'string' && VALID_VALUES.includes(value)) {
    setMemoryFirmness(value as MemoryFirmness)
  }
}
