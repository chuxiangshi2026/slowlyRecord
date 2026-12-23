// @vitest-environment jsdom
import { describe, expect, it } from 'vitest'
import { mount } from '@vue/test-utils'
import ElementPlus from 'element-plus'
import AiInlineAction from './AiInlineAction.vue'

describe('AiInlineAction', () => {
  it('渲染短文案、点击抛事件，loading 时禁用', async () => {
    const wrapper = mount(AiInlineAction, {
      props: { label: '生成助记' },
      global: { plugins: [ElementPlus] },
    })
    expect(wrapper.text()).toContain('生成助记')
    await wrapper.find('button').trigger('click')
    expect(wrapper.emitted('click')).toHaveLength(1)

    const loading = mount(AiInlineAction, {
      props: { label: '生成助记', loading: true },
      global: { plugins: [ElementPlus] },
    })
    expect(loading.find('button').attributes('disabled')).toBeDefined()
  })
})
