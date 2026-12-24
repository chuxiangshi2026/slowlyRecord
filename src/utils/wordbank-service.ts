  /**
 * 本地离线词库服务
 * 直接从本地 wordbanks 目录加载各类考试核心词汇
 */

import type { Word } from '@/types/words';
import type { LanguageCode } from './language';
import { PREFIXES_DATA, SUFFIXES_DATA, ROOTS_DATA, LETTER_COMBOS_DATA } from './affix-data';
import {inferItemType} from '@/utils/text-utils';
import { isStoreBundledWordbank, isRemoteWordbank, isBundledWordbank, getWordbankDelivery, hasPublishedRemoteWordbank, STORE_REMOTE_ENABLED } from '@/constants/wordbank-delivery';
import { downloadRemoteWordbank, getRemoteCatalogItem } from './remote-content-loader';

// 词库类型定义
export type WordBankType =
  | 'zhongkao'  // 中考词汇
  | 'gaokao'    // 高考词汇
  | 'cet4'      // 英语四级
  | 'cet6'      // 英语六级
  | 'kaogong'   // 考公英语
  | 'kaoyan'    // 考研英语
  | 'ielts'     // 雅思
  | 'toefl'     // 托福
  | 'ielts-topics'   // 雅思话题分类词
  | 'toefl-academic' // 托福学科学术词
  | 'gre'       // GRE
  | 'gmat'      // GMAT
  | 'bec'       // 商务英语
  | 'level4'    // 专业四级
  | 'level8'    // 专业八级
  | 'zsb'       // 专升本
  | 'sat'       // SAT
  | 'roots'     // 词根词缀
  | 'phrasal-verbs'  // 短语动词
  | 'collocations'   // 固定搭配
  | 'idioms'         // 习语
  | 'common-phrases' // 常用短语短句
  | 'oral-basic'       // 口语入门
  | 'oral-intermediate' // 口语进阶
  | 'oral-advanced'    // 口语高阶
  | 'spoken-reactions-1' // 口语反应·第1辑（预生成连读音频）
  | 'spoken-reductions-1' // 口语缩读·第1辑（预生成连读音频）
  | 'spoken-reductions-2' // 口语缩读·第2辑（预生成连读音频）
  | 'spoken-elision-1'   // 口语略读·第1辑（预生成连读音频）
  | 'spoken-liaison-1'   // 口语连读·第1辑（预生成连读音频）
  | 'spoken-reactions-2' // 口语反应·第2辑（预生成连读音频）
  | 'tech-vocab'       // 程序员常用单词
  | 'dev-phrases'      // 程序员场景短句
  | 'dev-status'       // 开发状态短句
  | 'dev-debugging'    // 程序员排 bug 与性能问题
  | 'dev-reading'      // 程序员看文档/浏览技术站点
  | 'dev-discussion'   // 程序员技术讨论/方案权衡
  | 'sentence-patterns' // 英语典型句式与场景句型
  | 'shopping'         // 日常购物
  | 'transport'        // 日常交通出行
  | 'dining'           // 日常吃饭点餐
  | 'jlpt-n5'        // 日语 JLPT N5
  | 'jlpt-n4'        // 日语 JLPT N4
  | 'jlpt-n3'        // 日语 JLPT N3
  | 'ru-a1'          // 俄语 CEFR A1
  | 'ru-a2'          // 俄语 CEFR A2
  | 'es-a1'          // 西班牙语 CEFR A1
  | 'es-a2'          // 西班牙语 CEFR A2
  | 'fr-a1'          // 法语 CEFR A1
  | 'fr-a2'          // 法语 CEFR A2
  | 'ja-common-phrases' // 日语常用短语短句
  | 'ja-collocations'   // 日语固定搭配
  | 'ja-sentences'      // 日语常用句子
  | 'ru-common-phrases' // 俄语常用短语短句
  | 'ru-collocations'   // 俄语固定搭配
  | 'ru-sentences'      // 俄语常用句子
  | 'es-common-phrases' // 西语常用短语短句
  | 'es-collocations'   // 西语固定搭配
  | 'es-sentences'      // 西语常用句子
  | 'fr-common-phrases' // 法语常用短语短句
  | 'fr-collocations'   // 法语固定搭配
  | 'fr-sentences'      // 法语常用句子
  | 'travel-scenarios'   // 旅行与出行场景句（L0）
  | 'medical-scenarios' // 日常就医场景句（L0）
  | 'workplace-communication' // 职场沟通场景句（L0）
  | 'emergency-help'    // 应急求助场景句（L0，非商店本地）
  | 'rental-daily'      // 租房日常场景句（L1 远程）
  | 'campus-study'     // 校园学习场景句（L1 远程）
  | 'phrasal-verbs-plus' | 'collocations-plus' | 'idioms-plus' | 'common-phrases-plus'
  | 'shopping-plus' | 'transport-plus' | 'dining-plus'
  | 'ielts-topics-plus' | 'toefl-academic-plus'
  | 'jlpt-n2' | 'es-b1' | 'ru-b1' | 'fr-b1'
  | 'en-cefr-a1' | 'en-cefr-a2' | 'en-cefr-b1'
  | 'kaogong-plus' | 'zsb-plus'
  | 'banking-payment' | 'social-smalltalk'
  | 'es-common-phrases-plus' | 'es-collocations-plus' | 'es-sentences-plus'
  | 'fr-common-phrases-plus' | 'fr-collocations-plus' | 'fr-sentences-plus'
  | 'ja-common-phrases-plus' | 'ja-collocations-plus' | 'ja-sentences-plus'
  | 'ru-common-phrases-plus' | 'ru-collocations-plus' | 'ru-sentences-plus'; // L1 远程扩充/新增词库

// 词库信息配置
export interface WordBankInfo {
  id: WordBankType;
  name: string;
  description: string;
  wordCount: number;
  /** 词库语言（用于导入时按语言筛选） */
  language: LanguageCode;
  icon?: string;
  /** 是否带预生成口语连读音频（speech-audio/<id>/ 下按文本哈希命名） */
  speechAudio?: boolean;
}

// 本地词库文件路径（相对于public目录）
// 使用相对路径以适配 base: './' 配置
const LOCAL_WORDBANK_PATH = import.meta.env.BASE_URL + 'wordbanks/';

// 加载策略配置
export interface LoadStrategy {
  priority: 'local' | 'online';   // 加载策略
  useCache: boolean;              // 是否使用缓存
  timeout: number;                // 超时时间(ms)
  /** 词库变体：'examples' = 带例句版（远程 CDN），缺省 = 本地标准版 */
  variant?: 'examples';
}

// 默认加载策略：仅使用本地词库
export const DEFAULT_STRATEGY: LoadStrategy = {
  priority: 'local',
  useCache: true,
  timeout: 5000,
};

/**
 * 支持远程「带例句版」的词库（大词库不随包附带例句，按需从 CDN 加载）。
 * 本地文件仍是标准版（无例句），只有显式指定 variant:'examples' 时才走远程。
 * 商店包关闭远程兜底，商店用户只能用本地标准版（审核合规）。
 */
export const EXAMPLES_VARIANT_BANKS: ReadonlySet<WordBankType> = new Set<WordBankType>([
  'level8', 'toefl', 'gre', 'sat', 'kaoyan', 'ielts',
]);

