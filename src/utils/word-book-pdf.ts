import type { WordBookBook, WordBookChapter, WordBookKeyType, WordBookPage, WordBookWord } from '@/types/word-book'
import { escapePrintHtml } from './print-export'


/** 页面内容来自公开内容包或导入的分享词集：导出时强制每页水印 */
export function isPublicShareWordBookPage(page: WordBookPage): boolean {
  const filter = (page.source as { filter?: Record<string, unknown> } | undefined)?.filter
  return filter?.contentPack === true || page.source?.bankName === '导入词集'
}

/** 整本词集是否包含内置示例/分享/公开内容包（需要强制每页水印） */
export function wordBookRequiresForcedWatermark(book: WordBookBook, pages: WordBookPage[]): boolean {
  return !!book.isSample || pages.some(page => isPublicShareWordBookPage(page))
}

const KEY_TYPE_LABEL: Record<WordBookKeyType, string> = {
  letters: '拼写联想',
  root: '词根',
  prefix: '前缀',
  suffix: '后缀',
  phonetic: '音标',
  text: '主题',
}

export const WORD_BOOK_PRINT_CSS = `
.wb-doc { color: #1f2937; }
.wb-page-block { page-break-inside: avoid; margin-bottom: 18px; }
.wb-page-head { margin-bottom: 8px; border-bottom: 1px solid #d1d5db; padding-bottom: 6px; }
.wb-key-line { color: #52796f; font-weight: 600; font-size: 11pt; }
.wb-note { color: #4b5563; font-size: 10.5pt; margin-top: 4px; }
.wb-word-list { display: flex; flex-direction: column; gap: 8px; margin-top: 8px; }
.wb-word { border: 1px solid #d1d5db; border-radius: 6px; padding: 7px 9px; page-break-inside: avoid; }
.wb-word-head { display: flex; flex-wrap: wrap; align-items: baseline; gap: 8px; }
.wb-word-text { font-weight: 700; font-size: 12pt; white-space: pre-wrap; word-break: break-word; }
.wb-phonetic { color: #6b7280; font-size: 10pt; }
.wb-explains { font-size: 10.5pt; }
.wb-example { color: #4b5563; font-size: 10pt; margin-top: 3px; }
.wb-tip, .wb-word-note { color: #4b5563; font-size: 10pt; margin-top: 2px; }
.wb-empty { color: #6b7280; font-size: 10.5pt; }
`

function renderWord(word: WordBookWord): string {
  const examples = (word.examples || [])
    .filter(example => example && (example.english || example.chinese))
    .map(example => `<div class="wb-example">${escapePrintHtml(example.english)}${example.chinese ? ` — ${escapePrintHtml(example.chinese)}` : ''}</div>`)
    .join('')
  return [
    '<div class="wb-word">',
    '<div class="wb-word-head">',
    `<span class="wb-word-text">${escapePrintHtml(word.text)}</span>`,
    word.phonetic ? `<span class="wb-phonetic">${escapePrintHtml(word.phonetic)}</span>` : '',
    `<span class="wb-explains">${escapePrintHtml(word.explains || '')}</span>`,
    '</div>',
    word.memoryTip ? `<div class="wb-tip">💡 ${escapePrintHtml(word.memoryTip)}</div>` : '',
    examples,
    word.note ? `<div class="wb-word-note">备注：${escapePrintHtml(word.note)}</div>` : '',
    '</div>',
  ].join('')
}

export function buildWordBookPageBodyHtml(page: WordBookPage, bookName?: string): string {
  const keyLabel = KEY_TYPE_LABEL[page.key?.type] || '主题'
  const keyValue = page.key?.value || ''
  const words = Array.isArray(page.words) ? page.words : []
  const wordsHtml = words.length
    ? `<div class="wb-word-list">${words.map(renderWord).join('')}</div>`
    : '<p class="wb-empty">本页暂无单词</p>'
  return [
    '<div class="wb-doc">',
    '<div class="wb-page-block">',
    '<div class="wb-page-head">',
    `<h1>${escapePrintHtml(page.name || '学习页')}</h1>`,
    `<p class="sr-meta">${bookName ? `${escapePrintHtml(bookName)} · ` : ''}${words.length} 词 · 慢记词集</p>`,
    `<div class="wb-key-line">${escapePrintHtml(keyLabel)}：${escapePrintHtml(keyValue)}${page.key?.description ? `（${escapePrintHtml(page.key.description)}）` : ''}</div>`,
    page.note ? `<div class="wb-note">构词与演变：${escapePrintHtml(page.note)}</div>` : '',
    '</div>',
    wordsHtml,
    '</div>',
    '</div>',
  ].join('\n')
}

export function buildWordBookBodyHtml(
  book: WordBookBook,
  chapters: WordBookChapter[],
  pages: WordBookPage[],
): string {
  const sortedChapters = [...chapters].sort((a, b) => a.order - b.order || a.ctime - b.ctime)
  const blocks = sortedChapters.map(chapter => {
    const chapterPages = pages
      .filter(page => page.chapterId === chapter._id)
      .sort((a, b) => a.order - b.order || a.ctime - b.ctime)
    const pagesHtml = chapterPages.map(page => {
      const keyLabel = KEY_TYPE_LABEL[page.key?.type] || '主题'
      const words = Array.isArray(page.words) ? page.words : []
      return [
        '<div class="wb-page-block">',
        '<div class="wb-page-head">',
        `<h2>${escapePrintHtml(page.name || '学习页')}</h2>`,
        `<div class="wb-key-line">${escapePrintHtml(keyLabel)}：${escapePrintHtml(page.key?.value || '')}${page.key?.description ? `（${escapePrintHtml(page.key.description)}）` : ''}</div>`,
        page.note ? `<div class="wb-note">构词与演变：${escapePrintHtml(page.note)}</div>` : '',
        '</div>',
        words.length ? `<div class="wb-word-list">${words.map(renderWord).join('')}</div>` : '<p class="wb-empty">本页暂无单词</p>',
        '</div>',
      ].join('')
    }).join('')
    return `<section class="wb-chapter-block"><h3>${escapePrintHtml(chapter.name || '未命名章节')}</h3>${pagesHtml || '<p class="wb-empty">本章节暂无学习页</p>'}</section>`
  }).join('')
  const totalPages = sortedChapters.reduce((sum, chapter) => sum + pages.filter(page => page.chapterId === chapter._id).length, 0)
  return [
    '<div class="wb-doc">',
    `<h1>${escapePrintHtml(book.name || '词集')}</h1>`,
    `<p class="sr-meta">${book.desc ? `${escapePrintHtml(book.desc)} · ` : ''}${sortedChapters.length} 章 · ${totalPages} 页 · 慢记词集</p>`,
    blocks || '<p class="wb-empty">词集暂无内容</p>',
    '</div>',
  ].join('\n')
}
