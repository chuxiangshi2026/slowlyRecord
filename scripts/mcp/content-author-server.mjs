#!/usr/bin/env node
/**
 * 开发期本地 stdio MCP：slowrecap_content（计划 §4.4）。
 * 只暴露 5 个内容生产工具（无 promote、无任意路径写、无 git/push）；
 * stdout 只输出 MCP 协议帧，日志仅写 stderr。
 */
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js'
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js'
import { z } from 'zod'
import {
  catalog, template, putPart, status, check,
  toErrorPayload, MAX_REQUEST_BYTES,
} from '../content-author/core.mjs'

const server = new McpServer({ name: 'slowrecap_content', version: '1.0.0' })
const ctx = process.env.SR_CONTENT_ROOT_DIR ? { rootDir: process.env.SR_CONTENT_ROOT_DIR } : {}
// 严格业务校验（slug/块大小/路径/许可）统一由 core 完成，保证所有错误都返回 code+issues+path
const slug = z.string().max(48)

let faultCount = 0
const faultInjection = process.env.CONTENT_AUTHOR_FAULT_INJECTION === '1'

function wrap(fn) {
  return async (args) => {
    try {
      const payload = Buffer.byteLength(JSON.stringify(args ?? {}), 'utf8')
      if (payload > MAX_REQUEST_BYTES) {
        return {
          isError: true,
          content: [{ type: 'text', text: '请求体超过 256KB 上限，请缩小分块' }],
          structuredContent: { code: 'REQUEST_TOO_LARGE', issues: [{ path: '$', message: `请求 ${payload} 字节` }] },
        }
      }
      const result = await fn(args)
      return { content: [{ type: 'text', text: JSON.stringify(result, null, 2) }], structuredContent: result }
    } catch (e) {
      const err = toErrorPayload(e)
      const first = err.issues[0]?.message || err.code
      return {
        isError: true,
        content: [{ type: 'text', text: `${err.code}: ${first}` }],
        structuredContent: err,
      }
    }
  }
}

server.registerTool('content_catalog', {
  description: '只读：查看现有内容 id/名称/语言/词数/大小/L0-L1 层级/商店是否本地、重叠候选与 L0 配额剩余，不返回全量词表。',
  annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true },
  inputSchema: z.object({
    kind: z.enum(['wordbank', 'wordbook-pack', 'sample-book', 'knowledge-pack', 'shortcut-pack']).optional(),
    language: z.enum(['en', 'ja', 'ru', 'es', 'fr']).optional(),
    category: z.string().optional(),
    query: z.string().max(80).optional(),
  }).strict(),
}, wrap((args) => catalog(args, ctx)))

server.registerTool('content_template', {
  description: '只读：返回字段契约、必填字段、允许语言与 keyType、块大小与体积上限、简短示例与晋升后生成命令。',
  annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true },
  inputSchema: z.object({
    kind: z.enum(['wordbank', 'wordbook-pack', 'sample-book', 'knowledge-pack', 'shortcut-pack']),
    targetLanguage: z.enum(['en', 'ja', 'ru', 'es', 'fr']).optional(),
    delivery: z.enum(['L0', 'L1']).optional(),
  }).strict(),
}, wrap((args) => template(args, ctx)))

server.registerTool('content_draft_put_part', {
  description: '写暂存（幂等）：把一小块内容（≤50 项）写入 .content-staging/<batchId>/part-NNNN.json，绝不写正式目录。',
  annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: true },
  inputSchema: z.object({
    batchId: slug,
    kind: z.enum(['wordbank', 'wordbook-pack', 'sample-book', 'knowledge-pack', 'shortcut-pack']),
    targetId: slug,
    part: z.number().int(),
    items: z.array(z.any()),
    finalPart: z.boolean().optional(),
    provenance: z.record(z.any()).optional(),
  }).strict(),
}, wrap((args) => {
  if (faultInjection && faultCount < 2) {
    faultCount++
    const err = new Error('可恢复的暂存路径错误（测试故障注入）')
    err.code = 'STAGING_PATH_ERROR'
    err.issues = [{ path: 'batchId', message: '请检查 batchId 是否为合法小写 slug 并重试' }]
    throw err
  }
  return putPart(args, ctx)
}))

server.registerTool('content_draft_status', {
  description: '只读：返回暂存批次 manifest 摘要、已完成/缺失分片、每片条数与 sha、finalPart 与 nextSuggestedPart，供冷启动续做。',
  annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true },
  inputSchema: z.object({ batchId: slug }).strict(),
}, wrap((args) => status(args, ctx)))

server.registerTool('content_draft_check', {
  description: '只读：组装分片做版权、受限指纹、FORBIDDEN、schema、语言、去重、重叠率与体积预算检查，返回 ≤6KB 审阅卡与 draftHash。',
  annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true },
  inputSchema: z.object({ batchId: slug }).strict(),
}, wrap((args) => check(args, ctx)))

const transport = new StdioServerTransport()
await server.connect(transport)