// 词库信息列表（从本地 wordbanks 目录加载）
// 商店版只打包基础词库（考试词汇、多语言分级、核心短语）；
// 影视/口语/程序等扩展库涉及第三方内容版权与体积风险，仅在其他端保留
const IS_STORE_PACKAGE = __PLATFORM__ === 'utools' && __STORE_BUILD__

const STORE_BASE_WORDBANKS: WordBankInfo[] = [
  { id: 'zhongkao', name: '中考词汇', description: '1780 词 · 中考常见词表', wordCount: 1780, language: 'en' },
  { id: 'gaokao', name: '高考词汇', description: '3746 词 · 高中常见词表', wordCount: 3746, language: 'en' },
  { id: 'cet4', name: '四级词汇', description: '大学英语四级核心词汇', wordCount: 3739, language: 'en' },
  { id: 'cet6', name: '六级词汇', description: '大学英语六级核心词汇', wordCount: 2078, language: 'en' },
  { id: 'bec', name: '商务英语', description: '商务英语考试核心词汇', wordCount: 2825, language: 'en' },
  { id: 'gmat', name: 'GMAT词汇', description: 'GMAT考试核心词汇', wordCount: 3254, language: 'en' },
  { id: 'gre', name: 'GRE词汇', description: 'GRE考试核心词汇', wordCount: 7199, language: 'en' },
  { id: 'ielts', name: '雅思词汇', description: '雅思考试核心词汇', wordCount: 3427, language: 'en' },
  { id: 'kaogong', name: '考公词汇', description: '公务员考试英语词汇', wordCount: 313, language: 'en' },
  { id: 'kaoyan', name: '考研词汇', description: '研究生入学考试核心词汇', wordCount: 4533, language: 'en' },
  { id: 'level4', name: '专业四级', description: '英语专业四级核心词汇', wordCount: 4025, language: 'en' },
  { id: 'level8', name: '专业八级', description: '英语专业八级核心词汇', wordCount: 12197, language: 'en' },
  { id: 'sat', name: 'SAT词汇', description: 'SAT考试核心词汇', wordCount: 4423, language: 'en' },
  { id: 'toefl', name: '托福词汇', description: '托福考试核心词汇', wordCount: 9213, language: 'en' },
  { id: 'ielts-topics', name: '雅思话题词汇', description: '雅思写作与口语十大话题高频词（教育/科技/环境/城市/健康/经济/文化/媒体/旅游/社会）', wordCount: 300, language: 'en' },
  { id: 'toefl-academic', name: '托福学术词汇', description: '托福听力与阅读十大学科场景词（生物/地质/天文/考古/心理/经济/化学/物理/历史/艺术）', wordCount: 300, language: 'en' },
  { id: 'zsb', name: '专升本词汇', description: '专升本英语考试核心词汇', wordCount: 297, language: 'en' },
  { id: 'roots', name: '词根词缀', description: '英语常见词根、前缀、后缀与字母组合', wordCount: 576, language: 'en' },
  { id: 'phrasal-verbs', name: '短语动词', description: '英语常用短语动词', wordCount: 317, language: 'en' },
  { id: 'collocations', name: '固定搭配', description: '英语常用固定搭配、句型与表达式', wordCount: 277, language: 'en' },
  { id: 'idioms', name: '习语', description: '英语常用习语', wordCount: 249, language: 'en' },
  { id: 'common-phrases', name: '常用短语短句', description: '日常口语短句、场景实用句与写作表达', wordCount: 307, language: 'en' },
  { id: 'sentence-patterns', name: '典型句式与场景句型', description: '日常生活、旅行、购物、就医、职场等场景的高频句式，附中文翻译与句型说明', wordCount: 264, language: 'en' },
  { id: 'jlpt-n5', name: 'JLPT N5', description: '日本语能力测试 N5 级核心词汇（日语）', wordCount: 700, language: 'ja' },
  { id: 'jlpt-n4', name: 'JLPT N4', description: '日本语能力测试 N4 级核心词汇（日语）', wordCount: 1169, language: 'ja' },
  { id: 'jlpt-n3', name: 'JLPT N3', description: '日本语能力测试 N3 级核心词汇（日语）', wordCount: 1441, language: 'ja' },
  { id: 'ru-a1', name: '俄语 A1', description: '俄语 CEFR A1 级核心词汇（俄语）', wordCount: 471, language: 'ru' },
  { id: 'ru-a2', name: '俄语 A2', description: '俄语 CEFR A2 级核心词汇（俄语）', wordCount: 303, language: 'ru' },
  { id: 'es-a1', name: '西语 A1', description: '西班牙语 CEFR A1 级核心词汇（西班牙语）', wordCount: 391, language: 'es' },
  { id: 'es-a2', name: '西语 A2', description: '西班牙语 CEFR A2 级核心词汇（西班牙语）', wordCount: 749, language: 'es' },
  { id: 'fr-a1', name: '法语 A1', description: '法语 CEFR A1 级核心词汇（法语）', wordCount: 514, language: 'fr' },
  { id: 'fr-a2', name: '法语 A2', description: '法语 CEFR A2 级核心词汇（法语）', wordCount: 799, language: 'fr' },
];

