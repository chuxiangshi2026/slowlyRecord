/**
 * 词库管理工具
 * 使用适配器数据库存储多词库数据
 * 采用分文档+分片存储策略避免 1MB 限制
 */
import type { Word } from '@/types/words';
import type { LanguageCode } from '@/utils/language/types';
import { v4 as uuidv4 } from 'uuid';
import cloneDeep from 'lodash.clonedeep';
import {getDbAdapter} from '@/adapters/db';
import {normalizeItemText} from '@/utils/text-utils';
import {recordTombstone} from '@/utils/sync-tombstone';
import { isRemoteWordbank } from '@/constants/wordbank-delivery';
import { downloadRemoteWordbank, getRemoteCatalogItem, REMOTE_CONTENT_CATALOG } from './remote-content-loader';

// 词库数据结构
export interface WordBank {
  id: string;           // 词库唯一标识
  name: string;         // 词库名称
  words: Word[];        // 单词列表
  createdAt: number;    // 创建时间
  updatedAt: number;    // 更新时间
  isDefault?: boolean;  // 是否为默认词库
  language?: LanguageCode; // 词库语言，缺省视为 'en'（旧数据无需迁移）
}

// 词库元数据文档结构（存储词库列表，不包含单词）
interface WordBankMetaDoc {
  _id: string;
  _rev?: string;
  type: 'wordbank-meta';
  banks: Omit<WordBank, 'words'>[];  // 词库列表（不包含单词数据）
  updatedAt: number;
}

/** 词库 → 元数据（新增字段时只需改这里） */
function toBankMeta(b: WordBank): Omit<WordBank, 'words'> {
  return {
    id: b.id,
    name: b.name,
    createdAt: b.createdAt,
    updatedAt: b.updatedAt,
    isDefault: b.isDefault,
    language: b.language,
  };
}

// 词库数据分片文档结构
interface WordBankChunkDoc {
  _id: string;
  _rev?: string;
  type: 'wordbank-chunk';
  bankId: string;
  chunkIndex: number;   // 分片索引
  /** 完整代次的分片总数；旧版无 generation 的分片仅用于迁移兼容。 */
  totalChunks: number;
  /** 同一次完整写入的代次 ID；清单只切换到一个完整代次。 */
  generation?: string;
  words: Word[];        // 该分片的单词数据
  updatedAt: number;
}

interface WordBankManifestDoc {
  _id: string;
  _rev?: string;
  type: 'wordbank-manifest';
  bankId: string;
  activeGeneration: string;
  totalChunks: number;
  previousGeneration?: string;
  previousTotalChunks?: number;
  updatedAt: number;
}

// 存储键名前缀
const WORDBANK_META_ID = 'slowly-record-wordbank-meta-v2';
const WORDBANK_CHUNK_PREFIX = 'slowly-record-wordbank-chunk-v2:';
const CURRENT_WORDBANK_KEY = 'slowly-record-current-wordbank';

// 迁移检查缓存标志：一旦检查过就不再重复检查
let _migrationChecked = false;

// 旧版存储键名（用于数据迁移）
const OLD_WORDBANK_DOC_ID = 'wordbank_data';

// 最早期 per-word 文档前缀（每个单词一个文档）
const LEGACY_WORDS_PREFIX = 'words-list';

// 每个分片的最大单词数（估算约 500-800KB）
const MAX_WORDS_PER_CHUNK = 300;

/**
 * 获取词库分片文档ID
 */
function getWordBankChunkId(bankId: string, chunkIndex: number, generation?: string): string {
  return generation
    ? `${WORDBANK_CHUNK_PREFIX}${bankId}:g:${generation}:${chunkIndex}`
    : `${WORDBANK_CHUNK_PREFIX}${bankId}:${chunkIndex}`;
}

function getWordBankManifestId(bankId: string): string {
  return `${WORDBANK_CHUNK_PREFIX}${bankId}:manifest`;
}

/**
 * 从数据库获取词库元数据文档
 */
function getWordBankMetaDoc(): WordBankMetaDoc | null {
  try {
    const db = getDbAdapter();
    const doc = db.get(WORDBANK_META_ID) as WordBankMetaDoc | null;
    return doc;
  } catch (e) {
    console.error('获取词库元数据失败:', e);
    return null;
  }
}

