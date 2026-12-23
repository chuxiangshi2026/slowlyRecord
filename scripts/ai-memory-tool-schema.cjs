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
    description: '只读检索本地单词、文本文章、知识条目、数字条目和记忆宫殿，不写入数据，可重复调用；返回最多 10 条摘要与页面路径，按匹配度稳定排序，数字条目只返回脱敏摘要。典型失败 code：AI_DISABLED（总开关关闭）、INVALID_PARAMS（query 缺失/超长或 type 非法）、STORAGE_WRITE_FAILED（本地数据读取失败）。',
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
    description: '写入工具：将普通知识包转换为记忆宫殿并持久化。默认 reuseExisting=true 为幂等复用，同来源宫殿已存在时直接返回 reused=true，不重复新建；仅 reuseExisting=false 才新建。桌面与助手页直接执行并返回宫殿路径；微信原生 Skill 仅返回确认页，不直接写数据。典型失败 code：AI_DISABLED、INVALID_PARAMS、NOT_FOUND（知识包不存在）、EMPTY_CONTENT、STORAGE_WRITE_FAILED。',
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
    description: '写入工具：把文本文章按句或段切块挂到记忆宫殿空桩，桌面与助手页直接写入；非幂等，重复调用不覆盖已有挂载，会继续占用剩余空桩，空桩不足时跳过多余块，全部占满返回 NO_FREE_LOCUS。可传 palaceId，或传 palaceName 按名称查找；palaceName 找不到且 createIfMissing=true 时自动新建足够桩位并挂载，微信原生 Skill 仅返回确认页、不直接写数据。典型失败 code：AI_DISABLED、INVALID_PARAMS、NOT_FOUND（宫殿或文章不存在）、EMPTY_CONTENT、NO_FREE_LOCUS、STORAGE_WRITE_FAILED。',
    inputSchema: {
      type: 'object',
      additionalProperties: false,
      properties: {
        palaceId: { type: 'string', minLength: 1, description: '已有宫殿 ID（与 palaceName 至少填一个）' },
        palaceName: { type: 'string', minLength: 1, maxLength: 80, description: '目标宫殿名称；找不到时可自动新建并挂载' },
        articleId: { type: 'string', minLength: 1, description: '文章 ID' },
        mode: { type: 'string', enum: ['sentence', 'paragraph'], default: 'sentence', description: '切块方式' },
        createIfMissing: { type: 'boolean', default: true, description: 'palaceName 找不到时是否自动新建宫殿' },
      },
      required: ['articleId'],
    },
    outputSchema: resultSchema,
  },
  {
    name: 'build_memory_mnemonic',
    description: '生成助记。mode=local 默认，只读使用本地字母或数字规则且不联网、不写数据，可重复调用且结果一致；仅 mode=custom 且用户自配 AI 时调用模型，可能写入本机助记缓存、受 5 次/分钟限流，不消耗内置翻译免费额度。典型失败 code：AI_DISABLED、INVALID_PARAMS、CUSTOM_AI_REQUIRED（未自配模型）、AI_LOCAL_GUARD（并发或限流）、AI_REQUEST_FAILED、INVALID_AI_RESPONSE。',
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
    description: '只读检查 AI 总开关与自配模型状态，返回可用能力与 provider 名称，不写入数据、不调用模型，可重复调用；不返回密钥、地址或配置原文。典型失败 code：AI_DISABLED（总开关关闭）、AI_REQUEST_FAILED（读取本地状态失败）。',
    inputSchema: {
      type: 'object',
      additionalProperties: false,
      properties: {},
    },
    outputSchema: resultSchema,
  },
]

module.exports = { tools }
