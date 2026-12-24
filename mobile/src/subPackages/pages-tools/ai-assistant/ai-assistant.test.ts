// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'

const lifecycle = vi.hoisted(() => ({
  load: undefined as ((query?: any) => void) | undefined,
  show: undefined as (() => void) | undefined,
  unload: undefined as (() => void) | undefined,
}))

const mocks = vi.hoisted(() => ({
  importWords: vi.fn(),
  loadWords: vi.fn(() => Promise.resolve()),
  runCustomChatTurn: vi.fn(),
}))

vi.mock('@dcloudio/uni-app', () => ({
  onLoad: (cb: (query?: any) => void) => { lifecycle.load = cb },
  onShow: (cb: () => void) => { lifecycle.show = cb },
  onUnload: (cb: () => void) => { lifecycle.unload = cb },
}))

vi.mock('@/stores/useMobileWords', () => ({
  useMobileWords: () => ({
    allWords: [],
    words: [],
    bankList: [
      { id: 'bank-current', name: '我的当前词库' },
      { id: 'bank-cet4', name: '四级核心' },
    ],
    currentBankId: 'bank-current',
    reviewWords: [],
    loadWords: mocks.loadWords,
    importWords: mocks.importWords,
  }),
}))
vi.mock('@/stores/useTextMemory', () => ({
  useTextMemory: () => ({ articles: [], dueArticleCount: 0, load: vi.fn() }),
}))
vi.mock('@/stores/useNumberMemory', () => ({
  useNumberMemory: () => ({ entries: [], dueEntries: [], load: vi.fn() }),
}))
vi.mock('@/stores/useMemoryPalace', () => ({
  useMemoryPalace: () => ({
    palaces: [], load: vi.fn(), dueCount: () => 0, getPalace: () => undefined, pegsOf: () => [],
  }),
}))
vi.mock('./ai-agent', async (importOriginal) => ({
  ...(await importOriginal<typeof import('./ai-agent')>()),
  runCustomChatTurn: mocks.runCustomChatTurn,
}))
vi.mock('../../../utils/navigation', () => ({ openPage: vi.fn(() => Promise.resolve()) }))

import AssistantPage from './ai-assistant.vue'
import { AI_CHAT_HISTORY_KEY } from '../../../utils/ai-connection'

const GEN_KEY = 'slowlyrecord_ai_chat_generation'
let storage: Record<string, any>

function deferred<T>() {
  let resolve!: (value: T) => void
  let reject!: (reason?: any) => void
  const promise = new Promise<T>((res, rej) => { resolve = res; reject = rej })
  return { promise, resolve, reject }
}

async function mountAssistant() {
  const wrapper = mount(AssistantPage, {
    global: {
      mixins: [{ computed: { themeClass: () => '' } }],
      stubs: { AppBackground: true, picker: true },
    },
  })
  lifecycle.load?.({ mode: 'custom' })
  lifecycle.show?.()
  await flushPromises()
  return wrapper
}

function messageTexts(wrapper: Awaited<ReturnType<typeof mountAssistant>>): string[] {
  return wrapper.findAll('.msg-row .msg-text').map((node) => node.text())
}

function clearHistoryExternally() {
  storage[AI_CHAT_HISTORY_KEY] = []
  storage[GEN_KEY] = (Number(storage[GEN_KEY]) || 0) + 1
}

beforeEach(() => {
  setActivePinia(createPinia())
  storage = {
    slowly_translation_platform: 'mymemory',
    slowly_translation_keys: { deepseek: { appkey: 'sk-fake', key: 'deepseek-chat' } },
    slowly_ai_preferred_provider: 'deepseek',
    slowlyrecord_ai_data_access: '1',
  }
  vi.stubGlobal('uni', {
    getStorageSync: vi.fn((key: string) => storage[key] ?? ''),
    setStorageSync: vi.fn((key: string, value: any) => { storage[key] = value }),
    removeStorageSync: vi.fn((key: string) => { delete storage[key] }),
    showToast: vi.fn(),
    navigateTo: vi.fn(),
    pageScrollTo: vi.fn(),
    setClipboardData: vi.fn(),
  })
  mocks.importWords.mockReset()
  mocks.runCustomChatTurn.mockReset()
})

afterEach(() => {
  vi.unstubAllGlobals()
  lifecycle.load = undefined
  lifecycle.show = undefined
  lifecycle.unload = undefined
})

