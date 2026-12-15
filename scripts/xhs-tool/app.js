/* 古诗闯关 · 慢记 —— 小红书小工具经典脚本（ES2017 / Chrome 61 基线） */
(function () {
  'use strict';

  var POEMS = window.POEMS || [];
  var LEVEL_SIZE = 5;
  var MAX_LIVES = 3;
  var RECENT_MAX = 40;
  var BEST_KEY = 'xhs_poem_best_level';

  var recent = [];
  var round = [];
  var level = 1;
  var qInLevel = 0;
  var lives = MAX_LIVES;
  var correct = 0;
  var asked = 0;
  var wrong = [];
  var locked = false;
  var timer = null;
  var picked = [];
  var lbCache = { at: 0, list: null, mine: null };

  /* 前几关只出课本高频篇目，避免一上来就抽到冷门诗 */
  var HOT_TITLES = {
    '长歌行': 1, '江南': 1, '石灰吟': 1, '临江仙·滚滚长江东逝水': 1, '明日歌': 1,
    '己亥杂诗·其五': 1, '己亥杂诗·其二百二十': 1, '竹石': 1, '村居': 1, '所见': 1, '苔': 1,
    '游山西村': 1, '过零丁洋': 1, '书愤': 1, '观书有感·其一': 1, '题临安邸': 1,
    '游园不值': 1, '乡村四月': 1, '泊船瓜洲': 1, '题西林壁': 1, '惠崇春江晚景': 1,
    '饮湖上初晴后雨': 1, '示儿': 1, '十一月四日风雨大作': 1, '小池': 1,
    '晓出净慈寺送林子方': 1, '夏日绝句': 1, '登飞来峰': 1, '梅花': 1, '宿新市徐公店': 1,
    '春日': 1, '四时田园杂兴·其三十一': 1, '稚子弄冰': 1, '元日': 1,
    '静夜思': 1, '春望': 1, '登高': 1, '赋得古原草送别': 1, '登鹳雀楼': 1,
    '出塞': 1, '送元二使安西': 1, '江雪': 1, '春晓': 1, '望岳': 1, '黄鹤楼': 1,
    '山居秋暝': 1, '无题·相见时难别亦难': 1, '泊秦淮': 1, '酬乐天扬州初逢席上见赠': 1,
    '登幽州台歌': 1, '使至塞上': 1, '锦瑟': 1, '钱塘湖春行': 1, '送杜少府之任蜀州': 1,
    '早发白帝城': 1, '望天门山': 1, '闻王昌龄左迁龙标遥有此寄': 1, '游子吟': 1,
    '赤壁': 1, '江南春': 1, '夜雨寄北': 1, '雁门太守行': 1, '枫桥夜泊': 1,
    '回乡偶书': 1, '咏柳': 1, '凉州词': 1, '滁州西涧': 1, '望庐山瀑布': 1, '别董大': 1,
    '乐游原': 1, '嫦娥': 1, '贾生': 1, '九月九日忆山东兄弟': 1, '相思': 1,
    '过华清宫绝句': 1, '山行': 1, '滕王阁诗': 1, '乌衣巷': 1, '竹枝词': 1,
    '离思·其四': 1, '塞下曲': 1, '逢雪宿芙蓉山主人': 1, '悯农二首': 1, '寻隐者不遇': 1,
    '蜀相': 1, '秋兴八首·其一': 1, '登金陵凤凰台': 1, '凉州词·黄河远上': 1,
    '春夜喜雨': 1, '江南逢李龟年': 1, '闻官军收河南河北': 1, '旅夜书怀': 1,
    '登岳阳楼': 1, '月夜忆舍弟': 1, '绝句四首·其三': 1, '客至': 1,
    '江畔独步寻花七绝句·其六': 1, '古朗月行': 1, '独坐敬亭山': 1, '赠汪伦': 1,
    '黄鹤楼送孟浩然之广陵': 1, '渡荆门送别': 1, '送友人': 1, '子夜吴歌·秋歌': 1,
    '塞下曲六首·其一': 1, '秋浦歌十七首·其十五': 1, '峨眉山月歌': 1, '春夜洛城闻笛': 1,
    '鹿柴': 1, '竹里馆': 1, '鸟鸣涧': 1, '画': 1, '杂诗三首·其二': 1, '蝉': 1,
    '秋夕': 1, '清明': 1, '寄扬州韩绰判官': 1, '题乌江亭': 1, '九日齐山登高': 1,
    '大林寺桃花': 1, '暮江吟': 1, '问刘十九': 1, '池上': 1, '忆江南': 1,
    '邯郸冬至夜思家': 1, '芙蓉楼送辛渐': 1, '从军行七首·其四': 1,
    '早春呈水部张十八员外': 1, '过故人庄': 1, '宿建德江': 1, '次北固山下': 1,
    '题破山寺后禅院': 1, '寒食': 1, '题都城南庄': 1, '望月怀远': 1, '望洞庭': 1,
    '望洞庭湖赠张丞相': 1, '登科后': 1, '春江花月夜（其一）': 1
  };
  var hotPoolCache = null;

  function hotPool() {
    if (hotPoolCache) return hotPoolCache;
    hotPoolCache = [];
    for (var i = 0; i < POEMS.length; i++) {
      if (HOT_TITLES[POEMS[i].t]) hotPoolCache.push(i);
    }
    return hotPoolCache;
  }

  var $progress = document.getElementById('progress');
  var $count = document.getElementById('count');
  var $scoreBar = document.getElementById('scoreBar');
  var $timerBar = document.getElementById('timerBar');
  var $tag = document.getElementById('tag');
  var $source = document.getElementById('source');
  var $prompt = document.getElementById('prompt');
  var $verse = document.getElementById('verse');
  var $order = document.getElementById('order');
  var $slots = document.getElementById('slots');
  var $undo = document.getElementById('undo');
  var $options = document.getElementById('options');
  var $tip = document.getElementById('tip');
  var $quiz = document.getElementById('quiz');
  var $result = document.getElementById('result');
  var $score = document.getElementById('score');
  var $level = document.getElementById('level');
  var $desc = document.getElementById('desc');
  var $best = document.getElementById('best');
  var $lbList = document.getElementById('lbList');
  var $lbSheet = document.getElementById('lbSheet');
  var $lbMask = document.getElementById('lbMask');
  var $lbClose = document.getElementById('lbClose');
  var $lbEntry = document.getElementById('lbEntry');
  var $wrongList = document.getElementById('wrongList');
  var $again = document.getElementById('again');
  var $levelUp = document.getElementById('levelUp');
  var $hurt = document.getElementById('hurt');

  function shuffle(list) {
    var arr = list.slice();
    for (var i = arr.length - 1; i > 0; i--) {
      var j = Math.floor(Math.random() * (i + 1));
      var t = arr[i];
      arr[i] = arr[j];
      arr[j] = t;
    }
    return arr;
  }

  function len(text) {
    return Array.from(text).length;
  }

  function escapeHtml(str) {
    return String(str).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  function pickOthers(answer, pool, count) {
    var out = [];
    var seen = {};
    seen[answer] = true;
    var arr = shuffle(pool);
    for (var i = 0; i < arr.length && out.length < count; i++) {
      var v = arr[i];
      if (!v || seen[v]) continue;
      seen[v] = true;
      out.push(v);
    }
    return out;
  }

  function authorsPool() {
    var out = [];
    for (var i = 0; i < POEMS.length; i++) out.push(POEMS[i].a);
    return out;
  }

  function titlesPool() {
    var out = [];
    for (var i = 0; i < POEMS.length; i++) out.push(POEMS[i].t);
    return out;
  }

  function linePool(excludeIdx, charLen) {
    var out = [];
    for (var i = 0; i < POEMS.length; i++) {
      if (i === excludeIdx) continue;
      var ls = POEMS[i].l;
      for (var j = 0; j < ls.length; j++) {
        if (!charLen || len(ls[j]) === charLen) out.push(ls[j]);
      }
    }
    return out;
  }

  function makeNext(poemIdx, n) {
    var poem = POEMS[poemIdx];
    var lines = poem.l;
    var i = Math.floor(Math.random() * (lines.length - 1));
    var answer = lines[i + 1];
    var opts = [answer].concat(pickOthers(answer, linePool(poemIdx, len(answer)), (n || 4) - 1));
    return {
      kind: 'next',
      label: '补全下句',
      source: poem.t + ' · ' + poem.a,
      pre: lines[i] + '，',
      post: '。',
      answer: answer,
      options: opts,
      review: lines[i] + '，□。'
    };
  }

  function makeChar(poemIdx, n) {
    var poem = POEMS[poemIdx];
    var lines = poem.l;
    var li = Math.floor(Math.random() * lines.length);
    var chars = Array.from(lines[li]);
    var cj = Math.floor(Math.random() * chars.length);
    var ans = chars[cj];
    var pre = chars.slice(0, cj).join('');
    var post = chars.slice(cj + 1).join('');
    var charPool = [];
    for (var li2 = 0; li2 < lines.length; li2++) {
      var cs = Array.from(lines[li2]);
      for (var q = 0; q < cs.length; q++) charPool.push(cs[q]);
    }
    return {
      kind: 'char',
      label: '单字填空',
      source: poem.t + ' · ' + poem.a,
      pre: pre,
      post: post,
      answer: ans,
      options: [ans].concat(pickOthers(ans, charPool, (n || 4) - 1)),
      review: pre + '□' + post
    };
  }

  function makeOrder(poemIdx) {
    var poem = POEMS[poemIdx];
    var lines = poem.l;
    if (lines.length < 4) return makeNext(poemIdx);
    var start = Math.floor(Math.random() * (lines.length - 3));
    var seq = lines.slice(start, start + 4);
    return {
      kind: 'order',
      label: '句子排序',
      source: poem.t + ' · ' + poem.a,
      prompt: '按正确顺序点选这四句',
      fragments: shuffle(seq),
      correctOrder: seq,
      answer: seq.join('，'),
      options: [],
      review: '正确顺序：' + seq.join('，')
    };
  }

  function makeAuthor(poemIdx, n) {
    var poem = POEMS[poemIdx];
    var lines = poem.l;
    var start = Math.floor(Math.random() * Math.max(1, lines.length - 1));
    var shown = lines.slice(start, Math.min(start + 2, lines.length)).join('，');
    return {
      kind: 'author',
      label: '猜作者',
      source: '这两句诗是谁写的？',
      prompt: '',
      verseText: shown,
      answer: poem.a,
      options: [poem.a].concat(pickOthers(poem.a, authorsPool(), (n || 4) - 1)),
      review: shown
    };
  }

  function makeTitle(poemIdx, n) {
    var poem = POEMS[poemIdx];
    var lines = poem.l;
    var start = Math.floor(Math.random() * Math.max(1, lines.length - 1));
    var shown = lines.slice(start, Math.min(start + 2, lines.length)).join('，');
    return {
      kind: 'title',
      label: '猜诗名',
      source: '这两句诗出自哪一首？',
      prompt: '',
      verseText: shown,
      answer: poem.t,
      options: [poem.t].concat(pickOthers(poem.t, titlesPool(), (n || 4) - 1)),
      review: shown
    };
  }

  function makeIntruder(poemIdx) {
    var poem = POEMS[poemIdx];
    var lines = poem.l;
    if (lines.length < 4) return makeNext(poemIdx);
    var start = Math.floor(Math.random() * (lines.length - 3));
    var host = lines.slice(start, start + 3);
    var own = {};
    for (var i = 0; i < lines.length; i++) own[lines[i]] = true;
    var foreignPool = linePool(poemIdx, len(host[1])).filter(function (l) { return !own[l]; });
    if (!foreignPool.length) {
      foreignPool = linePool(poemIdx, 0).filter(function (l) { return !own[l]; });
    }
    var foreign = foreignPool[Math.floor(Math.random() * foreignPool.length)];
    return {
      kind: 'intruder',
      label: '找混入句',
      source: '《' + poem.t + '》· ' + poem.a,
      prompt: '下面哪一句不是这首里的？',
      answer: foreign,
      options: shuffle(host.concat(foreign)),
      review: '混入的是：' + foreign
    };
  }

  var BUILDERS = {
    next: makeNext,
    char: makeChar,
    order: makeOrder,
    author: makeAuthor,
    title: makeTitle,
    intruder: makeIntruder
  };

  function typesForLevel() {
    var pool;
    if (level <= 2) pool = ['char', 'char', 'char', 'char', 'char'];
    else if (level === 3) pool = ['char', 'char', 'char', 'char', 'next'];
    else if (level === 4) pool = ['char', 'char', 'char', 'next', 'next'];
    else if (level === 5) pool = ['char', 'char', 'next', 'next', 'next'];
    else if (level === 6) pool = ['char', 'next', 'next', 'order', 'order'];
    else if (level === 7) pool = ['char', 'next', 'order', 'author', 'next'];
    else if (level === 8) pool = ['next', 'char', 'order', 'author', 'title'];
    else pool = ['next', 'char', 'order', 'author', 'title', 'intruder'];
    return shuffle(pool).slice(0, LEVEL_SIZE);
  }

  function optionCount() {
    return level <= 2 ? 3 : 4;
  }

  function takePoems(n) {
    var pool;
    if (level <= 5) {
      pool = hotPool();
    } else if (level <= 7 && Math.random() < 0.6) {
      pool = hotPool();
    } else {
      pool = [];
      for (var a = 0; a < POEMS.length; a++) pool.push(a);
    }
    var candidates = [];
    for (var i = 0; i < pool.length; i++) {
      if (recent.indexOf(pool[i]) < 0) candidates.push(pool[i]);
    }
    if (candidates.length < n) {
      candidates = pool.slice();
      if (pool.length === POEMS.length) recent = [];
    }
    var chosen = shuffle(candidates).slice(0, n);
    recent = recent.concat(chosen);
    if (recent.length > RECENT_MAX) recent = recent.slice(recent.length - RECENT_MAX);
    return chosen;
  }

  function buildLevel() {
    var types = typesForLevel();
    var poems = takePoems(types.length);
    round = [];
    for (var k = 0; k < types.length; k++) {
      round.push(BUILDERS[types[k]](poems[k], optionCount()));
    }
  }

  function limitFor(kind) {
    var base = Math.max(18, 25 - Math.floor((level - 1) / 2));
    return (kind === 'order' ? base + 5 : base) * 1000;
  }

  function hearts() {
    var out = '';
    for (var i = 0; i < MAX_LIVES; i++) out += i < lives ? '♥' : '♡';
    return out;
  }

  function updateBar() {
    $count.textContent = '第 ' + level + ' 关 · ' + (qInLevel + 1) + '/' + LEVEL_SIZE;
    $progress.style.width = ((qInLevel / LEVEL_SIZE) * 100) + '%';
    $scoreBar.textContent = hearts();
  }

  function replay(node, cls) {
    node.classList.remove(cls);
    void node.offsetWidth;
    node.classList.add(cls);
  }

  function showHurt() {
    replay($hurt, 'show');
    replay($scoreBar, 'hit');
    replay($quiz, 'shake');
  }

  function startTimer(limit) {
    stopTimer();
    var ms = limit || 15000;
    var remain = ms;
    $timerBar.style.transform = 'scaleX(1)';
    $timerBar.style.background = '';
    timer = setInterval(function () {
      remain -= 50;
      $timerBar.style.transform = 'scaleX(' + (Math.max(remain, 0) / ms) + ')';
      if (remain <= 5000) $timerBar.style.background = '#c0893f';
      if (remain <= 0) {
        stopTimer();
        timeout();
      }
    }, 50);
  }

  function stopTimer() {
    if (timer) {
      clearInterval(timer);
      timer = null;
    }
  }

  var PRAISE = [
    '诗仙附体！这波稳得离谱',
    '李白看了都得给你让座',
    '题库已经被你盘出包浆',
    '这记忆力，建议直接保送中文系',
    '杜甫看完当场想跟你结拜',
    '杀疯了！这几关对你只是热身',
    '大脑开挂实锤，建议查查外挂',
    '才高八斗，手速都快跟不上脑子了',
    '腹有诗书气自华，说的就是你',
    '恐怖如斯，唐诗三百首没白背',
    '诗词界扫地僧，深藏不露',
    '隔壁苏轼已经站起来鼓掌了',
    '这也太强了，阅卷老师想给你加鸡腿',
    '你不是在闯关，是在开诗词个唱',
    '稳得像提前看过答案，太离谱了'
  ];
  var lastPraise = -1;

  function showLevelClear(cleared) {
    var i = Math.floor(Math.random() * PRAISE.length);
    if (i === lastPraise) i = (i + 1) % PRAISE.length;
    lastPraise = i;
    $levelUp.innerHTML = '第 ' + cleared + ' 关通过' +
      '<div class="praise">' + PRAISE[i] + '</div>' +
      '<div class="sub">下一关更难，准备好了吗？</div>' +
      '<button class="go" type="button">准备好了，放马过来</button>';
    $levelUp.classList.add('show');
    $levelUp.querySelector('.go').addEventListener('click', function () {
      $levelUp.classList.remove('show');
      render();
    });
  }

  function resetView() {
    $options.innerHTML = '';
    $options.classList.remove('hide', 'three');
    $order.classList.add('hide');
    $slots.innerHTML = '';
    $prompt.classList.add('hide');
    $verse.classList.remove('hide');
    $verse.innerHTML = '';
    $tip.textContent = '';
    picked = [];
  }

  function render() {
    var q = round[qInLevel];
    locked = false;
    resetView();
    updateBar();
    $tag.textContent = q.label;
    $source.textContent = q.source;

    if (q.kind === 'next' || q.kind === 'char') {
      $verse.innerHTML = escapeHtml(q.pre) + '<span class="blank" id="blank"></span>' + escapeHtml(q.post);
    } else if (q.kind === 'author' || q.kind === 'title') {
      if (q.prompt) {
        $prompt.textContent = q.prompt;
        $prompt.classList.remove('hide');
      }
      $verse.textContent = q.verseText;
    } else if (q.kind === 'intruder') {
      $prompt.textContent = q.prompt;
      $prompt.classList.remove('hide');
      $verse.classList.add('hide');
    } else if (q.kind === 'order') {
      $prompt.textContent = q.prompt;
      $prompt.classList.remove('hide');
      $verse.classList.add('hide');
      $order.classList.remove('hide');
      renderSlots();
    }

    if (q.kind === 'order') {
      q.fragments.forEach(function (frag) {
        var btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'opt';
        btn.textContent = frag;
        btn.addEventListener('click', function () { pickFragment(btn, frag); });
        $options.appendChild(btn);
      });
    } else {
      shuffle(q.options).forEach(function (opt) {
        var btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'opt';
        btn.textContent = opt;
        btn.addEventListener('click', function () { choose(btn, opt); });
        $options.appendChild(btn);
      });
    }
    if ($options.children.length === 3) $options.classList.add('three');

    startTimer(limitFor(q.kind));
  }

  function renderSlots() {
    $slots.innerHTML = '';
    if (!picked.length) {
      var ph = document.createElement('div');
      ph.className = 'placeholder';
      ph.textContent = '点下面的句子，按顺序排';
      $slots.appendChild(ph);
      return;
    }
    picked.forEach(function (item, i) {
      var div = document.createElement('div');
      div.className = 'slot';
      div.textContent = (i + 1) + '. ' + item.text;
      $slots.appendChild(div);
    });
  }

  function pickFragment(btn, frag) {
    if (locked) return;
    btn.disabled = true;
    btn.classList.add('picked');
    picked.push({ text: frag, btn: btn });
    renderSlots();
    if (picked.length === round[qInLevel].fragments.length) {
      locked = true;
      setTimeout(checkOrder, 200);
    }
  }

  function checkOrder() {
    stopTimer();
    var q = round[qInLevel];
    var mine = picked.map(function (p) { return p.text; }).join('，');
    var right = mine === q.correctOrder.join('，');
    asked += 1;
    if (right) {
      correct += 1;
      $tip.textContent = '答对了';
    } else {
      lives -= 1;
      updateBar();
      showHurt();
      $tip.textContent = '正确顺序：' + q.correctOrder.join('，');
      pushWrong(q);
    }
    setTimeout(right ? advance : afterWrong, right ? 700 : 1800);
  }

  function pushWrong(q) {
    if (q.kind === 'intruder') {
      wrong.push({ kind: q.label, q: q.source, a: q.review, source: '' });
    } else if (q.kind === 'author' || q.kind === 'title') {
      wrong.push({ kind: q.label, q: q.review, a: q.answer, source: '' });
    } else {
      wrong.push({ kind: q.label, q: q.review, a: q.answer, source: q.source });
    }
  }

  function markAnswer(state) {
    var q = round[qInLevel];
    if (q.kind === 'order') return;
    var blank = document.getElementById('blank');
    if (blank) {
      blank.textContent = q.answer;
      blank.className = 'blank ' + state;
    }
    Array.prototype.forEach.call($options.children, function (el) {
      el.disabled = true;
      if (el.textContent === q.answer) el.classList.add('ok');
    });
  }

  function choose(btn, opt) {
    if (locked) return;
    locked = true;
    stopTimer();
    var q = round[qInLevel];
    var right = opt === q.answer;
    asked += 1;

    if (right) {
      correct += 1;
      markAnswer('ok');
      $tip.textContent = '答对了';
      setTimeout(advance, 700);
    } else {
      btn.classList.add('bad');
      markAnswer('bad');
      lives -= 1;
      updateBar();
      showHurt();
      $tip.textContent = '正确答案：' + q.answer;
      pushWrong(q);
      setTimeout(afterWrong, 1400);
    }
  }

  function timeout() {
    if (locked) return;
    locked = true;
    var q = round[qInLevel];
    asked += 1;
    lives -= 1;
    updateBar();
    showHurt();
    if (q.kind === 'order') {
      $tip.textContent = '超时，正确顺序：' + q.correctOrder.join('，');
      pushWrong(q);
    } else {
      markAnswer('bad');
      $tip.textContent = '超时，正确答案：' + q.answer;
      pushWrong(q);
    }
    setTimeout(afterWrong, 1600);
  }

  function afterWrong() {
    if (lives <= 0) finish();
    else advance();
  }

  function advance() {
    if (lives <= 0) {
      finish();
      return;
    }
    qInLevel += 1;
    if (qInLevel >= round.length) {
      level += 1;
      qInLevel = 0;
      buildLevel();
      showLevelClear(level - 1);
      return;
    }
    render();
  }

  var bestCache = 0;

  /* 容器 Storage 是唯一持久化方案；SDK 缺失时只留在内存，不回退浏览器存储 */
  function readBest() {
    return bestCache;
  }

  function writeBest(v) {
    if (!(v > bestCache)) return;
    bestCache = v;
    var api = lbApi();
    if (!api || typeof api.setStorage !== 'function') return;
    try {
      var p = api.setStorage({ key: BEST_KEY, data: String(v) });
      if (p && p.catch) p.catch(function () {});
    } catch (e) {}
  }

  function loadBest() {
    var api = lbApi();
    if (!api || typeof api.getStorage !== 'function') return;
    try {
      var p = api.getStorage({ key: BEST_KEY });
      if (!p || typeof p.then !== 'function') return;
      p.then(function (res) {
        var v = parseInt(res && res.data, 10);
        if (isFinite(v) && v > bestCache) bestCache = v;
      }).catch(function () {});
    } catch (e) {}
  }

  function verdict() {
    if (level >= 12) return '古诗底子相当扎实';
    if (level >= 8) return '记得比多数人牢';
    if (level >= 5) return '底子不错';
    return '刚起步，再来一局';
  }

  function finish() {
    stopTimer();
    $progress.style.width = '100%';
    $quiz.classList.add('hide');
    $result.classList.remove('hide');
    $score.textContent = level;

    var best = readBest();
    if (level > best) {
      writeBest(level);
      best = level;
    }
    $best.textContent = '最高纪录：第 ' + best + ' 关';
    $level.textContent = verdict();
    $desc.textContent = '共答 ' + asked + ' 题，答对 ' + correct + ' 题' +
      (asked ? '，正确率 ' + Math.round((correct / asked) * 100) + '%' : '') + '。';

    $wrongList.innerHTML = '';
    if (wrong.length) {
      var title = document.createElement('h3');
      title.textContent = '错题回顾';
      $wrongList.appendChild(title);
      wrong.forEach(function (w) {
        var div = document.createElement('div');
        div.className = 'wrong-item';
        div.innerHTML = '<div class="k">' + escapeHtml(w.kind) + '</div>' +
          '<div class="q">' + escapeHtml(w.q) + '</div>' +
          '<div class="a">' + escapeHtml(w.a) + (w.source ? '　·　' + escapeHtml(w.source) : '') + '</div>';
        $wrongList.appendChild(div);
      });
    }

    $lbList.innerHTML = '';
    setupLeaderboard();
  }

  function lbApi() {
    var x = window.xhs;
    return x && x.miniTool ? x.miniTool : null;
  }

  function lbSupported() {
    var api = lbApi();
    return !!(api && typeof api.submitScore === 'function' &&
      typeof api.getRankList === 'function' && typeof api.getMyRank === 'function');
  }

  /* 关卡数 × 100 + 答对题数（封顶 99）作为榜单分数：
     榜单只回传数字分数，关卡数用 score / 100 还原，答对题数用于同关内排序。 */
  function gameScore() {
    return level * 100 + Math.min(correct, 99);
  }

  function levelOfScore(score) {
    var n = Math.floor(Number(score) / 100);
    return n > 0 ? n : 1;
  }

  var lbState = 'idle';

  function setupLeaderboard() {
    if (!lbSupported()) { lbState = 'unsupported'; return; }
    try {
      var p = lbApi().submitScore({ board: 1, score: gameScore() });
      lbState = 'ok';
      if (p && p.catch) p.catch(function (err) {
        var code = err && err.errCode;
        if (code === 1005 || code === 1006 || code === 10003) lbState = 'denied';
      });
    } catch (e) {
      lbState = 'unsupported';
    }
  }

  function lbMessage(text) {
    $lbList.innerHTML = '';
    var div = document.createElement('div');
    div.className = 'lb-empty';
    div.textContent = text;
    $lbList.appendChild(div);
  }

  function openBoard() {
    $lbSheet.classList.add('show');
    loadBoard();
  }

  function closeBoard() {
    $lbSheet.classList.remove('show');
  }

  function loadBoard() {
    if (!lbSupported()) {
      lbMessage('排行榜还是内测功能，当前版本暂不可用');
      return;
    }
    var now = Date.now();
    if (lbCache.list && now - lbCache.at < 60000) {
      renderBoard(lbCache.list, lbCache.mine);
      return;
    }
    lbMessage('加载中…');
    var api = lbApi();
    Promise.all([
      api.getRankList({ board: 1, period: 'all' }),
      api.getMyRank({ board: 1, period: 'all' })
    ]).then(function (res) {
      var list = (res[0] && res[0].data) || [];
      var mine = res[1] || null;
      lbCache = { at: Date.now(), list: list, mine: mine };
      renderBoard(list, mine);
    }).catch(function (err) {
      var code = err && err.errCode;
      if (code === 1005 || code === 1006 || code === 10003) {
        lbMessage('排行榜暂未开放，稍后再来');
        return;
      }
      lbMessage('榜单暂时不可用，稍后再试');
    });
  }

  function renderBoard(list, mine) {
    $lbList.innerHTML = '';
    if (!list.length) {
      var empty = document.createElement('div');
      empty.className = 'lb-empty';
      empty.textContent = '还没有人上榜，你可以是第一个';
      $lbList.appendChild(empty);
    }
    list.slice(0, 10).forEach(function (row, i) {
      var div = document.createElement('div');
      var mineRow = mine && mine.status === 'EXACT' && mine.rank === i + 1;
      div.className = 'lb-row' + (mineRow ? ' me' : '');
      div.innerHTML = '<span class="lb-rank">' + (i + 1) + '</span>' +
        '<span class="lb-name">' + escapeHtml(row.nickname || '诗友') + '</span>' +
        '<span class="lb-lv">第 ' + levelOfScore(row.score) + ' 关</span>';
      $lbList.appendChild(div);
    });
    var my = document.createElement('div');
    my.className = 'lb-me';
    if (mine && mine.status === 'EXACT') {
      my.textContent = '我的排名：第 ' + mine.rank + ' 名 · 第 ' + levelOfScore(mine.score || 0) + ' 关';
    } else if (mine && mine.status === 'OVER_LIMIT') {
      my.textContent = '我的排名：500 名以外';
    } else {
      my.textContent = '本期还没有你的成绩';
    }
    $lbList.appendChild(my);
  }

  function startGame() {
    level = 1;
    qInLevel = 0;
    lives = MAX_LIVES;
    correct = 0;
    asked = 0;
    wrong = [];
    picked = [];
    lbCache = { at: 0, list: null, mine: null };
    $result.classList.add('hide');
    $quiz.classList.remove('hide');
    buildLevel();
    render();
  }

  $again.addEventListener('click', startGame);
  $lbEntry.addEventListener('click', openBoard);
  $lbClose.addEventListener('click', closeBoard);
  $lbMask.addEventListener('click', closeBoard);
  $undo.addEventListener('click', function () {
    if (locked || !picked.length) return;
    var last = picked.pop();
    last.btn.disabled = false;
    last.btn.classList.remove('picked');
    renderSlots();
  });

  if (POEMS.length < 4) {
    $source.textContent = '题库加载失败';
    $verse.textContent = '请重新打开小工具。';
    return;
  }

  loadBest();
  startGame();
})();
