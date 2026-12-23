// @vitest-environment jsdom
import { describe, it, expect, beforeEach, vi } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import NumberMemoryEntries from './NumberMemoryEntries.vue'
import type { NumberMemoryEntry } from '@/types/number-memory'
import { getAllEntries, createEntry, updateEntry } from '@/utils/number-memory-entries-db'
import { ElMessage } from 'element-plus'

// vue-router mock（useRoute.query 可按用例改写）
const mocks = vi.hoisted(() => ({
  route: { query: {} as Record<string, string> },
  push: vi.fn(),
}))
vi.mock('vue-router', () => ({
  useRouter: vi.fn(() => ({ push: mocks.push })),
  useRoute: vi.fn(() => mocks.route),
}))

// Mock element-plus 消息相关
vi.mock('element-plus', async (importOriginal) => {
  const actual = await importOriginal()
  return {
    ...(actual as object),
    ElMessageBox: {
      confirm: vi.fn(() => Promise.resolve()),
    },
    ElMessage: {
      success: vi.fn(),
      error: vi.fn(),
      warning: vi.fn(),
      info: vi.fn(),
    },
  }
})

// Mock logger
vi.mock('@/utils/logger', () => ({
  log: { i: vi.fn(), e: vi.fn(), w: vi.fn(), d: vi.fn() },
}))

// Mock number-memory-db（store 初始化会读关联数据）
vi.mock('@/utils/number-memory-db', () => ({
  getAllAssociations: vi.fn(() => []),
  getAssociationByNumber: vi.fn(() => null),
  saveAssociation: vi.fn(() => Promise.resolve({ ok: true, id: 'test-id' })),
  removeAssociation: vi.fn(() => Promise.resolve({ ok: true, id: 'test-id' })),
  saveTrainingResult: vi.fn(() => Promise.resolve({ ok: true, id: 'test-id' })),
  getAllTrainingResults: vi.fn(() => []),
  getTrainingProgress: vi.fn(() => null),
  clearTrainingProgress: vi.fn(),
  clearAllTrainingResults: vi.fn(),
}))

// Mock number-memory-preset
vi.mock('@/utils/number-memory-preset', () => ({
  getRecommendedImages: vi.fn(() => []),
  getNumberKeyword: vi.fn(() => ''),
  getRandomNumbers: vi.fn(() => []),
  shuffleArray: vi.fn(<T>(arr: T[]) => [...arr]),
}))

// Mock number-memory-entries-db
vi.mock('@/utils/number-memory-entries-db', () => ({
  getAllEntries: vi.fn(() => []),
  createEntry: vi.fn(() => Promise.resolve({ ok: true })),
  updateEntry: vi.fn(() => Promise.resolve({ ok: true })),
  deleteEntry: vi.fn(() => Promise.resolve({ ok: true })),
  getNotesByEntryId: vi.fn(() => []),
  createNote: vi.fn(() => Promise.resolve({ ok: true })),
  updateNote: vi.fn(() => Promise.resolve({ ok: true })),
  deleteNote: vi.fn(() => Promise.resolve({ ok: true })),
  getPromptsByEntryId: vi.fn(() => []),
  createPrompt: vi.fn(() => Promise.resolve({ ok: true })),
  updatePrompt: vi.fn(() => Promise.resolve({ ok: true })),
  deletePrompt: vi.fn(() => Promise.resolve({ ok: true })),
  reorderPrompts: vi.fn(() => Promise.resolve(true)),
}))

// 到期/未到期夹具：逾期（level 1 超过 5 分钟间隔）、从未学习、刚复习、已记住但未到期
const now = Date.now()
const entries: NumberMemoryEntry[] = [
  { _id: 'due_overdue', type: 'number_memory_entry', title: '逾期手机号', numbers: '138', level: 1, learnDate: now - 10 * 60 * 1000, tags: [], createdAt: 1, updatedAt: 1, reviewCount: 0 },
  { _id: 'due_fresh', type: 'number_memory_entry', title: '从未学习', numbers: '456', level: 1, tags: [], createdAt: 2, updatedAt: 2, reviewCount: 0 },
  { _id: 'notdue_recent', type: 'number_memory_entry', title: '刚复习过', numbers: '789', level: 1, learnDate: now, tags: [], createdAt: 3, updatedAt: 3, reviewCount: 1 },
  { _id: 'notdue_mastered', type: 'number_memory_entry', title: '已记住条目', numbers: '021', level: 12, learnDate: now - 10 * 60 * 1000, tags: [], createdAt: 4, updatedAt: 4, reviewCount: 9 },
]

