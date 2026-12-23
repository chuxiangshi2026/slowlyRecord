import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { spawnSync } from 'node:child_process'
import { Client } from '@modelcontextprotocol/sdk/client/index.js'
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js'
import { catalog, template, putPart, status, check, promote } from './core.mjs'

const ROOT = path.resolve(import.meta.dirname, '..', '..')
const SERVER = path.join(ROOT, 'scripts/mcp/content-author-server.mjs')
const CLI = path.join(ROOT, 'scripts/content-author-cli.mjs')
const TOOL_NAMES = [
  'content_catalog', 'content_template', 'content_draft_put_part', 'content_draft_status', 'content_draft_check',
]

function makeTestRoot() {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'sr-content-author-'))
  fs.mkdirSync(path.join(tmp, 'src/constants'), { recursive: true })
  fs.mkdirSync(path.join(tmp, 'public/wordbanks'), { recursive: true })
  fs.mkdirSync(path.join(tmp, 'archive/restricted-content'), { recursive: true })
  fs.copyFileSync(path.join(ROOT, 'src/constants/wordbank-delivery.json'), path.join(tmp, 'src/constants/wordbank-delivery.json'))
  fs.copyFileSync(path.join(ROOT, 'src/constants/remote-content-catalog.json'), path.join(tmp, 'src/constants/remote-content-catalog.json'))
  fs.writeFileSync(path.join(tmp, 'public/wordbanks/cet4.json'), JSON.stringify([
    { word: 'boarding pass', explains: '登机牌' },
  ]))
  // 测试侧只读受限归档样例（12 连续英文词）
  fs.writeFileSync(path.join(tmp, 'archive/restricted-content/sample.json'), JSON.stringify([
    { word: 'twelve consecutive english words are required here now to build a fingerprint test' },
  ]))
  return tmp
}

const provenance = {
  origin: 'project-authored', license: 'project-authored-redistributable',
  aiAssisted: true, humanReviewed: true, externalSources: [],
}
const items0 = [
  { word: 'la maleta', explains: 'n. 行李箱（自编）' },
  { word: 'el pasaporte', explains: 'n. 护照（自编）' },
]
const items1 = [
  { word: 'la puerta de embarque', explains: '登机口（自编）' },
]

function cli(args) {
  return spawnSync(process.execPath, [CLI, ...args], { cwd: ROOT, encoding: 'utf8' })
}

async function withClient(tmp, fn) {
  const transport = new StdioClientTransport({
    command: process.execPath,
    args: [SERVER],
    cwd: ROOT,
    env: { ...process.env, SR_CONTENT_ROOT_DIR: tmp },
    stderr: 'pipe',
  })
  const client = new Client({ name: 'content-author-test', version: '1.0.0' })
  await client.connect(transport)
  try { return await fn(client) } finally { await client.close() }
}

test('MCP 握手：恰好 5 个开发工具，无 promote / 任意路径写 / git', async () => {
  const tmp = makeTestRoot()
  try {
    await withClient(tmp, async (client) => {
      const { tools } = await client.listTools()
      assert.deepEqual(tools.map(t => t.name).sort(), [...TOOL_NAMES].sort())
      for (const t of tools) {
        assert.equal(t.inputSchema.additionalProperties, false)
        assert.equal(typeof t.annotations?.readOnlyHint, 'boolean')
        assert.ok(!/promote|git|push|write_file/i.test(t.name))
      }
    })
  } finally { fs.rmSync(tmp, { recursive: true, force: true }) }
})

