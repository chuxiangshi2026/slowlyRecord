import { ref, computed } from 'vue'
import { defineStore } from 'pinia'
import { getDbAdapter } from '@/adapters/index'
import { filterByTombstones, recordTombstones } from './useUtils/sync-tombstone'
import {
  isPracticeDue,
  scheduleOnRemembered,
  scheduleOnForgotten,
} from '../utils/practice-srs'
import type {
  MobileNumberAssociation,
  MobileNumberEntry,
  MobileNumberNote,
  MobileNumberPrompt,
  MobileNumberMemory,
} from './useUtils/types'

/**
 * 数字记忆 store（移动端）
 *
 * 桩位支持文字（type='text'）与图片（type='image'，base64 dataURL）两种形态
 * 自测练习（practice.vue）：报数回忆桩 / 条目回忆，自评接轻量复习调度 level/nextReview
 * 持久化：DB 适配器单 doc（超过 900KB 自动分块，兼容图片 base64）
 */

const DOC_ID = 'numbermemory-data'
// 历史版本的裸 storage key，读取后自动迁移到 DB 适配器
const LEGACY_STORAGE_KEY = 'slowlyrecord-numbermemory-data'

interface NumberMemoryDoc {
  associations: MobileNumberAssociation[]
  entries: MobileNumberEntry[]
  notes: MobileNumberNote[]
  prompts: MobileNumberPrompt[]
  updatedAt: number
}

interface AssociationInput {
  number: string
  description: string
  source?: 'user' | 'preset' | 'upload'
  imageUrl?: string
  imageSource?: 'base64' | 'local' | 'remote' | 'preset'
}

function buildAssociation(input: AssociationInput, prev?: MobileNumberAssociation): MobileNumberAssociation {
  // 图片桩以 base64 dataURL 存 imageUrl（与桌面端格式一致，保证同步互通）
  // 传 undefined 表示沿用原值，传 '' 表示显式清除
  const imageUrl = input.imageUrl !== undefined ? (input.imageUrl || undefined) : prev?.imageUrl
  return {
    number: input.number,
    type: imageUrl ? 'image' : 'text',
    description: input.description,
    source: input.source || prev?.source || 'user',
    imageUrl,
    imageSource: imageUrl ? (input.imageSource || prev?.imageSource) : undefined,
    // 编辑文字/图片时保留已积累的复习调度进度
    level: prev?.level,
    nextReview: prev?.nextReview,
    updatedAt: Date.now(),
  }
}

function generateId(): string {
  return `${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`
}

function normalizeDoc(raw: any): NumberMemoryDoc {
  return {
    associations: Array.isArray(raw?.associations) ? raw.associations : [],
    entries: Array.isArray(raw?.entries) ? raw.entries : [],
    notes: Array.isArray(raw?.notes) ? raw.notes : [],
    prompts: Array.isArray(raw?.prompts) ? raw.prompts : [],
    updatedAt: raw?.updatedAt || 0,
  }
}

function readDoc(): NumberMemoryDoc {
  try {
    const doc = getDbAdapter().get<{ data: NumberMemoryDoc }>(DOC_ID)
    if (doc?.data && typeof doc.data === 'object') {
      return normalizeDoc(doc.data)
    }
  } catch {
    /* 兜底走 legacy */
  }
  // 旧版本数据存在裸 storage key 下，读到即迁移
  try {
    const raw = uni.getStorageSync(LEGACY_STORAGE_KEY)
    if (raw && typeof raw === 'object') {
      const doc = normalizeDoc(raw)
      try {
        const result = getDbAdapter().put({ _id: DOC_ID, data: { ...doc, updatedAt: Date.now() } })
        if (result.ok) uni.removeStorageSync(LEGACY_STORAGE_KEY)
        else console.error('迁移数字记忆失败，保留旧数据:', result.message)
      } catch {
        /* 迁移失败不影响本次读取 */
      }
      return doc
    }
  } catch {
    /* 兜底 */
  }
  return { associations: [], entries: [], notes: [], prompts: [], updatedAt: 0 }
}

function writeDoc(doc: NumberMemoryDoc): boolean {
  doc.updatedAt = Date.now()
  try {
    const existing = getDbAdapter().get(DOC_ID) as { _rev?: string } | null
    const result = getDbAdapter().put({ _id: DOC_ID, ...(existing?._rev ? { _rev: existing._rev } : {}), data: doc })
    if (!result.ok || result.error) {
      console.error('持久化数字记忆失败:', result.message)
      return false
    }
    return true
  } catch (e) {
    console.error('持久化数字记忆失败:', e)
    return false
  }
}

