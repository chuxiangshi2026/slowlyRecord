<template>
  <div class="content">
    <h5 class="key-section-title">模型与密钥（模型中心）</h5>
    <p class="key-section-hint">
      密钥只需配置一次供所有用途共用；翻译、OCR、AI 助手各自独立选择 provider 与模型。AI 助手未选择时不调用模型。
    </p>

    <!-- 三用途独立模型选择 -->
    <div class="purpose-card" data-testid="purpose-translation">
      <div class="purpose-head">
        <div class="purpose-main">
          <label id="translation-provider-select-label" class="purpose-title">翻译</label>
          <span class="purpose-desc">文字/批量翻译与划词翻译</span>
        </div>
        <el-select
            aria-labelledby="translation-provider-select-label"
            data-testid="translation-provider-select"
            :model-value="wordsStore.currentTranslationPlatform"
            @update:model-value="(val: TranslationPlatform) => wordsStore.setTranslationPlatform(val)"
            placeholder="选择翻译引擎"
            style="width:160px"
        >
          <el-option-group v-for="group in translationEngineGroups" :key="group.label" :label="group.label">
            <el-option
                v-for="item in group.options"
                :key="item.value"
                :label="item.label"
                :value="item.value"
            />
          </el-option-group>
        </el-select>
      </div>
      <div class="purpose-model-row">
        <label id="translation-model-label" class="purpose-model-label">模型（必选）</label>
        <ModelCatalogSelect
            v-if="translationUsesCatalog"
            data-testid="translation-model-catalog"
            :provider="wordsStore.currentTranslationPlatform"
            purpose="translation"
            :model-value="wordsStore.translationModel || ''"
            :credential="credentialOf(wordsStore.currentTranslationPlatform)"
            labelledby="translation-model-label"
            :has-utools-ai="hasUtoolsAiRuntime()"
            @update:model-value="onTranslationModelSelect"
        />
        <span v-else class="purpose-model-fixed" data-testid="translation-model-fixed">{{ translationFixedModelText }}</span>
      </div>
      <div class="purpose-status">当前：{{ translationStatusText }}</div>
    </div>

    <div class="purpose-card" data-testid="purpose-ocr">
      <div class="purpose-head">
        <div class="purpose-main">
          <label id="ocr-provider-select-label" class="purpose-title">OCR 图片识别</label>
          <span class="purpose-desc">截图识别与图片取词</span>
        </div>
        <el-select
            aria-labelledby="ocr-provider-select-label"
            data-testid="ocr-provider-select"
            :model-value="wordsStore.currentOcrPlatform"
            @update:model-value="(val: OcrPlatform) => wordsStore.setOcrPlatform(val)"
            placeholder="选择 OCR 引擎"
            style="width:160px"
        >
          <el-option-group v-for="group in ocrEngineGroups" :key="group.label" :label="group.label">
            <el-option
                v-for="item in group.options"
                :key="item.value"
                :label="item.label"
                :value="item.value"
            />
          </el-option-group>
        </el-select>
      </div>
      <div class="purpose-model-row">
        <label id="ocr-model-label" class="purpose-model-label">模型（必选）</label>
        <ModelCatalogSelect
            v-if="ocrUsesCatalog"
            data-testid="ocr-model-catalog"
            :provider="wordsStore.currentOcrPlatform"
            purpose="ocr"
            :model-value="wordsStore.ocrModel || ''"
            :credential="credentialOf(wordsStore.currentOcrPlatform)"
            labelledby="ocr-model-label"
            :has-utools-ai="hasUtoolsAiRuntime()"
            @update:model-value="onOcrModelSelect"
        />
        <span v-else class="purpose-model-fixed" data-testid="ocr-model-fixed">{{ ocrFixedModelText }}</span>
      </div>
      <div class="purpose-status">当前：{{ ocrStatusText }}</div>
      <p v-if="isWebEnv" class="purpose-web-hint">
        Web 端建议使用 B站 Index-Translate、Google 或本地词典；其他引擎可能受浏览器跨域限制。
      </p>
    </div>

    <div class="purpose-card" data-testid="purpose-ai">
      <div class="purpose-head">
        <div class="purpose-main">
          <label id="ai-provider-select-label" class="purpose-title">AI 助手</label>
          <span class="purpose-desc">单词问答、个性助记与连续对话</span>
        </div>
        <el-select
            aria-labelledby="ai-provider-select-label"
            data-testid="ai-provider-select"
            :model-value="wordsStore.aiAssistantProvider"
            @update:model-value="onAiProviderChange"
            placeholder="选择 AI 模型"
            style="width:160px"
        >
          <el-option label="未选择（不调用模型）" value=""/>
          <el-option
              v-for="option in aiProviderOptions"
              :key="option.value"
              :label="option.label"
              :value="option.value"
          />
        </el-select>
      </div>
      <div class="purpose-model-row">
        <label id="ai-model-label" class="purpose-model-label">模型（必选）</label>
        <ModelCatalogSelect
            v-if="wordsStore.aiAssistantProvider"
            data-testid="ai-model-catalog"
            :provider="wordsStore.aiAssistantProvider"
            purpose="ai"
            :model-value="wordsStore.aiAssistantModel || ''"
            :credential="credentialOf(wordsStore.aiAssistantProvider)"
            labelledby="ai-model-label"
            :has-utools-ai="hasUtoolsAiRuntime()"
            @update:model-value="onAiModelSelect"
        />
        <span v-else class="purpose-model-fixed" data-testid="ai-model-fixed">请先选择 AI 模型服务</span>
      </div>
      <div class="purpose-status">当前：{{ aiStatusText }}</div>
    </div>

    <div class="free-quota-item">
      <span class="free-quota-text">内置免费翻译额度：未配置自己的密钥时，使用 B站 Index-Translate、Google、MyMemory 等免费公共接口或内置共享密钥，待翻译文本会发送给对应服务商（会访问 index-translate.bilibili.com、translate.googleapis.com、api.mymemory.translated.net、open.bigmodel.cn，按引擎与降级顺序）；免费额度每日限 {{ USAGE_LIMITS.TRANSLATION_DAILY_LIMIT }} 次（普通与批量翻译共用），用尽后当日自动降级或提示；关闭后未配置密钥的引擎将不可用</span>
      <el-switch
          :model-value="wordsStore.builtinFreeTranslate"
          aria-label="内置免费翻译额度"
          @change="(val: string | number | boolean) => wordsStore.setBuiltinFreeTranslate(Boolean(val))"
      />
    </div>
    <p class="key-section-hint">开启后默认使用 B站 Index-Translate（免配置），免费额度每日限 {{ USAGE_LIMITS.TRANSLATION_DAILY_LIMIT }} 次，耗尽或限流时自动降级；需要更高额度或指定引擎时填写自己的 API Key（本机保存，uTools 端加密后随账号同步）</p>

    <!-- 单一共用凭据列表：同 provider 翻译/OCR 只配置一次 -->
    <h5 class="key-section-title">共用凭据</h5>
    <el-collapse v-model="activeCredentialKeys" class="key-collapse" data-testid="shared-credential-list">
      <el-collapse-item
          v-for="engine in credentialEngines"
          :key="engine.value"
          :name="engine.value"
          class="credential-engine"
          :data-platform="engine.value"
      >
        <template #title>
          <span class="key-engine-name">{{ engine.label }}</span>
          <el-tag size="small" disable-transitions
                  :type="hasKey(wordsStore.userApiKeys, engine.value) ? 'success' : 'info'">
            {{ hasKey(wordsStore.userApiKeys, engine.value) ? '已配置' : '未配置' }}
          </el-tag>
        </template>
        <div class="key-field">
          <label>{{ engine.value === 'ollama' ? '服务地址' : 'AppKey' }}</label>
          <el-input v-model="wordsStore.userApiKeys[engine.value].appkey"
                    @update:model-value="(val: string) => updateKey(engine.value, 'appkey', val)"
                    :placeholder="keyPlaceholders(engine.value).appkey" clearable/>
        </div>
        <div v-if="!isLlmCredential(engine.value)" class="key-field">
          <label>{{ keyFieldLabel(engine.value) }}</label>
          <el-input v-model="wordsStore.userApiKeys[engine.value].key"
                    :disabled="keyFieldDisabled(engine.value)"
                    @update:model-value="(val: string) => updateKey(engine.value, 'key', val)"
                    :placeholder="keyPlaceholders(engine.value).key" clearable/>
        </div>
        <p v-else class="credential-model-hint">模型不在这里填写，请在上方对应用途卡片中点击「获取模型」并选择。</p>
        <div v-if="engine.value === 'custom'" class="key-field">
          <label>接口协议</label>
          <el-select data-testid="custom-ai-protocol"
                     :model-value="customAiProtocol"
                     @update:model-value="(val: string) => updateKey('custom', 'protocol', val)">
            <el-option v-for="option in CUSTOM_AI_PROTOCOL_OPTIONS" :key="option.value" :label="option.label" :value="option.value"/>
          </el-select>
        </div>
        <div v-if="engine.value === 'custom' || engine.value === 'openai'" class="key-field">
          <label>服务地址</label>
          <el-input v-model="wordsStore.userApiKeys[engine.value].baseUrl"
                    @update:model-value="(val: string) => updateKey(engine.value, 'baseUrl', val)"
                    :placeholder="engine.value === 'openai' ? '可选，默认 https://api.openai.com/v1，也可填代理地址' : customServicePlaceholder" clearable/>
        </div>
        <div class="key-test-row">
          <el-button size="small" :loading="translationTesting[engine.value]" @click="runTranslationTest(engine.value)">测试配置</el-button>
          <span v-if="translationTestResults[engine.value]" :class="translationTestResults[engine.value]!.success ? 'test-success' : 'test-error'">
            {{ translationTestResults[engine.value]!.message }}
          </span>
          <span v-if="translationTestResults[engine.value]?.detail" class="test-detail">{{ translationTestResults[engine.value]!.detail }}</span>
        </div>
      </el-collapse-item>
    </el-collapse>

    <!-- 申请密钥入口：与各引擎密钥配置放在一起，方便配置时直接跳转申请 -->
    <div class="apply-key-block">
      <h5 style="text-align:center;">申请密钥</h5>
      <p class="limit-info">
        翻译、OCR 与 AI 助手共用同一份凭据：同 provider 只需填写一次，模型在上方用途卡片中单独获取并选择。截图识别可优先使用本地识别（离线、不限次数）或 B站 Index 视觉（免配置、不限次数）；uTools AI 免配置但消耗 uTools AI 额度（需手动选择具体模型）。需 Key 的引擎填写自己的密钥后不限次数。计次只在截图/选图成功时发生，取消不消耗次数。</p>

      <div v-for="platform in TRANSLATION_PLATFORM_LINKS"
           :key="platform.key"
           class="titles">
        <div class="setting-item">
          <div class="content">{{ platform.content }}</div>
          <a href="#"
             @click.prevent="openUrl(platform.url)"
             class="external-link">跳转{{ platform.name }}</a>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import {computed, ref} from 'vue'
