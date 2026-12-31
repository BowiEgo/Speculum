# 镜阅（Speculum）离线版（单文件 HTML）

把 `.md` 扔进去就能读：**段下夹批 · 多版本段落对照 · 脚注回跳 · 阅读进度**。
全部数据存在本机浏览器（IndexedDB，降级 localStorage），不联网、不上传。

## 截图

**桌面端**

<p align="center">
  <img src="pics/1798727838662.jpg" width="49%" alt="桌面端截图 1">
  <img src="pics/1798727835202.jpg" width="49%" alt="桌面端截图 2">
</p>

**移动端**

<p align="center">
  <img src="pics/1798727804355.jpg" width="30%" alt="移动端截图 1">
  <img src="pics/WechatIMG2743.jpeg" width="30%" alt="移动端截图 2">
  <img src="pics/WechatIMG2744.jpeg" width="30%" alt="移动端截图 3">
</p>

## 用法

双击 `index.html`（Chrome / Edge / Safari 均可，file:// 直接可用）。
点「载入示例（中德对照）」可以立刻看到全部功能。

## 功能

- **书架**：拖入或选择 `.md/.markdown/.txt`；显示段落数、字符数、阅读进度；可删除。
- **阅读**：连续重排（标题/段落/列表/引用/表格/代码/脚注），目录侧栏，`[ ]` 上下章，`/` 搜索，
  字号、行距、版心（窄/适中/通栏）、四套主题（纸感/米黄/护眼/夜间）、段落编号开关、沉浸模式 `F8`。
- **夹批（Scholia）**：划词 → 三色高亮（暖金/朱砂/黛青）+ 摘录；段落级夹批；
  类型（夹批/摘录/疑问/假说/反例）；可编辑、删除、逐条折叠与整段折叠；右侧「全书笔记」面板可筛选。
- **多版本对照**：给同一本书挂载第二/第三个 `.md`（如中/德、或两种译本），自动做段落 N:M 对齐；
  段落下方「对照」原地展开；支持跨语言对齐（按长度轮廓）与同语言对齐（按文本相似度）；
  可手动「重锚」；版本下拉框可整本切换。
- **脚注**：`[^1]`、`^[行内注]` 点击预览，可跳转；`Alt+←` 或顶部提示条返回原位。
  正文中的 `[[p:12]]` / `[p:12]` 渲染为 ¶ 标记，点击跳到对应段落。
- **导出**：
  - 「导出 md」把夹批以「用户笔记」块的形式写回正文，得到带笔记的 `.md`（示例见 `demo-带笔记导出示例.md`）；
  - 「清单」只导出夹批列表。
- **移动端**：顶栏收拢为 `⋯` 菜单；抽屉/目录全宽；划词工具条固定在底部；表格横向滚动；安全区适配。

## 功能范围与设计取舍

已实现（除 PDF 相关）：段下原地夹批、多版本对齐与原地对照、脚注预览与回跳、连续重排、
阅读位置与进度保存、主题/字号/边距、沉浸阅读、中文 IME 保护与 `Esc` 收起、未保存草稿二次确认、
Markdown 直导。

按需剔除：PDF 原图与 OCR、AI 伴读、离词典与术语体检。

## 正文排版与底色

正文按 `黑格尔的发展_上下卷合集_ai精译.html` 的版式：衬线（Songti SC）、17px、行高 1.88、首行缩进 2em、
两端对齐、段距 0.92em；章标题 1.65em + 金色 1.5pt 下划线，节标题为无衬线 + 左侧 3pt 金条；引用块 3px 金边。
底色 11 套：纸感、素白、米黄、护眼绿、浅粉、雾蓝、蕊黄、暮灰、暖褐、夜间、纯黑。

## 目录

```
index.html              单文件成品（可直接分发）
build.py                把 src/* 拼成 index.html 的脚本
index.template.html     页面骨架
src/app.css             样式（含移动端）
src/util.js             工具 + IndexedDB 封装
src/md.js               Markdown 解析（脚注、引用标记、表格…）
src/align.js            段落对齐（DP）
src/store.js            状态与持久化
src/reader.js           渲染 / 目录 / 搜索 / 位置
src/scholia.js          夹批 / 笔记面板 / 导出带笔记 md
src/parallel.js         多版本对照与重锚
src/shelf.js            书架与导入
src/sample.js           内置示例（中德对照《资本论·前言》）
src/main.js             启动、快捷键、设置
```

改完 `src/` 后运行 `python3 build.py` 重新生成 `index.html`。

## Android 壳

```
android/                       Android Studio 工程（Kotlin, WebViewAssetLoader）
dist/speculum-reader-0.1.0-debug.apk   已构建的 debug 包（3.1 MB）
```

构建（本机已装 JDK17 + Android SDK 34 + Gradle 8.9）：

```bash
cd android
export JAVA_HOME=/opt/homebrew/opt/openjdk@17/libexec/openjdk.jdk/Contents/Home
export ANDROID_HOME=$HOME/android-sdk
~/tools/gradle-8.9/bin/gradle --no-daemon assembleDebug
```

安装：`adb install -r dist/speculum-reader-0.1.0-debug.apk`，或把 APK 传到手机点开。

- **零联网权限**（manifest 只有一条自用 debug 权限），所有资源来自 `assets/index.html`。
- 页面通过 `WebViewAssetLoader` 走 `https://appassets.androidplatform.net/assets/index.html`（真实 https 源，IndexedDB 稳定）。
- **SAF 桥**：`window.Android.pickMarkdown(id)` → 系统文件选择器 → 回传 `window.__androidFileResult(id, name, text, err)`；
  `window.Android.saveText(name, text)` → 系统「保存到…」对话框写文件；网页里的 `pickFile()` / `download()` 自动改走桥。
- 返回键三层：JS `__androidBack()` → 关浮层 / 退出工具栏隐藏 / 回跳 / 回书架 → 再退出。
- 选词：重写 `startActionMode` 屏蔽系统菜单，只留自绘工具条；`selectionchange` 兜底（触屏选区不触发 mouseup）。

改完 `src/`：`python3 build.py && cp index.html android/app/src/main/assets/index.html`，再 `assembleDebug`。

## 发布版本与 App 内更新

- App 内「书架底部 / 阅读设置 → 版本与更新」提供「检查更新」，会读取 GitHub `BowiEgo/Speculum` 的最新 Release，下载 APK 并调起系统安装器。
- 发布新版本时直接推送 tag（workflow 会自动同步 `versionName` 与 `versionCode`）：
  ```bash
  git tag v0.1.1 && git push origin v0.1.1
  ```
- 推送 tag 后 `.github/workflows/release.yml` 自动构建 `Speculum-vx.y.z.apk` 与 `Speculum-vx.y.z-web.html` 并创建 GitHub Release；也可在 Actions 页面手动触发并输入版本号。
