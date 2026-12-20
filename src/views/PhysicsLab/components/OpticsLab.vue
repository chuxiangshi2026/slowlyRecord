<template>
  <div class="optics-lab" data-testid="optics-lab">
    <div class="preset-bar">
      <button :class="['preset-btn', { active: mode === 'refraction' }]" data-testid="optics-mode-refraction" @click="mode = 'refraction'">反射 / 折射</button>
      <button :class="['preset-btn', { active: mode === 'lens' }]" data-testid="optics-mode-lens" @click="mode = 'lens'">凸透镜成像</button>
    </div>

    <template v-if="mode === 'refraction'">
      <div class="status-banner" :class="refraction.status" data-testid="optics-status">{{ refraction.message }}</div>
      <div class="lab-main">
        <div class="canvas-card">
          <svg viewBox="0 0 640 360" role="img" aria-label="光的反射与折射实验">
            <defs>
              <marker id="optics-arrow" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="5" markerHeight="5" orient="auto-start-reverse">
                <path d="M 0 0 L 10 5 L 0 10 z" fill="currentColor" />
              </marker>
            </defs>
            <rect x="0" y="0" width="640" height="180" class="medium-top" />
            <rect x="0" y="180" width="640" height="180" class="medium-bottom" />
            <line x1="0" y1="180" x2="640" y2="180" class="interface" />
            <line x1="320" y1="25" x2="320" y2="335" class="normal" />
            <line
              :x1="incidentRay.x1" :y1="incidentRay.y1" :x2="incidentRay.x2" :y2="incidentRay.y2"
              class="ray incident" marker-end="url(#optics-arrow)"
            />
            <line
              x1="320" y1="180" :x2="reflectedRay.x2" :y2="reflectedRay.y2"
              class="ray reflected" :class="{ strong: refraction.status === 'total-internal-reflection' }"
              marker-end="url(#optics-arrow)"
            />
            <line
              v-if="refractedRay"
              x1="320" y1="180" :x2="refractedRay.x2" :y2="refractedRay.y2"
              class="ray refracted" marker-end="url(#optics-arrow)"
            />
            <circle cx="320" cy="180" r="5" class="hit-point" />
            <text x="24" y="32" class="medium-label">介质 1 · n₁ = {{ n1.toFixed(1) }}</text>
            <text x="24" y="344" class="medium-label">介质 2 · n₂ = {{ n2.toFixed(1) }}</text>
            <text x="330" y="42" class="axis-label">法线</text>
            <text x="330" y="202" class="axis-label">入射点</text>
            <text v-if="refraction.criticalDeg" x="616" y="32" class="medium-label critical" text-anchor="end">
              临界角 {{ refraction.criticalDeg.toFixed(1) }}°
            </text>
          </svg>
        </div>
        <div class="control-panel">
          <div class="readout-grid">
            <div class="readout"><span>反射角</span><strong>{{ refraction.reflectedDeg.toFixed(1) }}°</strong></div>
            <div class="readout"><span>折射角</span><strong>{{ refraction.refractedDeg === null ? '—' : refraction.refractedDeg.toFixed(1) + '°' }}</strong></div>
          </div>
          <label class="slider-row">入射角：{{ incidenceDeg }}°<input v-model.number="incidenceDeg" type="range" min="0" max="85" step="1" /></label>
          <label class="slider-row">介质 1 折射率 n₁：{{ n1.toFixed(1) }}<input v-model.number="n1" type="range" min="1" max="2" step="0.1" /></label>
          <label class="slider-row">介质 2 折射率 n₂：{{ n2.toFixed(1) }}<input v-model.number="n2" type="range" min="1" max="2.4" step="0.1" /></label>
          <p class="lab-tip">角度均相对法线测量。光从光密介质进入光疏介质且入射角超过临界角时，只发生反射，没有折射光线。</p>
        </div>
      </div>
    </template>

    <template v-else>
      <div class="status-banner" :class="lens.status" data-testid="optics-status">{{ lens.message }}</div>
      <div class="lab-main">
        <div class="canvas-card">
          <svg viewBox="0 0 640 360" role="img" aria-label="凸透镜成像实验">
            <line x1="30" y1="190" x2="610" y2="190" class="principal-axis" />
            <path d="M320 48 Q342 190 320 332 Q298 190 320 48 Z" class="lens" />
            <circle :cx="lensGeometry.fLeft" cy="190" r="4" class="focus" />
            <circle :cx="lensGeometry.fRight" cy="190" r="4" class="focus" />
            <text :x="lensGeometry.fLeft" y="212" class="svg-label" text-anchor="middle">F</text>
            <text :x="lensGeometry.fRight" y="212" class="svg-label" text-anchor="middle">F</text>
            <line :x1="lensGeometry.objectX" y1="190" :x2="lensGeometry.objectX" :y2="lensGeometry.objectTop" class="object-arrow" />
            <polygon :points="lensGeometry.objectHead" class="object-head" />
            <text :x="lensGeometry.objectX" y="214" class="svg-label" text-anchor="middle">物体</text>
            <polyline :points="lensGeometry.parallelRay" class="construction-ray" />
            <polyline :points="lensGeometry.centerRay" class="construction-ray faint" />
            <template v-if="lensGeometry.imageX !== null && lensGeometry.imageTop !== null">
              <line :x1="lensGeometry.imageX" y1="190" :x2="lensGeometry.imageX" :y2="lensGeometry.imageTop" :class="['image-arrow', { virtual: !lens.imageReal }]" />
              <text :x="lensGeometry.imageX" y="214" class="svg-label" text-anchor="middle">{{ lens.imageReal ? '实像' : '虚像' }}{{ lensGeometry.clamped ? '（位置超出图框）' : '' }}</text>
            </template>
            <text v-else x="320" y="338" class="svg-label" text-anchor="middle">像在无穷远处</text>
          </svg>
        </div>
        <div class="control-panel">
          <div class="readout-grid">
            <div class="readout"><span>像距 v</span><strong>{{ lens.imageDistance === null ? '∞' : lens.imageDistance.toFixed(1) + ' cm' }}</strong></div>
            <div class="readout"><span>放大率 m</span><strong>{{ lens.magnification === null ? '—' : lens.magnification.toFixed(2) }}</strong></div>
          </div>
          <label class="slider-row">焦距 f：{{ focalLength }} cm<input v-model.number="focalLength" type="range" min="10" max="80" step="1" /></label>
          <label class="slider-row">物距 u：{{ objectDistance }} cm<input v-model.number="objectDistance" type="range" min="10" max="200" step="1" /></label>
          <p class="lab-tip">横向放大率 m = −v/u：负值表示倒立，绝对值大于 1 表示放大。光路为教学示意，成像性质与读数由薄透镜公式计算。</p>
        </div>
      </div>
    </template>
  </div>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import { solveRefraction, solveThinLens } from '@/utils/physics/optics'
