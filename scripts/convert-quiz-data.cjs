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
];

const POETRY_DYNASTY_FILES = ['tang', 'song', 'yuan', 'ming', 'qing'];
const POETRY_TARGET = 200;
const KNOWLEDGE_TARGET = 480;
const SENTENCE_TARGET = 300;
const SENTENCE_SCENARIO_BANKS = [
  { file: 'public/wordbanks/travel-scenarios.json', key: 'travel-scenarios' },
  { file: 'public/wordbanks/medical-scenarios.json', key: 'medical-scenarios' },
  { file: 'public/wordbanks/workplace-communication.json', key: 'workplace-communication' },
  { file: 'public/wordbanks/emergency-help.json', key: 'emergency-help' },
  { file: 'content-remote/wordbanks/rental-daily.json', key: 'rental-daily' },
  { file: 'content-remote/wordbanks/campus-study.json', key: 'campus-study' },
  { file: 'content-remote/wordbanks/banking-payment.json', key: 'banking-payment' },
  { file: 'content-remote/wordbanks/social-smalltalk.json', key: 'social-smalltalk' },
];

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

function hasForbiddenString(text) {
  const str = String(text ?? '');
  return FORBIDDEN_STRINGS.some((word) => str.includes(word));
}

function questionHasForbiddenString(question) {
  return [question.prompt, question.hint, ...(question.options || [])].some(hasForbiddenString);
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
  // 旧 160 题按原始 160 条语料生成，保证历史题目（含干扰项）不变；新增题目使用全量 300 条。
  const legacyIdioms = idioms.slice(0, 160);
  return idioms.map((item, idx) => {
    const sourcePool = idx < legacyIdioms.length ? legacyIdioms : idioms;
    const sameCat = sourcePool.filter((x) => x.category === item.category);
    const q = makeChoice({
      id: `idiom:${item.id}`,
      category: 'idiom',
      prompt: `「${item.title}」的意思是？`,
      correct: item,
      pool: [...sameCat, ...sourcePool],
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

function makeKnowledgeQuestion(file, pack, item) {
  if (!item || !item.id || !item.question || !item.answer) return null;
  const correct = truncate(item.answer, 100);
  if (!correct) return null;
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
  if (q) return q;
  const alternative = (pack.items || []).find((x) => x.id !== item.id && x.answer && x.answer !== item.answer);
  const useTrue = (hashString(item.id) % 2) === 0;
  const shownAnswer = useTrue ? item.answer : (alternative?.answer || item.answer);
  return makeJudge({
    id: `knowledge:${item.id}`,
    category: 'knowledge',
    prompt: `「${item.question}」的答案是「${truncate(shownAnswer, 100)}」，对吗？`,
    answer: useTrue,
    hint: item.answer,
    source: `public/knowledgebanks/${file}`,
  });
}

function buildKnowledgeQuestions() {
  const dir = path.join(ROOT, 'public/knowledgebanks');
  const files = fs.readdirSync(dir).filter((f) => f.endsWith('.json')).sort();
  const packs = files.map((file) => {
    const pack = readJson(`public/knowledgebanks/${file}`);
    return { file, pack, items: Array.isArray(pack.items) ? pack.items : [] };
  });
  const questions = [];
  const usedItemIds = new Set();
  for (const { file, pack, items } of packs) {
    const selected = items.slice(0, 3);
    for (const item of selected) {
      const q = makeKnowledgeQuestion(file, pack, item);
      if (!q) continue;
      if (item?.id) usedItemIds.add(item.id);
      questions.push(q);
    }
  }
  // 旧题（每包前 3 条）之后，按包轮转依次取第 4、5、6… 条，保证各包均摊。
  for (let layer = 3; questions.length < KNOWLEDGE_TARGET; layer++) {
    let progressed = false;
    for (const { file, pack, items } of packs) {
      if (questions.length >= KNOWLEDGE_TARGET) break;
      const item = items[layer];
      if (!item || !item.id || usedItemIds.has(item.id)) continue;
      progressed = true;
      const q = makeKnowledgeQuestion(file, pack, item);
      if (!q || questionHasForbiddenString(q)) continue;
      usedItemIds.add(item.id);
      questions.push(q);
    }
    if (!progressed) break;
  }
  return questions;
}

function buildPoetryQuestions() {
  const legacyPath = 'public/datafile/poetry/tang.json';
  const legacyPoems = readJson(legacyPath).poems.slice(0, 60);
  const legacyQuestions = legacyPoems.map((poem) => makeChoice({
    id: `poetry:${poem.id}`,
    category: 'poetry',
    prompt: `《${poem.title}》的作者是谁？`,
    correct: poem,
    pool: legacyPoems,
    keyFn: (x) => x.author,
    hint: Array.isArray(poem.content) ? poem.content[0] : undefined,
    source: legacyPath,
  })).filter(Boolean);

  const dynastySources = POETRY_DYNASTY_FILES.map((code) => {
    const relativePath = `public/datafile/poetry/${code}.json`;
    const data = readJson(relativePath);
    return { code, relativePath, poems: Array.isArray(data.poems) ? data.poems : [] };
  });
  const allPoems = dynastySources.flatMap((source) => source.poems);
  const titleAuthors = new Map();
  for (const poem of allPoems) {
    if (!titleAuthors.has(poem.title)) titleAuthors.set(poem.title, new Set());
    titleAuthors.get(poem.title).add(poem.author);
  }
  const isUsablePoem = (poem) => Boolean(
    poem
    && poem.id
    && poem.title
    && poem.author
    && poem.content
    && !/无名|佚名|不详|未知/.test(poem.author)
    && titleAuthors.get(poem.title)?.size === 1,
  );

  const queues = dynastySources.map(({ code, relativePath, poems }) => ({
    relativePath,
    poems: poems.filter((poem, idx) => (code === 'tang' ? idx >= 60 : true) && isUsablePoem(poem)),
  }));
  const legacyIds = new Set(legacyQuestions.map((q) => q.id));
  const questions = [...legacyQuestions];
  while (questions.length < POETRY_TARGET && queues.some((queue) => queue.poems.length > 0)) {
    for (const queue of queues) {
      if (questions.length >= POETRY_TARGET) break;
      const poem = queue.poems.shift();
      if (!poem) continue;
      const q = makeChoice({
        id: `poetry:${poem.id}`,
        category: 'poetry',
        prompt: `《${poem.title}》的作者是谁？`,
        correct: poem,
        pool: allPoems,
        keyFn: (x) => x.author,
        hint: Array.isArray(poem.content) ? poem.content[0] : undefined,
        source: queue.relativePath,
      });
      if (q && !legacyIds.has(q.id)) {
        legacyIds.add(q.id);
        questions.push(q);
      }
    }
  }
  return questions;
}

function buildLegacySentenceQuestions(sentences) {
  const legacy = sentences.slice(0, 100);
  const first100Map = readJson('scripts/testdata/sentence-first100-map.json');
  return Array.from({ length: 100 }, (_, i) => {
    const expectedWord = first100Map[`sp-${i}`];
    const item = legacy[i]?.word === expectedWord
      ? legacy[i]
      : (legacy.find((x) => x.word === expectedWord) || legacy[i]);
    if (!item) return null;
    const ex = item.examples?.[0];
    const correct = ex?.chinese || item.explains;
    return makeChoice({
      id: `sentence:sp-${i}`,
      category: 'sentence',
      prompt: `“${ex?.english || item.word}” 的意思是？`,
      correct: { ...item, _cn: correct },
      pool: legacy.map((x) => ({ ...x, _cn: x.examples?.[0]?.chinese || x.explains })),
      keyFn: (x) => x._cn,
      hint: item.explains,
      source: 'public/wordbanks/sentence-patterns.json',
    });
  }).filter(Boolean);
}

function buildSentenceQuestions() {
  const sentencePatterns = readJson('public/wordbanks/sentence-patterns.json');
  const questions = buildLegacySentenceQuestions(sentencePatterns);
  const seenIds = new Set(questions.map((q) => q.id));

  const patternPool = sentencePatterns.map((x) => ({
    ...x,
    _cn: x.examples?.[0]?.chinese || x.explains,
  }));
  for (let i = 100; i < sentencePatterns.length; i++) {
    const item = sentencePatterns[i];
    const ex = item.examples?.[0];
    const correct = ex?.chinese || item.explains;
    if (!correct) continue;
    const q = makeChoice({
      id: `sentence:sp-${i}`,
      category: 'sentence',
      prompt: `“${ex?.english || item.word}” 的意思是？`,
      correct: { ...item, _cn: correct },
      pool: patternPool,
      keyFn: (x) => x._cn,
      hint: item.explains,
      source: 'public/wordbanks/sentence-patterns.json',
    });
    if (q && !seenIds.has(q.id)) {
      seenIds.add(q.id);
      questions.push(q);
    }
  }

  const scenarioBanks = SENTENCE_SCENARIO_BANKS.map(({ file, key }) => {
    const entries = readJson(file)
      .map((item, idx) => ({ item, idx }))
      .filter(({ item }) => item?.word && item?.explains);
    return { file, key, entries };
  });
  const scenarioPool = scenarioBanks.flatMap(({ entries }) => entries.map(({ item }) => ({ _cn: item.explains })));
  const scenarioTarget = Math.max(0, SENTENCE_TARGET - questions.length);
  let added = 0;
  for (let round = 0; added < scenarioTarget; round++) {
    let progressed = false;
    for (const bank of scenarioBanks) {
      if (added >= scenarioTarget) break;
      const entry = bank.entries[round];
      if (!entry) continue;
      progressed = true;
      const q = makeChoice({
        id: `sentence:${bank.key}-${entry.idx}`,
        category: 'sentence',
        prompt: `“${entry.item.word}” 的意思是？`,
        correct: { _cn: entry.item.explains },
        pool: scenarioPool,
        keyFn: (x) => x._cn,
        source: bank.file,
      });
      if (q && !seenIds.has(q.id)) {
        seenIds.add(q.id);
        questions.push(q);
        added++;
      }
    }
    if (!progressed) break;
  }
  return questions;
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
    if (questionHasForbiddenString(q)) throw new Error(`[${q.id}] 命中禁用文案`);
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
