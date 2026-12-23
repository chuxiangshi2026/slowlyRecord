
import { DB_KEY_USER_SET} from "@/constants";
import {log} from "@/utils/logger"
import type { UserSetType } from "@/types/user-set";
import {getDbAdapter} from "@/adapters/db"
import {decryptSecret, encryptSecret, hasSecretCrypto, isEncryptedSecret} from "@/utils/secret-crypto"
import {normalizeFocusBgInDoc} from "@/utils/focus-bg-store"
import {normalizeCustomAiProtocol} from "@/utils/custom-ai-protocol"
import cloneDeep from 'lodash.clonedeep';

type SecretEntry = { appkey?: string; key?: string };
type HydratedApiKeyEntry = { appkey: string; key: string; baseUrl?: string; protocol?: string };

/**
 * 所有桌面端：用户填写的翻译/OCR API Key 加密（AES-GCM，见 secret-crypto.ts）
 * 后再写入 user-set 文档；环境不支持 WebCrypto 时清空密钥字段（绝不落明文）。
 * uTools 普通版的 utools.db 同样可能随账号同步，因此不能只保护商店版。
 */
async function encryptSyncedSecrets<T extends UserSetType>(doc: T): Promise<T> {
    doc.keys = await encryptKeyMap(doc.keys);
    doc.ocrKeys = await encryptKeyMap(doc.ocrKeys);
    return doc;
}

async function encryptKeyMap<T extends Record<string, SecretEntry> | undefined>(map: T): Promise<T> {
    if (!map) return map;
    const subtleOk = hasSecretCrypto();
    for (const entry of Object.values(map)) {
        if (!entry) continue;
        if (!subtleOk) {
            // 无法加密的极端环境：不落库，绝不让明文进入同步库
            entry.appkey = '';
            entry.key = '';
            continue;
        }
        if (entry.appkey && !isEncryptedSecret(entry.appkey)) entry.appkey = await encryptSecret(entry.appkey);
        if (entry.key && !isEncryptedSecret(entry.key)) entry.key = await encryptSecret(entry.key);
    }
    return map;
}

/**
 * 启动时把解密后的密钥表合并进内存密钥表。
 * 保留 custom 引擎的 baseUrl（服务地址）与 protocol（对话协议），
 * 否则重启后自定义翻译引擎/AI 对话无法调用或回退为 OpenAI Chat。
 */
export function mergeHydratedApiKeys(
    target: Record<string, HydratedApiKeyEntry>,
    source: unknown,
): void {
    if (!source || typeof source !== 'object') return;
    for (const [platform, entry] of Object.entries(source as Record<string, unknown>)) {
        const value = entry as { appkey?: string; key?: string; baseUrl?: string; protocol?: string } | undefined;
        if (!value?.appkey?.trim() && !value?.key?.trim()) continue;
        const merged: HydratedApiKeyEntry = {
            appkey: value.appkey || '',
            key: value.key || '',
        };
        if (typeof value.baseUrl === 'string') merged.baseUrl = value.baseUrl;
        if (typeof value.protocol === 'string' && value.protocol) {
            merged.protocol = normalizeCustomAiProtocol(value.protocol);
        }
        target[platform] = merged;
    }
}

/**
 * 读取侧解密：返回 keys/ocrKeys 还原为明文的副本（文档本体在库中仍是密文）。
 * 所有桌面端统一解密；解密失败的条目按空值处理。
 */
export async function decryptSyncedSecrets<T extends UserSetType>(doc: T | null): Promise<T | null> {
    if (!doc) return doc;
    const copy = cloneDeep(doc);
    copy.keys = await decryptKeyMap(copy.keys);
    copy.ocrKeys = await decryptKeyMap(copy.ocrKeys);
    return copy;
}

async function decryptKeyMap<T extends Record<string, SecretEntry> | undefined>(map: T): Promise<T> {
    if (!map) return map;
    for (const entry of Object.values(map)) {
        if (!entry) continue;
        if (isEncryptedSecret(entry.appkey)) entry.appkey = await decryptSecret(entry.appkey!);
        if (isEncryptedSecret(entry.key)) entry.key = await decryptSecret(entry.key!);
    }
    return map;
}

