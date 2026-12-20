# 慢记用户手册 · Web 端

> 本册只讲 Web 端。产品理念、记忆方法与数据说明见 [公共核心](00-common.md)；uTools 专属能力（划词添加、截图取词、专注悬浮窗、全局快捷键）见 [uTools 分册](01-utools.md)。

---

## 一、访问方式

- 地址：**<https://slowrecap.cn>**，浏览器直接打开，无需安装。
- 使用 **hash 路由**，可以直接用 URL 定位页面，例如 `…/#/translate`（快速翻译）、`…/#/word-book`（词集）。
- 支持 PWA：在浏览器地址栏或菜单里选择「安装应用 / 添加到主屏幕」，即可像本地应用一样打开。
- 数据保存在当前浏览器的 **IndexedDB**；清理浏览器站点数据会连同学习记录一起删除。换设备请用「完整备份」或同步。

### 与 uTools 端的差异

| 能力 | Web 端 |
| --- | --- |
| 界面 | 与 uTools 共用同一套设计（☰ 功能菜单、⋯ 设置抽屉），页头为应用自绘标题栏 |
| 划词 / 截图取词 | 不提供（需系统级选中文本或截图，仅桌面客户端具备） |
| 专注模式悬浮窗 | 不提供 |
| 全局快捷键 | 不提供（应用内快捷键可用） |
| 定时任务 | 不提供（uTools 8.0+ 专属） |
| 翻译 / OCR | 完整可用；密钥与引擎配置同桌面端 |

---

## 二、页面导览

### 单词复习（首页）

![单词复习列表](../screenshots/web/01-word-review.png)

卡片式复习列表，操作按钮与统计同 uTools 端（见 [uTools 分册 · 主界面](01-utools.md#二主界面单词复习)）。词条可带 **AI 例句**（英文原句 + 中文参考翻译）。

### 功能菜单抽屉

![功能菜单抽屉](../screenshots/web/02-menu-drawer.png)

左上角 ☰ 打开，分组：

- **记忆训练**：单词 · 词集 · 知识库 · 文本记忆 · 记忆宫殿 · 数字记忆 · 句子库
- **工具与评估**：快速翻译 · 记忆力测试
- **辅助**：字母映射 · 音标学习 · 快捷键记忆
- **数据**：导入 / 导出 · 同步与备份 · 设置

### 词集

在「☰ 记忆训练」进入。**书 → 章 → 页**三级结构，每页是一张中心导图；支持「查看 / 复习」两种模式、页级 0–12 复习等级、复制/导出/导入分享。详见 [uTools 分册 · 词集](01-utools.md#61-词集)。

![词集列表](../screenshots/web/16-word-book.png)

![词集页导图](../screenshots/web/16b-word-book-page.png)

### 快速翻译

![快速翻译](../screenshots/web/03-translate.png)

### 文本记忆

![文本记忆](../screenshots/web/04-text-memory.png)

列表 / 地图 / 时间线三视图，内置 414 首诗词、160 条成语、336 个历史时间线事件。

### 数字记忆

![数字记忆](../screenshots/web/05-number-memory.png)

0–99 数字图像编码 + 关联图片 + 分步训练向导。

### 记忆宫殿

![记忆宫殿](../screenshots/web/06-memory-palace.png)

### 知识库

![知识库](../screenshots/web/07-knowledge.png)

93 个内置知识包开箱即练（乘法表、元素周期表等）。

### 快捷键记忆

![快捷键记忆](../screenshots/web/08-shortcut.png)

### 记忆力测试

![记忆测试](../screenshots/web/09-memory-test.png)

### 拼写练习

![拼写练习](../screenshots/web/11-dictation.png)

### 音标学习

![音标学习](../screenshots/web/12-phonetic.png)

### 句子库

![句子库](../screenshots/web/13-sentences.png)

复习单词时收录的例句集中管理，支持按原句/译文/备注/来源搜索。

### 字母映射

![字母映射](../screenshots/web/14-letter-memory.png)

为 A–Z 建立图像映射，支持自定义组合、一键导入预设、导出图片与打印。

### 打卡

![打卡](../screenshots/web/15-sign.png)

连续/累计/本月打卡统计、近 12 周打卡热力图与成就系统。

### 设置抽屉

![设置抽屉](../screenshots/web/10-settings.png)

右上角 ⋯ 打开，七个分组：常规设置 / AI 助手 / 外观 / 专注模式 / 快捷键 / 模型与密钥 / 配置管理。模型与密钥页集中管理共用凭据，翻译、OCR、AI 分别获取模型目录并明确选择模型；未选择模型不会发起请求，AI 默认未选择。配置导出**不含 API Key**，换机迁移请用「完整备份」。

---

## 三、数据、同步与隐私

![同步与备份](../screenshots/web/17-sync.png)

- 数据保存在浏览器 IndexedDB；定期用 设置 → 导入/导出 或 同步与备份 做备份。
- 三种同步：坚果云 WebDAV（长期加密备份）、服务器同步（AES-256 加密 + 一次性同步码）、文件同步（导出导入）。详见 [公共核心 · 数据保存在哪里](00-common.md#四数据保存在哪里)。
- 使用统计默认开启最小合规集，可在 设置 → 隐私与使用统计 关闭。隐私说明见 <https://slowrecap.cn/privacy.html>。

---

[← 公共核心](00-common.md) ｜ [uTools 端](01-utools.md) ｜ [小程序端](03-miniprogram.md)
