import {
  calculateAdventureStars,
  recordAdventureResult,
  type AdventureProgress,
} from '../adventure-progress'

export type CircuitLevelKind = 'switch' | 'resistance' | 'choice'
export type CircuitStagePreset = 'lamp' | 'resistor' | 'broken' | 'series' | 'parallel'

export interface CircuitAdventureLevel {
  level: number
  title: string
  badge: string
  kind: CircuitLevelKind
  stagePreset: CircuitStagePreset
  goal: string
  hint: string
  explain: string
  initial: CircuitControlState
  targetCurrent?: number
  sliderMin?: number
  sliderMax?: number
  options?: string[]
  answer?: number
}

export interface CircuitControlState {
  voltage: number
  resistance: number
  switchClosed: boolean
}

export const CIRCUIT_ADVENTURE_LEVELS: readonly CircuitAdventureLevel[] = [
  {
    level: 1,
    title: '点亮第一盏灯',
    badge: '💡',
    kind: 'switch',
    stagePreset: 'lamp',
    goal: '点一下画面中的开关，让小灯泡亮起来！',
    hint: '开关合上后，电流才能绕着回路跑。',
    explain: '电源、导线、开关和用电器组成闭合回路后，电流通过灯泡，灯泡就会发光。',
    initial: { voltage: 12, resistance: 12, switchClosed: false },
  },
  {
    level: 2,
    title: '灯泡为什么罢工',
    badge: '🔍',
    kind: 'choice',
    stagePreset: 'broken',
    goal: '图中开关已经合上，灯泡却不亮。最可能是什么原因？',
    hint: '仔细观察下方导线中间的红叉，电流在哪里过不去？',
    explain: '电路中有一处断开，形不成闭合回路，电流为 0。先排查断点，而不是盲目加大电压。',
    initial: { voltage: 12, resistance: 12, switchClosed: true },
    options: ['电源电压自动变成了 220 V', '电路某处断开，没有形成通路', '灯泡一定正在发生短路'], answer: 1,
  },
  {
    level: 3,
    title: '电流表找位置',
    badge: '🧭',
    kind: 'choice',
    stagePreset: 'resistor',
    goal: '想测出电路中的电流，电流表应该放在哪里？',
    hint: '想一想：电流必须流过电流表，才能被它测到。',
    explain: '电流表要与被测电路串联；电压表才并联。电流表不能直接并联在电源两端。',
    initial: { voltage: 12, resistance: 12, switchClosed: true },
    options: ['直接并联在电源两端', '串联后两端再接一根导线短路它', '串联在电路中'], answer: 2,
  },
  {
    level: 4,
    title: '让电流来到 1A',
    badge: '🎛️',
    kind: 'resistance',
    stagePreset: 'resistor',
    goal: '电压保持 12 V，把电阻调到刚好，让电流达到 1.00 A！',
    hint: '用 I = U ÷ R 算一算：12 V 要除以多少欧姆，才等于 1 A？',
    explain: '12 V 电源搭配 12 Ω 电阻时，I=U/R=12/12=1 A。电阻越小，电流越大。',
    initial: { voltage: 12, resistance: 6, switchClosed: true },
    targetCurrent: 1,
    sliderMin: 4,
    sliderMax: 24,
  },
  {
    level: 5,
    title: '电压的神奇魔法',
    badge: '🔋',
    kind: 'choice',
    stagePreset: 'resistor',
    goal: '电阻保持 6 Ω 不变，把电压从 12 V 提高到 18 V，电流会怎样？',
    hint: '电流和电压成正比：电阻不变时，电压变大，电流也会变大。',
    explain: 'I=U/R，电阻不变时电流随电压成正比变化：12V/6Ω=2A，18V/6Ω=3A。',
    initial: { voltage: 12, resistance: 6, switchClosed: true },
    options: ['从 2 A 增大到 3 A', '从 2 A 减小到 1 A', '保持 2 A 不变'], answer: 0,
  },
  {
    level: 6,
    title: '让电流减半',
    badge: '⏳',
    kind: 'resistance',
    stagePreset: 'resistor',
    goal: '把电流从 1.00 A 降到 0.50 A，体验电阻的调速魔力。',
    hint: '电压不变，想让电流减半，电阻需要变成原来的几倍？',
    explain: '电压不变时电流与电阻成反比。12V/12Ω=1A，电阻加倍到 24Ω，电流就减半为 0.5A。',
    initial: { voltage: 12, resistance: 12, switchClosed: true },
    targetCurrent: 0.5,
    sliderMin: 6,
    sliderMax: 36,
  },
  {
    level: 7,
    title: '串联小分队',
    badge: '🔗',
    kind: 'choice',
    stagePreset: 'series',
    goal: '图中两个灯泡串联，电流表显示总电流 0.50 A，第二个灯泡里的电流是多少？',
    hint: '串联像排队走一条路，同一支队伍的人数会分叉吗？',
    explain: '串联电路只有一条路径，电流处处相等，所以两个灯泡中的电流都是 0.50 A。',
    initial: { voltage: 12, resistance: 12, switchClosed: true },
    options: ['0.25 A', '1.00 A', '0.50 A'], answer: 2,
  },
  {
    level: 8,
    title: 'Boss：两支独立开关',
    badge: '👑',
    kind: 'choice',
    stagePreset: 'parallel',
    goal: '两个灯泡并联，想让它们各自单独开关、互不影响，开关该怎么装？',
    hint: '想让开关只管自己那一盏灯，开关应该放在总路还是支路？',
    explain: '并联电路中，干路开关控制整个电路，支路开关只控制所在支路。所以每个灯支路各装一个开关。',
    initial: { voltage: 12, resistance: 12, switchClosed: true },
    options: ['只在总干路装一个开关', '每个灯泡所在的支路各装一个开关', '把两个开关直接接在电源两极之间'], answer: 1,
  },
]

