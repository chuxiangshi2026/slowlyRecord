import { STATS_ENDPOINT, APP_VERSION } from '@/config'

const OPTOUT_KEY = 'sr_stats_optout'
const INSTALL_ID_KEY = 'sr_install_id'
const ERROR_LOG_KEY = 'sr_error_log'
const SESSION_ID = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`
let installId = ''

function readStorage(key: string): string {
  try {
    return uni.getStorageSync(key) || ''
  } catch {
    return ''
  }
}

export function isStatsExcluded(): boolean {
  return readStorage(OPTOUT_KEY) === '1'
}

export function setStatsExcluded(excluded: boolean): void {
  try {
    if (excluded) {
      uni.setStorageSync(OPTOUT_KEY, '1')
      uni.removeStorageSync(INSTALL_ID_KEY)
      installId = ''
    } else {
      uni.removeStorageSync(OPTOUT_KEY)
    }
  } catch { /* 存储失败不影响学习流程 */ }
}

function getInstallId(): string {
  if (installId) return installId
  try {
    installId = readStorage(INSTALL_ID_KEY)
    if (!installId) {
      installId = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`
      uni.setStorageSync(INSTALL_ID_KEY, installId)
    }
  } catch {
    installId = 'unknown'
  }
  return installId
}

function currentUrl(): string {
  try {
    const pages = getCurrentPages()
    const route = pages[pages.length - 1]?.route
    return route ? `/${route}` : '/'
  } catch {
    return '/'
  }
}

function getLandingSource(): string {
  try {
    const query = new URLSearchParams(window.location.search)
    const source = query.get('source')
    if (source) return source.slice(0, 60)
    const scene = (uni as any).getLaunchOptionsSync?.().scene
    if (scene) return `scene:${scene}`
  } catch { /* ignore */ }
  return 'direct/unknown'
}

function isDevtools(): boolean {
  try {
    const platform = (uni as any).getDeviceInfo?.().platform
      || (uni as any).getSystemInfoSync?.().platform
    return platform === 'devtools'
  } catch {
    return false
  }
}

function send(name: string, url: string, data?: Record<string, string | number>, force = false): Promise<boolean> {
  if (!force && (isStatsExcluded() || isDevtools())) return Promise.resolve(false)
  if (!STATS_ENDPOINT) return Promise.resolve(false)
  const event = {
    name,
    url: (url || '/').split(/[?#]/)[0] || '/',
    platform: 'mp-weixin',
    appVersion: APP_VERSION,
    installId: getInstallId(),
    sessionId: SESSION_ID,
    ts: Date.now(),
    ...(data && Object.keys(data).length ? { data } : {}),
  }
  return new Promise(resolve => {
    try {
      uni.request({
        url: STATS_ENDPOINT,
        method: 'POST',
        header: { 'Content-Type': 'application/json' },
        data: event,
        timeout: 8000,
        success: res => resolve(res.statusCode >= 200 && res.statusCode < 300),
        fail: () => resolve(false),
      })
    } catch {
      resolve(false)
    }
  })
}

export function initStats(): void {
  const source = getLandingSource()
  send('app.launch', currentUrl(), { source })
  send('source.landing', currentUrl(), { source, page: currentUrl() })
}

export function trackEvent(category: string, action: string, label?: string, value?: number): void {
  const data: Record<string, string | number> = {}
  if (label !== undefined) data.label = label
  if (value !== undefined) data.value = value
  send(`${category}.${action}`, currentUrl(), Object.keys(data).length ? data : undefined)
}

function fingerprint(message: string): string {
  let h = 5381
  for (let i = 0; i < message.length; i++) h = ((h << 5) + h + message.charCodeAt(i)) >>> 0
  return h.toString(16)
}

export interface LocalErrorEntry {
  ts: number
  source: string
  message: string
  page: string
  errorHash: string
}

export function getLocalErrors(): LocalErrorEntry[] {
  try {
    const raw = readStorage(ERROR_LOG_KEY)
    return raw ? JSON.parse(raw) : []
  } catch {
    return []
  }
}

export function findLocalErrorsByHash(errorHash: string): LocalErrorEntry[] {
  return getLocalErrors().filter(entry => entry.errorHash === errorHash)
}

export async function trackError(source: 'js' | 'promise' | 'vue', error: unknown, pageUrl?: string): Promise<void> {
  const message = String(error instanceof Error ? error.message : error || 'unknown').split(/[\n{]/)[0].slice(0, 200)
  const errorHash = fingerprint(message)
  const entry: LocalErrorEntry = { ts: Date.now(), source, message, page: pageUrl || currentUrl(), errorHash }
  try {
    const list = [entry, ...getLocalErrors()].slice(0, 50)
    uni.setStorageSync(ERROR_LOG_KEY, JSON.stringify(list))
  } catch { /* ignore */ }
  send('bug.error', entry.page, {
    source,
    errorHash,
    errorName: error instanceof Error ? error.name : typeof error,
  })
}
