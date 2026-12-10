import { describe, it, expect, vi, beforeEach } from 'vitest'

// Mock uuid
vi.mock('uuid', () => ({
  v4: vi.fn().mockReturnValue('test-uuid-123')
}))

// Mock constants
vi.mock('@/constants', () => ({
  DB_KEY: 'words-list'
}))

// Mock element-plus
vi.mock('element-plus', () => ({
  ElMessage: {
    success: vi.fn(),
    warning: vi.fn(),
    info: vi.fn(),
    error: vi.fn()
  }
}))

// Mock logger
vi.mock('@/utils/logger', () => ({
  log: {
    i: vi.fn(),
    d: vi.fn(),
    w: vi.fn(),
    e: vi.fn()
  }
}))

// Mock local-dictionary
vi.mock('@/utils/local-dictionary', () => ({
  queryLocalDictionaryAsync: vi.fn()
}))

const mockTrackAddWord = vi.fn()
vi.mock('@/utils/stats', () => ({
  UserActionEvents: {
    addWord: mockTrackAddWord
  }
}))

// Mock zh-entry：containsChinese 用真实正则实现，resolveZhEntry 由用例控制
const mockContainsChinese = vi.fn((t: string) => /[一-鿿鿿㐀-䶿]/.test(t))
const mockResolveZhEntry = vi.fn()
let mockZhEntryError = '中文译英失败，请检查翻译引擎设置'
vi.mock('@/utils/zh-entry', () => ({
  containsChinese: (t: string) => mockContainsChinese(t),
  resolveZhEntry: (...args: any[]) => mockResolveZhEntry(...args),
  resolveZhEntryDetailed: async (...args: any[]) => {
    const entry = await mockResolveZhEntry(...args)
    return entry ? { ok: true, entry } : { ok: false, error: mockZhEntryError }
  },
  isTranslationConfigError: (msg?: string) => !!msg && /内置免费翻译额度|API\s?Key|密钥|请先在设置/i.test(msg),
  guideToTranslationSettings: (msg?: string) => !!msg && /内置免费翻译额度|API\s?Key|密钥|请先在设置/i.test(msg),
}))

// 词库语言状态（用例可改写，验证中文反查的语言门控）
const mockStoreState = { currentLanguage: 'en' }

import { queryLocalDictionaryAsync } from '@/utils/local-dictionary'
import { ElMessage } from 'element-plus'

// Mock words store
const mockFindWord = vi.fn()
const mockAddAndUpdateWord = vi.fn()
const mockAddAndUpdateWords = vi.fn()
const mockTranslateWithPlatform = vi.fn()
const mockTranslateBatchWithPlatform = vi.fn()
const mockSetLastAddedWordText = vi.fn()

vi.mock('@/stores/words', () => ({
  useWordsStore: vi.fn(() => ({
    findWord: mockFindWord,
    addAndUpdateWord: mockAddAndUpdateWord,
    addAndUpdateWords: mockAddAndUpdateWords,
    translateWithPlatform: mockTranslateWithPlatform,
    translateBatchWithPlatform: mockTranslateBatchWithPlatform,
    setLastAddedWordText: mockSetLastAddedWordText,
    pendingLocateWordText: '',
    words: [],
    get currentLanguage() { return mockStoreState.currentLanguage }
  }))
}))

// Import after mocks
const { getInitWord, addWord, batchAddWords, batchTranslateAndAddWords } = await import('./str-util')

