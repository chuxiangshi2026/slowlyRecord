/**
 * 移动端 WebDAV 同步（sync-webdav.ts）单元测试
 *
 * mock uni.request / uni.*StorageSync，对照桌面端 src/utils/sync-webdav.test.ts 的用例结构，
 * 聚焦验证：配置判断、连接测试状态码分支、上传/下载往返
 * （含网络错误、非 2xx、拉取 404 视为无备份）。
 */
import { describe, it, expect, beforeEach, vi } from 'vitest'
import pako from 'pako'
import {
  NUTSTORE_WEBDAV_URL,
  buildWebDavVerdict,
  diagnoseWebDav,
  getWebDavConfig,
  isWebDavConfigured,
  normalizeWebDavUrl,
  pullFromWebDav,
  pushToWebDav,
  testWebDavConnection,
} from './sync-webdav'
import {
  base64ToUint8Array,
  bytesToUtf8,
  collectSyncData,
  uint8ArrayToBase64,
  utf8ToBytes,
  xorCrypt,
  type PushPayload,
} from './sync'

const cfg = { url: NUTSTORE_WEBDAV_URL, username: 'user@example.com', password: 'app-password' }
/** 根目录夹具：「/dav/ 根不可写、兜底到我的坚果云」场景专用（默认地址本身已是可写子目录） */
const rootCfg = { ...cfg, url: 'https://dav.jianguoyun.com/dav/' }
const key = `${cfg.username}:${cfg.password}`

function createMockUni() {
  const store = new Map<string, any>()
  const requestMock = vi.fn()
  const uniMock = {
    getStorageSync: vi.fn((k: string) => store.get(k) ?? ''),
    setStorageSync: vi.fn((k: string, v: any) => { store.set(k, v) }),
    removeStorageSync: vi.fn((k: string) => { store.delete(k) }),
    getStorageInfoSync: vi.fn(() => ({ keys: Array.from(store.keys()), currentSize: 0, limitSize: 10240 })),
    request: requestMock,
  }
  return { store, requestMock, uniMock }
}

let env: ReturnType<typeof createMockUni>

beforeEach(() => {
  env = createMockUni()
  ;(globalThis as any).uni = env.uniMock
})

/** 按坚果云 WebDAV 格式加密备份内容（pako 压缩 + XOR + base64） */
function encryptBackup(json: string): string {
  const compressed = pako.deflate(utf8ToBytes(json))
  return uint8ArrayToBase64(xorCrypt(compressed, key))
}

describe('isWebDavConfigured', () => {
  it('三项配置齐全时返回 true', () => {
    env.store.set('slowly_webdav_url', NUTSTORE_WEBDAV_URL)
    env.store.set('slowly_webdav_username', 'user@example.com')
    env.store.set('slowly_webdav_password', 'app-password')
    expect(isWebDavConfigured()).toBe(true)
  })

  it('存储为空（未配置）返回 false', () => {
    expect(isWebDavConfigured()).toBe(false)
  })

  it('缺少应用密码时返回 false', () => {
    env.store.set('slowly_webdav_url', NUTSTORE_WEBDAV_URL)
    env.store.set('slowly_webdav_username', 'user@example.com')
    expect(isWebDavConfigured()).toBe(false)
  })

  it('未配置地址时回退坚果云默认地址', () => {
    const c = getWebDavConfig()
    expect(c.url).toBe(NUTSTORE_WEBDAV_URL)
    expect(c.username).toBe('')
  })
})

