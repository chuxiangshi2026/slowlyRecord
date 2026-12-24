// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { mount } from '@vue/test-utils'
import WordBookPage from './page.vue'

const api = vi.hoisted(() => ({
  completeRound: vi.fn(),
  loadWords: vi.fn(async () => {}),
  ensureBankLoaded: vi.fn(async () => {}),
  importWords: vi.fn(),
  switchBank: vi.fn(),
  bankList: [
    { id: 'default', name: '默认词库', language: 'en' },
    { id: 'bank2', name: '考研词库', language: 'en' },
  ],
  currentBankId: 'default',
}))
const storage = vi.hoisted(() => ({} as Record<string, string>))
const page = vi.hoisted(() => ({
  _id: 'p1', type: 'wb_page', bookId: 'b1', chapterId: 'c1', name: '测试页', order: 1,
  key: { type: 'root', value: 'act' }, words: [
    { entryId: 'e1', sourceId: 'w1', text: 'act', explains: '行动' },
    { entryId: 'e2', sourceId: 'w2', text: 'actor', explains: '演员' },
  ],
  source: {}, level: 0, nextReviewAt: 0, ctime: 1, utime: 1,
}))

vi.mock('@dcloudio/uni-app', () => ({
  onLoad: (callback: (options: any) => void) => callback({ pageId: 'p1' }),
  onShow: (callback: () => void) => callback(),
}))
vi.mock('@/stores/useTheme', () => ({
  useTheme: () => ({ primaryColor: '#3B705F' }),
}))
vi.mock('@/stores/useMobileWords', () => ({
  useMobileWords: () => ({
    bankList: api.bankList,
    currentBankId: api.currentBankId,
    loadWords: api.loadWords,
    ensureBankLoaded: api.ensureBankLoaded,
    getBankById: (id: string) => api.bankList.find(b => b.id === id),
    importWords: api.importWords,
    switchBank: api.switchBank,
  }),
}))
vi.mock('@/stores/useWordBook', () => ({
  useWordBook: () => ({
    getPage: () => page,
    chaptersOf: () => [],
    pages: [],
    load: vi.fn(),
    completeRound: api.completeRound,
  }),
}))

function mountPage() {
  return mount(WordBookPage, { global: { mixins: [{ computed: { themeClass: () => '' } }], stubs: { AppBackground: true } } })
}