export const EXTENDED_WORDBANKS: WordBankInfo[] = [
  { id: 'oral-basic', name: '口语入门', description: '零基础也能上口的高频日常口语短句', wordCount: 100, language: 'en' },
  { id: 'oral-intermediate', name: '口语进阶', description: '完整对话与观点表达的日常口语短句', wordCount: 98, language: 'en' },
  { id: 'oral-advanced', name: '口语高阶', description: '地道习语与深度讨论的高阶口语短句', wordCount: 105, language: 'en' },
  { id: 'spoken-reactions-1', name: '口语反应·第1辑', description: '高频美语短反应 500 条（预生成连读音频，听练专用）', wordCount: 500, language: 'en', speechAudio: true },
  { id: 'spoken-reductions-1', name: '口语缩读·第1辑', description: '真实美语缩读/弱读短句 500 条（gonna/wanna/didja 等，预生成连读音频）', wordCount: 500, language: 'en', speechAudio: true },
  { id: 'spoken-reductions-2', name: '口语缩读·第2辑', description: '更多真实美语缩读/弱读短句 500 条（must\'ve/y\'know/finna 等，预生成连读音频）', wordCount: 500, language: 'en', speechAudio: true },
  { id: 'spoken-elision-1', name: '口语略读·第1辑', description: '真实美语略读/省音短句 500 条（walkin\'/\'cause/\'em 等，预生成连读音频）', wordCount: 500, language: 'en', speechAudio: true },
  { id: 'spoken-liaison-1', name: '口语连读·第1辑', description: '美语连读规则短句 500 条（辅元连读/滑音/闪音/失去爆破等，预生成连读音频）', wordCount: 500, language: 'en', speechAudio: true },
  { id: 'spoken-reactions-2', name: '口语反应·第2辑', description: '更多高频美语短反应 500 条（赞同/惊讶/推脱/吐槽等场景，预生成连读音频）', wordCount: 500, language: 'en', speechAudio: true },
  { id: 'tech-vocab', name: '程序员常用单词', description: '覆盖编码、调试、测试、部署、协作、线上运维等高频技术词', wordCount: 585, language: 'en' },
  { id: 'dev-phrases', name: '程序员场景短句', description: '站会、PR 评审、沟通协作等真实工作场景常用英文短句', wordCount: 190, language: 'en' },
  { id: 'dev-status', name: '开发状态短句', description: 'CI、测试、构建、发布等开发状态常用英文表述', wordCount: 118, language: 'en' },
  { id: 'dev-debugging', name: '排 bug 与性能', description: '排查 bug、定位性能瓶颈、线上问题复盘的常用英文表达', wordCount: 193, language: 'en' },
  { id: 'dev-reading', name: '看文档与查资料', description: '读 README、看 API 文档、逛 Stack Overflow 与 GitHub 的常用短句', wordCount: 164, language: 'en' },
  { id: 'dev-discussion', name: '技术讨论与方案权衡', description: '提问求助、描述问题、方案取舍、代码评审、架构讨论与线上复盘的常用英文表达', wordCount: 119, language: 'en' },
  { id: 'shopping', name: '日常购物', description: '结账、退换货、优惠券、快递与售后等购物场景常用英文短句', wordCount: 86, language: 'en' },
  { id: 'transport', name: '日常交通出行', description: '地铁公交、打车、坐飞机、读路牌等出行场景常用英文短句', wordCount: 105, language: 'en' },
  { id: 'dining', name: '日常吃饭点餐', description: '堂食点单、打包外带、过敏说明、结账等就餐场景常用英文短句', wordCount: 97, language: 'en' },
  { id: 'ja-common-phrases', name: '日语常用短语', description: '日语日常高频短语、寒暄与生活场景表达（日语）', wordCount: 157, language: 'ja' },
  { id: 'ja-collocations', name: '日语固定搭配', description: '日语常用句型、语法搭配与惯用表达（日语）', wordCount: 142, language: 'ja' },
  { id: 'ja-sentences', name: '日语常用句子', description: '日语日常、旅行、就医、职场等场景实用句子（日语）', wordCount: 167, language: 'ja' },
  { id: 'ru-common-phrases', name: '俄语常用短语', description: '俄语日常高频短语、寒暄与生活场景表达（俄语）', wordCount: 204, language: 'ru' },
  { id: 'ru-collocations', name: '俄语固定搭配', description: '俄语常用动词短语、语法搭配与连接表达（俄语）', wordCount: 179, language: 'ru' },
  { id: 'ru-sentences', name: '俄语常用句子', description: '俄语日常、旅行、就医、职场等场景实用句子（俄语）', wordCount: 135, language: 'ru' },
  { id: 'es-common-phrases', name: '西语常用短语', description: '西班牙语日常高频短语、寒暄与生活场景表达（西班牙语）', wordCount: 220, language: 'es' },
  { id: 'es-collocations', name: '西语固定搭配', description: '西班牙语常用动词短语、语法搭配与连接表达（西班牙语）', wordCount: 149, language: 'es' },
  { id: 'es-sentences', name: '西语常用句子', description: '西班牙语日常、旅行、就医、职场等场景实用句子（西班牙语）', wordCount: 136, language: 'es' },
  { id: 'fr-common-phrases', name: '法语常用短语', description: '法语日常高频短语、寒暄与生活场景表达（法语）', wordCount: 213, language: 'fr' },
  { id: 'fr-collocations', name: '法语固定搭配', description: '法语常用动词短语、语法搭配与连接表达（法语）', wordCount: 166, language: 'fr' },
  { id: 'fr-sentences', name: '法语常用句子', description: '法语日常、旅行、就医、职场等场景实用句子（法语）', wordCount: 135, language: 'fr' },
  { id: 'travel-scenarios', name: '旅行与出行场景', description: '机场值机、酒店入住、问路购票与景点沟通等旅行场景常用英文句子，附中文翻译', wordCount: 125, language: 'en' },
  { id: 'medical-scenarios', name: '日常就医场景', description: '问诊挂号、描述症状与取药等日常就医英语表达参考，不构成医疗建议', wordCount: 117, language: 'en' },
  { id: 'workplace-communication', name: '职场沟通场景', description: '会议讨论、邮件往来与汇报协调等职场沟通常用英文句子，附中文翻译', wordCount: 118, language: 'en' },
  { id: 'emergency-help', name: '应急求助场景', description: '报警、失物求助、紧急送医与突发状况等应急场景常用英文句子，附中文翻译', wordCount: 98, language: 'en' },
  { id: 'rental-daily', name: '租房日常场景', description: '看房咨询、租约沟通、押金水电与维修报修等租房场景常用英文句子（200 句）（在线按需）', wordCount: 200, language: 'en' },
  { id: 'campus-study', name: '校园学习场景', description: '选课注册、课堂交流、作业考试与图书馆学习等校园场景常用英文句子（200 句）（在线按需）', wordCount: 200, language: 'en' },
  { id: 'banking-payment', name: '银行与支付场景', description: '开户、存取款、转账汇款、刷卡与移动支付等银行支付场景常用英文句子（200 句）（在线按需）', wordCount: 200, language: 'en' },
  { id: 'social-smalltalk', name: '日常社交寒暄', description: '问候、介绍、闲聊、邀约与致谢等日常社交场景常用英文句子（200 句）（在线按需）', wordCount: 200, language: 'en' },  { id: 'phrasal-verbs-plus', name: '短语动词·扩充版', description: '短语动词 L1 远程扩充版（600 条，底本 317 条 + 新写 283 条）（在线按需）', wordCount: 600, language: 'en' },
  { id: 'collocations-plus', name: '固定搭配·扩充版', description: '固定搭配 L1 远程扩充版（500 条，底本 277 条 + 新写 223 条）（在线按需）', wordCount: 500, language: 'en' },
  { id: 'idioms-plus', name: '习语·扩充版', description: '习语 L1 远程扩充版（450 条，底本 249 条 + 新写 201 条）（在线按需）', wordCount: 450, language: 'en' },
  { id: 'common-phrases-plus', name: '常用短语短句·扩充版', description: '常用短语短句 L1 远程扩充版（500 条，底本 307 条 + 新写 193 条）（在线按需）', wordCount: 500, language: 'en' },
  { id: 'shopping-plus', name: '日常购物·扩充版', description: '购物场景短句 L1 远程扩充版（200 条，底本 86 条 + 新写 114 条）（在线按需）', wordCount: 200, language: 'en' },
  { id: 'transport-plus', name: '日常交通出行·扩充版', description: '交通出行场景短句 L1 远程扩充版（200 条，底本 105 条 + 新写 95 条）（在线按需）', wordCount: 200, language: 'en' },
  { id: 'dining-plus', name: '日常吃饭点餐·扩充版', description: '就餐场景短句 L1 远程扩充版（200 条，底本 97 条 + 新写 103 条）（在线按需）', wordCount: 200, language: 'en' },
  { id: 'ielts-topics-plus', name: '雅思话题词汇·扩充版', description: '雅思写作与口语话题词 L1 远程扩充版（600 条，底本 300 条 + 新写 300 条）（在线按需）', wordCount: 600, language: 'en' },
  { id: 'toefl-academic-plus', name: '托福学术词汇·扩充版', description: '托福学术与学科场景词 L1 远程扩充版（600 条，底本 300 条 + 新写 300 条）（在线按需）', wordCount: 600, language: 'en' },
  { id: 'jlpt-n2', name: 'JLPT N2', description: '日本语能力测试 N2 级自编核心词汇（日语，非官方指定词表）（在线按需）', wordCount: 2552, language: 'ja' },
  { id: 'es-b1', name: '西语 B1', description: '西班牙语 B1 自编核心词汇（西班牙语，非官方指定词表）（在线按需）', wordCount: 882, language: 'es' },
  { id: 'ru-b1', name: '俄语 B1', description: '俄语 B1 自编核心词汇（俄语，非官方指定词表）（在线按需）', wordCount: 895, language: 'ru' },
  { id: 'fr-b1', name: '法语 B1', description: '法语 B1 自编核心词汇（法语，非官方指定词表）（在线按需）', wordCount: 823, language: 'fr' },
  { id: 'en-cefr-a1', name: '英语 A1（入门）', description: '英语 CEFR A1 自编入门词表（非官方指定词表，前 200 词带例句）（在线按需）', wordCount: 944, language: 'en' },
  { id: 'en-cefr-a2', name: '英语 A2（基础）', description: '英语 CEFR A2 自编核心词表（非官方指定词表，含例句）（在线按需）', wordCount: 1153, language: 'en' },
  { id: 'en-cefr-b1', name: '英语 B1（进阶）', description: '英语 CEFR B1 自编核心词表（非官方指定词表，前 200 词带例句）（在线按需）', wordCount: 1300, language: 'en' },
  { id: 'kaogong-plus', name: '考公词汇·进阶卷', description: '考公英语进阶词汇 L1 远程版（900 条，底本 313 条 + 新写 587 条）（在线按需）', wordCount: 900, language: 'en' },
  { id: 'zsb-plus', name: '专升本词汇·进阶卷', description: '专升本英语进阶词汇 L1 远程版（900 条，底本 297 条 + 新写 603 条）（在线按需）', wordCount: 900, language: 'en' },
  { id: 'es-common-phrases-plus', name: '西语常用短语·扩充版', description: '西班牙语常用短语 L1 远程扩充版（260 条，底本 220 条 + 新写 40 条）（在线按需）', wordCount: 260, language: 'es' },
  { id: 'es-collocations-plus', name: '西语固定搭配·扩充版', description: '西班牙语固定搭配 L1 远程扩充版（260 条，底本 149 条 + 新写 111 条）（在线按需）', wordCount: 260, language: 'es' },
  { id: 'es-sentences-plus', name: '西语常用句子·扩充版', description: '西班牙语常用句子 L1 远程扩充版（260 条，底本 136 条 + 新写 124 条）（在线按需）', wordCount: 260, language: 'es' },
  { id: 'fr-common-phrases-plus', name: '法语常用短语·扩充版', description: '法语常用短语 L1 远程扩充版（260 条，底本 213 条 + 新写 47 条）（在线按需）', wordCount: 260, language: 'fr' },
  { id: 'fr-collocations-plus', name: '法语固定搭配·扩充版', description: '法语固定搭配 L1 远程扩充版（260 条，底本 166 条 + 新写 94 条）（在线按需）', wordCount: 260, language: 'fr' },
  { id: 'fr-sentences-plus', name: '法语常用句子·扩充版', description: '法语常用句子 L1 远程扩充版（260 条，底本 135 条 + 新写 125 条）（在线按需）', wordCount: 260, language: 'fr' },
  { id: 'ja-common-phrases-plus', name: '日语常用短语·扩充版', description: '日语常用短语 L1 远程扩充版（260 条，底本 157 条 + 新写 103 条）（在线按需）', wordCount: 260, language: 'ja' },
  { id: 'ja-collocations-plus', name: '日语固定搭配·扩充版', description: '日语固定搭配 L1 远程扩充版（260 条，底本 142 条 + 新写 118 条）（在线按需）', wordCount: 260, language: 'ja' },
  { id: 'ja-sentences-plus', name: '日语常用句子·扩充版', description: '日语常用句子 L1 远程扩充版（260 条，底本 167 条 + 新写 93 条）（在线按需）', wordCount: 260, language: 'ja' },
  { id: 'ru-common-phrases-plus', name: '俄语常用短语·扩充版', description: '俄语常用短语 L1 远程扩充版（260 条，底本 204 条 + 新写 56 条）（在线按需）', wordCount: 260, language: 'ru' },
  { id: 'ru-collocations-plus', name: '俄语固定搭配·扩充版', description: '俄语固定搭配 L1 远程扩充版（260 条，底本 179 条 + 新写 81 条）（在线按需）', wordCount: 260, language: 'ru' },
  { id: 'ru-sentences-plus', name: '俄语常用句子·扩充版', description: '俄语常用句子 L1 远程扩充版（260 条，底本 135 条 + 新写 125 条）（在线按需）', wordCount: 260, language: 'ru' },
];

