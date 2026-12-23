// @vitest-environment jsdom
import { describe, it, expect, beforeEach, vi } from 'vitest'
import { render, screen, fireEvent, waitFor } from '@testing-library/vue'
import ElementPlus from 'element-plus'
import { createPinia, setActivePinia } from 'pinia'
import { createRouter, createMemoryHistory } from 'vue-router'
import '@testing-library/jest-dom'
import NumberMemory from './NumberMemory.vue'
import type { NumberMemoryEntry } from '@/types/number-memory'

const state = vi.hoisted(() => ({
  entries: [] as NumberMemoryEntry[],
  associations: Array.from({ length: 10 }, (_, i) => ({ number: String(i), imageUrl: `img${i}`, description: `桩${i}`, source: 'preset' })),
  progress: null as any,
  addEntry: vi.fn(),
  push: vi.fn(),
  replace: vi.fn(),
  generateMnemonicText: vi.fn(),
}))

const storeMock = {
  get associations() { return state.associations },
  get associationCount() { return state.associations.length },
  get entries() { return state.entries },
  get sortedEntries() { return [...state.entries] },
  get dueEntries() { return state.entries },
  get rememberedCount() { return 0 },
  get currentPrompts() { return [] },
  loadAssociations: vi.fn(),
  loadEntries: vi.fn(),
  addEntry: state.addEntry,
  getTrainingHistory: vi.fn(() => []),
}

vi.mock('@/stores/numberMemory', () => ({ useNumberMemoryStore: () => storeMock }))
vi.mock('@/stores/words', () => ({ useWordsStore: () => ({ setLastVisitedPage: vi.fn() }) }))
vi.mock('@/utils/number-memory-db', () => ({
  getTrainingProgress: vi.fn(() => state.progress),
  clearTrainingProgress: vi.fn(() => { state.progress = null }),
  clearAllTrainingResults: vi.fn(),
}))
vi.mock('@/utils/ai-assist', () => ({ generateMnemonicText: state.generateMnemonicText }))
vi.mock('@/utils/ai-access', () => ({ getAiAccessStatus: () => ({ enabled: true, customAiReady: true }) }))
vi.mock('@/utils/use-ai-assistant-enabled', () => ({ useAiAssistantEnabled: () => ({ value: true }) }))
vi.mock('vue-router', async (importOriginal) => ({
  ...await importOriginal(),
  useRouter: () => ({ push: state.push, replace: state.replace }),
}))

async function setup(query: Record<string, string> = {}) {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [{ path: '/number-memory', component: NumberMemory }],
  })
  await router.push({ path: '/number-memory', query })
  await router.isReady()
  setActivePinia(createPinia())
  return render(NumberMemory, {
    global: {
      plugins: [router, ElementPlus],
      stubs: {
        TrainingHistory: true,
        QuickStartGuide: { template: '<div />' },
      },
    },
  })
}

describe('数字记忆工作台', () => {
  beforeEach(() => {
    localStorage.setItem('numberMemoryGuideShown', 'true')
    state.entries = []
    state.progress = null
    state.addEntry.mockReset()
    state.addEntry.mockImplementation(async (title, numbers, tags, description, kind, mnemonic) => {
      const doc: NumberMemoryEntry = {
        _id: `saved-${state.entries.length + 1}`, type: 'number_memory_entry', title, numbers,
        tags, description, kind, mnemonic, createdAt: Date.now(), updatedAt: Date.now(), reviewCount: 0, level: 1,
      }
      state.entries.unshift(doc)
      return { ok: true, doc }
    })
    state.generateMnemonicText.mockReset()
    state.generateMnemonicText.mockResolvedValue('钥匙推开大门，屋檐落下一把长梯')
    state.push.mockClear()
    state.replace.mockReset()
  })

  it('展示可操作的输入工作台和数字桩链，不再只显示入口卡片', async () => {
    await setup()
    expect(screen.getByRole('heading', { name: '数字记忆' })).toBeInTheDocument()
    expect(screen.getByLabelText('要记的数字')).toBeInTheDocument()
    expect(screen.getByText('数字桩联想')).toBeInTheDocument()
    expect(screen.queryByText('管理区')).not.toBeInTheDocument()
  })

  it('uTools 带 numbers 参数进入时直接预填工作台并清理 query', async () => {
    await setup({ numbers: '13912345678' })
    await waitFor(() => expect((screen.getByLabelText('要记的数字') as HTMLInputElement).value).toBe('13912345678'))
    expect(state.replace).toHaveBeenCalledWith(expect.objectContaining({ query: expect.objectContaining({ numbers: undefined }) }))
  })

  it('点击示例只载入草稿并实时生成两位桩链，不自动写库', async () => {
    await setup()
    await fireEvent.click(screen.getByRole('button', { name: '示例手机号（虚构）' }))
    expect((screen.getByLabelText('要记的数字') as HTMLInputElement).value).toBe('13800138000')
    expect(document.querySelector('[data-testid="workspace-peg-chain"]')).not.toBeNull()
    expect(document.querySelectorAll('.peg-node')).toHaveLength(6)
    expect(state.addEntry).not.toHaveBeenCalled()
  })

  it('保存并回忆会保存故事和类型，再只携带 entryId 跳转', async () => {
    await setup()
    await fireEvent.click(screen.getByRole('button', { name: '示例手机号（虚构）' }))
    await fireEvent.click(screen.getByRole('button', { name: '保存并回忆' }))
    await waitFor(() => expect(state.addEntry).toHaveBeenCalledTimes(1))
    expect(state.addEntry.mock.calls[0][5]).toBeTruthy()
    expect(state.push).toHaveBeenCalledWith({ path: '/number-memory/recall', query: { entryId: 'saved-1' } })
  })

  it('三个训练入口携带 mode 参数，整串回忆走独立路由', async () => {
    await setup()
    await fireEvent.click(screen.getByRole('button', { name: /认桩/ }))
    expect(state.push).toHaveBeenCalledWith({ path: '/number-memory/training', query: { mode: 'numberToImage' } })
    await fireEvent.click(screen.getByRole('button', { name: /随机挑战/ }))
    expect(state.push).toHaveBeenCalledWith({ path: '/number-memory/training', query: { mode: 'randomSequence' } })
  })

  it('AI 编成故事时把当前数字桩链放进自配模型请求', async () => {
    await setup()
    await fireEvent.click(screen.getByRole('button', { name: '示例手机号（虚构）' }))
    await fireEvent.click(screen.getByRole('button', { name: 'AI 编成故事' }))
    await waitFor(() => expect(state.generateMnemonicText).toHaveBeenCalledTimes(1))
    expect(String(state.generateMnemonicText.mock.calls[0][0])).toContain('对应数字桩')
    await waitFor(() => expect((screen.getByLabelText('联想故事') as HTMLTextAreaElement).value).toContain('钥匙推开大门'))
  })
})
