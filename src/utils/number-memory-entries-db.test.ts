// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { setDbAdapter, resetDbAdapter, type DbAdapter } from '@/adapters/db'
import type { NumberMemoryEntry, NumberMemoryPrompt } from '@/types/number-memory'
import 'fake-indexeddb/auto'

// Mock logger
vi.mock('@/utils/logger', () => ({
  log: { i: vi.fn(), d: vi.fn(), e: vi.fn(), w: vi.fn() },
}))

// Mock constants
vi.mock('@/constants', () => ({
  DB_KEY_NUMBER_MEMORY: 'number_memory_',
  DEFAULT_INTERVALS: [1, 5, 30, 360, 720, 1440, 2880, 5760, 10080, 21600, 43200, 129600, 259200, 518400],
}))

async function loadModule() {
  return await import('./number-memory-entries-db')
}

const createMockDb = (): DbAdapter => {
  const storage = new Map<string, any>()

  return {
    get: vi.fn((id: string) => storage.get(id) || null),
    put: vi.fn((doc: any) => {
      storage.set(doc._id, { ...doc, _rev: '1-rev' })
      return { ok: true, id: doc._id, rev: '1-rev' }
    }),
    remove: vi.fn((id: string) => {
      const idStr = typeof id === 'string' ? id : (id as any)._id
      storage.delete(idStr)
      return { ok: true, id: idStr }
    }),
    allDocs: vi.fn((prefix?: string) => {
      const docs: any[] = []
      storage.forEach((doc, id) => {
        if (!prefix || id.startsWith(prefix)) {
          docs.push(doc)
        }
      })
      return docs
    }),
    bulkDocs: vi.fn((docs: any[]) => {
      return docs.map(doc => {
        storage.set(doc._id, { ...doc, _rev: '1-rev' })
        return { ok: true, id: doc._id, rev: '1-rev' }
      })
    }),
    promises: {
      get: vi.fn(async (id: string) => storage.get(id) || null),
      put: vi.fn(async (doc: any) => {
        storage.set(doc._id, { ...doc, _rev: '1-rev' })
        return { ok: true, id: doc._id, rev: '1-rev' }
      }),
      remove: vi.fn(async (id: string) => {
        const idStr = typeof id === 'string' ? id : (id as any)._id
        storage.delete(idStr)
        return { ok: true, id: idStr }
      }),
      bulkDocs: vi.fn(async (docs: any[]) => {
        return docs.map(doc => {
          storage.set(doc._id, { ...doc, _rev: '1-rev' })
          return { ok: true, id: doc._id, rev: '1-rev' }
        })
      }),
    },
  }
}

