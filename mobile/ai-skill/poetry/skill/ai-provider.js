/**
 * 微信原生 AI Skill 的自配模型判定与请求。
 *
 * 只接受用户在 slowly_translation_keys 中显式填写的 Key / 地址 / 模型，
 * 不读取 DefaultApiKeys，也不调用任何免费翻译接口。
 * 错误信息不包含密钥、地址或配置原文。
 */
'use strict'

const TIMEOUT_MS = 20 * 1000
const PROVIDER_SCAN_ORDER = ['openai', 'deepseek', 'qwen', 'kimi', 'glm', 'ollama']
const PROVIDER_DEFAULTS = {
  openai: { endpoint: 'https://api.openai.com/v1/chat/completions', model: 'gpt-4o-mini' },
  deepseek: { endpoint: 'https://api.deepseek.com/v1/chat/completions', model: 'deepseek-chat' },
  qwen: { endpoint: 'https://dashscope.aliyuncs.com/compatible-mode/v1/chat/completions', model: 'qwen-max' },
  kimi: { endpoint: 'https://api.moonshot.cn/v1/chat/completions', model: 'kimi-k2.6' },
  glm: { endpoint: 'https://open.bigmodel.cn/api/paas/v4/chat/completions', model: 'glm-4.7-flash' },
}

function resolveOpenAiEndpoint(baseUrl, fallback) {
  const trimmed = String(baseUrl || '').trim().replace(/\/+$/, '')
  if (!trimmed) return fallback
  if (!/^https?:\/\//i.test(trimmed)) return null
  if (/\/chat\/completions$/i.test(trimmed)) return trimmed
  return /^[a-z]+:\/\/[^/]+$/i.test(trimmed) ? `${trimmed}/v1/chat/completions` : `${trimmed}/chat/completions`
}

function resolveOllamaEndpoint(rawUrl) {
  const trimmed = String(rawUrl || '').trim().replace(/\/+$/, '')
  if (!trimmed || !/^https?:\/\//i.test(trimmed)) return null
  return /\/api\/chat$/i.test(trimmed) ? trimmed : `${trimmed}/api/chat`
}

function resolveProviderConfig(provider, entry) {
  if (!PROVIDER_SCAN_ORDER.includes(provider) || !entry || typeof entry !== 'object') return null
  const appkey = String(entry.appkey || '').trim()
  if (!appkey) return null
  if (provider === 'ollama') {
    if (!String(entry.key || '').trim()) return null
    const endpoint = resolveOllamaEndpoint(appkey)
    if (!endpoint) return null
    return {
      provider: 'ollama',
      apiKey: '',
      model: String(entry.key || '').trim(),
      endpoint,
    }
  }
  const defaults = PROVIDER_DEFAULTS[provider]
  const endpoint = resolveOpenAiEndpoint(entry.baseUrl, defaults.endpoint)
  if (!endpoint) return null
  const model = String(entry.key || '').trim()
  if (!model) return null
  return { provider, apiKey: appkey, model, endpoint }
}

function resolveCustomAiConfig(translationConfig, preferredProvider) {
  const userKeys = (translationConfig && translationConfig.keys) || {}
  const preferred = preferredProvider || (translationConfig && translationConfig.platform) || ''
  const ordered = PROVIDER_SCAN_ORDER.includes(preferred)
    ? [preferred, ...PROVIDER_SCAN_ORDER.filter(provider => provider !== preferred)]
    : PROVIDER_SCAN_ORDER
  for (const provider of ordered) {
    const config = resolveProviderConfig(provider, userKeys[provider])
    if (config) return config
  }
  return null
}

function requestModel(config, prompt) {
  const headers = { 'Content-Type': 'application/json' }
  const messages = [
    { role: 'system', content: '你是记忆联想助手，只输出简短中文助记。' },
    { role: 'user', content: prompt },
  ]
  let data
  if (config.provider === 'ollama') {
    data = { model: config.model, stream: false, messages }
  } else {
    headers.Authorization = `Bearer ${config.apiKey}`
    data = { model: config.model, messages, temperature: 0.7, max_tokens: 300 }
  }

  return new Promise((resolve, reject) => {
    const api = typeof wx !== 'undefined' ? wx : globalThis && globalThis.wx
    if (!api || typeof api.request !== 'function') {
      reject(new Error('AI 请求环境不可用'))
      return
    }
    let settled = false
    let task = null
    const timer = setTimeout(() => {
      if (settled) return
      settled = true
      try { if (task && typeof task.abort === 'function') task.abort() } catch { /* ignore */ }
      reject(new Error('AI 请求超时'))
    }, TIMEOUT_MS)
    const finish = (fn) => {
      if (settled) return
      settled = true
      clearTimeout(timer)
      fn()
    }
    try {
      task = api.request({
        url: config.endpoint,
        method: 'POST',
        header: headers,
        data,
        timeout: TIMEOUT_MS,
        success: (res) => finish(() => {
          const status = Number(res && res.statusCode)
          if (!Number.isFinite(status) || status < 200 || status >= 300) {
            const error = new Error(status === 429 ? '自配 AI 请求被限流' : '自配 AI 请求失败')
            error.status = status
            reject(error)
            return
          }
          let payload = res && res.data
          if (typeof payload === 'string') {
            try { payload = JSON.parse(payload) } catch { payload = null }
          }
          const content = config.provider === 'ollama'
            ? payload && payload.message && payload.message.content
            : payload && payload.choices && payload.choices[0] && payload.choices[0].message && payload.choices[0].message.content
          resolve(String(content || ''))
        }),
        fail: () => finish(() => reject(new Error('AI 请求失败'))),
      })
    } catch {
      finish(() => reject(new Error('AI 请求失败')))
    }
  })
}

module.exports = {
  TIMEOUT_MS,
  PROVIDER_SCAN_ORDER,
  resolveOpenAiEndpoint,
  resolveOllamaEndpoint,
  resolveProviderConfig,
  resolveCustomAiConfig,
  requestModel,
}
