// @vitest-environment jsdom
import { describe, it, expect, vi } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import ElementPlus, { ElRadioButton } from 'element-plus'
import { createPinia, setActivePinia } from 'pinia'
import ImageAssociationDialog from './ImageAssociationDialog.vue'
import type { NumberMemoryEntry } from '@/types/number-memory'

vi.mock('@/stores/numberMemory', () => ({
  useNumberMemoryStore: () => ({
    associations: [{ number: '39', imageUrl: '🐊', description: '鳄鱼', source: 'preset' }],
    getAssociation: (num: string) => num === '39' ? { number: '39', imageUrl: '🐊', description: '鳄鱼', source: 'preset' } : undefined,
  }),
}))

vi.mock('vue-router', () => ({ useRouter: () => ({ push: vi.fn() }) }))

const entry: NumberMemoryEntry = {
  _id: 'e1', type: 'number_memory_entry', title: '测试号码', numbers: '13912345678',
  kind: 'phone', tags: [], createdAt: 1, updatedAt: 1, reviewCount: 0,
}

describe('ImageAssociationDialog 分桩一致性', () => {
  it('11 位手机号按奇数位首段切分，并能回落推荐桩', async () => {
    setActivePinia(createPinia())
    const wrapper = mount(ImageAssociationDialog, {
      props: { modelValue: true, entry },
      global: { plugins: [ElementPlus] },
      attachTo: document.body,
    })
    await flushPromises()
    const gridRadio = wrapper.findAllComponents(ElRadioButton).find(item => item.text() === '网格展示')!
    await gridRadio.find('input').setValue(true)
    await flushPromises()

    const numbers = Array.from(document.querySelectorAll('.grid-number')).map(el => el.textContent?.trim())
    expect(numbers).toEqual(['1', '39', '12', '34', '56', '78'])
    wrapper.unmount()
  })
})
