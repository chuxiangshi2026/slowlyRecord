// @vitest-environment jsdom
import { describe, it, expect, beforeEach, vi } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import ElementPlus from 'element-plus'
import AiKnowledgePackPanel from './AiKnowledgePackPanel.vue'

const mocks = vi.hoisted(() => ({
  generateKnowledgePackDraft: vi.fn(),
  addCustomItem: vi.fn(),
  loadCustomItems: vi.fn(),
}))

vi.mock('@/utils/ai-content-gen', () => ({
  generateKnowledgePackDraft: mocks.generateKnowledgePackDraft,
}))
vi.mock('@/stores/knowledgeMemory', () => ({
  useKnowledgeMemoryStore: vi.fn(() => ({
    addCustomItem: mocks.addCustomItem,
    loadCustomItems: mocks.loadCustomItems,
  })),
}))
vi.mock('element-plus', async (importOriginal) => {
  const actual = await importOriginal<typeof import('element-plus')>()
  return {
    ...actual,
    ElMessage: { success: vi.fn(), error: vi.fn(), warning: vi.fn(), info: vi.fn() },
  }
})

describe('AiKnowledgePackPanel', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mocks.addCustomItem.mockResolvedValue({ ok: true })
    mocks.loadCustomItems.mockResolvedValue(undefined)
    mocks.generateKnowledgePackDraft.mockResolvedValue({
      name: '初中化学',
      description: '常见物质化学式',
      items: [
        { question: '水的化学式？', answer: 'H2O' },
        { question: '二氧化碳的化学式？', answer: 'CO2' },
      ],
    })
  })

  it('生成预览并逐条保存为自建知识集', async () => {
    const wrapper = mount(AiKnowledgePackPanel, {
      props: { defaultSetName: '化学' },
      global: { plugins: [ElementPlus] },
    })
    await wrapper.find('[data-testid="ai-knowledge-prompt"]').setValue('初中化学常见物质')
    await wrapper.find('[data-testid="ai-knowledge-generate"]').trigger('click')
    await flushPromises()
    expect(mocks.generateKnowledgePackDraft).toHaveBeenCalledWith({
      prompt: '初中化学常见物质',
      setName: '化学',
      count: 10,
    })
    expect(wrapper.find('[data-testid="ai-knowledge-preview"]').exists()).toBe(true)

    await wrapper.find('[data-testid="ai-knowledge-save"]').trigger('click')
    await flushPromises()
    expect(mocks.addCustomItem).toHaveBeenCalledTimes(2)
    expect(mocks.addCustomItem).toHaveBeenNthCalledWith(1, {
      setName: '化学',
      question: '水的化学式？',
      answer: 'H2O',
      tags: undefined,
    })
    expect(mocks.loadCustomItems).toHaveBeenCalled()
    expect(wrapper.emitted('saved')?.[0]).toEqual(['化学'])
  })
})