export function getCircuitLevel(level: number): CircuitAdventureLevel | undefined {
  return CIRCUIT_ADVENTURE_LEVELS.find(item => item.level === level)
}

export function actionCurrent(level: CircuitAdventureLevel, state: CircuitControlState): number {
  if (level.kind === 'switch' && !state.switchClosed) return 0
  return state.voltage / state.resistance
}

export function calculateStageCurrents(preset: CircuitStagePreset, voltage: number, resistance: number, switchClosed: boolean): { main: number; branch: number } {
  const u = Math.max(0, voltage)
  const r = Math.max(1, resistance)
  if (preset === 'broken' || ((preset === 'lamp' || preset === 'series') && !switchClosed)) return { main: 0, branch: 0 }
  if (preset === 'series') return { main: u / (2 * r), branch: u / (2 * r) }
  if (preset === 'parallel') return { main: 2 * u / r, branch: u / r }
  return { main: u / r, branch: u / r }
}

export function isActionGoalComplete(level: CircuitAdventureLevel, state: CircuitControlState): boolean {
  if (level.kind === 'switch') return state.switchClosed
  if (level.kind !== 'resistance' || typeof level.targetCurrent !== 'number') return false
  return Math.abs(actionCurrent(level, state) - level.targetCurrent) < 0.001
}

export function actionHint(level: CircuitAdventureLevel, current: number): string {
  if (level.kind === 'switch') return level.hint
  if (typeof level.targetCurrent !== 'number') return level.hint
  if (Math.abs(current - level.targetCurrent) < 0.001) return '就是现在！指针进入目标位置啦'
  return current > level.targetCurrent ? '电流偏大：向右调大电阻 R' : '电流偏小：向左调小电阻 R'
}

export type CircuitAdventureProgress = AdventureProgress

export function calculateCircuitStars(kind: CircuitLevelKind, mistakes: number): number {
  if (kind !== 'choice') return 3
  return calculateAdventureStars(mistakes)
}

export function circuitLevelScore(stars: number): number {
  return Math.max(1, Math.min(3, stars)) * 100
}

export function isCircuitLevelUnlocked(progress: CircuitAdventureProgress, level: number): boolean {
  if (level <= 1) return true
  return (progress[level - 1]?.plays ?? 0) > 0
}

export function recommendedCircuitLevel(progress: CircuitAdventureProgress): number {
  for (const item of CIRCUIT_ADVENTURE_LEVELS) {
    if (isCircuitLevelUnlocked(progress, item.level) && !(progress[item.level]?.plays > 0)) return item.level
  }
  return CIRCUIT_ADVENTURE_LEVELS[CIRCUIT_ADVENTURE_LEVELS.length - 1].level
}

export function totalCircuitStars(progress: CircuitAdventureProgress): number {
  return CIRCUIT_ADVENTURE_LEVELS.reduce((sum, item) => sum + (progress[item.level]?.stars ?? 0), 0)
}

export function recordCircuitLevelResult(progress: CircuitAdventureProgress, level: number, stars: number): CircuitAdventureProgress {
  return recordAdventureResult(progress, level, stars)
}
