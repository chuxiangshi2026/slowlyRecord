---
name: content-library-author
description: 扩充慢记词库与内容库时使用：AI 建词表、生成词库、扩充词集/内置示例/学习页内容包、生成知识包/桩库、扩充成语/阅读/题库/快捷键库、远程按需词库、本地精选词库。走本地 MCP 暂存小块生成、版权自检、人工确认后由 CLI 晋升，不直接写正式目录。
---
# 内容库生产（Skill + MCP）

本技能通过独立开发期 MCP `slowrecap_content` 生成内容草稿到 `.content-staging/`，经版权与格式自检、人工明确同意后，由 CLI `promote` 落地源数据文件。**绝不直接把大段内容写进 `public/` 或 `mobile/`，绝不执行 git commit/push。**

## 触发与边界

- 用户提出扩充词库、生成词表、制作学习页内容包、扩充内置示例、知识包/桩库、成语/阅读/题库/快捷键库、远程按需词库或本地精选词库时加载本技能。
- 开发期 5 个工具与运行时 5 个工具（搜索记忆、建宫等）完全隔离；本技能不使用运行时工具。
- MCP 只写 `.content-staging/<batchId>/`，不开放正式目录写入或 git push。

## SOP

1. **先查目录**：调 `content_catalog`（可按 kind/language/category/query 过滤）决定 L0 还是 L1（默认 L1），核对现有 id、重复率、剩余体积配额。
2. **取模板**：调 `content_template` 取字段契约、必填项、允许语言与 `keyType`、块大小与单文件体积上限、简短示例及晋升后生成命令。
3. **小块生成**：单词/短语每次 ≤50 项，句子/题目每次 ≤30 项，长文每次 1–2 篇；经 `content_draft_put_part` 写暂存，不在聊天里输出几千词再手搬。
   - `part === 0` 必填 `provenance`（来源、许可、是否 AI 辅助、人工审校、外部来源证据）；后续块省略则继承首块，禁止中途篡改核心许可字段。
4. **外部搜索只取元数据**：只查官方链接、许可证页面、公版生卒年/首版年份；严禁复制搜索摘要里的释义、课文或文章段落。外部 MCP 失败不阻塞，可回退客户端 WebSearch 或请用户提供官方链接；不在仓库写任何外部服务 token。
5. **自修上限**：单块报错最多自修 3 轮；不能靠删字段、编 IPA、放宽校验脚本「修过校验」。错误含稳定 `code` 与 `path`，按提示修参数。
6. **停下等人确认**：`content_draft_check` 通过后向人汇报精简审阅卡（L0/L1、条数、下载大小、版权类型、重叠率、3–5 条样本、警告、`draftHash`），**停下等人在对话里明确同意**。
7. **人同意后晋升**：只有人类明确同意后才运行 CLI `promote --batch <id> --hash <刚看到的hash> --confirm-user-approved`；之后按类型跑生成脚本、手工 Edit 需显式注册的 TS 清单并跑测试与 fake DB 导入验证（不碰用户真实运行数据库）。
8. **L1 两次提交流程**：数据提交 D（push 前须用户确认）→ 实测 jsDelivr 固定 commit URL 返回 200 且 SHA 匹配 → 代码提交 C 才把 `dataCommit: D` 与 `sha256` 写入内嵌 `remote-content-catalog.json`。未实测 CDN 前不得宣称小程序 L1 可用。
9. **MCP 不可用降级**：同一 `core.mjs` 的 CLI 支持 `catalog`、`template`、`put-part --file <json>`、`status --batch <id>`、`check --batch <id>`；降级时仍走暂存与审阅卡，不因 MCP 挂掉而改为手工直接写正式目录。

## 版权硬红线

- 来源等级：A `project-authored`（AI 辅助起草须人工审校改写）、B `cc0`、C `public-domain`（原文与译文版权分开判断）、D `licensed-open`（无 NC/ND/SA，商店默认不进）。
- 拒绝 `CC BY-NC*`、`CC BY-ND*`、`CC BY-SA*`、`unknown`；禁止搬运词典、教材、真题、影视台词、保护期作品与无署名译文；不生成 Edge TTS 音频随包分发。
- 考试词表无唯一官方固定词表：按能力方向自编选词、自写释义与例句，注明「自编核心词库（非官方指定词表）」。
- 详细字段契约见 `references/schemas.md`，审校表见 `references/review-checklist.md`。
