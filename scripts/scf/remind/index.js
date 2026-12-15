/**
 * 慢记复习提醒云函数（腾讯云函数 SCF，独立于同步/统计函数）
 *
 * 两个入口共用同一个函数：
 * 1. HTTP（函数 URL）：小程序端在微信一次性订阅消息授权 accept 后上报 wx.login 的 code，
 *    函数用 code2session 换取 openid，把可推送额度 +1 存进 COS。
 *    请求体：{ "code": "<wx.login code>" }
 * 2. 定时触发器：每天固定时间扫描 COS 里的用户记录，额度 > 0 的每人推送一条
 *    subscribeMessage.send（模板：每日记录提醒），成功后额度 -1。
 *
 * 微信能力边界：工具类小程序只有「一次性订阅消息」，用户每授权一次只能推一条；
 * 额度用完就停，直到用户再次在小程序内点「开启提醒」。不是长期订阅，也做不到无人值守天天推。
 *
 * 存储：腾讯云 COS，对象键 `${REMIND_PREFIX}/users/${openid}.json`，内容
 * { quota, lastSentDate, updatedAt }。用量极小（每人一个几十字节的 JSON）。
 *
 * 环境变量（云函数配置，不要写进代码）：
 * - WX_APPSECRET 必填：小程序 AppSecret（开发管理 → 开发设置生成）；WX_APPID 可选，默认 wxb66e4ebdae8d2e8e
 * - COS_SECRET_ID / COS_SECRET_KEY / COS_BUCKET 必填，COS_REGION 可选（默认 ap-guangzhou）
 * - REMIND_PREFIX 可选（默认 slowrecord-remind）
 * - REMIND_PAGE 可选（默认 pages/index/index）
 * - MINIPROGRAM_STATE 可选（formal / trial / developer，默认 formal）
 * - REMIND_TEMPLATE_ID 可选（默认已选用的「每日记录提醒」模板）
 *
 * 部署步骤（控制台，约 10 分钟）：
 * 1. 新建云函数 slowrecord-remind（运行环境 Nodejs18/20），把本文件内容粘贴进在线编辑器（入口 main_handler）
 * 2. 函数配置 → 环境变量：按上面清单填写（AppSecret 只放在这里）
 * 3. 新建 COS 存储桶（私有读写，地域与函数一致），填写 COS_BUCKET 等变量
 * 4. 函数配置 → 触发器：新建定时触发器，Cron 表达式 `0 0 20 * * * *`（每天 20:00，腾讯云 Cron 为北京时间）
 * 5. 函数配置 → 函数 URL：开启公网访问，把得到的 URL 填到小程序构建环境变量 VITE_REMIND_ENDPOINT，
 *    并在 小程序后台 → 开发管理 → 服务器域名 → request 合法域名 添加该域名
 * 6. 函数配置 → 日志配置：关闭日志投递，避免 CLS 计费（与统计函数同一处理）
 *
 * 成本：每天 1 次定时触发 + 实际推送次数（等于用户授权次数），按量计费月成本几分钱。
 */
'use strict'

const https = require('node:https')
const crypto = require('node:crypto')

const DEFAULT_APP_ID = 'wxb66e4ebdae8d2e8e'
const DEFAULT_TEMPLATE_ID = 'rnWYp2ZQWcYFFBCJN0hOVGGMJsYKL4NPJUnABR8_2qg'
const MAX_BODY = 4 * 1024
const MAX_QUOTA = 50
const REQUEST_TIMEOUT_MS = 8000
const RATE_LIMIT_PER_MIN = 60

const APP_ID = process.env.WX_APPID || DEFAULT_APP_ID
const APP_SECRET = process.env.WX_APPSECRET || ''
const TEMPLATE_ID = process.env.REMIND_TEMPLATE_ID || DEFAULT_TEMPLATE_ID
const MINI_PAGE = process.env.REMIND_PAGE || 'pages/index/index'
const MINI_STATE = process.env.MINIPROGRAM_STATE || 'formal'
const REMIND_PREFIX = (process.env.REMIND_PREFIX || 'slowrecord-remind').replace(/^\/+|\/+$/g, '')

