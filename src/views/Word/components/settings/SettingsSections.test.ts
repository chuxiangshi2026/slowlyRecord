// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { nextTick } from 'vue'
import { mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import ElementPlus from 'element-plus'
import GeneralSection from './GeneralSection.vue'
import AiSection from './AiSection.vue'
import ApiKeySection from './ApiKeySection.vue'
import DetailDrawer from '../DetailDrawer.vue'
import { useWordsStore } from '@/stores/words'
import { AI_ASSISTANT_STORAGE_KEY } from '@/utils/ai-access'
import { AppInfo, OcrKeyInfo } from '@/config.ts'

const platformState = vi.hoisted(() => ({ utools: true }))

vi.mock('@/adapters/platform', () => ({
  isUtools: () => platformState.utools,
  isElectron: () => false,
  isWeb: () => false,
}))
vi.mock('@/utils/stats.ts', () => ({
  submitFeedback: vi.fn(async () => true),
  trackEvent: vi.fn(),
}))
vi.mock('@/utils/schedule-reminder.ts', () => ({
  isScheduleSupported: () => false,
  applyScheduleSetting: vi.fn(),
  applyScheduleTimes: vi.fn(),
  REMINDER_TIME_OPTIONS: [],
  MAX_REMINDER_TIMES: 2,
}))
vi.mock('@/stores/sync', () => ({
  useSyncStore: () => ({ webdavConfigured: false }),
}))
vi.mock('@/utils/user-set-db-util', () => ({
  getSetDb: vi.fn(() => null),
  addAndUpdateSetDb: vi.fn(),
}))
vi.mock('@/utils/zh-entry', () => ({
  getZhEntryMode: () => 'zh2en',
  setZhEntryMode: vi.fn(),
}))
vi.mock('@/components/PrivacyDialog.vue', () => ({
  default: { template: '<div />' },
}))

function mountSection(component: any) {
  const pinia = createPinia()
  setActivePinia(pinia)
  const wordsStore = useWordsStore(pinia)
  const wrapper = mount(component, {
    global: {
      plugins: [pinia, ElementPlus],
      stubs: { ChatDotRound: true, HomeFilled: true, Link: true },
    },
  })
  return { wrapper, wordsStore }
}

describe('AI 助手独立设置', () => {
  beforeEach(() => {
    platformState.utools = true
    localStorage.clear()
  })
  afterEach(() => {
    vi.restoreAllMocks()
    document.body.innerHTML = ''
  })

  it('设置一级列表直接展示 AI 助手入口', () => {
    const wrapper = mount(DetailDrawer, {
      props: { modelValue: true },
      global: {
        stubs: {
          'el-drawer': { template: '<div><slot /></div>' },
          'el-icon': true,
          'el-button': true,
          'el-scrollbar': true,
          ArrowRight: true,
        },
      },
    })
    expect(wrapper.text()).toContain('AI 助手')
    expect(wrapper.text()).toContain('总开关、使用方法与模型配置')
    expect(wrapper.text()).toContain('模型与密钥')
    wrapper.unmount()
  })

  it('总开关持久化，并展示具体使用方法和独立模型状态', async () => {
    const { wrapper } = mountSection(AiSection)
    expect(wrapper.find('.ai-assistant-desc').text()).toContain('默认关闭')
    expect(wrapper.find('.ai-usage-guide').text()).toContain('查找')
    expect(wrapper.find('.ai-usage-guide').text()).toContain('生成助记')
    expect(localStorage.getItem(AI_ASSISTANT_STORAGE_KEY)).toBeNull()

    await wrapper.find('.ai-assistant-block .el-switch').trigger('click')
    await nextTick()
    expect(localStorage.getItem(AI_ASSISTANT_STORAGE_KEY)).toBe('1')
    expect(wrapper.find('.ai-assistant-desc').text()).toContain('未选择（不调用模型）')
    wrapper.unmount()
  })

  it('配置按钮进入模型中心', async () => {
    localStorage.setItem(AI_ASSISTANT_STORAGE_KEY, '1')
    const { wrapper } = mountSection(AiSection)
    await wrapper.find('[data-testid="configure-ai"]').trigger('click')
    expect(wrapper.emitted('open-api-key')).toEqual([[]])
    wrapper.unmount()
  })

  it('点击打开 AI 助手或典型场景时弹出对话框并带入场景提示', async () => {
    localStorage.setItem(AI_ASSISTANT_STORAGE_KEY, '1')
    const { wrapper } = mountSection(AiSection)
    await wrapper.find('[data-testid="open-ai-assistant"]').trigger('click')
    await nextTick()
    expect(document.body.querySelector('.ai-assistant-dialog')).not.toBeNull()
    expect(document.body.textContent).toContain('AI 记忆助手')

    const scene = wrapper.findAll('.ai-scene')[0]
    await scene.trigger('click')
    await nextTick()
    const textarea = document.body.querySelector('.ai-assistant-dialog textarea') as HTMLTextAreaElement | null
    expect(textarea?.value).toContain('apple')
    wrapper.unmount()
  })

  it('选择 DeepSeek 后说明支持工具调用的模型可执行慢记工具，不再限定 uTools AI', async () => {
    const { wrapper, wordsStore } = mountSection(AiSection)
    wordsStore.aiAssistantProvider = 'deepseek'
    await nextTick()

    const quick = wrapper.find('.ai-quick-card').text()
    expect(quick).toContain('支持工具调用的模型')
    expect(quick).not.toContain('需显式选择 uTools AI')
    expect(wrapper.find('.ai-usage-note').text()).toContain('直接执行慢记工具')
    wrapper.unmount()
  })

  it('自定义 AI 协议可切换并持久化到用户配置', async () => {
    const pinia = createPinia()
    setActivePinia(pinia)
    const wordsStore = useWordsStore(pinia)
    const wrapper = mount(ApiKeySection, {
      props: { initialEngine: 'custom' },
      global: { plugins: [pinia, ElementPlus] },
    })
    const select = wrapper.findComponent('[data-testid="custom-ai-protocol"]')
    expect(select.exists()).toBe(true)
    select.vm.$emit('update:modelValue', 'anthropic')
    await nextTick()
    expect(wordsStore.userApiKeys.custom.protocol).toBe('anthropic')
    wrapper.unmount()
  })

  it('AI 模型状态独立于翻译/OCR 选择，未选择时不调用模型', () => {
    localStorage.setItem(AI_ASSISTANT_STORAGE_KEY, '1')
    const pinia = createPinia()
    setActivePinia(pinia)
    const wordsStore = useWordsStore(pinia)
    wordsStore.userApiKeys = { ...(wordsStore.userApiKeys || {}), deepseek: { appkey: 'sk-test', key: 'deepseek-chat' } } as any
    wordsStore.currentTranslationPlatform = 'deepseek'
    const wrapper = mount(AiSection, { global: { plugins: [pinia, ElementPlus] } })
    expect(wrapper.find('.ai-assistant-desc').text()).toContain('未选择（不调用模型）')

    wordsStore.aiAssistantProvider = 'deepseek'
    wordsStore.aiAssistantModel = 'deepseek-reasoner'
    return nextTick().then(() => {
      expect(wrapper.find('.ai-assistant-desc').text()).toContain('DeepSeek')
      expect(wrapper.find('.ai-assistant-desc').text()).toContain('deepseek-reasoner')
      wrapper.unmount()
    })
  })

  it('AI 缺 Key 时状态不显示为可用，配置 Key 后展示真实生效模型', async () => {
    const { wrapper, wordsStore } = mountSection(AiSection)
    wordsStore.aiAssistantProvider = 'deepseek'
    wordsStore.aiAssistantModel = 'deepseek-reasoner'
    await nextTick()
    let cardText = wrapper.find('.ai-provider-card').text()
    expect(cardText).toContain('DeepSeek')
    expect(cardText).toContain('未配置')
    expect(cardText).not.toContain('deepseek-reasoner')

    wordsStore.userApiKeys.deepseek = { appkey: 'sk-test', key: 'deepseek-chat' }
    await nextTick()
    cardText = wrapper.find('.ai-provider-card').text()
    expect(cardText).toContain('DeepSeek')
    expect(cardText).toContain('deepseek-reasoner')
    wrapper.unmount()
  })
})

describe('常规设置支持入口', () => {
  it('官网、小程序和反馈合并为一个紧凑区域，小程序码按需打开', async () => {
    const { wrapper } = mountSection(GeneralSection)
    expect(wrapper.findAll('.support-card')).toHaveLength(1)
    expect(wrapper.find('.feedback-card').exists()).toBe(false)
    expect(wrapper.find('.portal-card').exists()).toBe(false)
    expect(wrapper.find('.miniprogram-card').exists()).toBe(false)

    await wrapper.find('[data-testid="support-miniprogram"]').trigger('click')
    await nextTick()
    expect(document.body.querySelector('.miniprogram-dialog-code')).not.toBeNull()
    wrapper.unmount()
  })
})

describe('模型与密钥（模型中心）', () => {
  beforeEach(() => {
    platformState.utools = true
  })

  afterEach(() => {
    document.body.innerHTML = ''
  })

  it('三张用途卡独立选择 provider 与模型，AI 默认未选择，模型来自统一目录组件', async () => {
    const { wrapper, wordsStore } = mountSection(ApiKeySection)
    expect(wrapper.find('[data-testid="purpose-translation"]').exists()).toBe(true)
    expect(wrapper.find('[data-testid="purpose-ocr"]').exists()).toBe(true)
    expect(wrapper.find('[data-testid="purpose-ai"]').exists()).toBe(true)
    expect(wrapper.find('[data-testid="purpose-ai"]').text()).toContain('未选择（不调用模型）')
    expect(wrapper.find('[data-testid="ai-model-catalog"]').exists()).toBe(false)
    expect(wrapper.find('[data-testid="ai-model-fixed"]').text()).toContain('请先选择 AI 模型服务')

    const aiSelect = wrapper.findComponent('[data-testid="ai-provider-select"]')
    aiSelect.vm.$emit('update:modelValue', 'deepseek')
    await nextTick()
    expect(wordsStore.aiAssistantProvider).toBe('deepseek')
    expect(wordsStore.currentTranslationPlatform).toBe('bilibili')
    expect(wrapper.find('[data-testid="ai-model-catalog"]').exists()).toBe(true)

    const aiCatalog = wrapper.findComponent('[data-testid="ai-model-catalog"]')
    aiCatalog.vm.$emit('update:modelValue', 'deepseek-reasoner')
    await nextTick()
    expect(wordsStore.aiAssistantModel).toBe('deepseek-reasoner')
    wordsStore.aiAssistantModel = ''
    wrapper.unmount()
  })

  it('翻译与 OCR 模型选择写到各自独立字段，传统引擎显示固定说明', async () => {
    const { wrapper, wordsStore } = mountSection(ApiKeySection)
    const translationSelect = wrapper.findComponent('[data-testid="translation-provider-select"]')
    translationSelect.vm.$emit('update:modelValue', 'deepseek')
    await nextTick()
    expect(wrapper.findComponent('[data-testid="translation-model-catalog"]').exists()).toBe(true)
    wrapper.findComponent('[data-testid="translation-model-catalog"]').vm.$emit('update:modelValue', 'deepseek-reasoner')
    await nextTick()
    expect(wordsStore.translationModel).toBe('deepseek-reasoner')
    expect(wrapper.find('[data-testid="purpose-translation"] .purpose-status').text()).toContain('deepseek-reasoner')

    const ocrSelect = wrapper.findComponent('[data-testid="ocr-provider-select"]')
    ocrSelect.vm.$emit('update:modelValue', 'siliconflow')
    await nextTick()
    expect(wrapper.findComponent('[data-testid="ocr-model-catalog"]').exists()).toBe(true)
    wrapper.findComponent('[data-testid="ocr-model-catalog"]').vm.$emit('update:modelValue', 'deepseek-ai/DeepSeek-OCR-v2')
    await nextTick()
    expect(wordsStore.ocrModel).toBe('deepseek-ai/DeepSeek-OCR-v2')
    expect(wrapper.find('[data-testid="purpose-ocr"] .purpose-status').text()).toContain('deepseek-ai/DeepSeek-OCR-v2')

    ocrSelect.vm.$emit('update:modelValue', 'youdao')
    await nextTick()
    expect(wrapper.findComponent('[data-testid="ocr-model-catalog"]').exists()).toBe(false)
    expect(wrapper.find('[data-testid="ocr-model-fixed"]').text()).toContain('传统 OCR 使用 SecretKey')
    wrapper.unmount()
  })

  it('三用途选择与模型目录都关联可访问标签', async () => {
    const { wrapper } = mountSection(ApiKeySection)
    await nextTick()
    for (const id of ['translation-provider-select', 'ocr-provider-select', 'ai-provider-select']) {
      expect(wrapper.find(`#${id}-label`).exists(), id).toBe(true)
      expect(wrapper.find(`[aria-labelledby="${id}-label"]`).exists(), id).toBe(true)
    }
    for (const id of ['translation-model-label', 'ocr-model-label', 'ai-model-label']) {
      expect(wrapper.find(`#${id}`).exists(), id).toBe(true)
    }
    const translationSelect = wrapper.findComponent('[data-testid="translation-provider-select"]')
    translationSelect.vm.$emit('update:modelValue', 'deepseek')
    await nextTick()
    expect(wrapper.find('[aria-labelledby="translation-model-label"]').exists()).toBe(true)
    wrapper.unmount()
  })

  it('下方只保留一份共用凭据列表，同一 provider 只维护凭据不重复填写模型', () => {
    const { wrapper } = mountSection(ApiKeySection)
    const list = wrapper.find('[data-testid="shared-credential-list"]')
    expect(list.exists()).toBe(true)
    const names = list.findAll('.credential-engine').map(node => node.attributes('data-platform'))
    expect(names.filter(name => name === 'deepseek')).toHaveLength(1)
    expect(names.filter(name => name === 'siliconflow')).toHaveLength(1)
    expect(names.filter(name => name === 'youdao')).toHaveLength(1)
    expect(wrapper.text()).not.toContain('OCR 图片识别密钥')
    expect(list.text()).toContain('模型不在这里填写')
    wrapper.unmount()
  })

  it('内置共享 Key 时模型固定并说明原因，不展示模型目录', async () => {
    const originalGlm = AppInfo.glm.appkey
    AppInfo.glm.appkey = 'builtin-glm-shared-key'
    try {
      const { wrapper, wordsStore } = mountSection(ApiKeySection)
      const translationSelect = wrapper.findComponent('[data-testid="translation-provider-select"]')
      translationSelect.vm.$emit('update:modelValue', 'glm')
      await nextTick()
      wordsStore.setTranslationModel('glm-5.2-paid')
      await nextTick()
      expect(wrapper.findComponent('[data-testid="translation-model-catalog"]').exists()).toBe(false)
      expect(wrapper.find('[data-testid="translation-model-fixed"]').text()).toContain('内置共享 Key')
      const translationStatus = wrapper.find('[data-testid="purpose-translation"] .purpose-status').text()
      expect(translationStatus).toContain('glm-4.7-flash')
      expect(translationStatus).not.toContain('glm-5.2-paid')

      const ocrSelect = wrapper.findComponent('[data-testid="ocr-provider-select"]')
      ocrSelect.vm.$emit('update:modelValue', 'glm')
      await nextTick()
      wordsStore.setOcrModel('glm-5.2-vision-paid')
      await nextTick()
      expect(wrapper.findComponent('[data-testid="ocr-model-catalog"]').exists()).toBe(false)
      expect(wrapper.find('[data-testid="ocr-model-fixed"]').text()).toContain('内置共享 Key')
      const ocrStatus = wrapper.find('[data-testid="purpose-ocr"] .purpose-status').text()
      expect(ocrStatus).toContain('glm-4.7-flash')
      expect(ocrStatus).not.toContain('glm-5.2-vision-paid')
      wrapper.unmount()
    } finally {
      AppInfo.glm.appkey = originalGlm
    }
  })

  it('传统引擎状态不展示 SecretKey，显示无需选择模型说明', async () => {
    const originalTranslationKey = AppInfo.youdao.key
    const originalOcrKey = OcrKeyInfo.youdao.key
    AppInfo.youdao.key = 'SECRET_BUILTIN_YOUDAO'
    OcrKeyInfo.youdao.key = 'SECRET_BUILTIN_YOUDAO_OCR'
    try {
      const { wrapper, wordsStore } = mountSection(ApiKeySection)
      wordsStore.userApiKeys.youdao = { appkey: 'public-youdao-appkey', key: 'SECRET_USER_YOUDAO' }
      wordsStore.setTranslationPlatform('youdao')
      wordsStore.setOcrPlatform('youdao')
      await nextTick()

      const translationStatus = wrapper.find('[data-testid="purpose-translation"] .purpose-status').text()
      expect(translationStatus).toContain('有道翻译')
      expect(translationStatus).not.toContain('SECRET_BUILTIN_YOUDAO')
      expect(translationStatus).not.toContain('SECRET_USER_YOUDAO')
      const ocrStatus = wrapper.find('[data-testid="purpose-ocr"] .purpose-status').text()
      expect(ocrStatus).toContain('有道 OCR')
      expect(ocrStatus).not.toContain('SECRET_BUILTIN_YOUDAO_OCR')
      expect(ocrStatus).not.toContain('SECRET_USER_YOUDAO')
      expect(wrapper.findComponent('[data-testid="translation-model-catalog"]').exists()).toBe(false)
      expect(wrapper.findComponent('[data-testid="ocr-model-catalog"]').exists()).toBe(false)
      expect(wrapper.find('[data-testid="translation-model-fixed"]').text()).toContain('无需选择模型')
      expect(wrapper.find('[data-testid="ocr-model-fixed"]').text()).toContain('无需选择模型')
      wrapper.unmount()
    } finally {
      AppInfo.youdao.key = originalTranslationKey
      OcrKeyInfo.youdao.key = originalOcrKey
    }
  })

  it('AI 状态缺 Key 时不假装可用，配置后展示实际模型', async () => {
    const { wrapper, wordsStore } = mountSection(ApiKeySection)
    wordsStore.setAiAssistantModel('deepseek', 'deepseek-reasoner')
    await nextTick()
    let status = wrapper.find('[data-testid="purpose-ai"] .purpose-status').text()
    expect(status).toContain('DeepSeek')
    expect(status).toContain('未配置')
    expect(status).not.toContain('deepseek-reasoner')

    wordsStore.userApiKeys.deepseek = { appkey: 'sk-test', key: 'deepseek-chat' }
    await nextTick()
    status = wrapper.find('[data-testid="purpose-ai"] .purpose-status').text()
    expect(status).toContain('DeepSeek')
    expect(status).toContain('deepseek-reasoner')
    wrapper.unmount()
  })

  it('非 uTools 宿主 AI provider 下拉过滤 utoolsai，仍默认未选择且无免费分组', async () => {
    platformState.utools = false
    const { wrapper } = mountSection(ApiKeySection)
    expect(wrapper.find('[data-testid="purpose-ai"]').text()).toContain('未选择（不调用模型）')
    const select = wrapper.findComponent('[data-testid="ai-provider-select"]')
    const optionLabels = select.findAllComponents({ name: 'ElOption' }).map(option => option.props('label'))
    if (optionLabels.length > 0) {
      expect(optionLabels).not.toContain('uTools AI（消耗 uTools AI 额度）')
      expect(optionLabels).toContain('DeepSeek')
    } else {
      await select.find('.el-select__wrapper').trigger('click')
      await nextTick()
      const labels = Array.from(document.body.querySelectorAll('.el-select-dropdown__item'))
        .map(item => item.textContent?.trim())
      expect(labels).not.toContain('uTools AI（消耗 uTools AI 额度）')
      expect(labels).toContain('DeepSeek')
    }
    wrapper.unmount()
  })

  it('常规设置不再放翻译/OCR选择，改为指向模型与密钥', async () => {
    const { wrapper } = mountSection(GeneralSection)
    expect(wrapper.text()).toContain('模型与密钥')
    expect(wrapper.findAll('[data-testid="translation-provider-select"]')).toHaveLength(0)
    expect(wrapper.findAll('[data-testid="ocr-provider-select"]')).toHaveLength(0)
    await wrapper.find('[data-testid="open-model-center"]').trigger('click')
    expect(wrapper.emitted('open-api-key')).toBeTruthy()
    wrapper.unmount()
  })
})
