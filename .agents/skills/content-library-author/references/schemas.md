# 内容字段契约（指向单一源）

字段契约由 `scripts/content-author/core.mjs` 的 `template` 工具与 `scripts/content-author-cli.mjs template` 生成，本文件只给最小约定，不整段复制源码。

## 草稿 items 约定与 promote 行为（总览）

- 草稿写入 `.content-staging/<batchId>/part-NNNN.json`（每个 part 是一个 items 数组，`put_part` 幂等），`check` 返回 ≤6KB 审阅卡。
- `wordbook-pack`、`knowledge-pack`：草稿 `items` **只放 1 个元素**，即完整包对象（`items[0]`），且 `items[0].id` 必须等于 `targetId`；`promote` 写 `items[0]`。
- `sample-book`：草稿 `items` 为 **1 本或多本书定义数组**；`promote` 读取已存在的 `scripts/data/wordbook-samples-extra.json`（不存在按 `[]`，已有内容不是数组则报错不覆盖），按 `name` 合并（同名替换、未提及的旧书保留、新书追加到末尾）后原子写回整个数组文件。
- `wordbank`：草稿 `items` 为词条数组；`promote` 写整个数组（L0 → `public/wordbanks/<targetId>.json`，L1 → `content-remote/wordbanks/<targetId>.json`）。
- `shortcut-pack`：草稿 `items` 为 30–80 条条目数组；`promote` 写整个数组到 `public/shortcuts/<targetId>.json`。
- 体积硬顶（`check` 超限报 `BUDGET_EXCEEDED`）：`wordbook-pack` ≤40KB、`knowledge-pack` ≤30KB、`shortcut-pack` ≤30KB、`sample-book` 整组 ≤250KB；`wordbank` L0 仅当显式指定 `delivery=L0` 时校验（≤80KB 且 ≤250 条），L1 硬顶 5MB；默认 `deliverySuggestion` 仍按 ≤80KB 且 ≤250 条建议 L0，否则 L1。

## wordbank（词库）

- 顶层必须是**数组**（不能包 `{metadata,items}`）。
- 必填：`word`（文本非空）、`explains`（中文释义非空）。
- 可选：`phonetic`（有可靠依据才写；不编 IPA）、`freq`、`examples`（`[{english, chinese}]` 非空结构；非英语把目标语例句放 `english`、中文放 `chinese`）。
- 规范化后库内去重（短语保留单词间空格）；完整句 `word` 为目标语原句、`explains` 为中文翻译。
- 新库不设 `speechAudio`，不生成 Edge TTS 音频。

## wordbook-pack（预编排学习页内容包）

- 草稿 `items` 只放 1 个元素：完整源包对象（`items[0]`），`items[0].id` 必须等于 `targetId`；`items` 长度不是 1 或 id 不一致直接报错。
- 源对象字段：`{ id, version, name, description, sourceDate:'YYYY-MM-DD', schemaVersion:1, type:'slowlyrecord-word-book', book:{ name, desc, chapters:[{ name, order, pages:[{ name, order, language, key:{type,value,description?}, note?, words }] }] } }`。
- 必填：`id`、`version`（正整数）、`name`、`description`、`sourceDate`、`schemaVersion:1`、`type`、`book`、`book.chapters`、`page.language`、`key.type`、`key.value`、`words`。
- `key.type` 仅允许 `letters|root|prefix|suffix|phonetic|text`；每页显式 `language`（`en|ja|ru|es|fr`）；`words` 每项为字符串或 `{ text, explains, note? }`；单包 ≤40KB。
- 源包**不写 `exportedAt`**，`public/wordbook-packs/<id>.json` 的 `exportedAt` 由 `sourceDate` 在生成时派生。
- 晋升：`promote` 写 `scripts/data/wordbook-packs/<targetId>.json`；随后执行 `npm run gen:wordbook-packs` 生成 `public/wordbook-packs/` 与移动端 TS。

## sample-book（内置示例词集）

- 草稿 `items` 是 1 本或多本书定义数组，每项 `{ id, name, desc, language?, chapters:[{ id, name, pages:[{ keySlug, keyType, keyValue, note, language?, words:[{text,explains,examples?}] }] }] }`。
- 校验：书 `id` / 章节 `id` 匹配 `^[a-z0-9][a-z0-9_-]*$`、`name` 非空、`chapters` 非空；每页 `keySlug` 匹配 `^[a-z0-9_]+$`、`note` 非空、`words` 至少 4 条；同批书 `id` 与 `name` 不得重复。
- `promote` 按 `name` 合并进 `scripts/data/wordbook-samples-extra.json`（原 5 本示例不动；已有文件不是数组时拒绝覆盖），随后执行 `node scripts/gen-wordbook-samples.cjs`；非句式页每词 ≥1 条自写 `examples`。

## knowledge-pack（知识包）

- 草稿 `items` 只放 1 个元素：完整包对象（`items[0]`）= `{ id, name, description, ordered, usableAsPeg, items:[{ id, question, answer, extras? }] }`，`items[0].id` 必须等于 `targetId`；`items` 长度不是 1 或 id 不一致直接报错。
- 必填：`id`、`name`、`description`、`items`（非空数组）、每条 `id` / `question` / `answer`；包内条目 `id` 不得重复；单包 ≤30KB。
- `category` 仅 `math|text|geo`；新 item id 跨包唯一。
- 晋升：`promote` 写 `public/knowledgebanks/<targetId>.json`；随后 `node mobile/scripts/convert-knowledgebanks.cjs <id>` 并手工静态注册 TS 清单。

## shortcut-pack（快捷键包）

- 草稿 `items` 为 30–80 条条目数组（不足 30 条仅 warning，超过 80 条报错）；条目 `{ id, category, functionName, description, keys:非空字符串数组, platform? }`。
- `platform` 若存在只允许 `win|mac|linux|common`，拒绝 `windows`；同包内 `id` 不得重复；整包 ≤30KB。
- 晋升：`promote` 写整个数组到 `public/shortcuts/<targetId>.json`；随后同步 `public/shortcuts/index.json` 与 `src/utils/shortcut-memory-data.ts`。

## 溯源记录

新增/修改数据文件须在 `licenses/datasets/<id>.json` 建覆盖记录（`humanReviewed:true`；商店条目 `storeAllowed/commercialAllowed/redistributionAllowed` 全 true 且 `nonCommercial/shareAlike/noDerivatives` 全 false）；不要把外部 URL 写进 `public/` JSON 的 `source` 字段或注释。
