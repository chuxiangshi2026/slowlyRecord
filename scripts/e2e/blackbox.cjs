/**
 * 慢记黑盒 E2E 冒烟测试（真实构建产物 + 真实 Chromium）
 *
 * 用法：
 *   npm run test:e2e                 # 默认测 dist/（uTools/Electron 同款构建）
 *   node scripts/e2e/blackbox.cjs --dist dist-web --route word,text-memory
 *
 * 做什么：
 *   1. 静态伺服构建产物，Puppeteer 无头 Chromium 逐路由真实加载（不是单元测试的 jsdom）
 *   2. 每路由收集 console error / pageerror（渲染崩溃零容忍）
 *   3. 每路由全页截图存档到 test-results/e2e/，供人工复查/比对
 *   4. 交互断言：双抽屉互斥、抽屉随路由关闭、Escape 关抽屉后页面不空白（B2 回归）
 *   5. 设置抽屉七分组全遍历（I1，含常规设置支持入口单卡紧凑布局与小程序码弹层）、文本记忆「添加/导入」对话框默认内置库 tab（I2）
 *   6. 子路由冒烟：数字/音标/快捷键训练子页、宫殿编辑器、/selftest 诊断页 JSON 断言
 *   7. 官方首页 home.html 小程序码放大弹层（原生 dialog）打开/关闭/可访问名称/窄屏不溢出断言，
 *      以及老 WebView 不支持 showModal 时降级 window.open 原图的断言
 *
 * 退出码 = 失败检查数（0 表示全部通过）。CI 可直接使用。
 */
const http = require('http')
const fs = require('fs')
const path = require('path')
const { execSync } = require('child_process')

const args = process.argv.slice(2)
function argVal(name, dflt) {
  const i = args.indexOf('--' + name)
  return i >= 0 ? args[i + 1] : dflt
}
const DIST = path.resolve(argVal('dist', 'dist'))
const OUT_DIR = path.resolve(argVal('out', 'test-results/e2e'))
const ROUTES = argVal('route', '')
  .split(',')
  .map(s => s.trim())
  .filter(Boolean)

// 冒烟矩阵：主路由 + 关键子路由。新增页面时在 ROUTE_MATRIX 登记并给出断言要点。
const ROUTE_MATRIX = [
  { route: 'word', expect: '单词复习主界面，页头与卡片列表可见' },
  { route: 'text-memory', expect: '文本记忆列表或空态，页头可见' },
  { route: 'number-memory', expect: '数字记忆训练入口' },
  { route: 'memory', expect: '记忆力测试' },
  { route: 'dictation', expect: '听写练习' },
  { route: 'translate', expect: '快速翻译输入区' },
  { route: 'sentences', expect: '句子库' },
  { route: 'letter-memory', expect: '字母映射' },
  { route: 'phonetic-memory', expect: '音标学习' },
  { route: 'knowledge-memory', expect: '知识库（含内置知识包）' },
  { route: 'knowledge-quiz', expect: '知识闯关分类与今日挑战入口可见' },
  { route: 'physics-lab', expect: '科学实验室自由实验预设、电路图与读数可见' },
  { route: 'memory-palace', expect: '记忆宫殿' },
  { route: 'memory-palace/edit', expect: '记忆宫殿新建/编辑器' },
  { route: 'word-book', expect: '词集首页、继续学习或示例词集可见' },
  { route: 'shortcut-memory', expect: '快捷键记忆' },
  { route: 'shortcut-memory/training', expect: '快捷键训练' },
  { route: 'sign', expect: '打卡页' },
  { route: 'number-memory/training', expect: '数字记忆训练页' },
  { route: 'number-memory/recall', expect: '数字记忆整串回忆页' },
  { route: 'number-memory/entries', expect: '数字记忆条目列表或空态' },
  { route: 'number-memory/mapping', expect: '数字编码映射页' },
  { route: 'phonetic-memory/recognition', expect: '音标认读' },
  { route: 'phonetic-memory/minimal-pairs', expect: '最小对立组' },
  { route: 'phonetic-memory/breakdown', expect: '音标分解' },
  { route: 'selftest', expect: '诊断页输出适配器自检 JSON（独立于 Home 外壳，无页头）' },
  // 带 :id 的动态路由（memory-palace/:id、word-book/:bookId、knowledge-memory/:id）
  // 需要运行时数据 id，静态矩阵无法直接登记；由后续按数据驱动的用例补充。
]

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
  '.mp3': 'audio/mpeg',
}

function serve(root) {
  const server = http.createServer((req, res) => {
    let p = decodeURIComponent((req.url || '/').split('?')[0])
    if (p === '/' || !path.extname(p)) p = '/index.html'
    const file = path.join(root, p)
    if (!file.startsWith(root) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) {
      res.writeHead(404)
      return res.end('not found')
    }
    res.writeHead(200, { 'Content-Type': MIME[path.extname(file)] || 'application/octet-stream' })
    fs.createReadStream(file).pipe(res)
  })
  return new Promise(resolve => server.listen(0, '127.0.0.1', () => resolve(server)))
}

function visible(el) {
  if (!el) return false
  const r = el.getBoundingClientRect()
  const s = getComputedStyle(el)
  return r.width > 0 && r.height > 0 && s.visibility !== 'hidden' && s.display !== 'none'
}

