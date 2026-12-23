<template>
  <view class="stage-wrap">
    <canvas
      type="2d"
      id="adventureStageCanvas"
      class="stage-canvas"
      :style="{ width: `${canvasW}px`, height: `${canvasH}px` }"
      @touchend="onTouchEnd"
    />
  </view>
</template>

<script setup lang="ts">
import { getCurrentInstance, onBeforeUnmount, onMounted, ref } from 'vue'
import { onHide, onShow } from '@dcloudio/uni-app'
import { useTheme } from '@/stores/useTheme'
import { calculateStageCurrents, type CircuitStagePreset } from '../utils/physics/circuit-adventure'

const LOGICAL_W = 640
const LOGICAL_H = 360
const TRACK = { left: 90, right: 550, top: 92, bottom: 286, r: 28 }

const props = withDefaults(defineProps<{
  preset: CircuitStagePreset
  voltage: number
  resistance: number
  switchClosed: boolean
  targetCurrent?: number
  interactive?: boolean
  celebrateKey?: number
}>(), {
  interactive: true,
  celebrateKey: 0,
})

const emit = defineEmits<{
  (e: 'toggle-switch'): void
}>()

const theme = useTheme()
const canvasW = ref(335)
const canvasH = ref(188)
const instance = getCurrentInstance()

let canvasNode: any = null
let ctx: CanvasRenderingContext2D | null = null
let canvasLeft = 0
let canvasTop = 0
let dpr = 2
let rafId: any = null
let timerId: ReturnType<typeof setTimeout> | null = null
let disposed = false
let lastTime = 0
let orbDistance = 0
let glow = 0
let lastCelebration = props.celebrateKey
let particles: Array<{ x: number; y: number; vx: number; vy: number; life: number }> = []

const hasSwitch = () => props.preset === 'lamp' || props.preset === 'series' || props.preset === 'broken'

function currentValues() {
  return calculateStageCurrents(props.preset, props.voltage, props.resistance, props.switchClosed)
}

function targetGlow() {
  if (props.preset === 'resistor') return Math.min(1, currentValues().main / 2)
  return Math.min(1, currentValues().branch / 1.1)
}

function rr(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  c.beginPath()
  c.moveTo(x + r, y)
  c.lineTo(x + w - r, y)
  c.arcTo(x + w, y, x + w, y + r, r)
  c.lineTo(x + w, y + h - r)
  c.arcTo(x + w, y + h, x + w - r, y + h, r)
  c.lineTo(x + r, y + h)
  c.arcTo(x, y + h, x, y + h - r, r)
  c.lineTo(x, y + r)
  c.arcTo(x, y, x + r, y, r)
  c.closePath()
}

function pointOnTrack(distance: number) {
  const { left, right, top, bottom, r } = TRACK
  const sh = right - left - 2 * r
  const sv = bottom - top - 2 * r
  const arc = Math.PI * r / 2
  const total = 2 * sh + 2 * sv + 4 * arc
  let d = ((distance % total) + total) % total
  if (d < sh) return { x: left + r + d, y: top }
  d -= sh
  if (d < arc) { const a = -Math.PI / 2 + d / r; return { x: right - r + Math.cos(a) * r, y: top + r + Math.sin(a) * r } }
  d -= arc
  if (d < sv) return { x: right, y: top + r + d }
  d -= arc
  if (d < arc) { const a = d / r; return { x: right - r + Math.cos(a) * r, y: bottom - r + Math.sin(a) * r } }
  d -= arc
  if (d < sh) return { x: right - r - d, y: bottom }
  d -= sh
  if (d < arc) { const a = Math.PI / 2 + d / r; return { x: left + r + Math.cos(a) * r, y: bottom - r + Math.sin(a) * r } }
  d -= arc
  if (d < sv) return { x: left, y: bottom - r - d }
  d -= sv
  const a = Math.PI + d / r
  return { x: left + r + Math.cos(a) * r, y: top + r + Math.sin(a) * r }
}

function trackLength() {
  return 2 * (TRACK.right - TRACK.left - 2 * TRACK.r) + 2 * (TRACK.bottom - TRACK.top - 2 * TRACK.r) + 2 * Math.PI * TRACK.r
}

