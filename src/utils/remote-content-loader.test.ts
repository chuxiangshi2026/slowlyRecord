import { describe, it, expect, vi, beforeEach } from 'vitest'
import fs from 'node:fs'
import path from 'node:path'
import { sha256Hex, sha256HexUtf8, utf8Encode } from './sha256'
import {
  downloadRemoteWordbank,
  previewRemoteWordbank,
  remoteUrlVariants,
  validateCatalogItem,
  RemoteContentError,
  type RemoteContentItem,
} from './remote-content-loader'

const ROOT = path.resolve(__dirname, '..', '..')

function makePayload(words: Array<{ word: string; explains: string }>) {
  const text = JSON.stringify(words)
  const bytes = utf8Encode(text)
  return { text, bytes, sha256: sha256Hex(bytes) }
}

function makeItem(payload: ReturnType<typeof makePayload>, overrides: Partial<RemoteContentItem> = {}): RemoteContentItem {
  return {
    id: 'es-b1',
    kind: 'wordbank',
    name: '西语 B1 核心词（自编）',
    language: 'es',
    category: 'level',
    version: 1,
    file: 'content-remote/wordbanks/es-b1.json',
    wordCount: 3,
    bytes: payload.bytes.byteLength,
    sha256: payload.sha256,
    dataCommit: 'a'.repeat(40),
    licenseId: 'content:wordbank:es-b1',
    storeRemoteApproved: false,
    ...overrides,
  }
}

function mockFetch(payload: Uint8Array | string, status = 200) {
  const buf = typeof payload === 'string' ? utf8Encode(payload) : payload
  return vi.fn(async () => ({
    ok: status === 200,
    status,
    arrayBuffer: async () => buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength),
  })) as unknown as typeof fetch
}

