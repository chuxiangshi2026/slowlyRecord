/**
 * 内置知识包：光学基础与成像实验（由 public/knowledgebanks/physics-optics.json 转换生成，请勿手改）
 */
import type { KnowledgePack } from '@/stores/useUtils/types'

const pack: KnowledgePack = {
  "id": "physics-optics",
  "name": "光学基础与成像实验",
  "description": "反射、折射、全反射、平面镜与凸透镜成像 8 条",
  "ordered": false,
  "usableAsPeg": false,
  "items": [
    {
      "id": "physics-optics-1",
      "question": "光的反射定律",
      "answer": "反射光线、入射光线和法线在同一平面内；反射光线与入射光线分居法线两侧，反射角等于入射角。",
      "simulationId": "optics-reflection"
    },
    {
      "id": "physics-optics-2",
      "question": "光从空气斜射入玻璃时的偏折方向",
      "answer": "折射角小于入射角，折射光线向法线偏折。",
      "extras": {
        "公式": "n₁sinθ₁ = n₂sinθ₂"
      },
      "simulationId": "optics-refraction"
    },
    {
      "id": "physics-optics-3",
      "question": "发生全反射的条件",
      "answer": "光从光密介质射向光疏介质，且入射角大于临界角；此时折射光线消失，全部按反射规律返回。",
      "extras": {
        "临界角": "sin C = n₂/n₁（n₁ > n₂）"
      },
      "simulationId": "optics-refraction"
    },
    {
      "id": "physics-optics-4",
      "question": "平面镜成像的特点",
      "answer": "成正立、等大的虚像；像与物体到镜面的距离相等，像与物的连线垂直于镜面，左右相反。",
      "simulationId": "optics-reflection"
    },
    {
      "id": "physics-optics-5",
      "question": "薄透镜成像公式",
      "answer": "1/f = 1/u + 1/v；横向放大率 m = -v/u，负号表示倒立，绝对值大于 1 表示放大。",
      "simulationId": "optics-lens"
    },
    {
      "id": "physics-optics-6",
      "question": "凸透镜物距大于二倍焦距时的成像",
      "answer": "u > 2f 时，f < v < 2f，成倒立、缩小的实像，可用于照相机。",
      "simulationId": "optics-lens"
    },
    {
      "id": "physics-optics-7",
      "question": "凸透镜物距在一倍与二倍焦距之间的成像",
      "answer": "f < u < 2f 时，v > 2f，成倒立、放大的实像，可用于投影仪。",
      "simulationId": "optics-lens"
    },
    {
      "id": "physics-optics-8",
      "question": "凸透镜物距小于焦距时的成像",
      "answer": "u < f 时，成同侧、正立、放大的虚像，可用于放大镜；物距等于焦距时，折射光线平行，像在无穷远处。",
      "simulationId": "optics-lens"
    }
  ]
}

export default pack
