// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { mount } from '@vue/test-utils'
import ContentPackPage from './packs.vue'

const mocks = vi.hoisted(() => ({
  importContentPack: vi.fn(),
}))

const pack = vi.hoisted(() => ({
  id: 'starter', version: 1, name: '构词入门', description: '预编排内容', file: 'starter.json',
  book: {
    name: '构词入门', desc: '预编排内容', chapters: [{
      name: '核心词根', order: 1,
      pages: [
        { name: 'act 篇', order: 1, key: { type: 'root', value: 'act' }, words: [{ text: 'act', explains: '行动' }] },
        { name: 'port 篇', order: 2, key: { type: 'root', value: 'port' }, words: [{ text: 'import', explains: '进口' }] },
      ],
    }],
  },
}))

vi.mock('@dcloudio/uni-app', () => ({
  onLoad: (callback: (options: any) => void) => callback({}),
  onShow: (callback: () => void) => callback(),
}))
vi.mock('./content-packs', () => ({ WORDBOOK_CONTENT_PACKS: [pack] }))
vi.mock('@/stores/useWordBook', () => ({
  useWordBook: () => ({
    sortedBooks: [],
    chaptersOf: () => [],
    load: vi.fn(),
    importContentPack: mocks.importContentPack,
  }),
}))

describe('移动端学习页库', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    vi.stubGlobal('uni', {
      showToast: vi.fn(),
      redirectTo: vi.fn(),
      navigateBack: vi.fn(),
    })
    mocks.importContentPack.mockReturnValue({
      ok: true,
      item: { bookId: 'book_new', chapterId: 'chapter_new', pageId: 'page_new', pageCount: 2 },
    })
  })

  it('导入勾选内容后直接进入首个学习页', async () => {
    const wrapper = mount(ContentPackPage, {
      global: {
        mixins: [{ computed: { themeClass: () => '' } }],
        stubs: {
          AppBackground: { template: '<div />' },
          'scroll-view': { template: '<div><slot /></div>' },
          picker: { template: '<div><slot /></div>' },
        },
      },
    })

    await wrapper.find('.import-button').trigger('click')
    expect(mocks.importContentPack).toHaveBeenCalledWith(pack.book, { type: 'new', name: '构词入门' }, ['0:0', '0:1'])
    expect(uni.redirectTo).toHaveBeenCalledWith({
      url: '/subPackages/pages-memory/word-book/page?pageId=page_new',
    })
  })
})
