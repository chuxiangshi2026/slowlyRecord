import type {NumberImageAssociation, NumberMemoryTraining, TrainingResult, TrainingProgress} from "@/types/number-memory";
import {log} from "@/utils/logger";
import cloneDeep from "lodash.clonedeep";
import {DB_KEY_NUMBER_MEMORY} from "@/constants";
import {getDbAdapter} from "@/adapters/db";
import {externalizeMappingImages, hasInlineMappingImages, removeMappingImageRef, resolveMappingImages} from "@/utils/mapping-image-store";
import {isStoreLocalOnly} from "@/adapters/local-bulk-store";
import {nextIdTimestamp} from "@/utils/id-util";

const DB_KEY_PREFIX = DB_KEY_NUMBER_MEMORY;
const TRAINING_KEY = DB_KEY_PREFIX + 'training';
const RESULT_KEY_PREFIX = DB_KEY_PREFIX + 'result_';
const PROGRESS_KEY = DB_KEY_PREFIX + 'progress';

const NUMBER_MEMORY_DOC_TYPES = new Set([
  'number_memory_training',
  'number_memory_entry',
  'number_memory_note',
  'number_memory_prompt',
  'number_memory_result',
  'number_memory_progress',
]);

// 获取数据库适配器
function getDb() {
  return getDbAdapter();
}

// 基础 CouchDB 文档类型
interface BaseCouchDoc {
  _id: string;
  _rev?: string;
  type: string;
  createdAt?: number;
  updatedAt?: number;
}

function isConflict(result: DbReturn | undefined | null): boolean {
  if (!result || result.ok) return false;
  return `${result.name || ''} ${result.message || ''}`.toLowerCase().includes('conflict');
}

/** 读取全部训练文档，按 updatedAt 倒序（第一份为主文档），过滤已删除标记 */
function getTrainingDocs(): NumberMemoryTraining[] {
  const allDocs = getDb().allDocs(DB_KEY_PREFIX) as BaseCouchDoc[];
  return allDocs
    .filter((doc) => doc.type === 'number_memory_training' && !(doc as any)._deleted)
    .sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0)) as NumberMemoryTraining[];
}

/** 合并多份训练文档中的关联（避免多文档场景只读第一份导致部分桩不可见/被丢） */
function mergeAssocsFromDocs(docs: NumberMemoryTraining[]): NumberImageAssociation[] {
  const seen = new Set<string>();
  const merged: NumberImageAssociation[] = [];
  for (const doc of docs) {
    for (const a of doc.associations || []) {
      if (!a || typeof a.number !== 'string' || seen.has(a.number)) continue;
      seen.add(a.number);
      merged.push(cloneDeep(a));
    }
  }
  return merged;
}

/**
 * 商店版旧数据迁移：训练文档的 associations 仍带内联 dataURL 图片时，
 * 异步落本机大体积存储并把文档改写为 bulk: 引用（失败下次读取重试）
 */
function migrateInlineImagesAsync(doc: NumberMemoryTraining): void {
  if (!isStoreLocalOnly() || !hasInlineMappingImages(doc.associations)) return;
  void (async () => {
    const cleaned = cloneDeep(doc);
    cleaned.associations = await externalizeMappingImages(cleaned.associations || [], 'number', (a) => a.number);
    const result = await getDb().promises.put(cleaned);
    if (result?.ok) log.i('[数字记忆] 已将同步库中的映射图片迁移到本机存储');
  })().catch(() => { /* 下次读取时重试 */ });
}

/**
 * 获取用户的数字记忆训练数据（返回副本，不污染适配器缓存）
 * 商店版：associations 中的 bulk: 图片引用在此还原为 dataURL，业务层无感
 */
export function getNumberMemoryTraining(): NumberMemoryTraining | null {
  const training = getTrainingDocs()[0];
  if (!training) return null;
  migrateInlineImagesAsync(training);
  const copy: NumberMemoryTraining = {...training, associations: cloneDeep(training.associations || [])};
  if (!isStoreLocalOnly()) return copy;
  return {...copy, associations: resolveMappingImages(copy.associations)};
}

/**
 * 获取所有数字-图片关联（合并所有训练文档，返回副本）
 */
export function getAllAssociations(): NumberImageAssociation[] {
  const docs = getTrainingDocs();
  if (docs.length === 0) return [];
  if (docs[0]) migrateInlineImagesAsync(docs[0]);
  const merged = mergeAssocsFromDocs(docs);
  if (isStoreLocalOnly()) return resolveMappingImages(merged);
  return merged;
}

/**
 * 获取单个数字的图片关联
 */
export function getAssociationByNumber(number: string): NumberImageAssociation | undefined {
  const associations = getAllAssociations();
  return associations.find(a => a.number === number);
}

