/**
 * 多端同步类型定义
 *
 * 统一的同步数据格式，包含所有需要跨设备同步的用户数据。
 * 服务器同步是临时的，不保留用户身份信息，仅用随机 code 标识。
 */

import type { Word } from './words'
import type { TextArticle, TextNote, TextPrompt } from './text-memory'
import type { NumberMemoryEntry, NumberMemoryNote, NumberMemoryPrompt, NumberImageAssociation, TrainingResult } from './number-memory'
import type { LetterImageAssociation, LetterTrainingResult } from './letter-memory'
import type { KnowledgeItemProgress } from './knowledge-memory'
import type { PhonemeProgress, MinimalPairProgress } from './phonetic-memory'
import type { Palace, PegItem } from './memory-palace'
import type { Sentence } from './sentences'

/** 同步数据版本号，用于兼容性检查 */
export const SYNC_VERSION = 1

/** 同步数据格式：JSON 或 二进制 */
export type SyncFormat = 'json' | 'binary'

/** 单个词库的同步数据 */
export interface SyncWordBank {
  id: string
  name: string
  words: Word[]
  createdAt: number
  updatedAt: number
  isDefault?: boolean
  /** 词库语言，缺省视为 'en'；旧端收到会忽略 */
  language?: import('@/utils/language/types').LanguageCode
}

/** 用户设置的同步数据 */
export interface SyncUserSettings {
  pluginStatus: boolean
  shortcutEnabled: boolean
  translationPlatform: string
  ocrPlatform: string
  /** AI 助手独立选择；空串表示未选择，不表示使用 uTools AI */
  aiProvider?: string
  aiModel?: string
  /** 翻译与 OCR 各自当前 provider 选择的模型 ID；空串表示未选择，不自动回退默认模型 */
  translationModel?: string
  ocrModel?: string
  memoryFirmness: string
  keys: Record<string, { appkey: string; key: string }>
  ocrKeys: Record<string, { appkey: string; key: string }>
  focusMode: {
    alwaysOnTop: boolean
    opacity: number
    edgeStickEnabled: boolean
    fontColor?: string
    fontSize?: number
    explainFontSize?: number
    backgroundImage?: string
    backgroundImageOpacity?: number
    backgroundImageBlur?: number
  }
  /** 以下为显示类设置，后补字段（旧端同步数据可能缺省） */
  autoSpeak?: boolean
  eyeCare?: boolean
  mainWindowOpacity?: number
  /** 界面字号档位（localStorage 持久化，随配置一并同步） */
  uiZoom?: number
  /** 页内快捷键用户覆盖表（'' 表示禁用该项，未列出的动作用默认键位）；可选，旧端收到忽略、旧包缺省保持本地值 */
  shortcutBindings?: Record<string, string>
  /** Electron 应用级全局快捷键覆盖表（'' 表示停用该项）；可选，无全局能力的端收到忽略 */
  globalShortcutBindings?: Record<string, string>
  /** 内置免费翻译额度显式开关；可选，旧端缺省保持本地值 */
  builtinFreeTranslate?: boolean
}

/** 文本记忆同步数据 */
export interface SyncTextMemory {
  articles: TextArticle[]
  notes: TextNote[]
  prompts: TextPrompt[]
  /** 学习进度（键 = articleId_exerciseType，含 lastAccessTime）；可选，旧版本备份无此字段 */
  progress?: Record<string, Record<string, any>>
}

/** 数字记忆同步数据 */
export interface SyncNumberMemory {
  entries: NumberMemoryEntry[]
  notes: NumberMemoryNote[]
  prompts: NumberMemoryPrompt[]
  associations: NumberImageAssociation[]
  trainingResults: TrainingResult[]
}

/** 快捷键记忆同步数据 */
export interface SyncShortcutMemory {
  customCategories: any[]
  trainingRecords: any[]
  learningProgress: any
}

