/** 由 public/wordbook-packs/daily-life-scenarios.json 生成，请勿手改。 */
import type { WordBookContentPackBook } from '@/types/word-book'

const pack: WordBookContentPackBook = {
  "name": "日常生活场景句",
  "desc": "把每天都会遇到的六类场景压缩成可直接照着说的短句，读完就能开口。",
  "chapters": [
    {
      "name": "早上出门",
      "order": 1,
      "pages": [
        {
          "name": "起床与早餐",
          "order": 1,
          "key": {
            "type": "text",
            "value": "起床与早餐",
            "description": "清晨出门前的日常对话"
          },
          "language": "en",
          "note": "这一页练习起床、洗漱和早餐时的自然说法，注意日常口语里的省略。",
          "words": [
            {
              "text": "My alarm did not go off this morning.",
              "explains": "今天早上我的闹钟没响。"
            },
            {
              "text": "I need five more minutes in bed.",
              "explains": "我想再赖五分钟床。"
            },
            {
              "text": "There is no hot water in the bathroom.",
              "explains": "浴室里没有热水。"
            },
            {
              "text": "I will skip breakfast and grab a coffee on the way.",
              "explains": "我不吃早餐了，路上买杯咖啡。"
            },
            {
              "text": "Have you seen my keys anywhere?",
              "explains": "你看见我的钥匙了吗？"
            }
          ]
        },
        {
          "name": "出门前检查",
          "order": 2,
          "key": {
            "type": "text",
            "value": "出门前检查",
            "description": "关窗、带伞与天气"
          },
          "language": "en",
          "note": "出门场景常用祈使句和 Will you 结构，练熟后可以替换具体物品。",
          "words": [
            {
              "text": "Could you check if the window is closed?",
              "explains": "你能看看窗户关了没有吗？"
            },
            {
              "text": "It looks like rain; take an umbrella with you.",
              "explains": "看样子要下雨，带把伞吧。"
            },
            {
              "text": "Do not forget to take out the rubbish.",
              "explains": "别忘了倒垃圾。"
            },
            {
              "text": "I think I left the stove on.",
              "explains": "我觉得我炉子没关。"
            },
            {
              "text": "Let us leave a bit earlier to avoid the rush hour.",
              "explains": "我们早点出门避开高峰期吧。"
            }
          ]
        }
      ]
    },
    {
      "name": "交通出行",
      "order": 2,
      "pages": [
        {
          "name": "公交与地铁",
          "order": 1,
          "key": {
            "type": "text",
            "value": "公交与地铁",
            "description": "候车、换乘与刷卡"
          },
          "language": "en",
          "note": "公共交通短句常省略主语，问句用 Is this... 或 Does this... 开头。",
          "words": [
            {
              "text": "Is this the right platform for the airport train?",
              "explains": "去机场的火车是这个站台吗？"
            },
            {
              "text": "Does this bus stop near the central library?",
              "explains": "这趟公交在中央图书馆附近停吗？"
            },
            {
              "text": "You need to change lines at the next station.",
              "explains": "你要在下一站换乘。"
            },
            {
              "text": "Please tap your card when you get on and off.",
              "explains": "上车和下车时都请刷卡。"
            },
            {
              "text": "The next train is delayed by ten minutes.",
              "explains": "下一班火车晚点十分钟。"
            }
          ]
        },
        {
          "name": "打车与开车",
          "order": 2,
          "key": {
            "type": "text",
            "value": "打车与开车",
            "description": "叫车、导航与停车"
          },
          "language": "en",
          "note": "打车与开车场景常用 Could you 和 Please 表示请求，导航则用 turn、follow 等词。",
          "words": [
            {
              "text": "Could you stop right in front of the bookstore?",
              "explains": "能正好停在书店门口吗？"
            },
            {
              "text": "How long will it take to get to the station in this traffic?",
              "explains": "这种路况下到车站需要多久？"
            },
            {
              "text": "Please follow the road signs to the parking lot.",
              "explains": "请按路牌开往停车场。"
            },
            {
              "text": "You can park in the visitors area for two hours.",
              "explains": "你可以在访客区停两小时。"
            },
            {
              "text": "I am almost out of gas; let us find a station nearby.",
              "explains": "我快没油了，咱们在附近找个加油站吧。"
            }
          ]
        }
      ]
    },
    {
      "name": "购物付款",
      "order": 3,
      "pages": [
        {
          "name": "挑选商品",
          "order": 1,
          "key": {
            "type": "text",
            "value": "挑选商品",
            "description": "询问尺码、颜色与库存"
          },
          "language": "en",
          "note": "购物短句的重点是询问与比较，记得用 Does、Do you have 等句式。",
          "words": [
            {
              "text": "Do you have this coat in a medium size?",
              "explains": "这件外套有中码吗？"
            },
            {
              "text": "I am just looking, thanks.",
              "explains": "我只是看看，谢谢。"
            },
            {
              "text": "Which color do you think looks better on me?",
              "explains": "你觉得哪个颜色更适合我？"
            },
            {
              "text": "Are there any offers on these two items?",
              "explains": "这两件商品有什么优惠吗？"
            },
            {
              "text": "Could you check if another branch has this in stock?",
              "explains": "能帮我查一下别的分店有没有货吗？"
            }
          ]
        },
        {
          "name": "结账与退换",
          "order": 2,
          "key": {
            "type": "text",
            "value": "结账与退换",
            "description": "付款、发票与售后"
          },
          "language": "en",
          "note": "结账时常用 Could I 和 Would you mind，退换货则要说明理由和时间。",
          "words": [
            {
              "text": "Could I pay with my phone instead of cash?",
              "explains": "我能用手机支付而不是现金吗？"
            },
            {
              "text": "Would you mind giving me a receipt?",
              "explains": "能给我一张小票吗？"
            },
            {
              "text": "Can I get a refund within seven days?",
              "explains": "七天内可以退款吗？"
            },
            {
              "text": "The zipper broke after one day, so I would like to exchange it.",
              "explains": "拉链一天就坏了，我想换一件。"
            },
            {
              "text": "Could you gift wrap it for me?",
              "explains": "能帮我包装成礼物吗？"
            }
          ]
        }
      ]
    },
    {
      "name": "餐饮点单",
      "order": 4,
      "pages": [
        {
          "name": "入座与点菜",
          "order": 1,
          "key": {
            "type": "text",
            "value": "入座与点菜",
            "description": "点餐、推荐与忌口"
          },
          "language": "en",
          "note": "餐厅点单常用 Could we、What would you recommend，提到忌口时用 no 或 without。",
          "words": [
            {
              "text": "Could we sit at a table near the window?",
              "explains": "我们能坐靠窗的桌子吗？"
            },
            {
              "text": "What would you recommend for someone who does not eat spicy food?",
              "explains": "有什么适合不吃辣的人的推荐吗？"
            },
            {
              "text": "I would like the same dish as my friend, without onions.",
              "explains": "我想点和我朋友一样的，不要洋葱。"
            },
            {
              "text": "Could we get some extra napkins, please?",
              "explains": "麻烦多给我们几张餐巾纸。"
            },
            {
              "text": "Is this dish served with rice or fries?",
              "explains": "这道菜配米饭还是薯条？"
            }
          ]
        },
        {
          "name": "结账与打包",
          "order": 2,
          "key": {
            "type": "text",
            "value": "结账与打包",
            "description": "分账、打包与反馈"
          },
          "language": "en",
          "note": "餐后常用分账、打包和反馈表达，注意 split、box up 等易懂短语。",
          "words": [
            {
              "text": "Could we split the bill between the two of us?",
              "explains": "我们俩能分开付账吗？"
            },
            {
              "text": "May I have a box for the rest of the food?",
              "explains": "剩下的食物可以给我个盒子打包吗？"
            },
            {
              "text": "Everything was delicious, thank you.",
              "explains": "每道菜都很好吃，谢谢。"
            },
            {
              "text": "Could you check the total again for me?",
              "explains": "能帮我再核对一下总额吗？"
            },
            {
              "text": "Do you accept payment by card here?",
              "explains": "这里可以刷卡吗？"
            }
          ]
        }
      ]
    },
    {
      "name": "家务与维修",
      "order": 5,
      "pages": [
        {
          "name": "报修与联络",
          "order": 1,
          "key": {
            "type": "text",
            "value": "报修与联络",
            "description": "家中设施出问题时的沟通"
          },
          "language": "en",
          "note": "报修时先说问题，再说希望对方做什么，常用 There is 和 It does not。",
          "words": [
            {
              "text": "The tap in the kitchen has been dripping all night.",
              "explains": "厨房的水龙头滴了一夜水。"
            },
            {
              "text": "Could you send someone to look at the boiler?",
              "explains": "能派人来看看锅炉吗？"
            },
            {
              "text": "The light in the hallway keeps going out.",
              "explains": "走廊的灯老是灭。"
            },
            {
              "text": "It does not drain properly after a shower.",
              "explains": "淋浴后下水不太通畅。"
            },
            {
              "text": "Do you know when the repair person can come?",
              "explains": "你知道维修师傅什么时候能来吗？"
            }
          ]
        },
        {
          "name": "邻里与规矩",
          "order": 2,
          "key": {
            "type": "text",
            "value": "邻里与规矩",
            "description": "噪音、垃圾与公共空间"
          },
          "language": "en",
          "note": "邻里沟通要礼貌表达，常用 Would you mind 和 Could you please。",
          "words": [
            {
              "text": "Would you mind keeping the music down after ten?",
              "explains": "十点以后能把音乐关小一点吗？"
            },
            {
              "text": "Please put your boxes in the recycling area downstairs.",
              "explains": "请把纸箱放到楼下的回收区。"
            },
            {
              "text": "Is it okay if my guests park in the shared space?",
              "explains": "我的客人可以把车停在公共车位吗？"
            },
            {
              "text": "The lift will be under repair until Friday.",
              "explains": "电梯要维修到周五。"
            },
            {
              "text": "Could you please keep the corridor clear of bicycles?",
              "explains": "能把走廊里的自行车挪开吗？"
            }
          ]
        }
      ]
    },
    {
      "name": "邻里与公共事务",
      "order": 6,
      "pages": [
        {
          "name": "社区通知",
          "order": 1,
          "key": {
            "type": "text",
            "value": "社区通知",
            "description": "物业通知与社区活动"
          },
          "language": "en",
          "note": "这一页练习理解和转述社区通知，注意被动语态与时间表达。",
          "words": [
            {
              "text": "The building office is closed for a public holiday.",
              "explains": "物业办公室因公共假期关门。"
            },
            {
              "text": "Water will be cut off from nine to eleven tomorrow.",
              "explains": "明天九点到十一点停水。"
            },
            {
              "text": "There will be a residents meeting in the hall on Saturday.",
              "explains": "周六在大厅有居民会议。"
            },
            {
              "text": "Please put bulky waste outside on Wednesday morning.",
              "explains": "大件垃圾请在周三早上放到外面。"
            },
            {
              "text": "Fire drills are planned for next week.",
              "explains": "消防演习安排在下周。"
            }
          ]
        },
        {
          "name": "社区服务",
          "order": 2,
          "key": {
            "type": "text",
            "value": "社区服务",
            "description": "寻求帮助与预约服务"
          },
          "language": "en",
          "note": "社区服务类短句常用于电话或前台沟通，练习主动说明需要什么帮助。",
          "words": [
            {
              "text": "Could I book a collection for old furniture?",
              "explains": "我能预约上门收旧家具吗？"
            },
            {
              "text": "Where can I get a new parking permit?",
              "explains": "我在哪里能办新的停车证？"
            },
            {
              "text": "I would like to report a streetlight that is not working.",
              "explains": "我想报修一盏不亮的路灯。"
            },
            {
              "text": "Is there a community library card I can apply for?",
              "explains": "我可以申请社区图书馆的借书卡吗？"
            },
            {
              "text": "Could you tell me when the sports center opens?",
              "explains": "能告诉我体育中心几点开门吗？"
            }
          ]
        }
      ]
    }
  ]
}

export default pack
