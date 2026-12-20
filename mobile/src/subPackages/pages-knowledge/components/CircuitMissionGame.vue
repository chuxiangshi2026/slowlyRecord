<template>
  <view class="game-wrap">
    <view class="game-hud">
      <view class="hud-steps">
        <view
          v-for="(s, i) in STEPS"
          :key="s.stepId"
          class="hud-pill"
          :class="{ active: i === step, done: i < step || (i === step && stepDone) }"
        >{{ i + 1 }} {{ s.shortTitle }}</view>
      </view>
      <text class="hud-goal">{{ goalText }}</text>
    </view>

    <view class="game-stage">
      <canvas
        type="2d"
        id="missionGameCanvas"
        class="game-canvas"
        :style="{ width: canvasW + 'px', height: canvasH + 'px' }"
        @touchend="onCanvasTouchEnd"
      />
      <view class="stage-top-right">
        <text v-if="step > 0" class="gauge-readout">{{ displayCurrent.toFixed(2) }} A</text>
        <text class="motion-toggle" @click="reduceMotion = !reduceMotion">{{ reduceMotion ? '▶' : '⏸' }}</text>
      </view>
    </view>

    <view class="game-controls">
      <button
        v-if="step === 0"
        class="game-switch-btn"
        :class="{ on: state.switchClosed }"
        :disabled="stepDone"
        @click="toggleSwitch"
      >{{ state.switchClosed ? '⚡ 开关已合上' : '🔌 合上开关' }}</button>

      <template v-else>
        <view class="gate-row">
          <button class="gate-btn" :disabled="stepDone || state.r1 <= MIN_R" @click="bumpResistance(-1)">−</button>
          <view class="gate-slider-box">
            <text class="gate-label">电阻闸门：{{ state.r1 }} Ω</text>
            <slider
              :min="MIN_R"
              :max="MAX_R"
              :step="1"
              :value="state.r1"
              :disabled="stepDone"
              :activeColor="sliderColor"
              backgroundColor="#cfe0d6"
              :block-size="24"
              @changing="onSlide"
              @change="onSlide"
            />
          </view>
          <button class="gate-btn" :disabled="stepDone || state.r1 >= MAX_R" @click="bumpResistance(1)">＋</button>
        </view>
      </template>

      <text v-if="!stepDone" class="game-hint">{{ hintText }}</text>
    </view>

    <view v-if="stepDone && step < 2" class="step-celebrate">
      <text class="celebrate-title">{{ step === 0 ? '🎉 灯泡亮啦！' : '🎉 指针进绿区啦！' }}</text>
      <text class="celebrate-text">{{ celebrateText }}</text>
      <button class="next-step-btn" @click="$emit('next')">{{ step === 0 ? '下一步：让电流听指挥 →' : '下一步：让电流减半 →' }}</button>
    </view>
  </view>
</template>

<script setup lang="ts">
import { computed, getCurrentInstance, nextTick, reactive, ref, watch } from 'vue'
import { onHide, onReady, onShow, onUnload } from '@dcloudio/uni-app'
import { useTheme } from '@/stores/useTheme'
import { createCircuitComponents } from '../utils/physics/circuit-model'
import type { CircuitLabState } from '../utils/physics/circuit-model'
import { solveCircuit } from '../utils/physics/circuit-solver'
import type { ElectricSimulationId } from '../utils/physics/simulation-registry'
import {
  CIRCUIT_BASIC_STEPS,
  createCircuitSnapshot,
  getCircuitGameHint,
  getCircuitStepInitial,
  isCircuitStepComplete,
} from '../utils/physics/circuit-missions'

const LOGICAL_W = 640
const LOGICAL_H = 400
const MIN_R = 4
const MAX_R = 36
const ORB_COUNT = 14
const TRACK = { left: 86, right: 554, top: 158, bottom: 312, r: 26 }

