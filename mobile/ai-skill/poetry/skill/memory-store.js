/**
 * 微信原生 AI Skill 的只读本地存储适配。
 *
 * 兼容 MiniProgramDbAdapter 的 wire format：
 * - 普通对象 / JSON 字符串
 * - _chunks + _chunkKeys 分片（拼接后 JSON.parse）
 * 全程只读，不写入、不删除、不清理分片、不修改 _rev。
 */
'use strict'

const KEY = {
  textMemory: 'slowlyrecord-textmemory-data',
  palaces: 'slowlyrecord_memory_palace_palaces',
  pegsPrefix: 'slowlyrecord_memory_palace_pegs_',
  numberMemory: 'slowlyrecord_numbermemory-data',
  legacyNumberMemory: 'slowlyrecord-numbermemory-data',
  bankList: 'mobile_wordbanks',
  currentBank: 'mobile_current_bank',
  bankWordsPrefix: 'slowlyrecord_bank_',
  bankWordsSuffix: '_words',
  translationPlatform: 'slowly_translation_platform',
  aiPreferredProvider: 'slowly_ai_preferred_provider',
  translationKeys: 'slowly_translation_keys',
  aiEnabled: 'slowlyrecord_ai_assistant_enabled',
  letterMemory: 'slowlyrecord_letter-memory-data',
}

class StorageReadError extends Error {
  constructor(message) {
    super(message)
    this.name = 'StorageReadError'
    this.code = 'STORAGE_WRITE_FAILED'
  }
}

function getWx() {
  const api = typeof wx !== 'undefined' ? wx : globalThis && globalThis.wx
  if (!api || typeof api.getStorageSync !== 'function') {
    throw new StorageReadError('本地存储不可用')
  }
  return api
}

function parseMaybeString(value) {
  if (typeof value !== 'string') return value
  const text = value.trim()
  if (!text) return null
  try {
    return JSON.parse(text)
  } catch {
    return value
  }
}

/** 读取单个 storage key，分片文档会按 _chunkKeys 顺序重组 */
function readKey(key) {
  const api = getWx()
  let raw
  try {
    raw = api.getStorageSync(key)
  } catch {
    throw new StorageReadError('读取本地数据失败')
  }
  if (raw === '' || raw === undefined || raw === null) return null
  raw = parseMaybeString(raw)
  if (raw && typeof raw === 'object' && (raw._chunks !== undefined || raw._chunkKeys !== undefined)) {
    if (!Array.isArray(raw._chunkKeys) || raw._chunkKeys.length !== raw._chunks) {
      throw new StorageReadError('本地数据分片元数据不一致')
    }
    let full = ''
    for (const chunkKey of raw._chunkKeys) {
      let chunk
      try {
        chunk = api.getStorageSync(chunkKey)
      } catch {
        throw new StorageReadError('读取本地数据分片失败')
      }
      if (chunk === undefined || chunk === null) {
        throw new StorageReadError('本地数据分片缺失')
      }
      full += String(chunk)
    }
    try {
      return JSON.parse(full)
    } catch {
      throw new StorageReadError('本地数据分片解析失败')
    }
  }
  return raw
}

function readAiEnabled() {
  try {
    const value = readKey(KEY.aiEnabled)
    return value === true || value === 1 || value === '1' || value === 'true'
  } catch {
    return false
  }
}

function readTextMemory() {
  const doc = readKey(KEY.textMemory)
  return {
    articles: Array.isArray(doc && doc.articles) ? doc.articles : [],
  }
}

function readPalaces() {
  const doc = readKey(KEY.palaces)
  return Array.isArray(doc && doc.palaces) ? doc.palaces : []
}

function readPalacePegs(palaceId) {
  const doc = readKey(KEY.pegsPrefix + palaceId)
  return Array.isArray(doc && doc.items) ? doc.items : []
}

