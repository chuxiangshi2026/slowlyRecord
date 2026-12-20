<template>
  <view class="lab-page" :class="themeClass">
    <AppBackground />
    <!-- #ifdef H5 -->
    <view class="state-tip">电学实验室请使用微信小程序、抖音小程序或 App 打开</view>
    <!-- #endif -->

    <!-- #ifdef MP-WEIXIN || MP-TOUTIAO || APP -->
    <view class="lab-header card">
      <text class="lab-title">电学实验室</text>
      <text class="lab-subtitle">直流稳态 · 理想电表与固定电阻近似</text>
    </view>

    <scroll-view scroll-x enhanced :show-scrollbar="false" class="preset-scroll">
      <view class="preset-list">
        <view
          v-for="item in CIRCUIT_PRESETS"
          :key="item.id"
          class="preset-chip"
          :class="{ active: preset === item.id }"
          @click="setPreset(item.id)"
        >{{ item.label }}</view>
      </view>
    </scroll-view>

    <view class="status-banner" :class="solution.status">
      <text class="status-icon">{{ statusIcon }}</text>
      <text>{{ solution.message }}</text>
    </view>

    <view class="canvas-card">
      <canvas
        type="2d"
        id="circuitCanvas"
        class="circuit-canvas"
        :style="{ width: canvasW + 'px', height: canvasH + 'px' }"
        @touchend="onCanvasTouchEnd"
      />
      <text class="canvas-hint">{{ canvasHint }}</text>
    </view>

    <view class="readout-grid">
      <view class="readout">
        <text class="readout-label">电源电压</text>
        <text class="readout-value">{{ solution.totalVoltage.toFixed(1) }} V</text>
      </view>
      <view class="readout">
        <text class="readout-label">总电流</text>
        <text class="readout-value">{{ fmt(solution.totalCurrent) }} A</text>
      </view>
      <view class="readout">
        <text class="readout-label">总电阻</text>
        <text class="readout-value">{{ solution.status === 'ok' ? solution.totalResistance.toFixed(2) + ' Ω' : '—' }}</text>
      </view>
    </view>

    <view class="control-card">
      <view class="slider-row">
        <text class="slider-label">电源电压：{{ state.voltage }} V</text>
        <slider
          :min="2"
          :max="24"
          :step="1"
          :value="state.voltage"
          :activeColor="sliderColor"
          backgroundColor="#e3ece7"
          :block-size="22"
          @changing="onVoltageChange"
          @change="onVoltageChange"
        />
      </view>
      <view class="slider-row">
        <text class="slider-label">{{ preset === 'circuit-ohm' ? '待测电阻' : '电阻 / 灯泡 L₁' }}：{{ state.r1 }} Ω</text>
        <slider
          :min="2"
          :max="50"
          :step="1"
          :value="state.r1"
          :activeColor="sliderColor"
          backgroundColor="#e3ece7"
          :block-size="22"
          @changing="onR1Change"
          @change="onR1Change"
        />
      </view>
      <view v-if="hasSecondLoadNow" class="slider-row">
        <text class="slider-label">电阻 / 灯泡 L₂：{{ state.r2 }} Ω</text>
        <slider
          :min="2"
          :max="50"
          :step="1"
          :value="state.r2"
          :activeColor="sliderColor"
          backgroundColor="#e3ece7"
          :block-size="22"
          @changing="onR2Change"
          @change="onR2Change"
        />
      </view>

      <button v-if="hasMainSwitchNow" class="switch-btn" @click="toggleSwitch">
        {{ state.switchClosed ? '断开开关' : '闭合开关' }}
      </button>
      <button v-else-if="preset === 'circuit-short'" class="switch-btn warn" @click="toggleSwitch">
        {{ state.switchClosed ? '断开短路线' : '闭合短路线（电源短路）' }}
      </button>

      <view class="minor-actions">
        <button class="minor-btn" @click="reduceMotion = !reduceMotion">
          {{ reduceMotion ? '恢复电流动画' : '减少动画' }}
        </button>
        <button class="minor-btn" @click="resetParams">重置参数</button>
      </view>
      <text class="lab-tip">{{ presetTip }}</text>
    </view>

    <view class="readings-card">
      <text class="section-title">元件读数</text>
      <view v-for="component in activeComponents" :key="component.id" class="reading-row">
        <text class="reading-name">{{ componentName(component.id) }}</text>
        <text class="reading-value">{{ readingSummary(component) }}</text>
      </view>
      <text class="assumption">说明：导线、闭合开关和电流表按理想状态处理，电压表按开路处理；灯泡以固定电阻近似，亮度为相对额定功率的显示值。</text>
    </view>
    <!-- #endif -->
  </view>