describe('ai-assistant.vue AI生成 显著标识', () => {
  it('AI 对话页未配置模型时也显示 AI生成/人工智能生成 横幅', async () => {
    storage.slowly_translation_keys = {}
    const wrapper = await mountAssistant()
    expect(wrapper.find('.ai-gen-banner').exists()).toBe(true)
    expect(wrapper.find('.ai-gen-banner').text()).toContain('AI生成')
    expect(wrapper.find('.ai-gen-banner').text()).toContain('人工智能生成')
  })

  it('每条 AI 回复上方都有 AI生成 标签，用户消息不贴该标签', async () => {
    storage[AI_CHAT_HISTORY_KEY] = [
      { role: 'user', text: '你好' },
      { role: 'assistant', text: '你好，我是助手' },
    ]
    const wrapper = await mountAssistant()
    const rows = wrapper.findAll('.msg-row')
    expect(rows).toHaveLength(2)
    expect(rows[0].find('.msg-ai-tag').exists()).toBe(false)
    expect(rows[1].find('.msg-ai-tag').exists()).toBe(true)
    expect(rows[1].find('.msg-ai-tag').text()).toBe('AI生成')
  })
})

describe('ai-assistant.vue 清空历史与代次隔离', () => {
  it('无在途时去设置页清空再返回：消息为空且不复活，之后新对话只保存新消息', async () => {
    storage[AI_CHAT_HISTORY_KEY] = [{ role: 'user', text: '旧消息' }]
    const wrapper = await mountAssistant()
    expect(messageTexts(wrapper)).toContain('旧消息')

    clearHistoryExternally()
    lifecycle.show?.()
    await flushPromises()
    expect(messageTexts(wrapper)).toEqual([])
    expect(storage[AI_CHAT_HISTORY_KEY]).toEqual([])

    mocks.runCustomChatTurn.mockResolvedValueOnce({ text: '新回复', actions: [], cards: [], messages: [] })
    await wrapper.find('textarea.chat-input').setValue('新问题')
    await wrapper.find('.send-btn').trigger('click')
    await flushPromises()
    const saved = storage[AI_CHAT_HISTORY_KEY]
    expect(saved.map((item: any) => item.text)).toEqual(['新问题', '新回复'])
    expect(storage[GEN_KEY]).toBe(1)
    wrapper.unmount()
  })

  it('在途请求未结束时去清空、返回前旧响应完成：存储保持空且返回后界面也为空', async () => {
    storage[AI_CHAT_HISTORY_KEY] = [{ role: 'user', text: '旧消息' }]
    const pending = deferred<any>()
    mocks.runCustomChatTurn.mockReturnValueOnce(pending.promise)

    const wrapper = await mountAssistant()
    await wrapper.find('textarea.chat-input').setValue('在途问题')
    await wrapper.find('.send-btn').trigger('click')
    expect(storage[AI_CHAT_HISTORY_KEY].map((m: any) => m.text)).toEqual(['旧消息', '在途问题'])

    clearHistoryExternally()
    pending.resolve({ text: '迟到的旧回复', actions: [], cards: [], messages: [] })
    await flushPromises()
    expect(storage[AI_CHAT_HISTORY_KEY]).toEqual([])

    lifecycle.show?.()
    await flushPromises()
    expect(messageTexts(wrapper)).toEqual([])
    expect(storage[AI_CHAT_HISTORY_KEY]).toEqual([])
    wrapper.unmount()
  })

  it('在途请求未结束时先返回助手页，旧响应随后完成：既不写存储也不写回当前列表', async () => {
    const pending = deferred<any>()
    mocks.runCustomChatTurn.mockReturnValueOnce(pending.promise)
    const wrapper = await mountAssistant()

    await wrapper.find('textarea.chat-input').setValue('在途问题')
    await wrapper.find('.send-btn').trigger('click')

    clearHistoryExternally()
    lifecycle.show?.()
    await flushPromises()
    expect(messageTexts(wrapper)).toEqual([])

    pending.resolve({ text: '迟到的旧回复', actions: [], cards: [], messages: [] })
    await flushPromises()
    expect(storage[AI_CHAT_HISTORY_KEY]).toEqual([])
    expect(messageTexts(wrapper)).toEqual([])

    // 清空后新对话正常落库
    mocks.runCustomChatTurn.mockResolvedValueOnce({ text: '新回复', actions: [], cards: [], messages: [] })
    await wrapper.find('textarea.chat-input').setValue('全新问题')
    await wrapper.find('.send-btn').trigger('click')
    await flushPromises()
    expect(storage[AI_CHAT_HISTORY_KEY].map((m: any) => m.text)).toEqual(['全新问题', '新回复'])
    wrapper.unmount()
  })

  it('普通离开未清空时历史保留；页面卸载时取消未完成请求且不再回写', async () => {
    storage[AI_CHAT_HISTORY_KEY] = [{ role: 'user', text: '保留消息' }]
    const pending = deferred<any>()
    let capturedSignal: AbortSignal | undefined
    mocks.runCustomChatTurn.mockImplementationOnce((opts: any) => {
      capturedSignal = opts.signal
      return pending.promise
    })
    const wrapper = await mountAssistant()

    // 普通离开再返回（未清空）保留历史
    lifecycle.show?.()
    await flushPromises()
    expect(messageTexts(wrapper)).toContain('保留消息')

    await wrapper.find('textarea.chat-input').setValue('将被卸载取消的问题')
    await wrapper.find('.send-btn').trigger('click')
    expect(capturedSignal?.aborted).toBe(false)

    lifecycle.unload?.()
    expect(capturedSignal?.aborted).toBe(true)
    pending.reject(Object.assign(new Error('请求已取消'), { code: 'ABORTED' }))
    await flushPromises()
    // 发送时已持久化的用户消息保留，卸载中止后不得追加助手消息或覆盖写入
    expect(storage[AI_CHAT_HISTORY_KEY].map((m: any) => m.text)).toEqual(['保留消息', '将被卸载取消的问题'])
    wrapper.unmount()
  })
})

