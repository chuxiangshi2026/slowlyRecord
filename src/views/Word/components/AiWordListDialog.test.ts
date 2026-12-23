// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { nextTick } from 'vue'
import { flushPromises, mount } from '@vue/test-utils'
import ElementPlus from 'element-plus'
import AiWordListDialog from './AiWordListDialog.vue'

const mocks = vi.hoisted(() => ({
  generateWordListDraft: vi.fn(),
  fixWordListDraft: vi.fn(),
}))

vi.mock('@/utils/ai-content-gen', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/utils/ai-content-gen')>()
  return {
    ...actual,
    generateWordListDraft: mocks.generateWordListDraft,
    fixWordListDraft: mocks.fixWordListDraft,
  }
})
vi.mock('element-plus', async (importOriginal) => {
  const actual = await importOriginal<typeof import('element-plus')>()
  return {
    ...actual,
    ElMessage: { success: vi.fn(), error: vi.fn(), warning: vi.fn(), info: vi.fn() },
  }
})

const scopeWords: any[] = [
  { _id: 'w1', text: 'apple', explains: '苹果', phonetic: '/ˈæpl/' },
  { _id: 'w2', text: 'book', explains: '', phonetic: '/bʊk/' },
  { _id: 'w3', text: 'desk', explains: 'desk', phonetic: '/desk/' },
]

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

describe('AiWordListDialog', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    document.body.innerHTML = ''
    mocks.generateWordListDraft.mockResolvedValue([
      { text: 'resilient', explains: '有韧性的', phonetic: '/rɪˈzɪliənt/', examples: [{ english: 'She is resilient.', chinese: '她很有韧性。' }] },
    ])
    mocks.fixWordListDraft.mockResolvedValue([
      { _id: 'w2', text: 'book', explains: '书；书籍', phonetic: '/bʊk/' },
      { _id: 'w3', text: 'desk', explains: '书桌', phonetic: '/desk/' },
    ])
  })

  afterEach(() => {
    document.body.innerHTML = ''
  })

  it('生成模式预览新词卡并一次性应用，已有单词传给去重', async () => {
    const wrapper = mount(AiWordListDialog, {
      props: {
        modelValue: true,
        mode: 'generate',
        bankName: '雅思词库',
        existingWords: ['apple', 'book'],
        scopeWords: [],
      },
      attachTo: document.body,
      global: { plugins: [ElementPlus] },
    })
    await inputText('[data-testid="ai-word-prompt"]', '雅思高频形容词')
    ;(await waitFor('[data-testid="ai-word-generate"]')).click()
    await flushPromises()
    await nextTick()
    expect(mocks.generateWordListDraft).toHaveBeenCalledWith(expect.objectContaining({
      prompt: '雅思高频形容词',
      bankName: '雅思词库',
      existingWords: ['apple', 'book'],
    }))
    expect(document.body.textContent).toContain('resilient')
    ;(await waitFor('[data-testid="ai-word-apply"]')).click()
    await flushPromises()
    expect(wrapper.emitted('apply')?.[0]?.[0]).toMatchObject({
      mode: 'generate',
      entries: [{ text: 'resilient', explains: '有韧性的' }],
    })
    wrapper.unmount()
  })

  it('修正模式默认只检查缺失/可疑项，预览原文对照后应用修正', async () => {
    const wrapper = mount(AiWordListDialog, {
      props: {
        modelValue: true,
        mode: 'fix',
        bankName: '默认词库',
        existingWords: [],
        scopeWords,
        scopeLabel: '当前筛选/列表 3 词',
      },
      attachTo: document.body,
      global: { plugins: [ElementPlus] },
    })
    await waitFor('[data-testid="ai-word-dialog"]')
    expect(document.body.textContent).toContain('待检查 2 词')
    ;(await waitFor('[data-testid="ai-word-generate"]')).click()
    await flushPromises()
    await nextTick()
    expect(mocks.fixWordListDraft).toHaveBeenCalledWith(expect.objectContaining({
      words: [
        { _id: 'w2', text: 'book', explains: '', phonetic: '/bʊk/', examples: undefined },
        { _id: 'w3', text: 'desk', explains: 'desk', phonetic: '/desk/', examples: undefined },
      ],
    }))
    expect(document.body.textContent).toContain('2 条有改动')
    expect(document.body.textContent).toContain('原：book：')
    ;(await waitFor('[data-testid="ai-word-apply"]')).click()
    await flushPromises()
    expect(wrapper.emitted('apply')?.[0]?.[0]).toMatchObject({
      mode: 'fix',
      fixed: [
        { _id: 'w2', explains: '书；书籍' },
        { _id: 'w3', explains: '书桌' },
      ],
    })
    wrapper.unmount()
  })
})
