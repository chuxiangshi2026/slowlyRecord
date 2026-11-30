// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest'
import { mount } from '@vue/test-utils'
import { createTestingPinia } from '@pinia/testing'
import MyListItem from './MyListItem.vue'
import type { Word } from '@/types/words'

const mocks = vi.hoisted(() => ({ trackEvent: vi.fn() }))
vi.mock('@/utils/stats', () => ({ trackEvent: mocks.trackEvent }))

function makeWord(text: string): Word {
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
  } as Word
}

describe('MyListItem', () => {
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
})
