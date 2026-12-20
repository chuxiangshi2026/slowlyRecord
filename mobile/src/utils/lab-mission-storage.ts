export interface LabMissionRecord {
  missionId: string
  completedAt: number
  startedAt?: number
}

const STORAGE_KEY = 'slowlyrecord_lab_missions_v1'

function readAll(): Record<string, LabMissionRecord> {
  try {
    const raw = uni.getStorageSync(STORAGE_KEY)
    if (!raw) return {}
    const parsed = typeof raw === 'string' ? JSON.parse(raw) : raw
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return {}
    return parsed as Record<string, LabMissionRecord>
  } catch {
    return {}
  }
}

function writeAll(data: Record<string, LabMissionRecord>): void {
  try {
    uni.setStorageSync(STORAGE_KEY, JSON.stringify(data))
  } catch { /* 存储失败不阻塞任务流程 */ }
}

export function loadLabMission(missionId: string): LabMissionRecord | null {
  const record = readAll()[missionId]
  if (!record || typeof record !== 'object' || !(Number(record.completedAt) > 0)) return null
  return {
    missionId,
    completedAt: Number(record.completedAt),
    ...(Number(record.startedAt) > 0 ? { startedAt: Number(record.startedAt) } : {}),
  }
}

export function isLabMissionStarted(missionId: string): boolean {
  const record = readAll()[missionId]
  return Number(record?.startedAt) > 0 || Number(record?.completedAt) > 0
}

export function markLabMissionStarted(missionId: string, now = Date.now()): void {
  const all = readAll()
  const prev = all[missionId]
  if (Number(prev?.startedAt) > 0 || Number(prev?.completedAt) > 0) return
  all[missionId] = { missionId, completedAt: 0, startedAt: now }
  writeAll(all)
}

export function markLabMissionCompleted(missionId: string, now = Date.now()): LabMissionRecord {
  const all = readAll()
  const prev = all[missionId]
  if (Number(prev?.completedAt) > 0) {
    return { missionId, completedAt: Number(prev.completedAt), ...(Number(prev.startedAt) > 0 ? { startedAt: Number(prev.startedAt) } : {}) }
  }
  const record: LabMissionRecord = {
    missionId,
    completedAt: now,
    ...(Number(prev?.startedAt) > 0 ? { startedAt: Number(prev.startedAt) } : {}),
  }
  all[missionId] = record
  writeAll(all)
  return record
}
