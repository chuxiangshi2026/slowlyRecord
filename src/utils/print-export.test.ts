// @vitest-environment jsdom
import { describe, expect, it } from 'vitest'
import { buildPrintDocumentHtml, escapePrintHtml } from './print-export'
import { buildWordBookBodyHtml, buildWordBookPageBodyHtml, WORD_BOOK_PRINT_CSS } from './word-book-pdf'

describe('打印 / PDF 导出 HTML 生成', () => {
  it('个人默认带低透明度页脚标识（含导出日期），可切换关闭或开启平铺水印', () => {
    const html = buildPrintDocumentHtml({
      title: '测试 <标题>', bodyHtml: '<h1>内容</h1>', exportDate: '2026-12-21',
    })
    expect(html).toContain('<title>测试 &lt;标题&gt;</title>')
    expect(html).toContain('class="print-footer-mark"')
    expect(html).toContain('慢记 SlowRecap · 2026-12-21')
    expect(html).not.toContain('class="watermark-layer"')
    expect(html).toContain('@page { size: A4; margin: 14mm; }')

    const none = buildPrintDocumentHtml({ title: '无水印', bodyHtml: '<p>x</p>', watermark: 'none' })
    expect(none).not.toContain('class="print-footer-mark"')
    expect(none).not.toContain('class="watermark-layer"')

    const full = buildPrintDocumentHtml({ title: '分享稿', bodyHtml: '<p>x</p>', watermark: 'full' })
    expect(full).toContain('class="watermark-layer"')
    expect(full).not.toContain('class="print-footer-mark"')
    expect(full).toContain('data:image/svg+xml')
    const uri = /--sr-watermark: url\("([^"]+)"\)/.exec(full)?.[1] || ''
    expect(decodeURIComponent(uri)).toContain('慢记 SlowRecap')
    expect(decodeURIComponent(uri)).toContain('fill-opacity="0.09"')
  })

  it('兼容 boolean 水印参数与自定义水印文本、横向纸张', () => {
    expect(buildPrintDocumentHtml({ title: 'a', bodyHtml: '', watermark: true })).toContain('class="watermark-layer"')
    expect(buildPrintDocumentHtml({ title: 'a', bodyHtml: '', watermark: false })).not.toContain('class="print-footer-mark"')
    const html = buildPrintDocumentHtml({
      title: '横向', bodyHtml: '', watermark: 'full', watermarkText: '内部资料', landscape: true, extraCss: '.x{}',
    })
    const uri = /--sr-watermark: url\("([^"]+)"\)/.exec(html)?.[1] || ''
    expect(decodeURIComponent(uri)).toContain('内部资料')
    expect(html).toContain('@page { size: A4 landscape; margin: 14mm; }')
    expect(html).toContain('.x{}')
  })

  it('转义 HTML 特殊字符', () => {
    expect(escapePrintHtml('<a href="x">&')).toBe('&lt;a href=&quot;x&quot;&gt;&amp;')
  })
})

