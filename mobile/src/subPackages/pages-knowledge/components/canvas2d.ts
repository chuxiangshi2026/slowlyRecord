import { nextTick } from 'vue'

export const LAB_W = 640
export const LAB_H = 360

export interface LabCanvas {
  node: any
  ctx: CanvasRenderingContext2D
  width: number
  height: number
  dpr: number
}

export async function createLabCanvas(instance: unknown, id: string): Promise<LabCanvas> {
  const info: any = (uni as any).getWindowInfo ? (uni as any).getWindowInfo() : uni.getSystemInfoSync()
  const width = Math.floor((info.windowWidth || 375) * (678 / 750))
  const height = Math.round(width * LAB_H / LAB_W)
  const dpr = info.pixelRatio || 2
  await nextTick()
  const node = await new Promise<any>((resolve, reject) => {
    const query = uni.createSelectorQuery().in((instance as any)?.proxy) as any
    query.select(`#${id}`).fields({ node: true, size: true }).exec((res: any[]) => {
      if (res?.[0]?.node) resolve(res[0].node)
      else reject(new Error('canvas 节点获取失败'))
    })
  })
  return { node, ctx: node.getContext('2d') as CanvasRenderingContext2D, width, height, dpr }
}

export function prepareLabCanvas(canvas: LabCanvas, background: string) {
  const { node, ctx, width, height, dpr } = canvas
  node.width = Math.round(width * dpr)
  node.height = Math.round(height * dpr)
  const scale = dpr * width / LAB_W
  ctx.scale(scale, scale)
  ctx.fillStyle = background
  ctx.fillRect(0, 0, LAB_W, LAB_H)
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'
}

export function canvasLine(ctx: CanvasRenderingContext2D, points: number[][], color: string, width = 2, dash: number[] = []) {
  if (points.length < 2) return
  ctx.save()
  ctx.beginPath()
  ctx.moveTo(points[0][0], points[0][1])
  for (let i = 1; i < points.length; i++) ctx.lineTo(points[i][0], points[i][1])
  ctx.strokeStyle = color
  ctx.lineWidth = width
  ctx.setLineDash(dash)
  ctx.stroke()
  ctx.restore()
}

export function canvasText(ctx: CanvasRenderingContext2D, text: string, x: number, y: number, color: string, align: CanvasTextAlign = 'center', font = '14px sans-serif') {
  ctx.fillStyle = color
  ctx.font = font
  ctx.textAlign = align
  ctx.textBaseline = 'alphabetic'
  ctx.fillText(text, x, y)
}