async function setupNoStats(page) {
  await page.evaluateOnNewDocument(() => {
    localStorage.setItem('sr_stats_optout', '1')
    // PWA autoUpdate 首次接管会触发 controllerchange 并 reload，干扰连续路由冒烟
    if (navigator.serviceWorker) {
      navigator.serviceWorker.register = () => new Promise(() => {})
    }
  })
  const cdp = await page.createCDPSession()
  await cdp.send('Network.setBypassServiceWorker', { bypass: true })
  await page.setRequestInterception(true)
  page.on('request', req => {
    if (req.url().includes('/collect')) req.abort()
    else req.continue()
  })
}

async function main() {
  const hasWebAppEntry = fs.existsSync(path.join(DIST, 'app.html'))
  if (!fs.existsSync(path.join(DIST, hasWebAppEntry ? 'app.html' : 'index.html'))) {
    console.error(`[e2e] 构建产物不存在：${DIST}，请先 npm run build`)
    process.exit(2)
  }
  fs.mkdirSync(OUT_DIR, { recursive: true })

  let puppeteer
  try {
    puppeteer = require('puppeteer')
  } catch {
    console.error('[e2e] 未安装 puppeteer')
    process.exit(2)
  }

  const server = await serve(DIST)
  const port = server.address().port
  const base = `http://127.0.0.1:${port}/${hasWebAppEntry ? 'app.html' : 'index.html'}`

  // 浏览器选择：--chrome 参数 > PUPPETEER_EXECUTABLE_PATH 环境变量 > puppeteer 自带 Chromium
  // WSL 下若自带 Chromium 未安装，可指向 Windows 浏览器，例如：
  //   node scripts/e2e/blackbox.cjs --chrome /mnt/c/Program\ Files\ \(x86\)/Microsoft/Edge/Application/msedge.exe
  const executablePath = argVal('chrome', process.env.PUPPETEER_EXECUTABLE_PATH || undefined)
  let browser
  try {
    browser = await puppeteer.launch({
      headless: 'new',
      executablePath,
      args: ['--no-sandbox', '--disable-dev-shm-usage'],
    })
  } catch (e) {
    console.error('[e2e] Chromium 启动失败：' + e.message)
    console.error('[e2e] 可先执行：npx puppeteer browsers install chrome')
    console.error('[e2e] 或用 --chrome /环境变量 PUPPETEER_EXECUTABLE_PATH 指定系统浏览器')
    server.close()
    process.exit(2)
  }

  const page = await browser.newPage()
  await page.setViewport({ width: 1280, height: 800 })
  await setupNoStats(page)

  const consoleErrors = []
  const pageErrors = []
  page.on('console', msg => {
    if (msg.type() === 'error') consoleErrors.push(msg.text().slice(0, 300))
  })
  page.on('pageerror', err => pageErrors.push(String(err).slice(0, 300)))

  const results = []
  const check = (name, ok, detail) => {
    results.push({ name, ok, detail })
    console.log(`${ok ? '  ✓' : '  ✗'} ${name}${detail ? ' — ' + detail : ''}`)
  }

  const routes = ROUTES.length ? ROUTES : ROUTE_MATRIX.map(r => r.route)
  const routeExpect = Object.fromEntries(ROUTE_MATRIX.map(r => [r.route, r.expect]))

  console.log(`\n[e2e] 构建产物：${DIST}`)
  console.log(`[e2e] 截图存档：${OUT_DIR}\n`)

  // ── 第一部分：逐路由冒烟（加载 / 非空白 / 截图 / 渲染错误）────────────
  for (const route of routes) {
    consoleErrors.length = 0
    pageErrors.length = 0
    await page.goto(`${base}#/${route}`, { waitUntil: 'networkidle2', timeout: 30000 }).catch(e => {
      pageErrors.push('goto: ' + e.message)
    })
    await page.waitForFunction(() => document.body && document.querySelector('#app')?.children.length, { timeout: 10000 }).catch(e => {
      pageErrors.push('ready: ' + e.message)
    })
    await new Promise(r => setTimeout(r, 1200))

    const probe = await page.evaluate(() => {
      const header = document.querySelector('.el-header')
      return {
        bodyTextLen: (document.body.innerText || '').trim().length,
        headerVisible: !!header && header.getBoundingClientRect().height > 0,
        appChildren: document.querySelector('#app')?.children.length ?? 0,
      }
    })

    const shot = path.join(OUT_DIR, `${route.replace(/\//g, '_')}.png`)
    await page.screenshot({ path: shot, fullPage: false })

    if (route === 'selftest') {
      // 诊断页独立于 Home 外壳（无 .el-header），改断言自检 JSON 可解析且含 platform
      const st = await page.evaluate(() => {
        const el = document.querySelector('.selftest')
        let platform = null
        try { platform = JSON.parse(el?.textContent || 'null')?.platform ?? null } catch {}
        return { hasPre: !!el, platform }
      })
      check(`${route}: 自检 JSON 可解析且含 platform`, st.hasPre && !!st.platform, `platform=${st.platform}`)
    } else {
      check(`${route}: 页面非空白`, probe.bodyTextLen > 0, `正文字数=${probe.bodyTextLen}`)
      check(`${route}: 页头存在`, probe.headerVisible, routeExpect[route] || '')
    }
    check(`${route}: 无渲染崩溃`, pageErrors.length === 0, pageErrors[0] || '')
    if (consoleErrors.length) {
      // console.error 记为警告不判死：第三方组件（TTS/剪贴板）在 headless 下可能告警
      results.push({ name: `${route}: console.error`, ok: true, detail: consoleErrors[0] || '' })
      console.log(`  ⚠ ${route}: console.error ×${consoleErrors.length}（警告）首条：${consoleErrors[0]}`)
    }
  }

  // ── 第二部分：交互断言（回归已修缺陷 + 守卫未修缺陷）────────────────
  console.log('\n[e2e] 交互断言')

  // F1 回归：双抽屉互斥 —— 打开设置抽屉后再开「更多」抽屉，可见抽屉数必须 ≤ 1
  await page.goto(`${base}#/word`, { waitUntil: 'networkidle2' })
  await new Promise(r => setTimeout(r, 1000))
  await page.evaluate(() => {
    const h = [...document.querySelectorAll('.el-header span, .el-header div, .el-header button')]
    h.find(el => (el.textContent || '').trim() === '⋯')?.click()
  })
  await new Promise(r => setTimeout(r, 700))
  await page.evaluate(() => {
    const h = [...document.querySelectorAll('.el-header span, .el-header div, .el-header button')]
    h.find(el => (el.textContent || '').trim() === '☰')?.click()
  })
  await new Promise(r => setTimeout(r, 700))
  const drawerCount = await page.evaluate(() => {
    const drawers = [...document.querySelectorAll('.el-drawer')]
    return drawers.filter(d => {
      const r = d.getBoundingClientRect()
      const s = getComputedStyle(d)
      return r.width > 50 && s.display !== 'none' && s.visibility !== 'hidden'
    }).length
  })
  check('F1: 双抽屉互斥（同时只可见一个）', drawerCount <= 1, `可见抽屉数=${drawerCount}`)
  await page.screenshot({ path: path.join(OUT_DIR, 'interaction-drawer-mutex.png') })

  // F2 回归：抽屉不跨路由保持 —— 开着抽屉切路由，抽屉必须关闭
  await page.evaluate(() => {
    const h = [...document.querySelectorAll('.el-header span, .el-header div, .el-header button')]
    h.find(el => (el.textContent || '').trim() === '☰')?.click()
  })
  await new Promise(r => setTimeout(r, 700))
  await page.evaluate(() => { location.hash = '#/text-memory' })
  await new Promise(r => setTimeout(r, 1500))
  const drawerAfterRoute = await page.evaluate(() => {
    const drawers = [...document.querySelectorAll('.el-drawer')]
    return drawers.filter(d => {
      const r = d.getBoundingClientRect()
      const s = getComputedStyle(d)
      return r.width > 50 && s.display !== 'none' && s.visibility !== 'hidden'
    }).length
  })
  check('F2: 抽屉随路由关闭', drawerAfterRoute === 0, `路由切换后可见抽屉数=${drawerAfterRoute}`)
  await page.screenshot({ path: path.join(OUT_DIR, 'interaction-drawer-route.png') })

  // B2 回归守卫：抽屉打开 → Escape → 页头仍在、页面不空白
  await page.evaluate(() => { location.hash = '#/word' })
  await new Promise(r => setTimeout(r, 1500))
  await page.evaluate(() => {
    const h = [...document.querySelectorAll('.el-header span, .el-header div, .el-header button')]
    h.find(el => (el.textContent || '').trim() === '☰')?.click()
  })
  await new Promise(r => setTimeout(r, 700))
  await page.keyboard.press('Escape')
  await new Promise(r => setTimeout(r, 900))
  const afterEsc = await page.evaluate(() => ({
    bodyTextLen: (document.body.innerText || '').trim().length,
    headerVisible: !!document.querySelector('.el-header') && document.querySelector('.el-header').getBoundingClientRect().height > 0,
  }))
  check('B2 守卫: Escape 关抽屉后页面不空白', afterEsc.bodyTextLen > 0 && afterEsc.headerVisible, JSON.stringify(afterEsc))
  await page.screenshot({ path: path.join(OUT_DIR, 'interaction-escape.png') })

  // B2 守卫（文本记忆页专项）：该页曾出现「抽屉 → Escape → 整页空白」报告。
  // 页面必须有容器且渲染出文章列表或空态，否则视为回归。
  await page.evaluate(() => { location.hash = '#/text-memory' })
  await new Promise(r => setTimeout(r, 1500))
  await page.evaluate(() => {
    const h = [...document.querySelectorAll('.el-header span, .el-header div, .el-header button')]
    h.find(el => (el.textContent || '').trim() === '☰')?.click()
  })
  await new Promise(r => setTimeout(r, 700))
  await page.keyboard.press('Escape')
  await new Promise(r => setTimeout(r, 900))
  const afterEscTm = await page.evaluate(() => ({
    bodyTextLen: (document.body.innerText || '').trim().length,
    headerVisible: !!document.querySelector('.el-header') && document.querySelector('.el-header').getBoundingClientRect().height > 0,
    hasContent: !!document.querySelector('.text-memory-container') &&
      (!!document.querySelector('.text-memory-container .el-empty') || !!document.querySelector('.text-memory-container .text-article-card')),
  }))
  check('B2 守卫: 文本记忆页 Escape 关抽屉后不空白且有内容', afterEscTm.bodyTextLen > 0 && afterEscTm.headerVisible && afterEscTm.hasContent, JSON.stringify(afterEscTm))
  await page.screenshot({ path: path.join(OUT_DIR, 'interaction-escape-text-memory.png') })

  // I1：设置抽屉七分组全遍历 —— 每个分组可进入、二级面板标题正确且非空
  await page.goto(`${base}#/word`, { waitUntil: 'networkidle2' })
  await new Promise(r => setTimeout(r, 1000))
  await page.evaluate(() => {
    const h = [...document.querySelectorAll('.el-header span, .el-header div, .el-header button')]
    h.find(el => (el.textContent || '').trim() === '⋯')?.click()
  })
  await new Promise(r => setTimeout(r, 1200))
  const SETTING_GROUPS = ['常规设置', 'AI 助手', '外观', '专注模式', '快捷键', '模型与密钥', '配置管理']
  for (const name of SETTING_GROUPS) {
    await page.evaluate(n => {
      const entries = [...document.querySelectorAll('.group-entry')]
      entries.find(e => e.querySelector('.group-entry-name')?.textContent?.trim() === n)?.click()
    }, name)
    await new Promise(r => setTimeout(r, 600))
    let panel = await page.evaluate(() => ({
      title: document.querySelector('.group-panel-title')?.textContent?.trim() || '',
      bodyLen: (document.querySelector('.group-panel-body')?.innerText || '').trim().length,
    }))
    // 首击可能被抽屉过渡动画吞掉，未进入时重试一次
    if (panel.title !== name) {
      await page.evaluate(n => {
        const entries = [...document.querySelectorAll('.group-entry')]
        entries.find(e => e.querySelector('.group-entry-name')?.textContent?.trim() === n)?.click()
      }, name)
      await new Promise(r => setTimeout(r, 800))
      panel = await page.evaluate(() => ({
        title: document.querySelector('.group-panel-title')?.textContent?.trim() || '',
        bodyLen: (document.querySelector('.group-panel-body')?.innerText || '').trim().length,
      }))
    }
    check(`I1: 设置分组「${name}」可进入且面板非空`, panel.title === name && panel.bodyLen > 0, JSON.stringify(panel))
    if (name === '常规设置') {
      const support = await page.evaluate(() => {
        const card = document.querySelector('.support-card')
        const actions = card ? [...card.querySelectorAll('.support-card-actions .el-button')] : []
        const tops = actions.map(el => Math.round(el.getBoundingClientRect().top))
        const wrap = document.querySelector('.group-panel-body .el-scrollbar__wrap')
        const dialogTrigger = card?.querySelector('[data-testid="support-miniprogram"]')
        return {
          hasCard: !!card,
          oldCards: document.querySelectorAll('.feedback-card, .portal-card, .miniprogram-card').length,
          actionCount: actions.length,
          sameRow: actions.length === 3 && actions.every(el => Math.abs(el.getBoundingClientRect().top - actions[0].getBoundingClientRect().top) <= 1),
          noHorizontalOverflow: !wrap || wrap.scrollWidth <= wrap.clientWidth + 1,
          hasDialogTrigger: !!dialogTrigger,
          tops,
        }
      })
      check('I1: 常规设置支持入口合并为单卡且三按钮同排无溢出',
        support.hasCard && support.oldCards === 0 && support.actionCount === 3 && support.sameRow && support.noHorizontalOverflow && support.hasDialogTrigger,
        JSON.stringify(support))
      await page.evaluate(() => document.querySelector('[data-testid="support-miniprogram"]')?.click())
      await new Promise(r => setTimeout(r, 600))
      const minicode = await page.evaluate(() => {
        const img = document.querySelector('.miniprogram-dialog-code')
        const rect = img?.getBoundingClientRect()
        return { visible: !!img && !!rect && rect.width > 0 && rect.height > 0 }
      })
      check('I1: 点击微信小程序按钮弹出小程序码', minicode.visible, JSON.stringify(minicode))
      await page.evaluate(() => {
        const btn = document.querySelector('.el-dialog__headerbtn')
        btn?.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }))
      })
      await new Promise(r => setTimeout(r, 500))
    }
    if (name === 'AI 助手') {
      const aiSection = await page.evaluate(() => {
        const root = document.querySelector('.ai-section')
        return {
          hasSwitch: !!root?.querySelector('.ai-assistant-block .el-switch'),
          hasGuide: (root?.querySelector('.ai-usage-guide')?.innerText || '').length > 0,
          hasConfigButton: !!root?.querySelector('[data-testid="configure-ai"]'),
          text: (root?.innerText || '').slice(0, 120),
        }
      })
      check('I1: AI 助手分组展示总开关、使用方法与模型配置入口',
        aiSection.hasSwitch && aiSection.hasGuide && aiSection.hasConfigButton,
        JSON.stringify(aiSection))
    }
    if (name === '模型与密钥') {
      const center = await page.evaluate(() => ({
        translation: !!document.querySelector('[data-testid="purpose-translation"]'),
        ocr: !!document.querySelector('[data-testid="purpose-ocr"]'),
        ai: !!document.querySelector('[data-testid="purpose-ai"]'),
        aiText: document.querySelector('[data-testid="purpose-ai"]')?.textContent || '',
        deepseekCount: document.querySelectorAll('.credential-engine[data-platform="deepseek"]').length,
        sharedList: !!document.querySelector('[data-testid="shared-credential-list"]'),
        horizontalOverflow: (() => {
          const wrap = document.querySelector('.group-panel-body .el-scrollbar__wrap')
          return wrap ? wrap.scrollWidth > wrap.clientWidth + 1 : true
        })(),
      }))
      check('I1: 模型中心三用途独立、AI 默认未选择且共用凭据去重',
        center.translation && center.ocr && center.ai && center.aiText.includes('未选择（不调用模型）') &&
        center.deepseekCount === 1 && center.sharedList && !center.horizontalOverflow,
        JSON.stringify(center))
      const aiSelect = await page.$('[data-testid="ai-provider-select"]')
      if (aiSelect) {
        await aiSelect.click()
        const optionsId = await page.evaluate(() => document.querySelector('[data-testid="ai-provider-select"] [aria-controls]')?.getAttribute('aria-controls') || '')
        if (optionsId) {
          await page.waitForFunction(id => !!document.getElementById(id)?.querySelector('.el-select-dropdown__item'), { timeout: 2500 }, optionsId).catch(() => null)
        }
        const aiOptions = await page.evaluate(id => id ? (document.getElementById(id)?.textContent || '') : '', optionsId)
        const hasUtoolsAi = await page.evaluate(() => typeof window.utools?.ai === 'function')
        check('I1: AI 下拉无免费模型，uTools AI 仅显式可选且标注额度',
          aiOptions.includes('未选择（不调用模型）') && aiOptions.includes('DeepSeek') &&
          (!hasUtoolsAi || (aiOptions.includes('uTools AI') && aiOptions.includes('消耗'))) &&
          aiOptions.includes('讯飞星火（自配 Key）') &&
          !/B站|MyMemory|Google|本地词典|免配置/.test(aiOptions),
          aiOptions.slice(0, 500))
        await aiSelect.click()
      } else {
        check('I1: AI 下拉无免费模型，uTools AI 仅显式可选且标注额度', false, 'AI provider 选择器不存在')
      }
    }
    if (name === '快捷键') {
      const hasGlobalShortcutUi = await page.evaluate(() => !!document.querySelector('.global-shortcut-list'))
      check('I1: Web/uTools 页面不渲染 Electron 全局快捷键编辑区', !hasGlobalShortcutUi, '')
      const noHorizontalOverflow = await page.evaluate(() => {
        const wrap = document.querySelector('.group-panel-body .el-scrollbar__wrap')
        if (!wrap) return false
        return wrap.scrollWidth <= wrap.clientWidth + 1
      })
      check('I1: 快捷键设置面板无横向溢出', noHorizontalOverflow, '')
    }
    if (name === '配置管理') await page.screenshot({ path: path.join(OUT_DIR, 'interaction-settings-config.png') })
    await page.evaluate(() => document.querySelector('.group-panel-back')?.click())
    await new Promise(r => setTimeout(r, 500))
  }
  const drawerStillFine = await page.evaluate(() => {
    const list = document.querySelector('.group-list')
    return !!list && (list.innerText || '').trim().length > 0
  })
  check('I1: 返回后设置一级列表仍在', drawerStillFine, '')
  await page.keyboard.press('Escape')

  // I2：文本记忆「添加 / 导入」统一对话框 —— 打开即停留在「内置库」tab（既有规格）
  await page.goto(`${base}#/text-memory`, { waitUntil: 'networkidle2' })
  await new Promise(r => setTimeout(r, 1200))
  // 「拼音」按钮开启预览时同为 primary+small，取 .filter-actions 内最后一个按钮（添加/导入）才准确
  await page.evaluate(() => {
    const btns = [...document.querySelectorAll('.filter-actions .el-button')]
    btns[btns.length - 1]?.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }))
  })
  await new Promise(r => setTimeout(r, 1000))
  const dlg = await page.evaluate(() => {
    const dialog = [...document.querySelectorAll('.el-dialog')].find(d => {
      const r = d.getBoundingClientRect()
      return r.width > 100 && getComputedStyle(d).display !== 'none'
    })
    const active = document.querySelector('.el-tabs__item.is-active')
    return {
      dialogVisible: !!dialog,
      activeTab: active?.textContent?.trim() || '',
      dialogTextLen: (dialog?.innerText || '').trim().length,
    }
  })
  check('I2: 添加/导入对话框打开且默认「内置库」tab', dlg.dialogVisible && dlg.activeTab === '内置库' && dlg.dialogTextLen > 0, JSON.stringify(dlg))
  await page.screenshot({ path: path.join(OUT_DIR, 'interaction-import-dialog.png') })
  await page.keyboard.press('Escape')
  await new Promise(r => setTimeout(r, 700))

  // H1：官方首页 home.html 小程序码放大弹层（public/ 静态页，非 SPA 路由）
  // 回归点：码图点击只有埋点没有可见行为；断言原生 dialog 打开/关闭与可访问名称
  const homeUrl = hasWebAppEntry ? `http://127.0.0.1:${port}/` : base.replace(/\/(?:app|index)\.html$/, '/home.html')
  const homeGotoErr = []
  await page.goto(homeUrl, { waitUntil: 'networkidle2' }).catch(e => homeGotoErr.push(e.message))
  await new Promise(r => setTimeout(r, 800))
  const homeProbe = await page.evaluate(() => {
    const dlg = document.querySelector('#minicode-dialog')
    const trigger = document.querySelector('#minicode-trigger')
    const labelEl = dlg?.getAttribute('aria-labelledby') ? document.getElementById(dlg.getAttribute('aria-labelledby')) : null
    return {
      gotoOk: location.pathname === '/' || location.pathname.endsWith('/home.html'),
      hasDialog: !!dlg,
      closedInitially: !!dlg && !dlg.open,
      named: !!labelEl && (labelEl.textContent || '').trim().length > 0,
      triggerNamed: !!trigger && (trigger.getAttribute('aria-label') || '').length > 0,
    }
  })
  check('home: 小程序码弹层存在、初始关闭且具可访问名称', !homeGotoErr.length && homeProbe.gotoOk && homeProbe.hasDialog && homeProbe.closedInitially && homeProbe.named && homeProbe.triggerNamed, JSON.stringify(homeProbe))
  const homeLayout = await page.evaluate(() => {
    const tops = sel => [...document.querySelectorAll(sel)].map(el => Math.round(el.getBoundingClientRect().top))
    const sameRow = arr => arr.length > 1 && arr.every(top => Math.abs(top - arr[0]) <= 1)
    const shots = tops('.shot')
    const cards = tops('#download .card')
    const resources = tops('.footer-grid .footer-col')
    return { scrollHeight: document.documentElement.scrollHeight, shots, cards, resources, shotsRow: sameRow(shots), cardsRow: sameRow(cards), resourcesRow: sameRow(resources) }
  })
  check(
    'home: 桌面端三列截图、三端同排下载、页脚资源分栏且页面紧凑',
    homeLayout.shots.length === 3 && homeLayout.cards.length === 3
      && homeLayout.shotsRow && homeLayout.cardsRow && homeLayout.resourcesRow
      && homeLayout.scrollHeight < 1800,
    JSON.stringify(homeLayout),
  )
  await page.evaluate(() => document.querySelector('#minicode-trigger')?.click())
  await new Promise(r => setTimeout(r, 500))
  const opened = await page.evaluate(() => {
    const dlg = document.querySelector('#minicode-dialog')
    return { open: !!dlg?.open, focusInside: !!dlg && dlg.contains(document.activeElement) }
  })
  check('home: 点击小程序码打开弹层且焦点移入', opened.open && opened.focusInside, JSON.stringify(opened))
  await page.keyboard.press('Escape')
  await new Promise(r => setTimeout(r, 500))
  check('home: Escape 关闭弹层', await page.evaluate(() => !document.querySelector('#minicode-dialog')?.open), '')
  await page.evaluate(() => document.querySelector('#minicode-trigger')?.click())
  await new Promise(r => setTimeout(r, 500))
  await page.evaluate(() => document.querySelector('#minicode-dialog .minicode-close')?.click())
  await new Promise(r => setTimeout(r, 500))
  check('home: 关闭按钮关闭弹层', await page.evaluate(() => !document.querySelector('#minicode-dialog')?.open), '')
  // 窄屏（375px）下弹层宽度随视口收缩，不产生横向滚动
  await page.setViewport({ width: 375, height: 720 })
  await page.evaluate(() => document.querySelector('#minicode-trigger')?.click())
  await new Promise(r => setTimeout(r, 500))
  const overflow = await page.evaluate(() => ({ scrollWidth: document.documentElement.scrollWidth, innerWidth: window.innerWidth }))
  check('home: 窄屏弹层无横向溢出', overflow.scrollWidth <= overflow.innerWidth, JSON.stringify(overflow))
  await page.keyboard.press('Escape')
  await new Promise(r => setTimeout(r, 300))
  await page.setViewport({ width: 1280, height: 800 })

  // H2：不支持 showModal 的老 WebView 降级为 window.open 打开原图
  // 独立 page + evaluateOnNewDocument：文档创建前抹掉 showModal 并 stub window.open，不污染上面的现代浏览器断言
  const legacyPage = await browser.newPage()
  await legacyPage.setViewport({ width: 1280, height: 800 })
  await setupNoStats(legacyPage)
  await legacyPage.evaluateOnNewDocument(() => {
    if (window.HTMLDialogElement) {
      delete window.HTMLDialogElement.prototype.showModal
      if (typeof window.HTMLDialogElement.prototype.showModal === 'function') {
        window.HTMLDialogElement.prototype.showModal = undefined
      }
    }
    window.__openCalls = []
    window.open = function (...openArgs) {
      window.__openCalls.push(openArgs)
      return null
    }
  })
  const legacyGotoErr = []
  await legacyPage.goto(homeUrl, { waitUntil: 'networkidle2' }).catch(e => legacyGotoErr.push(e.message))
  await new Promise(r => setTimeout(r, 800))
  const legacyProbe = await legacyPage.evaluate(() => {
    const dlg = document.querySelector('#minicode-dialog')
    return {
      gotoOk: location.pathname === '/' || location.pathname.endsWith('/home.html'),
      showModalGone: typeof window.HTMLDialogElement?.prototype?.showModal !== 'function',
      // 关闭态不得铺在页面上（老引擎不认识 <dialog> 时由 .minicode-dialog:not([open]) 兜底）
      dialogHidden: !!dlg && getComputedStyle(dlg).display === 'none',
    }
  })
  await legacyPage.evaluate(() => document.querySelector('#minicode-trigger')?.click())
  await new Promise(r => setTimeout(r, 300))
  const legacyCalls = await legacyPage.evaluate(() => window.__openCalls || [])
  check(
    'home: 不支持 showModal 时降级为 window.open 原图',
    !legacyGotoErr.length && legacyProbe.gotoOk && legacyProbe.showModalGone && legacyProbe.dialogHidden
      && legacyCalls.length > 0 && legacyCalls[0][0] === '/static/minicode.png',
    JSON.stringify({ ...legacyProbe, calls: legacyCalls })
  )
  await legacyPage.close()

  // H3：知识库科学实验室入口、自由实验、闯关挑战与知识闯关真实交互
  const wait = (ms) => new Promise(r => setTimeout(r, ms))
  await page.goto(`${base}#/knowledge-memory`, { waitUntil: 'networkidle2' })
  await page.waitForSelector('[data-testid="physics-lab-entry"]', { timeout: 10000 }).catch(() => {})
  await wait(300)
  const labEntry = await page.evaluate(() => {
    const el = document.querySelector('[data-testid="physics-lab-entry"]')
    const r = el?.getBoundingClientRect()
    return { visible: !!el && !!r && r.width > 0 && r.height > 0, text: (el?.innerText || '').slice(0, 60) }
  })
  check('knowledge-memory: 首页展示科学实验室入口', labEntry.visible && labEntry.text.includes('科学实验室'), JSON.stringify(labEntry))
  if (labEntry.visible) await page.click('[data-testid="physics-lab-entry"]')
  await wait(700)
  const labRoute = await page.evaluate(() => ({
    hash: location.hash,
    hasLab: !!document.querySelector('[data-testid="lab-scene-optics"]'),
  }))
  check('knowledge-memory: 点击科学实验室入口进入 /physics-lab', labRoute.hash.includes('/physics-lab') && labRoute.hasLab, JSON.stringify(labRoute))

  await page.goto(`${base}#/physics-lab`, { waitUntil: 'networkidle2' })
  await wait(600)
  await page.click('[data-testid="lab-scene-optics"]')
  await wait(500)
  const opticsDefault = await page.evaluate(() => ({
    visible: !!document.querySelector('[data-testid="optics-lab"]'),
    text: document.querySelector('[data-testid="optics-status"]')?.textContent || '',
  }))
  check('physics-lab: 光学默认折射状态与读数可见', opticsDefault.visible && opticsDefault.text.includes('折射'), opticsDefault.text)
  await page.click('[data-testid="optics-mode-lens"]')
  await wait(200)
  const lensState = await page.evaluate(() => document.querySelector('[data-testid="optics-status"]')?.textContent || '')
  check('physics-lab: 凸透镜默认成像为倒立放大实像', lensState.includes('倒立') && lensState.includes('放大') && lensState.includes('实像'), lensState)

  await page.click('[data-testid="lab-scene-magnetism"]')
  await wait(500)
  await page.click('[data-testid="magnetism-mode-coil"]')
  await wait(200)
  const coilBefore = await page.evaluate(() => ({
    field: document.querySelector('[data-testid="magnetic-field-value"]')?.textContent || '',
    status: document.querySelector('[data-testid="magnetism-status"]')?.textContent || '',
  }))
  await page.click('[data-testid="reverse-current"]')
  await wait(200)
  const coilAfter = await page.evaluate(() => ({
    field: document.querySelector('[data-testid="magnetic-field-value"]')?.textContent || '',
    status: document.querySelector('[data-testid="magnetism-status"]')?.textContent || '',
  }))
  check(
    'physics-lab: 通电螺线管读数与电流反转反馈正确',
    coilBefore.field.includes('μT') && coilAfter.field === coilBefore.field && coilAfter.status.includes('磁场方向向左'),
    JSON.stringify({ coilBefore, coilAfter }),
  )

  await page.evaluate(() => localStorage.removeItem('slowlyrecord_circuit_adventure_progress_v1'))
  await page.click('[data-testid="lab-mode-adventure"]')
  await wait(500)
  const advMap = await page.evaluate(() => ({
    cards: document.querySelectorAll('.level-card').length,
    level2Locked: document.querySelector('[data-testid="adv-level-2"]')?.getAttribute('data-locked'),
    presetCleared: !location.hash.includes('preset='),
    overflow: document.documentElement.scrollWidth > window.innerWidth + 1,
  }))
  check('physics-lab: 闯关地图加载且初始锁定与参数清理正确', advMap.cards === 8 && advMap.level2Locked === 'true' && advMap.presetCleared && !advMap.overflow, JSON.stringify(advMap))

  await page.click('[data-testid="adv-level-1"]')
  await wait(250)
  await page.click('[data-testid="adv-stage-switch"]')
  await wait(950)
  const advClear = await page.evaluate(() => ({
    visible: !!document.querySelector('[data-testid="adv-clear"]'),
    text: document.querySelector('.result-stars')?.textContent || '',
    saved: localStorage.getItem('slowlyrecord_circuit_adventure_progress_v1') || '',
  }))
  check('physics-lab: 第一关通电通关得 3 星并写入本机进度', advClear.visible && advClear.text.includes('★★★') && advClear.saved.includes('"plays":1'), JSON.stringify(advClear))

  await page.goto(`${base}#/physics-lab?mode=adventure`, { waitUntil: 'networkidle2' })
  await page.reload({ waitUntil: 'networkidle2' })
  await wait(600)
  const advPersisted = await page.evaluate(() => ({
    stars: document.querySelector('.summary-row')?.textContent || '',
    level2Locked: document.querySelector('[data-testid="adv-level-2"]')?.getAttribute('data-locked'),
    overflow: document.documentElement.scrollWidth > window.innerWidth + 1,
  }))
  check('physics-lab: 刷新后闯关星级与第二关解锁仍保留', advPersisted.stars.includes('3/24') && advPersisted.level2Locked === 'false' && !advPersisted.overflow, JSON.stringify(advPersisted))

  await page.goto(`${base}#/physics-lab?preset=circuit-ohm`, { waitUntil: 'networkidle2' })
  await wait(350)
  await page.click('[data-testid="lab-mode-adventure"]')
  await wait(350)
  const advFromPreset = await page.evaluate(() => ({
    mode: location.hash.includes('mode=adventure'),
    presetGone: !location.hash.includes('preset='),
    panel: !!document.querySelector('[data-testid="circuit-adventure-panel"]'),
  }))
  check('physics-lab: preset 深链切闯关不被 URL 参数拉回', advFromPreset.mode && advFromPreset.presetGone && advFromPreset.panel, JSON.stringify(advFromPreset))

  await page.goto(`${base}#/physics-lab?mode=adventure&level=8`, { waitUntil: 'networkidle2' })
  await wait(350)
  const lockedTarget = await page.evaluate(() => ({
    notice: document.querySelector('[data-testid="adv-target-notice"]')?.textContent || '',
    playing: !!document.querySelector('[data-testid="adv-play"]'),
  }))
  check('physics-lab: 未解锁 level 深链停留地图并显示持续目标提示', !lockedTarget.playing && lockedTarget.notice.includes('第 8 关') && lockedTarget.notice.includes('第 1–7 关'), JSON.stringify(lockedTarget))

  await page.setViewport({ width: 480, height: 800 })
  await page.click('[data-testid="adv-target-recommended"]')
  await wait(300)
  const narrowPlay = await page.evaluate(() => ({
    playing: !!document.querySelector('[data-testid="adv-play"]'),
    overflow: document.documentElement.scrollWidth > window.innerWidth + 1,
  }))
  check('physics-lab: 480px 窄窗口闯关页无横向溢出', narrowPlay.playing && !narrowPlay.overflow, JSON.stringify(narrowPlay))
  await page.setViewport({ width: 1280, height: 800 })

  await page.goto(`${base}#/knowledge-quiz`, { waitUntil: 'networkidle2' })
  await wait(600)
  await page.evaluate(() => [...document.querySelectorAll('.cat-card')].find(el => el.textContent?.includes('诗词闯关'))?.click())
  await wait(800)
  const poetryPlay = await page.evaluate(() => ({
    title: document.querySelector('.play-header h3')?.textContent || '',
    prompt: document.querySelector('.q-prompt')?.textContent || '',
  }))
  check('knowledge-quiz: 诗词闯关可开始答题', poetryPlay.title.includes('诗词闯关') && poetryPlay.prompt.length > 0, JSON.stringify(poetryPlay))

  await page.reload({ waitUntil: 'networkidle2' })
  await wait(600)
  await page.evaluate(() => [...document.querySelectorAll('.cat-card')].find(el => el.textContent?.includes('句子闯关'))?.click())
  await wait(800)
  const sentencePlay = await page.evaluate(() => ({
    title: document.querySelector('.play-header h3')?.textContent || '',
    prompt: document.querySelector('.q-prompt')?.textContent || '',
  }))
  check('knowledge-quiz: 句子闯关可开始答题', sentencePlay.title.includes('句子闯关') && sentencePlay.prompt.length > 0, JSON.stringify(sentencePlay))

  // 关卡地图与逐级解锁：预置诗词第 1 关 2 星，第 2 关应解锁、第 3 关应锁定，可进入第 2 关
  await page.evaluate(() => {
    localStorage.setItem('slowlyrecord_quiz_progress_v1', JSON.stringify({
      'poetry:1': { level: 1, stars: 2, bestScore: 800, bestCorrect: 8, bestCombo: 5, plays: 1, lastPlayedAt: Date.now() },
    }))
  })
  await page.goto(`${base}#/knowledge-quiz`, { waitUntil: 'networkidle2' })
  await page.reload({ waitUntil: 'networkidle2' })
  await wait(600)
  await page.evaluate(() => document.querySelector('.level-map-btn[data-category="poetry"]')?.click())
  await wait(500)
  const levelMap = await page.evaluate(() => ({
    tiles: document.querySelectorAll('.level-tile').length,
    lv1Unlocked: !document.querySelector('.level-tile[data-level="1"]')?.hasAttribute('disabled'),
    lv2Unlocked: !document.querySelector('.level-tile[data-level="2"]')?.hasAttribute('disabled'),
    lv3Locked: document.querySelector('.level-tile[data-level="3"]')?.hasAttribute('disabled') || false,
  }))
  check('knowledge-quiz: 关卡地图展示多关且按星级逐级解锁', levelMap.tiles >= 2 && levelMap.lv1Unlocked && levelMap.lv2Unlocked && levelMap.lv3Locked, JSON.stringify(levelMap))
  await page.evaluate(() => document.querySelector('.level-tile[data-level="2"]')?.click())
  await wait(800)
  const lv2Play = await page.evaluate(() => ({
    title: document.querySelector('.play-header h3')?.textContent || '',
    prompt: document.querySelector('.q-prompt')?.textContent || '',
  }))
  check('knowledge-quiz: 关卡地图可进入第 2 关且标题带关卡号', lv2Play.title.includes('第 2 关') && lv2Play.prompt.length > 0, JSON.stringify(lv2Play))

  // ── 汇总 ──────────────────────────────────────────────────────────
  const failed = results.filter(r => !r.ok)
  fs.writeFileSync(
    path.join(OUT_DIR, 'report.json'),
    JSON.stringify({ at: new Date().toISOString(), dist: DIST, results }, null, 2)
  )
  console.log(`\n[e2e] 通过 ${results.length - failed.length}/${results.length}，报告已写入 ${path.join(OUT_DIR, 'report.json')}`)

  await browser.close()
  server.close()
  process.exit(Math.min(failed.length, 99))
}

main().catch(e => {
  console.error('[e2e] 执行异常：', e)
  process.exit(2)
})
