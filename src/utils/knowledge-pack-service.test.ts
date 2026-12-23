import {describe, it, expect, vi, beforeEach} from 'vitest'
import {readFileSync} from 'node:fs'
import {fileURLToPath} from 'node:url'
import {
  KNOWLEDGE_PACK_LIST,
  DEFAULT_STRATEGY,
  fetchKnowledgePack,
  fetchKnowledgePackLegacy,
  getKnowledgePackInfo,
  getPackVersion,
  isCacheUsable,
  listKnowledgePacks,
  isKnowledgePackCached,
  clearKnowledgePackCache,
  validateKnowledgePack,
} from './knowledge-pack-service'
import type {KnowledgePack} from '@/types/knowledge-memory'

const localStorageMock = (() => {
  let store: Record<string, string> = {}
  return {
    getItem: (key: string) => store[key] ?? null,
    setItem: (key: string, value: string) => { store[key] = value },
    removeItem: (key: string) => { delete store[key] },
    clear: () => { store = {} },
    get length() { return Object.keys(store).length },
    key: (index: number) => Object.keys(store)[index] ?? null,
  }
})()

vi.stubGlobal('localStorage', localStorageMock)

const fetchMock = vi.fn()
vi.stubGlobal('fetch', fetchMock)

function makePack(id: string, itemCount = 3): KnowledgePack {
  return {
    id,
    name: `测试-${id}`,
    description: '测试描述',
    ordered: false,
    usableAsPeg: false,
    items: Array.from({length: itemCount}, (_, i) => ({
      id: `${id}-item-${i}`,
      question: `Q${i}`,
      answer: `A${i}`,
    })),
  }
}

