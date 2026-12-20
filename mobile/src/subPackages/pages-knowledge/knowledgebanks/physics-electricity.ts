/**
 * 内置知识包：电学基础与电路实验（由 public/knowledgebanks/physics-electricity.json 转换生成，请勿手改）
 */
import type { KnowledgePack } from '@/stores/useUtils/types'

const pack: KnowledgePack = {
  "id": "physics-electricity",
  "name": "电学基础与电路实验",
  "description": "电路、串并联、开关、短路、欧姆定律与电表使用 14 条",
  "ordered": false,
  "usableAsPeg": false,
  "items": [
    {
      "id": "physics-electricity-1",
      "question": "构成闭合电路的四个基本部分",
      "answer": "电源、用电器、导线和开关。",
      "extras": {
        "说明": "电源提供电能，用电器消耗电能，导线输送电能，开关控制通断。"
      },
      "simulationId": "circuit-switch"
    },
    {
      "id": "physics-electricity-2",
      "question": "电路的三种状态",
      "answer": "通路（闭合回路）、断路（某处断开，无电流）、短路（电流不经过用电器直接由电源两极连通）。",
      "extras": {
        "安全提示": "电源短路时电流很大，会损坏电源甚至引发火灾，实验中要避免。"
      },
      "simulationId": "circuit-short"
    },
    {
      "id": "physics-electricity-3",
      "question": "串联电路的电流规律",
      "answer": "串联电路中电流处处相等：I=I₁=I₂。",
      "simulationId": "circuit-series"
    },
    {
      "id": "physics-electricity-4",
      "question": "串联电路的电压与电阻规律",
      "answer": "总电压等于各用电器两端电压之和：U=U₁+U₂；总电阻等于各电阻之和：R=R₁+R₂。",
      "simulationId": "circuit-series"
    },
    {
      "id": "physics-electricity-5",
      "question": "并联电路的电压规律",
      "answer": "并联电路各支路两端的电压相等，且等于电源电压：U=U₁=U₂。",
      "simulationId": "circuit-parallel"
    },
    {
      "id": "physics-electricity-6",
      "question": "并联电路的电流与电阻规律",
      "answer": "干路电流等于各支路电流之和：I=I₁+I₂；总电阻的倒数等于各支路电阻倒数之和：1/R=1/R₁+1/R₂（两电阻并联 R=R₁R₂/(R₁+R₂)）。",
      "simulationId": "circuit-parallel"
    },
    {
      "id": "physics-electricity-7",
      "question": "欧姆定律",
      "answer": "导体中的电流跟导体两端的电压成正比，跟导体的电阻成反比：I=U/R。",
      "simulationId": "circuit-ohm"
    },
    {
      "id": "physics-electricity-8",
      "question": "滑动变阻器在电路中的作用",
      "answer": "通过改变接入电路的电阻丝长度来改变电阻，从而改变电路中的电流和用电器两端电压；闭合开关前滑片应置于阻值最大处。",
      "simulationId": "circuit-ohm"
    },
    {
      "id": "physics-electricity-9",
      "question": "电流表的使用规则",
      "answer": "电流表必须与被测用电器串联；电流从正接线柱流入、负接线柱流出；所测电流不能超过量程；绝对不允许不经用电器直接接在电源两极。",
      "simulationId": "circuit-series"
    },
    {
      "id": "physics-electricity-10",
      "question": "电压表的使用规则",
      "answer": "电压表必须与被测用电器并联；电流从正接线柱流入、负接线柱流出；所测电压不能超过量程。",
      "simulationId": "circuit-parallel"
    },
    {
      "id": "physics-electricity-11",
      "question": "伏安法测电阻的原理与步骤",
      "answer": "原理 R=U/I：用电压表测待测电阻两端电压 U，用电流表测通过它的电流 I，计算 R；多次测量求平均值以减小误差。"
    },
    {
      "id": "physics-electricity-12",
      "question": "串联与并联开关的控制特点",
      "answer": "串联电路中开关控制整个电路；并联电路中干路开关控制整个电路，支路开关只控制所在支路。",
      "simulationId": "circuit-switch"
    },
    {
      "id": "physics-electricity-13",
      "question": "用电器两端被导线直接连接（局部短路）",
      "answer": "被短接的用电器两端电压为 0、无电流通过，不工作；其余串联用电器电流增大。",
      "simulationId": "circuit-short"
    },
    {
      "id": "physics-electricity-14",
      "question": "影响电阻大小的因素",
      "answer": "导体的电阻与材料、长度和横截面积有关；同种材料、同温度下，导体越长电阻越大，横截面积越大电阻越小。",
      "simulationId": "circuit-ohm"
    }
  ]
}

export default pack
