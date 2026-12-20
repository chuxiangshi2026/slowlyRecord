<template>
  <view class="lab-page" :class="themeClass">
    <AppBackground />
    <!-- #ifdef H5 -->
    <view class="state-tip">电磁实验室请使用微信小程序、抖音小程序或 App 打开</view>
    <!-- #endif -->
    <!-- #ifdef MP-WEIXIN || MP-TOUTIAO || APP -->
    <view class="lab-header card">
      <text class="lab-title">电磁实验室</text>
      <text class="lab-subtitle">磁感线方向与通电螺线管近似模型</text>
    </view>
    <view class="mode-bar">
      <view class="mode-chip" :class="{ active: mode === 'bar' }" @click="mode = 'bar'">条形磁铁</view>
      <view class="mode-chip" :class="{ active: mode === 'coil' }" @click="mode = 'coil'">通电螺线管</view>
    </view>
    <view class="status-banner" :class="mode === 'coil' ? solenoid.status : ''">
      {{ mode === 'bar' ? `外部磁感线由 ${bar.leftPole} 极指向 ${bar.rightPole} 极；小磁针 N 极沿该点磁场方向。` : solenoid.message }}
    </view>
    <view class="canvas-card">
      <canvas type="2d" id="magnetismCanvas" class="lab-canvas" :style="{ width: (canvas?.width ?? 300) + 'px', height: (canvas?.height ?? 169) + 'px' }" />
      <text class="canvas-hint">{{ mode === 'bar' ? '磁感线为教学示意，外部由 N 极出发回到 S 极' : '负电流用于表示反向电流' }}</text>
    </view>
    <view class="control-card">
      <template v-if="mode === 'bar'">
        <button class="action-btn" @click="reverse = !reverse">对调 N / S 磁极</button>
        <text class="lab-tip">磁感线是描述磁场的假想曲线，不相交，越密处磁场越强。</text>
      </template>
      <template v-else>
        <view class="readout-row">
          <text>磁感应强度 B</text>
          <strong>{{ fieldDisplay }}</strong>
        </view>
        <view class="slider-row">
          <text>匝数 N：{{ turns }}</text>
          <slider :min="20" :max="200" :step="10" :value="turns" :activeColor="sliderColor" @changing="turns = Number($event.detail.value)" @change="turns = Number($event.detail.value)" />
        </view>
        <view class="slider-row">
          <text>电流 I：{{ current.toFixed(1) }} A（管长 {{ lengthM }} m）</text>
          <slider :min="-5" :max="5" :step="0.5" :value="current" :activeColor="sliderColor" @changing="current = Number($event.detail.value)" @change="current = Number($event.detail.value)" />
        </view>
        <view class="button-row">
          <button class="action-btn secondary" @click="reverseCurrent">反转电流</button>
          <button class="action-btn secondary" @click="ironCore = !ironCore">{{ ironCore ? '移出铁芯' : '插入铁芯' }}</button>
        </view>
        <text class="lab-tip">B = μ₀μᵣnI，n = N/L；铁芯按相对磁导率 200 的简化模型估算。</text>
      </template>
    </view>
    <!-- #endif -->
  </view>
</template>

<script setup lang="ts">
import { computed, getCurrentInstance, ref, watch } from 'vue'
import { onReady } from '@dcloudio/uni-app'
import { useTheme } from '@/stores/useTheme'
import { getBarMagnetModel, solveSolenoid } from '../utils/physics/magnetism'
import type { SimulationId } from '../utils/physics/simulation-registry'
import { canvasLine, canvasText, createLabCanvas, prepareLabCanvas, type LabCanvas } from './canvas2d'