describe('str-util', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mockStoreState.currentLanguage = 'en'
    mockZhEntryError = '中文译英失败，请检查翻译引擎设置'
    mockFindWord.mockReturnValue(null)
    mockAddAndUpdateWords.mockResolvedValue(true)
    mockTranslateWithPlatform.mockResolvedValue({
      success: true,
      explains: '释义',
      pronunciation: 'pronunciation.mp3',
      phonetic: '/fəʊnetɪk/'
    })
    // 批量入口默认实现：复用单词翻译 mock，保持顺序与输入一致
    mockTranslateBatchWithPlatform.mockImplementation(async (queries: string[]) =>
      Promise.all(queries.map(q => mockTranslateWithPlatform(q)))
    )
  })

  describe('getInitWord', () => {
    it('应该创建包含所有必需字段的单词对象', () => {
      const result = getInitWord('hello', '你好', 'pronunciation.mp3', 'image.jpg', '/həˈləʊ/')

      expect(result.text).toBe('hello')
      expect(result.explains).toBe('你好')
      expect(result.pronunciation).toBe('pronunciation.mp3')
      expect(result.image).toBe('image.jpg')
      expect(result.phonetic).toBe('/həˈləʊ/')
      expect(result._id).toBe('words-listtest-uuid-123')
      expect(result.explainedHidden).toBe(false)
      expect(result.isReview).toBe(true)
      expect(result.level).toBe(1)
      expect(result.remember).toBe(false)
    })

    it('应该使用默认值创建单词对象', () => {
      const result = getInitWord('test', '测试', '')

      expect(result.image).toBe('')
      expect(result.phonetic).toBe('')
    })

    it('应该设置正确的创建时间和学习时间', () => {
      const before = new Date()
      const result = getInitWord('hello', '你好', '')
      const after = new Date()

      expect(result.ctime.getTime()).toBeGreaterThanOrEqual(before.getTime())
      expect(result.ctime.getTime()).toBeLessThanOrEqual(after.getTime())
      expect(result.learnDate.getTime()).toBeGreaterThanOrEqual(before.getTime())
      expect(result.learnDate.getTime()).toBeLessThanOrEqual(after.getTime())
    })

    // === 词组测试 ===
    it('创建词组时应保留空格并自动推断 itemType 为 phrase', () => {
      const result = getInitWord('take off', '起飞；脱下', '')

      expect(result.text).toBe('take off')
      expect(result.itemType).toBe('phrase')
    })

    it('创建词组时应折叠多余空格', () => {
      const result = getInitWord('look   forward   to', '期待', '')

      expect(result.text).toBe('look forward to')
      expect(result.itemType).toBe('phrase')
    })

    it('创建单个单词时 itemType 应为 word', () => {
      const result = getInitWord('hello', '你好', '')

      expect(result.itemType).toBe('word')
    })
  })

  describe('addWord', () => {
    it('应该拒绝空单词', async () => {
      const result = await addWord('   ')

      expect(result.success).toBe(false)
      expect(result.message).toBe('不能添加空单词')
    })

    it('应该处理已存在且有释义的单词', async () => {
      const existingWord = {
        text: 'hello',
        explains: '你好',
        isReview: false,
        remember: true,
        explainedHidden: true
      }
      mockFindWord.mockReturnValue(existingWord)

      const result = await addWord('hello')

      expect(result.success).toBe(false)
      expect(result.message).toBe('单词已存在')
      expect(mockAddAndUpdateWord).toHaveBeenCalled()
      // 「加入复习列表」语义：已存在的词被重新加入时必须回到待复习状态
      expect(existingWord.isReview).toBe(true)
      expect(existingWord.remember).toBe(false)
      expect(existingWord.explainedHidden).toBe(false)
    })

    it('应该为已存在但没有释义的单词更新翻译', async () => {
      const existingWord = {
        text: 'hello',
        explains: '',
        isReview: false,
        explainedHidden: true,
        level: 0,
        phonetic: ''
      }
      mockFindWord.mockReturnValue(existingWord)

      const result = await addWord('hello')

      expect(result.success).toBe(true)
      expect(result.message).toBe('更新成功')
      expect(mockTranslateWithPlatform).toHaveBeenCalledWith('hello')
      expect(mockAddAndUpdateWord).toHaveBeenCalled()
      expect(ElMessage.success).toHaveBeenCalledWith('更新成功')
    })

    it('应该添加新单词到词库并记录 word.add', async () => {
      mockFindWord.mockReturnValue(null)

      const result = await addWord('newword')

      expect(result.success).toBe(true)
      expect(mockTranslateWithPlatform).toHaveBeenCalledWith('newword')
      expect(mockAddAndUpdateWords).toHaveBeenCalled()
      expect(mockTrackAddWord).toHaveBeenCalledTimes(1)
    })

    it('保存失败时不记录 word.add', async () => {
      mockFindWord.mockReturnValue(null)
      mockAddAndUpdateWords.mockResolvedValue(false)

      const result = await addWord('newword')

      expect(result.success).toBe(false)
      expect(result.message).toBe('保存失败，请重试')
      expect(mockTrackAddWord).not.toHaveBeenCalled()
    })

    it('新词默认进入复习列表（isReview=true、从 1 级起步、带学习日期）', async () => {
      mockFindWord.mockReturnValue(null)
      mockAddAndUpdateWords.mockClear()

      await addWord('newword')

      const added = mockAddAndUpdateWords.mock.calls[0][0][0]
      expect(added.isReview).toBe(true)
      expect(added.level).toBe(1)
      expect(added.remember).toBe(false)
      expect(added.learnDate).toBeInstanceOf(Date)
    })

    it('应该处理翻译失败的情况', async () => {
      mockFindWord.mockReturnValue(null)
      mockTranslateWithPlatform.mockResolvedValue({
        success: false,
        errorMsg: '翻译服务不可用'
      })

      const result = await addWord('failword')

      expect(result.success).toBe(false)
      expect(result.message).toBe('翻译服务不可用')
    })

    it('应该处理翻译 API 抛出异常', async () => {
      mockFindWord.mockReturnValue(null)
      mockTranslateWithPlatform.mockRejectedValue(new Error('Network error'))

      const result = await addWord('errorword')

      expect(result.success).toBe(false)
      expect(result.message).toContain('翻译失败')
    })

    it('翻译返回例句时应随词条存储', async () => {
      mockFindWord.mockReturnValue(null)
      mockTranslateWithPlatform.mockResolvedValue({
        success: true,
        explains: '例句测试释义',
        pronunciation: '',
        phonetic: '',
        examples: [
          { english: 'He passed the test.', chinese: '他通过了考试。' },
          { english: 'Test it again.', chinese: '再测一次。' },
        ]
      })

      const result = await addWord('testword')

      expect(result.success).toBe(true)
      const added = mockAddAndUpdateWords.mock.calls[0][0][0]
      expect(added.examples).toHaveLength(2)
      expect(added.examples![0].english).toBe('He passed the test.')
      expect(added.examples![1].chinese).toBe('再测一次。')
    })

    it('翻译未返回例句时词条不写 examples 字段（旧数据保持缺省）', async () => {
      mockFindWord.mockReturnValue(null)
      mockTranslateWithPlatform.mockResolvedValue({
        success: true,
        explains: '无例句释义',
        pronunciation: '',
        phonetic: ''
      })

      await addWord('noexword')

      const added = mockAddAndUpdateWords.mock.calls[0][0][0]
      expect(added.examples).toBeUndefined()
    })

    it('应该从本地词典获取音标', async () => {
      mockFindWord.mockReturnValue(null)
      mockTranslateWithPlatform.mockResolvedValue({
        success: true,
        explains: '你好',
        pronunciation: '',
        phonetic: ''
      })
      vi.mocked(queryLocalDictionaryAsync).mockResolvedValue({
        phonetic: '/ˈləʊkəl/'
      } as any)

      const result = await addWord('localword')

      expect(queryLocalDictionaryAsync).toHaveBeenCalledWith('localword')
      expect(result.success).toBe(true)
    })

    it('应该过滤掉 URL 形式的音标', async () => {
      const existingWord = {
        text: 'hello',
        explains: '',
        isReview: false,
        explainedHidden: true,
        level: 0,
        phonetic: ''
      }
      mockFindWord.mockReturnValue(existingWord)
      mockTranslateWithPlatform.mockResolvedValue({
        success: true,
        explains: '你好',
        pronunciation: '',
        phonetic: 'https://example.com/audio.mp3'
      })
      vi.mocked(queryLocalDictionaryAsync).mockResolvedValue({
        phonetic: '/ˈhɛləʊ/'
      } as any)

      await addWord('hello')

      const updatedWord = mockAddAndUpdateWord.mock.calls[0][0]
      expect(updatedWord.phonetic).toBe('/ˈhɛləʊ/')
    })
  })

  describe('batchTranslateAndAddWords', () => {
    it('应该过滤重复单词', async () => {
      mockFindWord.mockReturnValue(null)

      await batchTranslateAndAddWords(['word', 'word', 'word'])

      expect(mockTranslateWithPlatform).toHaveBeenCalledTimes(1)
    })

    it('应该过滤空单词', async () => {
      mockFindWord.mockReturnValue(null)

      await batchTranslateAndAddWords(['word', '   ', '', 'another'])

      expect(mockTranslateWithPlatform).toHaveBeenCalledTimes(2)
    })

    it('应该跳过已存在且有释义的单词', async () => {
      mockFindWord.mockReturnValue({
        text: 'existing',
        explains: '已存在',
        isReview: true
      })

      await batchTranslateAndAddWords(['existing'])

      expect(ElMessage.info).toHaveBeenCalledWith('单词都已存在，无需处理')
    })

    it('应该处理已存在但无释义的单词', async () => {
      mockFindWord.mockReturnValueOnce({
        text: 'existing',
        explains: '',
        isReview: true
      }).mockReturnValueOnce(null)

      await batchTranslateAndAddWords(['existing', 'newword'])

      expect(mockTranslateWithPlatform).toHaveBeenCalled()
    })

    it('应该在处理空列表时显示警告', async () => {
      await batchTranslateAndAddWords([])

      expect(ElMessage.warning).toHaveBeenCalledWith('没有可添加单词')
    })

    it('应该在全是重复单词时显示信息提示', async () => {
      mockFindWord.mockReturnValue({
        text: 'existing',
        explains: '已存在',
        isReview: true
      })

      await batchTranslateAndAddWords(['existing'])

      expect(ElMessage.info).toHaveBeenCalledWith('单词都已存在，无需处理')
    })

    it('应该调用进度回调', async () => {
      mockFindWord.mockReturnValue(null)
      const onProgress = vi.fn()

      await batchTranslateAndAddWords(['word1', 'word2'], onProgress)

      expect(onProgress).toHaveBeenCalled()
    })

    // === 词组批量测试 ===
    it('批量添加词组时应保留空格', async () => {
      mockFindWord.mockReturnValue(null)

      await batchTranslateAndAddWords(['take off', 'look forward to'])

      expect(mockTranslateWithPlatform).toHaveBeenCalledWith('take off')
      expect(mockTranslateWithPlatform).toHaveBeenCalledWith('look forward to')
    })

    it('批量添加词组时应折叠多余空格后去重', async () => {
      mockFindWord.mockReturnValue(null)

      await batchTranslateAndAddWords(['take  off', 'take off', 'take off'])

      // 虽然写的时候有多余空格，但 normalizeItemText 后前两者相同，只应处理一次（第三个重复）
      expect(mockTranslateWithPlatform).toHaveBeenCalledTimes(1)
    })
  })

  describe('batchAddWords', () => {
    it('应该调用 batchTranslateAndAddWords', async () => {
      mockFindWord.mockReturnValue(null)

      await batchAddWords(['word1', 'word2'])

      expect(mockTranslateWithPlatform).toHaveBeenCalled()
    })
  })

  describe('中文加词门控', () => {
    it('英语词库中文输入：按方向反查英文主词入库', async () => {
      mockFindWord.mockReturnValue(null)
      mockResolveZhEntry.mockResolvedValue({ word: 'beautiful', explains: '美好', mode: 'zh2en' })

      const result = await addWord('美好')

      expect(mockResolveZhEntry).toHaveBeenCalledWith('美好')
      expect(result.success).toBe(true)
      expect(mockAddAndUpdateWords).toHaveBeenCalledWith([
        expect.objectContaining({ text: 'beautiful', explains: '美好' })
      ])
      // 走了反查就不再走通用翻译流程
      expect(mockTranslateWithPlatform).not.toHaveBeenCalled()
    })

    it('非英语词库中文输入：不走反查，保持原翻译流程', async () => {
      mockStoreState.currentLanguage = 'ja'
      mockFindWord.mockReturnValue(null)

      const result = await addWord('苹果')

      expect(mockResolveZhEntry).not.toHaveBeenCalled()
      expect(mockTranslateWithPlatform).toHaveBeenCalledWith('苹果')
      expect(result.success).toBe(true)
    })

    it('反查失败：返回可见失败消息，不入库', async () => {
      mockFindWord.mockReturnValue(null)
      mockResolveZhEntry.mockResolvedValue(null)

      const result = await addWord('美好')

      expect(result.success).toBe(false)
      expect(result.message).toContain('中文译英失败')
      expect(mockAddAndUpdateWords).not.toHaveBeenCalled()
    })

    it('反查失败：透出翻译引擎的具体原因（如未配置 Key）', async () => {
      mockFindWord.mockReturnValue(null)
      mockResolveZhEntry.mockResolvedValue(null)
      mockZhEntryError = '未配置该平台 API Key'

      const result = await addWord('美好')

      expect(result.success).toBe(false)
      expect(result.message).toBe('未配置该平台 API Key')
      mockZhEntryError = '中文译英失败，请检查翻译引擎设置'
    })

    it('keep-zh：反查结果中文主词直接入库', async () => {
      mockFindWord.mockReturnValue(null)
      mockResolveZhEntry.mockResolvedValue({ word: '美好', explains: 'beautiful', mode: 'keep-zh' })

      const result = await addWord('美好')

      expect(result.success).toBe(true)
      expect(mockAddAndUpdateWords).toHaveBeenCalledWith([
        expect.objectContaining({ text: '美好', explains: 'beautiful' })
      ])
    })

    it('批量：中文译英失败统一上报不静默丢词，英文条目不受影响', async () => {
      mockFindWord.mockReturnValue(null)
      mockResolveZhEntry.mockResolvedValue(null)

      await batchTranslateAndAddWords(['苹果', 'hello'])

      expect(ElMessage.warning).toHaveBeenCalledWith(expect.stringContaining('中文译英失败'))
      expect(mockTranslateBatchWithPlatform).toHaveBeenCalledWith(['hello'])
    })
  })
})
