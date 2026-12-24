/**
 * 零依赖 URL 查询串工具。
 * 微信小程序 JSCore 逻辑层没有全局 URLSearchParams，直接使用会抛 ReferenceError（包在 try/catch 里会静默失败）。
 */

function safeDecode(s: string): string {
  const plus = s.replace(/\+/g, ' ')
  try {
    return decodeURIComponent(plus)
  } catch {
    return plus
  }
}

/** 读取查询参数（语义与 URLSearchParams.get 一致：参数不存在返回 null，空值返回 ''，自动 decode） */
export function getUrlQueryParam(urlOrQuery: string, name: string): string | null {
  if (!urlOrQuery) return null
  const qIndex = urlOrQuery.indexOf('?')
  const rawQuery = qIndex >= 0 ? urlOrQuery.slice(qIndex + 1) : urlOrQuery
  const hashIndex = rawQuery.indexOf('#')
  const query = hashIndex >= 0 ? rawQuery.slice(0, hashIndex) : rawQuery
  const pairs = query.split('&')
  for (const pair of pairs) {
    if (!pair) continue
    const eq = pair.indexOf('=')
    const rawKey = eq >= 0 ? pair.slice(0, eq) : pair
    if (safeDecode(rawKey) !== name) continue
    return safeDecode(eq >= 0 ? pair.slice(eq + 1) : '')
  }
  return null
}

/** 拼接查询串（encodeURIComponent 编码，空格编码为 %20） */
export function toQueryString(params: Record<string, string>): string {
  return Object.keys(params)
    .map(k => `${encodeURIComponent(k)}=${encodeURIComponent(params[k])}`)
    .join('&')
}
