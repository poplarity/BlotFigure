/* Figure layout: state -> SVG (pt units). Figure columns on a common grid across rows, white gaps where
 * neighbouring columns are not neighbouring lanes of one box; each row is drawn from its boxes as
 * straightened crops scaled so the lane spacing matches the grid. Beside the bands, each on the side chosen:
 * kDa ticks, target-band arrows, protein names, then side brackets; lane numbers / conditions / lane labels / groups
 * on top.
 * Text sizes: the figure font, else per kind (lane names, marker labels, protein names) or per item (a group,
 * a condition row, an arrow). Group labels never collide (wrapped, shrunk or moved up a tier, as GelFigure). */
(function (G) {
  'use strict';
  const App = G.BApp, MM = 72 / 25.4;
  const L = G.L || (zh => zh);
  const mctx = document.createElement('canvas').getContext('2d');
  const FT=G.FigureText;
  let family='Arial';
  /* *italic* runs. A star opens only before a non-space and closes only after one, never right after its opener
   * (as Markdown): the rest stay stars ("WT*", "siRNA* control", "**", "a * b") instead of vanishing.
   * Private-use characters: LIT a star kept as it is; TOG an italic switch put in by the line breaking */
  const LIT = '\uE000', TOG = '\uE001';
  function litStar(s) {
    s = String(s);
    if (!s.includes('*')) return s;
    const c = s.split(''), sp = ch => ch === undefined || /\s/.test(ch);
    let open = -1;
    for (let i = 0; i < c.length; i++) {
      if (c[i] !== '*') continue;
      if (open >= 0 && i > open + 1 && !sp(c[i - 1])) { open = -1; continue; }
      if (!sp(c[i + 1])) { if (open >= 0) c[open] = LIT; open = i; continue; }
      c[i] = LIT;
    }
    if (open >= 0) c[open] = LIT;
    return c.join('');
  }
  const runs = t => { t = String(t); return (t.includes(TOG) ? t.split(TOG) : litStar(t).split('*')).map((s, i) => ({ t: s.replace(/\uE000/g, '*'), it: i % 2 === 1 })).filter(r => r.t); };
  function measure(text, pt, bold) {
    if(typeof text==='object')return FT.metrics(text,pt,family,false,bold).width;
    let w = 0, wt = FT.weightOf(bold);
    runs(text).forEach(r => { mctx.font = `${r.it ? 'italic ' : ''}${wt} ${pt * 4}px ${FT.fontStack(family)}`; w += mctx.measureText(r.t).width / 4; });
    return w;
  }
  const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  const f = v => (Math.round(v * 100) / 100).toString();
  const PH = '#aab3be';                 // grey placeholders in the preview (never exported)
  let usedMin = Infinity;               // the smallest text printed in this build (pre-flight)
  function text(t, x, y, pt, anchor, extra, weight) {
    const wa = FT.weightAttr(weight);
    if(typeof t==='object'){const m=FT.metrics(t,pt,family,false,weight);if(!(extra||'').includes(PH))for(const r of m.runs)usedMin=Math.min(usedMin,r.pt);return FT.svg(m,x,y,pt,anchor,wa+(extra||''));}
    if (!(extra || '').includes(PH) && String(t).trim()) usedMin = Math.min(usedMin, pt);
    return `<text x="${f(x)}" y="${f(y)}" font-size="${f(pt)}" text-anchor="${anchor}"${wa}${extra || ''}>${runs(t).map(r => r.it ? `<tspan font-style="italic">${esc(r.t)}</tspan>` : esc(r.t)).join('')}</text>`;
  }
  // a symbol as it is (in text() a * starts italics)
  const symText = (t, x, y, pt, anchor, weight) => { usedMin = Math.min(usedMin, pt); return `<text x="${f(x)}" y="${f(y)}" font-size="${f(pt)}" text-anchor="${anchor}"${FT.weightAttr(weight)}>${esc(t)}</text>`; };
  const symWidth = (t, pt, weight) => { mctx.font = `${FT.weightOf(weight)} ${pt * 4}px ${FT.fontStack(family)}`; return mctx.measureText(t).width / 4; };
  const line = (x1, y1, x2, y2, lw) => `<line x1="${f(x1)}" y1="${f(y1)}" x2="${f(x2)}" y2="${f(y2)}" stroke="#000" stroke-width="${f(lw)}"/>`;

  // ---- multi-line labels (as GelFigure) ----
  const LEAD = 1.18;   // line spacing, × font size
  // lines whose last baseline is y (they stack upwards from the line they label)
  const textLines = (labels, positionX, baselineY, size, anchor, extra, leading = size * LEAD, weight = 400) => '<g data-pptx-lines="1">' + labels.map((label, index) => text(label, positionX, baselineY - (labels.length - 1 - index) * leading, size, anchor, extra, weight)).join('') + '</g>';
  function vertical(t, pt, weight) {
    mctx.font = `${FT.weightOf(weight)} ${pt * 4}px ${FT.fontStack(family)}`;
    const m=mctx.measureText(t);
    return {ascent:(m.fontBoundingBoxAscent || m.actualBoundingBoxAscent || pt*3.8)/4, descent:(m.fontBoundingBoxDescent || m.actualBoundingBoxDescent || pt*.8)/4};
  }
  /* a label broken into lines no wider than maxW; typed breaks (\n) kept. Chinese / Japanese characters break
   * anywhere, other words after a space, "-" or "/"; *italic* runs closed at a line end and reopened */
  const CJK = '\\u2E80-\\u9FFF\\uF900-\\uFAFF\\uFF00-\\uFFEF\\u3000-\\u303F';
  // (the italic switches as TOG: a line that ends or starts inside italics is closed / reopened unambiguously)
  const TOKENS = new RegExp(`${TOG}|[${CJK}]|\\s+|[^\\s${TOG}${CJK}]+?[-/]|[^\\s${TOG}${CJK}]+`, 'g');
  function wrapText(t, pt, maxW, weight) {
    const out = [];
    let it = false;
    litStar(t).replace(/\*/g, TOG).split('\n').forEach(par => {
      let startIt = it, cur = '';
      const ln = (s, endIt) => (startIt ? TOG : '') + s.replace(new RegExp(`\\s+(${TOG}*)$`), '$1') + (endIt ? TOG : '');
      for (const tk of par.match(TOKENS) || []) {
        if (tk === TOG) { cur += tk; it = !it; continue; }
        if (cur.split(TOG).join('').trim() && measure(ln(cur + tk, it), pt, weight) > maxW) { out.push(ln(cur, it)); startIt = it; cur = /^\s+$/.test(tk) ? '' : tk; }
        else cur += tk;
      }
      out.push(ln(cur, it));
    });
    return out.filter((l, i, a) => l.split(TOG).join('').trim() || a.length === 1);
  }
  // as few lines as wrapText needs, evened out ("磷酸化 / 蛋白" rather than "磷酸化蛋 / 白")
  function balancedWrap(t, pt, maxW, weight) {
    const first = wrapText(t, pt, maxW, weight);
    if (first.length < 2) return first;
    let lo = maxW * 0.2, hi = maxW, best = first;
    for (let i = 0; i < 14; i++) { const mid = (lo + hi) / 2, l = wrapText(t, pt, mid, weight); if (l.length <= first.length) { hi = mid; best = l; } else lo = mid; }
    return best;
  }

  function buildSingle(preview, column, slots, forPPT) {
    usedMin = Infinity;
    const S = App.columnState(column.id), st = S.style, pt = st.fontPt, lw = st.lineWidthPt, P = !!preview;
    family=FT.fontName(st.fontFamily);
    // per-kind sizes (null = the figure font)
    const lp = st.lanePt || pt, mp = st.markerPt || pt, np = st.namePt || pt;
    const ph = ` fill="${PH}"`;
    const ed = (attrs, inner) => (P ? `<g ${attrs} data-column="${column.id}" class="ed">${inner}</g>` : inner);
    const C = App.columns(column.id), segs = C.segs, lanes = segs.flat();
    const laneW = st.mmPerLane * MM, gap = 1.6;
    // x of each figure lane centre
    const X = new Map(); let x = 0;
    segs.forEach((sg, si) => { if (si) x += gap; sg.forEach(j => { X.set(j, x + laneW / 2); x += laneW; }); });
    const W = x;
    const els = [], warnings = [], overlaps = [];
    const overlap = msg => { if (!overlaps.includes(msg)) { overlaps.push(msg); warnings.push(msg); } };
    const box = { x0: 0, y0: 0, x1: W, y1: 0 };
    const grow = (a, b, c, d) => { box.x0 = Math.min(box.x0, a); box.y0 = Math.min(box.y0, b); box.x1 = Math.max(box.x1, c); box.y1 = Math.max(box.y1, d); };
    if (!lanes.length) return { svg: '<svg xmlns="http://www.w3.org/2000/svg" width="10" height="10"/>', w: 10, h: 10, warnings, overlaps, angle: 0, minPt: pt };

    /* ---- rows ---- */
    // (protein names and the kDa scale each on the left or the right; on the same side the names go outside)
    const mwRight = st.mwSide === 'right', nameLeft = st.nameSide === 'left';
    const rows = C.rows, rowNames = [], ticksOut = [], arrowsOut = [];
    let y = 0, maxLeft = 0, maxRight = 0, tickLabW = 0;
    const rowBoxes = [], exportSlices = [],sourceRegions=[];   // the kDa header sits just above the first row
    rows.forEach((row, ri) => {
      if (slots) y = slots[ri];
      else if (ri) y += st.rowGapPt;
      const pitch = App.rowPitch(row), sc = laneW / pitch;       // pt per image px
      const h = (row.above + row.below) * sc;
      const step = Math.max(0.35, Math.min(2, pitch / 60));      // ~60 px per lane in the raster
      const srcOf = new Map(C.vis.map((j, k) => [j, C.src[ri][k]]));
      // one image per run of columns that are neighbouring lanes of one box; no lane = background
      segs.forEach(run => {
        let cur = null;
        const flush = () => {
          if (!cur) return;
          const ras = forPPT ? {href:""} : App.runRaster(row, cur.sg, cur.pc, cur.i0, cur.i1, step);
          const imageId = row.id+"_"+App.boxId(cur.sg)+"_"+cur.i0+"_"+cur.i1;
          if(forPPT)exportSlices.push({id:imageId,row,sg:cur.sg,pc:cur.pc,i0:cur.i0,i1:cur.i1});
          const left = srcOf.get(cur.j0 - 1), right = srcOf.get(cur.j0 + cur.i1 - cur.i0 + 1);
          const gL = left && (left.sg !== cur.sg || left.i !== cur.i0 - 1) ? gap / 2 : 0;
          const gR = right && (right.sg !== cur.sg || right.i !== cur.i1 + 1) ? gap / 2 : 0;
          const x0 = X.get(cur.j0) - laneW / 2 + gL, w = (cur.i1 - cur.i0 + 1) * laneW - gL - gR;
          const iy = y + (row.above - App.boxAbove(row, cur.sg)) * sc, ih = (App.boxAbove(row, cur.sg) + App.boxBelow(row, cur.sg)) * sc;
          sourceRegions.push({row:row.id,box:App.boxId(cur.sg),column:column.id,x:x0,y:iy,w,h:ih,u0:App.laneLeft(cur.sg,cur.i0),u1:App.laneRight(cur.sg,cur.i1),v0:cur.sg.vc-App.boxAbove(row,cur.sg),v1:cur.sg.vc+App.boxBelow(row,cur.sg)});
          const tag = P ? `data-column="${column.id}" data-row="${row.id}" data-piece="${cur.sg.piece}" data-box="${App.boxId(cur.sg)}" ` : '';
          els.push(`<image ${forPPT?`data-pptx-image="${imageId}" `:""}${tag}x="${f(x0)}" y="${f(iy)}" width="${f(w)}" height="${f(ih)}" preserveAspectRatio="none" href="${ras.href}" xlink:href="${ras.href}"/>`);
          if(P&&App.selectedBoxes.has(App.boxId(cur.sg)))els.push(`<rect x="${f(x0)}" y="${f(iy)}" width="${f(w)}" height="${f(ih)}" fill="#2f6feb" fill-opacity="0.08" stroke="#2f6feb" stroke-width="1.1" pointer-events="none"/>`);
          if (st.border) els.push(`<rect ${tag}x="${f(x0)}" y="${f(iy)}" width="${f(w)}" height="${f(ih)}" fill="none" stroke="#000" stroke-width="${f(lw)}" pointer-events="none"/>`);
          cur = null;
        };
        run.forEach(j => {
          const s = srcOf.get(j);
          if (s && cur && s.sg === cur.sg && s.i === cur.i1 + 1) cur.i1 = s.i;
          else { flush(); if (s && s.pc) cur = { sg: s.sg, pc: s.pc, i0: s.i, i1: s.i, j0: j }; }
        });
        flush();
      });
      if (P && App.selRow === row.id) els.push(`<rect x="-1" y="${f(y - 1)}" width="${f(W + 2)}" height="${f(h + 2)}" fill="none" stroke="#2f6feb" stroke-width="1.2" pointer-events="none"/>`);
      // protein name (placed once the width of the kDa scale is known)
      const nm = row.name ? FT.label(row) : (P ? L('蛋白名', 'Protein name') : '');
      const kdaHint = App.rowKda(row);
      rowNames.push({ row, nm, y: y + h / 2, h, hint: !row.name && P && kdaHint ? `≈${Math.round(kdaHint)} kDa` : '' });
      // target-band arrows of the row, at their band (placed once the widths beside the bands are known)
      (S.arrows || []).forEach((a, k) => {
        if (a.row !== row.id) return;
        const ya = y + (App.arrowV(a) - (row.segs[0].vc - row.above)) * sc, lab = App.arrowLabel(a), wait = !lab && P && a.sym === '◀' && a.auto;
        let rich=lab|| (wait?'? kDa':'');if(a.textRuns&&lab.startsWith(a.text||'')){rich={name:lab,nameRuns:[...G.NameText.runs({name:a.text,nameRuns:a.textRuns}),{text:lab.slice((a.text||'').length)}]};}
        if (ya >= y - 0.5 && ya <= y + h + 0.5) arrowsOut.push({ a, k, y: ya, label:rich, wait, pt: a.pt || pt });
      });
      // Every hand-set tick is retained, including single marks and marks from other boxes in a joined row.
      const b = App.blot(row.blot);
      const mwUnit = ['kDa', 'kDa-inline', 'none'].includes(st.mwUnit) ? st.mwUnit : (st.unitHeader === false ? 'none' : 'kDa');
      const mwWeight = FT.weightOf(st.markerWeight);
      if (st.showMW) row.segs.forEach(sg => {
        const all = App.pieceTicks(b, App.piece(b, sg.piece), sg);
        const inside = all.filter(t => t.v >= sg.vc - App.boxAbove(row, sg) && t.v <= sg.vc + App.boxBelow(row, sg));
        inside.filter(t => !(row.hiddenMarkers || []).includes(t.id)).forEach(t => {
          const yy = y + (t.v - sg.vc + row.above) * sc;
          if (ticksOut.some(o => o.row === row.id && o.k === t.k && Math.abs(o.y - yy) < 0.6)) return;
          const lab = mwUnit === 'kDa-inline' ? `${t.k} kDa` : String(t.k);
          ticksOut.push({ id: t.id, k: t.k, label: lab, pt: mp, y: yy, row: row.id, box: App.boxId(sg) });
          tickLabW = Math.max(tickLabW, measure(lab, mp, mwWeight));
        });
        if (all.length && !inside.length) warnings.push(L(`框 ${App.boxLabel(sg)} 内没有已标的 Marker 刻度；可扩大框的上下范围或在附近补标。`,
          `Box ${App.boxLabel(sg)} has no marked ticks within its crop; enlarge its vertical range or mark a nearby band.`));
      });
      rowBoxes.push({ id: row.id, columnId: column.id, x0: 0, x1: W, y, h });
      y += h;
    });
    const H = y;
    // beside the bands, outwards: the kDa scale, the target-band arrows, the names (each on its own side)
    // Fixed short ticks and a single aligned label column. Calibration positions never move.
    const mwUnit = ['kDa', 'kDa-inline', 'none'].includes(st.mwUnit) ? st.mwUnit : (st.unitHeader === false ? 'none' : 'kDa');
    const mwWeight = FT.weightOf(st.markerWeight);
    let previous = null, markerFit = mp;
    ticksOut.sort((a,b) => a.y-b.y).forEach(t => {
      mctx.font = `${mwWeight} ${mp * 4}px ${FT.fontStack(family)}`;
      const metric = mctx.measureText(t.label), asc = (metric.actualBoundingBoxAscent || mp * 2.8) / 4;
      const desc = (metric.actualBoundingBoxDescent || 0) / 4, height = asc + desc, margin = 0.3;
      const crowded = previous && t.y - previous.y < (height + previous.height) / 2 + margin;
      if (previous) markerFit = Math.min(markerFit, mp * Math.max(0, t.y - previous.y - margin) / Math.max(0.1, (height + previous.height) / 2));
      if (crowded) overlap(L('Marker 数字确实重叠：可统一缩小字号、加大行距，或点数字隐藏不需要的刻度。', 'Marker numbers overlap: reduce the global font, increase the row gap, or click a number to hide an unneeded tick.'));
      const d = st.tickLenPt + 2.5, tx = mwRight ? W + d : -d, tw = measure(t.label, mp, mwWeight);
      const mark = line(mwRight ? W + 1 : -d + 1, t.y, mwRight ? W + d - 1 : -1, t.y, lw)
        + `<rect x="${f(mwRight ? tx - .5 : tx - tw - .5)}" y="${f(t.y - height / 2 - .3)}" width="${f(tw + 1)}" height="${f(height + .6)}" fill="${P && crowded ? '#fff2d8' : '#fff'}"/>`
        + text(t.label, tx, t.y + (asc - desc) / 2, mp, mwRight ? 'start' : 'end', '', mwWeight);
      els.push(`<g data-marker-box="${t.box}" data-marker-size="${t.k}">${ed(`data-edit="marker" data-row="${t.row}" data-mark="${t.id}"`, mark)}</g>`);
      grow(mwRight ? W : tx - tickLabW, t.y - height / 2, mwRight ? tx + tickLabW : 0, t.y + height / 2);
      previous = { y: t.y, height };
    });
    const hasUnit = st.showMW && st.unitHeader !== false && mwUnit === 'kDa' && ticksOut.length > 0;
    const unitText = '(kDa)', unitY = Math.min((rowBoxes[0]?.y || 0) + mp + 1, ...ticksOut.map(t=>t.y-mp*1.2));
    const scaleW = ticksOut.length ? st.tickLenPt + 2.5 + Math.max(tickLabW,hasUnit?measure(unitText,mp,mwWeight):0) : 0;
    if (mwRight) maxRight = scaleW; else maxLeft = scaleW;
    const scaleOn = right => (right === mwRight && scaleW ? scaleW + 2 : 0), arrowW = { left: 0, right: 0 };
    arrowsOut.forEach(t => {
      t.right = t.a.side !== 'left';
      t.as = t.pt * 0.8;
      t.wt = FT.weightOf(t.a.weight);
      t.w = (t.a.sym === '◀' ? t.as : symWidth(t.a.sym, t.pt, t.wt)) + (t.label ? 2 + measure(t.label, t.pt, t.wt) : 0);
      arrowW[t.right ? 'right' : 'left'] = Math.max(arrowW[t.right ? 'right' : 'left'], t.w);
    });
    arrowsOut.forEach(t => {
      // an arrowhead pointing at the band (or a symbol: *, #, †) and its text
      const dir = t.right ? 1 : -1, x0 = (t.right ? W : 0) + dir * (2 + scaleOn(t.right)), anchor = t.right ? 'start' : 'end', apt = t.pt;
      let g;
      if (t.a.sym === '◀') {
        const b = x0 + dir * t.as;
        g = `<path d="M${f(x0)} ${f(t.y)}L${f(b)} ${f(t.y - t.as * 0.55)}L${f(b)} ${f(t.y + t.as * 0.55)}Z"/>` + (t.label ? text(t.label, b + dir * 2, t.y + apt * 0.35, apt, anchor, t.wait ? ph : '', t.wt) : '');
      } else {
        // (an asterisk sits high in its line: lowered onto the band)
        const sw = symWidth(t.a.sym, apt, t.wt);
        g = symText(t.a.sym, x0, t.y + apt * (t.a.sym === '*' ? 0.55 : 0.35), apt, anchor, t.wt) + (t.label ? text(t.label, x0 + dir * (sw + 2), t.y + apt * 0.35, apt, anchor, '', t.wt) : '');
      }
      const hit = P ? `<rect x="${f(Math.min(x0, x0 + dir * t.w))}" y="${f(t.y - apt * 0.7)}" width="${f(t.w)}" height="${f(apt * 1.4)}" fill="transparent"/>` : '';
      els.push(ed(`data-edit="arrow" data-k="${t.k}"`, hit + `<g fill="${FT.color(t.a.color)}">${g}</g>`));
      grow(Math.min(x0, x0 + dir * t.w), t.y - apt * 1.02, Math.max(x0, x0 + dir * t.w), t.y + apt * 0.82);
    });
    if (arrowW.right) maxRight = Math.max(maxRight, 2 + scaleOn(true) + arrowW.right);
    if (arrowW.left) maxLeft = Math.max(maxLeft, 2 + scaleOn(false) + arrowW.left);
    const sideW = nameLeft ? arrowW.left : arrowW.right;
    const off = 3 + ((nameLeft ? !mwRight : mwRight) && scaleW ? scaleW + 2 : 0) + (sideW ? sideW + 4 : 0);
    rowNames.forEach((n, i) => {
      const x = nameLeft ? -off : W + off, anchor = nameLeft ? 'end' : 'start', wt = FT.weightOf(n.row.weight);
      if (n.nm) {
        els.push(ed(`data-edit="rowname" data-row="${n.row.id}"`, text(n.nm, x, n.y + np * 0.35, np, anchor, n.row.name ? ` fill="${FT.color(n.row.nameColor)}"` : ph, wt)));
        const w = off + measure(n.nm, np, wt);
        if(typeof n.nm==='object'){const m=FT.metrics(n.nm,np,family,false,wt),start=nameLeft?x-m.width:x;grow(start+m.left,n.y+np*.35-m.ascent,start+m.right,n.y+np*.35+m.descent);}
        if (nameLeft) maxLeft = Math.max(maxLeft, w); else maxRight = Math.max(maxRight, w);
        // names of neighbouring thin rows run into each other
        const nx = rowNames[i + 1];
        if (nx && nx.nm && n.row.name && nx.row.name && nx.y - n.y < np * 1.05) overlap(L(`「${n.row.name}」和「${nx.row.name}」两行太窄，蛋白名会重叠：减小蛋白名字号，或加大行距、把框上下拉高`,
          `Rows "${n.row.name}" and "${nx.row.name}" are too thin, so their protein names overlap: use a smaller font size for protein names, a larger row gap or taller boxes`));
      }
      if (n.hint) {
        const hs = np * 0.8, hy = n.y + np * 1.35, hm = FT.metrics(n.hint, hs, family, false, false);
        els.push(text(n.hint, x, hy, hs, anchor, ph));
        const w = off + measure(n.hint, hs);
        if (nameLeft) maxLeft = Math.max(maxLeft, w); else maxRight = Math.max(maxRight, w);
        // an unnamed last row's hint sits below its centre: include it in the viewBox so it is never clipped
        grow(anchor === 'end' ? x - hm.right : x + hm.left, hy - hm.ascent, anchor === 'end' ? x - hm.left : x + hm.right, hy + hm.descent);
      }
    });
    /* side brackets (as GelFigure's), outermost on their side: over rows (IP / Input) or part of one (a smear).
     * Narrow ones first; one stepped out past another on its side at the same heights. A hidden end row: the
     * bracket ends at the nearest row shown */
    const ord = new Map(S.rows.map((r, i) => [r.id, i])), rbOf = new Map(rowBoxes.map(rb => [rb.id, rb])), brs = [];
    (S.brackets || []).forEach((bk, k) => {
      let a = { id: bk.r0, f: bk.f0 }, c = { id: bk.r1, f: bk.f1 };
      if (!ord.has(a.id) || !ord.has(c.id)) return;
      if (ord.get(a.id) > ord.get(c.id) || (a.id === c.id && a.f > c.f)) [a, c] = [c, a];
      const inside = rowBoxes.filter(rb => ord.get(rb.id) >= ord.get(a.id) && ord.get(rb.id) <= ord.get(c.id));
      if (!inside.length) return;
      const ta = rbOf.get(a.id), tc = rbOf.get(c.id), last = inside[inside.length - 1];
      const y1 = ta ? ta.y + a.f * ta.h : inside[0].y, y2 = tc ? tc.y + c.f * tc.h : last.y + last.h;
      if (y2 - y1 >= 1) brs.push({ bk, k, y1, y2 });
    });
    const base = { left: maxLeft, right: maxRight }, placedBr = { left: [], right: [] };
    brs.sort((p, q) => (p.y2 - p.y1) - (q.y2 - q.y1)).forEach(o => {
      const side = o.bk.side === 'right' ? 'right' : 'left', dir = side === 'right' ? 1 : -1, bp = o.bk.pt || pt, tk = pt * 0.45;
      const txt = o.bk.text || (P ? L('点击输入', 'Click to type') : ''), ls = txt ? String(txt).split('\n') : [];
      const vertical = !!o.bk.vertical, textW = Math.max(0, ...ls.map(t => measure(t, bp))), textH = ls.length ? bp + (ls.length - 1) * bp * LEAD : 0;
      const tw = vertical ? textH : textW, th = vertical ? textW : textH;
      const ym = (o.y1 + o.y2) / 2, yy1 = Math.min(o.y1, ym - th / 2), yy2 = Math.max(o.y2, ym + th / 2);
      let off = base[side] + 3;
      // (groups one above the other, IP over Input, share a column: only a real overlap steps out)
      placedBr[side].filter(q => yy1 < q.y2 - 0.5 && yy2 > q.y1 + 0.5).forEach(q => { off = Math.max(off, q.end + 2.5); });
      const xb = (side === 'right' ? W : 0) + dir * (off + tk), tx = xb + dir * 2;
      const path = o.bk.line ? `M${f(xb)} ${f(o.y1)}L${f(xb)} ${f(o.y2)}` : `M${f(xb - dir * tk)} ${f(o.y1)}L${f(xb)} ${f(o.y1)}L${f(xb)} ${f(o.y2)}L${f(xb - dir * tk)} ${f(o.y2)}`;
      const hit = P ? `<rect x="${f(Math.min(xb - dir * tk, tx + dir * tw) - 1)}" y="${f(yy1 - 1)}" width="${f(tk + 2 + tw + 2)}" height="${f(yy2 - yy1 + 2)}" fill="transparent"/>` : '';
      const labelLines=FT.lines(FT.label(o.bk,'text'),ls),colour=FT.color(o.bk.color),extra=o.bk.text?` fill="${colour}"`:ph,bwt=FT.weightOf(o.bk.weight);
      const handles=P?[o.y1,o.y2].map((yy,end)=>`<rect data-bracket-end="${end}" data-bracket="${o.k}" x="${f(xb-2)}" y="${f(yy-2)}" width="4" height="4" fill="#fff" stroke="#2f6feb" stroke-width=".6"/>`).join(''):'';
      els.push(ed(`data-edit="bracket" data-k="${o.k}"`, hit + `<path d="${path}" fill="none" stroke="${colour}" stroke-width="${f(lw)}"/>` +
        (ls.length ? (vertical ? `<g transform="translate(${f(tx + dir * tw / 2)},${f(ym)}) rotate(-90)">${textLines(labelLines, 0, bp * 0.35 + (ls.length - 1) * bp * LEAD / 2, bp, 'middle', extra, bp * LEAD, bwt)}</g>` : textLines(labelLines, tx, ym + bp * 0.35 + (ls.length - 1) * bp * LEAD / 2, bp, side === 'right' ? 'start' : 'end', extra, bp * LEAD, bwt)) : '')+handles));
      const end = off + tk + 2 + tw;
      placedBr[side].push({ y1: yy1, y2: yy2, end });
      if (side === 'right') maxRight = Math.max(maxRight, end); else maxLeft = Math.max(maxLeft, end);
      grow(0, yy1, W, yy2);
    });
    grow(-maxLeft, 0, W + maxRight, H);
    const notes=G.WBNoteRender.build({S,column,preview:P,forPPT,regions:sourceRegions,rowBoxes,W,H,pt,measure,vertical,text,textLines,grow,left:maxLeft,right:maxRight});
    els.push(notes.content);exportSlices.push(...notes.slices);
    let bodyX0 = -maxLeft, bodyX1 = W + maxRight;
    (notes.hits || []).forEach(nh => {
      if (nh.y < H + 1 && nh.y + nh.h > -1) {
        bodyX0 = Math.min(bodyX0, nh.x);
        bodyX1 = Math.max(bodyX1, nh.x + nh.w);
      }
    });

    /* ---- top stack (y grows negative): lane numbers, then either conditions -> lane names (default)
     * or lane names hugging the bands -> conditions above them, then groups ---- */
    let yTop = -st.labelGapPt;
    if (st.laneNumbers) {
      const mode = ['all', 'sample', 'col'].includes(st.laneNumberMode) ? st.laneNumberMode : 'all';
      const isMarkerLane = l => !!(l && (l.isMarker === true || (l.isMarker !== false && /^(?:m|mw|marker|markers|ladder|protein\s*marker|蛋白\s*marker)$/i.test(String(l.name || '').trim()))));
      let seq = 0;
      lanes.forEach((j, i) => {
        const l = S.lanes[j - 1];
        if (mode === 'sample' && isMarkerLane(l)) return;
        seq++;
        const num = String(mode === 'col' ? j : mode === 'sample' ? seq : i + 1);
        const xc = X.get(j), half = measure(num, lp) / 2, v = vertical(num, lp);
        els.push(text(num, xc, yTop, lp, 'middle'));
        grow(xc - half, yTop - v.ascent, xc + half, yTop + v.descent);
      });
      if (seq > 0) yTop -= lp * 1.25;
    }
    const drawConditions = () => {
      const conditionWidths = { left: 0, right: 0 };
      const conditions = S.conditions.map((condition, rowIndex) => ({ condition, rowIndex }))
        .filter(({ condition }) => P || condition.name || condition.values.some(value => value))
        .map(({ condition, rowIndex }) => {
          const size = condition.pt || pt, cw = FT.weightOf(condition.weight), side = condition.nameSide === 'right' ? 'right' : 'left';
          const alignment = ['left', 'center', 'right'].includes(condition.nameAlign) ? condition.nameAlign : side === 'right' ? 'left' : 'right';
          const fraction = { left: 0, center: 0.5, right: 1 }[alignment], anchor = { left: 'start', center: 'middle', right: 'end' }[alignment];
          const titleRuns = condition.name ? G.NameText.runs(condition) : P ? [{ text: L('条件', 'Condition') }] : [];
          const title = { name: G.NameText.plain(titleRuns), nameRuns: titleRuns };
          const labels = title.name ? FT.lines(title, title.name.split('\n')) : [];
          const lines = labels.map(label => {
            const metrics = FT.metrics(label, size, family, false, cw);
            const heights = metrics.runs.map(run => ({ ...vertical(run.text, run.pt, cw), shift: run.shift }));
            return { metrics, ascent: Math.max(0, ...heights.map(height => height.ascent - height.shift)), descent: Math.max(0, ...heights.map(height => height.descent + height.shift)) };
          });
          const leading = Math.max(size * LEAD, ...lines.slice(1).map((label, index) => lines[index].descent + label.ascent + size * 0.15));
          lines.forEach((label, index) => {
            const offset = (labels.length - 1 - index) * leading;
            label.top = -offset - label.ascent;
            label.bottom = -offset + label.descent;
          });
          const valueHeight = vertical('Mg', size);
          const ascent = Math.max(valueHeight.ascent, ...lines.map(label => -label.top)), descent = Math.max(valueHeight.descent, ...lines.map(label => label.bottom));
          conditionWidths[side] = Math.max(conditionWidths[side], ...lines.map(label => label.metrics.width));
          return { condition, rowIndex, size, cw, side, fraction, anchor, labels, lines, leading, ascent, descent };
        }).reverse();
      let previousCondition = null;
      conditions.forEach(condition => {
        if (previousCondition) yTop = previousCondition.baseline - Math.max(previousCondition.size * 1.3,
          previousCondition.ascent + condition.descent + Math.max(previousCondition.size, condition.size) * 0.15);
        condition.baseline = yTop;
        const width = conditionWidths[condition.side];
        condition.titleX = (condition.side === 'right' ? W + st.labelGapPt * 2 : -st.labelGapPt * 2 - width) + condition.fraction * width;
        condition.lines.forEach(label => {
          const start = condition.titleX - condition.fraction * label.metrics.width;
          label.left = start + label.metrics.left;
          label.right = start + label.metrics.right;
        });
        previousCondition = condition;
      });
      let conditionShift = 0;
      if (hasUnit && conditions.length) {
        const headerX = mwRight ? W + st.tickLenPt + 2.5 : -st.tickLenPt - 2.5;
        const headerWidth = measure(unitText, mp, mwWeight), headerHeight = vertical(unitText, mp, mwWeight);
        const headerLeft = mwRight ? headerX : headerX - headerWidth, headerRight = mwRight ? headerX + headerWidth : headerX;
        const headerTop = unitY - headerHeight.ascent, headerBottom = unitY + headerHeight.descent;
        const candidates = conditions.filter(condition => (condition.side === 'right') === mwRight)
          .flatMap(condition => condition.lines.filter(label => label.left < headerRight && label.right > headerLeft)
            .map(label => ({ top: condition.baseline + label.top, bottom: condition.baseline + label.bottom, gap: 0.5 + Math.max(mp, condition.size) / 8 })));
        if (candidates.some(label => label.top < headerBottom && label.bottom + label.gap > headerTop)) {
          conditionShift = Math.max(0, ...candidates.map(label => label.bottom + label.gap - headerTop));
        }
      }
      conditions.forEach(({ condition, rowIndex, size, cw, anchor, labels, lines, leading, titleX, baseline, ascent, descent }) => {
        const conditionY = baseline - conditionShift;
        lanes.forEach(lane => {
          const value = condition.values[lane - 1] || '';
          const hit = P ? `<rect x="${f(X.get(lane) - laneW * 0.45)}" y="${f(conditionY - size)}" width="${f(laneW * 0.9)}" height="${f(size * 1.25)}" fill="transparent"/>` : '';
          if (value || P) els.push(ed(`data-edit="cond" data-r="${rowIndex}" data-j="${lane}"`, hit + text(value || '·', X.get(lane), conditionY, size, 'middle', value ? ` fill="${FT.color(condition.color)}"` : ph)));
        });
        if (labels.length) {
          els.push(ed(`data-edit="condname" data-r="${rowIndex}"`, textLines(labels, titleX, conditionY, size, anchor, condition.name ? ` fill="${FT.color(condition.color)}"` : ph, leading, cw)));
          lines.forEach(label => grow(label.left, conditionY + label.top, label.right, conditionY + label.bottom));
        }
        grow(0, conditionY - ascent, W, conditionY + descent);
      });
      if (previousCondition) yTop = previousCondition.baseline - conditionShift - Math.max(previousCondition.size * 1.3,
        previousCondition.ascent + lp * 0.3 + Math.max(previousCondition.size, lp) * 0.15);
    };
    let angle = 0;
    const drawLaneNames = () => {
      // placeholders count the lanes shown (hidden ladder lanes skipped), the order bulk paste fills them in (with the
      // lane numbers printed: a dot, not the number twice)
      const names = lanes.map((j, i) => {
        const l = S.lanes[j - 1];
        return l.name ? { name: l.name, nameRuns: l.nameRuns, italicDefault: !!st.laneItalic } : (P ? (st.laneNumbers ? '·' : String(i + 1)) : '');
      });
      if (names.some(t => t)) {
        const maxW = Math.max(...names.map((t, i) => measure(t, lp, S.lanes[lanes[i] - 1]?.weight)));
        angle = st.labelAngle === 'auto' ? (maxW <= laneW * 0.92 ? 0 : laneW >= lp * 1.6 ? 45 : 90) : +st.labelAngle;
        let hMax = lp, anyTilt = angle !== 0;
        lanes.forEach((j, i) => {
          const t = names[i]; if (!t) return;
          const lane = S.lanes[j - 1], own = G.NameText.style(lane.nameStyle), size = own.pt || lp, wt = FT.weightOf(lane.weight);
          const metrics = FT.metrics(typeof t === 'object' ? t : { name: t }, size, family, false, wt);
          const tw = metrics.width, xc = X.get(j), extra = lane.name ? '' : ph;
          const la = !lane.name ? 0 : own.angle === 'auto' ? (tw <= laneW * .92 ? 0 : laneW >= size * 1.6 ? 45 : 90) : own.angle != null ? +own.angle : angle;
          const rad = la * Math.PI / 180, sn = Math.sin(rad), cs = Math.cos(rad);
          const hitAsc = Math.max(size, metrics.ascent), lineCount = metrics.lines ? metrics.lines.length : 1;
          anyTilt = anyTilt || la !== 0;
          if (la === 0) {
            const hx0 = Math.max(0, Math.min(xc - tw / 2 + metrics.left, xc - laneW * 0.46));
            const hx1 = Math.min(W, Math.max(xc - tw / 2 + metrics.right, xc + laneW * 0.46));
            const hit = P ? `<rect data-lane-hit="1" x="${f(hx0)}" y="${f(yTop - hitAsc)}" width="${f(Math.max(1, hx1 - hx0))}" height="${f(hitAsc + metrics.descent)}" fill="transparent"/>` : '';
            els.push(ed(`data-edit="lane" data-j="${j}"`, hit + text(t, xc, yTop, size, 'middle', extra, wt)));
            grow(xc - tw / 2 + metrics.left, yTop - hitAsc, xc - tw / 2 + metrics.right, yTop + metrics.descent);
            hMax = Math.max(hMax, hitAsc + size * 0.3 + metrics.descent);
          } else {
            const ox = xc + (size * 0.35 + (lineCount - 1) * size * LEAD * 0.5) * sn;
            const bx0 = Math.max(0, xc - laneW * 0.46), bx1 = Math.min(W, xc + laneW * 0.46);
            const bh = Math.min(size * 0.9, hitAsc, Math.max(2, tw * sn + hitAsc * cs));
            const baseHit = P ? `<rect data-lane-hit="1" x="${f(bx0)}" y="${f(yTop - bh)}" width="${f(Math.max(1, bx1 - bx0))}" height="${f(bh)}" fill="transparent"/>` : '';
            const rotHit = P ? `<rect x="${f(metrics.left)}" y="${f(-hitAsc)}" width="${f(Math.max(0.5, metrics.right - metrics.left))}" height="${f(Math.max(0.5, hitAsc + metrics.descent))}" fill="transparent"/>` : '';
            els.push(ed(`data-edit="lane" data-j="${j}"`, baseHit + `<g transform="translate(${f(ox)},${f(yTop)}) rotate(${-la})">${rotHit}${text(t, 0, 0, size, 'start', extra, wt)}</g>`));
            for (const lx of [metrics.left, metrics.right]) for (const ly of [-hitAsc, metrics.descent]) {
              const gx = ox + lx * cs + ly * sn, gy = yTop - lx * sn + ly * cs;
              grow(gx, gy, gx, gy);
              hMax = Math.max(hMax, yTop - gy);
            }
          }
        });
        const named = lanes.filter(j => S.lanes[j - 1].name).map(j => measure({ name: S.lanes[j - 1].name, nameRuns: S.lanes[j - 1].nameRuns }, lp, S.lanes[j - 1].weight));
        const maxLines = Math.max(1, ...lanes.filter(j => S.lanes[j - 1].name).map(j => String(S.lanes[j - 1].name).split('\n').length));
        if (angle !== 0 && named.length && laneW < lp * 1.15 * maxLines) overlap(L('泳道太窄：即使 90° 泳道名也会重叠，请减小泳道名字号或加宽每道', 'Lanes are too narrow: lane names overlap even at 90°; use a smaller font size for lane names or wider lanes'));
        if (angle === 0 && st.labelAngle !== 'auto' && named.length && Math.max(...named) > laneW * 1.02) overlap(L('水平的泳道名互相重叠：改用"自动"或倾斜角度，或减小字号', 'Horizontal lane names overlap: use "Auto" or a tilted angle, or a smaller font size'));
        yTop -= anyTilt ? hMax + lp * .35 : Math.max(lp * 1.3, hMax);
      }
    };
    if (st.laneNamesAboveConditions === false) { drawLaneNames(); drawConditions(); }
    else { drawConditions(); drawLaneNames(); }
    if (hasUnit) {
      const ux=mwRight?W+st.tickLenPt+2.5:-st.tickLenPt-2.5;
      els.push(`<g data-unit-header="1">${text(unitText,ux,unitY,mp,mwRight?'start':'end','',mwWeight)}</g>`);
      grow(mwRight?W:ux-measure(unitText,mp,mwWeight),unitY-mp*1.2,mwRight?ux+measure(unitText,mp,mwWeight):0,unitY+mp*.3);
    }
    /* groups: a line over the lanes (one piece per run of neighbouring columns: a group line never bridges a white
     * gap) and its text above; a text wider than its line is wrapped (default), shrunk (not below minFontPt) or
     * kept on one line, and stacked by its real width so labels never run into each other */
    const groups = S.groups.map((g, k) => Object.assign({ k }, g)).filter(g => lanes.some(j => j >= Math.min(g.from, g.to) && j <= Math.max(g.from, g.to)));
    if (groups.length) {
      const fit = st.groupFit || 'wrap', minPt = st.minFontPt || 5, half = laneW * 0.42;
      const items = groups.map(g => {
        const a = Math.min(g.from, g.to), b = Math.max(g.from, g.to), parts = [];
        segs.forEach(run => { const ins = run.filter(j => j >= a && j <= b); if (ins.length) parts.push([X.get(ins[0]) - half, X.get(ins[ins.length - 1]) + half]); });
        const x0 = parts[0][0], x1 = parts[parts.length - 1][1], cx = (x0 + x1) / 2;
        const gp = g.pt || pt, gw = FT.weightOf(g.weight), txt = g.text || (P ? L('点击输入', 'Click to type') : '');
        let size = gp, ls = txt ? String(txt).split('\n') : [];
        const widest = () => Math.max(0, ...ls.map(t => measure(t, size, gw)));
        const room = Math.max(x1 - x0, gp * 2);
        if (g.text && widest() > room) {
          if (fit === 'wrap') ls = balancedWrap(g.text, size, room, gw);
          else if (fit === 'shrink') size = Math.max(Math.min(minPt, gp), gp * room / widest());
        }
        const tw = widest(), th = ls.length ? size * 0.3 + (ls.length - 1) * size * LEAD + size : pt;
        return { g, gw, parts, x0, x1, cx, size, ls, tw, th, ext0: Math.min(x0, cx - tw / 2), ext1: Math.max(x1, cx + tw / 2) };
      });
      // tiers: a group goes to the lowest tier where neither its line nor its text touches another's (narrow first)
      const tiers = [], pad = pt * 0.25;
      items.map((o, i) => i).sort((p, q) => (items[p].x1 - items[p].x0) - (items[q].x1 - items[q].x0)).forEach(i => {
        const o = items[i]; let t = 0;
        while ((tiers[t] || []).some(q => !(o.ext1 + pad < q.ext0 || o.ext0 - pad > q.ext1))) t++;
        (tiers[t] = tiers[t] || []).push(o); o.tier = t;
      });
      const tierH = tiers.map(ts => Math.max(pt * 1.7, ...ts.map(o => o.th + pt * 0.4)));
      const base = yTop - pt * 0.15, tierY = t => base - tierH.slice(0, t).reduce((s, v) => s + v, 0);
      items.forEach(o => {
        const yy = tierY(o.tier);
        o.parts.forEach(([r0, r1]) => {
          const colour=FT.color(o.g.color),segment=line(r0,yy,r1,yy,lw)+(st.groupTicks?line(r0,yy,r0,yy+pt*.35,lw)+line(r1,yy,r1,yy+pt*.35,lw):'');
          els.push(segment.replace(/stroke="#000"/g,`stroke="${colour}"`));
        });
        if (o.ls.length) {
          els.push(ed(`data-edit="group" data-k="${o.g.k}"`, textLines(FT.lines(FT.label(o.g,'text'),o.ls), o.cx, yy - o.size * 0.3, o.size, 'middle', o.g.text ? ` fill="${FT.color(o.g.color)}"` : ph, o.size * LEAD, o.gw)));
          grow(o.cx - o.tw / 2, yy - o.th, o.cx + o.tw / 2, yy);
        }
        grow(o.x0, yy - pt, o.x1, yy);
      });
      yTop = tierY(tiers.length);
    }
    if (column.title) {
      const ls = String(column.title).split('\n'), yy = column.titleSide === 'bottom' ? box.y1 + pt * 1.6 + (ls.length - 1) * pt * LEAD : box.y0 - pt * 0.6;
      const tw = Math.max(...ls.map(t => measure(t, pt)));
      els.push(textLines(ls, W / 2, yy, pt, 'middle')); grow(W / 2 - tw / 2, yy - pt - (ls.length - 1) * pt * LEAD, W / 2 + tw / 2, yy + 1);
    }
    if (st.panelLetter && column.id === 'main') { const px = box.x0 - 2, py = box.y0 - 1; els.push(text(st.panelLetter, px, py + 8, 8, 'end', ' font-weight="bold"')); grow(px - measure(st.panelLetter, 8, true), py, px, py + 8); }

    const m = 2, vx = box.x0 - m, vy = box.y0 - m, vw = box.x1 - box.x0 + 2 * m, vh = box.y1 - box.y0 + 2 * m;
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="${f(vw / MM)}mm" height="${f(vh / MM)}mm" viewBox="${f(vx)} ${f(vy)} ${f(vw)} ${f(vh)}" font-family="${esc(FT.fontStack(family))}" fill="#000">` +
      `<rect x="${f(vx)}" y="${f(vy)}" width="${f(vw)}" height="${f(vh)}" fill="#fff"/>` + els.join('') + '</svg>';
    return { sourceRegions,noteHits:notes.hits,fontFamily:family,exportSlices, svg, content: els.join(''), markerFit, vx, vy, w: vw, h: vh, bodyX0, bodyX1, warnings, overlaps, angle, rowBoxes, laneX: X, laneW, figW: W, minPt: usedMin === Infinity ? pt : usedMin };
  }

  // A column is an independent lane grid. Composition changes position only, never image data.
  function build(preview, forPPT) {
    const cs = App.layoutColumns().filter(c => preview || App.rowsInColumn(c.id).some(r => !r.hidden));
    let slots = null;
    if (App.S.style.alignColumnRows && cs.length > 1) {
      const heights = [], gaps = [], st = App.S.style;
      cs.forEach(c => App.columns(c.id).rows.forEach((r, i) => {
        heights[i] = Math.max(heights[i] || 0, (r.above + r.below) * st.mmPerLane * MM / App.rowPitch(r));
        gaps[i] = Math.max(gaps[i] || 0, i ? st.rowGapPt : 0);
      }));
      let y = 0; slots = heights.map((h, i) => { y += gaps[i]; const top = y; y += h; return top; });
    }
    const parts = cs.map(c => {
      let p = buildSingle(preview, c, slots, forPPT);
      if (!p.rowBoxes?.length && preview) {
        const w = 75, h = 40;
        p = { ...p, vx: 0, vy: -12, w, h: h + 12, bodyX0: 0, bodyX1: w, figW: w, rowBoxes: [], laneX: new Map(), laneW: App.S.style.mmPerLane * MM,
          content: `<rect x="0" y="0" width="${w}" height="${h}" fill="#f5f8fc" stroke="#9caec3" stroke-dasharray="3 2"/>${text(c.title || L('拖入蛋白区域', 'Drop a region here'), w / 2, 22, 7, 'middle', ' fill="#6a7b90"')}` };
      }
      return { c, p };
    });
    if (!parts.length) return { svg: '<svg xmlns="http://www.w3.org/2000/svg" width="10" height="10"/>', w: 10, h: 10, warnings: [], overlaps: [], rowBoxes: [] };
    if (parts.length === 1 && parts[0].p.content && parts[0].p.svg && parts[0].p.rowBoxes.length) {
      const { c, p } = parts[0];
      return { ...p, columnBoxes: [{ id: c.id, x0: p.vx, x1: p.vx + p.w, bodyX0: p.bodyX0 ?? p.vx, bodyX1: p.bodyX1 ?? (p.vx + p.w), y0: p.vy, y1: p.vy + p.h, laneX: p.laneX }] };
    }
    const top = Math.min(...parts.map(({p}) => p.vy)), bottom = Math.max(...parts.map(({p}) => p.vy + p.h));
    const gap = (App.S.style.columnGapMm ?? 6) * MM, rowBoxes = [], columnBoxes = [], content = [],sourceRegions=[],noteHits=[];
    let x = 0;
    parts.forEach(({c, p}) => {
      const dx = x - p.vx;
      content.push(`<g data-layout-column="${c.id}" transform="translate(${f(dx)},0)">${p.content || ''}</g>`);
      columnBoxes.push({ id: c.id, x0: x, x1: x + p.w, bodyX0: dx + (p.bodyX0 ?? p.vx), bodyX1: dx + (p.bodyX1 ?? (p.vx + p.w)), y0: top, y1: bottom, laneX: new Map([...p.laneX || []].map(([j, v]) => [j, v + dx])) });
      (p.rowBoxes || []).forEach(r => rowBoxes.push({ ...r, x0: r.x0 + dx, x1: r.x1 + dx }));
      (p.sourceRegions||[]).forEach(r=>sourceRegions.push({...r,x:r.x+dx}));
      (p.noteHits||[]).forEach(r=>noteHits.push({...r,x:r.x+dx,region:r.region?{...r.region,x:r.region.x+dx}:undefined}));
      x += p.w + gap;
    });
    const w = x - gap, h = bottom - top;
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="${f(w / MM)}mm" height="${f(h / MM)}mm" viewBox="0 ${f(top)} ${f(w)} ${f(h)}" font-family="${esc(FT.fontStack(family))}" fill="#000"><rect x="0" y="${f(top)}" width="${f(w)}" height="${f(h)}" fill="#fff"/>${content.join('')}</svg>`;
    return { sourceRegions,noteHits,fontFamily:family,exportSlices:parts.flatMap(o=>o.p.exportSlices||[]), svg, w, h, rowBoxes, columnBoxes, laneX: columnBoxes.find(c => c.id === App.activeColumn)?.laneX || new Map(), laneW: App.S.style.mmPerLane * MM, figW: w,
      markerFit: Math.min(...parts.map(o => o.p.markerFit ?? Infinity)), warnings: parts.flatMap(o => o.p.warnings), overlaps: parts.flatMap(o => o.p.overlaps), minPt: Math.min(...parts.map(o => o.p.minPt)), angle: parts[0].p.angle };
  }

  G.BRender = { build, measure, wrapText };
})(window);