// 展示目录统一按 wordbank-delivery.json 过滤：
// 非商店只展示 bundled:true 本地可离线导入或远程目录已发布的 L1；商店展示 storeBundled 项并在
// storeRemoteEnabled 时追加已放行且目录已发布的 L1 项（未发布 L1 不显示为点了必报错的坏卡片）。
// 本地层裁剪由构建脚本按同一配置对 dist/wordbanks 执行，绝不删 public/ 源文件。
const ALL_WORDBANKS: WordBankInfo[] = [...STORE_BASE_WORDBANKS, ...EXTENDED_WORDBANKS]
function isVisibleWordbank(wb: WordBankInfo): boolean {
  if (!IS_STORE_PACKAGE) {
    return isBundledWordbank(wb.id, false) || hasPublishedRemoteWordbank(wb.id)
  }
  return isStoreBundledWordbank(wb.id)
    || (STORE_REMOTE_ENABLED && isRemoteWordbank(wb.id, true) && hasPublishedRemoteWordbank(wb.id))
}
export const WORDBANK_LIST: WordBankInfo[] = ALL_WORDBANKS.filter(isVisibleWordbank)
/** 仅 uTools 商店包做内容裁剪；Web/Electron/移动端保持完整词库 */


// 远程词库 CDN（完整词库不进 public/，超大体量词库走远程按需下载；
// key 为词库类型，值为 JSON 地址，返回格式与本地词库 JSON 相同）
// 约定：本地文件缺失或条目数低于 REMOTE_MIN_SIZE 时尝试远程
// 远程词库基址：jsdelivr 镜像主仓库（与移动端 remote-wordbank 同一机制，国内有加速节点），
// 固定到 commit sha 而非分支名（商店审核要求运行时远端内容不可变）；新增远程词库时同步更新此 sha
const REMOTE_WORDBANK_BASE = 'https://cdn.jsdelivr.net/gh/chuxiangshi2026/slowlyRecord@211ee3fb09948ad3536fc954e86d966856f07279/public/wordbanks';

// 允许走远程兜底加载的类型（本地 JSON 也在 public/ 中，仅当本地缺失时才发远程请求；
// 控制请求面，避免对每个缺失词库都盲目打 CDN）
const REMOTE_ENABLED_TYPES = new Set<WordBankType>([
  'jlpt-n3', 'jlpt-n4', 'jlpt-n5', 'ru-a1', 'ru-a2', 'es-a1', 'es-a2', 'fr-a1', 'fr-a2',
  'ja-common-phrases', 'ja-collocations', 'ja-sentences',
  'ru-common-phrases', 'ru-collocations', 'ru-sentences',
  'es-common-phrases', 'es-collocations', 'es-sentences',
  'fr-common-phrases', 'fr-collocations', 'fr-sentences',
]);

