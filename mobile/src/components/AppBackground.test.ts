/**
 * @vitest-environment jsdom
 */
import { describe, it, expect, vi } from 'vitest'
import { mount } from '@vue/test-utils'

vi.mock('../stores/useTheme', () => ({ useTheme: () => ({ isDark: false }) }))

import AppBackground from './AppBackground.vue'

describe('AppBackground', () => {
  it('默认不渲染背景图，避免全站古风壁纸与静态资源体积', () => {
    const wrapper = mount(AppBackground, { props: { variant: 'bamboo' } })
    expect(wrapper.find('image').exists()).toBe(false)
  })

  it('显式启用并提供图片来源时才渲染图片', () => {
    const wrapper = mount(AppBackground, {
      props: { enabled: true, src: '/static/custom-bg.jpg', variant: 'bamboo' },
    })
    expect(wrapper.find('image').attributes('src')).toBe('/static/custom-bg.jpg')
  })
})