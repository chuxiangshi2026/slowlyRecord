/**
 * Web 端文档截图：种子数据 → 逐页截图到 docs/screenshots/web/。
 * 用法：先起 preview 服务（http://localhost:3001），再 `node scripts/screenshots/web.cjs`
 */
const puppeteer = require('puppeteer-core');
const path = require('path');

const sleep = ms => new Promise(r => setTimeout(r, ms));
const EXE = '/home/skj/.cache/ms-playwright/chromium-1234/chrome-linux64/chrome';
const BASE = 'http://localhost:3001/';
const OUT = path.resolve(__dirname, '../../docs/screenshots/web') + '/';
const logs = [];

async function shot(page, hash, file, opt = {}) {
  const wait = opt.wait ?? 2200;
  const url = BASE + (hash ? '#' + hash : '');
  await page.goto(url, { waitUntil: 'networkidle2', timeout: 60000 });
  await page.reload({ waitUntil: 'networkidle2', timeout: 60000 });
  await sleep(500);
  if (opt.sel) {
    try { await page.waitForSelector(opt.sel, { timeout: 15000 }); }
    catch (e) { logs.push('[waitfail] ' + opt.sel); }
  }
  await sleep(wait);
  await page.screenshot({ path: OUT + file, fullPage: false });
  console.log('saved', file);
}

