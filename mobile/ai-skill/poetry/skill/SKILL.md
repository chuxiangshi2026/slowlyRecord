# 慢记记忆工具

## 能力范围

面向慢记本地学习数据的六个原子接口：

- 搜索单词、文本文章、知识包、数字条目与记忆宫殿，返回摘要与页面链接
- 查看今日待复习任务总数与单词、文本、数字、已学字母、宫殿挂载分类明细
- 将知识包建为记忆宫殿（只返回确认页链接）
- 将文本文章挂载到宫殿空桩（只返回确认页链接）
- 本地规则生成字母/数字助记；自配模型可用且用户明确要求时可生成式助记
- 查询原生 Skill 总开关与自配模型可用状态

## 安全与门控

1. 原生 Skill 开关为本机 `slowlyrecord_ai_assistant_enabled`，默认关闭。关闭时所有工具返回 `AI_DISABLED`，不调用模型，也不把读取结果传给模型。
2. 生成式助记（`mode=custom`）要求总开关开启、已明确配置自配模型名称和 Key。禁止回退到内置免费翻译额度或自动切换其他付费模型。
3. 本 Skill 只读本地 storage，绝不写入、删除或修改用户数据。建宫殿与文章挂载只返回 `execution=confirmation_required` 与确认页 `pagePath`；必须由用户在小程序页面中确认。
4. 不输出完整号码（数字条目只显示脱敏摘要）、API Key、服务地址、请求头或配置原文。
5. 页面链接使用 `outputSchema` 中 `format: "page-link"` 的 `pagePath` 字段及对应 `x-link-text-field` 描述字段，只引用工具真实返回的路径。

## 原子接口

### search_memory_content

按关键词检索本地内容，返回最多 10 条摘要与页面路径。

- `query`：关键词，1–100 字（必填）
- `type`：`all | word | article | knowledge | number | palace`，默认 `all`
- `limit`：1–10，默认 5

`structuredContent.items[]` 的 `pagePath` 为页面链接，链接描述取同级 `title`。

### get_today_study_summary

只读汇总今日待复习任务。`structuredContent` 返回 `totalTasks`、`breakdownText` 和入口 `pagePath`，链接描述取 `pageTitle`。只返回数量和类型，不返回号码或正文，不写库。

### create_palace_from_knowledge

检查知识包并返回确认页链接。

- `packId`：知识包 ID（必填）
- `reuseExisting`：默认 `true`

返回 `execution: "confirmation_required"`、`reused`、`name`、`lociCount`、`pagePath`，链接描述取 `name`。不得声称已创建。

### mount_article_to_palace

检查宫殿、文章和空桩并返回确认页链接。

- `palaceId` 或 `palaceName`：至少填一个；支持按宫殿名称查找，但本 Skill 不自动新建宫殿
- `articleId`：文章 ID（必填）
- `mode`：`sentence | paragraph`，默认 `sentence`
- `createIfMissing`：仅桌面端有效，原生 Skill 始终只返回确认页或不存在提示

返回 `execution: "confirmation_required"`、`totalChunks`、`freeLoci`、`skipped`、`name`、`pagePath`，链接描述取 `name`。找不到同名宫殿时返回 `NOT_FOUND` 并提示先在慢记中创建或换名称。

### build_memory_mnemonic

生成助记，默认本地规则且不联网。

- `text`：1–2000 字（必填）
- `mode`：`local | custom`，默认 `local`
- `provider`：可选自配模型 provider 名称

本地规则仅支持字母串与数字串；生成式结果仅作建议，不自动写入宫殿或修改复习安排。

### get_ai_access_status

返回 `enabled`、`customAiReady`、`provider?`、`localCapabilities`、`generativeCapabilities`。不返回密钥或地址，不调用模型。

## 使用顺序

1. 需要访问本地学习数据前先确认 `get_ai_access_status`；返回 `AI_DISABLED` 时引导用户到「我的 → AI 模型与数据授权」开启「允许微信原生 AI（Skill）访问本机」。
2. 用户问今日任务时调用 `get_today_study_summary`；问具体内容时调用 `search_memory_content`。
3. 用户要建宫或挂载时调用对应工具并给出返回的 `pagePath` 蓝链，请用户在页面确认。
4. 助记先尝试 `mode=local`；只有用户明确愿意使用自己的模型且 `customAiReady=true` 时才用 `mode=custom`。

## 限制

- 只使用接口返回的内容，不编造本地数据。
- 不批量导出数据；一次最多返回 10 条摘要。
- 不自动后台运行或静默写入用户数据。
