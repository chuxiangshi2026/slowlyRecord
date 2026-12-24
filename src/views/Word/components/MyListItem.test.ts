// @vitest-environment jsdom
import { describe, expect, it, vi, beforeEach } from 'vitest'
import { mount } from '@vue/test-utils'
import { createTestingPinia } from '@pinia/testing'
import { createPinia, setActivePinia } from 'pinia'
import MyListItem from './MyListItem.vue'
import { useWordsStore } from '@/stores/words'
import { useGoalStore } from '@/stores/goal'
import type { Word } from '@/types/words'
import { AI_ASSISTANT_STORAGE_KEY, writeAiAssistantEnabled } from '@/utils/ai-assistant-flag'

const mocks = vi.hoisted(() => ({ trackEvent: vi.fn(), speak: vi.fn() }))
vi.mock('@/utils/stats', () => ({ trackEvent: mocks.trackEvent }))
vi.mock('@/adapters/tts', () => ({ getTtsAdapter: () => ({ speak: mocks.speak, stop: vi.fn() }) }))

function makeWord(text: string, overrides: Partial<Word> = {}): Word {
  return {
    _id: `word-${text}`,
    text,
    explains: '照顾',
    explainedHidden: false,
    pronunciation: '',
    isReview: true,
    ctime: new Date(),
    learnDate: new Date(),
    level: 1,
    image: '',
    phonetic: '',
    remember: false,
    itemType: text.includes(' ') ? 'phrase' : 'word',
    ...overrides,
  } as Word
}

describe('MyListItem', () => {
  beforeEach(() => localStorage.clear())

  it('词组显示时应保留中间空格', () => {
    const word = makeWord('take care')
    const wrapper = mount(MyListItem, {
      props: {
        word,
        modelValue: word,
      },
      global: {
        plugins: [createTestingPinia()],
        stubs: {
          'el-tooltip': { template: '<span><slot /></span>' },
        },
      },
    })

    const wordText = wrapper.find('.word-components').text()
    expect(wordText).toBe('take care')
    expect(wordText).not.toBe('takecare')
  })

  it('历史/自定义 itemType=word 的多词文本也保留空格', () => {
    const word = makeWord('take care of', { itemType: 'word' })
    const wrapper = mount(MyListItem, {
      props: { word, modelValue: word },
      global: {
        plugins: [createTestingPinia()],
        stubs: { 'el-tooltip': { template: '<span><slot /></span>' } },
      },
    })

    expect(wrapper.find('.word-components').text()).toBe('take care of')
    wrapper.unmount()
  })

  it('AI 总开关关闭时不显示卡片 AI 入口', () => {
    const word = makeWord('shop')
    const wrapper = mount(MyListItem, {
      props: { word, modelValue: word },
      global: {
        plugins: [createTestingPinia()],
        stubs: { 'el-tooltip': { template: '<span><slot /></span>' } },
      },
    })

    expect(wrapper.find('.letter-memory-action').exists()).toBe(false)
    expect(wrapper.find('.operate .letter-memory-action').exists()).toBe(false)
  })

  it('AI 总开关变更后同步显示或隐藏入口', async () => {
    localStorage.setItem(AI_ASSISTANT_STORAGE_KEY, '1')
    const word = makeWord('shop')
    const wrapper = mount(MyListItem, {
      props: { word, modelValue: word },
      global: {
        plugins: [createTestingPinia()],
        stubs: { 'el-tooltip': { template: '<span><slot /></span>' } },
      },
    })
    expect(wrapper.find('.letter-memory-action').exists()).toBe(true)

    writeAiAssistantEnabled(false)
    await wrapper.vm.$nextTick()
    expect(wrapper.find('.letter-memory-action').exists()).toBe(false)
  })

  it('AI 学词入口放在标题区，不挤占底部复习操作', () => {
    localStorage.setItem(AI_ASSISTANT_STORAGE_KEY, '1')
    const word = makeWord('shop')
    const wrapper = mount(MyListItem, {
      props: { word, modelValue: word },
      global: {
        plugins: [createTestingPinia()],
        stubs: { 'el-tooltip': { template: '<span><slot /></span>' } },
      },
    })

    expect(wrapper.find('.word .letter-memory-action').exists()).toBe(true)
    expect(wrapper.find('.operate .letter-memory-action').exists()).toBe(false)
    expect(wrapper.findAll('.operate-group')[0].findAll('.iconHover')).toHaveLength(2)
    wrapper.unmount()
  })

  it('点击 AI 学词时发出当前单词 ID', async () => {
    localStorage.setItem(AI_ASSISTANT_STORAGE_KEY, '1')
    const word = makeWord('shop')
    const wrapper = mount(MyListItem, {
      props: { word, modelValue: word },
      global: {
        plugins: [createTestingPinia()],
        stubs: { 'el-tooltip': { template: '<span><slot /></span>' } },
      },
    })

    await wrapper.find('.letter-memory-action').trigger('click')

    expect(wrapper.emitted('ai-tutor')).toEqual([[word._id]])
    expect(wrapper.emitted('letter-memory')).toBeUndefined()
  })

  it('点击认识时记录一次复习作答', async () => {
    const word = makeWord('hello')
    mocks.trackEvent.mockClear()
    const wrapper = mount(MyListItem, {
      props: {
        word,
        modelValue: word,
      },
      global: {
        plugins: [createTestingPinia({
          initialState: {
            words: {words: [word], memoryFirmness: '正常'},
          },
        })],
        stubs: {
          'el-tooltip': { template: '<span><slot /></span>' },
        },
      },
    })

    await wrapper.find('.icon-check').trigger('click')

    expect(mocks.trackEvent).toHaveBeenCalledWith('review', 'answer', 'remember')
    wrapper.unmount()
  })
})

