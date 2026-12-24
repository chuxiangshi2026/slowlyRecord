import { test } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import crypto from 'node:crypto'
import { fileURLToPath } from 'node:url'
import { prepareRemoteRelease } from './prepare-remote-release.mjs'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const ROOT = path.resolve(__dirname, '..')
const COMMIT = 'a'.repeat(40)
const SCENES = ['travel-scenarios', 'medical-scenarios', 'workplace-communication', 'emergency-help']

function sha256(buf) {
  return crypto.createHash('sha256').update(buf).digest('hex')
}

/** 在临时目录构造最小仓库（真实 4 个场景 JSON + 元数据 + 溯源 + 目录 + 同步脚本） */
function makeTempRoot({ scenes = SCENES, dropLicenseFor = null } = {}) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'sr-release-'))
  fs.mkdirSync(path.join(dir, 'src', 'utils'), { recursive: true })
  fs.mkdirSync(path.join(dir, 'src', 'constants'), { recursive: true })
  fs.mkdirSync(path.join(dir, 'public', 'wordbanks'), { recursive: true })
  fs.mkdirSync(path.join(dir, 'licenses', 'datasets'), { recursive: true })
  fs.mkdirSync(path.join(dir, 'scripts'), { recursive: true })
  fs.copyFileSync(path.join(ROOT, 'src/utils/wordbank-service.ts'), path.join(dir, 'src/utils/wordbank-service.ts'))
  fs.copyFileSync(path.join(ROOT, 'src/constants/wordbank-delivery.json'), path.join(dir, 'src/constants/wordbank-delivery.json'))
  fs.writeFileSync(path.join(dir, 'src/constants/remote-content-catalog.json'), JSON.stringify({
    version: 1, note: 'fixture', items: [],
  }, null, 2))
  fs.copyFileSync(path.join(ROOT, 'scripts/content-audit-lib.cjs'), path.join(dir, 'scripts/content-audit-lib.cjs'))
  fs.copyFileSync(path.join(ROOT, 'scripts/store-forbidden-lib.cjs'), path.join(dir, 'scripts/store-forbidden-lib.cjs'))
  fs.writeFileSync(path.join(dir, 'scripts/sync-remote-content-catalog.cjs'),
    "console.log('[fixture sync] noop')\n")
  for (const id of scenes) {
    fs.copyFileSync(path.join(ROOT, `public/wordbanks/${id}.json`), path.join(dir, `public/wordbanks/${id}.json`))
    const recFile = {
      'travel-scenarios': 'wordbank-travel-scenarios.json',
      'medical-scenarios': 'wordbank-medical-scenarios.json',
      'workplace-communication': 'wordbank-workplace-communication.json',
      'emergency-help': 'wordbank-emergency-help.json',
    }[id]
    if (dropLicenseFor === id) continue
    const rec = JSON.parse(fs.readFileSync(path.join(ROOT, 'licenses/datasets', recFile), 'utf8'))
    fs.writeFileSync(path.join(dir, 'licenses/datasets', recFile), JSON.stringify(rec, null, 2))
  }
  return dir
}

function readCatalog(dir) {
  return JSON.parse(fs.readFileSync(path.join(dir, 'src/constants/remote-content-catalog.json'), 'utf8'))
}

/** 按实际文件的 bytes/sha 构造 mock fetch：命中指定 URL 前缀返回 200 与内容 */
function makeFetchForFiles(dir, files, { statusOverride = {}, contentOverride = {}, onRequest } = {}) {
  const bodies = new Map()
  for (const rel of files) {
    const buf = fs.readFileSync(path.join(dir, rel))
    const name = path.posix.basename(rel)
    const override = contentOverride[name]
    bodies.set(name, override ? Buffer.from(override) : buf)
  }
  return async (url) => {
    if (onRequest) onRequest(url)
    const m = String(url).match(/slowlyRecord@[0-9a-f]{40}\/(.+)$/)
    const rel = m ? m[1] : ''
    const name = path.posix.basename(rel)
    if (statusOverride[name]) {
      return { status: statusOverride[name], ok: false, arrayBuffer: async () => new ArrayBuffer(0) }
    }
    if (!bodies.has(name)) return { status: 404, ok: false, arrayBuffer: async () => new ArrayBuffer(0) }
    const buf = bodies.get(name)
    return {
      status: 200,
      ok: true,
      arrayBuffer: async () => buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength),
    }
  }
}

