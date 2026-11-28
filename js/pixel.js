// ============================================================================
// pixel.js — crisp (non anti-aliased) pixel rasterization + tiny bitmap font
// ============================================================================
'use strict';

const Px = (() => {
  function canvas(w, h) {
    const c = document.createElement('canvas');
    c.width = Math.max(1, Math.ceil(w));
    c.height = Math.max(1, Math.ceil(h));
    const ctx = c.getContext('2d');
    ctx.imageSmoothingEnabled = false;
    c.ctx = ctx;
    return c;
  }

  // Scanline polygon fill with pixel-center sampling -> perfectly crisp edges,
  // and adjacent polygons that share an edge never overlap or leave gaps.
  function fillPoly(ctx, pts, color) {
    if (color) ctx.fillStyle = color;
    let minY = Infinity, maxY = -Infinity;
    for (const p of pts) { if (p[1] < minY) minY = p[1]; if (p[1] > maxY) maxY = p[1]; }
    const y0 = Math.ceil(minY - 0.5), y1 = Math.floor(maxY - 0.5);
    const n = pts.length;
    const xs = [];
    for (let y = y0; y <= y1; y++) {
      const sy = y + 0.5;
      xs.length = 0;
      for (let i = 0; i < n; i++) {
        const a = pts[i], b = pts[(i + 1) % n];
        if ((a[1] <= sy && b[1] > sy) || (b[1] <= sy && a[1] > sy)) {
          xs.push(a[0] + ((sy - a[1]) / (b[1] - a[1])) * (b[0] - a[0]));
        }
      }
      xs.sort((p, q) => p - q);
      for (let k = 0; k + 1 < xs.length; k += 2) {
        const xa = Math.ceil(xs[k] - 0.5), xb = Math.ceil(xs[k + 1] - 0.5);
        if (xb > xa) ctx.fillRect(xa, y, xb - xa, 1);
      }
    }
  }

  // filled ellipse, crisp
  function ellipse(ctx, cx, cy, rx, ry, color) {
    if (color) ctx.fillStyle = color;
    if (rx <= 0 || ry <= 0) return;
    const y0 = Math.ceil(cy - ry - 0.5), y1 = Math.floor(cy + ry - 0.5);
    for (let y = y0; y <= y1; y++) {
      const dy = (y + 0.5 - cy) / ry;
      const s = 1 - dy * dy;
      if (s <= 0) continue;
      const hw = rx * Math.sqrt(s);
      const xa = Math.ceil(cx - hw - 0.5), xb = Math.ceil(cx + hw - 0.5);
      if (xb > xa) ctx.fillRect(xa, y, xb - xa, 1);
    }
  }
  // ellipse ring (outline band of thickness t in px)
  function ellipseRing(ctx, cx, cy, rx, ry, t, color) {
    if (color) ctx.fillStyle = color;
    const y0 = Math.ceil(cy - ry - 0.5), y1 = Math.floor(cy + ry - 0.5);
    const irx = Math.max(0, rx - t), iry = Math.max(0, ry - t * (ry / rx));
    for (let y = y0; y <= y1; y++) {
      const dy = (y + 0.5 - cy) / ry;
      const s = 1 - dy * dy;
      if (s <= 0) continue;
      const hw = rx * Math.sqrt(s);
      const xa = Math.ceil(cx - hw - 0.5), xb = Math.ceil(cx + hw - 0.5);
      let ihw = -1;
      if (iry > 0) { const idy = (y + 0.5 - cy) / iry; const is = 1 - idy * idy; if (is > 0) ihw = irx * Math.sqrt(is); }
      if (ihw <= 0) { if (xb > xa) ctx.fillRect(xa, y, xb - xa, 1); continue; }
      const ia = Math.ceil(cx - ihw - 0.5), ib = Math.ceil(cx + ihw - 0.5);
      if (ia > xa) ctx.fillRect(xa, y, ia - xa, 1);
      if (xb > ib) ctx.fillRect(ib, y, xb - ib, 1);
    }
  }

  function line(ctx, x0, y0, x1, y1, color) {
    if (color) ctx.fillStyle = color;
    x0 = Math.round(x0); y0 = Math.round(y0); x1 = Math.round(x1); y1 = Math.round(y1);
    const dx = Math.abs(x1 - x0), dy = -Math.abs(y1 - y0);
    const sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1;
    let err = dx + dy, guard = 0;
    for (;;) {
      ctx.fillRect(x0, y0, 1, 1);
      if ((x0 === x1 && y0 === y1) || guard++ > 2000) break;
      const e2 = 2 * err;
      if (e2 >= dy) { err += dy; x0 += sx; }
      if (e2 <= dx) { err += dx; y0 += sy; }
    }
  }

  // iso diamond centered at (cx, cy) of size w x h (h = w/2 for tiles)
  function diamond(ctx, cx, cy, w, h, color) {
    fillPoly(ctx, [[cx, cy - h / 2], [cx + w / 2, cy], [cx, cy + h / 2], [cx - w / 2, cy]], color);
  }

  // Generic iso box. (x,y) = screen position of the box's back (north) ground corner
  // in tile units w (along +x) and d (along +y), height hz in px.
  // colors: {top, left, right} (left = +y face, right = +x face)
  function isoBox(ctx, ox, oy, w, d, hz, colors) {
    const P = (x, y, z) => [ox + (x - y) * HW, oy + (x + y) * HH - z];
    if (colors.left) fillPoly(ctx, [P(0, d, hz), P(w, d, hz), P(w, d, 0), P(0, d, 0)], colors.left);
    if (colors.right) fillPoly(ctx, [P(w, 0, hz), P(w, d, hz), P(w, d, 0), P(w, 0, 0)], colors.right);
    if (colors.top) fillPoly(ctx, [P(0, 0, hz), P(w, 0, hz), P(w, d, hz), P(0, d, hz)], colors.top);
  }

  // Make a 1px outline around opaque pixels of a canvas (returns new canvas, 1px padding on all sides)
  function outlined(src, color = '#140c1c') {
    const w = src.width + 2, h = src.height + 2;
    const out = canvas(w, h);
    const sctx = src.getContext('2d');
    const data = sctx.getImageData(0, 0, src.width, src.height).data;
    const o = out.ctx;
    o.fillStyle = color;
    const A = (x, y) => (x < 0 || y < 0 || x >= src.width || y >= src.height ? 0 : data[(y * src.width + x) * 4 + 3]);
    for (let y = -1; y <= src.height; y++) {
      for (let x = -1; x <= src.width; x++) {
        if (A(x, y) > 0) continue;
        if (A(x - 1, y) || A(x + 1, y) || A(x, y - 1) || A(x, y + 1)) o.fillRect(x + 1, y + 1, 1, 1);
      }
    }
    o.drawImage(src, 1, 1);
    return out;
  }

  // Silhouette of a canvas in a flat color (for hit flashes), cached per color on the canvas
  function silhouette(src, color = '#ffffff') {
    src._sil = src._sil || {};
    if (src._sil[color]) return src._sil[color];
    const c = canvas(src.width, src.height);
    c.ctx.drawImage(src, 0, 0);
    c.ctx.globalCompositeOperation = 'source-in';
    c.ctx.fillStyle = color;
    c.ctx.fillRect(0, 0, c.width, c.height);
    src._sil[color] = c;
    return c;
  }

  // Remove soft alpha (after using AA drawing like gradients/arcs) to keep a crisp look
  function hardenAlpha(c, cut = 110) {
    const ctx = c.getContext('2d');
    const img = ctx.getImageData(0, 0, c.width, c.height);
    const d = img.data;
    for (let i = 3; i < d.length; i += 4) d[i] = d[i] >= cut ? 255 : 0;
    ctx.putImageData(img, 0, 0);
    return c;
  }

  // ---------------------------------------------------------------- 3x5 font
  const G = {
    A: '010101111101101', B: '110101110101110', C: '011100100100011', D: '110101101101110',
    E: '111100110100111', F: '111100110100100', G: '011100101101011', H: '101101111101101',
    I: '111010010010111', J: '001001001101010', K: '101101110101101', L: '100100100100111',
    M: '101111111101101', N: '110101101101101', O: '010101101101010', P: '110101110100100',
    Q: '010101101110011', R: '110101110101101', S: '011100010001110', T: '111010010010010',
    U: '101101101101011', V: '101101101101010', W: '101101111111101', X: '101101010101101',
    Y: '101101010010010', Z: '111001010100111',
    0: '111101101101111', 1: '010110010010111', 2: '110001010100111', 3: '110001010001110',
    4: '101101111001001', 5: '111100110001110', 6: '011100110101010', 7: '111001010010010',
    8: '010101010101010', 9: '010101011001110',
    '!': '010010010000010', '?': '110001010000010', '+': '000010111010000', '-': '000000111000000',
    '.': '000000000000010', ',': '000000000010100', ':': '000010000010000', "'": '010010000000000',
    '/': '001001010100100', '%': '101001010100101', '[': '110100100100110', ']': '011001001001011',
    '(': '010100100100010', ')': '010001001001010', '*': '101010101000000', '>': '100010001010100',
    '<': '001010100010001', '=': '000111000111000', '#': '101111101111101', '"': '101101000000000',
  };
  function glyph(ch) { return G[ch] || G[ch.toUpperCase()] || null; }
  function textWidth(str, scale = 1) {
    let w = 0;
    for (const ch of str) w += (ch === ' ' ? 2 : 4) * scale;
    return Math.max(0, w - scale);
  }
  function _drawText(ctx, str, x, y, scale) {
    let cx = x;
    for (const ch of str) {
      if (ch === ' ') { cx += 2 * scale; continue; }
      const g = glyph(ch);
      if (g) {
        for (let i = 0; i < 15; i++) if (g.charCodeAt(i) === 49) ctx.fillRect(cx + (i % 3) * scale, y + Math.floor(i / 3) * scale, scale, scale);
      }
      cx += 4 * scale;
    }
  }
  // opts: {scale, outline (color|null), align: 'left'|'center'|'right'}
  function text(ctx, str, x, y, color, opts = {}) {
    const scale = opts.scale || 1;
    str = String(str);
    const w = textWidth(str, scale);
    if (opts.align === 'center') x -= Math.floor(w / 2);
    else if (opts.align === 'right') x -= w;
    x = Math.round(x); y = Math.round(y);
    if (opts.outline) {
      ctx.fillStyle = opts.outline;
      for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1], [-1, -1], [1, -1], [-1, 1], [1, 1]]) _drawText(ctx, str, x + dx, y + dy, scale);
    }
    if (opts.shadow) { ctx.fillStyle = opts.shadow; _drawText(ctx, str, x, y + scale, scale); }
    ctx.fillStyle = color;
    _drawText(ctx, str, x, y, scale);
    return w;
  }

  return { canvas, fillPoly, ellipse, ellipseRing, line, diamond, isoBox, outlined, silhouette, hardenAlpha, text, textWidth };
})();
