# Changelog

All notable changes are listed here. The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and the project uses [semantic versioning](https://semver.org/).

## [Unreleased]

## [0.16.1] - 2026-12-26

Step 2 manual strip divider fixes, quantification partial-group plot crash fix, multi-column overlay polish, and narrow-desktop / bilingual usability improvements.

**中文摘要**
- **第 2 步手动膜条与分列交互修复**：修复手动新建膜条（`＋`）上无法添加 `＋M 分隔`、无法删除以及切入第 3 步后分隔元数据丢失的问题（并正确支持 T 字形剪膜智能归列与跨条投影）；修复输完泳道数后直接单击分隔栏按钮首击被吞、连续模式下手绘膜条切分列不联动以及自动识别提示文案与实际按钮名不一致的问题；保留手动拖拽的分隔位置比例，并恢复大孔数自由输入不被误截断。
- **定量工作台稳定性与诚实提示修复**：修复仅给部分泳道画分组线时定量图报 `TypeError` 白屏且顶栏停留在“5 成图”的严重缺陷；统一预览与导出的泳道编号和当前界面语言（所见即所得）；将定量下拉框、结果表标题、原始信号表及导出 CSV 中暴露的内部列代号全部替换为友好列名（`第 1 列 / Column 1` 或自定义列标题）；贯通弱内参（`control_weak`）与弱总蛋白（`total_weak`）警示到表格、悬停提示、明细和定量图；中文 ROI 编辑器将缩放按钮改名为「看全排」以区分「整排」拖动模式，并修复切语言时瞬间重复 DOM。
- **成图排版、浮窗与存储稳健性打磨**：多列排版将 `B#` 与 `⋯` 移至成图外侧安全区，彻底清零对条带像素与蛋白名的遮挡；目标条带箭头与行旁括号浮窗改在挂载格式栏后再限高定位，确保 `1280×800` 下“删除 / 完成”完整可见且字重/颜色单行对齐；步骤 1 与步骤 2 隐藏成图格式化工具条与空白尺寸读数；修复第 4 步左侧提示被底部按钮截半、删除在用自定义 Marker 自动回退星标/默认内置型号、预设“应用”按钮切实更新 Marker、历史改名按 `Esc` 不再关闭重开弹窗、删膜条清理幽灵框同时保留微出框蛋白盒，以及损坏/不支持图片与畸形模板/备份的友好拦截。

### Fixed
- **Step 2 manual strip controls (`4eb0fb9`) & split-bar UX:** fixed manually drawn strips (`+`) ignoring `+M divider` and `×` delete controls or dropping divider metadata on Next → Step 3 (with T-shape column projection and undo/project persistence); replaced destructive `#pieceSplitBar` re-renders with delegated handlers so clicking toolbar buttons right after editing lane counts fires on the first click; kept newly drawn Continuous-mode strips participating when switching to Split mode; aligned auto-detect guidance to the real `+ Add M divider` button; and preserved pinned divider fractions while keeping Step 2 lane counts unrestricted.
- **Quantification plot crash, friendly labels & weak-denominator flags:** guarded ungrouped buckets in `js/wbquantplot.js` (`candidate.group &&`) so partial Group Lines render and export cleanly without `TypeError` and `qOpen()` highlights `Quant` reliably; unified figure lane numbers and WYSIWYG plot export language; replaced raw internal column IDs (`main` / `col...`) with friendly column labels (`Column 1` / `第 1 列` or custom title) across controls, tables and CSV exports; surfaced `control_weak` and `total_weak` through `laneWeak`, badges, tooltips, details and plots; removed duplicate Chinese `整排` ROI button labels (`看全排` for Fit row) and synchronous-disposed replaced `#qRoiDialog` nodes on language switch.
- **Multi-column overlays, popovers & desktop polish:** placed multi-column `B#` and `⋯` controls cleanly outside figure edges (0 overlap with blot bands or protein names at `1440×900` and `1280×800`); attached formatting buttons before `placePopNear` so arrow and bracket popovers keep Done/Delete inside `1280×800` viewports with inline Colour/Weight alignment; hid `#figureToolbar` and empty `#figSize` on Steps 1–2; fixed Step 4 sidebar hint clipping above `#next4`, EN `1440×900` raw-header `White Marker` clipping, and `1280×800` `Box / Pan` labels.
- **Resilience & state integrity:** fell back in-use deleted custom Markers to the starred/default built-in ladder instead of `null`; restored explicit `App.applyPreset` Marker switching; prevented Escape during history inline rename from closing and reopening `#libraryDlg`; fixed `carryRows` to drop ghost boxes on deleted strips while preserving overhanging boxes on retained strips; kept `ghostBox` click-snapping scoped to horizontal overlaps; avoided double rasterisation during drag in `updatePreview`; added friendly error handling for corrupt/unsupported images and malformed templates/presets/Marker backups; and added `tests/audit-regressions.mjs`.

## [0.16.0] - 2026-12-14

Multi-Marker column routing, streamlined desktop workspace, dockable zoom insets, resilient quantification and direct-canvas raster exports.

**中文摘要**
- **多 Marker 与半截剪膜自动分列排版**：第 2 步「检查膜条」提供「连续一排样本 / 中间有 Marker 分隔」可视化引导卡片，自动识别膜内单处或多处分隔 Marker（支持跳过并排双 Marker、逐条膜独立调节、一键按原图横向位置同步对齐膜条、T 字形半截剪膜与多视图各段独立归列，以及第 3 步单框事后拆列）；生成蛋白框时按膜条自上而下稳定保序并自动排成并列排版列。
- **按需一键统一裁切高度与原图就地操作**：自动识别保持各条带自然高度，在第 3 步顶部、原图顶栏、多选浮条、选中框悬浮操控条和成图顶栏提供「统一框高」（按当前框 / 中位数 / 自定义源像素对称收放，保持 1:1 真实比例不拉伸，支持单步撤销）；原图画布支持左键「框选 / 抓手」（`V` / `H` 及空格按住）切换，锁定 WB 泳道线等距调节，未选中框仅显示简洁角标防遮挡。
- **全站精简焕新与蛋白命名词库**：落地顶栏居中「五步 + 定量」胶囊、四角轻量悬浮操控条、左栏固定底部主按钮与成图底部安静状态条，精简 10 项重复或低频入口（成图泳道名直接粘贴多格文本自动顺延填入、条件名在编辑条就地切换左右与对齐），确保 `1280×800` 笔记本窄窗零折行溢出、同一会话中英切换零残留；新增本机持久化「常用蛋白词库与整套组合」（保留斜体、上下标和字重）。
- **定量支持按列独立内参及过曝/极弱条带照常出数**：多列排版支持各列独立指定本列内参（兼容全图共用单行内参）；目标、背景或内参过曝（内参 > 0）以及极弱/低信噪比条带均照常计算并显示真实数值与醒目提醒（仅越界、重叠或内参 ≤ 0 留空），过曝泳道在定量图以空心三角警示、默认不计入分组均值/SD（提供开关按需勾选计入并在图注与导出中诚实注明），复制 TSV 保持纯数字兼容 Excel / Prism。
- **导出稳定性、放大框自由摆位与 GelFigure 历代好功能同步**：PNG/TIFF 改用内存画布直接分层合成本体条带与放大图再叠画纯矢量文字（栅格化 SVG 零 `<image>` 标签，根治 Safari 导出缺条带空白与大图卡死，自动剥离合成 `eXIf` 块）；局部放大框（×2/×3/×4）支持右侧 / 列底 / 左侧停靠与成图直接拖拽微调，四格式（含可编辑 PPT）坐标一致；新增有效清晰度大白话提示与导出前检查一键「改导可编辑 PPT」、新实验自动套用的默认排版预设、可视化积木式自定义 Marker 构建与直接删除、48 种已核实内置蛋白 Marker（支持模糊搜货号与星标置顶）、泳道名手动换行、跳过 Marker 从 1 连续编号、自由多行文本框、侧边文字自由摆位旋转、逐项字重（400–700）、剪贴板直接贴图、调色板与 1/2/4 位 TIFF 解码、分组线跨斜排文字一拖到底、放目标箭头穿透上层注释及标注设置浮窗可拖拽移开。
- **交互与存储稳健性修复**：补齐禁用存储降级态下的 `PrefStorage.removeItem`（清理取消/删除默认预设与删除当前在用自定义 Marker 路径）；自由文本框点击落点严格对齐各列纯条带区宽度；空闲切换标注模式或按 `Esc` 不再无故重建成图 DOM；优化窄窗多列行尾 `⋯` 与相邻列 `B*` 角标避让。

### Added
- Visual Step 2 strip-splitting cards with automatic internal Marker divider detection, draggable/resizable amber canvas dividers (1- or 2-lane Marker skip), per-strip segment-to-column routing for asymmetric (`7 + M + 4`), multi-Marker (`M1, M2…`), T-shaped half-cut and multi-view membranes, top-to-bottom strip ordering under tilt, and Step 3 post-hoc single-box splitting.
- Opt-in one-click uniform source-pixel crop height (`Uniform height`) across selected boxes, active column or all visible rows (preserving 1:1 non-stretched pixels with single-step undo), on-canvas floating box toolbar, left-click `Box / Pan` (`V` / `H` + `Space`) stage toggle, and persistent custom protein-name library & whole-column pathway panels with rich formatting.
- Per-column independent loading-control selection in the quantification workspace (compatible with a shared whole-figure control), actual measured readouts with prominent warnings for saturated and weak/low-SNR bands, and an opt-in `Include saturated lanes in group mean / SD` toggle (off by default, with honest plot/CSV/JSON/Methods provenance and pure-numeric TSV copy).
- Dockable (`Right` / `Column bottom` / `Left`) and freely draggable zoom insets (`×2 / ×3 / ×4`) with 4-format coordinate parity; plain-language effective band DPI guidance with 1-click `Export editable PPT` in preflight; auto-applied new-experiment default presets; visual block-based custom Marker builder with direct deletion (`deleteCustom`); 8 additional verified protein ladders (48 built-in total, including Thermo Pierce 26610, Bio-Rad Unstained/Stain-Free, NEB P7717, Takara Broad, Abcam ab116029, Sangon Prestained and TransGen DR201) with searchable/starred chooser and `kDa` / per-band `kDa` / `none` unit modes.
- Multiline lane names (`Shift+Enter` / button), sample-only lane numbering (`Skip Marker, from 1`), free multiline text boxes with optional white fill/border/leader arrow, freely positioned and rotated side labels, per-item font weights (`400–700`, mapped to PPTX bold), clipboard image paste on the start screen, palette and 1/2/4-bit TIFF decoding, and draggable annotation popovers.

### Changed
- Streamlined desktop interface with a centered topbar step + quantification capsule, floating stage HUDs, sticky sidebar primary actions, quiet figure status bar, and pruning of 10 redundant controls (direct multi-cell paste into the inline lane editor, in-place condition title side/alignment on `#fedBar`, and clean `1280×800` narrow-laptop fit with zero bilingual switch residue).
- Locked WB box lane grids to equidistant spacing and removed accidental double-click lane insertion; unselected raw-canvas boxes show compact corner badges so labels never obscure neighbouring strips. Lane names hug the bands by default (`laneNamesAboveConditions: false`).

### Fixed
- Replace embedded-`<image>` SVG rasterisation in PNG/TIFF exports with direct memory-canvas layer composition plus pure-vector overlay SVG blobs (0 `<image>` elements), eliminating Safari blank band exports and Firefox large-image stalls while stripping synthetic browser `eXIf` chunks and guarding oversized canvases.
- Extend group-line drag hit targets across tilted lane names to the outermost lane, and allow target-band arrow placement to pierce upper region/free-text annotations.
- Add memory-safe `PrefStorage.removeItem` for clearing/deleting default presets and purging deleted active custom Markers under normal and blocked storage; align free-text placement (`columnPoint`) to pure band horizontal spans in single- and multi-column figures; hide empty start-screen angle sliders; prevent narrow multi-column row-menu/row-tag overlap; and skip spurious `App.refresh()` rebuilds when `NoteUI.cancel()` / `suspend()` runs without an active drag.

## [0.15.0] - 2026-11-16

Current-figure quantification, fixed-size ROIs and direct analysis tools.

**中文摘要**
- 定量框入口前置到左栏和预览工具栏；统一尺寸常显，单道/整排/画框直接切换，支持拖边角控制点统一缩放、点表选道和前后道导航，高级参数折叠。修复缺道放大、无效输入恢复及应用后的键盘焦点。
- 条件行名称支持独立左右位置与左/中/右对齐，同侧共享对齐列，保留多列独立、文字格式和 PPT/SVG/PNG 一致性；选中蛋白裁切框显示源像素宽高，定量框另显统一宽高与面积。
- 定量默认改为每蛋白固定宽高矩形，新增独立源图编辑器：拖画模板、单道/整排移动、可选等距/角度和统一局部背景，实时预览、应用/取消与撤销。饱和、越界、重叠道明确排除；旧项目提示方法改变需复核，高级选项保留原自适应积分。
- 内参在原表格位置直接显示扣背景分母，详情可查看逐道信号及调整定量框；点击数值联动真实积分及背景位置，不再只提示去折叠明细寻找。
- 定量工作台以当前成图的原始曝光、框和可见泳道为准，成图统一选择一个内参，不按图片组分区，默认目标/内参，可选相对对照组均值，不再自动以第一道为 1。右侧直接显示定量结果，内参原始分母原位显示，目标原始信号另有折叠明细。
- 修复未确认独立样本时选择柱形而预览不变：改为立即切换逐道柱形＋点；只有确认独立样本且分组有效才绘制组均值柱/SD。内参缺道不移位，导出保留分母原图、实际测量与泳道对应。
- 新增实时定量图、逐点表格与实际积分范围联动，支持当前/全部所选目标的 PNG/SVG，以及带来源与排除原因的数据导出。独立样本确认后才显示分组均值/SD；多曝光检验改为折叠的可选高级质控。
- 定量线性检验只使用记录的曝光时长，逐道报告覆盖率和失败；重复输入水平、无信号及非正斜率不再误判通过。曝光与稀释两种检验的结果及原始测量点同步进入导出。
- 内参需显式确认，支持荧光总蛋白及手动极性；条件统计与当前表格尺度一致，体积和相对值分别保留。定量工作台阻止意外删框、重排及注释编辑，检验说明不再挤压蛋白名称。

### Added
- Discoverable sidebar/preview ROI actions, direct shared-template resize handles, segmented tools, lane/table navigation and visible source dimensions. Per-condition name side/alignment uses independent shared-width title columns and preserves editable exports.
- Per-protein fixed-size quantification ROI templates and a bilingual, offline source editor with shared dimensions, drawing, individual/global movement, optional spacing/angle and consistent visible local-background strips. Preserve ROI geometry, review state and exclusions in projects and exports without editing figure sources.
- Current-figure quantitative plots with one explicit figure-level loading control, optional reference-group scaling, individual-point/source-window linking and shared offline PNG/SVG rendering. Results show the formula directly; control-source signals stay in their cells and original target signals live in folded details. Group summaries require independent-sample confirmation; exposure checks are optional and folded.

### Fixed
- Show loading-control source signals directly in their table cells and details. Fixed-ROI mode rejects saturation, out-of-crop/image regions and signal/background overlaps; retain adaptive integration only as an explicit advanced alternative, and warn older projects before interpreting recalculated fixed-ROI values.
- Bar mode immediately updates the preview, showing individual-lane bars when independent grouping is unavailable rather than silently retaining points. Keep exact cross-source control-lane provenance and do not shift matches around missing control lanes.
- Quantification uses recorded exposure times, reports per-lane coverage and failures, and rejects degenerate fits. Exposure and dilution checks, including their measured points, remain visible in exports.
- Require explicit loading-control confirmation; support fluorescent total protein and selectable polarity; keep condition statistics on the displayed scale. Guard figure edits in the quantification workspace and separate diagnostic text from protein names.
- Give source-editor selects consistent height across browser engines, including WebKit. Native Safari download and storage behaviour still require device-specific verification.

### Scientific boundaries
- Initial ROI geometry is a suggestion requiring review; sample correspondence, loading-control stability and biological independence are not inferred from the assembled figure. Quantification does not certify publication suitability or produce automatic p-values.
- Exposure-time and dilution checks are optional, with recorded coverage and exclusions. Eight-bit sources carry precision warnings. Legacy adaptive analyses warn that fixed-ROI recalculation can change their values.

## [0.14.0] - 2026-10-27

Desktop typography and source-linked annotations, adapted from GelFigure.

**中文摘要**
- 成图上方集中放置字体/字号及 0–90° 泳道名角度；支持五种系统字体、局部正体/斜体/上下标/红色、单泳道名设置及清除格式。常用版式直接展示，小窗口与中文输入法保持可用。
- 新增独立区域注释框、×2/×3/×4 局部放大和侧边文字；括号可拖动端点改范围，普通标注支持红色。注释跟随对应蛋白区域，曝光、亮度、裁切和识别设置保持独立。
- PNG/TIFF/SVG 与原生可编辑 PPT 保留新格式；有红色标注时自动使用 RGB TIFF，原始 WB 图像仍按灰度处理。项目、历史和样式保存新标注，放大图参与有效分辨率检查。
- 修复项目/预设中的自定义 Marker 同 ID 异定义覆盖：保留双方定义并重映射导入引用及重置快照；现有 Marker 操作界面和统一字号保持不变。
- 复用 GelFigure 的离线更新历史、每版本一次提示、文字反馈及自愿支持/Star 入口；成功导出后提供可关闭提示。反馈仅在明确提交时发送所填文字、可选邮箱及版本，不自动附加原图或项目。
- 本次不加入原色切换、手机/平板工作台或新的图像处理控制。保持现有 WB 识别、独立曝光/亮度、排序与 Marker 操作。

- 修复单名称字号重置后的继承，以及清除整条分组/条件格式时的颜色复原。
- 修复输入泳道数后直接点「统一已有框的条数」偶尔丢失点击的问题，保留尚未提交的输入，避免失焦重绘移动按钮。

### Added / changed
- Desktop typography with system fonts, per-selection italic/superscript/subscript/colour runs, opt-in lane-name overrides, continuous angles and inline editing undo. Adapted from GelFigure's text model and editable PowerPoint runs.
- Region annotations separate from protein crops, source-linked zoomed insets, side text and draggable bracket ends. New fields round-trip through projects, templates, history and logs without re-detecting protein boxes.
- RGB TIFF only when the rendered annotations contain colour. Source processing stays grayscale and linear; exposure selection and per-region geometry are unchanged.
- Conflict-safe custom Marker definitions on project/preset restoration, including reset snapshots. No Marker UI redesign.
- Local bilingual release history, once-per-version non-modal notices, explicit text-only feedback, voluntary author support and GitHub Star. The sole external connection exception is the configured feedback endpoint, used only on submission.
- Browser coverage for formatting, editable PPT baselines, TIFF channels, actual annotation/bracket gestures, restoration conflicts and mocked feedback. Existing WB suites remain required before merging.

## [0.13.1] - 2026-10-25

Uniform row spacing regardless of source image group.

**中文摘要**
- 修复同组间距默认 2 pt、跨图片组间距默认 5 pt 的不一致。所有蛋白区域统一使用「统一行距」，默认 2 pt，已有自定义行距保留。
- 单列、多列及按行对齐布局使用同一规则；预览、PNG/TIFF/SVG 和 PPT 导出保持一致。旧项目和样式文件中的隐藏组间距不再影响排版，无需重新识别。

### Fixed
- Remove the hidden source-group gap from regular and aligned-column layout. All row transitions use the configured row gap, including legacy projects and reordered rows.
- Regression coverage measures actual preview/export row bounds at 0, 2 and 4.5 pt, with legacy group-gap settings and aligned columns.

## [0.13.0] - 2026-10-25

Independent lane counts, file-manager-style box selection, compact controls and persistent custom markers.

**中文摘要**
- 预计泳道数改为识别参考。先找连续蛋白区域，再逐框读图数泳道；同图的 8、4、6 道各自保留。清晰图像与参考值不符时保留图像结果并提示，信号不足时才使用参考；不再按预设数量机械拆框。
- 跨曝光核对连续泳道，保留弱端道，限制把宽条带的内部起伏误当成多道；重复候选只在同一膜条、相近高度和同一来源区域内合并。明确的 Marker 分隔与单框手动修改仍有效。
- 原图空白处左键拖动框选多个蛋白框，Ctrl/⌘/Shift 点击增减；Backspace/Delete 批量删除，一次撤销恢复；同一膜条的其他框不受影响。空格或右键拖动继续平移，文本输入和中文输入法保持安全。
- 亮度栏、曝光标签与小屏顶栏自动换行；浮窗、菜单限制在视窗内并可滚动，图上标签也限制在画布内。第二步顶部引导明确提示先填写预计泳道数（可选），点击引导可定位输入框。
- 自定义 Marker 增加独立 IndexedDB 缓存，与旧偏好数据合并恢复；「我的 Marker」在列表顶部，一次导入可重复使用，支持导出备份。保存失败不会声称已缓存，临时模式仍能使用。

### Added / fixed
- Lane-count references no longer determine protein-region segmentation. Dense image-supported grids are retained per region; explicit local counts and batch application remain available.
- Rectangle/multi-selection with one-action deletion/undo, individual crop-fragment isolation, and preserved pan/IME/text-edit gestures.
- Wrapping level controls, bounded scrollable popovers and menus, viewport-safe labels, and actionable step-two lane guidance.
- Durable custom-marker catalogue independent of projects, legacy preference recovery, cross-tab transactional merges and backup export.
- New regression cases sweep references 2–6 on the demo, preserve 8/4/6 regions in one synthetic picture, drive real mouse/key gestures at small laptop sizes, and reopen marker caches with preferences unavailable.

## [0.12.1] - 2026-10-23

Fix over-segmentation with small lane counts and make strip-stage detection repeatable.

**中文摘要**
- 修复「每框 2 道」把全膜网格按每个候选高度机械铺满的问题。宽膜先按局部水平信号形成区域，再约束泳道数；不再给空白网格生成框，不把同一条带的主峰、双带和拖尾重复框选。
- 新区域直接保留支持它的泳道中心，避免随后再次拟合跳到半条宽带或其他区域。各区域仍独立选曝光，弱候选显示供人工核对；自动检测不推断蛋白身份，也不修改源图片。
- 检查膜条可反复修改膜框、泳道数与分隔参数，点击「按当前设置重新识别本组蛋白框」。上方操作栏也提供同一入口；「保留已有框，返回编辑」是单独动作。
- 修复完成步骤后按钮被样式隐藏的问题。重新识别只替换本组，Ctrl+Z 恢复原框；删光后仍可生成；识别失败保留原状态。
- 用用户提供的三张 TIFF 在本地复现 36 框问题，并验证修正后主要区域与条带对应。真实图片不进入仓库。新增含空白、窄边伪影、不同高度蛋白的合成测试与重复识别点击测试。

### Fixed
- Count-constrained regions require local signal support instead of tiling a membrane-wide lattice at every detected height.
- Preserve supported lane centres, refine each region's own band height and reconcile nearby duplicate detections while retaining vertically separate proteins.
- Explicit per-group redetection in the strip-review step, completed-step button visibility, keep-vs-regenerate actions, undo, empty-group recovery and atomic failure handling.

## [0.12.0] - 2026-10-23

Clear image groups, reliable step navigation, independent lane blocks and editable PowerPoint export.

**中文摘要**
- 第一步改为「分组与 Marker 参考图」，默认「图片组 1、2」。相册直接说明分组用途、判断原则和例子：同一拍摄布局的曝光与参考图放一组；不按蛋白名或曝光强弱分组，一组可包含多条膜。
- 确认图片后从第一组检查膜条；整张分组卡片支持鼠标和键盘点击。生成或点击蛋白框会展开第 3 栏并显示对应设置，收起上一步；已有框和几何保留。
- 新项目默认添加条带边框，旧项目的手动选择保留。kDa 标题参考 GelFigure，固定在条带旁，按字体占用避开条件表。
- 预设泳道数不再将整条宽膜压成一个框：识别多个独立区域，分别选曝光与亮度，上下排列。中间 Marker 可手动指定序号，例如每框 4 道、分隔第 5 道 → 左右各一框。未指定时保留余道候选，不把弱信号自动当作 Marker 删除。
- 新增完全离线的可编辑 PPTX：文字、刻度、线条、边框为原生对象，各蛋白图片独立保留完整的旋转和色阶处理后图像，PowerPoint「图片格式 → 裁剪」可恢复裁切。不是原始 TIFF；裁切改变后标注不会自动跟随。

### Added / fixed
- Capture-based image groups with visible rationale/examples, full-card strip review, first-group entry, and automatic protein-control expansion.
- Default borders for new projects and compact marker-unit headings with measured clearance from condition names.
- Multiple count-constrained regions per wide strip; an optional explicitly identified divider, with uncertain remaining lanes retained. Each region selects exposure independently.
- Dependency-free PPTX adapted from GelFigure: native editable annotations, multiple full-source pictures with native crops, source deduplication and offline single-HTML support.
- Real-click workflow, known-coordinate 9-lane split, typography, ZIP/XML and offline PPT tests; Windows PowerPoint open/edit/recrop/save validation. macOS PowerPoint, Keynote and WPS need separate validation.

## [0.11.0] - 2026-10-23

Count-constrained lane positioning and source-crop fixes.

**中文摘要**
- 第 2 步识别前可指定每个蛋白框的总泳道数；各框按自身图像拟合位置，弱带、空道不再改变指定数量。新加框沿用默认值，可逐框覆盖，支持明确操作后统一已有框。
- 修复删除全部蛋白框后旧的单道显示范围继续限制新增框的问题。空排版列首次添加框时恢复完整范围；源泳道不再受成图范围过滤。
- 关闭应用中自动 Marker 泳道推断造成的自动删道、拆框与全局范围裁切。只有用户手动标 M 或排除泳道才拆分框；手动裁切片段在批量调整时按原始框处理。
- 指定条数随缩放和重定位保留，单框例外独立；项目、预设和样式文件记录默认值。保存重开使用该膜原来的检测参数，不因为后来修改默认值而重算现有几何。
- 增加缺带、弱带、双峰、宽背景、空框、真实鼠标新增、清空恢复、手动 Marker 和已知条带坐标覆盖测试。用户提供的 TIFF 仅在本地验证。

### Added / fixed
- Optional lane-count constraint before detection, local signal fitting, per-box overrides, batch counts, and persistence through projects/presets.
- Empty-to-populated display-range recovery and source-lane inference independent of figure cropping.
- Manual-only lane exclusions in the app; automatic marker guesses cannot silently crop or split protein regions.
- Regression tests verify ground-truth band coverage as well as counts, including weak/missing lanes and deletion/re-addition flows.

## [0.10.0] - 2026-10-23

Direct editing, a photo workspace, and persistent local projects.

**中文摘要**
- 第 1 步改为中间相册分组、右侧大图浏览：放大查看、多选、跨膜组拖动，直接指定复合 Marker 图或曝光图。
- 各步骤增加展开/收起按钮，返回修改保留已有调整；已删除的框不再因重新检查膜条而生成回来。添加蛋白框置顶，补充放置/拖画引导。
- 选中蛋白框后按退格只删这个框；同膜其他框不受影响；输入框和中文输入法维持正常行为。泳道仍可用 Delete 单独删除。
- 去除左侧重复的名称输入和标注编辑，直接在成图填写；行旁 ⋯ 保留隐藏 Marker 和区域设置入口。
- Marker 字号全局统一，移除逐区域字号；固定短刻度、按实际字形高度判断重叠，不再延长到额外标签列。可统一适配字号或手动隐藏数字，校准保留。
- 自定义 Marker 可粘贴数字或导入 TXT/CSV/JSON；提供预览和填写示例，定义随项目文件保存。
- 自动缓存多个历史项目，支持恢复、改名和删除；旧版单草稿无损迁移，共用原图按指纹只存一份，缓存失败不会覆盖上一次完整记录。参数预设可保存、套用与导入导出。
- 修正 iBright 名称中的 bright 误判，以及 Chemi 文件名抢先覆盖复合图像特征的问题。用户提供的两张 TIFF 在本地导入测试中正确分为 Marker 复合图和曝光图；公开测试只用合成数据。

### Added / changed
- Central photo browser with zoomable inspection, drag grouping and direct picture-role controls.
- Expandable tools, box-scoped Backspace deletion, direct figure naming and annotation controls.
- Uniform marker font, fixed tick lengths, glyph-based overlap warnings and easy custom marker import.
- Atomic multi-project IndexedDB cache with image deduplication, legacy-draft migration and recoverable quota failures; reusable parameter presets.
- Composite classification no longer defers to ambiguous iBright/Chemi filenames. Expanded browser regression tests cover these flows and local storage failures.

## [0.9.0] - 2026-10-22

Lightweight column layout and more direct annotation controls.

**中文摘要**
- 第 4 步直接调 Marker 全局字号；点成图数字或蛋白名旁 ⋯ 可逐区域设字号、隐藏/恢复数字，保留校准点。修复密集刻度引线挡住数字和点击的问题。
- 第 5 步可选多列排版：各列独立标题、泳道范围、名称、分组和条件。拖区域跨列移动或用菜单选择目的列；曝光、亮度、裁切保持独立，无自动拼接。
- 默认顶部对齐，可按行对齐；可调列间距、复制列标签、删除空列。空列不导出。
- 支持粘贴 Excel 条件表，保留空格和任意值；Shift+点击编辑时间/剂量。行旁括号增加竖排文字和直线样式。
- 保存、撤销、样式文件、来源日志、未裁切原图与定量 CSV 支持多列；旧单列项目保持兼容。

### Added
- Optional columns inside one WB figure, with independent titles, lane labels/ranges, group labels and condition tables. Move regions explicitly between columns without combining their data or image settings.
- Top or bottom titles, optional row alignment, adjustable spacing and label-only copying. Empty columns are omitted from exports.
- Global and per-region Marker font controls, and hide/show labels without removing calibration marks. Tick leaders render behind labels and do not intercept clicks.
- Excel/TSV condition tables, with explicit append or replace for the selected column, preserved blanks and editable time/dose values. Vertical side-label text and straight-line bracket style.

### Changed
- Exposure recommendations use the source region, independent of selected layout columns or display lane ranges.
- Project, template, processing-log, uncropped-original and CSV exports record column placement. Previous single-column projects remain compatible.
- Browser regression coverage includes actual cross-column drags, pixel invariance, IME editing, calibration retention and project round trips.

## [0.8.2] - 2026-10-22

Simplify the workflow: independent protein regions, without joining.

**中文摘要**
- 取消根据高度/强度自动拼接不同膜条，也取消拖到另一行时误触发的拼接；上下拖动只排序。
- 每个蛋白区域独立选择曝光和调整亮度。固定已确定的图片默认显示范围，避免一个区域换曝光后其他区域跟着变。
- 只有明确选择「高级：整张曝光」才全图调整；浏览其他图片时不会自动切成全图调整。
- 旧项目的合并区域提供「解除绑定，分别编辑」和「全部解除绑定」，沿用当前曝光、亮度、名称及裁切范围。已被旧版覆盖的历史独立设置无法推回。
- 保留同一原始区域剔除内部 Marker 泳道后的片段和可见分隔，不把这些片段误当作旧版跨区域绑定。

### Changed
- Removed the cross-strip height/intensity joining heuristic and the drop-on-another-row merge gesture. Vertical drags only reorder independent protein regions.
- Existing automatic image display ranges remain stable when other regions change exposure. Whole-exposure editing requires an explicit advanced action, with no silent fallback when viewing a different picture.
- Legacy combined rows can be detached individually or together, keeping current exposures, levels, names and crop bounds. Opening a project does not silently rearrange it.
- Updated guidance, examples and regression coverage, including pixel invariance of an untouched region when another is edited.

## [0.8.1] - 2026-10-22

Faster image organisation, independent protein boxes and manual marker labels that stay visible.

**中文摘要**
- 第 1 步只读取和整理图片，确认分组后才对齐并分析膜条；批量删除、移动不再重复全量分析，支持撤销。
- 缩略图直接拖放到膜组，可多选一起移动/移除，或拖出新膜组；长文件名自动截断或换行。
- 每个蛋白框有独立编号，同膜上的其他框不再跟着横移；同一膜条上的不同区域可以拼成一行，裁切范围独立保留。
- 弱信号框默认显示，隐藏操作改成明确的「隐藏 / 显示」，可一键恢复全部隐藏框。
- 排除中间 Marker 泳道时拆成多个源框，接缝只作用于对应行；误排除时可恢复连续框。
- 修改泳道数即生效，去掉重复的对齐按钮；高级操作说明折叠。
- 一条 Marker 也能显示刻度；两条以上才估算其他分子量。拥挤的刻度错列排布，不再直接丢弃。

### Changed
- Import defers alignment and strip analysis until picture groups are confirmed. Step 2 computes outlines only; protein detection runs in step 3.
- Batch image moves and removal update the groups immediately, without re-running analysis. Removed pictures can be restored with Undo and are excluded from saved projects until restored.
- Thumbnail selection, drag-and-drop between groups, a new-group drop target and direct removal buttons. Same-page drag IDs cover WebKit's custom MIME filtering.
- Independent stable box IDs, per-box figure positioning and crop heights. Separate boxes on the same strip may be joined, while duplicate source regions are refused and each row still uses one exposure.
- All detected protein rows are initially shown, including weak candidates. Explicit visibility buttons and a restore-all action make hidden rows discoverable.
- Excluded internal lanes appear as separate source boxes; local splices no longer add gaps to unrelated continuous rows. Incorrect exclusions can be restored to a continuous box.
- Lane count changes apply immediately between the end lanes. Manual edits and re-detection remain available without the redundant spacing button.
- A single marker band is accepted for tick annotation. Calibration of other sizes still needs two marks. Close manual ticks use extra label columns instead of being dropped.

### Fixed
- Long picture names overflowing the image menu, summary or tabs.
- Joined boxes on one physical strip collapsing back into a single crop on re-analysis.
- Independent crop bounds being lost when rows of different heights were joined.

### Validation
- Added browser interaction coverage for the above workflows, plus project round trips and no shared movement between sibling boxes.
- On the same 14-picture local fixture: first-step readiness improved from about 12.6 s to 6.9 s; single-picture removal from about 3.4 s to 49 ms. Full analysis now happens after confirmation; these are not total analysis-time measurements.

## [0.8.0] - 2026-10-22

English interface, a one-file offline download, and the project's GitHub home set up like GelFigure's.

**中文摘要**
- **中英双语界面**：右上角 EN / 中文 随时切换，按浏览器语言自动选择，记住你的选择。成图、图注、导出文件始终是英文。
- **单文件离线版**：每个版本在 Releases 里附一个 `BlotFigure-v版本号.html`，下载后双击即可用，不用安装、不用解压、断网也能用。开始页有下载链接。
- **浏览器存储被禁用或已满时照常可用**：偏好只在本页暂存，开始页和第 5 步会提示，关闭前请保存项目。
- **国内厂家 Marker 的名称**：中文界面显示中文品牌名，图注里写英文名（之前会把中文写进英文图注）。
- GitHub 仓库：MIT 许可证、英文 / 中文说明、更新记录、问题反馈模板、自动测试（Chromium / Firefox / WebKit）、引用信息。

### Added
- **English interface.** Every panel, menu, dialog, message and the help are in English and Chinese, switchable at any time with **EN / 中文** in the top bar; the first visit follows the browser's language and the choice is remembered (`?lang=en` / `?lang=zh` also work). Figures, legends and exported files are always English.
- **Single-file offline build.** Every release attaches `BlotFigure-vVERSION.html`: all scripts and styles in one file that runs by double-click, without installation, extraction or a network connection. A ZIP of the source folder is attached too. The start screen links to the download.
- **Works with browser storage blocked or full.** Preferences fall back to memory for the session; a note on the start screen and in step 5 says so (there is no autosaved draft then: save a project before closing).
- **Tests in three engines.** `npm test` runs startup checks (storage blocked / full, `file://`, the single file offline), the engine test pages and an interface run on the demo membranes (steps, names on the figure, pre-flight, PNG / TIFF / SVG / log exports, projects, style files, reset, drafts, labels, arrows, the language switch, and no Chinese left in the English interface) in Chromium, Firefox and WebKit, on every push.
- The help shows the version and links to the source and the issue tracker.
- Project files on GitHub: MIT licence, English README and `README.zh-CN.md`, this changelog, contributing guide, security policy, citation file, issue and pull-request templates, `docs/ladders.md` (every built-in ladder with its catalogue number).

### Changed
- Built-in ladders of Chinese vendors have English names in figure legends and logs (the Chinese brand name shows only in the Chinese interface); custom ladders are grouped under "Custom".
- GitHub Pages is deployed by a workflow that publishes only the app itself.

### Fixed
- Typing immediately after Enter moves to the next lane editor without losing the first characters, including in WebKit.
- English annotation labels take the width they need instead of overlapping the adjacent input.
- Documentation screenshots use the synthetic demo's actual marker positions and sizes.

## [0.7.0] - 2026-10-22

Everything GelFigure 0.6.5 does that a Western blot figure needs.

### Added
- **File menu**: projects (`.blotfig`) carry the SHA-256 of every picture and are checked on opening; an autosaved draft in the browser, offered on the start screen after a reload; style files (lane names, groups, condition rows, protein order, ladder and layout for the next figure of a series); "back to import" (undoable, also after opening a project or a draft); New.
- **Exports**: PNG with resolution (`pHYs`), `sRGB` and a processing summary (`iTXt`); LZW TIFF with resolution; processing log (JSON) with each source's SHA-256, alignment, every row's boxes, exposure, levels and tilt; a **pre-flight check** before export (unnamed rows, saturated exposures, text below 5 pt, thin lines, effective resolution below 300 dpi, wider than a double column, overlapping text) with one-click fixes.
- **Layout**: journal-width presets (85 / 120 / 180 mm) solved for the lane width; the bands' effective resolution with the widest lane that keeps 300 dpi; separate sizes for lane names, protein names and molecular weights; line width; lane numbers; group labels that wrap, shrink or stay on one line and are tiered by their real width so they never overlap; reset layout; a size bar under the text editor (A− / A+ / Default / ↵).
- **Side brackets** beside rows: IP / Input groups across rows, or a stretch of one row such as a (Ub)n smear.
- **Target-band arrows**: a typed (theoretical) size instead of the estimate; dragged up or down onto another band of the row.
- Content Security Policy: the page cannot contact any server. File formats are told by their content, not the extension; 8-bit pictures are flagged.

### Fixed
- Tilted boxes are drawn tilted in the uncropped originals and read along their tilt in the densitometry CSV.
- An unpaired `*` stays a star (`WT*`, `K48R*`); `*italic*` as before.
- Exports name membranes in English ("Membrane 1"); the legend states per-row levels correctly.

## Earlier development (2026-10-19 to 2026-10-22, before version numbers)

- **Five steps in order** (9fcc9f2): marker picture → strips → protein boxes → marker → names and export, one step open at a time; the marker is marked by hand only, predictions appear after two marks; boxes level themselves along their bands and turn by hand; per-row levels; molecular weights and protein names on either side; target-band arrows; "+ add a box" places it where you click.
- **Boxes anywhere, strips by hand, GelFigure lanes, projects** (7ef2971): fast box dragging; boxes not bound by the strips found; strips moved, resized, turned and drawn by hand; first / last lane spreading the lanes between; GelFigure's prestained ladder list with a reference card while marking; project files.
- **Marker as its own step** (1b0ab46) with marking on the white-light picture; boxes kept when the membrane is analysed again.
- **Membranes moved between captures** (b739b89) recognised as one membrane and aligned, as a whole or strip by strip, adjustable by hand.
- **Arranging the figure by mouse** (e9ad13c): row order, lane alignment per strip, one protein across two strips joined into one row.
- **Lanes per box** (b952ab3), **lanes per strip and manual marker bands** (4b0deb5), and the first version (1bc319f, 2026-10-19).
