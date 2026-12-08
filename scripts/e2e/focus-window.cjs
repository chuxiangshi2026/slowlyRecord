#!/usr/bin/env node
/**
 * 专注窗（focus.html）行为 E2E：锁定隐藏、白噪音、会话续接。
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
  level: 1,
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

/** 模拟 uTools 宿主：只提供词库分片，其他 API 一律 no-op */
async function stubHost(page, snapshot) {
  await page.evaluateOnNewDocument((chunk, snap) => {
    const docs = { [chunk._id]: chunk }
    const db = {
      get: id => docs[id] || null,
      put: doc => { docs[doc._id] = doc; return { ok: true, rev: '1' } },
      allDocs: () => Object.values(docs),
      remove: () => ({ ok: true }),
    }
    window.utools = new Proxy({ db }, {
      get(target, prop) {
        if (prop in target) return target[prop]
        return () => undefined
      },
    })
    localStorage.setItem('slowly-record-current-wordbank', JSON.stringify('bank1'))
    if (snap) localStorage.setItem('slowly-record-focus-session', JSON.stringify(snap))
  }, CHUNK, snapshot)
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

  // ===== 1. 锁定后只保留解锁按钮 =====
  console.log('\n[1/3] 锁定隐藏')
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

  await browser.close()
  server.close()

  const failed = results.filter(r => !r.ok)
  console.log(`\n[focus-e2e] ${results.length - failed.length}/${results.length} 通过`)
  process.exit(failed.length)
})().catch(err => {
  console.error('[focus-e2e] 执行失败:', err)
  process.exit(2)
})
