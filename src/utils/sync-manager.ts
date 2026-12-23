/**
 * 多端同步核心管理器
 *
 * 负责从各 Store / DB 收集数据、合并还原、冲突处理。
 * 同步数据以 SyncData 为统一格式，可导出为 JSON 或二进制文件，也可上传到临时服务器。
 */
import type { SyncData, SyncWordBank, SyncUserSettings, SyncTextMemory, SyncNumberMemory, SyncShortcutMemory, SyncLetterMemory, SyncKnowledgeMemory, SyncPhoneticMemory, SyncSignin, SyncMemoryPalace, SyncSentences, ConflictStrategy } from '@/types/sync'
import { SYNC_VERSION } from '@/types/sync'
import { deleteWordBank, getAllWordBanks, getAllWordBankMetas, saveWordBank, setCurrentWordBankId, type WordBank } from '@/utils/wordbank-manager'
import type { Word } from '@/types/words'
import type { MemoryFirmnessType } from '@/types/words'
import type { NumberMemoryEntry, NumberMemoryNote, NumberMemoryPrompt, NumberImageAssociation, TrainingResult } from '@/types/number-memory'
import type { LetterImageAssociation, LetterTrainingResult } from '@/types/letter-memory'
import type { KnowledgeItemProgress } from '@/types/knowledge-memory'
import type { PhonemeProgress, MinimalPairProgress } from '@/types/phonetic-memory'
import { getDbAdapter } from '@/adapters/db'
import { getPlatform } from '@/adapters/platform'
import { getSetDb, addAndUpdateSetDb } from '@/utils/user-set-db-util'
import { DB_KEY_USER_SET, DB_KEY_NUMBER_MEMORY, DB_KEY_SHORTCUT_MEMORY, DB_KEY_LETTER_MEMORY, DB_KEY_KNOWLEDGE_MEMORY, DB_KEY_PHONETIC_MEMORY } from '@/constants'
import { isStoreLocalOnly } from '@/adapters/local-bulk-store'
import { getImportedIds, addImportedId, getProgressDoc as getKnowledgeProgressDoc, saveProgressDoc as saveKnowledgeProgressDoc } from '@/utils/knowledge-memory-db'
import { getProgressDoc as getPhoneticProgressDoc, saveProgressDoc as savePhoneticProgressDoc } from '@/utils/phonetic-memory-db'
import { collectSigninSync, restoreSigninSync } from '@/utils/signin-db'
import { getAllBooks, getAllChapters, getAllPages, removeBook, removeChapter, removePage, saveBook, saveChapter, savePage } from '@/utils/word-book-db'
import type { SyncWordBook } from '@/types/sync'
import { collectMemoryPalaceSync, restoreMemoryPalaceSync } from '@/utils/memory-palace-db'
import { externalizeMappingImages, resolveMappingImages } from '@/utils/mapping-image-store'
import { getAllAssociations } from './number-memory-db'
import cloneDeep from 'lodash.clonedeep'
import { SENTENCES_DOC_ID } from '@/utils/sentence-db'
import { filterByTombstones, getTombstones, mergeTombstones, pruneTombstones, TOMBSTONE_MAX_AGE_MS } from '@/utils/sync-tombstone'
import { log } from '@/utils/logger'
import { normalizeItemText } from '@/utils/text-utils'
import { sanitizeShortcutOverrides, writeEffectiveShortcutBindings } from '@/utils/shortcuts'
import { mergeGlobalShortcutBindings, sanitizeGlobalShortcutOverrides } from '@/utils/global-shortcuts'

/** 兼容通道（XOR/WebDAV）上传前脱敏：不同步 API/OCR 密钥，保留其他设置 */
export function stripSyncSecrets(data: SyncData): SyncData {
  if (!data.userSettings) return data
  return {
    ...data,
    userSettings: {
      ...data.userSettings,
      keys: {},
      ocrKeys: {},
    },
  }
}

// ==================== 数据收集 ====================

/**
 * 从当前设备收集所有需要同步的数据
 */
export async function collectSyncData(): Promise<SyncData> {
  const platform = getPlatform()

  // 1. 词库数据
  const allBanks = await getAllWordBanks()
  const wordBanks: SyncWordBank[] = allBanks.map(bank => ({
    id: bank.id,
    name: bank.name,
    words: bank.words,
    createdAt: bank.createdAt,
    updatedAt: bank.updatedAt,
    isDefault: bank.isDefault,
    language: bank.language,
  }))

  // 2. 当前词库 ID（复用已加载的 banks，避免再次调用 getAllWordBanks）
  let currentWordBankId = ''
  try {
    const storedId = localStorage.getItem('slowly-record-current-wordbank')
    if (storedId && allBanks.find(b => b.id === storedId)) {
      currentWordBankId = storedId
    } else {
      const defaultBank = allBanks.find(b => b.isDefault)
      currentWordBankId = defaultBank?.id || allBanks[0]?.id || ''
    }
  } catch {
    const defaultBank = allBanks.find(b => b.isDefault)
    currentWordBankId = defaultBank?.id || allBanks[0]?.id || ''
  }

  // 3. 用户设置
  const userSetDoc = getSetDb()
  let userSettings: SyncUserSettings | null = null
  if (userSetDoc) {
    // 所有同步通道默认不携带密钥；本地完整备份走独立的数据通道
    userSettings = {
      pluginStatus: userSetDoc.pluginStatus ?? false,
      shortcutEnabled: userSetDoc.shortcutEnabled ?? false,
      shortcutBindings: sanitizeShortcutOverrides(userSetDoc.shortcutBindings),
      globalShortcutBindings: sanitizeGlobalShortcutOverrides(userSetDoc.globalShortcutBindings),
      // 仅显式设置过才随同步下发：旧数据缺省时不下发 false，避免把其他端旧版的默认开启状态覆盖成关闭
      builtinFreeTranslate: typeof userSetDoc.builtinFreeTranslate === 'boolean' ? userSetDoc.builtinFreeTranslate : undefined,
      translationPlatform: userSetDoc.translationPlatform ?? 'glm',
      ocrPlatform: userSetDoc.ocrPlatform ?? 'local',
      aiProvider: userSetDoc.aiProvider ?? '',
      aiModel: userSetDoc.aiModel ?? '',
      translationModel: userSetDoc.translationModel ?? '',
      ocrModel: userSetDoc.ocrModel ?? '',
      memoryFirmness: userSetDoc.memoryFirmness ?? '正常',
      keys: {},
      ocrKeys: {},
      focusMode: userSetDoc.focusMode ?? { alwaysOnTop: true, opacity: 1.0, edgeStickEnabled: true },
      autoSpeak: userSetDoc.autoSpeak ?? false,
      eyeCare: userSetDoc.eyeCare ?? false,
      mainWindowOpacity: userSetDoc.mainWindowOpacity ?? 1,
      uiZoom: (typeof localStorage !== 'undefined' && Number(localStorage.getItem('slowlyrecord-ui-zoom'))) || 1,
    }
  }

  // 4. 文本记忆
  const textMemory = await collectTextMemory()

  // 5. 数字记忆
  const numberMemory = await collectNumberMemory()

  // 6. 快捷键记忆
  const shortcutMemory = await collectShortcutMemory()

  // 7. 字母映射
  const letterMemory = await collectLetterMemory()

  // 8. 通用知识包
  const knowledgeMemory = await collectKnowledgeMemory()

  // 9. 音标学习进度
  const phoneticMemory = await collectPhoneticMemory()

  // 10. 每日打卡记录
  const signin = collectSigninSync()

  // 11. 记忆宫殿
  const memoryPalace = collectMemoryPalaceSync()

  // 12. 句子库
  const sentences = collectSentences()

  // 13. 词图闯关（书 / 章 / 页）
  const wordBook = await collectWordBook()

  return {
    version: SYNC_VERSION,
    exportedAt: Date.now(),
    platform,
    wordBanks,
    currentWordBankId,
    userSettings,
    textMemory,
    numberMemory,
    shortcutMemory,
    letterMemory,
    knowledgeMemory,
    phoneticMemory,
    signin,
    memoryPalace,
    sentences,
    wordBook,
    // 墓碑表：随包传输，restore 端合并后用于过滤「删除复活」的条目
    tombstones: getTombstones(),
  }
}

