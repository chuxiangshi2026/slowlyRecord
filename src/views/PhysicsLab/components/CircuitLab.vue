<template>
  <div class="circuit-lab">
    <div class="preset-bar">
      <button
        v-for="p in presets"
        :key="p.id"
        :class="['preset-btn', { active: preset === p.id }]"
        @click="setPreset(p.id)"
      >
        {{ p.label }}
      </button>
    </div>

    <div class="status-banner" :class="solution.status">
      {{ solution.message }}
    </div>

    <div class="lab-main">
      <div class="canvas-card">
        <svg class="circuit-svg" viewBox="0 0 640 360" role="img" :aria-label="`${presetLabel}电路图`">
          <!-- 导线 -->
          <path :class="['wire', { live: isLive('w1') }]" d="M80 280 L80 80 L180 80" />
          <path :class="['wire', { live: isLive('w2') }]" d="M220 80 L300 80" />
          <path :class="['wire', { live: isLive('w3') }]" d="M340 80 L460 80" />
          <path :class="['wire', { live: isLive('w4') }]" d="M460 80 L560 80 L560 140" />
          <path :class="['wire', { live: isLive('w5') }]" d="M560 200 L560 280 L460 280" />
          <path :class="['wire', { live: isLive('w6') }]" d="M420 280 L340 280 L340 220" />
          <path :class="['wire', { live: isLive('w7') }]" d="M340 140 L340 80" />
          <path :class="['wire', { live: isLive('w8') }]" d="M460 200 L460 280" />
          <path :class="['wire', { live: isLive('w9') }]" d="M560 200 L560 280" />
          <path :class="['wire', { live: isLive('w10') }]" d="M300 280 L300 220" />
          <path :class="['wire', { live: isLive('w11') }]" d="M80 280 L300 280" />
          <path :class="['wire', { live: isLive('w12') }]" d="M460 200 L560 200" />
          <path :class="['wire', { live: isLive('w13') }]" d="M460 140 L460 80" />

          <!-- 电源 -->
          <g class="component battery">
            <line x1="60" y1="240" x2="100" y2="240" class="plate long" />
            <line x1="70" y1="260" x2="90" y2="260" class="plate short" />
            <text x="36" y="236" class="comp-label">+</text>
            <text x="36" y="266" class="comp-label">−</text>
            <text x="80" y="315" class="comp-name">电源 {{ voltage }}V</text>
          </g>

          <!-- 主开关 -->
          <g v-if="hasMainSwitch" class="component" @click="switchClosed = !switchClosed">
            <circle cx="190" cy="80" r="4" class="node" />
            <circle cx="210" cy="80" r="4" class="node" />
            <line x1="190" y1="80" x2="210" :y2="switchClosed ? 80 : 62" class="switch-arm" />
            <text x="200" y="50" class="comp-name">{{ switchClosed ? '闭合' : '断开' }}（点击）</text>
          </g>

          <!-- 电流表 -->
          <g v-if="preset === 'circuit-ohm'" class="component">
            <circle cx="320" cy="80" r="22" class="meter-circle" />
            <text x="320" y="86" class="meter-text">A</text>
            <text x="320" y="50" class="comp-name">电流表</text>
          </g>

          <!-- 短接开关/导线 -->
          <g v-if="preset === 'circuit-short'" class="component" @click="switchClosed = !switchClosed">
            <circle cx="330" cy="280" r="4" class="node" />
            <circle cx="350" cy="280" r="4" class="node" />
            <line x1="330" y1="280" x2="350" :y2="switchClosed ? 280 : 260" class="switch-arm" />
            <text x="340" y="322" class="comp-name">{{ switchClosed ? '短接中' : '已断开' }}（点击）</text>
          </g>

          <!-- 右侧支路 1：灯泡/电阻 -->
          <g class="component">
            <template v-if="preset === 'circuit-series' || preset === 'circuit-short'">
              <circle cx="560" cy="160" r="22" class="lamp-glow" :style="{ opacity: lampBrightness(lamp1) }" />
              <circle cx="560" cy="160" r="16" class="lamp-body" />
              <line x1="550" y1="150" x2="570" y2="170" class="filament" />
              <line x1="570" y1="150" x2="550" y2="170" class="filament" />
              <text x="600" y="156" class="comp-name">L₁</text>
            </template>
            <template v-else>
              <rect x="544" y="140" width="32" height="60" class="resistor-box" />
              <text x="600" y="166" class="comp-name">R₁</text>
            </template>
            <text x="600" y="176" class="comp-sub">{{ r1 }}Ω · {{ fmt(readingOf(lamp1)?.current) }}A</text>
          </g>

          <!-- 右侧支路 2 / 并联支路 -->
          <g v-if="preset === 'circuit-series' || preset === 'circuit-short' || preset === 'circuit-parallel'" class="component">
            <template v-if="preset === 'circuit-series' || preset === 'circuit-short'">
              <circle cx="460" cy="240" r="22" class="lamp-glow" :style="{ opacity: lampBrightness(lamp2) }" />
              <circle cx="460" cy="240" r="16" class="lamp-body" />
              <line x1="450" y1="230" x2="470" y2="250" class="filament" />
              <line x1="470" y1="230" x2="450" y2="250" class="filament" />
              <text x="496" y="236" class="comp-name">L₂</text>
              <text x="496" y="256" class="comp-sub">{{ r2 }}Ω</text>
            </template>
            <template v-else>
              <rect x="444" y="210" width="32" height="60" class="resistor-box" />
              <text x="496" y="236" class="comp-name">R₂</text>
              <text x="496" y="256" class="comp-sub">{{ r2 }}Ω</text>
            </template>
          </g>

          <!-- 电压表 -->
          <g v-if="preset === 'circuit-ohm'" class="component">
            <circle cx="340" cy="180" r="22" class="meter-circle" />
            <text x="340" y="186" class="meter-text">V</text>
            <text x="340" y="218" class="comp-sub">{{ fmt(readingOf('vm')?.voltage) }}V</text>
          </g>

          <text v-if="preset === 'circuit-short'" x="480" y="330" class="hint-text">点击短接开关，观察短路与正常串联的区别</text>
          <text v-else-if="preset === 'circuit-switch'" x="480" y="330" class="hint-text">点击主开关，控制灯泡亮灭</text>
          <text v-else x="480" y="330" class="hint-text">调节电压与电阻，观察电表读数变化</text>
        </svg>
      </div>

      <div class="control-panel">
        <div class="readout-grid">
          <div class="readout">
            <span class="r-label">电源电压</span>
            <strong>{{ solution.totalVoltage.toFixed(1) }} V</strong>
          </div>
          <div class="readout">
            <span class="r-label">总电流</span>
            <strong>{{ fmt(solution.totalCurrent) }} A</strong>
          </div>
          <div class="readout">
            <span class="r-label">总电阻</span>
            <strong>{{ solution.status === 'ok' ? `${solution.totalResistance.toFixed(2)} Ω` : '—' }}</strong>
          </div>
        </div>

        <div class="slider-row">
          <label>电源电压：{{ voltage }} V</label>
          <input v-model.number="voltage" type="range" min="2" max="24" step="1" />
        </div>
        <div class="slider-row">
          <label>{{ preset === 'circuit-ohm' ? '待测电阻' : '电阻 / 灯泡 L₁' }}：{{ r1 }} Ω</label>
          <input v-model.number="r1" type="range" min="2" max="50" step="1" />
        </div>
        <div v-if="preset === 'circuit-series' || preset === 'circuit-parallel' || preset === 'circuit-short'" class="slider-row">
          <label>电阻 / 灯泡 L₂：{{ r2 }} Ω</label>
          <input v-model.number="r2" type="range" min="2" max="50" step="1" />
        </div>

        <button v-if="hasMainSwitch" class="toggle-btn" @click="switchClosed = !switchClosed">
          {{ switchClosed ? '断开开关' : '闭合开关' }}
        </button>
        <button v-if="preset === 'circuit-short'" class="toggle-btn warn" @click="switchClosed = !switchClosed">
          {{ switchClosed ? '断开短路线' : '闭合短路线（电源短路）' }}
        </button>

        <p class="lab-tip">{{ presetTip }}</p>
      </div>
    </div>

    <div class="table-wrap">
      <table class="reading-table">
        <thead>
          <tr><th>元件</th><th>类型</th><th>电流 (A)</th><th>电压 (V)</th><th>功率 / 状态</th></tr>
        </thead>
        <tbody>
          <tr v-for="c in solutionComponents" :key="c.id">
            <td>{{ c.id }}</td>
            <td>{{ typeNames[c.type] }}</td>
            <td>{{ c.type === 'voltmeter' ? '0（开路）' : fmt(readingOf(c.id)?.current) }}</td>
            <td>{{ fmt(readingOf(c.id)?.voltage) }}</td>
            <td>
              <template v-if="c.type === 'lamp'">
                {{ fmt(readingOf(c.id)?.power) }} W（亮度 {{ Math.round((readingOf(c.id)?.brightness ?? 0) * 100) }}%）
              </template>
              <template v-else-if="c.type === 'battery'">输出 {{ fmt(readingOf(c.id)?.current) }} A</template>
              <template v-else-if="c.type === 'switch'">{{ c.closed ? '闭合' : '断开' }}</template>
              <template v-else>{{ fmt(readingOf(c.id)?.power) }} W</template>
            </td>
          </tr>
        </tbody>
      </table>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import { solveCircuit } from '@/utils/physics/circuit-solver'
