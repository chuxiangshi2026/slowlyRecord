import { describe, it, expect, beforeEach, afterEach } from 'vitest'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import {
  normalizeWordKey,
  sha256Hex,
  extractFingerprints,
  buildRestrictedFingerprints,
  checkRestrictedText,
  checkForbiddenContent,
  validateDataFile,
  validateLicenseRecord,
  auditContent,
} from '../../scripts/content-audit-lib.cjs'
import { buildStoreForbidden, CONTENT_DATA_FORBIDDEN } from '../../scripts/store-forbidden-lib.cjs'

const ROOT = path.resolve(__dirname, '..', '..')

describe('content-compliance 版权与溯源门禁', () => {
  let tmp: string
  beforeEach(() => { tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'sr-content-audit-')) })
  afterEach(() => { fs.rmSync(tmp, { recursive: true, force: true }) })

  it('NOTICE 与 public/NOTICE 字节一致', () => {
    expect(fs.readFileSync(path.join(ROOT, 'NOTICE'))).toEqual(
      fs.readFileSync(path.join(ROOT, 'public', 'NOTICE'))
    )
  })

  it('共享 FORBIDDEN 与 strip 保持同一来源，含保护期文本与禁用接口特征', () => {
    const forbidden = buildStoreForbidden(ROOT)
    expect(forbidden).toContain('chinese-poems.com')
    expect(forbidden).toContain('ttranslatev3')
    expect(forbidden).toContain('课标')
    expect(CONTENT_DATA_FORBIDDEN).toContain('Le Petit Prince')
    expect(CONTENT_DATA_FORBIDDEN).not.toContain('课标')
  })

  it('规范化词文本：短语保留单词间单空格，大小写与首尾空白归一', () => {
    expect(normalizeWordKey('  Take  Off  ')).toBe('take off')
    expect(normalizeWordKey('Cafe\u0301')).toBe('cafe\u0301')
  })

  it('受限指纹只读归档构建，并能拦截 12 连续英文词 / 20 连续中文字符', () => {
    const fps = buildRestrictedFingerprints(ROOT)
    expect(fps.en.size + fps.zh.size).toBeGreaterThan(0)
    const en12 = Array.from(fps.en)[0]
    expect(checkRestrictedText(en12, fps)).toContain(`en12:${en12}`)
    const zh20 = Array.from(fps.zh)[0]
    expect(checkRestrictedText(zh20, fps)).toContain(`zh20:${zh20}`)
    expect(checkRestrictedText('a short ordinary sentence', fps)).toEqual([])
    const empty = extractFingerprints('hello')
    expect(empty.en.size).toBe(0)
    expect(empty.zh.size).toBe(0)
  })

  it('禁用内容扫描命中保护期文本与禁用域名，词库例句豁免「面朝大海」', () => {
    expect(checkForbiddenContent('I Have a Dream', 'datafile/english/speeches.json'))
      .toContain('I Have a Dream')
    expect(checkForbiddenContent('cn.bing.com/translator', 'wordbanks/cet4.json'))
      .toContain('cn.bing.com/translator')
    expect(checkForbiddenContent('面朝大海', 'wordbanks/sentence-patterns.json')).toEqual([])
    expect(checkForbiddenContent('面朝大海', 'datafile/poetry/tang.json')).toContain('面朝大海')
  })

  it('数据格式基础校验覆盖数组结构、word/explains、去重、examples 与译文约束', () => {
    expect(validateDataFile('wordbanks/x.json', { metadata: {}, items: [] }))
      .toContain('顶层必须是数组（不能包 {metadata,items}）')
    const issues = validateDataFile('wordbanks/x.json', [
      { word: '', explains: '空' },
      { word: 'Take off', explains: '起飞' },
      { word: 'take  off', explains: '重复', examples: [{ english: 'hi' }] },
      { word: 'good', explains: '' },
    ])
    expect(issues.some(i => i.includes('word 为空'))).toBe(true)
    expect(issues.some(i => i.includes('词库内重复: take off'))).toBe(true)
    expect(issues.some(i => i.includes('explains 为空'))).toBe(true)
    expect(issues.some(i => i.includes('{english,chinese}'))).toBe(true)
    expect(validateDataFile('datafile/poetry/tang.json', { poems: [{ id: 't1', translationSource: 'machine' }] }))
      .toHaveLength(1)
    expect(validateDataFile('datafile/english/bilingual.json', { items: [{ id: 'b1', translation: '译文' }] }))
      .toHaveLength(1)
  })

  it('溯源记录校验：storeAllowed 全字段、拒绝许可证、legacy 标记与受限归档路径', () => {
    const valid = {
      id: 'wordbank:travel-scenarios', kind: 'wordbank', files: ['public/wordbanks/travel-scenarios.json'],
      origin: 'project-authored', license: 'project-authored-redistributable',
      commercialAllowed: true, redistributionAllowed: true, nonCommercial: false,
      shareAlike: false, noDerivatives: false, storeAllowed: true, humanReviewed: true,
    }
    expect(validateLicenseRecord(valid)).toEqual([])
    expect(validateLicenseRecord({ ...valid, storeAllowed: true, nonCommercial: true }).length).toBeGreaterThan(0)
    expect(validateLicenseRecord({ ...valid, license: 'CC BY-NC 4.0' }).length).toBeGreaterThan(0)
    expect(validateLicenseRecord({ ...valid, humanReviewed: false }).length).toBeGreaterThan(0)
    expect(validateLicenseRecord({ ...valid, legacyBaseline: true }).length).toBeGreaterThan(0)
    expect(validateLicenseRecord({ ...valid, files: ['archive/restricted-content/x.json'] }).length).toBeGreaterThan(0)
  })

  function seedNotice(dir: string, body: string) {
    fs.mkdirSync(path.join(dir, 'public'), { recursive: true })
    fs.writeFileSync(path.join(dir, 'NOTICE'), body)
    fs.writeFileSync(path.join(dir, 'public', 'NOTICE'), body)
  }

  it('auditContent：新增文件缺溯源报错，补合规溯源后通过；修改存量基线须补溯源', () => {
    seedNotice(tmp, 'attribution\n')
    fs.mkdirSync(path.join(tmp, 'public', 'wordbanks'), { recursive: true })
    fs.mkdirSync(path.join(tmp, 'licenses', 'datasets'), { recursive: true })
    const newFile = 'public/wordbanks/travel-scenarios.json'
    fs.writeFileSync(path.join(tmp, newFile), JSON.stringify([{ word: 'boarding pass', explains: '登机牌' }]))
    const first = auditContent(tmp)
    expect(first.ok).toBe(false)
    expect(first.errors.some(e => e.includes('缺少 licenses/datasets 溯源记录'))).toBe(true)

    const rec = {
      id: 'wordbank:travel-scenarios', kind: 'wordbank', files: [newFile],
      origin: 'project-authored', license: 'project-authored-redistributable',
      commercialAllowed: true, redistributionAllowed: true, nonCommercial: false,
      shareAlike: false, noDerivatives: false, storeAllowed: true, humanReviewed: true,
    }
    fs.writeFileSync(path.join(tmp, 'licenses', 'datasets', 'travel.json'), JSON.stringify(rec))
    expect(auditContent(tmp).ok).toBe(true)

    // 建立存量基线后修改该文件且移除溯源记录 → 必须报错
    const hash = sha256Hex(fs.readFileSync(path.join(tmp, newFile)))
    fs.writeFileSync(path.join(tmp, 'licenses', 'legacy-baseline.json'),
      JSON.stringify({ files: { [newFile]: hash } }))
    fs.unlinkSync(path.join(tmp, 'licenses', 'datasets', 'travel.json'))
    expect(auditContent(tmp).ok).toBe(true)
    fs.writeFileSync(path.join(tmp, newFile), JSON.stringify([{ word: 'boarding pass', explains: '登机牌（改）' }]))
    const modified = auditContent(tmp)
    expect(modified.ok).toBe(false)
    expect(modified.errors.some(e => e.includes('存量文件已修改'))).toBe(true)
  })

  it('auditContent：新增含保护期文本或受限指纹的文件一律拦截', () => {
    seedNotice(tmp, 'attribution\n')
    fs.mkdirSync(path.join(tmp, 'public', 'wordbanks'), { recursive: true })
    fs.mkdirSync(path.join(tmp, 'licenses', 'datasets'), { recursive: true })
    const file = 'public/wordbanks/bad.json'
    const fps = buildRestrictedFingerprints(ROOT)
    const en12 = Array.from(fps.en)[0] ?? 'twelve consecutive english words here now'
    fs.writeFileSync(path.join(tmp, file), JSON.stringify([
      { word: en12, explains: '含受限内容' },
      { word: 'I Have a Dream', explains: '含保护期文本' },
    ]))
    fs.writeFileSync(path.join(tmp, 'licenses', 'datasets', 'bad.json'), JSON.stringify({
      id: 'wordbank:bad', kind: 'wordbank', files: [file],
      origin: 'project-authored', license: 'project-authored-redistributable',
      commercialAllowed: true, redistributionAllowed: true, nonCommercial: false,
      shareAlike: false, noDerivatives: false, storeAllowed: true, humanReviewed: true,
    }))
    const res = auditContent(tmp, { restrictedRootDir: ROOT })
    expect(res.ok).toBe(false)
    expect(res.errors.some(e => e.includes('命中受限内容指纹'))).toBe(true)
    expect(res.errors.some(e => e.includes('禁用内容命中'))).toBe(true)
  })

  it('auditContent：NOTICE 两份字节不一致报错', () => {
    seedNotice(tmp, 'attribution\n')
    fs.writeFileSync(path.join(tmp, 'public', 'NOTICE'), 'different\n')
    expect(auditContent(tmp).errors.some(e => e.includes('NOTICE 与 public/NOTICE 字节不一致'))).toBe(true)
  })
})