async function seed(page) {
  await page.goto(BASE, { waitUntil: 'networkidle2', timeout: 60000 });
  await page.evaluate(async () => {
    const put = (id, value) => new Promise((resolve, reject) => {
      const dbreq = indexedDB.open('slowly-record-db', 1);
      dbreq.onerror = () => reject(dbreq.error);
      dbreq.onsuccess = () => {
        const db = dbreq.result;
        const tx = db.transaction('documents', 'readwrite');
        tx.objectStore('documents').put({ _id: id, ...value });
        tx.oncomplete = () => { db.close(); resolve(true); };
        tx.onerror = () => reject(tx.error);
      };
    });
    const SVG = (emoji, bg) => 'data:image/svg+xml;utf8,' + encodeURIComponent(
      '<svg xmlns="http://www.w3.org/2000/svg" width="320" height="320">' +
      '<rect width="320" height="320" rx="40" fill="' + bg + '"/>' +
      '<text x="160" y="222" font-size="160" text-anchor="middle">' + emoji + '</text></svg>');
    const now = Date.now();
    const day = 86400000;

    // ===== 词库 =====
    const words = [
      ['transport', 'v. 运输；传播 n. 运输', '/trænˈspɔːrt/', 3, [{ english: 'The company transports goods across the country.', chinese: '这家公司把货物运往全国各地。' }, { english: 'Air transport is fast but expensive.', chinese: '空运快捷但费用高。' }]],
      ['export', 'v. 出口；输出 n. 出口', '/ɪkˈspɔːrt/', 2, [{ english: 'The country exports coffee to Europe.', chinese: '这个国家向欧洲出口咖啡。' }]],
      ['import', 'v. 进口；输入 n. 进口', '/ɪmˈspɔːrt/', 2, [{ english: 'We import most of our oil.', chinese: '我们大部分的石油靠进口。' }]],
      ['portable', 'adj. 便携的；轻便的', '/ˈpɔːrtəbl/', 1, [{ english: 'A portable charger is useful on trips.', chinese: '便携充电器旅行时很有用。' }]],
      ['report', 'n. 报告 v. 报告；汇报', '/rɪˈpɔːrt/', 4, [{ english: 'Please submit your report by Friday.', chinese: '请在周五前提交报告。' }]],
      ['support', 'v. 支持；支撑 n. 支持', '/səˈpɔːrt/', 4, [{ english: 'Thank you for your support.', chinese: '感谢你的支持。' }]],
      ['important', 'adj. 重要的；重大的', '/ɪmˈpɔːrtnt/', 3, [{ english: 'Sleep is important for health.', chinese: '睡眠对健康很重要。' }]],
      ['airport', 'n. 机场；航空港', '/ˈerpɔːrt/', 2, [{ english: 'We arrived at the airport early.', chinese: '我们很早就到了机场。' }]],
      ['opportunity', 'n. 机会；时机', '/ˌɑːpərˈtuːnəti/', 2, [{ english: 'This is a great opportunity to learn.', chinese: '这是一个很好的学习机会。' }]],
      ['deport', 'v. 驱逐出境', '/dɪˈpɔːrt/', 1, []],
      ['purport', 'v. 声称；自称', '/pərˈpɔːrt/', 1, []],
      ['proportion', 'n. 比例；部分', '/prəˈpɔːrʃn/', 2, [{ english: 'A large proportion of students agreed.', chinese: '很大比例的学生同意了。' }]],
    ].map((w, i) => ({
      _id: 'w-' + i, text: w[0], explains: w[1], phonetic: w[2], pronunciation: '',
      isReview: true, ctime: now - day * (12 - i), learnDate: now - 3600000 * 22 * (i + 1),
      level: w[3], explainedHidden: false, remember: false, freq: 1200 + i * 300,
      examples: w[4], updatedAt: now - day,
    }));

    const gen = 'screenshot-gen';
    await put('slowly-record-wordbank-meta-v2', {
      type: 'wordbank-meta', updatedAt: now,
      banks: [
        { id: 'default', name: '默认词库', createdAt: now - day * 20, updatedAt: now - day, isDefault: true },
        { id: 'graduate', name: '考研核心', createdAt: now - day * 9, updatedAt: now - day * 2, isDefault: false },
      ],
    });
    await put('slowly-record-wordbank-chunk-v2:default:manifest', {
      type: 'wordbank-manifest', bankId: 'default', activeGeneration: gen, totalChunks: 1, updatedAt: now,
    });
    await put('slowly-record-wordbank-chunk-v2:default:g:' + gen + ':0', {
      type: 'wordbank-chunk', bankId: 'default', chunkIndex: 0, totalChunks: 1, generation: gen, updatedAt: now, words,
    });

    // ===== 词集 =====
    const pageWords = words.slice(0, 7).map((w, i) => ({
      entryId: 'entry-' + i, sourceId: w._id, text: w.text, explains: w.explains,
      phonetic: w.phonetic, examples: w.examples, freq: w.freq, note: i === 0 ? '与 transport 同源，注意重音在第二音节。' : undefined,
    }));
    await put('wb_book_demo', {
      _id: 'wb_book_demo', type: 'wb_book', name: '词根 · port（搬运）', order: 1,
      desc: 'port 表示「搬运、携带」，由此派生出 transport / export / import 等词。',
      isSample: false, ctime: now - day * 6, utime: now - day,
    });
    await put('wb_chapter_demo', {
      _id: 'wb_chapter_demo', type: 'wb_chapter', bookId: 'wb_book_demo', name: 'port 词根族', order: 1,
      levelSize: 5, levels: [], ctime: now - day * 6, utime: now - day,
    });
    await put('wb_page_demo', {
      _id: 'wb_page_demo', type: 'wb_page', bookId: 'wb_book_demo', chapterId: 'wb_chapter_demo',
      name: 'port = 搬运', order: 1,
      key: { type: 'root', value: 'port', description: '搬运、携带' },
      words: pageWords,
      source: { bankId: 'default', bankName: '默认词库', language: 'en' },
      level: 2, nextReviewAt: now - day, completedAt: now - day * 2, contentUpdatedAt: now - day,
      ctime: now - day * 6, utime: now - day,
    });

    // ===== 文本记忆 =====
    const mkPoetry = (id, title, author, dynasty, content, pinyin, translation, geo) => ({
      _id: id, title, author, dynasty, category: 'poetry', content, pinyin,
      translation, translationSource: 'chinese-poems.com', geo, tags: ['唐诗', '思乡'],
      ctime: now - day * 10, utime: now - day, reviewCount: 2, lastReviewTime: now - day,
    });
    await put('slowlyrecord-textmemory-data', {
      type: 'textmemory', updatedAt: now, notes: [], prompts: [],
      articles: [
        mkPoetry('poem-1', '静夜思', '李白', '唐', '床前明月光，\n疑是地上霜。\n举头望明月，\n低头思故乡。',
          'chuáng qián míng yuè guāng，\nyí shì dì shàng shuāng。\njǔ tóu wàng míng yuè，\ndī tóu sī gù xiāng。',
          'Before my bed the silver moonbeams glow;\nI wonder if it is frost on the ground.\nI raise my head to watch the moon;\nI lower it, thinking of my home.',
          { lng: 108.94, lat: 34.34, name: '长安' }),
        mkPoetry('poem-2', '登鹳雀楼', '王之涣', '唐', '白日依山尽，\n黄河入海流。\n欲穷千里目，\n更上一层楼。',
          'bái rì yī shān jìn，\nhuáng hé rù hǎi liú。\nyù qióng qiān lǐ mù，\ngèng shàng yī céng lóu。',
          'The white sun sets behind the mountain;\nThe Yellow River flows into the sea.\nTo see a thousand miles farther,\nClimb one more storey.',
          { lng: 110.53, lat: 34.85, name: '鹳雀楼' }),
        mkPoetry('poem-3', '黄鹤楼送孟浩然之广陵', '李白', '唐', '故人西辞黄鹤楼，\n烟花三月下扬州。\n孤帆远影碧空尽，\n唯见长江天际流。',
          'gù rén xī cí huáng hè lóu，\nyān huā sān yuè xià yáng zhōu。\ngū fān yuǎn yǐng bì kōng jìn，\nwéi jiàn cháng jiāng tiān jì liú。',
          'My old friend leaves the Yellow Crane Tower in the west;\nIn the misty flowers of March he goes to Yangzhou.\nHis lone sail fades into the blue sky;\nOnly the Yangtze is seen flowing to the horizon.',
          { lng: 114.30, lat: 30.55, name: '黄鹤楼' }),
        {
          _id: 'idiom-1', title: '守株待兔', author: '韩非子', dynasty: '先秦', category: 'idiom',
          content: '宋人有耕田者，田中有株，兔走触株，折颈而死。因释其耒而守株，冀复得兔。兔不可复得，而身为宋国笑。',
          translation: 'A farmer of Song, while ploughing, saw a rabbit run against a tree stump, break its neck and die. He then left his plough and waited by the stump, hoping for more rabbits. No more came, and he became a laughing stock.',
          geo: { lng: 115.65, lat: 34.41, name: '宋国' }, tags: ['成语', '寓言'],
          ctime: now - day * 8, utime: now - day, reviewCount: 1,
        },
        {
          _id: 'timeline-1', title: '贞观之治', author: '', dynasty: '唐', category: 'politics', region: 'china',
          content: '唐太宗李世民在位期间，虚心纳谏、轻徭薄赋、发展生产，史称「贞观之治」，为盛唐奠定基础。',
          year: 627, reign: '贞观', era: '唐', geo: { lng: 108.94, lat: 34.34, name: '长安' },
          figures: [{ name: '李世民', title: '唐太宗' }, { name: '魏征', title: '谏臣' }],
          relations: [{ from: '李世民', to: '魏征', type: '君臣', desc: '以人为镜，可知得失' }],
          tags: ['时间线', '唐朝'], ctime: now - day * 7, utime: now - day, reviewCount: 0,
        },
      ],
    });

    // ===== 句子库 =====
    await put('slowlyrecord-sentences-data', {
      type: 'sentences', updatedAt: now, sentences: [
        { _id: 's-1', text: 'The best time to plant a tree was twenty years ago. The second best time is now.', translation: '种一棵树最好的时间是二十年前，其次是现在。', note: '决心类', source: 'Proverb', tags: ['励志'], createdAt: now - day * 5, updatedAt: now - day },
        { _id: 's-2', text: 'We are what we repeatedly do. Excellence, then, is not an act, but a habit.', translation: '我们重复做的事成就了我们。因此，卓越不是一种行为，而是一种习惯。', note: '习惯养成', source: 'Aristotle', tags: ['习惯'], createdAt: now - day * 4, updatedAt: now - day },
        { _id: 's-3', text: 'The only way to do great work is to love what you do.', translation: '做出伟大工作的唯一方法，就是热爱你所做的事。', source: 'Steve Jobs', tags: ['工作'], createdAt: now - day * 3, updatedAt: now - day },
      ],
    });

    // ===== 知识库（导入标记 + 本地包缓存） =====
    const pegPacks = ['dynasties-china', 'solar-terms-24', 'zodiac-12', 'bagua-8', 'wuxing-5', 'big-dipper-7', 'heavenly-stems-10', 'constellations-12'];
    await put('knowledge_memory_imported', { type: 'knowledge_imported_list', ids: pegPacks });
    await Promise.all(pegPacks.map(id =>
      fetch('/knowledgebanks/' + id + '.json').then(r => r.json()).then(pack => {
        localStorage.setItem('slowlyrecord-knowledgebank-' + id, JSON.stringify({ timestamp: Date.now(), version: pack.version || 1, pack }));
      }).catch(() => {})
    ));

    // ===== 记忆宫殿 =====
    const zid = 'zodiac-palace-1';
    const zodiac = [
      ['🐭', '子时·夜半', '#ffd8a8'], ['🐂', '丑时·鸡鸣', '#f5b971'], ['🐯', '寅时·白虎', '#e58a4f'],
      ['🐰', '卯时·日出', '#f2c66d'], ['🐲', '辰时·食时', '#c9a227'], ['🐍', '巳时·隅中', '#7fb069'],
      ['🐴', '午时·日中', '#e2703a'], ['🐑', '未时·日昳', '#d94f4f'], ['🐵', '申时·哺时', '#b07cc6'],
      ['🐔', '酉时·日落', '#6ea8fe'], ['🐶', '戌时·黄昏', '#5c6bc0'], ['🐷', '亥时·人定', '#4d80c4'],
    ];
    await put('memory_palace_palaces', {
      type: 'memory_palace_palaces', updatedAt: now, palaces: [
        { _id: zid, name: '十二生肖·时辰桩', sourcePackId: 'zodiac-12', ctime: now - day * 6, utime: now - day,
          loci: zodiac.map((z, i) => ({ order: i + 1, name: z[1], description: '生肖 ' + z[0], imageUrl: SVG(z[0], z[2]) })) },
        { _id: 'terms-palace-2', name: '二十四节气桩', sourcePackId: 'solar-terms-24', ctime: now - day * 12, utime: now - day * 4,
          loci: ['立春', '雨水', '惊蛰', '春分', '清明', '谷雨'].map((n, i) => ({ order: i + 1, name: n })) },
      ],
    });
    await put('memory_palace_pegs_' + zid, {
      type: 'memory_palace_pegs', palaceId: zid, updatedAt: now,
      items: [
        { _id: 'peg-1', palaceId: zid, locusOrder: 1, freeText: '子时（23:00-01:00）属鼠，夜半三更，鼠类最活跃。', mnemonic: '夜半钟声与鼠声呼应', level: 5, learnDate: now - day * 2 },
        { _id: 'peg-2', palaceId: zid, locusOrder: 2, freeText: '丑时（01:00-03:00）属牛，此时牛仍在咀嚼夜草。', mnemonic: '牛嚼夜草，反刍不歇', level: 5, learnDate: now - day * 2 },
        { _id: 'peg-3', palaceId: zid, locusOrder: 3, freeText: '寅时（03:00-05:00）属虎，黎明前的虎声是山中信号。', mnemonic: '寅虎啸林，天亮前最猛', level: 4, learnDate: now - day * 3 },
      ],
    });

    // ===== 打卡 / 当前词库 =====
    const dates = [];
    for (let i = 0; i < 40; i++) {
      if (i % 5 === 3) continue;
      const d = new Date(now - i * day);
      dates.push(d.toISOString().slice(0, 10));
    }
    localStorage.setItem('signin_records', JSON.stringify([...new Set(dates)].sort()));
    localStorage.setItem('slowly-record-current-wordbank', 'default');
    localStorage.setItem('slowlyrecord-onboarded', '1');
  });
  console.log('SEED OK');
}