/** 字母映射同步数据 */
export interface SyncLetterMemory {
  associations: LetterImageAssociation[]
  trainingResults: LetterTrainingResult[]
}

/** 通用知识包同步数据（已导入清单 + 每包条目进度） */
export interface SyncKnowledgeMemory {
  /** 已导入的知识包 id 列表 */
  importedIds: string[]
  /** packId → items(itemId → 进度) */
  packs: Record<string, Record<string, KnowledgeItemProgress>>
}

/** 音标学习进度同步数据 */
export interface SyncPhoneticMemory {
  /** 按 IPA 索引的音素进度 */
  phonemes: Record<string, PhonemeProgress>
  /** 按 pairKey 索引的对子进度 */
  pairs: Record<string, MinimalPairProgress>
}

/** 每日打卡同步数据（与移动端 signin_records 一致） */
export interface SyncSignin {
  /** 已打卡日期列表（YYYY-MM-DD，本地时区），合并时取并集 */
  dates: string[]
}

/**
 * 记忆宫殿同步数据
 * 宫殿结构（桩列表）与每宫殿的桩挂载（含过一遍 SRS 进度）分开存放；
 * 图片为 dataURL，收集时超大图会被剔除（见 memory-palace-db 的体积守卫）
 */
export interface SyncMemoryPalace {
  palaces: Palace[]
  /** palaceId → 该宫殿的桩挂载列表 */
  pegs: Record<string, PegItem[]>
}

/** 完整的同步数据包 */
import type { WordBookBook, WordBookChapter, WordBookPage } from './word-book'

/** 词集（书 / 章 / 页）；可选版本号用于未来格式保护 */
export interface SyncWordBook {
  schemaVersion?: number
  books: WordBookBook[]
  chapters: WordBookChapter[]
  pages: WordBookPage[]
}

export interface SyncData {
  /** 数据格式版本 */
  version: typeof SYNC_VERSION
  /** 导出时间戳 */
  exportedAt: number
  /** 导出平台标识 */
  platform: string
  /** 词库数据 */
  wordBanks: SyncWordBank[]
  /** 当前词库 ID */
  currentWordBankId: string
  /** 用户设置 */
  userSettings: SyncUserSettings | null
  /** 文本记忆 */
  textMemory: SyncTextMemory | null
  /** 数字记忆 */
  numberMemory: SyncNumberMemory | null
  /** 快捷键记忆 */
  shortcutMemory: SyncShortcutMemory | null
  /** 字母映射 */
  letterMemory: SyncLetterMemory | null
  /** 通用知识包（可选：旧版客户端忽略此字段） */
  knowledgeMemory?: SyncKnowledgeMemory | null
  /** 音标学习进度（可选：旧版客户端忽略此字段） */
  phoneticMemory?: SyncPhoneticMemory | null
  /** 每日打卡记录（可选：旧版客户端忽略此字段） */
  signin?: SyncSignin | null
  /** 记忆宫殿（可选：旧版客户端忽略此字段） */
  memoryPalace?: SyncMemoryPalace | null
  /** 句子库（可选：旧版客户端忽略此字段） */
  sentences?: SyncSentences | null
  /** 词图闯关（可选：旧版客户端忽略此字段） */
  wordBook?: SyncWordBook | null
  /** 删除墓碑表 id → deletedAt（可选：旧版客户端忽略此字段；restore 端合并取较大 deletedAt） */
  tombstones?: Record<string, number>
}

/** 句子库同步数据（整库列表，合并按 id 去重） */
export interface SyncSentences {
  sentences: Sentence[]
}

/** 服务器同步状态 */
export type SyncStatus = 'idle' | 'uploading' | 'downloading' | 'error'

/** 服务器同步结果 */
export interface SyncServerResult {
  success: boolean
  code?: string
  error?: string
  data?: SyncData
  /** 数据未变更，跳过了上传 */
  skipped?: boolean
}

/** 同步冲突策略 */
export type ConflictStrategy = 'merge' | 'local-first' | 'remote-first' | 'skip'
