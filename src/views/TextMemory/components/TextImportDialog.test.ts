// @vitest-environment jsdom
// testTimeout: 挂载 ElementPlus + jsdom 渲染较重，全量并行跑时偶发 5s 默认超时，放宽到 30s
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { reactive } from 'vue'
import { render, screen, fireEvent, waitFor, within } from '@testing-library/vue'
import { createPinia, setActivePinia } from 'pinia'
import ElementPlus from 'element-plus'
import '@testing-library/jest-dom'
import TextImportDialog from './TextImportDialog.vue'
import { loadPackPreviews } from '@/utils/knowledge-pack-preview'

vi.setConfig({ testTimeout: 30000 })

// 每个用例在 setup 中重建响应式 mock store
let mockKnowledgeStore: any
let mockPalaceStore: any

const TEXT_PACKS = [
  { id: 'pack-text', name: '二十四节气', description: '描述', itemCount: 24, ordered: true, usableAsPeg: true, category: 'text' },
  { id: 'pack-text2', name: '唐诗精选', description: '描述2', itemCount: 50, ordered: false, usableAsPeg: false, category: 'text' },
]

const PEG_PACKS = [
  { id: 'pack-text', name: '二十四节气', description: '描述', itemCount: 24, ordered: true, usableAsPeg: true, category: 'text' },
]

vi.mock('@/stores/textMemory', () => ({
  useTextMemoryStore: () => ({ allTags: [] }),
}))

vi.mock('@/stores/knowledgeMemory', () => ({
  useKnowledgeMemoryStore: () => mockKnowledgeStore,
}))

vi.mock('@/stores/memoryPalace', () => ({
  useMemoryPalaceStore: () => mockPalaceStore,
}))

// 避免 axios/config 等依赖链，桩掉 AI 搜索模块（组件 setup 会调用 getAISearchConfig）
vi.mock('@/utils/ai-search-api', () => ({
  smartSearchWithAI: vi.fn(),
  getAISearchConfig: () => ({ enabled: false, provider: 'glm', apiKey: '', apiUrl: '', model: '' }),
  saveAISearchConfig: vi.fn(),
  testAIConnection: vi.fn(),
  generateTimelineEventsWithAI: vi.fn(),
}))

// 缩略预览不实际拉取包内容，直接返回固定缩略串
vi.mock('@/utils/knowledge-pack-preview', () => ({
  loadPackPreviews: vi.fn(async (packs: any[]) => {
    const map: Record<string, string> = {}
    for (const pack of packs) map[pack.id] = '🌱'
    return map
  }),
}))

// ElMessage 静默
vi.mock('element-plus', async (importOriginal) => {
  const actual = await importOriginal<typeof import('element-plus')>()
  return {
    ...actual,
    ElMessage: { success: vi.fn(), error: vi.fn(), warning: vi.fn(), info: vi.fn() },
  }
})

interface SetupOptions {
  props?: Record<string, any>
  // knowledge store 已导入包 id 清单
  knowledgeImportedIds?: string[]
  // palace store 现有宫殿列表
  palaces?: any[]
}

async function setup(options: SetupOptions = {}) {
  const pinia = createPinia()
  setActivePinia(pinia)

  mockKnowledgeStore = reactive({
    packList: [...TEXT_PACKS],
    importedIds: [...(options.knowledgeImportedIds ?? [])],
    customItems: [],
    loadImportedIds: vi.fn(() => Promise.resolve()),
    loadCustomItems: vi.fn(() => Promise.resolve()),
    addCustomItem: vi.fn((input: any) => Promise.resolve({ id: 'custom_x', ...input, ctime: Date.now() })),
    importPack: vi.fn((id: string) => {
      if (!mockKnowledgeStore.importedIds.includes(id)) mockKnowledgeStore.importedIds.push(id)
      return Promise.resolve()
    }),
  })

  mockPalaceStore = reactive({
    palaces: [...(options.palaces ?? [])],
    listPegPacks: () => [...PEG_PACKS],
    loadPalaces: vi.fn(() => Promise.resolve()),
    updatePalace: vi.fn(() => Promise.resolve({ ok: true })),
    importPackAsPalace: vi.fn(() =>
      Promise.resolve({ result: { ok: true }, palace: { _id: 'palace-new', name: '二十四节气' } }),
    ),
  })

  return render(TextImportDialog, {
    props: { modelValue: true, ...(options.props ?? {}) },
    global: {
      plugins: [pinia, ElementPlus],
    },
  })
}

// 当前激活的 tab 文案
function activeTabLabel(): string {
  return document.querySelector('.el-tabs__item.is-active')?.textContent?.trim() ?? ''
}

