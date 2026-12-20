/**
 * Electron 黑盒 E2E（真实打包主进程 + Playwright _electron 驱动）
 *
 * 用法：
 *   npm run test:e2e:electron        # xvfb 虚拟屏下驱动 dist-electron（不弹真窗口）
 *   node scripts/e2e/electron.cjs --main dist-electron/main.js --out test-results/e2e-electron
 *
 * 做什么：
 *   1. 用 Playwright _electron 以生产模式启动 dist-electron/main.js（loadFile 真实产物）
 *   2. 断言主窗口出现、页面渲染非空白、无 pageerror
 *   3. hash 路由导航冒烟（dictation / selftest 诊断页 JSON 断言）
 *   4. 截图存档并优雅退出
 *
 * 退出码 = 失败检查数（0 表示全部通过）。
 */
const path = require('path')
const fs = require('fs')

const args = process.argv.slice(2)
function argVal(name, dflt) {
  const i = args.indexOf('--' + name)
  return i >= 0 ? args[i + 1] : dflt
}
const MAIN = path.resolve(argVal('main', 'dist-electron/main.js'))
const OUT_DIR = path.resolve(argVal('out', 'test-results/e2e-electron'))

// 逐路由断言要点（与 blackbox.cjs 的 ROUTE_MATRIX 口径一致）
const ROUTES = [
  { route: 'word', expect: '单词复习主界面' },
  { route: 'dictation', expect: '听写练习' },
  { route: 'selftest', expect: '诊断页自检 JSON' },
]

