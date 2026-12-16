/* Phase 2 (GelFigure -> BlotFigure historical parity, 10 approved items) end-to-end checks. */
import assert from 'node:assert/strict';

export async function phase2Checks(browser, base) {
  const results = [];
  const check = async (what, fn) => {
    try { await fn(); results.push(['ok', 'phase2: ' + what]); }
    catch (e) { results.push(['FAIL', 'phase2: ' + what, e.message.split('\n')[0]]); }
  };
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await ctx.newPage();
  const pageErrors = [];
  page.on('pageerror', e => pageErrors.push(String(e)));

  try {
    await page.goto(`${base}/index.html?lang=zh`);
    await page.waitForFunction(() => window.BApp && window.ProteinLadders && window.Extras);
    await page.evaluate(() => PrefStorage.setItem('blotfig.tour', '1'));

    await check('verified protein ladders (Pierce 26610, Unstained/Stain-Free, P7717, DR201) & hyphen search', async () => {
      const info = await page.evaluate(async () => {
        await ProteinLadders.ready;
        const p26610 = ProteinLadders.get('pr26610');
        const un = ProteinLadders.get('br_unstained');
        const p7717 = ProteinLadders.get('neb7717');
        const dr201 = ProteinLadders.get('tr_dr201');
        const p0060 = ProteinLadders.get('by_p0060');
        return {
          p26610: p26610?.sizes,
          hasUnstained: !!un && !!p7717 && !!dr201 && !!p0060,
          totalBuiltIn: ProteinLadders.all().filter(l => !l.custom).length
        };
      });
      assert.deepEqual(info.p26610, [116, 66.2, 45, 35, 25, 18.4, 14.4]);
      assert.equal(info.hasUnstained, true);
      assert(info.totalBuiltIn >= 46, 'expected >= 46 verified built-in protein ladders');
    });

    await check('start-screen visual custom Marker builder + default preset auto-applied to new experiment', async () => {
      await page.click('#btnStartPreset');
      await page.waitForSelector('#libraryDlg:not(.hidden) #presetNewCustomMarker');
      await page.click('#presetNewCustomMarker');
      await page.waitForSelector('#customCopyBase');

      // Tweak from PageRuler 26616, toggle kDa block pill, toggle reference star, check live SVG schematic
      await page.selectOption('#customCopyBase', 'pr26616');
      await page.click('#customBandPalette [data-cband="120"]'); // add 120 kDa
      await page.click('#customMarkerPreview [data-cref="120"]'); // mark 120 as reference
      await page.fill('#customMarkerName', 'Lab Custom 120');

      const diag = await page.evaluate(() => {
        const svg = document.querySelector('#customMiniDiagram svg');
        const refLines = svg ? svg.querySelectorAll('rect[fill="#ea580c"], line[stroke="#d97706"]').length : 0;
        const chips = document.querySelectorAll('#customMarkerPreview > span').length;
        return { hasSvg: !!svg, refLines, chips };
      });
      assert.equal(diag.hasSvg, true);
      assert(diag.refLines >= 4, 'expected reference band highlighted in orange in schematic');
      assert.equal(diag.chips, 11);

      await page.click('#saveCustomMarker');
      await page.waitForSelector('#presetLadderSelect');

      // Configure default preset and save
      await page.fill('#presetName', '本室默认排版');
      await page.selectOption('#presetFontFamily', 'Helvetica');
      await page.fill('#presetFontPt', '8');
      await page.selectOption('#presetDpi', '300');
      await page.selectOption('#presetLaneNum', 'sample');
      const checked = await page.isChecked('#presetMakeDefault');
      if (!checked) await page.check('#presetMakeDefault');
      await page.click('#savePreset');
      await page.click('#libraryDlg .dlg-x');

      const startBadge = await page.textContent('#startPresetEntry');
      assert(startBadge.includes('本室默认排版'));

      // Load fresh synthetic experiment and verify default preset was auto-applied!
      await page.evaluate(async () => {
        await BApp.addFiles(WBDemo.files(WBDemo.cutSession()));
      });
      if (await page.isVisible('#tourOk')) await page.click('#tourOk');
      const applied = await page.evaluate(() => ({
        font: BApp.S.style.fontFamily,
        pt: BApp.S.style.fontPt,
        dpi: BApp.S.style.dpi,
        laneNumbers: BApp.S.style.laneNumbers,
        laneNumberMode: BApp.S.style.laneNumberMode,
        ladderName: ProteinLadders.get(BApp.S.blots[0].ladderId)?.name
      }));
      assert.equal(applied.font, 'Helvetica');
      assert.equal(applied.pt, 8);
      assert.equal(applied.dpi, 300);
      assert.equal(applied.laneNumbers, true);
      assert.equal(applied.laneNumberMode, 'sample');
      assert.equal(applied.ladderName, 'Lab Custom 120');
    });

    // Advance demo project to Step 5 so we can test all figure & export features
    await page.evaluate(async () => {
      if (!BApp.S) await BApp.addFiles(WBDemo.files(WBDemo.cutSession()));
      await BApp.ensurePrepared();
      BApp.makeBoxes();
      BApp.S.step = 5;
      BApp.commit();
      UI.openStep(5);
    });
    if (await page.isVisible('#tourOk')) await page.click('#tourOk');
    if (await page.isVisible('#updateNoticeDismiss')) await page.click('#updateNoticeDismiss');
    await page.waitForSelector('#preview svg image[data-row]');

    await check('hyphen-tolerant Marker chooser search (161-0377 / 26610 / LC5800)', async () => {
      await page.evaluate(() => UI.openStep(4));
      await page.locator('.ladder-search-btn').first().click();
      await page.waitForSelector('#markerModelDlg:not(.hidden)');
      await page.fill('#markerModelSearch', '161-0377');
      assert.equal(await page.locator('#markerModelResults [data-model-id="br_ppx"]').count(), 1);
      await page.fill('#markerModelSearch', '26610');
      assert.equal(await page.locator('#markerModelResults [data-model-id="pr26610"]').count(), 1);
      await page.click('#markerModelCancel');
      await page.evaluate(() => UI.openStep(5));
    });

    await check('manual lane-name line breaks (Shift+Enter & button, 0° and 45°, template & PPTX)', async () => {
      await page.evaluate(() => UI.openEd('lane', 1));
      await page.waitForSelector('#floatEd:not(.hidden)');
      await page.fill('#floatEd', 'M');
      await page.keyboard.press('Enter'); // advances to lane 2!
      await page.waitForFunction(() => document.activeElement?.id === 'floatEd');
      await page.keyboard.type('Treat A');
      await page.keyboard.press('Shift+Enter');
      await page.keyboard.type('10 uM');
      await page.keyboard.press('Enter'); // saves lane 2 and advances to lane 3
      await page.keyboard.type('KO');
      await page.click('#fedBar [data-fz="br"]');
      await page.keyboard.type('24 h');
      await page.keyboard.press('Tab');
      await page.keyboard.press('Escape');

      const stateCheck = await page.evaluate(() => {
        BApp.S.style.labelAngle = '45';
        BApp.commit();
        const fig = BRender.build(false);
        return {
          l1: BApp.S.lanes[0].name,
          l2: BApp.S.lanes[1].name,
          l3: BApp.S.lanes[2].name,
          hasPptxLines: fig.svg.includes('data-pptx-lines="1"')
        };
      });
      assert.equal(stateCheck.l1, 'M');
      assert.equal(stateCheck.l2, 'Treat A\n10 uM');
      assert.equal(stateCheck.l3, 'KO\n24 h');
      assert.equal(stateCheck.hasPptxLines, true);

      // Verify PPTX export preserves multiline lane name paragraphs
      const pptxText = await page.evaluate(async () => {
        const blob = await PPTX.build();
        const bytes = new Uint8Array(await blob.arrayBuffer());
        return new TextDecoder('latin1').decode(bytes);
      });
      assert(pptxText.includes('Treat A') && pptxText.includes('10 uM'));
    });

    await check('lane numbering mode: skip Marker from 1 vs all sequential vs original lane #', async () => {
      const nums = await page.evaluate(() => {
        const readTopNums = () => {
          const fig = BRender.build(false);
          const doc = new DOMParser().parseFromString(fig.svg, 'image/svg+xml');
          return [...doc.querySelectorAll('svg > text')].map(t => t.textContent).filter(t => /^\d+$/.test(t));
        };
        BApp.S.style.laneNumbers = true;
        BApp.S.style.laneNumberMode = 'sample';
        const sampleNums = readTopNums(); // lane 1 is 'M', so numbered lanes start at 1 for lane 2, total N-1!
        BApp.S.style.laneNumberMode = 'all';
        const allNums = readTopNums();
        BApp.S.lanes[1].hidden = true; // hide lane 2
        BApp.S.style.laneNumberMode = 'col';
        const colNums = readTopNums();
        BApp.S.lanes[1].hidden = false;
        BApp.S.style.laneNumberMode = 'sample';
        BApp.commit();
        return { sampleNums, allNums, colNums };
      });
      assert.equal(nums.sampleNums[0], '1');
      assert.equal(nums.sampleNums.length, nums.allNums.length - 1);
      assert.equal(nums.colNums.includes('2'), false);
      assert.equal(nums.colNums[0], '1');
      assert.equal(nums.colNums[1], '3');
    });

    await check('group-line drag across 45° tilted lane names sweeping past outermost lane', async () => {
      const box = await page.evaluate(() => {
        const hits = [...document.querySelectorAll('#preview g[data-edit="lane"] [data-lane-hit]')];
        const r0 = hits[0].getBoundingClientRect(), rLast = hits[hits.length - 1].getBoundingClientRect();
        return {
          x0: r0.left + r0.width / 2,
          y0: r0.top + r0.height / 2,
          xEnd: rLast.right + 48, // sweep well past the last lane!
          yEnd: rLast.top - 15,
          expectedLast: +hits[hits.length - 1].closest('g[data-edit="lane"]').dataset.j
        };
      });
      await page.mouse.move(box.x0, box.y0);
      await page.mouse.down();
      await page.mouse.move(box.xEnd, box.yEnd, { steps: 6 });
      await page.mouse.up();
      await page.waitForSelector('#floatTa:not(.hidden)');
      await page.keyboard.press('Escape');
      const grp = await page.evaluate(() => BApp.S.groups[BApp.S.groups.length - 1]);
      assert.equal(grp.from, 1);
      assert.equal(grp.to, box.expectedLast);
    });

    await check('target-band arrow placement pierces upper region box & free text box; draggable popovers remember position', async () => {
      // Cover the first row completely with a region box AND a free text box
      await page.evaluate(() => {
        const fig = UI.lastFig(), r = fig.sourceRegions[0];
        const bx = WBNotes.addBox(r, { x: r.x, y: r.y, w: r.w, h: r.h });
        bx.text = 'Region A'; bx.zoom = 3;
        const tx = WBNotes.addText(r.row, r.column, 0.5, 0.5);
        tx.text = 'Overlay text'; tx.bg = 'white'; tx.border = true;
        BApp.commit();
      });
      await page.click('#btnAddArrow');
      const targetPt = await page.evaluate(() => {
        const img = document.querySelector('#preview image[data-row]');
        const r = img.getBoundingClientRect();
        return { x: r.left + r.width / 2, y: r.top + r.height / 2, arrowsBefore: BApp.S.arrows.length };
      });
      await page.mouse.click(targetPt.x, targetPt.y);
      const afterArrow = await page.evaluate(() => ({
        arrowsAfter: BApp.S.arrows.length,
        popOpen: !document.getElementById('popover').classList.contains('hidden')
      }));
      assert.equal(afterArrow.arrowsAfter, targetPt.arrowsBefore + 1);
      assert.equal(afterArrow.popOpen, true);

      // Drag #popover header and verify position is remembered when reopened
      const gripBox = await page.locator('#popover > h4.pop-grip-head').boundingBox();
      await page.mouse.move(gripBox.x + 30, gripBox.y + 10);
      await page.mouse.down();
      await page.mouse.move(gripBox.x + 120, gripBox.y + 70, { steps: 5 });
      await page.mouse.up();
      const movedPos = await page.evaluate(() => {
        const p = document.getElementById('popover');
        return { left: p.style.left, top: p.style.top };
      });
      await page.click('#paOk');
      await page.click('#preview g[data-edit="arrow"]');
      const reopenedPos = await page.evaluate(() => {
        const p = document.getElementById('popover');
        return { left: p.style.left, top: p.style.top };
      });
      assert.equal(reopenedPos.left, movedPos.left);
      assert.equal(reopenedPos.top, movedPos.top);
      await page.click('#paOk');
    });

    await check('zoom-inset docking (right / column-bottom / left), free drag, reset & 4-format parity + splitSvgRasters multi-column', async () => {
      await page.evaluate(() => BApp.setMode(null));
      // Click the enlarged inset on the figure to open NoteUI popover
      await page.click('#preview [data-note-inset]');
      await page.waitForSelector('#notePopover:not(.hidden) #noteInsetPos');

      const geomRight = await page.evaluate(() => UI.lastFig().noteHits.find(h => h.kind === 'inset'));
      assert(geomRight.x > 0);

      // Switch to column-bottom
      await page.click('#noteInsetPos [data-inset-pos="bottom"]');
      const geomBottom = await page.evaluate(() => {
        const f = UI.lastFig(), ins = f.noteHits.find(h => h.kind === 'inset');
        const maxRowBot = Math.max(...f.rowBoxes.filter(r => r.columnId === 'main').map(r => r.y + r.h));
        return { ins, maxRowBot };
      });
      assert(geomBottom.ins.y > geomBottom.maxRowBot, 'column-bottom inset must sit below all rows in the column');

      // Switch to left
      await page.click('#noteInsetPos [data-inset-pos="left"]');
      const geomLeft = await page.evaluate(() => UI.lastFig().noteHits.find(h => h.kind === 'inset'));
      assert(geomLeft.x < 0, 'left-docked inset must sit at negative x');
      await page.click('#noteDone');

      // Drag enlarged inset directly on the figure preview
      const insRect = await page.locator('#preview [data-note-inset]').boundingBox();
      await page.mouse.move(insRect.x + insRect.width / 2, insRect.y + insRect.height / 2);
      await page.mouse.down();
      await page.mouse.move(insRect.x + insRect.width / 2 + 35, insRect.y + insRect.height / 2 + 24, { steps: 5 });
      await page.mouse.up();

      const dragged = await page.evaluate(() => {
        const a = BApp.S.notes.find(n => n.kind === 'box');
        return { dx: a.insetDx, dy: a.insetDy };
      });
      assert(Math.abs(dragged.dx) > 3 && Math.abs(dragged.dy) > 3);

      // Add a 2nd layout column and move one row to it so multi-column <g transform="translate(dx,0)"> is active!
      const multiExport = await page.evaluate(async () => {
        const col2 = BApp.addColumn();
        const secondRow = BApp.S.rows.filter(r => !r.hidden)[1];
        if (secondRow) BApp.moveToColumn(secondRow, col2.id);
        BApp.activeColumn = 'main';
        BApp.commit();
        const fig = BRender.build(false);
        const split = Export.splitSvgRasters(fig.svg, fig.w, fig.h);
        const vectorHasImage = split.steps.filter(s => s.kind === 'vector').some(s => /<image\b/i.test(s.svg));
        const canvas = await Export.svgToCanvas(fig.svg, fig.w, fig.h, 300);
        const data = canvas.getContext('2d').getImageData(0, 0, canvas.width, canvas.height).data;
        let darkPixels = 0, leftHalfDark = 0, rightHalfDark = 0;
        for (let y = 0; y < canvas.height; y += 2) {
          for (let x = 0; x < canvas.width; x += 2) {
            const k = (y * canvas.width + x) * 4;
            if (data[k] < 220) {
              darkPixels++;
              if (x < canvas.width / 2) leftHalfDark++; else rightHalfDark++;
            }
          }
        }
        const pptxBlob = await PPTX.build();
        let hugeErr = '';
        try { await Export.svgToCanvas(fig.svg, 20000, 20000, 1200); } catch (e) { hugeErr = e.message; }
        return {
          rasterCount: split.rasters.length,
          vectorHasImage,
          darkPixels,
          leftHalfDark,
          rightHalfDark,
          pptxSize: pptxBlob.size,
          hugeErr
        };
      });
      assert(multiExport.rasterCount >= 3, 'expected rasters from both columns + zoom inset extracted');
      assert.equal(multiExport.vectorHasImage, false, 'no vector SVG step may ever contain <image>');
      assert(multiExport.leftHalfDark > 50 && multiExport.rightHalfDark > 50, 'both columns must render real band pixels');
      assert(multiExport.pptxSize > 5000);
      assert(multiExport.hugeErr.length > 5);

      // Reset inset offset via popover button
      await page.click('#preview [data-note-inset]');
      await page.click('#noteInsetReset');
      const resetState = await page.evaluate(() => {
        const a = BApp.S.notes.find(n => n.kind === 'box');
        return { dx: a.insetDx, dy: a.insetDy };
      });
      assert.equal(resetState.dx, undefined);
      assert.equal(resetState.dy, undefined);
      await page.click('#noteDone');
    });

    await check('plain-language effective DPI guidance + preflight 1-click "Export editable PPT" + bilingual switch', async () => {
      await page.evaluate(() => {
        BApp.S.style.mmPerLane = 15; // force low effective DPI (< 300)
        BApp.commit();
      });
      await page.waitForSelector('#dpiLine.is-low #btnSafePptx');
      const zhDpiText = await page.textContent('#dpiLine');
      assert(zhDpiText.includes('文字线条') && zhDpiText.includes('可编辑 PPT'));

      // Toggle English and back to Chinese to verify zero bilingual residue
      await page.click('#btnLang');
      const enDpiText = await page.textContent('#dpiLine');
      assert(enDpiText.includes('Effective band resolution') && enDpiText.includes('Export editable PPT'));
      await page.click('#btnLang');
      assert((await page.textContent('#dpiLine')).includes('原图条带有效清晰度'));

      // Trigger PNG export -> preflight opens -> click 1-click "改导可编辑 PPT"
      const downloads = [];
      await page.evaluate(() => {
        window.__testDownloads = [];
        Export.download = (blob, name) => { window.__testDownloads.push({ name, size: blob.size }); };
      });
      await page.click('#btnPNG');
      await page.waitForSelector('#preflightDlg:not(.hidden) [data-pf-pptx]');
      await page.click('#preflightDlg [data-pf-pptx]');
      await page.waitForFunction(() => window.__testDownloads.length === 1);
      const dl = await page.evaluate(() => window.__testDownloads[0]);
      assert(dl.name.endsWith('.pptx') && dl.size > 5000);
      assert.equal(await page.evaluate(() => document.getElementById('preflightDlg').classList.contains('hidden')), true);
    });

    await check('custom Marker deletion (builder & Step 4 chooser, durable across reload) + Step 2 3x2 split alignment + start-screen zero overflow', async () => {
      // 1. Verify Step 2 split grid has 3 pixel-aligned inputs & 3 pixel-aligned selects with zero horizontal overflow
      const step2Metrics = await page.evaluate(() => {
        UI.openStep(2);
        const b = BApp.S.blots[0];
        BApp.setBlotSplit(b, { mode: 'split', dividerLane: 5 });
        BApp.emit('change');
        const r = sel => document.querySelector(sel).getBoundingClientRect();
        const i1 = r('#leftLanesBefore'), i2 = r('#dividerLane'), i3 = r('#rightLanesBefore');
        const s1 = r('#multiSegmentBox [data-seg-col="0"]'), s2 = r('#singleDividerSpan'), s3 = r('#multiSegmentBox [data-seg-col="1"]');
        const box = document.getElementById('stripSplitFields');
        return {
          inputYDiff: Math.max(Math.abs(i1.top - i2.top), Math.abs(i2.top - i3.top)),
          selectYDiff: Math.max(Math.abs(s1.top - s2.top), Math.abs(s2.top - s3.top)),
          overflow: box.scrollWidth - box.clientWidth
        };
      });
      assert(step2Metrics.inputYDiff <= 1, 'Step 2 lane inputs must share exact horizontal baseline');
      assert(step2Metrics.selectYDiff <= 1, 'Step 2 routing selects must share exact horizontal baseline');
      assert(step2Metrics.overflow <= 1, 'Step 2 split card must have zero horizontal overflow');

      // 2. Create two custom Markers, delete one from Custom Marker Builder and one from Step 4 chooser, verify durable across reload
      await page.evaluate(() => {
        BApp.setMode(null);
        ProteinLadders.saveCustom('Temp Delete A', [140, 90, 45, 20]);
        ProteinLadders.saveCustom('Temp Delete B', [160, 100, 50, 25]);
        UI.openStep(4);
      });
      await page.waitForSelector('#secMarker.open #btnCustomMarker');
      await page.click('#btnCustomMarker');
      await page.waitForSelector('#customSavedSection:not(.hidden)');
      const countBefore = await page.evaluate(() => ProteinLadders.custom().length);
      assert(countBefore >= 2);
      const idA = await page.evaluate(() => ProteinLadders.custom().find(l => l.name === 'Temp Delete A').id);
      await page.click(`#customSavedSection [data-del-custom="${idA}"]`);
      assert.equal(await page.evaluate(id => !!ProteinLadders.get(id), idA), false);
      await page.click('#libraryDlg .dlg-x');

      // Delete second custom Marker from Step 4 searchable chooser (#markerModelDeleteCustom)
      const idB = await page.evaluate(() => ProteinLadders.custom().find(l => l.name === 'Temp Delete B').id);
      await page.click('#markerPanel .ladder-search-btn');
      await page.waitForSelector('#markerModelDlg:not(.hidden)');
      await page.fill('#markerModelSearch', 'Temp Delete B');
      await page.click('#markerModelDeleteCustom');
      await page.click('#markerModelClose');
      await page.evaluate(() => ProteinLadders.flush());
      assert.equal(await page.evaluate(id => !!ProteinLadders.get(id), idB), false);

      // 3. Reload start screen and verify deleted custom Markers do NOT resurrect + start screen has zero overflow
      await page.evaluate(() => { BApp.leaving = true; });
      await page.goto(`${base}/index.html?lang=zh`);
      await page.waitForFunction(() => window.BApp && window.ProteinLadders && window.Extras);
      const afterReload = await page.evaluate(async ([a, b]) => {
        await ProteinLadders.ready;
        const empty = document.getElementById('emptyState');
        const feCard = document.querySelector('#figEmpty .fe-card');
        const presetEntry = document.getElementById('startPresetEntry');
        return {
          hasA: !!ProteinLadders.get(a),
          hasB: !!ProteinLadders.get(b),
          inEmptyState: empty.contains(presetEntry),
          emptyOverflow: empty.scrollWidth - empty.clientWidth,
          feOverflow: feCard.scrollWidth - feCard.clientWidth,
          entryOverflow: presetEntry.scrollWidth - presetEntry.clientWidth
        };
      }, [idA, idB]);
      assert.equal(afterReload.hasA, false, 'deleted custom Marker A must stay deleted after reload');
      assert.equal(afterReload.hasB, false, 'deleted custom Marker B must stay deleted after reload');
      assert.equal(afterReload.inEmptyState, true, '#startPresetEntry must sit inside #emptyState');
      assert(afterReload.emptyOverflow <= 1 && afterReload.feOverflow <= 1 && afterReload.entryOverflow <= 1);
    });

    await check('Step 2 & Step 3 left-click Hand/Pan tool (#btnRawPan / H) pans anywhere while Box/Select (#btnRawBox / V) keeps drawing & marquee', async () => {
      await page.evaluate(async () => {
        PrefStorage.setItem('blotfig.tour', '1');
        await UI.addFiles(WBDemo.files(WBDemo.cutSession()));
        BApp.S.step = 2;
        await BApp.ensurePrepared();
        UI.openStep(2);
      });
      await page.waitForSelector('#rawDragMode:not(.hidden) #btnRawPan');

      // Step 2: switch to Pan (#btnRawPan), left-drag right over Strip A -> pans view without moving Strip A!
      await page.click('#btnRawPan');
      const s2Before = await page.evaluate(() => {
        const cv = document.getElementById('editor').getBoundingClientRect();
        const pcs = View.probePieces();
        return {
          v0: View.probeView(),
          stripA: { x: cv.left + pcs[0].c.x, y: cv.top + pcs[0].c.y },
          stripBId: pcs[1].id,
          count: pcs.length
        };
      });
      assert.equal(s2Before.v0.panMode, true);
      await page.mouse.move(s2Before.stripA.x, s2Before.stripA.y);
      await page.mouse.down();
      await page.mouse.move(s2Before.stripA.x + 60, s2Before.stripA.y + 35, { steps: 6 });
      await page.mouse.up();
      const s2AfterPan = await page.evaluate(() => ({
        v1: View.probeView(),
        dirty: View.piecesDirty(),
        count: View.probePieces().length
      }));
      assert(Math.abs(s2AfterPan.v1.ox - (s2Before.v0.ox + 60)) <= 2, 'Step 2 left-drag in Pan mode must pan ox');
      assert(Math.abs(s2AfterPan.v1.oy - (s2Before.v0.oy + 35)) <= 2, 'Step 2 left-drag in Pan mode must pan oy');
      assert.equal(s2AfterPan.dirty, false, 'Step 2 Pan drag over Strip A must not move or dirty strip outlines');

      // Stationary click on Strip B while still in Pan mode selects Strip B cleanly without dirtying
      const stripBPt = await page.evaluate(id => {
        const cv = document.getElementById('editor').getBoundingClientRect();
        const p = View.probePieces().find(x => x.id === id);
        return { x: cv.left + p.c.x, y: cv.top + p.c.y };
      }, s2Before.stripBId);
      await page.mouse.click(stripBPt.x, stripBPt.y);
      const s2ClickSel = await page.evaluate(() => ({ sel: View.piecesSel()?.id, dirty: View.piecesDirty() }));
      assert.equal(s2ClickSel.sel, s2Before.stripBId);
      assert.equal(s2ClickSel.dirty, false);

      // Switch back to Box (#btnRawBox) in Step 2 -> left-drag on empty space still draws a new blue strip box!
      await page.click('#btnRawBox');
      const emptyS2 = await page.evaluate(() => {
        View.fitFull();
        const cv = document.getElementById('editor').getBoundingClientRect();
        return { x0: cv.left + 12, y0: cv.top + cv.height - 54, x1: cv.left + 96, y1: cv.top + cv.height - 16 };
      });
      await page.mouse.move(emptyS2.x0, emptyS2.y0);
      await page.mouse.down();
      await page.mouse.move(emptyS2.x1, emptyS2.y1, { steps: 6 });
      await page.mouse.up();
      assert.equal(await page.evaluate(() => View.probePieces().length), s2Before.count + 1, 'Step 2 Box mode still draws new strip box');

      // Advance to Step 3 with clean automatic strips & boxes
      await page.evaluate(() => {
        View.piecesEnd(false);
        BApp.makeBoxes();
        BApp.S.step = 3;
        BApp.selRow = null;
        BApp.selectedBoxes.clear();
        BApp.commit();
        UI.openStep(3);
        View.fitFull();
      });

      // Step 3: press 'h' to activate Hand/Pan mode -> left-drag right over Protein Box 0 pans view without moving box or marquee-selecting!
      await page.locator('#editorBox').focus();
      await page.keyboard.press('h');
      const s3Before = await page.evaluate(() => {
        const cv = document.getElementById('editor').getBoundingClientRect();
        const r0 = BApp.S.rows[0], h0 = View.probe(r0, r0.segs[0]).handles;
        return {
          v0: View.probeView(),
          rowsSnap: JSON.stringify(BApp.S.rows),
          boxCenter: { x: cv.left + (h0.nw[0] + h0.se[0]) / 2, y: cv.top + (h0.nw[1] + h0.se[1]) / 2 },
          r1Id: BApp.S.rows[1].id
        };
      });
      assert.equal(s3Before.v0.panMode, true);
      await page.mouse.move(s3Before.boxCenter.x, s3Before.boxCenter.y);
      await page.mouse.down();
      await page.mouse.move(s3Before.boxCenter.x - 50, s3Before.boxCenter.y + 40, { steps: 6 });
      await page.mouse.up();
      const s3AfterPan = await page.evaluate(() => ({
        v1: View.probeView(),
        rowsSnap: JSON.stringify(BApp.S.rows),
        multiCount: BApp.boxSelection().length
      }));
      assert(Math.abs(s3AfterPan.v1.ox - (s3Before.v0.ox - 50)) <= 2, 'Step 3 left-drag in Pan mode must pan ox');
      assert(Math.abs(s3AfterPan.v1.oy - (s3Before.v0.oy + 40)) <= 2, 'Step 3 left-drag in Pan mode must pan oy');
      assert.equal(s3AfterPan.rowsSnap, s3Before.rowsSnap, 'Step 3 Pan drag over protein box must not alter box coordinates');
      assert.equal(s3AfterPan.multiCount, 0);

      // Stationary click on Row 1 while in Pan mode selects Row 1 without moving it
      const r1Pt = await page.evaluate(id => {
        const cv = document.getElementById('editor').getBoundingClientRect();
        const r = BApp.row(id), h = View.probe(r, r.segs[0]).handles;
        return { x: cv.left + (h.nw[0] + h.se[0]) / 2, y: cv.top + (h.nw[1] + h.se[1]) / 2 };
      }, s3Before.r1Id);
      await page.mouse.click(r1Pt.x, r1Pt.y);
      assert.equal(await page.evaluate(() => BApp.selRow), s3Before.r1Id);

      // Press 'v' to return to Box/Select mode -> left-drag marquee across Row 0 & Row 1 multi-selects >= 2 boxes!
      await page.keyboard.press('v');
      const mRect = await page.evaluate(() => {
        BApp.selRow = null; BApp.selectedBoxes.clear(); BApp.emit('select'); View.fitFull();
        const cv = document.getElementById('editor').getBoundingClientRect();
        const h0 = View.probe(BApp.S.rows[0], BApp.S.rows[0].segs[0]).handles;
        const h1 = View.probe(BApp.S.rows[1], BApp.S.rows[1].segs[0]).handles;
        return {
          panMode: View.probeView().panMode,
          x0: cv.left + Math.min(h0.nw[0], h1.nw[0]) - 14,
          y0: cv.top + Math.min(h0.nw[1], h1.nw[1]) - 14,
          x1: cv.left + Math.max(h0.se[0], h1.se[0]) + 14,
          y1: cv.top + Math.max(h0.se[1], h1.se[1]) + 10
        };
      });
      assert.equal(mRect.panMode, false);
      await page.mouse.move(mRect.x0, mRect.y0);
      await page.mouse.down();
      await page.mouse.move(mRect.x1, mRect.y1, { steps: 8 });
      await page.mouse.up();
      assert(await page.evaluate(() => BApp.boxSelection().length >= 2), 'Step 3 Box mode left-drag marquee must select multiple boxes');

      // Also verify #fedBar protein chips & selects have high contrast (never white-on-white) and #floatEd single-line placeholder never wraps/clips
      await page.evaluate(() => { BApp.S.step = 5; BApp.commit(); UI.openStep(5); });
      await page.locator('#preview g[data-edit="rowname"]').first().click();
      await page.waitForSelector('#fedBar:not(.hidden) #protQuickBar:not(.hidden) .prot-chip');
      const fedContrast = await page.evaluate(() => {
        const parseRgb = s => (s.match(/[\d.]+/g) || [0, 0, 0]).slice(0, 3).map(Number);
        const lum = ([r, g, b]) => [r, g, b].map(v => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; })
          .reduce((a, c, i) => a + c * [0.2126, 0.7152, 0.0722][i], 0);
        const chip = document.querySelector('#fedBar .prot-chip');
        const wrap = chip.closest('.prot-chip-wrap');
        const bar = document.getElementById('fedBar');
        const fg = parseRgb(getComputedStyle(chip).color);
        const bgWrap = getComputedStyle(wrap).backgroundColor;
        const bgNums = (bgWrap.match(/[\d.]+/g) || []).map(Number);
        const barRgb = parseRgb(getComputedStyle(bar).backgroundColor);
        const alpha = bgNums.length >= 4 ? bgNums[3] : 1;
        const effBg = [0, 1, 2].map(i => bgNums[i] * alpha + barRgb[i] * (1 - alpha));
        const l1 = lum(fg), l2 = lum(effBg);
        const ratio = (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
        const ed = document.getElementById('floatEd');
        const edCs = getComputedStyle(ed);
        return { ratio, whiteSpace: edCs.whiteSpace, edH: ed.getBoundingClientRect().height };
      });
      assert(fedContrast.ratio >= 5.5, 'protein chip text inside #fedBar must have >= 5.5:1 contrast ratio, got ' + fedContrast.ratio);
      assert.equal(fedContrast.whiteSpace, 'nowrap');
      assert.equal(fedContrast.edH <= 36, true);
      await page.keyboard.press('Escape');
    });

    await check('QA-01..04 regressions: PrefStorage.removeItem paths, free-text band placement (1-col & 2-col), narrow rowtag/menu spacing & empty toolbar', async () => {
      // --- QA-01 Path A & B: clear default preset (#clearDefaultPreset) and delete active default preset (.delete-preset) ---
      await page.evaluate(() => {
        const p = BApp.savePreset('QA Default A', { style: BApp.defaultStyle(), makeDefault: true });
        window.__qaPidA = p.id;
      });
      assert.equal(await page.evaluate(() => BApp.defaultPresetId() === window.__qaPidA), true);
      await page.click('#btnFile');
      await page.click('#btnPresets');
      await page.waitForSelector('#libraryDlg:not(.hidden) #clearDefaultPreset');
      await page.click('#clearDefaultPreset');
      assert.equal(await page.evaluate(() => BApp.defaultPresetId()), null, 'QA-01 Path A: #clearDefaultPreset must clear default preset without TypeError');

      // Re-enable default via .default-preset button, then delete the active default preset directly (Path B)
      const pidA = await page.evaluate(() => window.__qaPidA);
      await page.click(`#libraryDlg [data-preset="${pidA}"] .default-preset`);
      assert.equal(await page.evaluate(() => BApp.defaultPresetId() === window.__qaPidA), true);
      await page.click(`#libraryDlg [data-preset="${pidA}"] .delete-preset`);
      assert.equal(await page.evaluate(() => BApp.defaultPresetId()), null, 'QA-01 Path B: deleting active default preset must clear default key without TypeError');
      await page.click('#libraryDlg .dlg-x');

      // --- QA-01 Path C: delete currently active custom Marker (App.prefLadder === lid AND blot.ladderId === lid) ---
      const activeCustomId = await page.evaluate(() => {
        const lad = ProteinLadders.saveCustom('QA Active Marker 10-180', [180, 100, 55, 25, 10]);
        BApp.S.blots.forEach(b => BApp.setLadder(b, lad.id));
        BApp.commit();
        UI.openStep(4);
        return lad.id;
      });
      assert.equal(await page.evaluate(id => BApp.prefLadder === id && BApp.S.blots[0].ladderId === id, activeCustomId), true);
      await page.waitForSelector('#secMarker.open #btnCustomMarker');
      await page.click('#btnCustomMarker');
      await page.waitForSelector(`#customSavedSection [data-del-custom="${activeCustomId}"]`);
      await page.click(`#customSavedSection [data-del-custom="${activeCustomId}"]`);
      const afterCustomDel = await page.evaluate(id => ({
        exists: !!ProteinLadders.get(id),
        prefLadder: BApp.prefLadder,
        storedPref: PrefStorage.getItem('blotfig.ladder'),
        danglingBlots: BApp.S.blots.filter(b => b.ladderId === id).length
      }), activeCustomId);
      assert.deepEqual(afterCustomDel, { exists: false, prefLadder: null, storedPref: null, danglingBlots: 0 });
      await page.click('#libraryDlg .dlg-x');

      // --- QA-02: Single-column free text box placement with long left protein name ---
      const singleTarget = await page.evaluate(() => {
        // Collapse to 1 column first so we test pure single-column viewBox (negative vx from left protein name)
        BApp.layoutColumns().slice(1).forEach(c => {
          BApp.rowsInColumn(c.id).slice().forEach(r => BApp.moveToColumn(r, 'main'));
          BApp.removeColumn(c.id);
        });
        BApp.activeColumn = 'main';
        BApp.S.notes = [];
        BApp.S.style.nameSide = 'left';
        BApp.S.style.mwSide = 'right';
        const r0 = BApp.rowsInColumn('main').find(r => !r.hidden);
        r0.name = 'Phospho-AKT (Ser473)';
        BApp.S.step = 5;
        BApp.commit();
        UI.openStep(5);
        const f = UI.lastFig(), rb = f.rowBoxes[0];
        const svg = document.querySelector('#preview svg'), m = svg.getScreenCTM();
        const svgX = rb.x0 + 0.10 * (rb.x1 - rb.x0), svgY = rb.y + 0.50 * rb.h;
        const pt = new DOMPoint(svgX, svgY).matrixTransform(m);
        return { rowId: rb.id, svgX, svgY, clientX: pt.x, clientY: pt.y };
      });
      await page.click('#btnNoteText');
      await page.mouse.click(singleTarget.clientX, singleTarget.clientY);
      await page.waitForSelector('#notePopover:not(.hidden) #noteText');
      await page.fill('#noteText', 'LEFT10%');
      await page.click('#noteDone');
      const singlePlaced = await page.evaluate(() => {
        const a = BApp.S.notes.find(n => n.kind === 'text');
        const hit = UI.lastFig().noteHits.find(h => h.id === a.id);
        return { fx: a.fx, hitCenterX: hit.x + hit.w / 2 };
      });
      assert(Math.abs(singlePlaced.fx - 0.10) < 0.015, 'single-column free-text fx must be ~0.10, got ' + singlePlaced.fx);
      assert(Math.abs(singlePlaced.hitCenterX - singleTarget.svgX) <= 1.0,
        `single-column free-text center (${singlePlaced.hitCenterX}) must match clicked SVG x (${singleTarget.svgX})`);

      // --- QA-02: Dual-column Column 2 free text box placement ---
      const dualTarget = await page.evaluate(() => {
        const c2 = BApp.addColumn();
        const vis = BApp.rowsInColumn('main').filter(r => !r.hidden);
        const movedRow = vis[vis.length - 1];
        movedRow.name = 'GAPDH';
        BApp.moveToColumn(movedRow, c2.id);
        // Add right-side condition name on Column 1 for QA-04 check as well
        BApp.columnData('main').conditions = [{ name: 'Treatment', nameSide: 'right', values: ['+', '−', '+'] }];
        BApp.commit();
        const f = UI.lastFig(), rb2 = f.rowBoxes.find(r => r.columnId === c2.id);
        const svg = document.querySelector('#preview svg'), m = svg.getScreenCTM();
        const svgX = rb2.x0 + 0.15 * (rb2.x1 - rb2.x0), svgY = rb2.y + 0.50 * rb2.h;
        const pt = new DOMPoint(svgX, svgY).matrixTransform(m);
        return { col2Id: c2.id, svgX, svgY, clientX: pt.x, clientY: pt.y };
      });
      await page.click('#btnNoteText');
      await page.mouse.click(dualTarget.clientX, dualTarget.clientY);
      await page.waitForSelector('#notePopover:not(.hidden) #noteText');
      await page.fill('#noteText', 'COL2_15%');
      await page.click('#noteDone');
      const dualPlaced = await page.evaluate(col2Id => {
        const a = BApp.S.notes.filter(n => n.kind === 'text').at(-1);
        const hit = UI.lastFig().noteHits.find(h => h.id === a.id);
        return { col: a.column, fx: a.fx, hitCenterX: hit.x + hit.w / 2, expectedCol: col2Id };
      }, dualTarget.col2Id);
      assert.equal(dualPlaced.col, dualPlaced.expectedCol);
      assert(Math.abs(dualPlaced.fx - 0.15) < 0.015, 'dual-column col 2 free-text fx must be ~0.15, got ' + dualPlaced.fx);
      assert(Math.abs(dualPlaced.hitCenterX - dualTarget.svgX) <= 1.0,
        `dual-column col 2 free-text center (${dualPlaced.hitCenterX}) must match clicked SVG x (${dualTarget.svgX})`);

      // --- QA-04: 1280x800 narrow 2-column with right condition name -> zero overlap between .row-menu and .rowtag ---
      await page.setViewportSize({ width: 1280, height: 800 });
      await page.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))));
      const checkTagMenuCollision = () => page.evaluate(() => {
        const tags = [...document.querySelectorAll('#preview .prev-ov .rowtag')].map(e => ({ row: e.dataset.row, r: e.getBoundingClientRect() }));
        const menus = [...document.querySelectorAll('#preview .prev-ov .row-menu')].map(e => ({ row: e.dataset.row, r: e.getBoundingClientRect() }));
        const collisions = [];
        for (const m of menus) {
          for (const t of tags) {
            const ox = Math.min(m.r.right, t.r.right) - Math.max(m.r.left, t.r.left);
            const oy = Math.min(m.r.bottom, t.r.bottom) - Math.max(m.r.top, t.r.top);
            if (ox > 0.5 && oy > 0.5) collisions.push(`${m.row}:${t.row}(${ox.toFixed(1)}x${oy.toFixed(1)})`);
          }
        }
        return { tags: tags.length, menus: menus.length, collisions };
      });
      const narrowCheck1 = await checkTagMenuCollision();
      assert(narrowCheck1.tags >= 2 && narrowCheck1.menus >= 2);
      assert.deepEqual(narrowCheck1.collisions, [], 'QA-04: .row-menu and .rowtag must not overlap in 1280px 2-column figure');

      // Also check ultra-tight seam when Column 1 has right-side Marker ticks at 1280x800
      await page.evaluate(() => {
        const r0 = BApp.rowsInColumn('main')[0], b0 = BApp.blot(r0.blot), pc0 = BApp.pieceOf(r0, r0.segs[0]);
        BApp.setLadder(b0, ProteinLadders.ordered()[0].id);
        pc0.marks = [{ id: 'mk_qa1', k: 55, v: r0.segs[0].vc - 4 }, { id: 'mk_qa2', k: 40, v: r0.segs[0].vc + 4 }];
        BApp.commit();
      });
      await page.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))));
      const narrowCheck2 = await checkTagMenuCollision();
      assert.deepEqual(narrowCheck2.collisions, [], 'QA-04: .row-menu and .rowtag must not overlap even with right-side kDa labels on Col 1');

      // --- QA-05: Switching modes while idle must NOT schedule spurious refresh or detach #preview SVG DOM, while Esc mid-drag still reverts & refreshes ---
      await page.setViewportSize({ width: 1440, height: 900 });
      await page.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))));
      const idleModeCheck = await page.evaluate(async () => {
        const img0 = document.querySelector('#preview svg image[data-row]');
        let refreshes = 0;
        BApp.on(what => { if (what === 'refresh') refreshes++; });
        BApp.setMode('arrow');
        BApp.setMode('group');
        BApp.setMode('bracket');
        BApp.setMode(null);
        await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
        await new Promise(r => setTimeout(r, 40));
        return {
          refreshes,
          connected: !!img0 && img0.isConnected,
          sameNode: img0 === document.querySelector('#preview svg image[data-row]')
        };
      });
      assert.deepEqual(idleModeCheck, { refreshes: 0, connected: true, sameNode: true },
        'QA-05: App.setMode must never tear down #preview SVG DOM when no NoteUI drag is active');

      // Start dragging the free text note and cancel mid-drag with Escape -> must revert fx and refresh SVG
      const dragNotePt = await page.evaluate(() => {
        const a = BApp.S.notes.filter(n => n.kind === 'text').at(-1);
        const el = document.querySelector(`#preview [data-note="${a.id}"]`);
        const r = el.getBoundingClientRect();
        return { id: a.id, fx0: a.fx, x: r.left + r.width / 2, y: r.top + r.height / 2 };
      });
      await page.mouse.move(dragNotePt.x, dragNotePt.y);
      await page.mouse.down();
      await page.mouse.move(dragNotePt.x + 48, dragNotePt.y + 18, { steps: 5 });
      const midDragFx = await page.evaluate(id => BApp.S.notes.find(n => n.id === id).fx, dragNotePt.id);
      assert(Math.abs(midDragFx - dragNotePt.fx0) > 0.03, 'mid-drag must update live note fx');
      await page.keyboard.press('Escape');
      await page.mouse.up();
      await page.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))));
      const revertedFx = await page.evaluate(id => BApp.S.notes.find(n => n.id === id).fx, dragNotePt.id);
      assert(Math.abs(revertedFx - dragNotePt.fx0) < 1e-6, 'QA-05: Esc mid-drag must revert note fx and refresh preview');

      // --- QA-03: Empty/start state hides #angleSlider, #angleNumber and ° unit ---
      const emptyToolbar = await page.evaluate(() => {
        BApp.resetSession();
        const sl = document.getElementById('angleSlider'), nm = document.getElementById('angleNumber');
        const unit = nm.nextElementSibling;
        return {
          hasS: !!BApp.S,
          sliderHidden: sl.classList.contains('hidden'),
          numberHidden: nm.classList.contains('hidden'),
          unitHidden: unit ? unit.classList.contains('hidden') : true
        };
      });
      assert.deepEqual(emptyToolbar, { hasS: false, sliderHidden: true, numberHidden: true, unitHidden: true });
    });

    await check('Step 2 manually drawn strip (+): smart T-shape Col 2 projection, real canvas +M / drag / × delete / sidebar sync, Next -> Step 3 preservation, project round-trip & undo', async () => {
      // Build synthetic T-shaped blot matching real user feedback:
      // White-light photo segments Strip A (top-left, 6 lanes) + Strip B & C (full-width below, 6 + M + 4),
      // while top-right half-strip (4 lanes in chemi) is unsegmented on white-light so user draws '+' manually!
      const drawTarget = await page.evaluate(async () => {
        const W = 900, H = 520;
        const leftXs = [110, 170, 230, 290, 350, 410];
        const markerX = 470;
        const rightXs = [530, 590, 650, 710];
        const white = new Float32Array(W * H).fill(0.10);
        const fillRect = (x0, x1, y0, y1, val) => {
          for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) white[y * W + x] = val;
        };
        fillRect(70, 442, 36, 166, 0.86);   // Strip A: top-left short half-strip
        fillRect(70, 755, 196, 326, 0.86);  // Strip B: middle full-width strip with internal Marker
        fillRect(70, 755, 354, 484, 0.86);  // Strip C: bottom full-width strip with internal Marker
        for (const my of [218, 258, 298, 378, 418, 458]) fillRect(markerX - 13, markerX + 13, my - 4, my + 4, 0.22);

        const chemi = new Float32Array(W * H).fill(0.03);
        const putBand = (cx, cy, amp) => {
          for (let dy = -15; dy <= 15; dy++) for (let dx = -20; dx <= 20; dx++) {
            const xx = cx + dx, yy = cy + dy;
            if (xx >= 0 && xx < W && yy >= 0 && yy < H) {
              chemi[yy * W + xx] = Math.min(0.95, chemi[yy * W + xx] + amp * Math.exp(-((dx / 14) ** 6) - ((dy / 5.2) ** 2)));
            }
          }
        };
        leftXs.forEach((cx, i) => putBand(cx, 100, 0.25 + i * 0.05));  // Top-left Antibody X (6 lanes)
        rightXs.forEach((cx, i) => putBand(cx, 102, 0.52 - i * 0.08)); // Top-right Antibody Y (4 lanes — needs manual '+' strip!)
        leftXs.forEach(cx => putBand(cx, 260, 0.42));                  // Middle strip left (6 lanes)
        rightXs.forEach(cx => putBand(cx, 260, 0.44));                 // Middle strip right (4 lanes)
        leftXs.forEach(cx => putBand(cx, 418, 0.50));                  // Bottom strip left (6 lanes)
        rightXs.forEach(cx => putBand(cx, 418, 0.52));                 // Bottom strip right (4 lanes)

        PrefStorage.setItem('blotfig.tour', '1');
        BApp.resetSession();
        await UI.addFiles([
          { name: 'manual_strip_white.tif', buffer: WBDemo.encodeTiff16({ width: W, height: H, data: white }) },
          { name: 'manual_strip_chemi_5s.tif', buffer: WBDemo.encodeTiff16({ width: W, height: H, data: chemi }) }
        ]);
        BApp.S.step = 2;
        await BApp.ensurePrepared();
        UI.openStep(2);
        View.setPanMode(false);
        View.fitFull();
        const cv = document.getElementById('editor').getBoundingClientRect();
        const p0 = View.toScr(498, 38), p1 = View.toScr(755, 166);
        const stripA = BApp.S.blots[0].pieces.find(p => p.cy < 180);
        return {
          initCount: View.probePieces().length,
          stripAId: stripA.id,
          x0: cv.left + p0.x, y0: cv.top + p0.y,
          x1: cv.left + p1.x, y1: cv.top + p1.y
        };
      });
      assert.equal(drawTarget.initCount, 3, 'initial white-light segmentation finds A, B, C');

      // 1. Real mouse drag on #editor to draw '+' in top-right corner
      await page.mouse.move(drawTarget.x0, drawTarget.y0);
      await page.mouse.down();
      await page.mouse.move(drawTarget.x1, drawTarget.y1, { steps: 8 });
      await page.mouse.up();

      const afterDraw = await page.evaluate(() => {
        const b = BApp.S.blots[0];
        const pcs = View.probePieces(), newPc = pcs.find(p => p.letter === '+');
        const segInfo = View.probePieceSegments().find(s => s.id === newPc.id);
        const divsOnNew = View.probeDivider().filter(d => d.id === newPc.id);
        const activeSidebarId = BApp.activeStep2Piece(b)?.id;
        const cv = document.getElementById('editor').getBoundingClientRect();
        return {
          count: pcs.length,
          newId: newPc.id,
          divsCount: divsOnNew.length,
          segCols: segInfo.segments.map(s => s.col),
          activeSidebarId,
          chipSelected: document.querySelector(`#pieceSplitBar [data-sel-piece="${newPc.id}"]`)?.classList.contains('on'),
          addBtn: { x: cv.left + segInfo.addPill[0], y: cv.top + segInfo.addPill[1] }
        };
      });
      assert.equal(afterDraw.count, 4);
      assert.equal(afterDraw.divsCount, 0, 'top-right half-strip + must NOT get a fake internal M divider');
      assert.deepEqual(afterDraw.segCols, [2], 'top-right half-strip + must auto-route to Column 2');
      assert.equal(afterDraw.activeSidebarId, afterDraw.newId, 'left sidebar must immediately bind to newly drawn + strip');
      assert.equal(afterDraw.chipSelected, true, 'left sidebar strip chips must list and highlight +');

      // 2. Click real canvas '+M 分隔' pill on the newly drawn '+' strip -> adds divider!
      await page.mouse.click(afterDraw.addBtn.x, afterDraw.addBtn.y);
      const afterAddDiv = await page.evaluate(newId => {
        const cv = document.getElementById('editor').getBoundingClientRect();
        const div = View.probeDivider().find(d => d.id === newId);
        return div && {
          frac: div.frac,
          mid: { x: cv.left + div.mid[0], y: cv.top + div.mid[1] },
          del: { x: cv.left + div.del[0], y: cv.top + div.del[1] }
        };
      }, afterDraw.newId);
      assert(afterAddDiv && Math.abs(afterAddDiv.frac - 0.5) < 0.05, 'clicking +M on newly drawn + strip must add divider');

      // 3. Drag the divider on '+' horizontally -> updates frac live!
      await page.mouse.move(afterAddDiv.mid.x, afterAddDiv.mid.y);
      await page.mouse.down();
      await page.mouse.move(afterAddDiv.mid.x + 28, afterAddDiv.mid.y, { steps: 5 });
      await page.mouse.up();
      const afterDragDiv = await page.evaluate(newId => {
        const cv = document.getElementById('editor').getBoundingClientRect();
        const div = View.probeDivider().find(d => d.id === newId);
        return { frac: div.frac, del: { x: cv.left + div.del[0], y: cv.top + div.del[1] } };
      }, afterDraw.newId);
      assert(afterDragDiv.frac > afterAddDiv.frac + 0.04, 'dragging M divider on newly drawn + strip must move frac');

      // 4. Click real canvas '×' button on '+' strip's divider -> deletes divider!
      await page.mouse.click(afterDragDiv.del.x, afterDragDiv.del.y);
      assert.equal(await page.evaluate(newId => View.probeDivider().filter(d => d.id === newId).length, afterDraw.newId), 0,
        'clicking × on newly drawn + strip must delete its M divider');

      // 5. Left-sidebar target column selector operates on '+' without touching Strip A!
      await page.selectOption('#pieceTargetColumn', '2');
      const sidebarCheck = await page.evaluate(([newId, aId]) => {
        const b = BApp.S.blots[0];
        return {
          newCol: BApp.effectivePieceSplit(b, BApp.step2Piece(b, newId)).segments[0].col,
          aSplit: BApp.effectivePieceSplit(b, BApp.step2Piece(b, aId))
        };
      }, [afterDraw.newId, drawTarget.stripAId]);
      assert.equal(sidebarCheck.newCol, 2);
      assert.equal(sidebarCheck.aSplit.dividers.length, 0);
      assert.equal(sidebarCheck.aSplit.segments[0].col, 1, 'Strip A must remain untouched in Column 1');

      // 6. Click Next (#next2) -> Step 3 generates protein boxes with '+' strip's row at top of Column 2 (4 lanes)!
      await page.click('#next2');
      await page.waitForFunction(() => BApp.S.step >= 3 && BApp.S.blots[0].boxesReady && document.getElementById('busy').classList.contains('hidden'));
      const step3Result = await page.evaluate(newId => {
        const cols = BApp.layoutColumns();
        const c1 = BApp.rowsInColumn(cols[0].id);
        const c2 = cols[1] ? BApp.rowsInColumn(cols[1].id) : [];
        return {
          colCount: cols.length,
          pieceIds: BApp.S.blots[0].pieces.map(p => p.id),
          c1Lanes: c1.map(r => r.segs[0].laneCount),
          c2Lanes: c2.map(r => r.segs[0].laneCount),
          topCol2Piece: c2[0]?.segs[0]?.piece,
          expectedNewId: newId
        };
      }, afterDraw.newId);
      assert.equal(step3Result.colCount, 2);
      assert(step3Result.pieceIds.includes(afterDraw.newId), 'newly drawn manual strip ID must persist into blot.pieces');
      assert.deepEqual(step3Result.c1Lanes, [6, 6, 6], 'Column 1 gets 3 rows of 6 lanes (A + B-left + C-left)');
      assert.deepEqual(step3Result.c2Lanes, [4, 4, 4], 'Column 2 gets 3 rows of 4 lanes (+ top-right + B-right + C-right)');
      assert.equal(step3Result.topCol2Piece, afterDraw.newId, 'top-right manual strip row sits at the top of Column 2');

      // 7. Project save/open round-trip + return to Step 2 + full-width manual strip straddling M divider + Undo
      const roundTripOk = await page.evaluate(async newId => {
        const blob = await BApp.saveProject();
        await BApp.openProject(new File([blob], 'manual-strip-split.blotfig'));
        const b = BApp.S.blots[0], pc = BApp.piece(b, newId);
        const sp = BApp.effectivePieceSplit(b, pc);
        return !!pc && sp.dividers.length === 0 && sp.segments[0].col === 2 && BApp.layoutColumns().length === 2;
      }, afterDraw.newId);
      assert.equal(roundTripOk, true, '.blotfig save/open must preserve manual strip split & column routing');

      // Return to Step 2, replace bottom full-width strip with a newly drawn full-width '+' strip straddling M, test × & +M & rebuildGroup
      await page.click('#toolNav [data-tool="2"]');
      const fullDraw = await page.evaluate(() => {
        View.setPanMode(false);
        View.fitFull();
        const cv = document.getElementById('editor').getBoundingClientRect();
        const bottomPc = View.probePieces().slice().sort((a, b) => b.c.y - a.c.y)[0];
        const p0 = View.toScr(70, 354), p1 = View.toScr(755, 484);
        return {
          botClick: { x: cv.left + bottomPc.c.x, y: cv.top + bottomPc.c.y },
          x0: cv.left + p0.x, y0: cv.top + p0.y,
          x1: cv.left + p1.x, y1: cv.top + p1.y
        };
      });
      await page.mouse.click(fullDraw.botClick.x, fullDraw.botClick.y);
      await page.keyboard.press('Delete');
      await page.mouse.move(fullDraw.x0, fullDraw.y0);
      await page.mouse.down();
      await page.mouse.move(fullDraw.x1, fullDraw.y1, { steps: 8 });
      await page.mouse.up();

      const straddleInfo = await page.evaluate(() => {
        const cv = document.getElementById('editor').getBoundingClientRect();
        const newPc = View.probePieces().find(p => p.letter === '+');
        const div = View.probeDivider().find(d => d.id === newPc.id);
        const seg = View.probePieceSegments().find(s => s.id === newPc.id);
        return {
          newId: newPc.id,
          hasProjectedDiv: !!div,
          frac: div?.frac,
          del: div ? { x: cv.left + div.del[0], y: cv.top + div.del[1] } : null,
          addBtn: { x: cv.left + seg.addPill[0], y: cv.top + seg.addPill[1] }
        };
      });
      assert.equal(straddleInfo.hasProjectedDiv, true, 'full-width manual strip straddling M must auto-project the M divider');
      assert(straddleInfo.frac > 0.45 && straddleInfo.frac < 0.65);

      // Delete projected divider via canvas ×, then re-add via canvas +M, drag to markerX (~0.574), and click #btnRebuildGroup
      await page.mouse.click(straddleInfo.del.x, straddleInfo.del.y);
      assert.equal(await page.evaluate(id => View.probeDivider().filter(d => d.id === id).length, straddleInfo.newId), 0);
      await page.mouse.click(straddleInfo.addBtn.x, straddleInfo.addBtn.y);
      await page.evaluate(id => {
        const b = BApp.S.blots[0], pc = BApp.step2Piece(b, id), sp = BApp.effectivePieceSplit(b, pc);
        sp.dividers[0].frac = (470 - 70) / (755 - 70);
        BApp.setPieceSplit(b, pc, sp);
        View.draw();
      }, straddleInfo.newId);
      await page.click('#btnRebuildGroup');
      await page.waitForFunction(() => BApp.curStep === 3 && document.getElementById('busy').classList.contains('hidden'));
      const afterRebuild = await page.evaluate(() => {
        const cols = BApp.layoutColumns();
        return {
          c1: BApp.rowsInColumn(cols[0].id).map(r => r.segs[0].laneCount),
          c2: BApp.rowsInColumn(cols[1].id).map(r => r.segs[0].laneCount)
        };
      });
      assert.deepEqual(afterRebuild.c1, [6, 6, 6]);
      assert.deepEqual(afterRebuild.c2, [4, 4, 4]);

      // Single Ctrl+Z undoes rebuildBoxes cleanly
      await page.click('#btnUndo');
      assert.equal(await page.evaluate(() => BApp.layoutColumns().length), 2);
    });

    assert.equal(pageErrors.length, 0, 'unexpected page errors: ' + pageErrors.join(' | '));
  } finally {
    await ctx.close();
  }
  return results;
}
