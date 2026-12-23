// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { nextTick } from 'vue'
import { flushPromises, mount } from '@vue/test-utils'
import ElementPlus from 'element-plus'
import AiAssistantDialog from './AiAssistantDialog.vue'
import AiModelSwitcher from './AiModelSwitcher.vue'
import { AI_ASSISTANT_STORAGE_KEY } from '@/utils/ai-assistant-flag'
import { generateMnemonic } from '@/utils/ai-mnemonic'

vi.mock('@/utils/ai-mnemonic', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/utils/ai-mnemonic')>()
  return {
    ...actual,
    generateMnemonic: vi.fn((input: any, deps?: any) => actual.generateMnemonic(input, deps)),
  }
})

const mocks = vi.hoisted(() => ({
  store: {
    userApiKeys: {} as Record<string, any>,
    aiAssistantProvider: '',
    aiAssistantModel: '',
    setAiAssistantModel: vi.fn(),
  },
}))

vi.mock('@/stores/words', () => ({
  useWordsStore: () => mocks.store,
}))

async function waitForSelector<T extends Element>(selector: string): Promise<T> {
  for (let i = 0; i < 20; i++) {
    const node = document.body.querySelector(selector) as T | null
    if (node) return node
    await nextTick()
    await new Promise(resolve => setTimeout(resolve, 0))
  }
  throw new Error(`未找到元素：${selector}`)
}

async function setTextareaValue(text: string) {
  const textarea = await waitForSelector<HTMLTextAreaElement>('.ai-assistant-dialog textarea')
  textarea.value = text
  textarea.dispatchEvent(new Event('input', { bubbles: true }))
  await nextTick()
}

async function clickSend() {
  const button = await waitForSelector<HTMLButtonElement>('[data-testid="ai-assistant-send"]')
  button.click()
  await flushPromises()
  await nextTick()
}

function mountDialog(modelValue = true, initialPrompt = '', word?: any) {
  return mount(AiAssistantDialog, {
    props: { modelValue, initialPrompt, word },
    attachTo: document.body,
    global: { plugins: [ElementPlus] },
  })
}

function selectModel(provider: string, model = '', keys: Record<string, any> = {}) {
  mocks.store.aiAssistantProvider = provider
  mocks.store.aiAssistantModel = model
  mocks.store.userApiKeys = keys
}

function mockMnemonic(links: Array<{ text: string; label: string; imageUrl?: string }>, story = '测试助记故事') {
  vi.mocked(generateMnemonic).mockResolvedValueOnce({
    content: [{ type: 'text', text: story }],
    structuredContent: { source: 'local-rules', story, links },
  } as any)
}

function jsonResponse(body: unknown, status = 200) {
  return {
    ok: status >= 200 && status < 300,
    status,
    json: async () => body,
  } as Response
}