test('完整流程：catalog → template → 两块 put_part（幂等）→ status → check', async () => {
  const tmp = makeTestRoot()
  try {
    await withClient(tmp, async (client) => {
      const cat = await client.callTool({ name: 'content_catalog', arguments: { kind: 'wordbank' } })
      assert.equal(cat.isError, undefined)
      assert.ok(cat.structuredContent.items.some(i => i.id === 'cet4'))
      const tpl = await client.callTool({ name: 'content_template', arguments: { kind: 'wordbank', delivery: 'L1' } })
      assert.equal(tpl.structuredContent.maxItemsPerPart, 50)

      const p0 = await client.callTool({ name: 'content_draft_put_part', arguments: {
        batchId: 'es-travel-v1', kind: 'wordbank', targetId: 'es-travel', part: 0,
        items: items0, finalPart: false, provenance,
      } })
      assert.equal(p0.structuredContent.acceptedCount, 2)
      assert.equal(p0.structuredContent.idempotent, false)
      const p0again = await client.callTool({ name: 'content_draft_put_part', arguments: {
        batchId: 'es-travel-v1', kind: 'wordbank', targetId: 'es-travel', part: 0,
        items: items0, provenance,
      } })
      assert.equal(p0again.structuredContent.idempotent, true)
      assert.equal(p0again.structuredContent.revision, p0.structuredContent.revision)

      const p1 = await client.callTool({ name: 'content_draft_put_part', arguments: {
        batchId: 'es-travel-v1', kind: 'wordbank', targetId: 'es-travel', part: 1,
        items: items1, finalPart: true,
      } })
      assert.equal(p1.structuredContent.completedParts.join(','), '0,1')

      const st = await client.callTool({ name: 'content_draft_status', arguments: { batchId: 'es-travel-v1' } })
      assert.equal(st.structuredContent.finalPart, 1)
      assert.deepEqual(st.structuredContent.missingParts, [])
      assert.equal(st.structuredContent.nextSuggestedPart, 2)

      const ck = await client.callTool({ name: 'content_draft_check', arguments: { batchId: 'es-travel-v1' } })
      assert.equal(ck.structuredContent.ok, true)
      assert.equal(ck.structuredContent.itemCount, 3)
      assert.match(ck.structuredContent.draftHash, /^[0-9a-f]{64}$/)
      assert.equal(ck.structuredContent.deliverySuggestion, 'L0')
    })
  } finally { fs.rmSync(tmp, { recursive: true, force: true }) }
})

test('负例全覆盖：路径逃逸、超块、非法 schema、许可篡改、危险键、超大请求后 server 仍正常', async () => {
  const tmp = makeTestRoot()
  try {
    await withClient(tmp, async (client) => {
      const call = (name, args) => client.callTool({ name, arguments: args })
      const badBatch = await call('content_draft_status', { batchId: '../../public' })
      assert.equal(badBatch.isError, true)
      assert.ok(badBatch.structuredContent.code)
      assert.ok(badBatch.structuredContent.issues[0]?.path)

      const badPart0 = await call('content_draft_put_part', {
        batchId: 'bad-a', kind: 'wordbank', targetId: 'bad-a', part: 0,
        items: Array.from({ length: 51 }, (_, i) => ({ word: `w${i}`, explains: '释义' })), provenance,
      })
      assert.equal(badPart0.isError, true)
      assert.equal(badPart0.structuredContent.code, 'INVALID_PARAMS')

      await call('content_draft_put_part', {
        batchId: 'prov-b', kind: 'wordbank', targetId: 'prov-b', part: 0, items: items0, provenance,
      })
      const changed = await call('content_draft_put_part', {
        batchId: 'prov-b', kind: 'wordbank', targetId: 'prov-b', part: 1, items: items1,
        provenance: { ...provenance, license: 'CC BY-NC 4.0' },
      })
      assert.equal(changed.isError, true)
      assert.equal(changed.structuredContent.code, 'PROVENANCE_CHANGED')

      const unsafe = await call('content_draft_put_part', {
        batchId: 'unsafe', kind: 'wordbank', targetId: 'unsafe', part: 0,
        items: JSON.parse('[{"word":"a","explains":"b","__proto__":{"polluted":true}}]'), provenance,
      })
      assert.equal(unsafe.isError, true)
      assert.equal(unsafe.structuredContent.code, 'UNSAFE_KEY')

      const huge = await call('content_draft_put_part', {
        batchId: 'huge', kind: 'wordbank', targetId: 'huge', part: 0,
        items: [{ word: 'x', explains: 'y'.repeat(300 * 1024) }], provenance,
      })
      assert.equal(huge.isError, true)
      assert.equal(huge.structuredContent.code, 'REQUEST_TOO_LARGE')

      // 上述错误后 server 仍可正常响应
      const ok = await call('content_draft_status', { batchId: 'prov-b' })
      assert.equal(ok.isError, undefined)
      assert.equal(ok.structuredContent.batchId, 'prov-b')
    })
  } finally { fs.rmSync(tmp, { recursive: true, force: true }) }
})

