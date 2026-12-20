// @vitest-environment jsdom
import { describe, expect, it, vi, beforeEach } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import { createTestingPinia } from '@pinia/testing'
import { ElMessage } from 'element-plus'
import OnboardingOverlay from './OnboardingOverlay.vue'
import { importFromBuiltinWordBank } from '@/utils/wordbank-manager'

const mocks = vi.hoisted(() => ({ trackEvent: vi.fn() }))
vi.mock('@/utils/stats', () => ({
  trackEvent: mocks.trackEvent,
}))
vi.mock('@/utils/wordbank-manager', () => ({ importFromBuiltinWordBank: vi.fn() }))
vi.mock('@/adapters/platform', () => ({ isUtools: () => false, isWeb: () => true }))

const importFromBuiltinWordBankMock = vi.mocked(importFromBuiltinWordBank)

function mountOverlay() {
  return mount(OnboardingOverlay, {
    props: { modelValue: true },
    global: {
      plugins: [createTestingPinia({
        initialState: { words: { currentWordBankId: 'bank-1' } },
      })],
      stubs: {
        PrivacyDialog: true,
        'el-button': { template: '<button><slot /></button>' },
      },
    },
  })
}

describe('OnboardingOverlay', () => {
  let successSpy: ReturnType<typeof vi.spyOn>
  let errorSpy: ReturnType<typeof vi.spyOn>

  beforeEach(() => {
    vi.clearAllMocks()
    importFromBuiltinWordBankMock.mockResolvedValue({ success: true, count: 50 })
    // 成功/失败提示统一由宿主（Word.vue）给出：浮层只负责失败可见，成功不再弹 toast
    successSpy = vi.spyOn(ElMessage, 'success').mockImplementation(() => ({}) as any)
    errorSpy = vi.spyOn(ElMessage, 'error').mockImplementation(() => ({}) as any)
  })

  it('首次展示时记录 onboarding.view', async () => {
    const wrapper = mountOverlay()

    await wrapper.vm.$nextTick()
    expect(mocks.trackEvent).toHaveBeenCalledWith('onboarding', 'view')
    wrapper.unmount()
  })

  it('首屏以体验词库为主路径：大号主按钮 + 完整词库次级 + 跳过为小字链接', () => {
    const wrapper = mountOverlay()

    const texts = wrapper.findAll('button').map(b => b.text())
    // 主按钮：整块体验入口本身就是原生 button
    expect(texts.some(t => t.includes('导入并开始复习'))).toBe(true)
    expect(wrapper.find('.starter-cta').element.tagName).toBe('BUTTON')
    expect(wrapper.find('.bank-toggle').element.tagName).toBe('BUTTON')
    // 完整词库为次级操作（三个导入项仍可直接点击）
    expect(wrapper.findAll('.bank-item')).toHaveLength(3)
    // 不再有绕过导入的「下一步」主路径
    expect(texts.some(t => t.includes('下一步'))).toBe(false)
    expect(texts.some(t => t.includes('跳过，随便看看'))).toBe(true)
    wrapper.unmount()
  })

  it('完整词库默认收起，点击展开后才展示三个完整词库入口', async () => {
    const wrapper = mountOverlay()

    const toggle = wrapper.find('.bank-toggle')
    expect(toggle.attributes('aria-expanded')).toBe('false')
    expect(wrapper.find('.bank-list').attributes('style')).toContain('display: none')

    await toggle.trigger('click')
    expect(toggle.attributes('aria-expanded')).toBe('true')
    expect(wrapper.find('.bank-list').attributes('style') || '').not.toContain('display: none')
    wrapper.unmount()
  })

  it('点击主按钮导入体验词库（前 50 词），埋点 starter50 并通知宿主已导入', async () => {
    const wrapper = mountOverlay()

    const starterBtn = wrapper.findAll('button').find(b => b.text().includes('导入并开始复习'))!
    await starterBtn.trigger('click')
    await flushPromises()

    // 复用 importFromBuiltinWordBank 的 limit 选项，取内置四级词库前 50 词
    expect(importFromBuiltinWordBankMock).toHaveBeenCalledWith('bank-1', 'cet4', { limit: 50 })
    expect(mocks.trackEvent).toHaveBeenCalledWith('onboarding', 'bank_import', 'starter50', 50)
    const finishEvents = wrapper.emitted('finish')
    expect(finishEvents?.[0]).toEqual([{ imported: true }])
    // 成功提示由宿主统一给出，浮层不再重复弹成功 toast（双 toast 回归）
    expect(successSpy).not.toHaveBeenCalled()
    wrapper.unmount()
  })

  it('点击完整词库全量导入（不传 limit），埋点用词库 id', async () => {
    importFromBuiltinWordBankMock.mockResolvedValue({ success: true, count: 4533 })
    const wrapper = mountOverlay()

    const kaoyan = wrapper.findAll('.bank-item').find(b => b.text().includes('考研词汇'))!
    await kaoyan.trigger('click')
    await flushPromises()

    expect(importFromBuiltinWordBankMock).toHaveBeenCalledWith('bank-1', 'kaoyan')
    expect(mocks.trackEvent).toHaveBeenCalledWith('onboarding', 'bank_import', 'kaoyan', 4533)
    expect(wrapper.emitted('finish')?.[0]).toEqual([{ imported: true }])
    expect(successSpy).not.toHaveBeenCalled()
    wrapper.unmount()
  })

  it('导入进行中再次点击不会重复发起导入', async () => {
    let resolveImport!: (v: { success: boolean; count: number }) => void
    importFromBuiltinWordBankMock.mockImplementation(
      () => new Promise((resolve) => { resolveImport = resolve })
    )
    const wrapper = mountOverlay()

    const starterBtn = wrapper.findAll('button').find(b => b.text().includes('导入并开始复习'))!
    await starterBtn.trigger('click')
    // 未完成时再点主按钮（按钮本身 disabled，这里直接验证导入函数防重）
    await runImportAgain()

    async function runImportAgain() {
      // importing 期间第二次点击：runImport 早退，不新增调用
      const kaoyan = wrapper.findAll('.bank-item')[0]
      await kaoyan.trigger('click')
      expect(importFromBuiltinWordBankMock).toHaveBeenCalledTimes(1)
      resolveImport({ success: true, count: 50 })
      await flushPromises()
    }
    wrapper.unmount()
  })

  it('导入未完成时点击遮罩/X/跳过/开始使用都不会关闭，导入完成后只通知一次 finish(imported=true)', async () => {
    let resolveImport!: (v: { success: boolean; count: number }) => void
    importFromBuiltinWordBankMock.mockImplementation(
      () => new Promise((resolve) => { resolveImport = resolve })
    )
    const wrapper = mountOverlay()

    const starterBtn = wrapper.findAll('button').find(b => b.text().includes('导入并开始复习'))!
    await starterBtn.trigger('click')

    // 导入未完成：遮罩、关闭按钮、跳过都不允许关闭浮层
    await wrapper.find('.onboarding-overlay').trigger('click')
    await wrapper.find('.close-btn').trigger('click')
    const skipBtn = wrapper.findAll('button').find(b => b.text().includes('跳过，随便看看'))!
    await skipBtn.trigger('click')
    // 第三屏「开始使用」同样被拦截
    await wrapper.findAll('.dot')[2].trigger('click')
    const startBtn = wrapper.findAll('button').find(b => b.text().includes('开始使用'))!
    await startBtn.trigger('click')

    expect(wrapper.emitted('update:modelValue')).toBeUndefined()
    expect(wrapper.emitted('finish')).toBeUndefined()

    resolveImport({ success: true, count: 50 })
    await flushPromises()

    // 导入完成后由内部关闭，且只发一次 finish
    expect(wrapper.emitted('update:modelValue')).toEqual([[false]])
    expect(wrapper.emitted('finish')).toEqual([[{ imported: true }]])
    wrapper.unmount()
  })

  it('导入失败时不关闭浮层、不上报埋点，但错误提示必须可见', async () => {
    importFromBuiltinWordBankMock.mockResolvedValue({ success: false, count: 0, error: '加载失败' })
    const wrapper = mountOverlay()

    const starterBtn = wrapper.findAll('button').find(b => b.text().includes('导入并开始复习'))!
    await starterBtn.trigger('click')
    await flushPromises()

    expect(wrapper.emitted('finish')).toBeUndefined()
    expect(mocks.trackEvent).not.toHaveBeenCalledWith('onboarding', 'bank_import', expect.anything(), expect.anything())
    expect(errorSpy).toHaveBeenCalled()
    wrapper.unmount()
  })

  it('跳过时不带导入标记', async () => {
    const wrapper = mountOverlay()

    const skipBtn = wrapper.findAll('button').find(b => b.text().includes('跳过，随便看看'))!
    await skipBtn.trigger('click')

    const finishEvents = wrapper.emitted('finish')
    expect(finishEvents).toHaveLength(1)
    expect(finishEvents![0][0]).toBeFalsy()
    expect(importFromBuiltinWordBankMock).not.toHaveBeenCalled()
    wrapper.unmount()
  })

  it('第三屏「开始使用」显式 close()，finish 不携带 PointerEvent', async () => {
    const wrapper = mountOverlay()

    // 圆点跳到第三屏
    await wrapper.findAll('.dot')[2].trigger('click')
    const startBtn = wrapper.findAll('button').find(b => b.text().includes('开始使用'))!
    await startBtn.trigger('click')

    const finishEvents = wrapper.emitted('finish')
    expect(finishEvents).toHaveLength(1)
    // 必须是 undefined（显式 close()），不能把 PointerEvent 当 payload 传给宿主
    expect(finishEvents![0][0]).toBeUndefined()
    wrapper.unmount()
  })
})