// 缓存管理
const CACHE_KEY_PREFIX = 'wordbank_cache_v3_';  // 更新版本号使旧缓存失效（v3：词库新增词频字段）
const CACHE_EXPIRY = 7 * 24 * 60 * 60 * 1000; // 7天过期
const MIN_WORDBANK_SIZE = 20; // 最小有效词库大小，小于此值认为缓存无效

/** 缓存 key：变体版加后缀隔离，避免与标准版互相污染 */
function cacheKeyOf(type: WordBankType, variant?: 'examples'): string {
  return CACHE_KEY_PREFIX + type + (variant === 'examples' ? '_examples' : '');
}

interface CacheData {
  timestamp: number;
  words: Word[];
}

/**
 * 从缓存获取词库
 */
function getFromCache(type: WordBankType, variant?: 'examples'): Word[] | null {
  try {
    const cacheKey = cacheKeyOf(type, variant);
    const cached = localStorage.getItem(cacheKey);
    if (!cached) return null;

    const data: CacheData = JSON.parse(cached);
    const now = Date.now();

    // 检查是否过期
    if (now - data.timestamp > CACHE_EXPIRY) {
      console.log(`[WordBank] 缓存已过期: ${type}`);
      localStorage.removeItem(cacheKey);
      return null;
    }

    // 检查缓存数据是否有效（避免使用备用词库的缓存）
    if (!data.words || data.words.length < MIN_WORDBANK_SIZE) {
      console.log(`[WordBank] 缓存数据无效（单词数: ${data.words?.length || 0}），重新加载: ${type}`);
      localStorage.removeItem(cacheKey);
      return null;
    }

    return data.words;
  } catch (error) {
    console.warn(`[WordBank] 读取缓存失败: ${type}`, error);
    return null;
  }
}

/**
 * 保存到缓存
 */
function saveToCache(type: WordBankType, words: Word[], variant?: 'examples'): void {
  try {
    const cacheKey = cacheKeyOf(type, variant);
    const data: CacheData = {
      timestamp: Date.now(),
      words,
    };
    localStorage.setItem(cacheKey, JSON.stringify(data));
  } catch (e) {
    console.warn('缓存词库失败:', e);
  }
}

/**
 * 获取词库文件名
 */
function getWordBankFileName(type: WordBankType): string {
  return `${type}.json`;
}

/**
 * 加载本地词库
 */
async function loadLocalWordBank(type: WordBankType): Promise<Word[] | null> {
  try {
    const fileName = getWordBankFileName(type);
    const localUrl = `${LOCAL_WORDBANK_PATH}${fileName}`;
    console.log(`[WordBank] 加载本地词库: ${type} from ${localUrl}`);

    const response = await fetch(localUrl, {
      method: 'GET',
      headers: {
        'Accept': 'application/json',
      },
    });

    if (response.ok) {
      const data = await response.json();
      console.log(`[WordBank] 获取到原始数据，条目数:`, Array.isArray(data) ? data.length : (data.words?.length || '未知'));
      const words = normalizeWords(data.words || data);
      console.log(`[WordBank] 成功加载 ${words.length} 个单词`);
      return words;
    } else {
      console.warn(`[WordBank] 请求失败: ${response.status} ${response.statusText}`);
    }
    return null;
  } catch (error) {
    console.warn(`[WordBank] 本地词库加载失败: ${type}`, error);
    return null;
  }
}

/**
 * 从远程 CDN 按需加载词库（未注册远程地址的类型直接返回 null）
 */
async function loadRemoteWordBank(type: WordBankType, variant?: 'examples'): Promise<Word[] | null> {
  // 带例句版：大词库按需从 CDN 拉取；标准版：仅白名单内词库兜底
  const isExamples = variant === 'examples';
  if (isExamples ? !EXAMPLES_VARIANT_BANKS.has(type) : !REMOTE_ENABLED_TYPES.has(type)) return null;
  const fileName = isExamples ? `${type}-examples` : type;
  const remoteUrl = `${REMOTE_WORDBANK_BASE}/${fileName}.json`;
  try {
    console.log(`[WordBank] 尝试远程加载词库: ${type}${isExamples ? '(带例句)' : ''} from ${remoteUrl}`);
    const response = await fetch(remoteUrl, { method: 'GET', headers: { 'Accept': 'application/json' } });
    if (!response.ok) {
      console.warn(`[WordBank] 远程词库请求失败: ${response.status} ${response.statusText}`);
      return null;
    }
    const data = await response.json();
    const words = normalizeWords(data.words || data);
    console.log(`[WordBank] 远程词库加载成功: ${type}, 单词数: ${words.length}`);
    return words;
  } catch (error) {
    console.warn(`[WordBank] 远程词库加载失败: ${type}`, error);
    return null;
  }
}

/**
 * 从 affix-data.ts 加载词根词缀数据并转换为 Word 格式
 * 不依赖 JSON 文件，直接从 TS 数据源读取（单一数据源原则）
 */
function loadRootsFromAffixData(): Word[] {
  const allAffixes = [
    ...PREFIXES_DATA.map(a => ({ ...a, category: '前缀' })),
    ...SUFFIXES_DATA.map(a => ({ ...a, category: '后缀' })),
    ...ROOTS_DATA.map(a => ({ ...a, category: '词根' })),
    ...LETTER_COMBOS_DATA.map(a => ({ ...a, category: '字母组合' })),
  ];

  const categoryCode: Record<string, string> = {
    前缀: 'prefix',
    后缀: 'suffix',
    词根: 'root',
    字母组合: 'combo',
  };
  const now = new Date();
  return allAffixes.map(item => {
    // 构建释义：类别 + 中文释义 + 英文描述
    const parts: string[] = [];
    parts.push(`[${item.category}] ${item.meaning}`);
    if (item.description) {
      parts.push(`(${item.description})`);
    }
    if (item.examples && item.examples.length > 0) {
      parts.push(`例: ${item.examples.slice(0, 4).join(', ')}`);
    }

    return {
      // 内容派生 ID：调整顺序或新增条目时，已导入用户词库的词不会被重新编号
      _id: `affix_${categoryCode[item.category] || 'item'}_${item.text.replace(/[^a-z0-9]+/gi, '_')}`,
      text: item.text,
      phonetic: '',
      explains: parts.join(' '),
      isReview: true,
      ctime: now,
      learnDate: now,
      level: 1 as Word['level'],
      explainedHidden: false,
      remember: false,
    };
  });
}

/** L1 远程词库未发布/未联网时抛出，调用方据此提示「首次使用需联网下载」，不走假兜底词 */
export class RemoteWordbankUnavailableError extends Error {
  readonly code = 'REMOTE_WORDBANK_UNAVAILABLE';
  readonly wordbankId: WordBankType;
  constructor(wordbankId: WordBankType, message?: string) {
    super(message || `词库 ${wordbankId} 需在线按需下载，当前远程目录未发布`);
    this.name = 'RemoteWordbankUnavailableError';
    this.wordbankId = wordbankId;
  }
}

