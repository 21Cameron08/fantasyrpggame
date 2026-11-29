// ============================================================================
// props.js — procedural pixel-art props: nature, village, buildings, camp, cave,
// interiors. Every sprite is generated once and cached.
// ============================================================================
'use strict';

const Props = (() => {
  const OUT = '#170e22';
  const cache = new Map();

  // ------------------------------------------------------------- helpers
  function speckle(c, rng, prob, light, dark, region) {
    const ctx = c.getContext('2d');
    const img = ctx.getImageData(0, 0, c.width, c.height);
    const d = img.data;
    const L = U.hexToRgb(light), D = U.hexToRgb(dark);
    const y0 = region ? region.y0 : 0, y1 = region ? region.y1 : c.height;
    for (let y = y0; y < y1; y++) for (let x = 0; x < c.width; x++) {
      const k = (y * c.width + x) * 4;
      if (d[k + 3] === 0) continue;
      const r = rng.next();
      if (r < prob) {
        // light on upper-left, dark on lower-right
        const up = (x / c.width + y / c.height) < 0.95;
        const col = (up && rng.next() < 0.7) ? L : D;
        d[k] = col[0]; d[k + 1] = col[1]; d[k + 2] = col[2];
      }
    }
    ctx.putImageData(img, 0, 0);
  }

  // cluster-of-blobs canopy, shaded with 4 tones
  function canopy(ctx, cx, cy, rx, ry, pal, rng, n = 8) {
    const blobs = [];
    for (let i = 0; i < n; i++) {
      const a = rng.next() * U.TAU, r = Math.sqrt(rng.next());
      blobs.push({ x: cx + Math.cos(a) * r * rx * 0.62, y: cy + Math.sin(a) * r * ry * 0.6, r: (0.42 + rng.next() * 0.25) * Math.min(rx, ry) * 1.15 });
    }
    blobs.push({ x: cx, y: cy, r: Math.min(rx, ry) * 0.75 });
    blobs.sort((a, b) => a.y - b.y);
    for (const b of blobs) Px.ellipse(ctx, b.x, b.y + 1, b.r + 1, b.r * 0.9 + 1, pal[0]);
    for (const b of blobs) Px.ellipse(ctx, b.x - 0.5, b.y, b.r, b.r * 0.88, pal[1]);
    for (const b of blobs) Px.ellipse(ctx, b.x - 1.2, b.y - 1.4, b.r * 0.78, b.r * 0.66, pal[2]);
    for (const b of blobs) if (b.x - cx + b.y - cy < rx * 0.3) Px.ellipse(ctx, b.x - 2, b.y - 2.6, b.r * 0.45, b.r * 0.36, pal[3]);
    return blobs;
  }

  function finish(c, ax, ay, outline = true) {
    if (!outline) return { canvas: c, ax, ay };
    return { canvas: Px.outlined(c, OUT), ax: ax + 1, ay: ay + 1 };
  }

  function trunk(ctx, x, yb, w, h, pal) {
    ctx.fillStyle = pal[1]; ctx.fillRect(x, yb - h, w, h);
    ctx.fillStyle = pal[2]; ctx.fillRect(x, yb - h, 1, h);
    ctx.fillStyle = pal[0]; ctx.fillRect(x + w - 1, yb - h, 1, h);
    // roots
    ctx.fillStyle = pal[1]; ctx.fillRect(x - 1, yb - 2, 1, 2); ctx.fillRect(x + w, yb - 2, 1, 2);
    ctx.fillStyle = pal[0]; ctx.fillRect(x - 2, yb - 1, 1, 1); ctx.fillRect(x + w + 1, yb - 1, 1, 1);
  }

  // ------------------------------------------------------- tree builders
  const PAL = {
    oak: ['#1d5233', '#2c7440', '#41984a', '#64bd52', '#a0e06a'],
    autumn: ['#6e2618', '#a8421e', '#dc7428', '#f4a440', '#ffd76a'],
    cherry: ['#7c3060', '#b84e86', '#e47cb0', '#ffa9cf', '#ffe0ee'],
    teal: ['#0d4338', '#15634c', '#20835c', '#37a571', '#78d69a'],
    glow: ['#1b2766', '#273f9a', '#3a74d0', '#62c6ff', '#d4fbff'],
    pine: ['#0c362e', '#145244', '#1e6c52', '#368c62', '#68be84'],
    birch: ['#3a7428', '#579a32', '#79b942', '#a2d458', '#d2ee88'],
    dead: ['#2c2230', '#463848', '#625064', '#7c6a7e', '#9a8a9c'],
    bark: ['#33200f', '#563820', '#7a5232'],
    barkDark: ['#241628', '#3c2a3a', '#584250'],
    barkBirch: ['#6a6a78', '#d4d4de', '#ffffff'],
  };

  function treeSprite(kind, v) {
    const rng = new U.RNG('tree' + kind + v);
    const big = kind === 'giant';
    const W = big ? 76 : 54, Hc = big ? 98 : 68;
    const c = Px.canvas(W, Hc), ctx = c.ctx;
    const cx = W / 2, base = Hc - 3;
    if (kind === 'pine') {
      const pal = PAL.pine;
      trunk(ctx, cx - 2, base, 4, 10, PAL.bark);
      const tiers = 4 + (v % 2);
      for (let t = 0; t < tiers; t++) {
        const ty = base - 8 - t * 9 - rng.int(0, 2);
        const tw = 18 - t * 3.6 + rng.range(-1, 1);
        const th = 14;
        Px.fillPoly(ctx, [[cx, ty - th], [cx + tw, ty + 1], [cx - tw, ty + 1]], pal[0]);
        Px.fillPoly(ctx, [[cx, ty - th], [cx + tw - 2, ty - 1], [cx - tw + 1, ty - 1]], pal[2]);
        Px.fillPoly(ctx, [[cx - 1, ty - th + 1], [cx + 1, ty - 3], [cx - tw + 3, ty - 1]], pal[3]);
        // jagged bottom
        for (let k = -tw; k < tw; k += 3) { ctx.fillStyle = pal[1]; ctx.fillRect(Math.round(cx + k), ty, 2, 1); }
      }
      speckle(c, rng, 0.06, pal[4], pal[0], { y0: 0, y1: base - 9 });
      return finish(c, cx, base);
    }
    if (kind === 'dead' || kind === 'charred') {
      const pal = kind === 'charred' ? ['#0e0a10', '#1e161c', '#2e2228', '#3e2e34', '#4e3a40'] : PAL.dead;
      trunk(ctx, cx - 2, base, 4, 22, kind === 'charred' ? ['#0e0a10', '#1e161c', '#2e2228'] : PAL.barkDark);
      const branch = (x, y, a, len, w) => {
        for (let i = 0; i < len; i++) {
          x += Math.cos(a); y += Math.sin(a);
          ctx.fillStyle = pal[2]; ctx.fillRect(Math.round(x), Math.round(y), w, 1);
          a += rng.range(-0.25, 0.25);
          if (i > 3 && rng.chance(0.12) && len > 6) branch(x, y, a + rng.pick([-0.8, 0.8]), Math.floor(len * 0.5), 1);
        }
      };
      branch(cx, base - 20, -1.57 - 0.5, 16, 2); branch(cx, base - 18, -1.57 + 0.6, 14, 2); branch(cx, base - 22, -1.57, 12, 1);
      if (kind === 'charred') for (let k = 0; k < 9; k++) { const x = cx - 2 + rng.int(0, 3), y = base - rng.int(2, 20); ctx.fillStyle = rng.chance(0.5) ? '#ff7a2a' : '#ffc04a'; ctx.fillRect(x, y, 1, 1); }
      return finish(c, cx, base);
    }
    let pal = PAL.oak, bark = PAL.bark, th = 13, rx = 20, ry = 16;
    if (kind === 'autumn') pal = PAL.autumn;
    if (kind === 'cherry') { pal = PAL.cherry; bark = PAL.barkDark; }
    if (kind === 'teal') { pal = PAL.teal; th = 14; }
    if (kind === 'glow') { pal = PAL.glow; bark = PAL.barkDark; }
    if (kind === 'birch') { pal = PAL.birch; bark = PAL.barkBirch; rx = 15; ry = 17; th = 17; }
    if (big) { pal = PAL.teal; rx = 33; ry = 26; th = 26; }
    const tw = big ? 8 : 4;
    trunk(ctx, cx - tw / 2, base, tw, th + 6, bark);
    if (kind === 'birch') { ctx.fillStyle = '#2a2430'; for (let k = 0; k < 5; k++) ctx.fillRect(cx - 2 + rng.int(0, 2), base - 3 - rng.int(0, th), 2, 1); }
    // branches peeking
    ctx.fillStyle = bark[0];
    ctx.fillRect(cx - tw / 2 - 2, base - th - 2, 3, 1); ctx.fillRect(cx + tw / 2, base - th - 4, 3, 1);
    const ccy = base - th - ry + 2;
    canopy(ctx, cx, ccy, rx, ry, pal, rng, big ? 14 : 8);
    speckle(c, rng, 0.07, pal[4], pal[0], { y0: 0, y1: base - th + 2 });
    if (kind === 'cherry' || kind === 'glow' || kind === 'oak') {
      // blossoms / fruit / glints
      const dots = kind === 'oak' ? (v % 3 === 0 ? 7 : 0) : 14;
      for (let k = 0; k < dots; k++) {
        const a = rng.next() * U.TAU, r = Math.sqrt(rng.next());
        const x = Math.round(cx + Math.cos(a) * r * rx * 0.8), y = Math.round(ccy + Math.sin(a) * r * ry * 0.75);
        if (ctx.getImageData(x, y, 1, 1).data[3] === 0) continue;
        ctx.fillStyle = kind === 'oak' ? '#e8403a' : pal[4];
        ctx.fillRect(x, y, 1, 1);
        if (kind === 'oak') { ctx.fillStyle = '#ff9a7a'; ctx.fillRect(x, y - 1, 1, 1); }
      }
    }
    return finish(c, cx, base);
  }

  function bushSprite(kind, v) {
    const rng = new U.RNG('bush' + kind + v);
    const c = Px.canvas(26, 20), ctx = c.ctx;
    const pal = kind === 'berry' ? PAL.oak : kind === 'flower' ? PAL.oak : kind === 'teal' ? PAL.teal : PAL.oak;
    canopy(ctx, 13, 11, 10, 7, pal, rng, 5);
    speckle(c, rng, 0.08, pal[4], pal[0]);
    if (kind === 'berry' || kind === 'flower') {
      const col = kind === 'berry' ? ['#d22a4a', '#ff7088'] : [rng.pick(['#ff6fae', '#ffe066', '#b98bff', '#ffffff']), '#ffffff'];
      for (let k = 0; k < 7; k++) {
        const x = rng.int(5, 20), y = rng.int(5, 15);
        if (ctx.getImageData(x, y, 1, 1).data[3] === 0) continue;
        ctx.fillStyle = col[0]; ctx.fillRect(x, y, 1, 1); ctx.fillStyle = col[1]; ctx.fillRect(x, y - 1, 1, 1);
      }
    }
    return finish(c, 13, 17);
  }

  function rockSprite(kind, v) {
    const rng = new U.RNG('rock' + kind + v);
    const big = kind === 'big' || kind === 'ore' || kind === 'silver' || kind === 'obsidian' || kind === 'gold' || kind === 'redbig';
    const W = big ? 30 : 18, Hh = big ? 26 : 14;
    const c = Px.canvas(W, Hh), ctx = c.ctx;
    const red = kind === 'gold' || kind === 'redbig' || kind === 'red';
    const pal = kind === 'obsidian' ? ['#0a0610', '#1a1226', '#2c2040', '#4a3a6a', '#b48aff'] : red ? ['#4a1c10', '#7a3420', '#a04e2c', '#c8703e', '#e8a466'] : ['#2e2840', '#4a4262', '#675e82', '#8a82a6', '#b4aecb'];
    const cx = W / 2, cy = Hh - (big ? 10 : 6);
    const pts = [];
    const n = 9;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * U.TAU;
      const r = 1 + rng.range(-0.15, 0.12);
      pts.push([cx + Math.cos(a) * (W / 2 - 1) * r, cy + Math.sin(a) * (Hh / 2 - 1) * r * (Math.sin(a) < 0 ? 1.25 : 0.55)]);
    }
    Px.fillPoly(ctx, pts, pal[1]);
    Px.fillPoly(ctx, pts.map((p) => [p[0] * 0.82 + cx * 0.18 - 1.5, p[1] * 0.75 + cy * 0.25 - 1.8]), pal[2]);
    Px.fillPoly(ctx, pts.map((p) => [p[0] * 0.45 + cx * 0.55 - 3, p[1] * 0.4 + cy * 0.6 - 3]), pal[3]);
    // facet lines
    ctx.fillStyle = pal[0];
    for (let k = 0; k < (big ? 3 : 1); k++) { const x = rng.int(cx - 4, cx + 6); Px.line(ctx, x, cy - 2, x + rng.int(1, 4), cy + rng.int(2, 5), pal[0]); }
    speckle(c, rng, 0.06, pal[4], pal[0]);
    if (kind === 'moss' || (kind === 'big' && v % 2 === 0)) {
      const mp = PAL.teal;
      for (let k = 0; k < (big ? 30 : 12); k++) {
        const x = rng.int(2, W - 3), y = rng.int(1, Math.floor(cy - 1));
        if (ctx.getImageData(x, y, 1, 1).data[3] === 0) continue;
        ctx.fillStyle = rng.chance(0.5) ? mp[3] : mp[2]; ctx.fillRect(x, y, 2, 1);
      }
    }
    if (kind === 'ore' || kind === 'silver' || kind === 'gold') {
      const oc = kind === 'ore' ? ['#c47a4a', '#ffb070', '#7a3c1a'] : kind === 'gold' ? ['#f0c040', '#fff4b0', '#8a6010'] : ['#c8d8f0', '#ffffff', '#6a7a98'];
      for (let k = 0; k < 9; k++) {
        const x = rng.int(4, W - 6), y = rng.int(3, Hh - 8);
        if (ctx.getImageData(x, y, 1, 1).data[3] === 0) continue;
        ctx.fillStyle = oc[2]; ctx.fillRect(x, y + 1, 2, 1);
        ctx.fillStyle = oc[0]; ctx.fillRect(x, y, 2, 1);
        ctx.fillStyle = oc[1]; ctx.fillRect(x, y, 1, 1);
      }
    }
    return finish(c, cx, Hh - 3);
  }

  // ------------------------------------------------------ generic small props
  function barrelSprite(kind) {
    const c = Px.canvas(14, 18), ctx = c.ctx;
    const wood = kind === 'keg' ? ['#3c2210', '#6a3e1e', '#93582c', '#b87440'] : ['#3e2614', '#6c4424', '#8f5e34', '#b07a46'];
    ctx.fillStyle = wood[1]; ctx.fillRect(1, 3, 12, 13);
    ctx.fillStyle = wood[2]; ctx.fillRect(2, 3, 5, 13);
    ctx.fillStyle = wood[3]; ctx.fillRect(3, 3, 2, 13);
    ctx.fillStyle = wood[0]; ctx.fillRect(11, 3, 2, 13);
    Px.ellipse(ctx, 7, 3, 6, 2.5, wood[2]);
    Px.ellipse(ctx, 7, 3, 4.5, 1.6, wood[1]);
    ctx.fillStyle = '#3a3a4a';
    ctx.fillRect(1, 6, 12, 1); ctx.fillRect(1, 12, 12, 1);
    ctx.fillStyle = '#8a8aa0'; ctx.fillRect(2, 6, 3, 1); ctx.fillRect(2, 12, 3, 1);
    Px.ellipse(ctx, 7, 16, 6, 1.5, wood[1]);
    if (kind === 'water') { Px.ellipse(ctx, 7, 3, 4.5, 1.6, '#3aa0e0'); ctx.fillStyle = '#a6ecff'; ctx.fillRect(5, 2, 2, 1); }
    return finish(c, 7, 16);
  }
  function crateSprite() {
    const c = Px.canvas(20, 22), ctx = c.ctx;
    const ox = 10, oy = 4, s = 0.62;
    const P = (x, y, z) => [ox + (x - y) * 16 * s, oy + (x + y) * 8 * s - z];
    Px.fillPoly(ctx, [P(0, 1, 11), P(1, 1, 11), P(1, 1, 0), P(0, 1, 0)], '#a06a38');
    Px.fillPoly(ctx, [P(1, 0, 11), P(1, 1, 11), P(1, 1, 0), P(1, 0, 0)], '#7a4e28');
    Px.fillPoly(ctx, [P(0, 0, 11), P(1, 0, 11), P(1, 1, 11), P(0, 1, 11)], '#c48a50');
    ctx.fillStyle = '#5a3418';
    Px.line(ctx, ...P(0, 1, 11), ...P(1, 1, 0), '#5a3418');
    Px.line(ctx, ...P(1, 0, 11), ...P(1, 1, 0), '#4a2a12');
    Px.line(ctx, ...P(0, 0, 11), ...P(1, 1, 11), '#8e5c30');
    return finish(c, ox, Math.round(oy + 8 * s * 1));
  }
  function potSprite(v) {
    const c = Px.canvas(12, 14), ctx = c.ctx;
    const pal = v % 2 ? ['#6a2e20', '#a84a2e', '#d06a40', '#f09060'] : ['#3c3c6a', '#5a5aa0', '#7a7ac8', '#a0a0e8'];
    Px.ellipse(ctx, 6, 8, 5, 5, pal[1]);
    Px.ellipse(ctx, 5, 7, 3.5, 3.5, pal[2]);
    ctx.fillStyle = pal[3]; ctx.fillRect(3, 5, 2, 2);
    ctx.fillStyle = pal[1]; ctx.fillRect(4, 1, 4, 3);
    ctx.fillStyle = pal[0]; ctx.fillRect(4, 1, 4, 1);
    ctx.fillStyle = pal[0]; ctx.fillRect(2, 9, 8, 1);
    return finish(c, 6, 12);
  }
  function sackSprite() {
    const c = Px.canvas(12, 13), ctx = c.ctx;
    Px.ellipse(ctx, 6, 8, 5, 4.5, '#b89a68');
    Px.ellipse(ctx, 5, 7, 3.5, 3, '#d4b886');
    ctx.fillStyle = '#8a6e44'; ctx.fillRect(4, 2, 4, 2); ctx.fillStyle = '#6a5030'; ctx.fillRect(4, 4, 4, 1);
    return finish(c, 6, 12);
  }
  function lampSprite() {
    const c = Px.canvas(9, 30), ctx = c.ctx;
    ctx.fillStyle = '#2a2838'; ctx.fillRect(4, 8, 1, 21);
    ctx.fillStyle = '#4a4860'; ctx.fillRect(3, 26, 3, 3);
    ctx.fillStyle = '#2a2838'; ctx.fillRect(2, 2, 5, 7); ctx.fillRect(3, 1, 3, 1); ctx.fillRect(4, 0, 1, 1);
    ctx.fillStyle = '#ffd36a'; ctx.fillRect(3, 3, 3, 5);
    ctx.fillStyle = '#fff4c0'; ctx.fillRect(4, 4, 1, 3);
    return finish(c, 4, 29);
  }
  function fenceSprite(axis, v) {
    // one tile of fence along axis 'x' or 'y'
    const c = Px.canvas(34, 30), ctx = c.ctx;
    const ox = 17, oy = 13;
    const P = (x, y, z) => [ox + (x - y) * 16, oy + (x + y) * 8 - z];
    const wood = ['#4a2e18', '#7a5030', '#a06c40', '#c08a54'];
    const post = (x, y) => { const p = P(x, y, 0); ctx.fillStyle = wood[1]; ctx.fillRect(p[0] - 1, p[1] - 12, 3, 12); ctx.fillStyle = wood[3]; ctx.fillRect(p[0] - 1, p[1] - 13, 2, 1); ctx.fillStyle = wood[0]; ctx.fillRect(p[0] + 1, p[1] - 12, 1, 12); };
    const rail = (a, b, z) => { const p = P(...a, z), q = P(...b, z); Px.line(ctx, p[0], p[1], q[0], q[1], wood[2]); Px.line(ctx, p[0], p[1] + 1, q[0], q[1] + 1, wood[0]); };
    if (axis === 'x') { post(-0.5, 0); rail([-0.5, 0], [0.5, 0], 9); rail([-0.5, 0], [0.5, 0], 4); post(0.5, 0); }
    else { post(0, -0.5); rail([0, -0.5], [0, 0.5], 9); rail([0, -0.5], [0, 0.5], 4); post(0, 0.5); }
    return finish(c, ox, oy);
  }
  function stumpSprite(v) {
    const c = Px.canvas(16, 14), ctx = c.ctx;
    ctx.fillStyle = '#5a3a20'; ctx.fillRect(2, 5, 12, 6);
    ctx.fillStyle = '#7a5030'; ctx.fillRect(2, 5, 4, 6);
    ctx.fillStyle = '#3a2412'; ctx.fillRect(12, 5, 2, 6);
    Px.ellipse(ctx, 8, 5, 6, 2.5, '#c49a64'); Px.ellipse(ctx, 8, 5, 3.5, 1.4, '#a07848');
    ctx.fillStyle = '#5a3a20'; ctx.fillRect(0, 10, 2, 1); ctx.fillRect(14, 10, 2, 1);
    if (v % 2) { ctx.fillStyle = '#e8403a'; ctx.fillRect(12, 7, 2, 1); ctx.fillStyle = '#fff'; ctx.fillRect(13, 7, 1, 1); ctx.fillStyle = '#ddd'; ctx.fillRect(12, 8, 1, 1); }
    return finish(c, 8, 11);
  }
  function logSprite() {
    const c = Px.canvas(30, 14), ctx = c.ctx;
    // log lying along x (down-right)
    for (let i = 0; i < 22; i++) {
      const x = 3 + i, y = 2 + Math.floor(i / 2);
      ctx.fillStyle = '#6a4426'; ctx.fillRect(x, y, 1, 6);
      ctx.fillStyle = '#8a5a32'; ctx.fillRect(x, y, 1, 2);
      ctx.fillStyle = '#3e2614'; ctx.fillRect(x, y + 5, 1, 1);
    }
    Px.ellipse(ctx, 25, 15 - 2, 3, 3.5, '#c49a64'); Px.ellipse(ctx, 25, 13, 1.5, 1.8, '#a07848');
    ctx.fillStyle = '#4f9660'; for (let i = 0; i < 6; i++) ctx.fillRect(6 + i * 3, 2 + Math.floor((3 + i * 3) / 2) - 1, 2, 1);
    return finish(c, 15, 10);
  }
  function mushroomSprite(kind, v) {
    const rng = new U.RNG('mush' + kind + v);
    const giant = kind === 'giant';
    const W = giant ? 40 : 10, Hh = giant ? 46 : 11;
    const c = Px.canvas(W, Hh), ctx = c.ctx;
    const cols = {
      glow: ['#0a6c8a', '#16a4c4', '#40e0ff', '#c0fbff'],
      pink: ['#7a1c5a', '#c43a8a', '#ff6ec0', '#ffd0f0'],
      red: ['#7a1414', '#c42a2a', '#ff5a4a', '#ffd0c0'],
    };
    const pal = cols[giant ? (v % 2 ? 'pink' : 'glow') : (kind === 'red' ? 'red' : 'glow')];
    if (giant) {
      ctx.fillStyle = '#d8d0c0'; ctx.fillRect(16, 22, 8, 22); ctx.fillStyle = '#f4ecdc'; ctx.fillRect(17, 22, 3, 22); ctx.fillStyle = '#a89c8c'; ctx.fillRect(22, 22, 2, 22);
      Px.ellipse(ctx, 20, 18, 19, 12, pal[0]);
      Px.ellipse(ctx, 19, 16, 18, 10, pal[1]);
      Px.ellipse(ctx, 17, 13, 13, 6, pal[2]);
      ctx.fillStyle = pal[0]; ctx.fillRect(4, 24, 32, 2);
      ctx.fillStyle = '#e0d4c8'; for (let k = 0; k < 6; k++) ctx.fillRect(5 + k * 5, 25, 3, 1);
      for (let k = 0; k < 7; k++) { const x = rng.int(6, 32), y = rng.int(9, 22); ctx.fillStyle = pal[3]; ctx.fillRect(x, y, 2, 2); }
      return finish(c, 20, 44);
    }
    ctx.fillStyle = '#e8e0d0'; ctx.fillRect(4, 5, 2, 5);
    Px.ellipse(ctx, 5, 4, 4.5, 3, pal[1]); Px.ellipse(ctx, 4.5, 3.5, 3, 1.8, pal[2]);
    ctx.fillStyle = pal[3]; ctx.fillRect(3, 2, 1, 1); ctx.fillRect(6, 3, 1, 1);
    return finish(c, 5, 10);
  }
  function fernSprite(v) {
    const rng = new U.RNG('fern' + v);
    const c = Px.canvas(20, 14), ctx = c.ctx;
    const pal = PAL.teal;
    for (let k = 0; k < 7; k++) {
      const a = -Math.PI / 2 + (k - 3) * 0.42 + rng.range(-0.1, 0.1);
      let x = 10, y = 13;
      for (let s = 0; s < 9; s++) { x += Math.cos(a) * 1.1; y += Math.sin(a) * 0.9 + s * 0.08; ctx.fillStyle = s > 5 ? pal[3] : pal[2]; ctx.fillRect(Math.round(x), Math.round(y), 1, 1); if (s % 2) { ctx.fillStyle = pal[1]; ctx.fillRect(Math.round(x) + 1, Math.round(y) + 1, 1, 1); } }
    }
    return finish(c, 10, 13);
  }
  function reedsSprite(v) {
    const rng = new U.RNG('reed' + v);
    const c = Px.canvas(14, 20), ctx = c.ctx;
    for (let k = 0; k < 6; k++) {
      const x = 2 + k * 2 + rng.int(0, 1), h = rng.int(10, 17);
      ctx.fillStyle = '#4a8a3a'; ctx.fillRect(x, 19 - h, 1, h);
      ctx.fillStyle = '#7ab84a'; ctx.fillRect(x, 19 - h, 1, 3);
      if (rng.chance(0.5)) { ctx.fillStyle = '#6a4024'; ctx.fillRect(x, 19 - h - 3, 1, 3); }
    }
    return finish(c, 7, 19);
  }
  function crystalSprite(kind, v) {
    const rng = new U.RNG('crys' + kind + v);
    const pals = {
      blue: ['#163a8a', '#2a66d0', '#5aa8ff', '#c8eeff'],
      purple: ['#4a1a7a', '#7a3ac0', '#b46aff', '#efd0ff'],
      pink: ['#7a1a4a', '#c43a7a', '#ff6ab0', '#ffd6ec'],
      ember: ['#7a2a0a', '#d0541a', '#ff9a3a', '#fff0a0'],
    };
    const pal = pals[kind] || pals.blue;
    const c = Px.canvas(26, 34), ctx = c.ctx;
    const n = 3 + (v % 3);
    for (let k = 0; k < n; k++) {
      const bx = 13 + rng.int(-6, 6), h = rng.int(10, 26), w = rng.int(3, 5);
      const tilt = rng.range(-0.35, 0.35);
      const tipx = bx + tilt * h;
      Px.fillPoly(ctx, [[bx - w, 32], [tipx - w * 0.6, 32 - h + 4], [tipx, 32 - h], [tipx + w * 0.6, 32 - h + 4], [bx + w, 32]], pal[1]);
      Px.fillPoly(ctx, [[bx - w + 1, 32], [tipx - w * 0.5, 32 - h + 4], [tipx, 32 - h + 1], [bx, 32]], pal[2]);
      Px.line(ctx, tipx, 32 - h + 2, bx - 1, 30, pal[3]);
    }
    return finish(c, 13, 32);
  }
  function stalagSprite(v) {
    const rng = new U.RNG('stal' + v);
    const c = Px.canvas(20, 34), ctx = c.ctx;
    const pal = ['#241e34', '#3a3250', '#544a6e', '#70668e'];
    const h = rng.int(18, 30);
    Px.fillPoly(ctx, [[2, 33], [9, 33 - h], [11, 33 - h], [18, 33]], pal[1]);
    Px.fillPoly(ctx, [[4, 33], [9, 33 - h + 2], [10, 33]], pal[2]);
    for (let k = 0; k < 4; k++) { ctx.fillStyle = pal[0]; ctx.fillRect(rng.int(6, 13), 33 - rng.int(3, h - 4), 2, 1); }
    return finish(c, 10, 33);
  }
  function bonesSprite(v) {
    const c = Px.canvas(18, 10), ctx = c.ctx;
    ctx.fillStyle = '#e8e0cc';
    ctx.fillRect(2, 6, 9, 1); ctx.fillRect(1, 5, 2, 3); ctx.fillRect(10, 5, 2, 3);
    ctx.fillRect(6, 3, 1, 6);
    // skull
    Px.ellipse(ctx, 14, 5, 3, 3, '#f0e8d4');
    ctx.fillStyle = '#2a2030'; ctx.fillRect(13, 5, 1, 1); ctx.fillRect(15, 5, 1, 1); ctx.fillRect(14, 7, 1, 1);
    return finish(c, 9, 8);
  }
  function signSprite(kind) {
    const c = Px.canvas(18, 24), ctx = c.ctx;
    ctx.fillStyle = '#5a3a20'; ctx.fillRect(8, 8, 2, 15);
    if (kind === 'board') {
      ctx.fillStyle = '#5a3a20'; ctx.fillRect(1, 8, 2, 15); ctx.fillRect(15, 8, 2, 15);
      ctx.fillStyle = '#8a5a32'; ctx.fillRect(0, 2, 18, 11);
      ctx.fillStyle = '#a87040'; ctx.fillRect(1, 3, 16, 9);
      ctx.fillStyle = '#f4ecd8'; ctx.fillRect(2, 4, 5, 6); ctx.fillRect(9, 5, 6, 5);
      ctx.fillStyle = '#c42a2a'; ctx.fillRect(4, 4, 1, 1); ctx.fillRect(12, 5, 1, 1);
      ctx.fillStyle = '#7a7060'; ctx.fillRect(3, 6, 3, 1); ctx.fillRect(3, 8, 2, 1); ctx.fillRect(10, 7, 4, 1);
      ctx.fillStyle = '#5a3a20'; ctx.fillRect(0, 1, 18, 1);
    } else {
      ctx.fillStyle = '#a06c40'; ctx.fillRect(2, 4, 14, 6);
      ctx.fillStyle = '#c08a54'; ctx.fillRect(2, 4, 14, 1);
      ctx.fillStyle = '#6a4424'; ctx.fillRect(4, 6, 9, 1); ctx.fillRect(4, 8, 6, 1);
      ctx.fillStyle = '#a06c40'; ctx.fillRect(16, 5, 2, 4);
    }
    return finish(c, 9, 23);
  }
  function benchSprite() {
    const c = Px.canvas(26, 16), ctx = c.ctx;
    for (let i = 0; i < 18; i++) { const x = 4 + i, y = 3 + Math.floor(i / 2); ctx.fillStyle = '#a06c40'; ctx.fillRect(x, y, 1, 2); ctx.fillStyle = '#6a4424'; ctx.fillRect(x, y + 2, 1, 1); }
    ctx.fillStyle = '#4a2e18'; ctx.fillRect(5, 6, 1, 5); ctx.fillRect(20, 13, 1, 3); ctx.fillRect(7, 6, 1, 4); ctx.fillRect(18, 12, 1, 3);
    return finish(c, 13, 12);
  }
  function wellSprite() {
    const c = Px.canvas(30, 40), ctx = c.ctx;
    const cx = 15, by = 34;
    // stone ring
    ctx.fillStyle = '#6a6488'; ctx.fillRect(cx - 10, by - 10, 20, 9);
    for (let r = 0; r < 3; r++) for (let k = 0; k < 5; k++) { ctx.fillStyle = (r + k) % 2 ? '#8a84a8' : '#77709a'; ctx.fillRect(cx - 10 + k * 4 + (r % 2) * 2, by - 10 + r * 3, 3, 2); }
    Px.ellipse(ctx, cx, by - 1, 10, 3.5, '#544c6e');
    Px.ellipse(ctx, cx, by - 10, 10, 4, '#a8a2c2'); Px.ellipse(ctx, cx, by - 10, 8, 3, '#1a3a6a'); Px.ellipse(ctx, cx - 1, by - 10.5, 4, 1.4, '#3a7ac0');
    // posts + roof
    ctx.fillStyle = '#5a3a20'; ctx.fillRect(cx - 10, by - 28, 2, 18); ctx.fillRect(cx + 8, by - 28, 2, 18);
    ctx.fillStyle = '#4a2e18'; ctx.fillRect(cx - 8, by - 22, 16, 1);
    Px.fillPoly(ctx, [[cx - 14, by - 26], [cx, by - 36], [cx + 14, by - 26], [cx, by - 24]], '#8a3a2a');
    Px.fillPoly(ctx, [[cx - 14, by - 26], [cx, by - 36], [cx, by - 24]], '#b44e34');
    ctx.fillStyle = '#5c2418'; ctx.fillRect(cx - 14, by - 26, 28, 1);
    // bucket
    ctx.fillStyle = '#8a8aa0'; ctx.fillRect(cx - 1, by - 21, 1, 4); ctx.fillStyle = '#7a5030'; ctx.fillRect(cx - 3, by - 17, 5, 4); ctx.fillStyle = '#a06c40'; ctx.fillRect(cx - 3, by - 17, 2, 4);
    return finish(c, cx, by - 3);
  }
  function stallSprite(v) {
    const c = Px.canvas(56, 46), ctx = c.ctx;
    const ox = 28, oy = 20;
    const P = (x, y, z) => [ox + (x - y) * 16, oy + (x + y) * 8 - z];
    const stripes = [['#d63a3a', '#f4ecd8'], ['#2a6ad0', '#ffe066'], ['#2a9a5a', '#f4ecd8'], ['#9a3ad0', '#ffd0f0']][v % 4];
    // table (footprint -1..1 x -0.5..0.5)
    Px.fillPoly(ctx, [P(-1, 0.5, 10), P(1, 0.5, 10), P(1, 0.5, 0), P(-1, 0.5, 0)], '#7a4e28');
    Px.fillPoly(ctx, [P(1, -0.5, 10), P(1, 0.5, 10), P(1, 0.5, 0), P(1, -0.5, 0)], '#5a3618');
    Px.fillPoly(ctx, [P(-1, -0.5, 10), P(1, -0.5, 10), P(1, 0.5, 10), P(-1, 0.5, 10)], '#b07a44');
    // goods
    const rng = new U.RNG('stall' + v);
    const goods = [['#e8403a', '#ff9a7a'], ['#ffb02a', '#ffe08a'], ['#6ac43a', '#b4f07a'], ['#9a5ad0', '#d0a0ff'], ['#f4ecd8', '#ffffff']];
    for (let k = 0; k < 14; k++) {
      const g = rng.pick(goods); const p = P(rng.range(-0.85, 0.85), rng.range(-0.35, 0.35), 11);
      ctx.fillStyle = g[0]; ctx.fillRect(Math.round(p[0]), Math.round(p[1]), 2, 2); ctx.fillStyle = g[1]; ctx.fillRect(Math.round(p[0]), Math.round(p[1]), 1, 1);
    }
    // posts
    for (const [x, y] of [[-1, 0.5], [1, 0.5], [1, -0.5]]) { const p = P(x, y, 0); ctx.fillStyle = '#4a2e18'; ctx.fillRect(Math.round(p[0]) - 1, Math.round(p[1]) - 30, 2, 30); }
    // awning (sloped toward +y)
    const A = [P(-1.15, -0.6, 32), P(1.15, -0.6, 32), P(1.15, 0.75, 24), P(-1.15, 0.75, 24)];
    Px.fillPoly(ctx, A, stripes[0]);
    for (let s = 0; s < 6; s += 2) {
      const t0 = s / 6, t1 = (s + 1) / 6;
      const L = (t) => U.lerp(-1.15, 1.15, t);
      Px.fillPoly(ctx, [P(L(t0), -0.6, 32), P(L(t1), -0.6, 32), P(L(t1), 0.75, 24), P(L(t0), 0.75, 24)], stripes[1]);
    }
    // scalloped edge
    for (let k = 0; k < 6; k++) { const p = P(-1.15 + (k + 0.5) * (2.3 / 6), 0.75, 24); ctx.fillStyle = k % 2 ? stripes[1] : stripes[0]; ctx.fillRect(Math.round(p[0]) - 2, Math.round(p[1]), 5, 2); }
    return finish(c, ox, oy);
  }
  function haySprite() {
    const rng = new U.RNG('hay');
    const c = Px.canvas(26, 20), ctx = c.ctx;
    Px.ellipse(ctx, 13, 12, 12, 8, '#b8922e'); Px.ellipse(ctx, 12, 10, 10, 6, '#e0b844'); Px.ellipse(ctx, 10, 8, 6, 3, '#f4d86a');
    speckle(c, rng, 0.15, '#fff0a0', '#9a7420');
    return finish(c, 13, 17);
  }
  function cartSprite() {
    const c = Px.canvas(40, 30), ctx = c.ctx;
    const ox = 20, oy = 12;
    const P = (x, y, z) => [ox + (x - y) * 16, oy + (x + y) * 8 - z];
    Px.fillPoly(ctx, [P(-0.8, 0.45, 14), P(0.8, 0.45, 14), P(0.8, 0.45, 6), P(-0.8, 0.45, 6)], '#8a5a32');
    Px.fillPoly(ctx, [P(0.8, -0.45, 14), P(0.8, 0.45, 14), P(0.8, 0.45, 6), P(0.8, -0.45, 6)], '#6a4424');
    Px.fillPoly(ctx, [P(-0.8, -0.45, 14), P(0.8, -0.45, 14), P(0.8, 0.45, 14), P(-0.8, 0.45, 14)], '#3e2614');
    // hay load
    const h = P(0, 0, 18); Px.ellipse(ctx, h[0], h[1], 10, 5, '#e0b844'); Px.ellipse(ctx, h[0] - 2, h[1] - 1, 6, 3, '#f4d86a');
    // wheels
    for (const x of [-0.45, 0.45]) { const p = P(x, 0.5, 5); Px.ellipse(ctx, p[0], p[1], 3, 5, '#3e2614'); Px.ellipse(ctx, p[0], p[1], 2, 3.6, '#7a5030'); ctx.fillStyle = '#3e2614'; ctx.fillRect(Math.round(p[0]), Math.round(p[1]) - 1, 1, 2); }
    // handle
    Px.line(ctx, ...P(-0.8, 0, 8), ...P(-1.5, 0, 3), '#5a3a20');
    return finish(c, ox, oy);
  }
  function anvilSprite() {
    const c = Px.canvas(18, 14), ctx = c.ctx;
    ctx.fillStyle = '#4a2e18'; ctx.fillRect(5, 7, 8, 6);
    ctx.fillStyle = '#3a3850'; ctx.fillRect(3, 3, 12, 4); ctx.fillRect(1, 3, 3, 2); ctx.fillRect(7, 7, 4, 2);
    ctx.fillStyle = '#6a6890'; ctx.fillRect(3, 3, 12, 1);
    ctx.fillStyle = '#9a98c0'; ctx.fillRect(5, 3, 5, 1);
    return finish(c, 9, 12);
  }
  function campfireSprite() {
    const c = Px.canvas(22, 14), ctx = c.ctx;
    for (let k = 0; k < 8; k++) { const a = (k / 8) * U.TAU; const x = 11 + Math.cos(a) * 8, y = 8 + Math.sin(a) * 4; ctx.fillStyle = k % 2 ? '#6a6488' : '#8a84a8'; ctx.fillRect(Math.round(x) - 1, Math.round(y) - 1, 3, 2); }
    ctx.fillStyle = '#4a2e18'; ctx.fillRect(6, 7, 10, 2); ctx.fillStyle = '#6a4424'; ctx.fillRect(8, 6, 6, 2);
    ctx.fillStyle = '#2a1a1a'; ctx.fillRect(9, 8, 4, 1);
    return finish(c, 11, 9);
  }
  function tentSprite(v) {
    const c = Px.canvas(52, 42), ctx = c.ctx;
    const ox = 26, oy = 18;
    const P = (x, y, z) => [ox + (x - y) * 16, oy + (x + y) * 8 - z];
    const pal = v % 2 ? ['#5a2a1a', '#8a3e24', '#b45a34', '#d07a4a'] : ['#4a3a24', '#6e5a36', '#94784a', '#b4986a'];
    // ridge along x
    Px.fillPoly(ctx, [P(-1, -0.9, 0), P(1, -0.9, 0), P(1, 0, 28), P(-1, 0, 28)], pal[1]);
    Px.fillPoly(ctx, [P(1, -0.9, 0), P(1, 0.9, 0), P(1, 0, 28)], pal[0]);
    Px.fillPoly(ctx, [P(-1, 0.9, 0), P(1, 0.9, 0), P(1, 0, 28), P(-1, 0, 28)], pal[2]);
    // opening on +x end
    Px.fillPoly(ctx, [P(1, -0.4, 0), P(1, 0.4, 0), P(1, 0, 16)], '#1a0e10');
    // patches & stitches
    const p1 = P(-0.3, 0.5, 12); ctx.fillStyle = pal[3]; ctx.fillRect(Math.round(p1[0]), Math.round(p1[1]), 6, 4); ctx.fillStyle = pal[0]; ctx.fillRect(Math.round(p1[0]), Math.round(p1[1]), 6, 1);
    Px.line(ctx, ...P(-1, 0, 28), ...P(1, 0, 28), pal[3]);
    // poles sticking out
    const t = P(-1, 0, 28), t2 = P(1, 0, 28);
    ctx.fillStyle = '#3e2614'; ctx.fillRect(Math.round(t[0]) - 1, Math.round(t[1]) - 4, 1, 5); ctx.fillRect(Math.round(t2[0]) + 1, Math.round(t2[1]) - 4, 1, 5);
    // skull ornament
    ctx.fillStyle = '#f0e8d4'; ctx.fillRect(Math.round(t2[0]), Math.round(t2[1]) - 6, 3, 3); ctx.fillStyle = '#1a0e10'; ctx.fillRect(Math.round(t2[0]), Math.round(t2[1]) - 5, 1, 1); ctx.fillRect(Math.round(t2[0]) + 2, Math.round(t2[1]) - 5, 1, 1);
    return finish(c, ox, oy);
  }
  function totemSprite(v, broken) {
    const c = Px.canvas(16, 40), ctx = c.ctx;
    const wood = ['#3a2414', '#5a3a20', '#7a5030', '#9a6a40'];
    if (broken) {
      ctx.fillStyle = wood[1]; ctx.fillRect(4, 28, 8, 11); ctx.fillStyle = wood[2]; ctx.fillRect(4, 28, 3, 11);
      ctx.fillStyle = wood[3]; ctx.fillRect(5, 27, 2, 1); ctx.fillRect(8, 26, 2, 2);
      return finish(c, 8, 38);
    }
    ctx.fillStyle = wood[1]; ctx.fillRect(4, 8, 8, 31);
    ctx.fillStyle = wood[2]; ctx.fillRect(4, 8, 3, 31);
    ctx.fillStyle = wood[0]; ctx.fillRect(11, 8, 1, 31);
    // carved faces
    for (const y of [12, 24]) {
      ctx.fillStyle = '#c42a2a'; ctx.fillRect(4, y, 8, 2);
      ctx.fillStyle = '#ffe066'; ctx.fillRect(5, y + 3, 2, 2); ctx.fillRect(9, y + 3, 2, 2);
      ctx.fillStyle = '#1a0e10'; ctx.fillRect(6, y + 4, 1, 1); ctx.fillRect(10, y + 4, 1, 1);
      ctx.fillStyle = '#1a0e10'; ctx.fillRect(5, y + 7, 6, 2); ctx.fillStyle = '#f0e8d4'; ctx.fillRect(6, y + 7, 1, 1); ctx.fillRect(9, y + 7, 1, 1);
    }
    // horns + skull top
    ctx.fillStyle = '#f0e8d4'; ctx.fillRect(4, 2, 8, 6); ctx.fillRect(1, 1, 3, 2); ctx.fillRect(12, 1, 3, 2); ctx.fillRect(0, 0, 2, 1); ctx.fillRect(14, 0, 2, 1);
    ctx.fillStyle = '#1a0e10'; ctx.fillRect(5, 4, 2, 2); ctx.fillRect(9, 4, 2, 2);
    ctx.fillStyle = '#ff3a3a'; ctx.fillRect(5, 4, 1, 1); ctx.fillRect(9, 4, 1, 1);
    return finish(c, 8, 38);
  }
  function palisadeSprite(axis, v) {
    const c = Px.canvas(36, 40), ctx = c.ctx;
    const ox = 18, oy = 20;
    const P = (x, y, z) => [ox + (x - y) * 16, oy + (x + y) * 8 - z];
    const rng = new U.RNG('pal' + v);
    for (let k = 0; k < 5; k++) {
      const t = -0.4 + k * 0.2;
      const p = axis === 'x' ? P(t, 0, 0) : P(0, t, 0);
      const h = 20 + rng.int(0, 6);
      ctx.fillStyle = '#5a3a20'; ctx.fillRect(Math.round(p[0]) - 2, Math.round(p[1]) - h, 4, h);
      ctx.fillStyle = '#7a5030'; ctx.fillRect(Math.round(p[0]) - 2, Math.round(p[1]) - h, 1, h);
      ctx.fillStyle = '#c4a070'; ctx.fillRect(Math.round(p[0]) - 1, Math.round(p[1]) - h - 2, 2, 2); ctx.fillRect(Math.round(p[0]), Math.round(p[1]) - h - 3, 1, 1);
    }
    const a = axis === 'x' ? [P(-0.5, 0, 8), P(0.5, 0, 8)] : [P(0, -0.5, 8), P(0, 0.5, 8)];
    Px.line(ctx, a[0][0], a[0][1], a[1][0], a[1][1], '#3a2414');
    return finish(c, ox, oy);
  }
  function cageSprite(open) {
    const c = Px.canvas(30, 36), ctx = c.ctx;
    const ox = 15, oy = 12;
    const P = (x, y, z) => [ox + (x - y) * 16, oy + (x + y) * 8 - z];
    const bar = (x, y) => { const p = P(x, y, 0); ctx.fillStyle = '#4a2e18'; ctx.fillRect(Math.round(p[0]), Math.round(p[1]) - 26, 1, 26); };
    const s = 0.45;
    // back bars
    for (let k = 0; k <= 4; k++) { bar(-s + (k / 4) * 2 * s, -s); bar(-s, -s + (k / 4) * 2 * s); }
    Px.fillPoly(ctx, [P(-s, -s, 0), P(s, -s, 0), P(s, s, 0), P(-s, s, 0)], 'rgba(60,40,20,0.0)');
    // top
    Px.fillPoly(ctx, [P(-s - 0.05, -s - 0.05, 27), P(s + 0.05, -s - 0.05, 27), P(s + 0.05, s + 0.05, 27), P(-s - 0.05, s + 0.05, 27)], '#6a4424');
    c._front = Px.canvas(30, 36);
    const f = c._front.ctx;
    if (!open) {
      for (let k = 0; k <= 4; k++) {
        for (const [x, y] of [[-s + (k / 4) * 2 * s, s], [s, -s + (k / 4) * 2 * s]]) { const p = P(x, y, 0); f.fillStyle = '#6a4424'; f.fillRect(Math.round(p[0]), Math.round(p[1]) - 26, 1, 26); f.fillStyle = '#3a2414'; f.fillRect(Math.round(p[0]) + 1, Math.round(p[1]) - 26, 1, 26); }
      }
    } else {
      for (const [x, y] of [[-s, s], [s, s], [s, -s]]) { const p = P(x, y, 0); f.fillStyle = '#6a4424'; f.fillRect(Math.round(p[0]), Math.round(p[1]) - 26, 2, 26); }
    }
    const pf = P(-s, s, 3), pq = P(s, s, 3), pr = P(s, -s, 3);
    Px.line(f, pf[0], pf[1], pq[0], pq[1], '#3a2414'); Px.line(f, pq[0], pq[1], pr[0], pr[1], '#3a2414');
    return { canvas: c, front: c._front, ax: ox, ay: oy };
  }
  function ruinSprite(kind, v) {
    const rng = new U.RNG('ruin' + kind + v);
    const c = Px.canvas(30, 56), ctx = c.ctx;
    const pal = ['#3e3a50', '#5e5a74', '#7e7a96', '#a09cb8'];
    const cx = 15, by = 52;
    const h = kind === 'broken' ? rng.int(14, 26) : 44;
    ctx.fillStyle = pal[1]; ctx.fillRect(cx - 6, by - h, 12, h);
    ctx.fillStyle = pal[2]; ctx.fillRect(cx - 6, by - h, 5, h);
    ctx.fillStyle = pal[3]; ctx.fillRect(cx - 5, by - h, 2, h);
    ctx.fillStyle = pal[0]; ctx.fillRect(cx + 4, by - h, 2, h);
    for (let y = by - h + 4; y < by; y += 6) { ctx.fillStyle = pal[0]; ctx.fillRect(cx - 6, y, 12, 1); }
    // base + capital
    ctx.fillStyle = pal[2]; ctx.fillRect(cx - 8, by - 4, 16, 4); ctx.fillStyle = pal[0]; ctx.fillRect(cx + 4, by - 4, 4, 4);
    if (kind !== 'broken') { ctx.fillStyle = pal[2]; ctx.fillRect(cx - 8, by - h - 4, 16, 4); ctx.fillStyle = pal[3]; ctx.fillRect(cx - 8, by - h - 4, 16, 1); }
    else { for (let k = 0; k < 4; k++) { ctx.clearRect(cx - 6 + rng.int(0, 10), by - h, rng.int(1, 3), rng.int(1, 4)); } }
    // moss & vines
    const mp = PAL.teal;
    for (let k = 0; k < 18; k++) { const x = cx - 6 + rng.int(0, 11), y = by - h + rng.int(0, h - 1); ctx.fillStyle = rng.chance(0.5) ? mp[2] : mp[3]; ctx.fillRect(x, y, 1, rng.int(1, 3)); }
    // glowing rune
    if (v % 2 === 0) { ctx.fillStyle = '#62e0ff'; ctx.fillRect(cx - 2, by - Math.floor(h / 2), 3, 1); ctx.fillRect(cx - 1, by - Math.floor(h / 2) - 2, 1, 5); }
    return finish(c, cx, by - 2);
  }
  function caveEntranceSprite() {
    const rng = new U.RNG('cave');
    const c = Px.canvas(96, 70), ctx = c.ctx;
    const pal = ['#2a2438', '#443c58', '#5e5678', '#7c7498', '#9a94b6'];
    // mound of rocks
    for (let k = 0; k < 14; k++) {
      const x = 48 + rng.range(-38, 38), y = 44 + rng.range(-18, 14);
      const r = rng.range(10, 18);
      Px.ellipse(ctx, x, y, r, r * 0.8, pal[1]);
    }
    for (let k = 0; k < 14; k++) {
      const x = 48 + rng.range(-34, 34), y = 40 + rng.range(-18, 10);
      Px.ellipse(ctx, x - 2, y - 2, rng.range(6, 12), rng.range(5, 9), pal[2]);
    }
    for (let k = 0; k < 10; k++) { Px.ellipse(ctx, 48 + rng.range(-30, 30) - 3, 30 + rng.range(-12, 8), rng.range(3, 6), rng.range(2, 4), pal[3]); }
    // dark opening
    Px.ellipse(ctx, 48, 58, 16, 18, '#07040c');
    ctx.clearRect(28, 62, 40, 8);
    Px.ellipse(ctx, 48, 60, 12, 14, '#000000');
    // drip edge
    ctx.fillStyle = pal[2]; for (let k = 0; k < 6; k++) ctx.fillRect(38 + k * 4, 41 + (k % 2) * 2, 2, 3);
    // vines
    const mp = PAL.teal;
    for (let k = 0; k < 8; k++) { const x = 20 + rng.int(0, 56); const len = rng.int(4, 14); for (let y = 0; y < len; y++) { ctx.fillStyle = y % 3 ? mp[2] : mp[3]; ctx.fillRect(x + (y % 4 === 0 ? 1 : 0), 22 + rng.int(0, 10) + y, 1, 1); } }
    // skulls of warning
    ctx.fillStyle = '#f0e8d4'; ctx.fillRect(27, 52, 4, 3); ctx.fillRect(66, 50, 4, 3);
    ctx.fillStyle = '#1a0e10'; ctx.fillRect(27, 53, 1, 1); ctx.fillRect(29, 53, 1, 1); ctx.fillRect(66, 51, 1, 1); ctx.fillRect(68, 51, 1, 1);
    return finish(c, 48, 62);
  }
  function chestSprite(open, kind) {
    const c = Px.canvas(22, 20), ctx = c.ctx;
    const gold = kind === 'gold';
    const wood = gold ? ['#5a2a6a', '#8a3a9a', '#b45ac4'] : ['#4a2a14', '#7a4a24', '#a46a3a'];
    const trim = gold ? ['#c48a1a', '#ffd34a'] : ['#8a8aa0', '#c8c8e0'];
    ctx.fillStyle = wood[1]; ctx.fillRect(2, 9, 18, 9);
    ctx.fillStyle = wood[2]; ctx.fillRect(2, 9, 18, 2);
    ctx.fillStyle = wood[0]; ctx.fillRect(2, 17, 18, 1); ctx.fillRect(18, 9, 2, 9);
    ctx.fillStyle = trim[0]; ctx.fillRect(2, 12, 18, 1); ctx.fillRect(5, 9, 1, 9); ctx.fillRect(16, 9, 1, 9);
    if (!open) {
      ctx.fillStyle = wood[1]; ctx.fillRect(2, 4, 18, 6); ctx.fillRect(3, 3, 16, 1);
      ctx.fillStyle = wood[2]; ctx.fillRect(3, 4, 16, 2);
      ctx.fillStyle = trim[0]; ctx.fillRect(5, 3, 1, 7); ctx.fillRect(16, 3, 1, 7);
      ctx.fillStyle = trim[1]; ctx.fillRect(10, 8, 2, 3); ctx.fillStyle = '#1a0e10'; ctx.fillRect(10, 10, 2, 1);
    } else {
      ctx.fillStyle = '#1a0e10'; ctx.fillRect(3, 8, 16, 2);
      ctx.fillStyle = wood[1]; ctx.fillRect(2, 1, 18, 7);
      ctx.fillStyle = wood[0]; ctx.fillRect(2, 6, 18, 2);
      ctx.fillStyle = trim[0]; ctx.fillRect(5, 1, 1, 7); ctx.fillRect(16, 1, 1, 7);
      ctx.fillStyle = '#ffe066'; ctx.fillRect(6, 8, 10, 1);
    }
    return finish(c, 11, 17);
  }
  function cropSprite(kind, v) {
    const rng = new U.RNG('crop' + kind + v);
    const c = Px.canvas(16, 16), ctx = c.ctx;
    if (kind === 'cabbage') {
      Px.ellipse(ctx, 8, 11, 5, 3.5, '#3a8a3a'); Px.ellipse(ctx, 7.5, 10, 3.5, 2.5, '#6ac45a'); Px.ellipse(ctx, 7, 9.5, 2, 1.4, '#a6e68a');
      ctx.fillStyle = '#2a6a2a'; ctx.fillRect(3, 12, 2, 1); ctx.fillRect(11, 12, 2, 1);
    } else if (kind === 'wheat') {
      for (let k = 0; k < 5; k++) { const x = 3 + k * 2 + rng.int(0, 1); const h = rng.int(8, 12); ctx.fillStyle = '#b8922e'; ctx.fillRect(x, 15 - h, 1, h); ctx.fillStyle = '#f4d86a'; ctx.fillRect(x, 15 - h - 2, 1, 4); ctx.fillStyle = '#ffe8a0'; ctx.fillRect(x, 15 - h - 2, 1, 1); }
    } else if (kind === 'pumpkin') {
      Px.ellipse(ctx, 8, 11, 5, 3.5, '#c4561a'); Px.ellipse(ctx, 7, 10, 3, 2, '#f08a3a'); ctx.fillStyle = '#9a3a10'; ctx.fillRect(8, 8, 1, 6); ctx.fillStyle = '#3a6a2a'; ctx.fillRect(8, 6, 1, 2);
    }
    return finish(c, 8, 13);
  }
  function laundrySprite() {
    const c = Px.canvas(52, 36), ctx = c.ctx;
    const ox = 26, oy = 18;
    const P = (x, y, z) => [ox + (x - y) * 16, oy + (x + y) * 8 - z];
    for (const x of [-1.2, 1.2]) { const p = P(x, 0, 0); ctx.fillStyle = '#5a3a20'; ctx.fillRect(Math.round(p[0]), Math.round(p[1]) - 22, 2, 22); }
    const a = P(-1.2, 0, 21), b = P(1.2, 0, 21);
    Px.line(ctx, a[0], a[1], b[0], b[1], '#e0d8c8');
    return finish(c, ox, oy);
  }
  function bannerSprite(v) {
    const c = Px.canvas(8, 44), ctx = c.ctx;
    ctx.fillStyle = '#3a3850'; ctx.fillRect(3, 2, 2, 41);
    ctx.fillStyle = '#ffd34a'; ctx.fillRect(3, 0, 2, 2);
    return finish(c, 4, 42);
  }
  function statueSprite() {
    const c = Px.canvas(30, 56), ctx = c.ctx;
    const pal = ['#4a4a62', '#6e6e8a', '#9494b0', '#bcbcd4'];
    // pedestal
    Px.isoBox(ctx, 15 - 0, 38, 0.7, 0.7, 10, { top: pal[3], left: pal[2], right: pal[1] });
    // figure: knight with raised sword
    ctx.fillStyle = pal[1]; ctx.fillRect(11, 18, 8, 20);
    ctx.fillStyle = pal[2]; ctx.fillRect(11, 18, 4, 20);
    Px.ellipse(ctx, 15, 14, 4, 4, pal[2]); ctx.fillStyle = pal[3]; ctx.fillRect(13, 11, 2, 3);
    ctx.fillStyle = pal[2]; ctx.fillRect(19, 6, 2, 16); ctx.fillRect(17, 20, 6, 2);
    ctx.fillStyle = pal[3]; ctx.fillRect(19, 6, 1, 14); ctx.fillRect(19, 3, 1, 3);
    ctx.fillStyle = pal[1]; ctx.fillRect(8, 22, 3, 12);
    // moss
    ctx.fillStyle = '#4f9660'; ctx.fillRect(12, 36, 3, 2); ctx.fillRect(17, 30, 2, 1); ctx.fillRect(10, 44, 4, 1);
    return finish(c, 15, 47);
  }
  function brazierSprite(cold) {
    const c = Px.canvas(36, 36), ctx = c.ctx;
    const pal = ['#3a3448', '#5a5470', '#7e7898', '#a8a2c0'];
    // stepped stone dais
    Px.isoBox(ctx, 18, 14, 1.0, 1.0, 6, { top: pal[2], left: pal[1], right: pal[0] });
    Px.isoBox(ctx, 18, 14 - 6 + 5, 0.6, 0.6, 10, { top: pal[3], left: pal[2], right: pal[1] });
    // bowl
    Px.ellipse(ctx, 18, 12, 9, 3.5, '#8a6a2a'); Px.ellipse(ctx, 18, 11, 7.5, 2.4, '#2a1a0a');
    if (cold) { Px.ellipse(ctx, 18, 10.5, 6, 1.8, '#5a5660'); for (let k = 0; k < 6; k++) { ctx.fillStyle = k % 2 ? '#8a8690' : '#3a3640'; ctx.fillRect(13 + k * 2, 10 + (k % 3) - 1, 2, 1); } }
    ctx.fillStyle = '#c4a040'; ctx.fillRect(9, 12, 18, 1);
    ctx.fillStyle = '#ffd34a'; ctx.fillRect(11, 13, 3, 1);
    return finish(c, 18, 30);
  }
  function forgeSprite() {
    const c = Px.canvas(40, 50), ctx = c.ctx;
    const ox = 20, oy = 18;
    const P = (x, y, z) => [ox + (x - y) * 16, oy + (x + y) * 8 - z];
    const pal = ['#2e2a3e', '#4a4460', '#6a6488', '#8a84a8'];
    Px.fillPoly(ctx, [P(-0.6, 0.6, 18), P(0.6, 0.6, 18), P(0.6, 0.6, 0), P(-0.6, 0.6, 0)], pal[2]);
    Px.fillPoly(ctx, [P(0.6, -0.6, 18), P(0.6, 0.6, 18), P(0.6, 0.6, 0), P(0.6, -0.6, 0)], pal[1]);
    Px.fillPoly(ctx, [P(-0.6, -0.6, 18), P(0.6, -0.6, 18), P(0.6, 0.6, 18), P(-0.6, 0.6, 18)], pal[3]);
    // bricks
    for (let z = 3; z < 18; z += 4) { const a = P(-0.6, 0.6, z), b = P(0.6, 0.6, z); Px.line(ctx, a[0], a[1], b[0], b[1], pal[1]); const d = P(0.6, -0.6, z), e = P(0.6, 0.6, z); Px.line(ctx, d[0], d[1], e[0], e[1], pal[0]); }
    // glowing mouth on +y face
    Px.fillPoly(ctx, [P(-0.3, 0.6, 12), P(0.3, 0.6, 12), P(0.3, 0.6, 3), P(-0.3, 0.6, 3)], '#ff7a1a');
    Px.fillPoly(ctx, [P(-0.2, 0.6, 10), P(0.2, 0.6, 10), P(0.2, 0.6, 4), P(-0.2, 0.6, 4)], '#ffe066');
    // coals on top
    const t = P(0, 0, 18); Px.ellipse(ctx, t[0], t[1], 8, 3.5, '#1a0e10'); for (let k = 0; k < 6; k++) { ctx.fillStyle = k % 2 ? '#ff5a1a' : '#ffb02a'; ctx.fillRect(Math.round(t[0]) - 6 + k * 2, Math.round(t[1]) - 1 + (k % 3) - 1, 2, 1); }
    // chimney
    Px.isoBox(ctx, ...P(0.15, -0.55, 18), 0.4, 0.4, 22, { top: '#1a0e10', left: pal[2], right: pal[1] });
    return finish(c, ox, oy);
  }
  function cauldronSprite() {
    const c = Px.canvas(20, 18), ctx = c.ctx;
    ctx.fillStyle = '#2a2838'; ctx.fillRect(4, 14, 2, 3); ctx.fillRect(14, 14, 2, 3);
    Px.ellipse(ctx, 10, 10, 8, 6, '#2a2838'); Px.ellipse(ctx, 9, 9, 6, 4.5, '#3e3c54');
    Px.ellipse(ctx, 10, 6, 8, 2.6, '#4a4860'); Px.ellipse(ctx, 10, 6, 6.5, 1.8, '#7ab83a'); ctx.fillStyle = '#c4f07a'; ctx.fillRect(7, 5, 3, 1);
    ctx.fillStyle = '#ff7a1a'; ctx.fillRect(6, 17, 8, 1); ctx.fillStyle = '#ffd34a'; ctx.fillRect(8, 17, 3, 1);
    return finish(c, 10, 16);
  }
  // ----------------------------------------------------- ashen road
  function spireSprite(v, broken) {
    const rng = new U.RNG('spire' + v);
    const c = Px.canvas(30, 58), ctx = c.ctx;
    const pal = ['#0a0612', '#1c1028', '#2e1a44', '#4a2a6a'];
    const glow = ['#c43ac4', '#ff6ae0', '#ffd0f8'];
    if (broken) {
      for (let k = 0; k < 4; k++) { const bx = 9 + k * 4, h = rng.int(5, 12); Px.fillPoly(ctx, [[bx - 3, 55], [bx, 55 - h], [bx + 3, 55]], pal[1 + (k % 2)]); }
      ctx.fillStyle = '#5a2a5a'; ctx.fillRect(12, 50, 5, 1);
      return finish(c, 15, 55);
    }
    // main spike + side shards
    Px.fillPoly(ctx, [[8, 55], [13, 8], [15, 2], [17, 8], [22, 55]], pal[1]);
    Px.fillPoly(ctx, [[10, 55], [14, 6], [15, 2], [15, 55]], pal[2]);
    Px.fillPoly(ctx, [[3, 55], [6, 30], [10, 55]], pal[2]); Px.fillPoly(ctx, [[20, 55], [25, 34], [27, 55]], pal[1]);
    // glowing veins
    let x = 15, y = 50;
    for (let k = 0; k < 40; k++) { ctx.fillStyle = glow[k % 7 === 0 ? 2 : k % 3 === 0 ? 1 : 0]; ctx.fillRect(Math.round(x), Math.round(y), 1, 1); y -= 1.1; x += rng.range(-0.6, 0.6); x = U.clamp(x, 12, 18); }
    for (let k = 0; k < 10; k++) { ctx.fillStyle = glow[1]; ctx.fillRect(rng.int(5, 25), rng.int(30, 54), 1, 1); }
    ctx.fillStyle = '#3a1a3a'; ctx.fillRect(2, 55, 26, 2);
    return finish(c, 15, 55);
  }
  function ventSprite() {
    const c = Px.canvas(26, 14), ctx = c.ctx;
    for (let k = 0; k < 10; k++) { const a = (k / 10) * U.TAU; const x = 13 + Math.cos(a) * 10, y = 7 + Math.sin(a) * 5; ctx.fillStyle = k % 2 ? '#2a2030' : '#3e3044'; ctx.fillRect(Math.round(x) - 2, Math.round(y) - 2, 4, 3); }
    Px.ellipse(ctx, 13, 7, 6, 3, '#ff6a1a'); Px.ellipse(ctx, 13, 7, 4, 2, '#ffc04a'); Px.ellipse(ctx, 13, 7, 1.8, 1, '#fff4c0');
    return finish(c, 13, 8);
  }
  function burnedCartSprite() {
    const base = cartSprite();
    const c = Px.canvas(base.canvas.width, base.canvas.height);
    c.ctx.drawImage(base.canvas, 0, 0);
    c.ctx.globalCompositeOperation = 'source-atop';
    c.ctx.fillStyle = 'rgba(20,12,16,0.72)'; c.ctx.fillRect(0, 0, c.width, c.height);
    c.ctx.globalCompositeOperation = 'source-over';
    const rng = new U.RNG('bcart');
    for (let k = 0; k < 10; k++) { c.ctx.fillStyle = rng.chance(0.5) ? '#ff7a2a' : '#ffc04a'; c.ctx.fillRect(rng.int(8, c.width - 8), rng.int(6, c.height - 8), 1, 1); }
    return { canvas: c, ax: base.ax, ay: base.ay };
  }
  // The Ashen Gate: two towers and a sealed rune door. Footprint 10 (x) by 3 (y), door on the +y face.
  function ashGateSprite(open, theme) {
    const W = 10, D = 3, H = 64;
    const keep = theme === 'keep';
    const RUNE = keep ? '#b8c8ff' : '#ff6ae0', RUNEL = keep ? '#ffffff' : '#ffd0f8', GLOW = keep ? '#6a7ad0' : '#c43ac4', GLOWD = keep ? '#3a4470' : '#6a2a6a';
    const cw = (W + D) * 16 + 40, chh = (W + D) * 8 + H + 70;
    const c = Px.canvas(cw, chh), ctx = c.ctx;
    const ox = D * 16 + 20, oy = H + 56;
    const P = (x, y, z) => [ox + (x - y) * 16, oy + (x + y) * 8 - z];
    const st = keep ? ['#22242e', '#363a48', '#4c5266', '#646c84', '#8088a2'] : ['#1a1424', '#2c2238', '#3e3250', '#54466a', '#6e5e88'];
    const box = (x0, y0, w, d, z0, z1, cols) => {
      Px.fillPoly(ctx, [P(x0, y0 + d, z1), P(x0 + w, y0 + d, z1), P(x0 + w, y0 + d, z0), P(x0, y0 + d, z0)], cols[0]);
      Px.fillPoly(ctx, [P(x0 + w, y0, z1), P(x0 + w, y0 + d, z1), P(x0 + w, y0 + d, z0), P(x0 + w, y0, z0)], cols[1]);
      Px.fillPoly(ctx, [P(x0, y0, z1), P(x0 + w, y0, z1), P(x0 + w, y0 + d, z1), P(x0, y0 + d, z1)], cols[2]);
      for (let z = z0 + 6; z < z1; z += 7) { const a = P(x0, y0 + d, z), b = P(x0 + w, y0 + d, z); Px.line(ctx, a[0], a[1], b[0], b[1], st[0]); const e = P(x0 + w, y0, z), f = P(x0 + w, y0 + d, z); Px.line(ctx, e[0], e[1], f[0], f[1], st[0]); }
    };
    // curtain wall + door
    box(2.2, 0.6, 5.6, 1.8, 0, H - 14, [st[3], st[1], st[4]]);
    // crenellations
    for (let x = 2.4; x < 7.8; x += 0.8) box(x, 0.6, 0.45, 1.8, H - 14, H - 8, [st[3], st[1], st[4]]);
    // the sealed door (arched) on +y face
    const door = [P(3.6, 2.4, 0), P(6.4, 2.4, 0), P(6.4, 2.4, 26), P(5.7, 2.4, 34), P(5, 2.4, 36), P(4.3, 2.4, 34), P(3.6, 2.4, 26)];
    Px.fillPoly(ctx, door, '#0a0610');
    const door2 = [P(3.85, 2.4, 0), P(6.15, 2.4, 0), P(6.15, 2.4, 25), P(5.55, 2.4, 32), P(5, 2.4, 33.5), P(4.45, 2.4, 32), P(3.85, 2.4, 25)];
    if (open) {
      // the doors swung inward: a dark passage with grey mist pooling at the threshold
      Px.fillPoly(ctx, door2, '#05040a');
      for (let k = 0; k < 4; k++) { const a = P(3.9, 2.4 - k * 0.18, 1 + k), b = P(6.1, 2.4 - k * 0.18, 1 + k); Px.line(ctx, a[0], a[1], b[0], b[1], ['#3a3848', '#2a2836', '#1c1a26', '#141220'][k]); }
      const mist = P(5, 2.45, 3); ctx.globalAlpha = 0.55; Px.ellipse(ctx, mist[0], mist[1], 18, 4, '#8a8698'); ctx.globalAlpha = 0.35; Px.ellipse(ctx, mist[0] - 4, mist[1] - 3, 10, 3, '#b8b4c4'); ctx.globalAlpha = 1;
      for (const x of [3.9, 6.1]) { const q = P(x, 2.3, 0), q2 = P(x, 2.0, 24); Px.fillPoly(ctx, [q, P(x, 2.0, 0), q2, P(x, 2.3, 24)], keep ? '#2a2c38' : '#2a1a34'); }
    } else {
      Px.fillPoly(ctx, door2, keep ? '#2a2c3a' : '#2a1a34');
      // glowing seal runes
      const rune = (x, z, s2) => { const p = P(x, 2.4, z); ctx.fillStyle = RUNE; ctx.fillRect(Math.round(p[0]) - s2, Math.round(p[1]), s2 * 2 + 1, 1); ctx.fillRect(Math.round(p[0]), Math.round(p[1]) - s2, 1, s2 * 2 + 1); ctx.fillStyle = RUNEL; ctx.fillRect(Math.round(p[0]), Math.round(p[1]), 1, 1); };
      rune(5, 18, 4); rune(4.4, 8, 2); rune(5.6, 8, 2); rune(4.4, 27, 1); rune(5.6, 27, 1);
      const a1 = P(5, 2.4, 0), a2 = P(5, 2.4, 30); Px.line(ctx, a1[0], a1[1], a2[0], a2[1], GLOW);
    }
    // towers
    for (const tx of [0, 7.8]) {
      box(tx, 0, 2.2, 3, 0, H, [st[2], st[1], st[3]]);
      for (let k = 0; k < 3; k++) box(tx + k * 0.75, 0, 0.5, 3, H, H + 8, [st[2], st[1], st[3]]);
      const w1 = P(tx + 1.1, 3, H - 20); ctx.fillStyle = '#0a0610'; ctx.fillRect(Math.round(w1[0]) - 2, Math.round(w1[1]) - 6, 4, 8); ctx.fillStyle = open ? '#3a3848' : RUNE; ctx.fillRect(Math.round(w1[0]) - 1, Math.round(w1[1]) - 4, 2, 3);
      // braziers on top
      const b = P(tx + 1.1, 1.5, H + 8); ctx.fillStyle = '#2a2030'; ctx.fillRect(Math.round(b[0]) - 4, Math.round(b[1]) - 2, 8, 3);
    }
    // chains + skulls
    for (const x of [2.6, 7.4]) { const q = P(x, 2.4, H - 20); for (let k = 0; k < 8; k++) { ctx.fillStyle = k % 2 ? '#5a5470' : '#3a3450'; ctx.fillRect(Math.round(q[0]), Math.round(q[1]) + k * 2, 1, 2); } }
    // cracks with hollow glow
    const rng = new U.RNG('gate');
    for (let k = 0; k < 14; k++) { const x = rng.range(0.3, 9.7), z = rng.range(4, H - 6); const p = P(x, x < 2.2 || x > 7.8 ? 3 : 2.4, z); ctx.fillStyle = open ? (rng.chance(0.5) ? '#3a3448' : '#2a2436') : rng.chance(0.5) ? GLOW : GLOWD; ctx.fillRect(Math.round(p[0]), Math.round(p[1]), 1, rng.int(2, 5)); }
    if (keep) for (const x of [0.6, 9.4]) { const t = P(x, 3, H - 6); for (let k = 0; k < 6; k++) { ctx.fillStyle = k === 0 ? '#2a2c3a' : '#4a4a5a'; ctx.fillRect(Math.round(t[0]) - 3 + k, Math.round(t[1]) + Math.floor(k / 2), 1, 22 - Math.abs(k - 2.5) * 2); } }
    const an = P(W / 2, D / 2, 0);
    return { canvas: c, ax: an[0], ay: an[1] };
  }

  // ----------------------------------------------------- coppergulch (desert canyon)
  const CACTUS = ['#1a3e26', '#2a5e32', '#3e7e3e', '#64a650', '#a6d872'];
  function cactusSprite(kind, v) {
    const rng = new U.RNG('cactus' + kind + v);
    const pal = CACTUS;
    if (kind === 'small') {
      const c = Px.canvas(16, 17), ctx = c.ctx;
      Px.ellipse(ctx, 8, 10, 5, 6, pal[1]); Px.ellipse(ctx, 7, 9, 3.6, 4.6, pal[2]);
      ctx.fillStyle = pal[3]; ctx.fillRect(5, 6, 1, 5);
      ctx.fillStyle = pal[0]; ctx.fillRect(9, 5, 1, 10); ctx.fillRect(11, 7, 1, 7);
      for (let k = 0; k < 8; k++) { ctx.fillStyle = '#f4ecd8'; ctx.fillRect(rng.int(4, 12), rng.int(5, 14), 1, 1); }
      if (v % 2 === 0) { ctx.fillStyle = '#ff5a8a'; ctx.fillRect(6, 3, 4, 2); ctx.fillStyle = '#ffd0e0'; ctx.fillRect(7, 3, 2, 1); ctx.fillStyle = '#ffe066'; ctx.fillRect(7, 4, 2, 1); }
      else { ctx.fillStyle = '#ffe066'; ctx.fillRect(7, 3, 2, 2); ctx.fillStyle = '#ff9a2a'; ctx.fillRect(8, 4, 1, 1); }
      return finish(c, 8, 15);
    }
    const W = 28, Hh = 46;
    const c = Px.canvas(W, Hh), ctx = c.ctx;
    const cx = 14, base = Hh - 2;
    const column = (x, y0, y1, w) => {
      ctx.fillStyle = pal[1]; ctx.fillRect(x, y0 + 1, w, y1 - y0 - 1); ctx.fillRect(x + 1, y0, w - 2, 1);
      ctx.fillStyle = pal[2]; ctx.fillRect(x + 1, y0 + 1, w - 3, y1 - y0 - 1);
      ctx.fillStyle = pal[3]; ctx.fillRect(x + 1, y0 + 1, 1, y1 - y0 - 2);
      ctx.fillStyle = pal[0]; ctx.fillRect(x + w - 1, y0 + 1, 1, y1 - y0 - 1);
      for (let rx = x + 3; rx < x + w - 1; rx += 2) { ctx.fillStyle = pal[1]; ctx.fillRect(rx, y0 + 2, 1, y1 - y0 - 3); }
    };
    const h = 30 + rng.int(0, 8);
    const armL = base - rng.int(13, 18), armR = base - rng.int(17, 23);
    ctx.fillStyle = pal[1]; ctx.fillRect(cx - 8, armL, 6, 4); ctx.fillStyle = pal[2]; ctx.fillRect(cx - 7, armL + 1, 5, 2);
    column(cx - 10, armL - rng.int(7, 11), armL + 4, 5);
    if (v !== 1) { ctx.fillStyle = pal[1]; ctx.fillRect(cx + 3, armR, 6, 4); ctx.fillStyle = pal[2]; ctx.fillRect(cx + 4, armR + 1, 4, 2); column(cx + 6, armR - rng.int(6, 10), armR + 4, 5); }
    column(cx - 3, base - h, base, 7);
    for (let k = 0; k < 30; k++) { const x = rng.int(2, W - 3), y = rng.int(2, base - 2); if (ctx.getImageData(x, y, 1, 1).data[3] === 0) continue; ctx.fillStyle = '#f4ecd8'; ctx.fillRect(x, y, 1, 1); }
    if (v === 2) { const ty = base - h; ctx.fillStyle = '#ff5a8a'; ctx.fillRect(cx - 2, ty - 2, 4, 2); ctx.fillStyle = '#ffd0e0'; ctx.fillRect(cx - 1, ty - 2, 2, 1); ctx.fillStyle = '#ffe066'; ctx.fillRect(cx - 1, ty - 1, 2, 1); }
    return finish(c, cx, base);
  }
  function minecartSprite(full) {
    const c = Px.canvas(36, 30), ctx = c.ctx;
    const ox = 18, oy = 12;
    const P = (x, y, z) => [ox + (x - y) * 16, oy + (x + y) * 8 - z];
    const w = 0.42, d = 0.28;
    for (const x of [-0.26, 0.26]) { const p = P(x, d, 3); Px.ellipse(ctx, p[0], p[1], 2.6, 2.6, '#2a2838'); ctx.fillStyle = '#7a7898'; ctx.fillRect(Math.round(p[0]), Math.round(p[1]), 1, 1); }
    Px.fillPoly(ctx, [P(-w, d, 13), P(w, d, 13), P(w * 0.86, d, 4), P(-w * 0.86, d, 4)], '#7a4e34');
    Px.fillPoly(ctx, [P(w, -d, 13), P(w, d, 13), P(w * 0.86, d, 4), P(w * 0.86, -d, 4)], '#54321e');
    Px.fillPoly(ctx, [P(-w, -d, 13), P(w, -d, 13), P(w, d, 13), P(-w, d, 13)], '#24160e');
    Px.line(ctx, ...P(-w, d, 12), ...P(w, d, 12), '#9a9ab0'); Px.line(ctx, ...P(-w * 0.9, d, 6), ...P(w * 0.9, d, 6), '#5a5a70');
    Px.line(ctx, ...P(w, -d, 12), ...P(w, d, 12), '#7a7a90');
    if (full) {
      const t = P(0, 0, 14);
      const rng = new U.RNG('cart');
      for (let k = 0; k < 9; k++) { const x = t[0] + rng.range(-7, 7), y = t[1] + rng.range(-2, 1); Px.ellipse(ctx, x, y, 2.2, 1.6, rng.chance(0.4) ? '#d4a020' : '#a8582a'); ctx.fillStyle = rng.chance(0.5) ? '#fff0a0' : '#e89a5a'; ctx.fillRect(Math.round(x) - 1, Math.round(y) - 1, 1, 1); }
    }
    return finish(c, ox, oy);
  }
  function waterTowerSprite() {
    const c = Px.canvas(46, 82), ctx = c.ctx;
    const cx = 23, base = 78, tb = base - 42, tt = tb - 22;
    const wood = ['#3e2414', '#5e3a20', '#86552e', '#a46c3c', '#c08850'];
    // back legs, braces, front legs
    ctx.fillStyle = wood[0]; ctx.fillRect(cx - 9, tb, 2, base - tb - 6); ctx.fillRect(cx + 7, tb, 2, base - tb - 6);
    Px.line(ctx, cx - 14, base - 4, cx + 13, tb + 4, wood[1]); Px.line(ctx, cx + 13, base - 4, cx - 14, tb + 4, wood[1]);
    Px.line(ctx, cx - 14, tb + 20, cx + 13, tb + 20, wood[1]);
    ctx.fillStyle = wood[2]; ctx.fillRect(cx - 15, tb, 3, base - tb); ctx.fillRect(cx + 12, tb, 3, base - tb);
    ctx.fillStyle = wood[3]; ctx.fillRect(cx - 15, tb, 1, base - tb); ctx.fillRect(cx + 12, tb, 1, base - tb);
    // ladder
    for (let y = tb + 4; y < base; y += 4) { ctx.fillStyle = wood[1]; ctx.fillRect(cx + 2, y, 5, 1); }
    ctx.fillStyle = wood[2]; ctx.fillRect(cx + 2, tb, 1, base - tb); ctx.fillRect(cx + 7, tb, 1, base - tb);
    // platform
    Px.ellipse(ctx, cx, tb + 1, 19, 6, wood[1]); Px.ellipse(ctx, cx, tb, 19, 5.5, wood[3]);
    // tank
    ctx.fillStyle = wood[2]; ctx.fillRect(cx - 15, tt, 30, tb - tt);
    for (let x = cx - 15; x < cx + 15; x += 3) { ctx.fillStyle = x < cx - 4 ? wood[3] : x > cx + 6 ? wood[1] : wood[2]; ctx.fillRect(x, tt, 2, tb - tt); ctx.fillStyle = wood[0]; ctx.fillRect(x + 2, tt, 1, tb - tt); }
    Px.ellipse(ctx, cx, tb - 1, 15, 4.5, wood[1]);
    ctx.fillStyle = wood[2]; ctx.fillRect(cx - 15, tt, 30, tb - tt - 3);
    for (let x = cx - 15; x < cx + 15; x += 3) { ctx.fillStyle = x < cx - 4 ? wood[3] : x > cx + 6 ? wood[1] : wood[2]; ctx.fillRect(x, tt, 2, tb - tt - 3); ctx.fillStyle = wood[0]; ctx.fillRect(x + 2, tt, 1, tb - tt - 3); }
    for (const y of [tt + 4, tb - 8]) { ctx.fillStyle = '#3a3a4a'; ctx.fillRect(cx - 15, y, 30, 2); ctx.fillStyle = '#7a7a90'; ctx.fillRect(cx - 14, y, 8, 1); }
    // conical roof
    Px.fillPoly(ctx, [[cx - 18, tt + 1], [cx, tt - 14], [cx + 18, tt + 1], [cx, tt + 5]], '#7a2a1a');
    Px.fillPoly(ctx, [[cx - 18, tt + 1], [cx, tt - 14], [cx, tt + 5]], '#a8422a');
    ctx.fillStyle = '#5a1a10'; ctx.fillRect(cx - 18, tt + 1, 36, 1);
    ctx.fillStyle = '#ffd34a'; ctx.fillRect(cx, tt - 18, 1, 4);
    // painted letters
    Px.text(ctx, 'CG', cx - 3, tt + 9, '#f4ecd8');
    // drip
    ctx.fillStyle = '#4ab0e6'; ctx.fillRect(cx - 10, tb + 1, 1, 2);
    return finish(c, cx, base - 2);
  }
  function torchSprite() {
    const c = Px.canvas(10, 34), ctx = c.ctx;
    ctx.fillStyle = '#4a2e18'; ctx.fillRect(4, 8, 2, 25); ctx.fillStyle = '#6a4424'; ctx.fillRect(4, 8, 1, 25);
    ctx.fillStyle = '#3a3448'; ctx.fillRect(2, 5, 6, 4); ctx.fillStyle = '#5a5470'; ctx.fillRect(2, 5, 6, 1);
    ctx.fillStyle = '#2a1a10'; ctx.fillRect(3, 4, 4, 1);
    ctx.fillStyle = '#3a3448'; ctx.fillRect(3, 30, 4, 3);
    return finish(c, 5, 32);
  }
  function cowSkullSprite() {
    const c = Px.canvas(18, 10), ctx = c.ctx;
    ctx.fillStyle = '#e8dcc0'; ctx.fillRect(6, 3, 6, 5); ctx.fillRect(7, 8, 4, 1);
    ctx.fillStyle = '#fffbe8'; ctx.fillRect(6, 3, 3, 2);
    ctx.fillStyle = '#e8dcc0'; ctx.fillRect(2, 2, 4, 2); ctx.fillRect(12, 2, 4, 2); ctx.fillRect(1, 0, 2, 2); ctx.fillRect(15, 0, 2, 2);
    ctx.fillStyle = '#2a1a14'; ctx.fillRect(7, 4, 1, 2); ctx.fillRect(10, 4, 1, 2); ctx.fillRect(8, 7, 2, 1);
    return finish(c, 9, 8);
  }
  function weaponRackSprite() {
    const c = Px.canvas(36, 34), ctx = c.ctx;
    const wood = ['#3e2414', '#6a4424', '#8f5e34'];
    ctx.fillStyle = wood[1]; ctx.fillRect(4, 10, 2, 22); ctx.fillRect(30, 10, 2, 22);
    ctx.fillStyle = wood[2]; ctx.fillRect(3, 12, 30, 2); ctx.fillRect(3, 26, 30, 2);
    ctx.fillStyle = wood[0]; ctx.fillRect(3, 14, 30, 1); ctx.fillRect(3, 28, 30, 1);
    const ws = [
      { kind: 'weapon', type: 'spear', palette: { blade: '#c8c8d8', bladeDark: '#6a6a7a', bladeLight: '#ffffff', hilt: '#8a5a2a', grip: '#6a4a2a' } },
      { kind: 'weapon', type: 'sword', palette: { blade: '#c8c8d8', bladeDark: '#6a6a7a', bladeLight: '#ffffff', hilt: '#c49a2a', grip: '#6a2a1a' } },
      { kind: 'weapon', type: 'axe', palette: { blade: '#a8a8b8', bladeDark: '#5a5a6a', bladeLight: '#e8e8f8', hilt: '#6a4424', grip: '#4a2e18' } },
      { kind: 'weapon', type: 'trident', palette: { blade: '#d4a020', bladeDark: '#8a6010', bladeLight: '#fff0a0', hilt: '#5a3a20', grip: '#3a2414' } },
    ];
    ws.forEach((spec, k) => {
      const ic = Icons.get(spec);
      ctx.save(); ctx.translate(9 + k * 6, 30); ctx.rotate(-Math.PI / 4); ctx.drawImage(ic, -3, -13); ctx.restore();
    });
    return finish(c, 18, 31);
  }
  // boarded-up mine shaft: timber frame set into the cliff. Footprint 2.4 (x) by 1 (y), opening on +y.
  function mineShaftSprite() {
    const c = Px.canvas(70, 70), ctx = c.ctx;
    const ox = 35, oy = 46;
    const P = (x, y, z) => [ox + (x - y) * 16, oy + (x + y) * 8 - z];
    const rock = ['#4a1c10', '#7a3420', '#a04e2c', '#c8703e'];
    // rock mound around the frame
    Px.fillPoly(ctx, [P(-1.5, 0.5, 0), P(-1.3, 0.3, 26), P(-0.6, 0.1, 40), P(0.4, 0, 44), P(1.3, 0.2, 34), P(1.6, 0.5, 0)], rock[1]);
    Px.fillPoly(ctx, [P(-1.3, 0.5, 0), P(-1.1, 0.4, 24), P(-0.5, 0.3, 36), P(0.2, 0.3, 38), P(0.3, 0.5, 0)], rock[2]);
    Px.fillPoly(ctx, [P(-0.9, 0.45, 20), P(-0.4, 0.4, 32), P(0, 0.4, 33), P(-0.2, 0.45, 18)], rock[3]);
    // dark opening
    Px.fillPoly(ctx, [P(-0.75, 0.52, 0), P(0.75, 0.52, 0), P(0.75, 0.52, 24), P(-0.75, 0.52, 24)], '#120a08');
    // timber frame
    const beam = (x0, z0, x1, z1, col) => { const a = P(x0, 0.55, z0), b = P(x1, 0.55, z1); for (let k = -1; k <= 1; k++) Px.line(ctx, a[0] + k, a[1], b[0] + k, b[1], col); };
    beam(-0.82, 0, -0.82, 26, '#5a3a20'); beam(0.82, 0, 0.82, 26, '#4a2e18');
    const l0 = P(-1.0, 0.55, 26), l1 = P(1.0, 0.55, 26); for (let k = 0; k < 4; k++) Px.line(ctx, l0[0], l0[1] - k, l1[0], l1[1] - k, k === 0 ? '#3a2414' : k === 3 ? '#a06c40' : '#7a5030');
    // planks nailed across + a warning sign
    for (const [z0, z1, col] of [[6, 10, '#8f5e34'], [14, 11, '#7a5030'], [18, 21, '#a06c40']]) { const a = P(-0.85, 0.56, z0), b = P(0.85, 0.56, z1); for (let k = 0; k < 3; k++) Px.line(ctx, a[0], a[1] + k, b[0], b[1] + k, k === 1 ? col : '#4a2e18'); }
    const sg = P(0, 0.57, 15); ctx.fillStyle = '#2a1408'; ctx.fillRect(Math.round(sg[0]) - 6, Math.round(sg[1]) - 4, 12, 7); ctx.fillStyle = '#e8d8b0'; ctx.fillRect(Math.round(sg[0]) - 5, Math.round(sg[1]) - 3, 10, 5);
    ctx.fillStyle = '#c42a2a'; ctx.fillRect(Math.round(sg[0]) - 3, Math.round(sg[1]) - 2, 6, 1); ctx.fillRect(Math.round(sg[0]) - 2, Math.round(sg[1]), 4, 1);
    // lantern hanging from the lintel
    const ln = P(0.7, 0.6, 22); ctx.fillStyle = '#2a2838'; ctx.fillRect(Math.round(ln[0]), Math.round(ln[1]) - 2, 1, 2); ctx.fillRect(Math.round(ln[0]) - 1, Math.round(ln[1]), 3, 4); ctx.fillStyle = '#ffd36a'; ctx.fillRect(Math.round(ln[0]), Math.round(ln[1]) + 1, 1, 2);
    // rubble
    const rng = new U.RNG('shaft');
    for (let k = 0; k < 8; k++) { const p = P(rng.range(-1.2, 1.2), rng.range(0.6, 0.9), 0); Px.ellipse(ctx, p[0], p[1] - 1, rng.range(1.5, 3), 1.5, rock[rng.int(1, 3)]); }
    return finish(c, ox, oy);
  }
  // luminance → gold ramp (statues, trophies)
  function goldify(src, ramp = ['#3a2408', '#7a5010', '#c48a20', '#f0c040', '#fff0a0']) {
    const c = Px.canvas(src.width, src.height), ctx = c.ctx;
    ctx.drawImage(src, 0, 0);
    const img = ctx.getImageData(0, 0, c.width, c.height), d = img.data;
    const R = ramp.map((h) => U.hexToRgb(h));
    for (let k = 0; k < d.length; k += 4) {
      if (!d[k + 3]) continue;
      const l = (d[k] * 0.3 + d[k + 1] * 0.55 + d[k + 2] * 0.15) / 255;
      const col = R[Math.min(R.length - 1, Math.floor(Math.pow(l, 0.8) * R.length * 1.15))];
      d[k] = col[0]; d[k + 1] = col[1]; d[k + 2] = col[2];
    }
    ctx.putImageData(img, 0, 0);
    return c;
  }
  function goldStatueSprite() {
    const c = Px.canvas(40, 66), ctx = c.ctx;
    const st = ['#5a4a3a', '#7e6a54', '#a08a70', '#c4ae90'];
    Px.isoBox(ctx, 20, 48, 0.85, 0.85, 14, { top: st[3], left: st[2], right: st[1] });
    const fig = Sprites.humanoid({ species: 'goblin', skin: '#8aa84a', hair: '#3a2a1a', hairStyle: 'mohawk', top: '#9a9aa8', plate: true, legs: '#6a6a7a', boots: '#4a4a5a', helm: 'horned', helmCol: '#8a8aa0', cape: '#c42a2a' }, 'f', 'atk', 0);
    const g = goldify(fig);
    ctx.drawImage(g, 20 - fig.ax, 36 - fig.ay);
    // raised sword
    const sw = goldify(Icons.get({ kind: 'weapon', type: 'greatsword', palette: { blade: '#e8e8f8', bladeDark: '#8a8a9a', bladeLight: '#ffffff', hilt: '#c49a2a', grip: '#6a2a1a' } }));
    ctx.save(); ctx.translate(25, 18); ctx.rotate(-Math.PI / 4); ctx.drawImage(sw, -3, -13); ctx.restore();
    // plaque
    ctx.fillStyle = '#3a2408'; ctx.fillRect(14, 48, 12, 4); ctx.fillStyle = '#f0c040'; ctx.fillRect(15, 49, 10, 2);
    return finish(c, 20, 56);
  }
  function portcullisSprite(open) {
    const c = Px.canvas(48, 52), ctx = c.ctx;
    const ox = 24, oy = 30;
    const P = (x, y, z) => [ox + (x - y) * 16, oy + (x + y) * 8 - z];
    const lift = open ? 26 : 0;
    // stone posts
    for (const x of [-1.1, 1.1]) Px.isoBox(ctx, ...P(x - 0.18, 0, 0), 0.36, 0.36, 34, { top: '#a08a70', left: '#7e6a54', right: '#5a4a3a' });
    // bars along x, at y = 0
    for (let k = 0; k <= 8; k++) {
      const x = -0.9 + k * 0.225;
      const a = P(x, 0, 30), b = P(x, 0, Math.max(lift, 0));
      Px.line(ctx, a[0], a[1], b[0], b[1], '#2a2838');
      Px.line(ctx, a[0] + 1, a[1], b[0] + 1, b[1], '#5a5870');
      if (!open) { ctx.fillStyle = '#8a88a8'; ctx.fillRect(Math.round(b[0]), Math.round(b[1]) - 1, 1, 2); }
    }
    for (const z of open ? [28] : [26, 14, 4]) { const a = P(-0.95, 0, z), b = P(0.95, 0, z); Px.line(ctx, a[0], a[1], b[0], b[1], '#3a3850'); Px.line(ctx, a[0], a[1] - 1, b[0], b[1] - 1, '#6a6888'); }
    // lintel
    const L = [P(-1.3, -0.2, 38), P(1.3, -0.2, 38), P(1.3, 0.2, 38), P(-1.3, 0.2, 38)];
    Px.fillPoly(ctx, [P(-1.3, 0.2, 38), P(1.3, 0.2, 38), P(1.3, 0.2, 32), P(-1.3, 0.2, 32)], '#7e6a54');
    Px.fillPoly(ctx, L, '#c4ae90');
    const sk = P(0, 0.2, 35); ctx.fillStyle = '#f0e8d4'; ctx.fillRect(Math.round(sk[0]) - 2, Math.round(sk[1]) - 2, 5, 4); ctx.fillStyle = '#1a0e10'; ctx.fillRect(Math.round(sk[0]) - 1, Math.round(sk[1]) - 1, 1, 1); ctx.fillRect(Math.round(sk[0]) + 1, Math.round(sk[1]) - 1, 1, 1);
    return finish(c, ox, oy);
  }
  // The Goblin Coliseum entrance: a squat sandstone hall with an arch and stairs leading underground.
  // Footprint 6 (x) by 3 (y); the arch opens on the +y face.
  function colGateSprite() {
    const W = 6, D = 3, H = 40;
    const cw = (W + D) * 16 + 40, chh = (W + D) * 8 + H + 76;
    const c = Px.canvas(cw, chh), ctx = c.ctx;
    const ox = D * 16 + 20, oy = H + 62;
    const P = (x, y, z) => [ox + (x - y) * 16, oy + (x + y) * 8 - z];
    const st = ['#4a2a18', '#7a4a2a', '#a8703e', '#c8905a', '#e4b47a'];
    const box = (x0, y0, w, d, z0, z1, cols) => {
      Px.fillPoly(ctx, [P(x0, y0 + d, z1), P(x0 + w, y0 + d, z1), P(x0 + w, y0 + d, z0), P(x0, y0 + d, z0)], cols[0]);
      Px.fillPoly(ctx, [P(x0 + w, y0, z1), P(x0 + w, y0 + d, z1), P(x0 + w, y0 + d, z0), P(x0 + w, y0, z0)], cols[1]);
      Px.fillPoly(ctx, [P(x0, y0, z1), P(x0 + w, y0, z1), P(x0 + w, y0 + d, z1), P(x0, y0 + d, z1)], cols[2]);
      for (let z = z0 + 5; z < z1; z += 6) { const a = P(x0, y0 + d, z), b = P(x0 + w, y0 + d, z); Px.line(ctx, a[0], a[1], b[0], b[1], st[1]); const e = P(x0 + w, y0, z), f = P(x0 + w, y0 + d, z); Px.line(ctx, e[0], e[1], f[0], f[1], st[0]); }
    };
    box(0.4, 0, 5.2, 2.6, 0, H - 10, [st[3], st[1], st[4]]);
    for (let x = 0.5; x < 5.5; x += 0.75) box(x, 0.1, 0.4, 2.4, H - 10, H - 5, [st[3], st[1], st[4]]);
    // arch opening + stairs down into the dark
    const arch = [P(1.9, 2.6, 0), P(4.1, 2.6, 0), P(4.1, 2.6, 18), P(3.6, 2.6, 25), P(3, 2.6, 27), P(2.4, 2.6, 25), P(1.9, 2.6, 18)];
    Px.fillPoly(ctx, arch, '#120a10');
    for (let k = 0; k < 4; k++) { const a = P(2.05, 2.6 - k * 0.12, -k * 3 + 1), b = P(3.95, 2.6 - k * 0.12, -k * 3 + 1); Px.line(ctx, a[0], a[1], b[0], b[1], k === 0 ? '#8a5a3a' : k === 1 ? '#5a3a24' : '#2e1c14'); }
    const glow = P(3, 2.6, 6); ctx.globalAlpha = 0.5; Px.ellipse(ctx, glow[0], glow[1], 10, 6, '#ff7a2a'); ctx.globalAlpha = 1;
    // arch trim with keystone skull
    for (let k = 0; k <= 10; k++) { const t = k / 10; const a = Math.PI * (1 - t); const px = 3 + Math.cos(a) * 1.25, pz = 18 + Math.sin(a) * 10; const p = P(px, 2.62, pz); ctx.fillStyle = k % 2 ? st[4] : st[2]; ctx.fillRect(Math.round(p[0]) - 1, Math.round(p[1]) - 1, 3, 3); }
    const ks = P(3, 2.62, 30); ctx.fillStyle = '#f0e8d4'; ctx.fillRect(Math.round(ks[0]) - 3, Math.round(ks[1]) - 3, 7, 5); ctx.fillRect(Math.round(ks[0]) - 2, Math.round(ks[1]) + 2, 5, 2);
    ctx.fillStyle = '#1a0e10'; ctx.fillRect(Math.round(ks[0]) - 2, Math.round(ks[1]) - 2, 2, 2); ctx.fillRect(Math.round(ks[0]) + 1, Math.round(ks[1]) - 2, 2, 2);
    ctx.fillStyle = '#f0e8d4'; ctx.fillRect(Math.round(ks[0]) - 6, Math.round(ks[1]) - 5, 3, 1); ctx.fillRect(Math.round(ks[0]) + 4, Math.round(ks[1]) - 5, 3, 1); ctx.fillRect(Math.round(ks[0]) - 7, Math.round(ks[1]) - 7, 2, 2); ctx.fillRect(Math.round(ks[0]) + 6, Math.round(ks[1]) - 7, 2, 2);
    // flanking pillars with fire bowls
    for (const x of [1.2, 4.8]) {
      box(x - 0.35, 2.5, 0.7, 0.5, 0, H - 6, [st[2], st[1], st[3]]);
      const b = P(x, 2.75, H - 6); Px.ellipse(ctx, b[0], b[1], 6, 2.4, '#3a2418'); Px.ellipse(ctx, b[0], b[1] - 1, 4.5, 1.6, '#ff7a1a'); ctx.fillStyle = '#ffd34a'; ctx.fillRect(Math.round(b[0]) - 2, Math.round(b[1]) - 2, 4, 1);
    }
    // painted red stripes and goblin glyphs on the right face
    for (let k = 0; k < 3; k++) { const a = P(6.0, 0.4 + k * 0.8, 22), b = P(6.0, 0.7 + k * 0.8, 12); ctx.fillStyle = '#c42a2a'; ctx.fillRect(Math.round(a[0]) - 1, Math.round(a[1]), 2, Math.round(b[1] - a[1])); }
    // hanging banners on the +y face
    for (const x of [0.75, 5.25]) { const t = P(x, 2.62, 28); for (let k = 0; k < 6; k++) { ctx.fillStyle = k === 0 ? '#5a1a5a' : '#8a2a8a'; ctx.fillRect(Math.round(t[0]) - 3 + k, Math.round(t[1]) + Math.floor(k / 2), 1, 16 - Math.abs(k - 2.5)); } ctx.fillStyle = '#ffd34a'; ctx.fillRect(Math.round(t[0]) - 1, Math.round(t[1]) + 6, 3, 3); }
    // the big sign above the roof
    const sp = P(W / 2, D / 2, H + 18);
    const sw = 70, sh = 15, sx = Math.round(sp[0] - sw / 2), sy = Math.round(sp[1] - sh / 2);
    ctx.fillStyle = '#3a2414'; ctx.fillRect(sx + 6, sy + sh, 2, 12); ctx.fillRect(sx + sw - 8, sy + sh, 2, 12);
    ctx.fillStyle = '#2a1408'; ctx.fillRect(sx - 1, sy - 1, sw + 2, sh + 2);
    ctx.fillStyle = '#7a2a1a'; ctx.fillRect(sx, sy, sw, sh);
    ctx.fillStyle = '#a8422a'; ctx.fillRect(sx, sy, sw, 2);
    for (let k = 0; k < 9; k++) { ctx.fillStyle = k % 2 ? '#ffe066' : '#ff9a2a'; ctx.fillRect(sx + 2 + k * 8, sy + sh - 2, 2, 1); }
    Px.text(ctx, 'GOBLIN', sx + sw / 2, sy + 2, '#ffd34a', { align: 'center' });
    Px.text(ctx, 'COLISEUM', sx + sw / 2, sy + 8, '#ffffff', { align: 'center' });
    const an = P(W / 2, D / 2, 0);
    return { canvas: c, ax: an[0], ay: an[1] };
  }


  // ----------------------------------------------------- greyfall
  // ember beacon: a carved stone tower with an iron fire basket on top
  function beaconSprite(lit) {
    const c = Px.canvas(44, 96), ctx = c.ctx;
    const ox = 22, oy = 84;
    const P = (x, y, z) => [ox + (x - y) * 16, oy + (x + y) * 8 - z];
    const st = ['#2e2a3c', '#4a4460', '#6a6488', '#8a84a8', '#aaa4c4'];
    const box = (h0, h1, s0, s1, cols) => {
      Px.fillPoly(ctx, [P(-s1, s1, h1), P(s1, s1, h1), P(s0, s0, h0), P(-s0, s0, h0)], cols[0]);
      Px.fillPoly(ctx, [P(s1, -s1, h1), P(s1, s1, h1), P(s0, s0, h0), P(s0, -s0, h0)], cols[1]);
      Px.fillPoly(ctx, [P(-s1, -s1, h1), P(s1, -s1, h1), P(s1, s1, h1), P(-s1, s1, h1)], cols[2]);
    };
    box(0, 6, 0.62, 0.62, [st[2], st[1], st[3]]);
    box(6, 58, 0.46, 0.36, [st[2], st[1], st[3]]);
    for (let z = 12; z < 58; z += 8) { const a = P(-0.43, 0.43, z), b = P(0.43, 0.43, z); Px.line(ctx, a[0], a[1], b[0], b[1], st[1]); const d = P(0.43, -0.43, z), e = P(0.43, 0.43, z); Px.line(ctx, d[0], d[1], e[0], e[1], st[0]); }
    // carved ember rune down the front
    for (let k = 0; k < 5; k++) { const p = P(0, 0.42, 16 + k * 8); ctx.fillStyle = lit ? (k % 2 ? '#ffb02a' : '#ffe066') : '#3a3650'; ctx.fillRect(Math.round(p[0]) - 1, Math.round(p[1]) - 2, 3, 3); }
    // iron basket
    const t = P(0, 0, 60);
    Px.ellipse(ctx, t[0], t[1] + 2, 12, 5, '#1a1622'); Px.ellipse(ctx, t[0], t[1], 11, 4.5, '#3a3448');
    Px.ellipse(ctx, t[0], t[1] - 1, 9, 3.4, lit ? '#2a1008' : '#24202c');
    for (let k = -2; k <= 2; k++) { ctx.fillStyle = '#1a1622'; ctx.fillRect(Math.round(t[0]) + k * 5, Math.round(t[1]) - 5, 1, 8); }
    if (lit) for (let k = 0; k < 9; k++) { ctx.fillStyle = k % 2 ? '#ff7a1a' : '#ffd34a'; ctx.fillRect(Math.round(t[0]) - 8 + k * 2, Math.round(t[1]) - 2 + (k % 3) - 1, 2, 1); }
    else { for (let k = 0; k < 7; k++) { ctx.fillStyle = k % 2 ? '#6a6670' : '#8a8690'; ctx.fillRect(Math.round(t[0]) - 7 + k * 2, Math.round(t[1]) - 2 + (k % 2), 2, 1); } }
    return finish(c, ox, oy);
  }
  function throneSprite() {
    const c = Px.canvas(40, 56), ctx = c.ctx;
    const st = ['#2e2a3c', '#4a4460', '#6a6488', '#8a84a8'];
    Px.isoBox(ctx, 20, 38, 1.2, 1.0, 6, { top: st[2], left: st[1], right: st[0] });
    ctx.fillStyle = st[1]; ctx.fillRect(11, 6, 18, 28); ctx.fillStyle = st[2]; ctx.fillRect(12, 6, 6, 28);
    ctx.fillStyle = st[3]; ctx.fillRect(11, 4, 18, 3); ctx.fillRect(10, 2, 3, 5); ctx.fillRect(27, 2, 3, 5); ctx.fillRect(18, 0, 4, 5);
    ctx.fillStyle = '#5a1a2a'; ctx.fillRect(14, 10, 12, 18); ctx.fillStyle = '#7a2a3a'; ctx.fillRect(14, 10, 4, 18);
    ctx.fillStyle = st[1]; ctx.fillRect(9, 26, 22, 6); ctx.fillStyle = st[3]; ctx.fillRect(9, 26, 22, 2);
    ctx.fillStyle = '#5a1a2a'; ctx.fillRect(12, 25, 16, 2);
    ctx.fillStyle = '#c49a2a'; ctx.fillRect(19, 1, 2, 2); ctx.fillRect(10, 1, 3, 1); ctx.fillRect(27, 1, 3, 1);
    return finish(c, 20, 44);
  }
  // ----------------------------------------------------- crypt / graveyard
  function coffinSprite(v) {
    const c = Px.canvas(44, 30), ctx = c.ctx;
    const ox = 22, oy = 12;
    const P = (x, y, z) => [ox + (x - y) * 16, oy + (x + y) * 8 - z];
    const st = v % 2 ? ['#4a4660', '#6a6688', '#8a86a8', '#aaa6c8'] : ['#4a3a2a', '#6a4e34', '#8a6a44', '#a88a5a'];
    const w = 0.45, d = 1.0;
    Px.fillPoly(ctx, [P(-w, d, 9), P(w, d, 9), P(w, d, 0), P(-w, d, 0)], st[2]);
    Px.fillPoly(ctx, [P(w, -d, 9), P(w, d, 9), P(w, d, 0), P(w, -d, 0)], st[1]);
    Px.fillPoly(ctx, [P(-w - 0.05, -d - 0.05, 10), P(w + 0.05, -d - 0.05, 10), P(w + 0.05, d + 0.05, 10), P(-w - 0.05, d + 0.05, 10)], st[3]);
    // carved cross / skull on the lid
    const a = P(0, -0.6, 10), b = P(0, 0.6, 10); Px.line(ctx, a[0], a[1], b[0], b[1], st[0]);
    const e = P(-0.25, -0.25, 10), f = P(0.25, -0.25, 10); Px.line(ctx, e[0], e[1], f[0], f[1], st[0]);
    for (let z = 2; z < 9; z += 3) { const q = P(-w, d, z), r = P(w, d, z); Px.line(ctx, q[0], q[1], r[0], r[1], st[1]); }
    return finish(c, ox, oy);
  }
  function candlesSprite(v) {
    const c = Px.canvas(16, 14), ctx = c.ctx;
    const rng = new U.RNG('cand' + v);
    Px.ellipse(ctx, 8, 11, 6, 2.5, '#d8d0bc'); // wax puddle
    for (let k = 0; k < 3; k++) {
      const x = 4 + k * 3 + rng.int(0, 1), h = rng.int(4, 8);
      ctx.fillStyle = '#f4ecd8'; ctx.fillRect(x, 11 - h, 2, h);
      ctx.fillStyle = '#c8bea8'; ctx.fillRect(x + 1, 11 - h, 1, h);
      ctx.fillStyle = '#3a2a1a'; ctx.fillRect(x, 10 - h, 1, 1);
    }
    return finish(c, 8, 11);
  }
  function tombSprite(v) {
    const rng = new U.RNG('tomb' + v);
    const c = Px.canvas(16, 22), ctx = c.ctx;
    const pal = ['#4a4660', '#6a6688', '#8a86a8', '#aaa6c8'];
    if (v % 3 === 0) { // celtic-ish cross
      ctx.fillStyle = pal[1]; ctx.fillRect(6, 2, 4, 18); ctx.fillRect(2, 6, 12, 4);
      ctx.fillStyle = pal[2]; ctx.fillRect(6, 2, 2, 18); ctx.fillRect(2, 6, 12, 2);
    } else {
      Px.ellipse(ctx, 8, 7, 6, 5, pal[1]); ctx.fillStyle = pal[1]; ctx.fillRect(2, 7, 12, 13);
      Px.ellipse(ctx, 7, 6, 4, 3.5, pal[2]); ctx.fillStyle = pal[2]; ctx.fillRect(3, 7, 5, 12);
      ctx.fillStyle = pal[0]; ctx.fillRect(5, 9, 6, 1); ctx.fillRect(5, 11, 4, 1); ctx.fillRect(5, 13, 5, 1);
    }
    for (let k = 0; k < 6; k++) { ctx.fillStyle = rng.chance(0.5) ? '#4f9660' : '#387a52'; ctx.fillRect(rng.int(2, 12), rng.int(12, 19), 2, 1); }
    ctx.fillStyle = '#5a4a3a'; ctx.fillRect(1, 19, 14, 2);
    return finish(c, 8, 20);
  }

  // ----------------------------------------------------- interior furniture
  function tableSprite(kind) {
    const c = Px.canvas(40, 30), ctx = c.ctx;
    const ox = 20, oy = 12;
    const P = (x, y, z) => [ox + (x - y) * 16, oy + (x + y) * 8 - z];
    const s = kind === 'round' ? 0.55 : 0.6;
    if (kind === 'round') {
      const t = P(0, 0, 12);
      ctx.fillStyle = '#4a2e18'; ctx.fillRect(Math.round(t[0]) - 1, Math.round(t[1]), 3, 12);
      Px.ellipse(ctx, t[0], t[1] + 1.5, 13, 7, '#6a4020'); Px.ellipse(ctx, t[0], t[1], 13, 6.5, '#a06a3a'); Px.ellipse(ctx, t[0] - 2, t[1] - 1, 8, 3.5, '#b87c46');
    } else {
      for (const [x, y] of [[-s, s], [s, s], [s, -s]]) { const p = P(x * 0.85, y * 0.85, 0); ctx.fillStyle = '#4a2e18'; ctx.fillRect(Math.round(p[0]) - 1, Math.round(p[1]) - 11, 2, 11); }
      Px.fillPoly(ctx, [P(-s, s, 12), P(s, s, 12), P(s, s, 9), P(-s, s, 9)], '#6a4020');
      Px.fillPoly(ctx, [P(s, -s, 12), P(s, s, 12), P(s, s, 9), P(s, -s, 9)], '#4a2a14');
      Px.fillPoly(ctx, [P(-s, -s, 12), P(s, -s, 12), P(s, s, 12), P(-s, s, 12)], '#a06a3a');
    }
    // mugs / plates
    const rng = new U.RNG('table' + kind);
    for (let k = 0; k < 3; k++) {
      const p = P(rng.range(-0.3, 0.3), rng.range(-0.3, 0.3), 13);
      if (k === 0) { ctx.fillStyle = '#e0d8c8'; ctx.fillRect(Math.round(p[0]) - 2, Math.round(p[1]), 4, 2); ctx.fillStyle = '#c4561a'; ctx.fillRect(Math.round(p[0]) - 1, Math.round(p[1]), 2, 1); }
      else { ctx.fillStyle = '#8a5a32'; ctx.fillRect(Math.round(p[0]), Math.round(p[1]) - 3, 3, 4); ctx.fillStyle = '#ffe8a0'; ctx.fillRect(Math.round(p[0]), Math.round(p[1]) - 4, 3, 1); ctx.fillStyle = '#8a5a32'; ctx.fillRect(Math.round(p[0]) + 3, Math.round(p[1]) - 2, 1, 2); }
    }
    return finish(c, ox, oy);
  }
  function stoolSprite() {
    const c = Px.canvas(12, 12), ctx = c.ctx;
    ctx.fillStyle = '#4a2e18'; ctx.fillRect(3, 4, 1, 7); ctx.fillRect(8, 4, 1, 7); ctx.fillRect(5, 5, 1, 6);
    Px.ellipse(ctx, 6, 4, 5, 2.2, '#a06a3a'); ctx.fillStyle = '#c08a54'; ctx.fillRect(4, 3, 3, 1);
    return finish(c, 6, 10);
  }
  function barSprite(len) {
    const c = Px.canvas(len * 16 + 40, len * 8 + 40), ctx = c.ctx;
    const ox = 20, oy = 22;
    const P = (x, y, z) => [ox + (x - y) * 16, oy + (x + y) * 8 - z];
    const d = 0.7;
    Px.fillPoly(ctx, [P(0, d, 16), P(len, d, 16), P(len, d, 0), P(0, d, 0)], '#6a4020');
    Px.fillPoly(ctx, [P(len, 0, 16), P(len, d, 16), P(len, d, 0), P(len, 0, 0)], '#4a2a14');
    for (let x = 0.5; x < len; x += 0.5) { const a = P(x, d, 14), b = P(x, d, 2); Px.line(ctx, a[0], a[1], b[0], b[1], '#4a2a14'); }
    Px.fillPoly(ctx, [P(-0.05, -0.05, 16), P(len + 0.05, -0.05, 16), P(len + 0.05, d + 0.05, 16), P(-0.05, d + 0.05, 16)], '#b07a44');
    const a = P(0, d + 0.05, 16), b = P(len + 0.05, d + 0.05, 16); Px.line(ctx, a[0], a[1], b[0], b[1], '#d49a5a');
    // mugs on the bar
    for (let x = 0.6; x < len; x += 1.3) { const p = P(x, 0.35, 17); ctx.fillStyle = '#8a5a32'; ctx.fillRect(Math.round(p[0]), Math.round(p[1]) - 3, 3, 4); ctx.fillStyle = '#fff4d0'; ctx.fillRect(Math.round(p[0]), Math.round(p[1]) - 4, 3, 1); }
    return finish(c, ox, oy);
  }
  function shelfSprite(v) {
    // shelf against a north (back) wall, facing +y
    const c = Px.canvas(40, 44), ctx = c.ctx;
    const ox = 20, oy = 14;
    const P = (x, y, z) => [ox + (x - y) * 16, oy + (x + y) * 8 - z];
    const rng = new U.RNG('shelf' + v);
    Px.fillPoly(ctx, [P(-0.7, 0.2, 34), P(0.7, 0.2, 34), P(0.7, 0.2, 0), P(-0.7, 0.2, 0)], '#4a2a14');
    for (const z of [4, 15, 26]) {
      Px.fillPoly(ctx, [P(-0.7, 0, z + 1), P(0.7, 0, z + 1), P(0.7, 0.3, z + 1), P(-0.7, 0.3, z + 1)], '#a06a3a');
      for (let k = 0; k < 5; k++) {
        const p = P(-0.55 + k * 0.27, 0.15, z + 2);
        const col = rng.pick(['#3aa04a', '#c43a3a', '#3a6ad0', '#d0a03a', '#9a5ad0', '#e0d8c8']);
        const h = rng.int(4, 7);
        ctx.fillStyle = col; ctx.fillRect(Math.round(p[0]) - 1, Math.round(p[1]) - h, 3, h);
        ctx.fillStyle = '#ffffff'; ctx.fillRect(Math.round(p[0]) - 1, Math.round(p[1]) - h + 1, 1, 1);
        ctx.fillStyle = '#5a3a20'; ctx.fillRect(Math.round(p[0]), Math.round(p[1]) - h - 1, 1, 1);
      }
    }
    return finish(c, ox, oy);
  }
  function fireplaceSprite() {
    const c = Px.canvas(48, 60), ctx = c.ctx;
    const ox = 24, oy = 18;
    const P = (x, y, z) => [ox + (x - y) * 16, oy + (x + y) * 8 - z];
    const pal = ['#3a3448', '#5a5470', '#7e7898', '#a8a2c0'];
    Px.fillPoly(ctx, [P(-0.9, 0.5, 40), P(0.9, 0.5, 40), P(0.9, 0.5, 0), P(-0.9, 0.5, 0)], pal[2]);
    Px.fillPoly(ctx, [P(0.9, 0, 40), P(0.9, 0.5, 40), P(0.9, 0.5, 0), P(0.9, 0, 0)], pal[1]);
    Px.fillPoly(ctx, [P(-0.9, 0, 40), P(0.9, 0, 40), P(0.9, 0.5, 40), P(-0.9, 0.5, 40)], pal[3]);
    for (let z = 4; z < 40; z += 5) { const a = P(-0.9, 0.5, z), b = P(0.9, 0.5, z); Px.line(ctx, a[0], a[1], b[0], b[1], pal[1]); }
    // mantle
    Px.fillPoly(ctx, [P(-1, 0.6, 24), P(1, 0.6, 24), P(1, 0.6, 21), P(-1, 0.6, 21)], '#6a4020');
    // hearth opening
    Px.fillPoly(ctx, [P(-0.5, 0.5, 16), P(0.5, 0.5, 16), P(0.5, 0.5, 0), P(-0.5, 0.5, 0)], '#140a08');
    // logs
    const l = P(0, 0.5, 2); ctx.fillStyle = '#4a2e18'; ctx.fillRect(Math.round(l[0]) - 8, Math.round(l[1]) - 3, 14, 3);
    // candles on mantle
    for (const x of [-0.7, 0.7]) { const p = P(x, 0.6, 25); ctx.fillStyle = '#f4ecd8'; ctx.fillRect(Math.round(p[0]), Math.round(p[1]) - 4, 2, 4); }
    return finish(c, ox, oy);
  }
  function bedSprite() {
    const c = Px.canvas(44, 32), ctx = c.ctx;
    const ox = 22, oy = 12;
    const P = (x, y, z) => [ox + (x - y) * 16, oy + (x + y) * 8 - z];
    Px.fillPoly(ctx, [P(-0.45, 0.9, 8), P(0.45, 0.9, 8), P(0.45, 0.9, 0), P(-0.45, 0.9, 0)], '#6a4020');
    Px.fillPoly(ctx, [P(0.45, -0.9, 8), P(0.45, 0.9, 8), P(0.45, 0.9, 0), P(0.45, -0.9, 0)], '#4a2a14');
    Px.fillPoly(ctx, [P(-0.45, -0.9, 9), P(0.45, -0.9, 9), P(0.45, 0.9, 9), P(-0.45, 0.9, 9)], '#c43a4a');
    Px.fillPoly(ctx, [P(-0.45, -0.9, 9), P(0.45, -0.9, 9), P(0.45, -0.3, 9), P(-0.45, -0.3, 9)], '#f4ecd8');
    Px.fillPoly(ctx, [P(-0.45, -0.9, 16), P(0.45, -0.9, 16), P(0.45, -0.9, 0), P(-0.45, -0.9, 0)], '#8a5a32');
    return finish(c, ox, oy);
  }
  function chandelierSprite() {
    const c = Px.canvas(24, 14), ctx = c.ctx;
    Px.ellipseRing(ctx, 12, 8, 10, 4, 1.5, '#3a3448');
    for (let k = 0; k < 5; k++) { const a = (k / 5) * U.TAU; const x = Math.round(12 + Math.cos(a) * 10), y = Math.round(8 + Math.sin(a) * 4); ctx.fillStyle = '#f4ecd8'; ctx.fillRect(x, y - 3, 1, 3); ctx.fillStyle = '#ffd34a'; ctx.fillRect(x, y - 5, 1, 2); }
    ctx.fillStyle = '#3a3448'; ctx.fillRect(11, 0, 1, 8);
    return { canvas: c, ax: 12, ay: 8 };
  }
  function trophySprite() {
    // boar head mounted on the back wall
    const c = Px.canvas(20, 18), ctx = c.ctx;
    Px.ellipse(ctx, 10, 9, 8, 7, '#6a4020'); Px.ellipse(ctx, 10, 10, 6, 6, '#7a4a2a');
    Px.ellipse(ctx, 10, 13, 4, 3, '#c48a7a'); ctx.fillStyle = '#4a1a1a'; ctx.fillRect(8, 13, 1, 1); ctx.fillRect(11, 13, 1, 1);
    ctx.fillStyle = '#f4ecd8'; ctx.fillRect(5, 13, 2, 1); ctx.fillRect(13, 13, 2, 1); ctx.fillRect(4, 12, 1, 1); ctx.fillRect(15, 12, 1, 1);
    ctx.fillStyle = '#1a0e10'; ctx.fillRect(7, 8, 1, 1); ctx.fillRect(12, 8, 1, 1);
    ctx.fillStyle = '#4a2a14'; ctx.fillRect(3, 3, 3, 3); ctx.fillRect(14, 3, 3, 3);
    return finish(c, 10, 17);
  }
  function rugDecal(ctx, sx, sy, w, d, pal) {
    const P = (x, y) => [sx + (x - y) * 16, sy + (x + y) * 8];
    Px.fillPoly(ctx, [P(-w / 2, -d / 2), P(w / 2, -d / 2), P(w / 2, d / 2), P(-w / 2, d / 2)], pal[0]);
    Px.fillPoly(ctx, [P(-w / 2 + 0.12, -d / 2 + 0.12), P(w / 2 - 0.12, -d / 2 + 0.12), P(w / 2 - 0.12, d / 2 - 0.12), P(-w / 2 + 0.12, d / 2 - 0.12)], pal[1]);
    Px.fillPoly(ctx, [P(-w / 2 + 0.3, -d / 2 + 0.3), P(w / 2 - 0.3, -d / 2 + 0.3), P(w / 2 - 0.3, d / 2 - 0.3), P(-w / 2 + 0.3, d / 2 - 0.3)], pal[2]);
    Px.fillPoly(ctx, [P(0, -d / 2 + 0.45), P(w / 2 - 0.45, 0), P(0, d / 2 - 0.45), P(-w / 2 + 0.45, 0)], pal[0]);
  }

  // ------------------------------------------------------------- BUILDINGS
  // opts: {w,d,wallH,roofH,ridge:'x'|'y', wall:'timber'|'stone'|'wood', wallCol, beamCol, roofCol:[dark,base,light],
  //        door:{side:'L'|'R', at:0..1, wide}, windows:n, chimney:{x,y}, sign, tower, stories}
  function emblem(ctx, kind, x, y) {
    const R = (a, b, ww, hh, c) => { ctx.fillStyle = c; ctx.fillRect(x + a, y + b, ww, hh); };
    switch (kind) {
      case 'sword': R(0, -3, 1, 5, '#e8e8f8'); R(-2, 1, 5, 1, '#ffd34a'); R(0, 2, 1, 1, '#6a3a1a'); break;
      case 'shield': R(-2, -3, 5, 4, '#c8c8d8'); R(-1, 1, 3, 1, '#c8c8d8'); R(0, 2, 1, 1, '#c8c8d8'); R(0, -3, 1, 5, '#c42a2a'); break;
      case 'mug': R(-2, -2, 3, 5, '#ffd34a'); R(-2, -3, 3, 1, '#ffffff'); R(1, -1, 1, 3, '#ffd34a'); break;
      case 'potion': R(0, -3, 1, 1, '#c8c8d8'); R(-1, -2, 3, 1, '#a0e0ff'); R(-2, -1, 5, 3, '#c42aff'); R(-1, 2, 3, 1, '#c42aff'); R(-1, -1, 1, 1, '#ffd0ff'); break;
      case 'coin': R(-2, -2, 4, 4, '#ffd34a'); R(-1, -3, 2, 1, '#ffd34a'); R(-1, 2, 2, 1, '#ffd34a'); R(-1, -1, 1, 2, '#fff4b0'); break;
      case 'pick': R(-3, -2, 7, 1, '#c8c8d8'); R(-3, -1, 1, 1, '#c8c8d8'); R(3, -1, 1, 1, '#c8c8d8'); R(0, -1, 1, 4, '#c08850'); break;
      case 'star': R(0, -3, 1, 7, '#ffe066'); R(-3, 0, 7, 1, '#ffe066'); R(-1, -1, 3, 3, '#ffe066'); break;
      case 'eye': R(-3, 0, 7, 1, '#ffffff'); R(-2, -1, 5, 3, '#ffffff'); R(0, -1, 1, 3, '#8a2aff'); break;
      case 'bag': R(-2, -1, 5, 4, '#d4b886'); R(-1, -2, 3, 1, '#8a6e44'); R(0, 0, 1, 2, '#ffd34a'); break;
    }
  }
  function buildingSprite(o) {
    const w = o.w, d = o.d, wallH = o.wallH || 26, roofH = o.roofH || 20, e = 0.28;
    const top = wallH + roofH;
    const extraTop = (o.chimney ? 18 : 0) + (o.tower ? 76 : 0) + 6;
    const cw = (w + d) * 16 + 32, ch = (w + d) * 8 + top + extraTop + 20;
    const ox = d * 16 + 16, oy = top + extraTop + 6;
    const c = Px.canvas(cw, ch), ctx = c.ctx;
    const lit = Px.canvas(cw, ch), lctx = lit.ctx; // night window glow overlay
    const P = (x, y, z) => [ox + (x - y) * 16, oy + (x + y) * 8 - z];
    const rng = new U.RNG('bld' + (o.seed || 0) + w + d);
    const wallBase = o.wallCol || '#e8dcc0';
    const wallL = wallBase, wallR = U.shade(wallBase, -0.28);
    const beam = o.beamCol || '#5a3820', beamR = U.shade(beam, -0.25);
    const stone = ['#5a5470', '#7e7898', '#9e98b8'];
    const roof = o.roofCol || ['#7a2a24', '#b0443a', '#d8684e'];

    const face = (side, z0, z1, col) => {
      if (side === 'L') Px.fillPoly(ctx, [P(0, d, z1), P(w, d, z1), P(w, d, z0), P(0, d, z0)], col);
      else Px.fillPoly(ctx, [P(w, 0, z1), P(w, d, z1), P(w, d, z0), P(w, 0, z0)], col);
    };
    const lineOn = (side, t0, z0, t1, z1, col, g = ctx) => {
      const a = side === 'L' ? P(t0 * w, d, z0) : P(w, t0 * d, z0);
      const b = side === 'L' ? P(t1 * w, d, z1) : P(w, t1 * d, z1);
      Px.line(g, a[0], a[1], b[0], b[1], col);
    };
    const quadOn = (side, t0, t1, z0, z1, col, g = ctx) => {
      const A = side === 'L' ? [P(t0 * w, d, z1), P(t1 * w, d, z1), P(t1 * w, d, z0), P(t0 * w, d, z0)] : [P(w, t0 * d, z1), P(w, t1 * d, z1), P(w, t1 * d, z0), P(w, t0 * d, z0)];
      Px.fillPoly(g, A, col);
    };

    // --- walls
    const stories = o.stories || 1;
    const storyH = wallH / stories;
    for (const side of ['L', 'R']) {
      const isL = side === 'L';
      const baseCol = isL ? wallL : wallR;
      if (o.wall === 'stone') {
        face(side, 0, wallH, isL ? stone[1] : stone[0]);
        const len = isL ? w : d;
        for (let z = 2, r = 0; z < wallH; z += 5, r++) {
          lineOn(side, 0, z, 1, z, isL ? stone[0] : '#3e3a52');
          for (let t = (r % 2) * 0.5 / len; t < 1; t += 1 / (len * 2)) lineOn(side, t, z, t, Math.min(z + 5, wallH), isL ? stone[0] : '#3e3a52');
        }
        for (let k = 0; k < len * 6; k++) { const t = rng.next(), z = rng.range(1, wallH - 1); const p = isL ? P(t * w, d, z) : P(w, t * d, z); ctx.fillStyle = isL ? stone[2] : stone[1]; ctx.fillRect(Math.round(p[0]), Math.round(p[1]), 2, 1); }
      } else if (o.wall === 'adobe') {
        const ab = o.wallCol || '#d8a070';
        const col = isL ? ab : U.shade(ab, -0.25);
        face(side, 0, wallH + (o.ridge === 'flat' ? 4 : 0), col);
        face(side, 0, 4, U.shade(col, -0.18));
        const len = isL ? w : d;
        for (let k = 0; k < len * 14; k++) { const t = rng.next(), z = rng.range(1, wallH + 2); const p = isL ? P(t * w, d, z) : P(w, t * d, z); ctx.fillStyle = U.shade(col, rng.chance(0.5) ? 0.1 : -0.1); ctx.fillRect(Math.round(p[0]), Math.round(p[1]), rng.chance(0.3) ? 2 : 1, 1); }
        for (let k = 0; k < len; k++) if (rng.chance(0.6)) { let t = rng.next(), z = rng.range(8, wallH - 2); for (let s2 = 0; s2 < 5; s2++) { const p = isL ? P(t * w, d, z) : P(w, t * d, z); ctx.fillStyle = U.shade(col, -0.35); ctx.fillRect(Math.round(p[0]), Math.round(p[1]), 1, 1); t += rng.range(-0.02, 0.02); z -= 1; } }
        if (o.ridge === 'flat') for (let k = 0; k < len * 2; k++) { const t = (k + 0.5) / (len * 2); const p = isL ? P(t * w, d, wallH - 2) : P(w, t * d, wallH - 2); ctx.fillStyle = '#4a2e18'; ctx.fillRect(Math.round(p[0]) - 1, Math.round(p[1]) - 1, 3, 2); ctx.fillStyle = '#7a5030'; ctx.fillRect(Math.round(p[0]) - 1, Math.round(p[1]) - 1, 1, 1); }
      } else if (o.wall === 'wood') {
        face(side, 0, wallH, isL ? '#a06a3a' : '#7a4e28');
        for (let z = 3; z < wallH; z += 3) lineOn(side, 0, z, 1, z, isL ? '#7a4e28' : '#5a3618');
      } else {
        // timber frame: plaster + beams; stone footing
        face(side, 0, wallH, baseCol);
        face(side, 0, 5, isL ? stone[1] : stone[0]);
        lineOn(side, 0, 5, 1, 5, isL ? stone[0] : '#3e3a52');
        const len = isL ? w : d;
        const bc = isL ? beam : beamR;
        for (let s = 0; s <= stories; s++) { const z = Math.min(wallH - 1, 5 + s * (storyH - 5 / stories)); lineOn(side, 0, z, 1, z, bc); lineOn(side, 0, z + 1, 1, z + 1, bc); }
        for (let k = 0; k <= len; k++) { const t = k / len; lineOn(side, t, 5, t, wallH, bc); if (k < len) lineOn(side, Math.min(1, t + 0.02), 5, Math.min(1, t + 0.02), wallH, bc); }
        // diagonal braces
        for (let k = 0; k < len; k++) { if (rng.chance(0.5)) { const t = k / len; lineOn(side, t + 0.05, 6, t + 0.5 / len, storyH - 1, bc); } }
        // plaster speckle
        for (let k = 0; k < len * 10; k++) { const t = rng.next(), z = rng.range(6, wallH - 1); const p = isL ? P(t * w, d, z) : P(w, t * d, z); ctx.fillStyle = U.shade(baseCol, rng.chance(0.5) ? 0.12 : -0.08); ctx.fillRect(Math.round(p[0]), Math.round(p[1]), 1, 1); }
      }
      // corner edge highlight
    }
    Px.line(ctx, ...P(w, d, 0), ...P(w, d, wallH), '#2a1a20');

    // --- windows
    const win = (side, t, z, ww = 0.11, wh = 8) => {
      const len = side === 'L' ? w : d;
      const tw = (ww * 4) / len;
      quadOn(side, t - tw / 2 - 0.02, t + tw / 2 + 0.02, z - 1, z + wh + 1, '#3a2418');
      quadOn(side, t - tw / 2, t + tw / 2, z, z + wh, '#1c2a4a');
      quadOn(side, t - tw / 2, t + tw / 2, z, z + wh, '#ffcf5a', lctx);
      quadOn(side, t - tw / 2 + 0.02, t - 0.005, z + wh / 2 + 1, z + wh - 1, '#ffeeaa', lctx);
      lineOn(side, t, z, t, z + wh, '#3a2418'); lineOn(side, t - tw / 2, z + wh / 2, t + tw / 2, z + wh / 2, '#3a2418');
      lineOn(side, t, z, t, z + wh, '#a8641e', lctx);
      // glass glint
      const g = side === 'L' ? P((t - tw / 4) * w, d, z + wh - 2) : P(w, (t - tw / 4) * d, z + wh - 2);
      ctx.fillStyle = '#5a7ab0'; ctx.fillRect(Math.round(g[0]), Math.round(g[1]), 1, 1);
      // flower box
      if (o.flowers && z < 12) {
        quadOn(side, t - tw / 2 - 0.03, t + tw / 2 + 0.03, z - 3, z - 1, '#7a4a24');
        for (let k = 0; k < 4; k++) { const p = side === 'L' ? P((t - tw / 2 + (k / 3) * tw) * w, d, z) : P(w, (t - tw / 2 + (k / 3) * tw) * d, z); ctx.fillStyle = rng.pick(['#ff6fae', '#ffe066', '#ff5a5a', '#b98bff']); ctx.fillRect(Math.round(p[0]), Math.round(p[1]), 1, 1); ctx.fillStyle = '#3a9a3a'; ctx.fillRect(Math.round(p[0]) + 1, Math.round(p[1]), 1, 1); }
      }
    };
    const door = o.door || { side: 'L', at: 0.5 };
    const winZ = [];
    for (let s = 0; s < stories; s++) winZ.push(s === 0 ? 9 : 5 + s * storyH + 3);
    for (const side of ['L', 'R']) {
      const len = side === 'L' ? w : d;
      const n = Math.max(1, Math.round(len * (o.windowDensity || 0.55)));
      for (const z of winZ) {
        for (let k = 0; k < n; k++) {
          const t = (k + 0.5) / n;
          if (side === door.side && z === winZ[0] && Math.abs(t - door.at) < 0.22) continue;
          win(side, t, z, o.wall === 'stone' ? 0.1 : 0.11, o.tallWindows ? 12 : 8);
        }
      }
    }
    // --- door
    {
      const len = door.side === 'L' ? w : d;
      const dw = ((door.wide ? 0.95 : 0.55) * 1) / len;
      const dh = door.wide ? 18 : 15;
      quadOn(door.side, door.at - dw / 2 - 0.03, door.at + dw / 2 + 0.03, 0, dh + 2, '#3a2418');
      quadOn(door.side, door.at - dw / 2, door.at + dw / 2, 0, dh, door.color || '#7a4424');
      for (let k = 1; k < 4; k++) lineOn(door.side, door.at - dw / 2 + (k / 4) * dw, 0, door.at - dw / 2 + (k / 4) * dw, dh, '#5a3018');
      if (door.wide) lineOn(door.side, door.at, 0, door.at, dh, '#2a1408');
      const k = door.side === 'L' ? P((door.at + dw / 4) * w, d, 7) : P(w, (door.at + dw / 4) * d, 7);
      ctx.fillStyle = '#ffd34a'; ctx.fillRect(Math.round(k[0]), Math.round(k[1]), 1, 1);
      // step
      const s0 = door.side === 'L' ? [P((door.at - dw / 2 - 0.05) * w, d, 0), P((door.at + dw / 2 + 0.05) * w, d, 0), P((door.at + dw / 2 + 0.05) * w, d + 0.25, 0), P((door.at - dw / 2 - 0.05) * w, d + 0.25, 0)]
        : [P(w, (door.at - dw / 2 - 0.05) * d, 0), P(w, (door.at + dw / 2 + 0.05) * d, 0), P(w + 0.25, (door.at + dw / 2 + 0.05) * d, 0), P(w + 0.25, (door.at - dw / 2 - 0.05) * d, 0)];
      Px.fillPoly(ctx, s0, '#8a84a8');
    }
    // striped awning over the door
    if (o.awning) {
      const dr = door, len = dr.side === 'L' ? w : d;
      const half = 0.9 / len, t0 = Math.max(0.02, dr.at - half), t1 = Math.min(0.98, dr.at + half);
      const zA = 25, zB = 18, out = 0.55, n = 6;
      const Q = (t, o2, z) => dr.side === 'L' ? P(t * w, d + o2, z) : P(w + o2, t * d, z);
      for (const t of [t0, t1]) { const a = Q(t, out, zB), b = Q(t, out, 0); Px.line(ctx, a[0], a[1], b[0], b[1], '#4a2e18'); }
      for (let k = 0; k < n; k++) { const a = U.lerp(t0, t1, k / n), b = U.lerp(t0, t1, (k + 1) / n); Px.fillPoly(ctx, [Q(a, 0, zA), Q(b, 0, zA), Q(b, out, zB), Q(a, out, zB)], o.awning[k % 2]); }
      for (let k = 0; k < n; k++) { const p = Q(U.lerp(t0, t1, (k + 0.5) / n), out, zB); ctx.fillStyle = o.awning[k % 2]; ctx.fillRect(Math.round(p[0]) - 2, Math.round(p[1]), 4, 2); }
    }
    // hanging shop sign
    if (o.sign) {
      const dr = door, len = dr.side === 'L' ? w : d;
      const t = Math.min(0.94, dr.at + 1.2 / len);
      const Q = (o2, z) => dr.side === 'L' ? P(t * w, d + o2, z) : P(w + o2, t * d, z);
      const b0 = Q(0, 26), b1 = Q(0.45, 26);
      Px.line(ctx, b0[0], b0[1], b1[0], b1[1], '#2a2030');
      const sx = Math.round(b1[0]) - 5, sy = Math.round(b1[1]) + 1, sc = o.sign.col || '#8a5a2a';
      ctx.fillStyle = '#2a2030'; ctx.fillRect(sx + 1, sy - 1, 1, 1); ctx.fillRect(sx + 8, sy - 1, 1, 1);
      ctx.fillStyle = '#2a1408'; ctx.fillRect(sx - 1, sy, 12, 10);
      ctx.fillStyle = sc; ctx.fillRect(sx, sy + 1, 10, 8);
      ctx.fillStyle = U.shade(sc, 0.2); ctx.fillRect(sx, sy + 1, 10, 1);
      emblem(ctx, o.sign.icon, sx + 5, sy + 5);
    }
    // eave shadow on walls
    if (o.ridge === 'x') { lineOn('L', 0, wallH - 1, 1, wallH - 1, 'rgba(20,10,30,0.5)'); lineOn('L', 0, wallH - 2, 1, wallH - 2, 'rgba(20,10,30,0.35)'); }

    // --- roof
    const rd = roof[0], rb = roof[1], rl = roof[2];
    if (o.ridge === 'flat') {
      const zt = wallH + 4, e2 = 0.16, ab = o.wallCol || '#d8a070';
      Px.fillPoly(ctx, [P(0, 0, zt), P(w, 0, zt), P(w, d, zt), P(0, d, zt)], U.shade(ab, 0.14));
      Px.fillPoly(ctx, [P(e2, e2, zt - 3), P(w - e2, e2, zt - 3), P(w - e2, d - e2, zt - 3), P(e2, d - e2, zt - 3)], U.shade(ab, -0.22));
      Px.fillPoly(ctx, [P(e2, e2, zt), P(w - e2, e2, zt), P(w - e2, e2, zt - 3), P(e2, e2, zt - 3)], U.shade(ab, -0.05));
      Px.fillPoly(ctx, [P(e2, e2, zt), P(e2, d - e2, zt), P(e2, d - e2, zt - 3), P(e2, e2, zt - 3)], U.shade(ab, -0.3));
      Px.fillPoly(ctx, [P(0, d - e2, zt), P(w, d - e2, zt), P(w, d, zt), P(0, d, zt)], U.shade(ab, 0.14));
      Px.fillPoly(ctx, [P(w - e2, 0, zt), P(w, 0, zt), P(w, d, zt), P(w - e2, d, zt)], U.shade(ab, 0.06));
      Px.line(ctx, ...P(0, d, zt), ...P(w, d, zt), U.shade(ab, 0.3));
      // roof clutter: a water barrel and a drying rug
      const b = P(w * 0.3, d * 0.35, zt - 3); Px.ellipse(ctx, b[0], b[1] - 4, 3, 1.5, '#6c4424'); ctx.fillStyle = '#8f5e34'; ctx.fillRect(Math.round(b[0]) - 3, Math.round(b[1]) - 4, 6, 4); ctx.fillStyle = '#3a3a4a'; ctx.fillRect(Math.round(b[0]) - 3, Math.round(b[1]) - 2, 6, 1); Px.ellipse(ctx, b[0], b[1] - 4, 2, 1, '#3aa0e0');
      if (w > 3) { const r0 = P(w * 0.55, d * 0.3, zt - 3), r1 = P(w * 0.85, d * 0.3, zt - 3), r2 = P(w * 0.85, d * 0.7, zt - 3), r3 = P(w * 0.55, d * 0.7, zt - 3); Px.fillPoly(ctx, [r0, r1, r2, r3], rb); Px.line(ctx, r0[0], r0[1], r1[0], r1[1], rl); Px.line(ctx, r3[0], r3[1], r2[0], r2[1], rl); }
      // ladder on the side
      const l0 = P(w + 0.04, d * 0.78, 0), l1 = P(w + 0.04, d * 0.78, zt + 4), l2 = P(w + 0.04, d * 0.62, 0), l3 = P(w + 0.04, d * 0.62, zt + 4);
      Px.line(ctx, l0[0], l0[1], l1[0], l1[1], '#5a3a20'); Px.line(ctx, l2[0], l2[1], l3[0], l3[1], '#5a3a20');
      for (let z = 3; z < zt + 3; z += 4) { const a = P(w + 0.04, d * 0.78, z), c2 = P(w + 0.04, d * 0.62, z); Px.line(ctx, a[0], a[1], c2[0], c2[1], '#7a5030'); }
    } else if (o.ridge === 'x') {
      // gable triangle on +x face
      Px.fillPoly(ctx, [P(w, 0, wallH), P(w, d, wallH), P(w, d / 2, top)], o.wall === 'stone' ? stone[0] : wallR);
      if (o.wall !== 'stone') { const g = P(w, d / 2, wallH + roofH * 0.45); ctx.fillStyle = '#3a2418'; ctx.fillRect(Math.round(g[0]) - 1, Math.round(g[1]) - 2, 3, 4); ctx.fillStyle = '#1c2a4a'; ctx.fillRect(Math.round(g[0]), Math.round(g[1]) - 1, 1, 2); lctx.fillStyle = '#ffcf5a'; lctx.fillRect(Math.round(g[0]), Math.round(g[1]) - 1, 1, 2); }
      Px.line(ctx, ...P(w, 0, wallH), ...P(w, d / 2, top), beamR); Px.line(ctx, ...P(w, d, wallH), ...P(w, d / 2, top), beamR);
      // north slope
      Px.fillPoly(ctx, [P(-e, -e, wallH - 2), P(w + e, -e, wallH - 2), P(w + e, d / 2, top), P(-e, d / 2, top)], rd);
      // south slope
      const S = [P(-e, d + e, wallH - 2), P(w + e, d + e, wallH - 2), P(w + e, d / 2, top), P(-e, d / 2, top)];
      Px.fillPoly(ctx, S, rb);
      // shingle rows
      const rows = Math.max(3, Math.round(roofH / 4));
      for (let r = 1; r < rows; r++) {
        const t = r / rows;
        const y = U.lerp(d + e, d / 2, t), z = U.lerp(wallH - 2, top, t);
        const a = P(-e, y, z), b = P(w + e, y, z);
        Px.line(ctx, a[0], a[1], b[0], b[1], rd);
        const tn = (r - 1) / rows, yn = U.lerp(d + e, d / 2, tn), zn = U.lerp(wallH - 2, top, tn);
        for (let x = -e + ((r % 2) * 0.25); x < w + e; x += 0.5) { const p = P(x, y, z), q = P(x, yn, zn); Px.line(ctx, p[0], p[1] + 1, q[0], q[1] - 1, rd); }
        if (r % 2 === 0) { const a2 = P(-e, y - 0.05, z + 1), b2 = P(w + e, y - 0.05, z + 1); Px.line(ctx, a2[0], a2[1], b2[0], b2[1], rl); }
      }
      // moss/speckles
      for (let k = 0; k < w * 8; k++) { const x = rng.range(-e, w + e), t = rng.next(); const p = P(x, U.lerp(d + e, d / 2, t), U.lerp(wallH - 2, top, t)); ctx.fillStyle = rng.chance(0.3) ? '#5a9a4a' : rl; ctx.fillRect(Math.round(p[0]), Math.round(p[1]), 1, 1); }
      // eave edge + ridge cap
      Px.line(ctx, ...P(-e, d + e, wallH - 2), ...P(w + e, d + e, wallH - 2), rd);
      Px.line(ctx, ...P(-e, d + e, wallH - 3), ...P(w + e, d + e, wallH - 3), U.shade(rd, -0.3));
      Px.line(ctx, ...P(-e, d / 2, top), ...P(w + e, d / 2, top), rl);
      Px.line(ctx, ...P(-e, d / 2, top + 1), ...P(w + e, d / 2, top + 1), U.shade(rl, 0.2));
      // gable-side roof edge
      Px.line(ctx, ...P(w + e, d + e, wallH - 2), ...P(w + e, d / 2, top), U.shade(rd, -0.2));
    } else {
      Px.fillPoly(ctx, [P(0, d, wallH), P(w, d, wallH), P(w / 2, d, top)], o.wall === 'stone' ? stone[1] : wallL);
      if (o.roundWindow) { const g = P(w / 2, d, wallH + roofH * 0.4); Px.ellipse(ctx, g[0], g[1], 4, 4, '#3a2418'); Px.ellipse(ctx, g[0], g[1], 3, 3, '#2a1a4a'); Px.ellipse(lctx, g[0], g[1], 3, 3, o.stained ? '#ff7ac0' : '#ffcf5a'); if (o.stained) { lctx.fillStyle = '#6ad0ff'; lctx.fillRect(Math.round(g[0]) - 2, Math.round(g[1]) - 1, 2, 2); lctx.fillStyle = '#ffe066'; lctx.fillRect(Math.round(g[0]), Math.round(g[1]), 2, 2); } }
      Px.line(ctx, ...P(0, d, wallH), ...P(w / 2, d, top), beam); Px.line(ctx, ...P(w, d, wallH), ...P(w / 2, d, top), beam);
      Px.fillPoly(ctx, [P(-e, -e, wallH - 2), P(-e, d + e, wallH - 2), P(w / 2, d + e, top), P(w / 2, -e, top)], rd);
      const S = [P(w + e, -e, wallH - 2), P(w + e, d + e, wallH - 2), P(w / 2, d + e, top), P(w / 2, -e, top)];
      Px.fillPoly(ctx, S, U.shade(rb, -0.12));
      const rows = Math.max(3, Math.round(roofH / 4));
      for (let r = 1; r < rows; r++) {
        const t = r / rows;
        const x = U.lerp(w + e, w / 2, t), z = U.lerp(wallH - 2, top, t);
        const a = P(x, -e, z), b = P(x, d + e, z);
        Px.line(ctx, a[0], a[1], b[0], b[1], rd);
        const tn = (r - 1) / rows, xn = U.lerp(w + e, w / 2, tn), zn = U.lerp(wallH - 2, top, tn);
        for (let y = -e + ((r % 2) * 0.25); y < d + e; y += 0.5) { const p = P(x, y, z), q = P(xn, y, zn); Px.line(ctx, p[0], p[1] + 1, q[0], q[1] - 1, rd); }
      }
      for (let k = 0; k < d * 8; k++) { const y = rng.range(-e, d + e), t = rng.next(); const p = P(U.lerp(w + e, w / 2, t), y, U.lerp(wallH - 2, top, t)); ctx.fillStyle = rng.chance(0.3) ? '#5a9a4a' : rb; ctx.fillRect(Math.round(p[0]), Math.round(p[1]), 1, 1); }
      Px.line(ctx, ...P(w + e, -e, wallH - 2), ...P(w + e, d + e, wallH - 2), U.shade(rd, -0.3));
      Px.line(ctx, ...P(w / 2, -e, top), ...P(w / 2, d + e, top), rl);
      Px.line(ctx, ...P(-e, d + e, wallH - 2), ...P(w / 2, d + e, top), U.shade(rd, -0.1));
      Px.line(ctx, ...P(w + e, d + e, wallH - 2), ...P(w / 2, d + e, top), U.shade(rd, -0.25));
    }
    // --- chimney
    let smoke = null;
    if (o.chimney) {
      const cx0 = o.chimney.x * w, cy0 = o.chimney.y * d;
      const zBase = wallH + roofH * 0.5;
      const zTop = top + 12;
      const B = (x, y, z) => P(cx0 + x, cy0 + y, z);
      const s = 0.35;
      Px.fillPoly(ctx, [B(0, s, zTop), B(s, s, zTop), B(s, s, zBase), B(0, s, zBase)], stone[1]);
      Px.fillPoly(ctx, [B(s, 0, zTop), B(s, s, zTop), B(s, s, zBase), B(s, 0, zBase)], stone[0]);
      Px.fillPoly(ctx, [B(0, 0, zTop), B(s, 0, zTop), B(s, s, zTop), B(0, s, zTop)], '#2a2030');
      Px.fillPoly(ctx, [B(0.06, 0.06, zTop), B(s - 0.06, 0.06, zTop), B(s - 0.06, s - 0.06, zTop), B(0.06, s - 0.06, zTop)], '#120a10');
      for (let z = zBase + 3; z < zTop; z += 4) Px.line(ctx, ...B(0, s, z), ...B(s, s, z), stone[0]);
      smoke = { x: cx0 + s / 2, y: cy0 + s / 2, z: zTop + 2 };
    }
    // --- tower (chapel bell tower over the ridge)
    if (o.tower) {
      const tx = w / 2 - 0.4, ty = d * 0.25;
      const B = (x, y, z) => P(tx + x, ty + y, z);
      const s = 0.8, zb = top - 6, zt = top + 22;
      Px.fillPoly(ctx, [B(0, s, zt), B(s, s, zt), B(s, s, zb), B(0, s, zb)], stone[1]);
      Px.fillPoly(ctx, [B(s, 0, zt), B(s, s, zt), B(s, s, zb), B(s, 0, zb)], stone[0]);
      // arch with bell
      Px.fillPoly(ctx, [B(0.2, s, zt - 3), B(0.6, s, zt - 3), B(0.6, s, zt - 13), B(0.2, s, zt - 13)], '#1a1020');
      const bp = B(0.4, s, zt - 10); ctx.fillStyle = '#ffc43a'; ctx.fillRect(Math.round(bp[0]) - 2, Math.round(bp[1]) - 2, 4, 4); ctx.fillStyle = '#fff0a0'; ctx.fillRect(Math.round(bp[0]) - 2, Math.round(bp[1]) - 2, 1, 3);
      // spire
      const ap = B(s / 2, s / 2, zt + 22);
      Px.fillPoly(ctx, [B(-0.1, s + 0.1, zt), B(s + 0.1, s + 0.1, zt), ap], rb);
      Px.fillPoly(ctx, [B(s + 0.1, -0.1, zt), B(s + 0.1, s + 0.1, zt), ap], rd);
      ctx.fillStyle = '#ffd34a'; ctx.fillRect(Math.round(ap[0]), Math.round(ap[1]) - 5, 1, 5); ctx.fillRect(Math.round(ap[0]) - 1, Math.round(ap[1]) - 4, 3, 1);
    }
    // anchor at footprint center z=0
    const an = P(w / 2, d / 2, 0);
    const res = { canvas: c, lit, ax: an[0], ay: an[1], smoke, P: (x, y, z) => { const p = P(x, y, z); return [p[0] - an[0], p[1] - an[1]]; } };
    return res;
  }

  // ---------------------------------------------------------- registry
  // col: collider ({r} circle | {w,d} box) ; box: sort box {w,d,h}; shadow: {rx,ry}
  const DEF = {
    oak: { b: (v) => treeSprite('oak', v), col: { r: 0.3 }, box: { w: 0.6, d: 0.6 }, shadow: { rx: 14, ry: 6 }, variants: 6, tree: true },
    autumn: { b: (v) => treeSprite('autumn', v), col: { r: 0.3 }, box: { w: 0.6, d: 0.6 }, shadow: { rx: 14, ry: 6 }, variants: 4, tree: true, leaves: '#f4a440' },
    cherry: { b: (v) => treeSprite('cherry', v), col: { r: 0.3 }, box: { w: 0.6, d: 0.6 }, shadow: { rx: 14, ry: 6 }, variants: 4, tree: true, leaves: '#ffb0d2' },
    teal: { b: (v) => treeSprite('teal', v), col: { r: 0.3 }, box: { w: 0.6, d: 0.6 }, shadow: { rx: 14, ry: 6 }, variants: 6, tree: true },
    glowtree: { b: (v) => treeSprite('glow', v), col: { r: 0.3 }, box: { w: 0.6, d: 0.6 }, shadow: { rx: 14, ry: 6 }, variants: 3, tree: true, light: { z: 30, r: 70, color: '#3a8aff', a: 0.55 }, leaves: '#9ee8ff' },
    birch: { b: (v) => treeSprite('birch', v), col: { r: 0.25 }, box: { w: 0.5, d: 0.5 }, shadow: { rx: 11, ry: 5 }, variants: 4, tree: true },
    pine: { b: (v) => treeSprite('pine', v), col: { r: 0.3 }, box: { w: 0.6, d: 0.6 }, shadow: { rx: 13, ry: 6 }, variants: 4, tree: true },
    deadtree: { b: (v) => treeSprite('dead', v), col: { r: 0.25 }, box: { w: 0.5, d: 0.5 }, shadow: { rx: 8, ry: 4 }, variants: 3 },
    gianttree: { b: (v) => treeSprite('giant', v), col: { r: 0.6 }, box: { w: 1.2, d: 1.2 }, shadow: { rx: 26, ry: 11 }, variants: 3, tree: true },
    bush: { b: (v) => bushSprite('plain', v), col: { r: 0.3 }, box: { w: 0.6, d: 0.6 }, shadow: { rx: 9, ry: 4 }, variants: 4 },
    berrybush: { b: (v) => bushSprite('berry', v), col: { r: 0.3 }, box: { w: 0.6, d: 0.6 }, shadow: { rx: 9, ry: 4 }, variants: 3 },
    flowerbush: { b: (v) => bushSprite('flower', v), col: { r: 0.3 }, box: { w: 0.6, d: 0.6 }, shadow: { rx: 9, ry: 4 }, variants: 4 },
    tealbush: { b: (v) => bushSprite('teal', v), col: { r: 0.3 }, box: { w: 0.6, d: 0.6 }, shadow: { rx: 9, ry: 4 }, variants: 3 },
    rock: { b: (v) => rockSprite('small', v), col: { r: 0.25 }, box: { w: 0.5, d: 0.5 }, shadow: { rx: 7, ry: 3 }, variants: 4 },
    bigrock: { b: (v) => rockSprite('big', v), col: { r: 0.45 }, box: { w: 0.9, d: 0.9 }, shadow: { rx: 14, ry: 5 }, variants: 4 },
    mossrock: { b: (v) => rockSprite('moss', v), col: { r: 0.25 }, box: { w: 0.5, d: 0.5 }, shadow: { rx: 7, ry: 3 }, variants: 3 },
    ore: { b: (v) => rockSprite('ore', v), col: { r: 0.45 }, box: { w: 0.9, d: 0.9 }, shadow: { rx: 14, ry: 5 }, variants: 3, glint: true },
    silverore: { b: (v) => rockSprite('silver', v), col: { r: 0.45 }, box: { w: 0.9, d: 0.9 }, shadow: { rx: 14, ry: 5 }, variants: 2, glint: true },
    stump: { b: (v) => stumpSprite(v), col: { r: 0.25 }, box: { w: 0.5, d: 0.5 }, shadow: { rx: 8, ry: 3 }, variants: 2 },
    log: { b: () => logSprite(), col: { w: 1.2, d: 0.5 }, box: { w: 1.2, d: 0.5 }, shadow: { rx: 14, ry: 4 } },
    mushroom: { b: (v) => mushroomSprite('red', v), box: { w: 0.3, d: 0.3 }, variants: 2 },
    glowshroom: { b: (v) => mushroomSprite('glow', v), box: { w: 0.3, d: 0.3 }, variants: 2, light: { z: 4, r: 22, color: '#40e0ff', a: 0.6 } },
    giantshroom: { b: (v) => mushroomSprite('giant', v), col: { r: 0.3 }, box: { w: 0.6, d: 0.6 }, shadow: { rx: 18, ry: 7 }, variants: 2, light: { z: 30, r: 60, color: '#40c0ff', a: 0.6 } },
    fern: { b: (v) => fernSprite(v), box: { w: 0.4, d: 0.4 }, variants: 3 },
    reeds: { b: (v) => reedsSprite(v), box: { w: 0.4, d: 0.4 }, variants: 3 },
    crystal: { b: (v) => crystalSprite('blue', v), col: { r: 0.3 }, box: { w: 0.6, d: 0.6 }, variants: 3, light: { z: 12, r: 55, color: '#4aa0ff', a: 0.7 }, glint: true },
    crystalp: { b: (v) => crystalSprite('purple', v), col: { r: 0.3 }, box: { w: 0.6, d: 0.6 }, variants: 3, light: { z: 12, r: 55, color: '#b46aff', a: 0.7 }, glint: true },
    crystalpink: { b: (v) => crystalSprite('pink', v), col: { r: 0.3 }, box: { w: 0.6, d: 0.6 }, variants: 3, light: { z: 12, r: 55, color: '#ff6ab0', a: 0.7 }, glint: true },
    stalagmite: { b: (v) => stalagSprite(v), col: { r: 0.3 }, box: { w: 0.6, d: 0.6 }, variants: 4 },
    bones: { b: (v) => bonesSprite(v), box: { w: 0.5, d: 0.3 }, variants: 1 },
    barrel: { b: () => barrelSprite('plain'), col: { r: 0.28 }, box: { w: 0.55, d: 0.55 }, shadow: { rx: 7, ry: 3 }, breakable: true },
    waterbarrel: { b: () => barrelSprite('water'), col: { r: 0.28 }, box: { w: 0.55, d: 0.55 }, shadow: { rx: 7, ry: 3 } },
    keg: { b: () => barrelSprite('keg'), col: { r: 0.28 }, box: { w: 0.55, d: 0.55 }, shadow: { rx: 7, ry: 3 } },
    crate: { b: () => crateSprite(), col: { w: 0.62, d: 0.62 }, box: { w: 0.62, d: 0.62 }, shadow: { rx: 9, ry: 4 }, breakable: true },
    pot: { b: (v) => potSprite(v), col: { r: 0.2 }, box: { w: 0.4, d: 0.4 }, shadow: { rx: 5, ry: 2 }, variants: 2, breakable: true },
    sack: { b: () => sackSprite(), col: { r: 0.2 }, box: { w: 0.4, d: 0.4 }, shadow: { rx: 5, ry: 2 } },
    lamp: { b: () => lampSprite(), col: { r: 0.12 }, box: { w: 0.25, d: 0.25 }, shadow: { rx: 4, ry: 2 }, light: { z: 25, r: 64, color: '#ffc45a', a: 0.95, night: true, flicker: 0.08 } },
    fencex: { b: (v) => fenceSprite('x', v), col: { w: 1, d: 0.16 }, box: { w: 1, d: 0.16 } },
    fencey: { b: (v) => fenceSprite('y', v), col: { w: 0.16, d: 1 }, box: { w: 0.16, d: 1 } },
    palisadex: { b: (v) => palisadeSprite('x', v), col: { w: 1, d: 0.3 }, box: { w: 1, d: 0.3 }, variants: 3 },
    palisadey: { b: (v) => palisadeSprite('y', v), col: { w: 0.3, d: 1 }, box: { w: 0.3, d: 1 }, variants: 3 },
    well: { b: () => wellSprite(), col: { r: 0.6 }, box: { w: 1.2, d: 1.2 }, shadow: { rx: 14, ry: 6 } },
    stall: { b: (v) => stallSprite(v), col: { w: 2, d: 1 }, box: { w: 2.2, d: 1.2 }, shadow: { rx: 26, ry: 9 }, variants: 4 },
    hay: { b: () => haySprite(), col: { r: 0.45 }, box: { w: 0.9, d: 0.9 }, shadow: { rx: 12, ry: 5 } },
    cart: { b: () => cartSprite(), col: { w: 1.6, d: 0.9 }, box: { w: 1.6, d: 0.9 }, shadow: { rx: 18, ry: 6 } },
    anvil: { b: () => anvilSprite(), col: { r: 0.25 }, box: { w: 0.5, d: 0.5 }, shadow: { rx: 7, ry: 3 } },
    forge: { b: () => forgeSprite(), col: { w: 1.2, d: 1.2 }, box: { w: 1.2, d: 1.2 }, light: { z: 10, r: 80, color: '#ff7a2a', a: 0.95, flicker: 0.15 } },
    campfire: { b: () => campfireSprite(), col: { r: 0.35 }, box: { w: 0.7, d: 0.7 }, light: { z: 8, r: 95, color: '#ff8a3a', a: 1, flicker: 0.2 }, fire: { z: 4, size: 1 } },
    brazier: { b: () => brazierSprite(), col: { w: 1, d: 1 }, box: { w: 1, d: 1 }, light: { z: 22, r: 120, color: '#ff9a3a', a: 1, flicker: 0.15 }, fire: { z: 20, size: 1.6 } },
    tent: { b: (v) => tentSprite(v), col: { w: 2, d: 1.8 }, box: { w: 2, d: 1.8 }, shadow: { rx: 26, ry: 10 }, variants: 2 },
    totem: { b: (v) => totemSprite(v, false), col: { r: 0.25 }, box: { w: 0.5, d: 0.5 }, shadow: { rx: 7, ry: 3 } },
    totembroken: { b: (v) => totemSprite(v, true), col: { r: 0.25 }, box: { w: 0.5, d: 0.5 }, shadow: { rx: 7, ry: 3 } },
    cage: { b: () => cageSprite(false), col: { w: 0.9, d: 0.9 }, box: { w: 0.9, d: 0.9 }, special: 'cage' },
    cageopen: { b: () => cageSprite(true), col: null, box: { w: 0.9, d: 0.9 }, special: 'cage' },
    pillar: { b: (v) => ruinSprite('pillar', v), col: { r: 0.4 }, box: { w: 0.8, d: 0.8 }, shadow: { rx: 10, ry: 4 }, variants: 2 },
    brokenpillar: { b: (v) => ruinSprite('broken', v), col: { r: 0.4 }, box: { w: 0.8, d: 0.8 }, shadow: { rx: 10, ry: 4 }, variants: 4 },
    caveentrance: { b: () => caveEntranceSprite(), col: { w: 4.2, d: 1.6 }, box: { w: 4.4, d: 1.8 } },
    chest: { b: () => chestSprite(false, 'wood'), col: { w: 0.7, d: 0.5 }, box: { w: 0.7, d: 0.5 }, shadow: { rx: 9, ry: 3 } },
    chestopen: { b: () => chestSprite(true, 'wood'), col: { w: 0.7, d: 0.5 }, box: { w: 0.7, d: 0.5 }, shadow: { rx: 9, ry: 3 } },
    goldchest: { b: () => chestSprite(false, 'gold'), col: { w: 0.7, d: 0.5 }, box: { w: 0.7, d: 0.5 }, shadow: { rx: 9, ry: 3 }, glint: true },
    goldchestopen: { b: () => chestSprite(true, 'gold'), col: { w: 0.7, d: 0.5 }, box: { w: 0.7, d: 0.5 }, shadow: { rx: 9, ry: 3 } },
    cabbage: { b: (v) => cropSprite('cabbage', v), box: { w: 0.4, d: 0.4 }, variants: 2 },
    wheat: { b: (v) => cropSprite('wheat', v), box: { w: 0.4, d: 0.4 }, variants: 3, sway: true },
    pumpkin: { b: (v) => cropSprite('pumpkin', v), box: { w: 0.4, d: 0.4 }, variants: 2 },
    sign: { b: () => signSprite('post'), col: { r: 0.15 }, box: { w: 0.3, d: 0.3 }, shadow: { rx: 5, ry: 2 } },
    board: { b: () => signSprite('board'), col: { w: 1, d: 0.3 }, box: { w: 1, d: 0.3 }, shadow: { rx: 10, ry: 3 } },
    bench: { b: () => benchSprite(), col: { w: 1, d: 0.4 }, box: { w: 1, d: 0.4 } },
    laundry: { b: () => laundrySprite(), col: null, box: { w: 2.4, d: 0.2 }, special: 'laundry' },
    banner: { b: (v) => bannerSprite(v), col: { r: 0.1 }, box: { w: 0.2, d: 0.2 }, special: 'banner' },
    statue: { b: () => statueSprite(), col: { w: 0.8, d: 0.8 }, box: { w: 0.8, d: 0.8 }, shadow: { rx: 12, ry: 5 } },
    cauldron: { b: () => cauldronSprite(), col: { r: 0.35 }, box: { w: 0.6, d: 0.6 }, light: { z: 2, r: 34, color: '#ff8a3a', a: 0.6, flicker: 0.2 }, steam: true },
    table: { b: () => tableSprite('rect'), col: { w: 1.1, d: 1.1 }, box: { w: 1.2, d: 1.2 }, shadow: { rx: 14, ry: 6 } },
    roundtable: { b: () => tableSprite('round'), col: { r: 0.5 }, box: { w: 1, d: 1 }, shadow: { rx: 13, ry: 6 } },
    stool: { b: () => stoolSprite(), box: { w: 0.35, d: 0.35 } },
    bar: { b: () => barSprite(5), col: { w: 5, d: 0.7, ox: 2.5, oy: 0.35 }, box: { w: 5, d: 0.7, ox: 2.5, oy: 0.35 } },
    shelf: { b: (v) => shelfSprite(v), col: { w: 1.4, d: 0.3 }, box: { w: 1.4, d: 0.3 }, variants: 3 },
    fireplace: { b: () => fireplaceSprite(), col: { w: 1.8, d: 0.6 }, box: { w: 1.8, d: 0.5 }, light: { z: 6, r: 110, color: '#ff8a3a', a: 1, flicker: 0.2 }, fire: { z: 3, size: 1.1, oy: 0.55 } },
    bed: { b: () => bedSprite(), col: { w: 0.9, d: 1.8 }, box: { w: 0.9, d: 1.8 } },
    chandelier: { b: () => chandelierSprite(), box: { w: 0.1, d: 0.1, z0: 56, h: 2 }, light: { z: 56, r: 110, color: '#ffc45a', a: 0.9, flicker: 0.05 }, hang: 58 },
    trophy: { b: () => trophySprite(), box: { w: 0.2, d: 0.1 }, wall: 26 },
    charredtree: { b: (v) => treeSprite('charred', v), col: { r: 0.25 }, box: { w: 0.5, d: 0.5 }, shadow: { rx: 8, ry: 4 }, variants: 4 },
    obsidian: { b: (v) => rockSprite('obsidian', v), col: { r: 0.45 }, box: { w: 0.9, d: 0.9 }, shadow: { rx: 14, ry: 5 }, variants: 4, glint: true },
    hollowspire: { b: (v) => spireSprite(v, false), col: { r: 0.4 }, box: { w: 0.8, d: 0.8 }, shadow: { rx: 12, ry: 5 }, variants: 3, light: { z: 26, r: 80, color: '#c43ac4', a: 0.9, flicker: 0.1 }, glint: true },
    spirebroken: { b: (v) => spireSprite(v, true), col: { r: 0.3 }, box: { w: 0.6, d: 0.6 }, variants: 2 },
    lavavent: { b: () => ventSprite(), col: { r: 0.4 }, box: { w: 0.8, d: 0.8 }, light: { z: 4, r: 55, color: '#ff7a2a', a: 0.9, flicker: 0.25 }, fire: { z: 2, size: 0.55 } },
    burnedcart: { b: () => burnedCartSprite(), col: { w: 1.6, d: 0.9 }, box: { w: 1.6, d: 0.9 }, shadow: { rx: 18, ry: 6 } },
    ashgate: { b: () => ashGateSprite(false), col: { w: 10, d: 3 }, box: { w: 10, d: 3, h: 80 }, light: { z: 18, r: 140, color: '#c43ac4', a: 1, flicker: 0.08 } },
    ashgateopen: { b: () => ashGateSprite(true), col: { w: 10, d: 3 }, box: { w: 10, d: 3, h: 80 }, light: { z: 10, r: 90, color: '#9a94b0', a: 0.6 } },
    keepgate: { b: () => ashGateSprite(false, 'keep'), col: { w: 10, d: 3 }, box: { w: 10, d: 3, h: 80 }, light: { z: 18, r: 120, color: '#6a7ad0', a: 0.9, flicker: 0.08 } },
    keepgateopen: { b: () => ashGateSprite(true, 'keep'), col: { w: 10, d: 3 }, box: { w: 10, d: 3, h: 80 } },
    beacon: { b: () => beaconSprite(false), col: { r: 0.6 }, box: { w: 1.2, d: 1.2, h: 70 }, shadow: { rx: 16, ry: 6 }, beacon: true },
    beaconlit: { b: () => beaconSprite(true), col: { r: 0.6 }, box: { w: 1.2, d: 1.2, h: 70 }, shadow: { rx: 16, ry: 6 }, beacon: true, light: { z: 64, r: 180, color: '#ffb04a', a: 1, flicker: 0.12 }, fire: { z: 62, size: 2.4 } },
    deadbrazier: { b: () => brazierSprite(true), col: { w: 1, d: 1 }, box: { w: 1, d: 1 } },
    emberbrazier: { b: () => brazierSprite(), col: { w: 1, d: 1 }, box: { w: 1, d: 1 }, light: { z: 22, r: 100, color: '#ff9a3a', a: 1, flicker: 0.15 }, fire: { z: 20, size: 1.3 } },
    coldhearth: { b: () => brazierSprite(true), col: { w: 1, d: 1 }, box: { w: 1, d: 1 } },
    throne: { b: () => throneSprite(), col: { w: 1.2, d: 1 }, box: { w: 1.2, d: 1, h: 50 }, shadow: { rx: 14, ry: 5 } },
    coffin: { b: (v) => coffinSprite(v), col: { w: 0.9, d: 2 }, box: { w: 0.9, d: 2 }, shadow: { rx: 16, ry: 6 }, variants: 2 },
    candles: { b: (v) => candlesSprite(v), box: { w: 0.4, d: 0.4 }, variants: 3, light: { z: 8, r: 40, color: '#ffc45a', a: 0.75, flicker: 0.12 }, fire: { z: 8, size: 0.22 } },
    soulbrazier: { b: () => brazierSprite(), col: { w: 1, d: 1 }, box: { w: 1, d: 1 }, light: { z: 22, r: 100, color: '#4aa8ff', a: 1, flicker: 0.12 }, fire: { z: 20, size: 1.2, cols: ['#1a3a9a', '#2a7ad0', '#6ad8ff', '#e8fbff'] } },
    tomb: { b: (v) => tombSprite(v), col: { r: 0.25 }, box: { w: 0.5, d: 0.3 }, shadow: { rx: 7, ry: 3 }, variants: 4 },
    cactus: { b: (v) => cactusSprite('big', v), col: { r: 0.22 }, box: { w: 0.45, d: 0.45 }, shadow: { rx: 8, ry: 3 }, variants: 3 },
    cactussmall: { b: (v) => cactusSprite('small', v), col: { r: 0.2 }, box: { w: 0.4, d: 0.4 }, shadow: { rx: 5, ry: 2 }, variants: 2 },
    redrock: { b: (v) => rockSprite('red', v), col: { r: 0.25 }, box: { w: 0.5, d: 0.5 }, shadow: { rx: 7, ry: 3 }, variants: 3 },
    redboulder: { b: (v) => rockSprite('redbig', v), col: { r: 0.45 }, box: { w: 0.9, d: 0.9 }, shadow: { rx: 14, ry: 5 }, variants: 3 },
    goldore: { b: (v) => rockSprite('gold', v), col: { r: 0.45 }, box: { w: 0.9, d: 0.9 }, shadow: { rx: 14, ry: 5 }, variants: 3, glint: true },
    minecart: { b: () => minecartSprite(true), col: { w: 0.9, d: 0.6 }, box: { w: 0.9, d: 0.6 }, shadow: { rx: 11, ry: 4 } },
    minecartempty: { b: () => minecartSprite(false), col: { w: 0.9, d: 0.6 }, box: { w: 0.9, d: 0.6 }, shadow: { rx: 11, ry: 4 } },
    watertower: { b: () => waterTowerSprite(), col: { r: 0.9 }, box: { w: 1.8, d: 1.8, h: 70 }, shadow: { rx: 22, ry: 9 } },
    torch: { b: () => torchSprite(), col: { r: 0.12 }, box: { w: 0.25, d: 0.25 }, light: { z: 28, r: 70, color: '#ff9a3a', a: 0.95, flicker: 0.18 }, fire: { z: 28, size: 0.45 } },
    cowskull: { b: () => cowSkullSprite(), box: { w: 0.4, d: 0.3 } },
    weaponrack: { b: () => weaponRackSprite(), col: { w: 1.1, d: 0.3 }, box: { w: 1.1, d: 0.3 } },
    goldstatue: { b: () => goldStatueSprite(), col: { w: 0.85, d: 0.85 }, box: { w: 0.85, d: 0.85, h: 60 }, shadow: { rx: 14, ry: 5 }, glint: true, light: { z: 30, r: 60, color: '#ffd34a', a: 0.5 } },
    portcullis: { b: () => portcullisSprite(false), col: { w: 2.6, d: 0.3 }, box: { w: 2.6, d: 0.3, h: 40 } },
    portcullisopen: { b: () => portcullisSprite(true), col: null, box: { w: 2.6, d: 0.3, h: 40 } },
    mineshaft: { b: () => mineShaftSprite(), col: { w: 2.6, d: 1, oy: 0.5 }, box: { w: 2.6, d: 1, oy: 0.5, h: 44 }, light: { z: 20, r: 40, color: '#ffc45a', a: 0.7, night: true, flicker: 0.1 } },
    colgate: { b: () => colGateSprite(), col: { w: 5.2, d: 2.6, oy: 1.5 }, box: { w: 5.2, d: 2.6, oy: 1.5, h: 70 }, light: { z: 30, r: 110, color: '#ff8a3a', a: 0.9, flicker: 0.12 } },
    witchpot: { b: () => cauldronSprite(), col: { r: 0.35 }, box: { w: 0.6, d: 0.6 }, light: { z: 2, r: 40, color: '#7ae04a', a: 0.7, flicker: 0.2 }, steam: true },
  };

  function get(type, v = 0) {
    const def = DEF[type];
    if (!def) throw new Error('Unknown prop ' + type);
    const vv = (v || 0) % (def.variants || 1);
    const key = type + ':' + vv;
    let s = cache.get(key);
    if (!s) { s = def.b(vv); cache.set(key, s); }
    return s;
  }
  function getBuilding(opts) {
    const key = 'bld:' + JSON.stringify(opts);
    let s = cache.get(key);
    if (!s) { s = buildingSprite(opts); cache.set(key, s); }
    return s;
  }

  return { DEF, get, getBuilding, rugDecal, PAL };
})();
