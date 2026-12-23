/**
 * 构建后注入小程序「慢记记忆」Skill 与 vendor wx.modelContext 保留补丁。
 * 只在 MP_AI_SKILL=1 时生效；常规构建完全不带 agent。
 */
const fs = require('fs')
const path = require('path')
const { patchVendorWxContext, hasVendorWxContextPatch } = require('./lib/patch-wx-context.cjs')

const MOBILE_ROOT = path.join(__dirname, '..')
const DIST_ROOT = path.join(MOBILE_ROOT, 'dist/build/mp-weixin')
const SOURCE_ROOT = path.join(MOBILE_ROOT, 'ai-skill/poetry')
const TARGET_ROOT = path.join(DIST_ROOT, 'subPackages/ai-poetry')
const APP_JSON = path.join(DIST_ROOT, 'app.json')

const SKILL_NAME = 'memory'
const SKILL_DESCRIPTION = '慢记记忆助手：检索本地内容、查看今日任务、规则助记与宫殿建挂确认'
const MAX_SKILL_MD_BYTES = 16000
const MAX_MCP_JSON_BYTES = 24000
const MAX_AGENTS_MD_BYTES = 10000
const SKILL_PATH = 'subPackages/ai-poetry/skill'
const INSTRUCTION_PATH = 'subPackages/ai-poetry/AGENTS.md'

function fail(message) {
  console.error(`[ai-skill] ${message}`)
  process.exit(1)
}

function readIndex() {
  const text = fs.readFileSync(path.join(SOURCE_ROOT, 'skill/data/poetry-index.js'), 'utf8')
  const marker = 'module.exports ='
  const at = text.indexOf(marker)
  if (at < 0) fail('poetry-index.js 缺少 module.exports')
  return JSON.parse(text.slice(at + marker.length).trim().replace(/;\s*$/, ''))
}

function main() {
  if (process.env.MP_AI_SKILL !== '1') {
    console.log('[ai-skill] 未设置 MP_AI_SKILL=1，跳过注入（常规构建不受影响）')
    return
  }
  if (!fs.existsSync(DIST_ROOT) || !fs.existsSync(APP_JSON)) fail('未找到构建产物 app.json，请先执行 uni build')

  const required = [
    'AGENTS.md',
    'skill/SKILL.md',
    'skill/mcp.json',
    'skill/index.js',
    'skill/memory-store.js',
    'skill/memory-tools.js',
    'skill/ai-provider.js',
    'skill/data/poetry-index.js',
    'skill/data/knowledge-index.js',
    'skill/data/memory-presets.js',
  ]
  for (const rel of required) {
    if (!fs.existsSync(path.join(SOURCE_ROOT, rel))) fail(`缺少 ${rel}；请先运行 gen:ai-poetry、gen:ai-memory 与工具同步脚本`)
  }

  const agentsFile = path.join(SOURCE_ROOT, 'AGENTS.md')
  const mcpFile = path.join(SOURCE_ROOT, 'skill/mcp.json')
  const skillMdFile = path.join(SOURCE_ROOT, 'skill/SKILL.md')
  if (fs.statSync(agentsFile).size >= MAX_AGENTS_MD_BYTES) fail(`AGENTS.md 超过 ${MAX_AGENTS_MD_BYTES} 字节上限`)
  if (fs.statSync(skillMdFile).size >= MAX_SKILL_MD_BYTES) fail(`SKILL.md 超过 ${MAX_SKILL_MD_BYTES} 字节上限`)
  if (fs.statSync(mcpFile).size >= MAX_MCP_JSON_BYTES) fail(`mcp.json 超过 ${MAX_MCP_JSON_BYTES} 字节上限`)
  const mcp = JSON.parse(fs.readFileSync(mcpFile, 'utf8'))
  if (!Array.isArray(mcp.apis) || mcp.apis.length !== 6 || !mcp.apis.some(api => api.name === 'get_today_study_summary')) {
    fail('mcp.json 应包含 5 个共享记忆工具与 get_today_study_summary（请先运行 sync-ai-memory-tools.cjs）')
  }
  readIndex()

  fs.rmSync(TARGET_ROOT, { recursive: true, force: true })
  fs.mkdirSync(path.dirname(TARGET_ROOT), { recursive: true })
  fs.cpSync(SOURCE_ROOT, TARGET_ROOT, { recursive: true })

  const targetIndex = fs.readFileSync(path.join(TARGET_ROOT, 'skill/index.js'), 'utf8')
  if (!targetIndex.includes(`const SKILL_DIR = '${SKILL_PATH}'`)) fail(`index.js 的 SKILL_DIR 必须与 ${SKILL_PATH} 严格一致`)

  const app = JSON.parse(fs.readFileSync(APP_JSON, 'utf8'))
  app.lazyCodeLoading = 'requiredComponents'
  app.subPackages = Array.isArray(app.subPackages) ? app.subPackages : []
  const existing = app.subPackages.find((item) => item.root === 'subPackages/ai-poetry')
  if (existing) {
    existing.independent = true
    existing.pages = Array.isArray(existing.pages) ? existing.pages : []
  } else {
    app.subPackages.push({ root: 'subPackages/ai-poetry', independent: true, pages: [] })
  }

  const declaration = { name: SKILL_NAME, description: SKILL_DESCRIPTION, path: SKILL_PATH }
  app.agent = { ...(app.agent || {}), instruction: INSTRUCTION_PATH, skills: [declaration] }
  fs.writeFileSync(APP_JSON, JSON.stringify(app, null, 2) + '\n')

  // uni-app 会按白名单复制全局 wx，丢掉对象类型的 wx.modelContext；只在 AI 构建产物中补回。
  const vendorFile = path.join(DIST_ROOT, 'chunks/common/vendor.js')
  if (!fs.existsSync(vendorFile)) fail(`未找到 ${vendorFile}，无法应用 modelContext 补丁`)
  const originalVendor = fs.readFileSync(vendorFile, 'utf8')
  const patchedVendor = patchVendorWxContext(originalVendor)
  if (!hasVendorWxContextPatch(patchedVendor)) fail('modelContext 补丁写入后自检失败')
  fs.writeFileSync(vendorFile, patchedVendor)

  for (const rel of [
    INSTRUCTION_PATH,
    `${SKILL_PATH}/SKILL.md`,
    `${SKILL_PATH}/mcp.json`,
    `${SKILL_PATH}/index.js`,
    `${SKILL_PATH}/memory-store.js`,
    `${SKILL_PATH}/memory-tools.js`,
    `${SKILL_PATH}/ai-provider.js`,
    `${SKILL_PATH}/data/poetry-index.js`,
    `${SKILL_PATH}/data/knowledge-index.js`,
    `${SKILL_PATH}/data/memory-presets.js`,
  ]) {
    if (!fs.existsSync(path.join(DIST_ROOT, rel))) fail(`注入后缺失：${rel}`)
  }

  console.log(`[ai-skill] 已注入 ${SKILL_NAME} Skill（6 个工具），并补回 vendor.js 的 wx.modelContext`)
}

main()
