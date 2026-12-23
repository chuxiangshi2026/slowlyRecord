<template>
  <div v-if="chain.length" class="number-peg-chain" role="list" aria-label="数字桩链">
    <template v-for="(item, index) in chain" :key="`${item.number}-${index}`">
      <div class="peg-node" role="listitem">
        <span v-if="showNumbers" class="peg-number">{{ item.number }}</span>
        <span class="peg-image" aria-hidden="true">
          <img v-if="isImage(item.imageUrl)" :src="item.imageUrl" alt="" />
          <template v-else>{{ item.imageUrl || '·' }}</template>
        </span>
        <span class="peg-label">{{ item.label }}</span>
      </div>
      <span v-if="index < chain.length - 1" class="peg-connector" aria-hidden="true"></span>
    </template>
  </div>
</template>

<script setup lang="ts">
import type { NumberPegDisplay } from '@/utils/number-memory-peg'

withDefaults(defineProps<{
  chain: NumberPegDisplay[]
  showNumbers?: boolean
}>(), {
  showNumbers: true,
})

function isImage(value: string): boolean {
  return /^(data:image\/|https?:\/\/|\/)/i.test(value || '')
}
</script>

<style scoped lang="scss">
.number-peg-chain {
  display: flex;
  align-items: stretch;
  flex-wrap: wrap;
  justify-content: center;
  gap: 8px;
  margin: 16px 0;
}

.peg-node {
  min-width: 78px;
  max-width: 124px;
  flex: 0 1 104px;
  box-sizing: border-box;
  padding: 10px 8px;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 5px;
  background: var(--utools-bg-card);
  border: 1px solid var(--utools-border-divider);
  border-radius: 12px;
}

.peg-number {
  font-size: 24px;
  font-weight: 700;
  line-height: 1.1;
  color: var(--utools-primary);
  font-variant-numeric: tabular-nums;
}

.peg-image {
  min-height: 32px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  font-size: 28px;
  line-height: 1.2;
  img { width: 48px; height: 40px; object-fit: contain; border-radius: 6px; }
}

.peg-label {
  width: 100%;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  text-align: center;
  font-size: 12px;
  color: var(--utools-text-primary);
}

.peg-connector {
  align-self: center;
  width: 12px;
  height: 1px;
  background: var(--utools-primary);
  opacity: 0.4;
}

@media (max-width: 640px) {
  .number-peg-chain { gap: 6px; justify-content: flex-start; }
  .peg-node { min-width: 68px; flex-basis: 76px; }
  .peg-connector { display: none; }
}
</style>