describe('移动端词集复习页', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    api.completeRound.mockReturnValue({ ok: true })
    api.currentBankId = 'default'
    api.importWords.mockResolvedValue({ imported: [], updated: 0, skippedCount: 0, invalidCount: 0, success: true })
    for (const key of Object.keys(storage)) delete storage[key]
    vi.stubGlobal('uni', {
      showToast: vi.fn(),
      navigateBack: vi.fn(),
      navigateTo: vi.fn(),
      showModal: vi.fn(),
      showActionSheet: vi.fn(),
      getStorageSync: (key: string) => storage[key] || '',
      setStorageSync: (key: string, value: string) => { storage[key] = value },
      removeStorageSync: (key: string) => { delete storage[key] },
    })
  })

  function cardByText(wrapper: ReturnType<typeof mountPage>, text: string) {
    return wrapper.findAll('.node-card').find(card => card.find('.node-word').text() === text)!
  }

  const roundCall = (wrongIds: string[]) => [
    'p1',
    {
      total: 2,
      firstTryKnown: 2 - wrongIds.length,
      retriedCount: wrongIds.length,
      firstTryWrongEntryIds: wrongIds,
      finishedAt: expect.any(Number),
    },
    { practice: false },
  ]

  it('揭示与判定分开，错词移到队尾，首轮错词改对后仍按错词结算', async () => {
    const wrapper = mountPage()
    await wrapper.find('switch').trigger('change', { detail: { value: true } })
    const actCard = cardByText(wrapper, 'act')
    await actCard.trigger('click')
    expect(actCard.text()).toContain('行动')
    expect(api.completeRound).not.toHaveBeenCalled()

    await actCard.find('.action.no').trigger('click')
    expect(wrapper.findAll('.node-card').at(-1)!.text()).toContain('行动')
    await cardByText(wrapper, 'actor').find('.action.ok').trigger('click')
    expect(api.completeRound).not.toHaveBeenCalled()

    await cardByText(wrapper, 'act').find('.action.ok').trigger('click')
    expect(api.completeRound).toHaveBeenCalledWith(...roundCall(['e1']))
    expect(wrapper.text()).toContain('本轮完成')
    expect(storage.sr_mobile_wordbook_round_p1).toBeUndefined()
  })

  it('已记住可再次点击撤销，不计入结算', async () => {
    const wrapper = mountPage()
    const ok = cardByText(wrapper, 'act').find('.action.ok')
    await ok.trigger('click')
    expect(cardByText(wrapper, 'act').classes()).toContain('marked')
    await ok.trigger('click')
    expect(cardByText(wrapper, 'act').classes()).not.toContain('marked')
    expect(api.completeRound).not.toHaveBeenCalled()
  })

  it('保存失败时显示重试入口，重试成功后关闭本轮', async () => {
    api.completeRound
      .mockReturnValueOnce({ ok: false, message: '存储已满' })
      .mockReturnValueOnce({ ok: true })
    const wrapper = mountPage()
    const cards = wrapper.findAll('.node-card')
    await cards[0].find('.action.ok').trigger('click')
    await cards[1].find('.action.ok').trigger('click')
    expect(wrapper.text()).not.toContain('本轮完成')
    expect(wrapper.text()).toContain('存储已满')

    await wrapper.find('.save-retry').trigger('click')
    expect(wrapper.text()).toContain('本轮完成')
    expect(api.completeRound).toHaveBeenCalledTimes(2)
  })

  it('中途离开后恢复乱序、错词与揭示状态', async () => {
    const first = mountPage()
    const actCard = cardByText(first, 'act')
    await actCard.trigger('click')
    await actCard.find('.action.no').trigger('click')
    expect(storage.sr_mobile_wordbook_round_p1).toBeTruthy()
    first.unmount()

    const second = mountPage()
    const restoredAct = cardByText(second, 'act')
    expect(restoredAct.classes()).toContain('wrong')
    expect(second.findAll('.node-card').at(-1)!.text()).toContain('行动')
    await restoredAct.find('.action.ok').trigger('click')
    await cardByText(second, 'actor').find('.action.ok').trigger('click')
    expect(api.completeRound).toHaveBeenCalledWith(...roundCall(['e1']))
  })

  it('完成后再记一遍按练习轮结算，不调整正式复习时间', async () => {
    const wrapper = mountPage()
    for (const card of wrapper.findAll('.node-card')) {
      await card.find('.action.ok').trigger('click')
    }
    expect(wrapper.text()).toContain('本轮完成')
    expect(api.completeRound).toHaveBeenCalledWith(...roundCall([]))

    await wrapper.find('.primary-btn').trigger('click')
    for (const card of wrapper.findAll('.node-card')) {
      await card.find('.action.ok').trigger('click')
    }
    expect(api.completeRound).toHaveBeenLastCalledWith(
      'p1',
      expect.objectContaining({ total: 2, firstTryKnown: 2 }),
      { practice: true },
    )
    expect(wrapper.text()).toContain('练习模式')
  })
})

