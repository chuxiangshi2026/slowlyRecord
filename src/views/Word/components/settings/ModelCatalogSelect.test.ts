// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import ElementPlus from 'element-plus'
import ModelCatalogSelect from './ModelCatalogSelect.vue'
import { clearModelCatalogCacheForTests } from '@/utils/model-catalog'

function response(body: unknown, status = 200) {
  return {
    ok: status >= 200 && status < 300,
    status,
    json: async () => body,
  } as Response
}

function mountSelect(overrides: Record<string, any> = {}) {
  return mount(ModelCatalogSelect, {
    props: {
      provider: 'deepseek',
      purpose: 'ai',
      modelValue: '',
      credential: { appkey: 'sk-test', key: '' },
      labelledby: 'model-label',
      ...overrides,
    },
    global: { plugins: [ElementPlus] },
  })
}

describe('ModelCatalogSelect', () => {
  beforeEach(() => {
    clearModelCatalogCacheForTests()
    vi.restoreAllMocks()
  })

  it('初始不联网、不自动选择，点击获取后展示服务返回模型并允许选择', async () => {
    const fetchImpl = vi.fn(async () => response({
      data: [
        { id: 'deepseek-flash', metadata: { input_modalities: ['text', 'image'] } },
        { id: 'deepseek-v4-pro' },
        { id: 'text-embedding-v1' },
      ],
    }))
    const wrapper = mountSelect({ fetchImpl })
    const button = wrapper.find('[data-testid="model-catalog-fetch"]')
    expect(button.text()).toContain('获取模型')
    expect(fetchImpl).not.toHaveBeenCalled()
    expect(wrapper.emitted('update:modelValue')).toBeUndefined()

    await button.trigger('click')
    await flushPromises()
    expect(fetchImpl).toHaveBeenCalledTimes(1)
    const [url, init] = fetchImpl.mock.calls[0] as any
    expect(url).toBe('https://api.deepseek.com/models')
    expect(init.headers.Authorization).toBe('Bearer sk-test')
    expect(button.text()).toContain('刷新模型')
    expect(wrapper.text()).toContain('在线目录')
    expect(wrapper.find('[data-testid="model-catalog-select"]').attributes('aria-labelledby')).toBe('model-label')

    wrapper.findComponent({ name: 'ElSelect' }).vm.$emit('update:modelValue', 'deepseek-flash')
    expect(wrapper.emitted('update:modelValue')).toEqual([['deepseek-flash']])
    wrapper.unmount()
  })

  it('非聊天模型不可用于对话，视觉模型仅可供 OCR，翻译可选择文本聊天模型', async () => {
    const body = {
      data: [
        { id: 'chat-model' },
        { id: 'text-embedding-3-small' },
        { id: 'vision-model', capabilities: { vision: true } },
        { id: 'text-only-model', capabilities: { vision: false } },
      ],
    }
    const fetchImpl = vi.fn(async () => response(body))
    const ai = mountSelect({ fetchImpl })
    await ai.find('[data-testid="model-catalog-fetch"]').trigger('click')
    await flushPromises()
    const aiDisabled = ai.findAll('[data-testid="model-catalog-option"]').filter(o => o.attributes('aria-disabled') === 'true')
    expect(aiDisabled.length).toBe(1)
    expect(ai.text()).toContain('text-embedding-3-small')

    clearModelCatalogCacheForTests()
    const ocr = mountSelect({ purpose: 'ocr', fetchImpl })
    await ocr.find('[data-testid="model-catalog-fetch"]').trigger('click')
    await flushPromises()
    const enabled = ocr.findAll('[data-testid="model-catalog-option"]').filter(o => o.attributes('aria-disabled') !== 'true')
    expect(enabled.map(o => o.attributes('data-model-id'))).toEqual(['vision-model'])

    clearModelCatalogCacheForTests()
    const tr = mountSelect({ purpose: 'translation', fetchImpl })
    await tr.find('[data-testid="model-catalog-fetch"]').trigger('click')
    await flushPromises()
    const trEnabled = tr.findAll('[data-testid="model-catalog-option"]').filter(o => o.attributes('aria-disabled') !== 'true')
    expect(trEnabled.map(o => o.attributes('data-model-id'))).toEqual(['chat-model', 'vision-model', 'text-only-model'])
    ai.unmount(); ocr.unmount(); tr.unmount()
  })

  it('在线列表失败时使用内置官方目录并标明来源和警告，不自动写入模型', async () => {
    const fetchImpl = vi.fn(async () => response({}, 500))
    const wrapper = mountSelect({ provider: 'qwen', fetchImpl })
    await wrapper.find('[data-testid="model-catalog-fetch"]').trigger('click')
    await flushPromises()

    expect(wrapper.text()).toContain('内置官方目录')
    expect(wrapper.find('[data-testid="model-catalog-warning"]').text()).toContain('内置模型目录')
    expect(wrapper.text()).toContain('qwen-max')
    expect(wrapper.emitted('update:modelValue')).toBeUndefined()
    wrapper.unmount()
  })

  it('鉴权失败显示可见错误且保留当前已选模型', async () => {
    const fetchImpl = vi.fn(async () => response({}, 401))
    const wrapper = mountSelect({ modelValue: 'deepseek-flash', fetchImpl })
    await wrapper.find('[data-testid="model-catalog-fetch"]').trigger('click')
    await flushPromises()

    expect(wrapper.find('[data-testid="model-catalog-error"]').text()).toContain('API Key 无效')
    expect(wrapper.findComponent({ name: 'ElSelect' }).props('modelValue')).toBe('deepseek-flash')
    wrapper.unmount()
  })

  it('切换 provider 清空旧列表和错误，不自动请求新服务', async () => {
    const fetchImpl = vi.fn(async () => response({ data: [{ id: 'deepseek-flash' }] }))
    const wrapper = mountSelect({ fetchImpl })
    await wrapper.find('[data-testid="model-catalog-fetch"]').trigger('click')
    await flushPromises()
    expect(wrapper.text()).toContain('deepseek-flash')

    await wrapper.setProps({ provider: 'ollama', credential: { appkey: 'http://localhost:11434', key: '' } })
    expect(wrapper.text()).not.toContain('deepseek-flash')
    expect(wrapper.find('[data-testid="model-catalog-fetch"]').text()).toContain('获取模型')
    expect(fetchImpl).toHaveBeenCalledTimes(1)
    wrapper.unmount()
  })

  it('缺少 Key 时显示对应服务提示且不发请求', async () => {
    const fetchImpl = vi.fn()
    const wrapper = mountSelect({ credential: { appkey: '', key: '' }, fetchImpl })
    await wrapper.find('[data-testid="model-catalog-fetch"]').trigger('click')
    await flushPromises()
    expect(wrapper.text()).toContain('请先填写 DeepSeek API Key')
    expect(fetchImpl).not.toHaveBeenCalled()
    wrapper.unmount()
  })
})
