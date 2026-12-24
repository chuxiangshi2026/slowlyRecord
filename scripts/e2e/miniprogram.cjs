/**
 * 微信小程序模拟器黑盒 E2E（微信开发者工具自动化 + miniprogram-automator）
 *
 * 前置：开发者工具已登录并开启服务端口，以自动化模式启动隔离测试项目。
 * 用法：
 *   node scripts/e2e/miniprogram.cjs [--ws ws://127.0.0.1:9420] [--out test-results/e2e-miniprogram]
 *
 * 覆盖：pages.json 全部主包/分包页面的受控数据加载与关键交互冒烟。
 * 测试会写入带 e2e 标识的夹具数据，只应连接专用测试项目，勿用于个人真实数据项目。
 * 退出码 = 失败检查数（0 表示全部通过）。
 */
const fs = require('fs')
const path = require('path')

const args = process.argv.slice(2)
function argVal(name, dflt) {
  const i = args.indexOf('--' + name)
  return i >= 0 ? args[i + 1] : dflt
}
const WS = argVal('ws', 'ws://127.0.0.1:9420')
const OUT_DIR = path.resolve(argVal('out', 'test-results/e2e-miniprogram'))
const PAGES_JSON = path.resolve(__dirname, '../../mobile/src/pages.json')

const QUERY_BY_ROUTE = {
  'subPackages/pages-tools/add-word/add-word': '',
  'subPackages/pages-memory/number-memory/entry-edit': '?id=e2e_entry',
  'subPackages/pages-memory/number-memory/peg-edit': '?number=1',
  'subPackages/pages-memory/number-memory/practice': '?mode=choice',
  'subPackages/pages-memory/text-memory/edit': '?id=e2e_article',
  'subPackages/pages-memory/text-memory/recall': '?id=e2e_article',
  'subPackages/pages-memory/text-memory/fill-blanks': '?id=e2e_article',
  'subPackages/pages-memory/text-memory/write-dictation': '?id=e2e_article',
  'subPackages/pages-memory/text-memory/poetry-challenge': '?id=e2e_article',
  'subPackages/pages-memory/memory-palace/edit': '?id=e2e_palace',
  'subPackages/pages-memory/memory-palace/review': '?palaceId=e2e_palace',
  'subPackages/pages-memory/word-book/packs': '?bookId=e2e_book',
  'subPackages/pages-memory/word-book/chapter': '?bookId=e2e_book',
  'subPackages/pages-memory/word-book/pages': '?bookId=e2e_book&chapterId=e2e_chapter',
  'subPackages/pages-memory/word-book/page': '?pageId=e2e_page',
  'subPackages/pages-knowledge/knowledge-detail': '?packId=multiplication-9x9',
  'subPackages/pages-knowledge/knowledge-practice': '?packId=multiplication-9x9&mode=choice',
  'subPackages/pages-knowledge/knowledge-table': '?packId=multiplication-9x9',
}

