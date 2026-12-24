// @vitest-environment jsdom
import { describe, expect, it, vi, beforeEach } from 'vitest'
import { mount } from '@vue/test-utils'
import { defineComponent, h } from 'vue'
import ErrorBoundary from './ErrorBoundary.vue'

const mocks = vi.hoisted(() => ({ push: vi.fn(), trackError: vi.fn(async () => {}) }))
vi.mock('vue-router', () => ({ useRouter: () => ({ push: mocks.push }) }))
vi.mock('@/utils/stats', () => ({ trackError: mocks.trackError }))

const BrokenChild = defineComponent({
  props: { fail: Boolean },
  setup(props) {
    return () => {
      if (props.fail) throw new Error('模拟渲染崩溃')
      return h('div', { class: 'healthy-child' }, '正常页面内容')
    }
  },
})

describe('ErrorBoundary 错误边界', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('子树渲染崩溃时显示恢复卡片且不波及外层导航，点重试恢复内容，返回按钮跳单词页', async () => {
    const errSpy = vi.spyOn(console, 'error').mockImplementation(() => {})
    const wrapper = mount({
      setup() {
        const state = { fail: true }
        return { state }
      },
      render() {
        return h('div', { class: 'outer-shell' }, [
          h('div', { class: 'outer-nav' }, '顶部导航保持可见'),
          h(ErrorBoundary, null, { default: () => h(BrokenChild, { fail: this.state.fail }) }),
        ])
      },
    }, { attachTo: document.body })

    await new Promise(r => setTimeout(r, 30))
    expect(wrapper.find('.err-boundary-card').exists()).toBe(true)
    expect(wrapper.find('.outer-nav').text()).toBe('顶部导航保持可见')
    expect(mocks.trackError).toHaveBeenCalled()

    await wrapper.findAll('button').find(b => b.text() === '返回单词列表')!.trigger('click')
    expect(mocks.push).toHaveBeenCalledWith('/word')

    // 通过 vm 修改父 state
    ;(wrapper.vm as any).state.fail = false
    await wrapper.findAll('button').find(b => b.text() === '重新加载本页')!.trigger('click')
    await new Promise(r => setTimeout(r, 30))
    expect(wrapper.find('.healthy-child').exists()).toBe(true)
    errSpy.mockRestore()
    wrapper.unmount()
  })

  it('compact 模式显示紧凑错误提示与重试按钮', async () => {
    const errSpy = vi.spyOn(console, 'error').mockImplementation(() => {})
    const Broken = defineComponent({ setup() { return () => { throw new Error('弹窗崩溃') } } })
    const wrapper = mount(ErrorBoundary, {
      props: { compact: true },
      slots: { default: () => h(Broken) },
      attachTo: document.body,
    })
    await new Promise(r => setTimeout(r, 30))
    expect(wrapper.text()).toContain('组件加载异常')
    expect(wrapper.text()).toContain('重试')
    errSpy.mockRestore()
    wrapper.unmount()
  })

  it('事件回调里的异常不触发整页兜底卡（页面内容保留），并冒泡给全局 errorHandler', async () => {
    const errSpy = vi.spyOn(console, 'error').mockImplementation(() => {})
    const appErrs: unknown[] = []
    const ClickBoom = defineComponent({
      setup() {
        return () => h('button', { class: 'boom-btn', onClick: () => { throw new Error('音频播放失败') } }, '发音')
      },
    })
    const wrapper = mount({
      components: { ErrorBoundary },
      template: '<ErrorBoundary><ClickBoom /></ErrorBoundary>',
      components: { ClickBoom: ClickBoom },
    } as any, {
      attachTo: document.body,
      global: { config: { errorHandler: (err) => { appErrs.push(err) } } } as any,
    })
    await wrapper.find('.boom-btn').trigger('click')
    await new Promise(r => setTimeout(r, 20))
    expect(wrapper.find('.err-boundary-card').exists()).toBe(false)
    expect(wrapper.find('.boom-btn').exists()).toBe(true)
    expect(appErrs.length).toBe(1)
    errSpy.mockRestore()
    wrapper.unmount()
  })
})
