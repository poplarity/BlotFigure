(function (global) {
  'use strict';
  const L = (zh, en) => (typeof global.L === 'function' ? global.L(zh, en) : en);
  const escape = value => String(value ?? '').replace(/[&<>"']/g, character => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;' }[character]));
  const colours = ['#2864ac', '#b76022', '#22836f', '#845a9c', '#707070'];
  const format = value => Math.abs(value) >= 10000 || (value !== 0 && Math.abs(value) < 0.001) ? value.toExponential(1) : String(Number(value.toPrecision(3)));
  const FONT_STACK = 'Arial, Helvetica, sans-serif';
  let measureCanvas;
  function measureContext() {
    if (measureCanvas !== undefined) return measureCanvas;
    try { measureCanvas = typeof document !== 'undefined' ? document.createElement('canvas').getContext('2d') : null; }
    catch (_) { measureCanvas = null; }
    return measureCanvas;
  }
  /* Word-aware wrapping measured with the same font metrics the SVG renders with. Latin words stay whole when
   * they fit on a line; only a single token wider than the line is broken by character. */
  function wrap(text, maxWidth, size, weight) {
    const context = measureContext(), fontSize = size || 8;
    if (context) context.font = `${weight || 400} ${fontSize}px ${FONT_STACK}`;
    const limit = Math.max(12, maxWidth || 260);
    const measure = value => context ? context.measureText(value).width : value.length * fontSize * 0.56;
    const lines = [];
    String(text ?? '').split(/\r?\n/).forEach(paragraph => {
      if (!paragraph) { lines.push(''); return; }
      const tokens = paragraph.match(/[\u2e80-\u9fff\uf900-\ufaff\uff00-\uffef]|[^\s\u2e80-\u9fff\uf900-\ufaff\uff00-\uffef]+|\s+/g) || [];
      let line = '', pendingSpace = false;
      // keep the whitespace at the end of a wrapped line so screen readers/copied SVG text still read words apart
      const flush = keepSpace => { const value = line.trimEnd(); if (value) lines.push(keepSpace ? value + ' ' : value); line = ''; pendingSpace = false; };
      const splitToken = token => {
        let chunk = '';
        for (const character of token) {
          if (chunk && measure(chunk + character) > limit) { lines.push(chunk); chunk = character; }
          else chunk += character;
        }
        line = chunk;
      };
      tokens.forEach(token => {
        if (/^\s+$/.test(token)) { if (line) pendingSpace = true; return; }
        const candidate = line ? line + (pendingSpace ? ' ' : '') + token : token;
        if (measure(candidate) <= limit) { line = candidate; pendingSpace = false; return; }
        if (line) flush(pendingSpace);
        if (measure(token) <= limit) line = token;
        else splitToken(token);
        pendingSpace = false;
      });
      flush(false);
    });
    return lines.length ? lines : [''];
  }
  function textLines(text, horizontal, vertical, maxWidth, size, weight, attributes) {
    const lines = Array.isArray(text) ? text : wrap(text, maxWidth, size, weight);
    return `<text x="${horizontal}" y="${vertical}" ${attributes || ''}>` + lines.map((line, index) =>
      `<tspan x="${horizontal}" dy="${index ? 11 : 0}">${escape(line)}</tspan>`).join('') + '</text>';
  }
  function model(block, entry, scale, t) {
    const settings = block.settings, groups = global.BApp.columnData(block.id).groups || [];
    const values = scale === 'volume' ? entry.d.map(value => value && value.quantifiable ? value.volume : null) : entry.relative;
    const names = block.lanes.map(lane => (global.BApp.columnData(block.id).lanes[lane - 1] || {}).name || t(`泳道 ${lane}`, `Lane ${lane}`));
    const useGroups = groups.length > 0 && !block.overlapping && (settings.plotStyle !== 'bars' || settings.sampleUnit === 'independent');
    const buckets = useGroups ? groups.map(group => ({ label: group.text || t(`泳道 ${Math.min(group.from, group.to)}–${Math.max(group.from, group.to)}`, `Lanes ${Math.min(group.from, group.to)}–${Math.max(group.from, group.to)}`), group, points: [] }))
      : block.lanes.map((lane, index) => ({ label: names[index], points: [] }));
    const exclusions = [];
    block.lanes.forEach((lane, index) => {
      const value = values && values[index];
      if (!Number.isFinite(value)) { exclusions.push({ lane, reason: entry.exclusions[index] || t('无归一化值', 'no normalised value') }); return; }
      let bucket = useGroups ? buckets.find(candidate => candidate.group && lane >= Math.min(candidate.group.from, candidate.group.to) && lane <= Math.max(candidate.group.from, candidate.group.to)) : buckets[index];
      if (!bucket) {
        bucket = settings.plotStyle === 'bars' ? null : buckets.find(candidate => !candidate.group);
        if (!bucket) { bucket = { label: settings.plotStyle === 'bars' ? names[index] : t('未分组', 'Ungrouped'), points: [] }; buckets.push(bucket); }
      }
      const rawMeas = entry.d && entry.d[index];
      const saturated = scale === 'volume'
        ? !!(entry.rawSaturated ? entry.rawSaturated[index] : (rawMeas && (rawMeas.saturated || rawMeas.bgSaturated)))
        : !!(entry.laneSaturated ? entry.laneSaturated[index] : (rawMeas && (rawMeas.saturated || rawMeas.bgSaturated)));
      const weak = !saturated && (scale === 'volume'
        ? !!(entry.rawWeak ? entry.rawWeak[index] : (rawMeas && rawMeas.weak))
        : !!(entry.laneWeak ? entry.laneWeak[index] : (rawMeas && rawMeas.weak)));
      bucket.points.push({ lane, value, name: names[index], row: entry.row.id, saturated, weak });
    });
    buckets.forEach(bucket => {
      bucket.statPoints = settings.includeSaturatedInStats ? bucket.points : bucket.points.filter(point => !point.saturated);
      bucket.saturatedExcluded = bucket.points.length - bucket.statPoints.length;
      bucket.saturatedIncluded = settings.includeSaturatedInStats ? bucket.points.filter(point => point.saturated).length : 0;
      const count = bucket.statPoints.length;
      bucket.mean = count ? bucket.statPoints.reduce((sum, point) => sum + point.value, 0) / count : null;
      bucket.sd = count > 1 ? Math.sqrt(bucket.statPoints.reduce((sum, point) => sum + (point.value - bucket.mean) ** 2, 0) / (count - 1)) : null;
      bucket.summary = useGroups && !!bucket.group && settings.sampleUnit === 'independent';
    });
    const control = global.BApp.row(entry.control);
    const denominator = settings.method === 'control' ? (control && control.name) || t('内参', 'loading control') : settings.method === 'total' ? t('总蛋白', 'total protein') : t('泳道总和', 'lane sum');
    const label = scale === 'volume' ? t('条带体积（a.u.）', 'Band volume (a.u.)') : entry.reference ? t('相对表达（倍数）', 'Relative expression (fold)') : t('归一化信号（a.u.）', 'Normalised signal (a.u.)');
    const formula = scale === 'volume' ? t('扣除背景后的源图信号', 'Background-subtracted source signal') : `${entry.row.name || t('目标蛋白', 'Target')} / ${denominator}`
      + (entry.reference ? t(`；相对 ${entry.reference.group || '缺失对照组'}`, `; relative to ${entry.reference.group || 'missing reference'}`) : '');
    return { block, entry, buckets, exclusions, useGroups, label, formula };
  }
  function panel(result, options, t) {
    const { block, entry, buckets, exclusions } = result, settings = block.settings;
    const width = Math.max(300, 80 + buckets.length * 43), left = 65, right = 18;
    const spacing = (width - left - right) / Math.max(1, buckets.length);
    const title = entry.row.name || t('未命名蛋白', 'Unnamed protein');
    const titleLines = wrap(title, width - 36, 11, 600);
    const context = (options.english ? global.BApp.blotNameEn(entry.blot) : global.BApp.blotName(entry.blot)) + (block.column && block.column.title ? ' · ' + block.column.title : '');
    const formula = context + '\n' + result.formula;
    const formulaLines = wrap(formula, width - 36, 8, 400);
    const top = 38 + titleLines.length * 12 + formulaLines.length * 11, base = top + 125;
    const labelMax = Math.max(18, spacing - 4);
    const bucketLabels = buckets.map(bucket => wrap(bucket.label, labelMax, 8, 400));
    const labelLines = Math.max(1, ...bucketLabels.map(lines => lines.length));
    const summary = settings.sampleUnit === 'independent' && result.useGroups;
    const notes = [summary ? (settings.errorBars === 'sd' ? t('独立样本；均值 ± SD（n > 1）', 'Independent samples; mean ± SD (n > 1)') : t('独立样本；均值，不画误差棒', 'Independent samples; mean; no error bars'))
      : settings.sampleUnit === 'independent' ? t('独立样本；逐道显示（不做分组汇总）', 'Independent samples; individual lanes (no grouped summary)')
        : settings.sampleUnit === 'technical' ? t('技术重复；不做生物学汇总', 'Technical measurements; no biological summary') : t('数据点为测量值；尚未确认独立性', 'Points are measurements; independence not confirmed')];
    const measured = buckets.reduce((sum, bucket) => sum + bucket.points.length, 0);
    const satPoints = buckets.reduce((sum, bucket) => sum + bucket.points.filter(point => point.saturated).length, 0);
    const weakPoints = buckets.reduce((sum, bucket) => sum + bucket.points.filter(point => point.weak).length, 0);
    if (settings.plotStyle === 'bars' && !summary) notes.push(t('逐道柱形；不做分组汇总', 'Individual-lane bars; no grouped summary'));
    notes.push(t(`${measured}/${block.lanes.length} 道已测；${exclusions.length} 道排除`, `${measured}/${block.lanes.length} measured; ${exclusions.length} excluded`));
    if (satPoints > 0) {
      notes.push(settings.includeSaturatedInStats
        ? t(`警告：${satPoints} 道过曝（空心三角）已按设置计入分组均值/SD`, `Warning: ${satPoints} saturated lane${satPoints === 1 ? '' : 's'} (hollow triangles) included in group mean/SD by user setting`)
        : t(`* 警告：${satPoints} 道过曝（空心三角）显示数值，默认不计入分组均值/SD`, `* Warning: ${satPoints} saturated lane${satPoints === 1 ? '' : 's'} (hollow triangles) shown as values, excluded from group mean/SD by default`));
    }
    if (weakPoints > 0) notes.push(t(`注：含 ${weakPoints} 道弱信号（SNR < 3 或 ≤ 0）`, `Note: includes ${weakPoints} low-signal lane${weakPoints === 1 ? '' : 's'} (SNR < 3 or <= 0)`));
    if (block.overlapping) notes.push(t('分组有重叠：改为逐道显示', 'Overlapping groups: showing individual lanes'));
    if (measured === 0) notes.push(t('没有有效值，请检查内参与对照组。', 'No valid values. Check loading control and reference.'));
    const captionLines = notes.flatMap(note => wrap(note, width - 30, 7.5, 400));
    const height = base + 30 + labelLines * 11 + captionLines.length * 11;
    const limits = [0];
    buckets.forEach(bucket => {
      bucket.points.forEach(point => limits.push(point.value));
      if (bucket.summary && bucket.mean != null) {
        const deviation = settings.errorBars === 'sd' && bucket.sd != null ? bucket.sd : 0;
        limits.push(bucket.mean - deviation, bucket.mean + deviation);
      }
    });
    const minimum = Math.min(...limits), maximum = Math.max(...limits);
    const range = maximum - minimum || 1, rawStep = range / 4, magnitude = 10 ** Math.floor(Math.log10(rawStep));
    const fraction = rawStep / magnitude, increment = (fraction <= 1 ? 1 : fraction <= 2 ? 2 : fraction <= 5 ? 5 : 10) * magnitude;
    const bottomValue = Math.floor(minimum / increment) * increment, topValue = maximum === minimum ? bottomValue + 1 : Math.ceil(maximum / increment) * increment;
    const yPosition = value => base - (value - bottomValue) / (topValue - bottomValue) * (base - top);
    let content = textLines(titleLines, 18, 19, width - 36, 11, 600, 'font-size="11" font-weight="600"');
    content += textLines(formulaLines, 18, 23 + titleLines.length * 12, width - 36, 8, 400, 'font-size="8" fill="#555"');
    content += `<path d="M ${left} ${top} V ${base} H ${width - right}" fill="none" stroke="#222" stroke-width="0.8"/>`;
    for (let tick = bottomValue; tick <= topValue + increment * 0.001; tick += increment) {
      const vertical = yPosition(tick);
      content += `<path d="M ${left - 4} ${vertical} H ${left}" stroke="#222" stroke-width="0.8"/><text x="${left - 7}" y="${vertical + 3}" text-anchor="end" font-size="8">${escape(format(tick))}</text>`;
    }
    content += `<text transform="translate(13 ${(top + base) / 2}) rotate(-90)" text-anchor="middle" font-size="9">${escape(result.label)}</text>`;
    buckets.forEach((bucket, bucketIndex) => {
      const centre = left + spacing * (bucketIndex + 0.5), colour = colours[bucketIndex % colours.length];
      if (bucket.summary && bucket.mean != null) {
        const meanY = yPosition(bucket.mean), halfWidth = Math.min(13, spacing * 0.28);
        if (settings.plotStyle === 'bars') content += `<rect class="q-plot-bar" x="${centre - halfWidth}" y="${Math.min(meanY, yPosition(0))}" width="${halfWidth * 2}" height="${Math.abs(meanY - yPosition(0))}" fill="${colour}" fill-opacity="0.18" stroke="${colour}" stroke-width="0.8"/>`;
        content += `<path class="q-plot-mean" d="M ${centre - halfWidth} ${meanY} H ${centre + halfWidth}" stroke="${colour}" stroke-width="1.5"/>`;
        if (settings.errorBars === 'sd' && bucket.sd != null) {
          const upper = yPosition(bucket.mean + bucket.sd), lower = yPosition(bucket.mean - bucket.sd);
          content += `<path class="q-plot-error" d="M ${centre} ${upper} V ${lower} M ${centre - 4} ${upper} H ${centre + 4} M ${centre - 4} ${lower} H ${centre + 4}" fill="none" stroke="${colour}" stroke-width="1"/>`;
        }
        content += `<text x="${centre}" y="${top - 6}" text-anchor="middle" font-size="8">n=${bucket.statPoints.length}${bucket.saturatedExcluded ? '*' : ''}</text>`;
      } else if (bucket.summary && bucket.saturatedExcluded > 0) {
        content += `<text x="${centre}" y="${top - 6}" text-anchor="middle" font-size="8" fill="#b45309">n=0*</text>`;
      }
      bucket.points.forEach((point, pointIndex) => {
        const nPts = bucket.points.length, spread = Math.min(16, spacing * 0.7, Math.max(4, (nPts - 1) * 3.2));
        const offset = nPts < 2 ? 0 : (pointIndex / (nPts - 1) - 0.5) * spread;
        const selected = options.highlight && options.highlight.row === entry.row.id && options.highlight.lane === point.lane;
        const cx = centre + offset, cy = yPosition(point.value);
        if (settings.plotStyle === 'bars' && !bucket.summary) {
          const halfWidth = Math.min(13, spacing * 0.28), valueY = cy;
          const barStroke = point.saturated ? '#d97706' : colour;
          const barDash = point.saturated ? ' stroke-dasharray="3 2"' : '';
          content += `<rect class="q-plot-bar${point.saturated ? ' q-plot-bar-sat' : ''}" data-lane="${point.lane}" data-value="${point.value}" x="${cx - halfWidth}" y="${Math.min(valueY, yPosition(0))}" width="${halfWidth * 2}" height="${Math.abs(valueY - yPosition(0))}" fill="${colour}" fill-opacity="${point.saturated ? '0.1' : '0.18'}" stroke="${barStroke}" stroke-width="${point.saturated ? '1.1' : '0.8'}"${barDash}/>`;
        }
        if (point.saturated) {
          const rTri = selected ? 4.8 : 3.6;
          const pts = `${cx.toFixed(2)},${(cy - rTri).toFixed(2)} ${(cx + rTri * 0.95).toFixed(2)},${(cy + rTri * 0.78).toFixed(2)} ${(cx - rTri * 0.95).toFixed(2)},${(cy + rTri * 0.78).toFixed(2)}`;
          const lbl = t(`${point.name}: ${format(point.value)}（过曝提醒）`, `${point.name}: ${format(point.value)} (saturated warning)`);
          content += `<polygon class="q-plot-point q-plot-point-sat" data-saturated="1" data-row="${escape(entry.row.id)}" data-lane="${point.lane}" data-value="${point.value}" points="${pts}" fill="#ffffff" stroke="${selected ? '#111' : '#d97706'}" stroke-width="${selected ? 1.8 : 1.4}" tabindex="0" role="button" aria-label="${escape(lbl)}"><title>${escape(lbl)}</title></polygon>`;
        } else {
          const lbl = t(`${point.name}: ${format(point.value)}${point.weak ? '（信号弱）' : ''}`, `${point.name}: ${format(point.value)}${point.weak ? ' (low signal)' : ''}`);
          content += `<circle class="q-plot-point${point.weak ? ' q-plot-point-weak' : ''}" data-row="${escape(entry.row.id)}" data-lane="${point.lane}" data-value="${point.value}" cx="${cx}" cy="${cy}" r="${selected ? 4 : 2.8}" fill="${colour}" stroke="${selected ? '#111' : '#fff'}" stroke-width="${selected ? 1.5 : 0.6}" tabindex="0" role="button" aria-label="${escape(lbl)}"><title>${escape(lbl)}</title></circle>`;
        }
      });
      content += `<path d="M ${centre} ${base} V ${base + 4}" stroke="#222" stroke-width="0.8"/>`;
      content += textLines(bucketLabels[bucketIndex], centre, base + 15, labelMax, 8, 400, 'text-anchor="middle" font-size="8"');
    });
    content += textLines(captionLines, 15, base + 30 + labelLines * 11, width - 30, 7.5, 400, 'font-size="7.5" fill="#555"');
    const source = `${global.BApp.blotNameEn(entry.blot)}; source ${entry.rec ? entry.rec.name : 'unknown'}; selected exposure ${entry.rec ? global.BApp.expoLabel(entry.rec) : 'unknown'}`;
    return { width, height, content, result, source };
  }
  function render(blocks, options) {
    options = options || {};
    const t = options.english ? (zh, en) => en : (typeof options.translate === 'function' ? options.translate : L);
    const panels = blocks.flatMap(block => block.rows.filter(entry => entry.target && (options.all || entry.row.id === options.row))
      .map(entry => panel(model(block, entry, options.scale || 'norm', t), options, t)));
    const columns = panels.length > 1 ? 2 : 1, gap = 20;
    const columnWidth = Math.max(300, ...panels.map(item => item.width));
    const rowHeight = Math.max(270, ...panels.map(item => item.height));
    const width = columnWidth * columns + gap * (columns - 1), height = Math.max(1, Math.ceil(panels.length / columns)) * (rowHeight + gap) - gap;
    const description = panels.map(item => {
      const satN = item.result.buckets.reduce((s, b) => s + b.points.filter(p => p.saturated).length, 0);
      const satNote = satN ? ` ${satN} saturated (${item.result.block.settings.includeSaturatedInStats ? 'included in group stats' : 'excluded from group stats'}).` : '';
      return `${item.result.entry.row.name || 'Unnamed protein'}: ${item.source}.${satNote} ${item.result.exclusions.length} excluded. `
        + item.result.exclusions.map(excluded => `Lane ${excluded.lane}: ${excluded.reason}`).join('; ');
    }).join('\n');
    const plotTitle = t('定量 Western blot 图', 'Quantitative Western blot plots');
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}pt" height="${height}pt" viewBox="0 0 ${width} ${height}" role="img" aria-label="${escape(plotTitle)}"><title>${escape(plotTitle)}</title><desc>${escape(description)}</desc><rect width="${width}" height="${height}" fill="white"/><g font-family="${FONT_STACK}" fill="#222">`
      + panels.map((item, index) => `<g class="q-plot-panel" data-row="${escape(item.result.entry.row.id)}" transform="translate(${(index % columns) * (columnWidth + gap)} ${Math.floor(index / columns) * (rowHeight + gap)})">${item.content}</g>`).join('') + '</g></svg>';
    return { svg, width, height, panels, description };
  }
  global.WBQuantPlot = { render };
})(window);
