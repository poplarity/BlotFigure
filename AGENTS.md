# BlotFigure — Developer & Agent Handover

> 核心交接文档（产品红线、不变量与发版门禁）。先读 [CONTRIBUTING.md](CONTRIBUTING.md)；历史流水账归档见 [docs/handover-archive.md](docs/handover-archive.md) 与 [DEVELOP.md](DEVELOP.md)；`CLAUDE.md` 引用本文（`@AGENTS.md`）。

## 接手快照 — 2027-01-02

- **当前线上（`main` == `dev`）**：`v0.16.1` + 中英文差异化赞助弹窗（`8827b98`：英文咖啡图标 → `https://figures.biocite.org/#support`，中文支付宝二维码）；上一正式版备份 `release/0.16.0` 保留不改。
- **验证基线**：三内核 Playwright 全绿（Chromium/Firefox/WebKit），`node scripts/check-updates.mjs`、`npm run build` 通过；原生 Safari.app 下载存储、真实多曝光 WB 样本定量与桌面 PowerPoint 渲染需实机抽检。
- **环境与分支**：Node ≥ 22、`npm ci`、`npx playwright install chromium firefox webkit`；运行时零依赖、支持 `file://`；日常只推 **`dev`**，**仅维护者明确说「合并/发布」才更新 `main` 或打 `v*` 标签**。

## 不可违背的产品边界（严禁在“对标 GelFigure”时撤销）

- **轻量桌面工具**：纯桌面浏览器 + 离线单 HTML，零运行依赖、零自动外联；**不做手机/平板工作台，不做多面板排图**；需兼容 `1280×800` 窄桌面。
- **五步流程 + 可选定量**：图片组与参考图 → 检查膜条 → 蛋白框/曝光 → 手动标 Marker → 名称/标注/导出。定量工作台是成图后的**可选只读页**（`S.quant.version:4`），绝不改五步成图状态。
- **蛋白区域独立 & 轻量多列**：每个蛋白框独立选曝光、线性色阶、裁切和旋转；**不做自动拼接、不做拖动误拼、不做曝光联动**；横向排版不合并不同曝光。
- **膜边界与泳道数**：膜条仅用于坐标/倾角/校准，不充当遮罩（框可自由跨膜）；同图 8/4/6 道可并存。
- **Marker 红线**：**手动标记优先**（`noCalib:true, autoMarkerLanes:false`）；单点可显示、双点才估算分子量；**全局统一字号 `S.style.markerPt`，不恢复逐区域字号覆盖**；不偷偷挪字/藏字掩盖重叠。
- **图像颜色与交互**：**WB 始终灰度处理，不做原色/灰度切换或 RGB 源图显示**；仅**红色标注**可导 RGB TIFF 保留标注色；Backspace/Delete 删框必须严格避让文字输入与中文 IME 组合态。

## 核心架构与状态不变量

运行时为普通 `<script>` IIFE + `window` 全局（`BApp` / `WB` / `BRender`）；`index.html` 与 `scripts/bundle-onefile.mjs` 脚本顺序必须严格同步：

1. **四坐标空间隔离**：原图 → 图片组对齐网格 → 膜条/框局部 `(u,v)` → 成图 pt；始终用 `WB.frame/toImg/toFrame`、`BApp.segFrame`、`rehomeSeg` 换算；拖动中只 `refresh()`，松手 `commit()` 一次；`undo/redo` 后按稳定 `id` 重找对象。
2. **检测与排版隔离**：`blot.dividerLane` 排除内部 Marker 道产生左右独立区域；`S.layoutColumns`（排版列）≠ `BApp.columns()`（泳道格点）；`runRaster` 不按膜外沿涂背景。
3. **定量诚信边界**（[docs/quantification-plan.md](docs/quantification-plan.md) §6.6–6.8）：逐蛋白固定源像素矩形 ROI；过曝泳道默认不计入分组均值/SD（`includeSaturatedInStats: false`），线性检验 A/B 严格排除过曝点；支持按列独立内参 `columnControls`；无曝光时间绝不编造秒数。
4. **PPTX 原生可编辑**：`BRender.build(false,true)` 映射到原生 DrawingML（可编辑文字/上下标/颜色 + 完整处理图 `a:srcRect` 裁切），禁止改成截图；新增绘图元素须同步检查 SVG/PNG/TIFF/PPT。
5. **隐私、网络与身份**：零自动外联；仅显式提交文本反馈走 `js/support-config.js`（不附图片/项目）；海外赞助链接严格限定 `origin === 'https://figures.biocite.org'`；所有提交与标签锁定 `poplarity <145547323+poplarity@users.noreply.github.com>`；严禁提交真实实验 TIFF/截图；宣发仅用合成 `WBDemo`（视频无二维码、海报带二维码）。

## 测试与发布

- **定向快测**：`node tests/run.mjs --suite=<name> --browser=chromium`（常用：`startup`, `ui`, `workflow`, `layout`, `usability`, `lanecount`, `redetect`, `workspace`, `parity`, `community`, `quant*`, `conditionlayout`, `gelfigureparity`, `audit-regressions`）；必须用真实 locator，双语改动必测同会话 `zh ↔ en` 切换与 `1280×800` 窄窗。
- **发布门禁（仅授权后执行）**：同步版本（`js/wbapp.js`、`package.json`/`lock`、`CITATION.cff`、README、入门指南、`index.html`、`CHANGELOG.md`、`js/releases.js`）→ `node scripts/check-updates.mjs && node scripts/release-notes.mjs vX.Y.Z && npm run build && npm test`（三内核全绿）→ 备份 `release/<旧版>` → FF `main` + `poplarity` 签名 annotated `vX.Y.Z` → 核验 CI / Pages / Release 实页。