/**
 * 保存或更新数字-图片关联（冲突重读重试，合并其它训练文档未包含的关联防止丢桩）
 */
export async function saveAssociation(association: NumberImageAssociation): Promise<DbReturn> {
  log.i('保存数字图片关联', association);

  if (!association || typeof association.number !== 'string' || !association.number.trim()) {
    return {ok: false, id: '', error: true, message: '数字不能为空'} as DbReturn;
  }
  const nextAssoc: NumberImageAssociation = {
    ...cloneDeep(association),
    number: association.number.trim(),
    updatedAt: Date.now(),
  };

  for (let attempt = 0; attempt < 3; attempt++) {
    const docs = getTrainingDocs();
    const now = Date.now();
    const base: NumberMemoryTraining = docs[0]
      ? cloneDeep(docs[0])
      : {
          _id: TRAINING_KEY + nextIdTimestamp(),
          type: 'number_memory_training',
          associations: [],
          createdAt: now,
          updatedAt: now,
        };
    const merged = mergeAssocsFromDocs(docs);
    const idx = merged.findIndex(a => a.number === nextAssoc.number);
    if (idx >= 0) merged[idx] = cloneDeep(nextAssoc);
    else merged.push(cloneDeep(nextAssoc));

    base.associations = merged;
    base.updatedAt = now;

    try {
      const cleanedData = cloneDeep(base);
      cleanedData.associations = await externalizeMappingImages(cleanedData.associations || [], 'number', (a) => a.number);
      const result = await getDb().promises.put(cleanedData);
      if (result?.ok) {
        log.d('保存数字图片关联成功');
        return result;
      }
      if (!isConflict(result) || attempt === 2) {
        log.e('保存数字图片关联失败', result?.message);
        return result || ({ok: false, id: cleanedData._id, error: true, message: '保存失败'} as DbReturn);
      }
    } catch (error: any) {
      log.e('保存数字图片关联异常', error);
      return {ok: false, id: base._id, error: true, message: String(error?.message || error)} as DbReturn;
    }
  }
  return {ok: false, id: TRAINING_KEY, error: true, message: '保存冲突，请重试'} as DbReturn;
}

/**
 * 删除数字-图片关联（落库成功后再清理本机图片，失败保留原数据）
 */
export async function removeAssociation(number: string): Promise<DbReturn> {
  log.i('删除数字图片关联', number);

  for (let attempt = 0; attempt < 3; attempt++) {
    const docs = getTrainingDocs();
    if (docs.length === 0) {
      return {ok: true, id: '', rev: ''};
    }
    const now = Date.now();
    const cleanedData = cloneDeep(docs[0]);
    cleanedData.associations = mergeAssocsFromDocs(docs).filter(a => a.number !== number);
    cleanedData.updatedAt = now;

    try {
      cleanedData.associations = await externalizeMappingImages(cleanedData.associations || [], 'number', (a) => a.number);
      const result = await getDb().promises.put(cleanedData);
      if (result?.ok) {
        // 文档已不含该引用后才删除本机图片
        await removeMappingImageRef('number', number);
        log.d('删除数字图片关联成功');
        return result;
      }
      if (!isConflict(result) || attempt === 2) {
        log.e('删除数字图片关联失败', result?.message);
        return result || ({ok: false, id: cleanedData._id, error: true, message: '删除失败'} as DbReturn);
      }
    } catch (error: any) {
      log.e('删除数字图片关联异常', error);
      return {ok: false, id: cleanedData._id, error: true, message: String(error?.message || error)} as DbReturn;
    }
  }
  return {ok: false, id: number, error: true, message: '删除冲突，请重试'} as DbReturn;
}

/**
 * 保存训练结果（只保留最近三条）
 * @param result 训练结果
 * @returns 保存结果
 */
export async function saveTrainingResult(result: Omit<TrainingResult, '_id'>): Promise<DbReturn> {
  log.i('保存训练结果', result);

  const resultDoc: TrainingResult = {
    ...result,
    _id: RESULT_KEY_PREFIX + nextIdTimestamp()
  };

  const cleanedData = cloneDeep(resultDoc);
  const dbResult = await getDb().promises.put(cleanedData);

  if (dbResult.ok) {
    log.d('保存训练结果成功');
    // 清理旧记录，只保留最近 3 条
    cleanupOldTrainingResults(3);
  } else if (dbResult.error) {
    log.e('保存训练结果失败', dbResult.message);
  }

  return dbResult;
}

/**
 * 清理旧的训练结果，只保留最近 N 条
 */