test('验证通过才写入目录：4 个场景全部通过后 upsert 且按 id 排序', async () => {
  const dir = makeTempRoot()
  try {
    const files = SCENES.map((id) => `public/wordbanks/${id}.json`)
    const logs = []
    const res = await prepareRemoteRelease({
      rootDir: dir,
      commit: COMMIT,
      stock: true,
      ids: SCENES,
      log: (m) => logs.push(m),
      syncCatalog: false,
      fetchImpl: makeFetchForFiles(dir, files),
    })
    assert.equal(res.written, true)
    assert.equal(res.items.length, 4)
    const catalog = readCatalog(dir)
    assert.equal(catalog.note, 'fixture')
    assert.equal(catalog.items.length, 4)
    assert.deepEqual(catalog.items.map((it) => it.id), [...SCENES].sort())
    for (const item of catalog.items) {
      const buf = fs.readFileSync(path.join(dir, item.file))
      assert.equal(item.bytes, buf.byteLength)
      assert.equal(item.sha256, sha256(buf))
      assert.equal(item.wordCount, JSON.parse(buf.toString('utf8')).length)
      assert.equal(item.dataCommit, COMMIT)
      assert.equal(item.kind, 'wordbank')
      assert.equal(item.language, 'en')
      assert.equal(item.category, 'scene')
      assert.equal(item.version, 1)
      assert.equal(item.storeRemoteApproved, false)
      assert.equal(item.licenseId, `wordbank:${item.id}`)
      assert.equal(item.name.length > 0, true)
    }
  } finally {
    fs.rmSync(dir, { recursive: true, force: true })
  }
})

test('dry-run 零写入：打印待写条目但目录文件保持原样', async () => {
  const dir = makeTempRoot()
  try {
    const before = fs.readFileSync(path.join(dir, 'src/constants/remote-content-catalog.json'))
    const files = SCENES.map((id) => `public/wordbanks/${id}.json`)
    const logs = []
    const res = await prepareRemoteRelease({
      rootDir: dir,
      commit: COMMIT,
      stock: true,
      ids: SCENES,
      dryRun: true,
      log: (m) => logs.push(m),
      syncCatalog: false,
      fetchImpl: makeFetchForFiles(dir, files),
    })
    assert.equal(res.dryRun, true)
    assert.equal(res.written, false)
    assert.equal(res.items.length, 4)
    assert.equal(logs.filter((m) => m.includes('dry-run item:')).length, 4)
    assert.deepEqual(fs.readFileSync(path.join(dir, 'src/constants/remote-content-catalog.json')), before)
  } finally {
    fs.rmSync(dir, { recursive: true, force: true })
  }
})

test('CDN 404 不写目录', async () => {
  const dir = makeTempRoot()
  try {
    const before = fs.readFileSync(path.join(dir, 'src/constants/remote-content-catalog.json'))
    const files = SCENES.map((id) => `public/wordbanks/${id}.json`)
    await assert.rejects(
      () => prepareRemoteRelease({
        rootDir: dir,
        commit: COMMIT,
        stock: true,
        ids: SCENES,
        timeoutMs: 1000,
        log: () => {},
        syncCatalog: false,
        fetchImpl: makeFetchForFiles(dir, files, { statusOverride: { 'travel-scenarios.json': 404 } }),
      }),
      /CDN 实测未通过/
    )
    assert.deepEqual(fs.readFileSync(path.join(dir, 'src/constants/remote-content-catalog.json')), before)
  } finally {
    fs.rmSync(dir, { recursive: true, force: true })
  }
})

test('CDN 返回内容被篡改（字节数不符 / 同长度 SHA 不符）不写目录', async () => {
  const dir = makeTempRoot()
  try {
    const before = fs.readFileSync(path.join(dir, 'src/constants/remote-content-catalog.json'))
    const files = SCENES.map((id) => `public/wordbanks/${id}.json`)
    const original = fs.readFileSync(path.join(dir, 'public/wordbanks/medical-scenarios.json'), 'utf8')
    // 同长度篡改：替换一个字母，字节数一致但 SHA 不符
    const sameLength = original.replace('I have had', 'I hale had')
    assert.equal(Buffer.byteLength(sameLength), Buffer.byteLength(original))
    for (const [label, contentOverride] of [
      ['shorter-bytes', { 'medical-scenarios.json': JSON.stringify([{ word: 'tampered', explains: 'x' }]) }],
      ['same-bytes-sha', { 'medical-scenarios.json': sameLength }],
    ]) {
      await assert.rejects(
        () => prepareRemoteRelease({
          rootDir: dir,
          commit: COMMIT,
          stock: true,
          ids: SCENES,
          timeoutMs: 1000,
          log: () => {},
          syncCatalog: false,
          fetchImpl: makeFetchForFiles(dir, files, { contentOverride }),
        }),
        /CDN 实测未通过/,
        label
      )
      assert.deepEqual(fs.readFileSync(path.join(dir, 'src/constants/remote-content-catalog.json')), before)
    }
  } finally {
    fs.rmSync(dir, { recursive: true, force: true })
  }
})