/** 词集收集：三张表分别读，全空返回 null；字段保持可选以兼容旧端 */
async function collectWordBook(): Promise<SyncWordBook | null> {
  try {
    const [books, chapters, pages] = await Promise.all([getAllBooks(), getAllChapters(), getAllPages()])
    if (!books.length && !chapters.length && !pages.length) return null
    return { schemaVersion: 1, books, chapters, pages }
  } catch (e) {
    log.e('[同步] 收集词集数据失败', e)
    return null
  }
}

/** 词集还原：校验版本与每次写入，并按墓碑清理已删除文档 */
async function restoreWordBookSync(data: SyncWordBook, tombstones: Record<string, number> = {}) {
  const version = data?.schemaVersion ?? 1
  if (version !== 1) throw new Error(`不支持的词集数据版本：${version}`)
  const [localBooks, localChapters, localPages] = await Promise.all([getAllBooks(), getAllChapters(), getAllPages()])
  const mergeInto = async <T extends { _id: string; utime?: number }>(
    local: T[],
    remote: T[],
    save: (doc: T) => Promise<{ ok?: boolean; message?: string }>,
    remove: (id: string) => Promise<{ ok?: boolean; message?: string }>,
  ) => {
    const keptLocal = filterByTombstones(local, 'remote', tombstones)
    const keptIds = new Set(keptLocal.map(doc => doc._id))
    for (const doc of local) {
      if (keptIds.has(doc._id)) continue
      const result = await remove(doc._id)
      if (!result.ok) throw new Error(`清理已删除词集条目失败：${result.message || doc._id}`)
    }
    const map = new Map(keptLocal.map(doc => [doc._id, doc]))
    for (const doc of filterByTombstones(remote || [], 'remote', tombstones)) {
      if (!doc?._id) continue
      const current = map.get(doc._id)
      if (current && (doc.utime || 0) <= (current.utime || 0)) continue
      const result = await save({ ...doc })
      if (!result.ok) throw new Error(`保存词集条目失败：${result.message || doc._id}`)
      map.set(doc._id, { ...doc })
    }
  }
  await mergeInto(localBooks, data.books || [], saveBook, removeBook)
  await mergeInto(localChapters, data.chapters || [], saveChapter, removeChapter)
  await mergeInto(localPages, data.pages || [], savePage, removePage)
}

/** 句子库收集（单文档同步读，空库返回 null） */
function collectSentences(): SyncSentences | null {
  try {
    const db = getDbAdapter()
    const doc = db.get(SENTENCES_DOC_ID) as any
    if (!doc || !Array.isArray(doc.sentences) || doc.sentences.length === 0) return null
    return { sentences: doc.sentences }
  } catch {
    return null
  }
}

async function collectTextMemory(): Promise<SyncTextMemory | null> {
  try {
    const db = getDbAdapter()
    const doc = db.get('slowlyrecord-textmemory-data') as any
    if (!doc || !doc.articles) return null
    // 学习进度存 localStorage（与文章数据不同源），随包携带避免换设备丢进度；
    // 键与 textMemory store 的 TEXTMEMORY_PROGRESS_KEY 一致
    let progress: Record<string, Record<string, any>> = {}
    try {
      progress = JSON.parse(localStorage.getItem('slowlyrecord-textmemory-progress') || '{}')
    } catch { /* 进度损坏按空处理 */ }
    return {
      articles: doc.articles || [],
      notes: doc.notes || [],
      prompts: doc.prompts || [],
      progress,
    }
  } catch {
    return null
  }
}

async function collectNumberMemory(): Promise<SyncNumberMemory | null> {
  try {
    const db = getDbAdapter()
    const prefix = DB_KEY_NUMBER_MEMORY

    // 条目
    const entries = db.allDocs(prefix + 'entry_')
      .filter((d: any) => d.type === 'number_memory_entry')

    // 笔记
    const notes = db.allDocs(prefix + 'note_')
      .filter((d: any) => d.type === 'number_memory_note')

    // 提示词
    const prompts = db.allDocs(prefix + 'prompt_')
      .filter((d: any) => d.type === 'number_memory_prompt')

    // 训练结果
    const trainingResults = db.allDocs(prefix + 'result_')
      .filter((d: any) => d.type === 'number_memory_result')

    // 合并所有训练文档中的关联（已还原 bulk 引用），避免遗漏非首份文档里的桩
    const mergedAssocs = getAllAssociations()

    if (mergedAssocs.length === 0 && entries.length === 0) return null

    return {
      entries: (entries || []) as NumberMemoryEntry[],
      notes: (notes || []) as NumberMemoryNote[],
      prompts: (prompts || []) as NumberMemoryPrompt[],
      associations: cloneDeep(mergedAssocs) as NumberImageAssociation[],
      trainingResults: (trainingResults || []) as TrainingResult[],
    }
  } catch {
    return null
  }
}

async function collectShortcutMemory(): Promise<SyncShortcutMemory | null> {
  try {
    const db = getDbAdapter()
    const prefix = DB_KEY_SHORTCUT_MEMORY

    // 自定义分类
    const customCategories = db.allDocs(prefix + 'category_')
      .filter((d: any) => d.type === 'shortcut_custom_category')

    // 训练记录
    const trainingRecords = db.allDocs(prefix + 'record_')
      .filter((d: any) => d.type === 'shortcut_training_record')

    // 学习进度
    const progressDocs = db.allDocs(prefix + 'progress_')
      .filter((d: any) => d.type === 'shortcut_learning_progress')

    if (customCategories.length === 0 && trainingRecords.length === 0 && progressDocs.length === 0) return null

    return {
      customCategories: customCategories || [],
      trainingRecords: trainingRecords || [],
      learningProgress: progressDocs || [],
    }
  } catch {
    return null
  }
}

