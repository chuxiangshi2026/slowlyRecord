// @vitest-environment jsdom
import { describe, it, expect, beforeEach, vi } from 'vitest'
import { render, screen, fireEvent, waitFor } from '@testing-library/vue'
import ElementPlus from 'element-plus'
import { createPinia, setActivePinia } from 'pinia'
import { createRouter, createMemoryHistory } from 'vue-router'
import '@testing-library/jest-dom'
import NumberRecall from './NumberRecall.vue'
import type { NumberMemoryEntry } from '@/types/number-memory'

const mocks = vi.hoisted(() => ({
  store: {
    entries: [] as NumberMemoryEntry[],
    associations: [],
    dueEntries: [] as NumberMemoryEntry[],
    loadEntries: vi.fn(),
    loadAssociations: vi.fn(),
    reviewEntryOnce: vi.fn(() => Promise.resolve({ ok: true })),
    saveResult: vi.fn(() => Promise.resolve({ ok: true })),
  },
  push: vi.fn(),
}))

vi.mock('@/stores/numberMemory', () => ({ useNumberMemoryStore: () => mocks.store }))
vi.mock('vue-router', async (importOriginal) => ({
  ...await importOriginal(),
  useRouter: () => ({ push: mocks.push }),
}))
vi.mock('element-plus', async (importOriginal) => ({
  ...await importOriginal(),
  ElMessage: { success: vi.fn(), warning: vi.fn(), error: vi.fn() },
}))

function makeEntry(id: string, numbers: string, title: string): NumberMemoryEntry {
  return { _id: id, type: 'number_memory_entry', title, numbers, kind: 'custom', tags: [], createdAt: 1, updatedAt: 1, reviewCount: 0, level: 3 }
}

async function setup(query: Record<string, string>, entries = [makeEntry('a', '13800138000', '号码A'), makeEntry('b', '20260902', '日期B')]) {
  mocks.store.entries = entries
  mocks.store.dueEntries = entries.slice(0, 1)
  vi.clearAllMocks()
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/', component: { template: '<div />' } },
      { path: '/number-memory/recall', component: NumberRecall },
    ],
  })
  await router.push({ path: '/number-memory/recall', query })
  await router.isReady()
  setActivePinia(createPinia())
  return render(NumberRecall, { global: { plugins: [router, ElementPlus] } })
}

describe('NumberRecall 整串回忆', () => {
  beforeEach(() => localStorage.clear())

  it('到期复习直接进入隐藏回忆，不提前展示完整数字', async () => {
    await setup({ due: '1' })
    expect(await screen.findByLabelText('回忆答案')).toBeInTheDocument()
    expect(screen.queryByText('13800138000', { exact: true })).not.toBeInTheDocument()
  })

  it('单条新学先展示数字，开始回忆后输入判分并结算一次', async () => {
    await setup({ entryId: 'a' })
    expect(await screen.findByText('13800138000', { exact: true })).toBeInTheDocument()
    await fireEvent.click(await screen.findByRole('button', { name: '开始回忆' }))
    const input = await screen.findByLabelText('回忆答案')
    await fireEvent.update(input, '138 0013 8000')
    const form = input.closest('form')!
    await fireEvent.submit(form)
    await fireEvent.submit(form)
    expect(await screen.findByText('回答正确')).toBeInTheDocument()
    expect(mocks.store.reviewEntryOnce).toHaveBeenCalledTimes(1)
    expect(mocks.store.reviewEntryOnce).toHaveBeenCalledWith('a', true, false)
    await fireEvent.click(screen.getByRole('button', { name: '查看本轮结果' }))
    expect(await screen.findByText(/答对 1 \/ 1 条/)).toBeInTheDocument()
  })

  it('使用提示后即使答对也按未独立掌握结算', async () => {
    await setup({ entryId: 'a' })
    await fireEvent.click(await screen.findByRole('button', { name: '开始回忆' }))
    await fireEvent.click(await screen.findByRole('button', { name: '提示' }))
    await fireEvent.update(screen.getByLabelText('回忆答案'), '13800138000')
    await fireEvent.click(screen.getByRole('button', { name: '提交答案' }))
    expect(await screen.findByText(/使用了提示/)).toBeInTheDocument()
    expect(mocks.store.reviewEntryOnce).toHaveBeenCalledWith('a', true, true)
  })

  it('完成一轮后保存 entryRecall 训练结果并支持错题重练', async () => {
    await setup({ due: '1' }, [makeEntry('a', '123456', '数字A')])
    await fireEvent.update(await screen.findByLabelText('回忆答案'), '999999')
    await fireEvent.click(screen.getByRole('button', { name: '提交答案' }))
    await fireEvent.click(await screen.findByRole('button', { name: '查看本轮结果' }))
    await waitFor(() => expect(mocks.store.saveResult).toHaveBeenCalledWith(
      'entryRecall', 1, 0, expect.any(Number), expect.any(Array),
    ))
    await fireEvent.click(screen.getByRole('button', { name: '重练错题' }))
    expect(await screen.findByLabelText('回忆答案')).toBeInTheDocument()
  })
})