const reqTimestamps = []
function allowRequest() {
  const now = Date.now()
  while (reqTimestamps.length && now - reqTimestamps[0] > 60_000) reqTimestamps.shift()
  if (reqTimestamps.length >= RATE_LIMIT_PER_MIN) return false
  reqTimestamps.push(now)
  return true
}

function reply(statusCode, obj) {
  return {
    statusCode,
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(obj),
  }
}

// ==================== 通用 HTTPS ====================

/**
 * 发一个 HTTPS 请求并返回文本响应。
 * 不把 url 拼进错误信息：code2session 的 query 里带 secret。
 */
function httpsRequest({ url, method = 'GET', headers = {}, body = null }) {
  return new Promise((resolve, reject) => {
    let u
    try {
      u = new URL(url)
    } catch {
      reject(new Error('bad url'))
      return
    }
    const hs = { ...headers }
    if (body != null) hs['Content-Length'] = Buffer.byteLength(body)
    const req = https.request(
      {
        hostname: u.hostname,
        port: u.port || 443,
        path: u.pathname + u.search,
        method,
        headers: hs,
        timeout: REQUEST_TIMEOUT_MS,
      },
      (res) => {
        let text = ''
        res.setEncoding('utf8')
        res.on('data', (c) => { text += c })
        res.on('end', () => resolve({ statusCode: res.statusCode || 502, body: text }))
      },
    )
    req.on('timeout', () => req.destroy(new Error('request timeout')))
    req.on('error', (err) => reject(err))
    if (body != null) req.end(body)
    else req.end()
  })
}

function safeJson(text) {
  try {
    return JSON.parse(text)
  } catch {
    return null
  }
}

// ==================== COS（纯 Node 签名，无 SDK 依赖） ====================

function cosConfig() {
  const bucket = process.env.COS_BUCKET || ''
  const region = process.env.COS_REGION || 'ap-guangzhou'
  // 优先用云函数运行角色注入的临时密钥，其次才用显式配置的长期密钥
  const secretId = process.env.COS_SECRET_ID || process.env.TENCENTCLOUD_SECRETID || ''
  const secretKey = process.env.COS_SECRET_KEY || process.env.TENCENTCLOUD_SECRETKEY || ''
  const token = process.env.COS_SESSION_TOKEN || process.env.TENCENTCLOUD_SESSIONTOKEN || ''
  if (!bucket || !secretId || !secretKey) return null
  return { bucket, region, secretId, secretKey, token }
}