const STEPS = [
  { ...CIRCUIT_BASIC_STEPS[0], shortTitle: '点亮' },
  { ...CIRCUIT_BASIC_STEPS[1], shortTitle: '调速' },
  { ...CIRCUIT_BASIC_STEPS[2], shortTitle: '减半' },
]

const props = withDefaults(defineProps<{
  step?: number
  stepDone?: boolean
  runKey?: number
}>(), {
  step: 0,
  stepDone: false,
  runKey: 0,
})

const emit = defineEmits<{
  (e: 'step-complete', step: number): void
  (e: 'next'): void
}>()

const theme = useTheme()
const init = getCircuitStepInitial(props.step)
const preset = ref<ElectricSimulationId>(init.preset)
const state = reactive<CircuitLabState>({ ...init.state })
const reduceMotion = ref(false)
const canvasW = ref(335)
const canvasH = ref(209)
const displayCurrent = ref(solveCircuit(createCircuitComponents(preset.value, state)).totalCurrent)

const instance = getCurrentInstance()
let canvasNode: any = null
let ctx: CanvasRenderingContext2D | null = null
let canvasRect: { left: number; top: number } | null = null
let dpr = 2
let rafId: any = null
let timerId: ReturnType<typeof setTimeout> | null = null
let lastTs = 0
let orbOffset = 0
let switchAngle = -0.62
let glowLevel = 0
let needleI = displayCurrent.value
let celebrated = false
let particles: Array<{ x: number; y: number; vx: number; vy: number; life: number; max: number; color: string; size: number }> = []

const solution = computed(() => solveCircuit(createCircuitComponents(preset.value, state)))
const targetCurrent = computed(() => props.step === 1 ? 1 : 0.5)
const sliderColor = computed(() => theme.isDark ? '#83c5a8' : '#52796f')

const goalText = computed(() => {
  if (props.step === 0) return props.stepDone ? '太棒了，小灯泡亮起来了！' : '点一下开关，让光点跑起来，点亮小灯泡！'
  if (props.step === 1) return '滑动或点 ＋，把仪表盘指针拨进绿色区域（1.00 A）'
  return '让光点跑得慢一半：把指针拨到 0.50 A'
})

const celebrateText = computed(() => props.step === 0
  ? '电源、用电器、导线和开关连成闭合电路，电流就能跑起来啦。'
  : '电压保持 12 V 时，电阻调到 12 Ω，电流正好 1.00 A（I = U/R）。')

const hintText = computed(() => {
  const base = getCircuitGameHint(props.step, solution.value.totalCurrent)
  return props.step === 0 && solution.value.totalCurrent === 0 ? '也可以直接点图中间的小开关哦' : base
})

function resetStep() {
  const next = getCircuitStepInitial(props.step)
  preset.value = next.preset
  Object.assign(state, next.state)
  orbOffset = 0
  switchAngle = next.state.switchClosed ? 0 : -0.62
  glowLevel = 0
  needleI = solveCircuit(createCircuitComponents(preset.value, state)).totalCurrent
  displayCurrent.value = needleI
  particles = []
  celebrated = false
}

function toggleSwitch() {
  if (props.stepDone) return
  state.switchClosed = !state.switchClosed
  if (state.switchClosed) spawnSparks(320, TRACK.top, 10)
}

function bumpResistance(delta: number) {
  if (props.stepDone) return
  state.r1 = Math.max(MIN_R, Math.min(MAX_R, state.r1 + delta))
}

function onSlide(e: any) {
  if (props.stepDone) return
  state.r1 = Math.max(MIN_R, Math.min(MAX_R, Number(e?.detail?.value ?? state.r1)))
}

