/**
 * 功能页快捷入口注册表单测
 * 覆盖：默认回退、用户选择持久化、旧 addword 兼容映射、失效 id 过滤、模块可见性过滤
 */
import { describe, it, expect, beforeEach, afterEach } from 'vitest'
import {
  QUICK_ENTRIES,
  DEFAULT_QUICK_ENTRY_IDS,
  loadQuickEntryIds,
  loadQuickEntries,
  mergeQuickEntryIds,
  saveQuickEntryIds,
} from '@/utils/home-quick-entries'

let stored: Record<string, unknown> = {}

beforeEach(() => {
  stored = {}
  ;(globalThis as any).uni = {
    getStorageSync: (key: string) => (key in stored ? stored[key] : ''),
    setStorageSync: (key: string, value: unknown) => { stored[key] = value },
  }
})

afterEach(() => {
  delete (globalThis as any).uni
})

describe('loadQuickEntryIds', () => {
  it('从未设置过时回退默认 8 项', () => {
    expect(DEFAULT_QUICK_ENTRY_IDS).toEqual(['dictation', 'translate', 'text', 'number', 'phonetic', 'phonics', 'letter', 'add-content'])
    expect(loadQuickEntryIds()).toEqual(DEFAULT_QUICK_ENTRY_IDS)
  })

  it('读取用户已保存的选择', () => {
    stored['home-quick-entries'] = ['speak', 'focus']
    expect(loadQuickEntryIds()).toEqual(['speak', 'focus'])
  })

  it('旧存储中的 addword 归一为 add-content', () => {
    stored['home-quick-entries'] = ['speak', 'addword']
    expect(loadQuickEntryIds()).toEqual(['speak', 'add-content'])
  })

  it('空数组选择被尊重（不回退默认）', () => {
    stored['home-quick-entries'] = []
    expect(loadQuickEntryIds()).toEqual([])
  })

  it('失效 id 自动过滤（存储层不按临时模块隐藏删选择）', () => {
    stored['home-quick-entries'] = ['speak', 'removed-entry', 123, 'focus']
    expect(loadQuickEntryIds()).toEqual(['speak', 'focus'])

    stored['sr-module-visibility'] = { text: false }
    stored['home-quick-entries'] = ['text', 'focus']
    expect(loadQuickEntryIds()).toEqual(['text', 'focus'])
  })

  it('存储数据损坏（非数组）或读取抛错回退默认', () => {
    stored['home-quick-entries'] = 'oops'
    expect(loadQuickEntryIds()).toEqual(DEFAULT_QUICK_ENTRY_IDS)

    ;(globalThis as any).uni.getStorageSync = () => { throw new Error('storage broken') }
    expect(loadQuickEntryIds()).toEqual(DEFAULT_QUICK_ENTRY_IDS)
  })
})

describe('saveQuickEntryIds 与 loadQuickEntries', () => {
  it('保存后可读回', () => {
    saveQuickEntryIds(['speak', 'add-content'])
    expect(loadQuickEntryIds()).toEqual(['speak', 'add-content'])
  })

  it('loadQuickEntries 保持传入 id 顺序并跳过不存在的条目', () => {
    const list = loadQuickEntries(['translate', 'missing-id', 'dictation', 'add-content'])
    expect(list.map((entry) => entry.id)).toEqual(['translate', 'dictation', 'add-content'])
    expect(list[0]).toMatchObject({ text: '翻译取词', url: '/subPackages/pages-tools/translate/translate' })
  })

  it('loadQuickEntries 不传参时读取存储，且过滤已关闭模块的条目', () => {
    saveQuickEntryIds(['text', 'dictation'])
    expect(loadQuickEntries().map((entry) => entry.id)).toEqual(['text', 'dictation'])

    stored['sr-module-visibility'] = { text: false }
    expect(loadQuickEntries().map((entry) => entry.id)).toEqual(['dictation'])
    expect(loadQuickEntryIds()).toEqual(['text', 'dictation'])
  })

  it('mergeQuickEntryIds 合并可见编辑顺序与隐藏已选项，过滤非法项并去重', () => {
    expect(mergeQuickEntryIds(['focus', 'dictation', 'missing'], ['text', 'number', 'dictation', 'bad']))
      .toEqual(['focus', 'dictation', 'text', 'number'])
    expect(mergeQuickEntryIds([], [])).toEqual([])
  })
})

describe('注册表完整性', () => {
  it('QUICK_ENTRIES 覆盖全部注册功能（含 add-content），id 不重复且默认项存在', () => {
    const ids = QUICK_ENTRIES.map((e) => e.id)
    expect(new Set(ids).size).toBe(ids.length)
    expect(ids).toContain('add-content')
    expect(ids).not.toContain('addword')
    expect(ids.length).toBeGreaterThan(18)
    for (const id of DEFAULT_QUICK_ENTRY_IDS) {
      expect(ids).toContain(id)
    }
    expect(QUICK_ENTRIES.find(e => e.id === 'physics-lab')?.url).toBe('/subPackages/pages-knowledge/physics-lab')
  })
})
