/**
 * 内置知识包：化学实验室安全常识（由 public/knowledgebanks/chemistry-lab-safety.json 转换生成，请勿手改）
 */
import type { KnowledgePack } from '@/stores/useUtils/types'

const pack: KnowledgePack = {
  "id": "chemistry-lab-safety",
  "name": "化学实验室安全常识",
  "description": "药品取用、加热、稀释、通风、防护与意外处理 25 条",
  "ordered": false,
  "usableAsPeg": false,
  "items": [
    {
      "id": "chemistry-lab-safety-1",
      "question": "实验室药品取用的“三不”原则",
      "answer": "不能用手接触药品，不要把鼻孔凑到容器口直接闻药品气味，不得品尝任何药品的味道。"
    },
    {
      "id": "chemistry-lab-safety-2",
      "question": "闻药品气味的正确方法",
      "answer": "用手在瓶口轻轻扇动，使极少量气体飘进鼻孔，切勿把鼻孔凑到瓶口。"
    },
    {
      "id": "chemistry-lab-safety-3",
      "question": "固体药品的取用方法",
      "answer": "粉末状固体用药匙或纸槽送入横放的试管底部再慢慢直立；块状固体用镊子夹取，沿容器内壁缓缓滑入底部。"
    },
    {
      "id": "chemistry-lab-safety-4",
      "question": "液体药品的倾倒方法",
      "answer": "取下瓶塞倒放在桌面，标签朝向手心，瓶口紧挨容器口缓慢倾倒，倒完后立即盖好瓶塞并放回原处。"
    },
    {
      "id": "chemistry-lab-safety-5",
      "question": "胶头滴管的使用规范",
      "answer": "滴加液体时滴管垂直悬空于容器口上方，不能伸入容器内，也不能接触容器内壁；用后及时清洗，专管专用。"
    },
    {
      "id": "chemistry-lab-safety-6",
      "question": "量筒的使用与读数",
      "answer": "量筒放平稳，视线与凹液面最低处保持水平；接近所需刻度时改用胶头滴管逐滴滴加；量筒不能加热，也不能作为反应容器。"
    },
    {
      "id": "chemistry-lab-safety-7",
      "question": "酒精灯的点燃与熄灭",
      "answer": "用火柴点燃酒精灯，严禁用燃着的酒精灯引燃另一盏；用完用灯帽盖灭，盖灭后轻提一下灯帽再盖紧，严禁用嘴吹灭。"
    },
    {
      "id": "chemistry-lab-safety-8",
      "question": "酒精灯内酒精的量",
      "answer": "酒精量不超过灯容积的三分之二，也不少于四分之一；添加酒精应在熄灭后进行。"
    },
    {
      "id": "chemistry-lab-safety-9",
      "question": "给试管中的液体加热",
      "answer": "液体体积不超过试管容积的三分之一，试管夹夹在距管口约三分之一处，管口斜向上约 45° 且不能对着自己或他人，先均匀预热再集中加热。"
    },
    {
      "id": "chemistry-lab-safety-10",
      "question": "给试管中的固体加热",
      "answer": "试管口略向下倾斜，防止冷凝水倒流使试管炸裂；先预热，再用酒精灯外焰集中加热。"
    },
    {
      "id": "chemistry-lab-safety-11",
      "question": "使用酒精灯加热的火焰选择",
      "answer": "用外焰加热，因为外焰温度最高；灯芯、内焰温度较低，不宜用于需要高温的实验。"
    },
    {
      "id": "chemistry-lab-safety-12",
      "question": "浓硫酸的稀释操作",
      "answer": "把浓硫酸沿器壁缓慢注入水中，并用玻璃棒不断搅拌，使热量及时散出；严禁把水倒入浓硫酸中。"
    },
    {
      "id": "chemistry-lab-safety-13",
      "question": "稀释时放出大量热的处理",
      "answer": "稀释浓硫酸等放热操作应在耐热容器中进行，缓慢操作并搅拌，必要时用冷水浴降温，不能用手直接接触容器壁。"
    },
    {
      "id": "chemistry-lab-safety-14",
      "question": "有毒或有刺激性气体实验的通风",
      "answer": "涉及氯气、二氧化硫、氨气等有刺激性或有毒气体的实验，应在通风橱中进行，并做好尾气吸收处理。"
    },
    {
      "id": "chemistry-lab-safety-15",
      "question": "实验前的个人防护",
      "answer": "进入实验室穿好实验服，必要时佩戴护目镜和手套；长发束起，不穿拖鞋，不在实验室内饮食。"
    },
    {
      "id": "chemistry-lab-safety-16",
      "question": "酸沾到皮肤上的处理",
      "answer": "立即用大量水冲洗，再涂上 3%～5% 的碳酸氢钠溶液；情况严重时及时就医。"
    },
    {
      "id": "chemistry-lab-safety-17",
      "question": "碱沾到皮肤上的处理",
      "answer": "立即用大量水冲洗，再涂上硼酸溶液；切勿用酸直接中和皮肤上的碱。"
    },
    {
      "id": "chemistry-lab-safety-18",
      "question": "酸或碱溅入眼睛的处理",
      "answer": "立即用大量清水冲洗，切勿揉眼，冲洗后尽快就医；实验室应配备洗眼器。"
    },
    {
      "id": "chemistry-lab-safety-19",
      "question": "酒精灯失火的处理",
      "answer": "立即用湿抹布或沙土覆盖灭火，不能用水浇，也不要惊慌奔跑；火势较大时使用灭火器并疏散。"
    },
    {
      "id": "chemistry-lab-safety-20",
      "question": "水银温度计打破后的处理",
      "answer": "立即开窗通风，用硫粉覆盖洒落的汞珠使其转化为硫化汞，或用纸片收集后密封处理，切勿直接用手触摸。"
    },
    {
      "id": "chemistry-lab-safety-21",
      "question": "玻璃仪器割伤的处理",
      "answer": "先清除伤口中的玻璃碎屑，用清水冲洗后止血包扎；碎玻璃应放入指定容器，不能混入普通垃圾。"
    },
    {
      "id": "chemistry-lab-safety-22",
      "question": "实验室废液的处理",
      "answer": "废液应分类倒入指定废液容器，不能随意倒入下水道；酸碱废液需中和处理后再排放。"
    },
    {
      "id": "chemistry-lab-safety-23",
      "question": "实验剩余药品的处理",
      "answer": "实验剩余药品不能放回原试剂瓶，以免污染整瓶试剂；应按要求放入指定容器或交回实验室统一处理。"
    },
    {
      "id": "chemistry-lab-safety-24",
      "question": "点燃可燃性气体前的操作",
      "answer": "点燃氢气、一氧化碳、甲烷等可燃性气体前必须检验纯度，验纯合格后才能点燃，防止发生爆炸。"
    },
    {
      "id": "chemistry-lab-safety-25",
      "question": "加热或通入可燃气体实验的安全顺序",
      "answer": "用氢气还原氧化铜等实验，应先通入氢气排尽装置内空气再加热；实验结束先停止加热，继续通氢气至冷却。"
    }
  ]
}

export default pack
