/** 由 public/wordbook-packs/word-formation-starter.json 生成，请勿手改。 */
import type { WordBookContentPackBook } from '@/types/word-book'

const pack: WordBookContentPackBook = {
  "name": "词根词缀入门",
  "desc": "两章四个学习页，从词根和词缀观察一组单词的构词关系。",
  "chapters": [
    {
      "name": "核心词根",
      "order": 1,
      "pages": [
        {
          "name": "act · 做与行动",
          "order": 1,
          "key": {
            "type": "root",
            "value": "act",
            "description": "做、驱动、行动"
          },
          "note": "act 来自拉丁语 agere（做）。先记住 act，再观察 re-、-ion 和 -or 怎样扩展词义。",
          "words": [
            {
              "text": "act",
              "explains": "v. 行动；表演；n. 行为",
              "phonetic": "/ækt/",
              "note": "词根本身也可独立成词。",
              "examples": [
                {
                  "english": "Act now and make a difference.",
                  "chinese": "现在行动，带来改变。"
                }
              ],
              "memoryTip": "act = 做、行动"
            },
            {
              "text": "action",
              "explains": "n. 行动；行为",
              "phonetic": "/ˈækʃən/",
              "note": "act + -ion（名词后缀）。"
            },
            {
              "text": "react",
              "explains": "v. 反应；回应",
              "phonetic": "/riˈækt/",
              "note": "re-（回）+ act（做）→ 做出回应。"
            },
            {
              "text": "actor",
              "explains": "n. 演员；行动者",
              "phonetic": "/ˈæktər/",
              "note": "act + -or（做……的人）。"
            }
          ]
        },
        {
          "name": "port · 携带与运输",
          "order": 2,
          "key": {
            "type": "root",
            "value": "port",
            "description": "携带、运输"
          },
          "note": "port 表示携带。把方向词缀放在它前面，就能看出进口、出口、汇报和支持之间的关系。",
          "words": [
            {
              "text": "import",
              "explains": "v./n. 进口；输入",
              "phonetic": "/ɪmˈpɔːrt/",
              "note": "im-（向内）+ port（携带）。",
              "examples": [
                {
                  "english": "This country imports coffee.",
                  "chinese": "这个国家进口咖啡。"
                }
              ]
            },
            {
              "text": "export",
              "explains": "v./n. 出口；输出",
              "phonetic": "/ɪkˈspɔːrt/",
              "note": "ex-（向外）+ port（携带）。"
            },
            {
              "text": "report",
              "explains": "v./n. 报告；汇报",
              "phonetic": "/rɪˈpɔːrt/",
              "note": "re-（回）+ port（带）→ 把消息带回来。"
            },
            {
              "text": "support",
              "explains": "v./n. 支持；支撑",
              "phonetic": "/səˈpɔːrt/",
              "note": "sup-（在下）+ port（托举）。"
            }
          ]
        }
      ]
    },
    {
      "name": "常用词缀",
      "order": 2,
      "pages": [
        {
          "name": "pre- · 预先",
          "order": 1,
          "key": {
            "type": "prefix",
            "value": "pre",
            "description": "在前、预先"
          },
          "note": "pre- 把时间或顺序向前推：预先看、预先说、预先准备。",
          "words": [
            {
              "text": "preview",
              "explains": "v./n. 预览；预演",
              "phonetic": "/ˈpriːvjuː/",
              "note": "pre-（预先）+ view（看）。",
              "examples": [
                {
                  "english": "Preview the lesson before class.",
                  "chinese": "课前预习这节课。"
                }
              ]
            },
            {
              "text": "predict",
              "explains": "v. 预测；预言",
              "phonetic": "/prɪˈdɪkt/",
              "note": "pre-（预先）+ dict（说）。"
            },
            {
              "text": "prepare",
              "explains": "v. 准备；预备",
              "phonetic": "/prɪˈper/",
              "note": "pre-（预先）+ pare（安排、准备）。"
            },
            {
              "text": "prevent",
              "explains": "v. 预防；阻止",
              "phonetic": "/prɪˈvent/",
              "note": "pre-（在前）+ vent（来）→ 先一步挡住。"
            }
          ]
        },
        {
          "name": "-able · 可以……的",
          "order": 2,
          "key": {
            "type": "suffix",
            "value": "able",
            "description": "具有某种能力或可能性"
          },
          "note": "-able 常把动词变成形容词，表示“可以被……的”或“适合……的”。注意单词进入派生词时可能发生拼写变化。",
          "words": [
            {
              "text": "portable",
              "explains": "adj. 便携的；手提的",
              "phonetic": "/ˈpɔːrtəbəl/",
              "note": "port（携带）+ -able（可以……的）。",
              "examples": [
                {
                  "english": "This is a portable speaker.",
                  "chinese": "这是一个便携式音箱。"
                }
              ]
            },
            {
              "text": "readable",
              "explains": "adj. 可读的；通俗易懂的",
              "phonetic": "/ˈriːdəbəl/",
              "note": "read（阅读）+ -able（可……的）。"
            },
            {
              "text": "comfortable",
              "explains": "adj. 舒适的；自在的",
              "phonetic": "/ˈkʌmftərbəl/",
              "note": "comfort + -able，发音时常发生音节压缩。"
            },
            {
              "text": "valuable",
              "explains": "adj. 有价值的；贵重的",
              "phonetic": "/ˈvæljuəbəl/",
              "note": "value + -able，名词去掉末尾 e 后加后缀。"
            }
          ]
        }
      ]
    }
  ]
}

export default pack
