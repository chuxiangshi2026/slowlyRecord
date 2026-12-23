import type { NumberMemoryEntry, NumberMemoryKind, NumberMemoryNote, NumberMemoryPrompt } from "@/types/number-memory";
import { log } from "@/utils/logger";
import cloneDeep from "lodash.clonedeep";
import { DB_KEY_NUMBER_MEMORY } from "@/constants";
import {getDbAdapter} from "@/adapters/db";
import { nextIdTimestamp } from "@/utils/id-util";
import {DEFAULT_LEVEL} from "@/utils/number-memory-srs";

const DB_KEY_PREFIX = DB_KEY_NUMBER_MEMORY + 'entry_';
const NOTE_KEY_PREFIX = DB_KEY_NUMBER_MEMORY + 'note_';
const PROMPT_KEY_PREFIX = DB_KEY_NUMBER_MEMORY + 'prompt_';

function isConflict(result: DbReturn | undefined | null): boolean {
  if (!result || result.ok) return false;
  const msg = `${result.name || ''} ${result.message || ''}`;
  return msg.toLowerCase().includes('conflict');
}

function wrongTypeResult(id: string): DbReturn {
  return { ok: false, id, error: true, name: 'invalid_id', message: `目标 ID 已被其他类型文档占用: ${id}` } as DbReturn;
}

/**
 * 通用保存：防止跨类型覆盖、自动补齐/刷新本地 _rev、conflict 时重读 _rev 重试一次
 */
async function putDocSafe<T extends { _id: string; type: string }>(
  doc: T,
  expectedType: string,
): Promise<DbReturn> {
  const db = getDbAdapter();
  const cleanedData = cloneDeep(doc) as any;
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const existing = db.get(cleanedData._id) as any;
      if (existing && existing.type && existing.type !== expectedType) {
        return wrongTypeResult(cleanedData._id);
      }
      if (!cleanedData._rev && existing?._rev) {
        cleanedData._rev = existing._rev;
      }
      const result = await db.promises.put(cleanedData);
      if (result?.ok) return result;
      if (!isConflict(result) || attempt === 1) {
        return result || ({ ok: false, id: cleanedData._id, error: true, message: '保存失败' } as DbReturn);
      }
      const fresh = db.get(cleanedData._id) as any;
      if (!fresh?._rev) return result;
      cleanedData._rev = fresh._rev;
    } catch (error: any) {
      return { ok: false, id: cleanedData._id, error: true, message: String(error?.message || error) } as DbReturn;
    }
  }
  return { ok: false, id: cleanedData._id, error: true, message: '保存冲突' };
}

/**
 * 获取所有数字记忆条目
 */
export function getAllEntries(): NumberMemoryEntry[] {
  const db = getDbAdapter();
  const allDocs = db.allDocs(DB_KEY_PREFIX);
  return allDocs
    .filter((doc: any) => doc.type === 'number_memory_entry' && !doc._deleted)
    .sort((a: any, b: any) => b.createdAt - a.createdAt) as NumberMemoryEntry[];
}

/**
 * 根据ID获取条目
 */
export function getEntryById(id: string): NumberMemoryEntry | null {
  const db = getDbAdapter();
  const doc = db.get(id) as any;
  if (!doc || doc._deleted || doc.type !== 'number_memory_entry') return null;
  return doc as NumberMemoryEntry;
}

/**
 * 保存数字记忆条目
 */
export async function saveEntry(entry: NumberMemoryEntry): Promise<DbReturn> {
  log.i('保存数字记忆条目', entry);
  const result = await putDocSafe({ ...entry, type: 'number_memory_entry' as const }, 'number_memory_entry');
  if (result.ok) {
    log.d('保存数字记忆条目成功');
  } else if (result.error) {
    log.e('保存数字记忆条目失败', result.message);
  }
  return result;
}

/**
 * 创建新条目
 */
export async function createEntry(
  title: string,
  numbers: string,
  tags: string[] = [],
  description?: string,
  kind?: NumberMemoryKind,
  mnemonic?: string
): Promise<DbReturn & { doc?: NumberMemoryEntry }> {
  const now = Date.now();
  const entry: NumberMemoryEntry = {
    // nextIdTimestamp 单调递增，避免同毫秒连续创建/导入时 _id 相同互相覆盖
    _id: DB_KEY_PREFIX + nextIdTimestamp(),
    type: 'number_memory_entry',
    title: String(title || '').trim(),
    numbers: String(numbers || '').trim(),
    kind,
    tags: Array.isArray(tags) ? tags.filter(Boolean) : [],
    description: description?.trim(),
    mnemonic: mnemonic?.trim(),
    createdAt: now,
    updatedAt: now,
    reviewCount: 0,
    level: DEFAULT_LEVEL,
  };
  
  const result = await saveEntry(entry);
  return { ...result, doc: result.ok ? entry : undefined };
}

/**
 * 更新条目
 */
export async function updateEntry(entry: NumberMemoryEntry): Promise<DbReturn> {
  entry.updatedAt = Date.now();
  return await saveEntry(entry);
}

/**
 * 删除条目及其关联的笔记和提示词
 */