</template>

<script setup lang="ts">
import { computed, getCurrentInstance, nextTick, reactive, ref, watch } from 'vue'
import { onHide, onReady, onShow, onUnload } from '@dcloudio/uni-app'
import { useTheme } from '@/stores/useTheme'
import {
  CIRCUIT_PRESETS,
  createCircuitComponents,
  DEFAULT_CIRCUIT_STATE,
  hasMainSwitch,
  hasSecondLoad,
  type CircuitLabState,
} from '../utils/physics/circuit-model'
import { solveCircuit } from '../utils/physics/circuit-solver'
import type { CircuitComponent } from '../utils/physics/circuit-types'
import { isElectricSimulationId, type ElectricSimulationId, type SimulationId } from '../utils/physics/simulation-registry'

const LOGICAL_W = 640
const LOGICAL_H = 360
type Ctx = CanvasRenderingContext2D

interface Palette {
  background: string
  surface: string
  wire: string
  live: string
  text: string
  muted: string
  warning: string
  danger: string
  glow: string
}

const props = defineProps<{ initialPreset?: SimulationId }>()
const theme = useTheme()
const preset = ref<ElectricSimulationId>(isElectricSimulationId(props.initialPreset) ? props.initialPreset : 'circuit-series')
const state = reactive<CircuitLabState>({ ...DEFAULT_CIRCUIT_STATE })
const reduceMotion = ref(false)
const canvasW = ref(300)
const canvasH = ref(169)
const phase = ref(0)

const instance = getCurrentInstance()
let canvasNode: any = null
let canvasCtx: Ctx | null = null
let canvasRect: { left: number; top: number } | null = null
let dpr = 2
let timer: ReturnType<typeof setInterval> | null = null

const activeComponents = computed(() => createCircuitComponents(preset.value, state))
const solution = computed(() => solveCircuit(activeComponents.value))
const presetTip = computed(() => CIRCUIT_PRESETS.find(item => item.id === preset.value)?.tip ?? '')
const hasMainSwitchNow = computed(() => hasMainSwitch(preset.value))
const hasSecondLoadNow = computed(() => hasSecondLoad(preset.value))
const sliderColor = computed(() => theme.isDark ? '#83c5a8' : '#52796f')
const statusIcon = computed(() => solution.value.status === 'ok' ? '✓' : solution.value.status === 'open' ? '○' : '⚠')
const canvasHint = computed(() =>
  hasMainSwitchNow.value || preset.value === 'circuit-short'
    ? '可点击图中开关或下方按钮切换状态'
    : '调节电压与电阻，观察电表读数变化',
)

function setPreset(id: ElectricSimulationId) {
  preset.value = id
  state.switchClosed = true
}

function toggleSwitch() {
  state.switchClosed = !state.switchClosed
}

function resetParams() {
  Object.assign(state, DEFAULT_CIRCUIT_STATE)
}

function fmt(value?: number): string {
  return (value ?? 0).toFixed(2)
}

