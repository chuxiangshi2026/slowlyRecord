import { parseWordBookShareData } from './word-book-share'
import type { WordBookShareBook } from './word-book-share'

export interface WordBookContentPackMeta {
  id: string
  version: number
  name: string
  description: string
  file: string
}

type Fetcher = (url: string) => Promise<Response>

const PACK_PATH = `${import.meta.env.BASE_URL}wordbook-packs/`
const SAFE_FILE = /^[a-z0-9][a-z0-9-]*\.json$/
const SAFE_ID = /^[a-z0-9][a-z0-9-]*$/

function cleanText(value: unknown, field: string): string {
  const text = String(value ?? '').trim()
  if (!text) throw new Error(`内容包${field}不能为空`)
  return text
}

export function parseWordBookContentPackIndex(raw: unknown): WordBookContentPackMeta[] {
  if (!Array.isArray(raw)) throw new Error('内容包清单格式无效')
  return raw.map(item => {
    const file = cleanText(item?.file, '文件名')
    if (!SAFE_FILE.test(file)) throw new Error('内容包文件名无效')
    const id = cleanText(item?.id, 'ID')
    if (!SAFE_ID.test(id)) throw new Error('内容包 ID 无效')
    const version = Number(item?.version)
    if (!Number.isInteger(version) || version < 1) throw new Error('内容包版本无效')
    return {
      id,
      version,
      name: cleanText(item?.name, '名称'),
      description: cleanText(item?.description, '简介'),
      file,
    }
  })
}

async function fetchJson(url: string, fetcher: Fetcher): Promise<unknown> {
  const response = await fetcher(url)
  if (!response.ok) throw new Error(`内容包读取失败（${response.status}）`)
  return response.json()
}

export async function listWordBookContentPacks(
  fetcher: Fetcher = url => fetch(url),
): Promise<WordBookContentPackMeta[]> {
  return parseWordBookContentPackIndex(await fetchJson(`${PACK_PATH}index.json`, fetcher))
}

export async function loadWordBookContentPack(
  meta: WordBookContentPackMeta,
  fetcher: Fetcher = url => fetch(url),
): Promise<WordBookShareBook> {
  if (!SAFE_FILE.test(meta.file)) throw new Error('内容包文件名无效')
  return parseWordBookShareData(await fetchJson(`${PACK_PATH}${meta.file}`, fetcher))
}
