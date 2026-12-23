import {describe, it, expect} from 'vitest'
import {
    segmentNumber,
    validateNumber,
    getEntryKind,
    buildEntriesExportJson,
    KIND_LABELS,
    DEFAULT_KIND, parseEntriesImportJson } from './number-memory-format'
import type {NumberMemoryEntry} from '@/types/number-memory'

describe('number-memory-format', () => {
    describe('segmentNumber', () => {
        it('无 kind 时原样返回', () => {
            expect(segmentNumber('1234567890')).toBe('1234567890')
        })

        it('手机号按 3-4-4 分段', () => {
            expect(segmentNumber('13800138000', 'phone')).toBe('138 0013 8000')
        })

        it('身份证按 6-8-4 分段', () => {
            expect(segmentNumber('110101199001011234', 'idcard')).toBe('110101 19900101 1234')
        })

        it('QQ 号 10 位按 3-3-4 分段', () => {
            expect(segmentNumber('1234567890', 'qq')).toBe('123 456 7890')
        })

        it('QQ 号非 10 位按 4 位一组分段', () => {
            expect(segmentNumber('1234567', 'qq')).toBe('1234 567')
        })

        it('银行卡按 4 位一组分段', () => {
            expect(segmentNumber('6222021234567890123', 'bankcard')).toBe('6222 0212 3456 7890 123')
        })

        it('π 按 5 位一组分段（带 3. 前缀）', () => {
            expect(segmentNumber('3.14159265358979323846', 'pi')).toBe('3.14159 26535 89793 23846')
        })

        it('π 纯数字按 5 位一组分段', () => {
            expect(segmentNumber('14159265358', 'pi')).toBe('14159 26535 8')
        })

        it('日期 8 位格式化为 YYYY-MM-DD', () => {
            expect(segmentNumber('20260902', 'date')).toBe('2026-09-02')
        })

        it('日期 12 位格式化为 YYYY-MM-DD HH:mm', () => {
            expect(segmentNumber('202609021530', 'date')).toBe('2026-09-02 15:30')
        })

        it('日期 14 位格式化为 YYYY-MM-DD HH:mm:ss', () => {
            expect(segmentNumber('20260902153000', 'date')).toBe('2026-09-02 15:30:00')
        })

        it('自定义类型原样返回', () => {
            expect(segmentNumber('abc123', 'custom')).toBe('abc123')
        })
    })

    describe('validateNumber', () => {
        it('手机号 11 位通过', () => {
            expect(validateNumber('13800138000', 'phone').valid).toBe(true)
        })

        it('手机号非 11 位失败', () => {
            const result = validateNumber('1380013800', 'phone')
            expect(result.valid).toBe(false)
            expect(result.message).toContain('11 位')
        })

        it('身份证 18 位通过', () => {
            expect(validateNumber('110101199001011234', 'idcard').valid).toBe(true)
        })

        it('身份证末位 X 通过', () => {
            expect(validateNumber('11010119900101123X', 'idcard').valid).toBe(true)
        })

        it('身份证长度不符失败', () => {
            expect(validateNumber('11010119900101123', 'idcard').valid).toBe(false)
        })

        it('QQ 号 5-11 位通过', () => {
            expect(validateNumber('12345', 'qq').valid).toBe(true)
            expect(validateNumber('12345678901', 'qq').valid).toBe(true)
        })

        it('QQ 号过短失败', () => {
            expect(validateNumber('1234', 'qq').valid).toBe(false)
        })

        it('银行卡 13-19 位通过', () => {
            expect(validateNumber('6222021234567', 'bankcard').valid).toBe(true)
        })

        it('银行卡过短失败', () => {
            expect(validateNumber('622202123456', 'bankcard').valid).toBe(false)
        })

        it('π 带 3. 前缀通过', () => {
            expect(validateNumber('3.14159', 'pi').valid).toBe(true)
        })

        it('π 含非数字失败', () => {
            expect(validateNumber('3.14a', 'pi').valid).toBe(false)
        })

        it('日期 8 位通过', () => {
            expect(validateNumber('20260902', 'date').valid).toBe(true)
        })

        it('日期长度异常失败', () => {
            expect(validateNumber('2026090', 'date').valid).toBe(false)
        })

        it('日期 10 位应被拦截', () => {
            expect(validateNumber('2026090201', 'date').valid).toBe(false)
        })

        it('日期 12/14 位通过', () => {
            expect(validateNumber('202609021530', 'date').valid).toBe(true)
            expect(validateNumber('20260902153000', 'date').valid).toBe(true)
        })

        it('自定义类型始终通过', () => {
            expect(validateNumber('anything', 'custom').valid).toBe(true)
        })

        it('空串失败', () => {
            expect(validateNumber('', 'phone').valid).toBe(false)
        })
    })

    describe('getEntryKind', () => {
        it('有 kind 时返回 kind', () => {
            const entry = {_id: '1', type: 'number_memory_entry' as const, title: 't', numbers: '123', kind: 'phone', tags: [], createdAt: 1, updatedAt: 1, reviewCount: 0}
            expect(getEntryKind(entry)).toBe('phone')
        })

        it('无 kind 时返回 custom', () => {
            const entry = {_id: '1', type: 'number_memory_entry' as const, title: 't', numbers: '123', tags: [], createdAt: 1, updatedAt: 1, reviewCount: 0}
            expect(getEntryKind(entry)).toBe(DEFAULT_KIND)
        })
    })

    describe('KIND_LABELS', () => {
        it('包含所有类型的中文标签', () => {
            expect(KIND_LABELS.phone).toBe('手机号')
            expect(KIND_LABELS.pi).toBe('圆周率')
            expect(KIND_LABELS.custom).toBe('自定义')
        })
    })

    describe('buildEntriesExportJson（2026-09 增补）', () => {
        const entry = (overrides: Partial<NumberMemoryEntry> = {}): NumberMemoryEntry => ({
            _id: 'e1',
            type: 'number_memory_entry',
            title: '手机号',
            numbers: '13800138000',
            kind: 'phone',
            tags: ['手机'],
            description: '描述',
            mnemonic: '谐音助记',
            createdAt: 1000,
            updatedAt: 1000,
            reviewCount: 0,
            level: 3,
            learnDate: 1000,
            ...overrides,
        })

        it('导出字段与导入解析字段往返一致', () => {
            // 导入解析仅读取 title/numbers/tags/description/kind/mnemonic（Entries.vue handleImportFileChange）
            const parsed = JSON.parse(buildEntriesExportJson([entry()]))
            expect(parsed).toEqual([
                {
                    title: '手机号',
                    numbers: '13800138000',
                    tags: ['手机'],
                    kind: 'phone',
                    description: '描述',
                    mnemonic: '谐音助记',
                },
            ])
        })

        it('导出不含 SRS/时间戳等内部字段', () => {
            const parsed = JSON.parse(buildEntriesExportJson([entry()]))
            expect(parsed[0]).not.toHaveProperty('_id')
            expect(parsed[0]).not.toHaveProperty('level')
            expect(parsed[0]).not.toHaveProperty('learnDate')
            expect(parsed[0]).not.toHaveProperty('createdAt')
        })

        it('旧数据无 kind 按 custom 导出，空可选字段被省略', () => {
            const parsed = JSON.parse(buildEntriesExportJson([
                entry({kind: undefined, description: undefined, mnemonic: undefined}),
            ]))
            expect(parsed[0].kind).toBe('custom')
            expect(parsed[0]).not.toHaveProperty('description')
            expect(parsed[0]).not.toHaveProperty('mnemonic')
        })

        it('多条目按顺序导出', () => {
            const parsed = JSON.parse(buildEntriesExportJson([entry({_id: 'a'}), entry({_id: 'b', title: '第二条'})]))
            expect(parsed).toHaveLength(2)
            expect(parsed[1].title).toBe('第二条')
        })
    })

    describe('parseEntriesImportJson 导入安全解析', () => {
        it('非法 JSON 与非数组根节点明确抛错', () => {
            expect(() => parseEntriesImportJson('{bad json', [])).toThrow('不是有效的 JSON')
            expect(() => parseEntriesImportJson('{"title":"x"}', [])).toThrow('根节点必须是数组')
            expect(() => parseEntriesImportJson('null', [])).toThrow('根节点必须是数组')
        })

        it('坏项（null/数组/空标题/无数字/对象字段）跳过且不影响后续有效项', () => {
            const raw = JSON.stringify([
                null,
                ['x'],
                {title: '', numbers: '123'},
                {title: 'abc', numbers: '无数字'},
                {title: {}, numbers: '123'},
                {title: '有效条目', numbers: '13800138000'},
            ])
            const res = parseEntriesImportJson(raw, [])
            expect(res.totalCount).toBe(6)
            expect(res.invalidCount).toBe(5)
            expect(res.duplicateCount).toBe(0)
            expect(res.items).toEqual([expect.objectContaining({ title: '有效条目', numbers: '13800138000', kind: 'custom', tags: [] })])
        })

        it('与已有条目按标题+忽略空白的数字去重，且文件内部重复也去重，不修改已有对象', () => {
            const existing = [{ title: '我的手机号', numbers: '138 0013 8000', mnemonic: '不要动我' }]
            const raw = JSON.stringify([
                { title: '我的手机号', numbers: '13800138000' },
                { title: '新号码', numbers: '13912345678' },
                { title: '新号码', numbers: '139 1234 5678' },
            ])
            const res = parseEntriesImportJson(raw, existing)
            expect(res.items).toHaveLength(1)
            expect(res.items[0].title).toBe('新号码')
            expect(res.duplicateCount).toBe(2)
            expect(existing[0].mnemonic).toBe('不要动我')
        })

        it('非法 kind 兜底为 custom，合法 kind 保留，tags 清洗非字符串与空白', () => {
            const raw = JSON.stringify([
                { title: 'A', numbers: '123', kind: 'evil-kind', tags: [' 数学 ', '', 42, {}] },
                { title: 'B', numbers: '3.14', kind: 'pi' },
            ])
            const res = parseEntriesImportJson(raw, [])
            expect(res.items[0].kind).toBe('custom')
            expect(res.items[0].tags).toEqual(['数学', '42'])
            expect(res.items[1].kind).toBe('pi')
        })

        it('导出条目缺失 tags 时不抛错，导出→导入往返业务字段一致', () => {
            const e = { _id: 'x', type: 'number_memory_entry' as const, title: '测试', numbers: '12345', tags: undefined as any, kind: 'custom' as const, createdAt: 1, updatedAt: 1, reviewCount: 0 }
            const json = buildEntriesExportJson([e])
            const res = parseEntriesImportJson(json, [])
            expect(res.items).toHaveLength(1)
            expect(res.items[0].title).toBe(e.title)
            expect(res.items[0].numbers).toBe(e.numbers)
            expect(res.items[0].tags).toEqual([])
        })
    })
})
