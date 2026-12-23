import { describe, expect, it } from 'vitest'
import { createRequire } from 'node:module'

const require = createRequire(import.meta.url)
const { patchVendorWxContext, hasVendorWxContextPatch } = require('../../scripts/lib/patch-wx-context.cjs') as {
  patchVendorWxContext: (code: string) => string
  hasVendorWxContextPatch: (code: string) => boolean
}

describe('vendor wx.modelContext 补丁', () => {
  it('向每个 wx 复制锚点后补回 modelContext 且保持幂等', () => {
    const sample = 'function Aa(){const e={};for(const n in wx)Iu(n)&&(e[n]=wx[n]);return e} function Bb(){const t={};for(const n in wx)Iu(n)&&(t[n]=wx[n]);return t}'
    const patched = patchVendorWxContext(sample)
    expect(patched).toContain('if(wx.modelContext)e.modelContext=wx.modelContext;')
    expect(patched).toContain('if(wx.modelContext)t.modelContext=wx.modelContext;')
    expect(hasVendorWxContextPatch(patched)).toBe(true)
    expect(patchVendorWxContext(patched)).toBe(patched)
  })

  it('锚点不存在时抛错，避免静默发布无补丁产物', () => {
    expect(() => patchVendorWxContext('function normal(){return {}}')).toThrow(/未匹配/)
  })
})