async function collectLetterMemory(): Promise<SyncLetterMemory | null> {
  try {
    const db = getDbAdapter()
    const prefix = DB_KEY_LETTER_MEMORY

    // 训练文档（包含 associations）
    const trainingDoc = db.allDocs(prefix).find((d: any) => d.type === 'letter_memory_training') as any

    // 训练结果
    const trainingResults = db.allDocs(prefix + 'result_')
      .filter((d: any) => d.type === 'letter_memory_result')

    if (!trainingDoc && trainingResults.length === 0) return null

    return {
      associations: resolveMappingImages(cloneDeep(trainingDoc?.associations || [])) as LetterImageAssociation[],
      trainingResults: (trainingResults || []) as LetterTrainingResult[],
    }
  } catch {
    return null
  }
}

/**
 * 收集通用知识包数据：已导入清单 + 每包条目进度
 * 进度文档按 allDocs 扫描（含不在清单中但有进度的包，兼容旧数据）
 */
async function collectKnowledgeMemory(): Promise<SyncKnowledgeMemory | null> {
  try {
    const db = getDbAdapter()
    const importedIds = getImportedIds()
    const progressDocs = db.allDocs(DB_KEY_KNOWLEDGE_MEMORY)
      .filter((d: any) => d.type === 'knowledge_pack_progress') as any[]

    const packIds = new Set<string>([...importedIds, ...progressDocs.map(d => d.packId)])
    if (packIds.size === 0) return null

    const packs: Record<string, Record<string, KnowledgeItemProgress>> = {}
    for (const packId of packIds) {
      const doc = getKnowledgeProgressDoc(packId)
      if (Object.keys(doc.items).length > 0) {
        packs[packId] = doc.items
      }
    }

    if (Object.keys(packs).length === 0 && importedIds.length === 0) return null

    return { importedIds: [...packIds], packs }
  } catch {
    return null
  }
}

/** 收集音标学习进度（单文档） */
async function collectPhoneticMemory(): Promise<SyncPhoneticMemory | null> {
  try {
    const doc = getPhoneticProgressDoc()
    const phonemes = doc.phonemes || {}
    const pairs = doc.pairs || {}
    if (Object.keys(phonemes).length === 0 && Object.keys(pairs).length === 0) return null
    return { phonemes, pairs }
  } catch {
    return null
  }
}

// ==================== 数据还原 ====================

export interface RestoreOptions {
  /** 冲突策略 */
  conflictStrategy: ConflictStrategy
  /** 是否还原词库数据 */
  restoreWordBanks: boolean
  /** 是否还原用户设置 */
  restoreUserSettings: boolean
  /** 是否还原文本记忆 */
  restoreTextMemory: boolean
  /** 是否还原数字记忆 */
  restoreNumberMemory: boolean
  /** 是否还原快捷键记忆 */
  restoreShortcutMemory: boolean
  /** 是否还原字母映射 */
  restoreLetterMemory: boolean
  /** 是否还原知识库（导入清单 + 每包进度） */
  restoreKnowledgeMemory: boolean
  /** 是否还原音标学习进度 */
  restorePhoneticMemory: boolean
  /** 是否还原每日打卡记录 */
  restoreSignin: boolean
  /** 是否还原记忆宫殿 */
  restoreMemoryPalace: boolean
  /** 是否还原句子库 */
  restoreSentences: boolean
  /** 是否还原词图闯关 */
  restoreWordBook?: boolean
}

export const DEFAULT_RESTORE_OPTIONS: RestoreOptions = {
  conflictStrategy: 'merge',
  restoreWordBanks: true,
  restoreUserSettings: true,
  restoreTextMemory: true,
  restoreNumberMemory: true,
  restoreShortcutMemory: true,
  restoreLetterMemory: true,
  restoreKnowledgeMemory: true,
  restorePhoneticMemory: true,
  restoreSignin: true,
  restoreMemoryPalace: true,
  restoreSentences: true,
  restoreWordBook: true,
}

export interface RestoreResult {
  success: boolean
  wordBanksRestored: number
  userSettingsRestored: boolean
  textMemoryRestored: boolean
  numberMemoryRestored: boolean
  shortcutMemoryRestored: boolean
  letterMemoryRestored: boolean
  knowledgeMemoryRestored: boolean
  phoneticMemoryRestored: boolean
  signinRestored: boolean
  memoryPalaceRestored: boolean
  sentencesRestored: boolean
  wordBookRestored?: boolean
  errors: string[]
}

/**
 * 将同步数据还原到当前设备
 */
export async function restoreSyncData(data: SyncData, options: RestoreOptions = DEFAULT_RESTORE_OPTIONS): Promise<RestoreResult> {
  const result: RestoreResult = {
    success: true,
    wordBanksRestored: 0,
    userSettingsRestored: false,
    textMemoryRestored: false,
    numberMemoryRestored: false,
    shortcutMemoryRestored: false,
    letterMemoryRestored: false,
    knowledgeMemoryRestored: false,
    phoneticMemoryRestored: false,
    signinRestored: false,
    memoryPalaceRestored: false,
    sentencesRestored: false,
    wordBookRestored: false,
    errors: [],
  }

  // 版本检查
  if (data.version > SYNC_VERSION) {
    result.errors.push(`数据版本(${data.version})高于当前支持版本(${SYNC_VERSION})，请更新应用`)
    result.success = false
    return result
  }

  // 墓碑：读取本地墓碑并合并 payload 携带的远端墓碑（取较大 deletedAt，合并后清理过期项）
  const tombstones = await mergeTombstones(data.tombstones)

  const runStep = async (label: string, step: () => Promise<void>, markSuccess: () => void) => {
    try {
      await step()
      markSuccess()
    } catch (e) {
      const message = e instanceof Error ? e.message : String(e)
      result.errors.push(`${label}: ${message}`)
      result.success = false
    }
  }

  // 各模块独立恢复：一个模块失败不阻断其他模块，但总结果必须为失败
  if (options.restoreWordBanks && data.tombstones && Object.keys(data.tombstones).length > 0) {
    await runStep(
      '词库删除墓碑',
      () => applyWordTombstonesToLocal(tombstones),
      () => {},
    )
  }

  if (options.restoreWordBanks && data.wordBanks?.length) {
    await runStep(
      '词库',
      () => restoreWordBanks(data.wordBanks, data.currentWordBankId, options.conflictStrategy, tombstones, result),
      () => {},
    )
  }

  if (options.restoreUserSettings && data.userSettings) {
    await runStep('用户设置', () => restoreUserSettings(data.userSettings!), () => {
      result.userSettingsRestored = true
    })
  }

  if (options.restoreTextMemory && data.textMemory) {
    await runStep('文本记忆', () => restoreTextMemory(data.textMemory!, tombstones), () => {
      result.textMemoryRestored = true
    })
  }

  if (options.restoreNumberMemory && data.numberMemory) {
    await runStep(
      '数字记忆',
      () => restoreNumberMemoryData(data.numberMemory!, tombstones, data.exportedAt),
      () => { result.numberMemoryRestored = true },
    )
  }

  if (options.restoreShortcutMemory && data.shortcutMemory) {
    await runStep('快捷键记忆', () => restoreShortcutMemoryData(data.shortcutMemory!, tombstones), () => {
      result.shortcutMemoryRestored = true
    })
  }

  if (options.restoreLetterMemory && data.letterMemory) {
    await runStep('字母映射', () => restoreLetterMemoryData(data.letterMemory!, tombstones), () => {
      result.letterMemoryRestored = true
    })
  }

  if (options.restoreKnowledgeMemory && data.knowledgeMemory) {
    await runStep('知识库', () => restoreKnowledgeMemoryData(data.knowledgeMemory!), () => {
      result.knowledgeMemoryRestored = true
    })
  }

  if (options.restorePhoneticMemory && data.phoneticMemory) {
    await runStep('音标进度', () => restorePhoneticMemoryData(data.phoneticMemory!), () => {
      result.phoneticMemoryRestored = true
    })
  }

  if (options.restoreSignin && data.signin) {
    await runStep('打卡记录', async () => { restoreSigninSync(data.signin!) }, () => {
      result.signinRestored = true
    })
  }

  if (options.restoreMemoryPalace && data.memoryPalace) {
    await runStep('记忆宫殿', async () => {
      await restoreMemoryPalaceSync(data.memoryPalace!, tombstones)
    }, () => {
      result.memoryPalaceRestored = true
    })
  }

  if (options.restoreSentences && data.sentences) {
    await runStep('句子库', () => restoreSentences(data.sentences!, tombstones), () => {
      result.sentencesRestored = true
    })
  }

  if (options.restoreWordBook && data.wordBook) {
    await runStep('词集', () => restoreWordBookSync(data.wordBook!, tombstones), () => {
      result.wordBookRestored = true
    })
  }

  // 还原完成后兜底清理一次过期墓碑（无远端墓碑合并时 mergeTombstones 内部不会清理）
  await pruneTombstones(TOMBSTONE_MAX_AGE_MS)

  if (result.wordBookRestored && typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('sr-wordbook-restored'))
  }
  return result
}