describe('diagnoseWebDav：能读不能写的诊断', () => {
  it('GET 404 + PUT 404 → 判定为账号侧写权限受限，而非地址问题（用户实际场景）', async () => {
    env.requestMock.mockImplementation((opts: any) => opts.success({ statusCode: 404, data: '' }))
    const r = await diagnoseWebDav(cfg)
    expect(r.checks.map(c => c.step)).toEqual(['GET 备份文件', 'PUT 探针（1 字节）', 'PUT 探针（64KB）'])
    expect(r.text).toContain('PUT 探针（1 字节）：HTTP 404')
    expect(r.verdict).toContain('应用密码')
    expect(r.level).toBe('error')
  })

  it('1 字节探针成功、64KB 被拒 → 判定为体积/中间层拦截', async () => {
    env.requestMock.mockImplementation((opts: any) => {
      if (opts.method === 'PUT') {
        const len = String(opts.data ?? '').length
        opts.success({ statusCode: len < 10 ? 201 : 404, data: '' })
        return
      }
      if (opts.method === 'DELETE') { opts.success({ statusCode: 204, data: '' }); return }
      opts.success({ statusCode: 404, data: '' })
    })
    const r = await diagnoseWebDav(cfg)
    expect(r.verdict).toContain('64KB 上传被拒')
    expect(r.verdict).toContain('中间层')
  })

  it('PUT 探针成功（201）→ 读写正常，并 DELETE 清理探针', async () => {
    const methods: string[] = []
    env.requestMock.mockImplementation((opts: any) => {
      methods.push(opts.method)
      const statusCode = opts.method === 'PUT' ? 201 : opts.method === 'DELETE' ? 204 : 404
      opts.success({ statusCode, data: '' })
    })
    const r = await diagnoseWebDav(cfg)
    expect(r.verdict).toContain('读写均正常')
    expect(methods).toContain('DELETE')
  })

  it('请求失败（未配合法域名/断网）→ 提示未能到达网盘', async () => {
    env.requestMock.mockImplementation((opts: any) => opts.fail({ errMsg: 'request:fail url not in domain list' }))
    const r = await diagnoseWebDav(cfg)
    expect(r.verdict).toContain('未能到达网盘')
  })

  it('buildWebDavVerdict：401 → 认证失败（红），PUT 成功 → 正常（绿）', () => {
    expect(buildWebDavVerdict([
      { step: 'GET 备份文件', status: 401 },
      { step: 'PUT 探针（1 字节）', status: 401 },
    ]).verdict).toContain('认证失败')

    expect(buildWebDavVerdict([
      { step: 'GET 备份文件', status: 404 },
      { step: 'PUT 探针（1 字节）', status: 201 },
      { step: 'PUT 探针（64KB）', status: 201 },
    ]).level).toBe('ok')
  })

  it('URL 内嵌假凭据时诊断报告全脱敏，但实际请求仍带原地址与认证头', async () => {
    const credCfg = {
      url: 'https://fakeuser:fakepass999@dav.example.com:8443/dav/my%20dir/',
      username: 'fakeuser',
      password: 'fakepass999',
    }
    env.requestMock.mockImplementation((opts: any) => {
      if (opts.method === 'GET') opts.success({ statusCode: 404, data: '' })
      else opts.success({ statusCode: 409, data: `<Error>Cannot write https://fakeuser:fakepass999@dav.example.com:8443/dav/my%20dir/slowlyRecord-sync.enc</Error>` })
    })
    const report = await diagnoseWebDav(credCfg)
    const clipboardInput: string[] = []
    // 模拟 sync.vue「测试连接」自动复制 report.text 的剪贴板输入
    clipboardInput.push(report.text)
    expect(clipboardInput[0]).not.toContain('fakeuser')
    expect(clipboardInput[0]).not.toContain('fakepass999')
    expect(report.text).toContain('//***@dav.example.com:8443')
    expect(report.verdict).not.toContain('fakepass999')
    for (const c of report.checks) {
      expect(c.detail || '').not.toContain('fakepass999')
      expect(c.detail || '').not.toContain('fakeuser')
    }
    expect(env.requestMock.mock.calls[0][0].url).toContain('https://fakeuser:fakepass999@dav.example.com:8443/')
    expect(String(env.requestMock.mock.calls[0][0].header.Authorization)).toMatch(/^Basic /)
  })

  it('fail errMsg 回显带凭据 URL、push 404 兜底重试报错也不泄漏 user:password@', async () => {
    const credCfg = {
      url: 'https://fakeuser:fakepass999@dav.example.com/dav/',
      username: 'fakeuser',
      password: 'fakepass999',
    }
    env.requestMock.mockImplementation((opts: any) => opts.fail({ errMsg: `request:fail url ${opts.url} unreachable` }))
    const report = await diagnoseWebDav(credCfg)
    expect(report.text).not.toContain('fakeuser')
    expect(report.text).not.toContain('fakepass999')
    expect(report.text).not.toContain('fakeuser:fakepass999@')

    env.requestMock.mockImplementation((opts: any) => opts.success({ statusCode: 404, data: '' }))
    const pushed = await pushToWebDav(credCfg, { banks: [] })
    expect(pushed.success).toBe(false)
    expect(pushed.error || '').not.toContain('fakeuser')
    expect(pushed.error || '').not.toContain('fakepass999')
  })
})