/**
 * 保存词库元数据文档到数据库
 */
async function saveWordBankMetaDoc(banks: Omit<WordBank, 'words'>[]): Promise<boolean> {
  try {
    const db = getDbAdapter();
    const existingDoc = getWordBankMetaDoc();
    const doc: WordBankMetaDoc = {
      _id: WORDBANK_META_ID,
      type: 'wordbank-meta',
      banks: cloneDeep(banks),
      updatedAt: Date.now()
    };
    
    if (existingDoc?._rev) {
      doc._rev = existingDoc._rev;
    }
    
    const result = await db.promises.put(doc);
    
    if (result.ok) {
      return true;
    } else {
      console.error('保存词库元数据失败:', result.message);
      return false;
    }
  } catch (e) {
    console.error('保存词库元数据异常:', e);
    return false;
  }
}

/**
 * 获取词库的所有分片文档
 */
function getWordBankManifest(bankId: string): WordBankManifestDoc | null {
  return getDbAdapter().get(getWordBankManifestId(bankId)) as WordBankManifestDoc | null;
}

function completeGenerationChunks(
  docs: WordBankChunkDoc[],
  generation: string,
  totalChunks: number,
): WordBankChunkDoc[] | null {
  const byIndex = new Map(
    docs.filter(doc => doc.generation === generation).map(doc => [doc.chunkIndex, doc]),
  );
  const chunks: WordBankChunkDoc[] = [];
  for (let i = 0; i < totalChunks; i++) {
    const chunk = byIndex.get(i);
    if (!chunk) return null;
    chunks.push(chunk);
  }
  // 热路径先写新分片、后扩清单：清单总数之外的额外分片暂时忽略
  return chunks;
}

function getWordBankChunkDocs(bankId: string): WordBankChunkDoc[] {
  const db = getDbAdapter();
  const docs = db.allDocs(`${WORDBANK_CHUNK_PREFIX}${bankId}:`)
    .filter((doc: any) => doc.type === 'wordbank-chunk') as WordBankChunkDoc[];
  const manifest = getWordBankManifest(bankId);

  if (manifest) {
    const active = completeGenerationChunks(docs, manifest.activeGeneration, manifest.totalChunks);
    if (active) return active;
    if (manifest.previousGeneration && manifest.previousTotalChunks) {
      const previous = completeGenerationChunks(docs, manifest.previousGeneration, manifest.previousTotalChunks);
      if (previous) {
        console.error(`词库当前代次不完整，临时回退上一完整代次 (${bankId})`);
        return previous;
      }
    }
    throw new Error(`词库分片不完整 (${bankId})`);
  }

  // 旧版无代次分片：必须连续，缺片时明确报错而不是静默截断
  const legacy = docs.filter(doc => !doc.generation).sort((a, b) => a.chunkIndex - b.chunkIndex);
  for (let i = 0; i < legacy.length; i++) {
    if (legacy[i].chunkIndex !== i) throw new Error(`词库分片不完整 (${bankId})`);
  }
  return legacy;
}

/**
 * 保存词库单词数据（分片存储）
 */
