<template>
  <view class="lab-page" :class="themeClass">
    <AppBackground />
    <!-- #ifdef H5 -->
    <view class="state-tip">光学实验室请使用微信小程序、抖音小程序或 App 打开</view>
    <!-- #endif -->
    <!-- #ifdef MP-WEIXIN || MP-TOUTIAO || APP -->
    <view class="lab-header card">
      <text class="lab-title">光学实验室</text>
      <text class="lab-subtitle">反射、折射、全反射与凸透镜成像</text>
    </view>
    <view class="mode-bar">
      <view class="mode-chip" :class="{ active: mode === 'refraction' }" @click="mode = 'refraction'">反射 / 折射</view>
      <view class="mode-chip" :class="{ active: mode === 'lens' }" @click="mode = 'lens'">凸透镜成像</view>
    </view>
    <view class="status-banner" :class="mode === 'refraction' ? refraction.status : lens.status">
      {{ mode === 'refraction' ? refraction.message : lens.message }}
    </view>
    <view class="canvas-card">
      <canvas type="2d" id="opticsCanvas" class="lab-canvas" :style="{ width: (canvas?.width ?? 300) + 'px', height: (canvas?.height ?? 169) + 'px' }" />
      <text class="canvas-hint">{{ mode === 'refraction' ? '角度均相对法线测量' : '光路为教学示意，读数由薄透镜公式计算' }}</text>
    </view>
    <view class="control-card">
      <template v-if="mode === 'refraction'">
        <view class="readout-row">
          <text>反射角 {{ refraction.reflectedDeg.toFixed(1) }}°</text>
          <text>折射角 {{ refraction.refractedDeg === null ? '—' : refraction.refractedDeg.toFixed(1) + '°' }}</text>
        </view>
        <view class="slider-row">
          <text>入射角：{{ incidenceDeg }}°</text>
          <slider :min="0" :max="85" :step="1" :value="incidenceDeg" :activeColor="sliderColor" @changing="incidenceDeg = Number($event.detail.value)" @change="incidenceDeg = Number($event.detail.value)" />
        </view>
        <view class="slider-row">
          <text>介质 1 折射率 n₁：{{ n1.toFixed(1) }}</text>
          <slider :min="1" :max="2" :step="0.1" :value="n1" :activeColor="sliderColor" @changing="n1 = Number($event.detail.value)" @change="n1 = Number($event.detail.value)" />
        </view>
        <view class="slider-row">
          <text>介质 2 折射率 n₂：{{ n2.toFixed(1) }}</text>
          <slider :min="1" :max="2.4" :step="0.1" :value="n2" :activeColor="sliderColor" @changing="n2 = Number($event.detail.value)" @change="n2 = Number($event.detail.value)" />
        </view>
      </template>
      <template v-else>
        <view class="readout-row">
          <text>像距 v：{{ lens.imageDistance === null ? '∞' : lens.imageDistance.toFixed(1) + ' cm' }}</text>
          <text>放大率 m：{{ lens.magnification === null ? '—' : lens.magnification.toFixed(2) }}</text>
        </view>
        <view class="slider-row">
          <text>焦距 f：{{ focalLength }} cm</text>
          <slider :min="10" :max="80" :step="1" :value="focalLength" :activeColor="sliderColor" @changing="focalLength = Number($event.detail.value)" @change="focalLength = Number($event.detail.value)" />
        </view>
        <view class="slider-row">
          <text>物距 u：{{ objectDistance }} cm</text>
          <slider :min="10" :max="200" :step="1" :value="objectDistance" :activeColor="sliderColor" @changing="objectDistance = Number($event.detail.value)" @change="objectDistance = Number($event.detail.value)" />
        </view>
      </template>
      <text class="lab-tip">{{ mode === 'refraction' ? (refraction.criticalDeg ? `当前介质临界角为 ${refraction.criticalDeg.toFixed(1)}°。` : 'n₁ ≤ n₂，不会从该界面发生全反射。') : 'm = −v/u：负值表示倒立，绝对值大于 1 表示放大。' }}</text>
    </view>
    <!-- #endif -->
  </view>
</template>

<script setup lang="ts">
import { computed, getCurrentInstance, ref, watch } from 'vue'
import { onReady } from '@dcloudio/uni-app'
import { useTheme } from '@/stores/useTheme'
import { solveRefraction, solveThinLens } from '../utils/physics/optics'
import type { SimulationId } from '../utils/physics/simulation-registry'
import { canvasLine, canvasText, createLabCanvas, LAB_H, LAB_W, prepareLabCanvas, type LabCanvas } from './canvas2d'

const props = defineProps<{ initialPreset?: SimulationId }>()
const mode = ref<'refraction' | 'lens'>(props.initialPreset === 'optics-lens' ? 'lens' : 'refraction')
const incidenceDeg = ref(30)
const n1 = ref(1)
const n2 = ref(1.5)
const focalLength = ref(30)
const objectDistance = ref(45)
const theme = useTheme()
const instance = getCurrentInstance()
const canvas = ref<LabCanvas | null>(null)
const sliderColor = computed(() => theme.isDark ? '#83c5a8' : '#52796f')
const refraction = computed(() => solveRefraction({ incidenceDeg: incidenceDeg.value, n1: n1.value, n2: n2.value }))
const lens = computed(() => solveThinLens({ focalLength: focalLength.value, objectDistance: objectDistance.value }))

