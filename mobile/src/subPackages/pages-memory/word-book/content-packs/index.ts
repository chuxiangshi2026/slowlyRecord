/** 由 mobile/scripts/convert-wordbook-packs.cjs 生成，请勿手改。 */
import type { WordBookContentPack } from '@/types/word-book'
import confusable_words from './confusable-words'
import daily_life_scenarios from './daily-life-scenarios'
import daily_verbs_core from './daily-verbs-core'
import word_formation_starter from './word-formation-starter'
import workplace_communication_pack from './workplace-communication-pack'

export const WORDBOOK_CONTENT_PACKS: WordBookContentPack[] = [
  { id: "confusable-words", version: 1, name: "高频易混词辨析", description: "按词性与词形、拼写与易错字母、形近或读音相近、同音词与拼写变体、近义词用法五章整理 100 组易混词，每组附中文辨析与自写搭配提示", file: "confusable-words.json", book: confusable_words },
  { id: "daily-life-scenarios", version: 1, name: "日常生活场景句", description: "按早上出门、交通、购物、餐饮、家务和邻里六章整理的日常英语短句，每页标注英语语言", file: "daily-life-scenarios.json", book: daily_life_scenarios },
  { id: "daily-verbs-core", version: 1, name: "日常动词与核心搭配", description: "按居家、出行、沟通、学习工作与生活状态五章整理高频动词短语，每词配中文释义与搭配提示", file: "daily-verbs-core.json", book: daily_verbs_core },
  { id: "word-formation-starter", version: 1, name: "词根词缀入门", description: "用 act、port、pre- 和 -able 体验现成的章节与学习页编排", file: "word-formation-starter.json", book: word_formation_starter },
  { id: "workplace-communication-pack", version: 1, name: "职场英语沟通学习包", description: "覆盖会议讨论、邮件消息、汇报说明、请求拒绝与面试五章共十五页的职场高频句，每句配中文翻译", file: "workplace-communication-pack.json", book: workplace_communication_pack },
]
