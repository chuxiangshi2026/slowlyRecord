/**
 * 复习提醒云函数（scripts/scf/remind/index.js）单元测试
 * 与统计函数测试同一惯例：以 CommonJS 语义加载源码，mock node:https；
 * COS 用内存 Map 模拟对象读写/列表，微信接口按路径模拟响应。
 */
import { describe, it, expect, beforeEach, afterEach } from 'vitest'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import crypto from 'node:crypto'

const SRC = readFileSync(fileURLToPath(new URL('./index.js', import.meta.url)), 'utf8')

const OPENID_A = 'oABCDEFGHIJKLMNOPQRSTUVWXYZ1'
const OPENID_B = 'oABCDEFGHIJKLMNOPQRSTUVWXYZ2'
const OPENID_C = 'oABCDEFGHIJKLMNOPQRSTUVWXYZ3'
const CODE_TO_OPENID: Record<string, string> = {
  code_a: OPENID_A,
  code_b: OPENID_B,
  code_c: OPENID_C,
}

interface SentMessage {
  openid: string
  template_id: string
  page: string
  data: Record<string, { value: string }>
}

let handler: (event: any) => Promise<any>
let objects: Map<string, string>
let sentMessages: SentMessage[]
let sendErrcode: number
let cosRequests: Array<{ method: string; path: string; authorization: string }>
let tokenCalls: number

function cosHost() {
  return 'test-bucket.cos.ap-guangzhou.myqcloud.com'
}

function xmlEscape(s: string) {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;')
}

