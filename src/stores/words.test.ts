import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { setActivePinia, createPinia } from 'pinia'
import type { Word, TranslationPlatform, OcrPlatform, MemoryFirmnessType } from '@/types/words'

// Mock localStorage
global.localStorage = {
  getItem: vi.fn(),
  setItem: vi.fn(),
  removeItem: vi.fn(),
  clear: vi.fn(),
  length: 0,
  key: vi.fn()
} as unknown as Storage

// Mock wordbank-manager
vi.mock('@/utils/wordbank-manager.ts', () => ({
  getAllWordBanks: vi.fn(),
  getCurrentWordBankId: vi.fn(() => Promise.resolve('default')),
  setCurrentWordBankId: vi.fn(),
  getWordBank: vi.fn(),
  saveWordBank: vi.fn(),
  updateWordInBankChunk: vi.fn(() => Promise.resolve(true)),
  createDefaultWordBank: vi.fn(() => ({
    id: 'default',
    name: '默认词库',
    words: [],
    createdAt: Date.now(),
    updatedAt: Date.now(),
    isDefault: true
  }))
}))

// Mock db-util
vi.mock('@/utils/db-util.ts', () => ({
  addAndUpdateDbWord: vi.fn(() => Promise.resolve()),
  cleanDbWord: vi.fn(),
  listDbWords: vi.fn(() => []),
  removeDbWordById: vi.fn(),
  updateDbWordList: vi.fn(() => Promise.resolve())
}))

// Mock user-set-db-util
vi.mock('@/utils/user-set-db-util.ts', () => ({
  addAndUpdateSetDb: vi.fn(),
  upsertSetDbFields: vi.fn(async () => true),
  getSetDb: vi.fn(() => null)
}))

// Mock app-bg-db（图片存取层，隔离 db 适配器依赖）
vi.mock('@/utils/app-bg-db.ts', () => ({
  getAppBgImage: vi.fn(() => ''),
  saveAppBgImage: vi.fn(() => Promise.resolve(true)),
  removeAppBgImage: vi.fn()
}))

// Mock logger
vi.mock('@/utils/logger.ts', () => ({
  log: {
    i: vi.fn(),
    e: vi.fn(),
    w: vi.fn()
  }
}))

// Mock translation-api
vi.mock('@/utils/translation-api', () => ({
  translateWithPlatform: vi.fn(() => Promise.resolve({ success: true, explains: '翻译结果' }))
}))

// Mock uuid
vi.mock('uuid', () => ({
  v4: vi.fn(() => 'mock-uuid-1234')
}))

import {
  getWordBank,
  saveWordBank,
  getCurrentWordBankId,
  setCurrentWordBankId,
  updateWordInBankChunk,
  type WordBank
} from '@/utils/wordbank-manager.ts'

import { addAndUpdateSetDb, getSetDb, upsertSetDbFields } from '@/utils/user-set-db-util.ts'
import { FREE_TRANSLATE_NOTICE_KEY } from '@/constants'
import { addAndUpdateDbWord, cleanDbWord, listDbWords, removeDbWordById, updateDbWordList } from '@/utils/db-util.ts'
import { translateWithPlatform } from '@/utils/translation-api'

// 辅助函数：创建标准 Word 对象
function createWord(overrides: Partial<Word> = {}): Word {
  return {
    _id: '1',
    text: 'hello',
    explains: '你好',
    isReview: true,
    ctime: new Date(),
    learnDate: new Date(),
    level: 1,
    explainedHidden: false,
    remember: false,
    ...overrides
  }
}

// 辅助函数：创建标准 WordBank 对象
function createWordBank(overrides: Partial<WordBank> = {}): WordBank {
  return {
    id: 'default',
    name: '默认词库',
    words: [],
    createdAt: Date.now(),
    updatedAt: Date.now(),
    isDefault: true,
    ...overrides
  }
}