function draw() {
  if (!canvas.value) return
  const dark = theme.isDark
  const bg = dark ? '#202a25' : '#f7faf8'
  const text = dark ? '#e4eae7' : '#2f3b36'
  const muted = dark ? '#a7b2ad' : '#687a72'
  const primary = dark ? '#83c5a8' : '#52796f'
  const ray = dark ? '#e0a43c' : '#b77a16'
  const ctx = canvas.value.ctx
  prepareLabCanvas(canvas.value, bg)
  if (mode.value === 'refraction') {
    ctx.fillStyle = dark ? '#26332d' : '#edf3ef'
    ctx.fillRect(0, 0, LAB_W, 180)
    ctx.fillStyle = dark ? '#202a25' : '#e3ece7'
    ctx.fillRect(0, 180, LAB_W, LAB_H - 180)
    canvasLine(ctx, [[0, 180], [LAB_W, 180]], muted, 2)
    canvasLine(ctx, [[320, 25], [320, 335]], muted, 1.5, [5, 5])
    const rad = incidenceDeg.value * Math.PI / 180
    canvasLine(ctx, [[320 - 160 * Math.sin(rad), 180 - 160 * Math.cos(rad)], [320, 180]], ray, 3)
    canvasLine(ctx, [[320, 180], [320 + 160 * Math.sin(rad), 180 - 160 * Math.cos(rad)]], primary, 3)
    if (refraction.value.refractedDeg !== null) {
      const r = refraction.value.refractedDeg * Math.PI / 180
      canvasLine(ctx, [[320, 180], [320 + 160 * Math.sin(r), 180 + 160 * Math.cos(r)]], primary, 3)
    }
    canvasText(ctx, `介质 1 · n₁=${n1.value.toFixed(1)}`, 24, 32, muted, 'left')
    canvasText(ctx, `介质 2 · n₂=${n2.value.toFixed(1)}`, 24, 342, muted, 'left')
    canvasText(ctx, '法线', 330, 42, muted, 'left')
    if (refraction.value.criticalDeg) canvasText(ctx, `临界角 ${refraction.value.criticalDeg.toFixed(1)}°`, 616, 32, ray, 'right')
    return
  }
  const scale = Math.min(2, 220 / Math.max(focalLength.value, objectDistance.value, 1))
  const objectX = 320 - objectDistance.value * scale
  const objectTop = 130
  const fLeft = 320 - focalLength.value * scale
  const fRight = 320 + focalLength.value * scale
  canvasLine(ctx, [[30, 190], [610, 190]], muted, 1.5)
  canvasLine(ctx, [[320, 50], [320, 330]], primary, 5)
  canvasLine(ctx, [[objectX, 190], [objectX, objectTop]], text, 4)
  canvasLine(ctx, [[objectX - 7, objectTop + 10], [objectX, objectTop - 2], [objectX + 7, objectTop + 10]], text, 3)
  canvasLine(ctx, [[objectX, objectTop], [320, objectTop], [fRight, 190]], ray, 2)
  canvasText(ctx, 'F', fLeft, 214, muted)
  canvasText(ctx, 'F', fRight, 214, muted)
  canvasText(ctx, '物体', objectX, 214, muted)
  if (lens.value.imageDistance !== null && lens.value.magnification !== null) {
    const imageX = Math.max(40, Math.min(600, 320 + lens.value.imageDistance * scale))
    const imageTop = Math.max(55, Math.min(325, 190 - 60 * lens.value.magnification))
    canvasLine(ctx, [[objectX, objectTop], [320, 190], [imageX, imageTop]], primary, 2)
    canvasLine(ctx, [[imageX, 190], [imageX, imageTop]], primary, 3, [4, 3])
    canvasText(ctx, lens.value.imageReal ? '实像' : '虚像', imageX, 214, primary)
  } else {
    canvasText(ctx, '像在无穷远处', 320, 338, muted)
  }
}

watch([mode, incidenceDeg, n1, n2, focalLength, objectDistance, () => theme.isDark], draw)
onReady(async () => {
  try {
    canvas.value = await createLabCanvas(instance, 'opticsCanvas')
    draw()
  } catch (e) {
    console.warn('光学实验室画布初始化失败:', e)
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
.status-banner.total-internal-reflection, .status-banner.invalid { background: rgba(196, 86, 86, 0.12); color: #bd5050; }
.status-banner.virtual, .status-banner.at-infinity { background: var(--sr-card); color: var(--sr-text-2); }
.canvas-card { padding: 16rpx; margin-bottom: 18rpx; }
.lab-canvas { display: block; border-radius: 12rpx; }
.canvas-hint { display: block; margin-top: 12rpx; text-align: center; font-size: 21rpx; color: var(--sr-text-3); }
.control-card { padding: 24rpx; }
.readout-row { display: flex; flex-wrap: wrap; justify-content: space-between; gap: 12rpx; padding: 16rpx; margin-bottom: 18rpx; border-radius: 12rpx; font-size: 24rpx; color: var(--sr-text-strong); background: var(--sr-card-2); }
.slider-row { margin-bottom: 14rpx; font-size: 25rpx; color: var(--sr-text); }
.lab-tip { display: block; margin-top: 18rpx; font-size: 23rpx; line-height: 1.6; color: var(--sr-text-2); }
.state-tip { padding: 120rpx 40rpx; text-align: center; font-size: 28rpx; color: var(--sr-text-3); }
</style>
