import { describe, it, expect, vi, beforeEach } from 'vitest'

// 模拟远程目录尚未发布任何 L1：L1 词库代码路径必须报错，不得回退本地/兜底词
vi.mock('@/constants/remote-content-catalog.json', () => ({
  default: { version: 1, items: [] },
}))

const fetchMock = vi.fn()
vi.stubGlobal('fetch', fetchMock)
vi.stubGlobal('localStorage', {
  getItem: vi.fn(() => null),
  setItem: vi.fn(),
  removeItem: vi.fn(),
  clear: vi.fn(),
  length: 0,
  key: vi.fn(),
})

describe('L1 远程词库未发布守卫', () => {
  beforeEach(() => {
    vi.resetAllMocks()
  })

  it('目录无条目时展示目录不出现 L1，fetchWordBank 抛远程不可用且不走 fetch/假兜底词', async () => {
    const { WORDBANK_LIST, fetchWordBank, getWordBankInfo } = await import('./wordbank-service')
    expect(WORDBANK_LIST.some(wb => wb.id === 'rental-daily')).toBe(false)
    expect(WORDBANK_LIST.some(wb => wb.id === 'cet4')).toBe(true)
    expect(getWordBankInfo('rental-daily')).toBeUndefined()
    await expect(fetchWordBank('rental-daily' as never))
      .rejects.toMatchObject({ name: 'RemoteWordbankUnavailableError', code: 'REMOTE_WORDBANK_UNAVAILABLE' })
    expect(fetchMock).not.toHaveBeenCalled()
  })
})
