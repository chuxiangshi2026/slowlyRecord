// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen, waitFor, within } from '@testing-library/vue'
import ElementPlus, { ElMessage } from 'element-plus'
import '@testing-library/jest-dom'
import WordBookPage from './WordBookPage.vue'

vi.setConfig({ testTimeout: 30000 })

const mocks = vi.hoisted(() => ({
  completeRound: vi.fn(),
  loadAll: vi.fn(async () => {}),
  push: vi.fn(),
  replace: vi.fn(),
  speak: vi.fn(),
  updatePageContent: vi.fn(async () => ({ ok: true })),
  claimSampleBook: vi.fn(async () => ({ ok: true })),
  getAllWordBanks: vi.fn(async () => [] as any[]),
  addAndUpdateWordsToBank: vi.fn(async () => true),
  generateMnemonicText: vi.fn(async () => '场景联想助记'),
}))

const page = {
  _id: 'page_1', type: 'wb_page', bookId: 'book_1', chapterId: 'chapter_1', name: 'old 篇', order: 1,
  key: { type: 'letters', value: 'old' },
  words: [{ entryId: 'entry_1', sourceId: 'word_1', text: 'fold', explains: '折叠' }],
  source: {}, level: 0, nextReviewAt: 0, ctime: 1, utime: 1,
}

vi.mock('vue-router', () => ({
  useRoute: () => ({ params: { pageId: 'page_1' }, query: {} }),
  useRouter: () => ({ push: mocks.push, replace: mocks.replace }),
  onBeforeRouteLeave: vi.fn(),
}))
vi.mock('@/stores/wordBook', () => ({
  useWordBookStore: () => ({
    loading: false,
    pages: [page, { ...page, _id: 'page_2', chapterId: 'chapter_2', name: 'OLD 篇' }],
    loadAll: mocks.loadAll,
    getPage: (id: string) => id === page._id ? page : undefined,
    chaptersOf: () => [
      { _id: 'chapter_1', name: 'old' },
      { _id: 'chapter_2', name: 'OLD' },
    ],
    pagesOf: () => [page],
    completeRound: mocks.completeRound,
    updatePageContent: mocks.updatePageContent,
    claimSampleBook: mocks.claimSampleBook,
  }),
}))
vi.mock('@/utils/wordbank-manager', () => ({ getAllWordBanks: mocks.getAllWordBanks }))
vi.mock('@/utils/ai-assist', () => ({ generateMnemonicText: mocks.generateMnemonicText }))
vi.mock('@/stores/words', () => ({
  useWordsStore: () => ({ autoSpeak: false, words: [], count: 0, listWords: vi.fn(), currentWordBankId: 'bank_cur', addAndUpdateWordsToBank: mocks.addAndUpdateWordsToBank, switchWordBank: vi.fn(async () => true) }),
}))
vi.mock('@/adapters/tts', () => ({ getTtsAdapter: () => ({ speak: mocks.speak }) }))
vi.mock('element-plus', async (importOriginal) => {
  const actual = await importOriginal<typeof import('element-plus')>()
  return { ...actual, ElMessage: { success: vi.fn(), error: vi.fn(), warning: vi.fn(), info: vi.fn() } }
})

