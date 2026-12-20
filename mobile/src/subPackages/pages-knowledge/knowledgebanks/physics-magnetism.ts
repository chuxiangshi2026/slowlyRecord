/**
 * 内置知识包：磁场与电磁铁实验（由 public/knowledgebanks/physics-magnetism.json 转换生成，请勿手改）
 */
import type { KnowledgePack } from '@/stores/useUtils/types'

const pack: KnowledgePack = {
  "id": "physics-magnetism",
  "name": "磁场与电磁铁实验",
  "description": "磁极、磁感线、通电螺线管与电磁铁 8 条",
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
    }
  ]
}

export default pack
