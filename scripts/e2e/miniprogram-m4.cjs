/**
 * 小程序知识闯关与三类物理实验交互验收（微信开发者工具模拟器）
 *
 * 前置：先用自动化模式启动 slowlyrecord-mp-e2e 工程，端口 9420。
 * 用法：node scripts/e2e/miniprogram-m4.cjs [--ws ws://127.0.0.1:9420] [--out test-results/e2e-miniprogram-m4]
 */
const fs = require('fs')
const path = require('path')

const args = process.argv.slice(2)
function argVal(name, dflt) {
  const i = args.indexOf('--' + name)
  return i >= 0 ? args[i + 1] : dflt
}
const WS = argVal('ws', 'ws://127.0.0.1:9420')
const OUT_DIR = path.resolve(argVal('out', 'test-results/e2e-miniprogram-m4'))
const sleep = (ms) => new Promise(r => setTimeout(r, ms))
const norm = (s) => String(s || '').replace(/\s+/g, ' ').trim()

async function main() {
  const automator = require('miniprogram-automator')
  fs.mkdirSync(OUT_DIR, { recursive: true })
  const mp = await automator.connect({ wsEndpoint: WS })
  await mp.callWxMethod('setStorageSync', 'sr_stats_optout', '1')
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
    await page.waitFor(450)
    const current = await mp.currentPage()
    const el = selector.startsWith('//') ? await byXPath(current, selector) : await current.$(selector)
    const text = el ? await textOf(el) : ''
    check(name, !!el && text.includes(includes), text || '元素不存在')
    return text
  }
  const tapByText = async (page, selector, text) => {
    const elements = await page.$$(selector)
    for (const el of elements) {
      if ((await textOf(el)).includes(text)) {
        await el.tap()
        return true
      }
    }
    return false
  }

  mp.on('exception', (e) => exceptions.push(String(e).slice(0, 300)))
  mp.on('console', (e) => {
    const text = typeof e === 'string' ? e : JSON.stringify(e)
    if (/error/i.test(text)) consoleErrors.push(text.slice(0, 300))
  })

  try {
    // 1. 诗词闯关完整 10 题 + 进度落盘
    let page = await mp.reLaunch('/subPackages/pages-quiz/quiz-home')
    await page.waitFor(1000)
    check('quiz: 五个分类均可点击', (await page.$$('.category-card')).length === 5)
    check('quiz: 可进入诗词闯关', await tapByText(page, '.category-card', '诗词闯关'))
    await page.waitFor(1200)
    page = await mp.currentPage()
    await requireText(page, '.title', '诗词闯关', 'quiz: 诗词分类标题正确')
    for (let i = 0; i < 10; i++) {
      const options = await page.$$('.choice-item')
      check(`quiz: 第 ${i + 1} 题有 4 个选项`, options.length === 4)
      await options[0].tap()
      await sleep(180)
      const next = await page.$('.next-btn')
      if (!next) throw new Error(`第 ${i + 1} 题作答后没有下一题按钮`)
      await next.tap()
      await sleep(280)
    }
    await page.waitFor(1000)
    page = await mp.currentPage()
    await requireText(page, '.result-title', '第 1 关完成', 'quiz: 10 题后进入结算页')
    const savedProgress = await mp.callWxMethod('getStorageSync', 'slowlyrecord_quiz_progress_v1')
    check('quiz: 闯关进度已写入本地存储', typeof savedProgress === 'string' && savedProgress.includes('poetry:1'), String(savedProgress).slice(0, 160))

    // 2. 句子分类真实进入
    page = await mp.reLaunch('/subPackages/pages-quiz/quiz-home')
    await page.waitFor(800)
    check('quiz: 可进入句子闯关', await tapByText(page, '.category-card', '句子闯关'))
    await page.waitFor(1000)
    page = await mp.currentPage()
    await requireText(page, '.title', '句子闯关', 'quiz: 句子分类标题正确')
    await requireText(page, '.q-text', '的意思是？', 'quiz: 句子题题干为英文句意选择')

    // 3. 电学：导通/断开开关；光学：知识包按钮进入、成像与无穷远状态
    page = await mp.reLaunch('/subPackages/pages-knowledge/physics-lab')
    await page.waitFor(1000)
    page = await mp.currentPage()
    await requireText(page, '//view[contains(@class,"status-banner")]', '回路导通', 'lab: 电学默认串联导通')
    const switchBtn = await mustXPath(page, '//button[contains(@class,"switch-btn")]', '电学开关')
    await switchBtn.tap()
    await sleep(250)
    await requireText(page, '//view[contains(@class,"status-banner")]', '断路', 'lab: 断开开关后显示断路')
    await switchBtn.tap()
    await sleep(250)
    await requireText(page, '//view[contains(@class,"status-banner")]', '回路导通', 'lab: 重新闭合后恢复导通')

    page = await mp.reLaunch('/subPackages/pages-knowledge/knowledge-detail?packId=physics-optics')
    await page.waitFor(1400)
    const simulationBtn = await mustXPath(page, '//button[contains(@class,"btn-simulation")]', '光学知识包做实验按钮')
    check('lab: 光学知识包显示做实验按钮', true)
    await simulationBtn.tap()
    await page.waitFor(1000)
    page = await mp.currentPage()
    await requireText(page, '//view[contains(@class,"status-banner")]', '折射', 'lab: 知识包按钮进入光学实验')
    const lensChip = await mustXPath(page, '//view[contains(@class,"mode-chip") and contains(., "凸透镜成像")]', '凸透镜成像模式')
    await lensChip.tap()
    await sleep(250)
    await requireText(page, '//view[contains(@class,"status-banner")]', '倒立放大实像', 'lab: 凸透镜默认成像状态正确')
    const objectDistanceSlider = await mustXPath(page, '//view[contains(@class,"slider-row")][2]//slider', '物距滑块')
    await objectDistanceSlider.slideTo(30)
    await objectDistanceSlider.trigger('changing', { value: 30 })
    await objectDistanceSlider.trigger('change', { value: 30 })
    await sleep(250)
    await requireText(page, '//view[contains(@class,"status-banner")]', '像在无穷远处', 'lab: 物距等于焦距时显示无穷远')

    // 4. 电磁：螺线管反向电流与铁芯增强
    page = await mp.reLaunch('/subPackages/pages-knowledge/physics-lab?presetId=magnetism-electromagnet')
    await page.waitFor(1000)
    page = await mp.currentPage()
    await requireText(page, '//view[contains(@class,"status-banner")]', '磁场方向向右', 'lab: 螺线管默认磁场向右')
    const readField = async () => (await textOf(await mustXPath(page, '//view[contains(@class,"readout-row")]', '磁场读数'))).replace('磁感应强度 B', '')
    const fieldBefore = await readField()
    const reverseBtn = await mustXPath(page, '//button[contains(@class,"action-btn") and contains(@class,"secondary") and contains(., "反转电流")]', '反转电流')
    await reverseBtn.tap()
    await sleep(250)
    await requireText(page, '//view[contains(@class,"status-banner")]', '磁场方向向左', 'lab: 反转电流后磁场向左')
    const fieldAfterReverse = await readField()
    check('lab: 反转电流不改变磁场大小', fieldBefore === fieldAfterReverse && fieldBefore.includes('251.3'), `${fieldBefore} -> ${fieldAfterReverse}`)
    const coreBtn = await mustXPath(page, '//button[contains(@class,"action-btn") and contains(@class,"secondary") and contains(., "铁芯")]', '铁芯开关')
    await coreBtn.tap()
    await sleep(250)
    const fieldWithCore = await readField()
    check('lab: 插入铁芯后磁场增强', fieldWithCore !== fieldBefore && fieldWithCore.includes('50.27'), `${fieldBefore} -> ${fieldWithCore}`)

    await mp.screenshot({ path: path.join(OUT_DIR, 'physics-lab.png') }).catch(() => {})
  } catch (e) {
    check('执行异常中断', false, String(e).slice(0, 400))
  } finally {
    check('无未捕获页面异常', exceptions.length === 0, exceptions[0] || '')
    fs.writeFileSync(path.join(OUT_DIR, 'report.json'), JSON.stringify({ at: new Date().toISOString(), results, exceptions, consoleErrors }, null, 2))
    await mp.disconnect().catch(() => {})
  }

  const failed = results.filter(r => !r.ok)
  console.log(`\n[e2e-mp-m4] 通过 ${results.length - failed.length}/${results.length}，console.error=${consoleErrors.length}`)
  process.exit(Math.min(failed.length, 99))
}

main().catch(e => {
  console.error('[e2e-mp-m4] 执行异常：', e)
  process.exit(2)
})
