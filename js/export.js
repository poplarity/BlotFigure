/* Export: PNG (resolution + sRGB + an embedded processing summary), TIFF (LZW, grayscale), SVG.
 * Follows GelFigure 0.6.5's export module (the gel-specific uncropped image and log live in BlotFigure's own
 * wbapp / wbui). */
(function (G) {
  'use strict';
  const L = G.L || (zh => zh);

  function download(blob, name) {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = name;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  }

  // ---- PNG chunks ----
  const CRC = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
  function crc32(bytes) { let c = 0xffffffff; for (let i = 0; i < bytes.length; i++) c = CRC[(c ^ bytes[i]) & 0xff] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; }
  function chunk(type, data) {
    const out = new Uint8Array(12 + data.length), dv = new DataView(out.buffer);
    dv.setUint32(0, data.length);
    for (let i = 0; i < 4; i++) out[4 + i] = type.charCodeAt(i);
    out.set(data, 8);
    dv.setUint32(8 + data.length, crc32(out.subarray(4, 8 + data.length)));
    return out;
  }
  const latin1 = s => Uint8Array.from(String(s), ch => { const c = ch.charCodeAt(0); return c < 256 ? c : 63; });
  // iTXt keeps UTF-8 (Chinese protein and lane names survive)
  function itxt(key, text) {
    const k = latin1(key), t = new TextEncoder().encode(text);
    const d = new Uint8Array(k.length + 5 + t.length);
    d.set(k, 0); d.set(t, k.length + 5);   // keyword\0, compression flag 0, method 0, empty lang\0, empty translated\0
    return chunk('iTXt', d);
  }
  /* pHYs (dpi), sRGB and text right after IHDR. dpi is the pixel density of THIS raster (text and lines are
   * rendered at it); the bands' own effective resolution is written in the summary and checked before export,
   * never passed off as the raster's. */
  async function pngDecorate(blob, dpi, texts) {
    const src = new Uint8Array(await blob.arrayBuffer());
    const parts = [];
    if (dpi) {
      const ppm = Math.round(dpi / 0.0254), ph = new Uint8Array(9), dv = new DataView(ph.buffer);
      dv.setUint32(0, ppm); dv.setUint32(4, ppm); ph[8] = 1;
      parts.push(chunk('pHYs', ph), chunk('sRGB', Uint8Array.of(0)));
    }
    Object.entries(texts || {}).forEach(([k, v]) => parts.push(itxt(k, v)));
    // the encoder's own chunks, without the ones replaced (each may appear only once; iCCP and sRGB exclude
    // each other), WebKit's eXIf or encoder text chunks, ours right after IHDR
    const keep = [src.subarray(0, 33)];
    for (let p = 33; p + 8 <= src.length;) {
      const len = ((src[p] << 24) | (src[p + 1] << 16) | (src[p + 2] << 8) | src[p + 3]) >>> 0;
      const type = String.fromCharCode(src[p + 4], src[p + 5], src[p + 6], src[p + 7]);
      if (!['pHYs', 'sRGB', 'iCCP', 'gAMA', 'cHRM', 'eXIf', 'tEXt', 'iTXt', 'zTXt'].includes(type)) keep.push(src.subarray(p, p + 12 + len));
      p += 12 + len;
    }
    return new Blob([keep[0], ...parts, ...keep.slice(1)], { type: 'image/png' });
  }

  const liveCanvases = new Map();
  function rememberCanvas(href, canvas) {
    if (!href || !canvas) return;
    if (liveCanvases.size > 400) liveCanvases.clear();
    liveCanvases.set(href, canvas);
  }
  function unescapeXml(s) {
    return s.replace(/&(amp|quot|apos|lt|gt);/g, (_, k) => ({ amp: '&', quot: '"', apos: "'", lt: '<', gt: '>' }[k]));
  }
  function loadImageSrc(src) {
    return new Promise((resolve, reject) => {
      const img = new Image();
      img.onload = async () => {
        try {
          if (typeof img.decode === 'function') await img.decode().catch(() => {});
          resolve(img);
        } catch (err) { reject(err); }
      };
      img.onerror = () => reject(new Error(L('条带图像解码失败', 'Could not decode band raster')));
      img.src = src;
    });
  }
  function loadSvgBlob(svgText) {
    return new Promise((resolve, reject) => {
      const img = new Image();
      const url = URL.createObjectURL(new Blob([svgText], { type: 'image/svg+xml;charset=utf-8' }));
      img.onload = async () => {
        try {
          if (typeof img.decode === 'function') await img.decode().catch(() => {});
          resolve({ img, revoke: () => URL.revokeObjectURL(url) });
        } catch (err) {
          URL.revokeObjectURL(url);
          reject(err);
        }
      };
      img.onerror = () => { URL.revokeObjectURL(url); reject(new Error(L('SVG 栅格化失败', 'Could not rasterise the SVG'))); };
      img.src = url;
    });
  }
  function parsePureTranslate(tr) {
    const m = String(tr || '').trim().match(/^translate\(\s*([+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?)(?:[\s,]+([+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?))?\s*\)$/i);
    if (!m) return null;
    const tx = parseFloat(m[1]), ty = m[2] != null ? parseFloat(m[2]) : 0;
    return Number.isFinite(tx) && Number.isFinite(ty) ? { tx, ty } : null;
  }
  /* Safari/WebKit can paint an SVG Blob onto a canvas before finishing the async decode of
   * embedded <image href="data:..."> elements, leaving only vector annotations on a blank white
   * canvas (affecting both PNG and TIFF exports). Firefox also stalls on multi-megabyte data:
   * attributes in SVG XML. Strip <image> payloads before parsing, composite the rasters directly
   * onto the export canvas (supporting multi-column <g transform="translate(...)"> offsets and
   * document-ordered layering), and draw only lightweight pure-vector SVG overlays. */
  function splitSvgRasters(svg, wPt, hPt) {
    const rawSources = [];
    const lite = String(svg).replace(/<image\b([^>]*)>/g, (full, rawAttrs) => {
      const selfClose = rawAttrs.endsWith('/');
      const attrs = selfClose ? rawAttrs.slice(0, -1) : rawAttrs;
      let href = '';
      const rest = attrs.replace(/\s+(?:xlink:)?href\s*=\s*(?:"([^"]*)"|'([^']*)')/g, (_, dq, sq) => {
        if (!href) {
          const val = dq != null ? dq : sq;
          href = val.includes('&') ? unescapeXml(val) : val;
        }
        return '';
      });
      if (!href) return full;
      const idx = rawSources.length;
      rawSources.push(href);
      return `<image data-bf-raster="${idx}"${rest}${selfClose ? '/' : ''}>`;
    });
    if (!rawSources.length) return { steps: [{ kind: 'vector', svg }], rasters: [], viewBox: null, rootPar: '' };

    const doc = new DOMParser().parseFromString(lite, 'image/svg+xml');
    const root = doc.documentElement;
    if (!root || doc.querySelector('parsererror')) return { steps: [{ kind: 'vector', svg }], rasters: [], viewBox: null, rootPar: '' };

    const num = (el, k, def = 0) => {
      const v = el.getAttribute(k);
      if (v == null || v === '') return def;
      const n = parseFloat(v);
      return Number.isFinite(n) ? n : def;
    };
    const parseVB = (el, fw, fh) => {
      const vb = (el.getAttribute('viewBox') || '').trim().split(/[\s,]+/).map(Number);
      return vb.length === 4 && vb.every(Number.isFinite) && vb[2] > 0 && vb[3] > 0
        ? { x: vb[0], y: vb[1], w: vb[2], h: vb[3] }
        : { x: 0, y: 0, w: fw, h: fh };
    };
    const viewBox = parseVB(root, wPt, hPt);
    const rootPar = (root.getAttribute('preserveAspectRatio') || '').trim();
    const rasterByEl = new Map();
    let validRasters = 0;

    for (const imgEl of Array.from(root.querySelectorAll('image[data-bf-raster]'))) {
      const idx = +imgEl.getAttribute('data-bf-raster');
      const src = rawSources[idx];
      let p = imgEl.parentElement, nestedSvg = null, ok = true;
      let txInNested = 0, tyInNested = 0, txOuter = 0, tyOuter = 0;
      if (imgEl.hasAttribute('transform')) {
        const ownTr = parsePureTranslate(imgEl.getAttribute('transform'));
        if (!ownTr) ok = false;
        else { txInNested += ownTr.tx; tyInNested += ownTr.ty; }
      }
      while (ok && p && p !== root) {
        const tag = p.localName;
        if (tag === 'defs' || tag === 'clipPath' || tag === 'mask' || tag === 'pattern') { ok = false; break; }
        if (p.hasAttribute('transform')) {
          const tr = parsePureTranslate(p.getAttribute('transform'));
          if (!tr) { ok = false; break; }
          if (nestedSvg) { txOuter += tr.tx; tyOuter += tr.ty; }
          else { txInNested += tr.tx; tyInNested += tr.ty; }
        }
        if (tag === 'svg') {
          if (nestedSvg) { ok = false; break; }
          nestedSvg = p;
        }
        p = p.parentElement;
      }
      if (!ok) {
        imgEl.removeAttribute('data-bf-raster');
        imgEl.setAttribute('href', src);
        imgEl.setAttributeNS('http://www.w3.org/1999/xlink', 'xlink:href', src);
        continue;
      }
      const rx = num(imgEl, 'x', 0) + (nestedSvg ? txInNested : txInNested + txOuter);
      const ry = num(imgEl, 'y', 0) + (nestedSvg ? tyInNested : tyInNested + tyOuter);
      const rw = num(imgEl, 'width', 0), rh = num(imgEl, 'height', 0);
      const par = (imgEl.getAttribute('preserveAspectRatio') || '').trim();
      if (!(rw > 0 && rh > 0)) { rasterByEl.set(imgEl, null); continue; }
      if (nestedSvg) {
        const nx = num(nestedSvg, 'x', 0) + txOuter, ny = num(nestedSvg, 'y', 0) + tyOuter;
        const nw = num(nestedSvg, 'width', 0), nh = num(nestedSvg, 'height', 0);
        const nvb = parseVB(nestedSvg, nw, nh);
        const r = nw > 0 && nh > 0 ? { src, rx, ry, rw, rh, par, clip: { x: nx, y: ny, w: nw, h: nh, vb: nvb } } : null;
        if (r) validRasters++;
        rasterByEl.set(nestedSvg.children.length === 1 ? nestedSvg : imgEl, r);
      } else {
        validRasters++;
        rasterByEl.set(imgEl, { src, rx, ry, rw, rh, par, clip: null });
      }
    }

    if (!validRasters) return { steps: [{ kind: 'vector', svg }], rasters: [], viewBox: null, rootPar: '' };

    for (const ch of Array.from(root.children)) {
      if (ch.localName === 'defs') continue;
      if (ch.localName === 'rect') {
        const fill = (ch.getAttribute('fill') || '').trim().toLowerCase();
        const stroke = (ch.getAttribute('stroke') || 'none').trim().toLowerCase();
        if ((fill === '#fff' || fill === '#ffffff' || fill === 'white') && stroke === 'none') {
          const bx = num(ch, 'x', 0), by = num(ch, 'y', 0), bw = num(ch, 'width', 0), bh = num(ch, 'height', 0);
          if (Math.abs(bx - viewBox.x) <= 0.5 && Math.abs(by - viewBox.y) <= 0.5 && Math.abs(bw - viewBox.w) <= 1 && Math.abs(bh - viewBox.h) <= 1) {
            ch.remove();
          }
        }
      }
      break;
    }

    const hasRasterDesc = new Set();
    for (const el of rasterByEl.keys()) {
      let cur = el.parentElement;
      while (cur && cur !== root) { hasRasterDesc.add(cur); cur = cur.parentElement; }
    }
    const defsNodes = Array.from(root.children).filter(ch => ch.localName === 'defs');
    const serializer = new XMLSerializer();
    const steps = [], rasters = [];
    let vecNodes = [];
    const flushVector = () => {
      if (!vecNodes.length) return;
      const shell = root.cloneNode(false);
      for (const d of defsNodes) shell.appendChild(d.cloneNode(true));
      for (const n of vecNodes) shell.appendChild(n);
      vecNodes = [];
      steps.push({ kind: 'vector', svg: serializer.serializeToString(shell) });
    };
    const wrapInChain = (leaf, chain) => {
      let cur = leaf;
      for (let i = chain.length - 1; i >= 0; i--) {
        const w = chain[i].cloneNode(false);
        w.appendChild(cur);
        cur = w;
      }
      return cur;
    };
    const walk = (node, chain) => {
      if (node.localName === 'defs') return;
      if (rasterByEl.has(node)) {
        flushVector();
        const r = rasterByEl.get(node);
        if (r) { rasters.push(r); steps.push({ kind: 'raster', raster: r }); }
        return;
      }
      if (!hasRasterDesc.has(node)) {
        vecNodes.push(wrapInChain(node.cloneNode(true), chain));
        return;
      }
      const next = chain.concat(node);
      for (const sub of Array.from(node.children)) walk(sub, next);
    };
    for (const ch of Array.from(root.children)) walk(ch, []);
    flushVector();

    return { steps, rasters, viewBox, rootPar };
  }

  const MAX_CANVAS_SIDE = 16384, MAX_CANVAS_PIXELS = 67108864;
  async function svgToCanvas(svg, wPt, hPt, dpi) {
    const scale = dpi / 72;
    const cwPx = Math.max(1, Math.round(wPt * scale)), chPx = Math.max(1, Math.round(hPt * scale));
    if (cwPx > MAX_CANVAS_SIDE || chPx > MAX_CANVAS_SIDE || cwPx * chPx > MAX_CANVAS_PIXELS) {
      throw new Error(L('导出图片像素尺寸超过浏览器画布上限，请改选 300 dpi、减小每道宽度，或直接导出可编辑 PPT / SVG', 'Image dimensions exceed browser canvas limits; try 300 dpi, narrower lanes, or export editable PPT / SVG'));
    }
    const c = document.createElement('canvas');
    c.width = cwPx;
    c.height = chPx;
    const ctx = c.getContext('2d');
    if (!ctx) throw new Error(L('浏览器无法分配导出画布，请改用 300 dpi 或导出可编辑 PPT / SVG', 'Could not allocate export canvas; try 300 dpi or export editable PPT / SVG'));
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, 0, c.width, c.height);
    ctx.imageSmoothingQuality = 'high';

    const { steps, rasters, viewBox, rootPar } = splitSvgRasters(svg, wPt, hPt);

    let sx = 1, sy = 1, ox = 0, oy = 0;
    const resolved = new Map();
    if (rasters.length && viewBox) {
      if (rootPar === 'none') {
        sx = c.width / viewBox.w; sy = c.height / viewBox.h;
        ox = -viewBox.x * sx; oy = -viewBox.y * sy;
      } else {
        const s = Math.min(c.width / viewBox.w, c.height / viewBox.h);
        sx = s; sy = s;
        ox = (c.width - viewBox.w * s) / 2 - viewBox.x * s;
        oy = (c.height - viewBox.h * s) / 2 - viewBox.y * s;
      }
      for (const r of rasters) {
        if (resolved.has(r.src)) continue;
        const cached = liveCanvases.get(r.src);
        if (cached && cached.width > 0 && cached.height > 0) {
          resolved.set(r.src, { el: cached, w: cached.width, h: cached.height });
        } else {
          const im = await loadImageSrc(r.src);
          resolved.set(r.src, { el: im, w: im.naturalWidth || im.width, h: im.naturalHeight || im.height });
        }
      }
    }

    const drawRaster = r => {
      const bmp = resolved.get(r.src);
      if (!bmp || !(bmp.w > 0 && bmp.h > 0)) return;
      if (r.clip) {
        const cl = r.clip, vb = cl.vb;
        const cx = ox + cl.x * sx, cy = oy + cl.y * sy, cw = cl.w * sx, ch = cl.h * sy;
        const vx0 = Math.max(r.rx, vb.x), vy0 = Math.max(r.ry, vb.y);
        const vx1 = Math.min(r.rx + r.rw, vb.x + vb.w), vy1 = Math.min(r.ry + r.rh, vb.y + vb.h);
        if (vx1 <= vx0 || vy1 <= vy0) return;
        const sX = ((vx0 - r.rx) / r.rw) * bmp.w, sY = ((vy0 - r.ry) / r.rh) * bmp.h;
        const sW = ((vx1 - vx0) / r.rw) * bmp.w, sH = ((vy1 - vy0) / r.rh) * bmp.h;
        const dX = cx + ((vx0 - vb.x) / vb.w) * cw, dY = cy + ((vy0 - vb.y) / vb.h) * ch;
        const dW = ((vx1 - vx0) / vb.w) * cw, dH = ((vy1 - vy0) / vb.h) * ch;
        ctx.drawImage(bmp.el, sX, sY, sW, sH, dX, dY, dW, dH);
      } else {
        let dx = ox + r.rx * sx, dy = oy + r.ry * sy, dw = r.rw * sx, dh = r.rh * sy;
        if (r.par !== 'none') {
          const fit = Math.min(dw / bmp.w, dh / bmp.h);
          const fw = bmp.w * fit, fh = bmp.h * fit;
          dx += (dw - fw) / 2; dy += (dh - fh) / 2; dw = fw; dh = fh;
        }
        ctx.drawImage(bmp.el, 0, 0, bmp.w, bmp.h, dx, dy, dw, dh);
      }
    };

    for (const step of steps) {
      if (step.kind === 'raster') {
        drawRaster(step.raster);
      } else {
        const { img, revoke } = await loadSvgBlob(step.svg);
        try {
          ctx.drawImage(img, 0, 0, c.width, c.height);
        } finally {
          revoke();
        }
      }
    }
    return c;
  }

  // texts: PNG text chunks, e.g. {Software, Description}
  async function exportPNG(svg, wPt, hPt, dpi, name, texts) {
    const c = await svgToCanvas(svg, wPt, hPt, dpi);
    const blob = await new Promise(r => c.toBlob(r, 'image/png'));
    if (!blob) throw new Error(L('导出图片分辨率过大，浏览器无法生成 PNG，请改用 300 dpi 或减小每道宽度后重试', 'Image is too large for this browser to encode as PNG; try 300 dpi or narrower lanes'));
    download(await pngDecorate(blob, dpi, texts), name);
  }

  // ---- TIFF (8-bit grayscale, LZW, with resolution) ----
  function lzwEncode(bytes) {
    const out = []; let acc = 0, nacc = 0, width = 9;
    const emit = c => { acc = (acc << width) | c; nacc += width; while (nacc >= 8) { out.push((acc >>> (nacc - 8)) & 255); nacc -= 8; } acc &= (1 << nacc) - 1; };
    let dict = new Map(), next = 258;
    emit(256);
    let w = bytes[0];
    for (let i = 1; i < bytes.length; i++) {
      const c = bytes[i], key = w * 256 + c;
      const hit = dict.get(key);
      if (hit !== undefined) { w = hit; continue; }
      emit(w);
      dict.set(key, next++);
      if (next > (1 << width) - 1 && width < 12) width++;
      if (next >= 4094) { emit(256); dict = new Map(); next = 258; width = 9; }
      w = c;
    }
    // the reader adds a table entry for this last code before it reads the end code, so the end code must
    // already use the wider code if that entry crosses a width boundary (as libtiff writes it)
    emit(w);
    if (bytes.length > 1 && ++next > (1 << width) - 1 && width < 12) width++;
    emit(257);
    if (nacc) out.push((acc << (8 - nacc)) & 255);
    return Uint8Array.from(out);
  }
  // one strip per ~64 KB of pixels keeps every LZW stream small and readers happy
  function encodeTiffGray(gray, w, h, dpi, desc, software, samples=1) {
    const stride=w*samples,rps = Math.max(1, Math.floor(65536 / stride)), nStrips = Math.ceil(h / rps);
    const strips = [];
    for (let s = 0; s < nStrips; s++) strips.push(lzwEncode(gray.subarray(s * rps * stride, Math.min(h, (s + 1) * rps) * stride)));
    // TIFF ASCII fields are 7-bit: the summary is JSON, so other characters (Chinese names, ≈) are written as
    // \u escapes and nothing is lost
    const ascii = s => String(s).replace(/[^\x00-\x7f]/g, ch => '\\u' + ch.charCodeAt(0).toString(16).padStart(4, '0'));
    const d = latin1(ascii(desc || '')), sw = latin1(software || 'BlotFigure');
    const tags = 14;
    let off = 8 + 2 + tags * 12 + 4;
    const bitsOff=off;if(samples===3)off+=6;
    const resOff = off; off += 16;
    const soOff = off; off += 4 * nStrips;
    const sbOff = off; off += 4 * nStrips;
    const descOff = off; off += d.length + 1;
    const swOff = off; off += sw.length + 1;
    const dataOff = off;
    const total = dataOff + strips.reduce((n, s) => n + s.length, 0);
    const buf = new ArrayBuffer(total), dv = new DataView(buf), u8 = new Uint8Array(buf);
    dv.setUint16(0, 0x4949); dv.setUint16(2, 42, true); dv.setUint32(4, 8, true);
    let p = 8; dv.setUint16(p, tags, true); p += 2;
    const tag = (t, type, count, val) => { dv.setUint16(p, t, true); dv.setUint16(p + 2, type, true); dv.setUint32(p + 4, count, true); if (type === 3 && count === 1) dv.setUint16(p + 8, val, true); else dv.setUint32(p + 8, val, true); p += 12; };
    tag(256, 4, 1, w); tag(257, 4, 1, h); tag(258, 3, samples, samples===3?bitsOff:8); tag(259, 3, 1, 5); tag(262, 3, 1, samples===3?2:1);
    tag(270, 2, d.length + 1, descOff);
    tag(273, 4, nStrips, nStrips === 1 ? dataOff : soOff);
    tag(277, 3, 1, samples); tag(278, 4, 1, rps);
    tag(279, 4, nStrips, nStrips === 1 ? strips[0].length : sbOff);
    tag(282, 5, 1, resOff); tag(283, 5, 1, resOff + 8); tag(296, 3, 1, 2);
    tag(305, 2, sw.length + 1, swOff);
    dv.setUint32(p, 0, true);
    if(samples===3)for(let k=0;k<3;k++)dv.setUint16(bitsOff+k*2,8,true);
    dv.setUint32(resOff, dpi, true); dv.setUint32(resOff + 4, 1, true); dv.setUint32(resOff + 8, dpi, true); dv.setUint32(resOff + 12, 1, true);
    u8.set(d, descOff); u8.set(sw, swOff);
    let q = dataOff;
    strips.forEach((s, i) => { if (nStrips > 1) { dv.setUint32(soOff + 4 * i, q, true); dv.setUint32(sbOff + 4 * i, s.length, true); } u8.set(s, q); q += s.length; });
    return buf;
  }
  // texts: {Software, Description} as for PNG
  async function exportTIFF(svg, wPt, hPt, dpi, name, texts) {
    const c = await svgToCanvas(svg, wPt, hPt, dpi);
    const id = c.getContext('2d').getImageData(0, 0, c.width, c.height).data, n = c.width * c.height;
    // Source blots stay grayscale. RGB output is only selected when annotations introduce colour.
    let samples=1;for(let i=0;i<n;i++)if(id[i*4]!==id[i*4+1]||id[i*4]!==id[i*4+2]){samples=3;break;}
    const g = new Uint8Array(n*samples);
    for (let i = 0; i < n; i++) {if(samples===3)g.set(id.subarray(i*4,i*4+3),i*3);else g[i]=id[i*4];}
    const t = texts || {};
    download(new Blob([encodeTiffGray(g, c.width, c.height, dpi, t.Description, t.Software,samples)], { type: 'image/tiff' }), name);
  }

  function exportSVG(svg, name) {
    download(new Blob(['<?xml version="1.0" encoding="UTF-8"?>\n' + svg], { type: 'image/svg+xml' }), name);
  }

  G.Export = { download, exportPNG, exportTIFF, exportSVG, svgToCanvas, splitSvgRasters, rememberCanvas, pngDecorate, encodeTiffGray };
})(window);