export const useNumberMemory = defineStore('mobileNumberMemory', () => {
  const associations = ref<MobileNumberAssociation[]>([])
  const entries = ref<MobileNumberEntry[]>([])
  const notes = ref<MobileNumberNote[]>([])
  const prompts = ref<MobileNumberPrompt[]>([])
  const loading = ref(false)
  const initialized = ref(false)
  /** 最近一次持久化是否失败（失败时内存已回滚到上次落库状态） */
  const persistError = ref(false)

  // ===== Getters =====

  const associationCount = computed(() => associations.value.length)
  const totalEntries = computed(() => entries.value.length)
  const sortedEntries = computed(() =>
    [...entries.value].sort((a, b) => b.createdAt - a.createdAt),
  )
  const allTags = computed(() => {
    const set = new Set<string>()
    entries.value.forEach((e) => e.tags?.forEach((t) => set.add(t)))
    return Array.from(set).sort()
  })

  /** 数字桩 Map：number → association（O(1) 查询） */
  const associationMap = computed(() => {
    const m = new Map<string, MobileNumberAssociation>()
    associations.value.forEach((a) => m.set(a.number, a))
    return m
  })

  function getAssociation(number: string): MobileNumberAssociation | undefined {
    return associationMap.value.get(number)
  }

  function hasAssociation(number: string): boolean {
    return associationMap.value.has(number)
  }

  /** 某数字桩是否到期待复习 */
  function isAssociationDue(number: string): boolean {
    const assoc = associationMap.value.get(number)
    return isPracticeDue(assoc?.nextReview)
  }

  /** 某数字条目是否到期待复习 */
  function isEntryDue(id: string): boolean {
    const entry = entries.value.find((e) => e._id === id)
    return isPracticeDue(entry?.nextReview)
  }

  /** 到期待复习的数字桩（按到期时间升序） */
  const dueAssociations = computed(() =>
    associations.value
      .filter((a) => isPracticeDue(a.nextReview))
      .sort((a, b) => (a.nextReview || 0) - (b.nextReview || 0)),
  )

  /** 到期待复习的数字条目（按到期时间升序） */
  const dueEntries = computed(() =>
    entries.value
      .filter((e) => isPracticeDue(e.nextReview))
      .sort((a, b) => (a.nextReview || 0) - (b.nextReview || 0)),
  )

  // ===== 加载 / 持久化 =====

  function applyDoc(doc: NumberMemoryDoc) {
    // 拷贝数组与对象，切断内存响应式数据与 readDoc 返回对象的引用共享
    associations.value = doc.associations.map(a => ({ ...a }))
    entries.value = doc.entries.map(e => ({ ...e, tags: [...(e.tags || [])] }))
    notes.value = doc.notes.map(n => ({ ...n }))
    prompts.value = doc.prompts.map(p => ({ ...p }))
  }

  function load() {
    if (initialized.value) return
    loading.value = true
    try {
      applyDoc(readDoc())
    } finally {
      loading.value = false
      initialized.value = true
    }
  }

  /** 落库；失败时把内存回滚到最后一次持久化成功的数据并置 persistError，避免界面假成功、重启丢数据 */
  function persist(): boolean {
    // 写库快照同样拷贝，避免适配器未深拷贝时后续内存修改污染已存储对象
    const snapshot: NumberMemoryDoc = {
      associations: associations.value.map(a => ({ ...a })),
      entries: entries.value.map(e => ({ ...e, tags: [...(e.tags || [])] })),
      notes: notes.value.map(n => ({ ...n })),
      prompts: prompts.value.map(p => ({ ...p })),
      updatedAt: Date.now(),
    }
    const ok = writeDoc(snapshot)
    persistError.value = !ok
    if (!ok) {
      applyDoc(readDoc())
    }
    return ok
  }

  // ===== 数字桩 CRUD =====

  /**
   * 添加或更新数字桩
   * 传 imageUrl 时为图片桩（type='image'），否则为文字桩（type='text'）
   */
  function setAssociation(input: AssociationInput) {
    const idx = associations.value.findIndex((a) => a.number === input.number)
    const next = buildAssociation(input, idx >= 0 ? associations.value[idx] : undefined)
    if (idx >= 0) associations.value[idx] = next
    else associations.value.push(next)
    persist()
    return next
  }

  /** 批量写入数字桩：内存一次更新、一次落库；失败由 persist 回滚并返回 false */
  function setAssociations(inputs: AssociationInput[]): boolean {
    if (!inputs.length) return true
    const indexByNumber = new Map(associations.value.map((a, i) => [a.number, i]))
    for (const input of inputs) {
      const idx = indexByNumber.get(input.number)
      const prev = idx !== undefined ? associations.value[idx] : undefined
      const next = buildAssociation(input, prev)
      if (idx !== undefined) associations.value[idx] = next
      else {
        indexByNumber.set(input.number, associations.value.length)
        associations.value.push(next)
      }
    }
    return persist()
  }

  function deleteAssociation(number: string) {
    const before = associations.value.length
    associations.value = associations.value.filter((a) => a.number !== number)
    if (associations.value.length !== before) {
      persist()
      // 墓碑在落库成功后再写，避免本地删除失败却阻止远端数据回来
      recordTombstones([number])
    }
  }

  /** 数字桩自评落库：更新复习调度（level / nextReview） */
  function rateAssociation(number: string, remembered: boolean, now: number = Date.now()) {
    const idx = associations.value.findIndex((a) => a.number === number)
    if (idx < 0) return false
    const prev = associations.value[idx]
    const schedule = remembered
      ? scheduleOnRemembered(prev.level, now)
      : scheduleOnForgotten(prev.level, now)
    associations.value[idx] = { ...prev, level: schedule.level, nextReview: schedule.nextReview, updatedAt: now }
    return persist()
  }

  function clearAllAssociations() {
    if (associations.value.length === 0) return
    const numbers = associations.value.map((a) => a.number)
    associations.value = []
    if (persist()) recordTombstones(numbers)
  }

  // ===== 条目 CRUD =====

  function addEntry(input: { title: string; numbers: string; tags?: string[]; description?: string; mnemonic?: string }) {
    const now = Date.now()
    const entry: MobileNumberEntry = {
      _id: `numentry_${generateId()}`,
      title: input.title,
      numbers: input.numbers,
      tags: input.tags || [],
      description: input.description,
      mnemonic: input.mnemonic || undefined,
      createdAt: now,
      updatedAt: now,
      reviewCount: 0,
    }
    entries.value.unshift(entry)
    persist()
    return entry
  }

  function updateEntry(id: string, patch: Partial<MobileNumberEntry>) {
    const idx = entries.value.findIndex((e) => e._id === id)
    if (idx < 0) return false
    entries.value[idx] = {
      ...entries.value[idx],
      ...patch,
      _id: entries.value[idx]._id,
      createdAt: entries.value[idx].createdAt,
      updatedAt: Date.now(),
    }
    return persist()
  }

  function deleteEntry(id: string) {
    const before = entries.value.length
    const cascadeIds = [
      id,
      ...notes.value.filter((n) => n.entryId === id).map((n) => n._id),
      ...prompts.value.filter((p) => p.entryId === id).map((p) => p._id),
    ]
    entries.value = entries.value.filter((e) => e._id !== id)
    notes.value = notes.value.filter((n) => n.entryId !== id)
    prompts.value = prompts.value.filter((p) => p.entryId !== id)
    if (entries.value.length !== before) {
      if (persist()) recordTombstones(cascadeIds)
    }
  }

  /** 数字条目自评落库：更新复习调度（level / nextReview）与统计 */
  function rateEntry(id: string, remembered: boolean, now: number = Date.now()) {
    const idx = entries.value.findIndex((e) => e._id === id)
    if (idx < 0) return false
    const prev = entries.value[idx]
    const schedule = remembered
      ? scheduleOnRemembered(prev.level, now)
      : scheduleOnForgotten(prev.level, now)
    entries.value[idx] = {
      ...prev,
      level: schedule.level,
      nextReview: schedule.nextReview,
      lastReviewTime: now,
      reviewCount: (prev.reviewCount || 0) + 1,
    }
    return persist()
  }

  // ===== 同步辅助 =====

  function collect(): MobileNumberMemory {
    return {
      associations: associations.value,
      entries: entries.value,
      notes: notes.value,
      prompts: prompts.value,
    }
  }

  function restore(
    data: MobileNumberMemory,
    mode: 'merge' | 'replace' = 'merge',
    tombstones: Record<string, number> = {},
  ) {
    const empty = { addedAssoc: 0, addedEntry: 0, deletedAssoc: 0, deletedEntry: 0 }
    if (!data) return empty

    // 墓碑时间早于重新创建/修改的 updatedAt 时不再拦截（与 filterByTombstones 口径一致）
    const isDeletedAssoc = (a: MobileNumberAssociation) => {
      if (!a || a.number === undefined || a.number === null || a.number === '') return true
      const deletedAt = tombstones[a.number]
      return deletedAt !== undefined && deletedAt >= 0 && deletedAt >= (a.updatedAt || 0)
    }

    if (mode === 'replace') {
      associations.value = (data.associations || []).filter(a => !isDeletedAssoc(a))
      entries.value = filterByTombstones(data.entries || [], 'remote', tombstones)
      notes.value = filterByTombstones(data.notes || [], 'remote', tombstones)
      prompts.value = filterByTombstones(data.prompts || [], 'remote', tombstones)
      persist()
      return {
        addedAssoc: associations.value.length,
        addedEntry: entries.value.length,
        deletedAssoc: 0,
        deletedEntry: 0,
      }
    }

    // merge：先应用本地删除墓碑，再合并远端条目
    const keptAssocs = associations.value.filter(a => !isDeletedAssoc(a))
    const deletedAssoc = associations.value.length - keptAssocs.length
    const keptEntries = filterByTombstones(entries.value, 'remote', tombstones)
    const deletedEntry = entries.value.length - keptEntries.length
    const keptNotes = filterByTombstones(notes.value, 'remote', tombstones)
    const keptPrompts = filterByTombstones(prompts.value, 'remote', tombstones)
    associations.value = keptAssocs
    entries.value = keptEntries
    notes.value = keptNotes
    prompts.value = keptPrompts

    let addedAssoc = 0
    const localAssoc = new Map(associations.value.map((a) => [a.number, a]))
    for (const a of (data.associations || []).filter(a => !isDeletedAssoc(a))) {
      if (!localAssoc.has(a.number)) {
        associations.value.push(a)
        localAssoc.set(a.number, a)
        addedAssoc++
      } else {
        const local = localAssoc.get(a.number)!
        // 内容按 updatedAt 新者胜（都无时间字段时保持原「远端覆盖」口径收敛），复习调度保留本地已有进度不被文案同步覆盖
        const localTime = local.updatedAt || 0
        const remoteTime = a.updatedAt || 0
        const base = remoteTime >= localTime ? { ...local, ...a } : { ...a, ...local }
        const nextImage = base.imageUrl || undefined
        const merged: MobileNumberAssociation = {
          ...base,
          type: nextImage ? 'image' : 'text',
          imageUrl: nextImage,
          level: local.level ?? a.level,
          nextReview: local.nextReview ?? a.nextReview,
          updatedAt: Math.max(localTime, remoteTime) || undefined,
        }
        const idx = associations.value.findIndex((x) => x.number === a.number)
        if (idx >= 0) associations.value[idx] = merged
        localAssoc.set(a.number, merged)
      }
    }

    let addedEntry = 0
    const entryMap = new Map(entries.value.map((e) => [e._id, e]))
    for (const e of filterByTombstones(data.entries || [], 'remote', tombstones)) {
      const local = entryMap.get(e._id)
      if (!local) {
        entries.value.push(e)
        entryMap.set(e._id, e)
        addedEntry++
      } else if ((e.updatedAt || 0) > (local.updatedAt || 0)) {
        const idx = entries.value.findIndex((x) => x._id === e._id)
        if (idx >= 0) entries.value[idx] = { ...local, ...e }
      }
    }
    const noteIds = new Set(notes.value.map((n) => n._id))
    for (const n of filterByTombstones(data.notes || [], 'remote', tombstones)) {
      if (!noteIds.has(n._id)) {
        notes.value.push(n)
        noteIds.add(n._id)
      }
    }
    const promptIds = new Set(prompts.value.map((p) => p._id))
    for (const p of filterByTombstones(data.prompts || [], 'remote', tombstones)) {
      if (!promptIds.has(p._id)) {
        prompts.value.push(p)
        promptIds.add(p._id)
      }
    }

    persist()
    return { addedAssoc, addedEntry, deletedAssoc, deletedEntry }
  }

  return {
    // state
    associations,
    entries,
    notes,
    prompts,
    loading,
    persistError,
    // getters
    associationCount,
    totalEntries,
    sortedEntries,
    allTags,
    associationMap,
    getAssociation,
    hasAssociation,
    isAssociationDue,
    isEntryDue,
    dueAssociations,
    dueEntries,
    // actions
    load,
    setAssociation,
    setAssociations,
    deleteAssociation,
    clearAllAssociations,
    rateAssociation,
    addEntry,
    updateEntry,
    deleteEntry,
    rateEntry,
    // sync
    collect,
    restore,
  }
})
