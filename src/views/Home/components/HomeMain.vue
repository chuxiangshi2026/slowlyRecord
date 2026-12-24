<template>
  <div class="home-main">
    <router-view v-slot="{ Component }">
      <ErrorBoundary :key="route.path" :title="`${String(route.meta?.title || '页面')} 加载遇到问题`">
        <component :is="Component" />
      </ErrorBoundary>
    </router-view>
  </div>
</template>

<script setup lang="ts">
import { useRoute } from 'vue-router'
import ErrorBoundary from '@/components/ErrorBoundary.vue'

const route = useRoute()
</script>

<style scoped lang="scss">
.home-main {
  margin-top: 2px;
  background: var(--utools-bg-secondary);
  border-radius: 8px;
  flex-grow: 1;
  min-height: 0;
  display: flex;
  flex-direction: column;
  overflow-y: auto;
  position: relative;
}
</style>