function spawnSparks(x: number, y: number, count: number, festive = false) {
  const colors = festive ? ['#83c5a8', '#ffd95e', '#52b788', '#f4a261', '#eafff3'] : ['#ffd95e', '#fff3b0', '#83c5a8']
  for (let i = 0; i < count; i++) {
    const a = Math.random() * Math.PI * 2
    const speed = festive ? 60 + Math.random() * 140 : 40 + Math.random() * 90
    particles.push({
      x, y,
      vx: Math.cos(a) * speed,
      vy: Math.sin(a) * speed - (festive ? 80 : 20),
      life: 0,
      max: 0.6 + Math.random() * 0.6,
      color: colors[Math.floor(Math.random() * colors.length)],
      size: 2.5 + Math.random() * 3.5,
    })
  }
  if (particles.length > 70) particles.splice(0, particles.length - 70)
}

function stopLoop() {
  if (rafId && canvasNode?.cancelAnimationFrame) canvasNode.cancelAnimationFrame(rafId)
  if (timerId) clearTimeout(timerId)
  rafId = null
  timerId = null
}

function scheduleLoop() {
  if (!canvasNode || !ctx) return
  if (canvasNode.requestAnimationFrame) rafId = canvasNode.requestAnimationFrame(loop)
  else timerId = setTimeout(() => loop(Date.now()), 33)
}

function loop(ts: number) {
  if (!ctx || !canvasNode) return
  const dt = lastTs ? Math.min(0.05, Math.max(0.001, (ts - lastTs) / 1000)) : 0.016
  lastTs = ts
  const sol = solution.value
  const targetGlow = sol.status === 'ok' ? Math.max(0.25, Math.min(1, sol.readings.lamp1?.brightness ?? 0)) : 0
  const targetAngle = state.switchClosed ? 0 : -0.62
  const ease = reduceMotion.value ? 1 : Math.min(1, dt * 10)

  needleI += (sol.totalCurrent - needleI) * ease
  displayCurrent.value = needleI
  glowLevel += (targetGlow - glowLevel) * ease
  switchAngle += (targetAngle - switchAngle) * Math.min(1, dt * 14)
  if (!reduceMotion.value && sol.status === 'ok') {
    orbOffset = (orbOffset + dt * sol.totalCurrent * 150) % 10000
  }
  for (const p of particles) {
    p.life += dt
    p.x += p.vx * dt
    p.y += p.vy * dt
    p.vy += 160 * dt
  }
  particles = particles.filter(p => p.life < p.max)

  draw(ts / 1000)
  scheduleLoop()
}

function getCanvasNode(): Promise<any> {
  return new Promise((resolve, reject) => {
    const query = uni.createSelectorQuery().in(instance?.proxy as any) as any
    query.select('#missionGameCanvas').fields({ node: true, size: true }).exec((res: any[]) => {
      const node = res?.[0]?.node
      if (node) resolve(node)
      else reject(new Error('canvas 节点获取失败'))
    })
  })
}

function getCanvasRect(): Promise<{ left: number; top: number } | null> {
  return new Promise(resolve => {
    const query = uni.createSelectorQuery().in(instance?.proxy as any) as any
    query.select('#missionGameCanvas').boundingClientRect((rect: any) => {
      resolve(rect ? { left: rect.left, top: rect.top } : null)
    }).exec()
  })
}

function onCanvasTouchEnd(e: any) {
  if (props.step !== 0) return
  const touch = e?.changedTouches?.[0]
  let x: number | undefined
  let y: number | undefined
  if (touch && canvasRect) {
    x = (touch.clientX - canvasRect.left) / canvasW.value * LOGICAL_W
    y = (touch.clientY - canvasRect.top) / canvasH.value * LOGICAL_H
  } else if (typeof e?.detail?.x === 'number' && typeof e?.detail?.y === 'number') {
    x = e.detail.x / canvasW.value * LOGICAL_W
    y = e.detail.y / canvasH.value * LOGICAL_H
  }
  if (x === undefined || y === undefined) return
  if (x >= 250 && x <= 390 && y >= 70 && y <= 195) toggleSwitch()
}

interface GamePalette {
  skyTop: string
  skyBottom: string
  wireOuter: string
  wireInner: string
  primary: string
  live: string
  orbHalo: string
  orbCore: string
  bulbOn: string
  bulbOff: string
  ray: string
  text: string
  muted: string
  panel: string
  target: string
}