import {useWordsStore} from "@/stores/words.ts";
import type {CustomAiProtocol, OcrPlatform, TranslationPlatform} from "@/types/words";
import {TRANSLATION_PLATFORM_LINKS} from "@/config.ts";
import {USAGE_LIMITS} from "@/constants";
import {isUtools, isWeb} from "@/adapters/platform";
import {
  getAiModelProviderOptions,
  getAvailableTranslationEngineGroups,
  getOcrEngine,
  getOcrEngineGroups,
  getTranslationEngine,
  OCR_KEY_PLATFORMS,
  TRANSLATION_KEY_PLATFORMS,
} from "@/utils/engine-options";
import {testTranslationConnection, type ConnectionTestResult} from "@/utils/api-connection-test";
import {CUSTOM_AI_PROTOCOL_OPTIONS, normalizeCustomAiProtocol} from "@/utils/custom-ai-protocol";
import {getAiProviderStatusText, canApplyModelOverride, hasBuiltinAppkey, isModelEditablePlatform} from "@/utils/model-credentials";
import {getOcrApiKey, getTranslationApiKey} from "@/utils/get-api-key";
import {getCustomAiConfig} from "@/utils/ai-access";
import type {ModelCatalogCredential} from "@/utils/model-catalog";
import ModelCatalogSelect from "./ModelCatalogSelect.vue";

