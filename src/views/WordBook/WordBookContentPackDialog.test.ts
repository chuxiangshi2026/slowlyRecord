// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen, waitFor } from '@testing-library/vue'
import ElementPlus from 'element-plus'
import WordBookContentPackDialog from './WordBookContentPackDialog.vue'

const mocks = vi.hoisted(() => ({
  importContentPack: vi.fn(),
  loadAll: vi.fn(async () => {}),
  list: vi.fn(),
  load: vi.fn(),
}))

const meta = {
  id: 'starter', version: 1, name: '构词入门', description: '预编排内容', file: 'starter.json',
}
const book = {
  name: '构词入门', desc: '预编排内容', chapters: [{
    name: '核心词根', order: 1,
    pages: [
      { name: 'act 篇', order: 1, key: { type: 'root', value: 'act' }, words: [{ text: 'act', explains: '行动' }] },
      { name: 'port 篇', order: 2, key: { type: 'root', value: 'port' }, words: [{ text: 'import', explains: '进口' }] },
    ],
  }],
}

vi.mock('@/utils/word-book-content-pack', () => ({
  listWordBookContentPacks: mocks.list,
  loadWordBookContentPack: mocks.load,
}))
vi.mock('@/stores/wordBook', () => ({
  useWordBookStore: () => ({
    sortedBooks: [],
    chaptersOf: () => [],
    loadAll: mocks.loadAll,
    importContentPack: mocks.importContentPack,
  }),
}))
vi.mock('@/utils/stats', () => ({ trackEvent: vi.fn() }))
vi.mock('element-plus', async (importOriginal) => {
  const actual = await importOriginal<typeof import('element-plus')>()
  return { ...actual, ElMessage: { success: vi.fn(), error: vi.fn() } }
})

describe('学习页内容包导入弹窗', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mocks.list.mockResolvedValue([meta])
    mocks.load.mockResolvedValue(book)
    mocks.importContentPack.mockResolvedValue({
      ok: true,
      item: { bookId: 'book_new', chapterId: 'chapter_new', pageId: 'page_new', pageCount: 1 },
    })
  })

  it('勾选页面后导入新词集并发出首个直接学习目标', async () => {
    const rendered = render(WordBookContentPackDialog, {
      props: { modelValue: true },
      global: { plugins: [ElementPlus] },
    })

    await screen.findByText('核心词根')
    await fireEvent.click(screen.getByRole('checkbox', { name: /act 篇/ }))
    await fireEvent.click(screen.getByRole('button', { name: '导入并开始学习' }))

    await waitFor(() => expect(mocks.importContentPack).toHaveBeenCalledWith(
      book,
      { type: 'new', name: '构词入门' },
      ['0:1'],
    ))
    expect(rendered.emitted('imported')?.[0]).toEqual([{
      bookId: 'book_new', chapterId: 'chapter_new', pageId: 'page_new', pageCount: 1,
    }])
  })
})
