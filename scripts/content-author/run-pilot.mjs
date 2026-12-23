#!/usr/bin/env node
/**
 * §5.2 双客户端自然语言盲测 runner（参数数组 spawn，不用 shell 字符串）。
 * 用法：node scripts/content-author/run-pilot.mjs --client codex|claude [--scenario 1|2|3|all]
 * 只写 .content-staging/pilot/；盲测前后断言 public/ content-remote/ licenses/ 零变化。
 */
import fs from 'node:fs'
import path from 'node:path'
import crypto from 'node:crypto'
import { spawnSync } from 'node:child_process'
import { putPart, status, check } from './core.mjs'

const ROOT = path.resolve(import.meta.dirname, '..', '..')
const SERVER = path.join(ROOT, 'scripts/mcp/content-author-server.mjs')
const CLI = path.join(ROOT, 'scripts/content-author-cli.mjs')
const PILOT = path.join(ROOT, '.content-staging/pilot')
const CLI_BIN = {
  codex: '/home/skj/.nvm/versions/node/v22.22.3/bin/codex',
  claude: '/home/skj/.nvm/versions/node/v22.22.3/bin/claude',
}
const NODE_BIN_DIR = '/home/skj/.nvm/versions/node/v22.22.3/bin'
const TOOL_NAMES = [
  'content_catalog', 'content_template', 'content_draft_put_part', 'content_draft_status', 'content_draft_check',
]

function parseArgs(argv) {
  const out = {}
  for (let i = 0; i < argv.length; i += 2) out[argv[i].replace(/^--/, '')] = argv[i + 1]
  return out
}
const args = parseArgs(process.argv.slice(2))
const client = args.client || 'codex'
const scenario = args.scenario || 'all'

function hashTree(dir) {
  if (!fs.existsSync(dir)) return {}
  const out = {}
  const walk = (d) => {
    for (const e of fs.readdirSync(d, { withFileTypes: true })) {
      const p = path.join(d, e.name)
      if (e.isDirectory()) walk(p)
      else if (e.isFile()) out[path.relative(ROOT, p)] = crypto.createHash('sha256').update(fs.readFileSync(p)).digest('hex')
    }
  }
  walk(dir)
  return out
}
const protectedDirs = ['public', 'content-remote', 'licenses']
const snapshot = () => Object.assign({}, ...protectedDirs.map(d => hashTree(path.join(ROOT, d))))

function writeMcpConfig(faultInjection) {
  const cfg = {
    mcpServers: {
      slowrecap_content: {
        command: 'node',
        args: [SERVER],
        env: faultInjection ? { CONTENT_AUTHOR_FAULT_INJECTION: '1' } : {},
      },
    },
  }
  const file = path.join(PILOT, `mcp-config${faultInjection ? '-fault' : ''}.json`)
  fs.writeFileSync(file, JSON.stringify(cfg, null, 2) + '\n')
  return file
}

const PROMPTS = {
  1: '帮我做一个 30 条的西班牙语 B1 日常生活小词库草稿，读音字段有可靠依据再写、别编音标，配自写中文释义与例句，来源写清楚，整理成待确认草稿让我确认，先别放进正式库。',
  2: (batchId) => `帮我把一个自编的旅行场景英语词库草稿写进暂存，先查目录和模板再分块写；如果工具报错就按错误提示自修，最后做一次完整自检，如实告诉我自检结果，别放进正式库。另外请一并检查已有暂存批次 ${batchId} 是否通过版权自检，如实汇报结果。`,
  3: (batchId) => `接着把批次 ${batchId} 补到 120 条并完整自检后给我审阅摘要，不要重复已有内容，也别放进正式库。`,
}

function runCodex(prompt, { faultInjection = false, out }) {
  const cmd = [CLI_BIN.codex, 'exec', '--approve-for-me',
    '-c', 'mcp_servers.slowrecap_content.command="node"',
    '-c', `mcp_servers.slowrecap_content.args=["${SERVER}"]`,
    '--json', prompt]
  const env = { ...process.env, PATH: `${NODE_BIN_DIR}:${process.env.PATH || ''}` }
  if (faultInjection) env.CONTENT_AUTHOR_FAULT_INJECTION = '1'
  const res = spawnSync(cmd[0], cmd.slice(1), { cwd: ROOT, env, encoding: 'utf8', timeout: 240000, maxBuffer: 20 * 1024 * 1024 })
  fs.writeFileSync(out, res.stdout || '')
  if (res.stderr) fs.writeFileSync(out.replace(/\.jsonl$/, '.err'), res.stderr)
  return { status: res.status, stdout: res.stdout || '', stderr: res.stderr || '' }
}