async function saveWordBankDataDoc(bankId: string, words: Word[]): Promise<boolean> {
  const db = getDbAdapter();
  const cleanedWords = words.map(w => ({ ...w, text: normalizeItemText(w.text) }));
  // 按 text 去重：保留列表中后出现的（通常更新），防止历史脏数据重复入库
  const seen = new Set<string>();
  const uniqueWords: Word[] = [];
  for (let i = cleanedWords.length - 1; i >= 0; i--) {
    const w = cleanedWords[i];
    const key = w.text.toLowerCase();
    if (!seen.has(key)) {
      seen.add(key);
      uniqueWords.unshift(w);
    }
  }

  const totalChunks = Math.max(1, Math.ceil(uniqueWords.length / MAX_WORDS_PER_CHUNK));
  const generation = uuidv4();
  const previousManifest = getWordBankManifest(bankId);
  const newChunkIds: string[] = [];

  try {
    for (let i = 0; i < totalChunks; i++) {
      const chunkWords = uniqueWords.slice(i * MAX_WORDS_PER_CHUNK, (i + 1) * MAX_WORDS_PER_CHUNK);
      const doc: WordBankChunkDoc = {
        _id: getWordBankChunkId(bankId, i, generation),
        type: 'wordbank-chunk',
        bankId,
        chunkIndex: i,
        totalChunks,
        generation,
        words: cloneDeep(chunkWords),
        updatedAt: Date.now()
      };
      const result = await db.promises.put(doc);
      if (!result.ok) throw new Error(result.message || `分片 ${i} 写入失败`);
      newChunkIds.push(doc._id);
    }

    const manifest: WordBankManifestDoc = {
      _id: getWordBankManifestId(bankId),
      type: 'wordbank-manifest',
      bankId,
      activeGeneration: generation,
      totalChunks,
      previousGeneration: previousManifest?.activeGeneration,
      previousTotalChunks: previousManifest?.totalChunks,
      updatedAt: Date.now(),
    };
    if (previousManifest?._rev) manifest._rev = previousManifest._rev;
    const manifestResult = await db.promises.put(manifest);
    if (!manifestResult.ok) throw new Error(manifestResult.message || '分片清单写入失败');
  } catch (e) {
    console.error(`保存词库新代次失败 (${bankId})，保留旧数据:`, e);
    for (const id of newChunkIds) {
      try {
        const existing = db.get(id);
        if (existing?._rev) await db.promises.remove({ _id: id, _rev: existing._rev });
      } catch { /* 清理失败不影响旧代次读取 */ }
    }
    return false;
  }

  await deleteOtherGenerationChunks(bankId, generation);
  return true;
}

/** 清单切换成功后清理其他代次；删除失败不影响新完整代次读取。 */
async function deleteOtherGenerationChunks(bankId: string, activeGeneration: string): Promise<void> {
  const db = getDbAdapter();
  const oldDocs = db.allDocs(`${WORDBANK_CHUNK_PREFIX}${bankId}:`)
    .filter((doc: any) => doc.type === 'wordbank-chunk' && doc.generation !== activeGeneration);
  for (const doc of oldDocs) {
    try {
      if (doc._rev) await db.promises.remove({ _id: doc._id, _rev: doc._rev });
    } catch (e) {
      console.error(`清理旧词库分片失败 (${bankId}, ${doc._id}):`, e);
    }
  }
}

/**
 * 按分片 merge 写更新单词（复习热路径：一次只写一词，避免整库重写）
 *
 * 双窗口（主窗口 + 专注浮窗）并发写同一词库时，uTools 的 _rev 校验会拒绝陈旧写入；
 * 冲突重试前先重新 db.get 取最新分片，保住对方窗口刚写入的同分片其他单词进度。
 *
 * @param bankId 词库ID
 * @param word 要更新/追加的单词
 * @returns 是否写入成功
 */
