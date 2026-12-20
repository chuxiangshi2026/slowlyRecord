import { beforeEach, describe, expect, it } from 'vitest'
import {
  isLabMissionStarted,
  loadLabMission,
  markLabMissionCompleted,
  markLabMissionStarted,
} from './lab-mission-storage'

describe('lab-mission-storage', () => {
  const store: Record<string, any> = {}

  beforeEach(() => {
    for (const k of Object.keys(store)) delete store[k]
    ;(globalThis as any).uni = {
      getStorageSync: (k: string) => store[k] ?? '',
      setStorageSync: (k: string, v: any) => { store[k] = v },
    }
  })

  it('读写开始与完成标记，重复完成保持首次完成时间', () => {
    expect(loadLabMission('circuit-basic')).toBeNull()
    expect(isLabMissionStarted('circuit-basic')).toBe(false)

    markLabMissionStarted('circuit-basic', 1000)
    expect(isLabMissionStarted('circuit-basic')).toBe(true)
    expect(loadLabMission('circuit-basic')).toBeNull()

    const first = markLabMissionCompleted('circuit-basic', 2000)
    expect(first.completedAt).toBe(2000)
    expect(loadLabMission('circuit-basic')?.completedAt).toBe(2000)

    const again = markLabMissionCompleted('circuit-basic', 9999)
    expect(again.completedAt).toBe(2000)
    expect(again.startedAt).toBe(1000)
  })

  it('损坏数据按未完成处理', () => {
    store['slowlyrecord_lab_missions_v1'] = '{bad-json'
    expect(loadLabMission('circuit-basic')).toBeNull()
    store['slowlyrecord_lab_missions_v1'] = JSON.stringify({ 'circuit-basic': { completedAt: 'abc' } })
    expect(loadLabMission('circuit-basic')).toBeNull()
    store['slowlyrecord_lab_missions_v1'] = JSON.stringify(['circuit-basic'])
    expect(loadLabMission('circuit-basic')).toBeNull()
  })
})
