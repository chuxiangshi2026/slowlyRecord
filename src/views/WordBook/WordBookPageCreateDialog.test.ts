// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { nextTick } from 'vue'
import { flushPromises, mount } from '@vue/test-utils'
import ElementPlus from 'element-plus'
import WordBookPageCreateDialog from './WordBookPageCreateDialog.vue'

const mocks = vi.hoisted(() => ({
  claimSampleBook: vi.fn(async () => ({ ok: true })),
  createPage: vi.fn(async (input: any) => ({ ok: true, item: { _id: 'page_new', ...input } })),
  generateWordBookPageDraft: vi.fn(),
}))
vi.mock('@/stores/wordBook', () => ({
  useWordBookStore: () => ({ claimSampleBook: mocks.claimSampleBook, createPage: mocks.createPage }),
}))
vi.mock('@/utils/ai-content-gen', () => ({
  generateWordBookPageDraft: mocks.generateWordBookPageDraft,
}))
vi.mock('element-plus', async (importOriginal) => {
  const actual = await importOriginal<typeof import('element-plus')>()
  return { ...actual, ElMessage: { success: vi.fn(), error: vi.fn(), warning: vi.fn(), info: vi.fn() } }
})

describe('WordBookPageCreateDialog AI 生成 tab', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    document.body.innerHTML = ''
    localStorage.clear()
    mocks.generateWordBookPageDraft.mockResolvedValue({
      name: 'port 词根页',
      key: { type: 'root', value: 'port', description: '搬运' },
      note: 'port = 搬运',
      words: [{ sourceId: '', text: 'export', explains: '出口' }],
    })
  })
  afterEach(() => { document.body.innerHTML = ''; localStorage.clear() })

  it('AI 生成 tab 可生成完整学习页并创建', async () => {
    localStorage.setItem('slowlyrecord_ai_assistant_enabled', '1')
    const wrapper = mount(WordBookPageCreateDialog, {
      props: { modelValue: true, bookId: 'book_1', chapterId: 'chapter_1' },
      attachTo: document.body,
      global: { plugins: [ElementPlus] },
    })
    await nextTick()
    await flushPromises()
    await nextTick()
    const aiTab = Array.from(document.body.querySelectorAll('.el-tabs__item')).find(tab => tab.textContent?.includes('AI 生成')) as HTMLElement | undefined
    expect(aiTab).toBeTruthy()
    aiTab!.click()
    await nextTick()
    await flushPromises()
    const promptEl = document.body.querySelector('[data-testid="wordbook-create-ai-prompt"]') as HTMLElement | null
    const prompt = (promptEl?.tagName === 'TEXTAREA' ? promptEl : promptEl?.querySelector('textarea')) as HTMLTextAreaElement | null
    expect(prompt).toBeTruthy()
    prompt.value = 'port 词根高频词'
    prompt.dispatchEvent(new Event('input', { bubbles: true }))
    await nextTick()
    ;(document.body.querySelector('[data-testid="wordbook-create-ai-generate"]') as HTMLElement).click()
    await flushPromises()
    await nextTick()
    expect(mocks.generateWordBookPageDraft).toHaveBeenCalledWith(expect.objectContaining({ prompt: 'port 词根高频词' }))
    expect(document.body.querySelector('[data-testid="wordbook-create-ai-preview"]')?.textContent).toContain('port 词根页')
    const createBtn = Array.from(document.body.querySelectorAll('button')).find(btn => btn.textContent?.includes('创建并打开学习页')) as HTMLButtonElement
    expect(createBtn).toBeTruthy()
    createBtn.click()
    await flushPromises()
    await nextTick()
    expect(mocks.createPage).toHaveBeenCalledWith(expect.objectContaining({
      bookId: 'book_1',
      chapterId: 'chapter_1',
      name: 'port 词根页',
      key: expect.objectContaining({ type: 'root', value: 'port' }),
      words: [expect.objectContaining({ text: 'export', explains: '出口' })],
      note: 'port = 搬运',
    }))
    expect(wrapper.emitted('created')?.[0]).toEqual(['page_new', false])
    wrapper.unmount()
  })

  it('AI 总开关关闭时不显示 AI 生成 tab', async () => {
    const wrapper = mount(WordBookPageCreateDialog, {
      props: { modelValue: true, bookId: 'b', chapterId: 'c' },
      attachTo: document.body,
      global: { plugins: [ElementPlus] },
    })
    await nextTick()
    await flushPromises()
    expect(Array.from(document.body.querySelectorAll('.el-tabs__item')).some(tab => tab.textContent?.includes('AI 生成'))).toBe(false)
    wrapper.unmount()
  })
})