const openUrl = (url: string) => {
  if (isUtools()) {
    (window as any).utools?.shellOpenExternal?.(url);
  } else {
    window.open(url, '_blank');
  }
}

const props = defineProps<{ initialEngine?: TranslationPlatform }>()
const wordsStore = useWordsStore();
const customAiProtocol = computed<CustomAiProtocol>(() =>
  normalizeCustomAiProtocol(wordsStore.userApiKeys.custom?.protocol)
)
const customServicePlaceholder = computed(() => {
  if (customAiProtocol.value === 'openai-responses') return '如 https://api.openai.com/v1，也可填完整 /responses 地址'
  if (customAiProtocol.value === 'anthropic') return '如 https://api.anthropic.com，自动补 /v1/messages'
  if (customAiProtocol.value === 'gemini') return '如 https://generativelanguage.googleapis.com/v1beta，按模型自动补全'
  return '如 https://api.openai.com/v1，也可填到 /chat/completions'
})
// ===== 模型中心：三用途 provider / 模型覆盖 =====
const hasUtoolsAiRuntime = () =>
  isUtools() && typeof window !== 'undefined' && typeof (window as any).utools?.ai === 'function'
const isWebEnv = isWeb()
const translationEngineGroups = getAvailableTranslationEngineGroups()
const ocrEngineGroups = getOcrEngineGroups()
  .map(group => ({
    ...group,
    options: group.options.filter(option => option.value !== 'utoolsai' || hasUtoolsAiRuntime()),
  }))
  .filter(group => group.options.length > 0)
