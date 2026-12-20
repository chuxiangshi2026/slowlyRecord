/**
 * 复习提醒（一次性订阅消息）辅助模块
 *
 * 背景：微信工具类小程序只有「一次性订阅消息」——用户每授权一次，
 * 服务端只能推送一条提醒，无法做到"每天自动提醒"（长期订阅仅政务/医疗等类目开放）。
 * 因此提醒主战场是首页今日待办，本模块只是加分项：在用户主动点击时拉起授权，
 * 把授权结果保存在本地，并把 wx.login 的 code 上报给云函数（scripts/scf/remind）
 * 换取 openid、累计可推送额度；云函数每日定时按额度推送一条。
 *
 * 模板 ID 使用已选用的公共模板「每日记录提醒」；本地仍保留可覆盖的读写函数（旧数据兼容）。
 * 服务端地址默认指向已部署的云函数 URL，可用构建环境变量 VITE_REMIND_ENDPOINT 覆盖。
 */

/** 已选用的订阅消息模板：每日记录提醒（thing1/thing2/date3/thing4） */
export const DEFAULT_SUBSCRIBE_TEMPLATE_ID = 'rnWYp2ZQWcYFFBCJN0hOVGGMJsYKL4NPJUnABR8_2qg'

/** 本地存储键：订阅消息模板 ID 覆盖（一般不再使用，保留兼容） */
export const SUBSCRIBE_TEMPLATE_ID_KEY = 'review_remind_template_id'

/** 本地存储键：复习提醒授权记录 */
export const SUBSCRIBE_STORAGE_KEY = 'review_remind_subscribe'

/** 云函数地址：环境变量覆盖优先，默认用已部署的 remind HTTP 函数 URL */
export const DEFAULT_REMIND_ENDPOINT = 'https://1258475269-gp6siq1r77.ap-guangzhou.tencentscf.com'

export const REMIND_ENDPOINT = (() => {
  const value = (import.meta as any)?.env?.VITE_REMIND_ENDPOINT
  const trimmed = typeof value === 'string' ? value.trim() : ''
  return trimmed || DEFAULT_REMIND_ENDPOINT
})()

/** 读取模板 ID：本地覆盖优先，未配置时用内置模板 */
export function getSubscribeTemplateId(): string {
  try {
    const raw = uni.getStorageSync(SUBSCRIBE_TEMPLATE_ID_KEY)
    if (typeof raw === 'string' && raw.trim()) return raw.trim()
  } catch {
    // ignore
  }
  return DEFAULT_SUBSCRIBE_TEMPLATE_ID
}

/** 保存本地模板 ID 覆盖（传空串清除覆盖） */
export function setSubscribeTemplateId(id: string): void {
  const trimmed = id.trim()
  if (!trimmed) uni.removeStorageSync(SUBSCRIBE_TEMPLATE_ID_KEY)
  else uni.setStorageSync(SUBSCRIBE_TEMPLATE_ID_KEY, trimmed)
}

/** 授权结果：accept 接受 / reject 拒绝 / ban 被微信封禁订阅能力 / expired 授权已过期 / unknown 结果未知 */
export type SubscribeStatus = 'accept' | 'reject' | 'ban' | 'expired' | 'unknown'

/** 授权记录：累计成功次数、最近一次结果与时间（一次 accept 对应服务端可推送的一条消息额度） */
export interface SubscribeRecord {
  times: number
  lastTime: number
  lastStatus: SubscribeStatus | ''
  rejectTimes: number
}

/** 读取本地授权记录，无记录或数据损坏时返回空记录 */
export function getSubscribeRecord(): SubscribeRecord {
  const empty: SubscribeRecord = { times: 0, lastTime: 0, lastStatus: '', rejectTimes: 0 }
  try {
    const raw = uni.getStorageSync(SUBSCRIBE_STORAGE_KEY)
    if (!raw) return { ...empty }
    const parsed = typeof raw === 'string' ? JSON.parse(raw) : raw
    if (parsed && typeof parsed.times === 'number' && typeof parsed.lastTime === 'number') {
      return {
        times: parsed.times,
        lastTime: parsed.lastTime,
        lastStatus: parsed.lastStatus ?? '',
        rejectTimes: typeof parsed.rejectTimes === 'number' ? parsed.rejectTimes : 0,
      }
    }
    return { ...empty }
  } catch {
    return { ...empty }
  }
}

/** 记录一次授权结果：accept 累计可推送额度，reject 累计拒绝次数，其余只更新最近状态 */
import { trackEvent } from '@/utils/stats'

export function recordSubscribeOutcome(status: SubscribeStatus, now: number = Date.now()): SubscribeRecord {
  trackEvent('reminder', 'subscribe', status)
  const record = getSubscribeRecord()
  const next: SubscribeRecord = {
    times: status === 'accept' ? record.times + 1 : record.times,
    lastTime: now,
    lastStatus: status,
    rejectTimes: status === 'reject' ? record.rejectTimes + 1 : record.rejectTimes,
  }
  uni.setStorageSync(SUBSCRIBE_STORAGE_KEY, JSON.stringify(next))
  return next
}

/** 清空本地授权记录 */
export function clearSubscribeRecord(): void {
  uni.removeStorageSync(SUBSCRIBE_STORAGE_KEY)
}

/** 解析 requestSubscribeMessage 回调中模板 ID 对应的结果（结果以模板 ID 为键） */
export function parseSubscribeResult(res: Record<string, unknown>, templateId: string): SubscribeStatus {
  const r = res?.[templateId]
  return r === 'accept' || r === 'reject' || r === 'ban' || r === 'expired' ? r : 'unknown'
}

/** 能力检测：仅微信小程序提供 requestSubscribeMessage，抖音/App/H5 端不支持 */
export function isSubscribeMessageSupported(): boolean {
  try {
    // 注意必须用裸 uni 标识符：uni-app 小程序构建会把 uni 映射到运行时 API 代理，
    // globalThis.uni 在小程序里不存在，会误判为平台不支持
    return typeof uni !== 'undefined' && typeof (uni as any).requestSubscribeMessage === 'function'
  } catch {
    return false
  }
}

/**
 * 把本次订阅授权同步到云函数：wx.login 取 code → 云函数换 openid 并累计额度。
 * 未配置服务地址、非微信小程序、网络失败均返回 false。
 */
export function syncSubscribeToServer(): Promise<boolean> {
  if (!REMIND_ENDPOINT) return Promise.resolve(false)
  const uniApi = typeof uni !== 'undefined' ? (uni as any) : null
  if (!uniApi || typeof uniApi.login !== 'function' || typeof uniApi.request !== 'function') {
    return Promise.resolve(false)
  }
  return new Promise((resolve) => {
    uniApi.login({
      provider: 'weixin',
      success: (loginRes: any) => {
        const code = loginRes && typeof loginRes.code === 'string' ? loginRes.code : ''
        if (!code) {
          resolve(false)
          return
        }
        uniApi.request({
          url: REMIND_ENDPOINT,
          method: 'POST',
          header: { 'Content-Type': 'application/json' },
          data: { code },
          timeout: 8000,
          success: (res: any) => {
            resolve(res && res.statusCode >= 200 && res.statusCode < 300 && res.data && res.data.ok === true)
          },
          fail: () => resolve(false),
        })
      },
      fail: () => resolve(false),
    })
  })
}