function palette(): GamePalette {
  return theme.isDark
    ? {
        skyTop: '#18211d', skyBottom: '#222f28', wireOuter: '#3d4f45', wireInner: '#26332d',
        primary: '#83c5a8', live: '#74d3a3', orbHalo: 'rgba(116,211,163,0.22)', orbCore: '#eafff3',
        bulbOn: '#ffe066', bulbOff: '#37463e', ray: '#f7c948', text: '#e4eae7', muted: '#a7b2ad',
        panel: '#26332d', target: '#83c5a8',
      }
    : {
        skyTop: '#f0f7f2', skyBottom: '#dcebe1', wireOuter: '#b8cbbf', wireInner: '#f7fbf8',
        primary: '#52796f', live: '#52b788', orbHalo: 'rgba(82,183,136,0.22)', orbCore: '#f2fff7',
        bulbOn: '#ffd95e', bulbOff: '#e6ece8', ray: '#f4c542', text: '#2f3b36', muted: '#687a72',
        panel: '#ffffff', target: '#52b788',
      }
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

function trackPoint(dist: number): { x: number; y: number } {
  const { left, right, top, bottom, r } = TRACK
  const straightH = right - left - 2 * r
  const straightV = bottom - top - 2 * r
  const arc = (Math.PI / 2) * r
  const total = 2 * straightH + 2 * straightV + 4 * arc
  let d = ((dist % total) + total) % total
  if (d < straightH) return { x: left + r + d, y: top }
  d -= straightH
  if (d < arc) { const a = -Math.PI / 2 + d / r; return { x: right - r + Math.cos(a) * r, y: top + r + Math.sin(a) * r } }
  d -= arc
  if (d < straightV) return { x: right, y: top + r + d }
  d -= straightV
  if (d < arc) { const a = d / r; return { x: right - r + Math.cos(a) * r, y: bottom - r + Math.sin(a) * r } }
  d -= arc
  if (d < straightH) return { x: right - r - d, y: bottom }
  d -= straightH
  if (d < arc) { const a = Math.PI / 2 + d / r; return { x: left + r + Math.cos(a) * r, y: bottom - r + Math.sin(a) * r } }
  d -= arc
  if (d < straightV) return { x: left, y: bottom - r - d }
  d -= straightV
  const a = Math.PI + d / r
  return { x: left + r + Math.cos(a) * r, y: top + r + Math.sin(a) * r }
}

function trackLength(): number {
  const { left, right, top, bottom, r } = TRACK
  return 2 * (right - left - 2 * r) + 2 * (bottom - top - 2 * r) + 2 * Math.PI * r
}

function draw(t: number) {
  if (!ctx || !canvasNode) return
  canvasNode.width = Math.round(canvasW.value * dpr)
  canvasNode.height = Math.round(canvasH.value * dpr)
  const scale = dpr * canvasW.value / LOGICAL_W
  ctx.scale(scale, scale)
  const c = ctx
  const colors = palette()
  const sol = solution.value
  const live = sol.status === 'ok'

  const sky = c.createLinearGradient(0, 0, 0, LOGICAL_H)
  sky.addColorStop(0, colors.skyTop)
  sky.addColorStop(1, colors.skyBottom)
  c.fillStyle = sky
  c.fillRect(0, 0, LOGICAL_W, LOGICAL_H)

  c.lineCap = 'round'
  c.lineJoin = 'round'

  const { left, right, top, bottom, r } = TRACK
  const pathTrack = () => {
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
  pathTrack()
  c.strokeStyle = colors.wireOuter
  c.lineWidth = 14
  c.stroke()
  pathTrack()
  c.strokeStyle = colors.wireInner
  c.lineWidth = 8
  c.stroke()

  if (live) {
    const total = trackLength()
    for (let i = 0; i < ORB_COUNT; i++) {
      const pt = trackPoint((i / ORB_COUNT) * total + orbOffset)
      c.fillStyle = colors.orbHalo
      c.beginPath()
      c.arc(pt.x, pt.y, 10, 0, Math.PI * 2)
      c.fill()
      c.fillStyle = colors.live
      c.beginPath()
      c.arc(pt.x, pt.y, 5.5, 0, Math.PI * 2)
      c.fill()
      c.fillStyle = colors.orbCore
      c.beginPath()
      c.arc(pt.x - 1.5, pt.y - 1.5, 2, 0, Math.PI * 2)
      c.fill()
    }
  }

  drawBattery(c, colors, live, t)
  if (props.step === 0) drawSwitch(c, colors)
  else drawGate(c, colors)
  drawBulb(c, colors, t)
  if (props.step > 0) drawGauge(c, colors)

  for (const p of particles) {
    c.globalAlpha = Math.max(0, 1 - p.life / p.max)
    c.fillStyle = p.color
    c.beginPath()
    c.arc(p.x, p.y, p.size, 0, Math.PI * 2)
    c.fill()
  }
  c.globalAlpha = 1
}

function drawBattery(c: CanvasRenderingContext2D, colors: GamePalette, live: boolean, t: number) {
  const bob = live && !reduceMotion.value ? Math.sin(t * 3) * 3 : 0
  const x = TRACK.left
  const y = 235 + bob
  c.strokeStyle = colors.wireOuter
  c.lineWidth = 8
  c.beginPath()
  c.moveTo(x, TRACK.top)
  c.lineTo(x, y - 40)
  c.moveTo(x, y + 40)
  c.lineTo(x, TRACK.bottom)
  c.stroke()

  rr(c, x - 30, y - 40, 60, 80, 16)
  c.fillStyle = colors.primary
  c.fill()
  rr(c, x - 12, y - 48, 24, 10, 4)
  c.fillStyle = colors.primary
  c.fill()

  c.fillStyle = colors.bulbOn
  c.beginPath()
  c.moveTo(x + 4, y - 30)
  c.lineTo(x - 12, y - 4)
  c.lineTo(x - 1, y - 4)
  c.lineTo(x - 5, y + 14)
  c.lineTo(x + 13, y - 10)
  c.lineTo(x + 2, y - 10)
  c.closePath()
  c.fill()

  c.fillStyle = '#ffffff'
  c.beginPath()
  c.arc(x - 11, y + 25, 3.5, 0, Math.PI * 2)
  c.arc(x + 11, y + 25, 3.5, 0, Math.PI * 2)
  c.fill()
  c.strokeStyle = '#ffffff'
  c.lineWidth = 2.5
  c.beginPath()
  if (live) c.arc(x, y + 25, 9, 0.15 * Math.PI, 0.85 * Math.PI)
  else { c.moveTo(x - 8, y + 29); c.lineTo(x + 8, y + 29) }
  c.stroke()

  c.fillStyle = colors.text
  c.font = 'bold 14px sans-serif'
  c.textAlign = 'center'
  c.fillText('12V', x, y + 66)
}

function drawSwitch(c: CanvasRenderingContext2D, colors: GamePalette) {
  const y = TRACK.top
  const lx = 285
  const rx = 355
  c.strokeStyle = colors.wireInner
  c.lineWidth = 10
  c.beginPath()
  c.moveTo(lx - 8, y)
  c.lineTo(lx + 4, y)
  c.moveTo(rx - 4, y)
  c.lineTo(rx + 8, y)
  c.stroke()

  c.fillStyle = colors.primary
  for (const px of [lx, rx]) {
    c.beginPath()
    c.arc(px, y, 9, 0, Math.PI * 2)
    c.fill()
  }
  const tipX = lx + Math.cos(switchAngle) * (rx - lx)
  const tipY = y + Math.sin(switchAngle) * (rx - lx)
  c.strokeStyle = state.switchClosed ? colors.live : '#e0a43c'
  c.lineWidth = 9
  c.beginPath()
  c.moveTo(lx, y)
  c.lineTo(tipX, tipY)
  c.stroke()

  rr(c, 248, y - 66, 144, 30, 15)
  c.fillStyle = colors.panel
  c.fill()
  c.fillStyle = colors.text
  c.font = 'bold 15px sans-serif'
  c.textAlign = 'center'
  c.fillText(state.switchClosed ? '已合上 ✓' : '点我合上开关', 320, y - 45)
}

function drawGate(c: CanvasRenderingContext2D, colors: GamePalette) {
  const y = TRACK.bottom
  rr(c, 258, y - 20, 124, 40, 12)
  c.fillStyle = colors.panel
  c.fill()
  c.strokeStyle = colors.primary
  c.lineWidth = 3
  c.stroke()

  const bars = 5
  const span = 18 + ((state.r1 - MIN_R) / (MAX_R - MIN_R)) * 66
  c.strokeStyle = colors.primary
  c.lineWidth = 5
  for (let i = 0; i < bars; i++) {
    const bx = 320 - span / 2 + (span / (bars - 1)) * i
    c.beginPath()
    c.moveTo(bx, y - 11)
    c.lineTo(bx, y + 11)
    c.stroke()
  }
  c.fillStyle = colors.text
  c.font = 'bold 14px sans-serif'
  c.textAlign = 'center'
  c.fillText(`电阻闸门 ${state.r1}Ω`, 320, y + 42)
}

function drawBulb(c: CanvasRenderingContext2D, colors: GamePalette, t: number) {
  const x = TRACK.right
  const y = 228
  c.strokeStyle = colors.wireOuter
  c.lineWidth = 8
  c.beginPath()
  c.moveTo(x, TRACK.top)
  c.lineTo(x, y - 52)
  c.moveTo(x, y + 44)
  c.lineTo(x, TRACK.bottom)
  c.stroke()

  if (glowLevel > 0.02) {
    for (let i = 3; i >= 1; i--) {
      c.globalAlpha = glowLevel * 0.14 * (4 - i)
      c.fillStyle = colors.bulbOn
      c.beginPath()
      c.arc(x, y - 8, 34 + i * 20, 0, Math.PI * 2)
      c.fill()
    }
    c.globalAlpha = 1
    c.save()
    c.translate(x, y - 8)
    c.rotate(reduceMotion.value ? 0 : t * 0.5)
    c.strokeStyle = colors.ray
    c.lineWidth = 3.5
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2
      c.beginPath()
      c.moveTo(Math.cos(a) * 48, Math.sin(a) * 48)
      c.lineTo(Math.cos(a) * (54 + glowLevel * 8), Math.sin(a) * (54 + glowLevel * 8))
      c.stroke()
    }
    c.restore()
  }

  rr(c, x - 16, y + 26, 32, 22, 6)
  c.fillStyle = colors.primary
  c.fill()

  c.fillStyle = glowLevel > 0.05 ? colors.bulbOn : colors.bulbOff
  c.strokeStyle = colors.primary
  c.lineWidth = 3
  c.beginPath()
  c.arc(x, y - 8, 32, 0, Math.PI * 2)
  c.fill()
  c.stroke()

  c.fillStyle = colors.text
  c.beginPath()
  c.arc(x - 10, y - 12, 3, 0, Math.PI * 2)
  c.arc(x + 10, y - 12, 3, 0, Math.PI * 2)
  c.fill()
  c.strokeStyle = colors.text
  c.lineWidth = 2.5
  c.beginPath()
  if (glowLevel > 0.05) c.arc(x, y - 6, 9, 0.15 * Math.PI, 0.85 * Math.PI)
  else { c.moveTo(x - 7, y + 1); c.lineTo(x + 7, y + 1) }
  c.stroke()
}

function drawGauge(c: CanvasRenderingContext2D, colors: GamePalette) {
  const cx = 320
  const cy = 96
  const radius = 58
  const startA = Math.PI
  const endA = Math.PI * 2
  const maxI = 2

  rr(c, cx - 84, cy - 70, 168, 118, 20)
  c.fillStyle = colors.panel
  c.fill()

  c.lineWidth = 10
  c.strokeStyle = colors.wireOuter
  c.beginPath()
  c.arc(cx, cy, radius, startA, endA)
  c.stroke()

  const zoneCenter = targetCurrent.value / maxI
  const zoneHalf = 0.09
  c.strokeStyle = colors.target
  c.beginPath()
  c.arc(cx, cy, radius, startA + (zoneCenter - zoneHalf) * Math.PI, startA + (zoneCenter + zoneHalf) * Math.PI)
  c.stroke()

  const needleAngle = startA + Math.max(0, Math.min(1, needleI / maxI)) * Math.PI
  c.strokeStyle = colors.primary
  c.lineWidth = 4.5
  c.beginPath()
  c.moveTo(cx, cy)
  c.lineTo(cx + Math.cos(needleAngle) * (radius - 10), cy + Math.sin(needleAngle) * (radius - 10))
  c.stroke()
  c.fillStyle = colors.primary
  c.beginPath()
  c.arc(cx, cy, 7, 0, Math.PI * 2)
  c.fill()

  c.fillStyle = colors.muted
  c.font = '12px sans-serif'
  c.textAlign = 'center'
  c.fillText('0', cx - radius, cy + 16)
  c.fillText('2A', cx + radius, cy + 16)
  c.fillStyle = colors.text
  c.font = 'bold 15px sans-serif'
  c.fillText(`🎯 ${targetCurrent.value.toFixed(2)} A`, cx, cy + 36)
}

watch([solution, () => props.step], () => {
  if (props.stepDone || celebrated) return
  if (isCircuitStepComplete(props.step, createCircuitSnapshot(preset.value, state))) {
    celebrated = true
    spawnSparks(props.step === 0 ? TRACK.right : 320, props.step === 0 ? 220 : 110, 28, true)
    emit('step-complete', props.step)
  }
})

watch([() => props.step, () => props.runKey], () => {
  resetStep()
  redrawOnce()
})

function redrawOnce() {
  if (ctx) draw(Date.now() / 1000)
}

onReady(async () => {
  try {
    const info: any = (uni as any).getWindowInfo ? (uni as any).getWindowInfo() : uni.getSystemInfoSync()
    canvasW.value = Math.floor((info.windowWidth || 375) - 32)
    canvasH.value = Math.round(canvasW.value * LOGICAL_H / LOGICAL_W)
    dpr = info.pixelRatio || 2
    await nextTick()
    canvasNode = await getCanvasNode()
    ctx = canvasNode.getContext('2d') as CanvasRenderingContext2D
    canvasRect = await getCanvasRect()
    lastTs = 0
    scheduleLoop()
  } catch (e) {
    console.warn('任务画布初始化失败:', e)
  }
})

onShow(() => {
  if (canvasNode && ctx && !rafId && !timerId) {
    lastTs = 0
    scheduleLoop()
  }
})

onHide(stopLoop)
onUnload(() => {
  stopLoop()
  canvasNode = null
  ctx = null
})
</script>

<style scoped>
.game-wrap {
  padding: 20rpx 16rpx 24rpx;
}

.game-hud {
  padding: 20rpx 24rpx;
  border-radius: 20rpx;
  background: var(--sr-card-glass);
  backdrop-filter: blur(16rpx);
  box-shadow: var(--sr-shadow);
}

.hud-steps {
  display: flex;
  gap: 12rpx;
}

.hud-pill {
  flex: 1;
  text-align: center;
  padding: 8rpx 0;
  border-radius: 24rpx;
  font-size: 23rpx;
  font-weight: 600;
  color: var(--sr-text-3);
  background: var(--sr-card-2);
}

.hud-pill.active {
  color: var(--sr-on-primary);
  background: var(--sr-primary);
}

.hud-pill.done {
  color: var(--sr-primary);
  background: var(--sr-primary-bg);
}

.hud-goal {
  display: block;
  margin-top: 16rpx;
  font-size: 27rpx;
  font-weight: 600;
  line-height: 1.45;
  color: var(--sr-text-strong);
}

.game-stage {
  position: relative;
  margin-top: 18rpx;
  border-radius: 24rpx;
  overflow: hidden;
  box-shadow: var(--sr-shadow);
  border: 2rpx solid var(--sr-border);
}

.game-canvas {
  display: block;
}

.stage-top-right {
  position: absolute;
  top: 14rpx;
  right: 16rpx;
  display: flex;
  align-items: center;
  gap: 14rpx;
}

.gauge-readout {
  padding: 4rpx 16rpx;
  border-radius: 20rpx;
  font-size: 26rpx;
  font-weight: bold;
  color: var(--sr-primary);
  background: var(--sr-card);
}

.motion-toggle {
  width: 48rpx;
  height: 48rpx;
  line-height: 48rpx;
  text-align: center;
  border-radius: 50%;
  font-size: 22rpx;
  color: var(--sr-text-2);
  background: var(--sr-card);
}

.game-controls {
  margin-top: 18rpx;
  padding: 20rpx;
  border-radius: 20rpx;
  background: var(--sr-card);
  box-shadow: var(--sr-shadow);
}

.game-switch-btn {
  min-height: 92rpx;
  line-height: 92rpx;
  border-radius: 46rpx;
  font-size: 32rpx;
  font-weight: bold;
  color: var(--sr-on-primary);
  background: var(--sr-primary);
  box-shadow: 0 6rpx 0 rgba(0, 0, 0, 0.12);
}

.game-switch-btn.on {
  background: var(--sr-primary-2, #6f9a8d);
}

.game-switch-btn::after,
.gate-btn::after,
.next-step-btn::after {
  border: none;
}

.gate-row {
  display: flex;
  align-items: center;
  gap: 16rpx;
}

.gate-btn {
  width: 80rpx;
  height: 80rpx;
  line-height: 76rpx;
  padding: 0;
  flex-shrink: 0;
  border-radius: 50%;
  font-size: 44rpx;
  font-weight: bold;
  color: var(--sr-on-primary);
  background: var(--sr-primary);
}

.gate-btn[disabled] {
  opacity: 0.35;
}

.gate-slider-box {
  flex: 1;
  min-width: 0;
}

.gate-label {
  display: block;
  text-align: center;
  font-size: 25rpx;
  font-weight: 600;
  color: var(--sr-text-strong);
}

.game-hint {
  display: block;
  margin-top: 14rpx;
  text-align: center;
  font-size: 24rpx;
  line-height: 1.45;
  color: var(--sr-primary);
}

.step-celebrate {
  margin-top: 18rpx;
  padding: 26rpx 28rpx;
  border-radius: 20rpx;
  background: var(--sr-primary-bg);
  border: 2rpx solid var(--sr-primary);
  animation: pop-in 0.25s ease-out;
}

.celebrate-title {
  display: block;
  font-size: 32rpx;
  font-weight: bold;
  color: var(--sr-primary);
}

.celebrate-text {
  display: block;
  margin-top: 10rpx;
  font-size: 25rpx;
  line-height: 1.55;
  color: var(--sr-text);
}

.next-step-btn {
  margin-top: 18rpx;
  min-height: 84rpx;
  line-height: 84rpx;
  border-radius: 42rpx;
  font-size: 28rpx;
  font-weight: bold;
  color: var(--sr-on-primary);
  background: var(--sr-primary);
}

@keyframes pop-in {
  from { opacity: 0; transform: translateY(12rpx) scale(0.98); }
  to { opacity: 1; transform: translateY(0) scale(1); }
}
</style>