test('受限指纹与禁用内容在 check 阶段拦截，返回 code/issues', async () => {
  const tmp = makeTestRoot()
  try {
    putPart({ batchId: 'bad-copy', kind: 'wordbank', targetId: 'bad-copy', part: 0,
      items: [{ word: 'twelve consecutive english words are required here now to build a fingerprint test', explains: '命中' },
        { word: 'I Have a Dream', explains: '命中保护期' }], provenance,
    }, { rootDir: tmp })
    const auditLib = await import('../../scripts/content-audit-lib.cjs')
    const fps = auditLib.buildRestrictedFingerprints(tmp)
    assert.ok(fps.en.size > 0, `受限指纹库应非空: files=${fs.readdirSync(path.join(tmp, 'archive/restricted-content'))} en=${fps.en.size} zh=${fps.zh.size}`)
    const card = check({ batchId: 'bad-copy' }, { rootDir: tmp })
    assert.equal(card.ok, false)
    assert.ok(card.errors.some(e => e.message.includes('受限内容指纹')), JSON.stringify(card.errors))
    assert.ok(card.errors.some(e => e.message.includes('禁用内容命中')), JSON.stringify(card.errors))
  } finally { fs.rmSync(tmp, { recursive: true, force: true }) }
})

test('CLI promote：无确认/错 hash 拒绝，正确 hash 落盘到映射内路径；降级 CLI 全链路可用', () => {
  const tmp = makeTestRoot()
  try {
    const partFile = path.join(tmp, 'part0.json')
    fs.writeFileSync(partFile, JSON.stringify({
      batchId: 'cli-batch', kind: 'wordbank', targetId: 'cli-l1', part: 0, items: items0, finalPart: true, provenance,
    }))
    const put = cli(['put-part', '--file', partFile, '--root-dir', tmp])
    assert.equal(put.status, 0, put.stderr)
    const ck = cli(['check', '--batch', 'cli-batch', '--root-dir', tmp])
    assert.equal(ck.status, 0, ck.stderr)
    const card = JSON.parse(ck.stdout)
    assert.equal(card.ok, true)

    const noConfirm = cli(['promote', '--batch', 'cli-batch', '--hash', card.draftHash, '--root-dir', tmp])
    assert.equal(noConfirm.status, 1)
    assert.match(noConfirm.stderr, /USER_APPROVAL_REQUIRED/)
    const wrongHash = cli(['promote', '--batch', 'cli-batch', '--hash', '0'.repeat(64),
      '--confirm-user-approved', '--root-dir', tmp])
    assert.equal(wrongHash.status, 1)
    assert.match(wrongHash.stderr, /DRAFT_HASH_CHANGED/)

    const ok = cli(['promote', '--batch', 'cli-batch', '--hash', card.draftHash,
      '--confirm-user-approved', '--delivery', 'L1', '--root-dir', tmp])
    assert.equal(ok.status, 0, ok.stderr)
    const target = path.join(tmp, 'content-remote/wordbanks/cli-l1.json')
    assert.equal(JSON.parse(fs.readFileSync(target, 'utf8')).length, 2)
    assert.ok(!fs.existsSync(path.join(ROOT, 'content-remote/wordbanks/cli-l1.json')))
    // 降级 CLI 其余子命令
    assert.equal(cli(['catalog', '--root-dir', tmp]).status, 0)
    assert.equal(cli(['template', '--kind', 'wordbank', '--root-dir', tmp]).status, 0)
    assert.equal(cli(['status', '--batch', 'cli-batch', '--root-dir', tmp]).status, 0)
  } finally { fs.rmSync(tmp, { recursive: true, force: true }) }
})

