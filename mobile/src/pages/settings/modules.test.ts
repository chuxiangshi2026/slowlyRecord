// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { mount } from '@vue/test-utils'
import { nextTick } from 'vue'
import { createPinia, setActivePinia } from 'pinia'
import { MODULES, isModuleEnabled, setModuleEnabled } from '../../utils/module-visibility'
import ModulesPage from './modules.vue'

vi.mock('@dcloudio/uni-app', () => ({
  onLoad: vi.fn(),
  onShow: vi.fn(),
}))

describe('功能管理页', () => {
  let storage: Record<string, unknown>

  beforeEach(() => {
    setActivePinia(createPinia())
    storage = {}
    vi.stubGlobal('uni', {
      getStorageSync: vi.fn((key: string) => (key in storage ? storage[key] : '')),
      setStorageSync: vi.fn((key: string, value: unknown) => { storage[key] = value }),
    })
  })

  afterEach(() => {
    vi.unstubAllGlobals()
  })

  function mountPage() {
    return mount(ModulesPage, {
      global: {
        mixins: [{ computed: { themeClass: () => '' } }],
        stubs: { AppBackground: true },
      },
    })
  }

  const boolAttr = (value: string | undefined) => value === '' || value === 'true'

  it('渲染全部 MODULES 行，core 开关 disabled 且 checked', () => {
    const wrapper = mountPage()
    const rows = wrapper.findAll('.module-row')
    expect(rows).toHaveLength(MODULES.length)
    for (const mod of MODULES) {
      expect(wrapper.text()).toContain(mod.label)
      const row = rows.find((r) => r.attributes('data-module') === mod.id)!
      const sw = row.find('switch')
      if (mod.core) {
        expect(boolAttr(sw.attributes('disabled'))).toBe(true)
        expect(boolAttr(sw.attributes('checked'))).toBe(true)
      } else {
        expect(boolAttr(sw.attributes('disabled'))).toBe(false)
      }
    }
  })

  it('切换数字记忆后 setModuleEnabled 生效并刷新界面', async () => {
    setModuleEnabled('number', true)
    const wrapper = mountPage()
    const sw = wrapper.find('[data-module="number"]').find('switch')

    await sw.trigger('change', { detail: { value: false } })
    await nextTick()
    expect(isModuleEnabled('number')).toBe(false)
    expect(boolAttr(wrapper.find('[data-module="number"] switch').attributes('checked'))).toBe(false)

    await sw.trigger('change', { detail: { value: true } })
    await nextTick()
    expect(isModuleEnabled('number')).toBe(true)
    expect(boolAttr(wrapper.find('[data-module="number"] switch').attributes('checked'))).toBe(true)
  })
})