function buildPageMatrix(pagesConfig = JSON.parse(fs.readFileSync(PAGES_JSON, 'utf8'))) {
  const entries = []
  for (const page of pagesConfig.pages || []) {
    entries.push({ route: `/${page.path}`, expect: page.style?.navigationBarTitleText || page.path })
  }
  for (const pack of pagesConfig.subPackages || []) {
    for (const page of pack.pages || []) {
      const full = `${pack.root}/${page.path}`
      entries.push({ route: `/${full}`, expect: page.style?.navigationBarTitleText || full })
    }
  }
  return entries.map(item => ({
    ...item,
    url: item.route + (QUERY_BY_ROUTE[item.route.replace(/^\//, '')] ?? ''),
  }))
}

async function seedFixtures(mp) {
  const set = (key, value) => mp.callWxMethod('setStorageSync', key, value)
  const now = Date.now()
  await set('slowlyrecord-onboarded', '1')
  await set('slowlyrecord-textmemory-data', {
    articles: [{
      _id: 'e2e_article',
      title: 'E2E 测试诗',
      author: '测试作者',
      dynasty: '唐',
      content: '白日依山尽，黄河入海流。\n欲穷千里目，更上一层楼。',
      pinyin: 'bái rì yī shān jìn，huáng hé rù hǎi liú。\nyù qióng qiān lǐ mù，gèng shàng yī céng lóu。',
      category: 'poetry',
      tags: [],
      ctime: now,
      utime: now,
      reviewCount: 0,
      level: 1,
      nextReview: 0,
    }],
    notes: [],
    prompts: [],
    updatedAt: now,
  })
  await set('slowlyrecord_numbermemory-data', {
    _id: 'numbermemory-data',
    type: 'numbermemory',
    data: {
      associations: [{ number: '01', description: '小树', type: 'text', source: 'preset', updatedAt: now }],
      entries: [{
        _id: 'e2e_entry', title: 'E2E 数字', numbers: '01', tags: [], reviewCount: 0,
        level: 1, nextReview: 0, createdAt: now, updatedAt: now,
      }],
      notes: [],
      prompts: [],
      updatedAt: now,
    },
  })
  await set('slowlyrecord_wb_book_e2e_book', {
    _id: 'e2e_book', type: 'wb_book', name: 'E2E 词集', order: 0, ctime: now, utime: now,
  })
  await set('slowlyrecord_wb_chapter_e2e_chapter', {
    _id: 'e2e_chapter', type: 'wb_chapter', bookId: 'e2e_book', name: 'E2E 章节', order: 0,
    levelSize: 5, levels: [], ctime: now, utime: now,
  })
  await set('slowlyrecord_wb_page_e2e_page', {
    _id: 'e2e_page', type: 'wb_page', bookId: 'e2e_book', chapterId: 'e2e_chapter', name: 'E2E 学习页',
    order: 0, key: { type: 'text', value: 'apple' }, level: 0, nextReviewAt: 0, ctime: now, utime: now,
    source: {}, words: [{ entryId: 'e2e_w1', sourceId: 'w1', text: 'apple', explains: '苹果' }],
  })
  await set('slowlyrecord_memory_palace_palaces', {
    _id: 'memory_palace_palaces', type: 'memory_palace_palaces', updatedAt: now,
    palaces: [{ _id: 'e2e_palace', name: 'E2E 宫殿', loci: [{ order: 1, name: '门口' }], ctime: now, utime: now }],
  })
}

async function main() {
  let automator
  try {
    automator = require('miniprogram-automator')
  } catch {
    console.error('[e2e-mp] 未安装 miniprogram-automator：npm i -D miniprogram-automator')
    process.exit(2)
  }
  fs.mkdirSync(OUT_DIR, { recursive: true })

  const results = []
  const check = (name, ok, detail) => {
    results.push({ name, ok, detail })
    console.log(`${ok ? '  ✓' : '  ✗'} ${name}${detail ? ' — ' + detail : ''}`)
  }

  console.log(`\n[e2e-mp] 连接：${WS}`)
  console.log(`[e2e-mp] 截图存档：${OUT_DIR}\n`)

  let mp
  try {
    mp = await automator.connect({ wsEndpoint: WS })
    await mp.callWxMethod('clearStorageSync')
    await mp.callWxMethod('setStorageSync', 'sr_stats_optout', '1')
  } catch (e) {
    console.error(`[e2e-mp] 连接失败：${e.message}`)
    console.error('[e2e-mp] 请确认开发者工具已以自动化模式启动并开启服务端口')
    process.exit(2)
  }

  try {
    const sys = await mp.systemInfo()
    check('MP: 连接成功且逻辑层存活', !!(sys.sdkVersion || sys.SDKVersion),
      `SDK=${sys.SDKVersion || sys.sdkVersion} 平台=${sys.platform}`)

    await mp.callWxMethod('setStorageSync', 'slowlyrecord-onboarded', '1')
    // 冷启动预热：连接后首轮 reLaunch 可能撞上初始 app-service 启动/首帧路由守卫重定向，先预热并复核落在首页
    let homePage = await mp.reLaunch('/pages/index/index')
    await homePage.waitFor(1500)
    homePage = await mp.currentPage()
    if (homePage.path !== 'pages/index/index') {
      await mp.callWxMethod('setStorageSync', 'slowlyrecord-onboarded', '1')
      homePage = await mp.reLaunch('/pages/index/index')
      await homePage.waitFor(1500)
      homePage = await mp.currentPage()
    }
    const readText = async (page, selector) => {
      const el = await page.$(selector).catch(() => null)
      return el ? String(await el.text()).replace(/\s+/g, ' ').trim() : ''
    }

    homePage = await mp.reLaunch('/pages/index/index')
    await homePage.waitFor(1000)
    homePage = await mp.currentPage()
    const chips = await homePage.$$('.due-chip')
    const chipTexts = await Promise.all(chips.map(el => el.text()))
    check('MP: 首页默认标签为单词/文本/数字', chipTexts.length === 3 && chipTexts[0].includes('单词') && chipTexts[1].includes('文本') && chipTexts[2].includes('数字'), chipTexts.join('/'))
    const numberChip = await homePage.$('.due-chip[data-type="number"]')
    if (numberChip) await numberChip.tap()
    await homePage.waitFor(300)
    homePage = await mp.currentPage()
    const numberPrimary = await readText(homePage, '.hero-primary')
    check('MP: 点击数字标签原地切换且 0 到期引导添加数字', homePage.path === 'pages/index/index' && numberPrimary === '添加数字', `${homePage.path} / ${numberPrimary}`)

    await mp.callWxMethod('setStorageSync', 'sr-home-task-tags', [])
    homePage = await mp.reLaunch('/pages/index/index')
    await homePage.waitFor(800)
    homePage = await mp.currentPage()
    const manageLink = await readText(homePage, '.manage-tags-link')
    const emptyTagPrimary = await readText(homePage, '.hero-primary')
    check('MP: 标签全关后管理入口仍可恢复', manageLink.includes('管理') && emptyTagPrimary.includes('管理复习标签'), `${manageLink} / ${emptyTagPrimary}`)

    await mp.callWxMethod('removeStorageSync', 'sr-home-task-tags')
    await mp.callWxMethod('setStorageSync', 'sr-module-visibility', { assistant: false })
    homePage = await mp.reLaunch('/pages/index/index')
    await homePage.waitFor(800)
    homePage = await mp.currentPage()
    const assistantLink = await homePage.$('.assistant-link')
    check('MP: 关闭学习助手模块后首页入口隐藏', !assistantLink)
    await mp.callWxMethod('removeStorageSync', 'sr-module-visibility')

    await seedFixtures(mp)
    const pagesCfg = JSON.parse(fs.readFileSync(PAGES_JSON, 'utf8'))
    const expectedPageCount = (pagesCfg.pages || []).length
      + (pagesCfg.subPackages || []).reduce((sum, pack) => sum + (pack.pages || []).length, 0)
    const matrix = buildPageMatrix(pagesCfg)
    check('MP: 页面矩阵覆盖 pages.json 全部页面', expectedPageCount > 0 && matrix.length === expectedPageCount && new Set(matrix.map(p => p.route)).size === matrix.length,
      `页面数=${matrix.length}/登记=${expectedPageCount}`)

    for (const { route, url, expect } of matrix) {
      let err = ''
      try {
        await mp.reLaunch(url)
        await new Promise(r => setTimeout(r, 1200))
      } catch (e) {
        err = String(e).slice(0, 200)
      }
      const cur = await mp.currentPage().catch(() => null)
      const expected = route.replace(/^\//, '')
      const pathOk = !!cur && cur.path === expected
      let elCount = 0
      if (cur) {
        elCount = (await cur.$$('view')).length + (await cur.$$('text')).length
        if (elCount === 0 && await cur.getElementByXpath('//view').catch(() => null)) elCount = 1
      }
      check(`MP: ${route} 可加载且非空（${expect}）`, pathOk && elCount > 0,
        pathOk ? `元素数=${elCount}` : (err || `实际=${cur && cur.path}`))
      await mp.screenshot({ path: path.join(OUT_DIR, `mp${route.replace(/\//g, '_')}.png`) }).catch(() => {})
    }

    let adventurePage = await mp.reLaunch('/subPackages/pages-knowledge/physics-lab')
    await adventurePage.waitFor(800)
    adventurePage = await mp.currentPage()
    const eyebrow = await readText(adventurePage, '.hero-eyebrow')
    const heroTitle = await readText(adventurePage, '.hero-title')
    check('MP: 科学大冒险真实标题渲染正确', eyebrow.includes('科学大冒险') && heroTitle.includes('电路大冒险'), `${eyebrow} / ${heroTitle}`)

    const progressKey = 'slowlyrecord_circuit_adventure_progress_v1'
    await mp.callWxMethod('setStorageSync', progressKey, JSON.stringify(
      Object.fromEntries(Array.from({ length: 6 }, (_, i) => [i + 1, { stars: 3, bestScore: 300, plays: 1 }])),
    ))
    adventurePage = await mp.reLaunch('/subPackages/pages-knowledge/physics-lab?simulationId=circuit-series')
    await adventurePage.waitFor(800)
    adventurePage = await mp.currentPage()
    const seriesGoal = await readText(adventurePage, '.goal-title')
    check('MP: circuit-series 已解锁深链进入第 7 关', seriesGoal.includes('第 7 关'), seriesGoal)

    await mp.callWxMethod('removeStorageSync', progressKey)
    adventurePage = await mp.reLaunch('/subPackages/pages-knowledge/physics-lab?simulationId=circuit-series')
    await adventurePage.waitFor(800)
    adventurePage = await mp.currentPage()
    const noticeText = await readText(adventurePage, '.target-notice')
    check('MP: 未解锁深链显示持续目标提示', noticeText.includes('第 7 关') && noticeText.includes('第 1–6 关'), noticeText)
    const recommendButton = await adventurePage.$('.target-notice-btn')
    if (recommendButton) await recommendButton.tap()
    await new Promise(r => setTimeout(r, 400))
    adventurePage = await mp.currentPage()
    const recommendedGoal = await readText(adventurePage, '.goal-title')
    check('MP: 目标提示可进入推荐第 1 关', recommendedGoal.includes('第 1 关'), recommendedGoal)

    adventurePage = await mp.reLaunch('/subPackages/pages-knowledge/physics-lab?simulationId=circuit-short')
    await adventurePage.waitFor(800)
    adventurePage = await mp.currentPage()
    const shortNotice = await readText(adventurePage, '.target-notice')
    const shortTitle = await readText(adventurePage, '.hero-title')
    check('MP: 短路知识包只回电路地图且不强跳关卡', shortTitle.includes('电路大冒险') && !shortNotice, `${shortTitle} / ${shortNotice}`)
  } catch (e) {
    check('MP: 执行', false, String(e).slice(0, 300))
  } finally {
    try { await mp.disconnect() } catch {}
  }

  const failed = results.filter(r => !r.ok)
  fs.writeFileSync(
    path.join(OUT_DIR, 'report.json'),
    JSON.stringify({ at: new Date().toISOString(), ws: WS, results }, null, 2),
  )
  console.log(`\n[e2e-mp] 通过 ${results.length - failed.length}/${results.length}，报告已写入 ${path.join(OUT_DIR, 'report.json')}`)
  process.exit(Math.min(failed.length, 99))
}

module.exports = { buildPageMatrix, QUERY_BY_ROUTE }

if (require.main === module) {
  main().catch(e => {
    console.error('[e2e-mp] 执行异常：', e)
    process.exit(2)
  })
}
