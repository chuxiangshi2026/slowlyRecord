<template>
  <div class="physics-lab-page">
    <div class="lab-header">
      <h2>物理实验室</h2>
      <span class="subtitle">{{ sceneSubtitle }}</span>
    </div>
    <div class="scene-bar" role="tablist" aria-label="实验分类">
      <button
        v-for="item in scenes"
        :key="item.id"
        :class="['scene-btn', { active: scene === item.id }]"
        :data-testid="`lab-scene-${item.id}`"
        @click="selectScene(item.id)"
      >{{ item.label }}</button>
    </div>
    <CircuitLab v-if="scene === 'electricity'" :key="initialPreset" :initial-preset="electricityPreset" />
    <OpticsLab v-else-if="scene === 'optics'" :key="initialPreset" :initial-preset="initialPreset" />
    <MagnetismLab v-else :key="initialPreset" :initial-preset="initialPreset" />
  </div>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import CircuitLab from './components/CircuitLab.vue'
import OpticsLab from './components/OpticsLab.vue'
import MagnetismLab from './components/MagnetismLab.vue'
import {
  DEFAULT_PRESET_BY_SCENE,
  getSimulationScene,
  isSimulationId,
  type SimulationId,
  type SimulationScene,
} from '@/utils/physics/simulation-registry'

const route = useRoute()
const router = useRouter()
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
const sceneSubtitle = computed(() => ({
  electricity: '直流稳态 · 理想电表与固定电阻近似',
  optics: '几何光学 · 反射、折射、全反射与薄透镜成像',
  magnetism: '磁场演示 · 磁感线方向与通电螺线管近似模型',
})[scene.value])

watch(initialPreset, (preset) => {
  scene.value = getSimulationScene(preset)
})

function selectScene(next: SimulationScene) {
  scene.value = next
  void router.replace({ query: { ...route.query, preset: DEFAULT_PRESET_BY_SCENE[next] } })
}
</script>

<style scoped lang="scss">
.physics-lab-page {
  padding: 16px;
  max-width: 1100px;
  margin: 0 auto;
  display: flex;
  flex-direction: column;
  gap: 14px;
}
.lab-header {
  h2 { margin: 0 0 4px; font-size: 20px; color: var(--utools-text-primary); }
  .subtitle { font-size: 13px; color: var(--utools-text-secondary); }
}
.scene-bar { display: flex; gap: 8px; }
.scene-btn {
  padding: 7px 18px;
  border-radius: 8px;
  border: 1px solid var(--utools-border-primary);
  background: var(--utools-bg-card);
  color: var(--utools-text-secondary);
  cursor: pointer;
  &.active { background: var(--utools-primary); border-color: var(--utools-primary); color: var(--utools-text-inverse); }
}
</style>
