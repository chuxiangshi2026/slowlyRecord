import { isModelEditablePlatform, isSharedCredentialPlatform } from './model-credentials'

export interface ModelSelectionKeyEntry {
  appkey?: string
  key?: string
}

export interface ModelSelectionMigrationInput {
  translationPlatform?: string
  ocrPlatform?: string
  aiProvider?: string
  translationModel?: string
  ocrModel?: string
  aiModel?: string
  keys?: Record<string, ModelSelectionKeyEntry | undefined>
  ocrKeys?: Record<string, ModelSelectionKeyEntry | undefined>
}

export interface ModelSelectionMigrationResult {
  translationModel: string
  ocrModel: string
  aiModel: string
  changed: boolean
}

function trimValue(value: unknown): string {
  return typeof value === 'string' ? value.trim() : ''
}

function explicitLegacyModel(entry: ModelSelectionKeyEntry | undefined): string {
  return trimValue(entry?.appkey) && trimValue(entry?.key) ? trimValue(entry?.key) : ''
}

/**
 * 将旧版密钥槽里真正显式保存过的模型名迁移到用途级字段：
 * - 已有非空 purpose 模型永不覆盖（包括已下线模型名）；
 * - 仅当前选中的 LLM provider 且 appkey+key 都非空时迁移；
 * - 旧 OCR 槽与共享翻译槽值完全一致时视为翻译槽同步产物，不污染 OCR 模型；
 * - 旧版隐式默认模型（key 为空）不迁移，升级后等待用户重新选择。
 */
export function migrateModelSelections(input: ModelSelectionMigrationInput): ModelSelectionMigrationResult {
  const keys = input.keys || {}
  const ocrKeys = input.ocrKeys || {}

  const existingTranslation = typeof input.translationModel === 'string' ? input.translationModel : ''
  const existingOcr = typeof input.ocrModel === 'string' ? input.ocrModel : ''
  const existingAi = typeof input.aiModel === 'string' ? input.aiModel : ''

  let translationModel = existingTranslation
  if (!trimValue(existingTranslation)) {
    const platform = input.translationPlatform || ''
    if (platform && isModelEditablePlatform(platform, 'translation')) {
      translationModel = explicitLegacyModel(keys[platform]) || existingTranslation
    }
  }

  let aiModel = existingAi
  if (!trimValue(existingAi)) {
    const provider = input.aiProvider || ''
    if (provider && provider !== 'utoolsai' && isModelEditablePlatform(provider, 'translation')) {
      aiModel = explicitLegacyModel(keys[provider]) || existingAi
    }
  }

  let ocrModel = existingOcr
  if (!trimValue(existingOcr)) {
    const platform = input.ocrPlatform || ''
    if (platform && isModelEditablePlatform(platform, 'ocr')) {
      const legacy = ocrKeys[platform]
      const candidate = explicitLegacyModel(legacy)
      if (candidate) {
        const shared = keys[platform]
        const syncedFromTranslation = isSharedCredentialPlatform(platform)
          && trimValue(shared?.appkey) !== ''
          && trimValue(shared?.appkey) === trimValue(legacy?.appkey)
          && trimValue(shared?.key) === trimValue(legacy?.key)
        if (!syncedFromTranslation) ocrModel = candidate
      }
    }
  }

  return {
    translationModel,
    ocrModel,
    aiModel,
    changed: translationModel !== existingTranslation
      || ocrModel !== existingOcr
      || aiModel !== existingAi,
  }
}
