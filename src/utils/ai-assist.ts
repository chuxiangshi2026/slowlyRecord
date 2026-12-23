import { generateMnemonic } from './ai-mnemonic'
import { getAiAccessStatus } from './ai-access'

/**
 * 模块内 AI 助记快捷操作：配好自配模型时走生成式，否则用本地字母/数字规则。
 * 失败直接抛出中文原因，不做模型降级。
 */
export async function generateMnemonicText(
  text: string,
  options: { provider?: string } = {},
): Promise<string> {
  const input = String(text ?? '').trim()
  if (!input) throw new Error('请先填写需要记忆的内容')
  const status = getAiAccessStatus()
  const result = await generateMnemonic({
    text: input,
    mode: status.customAiReady ? 'custom' : 'local',
    ...(options.provider ? { provider: options.provider } : {}),
  })
  if (result.isError) {
    const message = result.content?.[0]?.text || 'AI 助记生成失败，请稍后重试'
    throw new Error(message)
  }
  const story = String(result.structuredContent?.story || result.content?.[0]?.text || '').trim()
  if (!story) throw new Error('AI 没有返回有效助记')
  return story
}
