# 内容审校表

## 版权与来源

- [ ] `provenance` 完整：`origin` 在允许等级内、`license` 非拒绝清单、`aiAssisted` 与 `humanReviewed` 如实填写。
- [ ] `project-authored` 已人工审校/改写，不模仿某教材/词典表述；`cc0`/`public-domain`/`licensed-open` 有 `licenses/evidence/` 证据与 `externalSources` 元数据。
- [ ] 原文与译文版权分开判断；不给保护期作品配无署名或机器译文。
- [ ] 不命中 `archive/restricted-content` 的 12 连续英文词 / 20 连续中文字符指纹，不含商店 `FORBIDDEN` 串与禁用域名。
- [ ] 示例姓名/号码/地址全部虚构；医学/化学等内容无危险家庭操作指南，理科事实（方程式配平、电荷守恒、单位）已核对。

## 双语自然度与格式

- [ ] 目标语拼写、词性、阴阳性/重音/假名读音有可靠依据；无依据时留空走 TTS，不编造 IPA。
- [ ] 中文释义与例句自然、准确，句式与场景匹配；`examples` 结构为 `{english, chinese}`（非英语亦沿用）。
- [ ] 数据基础校验通过：数组顶层、`word`/`explains` 非空、库内去重、页数与词条数符合体积预算。

## 体积与跨端

- [ ] L0 场景 JSON 未压缩 ≤80KB、180–250 句以内；首批 4 个新增 L0 合计 ≤320KB；其余默认 L1。
- [ ] 本地内容包 ≤6 个、单包 ≤40KB、合计 ≤200KB；知识/桩每学科 ≤2 个、单包 ≤30KB。
- [ ] L1 已走「数据 commit D → CDN 200 与 SHA 实测 → 代码 commit C」流程后才宣称可用。
- [ ] 新增/修改文件已有 `licenses/datasets/` 记录；`NOTICE` 与 `public/NOTICE` 保持字节一致。

## 数据安全

- [ ] 只新增不覆盖用户已导入词库；`SAMPLE_VERSION`/`SEED_KEY` 不动；题目 id 永久稳定；无 `git commit/push` 与 `build:upx`。