const aiProviderOptions = getAiModelProviderOptions()
  .filter(option => option.value !== 'utoolsai' || hasUtoolsAiRuntime())

const translationActualKey = computed(() => getTranslationApiKey(wordsStore.currentTranslationPlatform))
const ocrActualKey = computed(() => getOcrApiKey(wordsStore.currentOcrPlatform))
const translationModelEditable = computed(() => {
  const provider = wordsStore.currentTranslationPlatform
  return canApplyModelOverride({
    provider,
    purpose: 'translation',
    ownAppkey: Boolean(wordsStore.userApiKeys?.[provider]?.appkey?.trim()),
    hasBuiltinAppkey: hasBuiltinAppkey(provider),
  })
})
const ocrModelEditable = computed(() => {
  const provider = wordsStore.currentOcrPlatform
  const ownAppkey = Boolean(
    wordsStore.userApiKeys?.[provider as TranslationPlatform]?.appkey?.trim()
    || wordsStore.userOcrApiKeys?.[provider]?.appkey?.trim()
  )
  return canApplyModelOverride({
    provider,
    purpose: 'ocr',
    ownAppkey,
    hasBuiltinAppkey: hasBuiltinAppkey(provider),
  })
})
const translationModelBuiltinBlocked = computed(() =>
  isModelEditablePlatform(wordsStore.currentTranslationPlatform, 'translation') && !translationModelEditable.value
)
const ocrModelBuiltinBlocked = computed(() =>
  isModelEditablePlatform(wordsStore.currentOcrPlatform, 'ocr') && !ocrModelEditable.value
)
// 免费公共视觉/翻译模型固定使用内置模型，不展示模型目录
const translationFreePublic = computed(() => wordsStore.currentTranslationPlatform === 'bilibili')
const ocrFreePublic = computed(() => wordsStore.currentOcrPlatform === 'bilibili')
const translationUsesCatalog = computed(() =>
  isModelEditablePlatform(wordsStore.currentTranslationPlatform, 'translation')
  && !translationModelBuiltinBlocked.value
  && !translationFreePublic.value
)
const ocrUsesCatalog = computed(() =>
  isModelEditablePlatform(wordsStore.currentOcrPlatform, 'ocr')
  && !ocrModelBuiltinBlocked.value
  && !ocrFreePublic.value
)
const translationFixedModelText = computed(() => {
  const provider = wordsStore.currentTranslationPlatform
  if (!isModelEditablePlatform(provider, 'translation')) return '传统引擎使用 SecretKey，无需选择模型'
  if (translationFreePublic.value) return `免费公共模型固定为 ${(translationActualKey.value.key || '').trim() || '内置模型'}`
  return `使用内置共享 Key 时模型固定为 ${(translationActualKey.value.key || '').trim() || '内置模型'}，填写自己的 AppKey 后可获取并选择模型`
})
const ocrFixedModelText = computed(() => {
  const provider = wordsStore.currentOcrPlatform
  if (!isModelEditablePlatform(provider, 'ocr')) return '传统 OCR 使用 SecretKey，无需选择模型'
  if (ocrFreePublic.value) return `免费公共模型固定为 ${(ocrActualKey.value.key || '').trim() || '内置模型'}`
  return `使用内置共享 Key 时模型固定为 ${(ocrActualKey.value.key || '').trim() || '内置模型'}，填写自己的 AppKey 后可获取并选择模型`
})
const credentialOf = (provider: string): ModelCatalogCredential => {
  const shared = (wordsStore.userApiKeys as any)?.[provider]
  const legacyOcr = (wordsStore.userOcrApiKeys as any)?.[provider]
  const entry = shared || legacyOcr || {}
  return {
    appkey: entry.appkey || '',
    key: entry.key || '',
    baseUrl: entry.baseUrl || '',
    protocol: entry.protocol,
  }
}

