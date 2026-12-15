import { ref, computed } from 'vue'
import { defineStore } from 'pinia'
import type {
  MobileTextArticle,
  MobileTextNote,
  MobileTextPrompt,
  MobileTextMemory,
} from './useUtils/types'
import { parseLocation } from '../utils/poetry-location'
import {
  isPracticeDue,
  scheduleOnRemembered,
  scheduleOnForgotten,
} from '../utils/practice-srs'
import { filterByTombstones, recordTombstones } from './useUtils/sync-tombstone'
import { MiniProgramDbAdapter } from '@/adapters/index'

/**
 * 文本记忆 store（移动端）
 *
 * 持久化策略：
 * - 与桌面端共用 wire format（字段名一致），通过 wx.Storage 分片存放
 * - 主 key 命名 `slowlyrecord-textmemory-data`，与桌面端 TEXTMEMORY_DOC_ID 对齐；超限由 MiniProgramDbAdapter 分片
 *
 * 已实现：列表/添加/编辑/删除文章 + 内置库导入 + 批量粘贴 + 导入页地图 Tab(标点/作者生平路线)
 *          + 遮挡回忆自测（recall.vue，自评接轻量复习调度 level/nextReview）
 * 不实现：跟打/填空/选择题/文件导入/AI 搜索
 */

const STORAGE_KEY = 'slowlyrecord-textmemory-data'
const textMemoryStorage = new MiniProgramDbAdapter('')

interface TextMemoryDoc {
  articles: MobileTextArticle[]
  notes: MobileTextNote[]
  prompts: MobileTextPrompt[]
  updatedAt: number
}

function generateId(): string {
  return `${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`
}

/**
 * 为文章补全 geo 字段（如果缺失且能解析出来）
 * 不可变操作：返回新对象，原文章不变
 */
function enrichGeo(article: MobileTextArticle): MobileTextArticle {
  if (article.geo) return article
  let coord = parseLocation(article.location)
  if (!coord && article.title) coord = parseLocation(article.title)
  if (!coord) return article
  return {
    ...article,
    geo: { lng: coord.lng, lat: coord.lat, name: coord.name },
  }
}

function readDoc(): TextMemoryDoc {
  try {
    // 必须走同一适配器读取：文档超过单 key 限制时由 MiniProgramDbAdapter 分片存储，
    // 直接 uni.getStorageSync 主键只能拿到分片元数据，会误判为空导致内容"消失"
    const raw = textMemoryStorage.get<TextMemoryDoc>(STORAGE_KEY)
    if (raw && typeof raw === 'object') {
      return {
        articles: Array.isArray(raw.articles) ? raw.articles : [],
        notes: Array.isArray(raw.notes) ? raw.notes : [],
        prompts: Array.isArray(raw.prompts) ? raw.prompts : [],
        updatedAt: raw.updatedAt || 0,
      }
    }
  } catch {
    /* 读取失败兜底 */
  }
  return { articles: [], notes: [], prompts: [], updatedAt: 0 }
}

/** load() 前判断本地是否有文本记忆数据（含分片形态），用于区分"没有数据"与"分片丢失" */
function hasPersistedDoc(): boolean {
  try {
    const raw = uni.getStorageSync(STORAGE_KEY)
    return Boolean(raw && typeof raw === 'object')
  } catch {
    return false
  }
}

function writeDoc(doc: TextMemoryDoc) {
  doc.updatedAt = Date.now()
  const result = textMemoryStorage.put({ _id: STORAGE_KEY, ...doc })
  if (!result.ok) throw new Error(result.message || '文本记忆存储写入失败')
}

