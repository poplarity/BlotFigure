<div align="center">

# BlotFigure

**把一次 Western blot 实验的原始曝光图和 Marker 图做成可投稿的成图，并可选完成固定框定量分析 —— 在浏览器里运行，离线可用。**

[**下载单文件 HTML（v0.16.1）**](https://github.com/poplarity/BlotFigure/releases/download/v0.16.1/BlotFigure-v0.16.1.html) · [**在线使用**](https://poplarity.github.io/BlotFigure/) · [English](README.md) · [GelFigure（DNA / 蛋白胶工具）](https://github.com/poplarity/GelFigure)

[![CI](https://github.com/poplarity/BlotFigure/actions/workflows/ci.yml/badge.svg)](https://github.com/poplarity/BlotFigure/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)
![免安装](https://img.shields.io/badge/安装-不需要-brightgreen)
![图片不上传](https://img.shields.io/badge/图片-不上传-brightgreen)

</div>

把一次 Western blot 实验里成像仪保存的全部图片一次拖进来：每张膜的短/中/长曝光图，加上一张看得见 Marker 的白光图或复合图。BlotFigure 会按拍摄布局归组，对齐拍摄间隙挪动过的膜，识别切开的膜条与各自倾角，为每个蛋白行挑选不过曝的最佳曝光，排成带分子量刻度、泳道名和条件表的成图。完成第 5 步后，还可进入可选的只读定量工作台，直接从原曝光像素测量条带信号。所有处理都在本机浏览器里完成，**不用安装，图片也不会上传**。

<p align="center">
  <img src="docs/screenshot-zh.png" alt="BlotFigure 桌面界面：左侧为 3 条切开的合成膜条及各自独立曝光，右侧为排版完成的 Western blot 成图" width="900">
</p>

## 五步流程与定量演示

<p align="center">
  <img src="docs/demo.gif" alt="BlotFigure 五步制图与固定框定量工作台流程演示（合成 WB 数据）" width="880">
</p>

<details>
<summary>查看导出的合成 WB 示例图（单列与独立多列排版）</summary>
<p align="center">
  <img src="docs/example-figure.png" alt="合成 WB 导出示例：蛋白名在左、kDa 刻度在右，带时间分组与 EGF 条件行" width="520">
</p>
<p align="center">
  <img src="docs/example-columns.png" alt="合成 WB 双列排版示例：两列独立泳道名与条件表" width="620">
</p>
</details>

## 目录

- [快速开始](#快速开始)
- [五步制图流程](#五步制图流程)
- [核心特性](#核心特性)
- [定量分析工作台（可选）](#定量分析工作台可选)
- [导出格式](#导出格式)
- [图像规范](#图像规范)
- [支持的输入与自动识别](#支持的输入与自动识别)
- [内置蛋白 Marker](#内置蛋白-marker)
- [隐私与本地缓存](#隐私与本地缓存)
- [近期版本](#近期版本)
- [浏览器支持与已知局限](#浏览器支持与已知局限)
- [开发与测试](#开发与测试)
- [支持作者](#支持作者) · [参与贡献](#参与贡献) · [引用](#引用) · [许可证](#许可证)

## 快速开始

面向电脑浏览器鼠标操作，不用安装软件、不用解压压缩包，也不用注册 GitHub。

1. **[下载 BlotFigure-v0.16.1.html](https://github.com/poplarity/BlotFigure/releases/download/v0.16.1/BlotFigure-v0.16.1.html)**（约 1.5 MB），保存到电脑本地。
2. **双击该文件**，在 Chrome、Edge、Firefox 或 Safari 中打开。如果默认用记事本打开，右键文件 → **打开方式** → 选择浏览器。
3. **一次拖入同次实验的全部图片**（各次曝光图 + 白光/复合 Marker 图），按左侧 5 步依次确认，最后点右上角 **导出 PNG**（点旁边的 **▾** 可导出 PPTX、TIFF、SVG、未裁切原图或打开定量工作台）。

> **认准文件名**：请下载 [Releases](https://github.com/poplarity/BlotFigure/releases/latest) 页面 **Assets（附件）** 中的 **`BlotFigure-v0.16.1.html`**。不要单独下载仓库里的 `index.html`，日常使用也不需要下载 `Source code (zip)`。

- **先试用示例**：直接打开 [BlotFigure 在线版](https://poplarity.github.io/BlotFigure/) 并点 **看看示例**，里面内置了一张切成 3 条、含 3 个曝光的合成膜和另一张斜放的合成膜。
- **保存进度**：随时按 `Ctrl+S`（**文件 → 保存项目**）保存 `.blotfig` 项目文件，包含全部原图、裁切框、Marker 刻度和排版设置，换电脑也能打开继续做。
- **图文入门**：见 [docs/getting-started.zh-CN.md](docs/getting-started.zh-CN.md)，或在工具内点 **?** 查看说明。

## 五步制图流程

新实验按顺序走完 1–5 步即可；之后可随时点击顶栏的步骤胶囊（或左侧 **展开 / 收起**）回到任意一步微调，已有修改都会保留。

1. **图片分组与 ★ Marker 参考图** —— 在相册工作区查看自动分好的图片组，点选缩略图可在右侧放大检查；拖动缩略图（支持多选）将同一拍摄布局的曝光图与其白光/复合参考图（★）归入同一组。
2. **检查膜条** —— 在 Marker 参考图上核对蓝框标出的各条膜（可拖动、缩放、旋转、用 `＋` 手动画框或删除）。选择 **连续一排样本** 或 **含中间 Marker 分隔 / 多列剪膜**，并可按需填写参考泳道数。
3. **调整蛋白框** —— 每个蛋白行对应独立的裁切框（`B1、B2……`），各自选定曝光、线性色阶、范围和 0.1° 微调倾角。拖动首尾两条泳道线即可让中间泳道均匀排开；按需可一键 **统一框高**（保持 1:1 源像素不拉伸），或手动补充漏掉的弱条带。
4. **标 Marker（kDa）** —— 从 48 种内置蛋白 Marker 中选好型号（支持按货号搜索与星标置顶），在 Marker 图上点击看得见的条带（自动吸附）。标 1 条即可显示已知刻度；标满 2 条后自动用虚线提示其余条带位置并插值分子量。
5. **成图与导出** —— 直接在右侧成图上点击编辑蛋白名和泳道名（也支持直接粘贴 Excel 多格内容），添加分组线、条件行、目标箭头、行旁括号、局部放大框或可选多列排版，最后导出。

<p align="center">
  <img src="docs/gallery-zh.png" alt="第 1 步相册式图片分组与右侧放大浏览界面" width="880">
</p>

## 核心特性

- **各蛋白区域严格独立，绝不偷偷拼接**：每个蛋白框独立保留曝光、亮度、裁切和倾角。成图上上下拖动只调行序，不会把两行合成一行；左右拖动只对齐当前框的列位置，同膜其他框不动。
- **切膜、斜放与拍摄间移位**：支持整张膜切成多条、斜着拍摄的膜条，以及补底物或拿放后发生移位的曝光图（支持整膜或逐条对齐，也提供手动微调）。
- **中间 Marker 分隔与轻量多列排版**：同一张膜中夹有 1 个或多个 Marker 泳道、或 T 字形半截剪膜时，可在第 2 步自动分列（或在第 3 步对单框拆分）。每列独立管理标题、泳道名、范围和条件行，同时各蛋白曝光保持独立（不做整张论文的多面板大画布）。
- **手动标 Marker，字号统一不偷偷挪字**：因真实实验常见 Marker 缺带、过淡或切边，BlotFigure 刻意不做全自动读数，由你点几下确认更稳。所有区域共用同一字号（`markerPt`）并保持单列短刻度，发生重叠时直接提示调整字号或隐藏次要刻度，不自动错列或悄悄丢字。
- **成图就地编辑与常用词库**：直接点击文字输入（回车跳下一格，粘贴多格文本自动顺延填入）；常用蛋白名和整套通路组合可存进 **常用蛋白词库与整套组合**；支持斜体、上下标、字重、`红色` 标注、条件名左右对齐、目标条带箭头、行旁括号、自由文本框以及可停靠/拖动的 `×2 / ×3 / ×4` 局部放大框。详见 [docs/desktop-editing.zh-CN.md](docs/desktop-editing.zh-CN.md)。
- **排版预设与本地历史**：常用字号、栏宽、DPI 和 Marker 型号可存为默认预设并在新实验自动套用；自定义 Marker 与历史项目缓存在本机浏览器，自定义型号支持 JSON 备份与迁移。

## 定量分析工作台（可选）

点击界面右下角 **定量工作台 →**（或右上角 **导出 ▾ → 定量分析工作台…**）即可进入定量页。所有数值均直接从各行所选原始曝光与可见泳道的像素计算，不读取导出位图或显示亮度，也不会修改前面的成图状态。

<p align="center">
  <img src="docs/quantification-zh.png" alt="BlotFigure 定量分析工作台：展示 Target A 与 Target B 的固定框归一化定量图、实时结果表与分组统计" width="900">
</p>

- **每蛋白固定源像素定量框**：每个蛋白默认使用统一宽高的源像素矩形（不逐道按条带强弱变宽），并配对同规则的局部背景条（蓝框为积分区，橙色虚线为背景）。点 **调整定量框…** 可画框、移动单道或整排、调整背景间隔/条宽，并实时查看各道扣背景信号。
- **统一内参或按列独立内参**：可选全图共用一个内参行，多列排版也支持各列分别选本列内参。默认计算 `目标 / 内参`（不自动把第 1 道设为 `1.0`），选定对照组后才按该组有效均值缩放；内参行原位显示真实扣背景原始信号作为分母。
- **过曝与弱分母透明呈现**：定量框内出现饱和源像素时仍给出测量值并标 `SAT`（定量图以空心标记警示，默认不计入分组均值/SD，需手动勾选才计入）；弱内参（`control_weak`）或弱总蛋白（`total_weak`）直接在表格、悬停提示和导出中标明。越界、重叠或分母非正的泳道保持留空并写明原因，不补零也不错位。
- **克制绘图与可选线性检验**：默认绘制逐道散点；切到 **柱形 + 散点** 时先按单道绘图，只有在你明确确认 **各道为独立样本** 且分组无重叠时才绘制分组均值与 SD（`n > 1`）。多曝光线性检验默认不开启，主动启用时要求至少 3 个真实记录的曝光时长，不凭亮度反推倍数。
- **定量导出**：支持导出 **PNG / SVG** 定量图、含源图溯源与排除原因的 **CSV / JSON**、纯数字 **复制纯数字表格**（可直接粘贴到 Excel / Prism）以及方法段落草稿。

> **科学边界提示**：工具负责记录条带积分、局部背景、饱和与排除依据，**不输出 p 值**，也不能自动证明样本生物学独立、信号处于线性区间或满足期刊发表要求。

## 导出格式

| 格式 | 内容说明 |
|---|---|
| **PNG** | 300 / 600 / 1200 dpi 内存画布直接合成，含 `pHYs` 分辨率、`sRGB` 及 UTF-8 处理摘要（`iTXt`）。 |
| **TIFF（LZW）** | 无损 LZW 压缩，含分辨率与处理摘要；纯灰度成图导 8 位灰度，含红色标注时导 8 位 RGB（原始 WB 像素仍保持灰度处理）。 |
| **PowerPoint（`.pptx`）** | 原生可编辑文字、刻度、线条、箭头、括号与多列版式；每个蛋白图内嵌各自完整处理后的 PNG 并通过 `a:srcRect` 裁切，可在 PowerPoint 中直接恢复或重调裁切。详见 [docs/pptx.md](docs/pptx.md)。 |
| **SVG** | 矢量文字与图形，可在 Illustrator 或 Inkscape 中继续编辑。 |
| **未裁切原图** | 按原始拍摄姿态导出用到的每张曝光图和 Marker 图，并在条带真实位置标出裁切框、成图列号和蛋白名，用于投稿补充材料。 |
| **处理日志（JSON）** | 每张原图的 SHA-256 指纹、对齐变换、各行框位置、所选曝光、色阶、倾角、版式参数与图注记录。 |
| **定量结果包** | 定量图 PNG / SVG、带 ROI 坐标与排除原因的 CSV / JSON、纯数字 TSV 与方法段落草稿。 |
| **图注文字** | 一键复制的图注参考：膜来源、反色、Marker 型号、各行曝光、剪除泳道与符号说明。 |

**版式** 面板实时显示条带本身的 **有效分辨率**（每道原图像素 ÷ 打印宽度），支持 85 / 120 / 180 mm 期刊栏宽预设与导出前检查。

## 图像规范

BlotFigure 参照 Nature、JBC、PLOS 等期刊常见图像要求（参见 Rossner & Yamada, *J Cell Biol* 2004）：

- 仅做 **线性灰度** 调整，默认整图统一调节；单独调过亮度的蛋白行会写入处理日志与图注参考。
- **一行只来自一张曝光**：绝不在同一行拼接不同曝光或不同膜；剪除泳道在对应列留下可见拼接间隙。
- **过曝保护**：只要存在信号足够且未过曝的曝光图，就会优先选用它；工具同时核对内参与目标是否来自同一张膜。
- 未裁切原图、处理日志和 `.blotfig` 项目文件随时可导出供补充材料和审稿复核。

工具用于协助合规与溯源，**遵守投稿期刊规定的责任仍由作者本人承担**。

## 支持的输入与自动识别

| 输入格式 | 说明 |
|---|---|
| **TIFF**（8 / 16 / 32 位灰度或 RGB/调色板） | 推荐格式，化学发光成像仪导出的 16 位原始 TIFF 更易准确判断过曝。支持未压缩、LZW、Deflate、PackBits（大端/小端）；RGB 图（如复合 Marker 图）按灰度处理。 |
| **PNG / JPG / BMP** | 浏览器按 8 位读取（8 位难以准确判断过曝）。在开始页可直接从剪贴板粘贴图片。 |
| **`.blotfig`** | BlotFigure 项目文件，包含全部原图与编辑设置。 |

| 自动识别步骤 | 做法 |
|---|---|
| 曝光图与 Marker 图 | 先看文件名（`Chemi`、`ECL`、`_30s`、`Marker`、`White`、`白光`、`Merge` 等），再看图像特征（暗托盘上大片亮膜 vs 背景上的条带）。 |
| 归组与移位对齐 | 曝光图按图像相关性归组，Marker 图按膜轮廓归组；白光图经平移旋转后匹配则自动对齐到同一基准（纯曝光图绝不跨膜自动合并）。 |
| 膜条与蛋白行 | 在确认的 Marker 图上分割膜条，每个蛋白生成一行（如 p-ERK1/2 双带合并为一行），按条带自动摆正，并逐行评分挑选无过曝、信号清晰的最佳曝光。 |
| 泳道与对比度 | 结合膜泳道间距与框内像素确定泳道（保留空道）；每张图整体做线性对比度，使背景保持干净浅灰。 |

## 内置蛋白 Marker

内置 **48 种蛋白 Marker**（`kDa`，表观分子量），条带大小与货号经厂商官网核实并与 GelFigure 共用列表：Bio-Rad Precision Plus（Dual Color、All Blue、Kaleidoscope、Dual Xtra、Unstained / Stain-Free）、Thermo / Invitrogen（PageRuler、PageRuler Plus、Pierce 26610、Spectra、Novex Sharp、SeeBlue Plus2、MagicMark XP）、NEB、Takara、Abcam、GenScript、Amersham、LI-COR、翌圣、雅酶、碧云天、全式金、索莱宝、生工、天根、诺唯赞。

完整货号列表见 [docs/ladders.md](docs/ladders.md)。预染条带分子量会随胶浓度和缓冲液体系偏移，图注中会标注 *apparent molecular weights*。其他型号可在第 4 步手填或导入 TXT / CSV / JSON 建立自定义 Marker。

## 隐私与本地缓存

BlotFigure 是纯静态网页，无后端服务器，不会自动发起任何外联请求。

- 页面[内容安全策略（CSP）](index.html)只允许访问自身资源和一个显式配置的文字反馈接口（FormSubmit），**仅在**你主动提交反馈时发送所填文字、可选回复邮箱和版本号，绝不附带原图或项目。
- 赞助页和 GitHub Star 链接仅在点击后打开。
- 偏好设置、自定义 Marker、常用蛋白词库、排版预设与历史项目都保存在当前浏览器的本地存储 / IndexedDB 中，不会写入下载的 HTML 文件。

## 近期版本

当前版本：**v0.16.1**。

- **v0.16.1**：修复第 2 步手动新建膜条（`＋`）的分隔/删除持久化与分隔栏首击响应，修复部分泳道分组线时定量图崩溃并统一友好列名与弱分母警示，多列 `B#`/`⋯` 移出条带区零遮挡，优化 `1280×800` 窄窗浮窗适配。
- **v0.16.0**：新增第 2 步多 Marker / 半截剪膜自动分列、按需统一框高、常用蛋白词库与整套组合、定量按列独立内参、可停靠/拖动局部放大框、内存画布直接合成 PNG/TIFF（修复 Safari 空白条带与 Firefox 大图卡死）及 48 种核实蛋白 Marker。
- **v0.15.0**：推出基于当前成图的定量分析工作台，默认采用每蛋白固定源像素定量框编辑器与独立样本绘图规则。

完整更新见 [CHANGELOG.md](CHANGELOG.md) 与 [GitHub Releases](https://github.com/poplarity/BlotFigure/releases)（上一正式版保留在分支 [`release/0.16.0`](https://github.com/poplarity/BlotFigure/tree/release/0.16.0)）。

## 浏览器支持与已知局限

- **浏览器**：Windows、macOS、Linux 上较新的 Chrome、Edge、Firefox 及 Safari 16.4+，需使用鼠标（已适配 `1280×800` 笔记本窄屏，**暂不做手机或平板布局**）。每次提交均在 Chromium、Firefox、WebKit 三内核自动回归测试。直接双击打开离线 HTML（`file://`）时部分浏览器会禁用 IndexedDB，如需历史项目请用在线版或主动 **保存项目**。
- **文件格式**：Bio-Rad `.scn` / `.1sc` 等专有成像仪格式需先导出为 TIFF；不支持 BigTIFF，浏览器会将 16 位 PNG 按 8 位读取。
- **识别边界**：遇到特殊膜图自动识别偏差时，可在画布上直接拖动蓝框、蛋白框或泳道线修正；欢迎在 [Issues](https://github.com/poplarity/BlotFigure/issues/new/choose) 附上可公开分享的示例图帮助改进。
- **页面无样式？** 按 `Ctrl+Shift+R`（macOS 为 `Cmd+Shift+R`）强制刷新，并确认源码版中 `css/` 与 `js/` 位于 `index.html` 同目录；日常使用建议直接下载 [Releases](https://github.com/poplarity/BlotFigure/releases/latest) 中的单文件 HTML。

## 开发与测试

纯 HTML、CSS 与普通 `<script>` 加载的 JavaScript，零运行依赖且兼容 `file://`。完整模块结构见 [英文 README 的 Development 部分](README.md#development)。

```bash
npm ci
npx playwright install chromium firefox webkit
npm test                         # 三内核全量回归
npm test -- --browser=chromium   # 单内核快速测试
npm run build                    # 打包单文件 dist/BlotFigure.html
```

开发规范与发版门禁见 [AGENTS.md](AGENTS.md)，调试 URL 参数与历史测试页说明见 [DEVELOP.md](DEVELOP.md)。

## 支持作者

BlotFigure 以 MIT 协议完全免费开源。如果它帮你省下了做 Western blot 图的时间：

- 欢迎给仓库点一个 **GitHub Star**，让更多科研同行发现它。
- 自愿赞助：可在工具内点击顶栏 **反馈** 扫码通过支付宝支持作者，海外用户也可访问 [支持页面](https://figures.biocite.org/#support)。

## 参与贡献

欢迎提交 Bug 反馈、可公开分享的膜图样本、带厂商货号出处的蛋白 Marker 型号、翻译改进和代码 PR，详见 [CONTRIBUTING.md](CONTRIBUTING.md)。

## 引用

如果 BlotFigure 对你的论文有帮助，欢迎按 [CITATION.cff](CITATION.cff) 引用，或点击 GitHub 页面右侧的 **Cite this repository**。

## 致谢

BlotFigure 由 [poplarity](https://github.com/poplarity) 设计与维护，是 [GelFigure](https://github.com/poplarity/GelFigure) 的姊妹项目，共用其 TIFF 解码、导出管线与核实 Marker 列表。开发使用的 API 额度由 **Zhao Bowen**（[@zhober](https://github.com/zhober)）提供。

## 许可证

[MIT](LICENSE)
