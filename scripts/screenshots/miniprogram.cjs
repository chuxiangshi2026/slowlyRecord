/**
 * 小程序文档截图：注入演示数据 → 逐页截图到 docs/screenshots/miniprogram/。
 *
 * 前置（与 scripts/e2e/miniprogram.cjs 相同）：
 *   1. 微信开发者工具已安装并登录，设置 → 安全 → 服务端口开启
 *   2. 以自动化模式启动（项目副本在 Windows 临时目录）：
 *      powershell.exe -NoProfile -Command '& "D:\Program Files (x86)\Tencent\微信web开发者工具\cli.bat" auto --project "C:\Users\skj\AppData\Local\Temp\slowlyrecord-mp-e2e" --auto-port 9420 --trust-project'
 *
 * 用法：
 *   node scripts/screenshots/miniprogram.cjs --phase seed    # 清空 + 截引导页 + 注入演示数据，然后关闭开发者工具
 *   （重启开发者工具 automation）
 *   node scripts/screenshots/miniprogram.cjs --phase shots   # 截 mp02–mp08
 *
 * 为什么要分两段：单词/文本/打卡等 store 在 App 启动时就读进内存，注入后不重启会一直是空快照。
 *
 * 注意：会 clearStorageSync 清空该项目在模拟器里的存储，再写入演示数据；不要用真实数据项目跑。
 * 截图不含个人信息（演示词条为 port 词根族，诗词为公版唐诗）。
 */
const fs = require('fs')
const path = require('path')

const args = process.argv.slice(2)
const argVal = (name, dflt) => {
  const i = args.indexOf('--' + name)
  return i >= 0 ? args[i + 1] : dflt
}
const WS = argVal('ws', 'ws://127.0.0.1:9420')
const PHASE = argVal('phase', 'all')
const OUT = path.resolve(__dirname, '../../docs/screenshots/miniprogram')

const sleep = ms => new Promise(r => setTimeout(r, ms))

const WORD_SAMPLES = [
  ['transport', 'v. 运输；传播 n. 运输', '/trænˈspɔːrt/', 'The company transports goods across the country.', 3, '这家公司把货物运往全国各地。'],
  ['export', 'v. 出口；输出 n. 出口', '/ɪkˈspɔːrt/', 'The country exports coffee to Europe.', 2, '这个国家向欧洲出口咖啡。'],
  ['import', 'v. 进口；输入 n. 进口', '/ɪmˈspɔːrt/', 'We import most of our oil.', 2, '我们大部分的石油靠进口。'],
  ['portable', 'adj. 便携的；轻便的', '/ˈpɔːrtəbl/', 'A portable charger is useful on trips.', 1, '便携充电器旅行时很有用。'],
  ['report', 'n. 报告 v. 报告；汇报', '/rɪˈpɔːrt/', 'Please submit your report by Friday.', 4, '请在周五前提交报告。'],
  ['support', 'v. 支持；支撑 n. 支持', '/səˈpɔːrt/', 'Thank you for your support.', 4, '感谢你的支持。'],
  ['important', 'adj. 重要的；重大的', '/ɪmˈpɔːrtnt/', 'Sleep is important for health.', 3, '睡眠对健康很重要。'],
  ['airport', 'n. 机场；航空港', '/ˈerpɔːrt/', 'We arrived at the airport early.', 2, '我们很早就到了机场。'],
  ['opportunity', 'n. 机会；时机', '/ˌɑːpərˈtuːnəti/', 'This is a great opportunity to learn.', 2, '这是一个很好的学习机会。'],
  ['deport', 'v. 驱逐出境', '/dɪˈpɔːrt/', '', 1, ''],
  ['purport', 'v. 声称；自称', '/pərˈpɔːrt/', '', 1, ''],
  ['proportion', 'n. 比例；部分', '/prəˈpɔːrʃn/', 'A large proportion of students agreed.', 2, '很大比例的学生同意了。'],
]

function buildWords(now) {
  const day = 86400000
  return WORD_SAMPLES.map((w, i) => ({
    id: 'demo-w-' + i,
    word: w[0],
    meaning: w[1],
    phonetic: w[2],
    example: w[3] ? `${w[3]} ${w[4]}` : '',
    addTime: now - day * (12 - i),
    reviewCount: 2,
    lastReviewTime: now - day * 2,
    nextReviewTime: now - 3600000,
    needsReview: false,
    remembered: false,
    level: w[4],
    bankId: 'default',
  }))
}