/** RFC3986 编码：在 encodeURIComponent 基础上补编 ! ' ( ) * */
function encodeRfc3986(str) {
  return encodeURIComponent(String(str)).replace(/[!'()*]/g, (c) => '%' + c.charCodeAt(0).toString(16).toUpperCase())
}

function canonicalQuery(query) {
  const keys = Object.keys(query || {}).filter((k) => query[k] != null)
  keys.sort()
  return keys.map((k) => `${encodeRfc3986(k)}=${encodeRfc3986(query[k])}`).join('&')
}

/** COS XML API 签名 v5 */
function cosAuthorization(conf, { method, uriPath, query, headers }) {
  const now = Math.floor(Date.now() / 1000)
  const keyTime = `${now - 60};${now + 600}`
  const signKey = crypto.createHmac('sha1', conf.secretKey).update(keyTime).digest('hex')

  const paramStr = canonicalQuery(query)
  const paramList = Object.keys(query || {})
    .filter((k) => query[k] != null)
    .map((k) => k.toLowerCase())
    .sort()
    .map(encodeRfc3986)
    .join(';')

  const headerMap = {}
  for (const k of Object.keys(headers || {})) {
    if (k.toLowerCase() === 'authorization') continue
    headerMap[k.toLowerCase()] = String(headers[k])
  }
  const headerKeys = Object.keys(headerMap).sort()
  const headerStr = headerKeys.map((k) => `${encodeRfc3986(k)}=${encodeRfc3986(headerMap[k])}`).join('&')
  const headerList = headerKeys.map(encodeRfc3986).join(';')

  const httpString = `${method.toLowerCase()}\n${uriPath}\n${paramStr}\n${headerStr}\n`
  const stringToSign = `sha1\n${keyTime}\n${crypto.createHash('sha1').update(httpString).digest('hex')}\n`
  const signature = crypto.createHmac('sha1', signKey).update(stringToSign).digest('hex')

  return `q-sign-algorithm=sha1&q-ak=${conf.secretId}&q-sign-time=${keyTime}&q-key-time=${keyTime}`
    + `&q-header-list=${headerList}&q-url-param-list=${paramList}&q-signature=${signature}`
}

function cosPathFor(key) {
  const keyPath = key == null
    ? '/'
    : '/' + key.split('/').map(encodeRfc3986).join('/')
  return keyPath
}

async function cosRequest(conf, { method, key, query, body }) {
  const host = `${conf.bucket}.cos.${conf.region}.myqcloud.com`
  const uriPath = cosPathFor(key)
  const qs = canonicalQuery(query)
  const headers = { Host: host }
  if (body != null) headers['Content-Type'] = 'application/json'
  if (conf.token) headers['x-cos-security-token'] = conf.token
  headers.Authorization = cosAuthorization(conf, { method, uriPath, query, headers })
  const url = `https://${host}${uriPath}${qs ? '?' + qs : ''}`
  return httpsRequest({ url, method, headers, body: body == null ? null : JSON.stringify(body) })
}

async function cosGet(conf, key) {
  const res = await cosRequest(conf, { method: 'GET', key })
  if (res.statusCode === 404) return null
  if (res.statusCode < 200 || res.statusCode >= 300) throw new Error(`cos get ${res.statusCode}`)
  return safeJson(res.body)
}

async function cosPut(conf, key, obj) {
  const res = await cosRequest(conf, { method: 'PUT', key, body: obj })
  if (res.statusCode < 200 || res.statusCode >= 300) throw new Error(`cos put ${res.statusCode}`)
}

function decodeXml(str) {
  return str
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&amp;/g, '&')
}

async function cosList(conf, prefix) {
  const keys = []
  let marker = ''
  // ponytail: 单页 1000 条、逐页串行拉取，按现有人数规模足够；上量后改用分页并发或迁移数据库
  for (let page = 0; page < 50; page++) {
    const query = { prefix, 'max-keys': '1000' }
    if (marker) query.marker = marker
    const res = await cosRequest(conf, { method: 'GET', key: null, query })
    if (res.statusCode < 200 || res.statusCode >= 300) throw new Error(`cos list ${res.statusCode}`)
    const body = res.body || ''
    const matches = body.match(/<Key>[\s\S]*?<\/Key>/g) || []
    for (const m of matches) {
      const raw = m.replace(/^<Key>/, '').replace(/<\/Key>$/, '')
      keys.push(decodeXml(raw))
    }
    const truncated = /<IsTruncated>\s*true\s*<\/IsTruncated>/i.test(body)
    if (!truncated) break
    const next = body.match(/<NextMarker>([\s\S]*?)<\/NextMarker>/)
    const nextMarker = next ? decodeXml(next[1]) : keys[keys.length - 1] || ''
    if (!nextMarker || nextMarker === marker) break
    marker = nextMarker
  }
  return keys
}

// ==================== 用户记录 ====================

function usersPrefix() {
  return `${REMIND_PREFIX}/users/`
}

function userKey(openid) {
  return `${usersPrefix()}${openid}.json`
}

function isValidOpenid(openid) {
  return typeof openid === 'string' && /^[A-Za-z0-9_-]{8,128}$/.test(openid)
}

function openidFromKey(key) {
  const prefix = usersPrefix()
  if (!key.startsWith(prefix) || !key.endsWith('.json')) return ''
  return key.slice(prefix.length, -'.json'.length)
}

// ==================== 微信接口 ====================

let tokenCache = { token: '', expiresAt: 0 }

async function getAccessToken(forceRefresh = false) {
  if (!forceRefresh && tokenCache.token && Date.now() < tokenCache.expiresAt - 60_000) {
    return tokenCache.token
  }
  const res = await httpsRequest({
    url: 'https://api.weixin.qq.com/cgi-bin/stable_token',
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      grant_type: 'client_credential',
      appid: APP_ID,
      secret: APP_SECRET,
      force_refresh: false,
    }),
  })
  const json = safeJson(res.body)
  if (!json || !json.access_token) {
    const code = json && json.errcode != null ? json.errcode : res.statusCode
    throw new Error(`stable_token 失败: ${code}`)
  }
  tokenCache = {
    token: json.access_token,
    expiresAt: Date.now() + (Number(json.expires_in) || 7200) * 1000,
  }
  return tokenCache.token
}