describe('词集 PDF 内容生成', () => {
  const page: any = {
    _id: 'p1', type: 'wb_page', bookId: 'b1', chapterId: 'c1', name: '短语页', order: 1,
    key: { type: 'root', value: 'port', description: '搬运' }, note: 'port = 搬运',
    words: [
      {
        text: 'take care of', explains: '照顾', phonetic: '/teɪk keə/', memoryTip: 'take 拿 + care 关心',
        examples: [{ english: 'Take care of yourself.', chinese: '照顾好自己。' }], note: '常用短语',
      },
      { text: 'export', explains: '<出口>', phonetic: '' },
    ],
    source: {}, level: 0, nextReviewAt: 0, ctime: 1, utime: 1,
  }

  it('学习页 PDF 包含页名、中心词根、构词提示、单词与例句，并保留短语空格', () => {
    const html = buildWordBookPageBodyHtml(page, '词根册')
    expect(html).toContain('短语页')
    expect(html).toContain('词根册 · 2 词')
    expect(html).toContain('词根：port（搬运）')
    expect(html).toContain('构词与演变：port = 搬运')
    expect(html).toContain('>take care of</span>')
    expect(html).toContain('/teɪk keə/')
    expect(html).toContain('Take care of yourself. — 照顾好自己。')
    expect(html).toContain('💡 take 拿 + care 关心')
    expect(html).toContain('备注：常用短语')
    expect(html).toContain('&lt;出口&gt;')
    expect(WORD_BOOK_PRINT_CSS).toContain('white-space: pre-wrap')
  })

  it('整本词集 PDF 按章节与页输出全部内容', () => {
    const book: any = { _id: 'b1', name: '词根册', desc: '常见词根', order: 1, ctime: 1, utime: 1 }
    const chapters: any[] = [
      { _id: 'c2', bookId: 'b1', name: '第二章', order: 2, levelSize: 5, levels: [], ctime: 1, utime: 1 },
      { _id: 'c1', bookId: 'b1', name: '第一章', order: 1, levelSize: 5, levels: [], ctime: 1, utime: 1 },
    ]
    const pages: any[] = [
      { ...page, _id: 'p2', chapterId: 'c2', name: '第二页', order: 1 },
      { ...page, _id: 'p1', chapterId: 'c1', name: '第一页', order: 1 },
    ]
    const html = buildWordBookBodyHtml(book, chapters, pages)
    expect(html).toContain('词根册')
    expect(html).toContain('常见词根 · 2 章 · 2 页')
    expect(html.indexOf('第一章')).toBeLessThan(html.indexOf('第二章'))
    expect(html).toContain('第一页')
    expect(html).toContain('第二页')
    expect(html).toContain('take care of')
  })
})


describe('公开内容强制水印判断与个人水印偏好', () => {
  it('内置示例、公开内容包、导入的分享词集标记为强制水印，普通个人词集不强制', async () => {
    const { isPublicShareWordBookPage, wordBookRequiresForcedWatermark } = await import('./word-book-pdf')
    const basePage: any = {
      _id: 'p', type: 'wb_page', bookId: 'b', chapterId: 'c', name: '页', order: 1,
      key: { type: 'text', value: '主题' }, words: [], source: {}, level: 0, nextReviewAt: 0, ctime: 1, utime: 1,
    }
    const book: any = { _id: 'b', name: '书', order: 1, ctime: 1, utime: 1 }
    expect(isPublicShareWordBookPage(basePage)).toBe(false)
    expect(wordBookRequiresForcedWatermark(book, [basePage])).toBe(false)
    expect(wordBookRequiresForcedWatermark({ ...book, isSample: true }, [basePage])).toBe(true)
    expect(isPublicShareWordBookPage({ ...basePage, source: { filter: { contentPack: true } } })).toBe(true)
    expect(isPublicShareWordBookPage({ ...basePage, source: { bankName: '导入词集' } })).toBe(true)
    expect(wordBookRequiresForcedWatermark(book, [basePage, { ...basePage, source: { filter: { contentPack: true } } }])).toBe(true)
  })

  it('个人 PDF 水印偏好默认开启，可持久化关闭并广播变更事件', async () => {
    const { readPdfWatermarkEnabled, writePdfWatermarkEnabled, PDF_WATERMARK_STORAGE_KEY } = await import('./pdf-export-preference')
    const store = new Map<string, string>()
    const storage = {
      getItem: (key: string) => store.get(key) ?? null,
      setItem: (key: string, value: string) => { store.set(key, value) },
    } as unknown as Storage
    expect(readPdfWatermarkEnabled(storage)).toBe(true)
    writePdfWatermarkEnabled(false, storage)
    expect(store.get(PDF_WATERMARK_STORAGE_KEY)).toBe('0')
    expect(readPdfWatermarkEnabled(storage)).toBe(false)
    writePdfWatermarkEnabled(true, storage)
    expect(readPdfWatermarkEnabled(storage)).toBe(true)
  })
})