describe('ai-assistant.vue AI 加词确认卡与落库一致', () => {
  it('模型指定不存在的词库时展示真实当前词库名并写入其 bankId，失败保留重试且数量取实际数组长度', async () => {
    mocks.importWords
      .mockResolvedValueOnce({ imported: [], updated: 0, success: false, message: '词库写入失败' })
      .mockResolvedValueOnce({ imported: [{ id: 'w-new', word: 'pear' }], updated: 0, success: true })

    mocks.runCustomChatTurn.mockImplementationOnce(async (input: any) => {
      const toolOut = input.executeTool('prepare_add_words', { words: ['pear'], bankName: '模型幻觉词库' })
      return { text: '请确认', actions: toolOut.action ? [toolOut.action] : [], cards: [], messages: [] }
    })

    const wrapper = await mountAssistant()
    await wrapper.find('textarea.chat-input').setValue('帮我加 pear')
    await wrapper.find('.send-btn').trigger('click')
    await flushPromises()

    const card = wrapper.find('.action-card')
    expect(card.exists()).toBe(true)
    expect(card.find('.card-detail').text()).toContain('「我的当前词库」')
    expect(card.find('.card-detail').text()).not.toContain('模型幻觉词库')

    // 第一次确认写库失败：透传失败、显示重试入口
    await card.find('button.card-primary').trigger('click')
    await flushPromises()
    expect(mocks.importWords).toHaveBeenCalledTimes(1)
    expect(mocks.importWords.mock.calls[0][1]).toBe('bank-current')
    expect(wrapper.find('.action-card button.card-primary').exists()).toBe(true)
    expect(wrapper.text()).toContain('词库写入失败')

    // 重试成功：按实际 imported 数组长度展示
    await wrapper.find('.action-card button.card-primary').trigger('click')
    await flushPromises()
    expect(mocks.importWords).toHaveBeenCalledTimes(2)
    expect(wrapper.text()).toContain('已加入 1 个词条')
    expect(storage[AI_CHAT_HISTORY_KEY]).toBeDefined()
    wrapper.unmount()
  })

  it('importWords 返回空 imported 数组时新增数为 0 而非候选词数', async () => {
    mocks.importWords.mockResolvedValueOnce({ imported: [], updated: 0, success: true, message: '均已存在' })
    mocks.runCustomChatTurn.mockImplementationOnce(async (input: any) => {
      const toolOut = input.executeTool('prepare_add_words', { words: ['pear'], bankName: '四级核心' })
      return { text: '请确认', actions: toolOut.action ? [toolOut.action] : [], cards: [], messages: [] }
    })
    const wrapper = await mountAssistant()
    await wrapper.find('textarea.chat-input').setValue('加 pear 到四级')
    await wrapper.find('.send-btn').trigger('click')
    await flushPromises()

    const card = wrapper.find('.action-card')
    expect(card.find('.card-detail').text()).toContain('「四级核心」')
    await card.find('button.card-primary').trigger('click')
    await flushPromises()
    expect(mocks.importWords.mock.calls[0][1]).toBe('bank-cet4')
    expect(wrapper.find('.action-card').text()).not.toContain('已加入 1 个词条')
    wrapper.unmount()
  })
})
