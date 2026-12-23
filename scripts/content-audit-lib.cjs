#!/usr/bin/env node
/**
 * 内容版权与数据格式审计库（阶段 0，计划 §2.3）。
 * 供 scripts/check-content-licenses.cjs 与 src/utils/content-compliance.test.ts 共用。
 * 只读，不修改任何业务数据。
 */
const fs = require('node:fs')
const path = require('node:path')
const crypto = require('node:crypto')
const {
    ROOT,
    CONTENT_DATA_FORBIDDEN,
    WORD_BANK_EXAMPLE_ALLOWED,
    walk,
} = require('./store-forbidden-lib.cjs')

const DATA_EXTENSIONS = new Set(['.json'])
const PUBLIC_DOMAIN_FINGERPRINT_EXEMPT_IDS = new Set(['eng_essay_001', 'eng_essay_006'])
const RESTRICTED_DIR = 'archive/restricted-content'

/** 规范化词文本：小写、去首尾空白、合并内部空白；短语保留单词间单个空格 */
function normalizeWordKey(word) {
    return String(word ?? '').trim().toLowerCase().replace(/\s+/g, ' ')
}

/** 计算文件 SHA-256（hex） */
function sha256Hex(input) {
    return crypto.createHash('sha256').update(Buffer.isBuffer(input) ? input : Buffer.from(input, 'utf8')).digest('hex')
}