function makeWordbookPack(id, opts = {}) {
  return {
    id, version: 1, name: `${id} 学习包`, description: '测试学习包', sourceDate: '2026-12-24',
    schemaVersion: 1, type: 'slowlyrecord-word-book',
    book: {
      name: `${id} 词集`, desc: '测试词集',
      chapters: [{
        name: '第一章', order: 1,
        pages: [{
          name: '第一页', order: 1, language: 'en',
          key: { type: 'text', value: '第一页' }, note: '页说明',
          words: opts.words || [
            { text: 'apricot', explains: '杏子' }, { text: 'plum', explains: '李子' },
          ],
        }],
      }],
    },
  }
}

function makeSampleBook(id, name, words) {
  return {
    id, name, desc: '测试书',
    chapters: [{
      id: `${id}_ch`, name: '第一章',
      pages: [{
        keySlug: `${id}_page`, keyType: 'text', keyValue: '示例页', note: '页说明',
        words: words.map((w, i) => ({ text: w, explains: `释义${i + 1}` })),
      }],
    }],
  }
}

function makeShortcutItem(i, extra = {}) {
  return {
    id: `sc-${i}`, category: 'Test', functionName: `功能${i}`, description: `说明${i}`,
    keys: ['Ctrl', 'A'], platform: 'common', ...extra,
  }
}

function putDraft(tmp, { batchId, kind, targetId, partsItems, provenance: prov = provenance }) {
  partsItems.forEach((items, idx) => {
    putPart({
      batchId, kind, targetId, part: idx, items,
      finalPart: idx === partsItems.length - 1,
      ...(idx === 0 ? { provenance: prov } : {}),
    }, { rootDir: tmp })
  })
  return check({ batchId }, { rootDir: tmp })
}

test('template：wordbook-pack 草稿为单个源包对象，不含 exportedAt，字段契约与真实源一致', () => {
  const tpl = template({ kind: 'wordbook-pack' })
  assert.ok(!/exportedAt/.test(tpl.shape), tpl.shape)
  assert.ok(tpl.items.includes('1 个元素') && tpl.items.includes('items[0]'), tpl.items)
  for (const f of ['id', 'version', 'name', 'description', 'sourceDate', 'schemaVersion', 'type', 'book', 'book.chapters', 'page.language', 'key.type', 'key.value', 'words']) {
    assert.ok(tpl.required.includes(f), `required 缺少 ${f}`)
  }
  assert.ok(/sourceDate/.test(tpl.fields.exportedAt))
  assert.equal(tpl.samples.length, 1)
  const sample = tpl.samples[0]
  assert.equal(sample.id, 'demo-pack')
  assert.ok(!('exportedAt' in sample))
  assert.equal(sample.book.chapters[0].pages[0].key.type, 'text')
  assert.ok(Array.isArray(sample.book.chapters[0].pages[0].words))
  assert.equal(tpl.maxFileBytes, 40 * 1024)

  const kTpl = template({ kind: 'knowledge-pack' })
  assert.ok(kTpl.items.includes('1 个元素'))
  assert.equal(kTpl.maxFileBytes, 30 * 1024)
  const sTpl = template({ kind: 'shortcut-pack' })
  assert.deepEqual(sTpl.fields.platform, ['win', 'mac', 'linux', 'common'])
  assert.ok(!sTpl.fields.platform.includes('windows'))
})

