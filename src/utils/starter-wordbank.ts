/**
 * 「轻量体验」共享导入逻辑
 *
 * 首启引导（OnboardingOverlay）与空词库页（Word.vue）共用的轻量导入入口：
 * 直接取内置四级词库原顺序的前 50 词（按字母序，非词频精选），让新用户第一天就能
 * 完成第一次复习，而不是面对几千词的压力。不新造数据文件，复用 importFromBuiltinWordBank 的 limit 选项。
 */
import { importFromBuiltinWordBank } from './wordbank-manager'

/** 体验词库的埋点 label（goal/onboarding 事件共用，区分全量词库导入） */
export const STARTER_BANK_ID = 'starter50'
/** 展示名（口径如实：轻量体验，不宣称"常用词精选"） */
export const STARTER_BANK_NAME = '轻量体验 · 50 词'
/** 体验词取词来源：内置四级词库前 50 词 */
export const STARTER_BANK_SOURCE = 'cet4'
/** 体验词数量 */
export const STARTER_WORD_LIMIT = 50

/**
 * 导入体验词到指定词库
 * @returns 与 importFromBuiltinWordBank 相同的结果（count 为实际导入数，去重后可能少于 50）
 */
export async function importStarterWords(targetBankId: string) {
  return importFromBuiltinWordBank(targetBankId, STARTER_BANK_SOURCE, { limit: STARTER_WORD_LIMIT })
}

export type StarterImportResult =
  | { ok: true; count: number }
  | { ok: false; error: string }
  | null

/**
 * 体验词导入流程骨架（空词库页体验卡专用）：
 * 防重入 → 确保目标词库 → 导入。返回 null 表示已有导入在进行、本次触发被忽略；
 * 成功/失败如何提示由调用方决定（失败必须可见）。
 * 注：首启引导浮层有独立实现（OnboardingOverlay.runImport），未复用本函数。
 */
export async function runStarterImport(
  importing: { value: boolean },
  ensureTargetBankId: () => Promise<string | null>
): Promise<StarterImportResult> {
  // 防重复点击：进行中的后续触发直接忽略
  if (importing.value) return null
  importing.value = true
  try {
    const targetBankId = await ensureTargetBankId()
    if (!targetBankId) {
      return { ok: false, error: '未找到当前词库，请先在设置中创建词库' }
    }
    const result = await importStarterWords(targetBankId)
    if (result.success) return { ok: true, count: result.count }
    return { ok: false, error: result.error || '导入失败，请重试' }
  } catch (e: any) {
    console.error('导入体验词库失败:', e)
    return { ok: false, error: e?.message || '导入失败，请重试' }
  } finally {
    importing.value = false
  }
}
