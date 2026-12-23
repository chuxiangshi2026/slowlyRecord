<template>
  <div class="physics-lab-page">
    <div class="lab-header">
      <div>
        <h2>科学实验室</h2>
        <p class="subtitle">{{ modeSubtitle }}</p>
      </div>
      <div class="mode-tabs" role="tablist" aria-label="实验模式">
        <button
          id="lab-mode-tab-free"
          type="button"
          role="tab"
          :aria-selected="mode === 'free'"
          :tabindex="mode === 'free' ? 0 : -1"
          :class="['mode-tab', { active: mode === 'free' }]"
          data-testid="lab-mode-free"
          @click="selectMode('free')"
          @keydown="onModeKeydown($event, 'free')"
        >自由实验</button>
        <button
          id="lab-mode-tab-adventure"
          type="button"
          role="tab"
          :aria-selected="mode === 'adventure'"
          :tabindex="mode === 'adventure' ? 0 : -1"
          :class="['mode-tab', { active: mode === 'adventure' }]"
          data-testid="lab-mode-adventure"
          @click="selectMode('adventure')"
          @keydown="onModeKeydown($event, 'adventure')"
        >闯关挑战</button>
      </div>
    </div>

    <section v-show="mode === 'free'" role="tabpanel" aria-labelledby="lab-mode-tab-free" class="mode-panel">
      <div class="scene-bar" role="tablist" aria-label="实验分类">
        <button
          v-for="item in scenes"
          :key="item.id"
          type="button"
          :class="['scene-btn', { active: scene === item.id }]"
          :data-testid="`lab-scene-${item.id}`"
          @click="selectScene(item.id)"
        >{{ item.label }}</button>
      </div>
      <CircuitLab v-if="scene === 'electricity'" :key="initialPreset" :initial-preset="electricityPreset" />
      <OpticsLab v-else-if="scene === 'optics'" :key="initialPreset" :initial-preset="initialPreset" />
      <MagnetismLab v-else :key="initialPreset" :initial-preset="initialPreset" />
    </section>

    <section v-show="mode === 'adventure'" role="tabpanel" aria-labelledby="lab-mode-tab-adventure" class="mode-panel">
      <CircuitAdventurePanel :initial-level="initialAdventureLevel" />
    </section>
  </div>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import CircuitLab from './components/CircuitLab.vue'
import OpticsLab from './components/OpticsLab.vue'
import MagnetismLab from './components/MagnetismLab.vue'
import CircuitAdventurePanel from './components/CircuitAdventurePanel.vue'
import {
  DEFAULT_PRESET_BY_SCENE,
  getSimulationScene,
  isSimulationId,
  type SimulationId,
  type SimulationScene,
} from '@/utils/physics/simulation-registry'

type LabMode = 'free' | 'adventure'

const route = useRoute()
const router = useRouter()
const mode = computed<LabMode>(() => {
  if (isSimulationId(route.query.preset)) return 'free'
  return route.query.mode === 'adventure' ? 'adventure' : 'free'
})
const initialPreset = computed<SimulationId>(() =>
  isSimulationId(route.query.preset) ? route.query.preset : 'circuit-series',
)
const scenes: Array<{ id: SimulationScene; label: string }> = [
  { id: 'electricity', label: '电学' },
  { id: 'optics', label: '光学' },
  { id: 'magnetism', label: '电磁' },
]
const scene = ref<SimulationScene>(getSimulationScene(initialPreset.value))
const electricityPreset = computed<SimulationId>(() =>
  getSimulationScene(initialPreset.value) === 'electricity' ? initialPreset.value : DEFAULT_PRESET_BY_SCENE.electricity,
)
const modeSubtitle = computed(() => mode.value === 'free'
  ? '自由实验理解原理，闯关挑战巩固记忆'
  : '在真实目标中应用原理，闯关进度保存在本机')
const initialAdventureLevel = computed<number | null>(() => {
  if (mode.value !== 'adventure') return null
  const level = Number(route.query.level)
  return Number.isInteger(level) && level > 0 ? level : null
})

watch(initialPreset, (preset) => {
  scene.value = getSimulationScene(preset)
})

function replaceQuery(query: Record<string, unknown>) {
  void router.replace({ query: query as Record<string, string> })
}

function selectMode(next: LabMode) {
  const query: Record<string, unknown> = { ...route.query }
  if (next === 'adventure') {
    query.mode = 'adventure'
    delete query.preset
  } else {
    delete query.mode
    delete query.level
    query.preset = DEFAULT_PRESET_BY_SCENE[scene.value]
  }
  replaceQuery(query)
}

function onModeKeydown(event: KeyboardEvent, current: LabMode) {
  if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return
  event.preventDefault()
  const resolved: LabMode = event.key === 'Home' ? 'free' : event.key === 'End' ? 'adventure' : current === 'free' ? 'adventure' : 'free'
  const group = (event.currentTarget as HTMLElement | null)?.parentElement
  group?.querySelector<HTMLButtonElement>(`[data-testid="lab-mode-${resolved}"]`)?.focus()
}

function selectScene(next: SimulationScene) {
  scene.value = next
  replaceQuery({ ...route.query, preset: DEFAULT_PRESET_BY_SCENE[next] })
}
</script>

<style scoped lang="scss">
.physics-lab-page {
  padding: 16px;
  max-width: 1100px;
  margin: 0 auto;
  box-sizing: border-box;
}
.lab-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 14px;
  margin-bottom: 16px;
}
.lab-header h2 { margin: 0 0 4px; font-size: 20px; color: var(--utools-text-primary); }
.subtitle { margin: 0; font-size: 13px; color: var(--utools-text-secondary); }
.mode-tabs { display: flex; gap: 6px; padding: 4px; border-radius: 10px; background: var(--utools-bg-card); border: 1px solid var(--utools-border-primary); max-width: 100%; overflow-x: auto; }
.mode-tab {
  min-height: 38px;
  padding: 7px 18px;
  border-radius: 7px;
  border: 1px solid transparent;
  background: transparent;
  color: var(--utools-text-secondary);
  font-size: 14px;
  cursor: pointer;
  white-space: nowrap;
}
.mode-tab.active, .mode-tab[aria-selected="true"] { background: var(--utools-primary); color: var(--utools-text-inverse); }
.mode-tab:focus-visible, .scene-btn:focus-visible { outline: 3px solid color-mix(in srgb, var(--utools-primary) 40%, transparent); outline-offset: 2px; }
.mode-panel { min-width: 0; }
.scene-bar { display: flex; flex-wrap: wrap; gap: 8px; margin-bottom: 14px; }
.scene-btn {
  padding: 7px 18px;
  border-radius: 8px;
  border: 1px solid var(--utools-border-primary);
  background: var(--utools-bg-card);
  color: var(--utools-text-secondary);
  cursor: pointer;
  &.active { background: var(--utools-primary); border-color: var(--utools-primary); color: var(--utools-text-inverse); }
}
@media (max-width: 560px) {
  .physics-lab-page { padding: 10px; }
  .mode-tabs { width: 100%; }
  .mode-tab { flex: 1; padding: 7px 10px; }
}
</style>
