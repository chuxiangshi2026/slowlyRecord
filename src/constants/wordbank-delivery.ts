/**
 * 词库本地/远程交付单一配置（阶段 0，计划 §3.3）。
 * TS、构建脚本与测试共用 src/constants/wordbank-delivery.json，
 * 本地层判断统一经此模块，不再散落硬编码白名单。
 */
import rawDelivery from './wordbank-delivery.json'
import remoteCatalogJson from './remote-content-catalog.json'

export interface WordbankDeliveryItem {
  /** 非商店构建是否随包本地打包（L0） */
  bundled: boolean
  /** 商店构建是否随包本地打包（含无独立 JSON 的合成 roots） */
  storeBundled: boolean
  /** 商店是否放行该 L1 远程条目的主动下载（仅 storeRemoteEnabled=true 时生效） */
  storeRemoteApproved?: boolean
  category: string
}

export interface WordbankDeliveryConfig {
  storeRemoteEnabled: boolean
  wordbanks: Record<string, WordbankDeliveryItem>
}

export const WORDBANK_DELIVERY = rawDelivery as WordbankDeliveryConfig
export const STORE_REMOTE_ENABLED: boolean = WORDBANK_DELIVERY.storeRemoteEnabled

export function getWordbankDelivery(id: string): WordbankDeliveryItem | undefined {
  return WORDBANK_DELIVERY.wordbanks[id]
}

/** id 是否在指定构建的本地层（bundled / storeBundled） */
export function isBundledWordbank(id: string, forStore: boolean): boolean {
  const cfg = getWordbankDelivery(id)
  return forStore ? Boolean(cfg?.storeBundled) : Boolean(cfg?.bundled)
}

/** id 是否为商店本地层（含无独立 JSON 的合成 roots） */
export function isStoreBundledWordbank(id: string): boolean {
  return Boolean(getWordbankDelivery(id)?.storeBundled)
}

/** id 是否为需要按需下载的 L1 远程条目 */
export function isRemoteWordbank(id: string, forStore: boolean): boolean {
  const cfg = getWordbankDelivery(id)
  if (!cfg) return false
  if (forStore) return STORE_REMOTE_ENABLED && cfg.storeRemoteApproved === true && !cfg.storeBundled
  return !cfg.bundled
}

/** 远程目录中是否已有该 id 的 wordbank 条目（未发布 L1 不展示，避免点击必报错的坏卡片） */
export function hasPublishedRemoteWordbank(id: string): boolean {
  const items = (remoteCatalogJson as { items?: Array<{ id?: string; kind?: string }> }).items
  return Array.isArray(items) && items.some((it) => it.id === id && it.kind === 'wordbank')
}

/**
 * 指定构建展示目录应包含的 id：
 * - 非商店：bundled:true 本地可离线导入，或远程目录已发布（kind=wordbank）的 L1
 * - 商店：storeBundled，或 storeRemoteEnabled 且 storeRemoteApproved 且目录已发布
 */
export function visibleWordbankIds(forStore: boolean): string[] {
  return Object.entries(WORDBANK_DELIVERY.wordbanks)
    .filter(([id, cfg]) => forStore
      ? (cfg.storeBundled === true || (STORE_REMOTE_ENABLED && cfg.storeRemoteApproved === true && hasPublishedRemoteWordbank(id)))
      : (cfg.bundled === true || hasPublishedRemoteWordbank(id)))
    .map(([id]) => id)
}
