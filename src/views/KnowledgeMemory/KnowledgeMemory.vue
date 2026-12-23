<template>
  <div class="knowledge-memory-page">
    <button
        type="button"
        class="lab-entry"
        data-testid="physics-lab-entry"
        @click="openPhysicsLab"
    >
      <span class="lab-entry-copy">
        <strong>科学实验室</strong>
        <small>自由实验 / 电路闯关 · 电学、光学与电磁</small>
      </span>
      <span class="lab-entry-action">进入实验</span>
    </button>

    <!-- 分类切换：桩库 / 数理化 / 文史常识 / 地理 -->
    <div class="category-switch">
      <span
          v-for="tab in tabs"
          :key="tab.value"
          :class="['category-chip', { on: category === tab.value }]"
          @click="category = tab.value"
      >
        {{ tab.label }}
        <b v-if="countOf(tab.value) > 0">{{ countOf(tab.value) }}</b>
      </span>
    </div>

    <KnowledgePackPanel :key="category" :category="category"/>
  </div>
</template>

<script setup lang="ts">
import {onMounted, ref} from 'vue';
import {useRouter} from 'vue-router';
import KnowledgePackPanel from '@/views/TextMemory/components/KnowledgePackPanel.vue';
import {useKnowledgeMemoryStore} from '@/stores/knowledgeMemory';
import type {KnowledgePackCategory} from '@/types/knowledge-memory';

const router = useRouter();
const store = useKnowledgeMemoryStore();
// 默认停在「数理化」
const category = ref<KnowledgePackCategory>('math');
const openPhysicsLab = () => router.push('/physics-lab');

const tabs: Array<{ label: string; value: KnowledgePackCategory }> = [
  {label: '桩库', value: 'peg'},
  {label: '数理化', value: 'math'},
  {label: '文史常识', value: 'text'},
  {label: '地理', value: 'geo'},
];

// 各 tab 计数：桩库 = 可用作桩的包（跨 math/text/geo 大类）；数理化/文史常识/地理 = 对应大类且非桩库（桩库已单列，不重复计数）
const countOf = (c: KnowledgePackCategory) =>
  store.importedIds.filter(id => {
    const info = store.packList.find(p => p.id === id);
    if (!info) return false;
    return c === 'peg' ? info.usableAsPeg : info.category === c && !info.usableAsPeg;
  }).length;

onMounted(async () => {
  await store.loadImportedIds().catch(() => {});
});
</script>

<style scoped lang="scss">
.knowledge-memory-page {
  // 父容器 .home-main 是 column flex 滚动容器，默认 flex-shrink:1 会在内容超高时
  // 把页根钳在容器高度，导致末行内容被裁切看不见（bug-list R2）
  flex-shrink: 0;
  padding: 10px 12px 16px;

  .lab-entry {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 10px;
    width: 100%;
    box-sizing: border-box;
    margin-bottom: 10px;
    padding: 9px 12px;
    border-radius: 10px;
    border: 1px solid var(--utools-border-divider);
    background: var(--utools-bg-card);
    color: var(--utools-text-primary);
    font: inherit;
    text-align: left;
    cursor: pointer;
    transition: background-color 0.2s;

    &:hover {
      background: var(--utools-bg-hover);
    }

    &:focus-visible {
      outline: 2px solid var(--utools-primary);
      outline-offset: 2px;
    }

    .lab-entry-copy {
      display: flex;
      flex-direction: column;
      gap: 2px;
      min-width: 0;

      strong {
        font-size: 13px;
        font-weight: 600;
      }

      small {
        color: var(--utools-text-tertiary);
        font-size: 11px;
        line-height: 1.4;
      }
    }

    .lab-entry-action {
      flex-shrink: 0;
      color: var(--utools-primary);
      font-size: 12px;
    }
  }

  .category-switch {
    display: flex;
    gap: 8px;
    margin-bottom: 10px;

    .category-chip {
      padding: 4px 12px;
      border-radius: 14px;
      font-size: 13px;
      color: var(--utools-text-secondary);
      background: var(--utools-bg-card);
      cursor: pointer;
      transition: all 0.2s;

      &:hover {
        background: var(--utools-bg-hover);
      }

      &.on {
        color: var(--utools-primary);
        background: var(--utools-bg-hover);
        font-weight: 600;
      }

      b {
        margin-left: 4px;
        font-weight: 600;
      }
    }
  }
}
</style>
