export interface SolenoidInput {
  turns: number
  lengthM: number
  current: number
  relativePermeability?: number
}

export type SolenoidStatus = 'ok' | 'off' | 'invalid'

export interface SolenoidResult {
  status: SolenoidStatus
  message: string
  fieldTesla: number
  turnsPerMeter: number
  fieldDirection: 'left' | 'right' | null
  leftPole: 'N' | 'S' | null
  rightPole: 'N' | 'S' | null
}

const MU_0 = 4 * Math.PI * 1e-7

export function solveSolenoid(input: SolenoidInput): SolenoidResult {
  const { turns, lengthM, current, relativePermeability = 1 } = input
  if (
    !Number.isFinite(turns) || turns <= 0
    || !Number.isFinite(lengthM) || lengthM <= 0
    || !Number.isFinite(current)
    || !Number.isFinite(relativePermeability) || relativePermeability < 1
  ) {
    return { status: 'invalid', message: '匝数、管长和磁导率需为正数，电流需为有限值', fieldTesla: 0, turnsPerMeter: 0, fieldDirection: null, leftPole: null, rightPole: null }
  }

  const turnsPerMeter = turns / lengthM
  if (Math.abs(current) < 1e-12) {
    return { status: 'off', message: '电流为 0，螺线管磁场消失', fieldTesla: 0, turnsPerMeter, fieldDirection: null, leftPole: null, rightPole: null }
  }

  const fieldTesla = MU_0 * turnsPerMeter * Math.abs(current) * relativePermeability
  const rightward = current > 0
  return {
    status: 'ok',
    message: `磁场方向向${rightward ? '右' : '左'}，左端为 ${rightward ? 'S' : 'N'} 极，右端为 ${rightward ? 'N' : 'S'} 极`,
    fieldTesla,
    turnsPerMeter,
    fieldDirection: rightward ? 'right' : 'left',
    leftPole: rightward ? 'S' : 'N',
    rightPole: rightward ? 'N' : 'S',
  }
}

export function getBarMagnetModel(reverse = false) {
  return {
    leftPole: (reverse ? 'S' : 'N') as 'N' | 'S',
    rightPole: (reverse ? 'N' : 'S') as 'N' | 'S',
    compassAngleDeg: reverse ? 180 : 0,
  }
}