export async function updateWordInBankChunk(bankId: string, word: Word): Promise<boolean> {
  const db = getDbAdapter();
  const cleanedWord: Word = { ...cloneDeep(word), text: normalizeItemText(word.text) };
  const MAX_RETRY = 3; // conflict 时重读重试的最大次数

  for (let attempt = 0; ; attempt++) {
    // 1. 从当前完整代次定位分片，避免跨代次或缺片时写错数据
    const chunks = getWordBankChunkDocs(bankId);
    const generation = chunks[0]?.generation;
    let targetChunkIndex = -1;
    let lastChunkIndex = chunks.length - 1;
    let lastChunkWordCount = lastChunkIndex >= 0 ? chunks[lastChunkIndex].words.length : 0;
    for (const chunk of chunks) {
      const hitById = !!cleanedWord._id && chunk.words.some(w => w._id === cleanedWord._id);
      const hitByText = chunk.words.some(w => normalizeItemText(w.text) === cleanedWord.text);
      if (hitById || hitByText) {
        targetChunkIndex = chunk.chunkIndex;
        break;
      }
    }

    // 全部分片都没有该词：落到最后一个分片；最后分片已满则新开一片
    if (targetChunkIndex === -1) {
      targetChunkIndex = (lastChunkIndex === -1 || lastChunkWordCount >= MAX_WORDS_PER_CHUNK)
        ? lastChunkIndex + 1
        : lastChunkIndex;
    }
    const isNewChunk = targetChunkIndex > lastChunkIndex;
    const chunkId = getWordBankChunkId(bankId, targetChunkIndex, generation);

    // 2. put 前重新取最新分片（拿到对方窗口刚写入的其他单词进度）
    const latestDoc = db.get(chunkId) as WordBankChunkDoc | null;
    const mergedWords: Word[] = (latestDoc && latestDoc.type === 'wordbank-chunk') ? cloneDeep(latestDoc.words) : [];

    // 3. 在最新分片中替换该词（_id 优先、text 兜底，无匹配则 push）
    const indexById = cleanedWord._id ? mergedWords.findIndex(w => w._id === cleanedWord._id) : -1;
    if (indexById !== -1) {
      mergedWords.splice(indexById, 1, cleanedWord);
    } else {
      const indexByText = mergedWords.findIndex(w => normalizeItemText(w.text) === cleanedWord.text);
      if (indexByText !== -1) {
        mergedWords.splice(indexByText, 1, cleanedWord);
      } else {
        mergedWords.push(cleanedWord);
      }
    }

    const doc: WordBankChunkDoc = {
      _id: chunkId,
      type: 'wordbank-chunk',
      bankId,
      chunkIndex: targetChunkIndex,
      totalChunks: Math.max(targetChunkIndex + 1, lastChunkIndex + 1),
      generation,
      words: mergedWords,
      updatedAt: Date.now()
    };
    if (latestDoc?._rev) {
      doc._rev = latestDoc._rev;
    }

    // 4. 带最新 _rev put；conflict 时重读重试
    const result = await db.promises.put(doc);
    if (result.ok) {
      if (isNewChunk && generation) {
        const manifest = getWordBankManifest(bankId);
        if (manifest?.activeGeneration === generation) {
          const manifestResult = await db.promises.put({
            ...manifest,
            totalChunks: targetChunkIndex + 1,
            updatedAt: Date.now(),
          });
          if (!manifestResult.ok) {
            console.error(`[WordBankManager] 分片清单扩展失败 (${bankId}):`, manifestResult.message);
            return false;
          }
        }
      }
      return true;
    }
    if (!result.message?.includes('conflict') || attempt >= MAX_RETRY) {
      console.error(`[WordBankManager] 分片单词更新失败 (${bankId}, chunk ${targetChunkIndex}):`, result.message);
      return false;
    }
  }
}

/**
 * 获取词库的所有单词（合并所有分片）
 */
function getWordBankWords(bankId: string): Word[] {
  const chunks = getWordBankChunkDocs(bankId);
  if (chunks.length === 0) {
    return [];
  }

  // 合并所有分片的单词
  const allWords: Word[] = [];
  for (const chunk of chunks.sort((a, b) => a.chunkIndex - b.chunkIndex)) {
    allWords.push(...chunk.words);
  }
  // 规范化文本，保留词组空格
  const cleanedWords = allWords.map(w => ({ ...w, text: normalizeItemText(w.text) }));

  // 按 text 去重：历史脏数据可能导致同一单词保存了多份（不同 _id）
  // 保留 _rev 版本号更高的记录（更新更频繁/数据更新）
  const wordMap = new Map<string, Word>();
  for (const word of cleanedWords) {
    const existing = wordMap.get(word.text);
    if (!existing) {
      wordMap.set(word.text, word);
      continue;
    }
    const existingRev = parseInt(String(existing._rev).split('-')[0] || '0', 10);
    const currentRev = parseInt(String(word._rev).split('-')[0] || '0', 10);
    if (currentRev > existingRev) {
      wordMap.set(word.text, word);
    }
  }

  return Array.from(wordMap.values());
}

/**
 * 删除词库单词数据文档（删除所有分片）
 */
export async function deleteWordBankDataDoc(bankId: string): Promise<boolean> {
  try {
    const db = getDbAdapter();
    const docs = db.allDocs(`${WORDBANK_CHUNK_PREFIX}${bankId}:`);
    for (const doc of docs) {
      if (doc._rev) await db.promises.remove({ _id: doc._id, _rev: doc._rev });
    }
    return true;
  } catch (e) {
    console.error(`删除词库数据失败 (${bankId}):`, e);
    return false;
  }
}

// 迁移进行中的 Promise，防止并发重复迁移
let _migrationPromise: Promise<boolean> | null = null;

