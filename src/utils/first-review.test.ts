// @vitest-environment jsdom
/**
 * 本机首次复习完成标记测试：第一次返回 true 并落标记，之后永远 false（review.first_complete 防重）。
 * 以及「明日到期数」纯函数 countDueNextDay 的边界：明天 0 点（含）到后天 0 点（不含）、
 * 已到期不计、满级 remember 跳过、等级封顶。now 由调用方传入，时区行为稳定。
 */
import { beforeEach, describe, expect, it } from 'vitest'
import { markFirstReviewComplete, countDueNextDay } from './first-review'
import { DEFAULT_INTERVALS } from '@/constants'
import { clampLevel } from '@/utils/srs'

/** 与实现无关的独立预期：直接用日历字面量构造「明天 0 点 / 后天 0 点」（now 固定为 2026-12-10） */
function tomorrowRange(_now: Date): { start: number; end: number } {
  return { start: new Date(2026, 11, 11).getTime(), end: new Date(2026, 11, 12).getTime() }
}

/** 构造一个下次到期时间 = learnMs + DEFAULT_INTERVALS[level] 的词 */
function wordDueAt(learnMs: number, level = 1, overrides: Record<string, unknown> = {}) {
  return { learnDate: new Date(learnMs), level, remember: false, ...overrides }
}

describe('first-review 首次复习完成标记', () => {
  beforeEach(() => {
    localStorage.clear()
  })

  it('第一次返回 true 并写入标记，之后返回 false', () => {
    expect(markFirstReviewComplete()).toBe(true)
    expect(localStorage.getItem('slowlyrecord-first-review-complete')).toBe('1')

    expect(markFirstReviewComplete()).toBe(false)
    expect(markFirstReviewComplete()).toBe(false)
  })
})

describe('countDueNextDay 明日到期数', () => {
  // 固定本地时间 2026-12-10 09:00，明天窗口为 12-11 00:00 ~ 12-12 00:00
  const now = new Date(2026, 11, 10, 9, 0, 0)
  const { start, end } = tomorrowRange(now)

  it('到期时间恰好落在明天 0 点（含）计入', () => {
    const dueAt = start
    const learnMs = dueAt - DEFAULT_INTERVALS[3] * 60 * 1000
    expect(countDueNextDay([wordDueAt(learnMs, 3)], now)).toBe(1)
  })

  it('到期时间早于明天 0 点（含今天到期的）不计入', () => {
    // 恰好在明天 0 点之前 1 毫秒
    const learnMs = start - 1 - DEFAULT_INTERVALS[3] * 60 * 1000
    expect(countDueNextDay([wordDueAt(learnMs, 3)], now)).toBe(0)
  })

  it('到期时间恰好在后天 0 点（窗口不含右端）不计入', () => {
    const learnMs = end - DEFAULT_INTERVALS[3] * 60 * 1000
    expect(countDueNextDay([wordDueAt(learnMs, 3)], now)).toBe(0)
  })

  it('早已到期（dueAt < now）的词不计入', () => {
    // level 1 间隔 5 分钟，半小时前学的 → 今天已到期
    const learnMs = now.getTime() - 30 * 60 * 1000
    expect(countDueNextDay([wordDueAt(learnMs, 1)], now)).toBe(0)
  })

  it('到期时间在明天窗口内、但跨正午/午夜边界的多个词分别计数', () => {
    const w1 = wordDueAt(start - DEFAULT_INTERVALS[4] * 60 * 1000, 4)                 // 明天 0 点
    const w2 = wordDueAt(end - 60 * 1000 - DEFAULT_INTERVALS[5] * 60 * 1000, 5)     // 明天 23:59
    expect(countDueNextDay([w1, w2], now)).toBe(2)
  })

  it('满级已记住（remember）的词跳过', () => {
    const learnMs = start - DEFAULT_INTERVALS[2] * 60 * 1000
    expect(countDueNextDay([wordDueAt(learnMs, 2, { remember: true })], now)).toBe(0)
  })

  it('等级越界时按封顶等级计算（与 SRS clampLevel 一致）', () => {
    const level = 99
    const learnMs = start - DEFAULT_INTERVALS[clampLevel(level)] * 60 * 1000
    expect(countDueNextDay([wordDueAt(learnMs, level)], now)).toBe(1)
  })

  it('夏令时切换日按本地日历取「后天 0 点」：窗口不是固定 24 小时', () => {
    const originalTz = process.env.TZ
    try {
      // 北美东部时区：2026-03-08 春令时 02:00→03:00，3-8 当天只有 23 小时
      process.env.TZ = 'America/New_York'
      const now = new Date(2026, 2, 7, 12, 0, 0)
      // 环境守卫：确认 TZ 生效（3-7 为 EST，UTC-5）
      expect(now.getTimezoneOffset()).toBe(300)

      // 明天窗口 = 3-8 00:00 ~ 3-9 00:00（日历语义，仅 23 小时）
      // 3-9 00:30 到期：日历经后天 0 点截断 → 不计；若错误地用 start+24h（=3-9 01:00）则会计入
      const afterEnd = new Date(2026, 2, 9, 0, 30)
      const learnAfter = afterEnd.getTime() - DEFAULT_INTERVALS[3] * 60 * 1000
      expect(countDueNextDay([wordDueAt(learnAfter, 3)], now)).toBe(0)

      // 对照：3-8 23:30 到期在窗口内 → 计入
      const inside = new Date(2026, 2, 8, 23, 30)
      const learnInside = inside.getTime() - DEFAULT_INTERVALS[3] * 60 * 1000
      expect(countDueNextDay([wordDueAt(learnInside, 3)], now)).toBe(1)
    } finally {
      // originalTz 为 undefined 时不能赋字符串 'undefined'，需删除变量以恢复原环境
      if (originalTz === undefined) delete process.env.TZ
      else process.env.TZ = originalTz
    }
  })
})