test('wordbook-pack：合法草稿通过 check，targetId 不一致/多元素被拒绝，promote 写单对象源包', () => {
  const tmp = makeTestRoot()
  try {
    const pack = makeWordbookPack('demo-pack')
    const card = putDraft(tmp, { batchId: 'wbp-ok', kind: 'wordbook-pack', targetId: 'demo-pack', partsItems: [[pack]] })
    assert.equal(card.ok, true, JSON.stringify(card.errors))
    assert.equal(card.itemCount, 1)
    assert.equal(card.deliverySuggestion, 'L1')
    assert.equal(card.overlapStats.internalDuplicates, 0)
    assert.ok(card.samples.length <= 5)
    const res = promote({ batchId: 'wbp-ok', hash: card.draftHash, confirmUserApproved: true }, { rootDir: tmp })
    assert.equal(res.wrote, 'scripts/data/wordbook-packs/demo-pack.json')
    const written = JSON.parse(fs.readFileSync(path.join(tmp, res.wrote), 'utf8'))
    assert.deepEqual(written, pack)
    assert.ok(!('exportedAt' in written))

    const badId = putDraft(tmp, { batchId: 'wbp-badid', kind: 'wordbook-pack', targetId: 'other-pack', partsItems: [[makeWordbookPack('demo-pack')]] })
    assert.equal(badId.ok, false)
    const idErr = badId.errors.find(e => e.path === 'items[0].id')
    assert.ok(idErr && idErr.message.includes('不一致'), JSON.stringify(badId.errors))

    const multi = putDraft(tmp, { batchId: 'wbp-two', kind: 'wordbook-pack', targetId: 'demo-pack', partsItems: [[makeWordbookPack('demo-pack'), makeWordbookPack('demo-pack')]] })
    assert.equal(multi.ok, false)
    assert.ok(multi.errors.some(e => e.path === 'items' && e.message.includes('1 个元素')))

    const badStruct = putDraft(tmp, { batchId: 'wbp-badstruct', kind: 'wordbook-pack', targetId: 'demo-pack', partsItems: [[(() => {
      const p = makeWordbookPack('demo-pack')
      p.book.chapters[0].pages[0].language = 'de'
      p.book.chapters[0].pages[0].key.type = 'unknown'
      p.book.chapters[0].pages[0].words = []
      return p
    })()]] })
    assert.equal(badStruct.ok, false)
    assert.ok(badStruct.errors.some(e => e.path.endsWith('.language')))
    assert.ok(badStruct.errors.some(e => e.path.endsWith('.key.type')))
    assert.ok(badStruct.errors.some(e => e.path.endsWith('.words')))
  } finally { fs.rmSync(tmp, { recursive: true, force: true }) }
})

test('knowledge-pack：只允许单个包对象、id 须等于 targetId、内部条目不重、超 30KB 报错且 promote 写单包', () => {
  const tmp = makeTestRoot()
  try {
    const pack = {
      id: 'demo-know', name: '示例知识包', description: '测试', ordered: true, usableAsPeg: false,
      items: [
        { id: 'demo-know-1', question: '问题一', answer: '答案一' },
        { id: 'demo-know-2', question: '问题二', answer: '答案二' },
      ],
    }
    const card = putDraft(tmp, { batchId: 'kn-ok', kind: 'knowledge-pack', targetId: 'demo-know', partsItems: [[pack]] })
    assert.equal(card.ok, true, JSON.stringify(card.errors))
    assert.equal(card.overlapStats.againstExistingRatio, 0)
    assert.equal(card.overlapStats.internalDuplicates, 0)
    const res = promote({ batchId: 'kn-ok', hash: card.draftHash, confirmUserApproved: true }, { rootDir: tmp })
    assert.equal(res.wrote, 'public/knowledgebanks/demo-know.json')
    assert.deepEqual(JSON.parse(fs.readFileSync(path.join(tmp, res.wrote), 'utf8')), pack)

    const badId = putDraft(tmp, { batchId: 'kn-badid', kind: 'knowledge-pack', targetId: 'other-know', partsItems: [[pack]] })
    assert.equal(badId.ok, false)
    assert.ok(badId.errors.some(e => e.path === 'items[0].id' && e.message.includes('不一致')))

    const multi = putDraft(tmp, { batchId: 'kn-two', kind: 'knowledge-pack', targetId: 'demo-know', partsItems: [[pack, pack]] })
    assert.equal(multi.ok, false)
    assert.ok(multi.errors.some(e => e.path === 'items' && e.message.includes('1 个元素')))

    const dup = { ...pack, items: [pack.items[0], { ...pack.items[0], question: '另一个问题' }] }
    const dupCard = putDraft(tmp, { batchId: 'kn-dup', kind: 'knowledge-pack', targetId: 'demo-know', partsItems: [[dup]] })
    assert.equal(dupCard.ok, false)
    assert.equal(dupCard.overlapStats.internalDuplicates, 1)

    const big = {
      ...pack, id: 'big-know',
      items: Array.from({ length: 100 }, (_, i) => ({ id: `big-know-${i}`, question: '问'.repeat(100), answer: '答'.repeat(100) })),
    }
    const bigCard = putDraft(tmp, { batchId: 'kn-big', kind: 'knowledge-pack', targetId: 'big-know', partsItems: [[big]] })
    assert.equal(bigCard.ok, false)
    assert.ok(bigCard.errors.some(e => e.code === 'BUDGET_EXCEEDED' && /30\d{3}|30720|字节/.test(e.message)), JSON.stringify(bigCard.errors))
  } finally { fs.rmSync(tmp, { recursive: true, force: true }) }
})

