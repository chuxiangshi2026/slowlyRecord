import { describe, expect, it } from 'vitest'
import { migrateModelSelections } from './model-selection-migration'

describe('migrateModelSelections', () => {
  it('无旧显式模型时全部为空且 changed=false', () => {
    expect(migrateModelSelections({})).toEqual({
      translationModel: '',
      ocrModel: '',
      aiModel: '',
      changed: false,
    })
  })

  it('将当前选中翻译 provider 的旧显式 key 迁移到 translationModel', () => {
    const input = {
      translationPlatform: 'deepseek',
      keys: {
        deepseek: { appkey: 'sk-deepseek', key: ' deepseek-v4-flash ' },
      },
    }
    const result = migrateModelSelections(input)

    expect(result.translationModel).toBe('deepseek-v4-flash')
    expect(result.ocrModel).toBe('')
    expect(result.aiModel).toBe('')
    expect(result.changed).toBe(true)
    // 纯函数不修改输入
    expect(input.keys.deepseek.key).toBe(' deepseek-v4-flash ')
  })

  it('旧 key 为空（仅靠代码默认）或缺少 appkey 时不迁移', () => {
    expect(migrateModelSelections({
      translationPlatform: 'deepseek',
      keys: { deepseek: { appkey: 'sk-deepseek', key: '' } },
    })).toMatchObject({ translationModel: '', changed: false })

    expect(migrateModelSelections({
      translationPlatform: 'deepseek',
      keys: { deepseek: { appkey: '', key: 'deepseek-v4-flash' } },
    })).toMatchObject({ translationModel: '', changed: false })
  })

  it('传统翻译引擎的 SecretKey 不迁为模型', () => {
    expect(migrateModelSelections({
      translationPlatform: 'youdao',
      keys: { youdao: { appkey: 'youdao-appkey', key: 'youdao-secret' } },
    })).toEqual({
      translationModel: '',
      ocrModel: '',
      aiModel: '',
      changed: false,
    })
  })

  it('已有 translationModel 永不覆盖（包括已下线模型名）', () => {
    const result = migrateModelSelections({
      translationPlatform: 'deepseek',
      translationModel: 'deepseek-chat',
      keys: { deepseek: { appkey: 'sk-deepseek', key: 'deepseek-reasoner' } },
    })
    expect(result.translationModel).toBe('deepseek-chat')
    expect(result.changed).toBe(false)
  })

  it('当前选中 AI provider 的旧显式模型迁移到 aiModel；utoolsai 不迁移', () => {
    const migrated = migrateModelSelections({
      aiProvider: 'kimi',
      keys: { kimi: { appkey: 'sk-kimi', key: 'kimi-k2.6' } },
    })
    expect(migrated.aiModel).toBe('kimi-k2.6')
    expect(migrated.changed).toBe(true)

    expect(migrateModelSelections({
      aiProvider: 'utoolsai',
      keys: { utoolsai: { appkey: 'sk-u', key: 'utools-model' } },
    })).toMatchObject({ aiModel: '', changed: false })

    expect(migrateModelSelections({
      aiProvider: 'openai',
      aiModel: 'gpt-4.1-mini',
      keys: { openai: { appkey: 'sk-openai', key: 'gpt-4o-mini' } },
    })).toMatchObject({ aiModel: 'gpt-4.1-mini', changed: false })
  })

  it('旧 legacy OCR 槽的自有显式模型迁移到 ocrModel', () => {
    const result = migrateModelSelections({
      ocrPlatform: 'glm',
      ocrKeys: { glm: { appkey: 'own-glm-ocr-key', key: 'glm-4.6v' } },
    })
    expect(result).toMatchObject({ ocrModel: 'glm-4.6v', changed: true })
  })

  it('不拿共享翻译 key 的模型污染 OCR 模型', () => {
    // setApiKey 会把共用凭据同步到旧 OCR 槽：两侧完全相同，视为翻译槽同步结果
    const result = migrateModelSelections({
      translationPlatform: 'siliconflow',
      ocrPlatform: 'siliconflow',
      keys: { siliconflow: { appkey: 'shared-sf-key', key: 'tencent/Hunyuan-MT-7B' } },
      ocrKeys: { siliconflow: { appkey: 'shared-sf-key', key: 'tencent/Hunyuan-MT-7B' } },
    })
    expect(result.translationModel).toBe('tencent/Hunyuan-MT-7B')
    expect(result.ocrModel).toBe('')
    expect(result.changed).toBe(true)

    expect(migrateModelSelections({
      ocrPlatform: 'siliconflow',
      keys: { siliconflow: { appkey: 'shared-sf-key', key: 'tencent/Hunyuan-MT-7B' } },
      ocrKeys: {},
    })).toMatchObject({ ocrModel: '', changed: false })
  })

  it('共享 provider 的 OCR 槽与翻译槽不同时视为 OCR 自有配置并迁移', () => {
    const result = migrateModelSelections({
      translationPlatform: 'glm',
      ocrPlatform: 'glm',
      keys: { glm: { appkey: 'translation-key', key: 'glm-4.7-flash' } },
      ocrKeys: { glm: { appkey: 'ocr-own-key', key: 'glm-4.6v' } },
    })
    expect(result).toMatchObject({
      translationModel: 'glm-4.7-flash',
      ocrModel: 'glm-4.6v',
      changed: true,
    })
  })

  it('已有 ocrModel 永不覆盖（包括已下线模型名）', () => {
    expect(migrateModelSelections({
      ocrPlatform: 'siliconflow',
      ocrModel: 'deepseek-ai/DeepSeek-OCR',
      ocrKeys: { siliconflow: { appkey: 'legacy-sf', key: 'legacy-ocr-model' } },
    })).toMatchObject({
      ocrModel: 'deepseek-ai/DeepSeek-OCR',
      changed: false,
    })
  })

  it('旧 purpose 字段为空串时仍可从旧显式 key 迁移，并只迁当前选中用途', () => {
    const result = migrateModelSelections({
      translationPlatform: 'qwen',
      ocrPlatform: 'deepseek',
      aiProvider: 'openai',
      translationModel: '',
      ocrModel: '',
      aiModel: '',
      keys: {
        qwen: { appkey: 'sk-qwen', key: 'qwen-max' },
        openai: { appkey: 'sk-openai', key: 'gpt-4.1-mini' },
        deepseek: { appkey: 'sk-deepseek', key: 'deepseek-v4-flash' },
      },
      ocrKeys: {
        deepseek: { appkey: 'sk-deepseek-ocr', key: 'deepseek-vl' },
      },
    })
    expect(result).toMatchObject({
      translationModel: 'qwen-max',
      ocrModel: 'deepseek-vl',
      aiModel: 'gpt-4.1-mini',
      changed: true,
    })
  })
})
