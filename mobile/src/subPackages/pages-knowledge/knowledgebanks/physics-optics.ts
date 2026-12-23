/**
 * 内置知识包：光学基础与成像实验（由 public/knowledgebanks/physics-optics.json 转换生成，请勿手改）
 */
import type { KnowledgePack } from '@/stores/useUtils/types'

const pack: KnowledgePack = {
  "id": "physics-optics",
  "name": "光学基础与成像实验",
  "description": "反射、折射、全反射、平面镜与凸透镜成像 20 条",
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
    },
    {
      "id": "physics-optics-9",
      "question": "光在均匀介质中的传播",
      "answer": "光在同种均匀介质中沿直线传播，影子、小孔成像、日食和月食都可用此解释。"
    },
    {
      "id": "physics-optics-10",
      "question": "真空中的光速",
      "answer": "光在真空中的传播速度约为 3.0×10⁸ m/s，在空气中近似相同，在水中约为真空中的 3/4，在玻璃中约为 2/3。"
    },
    {
      "id": "physics-optics-11",
      "question": "小孔成像的特点",
      "answer": "物体通过小孔在光屏上成倒立的实像，像的形状与孔的形状无关；像的大小由物距和像距的比例决定。"
    },
    {
      "id": "physics-optics-12",
      "question": "光的色散",
      "answer": "白光经三棱镜后分解为红、橙、黄、绿、蓝、靛、紫七色光，说明白光由多种色光组成。"
    },
    {
      "id": "physics-optics-13",
      "question": "红外线与紫外线的特点与应用",
      "answer": "红外线热效应显著，可用于红外加热、遥控和夜视；紫外线能杀菌、使荧光物质发光，但过量照射会伤害皮肤和眼睛。"
    },
    {
      "id": "physics-optics-14",
      "question": "镜面反射与漫反射",
      "answer": "镜面反射的反射面光滑，反射光线集中；漫反射的反射面粗糙，反射光线射向各个方向，二者都遵循光的反射定律。"
    },
    {
      "id": "physics-optics-15",
      "question": "凹透镜对光的作用",
      "answer": "凹透镜对光有发散作用，平行于主光轴的光经凹透镜后折射光线的反向延长线过虚焦点。"
    },
    {
      "id": "physics-optics-16",
      "question": "凹透镜成像规律",
      "answer": "凹透镜对任何位置的物体都成正立、缩小的虚像，像与物同侧，像距小于物距。"
    },
    {
      "id": "physics-optics-17",
      "question": "眼睛成像与近视矫正",
      "answer": "晶状体和角膜相当于凸透镜，视网膜相当于光屏，成倒立、缩小的实像；近视眼像成在视网膜前，需佩戴凹透镜矫正。"
    },
    {
      "id": "physics-optics-18",
      "question": "远视矫正与放大镜",
      "answer": "远视眼像成在视网膜后，需佩戴凸透镜矫正；放大镜利用物距小于焦距时成正立、放大虚像的原理。"
    },
    {
      "id": "physics-optics-19",
      "question": "显微镜与望远镜的成像原理",
      "answer": "显微镜由物镜和目镜组成，物镜成倒立放大实像、目镜再放大；望远镜物镜成倒立缩小实像、目镜起放大作用。"
    },
    {
      "id": "physics-optics-20",
      "question": "光的三原色与颜料三原色",
      "answer": "光的三原色是红、绿、蓝，混合可得白光；颜料三原色是红、黄、蓝，混合后颜色变暗。"
    }
  ]
}

export default pack
