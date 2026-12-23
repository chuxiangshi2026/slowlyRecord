// @vitest-environment jsdom
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'

const lifecycle = vi.hoisted(() => ({ showCallbacks: [] as Array<() => void> }))

vi.mock('@dcloudio/uni-app', () => ({
  onShow: (cb: () => void) => { lifecycle.showCallbacks.push(cb) },
}))
vi.mock('../../utils/memory-test-best', () => ({
  getMemoryTestBest: vi.fn(() => null),
}))

import FeaturesPage from './features.vue'
import { resetModuleVisibilityCache } from '../../utils/module-visibility'

let storage: Map<string, unknown>

function setupUni() {
  ;(globalThis as any).uni = {
    getStorageSync: vi.fn((key: string) => (storage.has(key) ? storage.get(key) : '')),
    setStorageSync: vi.fn((key: string, value: unknown) => { storage.set(key, value) }),
    removeStorageSync: vi.fn((key: string) => { storage.delete(key) }),
    navigateTo: vi.fn((args: { success?: () => void }) => { args.success?.(); return Promise.resolve() }),
    redirectTo: vi.fn((args: { success?: () => void }) => { args.success?.(); return Promise.resolve() }),
    switchTab: vi.fn((args: { success?: () => void }) => { args.success?.(); return Promise.resolve() }),
    navigateBack: vi.fn((args?: { success?: () => void }) => { args?.success?.(); return Promise.resolve() }),
    showActionSheet: vi.fn(),
  }
}

function mountFeatures() {
  const pinia = createPinia()
  setActivePinia(pinia)
  return mount(FeaturesPage, {
    global: {
      plugins: [pinia as any],
      stubs: { AppBackground: true },
    },
  })
}

beforeEach(() => {
  storage = new Map()
  lifecycle.showCallbacks = []
  resetModuleVisibilityCache()
  setupUni()
})

afterEach(() => {
  vi.restoreAllMocks()
  delete (globalThis as any).uni
})

describe('功能页重构', () => {
  it('默认渲染两列快捷入口，不单列单词学习 hub，且无「学习工具」平铺分组', () => {
    const wrapper = mountFeatures()
    const quickCards = wrapper.findAll('.quick-card')
    expect(quickCards.length).toBe(8)
    const quickTexts = quickCards.map((c) => c.text())
    expect(quickTexts).toContain('拼写练习')
    expect(quickTexts).toContain('翻译取词')

    const groupTitles = wrapper.findAll('.group-title').map((n) => n.text())
    expect(groupTitles).toContain('快捷入口')
    expect(groupTitles).not.toContain('学习工具')
    expect(groupTitles).toEqual(['快捷入口', '记忆空间', '知识与闯关'])

    expect(wrapper.find('.words-hub-group').exists()).toBe(false)
    expect(wrapper.find('.hub-row').exists()).toBe(false)
    expect(wrapper.find('.features-container').text()).not.toContain('错题本')
    expect(wrapper.find('[data-group="记忆空间"]').exists()).toBe(true)
    expect(wrapper.find('[data-group="记忆空间"]').text()).not.toContain('错题本')
  })

  it('编辑弹层：移除默认项、添加未选项、上移排序并保存后持久化且立即刷新', async () => {
    const wrapper = mountFeatures()
    await wrapper.find('[data-testid="quick-edit-btn"]').trigger('click')
    expect(wrapper.find('.quick-editor-sheet').exists()).toBe(true)

    // 移除默认项 dictation（初始第 1 项）
    await wrapper.find('[data-testid="toggle-dictation"]').trigger('click')
    // 添加未默认项 grapher（函数图像）与 wrong-words（错题本）
    await wrapper.find('[data-testid="toggle-grapher"]').trigger('click')
    await wrapper.find('[data-testid="toggle-wrong-words"]').trigger('click')

    // 未保存前页面快捷入口不变
    expect(wrapper.findAll('.quick-card')).toHaveLength(8)

    // 将末尾的 wrong-words 上移一位（移到 grapher 之前）
    await wrapper.find('[data-testid="move-up-wrong-words"]').trigger('click')
    // 边界点击无效果：首项 translate 的 up 不可再移
    await wrapper.find('[data-testid="move-up-translate"]').trigger('click')

    await wrapper.find('[data-testid="quick-save-btn"]').trigger('click')
    await flushPromises()
    expect(wrapper.find('.quick-editor-sheet').exists()).toBe(false)

    const expected = ['translate', 'text', 'number', 'phonetic', 'phonics', 'letter', 'add-content', 'wrong-words', 'grapher']
    expect(storage.get('home-quick-entries')).toEqual(expected)
    expect(wrapper.findAll('.quick-card').map((c) => c.attributes('data-id'))).toEqual(expected)
  })

  it('编辑弹层点取消不修改已保存数据', async () => {
    const wrapper = mountFeatures()
    await wrapper.find('[data-testid="quick-edit-btn"]').trigger('click')
    await wrapper.find('[data-testid="toggle-dictation"]').trigger('click')
    await wrapper.find('[data-testid="quick-cancel-btn"]').trigger('click')
    expect(wrapper.find('.quick-editor-sheet').exists()).toBe(false)
    expect(storage.has('home-quick-entries')).toBe(false)
    expect(wrapper.findAll('.quick-card')).toHaveLength(8)
  })

  it('关闭 text 模块后，快捷入口与「记忆空间」组均不出现诗词与文章', async () => {
    storage.set('sr-module-visibility', { text: false })
    const wrapper = mountFeatures()
    expect(wrapper.findAll('.quick-card').map((c) => c.attributes('data-id'))).not.toContain('text')
    expect(wrapper.find('[data-group="记忆空间"]').text()).not.toContain('诗词与文章')

    await wrapper.find('[data-testid="quick-edit-btn"]').trigger('click')
    expect(wrapper.find('.editor-row[data-id="text"]').exists()).toBe(false)
  })

  it('隐藏模块的已选快捷入口在编辑保存时保留，重新开启模块后恢复；取消不写存储', async () => {
    storage.set('home-quick-entries', ['text', 'dictation'])
    storage.set('sr-module-visibility', { text: false })
    const wrapper = mountFeatures()

    await wrapper.find('[data-testid="quick-edit-btn"]').trigger('click')
    await wrapper.find('[data-testid="toggle-grapher"]').trigger('click')
    await wrapper.find('[data-testid="quick-save-btn"]').trigger('click')

    const saved = storage.get('home-quick-entries') as string[]
    expect(saved).toContain('text')
    expect(saved).toEqual(['dictation', 'grapher', 'text'])

    storage.set('sr-module-visibility', { text: true })
    resetModuleVisibilityCache()
    lifecycle.showCallbacks.forEach((cb) => cb())
    await wrapper.vm.$nextTick()
    expect(wrapper.findAll('.quick-card').map((c) => c.attributes('data-id'))).toEqual(['dictation', 'grapher', 'text'])

    await wrapper.find('[data-testid="quick-edit-btn"]').trigger('click')
    await wrapper.find('[data-testid="toggle-dictation"]').trigger('click')
    await wrapper.find('[data-testid="quick-cancel-btn"]').trigger('click')
    expect(storage.get('home-quick-entries')).toEqual(['dictation', 'grapher', 'text'])
  })
})