/**
 * 获取词库
 * @param type 词库类型
 * @param strategy 加载策略配置（variant:'examples' 走 CDN 加载带例句版）
 * @returns 单词列表
 */
export async function fetchWordBank(
  type: WordBankType,
  strategy: Partial<LoadStrategy> = {}
): Promise<Word[]> {
  const config = { ...DEFAULT_STRATEGY, ...strategy };
  console.log(`[WordBank] fetchWordBank 开始: type=${type}, strategy=`, config);

  // 词根词缀类型：直接从 TypeScript 数据源生成，数据随代码更新，不读旧缓存
  if (type === 'roots') {
    const words = loadRootsFromAffixData();
    console.log(`[WordBank] 从 affix-data 加载词根词缀: ${words.length} 条`);
    return words;
  }

  // L1 远程按需词库（配置为 bundled:false / storeBundled:false）：
  // 不走本地 fetch、不走 localStorage 缓存、不返回假兜底词；未配置 delivery 的旧类型仍走本地路径
  const deliveryCfg = getWordbankDelivery(type);
  const isL1Remote = Boolean(deliveryCfg) && (IS_STORE_PACKAGE ? !deliveryCfg!.storeBundled : !deliveryCfg!.bundled);
  if (isL1Remote) {
    const item = getRemoteCatalogItem(type);
    const storeBlocked = IS_STORE_PACKAGE && (!STORE_REMOTE_ENABLED || !item?.storeRemoteApproved);
    if (!item || !hasPublishedRemoteWordbank(type) || storeBlocked) {
      throw new RemoteWordbankUnavailableError(type);
    }
    const remote = await downloadRemoteWordbank(item, { forStore: IS_STORE_PACKAGE });
    console.log(`[WordBank] 从远程目录加载 L1 词库: ${type}, 单词数: ${remote.words.length}`);
    return remote.words;
  }

  // 先检查缓存（变体版用独立 key）
  if (config.useCache) {
    const cached = getFromCache(type, config.variant);
    if (cached) {
      console.log(`[WordBank] 使用缓存: ${type}${config.variant ? '/' + config.variant : ''}, 单词数: ${cached.length}`);
      return cached;
    }
  }

  // 带例句版：优先 CDN（本地标准版无例句，不满足需求）。商店包无此入口。
  if (config.variant === 'examples' && !IS_STORE_PACKAGE) {
    const remoteWords = await loadRemoteWordBank(type, config.variant);
    if (remoteWords && remoteWords.length > 0) {
      if (config.useCache) {
        saveToCache(type, remoteWords, config.variant);
      }
      console.log(`[WordBank] 返回带例句词库: ${type}, 单词数: ${remoteWords.length}`);
      return remoteWords;
    }
    // CDN 失败：退回本地标准版（无例句但可用）
    console.warn(`[WordBank] 带例句版加载失败，退回本地标准版: ${type}`);
  }

  // 加载本地词库
  let words = await loadLocalWordBank(type);

  // 本地缺失且属于远程兜底类型时，尝试 CDN 按需下载（标准版）。
  // 商店包关闭该兜底：只使用随包审核过的本地基础词库，避免从 CDN 拉取未随包内容（版权风险）。
  if (!IS_STORE_PACKAGE && config.variant !== 'examples' && (!words || words.length === 0)) {
    const remoteWords = await loadRemoteWordBank(type);
    if (remoteWords && remoteWords.length > 0) {
      if (config.useCache) {
        saveToCache(type, remoteWords);
      }
      return remoteWords;
    }
  }

  if (words && words.length > 0) {
    // 保存到缓存（带例句版回退时用变体 key，避免污染标准版缓存）
    if (config.useCache) {
      saveToCache(type, words, config.variant);
    }
    console.log(`[WordBank] 返回本地词库: ${type}, 单词数: ${words.length}`);
    return words;
  }

  // 如果本地词库不存在，使用备用词库
  console.warn(`[WordBank] 本地词库不可用，使用备用词库: ${type}`);
  return getFallbackWords(type);
}

/**
 * 标准化单词数据格式
 */
function normalizeWords(data: any[]): Word[] {
  if (!Array.isArray(data)) {
    console.warn('[WordBank] 数据格式错误，期望数组但得到:', typeof data);
    return [];
  }

  console.log(`[WordBank] 开始标准化 ${data.length} 个单词数据`);

  const result = data.map((item, index) => ({
    _id: `wordbank_${Date.now()}_${index}`,
    text: item.word || item.text || '',
    phonetic: item.phonetic || item.phoneticSymbol || '',
    explains: Array.isArray(item.explains)
      ? item.explains.join('; ')
      : (item.translation || item.meaning || item.explains || ''),
    itemType: item.itemType || inferItemType(item.word || item.text || ''),
    freq: typeof item.freq === 'number' && item.freq > 0 ? item.freq : undefined,
    // 内置词库例句（自编原创/公有领域口径）：透传供列表展示；旧词库或脏数据无有效例句时保持缺省
    examples: (() => {
      if (!Array.isArray(item.examples)) return undefined
      const valid = item.examples.filter((e: any) => e && typeof e.english === 'string' && typeof e.chinese === 'string')
      return valid.length > 0 ? valid : undefined
    })(),
    isReview: true,  // 新导入的词默认为待复习状态
    ctime: new Date(),
    learnDate: new Date(),
    level: 1 as Word['level'],
    explainedHidden: false,
    remember: false,
  })).filter(w => {
    // 只要有文本内容就保留，不过滤特殊字符
    const hasText = w.text && w.text.trim().length > 0;
    if (!hasText) {
      console.warn('[WordBank] 过滤掉无文本的单词:', w);
    }
    return hasText;
  });

  console.log(`[WordBank] 标准化完成，有效单词数: ${result.length}`);
  return result;
}

/**
 * 获取备用词库（当本地词库获取失败时使用）
 * 包含各词库的核心高频词
 */