test('未验证（缺溯源）直接报错且不发请求、不写目录', async () => {
  const dir = makeTempRoot({ dropLicenseFor: 'emergency-help' })
  try {
    const before = fs.readFileSync(path.join(dir, 'src/constants/remote-content-catalog.json'))
    let requests = 0
    await assert.rejects(
      () => prepareRemoteRelease({
        rootDir: dir,
        commit: COMMIT,
        stock: true,
        ids: SCENES,
        log: () => {},
        syncCatalog: false,
        fetchImpl: makeFetchForFiles(dir, SCENES.map((id) => `public/wordbanks/${id}.json`), {
          onRequest: () => { requests++ },
        }),
      }),
      /缺少溯源记录/
    )
    assert.equal(requests, 0)
    assert.deepEqual(fs.readFileSync(path.join(dir, 'src/constants/remote-content-catalog.json')), before)
  } finally {
    fs.rmSync(dir, { recursive: true, force: true })
  }
})

test('幂等 upsert：重复执行不产生重复条目，保留已有其他项并按 id 排序', async () => {
  const dir = makeTempRoot()
  try {
    const catalogPath = path.join(dir, 'src/constants/remote-content-catalog.json')
    fs.writeFileSync(catalogPath, JSON.stringify({
      version: 1,
      note: 'keep-me',
      items: [{
        id: 'other-bank', kind: 'wordbank', name: '其他', language: 'en', category: 'exam', version: 1,
        file: 'public/wordbanks/other-bank.json', wordCount: 1, bytes: 1, sha256: 'b'.repeat(64),
        dataCommit: 'c'.repeat(40), licenseId: 'wordbank:other-bank', storeRemoteApproved: false,
      }],
    }, null, 2))
    const files = SCENES.map((id) => `public/wordbanks/${id}.json`)
    const run = () => prepareRemoteRelease({
      rootDir: dir, commit: COMMIT, stock: true, ids: SCENES, log: () => {}, syncCatalog: false,
      fetchImpl: makeFetchForFiles(dir, files),
    })
    await run()
    const first = readCatalog(dir)
    assert.equal(first.items.length, 5)
    assert.equal(first.note, 'keep-me')
    await run()
    const second = readCatalog(dir)
    assert.equal(second.items.length, 5)
    assert.deepEqual(second, first)
    assert.deepEqual(second.items.map((it) => it.id), [...SCENES, 'other-bank'].sort())
  } finally {
    fs.rmSync(dir, { recursive: true, force: true })
  }
})

test('默认目标为 content-remote/wordbanks/ 下全部 .json；commit 非 40 位 hex 直接拒绝', async () => {
  const dir = makeTempRoot({ scenes: [] })
  try {
    fs.mkdirSync(path.join(dir, 'content-remote', 'wordbanks'), { recursive: true })
    fs.copyFileSync(path.join(ROOT, 'content-remote/wordbanks/rental-daily.json'),
      path.join(dir, 'content-remote/wordbanks/rental-daily.json'))
    fs.writeFileSync(path.join(dir, 'licenses/datasets/wordbank-rental-daily.json'),
      JSON.stringify({
        id: 'wordbank:rental-daily', kind: 'wordbank', files: ['content-remote/wordbanks/rental-daily.json'],
        origin: 'project-authored', license: 'project-authored-redistributable',
        commercialAllowed: true, redistributionAllowed: true, nonCommercial: false, shareAlike: false,
        noDerivatives: false, storeAllowed: false, humanReviewed: true,
      }))
    // content-remote 的 rental-daily 已扩到 200 条，与 service 元数据一致
    const res = await prepareRemoteRelease({
      rootDir: dir, commit: COMMIT, log: () => {}, syncCatalog: false,
      fetchImpl: makeFetchForFiles(dir, ['content-remote/wordbanks/rental-daily.json']),
    })
    assert.deepEqual(res.items.map((it) => it.id), ['rental-daily'])
    assert.equal(res.items[0].file, 'content-remote/wordbanks/rental-daily.json')
    assert.equal(res.items[0].wordCount, 200)

    await assert.rejects(
      () => prepareRemoteRelease({ rootDir: dir, commit: 'master', log: () => {}, syncCatalog: false }),
      /40 位十六进制/
    )
    await assert.rejects(
      () => prepareRemoteRelease({ rootDir: dir, commit: COMMIT, files: ['../etc/passwd.json'], log: () => {}, syncCatalog: false }),
      /非法目标路径/
    )
  } finally {
    fs.rmSync(dir, { recursive: true, force: true })
  }
})

