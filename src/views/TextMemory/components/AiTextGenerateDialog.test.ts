// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { nextTick } from 'vue'
import { flushPromises, mount } from '@vue/test-utils'
import ElementPlus from 'element-plus'
import AiTextGenerateDialog from './AiTextGenerateDialog.vue'

const mocks = vi.hoisted(() => ({
  generateTextArticleDraft: vi.fn(),
  store: {
    addArticle: vi.fn(),
    updateArticle: vi.fn(),
  },
}))

vi.mock('@/utils/ai-content-gen', () => ({
  generateTextArticleDraft: mocks.generateTextArticleDraft,
}))
vi.mock('@/stores/textMemory', () => ({ useTextMemoryStore: () => mocks.store }))
vi.mock('element-plus', async (importOriginal) => {
  const actual = await importOriginal<typeof import('element-plus')>()
  return {
    ...actual,
    ElMessage: { success: vi.fn(), error: vi.fn(), warning: vi.fn(), info: vi.fn() },
  }
})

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

describe('AiTextGenerateDialog', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    document.body.innerHTML = ''
    mocks.store.addArticle.mockResolvedValue({
      success: true,
      data: { _id: 'article_new', title: '赤壁之战', content: '正文', tags: [], ctime: 1, utime: 1, reviewCount: 0 },
    })
    mocks.store.updateArticle.mockImplementation(async (article: any) => ({ success: true, data: article }))
    mocks.generateTextArticleDraft.mockResolvedValue({
      title: '赤壁之战',
      content: '公元208年，孙刘联军在赤壁击败曹操。',
      author: '',
      category: 'politics',
      tags: ['三国', '战役'],
      year: 208,
      era: '东汉末年',
      location: '赤壁',
      figures: [{ name: '周瑜', title: '都督' }],
    })
  })

  afterEach(() => {
    document.body.innerHTML = ''
  })

  it('生成新文本后可编辑并保存到文本记忆，包含事件字段', async () => {
    const wrapper = mount(AiTextGenerateDialog, {
      props: { modelValue: true, article: null },
      attachTo: document.body,
      global: { plugins: [ElementPlus] },
    })
    await inputText('[data-testid="ai-text-prompt"]', '生成赤壁之战事件条目')
    ;(await waitFor('[data-testid="ai-text-generate"]')).click()
    await flushPromises()
    await nextTick()

    expect(mocks.generateTextArticleDraft).toHaveBeenCalledWith({
      prompt: '生成赤壁之战事件条目',
      existing: undefined,
    })
    const titleInput = await waitFor('[data-testid="ai-text-title"]') as HTMLInputElement
    expect(titleInput.value).toBe('赤壁之战')
    const contentInput = await waitFor('[data-testid="ai-text-content"]') as HTMLTextAreaElement
    expect(contentInput.value).toContain('孙刘联军')
    expect(document.body.textContent).toContain('AI 已生成：分类：politics')
    expect(document.body.textContent).toContain('人物：周瑜')

    ;(await waitFor('[data-testid="ai-text-save"]')).click()
    await flushPromises()
    expect(mocks.store.addArticle).toHaveBeenCalledWith(expect.objectContaining({
      title: '赤壁之战',
      content: '公元208年，孙刘联军在赤壁击败曹操。',
      tags: ['三国', '战役'],
      category: 'politics',
      year: 208,
      era: '东汉末年',
      location: '赤壁',
      figures: [{ name: '周瑜', title: '都督' }],
    }))
    expect(wrapper.emitted('saved')?.[0]?.[0]).toMatchObject({ _id: 'article_new' })
    wrapper.unmount()
  })

  it('修改已有文本时带上原文与修改要求，保存调用 updateArticle 并保留 ID', async () => {
    const existing = {
      _id: 'article_1', title: '静夜思', content: '床前明月光', author: '李白',
      tags: ['诗'], ctime: 1, utime: 1, reviewCount: 1, category: 'poetry',
    } as any
    mocks.generateTextArticleDraft.mockResolvedValue({
      title: '静夜思', content: '床前看月光\n疑是地上霜', author: '李白', category: 'poetry', tags: ['诗'],
    })
    const wrapper = mount(AiTextGenerateDialog, {
      props: { modelValue: true, article: existing },
      attachTo: document.body,
      global: { plugins: [ElementPlus] },
    })
    await waitFor('[data-testid="ai-text-dialog"]')
    expect(document.body.textContent).toContain('AI 修改文本记忆')
    await inputText('[data-testid="ai-text-prompt"]', '扩写成四句')
    ;(await waitFor('[data-testid="ai-text-generate"]')).click()
    await flushPromises()
    await nextTick()
    expect(mocks.generateTextArticleDraft).toHaveBeenCalledWith({
      prompt: '扩写成四句',
      existing,
    })
    ;(await waitFor('[data-testid="ai-text-save"]')).click()
    await flushPromises()
    expect(mocks.store.updateArticle).toHaveBeenCalledWith(expect.objectContaining({
      _id: 'article_1',
      title: '静夜思',
      content: '床前看月光\n疑是地上霜',
      author: '李白',
      category: 'poetry',
    }))
    wrapper.unmount()
  })
})