describe('词集学习页', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    localStorage.clear()
    page.key = { type: 'letters', value: 'old' }
    page.words = [{ entryId: 'entry_1', sourceId: 'word_1', text: 'fold', explains: '折叠' }]
  })

  it('章节目录按章节树展示，可打开学习页或进入章节', async () => {
    render(WordBookPage, { global: { plugins: [ElementPlus] } })
    await fireEvent.click(await screen.findByRole('button', { name: '章节目录' }))
    const dialog = await screen.findByRole('dialog', { name: '章节目录' })
    expect(within(dialog).getByRole('button', { name: /1\. old.*1 页 · 1 词.*同名/ })).toBeInTheDocument()
    await fireEvent.click(within(dialog).getByRole('button', { name: 'P1 OLD 篇' }))
    expect(mocks.push).toHaveBeenCalledWith('/word-book/page/page_2')
  })

  it('查看模式悬浮发音并显示释义，单击标记全部后进入复习', async () => {
    page.words = [
      { entryId: 'entry_1', sourceId: 'word_1', text: 'fold', explains: '折叠' },
      { entryId: 'entry_2', sourceId: 'word_2', text: 'bold', explains: '大胆的' },
    ]
    render(WordBookPage, { global: { plugins: [ElementPlus] } })

    const fold = await screen.findByRole('button', { name: 'fold，标记为已记住' })
    expect(fold.closest('.map-node')).toHaveClass('hoverable')
    await fireEvent.mouseEnter(fold)
    expect(mocks.speak).toHaveBeenCalledWith('fold', { lang: 'en' })
    expect(document.querySelector('.detail-explains')).toHaveTextContent('折叠')

    await fireEvent.click(fold)
    expect(document.querySelector('.detail-explains')).toHaveTextContent('已记住，释义已隐藏')
    const bold = screen.getByRole('button', { name: 'bold，标记为已记住' })
    await fireEvent.mouseEnter(bold)
    await fireEvent.click(bold)

    expect(screen.getByRole('radio', { name: '复习' })).toBeChecked()
    expect(fold).toHaveTextContent('点击显示释义')
    expect(mocks.completeRound).not.toHaveBeenCalled()
  })

  it('词根匹配部分使用红色标识', async () => {
    page.key = { type: 'root', value: 'port' }
    page.words = [{ entryId: 'entry_1', sourceId: 'word_1', text: 'export', explains: '出口' }]
    render(WordBookPage, { global: { plugins: [ElementPlus] } })
    await screen.findByRole('button', { name: 'export，标记为已记住' })
    expect(document.querySelector('.key-match-root')).toHaveTextContent('port')
  })

  it('先揭示再判定；保存失败仍显示总结和重试入口', async () => {
    mocks.completeRound
      .mockResolvedValueOnce({ ok: false, message: '模拟保存失败' })
      .mockResolvedValueOnce({ ok: true, item: page })
    render(WordBookPage, { global: { plugins: [ElementPlus] } })

    await fireEvent.click(await screen.findByText('复习'))
    const node = await screen.findByRole('button', { name: /fold，显示释义/ })
    await fireEvent.click(node)
    expect(node).toHaveTextContent('折叠')
    expect(mocks.completeRound).not.toHaveBeenCalled()

    await fireEvent.click(node)
    await screen.findByRole('button', { name: '重试保存' })
    expect(screen.getByText('共 1 词')).toBeInTheDocument()
    expect(screen.getByText('本轮结果保存失败，请重试')).toBeInTheDocument()
    expect(mocks.completeRound).toHaveBeenCalledTimes(1)

    await fireEvent.click(screen.getByRole('button', { name: '重试保存' }))
    await waitFor(() => expect(mocks.completeRound).toHaveBeenCalledTimes(2))
    expect(screen.queryByRole('button', { name: '重试保存' })).not.toBeInTheDocument()
    expect(screen.getByText('共 1 词')).toBeInTheDocument()
  })

  it('复习模式开启「直接显示释义」后免点按，首击即标记已记住', async () => {
    mocks.completeRound.mockResolvedValue({ ok: true, item: page })
    render(WordBookPage, { global: { plugins: [ElementPlus] } })

    await fireEvent.click(await screen.findByText('复习'))
    const node = await screen.findByRole('button', { name: /fold，显示释义/ })
    expect(node).toHaveTextContent('点击显示释义')

    await fireEvent.click(screen.getByRole('checkbox', { name: '直接显示释义' }))
    expect(localStorage.getItem('sr_wordbook_direct_meaning')).toBe('1')
    expect(node).toHaveTextContent('折叠')

    await fireEvent.click(node)
    await screen.findByText('共 1 词')
    expect(mocks.completeRound).toHaveBeenCalledTimes(1)
  })

  it('错词移到队尾，其他词判对后仍不结算，重看成功才完成', async () => {
    mocks.completeRound.mockResolvedValue({ ok: true, item: page })
    page.words = [
      { entryId: 'entry_1', sourceId: 'word_1', text: 'fold', explains: '折叠' },
      { entryId: 'entry_2', sourceId: 'word_2', text: 'bold', explains: '大胆的' },
      { entryId: 'entry_3', sourceId: 'word_3', text: 'hold', explains: '握住' },
    ]
    render(WordBookPage, { global: { plugins: [ElementPlus] } })
    await fireEvent.click(await screen.findByText('复习'))
    const nodes = () => Array.from(document.querySelectorAll<HTMLButtonElement>('.node-main'))
    const first = nodes()[0]
    const wrongText = first.querySelector('.node-word')?.textContent
    const wrongEntryId = page.words.find(word => word.text === first.getAttribute('aria-label')?.split('，')[0])!.entryId

    await fireEvent.click(first)
    await fireEvent.click(screen.getByRole('button', { name: '还没记住' }))
    expect(nodes()[2].querySelector('.node-word')).toHaveTextContent(wrongText!)
    expect(mocks.completeRound).not.toHaveBeenCalled()

    for (const node of nodes().slice(0, 2)) {
      await fireEvent.click(node)
      await fireEvent.click(node)
    }
    expect(mocks.completeRound).not.toHaveBeenCalled()

    const retry = nodes()[2]
    await fireEvent.click(retry)
    await fireEvent.click(retry)
    await waitFor(() => expect(mocks.completeRound).toHaveBeenCalledTimes(1))
    expect(mocks.completeRound.mock.calls[0][1]).toMatchObject({
      total: 3,
      firstTryKnown: 2,
      firstTryWrongEntryIds: [wrongEntryId],
    })
  })

  it('离开复习或进入编辑前确认是否丢弃草稿', async () => {
    const confirm = vi.spyOn(window, 'confirm').mockReturnValueOnce(false).mockReturnValueOnce(true)
    render(WordBookPage, { global: { plugins: [ElementPlus] } })
    await fireEvent.click(await screen.findByText('复习'))
    await fireEvent.click(await screen.findByRole('button', { name: /fold，显示释义/ }))
    expect(localStorage.getItem('sr_wordbook_round_page_1')).toBeTruthy()

    await fireEvent.click(screen.getByText('查看'))
    await waitFor(() => expect(screen.getByRole('radio', { name: '复习' })).toBeChecked())
    expect(localStorage.getItem('sr_wordbook_round_page_1')).toBeTruthy()

    await fireEvent.click(screen.getByText('查看'))
    expect(screen.getByRole('radio', { name: '查看' })).toBeChecked()
    expect(localStorage.getItem('sr_wordbook_round_page_1')).toBeNull()
    confirm.mockRestore()
  })

  it('导图节点保留短语与句子中的空格，不会把字母连在一起', async () => {
    page.key = { type: 'root', value: 'port' }
    page.words = [
      { entryId: 'entry_1', sourceId: 'word_1', text: 'take care of', explains: '照顾' },
      { entryId: 'entry_2', sourceId: 'word_2', text: 'export goods', explains: '出口货物' },
    ]
    render(WordBookPage, { global: { plugins: [ElementPlus] } })
    const takeCare = await screen.findByRole('button', { name: /take care of，标记为已记住/ })
    expect(takeCare.querySelector('.node-word')?.textContent).toBe('take care of')
    const exportGoods = screen.getByRole('button', { name: /export goods，标记为已记住/ })
    expect(exportGoods.querySelector('.node-word')?.textContent).toBe('export goods')
    const match = exportGoods.querySelector('.key-match-root')
    expect(match?.textContent).toBe('port')
  })

  it('页头不再有 AI 菜单；编辑词条弹窗内可生成记忆点并随保存写入本页', async () => {
    localStorage.setItem('slowlyrecord_ai_assistant_enabled', '1')
    page.words = [
      { entryId: 'entry_1', sourceId: 'word_1', text: 'fold', explains: '折叠' },
      { entryId: 'entry_2', sourceId: 'word_2', text: 'bold', explains: '大胆的' },
    ]
    render(WordBookPage, { global: { plugins: [ElementPlus] } })
    expect(screen.queryByTestId('wordbook-ai-menu')).toBeNull()
    expect(screen.queryByTestId('wordbook-ai-trigger')).toBeNull()
    const node = await screen.findByRole('button', { name: 'fold，标记为已记住' })
    await fireEvent.click(node)
    await fireEvent.click(await screen.findByRole('button', { name: '编辑单词' }))
    const aiBtn = await screen.findByTestId('wordbook-ai-mnemonic')
    await fireEvent.click(aiBtn)
    await waitFor(() => expect(mocks.generateMnemonicText).toHaveBeenCalledWith('fold'))
    const saveButtons = screen.getAllByRole('button', { name: '保存' })
    await fireEvent.click(saveButtons[saveButtons.length - 1])
    await waitFor(() => expect(mocks.updatePageContent).toHaveBeenCalled())
    const [, content] = mocks.updatePageContent.mock.calls[0]
    expect(content.words[0].memoryTip).toBe('场景联想助记')
  })

  it('AI 总开关关闭时编辑词条弹窗不显示 AI 生成按钮', async () => {
    page.words = [
      { entryId: 'entry_1', sourceId: 'word_1', text: 'fold', explains: '折叠' },
      { entryId: 'entry_2', sourceId: 'word_2', text: 'bold', explains: '大胆的' },
    ]
    render(WordBookPage, { global: { plugins: [ElementPlus] } })
    const node = await screen.findByRole('button', { name: 'fold，标记为已记住' })
    await fireEvent.click(node)
    await fireEvent.click(await screen.findByRole('button', { name: '编辑单词' }))
    expect(screen.queryByTestId('wordbook-ai-mnemonic')).toBeNull()
  })

  it('导图节点按百分比定位，任何窗口尺寸都保持放射布局', async () => {
    render(WordBookPage, { global: { plugins: [ElementPlus] } })
    await screen.findByRole('group', { name: 'old 篇 中心导图' })
    expect((document.querySelector('.map-node') as HTMLElement).style.left).toContain('%')
  })

  it('刷新释义从词库拉取最新内容，保留本页字段，未找到的跳过', async () => {
    page.words = [
      { entryId: 'entry_1', sourceId: 'word_1', text: 'fold', explains: '折叠', note: '本页备注' },
      { entryId: 'entry_2', sourceId: '', text: 'mold', explains: '模具' },
    ]
    mocks.getAllWordBanks.mockResolvedValue([
      { id: 'bank_1', name: '默认词库', words: [{ _id: 'word_1', text: 'fold', explains: '折叠；弯曲', phonetic: '/fəʊld/' }] },
    ])
    render(WordBookPage, { global: { plugins: [ElementPlus] } })

    await fireEvent.click(await screen.findByRole('button', { name: '刷新释义' }))
    await waitFor(() => expect(mocks.updatePageContent).toHaveBeenCalled())

    const savedWords = mocks.updatePageContent.mock.calls[0][1].words
    expect(savedWords[0]).toMatchObject({ entryId: 'entry_1', explains: '折叠；弯曲', phonetic: '/fəʊld/', note: '本页备注' })
    expect(savedWords[1]).toMatchObject({ entryId: 'entry_2', explains: '模具' })
    expect(savedWords[1]).not.toHaveProperty('phonetic')

    const { ElMessage } = await import('element-plus')
    expect(ElMessage.success).toHaveBeenCalledWith('已刷新 1 个词条，1 个未找到来源')
  })

  it('页头一键加入单词列表：已存在词自动跳过，只写入新词且可用弹窗去单词列表', async () => {
    page.words = [
      { entryId: 'entry_1', sourceId: 'word_1', text: 'fold', explains: '折叠' },
      { entryId: 'entry_2', sourceId: 'word_2', text: 'bold', explains: '大胆的', phonetic: '/bəʊld/' },
    ]
    mocks.getAllWordBanks.mockResolvedValue([
      { id: 'bank_cur', name: '默认词库', words: [{ text: ' Fold ' }] },
    ] as any)
    render(WordBookPage, { global: { plugins: [ElementPlus] } })
    await fireEvent.click(await screen.findByRole('button', { name: '一键加入单词列表' }))
    await waitFor(() => expect(mocks.addAndUpdateWordsToBank).toHaveBeenCalledTimes(1))
    const [bankId, payload] = mocks.addAndUpdateWordsToBank.mock.calls[0]
    expect(bankId).toBe('bank_cur')
    expect(payload).toHaveLength(1)
    expect(payload[0]).toMatchObject({ text: 'bold', explains: '大胆的', level: 1, remember: false, phonetic: '/bəʊld/' })
    expect(payload[0]._id).not.toBe('word_2')

    await fireEvent.click(await screen.findByRole('button', { name: '去单词列表学习' }))
    await waitFor(() => expect(mocks.push).toHaveBeenCalledWith('/word'))
  })

  it('详情面板单词加入单词列表：新词一键加入，已存在词不重复写库', async () => {
    page.words = [
      { entryId: 'entry_1', sourceId: 'word_1', text: 'fold', explains: '折叠' },
      { entryId: 'entry_2', sourceId: 'word_2', text: 'bold', explains: '大胆的' },
    ]
    mocks.getAllWordBanks.mockResolvedValue([
      { id: 'bank_cur', name: '默认词库', words: [{ text: 'fold' }] },
    ] as any)
    render(WordBookPage, { global: { plugins: [ElementPlus] } })
    await fireEvent.mouseEnter(await screen.findByRole('button', { name: 'fold，标记为已记住' }))
    const addBtn = await screen.findByRole('button', { name: '加入单词列表' })
    await fireEvent.click(addBtn)
    await waitFor(() => expect(ElMessage.info).toHaveBeenCalled())
    expect(mocks.addAndUpdateWordsToBank).not.toHaveBeenCalled()

    await fireEvent.mouseEnter(await screen.findByRole('button', { name: 'bold，标记为已记住' }))
    await fireEvent.click(addBtn)
    await waitFor(() => expect(mocks.addAndUpdateWordsToBank).toHaveBeenCalledTimes(1))
    expect(mocks.addAndUpdateWordsToBank.mock.calls[0][1][0]).toMatchObject({ text: 'bold', level: 1 })
    expect(ElMessage.success).toHaveBeenCalled()
  })

  it('详情面板例句可点击朗读，使用词库语言调用 TTS', async () => {
    page.words = [{
      entryId: 'entry_1', sourceId: 'word_1', text: 'fold', explains: '折叠',
      examples: [{ english: 'Fold the paper in half.', chinese: '把纸对折。' }],
    }]
    render(WordBookPage, { global: { plugins: [ElementPlus] } })
    await fireEvent.mouseEnter(await screen.findByRole('button', { name: 'fold，标记为已记住' }))
    await waitFor(() => expect(document.querySelector('[data-testid="wordbook-speak-example"]')).toBeTruthy())
    await fireEvent.click(document.querySelector('[data-testid="wordbook-speak-example"]')!)
    expect(mocks.speak).toHaveBeenCalledWith('Fold the paper in half.', { lang: 'en' })
  })
})
