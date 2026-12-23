#!/usr/bin/env node
/**
 * 双端 Skill 同步检查（阶段 0，计划 §4.2 A）。
 * 按显式共享清单检查 .agents/skills 与 .claude/skills 两端内容一致；
 * 不把仅在一端存在的 Skill（如 minitool-zip-builder）误判为漏同步。
 */
const fs = require('node:fs')
const path = require('node:path')
const crypto = require('node:crypto')

const ROOT = path.resolve(__dirname, '..')
const AGENTS_SKILLS = '.agents/skills'
const CLAUDE_SKILLS = '.claude/skills'
/** 显式共享清单（不把仅在 .agents 的 minitool-zip-builder 误判为漏同步） */
const SHARED_SKILLS = ['code-quality-review', 'utools-plugin-selfcheck', 'content-library-author']

/** 受限顶层 frontmatter 解析器：支持顶格字段与后续缩进续行，不依赖 yaml 包 */
function parseFrontmatter(content) {
    const text = content.replace(/^\uFEFF/, '')
    const lines = text.split(/\r?\n/)
    if (lines[0]?.trim() !== '---') return {}
    const fields = {}
    let current = null
    for (let i = 1; i < lines.length; i++) {
        const line = lines[i]
        if (line.trim() === '---') break
        const top = line.match(/^([A-Za-z][A-Za-z0-9_-]*):\s*(.*)$/)
        if (top) {
            current = top[1]
            fields[current] = top[2].trim()
        } else if (current && /^\s+\S/.test(line)) {
            fields[current] += ' ' + line.trim()
        } else if (line.trim() !== '') {
            current = null
        }
    }
    return fields
}

/** 目录内文件哈希集合（相对路径 -> sha256），跳过符号链接本身 */
function hashTree(dir) {
    const out = {}
    function walk(d, prefix) {
        for (const e of fs.readdirSync(d, { withFileTypes: true })) {
            const full = path.join(d, e.name)
            const rel = prefix ? `${prefix}/${e.name}` : e.name
            if (e.isSymbolicLink()) {
                // 软链接交给 realpath 判定，不在此展开
                continue
            } else if (e.isDirectory()) {
                walk(full, rel)
            } else if (e.isFile()) {
                out[rel] = crypto.createHash('sha256').update(fs.readFileSync(full)).digest('hex')
            }
        }
    }
    walk(dir, '')
    return out
}

function isInsideRepo(p, rootDir = ROOT) {
    const r = path.resolve(p)
    const root = path.resolve(rootDir)
    return r === root || r.startsWith(root + path.sep)
}

/** 检查单个共享 Skill，返回 issue 数组 */
function checkSkill(name, rootDir = ROOT) {
    const issues = []
    const aDir = path.join(rootDir, AGENTS_SKILLS, name)
    const cDir = path.join(rootDir, CLAUDE_SKILLS, name)
    let aReal, cReal
    try { aReal = fs.realpathSync(aDir) } catch { issues.push(`${name}: .agents 端不存在或为失效软链接`); return issues }
    try { cReal = fs.realpathSync(cDir) } catch { issues.push(`${name}: .claude 端不存在或为失效软链接`); return issues }
    if (!isInsideRepo(aReal, rootDir)) issues.push(`${name}: .agents 端 realpath 指向仓库外 ${aReal}`)
    if (!isInsideRepo(cReal, rootDir)) issues.push(`${name}: .claude 端 realpath 指向仓库外 ${cReal}`)

    const aSkill = path.join(aReal, 'SKILL.md')
    const cSkill = path.join(cReal, 'SKILL.md')
    if (!fs.existsSync(aSkill)) issues.push(`${name}: .agents/SKILL.md 缺失`)
    if (!fs.existsSync(cSkill)) issues.push(`${name}: .claude/SKILL.md 缺失`)
    if (issues.length) return issues

    // 两端指向同一目标即视为同步；否则比对目录内文件哈希集合
    if (aReal !== cReal) {
        const aHash = hashTree(aReal)
        const cHash = hashTree(cReal)
        const keys = new Set([...Object.keys(aHash), ...Object.keys(cHash)])
        for (const k of keys) {
            if (aHash[k] !== cHash[k]) issues.push(`${name}: 两端文件 ${k} 不一致`)
        }
    }

    // frontmatter 校验（两端各查一次）
    for (const [side, file] of [['.agents', aSkill], ['.claude', cSkill]]) {
        const fm = parseFrontmatter(fs.readFileSync(file, 'utf8'))
        if (fm.name !== name) issues.push(`${name}: ${side} frontmatter name=${fm.name ?? '(缺失)'} 不等于目录名`)
        if (typeof fm.description !== 'string' || fm.description.trim().length < 30) {
            issues.push(`${name}: ${side} frontmatter description 长度需 ≥30 字符`)
        }
    }
    return issues
}

function checkAllSkills(rootDir = ROOT, shared = SHARED_SKILLS) {
    const issues = []
    for (const name of shared) issues.push(...checkSkill(name, rootDir))
    return { ok: issues.length === 0, issues, shared }
}

if (require.main === module) {
    const res = checkAllSkills()
    if (res.ok) {
        console.log(`[skill-sync] 通过：${res.shared.join(', ')} 双端一致`)
    } else {
        console.error('[skill-sync] 未通过：')
        for (const i of res.issues) console.error(`  - ${i}`)
    }
    process.exit(res.ok ? 0 : 1)
}

module.exports = { ROOT, SHARED_SKILLS, parseFrontmatter, hashTree, isInsideRepo, checkSkill, checkAllSkills }