function route(opts: any, body: string | null): { statusCode: number; body: string } {
  const host = String(opts.hostname || '')
  const rawPath = String(opts.path || '/')
  const u = new URL('https://' + host + rawPath)

  if (host === cosHost()) {
    const auth = opts.headers?.Authorization || opts.headers?.authorization || ''
    cosRequests.push({ method: opts.method, path: rawPath, authorization: auth })
    const pathname = decodeURIComponent(u.pathname)
    if (opts.method === 'PUT') {
      const key = pathname.replace(/^\//, '')
      objects.set(key, body || '')
      return { statusCode: 200, body: '' }
    }
    if (pathname === '/') {
      const prefix = u.searchParams.get('prefix') || ''
      const keys = [...objects.keys()].filter((k) => k.startsWith(prefix)).sort()
      const contents = keys.map((k) => `<Contents><Key>${xmlEscape(k)}</Key></Contents>`).join('')
      return {
        statusCode: 200,
        body: `<ListBucketResult><IsTruncated>false</IsTruncated>${contents}</ListBucketResult>`,
      }
    }
    const key = pathname.replace(/^\//, '')
    if (!objects.has(key)) return { statusCode: 404, body: '<Error>NoSuchKey</Error>' }
    return { statusCode: 200, body: objects.get(key)! }
  }

  if (host === 'api.weixin.qq.com') {
    if (u.pathname === '/cgi-bin/stable_token') {
      tokenCalls++
      return { statusCode: 200, body: JSON.stringify({ access_token: 'tok_mock', expires_in: 7200 }) }
    }
    if (u.pathname === '/sns/jscode2session') {
      const code = u.searchParams.get('js_code') || ''
      const openid = CODE_TO_OPENID[code]
      if (!openid) return { statusCode: 200, body: JSON.stringify({ errcode: 40029, errmsg: 'invalid code' }) }
      return { statusCode: 200, body: JSON.stringify({ openid, session_key: 'sk_mock' }) }
    }
    if (u.pathname === '/cgi-bin/message/subscribe/send') {
      const payload = JSON.parse(body || '{}')
      if (sendErrcode !== 0) return { statusCode: 200, body: JSON.stringify({ errcode: sendErrcode, errmsg: 'mock error' }) }
      sentMessages.push({
        openid: payload.touser,
        template_id: payload.template_id,
        page: payload.page,
        data: payload.data,
      })
      return { statusCode: 200, body: JSON.stringify({ errcode: 0, errmsg: 'ok' }) }
    }
  }

  return { statusCode: 500, body: '' }
}

function buildMockHttps() {
  return {
    request(opts: any, cb: any) {
      const reqHandlers: Record<string, (arg?: any) => void> = {}
      const req = {
        on(ev: string, fn: (arg?: any) => void) {
          reqHandlers[ev] = fn
          return req
        },
        destroy(err?: Error) {
          reqHandlers.error?.(err)
        },
        end(body?: string) {
          queueMicrotask(() => {
            let resp: { statusCode: number; body: string }
            try {
              resp = route(opts, body ?? null)
            } catch (err) {
              reqHandlers.error?.(err)
              return
            }
            const resHandlers: Record<string, (chunk?: string) => void> = {}
            const res = {
              statusCode: resp.statusCode,
              setEncoding() {},
              on(ev: string, fn: (chunk?: string) => void) {
                resHandlers[ev] = fn
                if (ev === 'end') {
                  queueMicrotask(() => {
                    if (resp.body) resHandlers.data?.(resp.body)
                    resHandlers.end?.()
                  })
                }
                return res
              },
            }
            cb(res)
          })
        },
      }
      return req
    },
  }
}

function loadHandler() {
  const moduleObj = { exports: {} as any }
  // eslint-disable-next-line @typescript-eslint/no-implied-eval
  new Function('exports', 'module', 'require', SRC)(moduleObj.exports, moduleObj, (id: string) => {
    if (id === 'node:https') return buildMockHttps()
    if (id === 'node:crypto') return crypto
    throw new Error(`unexpected require: ${id}`)
  })
  return moduleObj.exports.main_handler as (event: any) => Promise<any>
}

const ENV_KEYS = ['WX_APPSECRET', 'COS_BUCKET', 'COS_SECRET_ID', 'COS_SECRET_KEY']
const savedEnv: Record<string, string | undefined> = {}

beforeEach(() => {
  objects = new Map()
  sentMessages = []
  sendErrcode = 0
  cosRequests = []
  tokenCalls = 0
  for (const k of ENV_KEYS) {
    savedEnv[k] = process.env[k]
    if (k === 'WX_APPSECRET') process.env[k] = 'mock-secret'
    else if (k === 'COS_BUCKET') process.env[k] = 'test-bucket'
    else process.env[k] = 'mock-cos-key'
  }
  process.env.COS_REGION = 'ap-guangzhou'
  handler = loadHandler()
})

afterEach(() => {
  for (const k of ENV_KEYS) {
    if (savedEnv[k] === undefined) delete process.env[k]
    else process.env[k] = savedEnv[k]
  }
  delete process.env.COS_REGION
})

function postReport(code: string) {
  return handler({ httpMethod: 'POST', body: JSON.stringify({ code }) })
}

function seedUser(openid: string, record: Record<string, unknown>) {
  objects.set(`slowrecord-remind/users/${openid}.json`, JSON.stringify(record))
}

function readUser(openid: string) {
  const raw = objects.get(`slowrecord-remind/users/${openid}.json`)
  return raw ? JSON.parse(raw) : null
}

describe('remind 函数 · 上报接口', () => {
  it('accept 上报：换取 openid 并累计额度，返回当前额度', async () => {
    const first = await postReport('code_a')
    expect(first.statusCode).toBe(200)
    expect(JSON.parse(first.body)).toEqual({ ok: true, quota: 1 })
    expect(readUser(OPENID_A)?.quota).toBe(1)

    const second = await postReport('code_a')
    expect(JSON.parse(second.body).quota).toBe(2)
    expect(readUser(OPENID_A)?.quota).toBe(2)
  })

  it('无效 code 返回 400 且不写存储', async () => {
    const res = await postReport('bad_code')
    expect(res.statusCode).toBe(400)
    expect(objects.size).toBe(0)
  })

  it('拒绝非 POST 请求', async () => {
    const res = await handler({ httpMethod: 'GET' })
    expect(res.statusCode).toBe(405)
  })

  it('COS 请求带签名头', async () => {
    await postReport('code_a')
    expect(cosRequests.length).toBeGreaterThan(0)
    for (const r of cosRequests) {
      expect(r.authorization).toContain('q-sign-algorithm=sha1')
      expect(r.authorization).toContain('q-signature=')
    }
  })
})

describe('remind 函数 · 定时推送', () => {
  it('只推有额度且当日未推过的用户，推送后扣减额度并记录日期', async () => {
    seedUser(OPENID_A, { quota: 2, lastSentDate: '', updatedAt: 0 })
    seedUser(OPENID_B, { quota: 0, lastSentDate: '', updatedAt: 0 })

    const res = await handler({ Type: 'Timer', TriggerName: 'daily' })
    expect(res.ok).toBe(true)
    expect(res.sent).toBe(1)
    expect(sentMessages).toHaveLength(1)

    const msg = sentMessages[0]
    expect(msg.openid).toBe(OPENID_A)
    expect(msg.template_id).toBe('rnWYp2ZQWcYFFBCJN0hOVGGMJsYKL4NPJUnABR8_2qg')
    expect(msg.page).toBe('pages/index/index')
    expect(msg.data.thing1.value).toBeTruthy()
    expect(msg.data.thing2.value).toBeTruthy()
    expect(msg.data.date3.value).toMatch(/^\d{4}年\d{1,2}月\d{1,2}日$/)
    expect(msg.data.thing4.value).toBeTruthy()
    // thing 类型限制 20 字以内
    for (const key of ['thing1', 'thing2', 'thing4']) {
      expect(msg.data[key].value.length).toBeLessThanOrEqual(20)
    }

    expect(readUser(OPENID_A)).toMatchObject({ quota: 1 })
    expect(readUser(OPENID_A)?.lastSentDate).toMatch(/^\d{4}-\d{2}-\d{2}$/)
    expect(readUser(OPENID_B)?.quota).toBe(0)
  })

  it('同一天重复触发不再重复推送', async () => {
    seedUser(OPENID_A, { quota: 2, lastSentDate: '', updatedAt: 0 })
    await handler({ Type: 'Timer', TriggerName: 'daily' })
    const second = await handler({ Type: 'Timer', TriggerName: 'daily' })
    expect(second.sent).toBe(0)
    expect(sentMessages).toHaveLength(1)
    expect(readUser(OPENID_A)?.quota).toBe(1)
  })

  it('用户拒收（43101）时清空额度', async () => {
    seedUser(OPENID_C, { quota: 3, lastSentDate: '', updatedAt: 0 })
    sendErrcode = 43101
    const res = await handler({ Type: 'Timer', TriggerName: 'daily' })
    expect(res.ok).toBe(true)
    expect(res.skipped).toBe(1)
    expect(readUser(OPENID_C)?.quota).toBe(0)
  })

  it('多个用户只处理前缀下的用户记录，复用 access_token', async () => {
    seedUser(OPENID_A, { quota: 1, lastSentDate: '', updatedAt: 0 })
    seedUser(OPENID_B, { quota: 1, lastSentDate: '', updatedAt: 0 })
    objects.set('slowrecord-remind/other.json', '{}')
    const res = await handler({ Type: 'Timer', TriggerName: 'daily' })
    expect(res.sent).toBe(2)
    expect(sentMessages.map((m) => m.openid).sort()).toEqual([OPENID_A, OPENID_B].sort())
    expect(tokenCalls).toBe(1)
  })
})