function drawLamp(c: CanvasRenderingContext2D, x: number, y: number, level: number, label: string, colors: any) {
  if (level > 0.03) {
    c.globalAlpha = level * 0.2
    c.fillStyle = '#ffd95e'
    c.beginPath()
    c.arc(x, y, 48 + level * 10, 0, Math.PI * 2)
    c.fill()
    c.globalAlpha = 1
  }
  c.fillStyle = level > 0.04 ? '#ffd95e' : colors.lampOff
  c.strokeStyle = colors.primary
  c.lineWidth = 3
  c.beginPath()
  c.arc(x, y, 27, 0, Math.PI * 2)
  c.fill()
  c.stroke()
  c.fillStyle = colors.text
  c.beginPath()
  c.arc(x - 8, y - 5, 2.5, 0, Math.PI * 2)
  c.arc(x + 8, y - 5, 2.5, 0, Math.PI * 2)
  c.fill()
  c.strokeStyle = colors.text
  c.lineWidth = 2
  c.beginPath()
  if (level > 0.04) c.arc(x, y + 1, 9, 0.15 * Math.PI, 0.85 * Math.PI)
  else { c.moveTo(x - 7, y + 8); c.lineTo(x + 7, y + 8) }
  c.stroke()
  c.fillStyle = colors.muted
  c.font = '13px sans-serif'
  c.textAlign = 'center'
  c.fillText(label, x, y + 44)
}

function syncCanvasSize() {
  if (!canvasNode) return
  const w = Math.round(canvasW.value * dpr)
  const h = Math.round(canvasH.value * dpr)
  // 仅尺寸变化时写宽高：每帧重设会清空并重建 backing store，导致掉帧与额外内存分配
  if (canvasNode.width !== w) canvasNode.width = w
  if (canvasNode.height !== h) canvasNode.height = h
}