describe('knowledge-pack-service', () => {
  beforeEach(() => {
    localStorageMock.clear()
    vi.resetAllMocks()
  })

  describe('常量与元数据', () => {
    it('应包含 105 个内置知识包', () => {
      expect(KNOWLEDGE_PACK_LIST).toHaveLength(105)
      expect(KNOWLEDGE_PACK_LIST.some(p => p.id === 'multiplication-9x9')).toBe(true)
      expect(KNOWLEDGE_PACK_LIST.some(p => p.id === 'solar-terms-24')).toBe(true)
      expect(KNOWLEDGE_PACK_LIST.some(p => p.id === 'physics-formulas')).toBe(true)
      expect(KNOWLEDGE_PACK_LIST.some(p => p.id === 'geography-concepts')).toBe(true)
      expect(KNOWLEDGE_PACK_LIST.some(p => p.id === 'geography-china')).toBe(true)
    })

    it('2-12 各记忆条数均有至少 2 个有序桩库可选', () => {
      for (let n = 2; n <= 12; n++) {
        const pegs = KNOWLEDGE_PACK_LIST.filter(p => p.usableAsPeg && p.ordered && p.itemCount === n)
        expect(pegs.length, `${n} 桩`).toBeGreaterThanOrEqual(2)
      }
    })

    it('listKnowledgePacks 应返回副本', () => {
      const list = listKnowledgePacks()
      expect(list).toEqual(KNOWLEDGE_PACK_LIST)
      list[0].name = 'modified'
      expect(KNOWLEDGE_PACK_LIST[0].name).not.toBe('modified')
    })

    it('getKnowledgePackInfo 应返回存在的包信息', () => {
      const info = getKnowledgePackInfo('elements')
      expect(info).toBeDefined()
      expect(info?.id).toBe('elements')
      expect(info?.itemCount).toBe(137)
    })

    it('getKnowledgePackInfo 对不存在的包返回 undefined', () => {
      expect(getKnowledgePackInfo('not-exist')).toBeUndefined()
    })

    it('每个内置知识包都带有 category 分类', () => {
      expect(KNOWLEDGE_PACK_LIST.every(p => p.category === 'math' || p.category === 'text' || p.category === 'geo')).toBe(true)
    })

    it('listKnowledgePacks 按 category 过滤', () => {
      const math = listKnowledgePacks('math')
      expect(math).toHaveLength(26)
      expect(math.map(p => p.id).sort()).toEqual([
        'biology-basics',
        'biology-cells-systems',
        'biology-experiments',
        'chemistry-equations-core',
        'chemistry-formulas',
        'chemistry-lab-safety',
        'chemistry-valences',
        'common-units',
        'elements',
        'math-calculus',
        'math-formulas',
        'math-formulas-2',
        'math-linalg',
        'math-probability',
        'multiplication-19x19',
        'multiplication-9x9',
        'physics-electricity',
        'physics-experiments',
        'physics-formulas',
        'physics-formulas-high',
        'physics-laws',
        'physics-magnetism',
        'physics-optics',
        'physics-units-conditions',
        'primes-under-100',
        'squares-cubes-powers',
      ])
      const text = listKnowledgePacks('text')
      expect(text).toHaveLength(73)
      expect(text.every(p => p.category === 'text')).toBe(true)
      expect(text.map(p => p.id).sort()).toEqual([
        'alphabet-pegs-26',
        'ba-yin-8',
        'bagua-8',
        'big-dipper-7',
        'body-pegs-12',
        'campus-route-12',
        'chinese-classical-words',
        'colors-12',
        'constellations-12',
        'cuisines-8',
        'day-night-2',
        'dynasties-china',
        'earthly-branches-12',
        'eight-directions-8',
        'eight-immortals-8',
        'eight-solar-nodes-8',
        'eleven-luminaries-11',
        'english-roots-affixes',
        'ethnic-groups-56',
        'five-colors-5',
        'five-directions-5',
        'five-flavors-5',
        'five-tones-5',
        'five-virtues-5',
        'football-xi-11',
        'four-arts-4',
        'four-directions-4',
        'four-elements-4',
        'four-gentlemen-4',
        'four-seasons-4',
        'four-symbols-4',
        'heavenly-stems-10',
        'history-key-events',
        'history-mnemonics',
        'home-route-12',
        'jianpu-7',
        'job-roles-16',
        'left-right-2',
        'liu-he-6',
        'liu-lv-6',
        'liu-shu-6',
        'luo-shu-9',
        'meng-zhong-ji-3',
        'musical-notes',
        'nine-heavens-9',
        'nine-planets-9',
        'nine-stars-9',
        'nine-zhou-9',
        'number-pegs-12',
        'office-route-12',
        'poker-pegs-52',
        'qi-yao-7',
        'rainbow-7',
        'room-pegs-12',
        'san-cai-3',
        'san-guang-3',
        'seven-emotions-7',
        'six-arts-6',
        'six-fu-6',
        'six-roots-6',
        'solar-terms-24',
        'ten-directions-10',
        'ten-fingers-10',
        'ten-marshals-10',
        'ten-yama-10',
        'thirty-six-stratagems',
        'three-primary-colors-3',
        'three-tenses-3',
        'tian-di-2',
        'up-down-2',
        'wuxing-5',
        'yin-yang-2',
        'zodiac-12',
      ])
      // 2026-09-30 起地理类独立为 geo：4 个既有地理包从 text 迁入 + 新增中国地理常识
      const geo = listKnowledgePacks('geo')
      expect(geo).toHaveLength(6)
      expect(geo.every(p => p.category === 'geo')).toBe(true)
      expect(geo.map(p => p.id).sort()).toEqual([
        'geography-china',
        'geography-compare-terms',
        'geography-concepts',
        'provinces-capitals',
        'world-capitals-40',
        'world-geography-records',
      ])
    })

    it('新 5 个知识包都能通过结构校验且条数与元数据一致', () => {
      const newPackIds = [
        'physics-formulas',
        'physics-laws',
        'physics-experiments',
        'biology-experiments',
        'geography-concepts',
      ]
      newPackIds.forEach(id => {
        const info = getKnowledgePackInfo(id)
        expect(info).toBeDefined()
        // 分类归属：物理公式/定律/实验与生物实验归数理化（math），地理核心概念归地理（geo）
        expect(info!.category).toBe(id === 'geography-concepts' ? 'geo' : 'math')
        // 物理定律/实验与生物实验本轮扩容升到 4；物理公式与地理概念保持 3
        expect(info!.version ?? 1).toBe(
          ['physics-laws', 'physics-experiments', 'biology-experiments'].includes(id) ? 4 : 3,
        )
        // 相对本文件定位 public/knowledgebanks（src/utils → 项目根目录 → public/knowledgebanks）
        const raw = readFileSync(
          fileURLToPath(new URL('../../public/knowledgebanks/' + id + '.json', import.meta.url)),
          'utf-8',
        )
        const pack = JSON.parse(raw)
        expect(validateKnowledgePack(pack).valid).toBe(true)
        expect(pack.items).toHaveLength(info!.itemCount)
        expect(pack.ordered).toBe(false)
        expect(pack.usableAsPeg).toBe(false)
      })
    })

    it('数字桩/家居路线桩两个新桩库数据合法且可作为宫殿桩库', () => {
      const newPackIds = ['number-pegs-12', 'home-route-12']
      newPackIds.forEach(id => {
        const info = getKnowledgePackInfo(id)
        expect(info).toBeDefined()
        expect(info!.category).toBe('text')
        expect(info!.ordered).toBe(true)
        expect(info!.usableAsPeg).toBe(true)
        const raw = readFileSync(
          fileURLToPath(new URL('../../public/knowledgebanks/' + id + '.json', import.meta.url)),
          'utf-8',
        )
        const pack = JSON.parse(raw)
        expect(validateKnowledgePack(pack).valid).toBe(true)
        expect(pack.items).toHaveLength(info!.itemCount)
      })
      // 数字桩 1-6 号位均提供备选桩
      const numberPegs = JSON.parse(
        readFileSync(
          fileURLToPath(new URL('../../public/knowledgebanks/number-pegs-12.json', import.meta.url)),
          'utf-8',
        ),
      )
      for (let i = 0; i < 6; i++) {
        expect(Array.isArray(numberPegs.items[i].alternates)).toBe(true)
        expect(numberPegs.items[i].alternates.length).toBeGreaterThan(0)
      }
    })

    function readPackFile(id: string): KnowledgePack {
      return JSON.parse(
        readFileSync(
          fileURLToPath(new URL('../../public/knowledgebanks/' + id + '.json', import.meta.url)),
          'utf-8',
        ),
      ) as KnowledgePack
    }

    it('8 个新知识与桩库包数据合法且条数与元数据一致', () => {
      const newPacks: Array<[string, number, boolean, boolean, 'math' | 'text']> = [
        ['body-pegs-12', 12, true, true, 'text'],
        ['earthly-branches-12', 12, true, true, 'text'],
        ['room-pegs-12', 12, true, true, 'text'],
        ['dynasties-china', 18, true, true, 'text'],
        ['common-units', 35, false, false, 'math'],
        ['colors-12', 12, false, false, 'text'],
        ['musical-notes', 12, true, true, 'text'],
        ['math-formulas-2', 28, false, false, 'math'],
      ]
      newPacks.forEach(([id, count, ordered, usableAsPeg, category]) => {
        const info = getKnowledgePackInfo(id)
        expect(info).toBeDefined()
        expect(info!.category).toBe(category)
        expect(info!.ordered).toBe(ordered)
        expect(info!.usableAsPeg).toBe(usableAsPeg)
        // dynasties-china 因史实修正（夏创立者/东周止年）升到 2；common-units 扩充到 35 条升到 2；
        // math-formulas-2 本轮去学段措辞升到 2
        expect(info!.version).toBe(['dynasties-china', 'common-units', 'math-formulas-2'].includes(id) ? 2 : 1)

        const pack = readPackFile(id)
        expect(pack.id).toBe(id)
        expect(validateKnowledgePack(pack).valid).toBe(true)
        expect(pack.items).toHaveLength(count)
        expect(pack.ordered).toBe(ordered)
        expect(pack.usableAsPeg).toBe(usableAsPeg)
        // 条目 id 与文件内顺序一一对应
        pack.items.forEach((item, i) => expect(item.id).toBe(`${id}-${i + 1}`))
      })
    })

    it('四个新桩库每条都带 emoji 配图且有序包 order 连续递增', () => {
      const pegPackIds = ['body-pegs-12', 'earthly-branches-12', 'room-pegs-12', 'dynasties-china', 'musical-notes']
      pegPackIds.forEach(id => {
        const pack = readPackFile(id)
        // emoji 直接渲染/转 SVG dataURL 都需要非空字符串
        expect(pack.items.every(i => typeof i.imageUrl === 'string' && i.imageUrl.length > 0)).toBe(true)
        expect(pack.items.map(i => i.imageUrl)).toHaveLength(new Set(pack.items.map(i => i.imageUrl)).size)
        expect(pack.items.map(i => i.order)).toEqual(pack.items.map((_, i) => i + 1))
      })
    })

    it('进阶数学公式与基础数学公式无题目重复', () => {
      const basic = readPackFile('math-formulas')
      const advanced = readPackFile('math-formulas-2')
      const basicQuestions = new Set(basic.items.map(i => i.question))
      expect(advanced.items.map(i => basicQuestions.has(i.question))).not.toContain(true)
    })

    it('默认策略配置正确', () => {
      expect(DEFAULT_STRATEGY).toEqual({priority: 'local', useCache: true, timeout: 5000})
    })

    it('各包数据版本符合预期，未显式声明版本的包默认 1', () => {
      // elements 拼音修正 + 扩到 118 号元素 → 4；追加 19 条经典记忆口诀 → 5
      expect(getKnowledgePackInfo('elements')?.version).toBe(5)
      // 节气/生肖/星座本轮去「考点」措辞 → 分别升 1 级
      expect(getKnowledgePackInfo('solar-terms-24')?.version).toBe(4)
      expect(getKnowledgePackInfo('zodiac-12')?.version).toBe(4)
      expect(getPackVersion('elements')).toBe(5)
      expect(getPackVersion('solar-terms-24')).toBe(4)
      expect(getPackVersion('zodiac-12')).toBe(4)
      // 从未声明过 version 的包，追加 imageUrl 后升到 2
      expect(getPackVersion('number-pegs-12')).toBe(2)
      expect(getPackVersion('home-route-12')).toBe(2)
      // math-formulas 追加函数/方程条目与图像映射 → 4；追加面积体积推导图与推导文字 → 5；本轮去学段措辞 → 6
      expect(getKnowledgePackInfo('math-formulas')?.version).toBe(6)
      expect(getPackVersion('math-formulas')).toBe(6)
      // 微积分/线代/概率三包补 latex 源码 + 预渲染公式图 → 2
      expect(getPackVersion('math-calculus')).toBe(2)
      expect(getPackVersion('math-linalg')).toBe(2)
      expect(getPackVersion('math-probability')).toBe(2)
      // multiplication-9x9 追加小九九口诀 mnemonics → 2
      expect(getPackVersion('multiplication-9x9')).toBe(2)
      // multiplication-19x19 追加大九九口诀 mnemonics → 2
      expect(getPackVersion('multiplication-19x19')).toBe(2)
      // constellations-12 追加星座符号 emoji imageUrl → 2；本轮去「考点」措辞 → 3
      expect(getPackVersion('constellations-12')).toBe(3)
      // dynasties-china 史实修正 → 2
      expect(getKnowledgePackInfo('dynasties-china')?.version).toBe(2)
      expect(getPackVersion('dynasties-china')).toBe(2)
      // 其余历史包与本轮新增的 6 个包均为 1（common-units/world-capitals-40 已扩充升到 2）
      // 本轮去学段/去考点措辞后升到 2 的包
      ;['math-formulas-2', 'primes-under-100', 'thirty-six-stratagems',
        'physics-formulas-high', 'history-mnemonics',
        'chinese-classical-words', 'biology-basics'].forEach(id => {
        expect(getKnowledgePackInfo(id)?.version).toBe(2)
        expect(getPackVersion(id)).toBe(2)
      })
      // 仍为 1 的包
      ;['body-pegs-12', 'earthly-branches-12', 'room-pegs-12',
        'colors-12', 'musical-notes',
        'squares-cubes-powers', 'poker-pegs-52',
        'alphabet-pegs-26', 'chemistry-valences',
        'english-roots-affixes', 'world-geography-records',
        'geography-china'].forEach(id => {
        expect(getKnowledgePackInfo(id)?.version).toBe(1)
        expect(getPackVersion(id)).toBe(1)
      })
      // 未知包兜底为 1
      expect(getPackVersion('not-exist')).toBe(1)
    })

    it('2026-09 新增 6 个知识包数据合法且条数与元数据一致', () => {
      const newPacks: Array<[string, number, boolean, boolean, 'math' | 'text' | 'geo']> = [
        ['squares-cubes-powers', 58, false, false, 'math'],
        ['primes-under-100', 25, true, false, 'math'],
        ['poker-pegs-52', 52, true, true, 'text'],
        ['alphabet-pegs-26', 26, true, true, 'text'],
        ['thirty-six-stratagems', 36, true, false, 'text'],
        ['world-capitals-40', 100, false, false, 'geo'],
      ]
      newPacks.forEach(([id, count, ordered, usableAsPeg, category]) => {
        const info = getKnowledgePackInfo(id)
        expect(info).toBeDefined()
        expect(info!.category).toBe(category)
        expect(info!.ordered).toBe(ordered)
        expect(info!.usableAsPeg).toBe(usableAsPeg)
        // world-capitals-40 扩充到 100 条升到 2；primes-under-100 / thirty-six-stratagems 本轮去「考点」措辞升到 2
        expect(info!.version).toBe(['world-capitals-40', 'primes-under-100', 'thirty-six-stratagems'].includes(id) ? 2 : 1)

        const pack = readPackFile(id)
        expect(pack.id).toBe(id)
        expect(validateKnowledgePack(pack).valid).toBe(true)
        expect(pack.items).toHaveLength(count)
        expect(pack.ordered).toBe(ordered)
        expect(pack.usableAsPeg).toBe(usableAsPeg)
        // 条目 id 与文件内顺序一一对应
        pack.items.forEach((item, i) => expect(item.id).toBe(`${id}-${i + 1}`))
        // 有序包 order 连续递增
        if (ordered) {
          expect(pack.items.map(i => i.order)).toEqual(pack.items.map((_, i) => i + 1))
        }
        // 桩库包每条带唯一非空配图
        if (usableAsPeg) {
          const urls = pack.items.map(i => i.imageUrl)
          expect(urls.every(u => typeof u === 'string' && u.length > 0)).toBe(true)
          expect(urls).toHaveLength(new Set(urls).size)
        }
      })
    })

    it('2026-09-30 新增 8 个知识包数据合法且条数与元数据一致', () => {
      const newPacks: Array<[string, number, 'math' | 'text' | 'geo']> = [
        ['physics-formulas-high', 28, 'math'],
        ['chemistry-valences', 28, 'math'],
        ['history-mnemonics', 10, 'text'],
        ['english-roots-affixes', 30, 'text'],
        ['chinese-classical-words', 20, 'text'],
        ['biology-basics', 20, 'math'],
        ['world-geography-records', 20, 'geo'],
        ['geography-china', 30, 'geo'],
      ]
      newPacks.forEach(([id, count, category]) => {
        const info = getKnowledgePackInfo(id)
        expect(info).toBeDefined()
        expect(info!.category).toBe(category)
        // 本轮去学段措辞后：physics-formulas-high / history-mnemonics / chinese-classical-words / biology-basics 升到 2
        expect(info!.version).toBe(
          ['physics-formulas-high', 'history-mnemonics', 'chinese-classical-words', 'biology-basics'].includes(id) ? 2 : 1,
        )

        const pack = readPackFile(id)
        expect(pack.id).toBe(id)
        expect(validateKnowledgePack(pack).valid).toBe(true)
        expect(pack.items).toHaveLength(count)
        expect(pack.ordered).toBe(false)
        expect(pack.usableAsPeg).toBe(false)
        // 条目 id 与文件内顺序一一对应
        pack.items.forEach((item, i) => expect(item.id).toBe(`${id}-${i + 1}`))
      })
    })

    it('2026-12-24 新增 9 个知识包与 6 个扩容包数据合法且条数与元数据一致', () => {
      const newPacks: Array<[string, number, boolean, boolean, 'math' | 'text' | 'geo']> = [
        ['chemistry-equations-core', 40, false, false, 'math'],
        ['chemistry-lab-safety', 25, false, false, 'math'],
        ['physics-units-conditions', 30, false, false, 'math'],
        ['biology-cells-systems', 35, false, false, 'math'],
        ['history-key-events', 40, false, false, 'text'],
        ['geography-compare-terms', 30, false, false, 'geo'],
        ['office-route-12', 12, true, true, 'text'],
        ['campus-route-12', 12, true, true, 'text'],
        ['job-roles-16', 16, true, true, 'text'],
      ]
      newPacks.forEach(([id, count, ordered, usableAsPeg, category]) => {
        const info = getKnowledgePackInfo(id)
        expect(info).toBeDefined()
        expect(info!.category).toBe(category)
        expect(info!.ordered).toBe(ordered)
        expect(info!.usableAsPeg).toBe(usableAsPeg)
        expect(info!.version).toBe(1)
        const pack = readPackFile(id)
        expect(validateKnowledgePack(pack).valid).toBe(true)
        expect(pack.items).toHaveLength(count)
        pack.items.forEach((item, i) => expect(item.id).toBe(`${id}-${i + 1}`))
        if (ordered) {
          expect(pack.items.map(i => i.order)).toEqual(pack.items.map((_, i) => i + 1))
        }
        if (usableAsPeg) {
          const urls = pack.items.map(i => i.imageUrl)
          expect(urls.every(u => typeof u === 'string' && u.length > 0)).toBe(true)
          expect(urls).toHaveLength(new Set(urls).size)
        }
      })
      const expanded: Array<[string, number, number]> = [
        ['physics-optics', 20, 2],
        ['physics-magnetism', 20, 2],
        ['physics-laws', 25, 4],
        ['physics-experiments', 25, 4],
        ['biology-experiments', 25, 4],
        ['chemistry-formulas', 30, 4],
      ]
      expanded.forEach(([id, count, version]) => {
        const info = getKnowledgePackInfo(id)
        expect(info).toBeDefined()
        expect(info!.itemCount).toBe(count)
        expect(info!.version).toBe(version)
        const pack = readPackFile(id)
        expect(validateKnowledgePack(pack).valid).toBe(true)
        expect(pack.items).toHaveLength(count)
        pack.items.forEach((item, i) => expect(item.id).toBe(`${id}-${i + 1}`))
      })
    })

    it('大九九乘法表带 10-19 段阶梯口诀', () => {
      const pack = readPackFile('multiplication-19x19')
      expect(Array.isArray(pack.mnemonics)).toBe(true)
      expect(pack.mnemonics!.length).toBe(10)
      // 行 n 共 n 段，段内用全角空格分隔
      pack.mnemonics!.forEach((line, i) => {
        expect(line.split('　').length).toBe(i + 10)
      })
      // 首行（n=10）开头一十十、二十二十，结尾十十一百；末行（n=19）结尾十九十九三百六十一
      expect(pack.mnemonics![0].startsWith('一十十　二十二十')).toBe(true)
      expect(pack.mnemonics![0].endsWith('十十一百')).toBe(true)
      expect(pack.mnemonics![9].endsWith('十九十九三百六十一')).toBe(true)
      // 大九九结果均 ≥10，口诀一律不带「得」
      expect(pack.mnemonics!.every(line => !line.includes('得'))).toBe(true)
    })

    it('三十六计带总诀口诀且按六套分组', () => {
      const pack = readPackFile('thirty-six-stratagems')
      expect(Array.isArray(pack.mnemonics)).toBe(true)
      expect(pack.mnemonics!.length).toBeGreaterThan(0)
      expect(pack.items[0].answer).toBe('瞒天过海')
      expect(pack.items[35].answer).toBe('走为上计')
      expect(pack.items[0].extras?.['套别']).toBe('胜战计')
      expect(pack.items[35].extras?.['套别']).toBe('败战计')
    })

    it('elements 扩至 118 号且序数连续（另附 19 条口诀条目）', () => {
      const pack = readPackFile('elements')
      const elementItems = pack.items.filter(i => i.extras?.['序数'])
      expect(elementItems).toHaveLength(118)
      expect(elementItems.map(i => Number(i.extras?.['序数'])))
        .toEqual(Array.from({length: 118}, (_, i) => i + 1))
      // 记忆口诀条目：五言 1 条 + 按周期谐音 10 条 + 按主族谐音 8 条
      const mnemonicItems = pack.items.filter(i => !i.extras?.['序数'])
      expect(mnemonicItems).toHaveLength(19)
      expect(mnemonicItems.every(i => i.extras?.['口诀类型'] && i.extras?.['对应'])).toBe(true)
    })
  })

  describe('isCacheUsable 缓存版本校验', () => {
    const pack = makePack('math-formulas', 24)

    it('版本一致且未过期时可用', () => {
      expect(isCacheUsable({pack, timestamp: Date.now(), version: 2}, 2)).toBe(true)
    })

    it('版本不一致时失效', () => {
      expect(isCacheUsable({pack, timestamp: Date.now(), version: 1}, 2)).toBe(false)
    })

    it('老缓存无 version 字段时按版本 1 处理', () => {
      expect(isCacheUsable({pack, timestamp: Date.now()}, 1)).toBe(true)
      expect(isCacheUsable({pack, timestamp: Date.now()}, 2)).toBe(false)
    })

    it('过期或数据不合法时失效', () => {
      const expired = Date.now() - 8 * 24 * 60 * 60 * 1000
      expect(isCacheUsable({pack, timestamp: expired, version: 1}, 1)).toBe(false)
      expect(isCacheUsable({pack: {items: []} as any, timestamp: Date.now(), version: 1}, 1)).toBe(false)
      expect(isCacheUsable(null, 1)).toBe(false)
    })
  })

  describe('缓存', () => {
    it('isKnowledgePackCached 无缓存时返回 false', () => {
      expect(isKnowledgePackCached('elements')).toBe(false)
    })

    it('isKnowledgePackCached 有有效缓存时返回 true', () => {
      const pack = makePack('elements')
      localStorageMock.setItem('slowlyrecord-knowledgebank-elements', JSON.stringify({pack, timestamp: Date.now(), version: 5}))
      expect(isKnowledgePackCached('elements')).toBe(true)
    })

    it('clearKnowledgePackCache 应清除指定缓存', () => {
      localStorageMock.setItem('slowlyrecord-knowledgebank-elements', JSON.stringify({pack: makePack('elements'), timestamp: Date.now(), version: 5}))
      clearKnowledgePackCache('elements')
      expect(localStorageMock.getItem('slowlyrecord-knowledgebank-elements')).toBeNull()
    })

    it('clearKnowledgePackCache 应清除所有知识包缓存', () => {
      localStorageMock.setItem('slowlyrecord-knowledgebank-elements', 'x')
      localStorageMock.setItem('slowlyrecord-knowledgebank-zodiac-12', 'y')
      localStorageMock.setItem('other_key', 'z')
      clearKnowledgePackCache()
      expect(localStorageMock.getItem('slowlyrecord-knowledgebank-elements')).toBeNull()
      expect(localStorageMock.getItem('slowlyrecord-knowledgebank-zodiac-12')).toBeNull()
      expect(localStorageMock.getItem('other_key')).toBe('z')
    })
  })

  describe('fetchKnowledgePack', () => {
    it('应使用有效缓存', async () => {
      const pack = makePack('elements', 54)
      localStorageMock.setItem('slowlyrecord-knowledgebank-elements', JSON.stringify({pack, timestamp: Date.now(), version: 5}))
      const result = await fetchKnowledgePack('elements')
      expect(result.id).toBe('elements')
      expect(fetchMock).not.toHaveBeenCalled()
    })

    it('useCache 为 false 时跳过缓存', async () => {
      const cached = makePack('elements')
      localStorageMock.setItem('slowlyrecord-knowledgebank-elements', JSON.stringify({pack: cached, timestamp: Date.now()}))
      const fetched = makePack('elements', 10)
      fetchMock.mockResolvedValueOnce({ok: true, json: () => Promise.resolve(fetched)})
      const result = await fetchKnowledgePack('elements', {useCache: false})
      expect(fetchMock).toHaveBeenCalled()
      expect(result.items).toHaveLength(10)
    })

    it('应从本地加载并缓存', async () => {
      const pack = makePack('elements', 54)
      fetchMock.mockResolvedValueOnce({ok: true, json: () => Promise.resolve(pack)})
      const result = await fetchKnowledgePack('elements')
      expect(result.items).toHaveLength(54)
      expect(fetchMock).toHaveBeenCalledWith(
        '/knowledgebanks/elements.json',
        expect.objectContaining({method: 'GET'}),
      )
      const cached = localStorageMock.getItem('slowlyrecord-knowledgebank-elements')
      expect(cached).not.toBeNull()
      expect(JSON.parse(cached!).pack.items).toHaveLength(54)
      // 缓存应记录当前数据版本（elements 已升级到 5）
      expect(JSON.parse(cached!).version).toBe(5)
    })

    it('缓存版本与包当前版本不一致时视为失效并重新加载', async () => {
      // 模拟老版本缓存（math-formulas 升级到 version 2 之前的 version 1 缓存）
      const oldPack = makePack('math-formulas', 20)
      localStorageMock.setItem(
        'slowlyrecord-knowledgebank-math-formulas',
        JSON.stringify({pack: oldPack, timestamp: Date.now(), version: 1}),
      )
      const newPack = makePack('math-formulas', 24)
      fetchMock.mockResolvedValueOnce({ok: true, json: () => Promise.resolve(newPack)})
      const result = await fetchKnowledgePack('math-formulas')
      expect(fetchMock).toHaveBeenCalled()
      expect(result.items).toHaveLength(24)
      // 新缓存写入 version 6
      const cached = JSON.parse(localStorageMock.getItem('slowlyrecord-knowledgebank-math-formulas')!)
      expect(cached.version).toBe(6)
    })

    it('无 version 字段的老缓存在包升级后同样失效', async () => {
      const oldPack = makePack('math-formulas', 20)
      localStorageMock.setItem(
        'slowlyrecord-knowledgebank-math-formulas',
        JSON.stringify({pack: oldPack, timestamp: Date.now()}),
      )
      const newPack = makePack('math-formulas', 24)
      fetchMock.mockResolvedValueOnce({ok: true, json: () => Promise.resolve(newPack)})
      const result = await fetchKnowledgePack('math-formulas')
      expect(fetchMock).toHaveBeenCalled()
      expect(result.items).toHaveLength(24)
    })

    it('版本不一致的过期缓存不做兜底', async () => {
      fetchMock.mockResolvedValueOnce({ok: false, status: 404})
      const stale = JSON.stringify({pack: makePack('math-formulas', 20), timestamp: 1, version: 1})
      localStorageMock.setItem('slowlyrecord-knowledgebank-math-formulas', stale)
      await expect(fetchKnowledgePack('math-formulas')).rejects.toThrow('无法加载知识包')
    })

    it('缓存过期后应重新加载', async () => {
      const oldPack = makePack('elements', 5)
      const expired = Date.now() - 8 * 24 * 60 * 60 * 1000
      localStorageMock.setItem('slowlyrecord-knowledgebank-elements', JSON.stringify({pack: oldPack, timestamp: expired}))
      const newPack = makePack('elements', 54)
      fetchMock.mockResolvedValueOnce({ok: true, json: () => Promise.resolve(newPack)})
      const result = await fetchKnowledgePack('elements')
      expect(result.items).toHaveLength(54)
    })

    it('本地加载失败且无缓存时应抛出错误', async () => {
      fetchMock.mockResolvedValueOnce({ok: false, status: 404})
      await expect(fetchKnowledgePack('elements')).rejects.toThrow('无法加载知识包')
    })

    it('fetch 异常且无缓存时应抛出错误', async () => {
      fetchMock.mockRejectedValueOnce(new Error('network error'))
      await expect(fetchKnowledgePack('elements')).rejects.toThrow('无法加载知识包')
    })

    it('过期缓存损坏时应抛出错误而不是返回损坏数据', async () => {
      fetchMock.mockResolvedValueOnce({ok: false, status: 404})
      const stale = JSON.stringify({pack: {id: 'elements', name: 'x', items: 'bad'}, timestamp: 1})
      localStorageMock.setItem('slowlyrecord-knowledgebank-elements', stale)
      await expect(fetchKnowledgePack('elements')).rejects.toThrow('无法加载知识包')
    })

    it('并发加载同包应只 fetch 一次', async () => {
      const pack = makePack('elements', 54)
      fetchMock.mockResolvedValueOnce({ok: true, json: () => Promise.resolve(pack)})
      const [a, b] = await Promise.all([fetchKnowledgePack('elements'), fetchKnowledgePack('elements')])
      expect(fetchMock).toHaveBeenCalledTimes(1)
      expect(a).toBe(b)
    })

    it('加载后应保留包级 mnemonics 口诀字段', async () => {
      const pack = makePack('elements', 54)
      pack.mnemonics = ['氢氦锂铍硼', '碳氮氧氟氖', '钠镁铝硅磷']
      fetchMock.mockResolvedValueOnce({ok: true, json: () => Promise.resolve(pack)})
      const result = await fetchKnowledgePack('elements')
      expect(result.mnemonics).toEqual(['氢氦锂铍硼', '碳氮氧氟氖', '钠镁铝硅磷'])
      // 写入缓存的数据同样保留 mnemonics
      const cached = JSON.parse(localStorageMock.getItem('slowlyrecord-knowledgebank-elements')!)
      expect(cached.pack.mnemonics).toEqual(['氢氦锂铍硼', '碳氮氧氟氖', '钠镁铝硅磷'])
    })

    it('加载后应保留条目级 imageUrl（emoji 字符）', async () => {
      const pack = makePack('zodiac-12', 12)
      pack.items[0].imageUrl = '🐭'
      pack.items[1].imageUrl = '🐂'
      fetchMock.mockResolvedValueOnce({ok: true, json: () => Promise.resolve(pack)})
      const result = await fetchKnowledgePack('zodiac-12')
      expect(result.items[0].imageUrl).toBe('🐭')
      expect(result.items[1].imageUrl).toBe('🐂')
      // 无 imageUrl 的条目保持未定义，不变成空串
      expect(result.items[2].imageUrl).toBeUndefined()
      // 写入缓存的数据同样保留 imageUrl
      const cached = JSON.parse(localStorageMock.getItem('slowlyrecord-knowledgebank-zodiac-12')!)
      expect(cached.pack.items[0].imageUrl).toBe('🐭')
    })
  })

  describe('validateKnowledgePack', () => {
    it('合法包应校验通过', () => {
      const result = validateKnowledgePack(makePack('test'))
      expect(result.valid).toBe(true)
    })

    it('缺少 id 应失败', () => {
      const result = validateKnowledgePack({name: 'x', items: []})
      expect(result.valid).toBe(false)
    })

    it('items 非数组应失败', () => {
      const result = validateKnowledgePack({id: 'x', name: 'x', items: 'bad'})
      expect(result.valid).toBe(false)
    })

    it('item 缺少 answer 应失败', () => {
      const pack = makePack('x')
      pack.items[0].answer = undefined as any
      const result = validateKnowledgePack(pack)
      expect(result.valid).toBe(false)
    })

    it('重复 id 应失败', () => {
      const pack = makePack('x')
      pack.items[1].id = pack.items[0].id
      const result = validateKnowledgePack(pack)
      expect(result.valid).toBe(false)
    })

    it('item 带字符串数组 alternates 应通过', () => {
      const pack = makePack('x')
      pack.items[0].alternates = ['备选A', '备选B']
      const result = validateKnowledgePack(pack)
      expect(result.valid).toBe(true)
    })

    it('item 不带 alternates 应通过', () => {
      const result = validateKnowledgePack(makePack('x'))
      expect(result.valid).toBe(true)
    })

    it('item 的 alternates 非字符串数组应失败', () => {
      const pack = makePack('x')
      pack.items[0].alternates = 'not-array' as any
      expect(validateKnowledgePack(pack).valid).toBe(false)

      const pack2 = makePack('x')
      pack2.items[0].alternates = [1, 2] as any
      expect(validateKnowledgePack(pack2).valid).toBe(false)
    })

    it('item 带字符串 imageUrl（emoji 字符）应通过', () => {
      const pack = makePack('x')
      pack.items[0].imageUrl = '🧠'
      const result = validateKnowledgePack(pack)
      expect(result.valid).toBe(true)
    })

    it('item 不带 imageUrl 应通过', () => {
      const result = validateKnowledgePack(makePack('x'))
      expect(result.valid).toBe(true)
    })

    it('item 的 imageUrl 非字符串应失败', () => {
      const pack = makePack('x')
      pack.items[0].imageUrl = 42 as any
      const result = validateKnowledgePack(pack)
      expect(result.valid).toBe(false)
      expect(result.error).toContain('imageUrl')
    })
  })

  describe('fetchKnowledgePackLegacy', () => {
    it('应兼容旧版调用', async () => {
      const pack = makePack('elements')
      fetchMock.mockResolvedValueOnce({ok: true, json: () => Promise.resolve(pack)})
      const result = await fetchKnowledgePackLegacy('elements', true)
      expect(result.id).toBe('elements')
    })
  })
})
