// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest'
import { mount } from '@vue/test-utils'
import KnowledgeMemory from './KnowledgeMemory.vue'

const push = vi.hoisted(() => vi.fn())
vi.mock('vue-router', () => ({ useRouter: () => ({ push }) }))
vi.mock('@/stores/knowledgeMemory', () => ({
  useKnowledgeMemoryStore: () => ({
    importedIds: [],
    packList: [],
    loadImportedIds: vi.fn(async () => undefined),
  }),
}))
vi.mock('@/views/TextMemory/components/KnowledgePackPanel.vue', () => ({
  default: { template: '<div class="pack-panel-stub" />' },
}))

describe('知识库科学实验室入口', () => {
  it('在知识库首页可见，并直接进入科学实验室', async () => {
    const wrapper = mount(KnowledgeMemory)
    const entry = wrapper.find('[data-testid="physics-lab-entry"]')
    expect(entry.exists()).toBe(true)
    expect(entry.text()).toContain('科学实验室')
    await entry.trigger('click')
    expect(push).toHaveBeenCalledWith('/physics-lab')
    wrapper.unmount()
  })
})
