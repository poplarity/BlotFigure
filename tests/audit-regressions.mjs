import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

/* Audit regression suite: input/import validation, modal focus/Escape, Step 1–5 & Quant UX invariants,
 * partial group quant plots & WYSIWYG, viewport-clamped popovers, friendly column labels, custom Marker
 * fallback, Step 2 unconstrained lane references & projection, preset application, sum_saturated stats,
 * carryRows center-containment, and inline history rename Escape handling. */
export async function auditRegressionChecks(browser, base) {
  const out = [];
  const check = async (name, fn) => {
    try { await fn(); out.push(['ok', name]); }
    catch (e) { out.push(['FAIL', name, e.message]); }
  };
  const errors = [], alerts = [];
  const watch = page => {
    page.on('pageerror', e => errors.push(e.message));
    page.on('console', m => { if (m.type() === 'error' && !/favicon/i.test(m.text())) errors.push('console: ' + m.text()); });
    page.on('dialog', d => { alerts.push(d.message()); d.accept().catch(() => {}); });
    return page;
  };
  const dismissNotice = async page => {
    if (await page.locator('#updateNoticeClose').isVisible().catch(() => false)) await page.click('#updateNoticeClose');
  };
  const setLang = async (page, want) => {
    for (let i = 0; i < 4; i++) {
      if (await page.evaluate(() => I18N.lang) === want) return;
      await page.evaluate(() => document.getElementById('btnLang').click());
      await page.waitForTimeout(260);
    }
    assert.equal(await page.evaluate(() => I18N.lang), want, 'language did not switch to ' + want);
  };
  const toastText = page => page.evaluate(() => [...document.querySelectorAll('#toasts > *, .toast')].map(e => (e.textContent || '').replace(/\s+/g, ' ').trim()).filter(Boolean).join(' | '));
  const canvasToPage = (page, pt) => page.evaluate(([x, y]) => {
    const cv = document.getElementById('editor'), r = cv.getBoundingClientRect();
    return [r.left + x * (r.width / cv.width), r.top + y * (r.height / cv.height)];
  }, pt);
  const dragDividerBy = async (page, pieceId, dx) => {
    const p = await page.evaluate(id => {
      const list = View.probeDivider().filter(q => q.id === id), d = list[0];
      return d ? { mid: d.mid, frac: d.frac } : null;
    }, pieceId);
    assert(p, 'no divider for piece ' + pieceId);
    const [x, y] = await canvasToPage(page, p.mid);
    await page.mouse.move(x, y); await page.mouse.down();
    await page.mouse.move(x + dx, y, { steps: Math.max(4, Math.round(Math.abs(dx) / 8)) });
    await page.mouse.up(); await page.waitForTimeout(300);
    return p.frac;
  };
  const ready = async (page, qs = 'demo=1&lang=en') => {
    await page.goto(base + '/index.html?' + qs);
    await page.waitForFunction(() => document.title.startsWith('READY '), null, { timeout: 180000 });
    await page.waitForTimeout(400);
    await dismissNotice(page);
  };

  // ---------- 1. Start page: corrupt/unsupported imports, validation, modal focus/nesting ----------
  {
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
    try {
      const page = watch(await ctx.newPage());
      await page.goto(base + '/index.html?lang=en');
      await page.waitForSelector('#btnCommunity');
      await dismissNotice(page);

      await check('unsupported/corrupt pictures report friendly toast and leave no ghost project', async () => {
        await page.evaluate(() => document.querySelectorAll('.toast').forEach(e => e.remove()));
        const a = await page.evaluate(async () => {
          const n = await UI.addFiles([new File(['hello'], 'notes.txt', { type: 'text/plain' })]);
          return { n, ghost: !!BApp.S, toast: [...document.querySelectorAll('.toast')].map(e => e.textContent).join('|'), busy: document.body.classList.contains('busy') };
        });
        assert.equal(a.ghost, false); assert.match(a.toast, /not supported pictures/); assert.equal(a.busy, false);
        await page.evaluate(() => document.querySelectorAll('.toast').forEach(e => e.remove()));
        const b = await page.evaluate(async () => {
          const n = await UI.addFiles([new File([new Uint8Array([1, 2, 3, 4, 5, 6, 7, 8])], 'broken.png', { type: 'image/png' })]);
          return { n, ghost: !!BApp.S, toast: [...document.querySelectorAll('.toast')].map(e => e.textContent).join('|'), busy: document.body.classList.contains('busy') };
        });
        assert.equal(b.ghost, false); assert.match(b.toast, /could not be read|damaged/i); assert.equal(b.busy, false);
        assert.equal(await page.locator('#emptyState:not(.hidden)').count(), 1);
      });

      await check('malformed Marker/preset/backup imports fail kindly and corrupt presets are ignored', async () => {
        const r = await page.evaluate(() => {
          const res = {}, before = ProteinLadders.custom().length;
          for (const [key, raw] of [['badJson', '{oops'], ['badShape', '{"not":"a ladder"}']]) {
            try { ProteinLadders.parseImport(raw, 'x.json'); res[key] = ''; } catch (e) { res[key] = e.message; }
          }
          res.sameLibrary = ProteinLadders.custom().length === before;
          res.presetErrors = [
            BApp.validatePreset(null),
            BApp.validatePreset({ name: '', style: {} }),
            BApp.validatePreset({ name: 'X', style: { fontPt: 99 } }),
            BApp.validatePreset({ name: 'X', style: { mmPerLane: 1 } }),
            BApp.validatePreset({ name: 'X', style: { dpi: 123 } })
          ];
          PrefStorage.setItem('blotfig.parameterPresets', JSON.stringify([{ id: 'bad', name: 'Bad', style: { fontPt: 999 } }]));
          PrefStorage.setItem('blotfig.defaultPresetId', 'bad');
          res.defaultIgnored = BApp.defaultPresetId();
          res.presetsIsArray = Array.isArray(BApp.presets());
          try { BApp.setDefaultPreset('bad'); res.setDefault = ''; } catch (e) { res.setDefault = e.message; }
          try { ProteinNames.importBackupJson('{bad'); res.backup = ''; } catch (e) { res.backup = e.message; }
          return res;
        });
        assert.match(r.badJson, /not valid JSON/i);
        assert.match(r.badShape, /No custom Marker/i);
        assert.equal(r.sameLibrary, true);
        assert(r.presetErrors.every(Boolean), JSON.stringify(r.presetErrors));
        assert.equal(r.defaultIgnored, null);
        assert.equal(r.presetsIsArray, true);
        assert(r.setDefault && /font size|incomplete/i.test(r.setDefault), r.setDefault);
        assert.match(r.backup, /not valid JSON/i);
        await page.evaluate(() => { localStorage.removeItem('blotfig.parameterPresets'); localStorage.removeItem('blotfig.defaultPresetId'); });
      });

      await check('modals trap Tab/Esc, nest cleanly, and preserve focus across language switch', async () => {
        await page.click('#btnFile'); await page.click('#btnPresets');
        await page.waitForSelector('#libraryDlg:not(.hidden)');
        await page.fill('#presetName', 'Draft preset');
        await page.locator('#presetImport').setInputFiles({ name: 'bad.json', mimeType: 'application/json', buffer: Buffer.from('{bad') });
        await page.waitForFunction(() => [...document.querySelectorAll('.toast')].some(e => /not valid JSON/i.test(e.textContent)));
        await page.focus('#presetName');
        await setLang(page, 'zh'); await setLang(page, 'en');
        const pState = await page.evaluate(() => ({
          open: !document.getElementById('libraryDlg').classList.contains('hidden'),
          name: document.getElementById('presetName')?.value,
          inDialog: document.getElementById('libraryDlg').contains(document.activeElement)
        }));
        assert.equal(pState.open, true); assert.equal(pState.name, 'Draft preset'); assert.equal(pState.inDialog, true);
        for (let i = 0; i < 8; i++) {
          await page.keyboard.press('Tab');
          assert(await page.evaluate(() => document.getElementById('libraryDlg').contains(document.activeElement)), 'Tab left preset dialog');
        }
        await page.keyboard.press('Escape'); await page.waitForTimeout(100);
        assert.equal(await page.evaluate(() => document.getElementById('libraryDlg').classList.contains('hidden')), true);

        // Community -> Feedback nesting + language switch focus fallback when link (no id) was focused
        await page.click('#btnCommunity'); await page.waitForSelector('#communityDlg:not(.hidden)');
        await page.click('#communityChoices [data-support="feedback"]');
        await page.waitForSelector('#feedbackDlg:not(.hidden)');
        await page.evaluate(() => document.querySelector('#feedbackDlg a[href*="github"]')?.focus());
        await setLang(page, 'zh'); await setLang(page, 'en');
        const fbFocus = await page.evaluate(() => ({
          inFeedback: document.getElementById('feedbackDlg').contains(document.activeElement),
          id: document.activeElement?.id || ''
        }));
        assert.equal(fbFocus.inFeedback, true, JSON.stringify(fbFocus));
        assert.equal(fbFocus.id, 'feedbackClose', JSON.stringify(fbFocus));
        await page.keyboard.press('Escape'); await page.waitForTimeout(80);
        assert(await page.evaluate(() => document.getElementById('feedbackDlg').classList.contains('hidden') && !document.getElementById('communityDlg').classList.contains('hidden')));
        await page.keyboard.press('Escape'); await page.waitForTimeout(80);
        assert(await page.evaluate(() => document.getElementById('communityDlg').classList.contains('hidden') && document.activeElement.id === 'btnCommunity'));

        // Help -> Updates nested
        await page.click('#btnHelp'); await page.waitForSelector('#helpDlg:not(.hidden)');
        await page.click('#btnHelpUpdates'); await page.waitForSelector('#updatesDlg:not(.hidden)');
        await page.keyboard.press('Escape'); await page.waitForTimeout(80);
        assert(await page.evaluate(() => document.getElementById('updatesDlg').classList.contains('hidden') && !document.getElementById('helpDlg').classList.contains('hidden')));
        await page.keyboard.press('Escape'); await page.waitForTimeout(80);
        assert(await page.evaluate(() => document.getElementById('helpDlg').classList.contains('hidden') && document.activeElement.id === 'btnHelp'));
      });
    } finally { await ctx.close(); }
  }

  // ---------- 2. Demo session: Steps 1-5, popovers, markers, presets, quant & multi-column ----------
  {
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, acceptDownloads: true });
    try {
      const page = watch(await ctx.newPage());
      await ready(page, 'demo=1&draft=1&lang=en');

      await check('Step 1 and Step 2 hide #figureToolbar and clear #figSize; Steps 3-5 show them', async () => {
        // Step 5 currently active on demo
        const s5 = await page.evaluate(() => ({
          tbHidden: document.getElementById('figureToolbar').classList.contains('hidden'),
          figSize: document.getElementById('figSize').textContent,
          want: (() => { const r = BRender.build(false); return `${(r.w / BApp.MM).toFixed(1)} × ${(r.h / BApp.MM).toFixed(1)} mm`; })()
        }));
        assert.equal(s5.tbHidden, false); assert.equal(s5.figSize, s5.want);
        // Language switch keeps #figSize identical
        await setLang(page, 'zh');
        assert.equal(await page.textContent('#figSize'), s5.want);
        await setLang(page, 'en');

        // Go to Step 1 (gallery mode) -> toolbar hidden & figSize empty
        await page.evaluate(() => UI.openStep(1)); await page.waitForTimeout(200);
        const s1 = await page.evaluate(() => ({
          gallery: document.body.classList.contains('gallery-mode'),
          tbVisible: getComputedStyle(document.getElementById('figureToolbar')).display !== 'none',
          figSize: document.getElementById('figSize').textContent
        }));
        assert.equal(s1.gallery, true); assert.equal(s1.tbVisible, false, JSON.stringify(s1)); assert.equal(s1.figSize, '');

        // Go to Step 2 -> toolbar hidden & figSize empty (no bogus 3.5 x 3.5 mm!)
        await page.evaluate(() => UI.openStep(2)); await page.waitForTimeout(250);
        const s2 = await page.evaluate(() => ({
          tbHidden: document.getElementById('figureToolbar').classList.contains('hidden'),
          figSize: document.getElementById('figSize').textContent
        }));
        assert.equal(s2.tbHidden, true, JSON.stringify(s2)); assert.equal(s2.figSize, '', JSON.stringify(s2));

        // Return to Step 5 -> toolbar & figSize restored
        await page.evaluate(() => UI.openStep(5)); await page.waitForTimeout(250);
        const back = await page.evaluate(() => ({
          tbHidden: document.getElementById('figureToolbar').classList.contains('hidden'),
          figSize: document.getElementById('figSize').textContent
        }));
        assert.equal(back.tbHidden, false); assert.equal(back.figSize, s5.want);
      });

      await check('history inline rename + Escape cancels in place without closing or reopening #libraryDlg', async () => {
        try {
          await page.click('#cacheStatus');
          await page.waitForSelector('#libraryDlg:not(.hidden) .rename-project', { timeout: 10000 });
          const origName = await page.locator('#libraryDlg .open-project').first().textContent();
          await page.locator('#libraryDlg .rename-project').first().click();
          const input = page.locator('#libraryDlg .project-info input').first();
          await input.waitFor({ state: 'visible', timeout: 5000 });
          await input.fill('Should Not Save');
          await page.keyboard.press('Escape');
          await page.waitForTimeout(250);
          const afterEsc = await page.evaluate(() => ({
            open: !document.getElementById('libraryDlg').classList.contains('hidden'),
            hasInput: !!document.querySelector('#libraryDlg .project-info input'),
            firstName: document.querySelector('#libraryDlg .open-project')?.textContent || ''
          }));
          assert.equal(afterEsc.open, true, 'First Escape must keep #libraryDlg open');
          assert.equal(afterEsc.hasInput, false, 'First Escape must cancel inline input');
          assert.equal(afterEsc.firstName, origName, 'First Escape must restore original project name');
          // Second Escape closes #libraryDlg cleanly and does NOT reopen it
          await page.keyboard.press('Escape');
          await page.waitForTimeout(300);
          assert.equal(await page.evaluate(() => document.getElementById('libraryDlg').classList.contains('hidden')), true);
        } finally {
          await page.evaluate(() => { const d = document.getElementById('libraryDlg'); if (d && !d.classList.contains('hidden')) d.querySelector('.dlg-x')?.click(); });
        }
      });

      await check('target-band arrow popover stays 100% inside viewport at 1440x900 and 1280x800', async () => {
        for (const [w, h] of [[1440, 900], [1280, 800]]) {
          await page.setViewportSize({ width: w, height: h });
          await page.waitForTimeout(200);
          // Place an arrow on the bottom-most row (worst case for bottom overflow)
          const popRect = await page.evaluate(() => {
            const rows = BApp.rowsInColumn('main').filter(r => !r.hidden);
            const last = rows[rows.length - 1];
            BApp.S.arrows = [];
            BApp.addArrow(last, last.segs[0].vc);
            BApp.commit();
            const g = document.querySelector('#preview g[data-edit="arrow"]');
            g.dispatchEvent(new MouseEvent('click', { bubbles: true }));
            const pop = document.getElementById('popover');
            const pr = pop.getBoundingClientRect();
            const ok = document.getElementById('paOk')?.getBoundingClientRect();
            return {
              open: !pop.classList.contains('hidden'),
              top: pr.top, bottom: pr.bottom, left: pr.left, right: pr.right,
              okBottom: ok ? ok.bottom : 99999, okVisible: !!(ok && ok.height > 0 && ok.bottom <= innerHeight),
              vh: innerHeight, vw: innerWidth
            };
          });
          assert.equal(popRect.open, true, `${w}x${h}: arrow popover did not open`);
          assert(popRect.top >= 0 && popRect.bottom <= popRect.vh + 1, `${w}x${h}: popover overflowed vertically: ${JSON.stringify(popRect)}`);
          assert(popRect.left >= 0 && popRect.right <= popRect.vw + 1, `${w}x${h}: popover overflowed horizontally: ${JSON.stringify(popRect)}`);
          assert.equal(popRect.okVisible, true, `${w}x${h}: #paOk not visible inside viewport: ${JSON.stringify(popRect)}`);
          await page.click('#paOk');
          await page.waitForTimeout(100);
        }
        await page.setViewportSize({ width: 1440, height: 900 });
        await page.evaluate(() => { BApp.S.arrows = []; BApp.commit(); });
      });

      await check('deleting an in-use custom Marker falls back to starred/default built-in ladder (never null)', async () => {
        const res = await page.evaluate(() => {
          const prevFavs = ProteinLadders.favorites();
          const lad = ProteinLadders.saveCustom('Audit Temp Marker 10-180', [180, 100, 50, 25, 10]);
          ProteinLadders.setFavorites(['pr26616']);
          BApp.S.blots.forEach(b => BApp.setLadder(b, lad.id));
          BApp.commit();
          ProteinLadders.deleteCustom(lad.id);
          BApp.purgeDeletedLadder(lad.id);
          const withFav = BApp.S.blots.map(b => b.ladderId);

          // Also test when no favorites exist -> falls back to built-in default (non-null, valid built-in)
          const lad2 = ProteinLadders.saveCustom('Audit Temp Marker 2', [250, 100, 50, 15]);
          ProteinLadders.setFavorites([]);
          BApp.S.blots.forEach(b => BApp.setLadder(b, lad2.id));
          BApp.commit();
          ProteinLadders.deleteCustom(lad2.id);
          BApp.purgeDeletedLadder(lad2.id);
          const withoutFav = BApp.S.blots.map(b => b.ladderId);
          const validBuiltIn = withoutFav.every(id => !!id && !!ProteinLadders.get(id) && !ProteinLadders.get(id).custom);
          ProteinLadders.setFavorites(prevFavs);
          return { withFav, withoutFav, validBuiltIn };
        });
        assert(res.withFav.every(id => id === 'pr26616'), 'Should fall back to starred built-in ladder: ' + JSON.stringify(res));
        assert.equal(res.validBuiltIn, true, 'Should fall back to default built-in ladder, never null: ' + JSON.stringify(res));
      });

      await check('App.applyPreset applies preset Marker model even when b.ladderId is already set', async () => {
        const r = await page.evaluate(() => {
          BApp.S.blots.forEach(b => BApp.setLadder(b, 'br_pp'));
          BApp.commit();
          const p = BApp.savePreset('Audit Preset Marker', { style: BApp.defaultStyle(), ladderId: 'pr26616' });
          BApp.applyPreset(p);
          const afterApply = BApp.S.blots.map(b => b.ladderId);
          // Meanwhile applyDefaultPresetOnCreate preserves already-assigned ladderId
          BApp.setDefaultPreset(p.id);
          BApp.S.blots.forEach(b => { b.ladderId = 'neb7719'; });
          BApp.applyDefaultPresetOnCreate();
          const afterCreate = BApp.S.blots.map(b => b.ladderId);
          BApp.deletePreset(p.id);
          return { afterApply, afterCreate };
        });
        assert(r.afterApply.every(id => id === 'pr26616'), 'Explicit applyPreset must update blot ladderId: ' + JSON.stringify(r));
        assert(r.afterCreate.every(id => id === 'neb7719'), 'applyDefaultPresetOnCreate must preserve existing ladderId: ' + JSON.stringify(r));
      });

      await check('partial Group Line in Quant renders cleanly, highlights Quant pill, exports SVG/PNG & matches UI language (WYSIWYG)', async () => {
        try {
          // Set partial group: lanes 2-4 grouped, lanes 1 and 5-9 ungrouped
          await page.evaluate(() => {
            const rows = BApp.rowsInColumn('main').filter(r => !r.hidden);
            rows[0].name = 'GAPDH';
            rows[1].name = 'p-AKT';
            BApp.columnData('main').groups = [{ from: 2, to: 4, text: 'Treated' }];
            BApp.setQuant({ method: 'control', controlRow: rows[0].id, sampleUnit: 'independent', targets: [rows[1].id] });
            BApp.commit();
          });
          await page.click('#btnTopQuant');
          await page.waitForFunction(() => document.body.classList.contains('quant-mode'), null, { timeout: 8000 });
          await page.waitForTimeout(300);
          const pillOn = await page.evaluate(() => document.getElementById('btnTopQuant').classList.contains('on'));
          assert.equal(pillOn, true, 'Top Quant pill must be highlighted');

          await page.click('#qPlotShow');
          await page.waitForSelector('#qChartBox svg .q-plot-point');
          const enPlot = await page.evaluate(() => {
            const svg = document.querySelector('#qChartBox svg')?.outerHTML || '';
            return { hasTreated: svg.includes('Treated'), hasUngrouped: svg.includes('Ungrouped'), pts: document.querySelectorAll('#qChartBox .q-plot-point').length };
          });
          assert.equal(enPlot.hasTreated, true, JSON.stringify(enPlot));
          assert.equal(enPlot.hasUngrouped, true, JSON.stringify(enPlot));
          assert(enPlot.pts >= 5, JSON.stringify(enPlot));

          // Switch to Chinese -> both preview and exported SVG match Chinese (WYSIWYG)
          await setLang(page, 'zh');
          await page.waitForTimeout(300);
          const zhPreview = await page.evaluate(() => document.querySelector('#qChartBox svg')?.outerHTML || '');
          assert(zhPreview.includes('未分组') && zhPreview.includes('定量 Western blot 图'), 'ZH preview should be Chinese');
          const dlSvg = page.waitForEvent('download');
          await page.click('#qPlotSVG');
          const svgText = await readFile(await (await dlSvg).path(), 'utf8');
          assert(svgText.includes('未分组') && svgText.includes('定量 Western blot 图'), 'Exported SVG must match ZH preview (WYSIWYG)');
          const dlPng = page.waitForEvent('download');
          await page.click('#qPlotPNG');
          const pngBytes = await readFile(await (await dlPng).path());
          assert(pngBytes.length > 500 && pngBytes[0] === 0x89 && pngBytes[1] === 0x50, 'Exported PNG must be valid PNG');

          // Check Quant ROI Editor Chinese labels (distinct 整排 vs 看全排) + language switch keeps draft/focus with ZERO duplicate #qRoiDialog
          await page.click('#qEditRoi');
          await page.waitForSelector('#qRoiDialog[open]');
          const roiLabels = await page.evaluate(() => ({
            rowTool: document.querySelector('#qRoiToolSeg [data-roi-tool="row"]')?.textContent?.trim(),
            fitBtn: document.getElementById('qRoiFit')?.textContent?.trim()
          }));
          assert.equal(roiLabels.rowTool, '整排', JSON.stringify(roiLabels));
          assert.equal(roiLabels.fitBtn, '看全排', JSON.stringify(roiLabels));
          const w0 = await page.inputValue('#qRoiWidth');
          const w1 = String(Math.max(4, Math.round(+w0) + 4));
          await page.fill('#qRoiWidth', w1); await page.focus('#qRoiWidth');
          await page.evaluate(() => {
            window.__maxRoiDialogs = document.querySelectorAll('#qRoiDialog').length;
            window.__roiObs = new MutationObserver(() => {
              window.__maxRoiDialogs = Math.max(window.__maxRoiDialogs, document.querySelectorAll('#qRoiDialog').length);
            });
            window.__roiObs.observe(document.body, { childList: true });
          });
          await setLang(page, 'en'); await page.waitForTimeout(350);
          const roiEn = await page.evaluate(() => {
            window.__roiObs?.disconnect();
            return {
              open: !!document.querySelector('#qRoiDialog[open]'),
              count: document.querySelectorAll('#qRoiDialog').length,
              maxCount: window.__maxRoiDialogs,
              w: document.getElementById('qRoiWidth')?.value,
              fit: document.getElementById('qRoiFit')?.textContent?.trim(),
              inDlg: document.getElementById('qRoiDialog')?.contains(document.activeElement)
            };
          });
          assert.equal(roiEn.open, true); assert.equal(roiEn.count, 1); assert.equal(roiEn.maxCount, 1, 'retranslate() must never have 2 #qRoiDialog nodes even for 1 tick');
          assert.equal(roiEn.w, w1); assert.equal(roiEn.fit, 'Fit row'); assert.equal(roiEn.inDlg, true);
          await page.keyboard.press('Escape'); await page.waitForTimeout(250);
          assert.equal(await page.evaluate(() => document.activeElement?.id), 'qEditRoi');

          // Figure lane numbering consistency when Lane 1 is hidden (wait for qSchedule rAF!)
          const laneCheck = await page.evaluate(async () => {
            BApp.columnData('main').lanes[0].hidden = true;
            BApp.commit();
            await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
            const blk = BApp.quantData()[0];
            const target = blk.rows.find(e => e.target);
            const plot = WBQuantPlot.render([blk], { row: target.row.id });
            const ths = [...document.querySelectorAll('#qTableWrap thead th')].slice(1).map(e => e.textContent.trim());
            const rawThs = [...document.querySelectorAll('#qRawTable thead th')].slice(1).map(e => e.textContent.trim());
            const firstPointName = plot.panels[0].result.buckets.flatMap(b => b.points)[0]?.name || '';
            BApp.columnData('main').lanes[0].hidden = false;
            BApp.commit();
            await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
            return { firstLane: blk.lanes[0], ths0: ths[0], rawThs0: rawThs[0], firstPointName };
          });
          assert.equal(laneCheck.firstLane, 2, JSON.stringify(laneCheck));
          assert.equal(laneCheck.ths0, '2', JSON.stringify(laneCheck));
          assert.equal(laneCheck.rawThs0, '2', JSON.stringify(laneCheck));
          assert.match(laneCheck.firstPointName, /Lane 2|2/, JSON.stringify(laneCheck));
        } finally {
          if (await page.evaluate(() => document.body.classList.contains('quant-mode'))) {
            await page.click('#qBack'); await page.waitForTimeout(250);
          }
        }
      });

      await check('multi-column Quant UI uses friendly column labels (ZERO main or col... IDs)', async () => {
        await page.evaluate(() => {
          const c2 = BApp.addColumn();
          const vis = BApp.rowsInColumn('main').filter(r => !r.hidden);
          vis.slice(3).forEach(r => BApp.moveToColumn(r, c2.id));
          BApp.commit();
        });
        await page.click('#btnTopQuant');
        await page.waitForFunction(() => document.body.classList.contains('quant-mode'), null, { timeout: 8000 });
        await page.waitForTimeout(250);
        const enTexts = await page.evaluate(() => ({
          ctrl: [...document.querySelectorAll('#qControl option')].map(o => o.textContent).join(' | '),
          refs: document.getElementById('qReferences')?.textContent || '',
          targets: document.getElementById('qTargets')?.textContent || '',
          tableCaps: [...document.querySelectorAll('#qTableWrap caption')].map(c => c.textContent).join(' | '),
          rawCaps: [...document.querySelectorAll('#qRawTable caption')].map(c => c.textContent).join(' | ')
        }));
        for (const [k, v] of Object.entries(enTexts)) {
          assert(!/\bmain\b|\bcol(?=[a-z0-9]*\d)[a-z0-9]{3,}\b/.test(v), `Raw column ID leaked in EN ${k}: ${v}`);
        }
        assert(/Column 1/.test(enTexts.ctrl) && /Column 2/.test(enTexts.ctrl), enTexts.ctrl);
        assert(/Column 1/.test(enTexts.tableCaps) && /Column 2/.test(enTexts.tableCaps), enTexts.tableCaps);

        // Verify multi-column Quant CSV uses friendly column labels (ZERO main or col... internal IDs)
        const dlCsvEn = page.waitForEvent('download');
        await page.click('#qCsv');
        const csvEn = (await readFile(await (await dlCsvEn).path(), 'utf8')).replace(/^\uFEFF/, '');
        const colRowsEn = csvEn.split(/\r?\n/).filter(l => l.startsWith('layout column,'));
        assert.equal(colRowsEn.length, 2, 'Expected 2 layout column rows in CSV: ' + JSON.stringify(colRowsEn));
        assert(colRowsEn.some(l => l.startsWith('layout column,Column 1')), colRowsEn.join('\n'));
        assert(colRowsEn.some(l => l.startsWith('layout column,Column 2')), colRowsEn.join('\n'));
        assert(!colRowsEn.some(l => /layout column,(main|col[a-z0-9]+)/.test(l)), 'Raw column ID leaked in CSV: ' + colRowsEn.join('\n'));

        await setLang(page, 'zh'); await page.waitForTimeout(250);
        const zhTexts = await page.evaluate(() => ({
          ctrl: [...document.querySelectorAll('#qControl option')].map(o => o.textContent).join(' | '),
          tableCaps: [...document.querySelectorAll('#qTableWrap caption')].map(c => c.textContent).join(' | ')
        }));
        assert(/第 1 列/.test(zhTexts.ctrl) && /第 2 列/.test(zhTexts.ctrl), zhTexts.ctrl);
        assert(/第 1 列/.test(zhTexts.tableCaps) && /第 2 列/.test(zhTexts.tableCaps), zhTexts.tableCaps);
        assert(!/\bmain\b|\bcol(?=[a-z0-9]*\d)[a-z0-9]{3,}\b/.test(zhTexts.ctrl + ' ' + zhTexts.tableCaps));

        const dlCsvZh = page.waitForEvent('download');
        await page.click('#qCsv');
        const csvZh = (await readFile(await (await dlCsvZh).path(), 'utf8')).replace(/^\uFEFF/, '');
        const colRowsZh = csvZh.split(/\r?\n/).filter(l => l.startsWith('layout column,'));
        assert.equal(colRowsZh.length, 2, 'Expected 2 ZH layout column rows in CSV: ' + JSON.stringify(colRowsZh));
        assert(colRowsZh.some(l => l.startsWith('layout column,第 1 列')) && colRowsZh.some(l => l.startsWith('layout column,第 2 列')), colRowsZh.join('\n'));

        await setLang(page, 'en');
        await page.click('#qBack'); await page.waitForTimeout(200);
        // Check Step 5 2-column rowtag/row-menu zero overlap with bands (<image>), protein names/kDa (<text>), and each other at 1440x900 & 1280x800
        await page.evaluate(() => {
          const rows = BApp.S.rows.filter(r => !r.hidden);
          ['p-AKT', 'AKT', 'p-ERK', 'GAPDH', 'Tubulin'].forEach((nm, i) => { if (rows[i]) rows[i].name = nm; });
          BApp.commit();
        });
        for (const [w, h] of [[1440, 900], [1280, 800]]) {
          await page.setViewportSize({ width: w, height: h });
          await page.waitForTimeout(220);
          const ov = await page.evaluate(() => {
            const controls = [...document.querySelectorAll('#preview .prev-ov .rowtag, #preview .prev-ov .row-menu')].map(el => ({
              cls: el.className, row: el.dataset.row, r: el.getBoundingClientRect()
            }));
            const imgs = [...document.querySelectorAll('#preview svg image')].map(el => el.getBoundingClientRect());
            const texts = [...document.querySelectorAll('#preview svg text')].map(el => ({ txt: el.textContent, r: el.getBoundingClientRect() }));
            const area = (a, b) => Math.max(0, Math.min(a.right, b.right) - Math.max(a.left, b.left)) * Math.max(0, Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top));
            const imgHits = [], textHits = [], pairHits = [];
            for (const c of controls) {
              for (const im of imgs) if (area(c.r, im) > 0.5) imgHits.push(`${c.cls}[${c.row}]`);
              for (const tx of texts) if (area(c.r, tx.r) > 0.5) textHits.push(`${c.cls}[${c.row}] vs "${tx.txt}"`);
            }
            for (let i = 0; i < controls.length; i++) for (let j = i + 1; j < controls.length; j++) {
              if (area(controls[i].r, controls[j].r) > 0.5) pairHits.push(`${controls[i].cls}[${controls[i].row}] vs ${controls[j].cls}[${controls[j].row}]`);
            }
            return { n: controls.length, imgHits, textHits, pairHits };
          });
          assert(ov.n >= 8, `${w}x${h}: expected controls for all rows: ${JSON.stringify(ov)}`);
          assert.deepEqual(ov.imgHits, [], `${w}x${h}: rowtag/row-menu overlapped blot bands: ${JSON.stringify(ov.imgHits)}`);
          assert.deepEqual(ov.textHits, [], `${w}x${h}: rowtag/row-menu overlapped SVG text: ${JSON.stringify(ov.textHits)}`);
          assert.deepEqual(ov.pairHits, [], `${w}x${h}: rowtag/row-menu overlapped each other: ${JSON.stringify(ov.pairHits)}`);
        }
        await page.setViewportSize({ width: 1440, height: 900 });
        await page.waitForTimeout(150);

        // Collapse back to 1 column
        await page.evaluate(() => {
          BApp.layoutColumns().slice(1).forEach(c => {
            BApp.rowsInColumn(c.id).slice().forEach(r => BApp.moveToColumn(r, 'main'));
            BApp.removeColumn(c.id);
          });
          BApp.commit();
        });
      });

      await check('control_weak and total_weak set laneWeak, preserve weak_signal, and render weak badge/tooltip/detail/plot', async () => {
        try {
          const res = await page.evaluate(async () => {
            const savedQuant = JSON.parse(JSON.stringify(BApp.S.quant));
            const origQuantify = WB.quantify;
            const origTotalSig = WB.totalSignal;
            try {
              const rows = BApp.rowsInColumn('main').filter(r => !r.hidden);
              const ctrlRow = rows[0], tgtRow = rows[1];
              ctrlRow.name = 'GAPDH'; tgtRow.name = 'p-AKT';
              const ctrlImg = BApp.images.get(ctrlRow.img), tgtImg = BApp.images.get(tgtRow.img);
              const ctrlSpec0 = BApp.quantLaneSpec(ctrlRow, BApp.columns('main').src[0].find(Boolean), ctrlImg);
              const tgtSpec0 = BApp.quantLaneSpec(tgtRow, BApp.columns('main').src[1].find(Boolean), tgtImg);
              const isSpecRow = (specs, ref) => {
                const s0 = specs.find(Boolean);
                return !!(s0 && ref && s0.F && ref.F && Math.abs(s0.F.oy - ref.F.oy) < 3);
              };
              const TOTAL_TAG = { __mockTotal: true };
              WB.totalSignal = () => TOTAL_TAG;
              // Control row: lanes 0 & 1 weak (snr=1.5). Target row: lane 0 strong, lane 1 ALSO weak (snr=1.4). Total: lane 2 weak.
              WB.quantify = (img, sig, specs) => {
                if (sig === TOTAL_TAG) {
                  return specs.map((sp, i) => sp ? {
                    volume: i === 2 ? 10 : 300, quantifiable: true, saturated: false, bgSaturated: false, weak: i === 2, snr: i === 2 ? 1.6 : 25, excludedFrac: 0
                  } : null);
                }
                const isCtrl = isSpecRow(specs, ctrlSpec0), isTgt = isSpecRow(specs, tgtSpec0);
                return specs.map((sp, i) => {
                  if (!sp) return null;
                  if (isCtrl) {
                    const weak = i === 0 || i === 1;
                    return { volume: weak ? 12 : 200, quantifiable: true, saturated: false, bgSaturated: false, weak, snr: weak ? 1.5 : 22, excludedFrac: 0 };
                  }
                  if (isTgt) {
                    const weak = i === 1;
                    return { volume: weak ? 15 : 180, quantifiable: true, saturated: false, bgSaturated: false, weak, snr: weak ? 1.4 : 20, excludedFrac: 0 };
                  }
                  return { volume: 160, quantifiable: true, saturated: false, bgSaturated: false, weak: false, snr: 18, excludedFrac: 0 };
                });
              };
              BApp.setQuant({ method: 'control', controlRow: ctrlRow.id, targets: [tgtRow.id] });
              BApp.commit();
              const blk = BApp.quantData()[0];
              const tgt = blk.rows.find(e => e.row.id === tgtRow.id);
              const plot = WBQuantPlot.render([blk], { row: tgtRow.id, scale: 'norm' });
              // Open Quant workbench, click tgtRow so #qDetail shows it, and inspect real DOM table/tooltip/detail
              document.getElementById('btnTopQuant').click();
              await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
              document.querySelector(`#qTableWrap tr[data-row="${tgtRow.id}"]`)?.click();
              await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
              const tr = document.querySelector(`#qTableWrap tr[data-row="${tgtRow.id}"]`);
              const td0 = tr?.querySelector('td.qnc[data-lane="1"]');
              const detailWeak = [...document.querySelectorAll('#qDetail .qd-weak')].map(e => e.textContent);
              // Also verify total_weak sets laneWeak=true
              BApp.setQuant({ method: 'total', totalImage: tgtRow.img, targets: [tgtRow.id] });
              const totRow = BApp.quantData()[0].rows.find(e => e.row.id === tgtRow.id);
              return {
                flags0: tgt.warningFlags[0],
                flags1: tgt.warningFlags[1],
                laneWeak0: tgt.laneWeak[0],
                laneWeak1: tgt.laneWeak[1],
                laneWeak2: tgt.laneWeak[2],
                td0HasWeakClass: td0?.classList.contains('qweak'),
                td0HasBadge: !!td0?.querySelector('.qbadge.weak'),
                td0Title: td0?.getAttribute('title') || '',
                detailWeak,
                plotHasWeak: /q-plot-point-weak/.test(plot.svg),
                totalFlags2: totRow.warningFlags[2],
                totalLaneWeak2: totRow.laneWeak[2]
              };
            } finally {
              WB.quantify = origQuantify;
              WB.totalSignal = origTotalSig;
              BApp.S.quant = savedQuant;
              BApp.commit();
            }
          });
          assert(res.flags0.includes('control_weak'), JSON.stringify(res));
          assert(res.flags1.includes('control_weak') && res.flags1.includes('weak_signal'), 'Both control_weak and weak_signal must be recorded when both are weak: ' + JSON.stringify(res));
          assert.equal(res.laneWeak0, true, 'control_weak must set laneWeak=true: ' + JSON.stringify(res));
          assert.equal(res.laneWeak1, true, JSON.stringify(res));
          assert.equal(res.laneWeak2, false, JSON.stringify(res));
          assert.equal(res.td0HasWeakClass, true, JSON.stringify(res));
          assert.equal(res.td0HasBadge, true, JSON.stringify(res));
          assert(/loading-control lane is very weak|内参泳道信号极弱/i.test(res.td0Title), JSON.stringify(res));
          assert(res.detailWeak.some(t => /loading-control lane is very weak|内参泳道信号极弱/i.test(t)), JSON.stringify(res));
          assert.equal(res.plotHasWeak, true, JSON.stringify(res));
          assert(res.totalFlags2.includes('total_weak') && res.totalLaneWeak2 === true, 'total_weak must set laneWeak=true: ' + JSON.stringify(res));
        } finally {
          if (await page.evaluate(() => document.body.classList.contains('quant-mode'))) {
            await page.click('#qBack'); await page.waitForTimeout(200);
          }
        }
      });

      await check('Step 1 gallery coach flashes #galleryDone, EN raw header shows full White Marker, popovers keep Colour inline, and Help matches Lines/spacing label', async () => {
        // P2 #6: Step 1 gallery mode coach click flashes visible #galleryDone (not hidden #next1)
        await page.evaluate(() => UI.openStep(1)); await page.waitForTimeout(200);
        await page.click('#coach'); await page.waitForTimeout(80);
        const coachStep1 = await page.evaluate(() => ({
          gdVisible: document.getElementById('galleryDone')?.getClientRects().length > 0,
          gdFlash: document.getElementById('galleryDone')?.classList.contains('flash'),
          next1Flash: document.getElementById('next1')?.classList.contains('flash')
        }));
        assert.equal(coachStep1.gdVisible, true, JSON.stringify(coachStep1));
        assert.equal(coachStep1.gdFlash, true, 'Step 1 coach must flash visible #galleryDone: ' + JSON.stringify(coachStep1));
        assert.equal(coachStep1.next1Flash, false, JSON.stringify(coachStep1));
        await page.evaluate(() => UI.openStep(5)); await page.waitForTimeout(200);

        // P2 #8: EN Step 5 raw header at 1440x900 shows complete "White Marker" without clipping, and 0 overflow at 1280x800
        await setLang(page, 'en');
        await page.setViewportSize({ width: 1440, height: 900 }); await page.waitForTimeout(180);
        const rawEn1440 = await page.evaluate(() => {
          const h = document.querySelector('#rawCol > .col-head');
          const tabs = document.getElementById('imgTabs');
          const mkBtn = [...tabs.querySelectorAll('button')].find(b => /White.*Marker/i.test(b.textContent));
          const tr = tabs.getBoundingClientRect(), br = mkBtn?.getBoundingClientRect();
          return {
            headOverflow: h.scrollWidth - h.clientWidth,
            tabsOverflow: tabs.scrollWidth - tabs.clientWidth,
            mkFound: !!mkBtn,
            mkFullyInside: !!(br && br.right <= tr.right + 1 && br.left >= tr.left - 1)
          };
        });
        assert(rawEn1440.headOverflow <= 1, '1440x900 EN raw header overflowed: ' + JSON.stringify(rawEn1440));
        assert(rawEn1440.tabsOverflow <= 1 && rawEn1440.mkFound && rawEn1440.mkFullyInside, '1440x900 EN "White Marker" clipped: ' + JSON.stringify(rawEn1440));

        await page.setViewportSize({ width: 1280, height: 800 }); await page.waitForTimeout(180);
        const rawEn1280 = await page.evaluate(() => {
          const h = document.querySelector('#rawCol > .col-head');
          return { headOverflow: h.scrollWidth - h.clientWidth };
        });
        assert(rawEn1280.headOverflow <= 1, '1280x800 EN raw header overflowed: ' + JSON.stringify(rawEn1280));

        // P2 #9: Arrow & Bracket popovers keep Colour label inline beside its <select> (never wrapped above)
        await setLang(page, 'zh'); await page.waitForTimeout(180);
        const popAlign = await page.evaluate(() => {
          const rows = BApp.rowsInColumn('main').filter(r => !r.hidden);
          BApp.S.arrows = []; BApp.S.brackets = [];
          BApp.addArrow(rows[0], rows[0].segs[0].vc);
          BApp.addBracket(rows[0].id, 0, rows[0].id, 1);
          BApp.commit();
          const measureColorRow = (editKind, selId) => {
            document.querySelector(`#preview g[data-edit="${editKind}"]`).dispatchEvent(new MouseEvent('click', { bubbles: true }));
            const sel = document.getElementById(selId), lbl = sel?.closest('label');
            const sr = sel.getBoundingClientRect(), lr = lbl.getBoundingClientRect();
            const ok = Math.abs((sr.top + sr.bottom) / 2 - (lr.top + lr.bottom) / 2) <= 4 && lr.height <= sr.height + 8;
            document.querySelector('#popover .primary')?.click();
            return { ok, lrH: Math.round(lr.height), srH: Math.round(sr.height) };
          };
          const arrow = measureColorRow('arrow', 'paColor');
          const bracket = measureColorRow('bracket', 'pbColor');
          BApp.S.arrows = []; BApp.S.brackets = []; BApp.commit();
          return { arrow, bracket };
        });
        assert.equal(popAlign.arrow.ok, true, 'Arrow popover colour label wrapped above select: ' + JSON.stringify(popAlign.arrow));
        assert.equal(popAlign.bracket.ok, true, 'Bracket popover colour label wrapped above select: ' + JSON.stringify(popAlign.bracket));

        // P2 #10: Help dialog uses updated "线条、间距与更多版式" / "Lines, spacing & more"
        const helpZh = await page.textContent('#helpDlg');
        assert(helpZh.includes('线条、间距与更多版式') && !helpZh.includes('"更多版式"'), 'ZH Help dialog stale label');
        await setLang(page, 'en'); await page.waitForTimeout(150);
        const helpEn = await page.textContent('#helpDlg');
        assert(helpEn.includes('Lines, spacing & more') && !helpEn.includes('"More layout"'), 'EN Help dialog stale label');
        await page.setViewportSize({ width: 1440, height: 900 });
      });

      await check('sum_saturated remains excluded from default group mean/SD unless includeSaturatedInStats is enabled', async () => {
        const res = await page.evaluate(() => {
          const savedQuant = JSON.parse(JSON.stringify(BApp.S.quant));
          const savedGroups = JSON.parse(JSON.stringify(BApp.columnData('main').groups || []));
          const origQuantify = WB.quantify;
          try {
            const blk0 = BApp.quantData()[0];
            const target = blk0.rows[0];
            BApp.columnData('main').groups = [{ from: 1, to: 3, text: 'G1' }, { from: 4, to: 6, text: 'G2' }];
            // Lane 0 is saturated, lanes 1..5 are unsaturated -> lanes 1..5 get sum_saturated flag
            WB.quantify = (img, sig, specs) => specs.map((sp, i) => sp ? {
              volume: 100 * (i + 1), quantifiable: true, saturated: i === 0, bgSaturated: false,
              weak: false, snr: 20, excludedFrac: i === 0 ? 0.15 : 0
            } : null);
            BApp.setQuant({ method: 'sum', includeSaturatedInStats: false, sampleUnit: 'independent' });
            const offRow = BApp.quantData()[0].rows.find(e => e.row.id === target.row.id);
            BApp.setQuant({ method: 'sum', includeSaturatedInStats: true, sampleUnit: 'independent' });
            const onRow = BApp.quantData()[0].rows.find(e => e.row.id === target.row.id);
            return {
              hasSumSatFlag: offRow.warningFlags[4].includes('sum_saturated'),
              laneSatFlagged: offRow.laneSaturated[4],
              offG2N: offRow.conditions.find(c => c.text === 'G2')?.n,
              offG2Excl: offRow.conditions.find(c => c.text === 'G2')?.saturatedExcluded,
              onG2N: onRow.conditions.find(c => c.text === 'G2')?.n,
              onG2Incl: onRow.conditions.find(c => c.text === 'G2')?.saturatedIncluded
            };
          } finally {
            WB.quantify = origQuantify;
            BApp.columnData('main').groups = savedGroups;
            BApp.S.quant = savedQuant;
            BApp.commit();
          }
        });
        assert.equal(res.hasSumSatFlag, true, JSON.stringify(res));
        assert.equal(res.laneSatFlagged, true, 'sum_saturated must mark laneSaturated=true: ' + JSON.stringify(res));
        assert.equal(res.offG2N, 0, 'G2 must exclude sum_saturated lanes by default: ' + JSON.stringify(res));
        assert.equal(res.offG2Excl, 3, JSON.stringify(res));
        assert.equal(res.onG2N, 3, 'G2 must include lanes when includeSaturatedInStats=true: ' + JSON.stringify(res));
        assert.equal(res.onG2Incl, 3, JSON.stringify(res));
      });

      await check('x4 zoom inset is named as the low-DPI limiter in guidance and preflight (EN + ZH)', async () => {
        await page.evaluate(() => {
          BApp.S.notes = [];
          const fig = UI.lastFig(), r = fig.sourceRegions[0];
          const bx = WBNotes.addBox(r, { x: r.x, y: r.y, w: r.w, h: r.h });
          bx.zoom = 4; BApp.commit();
        });
        await page.waitForTimeout(250);
        const en = await page.evaluate(() => ({
          zoom: BApp.dpiLimiter()?.inset?.zoom ?? null,
          line: document.getElementById('dpiLine').textContent,
          pre: BApp.preflight('png').map(x => x.text).join('\n')
        }));
        assert.equal(en.zoom, 4);
        assert(en.line.includes('×4 zoom inset'), en.line);
        assert(en.pre.includes('×4 zoom inset'), en.pre);
        await setLang(page, 'zh');
        const zh = await page.evaluate(() => ({
          line: document.getElementById('dpiLine').textContent,
          pre: BApp.preflight('png').map(x => x.text).join('\n')
        }));
        assert(zh.line.includes('×4 局部放大框'), zh.line);
        assert(zh.pre.includes('×4 局部放大框'), zh.pre);
        await setLang(page, 'en');
        await page.evaluate(() => { BApp.S.notes = []; BApp.commit(); });
      });

      await check('Step 4 pending state, calibrated hint clearance, and 1280x800 raw header labels', async () => {
        // Zero marks -> Step 4 not done
        await page.evaluate(() => {
          BApp.S.blots.forEach(b => (b.pieces || []).forEach(pc => { pc.marks = null; }));
          BApp.S.style.showMW = true; BApp.S.step = 5; BApp.commit(); UI.openStep(5);
        });
        assert.equal(await page.evaluate(() => /\bdone\b/.test(document.querySelector('#toolNav [data-tool="4"]').className)), false);
        // At least 1 strip marked while another strip remains unmarked -> Step 4 stays completed at step >= 5
        await page.evaluate(() => {
          const b0 = BApp.S.blots[0];
          BApp.setLadder(b0, 'pr26616');
          b0.pieces[0].marks = [{ id: 'mk_one', kda: 70, v: 0 }];
          BApp.commit();
        });
        assert.equal(await page.evaluate(() => /\bdone\b/.test(document.querySelector('#toolNav [data-tool="4"]').className)), true);

        // Step 4 calibrated sidebar hint text must NOT overlap #next4 at 1440x900 or 1280x800
        await page.evaluate(() => {
          BApp.S.step = 4;
          BApp.S.blots.forEach(b => {
            BApp.setLadder(b, 'pr26616');
            b.pieces.forEach(pc => { pc.marks = [{ id: 'm1_' + pc.id, kda: 70, v: -10 }, { id: 'm2_' + pc.id, kda: 35, v: 15 }]; });
          });
          BApp.commit(); UI.openStep(4);
        });
        await page.waitForTimeout(250);
        for (const [w, h] of [[1440, 900], [1280, 800]]) {
          await page.setViewportSize({ width: w, height: h });
          await page.waitForTimeout(150);
          const gap = await page.evaluate(() => {
            const sec = document.getElementById('secMarker');
            const hint = sec.querySelector('.step-body > p.hint').getBoundingClientRect();
            const next = sec.querySelector('.step-next').getBoundingClientRect();
            return { overlap: hint.bottom - next.top, nextTop: next.top, hintBot: hint.bottom };
          });
          assert(gap.overlap <= 0, `${w}x${h}: Step 4 hint overlapped #next4: ${JSON.stringify(gap)}`);
        }

        // 1280x800 raw header shows Box/Pan labels with zero overflow
        await page.evaluate(() => { BApp.S.step = 5; BApp.commit(); UI.openStep(3); });
        await page.waitForTimeout(250);
        const rawHead = await page.evaluate(() => {
          const h = document.querySelector('#rawCol > .col-head');
          const vis = [...document.querySelectorAll('.raw-tool-lbl')].map(e => getComputedStyle(e).display !== 'none');
          return { overflow: h.scrollWidth - h.clientWidth, vis };
        });
        assert(rawHead.overflow <= 1, '1280x800 raw header overflowed: ' + JSON.stringify(rawHead));
        assert(rawHead.vis.every(Boolean), 'Box/Pan labels must be visible at 1280x800: ' + JSON.stringify(rawHead));
        await page.setViewportSize({ width: 1440, height: 900 });
      });

      await check('Back to import returns to Step 1; Undo restores Step 5 and Redo clamps back to Step 1', async () => {
        await page.evaluate(() => { BApp.S.rows[0].name = 'Audit Reset Row'; BApp.S.step = 5; BApp.commit(); UI.openStep(5); });
        await page.waitForTimeout(150);
        await page.evaluate(() => document.getElementById('btnResetAll').click());
        await page.waitForFunction(() => BApp.curStep === 1 && BApp.S.step === 1, null, { timeout: 5000 });
        await page.evaluate(() => document.activeElement && document.activeElement.blur());
        await page.keyboard.press('Control+z');
        await page.waitForFunction(() => BApp.curStep === 5 && BApp.S.rows.some(r => r.name === 'Audit Reset Row'), null, { timeout: 5000 });
        await page.keyboard.press('Control+y');
        await page.waitForFunction(() => BApp.curStep === 1 && BApp.S.step === 1, null, { timeout: 5000 });
        await page.keyboard.press('Control+z');
        await page.waitForFunction(() => BApp.curStep === 5, null, { timeout: 5000 });
      });

      await check('invalid templates fail kindly, menus expose aria-expanded & clear stale toasts, export reminder sits below notePopover', async () => {
        const before = await page.evaluate(() => JSON.stringify(BApp.S));
        for (const [name, text, re] of [['bad.json', '{bad', /not valid JSON/i], ['incomplete.json', '{"blotfigTemplate":1,"lanes":"x","proteins":[]}', /incomplete or malformed/i]]) {
          const n = alerts.length;
          await page.locator('#tplInput').setInputFiles({ name, mimeType: 'application/json', buffer: Buffer.from(text) });
          for (let i = 0; i < 20 && alerts.length <= n; i++) await page.waitForTimeout(80);
          assert(alerts.length > n && re.test(alerts[alerts.length - 1]), name);
        }
        assert.equal(await page.evaluate(() => JSON.stringify(BApp.S)), before);

        const zCheck = await page.evaluate(() => {
          ExportSupport.show();
          const z = +getComputedStyle(document.getElementById('exportThanks')).zIndex;
          const zPop = +getComputedStyle(document.getElementById('notePopover')).zIndex;
          document.getElementById('exportThanks').classList.add('hidden');
          return { z, zPop };
        });
        assert(zCheck.z < zCheck.zPop, JSON.stringify(zCheck));

        await page.click('#btnExportMenu');
        assert.equal(await page.getAttribute('#btnExportMenu', 'aria-expanded'), 'true');
        await page.keyboard.press('Escape');
        assert.equal(await page.getAttribute('#btnExportMenu', 'aria-expanded'), 'false');
        assert.equal(await page.evaluate(() => document.activeElement?.id), 'btnExportMenu');

        await page.evaluate(() => UI.toast('stale audit toast', 6000));
        await setLang(page, 'zh');
        assert.equal(await page.evaluate(() => (document.getElementById('toasts').textContent || '').trim()), '');
        await setLang(page, 'en');
      });
    } finally { await ctx.close(); }
  }

  // ---------- 3. Step 2: unconstrained 7+M+7, trimmed-strip projection, peer-sync guard, carryRows, ghostBox ----------
  {
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
    try {
      const page = watch(await ctx.newPage());
      await ready(page, 'demo=1&lang=en&step=2');

      await check('Step 2 allows 7+M+4 and 7+M+7 on 600 px strips without clamping and preserves trimmed-strip projection & sibling customization', async () => {
        const res = await page.evaluate(() => {
          const b = BApp.blot(BApp.viewBlot);
          // Simulate a 600 px 15-well mini-gel strip (pitch ~ 40, or wider default pitch)
          b.pieces.forEach(p => { p.w = 600; });
          BApp.selPiece = b.pieces[0].id;
          return { n: b.pieces.length, hasPieceLaneInfo: typeof BApp.pieceLaneInfo };
        });
        assert.equal(res.hasPieceLaneInfo, 'undefined', 'App.pieceLaneInfo must be removed');

        await page.click('#stripModeSplit'); await page.waitForTimeout(300);
        await page.fill('#leftLanesBefore', '7'); await page.locator('#leftLanesBefore').press('Tab');
        await page.fill('#rightLanesBefore', '4'); await page.locator('#rightLanesBefore').press('Tab');
        await page.waitForTimeout(200);
        let vals = await page.evaluate(() => ({
          lc: +document.getElementById('leftLanesBefore').value,
          dl: +document.getElementById('dividerLane').value,
          rc: +document.getElementById('rightLanesBefore').value
        }));
        assert.deepEqual(vals, { lc: 7, dl: 8, rc: 4 }, '7+M+4 must not be clamped');

        await page.fill('#rightLanesBefore', '7'); await page.locator('#rightLanesBefore').press('Tab');
        await page.waitForTimeout(200);
        vals = await page.evaluate(() => ({
          lc: +document.getElementById('leftLanesBefore').value,
          dl: +document.getElementById('dividerLane').value,
          rc: +document.getElementById('rightLanesBefore').value
        }));
        assert.deepEqual(vals, { lc: 7, dl: 8, rc: 7 }, '7+M+7 must not be clamped');

        // Verify trimmed strip (~75% width straddling the Marker) still receives projected divider via projectSplitOntoPiece,
        // AND editing Strip B in non-uniform widths does NOT silently clobber an individually customized Strip C!
        const proj = await page.evaluate(() => {
          const b = BApp.blot(BApp.viewBlot);
          const [pA, pB, pC] = b.pieces;
          // pA: trimmed strip (75% width, shifted slightly right so it still straddles the 0.5 Marker at x=cx)
          pA.w = 450; pA.cx = pB.cx + 40;
          pB.w = 600;
          pC.w = 600;
          BApp.setPieceSplit(b, pB, { dividers: [{ id: 'md_b', frac: 0.5, lane: 5, spanLanes: 1 }], segments: [{ col: 1, lanes: 4 }, { col: 2, lanes: 4 }] });
          BApp.syncPieceSplitToAligned(b, pB);
          const pADivs = BApp.effectivePieceSplit(b, pA).dividers.length;
          // Now customize Strip C individually (keep whole, col 2)
          BApp.setPieceSplit(b, pC, { dividers: [], segments: [{ col: 2, lanes: 3 }] });
          // Edit Strip B lane count via setBlotSplit (non-uniform strip widths because pA is 450 vs 600)
          BApp.selPiece = pB.id;
          BApp.setBlotSplit(b, { mode: 'split', leftLaneCount: 6, rightLaneCount: 5 });
          const pCSplitAfter = BApp.effectivePieceSplit(b, pC);
          return { pADivs, pCDivsAfter: pCSplitAfter.dividers.length, pCColAfter: pCSplitAfter.segments[0]?.col };
        });
        assert.equal(proj.pADivs, 1, '75% trimmed strip straddling Marker must retain projected divider');
        assert.equal(proj.pCDivsAfter, 0, 'Customized Strip C must not be clobbered when editing Strip B');
        assert.equal(proj.pCColAfter, 2, 'Customized Strip C column must stay intact');
      });

      await check('Step 2 auto-detect keeps manual dividers, matches button text, and pending strip undo restores status', async () => {
        // Test continuous-mode toast mentions switching mode + "+ Add M divider"
        await page.click('#stripModeContinuous'); await page.waitForTimeout(250);
        await page.click('#btnAutoDetectDividers'); await page.waitForTimeout(450);
        const contToast = await toastText(page);
        assert(/Internal Marker splits|\+ Add M divider/i.test(contToast), 'Continuous auto-detect toast should match real UI labels: ' + contToast);

        // Switch to split mode, drag divider, type lane count (keeps pinned frac), auto-detect keeps manual split
        await page.evaluate(() => {
          const b = BApp.blot(BApp.viewBlot);
          b.pieces.forEach(p => { p.w = 800; p.cx = b.pieces[1].cx; });
        });
        await page.click('#stripModeSplit'); await page.waitForTimeout(300);
        const idB = await page.evaluate(() => BApp.blot(BApp.viewBlot).pieces.find(p => p.letter === 'B').id);
        await page.evaluate(id => { document.querySelector(`#pieceSplitBar [data-sel-piece="${id}"]`)?.click(); }, idB);
        await page.waitForTimeout(150);
        await dragDividerBy(page, idB, 30);
        const pinnedBefore = await page.evaluate(id => {
          const b = BApp.blot(BApp.viewBlot), pc = BApp.step2Piece(b, id), sp = BApp.effectivePieceSplit(b, pc);
          return { frac: sp.dividers[0]?.frac, pinned: !!sp.dividers[0]?.pinnedFrac };
        }, idB);
        assert.equal(pinnedBefore.pinned, true, JSON.stringify(pinnedBefore));
        await page.fill('#rightLanesBefore', '5'); await page.locator('#rightLanesBefore').press('Tab'); await page.waitForTimeout(250);
        const pinnedAfter = await page.evaluate(id => {
          const b = BApp.blot(BApp.viewBlot), pc = BApp.step2Piece(b, id), sp = BApp.effectivePieceSplit(b, pc);
          return { frac: sp.dividers[0]?.frac, pinned: !!sp.dividers[0]?.pinnedFrac };
        }, idB);
        assert.equal(pinnedAfter.pinned, true);
        assert(Math.abs(pinnedAfter.frac - pinnedBefore.frac) < 1e-6, JSON.stringify({ pinnedBefore, pinnedAfter }));

        // P1 #2: Edit #rightLanesBefore (LEAVE FOCUSED — no Tab/blur!), then single-click #btnAutoDetectDividers -> MUST fire on the FIRST click!
        await page.evaluate(() => document.querySelectorAll('#toasts > *, .toast').forEach(e => e.remove()));
        await page.focus('#rightLanesBefore');
        await page.fill('#rightLanesBefore', '6');
        assert.equal(await page.evaluate(() => document.activeElement?.id), 'rightLanesBefore');
        await page.click('#btnAutoDetectDividers');
        await page.waitForTimeout(450);
        assert(/kept|保留/i.test(await toastText(page)), 'First click on #btnAutoDetectDividers after editing #rightLanesBefore was swallowed: ' + await toastText(page));

        // P2 #7: Drawing a manual strip in Continuous mode must NOT set splitCustomized; later switching to Split mode splits ALL strips!
        await page.click('#stripModeContinuous'); await page.waitForTimeout(250);
        const manualContSplit = await page.evaluate(() => {
          const b = BApp.blot(BApp.viewBlot);
          const pcs = BApp.step2Pieces(b), ref = pcs[0];
          const manualPc = { id: 'pc_manual_cont', letter: 'Z', cx: ref.cx, cy: ref.cy + 180, w: ref.w * 0.72, h: ref.h * 0.8, angle: ref.angle || 0, pitch: ref.pitch || 80 };
          pcs.push(manualPc);
          BApp.initManualPieceSplit(b, manualPc);
          const customizedInCont = pcs.some(p => p.splitCustomized);
          BApp.setBlotSplit(b, { mode: 'split' });
          const divCounts = pcs.map(p => BApp.effectivePieceSplit(b, p).dividers.length);
          pcs.pop();
          BApp.setBlotSplit(b, { mode: 'continuous' });
          View.piecesStart();
          return { customizedInCont, divCounts };
        });
        assert.equal(manualContSplit.customizedInCont, false, 'initManualPieceSplit in Continuous mode must not mark splitCustomized: ' + JSON.stringify(manualContSplit));
        assert(manualContSplit.divCounts.length >= 2 && manualContSplit.divCounts.every(n => n === 1), 'Switching to Split mode after manual strip in Continuous mode must split ALL strips: ' + JSON.stringify(manualContSplit));
        await page.click('#stripModeSplit'); await page.waitForTimeout(250);

        // Pending strip drag + Undo restores strip-count status without popping committed history
        const beforeUndo = await page.evaluate(() => ({ st: document.getElementById('stPieces').textContent.trim(), hist: BApp.hist.length }));
        const ptB = await page.evaluate(() => {
          const pc = BApp.blot(BApp.viewBlot).pieces.find(p => p.letter === 'B');
          const p = View.scrOf(pc, -pc.w * 0.3, 0); return [p.x, p.y];
        });
        const [sx, sy] = await canvasToPage(page, ptB);
        await page.mouse.move(sx, sy); await page.mouse.down();
        await page.mouse.move(sx, sy + 35, { steps: 5 }); await page.mouse.up();
        await page.waitForTimeout(300);
        assert(/Changed/.test(await page.textContent('#stPieces')));
        await page.click('#btnUndo'); await page.waitForTimeout(300);
        const afterUndo = await page.evaluate(() => ({ st: document.getElementById('stPieces').textContent.trim(), hist: BApp.hist.length, dirty: !!View.piecesDirty() }));
        assert.equal(afterUndo.dirty, false);
        assert.equal(afterUndo.hist, beforeUndo.hist);
        assert.equal(afterUndo.st, beforeUndo.st);
      });

      await check('carryRows drops ghost boxes on deleted strip while preserving slightly overhanging boxes on retained strip', async () => {
        const res = await page.evaluate(() => {
          const b = BApp.blot(BApp.viewBlot);
          // Generate boxes cleanly in continuous mode
          BApp.setBlotSplit(b, { mode: 'continuous' });
          BApp.S.step = 3;
          BApp.makeBoxes();
          const pcs = b.pieces.slice();
          const pA = pcs[0], pB = pcs[1];
          const rowA = BApp.S.rows.find(r => r.blot === b.id && r.segs.some(s => s.piece === pA.id));
          const rowB = BApp.S.rows.find(r => r.blot === b.id && r.segs.some(s => s.piece === pB.id));
          // Make rowA's box slightly overhang pA vertically and horizontally (center still inside pA!)
          const sgA = rowA.segs.find(s => s.piece === pA.id);
          rowA.above = pA.h * 0.65;
          sgA.x0 = -pA.w * 0.55;
          // Create a new strip id at pA's exact spot (so carryRows must re-home via center containment) and delete pB!
          const keptList = pcs.filter(p => p.id !== pB.id).map(p => p.id === pA.id ? { ...p, id: 'pc_replaced_A' } : { ...p });
          BApp.setPieces(b, keptList);
          const remainingIds = new Set(BApp.S.rows.map(r => r.id));
          const stillHasRowA = remainingIds.has(rowA.id);
          const stillHasRowB = remainingIds.has(rowB.id);
          const ghostSegs = BApp.S.rows.filter(r => r.blot === b.id).flatMap(r => r.segs).filter(s => !BApp.piece(b, s.piece)).length;
          return { stillHasRowA, stillHasRowB, ghostSegs };
        });
        assert.equal(res.stillHasRowA, true, 'Overhanging box whose center is inside retained strip must survive: ' + JSON.stringify(res));
        assert.equal(res.stillHasRowB, false, 'Box on deleted strip must be removed (no ghost): ' + JSON.stringify(res));
        assert.equal(res.ghostSegs, 0, JSON.stringify(res));
      });

      await check('click-add box snaps to an existing segment only when clicking inside its horizontal span (gap === 0)', async () => {
        const res = await page.evaluate(() => {
          const b = BApp.blot(BApp.viewBlot);
          const pc = b.pieces[0];
          const row = BApp.S.rows.find(r => r.blot === b.id && r.segs.some(s => s.piece === pc.id));
          const sg = row.segs.find(s => s.piece === pc.id);
          // Make the existing box narrow on the far left third of the strip
          sg.x0 = -pc.w * 0.45;
          sg.x1 = -pc.w * 0.15;
          sg.lanes = [{ u: -pc.w * 0.35, r: 's' }, { u: -pc.w * 0.25, r: 's' }];
          BApp.S.rows = [row];
          BApp.commit();
          BApp.setMode('addrow');
          // Click on the far right empty half of the strip (u = +0.25 * pc.w, well outside [-0.45, -0.15])
          const pt = View.scrOf(pc, pc.w * 0.25, 0);
          return { pt: [pt.x, pt.y], oldX1: sg.x1, pieceId: pc.id };
        });
        const [cx, cy] = await canvasToPage(page, res.pt);
        await page.mouse.click(cx, cy);
        await page.waitForTimeout(450);
        const added = await page.evaluate(({ oldX1, pieceId }) => {
          const newRow = BApp.row(BApp.selRow);
          const sg = newRow && newRow.segs.find(s => s.piece === pieceId);
          return { count: BApp.S.rows.length, x0: sg?.x0, x1: sg?.x1, oldX1 };
        }, res);
        assert.equal(added.count, 2, JSON.stringify(added));
        assert(added.x1 > added.oldX1 + 20, 'New box clicked in empty right section must not teleport onto distant left box: ' + JSON.stringify(added));
      });
    } finally { await ctx.close(); }
  }

  await check('no page or console errors during audit regression run', async () => { assert.deepEqual(errors, []); });
  return out;
}