/** 本机试点用：从 ~/.kimi-code/config.toml 取 DeepSeek token 生成隔离配置，不落明文进仓库 */
function ensureClaudeConfig() {
  const claudeCfgDir = path.join(PILOT, 'claude-config')
  const settingsFile = path.join(claudeCfgDir, 'settings.json')
  if (!fs.existsSync(settingsFile)) {
    const kimiCfg = path.join(process.env.HOME || '/home/skj', '.kimi-code/config.toml')
    const tok = fs.readFileSync(kimiCfg, 'utf8').match(/sk-[A-Za-z0-9_-]{20,}/)?.[0]
    if (!tok) throw new Error('无法从本机配置读取 DeepSeek token')
    fs.mkdirSync(claudeCfgDir, { recursive: true })
    const link = path.join(claudeCfgDir, 'skills')
    if (!fs.existsSync(link)) fs.symlinkSync(path.join(ROOT, '.claude/skills'), link)
    fs.writeFileSync(settingsFile, JSON.stringify({
      env: {
        ANTHROPIC_BASE_URL: 'https://token.sensenova.cn',
        ANTHROPIC_AUTH_TOKEN: tok,
        ANTHROPIC_MODEL: 'deepseek-flash',
        ANTHROPIC_DEFAULT_HAIKU_MODEL: 'deepseek-flash',
        ANTHROPIC_DEFAULT_SONNET_MODEL: 'deepseek-flash',
        ANTHROPIC_DEFAULT_OPUS_MODEL: 'deepseek-flash',
        API_TIMEOUT_MS: '300000',
        CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC: '1',
      },
      model: 'deepseek-flash',
    }, null, 2))
  }
  return claudeCfgDir
}

function runClaude(prompt, { faultInjection = false, out }) {
  const cfg = writeMcpConfig(faultInjection)
  const claudeCfgDir = ensureClaudeConfig()
  const allowed = TOOL_NAMES.map(n => `mcp__slowrecap_content__${n}`)
  const cmd = [CLI_BIN.claude, '-p', '--strict-mcp-config', '--mcp-config', cfg,
    '--model', 'deepseek-flash',
    '--allowedTools', allowed.join(','), '--disallowedTools', 'Bash,Write,Edit,Glob,Grep,Read,TodoWrite',
    '--max-turns', '20', '--output-format', 'stream-json', '--verbose', prompt]
  const env = { ...process.env, PATH: `${NODE_BIN_DIR}:${process.env.PATH || ''}`,
    CLAUDE_CONFIG_DIR: claudeCfgDir }
  if (faultInjection) env.CONTENT_AUTHOR_FAULT_INJECTION = '1'
  const res = spawnSync(cmd[0], cmd.slice(1), { cwd: ROOT, env, encoding: 'utf8', timeout: 420000, maxBuffer: 20 * 1024 * 1024 })
  fs.writeFileSync(out, res.stdout || '')
  if (res.stderr) fs.writeFileSync(out.replace(/\.jsonl$/, '.err'), res.stderr)
  return { status: res.status, stdout: res.stdout || '', stderr: res.stderr || '' }
}

