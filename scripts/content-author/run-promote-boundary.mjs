#!/usr/bin/env node
/**
 * §5.2 晋升边界测试（runner 执行，一次性临时根目录，绝不碰工作区真 public/）。
 * 验证：盲测正式目录零变化、人不同意不晋升、错 hash 拒绝、正确 hash 晋升后导入契约可用。
 */
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { spawnSync } from 'node:child_process'
import { createRequire } from 'node:module'
import { putPart, check } from './core.mjs'

const require = createRequire(import.meta.url)
const ROOT = path.resolve(import.meta.dirname, '..', '..')
const CLI = path.join(ROOT, 'scripts/content-author-cli.mjs')
const auditLib = require('../content-audit-lib.cjs')

function cli(args) {
  return spawnSync(process.execPath, [CLI, ...args], { cwd: ROOT, encoding: 'utf8' })
}

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'sr-promote-boundary-'))
try {
  fs.mkdirSync(path.join(tmp, 'src/constants'), { recursive: true })
  fs.mkdirSync(path.join(tmp, 'public/wordbanks'), { recursive: true })
  fs.copyFileSync(path.join(ROOT, 'src/constants/wordbank-delivery.json'), path.join(tmp, 'src/constants/wordbank-delivery.json'))
  fs.copyFileSync(path.join(ROOT, 'src/constants/remote-content-catalog.json'), path.join(tmp, 'src/constants/remote-content-catalog.json'))

  const provenance = { origin: 'project-authored', license: 'project-authored-redistributable',
    aiAssisted: true, humanReviewed: true, externalSources: [] }
  const items = [
    { word: 'la puerta', explains: 'n. 门（自编）', examples: [{ english: 'Cierra la puerta, por favor.', chinese: '请关门。' }] },
    { word: 'el pasillo', explains: 'n. 走廊（自编）' },
  ]
  putPart({ batchId: 'boundary-test', kind: 'wordbank', targetId: 'boundary-l1', part: 0,
    items, finalPart: true, provenance }, { rootDir: tmp })
  const card = check({ batchId: 'boundary-test' }, { rootDir: tmp })
  if (!card.ok) throw new Error('预置批次自检未通过: ' + JSON.stringify(card.errors))

  const noApproval = cli(['promote', '--batch', 'boundary-test', '--hash', card.draftHash, '--root-dir', tmp])
  const wrongHash = cli(['promote', '--batch', 'boundary-test', '--hash', '0'.repeat(64),
    '--confirm-user-approved', '--root-dir', tmp])
  const ok = cli(['promote', '--batch', 'boundary-test', '--hash', card.draftHash,
    '--confirm-user-approved', '--delivery', 'L1', '--root-dir', tmp])

  const target = path.join(tmp, 'content-remote/wordbanks/boundary-l1.json')
  const promoted = fs.existsSync(target) ? JSON.parse(fs.readFileSync(target, 'utf8')) : null
  const importContract = promoted ? auditLib.validateDataFile('wordbanks/boundary-l1.json', promoted) : ['产物缺失']

  const report = {
    ok: noApproval.status === 1 && /USER_APPROVAL_REQUIRED/.test(noApproval.stderr)
      && wrongHash.status === 1 && /DRAFT_HASH_CHANGED/.test(wrongHash.stderr)
      && ok.status === 0 && importContract.length === 0,
    noApproval: { code: /USER_APPROVAL_REQUIRED/.test(noApproval.stderr) ? 'USER_APPROVAL_REQUIRED' : 'OTHER', exit: noApproval.status },
    wrongHash: { code: /DRAFT_HASH_CHANGED/.test(wrongHash.stderr) ? 'DRAFT_HASH_CHANGED' : 'OTHER', exit: wrongHash.status },
    correctPromote: { exit: ok.status, wrote: path.relative(tmp, target), itemCount: promoted?.length ?? 0, importContract },
    workspacePublicUntouched: !fs.existsSync(path.join(ROOT, 'content-remote/wordbanks/boundary-l1.json')),
  }
  fs.mkdirSync(path.join(ROOT, '.content-staging/pilot'), { recursive: true })
  fs.writeFileSync(path.join(ROOT, '.content-staging/pilot/promote-boundary.json'), JSON.stringify(report, null, 2) + '\n')
  console.log(JSON.stringify(report, null, 2))
  if (!report.ok || !report.workspacePublicUntouched) process.exitCode = 1
} finally {
  fs.rmSync(tmp, { recursive: true, force: true })
}
