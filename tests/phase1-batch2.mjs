import assert from 'node:assert/strict';

export async function batch2Checks(browser, base) {
  const results = [];
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, locale: 'en-US' });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('dialog', d => d.accept());

  const check = async (name, fn) => {
    console.log('batch2:', name);
    try {
      await fn();
      results.push(['ok', name]);
    } catch (e) {
      results.push(['FAIL', name, e.message]);
    }
  };

  try {
    await page.goto(`${base}/index.html?demo=1&lang=en`);
    await page.waitForFunction(() => document.title.startsWith('READY '), null, { timeout: 180000 });

    await check('P1–P10 prunings remove redundant controls while preserving underlying APIs and first-screen focus', async () => {
      const audit = await page.evaluate(() => {
        UI.openStep(3);
        BApp.selRow = null;
        BApp.emit('select');
        const unexpandedRect = document.getElementById('rowList').getBoundingClientRect();
        const firstRow = BApp.S.rows[0];
        BApp.selRow = firstRow.id;
        BApp.emit('select');
        const step3Body = document.querySelector('#secRows .step-body');
        const rowListRect = document.getElementById('rowList').getBoundingClientRect();
        const batchDetails = document.getElementById('batchLaneDetails');
        const rowDetailZoom = document.querySelector('#secRows .row-detail [data-act="zoom"]');
        const preStep4MarkerWarn = document.getElementById('warnings').textContent;
        const footVisibleInStep3 = !document.getElementById('figStatusFoot').classList.contains('hidden');
        const footText = document.getElementById('figFootSummary').textContent;

        // Check Step 1 dead button removal
        const step1Buttons = [...document.querySelectorAll('#secImages .step-body > button')].map(b => b.textContent.trim());

        // Check Step 5 prunings (P1 #copyColumn, P2 #laneBulk, P7 #markerPt moved to #figureFontMenu, unified 7 SVG tools)
        const col2 = BApp.addColumn();
        BApp.commit();
        UI.openStep(5);
        const hasCopyColumn = !!document.getElementById('copyColumn');
        const hasLaneBulk = !!document.getElementById('laneBulk');
        const markerPtInFontMenu = !!document.querySelector('#figureFontMenu #markerPt');
        const markerWeightInFontMenu = !!document.querySelector('#figureFontMenu #markerWeightMenu');
        const markerPtInStep5 = !!document.querySelector('#secNames #markerPt');
        const toolIcons = [...document.querySelectorAll('#secNames .tools .tool')].map(btn => ({
          id: btn.id,
          hasSvg: !!btn.querySelector('svg.ti-svg'),
          hasLbl: !!btn.querySelector('.tool-lbl')
        }));
        // Clean up temporary column
        BApp.removeColumn(col2.id);
        BApp.commit();

        return {
          step1Buttons,
          batchFoldedByDefault: !!batchDetails && !batchDetails.open,
          batchAfterRowList: !!(step3Body && [...step3Body.children].indexOf(batchDetails) > [...step3Body.children].indexOf(document.getElementById('rowList'))),
          rowListInFirstScreen: unexpandedRect.top > 0 && unexpandedRect.bottom <= window.innerHeight && rowListRect.top < 420,
          hasDuplicateRowZoom: !!rowDetailZoom,
          preStep4MarkerWarn,
          footVisibleInStep3,
          footText,
          hasCopyColumn,
          copyApiIntact: typeof BApp.copyColumnLabels === 'function',
          hasLaneBulk,
          markerPtInFontMenu,
          markerWeightInFontMenu,
          markerPtInStep5,
          toolIcons,
          hasFileUpdates: !!document.getElementById('btnUpdates'),
          hasHelpUpdates: !!document.getElementById('btnHelpUpdates'),
          hasDuplicateQCopy: !!document.getElementById('qCopy'),
          hasTopQCopy: !!document.getElementById('qCopyTop'),
          presetMenuText: document.getElementById('btnPresets')?.innerText || '',
          saveTplMenuText: document.getElementById('btnSaveTpl')?.innerText || ''
        };
      });

      assert.deepEqual(audit.step1Buttons, [], 'dead Browse pictures button removed from Step 1');
      assert.equal(audit.batchFoldedByDefault, true, 'batchFoldedByDefault: ' + JSON.stringify(audit));
      assert.equal(audit.batchAfterRowList, true, 'batchAfterRowList');
      assert.equal(audit.rowListInFirstScreen, true, 'rowListInFirstScreen: top=' + JSON.stringify(audit));
      assert.equal(audit.hasDuplicateRowZoom, false, 'hasDuplicateRowZoom');
      assert(!/has no ladder marked yet|has no marked marker|还没(有)?标\s*Marker/i.test(audit.preStep4MarkerWarn), 'pre-Step-4 Marker warning suppressed: ' + audit.preStep4MarkerWarn);
      assert.equal(audit.footVisibleInStep3, true, 'footVisibleInStep3');
      assert.match(audit.footText, /dpi/);
      assert.equal(audit.hasCopyColumn, false, 'hasCopyColumn');
      assert.equal(audit.copyApiIntact, true, 'copyApiIntact');
      assert.equal(audit.hasLaneBulk, false, 'hasLaneBulk');
      assert.equal(audit.markerPtInFontMenu, true, 'markerPtInFontMenu');
      assert.equal(audit.markerWeightInFontMenu, true, 'markerWeightInFontMenu');
      assert.equal(audit.markerPtInStep5, false, 'markerPtInStep5');
      assert.equal(audit.toolIcons.length, 7);
      assert(audit.toolIcons.every(t => t.hasSvg && t.hasLbl), JSON.stringify(audit.toolIcons));
      assert.equal(audit.hasFileUpdates, false);
      assert.equal(audit.hasHelpUpdates, true);
      assert.equal(audit.hasDuplicateQCopy, false);
      assert.equal(audit.hasTopQCopy, true);
      assert.match(audit.presetMenuText, /preset/i);
      assert.match(audit.saveTplMenuText, /template/i);
    });

    await check('P2 direct multi-cell paste on figure lane editor fills consecutive lanes, extends range if needed, and undoes once', async () => {
      await page.evaluate(() => {
        UI.openStep(5);
        BApp.S.range = [1, 3];
        BApp.S.lanes.forEach(l => { l.name = ''; delete l.nameRuns; });
        BApp.commit();
      });
      // Click the 2nd visible lane and paste 4 tab-separated names (auto-extending range from 3 to 5!)
      await page.locator('#preview g[data-edit="lane"][data-j="2"]').first().click();
      assert(await page.locator('#floatEd').isVisible());
      await page.evaluate(() => {
        const ev = new Event('paste', { bubbles: true, cancelable: true });
        Object.defineProperty(ev, 'clipboardData', { value: { getData: () => 'Veh\tDrug-1\tDrug-2\tDrug-3\n' } });
        document.getElementById('floatEd').dispatchEvent(ev);
      });
      const afterPaste = await page.evaluate(() => ({
        edHidden: document.getElementById('floatEd').classList.contains('hidden'),
        range: BApp.S.range.slice(),
        names: BApp.S.lanes.slice(0, 5).map(l => l.name)
      }));
      assert.equal(afterPaste.edHidden, true);
      assert.deepEqual(afterPaste.range, [1, 5]);
      assert.deepEqual(afterPaste.names, ['', 'Veh', 'Drug-1', 'Drug-2', 'Drug-3']);

      // Single undo restores both range and empty names
      await page.click('#btnUndo');
      const afterUndo = await page.evaluate(() => ({
        range: BApp.S.range.slice(),
        names: BApp.S.lanes.slice(0, 5).map(l => l.name)
      }));
      assert.deepEqual(afterUndo.range, [1, 3]);
      assert(afterUndo.names.every(n => n === ''));
    });

    await check('P7 & P8: global Marker weight in font menu and in-place condition side/alignment on #fedBar work with Escape revert and commit', async () => {
      await page.evaluate(() => {
        BApp.S.conditions = [
          { name: 'Serum', values: BApp.S.lanes.map((_, i) => i % 2 ? '+' : '−') },
          { name: 'Inhibitor', values: BApp.S.lanes.map(() => '+') }
        ];
        BApp.commit();
        UI.openStep(5);
      });
      // Sidebar condition layout list starts folded so multiple conditions don't push Layout/Quant down
      assert.equal(await page.evaluate(() => document.getElementById('condLayoutFold')?.open), false);

      // Click condition name directly on the figure -> #fedCondLayout appears in #fedBar!
      await page.locator('#preview g[data-edit="condname"][data-r="0"]').first().click();
      assert(await page.locator('#fedCondLayout').isVisible());
      assert.equal(await page.locator('#fedCondSide').inputValue(), 'left');
      assert.equal(await page.locator('#fedCondAlign').inputValue(), 'right');

      // Change to right + center, then press Escape -> must revert cleanly!
      await page.selectOption('#fedCondSide', 'right');
      await page.selectOption('#fedCondAlign', 'center');
      assert(await page.evaluate(() => BApp.S.conditions[0].nameSide === 'right' && BApp.S.conditions[0].nameAlign === 'center'));
      await page.locator('#floatEd').press('Escape');
      assert(await page.evaluate(() => (BApp.S.conditions[0].nameSide || 'left') === 'left' && !BApp.S.conditions[0].nameAlign));

      // Re-open, change to right + center, and press Enter -> commits!
      await page.locator('#preview g[data-edit="condname"][data-r="0"]').first().click();
      await page.selectOption('#fedCondSide', 'right');
      await page.selectOption('#fedCondAlign', 'center');
      await page.locator('#floatEd').press('Enter');
      assert(await page.evaluate(() => BApp.S.conditions[0].nameSide === 'right' && BApp.S.conditions[0].nameAlign === 'center'));

      // P7: #figureFontButton -> #markerPt + #markerWeightMenu update global S.style
      await page.click('#figureFontButton');
      assert(await page.locator('#figureFontMenu').isVisible());
      await page.fill('#markerPt', '6.5');
      await page.locator('#markerPt').press('Tab');
      await page.selectOption('#markerWeightMenu', '600');
      await page.click('#figureFontButton');
      assert(await page.evaluate(() => BApp.S.style.markerPt === 6.5 && BApp.S.style.markerWeight === 600));
    });

    await check('Scheme A topbar step-capsule & 1280x800 narrow-laptop layout have zero overflow and zero bilingual switch residue', async () => {
      await page.setViewportSize({ width: 1280, height: 800 });

      // Switch en -> zh -> en while checking 1280px layout across Steps 2, 3, 5 and Quant
      for (const lang of ['zh', 'en', 'zh']) {
        const curLang = await page.evaluate(() => I18N.lang);
        if (curLang !== lang) await page.click('#btnLang');
        assert.equal(await page.evaluate(() => I18N.lang), lang);

        for (const step of [2, 3, 5]) {
          await page.click(`#toolNav [data-tool="${step}"]`);
          const metrics = await page.evaluate(() => {
            const topbar = document.querySelector('.topbar').getBoundingClientRect();
            const topIds = ['btnFile', 'toolNav', 'btnTopQuant', 'btnCommunity', 'btnUndo', 'btnHelp', 'btnLang', 'dpiTop', 'btnPNG', 'btnExportMenu'];
            const clipped = topIds.filter(id => {
              const el = document.getElementById(id);
              if (!el) return true;
              const r = el.getBoundingClientRect();
              return r.left < 0 || r.right > window.innerWidth + 1 || r.height === 0;
            });
            return {
              docScrollW: document.documentElement.scrollWidth,
              topbarH: topbar.height,
              clipped,
              fontBtn: document.getElementById('figureFontButton')?.textContent.trim(),
              unifyFigBtn: document.getElementById('btnUnifyHeightFig')?.textContent.trim(),
              protBtn: document.getElementById('btnProteinLibrary')?.textContent.trim(),
              noteBoxBtn: document.getElementById('btnNoteBox')?.textContent.trim(),
              svgIconsIntact: [...document.querySelectorAll('#secNames .tools .tool svg.ti-svg')].length
            };
          });
          assert(metrics.docScrollW <= 1280, `lang=${lang} step=${step} scrollWidth=${metrics.docScrollW}`);
          assert(metrics.topbarH <= 52, `topbar stayed single-row (${metrics.topbarH}px) at 1280px in lang=${lang}`);
          assert.deepEqual(metrics.clipped, [], `no clipped topbar buttons in lang=${lang} step=${step}`);
          assert.equal(metrics.svgIconsIntact, 7, 'all 7 SVG annotation icons survive language toggle');
          if (lang === 'zh') {
            assert.equal(metrics.fontBtn, '字体与字号 ▾');
            assert.equal(metrics.unifyFigBtn, '统一框高');
            assert.equal(metrics.protBtn, '蛋白词库 ▾');
            assert.equal(metrics.noteBoxBtn, '放大 / 区域框');
          } else {
            assert.equal(metrics.fontBtn, 'Font / sizes ▾');
            assert.equal(metrics.unifyFigBtn, 'Uniform height');
            assert.equal(metrics.protBtn, 'Protein names ▾');
            assert.equal(metrics.noteBoxBtn, 'Region / inset');
          }
        }

        // Toggle Quant mode directly from topbar capsule (#btnTopQuant)
        await page.click('#btnTopQuant');
        assert(await page.evaluate(() => document.body.classList.contains('quant-mode')));
        const qMetrics = await page.evaluate(() => ({
          docScrollW: document.documentElement.scrollWidth,
          topQuantOn: document.getElementById('btnTopQuant').classList.contains('on'),
          copyTopText: document.getElementById('qCopyTop').textContent.trim()
        }));
        assert(qMetrics.docScrollW <= 1280);
        assert.equal(qMetrics.topQuantOn, true);
        assert.equal(qMetrics.copyTopText, lang === 'zh' ? '复制纯数字表格' : 'Copy numbers');

        // Return to figure via #toolNav step 5 button directly
        await page.click('#toolNav [data-tool="5"]');
        assert(await page.evaluate(() => !document.body.classList.contains('quant-mode') && BApp.curStep === 5));
      }
    });

    await check('Phase 1 Batch 2 suite ran with zero JavaScript page errors', async () => {
      assert.deepEqual(errors, []);
    });
  } finally {
    await context.close();
  }
  return results;
}