function componentName(id: string): string {
  if (id === 'bat') return '电源'
  if (id === 'sw') return preset.value === 'circuit-short' ? '短接开关' : '主开关'
  if (id === 'lamp1') return '灯泡 L₁'
  if (id === 'lamp2') return '灯泡 L₂'
  if (id === 'am') return '电流表'
  if (id === 'vm') return '电压表'
  if (id === 'r1') return '待测电阻'
  return id
}

function readingSummary(component: CircuitComponent): string {
  const reading = solution.value.readings[component.id]
  if (!reading) return '—'
  if (component.type === 'voltmeter') return `U = ${fmt(reading.voltage)} V · 开路，无电流`
  if (component.type === 'lamp') {
    return `U = ${fmt(reading.voltage)} V · I = ${fmt(reading.current)} A · P = ${fmt(reading.power)} W · 亮度 ${Math.round((reading.brightness ?? 0) * 100)}%`
  }
  if (component.type === 'switch') return component.closed ? '已闭合' : '已断开'
  if (component.type === 'battery') return `输出电流 ${fmt(reading.current)} A`
  if (component.type === 'ammeter') return `串联电流 ${fmt(reading.current)} A`
  return `U = ${fmt(reading.voltage)} V · I = ${fmt(reading.current)} A · P = ${fmt(reading.power)} W`
}

function sliderNumber(e: any): number {
  return Number(e?.detail?.value ?? 0)
}

function onVoltageChange(e: any) {
  state.voltage = sliderNumber(e)
}

function onR1Change(e: any) {
  state.r1 = sliderNumber(e)
}

function onR2Change(e: any) {
  state.r2 = sliderNumber(e)
}

function stopTimer() {
  if (timer) clearInterval(timer)
  timer = null
}

function syncTimer() {
  stopTimer()
  if (!canvasNode || reduceMotion.value || solution.value.status !== 'ok') return
  timer = setInterval(() => {
    phase.value = (phase.value + 1) % 1000
    redraw()
  }, 120)
}

function getCanvasNode(): Promise<any> {
  return new Promise((resolve, reject) => {
    const query = uni.createSelectorQuery().in(instance?.proxy as any) as any
    query.select('#circuitCanvas').fields({ node: true, size: true }).exec((res: any[]) => {
      const node = res?.[0]?.node
      if (node) resolve(node)
      else reject(new Error('canvas 节点获取失败'))
    })
  })
}

function getCanvasRect(): Promise<{ left: number; top: number } | null> {
  return new Promise(resolve => {
    const query = uni.createSelectorQuery().in(instance?.proxy as any) as any
    query.select('#circuitCanvas').boundingClientRect((rect: any) => {
      resolve(rect ? { left: rect.left, top: rect.top } : null)
    }).exec()
  })
}

function onCanvasTouchEnd(e: any) {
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
  if (hasMainSwitchNow.value && x >= 150 && x <= 250 && y >= 30 && y <= 125) toggleSwitch()
  if (preset.value === 'circuit-short' && x >= 510 && x <= 610 && y >= 135 && y <= 250) toggleSwitch()
}

function palette(): Palette {
  return theme.isDark
    ? {
        background: '#202a25', surface: '#26332d', wire: '#52645c', live: '#83c5a8',
        text: '#e4eae7', muted: '#a7b2ad', warning: '#e0a43c', danger: '#e58b8b', glow: '#f7c948',
      }
    : {
        background: '#f7faf8', surface: '#ffffff', wire: '#91a69e', live: '#52796f',
        text: '#2f3b36', muted: '#687a72', warning: '#b77a16', danger: '#bd5050', glow: '#f7c948',
      }
}

function redraw() {
  if (!canvasNode || !canvasCtx) return
  canvasNode.width = Math.round(canvasW.value * dpr)
  canvasNode.height = Math.round(canvasH.value * dpr)
  const scale = dpr * canvasW.value / LOGICAL_W
  canvasCtx.scale(scale, scale)
  drawScene(canvasCtx, palette())
}

