/**
 * 构建后注入小程序 AI 诗词 SKILL。
 *
 * 只在 MP_AI_SKILL=1 时生效；默认正式构建完全不受影响。
 * 用法：
 *   npm run gen:ai-poetry
 *   MP_AI_SKILL=1 uni build -p mp-weixin --minify && node scripts/inject-ai-skill.cjs
 */
const fs = require('fs')
const path = require('path')

const MOBILE_ROOT = path.join(__dirname, '..')
const DIST_ROOT = path.join(MOBILE_ROOT, 'dist/build/mp-weixin')
const SOURCE_ROOT = path.join(MOBILE_ROOT, 'ai-skill/poetry')
const TARGET_ROOT = path.join(DIST_ROOT, 'subPackages/ai-poetry')
const APP_JSON = path.join(DIST_ROOT, 'app.json')

const SKILL_NAME = 'poetry'
const SKILL_DESCRIPTION = '检索本地记忆内容、生成助记并引导确认操作'
const MAX_SKILL_MD_BYTES = 16000
const MAX_MCP_JSON_BYTES = 24000
const SKILL_PATH = 'subPackages/ai-poetry/skill'
const INSTRUCTION_PATH = 'subPackages/ai-poetry/PROMPT.md'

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
    console.log('[ai-skill] 未设置 MP_AI_SKILL=1，跳过注入（正式构建不受影响）')
    return
  }
  if (!fs.existsSync(DIST_ROOT)) fail(`未找到构建产物：${DIST_ROOT}`)
  if (!fs.existsSync(APP_JSON)) fail(`未找到 app.json：${APP_JSON}`)

  // 校验源文件，避免把不完整的 SKILL 注入体验版
  const required = [
    'PROMPT.md',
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
    if (!fs.existsSync(path.join(SOURCE_ROOT, rel))) {
      fail(`缺少 ${rel}；请先执行 node scripts/gen-ai-poetry-data.cjs 与 node scripts/gen-ai-memory-data.cjs`)
    }
  }

  const mcpFile = path.join(SOURCE_ROOT, 'skill/mcp.json')
  const skillMdFile = path.join(SOURCE_ROOT, 'skill/SKILL.md')
  if (fs.statSync(skillMdFile).size > MAX_SKILL_MD_BYTES) {
    fail(`SKILL.md 超过 ${MAX_SKILL_MD_BYTES} 字节上限`)
  }
  if (fs.statSync(mcpFile).size > MAX_MCP_JSON_BYTES) {
    fail(`mcp.json 超过 ${MAX_MCP_JSON_BYTES} 字节上限`)
  }
  const mcp = JSON.parse(fs.readFileSync(mcpFile, 'utf8'))
  if (!Array.isArray(mcp.apis) || mcp.apis.length < 5) fail('mcp.json 缺少五个记忆工具声明')
  readIndex()

  const memoryDataFile = path.join(SOURCE_ROOT, 'skill/data/knowledge-index.js')
  const memoryDataText = fs.readFileSync(memoryDataFile, 'utf8')
  const dataMarker = 'module.exports ='
  const dataAt = memoryDataText.indexOf(dataMarker)
  if (dataAt < 0) fail('knowledge-index.js 缺少 module.exports')
  const knowledgePacks = JSON.parse(memoryDataText.slice(dataAt + dataMarker.length).trim().replace(/;\s*$/, ''))
  if (!Array.isArray(knowledgePacks) || knowledgePacks.length === 0) fail('knowledge-index.js 内容为空')

  fs.rmSync(TARGET_ROOT, { recursive: true, force: true })
  fs.mkdirSync(path.dirname(TARGET_ROOT), { recursive: true })
  fs.cpSync(SOURCE_ROOT, TARGET_ROOT, { recursive: true })

  const app = JSON.parse(fs.readFileSync(APP_JSON, 'utf8'))
  app.lazyCodeLoading = 'requiredComponents'
  app.subPackages = Array.isArray(app.subPackages) ? app.subPackages : []

  const existing = app.subPackages.find(p => p.root === 'subPackages/ai-poetry')
  if (existing) {
    existing.independent = true
    existing.pages = existing.pages || []
  } else {
    app.subPackages.push({
      root: 'subPackages/ai-poetry',
      independent: true,
      pages: [],
    })
  }

  app.agent = app.agent || {}
  app.agent.instruction = INSTRUCTION_PATH
  app.agent.skills = Array.isArray(app.agent.skills) ? app.agent.skills : []
  const skill = app.agent.skills.find(s => s.name === SKILL_NAME)
  const declaration = {
    name: SKILL_NAME,
    description: SKILL_DESCRIPTION,
    path: SKILL_PATH,
  }
  if (skill) Object.assign(skill, declaration)
  else app.agent.skills.push(declaration)

  fs.writeFileSync(APP_JSON, JSON.stringify(app, null, 2) + '\n')

  // 注入后自检：路径真实存在，防止 devtools 打开时报错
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

  const count = readIndex().length
  console.log(`[ai-skill] 已注入 ${SKILL_NAME} SKILL：${count} 首诗词 / ${knowledgePacks.length} 个知识包`)
  console.log(`[ai-skill] 目录：${path.relative(MOBILE_ROOT, TARGET_ROOT)}`)
  console.log('[ai-skill] app.json 已写入 agent / lazyCodeLoading / 独立分包')
}

main()
