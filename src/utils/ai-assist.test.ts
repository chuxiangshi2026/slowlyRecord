// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest'

const mocks = vi.hoisted(() => ({
  generateMnemonic: vi.fn(),
  getAiAccessStatus: vi.fn(),
}))

vi.mock('./ai-mnemonic', () => ({ generateMnemonic: mocks.generateMnemonic }))
vi.mock('./ai-access', () => ({ getAiAccessStatus: mocks.getAiAccessStatus }))

import { generateMnemonicText } from './ai-assist'

describe('generateMnemonicText', () => {
  beforeEach(() => {
    mocks.generateMnemonic.mockReset()
    mocks.getAiAccessStatus.mockReset()
  })

  it('已配置自配模型时走 custom 模式并返回助记文本', async () => {
    mocks.getAiAccessStatus.mockReturnValue({ enabled: true, customAiReady: true })
    mocks.generateMnemonic.mockResolvedValue({
      content: [{ type: 'text', text: '联想故事' }],
      structuredContent: { source: 'custom-ai', story: '想象一只鞋在店里' },
    })
    await expect(generateMnemonicText('shop')).resolves.toBe('想象一只鞋在店里')
    expect(mocks.generateMnemonic).toHaveBeenCalledWith({ text: 'shop', mode: 'custom' })
  })

  it('未配置自配模型时走本地规则', async () => {
    mocks.getAiAccessStatus.mockReturnValue({ enabled: true, customAiReady: false })
    mocks.generateMnemonic.mockResolvedValue({
      content: [{ type: 'text', text: '鞋子 → 橙子 → 桃子' }],
      structuredContent: { source: 'local-rules', story: '鞋子 → 橙子 → 桃子' },
    })
    await expect(generateMnemonicText('shop')).resolves.toBe('鞋子 → 橙子 → 桃子')
    expect(mocks.generateMnemonic).toHaveBeenCalledWith({ text: 'shop', mode: 'local' })
  })

  it('空文本和生成失败都给出中文错误', async () => {
    await expect(generateMnemonicText('   ')).rejects.toThrow('请先填写需要记忆的内容')
    mocks.getAiAccessStatus.mockReturnValue({ enabled: true, customAiReady: false })
    mocks.generateMnemonic.mockResolvedValue({
      content: [{ type: 'text', text: '请先在选择自配 AI 模型' }],
      isError: true,
    })
    await expect(generateMnemonicText('中文长句')).rejects.toThrow('请先在选择自配 AI 模型')
  })
})