describe('testWebDavConnection', () => {
  it('200 → 已有备份；404 → 连接正常但首次使用；401 → 凭据错误提示', async () => {
    env.requestMock.mockImplementationOnce((opts: any) => { opts.success({ statusCode: 200, data: '' }) })
    const ok = await testWebDavConnection(cfg)
    expect(ok.ok).toBe(true)
    expect(ok.message).toContain('已有同步数据')

    env.requestMock.mockImplementationOnce((opts: any) => { opts.success({ statusCode: 404, data: '' }) })
    const notFound = await testWebDavConnection(cfg)
    expect(notFound.ok).toBe(true)
    expect(notFound.message).toContain('首次使用')

    env.requestMock.mockImplementationOnce((opts: any) => { opts.success({ statusCode: 401, data: '' }) })
    const authed = await testWebDavConnection(cfg)
    expect(authed.ok).toBe(false)
    expect(authed.message).toContain('应用密码')
  })

  it('网络异常（如未配合法域名）给出可读提示', async () => {
    env.requestMock.mockImplementationOnce((opts: any) => { opts.fail({ errMsg: 'request:fail' }) })
    const result = await testWebDavConnection(cfg)
    expect(result.ok).toBe(false)
    expect(result.message).toContain('合法域名')
  })
})

describe('normalizeWebDavUrl：用户手填地址的容错', () => {
  it('只填坚果云主机时自动补 /dav/（否则 PUT 打到不存在的集合，报「目录不存在」）', () => {
    expect(normalizeWebDavUrl('dav.jianguoyun.com')).toBe(NUTSTORE_WEBDAV_URL)
    expect(normalizeWebDavUrl('https://dav.jianguoyun.com')).toBe(NUTSTORE_WEBDAV_URL)
    expect(normalizeWebDavUrl('https://dav.jianguoyun.com/')).toBe(NUTSTORE_WEBDAV_URL)
  })

  it('缺协议时补 https://；空地址回退默认地址', () => {
    expect(normalizeWebDavUrl('example.com/dav')).toBe('https://example.com/dav/')
    expect(normalizeWebDavUrl('')).toBe(NUTSTORE_WEBDAV_URL)
  })

  it('去掉零宽字符、全角空格与首尾引号', () => {
    expect(normalizeWebDavUrl('  "https://example.com/dav"  ')).toBe('https://example.com/dav/')
    expect(normalizeWebDavUrl('https://example.com\u3000/dav')).toBe('https://example.com/dav/')
    expect(normalizeWebDavUrl('\u200Bhttps://example.com/dav\uFEFF')).toBe('https://example.com/dav/')
  })

  it('误把同步文件全路径粘进来时去掉文件名；重复斜杠折叠', () => {
    expect(normalizeWebDavUrl('https://example.com/dav/slowlyRecord-sync.enc'))
      .toBe('https://example.com/dav/')
    expect(normalizeWebDavUrl('https://example.com//dav//sub'))
      .toBe('https://example.com/dav/sub/')
  })
})

