import { describe, it, expect, beforeEach, vi } from 'vitest'

global.localStorage = {
  getItem: vi.fn(() => null),
  setItem: vi.fn(),
  removeItem: vi.fn(),
  clear: vi.fn(),
  length: 0,
  key: vi.fn(),
} as unknown as Storage

let memoryDb: Record<string, any> = {}
let memCounter = 0
function nextRev() { return String(++memCounter) + '-rev' }
function putImpl(doc: any) {
  if (!doc._id) return { ok: false, message: 'missing _id' }
  const existing = memoryDb[doc._id]
  if (existing && doc._rev !== existing._rev) return { ok: false, message: 'conflict' }
  const rev = nextRev()
  memoryDb[doc._id] = { ...doc, _rev: rev }
  return { ok: true, id: doc._id, rev }
}
const mockDbAdapter = {
  get: vi.fn((id: string) => memoryDb[id] ? { ...memoryDb[id] } : null),
  put: vi.fn((doc: any) => putImpl(doc)),
  remove: vi.fn((doc: any) => { delete memoryDb[typeof doc === 'string' ? doc : doc._id]; return { ok: true } }),
  allDocs: vi.fn((prefix?: string) => Object.values(memoryDb)
    .filter(doc => !prefix || String(doc._id).startsWith(prefix)).map(doc => ({ ...doc }))),
  bulkDocs: vi.fn(() => []),
  promises: {
    get: vi.fn(async (id: string) => memoryDb[id] ? { ...memoryDb[id] } : null),
    put: vi.fn(async (doc: any) => putImpl(doc)),
    remove: vi.fn(async (doc: any) => { delete memoryDb[typeof doc === 'string' ? doc : doc._id]; return { ok: true } }),
    bulkDocs: vi.fn(async () => []),
  },
}
vi.mock('@/adapters/db', () => ({
  getDbAdapter: vi.fn(() => mockDbAdapter),
  setDbAdapter: vi.fn(),
  resetDbAdapter: vi.fn(),
}))

vi.mock('@/constants/remote-content-catalog.json', () => ({
  default: {
    version: 1,
    items: [{
      id: 'es-b1', kind: 'wordbank', name: '西语 B1 核心词（自编）', language: 'es',
      category: 'level', version: 1, file: 'content-remote/wordbanks/es-b1.json',
      wordCount: 2, bytes: 100, sha256: 'a'.repeat(64), dataCommit: 'b'.repeat(40),
      licenseId: 'content:wordbank:es-b1', storeRemoteApproved: false,
    }],
  },
}))
vi.mock('@/constants/wordbank-delivery', () => ({
  STORE_REMOTE_ENABLED: false,
  isRemoteWordbank: (id: string) => id === 'es-b1',
  getWordbankDelivery: () => undefined,
  isBundledWordbank: () => false,
  isStoreBundledWordbank: () => false,
  visibleWordbankIds: () => [],
}))
const downloadRemoteWordbankMock = vi.fn()
vi.mock('./remote-content-loader', () => ({
  REMOTE_CONTENT_CATALOG: { items: [{ id: 'es-b1' }] },
  getRemoteCatalogItem: (id: string) => id === 'es-b1' ? { id: 'es-b1' } : undefined,
  downloadRemoteWordbank: (...args: any[]) => downloadRemoteWordbankMock(...args),
}))
const fetchWordBankMock = vi.fn()
vi.mock('./wordbank-service', () => ({
  fetchWordBank: (...args: any[]) => fetchWordBankMock(...args),
  WORDBANK_LIST: [],
}))

function seedBanks(entries: { id: string; words: any[]; name?: string; isDefault?: boolean }[]) {
  memoryDb['slowly-record-wordbank-meta-v2'] = {
    _id: 'slowly-record-wordbank-meta-v2', _rev: nextRev(), type: 'wordbank-meta',
    banks: entries.map(e => ({
      id: e.id, name: e.name || e.id, createdAt: 1, updatedAt: 2,
      isDefault: !!e.isDefault, language: 'en',
    })),
    updatedAt: Date.now(),
  }
  for (const e of entries) {
    memoryDb[`slowly-record-wordbank-chunk-v2:${e.id}:0`] = {
      _id: `slowly-record-wordbank-chunk-v2:${e.id}:0`, _rev: nextRev(),
      type: 'wordbank-chunk', bankId: e.id, chunkIndex: 0, totalChunks: 1,
      words: e.words, updatedAt: Date.now(),
    }
  }
}

describe('importFromBuiltinWordBank 的 L1 分流', () => {
  beforeEach(() => {
    memoryDb = {}
    memCounter = 0
    downloadRemoteWordbankMock.mockReset()
    fetchWordBankMock.mockReset()
    seedBanks([{
      id: 'target',
      words: [{ _id: 'w1', text: 'hola', explains: '原释义', level: 9, isReview: true, remember: false }],
    }])
  })

  it('L1 走新下载函数，不走 fetchWordBank/localStorage 缓存，且只新增不覆盖', async () => {
    const { importFromBuiltinWordBank } = await import('./wordbank-manager')
    downloadRemoteWordbankMock.mockResolvedValue({
      words: [
        { _id: 'r1', text: 'hola', explains: '新释义', level: 1 },
        { _id: 'r2', text: 'adios', explains: '再见', level: 1 },
      ],
    })
    const res = await importFromBuiltinWordBank('target', 'es-b1')
    expect(res).toMatchObject({ success: true, count: 1 })
    expect(downloadRemoteWordbankMock).toHaveBeenCalledTimes(1)
    expect(fetchWordBankMock).not.toHaveBeenCalled()
    expect(localStorage.setItem).not.toHaveBeenCalled()
    const chunks = Object.values(memoryDb).filter((d: any) => d.type === 'wordbank-chunk' && d.bankId === 'target')
    const words = chunks.flatMap((d: any) => d.words || [])
    expect(words).toHaveLength(2)
    expect(words.find((w: any) => w.text === 'hola')).toMatchObject({ explains: '原释义', level: 9 })
  })
})
