import { onUnmounted, ref } from 'vue'

export const PDF_WATERMARK_STORAGE_KEY = 'slowlyrecord_pdf_watermark_enabled'
export const PDF_WATERMARK_CHANGE_EVENT = 'sr-pdf-watermark-change'

function storage(): Storage | null {
  try {
    return typeof localStorage === 'undefined' ? null : localStorage
  } catch {
    return null
  }
}

/** 个人 PDF 默认带低透明度页脚标识；用户可关闭 */
export function readPdfWatermarkEnabled(store: Storage | null = storage()): boolean {
  if (!store) return true
  try {
    const value = store.getItem(PDF_WATERMARK_STORAGE_KEY)
    if (value === '0' || value === 'false') return false
    return true
  } catch {
    return true
  }
}

export function writePdfWatermarkEnabled(enabled: boolean, store: Storage | null = storage()): void {
  try {
    store?.setItem(PDF_WATERMARK_STORAGE_KEY, enabled ? '1' : '0')
  } catch {
    // ignore
  }
  try {
    if (typeof window !== 'undefined' && typeof window.dispatchEvent === 'function') {
      window.dispatchEvent(new CustomEvent(PDF_WATERMARK_CHANGE_EVENT, { detail: { enabled } }))
    }
  } catch {
    // ignore
  }
}

export function usePdfWatermarkEnabled() {
  const enabled = ref(readPdfWatermarkEnabled())
  const sync = () => { enabled.value = readPdfWatermarkEnabled() }
  if (typeof window !== 'undefined') {
    window.addEventListener(PDF_WATERMARK_CHANGE_EVENT, sync)
    window.addEventListener('storage', sync)
    onUnmounted(() => {
      window.removeEventListener(PDF_WATERMARK_CHANGE_EVENT, sync)
      window.removeEventListener('storage', sync)
    })
  }
  return enabled
}
