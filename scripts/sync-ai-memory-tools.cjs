/**
 * 同步 AI 记忆工具声明到 uTools 与小程序。
 * 用法：node scripts/sync-ai-memory-tools.cjs
 */
const fs = require('node:fs')
const path = require('node:path')
const { tools } = require('./ai-memory-tool-schema.cjs')

const root = path.resolve(__dirname, '..')
const pluginPath = path.join(root, 'public/plugin.json')
const mcpPath = path.join(root, 'mobile/ai-skill/poetry/skill/mcp.json')

function writeJson(file, data) {
  fs.mkdirSync(path.dirname(file), { recursive: true })
  fs.writeFileSync(file, JSON.stringify(data, null, 2) + '\n')
}

const plugin = JSON.parse(fs.readFileSync(pluginPath, 'utf8'))
plugin.tools = Object.fromEntries(tools.map(tool => [
  tool.name,
  {
    description: tool.description,
    inputSchema: tool.inputSchema,
    outputSchema: tool.outputSchema,
  },
]))
writeJson(pluginPath, plugin)

const mcp = JSON.parse(fs.readFileSync(mcpPath, 'utf8'))
mcp.apis = tools.map(tool => ({
  name: tool.name,
  description: tool.description,
  inputSchema: tool.inputSchema,
  outputSchema: tool.outputSchema,
}))
writeJson(mcpPath, mcp)

console.log(`[ai-tools] 已同步 ${tools.length} 个工具声明`)
