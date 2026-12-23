import { isModuleEnabled } from './module-visibility'

export const TAB_ROUTES = ['pages/index/index', 'pages/features/features', 'pages/profile/profile'] as const

export interface OpenPageOptions {
  replace?: boolean
  reuseStack?: boolean
}

export type QueryParams = Record<string, string | number | boolean | undefined>

const cleanPath = (url: string): string => url.split('?')[0].replace(/^\//, '')

function buildQuery(query?: QueryParams): string {
  if (!query) return ''
  const pairs = Object.entries(query)
    .filter(([, value]) => value !== undefined)
    .map(([key, value]) => `${encodeURIComponent(key)}=${encodeURIComponent(String(value))}`)
  return pairs.length ? `?${pairs.join('&')}` : ''
}

function currentStack(): Array<{ route?: string }> {
  try {
    const pages = typeof getCurrentPages === 'function' ? getCurrentPages() : []
    return Array.isArray(pages) ? pages : []
  } catch {
    return []
  }
}

function callApi(method: 'navigateTo' | 'redirectTo' | 'switchTab' | 'navigateBack', args: Record<string, unknown>): Promise<void> {
  return new Promise((resolve, reject) => {
    const payload = {
      ...args,
      success: () => resolve(),
      fail: (err: unknown) => reject(err),
    }
    try {
      const result = (uni as any)[method](payload)
      if (result && typeof result.then === 'function') result.then(() => resolve(), reject)
    } catch (err) {
      reject(err)
    }
  })
}

async function redirectWithFallback(url: string, replace: boolean): Promise<void> {
  const stack = currentStack()
  const useReplace = replace && stack.length > 1
  if (useReplace) {
    try {
      await callApi('redirectTo', { url })
      return
    } catch { /* 回退 navigateTo */ }
  }
  try {
    await callApi('navigateTo', { url })
  } catch {
    try {
      await callApi('redirectTo', { url })
    } catch {
      await callApi('switchTab', { url: '/pages/index/index' })
    }
  }
}

export async function openPage(url: string, options: OpenPageOptions = {}): Promise<void> {
  const path = cleanPath(url)
  const fullUrl = url.startsWith('/') ? url : `/${url}`
  if ((TAB_ROUTES as readonly string[]).includes(path)) {
    await callApi('switchTab', { url: `/${path}` })
    return
  }

  if (options.replace) {
    await redirectWithFallback(fullUrl, true)
    return
  }

  const stack = currentStack()
  const hasQuery = url.includes('?')
  if (options.reuseStack !== false && !hasQuery) {
    let found = -1
    for (let i = stack.length - 1; i >= 0; i--) {
      if (cleanPath(stack[i].route || '') === path) {
        found = i
        break
      }
    }
    if (found === stack.length - 1 && found >= 0) return
    if (found >= 0) {
      await callApi('navigateBack', { delta: stack.length - 1 - found })
      return
    }
  }

  await redirectWithFallback(fullUrl, Boolean(hasQuery))
}

export function goTab(path: string): Promise<void> {
  return callApi('switchTab', { url: path.startsWith('/') ? path : `/${cleanPath(path)}` })
}

export function goFeatures(): Promise<void> {
  return goTab('/pages/features/features')
}

export function openAddContentMenu(): void {
  const items = [
    { label: '添加单词', url: '/subPackages/pages-tools/add-word/add-word', enabled: true },
    { label: '添加文章或诗词', url: '/subPackages/pages-memory/text-memory/import', enabled: isModuleEnabled('text') },
    { label: '添加数字条目', url: '/subPackages/pages-memory/number-memory/entry-edit', enabled: isModuleEnabled('number') },
    { label: '新建记忆宫殿', url: '/subPackages/pages-memory/memory-palace/edit', enabled: isModuleEnabled('palace') },
    { label: '新建词集学习页', url: '/subPackages/pages-memory/word-book/edit', enabled: isModuleEnabled('wordbook') },
  ].filter((item) => item.enabled)

  uni.showActionSheet({
    itemList: items.map((item) => item.label),
    success: (res) => {
      const item = items[res.tapIndex]
      if (item) void openPage(item.url)
    },
  })
}

export function goWords(query?: QueryParams): Promise<void> {
  return openPage(`/pages/words/words${buildQuery(query)}`)
}

export function goReview(): Promise<void> {
  return openPage('/pages/review/review')
}

export async function backToWords(): Promise<void> {
  const stack = currentStack()
  for (let i = stack.length - 2; i >= 0; i--) {
    if (cleanPath(stack[i].route || '') === 'pages/words/words') {
      await callApi('navigateBack', { delta: stack.length - 1 - i })
      return
    }
  }
  await redirectWithFallback('/pages/words/words', true)
}