const props = defineProps<{ initialPreset?: SimulationId }>()
const mode = ref<'bar' | 'coil'>(props.initialPreset === 'magnetism-electromagnet' ? 'coil' : 'bar')
const reverse = ref(false)
const turns = ref(100)
const lengthM = ref(1)
const current = ref(2)
const ironCore = ref(false)
const theme = useTheme()
const instance = getCurrentInstance()
const canvas = ref<LabCanvas | null>(null)
const sliderColor = computed(() => theme.isDark ? '#83c5a8' : '#52796f')
const bar = computed(() => getBarMagnetModel(reverse.value))
const solenoid = computed(() => solveSolenoid({ turns: turns.value, lengthM: lengthM.value, current: current.value, relativePermeability: ironCore.value ? 200 : 1 }))
const fieldDisplay = computed(() => {
  const b = solenoid.value.fieldTesla
  if (b === 0) return '0 T'
  if (b < 1e-3) return `${(b * 1e6).toFixed(1)} μT`
  return `${(b * 1e3).toFixed(2)} mT`
})

function reverseCurrent() {
  current.value = current.value > 0 ? -Math.abs(current.value) : Math.abs(current.value || 2)
}

function arrow(ctx: CanvasRenderingContext2D, fromX: number, fromY: number, toX: number, toY: number, color: string) {
  canvasLine(ctx, [[fromX, fromY], [toX, toY]], color, 2)
  const angle = Math.atan2(toY - fromY, toX - fromX)
  canvasLine(ctx, [[toX, toY], [toX - 12 * Math.cos(angle - 0.45), toY - 12 * Math.sin(angle - 0.45)]], color, 2)
  canvasLine(ctx, [[toX, toY], [toX - 12 * Math.cos(angle + 0.45), toY - 12 * Math.sin(angle + 0.45)]], color, 2)
}

function draw() {
  if (!canvas.value) return
  const dark = theme.isDark
  const text = dark ? '#e4eae7' : '#2f3b36'
  const muted = dark ? '#a7b2ad' : '#687a72'
  const primary = dark ? '#83c5a8' : '#52796f'
  const red = dark ? '#e58b8b' : '#bd5050'
  const ctx = canvas.value.ctx
  prepareLabCanvas(canvas.value, dark ? '#202a25' : '#f7faf8')
  if (mode.value === 'bar') {
    ctx.save()
    ctx.beginPath()
    if (!reverse.value) {
      ctx.moveTo(420, 170); ctx.bezierCurveTo(520, 40, 120, 40, 220, 170)
      ctx.moveTo(420, 210); ctx.bezierCurveTo(520, 330, 120, 330, 220, 210)
    } else {
      ctx.moveTo(220, 170); ctx.bezierCurveTo(120, 40, 520, 40, 420, 170)
      ctx.moveTo(220, 210); ctx.bezierCurveTo(120, 330, 520, 330, 420, 210)
    }
    ctx.strokeStyle = primary
    ctx.lineWidth = 2
    ctx.stroke()
    ctx.restore()
    ctx.fillStyle = reverse.value ? red : primary
    ctx.fillRect(220, 155, 100, 70)
    ctx.fillStyle = primary
    ctx.fillRect(320, 155, 100, 70)
    canvasText(ctx, bar.value.leftPole, 270, 198, '#ffffff', 'center', 'bold 24px sans-serif')
    canvasText(ctx, bar.value.rightPole, 370, 198, '#ffffff', 'center', 'bold 24px sans-serif')
    ctx.save()
    ctx.translate(540, 190)
    ctx.rotate(bar.value.compassAngleDeg * Math.PI / 180)
    canvasLine(ctx, [[-42, 0], [42, 0]], muted, 2)
    canvasLine(ctx, [[42, 0], [30, -7], [30, 7], [42, 0]], red, 4)
    ctx.restore()
    canvasText(ctx, '小磁针 N →', 540, 252, muted)
    return
  }
  ctx.fillStyle = ironCore.value ? (dark ? '#52645c' : '#aab7b0') : (dark ? '#26332d' : '#edf3ef')
  ctx.fillRect(190, 150, 260, 80)
  for (let i = 1; i <= 12; i++) {
    ctx.beginPath()
    ctx.ellipse(210 + i * 20, 190, 9, 62, 0, 0, Math.PI * 2)
    ctx.strokeStyle = dark ? '#e0a43c' : '#b77a16'
    ctx.lineWidth = 2.5
    ctx.stroke()
  }
  canvasLine(ctx, [[150, 285], [490, 285]], muted, 2)
  if (solenoid.value.fieldDirection) {
    const right = solenoid.value.fieldDirection === 'right'
    arrow(ctx, right ? 180 : 460, 72, right ? 460 : 180, 72, primary)
  }
  canvasText(ctx, '内部磁场方向', 320, 48, muted)
  canvasText(ctx, solenoid.value.leftPole ?? '—', 182, 198, primary, 'end', 'bold 24px sans-serif')
  canvasText(ctx, solenoid.value.rightPole ?? '—', 458, 198, primary, 'left', 'bold 24px sans-serif')
  canvasText(ctx, `${ironCore.value ? '铁芯' : '空心'} · 电流 ${current.value.toFixed(1)} A`, 320, 330, muted)
}

