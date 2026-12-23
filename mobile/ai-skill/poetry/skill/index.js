// 在小程序 AI 环境中注册记忆工具 SKILL（只读）。
// 宿主不支持 modelContext 时静默降级，不影响正常小程序运行。
'use strict'

const SKILL_DIR = 'subPackages/ai-poetry/skill'
const TOOL_NAMES = [
  'search_memory_content',
  'create_palace_from_knowledge',
  'mount_article_to_palace',
  'build_memory_mnemonic',
  'get_ai_access_status',
  'get_today_study_summary',
]

function createSkillInstance() {
  const api = typeof wx !== 'undefined' ? wx : globalThis && globalThis.wx
  if (!api || !api.modelContext || typeof api.modelContext.createSkill !== 'function') {
    return null
  }
  try {
    return api.modelContext.createSkill(SKILL_DIR)
  } catch (error) {
    console.error('[ai-skill] createSkill 失败:', error)
    return null
  }
}

const skill = createSkillInstance()

if (skill && typeof skill.registerAPI === 'function') {
  let handlers = null
  try {
    handlers = require('./memory-tools').handlers
  } catch (error) {
    console.error('[ai-skill] 加载记忆工具失败:', error)
  }
  if (handlers) {
    for (const name of TOOL_NAMES) {
      try {
        skill.registerAPI(name, async (params) => {
          const handler = handlers[name]
          if (typeof handler !== 'function') {
            return { content: [{ type: 'text', text: '工具不可用' }], isError: true, code: 'INVALID_PARAMS' }
          }
          try {
            return await handler(params && typeof params === 'object' ? params : {})
          } catch {
            return { content: [{ type: 'text', text: '工具执行失败' }], isError: true, code: 'STORAGE_WRITE_FAILED' }
          }
        })
      } catch (error) {
        console.error(`[ai-skill] 注册 ${name} 失败:`, error)
      }
    }
  }
}

module.exports = skill