function draw() {
  if (disposed || !ctx || !canvasNode) return
  syncCanvasSize()
  ctx.setTransform(1, 0, 0, 1, 0, 0)
  ctx.scale(dpr * canvasW.value / LOGICAL_W, dpr * canvasW.value / LOGICAL_W)
  const c = ctx
  const dark = theme.isDark
  const colors = {
    bg1: dark ? '#1c2722' : '#eef7f0', bg2: dark ? '#26362e' : '#dcebe1',
    wireOuter: dark ? '#40544a' : '#b5cabd', wireInner: dark ? '#293a31' : '#f9fcfa',
    primary: dark ? '#83c5a8' : '#52796f', live: dark ? '#74d3a3' : '#52b788',
    lampOff: dark ? '#35453d' : '#e3ebe6', text: dark ? '#e6efe9' : '#2d3c35', muted: dark ? '#a9b8b0' : '#66796f',
    panel: dark ? '#2b3b33' : '#ffffff', danger: '#d95f59',
  }
  const cur = currentValues()
  const live = cur.main > 0.0001 && props.preset !== 'broken'
  glow += (targetGlow() - glow) * 0.16

  const bg = c.createLinearGradient(0, 0, 0, LOGICAL_H)
  bg.addColorStop(0, colors.bg1)
  bg.addColorStop(1, colors.bg2)
  c.fillStyle = bg
  c.fillRect(0, 0, LOGICAL_W, LOGICAL_H)

  c.lineCap = 'round'
  c.lineJoin = 'round'
  const path = () => {
    const { left, right, top, bottom, r } = TRACK
    c.beginPath()
    c.moveTo(left + r, top)
    c.lineTo(right - r, top)
    c.arcTo(right, top, right, top + r, r)
    c.lineTo(right, bottom - r)
    c.arcTo(right, bottom, right - r, bottom, r)
    c.lineTo(left + r, bottom)
    c.arcTo(left, bottom, left, bottom - r, r)
    c.lineTo(left, top + r)
    c.arcTo(left, top, left + r, top, r)
    c.closePath()
  }
  path(); c.strokeStyle = colors.wireOuter; c.lineWidth = 15; c.stroke()
  path(); c.strokeStyle = colors.wireInner; c.lineWidth = 9; c.stroke()

  if (props.preset === 'parallel') {
    c.strokeStyle = colors.wireInner; c.lineWidth = 9
    c.beginPath(); c.moveTo(330, TRACK.top); c.lineTo(330, TRACK.bottom); c.stroke()
    c.strokeStyle = colors.wireOuter; c.lineWidth = 15
    c.beginPath(); c.moveTo(330, TRACK.top); c.lineTo(330, TRACK.bottom); c.stroke()
    c.strokeStyle = colors.wireInner; c.lineWidth = 9
    c.beginPath(); c.moveTo(330, TRACK.top); c.lineTo(330, TRACK.bottom); c.stroke()
    drawLamp(c, 330, 190, glow, '支路 2', colors)
    drawLamp(c, TRACK.right, 190, glow, '支路 1', colors)
  } else if (props.preset === 'series') {
    drawLamp(c, 425, TRACK.top, glow, 'L₁', colors)
    drawLamp(c, TRACK.right, 190, glow, 'L₂', colors)
  } else if (props.preset === 'resistor') {
    rr(c, TRACK.right - 28, 150, 56, 80, 12)
    c.fillStyle = colors.panel; c.fill()
    c.strokeStyle = colors.primary; c.lineWidth = 3; c.stroke()
    c.fillStyle = colors.text; c.font = 'bold 15px sans-serif'; c.textAlign = 'center'
    c.fillText(`${props.resistance}Ω`, TRACK.right, 198)
    c.beginPath(); c.arc(210, TRACK.bottom, 25, 0, Math.PI * 2)
    c.fillStyle = colors.panel; c.fill(); c.stroke()
    c.fillStyle = colors.primary; c.font = 'bold 20px sans-serif'; c.fillText('A', 210, TRACK.bottom + 7)
  } else {
    drawLamp(c, TRACK.right, 190, glow, '小灯泡', colors)
  }

  if (hasSwitch()) {
    const y = TRACK.top
    const lx = 275
    const rx = 355
    c.strokeStyle = colors.bg1; c.lineWidth = 18
    c.beginPath(); c.moveTo(lx - 8, y); c.lineTo(rx + 8, y); c.stroke()
    c.strokeStyle = props.switchClosed ? colors.live : '#e0a43c'; c.lineWidth = 8
    c.beginPath(); c.moveTo(lx, y)
    if (props.switchClosed) c.lineTo(rx, y)
    else c.lineTo(lx + (rx - lx) * 0.88, y - 46)
    c.stroke()
    c.fillStyle = colors.primary
    for (const x of [lx, rx]) { c.beginPath(); c.arc(x, y, 8, 0, Math.PI * 2); c.fill() }
    rr(c, 238, y - 72, 154, 28, 14)
    c.fillStyle = colors.panel; c.fill()
    c.fillStyle = props.switchClosed ? colors.primary : '#c78622'
    c.font = 'bold 14px sans-serif'; c.textAlign = 'center'
    c.fillText(props.switchClosed ? '开关已合上' : '点我合上开关', 315, y - 52)
  }

  if (props.preset === 'broken') {
    c.strokeStyle = colors.bg2; c.lineWidth = 22
    c.beginPath(); c.moveTo(285, TRACK.bottom); c.lineTo(365, TRACK.bottom); c.stroke()
    c.strokeStyle = colors.danger; c.lineWidth = 5
    c.beginPath()
    c.moveTo(310, TRACK.bottom - 12); c.lineTo(340, TRACK.bottom + 12)
    c.moveTo(340, TRACK.bottom - 12); c.lineTo(310, TRACK.bottom + 12)
    c.stroke()
  }

  c.fillStyle = colors.primary
  rr(c, TRACK.left - 30, 170, 60, 68, 14); c.fill()
  c.fillStyle = '#ffffff'; c.font = 'bold 16px sans-serif'; c.textAlign = 'center'
  c.fillText(`${props.voltage}V`, TRACK.left, 211)
  c.font = 'bold 13px sans-serif'; c.fillText('+', TRACK.left, 160)

  if (live) {
    const total = trackLength()
    const speedDistance = orbDistance % total
    for (let i = 0; i < 15; i++) {
      const pt = pointOnTrack(speedDistance + i * total / 15)
      c.fillStyle = colors.live
      c.beginPath(); c.arc(pt.x, pt.y, 5.5, 0, Math.PI * 2); c.fill()
      c.fillStyle = '#f2fff7'
      c.beginPath(); c.arc(pt.x - 1.5, pt.y - 1.5, 2, 0, Math.PI * 2); c.fill()
    }
  }

  for (const p of particles) {
    c.globalAlpha = Math.max(0, 1 - p.life / 1.2)
    c.fillStyle = '#ffd95e'
    c.beginPath(); c.arc(p.x, p.y, 5, 0, Math.PI * 2); c.fill()
  }
  c.globalAlpha = 1

  rr(c, 18, 12, 190, 42, 20)
  c.fillStyle = colors.panel; c.fill()
  c.fillStyle = live ? colors.primary : colors.muted
  c.font = 'bold 20px sans-serif'; c.textAlign = 'left'
  c.fillText(`⚡ ${cur.main.toFixed(2)} A`, 32, 40)

  if (typeof props.targetCurrent === 'number') {
    rr(c, 468, 12, 154, 42, 20)
    c.fillStyle = colors.panel; c.fill()
    c.fillStyle = colors.primary; c.font = 'bold 18px sans-serif'; c.textAlign = 'center'
    c.fillText(`🎯 ${props.targetCurrent.toFixed(2)} A`, 545, 39)
  }

  c.fillStyle = colors.text; c.font = 'bold 15px sans-serif'; c.textAlign = 'center'
  const formula = props.preset === 'broken'
    ? '电路断开，电流 I = 0 A'
    : props.preset === 'parallel'
    ? `干路电流 = 两支路电流之和 = ${cur.main.toFixed(2)} A`
    : props.preset === 'series'
      ? `串联电路电流处处相等：I₁ = I₂ = ${cur.branch.toFixed(2)} A`
      : `I = U ÷ R = ${props.voltage} ÷ ${props.resistance} = ${cur.main.toFixed(2)} A`
  c.fillText(formula, 320, 340)
}

