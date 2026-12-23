#!/usr/bin/env node
/**
 * 内容生产 CLI（计划 §4.4）：人/CI/MCP 不可用时的降级调用与唯一正式晋升入口。
 * 用法：node scripts/content-author-cli.mjs <catalog|template|put-part|status|check|promote> [options]
 * 除 promote 外都可安全给 AI 直接跑；promote 须 --hash <64hex> --confirm-user-approved。
 */
import fs from 'node:fs'
import path from 'node:path'
import {
  catalog, template, putPart, status, check, promote, toErrorPayload,
} from './content-author/core.mjs'

function parseArgs(argv) {
  const out = { _: [] }
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i]
    if (a.startsWith('--')) {
      const key = a.slice(2)
      const next = argv[i + 1]
      if (next === undefined || next.startsWith('--')) out[key] = true
      else { out[key] = next; i++ }
    } else out._.push(a)
  }
  return out
}

const args = parseArgs(process.argv.slice(2))
const cmd = args._[0]
const ctx = { rootDir: args['root-dir'] ? path.resolve(args['root-dir']) : undefined }
const strip = (o) => { const { _, ...rest } = o; delete rest['root-dir']; delete rest['confirm-user-approved']; delete rest['replace-source-json']; return rest }

try {
  let result
  if (cmd === 'catalog') result = catalog(strip(args), ctx)
  else if (cmd === 'template') result = template(strip(args), ctx)
  else if (cmd === 'put-part') {
    if (!args.file) throw Object.assign(new Error('缺少 --file'), { code: 'INVALID_PARAMS', issues: [{ path: 'file', message: '必填' }] })
    result = putPart(JSON.parse(fs.readFileSync(args.file, 'utf8')), ctx)
  } else if (cmd === 'status') result = status({ batchId: args.batch }, ctx)
  else if (cmd === 'check') result = check({ batchId: args.batch }, ctx)
  else if (cmd === 'promote') {
    result = promote({
      batchId: args.batch,
      hash: args.hash,
      confirmUserApproved: args['confirm-user-approved'] === true,
      replaceSourceJson: args['replace-source-json'] === true,
      delivery: args.delivery,
    }, ctx)
  } else {
    throw Object.assign(new Error(`未知子命令: ${cmd || '(空)'}`), {
      code: 'INVALID_COMMAND',
      issues: [{ path: '$', message: '支持 catalog|template|put-part|status|check|promote' }],
    })
  }
  console.log(JSON.stringify(result, null, 2))
} catch (e) {
  const err = toErrorPayload(e)
  console.error(`[content-author-cli] ${err.code}: ${err.issues[0]?.message || e.message}`)
  if (err.issues.length > 1) console.error(JSON.stringify(err.issues, null, 2))
  process.exit(1)
}
