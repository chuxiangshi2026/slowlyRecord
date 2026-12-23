// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest'
import { mount } from '@vue/test-utils'
import CircuitAdventureStage from './CircuitAdventureStage.vue'

vi.mock('@dcloudio/uni-app', () => ({
  onShow: vi.fn(),
  onHide: vi.fn(),
}))
vi.mock('@/stores/useTheme', () => ({
  useTheme: () => ({ isDark: false }),
}))

interface MockCanvasSetup {
  fillTexts: string[]
  canvasNode: any
  getContextSpy: ReturnType<typeof vi.fn>
  rafCalls: () => number
  runNextFrame: (ts?: number) => void
}

function createMockCanvas(options: { rectLeft?: number; rectTop?: number; deferNodeExec?: boolean } = {}): MockCanvasSetup & { triggerNodeExec: () => void } {
  let width = 300
  let height = 150
  const fillTexts: string[] = []
  let rafCb: ((ts: number) => void) | null = null
  let rafCount = 0
  const gradient = { addColorStop: () => {} }
  const ctx: any = new Proxy({}, {
    get(_t, key: string) {
      if (key === 'createLinearGradient' || key === 'createRadialGradient') return () => gradient
      if (key === 'fillText') return (text: string) => { fillTexts.push(String(text)) }
      return () => {}
    },
    set() { return true },
  })
  const getContextSpy = vi.fn(() => ctx)
  const canvasNode: any = {
    get width() { return width },
    set width(v: number) { width = v },
    get height() { return height },
    set height(v: number) { height = v },
    getContext: getContextSpy,
    requestAnimationFrame: (cb: (ts: number) => void) => { rafCb = cb; rafCount++; return rafCount },
    cancelAnimationFrame: () => {},
  }

  let deferredExecCb: ((res: any) => void) | null = null
  vi.stubGlobal('uni', {
    getWindowInfo: () => ({ windowWidth: 375, pixelRatio: 2 }),
    createSelectorQuery: () => {
      const q: any = {
        _rectCb: null as null | ((r: any) => void),
        in: () => q,
        select: () => q,
        fields: () => q,
        boundingClientRect: (cb: (r: any) => void) => { q._rectCb = cb; return q },
        exec: (cb?: (res: any) => void) => {
          if (cb) {
            if (options.deferNodeExec) deferredExecCb = cb
            else cb([{ node: canvasNode }])
          } else if (q._rectCb) {
            q._rectCb({ left: options.rectLeft ?? 0, top: options.rectTop ?? 0 })
          }
        },
      }
      return q
    },
  })

  return {
    fillTexts,
    canvasNode,
    getContextSpy,
    rafCalls: () => rafCount,
    runNextFrame: (ts = 16) => {
      const cb = rafCb
      rafCb = null
      cb?.(ts)
    },
    triggerNodeExec: () => {
      const cb = deferredExecCb
      deferredExecCb = null
      cb?.([{ node: canvasNode }])
    },
  }
}