function loop(timestamp: number) {
  if (disposed || !ctx || !canvasNode) return
  const dt = lastTime ? Math.min(0.05, Math.max(0.001, (timestamp - lastTime) / 1000)) : 0.016
  lastTime = timestamp
  if (currentValues().main > 0) orbDistance = (orbDistance + dt * currentValues().main * 110) % 100000
  for (const p of particles) p.life += dt
  particles = particles.filter(p => p.life < 1.2)
  if (props.celebrateKey !== lastCelebration) {
    lastCelebration = props.celebrateKey
    for (let i = 0; i < 24; i++) {
      particles.push({
        x: 450 + Math.random() * 100,
        y: 120 + Math.random() * 70,
        vx: (Math.random() - 0.5) * 160,
        vy: -40 - Math.random() * 100,
        life: 0,
      })
    }
  }
  draw()
  schedule()
}

function stopLoop() {
  if (rafId && canvasNode?.cancelAnimationFrame) canvasNode.cancelAnimationFrame(rafId)
  if (timerId) clearTimeout(timerId)
  rafId = null
  timerId = null
}

function schedule() {
  if (disposed || !canvasNode) return
  if (canvasNode.requestAnimationFrame) rafId = canvasNode.requestAnimationFrame(loop)
  else timerId = setTimeout(() => loop(Date.now()), 33)
}

function isInSwitchArea(x: number, y: number): boolean {
  return x >= 225 && x <= 405 && y >= 5 && y <= 165
}

function onTouchEnd(e: any) {
  if (disposed || !props.interactive || !hasSwitch()) return
  const touch = e?.changedTouches?.[0]
  if (touch && typeof touch.clientX === 'number') {
    const x = (touch.clientX - canvasLeft) / canvasW.value * LOGICAL_W
    const y = (touch.clientY - canvasTop) / canvasH.value * LOGICAL_H
    if (isInSwitchArea(x, y)) emit('toggle-switch')
    return
  }
  if (typeof e?.detail?.x === 'number' && typeof e?.detail?.y === 'number') {
    const x = e.detail.x / canvasW.value * LOGICAL_W
    const y = e.detail.y / canvasH.value * LOGICAL_H
    if (isInSwitchArea(x, y)) emit('toggle-switch')
  }
}

onMounted(async () => {
  try {
    const info: any = (uni as any).getWindowInfo ? (uni as any).getWindowInfo() : uni.getSystemInfoSync()
    if (disposed) return
    canvasW.value = Math.max(280, Math.floor((info.windowWidth || 375) - 32))
    canvasH.value = Math.round(canvasW.value * LOGICAL_H / LOGICAL_W)
    dpr = info.pixelRatio || 2
    const query = uni.createSelectorQuery().in(instance?.proxy as any) as any
    query.select('#adventureStageCanvas').fields({ node: true, size: true }).exec((res: any[]) => {
      if (disposed) return
      canvasNode = res?.[0]?.node
      if (!canvasNode || disposed) { canvasNode = null; return }
      ctx = canvasNode.getContext('2d')
      if (disposed) { ctx = null; canvasNode = null; return }
      syncCanvasSize()
      const rectQuery = uni.createSelectorQuery().in(instance?.proxy as any) as any
      rectQuery.select('#adventureStageCanvas').boundingClientRect((rect: any) => {
        if (!disposed && rect) { canvasLeft = rect.left; canvasTop = rect.top }
      }).exec()
      lastTime = 0
      stopLoop()
      schedule()
    })
  } catch { /* 测试或不支持 canvas 的环境只保留控制区 */ }
})

onShow(() => {
  if (!disposed && canvasNode && ctx) { stopLoop(); lastTime = 0; schedule() }
})
onHide(stopLoop)
onBeforeUnmount(() => {
  disposed = true
  stopLoop()
  canvasNode = null
  ctx = null
})
</script>

<style scoped>
.stage-wrap {
  border-radius: 22rpx;
  overflow: hidden;
  border: 2rpx solid var(--sr-border);
  box-shadow: var(--sr-shadow);
  background: var(--sr-card);
}
.stage-canvas { display: block; margin: 0 auto; }
</style>