export async function deleteEntry(id: string): Promise<DbReturn> {
  log.i('删除数字记忆条目', id);
  
  const db = getDbAdapter();
  let allOk = true;
  const removeOne = async (doc: any) => {
    const result = await db.promises.remove(doc);
    if (!result?.ok) allOk = false;
  };

  const entry = db.get(id) as any;
  if (entry && entry.type === 'number_memory_entry' && !entry._deleted) {
    await removeOne(entry);
  }

  for (const note of getNotesByEntryId(id)) {
    await removeOne(note);
  }
  for (const prompt of getPromptsByEntryId(id)) {
    await removeOne(prompt);
  }

  return allOk
    ? { ok: true, id, rev: '' }
    : ({ ok: false, id, error: true, message: '部分关联数据删除失败' } as DbReturn);
}

/**
 * 获取条目的所有笔记
 */
export function getNotesByEntryId(entryId: string): NumberMemoryNote[] {
  const db = getDbAdapter();
  const allDocs = db.allDocs(NOTE_KEY_PREFIX);
  return allDocs
    .filter((doc: any) => doc.type === 'number_memory_note' && doc.entryId === entryId && !doc._deleted)
    .sort((a: any, b: any) => b.createdAt - a.createdAt) as NumberMemoryNote[];
}

/**
 * 保存笔记
 */
export async function saveNote(note: NumberMemoryNote): Promise<DbReturn> {
  log.i('保存数字记忆笔记', note);
  
  const result = await putDocSafe({ ...note, type: 'number_memory_note' as const }, 'number_memory_note');
  
  if (result.ok) {
    log.d('保存数字记忆笔记成功');
  } else if (result.error) {
    log.e('保存数字记忆笔记失败', result.message);
  }
  
  return result;
}

/**
 * 创建笔记
 */
export async function createNote(entryId: string, content: string): Promise<DbReturn & { doc?: NumberMemoryNote }> {
  const now = nextIdTimestamp();
  const note: NumberMemoryNote = {
    _id: NOTE_KEY_PREFIX + now,
    type: 'number_memory_note',
    entryId,
    content: content.trim(),
    createdAt: now
  };

  const result = await saveNote(note);
  return { ...result, doc: result.ok ? note : undefined };
}

/**
 * 更新笔记
 */
export async function updateNote(note: NumberMemoryNote): Promise<DbReturn> {
  note.updatedAt = Date.now();
  return await saveNote(note);
}

/**
 * 删除笔记
 */
export async function deleteNote(id: string): Promise<DbReturn> {
  log.i('删除数字记忆笔记', id);
  const db = getDbAdapter();
  const note = db.get(id);
  if (note) {
    return await db.promises.remove(note);
  }
  return { ok: true, id, rev: '' };
}

/**
 * 获取条目的所有提示词
 */
export function getPromptsByEntryId(entryId: string): NumberMemoryPrompt[] {
  const db = getDbAdapter();
  const allDocs = db.allDocs(PROMPT_KEY_PREFIX);
  return allDocs
    .filter((doc: any) => doc.type === 'number_memory_prompt' && doc.entryId === entryId && !doc._deleted)
    .sort((a: any, b: any) => a.order - b.order) as NumberMemoryPrompt[];
}

/**
 * 保存提示词
 */
export async function savePrompt(prompt: NumberMemoryPrompt): Promise<DbReturn> {
  log.i('保存数字记忆提示词', prompt);
  
  const result = await putDocSafe({ ...prompt, type: 'number_memory_prompt' as const }, 'number_memory_prompt');
  
  if (result.ok) {
    log.d('保存数字记忆提示词成功');
  } else if (result.error) {
    log.e('保存数字记忆提示词失败', result.message);
  }
  
  return result;
}

/**
 * 创建提示词
 */
export async function createPrompt(
  entryId: string,
  title: string,
  content: string,
  order: number,
  enabled: boolean = true
): Promise<DbReturn & { doc?: NumberMemoryPrompt }> {
  const now = nextIdTimestamp();
  const prompt: NumberMemoryPrompt = {
    _id: PROMPT_KEY_PREFIX + now,
    type: 'number_memory_prompt',
    entryId,
    title: title.trim(),
    content: content.trim(),
    order,
    enabled,
    createdAt: now
  };
  
  const result = await savePrompt(prompt);
  return { ...result, doc: result.ok ? prompt : undefined };
}

/**
 * 更新提示词
 */
export async function updatePrompt(prompt: NumberMemoryPrompt): Promise<DbReturn> {
  return await savePrompt({ ...prompt, updatedAt: Date.now() });
}

/**
 * 删除提示词
 */
export async function deletePrompt(id: string): Promise<DbReturn> {
  log.i('删除数字记忆提示词', id);
  const db = getDbAdapter();
  const prompt = db.get(id);
  if (prompt) {
    return await db.promises.remove(prompt);
  }
  return { ok: true, id, rev: '' };
}

/**
 * 重新排序提示词
 */
export async function reorderPrompts(prompts: NumberMemoryPrompt[]): Promise<boolean> {
  try {
    for (let i = 0; i < prompts.length; i++) {
      const next = { ...prompts[i], order: i };
      const result = await savePrompt(next);
      if (!result.ok) return false;
      prompts[i].order = i;
    }
    return true;
  } catch (error) {
    log.e('重新排序提示词失败', error);
    return false;
  }
}
