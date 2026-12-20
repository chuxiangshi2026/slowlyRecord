<template>
  <div class="magnetism-lab" data-testid="magnetism-lab">
    <div class="preset-bar">
      <button :class="['preset-btn', { active: mode === 'bar' }]" data-testid="magnetism-mode-bar" @click="mode = 'bar'">条形磁铁</button>
      <button :class="['preset-btn', { active: mode === 'coil' }]" data-testid="magnetism-mode-coil" @click="mode = 'coil'">通电螺线管</button>
    </div>

    <template v-if="mode === 'bar'">
      <div class="status-banner" data-testid="magnetism-status">外部磁感线由 {{ bar.leftPole }} 极指向 {{ bar.rightPole }} 极；小磁针 N 极沿该点磁场方向。</div>
      <div class="lab-main">
        <div class="canvas-card">
          <svg viewBox="0 0 640 360" role="img" aria-label="条形磁铁与磁感线">
            <defs>
              <marker id="magnet-arrow" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="5" markerHeight="5" orient="auto">
                <path d="M 0 0 L 10 5 L 0 10 z" fill="context-stroke" />
              </marker>
            </defs>
            <g v-for="(d, i) in fieldLines" :key="i">
              <path :d="d" class="field-line" marker-end="url(#magnet-arrow)" />
            </g>
            <rect x="220" y="155" width="100" height="70" :class="['pole-left', { reversed: bar.leftPole === 'S' }]" />
            <rect x="320" y="155" width="100" height="70" :class="['pole-right', { reversed: bar.rightPole === 'N' }]" />
            <text x="270" y="198" class="pole-text" text-anchor="middle">{{ bar.leftPole }}</text>
            <text x="370" y="198" class="pole-text" text-anchor="middle">{{ bar.rightPole }}</text>
            <g :transform="`rotate(${bar.compassAngleDeg} 540 190)`">
              <circle cx="540" cy="190" r="42" class="compass" />
              <path d="M540 190 L580 184 L580 196 Z" class="needle-n" />
              <path d="M540 190 L500 184 L500 196 Z" class="needle-s" />
            </g>
            <text x="540" y="252" class="svg-label" text-anchor="middle">小磁针 N →</text>
          </svg>
        </div>
        <div class="control-panel">
          <div class="readout-grid single">
            <div class="readout"><span>磁场方向</span><strong>外部 {{ bar.leftPole }} → {{ bar.rightPole }}</strong></div>
          </div>
          <button class="toggle-btn" data-testid="reverse-magnet" @click="reverse = !reverse">对调 N / S 磁极</button>
          <p class="lab-tip">磁感线是描述磁场的假想曲线，外部由 N 极出发回到 S 极，磁感线不会相交；磁场越密表示越强。</p>
        </div>
      </div>
    </template>

    <template v-else>
      <div class="status-banner" :class="solenoid.status" data-testid="magnetism-status">{{ solenoid.message }}</div>
      <div class="lab-main">
        <div class="canvas-card">
          <svg viewBox="0 0 640 360" role="img" aria-label="通电螺线管实验">
            <defs>
              <marker id="coil-arrow" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="5" markerHeight="5" orient="auto">
                <path d="M 0 0 L 10 5 L 0 10 z" fill="currentColor" />
              </marker>
            </defs>
            <line v-if="solenoid.fieldDirection" :x1="solenoid.fieldDirection === 'right' ? 180 : 460" y1="72" :x2="solenoid.fieldDirection === 'right' ? 460 : 180" y2="72" class="field-direction" marker-end="url(#coil-arrow)" />
            <text x="320" y="48" class="svg-label" text-anchor="middle">内部磁场方向</text>
            <rect v-if="ironCore" x="190" y="150" width="260" height="80" class="iron-core" />
            <rect v-else x="190" y="150" width="260" height="80" class="air-core" />
            <g v-for="i in 12" :key="i">
              <ellipse :cx="210 + i * 20" cy="190" rx="9" ry="62" class="coil-loop" />
            </g>
            <line x1="150" y1="285" x2="490" y2="285" class="wire" />
            <text x="190" y="198" :class="['pole-label', 'left']" text-anchor="end">{{ solenoid.leftPole ?? '—' }}</text>
            <text x="450" y="198" :class="['pole-label', 'right']">{{ solenoid.rightPole ?? '—' }}</text>
            <text x="320" y="330" class="svg-label" text-anchor="middle">{{ ironCore ? '铁芯' : '空心' }} · 电流 {{ current.toFixed(1) }} A</text>
          </svg>
        </div>
        <div class="control-panel">
          <div class="readout-grid single">
            <div class="readout"><span>磁感应强度 B</span><strong data-testid="magnetic-field-value">{{ fieldDisplay }}</strong></div>
          </div>
          <label class="slider-row">匝数 N：{{ turns }}<input v-model.number="turns" type="range" min="20" max="200" step="10" /></label>
          <label class="slider-row">电流 I：{{ current.toFixed(1) }} A（管长 {{ lengthM }} m）<input v-model.number="current" type="range" min="-5" max="5" step="0.5" /></label>
          <div class="inline-actions">
            <button class="toggle-btn" data-testid="reverse-current" @click="reverseCurrent">反转电流</button>
            <button :class="['toggle-btn', { active: ironCore }]" @click="ironCore = !ironCore">{{ ironCore ? '移出铁芯' : '插入铁芯' }}</button>
          </div>
          <p class="lab-tip">长直螺线管内部近似 B = μ₀μᵣnI，n = N/L。负电流仅用于表示反向电流；铁芯按相对磁导率 200 的简化模型估算。</p>
        </div>
      </div>
    </template>
  </div>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import { getBarMagnetModel, solveSolenoid } from '@/utils/physics/magnetism'
