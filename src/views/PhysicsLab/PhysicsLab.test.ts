// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { createMemoryHistory, createRouter } from 'vue-router'
import PhysicsLab from './PhysicsLab.vue'

vi.mock('@/utils/stats', () => ({ trackEvent: vi.fn() }))

const CircuitStub = { props: ['initialPreset'], template: '<div data-testid="stub-circuit">{{ initialPreset }}</div>' }
const OpticsStub = { props: ['initialPreset'], template: '<div data-testid="stub-optics">{{ initialPreset }}</div>' }
const MagnetismStub = { template: '<div data-testid="stub-magnetism" />' }
const AdventureStub = { props: ['initialLevel'], template: '<div data-testid="circuit-adventure-panel" />' }

async function mountAt(path: string) {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [{ path: '/physics-lab', component: PhysicsLab }],
  })
  await router.push(path)
  await router.isReady()
  const wrapper = mount(PhysicsLab, {
    global: {
      plugins: [router],
      stubs: {
        CircuitLab: CircuitStub,
        OpticsLab: OpticsStub,
        MagnetismLab: MagnetismStub,
        CircuitAdventurePanel: AdventureStub,
      },
    },
  })
  return { wrapper, router }
}

describe('科学实验室模式外壳', () => {
  it('默认自由实验，模式可切换，深链 preset 优先且手动切闯关会清除 preset', async () => {
    const { wrapper, router } = await mountAt('/physics-lab')
    expect(wrapper.find('h2').text()).toBe('科学实验室')
    expect(wrapper.find('[data-testid="lab-mode-free"]').attributes('aria-selected')).toBe('true')
    expect(wrapper.find('[data-testid="lab-scene-electricity"]').isVisible()).toBe(true)

    await wrapper.find('[data-testid="lab-mode-adventure"]').trigger('click')
    await flushPromises()
    expect(router.currentRoute.value.query.mode).toBe('adventure')
    expect(wrapper.find('[data-testid="circuit-adventure-panel"]').isVisible()).toBe(true)

    await router.push('/physics-lab?mode=adventure&preset=optics-lens')
    await flushPromises()
    expect(wrapper.find('[data-testid="lab-mode-free"]').attributes('aria-selected')).toBe('true')
    expect(wrapper.find('[data-testid="stub-optics"]').text()).toBe('optics-lens')

    await wrapper.find('[data-testid="lab-mode-adventure"]').trigger('click')
    await flushPromises()
    expect(router.currentRoute.value.query.preset).toBeUndefined()
    expect(router.currentRoute.value.query.mode).toBe('adventure')
    wrapper.unmount()
  })

  it('组件已挂载时切换 preset query 会同步场景；方向键只移动焦点不立即切换', async () => {
    const { wrapper, router } = await mountAt('/physics-lab?mode=adventure')
    await router.push('/physics-lab?preset=circuit-parallel')
    await flushPromises()
    expect(wrapper.find('[data-testid="stub-circuit"]').text()).toBe('circuit-parallel')

    const adventureElement = wrapper.find<HTMLButtonElement>('[data-testid="lab-mode-adventure"]').element
    const focusSpy = vi.spyOn(adventureElement, 'focus')
    await wrapper.find('[data-testid="lab-mode-free"]').trigger('keydown', { key: 'ArrowRight' })
    expect(wrapper.find('[data-testid="lab-mode-free"]').attributes('aria-selected')).toBe('true')
    expect(focusSpy).toHaveBeenCalled()
    wrapper.unmount()
  })
})
