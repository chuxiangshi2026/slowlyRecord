// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'

const lifecycle = vi.hoisted(() => ({
  load: undefined as ((query?: any) => void) | undefined,
  show: undefined as (() => void) | undefined,
}))

vi.mock('@dcloudio/uni-app', () => ({
  onLoad: (cb: (query?: any) => void) => { lifecycle.load = cb },
  onShow: (cb: () => void) => { lifecycle.show = cb },
  onUnload: vi.fn(),
}))

vi.mock('@/stores/useMobileWords', () => ({
  useMobileWords: () => ({
    allWords: [{ id: 'w-shop', word: 'shop', meaning: '商店；购物' }],
    words: [{ id: 'w-shop', word: 'shop', meaning: '商店；购物' }],
    bankList: [{ id: 'bank-current', name: '我的当前词库' }],
    currentBankId: 'bank-current',
    reviewWords: [],
    loadWords: vi.fn(() => Promise.resolve()),
    importWords: vi.fn(async () => ({ imported: [], updated: 0, success: true })),
  }),
}))
vi.mock('@/stores/useTextMemory', () => ({
  useTextMemory: () => ({ articles: [], dueArticleCount: 0, load: vi.fn() }),
}))
vi.mock('@/stores/useNumberMemory', () => ({
  useNumberMemory: () => ({ entries: [], dueEntries: [], load: vi.fn() }),
}))
vi.mock('@/stores/useMemoryPalace', () => ({
  useMemoryPalace: () => ({
    palaces: [], load: vi.fn(), dueCount: () => 0, getPalace: () => undefined, pegsOf: () => [],
  }),
}))
vi.mock('../../../utils/navigation', () => ({ openPage: vi.fn(() => Promise.resolve()) }))

import AssistantPage from './ai-assistant.vue'

let storage: Record<string, any>
let requestSpy: ReturnType<typeof vi.fn>

async function mountAssistant(query: Record<string, string> = {}) {
  const wrapper = mount(AssistantPage, {
    global: {
      mixins: [{ computed: { themeClass: () => '' } }],
      stubs: { AppBackground: true, picker: true },
    },
  })
  lifecycle.load?.(query)
  lifecycle.show?.()
  await flushPromises()
  return wrapper
}

beforeEach(() => {
  setActivePinia(createPinia())
  storage = {}
  requestSpy = vi.fn()
  vi.stubGlobal('uni', {
    getStorageSync: vi.fn((key: string) => storage[key] ?? ''),
    setStorageSync: vi.fn((key: string, value: any) => { storage[key] = value }),
    showToast: vi.fn(),
    navigateTo: vi.fn(),
    pageScrollTo: vi.fn(),
    setClipboardData: vi.fn(),
    request: requestSpy,
  })
})

afterEach(() => {
  vi.unstubAllGlobals()
  lifecycle.load = undefined
  lifecycle.show = undefined
})

describe('ai-assistant.vue 纯本地学习工具页', () => {
  it('只渲染本地工具，不含对话 tab、聊天输入框或模型配置区', async () => {
    const wrapper = await mountAssistant()
    expect(wrapper.find('.segment-bar').exists()).toBe(false)
    expect(wrapper.find('.chat-input').exists()).toBe(false)
    expect(wrapper.find('.model-bar').exists()).toBe(false)
    expect(wrapper.text()).toContain('本地学习工具')
    expect(wrapper.text()).not.toContain('AI 对话')
    expect(requestSpy).not.toHaveBeenCalled()
    wrapper.unmount()
  })

  it('本地规则助记在本机产出故事且不发起任何网络模型请求', async () => {
    const wrapper = await mountAssistant()
    await wrapper.findAll('.tool-head')[1].trigger('click')
    await wrapper.find('textarea.local-textarea').setValue('shop')
    await wrapper.find('.wide-btn').trigger('click')
    await flushPromises()

    expect((wrapper.find('.result-story').text() || '').length).toBeGreaterThan(0)
    expect(requestSpy).not.toHaveBeenCalled()
    wrapper.unmount()
  })

  it('带 keyword 参数进入时直接本地搜索已收藏单词，不走对话', async () => {
    const wrapper = await mountAssistant({ keyword: 'shop' })
    expect((wrapper.find('input.local-input').element as HTMLInputElement).value).toBe('shop')
    expect(wrapper.find('.hit-title').text()).toBe('shop')
    expect(wrapper.find('.chat-input').exists()).toBe(false)
    expect(requestSpy).not.toHaveBeenCalled()
    wrapper.unmount()
  })

  it('带 wordId 参数进入时自动填入本地规则助记', async () => {
    const wrapper = await mountAssistant({ wordId: 'w-shop' })
    expect((wrapper.find('textarea.local-textarea').element as HTMLTextAreaElement).value).toBe('shop')
    expect(wrapper.find('.result-story').exists()).toBe(true)
    expect(requestSpy).not.toHaveBeenCalled()
    wrapper.unmount()
  })
})
