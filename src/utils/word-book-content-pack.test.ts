import { describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import {
  loadWordBookContentPack,
  parseWordBookContentPackIndex,
} from './word-book-content-pack'

describe('学习页内容包', () => {
  it('独立样例文件都能从清单加载并通过词集内容校验', async () => {
    const index = parseWordBookContentPackIndex(JSON.parse(readFileSync(resolve(process.cwd(), 'public/wordbook-packs/index.json'), 'utf8')))
    expect(index.length).toBeGreaterThan(0)

    for (const meta of index) {
      const raw = JSON.parse(readFileSync(resolve(process.cwd(), `public/wordbook-packs/${meta.file}`), 'utf8'))
      const pack = await loadWordBookContentPack(meta, async () => new Response(JSON.stringify(raw)))
      expect(pack.name).toBe(meta.name)
      expect(pack.chapters.length).toBeGreaterThan(0)
      expect(pack.chapters.flatMap(chapter => chapter.pages).length).toBeGreaterThan(0)
    }
  })

  it('清单拒绝越界文件路径', () => {
    expect(() => parseWordBookContentPackIndex([{
      id: 'roots', version: 1, name: '词根', description: '入门', file: '../secret.json',
    }])).toThrow('文件名无效')
  })
})
