import { describe, expect, it } from 'vitest'
import { buildLabMissionShareInfo, drawLabMissionCard } from './lab-share-card'
import type { ReviewCardCtx } from './review-share-card'

function createMockCtx() {
  const texts: string[] = []
  const ctx: ReviewCardCtx = {
    fillStyle: '',
    strokeStyle: '',
    font: '',
    textAlign: 'left',
    textBaseline: 'alphabetic',
    lineWidth: 1,
    globalAlpha: 1,
    save() {},
    restore() {},
    scale() {},
    beginPath() {},
    closePath() {},
    moveTo() {},
    lineTo() {},
    arc() {},
    fill() {},
    stroke() {},
    fillRect() {},
    fillText(text) { texts.push(text) },
    measureText(text) { return { width: text.length * 20 } },
    createLinearGradient() { return { addColorStop() {} } },
  }
  return { ctx, texts }
}

describe('电学任务分享卡', () => {
  it('只包含任务名、三步状态、卡片数、日期与应用名', () => {
    const info = buildLabMissionShareInfo(
      new Date(2026, 11, 17, 12, 0, 0),
      '3 分钟电路挑战',
      [
        { title: '让灯泡亮起来', done: true },
        { title: '把电流调到 1.00 A', done: true },
        { title: '让电流减半', done: true },
      ],
      3,
    )
    expect(Object.keys(info).sort()).toEqual(['appName', 'cardCount', 'dateText', 'missionTitle', 'steps'])
    const { ctx, texts } = createMockCtx()
    drawLabMissionCard(ctx, info)
    const all = texts.join('|')
    expect(all).toContain('3 分钟电路挑战')
    expect(all).toContain('2026年12月17日 星期四')
    expect(all).toContain('已完成 3 / 3 步 · 关联 3 张知识卡')
    expect(all).toContain('第 1 步 · 让灯泡亮起来')
    expect(all).toContain('第 3 步 · 让电流减半')
    expect(all).toContain('慢记')
    expect(JSON.stringify(info)).not.toMatch(/nickname|avatar|openid|score|rank/i)
  })
})
