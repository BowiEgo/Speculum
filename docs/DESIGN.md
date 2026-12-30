# 镜阅（Speculum）· 安卓阅读器 —— 实现思路（方案分析）

> 目标：安卓手机上的离线阅读器。书 = 规范化的 `.md`；书架 + 原文/译文/笺注/目录四类结构；
> 笔记可持久化、可与 md 一起导出/导入；排版与交互对齐 Scholium 原项目（去 PDF / OCR / AI / 词典）。

## 1. 形态与外壳

| 方案 | 优 | 劣 | 结论 |
|---|---|---|---|
| **A. WebView 壳 + 现有 HTML 阅读器**（`WebViewAssetLoader` 或 Capacitor） | 现有 4k 行原型直接复用；样式可逐字照搬 `tokens.css`；迭代以小时计 | 需自绘选择工具条；大书性能要验证；字体要内嵌 | ✅ 首选（M1–M2 用它验证） |
| B. PWA / TWA | 无壳 | 需 https 或 localhost；安装受限；本地文件访问弱 | ❌ |
| C. Kotlin + Compose 原生 | 手势/性能/系统集成最好 | 排版与笔记交互要重写；成本 3–5 倍 | ⏳ 仅在做大之后迁移核心渲染 |
| D. Flutter | 跨平台 | 同样重写 | ❌ |

关键实现点（方案 A）：
- **用 `WebViewAssetLoader` 把 assets 映射成 https 源**（`https://appassets.androidplatform.net/index.html`），
  IndexedDB / localStorage 才是稳定来源；避免 `file://` 的存储与 fetch 限制。
- 壳内必须有：JS、DOM Storage、`allowFileAccess` 关闭（走 SAF）、`onBackPressed` 接管、edge-to-edge + `WindowInsets`、横竖屏、禁止缩放闪屏、长按选区接管。
- 文件出入口一律 **SAF**：`ACTION_OPEN_DOCUMENT`（导入 md / 笔记包）、`ACTION_CREATE_DOCUMENT`（导出）。

## 2. 书的格式：`scholium.book/v1`

一本书 = **一个 md 文件**（可导出可传阅），三层结构在同一文件内，用 `role` 明确切分：

```markdown
---
schema: scholium.book/v1
id: das-kapital-1867
title: 资本论 第一卷
authors: [Karl Marx]
lang: de
translation: zh-Hans
edition: MEGA II/5, 1867
---

<!-- role: original -->
# 前言 {#c00}
## ¶ 我交付给公众的这部著作…… {#c00p001}
……

<!-- role: translation -->
# 前言 {#t-c00}
## ¶ 我交付给公众的这部著作，其第一卷…… {#c00p001}
……

<!-- role: scholia -->
> [!scholia] c00p001 · 句法
> dessen ersten Band ich … 是关系从句；ist … geschuldet 为被动归因压缩。
> 阐述：……
```

规则：
1. **段落 ID 是唯一的锚**：每个语义段落末尾带 `{#c01p003}`，原文与译文共用同一 ID —— 对照不再靠启发式对齐，而是直接配对；缺 ID 时回退到现有的相似度对齐并在导出时补写。
2. **脚注**：`[^c01n02]`，定义集中在各 role 段末尾；行内注 `^[…]` 保留。
3. **引注/定位**：`[[p:12]]`（书内页码标记）、`[[c01p003]]`（段锚）都可点；解析成 chips。
4. **笺注**：`> [!scholia] <id> · <tag>` 块，或独立 role 段里的条目，二者等价。
5. **目录**：由 `#`/`##` 自动生成；需要手排时写 `<!-- toc -->`。
6. **笔记**（导出时写回）：`> [!note] 夹批｜暖金｜划词` + 引文 + 正文 + `<!-- n:<noteId> -->`；导入时按 `n:` 回读，实现无损往返。
7. 可选**机读 sidecar**：`book.md` 同名的 `book.notes.json`（或 zip 打包），存颜色、时间、偏移、折叠状态、对齐覆盖等 md 里表达不了的字段。**md 是权威、JSON 是增强**：丢了 JSON 也能从 md 重建笔记。

配套工具（纯脚本，离线）：`lint`（结构/ID 唯一/引用闭环/空段/双语段落数差）、`convert`（旧 md → 规范 md）、`export-notes`。

