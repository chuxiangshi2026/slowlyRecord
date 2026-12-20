import { REVIEW_CARD_HEIGHT, REVIEW_CARD_WIDTH, type ReviewCardCtx } from './review-share-card'

export const LAB_CARD_WIDTH = REVIEW_CARD_WIDTH
export const LAB_CARD_HEIGHT = REVIEW_CARD_HEIGHT

export interface LabMissionShareStep {
  title: string
  done: boolean
}

export interface LabMissionShareInfo {
  missionTitle: string
  dateText: string
  steps: LabMissionShareStep[]
  cardCount: number
  appName: string
}

const WEEKDAYS = ['日', '一', '二', '三', '四', '五', '六']

export function buildLabMissionShareInfo(
  now: Date,
  missionTitle: string,
  steps: readonly LabMissionShareStep[],
  cardCount: number,
): LabMissionShareInfo {
  return {
    missionTitle,
    dateText: `${now.getFullYear()}年${now.getMonth() + 1}月${now.getDate()}日 星期${WEEKDAYS[now.getDay()]}`,
    steps: steps.map(s => ({ title: s.title, done: Boolean(s.done) })),
    cardCount: Math.max(0, Math.floor(cardCount || 0)),
    appName: '慢记',
  }
}

const COLOR = {
  bgTop: '#eef4ee',
  bgBottom: '#dbe7de',
  decor: '#ffffff',
  title: '#354f52',
  sub: '#7a8b84',
  primary: '#52796f',
  accent: '#83c5a8',
  track: '#c8d6cc',
  footer: '#8fa39a',
} as const

export function drawLabMissionCard(
  ctx: ReviewCardCtx,
  info: LabMissionShareInfo,
  w = LAB_CARD_WIDTH,
  h = LAB_CARD_HEIGHT,
) {
  const cx = w / 2
  const bg = ctx.createLinearGradient(0, 0, 0, h)
  bg.addColorStop(0, COLOR.bgTop)
  bg.addColorStop(1, COLOR.bgBottom)
  ctx.fillStyle = bg
  ctx.fillRect(0, 0, w, h)

  ctx.globalAlpha = 0.45
  ctx.fillStyle = COLOR.decor
  ctx.beginPath()
  ctx.arc(w - 30, 26, 150, 0, Math.PI * 2)
  ctx.fill()
  ctx.beginPath()
  ctx.arc(10, h - 40, 110, 0, Math.PI * 2)
  ctx.fill()
  ctx.globalAlpha = 1

  ctx.textAlign = 'center'
  ctx.textBaseline = 'alphabetic'

  ctx.fillStyle = COLOR.title
  ctx.font = 'bold 32px sans-serif'
  ctx.fillText('物理实验 · 任务卡', cx, 84)

  ctx.fillStyle = COLOR.sub
  ctx.font = '22px sans-serif'
  ctx.fillText(info.dateText, cx, 122)

  ctx.fillStyle = COLOR.accent
  ctx.fillRect(cx - 40, 144, 80, 4)

  ctx.fillStyle = COLOR.primary
  ctx.font = 'bold 40px sans-serif'
  ctx.fillText(info.missionTitle, cx, 218)

  ctx.fillStyle = COLOR.sub
  ctx.font = '22px sans-serif'
  ctx.fillText(`已完成 ${info.steps.filter(s => s.done).length} / ${info.steps.length} 步 · 关联 ${info.cardCount} 张知识卡`, cx, 258)

  const boxX = 70
  const boxW = w - 140
  info.steps.forEach((step, idx) => {
    const y = 310 + idx * 92
    ctx.fillStyle = step.done ? COLOR.primary : COLOR.track
    ctx.beginPath()
    ctx.arc(boxX + 18, y - 8, 16, 0, Math.PI * 2)
    ctx.fill()

    ctx.fillStyle = '#ffffff'
    ctx.font = 'bold 20px sans-serif'
    ctx.fillText(step.done ? '✓' : String(idx + 1), boxX + 18, y - 1)

    ctx.textAlign = 'left'
    ctx.fillStyle = COLOR.title
    ctx.font = '26px sans-serif'
    ctx.fillText(`第 ${idx + 1} 步 · ${step.title}`, boxX + 52, y)
    ctx.textAlign = 'center'
  })

  ctx.fillStyle = COLOR.primary
  ctx.font = 'bold 24px sans-serif'
  ctx.fillText(`已掌握 ${info.cardCount} 张关联知识卡，按记忆曲线持续复习`, cx, 620)

  ctx.fillStyle = COLOR.footer
  ctx.font = '18px sans-serif'
  ctx.fillText(`${info.appName} · 基于艾宾浩斯遗忘曲线的记忆工具`, cx, h - 28)
}
