// @vitest-environment jsdom
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { useMobileWords } from '@/stores/useMobileWords'


const lifecycle = vi.hoisted(() => ({ showCallbacks: [] as Array<() => void> }))

vi.mock('@dcloudio/uni-app', () => ({
  onShow: (cb: () => void) => { lifecycle.showCallbacks.push(cb) },
}))

vi.mock('@/stores/useMobileWords', async () => {
  const { ref } = await import('vue')
  const state = { words: ref<any[]>([]) }
  const store = {
    __state: state,
    currentBankId: 'default',
    get words() { return state.words.value },
    get allWords() { return state.words.value },
    get reviewWords() { return state.words.value.filter((word) => word.nextReviewTime <= Date.now()) },
    get wordCount() { return state.words.value.length },
    loadWords: vi.fn(async () => {}),
    getBankById: () => ({ id: 'default', name: '默认词库' }),
  }
  return { useMobileWords: () => store }
})

vi.mock('@/stores/useWordBook', () => ({
  useWordBook: () => ({ pages: [], dueCount: 0, load: vi.fn() }),
}))

import WordsHub from './words-hub.vue'

let storage: Record<string, unknown> = {}
let navigateToMock: ReturnType<typeof vi.fn>

function setupUni() {
  navigateToMock = vi.fn((args: { url: string; success?: () => void }) => {
    args.success?.()
    return Promise.resolve()
  })
  ;(globalThis as any).uni = {
    getStorageSync: vi.fn((key: string) => (key in storage ? storage[key] : '')),
    setStorageSync: vi.fn((key: string, value: unknown) => { storage[key] = value }),
    removeStorageSync: vi.fn((key: string) => { delete storage[key] }),
    navigateTo: navigateToMock,
    redirectTo: vi.fn((args: { success?: () => void }) => args.success?.()),
    switchTab: vi.fn((args: { success?: () => void }) => args.success?.()),
    navigateBack: vi.fn((args?: { success?: () => void }) => args?.success?.()),
  }
}

function mountHub() {
  const pinia = createPinia()
  setActivePinia(pinia)
  return mount(WordsHub, {
    global: {
      plugins: [pinia as any],
      stubs: { AppBackground: true },
    },
  })
}

beforeEach(() => {
  storage = {}
  lifecycle.showCallbacks = []
  setupUni()
})

afterEach(() => {
  vi.restoreAllMocks()
  delete (globalThis as any).uni
})

describe('单词学习二级菜单页', () => {
  it('默认渲染「学单词/练单词」两组共 6 行，含首字图标', () => {
    const wrapper = mountHub()
    const titles = wrapper.findAll('.hub-section-title').map((n) => n.text())
    expect(titles).toEqual(['学单词', '练单词'])
    const rows = wrapper.findAll('.hub-row')
    expect(rows).toHaveLength(6)
    expect(rows.map((r) => r.find('.hub-text').text())).toEqual([
      '单词列表', '词库管理', '词集', '拼写练习', '专注模式', '错题本',
    ])
    expect(rows.map((r) => r.find('.hub-icon-char').text())).toEqual(['单', '库', '集', '拼', '专', '错'])
  })

  it('点击一行调用 uni.navigateTo 跳转到对应 path', async () => {
    const wrapper = mountHub()
    await wrapper.findAll('.hub-row')[1].trigger('click')
    await flushPromises()
    expect(navigateToMock).toHaveBeenCalledWith(expect.objectContaining({
      url: '/subPackages/pages-data/wordbank/wordbank',
    }))
  })

  it('onShow 后按模块开关过滤词集', async () => {
    const wrapper = mountHub()
    storage['sr-module-visibility'] = { wordbook: false }
    for (const cb of lifecycle.showCallbacks) cb()
    await wrapper.vm.$nextTick()
    const texts = wrapper.findAll('.hub-row .hub-text').map((n) => n.text())
    expect(texts).toHaveLength(5)
    expect(texts).not.toContain('词集')
  })

  it('副标题展示词数、当前词库与错词计数', async () => {
    const wrapper = mountHub()
    const store = useMobileWords() as any
    store.__state.words.value = [
      { id: 'w1', word: 'apple', level: 1, reviewCount: 3 },
      { id: 'w2', word: 'banana', level: 5, reviewCount: 2 },
      { id: 'w3', word: 'cat', level: 12, reviewCount: 9 },
    ]
    await wrapper.vm.$nextTick()
    const rows = wrapper.findAll('.hub-row')
    expect(rows[0].find('.hub-desc').text()).toContain('3 词')
    expect(rows[1].find('.hub-desc').text()).toContain('当前词库')
    expect(rows[5].find('.hub-desc').text()).toBe('1 个错词待巩固')
  })
})
