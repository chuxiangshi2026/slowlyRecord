import { describe, it, expect, vi, afterEach } from 'vitest'
import { resolveNumberStoryAiConfig, generateNumberStory, readNumberStoryAiStatus } from './number-story-ai'

afterEach(() => vi.unstubAllGlobals())

describe('pages-memory 数字故事 AI（避免跨分包引用）', () => {
  it('未配置显式模型时配置为空，配置后生成带数字桩的提示请求', async () => {
    expect(resolveNumberStoryAiConfig({ deepseek: { appkey: 'key' } }, 'deepseek')).toBeNull()
    const config = resolveNumberStoryAiConfig({ deepseek: { appkey: 'key', key: 'deepseek-chat' } }, 'deepseek')
    expect(config?.model).toBe('deepseek-chat')

    const request = vi.fn((options: any) => options.success({ statusCode: 200, data: { choices: [{ message: { content: '蜡烛点亮三角架，椅儿顺着山寺滑下' } }] } }))
    const story = await generateNumberStory(
      { title: '示例号码', numbers: '13912', pegChain: '1=蜡烛，39=三角，12=椅儿' },
      {
        config,
        request: request as any,
      },
    )
    expect(story).toContain('蜡烛')
    expect(request.mock.calls[0][0].data.messages[1].content).toContain('1=蜡烛')
  })

  it('AI 关闭或未配模型时状态准确反映', () => {
    const map = new Map<string, any>()
    vi.stubGlobal('uni', { getStorageSync: (key: string) => map.get(key) })
    expect(readNumberStoryAiStatus().enabled).toBe(false)
    map.set('slowlyrecord_ai_assistant_enabled', '1')
    expect(readNumberStoryAiStatus()).toEqual({ enabled: true, customAiReady: false })
  })

  it('真实 storage：slowly_ai_preferred_provider 优先于旧翻译平台键，仅无有效值时回退旧键', async () => {
    const store = new Map<string, any>()
    const request = vi.fn((options: any) => {
      options.success({ statusCode: 200, data: { choices: [{ message: { content: '数字故事' } }] } })
      return { abort: vi.fn() }
    })
    vi.stubGlobal('uni', {
      getStorageSync: (key: string) => store.get(key) ?? '',
      setStorageSync: (key: string, value: any) => { store.set(key, value) },
      request,
    })
    store.set('slowlyrecord_ai_assistant_enabled', '1')
    store.set('slowly_translation_keys', {
      deepseek: { appkey: 'sk-deepseek-fake', key: 'deepseek-chat' },
      kimi: { appkey: 'sk-kimi-fake', key: 'moonshot-v1-8k' },
      glm: { appkey: 'sk-glm-fake', key: 'glm-4-flash' },
    })
    store.set('slowly_translation_platform', 'deepseek')
    store.set('slowly_ai_preferred_provider', 'kimi')

    await generateNumberStory({ title: '号码', numbers: '1234', pegChain: '1=树' })
    expect(request.mock.calls[0][0].url).toBe('https://api.moonshot.cn/v1/chat/completions')
    expect(request.mock.calls[0][0].header.Authorization).toBe('Bearer sk-kimi-fake')

    // 首选键为非法值（翻译免费引擎名等）时才回退旧翻译平台键
    store.set('slowly_ai_preferred_provider', 'mymemory')
    await generateNumberStory({ title: '号码', numbers: '1234', pegChain: '1=树' })
    expect(request.mock.calls[1][0].url).toBe('https://api.deepseek.com/v1/chat/completions')
    expect(request.mock.calls[1][0].header.Authorization).toBe('Bearer sk-deepseek-fake')

    // 首选键缺失（空串）时回退旧翻译平台键
    store.set('slowly_ai_preferred_provider', '')
    store.set('slowly_translation_platform', 'glm')
    await generateNumberStory({ title: '号码', numbers: '1234', pegChain: '1=树' })
    expect(request.mock.calls[2][0].url).toBe('https://open.bigmodel.cn/api/paas/v4/chat/completions')
    expect(readNumberStoryAiStatus().customAiReady).toBe(true)
  })
})
