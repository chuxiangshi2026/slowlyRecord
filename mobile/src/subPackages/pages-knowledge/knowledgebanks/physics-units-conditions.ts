/**
 * 内置知识包：物理公式适用条件与单位（由 public/knowledgebanks/physics-units-conditions.json 转换生成，请勿手改）
 */
import type { KnowledgePack } from '@/stores/useUtils/types'

const pack: KnowledgePack = {
  "id": "physics-units-conditions",
  "name": "物理公式适用条件与单位",
  "description": "常见物理公式的适用条件、单位换算与量纲 30 条",
  "ordered": false,
  "usableAsPeg": false,
  "items": [
    {
      "id": "physics-units-conditions-1",
      "question": "速度公式 v=s/t 的适用条件与单位",
      "answer": "适用于匀速直线运动求速度，也可用于求平均速度（此时 s 为总路程、t 为总时间）；国际单位为 m/s，常用换算 1 m/s=3.6 km/h。"
    },
    {
      "id": "physics-units-conditions-2",
      "question": "加速度公式 a=Δv/Δt 的适用条件与单位",
      "answer": "适用于加速度恒定的直线运动或求平均加速度；Δv 为速度变化量，国际单位为 m/s²。"
    },
    {
      "id": "physics-units-conditions-3",
      "question": "牛顿第二定律 F=ma 的适用条件与单位",
      "answer": "适用于惯性参考系中质量不变的物体，F 为物体所受合力，方向与加速度方向相同；1 N=1 kg·m/s²。"
    },
    {
      "id": "physics-units-conditions-4",
      "question": "重力公式 G=mg 的适用条件与单位",
      "answer": "适用于地面附近或近似匀强重力场，g 随纬度和高度略有变化，通常取 9.8 N/kg；力的单位为 N。"
    },
    {
      "id": "physics-units-conditions-5",
      "question": "功的公式 W=Fs 的适用条件与单位",
      "answer": "适用于恒力作用且位移方向与力方向一致的情形；若力与位移有夹角，应取 W=Fscosθ；1 J=1 N·m。"
    },
    {
      "id": "physics-units-conditions-6",
      "question": "功率公式 P=W/t 与 P=Fv 的适用条件与单位",
      "answer": "P=W/t 求平均功率；P=Fv 适用于力与速度方向相同的瞬时功率计算；功率单位为 W，1 W=1 J/s。"
    },
    {
      "id": "physics-units-conditions-7",
      "question": "动能公式 Ek=½mv² 的单位与适用说明",
      "answer": "适用于经典力学中速度远小于光速的物体，v 为相对参考系的速度；动能单位为 J，与参考系选择有关。"
    },
    {
      "id": "physics-units-conditions-8",
      "question": "重力势能公式 Ep=mgh 的适用条件与单位",
      "answer": "适用于地面附近重力加速度近似恒定的情况，h 为相对选定零势能面的高度；单位为 J，零势能面可任选。"
    },
    {
      "id": "physics-units-conditions-9",
      "question": "动量 p=mv 的单位与动量守恒条件",
      "answer": "动量是矢量，方向与速度方向相同，单位为 kg·m/s；系统所受合外力为零时，系统总动量守恒。"
    },
    {
      "id": "physics-units-conditions-10",
      "question": "冲量 I=Ft 的单位与动量定理",
      "answer": "冲量是矢量，单位为 N·s，1 N·s=1 kg·m/s；动量定理为合外力的冲量等于物体动量的变化量。"
    },
    {
      "id": "physics-units-conditions-11",
      "question": "密度公式 ρ=m/V 的单位换算",
      "answer": "适用于均匀物体或求平均密度；国际单位为 kg/m³，1 g/cm³=1000 kg/m³。"
    },
    {
      "id": "physics-units-conditions-12",
      "question": "压强公式 p=F/S 的适用条件与单位",
      "answer": "适用于固体压强或求平均压强，S 为受力面积；1 Pa=1 N/m²，液体压强需用 p=ρgh。"
    },
    {
      "id": "physics-units-conditions-13",
      "question": "液体压强公式 p=ρgh 的适用条件",
      "answer": "适用于静止、同种、密度均匀的液体内部，h 为距液面的竖直深度；压强与容器形状无关。"
    },
    {
      "id": "physics-units-conditions-14",
      "question": "阿基米德原理 F浮=ρ液gV排 的适用条件",
      "answer": "适用于浸在液体或气体中的物体，V排 为物体排开液体的体积；物体完全浸没时 V排=V物。"
    },
    {
      "id": "physics-units-conditions-15",
      "question": "比热容公式 Q=cmΔt 的适用条件与单位",
      "answer": "适用于物质不发生物态变化的过程，Δt 为温度变化量；比热容单位为 J/(kg·°C)。"
    },
    {
      "id": "physics-units-conditions-16",
      "question": "燃料完全燃烧放热公式 Q=mq 或 Q=Vq 的单位",
      "answer": "固体或液体燃料用 Q=mq，q 单位为 J/kg；气体燃料用 Q=Vq，q 单位为 J/m³；计算按完全燃烧计。"
    },
    {
      "id": "physics-units-conditions-17",
      "question": "电流定义式 I=Q/t 的单位",
      "answer": "适用于恒定电流或求平均电流，Q 为通过导体横截面的电荷量；1 A=1 C/s。"
    },
    {
      "id": "physics-units-conditions-18",
      "question": "欧姆定律 I=U/R 的适用条件与单位",
      "answer": "适用于纯电阻电路或温度不变时的金属导体，U、I、R 针对同一段导体、同一时刻；1 Ω=1 V/A。"
    },
    {
      "id": "physics-units-conditions-19",
      "question": "电阻定律 R=ρL/S 的适用条件与单位",
      "answer": "适用于温度一定、粗细均匀的导体，L 为导体长度、S 为横截面积；电阻率 ρ 的单位为 Ω·m。"
    },
    {
      "id": "physics-units-conditions-20",
      "question": "电功公式 W=UIt 的适用条件与单位",
      "answer": "适用于任何电路求电功，U、I、t 为同一用电器同一时段的量；1 J=1 V·A·s，1 kW·h=3.6×10⁶ J。"
    },
    {
      "id": "physics-units-conditions-21",
      "question": "电功率公式 P=UI 及纯电阻推导式的适用条件",
      "answer": "P=UI 适用于任何电路；P=I²R、P=U²/R 只适用于纯电阻电路（电能全部转化为内能）。"
    },
    {
      "id": "physics-units-conditions-22",
      "question": "焦耳定律 Q=I²Rt 的适用条件与单位",
      "answer": "适用于电流通过导体产生热量的计算；在纯电阻电路中电功与电热数值相等，非纯电阻电路中电功大于电热。"
    },
    {
      "id": "physics-units-conditions-23",
      "question": "电容定义式 C=Q/U 的单位",
      "answer": "C 表示电容器储存电荷的本领，Q 为一个极板所带电荷量，U 为两极板间电压；1 F=1 C/V，常用 μF、pF。"
    },
    {
      "id": "physics-units-conditions-24",
      "question": "磁通量 Φ=BS 的适用条件与单位",
      "answer": "适用于匀强磁场且磁感线与面积垂直的情形；若磁场与面积有夹角 θ，则 Φ=BScosθ；1 Wb=1 T·m²。"
    },
    {
      "id": "physics-units-conditions-25",
      "question": "频率与周期关系 f=1/T 的单位",
      "answer": "f 表示每秒完成周期性变化的次数，T 为完成一次变化所需时间；1 Hz=1 s⁻¹。"
    },
    {
      "id": "physics-units-conditions-26",
      "question": "波速公式 v=λf 的适用条件与单位",
      "answer": "适用于机械波或电磁波的匀速传播，λ 为波长、f 为频率；波速由介质决定，频率由波源决定。"
    },
    {
      "id": "physics-units-conditions-27",
      "question": "机械效率 η=W有/W总×100% 的单位与特点",
      "answer": "η 是比值，没有单位，通常用百分数表示；由于存在额外功，η 总小于 100%。"
    },
    {
      "id": "physics-units-conditions-28",
      "question": "热力学温度与摄氏温度的换算",
      "answer": "T（K）=t（°C）+273.15；温度差 1 K 等于 1 °C，但绝对零度对应 −273.15 °C。"
    },
    {
      "id": "physics-units-conditions-29",
      "question": "标准大气压的数值与换算",
      "answer": "1 标准大气压约等于 1.013×10⁵ Pa，相当于 760 mm 水银柱产生的压强，也约等于 10.3 m 高的水柱产生的压强。"
    },
    {
      "id": "physics-units-conditions-30",
      "question": "角度与弧度的换算关系",
      "answer": "180°=π rad，1°=π/180 rad≈0.01745 rad；计算角速度、简谐运动相位时常用弧度制。"
    }
  ]
}

export default pack
