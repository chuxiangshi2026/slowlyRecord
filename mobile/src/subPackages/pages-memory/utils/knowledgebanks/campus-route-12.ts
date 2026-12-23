/**
 * 内置知识包：校园路线桩（12 桩）（由 public/knowledgebanks/campus-route-12.json 转换生成，请勿手改）
 * 本文件同时输出到 pages-knowledge 与 pages-memory（桩库）两个分包
 */
import type { KnowledgePack } from '@/stores/useUtils/types'

const pack: KnowledgePack = {
  "id": "campus-route-12",
  "name": "校园路线桩（12 桩）",
  "description": "按校园路线排列的 12 个具象地点桩",
  "ordered": true,
  "usableAsPeg": true,
  "items": [
    {
      "id": "campus-route-12-1",
      "question": "校门",
      "answer": "🏫",
      "order": 1,
      "imageUrl": "进入校园的起点"
    },
    {
      "id": "campus-route-12-2",
      "question": "门卫室",
      "answer": "🛡️",
      "order": 2,
      "imageUrl": "登记与校园安保"
    },
    {
      "id": "campus-route-12-3",
      "question": "林荫道",
      "answer": "🌳",
      "order": 3,
      "imageUrl": "通往教学区的主路"
    },
    {
      "id": "campus-route-12-4",
      "question": "教学楼",
      "answer": "📚",
      "order": 4,
      "imageUrl": "集中上课的建筑"
    },
    {
      "id": "campus-route-12-5",
      "question": "教室",
      "answer": "🪑",
      "order": 5,
      "imageUrl": "课桌与黑板"
    },
    {
      "id": "campus-route-12-6",
      "question": "图书馆",
      "answer": "📖",
      "order": 6,
      "imageUrl": "借阅与自习空间"
    },
    {
      "id": "campus-route-12-7",
      "question": "实验楼",
      "answer": "🔬",
      "order": 7,
      "imageUrl": "做实验的场所"
    },
    {
      "id": "campus-route-12-8",
      "question": "操场",
      "answer": "⚽",
      "order": 8,
      "imageUrl": "跑步与球类运动"
    },
    {
      "id": "campus-route-12-9",
      "question": "食堂",
      "answer": "🍜",
      "order": 9,
      "imageUrl": "排队打饭与就餐"
    },
    {
      "id": "campus-route-12-10",
      "question": "宿舍楼",
      "answer": "🛏️",
      "order": 10,
      "imageUrl": "学生住宿区"
    },
    {
      "id": "campus-route-12-11",
      "question": "体育馆",
      "answer": "🏀",
      "order": 11,
      "imageUrl": "室内运动场馆"
    },
    {
      "id": "campus-route-12-12",
      "question": "校园湖",
      "answer": "🌊",
      "order": 12,
      "imageUrl": "湖边小路与长椅"
    }
  ]
}

export default pack
