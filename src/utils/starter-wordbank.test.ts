// @vitest-environment jsdom
/**
 * 体验词库导入流程骨架（runStarterImport）测试。
 *
 * 覆盖：防重入（进行中的点击被忽略）、成功计数、无当前词库错误、
 * 导入失败/异常错误透传、importing 标记始终复位（finally）。
 */
import { describe, expect, it, vi, beforeEach } from 'vitest'
import { runStarterImport } from './starter-wordbank'
import { importFromBuiltinWordBank } from './wordbank-manager'

vi.mock('./wordbank-manager', () => ({ importFromBuiltinWordBank: vi.fn() }))

const importFromBuiltinWordBankMock = vi.mocked(importFromBuiltinWordBank)

describe('runStarterImport 体验词导入流程', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('成功时返回导入计数', async () => {
    importFromBuiltinWordBankMock.mockResolvedValue({ success: true, count: 50 })
    const importing = { value: false }
    const ensureTargetBankId = vi.fn().mockResolvedValue('bank-1')

    const result = await runStarterImport(importing, ensureTargetBankId)

    expect(result).toEqual({ ok: true, count: 50 })
    expect(ensureTargetBankId).toHaveBeenCalledTimes(1)
    expect(importFromBuiltinWordBankMock).toHaveBeenCalledWith('bank-1', 'cet4', { limit: 50 })
    // 结束后标记复位，允许再次导入
    expect(importing.value).toBe(false)
  })

  it('导入进行中时忽略重复触发，且不重复发起导入', async () => {
    let resolveImport!: (v: { success: boolean; count: number }) => void
    importFromBuiltinWordBankMock.mockImplementation(
      () => new Promise((resolve) => { resolveImport = resolve })
    )
    const importing = { value: false }
    const ensureTargetBankId = vi.fn().mockResolvedValue('bank-1')

    const first = runStarterImport(importing, ensureTargetBankId)
    // 第一次导入未完成时再次触发 → 被忽略
    const second = await runStarterImport(importing, ensureTargetBankId)

    expect(second).toBeNull()
    expect(importFromBuiltinWordBankMock).toHaveBeenCalledTimes(1)

    resolveImport({ success: true, count: 50 })
    await expect(first).resolves.toEqual({ ok: true, count: 50 })
    expect(importing.value).toBe(false)
  })

  it('无当前词库时返回错误且不发起导入', async () => {
    const importing = { value: false }
    const ensureTargetBankId = vi.fn().mockResolvedValue(null)

    const result = await runStarterImport(importing, ensureTargetBankId)

    expect(result).toEqual({ ok: false, error: '未找到当前词库，请先在设置中创建词库' })
    expect(importFromBuiltinWordBankMock).not.toHaveBeenCalled()
    expect(importing.value).toBe(false)
  })

  it('导入失败时透传错误信息', async () => {
    importFromBuiltinWordBankMock.mockResolvedValue({ success: false, count: 0, error: '词库加载失败' })
    const importing = { value: false }

    const result = await runStarterImport(importing, vi.fn().mockResolvedValue('bank-1'))

    expect(result).toEqual({ ok: false, error: '词库加载失败' })
    expect(importing.value).toBe(false)
  })

  it('导入抛异常时返回通用错误，标记仍复位', async () => {
    importFromBuiltinWordBankMock.mockRejectedValue(new Error('network down'))
    const importing = { value: false }

    const result = await runStarterImport(importing, vi.fn().mockResolvedValue('bank-1'))

    expect(result).toEqual({ ok: false, error: 'network down' })
    expect(importing.value).toBe(false)
  })
})
