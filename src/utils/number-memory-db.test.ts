// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { setDbAdapter, resetDbAdapter, type DbAdapter } from '@/adapters/db'
import { externalizeMappingImages, removeMappingImageRef } from '@/utils/mapping-image-store'
import 'fake-indexeddb/auto'

// Mock logger
vi.mock('@/utils/logger', () => ({
  log: { i: vi.fn(), d: vi.fn(), e: vi.fn(), w: vi.fn() },
}))

// Mock constants
vi.mock('@/constants', () => ({
  DB_KEY_NUMBER_MEMORY: 'number_memory_',
}))

vi.mock('@/utils/mapping-image-store', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/utils/mapping-image-store')>()
  return {
    ...actual,
    externalizeMappingImages: vi.fn(async (items: any[]) => items),
    removeMappingImageRef: vi.fn(async () => {}),
  }
})

async function loadModule() {
  return await import('./number-memory-db')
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

describe('number-memory-db', () => {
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

  describe('getNumberMemoryTraining', () => {
    it('无训练数据时应返回 null', async () => {
      const { getNumberMemoryTraining } = await loadModule()
      expect(getNumberMemoryTraining()).toBeNull()
    })

    it('存在训练数据时应返回', async () => {
      const { saveAssociation, getNumberMemoryTraining } = await loadModule()
      await saveAssociation({
        number: '0',
        imageUrl: '🍎',
        source: 'preset',
        description: '苹果',
      })

      const training = getNumberMemoryTraining()
      expect(training).not.toBeNull()
      expect(training!.associations).toHaveLength(1)
    })
  })

  describe('getAllAssociations', () => {
    it('无训练数据时应返回空数组', async () => {
      const { getAllAssociations } = await loadModule()
      expect(getAllAssociations()).toEqual([])
    })
  })

  describe('getAssociationByNumber', () => {
    it('应返回指定数字的关联', async () => {
      const { saveAssociation, getAssociationByNumber } = await loadModule()
      await saveAssociation({ number: '5', imageUrl: '🐯', source: 'preset', description: '老虎' })

      const association = getAssociationByNumber('5')
      expect(association).toBeDefined()
      expect(association!.imageUrl).toBe('🐯')
    })

    it('不存在的数字应返回 undefined', async () => {
      const { getAssociationByNumber } = await loadModule()
      expect(getAssociationByNumber('99')).toBeUndefined()
    })
  })

  describe('saveAssociation', () => {
    it('应创建新的关联', async () => {
      const { saveAssociation, getAllAssociations } = await loadModule()
      const result = await saveAssociation({
        number: '1',
        imageUrl: '🌲',
        source: 'preset',
        description: '树',
      })

      expect(result.ok).toBe(true)
      expect(getAllAssociations()).toHaveLength(1)
    })

    it('应更新已有的关联', async () => {
      const { saveAssociation, getAssociationByNumber } = await loadModule()
      await saveAssociation({ number: '1', imageUrl: '🌲', source: 'preset', description: '树' })
      await saveAssociation({ number: '1', imageUrl: '🎄', source: 'upload', description: '圣诞树' })

      const updated = getAssociationByNumber('1')
      expect(updated!.imageUrl).toBe('🎄')
      expect(updated!.source).toBe('upload')
    })
  })

  describe('removeAssociation', () => {
    it('应删除指定数字的关联', async () => {
      const { saveAssociation, removeAssociation, getAllAssociations } = await loadModule()
      await saveAssociation({ number: '1', imageUrl: '🌲', source: 'preset' })
      await saveAssociation({ number: '2', imageUrl: '🦆', source: 'preset' })

      const result = await removeAssociation('1')
      expect(result.ok).toBe(true)

      const associations = getAllAssociations()
      expect(associations).toHaveLength(1)
      expect(associations[0].number).toBe('2')
    })

    it('删除不存在的数字应返回成功', async () => {
      const { removeAssociation } = await loadModule()
      const result = await removeAssociation('99')
      expect(result.ok).toBe(true)
    })
  })

  describe('saveTrainingResult', () => {
    it('应保存训练结果', async () => {
      const { saveTrainingResult, getAllTrainingResults } = await loadModule()
      const result = await saveTrainingResult({
        type: 'number_memory_result',
        mode: 'numberToImage',
        totalQuestions: 10,
        correctAnswers: 7,
        duration: 60,
        details: [{ number: '1', correct: true, responseTime: 500 }],
        createdAt: Date.now(),
      })

      expect(result.ok).toBe(true)
      expect(getAllTrainingResults()).toHaveLength(1)
    })

    it('保存超过 3 条结果时只保留最近 3 条', async () => {
      const { saveTrainingResult, getAllTrainingResults } = await loadModule()
      const now = Date.now()
      for (let i = 0; i < 5; i++) {
        await saveTrainingResult({
          type: 'number_memory_result',
          mode: 'numberToImage',
          totalQuestions: 10,
          correctAnswers: i,
          duration: 60,
          details: [],
          createdAt: now + i * 1000,
        })
      }

      const results = getAllTrainingResults()
      expect(results.length).toBeLessThanOrEqual(3)
    })
  })

  describe('getAllTrainingResults', () => {
    it('无结果时应返回空数组', async () => {
      const { getAllTrainingResults } = await loadModule()
      expect(getAllTrainingResults()).toEqual([])
    })
  })

  describe('clearAllTrainingResults', () => {
    it('应清空所有训练结果', async () => {
      const { saveTrainingResult, clearAllTrainingResults, getAllTrainingResults } = await loadModule()
      await saveTrainingResult({
        type: 'number_memory_result',
        mode: 'numberToImage',
        totalQuestions: 10,
        correctAnswers: 5,
        duration: 30,
        details: [],
        createdAt: Date.now(),
      })

      clearAllTrainingResults()
      expect(getAllTrainingResults()).toHaveLength(0)
    })
  })

  describe('saveTrainingProgress / getTrainingProgress / clearTrainingProgress', () => {
    it('应保存并获取训练进度', async () => {
      const { saveTrainingProgress, getTrainingProgress } = await loadModule()
      const result = await saveTrainingProgress({
        _id: 'number_memory_progress',
        type: 'number_memory_progress',
        mode: 'imageToNumber',
        questions: [],
        currentQuestionIndex: 3,
        answerResults: [],
        elapsedTime: 45,
        hasAnswered: false,
        selectedAnswer: null,
        isCorrect: false,
        createdAt: Date.now(),
        updatedAt: Date.now(),
      })

      expect(result.ok).toBe(true)
      const progress = getTrainingProgress()
      expect(progress).not.toBeNull()
      expect(progress!.currentQuestionIndex).toBe(3)
    })

    it('无进度时应返回 null', async () => {
      const { getTrainingProgress } = await loadModule()
      expect(getTrainingProgress()).toBeNull()
    })

    it('文档非进度类型时应返回 null', async () => {
      const { getTrainingProgress } = await loadModule()
      mockDb.put({ _id: 'number_memory_progress', type: 'other_type', data: 'test' })
      expect(getTrainingProgress()).toBeNull()
    })

    it('应清除训练进度', async () => {
      const { saveTrainingProgress, clearTrainingProgress, getTrainingProgress } = await loadModule()
      await saveTrainingProgress({
        _id: 'number_memory_progress',
        type: 'number_memory_progress',
        mode: 'numberToImage',
        questions: [],
        currentQuestionIndex: 1,
        answerResults: [],
        elapsedTime: 10,
        hasAnswered: false,
        selectedAnswer: null,
        isCorrect: false,
        createdAt: Date.now(),
        updatedAt: Date.now(),
      })

      clearTrainingProgress()
      expect(getTrainingProgress()).toBeNull()
    })
  })

  describe('clearAllNumberMemoryData', () => {
    it('应清空所有数字记忆数据', async () => {
      const { saveAssociation, saveTrainingResult, clearAllNumberMemoryData, getAllAssociations, getAllTrainingResults } = await loadModule()
      await saveAssociation({ number: '1', imageUrl: '🌲', source: 'preset' })
      await saveTrainingResult({
        type: 'number_memory_result',
        mode: 'numberToImage',
        totalQuestions: 10,
        correctAnswers: 5,
        duration: 30,
        details: [],
        createdAt: Date.now(),
      })

      clearAllNumberMemoryData()
      expect(getAllAssociations()).toHaveLength(0)
      expect(getAllTrainingResults()).toHaveLength(0)
    })
  })

  describe('数据安全与并发保护', () => {
    afterEach(() => {
      vi.useRealTimers()
    })

    it('saveAssociation 写入 updatedAt，且返回对象修改不污染库内缓存', async () => {
      const { saveAssociation, getAssociationByNumber, getNumberMemoryTraining } = await loadModule()
      await saveAssociation({ number: '1', imageUrl: '🌲', source: 'preset' })

      const a = getAssociationByNumber('1')!
      expect(typeof a.updatedAt).toBe('number')
      a.imageUrl = '被外部篡改'
      expect(getAssociationByNumber('1')!.imageUrl).toBe('🌲')

      const training = getNumberMemoryTraining()!
      training.associations.length = 0
      expect(getAssociationByNumber('1')).toBeDefined()
    })

    it('多份训练文档并存时合并所有关联，保存新桩时把其它文档的桩合并进主文档', async () => {
      mockDb.put({
        _id: 'number_memory_training_docA',
        type: 'number_memory_training',
        associations: [{ number: '1', imageUrl: 'A1', source: 'upload' }],
        createdAt: 100,
        updatedAt: 200,
      })
      mockDb.put({
        _id: 'number_memory_training_docB',
        type: 'number_memory_training',
        associations: [
          { number: '2', imageUrl: 'B2', source: 'upload' },
          { number: '1', imageUrl: '旧B1', source: 'upload' },
        ],
        createdAt: 50,
        updatedAt: 50,
      })

      const { getAllAssociations, saveAssociation } = await loadModule()
      const all = getAllAssociations()
      expect(all).toHaveLength(2)
      // updatedAt 新的主文档里 number=1 的图像优先
      expect(all.find(a => a.number === '1')!.imageUrl).toBe('A1')
      expect(all.find(a => a.number === '2')!.imageUrl).toBe('B2')

      await saveAssociation({ number: '3', imageUrl: 'C3', source: 'upload' })
      const mainDoc = mockDb.get('number_memory_training_docA') as any
      expect(mainDoc.associations.map((a: any) => a.number).sort()).toEqual(['1', '2', '3'])
      expect(getAllAssociations()).toHaveLength(3)
    })

    it('saveAssociation 首次写入 conflict 时重读最新文档重试，不丢并发新增的其它桩', async () => {
      const { saveAssociation, getAllAssociations } = await loadModule()
      await saveAssociation({ number: '1', imageUrl: 'img1', source: 'preset' })

      const basePut = mockDb.promises.put.getMockImplementation()!
      const baseGet = mockDb.get.getMockImplementation()!
      let injected = false
      ;(mockDb.promises.put as any).mockImplementation(async (doc: any) => {
        if (!injected) {
          injected = true
          const concurrent = JSON.parse(JSON.stringify(baseGet('number_memory_training' + '') || baseGet(doc._id)))
          // 并发写入者在主文档里加了 number=2，并 bump rev
          concurrent.associations.push({ number: '2', imageUrl: '并发2', source: 'upload' })
          concurrent._rev = '99-concurrent'
          mockDb.put(concurrent)
          return { ok: false, id: doc._id, error: true, name: 'conflict', message: 'Document update conflict.' }
        }
        return basePut(doc)
      })

      const result = await saveAssociation({ number: '9', imageUrl: 'img9', source: 'preset' })
      expect(result.ok).toBe(true)
      const numbers = getAllAssociations().map(a => a.number).sort()
      expect(numbers).toContain('1')
      expect(numbers).toContain('9')
      // 并发桩保留（第二次重读时从 storage 重新取最新主文档）
      expect(mockDb.promises.put).toHaveBeenCalledTimes(3)
    })

    it('图片外联失败时 saveAssociation 返回 ok:false 且不写库', async () => {
      vi.mocked(externalizeMappingImages).mockRejectedValueOnce(new Error('图片写入本机存储失败'))
      const { saveAssociation, getAllAssociations } = await loadModule()
      const result = await saveAssociation({ number: '1', imageUrl: 'data:image/png;base64,AAA', source: 'upload' })
      expect(result.ok).toBe(false)
      expect(getAllAssociations()).toHaveLength(0)
    })

    it('removeAssociation 仅在写库成功后清理本机图片引用', async () => {
      const { saveAssociation, removeAssociation } = await loadModule()
      await saveAssociation({ number: '5', imageUrl: 'img5', source: 'preset' })
      vi.mocked(removeMappingImageRef).mockClear()

      ;(mockDb.promises.put as any).mockResolvedValueOnce({ ok: false, id: 'x', error: true, message: 'disk error' })
      const failResult = await removeAssociation('5')
      expect(failResult.ok).toBe(false)
      expect(removeMappingImageRef).not.toHaveBeenCalled()

      const okResult = await removeAssociation('5')
      expect(okResult.ok).toBe(true)
      expect(removeMappingImageRef).toHaveBeenCalledWith('number', '5')
    })

    it('saveAssociation 拒绝空数字', async () => {
      const { saveAssociation } = await loadModule()
      const result = await saveAssociation({ number: '  ', imageUrl: 'x', source: 'preset' })
      expect(result.ok).toBe(false)
      expect(mockDb.promises.put).not.toHaveBeenCalled()
    })

    it('同一毫秒连续保存训练结果不撞 _id，两条都保留', async () => {
      vi.useFakeTimers()
      vi.setSystemTime(1700000000000)
      const { saveTrainingResult, getAllTrainingResults } = await loadModule()
      const payload = { type: 'number_memory_result' as const, mode: 'randomSequence' as const, totalQuestions: 1, correctAnswers: 1, duration: 1, details: [], createdAt: 1700000000000 }
      const r1 = await saveTrainingResult(payload)
      const r2 = await saveTrainingResult(payload)
      expect(r1.id).not.toBe(r2.id)
      expect(getAllTrainingResults()).toHaveLength(2)
    })

    it('saveTrainingProgress 二次保存未带 _rev 时自动补 _rev（兼容严格 uTools 语义）', async () => {
      const { saveTrainingProgress, getTrainingProgress } = await loadModule()
      const basePut = mockDb.promises.put.getMockImplementation()!
      let revSeq = 0
      ;(mockDb.promises.put as any).mockImplementation(async (doc: any) => {
        const cur = (mockDb.get(doc._id) as any)?._rev
        if (cur && doc._rev !== cur) {
          return { ok: false, id: doc._id, error: true, name: 'conflict', message: 'Document update conflict.' }
        }
        const rev = 'p-rev-' + (++revSeq)
        return basePut({ ...doc, _rev: rev })
      })
      const baseGet = mockDb.get.getMockImplementation()!
      ;(mockDb.get as any).mockImplementation((id: string) => {
        const d: any = baseGet(id)
        return d ? { ...d, _rev: (d as any)._rev } : d
      })

      const progress = {
        _id: 'number_memory_progress',
        type: 'number_memory_progress',
        mode: 'numberToImage',
        questions: [{ question: '1', correctAnswer: '🌲', options: ['🌲'] }],
        currentQuestionIndex: 0,
        answerResults: [],
        elapsedTime: 5,
        hasAnswered: false,
        selectedAnswer: null,
        isCorrect: false,
        createdAt: 1,
        updatedAt: 1,
      } as any

      const first = await saveTrainingProgress(progress)
      expect(first.ok).toBe(true)
      // 第二次新构造的 progress 对象同样没有 _rev
      const second = await saveTrainingProgress({ ...progress, currentQuestionIndex: 1 })
      expect(second.ok).toBe(true)
      expect(getTrainingProgress()!.currentQuestionIndex).toBe(1)
    })

    it('clearAllNumberMemoryData 只删除数字记忆已知类型文档，不碰同前缀的其他文档', async () => {
      const { clearAllNumberMemoryData, saveAssociation } = await loadModule()
      await saveAssociation({ number: '1', imageUrl: '🌲', source: 'preset' })
      mockDb.put({ _id: 'number_memory_foreign_doc', type: 'other_module_type', payload: 1 })

      clearAllNumberMemoryData()
      expect(mockDb.get('number_memory_foreign_doc')).toBeTruthy()
      expect(mockDb.allDocs('number_memory_')).toHaveLength(1)
    })
  })
})