function drawScene(ctx: Ctx, colors: Palette) {
  ctx.clearRect(0, 0, LOGICAL_W, LOGICAL_H)
  ctx.fillStyle = colors.background
  ctx.fillRect(0, 0, LOGICAL_W, LOGICAL_H)
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'

  const wire = (points: number[][], live = true, color = colors.wire) => {
    stroke(ctx, points, color, 3)
    if (live && solution.value.status === 'ok') {
      ctx.save()
      ctx.setLineDash([10, 7])
      ctx.lineDashOffset = -phase.value
      stroke(ctx, points, colors.live, 3)
      ctx.restore()
    }
  }
  const battery = () => {
    wire([[80, 80], [80, 180]], false)
    wire([[80, 220], [80, 300]], false)
    line(ctx, 58, 190, 102, 190, colors.text, 3)
    line(ctx, 67, 210, 93, 210, colors.text, 7)
    label(ctx, '+', 48, 194, colors.text, 'right', 'bold 18px sans-serif')
    label(ctx, '−', 48, 224, colors.text, 'right', 'bold 18px sans-serif')
    label(ctx, `电源 ${state.voltage} V`, 80, 338, colors.text, 'center', '14px sans-serif')
  }
  const mainSwitch = () => {
    wire([[80, 80], [180, 80]])
    wire([[220, 80], [300, 80]])
    switchH(ctx, 200, 80, state.switchClosed, colors)
    label(ctx, state.switchClosed ? '开关闭合' : '开关断开', 200, 42, colors.text, 'center', '14px sans-serif')
    label(ctx, '点击切换', 200, 112, colors.muted, 'center', '12px sans-serif')
  }

  battery()
  switch (preset.value) {
    case 'circuit-series':
      mainSwitch()
      wire([[300, 80], [520, 80], [520, 124]])
      wire([[520, 156], [520, 234]])
      wire([[520, 266], [520, 300], [80, 300]])
      lampV(ctx, 520, 140, 'lamp1', 'L₁', colors)
      lampV(ctx, 520, 250, 'lamp2', 'L₂', colors)
      break
    case 'circuit-parallel':
      mainSwitch()
      wire([[300, 80], [480, 80]])
      wire([[320, 80], [320, 174]])
      wire([[320, 206], [320, 300]])
      wire([[480, 80], [480, 174]])
      wire([[480, 206], [480, 300]])
      wire([[480, 300], [80, 300]])
      lampV(ctx, 320, 190, 'lamp1', 'L₁', colors)
      lampV(ctx, 480, 190, 'lamp2', 'L₂', colors)
      break
    case 'circuit-switch':
      mainSwitch()
      wire([[300, 80], [400, 80], [400, 174]])
      wire([[400, 206], [400, 300], [80, 300]])
      lampV(ctx, 400, 190, 'lamp1', 'L₁', colors)
      break
    case 'circuit-short': {
      wire([[80, 80], [560, 80]])
      wire([[320, 80], [320, 124]])
      wire([[320, 156], [320, 234]])
      wire([[320, 266], [320, 300]])
      wire([[560, 80], [560, 170]])
      wire([[560, 210], [560, 300]])
      wire([[560, 300], [80, 300]])
      lampV(ctx, 320, 140, 'lamp1', 'L₁', colors)
      lampV(ctx, 320, 250, 'lamp2', 'L₂', colors)
      switchV(ctx, 560, 190, state.switchClosed, colors, solution.value.status === 'short')
      label(ctx, state.switchClosed ? '短接中' : '短路线断开', 560, 140, solution.value.status === 'short' ? colors.danger : colors.text, 'center', '14px sans-serif')
      label(ctx, '点击切换', 560, 255, colors.muted, 'center', '12px sans-serif')
      break
    }
    case 'circuit-ohm':
      wire([[80, 80], [182, 80]])
      wire([[218, 80], [480, 80]])
      meterH(ctx, 200, 80, 'A', colors)
      wire([[480, 80], [480, 165]])
      wire([[480, 215], [480, 300], [80, 300]])
      resistorV(ctx, 480, 190, 'r1', '待测电阻', colors)
      wire([[320, 80], [320, 170]], false)
      wire([[320, 210], [320, 300]], false)
      meterV(ctx, 320, 190, 'V', colors)
      label(ctx, '电压表', 320, 145, colors.text, 'center', '13px sans-serif')
      label(ctx, `U=${fmt(solution.value.readings.vm?.voltage)} V`, 320, 240, colors.muted, 'center', '12px sans-serif')
      break
  }
}

