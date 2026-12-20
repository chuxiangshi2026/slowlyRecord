import { describe, it, expect, vi, beforeEach } from 'vitest'

// Mock stores/words
const { mockGetApiKey, mockGetOcrApiKey, mockState } = vi.hoisted(() => ({
  mockGetApiKey: vi.fn(),
  mockGetOcrApiKey: vi.fn(),
  mockState: {
    currentTranslationPlatform: 'bilibili',
    currentOcrPlatform: 'bilibili',
    translationModel: '',
    ocrModel: '',
  },
}))

vi.mock('@/stores/words.ts', () => ({
  useWordsStore: () => ({
    getApiKey: mockGetApiKey,
    getOcrApiKey: mockGetOcrApiKey,
    get currentTranslationPlatform() { return mockState.currentTranslationPlatform },
    get currentOcrPlatform() { return mockState.currentOcrPlatform },
    get translationModel() { return mockState.translationModel },
    get ocrModel() { return mockState.ocrModel },
  }),
}))

// Mock config（与生产配置一致：收费/自配 provider 不再带默认模型；保留免费公共与内置共享模型）
vi.mock('@/config.ts', () => ({
  AppInfo: {
    youdao: { appkey: 'default_youdao_appkey', key: 'default_youdao_key' },
    baidu: { appkey: 'default_baidu_appkey', key: 'default_baidu_key' },
    deepseek: { appkey: '', key: '' },
    openai: { appkey: '', key: '' },
    qwen: { appkey: '', key: '' },
    kimi: { appkey: '', key: '' },
    glm: { appkey: 'default_glm_appkey', key: 'glm-4.7-flash' },
    spark: { appkey: 'default_spark_appkey', key: 'lite' },
    siliconflow: { appkey: '', key: '' },
    minimax: { appkey: '', key: '' },
    hunyuan: { appkey: '', key: '' },
    qiniu: { appkey: '', key: '' },
    ollama: { appkey: 'http://localhost:11434', key: '' },
    utoolsai: { appkey: '', key: '' },
    custom: { appkey: '', key: '' },
    bilibili: { appkey: '', key: 'Index-Translate-35B-A3B' },
  },
  OcrKeyInfo: {
    tencent: { appkey: 'default_tencent_appkey', key: 'default_tencent_key' },
    baidu: { appkey: 'default_baidu_ocr_appkey', key: 'default_baidu_ocr_key' },
    siliconflow: { appkey: '', key: '' },
    bilibili: { appkey: '', key: 'Index-Translate-35B-A3B' },
  },
}))

