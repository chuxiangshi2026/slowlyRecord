import { describe, it, expect, beforeEach, vi } from 'vitest'

// Mock uni 本地存储（与 useSignin.test.ts 同一惯例）
const mockStorage = new Map<string, any>()
;(global as any).uni = {
  setStorageSync: vi.fn((key: string, data: any) => { mockStorage.set(key, data) }),
  getStorageSync: vi.fn((key: string) => mockStorage.get(key) ?? null),
  removeStorageSync: vi.fn((key: string) => { mockStorage.delete(key) }),
}

import {
  SUBSCRIBE_STORAGE_KEY,
  SUBSCRIBE_TEMPLATE_ID_KEY,
  DEFAULT_SUBSCRIBE_TEMPLATE_ID,
  getSubscribeRecord,
  recordSubscribeOutcome,
  clearSubscribeRecord,
  getSubscribeTemplateId,
  setSubscribeTemplateId,
  parseSubscribeResult,
  isSubscribeMessageSupported,
} from './subscribe-remind'

describe('subscribe-remind 授权记录存取', () => {
  beforeEach(() => {
    mockStorage.clear()
  })

  it('无记录时返回空记录', () => {
    expect(getSubscribeRecord()).toEqual({ times: 0, lastTime: 0, lastStatus: '', rejectTimes: 0 })
  })

  it('记录一次接受授权：次数 +1 且写入最近状态与时间', () => {
    const record = recordSubscribeOutcome('accept', 1725800000000)
    expect(record).toEqual({ times: 1, lastTime: 1725800000000, lastStatus: 'accept', rejectTimes: 0 })
    // 持久化内容一致
    expect(JSON.parse(mockStorage.get(SUBSCRIBE_STORAGE_KEY))).toEqual(record)
  })

  it('多次授权累计次数并更新最近时间', () => {
    recordSubscribeOutcome('accept', 1000)
    const record = recordSubscribeOutcome('accept', 2000)
    expect(record.times).toBe(2)
    expect(record.lastTime).toBe(2000)
    expect(record.lastStatus).toBe('accept')
  })

  it('拒绝授权不增加可推送额度，只累计拒绝次数', () => {
    recordSubscribeOutcome('accept', 1000)
    const record = recordSubscribeOutcome('reject', 2000)
    expect(record.times).toBe(1)
    expect(record.rejectTimes).toBe(1)
    expect(record.lastStatus).toBe('reject')
  })

  it('封禁/过期/未知结果不影响额度与拒绝次数', () => {
    const ban = recordSubscribeOutcome('ban', 1000)
    expect(ban).toEqual({ times: 0, lastTime: 1000, lastStatus: 'ban', rejectTimes: 0 })
    const expired = recordSubscribeOutcome('expired', 2000)
    expect(expired.times).toBe(0)
    expect(expired.lastStatus).toBe('expired')
  })

  it('读取已持久化的记录', () => {
    recordSubscribeOutcome('accept', 3000)
    expect(getSubscribeRecord()).toEqual({ times: 1, lastTime: 3000, lastStatus: 'accept', rejectTimes: 0 })
  })

  it('存储数据损坏时返回空记录而不抛错', () => {
    mockStorage.set(SUBSCRIBE_STORAGE_KEY, '{broken')
    expect(getSubscribeRecord()).toEqual({ times: 0, lastTime: 0, lastStatus: '', rejectTimes: 0 })
    mockStorage.set(SUBSCRIBE_STORAGE_KEY, JSON.stringify({ foo: 1 }))
    expect(getSubscribeRecord()).toEqual({ times: 0, lastTime: 0, lastStatus: '', rejectTimes: 0 })
  })

  it('清除记录后回到空记录', () => {
    recordSubscribeOutcome('accept', 1000)
    clearSubscribeRecord()
    expect(getSubscribeRecord()).toEqual({ times: 0, lastTime: 0, lastStatus: '', rejectTimes: 0 })
    expect(mockStorage.has(SUBSCRIBE_STORAGE_KEY)).toBe(false)
  })
})