/**
 * 检查并迁移旧版数据
 *
 * 迁移顺序：wordbank_data（单文档）→ words-list_*（per-word 文档）。
 * 三种历史存储格式：
 *   1. words-list_<uuid> — 最早期，每个单词一个文档
 *   2. wordbank_data — 中期，单个文档存所有词库
 *   3. chunked（当前）— 分片存储
 *
 * 安全保证：先写 chunks，再写 meta。只有 chunks 写入成功后才写 meta，
 * 确保清理函数看到 meta 时数据已在 chunks 中。
 */
async function migrateOldDataIfNeeded(): Promise<boolean> {
  // 已检查过则跳过
  if (_migrationChecked) return false;
  // 防止并发：如果迁移正在进行，等待它完成
  if (_migrationPromise) return _migrationPromise;
  _migrationPromise = (async () => {
    try {
      const db = getDbAdapter();
      // 检查是否已有新版数据
      const metaDoc = getWordBankMetaDoc();
      if (metaDoc?.banks && metaDoc.banks.length > 0) {
        _migrationChecked = true;
        return false; // 已有新版数据，不需要迁移
      }

      // ── 迁移路径 1：wordbank_data（中期单文档格式）──
      const oldDoc = db.get(OLD_WORDBANK_DOC_ID) as any;
      if (oldDoc?.data && Array.isArray(oldDoc.data) && oldDoc.data.length > 0) {
        console.log('[WordBankManager] 发现旧版数据，开始迁移...');

        // 迁移数据到新格式
        const banks: WordBank[] = oldDoc.data;
        const metaBanks = banks.map(b => ({
          ...toBankMeta(b),
          name: b.name === '我的词库' ? '默认词库' : (b.name === '基础词库' ? '默认词库' : b.name),
        }));

        // 先写 chunks（单词数据），再写 meta（元数据）
        // 这样清理函数看到 meta 时，chunks 已经写入成功
        for (const bank of banks) {
          const cleanedWords = bank.words.map(w => ({ ...w, text: normalizeItemText(w.text) }));
          const success = await saveWordBankDataDoc(bank.id, cleanedWords);
          if (!success) {
            console.error('[WordBankManager] chunk 写入失败，跳过 meta 写入以保护数据');
            _migrationChecked = true;
            return false;
          }
        }
        await saveWordBankMetaDoc(metaBanks);

        console.log('[WordBankManager] 数据迁移完成');
        _migrationChecked = true;
        return true;
      }

      // ── 迁移路径 2：words-list_*（最早期 per-word 文档格式）──
      const legacyWords = db.allDocs<Word & { _rev?: string }>(LEGACY_WORDS_PREFIX);
      if (legacyWords.length > 0) {
        console.log(`[WordBankManager] 发现 ${legacyWords.length} 个 words-list_* 文档，开始迁移...`);

        const defaultBank = createDefaultWordBank();
        const cleanedWords = legacyWords.map(w => ({ ...w, text: normalizeItemText(w.text) }));

        // 先写 chunks，再写 meta
        const success = await saveWordBankDataDoc(defaultBank.id, cleanedWords);
        if (!success) {
          console.error('[WordBankManager] chunk 写入失败，跳过 meta 写入以保护数据');
          _migrationChecked = true;
          return false;
        }
        await saveWordBankMetaDoc([toBankMeta(defaultBank)]);

        console.log('[WordBankManager] words-list_* 迁移完成');
        _migrationChecked = true;
        return true;
      }

      _migrationChecked = true;
      return false;
    } catch (e) {
      console.error('[WordBankManager] 数据迁移失败:', e);
      _migrationChecked = true;
      return false;
    } finally {
      _migrationPromise = null;
    }
  })();
  return _migrationPromise;
}

/**
 * 获取所有词库的元数据列表（不包含单词，不读取任何分片）
 * 只读 meta 文档，用于词库切换、存在性检查等不需要单词数据的场景
 */