function cleanupOldTrainingResults(keepCount: number): void {
  const allDocs = getDb().allDocs(RESULT_KEY_PREFIX) as BaseCouchDoc[];
  const results = allDocs
    .filter((doc): doc is TrainingResult => doc.type === 'number_memory_result')
    .sort((a, b) => (b.createdAt ?? 0) - (a.createdAt ?? 0));

  if (results.length > keepCount) {
    const toDelete = results.slice(keepCount);
    let successCount = 0;
    let failCount = 0;

    toDelete.forEach((doc) => {
      try {
        const result = getDb().remove(doc._id);
        if (result.ok) {
          successCount++;
        } else {
          failCount++;
          log.w(`删除训练结果失败: ${doc._id}`, result.message);
        }
      } catch (error) {
        failCount++;
        log.e(`删除训练结果异常: ${doc._id}`, error);
      }
    });

    log.i(`清理训练结果: 成功 ${successCount} 条, 失败 ${failCount} 条, 保留最近 ${keepCount} 条`);
  }
}

/**
 * 获取所有训练结果
 * @returns 训练结果列表
 */
export function getAllTrainingResults(): TrainingResult[] {
  const allDocs = getDb().allDocs(RESULT_KEY_PREFIX) as BaseCouchDoc[];
  return allDocs
    .filter((doc): doc is TrainingResult => doc.type === 'number_memory_result')
    .sort((a, b) => (b.createdAt ?? 0) - (a.createdAt ?? 0));
}

/**
 * 清空所有训练结果
 */
export function clearAllTrainingResults(): void {
  const allDocs = getDb().allDocs(RESULT_KEY_PREFIX) as BaseCouchDoc[];
  let failCount = 0;
  allDocs.forEach((doc) => {
    if (doc.type === 'number_memory_result') {
      try {
        const result = getDb().remove(doc._id);
        if (!result.ok) {
          failCount++;
          log.w(`删除训练结果失败: ${doc._id}`, result.message);
        }
      } catch (error) {
        failCount++;
        log.e(`删除训练结果异常: ${doc._id}`, error);
      }
    }
  });
  log.i('已清空所有训练结果' + (failCount > 0 ? `, ${failCount} 条失败` : ''));
}

/**
 * 保存训练进度（断点续练）
 * @param progress 训练进度
 * @returns 保存结果
 */
export async function saveTrainingProgress(progress: TrainingProgress): Promise<DbReturn> {
  log.i('保存训练进度', progress);

  const cleanedData = cloneDeep(progress);
  const db = getDb();
  for (let attempt = 0; attempt < 2; attempt++) {
    const existing = db.get(cleanedData._id) as any;
    if (existing && existing.type && existing.type !== 'number_memory_progress') {
      return {ok: false, id: cleanedData._id, error: true, message: '进度文档 ID 类型冲突'} as DbReturn;
    }
    if (existing?._rev) cleanedData._rev = existing._rev;
    const result = await db.promises.put(cleanedData);
    if (result.ok) {
      log.d('保存训练进度成功');
      return result;
    }
    if (!isConflict(result) || attempt === 1) {
      log.e('保存训练进度失败', result?.message);
      return result;
    }
  }
  return {ok: false, id: cleanedData._id, error: true, message: '进度保存冲突'} as DbReturn;
}

/**
 * 获取训练进度
 * @returns 训练进度或 null
 */
export function getTrainingProgress(): TrainingProgress | null {
  try {
    const doc = getDb().get(PROGRESS_KEY);
    if (!doc || typeof doc !== 'object' || doc.type !== 'number_memory_progress') {
      return null;
    }
    return doc as TrainingProgress;
  } catch (error) {
    log.e('获取训练进度失败', error);
    return null;
  }
}

/**
 * 清除训练进度
 */
export function clearTrainingProgress(): void {
  try {
    const doc = getDb().get(PROGRESS_KEY);
    if (doc?._id) {
      const result = getDb().remove(doc._id);
      if (result.ok) {
        log.i('已清除训练进度');
      } else {
        log.w('清除训练进度失败', result.message);
      }
    }
  } catch (error) {
    log.e('清除训练进度异常', error);
  }
}

/**
 * 清空所有数字记忆数据
 */
export function clearAllNumberMemoryData(): void {
  const allDocs = getDb().allDocs(DB_KEY_PREFIX) as BaseCouchDoc[];
  let failCount = 0;
  allDocs.forEach((doc) => {
    if (!NUMBER_MEMORY_DOC_TYPES.has(doc.type)) return;
    try {
      const result = getDb().remove(doc._id);
      if (!result.ok) {
        failCount++;
        log.w(`删除数据失败: ${doc._id}`, result.message);
      }
    } catch (error) {
      failCount++;
      log.e(`删除数据异常: ${doc._id}`, error);
    }
  });
  log.i('已清空所有数字记忆数据' + (failCount > 0 ? `, ${failCount} 条失败` : ''));
}