const engineStatusSuffix = (
  engine: { config: string; quota?: boolean } | undefined,
  provider: string,
  appkey: string
) => {
  if (!engine) return ''
  if (engine.quota) {
    return provider === 'utoolsai' && !hasUtoolsAiRuntime() ? ' · 当前环境不可用' : ''
  }
  if (engine.config === 'none') return ''
  if (!appkey.trim()) return provider === 'ollama' ? ' · 未配置本地服务地址' : ' · 未配置 API Key'
  return ''
}
const translationStatusText = computed(() => {
  const provider = wordsStore.currentTranslationPlatform
  const engine = getTranslationEngine(provider)
  const label = engine?.label || provider
  const actual = translationActualKey.value
  const model = isModelEditablePlatform(provider, 'translation') ? (actual.key || '').trim() : ''
  return `${label}${model ? ` · ${model}` : ''}${engineStatusSuffix(engine, provider, actual.appkey || '')}`
})
const ocrStatusText = computed(() => {
  const provider = wordsStore.currentOcrPlatform
  const engine = getOcrEngine(provider)
  const label = engine?.label || provider
  const actual = ocrActualKey.value
  const model = isModelEditablePlatform(provider, 'ocr') ? (actual.key || '').trim() : ''
  return `${label}${model ? ` · ${model}` : ''}${engineStatusSuffix(engine, provider, actual.appkey || '')}`
})
const aiStatusText = computed(() => {
  const provider = wordsStore.aiAssistantProvider
  if (!provider) return '未选择（不调用模型）'
  const option = aiProviderOptions.find(item => item.value === provider)
  const label = option?.label || provider
  const config = getCustomAiConfig()
  const keyEntry = (wordsStore.userApiKeys as Record<string, { appkey?: string; key?: string; baseUrl?: string } | undefined>)?.[provider]
  return getAiProviderStatusText({
    provider,
    label,
    config,
    keyEntry,
    modelOverride: wordsStore.aiAssistantModel,
    hasUtoolsAi: hasUtoolsAiRuntime(),
  })
})