async function code2openid(code) {
  const url = 'https://api.weixin.qq.com/sns/jscode2session'
    + `?appid=${encodeURIComponent(APP_ID)}`
    + `&secret=${encodeURIComponent(APP_SECRET)}`
    + `&js_code=${encodeURIComponent(code)}`
    + '&grant_type=authorization_code'
  const res = await httpsRequest({ url })
  const json = safeJson(res.body)
  if (!json || json.errcode || !isValidOpenid(json.openid)) return ''
  return json.openid
}

function shanghaiParts(now = Date.now()) {
  const d = new Date(now + 8 * 3600_000)
  return { y: d.getUTCFullYear(), m: d.getUTCMonth() + 1, d: d.getUTCDate() }
}

function shanghaiDateStr(now = Date.now()) {
  const { y, m, d } = shanghaiParts(now)
  return `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`
}

function cnDateStr(now = Date.now()) {
  const { y, m, d } = shanghaiParts(now)
  return `${y}年${m}月${d}日`
}

function buildMessageData(now = Date.now()) {
  return {
    // 模板「每日记录提醒」关键词：thing1 记录标题 / thing2 记录内容 / date3 记录日期 / thing4 温馨提醒
    thing1: { value: '今日复习提醒' },
    thing2: { value: '有单词待复习，点击查看' },
    date3: { value: cnDateStr(now) },
    thing4: { value: '坚持每日复习记得更牢' },
  }
}

async function sendSubscribeMessage(openid, now) {
  const payload = JSON.stringify({
    touser: openid,
    template_id: TEMPLATE_ID,
    page: MINI_PAGE,
    data: buildMessageData(now),
    miniprogram_state: MINI_STATE,
    lang: 'zh_CN',
  })

  for (let attempt = 0; attempt < 2; attempt++) {
    const token = await getAccessToken(attempt > 0)
    const res = await httpsRequest({
      url: `https://api.weixin.qq.com/cgi-bin/message/subscribe/send?access_token=${encodeURIComponent(token)}`,
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: payload,
    })
    const json = safeJson(res.body) || {}
    const errcode = Number(json.errcode) || 0
    if (errcode === 0) return { ok: true, errcode: 0 }
    // access_token 失效：强制刷新后重试一次
    if ((errcode === 42001 || errcode === 40014) && attempt === 0) {
      tokenCache = { token: '', expiresAt: 0 }
      continue
    }
    return { ok: false, errcode }
  }
  return { ok: false, errcode: -1 }
}

// ==================== 业务 ====================

async function addQuota(conf, openid) {
  const key = userKey(openid)
  const existing = (await cosGet(conf, key)) || {}
  const prevQuota = Number(existing.quota) || 0
  const next = {
    quota: Math.min(prevQuota + 1, MAX_QUOTA),
    lastSentDate: typeof existing.lastSentDate === 'string' ? existing.lastSentDate : '',
    updatedAt: Date.now(),
  }
  await cosPut(conf, key, next)
  return next
}