/** 文档中是否残留明文密钥（任一平台 appkey/key 非空且不是 enc:v1: 密文） */
function hasPlaintextSecrets(doc: UserSetType): boolean {
    const has = (m?: Record<string, SecretEntry>) =>
        !!m && Object.values(m).some(v => {
            const appkey = v?.appkey?.trim?.() || '';
            const key = v?.key?.trim?.() || '';
            return (!!appkey && !isEncryptedSecret(appkey)) || (!!key && !isEncryptedSecret(key));
        });
    return has(doc.keys) || has(doc.ocrKeys);
}

/**
 * 桌面端读取时的旧数据迁移：user-set 文档若仍含明文密钥（旧版本写入或旧同步回流）
 * 或专注模式背景图 dataURL（应落本地缓存，见 focus-bg-store.ts），
 * 异步把文档改写为加密/引用版本。
 */
function migrateLegacyDocAsync(doc: UserSetType): void {
    const needsSecrets = hasPlaintextSecrets(doc);
    const probe = cloneDeep(doc);
    const focusBgMigrated = normalizeFocusBgInDoc(probe);
    if (!needsSecrets && !focusBgMigrated) return;
    const db = getDbAdapter();
    void (async () => {
        const cleaned = await encryptSyncedSecrets(probe);
        const r = await db.promises.put(cleaned);
        if (r?.ok) log.i('[user-set] 已迁移旧版文档（明文密钥改写为密文/专注背景图迁出同步库）');
    })().catch(() => { /* 下次读取时重试 */ });
}
/**
 * 获取数据库全部的单词
 * @returns 返回数据库中所有单词的数组
 */
function getSetDb(silent = false): UserSetType | null {
    const db = getDbAdapter();
    let allDocs = db.allDocs(DB_KEY_USER_SET);
    if (!silent) {
        // 不输出文档内容，避免泄漏用户配置的 API 密钥
        log.i('获取数据库设置');
    }
    if (allDocs.length === 0) return null;
    // 多文档收敛：历史版本 _id 为 user-set<uuid>，可能并存多份，allDocs[0] 随机选取
    // 会让密钥/设置随机回退。优先取固定 _id（'user-set'）那份；否则按字段合并出一份
    // 并集（密钥/打卡等子对象做合并且非空优先），并把结果收敛回单文档。
    const fixed = allDocs.find(d => d && d._id === DB_KEY_USER_SET) as UserSetType | undefined;
    if (allDocs.length === 1) {
        const single = (fixed || allDocs[0]) as UserSetType;
        migrateLegacyDocAsync(single);
        return single;
    }
    const booleanValues = (allDocs as UserSetType[])
        .map(doc => doc?.builtinFreeTranslate)
        .filter((value): value is boolean => typeof value === 'boolean');
    const anyLegacyNotice = (allDocs as UserSetType[]).some(doc => doc?.builtinFreeTranslateNoticeShown === true);
    if (fixed) {
        const merged = cloneDeep(fixed);
        let recovered = false;
        if (typeof merged.builtinFreeTranslate !== 'boolean' && booleanValues.length) {
            merged.builtinFreeTranslate = booleanValues.includes(true);
            recovered = true;
        }
        if (merged.builtinFreeTranslateNoticeShown !== true && anyLegacyNotice) {
            merged.builtinFreeTranslateNoticeShown = true;
            recovered = true;
        }
        migrateLegacyDocAsync(fixed);
        if (recovered && !silent) {
            void updateSetDbWithRetry((latest) => {
                if (typeof latest.builtinFreeTranslate !== 'boolean' && typeof merged.builtinFreeTranslate === 'boolean') {
                    latest.builtinFreeTranslate = merged.builtinFreeTranslate;
                }
                if (latest.builtinFreeTranslateNoticeShown !== true && merged.builtinFreeTranslateNoticeShown === true) {
                    latest.builtinFreeTranslateNoticeShown = true;
                }
            });
        }
        return merged;
    }
    // 无固定 _id（历史多 uuid 文档）：合并出一份并集
    const merged = JSON.parse(JSON.stringify(allDocs[0])) as UserSetType;
    for (const other of allDocs.slice(1) as UserSetType[]) {
        if (!other) continue;
        for (const [key, value] of Object.entries(other)) {
            if (key === '_id' || key === '_rev' || value === undefined) continue;
            const cur = (merged as any)[key];
            if (cur === undefined || cur === null || cur === '' || (Array.isArray(value) && Array.isArray(cur) && cur.length === 0)) {
                (merged as any)[key] = value;
            } else if (typeof value === 'object' && typeof cur === 'object' && !Array.isArray(value) && !Array.isArray(cur)) {
                // 子对象（keys/ocrKeys/focusMode 等）合并，远端非空值优先
                (merged as any)[key] = { ...cur, ...Object.fromEntries(Object.entries(value).filter(([, v]) => v !== '' && v !== undefined)) };
            }
        }
    }
    if (merged.builtinFreeTranslate !== false && booleanValues.includes(true)) {
        merged.builtinFreeTranslate = true;
    } else if (typeof merged.builtinFreeTranslate !== 'boolean' && booleanValues.length) {
        merged.builtinFreeTranslate = booleanValues.includes(true);
    }
    if (anyLegacyNotice) merged.builtinFreeTranslateNoticeShown = true;
    merged._id = DB_KEY_USER_SET;
    // 合并结果写到固定 _id 是新文档，不能带旧文档的 _rev，否则 uTools 直接判冲突
    delete (merged as any)._rev;
    // 异步收敛回单文档：先写回合并结果，成功后再删除旧 uuid 文档（失败不阻塞读取，避免丢数据）
    try {
        const oldDocs = (allDocs as UserSetType[]).filter((old) => old && old._id !== DB_KEY_USER_SET);
        void (async () => {
            const encrypted = await encryptSyncedSecrets(cloneDeep(merged));
            normalizeFocusBgInDoc(encrypted);
            const res = await db.promises.put(encrypted);
            if (!res?.ok) return;
            for (const old of oldDocs) {
                await db.promises.remove(old._id).catch(() => {});
            }
        })().catch((e) => console.error('[user-set] 收敛写回失败:', e));
    } catch (e) {
        console.error('[user-set] 收敛多文档失败:', e);
    }
    // 收敛写回已按商店版规则加密密钥（encryptSyncedSecrets），无需再单独处理
    migrateLegacyDocAsync(merged);
    return merged;
}