const onTranslationModelSelect = (val: string) => {
  if (translationModelEditable.value) wordsStore.setTranslationModel(val || '')
}
const onOcrModelSelect = (val: string) => {
  if (ocrModelEditable.value) wordsStore.setOcrModel(val || '')
}
const onAiModelSelect = (val: string) => {
  if (!wordsStore.aiAssistantProvider) return
  wordsStore.setAiAssistantModel(wordsStore.aiAssistantProvider, val || '')
}
const onAiProviderChange = (val: TranslationPlatform | '') => {
  const next = (val || '') as TranslationPlatform | ''
  const nextModel = next && next === wordsStore.aiAssistantProvider ? wordsStore.aiAssistantModel : ''
  wordsStore.setAiAssistantModel(next, nextModel)
}

const translationTesting = ref<Record<string, boolean>>({})
const translationTestResults = ref<Record<string, ConnectionTestResult>>({})
const translationTestRuns: Record<string, number> = {}

const runTranslationTest = async (platform: TranslationPlatform) => {
  if (!wordsStore.userApiKeys[platform]?.appkey?.trim()) {
    translationTestResults.value[platform] = {success: false, message: '请先填写 AppKey'}
    return
  }
  const run = (translationTestRuns[platform] || 0) + 1
  translationTestRuns[platform] = run
  translationTesting.value[platform] = true
  delete translationTestResults.value[platform]
  try {
    const result = await testTranslationConnection(platform)
    if (translationTestRuns[platform] === run) translationTestResults.value[platform] = result
  } finally {
    if (translationTestRuns[platform] === run) translationTesting.value[platform] = false
  }
}

const updateKey = (index: TranslationPlatform, field: 'appkey' | 'key' | 'baseUrl' | 'protocol', val: string) => {
  translationTestRuns[index] = (translationTestRuns[index] || 0) + 1
  translationTesting.value[index] = false
  delete translationTestResults.value[index]
  // 服务地址与自定义协议随对应字段更新，其余字段保留原值；共用 provider 由 store 同步 OCR 槽
  const current = wordsStore.userApiKeys[index];
  wordsStore.setApiKey(
    index,
    field === 'appkey' ? val : current.appkey,
    field === 'key' ? val : current.key,
    field === 'baseUrl' ? val : current.baseUrl,
    field === 'protocol' ? normalizeCustomAiProtocol(val) : current.protocol,
  );
}

// ===== 共用凭据列表 =====
// 只需 AppKey、无需 SecretKey 的引擎
const singleKeyPlatforms = ['deepl']
// 生成式模型 provider：凭据行只维护 Key/服务地址/协议，模型在用途卡片中选择
const llmCredentialPlatforms = ['deepseek', 'qwen', 'kimi', 'glm', 'minimax', 'hunyuan', 'qiniu', 'ollama', 'spark', 'siliconflow', 'openai', 'custom']
const isLlmCredential = (platform: string) => llmCredentialPlatforms.includes(platform)
type ApiKeyMap = Record<string, { appkey: string; key: string; baseUrl?: string; protocol?: CustomAiProtocol }>