// ==================== 词库还原 ====================

/** 先把远端墓碑应用到本地词库，删除另一端已删除且本地未再更新的词/词库 */
async function applyWordTombstonesToLocal(tombstones: Record<string, number>): Promise<void> {
  if (!tombstones || Object.keys(tombstones).length === 0) return
  const banks = await getAllWordBanks()
  for (const bank of banks) {
    const deletedAt = tombstones[bank.id]
    if (bank.id !== 'default' && deletedAt !== undefined && deletedAt >= bank.updatedAt) {
      if (!await deleteWordBank(bank.id)) throw new Error(`删除词库失败: ${bank.name}`)
      continue
    }
    const kept = filterByTombstones(bank.words, 'remote', tombstones)
    if (kept.length === bank.words.length) continue
    bank.words = kept
    if (!await saveWordBank(bank)) throw new Error(`应用删除墓碑失败: ${bank.name}`)
  }
}

async function restoreWordBanks(
  banks: SyncWordBank[],
  currentBankId: string,
  strategy: ConflictStrategy,
  tombstones: Record<string, number>,
  result: RestoreResult,
) {
  const existingBanks = await getAllWordBanks()
  const existingMap = new Map(existingBanks.map(b => [b.id, b]))

  for (const bank of banks) {
    // 词库级墓碑：本机已删除该词库且删除不早于远端最后更新时，跳过恢复，不让已删词库复活为空壳
    const bankDeletedAt = tombstones[bank.id]
    if (bankDeletedAt !== undefined && bankDeletedAt >= (bank.updatedAt || 0)) continue
    // 远端词条先过墓碑过滤：已被本机删除的词不让它复活（词的 id 字段是 _id）
    const incomingWords = filterByTombstones(bank.words || [], 'remote', tombstones)
    const existing = existingMap.get(bank.id)
    if (existing) {
      switch (strategy) {
        case 'skip':
          continue
        case 'local-first':
          mergeWordsIntoExisting(existing, incomingWords, 'local-first')
          break
        case 'remote-first':
          existing.words = incomingWords
          existing.name = bank.name
          existing.updatedAt = bank.updatedAt
          break
        case 'merge':
        default:
          mergeWordsIntoExisting(existing, incomingWords, 'merge')
          break
      }
      if (!await saveWordBank(existing)) throw new Error(`保存词库失败: ${bank.name}`)
      result.wordBanksRestored++
    } else {
      const newBank: WordBank = {
        id: bank.id,
        name: bank.name,
        words: [...incomingWords],
        createdAt: bank.createdAt,
        updatedAt: bank.updatedAt,
        isDefault: bank.isDefault,
        language: bank.language,
      }
      if (!await saveWordBank(newBank)) throw new Error(`创建词库失败: ${bank.name}`)
      result.wordBanksRestored++
    }
  }

  // 恢复当前词库选择：远端 id 可能因墓碑/筛选未恢复，校验后再写，避免留下不存在的当前词库
  if (currentBankId) {
    const restored = await getAllWordBankMetas()
    const target = restored.some(b => b.id === currentBankId)
      ? currentBankId
      : (restored.find(b => b.isDefault)?.id || restored[0]?.id)
    if (target) setCurrentWordBankId(target)
  }
}

/**
 * 合并单词到现有词库
 * 以稳定 ID 优先、规范化文本兜底匹配，合并策略：
 * - merge: 内容与学习字段分别按 updatedAt、learnDate 选择较新版本
 * - local-first: 只添加本地没有的
 */
function mergeWordsIntoExisting(existingBank: WordBank, incomingWords: Word[], mode: 'merge' | 'local-first') {
  const wordKey = (word: Word) => normalizeItemText(word.text).toLowerCase()
  const existingByText = new Map(existingBank.words.map(w => [wordKey(w), w]))
  const existingById = new Map<string, Word>()
  for (const word of existingBank.words) {
    for (const id of [word._id, ...(word.aliases || [])]) {
      if (id) existingById.set(id, word)
    }
  }
  const contentKeys: (keyof Word)[] = ['text', 'explains', 'phonetic', 'itemType', 'image', 'pronunciation']
  const learningKeys: (keyof Word)[] = ['level', 'remember', 'isReview', 'learnDate']

  for (const word of incomingWords) {
    const key = wordKey(word)
    const existing = (word._id ? existingById.get(word._id) : undefined) || existingByText.get(key)
    if (!existing) {
      const added = { ...word, updatedAt: word.updatedAt ?? Date.now() }
      existingBank.words.push(added)
      for (const id of [added._id, ...(added.aliases || [])]) {
        if (id) existingById.set(id, added)
      }
      existingByText.set(key, added)
      continue
    }
    if (mode !== 'merge') continue

    const existingDate = existing.learnDate ? new Date(existing.learnDate).getTime() : 0
    const incomingDate = word.learnDate ? new Date(word.learnDate).getTime() : 0
    const existingContentTime = existing.updatedAt || 0
    const incomingContentTime = word.updatedAt || 0
    let changed = false
    const aliases = new Set([...(existing.aliases || []), ...(word.aliases || [])])
    if (word._id && word._id !== existing._id) aliases.add(word._id)
    const aliasesChanged = aliases.size !== (existing.aliases || []).length
    if (aliasesChanged) {
      existing.aliases = Array.from(aliases)
      changed = true
    }

    if (incomingDate > existingDate) {
      for (const field of learningKeys) {
        if (word[field] !== undefined && word[field] !== null) (existing as any)[field] = word[field]
      }
      changed = true
    }
    if (incomingContentTime > existingContentTime) {
      for (const field of contentKeys) {
        if (word[field] !== undefined) (existing as any)[field] = word[field]
      }
      changed = true
    } else if (!existingContentTime) {
      for (const field of contentKeys) {
        if (!existing[field] && word[field] !== undefined) (existing as any)[field] = word[field]
      }
    }
    if (changed) {
      existing.updatedAt = Math.max(existing.updatedAt || 0, incomingContentTime, incomingDate)
    }
    if (existingByText.get(key) === existing && key !== wordKey(existing)) {
      existingByText.delete(key)
    }
    for (const id of [existing._id, ...(existing.aliases || [])]) {
      if (id) existingById.set(id, existing)
    }
    existingByText.set(wordKey(existing), existing)
  }

  existingBank.updatedAt = Date.now()
}