test('sample-book：按 name 合并保留旧书、新书追加，非数组目标拒绝覆盖，结构校验生效', () => {
  const tmp = makeTestRoot()
  try {
    const extraDir = path.join(tmp, 'scripts/data')
    fs.mkdirSync(extraDir, { recursive: true })
    const extraFile = path.join(extraDir, 'wordbook-samples-extra.json')
    const oldA = makeSampleBook('old_a', '旧书甲', ['alpha', 'beta', 'gamma', 'delta'])
    const oldB = makeSampleBook('old_b', '旧书乙', ['bank', 'bench', 'bridge', 'building'])
    fs.writeFileSync(extraFile, JSON.stringify([oldA, oldB], null, 2) + '\n')

    const updatedB = { ...makeSampleBook('old_b', '旧书乙', ['field', 'forest', 'flower', 'fountain']), desc: '替换后的乙书' }
    const newC = makeSampleBook('new_c', '新书丙', ['table', 'chair', 'window', 'door'])
    const card = putDraft(tmp, { batchId: 'sb-merge', kind: 'sample-book', targetId: 'sample-extra', partsItems: [[updatedB, newC]] })
    assert.equal(card.ok, true, JSON.stringify(card.errors))
    const res = promote({ batchId: 'sb-merge', hash: card.draftHash, confirmUserApproved: true }, { rootDir: tmp })
    assert.equal(res.wrote, 'scripts/data/wordbook-samples-extra.json')
    assert.equal(res.incomingBooks, 2)
    assert.equal(res.totalBooks, 3)
    const merged = JSON.parse(fs.readFileSync(extraFile, 'utf8'))
    assert.equal(merged.length, 3)
    assert.equal(merged[0].name, '旧书甲')
    assert.deepEqual(merged[0], oldA)
    assert.equal(merged[1].name, '旧书乙')
    assert.equal(merged[1].desc, '替换后的乙书')
    assert.equal(merged[2].name, '新书丙')
    assert.ok(!fs.existsSync(path.join(tmp, 'scripts/data/wordbook-samples-extra.json.json')))

    // 结构校验：word 不足 4 / keySlug 非法 / note 缺失
    const badBook = makeSampleBook('bad_book', '坏书', ['one', 'two', 'three'])
    badBook.chapters[0].pages[0].keySlug = 'Bad Slug'
    delete badBook.chapters[0].pages[0].note
    const badCard = putDraft(tmp, { batchId: 'sb-bad', kind: 'sample-book', targetId: 'sample-extra', partsItems: [[badBook]] })
    assert.equal(badCard.ok, false)
    assert.ok(badCard.errors.some(e => e.path.endsWith('.keySlug')))
    assert.ok(badCard.errors.some(e => e.path.endsWith('.words') && e.message.includes('4')))
    assert.ok(badCard.errors.some(e => e.path.endsWith('.note')))

    // 已有目标不是数组：拒绝覆盖
    fs.writeFileSync(extraFile, JSON.stringify({ not: 'array' }))
    const newD = makeSampleBook('new_d', '新书丁', ['river', 'lake', 'mountain', 'cloud'])
    const card2 = putDraft(tmp, { batchId: 'sb-badtarget', kind: 'sample-book', targetId: 'sample-extra', partsItems: [[newD]] })
    assert.equal(card2.ok, true, JSON.stringify(card2.errors))
    assert.throws(
      () => promote({ batchId: 'sb-badtarget', hash: card2.draftHash, confirmUserApproved: true }, { rootDir: tmp }),
      e => e.code === 'TARGET_NOT_ARRAY'
    )
    assert.deepEqual(JSON.parse(fs.readFileSync(extraFile, 'utf8')), { not: 'array' })
  } finally { fs.rmSync(tmp, { recursive: true, force: true }) }
})

