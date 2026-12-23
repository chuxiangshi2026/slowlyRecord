#!/usr/bin/env node
/**
 * 远程内容目录与纯 TS SHA-256 双端同步（阶段 1，计划 §3.4 / §4.4）。
 * 桌面端为单一源，逐字节复制到移动端副本并加字节一致测试。
 * 用法：node scripts/sync-remote-content-catalog.cjs [--check]
 */
const fs = require('node:fs')
const path = require('node:path')

const ROOT = path.resolve(__dirname, '..')
const PAIRS = [
  ['src/constants/remote-content-catalog.json', 'mobile/src/data/remote-content-catalog.json'],
  ['src/utils/sha256.ts', 'mobile/src/utils/sha256.ts'],
]

const checkOnly = process.argv.includes('--check')
let ok = true
for (const [srcRel, dstRel] of PAIRS) {
  const src = path.join(ROOT, srcRel)
  const dst = path.join(ROOT, dstRel)
  const content = fs.readFileSync(src)
  if (checkOnly) {
    const same = fs.existsSync(dst) && content.equals(fs.readFileSync(dst))
    console.log(`[remote-catalog] ${same ? '一致' : '不一致'}: ${dstRel}`)
    if (!same) ok = false
  } else {
    fs.mkdirSync(path.dirname(dst), { recursive: true })
    fs.writeFileSync(dst, content)
    console.log(`[remote-catalog] 已同步: ${srcRel} -> ${dstRel}`)
  }
}
process.exit(ok ? 0 : 1)
