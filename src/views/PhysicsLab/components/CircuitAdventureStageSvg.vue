<template>
  <div class="adventure-stage" data-testid="adv-stage">
    <div class="stage-status" :class="{ live: stageLive }" aria-live="polite">
      <strong>{{ statusText }}</strong>
      <span>干路电流 {{ currents.main.toFixed(2) }} A</span>
      <span v-if="targetCurrent !== undefined">目标 {{ targetCurrent.toFixed(2) }} A</span>
    </div>

    <svg class="stage-svg" viewBox="0 0 640 300" role="img" :aria-label="`${statusText}，干路电流 ${currents.main.toFixed(2)} A`">
      <rect class="canvas-bg" x="8" y="8" width="624" height="284" rx="20" />

      <path :class="['wire', { live: stageLive }]" d="M110 68 H205 M275 68 H515 M550 68 V230 M110 230 V68 M110 230 H515" />

      <g v-if="preset === 'parallel'" :class="['branch-wires', { live: stageLive }]">
        <path :class="['wire', { live: stageLive }]" d="M360 68 V122 H465 M405 122 V230 M465 122 V68" />
        <path :class="['wire', { live: stageLive }]" d="M405 122 H465 M465 176 H550" />
      </g>

      <g class="battery" aria-label="电源">
        <line x1="94" y1="142" x2="126" y2="142" class="battery-long" />
        <line x1="102" y1="162" x2="118" y2="162" class="battery-short" />
        <line x1="110" y1="68" x2="110" y2="142" class="wire live-always" />
        <line x1="110" y1="162" x2="110" y2="230" class="wire live-always" />
        <text x="126" y="135" class="symbol-label">+</text>
        <text x="122" y="171" class="symbol-label">−</text>
        <text x="62" y="198" class="component-label">{{ voltage }} V</text>
      </g>

      <g class="switch-visual" :class="{ closed: switchClosed }">
        <circle cx="205" cy="68" r="6" class="terminal" />
        <circle cx="275" cy="68" r="6" class="terminal" />
        <line x1="205" y1="68" :x2="switchClosed ? 275 : 264" :y2="switchClosed ? 68 : 40" class="switch-arm" />
        <text x="224" y="102" class="component-label">{{ switchClosed ? '闭合' : '断开' }}</text>
      </g>

      <g v-if="preset === 'broken'" class="broken-mark">
        <circle cx="390" cy="68" r="22" class="cut-circle" />
        <text x="380" y="76" class="cut-text">×</text>
        <text x="356" y="118" class="component-label">线路断开</text>
      </g>

      <template v-if="preset === 'lamp'">
        <g class="lamp" :class="{ on: stageLive }">
          <circle cx="532" cy="149" r="31" class="lamp-glow" />
          <circle cx="532" cy="149" r="22" class="lamp-body" />
          <path d="M519 136 L545 162 M545 136 L519 162" class="filament" />
          <text x="562" y="154" class="component-label">灯泡</text>
        </g>
        <path :class="['wire', { live: stageLive }]" d="M532 68 V127 M532 171 V230" />
      </template>

      <g v-else-if="preset === 'resistor'" class="resistor">
        <path :class="['wire', { live: stageLive }]" d="M532 68 V114 M532 186 V230" />
        <rect x="516" y="114" width="32" height="72" rx="6" class="resistor-box" />
        <text x="558" y="154" class="component-label">{{ resistance }} Ω</text>
      </g>

      <g v-else-if="preset === 'broken'" class="lamp on-stage" :class="{ on: false }">
        <path :class="['wire', { live: false }]" d="M532 68 V130 M532 174 V230" />
        <circle cx="532" cy="152" r="21" class="lamp-body" />
        <path d="M519 139 L545 165 M545 139 L519 165" class="filament" />
      </g>

      <g v-else-if="preset === 'series'" class="series-lamps">
        <g class="lamp" :class="{ on: seriesLive }">
          <circle cx="532" cy="112" r="20" class="lamp-glow" />
          <circle cx="532" cy="112" r="15" class="lamp-body" />
          <path d="M522 102 L542 122 M542 102 L522 122" class="filament" />
          <text x="560" y="116" class="component-label">L₁</text>
        </g>
        <g class="lamp" :class="{ on: seriesLive }">
          <circle cx="532" cy="202" r="20" class="lamp-glow" />
          <circle cx="532" cy="202" r="15" class="lamp-body" />
          <path d="M522 192 L542 212 M542 192 L522 212" class="filament" />
          <text x="560" y="206" class="component-label">L₂</text>
        </g>
      </g>

      <g v-else class="parallel-lamps">
        <g class="lamp" :class="{ on: parallelLive }">
          <circle cx="370" cy="175" r="20" class="lamp-glow" />
          <circle cx="370" cy="175" r="15" class="lamp-body" />
          <text x="325" y="180" class="component-label">L₁</text>
        </g>
        <g class="lamp" :class="{ on: parallelLive }">
          <circle cx="495" cy="175" r="20" class="lamp-glow" />
          <circle cx="495" cy="175" r="15" class="lamp-body" />
          <text x="510" y="180" class="component-label">L₂</text>
        </g>
      </g>

      <g class="meter" :class="{ active: currents.main > 0 }">
        <circle cx="388" cy="250" r="23" class="meter-circle" />
        <text x="380" y="256" class="meter-label">A</text>
        <text x="418" y="255" class="component-label">{{ currents.main.toFixed(2) }} A</text>
      </g>

      <g v-if="celebrateKey" :key="celebrateKey" class="celebrate-mark" aria-hidden="true">
        <text x="430" y="46" class="celebrate-text">✓</text>
      </g>
    </svg>

    <button
      type="button"
      class="stage-switch-button"
      data-testid="adv-stage-switch"
      :aria-label="switchClosed ? '断开开关' : '闭合开关'"
      title="点击切换开关"
      @click="$emit('toggle-switch')"
    >{{ switchClosed ? '断开开关' : '闭合开关' }}</button>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { calculateStageCurrents, type CircuitStagePreset } from '@/utils/physics/science-adventure-shared'

