const PAGE = {
  words: '/pages/words/words',
  palaceList: '/subPackages/pages-memory/memory-palace/list',
  assistant: '/subPackages/pages-tools/ai-assistant/ai-assistant',
}

const linkField = (titleField = 'title') => ({
  type: 'string',
  format: 'page-link',
  'x-link-text-field': titleField,
})

const mobileDescriptionOverrides = {
  mount_article_to_palace: '把文本文章按句或段切块挂载到记忆宫殿空桩；可按 palaceId 或 palaceName 指定宫殿，返回确认页链接，由用户在页面确认后才写入。',
}

const toolMeta = {
  search_memory_content: { ui: { pagePath: PAGE.words } },
  create_palace_from_knowledge: { ui: { pagePath: PAGE.palaceList } },
  mount_article_to_palace: { ui: { pagePath: PAGE.palaceList } },
  build_memory_mnemonic: { ui: { pagePath: PAGE.assistant } },
  get_ai_access_status: { ui: { pagePath: PAGE.assistant } },
}

const mobileOutputSchemas = {
  search_memory_content: {
    type: 'object',
    properties: {
      total: { type: 'integer' },
      items: {
        type: 'array',
        items: {
          type: 'object',
          properties: {
            type: { type: 'string' },
            id: { type: 'string' },
            title: { type: 'string' },
            summary: { type: 'string' },
            pagePath: linkField('title'),
          },
        },
      },
    },
  },
  create_palace_from_knowledge: {
    type: 'object',
    properties: {
      execution: { type: 'string' },
      reused: { type: 'boolean' },
      name: { type: 'string' },
      lociCount: { type: 'integer' },
      palaceId: { type: 'string' },
      pagePath: linkField('name'),
    },
  },
  mount_article_to_palace: {
    type: 'object',
    properties: {
      execution: { type: 'string' },
      palaceId: { type: 'string' },
      articleId: { type: 'string' },
      name: { type: 'string' },
      mode: { type: 'string' },
      totalChunks: { type: 'integer' },
      freeLoci: { type: 'integer' },
      skipped: { type: 'integer' },
      pagePath: linkField('name'),
    },
  },
  build_memory_mnemonic: {
    type: 'object',
    properties: {
      source: { type: 'string' },
      story: { type: 'string' },
      provider: { type: 'string' },
      cached: { type: 'boolean' },
    },
  },
  get_ai_access_status: {
    type: 'object',
    properties: {
      enabled: { type: 'boolean' },
      customAiReady: { type: 'boolean' },
      provider: { type: 'string' },
    },
  },
}

const extraMobileTools = [
  {
    name: 'get_today_study_summary',
    description: '只读查看今日待复习任务总数与单词、文本、数字、字母、宫殿分类明细，返回页面入口；不返回敏感数字，也不写入数据。',
    _meta: { ui: { pagePath: PAGE.assistant } },
    inputSchema: { type: 'object', additionalProperties: false, properties: {} },
    outputSchema: {
      type: 'object',
      properties: {
        totalTasks: { type: 'integer' },
        breakdownText: { type: 'string' },
        pageTitle: { type: 'string' },
        pagePath: linkField('pageTitle'),
      },
    },
  },
]

function buildMobileMcpApis(baseTools) {
  const apis = baseTools.map((tool) => ({
    name: tool.name,
    description: mobileDescriptionOverrides[tool.name] || tool.description,
    ...(toolMeta[tool.name] ? { _meta: toolMeta[tool.name] } : {}),
    inputSchema: tool.inputSchema,
    outputSchema: mobileOutputSchemas[tool.name],
  }))
  return [...apis, ...extraMobileTools]
}

module.exports = {
  mobileDescriptionOverrides,
  mobileOutputSchemas,
  toolMeta,
  extraMobileTools,
  buildMobileMcpApis,
}