describe('AiAssistantDialog', () => {
  let aiMock: ReturnType<typeof vi.fn>

  beforeEach(() => {
    localStorage.clear()
    mocks.store.userApiKeys = {}
    mocks.store.aiAssistantProvider = ''
    mocks.store.aiAssistantModel = ''
    mocks.store.setAiAssistantModel = vi.fn((provider: any, model = '') => {
      mocks.store.aiAssistantProvider = provider || ''
      mocks.store.aiAssistantModel = provider ? model : ''
    })
    aiMock = vi.fn(async () => ({ content: '已找到 apple 相关单词，可在单词页查看。' }))
    ;(window as any).utools = { getPath: vi.fn(() => '/test'), ai: aiMock }
    document.body.innerHTML = ''
  })

  afterEach(() => {
    vi.restoreAllMocks()
    vi.unstubAllGlobals()
    delete (window as any).utools
    document.body.innerHTML = ''
  })

  it('总开关关闭时提示并禁用发送，即使显式选择了 utoolsai 也不调用', async () => {
    selectModel('utoolsai')
    const wrapper = mountDialog(true)
    const dialog = await waitForSelector('.ai-assistant-dialog')
    expect(dialog.textContent).toContain('总开关尚未开启')
    const button = await waitForSelector<HTMLButtonElement>('[data-testid="ai-assistant-send"]')
    expect(button.disabled).toBe(true)
    expect(aiMock).not.toHaveBeenCalled()
    wrapper.unmount()
  })

  it('未选择模型时显示去设置选择模型的可见提示，禁用发送且不默认调用 uTools AI', async () => {
    localStorage.setItem(AI_ASSISTANT_STORAGE_KEY, '1')
    const events: Event[] = []
    const listener = (event: Event) => events.push(event)
    window.addEventListener('sr-open-ai-model-settings', listener)
    const wrapper = mountDialog(true)
    const hint = await waitForSelector('.ai-model-select-hint')
    expect(hint.textContent).toContain('尚未选择 AI 模型')
    expect(hint.textContent).toContain('去设置选择模型')
    expect(hint.textContent).toContain('设置 → AI 助手')
    const button = await waitForSelector<HTMLButtonElement>('[data-testid="ai-assistant-send"]')
    expect(button.disabled).toBe(true)
    expect(aiMock).not.toHaveBeenCalled()

    const openSettings = await waitForSelector<HTMLButtonElement>('[data-testid="ai-open-model-settings"]')
    openSettings.click()
    await nextTick()
    expect(events).toHaveLength(1)
    wrapper.unmount()
    window.removeEventListener('sr-open-ai-model-settings', listener)
  })

  it('展示当前选择的 provider/model，不再宣称工具操作必须选择 uTools AI', async () => {
    localStorage.setItem(AI_ASSISTANT_STORAGE_KEY, '1')
    selectModel('deepseek', 'deepseek-reasoner', {
      deepseek: { appkey: 'sk-test-secret', key: '' },
    })
    const wrapper = mountDialog(true)
    const summary = await waitForSelector('.ai-model-summary')
    expect(summary.textContent).toContain('DeepSeek')
    expect(summary.textContent).toContain('deepseek-reasoner')
    expect(document.body.textContent).not.toContain('需显式选择 uTools AI')
    expect(document.body.querySelector('[data-testid="ai-custom-tools-notice"]')).toBeNull()
    wrapper.unmount()
  })

  it('支持传入页面场景、上下文标签与示例，并把上下文随请求发送', async () => {
    localStorage.setItem(AI_ASSISTANT_STORAGE_KEY, '1')
    selectModel('deepseek', 'deepseek-flash', {
      deepseek: { appkey: 'sk-test-secret', key: '' },
    })
    const fetchMock = vi.fn(async () => jsonResponse({
      choices: [{ message: { content: '已结合本页讲解' } }],
    }))
    vi.stubGlobal('fetch', fetchMock)
    const wrapper = mount(AiAssistantDialog, {
      props: {
        modelValue: true,
        contextLabel: '词集',
        context: '当前词集学习页「短语页」，本页单词：take care、look after',
        examples: [
          { label: '讲解本页词根', prompt: '讲解本页单词' },
          { label: '编联想故事', prompt: '编一个联想故事' },
        ],
      },
      attachTo: document.body,
      global: { plugins: [ElementPlus] },
    })
    await waitForSelector('.ai-assistant-dialog')
    const dialogText = document.body.textContent || ''
    expect(dialogText).toContain('AI 助手 · 词集')
    expect(dialogText).toContain('讲解本页词根')
    expect(dialogText).toContain('编联想故事')

    await setTextareaValue('讲解')
    await clickSend()
    expect(fetchMock).toHaveBeenCalledTimes(1)
    const body = JSON.parse((fetchMock.mock.calls[0] as any)[1].body)
    expect(body.messages[0].role).toBe('system')
    expect(body.messages[0].content).toContain('当前页面上下文')
    expect(body.messages[0].content).toContain('take care、look after')
    expect(document.body.textContent).toContain('已结合本页讲解')
    wrapper.unmount()
  })

  it('厂商下拉只显示已配置的厂商，可直接切换厂商', async () => {
    localStorage.setItem(AI_ASSISTANT_STORAGE_KEY, '1')
    selectModel('deepseek', 'deepseek-flash', {
      deepseek: { appkey: 'sk-d', key: '' },
      qwen: { appkey: 'sk-q', key: '' },
      openai: { appkey: '', key: '' },
      kimi: { appkey: '   ', key: '' },
    })
    const wrapper = mountDialog(true)
    await waitForSelector('.ai-model-summary')
    const switcher = wrapper.findComponent(AiModelSwitcher)
    const values = (switcher.props('providers') as any[]).map(item => item.value)
    expect(values).toEqual(['utoolsai', 'deepseek', 'qwen'])
    expect(values).not.toContain('openai')
    expect(values).not.toContain('kimi')
    expect(values).not.toContain('ollama')

    switcher.vm.$emit('update:provider', 'qwen')
    await nextTick()
    expect(mocks.store.setAiAssistantModel).toHaveBeenLastCalledWith('qwen', '')
    expect(wrapper.findComponent(AiModelSwitcher).props('provider')).toBe('qwen')
    wrapper.unmount()
  })

  it('当前模型区展示可直接切换模型的下拉，切换后写回 AI 助手模型', async () => {
    localStorage.setItem(AI_ASSISTANT_STORAGE_KEY, '1')
    selectModel('deepseek', 'deepseek-flash', {
      deepseek: { appkey: 'sk-test-secret', key: '' },
    })
    const wrapper = mountDialog(true)
    await waitForSelector('.ai-model-summary')
    const switcher = wrapper.findComponent(AiModelSwitcher)
    expect(switcher.exists()).toBe(true)
    expect(switcher.props('provider')).toBe('deepseek')
    expect(switcher.props('model')).toBe('deepseek-flash')
    expect(switcher.props('credential')).toMatchObject({ appkey: 'sk-test-secret' })

    switcher.vm.$emit('update:modelValue', 'deepseek-v4-pro')
    await nextTick()
    expect(mocks.store.setAiAssistantModel).toHaveBeenCalledWith('deepseek', 'deepseek-v4-pro')
    expect(wrapper.findComponent(AiModelSwitcher).props('model')).toBe('deepseek-v4-pro')
    wrapper.unmount()
  })

  it('显式选择 utoolsai 后在对话框发送消息并调用 uTools AI 工具', async () => {
    localStorage.setItem(AI_ASSISTANT_STORAGE_KEY, '1')
    selectModel('utoolsai', 'utools-picked-model')
    const wrapper = mountDialog(true)
    await waitForSelector('.ai-assistant-dialog')
    await setTextareaValue('帮我找一下和 apple 有关的单词')
    await clickSend()

    expect(aiMock).toHaveBeenCalledTimes(1)
    const options = aiMock.mock.calls[0][0]
    expect(options.tools).toHaveLength(5)
    expect(options.tools.map((tool: any) => tool.function.name)).toContain('search_memory_content')
    expect(options.messages.some((m: any) => m.role === 'system')).toBe(true)
    expect(options.messages.some((m: any) => m.role === 'user' && m.content.includes('apple'))).toBe(true)
    expect(options.model).toBe('utools-picked-model')
    expect(document.body.textContent).toContain('已找到 apple 相关单词')
    wrapper.unmount()
  })

  it('显式选择 utoolsai 具体模型时把模型传给 utools.ai', async () => {
    localStorage.setItem(AI_ASSISTANT_STORAGE_KEY, '1')
    selectModel('utoolsai', 'utools-specific-model')
    const wrapper = mountDialog(true)
    await waitForSelector('.ai-assistant-dialog')
    await setTextareaValue('帮我找一下和 apple 有关的单词')
    await clickSend()
    expect(aiMock.mock.calls[0][0].model).toBe('utools-specific-model')
    wrapper.unmount()
  })

  it('自配 DeepSeek 通用对话走所选模型并携带慢记工具声明，不调用 utools.ai', async () => {
    localStorage.setItem(AI_ASSISTANT_STORAGE_KEY, '1')
    selectModel('deepseek', 'deepseek-flash', {
      deepseek: { appkey: 'sk-test-secret', key: '' },
    })
    const fetchMock = vi.fn(async () => jsonResponse({
      choices: [{ message: { content: '这是所选模型的回答' } }],
    }))
    vi.stubGlobal('fetch', fetchMock)

    const wrapper = mountDialog(true)
    await waitForSelector('.ai-assistant-dialog')
    await setTextareaValue('帮我找一下和 apple 有关的单词')
    await clickSend()

    expect(fetchMock).toHaveBeenCalledTimes(1)
    const [url, init] = fetchMock.mock.calls[0] as any
    expect(url).toBe('https://api.deepseek.com/v1/chat/completions')
    expect(init.headers.Authorization).toBe('Bearer sk-test-secret')
    const body = JSON.parse(init.body)
    expect(body.model).toBe('deepseek-flash')
    expect(body.tools.map((tool: any) => tool.function.name)).toContain('search_memory_content')
    expect(body.messages.some((m: any) => m.role === 'user' && m.content.includes('apple'))).toBe(true)
    expect(aiMock).not.toHaveBeenCalled()
    const text = document.body.textContent || ''
    expect(text).toContain('这是所选模型的回答')
    expect(text).not.toContain('需显式选择 uTools AI')
    wrapper.unmount()
  })

  it('自配模型请求失败显示含 provider/model 的错误且不回退 uTools AI', async () => {
    localStorage.setItem(AI_ASSISTANT_STORAGE_KEY, '1')
    selectModel('deepseek', 'deepseek-v4-flash', {
      deepseek: { appkey: 'sk-test-secret', key: '' },
    })
    const fetchMock = vi.fn(async () => jsonResponse({ error: 'boom' }, 500))
    vi.stubGlobal('fetch', fetchMock)

    const wrapper = mountDialog(true)
    await waitForSelector('.ai-assistant-dialog')
    await setTextareaValue('生成助记')
    await clickSend()

    const text = document.body.textContent || ''
    expect(text).toContain('deepseek')
    expect(text).toContain('deepseek-v4-flash')
    expect(text).not.toContain('sk-test-secret')
    expect(text).toContain('生成助记')
    expect(aiMock).not.toHaveBeenCalled()
    wrapper.unmount()
  })

  it('点击示例填入输入框，初始提示自动带出', async () => {
    localStorage.setItem(AI_ASSISTANT_STORAGE_KEY, '1')
    selectModel('utoolsai')
    const wrapper = mountDialog(true, '把知识包建成记忆宫殿')
    const textarea = await waitForSelector<HTMLTextAreaElement>('.ai-assistant-dialog textarea')
    expect(textarea.value).toBe('把知识包建成记忆宫殿')
    const chip = await waitForSelector<HTMLButtonElement>('.ai-example-chip')
    chip.click()
    await nextTick()
    expect(textarea.value).toContain('apple')
    wrapper.unmount()
  })

  it('词条模式展示本地字母联想和专属提问，对话不加载管理工具', async () => {
    localStorage.setItem(AI_ASSISTANT_STORAGE_KEY, '1')
    selectModel('utoolsai', 'utools-picked-model')
    const wrapper = mountDialog(true, '', {
      _id: 'shop-id', text: 'shop', phonetic: '/ʃɒp/', explains: '商店；购物',
      examples: [{ english: 'I shop online.', chinese: '我在网上购物。' }],
    })
    await waitForSelector('.word-ai-context')
    await waitForSelector('.word-ai-mnemonic')
    expect(document.body.textContent).toContain('shop')
    expect(document.body.textContent).toContain('字母联想')
    expect(document.body.textContent).toContain('词义与搭配')
    expect(aiMock).not.toHaveBeenCalled()

    await setTextareaValue('shop 和 store 有什么区别？')
    await clickSend()
    const options = aiMock.mock.calls[0][0]
    expect(options.tools).toBeUndefined()
    expect(options.messages[0].content).toContain('shop')
    expect(options.messages[0].content).toContain('商店；购物')
    expect(document.body.textContent).toContain('已找到 apple 相关单词')
    wrapper.unmount()
  })

  it('词条模式总开关开启但未选择模型时本地字母联想仍可用，发送禁用并提示选择', async () => {
    localStorage.setItem(AI_ASSISTANT_STORAGE_KEY, '1')
    selectModel('')
    const wrapper = mountDialog(true, '', {
      _id: 'shop-id', text: 'shop', explains: '商店；购物',
    })
    await waitForSelector('.word-ai-mnemonic')
    expect(document.body.textContent).toContain('字母联想')
    expect(document.body.textContent).toContain('去设置选择模型')
    const button = await waitForSelector<HTMLButtonElement>('[data-testid="ai-assistant-send"]')
    expect(button.disabled).toBe(true)
    expect(aiMock).not.toHaveBeenCalled()
    wrapper.unmount()
  })

  it('词条模式选择自配模型时走所选模型，不调用 utools.ai 且无管理工具', async () => {
    localStorage.setItem(AI_ASSISTANT_STORAGE_KEY, '1')
    selectModel('deepseek', 'deepseek-v4-flash', {
      deepseek: { appkey: 'sk-test-secret', key: '' },
    })
    const fetchMock = vi.fn(async () => jsonResponse({
      choices: [{ message: { content: 'shop 是商店，也可以作动词表示购物。' } }],
    }))
    vi.stubGlobal('fetch', fetchMock)
    const wrapper = mountDialog(true, '', {
      _id: 'shop-id', text: 'shop', explains: '商店；购物',
    })
    await waitForSelector('.word-ai-context')
    await setTextareaValue('shop 怎么用？')
    await clickSend()

    expect(fetchMock).toHaveBeenCalledTimes(1)
    const body = JSON.parse((fetchMock.mock.calls[0] as any)[1].body)
    expect(body.model).toBe('deepseek-v4-flash')
    expect(body.tools).toBeUndefined()
    expect(aiMock).not.toHaveBeenCalled()
    expect(document.body.textContent).toContain('shop 是商店')
    wrapper.unmount()
  })

  it('词条对话回车发送，中文输入法确认回车不发送', async () => {
    localStorage.setItem(AI_ASSISTANT_STORAGE_KEY, '1')
    selectModel('utoolsai', 'utools-picked-model')
    const wrapper = mountDialog(true, '', { _id: 'shop-id', text: 'shop', explains: '商店' })
    const textarea = await waitForSelector<HTMLTextAreaElement>('.ai-assistant-dialog textarea')
    await setTextareaValue('讲解这个词')
    textarea.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', isComposing: true, bubbles: true }))
    await flushPromises()
    expect(aiMock).not.toHaveBeenCalled()

    textarea.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }))
    await flushPromises()
    expect(aiMock).toHaveBeenCalledTimes(1)
    wrapper.unmount()
  })

  it('本地字母联想把 dataURL 映射图渲染为带 alt 的方形缩略图 img', async () => {
    localStorage.setItem(AI_ASSISTANT_STORAGE_KEY, '1')
    selectModel('utoolsai')
    mockMnemonic([
      { text: 'A', label: 'Apple 苹果', imageUrl: 'data:image/png;base64,iVBORw0KGgo=' },
    ])
    const wrapper = mountDialog(true, '', { _id: 'apple-id', text: 'apple', explains: '苹果' })
    const img = await waitForSelector<HTMLImageElement>('.word-ai-mnemonic-links img')
    expect(img.getAttribute('src')).toBe('data:image/png;base64,iVBORw0KGgo=')
    expect(img.getAttribute('alt')).toContain('A')
    expect(img.getAttribute('alt')).toContain('Apple 苹果')
    expect(img.classList.contains('word-ai-mnemonic-thumb')).toBe(true)
    expect(document.body.querySelector('.word-ai-mnemonic-links .word-ai-mnemonic-glyph')).toBeNull()
    wrapper.unmount()
  })

  it('本地字母联想把 emoji/文本映射渲染为 span 而非 img', async () => {
    localStorage.setItem(AI_ASSISTANT_STORAGE_KEY, '1')
    selectModel('utoolsai')
    mockMnemonic([
      { text: 'A', label: 'Apple 苹果', imageUrl: '🍎' },
    ])
    const wrapper = mountDialog(true, '', { _id: 'apple-id', text: 'apple', explains: '苹果' })
    const glyph = await waitForSelector<HTMLElement>('.word-ai-mnemonic-links .word-ai-mnemonic-glyph')
    expect(glyph.textContent).toContain('🍎')
    expect(document.body.querySelector('.word-ai-mnemonic-links img')).toBeNull()
    expect(document.body.textContent).toContain('Apple 苹果')
    wrapper.unmount()
  })

  it('本地字母联想缺图或空 label 时有文字 fallback', async () => {
    localStorage.setItem(AI_ASSISTANT_STORAGE_KEY, '1')
    selectModel('utoolsai')
    mockMnemonic([
      { text: 'B', label: '', imageUrl: '' },
    ])
    const wrapper = mountDialog(true, '', { _id: 'boy-id', text: 'boy', explains: '男孩' })
    const fallback = await waitForSelector<HTMLElement>('.word-ai-mnemonic-links .word-ai-mnemonic-fallback')
    expect(fallback.textContent?.trim()).toBeTruthy()
    expect(document.body.querySelector('.word-ai-mnemonic-links img')).toBeNull()
    const labelFallback = document.body.querySelector('.word-ai-mnemonic-links .word-ai-mnemonic-label-fallback')
    expect(labelFallback?.textContent?.trim()).toBeTruthy()
    expect(document.body.textContent).toContain('B')
    wrapper.unmount()
  })

  it('本地字母联想图片加载失败时回退为文字占位，不保留破图', async () => {
    localStorage.setItem(AI_ASSISTANT_STORAGE_KEY, '1')
    selectModel('utoolsai')
    mockMnemonic([
      { text: 'C', label: 'Cat 猫', imageUrl: 'data:image/png;base64,broken' },
    ])
    const wrapper = mountDialog(true, '', { _id: 'cat-id', text: 'cat', explains: '猫' })
    const img = await waitForSelector<HTMLImageElement>('.word-ai-mnemonic-links img')
    img.dispatchEvent(new Event('error'))
    await nextTick()
    expect(document.body.querySelector('.word-ai-mnemonic-links img')).toBeNull()
    const fallback = document.body.querySelector('.word-ai-mnemonic-links .word-ai-mnemonic-fallback')
    expect(fallback?.textContent?.trim()).toBeTruthy()
    expect(document.body.textContent).toContain('Cat 猫')
    wrapper.unmount()
  })

  it('无消息且未生成时不渲染空消息区与大段占位，输入框可见可输入', async () => {
    localStorage.setItem(AI_ASSISTANT_STORAGE_KEY, '1')
    selectModel('utoolsai')
    vi.mocked(generateMnemonic).mockClear()
    const wrapper = mountDialog(true, '', { _id: 'shop-id', text: 'shop', explains: '商店' })
    await waitForSelector('.ai-assistant-dialog')
    await nextTick()
    expect(document.body.querySelector('.ai-messages')).toBeNull()
    expect(document.body.querySelector('.ai-empty')).toBeNull()
    expect(document.body.textContent).not.toContain('选择上面的学习方式，或直接输入你的疑问')
    expect(document.body.querySelectorAll('.ai-example-chip').length).toBeGreaterThan(0)
    const textarea = await waitForSelector<HTMLTextAreaElement>('.ai-assistant-dialog textarea')
    expect(textarea.disabled).toBe(false)
    await setTextareaValue('输入一个问题')
    expect(textarea.value).toBe('输入一个问题')
    wrapper.unmount()
  })

  it('点击示例按钮写入输入框并尝试聚焦', async () => {
    localStorage.setItem(AI_ASSISTANT_STORAGE_KEY, '1')
    selectModel('utoolsai')
    const focusSpy = vi.spyOn(HTMLTextAreaElement.prototype, 'focus')
    const wrapper = mountDialog(true)
    const textarea = await waitForSelector<HTMLTextAreaElement>('.ai-assistant-dialog textarea')
    const chip = await waitForSelector<HTMLButtonElement>('.ai-example-chip')
    chip.click()
    await flushPromises()
    await nextTick()
    expect(textarea.value).toContain('apple')
    expect(focusSpy).toHaveBeenCalled()
    wrapper.unmount()
  })

  it('发送消息后消息区出现并展示对话内容', async () => {
    localStorage.setItem(AI_ASSISTANT_STORAGE_KEY, '1')
    selectModel('utoolsai', 'utools-picked-model')
    const wrapper = mountDialog(true)
    await waitForSelector('.ai-assistant-dialog')
    expect(document.body.querySelector('.ai-messages')).toBeNull()
    await setTextareaValue('帮我找一下和 apple 有关的单词')
    const sendButton = await waitForSelector<HTMLButtonElement>('[data-testid="ai-assistant-send"]')
    expect(sendButton.disabled).toBe(false)
    await clickSend()
    const messages = await waitForSelector<HTMLElement>('.ai-messages')
    expect(messages.textContent).toContain('帮我找一下和 apple 有关的单词')
    expect(messages.textContent).toContain('已找到 apple 相关单词')
    wrapper.unmount()
  })

  it('uTools AI 失败时显示含 provider 的中文错误且不丢失用户消息', async () => {
    localStorage.setItem(AI_ASSISTANT_STORAGE_KEY, '1')
    selectModel('utoolsai', 'utools-picked-model')
    aiMock.mockRejectedValueOnce(new Error('boom'))
    const wrapper = mountDialog(true)
    await waitForSelector('.ai-assistant-dialog')
    await setTextareaValue('生成助记')
    await clickSend()
    const text = document.body.textContent || ''
    expect(text).toContain('AI 调用失败')
    expect(text).toContain('utoolsai')
    expect(text).toContain('生成助记')
    wrapper.unmount()
  })
})
