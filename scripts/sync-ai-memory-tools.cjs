/**
 * 同步 AI 记忆工具声明到 uTools 与移动端原生 Skill。
 * 桌面/uTools 只同步共享 5 工具；移动端 mcp.json 在生成时合并移动端专属元数据与概览扩展。
 * 用法：node scripts/sync-ai-memory-tools.cjs
 */
const fs = require('node:fs')
const path = require('node:path')
const { tools } = require('./ai-memory-tool-schema.cjs')
const { buildMobileMcpApis } = require('./ai-memory-mobile-schema.cjs')

const root = path.resolve(__dirname, '..')
const pluginPath = path.join(root, 'public/plugin.json')
const mcpPath = path.join(root, 'mobile/ai-skill/poetry/skill/mcp.json')

function writeJson(file, data) {
  fs.mkdirSync(path.dirname(file), { recursive: true })
  fs.writeFileSync(file, JSON.stringify(data, null, 2) + '\n')
}

function stripOutputSchemas(value) {
  if (Array.isArray(value)) return value.map(stripOutputSchemas)
  if (value && typeof value === 'object') {
    return Object.fromEntries(Object.entries(value)
      .filter(([key]) => key !== 'outputSchema')
      .map(([key, item]) => [key, stripOutputSchemas(item)]))
  }
  return value
}

function syncAll() {
  const plugin = JSON.parse(fs.readFileSync(pluginPath, 'utf8'))
  plugin.tools = Object.fromEntries(tools.map((tool) => [
    tool.name,
    {
      description: tool.description,
      inputSchema: tool.inputSchema,
      outputSchema: tool.outputSchema,
    },
  ]))
  writeJson(pluginPath, plugin)

  const mcp = JSON.parse(fs.readFileSync(mcpPath, 'utf8'))
  mcp.apis = buildMobileMcpApis(tools)
  writeJson(mcpPath, mcp)

  const rawSize = Buffer.byteLength(fs.readFileSync(mcpPath, 'utf8'))
  const officialSize = Buffer.byteLength(JSON.stringify(stripOutputSchemas(mcp)))
  if (rawSize >= 24000 || officialSize >= 24000) {
    throw new Error(`移动端 mcp.json 超出 24000 字节上限（raw=${rawSize}, official=${officialSize}）`)
  }
  console.log(`[ai-tools] 已同步桌面 5 个工具与移动端 ${mcp.apis.length} 个工具声明（mcp ${officialSize}B）`)
}

if (require.main === module) syncAll()

module.exports = { buildMobileMcpApis, stripOutputSchemas }