// 动态导入 store：words.ts 模块作用域用到 localStorage（persist 配置），
// 必须先赋值 global.localStorage 再加载模块，静态 import 会在赋值前执行而报错。
// 导入只付一次成本（模块缓存）；开发机负载高时首次导入可能超过默认钩子超时，
// 全局 hookTimeout 已在 vitest.config.ts 放宽。
describe('useWordsStore', () => {
  let useWordsStore: typeof import('./words').useWordsStore

  beforeEach(async () => {
    setActivePinia(createPinia())
    vi.resetAllMocks()
    useWordsStore = (await import('./words')).useWordsStore
  })

  describe('初始状态', () => {
    it('应该有正确的初始值', () => {
      const store = useWordsStore()

      expect(store.words).toEqual([])
      expect(store.currentWordBankId).toBe('')
      expect(store.currentWordBank).toBeNull()
      expect(store.count).toBe(0)
      expect(store.forgetCount).toBe(0)
      expect(store.rememberCount).toBe(0)
      expect(store.reviewCount).toBe(0)
      expect(store.lastAddedWordText).toBe('')
      expect(store.currentTranslationPlatform).toBe('bilibili')
      expect(store.currentOcrPlatform).toBe('bilibili')
      expect(store.aiAssistantProvider).toBe('')
      expect(store.aiAssistantModel).toBe('')
      expect(store.translationModel).toBe('')
      expect(store.ocrModel).toBe('')
      expect(store.memoryFirmness).toBe('正常')
      expect(store.pluginStatus).toBe(false)
      expect(store.shortcutEnabled).toBe(false)
      expect(store.focusMode).toEqual({
        alwaysOnTop: true,
        opacity: 1.0,
        edgeStickEnabled: true,
        fontColor: '',
        fontSize: 20,
        explainFontSize: 11,
        backgroundImage: '',
        backgroundImageOpacity: 0.35,
        backgroundImageBlur: 0,
        whiteNoise: false,
        whiteNoiseVolume: 0.3
      })
      expect(store.lastVisitedPage).toBe('')
      expect(store.hiddenExplain).toBe('')
    })

  })

  describe('外观设置', () => {
    it('默认值：明亮度 1、无背景、遮罩 0.6、亚克力开、背景模糊 18、列表模糊 12、页头/底栏效果开', () => {
      const store = useWordsStore()
      expect(store.appBg).toEqual({ preset: '', scrim: 0.6, acrylic: true, acrylicBlur: 18, cardBlur: 12, headerEffect: true, footerEffect: true, brightness: 1, cardAlpha: 0.6, headerAlpha: 0.75, footerAlpha: 0.6 })
    })

    it('setAppBg 部分更新并持久化到 user-set（仅存轻量标志位，图片本体在独立文档）', async () => {
      const store = useWordsStore()
      await store.setAppBg({ preset: 'preset-mist', scrim: 0.6 })
      expect(store.appBg).toEqual({ preset: 'preset-mist', scrim: 0.6, acrylic: true, acrylicBlur: 18, cardBlur: 12, headerEffect: true, footerEffect: true, brightness: 1, cardAlpha: 0.6, headerAlpha: 0.75, footerAlpha: 0.6 })
      expect(addAndUpdateSetDb).toHaveBeenCalled()
      const saved = (addAndUpdateSetDb as any).mock.calls.at(-1)?.[0]
      expect(saved.appBg).toEqual({ preset: 'preset-mist', scrim: 0.6, acrylic: true, acrylicBlur: 18, cardBlur: 12, headerEffect: true, footerEffect: true, brightness: 1, cardAlpha: 0.6, headerAlpha: 0.75, footerAlpha: 0.6 })
    })

    it('整体明亮度应用到根节点并限制在 50%-150%', async () => {
      const store = useWordsStore()
      const style = { filter: '', removeProperty: vi.fn() }
      vi.stubGlobal('document', {
        documentElement: { style },
        body: { classList: { remove: vi.fn() } },
      })
      try {
        await store.setAppBg({ brightness: 1.25 })
        expect(style.filter).toBe('brightness(1.25)')
        await store.setAppBg({ brightness: 0 })
        expect(style.filter).toBe('brightness(0.5)')
        await store.setAppBg({ brightness: 2 })
        expect(style.filter).toBe('brightness(1.5)')
      } finally {
        vi.unstubAllGlobals()
      }
    })

    it('Node 环境（无 document）下 applyAppBg 静默跳过不抛错', () => {
      const store = useWordsStore()
      expect(() => store.applyAppBg()).not.toThrow()
    })
  })

  describe('单词列表操作', () => {
    it('应该能直接修改单词列表', () => {
      const store = useWordsStore()
      const mockWords: Word[] = [createWord()]

      store.words = mockWords

      expect(store.words).toEqual(mockWords)
      expect(store.count).toBe(1)
    })
  })

  describe('词库切换', () => {
    it('应该成功切换词库', async () => {
      const store = useWordsStore()
      const mockBank = createWordBank({
        id: 'test-bank',
        name: '测试词库',
        words: [createWord({ text: 'test', explains: '测试' })]
      })

      vi.mocked(getWordBank).mockResolvedValue(mockBank)

      const result = await store.switchWordBank('test-bank')

      expect(result).toBe(true)
      expect(store.currentWordBankId).toBe('test-bank')
      expect(store.currentWordBank).toEqual(mockBank)
      expect(store.words.length).toBe(1)
    })

    it('切换词库失败时应该返回 false', async () => {
      const store = useWordsStore()

      vi.mocked(getWordBank).mockResolvedValue(null)

      const result = await store.switchWordBank('non-existent')

      expect(result).toBe(false)
    })
  })

  describe('添加和更新单词', () => {
    it('应该添加新单词到当前词库', async () => {
      const store = useWordsStore()
      const mockBank = createWordBank({ words: [] })

      store.currentWordBankId = 'default'
      store.currentWordBank = mockBank

      const newWord = createWord()
      vi.mocked(saveWordBank).mockResolvedValue(true)

      await store.addAndUpdateWord(newWord)

      expect(store.words.length).toBe(1)
      expect(store.words[0].text).toBe('hello')
      expect(mockBank.words.length).toBe(1)
      expect(saveWordBank).toHaveBeenCalledWith(mockBank)
    })

    it('应该更新已存在的单词（已存在词走分片 merge 写，不再整库重写）', async () => {
      const store = useWordsStore()
      const existingWord = createWord()
      const mockBank = createWordBank({ words: [{ ...existingWord }] })

      store.currentWordBankId = 'default'
      store.currentWordBank = mockBank
      store.words = [{ ...existingWord }]

      const updatedWord: Word = { ...existingWord, explains: '你好啊', level: 2 }

      vi.mocked(saveWordBank).mockResolvedValue(true)

      await store.addAndUpdateWord(updatedWord)

      expect(store.words[0].explains).toBe('你好啊')
      expect(store.words[0].level).toBe(2)
      // 已存在词：走分片 merge 写，不整库重写
      expect(updateWordInBankChunk).toHaveBeenCalledWith('default', expect.objectContaining({ _id: '1', level: 2 }))
      expect(saveWordBank).not.toHaveBeenCalled()
    })

    it('currentWordBank 不匹配时应该重新加载词库', async () => {
      const store = useWordsStore()
      store.currentWordBankId = 'default'
      store.currentWordBank = createWordBank({ id: 'other-bank' })
      store.words = []

      const reloadedBank = createWordBank({ words: [] })
      vi.mocked(getWordBank).mockResolvedValue(reloadedBank)
      vi.mocked(saveWordBank).mockResolvedValue(true)

      const newWord = createWord()
      await store.addAndUpdateWord(newWord)

      expect(getWordBank).toHaveBeenCalledWith('default')
      expect(store.currentWordBank).toEqual(reloadedBank)
    })
  })

  describe('批量移动单词到其他词库', () => {
    it('应该移出源库、追加到目标库，重复文本跳过', async () => {
      const store = useWordsStore()
      const w1 = createWord({ _id: 'w1', text: 'hello' })
      const w2 = createWord({ _id: 'w2', text: 'world' })
      const dup = createWord({ _id: 'w3', text: 'dup' })
      const source = createWordBank({ id: 'default', words: [{ ...w1 }, { ...w2 }, { ...dup }] })
      const target = createWordBank({ id: 'target', name: '目标词库', words: [createWord({ _id: 't1', text: 'dup' })] })

      store.currentWordBankId = 'default'
      store.currentWordBank = source
      store.words = [{ ...w1 }, { ...w2 }, { ...dup }]
      vi.mocked(getWordBank).mockResolvedValue(target)
      vi.mocked(saveWordBank).mockResolvedValue(true)

      const result = await store.moveWordsToBank(['w1', 'w2', 'w3'], 'target')

      expect(result).toEqual({ moved: 2, skipped: 1 })
      expect(source.words.map(w => w._id)).toEqual(['w3'])
      expect(target.words.map(w => w._id)).toEqual(['t1', 'w1', 'w2'])
      expect(store.words.map(w => w._id)).toEqual(['w3'])
      expect(saveWordBank).toHaveBeenCalledTimes(2)
    })

    it('目标词库与当前词库相同或不存在时不应移动', async () => {
      const store = useWordsStore()
      const source = createWordBank({ id: 'default', words: [createWord({ _id: 'w1' })] })
      store.currentWordBankId = 'default'
      store.currentWordBank = source
      store.words = [{ ...source.words[0] }]

      expect(await store.moveWordsToBank(['w1'], 'default')).toEqual({ moved: 0, skipped: 1 })

      vi.mocked(getWordBank).mockResolvedValue(null)
      expect(await store.moveWordsToBank(['w1'], 'missing')).toEqual({ moved: 0, skipped: 1 })
      expect(saveWordBank).not.toHaveBeenCalled()
    })
  })

  describe('批量添加和更新单词', () => {
    it('应该批量添加新单词到当前词库', async () => {
      const store = useWordsStore()
      store.currentWordBankId = 'default'

      const mockBank = createWordBank({ words: [] })
      vi.mocked(getWordBank).mockResolvedValue(mockBank)
      vi.mocked(saveWordBank).mockResolvedValue(true)

      const words: Word[] = [
        createWord({ _id: '1', text: 'hello' }),
        createWord({ _id: '2', text: 'world' })
      ]

      const result = await store.addAndUpdateWords(words)

      expect(result).toBe(true)
      expect(store.words.length).toBe(2)
      expect(mockBank.words.length).toBe(2)
    })

    it('应该去重合并批量添加的单词', async () => {
      const store = useWordsStore()
      store.currentWordBankId = 'default'

      const existingWord = createWord({ _id: '1', text: 'hello' })
      const mockBank = createWordBank({ words: [existingWord] })
      vi.mocked(getWordBank).mockResolvedValue(mockBank)
      vi.mocked(saveWordBank).mockResolvedValue(true)

      const words: Word[] = [
        createWord({ _id: '1', text: 'hello' }), // 重复
        createWord({ _id: '2', text: 'world' })  // 新词
      ]

      const result = await store.addAndUpdateWords(words)

      expect(result).toBe(true)
      // 词库中应该只有 2 个：原有 1 个 + 去重后新增 1 个
      expect(mockBank.words.length).toBe(2)
    })

    it('设置新词加入默认词库时，应写入默认库且不污染当前词库视图', async () => {
      const store = useWordsStore()
      store.currentWordBankId = 'custom-bank'
      store.addWordTarget = 'default'
      const customBank = createWordBank({ id: 'custom-bank', name: '自定义词库', words: [] })
      store.currentWordBank = customBank
      store.words = []

      const defaultBank = createWordBank({ id: 'default', words: [] })
      vi.mocked(getWordBank).mockResolvedValue(defaultBank)
      vi.mocked(saveWordBank).mockResolvedValue(true)

      const words: Word[] = [createWord({ _id: '1', text: 'hello' })]
      const result = await store.addAndUpdateWords(words)

      expect(result).toBe(true)
      expect(getWordBank).toHaveBeenCalledWith('default')
      expect(saveWordBank).toHaveBeenCalledWith(defaultBank)
      expect(defaultBank.words.length).toBe(1)
      // 内存列表与当前词库引用保持不动（词不属于当前视图）
      expect(store.words.length).toBe(0)
      expect(store.currentWordBank).toEqual(customBank)
    })

    it('新词目标为当前词库时，保持原有写库与内存更新行为', async () => {
      const store = useWordsStore()
      store.currentWordBankId = 'custom-bank'
      store.addWordTarget = 'current'

      const customBank = createWordBank({ id: 'custom-bank', name: '自定义词库', words: [] })
      vi.mocked(getWordBank).mockResolvedValue(customBank)
      vi.mocked(saveWordBank).mockResolvedValue(true)

      const words: Word[] = [createWord({ _id: '1', text: 'hello' })]
      const result = await store.addAndUpdateWords(words)

      expect(result).toBe(true)
      expect(getWordBank).toHaveBeenCalledWith('custom-bank')
      expect(customBank.words.length).toBe(1)
      expect(store.words.length).toBe(1)
      expect(store.currentWordBank).toEqual(customBank)
    })

    // === 词组批量添加测试 ===
    it('批量添加词组时应保留空格', async () => {
      const store = useWordsStore()
      store.currentWordBankId = 'default'

      const mockBank = createWordBank({ words: [] })
      vi.mocked(getWordBank).mockResolvedValue(mockBank)
      vi.mocked(saveWordBank).mockResolvedValue(true)

      const words: Word[] = [
        createWord({ _id: '1', text: 'take off', itemType: 'phrase' }),
        createWord({ _id: '2', text: 'look forward to', itemType: 'phrase' })
      ]

      const result = await store.addAndUpdateWords(words)

      expect(result).toBe(true)
      expect(store.words.length).toBe(2)
      expect(store.words[0].text).toBe('take off')
      expect(store.words[1].text).toBe('look forward to')
    })

    it('批量添加词组时词组与单词不应互相去重', async () => {
      const store = useWordsStore()
      store.currentWordBankId = 'default'

      const existingWord = createWord({ _id: '1', text: 'takeoff' })
      const mockBank = createWordBank({ words: [existingWord] })
      vi.mocked(getWordBank).mockResolvedValue(mockBank)
      vi.mocked(saveWordBank).mockResolvedValue(true)

      // "take off" 不应与 "takeoff" 视为重复
      const words: Word[] = [
        createWord({ _id: '2', text: 'take off', itemType: 'phrase' })
      ]

      const result = await store.addAndUpdateWords(words)

      expect(result).toBe(true)
      expect(mockBank.words.length).toBe(2)
    })

    it('批量添加词组时多余空格应折叠后去重', async () => {
      const store = useWordsStore()
      store.currentWordBankId = 'default'

      const mockBank = createWordBank({ words: [] })
      vi.mocked(getWordBank).mockResolvedValue(mockBank)
      vi.mocked(saveWordBank).mockResolvedValue(true)

      // "take  off" 和 "take off" 规范化后相同，应视为重复
      const words: Word[] = [
        createWord({ _id: '1', text: 'take  off', itemType: 'phrase' }),
        createWord({ _id: '2', text: 'take off', itemType: 'phrase' })
      ]

      const result = await store.addAndUpdateWords(words)

      expect(result).toBe(true)
      // store.words 经过 pushWords 内去重后应只有 1 个
      expect(store.words.length).toBe(1)
      expect(store.words[0].text).toBe('take off')
    })

    it('批量添加失败时应该返回 false', async () => {
      const store = useWordsStore()
      store.currentWordBankId = 'default'

      vi.mocked(getWordBank).mockRejectedValue(new Error('DB error'))

      const result = await store.addAndUpdateWords([createWord()])

      expect(result).toBe(false)
    })

    it('addAndUpdateWordsToBank 写入明确目标库而不受 addWordTarget 影响，也不污染当前视图', async () => {
      const store = useWordsStore()
      store.currentWordBankId = 'default'
      store.addWordTarget = 'default'
      store.words = [createWord({ text: 'current-keep' })]
      const target = createWordBank({ id: 'bank-es', name: '西语', words: [createWord({ _id: 'es-1', text: 'hola' })] })
      vi.mocked(getWordBank).mockImplementation(async (id: string) => id === 'bank-es' ? target : createWordBank({ id: 'default' }))
      vi.mocked(saveWordBank).mockResolvedValue(true)

      const saved = await store.addAndUpdateWordsToBank('bank-es', [
        createWord({ text: 'plazo' }),
        createWord({ _id: 'es-1', text: 'hola', explains: '你好（更新）' }),
      ])

      expect(saved).toBe(true)
      expect(saveWordBank).toHaveBeenCalledWith(expect.objectContaining({ id: 'bank-es' }))
      expect(target.words).toHaveLength(2)
      expect(target.words.find(w => w._id === 'es-1')?.explains).toBe('你好（更新）')
      expect(store.words.map(w => w.text)).toEqual(['current-keep'])
    })

    it('词库不存在时应该正常处理', async () => {
      const store = useWordsStore()
      store.currentWordBankId = 'default'

      vi.mocked(getWordBank).mockResolvedValue(null)
      vi.mocked(saveWordBank).mockResolvedValue(true)

      const result = await store.addAndUpdateWords([createWord()])

      // 词库不存在，不保存，但仍添加到内存
      expect(result).toBe(true)
      expect(store.words.length).toBe(1)
    })
  })

  describe('删除单词', () => {
    it('应该从词库中删除单词', async () => {
      const store = useWordsStore()
      const wordToDelete = createWord()
      const mockBank = createWordBank({ words: [wordToDelete] })

      store.currentWordBankId = 'default'
      store.currentWordBank = mockBank
      store.words = [wordToDelete]

      vi.mocked(saveWordBank).mockResolvedValue(true)

      await store.deleteWord(0)

      expect(store.words.length).toBe(0)
      expect(mockBank.words.length).toBe(0)
    })

    it('删除不存在的索引应该不报错', async () => {
      const store = useWordsStore()
      store.words = []

      await expect(store.deleteWord(0)).resolves.not.toThrow()
      expect(store.words.length).toBe(0)
    })

    it('删除负数索引应该不报错', async () => {
      const store = useWordsStore()
      store.words = [createWord()]

      await expect(store.deleteWord(-1)).resolves.not.toThrow()
      expect(store.words.length).toBe(1)
    })

    it('删除时 currentWordBank 不匹配应该重新加载词库', async () => {
      const store = useWordsStore()
      const word = createWord()
      store.currentWordBankId = 'default'
      store.currentWordBank = createWordBank({ id: 'other-bank' })
      store.words = [word]

      const reloadedBank = createWordBank({ words: [word] })
      vi.mocked(getWordBank).mockResolvedValue(reloadedBank)
      vi.mocked(saveWordBank).mockResolvedValue(true)

      await store.deleteWord(0)

      expect(store.words.length).toBe(0)
      expect(reloadedBank.words.length).toBe(0)
    })
  })

  describe('removeWords', () => {
    it('应该清空单词列表并清理数据库', () => {
      const store = useWordsStore()
      store.words = [createWord()]

      store.removeWords()

      expect(store.words).toEqual([])
      expect(cleanDbWord).toHaveBeenCalled()
    })
  })

  describe('计算属性', () => {
    it('应该正确计算待复习单词数', () => {
      const store = useWordsStore()
      store.words = [
        createWord({ _id: '1', text: 'a', isReview: true }),
        createWord({ _id: '2', text: 'b', isReview: false }),
        createWord({ _id: '3', text: 'c', isReview: true })
      ]

      expect(store.forgetCount).toBe(2)
    })

    it('满级词即使残留 isReview 也不计入待复习，并归入已记完', () => {
      const store = useWordsStore()
      store.words = [
        createWord({ _id: '1', text: 'a', isReview: true, remember: false, level: 12 }),
        createWord({ _id: '2', text: 'b', isReview: true, remember: true, level: 12 }),
        createWord({ _id: '3', text: 'c', isReview: true, remember: false, level: 11 }),
      ]

      expect(store.forgetCount).toBe(1)
      expect(store.rememberCount).toBe(2)
    })

    it('应该正确计算已记住单词数', () => {
      const store = useWordsStore()
      store.words = [
        createWord({ _id: '1', text: 'a', remember: true, isReview: false, level: 12 }),
        createWord({ _id: '2', text: 'b', remember: false, isReview: false }),
        createWord({ _id: '3', text: 'c', remember: true, isReview: false, level: 12 })
      ]

      expect(store.rememberCount).toBe(2)
    })

    it('应该正确计算已复习单词数', () => {
      const store = useWordsStore()
      store.words = [
        createWord({ _id: '1', text: 'a', isReview: false, remember: false }),
        createWord({ _id: '2', text: 'b', isReview: false, remember: true }),
        createWord({ _id: '3', text: 'c', isReview: true })
      ]

      // reviewCount = 非 isReview 数量 - rememberCount
      // = 2 - 1 = 1
      expect(store.reviewCount).toBe(1)
    })
  })

  describe('findWord', () => {
    it('应该能找到存在的单词', () => {
      const store = useWordsStore()
      store.words = [createWord()]

      const found = store.findWord('hello')

      expect(found).toBeDefined()
      expect(found?.text).toBe('hello')
    })

    it('应该返回 undefined 当单词不存在', () => {
      const store = useWordsStore()
      store.words = []

      const found = store.findWord('nonexistent')

      expect(found).toBeUndefined()
    })

    // === 词组 find 测试 ===
    it('应该能找到存在的词组', () => {
      const store = useWordsStore()
      store.words = [createWord({ text: 'take off', itemType: 'phrase' })]

      const found = store.findWord('take off')

      expect(found).toBeDefined()
      expect(found?.text).toBe('take off')
    })

    it('查找词组时应折叠多余空格匹配', () => {
      const store = useWordsStore()
      store.words = [createWord({ text: 'take off', itemType: 'phrase' })]

      // 传入多余空格，应能折叠后匹配
      const found = store.findWord('take  off')

      expect(found).toBeDefined()
      expect(found?.text).toBe('take off')
    })

    it('查找词组时不应与单字词混淆', () => {
      const store = useWordsStore()
      store.words = [
        createWord({ text: 'takeoff' }),
        createWord({ text: 'take off', itemType: 'phrase' })
      ]

      const foundWord = store.findWord('takeoff')
      expect(foundWord).toBeDefined()
      expect(foundWord?.text).toBe('takeoff')

      const foundPhrase = store.findWord('take off')
      expect(foundPhrase).toBeDefined()
      expect(foundPhrase?.text).toBe('take off')
      expect(foundPhrase?.itemType).toBe('phrase')
    })
  })

  describe('setLastAddedWordText', () => {
    it('应该更新最新添加的单词文本', () => {
      const store = useWordsStore()
      store.setLastAddedWordText('world')
      expect(store.lastAddedWordText).toBe('world')
    })

    it('应该支持空字符串', () => {
      const store = useWordsStore()
      store.setLastAddedWordText('hello')
      store.setLastAddedWordText('')
      expect(store.lastAddedWordText).toBe('')
    })
  })

  describe('setClosePlugin', () => {
    it('应该更新插件状态并持久化（用户设置已存在）', () => {
      const store = useWordsStore()
      const mockUserSet = { pluginStatus: false, shortcutEnabled: false }
      vi.mocked(getSetDb).mockReturnValue(mockUserSet as any)

      store.setClosePlugin(true)

      expect(store.pluginStatus).toBe(true)
      expect(mockUserSet.pluginStatus).toBe(true)
      expect(addAndUpdateSetDb).toHaveBeenCalledWith(mockUserSet)
    })

    it('应该初始化用户设置后再持久化（用户设置不存在）', () => {
      const store = useWordsStore()
      vi.mocked(getSetDb).mockReturnValue(null)

      store.setClosePlugin(true)

      expect(store.pluginStatus).toBe(true)
      expect(addAndUpdateSetDb).toHaveBeenCalled()
      const savedSettings = vi.mocked(addAndUpdateSetDb).mock.calls[0][0]
      expect(savedSettings.translationPlatform).toBe('bilibili')
      expect(savedSettings.ocrPlatform).toBe('bilibili')
    })
  })

  describe('模型中心独立字段', () => {
    it('setAiAssistantModel 独立持久化 provider 与 model，取消选择时清空模型', () => {
      const store = useWordsStore()
      const mockUserSet = { keys: {}, ocrKeys: {} } as any
      vi.mocked(getSetDb).mockReturnValue(mockUserSet)

      store.setAiAssistantModel('deepseek', 'deepseek-reasoner')
      expect(store.aiAssistantProvider).toBe('deepseek')
      expect(store.aiAssistantModel).toBe('deepseek-reasoner')
      expect(mockUserSet.aiProvider).toBe('deepseek')
      expect(mockUserSet.aiModel).toBe('deepseek-reasoner')
      expect(store.currentTranslationPlatform).toBe('bilibili')

      store.setAiAssistantModel('')
      expect(store.aiAssistantProvider).toBe('')
      expect(store.aiAssistantModel).toBe('')
      expect(mockUserSet.aiProvider).toBe('')
      expect(mockUserSet.aiModel).toBe('')
    })

    it('translationModel / ocrModel setter 写回 user-set，切换 provider 时清空旧覆盖', () => {
      const store = useWordsStore()
      const mockUserSet = { keys: {}, ocrKeys: {} } as any
      vi.mocked(getSetDb).mockReturnValue(mockUserSet)

      store.setTranslationModel('deepseek-reasoner')
      store.setOcrModel('custom-ocr-model')
      expect(store.translationModel).toBe('deepseek-reasoner')
      expect(store.ocrModel).toBe('custom-ocr-model')
      expect(mockUserSet.translationModel).toBe('deepseek-reasoner')
      expect(mockUserSet.ocrModel).toBe('custom-ocr-model')

      store.setTranslationPlatform('deepseek')
      expect(store.translationModel).toBe('')
      expect(mockUserSet.translationModel).toBe('')
      store.setOcrPlatform('siliconflow')
      expect(store.ocrModel).toBe('')
      expect(mockUserSet.ocrModel).toBe('')
    })

    it('保存共用凭据时同步旧 OCR 槽且不清空其他平台凭据', () => {
      const store = useWordsStore()
      const mockUserSet = { keys: {}, ocrKeys: { youdao: { appkey: 'keep-ak', key: 'keep-sk' } } } as any
      vi.mocked(getSetDb).mockReturnValue(mockUserSet)
      store.userOcrApiKeys.youdao = { appkey: 'keep-ak', key: 'keep-sk' }

      store.setApiKey('deepseek', 'sk-deepseek', 'deepseek-reasoner')

      expect(store.userOcrApiKeys.deepseek).toEqual({ appkey: 'sk-deepseek', key: 'deepseek-reasoner' })
      expect(mockUserSet.ocrKeys.deepseek).toEqual({ appkey: 'sk-deepseek', key: 'deepseek-reasoner' })
      expect(store.userOcrApiKeys.youdao).toEqual({ appkey: 'keep-ak', key: 'keep-sk' })
      expect(mockUserSet.ocrKeys.youdao).toEqual({ appkey: 'keep-ak', key: 'keep-sk' })
    })

    it('保存 API 密钥不会清空三个用途已选模型', () => {
      const store = useWordsStore()
      const mockUserSet = { keys: {}, ocrKeys: {} } as any
      vi.mocked(getSetDb).mockReturnValue(mockUserSet)
      store.setTranslationModel('deepseek-reasoner')
      store.setOcrModel('glm-4.6v')
      store.setAiAssistantModel('deepseek', 'deepseek-reasoner')

      store.setApiKey('deepseek', 'sk-deepseek', 'legacy-model')

      expect(store.translationModel).toBe('deepseek-reasoner')
      expect(store.ocrModel).toBe('glm-4.6v')
      expect(store.aiAssistantModel).toBe('deepseek-reasoner')
      expect(mockUserSet.translationModel).toBe('deepseek-reasoner')
      expect(mockUserSet.ocrModel).toBe('glm-4.6v')
      expect(mockUserSet.aiModel).toBe('deepseek-reasoner')
    })
  })

  describe('setTranslationPlatform', () => {
    it('应该更新翻译平台并持久化', () => {
      const store = useWordsStore()
      const mockUserSet = { translationPlatform: 'tencent' }
      vi.mocked(getSetDb).mockReturnValue(mockUserSet as any)

      store.setTranslationPlatform('youdao')

      expect(store.currentTranslationPlatform).toBe('youdao')
      expect(mockUserSet.translationPlatform).toBe('youdao')
      expect(addAndUpdateSetDb).toHaveBeenCalledWith(mockUserSet)
    })

    it('应该支持所有翻译平台', () => {
      const store = useWordsStore()
      const platforms: TranslationPlatform[] = ['glm', 'youdao', 'baidu', 'ali', 'deepseek', 'qwen', 'kimi', 'ollama', 'local', 'minimax', 'hunyuan']

      for (const platform of platforms) {
        store.setTranslationPlatform(platform)
        expect(store.currentTranslationPlatform).toBe(platform)
      }
    })

    it('腾讯翻译已停服，设置 tencent 应回退默认引擎', () => {
      const store = useWordsStore()
      store.setTranslationPlatform('tencent')
      expect(store.currentTranslationPlatform).toBe('bilibili')
    })
  })

  describe('setOcrPlatform', () => {
    it('应该更新 OCR 平台并持久化', () => {
      const store = useWordsStore()
      const mockUserSet = { ocrPlatform: 'tencent' }
      vi.mocked(getSetDb).mockReturnValue(mockUserSet as any)

      store.setOcrPlatform('baidu')

      expect(store.currentOcrPlatform).toBe('baidu')
      expect(mockUserSet.ocrPlatform).toBe('baidu')
      expect(addAndUpdateSetDb).toHaveBeenCalled()
    })

    it('腾讯图片翻译已停售退市，设置 tencent 应回退默认引擎', () => {
      const store = useWordsStore()
      store.setOcrPlatform('tencent')
      expect(store.currentOcrPlatform).toBe('bilibili')
    })
  })

  describe('setMemoryFirmness', () => {
    it('应该更新记忆牢固度并持久化', () => {
      const store = useWordsStore()
      const mockUserSet = { memoryFirmness: '正常' }
      vi.mocked(getSetDb).mockReturnValue(mockUserSet as any)

      store.setMemoryFirmness('较强')

      expect(store.memoryFirmness).toBe('较强')
      expect(mockUserSet.memoryFirmness).toBe('较强')
      expect(addAndUpdateSetDb).toHaveBeenCalled()
    })

    it('应该支持所有记忆牢固度类型', () => {
      const store = useWordsStore()
      const firmnessLevels: MemoryFirmnessType[] = ['正常', '较强', '极强']

      for (const f of firmnessLevels) {
        store.setMemoryFirmness(f)
        expect(store.memoryFirmness).toBe(f)
      }
    })
  })

  describe('setShortcutEnabled', () => {
    it('应该更新快捷键开关并持久化', () => {
      const store = useWordsStore()
      const mockUserSet = { shortcutEnabled: false }
      vi.mocked(getSetDb).mockReturnValue(mockUserSet as any)

      store.setShortcutEnabled(true)

      expect(store.shortcutEnabled).toBe(true)
      expect(mockUserSet.shortcutEnabled).toBe(true)
      expect(addAndUpdateSetDb).toHaveBeenCalled()
    })
  })

  describe('shortcutBindings 页内快捷键配置', () => {
    const readWrittenShortcuts = () => {
      const calls = vi.mocked(localStorage.setItem).mock.calls.filter(c => c[0] === 'sr-shortcuts')
      expect(calls.length).toBeGreaterThan(0)
      return JSON.parse(calls[calls.length - 1][1] as string)
    }

    it('默认覆盖为空，生效表等于默认键位', () => {
      const store = useWordsStore()
      expect(store.shortcutBindings).toEqual({})
      expect(store.effectiveShortcutBindings['list.remember']).toBe('shift+r')
      expect(store.effectiveShortcutBindings['dictation.play']).toBe('space')
      expect(store.effectiveShortcutBindings['focus.lock']).toBe('ctrl+l')
    })

    it('setShortcutBinding 支持单字母覆盖并同步 user-set 与 sr-shortcuts 生效表', async () => {
      const store = useWordsStore()
      const mockUserSet = { shortcutEnabled: true }
      vi.mocked(getSetDb).mockReturnValue(mockUserSet as any)
      vi.mocked(addAndUpdateSetDb).mockResolvedValue({ ok: true } as any)

      const res = store.setShortcutBinding('list.remember', 'R')
      expect(res.ok).toBe(true)
      expect(store.shortcutBindings).toEqual({ 'list.remember': 'r' })
      expect(store.effectiveShortcutBindings['list.remember']).toBe('r')
      expect(store.effectiveShortcutBindings['list.forget']).toBe('shift+f')
      expect(mockUserSet).toHaveProperty('shortcutBindings', { 'list.remember': 'r' })
      expect(addAndUpdateSetDb).toHaveBeenCalledWith(mockUserSet)

      const payload = readWrittenShortcuts()
      expect(payload.version).toBe(1)
      expect(payload.bindings['list.remember']).toBe('r')
      expect(payload.bindings['list.forget']).toBe('shift+f')
    })

    it('空字符串禁用单项后生效表不回退默认，恢复默认键位时清除覆盖', () => {
      const store = useWordsStore()
      vi.mocked(getSetDb).mockReturnValue({} as any)

      store.setShortcutBinding('list.play', '')
      expect(store.shortcutBindings).toEqual({ 'list.play': '' })
      expect(store.effectiveShortcutBindings['list.play']).toBe('')
      expect(readWrittenShortcuts().bindings['list.play']).toBe('')

      store.setShortcutBinding('list.remember', 'r')
      expect(store.shortcutBindings).toEqual({ 'list.play': '', 'list.remember': 'r' })
      store.setShortcutBinding('list.remember', 'shift+r')
      expect(store.shortcutBindings).toEqual({ 'list.play': '' })
      expect(store.effectiveShortcutBindings['list.remember']).toBe('shift+r')
    })

    it('拒绝危险键位且不修改现有配置', () => {
      const store = useWordsStore()
      const res = store.setShortcutBinding('list.remember', 'ctrl+w')
      expect(res.ok).toBe(false)
      expect(res.message).toBeTruthy()
      expect(store.shortcutBindings).toEqual({})
      expect(addAndUpdateSetDb).not.toHaveBeenCalled()
    })

    it('resetShortcutBindings 支持按作用域恢复与全部恢复', () => {
      const store = useWordsStore()
      vi.mocked(getSetDb).mockReturnValue({} as any)

      store.setShortcutBindings({
        'list.remember': 'r',
        'dictation.hint': 'h',
        'focus.close': 'q',
      })
      store.resetShortcutBindings('list')
      expect(store.shortcutBindings).toEqual({ 'dictation.hint': 'h', 'focus.close': 'q' })
      expect(store.effectiveShortcutBindings['list.remember']).toBe('shift+r')
      expect(store.effectiveShortcutBindings['dictation.hint']).toBe('h')

      store.resetShortcutBindings()
      expect(store.shortcutBindings).toEqual({})
      expect(store.effectiveShortcutBindings['dictation.hint']).toBe('shift+h')
      expect(store.effectiveShortcutBindings['focus.close']).toBe('escape')
    })

    it('setBuiltinFreeTranslate 更新开关并写入 user-set', async () => {
      const store = useWordsStore()
      vi.mocked(upsertSetDbFields).mockResolvedValue(true)

      await store.setBuiltinFreeTranslate(true)

      expect(store.builtinFreeTranslate).toBe(true)
      expect(upsertSetDbFields).toHaveBeenCalledWith({ builtinFreeTranslate: true })
    })

    it('保存进行中时 sync 不覆盖刚切换的值（竞态保护）', async () => {
      const store = useWordsStore()
      let resolveSave!: (v: boolean) => void
      vi.mocked(getSetDb).mockReturnValue({ builtinFreeTranslate: false } as any)
      vi.mocked(upsertSetDbFields).mockImplementation(() => new Promise(r => { resolveSave = r }))

      store.setBuiltinFreeTranslate(true)
      store.syncBuiltinFreeTranslateFromUserSet()
      expect(store.builtinFreeTranslate).toBe(true)

      resolveSave(true)
      await Promise.resolve()
    })

    it('syncBuiltinFreeTranslateFromUserSet 在 localStorage 丢失后从 user-set 恢复显式开启/关闭', () => {
      const store = useWordsStore()
      vi.mocked(getSetDb).mockReturnValue({ builtinFreeTranslate: true } as any)
      store.syncBuiltinFreeTranslateFromUserSet()
      expect(store.builtinFreeTranslate).toBe(true)

      vi.mocked(getSetDb).mockReturnValue({ builtinFreeTranslate: false } as any)
      store.syncBuiltinFreeTranslateFromUserSet()
      expect(store.builtinFreeTranslate).toBe(false)
    })

    it('开关保存走字段级队列并返回真实写入结果，不写整文档', async () => {
      const store = useWordsStore()
      vi.mocked(upsertSetDbFields).mockResolvedValue(true)
      await store.setBuiltinFreeTranslate(true)
      expect(upsertSetDbFields).toHaveBeenCalledWith({ builtinFreeTranslate: true })
      expect(store.builtinFreeTranslate).toBe(true)
    })

    it('localStorage 已有告知标记而 user-set 缺标记时补写回 user-set', () => {
      const store = useWordsStore()
      vi.mocked(getSetDb).mockReturnValue({ _id: 'user-set' } as any)
      vi.mocked(localStorage.getItem).mockImplementation((key: string) => key === FREE_TRANSLATE_NOTICE_KEY ? '1' : null)
      store.syncBuiltinFreeTranslateFromUserSet()
      expect(upsertSetDbFields).toHaveBeenCalledWith({ builtinFreeTranslateNoticeShown: true })
    })

    it('旧数据仅有 localStorage=true 时迁移写入 user-set', () => {
      const store = useWordsStore()
      vi.mocked(getSetDb).mockReturnValue({ _id: 'user-set' } as any)
      store.builtinFreeTranslate = true

      store.syncBuiltinFreeTranslateFromUserSet()

      expect(upsertSetDbFields).toHaveBeenCalledWith({ builtinFreeTranslate: true })
    })

    it('user-set 标记已展示过首次告知时回填 localStorage，避免重复弹窗', () => {
      const store = useWordsStore()
      vi.mocked(getSetDb).mockReturnValue({ builtinFreeTranslateNoticeShown: true } as any)
      store.syncBuiltinFreeTranslateFromUserSet()
      expect(localStorage.setItem).toHaveBeenCalledWith(FREE_TRANSLATE_NOTICE_KEY, '1')
    })

    it('markBuiltinFreeTranslateNoticeShown 写入 user-set 且重复调用不重复写', async () => {
      const store = useWordsStore()
      vi.mocked(upsertSetDbFields).mockResolvedValue(true)

      const first = store.markBuiltinFreeTranslateNoticeShown()
      const second = store.markBuiltinFreeTranslateNoticeShown()
      expect(await Promise.all([first, second])).toEqual([true, true])
      expect(localStorage.setItem).toHaveBeenCalledWith(FREE_TRANSLATE_NOTICE_KEY, '1')
      expect(upsertSetDbFields).toHaveBeenCalledTimes(1)
    })

    it('syncShortcutBindingsFromUserSet 从 user-set 回填覆盖（应对 localStorage 被清空）', () => {
      const store = useWordsStore()
      vi.mocked(getSetDb).mockReturnValue({
        shortcutBindings: { 'list.forget': 'f', 'dictation.play': '', 'bad.key': 'x' },
      } as any)

      store.syncShortcutBindingsFromUserSet()

      expect(store.shortcutBindings).toEqual({ 'list.forget': 'f', 'dictation.play': '' })
      expect(store.effectiveShortcutBindings['list.forget']).toBe('f')
      expect(store.effectiveShortcutBindings['dictation.play']).toBe('')
      expect(readWrittenShortcuts().bindings['list.forget']).toBe('f')
    })
  })

  describe('globalShortcutBindings Electron 全局快捷键配置', () => {
    const originalWindow = (globalThis as any).window
    const setElectronApi = (api?: Record<string, unknown>) => {
      ;(globalThis as any).window = api ? { electronAPI: api } : {}
    }

    afterEach(() => {
      if (originalWindow === undefined) delete (globalThis as any).window
      else (globalThis as any).window = originalWindow
    })

    it('默认覆盖为空，生效表等于现有默认键位', () => {
      const store = useWordsStore()
      expect(store.globalShortcutBindings).toEqual({})
      expect(store.effectiveGlobalShortcutBindings).toEqual({
        'toggle-window': 'ctrl+shift+w',
        'screen-capture': 'ctrl+shift+s',
        'quick-translate': 'ctrl+shift+t',
        'word-select': 'ctrl+shift+a',
      })
    })

    it('改键成功：先注册再落库，覆盖表与 user-set 同步', async () => {
      const store = useWordsStore()
      const setGlobalShortcut = vi.fn(async () => ({ok: true, failed: [] as any[]}))
      setElectronApi({setGlobalShortcut})
      const mockUserSet = { shortcutEnabled: true }
      vi.mocked(getSetDb).mockReturnValue(mockUserSet as any)
      vi.mocked(addAndUpdateSetDb).mockResolvedValue({ ok: true } as any)

      const res = await store.setGlobalShortcutBinding('quick-translate', 'Ctrl + Alt + K')

      expect(res.ok).toBe(true)
      expect(store.globalShortcutBindings).toEqual({ 'quick-translate': 'ctrl+alt+k' })
      expect(store.effectiveGlobalShortcutBindings['quick-translate']).toBe('ctrl+alt+k')
      expect(setGlobalShortcut).toHaveBeenCalledWith(expect.objectContaining({
        'quick-translate': 'ctrl+alt+k',
        'toggle-window': 'ctrl+shift+w',
      }))
      expect(mockUserSet).toHaveProperty('globalShortcutBindings', { 'quick-translate': 'ctrl+alt+k' })
    })

    it('注册失败：主进程已回滚，store 也回滚覆盖表且不落库', async () => {
      const store = useWordsStore()
      store.globalShortcutBindings = {'quick-translate': 'ctrl+alt+k'}
      const setGlobalShortcut = vi.fn(async () => ({
        ok: false,
        failed: [{action: 'quick-translate', accelerator: 'ctrl+alt+u'}],
      }))
      setElectronApi({setGlobalShortcut})
      vi.mocked(getSetDb).mockReturnValue({} as any)

      const res = await store.setGlobalShortcutBinding('quick-translate', 'ctrl+alt+u')

      expect(res.ok).toBe(false)
      expect(res.message).toContain('划词翻译')
      expect(store.globalShortcutBindings).toEqual({ 'quick-translate': 'ctrl+alt+k' })
      expect(addAndUpdateSetDb).not.toHaveBeenCalled()
    })

    it('空字符串停用单项；设回默认键位清除覆盖', async () => {
      const store = useWordsStore()
      const setGlobalShortcut = vi.fn(async () => ({ok: true, failed: [] as any[]}))
      setElectronApi({setGlobalShortcut})
      vi.mocked(getSetDb).mockReturnValue({} as any)

      await store.setGlobalShortcutBinding('screen-capture', '')
      expect(store.globalShortcutBindings).toEqual({ 'screen-capture': '' })
      expect(store.effectiveGlobalShortcutBindings['screen-capture']).toBe('')

      await store.setGlobalShortcutBinding('screen-capture', 'ctrl+shift+s')
      expect(store.globalShortcutBindings).toEqual({})
      expect(store.effectiveGlobalShortcutBindings['screen-capture']).toBe('ctrl+shift+s')
    })

    it('拒绝危险/无修饰键位且不调用主进程', async () => {
      const store = useWordsStore()
      const setGlobalShortcut = vi.fn(async () => ({ok: true, failed: [] as any[]}))
      setElectronApi({setGlobalShortcut})

      const dangerous = await store.setGlobalShortcutBinding('toggle-window', 'ctrl+w')
      const noModifier = await store.setGlobalShortcutBinding('toggle-window', 'w')

      expect(dangerous.ok).toBe(false)
      expect(noModifier.ok).toBe(false)
      expect(store.globalShortcutBindings).toEqual({})
      expect(setGlobalShortcut).not.toHaveBeenCalled()
    })

    it('resetGlobalShortcutBindings 恢复全部默认并推送主进程', async () => {
      const store = useWordsStore()
      store.globalShortcutBindings = {'toggle-window': 'ctrl+alt+t', 'screen-capture': ''}
      const setGlobalShortcut = vi.fn(async () => ({ok: true, failed: [] as any[]}))
      setElectronApi({setGlobalShortcut})
      vi.mocked(getSetDb).mockReturnValue({} as any)

      const res = await store.resetGlobalShortcutBindings()

      expect(res.ok).toBe(true)
      expect(store.globalShortcutBindings).toEqual({})
      expect(setGlobalShortcut).toHaveBeenCalledWith({
        'toggle-window': 'ctrl+shift+w',
        'screen-capture': 'ctrl+shift+s',
        'quick-translate': 'ctrl+shift+t',
        'word-select': 'ctrl+shift+a',
      })
    })

    it('syncGlobalShortcutsFromUserSet 清洗回填未知动作/危险键位', () => {
      const store = useWordsStore()
      vi.mocked(getSetDb).mockReturnValue({
        globalShortcutBindings: {
          'toggle-window': 'ctrl+alt+t',
          'screen-capture': '',
          'quick-translate': 'ctrl+w',
          'bad.action': 'ctrl+b',
        },
      } as any)

      store.syncGlobalShortcutsFromUserSet()

      expect(store.globalShortcutBindings).toEqual({ 'toggle-window': 'ctrl+alt+t', 'screen-capture': '' })
      expect(store.effectiveGlobalShortcutBindings['quick-translate']).toBe('ctrl+shift+t')
    })

    it('非 Electron 环境无 electronAPI 时改键只更新本地配置', async () => {
      const store = useWordsStore()
      setElectronApi()
      vi.mocked(getSetDb).mockReturnValue({} as any)

      const res = await store.setGlobalShortcutBinding('word-select', 'ctrl+alt+x')

      expect(res.ok).toBe(true)
      expect(store.effectiveGlobalShortcutBindings['word-select']).toBe('ctrl+alt+x')
    })
  })

  describe('setFocusMode', () => {
    it('应该部分更新专注模式设置并持久化', () => {
      const store = useWordsStore()
      const mockUserSet = { focusMode: { alwaysOnTop: true, opacity: 1.0, edgeStickEnabled: true, fontColor: '', fontSize: 20, explainFontSize: 11, backgroundImage: '', backgroundImageOpacity: 0.35 } }
      vi.mocked(getSetDb).mockReturnValue(mockUserSet as any)

      store.setFocusMode({ opacity: 0.5 })

      expect(store.focusMode.opacity).toBe(0.5)
      expect(store.focusMode.alwaysOnTop).toBe(true) // 保留原值
      expect(addAndUpdateSetDb).toHaveBeenCalled()
    })

    it('应该支持同时更新多个专注模式设置', () => {
      const store = useWordsStore()

      store.setFocusMode({ alwaysOnTop: false, edgeStickEnabled: false })

      expect(store.focusMode.alwaysOnTop).toBe(false)
      expect(store.focusMode.edgeStickEnabled).toBe(false)
      expect(store.focusMode.opacity).toBe(1.0) // 保留默认
    })

    it('白噪音开关与音量写入设置并同步到专注窗共用的 localStorage', () => {
      const store = useWordsStore()
      const setItem = vi.mocked(localStorage.setItem)
      setItem.mockClear()

      store.setFocusMode({ whiteNoise: true, whiteNoiseVolume: 0.6 })

      expect(store.focusMode.whiteNoise).toBe(true)
      expect(store.focusMode.whiteNoiseVolume).toBe(0.6)
      const styleCall = setItem.mock.calls.find(([key]) => key === 'slowly-record-focus-style')
      expect(styleCall).toBeTruthy()
      const persisted = JSON.parse(String(styleCall![1]))
      expect(persisted.whiteNoise).toBe(true)
      expect(persisted.whiteNoiseVolume).toBe(0.6)
    })
  })

  describe('setLastVisitedPage', () => {
    it('应该更新最后访问页面路径', () => {
      const store = useWordsStore()
      store.setLastVisitedPage('/review')
      expect(store.lastVisitedPage).toBe('/review')
    })
  })

  describe('setUserApiKeys', () => {
    it('应该批量更新用户 API 密钥', () => {
      const store = useWordsStore()
      const keys = {
        glm: { appkey: 'glm-key', key: 'glm-secret' },
        tencent: { appkey: 'tencent-key', key: 'tencent-secret' },
        ali: { appkey: '', key: '' },
        youdao: { appkey: '', key: '' },
        baidu: { appkey: '', key: '' },
        utoolsai: { appkey: '', key: '' },
        ollama: { appkey: '', key: '' },
        deepseek: { appkey: '', key: '' },
        qwen: { appkey: '', key: '' },
        kimi: { appkey: '', key: '' },
        local: { appkey: '', key: '' },
        custom: { appkey: '', key: '', baseUrl: '' }
      }

      store.setUserApiKeys(keys)

      expect(store.userApiKeys.glm.appkey).toBe('glm-key')
      expect(store.userApiKeys.tencent.key).toBe('tencent-secret')
    })
  })

  describe('setApiKey / getApiKey', () => {
    it('应该设置单个翻译 API 密钥并持久化', () => {
      const store = useWordsStore()
      const mockUserSet = { keys: {} }
      vi.mocked(getSetDb).mockReturnValue(mockUserSet as any)

      store.setApiKey('youdao', 'my-appkey', 'my-key')

      expect(store.userApiKeys.youdao.appkey).toBe('my-appkey')
      expect(store.userApiKeys.youdao.key).toBe('my-key')
      expect(addAndUpdateSetDb).toHaveBeenCalled()
    })

    it('用户设置存在时应该更新已有 keys', () => {
      const store = useWordsStore()
      const mockUserSet = { keys: { youdao: { appkey: 'old', key: 'old' } } }
      vi.mocked(getSetDb).mockReturnValue(mockUserSet as any)

      store.setApiKey('youdao', 'new-appkey', 'new-key')

      expect(store.userApiKeys.youdao.appkey).toBe('new-appkey')
      expect(mockUserSet.keys.youdao.appkey).toBe('new-appkey')
    })

    it('用户设置不存在时应该初始化后再持久化', () => {
      const store = useWordsStore()
      vi.mocked(getSetDb).mockReturnValue(null)

      store.setApiKey('baidu', 'b-appkey', 'b-key')

      expect(store.userApiKeys.baidu.appkey).toBe('b-appkey')
      expect(addAndUpdateSetDb).toHaveBeenCalled()
    })

    it('getApiKey 应该返回对应平台的密钥', () => {
      const store = useWordsStore()
      store.setApiKey('glm', 'glm-appkey', 'glm-key')

      const result = store.getApiKey('glm')

      expect(result.appkey).toBe('glm-appkey')
      expect(result.key).toBe('glm-key')
    })

    it('custom 协议随密钥写入内存与 user-set，后续更新不清空协议', () => {
      const store = useWordsStore()
      const mockUserSet = { keys: {} } as any
      vi.mocked(getSetDb).mockReturnValue(mockUserSet)

      store.setApiKey('custom', 'custom-key', 'claude-sonnet-4-5', 'https://api.anthropic.com', 'anthropic')

      expect(store.userApiKeys.custom.protocol).toBe('anthropic')
      expect(mockUserSet.keys.custom).toEqual({
        appkey: 'custom-key',
        key: 'claude-sonnet-4-5',
        baseUrl: 'https://api.anthropic.com',
        protocol: 'anthropic',
      })

      store.setApiKey('custom', 'new-key', 'new-model', 'https://api.anthropic.com')

      expect(store.userApiKeys.custom.protocol).toBe('anthropic')
      expect(mockUserSet.keys.custom.protocol).toBe('anthropic')
      expect(mockUserSet.keys.custom.appkey).toBe('new-key')
    })
  })

  describe('setOcrApiKey / getOcrApiKey', () => {
    it('应该设置单个 OCR API 密钥并持久化', () => {
      const store = useWordsStore()
      const mockUserSet = { ocrKeys: {} }
      vi.mocked(getSetDb).mockReturnValue(mockUserSet as any)

      store.setOcrApiKey('baidu', 'ocr-appkey', 'ocr-key')

      expect(store.userOcrApiKeys.baidu.appkey).toBe('ocr-appkey')
      expect(store.userOcrApiKeys.baidu.key).toBe('ocr-key')
      expect(addAndUpdateSetDb).toHaveBeenCalled()
    })

    it('用户设置不存在时应该初始化后再持久化', () => {
      const store = useWordsStore()
      vi.mocked(getSetDb).mockReturnValue(null)

      store.setOcrApiKey('ali', 'ali-appkey', 'ali-key')

      expect(store.userOcrApiKeys.ali.appkey).toBe('ali-appkey')
      expect(addAndUpdateSetDb).toHaveBeenCalled()
    })

    it('getOcrApiKey 应该返回对应平台的密钥', () => {
      const store = useWordsStore()

      const result = store.getOcrApiKey('tencent')

      expect(result).toBeDefined()
      expect(result.appkey).toBeDefined()
      expect(result.key).toBeDefined()
    })
  })

  describe('initWordBankInfo', () => {
    it('应该初始化词库 ID 和词库信息', async () => {
      const store = useWordsStore()
      const mockBank = createWordBank({ id: 'my-bank' })
      vi.mocked(getCurrentWordBankId).mockResolvedValue('my-bank')
      vi.mocked(getWordBank).mockResolvedValue(mockBank)

      await store.initWordBankInfo()

      expect(store.currentWordBankId).toBe('my-bank')
      expect(store.currentWordBank).toEqual(mockBank)
    })
  })

  describe('listWords', () => {
    it('应该从词库获取单词', async () => {
      const store = useWordsStore()
      const word = createWord()
      const mockBank = createWordBank({ words: [word] })
      vi.mocked(getWordBank).mockResolvedValue(mockBank)

      store.currentWordBankId = 'default'
      const result = await store.listWords()

      expect(result.length).toBe(1)
      expect(store.words.length).toBe(1)
    })

    it('空的默认词库应该正常加载（无单词）', async () => {
      const store = useWordsStore()
      const mockBank = createWordBank({ words: [], isDefault: true })

      vi.mocked(getWordBank).mockResolvedValue(mockBank)

      store.currentWordBankId = 'default'
      const result = await store.listWords()

      expect(store.words).toEqual([])
    })

    it('词库信息未初始化时应该先初始化', async () => {
      const store = useWordsStore()
      const mockBank = createWordBank({ id: 'auto-bank' })

      vi.mocked(getCurrentWordBankId).mockResolvedValue('auto-bank')
      vi.mocked(getWordBank).mockResolvedValue(mockBank)

      store.currentWordBankId = ''
      await store.listWords()

      expect(store.currentWordBankId).toBe('auto-bank')
    })

    it('持久化的词库 id 已失效时回退默认库并写回 localStorage', async () => {
      const store = useWordsStore()
      const word = createWord()
      const defaultBank = createWordBank({ id: 'default', words: [word], isDefault: true })

      vi.mocked(getWordBank).mockImplementation(async (id: string) => id === 'ghost-bank' ? null : defaultBank)
      vi.mocked(getCurrentWordBankId).mockResolvedValue('default')

      store.currentWordBankId = 'ghost-bank'
      const result = await store.listWords()

      expect(store.currentWordBankId).toBe('default')
      expect(result.length).toBe(1)
      expect(vi.mocked(setCurrentWordBankId)).toHaveBeenCalledWith('default')
    })

    it('非默认词库且非空时应该直接加载', async () => {
      const store = useWordsStore()
      const word = createWord()
      const mockBank = createWordBank({ words: [word], isDefault: false, id: 'custom-bank' })

      vi.mocked(getWordBank).mockResolvedValue(mockBank)

      store.currentWordBankId = 'custom-bank'
      await store.listWords()

      expect(store.words.length).toBe(1)
      expect(listDbWords).not.toHaveBeenCalled() // 不需要检查旧数据库
    })
  })

  describe('upReview', () => {
    it('应该将到了复习时间的单词设为待复习', async () => {
      const store = useWordsStore()
      // learnDate 是很久之前，level=1，间隔5分钟，肯定已过复习时间
      const pastDate = new Date(Date.now() - 100 * 60 * 1000)
      const word = createWord({ isReview: false, learnDate: pastDate, ctime: pastDate })

      store.words = [word]
      await store.upReview()

      expect(store.words[0].isReview).toBe(true)
    })

    it('不应该将还没到复习时间的非新单词设为待复习', () => {
      const store = useWordsStore()
      // learnDate 是2分钟前，level=2 对应间隔30分钟，还没到复习时间
      // ctime 和 learnDate 差距大，不是新单词
      // now - learnDate > 60000 (已过1分钟) => 满足取消条件
      const learnDate = new Date(Date.now() - 2 * 60 * 1000)
      const ctime = new Date(Date.now() - 200 * 60 * 1000)
      const word = createWord({ isReview: true, learnDate, ctime, level: 2 })

      store.words = [word]
      store.upReview()

      expect(store.words[0].isReview).toBe(false)
    })

    it('新添加的单词不应该被取消待复习状态', () => {
      const store = useWordsStore()
      // learnDate 和 ctime 接近（5秒内）=> 新单词
      const now = new Date()
      const futureDate = new Date(Date.now() + 100 * 60 * 1000)
      const word = createWord({ isReview: true, learnDate: futureDate, ctime: now })

      store.words = [word]
      store.upReview()

      // 新单词即使还没到复习时间也保持 isReview=true
      expect(store.words[0].isReview).toBe(true)
    })

    it('应该处理 learnDate 为字符串的情况', () => {
      const store = useWordsStore()
      const pastDate = new Date(Date.now() - 100 * 60 * 1000)
      const word = createWord({
        isReview: false,
        learnDate: pastDate.toISOString() as any,
        ctime: pastDate.toISOString() as any
      })

      store.words = [word]
      store.upReview()

      expect(store.words[0].isReview).toBe(true)
    })

    it('无效 level 应该回退到默认间隔', () => {
      const store = useWordsStore()
      const pastDate = new Date(Date.now() - 100 * 60 * 1000)
      // level 为 undefined/NaN 应该使用默认间隔
      const word = createWord({ isReview: false, learnDate: pastDate, ctime: pastDate, level: undefined as any })

      store.words = [word]
      store.upReview()

      // 默认 level=1 对应 5 分钟间隔，过去100分钟，应该需要复习
      expect(store.words[0].isReview).toBe(true)
    })

    it('满级词统一归为已记完并退出待复习', async () => {
      const store = useWordsStore()
      const pastDate = new Date(Date.now() - 365 * 24 * 60 * 60 * 1000)
      const mastered = createWord({
        isReview: true,
        remember: true,
        level: 12,
        learnDate: pastDate,
        ctime: pastDate
      })
      store.words = [mastered]
      await store.upReview()

      expect(store.words[0].isReview).toBe(false)
      expect(store.words[0].remember).toBe(true)

      const legacyMastered = createWord({
        isReview: true,
        remember: false,
        level: 12,
        learnDate: pastDate,
        ctime: pastDate,
        _id: 'word-legacy-mastered'
      })
      store.words = [legacyMastered]
      await store.upReview()
      expect(store.words[0].isReview).toBe(false)
      expect(store.words[0].remember).toBe(true)
    })

    it('remember=true 的遗留待复习状态会被清理', async () => {
      const store = useWordsStore()
      const learnDate = new Date(Date.now() - 2 * 60 * 1000)
      const ctime = new Date(Date.now() - 200 * 60 * 1000)
      const word = createWord({ isReview: true, remember: true, level: 12, learnDate, ctime })

      store.words = [word]
      await store.upReview()

      expect(store.words[0].isReview).toBe(false)
    })
  })

  describe('translateWithPlatform', () => {
    it('应该使用当前翻译平台调用翻译', async () => {
      const store = useWordsStore()
      store.currentTranslationPlatform = 'glm'

      await store.translateWithPlatform('hello')

      expect(translateWithPlatform).toHaveBeenCalledWith('hello', 'glm', 'en')
    })

    it('应该使用不同的翻译平台', async () => {
      const store = useWordsStore()
      store.currentTranslationPlatform = 'deepseek'

      await store.translateWithPlatform('world')

      expect(translateWithPlatform).toHaveBeenCalledWith('world', 'deepseek', 'en')
    })
  })
})