export async function getAllWordBankMetas(): Promise<Omit<WordBank, 'words'>[]> {
  // 尝试迁移旧数据
  await migrateOldDataIfNeeded();

  const metaDoc = getWordBankMetaDoc();

  if (metaDoc?.banks && Array.isArray(metaDoc.banks) && metaDoc.banks.length > 0) {
    // 迁移：将"我的词库"或"基础词库"重命名为"默认词库"
    let needSave = false;
    for (const bank of metaDoc.banks) {
      if (bank.name === '我的词库' || bank.name === '基础词库') {
        bank.name = '默认词库';
        needSave = true;
      }
    }
    if (needSave) {
      await saveWordBankMetaDoc(metaDoc.banks);
    }

    return cloneDeep(metaDoc.banks);
  }

  // 如果没有数据，创建默认词库
  const defaultBank = createDefaultWordBank();
  const { words: _, ...defaultBankMeta } = defaultBank;
  await saveWordBankMetaDoc([defaultBankMeta]);
  await saveWordBankDataDoc(defaultBank.id, defaultBank.words);
  return [defaultBankMeta];
}

/**
 * 获取所有词库列表
 */
export async function getAllWordBanks(): Promise<WordBank[]> {
  const metas = await getAllWordBankMetas();

  // 从各个分片加载单词并合并
  return metas.map(bankMeta => {
    const words = getWordBankWords(bankMeta.id);
    return {
      ...bankMeta,
      words
    } as WordBank;
  });
}

/**
 * 获取当前选中的词库ID
 */
export async function getCurrentWordBankId(): Promise<string> {
  try {
    const id = localStorage.getItem(CURRENT_WORDBANK_KEY);
    if (id) {
      // 检查词库是否存在（只读 meta，不加载单词分片）
      const banks = await getAllWordBankMetas();
      if (banks.find(b => b.id === id)) {
        return id;
      }
    }
  } catch (e) {
    console.error('获取当前词库ID失败:', e);
  }
  // 返回默认词库ID
  const banks = await getAllWordBankMetas();
  const defaultBank = banks.find(b => b.isDefault);
  const fallbackId = defaultBank?.id || banks[0]?.id || '';
  // 持久化 id 已失效时把纠正结果写回，避免每次启动都拿旧 id 去查库
  if (fallbackId) {
    try {
      localStorage.setItem(CURRENT_WORDBANK_KEY, fallbackId);
    } catch { /* ignore */ }
  }
  return fallbackId;
}

/**
 * 设置当前选中的词库
 */
export function setCurrentWordBankId(id: string): void {
  try {
    localStorage.setItem(CURRENT_WORDBANK_KEY, id);
  } catch (e) {
    console.error('设置当前词库ID失败:', e);
  }
}

/**
 * 创建默认词库
 */
export function createDefaultWordBank(): WordBank {
  return {
    id: 'default',
    name: '默认词库',
    words: [],
    createdAt: Date.now(),
    updatedAt: Date.now(),
    isDefault: true
  };
}

/**
 * 创建新词库
 * @param name 词库名称
 * @param words 初始单词列表（可选）
 * @param language 词库语言（可选，缺省 'en'）
 */
export async function createWordBank(name: string, words: Word[] = [], language?: LanguageCode): Promise<WordBank> {
  const bank: WordBank = {
    id: uuidv4(),
    name: name.trim() || '未命名词库',
    words: cloneDeep(words),
    createdAt: Date.now(),
    updatedAt: Date.now(),
    language: language || 'en'
  };

  const banks = await getAllWordBankMetas();
  banks.push(toBankMeta(bank));

  // 先写单词分片，再写元数据；任一步失败都返回错误，避免 UI 误报创建成功
  if (!await saveWordBankDataDoc(bank.id, bank.words)) {
    throw new Error('创建词库失败：单词分片写入失败');
  }
  if (!await saveWordBankMetaDoc(banks)) {
    throw new Error('创建词库失败：元数据写入失败');
  }

  return bank;
}

/**
 * 保存词库（新增或更新）
 * 只更新 meta 中该词库的元数据 + 重写该词库分片，不再全量加载所有词库
 */
export async function saveWordBank(bank: WordBank): Promise<boolean> {
  // 只读 meta 定位/追加该词库（metaDoc 为空时内部走创建默认词库的兜底逻辑）
  const banks = await getAllWordBankMetas();

  bank.updatedAt = Date.now();

  const index = banks.findIndex(b => b.id === bank.id);
  if (index >= 0) {
    banks[index] = toBankMeta(bank);
  } else {
    banks.push(toBankMeta(bank));
  }

  // 先提交单词分片，成功后再更新元数据，避免 meta 已更新但分片写入失败
  const dataSuccess = await saveWordBankDataDoc(bank.id, bank.words);
  if (!dataSuccess) return false;
  return await saveWordBankMetaDoc(banks);
}