function stroke(ctx: Ctx, points: number[][], color: string, width: number) {
  if (!points.length) return
  ctx.beginPath()
  ctx.moveTo(points[0][0], points[0][1])
  for (let i = 1; i < points.length; i++) ctx.lineTo(points[i][0], points[i][1])
  ctx.strokeStyle = color
  ctx.lineWidth = width
  ctx.stroke()
}

function line(ctx: Ctx, x1: number, y1: number, x2: number, y2: number, color: string, width = 2) {
  stroke(ctx, [[x1, y1], [x2, y2]], color, width)
}

function label(ctx: Ctx, text: string, x: number, y: number, color: string, align: CanvasTextAlign = 'center', font = '13px sans-serif') {
  ctx.fillStyle = color
  ctx.font = font
  ctx.textAlign = align
  ctx.textBaseline = 'alphabetic'
  ctx.fillText(text, x, y)
}

function switchH(ctx: Ctx, x: number, y: number, closed: boolean, colors: Palette) {
  line(ctx, x - 20, y, closed ? x + 20 : x + 14, closed ? y : y - 28, colors.live, 4)
  ctx.fillStyle = colors.live
  for (const nx of [x - 20, x + 20]) {
    ctx.beginPath()
    ctx.arc(nx, y, 4, 0, Math.PI * 2)
    ctx.fill()
  }
}

function switchV(ctx: Ctx, x: number, y: number, closed: boolean, colors: Palette, danger: boolean) {
  const color = danger ? colors.danger : colors.live
  line(ctx, x, y - 20, closed ? x : x + 28, closed ? y + 20 : y + 10, color, 4)
  ctx.fillStyle = color
  for (const ny of [y - 20, y + 20]) {
    ctx.beginPath()
    ctx.arc(x, ny, 4, 0, Math.PI * 2)
    ctx.fill()
  }
}

function lampV(ctx: Ctx, x: number, y: number, id: 'lamp1' | 'lamp2', name: string, colors: Palette) {
  const reading = solution.value.readings[id]
  const brightness = reading?.brightness ?? 0
  ctx.save()
  ctx.globalAlpha = Math.max(0.05, brightness)
  ctx.fillStyle = colors.glow
  ctx.beginPath()
  ctx.arc(x, y, 30, 0, Math.PI * 2)
  ctx.fill()
  ctx.restore()
  ctx.fillStyle = colors.surface
  ctx.strokeStyle = colors.muted
  ctx.lineWidth = 2
  ctx.beginPath()
  ctx.arc(x, y, 16, 0, Math.PI * 2)
  ctx.fill()
  ctx.stroke()
  line(ctx, x - 8, y - 8, x + 8, y + 8, colors.muted, 1.5)
  line(ctx, x + 8, y - 8, x - 8, y + 8, colors.muted, 1.5)
  label(ctx, name, x + 38, y - 2, colors.text, 'left', 'bold 14px sans-serif')
  label(ctx, `${state[id === 'lamp1' ? 'r1' : 'r2']}Ω · ${fmt(reading?.current)}A`, x + 38, y + 18, colors.muted, 'left', '12px sans-serif')
}