const credentialEngines = computed(() => {
  // 翻译与 OCR 的 provider 合并去重：同 provider 共用一份凭据
  const platforms = [...new Set<string>([...TRANSLATION_KEY_PLATFORMS, ...OCR_KEY_PLATFORMS])]
  return platforms.map(platform => ({
    value: platform as TranslationPlatform,
    label: getTranslationEngine(platform)?.label || getOcrEngine(platform)?.label || platform,
  }))
})

const hasKey = (keys: ApiKeyMap, name: string) => {
  if (isLlmCredential(name)) return !!keys[name]?.appkey?.trim()
  return !!(keys[name]?.appkey || keys[name]?.key)
}

// 第二个字段的标题：传统引擎是 SecretKey / 区域
const keyFieldLabel = (platform: string) => platform === 'azure' ? '区域' : 'SecretKey'

const userAppkeyOf = (platform: string) =>
  (wordsStore.userApiKeys as ApiKeyMap)[platform]?.appkey?.trim()

const keyFieldDisabled = (platform: string) => singleKeyPlatforms.includes(platform)

const keyPlaceholders = (platform: string) => {
  if (platform === 'ollama') return { appkey: '服务地址，如 http://localhost:11434', key: '' }
  if (platform === 'azure') return { appkey: '必填，订阅 Key', key: '区域，如 eastasia' }
  if (platform === 'xftrans') return { appkey: '必填，APPID:APIKey（冒号分隔）', key: '必填，APISecret' }
  if (platform === 'spark') return { appkey: '留空使用内置共享 Key；MaaS 填 ak- 开头 APIKey，旧平台填 APIPassword', key: '' }
  if (platform === 'siliconflow') return { appkey: '必填，硅基流动 API Key', key: '' }
  if (platform === 'custom') return { appkey: '必填，服务商 API Key', key: '' }
  if (platform === 'openai') return { appkey: '必填，OpenAI API Key', key: '' }
  if (platform === 'glm') return { appkey: '留空使用内置共享 Key，填写后使用自己的 API Key', key: '' }
  if (llmCredentialPlatforms.includes(platform)) return { appkey: '必填，API Key', key: '' }
  if (platform === 'deepl') return { appkey: '必填，API Key（免费版以 :fx 结尾）', key: '该引擎无需 SecretKey' }
  return { appkey: 'AppID / AppKey', key: 'SecretKey' }
}

// 默认展开当前使用的引擎；从 AI 设置进入时直接展开自定义协议配置
const initialTranslationEngine = props.initialEngine || wordsStore.currentTranslationPlatform
const activeCredentialKeys = ref<string[]>(
  (credentialEngines.value.map(item => item.value) as string[]).includes(initialTranslationEngine)
    ? [initialTranslationEngine]
    : []
)
</script>

<style scoped lang="scss">
.content {
  padding: 0 20px;
  color: var(--utools-text-secondary);
  font-size: 12px;
}

/* 密钥配置折叠面板 */
.key-section-title {
  text-align: center;
  color: var(--utools-text-secondary);
  margin: 8px 0;
}

.key-section-hint {
  margin: 0 0 6px;
  text-align: center;
  font-size: 12px;
  line-height: 1.5;
  color: var(--utools-text-tertiary);
}

