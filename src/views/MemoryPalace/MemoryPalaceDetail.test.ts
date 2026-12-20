// @vitest-environment jsdom
// testTimeout: 挂载 ElementPlus + jsdom 渲染较重，全量并行跑时偶发 5s 默认超时，放宽到 30s
import { describe, it, expect, beforeEach, vi } from 'vitest'
import { render, screen, fireEvent, waitFor } from '@testing-library/vue'
import { createPinia, setActivePinia } from 'pinia'
import { createRouter, createMemoryHistory } from 'vue-router'
import ElementPlus, { ElMessage, ElMessageBox } from 'element-plus'
import '@testing-library/jest-dom'
import MemoryPalaceDetail from './MemoryPalaceDetail.vue'

vi.setConfig({ testTimeout: 30000 })

const hoisted = vi.hoisted(() => {
  const palace = {
    _id: 'palace-1',
    name: '测试宫殿',
    loci: [
      { order: 3, name: '阳台', description: '阳光充足' },
      { order: 1, name: '大门' },
      { order: 2, name: '客厅' },
    ],
    ctime: 1,
    utime: 1,
  }

  const pegs = [
    { _id: 'peg-1', palaceId: 'palace-1', locusOrder: 1, freeText: '自由文本' },
    { _id: 'peg-2', palaceId: 'palace-1', locusOrder: 2, contentRef: { type: 'text-article', articleId: 'a1', chunkIndex: 0 } },
  ]

  const textStore = {
    articles: [{ _id: 'a1', title: '文章一', content: '内容' }],
    loadArticles: vi.fn(() => Promise.resolve()),
  }

  const numberStore = {
    entries: [{ _id: 'n1', title: '测试数字', numbers: '123456', mnemonic: '测试助记' }],
    loadEntries: vi.fn(() => Promise.resolve()),
  }

  const store = {
    currentPalace: palace,
    pegs: [...pegs],
    loading: false,
    loadPalaces: vi.fn(() => Promise.resolve()),
    loadPegs: vi.fn(() => Promise.resolve()),
    getPegByLocus: vi.fn((order: number) => pegs.find(p => p.locusOrder === order)),
    mountArticle: vi.fn(() => Promise.resolve({ result: { ok: true }, mounted: 1, totalChunks: 1 })),
    mountFreeText: vi.fn(() => Promise.resolve({ ok: true })),
    unmountPeg: vi.fn(() => Promise.resolve({ ok: true })),
  }

  return { palace, pegs, store, textStore, numberStore }
})

vi.mock('@/stores/memoryPalace', () => ({
  useMemoryPalaceStore: vi.fn(() => hoisted.store),
}))

vi.mock('@/stores/textMemory', () => ({
  useTextMemoryStore: vi.fn(() => hoisted.textStore),
}))

vi.mock('@/stores/numberMemory', () => ({
  useNumberMemoryStore: vi.fn(() => hoisted.numberStore),
}))

vi.mock('@/utils/memory-palace-util', () => ({
  resolvePegContent: vi.fn((peg: any) => {
    if (peg?.contentRef) return { text: '引用内容', deleted: true, articleTitle: '文章一' }
    return { text: peg?.freeText || '', deleted: false }
  }),
  chunkArticleContent: vi.fn(() => ['chunk1', 'chunk2']),
}))

vi.mock('@/utils/memory-palace-srs', () => ({
  getPegLevel: vi.fn(() => 1),
  isMastered: vi.fn(() => false),
}))

vi.mock('element-plus', async (importOriginal) => {
  const actual = await importOriginal()
  return {
    ...(actual as any),
    ElMessage: {
      success: vi.fn(),
      error: vi.fn(),
      warning: vi.fn(),
      info: vi.fn(),
    },
    ElMessageBox: {
      confirm: vi.fn(() => Promise.resolve()),
    },
  }
})

vi.mock('@element-plus/icons-vue', () => ({
  ArrowLeft: { template: '<span>arrow-left</span>' },
  Close: { template: '<span>close</span>' },
  Collection: { template: '<span>collection</span>' },
  Edit: { template: '<span>edit</span>' },
  EditPen: { template: '<span>edit-pen</span>' },
  View: { template: '<span>view</span>' },
}))

async function setup(query = '') {
  const pinia = createPinia()
  setActivePinia(pinia)

  hoisted.store.pegs = [...hoisted.pegs]
  vi.clearAllMocks()
  hoisted.store.unmountPeg.mockImplementation(async (peg: any) => {
    hoisted.store.pegs = hoisted.store.pegs.filter((p: any) => p._id !== peg._id)
    return { ok: true }
  })

  const router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/', component: { template: '<div />' } },
      { path: '/memory-palace/:id', component: MemoryPalaceDetail },
    ],
  })
  await router.push(`/memory-palace/palace-1${query}`)
  await router.isReady()

  return render(MemoryPalaceDetail, {
    global: {
      // 注册 ElementPlus：否则 el-checkbox / el-button 只是未解析的标签，拿不到 role
      plugins: [pinia, router, ElementPlus],
    },
  })
}

