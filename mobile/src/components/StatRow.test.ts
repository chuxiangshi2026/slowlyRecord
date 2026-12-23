// @vitest-environment jsdom
import { describe, it, expect } from 'vitest'
import { mount } from '@vue/test-utils'
import StatRow from './StatRow.vue'

describe('StatRow 统计条', () => {
  it('渲染数值/标签，支持 total 后缀与 active 高亮', () => {
    const wrapper = mount(StatRow, {
      props: {
        items: [
          { value: 3, label: '待复习', active: true },
          { value: 12, total: 26, label: '已掌握' },
        ],
      },
    })
    const cells = wrapper.findAll('.stat-cell')
    expect(cells).toHaveLength(2)
    expect(cells[0].find('.stat-num').classes()).toContain('active')
    expect(cells[0].find('.stat-label').text()).toBe('待复习')
    expect(cells[1].find('.stat-num').classes()).not.toContain('active')
    expect(cells[1].find('.stat-total').text()).toBe('/26')
    expect(cells[0].find('.stat-total').exists()).toBe(false)
  })
})