test('shortcut-pack：结构/平台校验、30–80 条区间、重复 id、超 30KB 与 promote 写数组', () => {
  const tmp = makeTestRoot()
  try {
    const good = Array.from({ length: 30 }, (_, i) => makeShortcutItem(i))
    const card = putDraft(tmp, { batchId: 'sp-ok', kind: 'shortcut-pack', targetId: 'sc-demo', partsItems: [good] })
    assert.equal(card.ok, true, JSON.stringify(card.errors))
    assert.equal(card.warnings.filter(w => w.path === 'items').length, 0)
    assert.equal(card.overlapStats.againstExistingRatio, 0)
    const res = promote({ batchId: 'sp-ok', hash: card.draftHash, confirmUserApproved: true }, { rootDir: tmp })
    assert.equal(res.wrote, 'public/shortcuts/sc-demo.json')
    const written = JSON.parse(fs.readFileSync(path.join(tmp, res.wrote), 'utf8'))
    assert.ok(Array.isArray(written))
    assert.equal(written.length, 30)

    const short = Array.from({ length: 29 }, (_, i) => makeShortcutItem(i))
    const shortCard = putDraft(tmp, { batchId: 'sp-short', kind: 'shortcut-pack', targetId: 'sc-short', partsItems: [short] })
    assert.equal(shortCard.ok, true)
    assert.ok(shortCard.warnings.some(w => w.message.includes('30')))

    const over = Array.from({ length: 81 }, (_, i) => makeShortcutItem(i))
    const overCard = putDraft(tmp, {
      batchId: 'sp-over', kind: 'shortcut-pack', targetId: 'sc-over',
      partsItems: [over.slice(0, 30), over.slice(30, 60), over.slice(60)],
    })
    assert.equal(overCard.ok, false)
    assert.ok(overCard.errors.some(e => e.path === 'items' && e.message.includes('80')))

    const winPlatform = Array.from({ length: 30 }, (_, i) => makeShortcutItem(i, i === 0 ? { platform: 'windows' } : {}))
    const winCard = putDraft(tmp, { batchId: 'sp-win', kind: 'shortcut-pack', targetId: 'sc-win', partsItems: [winPlatform] })
    assert.equal(winCard.ok, false)
    assert.ok(winCard.errors.some(e => e.path === 'items[0].platform' && /win\|mac\|linux\|common/.test(e.message)))

    const dup = Array.from({ length: 30 }, (_, i) => makeShortcutItem(i, i === 29 ? { id: 'sc-0' } : {}))
    const dupCard = putDraft(tmp, { batchId: 'sp-dup', kind: 'shortcut-pack', targetId: 'sc-dup', partsItems: [dup] })
    assert.equal(dupCard.ok, false)
    assert.equal(dupCard.overlapStats.internalDuplicates, 1)

    const huge = Array.from({ length: 30 }, (_, i) => makeShortcutItem(i, { description: 'x'.repeat(1200) }))
    const hugeCard = putDraft(tmp, { batchId: 'sp-huge', kind: 'shortcut-pack', targetId: 'sc-huge', partsItems: [huge] })
    assert.equal(hugeCard.ok, false)
    assert.ok(hugeCard.errors.some(e => e.code === 'BUDGET_EXCEEDED' && e.message.includes('30720')), JSON.stringify(hugeCard.errors))
  } finally { fs.rmSync(tmp, { recursive: true, force: true }) }
})