watch([mode, reverse, turns, current, ironCore, () => theme.isDark], draw)
onReady(async () => {
  try {
    canvas.value = await createLabCanvas(instance, 'magnetismCanvas')
    draw()
  } catch (e) {
    console.warn('电磁实验室画布初始化失败:', e)
  }
})
</script>

<style scoped>
.lab-page { min-height: 100vh; padding: 20rpx; box-sizing: border-box; }
.card, .canvas-card, .control-card { background: var(--sr-card); border-radius: 16rpx; box-shadow: var(--sr-shadow); }
.lab-header { padding: 24rpx 28rpx; }
.lab-title { display: block; font-size: 34rpx; font-weight: 600; color: var(--sr-text-strong); }
.lab-subtitle { display: block; margin-top: 8rpx; font-size: 22rpx; color: var(--sr-text-3); }
.mode-bar { display: flex; gap: 14rpx; margin: 18rpx 0; }
.mode-chip { min-height: 60rpx; line-height: 60rpx; padding: 0 24rpx; border-radius: 30rpx; font-size: 25rpx; color: var(--sr-primary); background: var(--sr-card); border: 1rpx solid var(--sr-border); }
.mode-chip.active { color: var(--sr-on-primary); background: var(--sr-primary); border-color: var(--sr-primary); }
.status-banner { padding: 18rpx 22rpx; margin-bottom: 18rpx; border-radius: 14rpx; font-size: 24rpx; line-height: 1.5; background: var(--sr-primary-bg); color: var(--sr-primary); }
.status-banner.off, .status-banner.invalid { background: var(--sr-card); color: var(--sr-text-2); }
.canvas-card { padding: 16rpx; margin-bottom: 18rpx; }
.lab-canvas { display: block; border-radius: 12rpx; }
.canvas-hint { display: block; margin-top: 12rpx; text-align: center; font-size: 21rpx; color: var(--sr-text-3); }
.control-card { padding: 24rpx; }
.readout-row { display: flex; align-items: center; justify-content: space-between; padding: 16rpx; margin-bottom: 18rpx; border-radius: 12rpx; font-size: 25rpx; color: var(--sr-text-strong); background: var(--sr-card-2); }
.slider-row { margin-bottom: 14rpx; font-size: 25rpx; color: var(--sr-text); }
.action-btn { min-height: 76rpx; line-height: 76rpx; border-radius: 38rpx; font-size: 26rpx; color: var(--sr-on-primary); background: var(--sr-primary); }
.action-btn.secondary { flex: 1; min-height: 68rpx; line-height: 68rpx; font-size: 24rpx; color: var(--sr-primary); background: var(--sr-primary-bg); border: 1rpx solid var(--sr-primary); }
.button-row { display: flex; gap: 16rpx; margin-top: 18rpx; }
.lab-tip { display: block; margin-top: 18rpx; font-size: 23rpx; line-height: 1.6; color: var(--sr-text-2); }
.state-tip { padding: 120rpx 40rpx; text-align: center; font-size: 28rpx; color: var(--sr-text-3); }
</style>
