#!/usr/bin/env node
/**
 * 非商店构建产物词库裁剪插件（阶段 1，计划 §3.3）。
 * 以 Vite closeBundle 插件形式挂载到 vite.config.ts / vite.config.web.ts / vite.config.electron.ts：
 * 按 src/constants/wordbank-delivery.json 的 bundled 从各构建产物 wordbanks/ 删除非 L0 文件，
 * 绝不删 public/ 源文件（保护旧 commit 与旧小程序 @master 链接）。
 * 商店构建（VITE_STORE_BUILD=true）跳过，交由 strip-store-forbidden.cjs 按 storeBundled 处理。
 */
const fs = require('node:fs')
const path = require('node:path')
const { ROOT } = require('./store-forbidden-lib.cjs')

function pruneBundledWordbanks() {
  let outDir = ''
  return {
    name: 'prune-bundled-wordbanks',
    apply: 'build',
    configResolved(config) {
      outDir = path.resolve(config.root, config.build.outDir)
    },
    closeBundle() {
      if (process.env.VITE_STORE_BUILD === 'true') return
      const deliveryPath = process.env.SR_DELIVERY_CONFIG
        ? path.resolve(process.env.SR_DELIVERY_CONFIG)
        : path.join(ROOT, 'src', 'constants', 'wordbank-delivery.json')
      const delivery = JSON.parse(fs.readFileSync(deliveryPath, 'utf8'))
      const dir = path.join(outDir, 'wordbanks')
      if (!fs.existsSync(dir)) return
      let removed = 0
      for (const f of fs.readdirSync(dir)) {
        if (!f.endsWith('.json')) continue
        const id = f.replace(/\.json$/, '')
        if (delivery.wordbanks[id]?.bundled !== true) {
          fs.unlinkSync(path.join(dir, f))
          removed++
        }
      }
      console.log(`[prune-bundled] 已从 ${path.relative(ROOT, outDir)}/wordbanks 删除 ${removed} 个非 L0 词库（public/ 源文件保留）`)
    },
  }
}

module.exports = { pruneBundledWordbanks }