async function main() {
  if (!fs.existsSync(MAIN)) {
    console.error(`[e2e-electron] 主进程不存在：${MAIN}，请先 npm run build:electron`)
    process.exit(2)
  }
  fs.mkdirSync(OUT_DIR, { recursive: true })

  let playwrightCore
  try {
    playwrightCore = require('playwright-core')
  } catch {
    console.error('[e2e-electron] 未安装 playwright-core：npm i -D playwright-core')
    process.exit(2)
  }
  const { _electron: electron } = playwrightCore

  // 直接用项目依赖里的 Electron 二进制，避免 playwright 再次下载
  const electronBin = path.join(__dirname, '../../node_modules/electron/dist/electron')

  const results = []
  const check = (name, ok, detail) => {
    results.push({ name, ok, detail })
    console.log(`${ok ? '  ✓' : '  ✗'} ${name}${detail ? ' — ' + detail : ''}`)
  }

  console.log(`\n[e2e-electron] 主进程：${MAIN}`)
  console.log(`[e2e-electron] 截图存档：${OUT_DIR}\n`)

  const app = await electron.launch({
    executablePath: fs.existsSync(electronBin) ? electronBin : undefined,
    args: [MAIN, '--no-sandbox', '--disable-gpu'],
    env: { ...process.env, SR_STATS_OPTOUT: '1' },
    timeout: 60000,
  })

  const pageErrors = []
  let collectIntercepts = 0
  let win
  try {
    win = await app.firstWindow()
    // 首屏后安装的双保险：若仍有 /collect 请求被拦到，说明运行时禁用标记失效
    await win.route('**/collect', route => {
      collectIntercepts++
      route.abort()
    })
    win.on('pageerror', err => pageErrors.push(String(err).slice(0, 300)))
    await win.waitForLoadState('domcontentloaded', { timeout: 30000 })
    await new Promise(r => setTimeout(r, 2500))

    const probe = await win.evaluate(() => ({
      url: location.href,
      bodyTextLen: (document.body.innerText || '').trim().length,
      appChildren: document.querySelector('#app')?.children.length ?? 0,
      statsOptOut: window.electronAPI?.statsOptOut === true,
    }))
    check('Electron: 主窗口出现且页面非空白', probe.bodyTextLen > 0 && probe.appChildren > 0, JSON.stringify(probe))
    check('Electron: E2E 统计禁用标记生效', probe.statsOptOut, JSON.stringify({ statsOptOut: probe.statsOptOut }))
    await win.screenshot({ path: path.join(OUT_DIR, 'electron-first-window.png') })

    // 全局快捷键：preload API 就绪、配置结构完整、非法键位被拒绝且不污染现有配置
    const shortcutApi = await win.evaluate(() => ({
      hasSet: typeof window.electronAPI?.setGlobalShortcut === 'function',
      hasGet: typeof window.electronAPI?.getGlobalShortcuts === 'function',
      hasErrorListener: typeof window.electronAPI?.onGlobalShortcutError === 'function',
    }))
    check(
      'Electron: 全局快捷键 IPC 已暴露',
      shortcutApi.hasSet && shortcutApi.hasGet && shortcutApi.hasErrorListener,
      JSON.stringify(shortcutApi),
    )

    const shortcutsBefore = await win.evaluate(() => window.electronAPI?.getGlobalShortcuts?.())
    const actionIds = ['toggle-window', 'screen-capture', 'quick-translate', 'word-select']
    check(
      'Electron: 全局快捷键配置含 4 个动作',
      !!shortcutsBefore?.bindings && actionIds.every(id => typeof shortcutsBefore.bindings[id] === 'string'),
      JSON.stringify(shortcutsBefore?.bindings),
    )

    const rejected = await win.evaluate(async () => {
      const current = await window.electronAPI?.getGlobalShortcuts?.()
      const payload = { ...(current?.bindings || {}), 'toggle-window': 'ctrl+w' }
      const result = await window.electronAPI?.setGlobalShortcut?.(payload)
      return { result, after: await window.electronAPI?.getGlobalShortcuts?.() }
    })
    check(
      'Electron: 危险全局键位被拒绝并保持原配置',
      rejected?.result?.ok === false
        && rejected.result.failed?.some((item) => item.action === 'toggle-window')
        && JSON.stringify(rejected.after?.bindings) === JSON.stringify(shortcutsBefore?.bindings),
      JSON.stringify(rejected?.result),
    )

    // 撞键触发主进程「注册后失败 → 整体回滚」路径：两个动作绑定同一组合键
    const conflict = await win.evaluate(async () => {
      const current = await window.electronAPI?.getGlobalShortcuts?.()
      const original = current?.bindings || {}
      const payload = { ...original, 'toggle-window': 'ctrl+alt+shift+f11', 'screen-capture': 'ctrl+alt+shift+f11' }
      const result = await window.electronAPI?.setGlobalShortcut?.(payload)
      return { result, after: await window.electronAPI?.getGlobalShortcuts?.() }
    })
    check(
      'Electron: 撞键注册失败后整体回滚且不落盘',
      conflict?.result?.ok === false
        && JSON.stringify(conflict.after?.bindings) === JSON.stringify(shortcutsBefore?.bindings),
      JSON.stringify(conflict?.result),
    )

    // 合法改键立即生效，再恢复原配置（保持开发机/CI 现有键位不被测试污染）
    const applyRestore = await win.evaluate(async (original) => {
      const modified = { ...original, 'word-select': 'ctrl+alt+shift+f12' }
      const applied = await window.electronAPI?.setGlobalShortcut?.(modified)
      const afterApply = await window.electronAPI?.getGlobalShortcuts?.()
      const restored = await window.electronAPI?.setGlobalShortcut?.(original)
      const afterRestore = await window.electronAPI?.getGlobalShortcuts?.()
      return { applied, afterApply, restored, afterRestore }
    }, shortcutsBefore?.bindings)
    check(
      'Electron: 合法改键立即生效并可恢复原配置',
      applyRestore?.applied?.ok === true
        && applyRestore.afterApply?.bindings?.['word-select'] === 'ctrl+alt+shift+f12'
        && applyRestore.restored?.ok === true
        && JSON.stringify(applyRestore.afterRestore?.bindings) === JSON.stringify(shortcutsBefore?.bindings),
      JSON.stringify({ applied: applyRestore?.applied, restored: applyRestore?.restored }),
    )

    // 单项停用写入空字符串并生效，再恢复原配置
    const disableRestore = await win.evaluate(async (original) => {
      const disabled = { ...original, 'screen-capture': '' }
      const applied = await window.electronAPI?.setGlobalShortcut?.(disabled)
      const afterDisable = await window.electronAPI?.getGlobalShortcuts?.()
      const restored = await window.electronAPI?.setGlobalShortcut?.(original)
      const afterRestore = await window.electronAPI?.getGlobalShortcuts?.()
      return { applied, afterDisable, restored, afterRestore }
    }, shortcutsBefore?.bindings)
    check(
      'Electron: 单项停用生效并可恢复原配置',
      disableRestore?.applied?.ok === true
        && disableRestore.afterDisable?.bindings?.['screen-capture'] === ''
        && disableRestore.restored?.ok === true
        && JSON.stringify(disableRestore.afterRestore?.bindings) === JSON.stringify(shortcutsBefore?.bindings),
      JSON.stringify({ applied: disableRestore?.applied, restored: disableRestore?.restored }),
    )

    // 设置页 Electron 专属全局快捷键编辑区：真实 Electron 环境下平台分支应渲染可编辑行
    await win.evaluate(() => {
      const h = [...document.querySelectorAll('.el-header span, .el-header div, .el-header button')]
      h.find(el => (el.textContent || '').trim() === '⋯')?.click()
    })
    await new Promise(r => setTimeout(r, 1200))
    const openShortcutSettings = async () => {
      await win.evaluate(() => {
        const entries = [...document.querySelectorAll('.group-entry')]
        entries.find(e => e.querySelector('.group-entry-name')?.textContent?.trim() === '快捷键')?.click()
      })
      await new Promise(r => setTimeout(r, 700))
      return win.evaluate(() => document.querySelector('.group-panel-title')?.textContent?.trim() || '')
    }
    let settingsTitle = await openShortcutSettings()
    if (settingsTitle !== '快捷键') settingsTitle = await openShortcutSettings()
    const globalUi = await win.evaluate(() => ({
      title: document.querySelector('.group-panel-title')?.textContent?.trim() || '',
      rows: [...document.querySelectorAll('.global-shortcut-list .shortcut-row:not(.shortcut-row-head)')]
        .map(row => (row.querySelector('.col-label')?.textContent || '').trim()),
      bindings: [...document.querySelectorAll('.global-shortcut-list .binding-button')]
        .map(btn => (btn.textContent || '').trim()),
    }))
    check(
      'Electron: 设置页渲染 4 个可编辑全局快捷键行',
      globalUi.title === '快捷键'
        && globalUi.rows.length === 4
        && globalUi.rows.some(label => label.includes('显示 / 隐藏主窗口'))
        && globalUi.bindings.some(text => text === 'Ctrl + Shift + W'),
      JSON.stringify(globalUi),
    )
    await win.keyboard.press('Escape')
    await new Promise(r => setTimeout(r, 600))

    // 独立听写窗：先写入一个 2 天前到期的 0 级词，避免全新用户目录被「暂无待复习单词」拦截
    await win.evaluate(async () => {
      const db = await new Promise((resolve, reject) => {
        const req = indexedDB.open('slowly-record-db', 1)
        req.onsuccess = () => resolve(req.result)
        req.onerror = () => reject(req.error)
      })
      const now = Date.now()
      const learnDate = new Date(now - 2 * 86400000)
      const word = {
        _id: `e2e-due-${now}`,
        text: 'e2edictation',
        explains: 'E2E 听写测试词',
        level: 0,
        isReview: true,
        remember: false,
        explainedHidden: false,
        ctime: learnDate,
        learnDate,
        updatedAt: now,
      }
      const tx = db.transaction('documents', 'readwrite')
      const generation = `e2e-${now}`
      tx.objectStore('documents').put({
        _id: `slowly-record-wordbank-chunk-v2:default:g:${generation}:0`,
        type: 'wordbank-chunk',
        bankId: 'default',
        chunkIndex: 0,
        totalChunks: 1,
        generation,
        words: [word],
        updatedAt: now,
      })
      tx.objectStore('documents').put({
        _id: 'slowly-record-wordbank-chunk-v2:default:manifest',
        type: 'wordbank-manifest',
        bankId: 'default',
        activeGeneration: generation,
        totalChunks: 1,
        updatedAt: now,
      })
      tx.objectStore('documents').put({
        _id: 'slowly-record-wordbank-meta-v2',
        type: 'wordbank-meta',
        banks: [{ id: 'default', name: '默认词库', createdAt: now, updatedAt: now, isDefault: true, language: 'en' }],
        updatedAt: now,
      })
      await new Promise((resolve, reject) => {
        tx.oncomplete = resolve
        tx.onerror = () => reject(tx.error)
      })
      location.reload()
    })
    await win.waitForLoadState('domcontentloaded')
    await new Promise(r => setTimeout(r, 2000))

    // 独立听写窗：Electron 专属入口，复用 focus.html 听写模式并默认置顶
    const dictationWindowPromise = app.waitForEvent('window', { timeout: 10000 }).catch(() => null)
    await win.evaluate(() => {
      const h = [...document.querySelectorAll('.el-header span, .el-header div, .el-header button')]
      h.find(el => (el.textContent || '').trim() === '☰')?.click()
    })
    await new Promise(r => setTimeout(r, 700))
    await win.evaluate(() => document.querySelector('[data-testid="open-dictation-window"]')?.click())
    const dictationWin = await dictationWindowPromise
    check('Electron: 独立听写窗子窗口已打开', !!dictationWin)
    if (dictationWin) {
      await dictationWin.waitForLoadState('domcontentloaded')
      await new Promise(r => setTimeout(r, 800))
      const probe = await dictationWin.evaluate(() => ({
        url: location.href,
        modeLabel: document.getElementById('mode-label')?.textContent?.trim() || '',
        hasDictationInput: !!document.getElementById('dictation-input'),
      }))
      check(
        'Electron: 独立听写窗进入听写模式且默认置顶',
        probe.url.includes('mode=dictation')
          && probe.url.includes('alwaysOnTop=true')
          && probe.modeLabel === '听写'
          && probe.hasDictationInput,
        JSON.stringify(probe),
      )
      await dictationWin.screenshot({ path: path.join(OUT_DIR, 'electron-dictation-window.png') }).catch(() => {})
      await dictationWin.close().catch(() => {})
    }

    for (const { route, expect } of ROUTES) {
      pageErrors.length = 0
      await win.evaluate(h => { location.hash = `#/${h}` }, route)
      await new Promise(r => setTimeout(r, 2000))
      const p = await win.evaluate(() => ({
        hash: location.hash,
        bodyTextLen: (document.body.innerText || '').trim().length,
      }))
      let ok = p.bodyTextLen > 0 && p.hash === `#/${route}`
      let detail = JSON.stringify(p)
      if (route === 'selftest') {
        const st = await win.evaluate(() => {
          const el = document.querySelector('.selftest')
          let platform = null
          try { platform = JSON.parse(el?.textContent || 'null')?.platform ?? null } catch {}
          return platform
        })
        ok = ok && !!st
        detail = `platform=${st}`
      }
      check(`Electron: ${route} 导航非空白${expect ? `（${expect}）` : ''}`, ok, detail)
      await win.screenshot({ path: path.join(OUT_DIR, `electron-${route.replace(/\//g, '_')}.png`) })
      check(`Electron: ${route} 无渲染崩溃`, pageErrors.length === 0, pageErrors[0] || '')
    }
    check('Electron: E2E 零统计上报（无 /collect 请求被拦截）', collectIntercepts === 0, `intercepts=${collectIntercepts}`)
  } catch (e) {
    check('Electron: 启动/执行', false, String(e).slice(0, 300))
  } finally {
    await win?.screenshot({ path: path.join(OUT_DIR, 'electron-final.png') }).catch(() => {})
    await app.close().catch(() => {})
  }

  const failed = results.filter(r => !r.ok)
  fs.writeFileSync(
    path.join(OUT_DIR, 'report.json'),
    JSON.stringify({ at: new Date().toISOString(), main: MAIN, results }, null, 2)
  )
  console.log(`\n[e2e-electron] 通过 ${results.length - failed.length}/${results.length}，报告已写入 ${path.join(OUT_DIR, 'report.json')}`)
  process.exit(Math.min(failed.length, 99))
}

main().catch(e => {
  console.error('[e2e-electron] 执行异常：', e)
  process.exit(2)
})