// ==================== 用户设置还原 ====================

async function restoreUserSettings(settings: SyncUserSettings) {
  let userSet = getSetDb()
  if (!userSet) {
    userSet = {
      _id: DB_KEY_USER_SET + Date.now(),
      pluginStatus: false,
      shortcutEnabled: false,
      translationPlatform: 'glm',
      ocrPlatform: 'local',
      memoryFirmness: '正常',
      keys: {},
      ocrKeys: {},
      focusMode: { alwaysOnTop: true, opacity: 1.0, edgeStickEnabled: true, fontColor: '', fontSize: 20, explainFontSize: 11, backgroundImage: '', backgroundImageOpacity: 0.35 },
      mainWindowOpacity: 1.0,
      autoSpeak: false,
    }
  }

  // 合并设置（只合并非空值）
  if (settings.translationPlatform) userSet.translationPlatform = settings.translationPlatform
  if (settings.ocrPlatform) userSet.ocrPlatform = settings.ocrPlatform
  if (settings.aiProvider !== undefined) userSet.aiProvider = settings.aiProvider
  if (settings.aiModel !== undefined) userSet.aiModel = settings.aiModel
  if (settings.translationModel !== undefined) userSet.translationModel = settings.translationModel
  if (settings.ocrModel !== undefined) userSet.ocrModel = settings.ocrModel
  if (settings.memoryFirmness) userSet.memoryFirmness = settings.memoryFirmness as MemoryFirmnessType
  userSet.pluginStatus = settings.pluginStatus
  userSet.shortcutEnabled = settings.shortcutEnabled
  // 页内快捷键覆盖：旧端同步包缺省该字段时保留本地配置；携带时先清洗再覆盖，并刷新专注窗读取的 sr-shortcuts
  if (settings.shortcutBindings !== undefined) {
    const sanitized = sanitizeShortcutOverrides(settings.shortcutBindings)
    userSet.shortcutBindings = sanitized
    writeEffectiveShortcutBindings(sanitized)
  }
  // Electron 全局快捷键覆盖：旧端缺省保持本地值；携带时立即按恢复后的生效表重新注册
  if (settings.globalShortcutBindings !== undefined) {
    const sanitized = sanitizeGlobalShortcutOverrides(settings.globalShortcutBindings)
    userSet.globalShortcutBindings = sanitized
    if (typeof window !== 'undefined' && window.electronAPI?.setGlobalShortcut) {
      try {
        const applied = await window.electronAPI.setGlobalShortcut(mergeGlobalShortcutBindings(sanitized))
        if (!applied?.ok) {
          console.warn('[同步] 恢复的全局快捷键注册失败，主进程已回滚:', applied?.failed)
        }
      } catch (e) {
        console.warn('[同步] 应用恢复的全局快捷键失败:', e)
      }
    }
  }
  // 内置免费翻译额度开关：旧端缺省保持本地值；携带时写入 user-set（重载后回填生效）
  if (settings.builtinFreeTranslate !== undefined) userSet.builtinFreeTranslate = settings.builtinFreeTranslate
  // 显示类设置（旧端同步数据可能缺省，缺省保持本地值）
  if (settings.autoSpeak !== undefined) userSet.autoSpeak = settings.autoSpeak
  if (settings.eyeCare !== undefined) userSet.eyeCare = settings.eyeCare
  if (settings.mainWindowOpacity !== undefined) userSet.mainWindowOpacity = settings.mainWindowOpacity
  if (settings.uiZoom && typeof localStorage !== 'undefined') {
    localStorage.setItem('slowlyrecord-ui-zoom', String(settings.uiZoom))
  }

  // 合并 API 密钥：远端未配置的空条目（appkey 为空）不覆盖本地已配置的密钥，
  // 否则 A 设备存过空 key、B 设备拉取后自己配好的密钥会被静默清空。
  // 商店版：密钥只存本机，不接受远端同步来的密钥
  if (settings.keys && !isStoreLocalOnly()) {
    const mergedKeys = { ...userSet.keys }
    for (const [provider, remote] of Object.entries(settings.keys as Record<string, { appkey?: string; key?: string }>)) {
      if (remote && (remote.appkey ?? '').trim() !== '') {
        mergedKeys[provider] = remote as any
      }
    }
    userSet.keys = mergedKeys
  }
  if (settings.ocrKeys && !isStoreLocalOnly()) {
    const mergedOcrKeys = { ...userSet.ocrKeys }
    for (const [provider, remote] of Object.entries(settings.ocrKeys as Record<string, { appkey?: string; key?: string }>)) {
      if (remote && (remote.appkey ?? '').trim() !== '') {
        mergedOcrKeys[provider] = remote as any
      }
    }
    userSet.ocrKeys = mergedOcrKeys
  }
  if (settings.focusMode) {
    userSet.focusMode = { ...userSet.focusMode, ...settings.focusMode }
  }

  await addAndUpdateSetDb(userSet)
}

// ==================== 文本记忆还原 ====================

/**
 * 文本记忆按 _id 合并（与移动端 restore 的 merge 语义一致）：
 * 先按墓碑清理本地，再按 utime/updatedAt/ctime 选择较新版本；
 * 远端缺少的可选字段保留本地兜底，写入失败向上抛出
 */