test('镜像容灾：主域 502 时尝试 fastly / jsd.onmicrosoft.cn 且 commit/path 不变', async () => {
  const dir = makeTempRoot()
  try {
    const files = SCENES.map((id) => `public/wordbanks/${id}.json`)
    const ok = makeFetchForFiles(dir, files)
    const seen = []
    const fetchImpl = async (url) => {
      seen.push(String(url))
      if (String(url).startsWith('https://cdn.jsdelivr.net')) {
        return { status: 502, ok: false, arrayBuffer: async () => new ArrayBuffer(0) }
      }
      return ok(url)
    }
    const res = await prepareRemoteRelease({
      rootDir: dir, commit: COMMIT, stock: true, ids: SCENES, log: () => {}, syncCatalog: false,
      fetchImpl,
    })
    assert.equal(res.items.length, 4)
    assert.ok(seen.some((u) => u.startsWith('https://fastly.jsdelivr.net/gh/chuxiangshi2026/slowlyRecord@' + COMMIT + '/')))
    for (const u of seen) {
      assert.match(u, new RegExp(`slowlyRecord@${COMMIT}/public/wordbanks/[a-z-]+\\.json$`))
    }
  } finally {
    fs.rmSync(dir, { recursive: true, force: true })
  }
})

test('--map 映射文件名与目录 id 不一致的扩充库（-plus）', async () => {
  const dir = makeTempRoot({ scenes: [] })
  try {
    fs.mkdirSync(path.join(dir, 'content-remote', 'wordbanks'), { recursive: true })
    fs.copyFileSync(path.join(ROOT, 'content-remote/wordbanks/ja-common-phrases.json'),
      path.join(dir, 'content-remote/wordbanks/ja-common-phrases.json'))
    fs.writeFileSync(path.join(dir, 'licenses/datasets/remote-wordbank-multi-ja-common-phrases.json'),
      JSON.stringify({
        id: 'wordbank:remote-multi-ja-common-phrases', kind: 'wordbank',
        files: ['content-remote/wordbanks/ja-common-phrases.json'],
        origin: 'project-authored', license: 'project-authored-redistributable',
        commercialAllowed: true, redistributionAllowed: true, nonCommercial: false, shareAlike: false,
        noDerivatives: false, storeAllowed: false, humanReviewed: true,
      }))

    // 不映射时 basename=ja-common-phrases，元数据 wordCount 157 与 260 条文件不符，必须报错
    await assert.rejects(
      () => prepareRemoteRelease({ rootDir: dir, commit: COMMIT, log: () => {}, syncCatalog: false,
        fetchImpl: makeFetchForFiles(dir, ['content-remote/wordbanks/ja-common-phrases.json']) }),
      /wordCount/
    )

    const res = await prepareRemoteRelease({
      rootDir: dir, commit: COMMIT, log: () => {}, syncCatalog: false,
      maps: ['ja-common-phrases-plus=content-remote/wordbanks/ja-common-phrases.json'],
      fetchImpl: makeFetchForFiles(dir, ['content-remote/wordbanks/ja-common-phrases.json']),
    })
    assert.equal(res.items.length, 1)
    const item = res.items[0]
    assert.equal(item.id, 'ja-common-phrases-plus')
    assert.equal(item.file, 'content-remote/wordbanks/ja-common-phrases.json')
    assert.equal(item.wordCount, 260)
    assert.equal(item.licenseId, 'wordbank:remote-multi-ja-common-phrases')
    assert.equal(item.category, 'multilingual-phrase')
    assert.equal(item.name, '日语常用短语·扩充版')
    assert.equal(readCatalog(dir).items[0].id, 'ja-common-phrases-plus')

    await assert.rejects(
      () => prepareRemoteRelease({ rootDir: dir, commit: COMMIT, log: () => {}, syncCatalog: false,
        maps: ['bad format without equals'] }),
      /--map 格式/
    )
    await assert.rejects(
      () => prepareRemoteRelease({ rootDir: dir, commit: COMMIT, log: () => {}, syncCatalog: false,
        maps: ['../evil=content-remote/wordbanks/ja-common-phrases.json'] }),
      /非法词库 id/
    )
  } finally {
    fs.rmSync(dir, { recursive: true, force: true })
  }
})