describe('NumberMemoryEntries 仅看到期过滤', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    vi.clearAllMocks()
    mocks.route.query = {}
  })

  async function mountPage() {
    const wrapper = mount(NumberMemoryEntries, {
      global: {
        directives: { loading: { mounted() {}, updated() {} } },
      },
    })
    await flushPromises()
    return wrapper
  }

  it('默认展示全部条目，点击「仅看到期」后只显示到期条目', async () => {
    vi.mocked(getAllEntries).mockReturnValue(entries)
    const wrapper = await mountPage()

    expect(wrapper.findAll('.number-entry-item')).toHaveLength(4)

    const dueChip = wrapper.findAll('span.ftag').filter(w => w.text() === '仅看到期')[0]
    expect(dueChip).toBeDefined()
    await dueChip.trigger('click')
    await flushPromises()

    expect(wrapper.findAll('.number-entry-item')).toHaveLength(2)
    const text = wrapper.find('.entries-list-wrapper').text()
    expect(text).toContain('逾期手机号')
    expect(text).toContain('从未学习')
    expect(text).not.toContain('刚复习过')
    expect(text).not.toContain('已记住条目')
  })

  it('路由带 due=1 时自动开启「仅看到期」（首页角标跳转入口）', async () => {
    vi.mocked(getAllEntries).mockReturnValue(entries)
    mocks.route.query = { due: '1' }

    const wrapper = await mountPage()

    expect(wrapper.findAll('.number-entry-item')).toHaveLength(2)
    const text = wrapper.find('.entries-list-wrapper').text()
    expect(text).toContain('逾期手机号')
    expect(text).not.toContain('刚复习过')
  })

  it('条目展示数字桩预览，点击整串回忆只携带条目 ID 跳转', async () => {
    vi.mocked(getAllEntries).mockReturnValue(entries)
    const wrapper = await mountPage()

    const first = wrapper.find('.number-entry-item')
    expect(first.find('.entry-peg-line').text()).toContain('1·')
    const recallButton = first.findAll('button').find(btn => btn.text() === '整串回忆')!
    expect(recallButton).toBeTruthy()
    await recallButton.trigger('click')
    expect(mocks.push).toHaveBeenCalledWith({ path: '/number-memory/recall', query: { entryId: 'notdue_mastered' } })
  })
})

describe('NumberMemoryEntries JSON 导入安全（组件级）', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    vi.mocked(createEntry).mockReset()
    vi.mocked(getAllEntries).mockReset()
    vi.mocked(updateEntry).mockClear()
    vi.clearAllMocks()
    mocks.route.query = {}
  })

  async function triggerImport(wrapper: ReturnType<typeof mount>, jsonText: string) {
    const input = wrapper.find('input[type="file"]')
    expect(input.exists()).toBe(true)
    const file = new File([jsonText], 'entries.json', { type: 'application/json' })
    Object.defineProperty(file, 'text', { value: () => Promise.resolve(jsonText) })
    Object.defineProperty(input.element, 'files', { value: [file], configurable: true })
    await input.trigger('change')
    await flushPromises()
    await flushPromises()
  }

  it('导入不覆盖已有同内容条目的复习数据，坏项跳过，重复导入同一文件不产生重复条目', async () => {
    const existingEntry: NumberMemoryEntry = {
      _id: 'number_memory_entry_existing', type: 'number_memory_entry',
      title: '已有号码', numbers: '13912345678', tags: ['原有标签'], kind: 'phone',
      mnemonic: '用户自己写的助记', level: 8, reviewCount: 15, learnDate: 12345,
      createdAt: 10, updatedAt: 20,
    }
    const created: NumberMemoryEntry[] = []
    let seq = 0
    vi.mocked(getAllEntries).mockImplementation(() => [...created])
    vi.mocked(createEntry).mockImplementation(async (title, numbers, tags, description, kind, mnemonic) => {
      const doc: NumberMemoryEntry = {
        _id: `number_memory_entry_new_${++seq}`, type: 'number_memory_entry',
        title, numbers, tags, description, kind: kind as any, mnemonic,
        createdAt: 100 + seq, updatedAt: 100 + seq, reviewCount: 0,
      }
      created.push(doc)
      return { ok: true, id: doc._id, doc }
    })

    // 模拟已有条目在库中但 store 初始为旧快照：loadEntries 从 getAllEntries 拉取
    const wrapper = mount(NumberMemoryEntries, {
      global: { directives: { loading: { mounted() {}, updated() {} } } },
    })
    await flushPromises()
    vi.mocked(getAllEntries).mockImplementation(() => [existingEntry, ...created])

    const payload = JSON.stringify([
      { title: '已有号码', numbers: '139 1234 5678', mnemonic: '导入方助记' },
      null,
      { title: '有效新条目', numbers: '314159', kind: 'pi', tags: ['数学'] },
      { title: '有效新条目', numbers: '314159' },
    ])
    await triggerImport(wrapper, payload)

    // 只新增 1 条（1 条与已有重复、1 条文件内重复、1 条 null 无效）
    expect(created).toHaveLength(1)
    expect(created[0]).toMatchObject({ title: '有效新条目', numbers: '314159', kind: 'pi' })
    expect(existingEntry.mnemonic).toBe('用户自己写的助记')
    expect(existingEntry.level).toBe(8)
    expect(existingEntry.reviewCount).toBe(15)
    expect(updateEntry).not.toHaveBeenCalled()

    // 再次导入同一文件：0 新增，已有和上次新增都不重复
    await triggerImport(wrapper, payload)
    expect(created).toHaveLength(1)
    expect(ElMessage.success).not.toHaveBeenCalledWith(expect.stringContaining('成功导入 0'))

    wrapper.unmount()
  })

  it('非 JSON 或根节点非数组文件报错且不新增任何条目', async () => {
    vi.mocked(getAllEntries).mockReturnValue([])
    const wrapper = mount(NumberMemoryEntries, {
      global: { directives: { loading: { mounted() {}, updated() {} } } },
    })
    await flushPromises()

    await triggerImport(wrapper, '{"title":"不是数组"}')
    expect(createEntry).not.toHaveBeenCalled()
    expect(ElMessage.error).toHaveBeenCalledWith(expect.stringContaining('根节点必须是数组'))

    await triggerImport(wrapper, '{not json')
    expect(createEntry).not.toHaveBeenCalled()
    expect(ElMessage.error).toHaveBeenCalledWith(expect.stringContaining('不是有效的 JSON'))
    wrapper.unmount()
  })
})