async function restoreTextMemory(data: SyncTextMemory, tombstones: Record<string, number> = {}) {
  try {
    const db = getDbAdapter()
    const DOC_ID = 'slowlyrecord-textmemory-data'
    const existingDoc = db.get(DOC_ID) as any

    const mergeById = (localList: any[], remoteList: any[]): any[] => {
      // 先按墓碑清理本地已有条目，再按 _id 合并远端较新版本
      const local = filterByTombstones(Array.isArray(localList) ? localList : [], 'remote', tombstones)
      const merged = new Map<string, any>(local.filter((item: any) => item?._id).map((item: any) => [item._id, item]))
      const remoteFiltered = filterByTombstones(Array.isArray(remoteList) ? remoteList : [], 'remote', tombstones)
      const itemTime = (item: any) => item?.utime || item?.updatedAt || item?.ctime || 0
      for (const item of remoteFiltered) {
        if (!item?._id) continue
        const current = merged.get(item._id)
        if (!current) {
          merged.set(item._id, item)
          continue
        }
        if (itemTime(item) > itemTime(current)) {
          const { _rev, ...remoteClean } = item
          merged.set(item._id, {
            ...current,
            ...remoteClean,
            ...(current._rev ? { _rev: current._rev } : {}),
          })
        }
      }
      return Array.from(merged.values())
    }

    const doc: any = {
      _id: DOC_ID,
      type: 'textmemory',
      articles: mergeById(existingDoc?.articles, data.articles),
      notes: mergeById(existingDoc?.notes, data.notes),
      prompts: mergeById(existingDoc?.prompts, data.prompts),
      updatedAt: Date.now(),
    }

    // 合并学习进度：按条目 lastAccessTime 取新，旧备份无 progress 字段时跳过
    if (data.progress && typeof data.progress === 'object') {
      try {
        const KEY = 'slowlyrecord-textmemory-progress'
        let local: Record<string, any> = {}
        try { local = JSON.parse(localStorage.getItem(KEY) || '{}') } catch { local = {} }
        let changed = false
        for (const [k, remoteItem] of Object.entries(data.progress)) {
          if (!remoteItem || typeof remoteItem !== 'object') continue
          const localItem = local[k]
          if (!localItem || ((remoteItem.lastAccessTime || 0) > (localItem.lastAccessTime || 0))) {
            local[k] = remoteItem
            changed = true
          }
        }
        if (changed) localStorage.setItem(KEY, JSON.stringify(local))
      } catch (e) {
        log.w('合并学习进度失败', e)
      }
    }

    if (existingDoc?._rev) {
      doc._rev = existingDoc._rev
    }

    const result = await db.promises.put(doc)
    if (!isWriteOk(result, doc._id)) throw new Error(`同步文档写入失败: ${doc._id}`)
    log.i('文本记忆数据已还原')
  } catch (e) {
    log.e('还原文本记忆失败', e)
    throw e
  }
}

// ==================== 句子库还原 ====================

/** 句子库先按墓碑清理，再按 id 合并；updatedAt 较新的版本覆盖，新 id 追加 */
async function restoreSentences(data: SyncSentences, tombstones: Record<string, number> = {}) {
  try {
    const db = getDbAdapter()
    const existingDoc = db.get(SENTENCES_DOC_ID) as any
    const existingList: any[] = filterByTombstones(
      Array.isArray(existingDoc?.sentences) ? existingDoc.sentences : [],
      'remote',
      tombstones,
    )
    const mergedMap = new Map<string, any>(existingList.filter((s: any) => s?.id).map((s: any) => [s.id, s]))
    const remoteFiltered = filterByTombstones(data.sentences || [], 'remote', tombstones)
    for (const s of remoteFiltered) {
      if (!s?.id) continue
      const current = mergedMap.get(s.id)
      if (!current) {
        mergedMap.set(s.id, s)
      } else if ((s.updatedAt || 0) > (current.updatedAt || 0)) {
        mergedMap.set(s.id, { ...current, ...s })
      }
    }
    const merged = Array.from(mergedMap.values())

    const doc: any = {
      _id: SENTENCES_DOC_ID,
      type: 'sentences',
      sentences: merged,
      updatedAt: Date.now(),
    }
    if (existingDoc?._rev) {
      doc._rev = existingDoc._rev
    }
    const result = await db.promises.put(doc)
    if (!isWriteOk(result, doc._id)) throw new Error(`同步文档写入失败: ${doc._id}`)
    log.i('句子库数据已还原')
  } catch (e) {
    log.e('还原句子库失败', e)
    throw e
  }
}

// ==================== 数字记忆还原 ====================

/**
 * 数字记忆条目时间戳：取 updatedAt / learnDate 较新者
 * （entries 有 updatedAt + learnDate，notes 有 updatedAt）
 */
function numberItemTime(item: any): number {
  return Math.max(item?.updatedAt || 0, item?.learnDate || 0)
}

function isWriteOk(result: any, id: string): boolean {
  if (!result) return false
  if (result.error === true || result.ok === false) return false
  if (result.ok === true) return true
  return result.id === id && result.error !== true
}

/**
 * 批量写入文档列表（每批 200 条），失败时逐条降级；
 * 任何一条真实失败都会抛错，禁止“返回成功但数据未写入”。
 */
async function bulkWriteDocs(db: ReturnType<typeof getDbAdapter>, docs: any[], label = '同步数据') {
  const BATCH_SIZE = 200
  for (let i = 0; i < docs.length; i += BATCH_SIZE) {
    const batch = docs.slice(i, i + BATCH_SIZE)
    let results: any[] | null = null
    try {
      results = await db.promises.bulkDocs(batch)
    } catch {
      results = null
    }

    if (results) {
      const resultById = new Map(results.map((result: any) => [result?.id, result]))
      const failedIds = batch
        .map((item) => item._id)
        .filter((id) => !isWriteOk(resultById.get(id), id))
      if (failedIds.length > 0) {
        throw new Error(`${label}批量写入失败: ${failedIds.join(', ')}`)
      }
      continue
    }

    const failedIds: string[] = []
    for (const item of batch) {
      try {
        const result = await db.promises.put(item)
        if (!isWriteOk(result, item._id)) failedIds.push(item._id)
      } catch {
        failedIds.push(item._id)
      }
    }
    if (failedIds.length > 0) {
      throw new Error(`${label}逐条写入失败: ${failedIds.join(', ')}`)
    }
  }
}

/** 删除本地已命中墓碑的文档，返回仍保留的本地文档 */
async function pruneLocalTombstonedDocs(
  db: ReturnType<typeof getDbAdapter>,
  prefix: string,
  tombstones: Record<string, number>,
  typeFilter: (doc: any) => boolean = () => true,
  label = '同步文档',
): Promise<any[]> {
  const localDocs = db.allDocs(prefix).filter(typeFilter)
  if (!tombstones || Object.keys(tombstones).length === 0) return localDocs
  const kept = filterByTombstones(localDocs, 'remote', tombstones)
  const keptIds = new Set(kept.map((doc: any) => doc._id))
  const failedIds: string[] = []
  for (const doc of localDocs) {
    if (keptIds.has(doc._id)) continue
    try {
      const result = await db.promises.remove({ _id: doc._id, _rev: doc._rev })
      if (!isWriteOk(result, doc._id)) failedIds.push(doc._id)
    } catch {
      failedIds.push(doc._id)
    }
  }
  if (failedIds.length > 0) throw new Error(`${label}删除墓碑失败: ${failedIds.join(', ')}`)
  return kept
}

/** 覆盖本地已有文档时保留本地 _rev；远端新增文档剥离远端 _rev */
function localizeRemoteDoc(remote: any, local: any | undefined): any {
  const { _rev, ...clean } = remote || {}
  return local?._rev ? { ...clean, _rev: local._rev } : clean
}

