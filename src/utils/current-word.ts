/**
 * 当前词定位规则（纯函数，Word.vue 维护当前词与单测共用）。
 * 状态驱动：只依据列表数据推导，绝不查询 DOM。
 */

export interface CurrentWordLike {
  _id: string
  text: string
}

export interface ResolveCurrentWordIdParams {
  /** 变更前的当前词 id，无当前词时为空串 */
  prevId: string
  /** prevId 在变更前列表中的索引；查不到（如首次挂载）传 -1 */
  removedIndex: number
  /** 变更后的过滤后单词列表 */
  list: CurrentWordLike[]
  /** 一次性定位请求词文本（新加词定位），优先级最高 */
  pendingText?: string
}

/**
 * 按优先级解析当前词 id：
 * 1. pendingText 命中列表中某词 → 该词 _id；
 * 2. prevId 仍在列表中 → 保持不变；
 * 3. prevId 被移除 → list[min(removedIndex, list.length - 1)]；
 * 4. 无当前词且列表非空 → 第一项；
 * 5. 列表为空 → ''。
 */
export function resolveCurrentWordId({prevId, removedIndex, list, pendingText}: ResolveCurrentWordIdParams): string {
  if (pendingText) {
    const hit = list.find(w => w.text === pendingText)
    if (hit) return hit._id
  }
  // 当前词仍在列表中 → 保持不变（筛选/滚动/词库刷新都不得重置为第一个）
  if (prevId && list.some(w => w._id === prevId)) return prevId
  // 当前词被移除 → 按移除前索引定位，索引越界时夹紧到末尾
  if (prevId && list.length > 0) {
    const safeIndex = removedIndex < 0 ? 0 : Math.min(removedIndex, list.length - 1)
    return list[safeIndex]._id
  }
  return list.length > 0 ? list[0]._id : ''
}
