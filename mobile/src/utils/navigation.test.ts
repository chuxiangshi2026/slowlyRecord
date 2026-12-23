import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { backToWords, goReview, goWords, openAddContentMenu, openPage } from './navigation'
import { resetModuleVisibilityCache } from './module-visibility'

let stack: Array<{ route: string }> = []

beforeEach(() => {
  stack = [{ route: 'pages/index/index' }]
  resetModuleVisibilityCache()
  ;(globalThis as any).getCurrentPages = () => stack
})

afterEach(() => {
  delete (globalThis as any).getCurrentPages
  delete (globalThis as any).uni
})

function mockUni(failNavigateTo = false) {
  const calls: Array<[string, any]> = []
  const uni = {
    switchTab: vi.fn((opts: any) => { calls.push(['switchTab', opts]); opts.success?.() }),
    redirectTo: vi.fn((opts: any) => {
      calls.push(['redirectTo', opts])
      stack[stack.length - 1] = { route: opts.url.slice(1).split('?')[0] }
      opts.success?.()
    }),
    navigateBack: vi.fn((opts: any) => {
      calls.push(['navigateBack', opts])
      stack = stack.slice(0, stack.length - (opts.delta || 1))
      opts.success?.()
    }),
    navigateTo: vi.fn((opts: any) => {
      calls.push(['navigateTo', opts])
      if (failNavigateTo) { opts.fail?.(new Error('depth')); return }
      stack.push({ route: opts.url.slice(1).split('?')[0] })
      opts.success?.()
    }),
  }
  ;(globalThis as any).uni = uni
  return { uni, calls }
}

describe('navigation 页面栈管理', () => {
  it('tab 页面统一使用 switchTab', async () => {
    const { uni } = mockUni()
    await openPage('/pages/features/features')
    expect(uni.switchTab).toHaveBeenCalledWith(expect.objectContaining({ url: '/pages/features/features' }))
  })

  it('栈中已有单词页时返回已有实例，不重复入栈', async () => {
    stack.push({ route: 'pages/words/words' }, { route: 'subPackages/a/a' })
    const { uni } = mockUni()
    await goWords()
    expect(uni.navigateBack).toHaveBeenCalledWith(expect.objectContaining({ delta: 1 }))
    expect(uni.navigateTo).not.toHaveBeenCalled()
  })

  it('带新 query 时使用 redirectTo 重建，避免复用旧筛选状态', async () => {
    stack.push({ route: 'pages/words/words' })
    const { uni } = mockUni()
    await goWords({ openFilter: 1 })
    expect(uni.redirectTo).toHaveBeenCalledWith(expect.objectContaining({ url: '/pages/words/words?openFilter=1' }))
  })

  it('单词复习往返不会保留重复复习页实例', async () => {
    const { uni } = mockUni()
    await goReview()
    await goReview()
    expect(uni.redirectTo).not.toHaveBeenCalled()
    expect(uni.navigateTo).toHaveBeenCalledTimes(1)
    expect(stack.map((p) => p.route)).toEqual(['pages/index/index', 'pages/review/review'])
  })

  it('从复习返回时优先回到单词栈；直接进入则安全替换到单词页', async () => {
    stack = [{ route: 'pages/index/index' }, { route: 'pages/words/words' }, { route: 'pages/review/review' }]
    const first = mockUni()
    await backToWords()
    expect(first.uni.navigateBack).toHaveBeenCalledWith(expect.objectContaining({ delta: 1 }))

    stack = [{ route: 'pages/review/review' }]
    const second = mockUni()
    await backToWords()
    expect(second.uni.redirectTo).not.toHaveBeenCalled()
    expect(second.uni.navigateTo).toHaveBeenCalled()
  })

  it('openAddContentMenu 保留添加单词并按模块开关同步过滤文案与跳转 URL', () => {
    let sheetOpts: any
    const navigateTo = vi.fn((opts: any) => opts.success?.())
    ;(globalThis as any).uni = {
      getStorageSync: vi.fn((key: string) =>
        key === 'sr-module-visibility' ? { text: false, number: false, palace: true, wordbook: false } : ''),
      navigateTo,
      redirectTo: vi.fn((opts: any) => opts.success?.()),
      switchTab: vi.fn((opts: any) => opts.success?.()),
      showActionSheet: vi.fn((opts: any) => { sheetOpts = opts }),
    }

    openAddContentMenu()
    expect(sheetOpts.itemList).toEqual(['添加单词', '新建记忆宫殿'])
    sheetOpts.success({ tapIndex: 0 })
    sheetOpts.success({ tapIndex: 1 })
    expect(navigateTo.mock.calls.map(([opts]) => opts.url)).toEqual([
      '/subPackages/pages-tools/add-word/add-word',
      '/subPackages/pages-memory/memory-palace/edit',
    ])

    ;(globalThis as any).uni.getStorageSync = vi.fn((key: string) =>
      key === 'sr-module-visibility' ? { text: true, number: true, palace: true, wordbook: true } : '')
    resetModuleVisibilityCache()
    openAddContentMenu()
    expect(sheetOpts.itemList).toEqual(['添加单词', '添加文章或诗词', '添加数字条目', '新建记忆宫殿', '新建词集学习页'])
    sheetOpts.success({ tapIndex: 4 })
    expect(navigateTo).toHaveBeenLastCalledWith(expect.objectContaining({
      url: '/subPackages/pages-memory/word-book/edit',
    }))
  })
})
