import { describe, expect, it } from 'vitest'
import { FEATURE_GROUPS, FEATURE_REGISTRY, findFeatureByName, getVisibleFeatures } from './feature-registry'

describe('feature-registry', () => {
  it('id 唯一、分组完整，功能开关只影响指定入口', () => {
    const ids = FEATURE_REGISTRY.map((item) => item.id)
    expect(new Set(ids).size).toBe(ids.length)
    const off = getVisibleFeatures({ wordbook: false, quiz: false, physics: false })
    expect(off.some((item) => item.id === 'wordbook')).toBe(false)
    expect(off.some((item) => item.id === 'quiz')).toBe(false)
    expect(off.some((item) => item.id === 'physics-lab')).toBe(false)
    expect(off.some((item) => item.id === 'text')).toBe(true)
  })

  it('核心入口路由无重复且支持按名称与别名查找', () => {
    const paths = FEATURE_REGISTRY.map((item) => item.path)
    expect(new Set(paths).size).toBe(paths.length)
    expect(findFeatureByName('本地学习工具')?.id).toBe('assistant')
    expect(findFeatureByName('科学大冒险')?.id).toBe('physics-lab')
    expect(findFeatureByName('电路大冒险')?.id).toBe('physics-lab')
    expect(findFeatureByName('电路闯关')?.id).toBe('physics-lab')
  })

  it('普通功能目录均为非 tab 目标，底栏由导航层识别', () => {
    expect(FEATURE_REGISTRY.every((item) => !item.path.startsWith('/pages/index/'))).toBe(true)
  })

  it('分组语义清晰：工具组不混单词管理，词集归单词，字母归记忆空间', () => {
    const groupOf = (id: string) => FEATURE_REGISTRY.find(item => item.id === id)?.group
    expect(FEATURE_REGISTRY.every(item => (FEATURE_GROUPS as readonly string[]).includes(item.group))).toBe(true)
    for (const id of ['words', 'wordbank', 'wordbook', 'dictation', 'focus', 'wrong-words']) {
      expect(groupOf(id)).not.toBe('学习工具')
    }
    expect(groupOf('wordbook')).toBe('单词学习')
    // 字母映射有独立的等级/到期体系，与文本/数字/宫殿同级，归记忆空间
    expect(groupOf('letter')).toBe('记忆空间')
    expect(groupOf('letter')).not.toBe('单词学习')
    expect(groupOf('wordbook')).not.toBe('记忆空间')
    expect(findFeatureByName('诗词记忆')?.id).toBe('text')
  })
})
