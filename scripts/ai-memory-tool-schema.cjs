/**
 * AI 记忆工具单一声明源。
 * uTools plugin.json 与小程序 mcp.json 均由 sync-ai-memory-tools.cjs 从此同步。
 */
const resultSchema = {
  type: 'object',
  additionalProperties: false,
  properties: {
    content: {
      type: 'array',
      items: {
        type: 'object',
        additionalProperties: false,
        properties: {
          type: { type: 'string', enum: ['text'] },
          text: { type: 'string' },
        },
        required: ['type', 'text'],
      },
    },
    structuredContent: { type: 'object' },
    isError: { type: 'boolean' },
    code: { type: 'string' },
  },
  required: ['content'],
}

const tools = [
  {
    name: 'search_memory_content',
    description: '按关键词检索本地单词、文本文章、知识条目、数字条目和记忆宫殿，返回最多 10 条摘要与页面路径。数字条目只返回脱敏摘要。',
    inputSchema: {
      type: 'object',
      additionalProperties: false,
      properties: {
        query: { type: 'string', minLength: 1, maxLength: 100, description: '检索关键词' },
        type: {
          type: 'string',
          enum: ['word', 'article', 'knowledge', 'number', 'palace', 'all'],
          default: 'all',
          description: '内容类型',
        },
        limit: { type: 'integer', minimum: 1, maximum: 10, default: 5, description: '返回数量' },
      },
      required: ['query'],
    },
    outputSchema: resultSchema,
  },
  {
    name: 'create_palace_from_knowledge',
    description: '将普通知识包转换为记忆宫殿。桌面与助手页直接执行并返回宫殿路径；微信原生 Skill 仅返回确认页，不直接写数据。',
    inputSchema: {
      type: 'object',
      additionalProperties: false,
      properties: {
        packId: { type: 'string', minLength: 1, description: '知识包 ID' },
        reuseExisting: { type: 'boolean', default: true, description: '同来源宫殿已存在时是否复用' },
      },
      required: ['packId'],
    },
    outputSchema: resultSchema,
  },
  {
    name: 'mount_article_to_palace',
    description: '把文本文章按句或段切块挂到记忆宫殿空桩。桌面与助手页直接执行；微信原生 Skill 仅返回确认页，由页面确认后写入。',
    inputSchema: {
      type: 'object',
      additionalProperties: false,
      properties: {
        palaceId: { type: 'string', minLength: 1, description: '宫殿 ID' },
        articleId: { type: 'string', minLength: 1, description: '文章 ID' },
        mode: { type: 'string', enum: ['sentence', 'paragraph'], default: 'sentence', description: '切块方式' },
      },
      required: ['palaceId', 'articleId'],
    },
    outputSchema: resultSchema,
  },
  {
    name: 'build_memory_mnemonic',
    description: '生成助记。默认使用本地字母或数字规则且不联网；仅 mode=custom 且用户自配 AI 时调用模型，不消耗内置翻译免费额度。',
    inputSchema: {
      type: 'object',
      additionalProperties: false,
      properties: {
        text: { type: 'string', minLength: 1, maxLength: 2000, description: '需要生成助记的文本' },
        mode: { type: 'string', enum: ['local', 'custom'], default: 'local', description: '生成方式' },
        provider: { type: 'string', maxLength: 32, description: '可选自配模型名称' },
      },
      required: ['text'],
    },
    outputSchema: resultSchema,
  },
  {
    name: 'get_ai_access_status',
    description: '检查 AI 总开关与自配模型状态，返回可用能力与 provider 名称，不返回密钥、地址或配置原文，不调用模型。',
    inputSchema: {
      type: 'object',
      additionalProperties: false,
      properties: {},
    },
    outputSchema: resultSchema,
  },
]

module.exports = { tools }
