<div align="center">

# BlotFigure

**Turn raw Western blot exposures and marker photos into publication-ready figures — and optional fixed-ROI quantification — in your browser, offline.**

[**Download single HTML (v0.16.1)**](https://github.com/poplarity/BlotFigure/releases/download/v0.16.1/BlotFigure-v0.16.1.html) · [**Use online**](https://poplarity.github.io/BlotFigure/) · [中文说明](README.zh-CN.md) · [GelFigure (DNA & SDS-PAGE)](https://github.com/poplarity/GelFigure)

[![CI](https://github.com/poplarity/BlotFigure/actions/workflows/ci.yml/badge.svg)](https://github.com/poplarity/BlotFigure/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)
![No install](https://img.shields.io/badge/install-none-brightgreen)
![Images stay local](https://img.shields.io/badge/images-never%20uploaded-brightgreen)

</div>

Drop in every picture your imager saved for one Western blot experiment: short, medium and long exposures of each membrane plus a white-light or merged marker photo. BlotFigure groups pictures by capture layout, aligns membranes that shifted between shots, finds cut strips and their tilt, picks an unsaturated exposure per protein row, and lays everything out into a clean figure with manual kDa ticks, lane names and conditions. After step 5, an optional read-only quantification workbench measures band volumes directly from the selected raw exposures. Everything runs inside your browser — **nothing is installed and no blot image is uploaded**.

<p align="center">
  <img src="docs/screenshot-en.png" alt="BlotFigure desktop interface showing three cut synthetic strips with independent exposures on the left and the assembled Western blot figure on the right" width="900">
</p>

## Workflow preview

<p align="center">
  <img src="docs/demo.gif" alt="BlotFigure five-step workflow plus optional fixed-ROI quantification workbench on synthetic Western blot membranes" width="880">
</p>

<details>
<summary>Example exported figures (synthetic WB data — single-column &amp; two-column layouts)</summary>
<p align="center">
  <img src="docs/example-figure.png" alt="Synthetic Western blot example: protein names on the left, kDa ticks on the right, time-course groups and EGF condition row" width="520">
</p>
<p align="center">
  <img src="docs/example-columns.png" alt="Synthetic Western blot example with two independent columns and separate condition labels" width="620">
</p>
</details>

## Contents

- [Quick start](#quick-start)
- [The five-step workflow](#the-five-step-workflow)
- [Key capabilities](#key-capabilities)
- [Quantification workbench (optional)](#quantification-workbench-optional)
- [Exports](#exports)
- [Image integrity](#image-integrity)
- [Supported input and automatic detection](#supported-input-and-automatic-detection)
- [Built-in protein ladders](#built-in-protein-ladders)
- [Privacy and offline storage](#privacy-and-offline-storage)
- [Recent versions](#recent-versions)
- [Browser support and known limitations](#browser-support-and-known-limitations)
- [Development](#development)
- [Support](#support) · [Contributing](#contributing) · [Citing](#citing) · [License](#license)

## Quick start

Desktop browsers only (mouse workflow). No installation, extraction or GitHub account is needed.

1. **[Download BlotFigure-v0.16.1.html](https://github.com/poplarity/BlotFigure/releases/download/v0.16.1/BlotFigure-v0.16.1.html)** (about 1.5 MB) and save it to your computer.
2. **Double-click the file** to open it in Chrome, Edge, Firefox or Safari. If a text editor opens instead, right-click → **Open with** → your browser.
3. **Drop in all pictures of one experiment** — exposures plus a white-light / merged marker photo — follow the 5 steps on the left, and click **Export PNG** (or **▾** for PPTX, TIFF, SVG, uncropped originals and quantification).

> **Download the right asset:** choose **`BlotFigure-v0.16.1.html`** from [Releases](https://github.com/poplarity/BlotFigure/releases/latest) (expand **Assets**). Do not download `index.html` by itself or `Source code (zip)` unless you are developing the code.

- **Try it immediately:** open [BlotFigure online](https://poplarity.github.io/BlotFigure/) and click **Try the example** to walk through a synthetic 3-strip cut membrane with 3 exposures plus a tilted second membrane.
- **Keep your work:** press `Ctrl+S` (**File → Save project**) to save a `.blotfig` file containing all source pictures, boxes, markers and settings.
- **Step-by-step guide:** see [docs/getting-started.md](docs/getting-started.md) or press **?** inside the app.

## The five-step workflow

Walk through steps 1–5 once for a new experiment; afterwards click any step capsule in the top bar (or **Expand / Collapse** in the left panel) to jump back without losing edits.

1. **Image groups & ★ marker reference** — review grouped thumbnails in the photo workspace and inspect any picture zoomed on the right. Drag thumbnails between groups (multi-select supported) so exposures sharing one physical capture layout sit with their white-light or merged ★ reference.
2. **Strips** — check the blue strip frames found on the marker photo (move, resize, rotate, draw with `+` or delete). Choose **Continuous sample row** or **Internal Marker splits & columns** (for membranes with one or more internal marker lanes or half-cut strips), and optionally enter an expected lane count as a reference.
3. **Protein boxes** — one independent crop box (`B1, B2, …`) per protein row, with its own exposure, linear levels, crop and fine tilt (`0.1°`). Drag the two end lane lines onto the outer lanes to space the rest evenly, optionally apply **Uniform height** (1:1 non-stretched pixels), or add a box for a faint/missed band.
4. **Marker (kDa)** — pick your ladder from 48 built-in protein ladders (searchable by catalogue number with starred favourites) and click the visible bands on the marker photo. One mark draws its known tick; two or more marks interpolate and show dashed hints for the remaining bands.
5. **Figure & export** — click names directly on the figure to edit (or paste multi-column Excel rows), add group lines, condition rows, arrows, brackets, zoom insets or optional layout columns, and export.

<p align="center">
  <img src="docs/gallery-en.png" alt="Step 1 photo workspace: grouped captures in the centre and a zoomable inspection pane on the right" width="880">
</p>

## Key capabilities

- **Independent protein regions, never silently merged**: each box keeps its own exposure, contrast, crop and rotation. Dragging rows vertically only reorders them; dragging horizontally shifts only that box's column alignment. Separate exposures are never spliced into one row.
- **Cut, tilted and shifted membranes**: handles membranes cut into horizontal strips, tilted captures, and strips that moved between exposures (whole-membrane or per-strip registration, plus manual alignment when needed).
- **Internal Marker splits & lightweight columns**: strips with one or more internal marker lanes can be split in step 2 (or per box in step 3) and routed automatically into independent layout columns. Each column has its own title, lane names, range and conditions while keeping every box's exposure independent.
- **Honest manual Marker display**: BlotFigure deliberately skips automatic marker reading because faint, missing or cut ladder bands make wrong guesses harder to repair than clicking a few bands by hand. All marker labels share one global font size (`markerPt`) in a single column; overlaps are flagged directly instead of silently hiding or shifting numbers.
- **Direct figure editing & templates**: click any lane or protein name to type (`Enter` advances; paste Excel rows directly), store frequently used protein names and pathway sets in **Saved protein names & panels**, format inline italic / super- / subscript / weight / **Red** colour, place condition titles left or right, add target-band arrows, side brackets, free text boxes and dockable/draggable `×2 / ×3 / ×4` zoom insets. See [docs/desktop-editing.md](docs/desktop-editing.md).
- **Reusable presets & local history**: save typography, layout, DPI and favourite marker models as presets (auto-applied to new experiments if desired), cache custom ladders locally with JSON backup/import, and reopen recent experiments from the browser's local library.

## Quantification workbench (optional)

After step 5, click **Quantify →** (or **Export ▾ → Quantification workspace…**) to open the read-only quantification view. It always reads the **source pixels** of the current figure's selected exposures and visible lanes — never the rendered figure bitmap or display contrast — and never alters your 5-step figure.

<p align="center">
  <img src="docs/quantification-en.png" alt="BlotFigure quantification workbench showing fixed-ROI normalized plots for Target A and Target B alongside the live results table and group summary" width="900">
</p>

- **Fixed source-pixel ROI templates**: each protein uses one shared width × height rectangle across all lanes plus matched local background strips (blue = integration window, orange dashed = local background). Open **Adjust quantification ROIs…** to draw, move one lane or all lanes together, adjust background gap/width or review every lane live.
- **Loading control & reference scaling**: select one loading control across the figure — or one per layout column in multi-column figures. The default output is `Target / Control` (never silently setting lane 1 to `1.0`); optionally divide by a chosen reference group's valid mean. Control cells display their actual background-subtracted source signals as denominators.
- **Transparent handling of saturated and weak bands**: saturated pixels inside an ROI are flagged `SAT` (shown with hollow markers on plots and excluded from group mean/SD by default unless explicitly opted in); weak denominators (`control_weak` / `total_weak`) are surfaced directly in tables, tooltips and exports. Out-of-bounds, overlapping or non-positive denominator lanes stay blank with explicit reasons instead of zero-filling or shifting lanes.
- **Honest plotting & optional QC**: individual lane points are shown by default. Switching to **Bars + points** plots individual lanes until you explicitly confirm **Independent samples** and non-overlapping groups (only then computing group mean ± SD for `n > 1`). Optional exposure-linearity checks require at least three distinct recorded exposure times rather than intensity-inferred factors.
- **Exports**: download publication-ready plot **PNG / SVG**, **CSV / JSON** tables with full source provenance and exclusions, pure-numeric **Copy numbers** (TSV for Excel/Prism), and a draft **Methods paragraph**.

> **Scientific boundary:** BlotFigure records raw volumes, local background, saturation and exclusions; it does **not** compute p-values, establish biological independence or guarantee signal linearity/publication suitability.

## Exports

| Export | What you get |
|---|---|
| **PNG** | 300 / 600 / 1200 dpi direct-canvas render with `pHYs`, `sRGB` and an embedded UTF-8 processing summary (`iTXt`). |
| **TIFF (LZW)** | Lossless LZW with resolution tags and processing summary — 8-bit grayscale for monochrome figures, 8-bit RGB when red annotations are present (source WB pixels remain grayscale). |
| **PowerPoint (`.pptx`)** | Native editable text, ticks, lines, arrows, brackets and multi-column layouts; each protein picture embeds its own full processed PNG with a native `a:srcRect` crop for recropping in PowerPoint. See [docs/pptx.md](docs/pptx.md). |
| **SVG** | Vector text and graphics ready for Illustrator or Inkscape. |
| **Uncropped originals** | Every exposure and marker photo actually used, unrotated and unaligned, with each protein box, figure lane number and protein name drawn where the bands physically sit — ready for journal supplements. |
| **Processing log (JSON)** | Source SHA-256 hashes, registration transforms, every row's box geometry, exposure, levels, tilt, layout parameters and legend notes. |
| **Quantification bundle** | Plot PNG / SVG, CSV / JSON data with ROI coordinates and exclusions, TSV clipboard copy and draft methods text. |
| **Legend text** | Copyable summary of membranes, inversion, ladder, per-row exposures, cut lanes and symbols. |

The **Layout** panel calculates the **effective resolution** of the bands themselves (source pixels per lane ÷ printed lane width), with 85 / 120 / 180 mm journal column presets and a pre-flight check before export.

## Image integrity

BlotFigure follows common journal guidelines (Nature, JBC, PLOS; Rossner & Yamada, *J Cell Biol* 2004):

- **Linear grayscale processing** only, whole-picture by default; any per-row level adjustment is recorded in the processing log and legend notes.
- **One source exposure per row**: exposures or membranes are never spliced within a row. Cut lanes leave a visible splice gap across the column.
- **Saturation protection**: unsaturated exposures with usable signal are prioritised over saturated captures; loading-control membrane provenance is tracked.
- Uncropped originals, processing logs and `.blotfig` projects stay one click away for peer review and supplementary material.

BlotFigure helps document every adjustment, but **you remain responsible for following your journal's policy**.

## Supported input and automatic detection

| Format | Notes |
|---|---|
| **TIFF** (8 / 16 / 32-bit grayscale or RGB/palette) | Recommended — raw 16-bit chemiluminescence TIFFs retain saturation headroom. Supports uncompressed, LZW, Deflate and PackBits (little- and big-endian). RGB captures (e.g. merged marker photos) are processed as grayscale. |
| **PNG / JPG / BMP** | Read as 8-bit by browsers (saturation is harder to judge in 8 bits). Paste images from clipboard on the start screen. |
| **`.blotfig`** | BlotFigure project file containing all images and settings. |

| Automatic stage | How it works |
|---|---|
| Exposure vs marker photo | Checks filenames (`Chemi`, `ECL`, `_30s`, `Marker`, `White`, `Merge`…) first, then image structure (bright membrane on a dark tray vs bands on background). |
| Grouping & registration | Groups exposures by image correlation and marker photos by membrane outline; matches shifted/rotated white-light captures as one membrane (exposures alone are never auto-merged across membranes). |
| Strips & protein rows | Segments strips on the confirmed marker photo, creates one row per protein (keeping doublets such as p-ERK1/2 together), levels each box along its bands and scores exposures per row without requiring exposure-time filenames. |
| Lanes & contrast | Reads per-box lanes from membrane pitch and local pixels (preserving empty lanes); sets linear contrast per picture so background stays clean light grey. |

## Built-in protein ladders

**48 built-in protein ladders** (`kDa`, apparent molecular weights), sharing verified band sizes and catalogue numbers with GelFigure: Bio-Rad Precision Plus (Dual Color, All Blue, Kaleidoscope, Dual Xtra, Unstained / Stain-Free), Thermo / Invitrogen (PageRuler, PageRuler Plus, Pierce 26610, Spectra, Novex Sharp, SeeBlue Plus2, MagicMark XP), NEB, Takara, Abcam, GenScript, Amersham, LI-COR, Yeasen, Epizyme, Beyotime, TransGen, Solarbio, Sangon, Tiangen and Vazyme.

Full catalogue table: [docs/ladders.md](docs/ladders.md). Prestained sizes shift with gel percentage and buffer system; legends report *apparent molecular weights*. Custom ladders can be entered or imported (TXT / CSV / JSON) in step 4.

## Privacy and offline storage

BlotFigure is a static web page with no backend and zero automatic external requests.

- The [Content Security Policy](index.html) allows only app files and one explicit text-feedback endpoint (FormSubmit), contacted **only** when you submit feedback (text, optional reply email and app version — never images or projects).
- Support and GitHub Star links open only on click.
- Preferences, custom ladders, saved protein panels, presets and recent projects stay in your browser's local storage/IndexedDB and are never embedded into the downloaded HTML file.

## Recent versions

Current release: **v0.16.1**.

- **v0.16.1**: fixed Step 2 manual strip (`+`) divider/delete persistence and split-bar clicks, fixed partial-group quantification plot crash with friendly column labels and surfaced weak-denominator flags, moved multi-column `B#`/`⋯` badges clear of blot bands, and polished narrow-desktop (`1280×800`) popovers.
- **v0.16.0**: visual Step 2 multi-Marker / half-cut strip splitting and auto-column routing, opt-in uniform crop height, saved protein-name & panel library, per-column loading controls in quantification, dockable/draggable zoom insets, direct-canvas PNG/TIFF exports (fixing Safari blank bands and Firefox large-image stalls) and 48 verified protein ladders.
- **v0.15.0**: current-figure quantification workbench with per-protein fixed source-pixel ROI templates, live ROI editor and independent-sample plot rules.

Full history: [CHANGELOG.md](CHANGELOG.md) · [GitHub Releases](https://github.com/poplarity/BlotFigure/releases) (previous release branch kept at [`release/0.16.0`](https://github.com/poplarity/BlotFigure/tree/release/0.16.0)).

## Browser support and known limitations

- **Browsers**: current Chrome, Edge, Firefox and Safari 16.4+ on Windows, macOS and Linux with a mouse (tested down to `1280×800` laptops; **no phone or tablet layout**). Automated tests run in Chromium, Firefox and WebKit on every commit. Opening the downloaded HTML directly from disk (`file://`) may disable IndexedDB in some browsers — use **Save project** or the online URL if you need local project history.
- **File formats**: proprietary formats (e.g. Bio-Rad `.scn` / `.1sc`) must be exported to TIFF first. BigTIFF is not supported, and 16-bit PNGs are decoded as 8-bit by browsers.
- **Detection edge cases**: if automatic strip or lane detection misses on your blot, every box and lane line can be adjusted directly, and shareable failure cases are welcome via [Issues](https://github.com/poplarity/BlotFigure/issues/new/choose).
- **Unstyled page?** Reload with `Ctrl+Shift+R` (`Cmd+Shift+R` on macOS) and keep `css/` and `js/` next to `index.html`, or download the single-file HTML from [Releases](https://github.com/poplarity/BlotFigure/releases/latest).

## Development

Plain HTML, CSS and IIFE JavaScript loaded via `<script>` tags — zero runtime dependencies and `file://` compatible.

```text
index.html            page shell and CSP
css/style.css         desktop styles
js/storage.js         preference storage with in-memory fallback
js/i18n.js            bilingual UI strings (L('中文', 'English'))
js/tiff.js            8/16/32-bit TIFF decoder      js/engine.js          shared image helpers
js/wbladders.js       48 protein ladders & custom   js/wbengine.js        blot analysis, strips, lanes, registration
js/wbdemo.js          synthetic WB membranes        js/wbapp.js           state, undo, projects, checks, quant engine
js/wblibrary.js       local project history/presets js/name-text.js       formatted lane/protein name runs
js/figure-text.js     text measurement & wrapping   js/wbnotes.js         arrows, brackets, boxes, free text state
js/wbnote-render.js   annotation SVG rendering      js/wbrender.js        WB figure layout (SVG)
js/export.js          PNG / TIFF / SVG / logs       js/pptx.js            native DrawingML PPTX exporter
js/wbview.js          membrane & box canvas         js/wbquantplot.js     quantification plot renderer
js/wbquantroi.js      fixed source-pixel ROI editor js/wbui.js            5-step panel, figure & quant UI
js/wbextras.js        gallery, library, marker UI   js/wbformat.js        formatting & condition controls
js/wbproteins.js      saved protein names & panels  js/wbnote-ui.js       annotation popovers & drag tools
js/support-config.js  feedback & support links      js/feedback.js        in-app text feedback
js/export-support.js  post-export support dialog    js/releases.js        embedded bilingual highlights
js/updates.js         version notice & release log
scripts/              single-file bundle build, screenshots, update checks, release notes
tests/                Playwright suite across Chromium, Firefox and WebKit
```

```bash
npm ci
npx playwright install chromium firefox webkit
npm test                         # all three browser engines
npm test -- --browser=chromium   # quick local run
npm run build                    # builds dist/BlotFigure.html
```

See [AGENTS.md](AGENTS.md) for engineering invariants and release gates, and [DEVELOP.md](DEVELOP.md) for debugging URL parameters and test pages.

## Support

BlotFigure is free and open source under the MIT licence. If it saves you time preparing Western blot figures:

- Star the repository on GitHub so more researchers can find it.
- Optional voluntary support: [Support GelFigure & BlotFigure](https://figures.biocite.org/#support) (or open **Feedback** inside the app).

## Contributing

Bug reports, shareable blot images that break detection, manufacturer-verified protein ladders, translations and pull requests are welcome. See [CONTRIBUTING.md](CONTRIBUTING.md).

## Citing

If BlotFigure helped with a publication, please cite it using [CITATION.cff](CITATION.cff) or GitHub's **Cite this repository** button.

## Acknowledgements

BlotFigure is designed and maintained by [poplarity](https://github.com/poplarity). It is the sibling project of [GelFigure](https://github.com/poplarity/GelFigure), sharing its TIFF decoder, export pipeline and verified ladder table. Development is supported by API credits provided by **Zhao Bowen** ([@zhober](https://github.com/zhober)).

## License

[MIT](LICENSE)
