// 临时调试文件，跑完即删
import { describe, it, expect, vi } from 'vitest'
import { setActivePinia, createPinia } from 'pinia'

const db = vi.hoisted(() => ({
  books: [] as any[],
  chapters: [] as any[],
  pages: [] as any[],
  okay: { ok: true } as any,
}))

vi.mock('@/utils/word-book-db', () => ({
  getAllBooks: vi.fn(async () => db.books),
  getAllChapters: vi.fn(async () => db.chapters),
  getAllPages: vi.fn(async () => db.pages),
  saveBook: vi.fn(async (doc: any) => { db.books = [...db.books.filter(b => b._id !== doc._id), doc]; return db.okay }),
  saveChapter: vi.fn(async (doc: any) => { db.chapters = [...db.chapters.filter(c => c._id !== doc._id), doc]; return db.okay }),
  savePage: vi.fn(async (doc: any) => { db.pages = [...db.pages.filter(p => p._id !== doc._id), doc]; return db.okay }),
  removeBookCascade: vi.fn(async () => ({ ok: true })),
  removeChapterCascade: vi.fn(async () => ({ ok: true })),
  removePage: vi.fn(async () => ({ ok: true })),
}))

import { useWordBookStore } from './wordBook'
import { schedulePageReview } from '@/utils/word-book'

describe('debug', () => {
  it('trace completePage', async () => {
    setActivePinia(createPinia())
    const store = useWordBookStore()
    const book = (await store.createBook('b')).item!
    const chapter = (await store.createChapter(book._id, 'c')).item!
    const page = (await store.createPage({
      bookId: book._id, chapterId: chapter._id, name: 'p',
      key: { type: 'root', value: 'old' },
      words: ['a', 'b', 'c'].map((t, i) => ({ entryId: `e${i}`, sourceId: `s${i}`, text: t, explains: t })),
      source: {},
    })).item!
    console.log('page words length:', page.words.length)
    console.log('schedulePageReview direct:', schedulePageReview(page, 2, 1000))
    const result = await store.completePage(page._id, 2)
    console.log('completePage result item:', JSON.stringify(result.item))
    expect(true).toBe(true)
  })
})