describe('pushToWebDav', () => {
  it('PUT 到固定路径，带 Basic 认证头，body 可按凭据解密还原', async () => {
    let seen: any
    env.requestMock.mockImplementationOnce((opts: any) => {
      seen = opts
      opts.success({ statusCode: 201, data: '' })
    })

    const payload: PushPayload = { banks: [{ id: 'b1', name: '测试词库', words: [] }] }
    const result = await pushToWebDav(cfg, payload)
    expect(result.success).toBe(true)
    expect(seen.method).toBe('PUT')
    expect(seen.url).toBe(`${encodeURI(NUTSTORE_WEBDAV_URL)}slowlyRecord-sync.enc`)
    expect(String(seen.header.Authorization)).toMatch(/^Basic /)

    const decoded = JSON.parse(bytesToUtf8(pako.inflate(xorCrypt(base64ToUint8Array(String(seen.data)), key))))
    expect(decoded.banks[0].name).toBe('测试词库')
  })

  it('401 时返回应用密码错误提示', async () => {
    env.requestMock.mockImplementationOnce((opts: any) => { opts.success({ statusCode: 401, data: '' }) })
    const result = await pushToWebDav(cfg, { banks: [] })
    expect(result.success).toBe(false)
    expect(result.error).toContain('应用密码')
  })

  it('507 时提示网盘空间不足', async () => {
    env.requestMock.mockImplementationOnce((opts: any) => { opts.success({ statusCode: 507, data: '' }) })
    const result = await pushToWebDav(cfg, { banks: [] })
    expect(result.success).toBe(false)
    expect(result.error).toContain('空间不足')
  })

  it('404/409 时提示检查 WebDAV 地址（PUT 会创建文件，4xx 是父目录不存在）', async () => {
    // 根目录与兜底目录都 404：最终按失败处理并给出可读提示
    env.requestMock.mockImplementation((opts: any) => { opts.success({ statusCode: 404, data: '' }) })
    const notFound = await pushToWebDav(cfg, { banks: [] })
    expect(notFound.success).toBe(false)
    expect(notFound.error).toContain('目录不存在')
    expect(notFound.error).not.toContain('首次使用')

    env.requestMock.mockImplementation((opts: any) => { opts.success({ statusCode: 409, data: '' }) })
    const conflict = await pushToWebDav(cfg, { banks: [] })
    expect(conflict.success).toBe(false)
    expect(conflict.error).toContain('目录不存在')
  })

  it('根目录不可写时自动兜底写入「我的坚果云」并回传实际目录', async () => {
    const seen: string[] = []
    env.requestMock.mockImplementation((opts: any) => {
      seen.push(opts.url)
      const isFallback = opts.url.includes(encodeURIComponent('我的坚果云'))
      opts.success({ statusCode: isFallback ? 201 : 404, data: '' })
    })

    const result = await pushToWebDav(rootCfg, { banks: [] })
    expect(result.success).toBe(true)
    expect(seen.length).toBe(2)
    expect(result.usedDir).toBe('https://dav.jianguoyun.com/dav/我的坚果云/')
  })

  it('根目录没有备份时自动到「我的坚果云」兜底拉取', async () => {
    const body = encryptBackup(JSON.stringify({ version: 1, banks: [{ id: 'b1', name: '库', words: [] }] }))
    env.requestMock.mockImplementation((opts: any) => {
      const isFallback = opts.url.includes(encodeURIComponent('我的坚果云'))
      opts.success({ statusCode: isFallback ? 200 : 404, data: isFallback ? body : '' })
    })

    const result = await pullFromWebDav(rootCfg)
    expect(result.success).toBe(true)
  })

  it('网络失败时提示上传失败', async () => {
    env.requestMock.mockImplementationOnce((opts: any) => { opts.fail({ errMsg: 'request:fail timeout' }) })
    const result = await pushToWebDav(cfg, { banks: [] })
    expect(result.success).toBe(false)
    expect(result.error).toContain('上传失败')
    expect(result.error).toContain('timeout')
  })
})

