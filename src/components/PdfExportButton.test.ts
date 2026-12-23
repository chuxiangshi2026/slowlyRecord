// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { nextTick } from 'vue'
import { flushPromises, mount } from '@vue/test-utils'
import ElementPlus from 'element-plus'
import PdfExportButton from './PdfExportButton.vue'
import { PDF_WATERMARK_STORAGE_KEY, writePdfWatermarkEnabled } from '@/utils/pdf-export-preference'

async function waitFor(selector: string) {
  for (let i = 0; i < 20; i++) {
    const el = document.body.querySelector(selector) as HTMLElement | null
    if (el) return el
    await nextTick()
    await new Promise(resolve => setTimeout(resolve, 0))
  }
  throw new Error(`未找到元素：${selector}`)
}

describe('PdfExportButton', () => {
  beforeEach(() => {
    localStorage.clear()
    document.body.innerHTML = ''
    writePdfWatermarkEnabled(true)
  })
  afterEach(() => {
    document.body.innerHTML = ''
    localStorage.clear()
  })

  it('点击图标展开二级面板，默认导出带页脚标识，可切换无水印并记住偏好', async () => {
    const wrapper = mount(PdfExportButton, { attachTo: document.body, global: { plugins: [ElementPlus] } })
    const trigger = wrapper.find('[data-testid="pdf-export-trigger"]')
    expect(trigger.exists()).toBe(true)
    await trigger.trigger('click')
    await flushPromises()
    const panel = await waitFor('[data-testid="pdf-export-panel"]')
    expect(panel.textContent).toContain('导出 PDF')
    expect(panel.textContent).toContain('页脚标识')

    const exportBtn = await waitFor('[data-testid="pdf-export-action"]')
    exportBtn.click()
    await flushPromises()
    expect(wrapper.emitted('export')).toEqual([['footer']])

    await trigger.trigger('click')
    await flushPromises()
    const switchEl = await waitFor('[data-testid="pdf-export-watermark-switch"]')
    switchEl.click()
    await flushPromises()
    expect(localStorage.getItem(PDF_WATERMARK_STORAGE_KEY)).toBe('0')
    expect((await waitFor('[data-testid="pdf-export-watermark-hint"]')).textContent).toContain('当前无水印')
    wrapper.unmount()
  })

  it('强制水印内容开关置灰并提示原因，导出固定 full 模式', async () => {
    const wrapper = mount(PdfExportButton, {
      props: { forcedWatermark: true, forcedReason: '内置示例强制每页水印' },
      attachTo: document.body,
      global: { plugins: [ElementPlus] },
    })
    await wrapper.find('[data-testid="pdf-export-trigger"]').trigger('click')
    await flushPromises()
    expect((await waitFor('[data-testid="pdf-export-watermark-hint"]')).textContent).toContain('内置示例强制每页水印')
    const switchWrap = await waitFor('[data-testid="pdf-export-watermark-switch"]')
    expect(switchWrap.classList.contains('is-disabled') || switchWrap.hasAttribute('disabled') || switchWrap.closest('.is-disabled')).toBeTruthy()
    ;(await waitFor('[data-testid="pdf-export-action"]')).click()
    await flushPromises()
    expect(wrapper.emitted('export')).toEqual([['full']])
    wrapper.unmount()
  })
})
