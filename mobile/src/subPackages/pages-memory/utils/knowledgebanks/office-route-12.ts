/**
 * 内置知识包：办公室路线桩（12 桩）（由 public/knowledgebanks/office-route-12.json 转换生成，请勿手改）
 * 本文件同时输出到 pages-knowledge 与 pages-memory（桩库）两个分包
 */
import type { KnowledgePack } from '@/stores/useUtils/types'

const pack: KnowledgePack = {
  "id": "office-route-12",
  "name": "办公室路线桩（12 桩）",
  "description": "按办公室动线排列的 12 个具象地点桩",
  "ordered": true,
  "usableAsPeg": true,
  "items": [
    {
      "id": "office-route-12-1",
      "question": "公司大门",
      "answer": "🚪",
      "order": 1,
      "imageUrl": "进门第一站，刷卡通过闸机"
    },
    {
      "id": "office-route-12-2",
      "question": "前台",
      "answer": "🛎️",
      "order": 2,
      "imageUrl": "访客登记与接待处"
    },
    {
      "id": "office-route-12-3",
      "question": "电梯厅",
      "answer": "🛗",
      "order": 3,
      "imageUrl": "等候电梯、上下楼"
    },
    {
      "id": "office-route-12-4",
      "question": "办公工位",
      "answer": "💻",
      "order": 4,
      "imageUrl": "自己的电脑和桌面"
    },
    {
      "id": "office-route-12-5",
      "question": "打印机",
      "answer": "🖨️",
      "order": 5,
      "imageUrl": "复印打印文件"
    },
    {
      "id": "office-route-12-6",
      "question": "会议室",
      "answer": "📊",
      "order": 6,
      "imageUrl": "开会与讨论项目"
    },
    {
      "id": "office-route-12-7",
      "question": "茶水间",
      "answer": "☕",
      "order": 7,
      "imageUrl": "接水、泡茶与短暂休息"
    },
    {
      "id": "office-route-12-8",
      "question": "文件柜",
      "answer": "🗄️",
      "order": 8,
      "imageUrl": "存放合同和档案"
    },
    {
      "id": "office-route-12-9",
      "question": "休息区",
      "answer": "🛋️",
      "order": 9,
      "imageUrl": "沙发与落地窗"
    },
    {
      "id": "office-route-12-10",
      "question": "经理办公室",
      "answer": "👔",
      "order": 10,
      "imageUrl": "部门负责人办公处"
    },
    {
      "id": "office-route-12-11",
      "question": "财务室",
      "answer": "💰",
      "order": 11,
      "imageUrl": "报销与财务核算"
    },
    {
      "id": "office-route-12-12",
      "question": "楼顶露台",
      "answer": "🌇",
      "order": 12,
      "imageUrl": "下班前看城市日落"
    }
  ]
}

export default pack
