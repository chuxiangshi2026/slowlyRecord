# 慢记记忆工具（只读 Skill）

## 能力

基于慢记本地学习数据，提供只读检索、规则助记与写操作确认页引导：

- 搜索单词、文本文章、知识包、数字条目与记忆宫殿
- 把普通知识包建为记忆宫殿（只返回确认页，不直接写入）
- 把文本文章挂载到宫殿空桩（只返回确认页，不直接写入）
- 本地规则生成字母/数字助记；用户显式配置自配 AI 时可按需调用模型
- 查询 AI 总开关与自配模型可用状态

## 安全与门控

1. AI 总开关（本机 `slowlyrecord_ai_assistant_enabled`）默认关闭。关闭时所有工具返回 `AI_DISABLED`，不得调用模型、读取生成缓存或假设写入成功。
2. 生成式助记（`mode=custom`）仅在总开关开启且用户显式配置自配模型（OpenAI 兼容接口或 Ollama）时可用；否则返回 `CUSTOM_AI_REQUIRED`。禁止回退到内置免费翻译额度或提供方。
3. 本 Skill 只读本地 storage，不写入、不删除、不修改用户数据。建宫殿与文章挂载只返回 `execution=confirmation_required` 与页面链接，必须由用户在页面确认。
4. 不输出 API Key、地址、请求头、配置原文或第三方翻译。

## 原子接口

### search_memory_content

按关键词检索本地内容，返回最多 10 条摘要与 `pagePath`。

- `query`：关键词，1–100 字（必填）
- `type`：`all | word | article | knowledge | number | palace`，默认 `all`
- `limit`：1–10，默认 5

数字条目只返回脱敏摘要（仅保留末 2 位，其余为 `*`），不得回显完整号码。

### create_palace_from_knowledge

检查知识包并返回确认页。

- `packId`：知识包 ID（必填）
- `reuseExisting`：默认 `true`，同来源宫殿已存在时提示复用

返回 `execution: "confirmation_required"`、`reused`、`name`、`lociCount`、`pagePath`。不得声称已创建。

### mount_article_to_palace

检查宫殿、文章、空桩并返回确认页。

- `palaceId`：宫殿 ID（必填）
- `articleId`：文章 ID（必填）
- `mode`：`sentence | paragraph`，默认 `sentence`

返回 `execution: "confirmation_required"`、`totalChunks`、`freeLoci`、`skipped`、`pagePath`。不得声称已挂载。

### build_memory_mnemonic

生成助记，默认本地规则且不联网。

- `text`：1–2000 字（必填）
- `mode`：`local | custom`，默认 `local`
- `provider`：可选自配模型名称

本地规则支持字母串与数字串；生成式结果仅作建议，不自动写入宫殿或修改复习安排。

### get_ai_access_status

返回 `enabled`、`customAiReady`、`provider?`、`localCapabilities`、`generativeCapabilities`。不返回密钥或地址，不调用模型。

## 使用顺序

1. 先调用 `get_ai_access_status` 判断开关与能力；关闭时直接告知用户去「全部功能 → AI 记忆助手」开启。
2. 用户查找内容时调用 `search_memory_content`，只引用返回摘要与链接。
3. 用户要求收录/建宫殿/挂载时，返回确认页链接，请用户在页面确认。
4. 用户需要助记时先尝试 `mode=local`；只有用户明确愿意使用自己的模型且状态 `customAiReady=true` 时才用 `mode=custom`。

## 限制

- 只使用接口返回的内容，不编造本地数据。
- 不批量导出数据；一次最多返回 10 条摘要。
- 不开放聊天或自动后台生成。