/**
 * 带冲突重试地修改 user-set：每次重试都重新读取最新文档并重新执行 mutator，
 * 避免只替换 _rev 后整文档覆盖并发窗口刚写入的其他字段。
 */
let setUpdateQueue: Promise<void> = Promise.resolve();

function updateSetDbWithRetry(mutator: (doc: UserSetType) => void, maxAttempts = 3): Promise<boolean> {
    // 串行化当前父窗口内的完整读改写；uTools 跨窗口仍由 _rev 冲突重试兜底
    const run = () => runSetDbUpdateWithRetry(mutator, maxAttempts);
    const task = setUpdateQueue.then(run, run);
    setUpdateQueue = task.then(() => undefined, () => undefined);
    return task;
}

async function runSetDbUpdateWithRetry(mutator: (doc: UserSetType) => void, maxAttempts: number): Promise<boolean> {
    const db = getDbAdapter();
    for (let attempt = 0; attempt < maxAttempts; attempt++) {
        try {
            const latest = getSetDb(true);
            if (!latest) return false;
            const next = cloneDeep(latest);
            mutator(next);
            // 保留现有文档 _id：历史文档为 user-set<uuid>，强行改成固定 'user-set'
            // 会把更新变成「新 _id + 旧 _rev」，uTools 判冲突导致父窗口写入全部失败
            next._id = latest._id || DB_KEY_USER_SET;
            // 专注背景图 dataURL 落本地缓存、只留引用标记，不进随账号同步的文档
            normalizeFocusBgInDoc(next);
            const result = await db.promises.put(await encryptSyncedSecrets(next));
            if (judgePutResult(next, result)) return true;
            if (!String(result?.message || '').includes('conflict')) {
                console.error('[user-set] 写入失败:', result?.message);
                return false;
            }
        } catch (e) {
            console.error('[user-set] 写入异常:', e);
            return false;
        }
    }
    console.error('[user-set] 写入冲突重试耗尽');
    return false;
}