test('wordbank：默认建议 L0/L1 保留；显式 L0 超 80KB 或 250 条报错；超 L1 5MB 硬顶报错', () => {
  const tmp = makeTestRoot()
  try {
    const bigL0Bytes = [{ word: 'bigword', explains: 'x'.repeat(90 * 1024) }]
    const cardBytes = putDraft(tmp, { batchId: 'wb-l0-bytes', kind: 'wordbank', targetId: 'wb-l0-bytes', partsItems: [bigL0Bytes] })
    assert.equal(cardBytes.ok, true, JSON.stringify(cardBytes.errors))
    assert.equal(cardBytes.deliverySuggestion, 'L1')
    const l0BytesCard = check({ batchId: 'wb-l0-bytes', delivery: 'L0' }, { rootDir: tmp })
    assert.equal(l0BytesCard.ok, false)
    assert.ok(l0BytesCard.errors.some(e => e.code === 'BUDGET_EXCEEDED' && e.message.includes('L0')))

    const many = Array.from({ length: 251 }, (_, i) => ({ word: `word${i}`, explains: '释义' }))
    const parts = []
    for (let i = 0; i < many.length; i += 50) parts.push(many.slice(i, i + 50))
    const cardCount = putDraft(tmp, { batchId: 'wb-l0-count', kind: 'wordbank', targetId: 'wb-l0-count', partsItems: parts })
    assert.equal(cardCount.ok, true, JSON.stringify(cardCount.errors))
    assert.equal(cardCount.deliverySuggestion, 'L1')
    const l0CountCard = check({ batchId: 'wb-l0-count', delivery: 'L0' }, { rootDir: tmp })
    assert.equal(l0CountCard.ok, false)
    assert.ok(l0CountCard.errors.some(e => e.code === 'BUDGET_EXCEEDED' && e.message.includes('250')))

    const overL1 = [{ word: 'hugeword', explains: 'x'.repeat(5 * 1024 * 1024) }]
    const cardL1 = putDraft(tmp, { batchId: 'wb-l1-huge', kind: 'wordbank', targetId: 'wb-l1-huge', partsItems: [overL1] })
    assert.equal(cardL1.ok, false)
    assert.ok(cardL1.estimatedBytes > 5 * 1024 * 1024)
    assert.ok(cardL1.errors.some(e => e.code === 'BUDGET_EXCEEDED' && e.message.includes(String(5 * 1024 * 1024))), JSON.stringify(cardL1.errors.slice(0, 2)))
    assert.ok(Buffer.byteLength(JSON.stringify(cardL1), 'utf8') <= 6 * 1024)
  } finally { fs.rmSync(tmp, { recursive: true, force: true }) }
})

test('大包 check 审阅卡 ≤6KB 且 samples 为精简投影、不含整包正文', () => {
  const tmp = makeTestRoot()
  try {
    const marker = `MARKER_${'z'.repeat(95)}_END`
    const bigPack = makeWordbookPack('big-pack', {
      words: Array.from({ length: 500 }, (_, i) => ({
        text: `word ${i} ${marker}`,
        explains: '示例释义'.repeat(20),
      })),
    })
    const card = putDraft(tmp, { batchId: 'big-pack-batch', kind: 'wordbook-pack', targetId: 'big-pack', partsItems: [[bigPack]] })
    assert.equal(card.ok, false)
    assert.ok(card.errors.some(e => e.code === 'BUDGET_EXCEEDED'))
    assert.equal(card.itemCount, 1)
    assert.equal(card.kind, 'wordbook-pack')
    assert.match(card.draftHash, /^[0-9a-f]{64}$/)
    const bytes = Buffer.byteLength(JSON.stringify(card), 'utf8')
    assert.ok(bytes <= 6 * 1024, `审阅卡 ${bytes} 字节超过 6KB`)
    assert.ok(!JSON.stringify(card).includes(marker), '审阅卡不应包含整包正文')
    assert.ok(card.samples.length >= 1 && card.samples.length <= 5)
    for (const sample of card.samples) {
      const text = typeof sample === 'string' ? sample : JSON.stringify(sample)
      assert.ok(text.length <= 200, `sample 超 200 字符: ${text.length}`)
    }

    // 多错误场景下 ok 仍由完整错误列表决定，且截断后 ≤6KB
    const badItems = Array.from({ length: 50 }, (_, i) => ({ word: `w${i}`, explains: '' }))
    const badCard = putDraft(tmp, { batchId: 'wb-many-errors', kind: 'wordbank', targetId: 'wb-many-errors', partsItems: [badItems] })
    assert.equal(badCard.ok, false)
    assert.ok(badCard.errors.length > 0)
    assert.ok(Buffer.byteLength(JSON.stringify(badCard), 'utf8') <= 6 * 1024)
  } finally { fs.rmSync(tmp, { recursive: true, force: true }) }
})
