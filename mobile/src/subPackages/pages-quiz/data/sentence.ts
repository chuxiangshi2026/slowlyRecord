import type { QuizCategoryData } from '@/utils/quiz-types'

const data: QuizCategoryData = {
  "version": 1,
  "category": "sentence",
  "questions": [
    {
      "id": "sentence:sp-0",
      "category": "sentence",
      "type": "choice",
      "prompt": "“Hey Tom, how's it going at the new job?” 的意思是？",
      "options": [
        "嘿汤姆，新工作怎么样？",
        "那件事我真的很抱歉。",
        "你最近做什么？——没什么，就是忙工作。",
        "能帮我搬这些箱子吗？"
      ],
      "answer": 0,
      "hint": "【寒暄】最近怎么样？｜句型：How's it going? 比 How are you? 更随意",
      "source": "public/wordbanks/sentence-patterns.json"
    },
    {
      "id": "sentence:sp-1",
      "category": "sentence",
      "type": "choice",
      "prompt": "“Long time no see! You look great.” 的意思是？",
      "options": [
        "你那句评论具体什么意思？",
        "嘿汤姆，新工作怎么样？",
        "回家替我向家人问好。",
        "好久不见！你气色真好。"
      ],
      "answer": 3,
      "hint": "【寒暄】好久不见！｜口语固定说法，不用于正式场合",
      "source": "public/wordbanks/sentence-patterns.json"
    },
    {
      "id": "sentence:sp-2",
      "category": "sentence",
      "type": "choice",
      "prompt": "“What have you been up to since graduation?” 的意思是？",
      "options": [
        "有我能帮忙的就说。",
        "你给我带晚饭？你人真好。",
        "毕业后你都在忙什么？",
        "抱歉回复延误了。"
      ],
      "answer": 2,
      "hint": "【寒暄】你最近在忙什么？｜句型：have been up to 最近在做",
      "source": "public/wordbanks/sentence-patterns.json"
    },
    {
      "id": "sentence:sp-3",
      "category": "sentence",
      "type": "choice",
      "prompt": "“What are you doing these days? — Not much, just busy with work.” 的意思是？",
      "options": [
        "很合身——我要了。",
        "你最近做什么？——没什么，就是忙工作。",
        "没有你我做不到——谢谢。",
        "七点吃晚饭？听起来不错。"
      ],
      "answer": 1,
      "hint": "【寒暄】没什么，就是忙工作。｜回答 What have you been up to?",
      "source": "public/wordbanks/sentence-patterns.json"
    },
    {
      "id": "sentence:sp-4",
      "category": "sentence",
      "type": "choice",
      "prompt": "“Say hi to your family for me when you get home.” 的意思是？",
      "options": [
        "回家替我向家人问好。",
        "我病了，只好改天。",
        "抱歉我忘了。——我理解，这种事难免。",
        "两位，靠窗。"
      ],
      "answer": 0,
      "hint": "【寒暄】替我向家人问好。｜句型：say hi to sb for me",
      "source": "public/wordbanks/sentence-patterns.json"
    },
    {
      "id": "sentence:sp-5",
      "category": "sentence",
      "type": "choice",
      "prompt": "“See you later—have a good one!” 的意思是？",
      "options": [
        "请再说一遍好吗？太吵了。",
        "在我看来，这钱花得值。",
        "也许值得上网查查折扣。",
        "回头见——祝你今天顺利！"
      ],
      "answer": 3,
      "hint": "【告别】祝你今天顺利！｜口语告别，等于 Have a good day",
      "source": "public/wordbanks/sentence-patterns.json"
    },
    {
      "id": "sentence:sp-6",
      "category": "sentence",
      "type": "choice",
      "prompt": "“Take care—see you next week.” 的意思是？",
      "options": [
        "我坐你旁边可以吗？",
        "说实话，我对搬家感觉复杂。",
        "保重——下周见。",
        "也许值得上网查查折扣。"
      ],
      "answer": 2,
      "hint": "【告别】保重！｜最常用的轻松告别",
      "source": "public/wordbanks/sentence-patterns.json"
    },
    {
      "id": "sentence:sp-7",
      "category": "sentence",
      "type": "choice",
      "prompt": "“I have to run—catch you later.” 的意思是？",
      "options": [
        "需要帮忙吗？——我先看看，谢谢。",
        "我得走了——回头聊。",
        "请再说一遍好吗？太吵了。",
        "跟你聊得很开心——下次再聊。"
      ],
      "answer": 1,
      "hint": "【告别】回头聊。｜口语告别，熟人之间用",
      "source": "public/wordbanks/sentence-patterns.json"
    },
    {
      "id": "sentence:sp-8",
      "category": "sentence",
      "type": "choice",
      "prompt": "“It's late; I'd better get going.” 的意思是？",
      "options": [
        "很晚了；我得走了。",
        "嘿汤姆，新工作怎么样？",
        "所以我们分摊费用？我觉得说得通。",
        "好久不见！你气色真好。"
      ],
      "answer": 0,
      "hint": "【结束对话】我得走了。｜句型：had better + 动词原形",
      "source": "public/wordbanks/sentence-patterns.json"
    },
    {
      "id": "sentence:sp-9",
      "category": "sentence",
      "type": "choice",
      "prompt": "“It was nice talking to you—let's do it again.” 的意思是？",
      "options": [
        "这周五你有空吃晚饭吗？",
        "毕业后你都在忙什么？",
        "抱歉我忘了。——我理解，这种事难免。",
        "跟你聊得很开心——下次再聊。"
      ],
      "answer": 3,
      "hint": "【结束对话】跟你聊得很开心。｜句型：It was nice doing sth",
      "source": "public/wordbanks/sentence-patterns.json"
    },
    {
      "id": "sentence:sp-10",
      "category": "sentence",
      "type": "choice",
      "prompt": "“Could you give me a hand with these boxes?” 的意思是？",
      "options": [
        "七点吃晚饭？听起来不错。",
        "能帮我搬这些箱子吗？",
        "住宿期间需要什么请告诉我。",
        "我洒了点水。——完全没关系。"
      ],
      "answer": 1,
      "hint": "【请求】能帮我弄一下这个吗？｜句型：give sb a hand with sth",
      "source": "public/wordbanks/sentence-patterns.json"
    },
    {
      "id": "sentence:sp-11",
      "category": "sentence",
      "type": "choice",
      "prompt": "“Would you mind opening the window? It's hot.” 的意思是？",
      "options": [
        "对不起——不会再发生了。",
        "能借你的充电器用一下吗？我手机没电了。",
        "介意开下窗吗？很热。",
        "非常感谢你帮忙搬家。"
      ],
      "answer": 2,
      "hint": "【委婉请求】你介意开一下窗吗？｜句型：Would you mind + doing?",
      "source": "public/wordbanks/sentence-patterns.json"
    },
    {
      "id": "sentence:sp-12",
      "category": "sentence",
      "type": "choice",
      "prompt": "“Do you think you could help me move this sofa?” 的意思是？",
      "options": [
        "我建议周末提前预订。",
        "需要帮忙吗？——我先看看，谢谢。",
        "也许值得上网查查折扣。",
        "你能帮我搬这个沙发吗？"
      ],
      "answer": 3,
      "hint": "【委婉请求】你能帮我搬一下这个吗？｜句型：Do you think you could + 动词原形?",
      "source": "public/wordbanks/sentence-patterns.json"
    },
    {
      "id": "sentence:sp-13",
      "category": "sentence",
      "type": "choice",
      "prompt": "“I was wondering if you could help me with the form.” 的意思是？",
      "options": [
        "我在想你能不能帮我填表。",
        "买两个能便宜点吗？",
        "介意开下窗吗？很热。",
        "你那句评论具体什么意思？"
      ],
      "answer": 0,
      "hint": "【极委婉请求】我在想你能不能帮我一下。｜句型：I was wondering if...",
      "source": "public/wordbanks/sentence-patterns.json"
    },
    {
      "id": "sentence:sp-14",
      "category": "sentence",
      "type": "choice",
      "prompt": "“Can I ask you a favor? I need a ride.” 的意思是？",
      "options": [
        "所以你的意思是我们需要更多时间？",
        "能请你帮个忙吗？我需要搭车。",
        "谢谢听我说。——随时。",
        "我想退这件衬衫——不合身。"
      ],
      "answer": 1,
      "hint": "【请求】能请你帮个忙吗？｜搭配：ask sb a favor",
      "source": "public/wordbanks/sentence-patterns.json"
    },
    {
      "id": "sentence:sp-15",
      "category": "sentence",
      "type": "choice",
      "prompt": "“Could I borrow your charger for a minute? My phone is dead.” 的意思是？",
      "options": [
        "抱歉我忘了。——我理解，这种事难免。",
        "说得有道理——我没考虑到。",
        "能借你的充电器用一下吗？我手机没电了。",
        "我们打篮球——算我一个。"
      ],
      "answer": 2,
      "hint": "【借物】能借你的充电器用一下吗？｜句型：borrow sth for a minute",
      "source": "public/wordbanks/sentence-patterns.json"
    },
    {
      "id": "sentence:sp-16",
      "category": "sentence",
      "type": "choice",
      "prompt": "“Would it be OK if I sat here next to you?” 的意思是？",
      "options": [
        "我建议周末提前预订。",
        "很合身——我要了。",
        "这里可以刷卡吗？",
        "我坐你旁边可以吗？"
      ],
      "answer": 3,
      "hint": "【许可】我坐这儿可以吗？｜句型：Would it be OK if + 过去式?",
      "source": "public/wordbanks/sentence-patterns.json"
    },
    {
      "id": "sentence:sp-17",
      "category": "sentence",
      "type": "choice",
      "prompt": "“Is it all right if I open the window a bit?” 的意思是？",
      "options": [
        "我开点窗可以吗？",
        "这家店的试衣间在哪？",
        "好久不见！你气色真好。",
        "第一次来你推荐什么？"
      ],
      "answer": 0,
      "hint": "【许可】我开窗可以吗？｜句型：Is it all right if...?",
      "source": "public/wordbanks/sentence-patterns.json"
    },
    {
      "id": "sentence:sp-18",
      "category": "sentence",
      "type": "choice",
      "prompt": "“I'd appreciate it if you could send it by Friday.” 的意思是？",
      "options": [
        "你看起来很累——最好休息一下。",
        "如果能在周五前发给我，我会很感激。",
        "考试期间不准用手机——我说明白了吗？",
        "我想退这件衬衫——不合身。"
      ],
      "answer": 1,
      "hint": "【正式请求】如果能在周五前发给我，我会很感激。｜句型：I'd appreciate it if + 过去式",
      "source": "public/wordbanks/sentence-patterns.json"
    },
    {
      "id": "sentence:sp-19",
      "category": "sentence",
      "type": "choice",
      "prompt": "“Please let me know if you need anything during your stay.” 的意思是？",
      "options": [
        "下班后想去喝杯咖啡吗？",
        "我坐你旁边可以吗？",
        "住宿期间需要什么请告诉我。",
        "离开时别忘了锁门。"
      ],
      "answer": 2,
      "hint": "【提供帮助】需要什么请告诉我。｜句型：let sb know",
      "source": "public/wordbanks/sentence-patterns.json"
    },
    {
      "id": "sentence:sp-20",
      "category": "sentence",
      "type": "choice",
      "prompt": "“Let me know if there's anything I can do to help.” 的意思是？",
      "options": [
        "恕我不同意——数据表明并非如此。",
        "谢谢听我说。——随时。",
        "有我能帮忙的就说。",
        "抱歉麻烦你了。——完全没问题。"
      ],
      "answer": 2,
      "hint": "【提供帮助】有我能帮上忙的就说。｜句型：if there's anything I can do",
      "source": "public/wordbanks/sentence-patterns.json"
    },
    {
      "id": "sentence:sp-21",
      "category": "sentence",
      "type": "choice",
      "prompt": "“No rush—take your time and reply when you can.” 的意思是？",
      "options": [
        "我打碎了杯子。——别放在心上。",
        "不着急——慢慢来有空再回。",
        "很合身——我要了。",
        "说得有道理——我没考虑到。"
      ],
      "answer": 1,
      "hint": "【减轻压力】不着急，你有空再说。｜口语：no rush",
      "source": "public/wordbanks/sentence-patterns.json"
    },
    {
      "id": "sentence:sp-22",
      "category": "sentence",
      "type": "choice",
      "prompt": "“Thanks a lot for your help with the move.” 的意思是？",
      "options": [
        "非常感谢你帮忙搬家。",
        "你最好不要错过末班车——很晚了。",
        "能告诉我最近的银行在哪吗？",
        "我们谁也说服不了谁——求同存异吧。"
      ],
      "answer": 0,
      "hint": "【感谢】非常感谢你的帮助。｜句型：thanks for + 名词/doing",
      "source": "public/wordbanks/sentence-patterns.json"
    },
    {
      "id": "sentence:sp-23",
      "category": "sentence",
      "type": "choice",
      "prompt": "“You saved me—I really appreciate it.” 的意思是？",
      "options": [
        "回头见——祝你今天顺利！",
        "那件事我真的很抱歉。",
        "我要鸡肉，不要酱。",
        "你救了我——我真的很感激。"
      ],
      "answer": 3,
      "hint": "【感谢】我真的很感激。｜搭配：appreciate it",
      "source": "public/wordbanks/sentence-patterns.json"
    },
    {
      "id": "sentence:sp-24",
      "category": "sentence",
      "type": "choice",
      "prompt": "“You brought me dinner? That's very kind of you.” 的意思是？",
      "options": [
        "我开点窗可以吗？",
        "能看下菜单吗？",
        "你给我带晚饭？你人真好。",
        "毕业后你都在忙什么？"
      ],
      "answer": 2,
      "hint": "【感谢】你人真好。｜句型：That's kind of you.",
      "source": "public/wordbanks/sentence-patterns.json"
    },
    {
      "id": "sentence:sp-25",
      "category": "sentence",
      "type": "choice",
      "prompt": "“I couldn't have done it without you—thank you.” 的意思是？",
      "options": [
        "说实话，我对搬家感觉复杂。",
        "没有你我做不到——谢谢。",
        "你给我带晚饭？你人真好。",
        "能告诉我最近的银行在哪吗？"
      ],
      "answer": 1,
      "hint": "【感谢】没有你我做不到。｜句型：couldn't have done（对过去的虚拟）",
      "source": "public/wordbanks/sentence-patterns.json"
    },
    {
      "id": "sentence:sp-26",
      "category": "sentence",
      "type": "choice",
      "prompt": "“Thanks for the ride. — Don't mention it.” 的意思是？",
      "options": [
        "谢谢载我。——别客气。",
        "回头见——祝你今天顺利！",
        "恕我不同意——数据表明并非如此。",
        "能借你的充电器用一下吗？我手机没电了。"
      ],
      "answer": 0,
      "hint": "【回应感谢】别客气。｜固定回应",
      "source": "public/wordbanks/sentence-patterns.json"
    },
    {
      "id": "sentence:sp-27",
      "category": "sentence",
      "type": "choice",
      "prompt": "“Sorry for the trouble. — No problem at all.” 的意思是？",
      "options": [
        "我打碎了杯子。——别放在心上。",
        "这家店的试衣间在哪？",
        "你给我带晚饭？你人真好。",
        "抱歉麻烦你了。——完全没问题。"
      ],
      "answer": 3,
      "hint": "【回应感谢】完全没问题。｜固定回应",
      "source": "public/wordbanks/sentence-patterns.json"
    },
    {
      "id": "sentence:sp-28",
      "category": "sentence",
      "type": "choice",
      "prompt": "“Thanks for listening. — Anytime.” 的意思是？",
      "options": [
        "抱歉回复延误了。",
        "我得走了——回头聊。",
        "谢谢听我说。——随时。",
        "我们九点开始——这样说你能理解吗？"
      ],
      "answer": 2,
      "hint": "【回应感谢】随时（愿意帮忙）。｜固定回应",
      "source": "public/wordbanks/sentence-patterns.json"
    },
    {
      "id": "sentence:sp-29",
      "category": "sentence",
      "type": "choice",
      "prompt": "“You helped me so much. — It was the least I could do.” 的意思是？",
      "options": [
        "你能帮我搬这个沙发吗？",
        "你帮了我这么多。——这是我应该做的。",
        "离开时别忘了锁门。",
        "我建议周末提前预订。"
      ],
      "answer": 1,
      "hint": "【回应感谢】这是我应该做的。｜句型：the least I could do",
      "source": "public/wordbanks/sentence-patterns.json"
    },
    {
      "id": "sentence:sp-30",
      "category": "sentence",
      "type": "choice",
      "prompt": "“I'm really sorry about that mistake.” 的意思是？",
      "options": [
        "我洒了点水。——完全没关系。",
        "没有你我做不到——谢谢。",
        "回头见——祝你今天顺利！",
        "那件事我真的很抱歉。"
      ],
      "answer": 3,
      "hint": "【道歉】那件事我真的很抱歉。｜句型：be sorry about sth",
      "source": "public/wordbanks/sentence-patterns.json"
    },
    {
      "id": "sentence:sp-31",
      "category": "sentence",
      "type": "choice",
      "prompt": "“I apologize for the delay in replying.” 的意思是？",
      "options": [
        "抱歉回复延误了。",
        "能看下菜单吗？",
        "回家替我向家人问好。",
        "抱歉麻烦你了。——完全没问题。"
      ],
      "answer": 0,
      "hint": "【正式道歉】抱歉耽误了。｜句型：apologize for + 名词/doing",
      "source": "public/wordbanks/sentence-patterns.json"
    },
    {
      "id": "sentence:sp-32",
      "category": "sentence",
      "type": "choice",
      "prompt": "“I'm sorry—it won't happen again.” 的意思是？",
      "options": [
        "这个本周打折吗？",
        "对不起——不会再发生了。",
        "公交晚了——打车怎么样？",
        "这周五你有空吃晚饭吗？"
      ],
      "answer": 1,
      "hint": "【道歉】不会再发生了。｜保证句式",
      "source": "public/wordbanks/sentence-patterns.json"
    },
    {
      "id": "sentence:sp-33",
      "category": "sentence",
      "type": "choice",
      "prompt": "“That was my fault—I sent the wrong file.” 的意思是？",
      "options": [
        "能请你帮个忙吗？我需要搭车。",
        "说实话，我对搬家感觉复杂。",
        "是我的错——我发错了文件。",
        "没有你我做不到——谢谢。"
      ],
      "answer": 2,
      "hint": "【担责】是我的错。｜口语担责",
      "source": "public/wordbanks/sentence-patterns.json"
    },
    {
      "id": "sentence:sp-34",
      "category": "sentence",
      "type": "choice",
      "prompt": "“Sorry I'm late. — No worries.” 的意思是？",
      "options": [
        "我建议周末提前预订。",
        "非常感谢你帮忙搬家。",
        "保重——下周见。",
        "抱歉迟到。——没事。"
      ],
      "answer": 3,
      "hint": "【回应道歉】没事。｜口语固定回应",
      "source": "public/wordbanks/sentence-patterns.json"
    },
    {
      "id": "sentence:sp-35",
      "category": "sentence",
      "type": "choice",
      "prompt": "“I broke a glass. — Don't worry about it.” 的意思是？",
      "options": [
        "我打碎了杯子。——别放在心上。",
        "毕业后你都在忙什么？",
        "回家替我向家人问好。",
        "我们打篮球——算我一个。"
      ],
      "answer": 0,
      "hint": "【回应道歉】别放在心上。｜句型：worry about sth",
      "source": "public/wordbanks/sentence-patterns.json"
    },
    {
      "id": "sentence:sp-36",
      "category": "sentence",
      "type": "choice",
      "prompt": "“I spilled some water. — It's totally fine.” 的意思是？",
      "options": [
        "两位，靠窗。",
        "我洒了点水。——完全没关系。",
        "我把这事弄清楚——你想取消？",
        "跟你聊得很开心——下次再聊。"
      ],
      "answer": 1,
      "hint": "【回应道歉】完全没关系。｜口语回应",
      "source": "public/wordbanks/sentence-patterns.json"
    },
    {
      "id": "sentence:sp-37",
      "category": "sentence",
      "type": "choice",
      "prompt": "“I'm sorry I forgot. — I understand—these things happen.” 的意思是？",
      "options": [
        "恕我不同意——数据表明并非如此。",
        "所以你的意思是我们需要更多时间？",
        "抱歉我忘了。——我理解，这种事难免。",
        "我把这事弄清楚——你想取消？"
      ],
      "answer": 2,
      "hint": "【回应道歉】我理解，这种事难免。｜安慰式回应",
      "source": "public/wordbanks/sentence-patterns.json"
    },
    {
      "id": "sentence:sp-38",
      "category": "sentence",
      "type": "choice",
      "prompt": "“Do you feel like grabbing a coffee after work?” 的意思是？",
      "options": [
        "这家店的试衣间在哪？",
        "这个有小一号的吗？",
        "住宿期间需要什么请告诉我。",
        "下班后想去喝杯咖啡吗？"
      ],
      "answer": 3,
      "hint": "【邀请】想去喝杯咖啡吗？｜句型：feel like + doing",
      "source": "public/wordbanks/sentence-patterns.json"
    },
    {
      "id": "sentence:sp-39",
      "category": "sentence",
      "type": "choice",
      "prompt": "“Are you free this Friday for dinner?” 的意思是？",
      "options": [
        "这周五你有空吃晚饭吗？",
        "离开时别忘了锁门。",
        "你给我带晚饭？你人真好。",
        "请再说一遍好吗？太吵了。"
      ],
      "answer": 0,
      "hint": "【邀请】这周五你有空吗？｜搭配：be free",
      "source": "public/wordbanks/sentence-patterns.json"
    },
    {
      "id": "sentence:sp-40",
      "category": "sentence",
      "type": "choice",
      "prompt": "“We'd love to have you over for dinner on Saturday.” 的意思是？",
      "options": [
        "我们很想请你周六来家里吃饭。",
        "请再说一遍好吗？太吵了。",
        "谢谢载我。——别客气。",
        "所以我们分摊费用？我觉得说得通。"
      ],
      "answer": 0,
      "hint": "【邀请】我们很想请你来家里吃饭。｜句型：have sb over",
      "source": "public/wordbanks/sentence-patterns.json"
    },
    {
      "id": "sentence:sp-41",
      "category": "sentence",
      "type": "choice",
      "prompt": "“Want to join us for lunch? — I'd love to, thanks!” 的意思是？",
      "options": [
        "这家店的试衣间在哪？",
        "住宿期间需要什么请告诉我。",
        "能请你帮个忙吗？我需要搭车。",
        "想跟我们一起吃午饭吗？——我很乐意，谢谢！"
      ],
      "answer": 3,
      "hint": "【接受邀请】我很乐意，谢谢！｜句型：I'd love to.",
      "source": "public/wordbanks/sentence-patterns.json"
    },
    {
      "id": "sentence:sp-42",
      "category": "sentence",
      "type": "choice",
      "prompt": "“Dinner at seven? That sounds great.” 的意思是？",
      "options": [
        "是我的错——我发错了文件。",
        "你知道这趟公交去市中心吗？",
        "七点吃晚饭？听起来不错。",
        "谢谢邀请，但我来不了。"
      ],
      "answer": 2,
      "hint": "【接受邀请】听起来不错。｜口语接受",
      "source": "public/wordbanks/sentence-patterns.json"
    },
    {
      "id": "sentence:sp-43",
      "category": "sentence",
      "type": "choice",
      "prompt": "“I'd love to, but I'm tied up that day.” 的意思是？",
      "options": [
        "也许值得上网查查折扣。",
        "我很想去，但那天有事脱不开身。",
        "你最好不要错过末班车——很晚了。",
        "我对那个计划不太确定。"
      ],
      "answer": 1,
      "hint": "【委婉拒绝】我很想去，但那天有事。｜搭配：be tied up 忙得脱不开身",
      "source": "public/wordbanks/sentence-patterns.json"
    },
    {
      "id": "sentence:sp-44",
      "category": "sentence",
      "type": "choice",
      "prompt": "“Can't make it today—maybe another time.” 的意思是？",
      "options": [
        "今天去不了——改天吧。",
        "抱歉我没听清——能重复吗？",
        "抱歉迟到。——没事。",
        "我明白你的意思，但我不太同意。"
      ],
      "answer": 0,
      "hint": "【拒绝】改天吧。｜委婉拒绝",
      "source": "public/wordbanks/sentence-patterns.json"
    },
    {
      "id": "sentence:sp-45",
      "category": "sentence",
      "type": "choice",
      "prompt": "“I'm sick, so I'll have to take a rain check.” 的意思是？",
      "options": [
        "这家店的试衣间在哪？",
        "如果我说错了请纠正，你是新来的吧？",
        "我不太明白你的意思——能解释一下吗？",
        "我病了，只好改天。"
      ],
      "answer": 3,
      "hint": "【委婉拒绝】我得改天了。｜习语：take a rain check",
      "source": "public/wordbanks/sentence-patterns.json"
    },
    {
      "id": "sentence:sp-46",
      "category": "sentence",
      "type": "choice",
      "prompt": "“Thanks for the invite, but I can't make it.” 的意思是？",
      "options": [
        "有我能帮忙的就说。",
        "你能来吗？——看情况。",
        "谢谢邀请，但我来不了。",
        "也许值得上网查查折扣。"
      ],
      "answer": 2,
      "hint": "【拒绝】谢谢邀请，但我来不了。｜搭配：make it 赶得上/能到场",
      "source": "public/wordbanks/sentence-patterns.json"
    },
    {
      "id": "sentence:sp-47",
      "category": "sentence",
      "type": "choice",
      "prompt": "“We're playing basketball—count me in.” 的意思是？",
      "options": [
        "我明白你的意思，但我不太同意。",
        "我们打篮球——算我一个。",
        "我对那个计划不太确定。",
        "很晚了；我得走了。"
      ],
      "answer": 1,
      "hint": "【接受】算我一个。｜口语固定说法",
      "source": "public/wordbanks/sentence-patterns.json"
    },
    {
      "id": "sentence:sp-48",
      "category": "sentence",
      "type": "choice",
      "prompt": "“You look tired—you should probably get some rest.” 的意思是？",
      "options": [
        "你看起来很累——最好休息一下。",
        "我们去哪吃？——由你决定。",
        "抱歉我忘了。——我理解，这种事难免。",
        "抱歉迟到。——没事。"
      ],
      "answer": 0,
      "hint": "【建议】你最好休息一下。｜句型：should + 动词原形",
      "source": "public/wordbanks/sentence-patterns.json"
    },
    {
      "id": "sentence:sp-49",
      "category": "sentence",
      "type": "choice",
      "prompt": "“Why don't you try again tomorrow after a good sleep?” 的意思是？",
      "options": [
        "抱歉我没听清——能重复吗？",
        "我们应该早点开始。——我完全同意。",
        "这件夹克多少钱？",
        "何不好好睡一觉明天再试？"
      ],
      "answer": 3,
      "hint": "【建议】你何不明天再试一次？｜句型：Why don't you...?",
      "source": "public/wordbanks/sentence-patterns.json"
    },
    {
      "id": "sentence:sp-50",
      "category": "sentence",
      "type": "choice",
      "prompt": "“The bus is late—how about taking a taxi?” 的意思是？",
      "options": [
        "恕我不同意——数据表明并非如此。",
        "公交晚了——打车怎么样？",
        "买之前我可以试穿吗？",
        "能借你的充电器用一下吗？我手机没电了。"
      ],
      "answer": 1,
      "hint": "【建议】打车怎么样？｜句型：How about + doing?",
      "source": "public/wordbanks/sentence-patterns.json"
    },
    {
      "id": "sentence:sp-51",
      "category": "sentence",
      "type": "choice",
      "prompt": "“I'd suggest booking in advance for the weekend.” 的意思是？",
      "options": [
        "七点吃晚饭？听起来不错。",
        "就我而言，这没什么大不了的。",
        "我建议周末提前预订。",
        "我们九点开始——这样说你能理解吗？"
      ],
      "answer": 2,
      "hint": "【建议】我建议提前预订。｜句型：suggest + doing",
      "source": "public/wordbanks/sentence-patterns.json"
    },
    {
      "id": "sentence:sp-52",
      "category": "sentence",
      "type": "choice",
      "prompt": "“It might be worth checking online for discounts.” 的意思是？",
      "options": [
        "介意开下窗吗？很热。",
        "我不太明白你的意思——能解释一下吗？",
        "这个本周打折吗？",
        "也许值得上网查查折扣。"
      ],
      "answer": 3,
      "hint": "【委婉建议】也许值得上网查一下。｜句型：be worth doing",
      "source": "public/wordbanks/sentence-patterns.json"
    },
    {
      "id": "sentence:sp-53",
      "category": "sentence",
      "type": "choice",
      "prompt": "“You'd better not miss the last train—it's late.” 的意思是？",
      "options": [
        "你最好不要错过末班车——很晚了。",
        "我不太明白你的意思——能解释一下吗？",
        "非常感谢你帮忙搬家。",
        "你能来吗？——看情况。"
      ],
      "answer": 0,
      "hint": "【劝告】你最好不要错过末班车。｜句型：had better not do",
      "source": "public/wordbanks/sentence-patterns.json"
    },
    {
      "id": "sentence:sp-54",
      "category": "sentence",
      "type": "choice",
      "prompt": "“If I were you, I'd wait a bit before buying.” 的意思是？",
      "options": [
        "我打碎了杯子。——别放在心上。",
        "如果我是你，我会等一等再买。",
        "我明白你的意思，但我不太同意。",
        "七点吃晚饭？听起来不错。"
      ],
      "answer": 1,
      "hint": "【虚拟建议】如果我是你，我会再等等。｜句型：If I were you, I'd...",
      "source": "public/wordbanks/sentence-patterns.json"
    },
    {
      "id": "sentence:sp-55",
      "category": "sentence",
      "type": "choice",
      "prompt": "“Make sure you keep the receipt for the warranty.” 的意思是？",
      "options": [
        "不着急——慢慢来有空再回。",
        "我们谁也说服不了谁——求同存异吧。",
        "记得保留收据以备保修。",
        "抱歉回复延误了。"
      ],
      "answer": 2,
      "hint": "【提醒】记得保留收据。｜句型：make sure + 从句",
      "source": "public/wordbanks/sentence-patterns.json"
    },
    {
      "id": "sentence:sp-56",
      "category": "sentence",
      "type": "choice",
      "prompt": "“Don't forget to lock the door when you leave.” 的意思是？",
      "options": [
        "所以我们分摊费用？我觉得说得通。",
        "我建议周末提前预订。",
        "我想退这件衬衫——不合身。",
        "离开时别忘了锁门。"
      ],
      "answer": 3,
      "hint": "【提醒】别忘了锁门。｜句型：forget to do 别忘了做",
      "source": "public/wordbanks/sentence-patterns.json"
    },
    {
      "id": "sentence:sp-57",
      "category": "sentence",
      "type": "choice",
      "prompt": "“Where shall we eat? — It's up to you.” 的意思是？",
      "options": [
        "我们去哪吃？——由你决定。",
        "不合身，能换个大的吗？",
        "离开时别忘了锁门。",
        "我想退这件衬衫——不合身。"
      ],
      "answer": 0,
      "hint": "【决定】由你决定。｜句型：be up to sb",
      "source": "public/wordbanks/sentence-patterns.json"
    },
    {
      "id": "sentence:sp-58",
      "category": "sentence",
      "type": "choice",
      "prompt": "“In my opinion, it's worth the money.” 的意思是？",
      "options": [
        "我打碎了杯子。——别放在心上。",
        "在我看来，这钱花得值。",
        "不合身，能换个大的吗？",
        "你最好不要错过末班车——很晚了。"
      ],
      "answer": 1,
      "hint": "【观点】在我看来，这钱花得值。｜句型：In my opinion, ...",
      "source": "public/wordbanks/sentence-patterns.json"
    },
    {
      "id": "sentence:sp-59",
      "category": "sentence",
      "type": "choice",
      "prompt": "“As far as I'm concerned, it's not a big deal.” 的意思是？",
      "options": [
        "我们谁也说服不了谁——求同存异吧。",
        "记得保留收据以备保修。",
        "就我而言，这没什么大不了的。",
        "第一次来你推荐什么？"
      ],
      "answer": 2,
      "hint": "【观点】就我而言，这没什么大不了的。｜句型：as far as I'm concerned",
      "source": "public/wordbanks/sentence-patterns.json"
    },
    {
      "id": "sentence:sp-60",
      "category": "sentence",
      "type": "choice",
      "prompt": "“I see your point, but I don't quite agree.” 的意思是？",
      "options": [
        "你那句评论具体什么意思？",
        "不着急——慢慢来有空再回。",
        "我明白你的意思，但我不太同意。",
        "回头见——祝你今天顺利！"
      ],
      "answer": 2,
      "hint": "【委婉反对】我明白你的意思，但我不太同意。｜句型：see sb's point",
      "source": "public/wordbanks/sentence-patterns.json"
    },
    {
      "id": "sentence:sp-61",
      "category": "sentence",
      "type": "choice",
      "prompt": "“That's a fair point—I hadn't considered it.” 的意思是？",
      "options": [
        "抱歉麻烦你了。——完全没问题。",
        "说得有道理——我没考虑到。",
        "确认一下，会议是三点，对吧？",
        "我把这事弄清楚——你想取消？"
      ],
      "answer": 1,
      "hint": "【认可观点】说得有道理。｜搭配：a fair point",
      "source": "public/wordbanks/sentence-patterns.json"
    },
    {
      "id": "sentence:sp-62",
      "category": "sentence",
      "type": "choice",
      "prompt": "“We should start early. — I couldn't agree more.” 的意思是？",
      "options": [
        "我们应该早点开始。——我完全同意。",
        "也许值得上网查查折扣。",
        "我们九点开始——这样说你能理解吗？",
        "所以我们分摊费用？我觉得说得通。"
      ],
      "answer": 0,
      "hint": "【强烈同意】我完全同意。｜句型：couldn't agree more",
      "source": "public/wordbanks/sentence-patterns.json"
    },
    {
      "id": "sentence:sp-63",
      "category": "sentence",
      "type": "choice",
      "prompt": "“I'm not sure about that plan.” 的意思是？",
      "options": [
        "这家店的试衣间在哪？",
        "我坐你旁边可以吗？",
        "我明白你的意思，但我不太同意。",
        "我对那个计划不太确定。"
      ],
      "answer": 3,
      "hint": "【委婉反对】我不太确定。｜礼貌表达异议",
      "source": "public/wordbanks/sentence-patterns.json"
    },
    {
      "id": "sentence:sp-64",
      "category": "sentence",
      "type": "choice",
      "prompt": "“Can you come? — It depends.” 的意思是？",
      "options": [
        "确认一下，会议是三点，对吧？",
        "我洒了点水。——完全没关系。",
        "你能来吗？——看情况。",
        "这个本周打折吗？"
      ],
      "answer": 2,
      "hint": "【谨慎回答】看情况。｜句型：depend on...",
      "source": "public/wordbanks/sentence-patterns.json"
    },
    {
      "id": "sentence:sp-65",
      "category": "sentence",
      "type": "choice",
      "prompt": "“There's something in what you say—let me think.” 的意思是？",
      "options": [
        "是我的错——我发错了文件。",
        "你说得有道理——让我想想。",
        "确认一下，会议是三点，对吧？",
        "抱歉回复延误了。"
      ],
      "answer": 1,
      "hint": "【部分同意】你说的有一定道理。｜句型：there's something in...",
      "source": "public/wordbanks/sentence-patterns.json"
    },
    {
      "id": "sentence:sp-66",
      "category": "sentence",
      "type": "choice",
      "prompt": "“We'll never convince each other—let's agree to disagree.” 的意思是？",
      "options": [
        "我们谁也说服不了谁——求同存异吧。",
        "住宿期间需要什么请告诉我。",
        "能借你的充电器用一下吗？我手机没电了。",
        "跟你聊得很开心——下次再聊。"
      ],
      "answer": 0,
      "hint": "【保留分歧】咱们求同存异吧。｜固定说法",
      "source": "public/wordbanks/sentence-patterns.json"
    },
    {
      "id": "sentence:sp-67",
      "category": "sentence",
      "type": "choice",
      "prompt": "“To be honest, I have mixed feelings about the move.” 的意思是？",
      "options": [
        "很合身——我要了。",
        "我明白你的意思，但我不太同意。",
        "如果我说错了请纠正，你是新来的吧？",
        "说实话，我对搬家感觉复杂。"
      ],
      "answer": 3,
      "hint": "【表达感受】说实话，我对此感觉复杂。｜搭配：mixed feelings",
      "source": "public/wordbanks/sentence-patterns.json"
    },
    {
      "id": "sentence:sp-68",
      "category": "sentence",
      "type": "choice",
      "prompt": "“I'm leaning towards the first option for the price.” 的意思是？",
      "options": [
        "如果我是你，我会等一等再买。",
        "是我的错——我发错了文件。",
        "因价格我倾向于第一个方案。",
        "如果能在周五前发给我，我会很感激。"
      ],
      "answer": 2,
      "hint": "【倾向】我倾向于第一个方案。｜句型：lean towards",
      "source": "public/wordbanks/sentence-patterns.json"
    },
    {
      "id": "sentence:sp-69",
      "category": "sentence",
      "type": "choice",
      "prompt": "“On the whole, I think it's a good idea.” 的意思是？",
      "options": [
        "两位，靠窗。",
        "总的来说我觉得这是个好主意。",
        "我不太明白你的意思——能解释一下吗？",
        "能请你帮个忙吗？我需要搭车。"
      ],
      "answer": 1,
      "hint": "【总结观点】总的来说，我觉得这是个好主意。｜句型：on the whole",
      "source": "public/wordbanks/sentence-patterns.json"
    },
    {
      "id": "sentence:sp-70",
      "category": "sentence",
      "type": "choice",
      "prompt": "“So we split the cost? That makes sense to me.” 的意思是？",
      "options": [
        "毕业后你都在忙什么？",
        "很晚了；我得走了。",
        "恕我不同意——数据表明并非如此。",
        "所以我们分摊费用？我觉得说得通。"
      ],
      "answer": 3,
      "hint": "【同意】我觉得这说得通。｜搭配：make sense",
      "source": "public/wordbanks/sentence-patterns.json"
    },
    {
      "id": "sentence:sp-71",
      "category": "sentence",
      "type": "choice",
      "prompt": "“I beg to differ—the data shows otherwise.” 的意思是？",
      "options": [
        "恕我不同意——数据表明并非如此。",
        "能帮我搬这些箱子吗？",
        "我病了，只好改天。",
        "离开时别忘了锁门。"
      ],
      "answer": 0,
      "hint": "【正式反对】恕我不同意。｜正式场合的反对",
      "source": "public/wordbanks/sentence-patterns.json"
    },
    {
      "id": "sentence:sp-72",
      "category": "sentence",
      "type": "choice",
      "prompt": "“Could you tell me where the nearest bank is?” 的意思是？",
      "options": [
        "因价格我倾向于第一个方案。",
        "能告诉我最近的银行在哪吗？",
        "这个本周打折吗？",
        "回家替我向家人问好。"
      ],
      "answer": 1,
      "hint": "【问路】能告诉我最近的银行在哪吗？｜句型：Could you tell me + 宾语从句?",
      "source": "public/wordbanks/sentence-patterns.json"
    },
    {
      "id": "sentence:sp-73",
      "category": "sentence",
      "type": "choice",
      "prompt": "“Do you happen to know if this bus goes downtown?” 的意思是？",
      "options": [
        "请再说一遍好吗？太吵了。",
        "这个有小一号的吗？",
        "你知道这趟公交去市中心吗？",
        "能请你帮个忙吗？我需要搭车。"
      ],
      "answer": 2,
      "hint": "【询问】你知道这趟公交去市中心吗？｜句型：happen to know",
      "source": "public/wordbanks/sentence-patterns.json"
    },
    {
      "id": "sentence:sp-74",
      "category": "sentence",
      "type": "choice",
      "prompt": "“I'm not sure I follow you—can you explain?” 的意思是？",
      "options": [
        "嘿汤姆，新工作怎么样？",
        "因价格我倾向于第一个方案。",
        "离开时别忘了锁门。",
        "我不太明白你的意思——能解释一下吗？"
      ],
      "answer": 3,
      "hint": "【澄清】我不太明白你的意思。｜搭配：follow sb 听懂某人",
      "source": "public/wordbanks/sentence-patterns.json"
    },
    {
      "id": "sentence:sp-75",
      "category": "sentence",
      "type": "choice",
      "prompt": "“What exactly do you mean by that comment?” 的意思是？",
      "options": [
        "你那句评论具体什么意思？",
        "回头见——祝你今天顺利！",
        "这家店的试衣间在哪？",
        "能告诉我最近的银行在哪吗？"
      ],
      "answer": 0,
      "hint": "【澄清】你具体是什么意思？｜句型：What do you mean by...?",
      "source": "public/wordbanks/sentence-patterns.json"
    },
    {
      "id": "sentence:sp-76",
      "category": "sentence",
      "type": "choice",
      "prompt": "“Could you say that again, please? It was noisy.” 的意思是？",
      "options": [
        "抱歉我忘了。——我理解，这种事难免。",
        "请再说一遍好吗？太吵了。",
        "说得有道理——我没考虑到。",
        "抱歉回复延误了。"
      ],
      "answer": 1,
      "hint": "【没听清】请再说一遍好吗？｜礼貌请求",
      "source": "public/wordbanks/sentence-patterns.json"
    },
    {
      "id": "sentence:sp-77",
      "category": "sentence",
      "type": "choice",
      "prompt": "“Sorry, I didn't catch that—could you repeat?” 的意思是？",
      "options": [
        "你救了我——我真的很感激。",
        "你帮了我这么多。——这是我应该做的。",
        "抱歉我没听清——能重复吗？",
        "七点吃晚饭？听起来不错。"
      ],
      "answer": 2,
      "hint": "【没听清】抱歉，我没听清。｜搭配：catch 听清",
      "source": "public/wordbanks/sentence-patterns.json"
    },
    {
      "id": "sentence:sp-78",
      "category": "sentence",
      "type": "choice",
      "prompt": "“Just to confirm, the meeting is at three, right?” 的意思是？",
      "options": [
        "下班后想去喝杯咖啡吗？",
        "抱歉我忘了。——我理解，这种事难免。",
        "能看下菜单吗？",
        "确认一下，会议是三点，对吧？"
      ],
      "answer": 3,
      "hint": "【确认】确认一下，会议是三点，对吧？｜句型：just to confirm",
      "source": "public/wordbanks/sentence-patterns.json"
    },
    {
      "id": "sentence:sp-79",
      "category": "sentence",
      "type": "choice",
      "prompt": "“Let me get this straight—you want to cancel?” 的意思是？",
      "options": [
        "我把这事弄清楚——你想取消？",
        "你最近做什么？——没什么，就是忙工作。",
        "这个有小一号的吗？",
        "没有你我做不到——谢谢。"
      ],
      "answer": 0,
      "hint": "【确认理解】我把这事弄清楚。｜习语：get sth straight",
      "source": "public/wordbanks/sentence-patterns.json"
    },
    {
      "id": "sentence:sp-80",
      "category": "sentence",
      "type": "choice",
      "prompt": "“So what you're saying is we need more time?” 的意思是？",
      "options": [
        "所以你的意思是我们需要更多时间？",
        "我在想你能不能帮我填表。",
        "是我的错——我发错了文件。",
        "谢谢邀请，但我来不了。"
      ],
      "answer": 0,
      "hint": "【复述确认】所以你的意思是……｜句型：what you're saying is...",
      "source": "public/wordbanks/sentence-patterns.json"
    },
    {
      "id": "sentence:sp-81",
      "category": "sentence",
      "type": "choice",
      "prompt": "“Correct me if I'm wrong, but you're new here?” 的意思是？",
      "options": [
        "第一次来你推荐什么？",
        "谢谢邀请，但我来不了。",
        "所以我们分摊费用？我觉得说得通。",
        "如果我说错了请纠正，你是新来的吧？"
      ],
      "answer": 3,
      "hint": "【确认】如果我说错了请纠正。｜固定说法",
      "source": "public/wordbanks/sentence-patterns.json"
    },
    {
      "id": "sentence:sp-82",
      "category": "sentence",
      "type": "choice",
      "prompt": "“We'll start at nine—does that make sense?” 的意思是？",
      "options": [
        "能借你的充电器用一下吗？我手机没电了。",
        "我病了，只好改天。",
        "我们九点开始——这样说你能理解吗？",
        "请再说一遍好吗？太吵了。"
      ],
      "answer": 2,
      "hint": "【确认对方理解】这样说你能理解吗？｜搭配：make sense",
      "source": "public/wordbanks/sentence-patterns.json"
    },
    {
      "id": "sentence:sp-83",
      "category": "sentence",
      "type": "choice",
      "prompt": "“No phones during the exam—am I making myself clear?” 的意思是？",
      "options": [
        "今天去不了——改天吧。",
        "考试期间不准用手机——我说明白了吗？",
        "我洒了点水。——完全没关系。",
        "这个有小一号的吗？"
      ],
      "answer": 1,
      "hint": "【确认】我说明白了吗？｜句型：make oneself clear",
      "source": "public/wordbanks/sentence-patterns.json"
    },
    {
      "id": "sentence:sp-84",
      "category": "sentence",
      "type": "choice",
      "prompt": "“Can I help you? — I'm just looking, thanks.” 的意思是？",
      "options": [
        "需要帮忙吗？——我先看看，谢谢。",
        "如果我说错了请纠正，你是新来的吧？",
        "恕我不同意——数据表明并非如此。",
        "能帮我搬这些箱子吗？"
      ],
      "answer": 0,
      "hint": "【购物】我先看看，谢谢。｜固定说法：just looking",
      "source": "public/wordbanks/sentence-patterns.json"
    },
    {
      "id": "sentence:sp-85",
      "category": "sentence",
      "type": "choice",
      "prompt": "“How much is this jacket?” 的意思是？",
      "options": [
        "不着急——慢慢来有空再回。",
        "谢谢载我。——别客气。",
        "如果我是你，我会等一等再买。",
        "这件夹克多少钱？"
      ],
      "answer": 3,
      "hint": "【询价】这个多少钱？｜最基础的询价句",
      "source": "public/wordbanks/sentence-patterns.json"
    },
    {
      "id": "sentence:sp-86",
      "category": "sentence",
      "type": "choice",
      "prompt": "“Do you have this in a smaller size?” 的意思是？",
      "options": [
        "所以我们分摊费用？我觉得说得通。",
        "两位，靠窗。",
        "这个有小一号的吗？",
        "谢谢载我。——别客气。"
      ],
      "answer": 2,
      "hint": "【尺码】这个有小一号的吗？｜句型：have sth in a size",
      "source": "public/wordbanks/sentence-patterns.json"
    },
    {
      "id": "sentence:sp-87",
      "category": "sentence",
      "type": "choice",
      "prompt": "“Can I try this on before buying?” 的意思是？",
      "options": [
        "我洒了点水。——完全没关系。",
        "买之前我可以试穿吗？",
        "在我看来，这钱花得值。",
        "有我能帮忙的就说。"
      ],
      "answer": 1,
      "hint": "【试穿】我可以试穿吗？｜短语动词：try on",
      "source": "public/wordbanks/sentence-patterns.json"
    },
    {
      "id": "sentence:sp-88",
      "category": "sentence",
      "type": "choice",
      "prompt": "“Where's the fitting room in this store?” 的意思是？",
      "options": [
        "这家店的试衣间在哪？",
        "我打碎了杯子。——别放在心上。",
        "这个有小一号的吗？",
        "好久不见！你气色真好。"
      ],
      "answer": 0,
      "hint": "【购物】试衣间在哪？｜固定说法",
      "source": "public/wordbanks/sentence-patterns.json"
    },
    {
      "id": "sentence:sp-89",
      "category": "sentence",
      "type": "choice",
      "prompt": "“Is this on sale this week?” 的意思是？",
      "options": [
        "如果我是你，我会等一等再买。",
        "能告诉我最近的银行在哪吗？",
        "跟你聊得很开心——下次再聊。",
        "这个本周打折吗？"
      ],
      "answer": 3,
      "hint": "【折扣】这个打折吗？｜搭配：on sale",
      "source": "public/wordbanks/sentence-patterns.json"
    },
    {
      "id": "sentence:sp-90",
      "category": "sentence",
      "type": "choice",
      "prompt": "“Can I get a discount if I buy two?” 的意思是？",
      "options": [
        "很合身——我要了。",
        "买两个能便宜点吗？",
        "不着急——慢慢来有空再回。",
        "下班后想去喝杯咖啡吗？"
      ],
      "answer": 1,
      "hint": "【讲价】能便宜点吗？｜搭配：get a discount",
      "source": "public/wordbanks/sentence-patterns.json"
    },
    {
      "id": "sentence:sp-91",
      "category": "sentence",
      "type": "choice",
      "prompt": "“It fits perfectly—I'll take it.” 的意思是？",
      "options": [
        "说实话，我对搬家感觉复杂。",
        "对不起——不会再发生了。",
        "很合身——我要了。",
        "我们谁也说服不了谁——求同存异吧。"
      ],
      "answer": 2,
      "hint": "【购买】我要了。｜购物固定说法",
      "source": "public/wordbanks/sentence-patterns.json"
    },
    {
      "id": "sentence:sp-92",
      "category": "sentence",
      "type": "choice",
      "prompt": "“Can I pay by card here?” 的意思是？",
      "options": [
        "因价格我倾向于第一个方案。",
        "能请你帮个忙吗？我需要搭车。",
        "保重——下周见。",
        "这里可以刷卡吗？"
      ],
      "answer": 3,
      "hint": "【支付】可以刷卡吗？｜句型：pay by + 支付方式",
      "source": "public/wordbanks/sentence-patterns.json"
    },
    {
      "id": "sentence:sp-93",
      "category": "sentence",
      "type": "choice",
      "prompt": "“Could I have a receipt, please?” 的意思是？",
      "options": [
        "能给我收据吗？",
        "我们去哪吃？——由你决定。",
        "所以你的意思是我们需要更多时间？",
        "很合身——我要了。"
      ],
      "answer": 0,
      "hint": "【收据】能给我收据吗？｜句型：Could I have...?",
      "source": "public/wordbanks/sentence-patterns.json"
    },
    {
      "id": "sentence:sp-94",
      "category": "sentence",
      "type": "choice",
      "prompt": "“I'd like to return this shirt—it doesn't fit.” 的意思是？",
      "options": [
        "你那句评论具体什么意思？",
        "我想退这件衬衫——不合身。",
        "记得保留收据以备保修。",
        "何不好好睡一觉明天再试？"
      ],
      "answer": 1,
      "hint": "【退货】我想退这个。｜句型：I'd like to + 动词原形",
      "source": "public/wordbanks/sentence-patterns.json"
    },
    {
      "id": "sentence:sp-95",
      "category": "sentence",
      "type": "choice",
      "prompt": "“It doesn't fit. Can I exchange it for a larger one?” 的意思是？",
      "options": [
        "谢谢邀请，但我来不了。",
        "也许值得上网查查折扣。",
        "不合身，能换个大的吗？",
        "抱歉迟到。——没事。"
      ],
      "answer": 2,
      "hint": "【换货】不合身，能换吗？｜搭配：fit / exchange",
      "source": "public/wordbanks/sentence-patterns.json"
    },
    {
      "id": "sentence:sp-96",
      "category": "sentence",
      "type": "choice",
      "prompt": "“A table for two, please—by the window.” 的意思是？",
      "options": [
        "在我看来，这钱花得值。",
        "所以我们分摊费用？我觉得说得通。",
        "今天去不了——改天吧。",
        "两位，靠窗。"
      ],
      "answer": 3,
      "hint": "【餐厅】两位。｜句型：a table for + 人数",
      "source": "public/wordbanks/sentence-patterns.json"
    },
    {
      "id": "sentence:sp-97",
      "category": "sentence",
      "type": "choice",
      "prompt": "“Could I see the menu, please?” 的意思是？",
      "options": [
        "能看下菜单吗？",
        "也许值得上网查查折扣。",
        "你给我带晚饭？你人真好。",
        "不合身，能换个大的吗？"
      ],
      "answer": 0,
      "hint": "【餐厅】能看下菜单吗？｜句型：Could I see...?",
      "source": "public/wordbanks/sentence-patterns.json"
    },
    {
      "id": "sentence:sp-98",
      "category": "sentence",
      "type": "choice",
      "prompt": "“What do you recommend for a first visit?” 的意思是？",
      "options": [
        "谢谢载我。——别客气。",
        "第一次来你推荐什么？",
        "介意开下窗吗？很热。",
        "这周五你有空吃晚饭吗？"
      ],
      "answer": 1,
      "hint": "【点餐】你推荐什么？｜搭配：recommend",
      "source": "public/wordbanks/sentence-patterns.json"
    },
    {
      "id": "sentence:sp-99",
      "category": "sentence",
      "type": "choice",
      "prompt": "“I'll have the chicken, please—no sauce.” 的意思是？",
      "options": [
        "说实话，我对搬家感觉复杂。",
        "这个本周打折吗？",
        "我要鸡肉，不要酱。",
        "我们谁也说服不了谁——求同存异吧。"
      ],
      "answer": 2,
      "hint": "【点餐】我要鸡肉。｜句型：I'll have + 菜名",
      "source": "public/wordbanks/sentence-patterns.json"
    },
    {
      "id": "sentence:sp-100",
      "category": "sentence",
      "type": "choice",
      "prompt": "“Could I get that without onions, please?” 的意思是？",
      "options": [
        "既然你来了我们开始开会吧。",
        "无论发生什么保持冷静思考。",
        "我护照丢了——该怎么办？",
        "那个不要洋葱可以吗？"
      ],
      "answer": 3,
      "hint": "【特殊要求】那个不要洋葱可以吗？｜句型：without + 名词",
      "source": "public/wordbanks/sentence-patterns.json"
    },
    {
      "id": "sentence:sp-101",
      "category": "sentence",
      "type": "choice",
      "prompt": "“I'm allergic to nuts—does this dish contain any?” 的意思是？",
      "options": [
        "我对坚果过敏——这菜含坚果吗？",
        "所以你的意思是我们需要更多时间？",
        "我钱包在公交上被偷了。",
        "你看起来很累——最好休息一下。"
      ],
      "answer": 0,
      "hint": "【过敏】我对坚果过敏。｜句型：be allergic to",
      "source": "public/wordbanks/sentence-patterns.json"
    },
    {
      "id": "sentence:sp-102",
      "category": "sentence",
      "type": "choice",
      "prompt": "“Could we get some more water, please?” 的意思是？",
      "options": [
        "公交晚了——打车怎么样？",
        "能再给点水吗？",
        "这个能打包吗？",
        "价格含服务费吗？"
      ],
      "answer": 1,
      "hint": "【加菜】能再给点水吗？｜句型：get some more...",
      "source": "public/wordbanks/sentence-patterns.json"
    },
    {
      "id": "sentence:sp-103",
      "category": "sentence",
      "type": "choice",
      "prompt": "“This isn't what I ordered—I asked for soup.” 的意思是？",
      "options": [
        "所以你的意思是我们需要更多时间？",
        "我房间的网络连不上。",
        "这不是我点的——我要的是汤。",
        "博物馆走路能到吗？"
      ],
      "answer": 2,
      "hint": "【上错菜】这不是我点的。｜句型：what I ordered",
      "source": "public/wordbanks/sentence-patterns.json"
    },
    {
      "id": "sentence:sp-104",
      "category": "sentence",
      "type": "choice",
      "prompt": "“Could we have the bill, please? We're ready.” 的意思是？",
      "options": [
        "我的航班延误了两小时。",
        "我现在好多了，谢谢。",
        "我以前没吃过寿司——你推荐什么？",
        "请结账？我们好了。"
      ],
      "answer": 3,
      "hint": "【结账】请结账。｜英式 bill，美式 check",
      "source": "public/wordbanks/sentence-patterns.json"
    },
    {
      "id": "sentence:sp-105",
      "category": "sentence",
      "type": "choice",
      "prompt": "“Is service included in the price?” 的意思是？",
      "options": [
        "价格含服务费吗？",
        "能帮我在手机上设置一下吗？",
        "你今天怎么样？——老样子。",
        "住宿期间需要什么请告诉我。"
      ],
      "answer": 0,
      "hint": "【结账】含服务费吗？｜句型：be included",
      "source": "public/wordbanks/sentence-patterns.json"
    },
    {
      "id": "sentence:sp-106",
      "category": "sentence",
      "type": "choice",
      "prompt": "“Can I get this to go, please?” 的意思是？",
      "options": [
        "今早我不舒服所以待在家。",
        "这个能打包吗？",
        "能帮我们在塔前拍张照吗？",
        "我们去哪吃？——由你决定。"
      ],
      "answer": 1,
      "hint": "【外带】这个能打包吗？｜美式 to go，英式 takeaway",
      "source": "public/wordbanks/sentence-patterns.json"
    },
    {
      "id": "sentence:sp-107",
      "category": "sentence",
      "type": "choice",
      "prompt": "“It was delicious, thank you—compliments to the chef.” 的意思是？",
      "options": [
        "第一次来你推荐什么？",
        "成人门票多少钱？",
        "很好吃，谢谢——向厨师致意。",
        "我这样动胳膊就疼。"
      ],
      "answer": 2,
      "hint": "【用餐评价】很好吃，谢谢。｜简单评价",
      "source": "public/wordbanks/sentence-patterns.json"
    },
    {
      "id": "sentence:sp-108",
      "category": "sentence",
      "type": "choice",
      "prompt": "“I have a reservation under the name Li.” 的意思是？",
      "options": [
        "你最好不要错过末班车——很晚了。",
        "能在这儿让我下车吗？",
        "你明天什么时间方便？",
        "我有预订，姓李。"
      ],
      "answer": 3,
      "hint": "【入住】我有预订，姓李。｜句型：under the name + 姓氏",
      "source": "public/wordbanks/sentence-patterns.json"
    },
    {
      "id": "sentence:sp-109",
      "category": "sentence",
      "type": "choice",
      "prompt": "“I'd like to check in, please—here's my ID.” 的意思是？",
      "options": [
        "我想办入住——这是我的证件。",
        "是我的错——我发错了文件。",
        "下班后想去喝杯咖啡吗？",
        "对不起——不会再发生了。"
      ],
      "answer": 0,
      "hint": "【入住】我想办入住。｜短语动词：check in",
      "source": "public/wordbanks/sentence-patterns.json"
    },
    {
      "id": "sentence:sp-110",
      "category": "sentence",
      "type": "choice",
      "prompt": "“What time is check-out tomorrow?” 的意思是？",
      "options": [
        "我有点不舒服，所以不去聚会了。",
        "这个我们私下再聊。",
        "明天几点退房？",
        "你给我留了座位——你真好！"
      ],
      "answer": 2,
      "hint": "【退房】几点退房？｜固定说法",
      "source": "public/wordbanks/sentence-patterns.json"
    },
    {
      "id": "sentence:sp-111",
      "category": "sentence",
      "type": "choice",
      "prompt": "“Could I have a late check-out at two?” 的意思是？",
      "options": [
        "我从没见过车站这么多人。",
        "能延迟到两点退房吗？",
        "我房间的网络连不上。",
        "我这样动胳膊就疼。"
      ],
      "answer": 1,
      "hint": "【请求】能延迟退房吗？｜搭配：late check-out",
      "source": "public/wordbanks/sentence-patterns.json"
    },
    {
      "id": "sentence:sp-112",
      "category": "sentence",
      "type": "choice",
      "prompt": "“Is breakfast included in the room rate?” 的意思是？",
      "options": [
        "房费含早餐吗？",
        "回头见——祝你今天顺利！",
        "请问出口在哪边？",
        "我共享屏幕你们看图表。"
      ],
      "answer": 0,
      "hint": "【酒店】含早餐吗？｜句型：be included",
      "source": "public/wordbanks/sentence-patterns.json"
    },
    {
      "id": "sentence:sp-113",
      "category": "sentence",
      "type": "choice",
      "prompt": "“The air conditioner isn't working in my room.” 的意思是？",
      "options": [
        "你最近做什么？——没什么，就是忙工作。",
        "今早我不舒服所以待在家。",
        "抱歉回复延误了。",
        "我房间的空调坏了。"
      ],
      "answer": 3,
      "hint": "【投诉】空调坏了。｜句型：sth isn't working",
      "source": "public/wordbanks/sentence-patterns.json"
    },
    {
      "id": "sentence:sp-114",
      "category": "sentence",
      "type": "choice",
      "prompt": "“Could you send someone up to fix it?” 的意思是？",
      "options": [
        "你最好不要错过末班车——很晚了。",
        "买两个能便宜点吗？",
        "能派人上来修吗？",
        "房费含早餐吗？"
      ],
      "answer": 2,
      "hint": "【请求】能派人上来修吗？｜句型：send sb up to do",
      "source": "public/wordbanks/sentence-patterns.json"
    },
    {
      "id": "sentence:sp-115",
      "category": "sentence",
      "type": "choice",
      "prompt": "“Could I get an extra towel, please?” 的意思是？",
      "options": [
        "我想要靠窗座位。",
        "能多给一条毛巾吗？",
        "到那里要多久？",
        "能延迟到两点退房吗？"
      ],
      "answer": 1,
      "hint": "【请求】能多给一条毛巾吗？｜句型：an extra + 名词",
      "source": "public/wordbanks/sentence-patterns.json"
    },
    {
      "id": "sentence:sp-116",
      "category": "sentence",
      "type": "choice",
      "prompt": "“Could I leave my luggage here until noon?” 的意思是？",
      "options": [
        "我能把行李寄存到中午吗？",
        "尽管很晚了她还在写报告。",
        "今早我不舒服所以待在家。",
        "因价格我倾向于第一个方案。"
      ],
      "answer": 0,
      "hint": "【寄存】我能把行李寄存到中午吗？｜句型：leave sth here until...",
      "source": "public/wordbanks/sentence-patterns.json"
    },
    {
      "id": "sentence:sp-117",
      "category": "sentence",
      "type": "choice",
      "prompt": "“I'd like to check out, please.” 的意思是？",
      "options": [
        "无论发生什么保持冷静思考。",
        "这不是我点的——我要的是汤。",
        "我们去哪吃？——由你决定。",
        "我要退房。"
      ],
      "answer": 3,
      "hint": "【退房】我要退房。｜短语动词：check out",
      "source": "public/wordbanks/sentence-patterns.json"
    },
    {
      "id": "sentence:sp-118",
      "category": "sentence",
      "type": "choice",
      "prompt": "“Excuse me, how do I get to the station from here?” 的意思是？",
      "options": [
        "需要帮忙吗？——我先看看，谢谢。",
        "能多给一条毛巾吗？",
        "请问去车站怎么走？",
        "有什么我该知道的副作用吗？"
      ],
      "answer": 2,
      "hint": "【问路】请问去车站怎么走？｜句型：How do I get to...?",
      "source": "public/wordbanks/sentence-patterns.json"
    },
    {
      "id": "sentence:sp-119",
      "category": "sentence",
      "type": "choice",
      "prompt": "“Is the museum within walking distance?” 的意思是？",
      "options": [
        "我钱包在公交上被偷了。",
        "博物馆走路能到吗？",
        "你明天什么时间方便？",
        "能把地址发短信给我吗？"
      ],
      "answer": 1,
      "hint": "【距离】走路能到吗？｜搭配：within walking distance",
      "source": "public/wordbanks/sentence-patterns.json"
    },
    {
      "id": "sentence:sp-120",
      "category": "sentence",
      "type": "choice",
      "prompt": "“Which way is the exit, please?” 的意思是？",
      "options": [
        "我在考虑上网课学编程。",
        "请问出口在哪边？",
        "练琴越多进步越大。",
        "今天去不了——改天吧。"
      ],
      "answer": 1,
      "hint": "【方向】出口在哪边？｜句型：Which way is...?",
      "source": "public/wordbanks/sentence-patterns.json"
    },
    {
      "id": "sentence:sp-121",
      "category": "sentence",
      "type": "choice",
      "prompt": "“Go straight and turn left at the corner; the bank is there.” 的意思是？",
      "options": [
        "我十分钟后到，我保证。",
        "有英文导游吗？",
        "直走拐角左转；银行就在那。",
        "你看起来很累——最好休息一下。"
      ],
      "answer": 2,
      "hint": "【指路】直走，在拐角左转。｜祈使句指路",
      "source": "public/wordbanks/sentence-patterns.json"
    },
    {
      "id": "sentence:sp-122",
      "category": "sentence",
      "type": "choice",
      "prompt": "“The station? It's about a ten-minute walk.” 的意思是？",
      "options": [
        "抱歉我忘了。——我理解，这种事难免。",
        "我们谁也说服不了谁——求同存异吧。",
        "会议能推到今天下午三点吗？",
        "车站？大约走十分钟。"
      ],
      "answer": 3,
      "hint": "【距离】大约走十分钟。｜复合形容词：a ten-minute walk",
      "source": "public/wordbanks/sentence-patterns.json"
    },
    {
      "id": "sentence:sp-123",
      "category": "sentence",
      "type": "choice",
      "prompt": "“Does this bus go to the city center?” 的意思是？",
      "options": [
        "这趟车去市中心吗？",
        "对不起——不会再发生了。",
        "如果下雨我们就待在家看电影。",
        "下班后想去喝杯咖啡吗？"
      ],
      "answer": 0,
      "hint": "【公交】这趟车去市中心吗？｜句型：Does this bus go to...?",
      "source": "public/wordbanks/sentence-patterns.json"
    },
    {
      "id": "sentence:sp-124",
      "category": "sentence",
      "type": "choice",
      "prompt": "“How many stops is it to the museum?” 的意思是？",
      "options": [
        "我拿到奖学金了——高兴坏了。",
        "到博物馆有几站？",
        "这个本周打折吗？",
        "能再给点水吗？"
      ],
      "answer": 1,
      "hint": "【公交】有几站？｜句型：How many stops...?",
      "source": "public/wordbanks/sentence-patterns.json"
    },
    {
      "id": "sentence:sp-125",
      "category": "sentence",
      "type": "choice",
      "prompt": "“Where do I transfer for Line 4?” 的意思是？",
      "options": [
        "救命！快叫救护车！",
        "确认一下，会议是三点，对吧？",
        "换乘 4 号线在哪换？",
        "伤口很深，但没看上去那么糟。"
      ],
      "answer": 2,
      "hint": "【换乘】我在哪换乘？｜动词：transfer",
      "source": "public/wordbanks/sentence-patterns.json"
    },
    {
      "id": "sentence:sp-126",
      "category": "sentence",
      "type": "choice",
      "prompt": "“I'd like to go to this address, please.” 的意思是？",
      "options": [
        "我对那个计划不太确定。",
        "我房间的网络连不上。",
        "你明天什么时间方便？",
        "我想去这个地址。"
      ],
      "answer": 3,
      "hint": "【打车】我想去这个地址。｜句型：I'd like to go to...",
      "source": "public/wordbanks/sentence-patterns.json"
    },
    {
      "id": "sentence:sp-127",
      "category": "sentence",
      "type": "choice",
      "prompt": "“Could you drop me off here, please?” 的意思是？",
      "options": [
        "能在这儿让我下车吗？",
        "下班后想去喝杯咖啡吗？",
        "我刚写完报告——现在发。",
        "大家都到了——我们开始吧。"
      ],
      "answer": 0,
      "hint": "【打车】能在这儿让我下车吗？｜短语动词：drop sb off",
      "source": "public/wordbanks/sentence-patterns.json"
    },
    {
      "id": "sentence:sp-128",
      "category": "sentence",
      "type": "choice",
      "prompt": "“How long will it take to get there?” 的意思是？",
      "options": [
        "有什么我该知道的副作用吗？",
        "到那里要多久？",
        "路在修，走别的路线。",
        "除非你快点，否则赶不上火车。"
      ],
      "answer": 1,
      "hint": "【时间】要多久？｜句型：How long will it take?",
      "source": "public/wordbanks/sentence-patterns.json"
    },
    {
      "id": "sentence:sp-129",
      "category": "sentence",
      "type": "choice",
      "prompt": "“I think I'm lost—can you help me?” 的意思是？",
      "options": [
        "抱歉我掉线了——错过了什么？",
        "你能帮我搬这个沙发吗？",
        "我好像迷路了——能帮我吗？",
        "这个本周打折吗？"
      ],
      "answer": 2,
      "hint": "【迷路】我好像迷路了。｜搭配：be lost",
      "source": "public/wordbanks/sentence-patterns.json"
    },
    {
      "id": "sentence:sp-130",
      "category": "sentence",
      "type": "choice",
      "prompt": "“Where is the check-in counter for this airline?” 的意思是？",
      "options": [
        "这家航空公司的值机柜台在哪？",
        "不合身，能换个大的吗？",
        "住宿期间需要什么请告诉我。",
        "这不是我点的——我要的是汤。"
      ],
      "answer": 0,
      "hint": "【机场】值机柜台在哪？｜固定说法",
      "source": "public/wordbanks/sentence-patterns.json"
    },
    {
      "id": "sentence:sp-131",
      "category": "sentence",
      "type": "choice",
      "prompt": "“I'd like a window seat, please.” 的意思是？",
      "options": [
        "我没有需要申报的。",
        "这个本周打折吗？",
        "我坐你旁边可以吗？",
        "我想要靠窗座位。"
      ],
      "answer": 3,
      "hint": "【值机】我想要靠窗座位。｜搭配：a window seat",
      "source": "public/wordbanks/sentence-patterns.json"
    },
    {
      "id": "sentence:sp-132",
      "category": "sentence",
      "type": "choice",
      "prompt": "“Is this flight on time?” 的意思是？",
      "options": [
        "我坐你旁边可以吗？",
        "我在开车——一会儿回你电话。",
        "这班飞机准点吗？",
        "我们九点开始——这样说你能理解吗？"
      ],
      "answer": 2,
      "hint": "【航班】这班飞机准点吗？｜搭配：on time",
      "source": "public/wordbanks/sentence-patterns.json"
    },
    {
      "id": "sentence:sp-133",
      "category": "sentence",
      "type": "choice",
      "prompt": "“My flight has been delayed by two hours.” 的意思是？",
      "options": [
        "我十分钟后到，我保证。",
        "我的航班延误了两小时。",
        "继续——熟能生巧。",
        "面试请提前十分钟到。"
      ],
      "answer": 1,
      "hint": "【航班】我的航班延误了。｜被动完成时",
      "source": "public/wordbanks/sentence-patterns.json"
    },
    {
      "id": "sentence:sp-134",
      "category": "sentence",
      "type": "choice",
      "prompt": "“I've missed my connecting flight—what can I do?” 的意思是？",
      "options": [
        "我错过转机了——怎么办？",
        "我护照丢了——该怎么办？",
        "如果下雨我们就待在家看电影。",
        "说实话，我对搬家感觉复杂。"
      ],
      "answer": 0,
      "hint": "【航班】我错过转机了。｜搭配：connecting flight",
      "source": "public/wordbanks/sentence-patterns.json"
    },
    {
      "id": "sentence:sp-135",
      "category": "sentence",
      "type": "choice",
      "prompt": "“Where can I pick up my luggage?” 的意思是？",
      "options": [
        "是约翰打碎了窗户，不是我。",
        "我想退这件衬衫——不合身。",
        "这个本周打折吗？",
        "在哪取行李？"
      ],
      "answer": 3,
      "hint": "【行李】在哪取行李？｜短语动词：pick up",
      "source": "public/wordbanks/sentence-patterns.json"
    },
    {
      "id": "sentence:sp-136",
      "category": "sentence",
      "type": "choice",
      "prompt": "“My suitcase hasn't arrived from the flight.” 的意思是？",
      "options": [
        "能请你帮个忙吗？我需要搭车。",
        "我会邮件跟进细节。",
        "我的行李箱没随航班到。",
        "我护照丢了——该怎么办？"
      ],
      "answer": 2,
      "hint": "【行李】我的行李箱没到。｜现在完成时否定",
      "source": "public/wordbanks/sentence-patterns.json"
    },
    {
      "id": "sentence:sp-137",
      "category": "sentence",
      "type": "choice",
      "prompt": "“I'm here on vacation for a week.” 的意思是？",
      "options": [
        "只要你开心，我就满意你的选择。",
        "我来度假一周。",
        "签证要填这张表吗？",
        "有我能帮忙的就说。"
      ],
      "answer": 1,
      "hint": "【海关】我来度假。｜搭配：on vacation",
      "source": "public/wordbanks/sentence-patterns.json"
    },
    {
      "id": "sentence:sp-138",
      "category": "sentence",
      "type": "choice",
      "prompt": "“I have nothing to declare.” 的意思是？",
      "options": [
        "我没有需要申报的。",
        "恕我不同意——数据表明并非如此。",
        "需要帮忙吗？——我先看看，谢谢。",
        "我想从账户取点现金。"
      ],
      "answer": 0,
      "hint": "【海关】我没有需要申报的。｜句型：have nothing to + 动词",
      "source": "public/wordbanks/sentence-patterns.json"
    },
    {
      "id": "sentence:sp-139",
      "category": "sentence",
      "type": "choice",
      "prompt": "“Do I need to fill out this form for the visa?” 的意思是？",
      "options": [
        "我的航班延误了两小时。",
        "这是我第一次见这种鸟。",
        "能帮我在手机上设置一下吗？",
        "签证要填这张表吗？"
      ],
      "answer": 3,
      "hint": "【表格】需要填这张表吗？｜短语动词：fill out",
      "source": "public/wordbanks/sentence-patterns.json"
    },
    {
      "id": "sentence:sp-140",
      "category": "sentence",
      "type": "choice",
      "prompt": "“Help! Someone call an ambulance!” 的意思是？",
      "options": [
        "能看下菜单吗？",
        "我们很想请你周六来家里吃饭。",
        "我十分钟后到，我保证。",
        "救命！快叫救护车！"
      ],
      "answer": 3,
      "hint": "【紧急】救命！｜最直接的求救",
      "source": "public/wordbanks/sentence-patterns.json"
    },
    {
      "id": "sentence:sp-141",
      "category": "sentence",
      "type": "choice",
      "prompt": "“Call an ambulance, please—he's hurt!” 的意思是？",
      "options": [
        "请叫救护车——他受伤了！",
        "今天美元汇率多少？",
        "她在这儿工作五年了。",
        "我的航班延误了两小时。"
      ],
      "answer": 0,
      "hint": "【紧急】请叫救护车！｜搭配：call an ambulance",
      "source": "public/wordbanks/sentence-patterns.json"
    },
    {
      "id": "sentence:sp-142",
      "category": "sentence",
      "type": "choice",
      "prompt": "“There's been an accident at the corner.” 的意思是？",
      "options": [
        "我想退这件衬衫——不合身。",
        "拐角处出事故了。",
        "直走拐角左转；银行就在那。",
        "请再说一遍好吗？太吵了。"
      ],
      "answer": 1,
      "hint": "【紧急】出事故了。｜句型：There's been + 名词",
      "source": "public/wordbanks/sentence-patterns.json"
    },
    {
      "id": "sentence:sp-143",
      "category": "sentence",
      "type": "choice",
      "prompt": "“I need a doctor—I feel dizzy.” 的意思是？",
      "options": [
        "能在这儿让我下车吗？",
        "是我的错——我发错了文件。",
        "我需要医生——我头晕。",
        "我需要的是好好睡一觉——我累坏了。"
      ],
      "answer": 2,
      "hint": "【就医】我需要医生。｜简单求助",
      "source": "public/wordbanks/sentence-patterns.json"
    },
    {
      "id": "sentence:sp-144",
      "category": "sentence",
      "type": "choice",
      "prompt": "“I've lost my passport—what should I do?” 的意思是？",
      "options": [
        "总的来说我觉得这是个好主意。",
        "我把这事弄清楚——你想取消？",
        "这家航空公司的值机柜台在哪？",
        "我护照丢了——该怎么办？"
      ],
      "answer": 3,
      "hint": "【丢失】我护照丢了。｜现在完成时表结果",
      "source": "public/wordbanks/sentence-patterns.json"
    },
    {
      "id": "sentence:sp-145",
      "category": "sentence",
      "type": "choice",
      "prompt": "“My wallet was stolen on the bus.” 的意思是？",
      "options": [
        "我钱包在公交上被偷了。",
        "我的行李箱没随航班到。",
        "没有你我做不到——谢谢。",
        "下班后想去喝杯咖啡吗？"
      ],
      "answer": 0,
      "hint": "【被盗】我钱包被偷了。｜被动语态",
      "source": "public/wordbanks/sentence-patterns.json"
    },
    {
      "id": "sentence:sp-146",
      "category": "sentence",
      "type": "choice",
      "prompt": "“Could you call the police, please?” 的意思是？",
      "options": [
        "会议能推到今天下午三点吗？",
        "能报警吗？",
        "我的行李箱没随航班到。",
        "我以前没吃过寿司——你推荐什么？"
      ],
      "answer": 1,
      "hint": "【报警】能报警吗？｜句型：Could you...?",
      "source": "public/wordbanks/sentence-patterns.json"
    },
    {
      "id": "sentence:sp-147",
      "category": "sentence",
      "type": "choice",
      "prompt": "“Is there a pharmacy nearby that's open now?” 的意思是？",
      "options": [
        "到博物馆有几站？",
        "你帮了我这么多。——这是我应该做的。",
        "附近有现在开着的药店吗？",
        "我受不了街上的噪音。"
      ],
      "answer": 2,
      "hint": "【药店】附近有药店吗？｜句型：Is there... nearby?",
      "source": "public/wordbanks/sentence-patterns.json"
    },
    {
      "id": "sentence:sp-148",
      "category": "sentence",
      "type": "choice",
      "prompt": "“I'm having chest pain and trouble breathing.” 的意思是？",
      "options": [
        "也许值得上网查查折扣。",
        "就我而言，这没什么大不了的。",
        "我洒了点水。——完全没关系。",
        "我胸口疼还喘不上气。"
      ],
      "answer": 3,
      "hint": "【就医】我胸口疼。｜句型：have + 症状",
      "source": "public/wordbanks/sentence-patterns.json"
    },
    {
      "id": "sentence:sp-149",
      "category": "sentence",
      "type": "choice",
      "prompt": "“I'm allergic to penicillin—is there another option?” 的意思是？",
      "options": [
        "我对青霉素过敏——有别的选择吗？",
        "你最好不要错过末班车——很晚了。",
        "记得保留收据以备保修。",
        "确认一下我们理解一致，截止日期是周五。"
      ],
      "answer": 0,
      "hint": "【就医】我对青霉素过敏。｜句型：be allergic to",
      "source": "public/wordbanks/sentence-patterns.json"
    },
    {
      "id": "sentence:sp-150",
      "category": "sentence",
      "type": "choice",
      "prompt": "“I don't feel well—I need to lie down.” 的意思是？",
      "options": [
        "为了省时间我们打车去车站。",
        "我们六点半在入口见。",
        "我不舒服——需要躺下。",
        "我要鸡肉，不要酱。"
      ],
      "answer": 2,
      "hint": "【就医】我不舒服。｜句型：feel well",
      "source": "public/wordbanks/sentence-patterns.json"
    },
    {
      "id": "sentence:sp-151",
      "category": "sentence",
      "type": "choice",
      "prompt": "“I have a headache and a sore throat.” 的意思是？",
      "options": [
        "你今天怎么样？——老样子。",
        "我头疼嗓子疼。",
        "我们六点半在入口见。",
        "最后一部分我没太懂——能重复吗？"
      ],
      "answer": 1,
      "hint": "【症状】我头疼、嗓子疼。｜句型：have a + 症状",
      "source": "public/wordbanks/sentence-patterns.json"
    },
    {
      "id": "sentence:sp-152",
      "category": "sentence",
      "type": "choice",
      "prompt": "“It hurts when I move my arm like this.” 的意思是？",
      "options": [
        "我这样动胳膊就疼。",
        "检测是阴性？总算放心了。",
        "谢谢大家的时间——下周见。",
        "拐角处出事故了。"
      ],
      "answer": 0,
      "hint": "【症状】我动胳膊就疼。｜句型：It hurts when...",
      "source": "public/wordbanks/sentence-patterns.json"
    },
    {
      "id": "sentence:sp-153",
      "category": "sentence",
      "type": "choice",
      "prompt": "“I've had a fever since yesterday evening.” 的意思是？",
      "options": [
        "那个我们稍后再谈——还有其他议题。",
        "救命！快叫救护车！",
        "附近有现在开着的药店吗？",
        "我从昨晚开始发烧。"
      ],
      "answer": 3,
      "hint": "【症状】我从昨天开始发烧。｜句型：have had + since",
      "source": "public/wordbanks/sentence-patterns.json"
    },
    {
      "id": "sentence:sp-154",
      "category": "sentence",
      "type": "choice",
      "prompt": "“How often should I take this medicine?” 的意思是？",
      "options": [
        "没有你我做不到——谢谢。",
        "伤口很深，但没看上去那么糟。",
        "这药我多久吃一次？",
        "嘿汤姆，新工作怎么样？"
      ],
      "answer": 2,
      "hint": "【用药】这药多久吃一次？｜句型：How often should I...?",
      "source": "public/wordbanks/sentence-patterns.json"
    },
    {
      "id": "sentence:sp-155",
      "category": "sentence",
      "type": "choice",
      "prompt": "“Are there any side effects I should know about?” 的意思是？",
      "options": [
        "我等公交等烦了。",
        "有什么我该知道的副作用吗？",
        "能延迟到两点退房吗？",
        "我的航班延误了两小时。"
      ],
      "answer": 1,
      "hint": "【用药】有副作用吗？｜搭配：side effects",
      "source": "public/wordbanks/sentence-patterns.json"
    },
    {
      "id": "sentence:sp-156",
      "category": "sentence",
      "type": "choice",
      "prompt": "“Do I need a prescription for this medicine?” 的意思是？",
      "options": [
        "这药需要处方吗？",
        "如果下雨我们就待在家看电影。",
        "我们很想请你周六来家里吃饭。",
        "你最近做什么？——没什么，就是忙工作。"
      ],
      "answer": 0,
      "hint": "【药店】需要处方吗？｜名词：prescription",
      "source": "public/wordbanks/sentence-patterns.json"
    },
    {
      "id": "sentence:sp-157",
      "category": "sentence",
      "type": "choice",
      "prompt": "“Can I take this with food or on an empty stomach?” 的意思是？",
      "options": [
        "能告诉我最近的银行在哪吗？",
        "回家替我向家人问好。",
        "那个我们稍后再谈——还有其他议题。",
        "这药能随餐吃还是空腹？"
      ],
      "answer": 3,
      "hint": "【用药】这个可以随餐吃吗？｜句型：take sth with food",
      "source": "public/wordbanks/sentence-patterns.json"
    },
    {
      "id": "sentence:sp-158",
      "category": "sentence",
      "type": "choice",
      "prompt": "“I'm feeling much better now, thanks.” 的意思是？",
      "options": [
        "幸运的是事故中没有东西损坏。",
        "我头疼嗓子疼。",
        "我现在好多了，谢谢。",
        "谢谢大家的时间——下周见。"
      ],
      "answer": 2,
      "hint": "【恢复】我现在好多了。｜比较级 better",
      "source": "public/wordbanks/sentence-patterns.json"
    },
    {
      "id": "sentence:sp-159",
      "category": "sentence",
      "type": "choice",
      "prompt": "“Take care of yourself and get some rest.” 的意思是？",
      "options": [
        "包裹明天上午送达。",
        "照顾好自己多休息。",
        "只要你开心，我就满意你的选择。",
        "我到的时候会议已经结束了。"
      ],
      "answer": 1,
      "hint": "【关心】照顾好自己。｜固定说法",
      "source": "public/wordbanks/sentence-patterns.json"
    },
    {
      "id": "sentence:sp-160",
      "category": "sentence",
      "type": "choice",
      "prompt": "“I'd like to open an account with this bank.” 的意思是？",
      "options": [
        "你打电话时我正要走——来得正好。",
        "我想在这家银行开个账户。",
        "这个我们私下再聊。",
        "我要鸡肉，不要酱。"
      ],
      "answer": 1,
      "hint": "【银行】我想开个账户。｜搭配：open an account",
      "source": "public/wordbanks/sentence-patterns.json"
    },
    {
      "id": "sentence:sp-161",
      "category": "sentence",
      "type": "choice",
      "prompt": "“I'd like to withdraw some cash from my account.” 的意思是？",
      "options": [
        "这里可以刷卡吗？",
        "抱歉我没听清——能重复吗？",
        "我想从账户取点现金。",
        "我需要的是好好睡一觉——我累坏了。"
      ],
      "answer": 2,
      "hint": "【银行】我想取点现金。｜搭配：withdraw cash",
      "source": "public/wordbanks/sentence-patterns.json"
    },
    {
      "id": "sentence:sp-162",
      "category": "sentence",
      "type": "choice",
      "prompt": "“What's the exchange rate today for US dollars?” 的意思是？",
      "options": [
        "你那句评论具体什么意思？",
        "抱歉迟到。——没事。",
        "我从没见过车站这么多人。",
        "今天美元汇率多少？"
      ],
      "answer": 3,
      "hint": "【换汇】今天汇率多少？｜搭配：exchange rate",
      "source": "public/wordbanks/sentence-patterns.json"
    },
    {
      "id": "sentence:sp-163",
      "category": "sentence",
      "type": "choice",
      "prompt": "“Could you break this bill into smaller notes?” 的意思是？",
      "options": [
        "能把这个钱破成零钱吗？",
        "这个我们私下再聊。",
        "我们六点半在入口见。",
        "到那里要多久？"
      ],
      "answer": 0,
      "hint": "【换零钱】能把这个钱破开吗？｜搭配：break a bill",
      "source": "public/wordbanks/sentence-patterns.json"
    },
    {
      "id": "sentence:sp-164",
      "category": "sentence",
      "type": "choice",
      "prompt": "“My card was declined—can I try another one?” 的意思是？",
      "options": [
        "我好像迷路了——能帮我吗？",
        "我的卡被拒了——能换一张试吗？",
        "这药能随餐吃还是空腹？",
        "我通过动手学得最好，不是看书。"
      ],
      "answer": 1,
      "hint": "【支付】我的卡被拒了。｜搭配：be declined",
      "source": "public/wordbanks/sentence-patterns.json"
    },
    {
      "id": "sentence:sp-165",
      "category": "sentence",
      "type": "choice",
      "prompt": "“Could you speak up a little? I can't hear you.” 的意思是？",
      "options": [
        "能告诉我最近的银行在哪吗？",
        "七点吃晚饭？听起来不错。",
        "能大声一点吗？我听不见。",
        "如果能在周五前发给我，我会很感激。"
      ],
      "answer": 2,
      "hint": "【电话】能大声一点吗？｜短语动词：speak up",
      "source": "public/wordbanks/sentence-patterns.json"
    },
    {
      "id": "sentence:sp-166",
      "category": "sentence",
      "type": "choice",
      "prompt": "“The line is breaking up—can you call again?” 的意思是？",
      "options": [
        "我习惯早起上班。",
        "这个有小一号的吗？",
        "我的卡被拒了——能换一张试吗？",
        "信号断断续续——能再打一次吗？"
      ],
      "answer": 3,
      "hint": "【电话】信号断断续续。｜短语动词：break up",
      "source": "public/wordbanks/sentence-patterns.json"
    },
    {
      "id": "sentence:sp-167",
      "category": "sentence",
      "type": "choice",
      "prompt": "“I'm driving—I'll call you back in a minute.” 的意思是？",
      "options": [
        "我在开车——一会儿回你电话。",
        "嘿汤姆，新工作怎么样？",
        "我来这出差三天。",
        "你明天什么时间方便？"
      ],
      "answer": 0,
      "hint": "【电话】我一会儿回你电话。｜短语动词：call sb back",
      "source": "public/wordbanks/sentence-patterns.json"
    },
    {
      "id": "sentence:sp-168",
      "category": "sentence",
      "type": "choice",
      "prompt": "“Could you send me the address by text?” 的意思是？",
      "options": [
        "也许值得上网查查折扣。",
        "能把地址发短信给我吗？",
        "你救了我——我真的很感激。",
        "你昨天考得怎么样？"
      ],
      "answer": 1,
      "hint": "【短信】能把地址发短信给我吗？｜句型：by text",
      "source": "public/wordbanks/sentence-patterns.json"
    },
    {
      "id": "sentence:sp-169",
      "category": "sentence",
      "type": "choice",
      "prompt": "“What's the Wi-Fi password for the café?” 的意思是？",
      "options": [
        "我们很想请你周六来家里吃饭。",
        "抱歉我掉线了——错过了什么？",
        "咖啡馆的 Wi-Fi 密码是多少？",
        "我在考虑上网课学编程。"
      ],
      "answer": 2,
      "hint": "【网络】Wi-Fi 密码是多少？｜日常必问句",
      "source": "public/wordbanks/sentence-patterns.json"
    },
    {
      "id": "sentence:sp-170",
      "category": "sentence",
      "type": "choice",
      "prompt": "“The internet isn't working in my room.” 的意思是？",
      "options": [
        "我房间的网络连不上。",
        "你最好不要错过末班车——很晚了。",
        "路在修，走别的路线。",
        "我的航班延误了两小时。"
      ],
      "answer": 0,
      "hint": "【网络】网连不上。｜句型：sth isn't working",
      "source": "public/wordbanks/sentence-patterns.json"
    },
    {
      "id": "sentence:sp-171",
      "category": "sentence",
      "type": "choice",
      "prompt": "“Could you help me set this up on my phone?” 的意思是？",
      "options": [
        "虽然贵，但质量值得。",
        "我们很想请你周六来家里吃饭。",
        "幸运的是事故中没有东西损坏。",
        "能帮我在手机上设置一下吗？"
      ],
      "answer": 3,
      "hint": "【服务】能帮我设置一下吗？｜短语动词：set up",
      "source": "public/wordbanks/sentence-patterns.json"
    },
    {
      "id": "sentence:sp-172",
      "category": "sentence",
      "type": "choice",
      "prompt": "“Could you take a picture of us in front of the tower?” 的意思是？",
      "options": [
        "无论发生什么保持冷静思考。",
        "回头见——祝你今天顺利！",
        "能帮我们在塔前拍张照吗？",
        "我下周考试在备考，所以很忙。"
      ],
      "answer": 2,
      "hint": "【拍照】能帮我们拍张照吗？｜句型：take a picture of sb",
      "source": "public/wordbanks/sentence-patterns.json"
    },
    {
      "id": "sentence:sp-173",
      "category": "sentence",
      "type": "choice",
      "prompt": "“Is photography allowed here without a permit?” 的意思是？",
      "options": [
        "我房间的网络连不上。",
        "这里不用许可就能拍照吗？",
        "我小时候住在上海。",
        "到博物馆有几站？"
      ],
      "answer": 1,
      "hint": "【规定】这里可以拍照吗？｜句型：be allowed",
      "source": "public/wordbanks/sentence-patterns.json"
    },
    {
      "id": "sentence:sp-174",
      "category": "sentence",
      "type": "choice",
      "prompt": "“What's the best time to visit the museum?” 的意思是？",
      "options": [
        "什么时候参观博物馆最好？",
        "如果能在周五前发给我，我会很感激。",
        "是我的错——我发错了文件。",
        "能大声一点吗？我听不见。"
      ],
      "answer": 0,
      "hint": "【观光】什么时候去最好？｜句型：the best time to do",
      "source": "public/wordbanks/sentence-patterns.json"
    },
    {
      "id": "sentence:sp-175",
      "category": "sentence",
      "type": "choice",
      "prompt": "“Is the old castle worth visiting?” 的意思是？",
      "options": [
        "最后一部分我没太懂——能重复吗？",
        "不着急——慢慢来有空再回。",
        "下班后想去喝杯咖啡吗？",
        "那座古堡值得去吗？"
      ],
      "answer": 3,
      "hint": "【观光】值得去吗？｜句型：be worth doing",
      "source": "public/wordbanks/sentence-patterns.json"
    },
    {
      "id": "sentence:sp-176",
      "category": "sentence",
      "type": "choice",
      "prompt": "“How much is admission for adults?” 的意思是？",
      "options": [
        "我从昨晚开始发烧。",
        "只要你开心，我就满意你的选择。",
        "成人门票多少钱？",
        "这个我们私下再聊。"
      ],
      "answer": 2,
      "hint": "【门票】门票多少钱？｜名词：admission",
      "source": "public/wordbanks/sentence-patterns.json"
    },
    {
      "id": "sentence:sp-177",
      "category": "sentence",
      "type": "choice",
      "prompt": "“Is there an English guide available?” 的意思是？",
      "options": [
        "确认一下我们理解一致，截止日期是周五。",
        "有英文导游吗？",
        "今天去不了——改天吧。",
        "为了省时间我们打车去车站。"
      ],
      "answer": 1,
      "hint": "【观光】有英文导游吗？｜句型：Is there...?",
      "source": "public/wordbanks/sentence-patterns.json"
    },
    {
      "id": "sentence:sp-178",
      "category": "sentence",
      "type": "choice",
      "prompt": "“I'd like a one-day pass for the metro.” 的意思是？",
      "options": [
        "我想要地铁一日通票。",
        "能帮我在手机上设置一下吗？",
        "检测是阴性？总算放心了。",
        "包裹明天上午送达。"
      ],
      "answer": 0,
      "hint": "【票务】我想要一日通票。｜搭配：a one-day pass",
      "source": "public/wordbanks/sentence-patterns.json"
    },
    {
      "id": "sentence:sp-179",
      "category": "sentence",
      "type": "choice",
      "prompt": "“Could you recommend a good local restaurant near here?” 的意思是？",
      "options": [
        "保重——下周见。",
        "结果下周在网站公布。",
        "我想要地铁一日通票。",
        "能推荐附近一家好的本地餐厅吗？"
      ],
      "answer": 3,
      "hint": "【推荐】能推荐一家好的本地餐厅吗？｜搭配：local restaurant",
      "source": "public/wordbanks/sentence-patterns.json"
    },
    {
      "id": "sentence:sp-180",
      "category": "sentence",
      "type": "choice",
      "prompt": "“I'm here for three days on business.” 的意思是？",
      "options": [
        "你看起来很累——最好休息一下。",
        "抱歉我忘了。——我理解，这种事难免。",
        "不合身，能换个大的吗？",
        "我来这出差三天。"
      ],
      "answer": 3,
      "hint": "【行程】我在这儿待三天。｜句型：for + 时间段",
      "source": "public/wordbanks/sentence-patterns.json"
    },
    {
      "id": "sentence:sp-181",
      "category": "sentence",
      "type": "choice",
      "prompt": "“This place is breathtaking—look at the view!” 的意思是？",
      "options": [
        "这地方美得惊人——看这景色！",
        "我不太明白你的意思——能解释一下吗？",
        "能在这儿让我下车吗？",
        "你说得有道理——让我想想。"
      ],
      "answer": 0,
      "hint": "【感叹】这地方美得惊人。｜形容词：breathtaking",
      "source": "public/wordbanks/sentence-patterns.json"
    },
    {
      "id": "sentence:sp-182",
      "category": "sentence",
      "type": "choice",
      "prompt": "“What time works for you tomorrow?” 的意思是？",
      "options": [
        "那个我们稍后再谈——还有其他议题。",
        "你明天什么时间方便？",
        "我们很想请你周六来家里吃饭。",
        "救命！快叫救护车！"
      ],
      "answer": 1,
      "hint": "【约时间】你什么时间方便？｜句型：work for sb",
      "source": "public/wordbanks/sentence-patterns.json"
    },
    {
      "id": "sentence:sp-183",
      "category": "sentence",
      "type": "choice",
      "prompt": "“Let's meet at half past six by the entrance.” 的意思是？",
      "options": [
        "能派人上来修吗？",
        "那个不要洋葱可以吗？",
        "我们六点半在入口见。",
        "尽管很晚了她还在写报告。"
      ],
      "answer": 2,
      "hint": "【约时间】我们六点半见。｜时间表达：half past six",
      "source": "public/wordbanks/sentence-patterns.json"
    },
    {
      "id": "sentence:sp-184",
      "category": "sentence",
      "type": "choice",
      "prompt": "“Sorry, I'm running late—start without me.” 的意思是？",
      "options": [
        "伤口很深，但没看上去那么糟。",
        "好久不见！你气色真好。",
        "今天去不了——改天吧。",
        "抱歉我要迟到了——你们先开始。"
      ],
      "answer": 3,
      "hint": "【迟到】抱歉，我要迟到了。｜句型：be running late",
      "source": "public/wordbanks/sentence-patterns.json"
    },
    {
      "id": "sentence:sp-185",
      "category": "sentence",
      "type": "choice",
      "prompt": "“I'll be there in ten minutes, I promise.” 的意思是？",
      "options": [
        "我十分钟后到，我保证。",
        "那个我们稍后再谈——还有其他议题。",
        "换乘 4 号线在哪换？",
        "我小时候住在上海。"
      ],
      "answer": 0,
      "hint": "【时间】我十分钟后到。｜句型：in + 时间段（将来）",
      "source": "public/wordbanks/sentence-patterns.json"
    },
    {
      "id": "sentence:sp-186",
      "category": "sentence",
      "type": "choice",
      "prompt": "“It's freezing today, isn't it? Let's stay inside.” 的意思是？",
      "options": [
        "这是我第一次见这种鸟。",
        "今天冷死了，是吧？我们待屋里吧。",
        "嘿汤姆，新工作怎么样？",
        "抱歉回复延误了。"
      ],
      "answer": 1,
      "hint": "【天气】今天冷死了，是吧？｜反义疑问句拉近关系",
      "source": "public/wordbanks/sentence-patterns.json"
    },
    {
      "id": "sentence:sp-187",
      "category": "sentence",
      "type": "choice",
      "prompt": "“It looks like it's going to rain—take an umbrella.” 的意思是？",
      "options": [
        "谢谢邀请，但我来不了。",
        "我建议周末提前预订。",
        "看样子要下雨了——带把伞。",
        "能在这儿让我下车吗？"
      ],
      "answer": 2,
      "hint": "【天气】看样子要下雨了。｜句型：look like + 从句",
      "source": "public/wordbanks/sentence-patterns.json"
    },
    {
      "id": "sentence:sp-188",
      "category": "sentence",
      "type": "choice",
      "prompt": "“What's the weather like tomorrow in Beijing?” 的意思是？",
      "options": [
        "你能来吗？——看情况。",
        "能推荐附近一家好的本地餐厅吗？",
        "我没有需要申报的。",
        "北京明天天气怎么样？"
      ],
      "answer": 3,
      "hint": "【天气】明天天气怎么样？｜句型：What's ... like?",
      "source": "public/wordbanks/sentence-patterns.json"
    },
    {
      "id": "sentence:sp-189",
      "category": "sentence",
      "type": "choice",
      "prompt": "“We couldn't ask for better weather for the picnic.” 的意思是？",
      "options": [
        "野餐的天气再好不过了。",
        "附近有现在开着的药店吗？",
        "我拿到奖学金了——高兴坏了。",
        "你静音了——我们听不见。"
      ],
      "answer": 0,
      "hint": "【天气】天气再好不过了。｜句型：couldn't ask for better",
      "source": "public/wordbanks/sentence-patterns.json"
    },
    {
      "id": "sentence:sp-190",
      "category": "sentence",
      "type": "choice",
      "prompt": "“How was your weekend? Did you do anything fun?” 的意思是？",
      "options": [
        "能延迟到两点退房吗？",
        "我房间的网络连不上。",
        "周末过得怎么样？做了什么好玩的事吗？",
        "第一次来你推荐什么？"
      ],
      "answer": 2,
      "hint": "【闲聊】周末过得怎么样？｜寒暄常用",
      "source": "public/wordbanks/sentence-patterns.json"
    },
    {
      "id": "sentence:sp-191",
      "category": "sentence",
      "type": "choice",
      "prompt": "“How was your day? — Same as usual.” 的意思是？",
      "options": [
        "检测是阴性？总算放心了。",
        "你今天怎么样？——老样子。",
        "能给我收据吗？",
        "谢谢听我说。——随时。"
      ],
      "answer": 1,
      "hint": "【闲聊】老样子。｜口语回答",
      "source": "public/wordbanks/sentence-patterns.json"
    },
    {
      "id": "sentence:sp-192",
      "category": "sentence",
      "type": "choice",
      "prompt": "“I got the scholarship—I'm over the moon about it.” 的意思是？",
      "options": [
        "我拿到奖学金了——高兴坏了。",
        "这里不用许可就能拍照吗？",
        "你能来吗？——看情况。",
        "我从昨晚开始发烧。"
      ],
      "answer": 0,
      "hint": "【情绪】我为此高兴坏了。｜习语：over the moon",
      "source": "public/wordbanks/sentence-patterns.json"
    },
    {
      "id": "sentence:sp-193",
      "category": "sentence",
      "type": "choice",
      "prompt": "“I'm a bit under the weather, so I'll skip the party.” 的意思是？",
      "options": [
        "在哪取行李？",
        "我这样动胳膊就疼。",
        "谢谢邀请，但我来不了。",
        "我有点不舒服，所以不去聚会了。"
      ],
      "answer": 3,
      "hint": "【状态】我有点不舒服。｜习语：under the weather",
      "source": "public/wordbanks/sentence-patterns.json"
    },
    {
      "id": "sentence:sp-194",
      "category": "sentence",
      "type": "choice",
      "prompt": "“The test was negative? That's a relief.” 的意思是？",
      "options": [
        "我在开车——一会儿回你电话。",
        "能推荐附近一家好的本地餐厅吗？",
        "检测是阴性？总算放心了。",
        "最后一部分我没太懂——能重复吗？"
      ],
      "answer": 2,
      "hint": "【情绪】总算放心了。｜名词：relief",
      "source": "public/wordbanks/sentence-patterns.json"
    },
    {
      "id": "sentence:sp-195",
      "category": "sentence",
      "type": "choice",
      "prompt": "“I can't stand the noise from the street.” 的意思是？",
      "options": [
        "据说这栋楼闹鬼。",
        "我受不了街上的噪音。",
        "周末过得怎么样？做了什么好玩的事吗？",
        "我错过转机了——怎么办？"
      ],
      "answer": 1,
      "hint": "【厌恶】我受不了这噪音。｜句型：can't stand sth",
      "source": "public/wordbanks/sentence-patterns.json"
    },
    {
      "id": "sentence:sp-196",
      "category": "sentence",
      "type": "choice",
      "prompt": "“I'm fed up with waiting for the bus.” 的意思是？",
      "options": [
        "我等公交等烦了。",
        "这家店的试衣间在哪？",
        "能借你的充电器用一下吗？我手机没电了。",
        "请再说一遍好吗？太吵了。"
      ],
      "answer": 0,
      "hint": "【不满】我等烦了。｜句型：be fed up with",
      "source": "public/wordbanks/sentence-patterns.json"
    },
    {
      "id": "sentence:sp-197",
      "category": "sentence",
      "type": "choice",
      "prompt": "“The cut is deep, but it's not as bad as it looks.” 的意思是？",
      "options": [
        "这个稍微便宜但也小一点。",
        "有我能帮忙的就说。",
        "我把这事弄清楚——你想取消？",
        "伤口很深，但没看上去那么糟。"
      ],
      "answer": 3,
      "hint": "【比较】没看上去那么糟。｜句型：not as + 形容词 + as",
      "source": "public/wordbanks/sentence-patterns.json"
    },
    {
      "id": "sentence:sp-198",
      "category": "sentence",
      "type": "choice",
      "prompt": "“The more you practice, the better you get at piano.” 的意思是？",
      "options": [
        "今天美元汇率多少？",
        "我绝不会现在放弃——我快成功了。",
        "练琴越多进步越大。",
        "第一次来你推荐什么？"
      ],
      "answer": 2,
      "hint": "【比较】练得越多，进步越大。｜句型：the more..., the more...",
      "source": "public/wordbanks/sentence-patterns.json"
    },
    {
      "id": "sentence:sp-199",
      "category": "sentence",
      "type": "choice",
      "prompt": "“The hotel is far more expensive than I expected.” 的意思是？",
      "options": [
        "能再慢一点解释一遍吗？",
        "酒店比我想的贵多了。",
        "是约翰打碎了窗户，不是我。",
        "能推荐附近一家好的本地餐厅吗？"
      ],
      "answer": 1,
      "hint": "【比较】比我想的贵多了。｜far + 比较级",
      "source": "public/wordbanks/sentence-patterns.json"
    },
    {
      "id": "sentence:sp-200",
      "category": "sentence",
      "type": "choice",
      "prompt": "“This one is slightly cheaper but also smaller.” 的意思是？",
      "options": [
        "为了省时间我们打车去车站。",
        "路在修，走别的路线。",
        "这个稍微便宜但也小一点。",
        "我护照丢了——该怎么办？"
      ],
      "answer": 2,
      "hint": "【比较】这个稍微便宜点。｜slightly + 比较级",
      "source": "public/wordbanks/sentence-patterns.json"
    },
    {
      "id": "sentence:sp-201",
      "category": "sentence",
      "type": "choice",
      "prompt": "“Nothing beats a home-cooked meal after a long trip.” 的意思是？",
      "options": [
        "我的航班延误了两小时。",
        "长途旅行后没什么比得上家常菜。",
        "只要你开心，我就满意你的选择。",
        "我绝不会现在放弃——我快成功了。"
      ],
      "answer": 1,
      "hint": "【比较】什么都比不上家常菜。｜句型：nothing beats...",
      "source": "public/wordbanks/sentence-patterns.json"
    },
    {
      "id": "sentence:sp-202",
      "category": "sentence",
      "type": "choice",
      "prompt": "“If it rains, we'll stay home and watch a movie.” 的意思是？",
      "options": [
        "如果下雨我们就待在家看电影。",
        "我十分钟后到，我保证。",
        "何不好好睡一觉明天再试？",
        "非常感谢你帮忙搬家。"
      ],
      "answer": 0,
      "hint": "【条件】如果下雨，我们就待在家。｜主将从现：if + 一般现在时，主句用将来时",
      "source": "public/wordbanks/sentence-patterns.json"
    },
    {
      "id": "sentence:sp-203",
      "category": "sentence",
      "type": "choice",
      "prompt": "“Unless you hurry, you'll miss the train.” 的意思是？",
      "options": [
        "请结账？我们好了。",
        "你最近做什么？——没什么，就是忙工作。",
        "幸运的是事故中没有东西损坏。",
        "除非你快点，否则赶不上火车。"
      ],
      "answer": 3,
      "hint": "【条件】除非你快点，否则赶不上火车。｜连词：unless = if not",
      "source": "public/wordbanks/sentence-patterns.json"
    },
    {
      "id": "sentence:sp-204",
      "category": "sentence",
      "type": "choice",
      "prompt": "“As long as you're happy, I'm happy with your choice.” 的意思是？",
      "options": [
        "那件事我真的很抱歉。",
        "是我的错——我发错了文件。",
        "只要你开心，我就满意你的选择。",
        "最后一部分我没太懂——能重复吗？"
      ],
      "answer": 2,
      "hint": "【条件】只要你开心，我就开心。｜连词：as long as",
      "source": "public/wordbanks/sentence-patterns.json"
    },
    {
      "id": "sentence:sp-205",
      "category": "sentence",
      "type": "choice",
      "prompt": "“I stayed home because I felt sick this morning.” 的意思是？",
      "options": [
        "多美好的一天，适合散步！",
        "今早我不舒服所以待在家。",
        "你能来吗？——看情况。",
        "我想退这件衬衫——不合身。"
      ],
      "answer": 1,
      "hint": "【原因】我因为不舒服待在家。｜连词：because",
      "source": "public/wordbanks/sentence-patterns.json"
    },
    {
      "id": "sentence:sp-206",
      "category": "sentence",
      "type": "choice",
      "prompt": "“Since you're here, let's start the meeting.” 的意思是？",
      "options": [
        "既然你来了我们开始开会吧。",
        "今天去不了——改天吧。",
        "好久不见！你气色真好。",
        "直走拐角左转；银行就在那。"
      ],
      "answer": 0,
      "hint": "【原因】既然你来了，我们就开始吧。｜连词：since 既然",
      "source": "public/wordbanks/sentence-patterns.json"
    },
    {
      "id": "sentence:sp-207",
      "category": "sentence",
      "type": "choice",
      "prompt": "“Thanks to your help, we finished on time.” 的意思是？",
      "options": [
        "我胸口疼还喘不上气。",
        "你帮了我这么多。——这是我应该做的。",
        "你那句评论具体什么意思？",
        "多亏你帮忙我们按时完成了。"
      ],
      "answer": 3,
      "hint": "【原因】多亏你帮忙，我们按时完成了。｜短语：thanks to",
      "source": "public/wordbanks/sentence-patterns.json"
    },
    {
      "id": "sentence:sp-208",
      "category": "sentence",
      "type": "choice",
      "prompt": "“Even though it was late, she kept working on the report.” 的意思是？",
      "options": [
        "我们很想请你周六来家里吃饭。",
        "毕业后你都在忙什么？",
        "尽管很晚了她还在写报告。",
        "确认一下我们理解一致，截止日期是周五。"
      ],
      "answer": 2,
      "hint": "【让步】尽管很晚了，她还在工作。｜连词：even though",
      "source": "public/wordbanks/sentence-patterns.json"
    },
    {
      "id": "sentence:sp-209",
      "category": "sentence",
      "type": "choice",
      "prompt": "“No matter what happens, stay calm and think.” 的意思是？",
      "options": [
        "离开时别忘了锁门。",
        "无论发生什么保持冷静思考。",
        "七点吃晚饭？听起来不错。",
        "这班飞机准点吗？"
      ],
      "answer": 1,
      "hint": "【让步】无论发生什么，保持冷静。｜句型：no matter what",
      "source": "public/wordbanks/sentence-patterns.json"
    },
    {
      "id": "sentence:sp-210",
      "category": "sentence",
      "type": "choice",
      "prompt": "“Although it's expensive, it's worth it for the quality.” 的意思是？",
      "options": [
        "抱歉我没听清——能重复吗？",
        "据说这栋楼闹鬼。",
        "我胸口疼还喘不上气。",
        "虽然贵，但质量值得。"
      ],
      "answer": 3,
      "hint": "【让步】虽然贵，但值得。｜连词：although",
      "source": "public/wordbanks/sentence-patterns.json"
    },
    {
      "id": "sentence:sp-211",
      "category": "sentence",
      "type": "choice",
      "prompt": "“I came early so that I could get a good seat.” 的意思是？",
      "options": [
        "我早来是为了占个好座位。",
        "我护照丢了——该怎么办？",
        "能帮我们在塔前拍张照吗？",
        "北京明天天气怎么样？"
      ],
      "answer": 0,
      "hint": "【目的】我早来是为了占个好座位。｜句型：so that + 从句",
      "source": "public/wordbanks/sentence-patterns.json"
    },
    {
      "id": "sentence:sp-212",
      "category": "sentence",
      "type": "choice",
      "prompt": "“In order to save time, we took a taxi to the station.” 的意思是？",
      "options": [
        "在我看来，这钱花得值。",
        "为了省时间我们打车去车站。",
        "说实话，我对搬家感觉复杂。",
        "能派人上来修吗？"
      ],
      "answer": 1,
      "hint": "【目的】为了省时间，我们打了车。｜短语：in order to + 动词",
      "source": "public/wordbanks/sentence-patterns.json"
    },
    {
      "id": "sentence:sp-213",
      "category": "sentence",
      "type": "choice",
      "prompt": "“The box is too heavy for me to lift alone.” 的意思是？",
      "options": [
        "考试期间不准用手机——我说明白了吗？",
        "我想退这件衬衫——不合身。",
        "这箱子太重我一人搬不动。",
        "住宿期间需要什么请告诉我。"
      ],
      "answer": 2,
      "hint": "【结果】太重了，我搬不动。｜句型：too + 形容词 + for sb + to do",
      "source": "public/wordbanks/sentence-patterns.json"
    },
    {
      "id": "sentence:sp-214",
      "category": "sentence",
      "type": "choice",
      "prompt": "“I've been to Japan twice on business.” 的意思是？",
      "options": [
        "我要鸡肉，不要酱。",
        "谢谢载我。——别客气。",
        "能把地址发短信给我吗？",
        "我去过日本两次出差。"
      ],
      "answer": 3,
      "hint": "【经历】我去过日本两次。｜句型：have been to（去过已回来）",
      "source": "public/wordbanks/sentence-patterns.json"
    },
    {
      "id": "sentence:sp-215",
      "category": "sentence",
      "type": "choice",
      "prompt": "“I've never tried sushi before—what do you recommend?” 的意思是？",
      "options": [
        "我以前没吃过寿司——你推荐什么？",
        "我没有需要申报的。",
        "离开时别忘了锁门。",
        "能借你的充电器用一下吗？我手机没电了。"
      ],
      "answer": 0,
      "hint": "【经历】我以前没吃过寿司。｜句型：never ... before",
      "source": "public/wordbanks/sentence-patterns.json"
    },
    {
      "id": "sentence:sp-216",
      "category": "sentence",
      "type": "choice",
      "prompt": "“I used to live in Shanghai when I was a child.” 的意思是？",
      "options": [
        "回家替我向家人问好。",
        "我小时候住在上海。",
        "这里不用许可就能拍照吗？",
        "虽然贵，但质量值得。"
      ],
      "answer": 1,
      "hint": "【过去习惯】我以前住在上海。｜句型：used to do（现在不再）",
      "source": "public/wordbanks/sentence-patterns.json"
    },
    {
      "id": "sentence:sp-217",
      "category": "sentence",
      "type": "choice",
      "prompt": "“I'm used to getting up early for work.” 的意思是？",
      "options": [
        "很合身——我要了。",
        "抱歉我没听清——能重复吗？",
        "我习惯早起上班。",
        "我在大学主修计算机科学。"
      ],
      "answer": 2,
      "hint": "【习惯】我习惯早起。｜句型：be used to + doing",
      "source": "public/wordbanks/sentence-patterns.json"
    },
    {
      "id": "sentence:sp-218",
      "category": "sentence",
      "type": "choice",
      "prompt": "“I was about to leave when you called—perfect timing.” 的意思是？",
      "options": [
        "住宿期间需要什么请告诉我。",
        "你给我带晚饭？你人真好。",
        "是我的错——我发错了文件。",
        "你打电话时我正要走——来得正好。"
      ],
      "answer": 3,
      "hint": "【过去将来】你打电话时我正要走。｜句型：be about to do when...",
      "source": "public/wordbanks/sentence-patterns.json"
    },
    {
      "id": "sentence:sp-219",
      "category": "sentence",
      "type": "choice",
      "prompt": "“I've just finished the report—sending it now.” 的意思是？",
      "options": [
        "我刚写完报告——现在发。",
        "周末过得怎么样？做了什么好玩的事吗？",
        "我钱包在公交上被偷了。",
        "这是我第一次见这种鸟。"
      ],
      "answer": 0,
      "hint": "【完成】我刚完成报告。｜just + 现在完成时",
      "source": "public/wordbanks/sentence-patterns.json"
    },
    {
      "id": "sentence:sp-220",
      "category": "sentence",
      "type": "choice",
      "prompt": "“By the time I arrived, the meeting had ended.” 的意思是？",
      "options": [
        "我到的时候会议已经结束了。",
        "这个我们私下再聊。",
        "直走拐角左转；银行就在那。",
        "到那里要多久？"
      ],
      "answer": 0,
      "hint": "【过去完成】我到的时候会议已经结束了。｜句型：by the time + 过去完成时",
      "source": "public/wordbanks/sentence-patterns.json"
    },
    {
      "id": "sentence:sp-221",
      "category": "sentence",
      "type": "choice",
      "prompt": "“I'll have finished it by Friday, I promise.” 的意思是？",
      "options": [
        "这家店的试衣间在哪？",
        "能报警吗？",
        "这药我多久吃一次？",
        "我保证周五前完成。"
      ],
      "answer": 3,
      "hint": "【将来完成】周五前我会完成。｜句型：will have done + by",
      "source": "public/wordbanks/sentence-patterns.json"
    },
    {
      "id": "sentence:sp-222",
      "category": "sentence",
      "type": "choice",
      "prompt": "“She's been working here for five years.” 的意思是？",
      "options": [
        "我需要医生——我头晕。",
        "多亏你帮忙我们按时完成了。",
        "她在这儿工作五年了。",
        "我小时候住在上海。"
      ],
      "answer": 2,
      "hint": "【持续】她在这儿工作五年了。｜句型：have been doing + for",
      "source": "public/wordbanks/sentence-patterns.json"
    },
    {
      "id": "sentence:sp-223",
      "category": "sentence",
      "type": "choice",
      "prompt": "“It's the first time I've seen this kind of bird.” 的意思是？",
      "options": [
        "我不舒服——需要躺下。",
        "这是我第一次见这种鸟。",
        "我很想去，但那天有事脱不开身。",
        "这里不用许可就能拍照吗？"
      ],
      "answer": 1,
      "hint": "【首次】这是我第一次见。｜句型：It's the first time + 现在完成时",
      "source": "public/wordbanks/sentence-patterns.json"
    },
    {
      "id": "sentence:sp-224",
      "category": "sentence",
      "type": "choice",
      "prompt": "“The package will be delivered tomorrow morning.” 的意思是？",
      "options": [
        "包裹明天上午送达。",
        "总的来说我觉得这是个好主意。",
        "因价格我倾向于第一个方案。",
        "我没有需要申报的。"
      ],
      "answer": 0,
      "hint": "【被动】包裹明天送达。｜一般将来时被动：will be done",
      "source": "public/wordbanks/sentence-patterns.json"
    },
    {
      "id": "sentence:sp-225",
      "category": "sentence",
      "type": "choice",
      "prompt": "“The road is being repaired, so take another route.” 的意思是？",
      "options": [
        "谢谢大家的时间——下周见。",
        "这班飞机准点吗？",
        "能在这儿让我下车吗？",
        "路在修，走别的路线。"
      ],
      "answer": 3,
      "hint": "【被动进行】路正在修。｜现在进行时被动：is being done",
      "source": "public/wordbanks/sentence-patterns.json"
    },
    {
      "id": "sentence:sp-226",
      "category": "sentence",
      "type": "choice",
      "prompt": "“It is said that the building is haunted.” 的意思是？",
      "options": [
        "我在开车——一会儿回你电话。",
        "我错过转机了——怎么办？",
        "据说这栋楼闹鬼。",
        "能再慢一点解释一遍吗？"
      ],
      "answer": 2,
      "hint": "【据说】据说这栋楼闹鬼。｜句型：It is said that...",
      "source": "public/wordbanks/sentence-patterns.json"
    },
    {
      "id": "sentence:sp-227",
      "category": "sentence",
      "type": "choice",
      "prompt": "“Mistakes were made, and we apologize.” 的意思是？",
      "options": [
        "这家航空公司的值机柜台在哪？",
        "犯了错误，我们道歉。",
        "说实话，我对搬家感觉复杂。",
        "我建议周末提前预订。"
      ],
      "answer": 1,
      "hint": "【被动/回避施事】犯了错误。｜不点明责任人的被动表达",
      "source": "public/wordbanks/sentence-patterns.json"
    },
    {
      "id": "sentence:sp-228",
      "category": "sentence",
      "type": "choice",
      "prompt": "“You're requested to arrive ten minutes early for the interview.” 的意思是？",
      "options": [
        "面试请提前十分钟到。",
        "我想办入住——这是我的证件。",
        "所以我们分摊费用？我觉得说得通。",
        "请问出口在哪边？"
      ],
      "answer": 0,
      "hint": "【正式通知】请提前十分钟到。｜句型：be requested to do",
      "source": "public/wordbanks/sentence-patterns.json"
    },
    {
      "id": "sentence:sp-229",
      "category": "sentence",
      "type": "choice",
      "prompt": "“The results will be announced next week on the website.” 的意思是？",
      "options": [
        "住宿期间需要什么请告诉我。",
        "有我能帮忙的就说。",
        "这家店的试衣间在哪？",
        "结果下周在网站公布。"
      ],
      "answer": 3,
      "hint": "【被动】结果下周公布。｜一般将来时被动",
      "source": "public/wordbanks/sentence-patterns.json"
    },
    {
      "id": "sentence:sp-230",
      "category": "sentence",
      "type": "choice",
      "prompt": "“This needs to be handled carefully—it's fragile.” 的意思是？",
      "options": [
        "我现在好多了，谢谢。",
        "这需要小心处理——易碎。",
        "幸运的是事故中没有东西损坏。",
        "这药我多久吃一次？"
      ],
      "answer": 1,
      "hint": "【被动/需要】这需要小心处理。｜句型：need to be done",
      "source": "public/wordbanks/sentence-patterns.json"
    },
    {
      "id": "sentence:sp-231",
      "category": "sentence",
      "type": "choice",
      "prompt": "“Nothing was damaged in the accident, luckily.” 的意思是？",
      "options": [
        "是我的错——我发错了文件。",
        "我洒了点水。——完全没关系。",
        "幸运的是事故中没有东西损坏。",
        "我胸口疼还喘不上气。"
      ],
      "answer": 2,
      "hint": "【被动否定】没有东西损坏。｜被动语态否定",
      "source": "public/wordbanks/sentence-patterns.json"
    },
    {
      "id": "sentence:sp-232",
      "category": "sentence",
      "type": "choice",
      "prompt": "“What a beautiful day for a walk!” 的意思是？",
      "options": [
        "能把这个钱破成零钱吗？",
        "不着急——慢慢来有空再回。",
        "这药能随餐吃还是空腹？",
        "多美好的一天，适合散步！"
      ],
      "answer": 3,
      "hint": "【感叹】多美好的一天！｜句型：What a + 形容词 + 名词!",
      "source": "public/wordbanks/sentence-patterns.json"
    },
    {
      "id": "sentence:sp-233",
      "category": "sentence",
      "type": "choice",
      "prompt": "“You saved me a seat—how kind of you!” 的意思是？",
      "options": [
        "你给我留了座位——你真好！",
        "抱歉我没听清——能重复吗？",
        "抱歉迟到。——没事。",
        "没有你我做不到——谢谢。"
      ],
      "answer": 0,
      "hint": "【感叹】你真好！｜句型：How + 形容词!",
      "source": "public/wordbanks/sentence-patterns.json"
    },
    {
      "id": "sentence:sp-234",
      "category": "sentence",
      "type": "choice",
      "prompt": "“Never have I seen such a crowd at the station.” 的意思是？",
      "options": [
        "签证要填这张表吗？",
        "我从没见过车站这么多人。",
        "介意开下窗吗？很热。",
        "能带我一步步过一遍流程吗？"
      ],
      "answer": 1,
      "hint": "【倒装】我从没见过这么多人。｜否定词置句首引起倒装",
      "source": "public/wordbanks/sentence-patterns.json"
    },
    {
      "id": "sentence:sp-235",
      "category": "sentence",
      "type": "choice",
      "prompt": "“Not only is he smart, but he's also kind.” 的意思是？",
      "options": [
        "我习惯早起上班。",
        "你静音了——我们听不见。",
        "他不仅聪明还很善良。",
        "练琴越多进步越大。"
      ],
      "answer": 2,
      "hint": "【倒装】他不仅聪明，还很善良。｜句型：Not only is..., but also...",
      "source": "public/wordbanks/sentence-patterns.json"
    },
    {
      "id": "sentence:sp-236",
      "category": "sentence",
      "type": "choice",
      "prompt": "“It was John who broke the window, not me.” 的意思是？",
      "options": [
        "抱歉回复延误了。",
        "我们六点半在入口见。",
        "住宿期间需要什么请告诉我。",
        "是约翰打碎了窗户，不是我。"
      ],
      "answer": 3,
      "hint": "【强调】是约翰打碎了窗户。｜强调句：It was ... who...",
      "source": "public/wordbanks/sentence-patterns.json"
    },
    {
      "id": "sentence:sp-237",
      "category": "sentence",
      "type": "choice",
      "prompt": "“What I need is a good sleep—I'm exhausted.” 的意思是？",
      "options": [
        "我需要的是好好睡一觉——我累坏了。",
        "我刚写完报告——现在发。",
        "在哪取行李？",
        "我以前没吃过寿司——你推荐什么？"
      ],
      "answer": 0,
      "hint": "【强调】我需要的是好好睡一觉。｜句型：What I need is...",
      "source": "public/wordbanks/sentence-patterns.json"
    },
    {
      "id": "sentence:sp-238",
      "category": "sentence",
      "type": "choice",
      "prompt": "“There's no way I'm giving up now—I'm almost there.” 的意思是？",
      "options": [
        "你最近做什么？——没什么，就是忙工作。",
        "我绝不会现在放弃——我快成功了。",
        "我小时候住在上海。",
        "谢谢听我说。——随时。"
      ],
      "answer": 1,
      "hint": "【强调】我绝不会放弃。｜口语：no way",
      "source": "public/wordbanks/sentence-patterns.json"
    },
    {
      "id": "sentence:sp-239",
      "category": "sentence",
      "type": "choice",
      "prompt": "“Can you come earlier? The sooner, the better.” 的意思是？",
      "options": [
        "住宿期间需要什么请告诉我。",
        "好久不见！你气色真好。",
        "你能早点来吗？越早越好。",
        "回家替我向家人问好。"
      ],
      "answer": 2,
      "hint": "【比较/省略】越早越好。｜句型：the + 比较级, the + 比较级",
      "source": "public/wordbanks/sentence-patterns.json"
    },
    {
      "id": "sentence:sp-240",
      "category": "sentence",
      "type": "choice",
      "prompt": "“Could we push the meeting to three this afternoon?” 的意思是？",
      "options": [
        "我来这出差三天。",
        "明天几点退房？",
        "会议能推到今天下午三点吗？",
        "我需要的是好好睡一觉——我累坏了。"
      ],
      "answer": 2,
      "hint": "【改期】会议能推到三点吗？｜搭配：push sth to",
      "source": "public/wordbanks/sentence-patterns.json"
    },
    {
      "id": "sentence:sp-241",
      "category": "sentence",
      "type": "choice",
      "prompt": "“I'm afraid I can't make it to dinner tonight.” 的意思是？",
      "options": [
        "咖啡馆的 Wi-Fi 密码是多少？",
        "恐怕今晚晚饭我去不了。",
        "能帮我们在塔前拍张照吗？",
        "我们六点半在入口见。"
      ],
      "answer": 1,
      "hint": "【缺席】恐怕我去不了。｜委婉：I'm afraid + 从句",
      "source": "public/wordbanks/sentence-patterns.json"
    },
    {
      "id": "sentence:sp-242",
      "category": "sentence",
      "type": "choice",
      "prompt": "“Everyone's here—let's get started.” 的意思是？",
      "options": [
        "大家都到了——我们开始吧。",
        "我不舒服——需要躺下。",
        "能帮我搬这些箱子吗？",
        "我保证周五前完成。"
      ],
      "answer": 0,
      "hint": "【会议】我们开始吧。｜口语开场",
      "source": "public/wordbanks/sentence-patterns.json"
    },
    {
      "id": "sentence:sp-243",
      "category": "sentence",
      "type": "choice",
      "prompt": "“Could you walk me through the process step by step?” 的意思是？",
      "options": [
        "能帮我们在塔前拍张照吗？",
        "车站？大约走十分钟。",
        "今天冷死了，是吧？我们待屋里吧。",
        "能带我一步步过一遍流程吗？"
      ],
      "answer": 3,
      "hint": "【讲解】你能带我过一遍吗？｜短语动词：walk sb through",
      "source": "public/wordbanks/sentence-patterns.json"
    },
    {
      "id": "sentence:sp-244",
      "category": "sentence",
      "type": "choice",
      "prompt": "“Let's circle back to that later—we have other topics.” 的意思是？",
      "options": [
        "回家替我向家人问好。",
        "抱歉迟到。——没事。",
        "那个我们稍后再谈——还有其他议题。",
        "我早来是为了占个好座位。"
      ],
      "answer": 2,
      "hint": "【会议】那个我们稍后再谈。｜短语动词：circle back to",
      "source": "public/wordbanks/sentence-patterns.json"
    },
    {
      "id": "sentence:sp-245",
      "category": "sentence",
      "type": "choice",
      "prompt": "“Just to make sure we're on the same page, the deadline is Friday.” 的意思是？",
      "options": [
        "我病了，只好改天。",
        "确认一下我们理解一致，截止日期是周五。",
        "你给我带晚饭？你人真好。",
        "我头疼嗓子疼。"
      ],
      "answer": 1,
      "hint": "【对齐】确认一下我们理解一致……｜习语：on the same page",
      "source": "public/wordbanks/sentence-patterns.json"
    },
    {
      "id": "sentence:sp-246",
      "category": "sentence",
      "type": "choice",
      "prompt": "“I'll follow up by email with the details.” 的意思是？",
      "options": [
        "我会邮件跟进细节。",
        "回家替我向家人问好。",
        "包裹明天上午送达。",
        "我通过动手学得最好，不是看书。"
      ],
      "answer": 0,
      "hint": "【跟进】我会邮件跟进。｜短语动词：follow up",
      "source": "public/wordbanks/sentence-patterns.json"
    },
    {
      "id": "sentence:sp-247",
      "category": "sentence",
      "type": "choice",
      "prompt": "“Could you send over the details by tomorrow?” 的意思是？",
      "options": [
        "我要鸡肉，不要酱。",
        "我的航班延误了两小时。",
        "我病了，只好改天。",
        "能在明天前把细节发给我吗？"
      ],
      "answer": 3,
      "hint": "【请求】能把细节发给我吗？｜短语动词：send over",
      "source": "public/wordbanks/sentence-patterns.json"
    },
    {
      "id": "sentence:sp-248",
      "category": "sentence",
      "type": "choice",
      "prompt": "“Let's take this offline and discuss it privately.” 的意思是？",
      "options": [
        "没有你我做不到——谢谢。",
        "我得走了——回头聊。",
        "这个我们私下再聊。",
        "回家替我向家人问好。"
      ],
      "answer": 2,
      "hint": "【会议】这个我们私下再聊。｜习语：take sth offline",
      "source": "public/wordbanks/sentence-patterns.json"
    },
    {
      "id": "sentence:sp-249",
      "category": "sentence",
      "type": "choice",
      "prompt": "“Thanks everyone for your time—see you next week.” 的意思是？",
      "options": [
        "我建议周末提前预订。",
        "谢谢大家的时间——下周见。",
        "你知道这趟公交去市中心吗？",
        "我去过日本两次出差。"
      ],
      "answer": 1,
      "hint": "【会议结束】谢谢大家的时间。｜会议收尾",
      "source": "public/wordbanks/sentence-patterns.json"
    },
    {
      "id": "sentence:sp-250",
      "category": "sentence",
      "type": "choice",
      "prompt": "“I'm majoring in computer science at university.” 的意思是？",
      "options": [
        "附近有现在开着的药店吗？",
        "包裹明天上午送达。",
        "买之前我可以试穿吗？",
        "我在大学主修计算机科学。"
      ],
      "answer": 3,
      "hint": "【学习】我主修计算机科学。｜搭配：major in",
      "source": "public/wordbanks/sentence-patterns.json"
    },
    {
      "id": "sentence:sp-251",
      "category": "sentence",
      "type": "choice",
      "prompt": "“I'm preparing for an exam next week, so I'm busy.” 的意思是？",
      "options": [
        "我下周考试在备考，所以很忙。",
        "今早我不舒服所以待在家。",
        "我从没见过车站这么多人。",
        "我来这出差三天。"
      ],
      "answer": 0,
      "hint": "【学习】我在备考。｜搭配：prepare for",
      "source": "public/wordbanks/sentence-patterns.json"
    },
    {
      "id": "sentence:sp-252",
      "category": "sentence",
      "type": "choice",
      "prompt": "“Could you explain this again more slowly?” 的意思是？",
      "options": [
        "你给我留了座位——你真好！",
        "能再慢一点解释一遍吗？",
        "我洒了点水。——完全没关系。",
        "你静音了——我们听不见。"
      ],
      "answer": 1,
      "hint": "【学习】能再讲一遍吗？｜请求解释",
      "source": "public/wordbanks/sentence-patterns.json"
    },
    {
      "id": "sentence:sp-253",
      "category": "sentence",
      "type": "choice",
      "prompt": "“I didn't quite get the last part—could you repeat?” 的意思是？",
      "options": [
        "有英文导游吗？",
        "虽然贵，但质量值得。",
        "最后一部分我没太懂——能重复吗？",
        "抱歉回复延误了。"
      ],
      "answer": 2,
      "hint": "【学习】最后一部分我没太懂。｜搭配：get 理解",
      "source": "public/wordbanks/sentence-patterns.json"
    },
    {
      "id": "sentence:sp-254",
      "category": "sentence",
      "type": "choice",
      "prompt": "“Keep going—practice makes perfect.” 的意思是？",
      "options": [
        "下班后想去喝杯咖啡吗？",
        "那个不要洋葱可以吗？",
        "谢谢大家的时间——下周见。",
        "继续——熟能生巧。"
      ],
      "answer": 3,
      "hint": "【谚语】熟能生巧。｜固定谚语",
      "source": "public/wordbanks/sentence-patterns.json"
    },
    {
      "id": "sentence:sp-255",
      "category": "sentence",
      "type": "choice",
      "prompt": "“I learn best by doing, not by reading.” 的意思是？",
      "options": [
        "我通过动手学得最好，不是看书。",
        "这家店的试衣间在哪？",
        "谢谢载我。——别客气。",
        "能把地址发短信给我吗？"
      ],
      "answer": 0,
      "hint": "【学习方式】我通过动手学得最好。｜句型：by + doing",
      "source": "public/wordbanks/sentence-patterns.json"
    },
    {
      "id": "sentence:sp-256",
      "category": "sentence",
      "type": "choice",
      "prompt": "“I'm thinking of taking a course online in programming.” 的意思是？",
      "options": [
        "抱歉回复延误了。",
        "我在考虑上网课学编程。",
        "能多给一条毛巾吗？",
        "保重——下周见。"
      ],
      "answer": 1,
      "hint": "【计划】我在考虑上网课。｜句型：think of + doing",
      "source": "public/wordbanks/sentence-patterns.json"
    },
    {
      "id": "sentence:sp-257",
      "category": "sentence",
      "type": "choice",
      "prompt": "“How did you do on the test yesterday?” 的意思是？",
      "options": [
        "我房间的网络连不上。",
        "我对那个计划不太确定。",
        "你昨天考得怎么样？",
        "对不起——不会再发生了。"
      ],
      "answer": 2,
      "hint": "【考试】你考得怎么样？｜搭配：do on a test",
      "source": "public/wordbanks/sentence-patterns.json"
    },
    {
      "id": "sentence:sp-258",
      "category": "sentence",
      "type": "choice",
      "prompt": "“Can you hear me now? I changed my headset.” 的意思是？",
      "options": [
        "为了省时间我们打车去车站。",
        "很晚了；我得走了。",
        "总的来说我觉得这是个好主意。",
        "现在能听见吗？我换了耳机。"
      ],
      "answer": 3,
      "hint": "【视频通话】现在能听见吗？｜通话确认",
      "source": "public/wordbanks/sentence-patterns.json"
    },
    {
      "id": "sentence:sp-259",
      "category": "sentence",
      "type": "choice",
      "prompt": "“You're on mute—we can't hear you.” 的意思是？",
      "options": [
        "你静音了——我们听不见。",
        "我需要的是好好睡一觉——我累坏了。",
        "想跟我们一起吃午饭吗？——我很乐意，谢谢！",
        "两位，靠窗。"
      ],
      "answer": 0,
      "hint": "【视频通话】你静音了。｜搭配：on mute",
      "source": "public/wordbanks/sentence-patterns.json"
    },
    {
      "id": "sentence:sp-260",
      "category": "sentence",
      "type": "choice",
      "prompt": "“Sorry, my connection dropped—what did I miss?” 的意思是？",
      "options": [
        "抱歉我掉线了——错过了什么？",
        "你最近做什么？——没什么，就是忙工作。",
        "能帮我在手机上设置一下吗？",
        "既然你来了我们开始开会吧。"
      ],
      "answer": 0,
      "hint": "【网络】抱歉，我掉线了。｜动词：drop 掉线",
      "source": "public/wordbanks/sentence-patterns.json"
    },
    {
      "id": "sentence:sp-261",
      "category": "sentence",
      "type": "choice",
      "prompt": "“Let me share my screen so you can see the chart.” 的意思是？",
      "options": [
        "我们去哪吃？——由你决定。",
        "犯了错误，我们道歉。",
        "我拿到奖学金了——高兴坏了。",
        "我共享屏幕你们看图表。"
      ],
      "answer": 3,
      "hint": "【会议】我共享一下屏幕。｜搭配：share screen",
      "source": "public/wordbanks/sentence-patterns.json"
    },
    {
      "id": "sentence:sp-262",
      "category": "sentence",
      "type": "choice",
      "prompt": "“I'll send you the link before the meeting.” 的意思是？",
      "options": [
        "我的行李箱没随航班到。",
        "面试请提前十分钟到。",
        "会前我把链接发你。",
        "考试期间不准用手机——我说明白了吗？"
      ],
      "answer": 2,
      "hint": "【网络】我把链接发你。｜简单承诺",
      "source": "public/wordbanks/sentence-patterns.json"
    },
    {
      "id": "sentence:sp-263",
      "category": "sentence",
      "type": "choice",
      "prompt": "“Did you get my message about the change?” 的意思是？",
      "options": [
        "能延迟到两点退房吗？",
        "你收到我关于变更的消息了吗？",
        "能告诉我最近的银行在哪吗？",
        "我拿到奖学金了——高兴坏了。"
      ],
      "answer": 1,
      "hint": "【消息】你收到我的消息了吗？｜确认送达",
      "source": "public/wordbanks/sentence-patterns.json"
    },
    {
      "id": "sentence:travel-scenarios-0",
      "category": "sentence",
      "type": "choice",
      "prompt": "“Where is the check-in counter for international departures?” 的意思是？",
      "options": [
        "我应该早点给你打电话的，抱歉。",
        "国际出发的值机柜台在哪里？",
        "这周能把这个排在别的任务前面吗？",
        "我的行李超重两公斤。"
      ],
      "answer": 1,
      "source": "public/wordbanks/travel-scenarios.json"
    },
    {
      "id": "sentence:medical-scenarios-0",
      "category": "sentence",
      "type": "choice",
      "prompt": "“I have had a sore throat since yesterday morning.” 的意思是？",
      "options": [
        "我需要交易凭条复印件给银行。",
        "收款人需要提供特殊代码吗？",
        "我从昨天早上开始嗓子疼。",
        "能告诉我旅行时怎么保护银行卡安全吗？"
      ],
      "answer": 2,
      "source": "public/wordbanks/medical-scenarios.json"
    },
    {
      "id": "sentence:workplace-communication-0",
      "category": "sentence",
      "type": "choice",
      "prompt": "“Could we move our meeting to Thursday afternoon?” 的意思是？",
      "options": [
        "这套公寓有洗衣机和烘干机吗？",
        "搬进来的时候我认识了走廊对面的那家人。",
        "我们能把会议挪到周四下午吗？",
        "今晚你想和我们一起看比赛吗？"
      ],
      "answer": 2,
      "source": "public/wordbanks/workplace-communication.json"
    },
    {
      "id": "sentence:emergency-help-0",
      "category": "sentence",
      "type": "choice",
      "prompt": "“Please call the police; I need to report a theft.” 的意思是？",
      "options": [
        "请报警，我要报案失窃。",
        "包里有一小瓶药。",
        "我想去最近的网点设一个新密码。",
        "能把这份账单分成两个月付吗？"
      ],
      "answer": 0,
      "source": "public/wordbanks/emergency-help.json"
    },
    {
      "id": "sentence:rental-daily-0",
      "category": "sentence",
      "type": "choice",
      "prompt": "“I saw your online listing for the two-bedroom flat.” 的意思是？",
      "options": [
        "我想托运这个行李箱，背包随身带。",
        "我看到了你们网上发布的两居室房源。",
        "做饭时烟雾报警器误响了。",
        "我可以免费托运几件行李？"
      ],
      "answer": 1,
      "source": "content-remote/wordbanks/rental-daily.json"
    },
    {
      "id": "sentence:campus-study-0",
      "category": "sentence",
      "type": "choice",
      "prompt": "“I am a first-year student majoring in computer science.” 的意思是？",
      "options": [
        "我需要确认我的还款已经收到。",
        "如果退不了烧，我需要看医生吗？",
        "我是计算机科学专业的一年级学生。",
        "在决定之前我可以试一下吗？"
      ],
      "answer": 2,
      "source": "content-remote/wordbanks/campus-study.json"
    },
    {
      "id": "sentence:banking-payment-0",
      "category": "sentence",
      "type": "choice",
      "prompt": "“I would like to open a savings account here.” 的意思是？",
      "options": [
        "你这周都在忙什么？",
        "我腰部下方有刺痛。",
        "我想在这里开一个储蓄账户。",
        "是我的错，我会弥补的。"
      ],
      "answer": 2,
      "source": "content-remote/wordbanks/banking-payment.json"
    },
    {
      "id": "sentence:social-smalltalk-0",
      "category": "sentence",
      "type": "choice",
      "prompt": "“Good morning, how are you today?” 的意思是？",
      "options": [
        "早上好，你今天怎么样？",
        "我想转一小笔钱给朋友付饭钱。",
        "最短租期是几个月？",
        "这次存款我需要一张收据。"
      ],
      "answer": 0,
      "source": "content-remote/wordbanks/social-smalltalk.json"
    },
    {
      "id": "sentence:travel-scenarios-1",
      "category": "sentence",
      "type": "choice",
      "prompt": "“I booked the ticket online and here is my passport.” 的意思是？",
      "options": [
        "我需要知道吃完这个能不能开车。",
        "能把对账单发到邮箱而不是寄纸质版吗？",
        "我是在网上订的票，这是我的护照。",
        "我需要更新账单地址。"
      ],
      "answer": 2,
      "source": "public/wordbanks/travel-scenarios.json"
    },
    {
      "id": "sentence:medical-scenarios-1",
      "category": "sentence",
      "type": "choice",
      "prompt": "“I have a mild fever and a headache.” 的意思是？",
      "options": [
        "这张信用卡有消费返现吗？",
        "我有点低烧，头也疼。",
        "门铃一响，邻居的狗就叫。",
        "我在房间里到处都找不到我的手机。"
      ],
      "answer": 1,
      "source": "public/wordbanks/medical-scenarios.json"
    },
    {
      "id": "sentence:workplace-communication-1",
      "category": "sentence",
      "type": "choice",
      "prompt": "“I would like to add one item to the agenda.” 的意思是？",
      "options": [
        "我的航班延误了，想确认一下新的起飞时间。",
        "我想在议程里加一项。",
        "谢谢你愿意听我说。",
        "有老师能帮忙辅导写论文吗？"
      ],
      "answer": 1,
      "source": "public/wordbanks/workplace-communication.json"
    },
    {
      "id": "sentence:emergency-help-1",
      "category": "sentence",
      "type": "choice",
      "prompt": "“I lost my wallet and all my cards are inside.” 的意思是？",
      "options": [
        "祝你和伴侣纪念日快乐。",
        "我一个人旅行，没人能开车送我回去。",
        "我的室友来自另一个国家，我们相处得很好。",
        "我丢了钱包，所有卡都在里面。"
      ],
      "answer": 3,
      "source": "public/wordbanks/emergency-help.json"
    },
    {
      "id": "sentence:rental-daily-1",
      "category": "sentence",
      "type": "choice",
      "prompt": "“Is the apartment still available next month?” 的意思是？",
      "options": [
        "我的信用卡在那家店被刷了两次。",
        "能帮我重置校园账号的登录密码吗？",
        "这套公寓下个月还能租吗？",
        "这个时间坐火车进城比打车快吗？"
      ],
      "answer": 2,
      "source": "content-remote/wordbanks/rental-daily.json"
    },
    {
      "id": "sentence:campus-study-1",
      "category": "sentence",
      "type": "choice",
      "prompt": "“Where is the international students office?” 的意思是？",
      "options": [
        "能帮我打电话让朋友来接我吗？",
        "留学生办公室在哪里？",
        "暖气费包含在季度账单里吗？",
        "您能陪我等到车来吗？"
      ],
      "answer": 1,
      "source": "content-remote/wordbanks/campus-study.json"
    },
    {
      "id": "sentence:banking-payment-1",
      "category": "sentence",
      "type": "choice",
      "prompt": "“Could you tell me what documents I need to open an account?” 的意思是？",
      "options": [
        "这次能通融一下免掉手续费吗？",
        "能告诉我开户需要哪些材料吗？",
        "合同允许我在墙上挂画吗？",
        "实验报告周五午夜截止。"
      ],
      "answer": 1,
      "source": "content-remote/wordbanks/banking-payment.json"
    },
    {
      "id": "sentence:social-smalltalk-1",
      "category": "sentence",
      "type": "choice",
      "prompt": "“It is nice to see you again.” 的意思是？",
      "options": [
        "根据数据，我建议选择方案 B。",
        "谢谢你的节日贺卡，太有心了。",
        "我需要取点钱周末用。",
        "很高兴又见到你。"
      ],
      "answer": 3,
      "source": "content-remote/wordbanks/social-smalltalk.json"
    },
    {
      "id": "sentence:travel-scenarios-2",
      "category": "sentence",
      "type": "choice",
      "prompt": "“Could you print my boarding pass as well?” 的意思是？",
      "options": [
        "我想申请一张信用卡。",
        "我想留一份英文版合同的副本。",
        "如果我漏了什么请指正。",
        "可以也帮我打印登机牌吗？"
      ],
      "answer": 3,
      "source": "public/wordbanks/travel-scenarios.json"
    },
    {
      "id": "sentence:medical-scenarios-2",
      "category": "sentence",
      "type": "choice",
      "prompt": "“The cough gets worse at night.” 的意思是？",
      "options": [
        "咳嗽到晚上会加重。",
        "楼里有电梯和停车位吗？",
        "我被流浪狗咬了，想问问打疫苗的事。",
        "我想在旅行期间冻结我的卡。"
      ],
      "answer": 0,
      "source": "public/wordbanks/medical-scenarios.json"
    },
    {
      "id": "sentence:workplace-communication-2",
      "category": "sentence",
      "type": "choice",
      "prompt": "“Let me share my screen so everyone can see the draft.” 的意思是？",
      "options": [
        "我共享一下屏幕，方便大家看草稿。",
        "这栋楼允许养宠物吗？",
        "押金会有利息吗？",
        "如果可以的话，请载我到市中心。"
      ],
      "answer": 0,
      "source": "public/wordbanks/workplace-communication.json"
    },
    {
      "id": "sentence:emergency-help-2",
      "category": "sentence",
      "type": "choice",
      "prompt": "“Someone stole my backpack while I was eating.” 的意思是？",
      "options": [
        "如果能有一份通话书面纪要学会更好。",
        "让我简单自我介绍一下。",
        "我吃饭的时候有人偷了我的背包。",
        "我能把钥匙交给物业经理吗？"
      ],
      "answer": 2,
      "source": "public/wordbanks/emergency-help.json"
    },
    {
      "id": "sentence:rental-daily-2",
      "category": "sentence",
      "type": "choice",
      "prompt": "“What is the monthly rent including utilities?” 的意思是？",
      "options": [
        "可以再给我一个枕头和一条干净的毛巾吗？",
        "我房间的空调好像坏了。",
        "有人跟着我，最近的商店在哪里？",
        "包含水电杂费的月租是多少？"
      ],
      "answer": 3,
      "source": "content-remote/wordbanks/rental-daily.json"
    },
    {
      "id": "sentence:campus-study-2",
      "category": "sentence",
      "type": "choice",
      "prompt": "“I need to collect my student card at the registration desk.” 的意思是？",
      "options": [
        "我需要到注册台领取学生卡。",
        "晚安，睡个好觉。",
        "我想把付款日期改到十五号。",
        "我们周五晚上在家看了部电影。"
      ],
      "answer": 0,
      "source": "content-remote/wordbanks/campus-study.json"
    },
    {
      "id": "sentence:banking-payment-2",
      "category": "sentence",
      "type": "choice",
      "prompt": "“Do I need an appointment to open a new account?” 的意思是？",
      "options": [
        "开新账户需要预约吗？",
        "走廊灯坏了该怎么报修？",
        "退房后我可以把行李寄存在前台吗？",
        "换的金额大一些汇率会更好吗？"
      ],
      "answer": 0,
      "source": "content-remote/wordbanks/banking-payment.json"
    },
    {
      "id": "sentence:social-smalltalk-2",
      "category": "sentence",
      "type": "choice",
      "prompt": "“How have you been lately?” 的意思是？",
      "options": [
        "和你聊得很开心，谢谢你的时间。",
        "我可以给同行伙伴在前台留个口信吗？",
        "你最近怎么样？",
        "没用的票可以退吗？"
      ],
      "answer": 2,
      "source": "content-remote/wordbanks/social-smalltalk.json"
    },
    {
      "id": "sentence:travel-scenarios-3",
      "category": "sentence",
      "type": "choice",
      "prompt": "“I would like to check in this suitcase and carry this backpack on.” 的意思是？",
      "options": [
        "我想托运这个行李箱，背包随身带。",
        "离酒店最近的医院在哪里？",
        "我需要更新账户的安全问题。",
        "请告诉我怎样安全服用这个药。"
      ],
      "answer": 0,
      "source": "public/wordbanks/travel-scenarios.json"
    },
    {
      "id": "sentence:medical-scenarios-3",
      "category": "sentence",
      "type": "choice",
      "prompt": "“I have been sneezing all day and my nose is runny.” 的意思是？",
      "options": [
        "恭喜你毕业！",
        "卡两周前就寄出了，可我还没收到。",
        "押金会有利息吗？",
        "我打了一整天喷嚏，还流鼻涕。"
      ],
      "answer": 3,
      "source": "public/wordbanks/medical-scenarios.json"
    },
    {
      "id": "sentence:workplace-communication-3",
      "category": "sentence",
      "type": "choice",
      "prompt": "“Sorry, you are on mute.” 的意思是？",
      "options": [
        "我已经试过重启路由器，但网络还是慢。",
        "我从没同意过这笔付款。",
        "我来访的目的是旅游。",
        "抱歉，你那边静音了。"
      ],
      "answer": 3,
      "source": "public/wordbanks/workplace-communication.json"
    },
    {
      "id": "sentence:emergency-help-3",
      "category": "sentence",
      "type": "choice",
      "prompt": "“I cannot find my phone anywhere in the room.” 的意思是？",
      "options": [
        "谢谢你在车站等我。",
        "我在房间里到处都找不到我的手机。",
        "有胃溃疡的人可以吃这个药吗？",
        "这周你帮了大忙，谢谢。"
      ],
      "answer": 1,
      "source": "public/wordbanks/emergency-help.json"
    },
    {
      "id": "sentence:rental-daily-3",
      "category": "sentence",
      "type": "choice",
      "prompt": "“Are water and electricity included in the rent?” 的意思是？",
      "options": [
        "水费和电费包含在租金里吗？",
        "如果需要我介入，请告诉我。",
        "我的手被热水轻微烫伤了。",
        "我周五给几个朋友做晚饭可以吗？"
      ],
      "answer": 0,
      "source": "content-remote/wordbanks/rental-daily.json"
    },
    {
      "id": "sentence:campus-study-3",
      "category": "sentence",
      "type": "choice",
      "prompt": "“What documents do I need for enrollment?” 的意思是？",
      "options": [
        "这套公寓有洗衣机和烘干机吗？",
        "你真体贴，谢谢。",
        "我需要在论文里引用两个来源。",
        "报到注册需要准备哪些材料？"
      ],
      "answer": 3,
      "source": "content-remote/wordbanks/campus-study.json"
    },
    {
      "id": "sentence:banking-payment-3",
      "category": "sentence",
      "type": "choice",
      "prompt": "“Is there a monthly fee for this checking account?” 的意思是？",
      "options": [
        "如果我出现过敏反应，第一步该怎么做？",
        "能借个梯子让我换灯泡吗？",
        "我朋友晕倒了，叫不醒。",
        "这个活期账户有月费吗？"
      ],
      "answer": 3,
      "source": "content-remote/wordbanks/banking-payment.json"
    },
    {
      "id": "sentence:social-smalltalk-3",
      "category": "sentence",
      "type": "choice",
      "prompt": "“Long time no see, how is everything?” 的意思是？",
      "options": [
        "生日快乐，愿你度过美好的一天！",
        "好久不见，一切都好吗？",
        "能告诉我怎么避免境外交易手续费吗？",
        "我能用手机临时锁定卡片吗？"
      ],
      "answer": 1,
      "source": "content-remote/wordbanks/social-smalltalk.json"
    },
    {
      "id": "sentence:travel-scenarios-4",
      "category": "sentence",
      "type": "choice",
      "prompt": "“How many bags am I allowed to check in?” 的意思是？",
      "options": [
        "我的皮肤摸起来又热又干。",
        "我可以免费托运几件行李？",
        "我们下周三能约个简短碰头吗？",
        "银行下班后我怎么挂失借记卡？"
      ],
      "answer": 1,
      "source": "public/wordbanks/travel-scenarios.json"
    },
    {
      "id": "sentence:medical-scenarios-4",
      "category": "sentence",
      "type": "choice",
      "prompt": "“My stomach hurts after eating.” 的意思是？",
      "options": [
        "这栋楼里还住着其他租客吗？",
        "提前还款有奖励吗？",
        "我吃完东西就胃疼。",
        "我爬楼梯时觉得气不够用。"
      ],
      "answer": 2,
      "source": "public/wordbanks/medical-scenarios.json"
    },
    {
      "id": "sentence:workplace-communication-4",
      "category": "sentence",
      "type": "choice",
      "prompt": "“Can everyone hear me clearly?” 的意思是？",
      "options": [
        "这学期我想加入辩论社。",
        "能教我怎么把卡加到手机钱包里吗？",
        "大家能听清楚我说话吗？",
        "我可以和伴侣开一个联名账户吗？"
      ],
      "answer": 2,
      "source": "public/wordbanks/workplace-communication.json"
    },
    {
      "id": "sentence:emergency-help-4",
      "category": "sentence",
      "type": "choice",
      "prompt": "“I left my keys in the taxi by mistake.” 的意思是？",
      "options": [
        "我不小心把钥匙落在出租车上了。",
        "最后一点我没太理解，能换个说法吗？",
        "长途飞行后这么累正常吗？",
        "我认为我们可以进入下一阶段了。"
      ],
      "answer": 0,
      "source": "public/wordbanks/emergency-help.json"
    }
  ]
}

export default data