function resistorV(ctx: Ctx, x: number, y: number, id: string, name: string, colors: Palette) {
  ctx.fillStyle = colors.surface
  ctx.strokeStyle = colors.live
  ctx.lineWidth = 2
  ctx.fillRect(x - 12, y - 25, 24, 50)
  ctx.strokeRect(x - 12, y - 25, 24, 50)
  label(ctx, name, x - 24, y - 4, colors.text, 'right', '13px sans-serif')
  label(ctx, `${state.r1}Ω · ${fmt(solution.value.readings[id]?.current)}A`, x - 24, y + 16, colors.muted, 'right', '12px sans-serif')
}

function meterH(ctx: Ctx, x: number, y: number, letter: string, colors: Palette) {
  meterCircle(ctx, x, y, letter, colors)
  label(ctx, '电流表', x, y - 32, colors.text, 'center', '13px sans-serif')
  label(ctx, `${fmt(solution.value.readings.am?.current)} A`, x, y + 42, colors.muted, 'center', '12px sans-serif')
}

function meterV(ctx: Ctx, x: number, y: number, letter: string, colors: Palette) {
  meterCircle(ctx, x, y, letter, colors)
}

function meterCircle(ctx: Ctx, x: number, y: number, letter: string, colors: Palette) {
  ctx.fillStyle = colors.surface
  ctx.strokeStyle = colors.live
  ctx.lineWidth = 2
  ctx.beginPath()
  ctx.arc(x, y, 18, 0, Math.PI * 2)
  ctx.fill()
  ctx.stroke()
  label(ctx, letter, x, y + 6, colors.live, 'center', 'bold 18px sans-serif')
}

watch([solution, reduceMotion, () => theme.isDark], () => {
  syncTimer()
  redraw()
})

onReady(async () => {
  try {
    const info: any = (uni as any).getWindowInfo ? (uni as any).getWindowInfo() : uni.getSystemInfoSync()
    canvasW.value = Math.floor((info.windowWidth || 375) * (678 / 750))
    canvasH.value = Math.round(canvasW.value * LOGICAL_H / LOGICAL_W)
    dpr = info.pixelRatio || 2
    await nextTick()
    canvasNode = await getCanvasNode()
    canvasCtx = canvasNode.getContext('2d') as Ctx
    canvasRect = await getCanvasRect()
    syncTimer()
    redraw()
  } catch (e) {
    console.warn('电学实验室画布初始化失败:', e)
  }
})

onShow(() => {
  syncTimer()
  redraw()
})

onHide(stopTimer)
onUnload(() => {
  stopTimer()
  canvasNode = null
  canvasCtx = null
})
</script>

<style scoped>
.lab-page {
  min-height: 100vh;
  padding: 20rpx;
  box-sizing: border-box;
}

.card,
.canvas-card,
.control-card,
.readings-card {
  background: var(--sr-card);
  border-radius: 16rpx;
  box-shadow: var(--sr-shadow);
}

.lab-header {
  padding: 24rpx 28rpx;
}

.lab-title {
  display: block;
  font-size: 34rpx;
  font-weight: 600;
  color: var(--sr-text-strong);
}

.lab-subtitle {
  display: block;
  margin-top: 8rpx;
  font-size: 22rpx;
  color: var(--sr-text-3);
}

.preset-scroll {
  width: 100%;
  margin: 18rpx 0;
  white-space: nowrap;
}

.preset-list {
  display: inline-flex;
  gap: 14rpx;
  padding-right: 20rpx;
}

.preset-chip {
  min-height: 60rpx;
  line-height: 60rpx;
  padding: 0 24rpx;
  border-radius: 30rpx;
  font-size: 25rpx;
  color: var(--sr-primary);
  background: var(--sr-card);
  border: 1rpx solid var(--sr-border);
  flex-shrink: 0;
}

.preset-chip.active {
  color: var(--sr-on-primary);
  background: var(--sr-primary);
  border-color: var(--sr-primary);
}

