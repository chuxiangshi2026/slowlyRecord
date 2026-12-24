// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen, waitFor } from '@testing-library/vue'
import { mount } from '@vue/test-utils'
import ElementPlus, { ElSelect } from 'element-plus'
import AddToWordBankDialog from './AddToWordBankDialog.vue'
import type { WordBookWord } from '@/types/word-book'

const mocks = vi.hoisted(() => ({
  getAllWordBanks: vi.fn(),
  addAndUpdateWordsToBank: vi.fn(async () => true),
}))

vi.mock('@/utils/wordbank-manager', () => ({ getAllWordBanks: mocks.getAllWordBanks }))
vi.mock('@/stores/words', () => ({
  useWordsStore: () => ({
    currentWordBankId: 'b1',
    addAndUpdateWordsToBank: mocks.addAndUpdateWordsToBank,
  }),
}))

const make = (text: string): WordBookWord => ({ sourceId: `src-${text}`, text, explains: `${text}释义` })

describe('加入单词列表目标词库弹窗', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mocks.addAndUpdateWordsToBank.mockResolvedValue(true)
    mocks.getAllWordBanks.mockResolvedValue([
      { id: 'b1', name: '默认库', words: [{ text: 'apple' }] },
      { id: 'b2', name: '自建库', words: [] },
    ])
  })

  it('默认当前词库并展示新增/跳过/本批重复预览，提交只传新词并发出 done', async () => {
    const { emitted } = render(AddToWordBankDialog, {
      props: { modelValue: true, words: [make('apple'), make('banana'), make('banana')], sourceLabel: '本页' },
      global: { plugins: [ElementPlus] },
    })
    await screen.findByText(/待新增 1 个新词，已存在跳过 1 个，本批重复 1 个/)
    const btn = screen.getByRole('button', { name: /加入 1 个新词/ })
    await fireEvent.click(btn)
    await waitFor(() => expect(mocks.addAndUpdateWordsToBank).toHaveBeenCalledTimes(1))
    const [bankId, payload] = mocks.addAndUpdateWordsToBank.mock.calls[0]
    expect(bankId).toBe('b1')
    expect(payload).toHaveLength(1)
    expect(payload[0].text).toBe('banana')
    expect(emitted()['done']?.[0]).toEqual([{ added: 1, skipped: 1, bankName: '默认库', bankId: 'b1' }])
    expect(emitted()['update:modelValue']?.[0]).toEqual([false])
  })

  it('切换目标词库后按新目标重新计算预览并写入目标库', async () => {
    const view = mount(AddToWordBankDialog, {
      props: { modelValue: true, words: [make('apple'), make('banana')] },
      global: { plugins: [ElementPlus] },
    })
    await screen.findByText(/待新增 1 个新词，已存在跳过 1 个/)
    view.findComponent(ElSelect).vm.$emit('update:modelValue', 'b2')
    await screen.findByText(/待新增 2 个新词，已存在跳过 0 个/)
    await fireEvent.click(screen.getByRole('button', { name: /加入 2 个新词/ }))
    await waitFor(() => expect(mocks.addAndUpdateWordsToBank).toHaveBeenCalledTimes(1))
    expect(mocks.addAndUpdateWordsToBank.mock.calls[0][0]).toBe('b2')
  })

  it('写入失败时不关闭弹窗也不发出 done', async () => {
    mocks.addAndUpdateWordsToBank.mockResolvedValueOnce(false)
    const { emitted } = render(AddToWordBankDialog, {
      props: { modelValue: true, words: [make('cherry')] },
      global: { plugins: [ElementPlus] },
    })
    await screen.findByText(/待新增 1 个新词/)
    await fireEvent.click(screen.getByRole('button', { name: /加入 1 个新词/ }))
    await waitFor(() => expect(mocks.addAndUpdateWordsToBank).toHaveBeenCalledTimes(1))
    expect(emitted()['done']).toBeUndefined()
  })
})
