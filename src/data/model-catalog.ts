export type BundledModelKind = 'chat' | 'embedding' | 'image' | 'audio' | 'rerank' | 'ocr' | 'other'

export interface BundledModelSeed {
  id: string
  label?: string
  kind?: BundledModelKind
  capabilities?: { chat?: boolean; vision?: boolean; tools?: boolean }
  recommended?: boolean
  note?: string
}

/**
 * 集中维护的内置模型目录：收录各服务可对话模型与 OCR 视觉模型，用于离线或在线模型列表不可用时兜底。
 * 新增 provider 或调整模型目录时只改这里，避免各处散落硬编码；推荐仅作提示，不会自动选中。
 */
export const BUNDLED_MODEL_CATALOG: Record<string, BundledModelSeed[]> = {
  deepseek: [
    {
      id: 'deepseek-flash',
      label: 'DeepSeek Flash（经济通用）',
      kind: 'chat',
      capabilities: { chat: true },
      recommended: true,
      note: '经济通用别名，适合日常对话与翻译',
    },
    {
      id: 'deepseek-v4-pro',
      label: 'DeepSeek V4 Pro',
      kind: 'chat',
      capabilities: { chat: true },
      note: '复杂推理与高质量任务',
    },
    {
      id: 'deepseek-v4-flash',
      label: 'DeepSeek V4 Flash',
      kind: 'chat',
      capabilities: { chat: true, vision: true },
      note: '旧版兼容别名，支持图片识别',
    },
  ],
  openai: [
    {
      id: 'gpt-4o-mini',
      label: 'GPT-4o mini',
      kind: 'chat',
      capabilities: { chat: true, vision: true, tools: true },
      recommended: true,
    },
    {
      id: 'gpt-4o',
      label: 'GPT-4o',
      kind: 'chat',
      capabilities: { chat: true, vision: true, tools: true },
    },
    {
      id: 'gpt-4.1-mini',
      label: 'GPT-4.1 mini',
      kind: 'chat',
      capabilities: { chat: true, vision: true, tools: true },
    },
    {
      id: 'gpt-4.1',
      label: 'GPT-4.1',
      kind: 'chat',
      capabilities: { chat: true, vision: true, tools: true },
    },
    {
      id: 'o3-mini',
      label: 'o3-mini',
      kind: 'chat',
      capabilities: { chat: true, tools: true },
    },
  ],
  custom: [
    {
      id: 'gpt-4o-mini',
      label: 'GPT-4o mini（OpenAI 兼容）',
      kind: 'chat',
      capabilities: { chat: true },
      recommended: true,
    },
    {
      id: 'gpt-4o',
      label: 'GPT-4o（OpenAI 兼容）',
      kind: 'chat',
      capabilities: { chat: true },
    },
    {
      id: 'deepseek-v4-flash',
      label: 'DeepSeek V4 Flash（OpenAI 兼容）',
      kind: 'chat',
      capabilities: { chat: true },
    },
    {
      id: 'qwen-max',
      label: '通义千问 Max（OpenAI 兼容）',
      kind: 'chat',
      capabilities: { chat: true },
    },
    {
      id: 'claude-sonnet-4-5',
      label: 'Claude Sonnet 4.5（Anthropic）',
      kind: 'chat',
      capabilities: { chat: true },
    },
    {
      id: 'gemini-2.5-flash',
      label: 'Gemini 2.5 Flash（Gemini）',
      kind: 'chat',
      capabilities: { chat: true },
    },
  ],
  qwen: [
    {
      id: 'qwen-max',
      label: '通义千问 Max',
      kind: 'chat',
      capabilities: { chat: true },
      recommended: true,
    },
    {
      id: 'qwen-plus',
      label: '通义千问 Plus',
      kind: 'chat',
      capabilities: { chat: true },
    },
    {
      id: 'qwen-turbo',
      label: '通义千问 Turbo',
      kind: 'chat',
      capabilities: { chat: true },
    },
    {
      id: 'qwen-vl-max',
      label: '通义千问 VL Max',
      kind: 'chat',
      capabilities: { chat: true, vision: true },
    },
  ],
  kimi: [
    {
      id: 'kimi-k2.6',
      label: 'Kimi K2.6',
      kind: 'chat',
      capabilities: { chat: true },
      recommended: true,
    },
    {
      id: 'moonshot-v1-8k',
      label: 'Moonshot v1 8K',
      kind: 'chat',
      capabilities: { chat: true },
    },
    {
      id: 'moonshot-v1-32k',
      label: 'Moonshot v1 32K',
      kind: 'chat',
      capabilities: { chat: true },
    },
    {
      id: 'moonshot-v1-128k',
      label: 'Moonshot v1 128K',
      kind: 'chat',
      capabilities: { chat: true },
    },
  ],
  glm: [
    {
      id: 'glm-4.7-flash',
      label: 'GLM-4.7-Flash',
      kind: 'chat',
      capabilities: { chat: true, vision: true },
      recommended: true,
      note: '免费版可调用',
    },
    {
      id: 'glm-4.7',
      label: 'GLM-4.7',
      kind: 'chat',
      capabilities: { chat: true },
    },
    {
      id: 'glm-4v-plus',
      label: 'GLM-4V Plus',
      kind: 'chat',
      capabilities: { chat: true, vision: true },
    },
  ],
  siliconflow: [
    {
      id: 'deepseek-ai/DeepSeek-V3',
      label: 'DeepSeek V3（硅基流动）',
      kind: 'chat',
      capabilities: { chat: true },
      recommended: true,
    },
    {
      id: 'deepseek-ai/DeepSeek-R1',
      label: 'DeepSeek R1（硅基流动）',
      kind: 'chat',
      capabilities: { chat: true },
    },
    {
      id: 'Qwen/Qwen2.5-72B-Instruct',
      label: 'Qwen2.5 72B Instruct',
      kind: 'chat',
      capabilities: { chat: true },
    },
    {
      id: 'Qwen/Qwen2.5-7B-Instruct',
      label: 'Qwen2.5 7B Instruct',
      kind: 'chat',
      capabilities: { chat: true },
    },
    {
      id: 'tencent/Hunyuan-MT-7B',
      label: 'Hunyuan-MT-7B',
      kind: 'chat',
      capabilities: { chat: true },
      note: '适合机器翻译场景',
    },
    {
      id: 'deepseek-ai/DeepSeek-OCR',
      label: 'DeepSeek OCR（硅基流动）',
      kind: 'ocr',
      capabilities: { chat: false, vision: true },
      note: 'OCR 专用视觉模型',
    },
  ],
  minimax: [
    {
      id: 'MiniMax-M2.7',
      label: 'MiniMax M2.7',
      kind: 'chat',
      capabilities: { chat: true },
      recommended: true,
      note: '有免费额度',
    },
    {
      id: 'MiniMax-M3',
      label: 'MiniMax M3',
      kind: 'chat',
      capabilities: { chat: true },
    },
    {
      id: 'MiniMax-Text-01',
      label: 'MiniMax Text 01',
      kind: 'chat',
      capabilities: { chat: true },
    },
  ],
  hunyuan: [
    {
      id: 'hunyuan-lite',
      label: '混元 Lite',
      kind: 'chat',
      capabilities: { chat: true },
      recommended: true,
      note: '长期免费',
    },
    {
      id: 'hunyuan-turbos-latest',
      label: '混元 Turbo S',
      kind: 'chat',
      capabilities: { chat: true },
    },
    {
      id: 'hunyuan-turbo-latest',
      label: '混元 Turbo',
      kind: 'chat',
      capabilities: { chat: true },
    },
  ],
  qiniu: [
    {
      id: 'deepseek-v3',
      label: 'DeepSeek V3（七牛 AI）',
      kind: 'chat',
      capabilities: { chat: true },
      recommended: true,
    },
    {
      id: 'deepseek-r1',
      label: 'DeepSeek R1（七牛 AI）',
      kind: 'chat',
      capabilities: { chat: true },
    },
    {
      id: 'qwen2.5-72b-instruct',
      label: 'Qwen2.5 72B Instruct（七牛 AI）',
      kind: 'chat',
      capabilities: { chat: true },
    },
  ],
  spark: [
    {
      id: 'lite',
      label: '讯飞星火 Lite',
      kind: 'chat',
      capabilities: { chat: true },
      recommended: true,
      note: '旧平台免费模型',
    },
    {
      id: 'generalv3.5',
      label: '讯飞星火 V3.5',
      kind: 'chat',
      capabilities: { chat: true },
    },
    {
      id: '4.0Ultra',
      label: '讯飞星火 4.0 Ultra',
      kind: 'chat',
      capabilities: { chat: true },
    },
  ],
  ollama: [
    {
      id: 'qwen2.5:0.5b',
      label: 'Qwen2.5 0.5B（本地）',
      kind: 'chat',
      capabilities: { chat: true },
      recommended: true,
      note: '轻量本地模型',
    },
    {
      id: 'qwen2.5:7b',
      label: 'Qwen2.5 7B（本地）',
      kind: 'chat',
      capabilities: { chat: true },
    },
    {
      id: 'llama3.2:3b',
      label: 'Llama 3.2 3B（本地）',
      kind: 'chat',
      capabilities: { chat: true },
    },
    {
      id: 'deepseek-r1:7b',
      label: 'DeepSeek R1 7B（本地）',
      kind: 'chat',
      capabilities: { chat: true },
    },
  ],
  utoolsai: [
    {
      id: 'deepseek-v4-flash',
      label: 'DeepSeek V4 Flash（uTools AI）',
      kind: 'chat',
      capabilities: { chat: true },
      recommended: true,
      note: '实际可用模型以 uTools 宿主返回为准',
    },
    {
      id: 'gpt-4o-mini',
      label: 'GPT-4o mini（uTools AI）',
      kind: 'chat',
      capabilities: { chat: true },
      note: '实际可用模型以 uTools 宿主返回为准',
    },
    {
      id: 'qwen-max',
      label: '通义千问 Max（uTools AI）',
      kind: 'chat',
      capabilities: { chat: true },
      note: '实际可用模型以 uTools 宿主返回为准',
    },
    {
      id: 'glm-4.7-flash',
      label: 'GLM-4.7-Flash（uTools AI）',
      kind: 'chat',
      capabilities: { chat: true },
      note: '实际可用模型以 uTools 宿主返回为准',
    },
  ],
}