export const useTextMemory = defineStore('mobileTextMemory', () => {
  const articles = ref<MobileTextArticle[]>([])
  const notes = ref<MobileTextNote[]>([])
  const prompts = ref<MobileTextPrompt[]>([])
  const loading = ref(false)
  const initialized = ref(false)
  let readFailed = false
  let lastPersistErrorAt = 0

  // ===== Getters =====

  const totalArticles = computed(() => articles.value.length)

  const sortedArticles = computed(() =>
    [...articles.value].sort((a, b) => b.ctime - a.ctime),
  )

  const allTags = computed(() => {
    const set = new Set<string>()
    articles.value.forEach((a) => a.tags.forEach((t) => set.add(t)))
    return Array.from(set).sort()
  })

  const allCategories = computed(() => {
    const set = new Set<string>()
    articles.value.forEach((a) => a.category && set.add(a.category))
    return Array.from(set)
  })

  /** 到期待复习的文章列表（按到期时间升序） */
  const dueArticles = computed(() =>
    articles.value
      .filter((a) => isPracticeDue(a.nextReview))
      .sort((a, b) => (a.nextReview || 0) - (b.nextReview || 0)),
  )

  /** 到期待复习篇数（首页今日任务区等展示用） */
  const dueArticleCount = computed(() => dueArticles.value.length)

  /** 单篇文章是否到期待复习 */
  function isArticleDue(article: MobileTextArticle): boolean {
    return isPracticeDue(article.nextReview)
  }

  function notesOf(articleId: string): MobileTextNote[] {
    return notes.value
      .filter((n) => n.articleId === articleId)
      .sort((a, b) => b.ctime - a.ctime)
  }

  function promptsOf(articleId: string): MobileTextPrompt[] {
    return prompts.value
      .filter((p) => p.articleId === articleId)
      .sort((a, b) => a.order - b.order)
  }

  // ===== 加载 / 持久化 =====

  function load() {
    if (initialized.value) return
    loading.value = true
    try {
      // 主键存在但适配器读不出正文：分片丢失/损坏，绝不能静默当空数据（用户会以为内容没了）
      // 判据用"主键有值 + 适配器返回 null"，避免把真实存在的空文档误判为损坏
      const corrupted = hasPersistedDoc() && textMemoryStorage.get<TextMemoryDoc>(STORAGE_KEY) === null
      const doc = readDoc()
      if (corrupted) {
        readFailed = true
        console.error('[text-memory] 本地文档存在但读取失败（疑似分片丢失）')
        uni.showToast({ title: '文本记忆数据读取失败，部分内容可能已丢失', icon: 'none' })
        return
      }
      // 加载时为缺少 geo 的旧数据补全（一次性迁移）
      let needPersist = false
      const enriched = doc.articles.map((a) => {
        const next = enrichGeo(a)
        if (next !== a) needPersist = true
        return next
      })
      articles.value = enriched
      notes.value = doc.notes
      prompts.value = doc.prompts
      readFailed = false
      initialized.value = true
      if (needPersist) persist()
    } finally {
      loading.value = false
    }
  }

  function persist(): boolean {
    if (readFailed) {
      const now = Date.now()
      if (now - lastPersistErrorAt > 5000) {
        lastPersistErrorAt = now
        uni.showToast({ title: '读取失败，修改暂未保存，请重新加载后再试', icon: 'none' })
      }
      return false
    }
    try {
      writeDoc({
        articles: articles.value,
        notes: notes.value,
        prompts: prompts.value,
        updatedAt: Date.now(),
      })
      return true
    } catch (e) {
      console.error('文本记忆保存失败:', e)
      const now = Date.now()
      if (now - lastPersistErrorAt > 5000) {
        lastPersistErrorAt = now
        uni.showToast({ title: '保存失败，数据暂未持久化，请重试', icon: 'none' })
      }
      return false
    }
  }

  // ===== 文章 CRUD =====

  function addArticle(input: Partial<MobileTextArticle> & { title: string; content: string }) {
    const now = Date.now()
    const article: MobileTextArticle = enrichGeo({
      _id: `article_${generateId()}`,
      title: input.title,
      content: input.content,
      author: input.author || '',
      source: input.source || '',
      location: input.location || '',
      dynasty: input.dynasty || '',
      category: input.category,
      year: input.year,
      tags: Array.isArray(input.tags) ? input.tags : [],
      ctime: now,
      utime: now,
      reviewCount: 0,
    })
    articles.value.unshift(article)
    persist()
    return article
  }

  /** 单批写入条数：微信 setStorageSync 同步阻塞，分片让出主线程以便界面刷新进度 */
  const IMPORT_CHUNK_SIZE = 10

  /**
   * 批量新增文章（分片异步）
   * 每片构建完让出一帧，调用方可据此渲染「导入中 x/N」；全部构建完成后一次性落盘。
   */
  async function addArticles(
    inputs: Array<Partial<MobileTextArticle> & { title: string; content: string }>,
    onProgress?: (done: number, total: number) => void,
  ): Promise<MobileTextArticle[]> {
    const now = Date.now()
    const created: MobileTextArticle[] = []
    for (let i = 0; i < inputs.length; i += IMPORT_CHUNK_SIZE) {
      inputs.slice(i, i + IMPORT_CHUNK_SIZE).forEach((input, idx) => {
        created.push(enrichGeo({
          _id: `article_${generateId()}_${i + idx}`,
          title: input.title,
          content: input.content,
          author: input.author || '',
          source: input.source || '',
          location: input.location || '',
          dynasty: input.dynasty || '',
          category: input.category,
          year: input.year,
          pinyin: input.pinyin,
          translation: input.translation,
          translationSource: input.translationSource,
          tags: Array.isArray(input.tags) ? input.tags : [],
          ctime: now,
          utime: now,
          reviewCount: 0,
        }))
      })
      onProgress?.(Math.min(i + IMPORT_CHUNK_SIZE, inputs.length), inputs.length)
      if (i + IMPORT_CHUNK_SIZE < inputs.length) {
        // 让出一帧，加载提示与进度才能刷新（否则整段同步代码跑完才渲染）
        await new Promise<void>((resolve) => setTimeout(resolve, 0))
      }
    }
    articles.value = [...created, ...articles.value]
    persist()
    return created
  }

  function updateArticle(id: string, patch: Partial<MobileTextArticle>) {
    const idx = articles.value.findIndex((a) => a._id === id)
    if (idx < 0) return false
    const prev = articles.value[idx]
    const merged: MobileTextArticle = {
      ...prev,
      ...patch,
      _id: prev._id,
      ctime: prev.ctime,
      utime: Date.now(),
    }
    // 如果 location 或 title 发生变化，丢弃旧 geo 重新解析
    const locationChanged = patch.location !== undefined && patch.location !== prev.location
    const titleChanged = patch.title !== undefined && patch.title !== prev.title
    if (locationChanged || titleChanged) {
      delete merged.geo
    }
    articles.value[idx] = enrichGeo(merged)
    persist()
    return true
  }

  function deleteArticle(id: string) {
    const before = articles.value.length
    // 同步墓碑：文章及其级联删除的笔记/提示词一并埋点，防止另一端推送时「删除复活」
    const cascadeIds = [
      id,
      ...notes.value.filter((n) => n.articleId === id).map((n) => n._id),
      ...prompts.value.filter((p) => p.articleId === id).map((p) => p._id),
    ]
    articles.value = articles.value.filter((a) => a._id !== id)
    notes.value = notes.value.filter((n) => n.articleId !== id)
    prompts.value = prompts.value.filter((p) => p.articleId !== id)
    if (articles.value.length !== before) {
      recordTombstones(cascadeIds)
      persist()
    }
    return articles.value.length !== before
  }

  /**
   * 遮挡回忆自评结果落库：更新复习调度（level / nextReview）与统计
   * remembered=true 表示「记住了」，false 表示「还没记住」
   */
  function rateArticle(id: string, remembered: boolean, now: number = Date.now()) {
    const idx = articles.value.findIndex((a) => a._id === id)
    if (idx < 0) return false
    const prev = articles.value[idx]
    const schedule = remembered
      ? scheduleOnRemembered(prev.level, now)
      : scheduleOnForgotten(prev.level, now)
    articles.value[idx] = {
      ...prev,
      level: schedule.level,
      nextReview: schedule.nextReview,
      lastReviewTime: now,
      reviewCount: (prev.reviewCount || 0) + 1,
    }
    persist()
    return true
  }

  // ===== 笔记 / 提示词（最小实现，暂不开放 UI 也保持数据完整） =====

  function addNote(articleId: string, content: string, selectedText?: string) {
    const note: MobileTextNote = {
      _id: `note_${generateId()}`,
      articleId,
      content,
      selectedText,
      ctime: Date.now(),
    }
    notes.value.push(note)
    persist()
    return note
  }

  function deleteNote(noteId: string) {
    const before = notes.value.length
    notes.value = notes.value.filter((n) => n._id !== noteId)
    if (notes.value.length !== before) {
      // 同步墓碑：防止被删笔记在另一台设备「删除复活」
      recordTombstones([noteId])
      persist()
    }
  }

  function addPrompt(articleId: string, title: string, content: string) {
    const order = promptsOf(articleId).length
    const prompt: MobileTextPrompt = {
      _id: `prompt_${generateId()}`,
      articleId,
      title,
      content,
      order,
      enabled: true,
      ctime: Date.now(),
    }
    prompts.value.push(prompt)
    persist()
    return prompt
  }

  function deletePrompt(id: string) {
    const before = prompts.value.length
    prompts.value = prompts.value.filter((p) => p._id !== id)
    if (prompts.value.length !== before) {
      // 同步墓碑：防止被删提示词在另一台设备「删除复活」
      recordTombstones([id])
      persist()
    }
  }

  // ===== 同步辅助 =====

  /** 收集为同步格式 */
  function collect(): MobileTextMemory {
    return {
      articles: articles.value,
      notes: notes.value,
      prompts: prompts.value,
    }
  }

  /**
   * 从同步包恢复：先按墓碑清理本地，再按时间戳合并较新内容。
   * 旧数据无 utime 时回退 ctime；远端较旧不会覆盖本地。
   */
  function restore(
    data: MobileTextMemory,
    mode: 'merge' | 'replace' = 'merge',
    tombstones: Record<string, number> = {},
  ) {
    if (!data) return { added: 0, updated: 0, replaced: 0 }
    if (mode === 'replace') {
      const safe = (list: any[]) => filterByTombstones(list, 'remote', tombstones)
      articles.value = safe(data.articles || []).map(enrichGeo)
      notes.value = safe(data.notes || [])
      prompts.value = safe(data.prompts || [])
      persist()
      return {
        added: articles.value.length,
        updated: 0,
        replaced: articles.value.length,
        addedArticles: articles.value.length,
        updatedArticles: 0,
        addedNotes: notes.value.length,
        updatedNotes: 0,
        addedPrompts: prompts.value.length,
        updatedPrompts: 0,
      }
    }

    let added = 0
    let updated = 0
    const mergeList = <T extends { _id: string; _rev?: string; utime?: number; ctime?: number; updatedAt?: number }>(
      local: T[],
      remote: T[],
    ): T[] => {
      const cleanedLocal = filterByTombstones(local, 'remote', tombstones)
      const map = new Map(cleanedLocal.map(item => [item._id, item]))
      const timeOf = (item: T) => item.utime || item.updatedAt || item.ctime || 0
      for (const item of filterByTombstones(remote, 'remote', tombstones)) {
        if (!item?._id) continue
        const current = map.get(item._id)
        if (!current) {
          map.set(item._id, item)
          added++
        } else if (timeOf(item) > timeOf(current)) {
          const { _rev, ...clean } = item as any
          map.set(item._id, {
            ...current,
            ...clean,
            ...(current._rev ? { _rev: current._rev } : {}),
          } as T)
          updated++
        }
      }
      return Array.from(map.values())
    }

    const countBefore = () => ({ added, updated })
    const articleBefore = countBefore()
    const nextArticles = mergeList(articles.value, data.articles || []).map(enrichGeo)
    const articleStats = { added: added - articleBefore.added, updated: updated - articleBefore.updated }
    const noteBefore = countBefore()
    const nextNotes = mergeList(notes.value, data.notes || [])
    const noteStats = { added: added - noteBefore.added, updated: updated - noteBefore.updated }
    const promptBefore = countBefore()
    const nextPrompts = mergeList(prompts.value, data.prompts || [])
    const promptStats = { added: added - promptBefore.added, updated: updated - promptBefore.updated }

    const changed = added > 0 || updated > 0 ||
      nextArticles.length !== articles.value.length ||
      nextNotes.length !== notes.value.length ||
      nextPrompts.length !== prompts.value.length
    articles.value = nextArticles
    notes.value = nextNotes
    prompts.value = nextPrompts
    if (changed) persist()
    return {
      added: articleStats.added,
      updated: articleStats.updated,
      replaced: 0,
      addedArticles: articleStats.added,
      updatedArticles: articleStats.updated,
      addedNotes: noteStats.added,
      updatedNotes: noteStats.updated,
      addedPrompts: promptStats.added,
      updatedPrompts: promptStats.updated,
    }
  }

  return {
    // state
    articles,
    notes,
    prompts,
    loading,
    // getters
    totalArticles,
    sortedArticles,
    allTags,
    allCategories,
    dueArticles,
    dueArticleCount,
    isArticleDue,
    notesOf,
    promptsOf,
    // actions
    load,
    addArticle,
    addArticles,
    updateArticle,
    deleteArticle,
    rateArticle,
    addNote,
    deleteNote,
    addPrompt,
    deletePrompt,
    // sync
    collect,
    restore,
  }
})