function buildTextDoc(now) {
  return {
    articles: [
      {
        _id: 'article_demo_jingyesi', title: '静夜思', author: '李白', dynasty: '唐',
        category: 'poetry', content: '床前明月光，\n疑是地上霜。\n举头望明月，\n低头思故乡。',
        tags: ['唐诗', '思乡'], ctime: now, utime: now, reviewCount: 2, level: 2,
      },
      {
        _id: 'article_demo_dengguanquelou', title: '登鹳雀楼', author: '王之涣', dynasty: '唐',
        category: 'poetry', content: '白日依山尽，\n黄河入海流。\n欲穷千里目，\n更上一层楼。',
        tags: ['唐诗', '励志'], ctime: now, utime: now, reviewCount: 1, level: 1,
      },
      {
        _id: 'article_demo_chunxiao', title: '春晓', author: '孟浩然', dynasty: '唐',
        category: 'poetry', content: '春眠不觉晓，\n处处闻啼鸟。\n夜来风雨声，\n花落知多少。',
        tags: ['唐诗', '春景'], ctime: now, utime: now, reviewCount: 0, level: 0,
      },
    ],
    notes: [],
    prompts: [],
    updatedAt: now,
  }
}

function signinDates(now) {
  const day = 86400000
  const out = []
  for (let i = 0; i < 40; i++) {
    if (i % 5 === 3) continue
    out.push(new Date(now - i * day).toISOString().slice(0, 10))
  }
  return JSON.stringify([...new Set(out)].sort())
}

async function main() {
  let automator
  try {
    automator = require('miniprogram-automator')
  } catch {
    console.error('[shots-mp] 未安装 miniprogram-automator：npm i -D miniprogram-automator')
    process.exit(2)
  }
  fs.mkdirSync(OUT, { recursive: true })

  let mp
  try {
    mp = await automator.connect({ wsEndpoint: WS })
  } catch (e) {
    console.error(`[shots-mp] 连接失败：${e.message}`)
    console.error('[shots-mp] 请确认开发者工具已以自动化模式启动（见文件头前置说明）')
    process.exit(2)
  }

  const set = (key, value) => mp.callWxMethod('setStorageSync', key, value)
  const shot = async (route, file, wait = 2200) => {
    if (route) await mp.reLaunch(route)
    await sleep(wait)
    const cur = await mp.currentPage().catch(() => null)
    await mp.screenshot({ path: path.join(OUT, file) })
    console.log(`saved ${file}  (${cur && cur.path})`)
  }

  try {
    if (PHASE === 'seed' || PHASE === 'all') {
      // 1) 引导页：清空存储后由首页守卫跳转
      await mp.callWxMethod('clearStorageSync')
      await shot('/pages/index/index', 'mp01-onboarding.png', 2500)

      // 2) 注入演示数据（重启开发者工具后由 stores 在启动时读入）
      const now = Date.now()
      await set('slowlyrecord-onboarded', '1')
      await set('mobile_wordbanks', [{
        id: 'default', name: '默认词库', createdAt: now - 86400000 * 20,
        updatedAt: now - 86400000, isDefault: true,
      }])
      await set('mobile_current_bank', 'default')
      await set('slowlyrecord_bank_default_words', {
        _id: 'bank_default_words', data: buildWords(now),
      })
      await set('slowlyrecord-textmemory-data', buildTextDoc(now))
      await set('signin_records', signinDates(now))
      await set('slowlyrecord_knowledge_memory_imported', {
        _id: 'knowledge_memory_imported',
        type: 'knowledge_imported_list',
        ids: ['dynasties-china', 'solar-terms-24', 'zodiac-12', 'bagua-8'],
      })
      console.log('SEED OK')
    }

    if (PHASE === 'shots' || PHASE === 'all') {
      // 3) 逐页截图（顺序与 03-miniprogram.md 对应）
      await shot('/pages/words/words', 'mp02-word-list.png', 2600)
      await shot('/pages/review/review', 'mp03-review.png', 2600)
      await shot('/pages/profile/profile', 'mp04-profile.png', 2200)
      await shot('/subPackages/pages-data/signin/signin', 'mp05-signin.png', 2400)
      await shot('/subPackages/pages-knowledge/knowledge-list', 'mp06-knowledge.png', 2600)
      await shot('/subPackages/pages-memory/text-memory/text-memory', 'mp07-text-memory.png', 2600)
      await shot('/subPackages/pages-tools/dictation/dictation', 'mp08-dictation.png', 2600)
    }
  } finally {
    try { await mp.disconnect() } catch {}
  }

  for (const f of fs.readdirSync(OUT).sort()) {
    console.log(' ', f, fs.statSync(path.join(OUT, f)).size, 'B')
  }
}

main().catch(e => {
  console.error('[shots-mp] 执行异常：', e)
  process.exit(1)
})
