#!/usr/bin/env node
/**
 * 专注窗（focus.html）行为 E2E：锁定隐藏、白噪音、会话续接、自定义快捷键、溢出滚动条。
 *
 * 用法：
 *   node scripts/e2e/focus-window.cjs                 # 测 public/focus.html（源码）
 *   node scripts/e2e/focus-window.cjs --dist dist     # 测构建产物
 *   node scripts/e2e/focus-window.cjs --chrome /path/to/chrome
 * 退出码 = 失败项数。
 */
const http = require('http')
const fs = require('fs')
const path = require('path')

const args = process.argv.slice(2)
const argVal = (name, fallback) => {
  const i = args.indexOf(`--${name}`)
  return i >= 0 && args[i + 1] ? args[i + 1] : fallback
}

const SRC_DIR = path.resolve(__dirname, '../../public')
const DIST_ARG = argVal('dist', '')
const DIST_DIR = DIST_ARG ? path.resolve(process.cwd(), DIST_ARG) : ''

/** 静态文件服务：focus.html 依赖同目录的 lang-core.js / md5.min.js */
function serve(dir) {
  const types = {
    '.html': 'text/html; charset=utf-8',
    '.js': 'text/javascript; charset=utf-8',
    '.css': 'text/css; charset=utf-8',
    '.json': 'application/json; charset=utf-8',
    '.svg': 'image/svg+xml',
  }
  const server = http.createServer((req, res) => {
    const rel = decodeURIComponent((req.url || '/').split('?')[0]).replace(/^\/+/, '') || 'focus.html'
    const file = path.resolve(dir, rel)
    if (!file.startsWith(path.resolve(dir) + path.sep)) {
      res.writeHead(403)
      return res.end('forbidden')
    }
    fs.readFile(file, (err, data) => {
      if (err) {
        res.writeHead(404)
        return res.end('not found')
      }
      res.writeHead(200, { 'content-type': types[path.extname(file)] || 'application/octet-stream' })
      res.end(data)
    })
  })
  return new Promise(resolve => server.listen(0, '127.0.0.1', () => resolve(server)))
}

const NOW = Date.now()
const WORDS = ['alpha', 'bravo', 'charlie'].map((text, i) => ({
  _id: `w${i + 1}`,
  text,
  explains: [`释义${i + 1}`],
  level: 5,
  learnDate: new Date(NOW - 10 * 86400000).toISOString(),
  ctime: new Date(NOW - 10 * 86400000).toISOString(),
}))
const CHUNK = {
  _id: 'slowly-record-wordbank-chunk-v2:bank1:0',
  type: 'wordbank-chunk',
  bankId: 'bank1',
  chunkIndex: 0,
  words: WORDS,
}

/** 模拟 uTools 宿主：只提供词库分片，其他 API 一律 no-op；可预置 sr-shortcuts 并挂钩 window.close */
async function stubHost(page, snapshot, shortcutsRaw, extraDocs) {
  await page.evaluateOnNewDocument((chunk, snap, sc, extra) => {
    const docs = { [chunk._id]: chunk, ...(extra || {}) }
    window.__docs = docs
    window.__sentActions = []
    const db = {
      get: id => docs[id] || null,
      put: doc => { docs[doc._id] = doc; return { ok: true, rev: '1' } },
      allDocs: () => Object.values(docs),
      remove: () => ({ ok: true }),
    }
    window.utools = new Proxy({
      db,
      sendToParent: (channel, data) => window.__sentActions.push({ channel, data }),
    }, {
      get(target, prop) {
        if (prop in target) return target[prop]
        return () => undefined
      },
    })
    localStorage.setItem('slowly-record-current-wordbank', 'bank1')
    if (snap) localStorage.setItem('slowly-record-focus-session', JSON.stringify(snap))
    if (sc !== null && sc !== undefined) localStorage.setItem('sr-shortcuts', sc)
    window.__closeCalls = 0
    window.close = () => { window.__closeCalls++ }
  }, CHUNK, snapshot, shortcutsRaw === undefined ? null : shortcutsRaw, extraDocs || null)
}