import type { CircuitComponent } from '@/utils/physics/circuit-types'
import type { ElectricSimulationId, SimulationId } from '@/utils/physics/simulation-registry'

const props = defineProps<{
  initialPreset?: SimulationId
}>()

const presets: Array<{ id: ElectricSimulationId; label: string }> = [
  { id: 'circuit-series', label: '串联电路' },
  { id: 'circuit-parallel', label: '并联电路' },
  { id: 'circuit-switch', label: '开关控制' },
  { id: 'circuit-short', label: '短路演示' },
  { id: 'circuit-ohm', label: '欧姆定律 / 电表' },
]
type ElectricPreset = (typeof presets)[number]['id']

const initialElectricPreset = presets.find((p) => p.id === props.initialPreset)?.id
const preset = ref<ElectricPreset>(initialElectricPreset ?? 'circuit-series')
const voltage = ref(12)
const r1 = ref(10)
const r2 = ref(20)
const switchClosed = ref(true)

const typeNames: Record<string, string> = {
  battery: '电源',
  resistor: '电阻',
  lamp: '灯泡',
  switch: '开关',
  wire: '导线',
  ammeter: '电流表',
  voltmeter: '电压表',
}

const tips: Record<ElectricPreset, string> = {
  'circuit-series': '串联电路中电流处处相等，总电压等于各灯泡电压之和，总电阻为各电阻之和。试着只改变 L₂ 阻值，观察 L₁ 亮度如何变化。',
  'circuit-parallel': '并联电路各支路两端电压相等，干路电流等于各支路电流之和；总电阻小于任一支路电阻。',
  'circuit-switch': '串联电路中开关控制整个回路；开关断开时电流为 0，灯泡熄灭。',
  'circuit-short': '电源两极被理想导线直接连通时发生电源短路，电流过大；断开短路线后恢复为正常串联电路。',
  'circuit-ohm': '欧姆定律 I=U/R：电流表串联测电流，电压表并联测电阻两端电压。拖动电压或电阻滑块验证正比/反比关系。',
}
const presetTip = computed(() => tips[preset.value])
const presetLabel = computed(() => presets.find((p) => p.id === preset.value)?.label ?? '电路')