import type { SimulationId } from '@/utils/physics/simulation-registry'

const props = defineProps<{ initialPreset?: SimulationId }>()
const mode = ref(props.initialPreset === 'optics-lens' ? 'lens' : 'refraction')
const incidenceDeg = ref(30)
const n1 = ref(1)
const n2 = ref(1.5)
const focalLength = ref(30)
const objectDistance = ref(45)

const refraction = computed(() => solveRefraction({ incidenceDeg: incidenceDeg.value, n1: n1.value, n2: n2.value }))
const lens = computed(() => solveThinLens({ focalLength: focalLength.value, objectDistance: objectDistance.value }))

const incidentRay = computed(() => {
  const rad = incidenceDeg.value * Math.PI / 180
  return {
    x1: 320 - 160 * Math.sin(rad),
    y1: 180 - 160 * Math.cos(rad),
    x2: 320,
    y2: 180,
  }
})
const reflectedRay = computed(() => {
  const rad = refraction.value.reflectedDeg * Math.PI / 180
  return { x2: 320 + 160 * Math.sin(rad), y2: 180 - 160 * Math.cos(rad) }
})
const refractedRay = computed(() => {
  if (refraction.value.refractedDeg === null) return null
  const rad = refraction.value.refractedDeg * Math.PI / 180
  return { x2: 320 + 160 * Math.sin(rad), y2: 180 + 160 * Math.cos(rad) }
})

