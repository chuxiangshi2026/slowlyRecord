#!/usr/bin/env node
/**
 * 知识闯关题库生成器：从现有公开数据生成桌面/Web JSON 与小程序 TS 题库。
 *
 * 用法：
 *   node scripts/convert-quiz-data.cjs          # 生成题库文件
 *   node scripts/convert-quiz-data.cjs --check  # 只校验生成结果是否与磁盘一致
 */
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const WEB_OUT = path.join(ROOT, 'src/data/quiz');
const MOBILE_OUT = path.join(ROOT, 'mobile/src/subPackages/pages-quiz/data');
const CATEGORIES = ['idiom', 'word', 'knowledge', 'poetry', 'sentence'];
const CHECK_MODE = process.argv.includes('--check');

const readJson = (rel) => JSON.parse(fs.readFileSync(path.join(ROOT, rel), 'utf8'));

function normalizeText(value) {
  return String(value ?? '').toLowerCase().replace(/\s+/g, ' ').trim();
}

function truncate(text, max = 100) {
  const str = String(text ?? '').trim();
  return str.length > max ? `${str.slice(0, max - 1)}…` : str;
}

function hashString(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function pickDistractors(pool, correctText, count, keyFn = (x) => x) {
  const correctKey = normalizeText(correctText);
  const seen = new Set([correctKey]);
  const candidates = [];
  for (const item of pool) {
    const text = truncate(keyFn(item));
    const key = normalizeText(text);
    if (!text || seen.has(key)) continue;
    seen.add(key);
    candidates.push(text);
  }
  return candidates
    .map((text) => ({ text, score: hashString(`${correctText}:${text}`) }))
    .sort((a, b) => a.score - b.score)
    .slice(0, count)
    .map((x) => x.text);
}

function makeChoice({ id, category, prompt, correct, pool, hint, source, keyFn = (x) => x }) {
  const correctValue = truncate(keyFn(correct));
  const distractors = pickDistractors(pool, correctValue, 3, keyFn);
  if (distractors.length < 3) return null;
  const options = [...distractors, truncate(keyFn(correct))];
  const answer = hashString(id) % 4;
  const [chosen] = options.splice(3, 1);
  options.splice(answer, 0, chosen);
  return { id, category, type: 'choice', prompt, options, answer, ...(hint ? { hint } : {}), source };
}

function makeJudge({ id, category, prompt, answer, hint, source }) {
  return { id, category, type: 'judge', prompt, answer, ...(hint ? { hint } : {}), source };
}

function buildIdiomQuestions() {
  const idioms = readJson('public/datafile/idioms/idioms.json').idioms;
  return idioms.map((item) => {
    const sameCat = idioms.filter((x) => x.category === item.category);
    const q = makeChoice({
      id: `idiom:${item.id}`,
      category: 'idiom',
      prompt: `「${item.title}」的意思是？`,
      correct: item,
      pool: [...sameCat, ...idioms],
      keyFn: (x) => x.meaning,
      hint: item.example || item.story,
      source: 'public/datafile/idioms/idioms.json',
    });
    return q;
  }).filter(Boolean);
}

function buildWordQuestions() {
  const words = readJson('public/wordbanks/cet4.json')
    .map((w, i) => ({ ...w, _idx: i }))
    .filter((w) => w.word && w.explains && w.word.length <= 24)
    .sort((a, b) => (b.freq || 0) - (a.freq || 0) || a._idx - b._idx)
    .slice(0, 500);
  return words.map((item) => {
    const pos = (item.explains.match(/^[a-z]+\./) || [''])[0];
    const samePos = pos ? words.filter((x) => x.explains.startsWith(pos)) : words;
    const q = makeChoice({
      id: `word:cet4-${item.word}`,
      category: 'word',
      prompt: `“${item.word}” 的意思是？`,
      correct: item,
      pool: [...samePos, ...words],
      keyFn: (x) => x.explains,
      hint: [item.phonetic, item.examples?.[0]?.english].filter(Boolean).join(' · '),
      source: 'public/wordbanks/cet4.json',
    });
    return q;
  }).filter(Boolean);
}

function buildKnowledgeQuestions() {
  const dir = path.join(ROOT, 'public/knowledgebanks');
  const files = fs.readdirSync(dir).filter((f) => f.endsWith('.json')).sort();
  const questions = [];
  for (const file of files) {
    const pack = readJson(`public/knowledgebanks/${file}`);
    const selected = (pack.items || []).slice(0, 3);
    selected.forEach((item, idx) => {
      const correct = truncate(item.answer, 100);
      if (!correct) return;
      const q = makeChoice({
        id: `knowledge:${item.id}`,
        category: 'knowledge',
        prompt: `${item.question} 的答案是？`,
        correct: item,
        pool: pack.items,
        keyFn: (x) => x.answer,
        hint: Object.entries(item.extras || {}).slice(0, 2).map(([k, v]) => `${k}：${v}`).join(' · ') || undefined,
        source: `public/knowledgebanks/${file}`,
      });
      if (q) {
        questions.push(q);
      } else {
        const alternative = (pack.items || []).find((x) => x.id !== item.id && x.answer && x.answer !== item.answer);
        const useTrue = (hashString(item.id) % 2) === 0;
        const shownAnswer = useTrue ? item.answer : (alternative?.answer || item.answer);
        questions.push(makeJudge({
          id: `knowledge:${item.id}`,
          category: 'knowledge',
          prompt: `「${item.question}」的答案是「${truncate(shownAnswer, 100)}」，对吗？`,
          answer: useTrue,
          hint: item.answer,
          source: `public/knowledgebanks/${file}`,
        }));
      }
    });
  }
  return questions;
}

function buildPoetryQuestions() {
  const poems = readJson('public/datafile/poetry/tang.json').poems.slice(0, 60);
  return poems.map((poem) => makeChoice({
    id: `poetry:${poem.id}`,
    category: 'poetry',
    prompt: `《${poem.title}》的作者是谁？`,
    correct: poem,
    pool: poems,
    keyFn: (x) => x.author,
    hint: Array.isArray(poem.content) ? poem.content[0] : undefined,
    source: 'public/datafile/poetry/tang.json',
  })).filter(Boolean);
}

function buildSentenceQuestions() {
  const sentences = readJson('public/wordbanks/sentence-patterns.json').slice(0, 100);
  return sentences.map((item, i) => {
    const ex = item.examples?.[0];
    const correct = ex?.chinese || item.explains;
    return makeChoice({
      id: `sentence:sp-${i}`,
      category: 'sentence',
      prompt: `“${ex?.english || item.word}” 的意思是？`,
      correct: { ...item, _cn: correct },
      pool: sentences.map((x, j) => ({ ...x, _cn: x.examples?.[0]?.chinese || x.explains, _j: j })),
      keyFn: (x) => x._cn,
      hint: item.explains,
      source: 'public/wordbanks/sentence-patterns.json',
    });
  }).filter(Boolean);
}

function validateQuestions(category, questions, seenIds) {
  if (!Array.isArray(questions) || questions.length === 0) {
    throw new Error(`[${category}] 题库为空`);
  }
  for (const q of questions) {
    if (!q || typeof q.id !== 'string' || !q.id.startsWith(`${category}:`)) {
      throw new Error(`[${category}] 非法题目 id：${q?.id}`);
    }
    if (seenIds.has(q.id)) throw new Error(`重复题目 id：${q.id}`);
    seenIds.add(q.id);
    if (!q.prompt?.trim() || !q.source?.trim()) throw new Error(`[${q.id}] 缺少 prompt 或 source`);
    if (q.type === 'choice') {
      if (!Array.isArray(q.options) || q.options.length !== 4 || !Number.isInteger(q.answer) || q.answer < 0 || q.answer > 3) {
        throw new Error(`[${q.id}] choice 选项或答案下标非法`);
      }
      const keys = q.options.map(normalizeText);
      if (keys.some((k) => !k) || new Set(keys).size !== 4) {
        throw new Error(`[${q.id}] choice 存在空选项或重复选项`);
      }
    } else if (q.type === 'judge') {
      if (typeof q.answer !== 'boolean' || q.options) throw new Error(`[${q.id}] judge 字段非法`);
    } else if (q.type === 'fill') {
      if (typeof q.answer !== 'string' || !q.answer.trim()) throw new Error(`[${q.id}] fill 答案为空`);
    } else {
      throw new Error(`[${q.id}] 未知题型：${q.type}`);
    }
  }
}

function renderMobileTs(category, data) {
  return `import type { QuizCategoryData } from '@/utils/quiz-types'\n\nconst data: QuizCategoryData = ${JSON.stringify(data, null, 2)}\n\nexport default data\n`;
}

function renderMobileIndex() {
  return `import type { QuizCategoryId, QuizCategoryData, QuizQuestion } from '@/utils/quiz-types'
import idiom from './idiom'
import word from './word'
import knowledge from './knowledge'
import poetry from './poetry'
import sentence from './sentence'

export const CATEGORY_DATA: Record<QuizCategoryId, QuizCategoryData> = {
  idiom,
  word,
  knowledge,
  poetry,
  sentence,
}

export function getCategoryData(category: QuizCategoryId): QuizCategoryData {
  return CATEGORY_DATA[category]
}

export function getQuestionById(questionId: string): QuizQuestion | undefined {
  const category = questionId.split(':')[0] as QuizCategoryId
  return CATEGORY_DATA[category]?.questions.find((q) => q.id === questionId)
}
`;
}

function renderWebIndex() {
  return `import type { QuizCategoryId, QuizCategoryData } from '@/utils/quiz-types'

export const quizDataLoaders: Record<QuizCategoryId, () => Promise<{ default: QuizCategoryData }>> = {
  idiom: () => import('./idiom.json') as Promise<{ default: QuizCategoryData }>,
  word: () => import('./word.json') as Promise<{ default: QuizCategoryData }>,
  knowledge: () => import('./knowledge.json') as Promise<{ default: QuizCategoryData }>,
  poetry: () => import('./poetry.json') as Promise<{ default: QuizCategoryData }>,
  sentence: () => import('./sentence.json') as Promise<{ default: QuizCategoryData }>,
}
`;
}

function outputFile(rel, content) {
  const target = path.join(ROOT, rel);
  if (CHECK_MODE) {
    if (!fs.existsSync(target) || fs.readFileSync(target, 'utf8') !== content) {
      throw new Error(`生成结果不一致：${rel}，请先运行 node scripts/convert-quiz-data.cjs`);
    }
    return;
  }
  fs.mkdirSync(path.dirname(target), { recursive: true });
  fs.writeFileSync(target, content, 'utf8');
}

function main() {
  const builders = {
    idiom: buildIdiomQuestions,
    word: buildWordQuestions,
    knowledge: buildKnowledgeQuestions,
    poetry: buildPoetryQuestions,
    sentence: buildSentenceQuestions,
  };
  const seenIds = new Set();
  const summary = [];
  for (const category of CATEGORIES) {
    const questions = builders[category]();
    validateQuestions(category, questions, seenIds);
    const data = { version: 1, category, questions };
    outputFile(`src/data/quiz/${category}.json`, JSON.stringify(data, null, 2) + '\n');
    outputFile(`mobile/src/subPackages/pages-quiz/data/${category}.ts`, renderMobileTs(category, data));
    summary.push(`${category}: ${questions.length}`);
  }
  outputFile('mobile/src/subPackages/pages-quiz/data/index.ts', renderMobileIndex());
  outputFile('src/data/quiz/index.ts', renderWebIndex());
  console.log(`题库生成完成（${CHECK_MODE ? '校验' : '写入'}）：${summary.join('，')}`);
}

try {
  main();
} catch (e) {
  console.error(e.message || e);
  process.exit(1);
}
