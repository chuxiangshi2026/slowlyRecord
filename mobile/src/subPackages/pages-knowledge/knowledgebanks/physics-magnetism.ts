/**
 * 内置知识包：磁场与电磁铁实验（由 public/knowledgebanks/physics-magnetism.json 转换生成，请勿手改）
 */
import type { KnowledgePack } from '@/stores/useUtils/types'

const pack: KnowledgePack = {
  "id": "physics-magnetism",
  "name": "磁场与电磁铁实验",
  "description": "磁极、磁感线、通电螺线管、电磁铁与电磁感应 20 条",
  "ordered": false,
  "usableAsPeg": false,
  "items": [
    {
      "id": "physics-magnetism-1",
      "question": "磁场方向如何规定",
      "answer": "在磁场中的某一点，小磁针静止时 N 极所指的方向，就是该点的磁场方向。",
      "simulationId": "magnetism-bar"
    },
    {
      "id": "physics-magnetism-2",
      "question": "磁极间的相互作用规律",
      "answer": "同名磁极相互排斥，异名磁极相互吸引。",
      "simulationId": "magnetism-bar"
    },
    {
      "id": "physics-magnetism-3",
      "question": "磁感线的特点",
      "answer": "磁感线是描述磁场的假想曲线；在磁体外部，从 N 极出发回到 S 极；磁感线不相交，越密处磁场越强。",
      "simulationId": "magnetism-bar"
    },
    {
      "id": "physics-magnetism-4",
      "question": "通电螺线管磁场方向与电流方向的关系",
      "answer": "电流方向改变时，螺线管的磁场方向和两端磁极也随之对调；可用右手螺旋定则判断。",
      "simulationId": "magnetism-electromagnet"
    },
    {
      "id": "physics-magnetism-5",
      "question": "右手螺旋定则",
      "answer": "用右手握住螺线管，让四指指向电流方向，大拇指所指的一端就是螺线管的 N 极。",
      "simulationId": "magnetism-electromagnet"
    },
    {
      "id": "physics-magnetism-6",
      "question": "长直通电螺线管内部的磁感应强度",
      "answer": "可近似表示为 B = μ₀μᵣnI，其中 n 为单位长度匝数；匝数越密、电流越大，磁场越强。",
      "extras": {
        "μ₀": "真空磁导率，约 4π×10⁻⁷ T·m/A"
      },
      "simulationId": "magnetism-electromagnet"
    },
    {
      "id": "physics-magnetism-7",
      "question": "在螺线管中插入铁芯后的影响",
      "answer": "铁磁材料的相对磁导率较大，可使磁场显著增强；退出电流后，软铁芯的剩磁通常很弱。",
      "simulationId": "magnetism-electromagnet"
    },
    {
      "id": "physics-magnetism-8",
      "question": "电磁感应现象",
      "answer": "闭合电路的一部分导体在磁场中做切割磁感线运动，或穿过闭合回路的磁通量发生变化时，回路中会产生感应电流。",
      "extras": {
        "能量转化": "机械能转化为电能"
      }
    },
    {
      "id": "physics-magnetism-9",
      "question": "地磁场与指南针",
      "answer": "地球周围存在地磁场，小磁针静止时 N 极大致指向地理北方（地磁南极附近），指南针利用地磁场指示方向。"
    },
    {
      "id": "physics-magnetism-10",
      "question": "磁化与去磁",
      "answer": "使原来没有磁性的物体获得磁性的过程叫磁化；高温、剧烈敲击或反向磁场可使磁性减弱或消失。"
    },
    {
      "id": "physics-magnetism-11",
      "question": "硬磁材料与软磁材料",
      "answer": "硬磁材料磁化后不易退磁，常用于制造永磁体；软磁材料容易磁化和退磁，常用于制造电磁铁铁芯和变压器铁芯。"
    },
    {
      "id": "physics-magnetism-12",
      "question": "电流的磁效应（奥斯特实验）",
      "answer": "通电导线周围存在磁场，电流的磁场方向与电流方向有关；该现象由奥斯特首先发现。"
    },
    {
      "id": "physics-magnetism-13",
      "question": "直线电流的安培定则",
      "answer": "用右手握住导线，大拇指指向电流方向，四指弯曲的方向就是磁感线环绕的方向。"
    },
    {
      "id": "physics-magnetism-14",
      "question": "磁场对通电导线的作用",
      "answer": "通电导线在磁场中受到力的作用，力的方向与电流方向和磁场方向有关，可用左手定则判断。"
    },
    {
      "id": "physics-magnetism-15",
      "question": "电动机的工作原理",
      "answer": "电动机利用通电线圈在磁场中受力转动的原理工作，把电能转化为机械能；换向器使线圈能持续转动。"
    },
    {
      "id": "physics-magnetism-16",
      "question": "发电机的工作原理",
      "answer": "发电机利用电磁感应原理工作，把机械能转化为电能；线圈在磁场中转动产生感应电流。"
    },
    {
      "id": "physics-magnetism-17",
      "question": "影响电磁铁磁性强弱的因素",
      "answer": "电磁铁磁性强弱与电流大小、线圈匝数以及有无铁芯有关；电流越大、匝数越多、插入铁芯，磁性越强。"
    },
    {
      "id": "physics-magnetism-18",
      "question": "电磁继电器的作用",
      "answer": "电磁继电器利用低电压、弱电流控制高电压、强电流电路，可实现远程控制和自动控制，起保护和开关作用。"
    },
    {
      "id": "physics-magnetism-19",
      "question": "产生感应电流的条件",
      "answer": "闭合电路的一部分导体在磁场中做切割磁感线运动，或穿过闭合回路的磁通量发生变化时，电路中产生感应电流。"
    },
    {
      "id": "physics-magnetism-20",
      "question": "话筒与扬声器的工作原理",
      "answer": "话筒把声信号转化为电信号，利用电磁感应；扬声器把电信号转化为声信号，利用通电导体在磁场中受力振动。"
    }
  ]
}

export default pack