## 3. 数据模型

```
Book   { id, title, authors, lang, translation, schema, mdRaw, blobs? }
Block  { id, role: original|translation|scholia, level, html, raw, src, fnRefs[] }
Note   { id, bookId, blockId, role, kind: 夹批|摘录|疑问|假说|反例,
         color: gold|vermilion|slate, anchor: {start,end,quote}, text, createdAt, updatedAt, tombstone }
Align  { bookId, mapMainToOther: {blockId → [blockId]}, overrides: {…} }   // 手动重锚
Settings { theme: paper|dark, size, leading, measure, font }
```

- 本地存储：**IndexedDB**（WebView 内，随 app 数据目录持久）为主；`book:md` 存原文，`notes` 按 bookId 分片。
  批量导出/备份 → zip（md + notes.json + settings.json）。
- 笔记定位用 `blockId + 字符偏移 + 引文` 三元组：偏移失效（重新导入改了正文）时用引文在块内做二次定位。

## 4. 对齐（原文 ↔ 译文）

1. 优先 `{#id}` 显式配对（O(n)，零误差）。
2. 无 ID：现有 DP（同语言 bigram 相似度；跨语言用长度轮廓），容差窗口 ±26。
3. 手动重锚：写进 sidecar `align.overrides`，并可选回写 md 的 `{#id}`。

## 5. 交互对齐 Scholium（去掉 PDF/AI/词典）

- **样式**：直接 `@import` 其 `styles/tokens.css`（`--bg-canvas #f6f2ea`、`--accent-gold #966f2d`、`--accent-vermilion #9e3e2d`、`--text-primary` 等），正文 68ch、16px/1.85、标题 serif、引用 2px 朱砂左边、dark 主题 `#0c1727`。
- **壳层**：顶栏（左：目录；中：书名/版本；右：搜索·笔记·Aa·沉浸）、右侧抽屉（笔记）、目录抽屉（左）、划词工具条（三色 + 摘录 + 段落夹批）、段下夹批卡片（三色左条 + 题头 + 引文 + 操作）。
- **Android 专属**：
  - 返回键三层语义：关浮层 → 回跳（等价 `Alt+←`）→ 退出阅读；
  - 重写 `startActionMode`，自绘选择工具条（避免系统菜单遮挡）；
  - 单指左右滑 = 翻章；点击中间 = 显隐 chrome；长按段落 = 段落夹批；
  - 字体：内嵌 Noto Serif SC / Noto Sans SC 子集（或跟随系统 `sans`）；
  - 大书：按章分片渲染（>200 段落时虚拟化），滚动用 `requestAnimationFrame` 节流保存进度。

## 6. 里程碑

| 阶段 | 内容 | 产出 |
|---|---|---|
| M0 | 规范 v1 + lint + convert + 示例书 | `schema.md`、`bookctl` 脚本、样例 md |
| M1 | Android 壳（WebViewAssetLoader）+ SAF 导入/导出 + 书架 | 可装的 debug APK |
| M2 | 笔记：划词/段级/三色/折叠/编辑 + 持久化 + 双向导入导出（md 内嵌 + sidecar） | 笔记往返测试通过 |
| M3 | 对齐 Speculum：tokens 样式、主题、设置面板、手势/返回键、目录/搜索/脚注回跳 | 视觉与交互验收 |
| M4 | 打磨：性能（大书）、备份 zip、冲突合并、字体子集、图标与发布 | release APK |

## 7. 风险与取舍

- **WebView 存储被清**：WebView 数据在 app 私有目录，卸载即失；给「一键备份 zip → 存到 下载/云盘」。
- **系统选区菜单**：不接管就会和自绘工具条重叠 → M1 就做。
- **字体与体积**：内嵌中文字体每款 5–10MB；用子集或让用户选“跟随系统”。
- **md 规范的外部兼容**：`> [!scholia]` / `> [!note]` 在 Obsidian、Typora 是 callout，可读；`{#id}` 是 Pandoc 语法，不影响渲染。
- **是否要内嵌字体 / 是否接受 WebView 壳 / 单文件 md 还是 md 目录** —— 需确认（见问题清单）。
