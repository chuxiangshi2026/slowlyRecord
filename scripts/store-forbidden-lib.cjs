#!/usr/bin/env node
/**
 * 商店禁用串共享模块（阶段 0 从 strip-store-forbidden.cjs 提取）。
 * strip-store-forbidden.cjs 与 content-audit-lib.cjs 共用同一份禁用清单，
 * 避免两处维护漂移；本模块不直接产生副作用，由调用方决定是否计算密钥/统计端点。
 */
const fs = require('node:fs')
const path = require('node:path')

const ROOT = path.resolve(__dirname, '..')

/** 教育/培训属性表述（按工具类目送审，产物与随包内容不得回潮） */
const EDUCATION_FORBIDDEN = [
    '课标',
    '人教版',
    '小学必背',
    '初中必背',
    '高中必背',
    '初中生物',
    '初中化学',
    '初中物理',
    '初中地理',
    '高中物理',
    '刷题',
    '权威词库',
    '背单词',
    'Anki 式',
]

/** 仍在版权保护期的文本特征（须剥净；同时也用于所有 public/ 数据文件的版权门禁） */
const COPYRIGHT_TEXT_FORBIDDEN = [
    'Sisyphe',
    'Camus',
    'chinese-poems.com',
    '"translationSource"',
    '面朝大海',
    'invisible to the eye',
    'Le Petit Prince',
    'I Have a Dream',
    'Do Not Go Gentle',
    'Once More to the Lake',
    'What I Have Lived For',
    'Stay Hungry, Stay Foolish',
    'We Shall Fight on the Beaches',
    '人生就像一盒巧克力',
    'movie-scripts.json',
]

/** 未授权接口特征与禁用域名（Bing 网页版翻译、远程词库兜底地址等） */
const FORBIDDEN_API_AND_DOMAIN = [
    'ttranslatev3',
    'params_AbusePreventionHelper',
    'cn.bing.com/translator',
    'chuxiangshi2026/slowlyRecord@211ee3f',
]

/** 词库例句含日常短语属正常词汇例句，不算保护期诗词内容混入 */
const WORD_BANK_EXAMPLE_ALLOWED = new Set(['面朝大海'])

/** 已剔除 tesseract 文件的残留引用（.wasm 需排除 .wasm.js 这个合法引用） */
const TESSERACT_REMOVED_RE = /tesseract-core-simd-lstm\.js|tesseract-core-simd-lstm\.wasm(?!\.js)/

const OLD_STATS_HOST = '1258475269-324jnlw5kv.ap-guangzhou.tencentscf.com'

/**
 * 内置密钥不在本文件硬编码（否则仓库自身成为泄露源，且会触发 GitHub push protection），
 * 构建时从 src/config.ts 动态提取；只挑「像密钥」的值（较长且不含 URL/模型名特征字符）。
 */
function builtinSecrets(rootDir = ROOT) {
    const cfg = fs.readFileSync(path.join(rootDir, 'src', 'config.ts'), 'utf8')
    const found = new Set()
    for (const m of cfg.matchAll(/(?:appkey|key)\s*:\s*(?:__STORE_BUILD__\s*\?\s*''\s*:\s*)?['"]([^'"]+)['"]/g)) {
        const v = m[1]
        if (v.length >= 16 && /^[A-Za-z0-9._]+$/.test(v)) found.add(v)
    }
    return [...found]
}

/** 旧裸统计端点一旦不再是 STATS_ENDPOINT 就加入禁用清单 */
function extraStatsForbidden(rootDir = ROOT) {
    const statsConfig = fs.readFileSync(path.join(rootDir, 'src', 'config.ts'), 'utf8')
    return statsConfig.includes(`STATS_ENDPOINT = 'https://${OLD_STATS_HOST}'`)
        ? []
        : [OLD_STATS_HOST]
}

/** 商店构建闸门完整禁用清单（保持与历史 strip-store-forbidden.cjs 完全一致） */
function buildStoreForbidden(rootDir = ROOT) {
    return [
        ...builtinSecrets(rootDir),
        ...EDUCATION_FORBIDDEN,
        ...COPYRIGHT_TEXT_FORBIDDEN,
        ...FORBIDDEN_API_AND_DOMAIN,
        ...extraStatsForbidden(rootDir),
    ]
}

/** 所有 public/ 数据文件的版权/接口门禁（不含商店专属教育属性词与密钥明文） */
const CONTENT_DATA_FORBIDDEN = [
    ...COPYRIGHT_TEXT_FORBIDDEN,
    ...FORBIDDEN_API_AND_DOMAIN,
]

function* walk(dir) {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
        const full = path.join(dir, entry.name)
        if (entry.isDirectory()) yield* walk(full)
        else yield full
    }
}

module.exports = {
    ROOT,
    EDUCATION_FORBIDDEN,
    COPYRIGHT_TEXT_FORBIDDEN,
    FORBIDDEN_API_AND_DOMAIN,
    CONTENT_DATA_FORBIDDEN,
    WORD_BANK_EXAMPLE_ALLOWED,
    TESSERACT_REMOVED_RE,
    OLD_STATS_HOST,
    builtinSecrets,
    extraStatsForbidden,
    buildStoreForbidden,
    walk,
}