describe('学习页词条加入单词列表（移动端）', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    api.completeRound.mockReturnValue({ ok: true })
    api.currentBankId = 'default'
    api.importWords.mockReset()
    api.importWords.mockResolvedValue({ imported: [], updated: 0, skippedCount: 0, invalidCount: 0, success: true })
    for (const key of Object.keys(storage)) delete storage[key]
    vi.stubGlobal('uni', {
      showToast: vi.fn(),
      navigateBack: vi.fn(),
      navigateTo: vi.fn(),
      showModal: vi.fn(),
      showActionSheet: vi.fn(),
      getStorageSync: (key: string) => storage[key] || '',
      setStorageSync: (key: string, value: string) => { storage[key] = value },
      removeStorageSync: (key: string) => { delete storage[key] },
    })
  })

  it('页头一键加入本页：mergeExisting=false 只新增，确认后去单词列表学习', async () => {
    api.importWords.mockResolvedValueOnce({
      imported: [{ word: 'act' }, { word: 'actor' }], updated: 0, skippedCount: 0, invalidCount: 0, success: true,
    })
    const wrapper = mountPage()
    await wrapper.find('.bank-btn').trigger('click')
    await new Promise(r => setTimeout(r, 20))
    expect(api.importWords).toHaveBeenCalledTimes(1)
    const [payload, bankId, opts] = api.importWords.mock.calls[0]
    expect(bankId).toBe('default')
    expect(opts).toEqual({ mergeExisting: false })
    expect(payload).toHaveLength(2)
    expect(payload[0]).toMatchObject({ id: '', word: 'act', meaning: '行动', level: 1, needsReview: true })
    expect((uni.showModal as any)).toHaveBeenCalledTimes(1)
    const modalArg = (uni.showModal as any).mock.calls[0][0]
    expect(modalArg.content).toContain('默认词库')
    modalArg.success({ confirm: true })
    expect(api.switchBank).not.toHaveBeenCalled() // 已在默认词库，无需切换
    expect((uni.navigateTo as any)).toHaveBeenCalledWith({ url: '/pages/words/words' })
  })

  it('单卡「＋词库」只加该词；已存在时不弹成功框且提示已在词库', async () => {
    api.importWords.mockResolvedValueOnce({
      imported: [], updated: 0, skippedCount: 1, invalidCount: 0, success: true,
    })
    const wrapper = mountPage()
    const card = wrapper.findAll('.node-card').find(c => c.find('.node-word').text() === 'act')!
    await card.find('.action.bank').trigger('click')
    await new Promise(r => setTimeout(r, 20))
    expect(api.importWords).toHaveBeenCalledTimes(1)
    expect(api.importWords.mock.calls[0][0]).toHaveLength(1)
    expect(api.importWords.mock.calls[0][0][0]).toMatchObject({ word: 'act', id: '' })
    expect((uni.showToast as any)).toHaveBeenCalledWith({ title: '所选单词已在该词库中', icon: 'none' })
    expect((uni.showModal as any)).not.toHaveBeenCalled()
    // 点击卡片上的按钮不触发揭示/标记复习
    expect(card.classes()).not.toContain('marked')
    expect(card.classes()).not.toContain('wrong')
  })

  it('可切换目标词库后按所选词库导入；写入失败给出提示且不跳转', async () => {
    api.importWords.mockResolvedValueOnce({
      imported: [], updated: 0, skippedCount: 0, invalidCount: 0, success: false, message: '词库写入失败',
    })
    ;(uni.showActionSheet as any).mockImplementationOnce((arg: any) => arg.success({ tapIndex: 1 }))
    const wrapper = mountPage()
    await wrapper.find('.bank-target').trigger('click')
    expect(wrapper.find('.bank-target').text()).toContain('考研词库')

    await cardWord(wrapper, 'actor').find('.action.bank').trigger('click')
    await new Promise(r => setTimeout(r, 20))
    expect(api.importWords.mock.calls[0][1]).toBe('bank2')
    expect((uni.showToast as any)).toHaveBeenCalledWith({ title: '词库写入失败', icon: 'none' })
    expect((uni.showModal as any)).not.toHaveBeenCalled()
  })

  function cardWord(wrapper: ReturnType<typeof mountPage>, text: string) {
    return wrapper.findAll('.node-card').find(c => c.find('.node-word').text() === text)!
  }
})