/**
 * 数字记忆还原：条目级时间合并（对齐 restoreTextMemory 的 mergeById 语义）。
 *
 * 与旧实现的差异：
 * - 剥离远端 _rev：远端 _id 命中本地已有文档时改用本地 _rev 写入
 *   （避免 uTools 下 conflict 静默跳过、IndexedDB 下被旧 rev 覆盖）；
 *   远端新增文档不带 _rev，由适配器分配新 rev
 * - entries/notes：按条目时间（updatedAt/learnDate 较新者）仲裁，远端较新才覆盖
 * - prompts/trainingResults：无 updatedAt/learnDate 字段（仅 createdAt，视为不可变历史），
 *   本地优先不覆盖，远端新增条目才追加
 * - associations（number → 图片映射）：按 number 键合并，两侧都有时
 *   以「远端导出时间 vs 本地训练文档 updatedAt」判断新旧，远端较新才覆盖
 */
async function restoreNumberMemoryData(data: SyncNumberMemory, tombstones: Record<string, number> = {}, remoteExportedAt = 0) {
  const db = getDbAdapter()
  const prefix = DB_KEY_NUMBER_MEMORY

  // 本地现有文档（先应用删除墓碑，再按 _id 合并）
  const localEntries = await pruneLocalTombstonedDocs(
    db, prefix + 'entry_', tombstones, (d: any) => d.type === 'number_memory_entry', '数字条目',
  )
  const localNotes = await pruneLocalTombstonedDocs(
    db, prefix + 'note_', tombstones, (d: any) => d.type === 'number_memory_note', '数字笔记',
  )
  const localPrompts = await pruneLocalTombstonedDocs(
    db, prefix + 'prompt_', tombstones, (d: any) => d.type === 'number_memory_prompt', '数字提示词',
  )
  const localResults = await pruneLocalTombstonedDocs(
    db, prefix + 'result_', tombstones, (d: any) => d.type === 'number_memory_result', '数字训练结果',
  )
  const existingTraining = db.allDocs(prefix).find((d: any) => d.type === 'number_memory_training') as any
  const allLocalTrainingDocs = db.allDocs(prefix).filter((d: any) => d.type === 'number_memory_training' && !d._deleted) as any[]

  // 按条目时间合并：远端较新才覆盖本地，覆盖时保留本地 _rev。
  // 只返回需要写入的文档（远端新增 + 远端较新的覆盖），本地未变文档不回写
  const mergeByTime = (localList: any[], remoteList: any[], timeOf: (item: any) => number): any[] => {
    const localMap = new Map(localList.map(d => [d._id, d]))
    const toWrite: any[] = []
    for (const remote of Array.isArray(remoteList) ? remoteList : []) {
      if (!remote?._id) continue
      const local = localMap.get(remote._id)
      if (!local) {
        // 远端新增：剥离远端 _rev，让适配器分配新 rev
        const { _rev, ...remoteClean } = remote
        toWrite.push(remoteClean)
        localMap.set(remote._id, remoteClean)
      } else if (timeOf(remote) > timeOf(local)) {
        const { _rev, ...remoteClean } = remote
        const doc: any = { ...remoteClean }
        if (local._rev) doc._rev = local._rev
        toWrite.push(doc)
      }
    }
    return toWrite
  }

  // 本地优先合并：远端新增才追加（已有 _id 保留本地版本，不回写）
  const mergeLocalFirst = (localList: any[], remoteList: any[]): any[] => {
    const localIds = new Set(localList.map(d => d._id))
    const toWrite: any[] = []
    for (const remote of Array.isArray(remoteList) ? remoteList : []) {
      if (!remote?._id || localIds.has(remote._id)) continue
      const { _rev, ...remoteClean } = remote
      toWrite.push(remoteClean)
      localIds.add(remote._id)
    }
    return toWrite
  }

  // entries/notes 远端先过墓碑过滤，再按条目时间合并（仅写回变更文档）
  const entriesToWrite = mergeByTime(localEntries, filterByTombstones(data.entries || [], 'remote', tombstones), numberItemTime)
  const notesToWrite = mergeByTime(localNotes, filterByTombstones(data.notes || [], 'remote', tombstones), numberItemTime)
  // 提示词有 updatedAt 时按更新时间合并（旧数据无 updatedAt 时 timeOf 为 0，保持本地优先）
  const promptsToWrite = mergeByTime(localPrompts, filterByTombstones(data.prompts || [], 'remote', tombstones), (item) => item?.updatedAt || 0)
  const resultsToWrite = mergeLocalFirst(localResults, data.trainingResults || [])

  // associations 墓碑过滤：仅当「删除时间 >= 关联最后修改时间」才剔除；
  // 删除后又重新设置/修改过的桩（updatedAt 更晚）不会被旧墓碑误删。
  const isAssocTombstoned = (a: any) => {
    if (a?.number === undefined || a?.number === null || a?.number === '') return true
    const deletedAt = tombstones[a.number]
    return deletedAt !== undefined && deletedAt >= 0 && deletedAt >= (a.updatedAt || 0)
  }
  const remoteAssocs = (data.associations || []).filter((a: any) => !isAssocTombstoned(a))

  // 合并本地所有训练文档的关联（按 number 去重），避免只读首份文档丢桩
  const localRawAssocs: any[] = []
  const seenLocalNumbers = new Set<string>()
  for (const doc of (allLocalTrainingDocs.length ? allLocalTrainingDocs : (existingTraining ? [existingTraining] : []))) {
    for (const a of doc?.associations || []) {
      if (!a || a.number === undefined || seenLocalNumbers.has(String(a.number))) continue
      seenLocalNumbers.add(String(a.number))
      localRawAssocs.push(a)
    }
  }
  const localAssocs: any[] = localRawAssocs.filter((a: any) => !isAssocTombstoned(a))
  const localAssocMap = new Map(localAssocs.map((a: any) => [a.number, a]))
  const remoteIsNewer = !existingTraining || (remoteExportedAt || 0) >= (existingTraining.updatedAt || 0)
  const mergedAssocs = [...localAssocs]
  for (const remote of remoteAssocs) {
    if (remote?.number === undefined || remote?.number === null || remote?.number === '') continue
    if (!localAssocMap.has(remote.number)) {
      mergedAssocs.push(remote)
      localAssocMap.set(remote.number, remote)
    } else {
      // 任一侧带单桩 updatedAt 时按单桩时间仲裁（避免本地改晚的单个桩被远端旧桩覆盖）；
      // 双方都无单桩时间字段的旧数据回退到原有「远端导出时间 vs 文档 updatedAt」规则
      const localAssoc = localAssocMap.get(remote.number)
      const localAssocTime = localAssoc?.updatedAt || 0
      const remoteAssocTime = remote.updatedAt || 0
      const shouldOverwrite = (localAssocTime > 0 || remoteAssocTime > 0)
        ? remoteAssocTime > localAssocTime
        : remoteIsNewer
      if (shouldOverwrite) {
        const index = mergedAssocs.findIndex((a: any) => a.number === remote.number)
        mergedAssocs[index] = remote
        localAssocMap.set(remote.number, remote)
      }
    }
  }

  // 回写训练文档（保留本地 _rev）。商店版：远端带过来的内联图片落本机存储，文档只留引用
  const storedAssocs = await externalizeMappingImages(mergedAssocs, 'number', (a: any) => a.number)
  let trainingResult: any = null
  if (existingTraining?._id) {
    trainingResult = await db.promises.put({
      ...existingTraining,
      associations: storedAssocs,
      updatedAt: Date.now(),
    })
  } else if (mergedAssocs.length > 0) {
    const now = Date.now()
    trainingResult = await db.promises.put({
      _id: prefix + 'training_' + now,
      type: 'number_memory_training',
      associations: storedAssocs,
      createdAt: now,
      updatedAt: now,
    })
  }
  if (trainingResult && !isWriteOk(trainingResult, trainingResult.id)) {
    throw new Error(`数字训练文档写入失败: ${trainingResult.id}`)
  }

  await bulkWriteDocs(db, entriesToWrite)
  await bulkWriteDocs(db, notesToWrite)
  await bulkWriteDocs(db, promptsToWrite)
  await bulkWriteDocs(db, resultsToWrite)

  log.i('数字记忆数据已还原')
}