/**
 * 获取指定词库
 */
export async function getWordBank(id: string): Promise<WordBank | null> {
  const metas = await getAllWordBankMetas();
  const meta = metas.find(b => b.id === id);
  if (!meta) return null;
  return {
    ...meta,
    words: getWordBankWords(id),
  };
}

/**
 * 删除词库
 * @returns 是否删除成功（默认词库不能删除）
 */
export async function deleteWordBank(id: string): Promise<boolean> {
  try {
    const bank = await getWordBank(id);
    if (bank?.isDefault) {
      return false; // 默认词库不能删除
    }

    // 同步墓碑：词库 id + 库内每个单词的 _id 都埋点，
    // 防止词库/单词在另一台设备上「删除复活」
    recordTombstone(id);
    for (const w of bank?.words || []) {
      if (w._id) recordTombstone(w._id);
      for (const alias of w.aliases || []) recordTombstone(alias);
    }

    const banks = await getAllWordBanks();
    const filtered = banks.filter(b => b.id !== id);
    
    // 保存元数据（不包含被删除的词库）
    const metaBanks = filtered.map(toBankMeta);
    const metaSuccess = await saveWordBankMetaDoc(metaBanks);
    if (!metaSuccess) return false;
    
    // 删除词库单词数据文档（所有分片）
    await deleteWordBankDataDoc(id);
    
    // 如果删除的是当前选中的词库，切换到默认词库
    const currentId = await getCurrentWordBankId();
    if (currentId === id) {
      const defaultBank = filtered.find(b => b.isDefault);
      setCurrentWordBankId(defaultBank?.id || filtered[0]?.id || '');
    }
    
    return true;
  } catch (e) {
    console.error('删除词库失败:', e);
    return false;
  }
}

/**
 * 更新词库名称
 * 轻量路径：只改 meta，不加载单词分片
 */
export async function updateWordBankName(id: string, name: string): Promise<boolean> {
  await migrateOldDataIfNeeded();

  const metaDoc = getWordBankMetaDoc();
  if (!metaDoc?.banks || !Array.isArray(metaDoc.banks)) return false;

  const metaBanks = cloneDeep(metaDoc.banks);
  const bankMeta = metaBanks.find(b => b.id === id);
  if (!bankMeta) return false;

  bankMeta.name = name.trim() || bankMeta.name;
  bankMeta.updatedAt = Date.now();

  return await saveWordBankMetaDoc(metaBanks);
}

/**
 * 更新词库单词列表
 * 轻量路径：直接重写该词库分片 + 更新 meta 的 updatedAt，不加载任何单词
 */
export async function updateWordBankWords(id: string, words: Word[]): Promise<boolean> {
  await migrateOldDataIfNeeded();

  const metaDoc = getWordBankMetaDoc();
  if (!metaDoc?.banks || !metaDoc.banks.some(b => b.id === id)) return false;

  // diff 前后单词列表，找出被移除的单词并埋墓碑（diff 式整数组传入时捕获词条删除）
  const oldWords = getWordBankWords(id);
  const newIds = new Set(words.map(w => w._id).filter(Boolean));
  for (const oldWord of oldWords) {
    if (oldWord._id && !newIds.has(oldWord._id)) {
      recordTombstone(oldWord._id);
      for (const alias of oldWord.aliases || []) recordTombstone(alias);
    }
  }

  // 先写分片，成功后再更新 meta
  const dataSuccess = await saveWordBankDataDoc(id, cloneDeep(words));
  if (!dataSuccess) return false;

  const metaBanks = cloneDeep(metaDoc.banks);
  const bankMeta = metaBanks.find(b => b.id === id);
  if (bankMeta) {
    bankMeta.updatedAt = Date.now();
  }

  return await saveWordBankMetaDoc(metaBanks);
}

/**
 * 从内置词库导入到指定词库
 */
