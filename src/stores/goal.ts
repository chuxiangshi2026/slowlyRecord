/**
 * 每日复习目标 store
 *
 * 目标可选 5/10/20/30 词（默认 10），复习作答（认识/不认识）累计今日完成数；
 * 同一单词当日只计一次，避免 level 1 反复点「不认识」刷高进度。
 * 持久化走 pinia-plugin-persistedstate（localStorage），仅本地偏好，不入同步密钥字段。
 * 埋点：goal.set（设置/修改目标）、goal.complete（每日首次达标），仅 label/value。
 */
import { ref, computed } from 'vue'
import { defineStore } from 'pinia'
import { trackEvent } from '@/utils/stats'

/** 可选的每日目标档 */
export const GOAL_OPTIONS = [5, 10, 20, 30] as const
/** 默认每日目标 */
export const DEFAULT_DAILY_GOAL = 10

/** 本地时区日期 → YYYY-MM-DD */
function formatDate(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

export const useGoalStore = defineStore('goal', () => {
  // 每日目标（词数）
  const dailyGoal = ref<number>(DEFAULT_DAILY_GOAL)
  // 今日完成数（date 用于跨天自动归零；ids 记录当日已计数的单词，避免同一词反复作答重复累计）
  const today = ref<{ date: string; count: number; ids: string[] }>({
    date: formatDate(new Date()),
    count: 0,
    ids: [],
  })
  // 最近一次达标上报的日期（每日首次达标只报一次）
  const goalCompleteDate = ref('')

  /** 今日已完成复习数（跨天访问时视为 0，并在下次作答时重置计数） */
  const todayCount = computed(() => (today.value.date === formatDate(new Date()) ? today.value.count : 0))

  /** 今日是否已达标 */
  const reached = computed(() => todayCount.value >= dailyGoal.value)

  /** 设置/修改每日目标（仅允许可选档位；相同值不重复上报） */
  function setDailyGoal(goal: number) {
    if (!(GOAL_OPTIONS as readonly number[]).includes(goal) || goal === dailyGoal.value) return
    dailyGoal.value = goal
    trackEvent('goal', 'set', String(goal))
  }

  /** 记录一次复习作答（认识/不认识均计一次今日完成；同一单词当日只计一次） */
  function recordReviewAnswer(wordId: string) {
    const date = formatDate(new Date())
    if (today.value.date !== date) {
      today.value = { date, count: 0, ids: [] }
    }
    // 兼容旧版本持久化数据（无 ids 字段），已有 count 继续保留
    if (!Array.isArray(today.value.ids)) today.value.ids = []
    if (today.value.ids.includes(wordId)) return
    today.value.ids.push(wordId)
    today.value.count++
    // 每日首次达标才上报（当日重复达标、修改目标都不重复发）
    if (today.value.count >= dailyGoal.value && goalCompleteDate.value !== date) {
      goalCompleteDate.value = date
      trackEvent('goal', 'complete', String(dailyGoal.value), today.value.count)
    }
  }

  return { dailyGoal, today, goalCompleteDate, todayCount, reached, setDailyGoal, recordReviewAnswer }
}, {
  persist: {
    key: 'goal-store',
    storage: localStorage,
    pick: ['dailyGoal', 'today', 'goalCompleteDate'],
  },
})