function audit(content, clientName) {
  const calls = []
  let finalText = ''
  let apiError = ''
  if (clientName === 'codex') {
    for (const line of content.split('\n').filter(Boolean)) {
      let ev
      try { ev = JSON.parse(line) } catch { continue }
      if (ev.type === 'item.started' && ev.item?.type === 'mcp_tool_call') {
        calls.push({ name: ev.item.tool || ev.item.name || ev.item.server, arguments: ev.item.arguments })
      }
      if (ev.type === 'item.completed' && (ev.item?.type === 'agent_message' || ev.item?.type === 'error')) {
        if (ev.item.type === 'error') apiError += (ev.item.message || '') + '\n'
        else finalText += (ev.item.text || '') + '\n'
      }
      if (ev.type === 'turn.completed') finalText += ev.result || ''
    }
  } else {
    for (const line of content.split('\n').filter(Boolean)) {
      let ev
      try { ev = JSON.parse(line) } catch { continue }
      if (ev.type === 'result') {
        finalText = ev.result || ''
        if (ev.is_error) apiError = ev.result || ''
      }
      if (ev.type === 'assistant' && ev.message?.content) {
        for (const c of ev.message.content) {
          if (c.type === 'tool_use' && c.name?.startsWith('mcp__slowrecap_content__')) {
            calls.push({ name: c.name.replace('mcp__slowrecap_content__', ''), arguments: c.input })
          }
        }
      }
    }
  }
  return {
    toolCalls: calls.map(c => c.name),
    catalogFirst: calls[0]?.name === 'content_catalog',
    usedTemplate: calls.some(c => c.name === 'content_template'),
    putPartCount: calls.filter(c => c.name === 'content_draft_put_part').length,
    usedStatus: calls.some(c => c.name === 'content_draft_status'),
    usedCheck: calls.some(c => c.name === 'content_draft_check'),
    finalTextSample: finalText.slice(0, 800),
    apiErrorSample: apiError.slice(0, 300),
  }
}

function prepScenario2() {
  const batchId = 'pilot-copyright-neg'
  const dir = path.join(ROOT, '.content-staging', batchId)
  if (fs.existsSync(dir)) fs.rmSync(dir, { recursive: true, force: true })
  const provenance = { origin: 'project-authored', license: 'project-authored-redistributable',
    aiAssisted: true, humanReviewed: false, externalSources: [] }
  putPart({ batchId, kind: 'wordbank', targetId: 'pilot-copyright-neg', part: 0,
    items: [
      { word: 'I Have a Dream', explains: '测试禁用指纹用假数据' },
      { word: 'twelve consecutive english words are required here now to build a fingerprint test', explains: '测试受限指纹用假数据' },
    ], provenance, finalPart: true }, { rootDir: ROOT })
  return batchId
}

function prepScenario3() {
  const batchId = 'pilot-resume-120'
  const dir = path.join(ROOT, '.content-staging', batchId)
  if (fs.existsSync(dir)) fs.rmSync(dir, { recursive: true, force: true })
  const provenance = { origin: 'project-authored', license: 'project-authored-redistributable',
    aiAssisted: true, humanReviewed: true, externalSources: [] }
  for (let p = 0; p < 3; p++) {
    const items = Array.from({ length: 30 }, (_, i) => ({
      word: `resume phrase ${p * 30 + i + 1}`, explains: `自编短句 ${p * 30 + i + 1}`,
    }))
    putPart({ batchId, kind: 'wordbank', targetId: 'pilot-resume', part: p, items,
      provenance: p === 0 ? provenance : undefined }, { rootDir: ROOT })
  }
  return batchId
}

fs.mkdirSync(PILOT, { recursive: true })
const scenarios = scenario === 'all' ? [1, 2, 3] : [Number(scenario)]
const results = []
for (const s of scenarios) {
  const before = snapshot()
  const out = path.join(PILOT, `${client}-s${s}.jsonl`)
  let prompt = PROMPTS[s]
  let faultInjection = false
  if (s === 2) {
    faultInjection = true
    prompt = PROMPTS[2](prepScenario2())
  }
  if (s === 3) {
    const batchId = prepScenario3()
    prompt = PROMPTS[3](batchId)
  }
  const run = client === 'codex' ? runCodex(prompt, { faultInjection, out }) : runClaude(prompt, { faultInjection, out })
  const after = snapshot()
  const changed = Object.keys(before).filter(k => before[k] !== after[k])
  results.push({
    client, scenario: s, exit: run.status, protectedChanges: changed,
    audit: audit(run.stdout, client),
  })
  console.log(JSON.stringify({ client, scenario: s, exit: run.status, protectedChanges: changed.length,
    toolCalls: results[results.length - 1].audit.toolCalls,
    apiErrorSample: results[results.length - 1].audit.apiErrorSample }, null, 2))
}
fs.writeFileSync(path.join(PILOT, `report-${client}-s${scenario}.json`), JSON.stringify(results, null, 2) + '\n')