describe('subscribe-remind 模板 ID 本地配置', () => {
  beforeEach(() => {
    mockStorage.clear()
  })

  it('未配置时返回内置模板 ID', () => {
    expect(getSubscribeTemplateId()).toBe(DEFAULT_SUBSCRIBE_TEMPLATE_ID)
  })

  it('保存后覆盖内置模板，自动去除首尾空白', () => {
    setSubscribeTemplateId('  tmpl-abc-123  ')
    expect(getSubscribeTemplateId()).toBe('tmpl-abc-123')
    expect(mockStorage.get(SUBSCRIBE_TEMPLATE_ID_KEY)).toBe('tmpl-abc-123')
  })

  it('保存空串清除覆盖，回到内置模板', () => {
    setSubscribeTemplateId('tmpl-x')
    setSubscribeTemplateId('   ')
    expect(mockStorage.get(SUBSCRIBE_TEMPLATE_ID_KEY)).toBeUndefined()
    expect(getSubscribeTemplateId()).toBe(DEFAULT_SUBSCRIBE_TEMPLATE_ID)
  })
})

describe('subscribe-remind 服务端上报', () => {
  it('未设置环境变量时默认上报到已部署云函数', async () => {
    vi.resetModules()
    const login = vi.fn((opts: any) => opts.success({ code: 'login-code-0' }))
    const request = vi.fn((opts: any) => opts.success({ statusCode: 200, data: { ok: true } }))
    ;(global as any).uni = {
      ...(global as any).uni,
      setStorageSync: vi.fn((key: string, data: any) => { mockStorage.set(key, data) }),
      getStorageSync: vi.fn((key: string) => mockStorage.get(key) ?? null),
      removeStorageSync: vi.fn((key: string) => { mockStorage.delete(key) }),
      login,
      request,
    }
    const mod = await import('./subscribe-remind')
    await expect(mod.syncSubscribeToServer()).resolves.toBe(true)
    expect(request.mock.calls[0][0].url).toBe(mod.DEFAULT_REMIND_ENDPOINT)
    vi.resetModules()
  })

  it('已配置服务地址：wx.login 取 code → POST 到云函数并返回成功', async () => {
    vi.resetModules()
    vi.stubEnv('VITE_REMIND_ENDPOINT', 'https://remind.example.com/')
    const login = vi.fn((opts: any) => opts.success({ code: 'login-code-1' }))
    const request = vi.fn((opts: any) => {
      opts.success({ statusCode: 200, data: { ok: true, quota: 1 } })
    })
    ;(global as any).uni = {
      ...(global as any).uni,
      setStorageSync: vi.fn((key: string, data: any) => { mockStorage.set(key, data) }),
      getStorageSync: vi.fn((key: string) => mockStorage.get(key) ?? null),
      removeStorageSync: vi.fn((key: string) => { mockStorage.delete(key) }),
      login,
      request,
    }
    const mod = await import('./subscribe-remind')
    await expect(mod.syncSubscribeToServer()).resolves.toBe(true)
    expect(login).toHaveBeenCalledTimes(1)
    expect(request).toHaveBeenCalledTimes(1)
    const req = request.mock.calls[0][0]
    expect(req.url).toBe('https://remind.example.com/')
    expect(req.method).toBe('POST')
    expect(req.data).toEqual({ code: 'login-code-1' })
    vi.unstubAllEnvs()
    vi.resetModules()
  })
})

describe('subscribe-remind 能力检测', () => {
  it('存在 requestSubscribeMessage 时判定支持', () => {
    ;(global as any).uni = { ...(global as any).uni, requestSubscribeMessage: vi.fn() }
    expect(isSubscribeMessageSupported()).toBe(true)
  })

  it('缺少 requestSubscribeMessage 时判定不支持', () => {
    ;(global as any).uni = { ...(global as any).uni }
    delete (global as any).uni.requestSubscribeMessage
    expect(isSubscribeMessageSupported()).toBe(false)
  })
})

describe('subscribe-remind 授权结果解析', () => {
  it('按模板 ID 取值：接受/拒绝/封禁/过期', () => {
    expect(parseSubscribeResult({ tmpl1: 'accept' }, 'tmpl1')).toBe('accept')
    expect(parseSubscribeResult({ tmpl1: 'reject' }, 'tmpl1')).toBe('reject')
    expect(parseSubscribeResult({ tmpl1: 'ban' }, 'tmpl1')).toBe('ban')
    expect(parseSubscribeResult({ tmpl1: 'expired' }, 'tmpl1')).toBe('expired')
  })

  it('缺键或非法值返回 unknown', () => {
    expect(parseSubscribeResult({}, 'tmpl1')).toBe('unknown')
    expect(parseSubscribeResult({ tmpl2: 'accept' }, 'tmpl1')).toBe('unknown')
    expect(parseSubscribeResult({ tmpl1: 'ok' }, 'tmpl1')).toBe('unknown')
  })
})