describe('L1 远程内容完整性校验（计划 §9.2）', () => {
  const words = [
    { word: 'la maleta', explains: 'n. 行李箱' },
    { word: 'el pasaporte', explains: 'n. 护照' },
    { word: 'la puerta', explains: 'n. 门' },
  ]
  let payload: ReturnType<typeof makePayload>
  let item: RemoteContentItem
  let writes: string[]
  beforeEach(() => {
    payload = makePayload(words)
    item = makeItem(payload)
    writes = []
    vi.stubGlobal('localStorage', {
      getItem: () => null,
      setItem: (k: string, v: string) => { writes.push(k + '=' + v) },
      removeItem: () => {},
    })
  })

  it('目录与 SHA-256 单一源双端字节一致', () => {
    expect(fs.readFileSync(path.join(ROOT, 'mobile/src/data/remote-content-catalog.json')))
      .toEqual(fs.readFileSync(path.join(ROOT, 'src/constants/remote-content-catalog.json')))
    expect(fs.readFileSync(path.join(ROOT, 'mobile/src/utils/sha256.ts')))
      .toEqual(fs.readFileSync(path.join(ROOT, 'src/utils/sha256.ts')))
  })

  it('正确 SHA/bytes 通过，返回预览与归一化词条，且不写 localStorage', async () => {
    const res = await downloadRemoteWordbank(item, { fetchImpl: mockFetch(payload.bytes) })
    expect(res.words).toHaveLength(3)
    expect(res.words[0].text).toBe('la maleta')
    expect(res.words[0].language).toBe('es')
    expect(res.preview.samples).toHaveLength(3)
    expect(writes).toEqual([])
    const preview = await previewRemoteWordbank(item, { fetchImpl: mockFetch(payload.bytes) })
    expect(preview.licenseId).toBe('content:wordbank:es-b1')
  })

  it('篡改 1 字符（字节数相同）→ SHA_MISMATCH，零缓存写入', async () => {
    const tampered = utf8Encode(payload.text.replace('pasaporte', 'pasaportX'))
    expect(tampered.byteLength).toBe(payload.bytes.byteLength)
    await expect(downloadRemoteWordbank(item, { fetchImpl: mockFetch(tampered) }))
      .rejects.toMatchObject({ code: 'SHA_MISMATCH' })
    expect(writes).toEqual([])
  })

  it('超声明 +2KB 或超 5MB 硬顶 → 拒绝', async () => {
    const declared = makeItem(payload, { bytes: 10 })
    await expect(downloadRemoteWordbank(declared, { fetchImpl: mockFetch(payload.bytes) }))
      .rejects.toMatchObject({ code: 'SIZE_MISMATCH' })
    const bigItem = makeItem(payload, { bytes: 5 * 1024 * 1024 + 100, sha256: sha256HexUtf8('x') })
    const big = new Uint8Array(5 * 1024 * 1024 + 100)
    await expect(downloadRemoteWordbank(bigItem, { fetchImpl: mockFetch(big) }))
      .rejects.toMatchObject({ code: 'TOO_LARGE' })
  })

  it('词数不符 / 字段为空 / 坏 JSON 一律拒绝', async () => {
    const wrongCount = makeItem(payload, { wordCount: 4 })
    await expect(downloadRemoteWordbank(wrongCount, { fetchImpl: mockFetch(payload.bytes) }))
      .rejects.toMatchObject({ code: 'WORD_COUNT_MISMATCH' })
    const empty = makePayload([{ word: '', explains: '空' }])
    await expect(downloadRemoteWordbank(makeItem(empty, { wordCount: 1 }), { fetchImpl: mockFetch(empty.bytes) }))
      .rejects.toMatchObject({ code: 'INVALID_FIELDS' })
    const badJson = utf8Encode('not json')
    await expect(downloadRemoteWordbank(makeItem(payload, { bytes: badJson.byteLength, sha256: sha256Hex(badJson) }),
      { fetchImpl: mockFetch(badJson) })).rejects.toMatchObject({ code: 'INVALID_JSON' })
  })

  it('主域 502 时切镜像，commit 与 path 不变、SHA 一致才成功', async () => {
    const urls: string[] = []
    const fetchImpl = vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input)
      urls.push(url)
      if (urls.length === 1) return { ok: false, status: 502, arrayBuffer: async () => new ArrayBuffer(0) } as any
      return { ok: true, status: 200, arrayBuffer: async () => payload.bytes.buffer.slice(0) } as any
    }) as unknown as typeof fetch
    const res = await downloadRemoteWordbank(item, { fetchImpl })
    expect(res.words).toHaveLength(3)
    expect(urls).toHaveLength(2)
    const [a, b] = urls.map(u => u.split('/gh/')[1])
    expect(a.split('/').slice(1).join('/')).toBe(b.split('/').slice(1).join('/'))
    expect(urls[0]).toContain(`@${item.dataCommit}/content-remote/wordbanks/es-b1.json`)
    expect(urls[1]).not.toContain('cdn.jsdelivr.net')
  })

  it('超时/断网返回明确错误码，不触发假兜底词，不写缓存', async () => {
    const fetchImpl = (() => { throw new Error('offline') }) as unknown as typeof fetch
    await expect(downloadRemoteWordbank(item, { fetchImpl }))
      .rejects.toMatchObject({ code: 'NETWORK_ERROR' })
    expect(writes).toEqual([])
    const urls = remoteUrlVariants(item)
    expect(urls).toHaveLength(3)
    expect(urls.every(u => u.includes(`@${item.dataCommit}/${item.file}`))).toBe(true)
  })

  it('非法路径前缀 / 可变 @master / 坏 hash 被拒绝', () => {
    for (const bad of [
      makeItem(payload, { file: 'wordbanks/es-b1.json' }),
      makeItem(payload, { file: 'content-remote/../../public/x.json' }),
      makeItem(payload, { dataCommit: 'master' }),
      makeItem(payload, { sha256: 'short' }),
    ]) {
      expect(() => validateCatalogItem(bad)).toThrow(RemoteContentError)
    }
  })

  it('同 id+version 并发共享 Promise，仅发起一次请求', async () => {
    const fetchImpl = mockFetch(payload.bytes)
    const [a, b] = await Promise.all([
      downloadRemoteWordbank(item, { fetchImpl }),
      downloadRemoteWordbank(item, { fetchImpl }),
    ])
    expect(a.sha256).toBe(b.sha256)
    expect(fetchImpl).toHaveBeenCalledTimes(1)
  })

  it('商店远程未开放时 forStore=true 直接拒绝且不发请求', async () => {
    const fetchImpl = mockFetch(payload.bytes)
    await expect(downloadRemoteWordbank(item, { fetchImpl, forStore: true }))
      .rejects.toMatchObject({ code: 'REMOTE_DISABLED' })
    expect(fetchImpl).not.toHaveBeenCalled()
  })
})