// ==================== 快捷键记忆还原 ====================

async function restoreShortcutMemoryData(
  data: SyncShortcutMemory,
  tombstones: Record<string, number> = {},
) {
  const db = getDbAdapter()

  // 批量收集所有需要写入的条目
  const bulkItems: any[] = []
  if (data.customCategories?.length) bulkItems.push(...data.customCategories)
  if (data.trainingRecords?.length) bulkItems.push(...data.trainingRecords)
  if (data.learningProgress?.length) {
    const items = Array.isArray(data.learningProgress) ? data.learningProgress : [data.learningProgress]
    bulkItems.push(...items)
  }

  const localDocs = await pruneLocalTombstonedDocs(
    db, DB_KEY_SHORTCUT_MEMORY, tombstones, () => true, '快捷键记忆',
  )
  const localById = new Map(localDocs.map((doc: any) => [doc._id, doc]))
  const itemTime = (item: any) => item?.updatedAt || item?.learnDate || item?.createdAt || 0
  const remoteItems = filterByTombstones(bulkItems, 'remote', tombstones)
    .filter((item: any) => {
      const local = localById.get(item?._id)
      return !local || itemTime(item) >= itemTime(local)
    })

  if (remoteItems.length > 0) {
    const docs = remoteItems.map((item) => localizeRemoteDoc(item, localById.get(item._id)))
    await bulkWriteDocs(db, docs, '快捷键记忆')
  }

  log.i('快捷键记忆数据已还原')
}

async function restoreLetterMemoryData(data: SyncLetterMemory, tombstones: Record<string, number> = {}) {
  const db = getDbAdapter()
  const prefix = DB_KEY_LETTER_MEMORY

  // 还原训练文档（包含 associations）
  if (data.associations?.length) {
    const existingTraining = db.allDocs(prefix).find((d: any) => d.type === 'letter_memory_training') as any
    if (existingTraining) {
      const existingMap = new Map((existingTraining.associations || []).map((a: any) => [a.letter, a]))
      for (const assoc of data.associations) {
        existingMap.set(assoc.letter, assoc)
      }
      existingTraining.associations = Array.from(existingMap.values())
      existingTraining.updatedAt = Date.now()
      // 商店版：远端带过来的内联图片落本机存储，文档只留引用
      existingTraining.associations = await externalizeMappingImages(existingTraining.associations, 'letter', (a: any) => a.letter)
      const result = await db.promises.put(existingTraining)
      if (!isWriteOk(result, existingTraining._id)) throw new Error(`保存字母训练文档失败: ${result?.message || ''}`)
    } else {
      const now = Date.now()
      const doc = {
        _id: prefix + 'training_' + now,
        type: 'letter_memory_training',
        associations: await externalizeMappingImages(cloneDeep(data.associations), 'letter', (a: any) => a.letter),
        createdAt: now,
        updatedAt: now,
      }
      const result = await db.promises.put(doc)
      if (!isWriteOk(result, doc._id)) throw new Error(`创建字母训练文档失败: ${result?.message || ''}`)
    }
  }

  // 批量还原训练结果
  const localResults = await pruneLocalTombstonedDocs(
    db, prefix + 'result_', tombstones, (d: any) => d.type === 'letter_memory_result', '字母训练结果',
  )
  const remoteResults = filterByTombstones(data.trainingResults || [], 'remote', tombstones)
  const localById = new Map(localResults.map((doc: any) => [doc._id, doc]))
  if (remoteResults.length > 0) {
    const docs = remoteResults.map((item: any) => localizeRemoteDoc(item, localById.get(item._id)))
    await bulkWriteDocs(db, docs, '字母训练结果')
  }

  log.i('字母映射数据已还原')
}

// ==================== 知识库还原 ====================

/**
 * 还原知识库数据：并入已导入清单 + 按包合并条目进度
 * 进度条目按 learnDate 较新者保留（双向 merge，不丢本地进度）
 */
async function restoreKnowledgeMemoryData(data: SyncKnowledgeMemory) {
  const importedIds = new Set<string>([...getImportedIds(), ...(data.importedIds || [])])
  for (const packId of importedIds) {
    if (!await addImportedId(packId)) throw new Error(`保存知识包导入清单失败: ${packId}`)
  }

  for (const [packId, items] of Object.entries(data.packs || {})) {
    if (!items || typeof items !== 'object') continue
    const doc = getKnowledgeProgressDoc(packId)
    const merged: Record<string, KnowledgeItemProgress> = { ...doc.items }
    for (const [itemId, progress] of Object.entries(items)) {
      const local = merged[itemId]
      if (!local || (progress?.learnDate || 0) > (local.learnDate || 0)) {
        merged[itemId] = progress
      }
    }
    doc.items = merged
    if (!await saveKnowledgeProgressDoc(doc)) throw new Error(`保存知识包进度失败: ${packId}`)
  }

  log.i('知识库数据已还原')
}

// ==================== 音标进度还原 ====================

/**
 * 还原音标学习进度：逐项按 learnDate 较新者保留
 */
async function restorePhoneticMemoryData(data: SyncPhoneticMemory) {
  const doc = getPhoneticProgressDoc()

  const phonemes: Record<string, PhonemeProgress> = { ...doc.phonemes }
  for (const [ipa, progress] of Object.entries(data.phonemes || {})) {
    const local = phonemes[ipa]
    if (!local || (progress?.learnDate || 0) > (local.learnDate || 0)) {
      phonemes[ipa] = progress
    }
  }

  const pairs: Record<string, MinimalPairProgress> = { ...doc.pairs }
  for (const [key, progress] of Object.entries(data.pairs || {})) {
    const local = pairs[key]
    if (!local || (progress?.learnDate || 0) > (local.learnDate || 0)) {
      pairs[key] = progress
    }
  }

  doc.phonemes = phonemes
  doc.pairs = pairs
  if (!await savePhoneticProgressDoc(doc)) throw new Error('音标学习进度写入失败')
  log.i('音标学习进度已还原')
}