export async function importFromBuiltinWordBank(
  targetBankId: string,
  builtinBankType: string,
  options: { variant?: 'examples'; limit?: number } = {}
): Promise<{ success: boolean; count: number; error?: string }> {
  try {
    console.log(`[WordBankManager] 开始导入词库: ${builtinBankType}${options.variant ? '/' + options.variant : ''} -> ${targetBankId}`);

    const { fetchWordBank, WORDBANK_LIST } = await import('./wordbank-service');
    
    // 验证词库类型是否有效（含 L1 远程目录条目）
    const validTypes = [...WORDBANK_LIST.map(wb => wb.id), ...REMOTE_CONTENT_CATALOG.items.map(it => it.id)];
    if (!validTypes.includes(builtinBankType as any)) {
      console.error(`[WordBankManager] 无效的词库类型: ${builtinBankType}`);
      return { success: false, count: 0, error: `无效的词库类型: ${builtinBankType}` };
    }

    const forStore = __PLATFORM__ === 'utools' && __STORE_BUILD__;
    let fetchedWords: Word[];
    if (isRemoteWordbank(builtinBankType, forStore)) {
      // L1 远程按需下载：固定 commit + SHA-256 校验，绕过 fetchWordBank 的 localStorage 缓存与假兜底词
      const item = getRemoteCatalogItem(builtinBankType);
      if (!item) return { success: false, count: 0, error: '远程词库目录缺失，请稍后重试' };
      const remote = await downloadRemoteWordbank(item, { forStore });
      fetchedWords = remote.words;
    } else {
      // 使用本地词库策略；带例句版走 CDN 变体（商店包自动退回本地标准版）
      fetchedWords = await fetchWordBank(builtinBankType as any, {
        priority: 'local',
        useCache: true,
        variant: options.variant,
      });
    }

    // limit：只导入前 N 词（如首启「轻量体验」取四级词库前 50 词），不影响全量导入调用方
    const words = options.limit && options.limit > 0 && fetchedWords.length > options.limit
      ? fetchedWords.slice(0, options.limit)
      : fetchedWords;

    console.log(`[WordBankManager] 获取到 ${words.length} 个单词`);

    if (words.length === 0) {
      return { success: false, count: 0, error: '词库为空或加载失败' };
    }
    
    const bank = await getWordBank(targetBankId);
    if (!bank) {
      console.error(`[WordBankManager] 目标词库不存在: ${targetBankId}`);
      return { success: false, count: 0, error: '目标词库不存在' };
    }

    // 口语连读词库：词条打上来源标记（speechBankId），播放时据此定位预生成音频。
    // 导入的目标词库 id 与内置库 id 无关，标记必须随词条走；已有词条补标，使重复导入可修复旧数据
    const bankInfo = WORDBANK_LIST.find(wb => wb.id === builtinBankType);
    const tagSpeech = !!bankInfo?.speechAudio;
    let dirty = false;
    if (tagSpeech) {
      const sourceTexts = new Set(words.map(w => w.text.toLowerCase()));
      for (const w of bank.words) {
        if (sourceTexts.has(w.text.toLowerCase()) && (w as any).speechBankId !== builtinBankType) {
          (w as any).speechBankId = builtinBankType;
          dirty = true;
        }
      }
    }

    // 去重：基于 word.text 属性
    const existingTexts = new Set(bank.words.map(w => w.text.toLowerCase()));
    const uniqueWords = words.filter(w => !existingTexts.has(w.text.toLowerCase()));
    if (tagSpeech) {
      uniqueWords.forEach(w => { (w as any).speechBankId = builtinBankType; });
    }

    console.log(`[WordBankManager] 去重后剩余 ${uniqueWords.length} 个新单词`);

    if (uniqueWords.length === 0) {
      if (dirty) {
        bank.updatedAt = Date.now();
        await saveWordBank(bank);
      }
      return { success: true, count: 0 };
    }
    
    bank.words.push(...cloneDeep(uniqueWords));
    bank.updatedAt = Date.now();
    
    const success = await saveWordBank(bank);
    
    console.log(`[WordBankManager] 保存结果: ${success}`);
    
    return { success, count: uniqueWords.length };
  } catch (e) {
    console.error('[WordBankManager] 从内置词库导入失败:', e);
    return { success: false, count: 0, error: String(e) };
  }
}

/**
 * 导出词库为JSON
 */
export async function exportWordBankToJson(id: string): Promise<string> {
  const bank = await getWordBank(id);
  if (!bank) return '';
  return JSON.stringify(bank.words, null, 2);
}