const hasMainSwitch = computed(() => preset.value === 'circuit-series' || preset.value === 'circuit-parallel' || preset.value === 'circuit-switch')
const lamp1 = computed(() => (preset.value === 'circuit-ohm' ? 'r1' : 'lamp1'))
const lamp2 = computed(() => (preset.value === 'circuit-ohm' ? 'r2' : 'lamp2'))

function setPreset(id: ElectricPreset) {
  preset.value = id
  switchClosed.value = true
}

const solutionComponents = computed<CircuitComponent[]>(() => {
  const bat = { id: 'bat', type: 'battery' as const, from: 'A', to: 'GND', voltage: voltage.value }
  const sw = { id: 'sw', type: 'switch' as const, from: 'A', to: 'B', closed: switchClosed.value }
  switch (preset.value) {
    case 'circuit-series':
      return [
        bat, sw,
        { id: 'lamp1', type: 'lamp', from: 'B', to: 'C', resistance: r1.value },
        { id: 'lamp2', type: 'lamp', from: 'C', to: 'GND', resistance: r2.value },
      ]
    case 'circuit-parallel':
      return [
        bat, sw,
        { id: 'lamp1', type: 'lamp', from: 'B', to: 'GND', resistance: r1.value },
        { id: 'lamp2', type: 'lamp', from: 'B', to: 'GND', resistance: r2.value },
      ]
    case 'circuit-short':
      return [
        bat,
        { id: 'lamp1', type: 'lamp', from: 'A', to: 'B', resistance: r1.value },
        { id: 'lamp2', type: 'lamp', from: 'B', to: 'GND', resistance: r2.value },
        { id: 'sw', type: 'switch', from: 'A', to: 'GND', closed: switchClosed.value },
      ]
    case 'circuit-ohm':
      return [
        bat,
        { id: 'am', type: 'ammeter', from: 'A', to: 'B' },
        { id: 'r1', type: 'resistor', from: 'B', to: 'GND', resistance: r1.value },
        { id: 'vm', type: 'voltmeter', from: 'B', to: 'GND' },
      ]
    case 'circuit-switch':
    default:
      return [
        bat, sw,
        { id: 'lamp1', type: 'lamp', from: 'B', to: 'GND', resistance: r1.value },
      ]
  }
})

