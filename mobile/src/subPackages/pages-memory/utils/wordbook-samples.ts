/**
 * 内置示例词集（生成产物，勿手改；重新生成：node scripts/gen-wordbook-samples.cjs）
 *
 * 原五本示例 + scripts/data/wordbook-samples-extra.json 追加示例。
 * 页面 note 记录词根来源与派生链，词条 note 记录单个词的构词关系。
 * 首次进入词集时播种，用户删除或编辑归入「我的词集」后不再自动恢复。
 */
import type { LanguageCode } from '@/utils/language'

export interface WordBookSampleWord {
  entryId: string
  text: string
  explains: string
  phonetic?: string
  freq?: number
  note?: string
  examples?: { english: string; chinese: string }[]
  memoryTip?: string
}

export interface WordBookSamplePage {
  keyType: 'letters' | 'root' | 'prefix' | 'suffix' | 'phonetic' | 'text'
  keyValue: string
  keyDescription?: string
  note?: string
  language?: LanguageCode
  words: WordBookSampleWord[]
}

export interface WordBookSampleChapter {
  name: string
  pages: WordBookSamplePage[]
}

export interface WordBookSampleBook {
  name: string
  desc: string
  language?: LanguageCode
  chapters: WordBookSampleChapter[]
}

export const WORDBOOK_SAMPLES: WordBookSampleBook[] = [
  {
    "name": "词根册",
    "desc": "先高频核心词根（act/form/port），再进阶词根；派生越多的排越前",
    "chapters": [
      {
        "name": "核心词根",
        "pages": [
          {
            "keyType": "root",
            "keyValue": "act",
            "keyDescription": "做、驱动、行动：act 行动，react 反应",
            "note": "拉丁 agere/actus（做、驱动）。act 行动，action 行动，active 活跃的，activity 活动，actor 演员；re- + act → react 反应。inter- + act → interact（见词缀册 interact 派生页）。",
            "words": [
              {
                "text": "act",
                "explains": "v. 行动；见效；n. 行为",
                "phonetic": "/ækt/",
                "freq": 722,
                "note": "拉丁 agere（做、驱动）→ 行动",
                "examples": [
                  {
                    "english": "She acted quickly to help the child.",
                    "chinese": "她迅速行动去帮助那个孩子。"
                  }
                ],
                "memoryTip": "act = 做；actor 是做戏的人。",
                "entryId": "sample_roots_core_roots_act_act"
              },
              {
                "text": "action",
                "explains": "n. 行动；作用；功能",
                "phonetic": "/'ækʃ(ə)n/",
                "freq": 1175,
                "note": "act + -ion（名词后缀）→ 行动/作用",
                "examples": [
                  {
                    "english": "We need action, not just words.",
                    "chinese": "我们需要行动，而不只是空话。"
                  }
                ],
                "memoryTip": "act + -ion → 做出来的事。",
                "entryId": "sample_roots_core_roots_act_action"
              },
              {
                "text": "exact",
                "explains": "adj. 确切的；精确的",
                "phonetic": "/ɪg'zækt; eg-/",
                "freq": 2402,
                "note": "ex-（出）+ act（做）→ 做得精确的",
                "examples": [
                  {
                    "english": "Can you tell me the exact time?",
                    "chinese": "你能告诉我确切的时间吗？"
                  }
                ],
                "memoryTip": "ex-（出）+ act（做）→ 做到点子上。",
                "entryId": "sample_roots_core_roots_act_exact"
              },
              {
                "text": "actor",
                "explains": "n. 演剧的人",
                "phonetic": "/'æktə/",
                "freq": 2499,
                "note": "act + -or（人）→ 演员",
                "examples": [
                  {
                    "english": "He is a famous actor.",
                    "chinese": "他是一位著名演员。"
                  }
                ],
                "memoryTip": "act + -or（人）→ 演戏的人。",
                "entryId": "sample_roots_core_roots_act_actor"
              },
              {
                "text": "actual",
                "explains": "adj. 实际的",
                "phonetic": "/'æktʃʊəl; -tjʊəl/",
                "freq": 2637,
                "note": "act + -ual → 实际发生的",
                "examples": [
                  {
                    "english": "The actual cost was higher.",
                    "chinese": "实际费用更高。"
                  }
                ],
                "memoryTip": "act + -ual → 实际发生的。",
                "entryId": "sample_roots_core_roots_act_actual"
              },
              {
                "text": "reaction",
                "explains": "n. 反应；反作用力",
                "phonetic": "/rɪ'ækʃ(ə)n/",
                "freq": 2934,
                "note": "react + -ion（名词后缀）→ 反应",
                "examples": [
                  {
                    "english": "Her reaction surprised everyone.",
                    "chinese": "她的反应让所有人吃惊。"
                  }
                ],
                "memoryTip": "re-（回）+ act + -ion。",
                "entryId": "sample_roots_core_roots_act_reaction"
              },
              {
                "text": "activity",
                "explains": "n. 活动；活力；行动",
                "phonetic": "/æk'tɪvɪtɪ/",
                "freq": 3377,
                "note": "active + -ity（名词后缀）→ 活动",
                "examples": [
                  {
                    "english": "The school offers many activities.",
                    "chinese": "学校提供许多活动。"
                  }
                ],
                "memoryTip": "active + -ity → 活动。",
                "entryId": "sample_roots_core_roots_act_activity"
              },
              {
                "text": "active",
                "explains": "adj. 活跃的；积极的",
                "phonetic": "/'æktɪv/",
                "freq": 3752,
                "note": "act + -ive（形容词后缀）→ 活跃的",
                "examples": [
                  {
                    "english": "She stays active every day.",
                    "chinese": "她每天都很活跃。"
                  }
                ],
                "memoryTip": "act + -ive → 活跃的。",
                "entryId": "sample_roots_core_roots_act_active"
              },
              {
                "text": "react",
                "explains": "v. 作出反应；有影响",
                "phonetic": "/rɪ'ækt/",
                "freq": 4710,
                "note": "re-（回）+ act（做）→ 反应",
                "examples": [
                  {
                    "english": "How did he react to the news?",
                    "chinese": "他对这个消息有什么反应？"
                  }
                ],
                "memoryTip": "re-（回）+ act → 反应。",
                "entryId": "sample_roots_core_roots_act_react"
              }
            ]
          },
          {
            "keyType": "root",
            "keyValue": "form",
            "keyDescription": "形状：transform 改变形状",
            "note": "拉丁 forma（形状）。inform 给头脑定形→通知，perform 彻底成型→表演/执行，transform 改变形状，uniform 同一形状→制服/统一的。",
            "words": [
              {
                "text": "form",
                "explains": "n. 形式；形状；v. 形成",
                "phonetic": "/fɔːm/",
                "freq": 1260,
                "note": "form（形状）→ 形式/形成",
                "examples": [
                  {
                    "english": "Please fill in this form.",
                    "chinese": "请填写这张表格。"
                  }
                ],
                "memoryTip": "form = 形状/形式。",
                "entryId": "sample_roots_core_roots_form_form"
              },
              {
                "text": "information",
                "explains": "n. 消息，信息；通知",
                "phonetic": "/ɪnfə'meɪʃ(ə)n/",
                "freq": 778,
                "note": "inform + -ation（名词后缀）→ 信息",
                "examples": [
                  {
                    "english": "I need more information.",
                    "chinese": "我需要更多信息。"
                  }
                ],
                "memoryTip": "in + form：把内容放进头脑形成形状。",
                "entryId": "sample_roots_core_roots_form_information"
              },
              {
                "text": "perform",
                "explains": "v. 演出；履行，执行",
                "phonetic": "/pə'fɔːm/",
                "freq": 2733,
                "note": "per-（彻底）+ form（形状）→ 彻底成型→表演/执行",
                "examples": [
                  {
                    "english": "They will perform on stage tonight.",
                    "chinese": "他们今晚将在台上表演。"
                  }
                ],
                "memoryTip": "per-（彻底）+ form → 完全做出来。",
                "entryId": "sample_roots_core_roots_form_perform"
              },
              {
                "text": "inform",
                "explains": "v. 通知，向…报告",
                "phonetic": "/ɪn'fɔːm/",
                "freq": 3128,
                "note": "in-（向内）+ form（形状）→ 给头脑定形→通知",
                "examples": [
                  {
                    "english": "Please inform me of any changes.",
                    "chinese": "如有变化请通知我。"
                  }
                ],
                "memoryTip": "in + form → 给头脑定形。",
                "entryId": "sample_roots_core_roots_form_inform"
              },
              {
                "text": "formal",
                "explains": "adj. 正式的；礼仪上的",
                "phonetic": "/'fɔːm(ə)l/",
                "freq": 5047,
                "note": "form（形状）+ -al → 正式的",
                "examples": [
                  {
                    "english": "This is a formal meeting.",
                    "chinese": "这是一次正式会议。"
                  }
                ],
                "memoryTip": "form + -al → 正式的。",
                "entryId": "sample_roots_core_roots_form_formal"
              },
              {
                "text": "reform",
                "explains": "v. 改革，改良；n. 改革，改良",
                "phonetic": "/rɪ'fɔːm/",
                "freq": 7492,
                "note": "re-（重新）+ form（形状）→ 重新塑形→改革",
                "examples": [
                  {
                    "english": "The government plans to reform the system.",
                    "chinese": "政府计划改革这个制度。"
                  }
                ],
                "memoryTip": "re-（重新）+ form → 重新塑形。",
                "entryId": "sample_roots_core_roots_form_reform"
              },
              {
                "text": "transform",
                "explains": "v. 改变；改造；变换",
                "phonetic": "/træns'fɔːm; trɑːns-; -nz-/",
                "freq": 7936,
                "note": "trans-（改变）+ form（形状）→ 变形",
                "examples": [
                  {
                    "english": "The city has transformed in ten years.",
                    "chinese": "这座城市十年间变了样。"
                  }
                ],
                "memoryTip": "trans-（改变）+ form → 变形。",
                "entryId": "sample_roots_core_roots_form_transform"
              }
            ]
          },
          {
            "keyType": "root",
            "keyValue": "port",
            "keyDescription": "拿、运、带：import 运进来，export 运出去",
            "note": "拉丁 portare（搬运）。import 运进来，export 运出去，transport 横跨搬运；再加 -able 成 portable（可携带的）、-er 成 porter（搬运工）、-ation 成 transportation（运输）。",
            "words": [
              {
                "text": "report",
                "explains": "v. 报告；汇报",
                "phonetic": "/rɪ'pɔːt/",
                "freq": 727,
                "note": "re-（回）+ port（带）→ 把消息带回来",
                "examples": [
                  {
                    "english": "She gave a short report on the project.",
                    "chinese": "她就这个项目做了简短汇报。"
                  }
                ],
                "memoryTip": "re-（回）+ port（带）→ 把消息带回来。",
                "entryId": "sample_roots_core_roots_port_report"
              },
              {
                "text": "support",
                "explains": "v. 经受，承受",
                "phonetic": "/sə'pɔːt/",
                "freq": 1083,
                "note": "sup-（从下往上）+ port（托）→ 支持",
                "examples": [
                  {
                    "english": "My parents always support me.",
                    "chinese": "父母一直支持我。"
                  }
                ],
                "memoryTip": "sup（下）+ port（托）→ 从下面托住。",
                "entryId": "sample_roots_core_roots_port_support"
              },
              {
                "text": "reporter",
                "explains": "n. 记者，通讯员",
                "phonetic": "/rɪ'pɔːtə/",
                "freq": 2467,
                "note": "report + -er（人）→ 记者",
                "examples": [
                  {
                    "english": "The reporter asked several questions.",
                    "chinese": "记者问了几个问题。"
                  }
                ],
                "memoryTip": "report + -er。",
                "entryId": "sample_roots_core_roots_port_reporter"
              },
              {
                "text": "transport",
                "explains": "v. 运输；n. 运输",
                "phonetic": "/træn'spɔːt; trɑːn-/",
                "freq": 3644,
                "note": "trans-（横跨）+ port（搬运）→ 运输",
                "examples": [
                  {
                    "english": "We transport goods by train.",
                    "chinese": "我们用火车运输货物。"
                  }
                ],
                "memoryTip": "trans-（横跨）+ port。",
                "entryId": "sample_roots_core_roots_port_transport"
              },
              {
                "text": "porter",
                "explains": "n. 搬运工人",
                "phonetic": "/'pɔːtə/",
                "freq": 5238,
                "note": "port + -er（人）→ 搬运工",
                "examples": [
                  {
                    "english": "The porter carried our bags.",
                    "chinese": "搬运工帮我们搬行李。"
                  }
                ],
                "memoryTip": "port + -er（人）。",
                "entryId": "sample_roots_core_roots_port_porter"
              },
              {
                "text": "transportation",
                "explains": "n. 运输，运送，客运",
                "phonetic": "/trænspɔː'teɪʃ(ə)n; trɑːns-/",
                "freq": 7798,
                "note": "transport + -ation（名词后缀）→ 运输",
                "examples": [
                  {
                    "english": "Public transportation is convenient here.",
                    "chinese": "这里的公共交通很方便。"
                  }
                ],
                "memoryTip": "transport + -ation。",
                "entryId": "sample_roots_core_roots_port_transportation"
              },
              {
                "text": "portable",
                "explains": "adj. 轻便的；手提的",
                "phonetic": "/'pɔːtəb(ə)l/",
                "freq": 11485,
                "note": "port + -able（可…的）→ 可携带的",
                "examples": [
                  {
                    "english": "This speaker is small and portable.",
                    "chinese": "这个音箱小巧便携。"
                  }
                ],
                "memoryTip": "port + -able。",
                "entryId": "sample_roots_core_roots_port_portable"
              },
              {
                "text": "import",
                "explains": "n. 输入，进口；v. 输入，进口",
                "freq": 12676,
                "note": "im-（向内）+ port（搬运）→ 运进来",
                "examples": [
                  {
                    "english": "The country imports oil.",
                    "chinese": "这个国家进口石油。"
                  }
                ],
                "memoryTip": "im-（向内）+ port。",
                "entryId": "sample_roots_core_roots_port_import"
              },
              {
                "text": "export",
                "explains": "v. 出口；输出",
                "phonetic": "/ˈekspɔːt；ɪkˈ-/",
                "freq": 14152,
                "note": "ex-（向外）+ port（搬运）→ 运出去",
                "examples": [
                  {
                    "english": "They export tea to Europe.",
                    "chinese": "他们向欧洲出口茶叶。"
                  }
                ],
                "memoryTip": "ex-（向外）+ port。",
                "entryId": "sample_roots_core_roots_port_export"
              }
            ]
          },
          {
            "keyType": "root",
            "keyValue": "pos",
            "keyDescription": "放、置：compose 放到一起",
            "note": "拉丁 ponere/positus（放）。position 放的位置，compose 放到一起→组成，expose 放出去→暴露，deposit 放下→存款/沉淀。",
            "words": [
              {
                "text": "position",
                "explains": "n. 姿势；位置；职位",
                "phonetic": "/pə'zɪʃ(ə)n/",
                "freq": 992,
                "note": "posit（放）+ -ion → 放的位置",
                "examples": [
                  {
                    "english": "Please put the chair in position.",
                    "chinese": "请把椅子放到位置上。"
                  }
                ],
                "memoryTip": "posit（放）+ -ion。",
                "entryId": "sample_roots_core_roots_pos_position"
              },
              {
                "text": "propose",
                "explains": "v. 提议；求婚",
                "phonetic": "/prə'pəʊz/",
                "freq": 3830,
                "note": "pro-（向前）+ pos（放）→ 放到前面→提议",
                "examples": [
                  {
                    "english": "I propose a short break.",
                    "chinese": "我提议短暂休息。"
                  }
                ],
                "memoryTip": "pro-（向前）+ pos。",
                "entryId": "sample_roots_core_roots_pos_propose"
              },
              {
                "text": "deposit",
                "explains": "v. 使沉淀；存放",
                "phonetic": "/dɪ'pɒzɪt/",
                "freq": 4625,
                "note": "de-（向下）+ pos（放）→ 放下→存款/沉淀",
                "examples": [
                  {
                    "english": "You need to pay a deposit.",
                    "chinese": "你需要付押金。"
                  }
                ],
                "memoryTip": "de-（向下）+ pos → 放下。",
                "entryId": "sample_roots_core_roots_pos_deposit"
              },
              {
                "text": "expose",
                "explains": "v. 使暴露；揭露",
                "phonetic": "/ɪk'spəʊz; ek-/",
                "freq": 5465,
                "note": "ex-（出）+ pos（放）→ 放出去→暴露",
                "examples": [
                  {
                    "english": "Do not expose your skin to the sun.",
                    "chinese": "不要让皮肤暴露在阳光下。"
                  }
                ],
                "memoryTip": "ex-（出）+ pos。",
                "entryId": "sample_roots_core_roots_pos_expose"
              },
              {
                "text": "oppose",
                "explains": "v. 反对；反抗",
                "phonetic": "/ə'pəʊz/",
                "freq": 9853,
                "note": "op-（对着）+ pos（放）→ 放在对面→反对",
                "examples": [
                  {
                    "english": "Many people oppose the plan.",
                    "chinese": "许多人反对这个计划。"
                  }
                ],
                "memoryTip": "op-（对着）+ pos。",
                "entryId": "sample_roots_core_roots_pos_oppose"
              },
              {
                "text": "dispose",
                "explains": "v. 去掉，丢掉；销毁",
                "phonetic": "/dɪ'spəʊz/",
                "freq": 10091,
                "note": "dis-（分开）+ pos（放）→ 分开摆放→处理/丢弃",
                "examples": [
                  {
                    "english": "Please dispose of the waste properly.",
                    "chinese": "请妥善处理垃圾。"
                  }
                ],
                "memoryTip": "dis-（分开）+ pos。",
                "entryId": "sample_roots_core_roots_pos_dispose"
              },
              {
                "text": "compose",
                "explains": "v. 创作；组成，构成",
                "phonetic": "/kəm'pəʊz/",
                "freq": 15771,
                "note": "com-（共同）+ pos（放）→ 放到一起→组成",
                "examples": [
                  {
                    "english": "She composed a beautiful song.",
                    "chinese": "她创作了一首优美的歌。"
                  }
                ],
                "memoryTip": "com-（一起）+ pos。",
                "entryId": "sample_roots_core_roots_pos_compose"
              }
            ]
          },
          {
            "keyType": "root",
            "keyValue": "gen",
            "keyDescription": "出生、产生：generate 产生",
            "note": "拉丁 genus/generare（出生、产生）。generate 产生，generation 一代，genius 与生俱来的天赋，generous 出身好→慷慨的。",
            "words": [
              {
                "text": "general",
                "explains": "adj. 总的；一般的；n. 将军",
                "phonetic": "/'dʒen(ə)r(ə)l/",
                "freq": 735,
                "note": "gen（种类）+ -al → 一般的/普遍的",
                "examples": [
                  {
                    "english": "The general idea is clear.",
                    "chinese": "总体思路是清楚的。"
                  }
                ],
                "memoryTip": "gen（种类）+ -al。",
                "entryId": "sample_roots_core_roots_gen_general"
              },
              {
                "text": "genius",
                "explains": "n. 天才，天赋，天资",
                "phonetic": "/'dʒiːnɪəs/",
                "freq": 1932,
                "note": "gen（出生）+ -ius → 与生俱来的天赋",
                "examples": [
                  {
                    "english": "She has a genius for math.",
                    "chinese": "她有数学天赋。"
                  }
                ],
                "memoryTip": "gen（出生）+ -ius → 与生俱来。",
                "entryId": "sample_roots_core_roots_gen_genius"
              },
              {
                "text": "generation",
                "explains": "n. 一代，一代人；产生",
                "phonetic": "/dʒenə'reɪʃ(ə)n/",
                "freq": 3059,
                "note": "generate + -ion → 一代",
                "examples": [
                  {
                    "english": "This generation grew up with the internet.",
                    "chinese": "这一代人伴随互联网长大。"
                  }
                ],
                "memoryTip": "generate + -ion。",
                "entryId": "sample_roots_core_roots_gen_generation"
              },
              {
                "text": "generous",
                "explains": "adj. 慷慨的；宽厚的",
                "phonetic": "/'dʒen(ə)rəs/",
                "freq": 3161,
                "note": "gen（出身）+ -ous → 出身好→慷慨的",
                "examples": [
                  {
                    "english": "He is generous with his time.",
                    "chinese": "他很慷慨地付出时间。"
                  }
                ],
                "memoryTip": "gen（出身）+ -ous → 出身好。",
                "entryId": "sample_roots_core_roots_gen_generous"
              },
              {
                "text": "gene",
                "explains": "n. [遗] 基因，遗传因子",
                "phonetic": "/dʒiːn/",
                "freq": 3562,
                "note": "gen（产生）+ -e → 基因",
                "examples": [
                  {
                    "english": "Genes carry information.",
                    "chinese": "基因携带信息。"
                  }
                ],
                "memoryTip": "gen（产生）+ -e。",
                "entryId": "sample_roots_core_roots_gen_gene"
              },
              {
                "text": "generate",
                "explains": "v. 发生；引起",
                "phonetic": "/'dʒenəreɪt/",
                "freq": 10355,
                "note": "gen（产生）+ -erate → 产生",
                "examples": [
                  {
                    "english": "Wind can generate electricity.",
                    "chinese": "风可以发电。"
                  }
                ],
                "memoryTip": "gen = 产生。",
                "entryId": "sample_roots_core_roots_gen_generate"
              }
            ]
          },
          {
            "keyType": "root",
            "keyValue": "fer",
            "keyDescription": "带、拿：transfer 转带，offer 带来",
            "note": "拉丁 ferre（带、拿）。transfer 转移，prefer 更看重→更喜欢，offer 带来→提供，conference 带到一起→会议，differ 分开带→不同。",
            "words": [
              {
                "text": "offer",
                "explains": "v. 提供；提出；n. 提供",
                "phonetic": "/'ɒfə/",
                "freq": 909,
                "note": "of-（向前）+ fer（带）→ 带到面前→提供",
                "examples": [
                  {
                    "english": "They offered me a job.",
                    "chinese": "他们给了我一份工作。"
                  }
                ],
                "memoryTip": "of-（向前）+ fer（带）。",
                "entryId": "sample_roots_core_roots_fer_offer"
              },
              {
                "text": "prefer",
                "explains": "v. 更喜欢",
                "phonetic": "/prɪ'fɜː/",
                "freq": 1641,
                "note": "pre-（在前）+ fer（带）→ 更看重→更喜欢",
                "examples": [
                  {
                    "english": "I prefer tea to coffee.",
                    "chinese": "比起咖啡我更喜欢茶。"
                  }
                ],
                "memoryTip": "pre-（在前）+ fer。",
                "entryId": "sample_roots_core_roots_fer_prefer"
              },
              {
                "text": "suffer",
                "explains": "v. 遭受；忍受；经历；n. (Suffer)人名；(意)苏费尔",
                "phonetic": "/'sʌfə/",
                "freq": 2102,
                "note": "suf-（在下）+ fer（承受）→ 在下面承受→受苦",
                "examples": [
                  {
                    "english": "He suffered from a bad cold.",
                    "chinese": "他患了重感冒。"
                  }
                ],
                "memoryTip": "suf-（下）+ fer（承受）。",
                "entryId": "sample_roots_core_roots_fer_suffer"
              },
              {
                "text": "conference",
                "explains": "n. 会议，讨论会",
                "phonetic": "/'kɒnf(ə)r(ə)ns/",
                "freq": 2580,
                "note": "con-（共同）+ fer（带）+ -ence → 带到一起→会议",
                "examples": [
                  {
                    "english": "She spoke at the conference.",
                    "chinese": "她在会议上发言。"
                  }
                ],
                "memoryTip": "con-（一起）+ fer + -ence。",
                "entryId": "sample_roots_core_roots_fer_conference"
              },
              {
                "text": "transfer",
                "explains": "v. 转移；调动",
                "phonetic": "/træns'fɜː; trɑːns-; -nz-/",
                "freq": 2816,
                "note": "trans-（横跨）+ fer（带）→ 转移",
                "examples": [
                  {
                    "english": "Please transfer the money today.",
                    "chinese": "请今天转账。"
                  }
                ],
                "memoryTip": "trans-（转移）+ fer。",
                "entryId": "sample_roots_core_roots_fer_transfer"
              },
              {
                "text": "refer",
                "explains": "v. 谈到",
                "phonetic": "/rɪ'fɜː/",
                "freq": 6756,
                "note": "re-（回）+ fer（带）→ 带回去→提及/参考",
                "examples": [
                  {
                    "english": "Please refer to the guide.",
                    "chinese": "请参考指南。"
                  }
                ],
                "memoryTip": "re-（回）+ fer。",
                "entryId": "sample_roots_core_roots_fer_refer"
              },
              {
                "text": "differ",
                "explains": "v. 不同，相异",
                "phonetic": "/'dɪfə/",
                "freq": 12573,
                "note": "dif-（分开）+ fer（带）→ 分开带→不同",
                "examples": [
                  {
                    "english": "Opinions differ on this issue.",
                    "chinese": "在这个问题上意见不同。"
                  }
                ],
                "memoryTip": "dif-（分开）+ fer。",
                "entryId": "sample_roots_core_roots_fer_differ"
              }
            ]
          },
          {
            "keyType": "root",
            "keyValue": "vis",
            "keyDescription": "看：visible 看得见，revise 再看一遍",
            "note": "拉丁 videre（看）。vision 视力/愿景，visible 可见的，visit 去看，revise 再看一遍→修订；invisible 是“看不见的”。",
            "words": [
              {
                "text": "visit",
                "explains": "v. 拜访",
                "phonetic": "/'vɪzɪt/",
                "freq": 979,
                "note": "vis（看）+ -it → 去看",
                "examples": [
                  {
                    "english": "We will visit the museum.",
                    "chinese": "我们将参观博物馆。"
                  }
                ],
                "memoryTip": "vis + -it → 去看。",
                "entryId": "sample_roots_core_roots_vis_visit"
              },
              {
                "text": "vision",
                "explains": "n. 视力；想象力；梦幻",
                "phonetic": "/'vɪʒ(ə)n/",
                "freq": 2466,
                "note": "vis（看）+ -ion → 视力/愿景",
                "examples": [
                  {
                    "english": "He has good vision.",
                    "chinese": "他视力很好。"
                  }
                ],
                "memoryTip": "vis（看）+ -ion。",
                "entryId": "sample_roots_core_roots_vis_vision"
              },
              {
                "text": "invisible",
                "explains": "adj. 看不见的；无形的",
                "phonetic": "/ɪn'vɪzɪb(ə)l/",
                "freq": 3765,
                "note": "in-（不）+ vis（看）+ -ible → 看不见的",
                "examples": [
                  {
                    "english": "Air is invisible.",
                    "chinese": "空气是看不见的。"
                  }
                ],
                "memoryTip": "in-（不）+ visible。",
                "entryId": "sample_roots_core_roots_vis_invisible"
              },
              {
                "text": "advise",
                "explains": "v. 劝告；建议；通知",
                "phonetic": "/əd'vaɪz/",
                "freq": 4630,
                "note": "ad-（向）+ vis（看）→ 提出看法→建议",
                "examples": [
                  {
                    "english": "I advise you to rest.",
                    "chinese": "我建议你休息。"
                  }
                ],
                "memoryTip": "ad-（向）+ vis（看）→ 提出看法。",
                "entryId": "sample_roots_core_roots_vis_advise"
              },
              {
                "text": "visual",
                "explains": "adj. 视觉的，视力的",
                "phonetic": "/'vɪʒjʊəl; -zj-/",
                "freq": 4777,
                "note": "vis（看）+ -ual → 视觉的",
                "examples": [
                  {
                    "english": "The film has strong visual effects.",
                    "chinese": "这部电影视觉效果很强。"
                  }
                ],
                "memoryTip": "vis + -ual。",
                "entryId": "sample_roots_core_roots_vis_visual"
              },
              {
                "text": "visible",
                "explains": "adj. 可见的，看得见的",
                "phonetic": "/ˈvɪzəbl/",
                "freq": 6414,
                "note": "vis（看）+ -ible（可…的）→ 可见的",
                "examples": [
                  {
                    "english": "The mountains are visible today.",
                    "chinese": "今天能看到群山。"
                  }
                ],
                "memoryTip": "vis + -ible。",
                "entryId": "sample_roots_core_roots_vis_visible"
              },
              {
                "text": "revise",
                "explains": "v. 修订，校订；修改",
                "phonetic": "/rɪ'vaɪz/",
                "freq": 20960,
                "note": "re-（再）+ vis（看）→ 再看一遍→修订",
                "examples": [
                  {
                    "english": "Please revise your essay.",
                    "chinese": "请修改你的文章。"
                  }
                ],
                "memoryTip": "re-（再）+ vis（看）。",
                "entryId": "sample_roots_core_roots_vis_revise"
              }
            ]
          },
          {
            "keyType": "root",
            "keyValue": "spect",
            "keyDescription": "看：inspect 往里看，respect 反复看",
            "note": "拉丁 specere（看）。inspect 往里看，respect 反复看→尊敬，prospect 向前看→前景，perspective 看问题的角度；spectator 是“看的人”。",
            "words": [
              {
                "text": "respect",
                "explains": "n. 尊敬，尊重；方面；敬意；v. 尊敬，尊重；遵守",
                "phonetic": "/rɪ'spekt/",
                "freq": 949,
                "note": "re-（反复）+ spect（看）→ 反复看→尊敬",
                "examples": [
                  {
                    "english": "We should respect each other.",
                    "chinese": "我们应该互相尊重。"
                  }
                ],
                "memoryTip": "re-（反复）+ spect。",
                "entryId": "sample_roots_core_roots_spect_respect"
              },
              {
                "text": "perspective",
                "explains": "n. 透视；远景；观点",
                "phonetic": "/pə'spektɪv/",
                "freq": 4959,
                "note": "per-（穿过）+ spect（看）→ 看问题的角度",
                "examples": [
                  {
                    "english": "Try to see it from her perspective.",
                    "chinese": "试着从她的角度看。"
                  }
                ],
                "memoryTip": "per-（穿过）+ spect。",
                "entryId": "sample_roots_core_roots_spect_perspective"
              },
              {
                "text": "inspection",
                "explains": "n. 检阅；检查，审查",
                "phonetic": "/ɪn'spekʃn/",
                "freq": 6718,
                "note": "inspect + -ion（名词后缀）→ 检查",
                "examples": [
                  {
                    "english": "The factory passed the inspection.",
                    "chinese": "工厂通过了检查。"
                  }
                ],
                "memoryTip": "inspect + -ion。",
                "entryId": "sample_roots_core_roots_spect_inspection"
              },
              {
                "text": "prospect",
                "explains": "n. 展望；前景，前程",
                "phonetic": "/'prɒspekt/",
                "freq": 10041,
                "note": "pro-（向前）+ spect（看）→ 前景",
                "examples": [
                  {
                    "english": "The job has good prospects.",
                    "chinese": "这份工作前景不错。"
                  }
                ],
                "memoryTip": "pro-（向前）+ spect。",
                "entryId": "sample_roots_core_roots_spect_prospect"
              },
              {
                "text": "inspect",
                "explains": "v. 检查，审查；检阅",
                "phonetic": "/ɪn'spekt/",
                "freq": 11219,
                "note": "in-（向内）+ spect（看）→ 往里检查",
                "examples": [
                  {
                    "english": "The teacher inspected our homework.",
                    "chinese": "老师检查了我们的作业。"
                  }
                ],
                "memoryTip": "in-（向内）+ spect（看）。",
                "entryId": "sample_roots_core_roots_spect_inspect"
              },
              {
                "text": "spectator",
                "explains": "n. 参观者，观众",
                "phonetic": "/spek'teɪtə/",
                "freq": 20077,
                "note": "spect + -ator（人）→ 观看者",
                "examples": [
                  {
                    "english": "The spectators cheered loudly.",
                    "chinese": "观众大声欢呼。"
                  }
                ],
                "memoryTip": "spect + -ator（人）。",
                "entryId": "sample_roots_core_roots_spect_spectator"
              }
            ]
          },
          {
            "keyType": "root",
            "keyValue": "dict",
            "keyDescription": "说：predict 预先说，contradict 反着说",
            "note": "拉丁 dicere（说）。predict 预先说→预测，contradict 反着说→反驳，dictate 口述；dictionary 是“词语的集合”。",
            "words": [
              {
                "text": "predict",
                "explains": "v. 预言，预告，预测",
                "phonetic": "/prɪ'dɪkt/",
                "freq": 7098,
                "note": "pre-（预先）+ dict（说）→ 预言",
                "examples": [
                  {
                    "english": "It is hard to predict the future.",
                    "chinese": "很难预测未来。"
                  }
                ],
                "memoryTip": "pre-（预先）+ dict（说）。",
                "entryId": "sample_roots_core_roots_dict_predict"
              },
              {
                "text": "dictionary",
                "explains": "n. 词典，字典",
                "phonetic": "/'dɪkʃ(ə)n(ə)rɪ/",
                "freq": 9848,
                "note": "dict（说）+ -ion + -ary → 词语的集合",
                "examples": [
                  {
                    "english": "Look it up in the dictionary.",
                    "chinese": "在词典里查一下。"
                  }
                ],
                "memoryTip": "dict（说）+ -ion + -ary。",
                "entryId": "sample_roots_core_roots_dict_dictionary"
              },
              {
                "text": "dictate",
                "explains": "v. 口授；命令",
                "phonetic": "/dɪk'teɪt/",
                "freq": 12609,
                "note": "dict（说）+ -ate → 口述/命令",
                "examples": [
                  {
                    "english": "The teacher dictated a sentence.",
                    "chinese": "老师口述了一个句子。"
                  }
                ],
                "memoryTip": "dict + -ate。",
                "entryId": "sample_roots_core_roots_dict_dictate"
              },
              {
                "text": "contradiction",
                "explains": "n. 矛盾，不一致；否认",
                "phonetic": "/kɒntrə'dɪkʃ(ə)n/",
                "freq": 17457,
                "note": "contradict + -ion（名词后缀）→ 矛盾/反驳",
                "examples": [
                  {
                    "english": "There is a contradiction in his story.",
                    "chinese": "他的说法有矛盾。"
                  }
                ],
                "memoryTip": "contra-（相反）+ dict + -ion。",
                "entryId": "sample_roots_core_roots_dict_contradiction"
              },
              {
                "text": "dictation",
                "explains": "n. 口授笔录；听写",
                "phonetic": "/dɪk'teɪʃ(ə)n/",
                "freq": 24994,
                "note": "dictate + -ion（名词后缀）→ 听写",
                "examples": [
                  {
                    "english": "We have a dictation every Friday.",
                    "chinese": "我们每周五听写。"
                  }
                ],
                "memoryTip": "dictate + -ion。",
                "entryId": "sample_roots_core_roots_dict_dictation"
              }
            ]
          },
          {
            "keyType": "root",
            "keyValue": "ject",
            "keyDescription": "投、扔：reject 扔回去，project 往前投",
            "note": "拉丁 iacere（投、扔）。project 向前投→项目/投射，reject 扔回去→拒绝，inject 投入→注射，subject 置于其下→主题/臣民。",
            "words": [
              {
                "text": "project",
                "explains": "n. 方案，工程；v. 伸出",
                "phonetic": "/prəˈdʒekt; ˈprɒdʒekt/",
                "freq": 1541,
                "note": "pro-（向前）+ ject（投）→ 向前投→项目/投射",
                "examples": [
                  {
                    "english": "We finished the project on time.",
                    "chinese": "我们按时完成了项目。"
                  }
                ],
                "memoryTip": "pro-（向前）+ ject（投）。",
                "entryId": "sample_roots_core_roots_ject_project"
              },
              {
                "text": "subject",
                "explains": "v. 使隶属",
                "phonetic": "/ˈsʌbdʒɪkt/",
                "freq": 1884,
                "note": "sub-（在下）+ ject（投）→ 置于其下→主题/臣民",
                "examples": [
                  {
                    "english": "Math is my favorite subject.",
                    "chinese": "数学是我最喜欢的科目。"
                  }
                ],
                "memoryTip": "sub-（在下）+ ject。",
                "entryId": "sample_roots_core_roots_ject_subject"
              },
              {
                "text": "object",
                "explains": "n. 物，物体；目的",
                "phonetic": "/'ɒbdʒɪkt; -dʒekt/",
                "freq": 2571,
                "note": "ob-（对着）+ ject（投）→ 对着投→物体/反对",
                "examples": [
                  {
                    "english": "He objected to the plan.",
                    "chinese": "他反对这个计划。"
                  }
                ],
                "memoryTip": "ob-（对着）+ ject。",
                "entryId": "sample_roots_core_roots_ject_object"
              },
              {
                "text": "objection",
                "explains": "n. 反对，异议；不喜欢",
                "phonetic": "/əb'dʒekʃ(ə)n/",
                "freq": 3787,
                "note": "object + -ion（名词后缀）→ 反对",
                "examples": [
                  {
                    "english": "He raised an objection.",
                    "chinese": "他提出了反对。"
                  }
                ],
                "memoryTip": "object + -ion。",
                "entryId": "sample_roots_core_roots_ject_objection"
              },
              {
                "text": "reject",
                "explains": "v. 拒绝；驳回；丢掉",
                "phonetic": "/rɪ'dʒekt/",
                "freq": 7071,
                "note": "re-（回）+ ject（投）→ 扔回去→拒绝",
                "examples": [
                  {
                    "english": "She rejected his offer.",
                    "chinese": "她拒绝了他的提议。"
                  }
                ],
                "memoryTip": "re-（回）+ ject。",
                "entryId": "sample_roots_core_roots_ject_reject"
              },
              {
                "text": "inject",
                "explains": "v. 注射；注满；喷射",
                "phonetic": "/ɪn'dʒekt/",
                "freq": 11542,
                "note": "in-（向内）+ ject（投）→ 投入→注射",
                "examples": [
                  {
                    "english": "The nurse injected the medicine.",
                    "chinese": "护士注射了药物。"
                  }
                ],
                "memoryTip": "in-（向内）+ ject。",
                "entryId": "sample_roots_core_roots_ject_inject"
              },
              {
                "text": "eject",
                "explains": "v. 逐出，排斥；喷射",
                "phonetic": "/ɪ'dʒekt/",
                "freq": 20097,
                "note": "e-（出）+ ject（投）→ 投出去→弹出",
                "examples": [
                  {
                    "english": "The machine ejected the card.",
                    "chinese": "机器把卡弹了出来。"
                  }
                ],
                "memoryTip": "e-（出）+ ject。",
                "entryId": "sample_roots_core_roots_ject_eject"
              }
            ]
          }
        ]
      },
      {
        "name": "进阶词根",
        "pages": [
          {
            "keyType": "root",
            "keyValue": "mit",
            "keyDescription": "送、派：admit 送进去，transmit 传送",
            "note": "拉丁 mittere（送、派）。admit 送进去→准许进入，submit 呈交，transmit 传送，permit 放行→允许；committee 是被派去办事的人。",
            "words": [
              {
                "text": "admit",
                "explains": "v. 承认；准许…进入",
                "phonetic": "/əd'mɪt/",
                "freq": 1229,
                "note": "ad-（向）+ mit（送）→ 送进去→准许进入",
                "examples": [
                  {
                    "english": "He admitted his mistake.",
                    "chinese": "他承认了错误。"
                  }
                ],
                "memoryTip": "ad-（向）+ mit（送）。",
                "entryId": "sample_roots_advanced_roots_mit_admit"
              },
              {
                "text": "commit",
                "explains": "v. 犯（错误）；干（坏事）",
                "phonetic": "/kə'mɪt/",
                "freq": 2659,
                "note": "com-（共同）+ mit（送）→ 交付/承诺",
                "examples": [
                  {
                    "english": "She committed herself to the project.",
                    "chinese": "她全身心投入这个项目。"
                  }
                ],
                "memoryTip": "com-（共同）+ mit（送）→ 交付自己。",
                "entryId": "sample_roots_advanced_roots_mit_commit"
              },
              {
                "text": "committee",
                "explains": "n. 委员会；全体委员",
                "phonetic": "/kə'mɪtɪ/",
                "freq": 2745,
                "note": "com-（共同）+ mit（派）+ -ee（被…的人）→ 被派去办事的人",
                "examples": [
                  {
                    "english": "The committee will meet on Monday.",
                    "chinese": "委员会将在周一开会。"
                  }
                ],
                "memoryTip": "被派去办事的一群人。",
                "entryId": "sample_roots_advanced_roots_mit_committee"
              },
              {
                "text": "permit",
                "explains": "v. 允许；n. 执照",
                "phonetic": "/pə'mɪt/",
                "freq": 4296,
                "note": "per-（通过）+ mit（送）→ 放行→允许",
                "examples": [
                  {
                    "english": "Smoking is not permitted here.",
                    "chinese": "这里不允许吸烟。"
                  }
                ],
                "memoryTip": "per-（通过）+ mit（送）→ 放行。",
                "entryId": "sample_roots_advanced_roots_mit_permit"
              },
              {
                "text": "submit",
                "explains": "v. 服从",
                "phonetic": "/səb'mɪt/",
                "freq": 6534,
                "note": "sub-（在下）+ mit（送）→ 呈交",
                "examples": [
                  {
                    "english": "Please submit your report by Friday.",
                    "chinese": "请在周五前提交报告。"
                  }
                ],
                "memoryTip": "sub-（在下）+ mit（送）→ 呈交。",
                "entryId": "sample_roots_advanced_roots_mit_submit"
              },
              {
                "text": "transmit",
                "explains": "v. 传送，传达；发射",
                "phonetic": "/trænz'mɪt; trɑːnz-; -ns-/",
                "freq": 12164,
                "note": "trans-（横跨）+ mit（送）→ 传送",
                "examples": [
                  {
                    "english": "The station transmits signals all day.",
                    "chinese": "电台全天传送信号。"
                  }
                ],
                "memoryTip": "trans-（横跨）+ mit。",
                "entryId": "sample_roots_advanced_roots_mit_transmit"
              }
            ]
          },
          {
            "keyType": "root",
            "keyValue": "miss",
            "keyDescription": "送、派：mission 使命，dismiss 送走",
            "note": "miss 与 mit 同源（送）。mission 被派出的任务，dismiss 送走→解散，permission 放行→许可，missile 被投掷的东西→导弹。",
            "words": [
              {
                "text": "mission",
                "explains": "n. 使命，任务；使团",
                "phonetic": "/'mɪʃ(ə)n/",
                "freq": 1164,
                "note": "miss（送）+ -ion → 被派出的任务",
                "examples": [
                  {
                    "english": "Their mission is to help others.",
                    "chinese": "他们的使命是帮助他人。"
                  }
                ],
                "memoryTip": "miss（送）+ -ion。",
                "entryId": "sample_roots_advanced_roots_miss_mission"
              },
              {
                "text": "permission",
                "explains": "n. 允许，许可，同意",
                "phonetic": "/pə'mɪʃ(ə)n/",
                "freq": 1871,
                "note": "per-（通过）+ miss（送）+ -ion → 许可",
                "examples": [
                  {
                    "english": "You need permission to enter.",
                    "chinese": "你需要许可才能进入。"
                  }
                ],
                "memoryTip": "permit 的名词形式。",
                "entryId": "sample_roots_advanced_roots_miss_permission"
              },
              {
                "text": "missile",
                "explains": "n. 导弹；发射物",
                "phonetic": "/'mɪsaɪl/",
                "freq": 5284,
                "note": "miss（送）+ -ile（物）→ 被投掷的东西→导弹",
                "examples": [
                  {
                    "english": "The missile hit the target.",
                    "chinese": "导弹击中了目标。"
                  }
                ],
                "memoryTip": "miss（送）+ -ile（物）→ 被投出去的东西。",
                "entryId": "sample_roots_advanced_roots_miss_missile"
              },
              {
                "text": "transmission",
                "explains": "n. 传送；传动；发射",
                "phonetic": "/trænz'mɪʃ(ə)n; trɑːnz-; -ns-/",
                "freq": 5937,
                "note": "trans-（横跨）+ miss（送）+ -ion → 传送",
                "examples": [
                  {
                    "english": "The transmission was interrupted.",
                    "chinese": "信号传输中断了。"
                  }
                ],
                "memoryTip": "transmit + -ion。",
                "entryId": "sample_roots_advanced_roots_miss_transmission"
              },
              {
                "text": "dismiss",
                "explains": "v. 不再考虑；解雇",
                "phonetic": "/dɪs'mɪs/",
                "freq": 8131,
                "note": "dis-（离开）+ miss（送）→ 送走→解散",
                "examples": [
                  {
                    "english": "The teacher dismissed the class early.",
                    "chinese": "老师提前下课了。"
                  }
                ],
                "memoryTip": "dis-（离开）+ miss（送）→ 送走。",
                "entryId": "sample_roots_advanced_roots_miss_dismiss"
              },
              {
                "text": "admission",
                "explains": "n. 承认；允许进入",
                "phonetic": "/əd'mɪʃ(ə)n/",
                "freq": 8667,
                "note": "ad-（向）+ miss（送）+ -ion → 准许进入",
                "examples": [
                  {
                    "english": "Admission is free on Sundays.",
                    "chinese": "周日免费入场。"
                  }
                ],
                "memoryTip": "ad-（向）+ miss（送）+ -ion。",
                "entryId": "sample_roots_advanced_roots_miss_admission"
              }
            ]
          },
          {
            "keyType": "root",
            "keyValue": "duct",
            "keyDescription": "引导：conduct 引导，product 生产出来",
            "note": "拉丁 ducere（引导）。produce 引出→生产，introduce 引进→介绍，conduct 引导→指挥/实施，reduce 引回→减少。",
            "words": [
              {
                "text": "production",
                "explains": "n. 生产；总产量",
                "phonetic": "/prə'dʌkʃ(ə)n/",
                "freq": 2779,
                "note": "produce + -tion（名词后缀）→ 生产",
                "examples": [
                  {
                    "english": "The factory increased production.",
                    "chinese": "工厂提高了产量。"
                  }
                ],
                "memoryTip": "produce + -tion。",
                "entryId": "sample_roots_advanced_roots_duct_production"
              },
              {
                "text": "product",
                "explains": "n. 产品；产物；（乘）积",
                "phonetic": "/'prɒdʌkt/",
                "freq": 3172,
                "note": "pro-（向前）+ duct（引导）→ 生产出来的东西",
                "examples": [
                  {
                    "english": "This product sells well.",
                    "chinese": "这个产品卖得很好。"
                  }
                ],
                "memoryTip": "pro-（向前）+ duct（引导）→ 生产出来的东西。",
                "entryId": "sample_roots_advanced_roots_duct_product"
              },
              {
                "text": "conduct",
                "explains": "n. 举止，行为",
                "phonetic": "/'kɒndʌkt/",
                "freq": 4361,
                "note": "con-（共同）+ duct（引导）→ 引导→指挥/实施",
                "examples": [
                  {
                    "english": "They conducted a survey.",
                    "chinese": "他们进行了一项调查。"
                  }
                ],
                "memoryTip": "con-（一起）+ duct（引导）→ 引导实施。",
                "entryId": "sample_roots_advanced_roots_duct_conduct"
              },
              {
                "text": "introduction",
                "explains": "n. 介绍；引进；引言",
                "phonetic": "/,ɪntrə'dʌkʃ(ə)n/",
                "freq": 8529,
                "note": "introduce + -tion（名词后缀）→ 介绍",
                "examples": [
                  {
                    "english": "The book has a short introduction.",
                    "chinese": "这本书有一个简短引言。"
                  }
                ],
                "memoryTip": "introduce + -tion。",
                "entryId": "sample_roots_advanced_roots_duct_introduction"
              },
              {
                "text": "conductor",
                "explains": "n. 售票员；（乐队）指挥",
                "phonetic": "/kən'dʌktə/",
                "freq": 9268,
                "note": "conduct + -or（人）→ 指挥/乘务员",
                "examples": [
                  {
                    "english": "The conductor led the orchestra.",
                    "chinese": "指挥带领管弦乐队。"
                  }
                ],
                "memoryTip": "conduct + -or（人）。",
                "entryId": "sample_roots_advanced_roots_duct_conductor"
              },
              {
                "text": "reduction",
                "explains": "n. 减少，减小，缩减",
                "phonetic": "/rɪ'dʌkʃ(ə)n/",
                "freq": 14487,
                "note": "reduce + -tion（名词后缀）→ 减少",
                "examples": [
                  {
                    "english": "The store offered a price reduction.",
                    "chinese": "商店提供了降价。"
                  }
                ],
                "memoryTip": "reduce + -tion。",
                "entryId": "sample_roots_advanced_roots_duct_reduction"
              }
            ]
          },
          {
            "keyType": "root",
            "keyValue": "tract",
            "keyDescription": "拉、拖：attract 拉过来，contract 拉紧",
            "note": "拉丁 trahere（拉、拖）。attract 拉过来→吸引，contract 拉紧→合同/收缩，extract 拉出来→提取，distract 拉开→分心。",
            "words": [
              {
                "text": "contract",
                "explains": "n. 契约，合同",
                "phonetic": "/'kɒntrækt/",
                "freq": 1827,
                "note": "con-（共同）+ tract（拉）→ 拉紧→合同/收缩",
                "examples": [
                  {
                    "english": "They signed a two-year contract.",
                    "chinese": "他们签了两年合同。"
                  }
                ],
                "memoryTip": "con-（一起）+ tract（拉紧）。",
                "entryId": "sample_roots_advanced_roots_tract_contract"
              },
              {
                "text": "attractive",
                "explains": "adj. 有吸引力的",
                "phonetic": "/ə'træktɪv/",
                "freq": 3084,
                "note": "attract + -ive（形容词后缀）→ 有吸引力的",
                "examples": [
                  {
                    "english": "The offer is very attractive.",
                    "chinese": "这个提议很有吸引力。"
                  }
                ],
                "memoryTip": "attract + -ive。",
                "entryId": "sample_roots_advanced_roots_tract_attractive"
              },
              {
                "text": "attract",
                "explains": "v. 吸引；引起……的兴趣；诱惑",
                "phonetic": "/ə'trækt/",
                "freq": 6246,
                "note": "at-（向）+ tract（拉）→ 拉过来→吸引",
                "examples": [
                  {
                    "english": "The show attracted many visitors.",
                    "chinese": "展览吸引了许多游客。"
                  }
                ],
                "memoryTip": "at-（向）+ tract（拉）。",
                "entryId": "sample_roots_advanced_roots_tract_attract"
              },
              {
                "text": "distract",
                "explains": "v. 分散（心思）；打扰",
                "phonetic": "/dɪ'strækt/",
                "freq": 6552,
                "note": "dis-（分开）+ tract（拉）→ 拉开→分心",
                "examples": [
                  {
                    "english": "Do not distract the driver.",
                    "chinese": "不要分散司机的注意力。"
                  }
                ],
                "memoryTip": "dis-（分开）+ tract（拉）。",
                "entryId": "sample_roots_advanced_roots_tract_distract"
              },
              {
                "text": "tractor",
                "explains": "n. 拖拉机；牵引车",
                "phonetic": "/'træktə/",
                "freq": 8476,
                "note": "tract（拉）+ -or（物）→ 拖拉机",
                "examples": [
                  {
                    "english": "The farmer drove a tractor.",
                    "chinese": "农民开着一辆拖拉机。"
                  }
                ],
                "memoryTip": "tract（拉）+ -or（物）。",
                "entryId": "sample_roots_advanced_roots_tract_tractor"
              },
              {
                "text": "extract",
                "explains": "v. 取出；提取；n. 摘录",
                "phonetic": "/ˈekstrækt/",
                "freq": 8949,
                "note": "ex-（出）+ tract（拉）→ 拉出来→提取",
                "examples": [
                  {
                    "english": "They extract oil from seeds.",
                    "chinese": "他们从种子中提取油。"
                  }
                ],
                "memoryTip": "ex-（出）+ tract（拉）。",
                "entryId": "sample_roots_advanced_roots_tract_extract"
              },
              {
                "text": "abstract",
                "explains": "adj. 抽象的；n. 摘要",
                "phonetic": "/'æbstrækt/",
                "freq": 13067,
                "note": "abs-（离开）+ tract（拉）→ 拉开→抽象的",
                "examples": [
                  {
                    "english": "The idea is too abstract.",
                    "chinese": "这个想法太抽象了。"
                  }
                ],
                "memoryTip": "abs-（离开）+ tract（拉）→ 拉离具体事物。",
                "entryId": "sample_roots_advanced_roots_tract_abstract"
              }
            ]
          },
          {
            "keyType": "root",
            "keyValue": "struct",
            "keyDescription": "建造、堆叠：construct 建造",
            "note": "拉丁 struere（建造、堆叠）。construct 建造，instruct 在头脑里搭建→指导，destruction 拆毁，obstruct 挡住建造→阻碍。",
            "words": [
              {
                "text": "construction",
                "explains": "n. 建造；建筑；建筑物",
                "phonetic": "/kən'strʌkʃ(ə)n/",
                "freq": 3140,
                "note": "construct + -ion（名词后缀）→ 建造",
                "examples": [
                  {
                    "english": "The construction will take a year.",
                    "chinese": "这项建设需要一年。"
                  }
                ],
                "memoryTip": "construct + -ion。",
                "entryId": "sample_roots_advanced_roots_struct_construction"
              },
              {
                "text": "destruction",
                "explains": "n. 破坏，毁灭，消灭",
                "phonetic": "/dɪ'strʌkʃ(ə)n/",
                "freq": 3650,
                "note": "de-（向下）+ struct（建造）+ -ion → 拆毁",
                "examples": [
                  {
                    "english": "The storm caused great destruction.",
                    "chinese": "风暴造成了巨大破坏。"
                  }
                ],
                "memoryTip": "de-（向下）+ struct（建造）+ -ion。",
                "entryId": "sample_roots_advanced_roots_struct_destruction"
              },
              {
                "text": "structure",
                "explains": "n. 结构；构造；建筑物；v. 组织；构成；建造",
                "phonetic": "/'strʌktʃə/",
                "freq": 4001,
                "note": "struct（建造）+ -ure → 建造出来的结构",
                "examples": [
                  {
                    "english": "The structure is strong and simple.",
                    "chinese": "这个结构坚固又简单。"
                  }
                ],
                "memoryTip": "struct（建造）+ -ure。",
                "entryId": "sample_roots_advanced_roots_struct_structure"
              },
              {
                "text": "instruction",
                "explains": "n. 命令；教学；教训",
                "phonetic": "/ɪn'strʌkʃ(ə)n/",
                "freq": 11066,
                "note": "instruct + -ion（名词后缀）→ 指导/说明",
                "examples": [
                  {
                    "english": "Read the instructions carefully.",
                    "chinese": "仔细阅读说明。"
                  }
                ],
                "memoryTip": "instruct + -ion。",
                "entryId": "sample_roots_advanced_roots_struct_instruction"
              },
              {
                "text": "construct",
                "explains": "v. 建造；建设；构筑",
                "phonetic": "/kən'strʌkt/",
                "freq": 12735,
                "note": "con-（共同）+ struct（建造）→ 建造",
                "examples": [
                  {
                    "english": "They plan to construct a new bridge.",
                    "chinese": "他们计划建一座新桥。"
                  }
                ],
                "memoryTip": "con-（共同）+ struct（建造）。",
                "entryId": "sample_roots_advanced_roots_struct_construct"
              },
              {
                "text": "instruct",
                "explains": "v. 指示；教；通知",
                "phonetic": "/ɪn'strʌkt/",
                "freq": 14869,
                "note": "in-（在内）+ struct（搭建）→ 在头脑里搭建→指导",
                "examples": [
                  {
                    "english": "The teacher instructed us to be quiet.",
                    "chinese": "老师指示我们安静。"
                  }
                ],
                "memoryTip": "in-（在内）+ struct（搭建）→ 在头脑里搭建。",
                "entryId": "sample_roots_advanced_roots_struct_instruct"
              },
              {
                "text": "obstruct",
                "explains": "v. 妨碍；阻塞；遮断",
                "phonetic": "/əb'strʌkt/",
                "freq": 28811,
                "note": "ob-（对着）+ struct（建造）→ 挡住→阻碍",
                "examples": [
                  {
                    "english": "A fallen tree obstructed the road.",
                    "chinese": "倒下的树挡住了路。"
                  }
                ],
                "memoryTip": "ob-（对着）+ struct（建造）→ 挡住。",
                "entryId": "sample_roots_advanced_roots_struct_obstruct"
              }
            ]
          },
          {
            "keyType": "root",
            "keyValue": "vid",
            "keyDescription": "看：video 看见的画面，evidence 看得见的证据",
            "note": "vid 与 vis 同源，拉丁 videre（看）。video 看见的画面，evidence 看得见的证据，evident 明显的；provide 是“向前看→预先准备”。",
            "words": [
              {
                "text": "evidence",
                "explains": "n. 根据；证据，证人",
                "phonetic": "/'evɪd(ə)ns/",
                "freq": 766,
                "note": "e-（出）+ vid（看）+ -ence → 看得见的证据",
                "examples": [
                  {
                    "english": "There is no evidence for that claim.",
                    "chinese": "那个说法没有证据。"
                  }
                ],
                "memoryTip": "e-（出）+ vid（看）+ -ence → 看得见的东西。",
                "entryId": "sample_roots_advanced_roots_vid_evidence"
              },
              {
                "text": "video",
                "explains": "adj. 录像的",
                "phonetic": "/'vɪdɪəʊ/",
                "freq": 1280,
                "note": "vid（看）+ -eo → 看见的画面",
                "examples": [
                  {
                    "english": "We watched a short video.",
                    "chinese": "我们看了一段短视频。"
                  }
                ],
                "memoryTip": "vid（看）+ -eo。",
                "entryId": "sample_roots_advanced_roots_vid_video"
              },
              {
                "text": "provide",
                "explains": "v. 提供；装备，供给",
                "phonetic": "/prə'vaɪd/",
                "freq": 2581,
                "note": "pro-（向前）+ vid（看）→ 预先准备→提供",
                "examples": [
                  {
                    "english": "They provide free lunch at school.",
                    "chinese": "学校提供免费午餐。"
                  }
                ],
                "memoryTip": "pro-（向前）+ vid（看）→ 预先准备。",
                "entryId": "sample_roots_advanced_roots_vid_provide"
              },
              {
                "text": "evidently",
                "explains": "adv. 显然，明显地；清楚地",
                "phonetic": "/'evɪd(ə)ntlɪ/",
                "freq": 9698,
                "examples": [
                  {
                    "english": "He was evidently very tired.",
                    "chinese": "他显然非常累。"
                  }
                ],
                "memoryTip": "evident + -ly。",
                "entryId": "sample_roots_advanced_roots_vid_evidently"
              },
              {
                "text": "evident",
                "explains": "adj. 明显的，明白的",
                "phonetic": "/'evɪd(ə)nt/",
                "freq": 15007,
                "note": "e-（出）+ vid（看）+ -ent → 明显的",
                "examples": [
                  {
                    "english": "Her joy was evident to everyone.",
                    "chinese": "她的喜悦大家都看得出来。"
                  }
                ],
                "memoryTip": "e-（出）+ vid（看）+ -ent。",
                "entryId": "sample_roots_advanced_roots_vid_evident"
              }
            ]
          },
          {
            "keyType": "root",
            "keyValue": "geo",
            "keyDescription": "地球、土地：geography 地理，geometry 测量土地",
            "note": "希腊 gē（土地）。geography 描写大地→地理，geometry 测量土地→几何，geology 研究土地→地质学。",
            "words": [
              {
                "text": "geography",
                "explains": "n. 地理，地理学",
                "phonetic": "/dʒɪ'ɒgrəfɪ/",
                "freq": 11690,
                "note": "geo（土地）+ -graphy（写）→ 描写大地→地理",
                "examples": [
                  {
                    "english": "She studies geography at school.",
                    "chinese": "她在学校学地理。"
                  }
                ],
                "memoryTip": "geo（地）+ -graphy（写）。",
                "entryId": "sample_roots_advanced_roots_geo_geography"
              },
              {
                "text": "geometry",
                "explains": "n. 几何，几何学",
                "phonetic": "/dʒɪ'ɒmɪtrɪ/",
                "freq": 14985,
                "note": "geo（土地）+ -metry（测量）→ 测量土地→几何",
                "examples": [
                  {
                    "english": "Geometry deals with shapes and space.",
                    "chinese": "几何学研究形状和空间。"
                  }
                ],
                "memoryTip": "geo（地）+ -metry（测量）。",
                "entryId": "sample_roots_advanced_roots_geo_geometry"
              },
              {
                "text": "geology",
                "explains": "n. 地质学；（某地）地质",
                "phonetic": "/dʒɪ'ɒlədʒɪ/",
                "freq": 19640,
                "note": "geo（土地）+ -logy（学科）→ 地质学",
                "examples": [
                  {
                    "english": "Geology studies rocks and the earth.",
                    "chinese": "地质学研究岩石和地球。"
                  }
                ],
                "memoryTip": "geo（地）+ -logy（学科）。",
                "entryId": "sample_roots_advanced_roots_geo_geology"
              },
              {
                "text": "geologist",
                "explains": "n. 地质学家，地质学者",
                "phonetic": "/dʒɪ'ɒlədʒɪst/",
                "freq": 19814,
                "note": "geology + -ist（人）→ 地质学家",
                "examples": [
                  {
                    "english": "The geologist examined the rock.",
                    "chinese": "地质学家检查了岩石。"
                  }
                ],
                "memoryTip": "geology + -ist（人）。",
                "entryId": "sample_roots_advanced_roots_geo_geologist"
              },
              {
                "text": "geographical",
                "explains": "adj. 地理的；地区（性）的",
                "phonetic": "/dʒɪə'græfɪk(ə)l/",
                "freq": 27342,
                "note": "geography + -ical → 地理的",
                "examples": [
                  {
                    "english": "The region has many geographical features.",
                    "chinese": "这个地区有许多地理特征。"
                  }
                ],
                "memoryTip": "geography + -ical。",
                "entryId": "sample_roots_advanced_roots_geo_geographical"
              }
            ]
          },
          {
            "keyType": "root",
            "keyValue": "graph",
            "keyDescription": "写、画、记录：photograph 用光记录",
            "note": "希腊 graphein（写、画）。photograph 用光记录→照片，paragraph 写在旁边→段落，biography 写生平→传记；graph 本身是“写下的图”。",
            "words": [
              {
                "text": "graph",
                "explains": "n. （曲线）图，图表",
                "phonetic": "/grɑːf; græf/",
                "freq": 21001,
                "note": "graph（写、画）→ 写下的图",
                "examples": [
                  {
                    "english": "The graph shows the sales trend.",
                    "chinese": "图表显示了销售趋势。"
                  }
                ],
                "memoryTip": "graph = 写下的图。",
                "entryId": "sample_roots_advanced_roots_graph_graph"
              },
              {
                "text": "photograph",
                "explains": "n. 照片，相片",
                "phonetic": "/'fəʊtəgrɑːf/",
                "freq": 3528,
                "note": "photo（光）+ graph（写）→ 用光记录→照片",
                "examples": [
                  {
                    "english": "He took a photograph of the lake.",
                    "chinese": "他拍了一张湖的照片。"
                  }
                ],
                "memoryTip": "photo（光）+ graph（写）。",
                "entryId": "sample_roots_advanced_roots_graph_photograph"
              },
              {
                "text": "geography",
                "explains": "n. 地理，地理学",
                "phonetic": "/dʒɪ'ɒgrəfɪ/",
                "freq": 11690,
                "note": "geo（土地）+ -graphy（写）→ 描写大地→地理",
                "examples": [
                  {
                    "english": "She studies geography at school.",
                    "chinese": "她在学校学地理。"
                  }
                ],
                "memoryTip": "geo（地）+ -graphy（写）。",
                "entryId": "sample_roots_advanced_roots_graph_geography"
              },
              {
                "text": "paragraph",
                "explains": "n. （文章的）段，节",
                "phonetic": "/'pærəgrɑːf/",
                "freq": 12117,
                "note": "para-（旁边）+ graph（写）→ 写在旁边→段落",
                "examples": [
                  {
                    "english": "Read the first paragraph again.",
                    "chinese": "再读一遍第一段。"
                  }
                ],
                "memoryTip": "para-（旁边）+ graph（写）。",
                "entryId": "sample_roots_advanced_roots_graph_paragraph"
              },
              {
                "text": "biography",
                "explains": "n. 传记；档案；个人简介",
                "phonetic": "/baɪ'ɒgrəfɪ/",
                "freq": 16735,
                "note": "bio（生命）+ -graphy（写）→ 写生平→传记",
                "examples": [
                  {
                    "english": "She wrote a biography of the scientist.",
                    "chinese": "她写了一本科学家传记。"
                  }
                ],
                "memoryTip": "bio（生命）+ -graphy（写）。",
                "entryId": "sample_roots_advanced_roots_graph_biography"
              }
            ]
          },
          {
            "keyType": "root",
            "keyValue": "phon",
            "keyDescription": "声音：telephone 远处的声音",
            "note": "希腊 phōnē（声音）。telephone 远处的声音，microphone 把声音放大，symphony 声音一起响→交响乐；phonetic 语音的。",
            "words": [
              {
                "text": "phone",
                "explains": "n. 电话，电话机",
                "phonetic": "/fəʊn/",
                "freq": 333,
                "note": "phon（声音）+ -e → 电话",
                "examples": [
                  {
                    "english": "My phone is on the table.",
                    "chinese": "我的手机在桌上。"
                  }
                ],
                "memoryTip": "phon（声音）+ -e。",
                "entryId": "sample_roots_advanced_roots_phon_phone"
              },
              {
                "text": "telephone",
                "explains": "n. （美）电话；电话机；电话耳机；v. 打电话",
                "phonetic": "/'telɪfəʊn/",
                "freq": 1988,
                "note": "tele-（远）+ phon（声音）→ 远处的声音",
                "examples": [
                  {
                    "english": "Please answer the telephone.",
                    "chinese": "请接电话。"
                  }
                ],
                "memoryTip": "tele-（远）+ phone（声音）。",
                "entryId": "sample_roots_advanced_roots_phon_telephone"
              },
              {
                "text": "microphone",
                "explains": "n. 话筒，麦克风",
                "phonetic": "/'maɪkrəfəʊn/",
                "freq": 7946,
                "note": "micro-（小）+ phon（声音）→ 把声音放大",
                "examples": [
                  {
                    "english": "Speak into the microphone.",
                    "chinese": "对着麦克风说话。"
                  }
                ],
                "memoryTip": "micro-（小）+ phon（声音）。",
                "entryId": "sample_roots_advanced_roots_phon_microphone"
              },
              {
                "text": "symphony",
                "explains": "n. 交响乐；交响乐团",
                "phonetic": "/'sɪmf(ə)nɪ/",
                "freq": 10686,
                "note": "sym-（共同）+ phon（声音）→ 声音一起响→交响乐",
                "examples": [
                  {
                    "english": "The symphony lasted an hour.",
                    "chinese": "交响乐持续了一小时。"
                  }
                ],
                "memoryTip": "sym-（共同）+ phon（声音）。",
                "entryId": "sample_roots_advanced_roots_phon_symphony"
              },
              {
                "text": "phonetic",
                "explains": "adj. 语音的，语音学的；音形一致的；发音有细微区别的",
                "phonetic": "/fə'netɪk/",
                "note": "phon（声音）+ -etic → 语音的",
                "examples": [
                  {
                    "english": "The book explains phonetic symbols.",
                    "chinese": "这本书讲解音标。"
                  }
                ],
                "memoryTip": "phon（声音）+ -etic。",
                "entryId": "sample_roots_advanced_roots_phon_phonetic"
              }
            ]
          },
          {
            "keyType": "root",
            "keyValue": "audi",
            "keyDescription": "听：audience 听众，audio 音频",
            "note": "拉丁 audire（听）。audience 听众，audio 音频，auditorium 礼堂；audible 听得见的，audition 试听/试镜。",
            "words": [
              {
                "text": "audience",
                "explains": "n. 听众，观众，读者",
                "phonetic": "/'ɔːdɪəns/",
                "freq": 1605,
                "note": "audi（听）+ -ence → 听众",
                "examples": [
                  {
                    "english": "The audience clapped at the end.",
                    "chinese": "演出结束时观众鼓掌。"
                  }
                ],
                "memoryTip": "audi（听）+ -ence。",
                "entryId": "sample_roots_advanced_roots_audi_audience"
              },
              {
                "text": "audition",
                "explains": "n. 听力，听觉；试听；v. 试听；试音",
                "phonetic": "/ɔː'dɪʃ(ə)n/",
                "freq": 4332,
                "note": "audi（听）+ -ition → 试听/试镜",
                "examples": [
                  {
                    "english": "She has an audition next week.",
                    "chinese": "她下周有一场试镜。"
                  }
                ],
                "memoryTip": "audi（听）+ -ition。",
                "entryId": "sample_roots_advanced_roots_audi_audition"
              },
              {
                "text": "audio",
                "explains": "adj. 声音的；[声] 音频的，[声] 声频的",
                "phonetic": "/'ɔːdɪəʊ/",
                "freq": 7649,
                "note": "audi（听）+ -o → 音频",
                "examples": [
                  {
                    "english": "The audio quality is excellent.",
                    "chinese": "音频质量很好。"
                  }
                ],
                "memoryTip": "audi（听）+ -o。",
                "entryId": "sample_roots_advanced_roots_audi_audio"
              },
              {
                "text": "audible",
                "explains": "adj. 听得见的",
                "phonetic": "/'ɔːdɪb(ə)l/",
                "freq": 11373,
                "note": "audi（听）+ -ible（可…的）→ 听得见的",
                "examples": [
                  {
                    "english": "His voice was barely audible.",
                    "chinese": "他的声音几乎听不见。"
                  }
                ],
                "memoryTip": "audi（听）+ -ible。",
                "entryId": "sample_roots_advanced_roots_audi_audible"
              },
              {
                "text": "auditorium",
                "explains": "n. 礼堂，会堂；观众席",
                "phonetic": "/ɔːdɪ'tɔːrɪəm/",
                "freq": 17043,
                "note": "audi（听）+ -orium（场所）→ 礼堂",
                "examples": [
                  {
                    "english": "The auditorium was full of students.",
                    "chinese": "礼堂里坐满了学生。"
                  }
                ],
                "memoryTip": "audi（听）+ -orium（场所）。",
                "entryId": "sample_roots_advanced_roots_audi_auditorium"
              }
            ]
          },
          {
            "keyType": "root",
            "keyValue": "bio",
            "keyDescription": "生命：biology 生物学，biography 写生平",
            "note": "希腊 bios（生命）。biology 生物学，biography 写生平→传记；biological 生物的，biologist 生物学家，autobiography 自传。",
            "words": [
              {
                "text": "biological",
                "explains": "adj. 生物的；生物学的",
                "phonetic": "/baɪə(ʊ)'lɒdʒɪk(ə)l/",
                "freq": 6177,
                "note": "biology + -ical → 生物的",
                "examples": [
                  {
                    "english": "Biological research takes time.",
                    "chinese": "生物学研究需要时间。"
                  }
                ],
                "memoryTip": "biology + -ical。",
                "entryId": "sample_roots_advanced_roots_bio_biological"
              },
              {
                "text": "biology",
                "explains": "n. 生物学",
                "phonetic": "/baɪ'ɒlədʒɪ/",
                "freq": 7866,
                "note": "bio（生命）+ -logy（学科）→ 生物学",
                "examples": [
                  {
                    "english": "Biology is the study of life.",
                    "chinese": "生物学是研究生命的学科。"
                  }
                ],
                "memoryTip": "bio（生命）+ -logy（学科）。",
                "entryId": "sample_roots_advanced_roots_bio_biology"
              },
              {
                "text": "biography",
                "explains": "n. 传记；档案；个人简介",
                "phonetic": "/baɪ'ɒgrəfɪ/",
                "freq": 16735,
                "note": "bio（生命）+ -graphy（写）→ 写生平→传记",
                "examples": [
                  {
                    "english": "She wrote a biography of the scientist.",
                    "chinese": "她写了一本科学家传记。"
                  }
                ],
                "memoryTip": "bio（生命）+ -graphy（写）。",
                "entryId": "sample_roots_advanced_roots_bio_biography"
              },
              {
                "text": "biologist",
                "explains": "n. 生物学家",
                "phonetic": "/baɪ'ɒlədʒɪst/",
                "freq": 18052,
                "note": "biology + -ist（人）→ 生物学家",
                "examples": [
                  {
                    "english": "The biologist studies plants.",
                    "chinese": "这位生物学家研究植物。"
                  }
                ],
                "memoryTip": "biology + -ist。",
                "entryId": "sample_roots_advanced_roots_bio_biologist"
              },
              {
                "text": "autobiography",
                "explains": "n. 自传；自传文学",
                "phonetic": "/ɔːtəbaɪ'ɒgrəfɪ/",
                "freq": 21150,
                "note": "auto-（自己）+ biography（传记）→ 自传",
                "examples": [
                  {
                    "english": "He published his autobiography last year.",
                    "chinese": "他去年出版了自传。"
                  }
                ],
                "memoryTip": "auto-（自己）+ biography。",
                "entryId": "sample_roots_advanced_roots_bio_autobiography"
              }
            ]
          }
        ]
      }
    ]
  },
  {
    "name": "词缀册",
    "desc": "先学高频、最好举一反三的前缀和后缀，再进入派生页",
    "chapters": [
      {
        "name": "常用前缀",
        "pages": [
          {
            "keyType": "prefix",
            "keyValue": "un",
            "keyDescription": "不、相反：unhappy 不开心",
            "note": "un- 加在形容词或动词前表示否定：happy → unhappy，lock → unlock，known → unknown。",
            "words": [
              {
                "text": "unusual",
                "explains": "adj. 不寻常的；与众不同的；不平常的",
                "phonetic": "/ʌn'juːʒʊəl/",
                "freq": 2461,
                "examples": [
                  {
                    "english": "It is unusual to see snow here.",
                    "chinese": "这里下雪很少见。"
                  }
                ],
                "entryId": "sample_affixes_prefix_un_unusual"
              },
              {
                "text": "unknown",
                "explains": "adj. 不知道的；未知的",
                "phonetic": "/ʌn'nəʊn/",
                "freq": 2859,
                "examples": [
                  {
                    "english": "The cause is still unknown.",
                    "chinese": "原因仍然未知。"
                  }
                ],
                "entryId": "sample_affixes_prefix_un_unknown"
              },
              {
                "text": "unhappy",
                "explains": "adj. 不快乐的；不幸福的；不适当的",
                "phonetic": "/ʌn'hæpɪ/",
                "freq": 3303,
                "examples": [
                  {
                    "english": "He looked unhappy after the news.",
                    "chinese": "听到消息后他显得不开心。"
                  }
                ],
                "memoryTip": "un-（不）+ happy。",
                "entryId": "sample_affixes_prefix_un_unhappy"
              },
              {
                "text": "unable",
                "explains": "adj. 不会的，不能的；[劳经] 无能力的；不能胜任的",
                "phonetic": "/ʌn'eɪb(ə)l/",
                "freq": 3600,
                "examples": [
                  {
                    "english": "He was unable to attend.",
                    "chinese": "他无法出席。"
                  }
                ],
                "entryId": "sample_affixes_prefix_un_unable"
              },
              {
                "text": "unfair",
                "explains": "adj. 不公平的，不公正的",
                "phonetic": "/ʌn'feə/",
                "freq": 4355,
                "examples": [
                  {
                    "english": "The rule seems unfair.",
                    "chinese": "这条规则似乎不公平。"
                  }
                ],
                "entryId": "sample_affixes_prefix_un_unfair"
              },
              {
                "text": "unexpected",
                "explains": "adj. 想不到的，意外的",
                "phonetic": "/ʌnɪk'spektɪd; ʌnek-/",
                "freq": 4550,
                "examples": [
                  {
                    "english": "We had an unexpected visitor.",
                    "chinese": "我们迎来了一位不速之客。"
                  }
                ],
                "entryId": "sample_affixes_prefix_un_unexpected"
              },
              {
                "text": "unlock",
                "explains": "v. 开…的锁；开启",
                "phonetic": "/ʌn'lɒk/",
                "freq": 7305,
                "examples": [
                  {
                    "english": "She unlocked the door.",
                    "chinese": "她打开了门锁。"
                  }
                ],
                "entryId": "sample_affixes_prefix_un_unlock"
              }
            ]
          },
          {
            "keyType": "prefix",
            "keyValue": "re",
            "keyDescription": "再、重新、回：rewrite 重写",
            "note": "re- 表示“再一次、往回”：write → rewrite，view → review，turn → return，cycle → recycle。",
            "words": [
              {
                "text": "return",
                "explains": "v. 返回；报答；n. 返回；归还；回球；adj. 报答的；回程的；返回的",
                "phonetic": "/rɪ'tɜːn/",
                "freq": 667,
                "examples": [
                  {
                    "english": "Please return the book tomorrow.",
                    "chinese": "请明天还书。"
                  }
                ],
                "entryId": "sample_affixes_prefix_re_return"
              },
              {
                "text": "replace",
                "explains": "v. 把...放回原处",
                "phonetic": "/rɪ'pleɪs/",
                "freq": 3287,
                "examples": [
                  {
                    "english": "We need to replace the old machine.",
                    "chinese": "我们需要更换旧机器。"
                  }
                ],
                "entryId": "sample_affixes_prefix_re_replace"
              },
              {
                "text": "review",
                "explains": "v. 再检查；n. 复习",
                "phonetic": "/rɪ'vjuː/",
                "freq": 3845,
                "examples": [
                  {
                    "english": "Let us review the notes.",
                    "chinese": "我们复习一下笔记。"
                  }
                ],
                "entryId": "sample_affixes_prefix_re_review"
              },
              {
                "text": "recover",
                "explains": "v. 重新获得；挽回",
                "phonetic": "/rɪ'kʌvə/",
                "freq": 4114,
                "examples": [
                  {
                    "english": "He is recovering from a cold.",
                    "chinese": "他正在从感冒中恢复。"
                  }
                ],
                "entryId": "sample_affixes_prefix_re_recover"
              },
              {
                "text": "react",
                "explains": "v. 作出反应；有影响",
                "phonetic": "/rɪ'ækt/",
                "freq": 4710,
                "note": "re-（回）+ act（做）→ 反应",
                "examples": [
                  {
                    "english": "How did he react to the news?",
                    "chinese": "他对这个消息有什么反应？"
                  }
                ],
                "memoryTip": "re-（回）+ act → 反应。",
                "entryId": "sample_affixes_prefix_re_react"
              },
              {
                "text": "rewrite",
                "explains": "v. 改写；重写；n. 重写或改写的文稿；改写的作品",
                "phonetic": "/riː'raɪt/",
                "freq": 11446,
                "examples": [
                  {
                    "english": "Please rewrite this sentence.",
                    "chinese": "请重写这个句子。"
                  }
                ],
                "memoryTip": "re-（再）+ write。",
                "entryId": "sample_affixes_prefix_re_rewrite"
              },
              {
                "text": "recycle",
                "explains": "v. 使再循环；使…重新利用；n. 再生；再循环；重复利用",
                "phonetic": "/riː'saɪk(ə)l/",
                "freq": 19173,
                "examples": [
                  {
                    "english": "We recycle paper and glass.",
                    "chinese": "我们回收纸张和玻璃。"
                  }
                ],
                "entryId": "sample_affixes_prefix_re_recycle"
              }
            ]
          },
          {
            "keyType": "prefix",
            "keyValue": "dis",
            "keyDescription": "不、分离：disappear 消失",
            "note": "dis- 表示“相反、分开”：agree → disagree，appear → disappear，cover → discover。",
            "words": [
              {
                "text": "disappear",
                "explains": "v. 消失；不见；失踪",
                "phonetic": "/dɪsə'pɪə/",
                "freq": 2238,
                "examples": [
                  {
                    "english": "The sun disappeared behind the cloud.",
                    "chinese": "太阳消失在云后。"
                  }
                ],
                "memoryTip": "dis-（不/离开）+ appear。",
                "entryId": "sample_affixes_prefix_dis_disappear"
              },
              {
                "text": "discover",
                "explains": "v. 发现",
                "phonetic": "/dɪ'skʌvə/",
                "freq": 3523,
                "examples": [
                  {
                    "english": "They discovered a new planet.",
                    "chinese": "他们发现了一颗新行星。"
                  }
                ],
                "entryId": "sample_affixes_prefix_dis_discover"
              },
              {
                "text": "disagree",
                "explains": "v. 有分歧；不一致",
                "phonetic": "/dɪsə'griː/",
                "freq": 5217,
                "examples": [
                  {
                    "english": "I disagree with that idea.",
                    "chinese": "我不同意那个想法。"
                  }
                ],
                "entryId": "sample_affixes_prefix_dis_disagree"
              },
              {
                "text": "disorder",
                "explains": "n. 骚乱；混乱，杂乱",
                "freq": 6109,
                "examples": [
                  {
                    "english": "The room was in disorder.",
                    "chinese": "房间很乱。"
                  }
                ],
                "entryId": "sample_affixes_prefix_dis_disorder"
              },
              {
                "text": "dismiss",
                "explains": "v. 不再考虑；解雇",
                "phonetic": "/dɪs'mɪs/",
                "freq": 8131,
                "note": "dis-（离开）+ miss（送）→ 送走→解散",
                "examples": [
                  {
                    "english": "The teacher dismissed the class early.",
                    "chinese": "老师提前下课了。"
                  }
                ],
                "memoryTip": "dis-（离开）+ miss（送）→ 送走。",
                "entryId": "sample_affixes_prefix_dis_dismiss"
              },
              {
                "text": "dislike",
                "explains": "v. 不喜爱，厌恶；n. 不喜爱，厌恶",
                "phonetic": "/dɪs'laɪk/",
                "freq": 8368,
                "examples": [
                  {
                    "english": "She dislikes cold weather.",
                    "chinese": "她不喜欢寒冷的天气。"
                  }
                ],
                "entryId": "sample_affixes_prefix_dis_dislike"
              },
              {
                "text": "disable",
                "explains": "v. 使无能，使伤残",
                "phonetic": "/dɪs'eɪb(ə)l/",
                "freq": 14965,
                "examples": [
                  {
                    "english": "The accident disabled the machine.",
                    "chinese": "事故使机器无法运转。"
                  }
                ],
                "entryId": "sample_affixes_prefix_dis_disable"
              }
            ]
          },
          {
            "keyType": "prefix",
            "keyValue": "pre",
            "keyDescription": "前、预先：predict 预先说",
            "note": "pre- 表示“在…之前”：view → preview，dict → predict，pare → prepare，vent → prevent。",
            "words": [
              {
                "text": "prepare",
                "explains": "v. 准备，预备",
                "phonetic": "/prɪ'peə/",
                "freq": 1631,
                "examples": [
                  {
                    "english": "We need to prepare for the exam.",
                    "chinese": "我们需要为考试做准备。"
                  }
                ],
                "memoryTip": "pre-（预先）+ pare。",
                "entryId": "sample_affixes_prefix_pre_prepare"
              },
              {
                "text": "prefer",
                "explains": "v. 更喜欢",
                "phonetic": "/prɪ'fɜː/",
                "freq": 1641,
                "note": "pre-（在前）+ fer（带）→ 更看重→更喜欢",
                "examples": [
                  {
                    "english": "I prefer tea to coffee.",
                    "chinese": "比起咖啡我更喜欢茶。"
                  }
                ],
                "memoryTip": "pre-（在前）+ fer。",
                "entryId": "sample_affixes_prefix_pre_prefer"
              },
              {
                "text": "prevent",
                "explains": "v. 预防，防止；阻止",
                "phonetic": "/prɪ'vent/",
                "freq": 3386,
                "examples": [
                  {
                    "english": "Wash your hands to prevent illness.",
                    "chinese": "洗手以预防疾病。"
                  }
                ],
                "entryId": "sample_affixes_prefix_pre_prevent"
              },
              {
                "text": "previous",
                "explains": "adj. 先的；前的",
                "phonetic": "/'priːvɪəs/",
                "freq": 3524,
                "examples": [
                  {
                    "english": "The previous owner kept the garden.",
                    "chinese": "前任房主保留了花园。"
                  }
                ],
                "entryId": "sample_affixes_prefix_pre_previous"
              },
              {
                "text": "preserve",
                "explains": "v. 保护；保存；腌渍",
                "phonetic": "/prɪ'zɜːv/",
                "freq": 6599,
                "examples": [
                  {
                    "english": "We must preserve the old buildings.",
                    "chinese": "我们必须保护老建筑。"
                  }
                ],
                "entryId": "sample_affixes_prefix_pre_preserve"
              },
              {
                "text": "predict",
                "explains": "v. 预言，预告，预测",
                "phonetic": "/prɪ'dɪkt/",
                "freq": 7098,
                "note": "pre-（预先）+ dict（说）→ 预言",
                "examples": [
                  {
                    "english": "It is hard to predict the future.",
                    "chinese": "很难预测未来。"
                  }
                ],
                "memoryTip": "pre-（预先）+ dict（说）。",
                "entryId": "sample_affixes_prefix_pre_predict"
              },
              {
                "text": "precaution",
                "explains": "n. 预防；警惕",
                "phonetic": "/prɪ'kɔːʃ(ə)n/",
                "freq": 10918,
                "examples": [
                  {
                    "english": "Take precautions against fire.",
                    "chinese": "采取防火措施。"
                  }
                ],
                "entryId": "sample_affixes_prefix_pre_precaution"
              }
            ]
          },
          {
            "keyType": "prefix",
            "keyValue": "ex",
            "keyDescription": "出、向外：export 运出去",
            "note": "ex- 表示“向外、出”：port → export，it → exit，pect → expect，plain → explain。",
            "words": [
              {
                "text": "explain",
                "explains": "v. 解释；为…辩解",
                "phonetic": "/ɪk'spleɪn/",
                "freq": 695,
                "examples": [
                  {
                    "english": "Can you explain the rule?",
                    "chinese": "你能解释这条规则吗？"
                  }
                ],
                "entryId": "sample_affixes_prefix_ex_explain"
              },
              {
                "text": "expect",
                "explains": "v. 预料，预期；等待",
                "phonetic": "/ɪk'spekt; ek-/",
                "freq": 797,
                "examples": [
                  {
                    "english": "We expect rain tomorrow.",
                    "chinese": "我们预计明天有雨。"
                  }
                ],
                "entryId": "sample_affixes_prefix_ex_expect"
              },
              {
                "text": "except",
                "explains": "prep. 除…之外",
                "phonetic": "/ɪk'sept; ek-/",
                "freq": 811,
                "examples": [
                  {
                    "english": "Everyone came except Tom.",
                    "chinese": "除了汤姆，大家都来了。"
                  }
                ],
                "entryId": "sample_affixes_prefix_ex_except"
              },
              {
                "text": "experience",
                "explains": "n. 经验，感受；经历",
                "phonetic": "/ɪk'spɪərɪəns; ek-/",
                "freq": 1095,
                "examples": [
                  {
                    "english": "She has years of teaching experience.",
                    "chinese": "她有多年教学经验。"
                  }
                ],
                "entryId": "sample_affixes_prefix_ex_experience"
              },
              {
                "text": "exit",
                "explains": "n. 出口；退场；v. 退出",
                "phonetic": "/'eksɪt; 'egzɪt/",
                "freq": 3147,
                "examples": [
                  {
                    "english": "Please use the side exit.",
                    "chinese": "请走侧门出口。"
                  }
                ],
                "memoryTip": "ex-（出）+ it。",
                "entryId": "sample_affixes_prefix_ex_exit"
              },
              {
                "text": "expand",
                "explains": "v. 扩大；使膨胀",
                "phonetic": "/ɪk'spænd; ek-/",
                "freq": 7264,
                "examples": [
                  {
                    "english": "The company plans to expand.",
                    "chinese": "公司计划扩张。"
                  }
                ],
                "entryId": "sample_affixes_prefix_ex_expand"
              },
              {
                "text": "export",
                "explains": "v. 出口；输出",
                "phonetic": "/ˈekspɔːt；ɪkˈ-/",
                "freq": 14152,
                "note": "ex-（向外）+ port（搬运）→ 运出去",
                "examples": [
                  {
                    "english": "They export tea to Europe.",
                    "chinese": "他们向欧洲出口茶叶。"
                  }
                ],
                "memoryTip": "ex-（向外）+ port。",
                "entryId": "sample_affixes_prefix_ex_export"
              }
            ]
          },
          {
            "keyType": "prefix",
            "keyValue": "inter",
            "keyDescription": "在…之间、相互（连在一起）：international 国际的",
            "note": "拉丁 inter（在…之间、相互，连在一起）。inter + net → internet 互联网，inter + act → interact 互动，inter + connect → interconnect 互联，inter + national → international 国际的。",
            "words": [
              {
                "text": "interview",
                "explains": "n. 接见；会见；面谈",
                "phonetic": "/'ɪntəvjuː/",
                "freq": 1727,
                "note": "inter-（相互）+ view（看）→ 面对面交谈",
                "examples": [
                  {
                    "english": "I have a job interview tomorrow.",
                    "chinese": "我明天有一场求职面试。"
                  }
                ],
                "memoryTip": "inter-（相互）+ view（看）。",
                "entryId": "sample_affixes_prefix_inter_interview"
              },
              {
                "text": "internet",
                "explains": "n. 因特网",
                "phonetic": "/'ɪntənet/",
                "freq": 2347,
                "note": "inter-（之间）+ net（网）→ 互联网",
                "examples": [
                  {
                    "english": "I found the answer on the internet.",
                    "chinese": "我在网上找到了答案。"
                  }
                ],
                "memoryTip": "inter-（之间）+ net（网）。",
                "entryId": "sample_affixes_prefix_inter_internet"
              },
              {
                "text": "international",
                "explains": "adj. 国际的，世界（性）的",
                "phonetic": "/ɪntə'næʃ(ə)n(ə)l/",
                "freq": 2551,
                "note": "inter-（之间）+ national（国家的）→ 国际的",
                "examples": [
                  {
                    "english": "She works for an international company.",
                    "chinese": "她在一家国际公司工作。"
                  }
                ],
                "memoryTip": "inter-（之间）+ national。",
                "entryId": "sample_affixes_prefix_inter_international"
              },
              {
                "text": "internal",
                "explains": "adj. 国内的；内的",
                "phonetic": "/ɪn'tɜːn(ə)l/",
                "freq": 3766,
                "note": "inter-（在内）+ -al → 内部的",
                "examples": [
                  {
                    "english": "This is an internal matter.",
                    "chinese": "这是内部事务。"
                  }
                ],
                "memoryTip": "inter-（在内）+ -al。",
                "entryId": "sample_affixes_prefix_inter_internal"
              },
              {
                "text": "interact",
                "explains": "v. 相互作用",
                "phonetic": "/ɪntər'ækt/",
                "freq": 13926,
                "note": "inter-（相互）+ act（做）→ 互动",
                "examples": [
                  {
                    "english": "Children learn by interacting with others.",
                    "chinese": "孩子们通过与他人互动学习。"
                  }
                ],
                "memoryTip": "inter-（相互）+ act（做）。",
                "entryId": "sample_affixes_prefix_inter_interact"
              },
              {
                "text": "interaction",
                "explains": "n. 相互作用；干扰",
                "phonetic": "/ɪntər'ækʃ(ə)n/",
                "freq": 14082,
                "note": "interact + -ion（名词后缀）→ 相互作用",
                "examples": [
                  {
                    "english": "Online interaction is common now.",
                    "chinese": "现在线上互动很常见。"
                  }
                ],
                "memoryTip": "interact + -ion。",
                "entryId": "sample_affixes_prefix_inter_interaction"
              },
              {
                "text": "interface",
                "explains": "n. 分界面",
                "phonetic": "/'ɪntəfeɪs/",
                "freq": 15088,
                "note": "inter-（之间）+ face（面）→ 界面",
                "examples": [
                  {
                    "english": "The interface is easy to use.",
                    "chinese": "这个界面很容易使用。"
                  }
                ],
                "memoryTip": "inter- + face（面）。",
                "entryId": "sample_affixes_prefix_inter_interface"
              },
              {
                "text": "interpersonal",
                "explains": "adj. 人际的；人与人之间的",
                "phonetic": "/ɪntə'pɜːs(ə)n(ə)l/",
                "freq": 40952,
                "note": "inter-（之间）+ personal（个人的）→ 人际的",
                "examples": [
                  {
                    "english": "Good interpersonal skills are important.",
                    "chinese": "良好的人际交往能力很重要。"
                  }
                ],
                "memoryTip": "inter- + personal。",
                "entryId": "sample_affixes_prefix_inter_interpersonal"
              },
              {
                "text": "interconnect",
                "explains": "v. 使互相联系",
                "phonetic": "/ɪntəkə'nekt/",
                "note": "inter-（相互）+ connect（连接）→ 互相连接",
                "examples": [
                  {
                    "english": "These computers are interconnected.",
                    "chinese": "这些计算机互相连接。"
                  }
                ],
                "memoryTip": "inter- + connect。",
                "entryId": "sample_affixes_prefix_inter_interconnect"
              }
            ]
          },
          {
            "keyType": "text",
            "keyValue": "interact",
            "keyDescription": "inter- 相互 + act 做 → 互动；再看它的派生",
            "note": "interact = inter-（相互）+ act（做）→ 互动。加 -ion 成 interaction（名词，相互作用），加 -ive 成 interactive（形容词，交互式的）；interconnect 是同族词（inter- + connect）。",
            "words": [
              {
                "text": "interact",
                "explains": "v. 相互作用",
                "phonetic": "/ɪntər'ækt/",
                "freq": 13926,
                "note": "inter-（相互）+ act（做）→ 互动",
                "examples": [
                  {
                    "english": "Children learn by interacting with others.",
                    "chinese": "孩子们通过与他人互动学习。"
                  }
                ],
                "memoryTip": "inter-（相互）+ act（做）。",
                "entryId": "sample_affixes_prefix_interact_interact"
              },
              {
                "text": "interaction",
                "explains": "n. 相互作用；干扰",
                "phonetic": "/ɪntər'ækʃ(ə)n/",
                "freq": 14082,
                "note": "interact + -ion（名词后缀）→ 相互作用",
                "examples": [
                  {
                    "english": "Online interaction is common now.",
                    "chinese": "现在线上互动很常见。"
                  }
                ],
                "memoryTip": "interact + -ion。",
                "entryId": "sample_affixes_prefix_interact_interaction"
              },
              {
                "text": "interactive",
                "explains": "adj. 交互式的；相互作用的",
                "phonetic": "/ɪntər'æktɪv/",
                "freq": 26269,
                "note": "interact + -ive（形容词后缀）→ 交互式的",
                "examples": [
                  {
                    "english": "The app has an interactive map.",
                    "chinese": "这个应用有互动地图。"
                  }
                ],
                "memoryTip": "interact + -ive。",
                "entryId": "sample_affixes_prefix_interact_interactive"
              },
              {
                "text": "interconnect",
                "explains": "v. 使互相联系",
                "phonetic": "/ɪntəkə'nekt/",
                "note": "inter-（相互）+ connect（连接）→ 互相连接",
                "examples": [
                  {
                    "english": "These computers are interconnected.",
                    "chinese": "这些计算机互相连接。"
                  }
                ],
                "memoryTip": "inter- + connect。",
                "entryId": "sample_affixes_prefix_interact_interconnect"
              }
            ]
          },
          {
            "keyType": "prefix",
            "keyValue": "trans",
            "keyDescription": "横跨、转移：transport 运输",
            "note": "trans- 表示“横跨、转移”：port → transport，fer → transfer，form → transform，late → translate。",
            "words": [
              {
                "text": "transfer",
                "explains": "v. 转移；调动",
                "phonetic": "/træns'fɜː; trɑːns-; -nz-/",
                "freq": 2816,
                "note": "trans-（横跨）+ fer（带）→ 转移",
                "examples": [
                  {
                    "english": "Please transfer the money today.",
                    "chinese": "请今天转账。"
                  }
                ],
                "memoryTip": "trans-（转移）+ fer。",
                "entryId": "sample_affixes_prefix_trans_transfer"
              },
              {
                "text": "transport",
                "explains": "v. 运输；n. 运输",
                "phonetic": "/træn'spɔːt; trɑːn-/",
                "freq": 3644,
                "note": "trans-（横跨）+ port（搬运）→ 运输",
                "examples": [
                  {
                    "english": "We transport goods by train.",
                    "chinese": "我们用火车运输货物。"
                  }
                ],
                "memoryTip": "trans-（横跨）+ port。",
                "entryId": "sample_affixes_prefix_trans_transport"
              },
              {
                "text": "translate",
                "explains": "v. 翻译；转化；解释；转变为；调动",
                "phonetic": "/træns'leɪt; trɑːns-; -nz-/",
                "freq": 7286,
                "examples": [
                  {
                    "english": "Please translate this sentence.",
                    "chinese": "请翻译这个句子。"
                  }
                ],
                "entryId": "sample_affixes_prefix_trans_translate"
              },
              {
                "text": "transportation",
                "explains": "n. 运输，运送，客运",
                "phonetic": "/trænspɔː'teɪʃ(ə)n; trɑːns-/",
                "freq": 7798,
                "note": "transport + -ation（名词后缀）→ 运输",
                "examples": [
                  {
                    "english": "Public transportation is convenient here.",
                    "chinese": "这里的公共交通很方便。"
                  }
                ],
                "memoryTip": "transport + -ation。",
                "entryId": "sample_affixes_prefix_trans_transportation"
              },
              {
                "text": "transform",
                "explains": "v. 改变；改造；变换",
                "phonetic": "/træns'fɔːm; trɑːns-; -nz-/",
                "freq": 7936,
                "note": "trans-（改变）+ form（形状）→ 变形",
                "examples": [
                  {
                    "english": "The city has transformed in ten years.",
                    "chinese": "这座城市十年间变了样。"
                  }
                ],
                "memoryTip": "trans-（改变）+ form → 变形。",
                "entryId": "sample_affixes_prefix_trans_transform"
              },
              {
                "text": "transmit",
                "explains": "v. 传送，传达；发射",
                "phonetic": "/trænz'mɪt; trɑːnz-; -ns-/",
                "freq": 12164,
                "note": "trans-（横跨）+ mit（送）→ 传送",
                "examples": [
                  {
                    "english": "The station transmits signals all day.",
                    "chinese": "电台全天传送信号。"
                  }
                ],
                "memoryTip": "trans-（横跨）+ mit。",
                "entryId": "sample_affixes_prefix_trans_transmit"
              },
              {
                "text": "transparent",
                "explains": "adj. 透明的；易识破的",
                "phonetic": "/træn'spær(ə)nt; trɑːn-; -'speə-/",
                "freq": 12280,
                "examples": [
                  {
                    "english": "The glass is transparent.",
                    "chinese": "玻璃是透明的。"
                  }
                ],
                "entryId": "sample_affixes_prefix_trans_transparent"
              }
            ]
          },
          {
            "keyType": "prefix",
            "keyValue": "pro",
            "keyDescription": "向前、支持：progress 前进",
            "note": "pro- 表示“向前、支持”：gress → progress，tect → protect，mote → promote，pose → propose。",
            "words": [
              {
                "text": "protect",
                "explains": "v. 保护，保卫，警戒",
                "phonetic": "/prə'tekt/",
                "freq": 825,
                "examples": [
                  {
                    "english": "We should protect the environment.",
                    "chinese": "我们应该保护环境。"
                  }
                ],
                "entryId": "sample_affixes_prefix_pro_protect"
              },
              {
                "text": "project",
                "explains": "n. 方案，工程；v. 伸出",
                "phonetic": "/prəˈdʒekt; ˈprɒdʒekt/",
                "freq": 1541,
                "note": "pro-（向前）+ ject（投）→ 向前投→项目/投射",
                "examples": [
                  {
                    "english": "We finished the project on time.",
                    "chinese": "我们按时完成了项目。"
                  }
                ],
                "memoryTip": "pro-（向前）+ ject（投）。",
                "entryId": "sample_affixes_prefix_pro_project"
              },
              {
                "text": "program",
                "explains": "n. 程序；节目单",
                "phonetic": "/'prəʊɡræm/",
                "freq": 1636,
                "examples": [
                  {
                    "english": "He wrote a small program.",
                    "chinese": "他写了一个小程序。"
                  }
                ],
                "entryId": "sample_affixes_prefix_pro_program"
              },
              {
                "text": "progress",
                "explains": "n. 前进；进展；进步",
                "phonetic": "/'prəʊgres/",
                "freq": 2460,
                "examples": [
                  {
                    "english": "She made great progress.",
                    "chinese": "她取得了很大进步。"
                  }
                ],
                "memoryTip": "pro-（向前）+ gress（走）。",
                "entryId": "sample_affixes_prefix_pro_progress"
              },
              {
                "text": "produce",
                "explains": "v. 产生；生产；展现",
                "phonetic": "/prə'djuːs/",
                "freq": 3398,
                "note": "pro-（向前）+ duc（引导）→ 引出→生产",
                "examples": [
                  {
                    "english": "The farm produces fresh milk.",
                    "chinese": "农场生产新鲜牛奶。"
                  }
                ],
                "entryId": "sample_affixes_prefix_pro_produce"
              },
              {
                "text": "propose",
                "explains": "v. 提议；求婚",
                "phonetic": "/prə'pəʊz/",
                "freq": 3830,
                "note": "pro-（向前）+ pos（放）→ 放到前面→提议",
                "examples": [
                  {
                    "english": "I propose a short break.",
                    "chinese": "我提议短暂休息。"
                  }
                ],
                "memoryTip": "pro-（向前）+ pos。",
                "entryId": "sample_affixes_prefix_pro_propose"
              },
              {
                "text": "promote",
                "explains": "v. 促进，发扬；提升",
                "phonetic": "/prə'məʊt/",
                "freq": 8520,
                "examples": [
                  {
                    "english": "They promoted her to manager.",
                    "chinese": "他们把她提升为经理。"
                  }
                ],
                "entryId": "sample_affixes_prefix_pro_promote"
              }
            ]
          },
          {
            "keyType": "prefix",
            "keyValue": "over",
            "keyDescription": "过度、在上：overcome 克服",
            "note": "over- 表示“在上、过度”：come → overcome，look → overlook，time → overtime，coat → overcoat。",
            "words": [
              {
                "text": "overnight",
                "explains": "adv. 一夜；突然",
                "phonetic": "/əʊvə'naɪt/",
                "freq": 4572,
                "examples": [
                  {
                    "english": "We stayed overnight in the city.",
                    "chinese": "我们在城里过了一夜。"
                  }
                ],
                "entryId": "sample_affixes_prefix_over_overnight"
              },
              {
                "text": "overcome",
                "explains": "v. 克服；战胜",
                "phonetic": "/əʊvə'kʌm/",
                "freq": 5068,
                "examples": [
                  {
                    "english": "He overcame many difficulties.",
                    "chinese": "他克服了许多困难。"
                  }
                ],
                "memoryTip": "over-（在上）+ come。",
                "entryId": "sample_affixes_prefix_over_overcome"
              },
              {
                "text": "overseas",
                "explains": "adv. 海外；adj. 在海外的",
                "phonetic": "/əʊvə'siːz/",
                "freq": 7047,
                "examples": [
                  {
                    "english": "She works overseas.",
                    "chinese": "她在海外工作。"
                  }
                ],
                "entryId": "sample_affixes_prefix_over_overseas"
              },
              {
                "text": "overtime",
                "explains": "n. 加班；加班的时间",
                "phonetic": "/'əʊvətaɪm/",
                "freq": 7425,
                "examples": [
                  {
                    "english": "He worked overtime last night.",
                    "chinese": "他昨晚加班了。"
                  }
                ],
                "entryId": "sample_affixes_prefix_over_overtime"
              },
              {
                "text": "overall",
                "explains": "n. 工装裤；adj. 全面的",
                "phonetic": "/'əʊvərɔːl/",
                "freq": 8144,
                "examples": [
                  {
                    "english": "Overall, the plan works.",
                    "chinese": "总的来说，这个计划可行。"
                  }
                ],
                "entryId": "sample_affixes_prefix_over_overall"
              },
              {
                "text": "overlook",
                "explains": "v. 忽略；未注意到；眺望",
                "phonetic": "/əʊvə'lʊk/",
                "freq": 12936,
                "examples": [
                  {
                    "english": "Do not overlook small mistakes.",
                    "chinese": "不要忽视小错误。"
                  }
                ],
                "entryId": "sample_affixes_prefix_over_overlook"
              },
              {
                "text": "overcoat",
                "explains": "n. 外衣，大衣",
                "phonetic": "/'əʊvəkəʊt/",
                "freq": 20478,
                "examples": [
                  {
                    "english": "He wore a warm overcoat.",
                    "chinese": "他穿着一件暖和的大衣。"
                  }
                ],
                "entryId": "sample_affixes_prefix_over_overcoat"
              }
            ]
          },
          {
            "keyType": "prefix",
            "keyValue": "under",
            "keyDescription": "在下、不足：understand 理解",
            "note": "under- 表示“在下、不足”：stand → understand，line → underline，go → undergo，estimate → underestimate。",
            "words": [
              {
                "text": "understand",
                "explains": "v. 理解；懂；获悉；推断；省略",
                "phonetic": "/ʌndə'stænd/",
                "freq": 235,
                "examples": [
                  {
                    "english": "I understand your point.",
                    "chinese": "我理解你的观点。"
                  }
                ],
                "memoryTip": "under + stand：站在下面听。",
                "entryId": "sample_affixes_prefix_under_understand"
              },
              {
                "text": "underneath",
                "explains": "prep,adv. 在下面，在底下",
                "phonetic": "/ʌndə'niːθ/",
                "freq": 3186,
                "examples": [
                  {
                    "english": "The cat is underneath the table.",
                    "chinese": "猫在桌子下面。"
                  }
                ],
                "entryId": "sample_affixes_prefix_under_underneath"
              },
              {
                "text": "undergo",
                "explains": "v. 经历，经受，忍受",
                "phonetic": "/ʌndə'gəʊ/",
                "freq": 15368,
                "examples": [
                  {
                    "english": "The building will undergo repairs.",
                    "chinese": "这栋楼将进行维修。"
                  }
                ],
                "entryId": "sample_affixes_prefix_under_undergo"
              },
              {
                "text": "undertake",
                "explains": "v. 从事；承担；保证",
                "phonetic": "/ʌndə'teɪk/",
                "freq": 17534,
                "examples": [
                  {
                    "english": "They undertook a difficult task.",
                    "chinese": "他们承担了一项艰巨任务。"
                  }
                ],
                "entryId": "sample_affixes_prefix_under_undertake"
              },
              {
                "text": "undergraduate",
                "explains": "n. 大学在校生",
                "phonetic": "/ʌndə'grædjʊət/",
                "freq": 35188,
                "examples": [
                  {
                    "english": "She is an undergraduate student.",
                    "chinese": "她是一名本科生。"
                  }
                ],
                "entryId": "sample_affixes_prefix_under_undergraduate"
              },
              {
                "text": "underline",
                "explains": "v. 划线于…之下",
                "phonetic": "/ʌndə'laɪn/",
                "freq": 38062,
                "examples": [
                  {
                    "english": "Please underline the key words.",
                    "chinese": "请给关键词画线。"
                  }
                ],
                "entryId": "sample_affixes_prefix_under_underline"
              }
            ]
          },
          {
            "keyType": "prefix",
            "keyValue": "mis",
            "keyDescription": "错误、坏：mistake 错误",
            "note": "mis- 表示“错误、坏”：take → mistake，lead → mislead，understand → misunderstand。",
            "words": [
              {
                "text": "mistake",
                "explains": "n. 错误；v. 误解，弄错",
                "phonetic": "/mɪ'steɪk/",
                "freq": 750,
                "examples": [
                  {
                    "english": "Everyone makes mistakes.",
                    "chinese": "每个人都会犯错。"
                  }
                ],
                "memoryTip": "mis-（错）+ take（拿）。",
                "entryId": "sample_affixes_prefix_mis_mistake"
              },
              {
                "text": "misfortune",
                "explains": "n. 不幸，灾祸，灾难",
                "phonetic": "/mɪs'fɔːtʃuːn; -tʃ(ə)n/",
                "freq": 7975,
                "examples": [
                  {
                    "english": "He bore his misfortune bravely.",
                    "chinese": "他勇敢地承受不幸。"
                  }
                ],
                "entryId": "sample_affixes_prefix_mis_misfortune"
              },
              {
                "text": "misunderstand",
                "explains": "v. 误解，误会，曲解",
                "phonetic": "/,mɪsʌndə'stænd/",
                "freq": 9768,
                "examples": [
                  {
                    "english": "Do not misunderstand my meaning.",
                    "chinese": "不要误解我的意思。"
                  }
                ],
                "entryId": "sample_affixes_prefix_mis_misunderstand"
              },
              {
                "text": "mislead",
                "explains": "v. 将…引入歧途，误导",
                "phonetic": "/mɪs'liːd/",
                "freq": 20840,
                "examples": [
                  {
                    "english": "The sign may mislead visitors.",
                    "chinese": "这个标志可能会误导游客。"
                  }
                ],
                "entryId": "sample_affixes_prefix_mis_mislead"
              },
              {
                "text": "misbehave",
                "explains": "v. 作弊；行为不礼貌",
                "phonetic": "/mɪsbɪ'heɪv/",
                "freq": 26247,
                "examples": [
                  {
                    "english": "The child misbehaved in class.",
                    "chinese": "那个孩子在课堂上捣乱。"
                  }
                ],
                "entryId": "sample_affixes_prefix_mis_misbehave"
              }
            ]
          },
          {
            "keyType": "prefix",
            "keyValue": "out",
            "keyDescription": "出、超过：output 输出",
            "note": "out- 表示“向外、超过”：side → outside，put → output，standing → outstanding，line → outline。",
            "words": [
              {
                "text": "outside",
                "explains": "n. 外部；外表；adj. 外部的",
                "phonetic": "/aʊt'saɪd; 'aʊtsaɪd/",
                "freq": 534,
                "examples": [
                  {
                    "english": "The children are playing outside.",
                    "chinese": "孩子们在外面玩。"
                  }
                ],
                "entryId": "sample_affixes_prefix_out_outside"
              },
              {
                "text": "outstanding",
                "explains": "adj. 突出的，杰出的",
                "phonetic": "/aʊt'stændɪŋ/",
                "freq": 6627,
                "examples": [
                  {
                    "english": "Her work is outstanding.",
                    "chinese": "她的工作非常出色。"
                  }
                ],
                "entryId": "sample_affixes_prefix_out_outstanding"
              },
              {
                "text": "outcome",
                "explains": "n. 结果，后果，成果",
                "phonetic": "/'aʊtkʌm/",
                "freq": 6951,
                "examples": [
                  {
                    "english": "We are waiting for the outcome.",
                    "chinese": "我们在等待结果。"
                  }
                ],
                "entryId": "sample_affixes_prefix_out_outcome"
              },
              {
                "text": "outdoor",
                "explains": "adj. 户外的，室外的",
                "phonetic": "/'aʊtdɔː/",
                "freq": 12194,
                "examples": [
                  {
                    "english": "We enjoy outdoor activities.",
                    "chinese": "我们喜欢户外活动。"
                  }
                ],
                "entryId": "sample_affixes_prefix_out_outdoor"
              },
              {
                "text": "output",
                "explains": "n. 产量；输出量；输出",
                "phonetic": "/'aʊtpʊt/",
                "freq": 12706,
                "examples": [
                  {
                    "english": "The factory increased its output.",
                    "chinese": "工厂提高了产量。"
                  }
                ],
                "memoryTip": "out-（出）+ put。",
                "entryId": "sample_affixes_prefix_out_output"
              },
              {
                "text": "outline",
                "explains": "n. 轮廓；略图；大纲",
                "phonetic": "/'aʊtlaɪn/",
                "freq": 15045,
                "examples": [
                  {
                    "english": "He gave a brief outline of the plan.",
                    "chinese": "他简要介绍了计划。"
                  }
                ],
                "entryId": "sample_affixes_prefix_out_outline"
              },
              {
                "text": "outlook",
                "explains": "n. 观点，看法；展望",
                "phonetic": "/'aʊtlʊk/",
                "freq": 17268,
                "examples": [
                  {
                    "english": "The outlook for the economy is good.",
                    "chinese": "经济前景良好。"
                  }
                ],
                "entryId": "sample_affixes_prefix_out_outlook"
              }
            ]
          }
        ]
      },
      {
        "name": "常用后缀",
        "pages": [
          {
            "keyType": "suffix",
            "keyValue": "er",
            "keyDescription": "名词后缀：…的人/物",
            "note": "动词 + -er → 做某事的人/物：teach → teacher，compute → computer，read → reader。",
            "words": [
              {
                "text": "teacher",
                "explains": "n. 教师；导师",
                "phonetic": "/'tiːtʃə/",
                "freq": 1015,
                "examples": [
                  {
                    "english": "Our teacher is very patient.",
                    "chinese": "我们的老师很有耐心。"
                  }
                ],
                "memoryTip": "teach + -er。",
                "entryId": "sample_affixes_suffix_er_teacher"
              },
              {
                "text": "computer",
                "explains": "n. 计算机，电脑",
                "phonetic": "/kəm'pjuːtə/",
                "freq": 1099,
                "examples": [
                  {
                    "english": "My computer is very fast.",
                    "chinese": "我的电脑很快。"
                  }
                ],
                "entryId": "sample_affixes_suffix_er_computer"
              },
              {
                "text": "leader",
                "explains": "n. 领袖，领导人；首领",
                "phonetic": "/'liːdə/",
                "freq": 1431,
                "examples": [
                  {
                    "english": "She is a strong leader.",
                    "chinese": "她是一位坚强的领导者。"
                  }
                ],
                "entryId": "sample_affixes_suffix_er_leader"
              },
              {
                "text": "writer",
                "explains": "n. 作家；作者",
                "phonetic": "/'raɪtə/",
                "freq": 2549,
                "examples": [
                  {
                    "english": "The writer published a new book.",
                    "chinese": "这位作家出版了一本新书。"
                  }
                ],
                "entryId": "sample_affixes_suffix_er_writer"
              },
              {
                "text": "singer",
                "explains": "n. 歌手，歌唱家",
                "phonetic": "/'sɪŋə(r)/",
                "freq": 2940,
                "examples": [
                  {
                    "english": "The singer has a beautiful voice.",
                    "chinese": "这位歌手嗓音优美。"
                  }
                ],
                "entryId": "sample_affixes_suffix_er_singer"
              },
              {
                "text": "worker",
                "explains": "n. 工人；劳动者；职蚁",
                "phonetic": "/'wɜːkə/",
                "freq": 3449,
                "examples": [
                  {
                    "english": "The worker repaired the roof.",
                    "chinese": "工人修好了屋顶。"
                  }
                ],
                "entryId": "sample_affixes_suffix_er_worker"
              },
              {
                "text": "reader",
                "explains": "n. 读者；读物，读本",
                "phonetic": "/'riːdə/",
                "freq": 8937,
                "examples": [
                  {
                    "english": "The reader asked a question.",
                    "chinese": "读者问了一个问题。"
                  }
                ],
                "entryId": "sample_affixes_suffix_er_reader"
              }
            ]
          },
          {
            "keyType": "suffix",
            "keyValue": "ly",
            "keyDescription": "副词后缀：…地",
            "note": "形容词 + -ly → 副词：quick → quickly，careful → carefully，usual → usually。",
            "words": [
              {
                "text": "probably",
                "explains": "adv. 或许，大概",
                "freq": 369,
                "examples": [
                  {
                    "english": "It will probably rain later.",
                    "chinese": "稍后可能会下雨。"
                  }
                ],
                "entryId": "sample_affixes_suffix_ly_probably"
              },
              {
                "text": "exactly",
                "explains": "adv. 确切地；恰恰正是",
                "phonetic": "/ɪg'zæk(t)lɪ; eg-/",
                "freq": 384,
                "examples": [
                  {
                    "english": "That is exactly what I meant.",
                    "chinese": "那正是我的意思。"
                  }
                ],
                "entryId": "sample_affixes_suffix_ly_exactly"
              },
              {
                "text": "finally",
                "explains": "adv. 最后",
                "phonetic": "/'faɪnəlɪ/",
                "freq": 622,
                "examples": [
                  {
                    "english": "We finally arrived home.",
                    "chinese": "我们终于到家了。"
                  }
                ],
                "entryId": "sample_affixes_suffix_ly_finally"
              },
              {
                "text": "completely",
                "explains": "adv. 十分，完全地",
                "phonetic": "/kəm'pliːtlɪ/",
                "freq": 770,
                "examples": [
                  {
                    "english": "I completely agree with you.",
                    "chinese": "我完全同意你。"
                  }
                ],
                "entryId": "sample_affixes_suffix_ly_completely"
              },
              {
                "text": "quickly",
                "explains": "adv. 迅速地；很快地",
                "phonetic": "/'kwɪklɪ/",
                "freq": 885,
                "examples": [
                  {
                    "english": "She finished the work quickly.",
                    "chinese": "她很快完成了工作。"
                  }
                ],
                "memoryTip": "quick + -ly。",
                "entryId": "sample_affixes_suffix_ly_quickly"
              },
              {
                "text": "usually",
                "explains": "adv. 通常，经常",
                "phonetic": "/ˈjuːʒʊəlɪ/",
                "freq": 1112,
                "examples": [
                  {
                    "english": "I usually get up at seven.",
                    "chinese": "我通常七点起床。"
                  }
                ],
                "entryId": "sample_affixes_suffix_ly_usually"
              },
              {
                "text": "slowly",
                "explains": "adv. 缓慢地，慢慢地",
                "phonetic": "/'sləʊlɪ/",
                "freq": 1750,
                "examples": [
                  {
                    "english": "Please speak more slowly.",
                    "chinese": "请说慢一点。"
                  }
                ],
                "entryId": "sample_affixes_suffix_ly_slowly"
              },
              {
                "text": "carefully",
                "explains": "adv. 小心地",
                "phonetic": "/'keəfəlɪ/",
                "freq": 2046,
                "examples": [
                  {
                    "english": "She carefully checked the report.",
                    "chinese": "她仔细检查了报告。"
                  }
                ],
                "entryId": "sample_affixes_suffix_ly_carefully"
              }
            ]
          },
          {
            "keyType": "suffix",
            "keyValue": "tion",
            "keyDescription": "名词后缀：动作、状态、结果",
            "note": "动词 + -tion → 名词：educate → education，inform → information，attract → attention。",
            "words": [
              {
                "text": "information",
                "explains": "n. 消息，信息；通知",
                "phonetic": "/ɪnfə'meɪʃ(ə)n/",
                "freq": 778,
                "note": "inform + -ation（名词后缀）→ 信息",
                "examples": [
                  {
                    "english": "I need more information.",
                    "chinese": "我需要更多信息。"
                  }
                ],
                "memoryTip": "in + form：把内容放进头脑形成形状。",
                "entryId": "sample_affixes_suffix_tion_information"
              },
              {
                "text": "attention",
                "explains": "n. 注意，留心；注意力",
                "phonetic": "/ə'tenʃ(ə)n/",
                "freq": 845,
                "examples": [
                  {
                    "english": "Please pay attention to the details.",
                    "chinese": "请注意细节。"
                  }
                ],
                "entryId": "sample_affixes_suffix_tion_attention"
              },
              {
                "text": "action",
                "explains": "n. 行动；作用；功能",
                "phonetic": "/'ækʃ(ə)n/",
                "freq": 1175,
                "note": "act + -ion（名词后缀）→ 行动/作用",
                "examples": [
                  {
                    "english": "We need action, not just words.",
                    "chinese": "我们需要行动，而不只是空话。"
                  }
                ],
                "memoryTip": "act + -ion → 做出来的事。",
                "entryId": "sample_affixes_suffix_tion_action"
              },
              {
                "text": "operation",
                "explains": "n. 手术；操作；运算",
                "phonetic": "/ɒpə'reɪʃ(ə)n/",
                "freq": 1498,
                "examples": [
                  {
                    "english": "The operation was successful.",
                    "chinese": "手术很成功。"
                  }
                ],
                "entryId": "sample_affixes_suffix_tion_operation"
              },
              {
                "text": "condition",
                "explains": "n. 状况，状态；环境",
                "phonetic": "/kən'dɪʃ(ə)n/",
                "freq": 1595,
                "examples": [
                  {
                    "english": "The car is in good condition.",
                    "chinese": "这辆车状况良好。"
                  }
                ],
                "entryId": "sample_affixes_suffix_tion_condition"
              },
              {
                "text": "solution",
                "explains": "n. 解决，解答；溶解",
                "phonetic": "/sə'luːʃ(ə)n/",
                "freq": 2430,
                "examples": [
                  {
                    "english": "We found a simple solution.",
                    "chinese": "我们找到了一个简单的解决办法。"
                  }
                ],
                "entryId": "sample_affixes_suffix_tion_solution"
              },
              {
                "text": "education",
                "explains": "n. 教育；训导",
                "phonetic": "/edjʊ'keɪʃ(ə)n/",
                "freq": 2609,
                "examples": [
                  {
                    "english": "Education changes lives.",
                    "chinese": "教育改变生活。"
                  }
                ],
                "entryId": "sample_affixes_suffix_tion_education"
              },
              {
                "text": "population",
                "explains": "n. 人口；全体居民",
                "phonetic": "/pɒpjʊ'leɪʃ(ə)n/",
                "freq": 3645,
                "examples": [
                  {
                    "english": "The population is growing.",
                    "chinese": "人口在增长。"
                  }
                ],
                "entryId": "sample_affixes_suffix_tion_population"
              }
            ]
          },
          {
            "keyType": "suffix",
            "keyValue": "able",
            "keyDescription": "形容词后缀：可…的",
            "note": "动词 + -able → 形容词“可…的”：read → readable，comfort → comfortable，rely → reliable。",
            "words": [
              {
                "text": "comfortable",
                "explains": "adj. 舒适的",
                "phonetic": "/ˈkʌmftəbl/",
                "freq": 1612,
                "examples": [
                  {
                    "english": "This chair is very comfortable.",
                    "chinese": "这把椅子很舒服。"
                  }
                ],
                "memoryTip": "comfort + -able。",
                "entryId": "sample_affixes_suffix_able_comfortable"
              },
              {
                "text": "available",
                "explains": "adj. 可利用的",
                "phonetic": "/ə'veɪləb(ə)l/",
                "freq": 2202,
                "examples": [
                  {
                    "english": "The room is available now.",
                    "chinese": "房间现在可用。"
                  }
                ],
                "entryId": "sample_affixes_suffix_able_available"
              },
              {
                "text": "reasonable",
                "explains": "adj. 合情合理的；公道的",
                "phonetic": "/'riːz(ə)nəb(ə)l/",
                "freq": 3312,
                "examples": [
                  {
                    "english": "The price is reasonable.",
                    "chinese": "价格合理。"
                  }
                ],
                "entryId": "sample_affixes_suffix_able_reasonable"
              },
              {
                "text": "remarkable",
                "explains": "adj. 异常的，非凡的",
                "phonetic": "/rɪ'mɑːkəb(ə)l/",
                "freq": 3934,
                "examples": [
                  {
                    "english": "She made remarkable progress.",
                    "chinese": "她取得了显著进步。"
                  }
                ],
                "entryId": "sample_affixes_suffix_able_remarkable"
              },
              {
                "text": "reliable",
                "explains": "adj. 可靠的，可信赖的",
                "phonetic": "/rɪ'laɪəb(ə)l/",
                "freq": 5867,
                "examples": [
                  {
                    "english": "This car is very reliable.",
                    "chinese": "这辆车很可靠。"
                  }
                ],
                "entryId": "sample_affixes_suffix_able_reliable"
              },
              {
                "text": "acceptable",
                "explains": "adj. 可接受的，合意的",
                "phonetic": "/ək'septəb(ə)l/",
                "freq": 7396,
                "examples": [
                  {
                    "english": "The result is acceptable.",
                    "chinese": "结果可以接受。"
                  }
                ],
                "entryId": "sample_affixes_suffix_able_acceptable"
              },
              {
                "text": "portable",
                "explains": "adj. 轻便的；手提的",
                "phonetic": "/'pɔːtəb(ə)l/",
                "freq": 11485,
                "note": "port + -able（可…的）→ 可携带的",
                "examples": [
                  {
                    "english": "This speaker is small and portable.",
                    "chinese": "这个音箱小巧便携。"
                  }
                ],
                "memoryTip": "port + -able。",
                "entryId": "sample_affixes_suffix_able_portable"
              }
            ]
          },
          {
            "keyType": "suffix",
            "keyValue": "ible",
            "keyDescription": "形容词后缀：可…的",
            "note": "动词 + -ible → 形容词“可…的”：poss → possible，vis → visible，flex → flexible。",
            "words": [
              {
                "text": "possible",
                "explains": "adj. 可能的；可能存在的",
                "phonetic": "/'pɒsɪb(ə)l/",
                "freq": 598,
                "examples": [
                  {
                    "english": "It is possible to finish today.",
                    "chinese": "今天完成是可能的。"
                  }
                ],
                "memoryTip": "poss + -ible。",
                "entryId": "sample_affixes_suffix_ible_possible"
              },
              {
                "text": "terrible",
                "explains": "adj. 可怕的；极度的",
                "phonetic": "/'terɪb(ə)l/",
                "freq": 799,
                "examples": [
                  {
                    "english": "The weather is terrible today.",
                    "chinese": "今天天气很糟。"
                  }
                ],
                "entryId": "sample_affixes_suffix_ible_terrible"
              },
              {
                "text": "responsible",
                "explains": "adj. 可靠的；责任重大的",
                "phonetic": "/rɪ'spɒnsɪb(ə)l/",
                "freq": 1383,
                "examples": [
                  {
                    "english": "She is responsible for the team.",
                    "chinese": "她负责这个团队。"
                  }
                ],
                "entryId": "sample_affixes_suffix_ible_responsible"
              },
              {
                "text": "sensible",
                "explains": "adj. 明智的；感觉得到的",
                "phonetic": "/'sensɪb(ə)l/",
                "freq": 6116,
                "examples": [
                  {
                    "english": "That was a sensible choice.",
                    "chinese": "那是一个明智的选择。"
                  }
                ],
                "entryId": "sample_affixes_suffix_ible_sensible"
              },
              {
                "text": "visible",
                "explains": "adj. 可见的，看得见的",
                "phonetic": "/ˈvɪzəbl/",
                "freq": 6414,
                "note": "vis（看）+ -ible（可…的）→ 可见的",
                "examples": [
                  {
                    "english": "The mountains are visible today.",
                    "chinese": "今天能看到群山。"
                  }
                ],
                "memoryTip": "vis + -ible。",
                "entryId": "sample_affixes_suffix_ible_visible"
              },
              {
                "text": "flexible",
                "explains": "adj. 易弯曲的；灵活的",
                "phonetic": "/'fleksɪb(ə)l/",
                "freq": 10735,
                "examples": [
                  {
                    "english": "Our schedule is flexible.",
                    "chinese": "我们的日程很灵活。"
                  }
                ],
                "entryId": "sample_affixes_suffix_ible_flexible"
              },
              {
                "text": "feasible",
                "explains": "adj. 可行的；可能的",
                "phonetic": "/'fiːzɪb(ə)l/",
                "freq": 24830,
                "examples": [
                  {
                    "english": "The plan is feasible.",
                    "chinese": "这个计划可行。"
                  }
                ],
                "entryId": "sample_affixes_suffix_ible_feasible"
              }
            ]
          },
          {
            "keyType": "suffix",
            "keyValue": "ness",
            "keyDescription": "名词后缀：性质、状态",
            "note": "形容词 + -ness → 名词：happy → happiness，kind → kindness，dark → darkness。",
            "words": [
              {
                "text": "business",
                "explains": "n. 商业，生意；事务；事务",
                "phonetic": "/ˈbɪznɪs/",
                "freq": 353,
                "examples": [
                  {
                    "english": "He runs a small business.",
                    "chinese": "他经营一家小企业。"
                  }
                ],
                "entryId": "sample_affixes_suffix_ness_business"
              },
              {
                "text": "happiness",
                "explains": "n. 幸福，幸运；快乐",
                "phonetic": "/ˈhæpinəs/",
                "freq": 1712,
                "examples": [
                  {
                    "english": "Money cannot buy happiness.",
                    "chinese": "金钱买不到幸福。"
                  }
                ],
                "memoryTip": "happy + -ness。",
                "entryId": "sample_affixes_suffix_ness_happiness"
              },
              {
                "text": "darkness",
                "explains": "n. 黑暗；模糊；无知；阴郁",
                "phonetic": "/'dɑrknəs/",
                "freq": 2417,
                "examples": [
                  {
                    "english": "The room was in darkness.",
                    "chinese": "房间里一片漆黑。"
                  }
                ],
                "entryId": "sample_affixes_suffix_ness_darkness"
              },
              {
                "text": "illness",
                "explains": "n. 病，疾病",
                "phonetic": "/ˈɪlnəs/",
                "freq": 4171,
                "examples": [
                  {
                    "english": "She missed work because of illness.",
                    "chinese": "她因病没去上班。"
                  }
                ],
                "entryId": "sample_affixes_suffix_ness_illness"
              },
              {
                "text": "weakness",
                "explains": "n. 弱点；虚弱；软弱",
                "phonetic": "/ˈwiːknəs/",
                "freq": 4289,
                "examples": [
                  {
                    "english": "Everyone has a weakness.",
                    "chinese": "每个人都有弱点。"
                  }
                ],
                "entryId": "sample_affixes_suffix_ness_weakness"
              },
              {
                "text": "kindness",
                "explains": "n. 仁慈，好意",
                "phonetic": "/'kaɪn(d)nɪs/",
                "freq": 4883,
                "examples": [
                  {
                    "english": "Thank you for your kindness.",
                    "chinese": "谢谢你的好意。"
                  }
                ],
                "entryId": "sample_affixes_suffix_ness_kindness"
              },
              {
                "text": "consciousness",
                "explains": "n. 意识，觉悟；知觉",
                "phonetic": "/'kɒnʃəsnɪs/",
                "freq": 5098,
                "examples": [
                  {
                    "english": "He lost consciousness for a moment.",
                    "chinese": "他短暂失去了意识。"
                  }
                ],
                "entryId": "sample_affixes_suffix_ness_consciousness"
              }
            ]
          },
          {
            "keyType": "suffix",
            "keyValue": "ment",
            "keyDescription": "名词后缀：行为、结果、手段",
            "note": "动词 + -ment → 名词：develop → development，move → movement，agree → agreement。",
            "words": [
              {
                "text": "government",
                "explains": "n. 政府；治理；政治",
                "phonetic": "/'gʌv(ə)n,m(ə)nt; 'gʌvəm(ə)nt/",
                "freq": 894,
                "examples": [
                  {
                    "english": "The government announced a new policy.",
                    "chinese": "政府宣布了一项新政策。"
                  }
                ],
                "entryId": "sample_affixes_suffix_ment_government"
              },
              {
                "text": "treatment",
                "explains": "n. 待遇；治疗，疗法",
                "phonetic": "/'triːtm(ə)nt/",
                "freq": 2234,
                "examples": [
                  {
                    "english": "The treatment worked well.",
                    "chinese": "治疗效果很好。"
                  }
                ],
                "entryId": "sample_affixes_suffix_ment_treatment"
              },
              {
                "text": "equipment",
                "explains": "n. 装备，设备；配备",
                "phonetic": "/ɪ'kwɪpm(ə)nt/",
                "freq": 2468,
                "examples": [
                  {
                    "english": "The lab has new equipment.",
                    "chinese": "实验室有新设备。"
                  }
                ],
                "entryId": "sample_affixes_suffix_ment_equipment"
              },
              {
                "text": "movement",
                "explains": "n. 动作，活动；移动",
                "phonetic": "/'muːvm(ə)nt/",
                "freq": 2569,
                "examples": [
                  {
                    "english": "The movement of the leaves was gentle.",
                    "chinese": "树叶轻轻摇动。"
                  }
                ],
                "memoryTip": "move + -ment。",
                "entryId": "sample_affixes_suffix_ment_movement"
              },
              {
                "text": "agreement",
                "explains": "n. 协定，协议；同意",
                "phonetic": "/ə'griːm(ə)nt/",
                "freq": 2689,
                "examples": [
                  {
                    "english": "They reached an agreement.",
                    "chinese": "他们达成了协议。"
                  }
                ],
                "entryId": "sample_affixes_suffix_ment_agreement"
              },
              {
                "text": "environment",
                "explains": "n. 环境，外界",
                "phonetic": "/ɪn'vaɪrənm(ə)nt; en-/",
                "freq": 3263,
                "examples": [
                  {
                    "english": "We must protect the environment.",
                    "chinese": "我们必须保护环境。"
                  }
                ],
                "entryId": "sample_affixes_suffix_ment_environment"
              },
              {
                "text": "development",
                "explains": "n. 发展；生长；开发",
                "phonetic": "/dɪ'veləpm(ə)nt/",
                "freq": 3816,
                "examples": [
                  {
                    "english": "The city has seen rapid development.",
                    "chinese": "这座城市发展迅速。"
                  }
                ],
                "entryId": "sample_affixes_suffix_ment_development"
              },
              {
                "text": "management",
                "explains": "n. 管理；经营，处理",
                "phonetic": "/'mænɪdʒm(ə)nt/",
                "freq": 3916,
                "examples": [
                  {
                    "english": "Good management saves time.",
                    "chinese": "良好的管理能节省时间。"
                  }
                ],
                "entryId": "sample_affixes_suffix_ment_management"
              }
            ]
          },
          {
            "keyType": "suffix",
            "keyValue": "ity",
            "keyDescription": "名词后缀：性质、状态、程度",
            "note": "形容词 + -ity → 名词：able → ability，real → reality，possible → possibility。",
            "words": [
              {
                "text": "security",
                "explains": "n. 安全工作；安全；安全感",
                "phonetic": "/sɪ'kjʊərətɪ/",
                "freq": 781,
                "examples": [
                  {
                    "english": "Airport security is strict.",
                    "chinese": "机场安检很严格。"
                  }
                ],
                "entryId": "sample_affixes_suffix_ity_security"
              },
              {
                "text": "opportunity",
                "explains": "n. 机会，良机",
                "phonetic": "/ɒpə'tjuːnɪtɪ/",
                "freq": 1386,
                "examples": [
                  {
                    "english": "This is a good opportunity.",
                    "chinese": "这是一个好机会。"
                  }
                ],
                "entryId": "sample_affixes_suffix_ity_opportunity"
              },
              {
                "text": "reality",
                "explains": "n. 现实；真实",
                "phonetic": "/rɪ'ælɪtɪ/",
                "freq": 1845,
                "examples": [
                  {
                    "english": "The reality is more complex.",
                    "chinese": "现实更复杂。"
                  }
                ],
                "entryId": "sample_affixes_suffix_ity_reality"
              },
              {
                "text": "ability",
                "explains": "n. 能力；能耐；本领",
                "phonetic": "/ə'bɪlɪtɪ/",
                "freq": 2692,
                "examples": [
                  {
                    "english": "She has the ability to learn fast.",
                    "chinese": "她有快速学习的能力。"
                  }
                ],
                "memoryTip": "able + -ity。",
                "entryId": "sample_affixes_suffix_ity_ability"
              },
              {
                "text": "quality",
                "explains": "n. 质量；品质；特性",
                "phonetic": "/'kwɒlɪtɪ/",
                "freq": 2818,
                "examples": [
                  {
                    "english": "This product has good quality.",
                    "chinese": "这个产品质量很好。"
                  }
                ],
                "entryId": "sample_affixes_suffix_ity_quality"
              },
              {
                "text": "possibility",
                "explains": "n. 可能；可能的事",
                "phonetic": "/,pɒsɪ'bɪlɪtɪ/",
                "freq": 2879,
                "examples": [
                  {
                    "english": "There is a possibility of rain.",
                    "chinese": "有下雨的可能。"
                  }
                ],
                "entryId": "sample_affixes_suffix_ity_possibility"
              },
              {
                "text": "electricity",
                "explains": "n. 电，电学；电流",
                "phonetic": "/,ɪlek'trɪsɪtɪ; ,el-; ,iːl-/",
                "freq": 3117,
                "examples": [
                  {
                    "english": "The storm cut off electricity.",
                    "chinese": "风暴切断了电力。"
                  }
                ],
                "entryId": "sample_affixes_suffix_ity_electricity"
              },
              {
                "text": "activity",
                "explains": "n. 活动；活力；行动",
                "phonetic": "/æk'tɪvɪtɪ/",
                "freq": 3377,
                "note": "active + -ity（名词后缀）→ 活动",
                "examples": [
                  {
                    "english": "The school offers many activities.",
                    "chinese": "学校提供许多活动。"
                  }
                ],
                "memoryTip": "active + -ity → 活动。",
                "entryId": "sample_affixes_suffix_ity_activity"
              }
            ]
          },
          {
            "keyType": "suffix",
            "keyValue": "ful",
            "keyDescription": "形容词后缀：充满…的",
            "note": "名词 + -ful → 形容词“充满…的”：care → careful，help → helpful，beauty → beautiful。",
            "words": [
              {
                "text": "beautiful",
                "explains": "adj. 美的，美丽的",
                "phonetic": "/'bjuːtɪfʊl; -f(ə)l/",
                "freq": 370,
                "examples": [
                  {
                    "english": "The garden is beautiful.",
                    "chinese": "花园很美。"
                  }
                ],
                "entryId": "sample_affixes_suffix_ful_beautiful"
              },
              {
                "text": "careful",
                "explains": "adj. 仔细的；细致的",
                "phonetic": "/'keəfʊl; -f(ə)l/",
                "freq": 665,
                "examples": [
                  {
                    "english": "Be careful with the glass.",
                    "chinese": "小心玻璃。"
                  }
                ],
                "memoryTip": "care + -ful。",
                "entryId": "sample_affixes_suffix_ful_careful"
              },
              {
                "text": "wonderful",
                "explains": "adj. 极好的，精彩的，绝妙的；奇妙的；美妙；胜；神妙",
                "phonetic": "/'wʌndəfʊl; -f(ə)l/",
                "freq": 686,
                "examples": [
                  {
                    "english": "We had a wonderful time.",
                    "chinese": "我们度过了一段美好时光。"
                  }
                ],
                "entryId": "sample_affixes_suffix_ful_wonderful"
              },
              {
                "text": "powerful",
                "explains": "adj. 有权威的；强有力的",
                "phonetic": "/'paʊəfʊl; -f(ə)l/",
                "freq": 1474,
                "examples": [
                  {
                    "english": "The engine is very powerful.",
                    "chinese": "发动机非常强劲。"
                  }
                ],
                "entryId": "sample_affixes_suffix_ful_powerful"
              },
              {
                "text": "grateful",
                "explains": "adj. 感激的",
                "phonetic": "/'greɪtfʊl; -f(ə)l/",
                "freq": 2239,
                "examples": [
                  {
                    "english": "I am grateful for your help.",
                    "chinese": "我很感激你的帮助。"
                  }
                ],
                "entryId": "sample_affixes_suffix_ful_grateful"
              },
              {
                "text": "useful",
                "explains": "adj. 有用的，有益的；有帮助的",
                "phonetic": "/'juːsfʊl; -f(ə)l/",
                "freq": 2708,
                "examples": [
                  {
                    "english": "This tool is useful.",
                    "chinese": "这个工具很有用。"
                  }
                ],
                "entryId": "sample_affixes_suffix_ful_useful"
              },
              {
                "text": "helpful",
                "explains": "adj. 给予帮助的；有用的",
                "phonetic": "/'helpfʊl; -f(ə)l/",
                "freq": 3716,
                "examples": [
                  {
                    "english": "Your advice was very helpful.",
                    "chinese": "你的建议很有帮助。"
                  }
                ],
                "entryId": "sample_affixes_suffix_ful_helpful"
              }
            ]
          },
          {
            "keyType": "suffix",
            "keyValue": "less",
            "keyDescription": "形容词后缀：无…的",
            "note": "名词 + -less → 形容词“无…的”：hope → hopeless，care → careless，end → endless。",
            "words": [
              {
                "text": "useless",
                "explains": "adj. 无用的；无效的",
                "phonetic": "/ˈju:sləs/",
                "freq": 2060,
                "examples": [
                  {
                    "english": "This old phone is useless.",
                    "chinese": "这部旧手机没用了。"
                  }
                ],
                "entryId": "sample_affixes_suffix_less_useless"
              },
              {
                "text": "homeless",
                "explains": "adj. 无家可归的",
                "phonetic": "/'həʊmlɪs/",
                "freq": 4069,
                "examples": [
                  {
                    "english": "The charity helps homeless people.",
                    "chinese": "这家慈善机构帮助无家可归的人。"
                  }
                ],
                "entryId": "sample_affixes_suffix_less_homeless"
              },
              {
                "text": "hopeless",
                "explains": "adj. 没有希望的；绝望的",
                "phonetic": "/'həʊpləs/",
                "freq": 4749,
                "examples": [
                  {
                    "english": "The situation seems hopeless.",
                    "chinese": "情况似乎没有希望。"
                  }
                ],
                "entryId": "sample_affixes_suffix_less_hopeless"
              },
              {
                "text": "helpless",
                "explains": "adj. 无助的；无能的",
                "phonetic": "/'helplɪs/",
                "freq": 5042,
                "examples": [
                  {
                    "english": "The baby is helpless.",
                    "chinese": "婴儿很无助。"
                  }
                ],
                "entryId": "sample_affixes_suffix_less_helpless"
              },
              {
                "text": "endless",
                "explains": "adj. 无止境的",
                "phonetic": "/'endlɪs/",
                "freq": 5191,
                "examples": [
                  {
                    "english": "The road seemed endless.",
                    "chinese": "这条路似乎没有尽头。"
                  }
                ],
                "entryId": "sample_affixes_suffix_less_endless"
              },
              {
                "text": "regardless",
                "explains": "adv. 不顾一切地",
                "phonetic": "/rɪ'gɑːdlɪs/",
                "freq": 6133,
                "examples": [
                  {
                    "english": "He went out regardless of the rain.",
                    "chinese": "他不顾下雨出去了。"
                  }
                ],
                "entryId": "sample_affixes_suffix_less_regardless"
              },
              {
                "text": "careless",
                "explains": "adj. 粗心的；漫不经心的",
                "phonetic": "/'keələs/",
                "freq": 7706,
                "examples": [
                  {
                    "english": "A careless mistake cost him the game.",
                    "chinese": "一个粗心的错误让他输了比赛。"
                  }
                ],
                "memoryTip": "care + -less。",
                "entryId": "sample_affixes_suffix_less_careless"
              }
            ]
          },
          {
            "keyType": "suffix",
            "keyValue": "ive",
            "keyDescription": "形容词后缀：有…性质的",
            "note": "动词 + -ive → 形容词“有…性质的”：act → active，create → creative，attract → attractive。",
            "words": [
              {
                "text": "expensive",
                "explains": "adj. 昂贵的，花钱多的",
                "phonetic": "/ɪk'spensɪv; ek-/",
                "freq": 1873,
                "examples": [
                  {
                    "english": "The watch is too expensive.",
                    "chinese": "这块表太贵了。"
                  }
                ],
                "entryId": "sample_affixes_suffix_ive_expensive"
              },
              {
                "text": "positive",
                "explains": "adj. 积极的；确定的",
                "phonetic": "/'pɒzɪtɪv/",
                "freq": 2051,
                "examples": [
                  {
                    "english": "Keep a positive attitude.",
                    "chinese": "保持积极的态度。"
                  }
                ],
                "entryId": "sample_affixes_suffix_ive_positive"
              },
              {
                "text": "negative",
                "explains": "adj. 否定的；消极的",
                "phonetic": "/'negətɪv/",
                "freq": 2532,
                "examples": [
                  {
                    "english": "The test result was negative.",
                    "chinese": "检测结果是阴性。"
                  }
                ],
                "entryId": "sample_affixes_suffix_ive_negative"
              },
              {
                "text": "attractive",
                "explains": "adj. 有吸引力的",
                "phonetic": "/ə'træktɪv/",
                "freq": 3084,
                "note": "attract + -ive（形容词后缀）→ 有吸引力的",
                "examples": [
                  {
                    "english": "The offer is very attractive.",
                    "chinese": "这个提议很有吸引力。"
                  }
                ],
                "memoryTip": "attract + -ive。",
                "entryId": "sample_affixes_suffix_ive_attractive"
              },
              {
                "text": "active",
                "explains": "adj. 活跃的；积极的",
                "phonetic": "/'æktɪv/",
                "freq": 3752,
                "note": "act + -ive（形容词后缀）→ 活跃的",
                "examples": [
                  {
                    "english": "She stays active every day.",
                    "chinese": "她每天都很活跃。"
                  }
                ],
                "memoryTip": "act + -ive → 活跃的。",
                "entryId": "sample_affixes_suffix_ive_active"
              },
              {
                "text": "effective",
                "explains": "adj. 有效的；有影响的",
                "phonetic": "/ɪ'fektɪv/",
                "freq": 4098,
                "examples": [
                  {
                    "english": "This medicine is effective.",
                    "chinese": "这种药很有效。"
                  }
                ],
                "entryId": "sample_affixes_suffix_ive_effective"
              },
              {
                "text": "creative",
                "explains": "adj. 创造性的，创作的",
                "phonetic": "/kriː'eɪtɪv/",
                "freq": 4141,
                "examples": [
                  {
                    "english": "She is a creative designer.",
                    "chinese": "她是一位有创意的设计师。"
                  }
                ],
                "entryId": "sample_affixes_suffix_ive_creative"
              }
            ]
          },
          {
            "keyType": "suffix",
            "keyValue": "ous",
            "keyDescription": "形容词后缀：具有…的",
            "note": "名词 + -ous → 形容词“具有…的”：danger → dangerous，fame → famous，nerve → nervous。",
            "words": [
              {
                "text": "serious",
                "explains": "adj. 严肃的，严重的；认真的；庄重的；危急的",
                "phonetic": "/'sɪərɪəs/",
                "freq": 588,
                "examples": [
                  {
                    "english": "This is a serious problem.",
                    "chinese": "这是一个严重的问题。"
                  }
                ],
                "entryId": "sample_affixes_suffix_ous_serious"
              },
              {
                "text": "dangerous",
                "explains": "adj. 危险的，不安全的",
                "phonetic": "/'deɪn(d)ʒ(ə)rəs/",
                "freq": 834,
                "examples": [
                  {
                    "english": "It is dangerous to swim here.",
                    "chinese": "在这里游泳很危险。"
                  }
                ],
                "memoryTip": "danger + -ous。",
                "entryId": "sample_affixes_suffix_ous_dangerous"
              },
              {
                "text": "nervous",
                "explains": "adj. 神经的；易激动的",
                "phonetic": "/'nɜːvəs/",
                "freq": 1148,
                "examples": [
                  {
                    "english": "She felt nervous before the exam.",
                    "chinese": "考试前她感到紧张。"
                  }
                ],
                "entryId": "sample_affixes_suffix_ous_nervous"
              },
              {
                "text": "famous",
                "explains": "adj. 著名的，出名的",
                "phonetic": "/'feɪməs/",
                "freq": 1353,
                "examples": [
                  {
                    "english": "He is a famous writer.",
                    "chinese": "他是一位著名作家。"
                  }
                ],
                "entryId": "sample_affixes_suffix_ous_famous"
              },
              {
                "text": "obvious",
                "explains": "adj. 明显的，显而易见的",
                "phonetic": "/'ɒbvɪəs/",
                "freq": 1920,
                "examples": [
                  {
                    "english": "The answer is obvious.",
                    "chinese": "答案很明显。"
                  }
                ],
                "entryId": "sample_affixes_suffix_ous_obvious"
              },
              {
                "text": "curious",
                "explains": "adj. 好奇的；稀奇古怪的",
                "phonetic": "/'kjʊərɪəs/",
                "freq": 2272,
                "examples": [
                  {
                    "english": "The child is curious about everything.",
                    "chinese": "这个孩子对一切都好奇。"
                  }
                ],
                "entryId": "sample_affixes_suffix_ous_curious"
              },
              {
                "text": "various",
                "explains": "adj. 各种各样的，不同的",
                "phonetic": "/'veərɪəs/",
                "freq": 4144,
                "examples": [
                  {
                    "english": "The shop sells various gifts.",
                    "chinese": "这家店卖各种礼物。"
                  }
                ],
                "entryId": "sample_affixes_suffix_ous_various"
              }
            ]
          },
          {
            "keyType": "suffix",
            "keyValue": "ize",
            "keyDescription": "动词后缀：使…化",
            "note": "形容词/名词 + -ize → 动词“使…化”：real → realize，organ → organize，modern → modernize。",
            "words": [
              {
                "text": "realize",
                "explains": "v. 认识到；实现",
                "phonetic": "/'riːəlaɪz/",
                "freq": 994,
                "examples": [
                  {
                    "english": "I realized my mistake at once.",
                    "chinese": "我立刻意识到了错误。"
                  }
                ],
                "memoryTip": "real + -ize。",
                "entryId": "sample_affixes_suffix_ize_realize"
              },
              {
                "text": "apologize",
                "explains": "v. 道歉，谢罪，认错",
                "phonetic": "/ə'pɒlədʒaɪz/",
                "freq": 1419,
                "examples": [
                  {
                    "english": "You should apologize to her.",
                    "chinese": "你应该向她道歉。"
                  }
                ],
                "entryId": "sample_affixes_suffix_ize_apologize"
              },
              {
                "text": "recognize",
                "explains": "v. 认识，认出；承认",
                "phonetic": "/'rekəɡnaɪz/",
                "freq": 1603,
                "examples": [
                  {
                    "english": "I did not recognize him.",
                    "chinese": "我没认出他。"
                  }
                ],
                "entryId": "sample_affixes_suffix_ize_recognize"
              },
              {
                "text": "organize",
                "explains": "v. 组织；编组",
                "phonetic": "/ˈɔ:gənaɪz/",
                "freq": 7023,
                "examples": [
                  {
                    "english": "They organized a meeting.",
                    "chinese": "他们组织了一次会议。"
                  }
                ],
                "entryId": "sample_affixes_suffix_ize_organize"
              },
              {
                "text": "criticize",
                "explains": "v. 批评；非难；评论",
                "phonetic": "/'krɪtɪsaɪz/",
                "freq": 11977,
                "examples": [
                  {
                    "english": "Do not criticize others too quickly.",
                    "chinese": "不要急于批评别人。"
                  }
                ],
                "entryId": "sample_affixes_suffix_ize_criticize"
              },
              {
                "text": "emphasize",
                "explains": "v. 强调，着重",
                "phonetic": "/'emfəsaɪz/",
                "freq": 20253,
                "examples": [
                  {
                    "english": "He emphasized the main point.",
                    "chinese": "他强调了重点。"
                  }
                ],
                "entryId": "sample_affixes_suffix_ize_emphasize"
              },
              {
                "text": "summarize",
                "explains": "v. 概括，概述，总结",
                "phonetic": "/'sʌməraiz/",
                "freq": 27621,
                "examples": [
                  {
                    "english": "Please summarize the article.",
                    "chinese": "请总结这篇文章。"
                  }
                ],
                "entryId": "sample_affixes_suffix_ize_summarize"
              }
            ]
          }
        ]
      }
    ]
  },
  {
    "name": "拼写组合册",
    "desc": "按元音、辅音、特殊拼写分章，先高频组合，再特殊规则",
    "chapters": [
      {
        "name": "元音组合",
        "pages": [
          {
            "keyType": "letters",
            "keyValue": "ea",
            "keyDescription": "🦅 eagle / 🌊 sea / 🍽️ eat",
            "note": "ea 最常见的读音是 /iː/：sea、eat、tea；也有 /e/（bread）和 /eɪ/（great）等例外。",
            "words": [
              {
                "text": "eat",
                "explains": "v. 吃",
                "phonetic": "/iːt/",
                "freq": 373,
                "examples": [
                  {
                    "english": "We eat dinner at seven.",
                    "chinese": "我们七点吃晚饭。"
                  }
                ],
                "entryId": "sample_spelling_vowels_ea_eat"
              },
              {
                "text": "dream",
                "explains": "n. 梦；梦想；v. 做梦",
                "phonetic": "/driːm/",
                "freq": 644,
                "examples": [
                  {
                    "english": "I had a strange dream.",
                    "chinese": "我做了一个奇怪的梦。"
                  }
                ],
                "entryId": "sample_spelling_vowels_ea_dream"
              },
              {
                "text": "clean",
                "explains": "adj. 清洁的；纯洁的",
                "phonetic": "/kliːn/",
                "freq": 696,
                "examples": [
                  {
                    "english": "Please keep the room clean.",
                    "chinese": "请保持房间干净。"
                  }
                ],
                "entryId": "sample_spelling_vowels_ea_clean"
              },
              {
                "text": "sea",
                "explains": "n. 海；海洋；许多；大量",
                "phonetic": "/siː/",
                "freq": 902,
                "examples": [
                  {
                    "english": "The sea is calm today.",
                    "chinese": "今天海面平静。"
                  }
                ],
                "entryId": "sample_spelling_vowels_ea_sea"
              },
              {
                "text": "tea",
                "explains": "n. 茶叶；茶树；茶点；vt. 给…沏茶；vi. 喝茶；进茶点",
                "phonetic": "/tiː/",
                "freq": 928,
                "examples": [
                  {
                    "english": "She drinks tea every morning.",
                    "chinese": "她每天早上喝茶。"
                  }
                ],
                "entryId": "sample_spelling_vowels_ea_tea"
              },
              {
                "text": "teach",
                "explains": "v. 教；教授；教导；n. (Teach)人名；(英)蒂奇",
                "phonetic": "/tiːtʃ/",
                "freq": 1020,
                "examples": [
                  {
                    "english": "I teach English at school.",
                    "chinese": "我在学校教英语。"
                  }
                ],
                "entryId": "sample_spelling_vowels_ea_teach"
              },
              {
                "text": "beach",
                "explains": "n. 海滩，湖滩，河滩",
                "phonetic": "/biːtʃ/",
                "freq": 1378,
                "examples": [
                  {
                    "english": "We walked along the beach.",
                    "chinese": "我们沿着海滩散步。"
                  }
                ],
                "entryId": "sample_spelling_vowels_ea_beach"
              },
              {
                "text": "meat",
                "explains": "n. 肉",
                "phonetic": "/miːt/",
                "freq": 1503,
                "examples": [
                  {
                    "english": "He does not eat meat.",
                    "chinese": "他不吃肉。"
                  }
                ],
                "entryId": "sample_spelling_vowels_ea_meat"
              }
            ]
          },
          {
            "keyType": "letters",
            "keyValue": "ou",
            "keyDescription": "🏠 house / 🐭 mouse / 👄 mouth",
            "note": "ou 常读 /aʊ/：house、mouse、out；在 could、course 中读音不同。",
            "words": [
              {
                "text": "out",
                "explains": "adv. 出，在外；现出来",
                "phonetic": "/aʊt/",
                "freq": 50,
                "examples": [
                  {
                    "english": "They went out for lunch.",
                    "chinese": "他们出去吃午饭。"
                  }
                ],
                "entryId": "sample_spelling_vowels_ou_out"
              },
              {
                "text": "about",
                "explains": "prep. 关于；在…周围",
                "phonetic": "/ə'baʊt/",
                "freq": 51,
                "examples": [
                  {
                    "english": "Tell me about your day.",
                    "chinese": "跟我说说你的一天。"
                  }
                ],
                "entryId": "sample_spelling_vowels_ou_about"
              },
              {
                "text": "around",
                "explains": "prep. 在…周围",
                "phonetic": "/ə'raʊnd/",
                "freq": 187,
                "examples": [
                  {
                    "english": "We walked around the lake.",
                    "chinese": "我们绕着湖走了一圈。"
                  }
                ],
                "entryId": "sample_spelling_vowels_ou_around"
              },
              {
                "text": "house",
                "explains": "n. 房屋，住宅；商号",
                "phonetic": "/haʊs/",
                "freq": 213,
                "examples": [
                  {
                    "english": "They live in a small house.",
                    "chinese": "他们住在一栋小房子里。"
                  }
                ],
                "entryId": "sample_spelling_vowels_ou_house"
              },
              {
                "text": "mouth",
                "explains": "n. 嘴，口，口腔",
                "phonetic": "/maʊθ/",
                "freq": 771,
                "examples": [
                  {
                    "english": "Open your mouth, please.",
                    "chinese": "请张开嘴。"
                  }
                ],
                "entryId": "sample_spelling_vowels_ou_mouth"
              },
              {
                "text": "shout",
                "explains": "v. 呼喊；喊叫；大声说；n. 呼喊；呼叫",
                "phonetic": "/ʃaʊt/",
                "freq": 2926,
                "examples": [
                  {
                    "english": "Do not shout in the library.",
                    "chinese": "不要在图书馆大喊。"
                  }
                ],
                "entryId": "sample_spelling_vowels_ou_shout"
              },
              {
                "text": "mouse",
                "explains": "n. 鼠，耗子",
                "phonetic": "/maʊs/",
                "freq": 3361,
                "examples": [
                  {
                    "english": "The cat caught a mouse.",
                    "chinese": "猫抓住了一只老鼠。"
                  }
                ],
                "entryId": "sample_spelling_vowels_ou_mouse"
              },
              {
                "text": "cloud",
                "explains": "n. 云；云状物；阴影",
                "phonetic": "/klaʊd/",
                "freq": 3479,
                "examples": [
                  {
                    "english": "A dark cloud covered the sun.",
                    "chinese": "一片乌云遮住了太阳。"
                  }
                ],
                "entryId": "sample_spelling_vowels_ou_cloud"
              }
            ]
          },
          {
            "keyType": "letters",
            "keyValue": "ai",
            "keyDescription": "🌧️ rain / 🚂 train / 🐌 snail",
            "note": "ai 通常读 /eɪ/：rain、train、wait。",
            "words": [
              {
                "text": "wait",
                "explains": "v. 等候；推迟；延缓；n. 等待；等候",
                "phonetic": "/weɪt/",
                "freq": 159,
                "examples": [
                  {
                    "english": "Please wait for me here.",
                    "chinese": "请在这里等我。"
                  }
                ],
                "entryId": "sample_spelling_vowels_ai_wait"
              },
              {
                "text": "explain",
                "explains": "v. 解释；为…辩解",
                "phonetic": "/ɪk'spleɪn/",
                "freq": 695,
                "examples": [
                  {
                    "english": "Can you explain the rule?",
                    "chinese": "你能解释这条规则吗？"
                  }
                ],
                "entryId": "sample_spelling_vowels_ai_explain"
              },
              {
                "text": "train",
                "explains": "n. 火车；行列；长队；裙裾；v. 培养；训练；瞄准",
                "phonetic": "/treɪn/",
                "freq": 787,
                "examples": [
                  {
                    "english": "The train leaves at nine.",
                    "chinese": "火车九点出发。"
                  }
                ],
                "entryId": "sample_spelling_vowels_ai_train"
              },
              {
                "text": "rain",
                "explains": "n. 雨，雨水；v. 下雨",
                "phonetic": "/reɪn/",
                "freq": 1358,
                "examples": [
                  {
                    "english": "It began to rain.",
                    "chinese": "开始下雨了。"
                  }
                ],
                "entryId": "sample_spelling_vowels_ai_rain"
              },
              {
                "text": "paint",
                "explains": "v. （给…）上油漆；画，绘画",
                "phonetic": "/peɪnt/",
                "freq": 1799,
                "examples": [
                  {
                    "english": "They painted the wall blue.",
                    "chinese": "他们把墙刷成了蓝色。"
                  }
                ],
                "entryId": "sample_spelling_vowels_ai_paint"
              },
              {
                "text": "mail",
                "explains": "n. 邮件；v. 邮寄",
                "phonetic": "/meɪl/",
                "freq": 2173,
                "examples": [
                  {
                    "english": "I sent the letter by mail.",
                    "chinese": "我把信寄了出去。"
                  }
                ],
                "entryId": "sample_spelling_vowels_ai_mail"
              },
              {
                "text": "tail",
                "explains": "n. 尾巴；踪迹；辫子；燕尾服；v. 尾随；装上尾巴；adj. 从后面而来的；尾部的",
                "phonetic": "/teɪl/",
                "freq": 2607,
                "examples": [
                  {
                    "english": "The dog wagged its tail.",
                    "chinese": "狗摇了摇尾巴。"
                  }
                ],
                "entryId": "sample_spelling_vowels_ai_tail"
              },
              {
                "text": "snail",
                "explains": "n. 蜗牛；行动缓慢的人",
                "phonetic": "/sneɪl/",
                "freq": 13754,
                "examples": [
                  {
                    "english": "A snail moves very slowly.",
                    "chinese": "蜗牛爬得很慢。"
                  }
                ],
                "entryId": "sample_spelling_vowels_ai_snail"
              }
            ]
          },
          {
            "keyType": "letters",
            "keyValue": "ee",
            "keyDescription": "🐝 bee / 🌳 tree / 🦶 feet",
            "note": "ee 通常读 /iː/：bee、tree、see。",
            "words": [
              {
                "text": "see",
                "explains": "v. 看见；理解；领会；n. (See)人名；(英)西伊；(柬)塞；(德)泽",
                "phonetic": "/siː/",
                "freq": 69,
                "examples": [
                  {
                    "english": "I can see the mountains.",
                    "chinese": "我能看见群山。"
                  }
                ],
                "entryId": "sample_spelling_vowels_ee_see"
              },
              {
                "text": "need",
                "explains": "v. 需要",
                "phonetic": "/niːd/",
                "freq": 107,
                "examples": [
                  {
                    "english": "We need more time.",
                    "chinese": "我们需要更多时间。"
                  }
                ],
                "entryId": "sample_spelling_vowels_ee_need"
              },
              {
                "text": "keep",
                "explains": "v. 保持；坚持",
                "phonetic": "/kiːp/",
                "freq": 181,
                "examples": [
                  {
                    "english": "Please keep the door closed.",
                    "chinese": "请保持门关着。"
                  }
                ],
                "entryId": "sample_spelling_vowels_ee_keep"
              },
              {
                "text": "feel",
                "explains": "v. 有知觉；触，摸",
                "phonetic": "/fiːl/",
                "freq": 192,
                "examples": [
                  {
                    "english": "I feel much better today.",
                    "chinese": "我今天感觉好多了。"
                  }
                ],
                "entryId": "sample_spelling_vowels_ee_feel"
              },
              {
                "text": "meet",
                "explains": "v. 遇见",
                "phonetic": "/miːt/",
                "freq": 318,
                "examples": [
                  {
                    "english": "Let us meet after class.",
                    "chinese": "我们下课后见。"
                  }
                ],
                "entryId": "sample_spelling_vowels_ee_meet"
              },
              {
                "text": "week",
                "explains": "n. 周，星期",
                "phonetic": "/wiːk/",
                "freq": 450,
                "examples": [
                  {
                    "english": "We have a test this week.",
                    "chinese": "我们这周有考试。"
                  }
                ],
                "entryId": "sample_spelling_vowels_ee_week"
              },
              {
                "text": "tree",
                "explains": "n. 树；木料；树状物；v. 把赶上树",
                "phonetic": "/triː/",
                "freq": 1072,
                "examples": [
                  {
                    "english": "A bird sat in the tree.",
                    "chinese": "一只鸟停在树上。"
                  }
                ],
                "entryId": "sample_spelling_vowels_ee_tree"
              },
              {
                "text": "bee",
                "explains": "n. 蜂，密蜂；忙碌的人",
                "phonetic": "/biː/",
                "freq": 3967,
                "examples": [
                  {
                    "english": "A bee flew into the room.",
                    "chinese": "一只蜜蜂飞进了房间。"
                  }
                ],
                "entryId": "sample_spelling_vowels_ee_bee"
              }
            ]
          },
          {
            "keyType": "letters",
            "keyValue": "ow",
            "keyDescription": "🐄 cow / ❄️ snow",
            "note": "ow 可读 /aʊ/（cow、now）或 /əʊ/（snow、window）。",
            "words": [
              {
                "text": "now",
                "explains": "adv. 现在；立刻",
                "phonetic": "/naʊ/",
                "freq": 55,
                "examples": [
                  {
                    "english": "We should leave now.",
                    "chinese": "我们现在应该走了。"
                  }
                ],
                "entryId": "sample_spelling_vowels_ow_now"
              },
              {
                "text": "how",
                "explains": "adv. 怎么；怎样；多少",
                "phonetic": "/haʊ/",
                "freq": 61,
                "examples": [
                  {
                    "english": "How did you solve it?",
                    "chinese": "你是怎么解决的？"
                  }
                ],
                "entryId": "sample_spelling_vowels_ow_how"
              },
              {
                "text": "down",
                "explains": "adv. 向下；在下面",
                "phonetic": "/daʊn/",
                "freq": 113,
                "examples": [
                  {
                    "english": "She walked down the stairs.",
                    "chinese": "她走下楼梯。"
                  }
                ],
                "entryId": "sample_spelling_vowels_ow_down"
              },
              {
                "text": "town",
                "explains": "n. 城镇，市镇；市内商业区",
                "phonetic": "/taʊn/",
                "freq": 490,
                "examples": [
                  {
                    "english": "The town is quiet at night.",
                    "chinese": "这个小镇晚上很安静。"
                  }
                ],
                "entryId": "sample_spelling_vowels_ow_town"
              },
              {
                "text": "power",
                "explains": "n. 能力；力；权；幂",
                "phonetic": "/'paʊə/",
                "freq": 508,
                "examples": [
                  {
                    "english": "The storm cut off the power.",
                    "chinese": "风暴切断了电力。"
                  }
                ],
                "entryId": "sample_spelling_vowels_ow_power"
              },
              {
                "text": "brown",
                "explains": "n. 褐色，棕色",
                "phonetic": "/braʊn/",
                "freq": 1602,
                "examples": [
                  {
                    "english": "He wore a brown coat.",
                    "chinese": "他穿着一件棕色外套。"
                  }
                ],
                "entryId": "sample_spelling_vowels_ow_brown"
              },
              {
                "text": "flower",
                "explains": "n. 花，花卉；开花",
                "phonetic": "/'flaʊə/",
                "freq": 2305,
                "examples": [
                  {
                    "english": "The flower smells sweet.",
                    "chinese": "这朵花很香。"
                  }
                ],
                "entryId": "sample_spelling_vowels_ow_flower"
              },
              {
                "text": "cow",
                "explains": "n. 母牛，奶牛；母兽",
                "phonetic": "/kaʊ/",
                "freq": 2377,
                "examples": [
                  {
                    "english": "The cow is eating grass.",
                    "chinese": "奶牛在吃草。"
                  }
                ],
                "entryId": "sample_spelling_vowels_ow_cow"
              }
            ]
          },
          {
            "keyType": "letters",
            "keyValue": "oo",
            "keyDescription": "🌙 moon / 🍔 food / 🦁 zoo",
            "note": "oo 常读 /uː/：moon、food、zoo；在 blood、flood 中读 /ʌ/，在 door、floor 中读 /ɔː/。",
            "words": [
              {
                "text": "room",
                "explains": "n. 房间；空间；余地；机会；房间里所有的人；v. 为…提供住处；租房，合住；投宿，住宿；留…住宿",
                "phonetic": "/ruːm; rʊm/",
                "freq": 275,
                "examples": [
                  {
                    "english": "The room is clean and bright.",
                    "chinese": "房间干净明亮。"
                  }
                ],
                "entryId": "sample_spelling_vowels_oo_room"
              },
              {
                "text": "school",
                "explains": "n. 学校；学院；学派；鱼群；v. 教育",
                "phonetic": "/skuːl/",
                "freq": 328,
                "examples": [
                  {
                    "english": "The school is near my home.",
                    "chinese": "学校离我家很近。"
                  }
                ],
                "entryId": "sample_spelling_vowels_oo_school"
              },
              {
                "text": "cool",
                "explains": "adj. 凉的；冷静的",
                "phonetic": "/kuːl/",
                "freq": 504,
                "examples": [
                  {
                    "english": "The evening air is cool.",
                    "chinese": "傍晚的空气很凉爽。"
                  }
                ],
                "entryId": "sample_spelling_vowels_oo_cool"
              },
              {
                "text": "food",
                "explains": "n. 食物，食品；养料，精神食粮",
                "phonetic": "/fuːd/",
                "freq": 533,
                "examples": [
                  {
                    "english": "The food tastes good.",
                    "chinese": "食物味道很好。"
                  }
                ],
                "entryId": "sample_spelling_vowels_oo_food"
              },
              {
                "text": "moon",
                "explains": "n. 月球，月亮；卫星",
                "phonetic": "/muːn/",
                "freq": 1138,
                "examples": [
                  {
                    "english": "The moon is bright tonight.",
                    "chinese": "今晚月亮很亮。"
                  }
                ],
                "entryId": "sample_spelling_vowels_oo_moon"
              },
              {
                "text": "pool",
                "explains": "n. 游泳池；水塘，水池",
                "phonetic": "/puːl/",
                "freq": 1716,
                "examples": [
                  {
                    "english": "The children swam in the pool.",
                    "chinese": "孩子们在泳池里游泳。"
                  }
                ],
                "entryId": "sample_spelling_vowels_oo_pool"
              },
              {
                "text": "tooth",
                "explains": "n. 牙齿；vt. 给……装齿；vi. 啮合",
                "phonetic": "/tuːθ/",
                "freq": 3968,
                "examples": [
                  {
                    "english": "My tooth hurts.",
                    "chinese": "我的牙疼。"
                  }
                ],
                "entryId": "sample_spelling_vowels_oo_tooth"
              },
              {
                "text": "zoo",
                "explains": "n. 动物园",
                "phonetic": "/zuː/",
                "freq": 4303,
                "examples": [
                  {
                    "english": "We visited the zoo on Sunday.",
                    "chinese": "我们周日去了动物园。"
                  }
                ],
                "entryId": "sample_spelling_vowels_oo_zoo"
              }
            ]
          },
          {
            "keyType": "letters",
            "keyValue": "ay",
            "keyDescription": "🌞 day / 🎮 play / 🛣️ way",
            "note": "ay 在词尾通常读 /eɪ/：day、play、stay。",
            "words": [
              {
                "text": "say",
                "explains": "v. 比如说[用于举例]",
                "phonetic": "/seɪ/",
                "freq": 101,
                "examples": [
                  {
                    "english": "What did she say?",
                    "chinese": "她说了什么？"
                  }
                ],
                "entryId": "sample_spelling_vowels_ay_say"
              },
              {
                "text": "way",
                "explains": "n. （特定的）状态，状况",
                "phonetic": "/weɪ/",
                "freq": 112,
                "examples": [
                  {
                    "english": "This is the shortest way home.",
                    "chinese": "这是回家最近的路。"
                  }
                ],
                "entryId": "sample_spelling_vowels_ay_way"
              },
              {
                "text": "day",
                "explains": "n. （一）天；白昼，白天",
                "phonetic": "/deɪ/",
                "freq": 149,
                "examples": [
                  {
                    "english": "It was a sunny day.",
                    "chinese": "那是一个晴天。"
                  }
                ],
                "entryId": "sample_spelling_vowels_ay_day"
              },
              {
                "text": "stay",
                "explains": "v. 停留；坚持；暂住；停下；n. 逗留；停止；支柱",
                "phonetic": "/steɪ/",
                "freq": 219,
                "examples": [
                  {
                    "english": "We stayed at a small hotel.",
                    "chinese": "我们住在一家小旅馆。"
                  }
                ],
                "entryId": "sample_spelling_vowels_ay_stay"
              },
              {
                "text": "may",
                "explains": "modal verb. 可能；可以；祝",
                "phonetic": "/meɪ/",
                "freq": 225,
                "examples": [
                  {
                    "english": "It may rain tomorrow.",
                    "chinese": "明天可能会下雨。"
                  }
                ],
                "entryId": "sample_spelling_vowels_ay_may"
              },
              {
                "text": "today",
                "explains": "adv. 今天；现今；n. 今天；现今",
                "phonetic": "/tə'deɪ/",
                "freq": 232,
                "examples": [
                  {
                    "english": "I am busy today.",
                    "chinese": "我今天很忙。"
                  }
                ],
                "entryId": "sample_spelling_vowels_ay_today"
              },
              {
                "text": "play",
                "explains": "v. 玩，游戏；演奏",
                "phonetic": "/pleɪ/",
                "freq": 334,
                "examples": [
                  {
                    "english": "The children play in the park.",
                    "chinese": "孩子们在公园里玩。"
                  }
                ],
                "entryId": "sample_spelling_vowels_ay_play"
              },
              {
                "text": "pay",
                "explains": "v. 支付；付给；给予",
                "phonetic": "/peɪ/",
                "freq": 388,
                "examples": [
                  {
                    "english": "I will pay by card.",
                    "chinese": "我用卡支付。"
                  }
                ],
                "entryId": "sample_spelling_vowels_ay_pay"
              }
            ]
          },
          {
            "keyType": "letters",
            "keyValue": "oa",
            "keyDescription": "⛵ boat / 🧥 coat / 🛣️ road",
            "note": "oa 通常读 /əʊ/：boat、coat、road。",
            "words": [
              {
                "text": "road",
                "explains": "n. 公路，马路；道路；手段；vt. （狗）沿臭迹追逐（猎物）；adj. （美）巡回的",
                "phonetic": "/rəʊd/",
                "freq": 684,
                "examples": [
                  {
                    "english": "The road is wet after the rain.",
                    "chinese": "雨后路面湿了。"
                  }
                ],
                "entryId": "sample_spelling_vowels_oa_road"
              },
              {
                "text": "boat",
                "explains": "n. 小船，艇",
                "phonetic": "/bəʊt/",
                "freq": 884,
                "examples": [
                  {
                    "english": "The boat crossed the river.",
                    "chinese": "小船过了河。"
                  }
                ],
                "entryId": "sample_spelling_vowels_oa_boat"
              },
              {
                "text": "coach",
                "explains": "n. 长途公共汽车",
                "phonetic": "/kəʊtʃ/",
                "freq": 1525,
                "examples": [
                  {
                    "english": "The coach trained the team.",
                    "chinese": "教练训练了队伍。"
                  }
                ],
                "entryId": "sample_spelling_vowels_oa_coach"
              },
              {
                "text": "coat",
                "explains": "n. 外套，上衣；皮毛",
                "phonetic": "/kəʊt/",
                "freq": 1855,
                "examples": [
                  {
                    "english": "Put on your coat; it is cold.",
                    "chinese": "穿上外套，天冷了。"
                  }
                ],
                "entryId": "sample_spelling_vowels_oa_coat"
              },
              {
                "text": "load",
                "explains": "v. 装；装满；n. 负载",
                "phonetic": "/ləʊd/",
                "freq": 2278,
                "examples": [
                  {
                    "english": "They loaded the boxes onto the truck.",
                    "chinese": "他们把箱子装上卡车。"
                  }
                ],
                "entryId": "sample_spelling_vowels_oa_load"
              },
              {
                "text": "toast",
                "explains": "n. 烤面包；v. 烘，烤",
                "phonetic": "/təʊst/",
                "freq": 2352,
                "examples": [
                  {
                    "english": "I had toast for breakfast.",
                    "chinese": "我早餐吃了吐司。"
                  }
                ],
                "entryId": "sample_spelling_vowels_oa_toast"
              },
              {
                "text": "coast",
                "explains": "n. 海岸，海滨（地区）",
                "phonetic": "/kəʊst/",
                "freq": 2364,
                "examples": [
                  {
                    "english": "We drove along the coast.",
                    "chinese": "我们沿着海岸开车。"
                  }
                ],
                "entryId": "sample_spelling_vowels_oa_coast"
              },
              {
                "text": "goal",
                "explains": "n. 目的；球门；得分",
                "phonetic": "/gəʊl/",
                "freq": 2404,
                "examples": [
                  {
                    "english": "Her goal is to finish first.",
                    "chinese": "她的目标是第一个完成。"
                  }
                ],
                "entryId": "sample_spelling_vowels_oa_goal"
              }
            ]
          },
          {
            "keyType": "letters",
            "keyValue": "igh",
            "keyDescription": "🌙 night / 💡 light / ✈️ flight",
            "note": "igh 中的 gh 不发音，整体读 /aɪ/：night、light、high。",
            "words": [
              {
                "text": "right",
                "explains": "adj. 正确的；直接的；右方的；v. 复正；恢复平稳；n. 正确；右边；正义；adv. 正确地；恰当地；彻底地",
                "phonetic": "/raɪt/",
                "freq": 49,
                "examples": [
                  {
                    "english": "Turn right at the corner.",
                    "chinese": "在拐角处右转。"
                  }
                ],
                "entryId": "sample_spelling_vowels_igh_right"
              },
              {
                "text": "night",
                "explains": "n. 夜，夜间",
                "phonetic": "/naɪt/",
                "freq": 169,
                "examples": [
                  {
                    "english": "The night was quiet.",
                    "chinese": "夜晚很安静。"
                  }
                ],
                "entryId": "sample_spelling_vowels_igh_night"
              },
              {
                "text": "might",
                "explains": "v. 可能，会，也许",
                "phonetic": "/maɪt/",
                "freq": 230,
                "examples": [
                  {
                    "english": "It might snow tonight.",
                    "chinese": "今晚可能下雪。"
                  }
                ],
                "entryId": "sample_spelling_vowels_igh_might"
              },
              {
                "text": "fight",
                "explains": "v. 打（仗）；斗争",
                "phonetic": "/faɪt/",
                "freq": 449,
                "examples": [
                  {
                    "english": "They decided to fight for their rights.",
                    "chinese": "他们决定为权利而斗争。"
                  }
                ],
                "entryId": "sample_spelling_vowels_igh_fight"
              },
              {
                "text": "high",
                "explains": "adj. 高的；高级的；adv. 高",
                "phonetic": "/haɪ/",
                "freq": 499,
                "examples": [
                  {
                    "english": "The wall is very high.",
                    "chinese": "这堵墙很高。"
                  }
                ],
                "entryId": "sample_spelling_vowels_igh_high"
              },
              {
                "text": "light",
                "explains": "adj. 轻的；少量的",
                "phonetic": "/laɪt/",
                "freq": 535,
                "examples": [
                  {
                    "english": "Please turn on the light.",
                    "chinese": "请开灯。"
                  }
                ],
                "entryId": "sample_spelling_vowels_igh_light"
              },
              {
                "text": "sight",
                "explains": "n. 景象；名胜，风景",
                "phonetic": "/saɪt/",
                "freq": 1518,
                "examples": [
                  {
                    "english": "The sunset was a beautiful sight.",
                    "chinese": "日落很美。"
                  }
                ],
                "entryId": "sample_spelling_vowels_igh_sight"
              },
              {
                "text": "bright",
                "explains": "adj. 明亮的；聪明的",
                "phonetic": "/braɪt/",
                "freq": 1795,
                "examples": [
                  {
                    "english": "The room is bright and warm.",
                    "chinese": "房间明亮又温暖。"
                  }
                ],
                "entryId": "sample_spelling_vowels_igh_bright"
              }
            ]
          }
        ]
      },
      {
        "name": "辅音组合",
        "pages": [
          {
            "keyType": "letters",
            "keyValue": "ch",
            "keyDescription": "🪑 chair / 🧀 cheese",
            "note": "ch 通常读 /tʃ/：chair、child、teach。",
            "words": [
              {
                "text": "much",
                "explains": "adv. 非常，很；det. 许多的",
                "phonetic": "/mʌtʃ/",
                "freq": 135,
                "examples": [
                  {
                    "english": "Thank you very much.",
                    "chinese": "非常感谢。"
                  }
                ],
                "entryId": "sample_spelling_consonants_ch_much"
              },
              {
                "text": "watch",
                "explains": "v. 观察；注视；看守；警戒；n. 手表；监视；守护；值班人",
                "phonetic": "/wɒtʃ/",
                "freq": 365,
                "examples": [
                  {
                    "english": "We watched a film last night.",
                    "chinese": "我们昨晚看了一部电影。"
                  }
                ],
                "entryId": "sample_spelling_consonants_ch_watch"
              },
              {
                "text": "check",
                "explains": "v. 检查；制止；n. 检查",
                "phonetic": "/tʃek/",
                "freq": 410,
                "examples": [
                  {
                    "english": "Please check your answers.",
                    "chinese": "请检查你的答案。"
                  }
                ],
                "entryId": "sample_spelling_consonants_ch_check"
              },
              {
                "text": "child",
                "explains": "n. 小孩，儿童；儿子/女儿",
                "phonetic": "/tʃaɪld/",
                "freq": 469,
                "examples": [
                  {
                    "english": "The child is playing outside.",
                    "chinese": "孩子在外面玩。"
                  }
                ],
                "entryId": "sample_spelling_consonants_ch_child"
              },
              {
                "text": "catch",
                "explains": "v. 捉住；赶上；领会",
                "phonetic": "/kætʃ/",
                "freq": 636,
                "examples": [
                  {
                    "english": "Try to catch the ball.",
                    "chinese": "试着接住球。"
                  }
                ],
                "entryId": "sample_spelling_consonants_ch_catch"
              },
              {
                "text": "teach",
                "explains": "v. 教；教授；教导；n. (Teach)人名；(英)蒂奇",
                "phonetic": "/tiːtʃ/",
                "freq": 1020,
                "examples": [
                  {
                    "english": "I teach English at school.",
                    "chinese": "我在学校教英语。"
                  }
                ],
                "entryId": "sample_spelling_consonants_ch_teach"
              },
              {
                "text": "chicken",
                "explains": "n. 鸡；鸡肉",
                "phonetic": "/'tʃɪkɪn/",
                "freq": 1224,
                "examples": [
                  {
                    "english": "We had chicken for dinner.",
                    "chinese": "我们晚餐吃了鸡肉。"
                  }
                ],
                "entryId": "sample_spelling_consonants_ch_chicken"
              },
              {
                "text": "chair",
                "explains": "n. 椅子；主席",
                "phonetic": "/tʃeə/",
                "freq": 1590,
                "examples": [
                  {
                    "english": "Please sit on this chair.",
                    "chinese": "请坐在这把椅子上。"
                  }
                ],
                "entryId": "sample_spelling_consonants_ch_chair"
              }
            ]
          },
          {
            "keyType": "letters",
            "keyValue": "th",
            "keyDescription": "👍 thumb / 🤔 think / 👩 mother",
            "note": "th 可读 /θ/（think、mouth）或 /ð/（mother、brother）。",
            "words": [
              {
                "text": "think",
                "explains": "v. 想；认为；想起；想像；打算；n. 想；想法；adj. 思想的",
                "phonetic": "/θɪŋk/",
                "freq": 67,
                "examples": [
                  {
                    "english": "I think you are right.",
                    "chinese": "我认为你是对的。"
                  }
                ],
                "entryId": "sample_spelling_consonants_th_think"
              },
              {
                "text": "thank",
                "explains": "v. 感谢；n. 感谢；int. 谢谢",
                "phonetic": "/θæŋk/",
                "freq": 131,
                "examples": [
                  {
                    "english": "Thank you for your help.",
                    "chinese": "谢谢你的帮助。"
                  }
                ],
                "entryId": "sample_spelling_consonants_th_thank"
              },
              {
                "text": "father",
                "explains": "n. 父亲；神父；创始人",
                "phonetic": "/'fɑːðə/",
                "freq": 194,
                "examples": [
                  {
                    "english": "My father works in a hospital.",
                    "chinese": "我父亲在医院工作。"
                  }
                ],
                "entryId": "sample_spelling_consonants_th_father"
              },
              {
                "text": "mother",
                "explains": "n. 母亲，妈妈",
                "phonetic": "/'mʌðə/",
                "freq": 226,
                "examples": [
                  {
                    "english": "My mother cooks well.",
                    "chinese": "我母亲做饭很好。"
                  }
                ],
                "entryId": "sample_spelling_consonants_th_mother"
              },
              {
                "text": "three",
                "explains": "n. 三，三个；num. 三；adj. 三的，三个的",
                "phonetic": "/θriː/",
                "freq": 231,
                "examples": [
                  {
                    "english": "There are three books on the desk.",
                    "chinese": "桌上有三本书。"
                  }
                ],
                "entryId": "sample_spelling_consonants_th_three"
              },
              {
                "text": "brother",
                "explains": "n. 兄弟；同事，同胞",
                "phonetic": "/'brʌðə/",
                "freq": 300,
                "examples": [
                  {
                    "english": "My brother is older than me.",
                    "chinese": "我哥哥比我大。"
                  }
                ],
                "entryId": "sample_spelling_consonants_th_brother"
              },
              {
                "text": "mouth",
                "explains": "n. 嘴，口，口腔",
                "phonetic": "/maʊθ/",
                "freq": 771,
                "examples": [
                  {
                    "english": "Open your mouth, please.",
                    "chinese": "请张开嘴。"
                  }
                ],
                "entryId": "sample_spelling_consonants_th_mouth"
              },
              {
                "text": "tooth",
                "explains": "n. 牙齿；vt. 给……装齿；vi. 啮合",
                "phonetic": "/tuːθ/",
                "freq": 3968,
                "examples": [
                  {
                    "english": "My tooth hurts.",
                    "chinese": "我的牙疼。"
                  }
                ],
                "entryId": "sample_spelling_consonants_th_tooth"
              }
            ]
          },
          {
            "keyType": "letters",
            "keyValue": "sh",
            "keyDescription": "👟 shoe / 🚢 ship",
            "note": "sh 读 /ʃ/：shoe、ship、fish。",
            "words": [
              {
                "text": "finish",
                "explains": "v. 完成；结束；n. 结尾",
                "phonetic": "/'fɪnɪʃ/",
                "freq": 754,
                "examples": [
                  {
                    "english": "Please finish your homework.",
                    "chinese": "请完成作业。"
                  }
                ],
                "entryId": "sample_spelling_consonants_sh_finish"
              },
              {
                "text": "ship",
                "explains": "v. 运送，乘船；以船运送；n. 船；舰；太空船",
                "phonetic": "/ʃɪp/",
                "freq": 757,
                "examples": [
                  {
                    "english": "The ship left the port.",
                    "chinese": "船离开了港口。"
                  }
                ],
                "entryId": "sample_spelling_consonants_sh_ship"
              },
              {
                "text": "fish",
                "explains": "n. 鱼；鱼肉；v. 钓鱼",
                "phonetic": "/fɪʃ/",
                "freq": 888,
                "examples": [
                  {
                    "english": "We had fish for lunch.",
                    "chinese": "我们午餐吃了鱼。"
                  }
                ],
                "entryId": "sample_spelling_consonants_sh_fish"
              },
              {
                "text": "shop",
                "explains": "n. 商店；店铺；v. 购物",
                "phonetic": "/ʃɒp/",
                "freq": 1042,
                "examples": [
                  {
                    "english": "The shop opens at nine.",
                    "chinese": "商店九点开门。"
                  }
                ],
                "entryId": "sample_spelling_consonants_sh_shop"
              },
              {
                "text": "push",
                "explains": "v. 推；鼓励；敦促；逼迫",
                "phonetic": "/pʊʃ/",
                "freq": 1065,
                "examples": [
                  {
                    "english": "Push the door to open it.",
                    "chinese": "推门打开。"
                  }
                ],
                "entryId": "sample_spelling_consonants_sh_push"
              },
              {
                "text": "wash",
                "explains": "n. 洗涤；洗的衣服；化妆水；冲积物；v. 洗涤；洗刷；冲走；拍打",
                "phonetic": "/wɒʃ/",
                "freq": 1635,
                "examples": [
                  {
                    "english": "Please wash your hands.",
                    "chinese": "请洗手。"
                  }
                ],
                "entryId": "sample_spelling_consonants_sh_wash"
              },
              {
                "text": "shoe",
                "explains": "n. 鞋；蹄铁；外胎；v. 给……穿上鞋；穿……鞋",
                "phonetic": "/ʃuː/",
                "freq": 2826,
                "examples": [
                  {
                    "english": "One shoe is under the bed.",
                    "chinese": "一只鞋在床下。"
                  }
                ],
                "entryId": "sample_spelling_consonants_sh_shoe"
              },
              {
                "text": "sheep",
                "explains": "n. 羊，绵羊；胆小鬼",
                "phonetic": "/ʃiːp/",
                "freq": 3064,
                "examples": [
                  {
                    "english": "The sheep are on the hill.",
                    "chinese": "羊在山坡上。"
                  }
                ],
                "entryId": "sample_spelling_consonants_sh_sheep"
              }
            ]
          },
          {
            "keyType": "letters",
            "keyValue": "ng",
            "keyDescription": "🤴 king / 🔔 ring / 🎵 song",
            "note": "ng 通常读 /ŋ/：king、ring、song。",
            "words": [
              {
                "text": "long",
                "explains": "v. 渴望，极想念",
                "phonetic": "/lɒŋ/",
                "freq": 182,
                "examples": [
                  {
                    "english": "It was a long journey.",
                    "chinese": "那是一段漫长的旅程。"
                  }
                ],
                "entryId": "sample_spelling_consonants_ng_long"
              },
              {
                "text": "morning",
                "explains": "n. 早晨，上午",
                "phonetic": "/'mɔːnɪŋ/",
                "freq": 264,
                "examples": [
                  {
                    "english": "I run every morning.",
                    "chinese": "我每天早上跑步。"
                  }
                ],
                "entryId": "sample_spelling_consonants_ng_morning"
              },
              {
                "text": "bring",
                "explains": "v. 带来；引出；促使",
                "phonetic": "/brɪŋ/",
                "freq": 319,
                "examples": [
                  {
                    "english": "Please bring your notebook.",
                    "chinese": "请带笔记本。"
                  }
                ],
                "entryId": "sample_spelling_consonants_ng_bring"
              },
              {
                "text": "king",
                "explains": "n. 国王，君主",
                "phonetic": "/kɪŋ/",
                "freq": 558,
                "examples": [
                  {
                    "english": "The king lived in a castle.",
                    "chinese": "国王住在城堡里。"
                  }
                ],
                "entryId": "sample_spelling_consonants_ng_king"
              },
              {
                "text": "song",
                "explains": "n. 歌曲；歌唱；诗歌；鸣声",
                "phonetic": "/sɒŋ/",
                "freq": 679,
                "examples": [
                  {
                    "english": "She sang a beautiful song.",
                    "chinese": "她唱了一首优美的歌。"
                  }
                ],
                "entryId": "sample_spelling_consonants_ng_song"
              },
              {
                "text": "strong",
                "explains": "adj. 坚强的；强壮的；牢固的；擅长的；adv. 强劲地；猛烈地；n. (Strong)人名；(英)斯特朗",
                "phonetic": "/strɒŋ/",
                "freq": 716,
                "examples": [
                  {
                    "english": "He is strong enough to lift it.",
                    "chinese": "他足够强壮能举起它。"
                  }
                ],
                "entryId": "sample_spelling_consonants_ng_strong"
              },
              {
                "text": "sing",
                "explains": "v. 唱歌；歌颂；鸣叫；呼号；n. 演唱；鸣声；呼啸声",
                "phonetic": "/sɪŋ/",
                "freq": 798,
                "examples": [
                  {
                    "english": "They sing together every week.",
                    "chinese": "他们每周一起唱歌。"
                  }
                ],
                "entryId": "sample_spelling_consonants_ng_sing"
              },
              {
                "text": "spring",
                "explains": "v. 跳，跃；n. 泉；跳跃",
                "phonetic": "/sprɪŋ/",
                "freq": 1859,
                "examples": [
                  {
                    "english": "Flowers bloom in spring.",
                    "chinese": "春天花开。"
                  }
                ],
                "entryId": "sample_spelling_consonants_ng_spring"
              }
            ]
          },
          {
            "keyType": "letters",
            "keyValue": "ck",
            "keyDescription": "🕐 clock / 🦆 duck / 🧦 sock",
            "note": "ck 读 /k/：clock、duck、black。",
            "words": [
              {
                "text": "back",
                "explains": "adv. 回原处；回；在后",
                "phonetic": "/bæk/",
                "freq": 83,
                "examples": [
                  {
                    "english": "He looked back at the house.",
                    "chinese": "他回头看了看房子。"
                  }
                ],
                "entryId": "sample_spelling_consonants_ck_back"
              },
              {
                "text": "black",
                "explains": "adj. 黑色的；黑暗的",
                "phonetic": "/blæk/",
                "freq": 549,
                "examples": [
                  {
                    "english": "She wore a black dress.",
                    "chinese": "她穿着黑色连衣裙。"
                  }
                ],
                "entryId": "sample_spelling_consonants_ck_black"
              },
              {
                "text": "pick",
                "explains": "n. 镐，鹤嘴锄",
                "phonetic": "/pɪk/",
                "freq": 552,
                "examples": [
                  {
                    "english": "Pick a card from the box.",
                    "chinese": "从盒子里抽一张卡。"
                  }
                ],
                "entryId": "sample_spelling_consonants_ck_pick"
              },
              {
                "text": "luck",
                "explains": "n. 好运，幸运；运气",
                "phonetic": "/lʌk/",
                "freq": 616,
                "examples": [
                  {
                    "english": "Good luck with your exam.",
                    "chinese": "祝你考试顺利。"
                  }
                ],
                "entryId": "sample_spelling_consonants_ck_luck"
              },
              {
                "text": "quick",
                "explains": "adj. 快的；敏捷的",
                "phonetic": "/kwɪk/",
                "freq": 712,
                "examples": [
                  {
                    "english": "He gave a quick answer.",
                    "chinese": "他迅速回答。"
                  }
                ],
                "entryId": "sample_spelling_consonants_ck_quick"
              },
              {
                "text": "clock",
                "explains": "n. 钟，仪表",
                "phonetic": "/klɒk/",
                "freq": 1941,
                "examples": [
                  {
                    "english": "The clock on the wall is slow.",
                    "chinese": "墙上的钟慢了。"
                  }
                ],
                "entryId": "sample_spelling_consonants_ck_clock"
              },
              {
                "text": "duck",
                "explains": "n. 鸭；中文释义: 雌鸭；鸭肉",
                "phonetic": "/dʌk/",
                "freq": 2631,
                "examples": [
                  {
                    "english": "A duck swam across the lake.",
                    "chinese": "一只鸭子游过湖面。"
                  }
                ],
                "entryId": "sample_spelling_consonants_ck_duck"
              },
              {
                "text": "sock",
                "explains": "n. 短袜；一击；v. 重击；给……穿袜；adv. 正着地；不偏不倚地；adj. 非常成功的",
                "phonetic": "/sɒk/",
                "freq": 6858,
                "examples": [
                  {
                    "english": "I cannot find my other sock.",
                    "chinese": "我找不到另一只袜子。"
                  }
                ],
                "entryId": "sample_spelling_consonants_ck_sock"
              }
            ]
          },
          {
            "keyType": "letters",
            "keyValue": "qu",
            "keyDescription": "👑 queen / ❓ question / ⚡ quick",
            "note": "qu 通常读 /kw/：queen、question、quick。",
            "words": [
              {
                "text": "quite",
                "explains": "adv. 完全；相当；的确",
                "phonetic": "/kwaɪt/",
                "freq": 428,
                "examples": [
                  {
                    "english": "The film was quite good.",
                    "chinese": "这部电影相当不错。"
                  }
                ],
                "entryId": "sample_spelling_consonants_qu_quite"
              },
              {
                "text": "question",
                "explains": "n. 问题；疑问",
                "phonetic": "/'kwestʃ(ə)n/",
                "freq": 495,
                "examples": [
                  {
                    "english": "May I ask a question?",
                    "chinese": "我可以问一个问题吗？"
                  }
                ],
                "entryId": "sample_spelling_consonants_qu_question"
              },
              {
                "text": "quiet",
                "explains": "adj. 安静的；寂静的",
                "phonetic": "/'kwaɪət/",
                "freq": 660,
                "examples": [
                  {
                    "english": "Please be quiet in the library.",
                    "chinese": "在图书馆请安静。"
                  }
                ],
                "entryId": "sample_spelling_consonants_qu_quiet"
              },
              {
                "text": "quick",
                "explains": "adj. 快的；敏捷的",
                "phonetic": "/kwɪk/",
                "freq": 712,
                "examples": [
                  {
                    "english": "He gave a quick answer.",
                    "chinese": "他迅速回答。"
                  }
                ],
                "entryId": "sample_spelling_consonants_qu_quick"
              },
              {
                "text": "queen",
                "explains": "n. 女王；王后；王后",
                "phonetic": "/kwiːn/",
                "freq": 1014,
                "examples": [
                  {
                    "english": "The queen waved to the crowd.",
                    "chinese": "女王向人群挥手。"
                  }
                ],
                "entryId": "sample_spelling_consonants_qu_queen"
              },
              {
                "text": "quit",
                "explains": "v. 离开，退出；退出；停止",
                "phonetic": "/kwɪt/",
                "freq": 1047,
                "examples": [
                  {
                    "english": "He decided to quit smoking.",
                    "chinese": "他决定戒烟。"
                  }
                ],
                "entryId": "sample_spelling_consonants_qu_quit"
              },
              {
                "text": "square",
                "explains": "n. 正方形；广场",
                "phonetic": "/skweə/",
                "freq": 1929,
                "examples": [
                  {
                    "english": "The square is full of people.",
                    "chinese": "广场上满是人。"
                  }
                ],
                "entryId": "sample_spelling_consonants_qu_square"
              },
              {
                "text": "request",
                "explains": "n. 请求，要求；v. 请求，要求",
                "phonetic": "/rɪ'kwest/",
                "freq": 2042,
                "examples": [
                  {
                    "english": "She made a simple request.",
                    "chinese": "她提了一个简单的请求。"
                  }
                ],
                "entryId": "sample_spelling_consonants_qu_request"
              }
            ]
          },
          {
            "keyType": "letters",
            "keyValue": "ph",
            "keyDescription": "📱 phone / 📷 photo / 🐘 elephant",
            "note": "ph 读 /f/：phone、photo、elephant。",
            "words": [
              {
                "text": "phone",
                "explains": "n. 电话，电话机",
                "phonetic": "/fəʊn/",
                "freq": 333,
                "note": "phon（声音）+ -e → 电话",
                "examples": [
                  {
                    "english": "My phone is on the table.",
                    "chinese": "我的手机在桌上。"
                  }
                ],
                "memoryTip": "phon（声音）+ -e。",
                "entryId": "sample_spelling_consonants_ph_phone"
              },
              {
                "text": "photo",
                "explains": "n. 照片，相片",
                "phonetic": "/'fəʊtəʊ/",
                "freq": 1515,
                "examples": [
                  {
                    "english": "He showed me a photo of his family.",
                    "chinese": "他给我看了家人的照片。"
                  }
                ],
                "entryId": "sample_spelling_consonants_ph_photo"
              },
              {
                "text": "nephew",
                "explains": "n. 侄子，外甥",
                "phonetic": "/'nefjuː; 'nevjuː/",
                "freq": 3215,
                "examples": [
                  {
                    "english": "My nephew is five years old.",
                    "chinese": "我侄子五岁。"
                  }
                ],
                "entryId": "sample_spelling_consonants_ph_nephew"
              },
              {
                "text": "atmosphere",
                "explains": "n. 气氛；大气；空气",
                "phonetic": "/'ætməsfɪə/",
                "freq": 3356,
                "examples": [
                  {
                    "english": "The atmosphere is calm and quiet.",
                    "chinese": "气氛平静安宁。"
                  }
                ],
                "entryId": "sample_spelling_consonants_ph_atmosphere"
              },
              {
                "text": "photograph",
                "explains": "n. 照片，相片",
                "phonetic": "/'fəʊtəgrɑːf/",
                "freq": 3528,
                "note": "photo（光）+ graph（写）→ 用光记录→照片",
                "examples": [
                  {
                    "english": "He took a photograph of the lake.",
                    "chinese": "他拍了一张湖的照片。"
                  }
                ],
                "memoryTip": "photo（光）+ graph（写）。",
                "entryId": "sample_spelling_consonants_ph_photograph"
              },
              {
                "text": "elephant",
                "explains": "n. 象",
                "phonetic": "/'elɪf(ə)nt/",
                "freq": 3774,
                "examples": [
                  {
                    "english": "The elephant is very large.",
                    "chinese": "大象很大。"
                  }
                ],
                "entryId": "sample_spelling_consonants_ph_elephant"
              },
              {
                "text": "philosophy",
                "explains": "n. 哲学；哲理；人生观",
                "phonetic": "/fɪ'lɒsəfɪ/",
                "freq": 5197,
                "examples": [
                  {
                    "english": "She studies philosophy at university.",
                    "chinese": "她在大学学哲学。"
                  }
                ],
                "entryId": "sample_spelling_consonants_ph_philosophy"
              },
              {
                "text": "physics",
                "explains": "n. 物理学",
                "phonetic": "/'fɪzɪks/",
                "freq": 5244,
                "examples": [
                  {
                    "english": "Physics is my favorite subject.",
                    "chinese": "物理是我最喜欢的科目。"
                  }
                ],
                "entryId": "sample_spelling_consonants_ph_physics"
              }
            ]
          },
          {
            "keyType": "letters",
            "keyValue": "wh",
            "keyDescription": "🐋 whale / 🌾 wheat / 🎡 wheel",
            "note": "wh 通常读 /w/：whale、wheat、white。",
            "words": [
              {
                "text": "which",
                "explains": "pron. 哪/那一个；哪/那一些；adj. 哪一个；哪一些",
                "phonetic": "/wɪtʃ/",
                "freq": 199,
                "examples": [
                  {
                    "english": "Which color do you like?",
                    "chinese": "你喜欢哪种颜色？"
                  }
                ],
                "entryId": "sample_spelling_consonants_wh_which"
              },
              {
                "text": "while",
                "explains": "conj. 虽然；然而；当……的时候；n. 一会儿；一段时间；v. 消磨；轻松地度过",
                "phonetic": "/wʌɪl/",
                "freq": 311,
                "examples": [
                  {
                    "english": "Read a book while you wait.",
                    "chinese": "等待时读本书。"
                  }
                ],
                "entryId": "sample_spelling_consonants_wh_while"
              },
              {
                "text": "white",
                "explains": "adj. 白种（人）的",
                "phonetic": "/wʌɪt/",
                "freq": 574,
                "examples": [
                  {
                    "english": "She wore a white shirt.",
                    "chinese": "她穿着白衬衫。"
                  }
                ],
                "entryId": "sample_spelling_consonants_wh_white"
              },
              {
                "text": "wheel",
                "explains": "n. 轮，车轮",
                "phonetic": "/wiːl/",
                "freq": 2433,
                "examples": [
                  {
                    "english": "The wheel turns slowly.",
                    "chinese": "轮子慢慢转动。"
                  }
                ],
                "entryId": "sample_spelling_consonants_wh_wheel"
              },
              {
                "text": "whistle",
                "explains": "n. 口哨；v. 吹口哨",
                "phonetic": "/'wɪs(ə)l/",
                "freq": 2760,
                "examples": [
                  {
                    "english": "He blew the whistle.",
                    "chinese": "他吹响了哨子。"
                  }
                ],
                "entryId": "sample_spelling_consonants_wh_whistle"
              },
              {
                "text": "whale",
                "explains": "n. 鲸",
                "phonetic": "/weɪl/",
                "freq": 4930,
                "examples": [
                  {
                    "english": "A whale swam near the boat.",
                    "chinese": "一头鲸鱼游近小船。"
                  }
                ],
                "entryId": "sample_spelling_consonants_wh_whale"
              },
              {
                "text": "whisper",
                "explains": "v. 低声地讲",
                "phonetic": "/'wɪspə/",
                "freq": 6447,
                "examples": [
                  {
                    "english": "Do not whisper in class.",
                    "chinese": "上课不要窃窃私语。"
                  }
                ],
                "entryId": "sample_spelling_consonants_wh_whisper"
              },
              {
                "text": "wheat",
                "explains": "n. 小麦",
                "phonetic": "/wiːt/",
                "freq": 6965,
                "examples": [
                  {
                    "english": "The fields are full of wheat.",
                    "chinese": "田里长满了小麦。"
                  }
                ],
                "entryId": "sample_spelling_consonants_wh_wheat"
              }
            ]
          }
        ]
      },
      {
        "name": "特殊拼写",
        "pages": [
          {
            "keyType": "letters",
            "keyValue": "old",
            "keyDescription": "🥇 gold / ❄️ cold / 🤝 hold",
            "note": "old 是 /əʊld/ 的稳定拼写：gold、cold、hold；看到 old 先读 /əʊld/。",
            "words": [
              {
                "text": "old",
                "explains": "adj. 老的；…岁的",
                "phonetic": "/əʊld/",
                "freq": 197,
                "examples": [
                  {
                    "english": "The old house needs repairs.",
                    "chinese": "老房子需要维修。"
                  }
                ],
                "entryId": "sample_spelling_special_old_old"
              },
              {
                "text": "hold",
                "explains": "v. 拿住；掌握；拥有",
                "phonetic": "/həʊld/",
                "freq": 295,
                "examples": [
                  {
                    "english": "Please hold the door open.",
                    "chinese": "请把门扶住。"
                  }
                ],
                "entryId": "sample_spelling_special_old_hold"
              },
              {
                "text": "cold",
                "explains": "adj. 冷的；冷淡的；n. 冷",
                "phonetic": "/kəʊld/",
                "freq": 625,
                "examples": [
                  {
                    "english": "The water is very cold.",
                    "chinese": "水很冷。"
                  }
                ],
                "entryId": "sample_spelling_special_old_cold"
              },
              {
                "text": "gold",
                "explains": "n. 金；adj. 金制的",
                "phonetic": "/gəʊld/",
                "freq": 886,
                "examples": [
                  {
                    "english": "The ring is made of gold.",
                    "chinese": "戒指是金的。"
                  }
                ],
                "entryId": "sample_spelling_special_old_gold"
              },
              {
                "text": "golden",
                "explains": "adj. 金色的；极好的",
                "phonetic": "/'gəʊld(ə)n/",
                "freq": 2097,
                "examples": [
                  {
                    "english": "The sky turned golden at sunset.",
                    "chinese": "日落时天空变成金色。"
                  }
                ],
                "entryId": "sample_spelling_special_old_golden"
              },
              {
                "text": "bold",
                "explains": "adj. 大胆的；冒失的",
                "phonetic": "/bəʊld/",
                "freq": 4922,
                "examples": [
                  {
                    "english": "It was a bold decision.",
                    "chinese": "这是一个大胆的决定。"
                  }
                ],
                "entryId": "sample_spelling_special_old_bold"
              },
              {
                "text": "household",
                "explains": "n. 家庭，户；家务",
                "phonetic": "/'haʊshəʊld/",
                "freq": 5678,
                "examples": [
                  {
                    "english": "The household shares the chores.",
                    "chinese": "全家人分担家务。"
                  }
                ],
                "entryId": "sample_spelling_special_old_household"
              },
              {
                "text": "fold",
                "explains": "v. 折叠；合拢；n. 褶",
                "phonetic": "/fəʊld/",
                "freq": 6020,
                "examples": [
                  {
                    "english": "Please fold the paper in half.",
                    "chinese": "请把纸对折。"
                  }
                ],
                "entryId": "sample_spelling_special_old_fold"
              }
            ]
          },
          {
            "keyType": "letters",
            "keyValue": "kn",
            "keyDescription": "🔪 knife / 🚪 knock / 🦵 knee",
            "note": "kn 在词首时 k 不发音，源自古英语 cn-：knife、knee、know。",
            "words": [
              {
                "text": "know",
                "explains": "v. 知道；认识；通晓",
                "phonetic": "/nəʊ/",
                "freq": 33,
                "examples": [
                  {
                    "english": "I know the answer.",
                    "chinese": "我知道答案。"
                  }
                ],
                "entryId": "sample_spelling_special_kn_know"
              },
              {
                "text": "knock",
                "explains": "v. 敲，击，打；n. 敲，击，打",
                "phonetic": "/nɒk/",
                "freq": 1119,
                "examples": [
                  {
                    "english": "Someone knocked on the door.",
                    "chinese": "有人敲门。"
                  }
                ],
                "entryId": "sample_spelling_special_kn_knock"
              },
              {
                "text": "knife",
                "explains": "n. 小刀，刀，餐刀",
                "phonetic": "/naɪf/",
                "freq": 1399,
                "examples": [
                  {
                    "english": "Be careful with the knife.",
                    "chinese": "小心刀。"
                  }
                ],
                "entryId": "sample_spelling_special_kn_knife"
              },
              {
                "text": "knowledge",
                "explains": "n. 知识，学识；知道",
                "phonetic": "/'nɒlɪdʒ/",
                "freq": 2027,
                "examples": [
                  {
                    "english": "Knowledge is power.",
                    "chinese": "知识就是力量。"
                  }
                ],
                "entryId": "sample_spelling_special_kn_knowledge"
              },
              {
                "text": "unknown",
                "explains": "adj. 不知道的；未知的",
                "phonetic": "/ʌn'nəʊn/",
                "freq": 2859,
                "examples": [
                  {
                    "english": "The cause is still unknown.",
                    "chinese": "原因仍然未知。"
                  }
                ],
                "entryId": "sample_spelling_special_kn_unknown"
              },
              {
                "text": "knee",
                "explains": "n. 膝，膝盖，膝关节",
                "phonetic": "/niː/",
                "freq": 3759,
                "examples": [
                  {
                    "english": "He hurt his knee.",
                    "chinese": "他伤了膝盖。"
                  }
                ],
                "entryId": "sample_spelling_special_kn_knee"
              },
              {
                "text": "kneel",
                "explains": "v. 跪，跪下，跪着",
                "phonetic": "/niːl/",
                "freq": 7195,
                "examples": [
                  {
                    "english": "She knelt down to tie her shoe.",
                    "chinese": "她跪下来系鞋带。"
                  }
                ],
                "entryId": "sample_spelling_special_kn_kneel"
              },
              {
                "text": "knot",
                "explains": "n. （绳的）结；（树的）节",
                "phonetic": "/nɒt/",
                "freq": 7767,
                "examples": [
                  {
                    "english": "He tied a tight knot.",
                    "chinese": "他打了一个紧结。"
                  }
                ],
                "entryId": "sample_spelling_special_kn_knot"
              }
            ]
          },
          {
            "keyType": "letters",
            "keyValue": "wr",
            "keyDescription": "⌚ wrist / 🎁 wrap / ✍️ write",
            "note": "wr 在词首时 w 不发音，源自古英语 wr-：write、wrist、wrong。",
            "words": [
              {
                "text": "wrong",
                "explains": "adv. 错误地；邪恶地，不正当地；n. 坏事；不公正；adj. 错误的；失常的；不适当的；v. 委屈；无理地对待；诽谤",
                "phonetic": "/rɒŋ/",
                "freq": 227,
                "examples": [
                  {
                    "english": "You took the wrong road.",
                    "chinese": "你走错路了。"
                  }
                ],
                "entryId": "sample_spelling_special_wr_wrong"
              },
              {
                "text": "write",
                "explains": "v. 写，写字；写作，作曲；写信",
                "phonetic": "/raɪt/",
                "freq": 645,
                "examples": [
                  {
                    "english": "Please write your name here.",
                    "chinese": "请在这里写下你的名字。"
                  }
                ],
                "entryId": "sample_spelling_special_wr_write"
              },
              {
                "text": "writing",
                "explains": "n. 书写；作品；著作；[法] 笔迹；v. 书写（write的ing形式）",
                "phonetic": "/'raɪtɪŋ/",
                "freq": 1255,
                "examples": [
                  {
                    "english": "Her writing is clear and simple.",
                    "chinese": "她的文字清楚简洁。"
                  }
                ],
                "entryId": "sample_spelling_special_wr_writing"
              },
              {
                "text": "writer",
                "explains": "n. 作家；作者",
                "phonetic": "/'raɪtə/",
                "freq": 2549,
                "examples": [
                  {
                    "english": "The writer published a new book.",
                    "chinese": "这位作家出版了一本新书。"
                  }
                ],
                "entryId": "sample_spelling_special_wr_writer"
              },
              {
                "text": "wrap",
                "explains": "v. 裹，包，捆；n. 披肩",
                "phonetic": "/ræp/",
                "freq": 3309,
                "examples": [
                  {
                    "english": "Please wrap the gift.",
                    "chinese": "请把礼物包起来。"
                  }
                ],
                "entryId": "sample_spelling_special_wr_wrap"
              },
              {
                "text": "wreck",
                "explains": "n. 沉船，失事船；v. 破坏",
                "phonetic": "/rek/",
                "freq": 4535,
                "examples": [
                  {
                    "english": "The storm wrecked the old boat.",
                    "chinese": "风暴毁坏了旧船。"
                  }
                ],
                "entryId": "sample_spelling_special_wr_wreck"
              },
              {
                "text": "wrist",
                "explains": "n. 腕，腕关节",
                "phonetic": "/rɪst/",
                "freq": 5240,
                "examples": [
                  {
                    "english": "He wears a watch on his wrist.",
                    "chinese": "他手腕上戴着手表。"
                  }
                ],
                "entryId": "sample_spelling_special_wr_wrist"
              },
              {
                "text": "wrestle",
                "explains": "n. 摔交；斗争，搏斗",
                "phonetic": "/'res(ə)l/",
                "freq": 11317,
                "examples": [
                  {
                    "english": "The two boys wrestled on the grass.",
                    "chinese": "两个男孩在草地上摔跤。"
                  }
                ],
                "entryId": "sample_spelling_special_wr_wrestle"
              }
            ]
          },
          {
            "keyType": "letters",
            "keyValue": "mb",
            "keyDescription": "🧗 climb / 🧨 bomb / 🐑 lamb",
            "note": "词尾 mb 的 b 不发音：climb、bomb、lamb；但 member、number 中的 b 要读。",
            "words": [
              {
                "text": "bomb",
                "explains": "n. 炸弹；v. 轰炸",
                "phonetic": "/bɒm/",
                "freq": 1325,
                "examples": [
                  {
                    "english": "The bomb was defused.",
                    "chinese": "炸弹被拆除了。"
                  }
                ],
                "entryId": "sample_spelling_special_mb_bomb"
              },
              {
                "text": "dumb",
                "explains": "adj. 哑的；无言的",
                "phonetic": "/dʌm/",
                "freq": 1659,
                "examples": [
                  {
                    "english": "He was struck dumb by the news.",
                    "chinese": "他被这个消息惊呆了。"
                  }
                ],
                "entryId": "sample_spelling_special_mb_dumb"
              },
              {
                "text": "climb",
                "explains": "v. 攀登，爬",
                "phonetic": "/klaɪm/",
                "freq": 2578,
                "examples": [
                  {
                    "english": "They climbed the mountain.",
                    "chinese": "他们爬上了山。"
                  }
                ],
                "entryId": "sample_spelling_special_mb_climb"
              },
              {
                "text": "lamb",
                "explains": "n. 羔羊，小羊；羔羊肉",
                "phonetic": "/læm/",
                "freq": 4102,
                "examples": [
                  {
                    "english": "The lamb stayed close to its mother.",
                    "chinese": "小羊紧跟着母亲。"
                  }
                ],
                "entryId": "sample_spelling_special_mb_lamb"
              },
              {
                "text": "tomb",
                "explains": "n. 坟墓；死亡；vt. 埋葬",
                "phonetic": "/tuːm/",
                "freq": 5139,
                "examples": [
                  {
                    "english": "The tomb is very old.",
                    "chinese": "这座墓很古老。"
                  }
                ],
                "entryId": "sample_spelling_special_mb_tomb"
              },
              {
                "text": "thumb",
                "explains": "v. 翻阅；以拇指拨弄；作搭车手势；笨拙地摆弄；n. 拇指",
                "phonetic": "/θʌm/",
                "freq": 5262,
                "examples": [
                  {
                    "english": "He hurt his thumb.",
                    "chinese": "他伤了大拇指。"
                  }
                ],
                "entryId": "sample_spelling_special_mb_thumb"
              },
              {
                "text": "comb",
                "explains": "n. 梳子；v. 梳理",
                "phonetic": "/kəʊm/",
                "freq": 7723,
                "examples": [
                  {
                    "english": "She combed her hair.",
                    "chinese": "她梳了头发。"
                  }
                ],
                "entryId": "sample_spelling_special_mb_comb"
              },
              {
                "text": "plumber",
                "explains": "n. 水管工；堵漏人员",
                "phonetic": "/'plʌmə/",
                "freq": 8485,
                "examples": [
                  {
                    "english": "The plumber fixed the pipe.",
                    "chinese": "水管工修好了管道。"
                  }
                ],
                "entryId": "sample_spelling_special_mb_plumber"
              }
            ]
          },
          {
            "keyType": "letters",
            "keyValue": "tch",
            "keyDescription": "🍳 kitchen / 🧤 catch / 🔘 switch",
            "note": "tch 读 /tʃ/，常出现在短元音后：catch、watch、kitchen。",
            "words": [
              {
                "text": "watch",
                "explains": "v. 观察；注视；看守；警戒；n. 手表；监视；守护；值班人",
                "phonetic": "/wɒtʃ/",
                "freq": 365,
                "examples": [
                  {
                    "english": "We watched a film last night.",
                    "chinese": "我们昨晚看了一部电影。"
                  }
                ],
                "entryId": "sample_spelling_special_tch_watch"
              },
              {
                "text": "catch",
                "explains": "v. 捉住；赶上；领会",
                "phonetic": "/kætʃ/",
                "freq": 636,
                "examples": [
                  {
                    "english": "Try to catch the ball.",
                    "chinese": "试着接住球。"
                  }
                ],
                "entryId": "sample_spelling_special_tch_catch"
              },
              {
                "text": "kitchen",
                "explains": "n. 厨房，灶间",
                "phonetic": "/'kɪtʃɪn; -tʃ(ə)n/",
                "freq": 1127,
                "examples": [
                  {
                    "english": "The kitchen smells wonderful.",
                    "chinese": "厨房里香气扑鼻。"
                  }
                ],
                "entryId": "sample_spelling_special_tch_kitchen"
              },
              {
                "text": "match",
                "explains": "n. 比赛，竞赛；对手",
                "phonetic": "/mætʃ/",
                "freq": 1143,
                "examples": [
                  {
                    "english": "They won the match.",
                    "chinese": "他们赢了比赛。"
                  }
                ],
                "entryId": "sample_spelling_special_tch_match"
              },
              {
                "text": "switch",
                "explains": "n. 开关；转换；v. 转换",
                "phonetic": "/swɪtʃ/",
                "freq": 2077,
                "examples": [
                  {
                    "english": "Please switch off the light.",
                    "chinese": "请关灯。"
                  }
                ],
                "entryId": "sample_spelling_special_tch_switch"
              },
              {
                "text": "scratch",
                "explains": "v. 搔；抓；n. 搔；抓",
                "phonetic": "/skrætʃ/",
                "freq": 3107,
                "examples": [
                  {
                    "english": "The cat scratched the sofa.",
                    "chinese": "猫抓坏了沙发。"
                  }
                ],
                "entryId": "sample_spelling_special_tch_scratch"
              },
              {
                "text": "fetch",
                "explains": "v. 拿来；请来，接去",
                "phonetic": "/fetʃ/",
                "freq": 3280,
                "examples": [
                  {
                    "english": "The dog fetched the ball.",
                    "chinese": "狗把球叼了回来。"
                  }
                ],
                "entryId": "sample_spelling_special_tch_fetch"
              },
              {
                "text": "patch",
                "explains": "n. 补丁；〔与周围部分不同的〕斑，小块；v. 修补，缝补",
                "phonetic": "/pætʃ/",
                "freq": 4127,
                "examples": [
                  {
                    "english": "He sewed a patch on his coat.",
                    "chinese": "他在外套上缝了一块补丁。"
                  }
                ],
                "entryId": "sample_spelling_special_tch_patch"
              }
            ]
          },
          {
            "keyType": "letters",
            "keyValue": "dge",
            "keyDescription": "🌉 bridge / 🧊 fridge / ⚖️ judge",
            "note": "dge 读 /dʒ/，常出现在短元音后：bridge、judge、fridge。",
            "words": [
              {
                "text": "judge",
                "explains": "n. 法官；裁判员",
                "phonetic": "/dʒʌdʒ/",
                "freq": 981,
                "examples": [
                  {
                    "english": "The judge listened carefully.",
                    "chinese": "法官仔细倾听。"
                  }
                ],
                "entryId": "sample_spelling_special_dge_judge"
              },
              {
                "text": "bridge",
                "explains": "n. 桥，桥梁；桥牌",
                "phonetic": "/brɪdʒ/",
                "freq": 1521,
                "examples": [
                  {
                    "english": "The bridge crosses the river.",
                    "chinese": "桥横跨河流。"
                  }
                ],
                "entryId": "sample_spelling_special_dge_bridge"
              },
              {
                "text": "knowledge",
                "explains": "n. 知识，学识；知道",
                "phonetic": "/'nɒlɪdʒ/",
                "freq": 2027,
                "examples": [
                  {
                    "english": "Knowledge is power.",
                    "chinese": "知识就是力量。"
                  }
                ],
                "entryId": "sample_spelling_special_dge_knowledge"
              },
              {
                "text": "edge",
                "explains": "n. 边缘，边；刀口",
                "phonetic": "/edʒ/",
                "freq": 2277,
                "examples": [
                  {
                    "english": "Do not stand near the edge.",
                    "chinese": "不要站在边缘附近。"
                  }
                ],
                "entryId": "sample_spelling_special_dge_edge"
              },
              {
                "text": "fridge",
                "explains": "n. 电冰箱",
                "phonetic": "/frɪdʒ/",
                "freq": 4034,
                "examples": [
                  {
                    "english": "The milk is in the fridge.",
                    "chinese": "牛奶在冰箱里。"
                  }
                ],
                "entryId": "sample_spelling_special_dge_fridge"
              },
              {
                "text": "budget",
                "explains": "n. 预算；〔政府的〕",
                "phonetic": "/'bʌdʒɪt/",
                "freq": 4095,
                "examples": [
                  {
                    "english": "The project is over budget.",
                    "chinese": "项目超出预算。"
                  }
                ],
                "entryId": "sample_spelling_special_dge_budget"
              },
              {
                "text": "lodge",
                "explains": "v. 暂住，借宿，投宿",
                "phonetic": "/lɒdʒ/",
                "freq": 6134,
                "examples": [
                  {
                    "english": "They stayed at a small lodge.",
                    "chinese": "他们住在一家小旅馆。"
                  }
                ],
                "entryId": "sample_spelling_special_dge_lodge"
              },
              {
                "text": "ridge",
                "explains": "n. 岭，山脉；脊；垄",
                "phonetic": "/rɪdʒ/",
                "freq": 6667,
                "examples": [
                  {
                    "english": "We walked along the ridge.",
                    "chinese": "我们沿着山脊走。"
                  }
                ],
                "entryId": "sample_spelling_special_dge_ridge"
              }
            ]
          }
        ]
      }
    ]
  },
  {
    "name": "场景名词",
    "desc": "按身体、日常物体和酒店场景组织常用名词",
    "chapters": [
      {
        "name": "身体",
        "pages": [
          {
            "keyType": "text",
            "keyValue": "身体",
            "keyDescription": "身体部位名词",
            "note": "身体部位词适合做“图词联动”：边指部位边说出单词，比孤立背释义更容易记住。",
            "words": [
              {
                "text": "head",
                "explains": "n. 头；上端；v. 率领",
                "phonetic": "/hed/",
                "freq": 290,
                "examples": [
                  {
                    "english": "My head hurts.",
                    "chinese": "我头疼。"
                  }
                ],
                "entryId": "sample_nouns_body_text_1_head"
              },
              {
                "text": "hand",
                "explains": "n. 手；指针",
                "phonetic": "/hænd/",
                "freq": 367,
                "examples": [
                  {
                    "english": "Raise your hand if you know.",
                    "chinese": "知道就举手。"
                  }
                ],
                "entryId": "sample_nouns_body_text_1_hand"
              },
              {
                "text": "arm",
                "explains": "n. 臂；臂状物；武器",
                "phonetic": "/ɑːm/",
                "freq": 1234,
                "examples": [
                  {
                    "english": "He broke his arm.",
                    "chinese": "他摔断了胳膊。"
                  }
                ],
                "entryId": "sample_nouns_body_text_1_arm"
              },
              {
                "text": "leg",
                "explains": "n. 腿，腿部",
                "phonetic": "/leg/",
                "freq": 1271,
                "examples": [
                  {
                    "english": "She hurt her leg while running.",
                    "chinese": "她跑步时伤了腿。"
                  }
                ],
                "entryId": "sample_nouns_body_text_1_leg"
              },
              {
                "text": "foot",
                "explains": "n. 脚；最下部；英尺",
                "phonetic": "/fʊt/",
                "freq": 1157,
                "examples": [
                  {
                    "english": "My foot is asleep.",
                    "chinese": "我的脚麻了。"
                  }
                ],
                "entryId": "sample_nouns_body_text_1_foot"
              },
              {
                "text": "eye",
                "explains": "n. 眼睛；眼力",
                "phonetic": "/aɪ/",
                "freq": 711,
                "examples": [
                  {
                    "english": "She has a sharp eye.",
                    "chinese": "她眼光敏锐。"
                  }
                ],
                "entryId": "sample_nouns_body_text_1_eye"
              },
              {
                "text": "ear",
                "explains": "n. 耳朵；听力，听觉",
                "phonetic": "/ɪə/",
                "freq": 2235,
                "examples": [
                  {
                    "english": "He whispered in my ear.",
                    "chinese": "他在我耳边低语。"
                  }
                ],
                "entryId": "sample_nouns_body_text_1_ear"
              },
              {
                "text": "nose",
                "explains": "n. 鼻子",
                "phonetic": "/nəʊz/",
                "freq": 1305,
                "examples": [
                  {
                    "english": "The dog has a good nose.",
                    "chinese": "狗的鼻子很灵。"
                  }
                ],
                "entryId": "sample_nouns_body_text_1_nose"
              }
            ]
          }
        ]
      },
      {
        "name": "日常物品",
        "pages": [
          {
            "keyType": "text",
            "keyValue": "日常物品",
            "keyDescription": "常见日常物品名词",
            "note": "把物品放在眼前，看到就说出英文；同场景的词一起记，比按字母顺序背更自然。",
            "words": [
              {
                "text": "book",
                "explains": "n. 书，书籍；v. 预定",
                "phonetic": "/bʊk/",
                "freq": 572,
                "examples": [
                  {
                    "english": "I am reading a good book.",
                    "chinese": "我在读一本好书。"
                  }
                ],
                "entryId": "sample_nouns_objects_text_1_book"
              },
              {
                "text": "pen",
                "explains": "n. 钢笔，自来水笔",
                "phonetic": "/pen/",
                "freq": 2573,
                "examples": [
                  {
                    "english": "May I borrow your pen?",
                    "chinese": "我可以借你的笔吗？"
                  }
                ],
                "entryId": "sample_nouns_objects_text_1_pen"
              },
              {
                "text": "pencil",
                "explains": "n. 铅笔",
                "phonetic": "/'pens(ə)l; -sɪl/",
                "freq": 5821,
                "examples": [
                  {
                    "english": "Write with a pencil.",
                    "chinese": "用铅笔写。"
                  }
                ],
                "entryId": "sample_nouns_objects_text_1_pencil"
              },
              {
                "text": "chair",
                "explains": "n. 椅子；主席",
                "phonetic": "/tʃeə/",
                "freq": 1590,
                "examples": [
                  {
                    "english": "Please sit on this chair.",
                    "chinese": "请坐在这把椅子上。"
                  }
                ],
                "entryId": "sample_nouns_objects_text_1_chair"
              },
              {
                "text": "clock",
                "explains": "n. 钟，仪表",
                "phonetic": "/klɒk/",
                "freq": 1941,
                "examples": [
                  {
                    "english": "The clock on the wall is slow.",
                    "chinese": "墙上的钟慢了。"
                  }
                ],
                "entryId": "sample_nouns_objects_text_1_clock"
              },
              {
                "text": "lamp",
                "explains": "n. 灯",
                "phonetic": "/læmp/",
                "freq": 4645,
                "examples": [
                  {
                    "english": "The lamp is on the desk.",
                    "chinese": "台灯在桌上。"
                  }
                ],
                "entryId": "sample_nouns_objects_text_1_lamp"
              },
              {
                "text": "bottle",
                "explains": "n. 瓶，酒瓶；一瓶",
                "phonetic": "/'bɒt(ə)l/",
                "freq": 1330,
                "examples": [
                  {
                    "english": "Please fill the bottle with water.",
                    "chinese": "请把瓶子装满水。"
                  }
                ],
                "entryId": "sample_nouns_objects_text_1_bottle"
              },
              {
                "text": "cup",
                "explains": "n. 杯子；（一）杯；奖杯",
                "phonetic": "/kʌp/",
                "freq": 1438,
                "examples": [
                  {
                    "english": "She drank a cup of tea.",
                    "chinese": "她喝了一杯茶。"
                  }
                ],
                "entryId": "sample_nouns_objects_text_1_cup"
              }
            ]
          }
        ]
      },
      {
        "name": "酒店",
        "pages": [
          {
            "keyType": "text",
            "keyValue": "酒店",
            "keyDescription": "酒店入住与服务场景名词",
            "note": "按入住流程串起来：luggage → reception → key → bed → towel → bill → tip。",
            "words": [
              {
                "text": "hotel",
                "explains": "n. 旅馆",
                "phonetic": "/həʊ'tel; əʊ-/",
                "freq": 792,
                "examples": [
                  {
                    "english": "We stayed at a small hotel.",
                    "chinese": "我们住在一家小旅馆。"
                  }
                ],
                "entryId": "sample_nouns_hotel_text_1_hotel"
              },
              {
                "text": "luggage",
                "explains": "n. 行李；皮箱，皮包",
                "phonetic": "/'lʌgɪdʒ/",
                "freq": 4518,
                "examples": [
                  {
                    "english": "Our luggage is in the room.",
                    "chinese": "我们的行李在房间里。"
                  }
                ],
                "entryId": "sample_nouns_hotel_text_1_luggage"
              },
              {
                "text": "bed",
                "explains": "n. 床，床位；圃；河床",
                "phonetic": "/bed/",
                "freq": 524,
                "examples": [
                  {
                    "english": "The bed is soft and warm.",
                    "chinese": "床又软又暖。"
                  }
                ],
                "entryId": "sample_nouns_hotel_text_1_bed"
              },
              {
                "text": "key",
                "explains": "n. 钥匙；键；答案",
                "phonetic": "/kiː/",
                "freq": 883,
                "examples": [
                  {
                    "english": "I lost my room key.",
                    "chinese": "我丢了房间钥匙。"
                  }
                ],
                "entryId": "sample_nouns_hotel_text_1_key"
              },
              {
                "text": "reception",
                "explains": "adj. 接待；招待会",
                "phonetic": "/rɪ'sepʃ(ə)n/",
                "freq": 4032,
                "examples": [
                  {
                    "english": "Please ask at reception.",
                    "chinese": "请到前台询问。"
                  }
                ],
                "entryId": "sample_nouns_hotel_text_1_reception"
              },
              {
                "text": "bill",
                "explains": "n. 账单；票据；招贴",
                "phonetic": "/bɪl/",
                "freq": 835,
                "examples": [
                  {
                    "english": "The bill is on the table.",
                    "chinese": "账单在桌上。"
                  }
                ],
                "entryId": "sample_nouns_hotel_text_1_bill"
              },
              {
                "text": "towel",
                "explains": "n. 毛巾，手巾",
                "phonetic": "/'taʊəl/",
                "freq": 4297,
                "examples": [
                  {
                    "english": "The towel is in the bathroom.",
                    "chinese": "毛巾在浴室里。"
                  }
                ],
                "entryId": "sample_nouns_hotel_text_1_towel"
              },
              {
                "text": "tip",
                "explains": "v. 轻击；给小费",
                "phonetic": "/tɪp/",
                "freq": 2297,
                "examples": [
                  {
                    "english": "He left a tip for the waiter.",
                    "chinese": "他给服务员留了小费。"
                  }
                ],
                "entryId": "sample_nouns_hotel_text_1_tip"
              }
            ]
          }
        ]
      }
    ]
  },
  {
    "name": "固定句式",
    "desc": "按疑问句开头归类：Are you / Do you / Who / When / How much 等结构各成一页，集中练习可替换的固定句框",
    "chapters": [
      {
        "name": "确认与状态",
        "pages": [
          {
            "keyType": "text",
            "keyValue": "Are you",
            "keyDescription": "确认对方状态：你…吗？",
            "note": "Are you + 形容词/名词/动词-ing：Are you OK? / Are you ready? / Are you coming? 用来确认状态、准备情况或正在做的事。",
            "words": [
              {
                "text": "Are you OK?",
                "explains": "你还好吗？",
                "freq": 1,
                "entryId": "sample_patterns_confirm_are_you_are_you_ok"
              },
              {
                "text": "Are you ready?",
                "explains": "你准备好了吗？",
                "freq": 2,
                "entryId": "sample_patterns_confirm_are_you_are_you_ready"
              },
              {
                "text": "Are you sure?",
                "explains": "你确定吗？",
                "freq": 3,
                "entryId": "sample_patterns_confirm_are_you_are_you_sure"
              },
              {
                "text": "Are you free tonight?",
                "explains": "你今晚有空吗？",
                "freq": 4,
                "entryId": "sample_patterns_confirm_are_you_are_you_free_tonight"
              },
              {
                "text": "Are you serious?",
                "explains": "你是认真的吗？",
                "freq": 5,
                "entryId": "sample_patterns_confirm_are_you_are_you_serious"
              },
              {
                "text": "Are you coming with us?",
                "explains": "你要和我们一起去吗？",
                "freq": 6,
                "entryId": "sample_patterns_confirm_are_you_are_you_coming_with_us"
              }
            ]
          },
          {
            "keyType": "text",
            "keyValue": "Do you",
            "keyDescription": "询问习惯、状态或事实：你…吗？",
            "note": "Do you + 动词原形：Do you know him? / Do you like coffee? 询问习惯、喜好或一般事实。",
            "words": [
              {
                "text": "Do you know him?",
                "explains": "你认识他吗？",
                "freq": 1,
                "entryId": "sample_patterns_confirm_do_you_do_you_know_him"
              },
              {
                "text": "Do you like coffee?",
                "explains": "你喜欢咖啡吗？",
                "freq": 2,
                "entryId": "sample_patterns_confirm_do_you_do_you_like_coffee"
              },
              {
                "text": "Do you have a minute?",
                "explains": "你有空吗？",
                "freq": 3,
                "entryId": "sample_patterns_confirm_do_you_do_you_have_a_minute"
              },
              {
                "text": "Do you need any help?",
                "explains": "你需要帮忙吗？",
                "freq": 4,
                "entryId": "sample_patterns_confirm_do_you_do_you_need_any_help"
              },
              {
                "text": "Do you understand?",
                "explains": "你明白吗？",
                "freq": 5,
                "entryId": "sample_patterns_confirm_do_you_do_you_understand"
              },
              {
                "text": "Do you mean it?",
                "explains": "你是认真的吗？",
                "freq": 6,
                "entryId": "sample_patterns_confirm_do_you_do_you_mean_it"
              }
            ]
          },
          {
            "keyType": "text",
            "keyValue": "Can you",
            "keyDescription": "询问能力或请求帮忙：你能…吗？",
            "note": "Can you + 动词原形：Can you help me? / Can you hear me? 既可问能力，也可用于日常请求。",
            "words": [
              {
                "text": "Can you help me?",
                "explains": "你能帮我吗？",
                "freq": 1,
                "entryId": "sample_patterns_confirm_can_you_can_you_help_me"
              },
              {
                "text": "Can you hear me?",
                "explains": "你能听见我说话吗？",
                "freq": 2,
                "entryId": "sample_patterns_confirm_can_you_can_you_hear_me"
              },
              {
                "text": "Can you repeat that?",
                "explains": "你能再说一遍吗？",
                "freq": 3,
                "entryId": "sample_patterns_confirm_can_you_can_you_repeat_that"
              },
              {
                "text": "Can you come earlier?",
                "explains": "你能早点来吗？",
                "freq": 4,
                "entryId": "sample_patterns_confirm_can_you_can_you_come_earlier"
              },
              {
                "text": "Can you wait a moment?",
                "explains": "你能等一下吗？",
                "freq": 5,
                "entryId": "sample_patterns_confirm_can_you_can_you_wait_a_moment"
              },
              {
                "text": "Can you show me the way?",
                "explains": "你能给我指路吗？",
                "freq": 6,
                "entryId": "sample_patterns_confirm_can_you_can_you_show_me_the_way"
              }
            ]
          }
        ]
      },
      {
        "name": "常用疑问词",
        "pages": [
          {
            "keyType": "text",
            "keyValue": "Who",
            "keyDescription": "询问人：谁…？",
            "note": "Who + be/助动词 + 主语：Who is that? / Who called me? 用来询问身份、对象或动作的执行者。",
            "words": [
              {
                "text": "Who is that?",
                "explains": "那是谁？",
                "freq": 1,
                "entryId": "sample_patterns_question_words_who_who_is_that"
              },
              {
                "text": "Who are you waiting for?",
                "explains": "你在等谁？",
                "freq": 2,
                "entryId": "sample_patterns_question_words_who_who_are_you_waiting_for"
              },
              {
                "text": "Who called me?",
                "explains": "谁给我打电话了？",
                "freq": 3,
                "entryId": "sample_patterns_question_words_who_who_called_me"
              },
              {
                "text": "Who knows the answer?",
                "explains": "谁知道答案？",
                "freq": 4,
                "entryId": "sample_patterns_question_words_who_who_knows_the_answer"
              },
              {
                "text": "Who is in charge?",
                "explains": "谁负责？",
                "freq": 5,
                "entryId": "sample_patterns_question_words_who_who_is_in_charge"
              }
            ]
          },
          {
            "keyType": "text",
            "keyValue": "When",
            "keyDescription": "询问时间：什么时候…？",
            "note": "When + be/助动词 + 主语：When does it start? / When will you be back? 用来询问时间点或时间安排。",
            "words": [
              {
                "text": "When does it start?",
                "explains": "什么时候开始？",
                "freq": 1,
                "entryId": "sample_patterns_question_words_when_when_does_it_start"
              },
              {
                "text": "When will you be back?",
                "explains": "你什么时候回来？",
                "freq": 2,
                "entryId": "sample_patterns_question_words_when_when_will_you_be_back"
              },
              {
                "text": "When did you get here?",
                "explains": "你什么时候到的？",
                "freq": 3,
                "entryId": "sample_patterns_question_words_when_when_did_you_get_here"
              },
              {
                "text": "When is the meeting?",
                "explains": "会议是什么时候？",
                "freq": 4,
                "entryId": "sample_patterns_question_words_when_when_is_the_meeting"
              },
              {
                "text": "When can we talk?",
                "explains": "我们什么时候能谈谈？",
                "freq": 5,
                "entryId": "sample_patterns_question_words_when_when_can_we_talk"
              }
            ]
          },
          {
            "keyType": "text",
            "keyValue": "How much",
            "keyDescription": "询问价格或不可数数量：多少钱 / 多少…？",
            "note": "How much + be/助动词 + 主语：How much is this? / How much time do we have? 可问价格，也可问不可数名词的数量。",
            "words": [
              {
                "text": "How much is this?",
                "explains": "这个多少钱？",
                "freq": 1,
                "entryId": "sample_patterns_question_words_how_much_how_much_is_this"
              },
              {
                "text": "How much are these?",
                "explains": "这些多少钱？",
                "freq": 2,
                "entryId": "sample_patterns_question_words_how_much_how_much_are_these"
              },
              {
                "text": "How much does it cost?",
                "explains": "它要多少钱？",
                "freq": 3,
                "entryId": "sample_patterns_question_words_how_much_how_much_does_it_cost"
              },
              {
                "text": "How much do I owe you?",
                "explains": "我欠你多少钱？",
                "freq": 4,
                "entryId": "sample_patterns_question_words_how_much_how_much_do_i_owe_you"
              },
              {
                "text": "How much time do we have?",
                "explains": "我们有多少时间？",
                "freq": 5,
                "entryId": "sample_patterns_question_words_how_much_how_much_time_do_we_have"
              }
            ]
          },
          {
            "keyType": "text",
            "keyValue": "How many",
            "keyDescription": "询问可数数量：多少个…？",
            "note": "How many + 可数名词复数 + 助动词：How many people came? / How many do you need? 用来询问可数数量。",
            "words": [
              {
                "text": "How many do we need?",
                "explains": "我们需要多少个？",
                "freq": 1,
                "entryId": "sample_patterns_question_words_how_many_how_many_do_we_need"
              },
              {
                "text": "How many are there?",
                "explains": "那里有多少个？",
                "freq": 2,
                "entryId": "sample_patterns_question_words_how_many_how_many_are_there"
              },
              {
                "text": "How many people came?",
                "explains": "来了多少人？",
                "freq": 3,
                "entryId": "sample_patterns_question_words_how_many_how_many_people_came"
              },
              {
                "text": "How many do you want?",
                "explains": "你想要多少个？",
                "freq": 4,
                "entryId": "sample_patterns_question_words_how_many_how_many_do_you_want"
              }
            ]
          },
          {
            "keyType": "text",
            "keyValue": "Where",
            "keyDescription": "询问地点：哪里…？",
            "note": "Where + be/助动词 + 主语：Where is the station? / Where do you work? 用来询问位置、来源或地点。",
            "words": [
              {
                "text": "Where is the station?",
                "explains": "车站在哪里？",
                "freq": 1,
                "entryId": "sample_patterns_question_words_where_where_is_the_station"
              },
              {
                "text": "Where are you from?",
                "explains": "你来自哪里？",
                "freq": 2,
                "entryId": "sample_patterns_question_words_where_where_are_you_from"
              },
              {
                "text": "Where do you work?",
                "explains": "你在哪里工作？",
                "freq": 3,
                "entryId": "sample_patterns_question_words_where_where_do_you_work"
              },
              {
                "text": "Where did you put it?",
                "explains": "你把它放哪里了？",
                "freq": 4,
                "entryId": "sample_patterns_question_words_where_where_did_you_put_it"
              },
              {
                "text": "Where can I find a taxi?",
                "explains": "我在哪里能打到车？",
                "freq": 5,
                "entryId": "sample_patterns_question_words_where_where_can_i_find_a_taxi"
              }
            ]
          },
          {
            "keyType": "text",
            "keyValue": "What",
            "keyDescription": "询问内容或情况：什么…？",
            "note": "What + be/助动词 + 主语：What is your name? / What happened? 用来询问事物、内容或发生的情况。",
            "words": [
              {
                "text": "What is your name?",
                "explains": "你叫什么名字？",
                "freq": 1,
                "entryId": "sample_patterns_question_words_what_what_is_your_name"
              },
              {
                "text": "What do you mean?",
                "explains": "你是什么意思？",
                "freq": 2,
                "entryId": "sample_patterns_question_words_what_what_do_you_mean"
              },
              {
                "text": "What time is it?",
                "explains": "现在几点了？",
                "freq": 3,
                "entryId": "sample_patterns_question_words_what_what_time_is_it"
              },
              {
                "text": "What happened?",
                "explains": "发生了什么？",
                "freq": 4,
                "entryId": "sample_patterns_question_words_what_what_happened"
              },
              {
                "text": "What about you?",
                "explains": "你呢？",
                "freq": 5,
                "entryId": "sample_patterns_question_words_what_what_about_you"
              }
            ]
          },
          {
            "keyType": "text",
            "keyValue": "Why",
            "keyDescription": "询问原因：为什么…？",
            "note": "Why + be/助动词 + 主语：Why are you late? / Why not? 用来询问原因；Why not 也常用于提出建议。",
            "words": [
              {
                "text": "Why are you late?",
                "explains": "你为什么迟到？",
                "freq": 1,
                "entryId": "sample_patterns_question_words_why_why_are_you_late"
              },
              {
                "text": "Why did you say that?",
                "explains": "你为什么那样说？",
                "freq": 2,
                "entryId": "sample_patterns_question_words_why_why_did_you_say_that"
              },
              {
                "text": "Why not?",
                "explains": "为什么不呢？",
                "freq": 3,
                "entryId": "sample_patterns_question_words_why_why_not"
              },
              {
                "text": "Why do you think so?",
                "explains": "你为什么这么想？",
                "freq": 4,
                "entryId": "sample_patterns_question_words_why_why_do_you_think_so"
              },
              {
                "text": "Why is it so important?",
                "explains": "为什么这如此重要？",
                "freq": 5,
                "entryId": "sample_patterns_question_words_why_why_is_it_so_important"
              }
            ]
          }
        ]
      },
      {
        "name": "礼貌请求",
        "pages": [
          {
            "keyType": "text",
            "keyValue": "Would you",
            "keyDescription": "礼貌请求或邀请：你愿意…吗？",
            "note": "Would you + 动词原形：Would you like some tea? / Would you help me? 比 Can you 更委婉，可用于邀请或请求。",
            "words": [
              {
                "text": "Would you like some tea?",
                "explains": "你想喝点茶吗？",
                "freq": 1,
                "entryId": "sample_patterns_requests_would_you_would_you_like_some_tea"
              },
              {
                "text": "Would you help me?",
                "explains": "你愿意帮我吗？",
                "freq": 2,
                "entryId": "sample_patterns_requests_would_you_would_you_help_me"
              },
              {
                "text": "Would you mind waiting?",
                "explains": "你介意等一下吗？",
                "freq": 3,
                "entryId": "sample_patterns_requests_would_you_would_you_mind_waiting"
              },
              {
                "text": "Would you come with me?",
                "explains": "你愿意和我一起去吗？",
                "freq": 4,
                "entryId": "sample_patterns_requests_would_you_would_you_come_with_me"
              },
              {
                "text": "Would you explain it?",
                "explains": "你能解释一下吗？",
                "freq": 5,
                "entryId": "sample_patterns_requests_would_you_would_you_explain_it"
              }
            ]
          },
          {
            "keyType": "text",
            "keyValue": "Could you",
            "keyDescription": "更客气的请求：你能…吗？",
            "note": "Could you + 动词原形：Could you say that again? 用 could 代替 can，语气更客气。",
            "words": [
              {
                "text": "Could you say that again?",
                "explains": "你能再说一遍吗？",
                "freq": 1,
                "entryId": "sample_patterns_requests_could_you_could_you_say_that_again"
              },
              {
                "text": "Could you send it to me?",
                "explains": "你能把它发给我吗？",
                "freq": 2,
                "entryId": "sample_patterns_requests_could_you_could_you_send_it_to_me"
              },
              {
                "text": "Could you speak more slowly?",
                "explains": "你能说慢一点吗？",
                "freq": 3,
                "entryId": "sample_patterns_requests_could_you_could_you_speak_more_slowly"
              },
              {
                "text": "Could you check this?",
                "explains": "你能检查一下这个吗？",
                "freq": 4,
                "entryId": "sample_patterns_requests_could_you_could_you_check_this"
              },
              {
                "text": "Could you give me a hand?",
                "explains": "你能帮我一把吗？",
                "freq": 5,
                "entryId": "sample_patterns_requests_could_you_could_you_give_me_a_hand"
              }
            ]
          },
          {
            "keyType": "text",
            "keyValue": "May I",
            "keyDescription": "礼貌征求许可：我可以…吗？",
            "note": "May I + 动词原形：May I come in? / May I ask a question? 用于正式或礼貌地征求许可。",
            "words": [
              {
                "text": "May I come in?",
                "explains": "我可以进来吗？",
                "freq": 1,
                "entryId": "sample_patterns_requests_may_i_may_i_come_in"
              },
              {
                "text": "May I ask a question?",
                "explains": "我可以问个问题吗？",
                "freq": 2,
                "entryId": "sample_patterns_requests_may_i_may_i_ask_a_question"
              },
              {
                "text": "May I use your phone?",
                "explains": "我可以用一下你的手机吗？",
                "freq": 3,
                "entryId": "sample_patterns_requests_may_i_may_i_use_your_phone"
              },
              {
                "text": "May I have the bill?",
                "explains": "可以给我账单吗？",
                "freq": 4,
                "entryId": "sample_patterns_requests_may_i_may_i_have_the_bill"
              },
              {
                "text": "May I sit here?",
                "explains": "我可以坐这里吗？",
                "freq": 5,
                "entryId": "sample_patterns_requests_may_i_may_i_sit_here"
              }
            ]
          }
        ]
      }
    ]
  },
 {
    "name": "场景词汇扩展册",
    "desc": "12 个高频生活主题：饮食、衣物、家居、出行、健康、天气、动植物、城市与方位，每页标准音标、词性释义与原创例句",
    "language": "en",
    "chapters": [
      {
        "name": "食物饮料",
        "pages": [
          {
            "keyType": "text",
            "keyValue": "食物饮料",
            "note": "点餐、描述口味与日常饮食时最常用的食物饮料词；注意 bread 不可数，noodle 常以复数出现。",
            "language": "en",
            "words": [
              {
                "text": "bread",
                "explains": "n. 面包",
                "phonetic": "/bred/",
                "examples": [
                  {
                    "english": "We had fresh bread for breakfast.",
                    "chinese": "早餐我们吃了新鲜面包。"
                  }
                ],
                "entryId": "sample_scene_ext_food_drink_food_drink_bread"
              },
              {
                "text": "noodle",
                "explains": "n. 面条",
                "phonetic": "/ˈnuːdl/",
                "examples": [
                  {
                    "english": "She cooked noodles with vegetables.",
                    "chinese": "她煮了蔬菜面。"
                  }
                ],
                "entryId": "sample_scene_ext_food_drink_food_drink_noodle"
              },
              {
                "text": "soup",
                "explains": "n. 汤",
                "phonetic": "/suːp/",
                "examples": [
                  {
                    "english": "The soup tastes a little salty.",
                    "chinese": "这汤有点咸。"
                  }
                ],
                "entryId": "sample_scene_ext_food_drink_food_drink_soup"
              },
              {
                "text": "salad",
                "explains": "n. 沙拉",
                "phonetic": "/ˈsæləd/",
                "examples": [
                  {
                    "english": "He ordered a salad before the main course.",
                    "chinese": "他在主菜前点了一份沙拉。"
                  }
                ],
                "entryId": "sample_scene_ext_food_drink_food_drink_salad"
              },
              {
                "text": "coffee",
                "explains": "n. 咖啡",
                "phonetic": "/ˈkɒfi/",
                "examples": [
                  {
                    "english": "I drink coffee every morning.",
                    "chinese": "我每天早上喝咖啡。"
                  }
                ],
                "entryId": "sample_scene_ext_food_drink_food_drink_coffee"
              },
              {
                "text": "tea",
                "explains": "n. 茶；茶叶",
                "phonetic": "/tiː/",
                "examples": [
                  {
                    "english": "Would you like a cup of tea?",
                    "chinese": "你想喝一杯茶吗？"
                  }
                ],
                "entryId": "sample_scene_ext_food_drink_food_drink_tea"
              },
              {
                "text": "juice",
                "explains": "n. 果汁",
                "phonetic": "/dʒuːs/",
                "examples": [
                  {
                    "english": "The children shared a bottle of orange juice.",
                    "chinese": "孩子们分享了一瓶橙汁。"
                  }
                ],
                "entryId": "sample_scene_ext_food_drink_food_drink_juice"
              },
              {
                "text": "milk",
                "explains": "n. 牛奶",
                "phonetic": "/mɪlk/",
                "examples": [
                  {
                    "english": "Please warm the milk before feeding the baby.",
                    "chinese": "喂宝宝之前请把牛奶温一下。"
                  }
                ],
                "entryId": "sample_scene_ext_food_drink_food_drink_milk"
              },
              {
                "text": "dessert",
                "explains": "n. 甜点",
                "phonetic": "/dɪˈzɜːt/",
                "examples": [
                  {
                    "english": "We ordered ice cream for dessert.",
                    "chinese": "我们点了冰激凌当甜点。"
                  }
                ],
                "entryId": "sample_scene_ext_food_drink_food_drink_dessert"
              },
              {
                "text": "rice",
                "explains": "n. 米饭；大米",
                "phonetic": "/raɪs/",
                "examples": [
                  {
                    "english": "We eat rice with vegetables.",
                    "chinese": "我们配着蔬菜吃米饭。"
                  }
                ],
                "entryId": "sample_scene_ext_food_drink_food_drink_rice"
              }
            ]
          }
        ]
      },
      {
        "name": "水果蔬菜",
        "pages": [
          {
            "keyType": "text",
            "keyValue": "水果蔬菜",
            "note": "市集买菜与描述果蔬外观口味时常用；注意 tomato、potato 的复数加 -es。",
            "language": "en",
            "words": [
              {
                "text": "apple",
                "explains": "n. 苹果",
                "phonetic": "/ˈæpl/",
                "examples": [
                  {
                    "english": "She bought an apple at the market.",
                    "chinese": "她在市场买了一个苹果。"
                  }
                ],
                "entryId": "sample_scene_ext_fruit_veg_fruit_veg_apple"
              },
              {
                "text": "banana",
                "explains": "n. 香蕉",
                "phonetic": "/bəˈnɑːnə/",
                "examples": [
                  {
                    "english": "A ripe banana is easy to peel.",
                    "chinese": "熟香蕉很容易剥皮。"
                  }
                ],
                "entryId": "sample_scene_ext_fruit_veg_fruit_veg_banana"
              },
              {
                "text": "orange",
                "explains": "n. 橙子",
                "phonetic": "/ˈɒrɪndʒ/",
                "examples": [
                  {
                    "english": "The orange is sweet and juicy.",
                    "chinese": "这个橙子又甜又多汁。"
                  }
                ],
                "entryId": "sample_scene_ext_fruit_veg_fruit_veg_orange"
              },
              {
                "text": "grape",
                "explains": "n. 葡萄",
                "phonetic": "/ɡreɪp/",
                "examples": [
                  {
                    "english": "Each grape was green and round.",
                    "chinese": "每颗葡萄都是绿色圆润的。"
                  }
                ],
                "entryId": "sample_scene_ext_fruit_veg_fruit_veg_grape"
              },
              {
                "text": "tomato",
                "explains": "n. 番茄；西红柿",
                "phonetic": "/təˈmɑːtəʊ/",
                "examples": [
                  {
                    "english": "Slice the tomato for the sandwich.",
                    "chinese": "把番茄切片做三明治。"
                  }
                ],
                "entryId": "sample_scene_ext_fruit_veg_fruit_veg_tomato"
              },
              {
                "text": "potato",
                "explains": "n. 土豆",
                "phonetic": "/pəˈteɪtəʊ/",
                "examples": [
                  {
                    "english": "They boiled a potato for lunch.",
                    "chinese": "他们午餐煮了一个土豆。"
                  }
                ],
                "entryId": "sample_scene_ext_fruit_veg_fruit_veg_potato"
              },
              {
                "text": "carrot",
                "explains": "n. 胡萝卜",
                "phonetic": "/ˈkærət/",
                "examples": [
                  {
                    "english": "Rabbits love to eat carrots.",
                    "chinese": "兔子爱吃胡萝卜。"
                  }
                ],
                "entryId": "sample_scene_ext_fruit_veg_fruit_veg_carrot"
              },
              {
                "text": "onion",
                "explains": "n. 洋葱",
                "phonetic": "/ˈʌnjən/",
                "examples": [
                  {
                    "english": "Cutting an onion can make you cry.",
                    "chinese": "切洋葱会让人流泪。"
                  }
                ],
                "entryId": "sample_scene_ext_fruit_veg_fruit_veg_onion"
              },
              {
                "text": "cabbage",
                "explains": "n. 卷心菜",
                "phonetic": "/ˈkæbɪdʒ/",
                "examples": [
                  {
                    "english": "My grandmother grows cabbage in her garden.",
                    "chinese": "我奶奶在园子里种卷心菜。"
                  }
                ],
                "entryId": "sample_scene_ext_fruit_veg_fruit_veg_cabbage"
              },
              {
                "text": "pear",
                "explains": "n. 梨",
                "phonetic": "/peə/",
                "examples": [
                  {
                    "english": "The pear is soft and sweet.",
                    "chinese": "这个梨又软又甜。"
                  }
                ],
                "entryId": "sample_scene_ext_fruit_veg_fruit_veg_pear"
              }
            ]
          }
        ]
      },
      {
        "name": "衣物穿戴",
        "pages": [
          {
            "keyType": "text",
            "keyValue": "衣物穿戴",
            "note": "描述穿着与购物试衣时常用；trousers 通常用复数，dress 既可作名词也可作动词。",
            "language": "en",
            "words": [
              {
                "text": "shirt",
                "explains": "n. 衬衫",
                "phonetic": "/ʃɜːt/",
                "examples": [
                  {
                    "english": "He wore a white shirt to the interview.",
                    "chinese": "他穿白衬衫去面试。"
                  }
                ],
                "entryId": "sample_scene_ext_clothes_wear_clothes_wear_shirt"
              },
              {
                "text": "coat",
                "explains": "n. 外套；大衣",
                "phonetic": "/kəʊt/",
                "examples": [
                  {
                    "english": "Put on your coat before going out.",
                    "chinese": "出门前穿上外套。"
                  }
                ],
                "entryId": "sample_scene_ext_clothes_wear_clothes_wear_coat"
              },
              {
                "text": "jacket",
                "explains": "n. 夹克",
                "phonetic": "/ˈdʒækɪt/",
                "examples": [
                  {
                    "english": "This jacket keeps me warm in autumn.",
                    "chinese": "这件夹克让我在秋天保持温暖。"
                  }
                ],
                "entryId": "sample_scene_ext_clothes_wear_clothes_wear_jacket"
              },
              {
                "text": "sweater",
                "explains": "n. 毛衣",
                "phonetic": "/ˈswetə/",
                "examples": [
                  {
                    "english": "She knitted a sweater for her son.",
                    "chinese": "她给儿子织了一件毛衣。"
                  }
                ],
                "entryId": "sample_scene_ext_clothes_wear_clothes_wear_sweater"
              },
              {
                "text": "trousers",
                "explains": "n. 裤子",
                "phonetic": "/ˈtraʊzəz/",
                "examples": [
                  {
                    "english": "These trousers are too long for me.",
                    "chinese": "这条裤子对我来说太长了。"
                  }
                ],
                "entryId": "sample_scene_ext_clothes_wear_clothes_wear_trousers"
              },
              {
                "text": "skirt",
                "explains": "n. 半身裙",
                "phonetic": "/skɜːt/",
                "examples": [
                  {
                    "english": "Her skirt matched her blouse.",
                    "chinese": "她的半身裙和衬衫很配。"
                  }
                ],
                "entryId": "sample_scene_ext_clothes_wear_clothes_wear_skirt"
              },
              {
                "text": "dress",
                "explains": "n. 连衣裙；v. 穿衣",
                "phonetic": "/dres/",
                "examples": [
                  {
                    "english": "She chose a blue dress for the party.",
                    "chinese": "她为聚会选了一条蓝色连衣裙。"
                  }
                ],
                "entryId": "sample_scene_ext_clothes_wear_clothes_wear_dress"
              },
              {
                "text": "sock",
                "explains": "n. 短袜",
                "phonetic": "/sɒk/",
                "examples": [
                  {
                    "english": "One sock fell behind the bed.",
                    "chinese": "一只袜子掉到床后面了。"
                  }
                ],
                "entryId": "sample_scene_ext_clothes_wear_clothes_wear_sock"
              },
              {
                "text": "scarf",
                "explains": "n. 围巾",
                "phonetic": "/skɑːf/",
                "examples": [
                  {
                    "english": "Wear a scarf when the wind is strong.",
                    "chinese": "风大时围上围巾。"
                  }
                ],
                "entryId": "sample_scene_ext_clothes_wear_clothes_wear_scarf"
              },
              {
                "text": "glove",
                "explains": "n. 手套",
                "phonetic": "/ɡlʌv/",
                "examples": [
                  {
                    "english": "He lost one glove in the snow.",
                    "chinese": "他在雪地里丢了一只手套。"
                  }
                ],
                "entryId": "sample_scene_ext_clothes_wear_clothes_wear_glove"
              }
            ]
          }
        ]
      },
      {
        "name": "家居电器",
        "pages": [
          {
            "keyType": "text",
            "keyValue": "家居电器",
            "note": "描述房间布置与家用设备时常用；电器名称多可数，注意 wardrobe 与 cupboard 的区别。",
            "language": "en",
            "words": [
              {
                "text": "fridge",
                "explains": "n. 冰箱",
                "phonetic": "/frɪdʒ/",
                "examples": [
                  {
                    "english": "Put the milk in the fridge.",
                    "chinese": "把牛奶放进冰箱。"
                  }
                ],
                "entryId": "sample_scene_ext_home_appliance_home_appliance_fridge"
              },
              {
                "text": "sofa",
                "explains": "n. 沙发",
                "phonetic": "/ˈsəʊfə/",
                "examples": [
                  {
                    "english": "The cat is sleeping on the sofa.",
                    "chinese": "猫正在沙发上睡觉。"
                  }
                ],
                "entryId": "sample_scene_ext_home_appliance_home_appliance_sofa"
              },
              {
                "text": "curtain",
                "explains": "n. 窗帘",
                "phonetic": "/ˈkɜːtn/",
                "examples": [
                  {
                    "english": "Please draw the curtain at night.",
                    "chinese": "晚上请拉上窗帘。"
                  }
                ],
                "entryId": "sample_scene_ext_home_appliance_home_appliance_curtain"
              },
              {
                "text": "lamp",
                "explains": "n. 台灯；灯",
                "phonetic": "/læmp/",
                "examples": [
                  {
                    "english": "She turned on the lamp to read.",
                    "chinese": "她打开台灯看书。"
                  }
                ],
                "entryId": "sample_scene_ext_home_appliance_home_appliance_lamp"
              },
              {
                "text": "television",
                "explains": "n. 电视",
                "phonetic": "/ˈtelɪvɪʒn/",
                "examples": [
                  {
                    "english": "They turned off the television before bed.",
                    "chinese": "他们睡前关掉了电视。"
                  }
                ],
                "entryId": "sample_scene_ext_home_appliance_home_appliance_television"
              },
              {
                "text": "kettle",
                "explains": "n. 水壶",
                "phonetic": "/ˈketl/",
                "examples": [
                  {
                    "english": "The kettle is boiling water for tea.",
                    "chinese": "水壶正在烧水泡茶。"
                  }
                ],
                "entryId": "sample_scene_ext_home_appliance_home_appliance_kettle"
              },
              {
                "text": "mirror",
                "explains": "n. 镜子",
                "phonetic": "/ˈmɪrə/",
                "examples": [
                  {
                    "english": "He looked at himself in the mirror.",
                    "chinese": "他照了照镜子。"
                  }
                ],
                "entryId": "sample_scene_ext_home_appliance_home_appliance_mirror"
              },
              {
                "text": "wardrobe",
                "explains": "n. 衣柜",
                "phonetic": "/ˈwɔːdrəʊb/",
                "examples": [
                  {
                    "english": "Hang your coat in the wardrobe.",
                    "chinese": "把外套挂在衣柜里。"
                  }
                ],
                "entryId": "sample_scene_ext_home_appliance_home_appliance_wardrobe"
              },
              {
                "text": "blanket",
                "explains": "n. 毯子",
                "phonetic": "/ˈblæŋkɪt/",
                "examples": [
                  {
                    "english": "She put an extra blanket on the bed.",
                    "chinese": "她在床上多放了一条毯子。"
                  }
                ],
                "entryId": "sample_scene_ext_home_appliance_home_appliance_blanket"
              },
              {
                "text": "cupboard",
                "explains": "n. 橱柜",
                "phonetic": "/ˈkʌbəd/",
                "examples": [
                  {
                    "english": "The plates are in the cupboard.",
                    "chinese": "盘子在橱柜里。"
                  }
                ],
                "entryId": "sample_scene_ext_home_appliance_home_appliance_cupboard"
              }
            ]
          }
        ]
      },
      {
        "name": "交通机场",
        "pages": [
          {
            "keyType": "text",
            "keyValue": "交通机场",
            "note": "出行问路、坐车值机时常用；注意 luggage 不可数，platform 指站台，departure 指出发。",
            "language": "en",
            "words": [
              {
                "text": "airport",
                "explains": "n. 机场",
                "phonetic": "/ˈeəpɔːt/",
                "examples": [
                  {
                    "english": "We arrived at the airport two hours early.",
                    "chinese": "我们提前两小时到了机场。"
                  }
                ],
                "entryId": "sample_scene_ext_transport_airport_transport_airport_airport"
              },
              {
                "text": "flight",
                "explains": "n. 航班；飞行",
                "phonetic": "/flaɪt/",
                "examples": [
                  {
                    "english": "Our flight leaves at nine in the morning.",
                    "chinese": "我们的航班上午九点起飞。"
                  }
                ],
                "entryId": "sample_scene_ext_transport_airport_transport_airport_flight"
              },
              {
                "text": "ticket",
                "explains": "n. 票",
                "phonetic": "/ˈtɪkɪt/",
                "examples": [
                  {
                    "english": "Keep your ticket until you leave the station.",
                    "chinese": "离开车站前请保留车票。"
                  }
                ],
                "entryId": "sample_scene_ext_transport_airport_transport_airport_ticket"
              },
              {
                "text": "luggage",
                "explains": "n. 行李",
                "phonetic": "/ˈlʌɡɪdʒ/",
                "examples": [
                  {
                    "english": "Her luggage was too heavy to carry alone.",
                    "chinese": "她的行李太重，一个人拿不动。"
                  }
                ],
                "entryId": "sample_scene_ext_transport_airport_transport_airport_luggage"
              },
              {
                "text": "passport",
                "explains": "n. 护照",
                "phonetic": "/ˈpɑːspɔːt/",
                "examples": [
                  {
                    "english": "Show your passport at the check-in desk.",
                    "chinese": "在值机柜台出示护照。"
                  }
                ],
                "entryId": "sample_scene_ext_transport_airport_transport_airport_passport"
              },
              {
                "text": "subway",
                "explains": "n. 地铁",
                "phonetic": "/ˈsʌbweɪ/",
                "examples": [
                  {
                    "english": "The subway is faster than a bus in the morning.",
                    "chinese": "早上乘地铁比坐公交快。"
                  }
                ],
                "entryId": "sample_scene_ext_transport_airport_transport_airport_subway"
              },
              {
                "text": "station",
                "explains": "n. 车站",
                "phonetic": "/ˈsteɪʃn/",
                "examples": [
                  {
                    "english": "The train station is across the street.",
                    "chinese": "火车站就在街对面。"
                  }
                ],
                "entryId": "sample_scene_ext_transport_airport_transport_airport_station"
              },
              {
                "text": "platform",
                "explains": "n. 站台",
                "phonetic": "/ˈplætfɔːm/",
                "examples": [
                  {
                    "english": "Meet me on platform three.",
                    "chinese": "在3号站台等我。"
                  }
                ],
                "entryId": "sample_scene_ext_transport_airport_transport_airport_platform"
              },
              {
                "text": "departure",
                "explains": "n. 出发；离站",
                "phonetic": "/dɪˈpɑːtʃə/",
                "examples": [
                  {
                    "english": "Check the departure time on the screen.",
                    "chinese": "看一下屏幕上的出发时间。"
                  }
                ],
                "entryId": "sample_scene_ext_transport_airport_transport_airport_departure"
              },
              {
                "text": "arrival",
                "explains": "n. 到达",
                "phonetic": "/əˈraɪvl/",
                "examples": [
                  {
                    "english": "The arrival time is on the ticket.",
                    "chinese": "到达时间在票上。"
                  }
                ],
                "entryId": "sample_scene_ext_transport_airport_transport_airport_arrival"
              }
            ]
          }
        ]
      },
      {
        "name": "办公学习用品",
        "pages": [
          {
            "keyType": "text",
            "keyValue": "办公学习用品",
            "note": "教室、办公室与文具店常见物品；stationery 是文具总称，具体物品要能说出用途。",
            "language": "en",
            "words": [
              {
                "text": "notebook",
                "explains": "n. 笔记本",
                "phonetic": "/ˈnəʊtbʊk/",
                "examples": [
                  {
                    "english": "I wrote the address in my notebook.",
                    "chinese": "我把地址写在笔记本上。"
                  }
                ],
                "entryId": "sample_scene_ext_office_supplies_office_supplies_notebook"
              },
              {
                "text": "pencil",
                "explains": "n. 铅笔",
                "phonetic": "/ˈpensl/",
                "examples": [
                  {
                    "english": "Can I borrow your pencil for a moment?",
                    "chinese": "可以借一下你的铅笔吗？"
                  }
                ],
                "entryId": "sample_scene_ext_office_supplies_office_supplies_pencil"
              },
              {
                "text": "eraser",
                "explains": "n. 橡皮",
                "phonetic": "/ɪˈreɪzə/",
                "examples": [
                  {
                    "english": "Use an eraser to fix the mistake.",
                    "chinese": "用橡皮擦改这个错误。"
                  }
                ],
                "entryId": "sample_scene_ext_office_supplies_office_supplies_eraser"
              },
              {
                "text": "folder",
                "explains": "n. 文件夹",
                "phonetic": "/ˈfəʊldə/",
                "examples": [
                  {
                    "english": "Put all the reports in one folder.",
                    "chinese": "把所有报告放进一个文件夹。"
                  }
                ],
                "entryId": "sample_scene_ext_office_supplies_office_supplies_folder"
              },
              {
                "text": "stapler",
                "explains": "n. 订书机",
                "phonetic": "/ˈsteɪplə/",
                "examples": [
                  {
                    "english": "The stapler is next to the printer.",
                    "chinese": "订书机在打印机旁边。"
                  }
                ],
                "entryId": "sample_scene_ext_office_supplies_office_supplies_stapler"
              },
              {
                "text": "printer",
                "explains": "n. 打印机",
                "phonetic": "/ˈprɪntə/",
                "examples": [
                  {
                    "english": "The printer is out of paper again.",
                    "chinese": "打印机又没纸了。"
                  }
                ],
                "entryId": "sample_scene_ext_office_supplies_office_supplies_printer"
              },
              {
                "text": "dictionary",
                "explains": "n. 词典",
                "phonetic": "/ˈdɪkʃənri/",
                "examples": [
                  {
                    "english": "Look up the new word in a dictionary.",
                    "chinese": "用词典查这个新词。"
                  }
                ],
                "entryId": "sample_scene_ext_office_supplies_office_supplies_dictionary"
              },
              {
                "text": "ruler",
                "explains": "n. 尺子",
                "phonetic": "/ˈruːlə/",
                "examples": [
                  {
                    "english": "Draw a straight line with a ruler.",
                    "chinese": "用尺子画一条直线。"
                  }
                ],
                "entryId": "sample_scene_ext_office_supplies_office_supplies_ruler"
              },
              {
                "text": "marker",
                "explains": "n. 记号笔",
                "phonetic": "/ˈmɑːkə/",
                "examples": [
                  {
                    "english": "Write the date with a marker.",
                    "chinese": "用记号笔写日期。"
                  }
                ],
                "entryId": "sample_scene_ext_office_supplies_office_supplies_marker"
              },
              {
                "text": "clip",
                "explains": "n. 回形针",
                "phonetic": "/klɪp/",
                "examples": [
                  {
                    "english": "A paper clip holds these pages together.",
                    "chinese": "回形针把这些纸夹在一起。"
                  }
                ],
                "entryId": "sample_scene_ext_office_supplies_office_supplies_clip"
              }
            ]
          }
        ]
      },
      {
        "name": "医疗健康",
        "pages": [
          {
            "keyType": "text",
            "keyValue": "医疗健康",
            "note": "看病、买药与描述症状时常用；fever 多作名词，cough 可作名词或动词，medicine 通常不可数。",
            "language": "en",
            "words": [
              {
                "text": "doctor",
                "explains": "n. 医生",
                "phonetic": "/ˈdɒktə/",
                "examples": [
                  {
                    "english": "You should see a doctor about that cough.",
                    "chinese": "你咳嗽应该去看医生。"
                  }
                ],
                "entryId": "sample_scene_ext_health_medical_health_medical_doctor"
              },
              {
                "text": "nurse",
                "explains": "n. 护士",
                "phonetic": "/nɜːs/",
                "examples": [
                  {
                    "english": "The nurse checked my temperature first.",
                    "chinese": "护士先给我量了体温。"
                  }
                ],
                "entryId": "sample_scene_ext_health_medical_health_medical_nurse"
              },
              {
                "text": "fever",
                "explains": "n. 发烧",
                "phonetic": "/ˈfiːvə/",
                "examples": [
                  {
                    "english": "The child has a high fever tonight.",
                    "chinese": "孩子今晚发高烧。"
                  }
                ],
                "entryId": "sample_scene_ext_health_medical_health_medical_fever"
              },
              {
                "text": "cough",
                "explains": "n./v. 咳嗽",
                "phonetic": "/kɒf/",
                "examples": [
                  {
                    "english": "This cough has lasted for a week.",
                    "chinese": "这个咳嗽已经持续一周了。"
                  }
                ],
                "entryId": "sample_scene_ext_health_medical_health_medical_cough"
              },
              {
                "text": "headache",
                "explains": "n. 头痛",
                "phonetic": "/ˈhedeɪk/",
                "examples": [
                  {
                    "english": "Lack of sleep gave him a headache.",
                    "chinese": "睡眠不足让他头痛。"
                  }
                ],
                "entryId": "sample_scene_ext_health_medical_health_medical_headache"
              },
              {
                "text": "medicine",
                "explains": "n. 药",
                "phonetic": "/ˈmedsn/",
                "examples": [
                  {
                    "english": "Take the medicine after meals.",
                    "chinese": "饭后服药。"
                  }
                ],
                "entryId": "sample_scene_ext_health_medical_health_medical_medicine"
              },
              {
                "text": "clinic",
                "explains": "n. 诊所",
                "phonetic": "/ˈklɪnɪk/",
                "examples": [
                  {
                    "english": "The clinic opens at eight on weekdays.",
                    "chinese": "诊所工作日八点开门。"
                  }
                ],
                "entryId": "sample_scene_ext_health_medical_health_medical_clinic"
              },
              {
                "text": "pharmacy",
                "explains": "n. 药房",
                "phonetic": "/ˈfɑːməsi/",
                "examples": [
                  {
                    "english": "Ask the pharmacy how to take it.",
                    "chinese": "问药房怎么服用。"
                  }
                ],
                "entryId": "sample_scene_ext_health_medical_health_medical_pharmacy"
              },
              {
                "text": "patient",
                "explains": "n. 病人；adj. 耐心的",
                "phonetic": "/ˈpeɪʃnt/",
                "examples": [
                  {
                    "english": "The patient waited calmly for the results.",
                    "chinese": "病人平静地等待结果。"
                  }
                ],
                "entryId": "sample_scene_ext_health_medical_health_medical_patient"
              },
              {
                "text": "symptom",
                "explains": "n. 症状",
                "phonetic": "/ˈsɪmptəm/",
                "examples": [
                  {
                    "english": "A dry cough is a common symptom.",
                    "chinese": "干咳是常见症状。"
                  }
                ],
                "entryId": "sample_scene_ext_health_medical_health_medical_symptom"
              }
            ]
          }
        ]
      },
      {
        "name": "天气自然",
        "pages": [
          {
            "keyType": "text",
            "keyValue": "天气自然",
            "note": "天气预报与描述自然现象时常用；注意 sunny、rainy、cloudy 等形容词多由名词加 -y 构成。",
            "language": "en",
            "words": [
              {
                "text": "sunny",
                "explains": "adj. 晴朗的",
                "phonetic": "/ˈsʌni/",
                "examples": [
                  {
                    "english": "It will be sunny all weekend.",
                    "chinese": "整个周末都会是晴天。"
                  }
                ],
                "entryId": "sample_scene_ext_weather_nature_weather_nature_sunny"
              },
              {
                "text": "rainy",
                "explains": "adj. 下雨的",
                "phonetic": "/ˈreɪni/",
                "examples": [
                  {
                    "english": "We stayed inside on a rainy day.",
                    "chinese": "下雨天我们待在室内。"
                  }
                ],
                "entryId": "sample_scene_ext_weather_nature_weather_nature_rainy"
              },
              {
                "text": "cloudy",
                "explains": "adj. 多云的",
                "phonetic": "/ˈklaʊdi/",
                "examples": [
                  {
                    "english": "The sky is cloudy this afternoon.",
                    "chinese": "今天下午天空多云。"
                  }
                ],
                "entryId": "sample_scene_ext_weather_nature_weather_nature_cloudy"
              },
              {
                "text": "storm",
                "explains": "n. 暴风雨",
                "phonetic": "/stɔːm/",
                "examples": [
                  {
                    "english": "A heavy storm hit the coast last night.",
                    "chinese": "昨晚一场暴风雨袭击了海岸。"
                  }
                ],
                "entryId": "sample_scene_ext_weather_nature_weather_nature_storm"
              },
              {
                "text": "thunder",
                "explains": "n. 雷声",
                "phonetic": "/ˈθʌndə/",
                "examples": [
                  {
                    "english": "The thunder woke the sleeping dog.",
                    "chinese": "雷声吵醒了睡觉的狗。"
                  }
                ],
                "entryId": "sample_scene_ext_weather_nature_weather_nature_thunder"
              },
              {
                "text": "rainbow",
                "explains": "n. 彩虹",
                "phonetic": "/ˈreɪnbəʊ/",
                "examples": [
                  {
                    "english": "A rainbow appeared after the rain.",
                    "chinese": "雨后出现了彩虹。"
                  }
                ],
                "entryId": "sample_scene_ext_weather_nature_weather_nature_rainbow"
              },
              {
                "text": "breeze",
                "explains": "n. 微风",
                "phonetic": "/briːz/",
                "examples": [
                  {
                    "english": "A cool breeze came from the sea.",
                    "chinese": "一阵凉风从海上吹来。"
                  }
                ],
                "entryId": "sample_scene_ext_weather_nature_weather_nature_breeze"
              },
              {
                "text": "frost",
                "explains": "n. 霜",
                "phonetic": "/frɒst/",
                "examples": [
                  {
                    "english": "Frost covered the grass this morning.",
                    "chinese": "今天早上草地结了霜。"
                  }
                ],
                "entryId": "sample_scene_ext_weather_nature_weather_nature_frost"
              },
              {
                "text": "sunshine",
                "explains": "n. 阳光",
                "phonetic": "/ˈsʌnʃaɪn/",
                "examples": [
                  {
                    "english": "The room is full of warm sunshine.",
                    "chinese": "房间里洒满温暖的阳光。"
                  }
                ],
                "entryId": "sample_scene_ext_weather_nature_weather_nature_sunshine"
              },
              {
                "text": "fog",
                "explains": "n. 雾",
                "phonetic": "/fɒɡ/",
                "examples": [
                  {
                    "english": "Thick fog covered the bridge.",
                    "chinese": "浓雾笼罩着桥。"
                  }
                ],
                "entryId": "sample_scene_ext_weather_nature_weather_nature_fog"
              }
            ]
          }
        ]
      },
      {
        "name": "常见动物",
        "pages": [
          {
            "keyType": "text",
            "keyValue": "常见动物",
            "note": "动物园、自然环境与宠物话题常见动物；注意部分动物复数不规则，如 mouse → mice、goose → geese。",
            "language": "en",
            "words": [
              {
                "text": "rabbit",
                "explains": "n. 兔子",
                "phonetic": "/ˈræbɪt/",
                "examples": [
                  {
                    "english": "A small rabbit hid behind the bush.",
                    "chinese": "一只小兔子躲在了灌木后。"
                  }
                ],
                "entryId": "sample_scene_ext_animals_common_animals_common_rabbit"
              },
              {
                "text": "elephant",
                "explains": "n. 大象",
                "phonetic": "/ˈelɪfənt/",
                "examples": [
                  {
                    "english": "An elephant can drink a lot of water.",
                    "chinese": "大象能喝很多水。"
                  }
                ],
                "entryId": "sample_scene_ext_animals_common_animals_common_elephant"
              },
              {
                "text": "monkey",
                "explains": "n. 猴子",
                "phonetic": "/ˈmʌŋki/",
                "examples": [
                  {
                    "english": "The monkey climbed the tree quickly.",
                    "chinese": "猴子很快爬上了树。"
                  }
                ],
                "entryId": "sample_scene_ext_animals_common_animals_common_monkey"
              },
              {
                "text": "tiger",
                "explains": "n. 老虎",
                "phonetic": "/ˈtaɪɡə/",
                "examples": [
                  {
                    "english": "The tiger rested in the shade.",
                    "chinese": "老虎在阴凉处休息。"
                  }
                ],
                "entryId": "sample_scene_ext_animals_common_animals_common_tiger"
              },
              {
                "text": "dolphin",
                "explains": "n. 海豚",
                "phonetic": "/ˈdɒlfɪn/",
                "examples": [
                  {
                    "english": "We saw a dolphin jump from the waves.",
                    "chinese": "我们看见一只海豚跃出波浪。"
                  }
                ],
                "entryId": "sample_scene_ext_animals_common_animals_common_dolphin"
              },
              {
                "text": "squirrel",
                "explains": "n. 松鼠",
                "phonetic": "/ˈskwɪrəl/",
                "examples": [
                  {
                    "english": "A squirrel buried nuts under the tree.",
                    "chinese": "松鼠把坚果埋在树下。"
                  }
                ],
                "entryId": "sample_scene_ext_animals_common_animals_common_squirrel"
              },
              {
                "text": "penguin",
                "explains": "n. 企鹅",
                "phonetic": "/ˈpeŋɡwɪn/",
                "examples": [
                  {
                    "english": "Penguins live in very cold places.",
                    "chinese": "企鹅生活在非常寒冷的地方。"
                  }
                ],
                "entryId": "sample_scene_ext_animals_common_animals_common_penguin"
              },
              {
                "text": "butterfly",
                "explains": "n. 蝴蝶",
                "phonetic": "/ˈbʌtəflaɪ/",
                "examples": [
                  {
                    "english": "A butterfly landed on the flower.",
                    "chinese": "一只蝴蝶落在花上。"
                  }
                ],
                "entryId": "sample_scene_ext_animals_common_animals_common_butterfly"
              },
              {
                "text": "camel",
                "explains": "n. 骆驼",
                "phonetic": "/ˈkæml/",
                "examples": [
                  {
                    "english": "The camel carried water across the desert.",
                    "chinese": "骆驼驮着水穿越沙漠。"
                  }
                ],
                "entryId": "sample_scene_ext_animals_common_animals_common_camel"
              },
              {
                "text": "wolf",
                "explains": "n. 狼",
                "phonetic": "/wʊlf/",
                "examples": [
                  {
                    "english": "A wolf howled in the mountains.",
                    "chinese": "一只狼在山里嚎叫。"
                  }
                ],
                "entryId": "sample_scene_ext_animals_common_animals_common_wolf"
              }
            ]
          }
        ]
      },
      {
        "name": "常见植物",
        "pages": [
          {
            "keyType": "text",
            "keyValue": "常见植物",
            "note": "公园、花园和自然写作中常见植物词；区分树名 oak/pine、花名 rose/tulip/lotus 与低等植物 moss/fern。",
            "language": "en",
            "words": [
              {
                "text": "oak",
                "explains": "n. 橡树",
                "phonetic": "/əʊk/",
                "examples": [
                  {
                    "english": "An old oak stands by the river.",
                    "chinese": "河边立着一棵老橡树。"
                  }
                ],
                "entryId": "sample_scene_ext_plants_common_plants_common_oak"
              },
              {
                "text": "pine",
                "explains": "n. 松树",
                "phonetic": "/paɪn/",
                "examples": [
                  {
                    "english": "The pine keeps its needles in winter.",
                    "chinese": "松树冬天仍保有针叶。"
                  }
                ],
                "entryId": "sample_scene_ext_plants_common_plants_common_pine"
              },
              {
                "text": "bamboo",
                "explains": "n. 竹子",
                "phonetic": "/bæmˈbuː/",
                "examples": [
                  {
                    "english": "Bamboo grows quickly in warm rain.",
                    "chinese": "竹子在暖雨中长得很快。"
                  }
                ],
                "entryId": "sample_scene_ext_plants_common_plants_common_bamboo"
              },
              {
                "text": "rose",
                "explains": "n. 玫瑰",
                "phonetic": "/rəʊz/",
                "examples": [
                  {
                    "english": "He gave her a single red rose.",
                    "chinese": "他送了她一枝红玫瑰。"
                  }
                ],
                "entryId": "sample_scene_ext_plants_common_plants_common_rose"
              },
              {
                "text": "tulip",
                "explains": "n. 郁金香",
                "phonetic": "/ˈtjuːlɪp/",
                "examples": [
                  {
                    "english": "Tulips bloom in early spring.",
                    "chinese": "郁金香在早春开花。"
                  }
                ],
                "entryId": "sample_scene_ext_plants_common_plants_common_tulip"
              },
              {
                "text": "sunflower",
                "explains": "n. 向日葵",
                "phonetic": "/ˈsʌnflaʊə/",
                "examples": [
                  {
                    "english": "The sunflower turns toward the sun.",
                    "chinese": "向日葵朝着太阳转。"
                  }
                ],
                "entryId": "sample_scene_ext_plants_common_plants_common_sunflower"
              },
              {
                "text": "fern",
                "explains": "n. 蕨类植物",
                "phonetic": "/fɜːn/",
                "examples": [
                  {
                    "english": "A fern grew in the damp corner.",
                    "chinese": "潮湿的角落里长着一株蕨。"
                  }
                ],
                "entryId": "sample_scene_ext_plants_common_plants_common_fern"
              },
              {
                "text": "moss",
                "explains": "n. 苔藓",
                "phonetic": "/mɒs/",
                "examples": [
                  {
                    "english": "Green moss covered the stones.",
                    "chinese": "绿色的苔藓覆盖着石头。"
                  }
                ],
                "entryId": "sample_scene_ext_plants_common_plants_common_moss"
              },
              {
                "text": "lotus",
                "explains": "n. 莲花",
                "phonetic": "/ˈləʊtəs/",
                "examples": [
                  {
                    "english": "The lotus opened in the summer morning.",
                    "chinese": "莲花在夏日清晨绽放。"
                  }
                ],
                "entryId": "sample_scene_ext_plants_common_plants_common_lotus"
              },
              {
                "text": "willow",
                "explains": "n. 柳树",
                "phonetic": "/ˈwɪləʊ/",
                "examples": [
                  {
                    "english": "A willow grows beside the pond.",
                    "chinese": "池塘边长着一棵柳树。"
                  }
                ],
                "entryId": "sample_scene_ext_plants_common_plants_common_willow"
              }
            ]
          }
        ]
      },
      {
        "name": "城市公共场所",
        "pages": [
          {
            "keyType": "text",
            "keyValue": "城市公共场所",
            "note": "在城市里问路、约见和描述地点时常用；注意 library、bakery 等地点词前常加 the 或冠词。",
            "language": "en",
            "words": [
              {
                "text": "museum",
                "explains": "n. 博物馆",
                "phonetic": "/mjuˈziːəm/",
                "examples": [
                  {
                    "english": "The museum is free on weekdays.",
                    "chinese": "博物馆工作日免费。"
                  }
                ],
                "entryId": "sample_scene_ext_city_places_city_places_museum"
              },
              {
                "text": "library",
                "explains": "n. 图书馆",
                "phonetic": "/ˈlaɪbrəri/",
                "examples": [
                  {
                    "english": "I studied at the library all afternoon.",
                    "chinese": "我在图书馆学了一下午。"
                  }
                ],
                "entryId": "sample_scene_ext_city_places_city_places_library"
              },
              {
                "text": "bakery",
                "explains": "n. 面包店",
                "phonetic": "/ˈbeɪkəri/",
                "examples": [
                  {
                    "english": "The bakery smells of fresh bread.",
                    "chinese": "面包店飘着新鲜面包的香味。"
                  }
                ],
                "entryId": "sample_scene_ext_city_places_city_places_bakery"
              },
              {
                "text": "cinema",
                "explains": "n. 电影院",
                "phonetic": "/ˈsɪnəmə/",
                "examples": [
                  {
                    "english": "They met in front of the cinema.",
                    "chinese": "他们在电影院门口碰面。"
                  }
                ],
                "entryId": "sample_scene_ext_city_places_city_places_cinema"
              },
              {
                "text": "stadium",
                "explains": "n. 体育场",
                "phonetic": "/ˈsteɪdiəm/",
                "examples": [
                  {
                    "english": "The stadium was full of cheering fans.",
                    "chinese": "体育场挤满了欢呼的球迷。"
                  }
                ],
                "entryId": "sample_scene_ext_city_places_city_places_stadium"
              },
              {
                "text": "supermarket",
                "explains": "n. 超市",
                "phonetic": "/ˈsuːpəmɑːkɪt/",
                "examples": [
                  {
                    "english": "The supermarket closes at ten.",
                    "chinese": "超市十点关门。"
                  }
                ],
                "entryId": "sample_scene_ext_city_places_city_places_supermarket"
              },
              {
                "text": "playground",
                "explains": "n. 操场；游乐场",
                "phonetic": "/ˈpleɪɡraʊnd/",
                "examples": [
                  {
                    "english": "Children ran across the playground.",
                    "chinese": "孩子们跑过操场。"
                  }
                ],
                "entryId": "sample_scene_ext_city_places_city_places_playground"
              },
              {
                "text": "bookstore",
                "explains": "n. 书店",
                "phonetic": "/ˈbʊkstɔː/",
                "examples": [
                  {
                    "english": "A small bookstore opened near my home.",
                    "chinese": "我家附近开了一家小书店。"
                  }
                ],
                "entryId": "sample_scene_ext_city_places_city_places_bookstore"
              },
              {
                "text": "cafe",
                "explains": "n. 咖啡馆",
                "phonetic": "/ˈkæfeɪ/",
                "examples": [
                  {
                    "english": "We talked for hours in a quiet cafe.",
                    "chinese": "我们在一家安静的咖啡馆聊了几个小时。"
                  }
                ],
                "entryId": "sample_scene_ext_city_places_city_places_cafe"
              },
              {
                "text": "post office",
                "explains": "n. 邮局",
                "phonetic": "/ˈpəʊst ɒfɪs/",
                "examples": [
                  {
                    "english": "The post office is next to the bank.",
                    "chinese": "邮局在银行旁边。"
                  }
                ],
                "entryId": "sample_scene_ext_city_places_city_places_post_office"
              }
            ]
          }
        ]
      },
      {
        "name": "数字时间方位",
        "pages": [
          {
            "keyType": "text",
            "keyValue": "数字时间方位",
            "note": "报时、问路和描述位置时常用；注意 dozen 前接具体数字时不用复数，quarter 可表示一刻钟或四分之一。",
            "language": "en",
            "words": [
              {
                "text": "dozen",
                "explains": "n. 一打（十二个）",
                "phonetic": "/ˈdʌzn/",
                "examples": [
                  {
                    "english": "She bought a dozen eggs.",
                    "chinese": "她买了一打鸡蛋。"
                  }
                ],
                "entryId": "sample_scene_ext_number_time_direction_number_time_direction_dozen"
              },
              {
                "text": "quarter",
                "explains": "n. 四分之一；一刻钟",
                "phonetic": "/ˈkwɔːtə/",
                "examples": [
                  {
                    "english": "It is a quarter past eight.",
                    "chinese": "现在八点一刻。"
                  }
                ],
                "entryId": "sample_scene_ext_number_time_direction_number_time_direction_quarter"
              },
              {
                "text": "minute",
                "explains": "n. 分钟",
                "phonetic": "/ˈmɪnɪt/",
                "examples": [
                  {
                    "english": "Wait a minute please.",
                    "chinese": "请等一分钟。"
                  }
                ],
                "entryId": "sample_scene_ext_number_time_direction_number_time_direction_minute"
              },
              {
                "text": "century",
                "explains": "n. 世纪；百年",
                "phonetic": "/ˈsentʃəri/",
                "examples": [
                  {
                    "english": "The bridge was built a century ago.",
                    "chinese": "这座桥建于一个世纪前。"
                  }
                ],
                "entryId": "sample_scene_ext_number_time_direction_number_time_direction_century"
              },
              {
                "text": "north",
                "explains": "n./adj. 北；北方的",
                "phonetic": "/nɔːθ/",
                "examples": [
                  {
                    "english": "The airport is north of the city.",
                    "chinese": "机场在城市北面。"
                  }
                ],
                "entryId": "sample_scene_ext_number_time_direction_number_time_direction_north"
              },
              {
                "text": "south",
                "explains": "n./adj. 南；南方的",
                "phonetic": "/saʊθ/",
                "examples": [
                  {
                    "english": "They drove south along the coast.",
                    "chinese": "他们沿海岸向南行驶。"
                  }
                ],
                "entryId": "sample_scene_ext_number_time_direction_number_time_direction_south"
              },
              {
                "text": "east",
                "explains": "n./adj. 东；东方的",
                "phonetic": "/iːst/",
                "examples": [
                  {
                    "english": "The sun rises in the east.",
                    "chinese": "太阳从东边升起。"
                  }
                ],
                "entryId": "sample_scene_ext_number_time_direction_number_time_direction_east"
              },
              {
                "text": "west",
                "explains": "n./adj. 西；西方的",
                "phonetic": "/west/",
                "examples": [
                  {
                    "english": "The library is on the west side.",
                    "chinese": "图书馆在西侧。"
                  }
                ],
                "entryId": "sample_scene_ext_number_time_direction_number_time_direction_west"
              },
              {
                "text": "corner",
                "explains": "n. 角落；拐角",
                "phonetic": "/ˈkɔːnə/",
                "examples": [
                  {
                    "english": "Turn left at the corner.",
                    "chinese": "在拐角处左转。"
                  }
                ],
                "entryId": "sample_scene_ext_number_time_direction_number_time_direction_corner"
              },
              {
                "text": "distance",
                "explains": "n. 距离",
                "phonetic": "/ˈdɪstəns/",
                "examples": [
                  {
                    "english": "The distance between the two towns is short.",
                    "chinese": "两个镇之间的距离很近。"
                  }
                ],
                "entryId": "sample_scene_ext_number_time_direction_number_time_direction_distance"
              }
            ]
          }
        ]
      }
    ]
  },
  {
    "name": "高频场景句式扩展册",
    "desc": "10 个高频口语场景的完整句式：时间频率、数量价格、喜好意见、理由因果、同意反对、道歉感谢、建议邀请、购物餐厅、医院症状与旅行住宿",
    "language": "en",
    "chapters": [
      {
        "name": "时间频率",
        "pages": [
          {
            "keyType": "text",
            "keyValue": "时间频率",
            "note": "询问与表达频率、时间点：How often 问频率，usually/always/twice a month 等放在实义动词前或句末。",
            "language": "en",
            "words": [
              {
                "text": "How often do you exercise?",
                "explains": "你多久锻炼一次？",
                "entryId": "sample_patterns_ext_time_frequency_time_frequency_how_often_do_you_exercise"
              },
              {
                "text": "I usually get up at six.",
                "explains": "我通常六点起床。",
                "entryId": "sample_patterns_ext_time_frequency_time_frequency_i_usually_get_up_at_six"
              },
              {
                "text": "She goes shopping every weekend.",
                "explains": "她每个周末去购物。",
                "entryId": "sample_patterns_ext_time_frequency_time_frequency_she_goes_shopping_every_weekend"
              },
              {
                "text": "We have a meeting twice a month.",
                "explains": "我们每月开两次会。",
                "entryId": "sample_patterns_ext_time_frequency_time_frequency_we_have_a_meeting_twice_a_month"
              },
              {
                "text": "He is always late for class.",
                "explains": "他上课总是迟到。",
                "entryId": "sample_patterns_ext_time_frequency_time_frequency_he_is_always_late_for_class"
              }
            ]
          }
        ]
      },
      {
        "name": "数量价格",
        "pages": [
          {
            "keyType": "text",
            "keyValue": "数量价格",
            "note": "购物问价与报数量的固定表达：How much 问价格，a discount 指折扣，total 指总价。",
            "language": "en",
            "words": [
              {
                "text": "How much does this cost?",
                "explains": "这个多少钱？",
                "entryId": "sample_patterns_ext_quantity_price_quantity_price_how_much_does_this_cost"
              },
              {
                "text": "Two kilos of apples, please.",
                "explains": "请给我两公斤苹果。",
                "entryId": "sample_patterns_ext_quantity_price_quantity_price_two_kilos_of_apples_please"
              },
              {
                "text": "It is too expensive for me.",
                "explains": "对我来说太贵了。",
                "entryId": "sample_patterns_ext_quantity_price_quantity_price_it_is_too_expensive_for_me"
              },
              {
                "text": "Can I get a discount?",
                "explains": "可以给我打个折吗？",
                "entryId": "sample_patterns_ext_quantity_price_quantity_price_can_i_get_a_discount"
              },
              {
                "text": "The total is thirty yuan.",
                "explains": "一共三十元。",
                "entryId": "sample_patterns_ext_quantity_price_quantity_price_the_total_is_thirty_yuan"
              }
            ]
          }
        ]
      },
      {
        "name": "喜好意见",
        "pages": [
          {
            "keyType": "text",
            "keyValue": "喜好意见",
            "note": "表达喜欢、偏好和看法：like 后接名词或动名词，prefer A to B 表示二者中更喜欢 A。",
            "language": "en",
            "words": [
              {
                "text": "I really like this song.",
                "explains": "我非常喜欢这首歌。",
                "entryId": "sample_patterns_ext_likes_opinions_likes_opinions_i_really_like_this_song"
              },
              {
                "text": "What do you think of the plan?",
                "explains": "你觉得这个计划怎么样？",
                "entryId": "sample_patterns_ext_likes_opinions_likes_opinions_what_do_you_think_of_the_plan"
              },
              {
                "text": "In my opinion, it works well.",
                "explains": "在我看来，它很有效。",
                "entryId": "sample_patterns_ext_likes_opinions_likes_opinions_in_my_opinion_it_works_well"
              },
              {
                "text": "I am not fond of spicy food.",
                "explains": "我不太喜欢辣的食物。",
                "entryId": "sample_patterns_ext_likes_opinions_likes_opinions_i_am_not_fond_of_spicy_food"
              },
              {
                "text": "She prefers tea to coffee.",
                "explains": "她更喜欢茶，而不是咖啡。",
                "entryId": "sample_patterns_ext_likes_opinions_likes_opinions_she_prefers_tea_to_coffee"
              }
            ]
          }
        ]
      },
      {
        "name": "理由因果",
        "pages": [
          {
            "keyType": "text",
            "keyValue": "理由因果",
            "note": "询问与说明原因：Why 问原因，because 引从句，so 引结果，so that is why 承接前文。",
            "language": "en",
            "words": [
              {
                "text": "Why did you choose this one?",
                "explains": "你为什么选这一个？",
                "entryId": "sample_patterns_ext_reason_cause_reason_cause_why_did_you_choose_this_one"
              },
              {
                "text": "Because it is cheaper.",
                "explains": "因为它更便宜。",
                "entryId": "sample_patterns_ext_reason_cause_reason_cause_because_it_is_cheaper"
              },
              {
                "text": "I stayed home since it was raining.",
                "explains": "因为下雨我待在家里。",
                "entryId": "sample_patterns_ext_reason_cause_reason_cause_i_stayed_home_since_it_was_raining"
              },
              {
                "text": "So that is why you were late.",
                "explains": "所以这就是你迟到的原因。",
                "entryId": "sample_patterns_ext_reason_cause_reason_cause_so_that_is_why_you_were_late"
              },
              {
                "text": "He missed the bus, so he walked.",
                "explains": "他错过了公交，所以走着去了。",
                "entryId": "sample_patterns_ext_reason_cause_reason_cause_he_missed_the_bus_so_he_walked"
              }
            ]
          }
        ]
      },
      {
        "name": "同意反对",
        "pages": [
          {
            "keyType": "text",
            "keyValue": "同意反对",
            "note": "表达赞同与委婉反对：I agree with you 后接人或观点，I am afraid I disagree 更礼貌。",
            "language": "en",
            "words": [
              {
                "text": "I agree with you on that point.",
                "explains": "在那一点上我同意你。",
                "entryId": "sample_patterns_ext_agree_disagree_agree_disagree_i_agree_with_you_on_that_point"
              },
              {
                "text": "That sounds like a good idea.",
                "explains": "这听起来是个好主意。",
                "entryId": "sample_patterns_ext_agree_disagree_agree_disagree_that_sounds_like_a_good_idea"
              },
              {
                "text": "I am afraid I disagree.",
                "explains": "恐怕我不同意。",
                "entryId": "sample_patterns_ext_agree_disagree_agree_disagree_i_am_afraid_i_disagree"
              },
              {
                "text": "You have a point, but...",
                "explains": "你说得有道理，但是……",
                "entryId": "sample_patterns_ext_agree_disagree_agree_disagree_you_have_a_point_but"
              },
              {
                "text": "Let us agree to try it first.",
                "explains": "我们先同意试一试吧。",
                "entryId": "sample_patterns_ext_agree_disagree_agree_disagree_let_us_agree_to_try_it_first"
              }
            ]
          }
        ]
      },
      {
        "name": "道歉感谢",
        "pages": [
          {
            "keyType": "text",
            "keyValue": "道歉感谢",
            "note": "礼貌回应感谢与道歉：sorry for doing 表抱歉，Thank you for 接名词或动名词。",
            "language": "en",
            "words": [
              {
                "text": "I am sorry for being late.",
                "explains": "抱歉我迟到了。",
                "entryId": "sample_patterns_ext_apology_thanks_apology_thanks_i_am_sorry_for_being_late"
              },
              {
                "text": "Thank you for your help.",
                "explains": "谢谢你的帮助。",
                "entryId": "sample_patterns_ext_apology_thanks_apology_thanks_thank_you_for_your_help"
              },
              {
                "text": "It was very kind of you.",
                "explains": "你真是太好了。",
                "entryId": "sample_patterns_ext_apology_thanks_apology_thanks_it_was_very_kind_of_you"
              },
              {
                "text": "Please excuse me for a moment.",
                "explains": "请原谅我失陪一下。",
                "entryId": "sample_patterns_ext_apology_thanks_apology_thanks_please_excuse_me_for_a_moment"
              },
              {
                "text": "No worries at all.",
                "explains": "完全没关系。",
                "entryId": "sample_patterns_ext_apology_thanks_apology_thanks_no_worries_at_all"
              }
            ]
          }
        ]
      },
      {
        "name": "建议邀请",
        "pages": [
          {
            "keyType": "text",
            "keyValue": "建议邀请",
            "note": "提出建议与邀请：How about 和 Why not 后接动名词或动词原形，Would you like to 接动词原形。",
            "language": "en",
            "words": [
              {
                "text": "How about going for a walk?",
                "explains": "去散步怎么样？",
                "entryId": "sample_patterns_ext_suggestion_invite_suggestion_invite_how_about_going_for_a_walk"
              },
              {
                "text": "Would you like to join us for dinner?",
                "explains": "你愿意来和我们一起吃晚饭吗？",
                "entryId": "sample_patterns_ext_suggestion_invite_suggestion_invite_would_you_like_to_join_us_for_dinner"
              },
              {
                "text": "Why not take a short break?",
                "explains": "为什么不休息一下呢？",
                "entryId": "sample_patterns_ext_suggestion_invite_suggestion_invite_why_not_take_a_short_break"
              },
              {
                "text": "Let us meet at the park tomorrow.",
                "explains": "我们明天在公园见吧。",
                "entryId": "sample_patterns_ext_suggestion_invite_suggestion_invite_let_us_meet_at_the_park_tomorrow"
              },
              {
                "text": "You should try this dish.",
                "explains": "你应该尝尝这道菜。",
                "entryId": "sample_patterns_ext_suggestion_invite_suggestion_invite_you_should_try_this_dish"
              }
            ]
          }
        ]
      },
      {
        "name": "购物餐厅",
        "pages": [
          {
            "keyType": "text",
            "keyValue": "购物餐厅",
            "note": "购物试衣与餐厅点餐的实用句：a table for two 表示两人桌，Keep the change 表示不用找零。",
            "language": "en",
            "words": [
              {
                "text": "Do you have this in a larger size?",
                "explains": "这件有大一号的吗？",
                "entryId": "sample_patterns_ext_shopping_restaurant_shopping_restaurant_do_you_have_this_in_a_larger_size"
              },
              {
                "text": "I would like a table for two.",
                "explains": "我想要一张两人桌。",
                "entryId": "sample_patterns_ext_shopping_restaurant_shopping_restaurant_i_would_like_a_table_for_two"
              },
              {
                "text": "Could we see the menu, please?",
                "explains": "请给我们看一下菜单好吗？",
                "entryId": "sample_patterns_ext_shopping_restaurant_shopping_restaurant_could_we_see_the_menu_please"
              },
              {
                "text": "Keep the change, please.",
                "explains": "不用找零了。",
                "entryId": "sample_patterns_ext_shopping_restaurant_shopping_restaurant_keep_the_change_please"
              },
              {
                "text": "Can I pay by card?",
                "explains": "可以刷卡吗？",
                "entryId": "sample_patterns_ext_shopping_restaurant_shopping_restaurant_can_i_pay_by_card"
              }
            ]
          }
        ]
      },
      {
        "name": "医院症状",
        "pages": [
          {
            "keyType": "text",
            "keyValue": "医院症状",
            "note": "描述身体不适与问诊：have had a sore throat since 表持续至今，hurts 用于身体部位。",
            "language": "en",
            "words": [
              {
                "text": "I have had a sore throat since Monday.",
                "explains": "我从周一开始喉咙痛。",
                "entryId": "sample_patterns_ext_hospital_symptoms_hospital_symptoms_i_have_had_a_sore_throat_since_monday"
              },
              {
                "text": "My stomach hurts after meals.",
                "explains": "我饭后胃疼。",
                "entryId": "sample_patterns_ext_hospital_symptoms_hospital_symptoms_my_stomach_hurts_after_meals"
              },
              {
                "text": "I cannot sleep well these days.",
                "explains": "我这几天睡不好。",
                "entryId": "sample_patterns_ext_hospital_symptoms_hospital_symptoms_i_cannot_sleep_well_these_days"
              },
              {
                "text": "Do I need to take this medicine daily?",
                "explains": "我需要每天吃这个药吗？",
                "entryId": "sample_patterns_ext_hospital_symptoms_hospital_symptoms_do_i_need_to_take_this_medicine_daily"
              },
              {
                "text": "How long will it take to recover?",
                "explains": "恢复需要多久？",
                "entryId": "sample_patterns_ext_hospital_symptoms_hospital_symptoms_how_long_will_it_take_to_recover"
              }
            ]
          }
        ]
      },
      {
        "name": "旅行住宿",
        "pages": [
          {
            "keyType": "text",
            "keyValue": "旅行住宿",
            "note": "入住酒店与出行咨询：reservation under my name 表预订人，check-out 指退房。",
            "language": "en",
            "words": [
              {
                "text": "I have a reservation under my name.",
                "explains": "我用我的名字预订了房间。",
                "entryId": "sample_patterns_ext_travel_lodging_travel_lodging_i_have_a_reservation_under_my_name"
              },
              {
                "text": "Does the room include breakfast?",
                "explains": "房间含早餐吗？",
                "entryId": "sample_patterns_ext_travel_lodging_travel_lodging_does_the_room_include_breakfast"
              },
              {
                "text": "What time is check-out?",
                "explains": "几点退房？",
                "entryId": "sample_patterns_ext_travel_lodging_travel_lodging_what_time_is_check_out"
              },
              {
                "text": "Is there a bus to the airport?",
                "explains": "有去机场的公交吗？",
                "entryId": "sample_patterns_ext_travel_lodging_travel_lodging_is_there_a_bus_to_the_airport"
              },
              {
                "text": "Could you recommend a good hotel?",
                "explains": "你能推荐一家好酒店吗？",
                "entryId": "sample_patterns_ext_travel_lodging_travel_lodging_could_you_recommend_a_good_hotel"
              }
            ]
          }
        ]
      }
    ]
  },
  {
    "name": "高频动词册",
    "desc": "按易混搭配分章：make/do、take/get、keep/hold、bring/send、give/put、turn/look，每页讲用法区别并配原创例句",
    "language": "en",
    "chapters": [
      {
        "name": "make 与 do",
        "pages": [
          {
            "keyType": "text",
            "keyValue": "make 与 do 常见搭配",
            "note": "make 多指「制作、使变成、产生结果」；do 指「从事、完成」任务。make 后常接名词或 make sb do，do 多接工作和活动。",
            "language": "en",
            "words": [
              {
                "text": "make",
                "explains": "v. 做；制作；使",
                "phonetic": "/meɪk/",
                "examples": [
                  {
                    "english": "She made a cake for her friend.",
                    "chinese": "她给朋友做了一个蛋糕。"
                  }
                ],
                "entryId": "sample_verbs_core_ext_make_do_make_do_make"
              },
              {
                "text": "do",
                "explains": "v. 做；从事",
                "phonetic": "/duː/",
                "examples": [
                  {
                    "english": "Please do your homework before dinner.",
                    "chinese": "请晚饭前做完作业。"
                  }
                ],
                "entryId": "sample_verbs_core_ext_make_do_make_do_do"
              },
              {
                "text": "build",
                "explains": "v. 建造；建立",
                "phonetic": "/bɪld/",
                "examples": [
                  {
                    "english": "They plan to build a bridge across the river.",
                    "chinese": "他们计划在河上建一座桥。"
                  }
                ],
                "entryId": "sample_verbs_core_ext_make_do_make_do_build"
              },
              {
                "text": "create",
                "explains": "v. 创造",
                "phonetic": "/kriˈeɪt/",
                "examples": [
                  {
                    "english": "The artist created a new painting.",
                    "chinese": "这位艺术家创作了一幅新画。"
                  }
                ],
                "entryId": "sample_verbs_core_ext_make_do_make_do_create"
              },
              {
                "text": "produce",
                "explains": "v. 生产；制造",
                "phonetic": "/prəˈdjuːs/",
                "examples": [
                  {
                    "english": "This factory produces bicycles.",
                    "chinese": "这家工厂生产自行车。"
                  }
                ],
                "entryId": "sample_verbs_core_ext_make_do_make_do_produce"
              },
              {
                "text": "perform",
                "explains": "v. 表演；执行",
                "phonetic": "/pəˈfɔːm/",
                "examples": [
                  {
                    "english": "The students will perform a short play.",
                    "chinese": "学生们将表演一个小短剧。"
                  }
                ],
                "entryId": "sample_verbs_core_ext_make_do_make_do_perform"
              },
              {
                "text": "prepare",
                "explains": "v. 准备",
                "phonetic": "/prɪˈpeə/",
                "examples": [
                  {
                    "english": "We prepared dinner for six guests.",
                    "chinese": "我们为六位客人准备了晚餐。"
                  }
                ],
                "entryId": "sample_verbs_core_ext_make_do_make_do_prepare"
              },
              {
                "text": "arrange",
                "explains": "v. 安排；整理",
                "phonetic": "/əˈreɪndʒ/",
                "examples": [
                  {
                    "english": "She arranged the books on the shelf.",
                    "chinese": "她把书整理到书架上。"
                  }
                ],
                "entryId": "sample_verbs_core_ext_make_do_make_do_arrange"
              },
              {
                "text": "cause",
                "explains": "v. 引起；导致",
                "phonetic": "/kɔːz/",
                "examples": [
                  {
                    "english": "Heavy rain caused the delay.",
                    "chinese": "大雨导致了延误。"
                  }
                ],
                "entryId": "sample_verbs_core_ext_make_do_make_do_cause"
              },
              {
                "text": "manage",
                "explains": "v. 管理；设法做到",
                "phonetic": "/ˈmænɪdʒ/",
                "examples": [
                  {
                    "english": "She manages a small team.",
                    "chinese": "她管理着一个小团队。"
                  }
                ],
                "entryId": "sample_verbs_core_ext_make_do_make_do_manage"
              }
            ]
          }
        ]
      },
      {
        "name": "take 与 get",
        "pages": [
          {
            "keyType": "text",
            "keyValue": "take 与 get 常见搭配",
            "note": "take 强调「拿起、带走、花费」，get 强调「得到、到达、变得」。take 可接时间，get 后接形容词表状态变化。",
            "language": "en",
            "words": [
              {
                "text": "take",
                "explains": "v. 拿；乘坐；花费",
                "phonetic": "/teɪk/",
                "examples": [
                  {
                    "english": "Please take an umbrella with you.",
                    "chinese": "请带上一把伞。"
                  }
                ],
                "entryId": "sample_verbs_core_ext_take_get_take_get_take"
              },
              {
                "text": "get",
                "explains": "v. 得到；到达；变得",
                "phonetic": "/ɡet/",
                "examples": [
                  {
                    "english": "I got a letter from my cousin.",
                    "chinese": "我收到了表兄的一封信。"
                  }
                ],
                "entryId": "sample_verbs_core_ext_take_get_take_get_get"
              },
              {
                "text": "obtain",
                "explains": "v. 获得（较正式）",
                "phonetic": "/əbˈteɪn/",
                "examples": [
                  {
                    "english": "You must obtain a permit first.",
                    "chinese": "你必须先取得许可证。"
                  }
                ],
                "entryId": "sample_verbs_core_ext_take_get_take_get_obtain"
              },
              {
                "text": "receive",
                "explains": "v. 收到",
                "phonetic": "/rɪˈsiːv/",
                "examples": [
                  {
                    "english": "They received the package this morning.",
                    "chinese": "他们今早收到了包裹。"
                  }
                ],
                "entryId": "sample_verbs_core_ext_take_get_take_get_receive"
              },
              {
                "text": "fetch",
                "explains": "v. 去取来",
                "phonetic": "/fetʃ/",
                "examples": [
                  {
                    "english": "Could you fetch me some water?",
                    "chinese": "你能去给我取点水吗？"
                  }
                ],
                "entryId": "sample_verbs_core_ext_take_get_take_get_fetch"
              },
              {
                "text": "grab",
                "explains": "v. 抓起；匆忙拿",
                "phonetic": "/ɡræb/",
                "examples": [
                  {
                    "english": "He grabbed his bag and ran out.",
                    "chinese": "他抓起包跑了出去。"
                  }
                ],
                "entryId": "sample_verbs_core_ext_take_get_take_get_grab"
              },
              {
                "text": "pick",
                "explains": "v. 挑选；摘",
                "phonetic": "/pɪk/",
                "examples": [
                  {
                    "english": "She picked a few fresh apples.",
                    "chinese": "她摘了几个新鲜苹果。"
                  }
                ],
                "entryId": "sample_verbs_core_ext_take_get_take_get_pick"
              },
              {
                "text": "collect",
                "explains": "v. 收集",
                "phonetic": "/kəˈlekt/",
                "examples": [
                  {
                    "english": "The children collected fallen leaves.",
                    "chinese": "孩子们收集了落叶。"
                  }
                ],
                "entryId": "sample_verbs_core_ext_take_get_take_get_collect"
              },
              {
                "text": "capture",
                "explains": "v. 捕捉；记录",
                "phonetic": "/ˈkæptʃə/",
                "examples": [
                  {
                    "english": "The photo captured a quiet street.",
                    "chinese": "这张照片拍下了一条安静的街道。"
                  }
                ],
                "entryId": "sample_verbs_core_ext_take_get_take_get_capture"
              },
              {
                "text": "earn",
                "explains": "v. 赚得；获得",
                "phonetic": "/ɜːn/",
                "examples": [
                  {
                    "english": "He earns money by fixing bikes.",
                    "chinese": "他靠修自行车赚钱。"
                  }
                ],
                "entryId": "sample_verbs_core_ext_take_get_take_get_earn"
              }
            ]
          }
        ]
      },
      {
        "name": "keep 与 hold",
        "pages": [
          {
            "keyType": "text",
            "keyValue": "keep 与 hold 常见搭配",
            "note": "keep 强调「保持状态、持续拥有」，hold 强调「用手握住、托住、举行」。maintain 偏维护，retain 偏留住，preserve 偏保护。",
            "language": "en",
            "words": [
              {
                "text": "keep",
                "explains": "v. 保持；保留",
                "phonetic": "/kiːp/",
                "examples": [
                  {
                    "english": "Keep the door closed, please.",
                    "chinese": "请把门关着。"
                  }
                ],
                "entryId": "sample_verbs_core_ext_keep_hold_keep_hold_keep"
              },
              {
                "text": "hold",
                "explains": "v. 握住；举行",
                "phonetic": "/həʊld/",
                "examples": [
                  {
                    "english": "She held the cup carefully.",
                    "chinese": "她小心地端着杯子。"
                  }
                ],
                "entryId": "sample_verbs_core_ext_keep_hold_keep_hold_hold"
              },
              {
                "text": "maintain",
                "explains": "v. 维持；保养",
                "phonetic": "/meɪnˈteɪn/",
                "examples": [
                  {
                    "english": "It is hard to maintain a routine.",
                    "chinese": "保持规律很不容易。"
                  }
                ],
                "entryId": "sample_verbs_core_ext_keep_hold_keep_hold_maintain"
              },
              {
                "text": "retain",
                "explains": "v. 保留；记住",
                "phonetic": "/rɪˈteɪn/",
                "examples": [
                  {
                    "english": "The school retains its old building.",
                    "chinese": "学校保留了老建筑。"
                  }
                ],
                "entryId": "sample_verbs_core_ext_keep_hold_keep_hold_retain"
              },
              {
                "text": "preserve",
                "explains": "v. 保存；保护",
                "phonetic": "/prɪˈzɜːv/",
                "examples": [
                  {
                    "english": "We should preserve food in the fridge.",
                    "chinese": "我们应该把食物放在冰箱里保存。"
                  }
                ],
                "entryId": "sample_verbs_core_ext_keep_hold_keep_hold_preserve"
              },
              {
                "text": "store",
                "explains": "v. 储存",
                "phonetic": "/stɔː/",
                "examples": [
                  {
                    "english": "Store the seeds in a dry box.",
                    "chinese": "把种子储存在干燥的盒子里。"
                  }
                ],
                "entryId": "sample_verbs_core_ext_keep_hold_keep_hold_store"
              },
              {
                "text": "protect",
                "explains": "v. 保护",
                "phonetic": "/prəˈtekt/",
                "examples": [
                  {
                    "english": "Wear gloves to protect your hands.",
                    "chinese": "戴上手套保护双手。"
                  }
                ],
                "entryId": "sample_verbs_core_ext_keep_hold_keep_hold_protect"
              },
              {
                "text": "reserve",
                "explains": "v. 预订；保留",
                "phonetic": "/rɪˈzɜːv/",
                "examples": [
                  {
                    "english": "We reserved two seats by the window.",
                    "chinese": "我们订了靠窗的两个座位。"
                  }
                ],
                "entryId": "sample_verbs_core_ext_keep_hold_keep_hold_reserve"
              },
              {
                "text": "save",
                "explains": "v. 节省；拯救",
                "phonetic": "/seɪv/",
                "examples": [
                  {
                    "english": "Using warm water saves energy.",
                    "chinese": "用温水能节省能源。"
                  }
                ],
                "entryId": "sample_verbs_core_ext_keep_hold_keep_hold_save"
              },
              {
                "text": "guard",
                "explains": "v. 守卫；看守",
                "phonetic": "/ɡɑːd/",
                "examples": [
                  {
                    "english": "Two dogs guard the gate at night.",
                    "chinese": "夜里两只狗看守大门。"
                  }
                ],
                "entryId": "sample_verbs_core_ext_keep_hold_keep_hold_guard"
              }
            ]
          }
        ]
      },
      {
        "name": "bring 与 send",
        "pages": [
          {
            "keyType": "text",
            "keyValue": "bring 与 send 常见搭配",
            "note": "bring 是「带来（朝向说话处）」，take 是「带走」；send 强调通过邮寄或传递送达，deliver 强调送到目的地。",
            "language": "en",
            "words": [
              {
                "text": "bring",
                "explains": "v. 带来",
                "phonetic": "/brɪŋ/",
                "examples": [
                  {
                    "english": "Please bring your notes to class.",
                    "chinese": "请把笔记带到课堂。"
                  }
                ],
                "entryId": "sample_verbs_core_ext_bring_send_bring_send_bring"
              },
              {
                "text": "send",
                "explains": "v. 寄送；派遣",
                "phonetic": "/send/",
                "examples": [
                  {
                    "english": "I will send the file this evening.",
                    "chinese": "我今晚把文件发过去。"
                  }
                ],
                "entryId": "sample_verbs_core_ext_bring_send_bring_send_send"
              },
              {
                "text": "deliver",
                "explains": "v. 递送",
                "phonetic": "/dɪˈlɪvə/",
                "examples": [
                  {
                    "english": "The shop delivers goods in the morning.",
                    "chinese": "商店上午送货。"
                  }
                ],
                "entryId": "sample_verbs_core_ext_bring_send_bring_send_deliver"
              },
              {
                "text": "hand",
                "explains": "v. 递给",
                "phonetic": "/hænd/",
                "examples": [
                  {
                    "english": "He handed me the receipt.",
                    "chinese": "他把收据递给我。"
                  }
                ],
                "entryId": "sample_verbs_core_ext_bring_send_bring_send_hand"
              },
              {
                "text": "pass",
                "explains": "v. 递过去；经过",
                "phonetic": "/pɑːs/",
                "examples": [
                  {
                    "english": "Could you pass me the salt?",
                    "chinese": "能把盐递给我吗？"
                  }
                ],
                "entryId": "sample_verbs_core_ext_bring_send_bring_send_pass"
              },
              {
                "text": "return",
                "explains": "v. 归还；返回",
                "phonetic": "/rɪˈtɜːn/",
                "examples": [
                  {
                    "english": "You must return the book on Friday.",
                    "chinese": "你必须在周五归还这本书。"
                  }
                ],
                "entryId": "sample_verbs_core_ext_bring_send_bring_send_return"
              },
              {
                "text": "offer",
                "explains": "v. 提供；主动给予",
                "phonetic": "/ˈɒfə/",
                "examples": [
                  {
                    "english": "They offered us a ride home.",
                    "chinese": "他们提出开车送我们回家。"
                  }
                ],
                "entryId": "sample_verbs_core_ext_bring_send_bring_send_offer"
              },
              {
                "text": "supply",
                "explains": "v. 供应",
                "phonetic": "/səˈplaɪ/",
                "examples": [
                  {
                    "english": "The farm supplies fresh milk.",
                    "chinese": "这家农场供应新鲜牛奶。"
                  }
                ],
                "entryId": "sample_verbs_core_ext_bring_send_bring_send_supply"
              },
              {
                "text": "carry",
                "explains": "v. 携带",
                "phonetic": "/ˈkæri/",
                "examples": [
                  {
                    "english": "She carried the box upstairs.",
                    "chinese": "她把箱子搬上楼。"
                  }
                ],
                "entryId": "sample_verbs_core_ext_bring_send_bring_send_carry"
              },
              {
                "text": "transfer",
                "explains": "v. 转移；换乘",
                "phonetic": "/trænsˈfɜː/",
                "examples": [
                  {
                    "english": "We transfer to another train at noon.",
                    "chinese": "我们中午换乘另一趟火车。"
                  }
                ],
                "entryId": "sample_verbs_core_ext_bring_send_bring_send_transfer"
              }
            ]
          }
        ]
      },
      {
        "name": "give 与 put",
        "pages": [
          {
            "keyType": "text",
            "keyValue": "give 与 put 常见搭配",
            "note": "give 是「给予」，put/set/place 都表「放置」：put 最口语，set 偏摆放或设置，place 更正式；lay 强调平放铺开。",
            "language": "en",
            "words": [
              {
                "text": "give",
                "explains": "v. 给",
                "phonetic": "/ɡɪv/",
                "examples": [
                  {
                    "english": "She gave him a warm smile.",
                    "chinese": "她给了他一个温暖的微笑。"
                  }
                ],
                "entryId": "sample_verbs_core_ext_give_put_give_put_give"
              },
              {
                "text": "put",
                "explains": "v. 放",
                "phonetic": "/pʊt/",
                "examples": [
                  {
                    "english": "Put the keys on the table.",
                    "chinese": "把钥匙放在桌上。"
                  }
                ],
                "entryId": "sample_verbs_core_ext_give_put_give_put_put"
              },
              {
                "text": "set",
                "explains": "v. 设置；摆放",
                "phonetic": "/set/",
                "examples": [
                  {
                    "english": "Set the alarm for seven.",
                    "chinese": "把闹钟设到七点。"
                  }
                ],
                "entryId": "sample_verbs_core_ext_give_put_give_put_set"
              },
              {
                "text": "place",
                "explains": "v. 放置（较正式）",
                "phonetic": "/pleɪs/",
                "examples": [
                  {
                    "english": "Place the bowl in the center.",
                    "chinese": "把碗放在中央。"
                  }
                ],
                "entryId": "sample_verbs_core_ext_give_put_give_put_place"
              },
              {
                "text": "lay",
                "explains": "v. 铺设；平放",
                "phonetic": "/leɪ/",
                "examples": [
                  {
                    "english": "He laid the cloth over the table.",
                    "chinese": "他把布铺在桌上。"
                  }
                ],
                "entryId": "sample_verbs_core_ext_give_put_give_put_lay"
              },
              {
                "text": "drop",
                "explains": "v. 掉落；放下",
                "phonetic": "/drɒp/",
                "examples": [
                  {
                    "english": "Do not drop the glass.",
                    "chinese": "别把玻璃杯摔了。"
                  }
                ],
                "entryId": "sample_verbs_core_ext_give_put_give_put_drop"
              },
              {
                "text": "leave",
                "explains": "v. 留下；离开",
                "phonetic": "/liːv/",
                "examples": [
                  {
                    "english": "Leave the ticket on the desk.",
                    "chinese": "把票留在桌上。"
                  }
                ],
                "entryId": "sample_verbs_core_ext_give_put_give_put_leave"
              },
              {
                "text": "lend",
                "explains": "v. 借出",
                "phonetic": "/lend/",
                "examples": [
                  {
                    "english": "Can you lend me a pen?",
                    "chinese": "你能借我一支笔吗？"
                  }
                ],
                "entryId": "sample_verbs_core_ext_give_put_give_put_lend"
              },
              {
                "text": "donate",
                "explains": "v. 捐赠",
                "phonetic": "/dəʊˈneɪt/",
                "examples": [
                  {
                    "english": "They donated books to the village school.",
                    "chinese": "他们向村校捐赠了书籍。"
                  }
                ],
                "entryId": "sample_verbs_core_ext_give_put_give_put_donate"
              },
              {
                "text": "insert",
                "explains": "v. 插入",
                "phonetic": "/ɪnˈsɜːt/",
                "examples": [
                  {
                    "english": "Insert the card into the machine.",
                    "chinese": "把卡插入机器。"
                  }
                ],
                "entryId": "sample_verbs_core_ext_give_put_give_put_insert"
              }
            ]
          }
        ]
      },
      {
        "name": "turn 与 look",
        "pages": [
          {
            "keyType": "text",
            "keyValue": "turn 与 look 常见搭配",
            "note": "turn 表转动或转变，look 强调有意识地看，watch 强调观看过程，stare 是盯着看，glance 是快速一瞥，notice 是注意到。",
            "language": "en",
            "words": [
              {
                "text": "turn",
                "explains": "v. 转动；转变",
                "phonetic": "/tɜːn/",
                "examples": [
                  {
                    "english": "Turn right at the next corner.",
                    "chinese": "在下一个路口右转。"
                  }
                ],
                "entryId": "sample_verbs_core_ext_turn_look_turn_look_turn"
              },
              {
                "text": "look",
                "explains": "v. 看",
                "phonetic": "/lʊk/",
                "examples": [
                  {
                    "english": "Look at the map before you go.",
                    "chinese": "出发前看看地图。"
                  }
                ],
                "entryId": "sample_verbs_core_ext_turn_look_turn_look_look"
              },
              {
                "text": "watch",
                "explains": "v. 观看；注视",
                "phonetic": "/wɒtʃ/",
                "examples": [
                  {
                    "english": "We watched the match together.",
                    "chinese": "我们一起看了比赛。"
                  }
                ],
                "entryId": "sample_verbs_core_ext_turn_look_turn_look_watch"
              },
              {
                "text": "stare",
                "explains": "v. 盯着看",
                "phonetic": "/steə/",
                "examples": [
                  {
                    "english": "It is rude to stare at strangers.",
                    "chinese": "盯着陌生人看是不礼貌的。"
                  }
                ],
                "entryId": "sample_verbs_core_ext_turn_look_turn_look_stare"
              },
              {
                "text": "glance",
                "explains": "v. 瞥一眼",
                "phonetic": "/ɡlɑːns/",
                "examples": [
                  {
                    "english": "She glanced at her watch.",
                    "chinese": "她瞥了一眼手表。"
                  }
                ],
                "entryId": "sample_verbs_core_ext_turn_look_turn_look_glance"
              },
              {
                "text": "notice",
                "explains": "v. 注意到",
                "phonetic": "/ˈnəʊtɪs/",
                "examples": [
                  {
                    "english": "I noticed a small change in his voice.",
                    "chinese": "我注意到他的声音有些变化。"
                  }
                ],
                "entryId": "sample_verbs_core_ext_turn_look_turn_look_notice"
              },
              {
                "text": "observe",
                "explains": "v. 观察",
                "phonetic": "/əbˈzɜːv/",
                "examples": [
                  {
                    "english": "Scientists observe the stars at night.",
                    "chinese": "科学家在夜间观察星星。"
                  }
                ],
                "entryId": "sample_verbs_core_ext_turn_look_turn_look_observe"
              },
              {
                "text": "focus",
                "explains": "v. 集中；聚焦",
                "phonetic": "/ˈfəʊkəs/",
                "examples": [
                  {
                    "english": "Focus on one task at a time.",
                    "chinese": "一次专注一项任务。"
                  }
                ],
                "entryId": "sample_verbs_core_ext_turn_look_turn_look_focus"
              },
              {
                "text": "review",
                "explains": "v. 复习；回顾",
                "phonetic": "/rɪˈvjuː/",
                "examples": [
                  {
                    "english": "Review your notes before the test.",
                    "chinese": "考试前复习笔记。"
                  }
                ],
                "entryId": "sample_verbs_core_ext_turn_look_turn_look_review"
              },
              {
                "text": "examine",
                "explains": "v. 检查",
                "phonetic": "/ɪɡˈzæmɪn/",
                "examples": [
                  {
                    "english": "The doctor examined my eyes.",
                    "chinese": "医生检查了我的眼睛。"
                  }
                ],
                "entryId": "sample_verbs_core_ext_turn_look_turn_look_examine"
              }
            ]
          }
        ]
      }
    ]
  },
  {
    "name": "易混词与形近词册",
    "desc": "6 页 30 组高频易混词：形近词、易混动词、易混形容词与名词，每词附辨析笔记与原创例句",
    "language": "en",
    "chapters": [
      {
        "name": "形近词辨析",
        "pages": [
          {
            "keyType": "text",
            "keyValue": "affect 与 effect 等形近词",
            "note": "形近词拼写只差一两个字母，词性和意思却不同。先看例句中的词性，再记住整组搭配。",
            "language": "en",
            "words": [
              {
                "text": "affect",
                "explains": "v. 影响；感动",
                "phonetic": "/əˈfekt/",
                "note": "affect 多作动词「影响」；effect 多作名词「效果」，如 have an effect on。",
                "examples": [
                  {
                    "english": "Lack of sleep can affect your memory.",
                    "chinese": "睡眠不足会影响记忆。"
                  }
                ],
                "entryId": "sample_confuse_ext_similar_spelling_affect_effect_affect"
              },
              {
                "text": "adopt",
                "explains": "v. 采用；收养",
                "phonetic": "/əˈdɒpt/",
                "note": "adopt 是「采用/收养」；adapt 是「适应/改编」，注意元音位置不同。",
                "examples": [
                  {
                    "english": "The team adopted a new method.",
                    "chinese": "团队采用了新方法。"
                  }
                ],
                "entryId": "sample_confuse_ext_similar_spelling_affect_effect_adopt"
              },
              {
                "text": "principal",
                "explains": "adj. 主要的；n. 校长",
                "phonetic": "/ˈprɪnsəpl/",
                "note": "principal 指「主要/校长」；principle 是「原则」，词尾不同。",
                "examples": [
                  {
                    "english": "The principal idea is easy to follow.",
                    "chinese": "主要观点很容易理解。"
                  }
                ],
                "entryId": "sample_confuse_ext_similar_spelling_affect_effect_principal"
              },
              {
                "text": "desert",
                "explains": "n. 沙漠；v. 抛弃",
                "phonetic": "/ˈdezət/",
                "note": "desert 是「沙漠」；dessert 多一个 s，是「甜点」。",
                "examples": [
                  {
                    "english": "They crossed the desert by camel.",
                    "chinese": "他们骑骆驼穿越沙漠。"
                  }
                ],
                "entryId": "sample_confuse_ext_similar_spelling_affect_effect_desert"
              },
              {
                "text": "quiet",
                "explains": "adj. 安静的",
                "phonetic": "/ˈkwaɪət/",
                "note": "quiet 是「安静」；quite 是「相当」，结尾字母顺序不同。",
                "examples": [
                  {
                    "english": "The library stays quiet in the morning.",
                    "chinese": "图书馆早上很安静。"
                  }
                ],
                "entryId": "sample_confuse_ext_similar_spelling_affect_effect_quiet"
              }
            ]
          },
          {
            "keyType": "text",
            "keyValue": "diary 与 dairy 等形近词",
            "note": "继续区分拼写相近、读音易混的词。注意字母顺序与结尾形式，记词时连同短语一起记。",
            "language": "en",
            "words": [
              {
                "text": "adapt",
                "explains": "v. 适应；改编",
                "phonetic": "/əˈdæpt/",
                "note": "adapt 是「适应/改编」；adopt 是「采用」，注意 o 与 a 的位置。",
                "examples": [
                  {
                    "english": "Children adapt quickly to new schools.",
                    "chinese": "孩子们很快适应新学校。"
                  }
                ],
                "entryId": "sample_confuse_ext_similar_spelling_diary_dairy_adapt"
              },
              {
                "text": "diary",
                "explains": "n. 日记",
                "phonetic": "/ˈdaɪəri/",
                "note": "diary 是「日记」；dairy 是「乳制品」，字母次序不同。",
                "examples": [
                  {
                    "english": "She writes in her diary every night.",
                    "chinese": "她每晚写日记。"
                  }
                ],
                "entryId": "sample_confuse_ext_similar_spelling_diary_dairy_diary"
              },
              {
                "text": "weather",
                "explains": "n. 天气",
                "phonetic": "/ˈweðə/",
                "note": "weather 是「天气」；whether 是「是否」，结尾不同。",
                "examples": [
                  {
                    "english": "The weather changes quickly in spring.",
                    "chinese": "春天天气变化快。"
                  }
                ],
                "entryId": "sample_confuse_ext_similar_spelling_diary_dairy_weather"
              },
              {
                "text": "loose",
                "explains": "adj. 松的",
                "phonetic": "/luːs/",
                "note": "loose 是形容词「松的」；lose 是动词「丢失」，少一个 o。",
                "examples": [
                  {
                    "english": "This button is loose on my coat.",
                    "chinese": "我外套上这颗扣子松了。"
                  }
                ],
                "entryId": "sample_confuse_ext_similar_spelling_diary_dairy_loose"
              },
              {
                "text": "principle",
                "explains": "n. 原则",
                "phonetic": "/ˈprɪnsəpl/",
                "note": "principle 是「原则」；principal 是「主要/校长」。",
                "examples": [
                  {
                    "english": "Honesty is an important principle.",
                    "chinese": "诚实是重要原则。"
                  }
                ],
                "entryId": "sample_confuse_ext_similar_spelling_diary_dairy_principle"
              }
            ]
          }
        ]
      },
      {
        "name": "易混动词",
        "pages": [
          {
            "keyType": "text",
            "keyValue": "borrow 与 lend 等易混动词",
            "note": "这些动词中文都译成「借」「躺」「升起」等，关键区别在动作方向与是否及物。",
            "language": "en",
            "words": [
              {
                "text": "borrow",
                "explains": "v. 借入",
                "phonetic": "/ˈbɒrəʊ/",
                "note": "borrow 是「借入」，常与 from 连用；lend 是「借出」，常与 to 连用。",
                "examples": [
                  {
                    "english": "I borrowed a book from the library.",
                    "chinese": "我从图书馆借了一本书。"
                  }
                ],
                "entryId": "sample_confuse_ext_confusing_verbs_borrow_lend_borrow"
              },
              {
                "text": "lie",
                "explains": "v. 躺；撒谎",
                "phonetic": "/laɪ/",
                "note": "lie 作「躺」时过去式是 lay；作「放」的 lay 过去式是 laid。",
                "examples": [
                  {
                    "english": "He likes to lie on the grass.",
                    "chinese": "他喜欢躺在草地上。"
                  }
                ],
                "entryId": "sample_confuse_ext_confusing_verbs_borrow_lend_lie"
              },
              {
                "text": "rise",
                "explains": "v. 上升",
                "phonetic": "/raɪz/",
                "note": "rise 不及物，后面不接宾语；raise 及物，必须接宾语。",
                "examples": [
                  {
                    "english": "The sun rises in the east.",
                    "chinese": "太阳从东方升起。"
                  }
                ],
                "entryId": "sample_confuse_ext_confusing_verbs_borrow_lend_rise"
              },
              {
                "text": "sit",
                "explains": "v. 坐",
                "phonetic": "/sɪt/",
                "note": "sit 是不及物动词「坐」；set 是及物动词「放置」，拼写和过去式都不同。",
                "examples": [
                  {
                    "english": "Please sit down by the window.",
                    "chinese": "请靠窗坐下。"
                  }
                ],
                "entryId": "sample_confuse_ext_confusing_verbs_borrow_lend_sit"
              },
              {
                "text": "hear",
                "explains": "v. 听见",
                "phonetic": "/hɪə/",
                "note": "hear 强调听见的结果；listen 强调听的动作，常与 to 连用。",
                "examples": [
                  {
                    "english": "Can you hear the music outside?",
                    "chinese": "你能听见外面的音乐吗？"
                  }
                ],
                "entryId": "sample_confuse_ext_confusing_verbs_borrow_lend_hear"
              }
            ]
          },
          {
            "keyType": "text",
            "keyValue": "raise 与 lay 等易混动词",
            "note": "继续区分及物与不及物、动作与结果。记动词时同时记住过去式和常见介词。",
            "language": "en",
            "words": [
              {
                "text": "raise",
                "explains": "v. 举起；提高",
                "phonetic": "/reɪz/",
                "note": "raise 及物，后接宾语；rise 不及物，表示自行上升。",
                "examples": [
                  {
                    "english": "Raise your hand if you know.",
                    "chinese": "知道的话请举手。"
                  }
                ],
                "entryId": "sample_confuse_ext_confusing_verbs_raise_lay_raise"
              },
              {
                "text": "lay",
                "explains": "v. 放置；铺设",
                "phonetic": "/leɪ/",
                "note": "lay 过去式是 laid；lie（躺）的过去式才是 lay。",
                "examples": [
                  {
                    "english": "She laid the papers on the desk.",
                    "chinese": "她把文件放在桌上。"
                  }
                ],
                "entryId": "sample_confuse_ext_confusing_verbs_raise_lay_lay"
              },
              {
                "text": "listen",
                "explains": "v. 听（动作）",
                "phonetic": "/ˈlɪsn/",
                "note": "listen 常与 to 连用，强调动作；hear 强调听到结果。",
                "examples": [
                  {
                    "english": "Listen to the teacher carefully.",
                    "chinese": "认真听老师讲。"
                  }
                ],
                "entryId": "sample_confuse_ext_confusing_verbs_raise_lay_listen"
              },
              {
                "text": "lose",
                "explains": "v. 丢失；输",
                "phonetic": "/luːz/",
                "note": "lose 是动词「丢失/输」；loose 是形容词「松的」。",
                "examples": [
                  {
                    "english": "Do not lose your ticket.",
                    "chinese": "别丢票。"
                  }
                ],
                "entryId": "sample_confuse_ext_confusing_verbs_raise_lay_lose"
              },
              {
                "text": "fall",
                "explains": "v. 落下；跌倒",
                "phonetic": "/fɔːl/",
                "note": "fall 不及物，fall down 表跌倒；过去式是 fell。",
                "examples": [
                  {
                    "english": "Leaves fall in autumn.",
                    "chinese": "秋天树叶飘落。"
                  }
                ],
                "entryId": "sample_confuse_ext_confusing_verbs_raise_lay_fall"
              }
            ]
          }
        ]
      },
      {
        "name": "易混形容词与名词",
        "pages": [
          {
            "keyType": "text",
            "keyValue": "economic 与 economical 等易混词",
            "note": "同一词根加不同后缀，意思分得更细：有的讲性质，有的讲节省，有的讲范围。",
            "language": "en",
            "words": [
              {
                "text": "economic",
                "explains": "adj. 经济的",
                "phonetic": "/ˌiːkəˈnɒmɪk/",
                "note": "economic 侧重「经济的」；economical 侧重「节省的、划算的」。",
                "examples": [
                  {
                    "english": "The country faces economic pressure.",
                    "chinese": "国家面临经济压力。"
                  }
                ],
                "entryId": "sample_confuse_ext_confusing_adjectives_economic_economical_economic"
              },
              {
                "text": "sensible",
                "explains": "adj. 明智的",
                "phonetic": "/ˈsensəbl/",
                "note": "sensible 是「明智的」；sensitive 是「敏感的」。",
                "examples": [
                  {
                    "english": "It was a sensible choice to wait.",
                    "chinese": "等等是明智的选择。"
                  }
                ],
                "entryId": "sample_confuse_ext_confusing_adjectives_economic_economical_sensible"
              },
              {
                "text": "historic",
                "explains": "adj. 有历史意义的",
                "phonetic": "/hɪˈstɒrɪk/",
                "note": "historic 表示「有历史意义的」；historical 表示「历史的、与历史有关的」。",
                "examples": [
                  {
                    "english": "They signed the historic agreement today.",
                    "chinese": "他们今天签署了具有历史意义的协议。"
                  }
                ],
                "entryId": "sample_confuse_ext_confusing_adjectives_economic_economical_historic"
              },
              {
                "text": "considerable",
                "explains": "adj. 相当大的",
                "phonetic": "/kənˈsɪdərəbl/",
                "note": "considerate 是「体贴的」；considerable 是「相当大的」，词尾不同。",
                "examples": [
                  {
                    "english": "The project took a considerable amount of time.",
                    "chinese": "这个项目花了相当多时间。"
                  }
                ],
                "entryId": "sample_confuse_ext_confusing_adjectives_economic_economical_considerable"
              },
              {
                "text": "imaginary",
                "explains": "adj. 想象中的",
                "phonetic": "/ɪˈmædʒɪnəri/",
                "note": "imaginary 是「虚构的」；imaginative 是「富有想象力的」。",
                "examples": [
                  {
                    "english": "The child told stories about an imaginary friend.",
                    "chinese": "孩子讲着虚构朋友的故事。"
                  }
                ],
                "entryId": "sample_confuse_ext_confusing_adjectives_economic_economical_imaginary"
              }
            ]
          },
          {
            "keyType": "text",
            "keyValue": "personal 与 personnel 等易混词",
            "note": "最后一组易混词常出现在正式文体，注意名词、形容词词性及多出的字母。",
            "language": "en",
            "words": [
              {
                "text": "personal",
                "explains": "adj. 个人的",
                "phonetic": "/ˈpɜːsənl/",
                "note": "personal 是「个人的」；personnel 是「人员」，多一个 n。",
                "examples": [
                  {
                    "english": "This is my personal notebook.",
                    "chinese": "这是我的个人笔记本。"
                  }
                ],
                "entryId": "sample_confuse_ext_confusing_adjectives_personal_personnel_personal"
              },
              {
                "text": "industrial",
                "explains": "adj. 工业的",
                "phonetic": "/ɪnˈdʌstriəl/",
                "note": "industrial 是「工业的」；industrious 是「勤奋的」。",
                "examples": [
                  {
                    "english": "The city has a large industrial area.",
                    "chinese": "这座城市有大片工业区。"
                  }
                ],
                "entryId": "sample_confuse_ext_confusing_adjectives_personal_personnel_industrial"
              },
              {
                "text": "successful",
                "explains": "adj. 成功的",
                "phonetic": "/səkˈsesfl/",
                "note": "successful 是「成功的」；successive 是「连续的」。",
                "examples": [
                  {
                    "english": "She is a successful designer.",
                    "chinese": "她是一位成功的设计师。"
                  }
                ],
                "entryId": "sample_confuse_ext_confusing_adjectives_personal_personnel_successful"
              },
              {
                "text": "valuable",
                "explains": "adj. 有价值的",
                "phonetic": "/ˈvæljuəbl/",
                "note": "valuable 是「有价值的」；invaluable 是「非常宝贵的」，不是否定意思。",
                "examples": [
                  {
                    "english": "This old map is very valuable.",
                    "chinese": "这张旧地图很有价值。"
                  }
                ],
                "entryId": "sample_confuse_ext_confusing_adjectives_personal_personnel_valuable"
              },
              {
                "text": "continuous",
                "explains": "adj. 持续的",
                "phonetic": "/kənˈtɪnjuəs/",
                "note": "continuous 强调不间断；continual 强调反复发生。",
                "examples": [
                  {
                    "english": "The machine made a continuous noise.",
                    "chinese": "机器发出连续的噪音。"
                  }
                ],
                "entryId": "sample_confuse_ext_confusing_adjectives_personal_personnel_continuous"
              }
            ]
          }
        ]
      }
    ]
  },
  {
    "name": "词形变化与不规则变化册",
    "desc": "名词复数规则与不规则变化、比较级规则与不规则变化、常见不规则动词三态，以及动词变名词和形容词变副词",
    "language": "en",
    "chapters": [
      {
        "name": "名词复数变化",
        "pages": [
          {
            "keyType": "text",
            "keyValue": "名词复数 · 规则变化",
            "note": "规则复数并非只加 -s：以 s/x/ch 结尾加 -es，辅音字母 + y 变 i 加 -es，部分 -f/-fe 变 -ves。",
            "language": "en",
            "words": [
              {
                "text": "box",
                "explains": "n. 箱子【复数 boxes】",
                "phonetic": "/bɒks/",
                "note": "变化形态：box → boxes（以 x 结尾加 -es）",
                "examples": [
                  {
                    "english": "Two boxes of books arrived today.",
                    "chinese": "今天来了两箱书。"
                  }
                ],
                "entryId": "sample_forms_ext_noun_plurals_noun_plural_regular_box"
              },
              {
                "text": "bus",
                "explains": "n. 公共汽车【复数 buses】",
                "phonetic": "/bʌs/",
                "note": "变化形态：bus → buses（以 s 结尾加 -es）",
                "examples": [
                  {
                    "english": "The buses run every ten minutes.",
                    "chinese": "公交车每十分钟一班。"
                  }
                ],
                "entryId": "sample_forms_ext_noun_plurals_noun_plural_regular_bus"
              },
              {
                "text": "city",
                "explains": "n. 城市【复数 cities】",
                "phonetic": "/ˈsɪti/",
                "note": "变化形态：city → cities（辅音字母 + y 变 i 加 -es）",
                "examples": [
                  {
                    "english": "Many cities have similar problems.",
                    "chinese": "许多城市有类似问题。"
                  }
                ],
                "entryId": "sample_forms_ext_noun_plurals_noun_plural_regular_city"
              },
              {
                "text": "leaf",
                "explains": "n. 叶子【复数 leaves】",
                "phonetic": "/liːf/",
                "note": "变化形态：leaf → leaves（-f 变 -ves）",
                "examples": [
                  {
                    "english": "The leaves turn yellow in autumn.",
                    "chinese": "秋天叶子变黄。"
                  }
                ],
                "entryId": "sample_forms_ext_noun_plurals_noun_plural_regular_leaf"
              },
              {
                "text": "knife",
                "explains": "n. 刀【复数 knives】",
                "phonetic": "/naɪf/",
                "note": "变化形态：knife → knives（-fe 变 -ves）",
                "examples": [
                  {
                    "english": "The knives need sharpening.",
                    "chinese": "这些刀需要磨。"
                  }
                ],
                "entryId": "sample_forms_ext_noun_plurals_noun_plural_regular_knife"
              },
              {
                "text": "tomato",
                "explains": "n. 番茄【复数 tomatoes】",
                "phonetic": "/təˈmɑːtəʊ/",
                "note": "变化形态：tomato → tomatoes（以 o 结尾加 -es）",
                "examples": [
                  {
                    "english": "We picked ripe tomatoes.",
                    "chinese": "我们摘了成熟的西红柿。"
                  }
                ],
                "entryId": "sample_forms_ext_noun_plurals_noun_plural_regular_tomato"
              },
              {
                "text": "hero",
                "explains": "n. 英雄【复数 heroes】",
                "phonetic": "/ˈhɪərəʊ/",
                "note": "变化形态：hero → heroes（以 o 结尾加 -es）",
                "examples": [
                  {
                    "english": "The firemen were heroes that day.",
                    "chinese": "那天消防员是英雄。"
                  }
                ],
                "entryId": "sample_forms_ext_noun_plurals_noun_plural_regular_hero"
              },
              {
                "text": "baby",
                "explains": "n. 婴儿【复数 babies】",
                "phonetic": "/ˈbeɪbi/",
                "note": "变化形态：baby → babies（辅音字母 + y 变 i 加 -es）",
                "examples": [
                  {
                    "english": "The babies slept peacefully.",
                    "chinese": "婴儿们睡得很安稳。"
                  }
                ],
                "entryId": "sample_forms_ext_noun_plurals_noun_plural_regular_baby"
              },
              {
                "text": "watch",
                "explains": "n. 手表【复数 watches】",
                "phonetic": "/wɒtʃ/",
                "note": "变化形态：watch → watches（以 ch 结尾加 -es）",
                "examples": [
                  {
                    "english": "My watch is five minutes fast.",
                    "chinese": "我的表快了五分钟。"
                  }
                ],
                "entryId": "sample_forms_ext_noun_plurals_noun_plural_regular_watch"
              },
              {
                "text": "party",
                "explains": "n. 聚会【复数 parties】",
                "phonetic": "/ˈpɑːti/",
                "note": "变化形态：party → parties（辅音字母 + y 变 i 加 -es）",
                "examples": [
                  {
                    "english": "They held two parties this month.",
                    "chinese": "他们这个月办了两场聚会。"
                  }
                ],
                "entryId": "sample_forms_ext_noun_plurals_noun_plural_regular_party"
              }
            ]
          },
          {
            "keyType": "text",
            "keyValue": "名词复数 · 不规则变化",
            "note": "不规则复数要整组记：元音变化（man → men）、-en 后缀（child → children）、单复数同形（sheep/deer）以及外来词复数。",
            "language": "en",
            "words": [
              {
                "text": "man",
                "explains": "n. 男人【复数 men】",
                "phonetic": "/mæn/",
                "note": "变化形态：man → men（元音字母 a 变 e）",
                "examples": [
                  {
                    "english": "Two men repaired the roof.",
                    "chinese": "两个男人修了屋顶。"
                  }
                ],
                "entryId": "sample_forms_ext_noun_plurals_noun_plural_irregular_man"
              },
              {
                "text": "woman",
                "explains": "n. 女人【复数 women】",
                "phonetic": "/ˈwʊmən/",
                "note": "变化形态：woman → women（元音变化）",
                "examples": [
                  {
                    "english": "The women shared their notes.",
                    "chinese": "女士们分享了笔记。"
                  }
                ],
                "entryId": "sample_forms_ext_noun_plurals_noun_plural_irregular_woman"
              },
              {
                "text": "child",
                "explains": "n. 孩子【复数 children】",
                "phonetic": "/tʃaɪld/",
                "note": "变化形态：child → children（加 -ren 变成 children）",
                "examples": [
                  {
                    "english": "The children played in the yard.",
                    "chinese": "孩子们在院子里玩。"
                  }
                ],
                "entryId": "sample_forms_ext_noun_plurals_noun_plural_irregular_child"
              },
              {
                "text": "foot",
                "explains": "n. 脚【复数 feet】",
                "phonetic": "/fʊt/",
                "note": "变化形态：foot → feet（双 o 变双 e）",
                "examples": [
                  {
                    "english": "The table has four feet.",
                    "chinese": "桌子有四条腿。"
                  }
                ],
                "entryId": "sample_forms_ext_noun_plurals_noun_plural_irregular_foot"
              },
              {
                "text": "tooth",
                "explains": "n. 牙齿【复数 teeth】",
                "phonetic": "/tuːθ/",
                "note": "变化形态：tooth → teeth（oo 变 ee）",
                "examples": [
                  {
                    "english": "Brush your teeth twice a day.",
                    "chinese": "每天刷牙两次。"
                  }
                ],
                "entryId": "sample_forms_ext_noun_plurals_noun_plural_irregular_tooth"
              },
              {
                "text": "mouse",
                "explains": "n. 老鼠【复数 mice】",
                "phonetic": "/maʊs/",
                "note": "变化形态：mouse → mice（元音变化）",
                "examples": [
                  {
                    "english": "Two mice ran under the bed.",
                    "chinese": "两只老鼠跑到床下。"
                  }
                ],
                "entryId": "sample_forms_ext_noun_plurals_noun_plural_irregular_mouse"
              },
              {
                "text": "goose",
                "explains": "n. 鹅【复数 geese】",
                "phonetic": "/ɡuːs/",
                "note": "变化形态：goose → geese（oo 变 ee）",
                "examples": [
                  {
                    "english": "The geese flew over the lake.",
                    "chinese": "鹅群飞过湖面。"
                  }
                ],
                "entryId": "sample_forms_ext_noun_plurals_noun_plural_irregular_goose"
              },
              {
                "text": "sheep",
                "explains": "n. 绵羊【单复数同形】",
                "phonetic": "/ʃiːp/",
                "note": "变化形态：sheep → sheep（单复数同形）",
                "examples": [
                  {
                    "english": "The sheep stayed in the field.",
                    "chinese": "羊群待在田里。"
                  }
                ],
                "entryId": "sample_forms_ext_noun_plurals_noun_plural_irregular_sheep"
              },
              {
                "text": "deer",
                "explains": "n. 鹿【单复数同形】",
                "phonetic": "/dɪə/",
                "note": "变化形态：deer → deer（单复数同形）",
                "examples": [
                  {
                    "english": "Several deer crossed the path.",
                    "chinese": "几只鹿穿过小路。"
                  }
                ],
                "entryId": "sample_forms_ext_noun_plurals_noun_plural_irregular_deer"
              },
              {
                "text": "medium",
                "explains": "n. 媒介【复数 media】",
                "phonetic": "/ˈmiːdiəm/",
                "note": "变化形态：medium → media（外来词复数）",
                "examples": [
                  {
                    "english": "News media reported the event.",
                    "chinese": "新闻媒体报道了此事。"
                  }
                ],
                "entryId": "sample_forms_ext_noun_plurals_noun_plural_irregular_medium"
              }
            ]
          }
        ]
      },
      {
        "name": "比较级与最高级",
        "pages": [
          {
            "keyType": "text",
            "keyValue": "形容词比较级 · 规则变化",
            "note": "短词一般加 -er/-est；重读闭音节双写末尾辅音（big → bigger）；辅音 + y 变 i 加 -er；多音节词前加 more/most。",
            "language": "en",
            "words": [
              {
                "text": "big",
                "explains": "adj. 大的【bigger / biggest】",
                "phonetic": "/bɪɡ/",
                "note": "变化形态：big → bigger → biggest（双写 g）",
                "examples": [
                  {
                    "english": "This room is bigger than mine.",
                    "chinese": "这个房间比我的大。"
                  }
                ],
                "entryId": "sample_forms_ext_comparatives_comparative_regular_big"
              },
              {
                "text": "hot",
                "explains": "adj. 热的【hotter / hottest】",
                "phonetic": "/hɒt/",
                "note": "变化形态：hot → hotter → hottest（双写 t）",
                "examples": [
                  {
                    "english": "Today is hotter than yesterday.",
                    "chinese": "今天比昨天更热。"
                  }
                ],
                "entryId": "sample_forms_ext_comparatives_comparative_regular_hot"
              },
              {
                "text": "easy",
                "explains": "adj. 容易的【easier / easiest】",
                "phonetic": "/ˈiːzi/",
                "note": "变化形态：easy → easier → easiest（y 变 i）",
                "examples": [
                  {
                    "english": "This question is easier than it looks.",
                    "chinese": "这个问题比看起来更容易。"
                  }
                ],
                "entryId": "sample_forms_ext_comparatives_comparative_regular_easy"
              },
              {
                "text": "busy",
                "explains": "adj. 忙的【busier / busiest】",
                "phonetic": "/ˈbɪzi/",
                "note": "变化形态：busy → busier → busiest（y 变 i）",
                "examples": [
                  {
                    "english": "Friday is the busiest day of the week.",
                    "chinese": "周五是一周中最忙的一天。"
                  }
                ],
                "entryId": "sample_forms_ext_comparatives_comparative_regular_busy"
              },
              {
                "text": "gentle",
                "explains": "adj. 温柔的【gentler / gentlest】",
                "phonetic": "/ˈdʒentl/",
                "note": "变化形态：gentle → gentler → gentlest（直接加 -er/-est）",
                "examples": [
                  {
                    "english": "She spoke in a gentler voice.",
                    "chinese": "她用更温柔的声音说话。"
                  }
                ],
                "entryId": "sample_forms_ext_comparatives_comparative_regular_gentle"
              },
              {
                "text": "simple",
                "explains": "adj. 简单的【simpler / simplest】",
                "phonetic": "/ˈsɪmpl/",
                "note": "变化形态：simple → simpler → simplest（直接加 -er/-est）",
                "examples": [
                  {
                    "english": "This is the simplest way to explain it.",
                    "chinese": "这是最简单的解释方法。"
                  }
                ],
                "entryId": "sample_forms_ext_comparatives_comparative_regular_simple"
              },
              {
                "text": "modern",
                "explains": "adj. 现代的【more modern / most modern】",
                "phonetic": "/ˈmɒdn/",
                "note": "变化形态：modern → more modern → most modern（多音节前加 more/most）",
                "examples": [
                  {
                    "english": "The new library is more modern than the old one.",
                    "chinese": "新图书馆比旧馆更现代。"
                  }
                ],
                "entryId": "sample_forms_ext_comparatives_comparative_regular_modern"
              },
              {
                "text": "clever",
                "explains": "adj. 聪明的【cleverer / cleverest】",
                "phonetic": "/ˈklevə/",
                "note": "变化形态：clever → cleverer → cleverest（直接加 -er/-est）",
                "examples": [
                  {
                    "english": "That was the cleverest answer I heard.",
                    "chinese": "那是我听到的最聪明的回答。"
                  }
                ],
                "entryId": "sample_forms_ext_comparatives_comparative_regular_clever"
              },
              {
                "text": "narrow",
                "explains": "adj. 窄的【narrower / narrowest】",
                "phonetic": "/ˈnærəʊ/",
                "note": "变化形态：narrow → narrower → narrowest（直接加 -er/-est）",
                "examples": [
                  {
                    "english": "The path gets narrower near the river.",
                    "chinese": "靠近河边小路变窄了。"
                  }
                ],
                "entryId": "sample_forms_ext_comparatives_comparative_regular_narrow"
              },
              {
                "text": "thin",
                "explains": "adj. 薄的；瘦的【thinner / thinnest】",
                "phonetic": "/θɪn/",
                "note": "变化形态：thin → thinner → thinnest（双写 n）",
                "examples": [
                  {
                    "english": "Cut the bread into thinner slices.",
                    "chinese": "把面包切成更薄的片。"
                  }
                ],
                "entryId": "sample_forms_ext_comparatives_comparative_regular_thin"
              }
            ]
          },
          {
            "keyType": "text",
            "keyValue": "比较级最高级 · 不规则变化",
            "note": "不规则比较级需整体记忆：good/well → better → best，bad/ill → worse → worst，far 有两种形式，old 的 elder 多表长幼。",
            "language": "en",
            "words": [
              {
                "text": "good",
                "explains": "adj. 好的【better / best】",
                "phonetic": "/ɡʊd/",
                "note": "变化形态：good → better → best",
                "examples": [
                  {
                    "english": "This book is better than that one.",
                    "chinese": "这本书比那本好。"
                  }
                ],
                "entryId": "sample_forms_ext_comparatives_comparative_irregular_good"
              },
              {
                "text": "bad",
                "explains": "adj. 坏的【worse / worst】",
                "phonetic": "/bæd/",
                "note": "变化形态：bad → worse → worst",
                "examples": [
                  {
                    "english": "The weather got worse in the afternoon.",
                    "chinese": "下午天气变糟了。"
                  }
                ],
                "entryId": "sample_forms_ext_comparatives_comparative_irregular_bad"
              },
              {
                "text": "ill",
                "explains": "adj. 生病的【worse / worst】",
                "phonetic": "/ɪl/",
                "note": "变化形态：ill → worse → worst（与 bad 同形）",
                "examples": [
                  {
                    "english": "He felt ill last night and worse this morning.",
                    "chinese": "他昨晚不舒服，今早更严重。"
                  }
                ],
                "entryId": "sample_forms_ext_comparatives_comparative_irregular_ill"
              },
              {
                "text": "many",
                "explains": "adj. 许多的【more / most】",
                "phonetic": "/ˈmeni/",
                "note": "变化形态：many → more → most（修饰可数名词）",
                "examples": [
                  {
                    "english": "More people came than we expected.",
                    "chinese": "来的人比我们预期的多。"
                  }
                ],
                "entryId": "sample_forms_ext_comparatives_comparative_irregular_many"
              },
              {
                "text": "much",
                "explains": "adj. 许多的【more / most】",
                "phonetic": "/mʌtʃ/",
                "note": "变化形态：much → more → most（修饰不可数名词）",
                "examples": [
                  {
                    "english": "She spends more time reading.",
                    "chinese": "她花更多时间阅读。"
                  }
                ],
                "entryId": "sample_forms_ext_comparatives_comparative_irregular_much"
              },
              {
                "text": "little",
                "explains": "adj. 少的【less / least】",
                "phonetic": "/ˈlɪtl/",
                "note": "变化形态：little → less → least",
                "examples": [
                  {
                    "english": "There is less water in the bottle now.",
                    "chinese": "瓶里的水现在更少了。"
                  }
                ],
                "entryId": "sample_forms_ext_comparatives_comparative_irregular_little"
              },
              {
                "text": "far",
                "explains": "adj. 远的【farther / further】",
                "phonetic": "/fɑː/",
                "note": "变化形态：far → farther/further → farthest/furthest（距离 farther，程度 further）",
                "examples": [
                  {
                    "english": "The station is farther than I thought.",
                    "chinese": "车站比我想的更远。"
                  }
                ],
                "entryId": "sample_forms_ext_comparatives_comparative_irregular_far"
              },
              {
                "text": "old",
                "explains": "adj. 老的【older/elder / oldest/eldest】",
                "phonetic": "/əʊld/",
                "note": "变化形态：old → older/elder → oldest/eldest（elder 多用于家庭成员长幼）",
                "examples": [
                  {
                    "english": "My elder sister works in a hospital.",
                    "chinese": "我姐姐在医院工作。"
                  }
                ],
                "entryId": "sample_forms_ext_comparatives_comparative_irregular_old"
              },
              {
                "text": "late",
                "explains": "adj. 晚的【later / latest】",
                "phonetic": "/leɪt/",
                "note": "变化形态：late → later → latest（later 也表「之后」）",
                "examples": [
                  {
                    "english": "The latest train leaves at ten.",
                    "chinese": "末班火车十点发车。"
                  }
                ],
                "entryId": "sample_forms_ext_comparatives_comparative_irregular_late"
              },
              {
                "text": "well",
                "explains": "adv. 好地【better / best】",
                "phonetic": "/wel/",
                "note": "变化形态：well → better → best（副词与 good 共用比较级）",
                "examples": [
                  {
                    "english": "She sings better than before.",
                    "chinese": "她唱得比以前好。"
                  }
                ],
                "entryId": "sample_forms_ext_comparatives_comparative_irregular_well"
              }
            ]
          }
        ]
      },
      {
        "name": "不规则动词变化",
        "pages": [
          {
            "keyType": "text",
            "keyValue": "不规则动词 · 三态同形",
            "note": "这一组动词原形、过去式、过去分词拼写相同，主要靠语境和发音区分；read 拼写相同但过去式读音不同。",
            "language": "en",
            "words": [
              {
                "text": "put",
                "explains": "v. 放【put-put-put】",
                "phonetic": "/pʊt/",
                "note": "变化形态：put → put → put（三态同形）",
                "examples": [
                  {
                    "english": "Put the cup on the shelf.",
                    "chinese": "把杯子放在架子上。"
                  }
                ],
                "entryId": "sample_forms_ext_irregular_verbs_verbs_same_form_put"
              },
              {
                "text": "cut",
                "explains": "v. 切【cut-cut-cut】",
                "phonetic": "/kʌt/",
                "note": "变化形态：cut → cut → cut（三态同形）",
                "examples": [
                  {
                    "english": "She cut the paper into stars.",
                    "chinese": "她把纸剪成星星。"
                  }
                ],
                "entryId": "sample_forms_ext_irregular_verbs_verbs_same_form_cut"
              },
              {
                "text": "hit",
                "explains": "v. 击中【hit-hit-hit】",
                "phonetic": "/hɪt/",
                "note": "变化形态：hit → hit → hit（三态同形）",
                "examples": [
                  {
                    "english": "The ball hit the window.",
                    "chinese": "球打中了窗户。"
                  }
                ],
                "entryId": "sample_forms_ext_irregular_verbs_verbs_same_form_hit"
              },
              {
                "text": "cost",
                "explains": "v. 花费【cost-cost-cost】",
                "phonetic": "/kɒst/",
                "note": "变化形态：cost → cost → cost（三态同形）",
                "examples": [
                  {
                    "english": "The repair cost fifty yuan.",
                    "chinese": "修理花了五十元。"
                  }
                ],
                "entryId": "sample_forms_ext_irregular_verbs_verbs_same_form_cost"
              },
              {
                "text": "let",
                "explains": "v. 让【let-let-let】",
                "phonetic": "/let/",
                "note": "变化形态：let → let → let（三态同形）",
                "examples": [
                  {
                    "english": "Let me help you with the bags.",
                    "chinese": "让我帮你拿包。"
                  }
                ],
                "entryId": "sample_forms_ext_irregular_verbs_verbs_same_form_let"
              },
              {
                "text": "shut",
                "explains": "v. 关闭【shut-shut-shut】",
                "phonetic": "/ʃʌt/",
                "note": "变化形态：shut → shut → shut（三态同形）",
                "examples": [
                  {
                    "english": "Please shut the door quietly.",
                    "chinese": "请轻轻关上门。"
                  }
                ],
                "entryId": "sample_forms_ext_irregular_verbs_verbs_same_form_shut"
              },
              {
                "text": "spread",
                "explains": "v. 铺开【spread-spread-spread】",
                "phonetic": "/spred/",
                "note": "变化形态：spread → spread → spread（三态同形）",
                "examples": [
                  {
                    "english": "He spread butter on the bread.",
                    "chinese": "他把黄油涂在面包上。"
                  }
                ],
                "entryId": "sample_forms_ext_irregular_verbs_verbs_same_form_spread"
              },
              {
                "text": "split",
                "explains": "v. 分开【split-split-split】",
                "phonetic": "/splɪt/",
                "note": "变化形态：split → split → split（三态同形）",
                "examples": [
                  {
                    "english": "They split the bill at the restaurant.",
                    "chinese": "他们在餐厅平摊了账单。"
                  }
                ],
                "entryId": "sample_forms_ext_irregular_verbs_verbs_same_form_split"
              },
              {
                "text": "hurt",
                "explains": "v. 疼痛；伤害【hurt-hurt-hurt】",
                "phonetic": "/hɜːt/",
                "note": "变化形态：hurt → hurt → hurt（三态同形）",
                "examples": [
                  {
                    "english": "My feet hurt after the long walk.",
                    "chinese": "走了很久后我的脚疼。"
                  }
                ],
                "entryId": "sample_forms_ext_irregular_verbs_verbs_same_form_hurt"
              },
              {
                "text": "read",
                "explains": "v. 读【read-read-read】",
                "phonetic": "/riːd/",
                "note": "变化形态：read → read → read（拼写不变，过去式读音变为 /red/）",
                "examples": [
                  {
                    "english": "I read the note twice this morning.",
                    "chinese": "今天早上我把便条读了两遍。"
                  }
                ],
                "entryId": "sample_forms_ext_irregular_verbs_verbs_same_form_read"
              }
            ]
          },
          {
            "keyType": "text",
            "keyValue": "不规则动词 · 三态变化",
            "note": "这一组原形、过去式、过去分词各不相同，重点记过去分词，用于 have done 与被动语态。",
            "language": "en",
            "words": [
              {
                "text": "go",
                "explains": "v. 去【go-went-gone】",
                "phonetic": "/ɡəʊ/",
                "note": "变化形态：go → went → gone",
                "examples": [
                  {
                    "english": "They went to the park after lunch.",
                    "chinese": "午饭后他们去了公园。"
                  }
                ],
                "entryId": "sample_forms_ext_irregular_verbs_verbs_three_forms_go"
              },
              {
                "text": "see",
                "explains": "v. 看见【see-saw-seen】",
                "phonetic": "/siː/",
                "note": "变化形态：see → saw → seen",
                "examples": [
                  {
                    "english": "I have seen that film twice.",
                    "chinese": "那部电影我看过两遍。"
                  }
                ],
                "entryId": "sample_forms_ext_irregular_verbs_verbs_three_forms_see"
              },
              {
                "text": "take",
                "explains": "v. 拿；乘【take-took-taken】",
                "phonetic": "/teɪk/",
                "note": "变化形态：take → took → taken",
                "examples": [
                  {
                    "english": "She took a photo of the bridge.",
                    "chinese": "她拍了桥的照片。"
                  }
                ],
                "entryId": "sample_forms_ext_irregular_verbs_verbs_three_forms_take"
              },
              {
                "text": "write",
                "explains": "v. 写【write-wrote-written】",
                "phonetic": "/raɪt/",
                "note": "变化形态：write → wrote → written",
                "examples": [
                  {
                    "english": "He wrote a letter to his teacher.",
                    "chinese": "他给老师写了一封信。"
                  }
                ],
                "entryId": "sample_forms_ext_irregular_verbs_verbs_three_forms_write"
              },
              {
                "text": "speak",
                "explains": "v. 说话【speak-spoke-spoken】",
                "phonetic": "/spiːk/",
                "note": "变化形态：speak → spoke → spoken",
                "examples": [
                  {
                    "english": "The guest spoke about his hometown.",
                    "chinese": "客人谈起了他的家乡。"
                  }
                ],
                "entryId": "sample_forms_ext_irregular_verbs_verbs_three_forms_speak"
              },
              {
                "text": "begin",
                "explains": "v. 开始【begin-began-begun】",
                "phonetic": "/bɪˈɡɪn/",
                "note": "变化形态：begin → began → begun",
                "examples": [
                  {
                    "english": "The concert began at seven.",
                    "chinese": "音乐会七点开始。"
                  }
                ],
                "entryId": "sample_forms_ext_irregular_verbs_verbs_three_forms_begin"
              },
              {
                "text": "drive",
                "explains": "v. 驾驶【drive-drove-driven】",
                "phonetic": "/draɪv/",
                "note": "变化形态：drive → drove → driven",
                "examples": [
                  {
                    "english": "She drove us to the station.",
                    "chinese": "她开车送我们去车站。"
                  }
                ],
                "entryId": "sample_forms_ext_irregular_verbs_verbs_three_forms_drive"
              },
              {
                "text": "choose",
                "explains": "v. 选择【choose-chose-chosen】",
                "phonetic": "/tʃuːz/",
                "note": "变化形态：choose → chose → chosen",
                "examples": [
                  {
                    "english": "They chose a quiet place to rest.",
                    "chinese": "他们选了安静的地方休息。"
                  }
                ],
                "entryId": "sample_forms_ext_irregular_verbs_verbs_three_forms_choose"
              },
              {
                "text": "break",
                "explains": "v. 打破【break-broke-broken】",
                "phonetic": "/breɪk/",
                "note": "变化形态：break → broke → broken",
                "examples": [
                  {
                    "english": "The child broke the cup by mistake.",
                    "chinese": "孩子不小心打碎了杯子。"
                  }
                ],
                "entryId": "sample_forms_ext_irregular_verbs_verbs_three_forms_break"
              },
              {
                "text": "steal",
                "explains": "v. 偷【steal-stole-stolen】",
                "phonetic": "/stiːl/",
                "note": "变化形态：steal → stole → stolen",
                "examples": [
                  {
                    "english": "Someone stole his bike last week.",
                    "chinese": "上周有人偷了他的自行车。"
                  }
                ],
                "entryId": "sample_forms_ext_irregular_verbs_verbs_three_forms_steal"
              }
            ]
          }
        ]
      },
      {
        "name": "词形转换",
        "pages": [
          {
            "keyType": "text",
            "keyValue": "词性转换 · 动词变名词",
            "note": "动词变名词常见后缀：-sion/-tion、-ment、-al、-ance。先记住整组，再注意拼写变化。",
            "language": "en",
            "words": [
              {
                "text": "decide",
                "explains": "v. 决定【名词 decision】",
                "phonetic": "/dɪˈsaɪd/",
                "note": "变化形态：decide → decision（去 -e 加 -sion）",
                "examples": [
                  {
                    "english": "We need to make a decision soon.",
                    "chinese": "我们需要尽快做决定。"
                  }
                ],
                "entryId": "sample_forms_ext_word_derivation_verb_to_noun_decide"
              },
              {
                "text": "invite",
                "explains": "v. 邀请【名词 invitation】",
                "phonetic": "/ɪnˈvaɪt/",
                "note": "变化形态：invite → invitation（加 -ation）",
                "examples": [
                  {
                    "english": "She sent me an invitation to the party.",
                    "chinese": "她给我发了聚会邀请。"
                  }
                ],
                "entryId": "sample_forms_ext_word_derivation_verb_to_noun_invite"
              },
              {
                "text": "explain",
                "explains": "v. 解释【名词 explanation】",
                "phonetic": "/ɪkˈspleɪn/",
                "note": "变化形态：explain → explanation（说明：explain 变 explanation 时隐含 i 去掉）",
                "examples": [
                  {
                    "english": "His explanation was clear and short.",
                    "chinese": "他的解释清楚简短。"
                  }
                ],
                "entryId": "sample_forms_ext_word_derivation_verb_to_noun_explain"
              },
              {
                "text": "discuss",
                "explains": "v. 讨论【名词 discussion】",
                "phonetic": "/dɪˈskʌs/",
                "note": "变化形态：discuss → discussion（加 -ion）",
                "examples": [
                  {
                    "english": "We had a long discussion about the plan.",
                    "chinese": "我们就这个计划讨论了很久。"
                  }
                ],
                "entryId": "sample_forms_ext_word_derivation_verb_to_noun_discuss"
              },
              {
                "text": "describe",
                "explains": "v. 描述【名词 description】",
                "phonetic": "/dɪˈskraɪb/",
                "note": "变化形态：describe → description（-be 变 -ption）",
                "examples": [
                  {
                    "english": "The description matches the photo.",
                    "chinese": "描述与照片相符。"
                  }
                ],
                "entryId": "sample_forms_ext_word_derivation_verb_to_noun_describe"
              },
              {
                "text": "arrive",
                "explains": "v. 到达【名词 arrival】",
                "phonetic": "/əˈraɪv/",
                "note": "变化形态：arrive → arrival（-ve 变 -val）",
                "examples": [
                  {
                    "english": "Their arrival was delayed by snow.",
                    "chinese": "他们的到达因雪延误。"
                  }
                ],
                "entryId": "sample_forms_ext_word_derivation_verb_to_noun_arrive"
              },
              {
                "text": "depart",
                "explains": "v. 出发【名词 departure】",
                "phonetic": "/dɪˈpɑːt/",
                "note": "变化形态：depart → departure（加 -ure）",
                "examples": [
                  {
                    "english": "The departure gate changed to five.",
                    "chinese": "登机口改到了5号。"
                  }
                ],
                "entryId": "sample_forms_ext_word_derivation_verb_to_noun_depart"
              },
              {
                "text": "select",
                "explains": "v. 选择【名词 selection】",
                "phonetic": "/sɪˈlekt/",
                "note": "变化形态：select → selection（加 -ion）",
                "examples": [
                  {
                    "english": "The shop offers a wide selection of fruit.",
                    "chinese": "这家店提供丰富的果蔬选择。"
                  }
                ],
                "entryId": "sample_forms_ext_word_derivation_verb_to_noun_select"
              },
              {
                "text": "celebrate",
                "explains": "v. 庆祝【名词 celebration】",
                "phonetic": "/ˈselɪbreɪt/",
                "note": "变化形态：celebrate → celebration（去 -e 加 -ion）",
                "examples": [
                  {
                    "english": "The celebration lasted until midnight.",
                    "chinese": "庆祝活动持续到午夜。"
                  }
                ],
                "entryId": "sample_forms_ext_word_derivation_verb_to_noun_celebrate"
              },
              {
                "text": "agree",
                "explains": "v. 同意【名词 agreement】",
                "phonetic": "/əˈɡriː/",
                "note": "变化形态：agree → agreement（加 -ment）",
                "examples": [
                  {
                    "english": "They finally reached an agreement.",
                    "chinese": "他们最终达成了一致。"
                  }
                ],
                "entryId": "sample_forms_ext_word_derivation_verb_to_noun_agree"
              }
            ]
          },
          {
            "keyType": "text",
            "keyValue": "词性转换 · 形容词变副词",
            "note": "形容词变副词通常加 -ly：辅音 + y 变 i 加 -ly；-le 结尾去 e 加 -y；true 变 truly 去 e。",
            "language": "en",
            "words": [
              {
                "text": "quick",
                "explains": "adj. 快的【副词 quickly】",
                "phonetic": "/kwɪk/",
                "note": "变化形态：quick → quickly（加 -ly）",
                "examples": [
                  {
                    "english": "She quickly finished her homework.",
                    "chinese": "她很快完成了作业。"
                  }
                ],
                "entryId": "sample_forms_ext_word_derivation_adj_to_adverb_quick"
              },
              {
                "text": "serious",
                "explains": "adj. 严肃的【副词 seriously】",
                "phonetic": "/ˈsɪəriəs/",
                "note": "变化形态：serious → seriously（加 -ly）",
                "examples": [
                  {
                    "english": "He spoke seriously about the problem.",
                    "chinese": "他严肃地谈起了这个问题。"
                  }
                ],
                "entryId": "sample_forms_ext_word_derivation_adj_to_adverb_serious"
              },
              {
                "text": "careful",
                "explains": "adj. 仔细的【副词 carefully】",
                "phonetic": "/ˈkeəfl/",
                "note": "变化形态：careful → carefully（加 -ly）",
                "examples": [
                  {
                    "english": "Read the instructions carefully.",
                    "chinese": "仔细阅读说明。"
                  }
                ],
                "entryId": "sample_forms_ext_word_derivation_adj_to_adverb_careful"
              },
              {
                "text": "happy",
                "explains": "adj. 快乐的【副词 happily】",
                "phonetic": "/ˈhæpi/",
                "note": "变化形态：happy → happily（y 变 i 加 -ly）",
                "examples": [
                  {
                    "english": "The children played happily in the yard.",
                    "chinese": "孩子们在院子里快乐地玩耍。"
                  }
                ],
                "entryId": "sample_forms_ext_word_derivation_adj_to_adverb_happy"
              },
              {
                "text": "rapid",
                "explains": "adj. 迅速的【副词 rapidly】",
                "phonetic": "/ˈræpɪd/",
                "note": "变化形态：rapid → rapidly（加 -ly）",
                "examples": [
                  {
                    "english": "The water level rose rapidly.",
                    "chinese": "水位迅速上升。"
                  }
                ],
                "entryId": "sample_forms_ext_word_derivation_adj_to_adverb_rapid"
              },
              {
                "text": "final",
                "explains": "adj. 最终的【副词 finally】",
                "phonetic": "/ˈfaɪnl/",
                "note": "变化形态：final → finally（加 -ly）",
                "examples": [
                  {
                    "english": "We finally reached the top of the hill.",
                    "chinese": "我们终于到达了山顶。"
                  }
                ],
                "entryId": "sample_forms_ext_word_derivation_adj_to_adverb_final"
              },
              {
                "text": "basic",
                "explains": "adj. 基本的【副词 basically】",
                "phonetic": "/ˈbeɪsɪk/",
                "note": "变化形态：basic → basically（加 -ally）",
                "examples": [
                  {
                    "english": "Basically, the plan is simple.",
                    "chinese": "基本上，这个计划很简单。"
                  }
                ],
                "entryId": "sample_forms_ext_word_derivation_adj_to_adverb_basic"
              },
              {
                "text": "true",
                "explains": "adj. 真实的【副词 truly】",
                "phonetic": "/truː/",
                "note": "变化形态：true → truly（去 -e 加 -ly）",
                "examples": [
                  {
                    "english": "She was truly surprised by the gift.",
                    "chinese": "她对这份礼物真的很惊讶。"
                  }
                ],
                "entryId": "sample_forms_ext_word_derivation_adj_to_adverb_true"
              },
              {
                "text": "whole",
                "explains": "adj. 全部的【副词 wholly】",
                "phonetic": "/həʊl/",
                "note": "变化形态：whole → wholly（加 -ly，注意拼写 wholly）",
                "examples": [
                  {
                    "english": "The building was wholly redesigned.",
                    "chinese": "这座建筑被彻底重新设计。"
                  }
                ],
                "entryId": "sample_forms_ext_word_derivation_adj_to_adverb_whole"
              },
              {
                "text": "dramatic",
                "explains": "adj. 戏剧性的【副词 dramatically】",
                "phonetic": "/drəˈmætɪk/",
                "note": "变化形态：dramatic → dramatically（加 -ally）",
                "examples": [
                  {
                    "english": "The weather changed dramatically in an hour.",
                    "chinese": "天气一小时内急剧变化。"
                  }
                ],
                "entryId": "sample_forms_ext_word_derivation_adj_to_adverb_dramatic"
              }
            ]
          }
        ]
      }
    ]
  }
]