describe('CircuitAdventureStage 画布尺寸', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
  })

  it('连续帧绘制只在尺寸未变化时不重写 canvas.width/height', async () => {
    let width = 300
    let height = 150
    let widthWrites = 0
    let heightWrites = 0
    let rafCb: ((ts: number) => void) | null = null

    const gradient = { addColorStop: () => {} }
    const ctx: any = new Proxy({}, {
      get(_t, key: string) {
        if (key === 'createLinearGradient' || key === 'createRadialGradient') return () => gradient
        return () => {}
      },
      set() { return true },
    })
    const canvasNode: any = {
      get width() { return width },
      set width(v: number) { width = v; widthWrites++ },
      get height() { return height },
      set height(v: number) { height = v; heightWrites++ },
      getContext: () => ctx,
      requestAnimationFrame: (cb: (ts: number) => void) => { rafCb = cb; return 1 },
      cancelAnimationFrame: () => {},
    }

    vi.stubGlobal('uni', {
      getWindowInfo: () => ({ windowWidth: 375, pixelRatio: 2 }),
      createSelectorQuery: () => {
        const q: any = {
          _rectCb: null as null | ((r: any) => void),
          in: () => q,
          select: () => q,
          fields: () => q,
          boundingClientRect: (cb: (r: any) => void) => { q._rectCb = cb; return q },
          exec: (cb?: (res: any) => void) => {
            if (cb) cb([{ node: canvasNode }])
            else if (q._rectCb) q._rectCb({ left: 0, top: 0 })
          },
        }
        return q
      },
    })

    const wrapper = mount(CircuitAdventureStage, {
      props: { preset: 'lamp', voltage: 12, resistance: 12, switchClosed: true },
    })
    await wrapper.vm.$nextTick()

    const expectedW = Math.round(343 * 2)
    expect(width).toBe(expectedW)
    widthWrites = 0
    heightWrites = 0

    for (let i = 1; i <= 5; i++) {
      const cb = rafCb as ((ts: number) => void) | null
      expect(cb).toBeTruthy()
      cb?.(i * 16)
    }
    expect(widthWrites).toBe(0)
    expect(heightWrites).toBe(0)
    wrapper.unmount()
  })

  it('broken 预设公式显示电路断开电流 0 A，普通灯泡标签使用小灯泡而非电阻值', async () => {
    const broken = createMockCanvas()
    const brokenWrapper = mount(CircuitAdventureStage, {
      props: { preset: 'broken', voltage: 12, resistance: 12, switchClosed: false },
    })
    await brokenWrapper.vm.$nextTick()
    broken.runNextFrame()
    expect(broken.fillTexts).toContain('电路断开，电流 I = 0 A')
    expect(broken.fillTexts.some(t => t.includes('I = U ÷ R'))).toBe(false)
    expect(broken.fillTexts.some(t => t.includes('小灯泡') || t === 'L')).toBe(true)
    brokenWrapper.unmount()

    const lamp = createMockCanvas()
    const lampWrapper = mount(CircuitAdventureStage, {
      props: { preset: 'lamp', voltage: 12, resistance: 24, switchClosed: true },
    })
    await lampWrapper.vm.$nextTick()
    lamp.runNextFrame()
    expect(lamp.fillTexts.some(t => t.includes('小灯泡') || t === 'L')).toBe(true)
    expect(lamp.fillTexts).not.toContain('24 Ω')
    lampWrapper.unmount()
  })

  it('detail.x 兜底分支同样校验开关区域，开关外坐标不触发 toggle-switch', async () => {
    const setup = createMockCanvas({ rectLeft: 10, rectTop: 20 })
    const wrapper = mount(CircuitAdventureStage, {
      props: { preset: 'lamp', voltage: 12, resistance: 12, switchClosed: false, interactive: true },
    })
    await wrapper.vm.$nextTick()

    // canvasW=343, canvasH=193；逻辑开关区 x∈[225,405], y∈[5,165]
    const toLocalX = (lx: number) => (lx / 640) * 343
    const toLocalY = (ly: number) => (ly / 360) * 193

    const canvasEl = wrapper.find('canvas').element
    const fireTouchEnd = async (init: { detail?: { x: number; y: number }; touches?: Array<{ clientX: number; clientY: number }> }) => {
      const ev = new CustomEvent('touchend', { bubbles: true, detail: init.detail ?? null })
      if (init.touches) Object.defineProperty(ev, 'changedTouches', { value: init.touches })
      canvasEl.dispatchEvent(ev)
      await wrapper.vm.$nextTick()
    }

    await fireTouchEnd({ detail: { x: toLocalX(315), y: toLocalY(80) } })
    expect(wrapper.emitted('toggle-switch')).toHaveLength(1)

    // 画布左上角远离开关区域
    await fireTouchEnd({ detail: { x: toLocalX(100), y: toLocalY(80) } })
    // x 在开关横向范围内但 y 远低于开关（底部导线附近）
    await fireTouchEnd({ detail: { x: toLocalX(315), y: toLocalY(280) } })
    expect(wrapper.emitted('toggle-switch')).toHaveLength(1)

    // changedTouches clientX/clientY 分支按画布偏移换算
    await fireTouchEnd({ touches: [{ clientX: 10 + toLocalX(315), clientY: 20 + toLocalY(80) }] })
    expect(wrapper.emitted('toggle-switch')).toHaveLength(2)
    wrapper.unmount()
  })

  it('卸载后迟到的 canvas 查询回调不再设置上下文或启动绘制循环', async () => {
    const setup = createMockCanvas({ deferNodeExec: true })
    const wrapper = mount(CircuitAdventureStage, {
      props: { preset: 'lamp', voltage: 12, resistance: 12, switchClosed: true },
    })
    await wrapper.vm.$nextTick()
    expect(setup.getContextSpy).not.toHaveBeenCalled()

    wrapper.unmount()
    setup.triggerNodeExec()

    expect(setup.getContextSpy).not.toHaveBeenCalled()
    expect(setup.rafCalls()).toBe(0)
  })

  it('卸载后已排队的动画帧回调不再绘制或继续排帧', async () => {
    const setup = createMockCanvas()
    const wrapper = mount(CircuitAdventureStage, {
      props: { preset: 'lamp', voltage: 12, resistance: 12, switchClosed: true },
    })
    await wrapper.vm.$nextTick()
    const callsBefore = setup.rafCalls()
    expect(callsBefore).toBe(1)
    wrapper.unmount()

    setup.runNextFrame(32)
    expect(setup.fillTexts).toHaveLength(0)
    expect(setup.rafCalls()).toBe(callsBefore)
  })
})
