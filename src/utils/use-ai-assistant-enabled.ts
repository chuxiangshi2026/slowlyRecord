import { onUnmounted, ref } from 'vue'
import { readAiAssistantEnabled } from './ai-assistant-flag'

export function useAiAssistantEnabled() {
  const enabled = ref(readAiAssistantEnabled())
  const sync = () => { enabled.value = readAiAssistantEnabled() }
  window.addEventListener('sr-ai-assistant-change', sync)
  window.addEventListener('storage', sync)
  onUnmounted(() => {
    window.removeEventListener('sr-ai-assistant-change', sync)
    window.removeEventListener('storage', sync)
  })
  return enabled
}
