import { describe, it, expect } from 'vitest'
import { isStageDoubleTap, isStageLongPress, STAGE_DOUBLE_TAP_MS, STAGE_LONG_PRESS_MS } from './focus-tap'

describe('isStageDoubleTap', () => {
  it('没有上一下点击时是单击', () => {
    expect(isStageDoubleTap(1000, 0)).toBe(false)
  })

  it('窗口内的第二下是双击', () => {
    expect(isStageDoubleTap(1000 + STAGE_DOUBLE_TAP_MS - 1, 1000)).toBe(true)
  })

  it('刚好等于窗口按新的单击处理，避免边界歧义', () => {
    expect(isStageDoubleTap(1000 + STAGE_DOUBLE_TAP_MS, 1000)).toBe(false)
  })

  it('超过窗口是单击', () => {
    expect(isStageDoubleTap(1000 + STAGE_DOUBLE_TAP_MS + 1, 1000)).toBe(false)
  })
})

describe('isStageLongPress', () => {
  it('未到阈值按普通点击处理', () => {
    expect(isStageLongPress(STAGE_LONG_PRESS_MS - 1)).toBe(false)
  })

  it('刚好到阈值算长按', () => {
    expect(isStageLongPress(STAGE_LONG_PRESS_MS)).toBe(true)
  })

  it('长按阈值必须明显长于双击窗口，否则手势会互相误判', () => {
    expect(STAGE_LONG_PRESS_MS).toBeGreaterThan(STAGE_DOUBLE_TAP_MS)
    expect(STAGE_LONG_PRESS_MS - STAGE_DOUBLE_TAP_MS).toBeGreaterThanOrEqual(200)
  })
})