describe('MyListItem 复习作答与每日目标', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  // 真实 pinia：goal store 计数真实累加；words store 的 addAndUpdateWord 打桩拦截 DB 写入
  function setup(word: Word, disableActions = 0) {
    setActivePinia(createPinia())
    const wordsStore = useWordsStore()
    wordsStore.words = [word]
    const updateSpy = vi.spyOn(wordsStore, 'addAndUpdateWord').mockResolvedValue(undefined)
    const goalStore = useGoalStore()
    const wrapper = mount(MyListItem, {
      props: { word, modelValue: word, disableActions },
      global: { stubs: { 'el-tooltip': { template: '<span><slot /></span>' } } },
    })
    return { wrapper, updateSpy, goalStore }
  }

  it('disableActions=1（批量选择）时 forget 被拦截：不改词、不发 review.answer、目标计数不增', async () => {
    const word = makeWord('blocked')
    const { wrapper, updateSpy, goalStore } = setup(word, 1)

    await wrapper.find('.icon-close').trigger('click')

    expect(updateSpy).not.toHaveBeenCalled()
    expect(goalStore.todayCount).toBe(0)
    expect(mocks.trackEvent).not.toHaveBeenCalledWith('review', 'answer', 'forget')
  })

  it('disableActions=3（拼写练习）时 forget 同样被拦截', async () => {
    const word = makeWord('blocked3')
    const { wrapper, updateSpy, goalStore } = setup(word, 3)

    await wrapper.find('.icon-close').trigger('click')

    expect(updateSpy).not.toHaveBeenCalled()
    expect(goalStore.todayCount).toBe(0)
    expect(mocks.trackEvent).not.toHaveBeenCalledWith('review', 'answer', 'forget')
  })

  it('disableActions=2（已记完列表）保持既有行为：forget 仍生效（锁定现状，勿改）', async () => {
    const word = makeWord('legacy2', { level: 5 })
    const { wrapper, updateSpy, goalStore } = setup(word, 2)

    await wrapper.find('.icon-close').trigger('click')

    expect(updateSpy).toHaveBeenCalledWith(expect.objectContaining({ _id: word._id, level: 1 }))
    expect(goalStore.todayCount).toBe(1)
    expect(mocks.trackEvent).toHaveBeenCalledWith('review', 'answer', 'forget')
  })

  it('有效作答（disableActions=0）时 remember 与 forget 各累计 1 次今日目标', async () => {
    const rememberWord = makeWord('valid-remember')
    const a = setup(rememberWord, 0)
    await a.wrapper.find('.icon-check').trigger('click')
    expect(a.goalStore.todayCount).toBe(1)
    expect(mocks.trackEvent).toHaveBeenCalledWith('review', 'answer', 'remember')
    a.wrapper.unmount()

    const forgetWord = makeWord('valid-forget', { level: 5 })
    const b = setup(forgetWord, 0)
    await b.wrapper.find('.icon-close').trigger('click')
    expect(b.goalStore.todayCount).toBe(1)
    expect(mocks.trackEvent).toHaveBeenCalledWith('review', 'answer', 'forget')
    b.wrapper.unmount()
  })
  it('level 1 反复点「不认识」仍只计 1 次今日目标（单词留在待复习列表）', async () => {
    const word = makeWord('level1-repeat', { level: 1 })
    const { wrapper, goalStore } = setup(word, 0)

    await wrapper.find('.icon-close').trigger('click')
    await wrapper.find('.icon-close').trigger('click')
    await wrapper.find('.icon-close').trigger('click')

    expect(goalStore.todayCount).toBe(1)
    expect(mocks.trackEvent).toHaveBeenCalledWith('review', 'answer', 'forget')
    wrapper.unmount()
  })
})