describe('pullFromWebDav', () => {
  it('404 → 失败并提示先备份（首次使用）', async () => {
    // 根目录与兜底目录都没有备份 → 提示先备份
    env.requestMock.mockImplementation((opts: any) => { opts.success({ statusCode: 404, data: '' }) })
    const result = await pullFromWebDav(cfg)
    expect(result.success).toBe(false)
    expect(result.error).toContain('首次使用')
  })

  it('GET 固定路径，下载密文 → 解密解压 → 返回词库数据', async () => {
    const data = collectSyncData({
      banks: [{ id: 'b1', name: '测试词库', words: [{ word: 'hello' }] }],
    })
    const body = encryptBackup(JSON.stringify(data))

    let seen: any
    env.requestMock.mockImplementationOnce((opts: any) => {
      seen = opts
      opts.success({ statusCode: 200, data: body })
    })

    const result = await pullFromWebDav(cfg)
    expect(result.success).toBe(true)
    expect(seen.method).toBe('GET')
    expect(seen.url).toBe(`${encodeURI(NUTSTORE_WEBDAV_URL)}slowlyRecord-sync.enc`)
    expect(String(seen.header.Authorization)).toMatch(/^Basic /)
    expect(result.banks?.[0].name).toBe('测试词库')
  })

  it('桌面端完整格式备份（wordBanks）可拉取：词字段系转换到移动端 banks', async () => {
    // 桌面端 WebDAV 备份写的是完整 SyncData（wordBanks + text/explains/learnDate 字段系）
    const desktopData = {
      version: 2,
      exportedAt: 456,
      platform: 'desktop',
      wordBanks: [{
        id: 'b1',
        name: '桌面词库',
        words: [{
          _id: 'w1', text: 'hello world', explains: '你好世界', itemType: 'phrase',
          phonetic: '', ctime: 1000, learnDate: 2000, isReview: true, remember: false, level: 3,
        }],
      }],
      textMemory: { articles: [{ _id: 'a1', title: '静夜思' }] },
      tombstones: {},
    }
    env.requestMock.mockImplementationOnce((opts: any) => {
      opts.success({ statusCode: 200, data: encryptBackup(JSON.stringify(desktopData)) })
    })

    const result = await pullFromWebDav(cfg)
    expect(result.success).toBe(true)
    expect(result.banks?.[0].name).toBe('桌面词库')
    const w = result.banks?.[0].words[0]
    expect(w.word).toBe('hello world')
    expect(w.meaning).toBe('你好世界')
    expect(w.itemType).toBe('phrase')
    expect(w.level).toBe(3)
    expect(w.needsReview).toBe(true)
    expect(w.addTime).toBe(2000)
    // 其余模块 wire format 一致，直通
    expect(result.textMemory).toEqual(desktopData.textMemory)
  })

  it('密文损坏时提示解密失败', async () => {
    env.requestMock.mockImplementationOnce((opts: any) => { opts.success({ statusCode: 200, data: 'not-valid-base64!!!' }) })
    const result = await pullFromWebDav(cfg)
    expect(result.success).toBe(false)
    expect(result.error).toContain('解密失败')
  })

  it('解密后缺少 banks 字段时提示不是有效的同步数据', async () => {
    env.requestMock.mockImplementationOnce((opts: any) => {
      opts.success({ statusCode: 200, data: encryptBackup(JSON.stringify({ hello: 1 })) })
    })
    const result = await pullFromWebDav(cfg)
    expect(result.success).toBe(false)
    expect(result.error).toContain('不是有效的同步数据')
  })

  it('网络失败时提示下载失败', async () => {
    env.requestMock.mockImplementationOnce((opts: any) => { opts.fail({ errMsg: 'request:fail' }) })
    const result = await pullFromWebDav(cfg)
    expect(result.success).toBe(false)
    expect(result.error).toContain('下载失败')
  })
})
