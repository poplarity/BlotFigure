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
          document.getElementById('qCopy').click();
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
    });

    await check('Phase 1 Batch 1 suite ran with zero JavaScript page errors', async () => {
      assert.deepEqual(errors, []);
    });
  } finally {
    await context.close();
  }
  return results;
}
