export type CircuitComponentType =
  | 'battery'
  | 'resistor'
  | 'lamp'
  | 'switch'
  | 'wire'
  | 'ammeter'
  | 'voltmeter'

export interface CircuitComponent {
  id: string
  type: CircuitComponentType
  /** 高电位端（电池正极） */
  from: string
  /** 低电位端（电池负极） */
  to: string
  /** 电阻 / 灯泡阻值（Ω，固定电阻近似） */
  resistance?: number
  /** 电池电动势（V） */
  voltage?: number
  /** 开关是否闭合 */
  closed?: boolean
  /** 灯泡额定功率（W，默认 5W） */
  ratedPower?: number
}

export type CircuitStatus = 'ok' | 'open' | 'short' | 'unsolvable' | 'invalid'

export interface ComponentReading {
  id: string
  type: CircuitComponentType
  /** 从 from → to 的支路电流（A）；电池内部为 to → from 放电时取负值 */
  current: number
  /** from → to 的电压（V） */
  voltage: number
  /** 消耗功率（W）；电池对外输出为正时取负值 */
  power: number
  /** 灯泡亮度 0~1 */
  brightness?: number
}

export interface CircuitSolution {
  status: CircuitStatus
  message: string
  totalVoltage: number
  totalCurrent: number
  totalResistance: number
  readings: Record<string, ComponentReading>
  nodeVoltages: Record<string, number>
}