const solution = computed(() => solveCircuit(solutionComponents.value))
function readingOf(id: string) {
  return solution.value.readings[id]
}
function fmt(n?: number): string {
  return (n ?? 0).toFixed(2)
}
function lampBrightness(id: string): number {
  return Math.max(0.08, readingOf(id)?.brightness ?? 0)
}
function isLive(id: string): boolean {
  return Math.abs(readingOf(id)?.current ?? 0) > 0.001 || solution.value.status === 'ok'
}
</script>

<style scoped lang="scss">
.circuit-lab {
  display: flex;
  flex-direction: column;
  gap: 14px;
}
.preset-bar {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}
.preset-btn {
  padding: 7px 14px;
  border-radius: 8px;
  border: 1px solid var(--utools-border-primary);
  background: var(--utools-bg-card);
  color: var(--utools-text-secondary);
  cursor: pointer;
  &.active {
    background: var(--utools-primary);
    border-color: var(--utools-primary);
    color: var(--utools-text-inverse);
  }
}
.status-banner {
  padding: 10px 14px;
  border-radius: 8px;
  font-size: 14px;
  background: var(--utools-primary-light);
  color: var(--utools-primary);
  &.short { background: #fef2f2; color: #c45656; }
  &.open { background: var(--utools-bg-card); color: var(--utools-text-secondary); }
  &.unsolvable, &.invalid { background: #fef2f2; color: #c45656; }
}
.lab-main {
  display: grid;
  grid-template-columns: minmax(0, 1.6fr) minmax(240px, 1fr);
  gap: 16px;
  @media (max-width: 900px) { grid-template-columns: 1fr; }
}
.canvas-card, .control-panel {
  background: var(--utools-bg-card);
  border: 1px solid var(--utools-border-divider);
  border-radius: 10px;
  padding: 14px;
}
.circuit-svg { width: 100%; height: auto; display: block; }
.wire {
  fill: none;
  stroke: var(--utools-border-primary);
  stroke-width: 3;
  &.live {
    stroke: var(--utools-primary);
    stroke-dasharray: 8 5;
    animation: current-flow 0.8s linear infinite;
  }
}
@keyframes current-flow { to { stroke-dashoffset: -13; } }
.component { cursor: default; }
.switch-arm { stroke: var(--utools-primary); stroke-width: 4; stroke-linecap: round; cursor: pointer; }
.node { fill: var(--utools-primary); }
.plate { stroke: var(--utools-text-primary); stroke-width: 4; }
.plate.long { stroke-width: 3; }
.plate.short { stroke-width: 7; }
.comp-label { font-size: 18px; fill: var(--utools-text-primary); font-weight: bold; }
.comp-name { font-size: 13px; fill: var(--utools-text-primary); text-anchor: middle; }
.comp-sub { font-size: 11px; fill: var(--utools-text-secondary); text-anchor: middle; }
.lamp-body { fill: var(--utools-bg-input); stroke: var(--utools-text-secondary); stroke-width: 2; }
.lamp-glow { fill: #f7c948; transition: opacity 0.2s; }
.filament { stroke: var(--utools-text-secondary); stroke-width: 1.5; }
.resistor-box { fill: var(--utools-primary-light); stroke: var(--utools-primary); stroke-width: 2; }
.meter-circle { fill: var(--utools-bg-input); stroke: var(--utools-primary); stroke-width: 2; }
.meter-text { font-size: 18px; font-weight: bold; fill: var(--utools-primary); text-anchor: middle; }
.hint-text { font-size: 12px; fill: var(--utools-text-tertiary); text-anchor: middle; }
.readout-grid {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 8px;
  margin-bottom: 14px;
}
.readout {
  background: var(--utools-bg-primary);
  border-radius: 8px;
  padding: 10px;
  display: flex;
  flex-direction: column;
  gap: 4px;
}
.r-label { font-size: 12px; color: var(--utools-text-secondary); }
.slider-row {
  display: flex;
  flex-direction: column;
  gap: 4px;
  margin-bottom: 10px;
  font-size: 13px;
  color: var(--utools-text-primary);
}
.toggle-btn {
  width: 100%;
  margin-top: 6px;
  padding: 8px;
  border: 1px solid var(--utools-primary);
  border-radius: 8px;
  background: transparent;
  color: var(--utools-primary);
  cursor: pointer;
  &.warn { border-color: #d48806; color: #d48806; }
}
.lab-tip { font-size: 12px; line-height: 1.6; color: var(--utools-text-secondary); margin-top: 12px; }
.table-wrap { overflow-x: auto; }
.reading-table {
  width: 100%;
  border-collapse: collapse;
  background: var(--utools-bg-card);
  font-size: 13px;
  th, td { padding: 8px 10px; border-bottom: 1px solid var(--utools-border-divider); text-align: left; }
  th { color: var(--utools-text-secondary); font-weight: 500; }
}
</style>