.status-banner {
  display: flex;
  align-items: center;
  gap: 12rpx;
  padding: 18rpx 22rpx;
  margin-bottom: 18rpx;
  border-radius: 14rpx;
  font-size: 25rpx;
  line-height: 1.45;
  background: var(--sr-primary-bg);
  color: var(--sr-primary);
}

.status-banner.open {
  background: var(--sr-card);
  color: var(--sr-text-2);
}

.status-banner.short,
.status-banner.unsolvable,
.status-banner.invalid {
  background: rgba(196, 86, 86, 0.12);
  color: #bd5050;
}

.theme-dark .status-banner.short,
.theme-dark .status-banner.unsolvable,
.theme-dark .status-banner.invalid {
  color: #e58b8b;
}

.status-icon {
  font-size: 30rpx;
  font-weight: bold;
}

.canvas-card {
  padding: 16rpx;
  margin-bottom: 18rpx;
}

.circuit-canvas {
  display: block;
  border-radius: 12rpx;
}

.canvas-hint {
  display: block;
  margin-top: 12rpx;
  text-align: center;
  font-size: 21rpx;
  color: var(--sr-text-3);
}

.readout-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 12rpx;
  margin-bottom: 18rpx;
}

.readout {
  padding: 18rpx 14rpx;
  border-radius: 14rpx;
  background: var(--sr-card);
}

.readout-label {
  display: block;
  font-size: 21rpx;
  color: var(--sr-text-3);
}

.readout-value {
  display: block;
  margin-top: 8rpx;
  font-size: 28rpx;
  font-weight: 600;
  color: var(--sr-text-strong);
}

.control-card,
.readings-card {
  padding: 24rpx;
  margin-bottom: 18rpx;
}

.slider-row {
  margin-bottom: 14rpx;
}

.slider-label {
  display: block;
  font-size: 25rpx;
  color: var(--sr-text);
}

.switch-btn {
  min-height: 78rpx;
  line-height: 78rpx;
  margin-top: 18rpx;
  border-radius: 39rpx;
  font-size: 27rpx;
  color: var(--sr-primary);
  background: var(--sr-primary-bg);
  border: 2rpx solid var(--sr-primary);
}

.switch-btn.warn {
  color: #b77a16;
  background: rgba(224, 164, 60, 0.12);
  border-color: #d49a36;
}

.minor-actions {
  display: flex;
  gap: 16rpx;
  margin-top: 18rpx;
}

.minor-btn {
  flex: 1;
  min-height: 68rpx;
  line-height: 68rpx;
  border-radius: 34rpx;
  font-size: 24rpx;
  color: var(--sr-text-2);
  background: var(--sr-card-2);
  border: 1rpx solid var(--sr-border);
}

.lab-tip {
  display: block;
  margin-top: 20rpx;
  font-size: 23rpx;
  line-height: 1.65;
  color: var(--sr-text-2);
}

.section-title {
  display: block;
  margin-bottom: 12rpx;
  font-size: 28rpx;
  font-weight: 600;
  color: var(--sr-text-strong);
}

.reading-row {
  display: flex;
  flex-wrap: wrap;
  gap: 8rpx 16rpx;
  padding: 14rpx 0;
  border-bottom: 1rpx solid var(--sr-border);
}

.reading-name {
  width: 120rpx;
  flex-shrink: 0;
  font-size: 24rpx;
  color: var(--sr-text-strong);
}

.reading-value {
  flex: 1;
  min-width: 0;
  font-size: 22rpx;
  line-height: 1.5;
  color: var(--sr-text-2);
  word-break: break-all;
}

.assumption {
  display: block;
  margin-top: 18rpx;
  font-size: 21rpx;
  line-height: 1.6;
  color: var(--sr-text-3);
}

.state-tip {
  padding: 120rpx 40rpx;
  text-align: center;
  font-size: 28rpx;
  color: var(--sr-text-3);
}
</style>
