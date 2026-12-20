/**
 * 小程序电学场景任务学习闭环 E2E（微信开发者工具模拟器）
 *
 * 覆盖：首页场景入口 → 三步电路实验 → 领取知识卡 → 3 题定向闯关 → 3 卡定向复习 → 分享卡 → 首页完成态。
 *
 * 前置：先用自动化模式启动 slowlyrecord-mp-e2e 工程，端口 9420。
 * 用法：node scripts/e2e/miniprogram-mission.cjs [--ws ws://127.0.0.1:9420] [--out test-results/e2e-miniprogram-mission]
 */
const fs = require('fs')
const path = require('path')

const args = process.argv.slice(2)
function argVal(name, dflt) {
  const i = args.indexOf('--' + name)
  return i >= 0 ? args[i + 1] : dflt
}
const WS = argVal('ws', 'ws://127.0.0.1:9420')
const OUT_DIR = path.resolve(argVal('out', 'test-results/e2e-miniprogram-mission'))
const sleep = (ms) => new Promise(r => setTimeout(r, ms))
const norm = (s) => String(s || '').replace(/\s+/g, ' ').trim()

async function main() {
  const automator = require('miniprogram-automator')
  fs.mkdirSync(OUT_DIR, { recursive: true })
  const mp = await automator.connect({ wsEndpoint: WS })
  const results = []
  const exceptions = []
  const consoleErrors = []
  const check = (name, ok, detail = '') => {
    results.push({ name, ok, detail })
    console.log(`${ok ? '  ✓' : '  ✗'} ${name}${detail ? ' — ' + detail : ''}`)
    if (!ok) throw new Error(`${name}: ${detail}`)
  }
  const textOf = async (el) => norm(await el.text())
  const byXPath = (page, xpath) => page.getElementByXpath(xpath).catch(() => null)
  const mustXPath = async (page, xpath, label) => {
    const el = await byXPath(page, xpath)
    if (!el) throw new Error(`找不到元素：${label || xpath}`)
    return el
  }
  const requireText = async (page, selector, includes, name) => {
    await page.waitFor(350)
    const current = await mp.currentPage()
    const el = selector.startsWith('//') ? await byXPath(current, selector) : await current.$(selector)
    const text = el ? await textOf(el) : ''
    check(name, !!el && text.includes(includes), text || '元素不存在')
    return text
  }
  mp.on('exception', (e) => exceptions.push(String(e).slice(0, 300)))
  mp.on('console', (e) => {
    const text = typeof e === 'string' ? e : JSON.stringify(e)
    if (/error/i.test(text)) consoleErrors.push(text.slice(0, 300))
  })

  try {
    await mp.callWxMethod('setStorageSync', 'sr_stats_optout', '1')
    await mp.callWxMethod('setStorageSync', 'slowlyrecord-onboarded', '1')
    await mp.callWxMethod('removeStorageSync', 'slowlyrecord_lab_missions_v1')
    await mp.callWxMethod('removeStorageSync', 'slowlyrecord_quiz_mission_progress_v1')
    await mp.callWxMethod('removeStorageSync', 'slowlyrecord_quiz_progress_v1')
    await mp.callWxMethod('removeStorageSync', 'knowledge_memory_imported')

    // 1. 首页入口
    let page = await mp.reLaunch('/pages/index/index')
    await page.waitFor(1200)
    page = await mp.currentPage()
    await requireText(page, '.lab-mission-card', '3 分钟电路挑战', 'mission: 首页展示电路挑战入口')
    await requireText(page, '.lab-mission-action', '开始挑战', 'mission: 初始状态为开始挑战')
    await (await mustXPath(page, '//view[contains(@class,"lab-mission-card")]', '首页任务卡')).tap()
    for (let i = 0; i < 10; i++) {
      await sleep(600)
      page = await mp.currentPage()
      if (page.path === 'subPackages/pages-knowledge/physics-lab') break
    }

    // 2. 三步游戏化实验（自定义组件内部节点使用 XPath 查询）
    page = await mp.currentPage()
    check('mission: 进入任务实验页', page.path === 'subPackages/pages-knowledge/physics-lab', page.path)
    await requireText(page, '//*[contains(@class,"hud-goal")]', '点一下开关', 'mission: 第一步游戏目标正确')
    check('mission: 游戏画布已渲染', !!(await byXPath(page, '//canvas[contains(@class,"game-canvas")]')))
    const switchBtn = await mustXPath(page, '//button[contains(@class,"game-switch-btn")]', '游戏开关按钮')
    const switchSize = await switchBtn.size()
    check('mission: 大开关按钮可见且可点', switchSize.width > 200 && switchSize.height >= 40, JSON.stringify(switchSize))
    await switchBtn.tap()
    await requireText(page, '//*[contains(@class,"step-celebrate")]', '电源、用电器、导线和开关连成闭合电路', 'mission: 第一步完成结论')
    await (await mustXPath(page, '//button[contains(@class,"next-step-btn")]', '下一步 1')).tap()

    await requireText(page, '//*[contains(@class,"hud-goal")]', '1.00 A', 'mission: 第二步游戏目标正确')
    await requireText(page, '//*[contains(@class,"game-hint")]', '＋', 'mission: 第二步初始给出方向提示')
    const plusBtn = await mustXPath(page, '//button[contains(@class,"gate-btn") and contains(., "＋")]', '增大电阻按钮')
    await plusBtn.tap()
    await sleep(120)
    await plusBtn.tap()
    await page.waitFor(600)
    await requireText(page, '//*[contains(@class,"gauge-readout")]', '1.00 A', 'mission: 第二步电流为 1.00 A')
    await requireText(page, '//*[contains(@class,"step-celebrate")]', '指针进绿区啦', 'mission: 第二步完成')
    await (await mustXPath(page, '//button[contains(@class,"next-step-btn")]', '下一步 2')).tap()

    await requireText(page, '//*[contains(@class,"hud-goal")]', '0.50 A', 'mission: 第三步游戏目标正确')
    const slider = await mustXPath(page, '//view[contains(@class,"gate-slider-box")]//slider', '电阻闸门滑块')
    await slider.slideTo(24)
    await slider.trigger('changing', { value: 24 })
    await slider.trigger('change', { value: 24 })
    await page.waitFor(600)
    await requireText(page, '//*[contains(@class,"gauge-readout")]', '0.50 A', 'mission: 第三步电流为 0.50 A')
    await requireText(page, '//*[contains(@class,"mission-panel")]', '电压不变，电阻加倍，电流减半', 'mission: 第三步完成结论')
    check('mission: 展示 3 张知识卡摘要', (await page.$$('.card-chip')).length === 3)
    const savedMission = await mp.callWxMethod('getStorageSync', 'slowlyrecord_lab_missions_v1')
    check('mission: 完成标记已写入本地', String(savedMission).includes('circuit-basic'), String(savedMission).slice(0, 120))
    await mp.screenshot({ path: path.join(OUT_DIR, 'mission-lab-done.png') }).catch(() => {})

    // 3. 领卡并进入 3 题定向闯关
    await (await mustXPath(page, '//button[contains(., "领取知识卡，做 3 题")]', '领取知识卡')).tap()
    await page.waitFor(1200)
    page = await mp.currentPage()
    check('mission: 进入定向闯关页', page.path === 'subPackages/pages-quiz/quiz-play', page.path)
    await requireText(page, '.title', '电学挑战 · 3 题检验', 'mission: 定向闯关标题')
    for (let i = 0; i < 3; i++) {
      const options = await page.$$('.choice-item')
      check(`mission: 第 ${i + 1} 题有 4 个选项`, options.length === 4)
      await options[0].tap()
      await sleep(200)
      await (await mustXPath(page, '//button[contains(@class,"next-btn")]', '下一题')).tap()
      await sleep(300)
    }
    await page.waitFor(800)
    page = await mp.currentPage()
    check('mission: 进入闯关结算页', page.path === 'subPackages/pages-quiz/quiz-result', page.path)
    await requireText(page, '.result-title', '电路挑战检验完成', 'mission: 任务闯关结算标题')
    const normalProgress = await mp.callWxMethod('getStorageSync', 'slowlyrecord_quiz_progress_v1')
    const missionProgress = await mp.callWxMethod('getStorageSync', 'slowlyrecord_quiz_mission_progress_v1')
    check('mission: 不污染普通关卡进度', !normalProgress || normalProgress === '{}', String(normalProgress))
    check('mission: 任务闯关进度单独落盘', String(missionProgress).includes('circuit-basic'), String(missionProgress).slice(0, 120))
    await (await mustXPath(page, '//button[contains(., "去复习本次 3 张卡")]', '去复习')).tap()
    await page.waitFor(1200)

    // 4. 3 卡定向复习
    page = await mp.currentPage()
    check('mission: 进入定向复习页', page.path === 'subPackages/pages-knowledge/knowledge-practice', page.path)
    for (let i = 0; i < 8 && !(await page.$('.mission-banner')); i++) await sleep(500)
    await requireText(page, '.mission-banner', '本次只复习任务关联的 3 张卡', 'mission: 复习页明确整包导入与 3 卡范围')
    for (let i = 0; i < 3; i++) {
      await (await mustXPath(page, '//view[contains(@class,"flip-card")]', '翻卡')).tap()
      await sleep(200)
      await (await mustXPath(page, '//button[contains(@class,"btn-remember")]', '记住了')).tap()
      await sleep(300)
    }
    await requireText(page, '.result-title', '任务复习完成', 'mission: 定向复习完成')
    await (await mustXPath(page, '//button[contains(., "分享任务结果")]', '分享任务结果')).tap()
    await page.waitFor(1200)
    page = await mp.currentPage()
    const shareImg = await mustXPath(page, '//image[contains(@class,"share-preview")]', '分享卡预览图')
    const shareSrc = await shareImg.attribute('src')
    check('mission: 分享卡图片生成成功', Boolean(shareSrc), String(shareSrc).slice(0, 80))
    await mp.screenshot({ path: path.join(OUT_DIR, 'mission-share.png') }).catch(() => {})
    await (await mustXPath(page, '//text[contains(@class,"share-close")]', '关闭分享')).tap()
    await sleep(250)
    await (await mustXPath(page, '//button[contains(., "返回首页")]', '返回首页')).tap()
    await page.waitFor(1000)

    // 5. 首页完成态
    page = await mp.currentPage()
    await requireText(page, '.lab-mission-card', '电路挑战已完成 · 去复习', 'mission: 首页显示已完成去复习')
    await mp.screenshot({ path: path.join(OUT_DIR, 'mission-home-done.png') }).catch(() => {})
  } catch (e) {
    check('执行异常中断', false, String(e).slice(0, 400))
  } finally {
    check('无未捕获页面异常', exceptions.length === 0, exceptions[0] || '')
    fs.writeFileSync(path.join(OUT_DIR, 'report.json'), JSON.stringify({ at: new Date().toISOString(), results, exceptions, consoleErrors }, null, 2))
    await mp.disconnect().catch(() => {})
  }

  const failed = results.filter(r => !r.ok)
  console.log(`\n[e2e-mp-mission] 通过 ${results.length - failed.length}/${results.length}，console.error=${consoleErrors.length}`)
  process.exit(Math.min(failed.length, 99))
}

main().catch(e => {
  console.error('[e2e-mp-mission] 执行异常：', e)
  process.exit(2)
})