const props = withDefaults(defineProps<{
  preset: CircuitStagePreset
  voltage: number
  resistance: number
  switchClosed: boolean
  targetCurrent?: number
  celebrateKey?: number
}>(), {
  celebrateKey: 0,
})

defineEmits<{ 'toggle-switch': [] }>()

const currents = computed(() => calculateStageCurrents(props.preset, props.voltage, props.resistance, props.switchClosed))
const stageLive = computed(() => props.preset !== 'broken' && currents.value.main > 0)
const seriesLive = computed(() => props.preset === 'series' && currents.value.main > 0)
const parallelLive = computed(() => props.preset === 'parallel' && currents.value.main > 0)
const statusText = computed(() => {
  if (props.preset === 'broken') return '线路存在断点'
  return stageLive.value ? '回路导通' : '开关断开'
})
</script>

<style scoped lang="scss">
.adventure-stage {
  position: relative;
  border: 1px solid var(--utools-border-primary);
  border-radius: 12px;
  background: var(--utools-bg-card);
  padding: 14px 14px 10px;
  box-sizing: border-box;
}
.stage-status { display: flex; flex-wrap: wrap; align-items: center; gap: 10px 18px; color: var(--utools-text-secondary); font-size: 13px; }
.stage-status strong { color: var(--utools-text-primary); font-size: 15px; }
.stage-status.live strong { color: var(--utools-primary); }
.stage-svg { display: block; width: 100%; height: auto; margin-top: 6px; }
.canvas-bg { fill: var(--utools-bg-page, var(--utools-bg-card)); stroke: var(--utools-border-primary); }
.wire { fill: none; stroke: var(--utools-text-secondary); stroke-width: 4; stroke-linecap: round; stroke-linejoin: round; }
.wire.live { stroke: var(--utools-primary); }
.live-always { stroke: var(--utools-text-secondary); stroke-width: 3; }
.battery-long, .battery-short { stroke: var(--utools-text-primary); stroke-linecap: round; }
.battery-long { stroke-width: 5; }
.battery-short { stroke-width: 9; }
.symbol-label, .component-label { fill: var(--utools-text-primary); font-size: 16px; }
.terminal { fill: var(--utools-bg-card); stroke: var(--utools-text-primary); stroke-width: 3; }
.switch-arm { stroke: var(--utools-primary); stroke-width: 5; stroke-linecap: round; }
.cut-circle { fill: none; stroke: var(--el-color-danger); stroke-width: 4; }
.cut-text { fill: var(--el-color-danger); font-size: 32px; font-weight: 700; }
.lamp-body { fill: var(--utools-bg-card); stroke: var(--utools-text-secondary); stroke-width: 3; }
.lamp-glow { fill: var(--utools-primary); opacity: 0.06; }
.lamp.on .lamp-body { stroke: var(--utools-primary); fill: var(--utools-primary-bg, var(--utools-bg-card)); }
.lamp.on .lamp-glow { opacity: 0.22; }
.filament { stroke: var(--utools-text-primary); stroke-width: 2; fill: none; }
.resistor-box { fill: var(--utools-bg-card); stroke: var(--utools-primary); stroke-width: 4; }
.meter-circle { fill: var(--utools-bg-card); stroke: var(--utools-border-primary); stroke-width: 3; }
.meter.active .meter-circle { stroke: var(--utools-primary); }
.meter-label { fill: var(--utools-text-primary); font-size: 17px; font-weight: 700; }
.celebrate-text { fill: var(--utools-primary); font-size: 34px; font-weight: 700; }
.stage-switch-button {
  position: absolute;
  left: 30%;
  top: 20%;
  min-width: 86px;
  min-height: 38px;
  border: 1px dashed var(--utools-primary);
  border-radius: 8px;
  background: color-mix(in srgb, var(--utools-bg-card) 86%, transparent);
  color: var(--utools-primary);
  font-size: 12px;
  cursor: pointer;
}
.stage-switch-button:focus-visible { outline: 3px solid var(--utools-primary); outline-offset: 2px; }
@media (max-width: 560px) {
  .adventure-stage { padding: 10px; }
  .stage-switch-button { left: 26%; min-width: 70px; font-size: 11px; }
}
</style>