const lensGeometry = computed(() => {
  const f = focalLength.value
  const u = objectDistance.value
  const scale = Math.min(2, 220 / Math.max(f, u, 1))
  const objectX = 320 - u * scale
  const objectTop = 130
  const rawImageX = lens.value.imageDistance === null ? null : 320 + lens.value.imageDistance * scale
  const clamped = rawImageX !== null && (rawImageX < 40 || rawImageX > 600)
  const imageX = rawImageX === null ? null : Math.max(40, Math.min(600, rawImageX))
  const rawImageTop = lens.value.magnification === null ? null : 190 - 60 * lens.value.magnification
  const imageTop = rawImageTop === null ? null : Math.max(55, Math.min(325, rawImageTop))
  const fLeft = 320 - f * scale
  const fRight = 320 + f * scale
  const objectHead = `${objectX - 7},${objectTop + 10} ${objectX + 7},${objectTop + 10} ${objectX},${objectTop - 2}`
  return {
    objectX, objectTop, objectHead, fLeft, fRight, imageX, imageTop, clamped,
    parallelRay: `${objectX},${objectTop} 320,${objectTop} ${fRight},190`,
    centerRay: imageX !== null && imageTop !== null
      ? `${objectX},${objectTop} 320,190 ${imageX},${imageTop}`
      : `${objectX},${objectTop} 320,190`,
  }
})
</script>

<style scoped lang="scss">
.optics-lab { display: flex; flex-direction: column; gap: 14px; }
.preset-bar { display: flex; flex-wrap: wrap; gap: 8px; }
.preset-btn {
  padding: 7px 14px; border-radius: 8px; border: 1px solid var(--utools-border-primary);
  background: var(--utools-bg-card); color: var(--utools-text-secondary); cursor: pointer;
  &.active { background: var(--utools-primary); border-color: var(--utools-primary); color: var(--utools-text-inverse); }
}
.status-banner {
  padding: 10px 14px; border-radius: 8px; font-size: 14px;
  background: var(--utools-primary-light); color: var(--utools-primary);
  &.total-internal-reflection, &.invalid { background: #fef2f2; color: #c45656; }
  &.virtual, &.at-infinity { background: var(--utools-bg-card); color: var(--utools-text-secondary); }
}
.lab-main { display: grid; grid-template-columns: minmax(0, 1.6fr) minmax(240px, 1fr); gap: 16px; @media (max-width: 900px) { grid-template-columns: 1fr; } }
.canvas-card, .control-panel { background: var(--utools-bg-card); border: 1px solid var(--utools-border-divider); border-radius: 10px; padding: 14px; }
.canvas-card svg { width: 100%; height: auto; display: block; }
.medium-top { fill: var(--utools-bg-primary); }
.medium-bottom { fill: var(--utools-primary-light); }
.interface { stroke: var(--utools-text-secondary); stroke-width: 2; }
.normal { stroke: var(--utools-text-tertiary); stroke-width: 1.5; stroke-dasharray: 5 5; }
.ray { fill: none; stroke-width: 3; }
.incident { stroke: #c07a3a; color: #c07a3a; }
.reflected { stroke: var(--utools-primary); color: var(--utools-primary); opacity: 0.75; &.strong { opacity: 1; stroke-width: 4; } }
.refracted { stroke: var(--utools-primary); color: var(--utools-primary); }
.hit-point, .focus { fill: var(--utools-primary); }
.medium-label, .axis-label, .svg-label { font-size: 13px; fill: var(--utools-text-secondary); }
.critical { fill: #c45656; }
.readout-grid { display: grid; grid-template-columns: repeat(2, 1fr); gap: 8px; margin-bottom: 14px; }
.readout { background: var(--utools-bg-primary); border-radius: 8px; padding: 10px; display: flex; flex-direction: column; gap: 4px; span { font-size: 12px; color: var(--utools-text-secondary); } }
.slider-row { display: flex; flex-direction: column; gap: 4px; margin-bottom: 10px; font-size: 13px; color: var(--utools-text-primary); }
.lab-tip { font-size: 12px; line-height: 1.6; color: var(--utools-text-secondary); margin-top: 12px; }
.principal-axis { stroke: var(--utools-text-tertiary); stroke-width: 1.5; }
.lens { fill: var(--utools-primary-light); stroke: var(--utools-primary); stroke-width: 2; }
.object-arrow { stroke: var(--utools-text-primary); stroke-width: 4; }
.object-head { fill: var(--utools-text-primary); }
.image-arrow { stroke: var(--utools-primary); stroke-width: 3; stroke-dasharray: 4 3; &.virtual { stroke-dasharray: 2 4; } }
.construction-ray { fill: none; stroke: #c07a3a; stroke-width: 1.8; &.faint { stroke: var(--utools-primary); opacity: 0.75; } }
</style>