async function runDailyRemind(conf, now = Date.now()) {
  if (!APP_SECRET) throw new Error('缺少 WX_APPSECRET')
  const today = shanghaiDateStr(now)
  const keys = await cosList(conf, usersPrefix())
  let total = 0
  let sent = 0
  let skipped = 0
  let failed = 0

  // ponytail: 逐个用户串行推送，几十到几百人够用；上千人时改并发/分批，避免超时
  for (const key of keys) {
    const openid = openidFromKey(key)
    if (!openid || !isValidOpenid(openid)) continue
    total++
    try {
      const rec = await cosGet(conf, key)
      if (!rec) continue
      if (!(Number(rec.quota) > 0) || rec.lastSentDate === today) continue
      const result = await sendSubscribeMessage(openid, now)
      if (result.ok) {
        await cosPut(conf, key, {
          quota: Math.max(0, (Number(rec.quota) || 0) - 1),
          lastSentDate: today,
          updatedAt: Date.now(),
        })
        sent++
      } else if (result.errcode === 43101) {
        // 用户已拒收或授权失效：清空额度，等用户重新授权
        await cosPut(conf, key, { quota: 0, lastSentDate: today, updatedAt: Date.now() })
        skipped++
      } else {
        failed++
        console.error('[remind] 推送失败 errcode:', result.errcode)
      }
    } catch (err) {
      failed++
      console.error('[remind] 单用户处理失败:', err && err.message ? err.message : 'unknown')
    }
  }

  return { today, total, sent, skipped, failed }
}

function isTimerEvent(event) {
  if (!event || typeof event !== 'object') return false
  if (event.httpMethod || (event.requestContext && event.requestContext.http)) return false
  return event.Type === 'Timer' || event.type === 'Timer' || Boolean(event.TriggerName) || Boolean(event.triggerName)
}

exports.main_handler = async (rawEvent) => {
  const event = rawEvent && typeof rawEvent === 'object' ? rawEvent : {}
  // 定时触发器：每日推送
  if (isTimerEvent(event)) {
    const conf = cosConfig()
    if (!conf) {
      console.error('[remind] 缺少 COS_* 环境变量')
      return { ok: false }
    }
    try {
      const summary = await runDailyRemind(conf)
      return { ok: true, ...summary }
    } catch (err) {
      console.error('[remind] 定时任务失败:', err && err.message ? err.message : 'unknown')
      return { ok: false }
    }
  }

  // HTTP（函数 URL）：小程序上报订阅授权
  const method = String(event.httpMethod || event.requestContext?.http?.method || '').toUpperCase()
  if (method === 'OPTIONS') return { statusCode: 204, headers: {}, body: '' }
  if (method !== 'POST') return reply(405, { ok: false })
  if (!allowRequest()) return reply(429, { ok: false })

  const conf = cosConfig()
  if (!conf || !APP_SECRET) {
    console.error('[remind] 缺少云函数环境变量')
    return reply(500, { ok: false })
  }

  let raw = typeof event.body === 'string' ? event.body : ''
  if (event.isBase64Encoded) {
    try { raw = Buffer.from(raw, 'base64').toString('utf8') } catch { return reply(400, { ok: false }) }
  }
  if (!raw || raw.length > MAX_BODY) return reply(413, { ok: false })

  const body = safeJson(raw)
  const code = body && typeof body.code === 'string' ? body.code.trim() : ''
  if (!code || code.length > 128) return reply(400, { ok: false })

  try {
    const openid = await code2openid(code)
    if (!openid) return reply(400, { ok: false })
    const record = await addQuota(conf, openid)
    return reply(200, { ok: true, quota: record.quota })
  } catch (err) {
    console.error('[remind] 上报失败:', err && err.message ? err.message : 'unknown')
    return reply(502, { ok: false })
  }
}