function getFallbackWords(type: WordBankType): Word[] {
  // 扩展备用词库，避免文件加载失败时只有10个单词
  const fallbackData: Record<string, Array<{word: string; phonetic?: string; explains: string}>> = {
    cet4: [
      { word: 'abandon', phonetic: '/əˈbændən/', explains: 'v. 放弃；抛弃' },
      { word: 'ability', phonetic: '/əˈbɪləti/', explains: 'n. 能力；才能' },
      { word: 'absence', phonetic: '/ˈæbsəns/', explains: 'n. 缺席；缺乏' },
      { word: 'absolute', phonetic: '/ˈæbsəluːt/', explains: 'adj. 绝对的；完全的' },
      { word: 'absorb', phonetic: '/əbˈzɔːb/', explains: 'v. 吸收；吸引' },
      { word: 'abstract', phonetic: '/ˈæbstrækt/', explains: 'adj. 抽象的；n. 摘要' },
      { word: 'abundant', phonetic: '/əˈbʌndənt/', explains: 'adj. 丰富的；充裕的' },
      { word: 'academic', phonetic: '/ˌækəˈdemɪk/', explains: 'adj. 学术的；学院的' },
      { word: 'academy', phonetic: '/əˈkædəmi/', explains: 'n. 学院；研究院' },
      { word: 'accelerate', phonetic: '/əkˈseləreɪt/', explains: 'v. 加速；促进' },
      { word: 'accent', phonetic: '/ˈæksent/', explains: 'n. 口音；重音' },
      { word: 'accept', phonetic: '/əkˈsept/', explains: 'v. 接受；认可' },
      { word: 'access', phonetic: '/ˈækses/', explains: 'n. 进入；使用权' },
      { word: 'accident', phonetic: '/ˈæksɪdənt/', explains: 'n. 事故；意外' },
      { word: 'accompany', phonetic: '/əˈkʌmpəni/', explains: 'v. 陪伴；伴奏' },
      { word: 'accomplish', phonetic: '/əˈkʌmplɪʃ/', explains: 'v. 完成；实现' },
      { word: 'accord', phonetic: '/əˈkɔːrd/', explains: 'v. 一致；符合' },
      { word: 'account', phonetic: '/əˈkaʊnt/', explains: 'n. 账户；解释' },
      { word: 'accumulate', phonetic: '/əˈkjuːmjəleɪt/', explains: 'v. 积累；积聚' },
      { word: 'accurate', phonetic: '/ˈækjərət/', explains: 'adj. 精确的；准确的' },
      { word: 'accuse', phonetic: '/əˈkjuːz/', explains: 'v. 控告；指责' },
      { word: 'accustomed', phonetic: '/əˈkʌstəmd/', explains: 'adj. 习惯的；通常的' },
      { word: 'ache', phonetic: '/eɪk/', explains: 'v. 疼痛；渴望' },
      { word: 'achieve', phonetic: '/əˈtʃiːv/', explains: 'v. 达到；完成' },
      { word: 'achievement', phonetic: '/əˈtʃiːvmənt/', explains: 'n. 成就；完成' },
      { word: 'acid', phonetic: '/ˈæsɪd/', explains: 'n. 酸；酸性物质' },
      { word: 'acknowledge', phonetic: '/əkˈnɒlɪdʒ/', explains: 'v. 承认；致谢' },
      { word: 'acquaint', phonetic: '/əˈkweɪnt/', explains: 'v. 使熟悉；使了解' },
      { word: 'acquaintance', phonetic: '/əˈkweɪntəns/', explains: 'n. 熟人；了解' },
      { word: 'acquire', phonetic: '/əˈkwaɪər/', explains: 'v. 获得；学到' },
      { word: 'acquisition', phonetic: '/ˌækwɪˈzɪʃn/', explains: 'n. 获得；习得' },
      { word: 'acre', phonetic: '/ˈeɪkər/', explains: 'n. 英亩' },
      { word: 'across', phonetic: '/əˈkrɒs/', explains: 'prep. 横过；在...对面' },
      { word: 'act', phonetic: '/ækt/', explains: 'v. 行动；表演' },
      { word: 'action', phonetic: '/ˈækʃn/', explains: 'n. 行动；行为' },
      { word: 'active', phonetic: '/ˈæktɪv/', explains: 'adj. 积极的；活跃的' },
      { word: 'activity', phonetic: '/ækˈtɪvəti/', explains: 'n. 活动；活跃' },
      { word: 'actor', phonetic: '/ˈæktər/', explains: 'n. 演员' },
      { word: 'actress', phonetic: '/ˈæktrəs/', explains: 'n. 女演员' },
      { word: 'actual', phonetic: '/ˈæktʃuəl/', explains: 'adj. 实际的；真实的' },
      { word: 'actually', phonetic: '/ˈæktʃuəli/', explains: 'adv. 实际上；事实上' },
      { word: 'acute', phonetic: '/əˈkjuːt/', explains: 'adj. 敏锐的；急性的' },
      { word: 'adapt', phonetic: '/əˈdæpt/', explains: 'v. 使适应；改编' },
      { word: 'add', phonetic: '/æd/', explains: 'v. 添加；增加' },
      { word: 'addition', phonetic: '/əˈdɪʃn/', explains: 'n. 添加；加法' },
      { word: 'additional', phonetic: '/əˈdɪʃənl/', explains: 'adj. 额外的；附加的' },
      { word: 'address', phonetic: '/əˈdres/', explains: 'n. 地址；演讲' },
      { word: 'adequate', phonetic: '/ˈædɪkwət/', explains: 'adj. 足够的；适当的' },
      { word: 'adjust', phonetic: '/əˈdʒʌst/', explains: 'v. 调整；调节' },
      { word: 'administration', phonetic: '/ədˌmɪnɪˈstreɪʃn/', explains: 'n. 管理；行政' },
    ],
    cet6: [],
    zsb: [],
    kaogong: [],
    kaoyan: [],
    ielts: [],
    toefl: [],
    gre: [],
    gmat: [],
    bec: [],
    level4: [],
    level8: [],
    sat: [],
    roots: [],
    'phrasal-verbs': [
      { word: 'break down', explains: 'v. 分解；发生故障；崩溃' },
      { word: 'break up', explains: 'v. 分手；解散；打破' },
      { word: 'break out', explains: 'v. 爆发；逃脱' },
      { word: 'bring up', explains: 'v. 抚养；提出' },
      { word: 'call off', explains: 'v. 取消' },
      { word: 'carry out', explains: 'v. 执行；实施；完成' },
      { word: 'come across', explains: 'v. 偶然遇到' },
      { word: 'come up with', explains: 'v. 想出；提出' },
      { word: 'come up', explains: 'v. 出现；发生' },
      { word: 'come about', explains: 'v. 发生；产生' },
      { word: 'cut down', explains: 'v. 砍倒；削减' },
      { word: 'figure out', explains: 'v. 弄清楚；理解' },
      { word: 'fill in', explains: 'v. 填写；填充' },
      { word: 'get along', explains: 'v. 相处；进展' },
      { word: 'get across', explains: 'v. 传达；讲清楚' },
      { word: 'get away with', explains: 'v. 侥幸成功；逃脱惩罚' },
      { word: 'give up', explains: 'v. 放弃；停止' },
      { word: 'go on', explains: 'v. 继续；发生' },
      { word: 'go out', explains: 'v. 出去；外出；熄灭' },
      { word: 'look after', explains: 'v. 照顾；照看' },
      { word: 'look forward to', explains: 'v. 期待；盼望' },
      { word: 'make up', explains: 'v. 编造；组成；化妆' },
      { word: 'pick up', explains: 'v. 捡起；接人；学会' },
      { word: 'put off', explains: 'v. 推迟；使反感' },
      { word: 'put on', explains: 'v. 穿上；上演' },
      { word: 'run out of', explains: 'v. 用完；耗尽' },
      { word: 'set up', explains: 'v. 建立；设置' },
      { word: 'set out', explains: 'v. 出发；开始' },
      { word: 'take off', explains: 'v. 起飞；脱下；请假' },
      { word: 'take over', explains: 'v. 接管；接手' },
      { word: 'turn on', explains: 'v. 打开；开启' },
      { word: 'turn off', explains: 'v. 关闭' },
      { word: 'turn up', explains: 'v. 出现；调大音量' },
      { word: 'turn out', explains: 'v. 结果是；生产' },
      { word: 'work out', explains: 'v. 解决；锻炼' },
      { word: 'fall through', explains: 'v. 失败；落空' },
      { word: 'fall back on', explains: 'v. 依靠；退而求其次' },
      { word: 'hold on', explains: 'v. 坚持；稍等' },
      { word: 'hold up', explains: 'v. 举起；耽搁' },
      { word: 'keep on', explains: 'v. 继续；持续' },
      { word: 'show up', explains: 'v. 出现；露面' },
      { word: 'show off', explains: 'v. 炫耀；卖弄' },
      { word: 'stand out', explains: 'v. 突出；引人注目' },
      { word: 'turn down', explains: 'v. 拒绝；调小音量' },
    ],
    collocations: [
      { word: 'according to', explains: '根据；按照' },
      { word: 'as a result', explains: '因此；结果' },
      { word: 'as long as', explains: '只要；长达' },
      { word: 'as soon as', explains: '一…就…' },
      { word: 'as well as', explains: '和…一样；也' },
      { word: 'because of', explains: '因为；由于' },
      { word: 'be supposed to', explains: '应该；理应' },
      { word: 'be used to', explains: '习惯于' },
      { word: 'be able to', explains: '能够；有能力' },
      { word: 'be likely to', explains: '很可能' },
      { word: 'be willing to', explains: '愿意；乐意' },
      { word: 'by the way', explains: '顺便说一下' },
      { word: "can't help doing", explains: '忍不住做' },
      { word: 'due to', explains: '由于；因为' },
      { word: 'had better do', explains: '最好做…' },
      { word: 'have difficulty doing', explains: '做…有困难' },
      { word: 'in addition', explains: '此外' },
      { word: 'in case', explains: '以防；万一' },
      { word: 'in fact', explains: '事实上' },
      { word: 'in front of', explains: '在…前面' },
      { word: 'in order to', explains: '为了' },
      { word: 'in spite of', explains: '尽管；虽然' },
      { word: 'in terms of', explains: '就…而言' },
      { word: 'in the long run', explains: '从长远来看' },
      { word: 'instead of', explains: '代替；而不是' },
      { word: 'it is worth doing', explains: '值得做…' },
      { word: 'lead to', explains: '导致；通向' },
      { word: 'make sb do', explains: '让某人做…' },
      { word: 'rather than', explains: '而不是' },
      { word: 'refer to', explains: '指的是；参考' },
      { word: 'regardless of', explains: '不管；不顾' },
      { word: 'result in', explains: '导致；造成' },
      { word: 'so that', explains: '以便；结果' },
      { word: 'spend time doing', explains: '花时间做…' },
      { word: 'such as', explains: '例如；比如' },
      { word: 'thanks to', explains: '多亏；由于' },
      { word: 'there is no doubt that', explains: '毫无疑问…' },
      { word: 'used to do', explains: '过去常常做…' },
      { word: 'account for', explains: '解释；占（比例）' },
      { word: 'after all', explains: '毕竟；终究' },
      { word: 'apply for', explains: '申请' },
      { word: 'belong to', explains: '属于' },
      { word: 'contribute to', explains: '为…做贡献；导致' },
      { word: 'cope with', explains: '应对；处理' },
      { word: 'deal with', explains: '处理；应对' },
      { word: 'focus on', explains: '集中注意力于' },
    ],
    idioms: [
      { word: 'a piece of cake', explains: '小菜一碟；轻而易举' },
      { word: 'beat around the bush', explains: '拐弯抹角' },
      { word: 'bite the bullet', explains: '咬紧牙关面对困难' },
      { word: 'break a leg', explains: '祝你好运' },
      { word: 'break the ice', explains: '打破沉默；打破僵局' },
      { word: 'cost an arm and a leg', explains: '价格昂贵' },
      { word: 'face the music', explains: '面对现实；承担后果' },
      { word: 'feel under the weather', explains: '身体不舒服' },
      { word: 'hit the nail on the head', explains: '说到点子上' },
      { word: 'kill two birds with one stone', explains: '一举两得' },
      { word: 'let the cat out of the bag', explains: '泄密；露馅' },
      { word: 'make a difference', explains: '有影响；起重要作用' },
      { word: 'make a living', explains: '谋生；维持生计' },
      { word: 'make sense', explains: '有道理；讲得通' },
      { word: 'make sure', explains: '确保；确认' },
      { word: 'once in a blue moon', explains: '千载难逢' },
      { word: 'rain cats and dogs', explains: '倾盆大雨' },
      { word: 'see eye to eye', explains: '看法一致' },
      { word: 'spill the beans', explains: '泄密；说漏嘴' },
      { word: 'take it easy', explains: '放轻松；别紧张' },
      { word: 'the early bird catches the worm', explains: '早起的鸟儿有虫吃' },
      { word: 'under the weather', explains: '身体不适' },
      { word: 'when pigs fly', explains: '绝无可能' },
      { word: 'you cannot judge a book by its cover', explains: '不要以貌取人' },
      { word: 'actions speak louder than words', explains: '行动胜于空谈' },
      { word: 'birds of a feather flock together', explains: '物以类聚' },
      { word: 'hit the books', explains: '用功读书' },
      { word: 'make ends meet', explains: '收支平衡；勉强糊口' },
      { word: 'go the extra mile', explains: '加倍努力' },
      { word: 'cut to the chase', explains: '开门见山' },
      { word: 'play it by ear', explains: '见机行事' },
      { word: 'call it a day', explains: '收工；今天就到这里' },
      { word: 'from scratch', explains: '从零开始' },
      { word: 'get cold feet', explains: '临阵退缩' },
      { word: 'burn the midnight oil', explains: '挑灯夜读' },
    ],
  };

  // 为其他词库复制基础数据
  const baseWords = fallbackData.cet4;
  Object.keys(fallbackData).forEach(key => {
    if (key !== 'cet4' && fallbackData[key].length === 0) {
      fallbackData[key] = [...baseWords];
    }
  });

  return normalizeWords(fallbackData[type] || baseWords);
}

