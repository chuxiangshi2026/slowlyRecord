// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { nextTick } from 'vue'
import { flushPromises, mount } from '@vue/test-utils'
import ElementPlus from 'element-plus'
import AiWordBookBookDialog from './AiWordBookBookDialog.vue'

const mocks = vi.hoisted(() => ({
  generateWordBookDraft: vi.fn(),
  fixWordBookPageDraft: vi.fn(),
  collectWordListIssues: vi.fn(() => [] as string[]),
  store: {
    sortedBooks: [] as any[],
    pages: [] as any[],
    chapters: [] as any[],
    createBook: vi.fn(),
    createChapter: vi.fn(),
    createPage: vi.fn(),
    deleteBook: vi.fn(),
    claimSampleBook: vi.fn(),
    updatePageContent: vi.fn(),
    chaptersOf: vi.fn(() => mocks.store.chapters),
  },
}))

vi.mock('@/utils/ai-content-gen', () => ({
  generateWordBookDraft: mocks.generateWordBookDraft,
  fixWordBookPageDraft: mocks.fixWordBookPageDraft,
  collectWordListIssues: mocks.collectWordListIssues,
}))
vi.mock('@/stores/wordBook', () => ({
  useWordBookStore: vi.fn(() => mocks.store),
}))
vi.mock('element-plus', async (importOriginal) => {
  const actual = await importOriginal<typeof import('element-plus')>()
  return {
    ...actual,
    ElMessage: { success: vi.fn(), error: vi.fn(), warning: vi.fn(), info: vi.fn() },
  }
})

async function waitFor(selector: string) {
  for (let i = 0; i < 30; i++) {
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

function mountDialog(mode: 'generate' | 'fix') {
  return mount(AiWordBookBookDialog, {
    props: { modelValue: true, mode },
    global: { plugins: [ElementPlus] },
  })
}

const page = {
  _id: 'page_1', type: 'wb_page', bookId: 'book_1', chapterId: 'chapter_1', name: 'port 词根页', order: 1,
  key: { type: 'root', value: 'port' }, words: [
    { entryId: 'e1', sourceId: 'w1', text: 'export', explains: '出口' },
    { entryId: 'e2', sourceId: 'w2', text: 'import', explains: '进口' },
  ],
  source: {}, level: 0, nextReviewAt: 0, ctime: 1, utime: 1,
} as any

describe('AiWordBookBookDialog', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    document.body.innerHTML = ''
    mocks.store.sortedBooks = [{ _id: 'book_1', name: '词根词缀' }]
    mocks.store.chapters = [{ _id: 'chapter_1', bookId: 'book_1', name: '第一章' }]
    mocks.store.pages = [page]
    mocks.generateWordBookDraft.mockResolvedValue({
      name: '考研词根词集',
      desc: '按词根编排',
      chapters: [{
        name: '第一章',
        pages: [{
          name: 'port 词根页',
          key: { type: 'root', value: 'port' },
          words: [{ sourceId: '', text: 'export', explains: '出口' }],
        }],
      }],
    })
    mocks.fixWordBookPageDraft.mockResolvedValue({
      name: 'port 词根页',
      key: { type: 'root', value: 'port' },
      words: [
        { entryId: 'e1', sourceId: 'w1', text: 'export', explains: '出口；输出' },
        { entryId: 'e2', sourceId: 'w2', text: 'import', explains: '进口' },
      ],
    })
    mocks.store.createBook.mockResolvedValue({ ok: true, item: { _id: 'book_new' } })
    mocks.store.createChapter.mockResolvedValue({ ok: true, item: { _id: 'chapter_new' } })
    mocks.store.createPage.mockResolvedValue({ ok: true })
    mocks.store.deleteBook.mockResolvedValue({ ok: true })
    mocks.store.claimSampleBook.mockResolvedValue({ ok: true })
    mocks.store.updatePageContent.mockResolvedValue({ ok: true })
  })

  afterEach(() => {
    document.body.innerHTML = ''
  })

  it('生成词集并创建章节与学习页', async () => {
    const wrapper = mountDialog('generate')
    await inputText('[data-testid="ai-book-prompt"]', '生成词根词缀词集')
    const genBtn = await waitFor('[data-testid="ai-book-generate"]')
    genBtn.click()
    await flushPromises()
    await nextTick()
    expect(mocks.generateWordBookDraft).toHaveBeenCalledWith({
      prompt: '生成词根词缀词集',
      chapterCount: 2,
      pagesPerChapter: 2,
      wordsPerPage: 8,
    })
    expect(await waitFor('[data-testid="ai-book-preview"]')).toBeTruthy()
    ;(await waitFor('[data-testid="ai-book-apply"]')).click()
    await flushPromises()
    await nextTick()
    expect(mocks.store.createBook).toHaveBeenCalledWith('考研词根词集', { desc: '按词根编排' })
    expect(mocks.store.createChapter).toHaveBeenCalledWith('book_new', '第一章')
    expect(mocks.store.createPage).toHaveBeenCalledWith(expect.objectContaining({
      bookId: 'book_new',
      chapterId: 'chapter_new',
      name: 'port 词根页',
      source: { bankName: 'AI 生成' },
    }))
    expect(wrapper.emitted('created')?.[0]).toEqual(['book_new'])
  })

  it('修正词集预览并写回学习页', async () => {
    const wrapper = mountDialog('fix')
    await inputText('[data-testid="ai-book-fix-prompt"]', '检查缺失')
    ;(await waitFor('[data-testid="ai-book-fix-generate"]')).click()
    await flushPromises()
    await nextTick()
    expect(mocks.fixWordBookPageDraft).toHaveBeenCalledWith(expect.objectContaining({
      pageName: 'port 词根页',
      prompt: '检查缺失',
    }))
    expect(await waitFor('[data-testid="ai-book-fix-preview"]')).toBeTruthy()
    ;(await waitFor('[data-testid="ai-book-fix-apply"]')).click()
    await flushPromises()
    await nextTick()
    expect(mocks.store.updatePageContent).toHaveBeenCalledWith('page_1', expect.objectContaining({
      name: 'port 词根页',
      words: expect.arrayContaining([expect.objectContaining({ explains: '出口；输出' })]),
    }))
    expect(wrapper.emitted('applied')).toBeTruthy()
  })
})