/** 从一段文本提取 12 连续英文词 / 20 连续中文字符指纹 */
function extractFingerprints(text, enN = 12, zhN = 20) {
    const s = String(text ?? '')
    const en = new Set()
    const zh = new Set()

    // 英文词序列（忽略大小写，允许撇号/连字符作为词内字符）
    const words = (s.toLowerCase().match(/[a-z][a-z'’-]*/g) || [])
    for (let i = 0; i + enN <= words.length; i++) {
        en.add(words.slice(i, i + enN).join(' '))
    }

    // 中文连续字符序列
    const zhRuns = s.match(/[\u4e00-\u9fff]+/g) || []
    for (const run of zhRuns) {
        for (let i = 0; i + zhN <= run.length; i++) {
            zh.add(run.slice(i, i + zhN))
        }
    }
    return { en, zh }
}

/** 遍历受限归档内所有字符串叶子，构建测试侧只读指纹库 */
function collectStrings(obj, out = []) {
    if (typeof obj === 'string') {
        if (obj.trim()) out.push(obj)
    } else if (Array.isArray(obj)) {
        for (const v of obj) collectStrings(v, out)
    } else if (obj && typeof obj === 'object') {
        for (const v of Object.values(obj)) collectStrings(v, out)
    }
    return out
}

function buildRestrictedFingerprints(rootDir = ROOT) {
    const dir = path.join(rootDir, RESTRICTED_DIR)
    const en = new Set()
    const zh = new Set()
    if (!fs.existsSync(dir)) return { en, zh }
    for (const file of walk(dir)) {
        if (!file.endsWith('.json')) continue
        let data
        try { data = JSON.parse(fs.readFileSync(file, 'utf8')) } catch { continue }
        for (const text of collectStrings(data)) {
            const fp = extractFingerprints(text)
            for (const x of fp.en) en.add(x)
            for (const x of fp.zh) zh.add(x)
        }
    }
    return { en, zh }
}

/** 检查一段文本是否命中受限指纹（12 连续英文词 / 20 连续中文字符） */
function checkRestrictedText(text, fingerprints) {
    const hits = []
    const fp = extractFingerprints(text)
    for (const x of fp.en) if (fingerprints.en.has(x)) hits.push(`en12:${x}`)
    for (const x of fp.zh) if (fingerprints.zh.has(x)) hits.push(`zh20:${x}`)
    return hits
}

/** 扫描禁用文本、保护期特征、禁用域名和接口特征 */
function checkForbiddenContent(content, relPath) {
    const hits = []
    for (const needle of CONTENT_DATA_FORBIDDEN) {
        if (WORD_BANK_EXAMPLE_ALLOWED.has(needle) && relPath.startsWith('wordbanks/')) continue
        if (content.includes(needle)) hits.push(needle)
    }
    return hits
}

/** 数据基础校验：返回 issue 字符串数组 */
function validateDataFile(relPath, data) {
    const issues = []
    // 词库顶层必须是数组（不能包 {metadata,items}）
    if (relPath.startsWith('wordbanks/') && !relPath.endsWith('/index.json')) {
        if (!Array.isArray(data)) {
            issues.push('顶层必须是数组（不能包 {metadata,items}）')
            return issues
        }
        const seen = new Set()
        data.forEach((item, idx) => {
            const prefix = `[${idx}]`
            if (!item || typeof item !== 'object') { issues.push(`${prefix} 不是对象`); return }
            const word = normalizeWordKey(item.word)
            if (!word) issues.push(`${prefix} word 为空`)
            else if (seen.has(word)) issues.push(`${prefix} 词库内重复: ${word}`)
            else seen.add(word)
            const explains = Array.isArray(item.explains) ? item.explains.join(';') : item.explains
            if (!String(explains ?? '').trim()) issues.push(`${prefix} explains 为空`)
            if (item.examples !== undefined) {
                if (!Array.isArray(item.examples) || item.examples.length === 0) {
                    issues.push(`${prefix} examples 必须是非空数组`)
                } else {
                    item.examples.forEach((ex, j) => {
                        if (!ex || typeof ex.english !== 'string' || !ex.english.trim() ||
                            typeof ex.chinese !== 'string' || !ex.chinese.trim()) {
                            issues.push(`${prefix}.examples[${j}] 必须是 {english,chinese} 非空结构`)
                        }
                    })
                }
            }
        })
    }
    // 诗词 translation 不新增机器译文
    if (relPath.startsWith('datafile/poetry/') && relPath.endsWith('.json') && !relPath.endsWith('/index.json')) {
        if (data && typeof data === 'object' && Array.isArray(data.poems)) {
            for (const poem of data.poems) {
                if (poem && typeof poem.translationSource === 'string' && poem.translationSource.trim()) {
                    issues.push(`诗词 ${poem.id} 含 translationSource 机器译文来源`)
                }
            }
        }
    }
    // bilingual.json 不新增 translation
    if (relPath === 'datafile/english/bilingual.json' && data && Array.isArray(data.items)) {
        for (const it of data.items) {
            if (it && 'translation' in it) issues.push(`bilingual ${it.id} 含 translation`)
        }
    }
    return issues
}

/** 读取存量基线（文件 -> sha256） */
function loadLegacyBaseline(rootDir = ROOT) {
    const file = path.join(rootDir, 'licenses', 'legacy-baseline.json')
    if (!fs.existsSync(file)) return {}
    const data = JSON.parse(fs.readFileSync(file, 'utf8'))
    return data.files || {}
}

/** 读取 licenses/datasets/*.json 溯源记录 */
function loadLicenseRecords(rootDir = ROOT) {
    const dir = path.join(rootDir, 'licenses', 'datasets')
    const records = []
    if (!fs.existsSync(dir)) return records
    for (const f of fs.readdirSync(dir)) {
        if (!f.endsWith('.json')) continue
        const rec = JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8'))
        rec._recordFile = `licenses/datasets/${f}`
        records.push(rec)
    }
    return records
}

/** 检查单条溯源记录的合规字段 */
function validateLicenseRecord(rec) {
    const errors = []
    const label = rec.id || rec._recordFile || 'unknown'
    if (!rec.id) errors.push(`${label}: 缺少 id`)
    if (!Array.isArray(rec.files) || rec.files.length === 0) errors.push(`${label}: files 必须是非空数组`)
    if (!rec.origin) errors.push(`${label}: 缺少 origin`)
    if (rec.humanReviewed !== true) errors.push(`${label}: humanReviewed 必须为 true`)
    if (rec.legacyBaseline === true && rec.origin !== 'legacy-baseline') {
        errors.push(`${label}: legacy 标记只能配合 origin=legacy-baseline`)
    }
    if (rec.storeAllowed === true) {
        for (const key of ['commercialAllowed', 'redistributionAllowed']) {
            if (rec[key] !== true) errors.push(`${label}: storeAllowed 要求 ${key}=true`)
        }
        for (const key of ['nonCommercial', 'shareAlike', 'noDerivatives']) {
            if (rec[key] !== false) errors.push(`${label}: storeAllowed 要求 ${key}=false`)
        }
    }
    const forbiddenLicenses = /^(cc[ -]?by[ -]?nc|cc[ -]?by[ -]?nd|cc[ -]?by[ -]?sa|unknown)/i
    if (typeof rec.license === 'string' && forbiddenLicenses.test(rec.license)) {
        errors.push(`${label}: 拒绝的许可证 ${rec.license}`)
    }
    for (const f of rec.files || []) {
        if (String(f).includes('archive/restricted-content')) {
            errors.push(`${label}: 禁止引用 archive/restricted-content 路径`)
        }
    }
    for (const src of rec.externalSources || []) {
        if (typeof src.proofFile === 'string' && src.proofFile.includes('archive/restricted-content')) {
            errors.push(`${label}: externalSources 禁止引用受限归档路径`)
        }
    }
    return errors
}

/**
 * 综合审计 public/ 下所有数据文件与 licenses/datasets 记录。
 * options: { restrictedRootDir?: string（受限归档所在根，默认 rootDir） }
 */
function auditContent(rootDir = ROOT, options = {}) {
    const errors = []
    const warnings = []
    const checkedFiles = []
    const publicDir = path.join(rootDir, 'public')
    const baseline = loadLegacyBaseline(rootDir)
    const records = loadLicenseRecords(rootDir)
    const fingerprints = buildRestrictedFingerprints(options.restrictedRootDir || rootDir)

    // 1. 溯源记录自身合规
    const covered = new Map()
    for (const rec of records) {
        errors.push(...validateLicenseRecord(rec))
        for (const f of rec.files || []) {
            covered.set(f.replace(/\\/g, '/'), rec)
        }
    }

    // 2. 遍历 public/ 数据文件（JSON）
    //    存量未改文件（在 legacy-baseline 且 SHA-256 一致且无 datasets 记录）只校验基线，
    //    不受新增规则追溯；所有新增/修改文件跑完整禁用文本、受限指纹、格式与溯源门禁。
    let baselineUnchanged = 0
    if (fs.existsSync(publicDir)) {
        for (const file of walk(publicDir)) {
            if (!DATA_EXTENSIONS.has(path.extname(file))) continue
            const rel = path.relative(rootDir, file).split(path.sep).join('/')
            const relInPublic = path.relative(publicDir, file).split(path.sep).join('/')
            checkedFiles.push(rel)
            const content = fs.readFileSync(file, 'utf8')
            const hash = sha256Hex(content)
            const rec = covered.get(rel)
            const baseHash = baseline[rel]
            const isUnchangedBaseline = Boolean(baseHash && baseHash === hash && !rec)

            if (isUnchangedBaseline) {
                baselineUnchanged++
                continue
            }

            // 禁用文本 / 保护期特征 / 禁用域名与接口特征
            for (const hit of checkForbiddenContent(content, relInPublic)) {
                errors.push(`${rel}: 禁用内容命中 -> ${hit}`)
            }

            let data
            try { data = JSON.parse(content) } catch (e) {
                errors.push(`${rel}: JSON 解析失败 ${e.message}`)
                continue
            }

            // 数据基础校验
            for (const issue of validateDataFile(relInPublic, data)) {
                errors.push(`${rel}: ${issue}`)
            }

            // 受限指纹（测试侧只读归档建 12 英文词 / 20 中文字符指纹）
            // famous-quotes.json 因整体名言模块下架入归档（非作品受保护）：培根《Of Studies》(1627) 与
            // 狄更斯《A Tale of Two Cities》(1859) 早已公版，仅豁免这两条公版条目的归档指纹比对，
            // 商店 FORBIDDEN 与禁用文本检查仍全量执行，其余条目与归档内容不受豁免影响。
            let stringsForFingerprint = collectStrings(data)
            if (rel === 'public/datafile/english/essays.json' && data && Array.isArray(data.items)) {
                stringsForFingerprint = []
                for (const item of data.items) {
                    if (!PUBLIC_DOMAIN_FINGERPRINT_EXEMPT_IDS.has(item?.id)) stringsForFingerprint.push(...collectStrings(item))
                }
            }
            for (const text of stringsForFingerprint) {
                const hits = checkRestrictedText(text, fingerprints)
                if (hits.length) {
                    errors.push(`${rel}: 命中受限内容指纹 -> ${hits.slice(0, 3).join(', ')}`)
                    break
                }
            }

            // 溯源覆盖：新增或被修改文件必须有 datasets 记录
            if (rec && rec.legacyBaseline === true) {
                errors.push(`${rel}: 新增内容禁止挂 legacy-baseline 标记`)
            } else if (rec) {
                if (rec.humanReviewed !== true) errors.push(`${rel}: 溯源记录缺少 humanReviewed:true`)
            } else if (!baseHash) {
                errors.push(`${rel}: 缺少 licenses/datasets 溯源记录`)
            } else if (baseHash !== hash) {
                errors.push(`${rel}: 存量文件已修改，须补 licenses/datasets 溯源记录`)
            }
        }
    }

    // 3. NOTICE 与 public/NOTICE 字节一致
    const notice = path.join(rootDir, 'NOTICE')
    const pubNotice = path.join(rootDir, 'public', 'NOTICE')
    if (fs.existsSync(notice) && fs.existsSync(pubNotice)) {
        const a = fs.readFileSync(notice)
        const b = fs.readFileSync(pubNotice)
        if (!a.equals(b)) errors.push('NOTICE 与 public/NOTICE 字节不一致')
    } else {
        warnings.push('NOTICE 或 public/NOTICE 缺失')
    }

    return {
        ok: errors.length === 0,
        errors,
        warnings,
        checkedFileCount: checkedFiles.length,
        baselineUnchanged,
        recordCount: records.length,
    }
}

module.exports = {
    normalizeWordKey,
    sha256Hex,
    extractFingerprints,
    collectStrings,
    buildRestrictedFingerprints,
    checkRestrictedText,
    checkForbiddenContent,
    validateDataFile,
    loadLegacyBaseline,
    loadLicenseRecords,
    validateLicenseRecord,
    auditContent,
}