/** 兼容旧调用：把传入文档的字段覆盖到最新版本，写操作仍走真实冲突重试。 */
function putSetDbWithRetry(doc: UserSetType): Promise<boolean> {
    return updateSetDbWithRetry((latest) => {
        for (const [key, value] of Object.entries(doc)) {
            if (key === '_id' || key === '_rev') continue;
            (latest as any)[key] = cloneDeep(value);
        }
    });
}

function judgePutResult(doc: UserSetType, result: any): boolean {
    if (result && result.ok) {
        if (result.rev) doc._rev = result.rev;
        return true;
    }
    return false;
}


/**
 * 写入少量偏好字段；user-set 文档不存在时创建最小文档
 * （首次启动即关统计/确认告知这类场景，此时还没有任何设置可保存）
 */
function upsertSetDbFields(fields: Record<string, any>): Promise<boolean> {
    try {
        const db = getDbAdapter();
        const existing = getSetDb(true);
        if (!existing) {
            const doc = { _id: DB_KEY_USER_SET, ...fields } as UserSetType;
            normalizeFocusBgInDoc(doc);
            return db.promises.put(doc)
                .then((r) => !!r?.ok)
                .catch(() => false);
        }
        return updateSetDbWithRetry((doc) => {
            Object.assign(doc as any, cloneDeep(fields));
        });
    } catch (e) {
        // DB 适配器未就绪（测试/极早期启动）：放弃持久化，调用方已有 localStorage 兜底
        return Promise.resolve(false);
    }
}

/**
 * 将单个单词添加或更新到数据库中
 * @returns 无返回值
 * @param userSet
 */
async function addAndUpdateSetDb(userSet: UserSetType | null):Promise<DbReturn> {
    if (!userSet) {
        return { ok: false, error: true, message: 'UserSet is null' } as DbReturn;
    }
    // 不输出文档内容，避免泄漏用户配置的 API 密钥
    log.i('添加设置到数据库');
    // 转成字符串保存数据库,替换JSON.parse(JSON.stringify(word));
    // 商店版：密钥加密后再写入同步库（AES-GCM，见 secret-crypto.ts）
    const cleanedWord = await encryptSyncedSecrets(cloneDeep(userSet))
    // 专注背景图 dataURL 落本地缓存、只留引用标记，不进随账号同步的文档
    normalizeFocusBgInDoc(cleanedWord)
    const db = getDbAdapter();
    let result = await db.promises.put(cleanedWord);

    if (result.ok) {
        log.d("添加设置到数据库成功")
        // 保存成功, 更新文档版本
        userSet._rev = result.rev;
        return result;
    }
    // _rev 过期（悬浮窗/定时任务/多窗口先写过 user-set）时直接 put 会冲突失败，
    // 设置静默丢失——下次进入插件 App.vue 又用库里的旧值覆盖内存中的选择，
    // 表现就是"改了翻译引擎，再进来又变回去"。冲突时重读最新文档合并且重试。
    if (String(result.message || '').toLowerCase().includes('conflict')) {
        const retried = await putSetDbWithRetry(userSet);
        if (retried) {
            log.d('设置写入冲突，已重试写入成功');
            const latest = getSetDb(true) as UserSetType | null;
            if (latest?._rev) userSet._rev = latest._rev;
            return { id: DB_KEY_USER_SET, ok: true, rev: userSet._rev };
        }
        // 生产构建会抹掉 console.log，这里用 warn 才能在用户环境留痕
        console.warn('[user-set] 设置写入冲突且重试失败，本次修改可能未保存');
        return result;
    }
    console.warn('[user-set] 保存设置到数据库失败:', result.message);
    return result;
}



/**
 * 按id删除数据库中的单词
 * @param id
 */
function removeSetDb(id: string): void {
    const db = getDbAdapter();
    void db.promises.remove(id).then((result) => {
        if (result.ok) console.log("删除成功");
        else if (result.error) log.e(result.message || '删除失败');
    }).catch((e) => log.e('删除设置失败', e));
}





// 获取用户信息  昵称与头像
// const user = utools.getUser();
// if (user) {
//     console.log(user);
// }
export {getSetDb, addAndUpdateSetDb, removeSetDb, putSetDbWithRetry, updateSetDbWithRetry, upsertSetDbFields};