describe('MyListItem 例句展示', () => {
  const mountItem = (word: Word) => mount(MyListItem, {
    props: { word, modelValue: word },
    global: {
      plugins: [createTestingPinia()],
      stubs: { 'el-tooltip': { template: '<span><slot /></span>' } },
    },
  })

  it('有例句时渲染例句区，英文与中文都在', () => {
    const word = makeWord('example')
    word.examples = [
      { english: 'This is an example sentence.', chinese: '这是一个例句。' },
    ]
    const wrapper = mountItem(word)
    const ex = wrapper.find('.word-examples')
    expect(ex.exists()).toBe(true)
    expect(ex.find('.example-en').text()).toBe('This is an example sentence.')
    expect(ex.find('.example-zh').text()).toBe('这是一个例句。')
  })

  it('无例句时不占位（旧数据/内置词库）', () => {
    const wrapper = mountItem(makeWord('plain'))
    expect(wrapper.find('.word-examples').exists()).toBe(false)
  })

  it('隐藏中文释义时例句同步隐藏', async () => {
    const word = makeWord('hidden case')
    word.examples = [{ english: 'en', chinese: 'zh' }]
    word.explainedHidden = true
    const wrapper = mountItem(word)
    expect((wrapper.find('.word-examples').element as HTMLElement).hidden).toBe(true)
  })

  it('卡片例句显示时可点击朗读整句且不会触发单词播放或标记复习', async () => {
    mocks.speak.mockClear()
    const word = makeWord('refuse', {
      explainedHidden: false,
      examples: [{ english: 'She refused to answer the question.', chinese: '她拒绝回答这个问题。' }],
    })
    const wrapper = mount(MyListItem, {
      props: { word, modelValue: word, showExplained: 1 },
      global: {
        plugins: [createTestingPinia()],
        stubs: { 'el-tooltip': { template: '<span><slot /></span>' } },
      },
    })
    const btn = wrapper.find('[data-testid="card-speak-example"]')
    expect(btn.exists()).toBe(true)
    await btn.trigger('click')
    expect(mocks.speak).toHaveBeenCalledWith('She refused to answer the question.', { lang: 'en' })
    expect(wrapper.emitted('answered')).toBeUndefined()
  })
})
