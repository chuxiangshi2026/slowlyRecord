export type RefractionStatus = 'ok' | 'total-internal-reflection' | 'invalid'

export interface RefractionInput {
  incidenceDeg: number
  n1: number
  n2: number
}

export interface RefractionResult {
  status: RefractionStatus
  message: string
  reflectedDeg: number
  refractedDeg: number | null
  criticalDeg: number | null
}

export type LensStatus = 'real' | 'virtual' | 'at-infinity' | 'invalid'

export interface ThinLensInput {
  focalLength: number
  objectDistance: number
}

export interface ThinLensResult {
  status: LensStatus
  message: string
  imageDistance: number | null
  magnification: number | null
  imageReal: boolean
  inverted: boolean
  enlarged: boolean
}

const EPS = 1e-9
const toRad = (deg: number) => deg * Math.PI / 180
const toDeg = (rad: number) => rad * 180 / Math.PI

export function solveRefraction(input: RefractionInput): RefractionResult {
  const { incidenceDeg, n1, n2 } = input
  if (
    !Number.isFinite(incidenceDeg) || incidenceDeg < 0 || incidenceDeg > 90
    || !Number.isFinite(n1) || !Number.isFinite(n2) || n1 <= 0 || n2 <= 0
  ) {
    return { status: 'invalid', message: '入射角需为 0~90°，折射率需为大于 0 的有限值', reflectedDeg: 0, refractedDeg: null, criticalDeg: null }
  }

  const criticalDeg = n1 > n2 ? toDeg(Math.asin(n2 / n1)) : null
  const sinRefracted = n1 / n2 * Math.sin(toRad(incidenceDeg))
  if (sinRefracted > 1 + EPS) {
    return {
      status: 'total-internal-reflection',
      message: `发生全反射：入射角 ${incidenceDeg.toFixed(1)}° 超过临界角 ${criticalDeg!.toFixed(1)}°`,
      reflectedDeg: incidenceDeg,
      refractedDeg: null,
      criticalDeg,
    }
  }

  const refractedDeg = toDeg(Math.asin(Math.min(1, sinRefracted)))
  return {
    status: 'ok',
    message: refractedDeg < incidenceDeg - EPS
      ? '折射光线向法线偏折（光密介质中折射角更小）'
      : refractedDeg > incidenceDeg + EPS
        ? '折射光线远离法线偏折（光密介质中折射角更小）'
        : '垂直入射，折射方向不变',
    reflectedDeg: incidenceDeg,
    refractedDeg,
    criticalDeg,
  }
}

export function solveThinLens(input: ThinLensInput): ThinLensResult {
  const { focalLength: f, objectDistance: u } = input
  if (!Number.isFinite(f) || !Number.isFinite(u) || f <= 0 || u <= 0) {
    return { status: 'invalid', message: '焦距与物距必须为正数', imageDistance: null, magnification: null, imageReal: false, inverted: false, enlarged: false }
  }
  if (Math.abs(u - f) < EPS) {
    return { status: 'at-infinity', message: '物距等于焦距，折射光线平行，像在无穷远处', imageDistance: null, magnification: null, imageReal: false, inverted: false, enlarged: false }
  }

  const v = f * u / (u - f)
  const m = -v / u
  const imageReal = v > 0
  return {
    status: imageReal ? 'real' : 'virtual',
    message: imageReal
      ? `${m < 0 ? '倒立' : '正立'}${Math.abs(m) > 1 + EPS ? '放大' : Math.abs(m) < 1 - EPS ? '缩小' : '等大'}实像`
      : `${m > 0 ? '正立' : '倒立'}${Math.abs(m) > 1 + EPS ? '放大' : '缩小'}虚像`,
    imageDistance: v,
    magnification: m,
    imageReal,
    inverted: m < 0,
    enlarged: Math.abs(m) > 1 + EPS,
  }
}
