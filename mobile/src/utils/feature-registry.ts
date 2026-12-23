import { WORD_BOOK_ENABLED, QUIZ_ENABLED, PHYSICS_LAB_ENABLED } from '@/utils/feature-flags'
import { isModuleEnabled, type ModuleId } from './module-visibility'

export const FEATURE_GROUPS = ['学习工具', '单词学习', '记忆空间', '知识与闯关'] as const
export type FeatureGroup = (typeof FEATURE_GROUPS)[number]
export type FeatureFlagName = 'wordbook' | 'quiz' | 'physics'

export interface FeatureItem {
  id: string
  text: string
  desc: string
  group: FeatureGroup
  path: string
  isTab?: boolean
  flag?: FeatureFlagName
  module?: ModuleId
  aliases?: string[]
}

export interface FeatureFlags {
  wordbook: boolean
  quiz: boolean
  physics: boolean
}

export const FEATURE_REGISTRY: FeatureItem[] = [
  { id: 'translate', text: '翻译取词', desc: '文本翻译与拍照取词', group: '学习工具', path: '/subPackages/pages-tools/translate/translate', module: 'translate' },
  { id: 'speak', text: '口语翻译', desc: '地道表达、回复与朗读', group: '学习工具', path: '/subPackages/pages-tools/speak/speak', module: 'speak' },
  { id: 'grapher', text: '函数图像', desc: '公式与函数动态可视化', group: '学习工具', path: '/subPackages/pages-tools/function-graph/function-graph', module: 'grapher' },
  { id: 'assistant', text: '学习助手', desc: '本地工具与自配 AI 对话', group: '学习工具', path: '/subPackages/pages-tools/ai-assistant/ai-assistant', module: 'assistant', aliases: ['AI 记忆助手', 'AI 助手'] },
  { id: 'add-content', text: '添加内容', desc: '单词、文章、数字条目或新建宫殿', group: '学习工具', path: '/subPackages/pages-tools/add-word/add-word', aliases: ['添加单词'] },

  { id: 'words', text: '单词列表', desc: '搜索、筛选与管理已收藏单词', group: '单词学习', path: '/pages/words/words' },
  { id: 'wordbank', text: '词库管理', desc: '切换、导入与管理词库', group: '单词学习', path: '/subPackages/pages-data/wordbank/wordbank' },
  { id: 'wordbook', text: '词集', desc: '相关单词编成学习页，按页复习', group: '单词学习', path: '/subPackages/pages-memory/word-book/list', flag: 'wordbook', module: 'wordbook', aliases: ['学习页'] },
  { id: 'dictation', text: '拼写练习', desc: '听音拼写与错词巩固', group: '单词学习', path: '/subPackages/pages-tools/dictation/dictation' },
  { id: 'focus', text: '专注模式', desc: '逐词复习、连播听词与拼写听写', group: '单词学习', path: '/subPackages/pages-tools/focus/focus' },
  { id: 'wrong-words', text: '错题本', desc: '集中巩固错词与低等级单词', group: '单词学习', path: '/subPackages/pages-data/wrong-words/wrong-words' },
  { id: 'letter', text: '字母映射', desc: '字母组合图像编码，辅助拼写记忆', group: '记忆空间', path: '/subPackages/pages-memory/letter-memory/letter-memory', module: 'letter' },

  { id: 'text', text: '诗词与文章', desc: '遮挡、填空、闯关、默写多种背诵方式', group: '记忆空间', path: '/subPackages/pages-memory/text-memory/text-memory', module: 'text', aliases: ['文本记忆', '诗词记忆', '背诵'] },
  { id: 'number', text: '数字记忆', desc: '数字桩编码与故事联想', group: '记忆空间', path: '/subPackages/pages-memory/number-memory/number-memory', module: 'number' },
  { id: 'palace', text: '记忆宫殿', desc: '创建宫殿、挂内容与巡视', group: '记忆空间', path: '/subPackages/pages-memory/memory-palace/list', module: 'palace' },
  { id: 'sentences', text: '句子收藏', desc: '收藏句子与译文并回顾', group: '记忆空间', path: '/subPackages/pages-memory/sentences/sentences', module: 'sentences' },

  { id: 'knowledge', text: '知识库', desc: '内置知识包浏览与练习', group: '知识与闯关', path: '/subPackages/pages-knowledge/knowledge-list', module: 'knowledge' },
  { id: 'phonetic', text: '音标学习', desc: '音标识别、辨音与拆音', group: '知识与闯关', path: '/subPackages/pages-memory/phonetic-memory/phonetic-memory', module: 'phonetic' },
  { id: 'phonics', text: '自然拼读', desc: '拼读练习与听音选词', group: '知识与闯关', path: '/subPackages/pages-memory/phonics/phonics', module: 'phonics' },
  { id: 'quiz', text: '知识闯关', desc: '多类知识挑战与错题回炉', group: '知识与闯关', path: '/subPackages/pages-quiz/quiz-home', flag: 'quiz', module: 'quiz' },
  { id: 'memorytest', text: '记忆测试', desc: '测评当前记忆水平', group: '记忆空间', path: '/subPackages/pages-memory/memory-test/memory-test', module: 'memorytest' },
  { id: 'physics-lab', text: '科学大冒险', desc: '边玩边学的科学互动闯关', group: '知识与闯关', path: '/subPackages/pages-knowledge/physics-lab', flag: 'physics', module: 'physics-lab', aliases: ['电路大冒险', '电路闯关', '科学闯关', '物理实验室'] },
]

export function getFeatureFlags(): FeatureFlags {
  return { wordbook: WORD_BOOK_ENABLED, quiz: QUIZ_ENABLED, physics: PHYSICS_LAB_ENABLED }
}

export function isFeatureVisible(item: FeatureItem, flags: FeatureFlags = getFeatureFlags()): boolean {
  return (!item.flag || flags[item.flag]) && isModuleEnabled(item.module)
}

export function getVisibleFeatures(flags: FeatureFlags = getFeatureFlags()): FeatureItem[] {
  return FEATURE_REGISTRY.filter((item) => isFeatureVisible(item, flags))
}

export function findFeatureById(id: string): FeatureItem | undefined {
  return FEATURE_REGISTRY.find((item) => item.id === id)
}

export function findFeatureByName(name: string): FeatureItem | undefined {
  const query = name.trim().toLowerCase()
  if (!query) return undefined
  const exact = FEATURE_REGISTRY.find((item) =>
    item.text.toLowerCase() === query || item.aliases?.some((alias) => alias.toLowerCase() === query),
  )
  if (exact) return exact
  return FEATURE_REGISTRY.find((item) =>
    item.text.toLowerCase().includes(query) || item.aliases?.some((alias) => alias.toLowerCase().includes(query)),
  )
}
