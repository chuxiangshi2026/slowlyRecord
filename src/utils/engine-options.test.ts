import {describe, expect, it} from 'vitest'
import {
  getAiModelProviderGroups,
  getAiModelProviderOptions,
  getOcrEngine,
  getOcrEngineGroups,
  getTranslationEngine,
  getTranslationEngineGroups,
  OCR_ENGINE_OPTIONS,
  OCR_KEY_PLATFORMS,
  TRANSLATION_ENGINE_OPTIONS,
  TRANSLATION_KEY_PLATFORMS,
  engineRequiresKey,
} from './engine-options'

const translationPlatforms = [
  'spark', 'local', 'youdao', 'baidu', 'ali', 'google', 'mymemory', 'bing', 'glm', 'bilibili', 'utoolsai',
  'deepl', 'azure', 'xftrans', 'siliconflow', 'deepseek', 'qwen', 'kimi', 'minimax', 'qiniu', 'openai', 'ollama', 'custom',
]
const ocrPlatforms = ['local', 'youdao', 'baidu', 'ali', 'bilibili', 'glm', 'utoolsai', 'siliconflow', 'deepseek']

describe('引擎目录', () => {
  it('保留现有翻译与 OCR 平台值且不重复', () => {
    expect(TRANSLATION_ENGINE_OPTIONS.map(option => option.value).sort()).toEqual([...translationPlatforms].sort())
    expect(OCR_ENGINE_OPTIONS.map(option => option.value).sort()).toEqual([...ocrPlatforms].sort())
    expect(new Set(translationPlatforms).size).toBe(translationPlatforms.length)
    expect(new Set(ocrPlatforms).size).toBe(ocrPlatforms.length)
  })

  it('免配置分组始终位于需 Key 分组之前，并区分传统 API 与大模型', () => {
    for (const groups of [getTranslationEngineGroups(), getOcrEngineGroups()]) {
      const labels = groups.map(group => group.label)
      const lastFree = labels.findLastIndex(label => label.startsWith('免配置'))
      const firstRequired = labels.findIndex(label => label.startsWith('需 Key'))
      if (firstRequired >= 0) expect(lastFree).toBeLessThan(firstRequired)
      expect(labels.some(label => label.includes('传统'))).toBe(true)
      expect(labels.some(label => label.includes('大模型'))).toBe(true)
    }
  })

  it('选项名称不混入价格、Key 状态或推荐后缀', () => {
    for (const option of [...TRANSLATION_ENGINE_OPTIONS, ...OCR_ENGINE_OPTIONS]) {
      expect(option.label).not.toMatch(/免费|免\s*[Kk]ey|免配置|推荐/)
    }
  })

  it('本地服务不作为开箱即用的免配置引擎', () => {
    expect(engineRequiresKey(getTranslationEngine('ollama')!)).toBe(true)
    expect(engineRequiresKey(getTranslationEngine('local')!)).toBe(false)
    expect(engineRequiresKey(getOcrEngine('local')!, true)).toBe(false)
  })

  it('utoolsai 归入消耗额度组，不进入免配置免费组', () => {
    for (const groups of [getTranslationEngineGroups(), getOcrEngineGroups()]) {
      const freeOptions = groups.filter(group => group.label.startsWith('免配置')).flatMap(group => group.options)
      const quotaGroup = groups.find(group => group.label.includes('消耗额度'))
      expect(freeOptions.some(option => option.value === 'utoolsai')).toBe(false)
      expect(quotaGroup?.options.some(option => option.value === 'utoolsai')).toBe(true)
      expect(quotaGroup?.options.find(option => option.value === 'utoolsai')?.label).toContain('消耗')
    }
    expect(getOcrEngineGroups().find(group => group.label.includes('消耗额度'))?.options.map(option => option.value)).toEqual(['utoolsai'])
  })

  it('AI 用途只列支持对话的 provider，不提供免费分组', () => {
    const groups = getAiModelProviderGroups()
    const options = groups.flatMap(group => group.options)
    expect(options.map(option => option.value).sort()).toEqual(
      ['utoolsai', 'openai', 'custom', 'deepseek', 'qwen', 'kimi', 'glm', 'ollama', 'siliconflow', 'minimax', 'hunyuan', 'qiniu', 'spark'].sort()
    )
    expect(getAiModelProviderOptions().map(option => option.value)).toEqual(options.map(option => option.value))
    expect(groups.some(group => /免费|免配置/.test(group.label))).toBe(false)
    expect(options.some(option => option.value === 'bilibili')).toBe(false)
    expect(options.filter(option => option.value !== 'utoolsai').every(option => option.config === 'required')).toBe(true)
    expect(options.find(option => option.value === 'spark')?.label).toContain('自配 Key')
    expect(options.find(option => option.value === 'utoolsai')?.label).toContain('消耗')
  })

  it('密钥面板平台清单与目录一致', () => {
    expect(TRANSLATION_KEY_PLATFORMS).toContain('siliconflow')
    expect(TRANSLATION_KEY_PLATFORMS).toContain('glm')
    expect(TRANSLATION_KEY_PLATFORMS).not.toContain('google')
    expect(OCR_KEY_PLATFORMS).toEqual(['youdao', 'baidu', 'ali', 'siliconflow'])
  })
})
