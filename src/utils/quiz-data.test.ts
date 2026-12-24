import { describe, it, expect } from 'vitest'
import fs from 'node:fs'
import path from 'node:path'

const ROOT = path.resolve(__dirname, '..', '..')
const QUIZ_ROOT = path.join(ROOT, 'src/data/quiz')
const MOBILE_QUIZ_ROOT = path.join(ROOT, 'mobile/src/subPackages/pages-quiz/data')

const CATEGORIES = ['idiom', 'word', 'knowledge', 'poetry', 'sentence'] as const
type Category = (typeof CATEGORIES)[number]

const FORBIDDEN_STRINGS = [
  '课标',
  '人教版',
  '小学必背',
  '初中必背',
  '高中必背',
  '初中生物',
  '初中化学',
  '初中物理',
  '初中地理',
  '高中物理',
  '刷题',
  '权威词库',
  '背单词',
  'Anki 式',
  '面朝大海',
  'Le Petit Prince',
  'I Have a Dream',
  'translationSource',
  'chinese-poems.com',
]

const ALLOWED_POETRY_DYNASTIES = ['tang', 'song', 'yuan', 'ming', 'qing']

interface QuizQuestion {
  id: string
  category: Category
  type: 'choice' | 'judge' | 'fill'
  prompt: string
  options?: string[]
  answer: number | boolean | string
  hint?: string
  source: string
}

interface QuizCategoryData {
  version: number
  category: Category
  questions: QuizQuestion[]
}

function readJson<T>(relPath: string): T {
  return JSON.parse(fs.readFileSync(path.join(ROOT, relPath), 'utf8')) as T
}

function readQuestions(category: Category): QuizQuestion[] {
  return (readJson<QuizCategoryData>(`src/data/quiz/${category}.json`)).questions
}

const normalize = (value: unknown) => String(value ?? '').toLowerCase().replace(/\s+/g, ' ').trim()

const dataByCategory = Object.fromEntries(
  CATEGORIES.map((category) => [category, readQuestions(category)]),
) as Record<Category, QuizQuestion[]>

const allQuestions = CATEGORIES.flatMap((category) => dataByCategory[category])

const baseline = readJson<{
  version: number
  items: Record<string, { file: string; prompt: string; correctText: number | boolean }>
}>('scripts/testdata/quiz-baseline.json')

describe('知识闯关题库生成产物', () => {
  it('各类题目数量达到扩充目标', () => {
    expect(dataByCategory.idiom).toHaveLength(300)
    expect(dataByCategory.word).toHaveLength(500)
    expect(dataByCategory.knowledge.length).toBeGreaterThanOrEqual(450)
    expect(dataByCategory.knowledge.length).toBeLessThanOrEqual(500)
    expect(dataByCategory.poetry.length).toBeGreaterThanOrEqual(200)
    expect(dataByCategory.poetry.length).toBeLessThanOrEqual(220)
    expect(dataByCategory.sentence.length).toBeGreaterThanOrEqual(250)
    expect(dataByCategory.sentence.length).toBeLessThanOrEqual(300)
  })

  it('旧基线 1103 题的 id、题干与答案下标保持不变', () => {
    const byId = new Map(allQuestions.map((q) => [q.id, q]))
    const baselineItems = Object.entries(baseline.items)
    expect(baselineItems).toHaveLength(1103)
    const missing: string[] = []
    const mismatched: string[] = []
    for (const [id, expected] of baselineItems) {
      const question = byId.get(id)
      if (!question) {
        missing.push(id)
        continue
      }
      if (question.prompt !== expected.prompt || question.answer !== expected.correctText) {
        mismatched.push(id)
      }
    }
    expect(missing).toEqual([])
    expect(mismatched).toEqual([])
  })

  it('全分类 id 全局唯一、选项四项互异且答案合法', () => {
    const seen = new Set<string>()
    for (const question of allQuestions) {
      expect(seen.has(question.id)).toBe(false)
      seen.add(question.id)
      expect(question.id.startsWith(`${question.category}:`)).toBe(true)
      expect(question.prompt.trim().length).toBeGreaterThan(0)
      expect(question.source.trim().length).toBeGreaterThan(0)
      if (question.type === 'choice') {
        const options = question.options ?? []
        expect(options).toHaveLength(4)
        expect(options.every((option) => option.trim().length > 0)).toBe(true)
        expect(new Set(options.map(normalize)).size).toBe(4)
        expect(Number.isInteger(question.answer)).toBe(true)
        expect(question.answer as number).toBeGreaterThanOrEqual(0)
        expect(question.answer as number).toBeLessThan(4)
      } else if (question.type === 'judge') {
        expect(typeof question.answer).toBe('boolean')
        expect(question.options).toBeUndefined()
      } else {
        expect(typeof question.answer).toBe('string')
        expect((question.answer as string).trim().length).toBeGreaterThan(0)
      }
    }
    expect(seen.size).toBe(allQuestions.length)
  })

  it('诗词题仅来自公版古典朝代，未混入现代诗', () => {
    const allowedSources = new Set(ALLOWED_POETRY_DYNASTIES.map((dynasty) => `public/datafile/poetry/${dynasty}.json`))
    const xiandai = readJson<{ poems: Array<{ title: string }> }>('public/datafile/poetry/xiandai.json').poems
    const xiandaiPrompts = new Set(xiandai.map((poem) => `《${poem.title}》的作者是谁？`))
    for (const question of dataByCategory.poetry) {
      expect(allowedSources.has(question.source)).toBe(true)
      expect(question.source).not.toContain('xiandai')
      expect(xiandaiPrompts.has(question.prompt)).toBe(false)
    }
  })

  it('句子旧 100 题与首百条映射及数据顺序一致', () => {
    const sentenceMap = readJson<Record<string, string>>('scripts/testdata/sentence-first100-map.json')
    const patterns = readJson<Array<{ word: string }>>('public/wordbanks/sentence-patterns.json')
    expect(Object.keys(sentenceMap)).toHaveLength(100)
    for (let index = 0; index < 100; index++) {
      expect(sentenceMap[`sp-${index}`]).toBe(patterns[index].word)
    }
    const sentenceIds = new Set(dataByCategory.sentence.map((q) => q.id))
    for (let index = 0; index < 100; index++) {
      expect(sentenceIds.has(`sentence:sp-${index}`)).toBe(true)
    }
  })

  it('生成产物不含禁用文案', () => {
    for (const category of CATEGORIES) {
      const jsonText = fs.readFileSync(path.join(QUIZ_ROOT, `${category}.json`), 'utf8')
      const tsText = fs.readFileSync(path.join(MOBILE_QUIZ_ROOT, `${category}.ts`), 'utf8')
      for (const word of FORBIDDEN_STRINGS) {
        expect(jsonText.includes(word)).toBe(false)
        expect(tsText.includes(word)).toBe(false)
      }
    }
  })

  it('移动端单分类 TS 文件不超过 400KB', () => {
    const maxBytes = 400 * 1024
    for (const category of CATEGORIES) {
      const size = fs.statSync(path.join(MOBILE_QUIZ_ROOT, `${category}.ts`)).size
      expect(size).toBeLessThanOrEqual(maxBytes)
    }
  })
})
