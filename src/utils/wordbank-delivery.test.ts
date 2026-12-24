import { describe, it, expect } from 'vitest'
import { createRequire } from 'node:module'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import {
  WORDBANK_DELIVERY,
  STORE_REMOTE_ENABLED,
  isBundledWordbank,
  isStoreBundledWordbank,
  isRemoteWordbank,
  hasPublishedRemoteWordbank,
  visibleWordbankIds,
} from '@/constants/wordbank-delivery'

const require = createRequire(import.meta.url)
const ROOT = path.resolve(__dirname, '..', '..')
const { pruneBundledWordbanks } = require('../../scripts/prune-bundled-wordbanks.cjs')

describe('词库交付单一配置与裁剪插件', () => {
  it('阶段 0/1 不变量：storeRemoteEnabled=false，保留原 32 项并新增 3 个场景库，叠加 L1 远程注册（共 100 id：38 本地 + 62 L1 远程已发布）', () => {
    expect(STORE_REMOTE_ENABLED).toBe(false)
    expect(Object.keys(WORDBANK_DELIVERY.wordbanks)).toHaveLength(100)
    const storeBundledIds = Object.entries(WORDBANK_DELIVERY.wordbanks)
      .filter(([, c]) => c.storeBundled).map(([id]) => id)
    expect(storeBundledIds).toHaveLength(35)
    expect(storeBundledIds).toEqual(expect.arrayContaining([
      'travel-scenarios', 'medical-scenarios', 'workplace-communication',
    ]))
    expect(storeBundledIds).not.toContain('emergency-help')
    // 非商店可见 = bundled:true 38 项 + 已实测发布目录的 62 个 L1（全部 L1 均已发布）
    expect(visibleWordbankIds(false)).toHaveLength(100)
    const bundledIds = Object.entries(WORDBANK_DELIVERY.wordbanks).filter(([, c]) => c.bundled).map(([id]) => id)
    expect(bundledIds).toHaveLength(38)
    expect(visibleWordbankIds(false)).toContain('rental-daily')
    expect(visibleWordbankIds(false)).toContain('campus-study')
    expect(visibleWordbankIds(true)).toHaveLength(35)
    expect(isBundledWordbank('cet4', true)).toBe(true)
    expect(isBundledWordbank('shopping', true)).toBe(false)
    expect(isBundledWordbank('shopping', false)).toBe(true)
    expect(isStoreBundledWordbank('roots')).toBe(true)
    expect(isRemoteWordbank('cet4', false)).toBe(false)
    // 新场景库交付配置
    expect(WORDBANK_DELIVERY.wordbanks['travel-scenarios']).toEqual({ bundled: true, storeBundled: true, category: 'scene' })
    expect(WORDBANK_DELIVERY.wordbanks['emergency-help']).toEqual({ bundled: true, storeBundled: false, category: 'scene' })
    expect(WORDBANK_DELIVERY.wordbanks['rental-daily']).toEqual({ bundled: false, storeBundled: false, storeRemoteApproved: false, category: 'scene' })
    expect(WORDBANK_DELIVERY.wordbanks['campus-study']).toEqual({ bundled: false, storeBundled: false, storeRemoteApproved: false, category: 'scene' })
    expect(isBundledWordbank('rental-daily', false)).toBe(false)
    expect(hasPublishedRemoteWordbank('rental-daily')).toBe(true)
  })

  it('L1 远程词库（28 存量 + 34 新增/扩充）全部已发布：storeBundled 不变、目录条目校验通过', () => {
    const stockIds = [
      'bec', 'sat', 'gre', 'toefl', 'kaogong', 'zsb', 'level8', 'ielts-topics', 'toefl-academic',
      'gmat', 'level4', 'ru-a2', 'jlpt-n4', 'jlpt-n3', 'fr-a2', 'ja-common-phrases', 'ru-common-phrases',
      'ja-collocations', 'ja-sentences', 'ru-collocations', 'es-common-phrases', 'es-collocations',
      'es-a2', 'es-sentences', 'fr-collocations', 'fr-common-phrases', 'ru-sentences', 'fr-sentences',
    ]
    const newIds = [
      'phrasal-verbs-plus', 'collocations-plus', 'idioms-plus', 'common-phrases-plus',
      'shopping-plus', 'transport-plus', 'dining-plus', 'ielts-topics-plus', 'toefl-academic-plus',
      'jlpt-n2', 'es-b1', 'ru-b1', 'fr-b1', 'en-cefr-a1', 'en-cefr-a2', 'en-cefr-b1',
      'kaogong-plus', 'zsb-plus', 'rental-daily', 'campus-study', 'banking-payment', 'social-smalltalk',
      'es-common-phrases-plus', 'es-collocations-plus', 'es-sentences-plus',
      'fr-common-phrases-plus', 'fr-collocations-plus', 'fr-sentences-plus',
      'ja-common-phrases-plus', 'ja-collocations-plus', 'ja-sentences-plus',
      'ru-common-phrases-plus', 'ru-collocations-plus', 'ru-sentences-plus',
    ]
    const storeBundledTrue = new Set([
      'bec', 'es-a2', 'fr-a2', 'gmat', 'gre', 'ielts-topics', 'jlpt-n3', 'jlpt-n4',
      'kaogong', 'level4', 'level8', 'ru-a2', 'sat', 'toefl', 'toefl-academic', 'zsb',
    ])
    for (const id of stockIds) {
      expect(WORDBANK_DELIVERY.wordbanks[id].bundled).toBe(false)
      // 商店层 storeBundled 保持原值：16 个原商店基线库仍随商店包，12 个多语言短语库本就不进商店
      expect(WORDBANK_DELIVERY.wordbanks[id].storeBundled).toBe(storeBundledTrue.has(id))
      expect(isBundledWordbank(id, false)).toBe(false)
      expect(isRemoteWordbank(id, false)).toBe(true)
      expect(hasPublishedRemoteWordbank(id)).toBe(true)
    }
    for (const id of newIds) {
      expect(WORDBANK_DELIVERY.wordbanks[id], id).toMatchObject({ bundled: false, storeBundled: false })
      expect(isRemoteWordbank(id, false), id).toBe(true)
      expect(hasPublishedRemoteWordbank(id), id).toBe(true)
    }
    expect(visibleWordbankIds(false)).toEqual(expect.arrayContaining([...stockIds, ...newIds]))
    const catalog = JSON.parse(fs.readFileSync(path.join(ROOT, 'src/constants/remote-content-catalog.json'), 'utf8'))
    expect(catalog.items).toHaveLength(62)
    const catalogIds = catalog.items.map((item: { id: string }) => item.id)
    const l1Ids = Object.entries(WORDBANK_DELIVERY.wordbanks)
      .filter(([, c]) => c.bundled === false).map(([id]) => id)
    expect([...catalogIds].sort()).toEqual([...l1Ids].sort())
    for (const item of catalog.items) {
      const isStock = stockIds.includes(item.id)
      expect(newIds.includes(item.id) || isStock, item.id).toBe(true)
      if (isStock) {
        expect(item.file).toBe(`public/wordbanks/${item.id}.json`)
      } else {
        expect(item.file).toMatch(/^content-remote\/wordbanks\/[a-z0-9-]+\.json$/)
        // `-plus` 扩充库部分复用底本文件名（kaogong-plus/zsb-plus 等独立成文件），两者都允许
        const allowedFiles = [
          `content-remote/wordbanks/${item.id}.json`,
          `content-remote/wordbanks/${item.id.replace(/-plus$/, '')}.json`,
        ]
        expect(allowedFiles, item.id).toContain(item.file)
      }
      expect(item.dataCommit).toMatch(/^[0-9a-f]{40}$/)
      // 新增/扩充文件在旧数据 commit 时尚不存在，不得沿用存量目录的旧 commit
      if (!isStock) expect(item.dataCommit).not.toBe('211ee3fb09948ad3536fc954e86d966856f07279')
      expect(item.sha256).toMatch(/^[0-9a-f]{64}$/)
      expect(item.bytes).toBeGreaterThan(0)
      expect(item.wordCount).toBeGreaterThan(0)
      expect(item.storeRemoteApproved).toBe(false)
    }
    // 两端目录副本逐字节一致
    expect(fs.readFileSync(path.join(ROOT, 'mobile/src/data/remote-content-catalog.json'))
      .equals(fs.readFileSync(path.join(ROOT, 'src/constants/remote-content-catalog.json')))).toBe(true)
  })

  it('裁剪插件只删非 bundled:true 产物文件，绝不碰 public/ 源文件', () => {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'sr-prune-'))
    try {
      const out = path.join(tmp, 'dist')
      fs.mkdirSync(path.join(out, 'wordbanks'), { recursive: true })
      for (const f of ['cet4.json', 'shopping.json']) {
        fs.writeFileSync(path.join(out, 'wordbanks', f), '[]')
      }
      const plugin = pruneBundledWordbanks()
      plugin.configResolved({ root: tmp, build: { outDir: 'dist' } })
      plugin.closeBundle()
      expect(fs.readdirSync(path.join(out, 'wordbanks')).sort()).toEqual(['cet4.json', 'shopping.json'])
      // 模拟阶段 2 切换 L0：用临时 delivery 配置，不碰真实配置
      const cfgPath = path.join(tmp, 'delivery.json')
      fs.writeFileSync(cfgPath, JSON.stringify({
        storeRemoteEnabled: false,
        wordbanks: {
          cet4: { bundled: true, storeBundled: true, category: 'exam' },
          shopping: { bundled: false, storeBundled: false, category: 'life' },
        },
      }))
      const prev = process.env.SR_DELIVERY_CONFIG
      process.env.SR_DELIVERY_CONFIG = cfgPath
      try {
        plugin.closeBundle()
        expect(fs.readdirSync(path.join(out, 'wordbanks'))).toEqual(['cet4.json'])
        expect(fs.existsSync(path.join(ROOT, 'public/wordbanks/shopping.json'))).toBe(true)
      } finally {
        if (prev === undefined) delete process.env.SR_DELIVERY_CONFIG
        else process.env.SR_DELIVERY_CONFIG = prev
      }
    } finally {
      fs.rmSync(tmp, { recursive: true, force: true })
    }
  })
})