(async () => {
  let puppeteer
  try {
    puppeteer = require('puppeteer')
  } catch {
    console.error('[focus-e2e] 未安装 puppeteer')
    process.exit(2)
  }

  const dir = DIST_DIR
  if (dir && !fs.existsSync(path.join(dir, 'focus.html'))) {
    console.error(`[focus-e2e] 产物不存在：${path.join(dir, 'focus.html')}，请先构建`)
    process.exit(2)
  }
  const root = dir || SRC_DIR
  const server = await serve(root)
  const port = server.address().port
  const base = `http://127.0.0.1:${port}/focus.html`

  const executablePath = argVal('chrome', process.env.PUPPETEER_EXECUTABLE_PATH || undefined)
  let browser
  try {
    browser = await puppeteer.launch({
      headless: 'new',
      executablePath,
      args: ['--no-sandbox', '--disable-dev-shm-usage'],
    })
  } catch (e) {
    console.error('[focus-e2e] Chromium 启动失败：' + e.message)
    console.error('[focus-e2e] 可先执行：npx puppeteer browsers install chrome')
    server.close()
    process.exit(2)
  }

  const results = []
  const check = (name, ok, detail) => {
    results.push({ name, ok })
    console.log(`${ok ? '  ✓' : '  ✗'} ${name}${detail ? ' — ' + detail : ''}`)
  }
  const newPage = async () => {
    const context = await browser.createBrowserContext()
    const page = await context.newPage()
    const pageErrors = []
    page.on('pageerror', err => pageErrors.push(String(err).slice(0, 200)))
    return { page, pageErrors, context }
  }
  const open = async (page, query = '') => {
    await page.goto(base + query, { waitUntil: 'load' })
    await new Promise(r => setTimeout(r, 900))
  }
  const pressCombo = async (page, modifiers, key) => {
    for (const mod of modifiers) await page.keyboard.down(mod)
    await page.keyboard.press(key)
    for (const mod of [...modifiers].reverse()) await page.keyboard.up(mod)
    await new Promise(r => setTimeout(r, 60))
  }
  const stateOf = page => page.evaluate(() => ({
    counter: document.getElementById('counter').textContent,
    word: document.getElementById('word').textContent,
    level: typeof words !== 'undefined' && words[currentIndex] ? words[currentIndex].level : null,
    explains: document.getElementById('explains').style.display,
    locked: document.getElementById('app').classList.contains('locked'),
    closeCalls: window.__closeCalls,
    rememberedCalls: window.__rememberedCalls || 0,
    forgotCalls: window.__forgotCalls || 0,
    playCalls: window.__playCalls || 0,
    confirmCalls: window.__confirmCalls || 0,
  }))
  const instrumentActions = page => page.evaluate(() => {
    window.__rememberedCalls = 0
    window.__forgotCalls = 0
    window.__playCalls = 0
    window.__confirmCalls = 0
    const origRemembered = window.markRemembered
    const origForgot = window.markForgot
    const origPlay = window.playAudio
    window.markRemembered = function(...args) { window.__rememberedCalls++; return origRemembered.apply(this, args) }
    window.markForgot = function(...args) { window.__forgotCalls++; return origForgot.apply(this, args) }
    window.playAudio = function(...args) { window.__playCalls++; return origPlay.apply(this, args) }
    window.confirm = () => { window.__confirmCalls++; return false }
  })

  // ===== 1. 锁定后只保留解锁按钮 =====
  console.log('\n[1/3] 锁定隐藏')
  {
    const { page, pageErrors, context } = await newPage()
    await stubHost(page, null, null, {
      'user-set-legacy': { _id: 'user-set-legacy', _rev: '1-old', focusMode: {} },
      'user-set': { _id: 'user-set', _rev: '1-fixed', focusMode: {} },
    })
    await open(page)
    await page.click('#btn-lock')
    await new Promise(r => setTimeout(r, 80))
    const lockAction = await page.evaluate(() => ({
      fixedPending: window.__docs['user-set']?.focusMode?.pendingAction || null,
      legacyPending: window.__docs['user-set-legacy']?.focusMode?.pendingAction || null,
      sent: window.__sentActions,
    }))
    check('多 user-set 文档时锁定动作写入固定文档并发送 IPC',
      lockAction.fixedPending?.payload?.locked === true && !lockAction.legacyPending &&
      lockAction.sent.some(a => a.channel === 'setLocked' && a.data?.payload?.locked === true && a.data?.source === 'word'),
      JSON.stringify(lockAction))
    await page.evaluate(() => {
      window.__sentActions.length = 0
      window.dispatchEvent(new Event('blur'))
    })
    await new Promise(r => setTimeout(r, 1100))
    const blurActions = await page.evaluate(() => window.__sentActions)
    check('锁定后主窗口唤起导致专注窗失焦时不抢回焦点',
      !blurActions.some(a => a.channel === 'focusLockWindow'), JSON.stringify(blurActions))
    await page.mouse.move(100, 80)
    await new Promise(r => setTimeout(r, 80))
    const contentActions = await page.evaluate(() => window.__sentActions.splice(0))
    await page.mouse.move(100, 5)
    await new Promise(r => setTimeout(r, 80))
    const topActions = await page.evaluate(() => window.__sentActions.splice(0))
    check('鼠标进入内容区/顶部按钮区时子窗口主动切换穿透',
      contentActions.some(a => a.channel === 'setMouseIgnore' && a.data?.payload?.ignore === true) &&
      topActions.some(a => a.channel === 'setMouseIgnore' && a.data?.payload?.ignore === false),
      JSON.stringify({ contentActions, topActions }))
    check('多文档锁定场景无运行时错误', pageErrors.length === 0, pageErrors.join(' | '))
    await context.close()
  }
  {
    const { page, pageErrors, context } = await newPage()
    await open(page)
    const display = () => page.evaluate(() => {
      const d = sel => {
        const el = document.querySelector(sel)
        return el ? getComputedStyle(el).display : 'MISSING'
      }
      return {
        close: d('.btn-close'), top: d('.btn-top'), edge: d('.btn-edge'),
        list: d('.btn-list'), spell: d('.btn-spell'), style: d('.btn-style'),
        opacityBar: d('.opacity-bar'), actions: d('.actions'), lock: d('.btn-lock'),
      }
    })
    const before = await display()
    check('锁定前控件可见', ['close', 'actions', 'opacityBar'].every(k => before[k] !== 'none'))

    await page.evaluate(() => document.getElementById('app').classList.add('locked'))
    const locked = await display()
    const hiddenKeys = ['close', 'top', 'edge', 'list', 'spell', 'style', 'opacityBar', 'actions']
    check('锁定后其余按钮全部隐藏', hiddenKeys.every(k => locked[k] === 'none'),
      hiddenKeys.map(k => `${k}=${locked[k]}`).join(', '))
    check('锁定后解锁按钮仍可见', locked.lock !== 'none' && locked.lock !== 'MISSING', `lock=${locked.lock}`)

    await page.evaluate(() => document.getElementById('app').classList.remove('locked'))
    const unlocked = await display()
    check('解锁后控件恢复', hiddenKeys.every(k => unlocked[k] !== 'none'))
    check('锁定场景无运行时错误', pageErrors.length === 0, pageErrors.join(' | '))
    await context.close()
  }

  // ===== 2. 白噪音（Web Audio 程序生成）=====
  console.log('\n[2/3] 白噪音')
  {
    const { page, pageErrors, context } = await newPage()
    await page.evaluateOnNewDocument(() => {
      const Ctx = window.AudioContext || window.webkitAudioContext
      window.__ctxs = []
      window.__gains = []
      window.__sources = []
      window.AudioContext = class extends Ctx {
        constructor(...a) { super(...a); window.__ctxs.push(this) }
        createGain() { const g = super.createGain(); window.__gains.push(g); return g }
        createBufferSource() { const s = super.createBufferSource(); window.__sources.push(s); return s }
      }
    })
    await open(page)
    const off = await page.evaluate(() => ({ ctxs: window.__ctxs.length }))
    check('未开启时不创建音频上下文', off.ctxs === 0)

    await page.evaluate(() => window.applyFocusStyleSettings({ whiteNoise: true, whiteNoiseVolume: 0.5 }))
    const on = await page.evaluate(() => {
      const ctx = window.__ctxs[window.__ctxs.length - 1]
      const gain = window.__gains[window.__gains.length - 1]
      const src = window.__sources[window.__sources.length - 1]
      return {
        ctxs: window.__ctxs.length,
        gain: gain.gain.value,
        loop: src.loop,
        seconds: src.buffer.length / src.buffer.sampleRate,
        state: ctx.state,
      }
    })
    check('开启后创建循环白噪音', on.ctxs === 1 && on.loop && Math.round(on.seconds) === 2,
      `ctx=${on.ctxs}, loop=${on.loop}, ${on.seconds}s, state=${on.state}`)
    check('音量按设置生效', Math.abs(on.gain - 0.5) < 0.01, `gain=${on.gain}`)

    await page.evaluate(() => window.applyFocusStyleSettings({ whiteNoise: false }))
    const muted = await page.evaluate(() => window.__gains[window.__gains.length - 1].gain.value)
    check('关闭后静音', muted === 0, `gain=${muted}`)

    await page.evaluate(() => window.applyFocusStyleSettings({ whiteNoise: true, whiteNoiseVolume: 0.9 }))
    const louder = await page.evaluate(() => window.__gains[window.__gains.length - 1].gain.value)
    check('调整音量生效', Math.abs(louder - 0.9) < 0.01, `gain=${louder}`)
    check('白噪音场景无运行时错误', pageErrors.length === 0, pageErrors.join(' | '))
    await context.close()
  }

  // ===== 3. 会话续接 =====
  console.log('\n[3/3] 会话续接')
  {
    const cases = [
      { name: '快照匹配时从上次的词继续', snap: { bankId: 'bank1', wordId: 'w2' }, expect: '2/3|bravo' },
      { name: '词库不匹配时从头开始', snap: { bankId: 'other', wordId: 'w2' }, expect: '1/3|alpha' },
      { name: '词 id 不存在时从头开始', snap: { bankId: 'bank1', wordId: 'gone' }, expect: '1/3|alpha' },
      { name: '快照过期（>7 天）从头开始', snap: { bankId: 'bank1', wordId: 'w2', ageMs: 8 * 86400000 }, expect: '1/3|alpha' },
      { name: '无快照时从头开始', snap: null, expect: '1/3|alpha' },
    ]
    for (const item of cases) {
      const { page, pageErrors, context } = await newPage()
      const snap = item.snap
        ? { bankId: item.snap.bankId, wordId: item.snap.wordId, savedAt: NOW - (item.snap.ageMs || 0) }
        : null
      await stubHost(page, snap)
      await open(page, '?bankId=bank1&index=0&autoSpeak=0&theme=light')
      const actual = await page.evaluate(() => {
        const counter = document.getElementById('counter').textContent
        const word = document.getElementById('word').textContent
        return `${counter}|${word}`
      })
      check(item.name, actual === item.expect, `实际 ${actual}`)
      check(`${item.name} · 无运行时错误`, pageErrors.length === 0, pageErrors.join(' | '))
      await context.close()
    }

    // 切词后快照要跟着更新
    {
      const { page, pageErrors, context } = await newPage()
      await stubHost(page, { bankId: 'bank1', wordId: 'w1', savedAt: NOW })
      await open(page, '?bankId=bank1&index=0&autoSpeak=0&theme=light')
      await page.click('#btn-next')
      await new Promise(r => setTimeout(r, 300))
      const after = await page.evaluate(() => ({
        counter: document.getElementById('counter').textContent,
        snap: JSON.parse(localStorage.getItem('slowly-record-focus-session') || 'null'),
      }))
      check('切词后快照同步更新', after.counter === '2/3' && after.snap && after.snap.wordId === 'w2',
        `counter=${after.counter}, wordId=${after.snap && after.snap.wordId}`)
      check('切词场景无运行时错误', pageErrors.length === 0, pageErrors.join(' | '))
      await context.close()
    }
  }

  // ===== 4. 自定义快捷键 =====
  console.log('\n[4/4] 自定义快捷键')
  {
    // 4.1 无 sr-shortcuts 配置：保持原有默认键位，单键不误触，守卫语义保留
    const { page, pageErrors, context } = await newPage()
    await stubHost(page, null)
    await open(page, '?bankId=bank1&autoSpeak=0&listMode=3')
    await instrumentActions(page)

    await page.keyboard.press('r')
    await new Promise(r => setTimeout(r, 60))
    const plainR = await stateOf(page)
    check('默认配置下单键 r 不触发认识', plainR.level === 5 && plainR.counter === '1/3' && plainR.rememberedCalls === 0)

    await pressCombo(page, ['Shift'], 'r')
    const shiftR = await stateOf(page)
    check('默认 Shift+R 标记认识并前进', shiftR.rememberedCalls === 1 && shiftR.counter === '2/3' && shiftR.word === 'bravo',
      `counter=${shiftR.counter}, calls=${shiftR.rememberedCalls}`)

    await pressCombo(page, ['Shift'], 'f')
    const shiftF = await stateOf(page)
    const bravoLevel = await page.evaluate(() => words[1].level)
    check('默认 Shift+F 标记忘记', shiftF.forgotCalls === 1 && bravoLevel === 1 && shiftF.counter === '3/3',
      `bravoLevel=${bravoLevel}, calls=${shiftF.forgotCalls}`)

    await pressCombo(page, ['Shift'], 't')
    const shown = await stateOf(page)
    await pressCombo(page, ['Shift'], 't')
    const hidden = await stateOf(page)
    check('默认 Shift+T 切换释义显隐', shown.explains === 'block' && hidden.explains === 'none')

    await page.keyboard.press('ArrowLeft')
    await new Promise(r => setTimeout(r, 60))
    const prevState = await stateOf(page)
    await page.keyboard.press('ArrowRight')
    await new Promise(r => setTimeout(r, 60))
    const nextState = await stateOf(page)
    check('默认左右方向键切换单词', prevState.counter === '2/3' && nextState.counter === '3/3')

    await pressCombo(page, ['Control'], 'l')
    const lockedBefore = await stateOf(page)
    await pressCombo(page, ['Shift'], 'r')
    await page.keyboard.press('ArrowLeft')
    await new Promise(r => setTimeout(r, 60))
    const lockedAfter = await stateOf(page)
    await pressCombo(page, ['Control'], 'l')
    const unlockedAfter = await stateOf(page)
    check('锁定时认识、切词与解锁快捷键仍可用',
      lockedBefore.locked && lockedAfter.locked && lockedAfter.rememberedCalls === 2 && lockedAfter.counter === '1/3' && lockedAfter.word === 'alpha' && !unlockedAfter.locked,
      JSON.stringify({ lockedBefore, lockedAfter, unlockedAfter }))

    await page.evaluate(() => {
      document.dispatchEvent(new KeyboardEvent('keydown', { key: 'R', shiftKey: true, isComposing: true, bubbles: true }))
      document.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowLeft', repeat: true, bubbles: true }))
    })
    await new Promise(r => setTimeout(r, 60))
    const guarded = await stateOf(page)
    check('输入法组合期与长按连发被跳过', guarded.rememberedCalls === lockedAfter.rememberedCalls && guarded.counter === lockedAfter.counter,
      JSON.stringify({ guarded, lockedAfter }))
    check('默认键位场景无运行时错误', pageErrors.length === 0, pageErrors.join(' | '))
    await context.close()
  }

  {
    // 4.2 损坏 JSON 回退默认
    const { page, pageErrors, context } = await newPage()
    await stubHost(page, null, '{broken-json')
    await open(page, '?bankId=bank1&autoSpeak=0&listMode=3')
    await instrumentActions(page)
    await pressCombo(page, ['Shift'], 'r')
    const after = await stateOf(page)
    check('损坏的 sr-shortcuts 回退默认键位', after.rememberedCalls === 1 && after.counter === '2/3')
    check('损坏配置场景无运行时错误', pageErrors.length === 0, pageErrors.join(' | '))
    await context.close()
  }

  {
    // 4.3 部分覆盖：未配置项与内置默认表合并兜底
    const { page, pageErrors, context } = await newPage()
    await stubHost(page, null, JSON.stringify({ version: 1, bindings: { 'focus.translation': 't' } }))
    await open(page, '?bankId=bank1&autoSpeak=0&listMode=3')
    await instrumentActions(page)
    await pressCombo(page, ['Shift'], 't')
    const oldKey = await stateOf(page)
    await page.keyboard.press('t')
    await new Promise(r => setTimeout(r, 60))
    const newKey = await stateOf(page)
    await pressCombo(page, ['Shift'], 'r')
    const fallback = await stateOf(page)
    check('部分覆盖：新键 t 生效、原 Shift+T 失效、未覆盖项回退默认',
      oldKey.explains === 'none' && newKey.explains === 'block' && fallback.rememberedCalls === 1)
    check('部分覆盖场景无运行时错误', pageErrors.length === 0, pageErrors.join(' | '))
    await context.close()
  }

  {
    // 4.4 自定义单键 + 单项禁用 + 组合键重映射
    const customBindings = {
      version: 1,
      bindings: {
        'focus.remember': 'r',
        'focus.forget': 'f',
        'focus.play': '',
        'focus.remembered': '',
        'focus.translation': 'ctrl+alt+t',
        'focus.lock': 'ctrl+shift+k',
        'focus.next': 'd',
        'focus.close': 'q',
      },
    }
    const { page, pageErrors, context } = await newPage()
    await stubHost(page, null, JSON.stringify(customBindings))
    await open(page, '?bankId=bank1&autoSpeak=0&listMode=3')
    await instrumentActions(page)

    await pressCombo(page, ['Shift'], 'p')
    await page.keyboard.press('p')
    await page.keyboard.press('ArrowDown')
    await new Promise(r => setTimeout(r, 60))
    const disabled = await stateOf(page)
    check('禁用 focus.play / focus.remembered 后 Shift+P、P、ArrowDown 均不响应',
      disabled.playCalls === 0 && disabled.confirmCalls === 0 && disabled.counter === '1/3')

    await pressCombo(page, ['Shift'], 't')
    const oldTrans = await stateOf(page)
    await pressCombo(page, ['Control', 'Alt'], 't')
    const newTrans = await stateOf(page)
    check('focus.translation 重映射为 Ctrl+Alt+T', oldTrans.explains === 'none' && newTrans.explains === 'block')

    await page.keyboard.press('ArrowRight')
    await new Promise(r => setTimeout(r, 60))
    const oldNext = await stateOf(page)
    await page.keyboard.press('d')
    await new Promise(r => setTimeout(r, 60))
    const newNext = await stateOf(page)
    await page.keyboard.press('ArrowLeft')
    await new Promise(r => setTimeout(r, 60))
    const defaultPrev = await stateOf(page)
    check('focus.next 改为单键 d、focus.prev 缺省回退 ArrowLeft',
      oldNext.counter === '1/3' && newNext.counter === '2/3' && defaultPrev.counter === '1/3')

    await page.keyboard.press('r')
    await new Promise(r => setTimeout(r, 60))
    const plainRemember = await stateOf(page)
    check('focus.remember 改为单键 r 生效', plainRemember.rememberedCalls === 1 && plainRemember.counter === '2/3')

    await pressCombo(page, ['Control'], 'l')
    const oldLock = await stateOf(page)
    await pressCombo(page, ['Control', 'Shift'], 'k')
    const lockedState = await stateOf(page)
    await page.keyboard.press('d')
    await pressCombo(page, ['Shift'], 'r')
    await page.keyboard.press('r')
    await new Promise(r => setTimeout(r, 60))
    const lockedActions = await stateOf(page)
    await pressCombo(page, ['Control', 'Shift'], 'k')
    const unlockedState = await stateOf(page)
    check('focus.lock 改为 Ctrl+Shift+K，锁定时自定义学习与切词键仍可用',
      !oldLock.locked && lockedState.locked && lockedActions.counter === '1/3' && lockedActions.rememberedCalls === 2 && !unlockedState.locked,
      JSON.stringify({ oldLock, lockedState, lockedActions, unlockedState }))

    await page.keyboard.press('Escape')
    await new Promise(r => setTimeout(r, 60))
    const escState = await stateOf(page)
    await page.keyboard.press('q')
    await new Promise(r => setTimeout(r, 60))
    const qState = await stateOf(page)
    check('focus.close 改为 q 后 Esc 不关闭、q 关闭', escState.closeCalls === 0 && qState.closeCalls === 1)
    check('自定义快捷键场景无运行时错误', pageErrors.length === 0, pageErrors.join(' | '))
    await context.close()
  }

  {
    // 4.5 听写输入框与拼写模式：已绑定的单键也不抢占输入
    const { page, pageErrors, context } = await newPage()
    await stubHost(page, null, JSON.stringify({ version: 1, bindings: { 'focus.remember': 'a', 'focus.close': 'q' } }))
    await open(page, '?bankId=bank1&autoSpeak=0&listMode=3')
    await instrumentActions(page)
    await page.click('#btn-spell')
    await page.click('#btn-spell')
    await new Promise(r => setTimeout(r, 100))
    await page.keyboard.press('a')
    await new Promise(r => setTimeout(r, 60))
    const typing = await page.evaluate(() => ({
      value: document.getElementById('dictation-input').value,
      rememberedCalls: window.__rememberedCalls,
      counter: document.getElementById('counter').textContent,
    }))
    check('听写输入框内单键 a 仅作为文本输入', typing.value === 'a' && typing.rememberedCalls === 0 && typing.counter === '1/3',
      `value=${typing.value}, calls=${typing.rememberedCalls}`)

    await page.keyboard.press('Escape')
    await new Promise(r => setTimeout(r, 60))
    const afterEsc = await page.evaluate(() => ({
      dictationVisible: document.getElementById('dictation-input').style.display,
      closeCalls: window.__closeCalls,
    }))
    await page.keyboard.press('q')
    await new Promise(r => setTimeout(r, 60))
    const afterQ = await page.evaluate(() => ({
      dictationVisible: document.getElementById('dictation-input').style.display,
      closeCalls: window.__closeCalls,
    }))
    check('听写输入框内重映射退出键 q 仅退出听写，Esc 不再退出也不关闭窗口',
      afterEsc.dictationVisible === 'block' && afterEsc.closeCalls === 0 && afterQ.dictationVisible === 'none' && afterQ.closeCalls === 0)

    await page.click('#btn-spell')
    await page.keyboard.press('a')
    await new Promise(r => setTimeout(r, 60))
    const spelling = await page.evaluate(() => ({
      spellMode: typeof spellMode !== 'undefined' && spellMode,
      spellIndex: typeof spellIndex !== 'undefined' ? spellIndex : -1,
      rememberedCalls: window.__rememberedCalls,
    }))
    check('拼写模式下单键优先用于拼写而非快捷键', spelling.spellMode && spelling.spellIndex === 1 && spelling.rememberedCalls === 0,
      `spellMode=${spelling.spellMode}, spellIndex=${spelling.spellIndex}, calls=${spelling.rememberedCalls}`)

    // 拼写模式下方向键仍需切换单词（不能被当成普通字符吞掉）
    const idxBefore = await page.evaluate(() => currentIndex)
    await page.keyboard.press('ArrowRight')
    await new Promise(r => setTimeout(r, 60))
    const nextSpelling = await page.evaluate(() => ({ idx: currentIndex, spellIndex }))
    await page.keyboard.press('ArrowLeft')
    await new Promise(r => setTimeout(r, 60))
    const prevSpelling = await page.evaluate(() => ({ idx: currentIndex, spellIndex }))
    check('拼写模式下左右方向键切换单词并重置拼写进度',
      nextSpelling.idx === idxBefore + 1 && nextSpelling.spellIndex === 0 && prevSpelling.idx === idxBefore,
      `before=${idxBefore}, right=${nextSpelling.idx}/${nextSpelling.spellIndex}, left=${prevSpelling.idx}`)
    check('输入守卫场景无运行时错误', pageErrors.length === 0, pageErrors.join(' | '))
    await context.close()
  }

  {
    // 4.6 文本模式：不把正文按键当单词快捷键，文本控制键支持重映射
    const { page, pageErrors, context } = await newPage()
    await stubHost(page, null, JSON.stringify({ version: 1, bindings: { 'focus.remember': 'r', 'focus.pause': 'p' } }))
    await open(page, '?mode=text&articleId=a1&theme=light')
    await page.evaluate(() => {
      window.__textRemembered = 0
      window.__textPlayToggles = 0
      const origR = window.markRemembered
      const origT = window.toggleTextPlay
      window.markRemembered = function(...args) { window.__textRemembered++; return origR.apply(this, args) }
      window.toggleTextPlay = function(...args) { window.__textPlayToggles++; return origT.apply(this, args) }
    })
    await page.keyboard.press('r')
    await pressCombo(page, ['Shift'], 'r')
    await page.keyboard.press('Space')
    await page.keyboard.press('p')
    await new Promise(r => setTimeout(r, 60))
    const textState = await page.evaluate(() => ({
      textMode: typeof textMode !== 'undefined' && textMode,
      remembered: window.__textRemembered,
      toggles: window.__textPlayToggles,
    }))
    check('文本模式不触发单词快捷键，focus.pause 重映射为 p',
      textState.textMode && textState.remembered === 0 && textState.toggles === 1)
    check('文本模式场景无运行时错误', pageErrors.length === 0, pageErrors.join(' | '))
    await context.close()
  }

  {
    // 4.7 同源第二页面模拟主窗口写 localStorage，验证 storage 事件热更新
    const context = await browser.createBrowserContext()
    const mainPage = await context.newPage()
    const page = await context.newPage()
    const pageErrors = []
    page.on('pageerror', err => pageErrors.push(String(err).slice(0, 200)))
    await stubHost(page, null)
    await open(page, '?bankId=bank1&autoSpeak=0&listMode=3')
    await open(mainPage, '?bankId=bank1&autoSpeak=0&listMode=3')
    await instrumentActions(page)

    const writeFromMain = value => mainPage.evaluate(v => {
      if (v === null) localStorage.removeItem('sr-shortcuts')
      else localStorage.setItem('sr-shortcuts', v)
    }, value)
    const syncWait = () => new Promise(r => setTimeout(r, 150))

    await writeFromMain(JSON.stringify({ version: 1, bindings: { 'focus.remember': 'r', 'focus.play': '' } }))
    await syncWait()
    await page.bringToFront()
    await pressCombo(page, ['Shift'], 'p')
    await page.keyboard.press('r')
    await new Promise(r => setTimeout(r, 80))
    const hotCustom = await stateOf(page)
    check('主窗口改键后专注窗热更新：单键 r 生效、Shift+P 禁用',
      hotCustom.rememberedCalls === 1 && hotCustom.counter === '2/3' && hotCustom.playCalls === 0,
      `counter=${hotCustom.counter}, remembered=${hotCustom.rememberedCalls}, play=${hotCustom.playCalls}`)

    await writeFromMain('{bad-json')
    await syncWait()
    await pressCombo(page, ['Shift'], 'r')
    await new Promise(r => setTimeout(r, 80))
    const hotBroken = await stateOf(page)
    check('热更新收到损坏配置时回退默认 Shift+R', hotBroken.rememberedCalls === 2 && hotBroken.counter === '3/3')

    await writeFromMain(null)
    await syncWait()
    await page.keyboard.press('r')
    await pressCombo(page, ['Shift'], 't')
    await new Promise(r => setTimeout(r, 80))
    const hotRemoved = await stateOf(page)
    check('主窗口移除 sr-shortcuts 后专注窗恢复默认', hotRemoved.rememberedCalls === 2 && hotRemoved.explains === 'block')
    check('热更新场景无运行时错误', pageErrors.length === 0, pageErrors.join(' | '))
    await context.close()
  }

  // ===== 5. 小窗口溢出：内部滚动条必须主题化，且内容仍可滚动 =====
  {
    const { page, pageErrors, context } = await newPage()
    await page.setViewport({ width: 320, height: 160 })
    await stubHost(page, null)
    await open(page, '?bankId=bank1&autoSpeak=0&listMode=3')
    const containers = await page.evaluate(() => {
      const read = selector => {
        const el = document.querySelector(selector)
        const style = getComputedStyle(el)
        return {
          selector,
          scrollbarColor: style.scrollbarColor,
          scrollbarWidth: style.scrollbarWidth,
          scrollbarButtonDisplay: getComputedStyle(el, '::-webkit-scrollbar-button').display,
          overflowY: style.overflowY,
          scrollable: el.scrollHeight > el.clientHeight,
        }
      }

      const explains = document.getElementById('explains')
      explains.style.display = 'block'
      explains.textContent = '很长的释义内容。'.repeat(100)
      const explainsState = read('#explains')

      const panel = document.querySelector('.style-panel')
      panel.classList.add('visible')
      panel.textContent = '很长的样式设置内容。'.repeat(100)
      const panelState = read('.style-panel')

      const translation = document.getElementById('text-translation')
      translation.style.display = 'block'
      translation.textContent = '很长的译文内容。\n'.repeat(100)
      document.getElementById('app').classList.add('text-mode')
      const translationState = read('#text-translation')
      return [explainsState, panelState, translationState]
    })
    check('长释义、样式面板和长译文保留内部滚动能力',
      containers.every(x => x.overflowY === 'auto' && x.scrollable), JSON.stringify(containers))
    check('内部滚动条使用主题色和细宽度',
      containers.every(x => x.scrollbarColor.includes('82, 121, 111') && x.scrollbarWidth === 'thin'),
      containers.map(x => `${x.selector}: ${x.scrollbarColor} / ${x.scrollbarWidth}`).join(' | '))
    check('内部滚动条不显示上下箭头按钮',
      containers.every(x => x.scrollbarButtonDisplay === 'none'),
      containers.map(x => `${x.selector}: ${x.scrollbarButtonDisplay}`).join(' | '))
    check('溢出滚动场景无运行时错误', pageErrors.length === 0, pageErrors.join(' | '))
    await context.close()
  }

  // ===== 播放防串音/暂停守卫：听写单播、暂停持久化、手动播放不叠加连播、预录音频随取消停止 =====
  const stubSpeech = page => page.evaluateOnNewDocument(() => {
    window.__spoken = []
    if (!window.SpeechSynthesisUtterance) window.SpeechSynthesisUtterance = function (t) { this.text = t }
    const synth = {
      speak(u) { window.__spoken.push(u.text); setTimeout(() => { if (u.onend) u.onend() }, 30) },
      cancel() {},
      pause() {},
      resume() {},
      getVoices() { return [] },
      addEventListener() {},
    }
    try { Object.defineProperty(window, 'speechSynthesis', { value: synth, configurable: true }) } catch { window.speechSynthesis = synth }
  })

  {
    const { page, pageErrors, context } = await newPage()
    await stubHost(page, null, null, null)
    await stubSpeech(page)
    await open(page, '?bankId=bank1&autoSpeak=0&autoNext=0&listMode=3')
    const initialSpoken = await page.evaluate(() => window.__spoken.slice())
    await page.click('#btn-spell')
    await new Promise(r => setTimeout(r, 60))
    await page.click('#btn-spell')
    await new Promise(r => setTimeout(r, 200))
    const afterEnter = await page.evaluate(() => ({
      spoken: window.__spoken.slice(),
      pauseBtnVisible: getComputedStyle(document.getElementById('btn-auto-pause')).display !== 'none',
    }))
    check('听写模式进入只播一次当前词且显示暂停按钮',
      initialSpoken.length === 0 && afterEnter.spoken.length === 1 && afterEnter.spoken[0] === 'alpha' && afterEnter.pauseBtnVisible,
      JSON.stringify({ initialSpoken, afterEnter }))

    await page.evaluate(() => {
      const inp = document.getElementById('dictation-input')
      inp.value = 'alpha'
      inp.dispatchEvent(new Event('input', { bubbles: true }))
    })
    await new Promise(r => setTimeout(r, 450))
    const atNext = await page.evaluate(() => window.__spoken.slice())
    await new Promise(r => setTimeout(r, 850))
    const afterGhostWindow = await page.evaluate(() => window.__spoken.slice())
    check('听写答对切词只播下一词一次，延迟窗口内无幽灵重播插播',
      JSON.stringify(atNext) === JSON.stringify(['alpha', 'bravo']) && afterGhostWindow.join(',') === 'alpha,bravo',
      JSON.stringify({ atNext, afterGhostWindow }))

    await page.click('#btn-auto-pause')
    await page.evaluate(() => {
      const inp = document.getElementById('dictation-input')
      inp.value = 'bravo'
      inp.dispatchEvent(new Event('input', { bubbles: true }))
    })
    await new Promise(r => setTimeout(r, 350))
    const afterPausedAdvance = await page.evaluate(() => ({
      spoken: window.__spoken.slice(), autoPaused: !!autoPaused,
    }))
    check('暂停后在听写中推进也不自动发音', afterPausedAdvance.autoPaused && afterPausedAdvance.spoken.join(',') === 'alpha,bravo',
      JSON.stringify(afterPausedAdvance))

    await page.click('#btn-play')
    await new Promise(r => setTimeout(r, 120))
    const manualWhilePaused = await page.evaluate(() => ({ spoken: window.__spoken.slice(), autoPaused: !!autoPaused }))
    check('暂停时手动点发音仍只播一次且不解除暂停',
      manualWhilePaused.spoken.join(',') === 'alpha,bravo,charlie' && manualWhilePaused.autoPaused,
      JSON.stringify(manualWhilePaused))

    // 开启 autoSpeak/autoNext 刷新：若 autoPaused 未持久化，刷新后会立刻自动发音并推进
    await page.goto(`${base}?bankId=bank1&autoSpeak=1&autoNext=1&listMode=3`, { waitUntil: 'load' })
    await new Promise(r => setTimeout(r, 500))
    const afterReload = await page.evaluate(() => ({
      autoPaused: !!autoPaused, spoken: window.__spoken.slice(), autoNextPending: autoNextTimer !== null,
    }))
    check('暂停状态写入会话快照，刷新且开启 autoSpeak/autoNext 后仍保持静默不推进',
      afterReload.autoPaused && afterReload.spoken.length === 0 && !afterReload.autoNextPending,
      JSON.stringify(afterReload))
    check('播放守卫场景无运行时错误', pageErrors.length === 0, pageErrors.join(' | '))
    await context.close()
  }

  {
    const { page, pageErrors, context } = await newPage()
    await stubHost(page, null, null, null)
    await stubSpeech(page)
    await page.goto(`${base}?bankId=bank1&autoSpeak=1&autoNext=0&repeat=3&listMode=3`, { waitUntil: 'load' })
    await new Promise(r => setTimeout(r, 120))
    await page.evaluate(() => {
      window.__spoken = []
      document.getElementById('btn-play').click()
    })
    await new Promise(r => setTimeout(r, 1400))
    const spokenAfterManual = await page.evaluate(() => window.__spoken.slice())
    check('手动点发音取消进行中的 repeat=3 连播，600ms/1200ms 不插播剩余遍数',
      spokenAfterManual.length === 1 && spokenAfterManual[0] === 'alpha', JSON.stringify(spokenAfterManual))
    check('手动连播取消场景无运行时错误', pageErrors.length === 0, pageErrors.join(' | '))
    await context.close()
  }

  {
    const { page, pageErrors, context } = await newPage()
    await stubHost(page, null, null, null)
    await page.evaluateOnNewDocument(() => {
      localStorage.setItem('focus-speech-audio:bank1', '1')
      window.__audioInstances = []
      window.Audio = function () {
        const inst = {
          src: '', paused: true, playbackRate: 1, onended: null, onerror: null, playCalls: 0, pauseCalls: 0,
          play() { this.paused = false; this.playCalls++; return Promise.resolve() },
          pause() { this.paused = true; this.pauseCalls++ },
        }
        window.__audioInstances.push(inst)
        return inst
      }
    })
    await open(page, '?bankId=bank1&autoSpeak=0&autoNext=0&listMode=3')
    await page.click('#btn-play')
    await new Promise(r => setTimeout(r, 80))
    const playing = await page.evaluate(() => window.__audioInstances.map(a => ({ paused: a.paused, playCalls: a.playCalls })))
    await page.click('#btn-next')
    await new Promise(r => setTimeout(r, 80))
    const afterNext = await page.evaluate(() => window.__audioInstances.map(a => ({ paused: a.paused, pauseCalls: a.pauseCalls })))
    await page.click('#btn-play')
    await new Promise(r => setTimeout(r, 60))
    await page.evaluate(() => pauseAutoPlay())
    await new Promise(r => setTimeout(r, 60))
    const afterPause = await page.evaluate(() => window.__audioInstances[window.__audioInstances.length - 1].paused)
    check('预生成音频在播放中，切词与暂停都能立即停掉 audioPlayer（不与后续播放叠加）',
      playing.length === 1 && playing[0].playCalls === 1 && !playing[0].paused && afterNext[0].paused && afterPause,
      JSON.stringify({ playing, afterNext, afterPause }))
    check('预生成音频停止场景无运行时错误', pageErrors.length === 0, pageErrors.join(' | '))
    await context.close()
  }

  await browser.close()
  server.close()

  const failed = results.filter(r => !r.ok)
  console.log(`\n[focus-e2e] ${results.length - failed.length}/${results.length} 通过`)
  process.exit(failed.length)
})().catch(err => {
  console.error('[focus-e2e] 执行失败:', err)
  process.exit(2)
})