async function main() {
  const browser = await puppeteer.launch({
    executablePath: EXE, headless: 'new',
    args: ['--no-sandbox', '--disable-setuid-sandbox', '--font-render-hinting=none', '--force-color-profile=srgb', '--lang=zh-CN'],
  });
  const ctx = await browser.createBrowserContext();
  const page = await ctx.newPage();
  await page.setViewport({ width: 1440, height: 900, deviceScaleFactor: 2 });
  await page.setDefaultTimeout(40000);
  page.on('console', m => logs.push('[' + m.type() + '] ' + m.text()));
  page.on('pageerror', e => logs.push('[pageerror] ' + e.message));
  page.on('requestfailed', r => logs.push('[reqfail] ' + r.url() + ' ' + (r.failure() && r.failure().errorText)));

  await seed(page);

  // 01 单词复习（含 AI 例句）
  await shot(page, '/word', '01-word-review.png', { wait: 3000, sel: '.word-examples' });
  // README 插图复用同一状态
  await page.screenshot({ path: path.resolve(__dirname, '../../images/单词复习列表.png') });

  // 02 功能菜单抽屉
  await page.goto(BASE + '#/word', { waitUntil: 'networkidle2' });
  await page.reload({ waitUntil: 'networkidle2' });
  await sleep(1500);
  await page.evaluate(() => {
    const el = [...document.querySelectorAll('.header-action')].find(e => e.textContent.trim() === '☰');
    if (el) el.click();
  });
  await sleep(1200);
  await page.screenshot({ path: OUT + '02-menu-drawer.png' });
  console.log('saved 02-menu-drawer.png');

  // 03 快速翻译
  await shot(page, '/translate', '03-translate.png', { wait: 2200 });
  // 04 文本记忆
  await shot(page, '/text-memory', '04-text-memory.png', { wait: 2800 });
  // 05 数字记忆
  await shot(page, '/number-memory', '05-number-memory.png', { wait: 2200 });
  // 06 记忆宫殿
  await shot(page, '/memory-palace', '06-memory-palace.png', { wait: 2500 });
  // 07 知识库（默认停在「数理化」，切到「桩库」才看得到已导入的包）
  await shot(page, '/knowledge-memory', '07-knowledge.png', { wait: 1200 });
  await page.evaluate(() => {
    const el = [...document.querySelectorAll('.category-chip')].find(e => e.textContent.includes('桩库'));
    if (el) el.click();
  });
  await sleep(2600);
  await page.screenshot({ path: OUT + '07-knowledge.png' });
  await page.screenshot({ path: path.resolve(__dirname, '../../images/知识库视图.png') });
  console.log('saved 07-knowledge.png (桩库 tab)');
  // 08 快捷键记忆
  await shot(page, '/shortcut-memory', '08-shortcut.png', { wait: 2200 });
  // 09 记忆测试
  await shot(page, '/memory', '09-memory-test.png', { wait: 2200 });

  // 10 设置抽屉
  await page.goto(BASE + '#/word', { waitUntil: 'networkidle2' });
  await page.reload({ waitUntil: 'networkidle2' });
  await sleep(1500);
  await page.evaluate(() => {
    const el = [...document.querySelectorAll('.header-action')].find(e => e.textContent.trim() === '⋯');
    if (el) el.click();
  });
  await sleep(1500);
  await page.screenshot({ path: OUT + '10-settings.png' });
  console.log('saved 10-settings.png');

  // 11 拼写练习
  await shot(page, '/dictation', '11-dictation.png', { wait: 2200 });
  // 12 音标学习
  await shot(page, '/phonetic-memory', '12-phonetic.png', { wait: 2200 });
  // 13 句子库
  await shot(page, '/sentences', '13-sentences.png', { wait: 2200 });
  // 14 字母映射
  await shot(page, '/letter-memory', '14-letter-memory.png', { wait: 2200 });
  // 15 打卡
  await shot(page, '/sign', '15-sign.png', { wait: 2500 });
  // 16 词集
  await shot(page, '/word-book', '16-word-book.png', { wait: 2500 });
  // 16b 词集学习页
  await shot(page, '/word-book/page/wb_page_demo', '16b-word-book-page.png', { wait: 2500 });

  // 17 同步对话框（☰ → 同步与备份）
  await page.goto(BASE + '#/word', { waitUntil: 'networkidle2' });
  await page.reload({ waitUntil: 'networkidle2' });
  await sleep(1500);
  await page.evaluate(() => {
    const el = [...document.querySelectorAll('.header-action')].find(e => e.textContent.trim() === '☰');
    if (el) el.click();
  });
  await sleep(800);
  await page.evaluate(() => {
    const el = [...document.querySelectorAll('.d-item, span, div')]
      .find(e => e.children.length === 0 && e.textContent.includes('同步与备份'));
    if (el) el.click();
  });
  await sleep(1800);
  await page.screenshot({ path: OUT + '17-sync.png' });
  console.log('saved 17-sync.png');

  console.log('LOGS:\n' + logs.slice(-40).join('\n'));
  await browser.close();
}

main().catch(e => { console.error('FATAL', e); process.exit(1); });
