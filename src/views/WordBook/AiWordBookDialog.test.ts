// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { nextTick } from 'vue'
import { flushPromises, mount } from '@vue/test-utils'
import ElementPlus from 'element-plus'
import AiWordBookDialog from './AiWordBookDialog.vue'

const mocks = vi.hoisted(() => ({
  generateWordCardsDraft: vi.fn(),
  generateWordBookPageDraft: vi.fn(),
  fixWordBookPageDraft: vi.fn(),
}))

vi.mock('@/utils/ai-content-gen', () => ({
  generateWordCardsDraft: mocks.generateWordCardsDraft,
  generateWordBookPageDraft: mocks.generateWordBookPageDraft,
  fixWordBookPageDraft: mocks.fixWordBookPageDraft,
}))
vi.mock('element-plus', async (importOriginal) => {
  const actual = await importOriginal<typeof import('element-plus')>()
  return {
    ...actual,
    ElMessage: { success: vi.fn(), error: vi.fn(), warning: vi.fn(), info: vi.fn() },
  }
})

const page = {
  _id: 'page_1', type: 'wb_page', bookId: 'book_1', chapterId: 'chapter_1', name: 'port 词根页', order: 1,
  key: { type: 'root', value: 'port' }, words: [
    { entryId: 'e1', sourceId: 'w1', text: 'export', explains: '出口' },
    { entryId: 'e2', sourceId: 'w2', text: 'import', explains: '进口' },
  ],
  source: {}, level: 0, nextReviewAt: 0, ctime: 1, utime: 1,
} as any

async function waitFor(selector: string) {
  for (let i = 0; i < 20; i++) {
    const el = document.body.querySelector(selector) as HTMLElement | null
    if (el) return el
    await nextTick()
    await new Promise(resolve => setTimeout(resolve, 0))
  }
  throw new Error(`未找到元素：${selector}`)
}

async function inputText(selector: string, value: string) {
  const el = await waitFor(selector) as HTMLInputElement | HTMLTextAreaElement
  el.value = value
  el.dispatchEvent(new Event('input', { bubbles: true }))
  await nextTick()
}

describe('AiWordBookDialog', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    document.body.innerHTML = ''
    mocks.generateWordCardsDraft.mockResolvedValue([
      { sourceId: '', text: 'support', explains: '支持', phonetic: '/səˈpɔːt/', memoryTip: 'sup 下 + port 搬' },
    ])
    mocks.generateWordBookPageDraft.mockResolvedValue({
      name: 'port 词根页',
      key: { type: 'root', value: 'port', description: '搬运' },
      note: 'port = 搬运',
      words: [
        { sourceId: '', text: 'export', explains: '出口' },
        { sourceId: '', text: 'import', explains: '进口' },
      ],
    })
    mocks.fixWordBookPageDraft.mockResolvedValue({
      name: 'port 词根页',
      key: { type: 'root', value: 'port' },
      words: [
        { entryId: 'e1', sourceId: 'w1', text: 'export', explains: '出口；输出' },
        { entryId: 'e2', sourceId: 'w2', text: 'import', explains: '进口' },
      ],
    })
  })

  afterEach(() => {
    document.body.innerHTML = ''
  })

  it('生成词卡后预览并一键应用，call 参数排除已有单词', async () => {
    const wrapper = mount(AiWordBookDialog, {
      props: { modelValue: true, mode: 'cards', page },
      attachTo: document.body,
      global: { plugins: [ElementPlus] },
    })
    await inputText('[data-testid="ai-wordbook-prompt"]', '补充托业高频词')
    ;(await waitFor('[data-testid="ai-wordbook-generate"]')).click()
    await flushPromises()
    await nextTick()
    expect(mocks.generateWordCardsDraft).toHaveBeenCalledWith(expect.objectContaining({
      prompt: '补充托业高频词',
      pageName: 'port 词根页',
      key: { type: 'root', value: 'port' },
      existingWords: ['export', 'import'],
    }))
    expect(document.body.textContent).toContain('support')
    ;(await waitFor('[data-testid="ai-wordbook-apply"]')).click()
    await flushPromises()
    expect(wrapper.emitted('apply')?.[0]?.[0]).toMatchObject({
      mode: 'cards',
      words: [{ text: 'support', explains: '支持' }],
    })
    wrapper.unmount()
  })

  it('生成新学习页返回完整页面草稿', async () => {
    const wrapper = mount(AiWordBookDialog, {
      props: { modelValue: true, mode: 'page', page, bookName: '词根册' },
      attachTo: document.body,
      global: { plugins: [ElementPlus] },
    })
    await inputText('[data-testid="ai-wordbook-prompt"]', 'port 词根')
    ;(await waitFor('[data-testid="ai-wordbook-generate"]')).click()
    await flushPromises()
    await nextTick()
    expect(mocks.generateWordBookPageDraft).toHaveBeenCalledWith(expect.objectContaining({
      prompt: 'port 词根',
      bookName: '词根册',
    }))
    expect(document.body.textContent).toContain('中心：root · port')
    expect(document.body.textContent).toContain('port = 搬运')
    ;(await waitFor('[data-testid="ai-wordbook-apply"]')).click()
    await flushPromises()
    expect(wrapper.emitted('apply')?.[0]?.[0]).toMatchObject({
      mode: 'page',
      page: { name: 'port 词根页', note: 'port = 搬运' },
    })
    wrapper.unmount()
  })

  it('修正本页显示改动数量与原文对照，应用时返回修正结果', async () => {
    const wrapper = mount(AiWordBookDialog, {
      props: { modelValue: true, mode: 'fix', page },
      attachTo: document.body,
      global: { plugins: [ElementPlus] },
    })
    ;(await waitFor('[data-testid="ai-wordbook-generate"]')).click()
    await flushPromises()
    await nextTick()
    expect(document.body.textContent).toContain('1 条有改动')
    expect(document.body.textContent).toContain('原：export：出口')
    ;(await waitFor('[data-testid="ai-wordbook-apply"]')).click()
    await flushPromises()
    expect(wrapper.emitted('apply')?.[0]?.[0]).toMatchObject({
      mode: 'fix',
      fix: { words: [{ entryId: 'e1', explains: '出口；输出' }, { entryId: 'e2', explains: '进口' }] },
    })
    wrapper.unmount()
  })
})