describe('number-memory-entries-db', () => {
  let mockDb: DbAdapter

  beforeEach(() => {
    mockDb = createMockDb()
    setDbAdapter(mockDb)
    vi.clearAllMocks()
  })

  afterEach(() => {
    resetDbAdapter()
    vi.restoreAllMocks()
  })

  describe('getAllEntries', () => {
    it('无条目时应返回空数组', async () => {
      const { getAllEntries } = await loadModule()
      expect(getAllEntries()).toEqual([])
    })

    it('应返回按时间倒序排列的条目', async () => {
      const { createEntry, getAllEntries } = await loadModule()
      await createEntry('条目1', '1234', ['重要'])
      await new Promise(r => setTimeout(r, 10)) // 确保时间戳不同
      await createEntry('条目2', '5678', ['工作'])

      const entries = getAllEntries()
      expect(entries).toHaveLength(2)
      expect(entries[0].createdAt).toBeGreaterThanOrEqual(entries[1].createdAt)
    })
  })

  describe('getEntryById', () => {
    it('应返回指定 ID 的条目', async () => {
      const { createEntry, getEntryById } = await loadModule()
      const result = await createEntry('测试条目', '123456')
      const entry = getEntryById(result.doc!._id)
      expect(entry).not.toBeNull()
      expect(entry!.title).toBe('测试条目')
    })

    it('不存在的 ID 应返回 null', async () => {
      const { getEntryById } = await loadModule()
      expect(getEntryById('nonexistent_id')).toBeNull()
    })
  })

  describe('createEntry', () => {
    it('应创建新条目', async () => {
      const { createEntry, getAllEntries } = await loadModule()
      const result = await createEntry('银行卡号', '6222021234567890', ['财务', '银行'], '工商银行卡')

      expect(result.ok).toBe(true)
      expect(result.doc).toBeDefined()
      expect(result.doc!.title).toBe('银行卡号')
      expect(result.doc!.tags).toEqual(['财务', '银行'])
      expect(result.doc!.reviewCount).toBe(0)
      expect(result.doc!.level).toBe(1)

      const entries = getAllEntries()
      expect(entries).toHaveLength(1)
    })

    it('应保存 kind 和 mnemonic', async () => {
      const { createEntry, getEntryById } = await loadModule()
      const result = await createEntry('π', '3.14159', ['数学'], '', 'pi', '山巅一寺一壶酒')

      expect(result.ok).toBe(true)
      const entry = getEntryById(result.doc!._id)
      expect(entry!.kind).toBe('pi')
      expect(entry!.mnemonic).toBe('山巅一寺一壶酒')
    })

    it('标题和数字应去除首尾空格', async () => {
      const { createEntry } = await loadModule()
      const result = await createEntry('  身份证号  ', '  123456  ')
      expect(result.doc!.title).toBe('身份证号')
      expect(result.doc!.numbers).toBe('123456')
    })

    it('description 为 undefined 时应正常工作', async () => {
      const { createEntry } = await loadModule()
      const result = await createEntry('无描述', '123')
      expect(result.ok).toBe(true)
      expect(result.doc!.description).toBeUndefined()
    })
  })

  describe('updateEntry', () => {
    it('应更新条目', async () => {
      const { createEntry, updateEntry, getEntryById } = await loadModule()
      const { doc } = await createEntry('原标题', '123')

      const updated = { ...doc!, title: '新标题', numbers: '456' }
      const result = await updateEntry(updated)

      expect(result.ok).toBe(true)
      const entry = getEntryById(doc!._id)
      expect(entry!.title).toBe('新标题')
      expect(entry!.numbers).toBe('456')
    })
  })

  describe('deleteEntry', () => {
    it('应删除条目及其关联的笔记和提示词', async () => {
      const { createEntry, createNote, createPrompt, deleteEntry, getEntryById, getNotesByEntryId, getPromptsByEntryId } = await loadModule()
      const { doc } = await createEntry('待删除', '123')
      const entryId = doc!._id

      await createNote(entryId, '这是一条笔记')
      await createPrompt(entryId, '提示词', '记忆内容', 0)

      const result = await deleteEntry(entryId)
      expect(result.ok).toBe(true)
      expect(getEntryById(entryId)).toBeNull()
      expect(getNotesByEntryId(entryId)).toHaveLength(0)
      expect(getPromptsByEntryId(entryId)).toHaveLength(0)
    })
  })

  describe('getNotesByEntryId', () => {
    it('应返回指定条目的笔记', async () => {
      const { createEntry, createNote, getNotesByEntryId } = await loadModule()
      const { doc } = await createEntry('条目A', '123')
      await createNote(doc!._id, '第一条笔记')
      await createNote(doc!._id, '第二条笔记')

      const notes = getNotesByEntryId(doc!._id)
      expect(notes).toHaveLength(2)
      expect(notes[0].createdAt).toBeGreaterThanOrEqual(notes[1].createdAt)
    })

    it('无笔记时应返回空数组', async () => {
      const { getNotesByEntryId } = await loadModule()
      expect(getNotesByEntryId('fake_id')).toEqual([])
    })
  })

  describe('createNote', () => {
    it('应创建笔记', async () => {
      const { createNote } = await loadModule()
      const result = await createNote('entry_id_1', '  笔记内容  ')
      expect(result.ok).toBe(true)
      expect(result.doc!.content).toBe('笔记内容')
    })
  })

  describe('updateNote', () => {
    it('应更新笔记内容', async () => {
      const { createEntry, createNote, updateNote, getNotesByEntryId } = await loadModule()
      const { doc } = await createEntry('条目', '123')
      const { doc: note } = await createNote(doc!._id, '原内容')

      const updated = { ...note!, content: '新内容', updatedAt: Date.now() }
      const result = await updateNote(updated)

      expect(result.ok).toBe(true)
      const notes = getNotesByEntryId(doc!._id)
      expect(notes[0].content).toBe('新内容')
    })
  })

  describe('deleteNote', () => {
    it('应删除笔记', async () => {
      const { createEntry, createNote, deleteNote, getNotesByEntryId } = await loadModule()
      const { doc: entry } = await createEntry('条目', '123')
      const { doc: note } = await createNote(entry!._id, '待删除')

      await deleteNote(note!._id)
      expect(getNotesByEntryId(entry!._id)).toHaveLength(0)
    })

    it('删除不存在的笔记应返回成功', async () => {
      const { deleteNote } = await loadModule()
      const result = await deleteNote('nonexistent')
      expect(result.ok).toBe(true)
    })
  })

  describe('getPromptsByEntryId', () => {
    it('应返回按顺序排列的提示词', async () => {
      const { createEntry, createPrompt, getPromptsByEntryId } = await loadModule()
      const { doc } = await createEntry('条目', '123')
      await createPrompt(doc!._id, '第二', '内容2', 2)
      await createPrompt(doc!._id, '第一', '内容1', 1)

      const prompts = getPromptsByEntryId(doc!._id)
      expect(prompts).toHaveLength(2)
      expect(prompts[0].order).toBeLessThanOrEqual(prompts[1].order)
    })
  })

  describe('createPrompt', () => {
    it('应创建提示词', async () => {
      const { createPrompt } = await loadModule()
      const result = await createPrompt('entry_1', '记忆法', '联想记忆', 0)

      expect(result.ok).toBe(true)
      expect(result.doc!.title).toBe('记忆法')
      expect(result.doc!.enabled).toBe(true)
    })

    it('enabled 为 false 时应创建禁用的提示词', async () => {
      const { createPrompt } = await loadModule()
      const result = await createPrompt('entry_1', '禁用提示', '内容', 0, false)
      expect(result.doc!.enabled).toBe(false)
    })
  })

  describe('updatePrompt', () => {
    it('应更新提示词', async () => {
      const { createPrompt, updatePrompt, getPromptsByEntryId } = await loadModule()
      const { doc } = await createPrompt('entry_1', '原标题', '原内容', 0)
      const updated = { ...doc!, title: '新标题', content: '新内容' }

      const result = await updatePrompt(updated)
      expect(result.ok).toBe(true)
    })
  })

  describe('deletePrompt', () => {
    it('应删除提示词', async () => {
      const { createEntry, createPrompt, deletePrompt, getPromptsByEntryId } = await loadModule()
      const { doc: entry } = await createEntry('条目', '123')
      const { doc: prompt } = await createPrompt(entry!._id, '提示', '内容', 0)

      await deletePrompt(prompt!._id)
      expect(getPromptsByEntryId(entry!._id)).toHaveLength(0)
    })

    it('删除不存在的提示词应返回成功', async () => {
      const { deletePrompt } = await loadModule()
      const result = await deletePrompt('nonexistent')
      expect(result.ok).toBe(true)
    })
  })

  describe('reorderPrompts', () => {
    it('应重新排序提示词且顺序递增', async () => {
      const { createEntry, createPrompt, reorderPrompts, getPromptsByEntryId } = await loadModule()
      const { doc: entry } = await createEntry('条目', '123')
      const { doc: p1 } = await createPrompt(entry!._id, '一', 'A', 0)
      const { doc: p2 } = await createPrompt(entry!._id, '二', 'B', 1)
      const { doc: p3 } = await createPrompt(entry!._id, '三', 'C', 2)

      // 反向排序
      await reorderPrompts([p3!, p2!, p1!])

      const prompts = getPromptsByEntryId(entry!._id)
      // 排序后应按 order 升序
      for (let i = 0; i < prompts.length - 1; i++) {
        expect(prompts[i].order).toBeLessThanOrEqual(prompts[i + 1].order)
      }
    })

    it('任意一条保存失败时应返回 false', async () => {
      const { createEntry, createPrompt, reorderPrompts } = await loadModule()
      const { doc: entry } = await createEntry('条目', '123')
      const { doc: p1 } = await createPrompt(entry!._id, '一', 'A', 0)

      // Mock 保存失败
      ;(mockDb.promises.put as any).mockRejectedValueOnce(new Error('Save failed'))

      const result = await reorderPrompts([p1!])
      expect(result).toBe(false)
    })
  })

  describe('数据安全边界（防覆盖/防冲突/防部分失败假成功）', () => {
    afterEach(() => {
      vi.useRealTimers()
    })

    it('同一固定毫秒连续创建多条目不撞 _id、不互相覆盖', async () => {
      vi.useFakeTimers()
      vi.setSystemTime(1700000000000)
      const { createEntry, getAllEntries } = await loadModule()

      const results = await Promise.all([
        createEntry('第一条', '111'),
        createEntry('第二条', '222'),
        createEntry('第三条', '333'),
        createEntry('第四条', '444'),
      ])
      const ids = results.map(r => r.doc!._id)
      expect(new Set(ids).size).toBe(4)
      expect(getAllEntries()).toHaveLength(4)
    })

    it('getEntryById 对非条目类型或已标记删除的文档返回 null', async () => {
      const { getEntryById } = await loadModule()
      mockDb.put({ _id: 'number_memory_entry_fake', type: 'number_memory_note', content: '笔记' })
      mockDb.put({ _id: 'number_memory_entry_del', type: 'number_memory_entry', title: 'x', _deleted: true })

      expect(getEntryById('number_memory_entry_fake')).toBeNull()
      expect(getEntryById('number_memory_entry_del')).toBeNull()
    })

    it('saveEntry 拒绝覆盖同 ID 的其他类型文档，原数据保持不变', async () => {
      const { saveEntry } = await loadModule()
      const noteDoc = { _id: 'number_memory_entry_clash', type: 'number_memory_note', content: '用户笔记' }
      mockDb.put(noteDoc)

      const result = await saveEntry({
        _id: 'number_memory_entry_clash',
        type: 'number_memory_entry',
        title: '撞ID条目',
        numbers: '123',
        tags: [],
        createdAt: 1,
        updatedAt: 1,
        reviewCount: 0,
      })

      expect(result.ok).toBe(false)
      expect(mockDb.get('number_memory_entry_clash')).toMatchObject({ type: 'number_memory_note', content: '用户笔记' })
    })

    it('saveEntry 更新已有文档未带 _rev 时自动补齐本地 _rev（兼容严格 _rev 检查）', async () => {
      const { createEntry, saveEntry } = await loadModule()
      const { doc } = await createEntry('旧标题', '123')
      const basePut = mockDb.promises.put.getMockImplementation()!
      const revStore = new Map<string, string>([[doc!._id, (mockDb.get(doc!._id) as any)._rev]])

      ;(mockDb.promises.put as any).mockImplementation(async (d: any) => {
        const curRev = revStore.get(d._id)
        if (curRev && !d._rev) {
          return { ok: false, id: d._id, error: true, name: 'conflict', message: 'Document update conflict.' }
        }
        const rev = 'rev-' + Math.random().toString(36).slice(2)
        revStore.set(d._id, rev)
        return basePut({ ...d, _rev: rev })
      })
      // mockDb.get 也同步最新 rev
      const baseGet = mockDb.get.getMockImplementation()!
      ;(mockDb.get as any).mockImplementation((id: string) => {
        const d: any = baseGet(id)
        if (d && revStore.has(id)) return { ...d, _rev: revStore.get(id) }
        return d
      })

      const result = await saveEntry({ ...doc!, title: '严格rev更新', _rev: undefined } as NumberMemoryEntry)
      expect(result.ok).toBe(true)
      expect(mockDb.get(doc!._id)!.title).toBe('严格rev更新')
    })

    it('saveEntry 遇到一次并发 conflict 时重读最新 _rev 重试成功', async () => {
      const { createEntry, saveEntry } = await loadModule()
      const { doc } = await createEntry('初始', '123')
      const basePut = mockDb.promises.put.getMockImplementation()!
      const baseGet = mockDb.get.getMockImplementation()!
      let first = true

      ;(mockDb.promises.put as any).mockImplementation(async (d: any) => {
        if (first) {
          first = false
          // 模拟并发写入者先把文档改成另一版本
          await basePut({ ...d, title: '并发写入', _rev: '99-concurrent' })
          return { ok: false, id: d._id, error: true, name: 'conflict', message: 'Document update conflict.' }
        }
        return basePut(d)
      })

      const result = await saveEntry({ ...doc!, title: '本次编辑', _rev: (baseGet(doc!._id) as any)._rev })
      expect(result.ok).toBe(true)
      expect(baseGet(doc!._id)!.title).toBe('本次编辑')
    })

    it('saveEntry 底层 put reject 时返回 ok:false 而不抛出未捕获异常', async () => {
      const { createEntry, saveEntry } = await loadModule()
      const { doc } = await createEntry('条目', '123')
      ;(mockDb.promises.put as any).mockRejectedValueOnce(new Error('disk full'))

      const result = await saveEntry({ ...doc!, title: '改' })
      expect(result.ok).toBe(false)
      expect(result.error).toBe(true)
    })

    it('updatePrompt 写入 updatedAt 供同步时间合并', async () => {
      const { createPrompt, updatePrompt } = await loadModule()
      const { doc } = await createPrompt('e1', '标题', '内容', 0)
      const before = Date.now()
      const result = await updatePrompt({ ...doc!, content: '改后' } as NumberMemoryPrompt)
      expect(result.ok).toBe(true)
      const saved = (mockDb.get(doc!._id) as any)
      expect(saved.content).toBe('改后')
      expect(saved.updatedAt).toBeGreaterThanOrEqual(before)
    })

    it('reorderPrompts 中途失败返回 false 且不继续保存后面的项', async () => {
      const { createPrompt, reorderPrompts } = await loadModule()
      const { doc: p1 } = await createPrompt('e1', '一', 'A', 0)
      const { doc: p2 } = await createPrompt('e1', '二', 'B', 1)
      ;(mockDb.promises.put as any).mockRejectedValueOnce(new Error('fail'))
      ;(mockDb.promises.put as any).mockClear()

      const result = await reorderPrompts([p1!, p2!])
      expect(result).toBe(false)
      expect(mockDb.promises.put).toHaveBeenCalledTimes(1)
    })

    it('deleteEntry 条目本体删除失败时返回 ok:false 不谎报成功', async () => {
      const { createEntry, deleteEntry } = await loadModule()
      const { doc } = await createEntry('要删', '123')
      ;(mockDb.promises.remove as any).mockResolvedValueOnce({ ok: false, id: doc!._id, error: true, message: 'denied' })

      const result = await deleteEntry(doc!._id)
      expect(result.ok).toBe(false)
      expect(mockDb.get(doc!._id)).toBeTruthy()
    })

    it('getAllEntries 对缺失 tags 的旧数据兼容并排除非条目文档', async () => {
      const { getAllEntries } = await loadModule()
      mockDb.put({ _id: 'number_memory_entry_legacy', type: 'number_memory_entry', title: '旧', numbers: '1', createdAt: 1, updatedAt: 1 })
      mockDb.put({ _id: 'number_memory_entry_other', type: 'number_memory_training', createdAt: 2 })
      const all = getAllEntries()
      expect(all).toHaveLength(1)
      expect(all[0]._id).toBe('number_memory_entry_legacy')
    })
  })
})
