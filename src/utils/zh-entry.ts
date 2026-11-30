/**
 * 中文加词方向（桌面端 / Web / uTools 共用）
 *
 * 添加单词或短句时，中文输入默认反向转成英文：
 *  - zh2en（默认）：中文译成英文作主词，原中文作释义
 *  - keep-zh：保留中文主词，英文译文作释义
 *
 * 与移动端 mobile/src/utils/zh-entry.ts 行为一致（设置项同名同取值）。
 */
import { translateWithPlatform } from '@/utils/translation-api'
import { useWordsStore } from '@/stores/words'
import { useUiStore } from '@/stores/ui'

export type ZhEntryMode = 'zh2en' | 'keep-zh'

const MODE_STORAGE_KEY = 'slowlyrecord_zh_entry_mode'
let modeCache: ZhEntryMode | null = null

export function getZhEntryMode(): ZhEntryMode {
  if (modeCache) return modeCache
  try {
    modeCache = localStorage.getItem(MODE_STORAGE_KEY) === 'keep-zh' ? 'keep-zh' : 'zh2en'
  } catch {
    modeCache = 'zh2en'
  }
  return modeCache
}

export function setZhEntryMode(mode: ZhEntryMode): void {
  modeCache = mode
  try {
    localStorage.setItem(MODE_STORAGE_KEY, mode)
  } catch { /* 存储失败不影响本次行为 */ }
}

export function containsChinese(text: string): boolean {
  return /[\u4e00-\u9fff\u3400-\u4dbf]/.test(text)
}

/** 从英译结果取词头：多义项取第一段，去括号注释与标点，压成小写 */
export function pickEnglishHeadword(text: string): string {
  const seg = text.split(/[\n;；,，。！!?？/、]/).map(s => s.trim()).find(s => /[a-zA-Z]/.test(s))
  if (!seg) return ''
  return seg
    .replace(/[（(][^）)]*[）)]/g, '')
    .replace(/[^a-zA-Z' -]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase()
}

export interface ZhEntry {
  /** 最终入库的主词 */
  word: string
  /** 最终入库的释义 */
  explains: string
  mode: ZhEntryMode
}

/** 句子型输入判定：有句读标点或超过 4 字（单词/词组不会这么长） */
export function looksSentenceLike(text: string): boolean {
  const t = text.trim()
  return t.length > 4 || /[，。！？；、,.!?]/.test(t)
}

export type ZhEntryResult =
  | { ok: true; entry: ZhEntry }
  | { ok: false; error: string; needConfig?: boolean }

/** 失败原因是否属于「需要先配置翻译额度/密钥」（用于失败时引导跳转设置） */
export function isTranslationConfigError(msg?: string): boolean {
  return !!msg && /内置免费翻译额度|API\s?Key|密钥|请先在设置/i.test(msg)
}

/**
 * 配置类翻译失败的统一引导：自动打开设置抽屉定位「API 密钥」（免费额度开关在该组第一项）。
 * 返回是否属于配置类错误。加词 / 翻译页 / 划词翻译等所有翻译出口失败时都应调用，
 * 保证"未开启免费额度且未配置密钥"的用户一步到达设置页。
 */
export function guideToTranslationSettings(msg: string): boolean {
  const needConfig = isTranslationConfigError(msg)
  if (needConfig) {
    try { useUiStore().openSettingsDrawer('apikey') } catch { /* 非页面环境（如单测）忽略 */ }
  }
  return needConfig
}

/**
 * 中文词条/句子反查（带失败原因）：仅英语词库且输入含中文时生效。
 * 单词/词组取第一个义项作主词；句子保留完整英译（单词列表也支持句子条目）。
 * 失败时把翻译引擎返回的具体原因（未配置 Key、额度用尽、超时等）透传给调用方展示。
 */
export async function resolveZhEntryDetailed(text: string): Promise<ZhEntryResult> {
  if (!containsChinese(text)) return { ok: false, error: '输入不含中文，无需中文反查' }
  let store: ReturnType<typeof useWordsStore>
  try {
    store = useWordsStore()
  } catch {
    return { ok: false, error: '词库状态不可用，请重启应用后重试' }
  }
  if (store.currentLanguage !== 'en') return { ok: false, error: '当前词库不是英语，中文加词不适用' }
  let translated = ''
  try {
    const res = await translateWithPlatform(text, store.currentTranslationPlatform, 'zh', 'en')
    if (!res?.success) {
      const msg = res?.errorMsg?.trim() || '中文译英失败，请检查翻译引擎设置'
      // 仅在配置类失败时带引导标记，普通网络/限流错误保持原样
      return isTranslationConfigError(msg)
        ? { ok: false, error: msg, needConfig: true }
        : { ok: false, error: msg }
    }
    translated = res.explains || ''
  } catch (e) {
    return { ok: false, error: `中文译英失败：${(e as Error)?.message || '未知错误'}` }
  }
  const isSentence = looksSentenceLike(text)
  const english = isSentence
    ? translated.trim().replace(/\s*\n+\s*/g, ' ')
    : pickEnglishHeadword(translated)
  if (!english) return { ok: false, error: '翻译结果为空，请检查翻译引擎设置或稍后重试' }
  const mode = getZhEntryMode()
  return {
    ok: true,
    entry: mode === 'zh2en'
      ? { word: english, explains: text.trim(), mode }
      : { word: text.trim(), explains: english, mode },
  }
}

/** 旧契约：翻译失败返回 null，调用方回退原流程（详细原因见 resolveZhEntryDetailed） */
export async function resolveZhEntry(text: string): Promise<ZhEntry | null> {
  const r = await resolveZhEntryDetailed(text)
  return r.ok ? r.entry : null
}
