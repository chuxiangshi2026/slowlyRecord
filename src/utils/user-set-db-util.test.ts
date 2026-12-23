/**
 * @vitest-environment jsdom
 */
import { describe, it, expect, beforeEach, vi } from 'vitest'
import { getSetDb, addAndUpdateSetDb, removeSetDb, updateSetDbWithRetry, mergeHydratedApiKeys } from './user-set-db-util'

// Mock DB adapter
const mockAllDocs = vi.fn()
const mockGet = vi.fn()
const mockRemove = vi.fn()
const mockPromisesPut = vi.fn()
const mockPromisesRemove = vi.fn()

vi.mock('@/adapters/db', () => ({
  getDbAdapter: () => ({
    get: mockGet,
    allDocs: mockAllDocs,
    remove: mockRemove,
    promises: {
      put: mockPromisesPut,
      remove: mockPromisesRemove,
    },
  }),
}))

// Mock logger
vi.mock('@/utils/logger', () => ({
  log: {
    d: vi.fn(),
    i: vi.fn(),
    w: vi.fn(),
    e: vi.fn(),
  },
}))

const DB_KEY_USER_SET = 'user-set'

describe('user-set-db-util', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  describe('getSetDb', () => {
    it('应该返回用户设置', () => {
      const mockUserSet = {
        _id: DB_KEY_USER_SET,
        _rev: 'rev1',
        theme: 'dark',
        fontSize: 14,
      }
      mockAllDocs.mockReturnValue([mockUserSet])

      const result = getSetDb()

      expect(result).toEqual(mockUserSet)
      expect(mockAllDocs).toHaveBeenCalledWith(DB_KEY_USER_SET)
    })

    it('数据库为空时返回 null', () => {
      mockAllDocs.mockReturnValue([])

      const result = getSetDb()

      expect(result).toBeNull()
    })

    it('固定文档存在但缺免费开关/告知字段时，合并旧 uuid 文档中的显式开启与已告知标记', () => {
      mockAllDocs.mockReturnValue([
        { _id: 'user-set', _rev: 'r2', theme: 'light' },
        { _id: 'user-set-old-uuid', _rev: 'r1', builtinFreeTranslate: true, builtinFreeTranslateNoticeShown: true },
      ])

      const result = getSetDb(true)

      expect(result?.builtinFreeTranslate).toBe(true)
      expect(result?.builtinFreeTranslateNoticeShown).toBe(true)
      expect(result?.theme).toBe('light')
    })

    it('固定文档显式关闭时不被旧文档覆盖，但已告知标记按单调 true 合并', () => {
      mockAllDocs.mockReturnValue([
        { _id: 'user-set', _rev: 'r2', builtinFreeTranslate: false },
        { _id: 'user-set-old-uuid', _rev: 'r1', builtinFreeTranslate: true, builtinFreeTranslateNoticeShown: true },
      ])

      const result = getSetDb(true)

      expect(result?.builtinFreeTranslate).toBe(false)
      expect(result?.builtinFreeTranslateNoticeShown).toBe(true)
    })

    it('静默模式不输出日志', () => {
      const mockUserSet = { _id: DB_KEY_USER_SET }
      mockAllDocs.mockReturnValue([mockUserSet])

      const result = getSetDb(true)

      expect(result).toEqual(mockUserSet)
    })

    it('读取到残留的专注背景图 dataURL 时异步迁移为引用标记', async () => {
      const mockUserSet = {
        _id: DB_KEY_USER_SET,
        _rev: 'r1',
        focusMode: { backgroundImage: 'data:image/webp;base64,AAAA', fontSize: 20 },
      }
      mockAllDocs.mockReturnValue([mockUserSet])
      mockPromisesPut.mockResolvedValue({ ok: true, rev: 'r2' })

      const result = getSetDb()
      // 同步返回仍是原文档（当前会话不受影响）
      expect(result!.focusMode!.backgroundImage).toBe('data:image/webp;base64,AAAA')

      await new Promise((r) => setTimeout(r, 0))
      expect(mockPromisesPut).toHaveBeenCalled()
      const migrated = mockPromisesPut.mock.calls.at(-1)![0]
      expect(migrated.focusMode.backgroundImage).toBe('cache:focus-bg-image')
      expect(migrated.focusMode.fontSize).toBe(20)
    })
  })

  describe('addAndUpdateSetDb', () => {
    it('应该成功保存设置', async () => {
      const userSet: any = {
        _id: DB_KEY_USER_SET,
        theme: 'light',
        fontSize: 16,
      }
      mockPromisesPut.mockResolvedValue({ ok: true, rev: 'new-rev' })

      const result = await addAndUpdateSetDb(userSet)

      expect(result.ok).toBe(true)
      expect(mockPromisesPut).toHaveBeenCalled()
      // 应更新 _rev
      expect(userSet._rev).toBe('new-rev')
    })

    it('userSet 为 null 时返回错误', async () => {
      const result = await addAndUpdateSetDb(null)

      expect(result.ok).toBe(false)
      expect(result.error).toBe(true)
      expect(mockPromisesPut).not.toHaveBeenCalled()
    })

    it('写入时把 focusMode 里的背景图 dataURL 迁出为引用标记（原文档对象不被改动）', async () => {
      const userSet: any = {
        _id: DB_KEY_USER_SET,
        focusMode: { backgroundImage: 'data:image/png;base64,BBBB', fontSize: 18 },
      }
      mockPromisesPut.mockResolvedValue({ ok: true, rev: 'new-rev' })

      const result = await addAndUpdateSetDb(userSet)

      expect(result.ok).toBe(true)
      const persisted = mockPromisesPut.mock.calls.at(-1)![0]
      expect(persisted.focusMode.backgroundImage).toBe('cache:focus-bg-image')
      expect(persisted.focusMode.fontSize).toBe(18)
      // 内存中的调用方对象保持原样（由 store 侧自行归一化）
      expect(userSet.focusMode.backgroundImage).toBe('data:image/png;base64,BBBB')
    })

    it('保存失败时返回错误信息', async () => {
      const userSet: any = { _id: DB_KEY_USER_SET }
      mockPromisesPut.mockResolvedValue({
        ok: false,
        error: true,
        message: 'Save error',
      })

      const result = await addAndUpdateSetDb(userSet)

      expect(result.ok).toBe(false)
      expect(result.error).toBe(true)
    })

    it('_rev 过期冲突时重读重试写入，不再静默丢掉本次设置', async () => {
      let latest: any = { _id: DB_KEY_USER_SET, _rev: 'r1', translationPlatform: 'siliconflow' }
      mockAllDocs.mockImplementation(() => [latest])
      mockPromisesPut
        .mockImplementationOnce(async () => ({ ok: false, error: true, message: 'Document update conflict' }))
        .mockImplementationOnce(async (doc: any) => {
          latest = { ...doc, _rev: 'r2' }
          return { ok: true, rev: 'r2' }
        })

      const userSet: any = { _id: DB_KEY_USER_SET, _rev: 'r1', translationPlatform: 'bilibili' }
      const result = await addAndUpdateSetDb(userSet)

      expect(result.ok).toBe(true)
      expect(mockPromisesPut).toHaveBeenCalledTimes(2)
      expect(latest.translationPlatform).toBe('bilibili')
    })
  })

  describe('updateSetDbWithRetry', () => {
    it('历史 user-set<uuid> 文档原地更新：保留原 _id，不因改 _id 与旧 _rev 不匹配被判冲突', async () => {
      const legacyId = 'user-setaf224fc2-92b7-4c65-a50f-1c65661262ae'
      let latest: any = { _id: legacyId, _rev: 'r1', focusMode: { locked: false } }
      mockAllDocs.mockImplementation(() => [latest])
      // 模拟 uTools：对不存在的固定 _id 携带旧文档 _rev 直接返回冲突
      mockPromisesPut.mockImplementation(async (doc: any) => {
        if (doc._rev && doc._id !== latest._id) {
          return { ok: false, error: true, message: 'Document update conflict' }
        }
        latest = { ...doc, _rev: 'r2' }
        return { ok: true, rev: 'r2' }
      })

      const ok = await updateSetDbWithRetry((doc) => {
        doc.focusMode = { ...(doc.focusMode || {}), locked: true }
      })

      expect(ok).toBe(true)
      expect(mockPromisesPut).toHaveBeenCalledTimes(1)
      const sent = mockPromisesPut.mock.calls.at(-1)![0]
      expect(sent._id).toBe(legacyId)
      expect(sent.focusMode.locked).toBe(true)
    })

    it('冲突后重新读取最新文档并重新应用修改，不覆盖并发字段', async () => {
      let latest: any = { _id: DB_KEY_USER_SET, _rev: 'r1', theme: 'light', focusMode: { opacity: 1 } }
      mockAllDocs.mockImplementation(() => [latest])
      mockPromisesPut
        .mockImplementationOnce(async (doc: any) => {
          latest = { ...doc, _rev: 'r2', theme: 'dark' }
          return { ok: false, message: 'conflict' }
        })
        .mockImplementationOnce(async (doc: any) => {
          latest = { ...doc, _rev: 'r3' }
          return { ok: true, rev: 'r3' }
        })

      const ok = await updateSetDbWithRetry((doc) => {
        doc.focusMode = { ...(doc.focusMode || {}), opacity: 0.5 }
      })

      expect(ok).toBe(true)
      expect(mockPromisesPut).toHaveBeenCalledTimes(2)
      expect(latest.theme).toBe('dark')
      expect(latest.focusMode.opacity).toBe(0.5)
    })

    it('连续冲突直到重试耗尽时返回 false', async () => {
      mockAllDocs.mockReturnValue([{ _id: DB_KEY_USER_SET, _rev: 'r1', theme: 'light' }])
      mockPromisesPut.mockResolvedValue({ ok: false, message: 'conflict' })

      await expect(updateSetDbWithRetry(() => {}, 3)).resolves.toBe(false)
      expect(mockPromisesPut).toHaveBeenCalledTimes(3)
    })

    it('非冲突错误不重试', async () => {
      mockAllDocs.mockReturnValue([{ _id: DB_KEY_USER_SET, _rev: 'r1', theme: 'light' }])
      mockPromisesPut.mockResolvedValue({ ok: false, message: 'quota exceeded' })

      await expect(updateSetDbWithRetry(() => {})).resolves.toBe(false)
      expect(mockPromisesPut).toHaveBeenCalledTimes(1)
    })
  })

  describe('removeSetDb', () => {
    it('应该成功删除设置', async () => {
      mockPromisesRemove.mockResolvedValue({ ok: true })

      removeSetDb('test-id')
      await Promise.resolve()

      expect(mockPromisesRemove).toHaveBeenCalledWith('test-id')
    })

    it('删除失败时输出错误日志', async () => {
      mockPromisesRemove.mockResolvedValue({
        ok: false,
        error: true,
        message: 'Remove error',
      })

      expect(() => removeSetDb('test-id')).not.toThrow()
      await Promise.resolve()
      expect(mockPromisesRemove).toHaveBeenCalledWith('test-id')
    })
  })

  describe('mergeHydratedApiKeys', () => {
    it('恢复密钥时保留 custom 的 baseUrl，并跳过空条目', () => {
      const target: Record<string, { appkey: string; key: string; baseUrl?: string }> = {
        custom: { appkey: '', key: '', baseUrl: '' },
        deepseek: { appkey: '', key: '' },
      }
      mergeHydratedApiKeys(target, {
        custom: { appkey: 'sk-test', key: 'gpt-4o-mini', baseUrl: 'https://gateway.example.com/v1' },
        deepseek: { appkey: 'ds-key', key: '' },
        qwen: { appkey: '', key: '' },
      })

      expect(target.custom).toEqual({
        appkey: 'sk-test',
        key: 'gpt-4o-mini',
        baseUrl: 'https://gateway.example.com/v1',
      })
      expect(target.deepseek).toEqual({ appkey: 'ds-key', key: '' })
      expect(target.qwen).toBeUndefined()
    })

    it.each(['openai-chat', 'openai-responses', 'anthropic', 'gemini'])(
      '恢复自定义 AI 密钥时保留 protocol=%s，且不改写源文档',
      (protocol) => {
        const target: Record<string, { appkey: string; key: string; baseUrl?: string; protocol?: string }> = {}
        const sourceEntry = {
          appkey: 'sk-test',
          key: 'custom-model',
          baseUrl: 'https://gateway.example.com/v1',
          protocol,
        }

        mergeHydratedApiKeys(target, { custom: sourceEntry })

        expect(target.custom).toEqual(sourceEntry)
        expect(sourceEntry.protocol).toBe(protocol)
      },
    )
  })
})
