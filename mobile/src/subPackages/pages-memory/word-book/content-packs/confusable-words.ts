/** 由 public/wordbook-packs/confusable-words.json 生成，请勿手改。 */
import type { WordBookContentPackBook } from '@/types/word-book'

const pack: WordBookContentPackBook = {
  "name": "高频易混词辨析",
  "desc": "把容易混用的五类词对按主题分页对比，配一句辨析和一个用法提示。",
  "chapters": [
    {
      "name": "词性与词形",
      "order": 1,
      "pages": [
        {
          "name": "名词与动词（-ce 与 -se）",
          "order": 1,
          "key": {
            "type": "text",
            "value": "名词与动词（-ce 与 -se）",
            "description": "只差一两个字母的词性对"
          },
          "language": "en",
          "note": "常见倾向是 -ce 结尾作名词、-se 结尾作动词，但美式 practice 名动同形，需结合具体词判断。",
          "words": [
            {
              "text": "advice / advise",
              "explains": "advice 是名词“建议”；advise 是动词“劝告、建议”。",
              "note": "ask for advice；advise waiting"
            },
            {
              "text": "device / devise",
              "explains": "device 是名词“装置、设备”；devise 是动词“设计、想出”。",
              "note": "a mobile device；devise a plan"
            },
            {
              "text": "practice / practise",
              "explains": "practice 在美式里名动同形；英式名词用 practice，动词用 practise。",
              "note": "daily practice；practise speaking"
            },
            {
              "text": "licence / license",
              "explains": "licence 是英式名词“许可证”；license 作动词“授权”，在美式也兼作名词。",
              "note": "a driving licence；license the app"
            }
          ]
        },
        {
          "name": "名词与动词（-th 与 -the 等）",
          "order": 2,
          "key": {
            "type": "text",
            "value": "名词与动词（-th 与 -the 等）",
            "description": "词尾变化改变词性"
          },
          "language": "en",
          "note": "名词常以 -th、-f/-fe 结尾，动词常变为 -the、-ve；拼写相近时先判断句中缺谓语还是名词。",
          "words": [
            {
              "text": "breath / breathe",
              "explains": "breath 是名词“呼吸”；breathe 是动词“呼吸”。",
              "note": "take a deep breath；breathe slowly"
            },
            {
              "text": "life / live",
              "explains": "life 是名词“生活、生命”；live 作动词读短音，意思是“居住、生活”。",
              "note": "a healthy life；live in a small town"
            },
            {
              "text": "belief / believe",
              "explains": "belief 是名词“信念”；believe 是动词“相信”。",
              "note": "a strong belief；believe in yourself"
            },
            {
              "text": "half / halve",
              "explains": "half 是名词“一半”；halve 是动词“减半”。",
              "note": "half the price；halve the cost"
            }
          ]
        },
        {
          "name": "动词与名词同根变形",
          "order": 3,
          "key": {
            "type": "text",
            "value": "动词与名词同根变形",
            "description": "同词根的动词与名词形式"
          },
          "language": "en",
          "note": "这组词词根义相近，但要先判断句中缺谓语还是缺主语、宾语，再选动词或名词形式。",
          "words": [
            {
              "text": "affect / effect",
              "explains": "affect 主要是动词“影响”；effect 主要是名词“影响、效果”（effect 作动词时意为“实现”）。",
              "note": "affect the result；have an effect on"
            },
            {
              "text": "succeed / success",
              "explains": "succeed 是动词“成功”；success 是名词“成功”。",
              "note": "succeed in the test；a great success"
            },
            {
              "text": "choose / choice",
              "explains": "choose 是动词“选择”；choice 是名词“选择、选项”。",
              "note": "choose a gift；make a choice"
            },
            {
              "text": "speak / speech",
              "explains": "speak 是动词“说话、发言”；speech 是名词“演讲、言语”。",
              "note": "speak clearly；give a speech"
            }
          ]
        },
        {
          "name": "名词与形容词（-ce 与 -t）",
          "order": 4,
          "key": {
            "type": "text",
            "value": "名词与形容词（-ce 与 -t）",
            "description": "抽象名词与对应形容词"
          },
          "language": "en",
          "note": "同一词根常以 -ce/-cy 作名词、-t 作形容词；看清是修饰名词还是描述人的状态。",
          "words": [
            {
              "text": "patience / patient",
              "explains": "patience 是名词“耐心”；patient 是形容词“有耐心的”，也可作名词“病人”。",
              "note": "wait with patience；be patient with others"
            },
            {
              "text": "silence / silent",
              "explains": "silence 是名词“安静、沉默”；silent 是形容词“安静的、沉默的”。",
              "note": "a moment of silence；keep silent"
            },
            {
              "text": "confidence / confident",
              "explains": "confidence 是名词“信心”；confident 是形容词“自信的”。",
              "note": "build confidence；be confident about"
            },
            {
              "text": "difference / different",
              "explains": "difference 是名词“差别”；different 是形容词“不同的”。",
              "note": "a clear difference；different from"
            }
          ]
        },
        {
          "name": "-ed 与 -ing 形容词",
          "order": 5,
          "key": {
            "type": "text",
            "value": "-ed 与 -ing 形容词",
            "description": "感受与引起感受"
          },
          "language": "en",
          "note": "常见倾向是 -ed 形容人的感受、-ing 形容引起感受的事物，但也有例外搭配，需按语义判断。",
          "words": [
            {
              "text": "interested / interesting",
              "explains": "interested 表示“感到有兴趣的”，多形容人；interesting 表示“有趣的”，多形容事物。",
              "note": "I am interested in it；an interesting story"
            },
            {
              "text": "bored / boring",
              "explains": "bored 表示“感到无聊的”；boring 表示“令人无聊的”。",
              "note": "feel bored at home；a boring lecture"
            },
            {
              "text": "excited / exciting",
              "explains": "excited 表示“感到兴奋的”；exciting 表示“令人兴奋的”。",
              "note": "get excited about；an exciting match"
            },
            {
              "text": "tired / tiring",
              "explains": "tired 表示“感到疲倦的”；tiring 表示“令人疲惫的”。",
              "note": "feel tired after work；a tiring day"
            }
          ]
        }
      ]
    },
    {
      "name": "拼写与易错字母",
      "order": 2,
      "pages": [
        {
          "name": "字母颠倒易位",
          "order": 1,
          "key": {
            "type": "text",
            "value": "字母颠倒易位",
            "description": "字母顺序调换后的不同词"
          },
          "language": "en",
          "note": "这类词字母几乎一样，只多一个、少一个或调换字母位置；记的时候抓住一个固定字母组合或读音差别。",
          "words": [
            {
              "text": "quiet / quite",
              "explains": "quiet 是形容词“安静的”；quite 是副词“相当、完全”。",
              "note": "a quiet room；quite easy"
            },
            {
              "text": "diary / dairy",
              "explains": "diary 是名词“日记”；dairy 是名词“乳制品、乳品店”。",
              "note": "keep a diary；dairy products"
            },
            {
              "text": "angel / angle",
              "explains": "angel 是名词“天使”；angle 是名词“角、角度”。",
              "note": "a guardian angel；a right angle"
            },
            {
              "text": "dessert / desert",
              "explains": "dessert 是名词“甜点”；desert 是名词“沙漠”，也可作动词“抛弃”。",
              "note": "a sweet dessert；cross the desert"
            }
          ]
        },
        {
          "name": "元音字母易混",
          "order": 2,
          "key": {
            "type": "text",
            "value": "元音字母易混",
            "description": "中间元音不同的形近词"
          },
          "language": "en",
          "note": "只换中间元音就会变成另一词；把每个词的核心含义和拼写特征连起来记。",
          "words": [
            {
              "text": "accept / except",
              "explains": "accept 是动词“接受”；except 是介词“除……之外”。",
              "note": "accept an invitation；except for Friday"
            },
            {
              "text": "personal / personnel",
              "explains": "personal 是形容词“个人的”；personnel 是名词“全体员工、人事部门”。",
              "note": "personal data；all personnel"
            },
            {
              "text": "stationary / stationery",
              "explains": "stationary 是形容词“静止的、不动的”；stationery 是名词“文具”。",
              "note": "a stationary bike；buy stationery"
            },
            {
              "text": "principal / principle",
              "explains": "principal 可作名词“校长”或形容词“主要的”；principle 是名词“原则”。",
              "note": "the principal reason；a moral principle"
            }
          ]
        },
        {
          "name": "单写与双写",
          "order": 3,
          "key": {
            "type": "text",
            "value": "单写与双写",
            "description": "辅音单写与双写的词对"
          },
          "language": "en",
          "note": "双写辅音常把前面的元音读成短音，词义也会不同；先读准音，再看是否双写。",
          "words": [
            {
              "text": "lose / loose",
              "explains": "lose 是动词“丢失、输掉”；loose 是形容词“松的、宽松的”。",
              "note": "lose a key；a loose screw"
            },
            {
              "text": "diner / dinner",
              "explains": "diner 是名词“小餐馆”或“就餐者”；dinner 是名词“正餐、晚餐”。",
              "note": "a roadside diner；have dinner"
            },
            {
              "text": "super / supper",
              "explains": "super 是形容词“极好的、超级的”；supper 是名词“晚餐”。",
              "note": "a super idea；after supper"
            },
            {
              "text": "later / latter",
              "explains": "later 是副词或形容词“以后、较晚的”；latter 是形容词“后者的”。",
              "note": "see you later；the latter option"
            }
          ]
        },
        {
          "name": "常见易错拼写",
          "order": 4,
          "key": {
            "type": "text",
            "value": "常见易错拼写",
            "description": "正确拼写与常见错误写法"
          },
          "language": "en",
          "note": "这一页左边是正确拼写、右边是常见错误写法；重点记双写字母和中间元音，写作时逐个检查。",
          "words": [
            {
              "text": "necessary / neccessary",
              "explains": "necessary 是正确拼写（一个 c、两个 s）；neccessary 多写了一个 c，是常见错误。",
              "note": "necessary 一个 c；necessary steps"
            },
            {
              "text": "accommodate / accomodate",
              "explains": "accommodate 是正确拼写（双 c、双 m）；accomodate 少写一个 m，是常见错误。",
              "note": "accommodate 双 c 双 m；accommodate guests"
            },
            {
              "text": "separate / seperate",
              "explains": "separate 是正确拼写（中间是 -par-）；seperate 是常见错误拼写。",
              "note": "separate 里有 a；separate rooms"
            },
            {
              "text": "definitely / definately",
              "explains": "definitely 是正确拼写（中间是 -nite-）；definately 是常见错误拼写。",
              "note": "definitely 中间是 i；definitely agree"
            }
          ]
        },
        {
          "name": "英美拼写差异",
          "order": 5,
          "key": {
            "type": "text",
            "value": "英美拼写差异",
            "description": "含义相同、拼写不同"
          },
          "language": "en",
          "note": "这些词美式和英式拼写不同但含义相同；同一篇文章里保持一种拼写体系即可，不算错误。",
          "words": [
            {
              "text": "color / colour",
              "explains": "color 是美式拼写；colour 是英式拼写，含义相同。",
              "note": "美式 color；英式 colour"
            },
            {
              "text": "center / centre",
              "explains": "center 是美式拼写；centre 是英式拼写，含义相同。",
              "note": "美式 center；英式 centre"
            },
            {
              "text": "theater / theatre",
              "explains": "theater 是美式拼写；theatre 是英式拼写，含义相同。",
              "note": "美式 theater；英式 theatre"
            },
            {
              "text": "traveling / travelling",
              "explains": "traveling 是美式拼写（单 l）；travelling 是英式拼写（双 l）。",
              "note": "美式 traveling；英式 travelling"
            }
          ]
        }
      ]
    },
    {
      "name": "形近或读音相近",
      "order": 3,
      "pages": [
        {
          "name": "形近词（元音或位置）",
          "order": 1,
          "key": {
            "type": "text",
            "value": "形近词（元音或位置）",
            "description": "字母位置或元音不同的形近词"
          },
          "language": "en",
          "note": "形近词常只差一两个字母，先看词性和搭配，再记核心意思，不要靠印象猜。",
          "words": [
            {
              "text": "adapt / adopt",
              "explains": "adapt 是动词“适应、改编”；adopt 是动词“采纳、收养”。",
              "note": "adapt to a new city；adopt a plan"
            },
            {
              "text": "form / from",
              "explains": "form 是名词“形式”或动词“形成”；from 是介词“从……”。",
              "note": "a form to fill in；walk home from school"
            },
            {
              "text": "trial / trail",
              "explains": "trial 是名词“试验、审判”；trail 是名词“小径”或动词“拖、跟踪”。",
              "note": "a free trial；a mountain trail"
            },
            {
              "text": "expand / expend",
              "explains": "expand 是动词“扩大、扩张”；expend 是动词“花费、消耗”。",
              "note": "expand the business；expend energy"
            }
          ]
        },
        {
          "name": "th 与相近拼写",
          "order": 2,
          "key": {
            "type": "text",
            "value": "th 形近词",
            "description": "含 th 的形近词对照"
          },
          "language": "en",
          "note": "含 th 的词容易看一眼就混，按字母组合和词性拆开记：名词、连词、形容词各归其位。",
          "words": [
            {
              "text": "through / thorough",
              "explains": "through 是介词或副词“穿过、通过”；thorough 是形容词“彻底的、仔细的”。",
              "note": "walk through the gate；a thorough check"
            },
            {
              "text": "though / thought",
              "explains": "though 是连词“虽然”或副词“不过”；thought 是名词“想法”，也是 think 的过去式。",
              "note": "though it rained；a kind thought"
            },
            {
              "text": "breath / breadth",
              "explains": "breath 是名词“呼吸”；breadth 是名词“宽度、广度”。",
              "note": "hold your breath；the breadth of the field"
            },
            {
              "text": "shadow / shallow",
              "explains": "shadow 是名词“影子”；shallow 是形容词“浅的、肤浅的”。",
              "note": "in the shadow；a shallow river"
            }
          ]
        },
        {
          "name": "长短元音易混",
          "order": 3,
          "key": {
            "type": "text",
            "value": "长短元音",
            "description": "读音只差元音长短的词对"
          },
          "language": "en",
          "note": "这些词拼写差别明显，但元音长短一放松就会听混、读混；发长音时保持口型和时长。",
          "words": [
            {
              "text": "live / leave",
              "explains": "live 作动词读短音，意思是“居住”；leave 读长音，意思是“离开”。",
              "note": "live near the park；leave early"
            },
            {
              "text": "fill / feel",
              "explains": "fill 读短音，意思是“填满”；feel 读长音，意思是“感觉”。",
              "note": "fill the cup；feel tired"
            },
            {
              "text": "ship / sheep",
              "explains": "ship 读短音，意思是“船”；sheep 读长音，意思是“绵羊”。",
              "note": "a large ship；a flock of sheep"
            },
            {
              "text": "full / fool",
              "explains": "full 读短音，意思是“满的”；fool 读长音，意思是“傻瓜、愚弄”。",
              "note": "a full glass；do not fool me"
            }
          ]
        },
        {
          "name": "形近形容词",
          "order": 4,
          "key": {
            "type": "text",
            "value": "形近形容词",
            "description": "后缀或词形相近的形容词"
          },
          "language": "en",
          "note": "形容词后缀不同，意思可能差别很大；连同最常见搭配一起记，避免只看词根。",
          "words": [
            {
              "text": "sensible / sensitive",
              "explains": "sensible 是“明智的、合理的”；sensitive 是“敏感的、灵敏的”。",
              "note": "a sensible decision；sensitive skin"
            },
            {
              "text": "respectful / respective",
              "explains": "respectful 是“表示敬意的、尊重他人的”；respective 是“各自的”。",
              "note": "a respectful reply；their respective rooms"
            },
            {
              "text": "considerable / considerate",
              "explains": "considerable 是“相当大的、可观的”；considerate 是“体贴的、考虑周到的”。",
              "note": "a considerable sum；a considerate neighbor"
            },
            {
              "text": "economic / economical",
              "explains": "economic 与“经济体系、经济状况”有关；economical 表示“节省的、划算的”。",
              "note": "economic growth；an economical car"
            }
          ]
        },
        {
          "name": "日常词形近对照",
          "order": 5,
          "key": {
            "type": "text",
            "value": "日常词形近对照",
            "description": "日常词中的形近对照"
          },
          "language": "en",
          "note": "日常词形近时先看语境和词性，再把每个词放进它最常出现的场景里记。",
          "words": [
            {
              "text": "custom / costume",
              "explains": "custom 是名词“习俗、惯例”；costume 是名词“服装、戏装”。",
              "note": "a local custom；a Halloween costume"
            },
            {
              "text": "price / prize",
              "explains": "price 是名词“价格”；prize 是名词“奖品、奖项”。",
              "note": "a fair price；win first prize"
            },
            {
              "text": "purpose / propose",
              "explains": "purpose 是名词“目的”；propose 是动词“提议、求婚”。",
              "note": "for this purpose；propose a plan"
            },
            {
              "text": "soup / soap",
              "explains": "soup 是名词“汤”；soap 是名词“肥皂”。",
              "note": "a bowl of soup；wash with soap"
            }
          ]
        }
      ]
    },
    {
      "name": "同音词与拼写变体",
      "order": 4,
      "pages": [
        {
          "name": "代词与缩写同音",
          "order": 1,
          "key": {
            "type": "text",
            "value": "同音词（代词/缩写）",
            "description": "读音相同、写法不同"
          },
          "language": "en",
          "note": "同音词靠句意区分：先看能否还原成两个词（如 they are），再判断是否需要所有格或地点副词。",
          "words": [
            {
              "text": "their / there / they're",
              "explains": "their 是形容词性物主代词“他们的”；there 表示“那里”；they're 是 they are 的缩写。",
              "note": "their bags；there it is；they're late"
            },
            {
              "text": "its / it's",
              "explains": "its 是物主代词“它的”；it's 是 it is 或 it has 的缩写。",
              "note": "its tail；it's raining"
            },
            {
              "text": "your / you're",
              "explains": "your 是物主代词“你的”；you're 是 you are 的缩写。",
              "note": "your book；you're right"
            },
            {
              "text": "whose / who's",
              "explains": "whose 是疑问或关系限定词“谁的”；who's 是 who is 或 who has 的缩写。",
              "note": "whose bag；who's calling"
            }
          ]
        },
        {
          "name": "同音异义词",
          "order": 2,
          "key": {
            "type": "text",
            "value": "同音异义词",
            "description": "读音相同、词义不同"
          },
          "language": "en",
          "note": "同音词写法不同、意思也不同，把每个词的主词性和一个固定搭配一起记，比只记中文更牢。",
          "words": [
            {
              "text": "here / hear",
              "explains": "here 是副词“这里”；hear 是动词“听见”。",
              "note": "come here；hear a sound"
            },
            {
              "text": "weather / whether",
              "explains": "weather 是名词“天气”；whether 是连词“是否”。",
              "note": "nice weather；whether or not"
            },
            {
              "text": "complement / compliment",
              "explains": "complement 是名词或动词“补充、补足”；compliment 是名词或动词“称赞、恭维”。",
              "note": "complement the main dish；pay a compliment"
            },
            {
              "text": "peace / piece",
              "explains": "peace 是名词“和平、安宁”；piece 是名词“一片、一块”。",
              "note": "make peace；a piece of cake"
            }
          ]
        },
        {
          "name": "同音功能词",
          "order": 3,
          "key": {
            "type": "text",
            "value": "同音词（功能词与常见词）",
            "description": "to/too/two 等常见同音词"
          },
          "language": "en",
          "note": "这些同音词有固定分工：to 表方向或不定式，too 表“也、太”，two 是数字；其余词按句子成分判断。",
          "words": [
            {
              "text": "to / too / two",
              "explains": "to 是介词或不定式符号；too 是副词“也、太”；two 是数字二。",
              "note": "go to school；two books, too"
            },
            {
              "text": "way / weigh",
              "explains": "way 是名词“方式、道路”；weigh 是动词“称重、重达”。",
              "note": "a better way；weigh the bag"
            },
            {
              "text": "wait / weight",
              "explains": "wait 是动词“等待”；weight 是名词“重量”。",
              "note": "wait a minute；lose weight"
            },
            {
              "text": "write / right",
              "explains": "write 是动词“写”；right 是形容词“正确的”或名词“右边”。",
              "note": "write a note；turn right"
            }
          ]
        },
        {
          "name": "同音名词与动词",
          "order": 4,
          "key": {
            "type": "text",
            "value": "同音词（名词/动词）",
            "description": "读音相同、词性不同的词对"
          },
          "language": "en",
          "note": "同音词对里常有一个是名词、一个是动词；先判断句子需要动作还是事物，再选拼写。",
          "words": [
            {
              "text": "sail / sale",
              "explains": "sail 作动词“航行”或名词“帆”；sale 是名词“销售、出售”。",
              "note": "sail across the sea；on sale"
            },
            {
              "text": "brake / break",
              "explains": "brake 是名词或动词“刹车”；break 是动词“打破”或名词“休息”。",
              "note": "hit the brake；take a break"
            },
            {
              "text": "steal / steel",
              "explains": "steal 是动词“偷窃”；steel 是名词“钢”。",
              "note": "steal a wallet；a steel bridge"
            },
            {
              "text": "fair / fare",
              "explains": "fair 是形容词“公平的”或名词“集市”；fare 是名词“车费、票价”。",
              "note": "a fair rule；bus fare"
            }
          ]
        },
        {
          "name": "同音词（其他）",
          "order": 5,
          "key": {
            "type": "text",
            "value": "同音词（其他）",
            "description": "常用同音词对照"
          },
          "language": "en",
          "note": "同音词里常有一个是过去式或含有不发音字母；抓住一个明显不同的字母（如 u、w、a）来区分。",
          "words": [
            {
              "text": "board / bored",
              "explains": "board 是名词“木板、董事会”；bored 是形容词“感到无聊的”。",
              "note": "on the board；feel bored"
            },
            {
              "text": "passed / past",
              "explains": "passed 是 pass 的过去式“经过、通过”；past 是介词或名词“过去、经过”。",
              "note": "passed the exam；in the past"
            },
            {
              "text": "aloud / allowed",
              "explains": "aloud 是副词“大声地”；allowed 是 allow 的过去式或分词“被允许的”。",
              "note": "read aloud；be allowed to"
            },
            {
              "text": "course / coarse",
              "explains": "course 是名词“课程、过程”；coarse 是形容词“粗糙的”。",
              "note": "a math course；coarse sand"
            }
          ]
        }
      ]
    },
    {
      "name": "近义词用法差别",
      "order": 5,
      "pages": [
        {
          "name": "说与听看",
          "order": 1,
          "key": {
            "type": "text",
            "value": "说与听看",
            "description": "动词的搭配对象与侧重点"
          },
          "language": "en",
          "note": "近义动词先看宾语和侧重点：say 接内容、tell 接人、speak 偏正式或语言、talk 强调交谈；感官动词看是动作还是结果。",
          "words": [
            {
              "text": "say / tell",
              "explains": "say 强调说话内容，常接直接引语或从句；tell 强调告诉某人，常接人作宾语。",
              "note": "say hello；tell me the news"
            },
            {
              "text": "speak / talk",
              "explains": "speak 偏正式，或用于说某种语言；talk 强调与人交谈，常与 to/with 连用。",
              "note": "speak English；talk with a friend"
            },
            {
              "text": "hear / listen",
              "explains": "hear 强调“听到”的结果；listen 强调“认真听”的动作，常与 to 连用。",
              "note": "hear a noise；listen to the radio"
            },
            {
              "text": "look / see",
              "explains": "look 强调“看”的动作，常与 at 连用；see 强调“看见”的结果。",
              "note": "look at the screen；see a bird"
            }
          ]
        },
        {
          "name": "借、带、抢、租",
          "order": 2,
          "key": {
            "type": "text",
            "value": "借、带、抢、租",
            "description": "方向与对象不同的动词对"
          },
          "language": "en",
          "note": "近义动词要看方向、对象和地区习惯：borrow 借入、lend 借出，bring 带来、take 带走，rob 的对象是人或地点，steal 的对象是物品。",
          "words": [
            {
              "text": "borrow / lend",
              "explains": "borrow 是“借入”，常与 from 连用；lend 是“借出”，常与 to 连用。",
              "note": "borrow a pen from Tom；lend me your pen"
            },
            {
              "text": "bring / take",
              "explains": "bring 表示朝说话者方向带来；take 表示从说话者方向带走。",
              "note": "bring an umbrella；take the bus"
            },
            {
              "text": "rob / steal",
              "explains": "rob 常以人或地点作宾语“抢劫”；steal 以物品作宾语“偷窃”。",
              "note": "rob a bank；steal a wallet"
            },
            {
              "text": "hire / rent",
              "explains": "hire 可指短期租用（英式常见）或雇人；rent 指租用或出租，美式更常用。",
              "note": "hire a car；rent a flat"
            }
          ]
        },
        {
          "name": "上升、放置与坐落",
          "order": 3,
          "key": {
            "type": "text",
            "value": "状态与放置",
            "description": "不及物与及物动词对"
          },
          "language": "en",
          "note": "这组多为不及物与及物成对：不及物动词不带宾语，及物动词后面要接宾语，再看过去式是否易混。",
          "words": [
            {
              "text": "rise / raise",
              "explains": "rise 是“上升、升起”，不及物；raise 是“举起、提高”，及物。",
              "note": "the sun rises；raise your hand"
            },
            {
              "text": "lie / lay",
              "explains": "lie 是“躺、位于”，不及物；lay 是“放置、下蛋”，及物。",
              "note": "lie down；lay the book on the desk"
            },
            {
              "text": "sit / seat",
              "explains": "sit 是“坐”，不及物；seat 主要作名词“座位”，作动词表示“使就座”。",
              "note": "sit by the window；seat yourself"
            },
            {
              "text": "fall / fell",
              "explains": "fall 是动词“落下、跌倒”；fell 是 fall 的过去式，也作动词“砍伐”。",
              "note": "fall asleep；fell a tree"
            }
          ]
        },
        {
          "name": "数量与花费",
          "order": 4,
          "key": {
            "type": "text",
            "value": "数量与花费",
            "description": "可数不可数及主语差别"
          },
          "language": "en",
          "note": "数量和花费词要看后面接可数还是不可数名词，以及主语是人还是物；不要按中文直译。",
          "words": [
            {
              "text": "spend / cost",
              "explains": "spend 的主语通常是人，可接时间或金钱；cost 的主语通常是物，表示“花费”。",
              "note": "spend an hour；it costs ten yuan"
            },
            {
              "text": "amount / number",
              "explains": "amount 多接不可数名词“数量”；number 多接可数名词复数“数目”。",
              "note": "a large amount of water；a number of books"
            },
            {
              "text": "much / many",
              "explains": "much 多接不可数名词；many 多接可数名词复数。",
              "note": "too much noise；many friends"
            },
            {
              "text": "few / little",
              "explains": "few 多接可数名词，little 多接不可数名词，二者都表“很少”。",
              "note": "few people；little time"
            }
          ]
        },
        {
          "name": "近义形容词",
          "order": 5,
          "key": {
            "type": "text",
            "value": "近义形容词",
            "description": "大小、高低与年龄的差别"
          },
          "language": "en",
          "note": "近义形容词要看修饰对象和固定搭配：大小看尺寸或程度，高低看是否竖直，old 与 elderly 的语气也要区分。",
          "words": [
            {
              "text": "big / large",
              "explains": "big 更口语，可指尺寸大或重要性；large 偏中性、正式，多指体积或数量大。",
              "note": "a big house；a large number"
            },
            {
              "text": "small / little",
              "explains": "small 多指尺寸或数量小；little 还可带感情色彩或表示“年幼的”。",
              "note": "a small room；a little girl"
            },
            {
              "text": "tall / high",
              "explains": "tall 多形容人、树木或建筑的高度；high 多形容位置、价格或程度高。",
              "note": "a tall boy；a high price"
            },
            {
              "text": "old / elderly",
              "explains": "old 泛指“年老的”；elderly 更委婉礼貌，多用来形容人。",
              "note": "an old friend；an elderly neighbor"
            }
          ]
        }
      ]
    }
  ]
}

export default pack
