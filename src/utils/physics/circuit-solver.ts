import type {
  CircuitComponent,
  CircuitSolution,
  CircuitStatus,
  ComponentReading,
} from './circuit-types'

const EPS = 1e-9

function emptyResult(status: CircuitStatus, message: string, components: readonly CircuitComponent[]): CircuitSolution {
  const readings: Record<string, ComponentReading> = {}
  for (const c of components) {
    readings[c.id] = { id: c.id, type: c.type, current: 0, voltage: 0, power: 0, ...(c.type === 'lamp' ? { brightness: 0 } : {}) }
  }
  return {
    status,
    message,
    totalVoltage: 0,
    totalCurrent: 0,
    totalResistance: 0,
    readings,
    nodeVoltages: {},
  }
}

function gaussianSolve(matrix: number[][], rhs: number[]): number[] | null {
  const n = rhs.length
  const a = matrix.map((row, i) => [...row, rhs[i]])
  for (let col = 0; col < n; col++) {
    let pivot = col
    for (let r = col + 1; r < n; r++) {
      if (Math.abs(a[r][col]) > Math.abs(a[pivot][col])) pivot = r
    }
    if (Math.abs(a[pivot][col]) < 1e-10) return null
    if (pivot !== col) {
      const tmp = a[pivot]
      a[pivot] = a[col]
      a[col] = tmp
    }
    const div = a[col][col]
    for (let c = col; c <= n; c++) a[col][c] /= div
    for (let r = 0; r < n; r++) {
      if (r === col) continue
      const factor = a[r][col]
      if (Math.abs(factor) < EPS) continue
      for (let c = col; c <= n; c++) a[r][c] -= factor * a[col][c]
    }
  }
  return a.map((row) => row[n])
}

function findZeroResistanceShort(components: readonly CircuitComponent[], batteries: readonly CircuitComponent[]): boolean {
  const parent = new Map<string, string>()
  const find = (x: string): string => {
    let root = x
    while (parent.get(root) !== root) root = parent.get(root)!
    let cur = x
    while (cur !== root) {
      const next = parent.get(cur)!
      parent.set(cur, root)
      cur = next
    }
    return root
  }
  const union = (a: string, b: string) => {
    const ra = find(a)
    const rb = find(b)
    if (ra !== rb) parent.set(ra, rb)
  }
  for (const c of components) {
    parent.set(c.from, c.from)
    parent.set(c.to, c.to)
  }
  for (const c of components) {
    if (c.type === 'wire' || c.type === 'ammeter' || (c.type === 'switch' && c.closed)) {
      union(c.from, c.to)
    }
  }
  return batteries.some((b) => find(b.from) === find(b.to))
}

/**
 * 直流稳态节点电压法（MNA）求解：
 * - 导线、闭合开关、电流表视为 0V 理想支路；电压表与断开开关视为开路。
 * - 短路 / 断路 / 无解 / 参数非法均返回结构化状态，不产生 NaN/Infinity。
 */
