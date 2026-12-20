import { beforeEach, describe, expect, it, vi } from 'vitest'

const config = vi.hoisted(() => ({
  STATS_ENDPOINT: 'https://stats.example.com/collect',
  APP_VERSION: '1.1.11',
}))
vi.mock('@/config', () => config)

import {
  initStats,
  setStatsExcluded,
  trackEvent,
  trackError,
  findLocalErrorsByHash,
  getLocalErrors,
} from './stats'

function createUni(platform = 'android') {
  const store: Record<string, string> = {}
  const requests: any[] = []
  return {
    store,
    requests,
    getStorageSync: (key: string) => store[key] || '',
    setStorageSync: (key: string, value: string) => { store[key] = value },
    removeStorageSync: (key: string) => { delete store[key] },
    request: (options: any) => {
      requests.push(options)
      options.success?.({ statusCode: 200 })
    },
    getLaunchOptionsSync: () => ({ scene: 'test-scene' }),
    getDeviceInfo: () => ({ platform }),
    getSystemInfoSync: () => ({ platform }),
  }
}

describe('小程序统计模块', () => {
  beforeEach(() => {
    const uni = createUni()
    ;(globalThis as any).uni = uni
    ;(globalThis as any).getCurrentPages = () => [{ route: 'pages/review/review' }]
    ;(globalThis as any).window = { location: { search: '' } }
  })

  it('启动时发送 app.launch 与 source.landing，关闭后不再发送', async () => {
    initStats()
    expect((globalThis as any).uni.requests).toHaveLength(2)
    expect((globalThis as any).uni.requests[0].data.name).toBe('app.launch')
    expect((globalThis as any).uni.requests[1].data.name).toBe('source.landing')

    setStatsExcluded(true)
    trackEvent('review', 'start')
    expect((globalThis as any).uni.requests).toHaveLength(2)
  })

  it('开发者工具环境默认不上报，真机平台正常上报', () => {
    ;(globalThis as any).uni = createUni('devtools')
    initStats()
    trackEvent('review', 'start')
    expect((globalThis as any).uni.requests).toHaveLength(0)

    ;(globalThis as any).uni = createUni('ios')
    initStats()
    expect((globalThis as any).uni.requests).toHaveLength(2)
  })

  it('旧基础库缺少 getDeviceInfo 时回退 getSystemInfoSync 识别 devtools', () => {
    const uni = createUni('devtools')
    delete (uni as any).getDeviceInfo
    ;(globalThis as any).uni = uni
    initStats()
    expect((globalThis as any).uni.requests).toHaveLength(0)
  })

  it('错误指纹可定位本机日志，且不上传原文', async () => {
    await trackError('js', new Error('mini-error'), '/pages/review/review')
    const events = (globalThis as any).uni.requests
    const errorEvent = events.find((e: any) => e.data.name === 'bug.error')
    expect(errorEvent).toBeDefined()
    expect(JSON.stringify(errorEvent.data)).not.toContain('mini-error')
    const matches = findLocalErrorsByHash(errorEvent.data.data.errorHash)
    expect(matches).toHaveLength(1)
    expect(matches[0].message).toBe('mini-error')
    expect(getLocalErrors()).toHaveLength(1)
  })
})