describe('get-api-key', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mockGetApiKey.mockReset().mockReturnValue({ appkey: '', key: '' })
    mockGetOcrApiKey.mockReset().mockReturnValue({ appkey: '', key: '' })
    mockState.currentTranslationPlatform = 'bilibili'
    mockState.currentOcrPlatform = 'bilibili'
    mockState.translationModel = ''
    mockState.ocrModel = ''
  })

  describe('getTranslationApiKey', () => {
    it('local 平台应返回空字符串', async () => {
      const { getTranslationApiKey } = await import('./get-api-key')
      const result = getTranslationApiKey('local')
      expect(result).toEqual({ appkey: '', key: '' })
      expect(mockGetApiKey).not.toHaveBeenCalled()
    })

    it('传统引擎用户设置了密钥时应返回用户密钥', async () => {
      mockGetApiKey.mockReturnValue({ appkey: 'user_appkey', key: 'user_key' })

      const { getTranslationApiKey } = await import('./get-api-key')
      const result = getTranslationApiKey('youdao')

      expect(result).toEqual({ appkey: 'user_appkey', key: 'user_key' })
    })

    it('传统引擎用户密钥为空时应使用默认配置', async () => {
      mockGetApiKey.mockReturnValue({ appkey: '', key: '' })

      const { getTranslationApiKey } = await import('./get-api-key')
      const result = getTranslationApiKey('youdao')

      expect(result).toEqual({ appkey: 'default_youdao_appkey', key: 'default_youdao_key' })
    })

    it('传统引擎用户密钥为纯空格时应使用默认配置', async () => {
      mockGetApiKey.mockReturnValue({ appkey: '   ', key: '  ' })

      const { getTranslationApiKey } = await import('./get-api-key')
      const result = getTranslationApiKey('youdao')

      expect(result).toEqual({ appkey: 'default_youdao_appkey', key: 'default_youdao_key' })
    })

    it('传统引擎只设置 appkey 时沿用默认 SecretKey', async () => {
      mockGetApiKey.mockReturnValue({ appkey: 'user_appkey', key: '' })

      const { getTranslationApiKey } = await import('./get-api-key')
      const result = getTranslationApiKey('youdao')

      expect(result.appkey).toBe('user_appkey')
      expect(result.key).toBe('default_youdao_key')
    })

    it('传统引擎只设置 key（未填 appkey）时整体回退默认配置', async () => {
      mockGetApiKey.mockReturnValue({ appkey: '', key: 'user_key' })

      const { getTranslationApiKey } = await import('./get-api-key')
      const result = getTranslationApiKey('baidu')

      expect(result.appkey).toBe('default_baidu_appkey')
      expect(result.key).toBe('default_baidu_key')
    })

    it('传统引擎 SecretKey 不被 translationModel 覆盖', async () => {
      mockState.currentTranslationPlatform = 'youdao'
      mockState.translationModel = 'should-not-override'
      mockGetApiKey.mockReturnValue({ appkey: 'user_appkey', key: 'secret-key' })

      const { getTranslationApiKey } = await import('./get-api-key')
      const result = getTranslationApiKey('youdao')

      expect(result).toEqual({ appkey: 'user_appkey', key: 'secret-key' })
    })

    it('免费公开引擎 bilibili 保留内部免费模型，无需用户选择', async () => {
      const { getTranslationApiKey } = await import('./get-api-key')
      expect(getTranslationApiKey('bilibili')).toEqual({
        appkey: '',
        key: 'Index-Translate-35B-A3B',
      })
    })

    it('内置共享 key（GLM）沿用内部模型，且忽略用户模型选择避免切换付费模型', async () => {
      mockState.currentTranslationPlatform = 'glm'
      mockState.translationModel = 'glm-5.2-paid'
      mockGetApiKey.mockReturnValue({ appkey: '', key: '' })

      const { getTranslationApiKey } = await import('./get-api-key')
      const result = getTranslationApiKey('glm')

      expect(result).toEqual({ appkey: 'default_glm_appkey', key: 'glm-4.7-flash' })
    })

    it('内置共享 key（Spark）沿用内部 lite 模型', async () => {
      const { getTranslationApiKey } = await import('./get-api-key')
      expect(getTranslationApiKey('spark')).toEqual({
        appkey: 'default_spark_appkey',
        key: 'lite',
      })
    })

    it('填写自己的 GLM appkey 后必须显式选择模型，未选时返回空模型', async () => {
      mockState.currentTranslationPlatform = 'glm'
      mockGetApiKey.mockReturnValue({ appkey: 'user_own_key', key: 'glm-5.2-legacy' })

      const { getTranslationApiKey } = await import('./get-api-key')
      const result = getTranslationApiKey('glm')

      expect(result).toEqual({ appkey: 'user_own_key', key: '' })
    })

    it('自有 appkey 的 LLM 使用 translationModel 作为模型 ID', async () => {
      mockState.currentTranslationPlatform = 'deepseek'
      mockState.translationModel = 'deepseek-reasoner'
      mockGetApiKey.mockReturnValue({ appkey: 'own-deepseek', key: 'deepseek-v4-flash' })

      const { getTranslationApiKey } = await import('./get-api-key')
      const result = getTranslationApiKey('deepseek')

      expect(result).toEqual({ appkey: 'own-deepseek', key: 'deepseek-reasoner' })
    })

    it('自有 appkey 的 LLM 未选模型时忽略共用密钥槽里的旧模型名', async () => {
      mockState.currentTranslationPlatform = 'deepseek'
      mockState.translationModel = '   '
      mockGetApiKey.mockReturnValue({ appkey: 'own-deepseek', key: 'deepseek-v4-flash' })

      const { getTranslationApiKey } = await import('./get-api-key')
      expect(getTranslationApiKey('deepseek')).toEqual({ appkey: 'own-deepseek', key: '' })
    })

    it('没有默认模型的 provider 未配置 appkey 且未选模型时返回空模型', async () => {
      const { getTranslationApiKey } = await import('./get-api-key')
      expect(getTranslationApiKey('deepseek').key).toBe('')
      expect(getTranslationApiKey('openai').key).toBe('')
      expect(getTranslationApiKey('qwen').key).toBe('')
      expect(getTranslationApiKey('siliconflow').key).toBe('')
    })

    it('非当前翻译 provider 不应用模型选择，且不回退旧模型名', async () => {
      mockState.currentTranslationPlatform = 'deepseek'
      mockState.translationModel = 'deepseek-reasoner'
      mockGetApiKey.mockReturnValue({ appkey: 'own-qwen', key: 'qwen-max' })

      const { getTranslationApiKey } = await import('./get-api-key')
      expect(getTranslationApiKey('qwen')).toEqual({ appkey: 'own-qwen', key: '' })
    })

    it('utoolsai 必须显式选择模型，模型不能留空依赖宿主默认', async () => {
      mockState.currentTranslationPlatform = 'utoolsai'
      mockGetApiKey.mockReturnValue({ appkey: '', key: '' })

      const { getTranslationApiKey } = await import('./get-api-key')
      expect(getTranslationApiKey('utoolsai')).toEqual({ appkey: '', key: '' })

      mockState.translationModel = 'utools-explicit-model'
      expect(getTranslationApiKey('utoolsai')).toEqual({ appkey: '', key: 'utools-explicit-model' })
    })

    it('Ollama 必须显式选择模型，忽略旧密钥槽模型名', async () => {
      mockState.currentTranslationPlatform = 'ollama'
      mockGetApiKey.mockReturnValue({ appkey: 'http://localhost:11434', key: 'legacy-model' })

      const { getTranslationApiKey } = await import('./get-api-key')
      expect(getTranslationApiKey('ollama')).toEqual({
        appkey: 'http://localhost:11434',
        key: '',
      })

      mockState.translationModel = 'qwen2.5:7b'
      expect(getTranslationApiKey('ollama')).toEqual({
        appkey: 'http://localhost:11434',
        key: 'qwen2.5:7b',
      })
    })

    it('Ollama 未配置自有 appkey 时使用本地默认地址，但模型仍需显式选择', async () => {
      mockState.currentTranslationPlatform = 'ollama'
      mockGetApiKey.mockReturnValue({ appkey: '', key: '' })

      const { getTranslationApiKey } = await import('./get-api-key')
      expect(getTranslationApiKey('ollama')).toEqual({
        appkey: 'http://localhost:11434',
        key: '',
      })

      mockState.translationModel = 'llama3.2'
      expect(getTranslationApiKey('ollama')).toEqual({
        appkey: 'http://localhost:11434',
        key: 'llama3.2',
      })
    })
  })

  describe('getOcrApiKey', () => {
    it('传统 OCR 用户密钥为 falsy 时应使用默认配置', async () => {
      mockGetOcrApiKey.mockReturnValue(null)

      const { getOcrApiKey } = await import('./get-api-key')
      const result = getOcrApiKey('tencent')

      expect(result).toEqual({ appkey: 'default_tencent_appkey', key: 'default_tencent_key' })
    })

    it('传统 OCR 用户密钥为 undefined 时应使用默认配置', async () => {
      mockGetOcrApiKey.mockReturnValue(undefined)

      const { getOcrApiKey } = await import('./get-api-key')
      const result = getOcrApiKey('baidu')

      expect(result).toEqual({ appkey: 'default_baidu_ocr_appkey', key: 'default_baidu_ocr_key' })
    })

    it('传统 OCR 用户设置了密钥时应返回用户密钥', async () => {
      mockGetOcrApiKey.mockReturnValue({ appkey: 'ocr_user_appkey', key: 'ocr_user_key' })

      const { getOcrApiKey } = await import('./get-api-key')
      const result = getOcrApiKey('tencent')

      expect(result).toEqual({ appkey: 'ocr_user_appkey', key: 'ocr_user_key' })
    })

    it('传统 OCR 用户密钥为空时应使用默认配置', async () => {
      mockGetOcrApiKey.mockReturnValue({ appkey: '', key: '' })

      const { getOcrApiKey } = await import('./get-api-key')
      const result = getOcrApiKey('tencent')

      expect(result.appkey).toBe('default_tencent_appkey')
      expect(result.key).toBe('default_tencent_key')
    })

    it('默认配置也为空时应返回空字符串', async () => {
      mockGetOcrApiKey.mockReturnValue({ appkey: '', key: '' })

      const { getOcrApiKey } = await import('./get-api-key')
      const result = getOcrApiKey('google' as any)

      expect(result).toEqual({ appkey: '', key: '' })
    })

    it('传统 OCR SecretKey 不被 ocrModel 覆盖', async () => {
      mockState.currentOcrPlatform = 'youdao'
      mockState.ocrModel = 'should-not-override'
      mockGetApiKey.mockReturnValue({ appkey: 'shared-youdao', key: 'shared-secret' })

      const { getOcrApiKey } = await import('./get-api-key')
      const result = getOcrApiKey('youdao')

      expect(result).toEqual({ appkey: 'shared-youdao', key: 'shared-secret' })
    })

    it('免费公开 bilibili OCR 保留内部免费模型', async () => {
      const { getOcrApiKey } = await import('./get-api-key')
      expect(getOcrApiKey('bilibili')).toEqual({
        appkey: '',
        key: 'Index-Translate-35B-A3B',
      })
    })

    it('相同 provider 共用 userApiKeys：视觉 OCR 复用共用 appkey 但不把翻译模型当 OCR 模型', async () => {
      mockState.currentOcrPlatform = 'siliconflow'
      mockGetApiKey.mockReturnValue({ appkey: 'shared-sf', key: 'tencent/Hunyuan-MT-7B' })
      mockGetOcrApiKey.mockReturnValue({ appkey: 'legacy-ocr', key: 'legacy-model' })

      const { getOcrApiKey } = await import('./get-api-key')
      const result = getOcrApiKey('siliconflow')

      expect(result).toEqual({ appkey: 'shared-sf', key: '' })
    })

    it('旧 OCR 槽有自有 appkey 时兼容读取，但旧 key 不再隐式充当 OCR 模型', async () => {
      mockState.currentOcrPlatform = 'siliconflow'
      mockGetApiKey.mockReturnValue({ appkey: '', key: '' })
      mockGetOcrApiKey.mockReturnValue({ appkey: 'legacy-sf', key: 'legacy-ocr-model' })

      const { getOcrApiKey } = await import('./get-api-key')
      expect(getOcrApiKey('siliconflow')).toEqual({ appkey: 'legacy-sf', key: '' })
    })

    it('当前选中的视觉大模型使用 ocrModel 覆盖模型 ID', async () => {
      mockState.currentOcrPlatform = 'siliconflow'
      mockState.ocrModel = 'my-vision-ocr'
      mockGetApiKey.mockReturnValue({ appkey: 'shared-sf', key: 'tencent/Hunyuan-MT-7B' })

      const { getOcrApiKey } = await import('./get-api-key')
      const result = getOcrApiKey('siliconflow')

      expect(result).toEqual({ appkey: 'shared-sf', key: 'my-vision-ocr' })
    })

    it('内置共享 appkey 的视觉平台（GLM）保留内部模型，忽略 OCR 模型选择', async () => {
      mockState.currentOcrPlatform = 'glm'
      mockState.ocrModel = 'glm-4v-paid'
      mockGetApiKey.mockReturnValue({ appkey: '', key: '' })
      mockGetOcrApiKey.mockReturnValue({ appkey: '', key: '' })

      const { getOcrApiKey } = await import('./get-api-key')
      expect(getOcrApiKey('glm')).toEqual({
        appkey: 'default_glm_appkey',
        key: 'glm-4.7-flash',
      })
    })

    it('用户为共享视觉平台填了自己的 appkey 后必须显式选择 OCR 模型', async () => {
      mockState.currentOcrPlatform = 'glm'
      mockGetApiKey.mockReturnValue({ appkey: 'own-glm', key: '' })
      mockGetOcrApiKey.mockReturnValue({ appkey: '', key: '' })

      const { getOcrApiKey } = await import('./get-api-key')
      expect(getOcrApiKey('glm')).toEqual({ appkey: 'own-glm', key: '' })

      mockState.ocrModel = 'glm-4.6v'
      expect(getOcrApiKey('glm')).toEqual({ appkey: 'own-glm', key: 'glm-4.6v' })
    })

    it('utoolsai 视觉 OCR 必须显式选择模型', async () => {
      mockState.currentOcrPlatform = 'utoolsai'
      mockGetApiKey.mockReturnValue({ appkey: '', key: '' })
      mockGetOcrApiKey.mockReturnValue({ appkey: '', key: '' })

      const { getOcrApiKey } = await import('./get-api-key')
      expect(getOcrApiKey('utoolsai')).toEqual({ appkey: '', key: '' })

      mockState.ocrModel = 'utools-vision-model'
      expect(getOcrApiKey('utoolsai')).toEqual({ appkey: '', key: 'utools-vision-model' })
    })

    it('非当前 OCR provider 不应用模型覆盖，且不回退旧模型名', async () => {
      mockState.currentOcrPlatform = 'siliconflow'
      mockState.ocrModel = 'my-vision-ocr'
      mockGetApiKey.mockReturnValue({ appkey: 'shared-glm', key: 'glm-4.7-flash' })

      const { getOcrApiKey } = await import('./get-api-key')
      const result = getOcrApiKey('glm')

      expect(result).toEqual({ appkey: 'shared-glm', key: '' })
    })

    it('非共享的视觉 provider 未填 key 且未选模型时返回空模型', async () => {
      mockGetApiKey.mockReturnValue({ appkey: '', key: '' })
      mockGetOcrApiKey.mockReturnValue({ appkey: '', key: '' })

      const { getOcrApiKey } = await import('./get-api-key')
      expect(getOcrApiKey('deepseek')).toEqual({ appkey: '', key: '' })
      expect(getOcrApiKey('siliconflow')).toEqual({ appkey: '', key: '' })
    })

    it('历史 userOcrApiKeys 有值且共用槽为空时兼容读取 appkey，但模型需显式选择', async () => {
      mockState.currentOcrPlatform = 'siliconflow'
      mockState.ocrModel = 'deepseek-ai/DeepSeek-OCR'
      mockGetApiKey.mockReturnValue({ appkey: '', key: '' })
      mockGetOcrApiKey.mockReturnValue({ appkey: 'legacy-sf', key: 'legacy-ocr-model' })

      const { getOcrApiKey } = await import('./get-api-key')
      const result = getOcrApiKey('siliconflow')

      expect(result).toEqual({ appkey: 'legacy-sf', key: 'deepseek-ai/DeepSeek-OCR' })
    })

    it('共用槽只有 key 没有 appkey 时不遮蔽旧 OCR 槽的 appkey，也不拿翻译模型当 OCR 模型', async () => {
      mockState.currentOcrPlatform = 'siliconflow'
      mockState.ocrModel = 'explicit-ocr-model'
      mockGetApiKey.mockReturnValue({ appkey: '', key: 'shared-translation-model' })
      mockGetOcrApiKey.mockReturnValue({ appkey: 'legacy-ocr', key: 'legacy-ocr-model' })

      const { getOcrApiKey } = await import('./get-api-key')
      const result = getOcrApiKey('siliconflow')

      expect(result).toEqual({ appkey: 'legacy-ocr', key: 'explicit-ocr-model' })
    })
  })
})
