# 内容溯源与许可登记

本目录不进入前端包，也不被 Vite 复制，仅用于内容权属审计（`scripts/check-content-licenses.cjs` 与 `src/utils/content-compliance.test.ts`）。

## 目录结构

```text
licenses/
├── datasets/<id>.json       # 每个新增/修改内容包一份溯源与审核记录
├── evidence/                # 许可页面存档、授权证明、CC0 声明（不放第三方受保护作品全文）
├── legacy-baseline.json     # 存量数据文件的 SHA-256 基线（改动后必须补 datasets 记录）
└── README.md                # 本文件
```

## `datasets/<id>.json` 字段

```json
{
  "id": "wordbank:travel-scenarios",
  "kind": "wordbank",
  "files": ["public/wordbanks/travel-scenarios.json"],
  "origin": "project-authored",
  "author": "slowlyRecord contributors",
  "license": "project-authored-redistributable",
  "commercialAllowed": true,
  "redistributionAllowed": true,
  "nonCommercial": false,
  "shareAlike": false,
  "noDerivatives": false,
  "storeAllowed": true,
  "aiAssisted": true,
  "humanReviewed": true,
  "reviewedAt": "2026-12-25",
  "externalSources": [],
  "notes": "场景句与中文翻译由项目组自写，非教材或考试官方文本"
}
```

- `origin` 允许：`project-authored` / `cc0` / `public-domain` / `licensed-open` / `legacy-baseline`。
- 新建商店库禁止挂 `legacy-baseline`。
- 商店白名单条目必须 `storeAllowed`、`commercialAllowed`、`redistributionAllowed` 全为 `true`，且 `nonCommercial`、`shareAlike`、`noDerivatives` 全为 `false`。
- 公版/外部许可条目的 `externalSources` 项记录 `{ title, author, url, license, licenseUrl, proofFile, authorDeathYear?, publicationYear?, publicDomainBasis? }`。
- 禁止把外部来源 URL 写进 `public/` JSON 的 `source` 字段或注释：商店脚本会在 `dist` 里扫禁用字符串与域名。
- 公开归属说明同步更新 `NOTICE` 与 `public/NOTICE`（保持两份字节一致），且归属文字自身不能含 FORBIDDEN 串。

## 来源等级与允许范围

| 等级 | 来源类型 | uTools 商店包 | 非商店桌面/Web/小程序 |
| --- | --- | --- | --- |
| A `project-authored` | 项目自写；可 AI 辅助起草但必须人工审校/改写 | 允许（仍须过 FORBIDDEN 与体积门） | 允许 |
| B `cc0` | 有明确 CC0 声明并留存证据 | 允许 | 允许 |
| C `public-domain` | 来源国保护期届满 + 美国发表满 95 年或明确公版；原文与译文分开判断 | 审核确认后允许 | 允许 |
| D `licensed-open` | 明确允许商业再分发的开放许可（如 CC-BY），无 NC/ND/SA | 默认不进商店，除非单独许可审核标 `storeAllowed: true` | 满足署名义务后允许 |

许可证 `CC BY-NC*`、`CC BY-ND*`、`CC BY-SA*`、`unknown` 及口头许可默认拒绝。
