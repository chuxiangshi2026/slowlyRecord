'use strict'

const ANCHOR = /for\s*\(const\s+\w+\s+in\s+wx\)\s*\w+\(\w+\)\s*&&\s*\(\w+\[\w+\]\s*=\s*wx\[\w+\]\);/g
const TARGET_VAR = /\(\s*(\w+)\[\w+\]\s*=\s*wx\[\w+\]\s*\);/

function patchVendorWxContext(code) {
  if (typeof code !== 'string' || !code) throw new Error('vendor.js 内容为空')
  if (/\.modelContext\s*=\s*wx\.modelContext/.test(code)) return code

  let count = 0
  const patched = code.replace(ANCHOR, (match) => {
    const varMatch = match.match(TARGET_VAR)
    if (!varMatch) throw new Error('无法识别 vendor wx 复制目标变量')
    count++
    return `${match}if(wx.modelContext)${varMatch[1]}.modelContext=wx.modelContext;`
  })
  if (count === 0) throw new Error('未匹配到 uni-app vendor.js 的 wx 复制锚点，拒绝静默跳过补丁')
  return patched
}

function hasVendorWxContextPatch(code) {
  return /\.modelContext\s*=\s*wx\.modelContext/.test(code)
}

module.exports = { patchVendorWxContext, hasVendorWxContextPatch }