describe('MemoryPalaceDetail', () => {
  it('按 order 排序展示桩序列', async () => {
    await setup()

    const orders = screen.getAllByText(/#[123]/).map(el => el.textContent)
    expect(orders).toEqual(['#1', '#2', '#3'])
    expect(screen.getByText('大门')).toBeInTheDocument()
    expect(screen.getByText('客厅')).toBeInTheDocument()
    expect(screen.getByText('阳台')).toBeInTheDocument()
  })

  it('引用内容已删除时显示兜底文案', async () => {
    await setup()
    expect(screen.getByText('内容已删除')).toBeInTheDocument()
  })

  it('点击解除挂载调用 store.unmountPeg 并移除挂载', async () => {
    await setup()

    const closeIcons = screen.getAllByText('close')
    // 只有已挂载的桩才显示 close 图标（大门、客厅）
    expect(closeIcons.length).toBeGreaterThanOrEqual(1)
    await fireEvent.click(closeIcons[0])

    await waitFor(() => {
      expect(hoisted.store.unmountPeg).toHaveBeenCalled()
    })
  })

  it('「只看未挂载」隐藏已挂载的桩，取消后恢复', async () => {
    await setup()

    expect(screen.getByText('大门')).toBeInTheDocument()
    expect(screen.getByText('客厅')).toBeInTheDocument()
    await fireEvent.click(screen.getByRole('checkbox'))

    await waitFor(() => {
      expect(screen.queryByText('大门')).not.toBeInTheDocument()
      expect(screen.queryByText('客厅')).not.toBeInTheDocument()
    })
    // 未挂载的桩仍展示
    expect(screen.getByText('阳台')).toBeInTheDocument()
    expect(screen.getByText('未挂载内容')).toBeInTheDocument()

    await fireEvent.click(screen.getByRole('checkbox'))
    await waitFor(() => {
      expect(screen.getByText('大门')).toBeInTheDocument()
    })
  })

  it('「全部解绑」确认后逐个解除全部挂载并给出提示', async () => {
    await setup()

    await fireEvent.click(screen.getByRole('button', { name: '全部解绑' }))

    await waitFor(() => {
      expect((ElMessage.success as any).mock.calls.some((call: any[]) =>
        String(call[0]).includes('已解除全部 2 条挂载'),
      )).toBe(true)
    })
    expect(hoisted.store.unmountPeg).toHaveBeenCalledTimes(2)
    expect((hoisted.store.unmountPeg as any).mock.calls[0][0]._id).toBe('peg-1')

    // 二次确认提示条数
    const [message, title] = (ElMessageBox.confirm as any).mock.calls[0]
    expect(message).toContain('全部 2 条挂载')
    expect(title).toBe('全部解绑')
  })

  it('「全部解绑」某条 DB 异常时不中断其余桩并提示失败数', async () => {
    await setup()

    // 第 2 条解绑模拟 reject（DB 异常），第 1 条正常
    hoisted.store.unmountPeg.mockImplementation(async (peg: any) => {
      if (peg._id === 'peg-2') throw new Error('DB 异常')
      hoisted.store.pegs = hoisted.store.pegs.filter((p: any) => p._id !== peg._id)
      return { ok: true }
    })

    await fireEvent.click(screen.getByRole('button', { name: '全部解绑' }))

    await waitFor(() => {
      expect((ElMessage.warning as any).mock.calls.some((call: any[]) =>
        String(call[0]).includes('已解除 1 条，1 条失败'),
      )).toBe(true)
    })
    // 即使第 2 条抛错，第 1 条仍被调用、循环未中断
    expect(hoisted.store.unmountPeg).toHaveBeenCalledTimes(2)
  })

  it('从文本记忆进入时预填文章，确认后调用切块挂载', async () => {
    await setup('?articleId=a1')

    expect(await screen.findByText('挂载文本记忆文章')).toBeInTheDocument()
    expect(hoisted.store.mountArticle).not.toHaveBeenCalled()
    await fireEvent.click(screen.getByRole('button', { name: '挂载' }))

    await waitFor(() => {
      expect(hoisted.store.mountArticle).toHaveBeenCalledWith(
        hoisted.palace,
        hoisted.textStore.articles[0],
        'sentence',
      )
    })
  })

  it('从数字条目进入时预填内容与助记，确认后挂到第一个空桩', async () => {
    await setup('?entryId=n1')

    expect(await screen.findByText('挂载自由文本')).toBeInTheDocument()
    const textarea = document.querySelector('.el-dialog textarea') as HTMLTextAreaElement
    expect(textarea.value).toBe('测试数字\n123456')
    expect(hoisted.store.mountFreeText).not.toHaveBeenCalled()
    await fireEvent.click(screen.getByRole('button', { name: '保存' }))

    await waitFor(() => {
      expect(hoisted.store.mountFreeText).toHaveBeenCalledWith(
        'palace-1',
        3,
        '测试数字\n123456',
        '测试助记',
      )
    })
  })
})