/* 模型中心：三用途卡片 */
.purpose-card {
  margin: 6px 0 10px;
  padding: 10px 12px;
  border-radius: 10px;
  background: var(--utools-bg-card);
  border: 1px solid var(--utools-border-divider);

  .purpose-head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 10px;
  }

  .purpose-main {
    display: flex;
    flex-direction: column;
    gap: 2px;
    min-width: 0;
  }

  .purpose-title {
    font-size: 13px;
    font-weight: 600;
    color: var(--utools-text-primary);
  }

  .purpose-desc {
    font-size: 11px;
    color: var(--utools-text-tertiary);
  }

  .purpose-model-row {
    display: flex;
    align-items: flex-start;
    gap: 8px;
    margin-top: 8px;

    .purpose-model-label {
      flex: 0 0 72px;
      padding-top: 6px;
      text-align: right;
      color: var(--utools-text-secondary);
      font-size: 12px;
    }

    .purpose-model-fixed {
      flex: 1;
      padding-top: 6px;
      font-size: 12px;
      line-height: 1.5;
      color: var(--utools-text-tertiary);
    }
  }

  .purpose-status {
    margin-top: 6px;
    font-size: 11px;
    line-height: 1.5;
    color: var(--utools-text-tertiary);
    overflow-wrap: anywhere;
  }

  .purpose-model-hint {
    margin: 4px 0 0;
    font-size: 11px;
    line-height: 1.5;
    color: var(--utools-text-tertiary);
  }

  .purpose-web-hint {
    margin: 4px 0 0;
    font-size: 11px;
    line-height: 1.5;
    color: var(--utools-text-tertiary);
  }
}

/* 内置免费翻译额度开关 */
.free-quota-item {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  margin: 8px 0 8px;

  .free-quota-text {
    flex: 1;
    font-size: 12px;
    line-height: 1.5;
    color: var(--utools-text-tertiary);
  }
}

.key-collapse {
  --el-collapse-header-height: 40px;
  border-top: none;

  .key-engine-name {
    font-weight: 600;
    margin-right: 8px;
  }

  :deep(.el-collapse-item__header) {
    gap: 4px;
  }

  :deep(.el-collapse-item__content) {
    padding-bottom: 12px;
  }
}

.key-field {
  display: flex;
  align-items: center;
  gap: 8px;
  margin: 6px 0;

  label {
    flex: 0 0 72px;
    text-align: right;
    color: var(--utools-text-secondary);
    font-size: 13px;
  }

  .el-input,
  .el-select {
    flex: 1;
  }
}

.model-actions {
  display: flex;
  align-items: flex-start;
  flex-wrap: wrap;
  gap: 8px;
  margin: 4px 0 8px 80px;
  font-size: 12px;
  line-height: 1.5;

  .model-hint {
    color: var(--utools-text-tertiary);
  }

  .model-error {
    color: var(--el-color-danger);
  }
}

.credential-model-hint {
  margin: 4px 0 8px 80px;
  font-size: 11px;
  line-height: 1.5;
  color: var(--utools-text-tertiary);
}

.key-test-row {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
  margin: 8px 0 4px 80px;
  font-size: 12px;
  line-height: 1.5;

  .test-success {
    color: var(--el-color-success);
  }

  .test-error {
    color: var(--el-color-danger);
  }

  .test-detail {
    flex-basis: 100%;
    color: var(--utools-text-secondary);
    overflow-wrap: anywhere;
  }
}

:deep(.el-input.is-disabled .el-input__wrapper) {
  background-color: var(--utools-bg-tertiary);
  border-color: var(--utools-border-primary);
  color: var(--utools-text-disabled);
  cursor: not-allowed;
}

:deep(.el-input.is-disabled .el-input__inner) {
  color: var(--utools-text-disabled);
  cursor: not-allowed;
}

:deep(.el-input__wrapper) {
  background-color: var(--utools-bg-input);
}

:deep(.el-input__inner) {
  color: var(--utools-text-primary);
}

/* 申请密钥入口 */
.apply-key-block {
  margin-top: 16px;

  h5 {
    margin: 8px 0;
    color: var(--utools-text-secondary);
  }

  .limit-info {
    margin: 0 20px 10px;
    font-size: 12px;
    line-height: 1.5;
    color: var(--utools-text-tertiary);
  }

  .titles {
    .setting-item {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 10px;
    }

    & + .titles {
      margin-top: 10px;
    }
  }

  .setting-item .content {
    padding: 0;
  }

  .external-link {
    flex-shrink: 0;
    color: var(--utools-primary);
    font-size: 12px;
    text-decoration: none;
  }
}
</style>
