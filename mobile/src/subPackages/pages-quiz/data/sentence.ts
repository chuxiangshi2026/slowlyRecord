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
    }
  ]
}

export default data
