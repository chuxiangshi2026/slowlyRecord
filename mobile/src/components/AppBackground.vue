<template>
  <image v-if="enabled && src" class="app-background" :src="src" mode="aspectFill" />
</template>

<script setup lang="ts">
import { useTheme } from '../stores/useTheme'

type BackgroundVariant = 'landscape' | 'bamboo' | 'clouds'

defineProps<{
  enabled?: boolean
  src?: string
  variant?: BackgroundVariant
}>()

useTheme()
</script>

<style scoped>
.app-background {
  position: fixed;
  left: 0;
  top: 0;
  width: 100%;
  height: 100%;
  z-index: -1;
  pointer-events: none;
}
</style>