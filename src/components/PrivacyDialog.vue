<template>
  <el-dialog v-model="visible" title="隐私说明" width="min(720px, 92vw)" append-to-body destroy-on-close>
    <!-- 直接内嵌 privacy.html：uTools/Electron 是 file:// 页面，a[target=_blank] 打不开，
         iframe 同目录加载反而在两端（file:// 与 web）都能显示。
         destroy-on-close：每次打开重载 iframe，隐私页内的统计开关向宿主查询最新状态 -->
    <iframe ref="frameRef" class="privacy-frame" src="privacy.html" title="隐私说明"></iframe>
  </el-dialog>
</template>

<script setup lang="ts">
import {computed, onMounted, onUnmounted, ref} from 'vue'
import {isStatsExcluded, setStatsExcluded, getStatsStatusText, isAttributionEnabled} from '@/utils/stats'

const props = defineProps<{ modelValue: boolean }>()
const emit = defineEmits<{(e: 'update:modelValue', v: boolean): void}>()

const visible = computed({
  get: () => props.modelValue,
  set: (v: boolean) => emit('update:modelValue', v),
})

const frameRef = ref<HTMLIFrameElement | null>(null)

// 隐私页 iframe 内的统计双向开关：只接受本弹窗 iframe 发来的消息（file:// 下 origin 为 null，按窗口引用校验）
function onFrameMessage(e: MessageEvent) {
  const frame = frameRef.value
  if (!frame || e.source !== frame.contentWindow) return
  const type = (e.data as {type?: string} | null)?.type
  if (type === 'sr-stats-query') {
    frame.contentWindow?.postMessage({type: 'sr-stats-state', excluded: isStatsExcluded(), statusText: getStatsStatusText(), attribution: isAttributionEnabled()}, '*')
  } else if (type === 'sr-stats-toggle') {
    setStatsExcluded(!isStatsExcluded())
    window.dispatchEvent(new CustomEvent('sr-stats-changed'))
    frame.contentWindow?.postMessage({type: 'sr-stats-state', excluded: isStatsExcluded(), statusText: getStatsStatusText(), attribution: isAttributionEnabled()}, '*')
  }
}
onMounted(() => window.addEventListener('message', onFrameMessage))
onUnmounted(() => window.removeEventListener('message', onFrameMessage))
</script>

<style scoped>
.privacy-frame {
  width: 100%;
  height: min(70vh, 620px);
  border: 0;
  border-radius: 6px;
  background: #fff;
}
</style>