import type { SimulationId } from '@/utils/physics/simulation-registry'

const props = defineProps<{ initialPreset?: SimulationId }>()
const mode = ref(props.initialPreset === 'magnetism-electromagnet' ? 'coil' : 'bar')
const reverse = ref(false)
const turns = ref(100)
const lengthM = ref(1)
const current = ref(2)
const ironCore = ref(false)

const bar = computed(() => getBarMagnetModel(reverse.value))
const solenoid = computed(() => solveSolenoid({
  turns: turns.value,
  lengthM: lengthM.value,
  current: current.value,
  relativePermeability: ironCore.value ? 200 : 1,
}))
const fieldDisplay = computed(() => {
  const b = solenoid.value.fieldTesla
  if (b === 0) return '0 T'
  if (b < 1e-3) return `${(b * 1e6).toFixed(1)} μT`
  return `${(b * 1e3).toFixed(2)} mT`
})
const fieldLines = computed(() => {
  const top = 'M420 170 C520 40 120 40 220 170'
  const bottom = 'M420 210 C520 330 120 330 220 210'
  const topReverse = 'M220 170 C120 40 520 40 420 170'
  const bottomReverse = 'M220 210 C120 330 520 330 420 210'
  return reverse.value ? [topReverse, bottomReverse] : [top, bottom]
})

function reverseCurrent() {
  current.value = current.value > 0 ? -Math.abs(current.value) : Math.abs(current.value || 2)
}
</script>

<style scoped lang="scss">
.magnetism-lab { display: flex; flex-direction: column; gap: 14px; }
.preset-bar, .inline-actions { display: flex; flex-wrap: wrap; gap: 8px; }
.preset-btn, .toggle-btn {
  padding: 7px 14px; border-radius: 8px; border: 1px solid var(--utools-border-primary);
  background: var(--utools-bg-card); color: var(--utools-text-secondary); cursor: pointer;
  &.active { background: var(--utools-primary); border-color: var(--utools-primary); color: var(--utools-text-inverse); }
}
.status-banner {
  padding: 10px 14px; border-radius: 8px; font-size: 14px;
  background: var(--utools-primary-light); color: var(--utools-primary);
  &.off, &.invalid { background: var(--utools-bg-card); color: var(--utools-text-secondary); }
}
.lab-main { display: grid; grid-template-columns: minmax(0, 1.6fr) minmax(240px, 1fr); gap: 16px; @media (max-width: 900px) { grid-template-columns: 1fr; } }
.canvas-card, .control-panel { background: var(--utools-bg-card); border: 1px solid var(--utools-border-divider); border-radius: 10px; padding: 14px; }
.canvas-card svg { width: 100%; height: auto; display: block; }
.field-line { fill: none; stroke: var(--utools-primary); stroke-width: 2; }
.pole-left, .pole-right { fill: var(--utools-primary); &.reversed { fill: #b65c5c; } }
.pole-text { font-size: 24px; font-weight: bold; fill: #fff; }
.compass { fill: var(--utools-bg-primary); stroke: var(--utools-border-primary); }
.needle-n { fill: #b65c5c; }
.needle-s { fill: var(--utools-text-secondary); }
.svg-label { font-size: 13px; fill: var(--utools-text-secondary); }
.readout-grid.single { margin-bottom: 14px; }
.readout { background: var(--utools-bg-primary); border-radius: 8px; padding: 10px; display: flex; flex-direction: column; gap: 4px; span { font-size: 12px; color: var(--utools-text-secondary); } }
.lab-tip { font-size: 12px; line-height: 1.6; color: var(--utools-text-secondary); margin-top: 12px; }
.field-direction { stroke: var(--utools-primary); color: var(--utools-primary); stroke-width: 4; }
.iron-core { fill: var(--utools-text-tertiary); opacity: 0.45; }
.air-core { fill: var(--utools-bg-primary); stroke: var(--utools-border-divider); }
.coil-loop { fill: none; stroke: #b77a3b; stroke-width: 3; }
.wire { stroke: var(--utools-text-secondary); stroke-width: 2; }
.pole-label { font-size: 24px; font-weight: bold; fill: var(--utools-primary); }
.slider-row { display: flex; flex-direction: column; gap: 4px; margin-bottom: 10px; font-size: 13px; color: var(--utools-text-primary); }
</style>