/**
 * 清除词库缓存
 */
export function clearWordBankCache(type?: WordBankType): void {
  if (type) {
    localStorage.removeItem(CACHE_KEY_PREFIX + type);
    return;
  }
  // 清除所有词库缓存
  const keysToRemove: string[] = [];
  for (let i = 0; i < localStorage.length; i++) {
    const key = localStorage.key(i);
    if (key && key.startsWith(CACHE_KEY_PREFIX)) {
      keysToRemove.push(key);
    }
  }
  keysToRemove.forEach(key => localStorage.removeItem(key));
}

/**
 * 获取词库信息
 */
export function getWordBankInfo(type: WordBankType): WordBankInfo | undefined {
  return WORDBANK_LIST.find(wb => wb.id === type);
}

/**
 * 检查词库是否已缓存
 */
export function isWordBankCached(type: WordBankType): boolean {
  return getFromCache(type) !== null;
}

/**
 * 获取词库（兼容旧版调用方式）
 * @deprecated 使用新的策略对象参数
 */
export async function fetchWordBankLegacy(
  type: WordBankType,
  useCache: boolean = true
): Promise<Word[]> {
  return fetchWordBank(type, { useCache });
}

export default {
  fetchWordBank,
  fetchWordBankLegacy,
  clearWordBankCache,
  getWordBankInfo,
  isWordBankCached,
  WORDBANK_LIST,
  DEFAULT_STRATEGY,
};