function readNumberMemory() {
  let doc = readKey(KEY.numberMemory)
  if (!doc) doc = readKey(KEY.legacyNumberMemory)
  const data = doc && typeof doc.data === 'object' && doc.data ? doc.data : doc
  return {
    associations: Array.isArray(data && data.associations) ? data.associations : [],
    entries: Array.isArray(data && data.entries) ? data.entries : [],
  }
}

function readBankList() {
  const list = readKey(KEY.bankList)
  return Array.isArray(list) ? list : []
}

function readCurrentBankId() {
  const list = readBankList()
  let saved = readKey(KEY.currentBank)
  if (saved && typeof saved === 'object') saved = saved.id || saved.bankId
  const id = typeof saved === 'string' ? saved : ''
  if (id && (list.length === 0 || list.some(bank => bank && bank.id === id))) return id
  return list[0] && list[0].id ? String(list[0].id) : 'default'
}

function readBankWords(bankId) {
  const doc = readKey(KEY.bankWordsPrefix + bankId + KEY.bankWordsSuffix)
  if (Array.isArray(doc)) return doc
  return Array.isArray(doc && doc.data) ? doc.data : []
}

function isStringOrEmpty(value) {
  return typeof value === 'string' ? value : ''
}

function readTranslationConfig() {
  const platform = readKey(KEY.translationPlatform)
  const keys = readKey(KEY.translationKeys)
  return {
    platform: isStringOrEmpty(readKey(KEY.aiPreferredProvider)) || (typeof platform === 'string' ? platform : ''),
    keys: keys && typeof keys === 'object' ? keys : {},
  }
}

function readLetterMappings() {
  const doc = readKey(KEY.letterMemory)
  const letters = doc && doc.data && typeof doc.data === 'object'
    ? doc.data.letters
    : doc && doc.letters && typeof doc.letters === 'object' ? doc.letters : {}
  return letters && typeof letters === 'object' ? letters : {}
}

const DEFAULT_INTERVALS = [1, 5, 30, 360, 720, 1440, 2880, 5760, 10080, 21600, 43200, 129600, 259200, 518400]

function isPracticeDueAt(nextReview, now) {
  return !nextReview || Number(nextReview) <= now
}

function isPegDueAt(peg, now) {
  if (!peg || !peg.learnDate) return true
  const level = Math.min(12, Math.max(0, Math.floor(Number(peg.level) || 0)))
  const minutes = DEFAULT_INTERVALS[level] || DEFAULT_INTERVALS[0]
  return now - Number(peg.learnDate) >= minutes * 60 * 1000
}

function readTodayTaskCounts(now = Date.now()) {
  const bankId = readCurrentBankId()
  const words = readBankWords(bankId)
  const wordCount = words.filter(word => word && !word.remembered && ((word.nextReviewTime === undefined || word.nextReviewTime <= now) || word.needsReview === true)).length

  const articles = readTextMemory().articles
  const textCount = articles.filter(article => article && isPracticeDueAt(article.nextReview, now)).length

  const numberEntries = readNumberMemory().entries
  const numberCount = numberEntries.filter(entry => entry && isPracticeDueAt(entry.nextReview, now)).length

  const letterMap = readLetterMappings()
  const letterCount = Object.keys(letterMap).filter(key => {
    const entry = letterMap[key]
    return entry && typeof entry === 'object' && isPracticeDueAt(entry.nextReview, now)
  }).length

  let palaceCount = 0
  for (const palace of readPalaces()) {
    if (!palace || !palace._id) continue
    palaceCount += readPalacePegs(palace._id).filter(peg => isPegDueAt(peg, now)).length
  }

  const counts = { words: wordCount, text: textCount, number: numberCount, letter: letterCount, palace: palaceCount }
  return { counts, total: Object.values(counts).reduce((sum, value) => sum + value, 0) }
}

module.exports = {
  KEY,
  StorageReadError,
  readKey,
  readAiEnabled,
  readTextMemory,
  readPalaces,
  readPalacePegs,
  readNumberMemory,
  readBankList,
  readCurrentBankId,
  readBankWords,
  readTranslationConfig,
  readLetterMappings,
  readTodayTaskCounts,
}
