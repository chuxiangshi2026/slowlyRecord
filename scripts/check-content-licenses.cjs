#!/usr/bin/env node
/**
 * 内容版权与溯源审计 CLI（阶段 0，计划 §2.3 / §9.1）。
 * 用法：node scripts/check-content-licenses.cjs [--json]
 */
const { auditContent, ROOT } = require('./content-audit-lib.cjs')

const asJson = process.argv.includes('--json')
const result = auditContent(ROOT)

if (asJson) {
    console.log(JSON.stringify(result, null, 2))
} else {
    console.log(`[content-audit] 扫描 ${result.checkedFileCount} 个 public/ 数据文件（存量基线未改 ${result.baselineUnchanged} 个），${result.recordCount} 条溯源记录`)
    for (const w of result.warnings) console.warn(`[content-audit] 警告: ${w}`)
    if (result.errors.length) {
        console.error(`[content-audit] 发现 ${result.errors.length} 项问题：`)
        for (const e of result.errors) console.error(`  - ${e}`)
    } else {
        console.log('[content-audit] 通过：无禁用内容、受限指纹命中、格式错误或溯源缺失')
    }
}

process.exit(result.ok ? 0 : 1)