// 内置库二级面板中当前激活项的文案
function activeLibTabLabel(): string {
  const pane = document.getElementById('pane-library')
  return pane?.querySelector('.el-radio-button.is-active')?.textContent?.trim() ?? ''
}

describe('TextImportDialog（统一添加/导入入口）', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('包含手动添加/批量导入/文件导入/内置库四个 tab，默认定位内置库', async () => {
    await setup()

    const tabTexts = Array.from(document.querySelectorAll('.el-tabs__item')).map(el => el.textContent?.trim())
    expect(tabTexts).toEqual(['手动添加', '批量导入', '文件导入', '内置库'])
    expect(activeTabLabel()).toBe('内置库')
  })

  it('AI 总开关开启时增加 AI 生成 tab 并展示生成面板', async () => {
    localStorage.setItem('slowlyrecord_ai_assistant_enabled', '1')
    try {
      await setup()
      const tabTexts = Array.from(document.querySelectorAll('.el-tabs__item')).map(el => el.textContent?.trim())
      expect(tabTexts).toContain('AI 生成')
      await fireEvent.click(screen.getByRole('tab', { name: 'AI 生成' }))
      await waitFor(() => expect(document.querySelector('[data-testid="ai-text-prompt"]')).toBeTruthy())
    } finally {
      localStorage.removeItem('slowlyrecord_ai_assistant_enabled')
    }
  })

  it('initialTab=library + initialLibTab=knowledge 定位内置库-知识库，已导入包显示禁用态', async () => {
    await setup({ props: { initialTab: 'library', initialLibTab: 'knowledge' }, knowledgeImportedIds: ['pack-text'] })

    await waitFor(() => {
      expect(activeTabLabel()).toBe('内置库')
    }, { timeout: 3000 })
    expect(activeLibTabLabel()).toBe('知识库')

    const pane = document.getElementById('pane-library') as HTMLElement
    expect(within(pane).getByText('二十四节气')).toBeInTheDocument()
    expect(within(pane).getByText('唐诗精选')).toBeInTheDocument()

    // 已导入的包按钮为「已导入」且禁用
    const importedBtn = within(pane).getByRole('button', { name: '已导入' })
    expect(importedBtn).toBeDisabled()
  })

  it('initialTab=library + initialLibTab=pegPacks 定位内置库-宫殿桩库，已有对应宫殿的显示已导入', async () => {
    await setup({
      props: { initialTab: 'library', initialLibTab: 'pegPacks' },
      palaces: [{ _id: 'palace-1', name: '二十四节气', loci: [], sourcePackId: 'pack-text', ctime: 1, utime: 1 }],
    })

    await waitFor(() => {
      expect(activeTabLabel()).toBe('内置库')
    }, { timeout: 3000 })
    expect(activeLibTabLabel()).toBe('宫殿桩库')

    const pane = document.getElementById('pane-library') as HTMLElement
    expect(within(pane).getByText('二十四节气')).toBeInTheDocument()
    expect(within(pane).getByRole('button', { name: '已导入' })).toBeDisabled()
  })

  it('兼容旧调用：initialTab=knowledge 直接定位内置库-知识库', async () => {
    await setup({ props: { initialTab: 'knowledge' }, knowledgeImportedIds: ['pack-text'] })

    await waitFor(() => {
      expect(activeTabLabel()).toBe('内置库')
    }, { timeout: 3000 })
    expect(activeLibTabLabel()).toBe('知识库')

    const pane = document.getElementById('pane-library') as HTMLElement
    expect(within(pane).getByText('二十四节气')).toBeInTheDocument()
  })

  it('内置库-知识库点击导入调用 knowledgeMemory store.importPack', async () => {
    await setup({ props: { initialTab: 'library', initialLibTab: 'knowledge' } })

    const pane = document.getElementById('pane-library') as HTMLElement
    const row = within(pane).getByText('二十四节气').closest('.import-pack-row') as HTMLElement
    await fireEvent.click(within(row).getByRole('button', { name: '导入' }))

    expect(mockKnowledgeStore.importPack).toHaveBeenCalledWith('pack-text')
  })

  it('内置库-宫殿桩库点击导入调用 memoryPalace store.importPackAsPalace', async () => {
    await setup({ props: { initialTab: 'library', initialLibTab: 'pegPacks' } })

    const pane = document.getElementById('pane-library') as HTMLElement
    await fireEvent.click(within(pane).getByRole('button', { name: '导入' }))
    await waitFor(() => {
      expect(mockPalaceStore.importPackAsPalace).toHaveBeenCalledWith('pack-text')
    }, { timeout: 3000 })
  })

  it('内置库-知识库支持搜索过滤、按桩库分组、已导入行置灰', async () => {
    await setup({
      props: { initialTab: 'library', initialLibTab: 'knowledge' },
      knowledgeImportedIds: ['pack-text'],
    })

    await waitFor(() => {
      expect(activeLibTabLabel()).toBe('知识库')
    }, { timeout: 3000 })

    const pane = document.getElementById('pane-library') as HTMLElement

    // 分组：可作桩库的包与普通包分开
    expect(within(pane).getByText('可用作记忆宫殿桩库')).toBeInTheDocument()
    expect(within(pane).getByText('普通知识库')).toBeInTheDocument()

    // 已导入行置灰，其余行正常
    const importedRow = within(pane).getByText('二十四节气').closest('.import-pack-row') as HTMLElement
    expect(importedRow).toHaveClass('imported')
    expect(within(pane).getByText('唐诗精选').closest('.import-pack-row')).not.toHaveClass('imported')

    // 搜索过滤：命中项保留，被过滤空的分组标题不再渲染
    const search = within(pane).getByPlaceholderText('搜索知识库名称或描述')
    await fireEvent.update(search, '唐诗')
    await waitFor(() => {
      expect(within(pane).queryByText('二十四节气')).not.toBeInTheDocument()
    })
    expect(within(pane).getByText('唐诗精选')).toBeInTheDocument()
    expect(within(pane).queryByText('可用作记忆宫殿桩库')).not.toBeInTheDocument()

    await fireEvent.update(search, '不存在')
    await waitFor(() => {
      expect(within(pane).getByText('没有匹配的知识库')).toBeInTheDocument()
    })
    expect(within(pane).queryByText('普通知识库')).not.toBeInTheDocument()

    // 切换二级面板按需拉取缩略预览（初始定位不触发，真实环境由 el-dialog 的 opened 事件驱动）
    await fireEvent.click(within(pane).getByText('宫殿桩库'))
    await waitFor(() => {
      expect(loadPackPreviews).toHaveBeenCalledTimes(1)
    })
    expect(loadPackPreviews).toHaveBeenCalledWith(PEG_PACKS)

    await fireEvent.click(within(pane).getByText('知识库'))
    await waitFor(() => {
      expect(loadPackPreviews).toHaveBeenCalledWith(TEXT_PACKS)
    })
  })

  it('内置库-宫殿桩库支持搜索过滤', async () => {
    await setup({ props: { initialTab: 'library', initialLibTab: 'pegPacks' } })

    await waitFor(() => {
      expect(activeLibTabLabel()).toBe('宫殿桩库')
    }, { timeout: 3000 })

    const pane = document.getElementById('pane-library') as HTMLElement
    expect(within(pane).getByText('二十四节气')).toBeInTheDocument()

    await fireEvent.update(within(pane).getByPlaceholderText('搜索桩库名称或描述'), '不存在')
    await waitFor(() => {
      expect(within(pane).getByText('没有匹配的桩库')).toBeInTheDocument()
    })
    expect(within(pane).queryByText('二十四节气')).not.toBeInTheDocument()
  })

  it('手动添加（普通文本）表单提交后 emit import 单篇文章', async () => {
    const { emitted } = await setup()

    // 默认停在内置库 tab，先切到手动添加
    await fireEvent.click(screen.getByRole('tab', { name: '手动添加' }))
    await fireEvent.update(screen.getByPlaceholderText('请输入标题，如《静夜思》'), '静夜思')
    await fireEvent.update(screen.getByPlaceholderText('请输入文本内容...'), '床前明月光，疑是地上霜。举头望明月，低头思故乡。')
    await fireEvent.click(screen.getByRole('button', { name: '添加' }))

    await waitFor(() => {
      const events = emitted().import
      expect(events).toBeTruthy()
      const articles = (events[0] as any[])[0]
      expect(articles).toHaveLength(1)
      expect(articles[0].title).toBe('静夜思')
    }, { timeout: 3000 })
  })

  it('手动添加切换类型显示对应字段（诗词/时间线事件/宫殿桩）', async () => {
    await setup()
    // 默认停在内置库 tab，先切到手动添加
    await fireEvent.click(screen.getByRole('tab', { name: '手动添加' }))
    const pane = document.getElementById('pane-manual') as HTMLElement

    // 诗词：朝代/作者/年份/地点
    await fireEvent.click(within(pane).getByText('诗词'))
    await waitFor(() => {
      expect(within(pane).getByText('朝代')).toBeInTheDocument()
      expect(within(pane).getByText('正文')).toBeInTheDocument()
    }, { timeout: 3000 })

    // 时间线事件：事件名/年份/区域/描述
    await fireEvent.click(within(pane).getByText('时间线事件'))
    await waitFor(() => {
      expect(within(pane).getByText('事件名')).toBeInTheDocument()
      expect(within(pane).getByText('描述')).toBeInTheDocument()
    }, { timeout: 3000 })

    // 宫殿桩：所属宫殿/桩名/备选桩
    await fireEvent.click(within(pane).getByText('宫殿桩'))
    await waitFor(() => {
      expect(within(pane).getByText('所属宫殿')).toBeInTheDocument()
      expect(within(pane).getByText('桩名')).toBeInTheDocument()
      expect(within(pane).getByText('备选桩')).toBeInTheDocument()
    }, { timeout: 3000 })
  })

  it('手动添加-时间线事件保存后 emit import（走 mapLibraryEventToArticle 路径）', async () => {
    const { emitted } = await setup()
    // 默认停在内置库 tab，先切到手动添加
    await fireEvent.click(screen.getByRole('tab', { name: '手动添加' }))
    const pane = document.getElementById('pane-manual') as HTMLElement

    await fireEvent.click(within(pane).getByText('时间线事件'))
    await waitFor(() => {
      expect(within(pane).getByPlaceholderText('事件名称')).toBeInTheDocument()
    }, { timeout: 3000 })

    await fireEvent.update(within(pane).getByPlaceholderText('事件名称'), '贞观之治')
    await fireEvent.update(within(pane).getByPlaceholderText('具体事件描述...'), '唐太宗即位后励精图治，开创盛世。')
    await fireEvent.click(screen.getByRole('button', { name: '添加' }))

    await waitFor(() => {
      const events = emitted().import
      expect(events).toBeTruthy()
      const articles = (events[0] as any[])[0]
      expect(articles).toHaveLength(1)
      expect(articles[0].title).toBe('贞观之治')
      expect(articles[0].category).toBe('politics')
    }, { timeout: 3000 })
  })

  it('手动添加-知识条目保存到知识库 store.addCustomItem', async () => {
    await setup()
    // 默认停在内置库 tab，先切到手动添加
    await fireEvent.click(screen.getByRole('tab', { name: '手动添加' }))
    const pane = document.getElementById('pane-manual') as HTMLElement

    await fireEvent.click(within(pane).getByText('知识条目'))
    await waitFor(() => {
      expect(within(pane).getByPlaceholderText('如：水的化学式')).toBeInTheDocument()
    }, { timeout: 3000 })

    await fireEvent.update(within(pane).getByPlaceholderText('如：水的化学式'), '水的化学式')
    await fireEvent.update(within(pane).getByPlaceholderText('请输入答案或释义...'), 'H₂O')
    await fireEvent.click(screen.getByRole('button', { name: '添加' }))

    await waitFor(() => {
      expect(mockKnowledgeStore.addCustomItem).toHaveBeenCalledWith(
        expect.objectContaining({ question: '水的化学式', answer: 'H₂O' }),
      )
    }, { timeout: 3000 })
  })

  it('批量导入解析「语言：」元数据行，缺省时按内容自动检测', async () => {
    const { emitted } = await setup()

    await fireEvent.click(screen.getByRole('tab', { name: '批量导入' }))
    const pane = document.getElementById('pane-batch') as HTMLElement

    const batchText = [
      '标题：English Essay',
      '作者：Someone',
      '语言：en',
      'The quick brown fox jumps over the lazy dog.',
      '---',
      '标题：Auto Detected',
      'Practice makes perfect every single day.',
      '---',
      '标题：中文文章',
      '春眠不觉晓，处处闻啼鸟。',
    ].join('\n')
    await fireEvent.update(within(pane).getByPlaceholderText('粘贴批量导入的文本...'), batchText)
    await fireEvent.click(screen.getByRole('button', { name: '导入' }))

    await waitFor(() => {
      const events = emitted().import
      expect(events).toBeTruthy()
      const articles = (events[0] as any[])[0]
      expect(articles).toHaveLength(3)
      // 显式「语言：en」元数据
      expect(articles[0].language).toBe('en')
      // 英文内容自动检测为 en
      expect(articles[1].language).toBe('en')
      // 中文内容缺省为 zh
      expect(articles[2].language).toBe('zh')
    }, { timeout: 3000 })
  })

  it('批量导入「语言：」非法值回退按内容自动检测', async () => {
    const { emitted } = await setup()

    await fireEvent.click(screen.getByRole('tab', { name: '批量导入' }))
    const pane = document.getElementById('pane-batch') as HTMLElement

    const batchText = [
      '标题：Fallback',
      '语言：de',
      'The quick brown fox jumps over the lazy dog.',
    ].join('\n')
    await fireEvent.update(within(pane).getByPlaceholderText('粘贴批量导入的文本...'), batchText)
    await fireEvent.click(screen.getByRole('button', { name: '导入' }))

    await waitFor(() => {
      const events = emitted().import
      expect(events).toBeTruthy()
      const articles = (events[0] as any[])[0]
      expect(articles[0].language).toBe('en')
    }, { timeout: 3000 })
  })
})
