// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import ElementPlus from 'element-plus'
import AiModelSwitcher from './AiModelSwitcher.vue'
import { clearModelCatalogCacheForTests } from '@/utils/model-catalog'

function response(body: unknown, status = 200) {
  return {
    ok: status >= 200 && status < 300,
    status,
    json: async () => body,
  } as Response
}

function mountSwitcher(overrides: Record<string, any> = {}) {
  return mount(AiModelSwitcher, {
    props: {
      provider: 'deepseek',
      model: 'deepseek-flash',
      credential: { appkey: 'sk-test', key: '' },
      labelledby: 'ai-model-summary-label',
      ...overrides,
    },
    global: { plugins: [ElementPlus] },
  })
}

async function openDropdown(wrapper: ReturnType<typeof mountSwitcher>) {
  wrapper.findComponent({ name: 'ElSelect' }).vm.$emit('visible-change', true)
  await flushPromises()
}

describe('AiModelSwitcher', () => {
  beforeEach(() => {
    clearModelCatalogCacheForTests()
    vi.restoreAllMocks()
  })

  it('初始不联网且保留当前模型，展开下拉时才获取模型并允许切换', async () => {
    const fetchImpl = vi.fn(async () => response({
      data: [
        { id: 'deepseek-flash', metadata: { input_modalities: ['text'] }, recommended: true },
        { id: 'deepseek-v4-pro' },
        { id: 'deepseek-embedding-v2' },
      ],
    }))
    const wrapper = mountSwitcher({ fetchImpl })
    expect(fetchImpl).not.toHaveBeenCalled()
    expect(wrapper.find('[data-testid="ai-model-switcher"]').attributes('aria-labelledby')).toBe('ai-model-summary-label')
    expect(wrapper.findComponent({ name: 'ElSelect' }).props('modelValue')).toBe('deepseek-flash')
    expect(wrapper.find('[data-testid="ai-model-current-option"]').exists()).toBe(true)

    await openDropdown(wrapper)
    expect(fetchImpl).toHaveBeenCalledTimes(1)
    expect(fetchImpl.mock.calls[0][0]).toBe('https://api.deepseek.com/models')
    expect(wrapper.text()).toContain('在线目录')
    expect(wrapper.find('[data-testid="ai-model-current-option"]').exists()).toBe(false)
    const options = wrapper.findAll('[data-testid="ai-model-switcher-option"]')
    expect(options.map(o => o.attributes('data-model-id'))).toEqual([
      'deepseek-flash',
      'deepseek-v4-pro',
    ])
    expect(options[0].text()).toContain('推荐')
    expect(options.some(o => o.attributes('data-model-id') === 'deepseek-embedding-v2')).toBe(false)

    wrapper.findComponent({ name: 'ElSelect' }).vm.$emit('update:modelValue', 'deepseek-v4-pro')
    expect(wrapper.emitted('update:modelValue')).toEqual([['deepseek-v4-pro']])
    wrapper.unmount()
  })

  it('提供厂商列表时可下拉切换厂商，只展示传入的已配置厂商', async () => {
    const providers = [
      { value: 'deepseek', label: 'DeepSeek', credential: { appkey: 'sk-d', key: '' } },
      { value: 'qwen', label: '通义千问', credential: { appkey: 'sk-q', key: '' } },
    ]
    const fetchImpl = vi.fn(async () => response({ data: [] }))
    const wrapper = mountSwitcher({ providers, fetchImpl })
    const providerSelect = wrapper.find('[data-testid="ai-provider-switcher"]')
    expect(providerSelect.exists()).toBe(true)
    expect(wrapper.text()).toContain('DeepSeek')
    expect(wrapper.text()).toContain('通义千问')
    const selects = wrapper.findAllComponents({ name: 'ElSelect' })
    expect(selects).toHaveLength(2)
    selects[0].vm.$emit('update:modelValue', 'qwen')
    expect(wrapper.emitted('update:provider')).toEqual([['qwen']])
    wrapper.unmount()
  })

  it('鉴权失败显示可见错误并保留当前模型，不自动切换', async () => {
    const fetchImpl = vi.fn(async () => response({}, 401))
    const wrapper = mountSwitcher({ fetchImpl })
    await openDropdown(wrapper)

    expect(wrapper.find('[data-testid="ai-model-switcher-error"]').text()).toContain('API Key 无效')
    expect(wrapper.findComponent({ name: 'ElSelect' }).props('modelValue')).toBe('deepseek-flash')
    expect(wrapper.emitted('update:modelValue')).toBeUndefined()
    wrapper.unmount()
  })

  it('缺少 Key 时展开显示对应服务提示且不发请求', async () => {
    const fetchImpl = vi.fn()
    const wrapper = mountSwitcher({ credential: { appkey: '', key: '' }, fetchImpl })
    await openDropdown(wrapper)

    expect(wrapper.text()).toContain('请先填写 DeepSeek API Key')
    expect(fetchImpl).not.toHaveBeenCalled()
    wrapper.unmount()
  })

  it('切换 provider 清空旧列表和错误，不自动请求新服务', async () => {
    const fetchImpl = vi.fn(async () => response({ data: [{ id: 'deepseek-flash' }] }))
    const wrapper = mountSwitcher({ fetchImpl })
    await openDropdown(wrapper)
    expect(wrapper.text()).toContain('deepseek-flash')

    await wrapper.setProps({ provider: 'ollama', credential: { appkey: 'http://localhost:11434', key: '' } })
    expect(wrapper.findAll('[data-testid="ai-model-switcher-option"]')).toHaveLength(0)
    expect(wrapper.text()).not.toContain('在线目录')
    expect(fetchImpl).toHaveBeenCalledTimes(1)
    wrapper.unmount()
  })
})