export function solveCircuit(components: readonly CircuitComponent[]): CircuitSolution {
  if (!components.length) return emptyResult('open', '电路为空，请添加元件', components)

  for (const c of components) {
    if (!c.id || !c.from || !c.to || c.from === c.to) {
      if (c.from === c.to && c.type !== 'wire') {
        return emptyResult('invalid', `元件 ${c.id || '(未命名)'} 两端接在同一节点`, components)
      }
    }
    if ((c.type === 'resistor' || c.type === 'lamp') && (!(Number(c.resistance) > 0) || !Number.isFinite(c.resistance))) {
      return emptyResult('invalid', `元件 ${c.id} 电阻必须为大于 0 的有限值`, components)
    }
    if (c.type === 'battery' && (!(Number(c.voltage) > 0) || !Number.isFinite(c.voltage))) {
      return emptyResult('invalid', `电池 ${c.id} 电压必须为大于 0 的有限值`, components)
    }
  }

  const batteries = components.filter((c) => c.type === 'battery')
  if (batteries.length === 0) {
    return emptyResult('open', '电路中没有电源，电流为 0', components)
  }

  if (findZeroResistanceShort(components, batteries)) {
    return emptyResult('short', '电源被理想导线直接短接，电流过大！请断开短路支路', components)
  }

  const ground = batteries[0].to
  const nodeSet = new Set<string>()
  for (const c of components) {
    if (c.from !== ground) nodeSet.add(c.from)
    if (c.to !== ground) nodeSet.add(c.to)
  }
  const nodes = Array.from(nodeSet)
  const nodeIndex = new Map(nodes.map((id, i) => [id, i]))

  const voltageSources = components.filter(
    (c) => c.type === 'battery' || c.type === 'wire' || c.type === 'ammeter' || (c.type === 'switch' && c.closed),
  )
  const n = nodes.length + voltageSources.length
  if (n === 0) return emptyResult('open', '没有闭合回路，电流为 0', components)

  const A = Array.from({ length: n }, () => Array<number>(n).fill(0))
  const rhs = Array<number>(n).fill(0)

  const stampConductance = (from: string, to: string, g: number) => {
    const f = nodeIndex.get(from)
    const t = nodeIndex.get(to)
    if (f !== undefined) A[f][f] += g
    if (t !== undefined) A[t][t] += g
    if (f !== undefined && t !== undefined) {
      A[f][t] -= g
      A[t][f] -= g
    }
  }

  for (const c of components) {
    if (c.type === 'resistor' || c.type === 'lamp') {
      stampConductance(c.from, c.to, 1 / (c.resistance as number))
    }
  }

  voltageSources.forEach((c, sIdx) => {
    const i = nodes.length + sIdx
    const f = nodeIndex.get(c.from)
    const t = nodeIndex.get(c.to)
    if (f !== undefined) {
      A[f][i] += 1
      A[i][f] += 1
    }
    if (t !== undefined) {
      A[t][i] -= 1
      A[i][t] -= 1
    }
    rhs[i] = c.type === 'battery' ? (c.voltage as number) : 0
  })

  const x = gaussianSolve(A, rhs)
  if (!x) {
    return emptyResult('unsolvable', '电路存在无约束回路或相互冲突的理想电源，无法求解', components)
  }

  const nodeVoltages: Record<string, number> = { [ground]: 0 }
  for (const [id, idx] of nodeIndex) nodeVoltages[id] = x[idx]

  const readings: Record<string, ComponentReading> = {}
  voltageSources.forEach((c, sIdx) => {
    const branchCurrent = x[nodes.length + sIdx]
    const fromV = nodeVoltages[c.from] ?? 0
    const toV = nodeVoltages[c.to] ?? 0
    const voltage = fromV - toV
    if (c.type === 'battery') {
      const discharge = -branchCurrent
      readings[c.id] = { id: c.id, type: c.type, current: discharge, voltage, power: -voltage * discharge }
    } else {
      readings[c.id] = { id: c.id, type: c.type, current: branchCurrent, voltage, power: voltage * branchCurrent }
    }
  })

  for (const c of components) {
    if (readings[c.id]) continue
    const fromV = nodeVoltages[c.from] ?? 0
    const toV = nodeVoltages[c.to] ?? 0
    const voltage = fromV - toV
    if (c.type === 'resistor' || c.type === 'lamp') {
      const r = c.resistance as number
      const current = voltage / r
      const power = voltage * current
      readings[c.id] = {
        id: c.id,
        type: c.type,
        current,
        voltage,
        power,
        ...(c.type === 'lamp' ? { brightness: Math.max(0, Math.min(1, power / (c.ratedPower ?? 5))) } : {}),
      }
    } else if (c.type === 'voltmeter' || (c.type === 'switch' && !c.closed)) {
      readings[c.id] = { id: c.id, type: c.type, current: 0, voltage, power: 0 }
    }
  }

  const allFinite = Object.values(readings).every((r) =>
    Number.isFinite(r.current) && Number.isFinite(r.voltage) && Number.isFinite(r.power),
  )
  if (!allFinite) {
    return emptyResult('unsolvable', '数值求解出现非有限结果', components)
  }

  const totalVoltage = batteries[0].voltage ?? 0
  const totalCurrent = batteries.reduce((sum, b) => sum + (readings[b.id]?.current ?? 0), 0)
  const status: CircuitStatus = Math.abs(totalCurrent) < EPS ? 'open' : 'ok'
  const totalResistance = Math.abs(totalCurrent) >= EPS ? totalVoltage / totalCurrent : 0
  const message = status === 'open'
    ? '回路未闭合，电流为 0（断路）'
    : `回路导通，电源输出电流 ${totalCurrent.toFixed(3)} A`

  return {
    status,
    message,
    totalVoltage,
    totalCurrent,
    totalResistance,
    readings,
    nodeVoltages,
  }
}
