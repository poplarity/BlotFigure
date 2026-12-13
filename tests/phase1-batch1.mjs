import assert from 'node:assert/strict';

export async function batch1Checks(browser, base) {
  const results = [];
  const context = await browser.newContext({ viewport: { width: 1520, height: 960 } });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', error => errors.push(String(error)));
  page.on('dialog', dialog => dialog.accept());
  const check = async (what, fn) => {
    try { await fn(); results.push(['ok', what]); }
    catch (error) { results.push(['FAIL', what, error.message || String(error)]); }
  };

  try {
    await page.goto(`${base}/index.html?demo=1&step=2&lang=en`);
    await page.waitForFunction(() => document.title.startsWith('READY '), null, { timeout: 240000 });

    // 1. Engine & App: 7 + M + 4 asymmetric middle-Marker split with tilted strips B/C (-4.2° and -5.0°)
    await check('asymmetric 7+M+4 split auto-creates two aligned columns and preserves A->B->C strip order under tilt', async () => {
      const outcome = await page.evaluate(async () => {
        const W = 1040, H = 640;
        const strips = [
          { cx: 520, cy: 130, w: 900, h: 120, angle: 0.2 },
          { cx: 520, cy: 310, w: 900, h: 120, angle: -4.2 },
          { cx: 520, cy: 490, w: 900, h: 120, angle: -5.0 }
        ];
        // 12 slots: 0..6 left (7 lanes), 7 Marker, 8..11 right (4 lanes), pitch = 66 px
        const pitch = 66, u0 = -11 * pitch / 2;
        const chemiData = new Float32Array(W * H).fill(0.02);
        const whiteData = new Float32Array(W * H).fill(0.12);
        const bandHalfHeights = [5, 8.5, 4]; // distinct natural band heights per strip!
        for (let y = 0; y < H; y++) {
          for (let x = 0; x < W; x++) {
            let cv = 0.02 + 0.0004 * Math.sin(x * 7.1 + y * 3.3);
            let wv = 0.12;
            strips.forEach((st, si) => {
              const F = WB.frame(st.cx, st.cy, st.angle);
              const [u, v] = WB.toFrame(F, x, y);
              if (Math.abs(u) <= st.w / 2 && Math.abs(v) <= st.h / 2) {
                wv = 0.86;
                const uMark = u0 + 7 * pitch;
                for (const mv of [-34, -10, 14, 36]) {
                  wv -= 0.42 * Math.exp(-(((u - uMark) / 14) ** 4) - ((v - mv) / 3.2) ** 2);
                }
                const bh = bandHalfHeights[si];
                for (let k = 0; k < 12; k++) {
                  if (k === 7) continue; // Marker gap
                  const uk = u0 + k * pitch;
                  const amp = k < 7 ? (0.35 + 0.04 * (k % 3)) : (0.42 + 0.05 * ((k - 8) % 2));
                  cv += amp * Math.exp(-(((u - uk) / 18) ** 6) - ((v - 2) / bh) ** 2);
                }
              }
            });
            chemiData[y * W + x] = Math.min(0.95, cv);
            whiteData[y * W + x] = Math.max(0.05, Math.min(0.98, wv));
          }
        }
        const files = [
          { name: '01_marker_white.tif', buffer: WBDemo.encodeTiff16({ width: W, height: H, data: whiteData }) },
          { name: '02_chemi_1s.tif', buffer: WBDemo.encodeTiff16({ width: W, height: H, data: chemiData }) }
        ];
        // Test engine directly first with blank counts (auto-count 7 left & 4 right)
        const chemiImg = { w: W, h: H, data: chemiData };
        const autoEngine = WB.analyzeSession(
          [{ id: 'c1', img: chemiImg, cs: WB.chemiSignal(chemiImg), exposure: 1 }],
          null,
          { strips, noCalib: true, autoMarkerLanes: false, dividerLane: 8 }
        );
        // Load into app alongside a 2nd un-split blot to verify multi-group isolation
        BApp.S = null; BApp.images.clear(); BApp.analysis = {}; BApp.hist = []; BApp.future = [];
        await BApp.addFiles(files);
        const scatter = WBDemo.files(WBDemo.scatterSession());
        await BApp.addFiles(scatter);
        BApp.S.step = 2;
        await BApp.ensurePrepared();
        const b0 = BApp.S.blots[0];
        BApp.setPieces(b0, strips.map((st, idx) => ({ id: b0.pieces[idx]?.id || ('p_st_' + idx), ...st })));
        BApp.setBlotSplit(b0, { mode: 'split', leftLaneCount: 7, rightLaneCount: 4 });
        BApp.commit();
        const snapBeforeMake = BApp.hist.length;
        BApp.makeBoxes();
        BApp.commit();

        const cols = BApp.layoutColumns();
        const col1Rows = BApp.rowsInColumn('main').filter(r => r.blot === b0.id);
        const col2Id = cols[1]?.id;
        const col2Rows = col2Id ? BApp.rowsInColumn(col2Id).filter(r => r.blot === b0.id) : [];
        const b1Rows = BApp.S.rows.filter(r => r.blot === BApp.S.blots[1].id);
        const letterOf = r => BApp.piece(b0, r.segs[0].piece)?.letter;
        const heightsCol1 = col1Rows.map(r => Math.round(BApp.boxDimensions(r, r.segs[0]).height));
        const fig = BRender.build(true);
        const yCol1 = fig.rowBoxes.filter(rb => rb.columnId === 'main' && col1Rows.some(r => r.id === rb.id)).map(rb => rb.y);
        const yCol2 = fig.rowBoxes.filter(rb => rb.columnId === col2Id && col2Rows.some(r => r.id === rb.id)).map(rb => rb.y);

        return {
          engineRows: autoEngine.rows.map(r => ({ region: r.region, side: r.dividerSide, n: r.segs[0].laneCount })),
          colCount: cols.length,
          alignColumnRows: BApp.S.style.alignColumnRows,
          col1Range: BApp.columnData('main').range,
          col2Range: col2Id ? BApp.columnData(col2Id).range : null,
          col1Letters: col1Rows.map(letterOf),
          col2Letters: col2Rows.map(letterOf),
          col1Counts: col1Rows.map(r => r.segs[0].lanes.length),
          col2Counts: col2Rows.map(r => r.segs[0].lanes.length),
          b1RowCount: b1Rows.length,
          b1Cols: [...new Set(b1Rows.map(r => BApp.rowColumn(r)))],
          heightsCol1,
          yAligned: yCol1.length === 3 && yCol2.length === 3 && yCol1.every((y, idx) => Math.abs(y - yCol2[idx]) < 0.05),
          snapBeforeMake
        };
      });
      assert.equal(outcome.engineRows.length, 6, JSON.stringify(outcome.engineRows));
      assert.deepEqual(
        outcome.engineRows.map(r => `${r.region}:${r.side}:${r.n}`),
        ['0:left:7', '0:right:4', '1:left:7', '1:right:4', '2:left:7', '2:right:4']
      );
      assert.equal(outcome.colCount, 2);
      assert.equal(outcome.alignColumnRows, true);
      assert.deepEqual(outcome.col1Letters, ['A', 'B', 'C']);
      assert.deepEqual(outcome.col2Letters, ['A', 'B', 'C']);
      assert.deepEqual(outcome.col1Counts, [7, 7, 7]);
      assert.deepEqual(outcome.col2Counts, [4, 4, 4]);
      assert.deepEqual(outcome.col2Range, [1, 4]);
      assert(outcome.b1RowCount >= 1 && outcome.b1Cols.every(c => c === 'main'), '2nd group untouched in main column');
      assert(outcome.yAligned, 'corresponding left/right rows align horizontally in multi-column figure');
      // Natural crop heights are NOT unified by default!
      assert(new Set(outcome.heightsCol1).size >= 2, `box heights must remain natural by default: ${JSON.stringify(outcome.heightsCol1)}`);
    });

    await check('raw canvas hides unselected row capsules and keeps selected left-box capsule clear of right-hand box', async () => {
      const capCheck = await page.evaluate(() => {
        const b0 = BApp.S.blots[0];
        BApp.viewBlot = b0.id;
        BApp.viewImg = BApp.chemiOf(b0)[0].id;
        BApp.curStep = 3;
        BApp.setMode(null);
        BApp.selRow = null; BApp.selSeg = null;
        View.fitFull(); View.draw();
        const unselectedCount = View.probeCapsules().length;

        const leftRow = BApp.rowsInColumn('main').find(r => r.blot === b0.id);
        const rightColId = BApp.layoutColumns()[1].id;
        const rightRow = BApp.rowsInColumn(rightColId).find(r => r.blot === b0.id && r.segs[0].piece === leftRow.segs[0].piece);
        BApp.selRow = leftRow.id;
        BApp.selSeg = BApp.boxId(leftRow.segs[0]);
        View.draw();
        const caps = View.probeCapsules();
        const rightProbe = View.probe(rightRow, rightRow.segs[0]);
        const rxs = Object.values(rightProbe.handles).map(p => p[0]);
        const rys = Object.values(rightProbe.handles).map(p => p[1]);
        const rightRect = { x0: Math.min(...rxs), x1: Math.max(...rxs), y0: Math.min(...rys), y1: Math.max(...rys) };
        const c = caps[0];
        const overlapsRight = c && c.x0 < rightRect.x1 && c.x1 > rightRect.x0 && c.y0 < rightRect.y1 && c.y1 > rightRect.y0;
        return { unselectedCount, selectedCount: caps.length, overlapsRight, cap: c, rightRect };
      });
      assert.equal(capCheck.unselectedCount, 0, 'unselected boxes must only show compact B-labels');
      assert.equal(capCheck.selectedCount, 1);
      assert.equal(capCheck.overlapsRight, false, JSON.stringify(capCheck));
    });

    // 2. Step 2 visual 2-choice cards, bidirectional canvas amber divider drag, undo, bilingual switch & .blotfig round-trip
    await check('Step 2 visual cards, draggable canvas amber divider, undo and bilingual switching stay in sync', async () => {
      await page.evaluate(() => { BApp.viewBlot = BApp.S.blots[0].id; UI.openStep(2); });
      assert(await page.locator('#stripModeContinuous').isVisible());
      assert(await page.locator('#stripModeSplit').isVisible());
      assert(await page.locator('#stripSplitFields').isVisible());
      assert.equal(await page.locator('#leftLanesBefore').inputValue(), '7');
      assert.equal(await page.locator('#dividerLane').inputValue(), '8');
      assert.equal(await page.locator('#rightLanesBefore').inputValue(), '4');
      assert.match(await page.locator('#dividerPreviewHint').textContent(), /7.*4.*two figure columns/i);

      // Same-session language switch EN -> ZH -> EN
      await page.click('#btnLang');
      assert.match(await page.locator('#dividerPreviewHint').textContent(), /左 7 道.*右 4 道.*左右两列/);
      await page.click('#btnLang');
      assert(!/[\u4e00-\u9fff]/.test(await page.locator('#secPieces').innerText()));

      // Drag the amber divider handle left on the #editor canvas
      const beforeDrag = await page.evaluate(() => {
        const d = View.probeDivider()[0];
        const r = document.getElementById('editor').getBoundingClientRect();
        return { d, left: r.left, top: r.top, lane: BApp.S.blots[0].dividerLane };
      });
      assert(beforeDrag.d, 'amber divider probe exists on strip A');
      const startX = beforeDrag.left + beforeDrag.d.pill[0], startY = beforeDrag.top + beforeDrag.d.pill[1];
      await page.mouse.move(startX, startY);
      await page.mouse.down();
      await page.mouse.move(startX - 90, startY, { steps: 10 });
      await page.mouse.up();

      const afterDrag = await page.evaluate(() => ({
        frac: BApp.S.blots[0].dividerFrac,
        lane: BApp.S.blots[0].dividerLane,
        inputVal: document.getElementById('dividerLane').value
      }));
      assert(Number.isFinite(afterDrag.frac) && afterDrag.lane < beforeDrag.lane, JSON.stringify({ beforeDrag, afterDrag }));
      assert.equal(afterDrag.inputVal, String(afterDrag.lane));

      // Undo restores previous dividerLane & clears dragged frac
      await page.click('#btnUndo');
      assert.equal(await page.evaluate(() => BApp.S.blots[0].dividerLane), beforeDrag.lane);
      assert.equal(await page.locator('#dividerLane').inputValue(), String(beforeDrag.lane));

      // Switch back to Step 3 for crop-height unification tests
      await page.evaluate(() => UI.openStep(3));
    });

    // 3. Prominent one-click unify crop height (all 4 entry points, scopes, cross-pitch scaling, Ctrl+Z undo)
    await check('all 4 unify-height entry points work across selected, column and custom-px scopes with single-step undo', async () => {
      assert(await page.locator('#btnUnifyHeightStep3').isVisible());
      assert(await page.locator('#btnUnifyHeightStage').isVisible());
      assert(await page.locator('#btnUnifyHeightFig').isVisible());

      // Multi-select 2 boxes in column 1 -> #boxSelectionBar shows #unifySelectedBoxes
      const initialHeights = await page.evaluate(() => {
        const b0 = BApp.S.blots[0];
        const col1 = BApp.rowsInColumn('main').filter(r => r.blot === b0.id);
        BApp.selectBoxes([BApp.boxId(col1[0].segs[0]), BApp.boxId(col1[1].segs[0])]);
        BApp.emit('select');
        return col1.map(r => Math.round(BApp.boxDimensions(r, r.segs[0]).height * 10) / 10);
      });
      assert(await page.locator('#unifySelectedBoxes').isVisible());
      await page.click('#unifySelectedBoxes');
      await page.check('#popover input[name="uhRef"][value="custom"]');
      await page.fill('#uhCustomPx', '64');
      await page.click('#uhApply');

      const afterSelUnify = await page.evaluate(() => {
        const b0 = BApp.S.blots[0];
        const col1 = BApp.rowsInColumn('main').filter(r => r.blot === b0.id);
        return col1.map(r => Math.round(BApp.boxDimensions(r, r.segs[0]).height * 10) / 10);
      });
      assert.equal(afterSelUnify[0], 64);
      assert.equal(afterSelUnify[1], 64);
      assert.equal(afterSelUnify[2], initialHeights[2], 'unselected 3rd box in column stays untouched');

      // Single Ctrl+Z restores original natural heights
      await page.click('#btnUndo');
      const restoredHeights = await page.evaluate(() => {
        const b0 = BApp.S.blots[0];
        return BApp.rowsInColumn('main').filter(r => r.blot === b0.id).map(r => Math.round(BApp.boxDimensions(r, r.segs[0]).height * 10) / 10);
      });
      assert.deepEqual(restoredHeights, initialHeights);

      // Unify current layout column via #btnUnifyHeightFig
      await page.evaluate(() => { BApp.selectBoxes([]); BApp.activeColumn = 'main'; BApp.emit('select'); });
      const col2Before = await page.evaluate(() => {
        const col2 = BApp.layoutColumns()[1].id;
        return BApp.rowsInColumn(col2).map(r => BApp.boxDimensions(r, r.segs[0]).height);
      });
      await page.click('#btnUnifyHeightFig');
      await page.check('#popover input[name="uhScope"][value="column"]');
      await page.check('#popover input[name="uhRef"][value="custom"]');
      await page.fill('#uhCustomPx', '72');
      await page.click('#uhApply');

      const afterColUnify = await page.evaluate(() => {
        const b0 = BApp.S.blots[0], b1 = BApp.S.blots[1];
        const col1B0H = BApp.rowsInColumn('main').filter(r => r.blot === b0.id).map(r => Math.round(BApp.boxDimensions(r, r.segs[0]).height));
        const col1B1H = BApp.rowsInColumn('main').filter(r => r.blot === b1.id).map(r => Math.round(BApp.boxDimensions(r, r.segs[0]).height));
        const col2 = BApp.layoutColumns()[1].id;
        const col2H = BApp.rowsInColumn(col2).map(r => BApp.boxDimensions(r, r.segs[0]).height);
        return { col1B0H, col1B1H, col2H };
      });
      assert(afterColUnify.col1B0H.every(h => h === 72), JSON.stringify(afterColUnify));
      assert(afterColUnify.col1B1H.every(h => h > 72), `higher-pitch blot scaled proportionally: ${JSON.stringify(afterColUnify)}`);
      assert.deepEqual(afterColUnify.col2H, col2Before, 'column 2 heights unchanged when scope=column');

      // Cross-pitch proportional scaling keeps rendered pt height identical without stretching pixels
      const crossPitch = await page.evaluate(() => {
        const b0 = BApp.S.blots[0], b1 = BApp.S.blots[1];
        const r0 = BApp.S.rows.find(r => r.blot === b0.id && BApp.rowColumn(r) === 'main');
        const r1 = BApp.S.rows.find(r => r.blot === b1.id && BApp.rowColumn(r) === 'main');
        BApp.selRow = r0.id; BApp.selSeg = BApp.boxId(r0.segs[0]);
        BApp.unifyBoxHeights({ scope: 'column', refMode: 'selected' });
        BApp.commit();
        const fig = BRender.build(false);
        const h0 = fig.rowBoxes.find(rb => rb.id === r0.id)?.h;
        const h1 = fig.rowBoxes.find(rb => rb.id === r1.id)?.h;
        return { h0, h1, diffPt: Math.abs(h0 - h1) };
      });
      assert(crossPitch.diffPt < 0.4, `rendered row heights match across different-pitch blots: ${JSON.stringify(crossPitch)}`);
    });

    // 4. Saturated & weak bands quantified end-to-end + includeSaturatedInStats toggle
    await check('saturated and weak bands display values and warnings while includeSaturatedInStats governs group means, plots and exports', async () => {
      // Fresh 6-lane controlled quantitative session
      const setup = await page.evaluate(async () => {
        const W = 640, H = 360, xs = [150, 218, 286, 354, 422, 490];
        // Build 3 exposures (0.5s, 1.5s, 3s) so we also verify linearity excludes saturated points!
        const makeExpo = factor => {
          const d = new Float32Array(W * H).fill(0.04);
          for (let y = 0; y < H; y++) {
            for (let x = 0; x < W; x++) {
              // Deterministic non-periodic background noise so blank/near-zero lanes have true SNR < 3
              const hash = Math.sin(x * 12.9898 + y * 78.233) * 43758.5453;
              const noise = (hash - Math.floor(hash)) * 2 - 1;
              let v = 0.04 + 0.0015 * (y / H) + 0.0012 * noise;
              xs.forEach((cx, i) => {
                // Top row (Target, y=110): lane 4 (index 3) saturates at 1.5s/3s; lane 5 (index 4) is near-zero weak (SNR < 3)!
                const tAmp = [0.22, 0.24, 0.20, 0.72, 0.0001, 0.30][i] * factor;
                // Bottom row (GAPDH Control, y=250): lane 1 (2nd lane, index 1) is very strong -> saturates at 1.5s/3s!
                const cAmp = [0.28, 0.75, 0.30, 0.29, 0.28, 0.31][i] * factor;
                v += tAmp * Math.exp(-(((x - cx) / 16) ** 6) - ((y - 110) / 6) ** 2);
                v += cAmp * Math.exp(-(((x - cx) / 16) ** 6) - ((y - 250) / 6) ** 2);
              });
              d[y * W + x] = Math.min(1.0, Math.max(0, v));
            }
          }
          return d;
        };
        const white = new Float32Array(W * H).fill(0.15);
        for (let y = 40; y < 320; y++) for (let x = 80; x < 560; x++) white[y * W + x] = 0.85;
        const files = [
          { name: 'marker_white.tif', buffer: WBDemo.encodeTiff16({ width: W, height: H, data: white }) },
          { name: 'chemi_0.5s.tif', buffer: WBDemo.encodeTiff16({ width: W, height: H, data: makeExpo(0.6) }) },
          { name: 'chemi_1.5s.tif', buffer: WBDemo.encodeTiff16({ width: W, height: H, data: makeExpo(1.5) }) },
          { name: 'chemi_3s.tif', buffer: WBDemo.encodeTiff16({ width: W, height: H, data: makeExpo(2.4) }) }
        ];
        BApp.S = null; BApp.images.clear(); BApp.analysis = {}; BApp.hist = []; BApp.future = [];
        await BApp.addFiles(files);
        BApp.S.step = 2; await BApp.ensurePrepared();
        BApp.setDefaultLaneCount(6);
        BApp.makeBoxes();
        // Ensure top target row spans the exact 6-lane lattice of bottom control row (including blank lane 5)
        const ctrlRow = BApp.S.rows[BApp.S.rows.length - 1];
        const targetRow = BApp.S.rows[0];
        BApp.S.rows = [targetRow, ctrlRow];
        if (targetRow.segs[0].lanes.length < 6) {
          targetRow.segs[0].x0 = ctrlRow.segs[0].x0;
          targetRow.segs[0].x1 = ctrlRow.segs[0].x1;
          targetRow.segs[0].lanes = ctrlRow.segs[0].lanes.map(l => ({ u: l.u, r: l.r }));
          targetRow.segs[0].laneCount = 6;
          targetRow.segs[0].p = ctrlRow.segs[0].p;
        }
        const rows = BApp.S.rows;
        const expo15 = BApp.chemiOf(BApp.S.blots[0])[1].id;
        rows.forEach(r => { r.auto = false; r.img = expo15; });
        rows[0].name = 'p-Target';
        rows[1].name = 'GAPDH';
        BApp.S.groups = [
          { from: 1, to: 3, text: 'Ctrl' },
          { from: 4, to: 6, text: 'Drug' }
        ];
        BApp.S.step = 5;
        BApp.setQuant({ controlRow: rows[1].id, sampleUnit: 'independent', plotStyle: 'bars' });
        UI.openStep(5);
        return { targetId: rows[0].id, controlId: rows[1].id };
      });

      await page.click('#btnQuantOpen');
      assert.equal(await page.locator('#qIncludeSat').isChecked(), false);

      const defaultState = await page.evaluate(({ targetId }) => {
        const blk = BApp.quantData()[0];
        const tx = blk.rows.find(x => x.row.id === targetId);
        const cells = [...document.querySelectorAll(`#qTableWrap tr[data-row="${targetId}"] td[data-lane]`)].map(td => ({
          lane: +td.dataset.lane,
          cls: td.className,
          num: td.querySelector('.qcell span')?.textContent,
          badge: td.querySelector('.qbadge')?.textContent || ''
        }));
        const rawCells = [...document.querySelectorAll('#qRawTable tbody tr:first-child td:not(.qrowh)')].map(td => td.textContent.trim());
        return {
          flags: tx.warningFlags,
          laneSat: tx.laneSaturated,
          laneWeak: tx.laneWeak,
          included: tx.includedInStats,
          rel: tx.relative,
          conds: tx.conditions,
          cells,
          rawCells
        };
      }, setup);

      // Lane 2 (index 1) has control_saturated; Lane 4 (index 3) has target_saturated; Lane 5 (index 4) has weak_signal!
      assert(defaultState.flags[1].includes('control_saturated'), JSON.stringify(defaultState.flags));
      assert(defaultState.flags[3].includes('target_saturated'), JSON.stringify(defaultState.flags));
      assert(defaultState.flags[4].includes('weak_signal'), JSON.stringify(defaultState.flags));
      // All 6 lanes have finite numeric ratios and numeric cells in table (no dashes, no SAT text replacing numbers)
      assert(defaultState.rel.every(v => Number.isFinite(v)), JSON.stringify(defaultState.rel));
      assert(defaultState.cells.every(c => c.num && c.num !== '—' && !/SAT|n\/q/.test(c.num)), JSON.stringify(defaultState.cells));
      assert.equal(defaultState.cells[1].badge, '⚠');
      assert.equal(defaultState.cells[3].badge, '⚠');
      assert.equal(defaultState.cells[4].badge, 'low');
      assert(defaultState.rawCells.every(txt => txt !== '—' && txt !== 'SAT'), JSON.stringify(defaultState.rawCells));

      // Group stats exclude saturated lanes by default (Ctrl excludes lane 2 -> n=2; Drug excludes lane 4, keeps weak lane 5 -> n=2)
      assert.equal(defaultState.conds[0].n, 2);
      assert.equal(defaultState.conds[0].saturatedExcluded, 1);
      assert(Math.abs(defaultState.conds[0].mean - (defaultState.rel[0] + defaultState.rel[2]) / 2) < 1e-6);
      assert.equal(defaultState.conds[1].n, 2);
      assert.equal(defaultState.conds[1].saturatedExcluded, 1);
      assert(Math.abs(defaultState.conds[1].mean - (defaultState.rel[4] + defaultState.rel[5]) / 2) < 1e-6);

      // Select Ctrl as reference group -> reference mean excludes saturated lane 2 by default!
      const refKey = await page.evaluate(() => BApp.quantGroupKey(BApp.S.groups[0]));
      await page.selectOption('#qReference0', refKey);
      const refExcludedMean = await page.evaluate(({ targetId }) => {
        const tx = BApp.quantData()[0].rows.find(x => x.row.id === targetId);
        return tx.reference;
      }, setup);
      assert.equal(refExcludedMean.n, 2);
      assert.equal(refExcludedMean.saturatedExcluded, 1);

      // Quantitative plot renders hollow amber triangles for saturated points and excludes them from group mean bar
      await page.click('#qPlotShow');
      await page.waitForSelector('#qChartBox .q-plot-point-sat');
      assert.equal(await page.locator('#qChartBox polygon.q-plot-point-sat').count(), 2);
      assert.match(await page.locator('#qChartBox').textContent(), /excluded from group mean\/SD by default/);

      // ROI editor live table shows numeric volume and saturated/weak status
      await page.click('#qRoiEdit');
      const roiText = await page.locator('#qRoiValues').textContent();
      assert.match(roiText, /Signal saturated/);
      assert.match(roiText, /Very weak signal/);
      await page.click('#qRoiCancel');

      // Toggle #qIncludeSat ON -> group n becomes 3 & 3, reference n becomes 3!
      await page.check('#qIncludeSat');
      const includedState = await page.evaluate(({ targetId }) => {
        const tx = BApp.quantData()[0].rows.find(x => x.row.id === targetId);
        // Linearity check MUST still strictly exclude saturated points!
        const dil = BApp.quantDilution(tx.row, [1, 1, 1, 2, 0.1, 1]);
        return {
          setting: BApp.quantSettings().includeSaturatedInStats,
          ref: tx.reference,
          conds: tx.conditions,
          dilPointsLanes: dil.series.map(p => p.lane)
        };
      }, setup);
      assert.equal(includedState.setting, true);
      assert.equal(includedState.ref.n, 3);
      assert.equal(includedState.ref.saturatedIncluded, 1);
      assert.equal(includedState.conds[0].n, 3);
      assert.equal(includedState.conds[1].n, 3);
      assert(!includedState.dilPointsLanes.includes(4), `dilution check must still exclude saturated lane 4: ${JSON.stringify(includedState.dilPointsLanes)}`);
      assert.match(await page.locator('#qChartBox').textContent(), /included in\s*group mean\/SD by user setting/);

      // Exports: TSV (pure numbers + toast), CSV, JSON, Methods & .blotfig round-trip
      const exported = await page.evaluate(async () => {
        const saved = Export.download, files = [];
        Export.download = (blob, name) => files.push({ blob, name });
        let copiedTsv = '', copiedMethods = '';
        Object.defineProperty(navigator, 'clipboard', {
          configurable: true,
          value: { writeText: async text => { if (text.startsWith('Band intensities')) copiedMethods = text; else copiedTsv = text; } }
        });
        try {
          document.getElementById('qCopyTop').click();
          await new Promise(r => setTimeout(r, 20));
          document.getElementById('qCsv').click();
          document.getElementById('qJson').click();
          document.getElementById('qMethodsBtn').click();
          await new Promise(r => setTimeout(r, 20));
          const out = await Promise.all(files.map(async f => ({ name: f.name, text: await f.blob.text() })));
          const toastText = document.getElementById('toasts').textContent;
          const proj = await BApp.saveProject();
          await BApp.openProject(proj);
          return {
            copiedTsv,
            copiedMethods,
            toastText,
            csv: out.find(f => f.name.endsWith('.csv')).text,
            json: JSON.parse(out.find(f => f.name.endsWith('.json')).text),
            restoredIncludeSat: BApp.quantSettings().includeSaturatedInStats
          };
        } finally {
          Export.download = saved;
        }
      });
      assert(!/\bSAT\b/.test(exported.copiedTsv), `TSV must contain pure numbers without SAT text: ${exported.copiedTsv}`);
      const targetTsvLine = exported.copiedTsv.split('\n').find(l => l.startsWith('p-Target\t'));
      assert(targetTsvLine && targetTsvLine.split('\t').slice(1).every(v => Number.isFinite(Number(v))), targetTsvLine);
      assert.match(exported.csv, /warning_flags,included_in_group_stats/);
      assert.match(exported.csv, /# include_saturated_in_stats,true/);
      assert.match(exported.csv, /target_saturated/);
      assert.match(exported.csv, /control_saturated/);
      assert.match(exported.csv, /weak_signal/);
      assert.equal(exported.json.includeSaturatedInStats, true);
      assert(exported.json.columns[0].rows[0].warningFlags.some(f => f.includes('target_saturated')));
      assert.match(exported.copiedMethods, /per user setting, saturated lanes were included in group summaries/);
      assert.equal(exported.restoredIncludeSat, true);
      await page.click('#qBack');
    });

    // 5. Multi-Marker (M1 skipping 2 adjacent Marker lanes + M2) -> 3 side-by-side columns & blank regional segment skipped
    await check('multiple internal Markers (including double-Marker skip width) split into 3 columns without ghost boxes on blank segments', async () => {
      const multi = await page.evaluate(async () => {
        const W = 1220, H = 340;
        // Layout on one wide strip (x = 50..1170):
        // Seg 1 (4 lanes): 100, 165, 230, 295
        // M1 (2 adjacent Marker lanes!): 365, 430 (center ~ 397.5, frac ~ (397.5 - 50)/1120 = 0.310)
        // Seg 2 (5 lanes): 500, 565, 630, 695, 760
        // M2 (1 Marker lane): 830 (frac ~ (830 - 50)/1120 = 0.696)
        // Seg 3 (3 lanes): 900, 965, 1030
        const seg1 = [100, 165, 230, 295];
        const m1 = [365, 430];
        const seg2 = [500, 565, 630, 695, 760];
        const m2 = [830];
        const seg3 = [900, 965, 1030];

        const white = new Float32Array(W * H).fill(0.14);
        for (let y = 36; y < 304; y++) for (let x = 50; x < 1170; x++) white[y * W + x] = 0.85;
        // Dark prestained marker bands in M1 (2 lanes) and M2 (1 lane)
        for (const mx of [...m1, ...m2]) {
          for (const my of [75, 115, 160, 215, 265]) {
            for (let dy = -4; dy <= 4; dy++) for (let dx = -15; dx <= 15; dx++) {
              white[(my + dy) * W + (mx + dx)] = 0.25;
            }
          }
        }
        const chemi = new Float32Array(W * H).fill(0.03);
        const putBand = (cx, cy, amp) => {
          for (let dy = -16; dy <= 16; dy++) for (let dx = -24; dx <= 24; dx++) {
            const xx = cx + dx, yy = cy + dy;
            if (xx >= 0 && xx < W && yy >= 0 && yy < H) {
              chemi[yy * W + xx] = Math.min(1, chemi[yy * W + xx] + amp * Math.exp(-((dx / 16) ** 6) - ((dy / 5.5) ** 2)));
            }
          }
        };
        // Top height (y = 105): regional incubation — bands ONLY in Seg 1 (4 lanes) and Seg 3 (3 lanes), Seg 2 is completely blank!
        // Plus glowing antibody-reactive bands inside BOTH M1 lanes and M2 to prove spanLanes=2 excludes both M1 lanes!
        seg1.forEach((cx, i) => putBand(cx, 105, 0.42 + 0.04 * i));
        m1.forEach(cx => putBand(cx, 105, 0.55));
        m2.forEach(cx => putBand(cx, 105, 0.55));
        seg3.forEach((cx, i) => putBand(cx, 105, 0.38 + 0.05 * i));

        // Bottom height (y = 235, full-width loading control): bands in ALL 3 segments (4 + 5 + 3) + M1 + M2
        seg1.forEach(cx => putBand(cx, 235, 0.50));
        m1.forEach(cx => putBand(cx, 235, 0.52));
        seg2.forEach(cx => putBand(cx, 235, 0.48));
        m2.forEach(cx => putBand(cx, 235, 0.52));
        seg3.forEach(cx => putBand(cx, 235, 0.49));

        BApp.S = null; BApp.images.clear(); BApp.analysis = {}; BApp.hist = []; BApp.future = [];
        await BApp.addFiles([
          { name: 'wide_white.tif', buffer: WBDemo.encodeTiff16({ width: W, height: H, data: white }) },
          { name: 'wide_chemi_1s.tif', buffer: WBDemo.encodeTiff16({ width: W, height: H, data: chemi }) }
        ]);
        BApp.S.step = 2; await BApp.ensurePrepared();
        const b = BApp.S.blots[0], pc = b.pieces[0];
        const frac1 = (397.5 - (pc.cx - pc.w / 2)) / pc.w;
        const frac2 = (830 - (pc.cx - pc.w / 2)) / pc.w;
        BApp.setPieceSplit(b, pc, {
          dividers: [
            { id: 'm1', frac: frac1, spanLanes: 2, pinnedFrac: true },
            { id: 'm2', frac: frac2, spanLanes: 1, pinnedFrac: true }
          ],
          segments: [
            { col: 1, lanes: 4 },
            { col: 2, lanes: 5 },
            { col: 3, lanes: 3 }
          ]
        });
        UI.openStep(2);
        BApp.makeBoxes();
        BApp.commit();
        const cols = BApp.layoutColumns();
        return {
          colCount: cols.length,
          perCol: cols.map(c => ({
            id: c.id,
            range: BApp.columnData(c.id).range,
            rows: BApp.rowsInColumn(c.id).map(r => ({
              lanes: r.segs[0].lanes.length,
              vc: Math.round(r.segs[0].vc),
              x0: Math.round(pc.cx + r.segs[0].x0),
              x1: Math.round(pc.cx + r.segs[0].x1)
            }))
          }))
        };
      });
      assert.equal(multi.colCount, 3, JSON.stringify(multi));
      // Column 1: 2 rows (top + bottom), each 4 lanes, right edge strictly left of M1 (365)
      assert.equal(multi.perCol[0].rows.length, 2);
      assert.deepEqual(multi.perCol[0].rows.map(r => r.lanes), [4, 4]);
      assert(multi.perCol[0].rows.every(r => r.x1 < 355), `M1 excluded from Col 1: ${JSON.stringify(multi.perCol[0])}`);
      // Column 2: ONLY 1 row (bottom 5 lanes — blank top segment created NO ghost box!), left edge strictly right of M1b (430)
      assert.equal(multi.perCol[1].rows.length, 1, `blank middle top segment must not spawn a ghost box: ${JSON.stringify(multi.perCol[1])}`);
      assert.equal(multi.perCol[1].rows[0].lanes, 5);
      assert(multi.perCol[1].rows[0].x0 > 445 && multi.perCol[1].rows[0].x1 < 815, JSON.stringify(multi.perCol[1]));
      // Column 3: 2 rows (top + bottom), each 3 lanes, left edge strictly right of M2 (830)
      assert.equal(multi.perCol[2].rows.length, 2);
      assert.deepEqual(multi.perCol[2].rows.map(r => r.lanes), [3, 3]);
      assert(multi.perCol[2].rows.every(r => r.x0 > 845), JSON.stringify(multi.perCol[2]));
    });

    // 6. T-shaped half-cut membrane + unequal strip Image-X sync + per-column independent quantitative loading control
    await check('T-shaped half-cut membrane routes top short strips and split bottom GAPDH into 2 columns with per-column quant controls', async () => {
      const tShape = await page.evaluate(async () => {
        const W = 940, H = 420;
        // Top-left short strip A (x = 70..460, y = 40..180): 6 lanes at 110, 172, 234, 296, 358, 420 (Antibody X)
        // Top-right short strip B (x = 560..830, y = 40..180): 4 lanes at 605, 667, 729, 791 (Antibody Y)
        // Bottom full-width uncut strip C (x = 70..830, y = 230..380): 6 left lanes + Marker at 512 + 4 right lanes (GAPDH)
        const leftXs = [110, 172, 234, 296, 358, 420];
        const markerX = 512;
        const rightXs = [605, 667, 729, 791];

        const white = new Float32Array(W * H).fill(0.12);
        const fillRect = (x0, x1, y0, y1, val) => {
          for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) white[y * W + x] = val;
        };
        fillRect(70, 462, 42, 182, 0.85);   // Strip A (top-left short)
        fillRect(562, 832, 42, 182, 0.85);  // Strip B (top-right short)
        fillRect(70, 832, 232, 378, 0.85);  // Strip C (bottom uncut full-width GAPDH)
        for (const my of [255, 295, 345]) fillRect(markerX - 14, markerX + 14, my - 4, my + 4, 0.24);

        const chemi = new Float32Array(W * H).fill(0.03);
        const putBand = (cx, cy, amp) => {
          for (let dy = -16; dy <= 16; dy++) for (let dx = -22; dx <= 22; dx++) {
            const xx = cx + dx, yy = cy + dy;
            if (xx >= 0 && xx < W && yy >= 0 && yy < H) {
              chemi[yy * W + xx] = Math.min(0.95, chemi[yy * W + xx] + amp * Math.exp(-((dx / 15) ** 6) - ((dy / 5.5) ** 2)));
            }
          }
        };
        // Top-left Antibody X (6 lanes: monotonic rising 0.15 -> 0.45)
        leftXs.forEach((cx, i) => putBand(cx, 112, 0.15 + i * 0.06));
        // Top-right Antibody Y (4 lanes: monotonic falling 0.54 -> 0.18)
        rightXs.forEach((cx, i) => putBand(cx, 112, 0.54 - i * 0.12));
        // Bottom full-width GAPDH: Left 6 lanes all ~ 0.30; Right 4 lanes all ~ 0.60 (2x stronger than left!)
        // If Col 2 mistakenly divided by Col 1's GAPDH (0.30) instead of Col 2's GAPDH (0.60), ratios would be off by 2x!
        leftXs.forEach(cx => putBand(cx, 305, 0.30));
        rightXs.forEach(cx => putBand(cx, 305, 0.60));

        BApp.S = null; BApp.images.clear(); BApp.analysis = {}; BApp.hist = []; BApp.future = [];
        await BApp.addFiles([
          { name: 'tshape_white.tif', buffer: WBDemo.encodeTiff16({ width: W, height: H, data: white }) },
          { name: 'tshape_chemi_1s.tif', buffer: WBDemo.encodeTiff16({ width: W, height: H, data: chemi }) }
        ]);
        BApp.S.step = 2; await BApp.ensurePrepared();
        const b = BApp.S.blots[0];
        // Identify the 3 detected strips: full-width bottom strip, top-left short strip, top-right short strip
        const fullPc = b.pieces.slice().sort((a, c) => c.w - a.w)[0];
        const shortLeft = b.pieces.find(p => p.id !== fullPc.id && p.cx < 400);
        const shortRight = b.pieces.find(p => p.id !== fullPc.id && p.cx > 500);

        // Verify Step 2 ALREADY auto-detected the bottom strip's internal Marker AND auto-routed top-right short strip to Col 2!
        const autoFullSplit = BApp.effectivePieceSplit(b, fullPc);
        const autoShortRightCol = BApp.effectivePieceSplit(b, shortRight).segments[0].col;

        // Clear to continuous first so we also test manual single-strip M placement + true Image-X sync!
        BApp.setBlotSplit(b, { mode: 'continuous' });
        const fracFull = (markerX - (fullPc.cx - fullPc.w / 2)) / fullPc.w;
        BApp.setPieceSplit(b, fullPc, {
          dividers: [{ id: 'mc', frac: fracFull, spanLanes: 1, pinnedFrac: true }],
          segments: [{ col: 1, lanes: 6 }, { col: 2, lanes: 4 }]
        });
        // Before manual sync: shortRight was reset to col 1 with 0 dividers
        const shortRightBeforeSync = BApp.effectivePieceSplit(b, shortRight);
        const syncedCount = BApp.syncPieceSplitToAligned(b, fullPc);
        const shortLeftAfterSync = BApp.effectivePieceSplit(b, shortLeft);
        const shortRightAfterSync = BApp.effectivePieceSplit(b, shortRight);

        BApp.makeBoxes();
        const cols = BApp.layoutColumns();
        const col1Rows = BApp.rowsInColumn(cols[0].id);
        const col2Rows = cols[1] ? BApp.rowsInColumn(cols[1].id) : [];
        col1Rows[0].name = 'Antibody-X';
        col1Rows[1].name = 'GAPDH';
        col2Rows[0].name = 'Antibody-Y';
        col2Rows[1].name = 'GAPDH';
        BApp.S.step = 5;
        BApp.commit();
        UI.openStep(5);

        return {
          pieceCount: b.pieces.length,
          autoFullDivs: autoFullSplit.dividers.length,
          autoShortRightCol,
          syncedCount,
          shortRightBeforeCol: shortRightBeforeSync.segments[0].col,
          shortLeftAfter: { divs: shortLeftAfterSync.dividers.length, col: shortLeftAfterSync.segments[0].col },
          shortRightAfter: { divs: shortRightAfterSync.dividers.length, col: shortRightAfterSync.segments[0].col },
          colCount: cols.length,
          col1Summary: col1Rows.map(r => ({ name: r.name, lanes: r.segs[0].lanes.length })),
          col2Summary: col2Rows.map(r => ({ name: r.name, lanes: r.segs[0].lanes.length })),
          col1Ids: col1Rows.map(r => r.id),
          col2Ids: col2Rows.map(r => r.id)
        };
      });

      assert.equal(tShape.pieceCount, 3);
      assert.equal(tShape.autoFullDivs, 1, 'Step 2 automatically detected internal Marker on uncut bottom GAPDH strip');
      assert.equal(tShape.autoShortRightCol, 2, 'Step 2 automatically routed top-right short strip to Col 2');
      assert.equal(tShape.shortRightBeforeCol, 1);
      assert.equal(tShape.syncedCount, 2);
      assert.deepEqual(tShape.shortLeftAfter, { divs: 0, col: 1 }, 'top-left short strip stays unsplit in Col 1');
      assert.deepEqual(tShape.shortRightAfter, { divs: 0, col: 2 }, 'top-right short strip auto-routes unsplit to Col 2 via true Image-X sync');
      assert.equal(tShape.colCount, 2);
      assert.deepEqual(tShape.col1Summary, [{ name: 'Antibody-X', lanes: 6 }, { name: 'GAPDH', lanes: 6 }]);
      assert.deepEqual(tShape.col2Summary, [{ name: 'Antibody-Y', lanes: 4 }, { name: 'GAPDH', lanes: 4 }]);

      // Open Quantification Workspace and click 1-click per-column loading-control matcher!
      await page.click('#btnQuantOpen');
      assert(await page.locator('#qAutoMatchColControls').isVisible());
      await page.click('#qAutoMatchColControls');

      const quantCheck = await page.evaluate(({ col1Ids, col2Ids }) => {
        const s = BApp.quantSettings();
        const blocks = BApp.quantData();
        const b1Target = blocks[0].rows.find(x => x.row.id === col1Ids[0]);
        const b1Ctrl = blocks[0].rows.find(x => x.row.id === col1Ids[1]);
        const b2Target = blocks[1].rows.find(x => x.row.id === col2Ids[0]);
        const b2Ctrl = blocks[1].rows.find(x => x.row.id === col2Ids[1]);
        return {
          scope: s.controlScope,
          colCtrls: s.columnControls,
          b1ControlUsed: b1Target.control,
          b2ControlUsed: b2Target.control,
          b1CtrlIsControl: b1Ctrl.isControl,
          b2CtrlIsControl: b2Ctrl.isControl,
          b1Denom0: b1Target.denom[0],
          b1CtrlVol0: b1Ctrl.d[0].volume,
          b2Denom0: b2Target.denom[0],
          b2CtrlVol0: b2Ctrl.d[0].volume,
          b2Ratios: b2Target.norm
        };
      }, tShape);

      assert.equal(quantCheck.scope, 'per-column');
      assert.equal(quantCheck.b1ControlUsed, tShape.col1Ids[1]);
      assert.equal(quantCheck.b2ControlUsed, tShape.col2Ids[1]);
      assert.equal(quantCheck.b1CtrlIsControl, true);
      assert.equal(quantCheck.b2CtrlIsControl, true);
      assert(Math.abs(quantCheck.b1Denom0 - quantCheck.b1CtrlVol0) < 1e-6);
      assert(Math.abs(quantCheck.b2Denom0 - quantCheck.b2CtrlVol0) < 1e-6, 'Col 2 divides by its own Right-GAPDH (~2x stronger), not Col 1 Left-GAPDH');
      assert(quantCheck.b2Denom0 > quantCheck.b1Denom0 * 1.7, JSON.stringify(quantCheck));
      assert.equal(quantCheck.b2Ratios.length, 4);
      assert(quantCheck.b2Ratios[0] > quantCheck.b2Ratios[3], 'monotonic falling Antibody-Y ratios preserved');

      await page.click('#qBack');
    });

    // 7. Multi-view (2 image groups) + Step 3 post-hoc single-row split (splitRowToColumns) with single Ctrl+Z undo
    await check('multi-view side-by-side strips and Step 3 post-hoc single-box split merge cleanly into columns with single undo', async () => {
      const postHoc = await page.evaluate(async () => {
        const W = 880, H = 260;
        // Group 1 (View 1): two side-by-side cut short strips (5 lanes left + 4 lanes right)
        const w1 = new Float32Array(W * H).fill(0.12);
        for (let y = 40; y < 210; y++) {
          for (let x = 60; x < 395; x++) w1[y * W + x] = 0.85;
          for (let x = 490; x < 770; x++) w1[y * W + x] = 0.85;
        }
        for (const my of [75, 125, 175]) {
          for (let dy = -3; dy <= 3; dy++) for (let dx = -10; dx <= 10; dx++) w1[(my + dy) * W + (78 + dx)] = 0.24;
        }
        const c1 = new Float32Array(W * H).fill(0.03);
        const put = (arr, cx, cy, amp) => {
          for (let dy = -15; dy <= 15; dy++) for (let dx = -20; dx <= 20; dx++) {
            arr[(cy + dy) * W + (cx + dx)] = Math.min(0.95, arr[(cy + dy) * W + (cx + dx)] + amp * Math.exp(-((dx / 14) ** 6) - ((dy / 5.5) ** 2)));
          }
        };
        [95, 160, 225, 290, 355].forEach(cx => put(c1, cx, 125, 0.42));
        [525, 590, 655, 720].forEach(cx => put(c1, cx, 125, 0.45));

        // Group 2 (View 2, stripped & reprobed uncut 10-lane strip: 5 lanes + glowing M at lane 6 + 4 lanes, NOT split in Step 2!)
        const H2 = 280;
        const w2 = new Float32Array(W * H2).fill(0.12);
        for (let y = 45; y < 225; y++) for (let x = 60; x < 730; x++) w2[y * W + x] = 0.86;
        for (const my of [75, 130, 195]) {
          for (let dy = -4; dy <= 4; dy++) for (let dx = -10; dx <= 10; dx++) w2[(my + dy) * W + (420 + dx)] = 0.28;
        }
        const c2 = new Float32Array(W * H2).fill(0.03);
        [95, 160, 225, 290, 355, 420, 485, 550, 615, 680].forEach(cx => put(c2, cx, 135, 0.48));

        BApp.S = null; BApp.images.clear(); BApp.analysis = {}; BApp.hist = []; BApp.future = [];
        await BApp.addFiles([
          { name: 'view1_white.tif', buffer: WBDemo.encodeTiff16({ width: W, height: H, data: w1 }) },
          { name: 'view1_chemi_1s.tif', buffer: WBDemo.encodeTiff16({ width: W, height: H, data: c1 }) },
          { name: 'view2_strip_white.tif', buffer: WBDemo.encodeTiff16({ width: W, height: H2, data: w2 }) },
          { name: 'view2_strip_chemi_1s.tif', buffer: WBDemo.encodeTiff16({ width: W, height: H2, data: c2 }) }
        ]);
        // Ensure 2 separate image groups (views) with their respective chemi + white-light pair
        if (BApp.S.blots.length === 1) {
          const ids2 = [...BApp.images.values()].filter(r => r.name.startsWith('view2_')).map(r => r.id);
          BApp.moveImages(ids2, 'new');
        }
        BApp.S.step = 2; await BApp.ensurePrepared();
        // Auto-column side-by-side short strips in View 1; intentionally force View 2 to stay unsplit in Step 2 so we test Step 3 post-hoc split!
        const assignedSide = BApp.autoAssignSideBySidePieces(BApp.S.blots[0]);
        BApp.setBlotSplit(BApp.S.blots[1], { mode: 'continuous' });
        const b0Splits = BApp.S.blots[0].pieces.map(p => ({ w: p.w, cx: p.cx, split: BApp.effectivePieceSplit(BApp.S.blots[0], p) }));
        BApp.makeBoxes();
        BApp.commit();
        const colsAfterMake = BApp.layoutColumns().map(c => ({ id: c.id, rows: BApp.rowsInColumn(c.id).map(r => ({ blot: r.blot, lanes: r.segs[0].lanes.length, tcol: r.targetColumnIndex })) }));
        UI.openStep(3);
        const g2Row = BApp.S.rows.find(r => r.blot === BApp.S.blots[1].id);
        // Ensure 10-lane lattice on View 2 uncut row so lane 6 is the internal Marker lane
        BApp.evenBox(g2Row, g2Row.segs[0], 10);
        g2Row.name = 'Stripped-GAPDH';
        BApp.selRow = g2Row.id;
        BApp.commit();
        return { g2RowId: g2Row.id, beforeRows: BApp.S.rows.length, assignedSide, b0Splits, colsAfterMake };
      });

      assert.equal(postHoc.assignedSide, 2, JSON.stringify(postHoc));

      // Use Step 3 UI button [data-act="splitcols"] -> popover -> split at lane 6!
      await page.evaluate(() => { const d = document.querySelector('#rowList .row-box-adv'); if (d) d.open = true; });
      await page.click('#rowList .row-item.sel [data-act="splitcols"], #rowList [data-act="splitcols"]');
      await page.fill('#splitRowLanesInput', '6');
      await page.click('#splitRowApply');

      const afterPostHoc = await page.evaluate(() => {
        const cols = BApp.layoutColumns();
        return {
          colCount: cols.length,
          col1: BApp.rowsInColumn(cols[0].id).map(r => ({ name: r.name, lanes: r.segs[0].lanes.length })),
          col2: BApp.rowsInColumn(cols[1].id).map(r => ({ name: r.name, lanes: r.segs[0].lanes.length }))
        };
      });
      assert.equal(afterPostHoc.colCount, 2, `colCount: ${JSON.stringify(afterPostHoc)}`);
      assert.equal(afterPostHoc.col1.length, 2, `col1: ${JSON.stringify(afterPostHoc)}`);
      assert.equal(afterPostHoc.col2.length, 2, `col2: ${JSON.stringify(afterPostHoc)}`);
      assert.deepEqual(afterPostHoc.col1.map(r => r.lanes), [5, 5]);
      assert.deepEqual(afterPostHoc.col2.map(r => r.lanes), [4, 4]);
      assert.equal(afterPostHoc.col2[1].name, 'Stripped-GAPDH');

      // Single Ctrl+Z restores the unsplit 10-lane row in View 2!
      await page.click('#btnUndo');
      const undoneCount = await page.evaluate(id => BApp.row(id)?.segs[0]?.lanes.length, postHoc.g2RowId);
      assert.equal(undoneCount, 10);
    });

    // 8. Custom Protein Name Library (rich runs + weight, quick chips auto-advance, whole-column panel save/apply/undo, IndexedDB & backup)
    await check('custom protein library saves formatted names and whole-column panels across tabs with single-step undo and bilingual UI', async () => {
      await page.evaluate(() => {
        BApp.S.step = 5;
        BApp.activeColumn = 'main';
        BApp.commit();
        UI.openStep(5);
      });
      const col1RowIds = await page.evaluate(() => BApp.rowsInColumn('main').filter(r => !r.hidden).map(r => r.id));
      assert(col1RowIds.length >= 2);

      // Open floating protein-name editor on first row in main column, format rich text + weight, save to library
      await page.evaluate(id => UI.openEd('rowname', id), col1RowIds[0]);
      assert(await page.locator('#protQuickBar').isVisible());
      await page.fill('#floatEd', 'p-AKT S473');
      await page.evaluate(() => {
        const box = document.getElementById('floatEd');
        box.focus();
        box.setSelectionRange(6, 10); // 'S473' -> superscript
      });
      await page.click('#fedBar button[data-format="sup"]');
      await page.selectOption('#fedWeight', '600');
      await page.click('#btnSaveProtName');
      await page.keyboard.press('Enter'); // commits row 0 and auto-opens row 1!

      // Now row 1 is open: type & save second protein, then test clicking a saved chip!
      await page.fill('#floatEd', 'Total AKT');
      await page.click('#btnSaveProtName');
      await page.keyboard.press('Escape');

      // Click row 1 again and click the saved '★ Total AKT' chip in #protQuickBar
      await page.evaluate(id => UI.openEd('rowname', id), col1RowIds[1]);
      await page.click('#protQuickBar .prot-chip:has-text("Total AKT")');

      // Open Protein Library dialog from #btnProteinLibrary, save current column as a panel
      assert(await page.locator('#btnProteinLibrary').isVisible());
      await page.click('#btnProteinLibrary');
      assert(await page.locator('#proteinLibDlg').isVisible());
      await page.fill('#protPanelTitle', 'AKT Signaling Panel');
      await page.click('#btnSaveCurrentPanel');

      // Bilingual check inside #proteinLibDlg and toolbar buttons (EN -> ZH -> EN)
      await page.evaluate(() => I18N.set('zh'));
      assert.match(await page.locator('#proteinLibDlg').innerText(), /整套蛋白组合/);
      assert.equal(await page.locator('#btnProteinLibrary').innerText(), '蛋白词库 ▾');
      assert.equal(await page.locator('#btnUnifyHeightFig').innerText(), '统一框高');
      await page.evaluate(() => I18N.set('en'));
      assert(!/[\u4e00-\u9fff]/.test(await page.locator('#proteinLibDlg').innerText()));
      assert.equal(await page.locator('#btnProteinLibrary').innerText(), 'Protein names ▾');
      assert.equal(await page.locator('#btnUnifyHeightFig').innerText(), 'Uniform height');
      await page.click('#protDlgDone');

      // Clear row names & formatting, then re-apply panel in 1 click and test 1-step Ctrl+Z undo!
      const beforeApplyExposure = await page.evaluate(() => {
        const vis = BApp.rowsInColumn('main').filter(r => !r.hidden);
        vis.forEach(r => { r.name = ''; delete r.nameRuns; delete r.weight; });
        BApp.commit();
        return vis.map(r => r.img);
      });

      await page.click('#btnProteinLibraryStep5');
      await page.click('#proteinLibDlg [data-apply-panel]');

      const afterPanel = await page.evaluate(() => {
        const vis = BApp.rowsInColumn('main').filter(r => !r.hidden);
        return {
          names: vis.map(r => r.name),
          runs0: vis[0].nameRuns,
          weight0: vis[0].weight,
          exposures: vis.map(r => r.img)
        };
      });
      assert.equal(afterPanel.names[0], 'p-AKT S473');
      assert.equal(afterPanel.names[1], 'Total AKT');
      assert.equal(afterPanel.weight0, 600);
      assert(Array.isArray(afterPanel.runs0) && afterPanel.runs0.some(r => r.script === 'sup' && r.text === 'S473'), JSON.stringify(afterPanel.runs0));
      assert.deepEqual(afterPanel.exposures, beforeApplyExposure, 'applying a protein panel must never alter row exposures');

      // Single Ctrl+Z undoes the whole panel application
      await page.click('#btnUndo');
      assert.deepEqual(await page.evaluate(() => BApp.rowsInColumn('main').filter(r => !r.hidden).map(r => r.name)), ['', '']);

      // Persistence across closed tab even when localStorage copy is removed (IndexedDB durable catalog) + JSON backup round-trip
      const backupJson = await page.evaluate(async () => {
        await ProteinNames.flush();
        const json = ProteinNames.exportBackupJson();
        localStorage.removeItem('blotfig.proteinLibrary');
        return json;
      });
      const other = await context.newPage();
      await other.goto(`${base}/index.html?lang=en`);
      await other.evaluate(() => ProteinNames.ready);
      const persisted = await other.evaluate(() => ({
        persistent: ProteinNames.persistent,
        names: ProteinNames.custom(),
        panels: ProteinNames.panels()
      }));
      assert.equal(persisted.persistent, true);
      assert(persisted.names.some(n => n.name === 'p-AKT S473' && n.weight === 600 && Array.isArray(n.nameRuns)));
      assert(persisted.panels.some(p => p.title === 'AKT Signaling Panel' && p.items.length === 2));
      const imported = await other.evaluate(raw => ProteinNames.importBackupJson(raw), backupJson);
      assert(imported.names >= 2 && imported.panels >= 1);
      await other.close();
    });

    // 9. Step 2 automatic internal Marker divider detection (zero manual clicks needed) + manual override & re-detect button
    await check('Step 2 automatically detects internal Marker dividers across multi-strip 7+M+4 blots while ignoring edge Markers and respecting manual override', async () => {
      const autoRes = await page.evaluate(async () => {
        // Build 3 tilted 7+M+4 strips (including narrow middle strip with only 1 faint prestained rung!), WITHOUT calling setBlotSplit or setPieceSplit!
        const W = 1040, H = 560;
        const leftXs = [95, 160, 225, 290, 355, 420, 485];
        const markerX = 560;
        const rightXs = [635, 700, 765, 830];
        const stripsDef = [
          { cy: 105, h: 120, angle: -2.0, rungs: [-32, 0, 30] },
          { cy: 275, h: 105, angle: 1.8, rungs: [6] },            // Only 1 faint rung in this narrow kDa strip!
          { cy: 445, h: 125, angle: -1.5, rungs: [-28, 22] }
        ];
        const white = new Float32Array(W * H).fill(0.11);
        const chemi = new Float32Array(W * H).fill(0.025);
        for (const st of stripsDef) {
          const rad = st.angle * Math.PI / 180, ca = Math.cos(rad), sa = Math.sin(rad);
          for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
            const dx = x - 480, dy = y - st.cy;
            const u = dx * ca + dy * sa, v = -dx * sa + dy * ca;
            if (Math.abs(u) <= 435 && Math.abs(v) <= st.h / 2) white[y * W + x] = 0.84;
          }
          for (const rv of st.rungs) {
            const uM = markerX - 480;
            for (let dv = -4; dv <= 4; dv++) for (let du = -13; du <= 13; du++) {
              const x = Math.round(480 + (uM + du) * ca - (rv + dv) * sa);
              const y = Math.round(st.cy + (uM + du) * sa + (rv + dv) * ca);
              if (x >= 0 && x < W && y >= 0 && y < H) white[y * W + x] = 0.34;
            }
          }
          const addBand = (laneX, amp) => {
            const uC = laneX - 480;
            for (let dv = -16; dv <= 16; dv++) for (let du = -22; du <= 22; du++) {
              const x = Math.round(480 + (uC + du) * ca - dv * sa);
              const y = Math.round(st.cy + (uC + du) * sa + dv * ca);
              if (x >= 0 && x < W && y >= 0 && y < H) {
                chemi[y * W + x] = Math.min(0.95, chemi[y * W + x] + amp * Math.exp(-((du / 15) ** 6) - ((dv / 5.5) ** 2)));
              }
            }
          };
          leftXs.forEach((lx, i) => addBand(lx, 0.36 + 0.03 * i));
          rightXs.forEach((rx, i) => addBand(rx, 0.40 + 0.04 * i));
        }

        BApp.S = null; BApp.images.clear(); BApp.analysis = {}; BApp.hist = []; BApp.future = [];
        await BApp.addFiles([
          { name: 'auto74_white.tif', buffer: WBDemo.encodeTiff16({ width: W, height: H, data: white }) },
          { name: 'auto74_chemi_2s.tif', buffer: WBDemo.encodeTiff16({ width: W, height: H, data: chemi }) }
        ]);
        // Advance to Step 2 with ZERO manual divider clicks!
        BApp.S.step = 2;
        await BApp.ensurePrepared();
        UI.openStep(2);
        const b = BApp.S.blots[0];
        const autoActive = BApp.blotSplitActive(b);
        const autoBanner = !!document.querySelector('.ps-auto-banner');
        const perStripDivs = b.pieces.map(pc => BApp.effectivePieceSplit(b, pc).dividers.length);
        return { autoActive, autoBanner, perStripDivs };
      });

      assert.equal(autoRes.autoActive, true, 'Step 2 automatically enabled internal Marker split mode');
      assert.equal(autoRes.autoBanner, true, 'Step 2 displays auto-detected Marker divider banner');
      assert.deepEqual(autoRes.perStripDivs, [1, 1, 1], 'All 3 strips (including 1-rung middle strip) automatically received internal Marker divider');

      // Test manual override: clicking Continuous clears dividers and does NOT re-impose them on reanalyze; clicking Auto-detect restores them!
      await page.click('#stripModeContinuous');
      assert.equal(await page.evaluate(() => {
        const b = BApp.S.blots[0];
        BApp.analyze(b);
        return BApp.blotSplitActive(b);
      }), false, 'Manual override to Continuous is respected across re-analysis');

      await page.click('#btnAutoDetectDividers');
      assert.deepEqual(await page.evaluate(() => BApp.S.blots[0].pieces.map(pc => BApp.effectivePieceSplit(BApp.S.blots[0], pc).dividers.length)), [1, 1, 1]);

      // Directly click Next (#next2) -> automatically generates 2 side-by-side columns (7 lanes left + 4 lanes right)!
      await page.click('#next2');
      await page.waitForFunction(() => BApp.S && BApp.S.step >= 3 && BApp.S.rows.length >= 6);
      const colsBuilt = await page.evaluate(() => {
        const cols = BApp.layoutColumns();
        return {
          colCount: cols.length,
          col1: BApp.rowsInColumn(cols[0].id).map(r => r.segs[0].lanes.length),
          col2: cols[1] ? BApp.rowsInColumn(cols[1].id).map(r => r.segs[0].lanes.length) : []
        };
      });
      assert.equal(colsBuilt.colCount, 2);
      assert.deepEqual(colsBuilt.col1, [7, 7, 7]);
      assert.deepEqual(colsBuilt.col2, [4, 4, 4]);
    });

    // 10. Unify-height popover has zero horizontal overflow / scrollbar in Chinese and English and narrow 1280px viewport
    await check('unify-crop-height popover fits cleanly with zero horizontal scrollbar in Chinese and English', async () => {
      await page.setViewportSize({ width: 1280, height: 800 });
      for (const lang of ['zh', 'en']) {
        await page.evaluate(l => { I18N.set(l); UI.openStep(3); }, lang);
        await page.click('#btnUnifyHeightStep3');
        const metrics = await page.evaluate(() => {
          const pop = document.getElementById('popover');
          const r = pop.getBoundingClientRect();
          const btn = document.getElementById('uhApply').getBoundingClientRect();
          return {
            clientWidth: pop.clientWidth,
            scrollWidth: pop.scrollWidth,
            left: r.left,
            right: r.right,
            vw: window.innerWidth,
            btnRight: btn.right,
            popRight: r.right
          };
        });
        assert(metrics.scrollWidth <= metrics.clientWidth + 1, `No horizontal scrollbar in ${lang}: ${JSON.stringify(metrics)}`);
        assert(metrics.left >= 4 && metrics.right <= metrics.vw - 4, `Popover stays inside viewport in ${lang}: ${JSON.stringify(metrics)}`);
        assert(metrics.btnRight <= metrics.popRight - 6, `Apply button is not clipped in ${lang}: ${JSON.stringify(metrics)}`);
        await page.click('#uhCancel');
      }
      await page.setViewportSize({ width: 1440, height: 900 });
    });

    // 11. Step 3 on-canvas floating toolbar (#boxFloatBar) + locked uniform lane spacing + double-click disabled
    await check('selected box shows on-canvas floating toolbar while double-click lane insertion is removed and lane dragging stays strictly equidistant', async () => {
      await page.evaluate(() => {
        I18N.set('zh');
        UI.openStep(3);
        const r = BApp.S.rows[0];
        BApp.selRow = r.id;
        BApp.selSeg = BApp.boxId(r.segs[0]);
        BApp.viewBlot = r.blot;
        BApp.viewImg = r.img;
        BApp.emit('select');
        View.fitRow(r);
      });
      assert(await page.locator('#boxFloatBar').isVisible(), 'On-canvas floating toolbar appears when a box is selected');
      const floatMetrics = await page.evaluate(() => {
        const fb = document.getElementById('boxFloatBar'), eb = document.getElementById('editorBox');
        const fr = fb.getBoundingClientRect(), er = eb.getBoundingClientRect();
        return { sw: fb.scrollWidth, cw: fb.clientWidth, inside: fr.left >= er.left && fr.right <= er.right + 1 && fr.top >= er.top && fr.bottom <= er.bottom + 1, textZh: fb.innerText };
      });
      assert(floatMetrics.sw <= floatMetrics.cw + 1, JSON.stringify(floatMetrics));
      assert(floatMetrics.inside, `Floating bar stays inside #editorBox: ${JSON.stringify(floatMetrics)}`);
      assert.match(floatMetrics.textZh, /泳道/);

      // Bilingual switch updates #boxFloatBar cleanly
      await page.evaluate(() => I18N.set('en'));
      assert(!/[\u4e00-\u9fff]/.test(await page.locator('#boxFloatBar').innerText()));

      // Adjust lane count (+ and -) and tilt directly on #boxFloatBar, then Ctrl+Z undo!
      const count0 = await page.evaluate(() => BApp.row(BApp.selRow).segs[0].lanes.length);
      await page.click('#bfLanePlus');
      assert.equal(await page.evaluate(() => BApp.row(BApp.selRow).segs[0].lanes.length), count0 + 1);
      await page.click('#btnUndo');
      assert.equal(await page.evaluate(() => BApp.row(BApp.selRow).segs[0].lanes.length), count0);

      await page.click('#boxFloatBar [data-bf-rot="0.2"]');
      const rotAfter = await page.evaluate(() => BApp.row(BApp.selRow).segs[0].rot);
      assert(Math.abs(rotAfter - 0.2) < 0.05);
      await page.click('#bfRotVal'); // reset to 0.0°
      assert.equal(await page.evaluate(() => BApp.row(BApp.selRow).segs[0].rot || 0), 0);

      // Double-clicking inside the selected box on canvas MUST NOT insert a stray unfixed lane!
      const probe0 = await page.evaluate(() => {
        const r = BApp.row(BApp.selRow), sg = r.segs[0];
        const pr = View.probe(r, sg);
        const cvRect = document.getElementById('editor').getBoundingClientRect();
        const midX = cvRect.left + (pr.lanes[1][0] + pr.lanes[2][0]) / 2;
        const midY = cvRect.top + pr.lanes[1][1];
        return { midX, midY, lanes: pr.lanes.map(p => [cvRect.left + p[0], cvRect.top + p[1]]) };
      });
      await page.mouse.dblclick(probe0.midX, probe0.midY);
      assert.equal(await page.evaluate(() => BApp.row(BApp.selRow).segs[0].lanes.length), count0, 'Double-clicking inside box must not add an unfixed lane');

      // Dragging a middle lane (even with Alt held!) translates the whole uniform grid; dragging an end lane scales uniformly — spacing stays strictly equal!
      const checkEquidistant = async label => {
        const gaps = await page.evaluate(() => {
          const us = BApp.row(BApp.selRow).segs[0].lanes.map(l => l.u);
          return us.slice(1).map((u, i) => u - us[i]);
        });
        const maxGap = Math.max(...gaps), minGap = Math.min(...gaps);
        assert(maxGap - minGap < 1e-4, `${label} must preserve strictly equal lane spacing: ${JSON.stringify(gaps)}`);
        return gaps[0];
      };
      const pitchBefore = await checkEquidistant('initial');

      // Middle-lane drag with Alt held -> translates uniformly without changing pitch or breaking equal spacing!
      const midLanePt = probe0.lanes[2];
      await page.keyboard.down('Alt');
      await page.mouse.move(midLanePt[0], midLanePt[1]);
      await page.mouse.down();
      await page.mouse.move(midLanePt[0] + 18, midLanePt[1], { steps: 5 });
      await page.mouse.up();
      await page.keyboard.up('Alt');
      const pitchAfterMidDrag = await checkEquidistant('Alt+drag middle lane');
      assert(Math.abs(pitchAfterMidDrag - pitchBefore) < 1e-3, 'Middle-lane drag translates comb while keeping pitch locked');

      // End-lane drag -> scales comb uniformly!
      const probe1 = await page.evaluate(() => {
        const r = BApp.row(BApp.selRow), sg = r.segs[0], pr = View.probe(r, sg), cvRect = document.getElementById('editor').getBoundingClientRect();
        return pr.lanes.map(p => [cvRect.left + p[0], cvRect.top + p[1]]);
      });
      const lastLanePt = probe1[probe1.length - 1];
      await page.mouse.move(lastLanePt[0], lastLanePt[1]);
      await page.mouse.down();
      await page.mouse.move(lastLanePt[0] + 24, lastLanePt[1], { steps: 5 });
      await page.mouse.up();
      const pitchAfterEndDrag = await checkEquidistant('drag end lane');
      assert(pitchAfterEndDrag > pitchBefore, 'End-lane drag scales uniform comb spacing evenly');
    });

    await check('Phase 1 Batch 1 suite ran with zero JavaScript page errors', async () => {
      assert.deepEqual(errors, []);
    });
  } finally {
    await context.close();
  }
  return results;
}
