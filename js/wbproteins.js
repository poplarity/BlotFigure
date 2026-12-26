/* Personal protein-name library and reusable pathway/panel combinations (PrefStorage + IndexedDB). */
(function (G) {
  'use strict';
  const App = G.BApp, NT = G.NameText, FT = G.FigureText, L = G.L || (zh => zh);
  const $ = id => document.getElementById(id);
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  const STORAGE_KEY = 'blotfig.proteinLibrary';
  const DB_NAME = 'blotfigure-proteins';
  const BUILTIN = [
    'GAPDH', 'β-Actin', 'α-Tubulin', 'β-Tubulin', 'Vinculin', 'HSP90', 'Lamin B1', 'Histone H3',
    'p-AKT (Ser473)', 'AKT', 'p-ERK1/2', 'ERK1/2', 'p-mTOR', 'mTOR', 'Cleaved Caspase-3', 'PARP', 'LC3B', 'p62'
  ];

  function uid(prefix) {
    return prefix + '_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 6);
  }

  function cleanItem(raw) {
    if (!raw) return null;
    const obj = typeof raw === 'string' ? { name: raw } : raw;
    const name = String(obj.name || '').replace(/\s*\n\s*/g, ' ').trim();
    if (!name || name.length > 160) return null;
    const holder = { name };
    if (Array.isArray(obj.nameRuns)) {
      const check = { name, nameRuns: obj.nameRuns };
      NT.write(holder, NT.runs(check));
    }
    const w = FT ? FT.weightOf(obj.weight) : (+obj.weight || 400);
    const out = {
      id: typeof obj.id === 'string' && obj.id ? obj.id : uid('pn'),
      name: holder.name,
      updatedAt: Number.isFinite(+obj.updatedAt) ? +obj.updatedAt : Date.now()
    };
    if (holder.nameRuns) out.nameRuns = holder.nameRuns;
    if (w && w !== 400) out.weight = w;
    return out;
  }

  function cleanPanel(raw) {
    if (!raw || typeof raw !== 'object') return null;
    const items = Array.isArray(raw.items) ? raw.items.map(it => {
      if (!it) return { name: '' };
      const str = String(typeof it === 'string' ? it : (it.name || '')).replace(/\s*\n\s*/g, ' ').trim();
      if (!str) return { name: '' };
      const c = cleanItem(it);
      return c ? { name: c.name, ...(c.nameRuns ? { nameRuns: c.nameRuns } : {}), ...(c.weight ? { weight: c.weight } : {}) } : { name: '' };
    }) : [];
    if (!items.some(it => it.name)) return null;
    const defaultTitle = items.filter(it => it.name).map(it => it.name).slice(0, 4).join(' / ');
    const title = String(raw.title || '').replace(/\s*\n\s*/g, ' ').trim() || defaultTitle;
    return {
      id: typeof raw.id === 'string' && raw.id ? raw.id : uid('pp'),
      title: title.slice(0, 120),
      items,
      updatedAt: Number.isFinite(+raw.updatedAt) ? +raw.updatedAt : Date.now()
    };
  }

  function normalizeLib(raw) {
    if (!raw || typeof raw !== 'object') return { names: [], panels: [] };
    const nameMap = new Map();
    (Array.isArray(raw.names) ? raw.names : []).forEach(item => {
      const c = cleanItem(item);
      if (!c) return;
      const prev = nameMap.get(c.name);
      if (!prev || (c.updatedAt || 0) >= (prev.updatedAt || 0)) nameMap.set(c.name, c);
    });
    const panelMap = new Map();
    (Array.isArray(raw.panels) ? raw.panels : []).forEach(p => {
      const c = cleanPanel(p);
      if (!c) return;
      const prev = panelMap.get(c.id);
      if (!prev || (c.updatedAt || 0) >= (prev.updatedAt || 0)) panelMap.set(c.id, c);
    });
    return {
      names: [...nameMap.values()].sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0)),
      panels: [...panelMap.values()].sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0))
    };
  }

  function readLocal() {
    try { return normalizeLib(JSON.parse(G.PrefStorage?.getItem(STORAGE_KEY) || '{}')); }
    catch { return { names: [], panels: [] }; }
  }

  let state = readLocal(), dbPromise = null, writeQueue = Promise.resolve(), durable = false;
  const emitChanged = () => G.dispatchEvent(new Event('blotfigure-proteins-changed'));

  function mergeIntoState(incoming) {
    const inc = normalizeLib(incoming);
    state = normalizeLib({
      names: state.names.concat(inc.names),
      panels: state.panels.concat(inc.panels)
    });
  }

  function openDb() {
    if (!dbPromise) dbPromise = new Promise((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error('Protein library timeout')), 3000);
      let req;
      try { req = G.indexedDB.open(DB_NAME, 1); }
      catch (e) { clearTimeout(timer); reject(e); return; }
      req.onupgradeneeded = () => req.result.createObjectStore('catalog');
      req.onsuccess = () => {
        clearTimeout(timer);
        req.result.onversionchange = () => { req.result.close(); dbPromise = null; };
        resolve(req.result);
      };
      req.onerror = req.onblocked = () => { clearTimeout(timer); reject(req.error || new Error('Protein library unavailable')); };
    });
    return dbPromise;
  }

  async function dbTx(mode, snapshot) {
    const db = await openDb();
    return new Promise((resolve, reject) => {
      const tx = db.transaction('catalog', mode), st = tx.objectStore('catalog'), getReq = st.get('library');
      let out = null;
      getReq.onsuccess = () => {
        if (mode === 'readonly') { out = getReq.result || null; return; }
        const existing = normalizeLib(getReq.result);
        // Authoritative snapshot wins for deletions; only merge if snapshot is additive
        out = snapshot;
        if (existing.names.length && snapshot._merge) {
          out = normalizeLib({ names: existing.names.concat(snapshot.names), panels: existing.panels.concat(snapshot.panels) });
        }
        st.put({ names: out.names, panels: out.panels }, 'library');
      };
      tx.oncomplete = () => resolve(out);
      tx.onerror = tx.onabort = () => reject(tx.error || new Error('Protein library transaction failed'));
    });
  }

  const ready = (async () => {
    try {
      const stored = await dbTx('readonly');
      if (stored) mergeIntoState(stored);
      if (state.names.length || state.panels.length) {
        await dbTx('readwrite', { names: JSON.parse(JSON.stringify(state.names)), panels: JSON.parse(JSON.stringify(state.panels)), _merge: true });
      }
      durable = true;
    } catch {
      durable = false;
    }
    if (state.names.length || state.panels.length) {
      G.PrefStorage?.setItem(STORAGE_KEY, JSON.stringify(state));
    }
    emitChanged();
  })();

  function persist() {
    G.PrefStorage?.setItem(STORAGE_KEY, JSON.stringify(state));
    const snap = JSON.parse(JSON.stringify(state));
    writeQueue = writeQueue.catch(() => {}).then(async () => {
      await ready;
      try { await dbTx('readwrite', snap); durable = true; }
      catch { durable = false; }
      return durable || !!G.PrefStorage?.persistent;
    });
    return writeQueue;
  }

  G.addEventListener('storage', e => {
    if (e.key === STORAGE_KEY) {
      try { state = normalizeLib(JSON.parse(e.newValue || '{}')); emitChanged(); } catch {}
    }
  });

  function saveName(entry) {
    const c = cleanItem(entry);
    if (!c) throw new Error(L('请输入有效的蛋白名称', 'Enter a valid protein name'));
    const existing = state.names.find(x => x.name === c.name);
    const saved = { ...c, id: existing?.id || c.id, updatedAt: Date.now() };
    state.names = [saved, ...state.names.filter(x => x.name !== c.name && x.id !== saved.id)];
    persist(); emitChanged();
    return JSON.parse(JSON.stringify(saved));
  }

  function removeName(idOrName) {
    const before = state.names.length;
    state.names = state.names.filter(x => x.id !== idOrName && x.name !== idOrName);
    if (state.names.length !== before) { persist(); emitChanged(); return true; }
    return false;
  }

  function hasName(name) {
    const t = String(name || '').trim();
    return !!t && state.names.some(x => x.name === t);
  }

  function applyItemToRow(row, item) {
    if (!row || !item) return false;
    const c = cleanItem(item);
    if (!c) return false;
    row.name = c.name;
    if (c.nameRuns) NT.write(row, c.nameRuns);
    else delete row.nameRuns;
    if (c.weight && c.weight !== 400) row.weight = c.weight;
    else delete row.weight;
    return true;
  }

  function savePanel(title, items) {
    const panel = cleanPanel({ title, items, updatedAt: Date.now() });
    if (!panel) throw new Error(L('当前列还没有已命名的蛋白行，请先填写蛋白名再保存组合', 'Name at least one protein row in this column before saving a panel'));
    const existing = state.panels.find(p => p.title === panel.title);
    const saved = { ...panel, id: existing?.id || panel.id, updatedAt: Date.now() };
    state.panels = [saved, ...state.panels.filter(p => p.id !== saved.id)];
    // Also index non-empty items in personal single-name library for quick one-by-one reuse
    saved.items.filter(it => it.name).slice().reverse().forEach(it => {
      const c = cleanItem(it);
      if (!c) return;
      const old = state.names.find(x => x.name === c.name);
      const next = { ...c, id: old?.id || c.id, updatedAt: Date.now() };
      state.names = [next, ...state.names.filter(x => x.name !== c.name && x.id !== next.id)];
    });
    persist(); emitChanged();
    return JSON.parse(JSON.stringify(saved));
  }

  function savePanelFromColumn(columnId, title) {
    if (!App.S) throw new Error(L('请先打开项目', 'Open a project first'));
    const colId = columnId || App.activeColumn || 'main';
    const vis = App.rowsInColumn(colId).filter(r => !r.hidden);
    if (!vis.length) throw new Error(L('当前列没有可见蛋白行', 'No visible protein rows in the current column'));
    const items = vis.map(r => ({
      name: r.name || '',
      ...(r.nameRuns ? { nameRuns: JSON.parse(JSON.stringify(r.nameRuns)) } : {}),
      ...(r.weight && r.weight !== 400 ? { weight: r.weight } : {})
    }));
    return savePanel(title, items);
  }

  function applyPanelToColumn(panelIdOrObj, columnId) {
    if (!App.S) return { applied: 0, totalRows: 0, panelCount: 0 };
    const panel = typeof panelIdOrObj === 'string' ? state.panels.find(p => p.id === panelIdOrObj || p.title === panelIdOrObj) : cleanPanel(panelIdOrObj);
    if (!panel) throw new Error(L('找不到该蛋白组合', 'Protein panel not found'));
    const colId = columnId || App.activeColumn || 'main';
    const vis = App.rowsInColumn(colId).filter(r => !r.hidden);
    const limit = Math.min(vis.length, panel.items.length);
    let applied = 0;
    for (let i = 0; i < limit; i++) {
      const it = panel.items[i];
      if (!it || !it.name) continue;
      if (applyItemToRow(vis[i], it)) applied++;
    }
    if (applied > 0) App.commit();
    return { applied, totalRows: vis.length, panelCount: panel.items.length, title: panel.title };
  }

  function removePanel(id) {
    const before = state.panels.length;
    state.panels = state.panels.filter(p => p.id !== id);
    if (state.panels.length !== before) { persist(); emitChanged(); return true; }
    return false;
  }

  function exportBackupJson() {
    return JSON.stringify({
      blotfigProteins: 1,
      exportedAt: new Date().toISOString(),
      names: state.names,
      panels: state.panels
    }, null, 2);
  }

  function importBackupJson(rawText) {
    let parsed;
    try { parsed = JSON.parse(String(rawText || '')); }
    catch (e) { throw new Error(L('备份文件不是有效的 JSON，请重新导出后再导入。', 'This backup file is not valid JSON. Export it again and retry.')); }
    if (!parsed || typeof parsed !== 'object' || (!Array.isArray(parsed.names) && !Array.isArray(parsed.panels))) {
      throw new Error(L('请选择有效的 BlotFigure 蛋白词库备份文件（.json）', 'Choose a valid BlotFigure protein-library JSON file'));
    }
    mergeIntoState(parsed);
    persist(); emitChanged();
    return { names: state.names.length, panels: state.panels.length };
  }

  function renderRichChipHtml(item) {
    const holder = { name: item.name, nameRuns: item.nameRuns };
    const runs = NT.runs(holder);
    const inner = runs.map(r => {
      let h = esc(r.text);
      if (r.italic) h = `<i>${h}</i>`;
      if (r.script === 'sup') h = `<sup>${h}</sup>`;
      else if (r.script === 'sub') h = `<sub>${h}</sub>`;
      if (r.color === 'red') h = `<span class="prot-run-red">${h}</span>`;
      return h;
    }).join('');
    return item.weight && item.weight >= 600 ? `<b style="font-weight:${item.weight}">${inner}</b>` : inner;
  }

  /* ---------- UI 1: Quick chips bar inside #fedBar when editing a protein row name ---------- */
  const quickBar = document.createElement('div');
  quickBar.id = 'protQuickBar';
  quickBar.className = 'prot-quick-bar hidden';
  if ($('fedBar')) $('fedBar').appendChild(quickBar);

  let activeRowId = null, userTypedSinceOpen = false;

  function candidateItems(queryText) {
    const q = userTypedSinceOpen ? String(queryText || '').trim().toLowerCase() : '';
    const customList = state.names.map(x => ({ ...x, isCustom: true }));
    const customSet = new Set(customList.map(x => x.name.toLowerCase()));
    const row = activeRowId && App.S && App.row(activeRowId);
    const kdaSug = row ? (G.ProteinLadders?.suggest(App.rowKda(row)) || []) : [];
    const usedInFig = App.S ? [...new Set(App.S.rows.map(r => r.name).filter(Boolean))] : [];
    const extras = [];
    [...kdaSug, ...usedInFig, ...BUILTIN].forEach(nm => {
      const low = nm.toLowerCase();
      if (!customSet.has(low) && !extras.some(e => e.name.toLowerCase() === low)) {
        extras.push({ id: 'bi_' + nm, name: nm, isCustom: false });
      }
    });
    const all = customList.concat(extras);
    return q ? all.filter(it => it.name.toLowerCase().includes(q)) : all.slice(0, Math.max(13, Math.min(24, customList.length)));
  }

  function renderQuickBar() {
    const api = G.UI?.textEditing, cur = api?.current;
    if (!cur || cur.kind !== 'rowname' || !App.S) {
      quickBar.classList.add('hidden');
      return;
    }
    quickBar.classList.remove('hidden');
    const row = App.row(cur.id);
    const curVal = String(api.box?.value ?? row?.name ?? '').trim();
    const alreadySaved = hasName(curVal);
    const list = candidateItems(curVal);

    quickBar.innerHTML = `<div class="prot-quick-top">`
      + `<button type="button" class="prot-save-btn${alreadySaved ? ' is-saved' : ''}" id="btnSaveProtName"${!curVal ? ' disabled' : ''}>${alreadySaved ? L('★ 更新到常用词库', '★ Update saved name') : L('☆ 存为常用蛋白', '☆ Save to library')}</button>`
      + `<button type="button" class="prot-lib-btn" id="btnOpenProtLibBar">${L('整套组合 / 词库…', 'Panels / library…')}</button>`
      + `<span class="prot-quick-hint">${L('点标签填入并跳下一行', 'Click tag to fill & jump next')}</span>`
      + `</div>`
      + `<div class="prot-quick-chips">`
      + (list.length ? list.map((it, idx) => `<span class="prot-chip-wrap${it.isCustom ? ' custom' : ''}">`
        + `<button type="button" class="prot-chip" data-chip-idx="${idx}" title="${esc(it.isCustom ? L('常用词库（点击填入）', 'Saved name (click to fill)') : L('常用建议（点击填入）', 'Suggested (click to fill)'))}">${it.isCustom ? '★ ' : ''}${renderRichChipHtml(it)}</button>`
        + (it.isCustom ? `<button type="button" class="prot-chip-del" data-del-prot="${esc(it.id)}" title="${esc(L('从常用词库移除', 'Remove from library'))}" aria-label="${esc(L('从常用词库移除', 'Remove from library'))}">×</button>` : '')
        + `</span>`).join('')
        : `<span class="prot-quick-hint">${L('无匹配项，点「☆ 存为常用蛋白」即可保存当前输入', 'No match; click Save to library above to store this name')}</span>`)
      + `</div>`;

    const saveBtn = $('btnSaveProtName');
    if (saveBtn) saveBtn.onclick = e => {
      e.preventDefault(); e.stopPropagation();
      const r = App.row(cur.id);
      const nameNow = String(api.box?.value ?? r?.name ?? '').trim();
      if (!nameNow) return;
      const saved = saveName({
        name: nameNow,
        nameRuns: r && r.name === nameNow ? r.nameRuns : undefined,
        weight: r?.weight
      });
      G.UI?.toast?.(L(`已保存到常用蛋白词库：${saved.name}`, `Saved "${saved.name}" to your protein library`), 2600);
      renderQuickBar();
      api.box?.focus();
    };

    const openBtn = $('btnOpenProtLibBar');
    if (openBtn) openBtn.onclick = e => {
      e.preventDefault(); e.stopPropagation();
      const rowIdKeep = cur.id;
      api.close(false);
      App.selRow = rowIdKeep;
      openLibraryDialog(openBtn);
    };

    quickBar.querySelectorAll('[data-chip-idx]').forEach(btn => btn.onclick = e => {
      e.preventDefault(); e.stopPropagation();
      const picked = list[+btn.dataset.chipIdx];
      const r = App.row(cur.id);
      if (!picked || !r) return;
      const rowIdNow = r.id;
      const colId = App.rowColumn(r);
      const vis = App.rowsInColumn(colId).filter(x => !x.hidden);
      const nextRow = !e.altKey ? vis[vis.findIndex(x => x.id === rowIdNow) + 1] : null;
      applyItemToRow(r, picked);
      if (api.box) api.box.value = picked.name;
      api.close(false);
      // Re-apply rich runs/weight in case close() normalized plain box.value, then replace top snapshot cleanly
      applyItemToRow(r, picked);
      if (App.hist && App.hist.length) App.hist[App.hist.length - 1] = JSON.stringify(App.S);
      App.emit('change');
      if (nextRow) {
        G.UI.openEd('rowname', nextRow.id);
      }
    });

    quickBar.querySelectorAll('[data-del-prot]').forEach(btn => btn.onclick = e => {
      e.preventDefault(); e.stopPropagation();
      removeName(btn.dataset.delProt);
      renderQuickBar();
      api.box?.focus();
    });
    api.refresh?.();
  }

  /* ---------- UI 2: Protein Library & Whole-Column Panel Dialog + Toolbar Button ---------- */
  const dlg = document.createElement('div');
  dlg.id = 'proteinLibDlg';
  dlg.className = 'dlg extra-dialog hidden';
  document.body.appendChild(dlg);
  let returnFocusEl = null;

  function closeLibraryDialog() {
    if (dlg.classList.contains('hidden')) return;
    dlg.classList.add('hidden');
    G.Modal?.closed(dlg, { restore: true });
    returnFocusEl = null;
  }
  dlg.addEventListener('mousedown', e => {
    if (e.target === dlg) closeLibraryDialog();
  });

  function dialogDraft() {
    const active = document.activeElement;
    const out = { title: $('protPanelTitle')?.value, quick: $('protQuickAddInput')?.value, focus: null };
    if (active && dlg.contains(active)) {
      let sel = null;
      if (active.id) sel = '#' + CSS.escape(active.id);
      else if (active.dataset.dlgChip != null) sel = `[data-dlg-chip="${CSS.escape(active.dataset.dlgChip)}"]`;
      else if (active.dataset.applyPanel != null) sel = `[data-apply-panel="${CSS.escape(active.dataset.applyPanel)}"]`;
      else if (active.dataset.delPanel != null) sel = `[data-del-panel="${CSS.escape(active.dataset.delPanel)}"]`;
      else if (active.dataset.dlgDel != null) sel = `[data-dlg-del="${CSS.escape(active.dataset.dlgDel)}"]`;
      if (sel) {
        out.focus = { sel };
        if ('selectionStart' in active && typeof active.selectionStart === 'number') { out.focus.start = active.selectionStart; out.focus.end = active.selectionEnd; }
      }
    }
    return out;
  }
  function restoreDialogDraft(st) {
    if (!st) return;
    if ($('protPanelTitle') && st.title != null && $('protPanelTitle').value !== st.title) $('protPanelTitle').value = st.title;
    if ($('protQuickAddInput') && st.quick != null && $('protQuickAddInput').value !== st.quick) $('protQuickAddInput').value = st.quick;
    if (!st.focus) return;
    let el = dlg.querySelector(st.focus.sel);
    if (!el || !G.Modal?.visible(el)) {
      if (dlg.contains(document.activeElement)) return;
      el = $('protPanelTitle') || $('protQuickAddInput') || $('protDlgDone') || dlg.querySelector('.dlg-x');
    }
    if (!el) return;
    el.focus({ preventScroll: true });
    if (st.focus.start != null && typeof el.setSelectionRange === 'function') try { el.setSelectionRange(st.focus.start, st.focus.end); } catch (e) {}
  }
  function renderLibraryDialog() {
    if (dlg.classList.contains('hidden')) return;
    const st = dialogDraft();
    renderLibraryDialogRaw();
    restoreDialogDraft(st);
  }
  function renderLibraryDialogRaw() {
    if (dlg.classList.contains('hidden')) return;
    const hasSession = !!App.S;
    const colId = hasSession ? (App.activeColumn || 'main') : 'main';
    const cols = hasSession ? App.layoutColumns() : [];
    const colObj = cols.find(c => c.id === colId);
    const colName = !hasSession ? '' : (colObj?.title?.trim() || (cols.length > 1 ? L(`第 ${cols.indexOf(colObj) + 1} 列`, `Column ${cols.indexOf(colObj) + 1}`) : L('当前成图', 'current figure')));
    const visRows = hasSession ? App.rowsInColumn(colId).filter(r => !r.hidden) : [];
    const namedPreview = visRows.map(r => r.name || '—').join(' → ');
    const canSavePanel = visRows.some(r => r.name && r.name.trim());
    const selRow = hasSession && App.selRow ? App.row(App.selRow) : null;

    dlg.innerHTML = `<div class="dlg-body" role="dialog" aria-modal="true" aria-label="${esc(L('常用蛋白词库与命名组合', 'Protein name library and panels'))}" style="max-width:520px;width:92vw">`
      + `<button type="button" class="dlg-x" id="protDlgClose" aria-label="${esc(L('关闭', 'Close'))}">×</button>`
      + `<h3>${L('常用蛋白词库与整套组合', 'Protein name library & panels')}</h3>`
      + `<div class="uh-group">`
      + `<div class="uh-title">${L('整套蛋白组合（按从上到下顺序一键填完一列）', 'Whole-column panels (fill rows top-to-bottom in one click)')}</div>`
      + (hasSession
        ? `<p class="hint" style="margin:0">${L(`${esc(colName)}（${visRows.length} 行）：`, `${esc(colName)} (${visRows.length} rows): `)}<b>${esc(namedPreview || L('暂无蛋白行', 'no rows'))}</b></p>`
          + `<div class="field inline"><input id="protPanelTitle" placeholder="${esc(L('组合名称，如：PI3K-AKT 通路 + GAPDH', 'Panel title, e.g. PI3K-AKT pathway + GAPDH'))}"><button type="button" class="btn sm primary" id="btnSaveCurrentPanel"${canSavePanel ? '' : ' disabled'}>${L('保存当前列为组合', 'Save current column')}</button></div>`
        : `<p class="hint" style="margin:0">${L('打开实验图后可将当前列保存为组合，或将已有组合一键套用到成图。', 'Open a figure to save or apply whole-column protein panels.')}</p>`)
      + `<div class="prot-panel-list" id="protPanelList">`
      + (state.panels.length
        ? state.panels.map(p => `<div class="prot-panel-card" data-panel-id="${esc(p.id)}">`
          + `<div class="prot-panel-info"><b title="${esc(p.title)}">${esc(p.title)}</b><small title="${esc(p.items.map(i => i.name || '—').join(' → '))}">${L(`${p.items.length} 行：`, `${p.items.length} rows: `)}${esc(p.items.map(i => i.name || '—').join(' → '))}</small></div>`
          + `<button type="button" class="btn sm primary" data-apply-panel="${esc(p.id)}"${visRows.length ? '' : ' disabled'}>${L('套用到本列', 'Apply to column')}</button>`
          + `<button type="button" class="x" data-del-panel="${esc(p.id)}" aria-label="${esc(L('删除组合', 'Delete panel'))}" title="${esc(L('删除组合', 'Delete panel'))}">×</button>`
          + `</div>`).join('')
        : `<p class="hint" style="margin:2px 0">${L('还没有保存过整套组合。填好一列蛋白名后点上方「保存当前列为组合」，下次一键按序填完。', 'No saved panels yet. Name a column of proteins and click Save current column above to reuse them in one click.')}</p>`)
      + `</div></div>`

      + `<div class="uh-group">`
      + `<div class="uh-title">${L(`我的常用蛋白名（已存 ${state.names.length} 个，保留斜体/上下标格式）`, `Saved protein names (${state.names.length}; italic/sub/sup preserved)`)}</div>`
      + `<div class="field inline"><input id="protQuickAddInput" placeholder="${esc(L('输入常用抗体 / 蛋白名（可逗号分隔批量添加）', 'Add protein name(s), comma-separated'))}"><button type="button" class="btn sm" id="btnAddSingleProt">${L('＋ 添加', '+ Add')}</button></div>`
      + (selRow ? `<p class="hint" style="margin:0">${L(`当前选中行：<b>${esc(selRow.name || App.rowLabel(selRow))}</b>（点下方标签可直接填入该行）`, `Selected row: <b>${esc(selRow.name || App.rowLabel(selRow))}</b> (click a chip below to apply)`)}</p>` : '')
      + `<div class="prot-quick-chips" style="max-height:120px">`
      + (state.names.length
        ? state.names.map((it, idx) => `<span class="prot-chip-wrap custom">`
          + `<button type="button" class="prot-chip" data-dlg-chip="${idx}">★ ${renderRichChipHtml(it)}</button>`
          + `<button type="button" class="prot-chip-del" data-dlg-del="${esc(it.id)}" aria-label="${esc(L('删除', 'Delete'))}">×</button></span>`).join('')
        : `<span class="hint" style="margin:0">${L('暂无自定义蛋白名。在成图上点蛋白名时也可一键点「☆ 存为常用蛋白」。', 'No custom names saved yet. You can also save any formatted name directly while editing on the figure.')}</span>`)
      + `</div></div>`

      + `<div class="actions">`
      + `<label class="btn sm">${L('导入词库备份', 'Import backup')}<input type="file" id="protImportBackupFile" accept=".json" hidden></label>`
      + `<button type="button" class="btn sm" id="btnExportProtBackup"${state.names.length || state.panels.length ? '' : ' disabled'}>${L('导出词库备份', 'Export backup')}</button>`
      + `<span class="flex"></span>`
      + `<button type="button" class="btn sm primary" id="protDlgDone">${L('完成', 'Done')}</button>`
      + `</div></div>`;

    $('protDlgClose').onclick = closeLibraryDialog;
    $('protDlgDone').onclick = closeLibraryDialog;

    const savePanelBtn = $('btnSaveCurrentPanel');
    if (savePanelBtn) savePanelBtn.onclick = () => {
      try {
        const saved = savePanelFromColumn(colId, $('protPanelTitle').value);
        G.UI?.toast?.(L(`已保存蛋白组合「${saved.title}」（共 ${saved.items.length} 行）`, `Saved protein panel "${saved.title}" (${saved.items.length} rows)`), 3200);
        renderLibraryDialog();
      } catch (err) {
        G.UI?.toast?.(err.message, 3600);
      }
    };

    dlg.querySelectorAll('[data-apply-panel]').forEach(btn => btn.onclick = () => {
      try {
        const res = applyPanelToColumn(btn.dataset.applyPanel, colId);
        closeLibraryDialog();
        const mismatch = res.totalRows !== res.panelCount
          ? L(`（本列 ${res.totalRows} 行，组合 ${res.panelCount} 行，已按前 ${res.applied} 行填入）`, ` (${res.applied} of ${res.totalRows} rows filled from ${res.panelCount}-row panel)`)
          : '';
        G.UI?.toast?.(L(`已按顺序套用蛋白组合「${res.title}」${mismatch}（Ctrl+Z 可撤销）`, `Applied panel "${res.title}"${mismatch} (Ctrl+Z to undo)`), 3800);
      } catch (err) {
        G.UI?.toast?.(err.message, 3600);
      }
    });

    dlg.querySelectorAll('[data-del-panel]').forEach(btn => btn.onclick = () => {
      removePanel(btn.dataset.delPanel);
      renderLibraryDialog();
    });

    const addSingle = () => {
      const raw = $('protQuickAddInput')?.value || '';
      const parts = raw.split(/[,，;\n]+/).map(s => s.trim()).filter(Boolean);
      if (!parts.length) return;
      parts.slice().reverse().forEach(nm => saveName(nm));
      $('protQuickAddInput').value = '';
      renderLibraryDialog();
      $('protQuickAddInput')?.focus();
    };
    if ($('btnAddSingleProt')) $('btnAddSingleProt').onclick = addSingle;
    if ($('protQuickAddInput')) $('protQuickAddInput').addEventListener('keydown', e => {
      if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); addSingle(); }
    });

    dlg.querySelectorAll('[data-dlg-chip]').forEach(btn => btn.onclick = () => {
      const it = state.names[+btn.dataset.dlgChip];
      if (!it || !selRow) return;
      applyItemToRow(selRow, it);
      App.commit();
      G.UI?.toast?.(L(`已填入选中行：${it.name}（Ctrl+Z 可撤销）`, `Applied "${it.name}" to selected row (Ctrl+Z to undo)`), 2600);
      renderLibraryDialog();
    });

    dlg.querySelectorAll('[data-dlg-del]').forEach(btn => btn.onclick = () => {
      removeName(btn.dataset.dlgDel);
      renderLibraryDialog();
    });

    if ($('btnExportProtBackup')) $('btnExportProtBackup').onclick = () => {
      G.Export.download(new Blob([exportBackupJson()], { type: 'application/json' }), 'blotfigure_protein_library.json');
    };
    if ($('protImportBackupFile')) $('protImportBackupFile').onchange = async e => {
      const file = e.target.files && e.target.files[0];
      if (!file) return;
      try {
        const res = importBackupJson(await file.text());
        G.UI?.toast?.(L(`已导入蛋白词库（共 ${res.names} 个常用名、${res.panels} 套组合）`, `Imported protein library (${res.names} names, ${res.panels} panels)`), 3400);
        renderLibraryDialog();
      } catch (err) {
        G.UI?.toast?.(err.message, 4000);
      }
    };
  }

  function openLibraryDialog(anchor) {
    returnFocusEl = anchor && G.Modal?.visible(anchor) ? anchor : (document.activeElement && document.activeElement !== document.body && G.Modal?.visible(document.activeElement) ? document.activeElement : null);
    dlg.classList.remove('hidden');
    renderLibraryDialog();
    G.Modal?.opened(dlg, { opener: returnFocusEl, initial: $('protPanelTitle') || $('protQuickAddInput') || $('protDlgDone') });
  }

  // Add toolbar button in #figureToolbar and a compact button in Step 5 (#secNames)
  const toolbar = $('figureToolbar');
  let toolbarBtn = null;
  if (toolbar) {
    toolbarBtn = document.createElement('button');
    toolbarBtn.id = 'btnProteinLibrary';
    toolbarBtn.type = 'button';
    toolbarBtn.className = 'btn sm ghost';
    toolbarBtn.dataset.zh = '蛋白词库 ▾';
    toolbarBtn.dataset.en = 'Protein names ▾';
    toolbarBtn.textContent = L('蛋白词库 ▾', 'Protein names ▾');
    toolbarBtn.onclick = e => { e.stopPropagation(); openLibraryDialog(toolbarBtn); };
    toolbar.appendChild(toolbarBtn);
  }
  const secNamesLead = document.querySelector('#secNames .lead');
  let step5Btn = null;
  if (secNamesLead) {
    const host = document.createElement('div');
    host.className = 'actions';
    host.style.margin = '4px 0 8px';
    step5Btn = document.createElement('button');
    step5Btn.id = 'btnProteinLibraryStep5';
    step5Btn.type = 'button';
    step5Btn.className = 'btn sm';
    step5Btn.dataset.zh = '★ 常用蛋白词库与整套组合…';
    step5Btn.dataset.en = '★ Saved protein names & panels…';
    step5Btn.textContent = L('★ 常用蛋白词库与整套组合…', '★ Saved protein names & panels…');
    step5Btn.onclick = e => { e.stopPropagation(); openLibraryDialog(step5Btn); };
    host.appendChild(step5Btn);
    secNamesLead.after(host);
  }

  function syncToolbarState() {
    if (toolbarBtn) toolbarBtn.disabled = !App.S;
    if (step5Btn) step5Btn.disabled = !App.S;
  }
  G.Modal?.register(dlg, { close: () => closeLibraryDialog(), fallback: () => [toolbarBtn, step5Btn].find(b => b && G.Modal?.visible(b)) || null });
  App.on(() => {
    syncToolbarState();
    if (!dlg.classList.contains('hidden')) renderLibraryDialog();
  });
  G.addEventListener('blotfigure-proteins-changed', () => {
    if (!quickBar.classList.contains('hidden')) renderQuickBar();
    if (!dlg.classList.contains('hidden')) renderLibraryDialog();
  });
  G.I18N?.onChange(() => {
    if (toolbarBtn) toolbarBtn.textContent = L('蛋白词库 ▾', 'Protein names ▾');
    if (step5Btn) step5Btn.textContent = L('★ 常用蛋白词库与整套组合…', '★ Saved protein names & panels…');
    if (!quickBar.classList.contains('hidden')) renderQuickBar();
    if (!dlg.classList.contains('hidden')) renderLibraryDialog();
  });
  syncToolbarState();

  G.ProteinNames = {
    ready,
    flush: () => writeQueue,
    get persistent() { return durable || !!G.PrefStorage?.persistent; },
    custom: () => JSON.parse(JSON.stringify(state.names)),
    panels: () => JSON.parse(JSON.stringify(state.panels)),
    saveName,
    removeName,
    hasName,
    applyItemToRow,
    savePanel,
    savePanelFromColumn,
    applyPanelToColumn,
    removePanel,
    exportBackupJson,
    importBackupJson,
    openLibrary: openLibraryDialog,
    closeLibrary: closeLibraryDialog,
    onEditorOpened(edit) {
      activeRowId = edit?.kind === 'rowname' ? edit.id : null;
      userTypedSinceOpen = false;
      renderQuickBar();
    },
    onEditorInput(edit) {
      if (edit?.kind === 'rowname') {
        userTypedSinceOpen = true;
        renderQuickBar();
      }
    },
    onEditorClosed() {
      activeRowId = null;
      userTypedSinceOpen = false;
      quickBar.classList.add('hidden');
    }
  };
})(window);
