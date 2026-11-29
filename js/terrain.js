// ============================================================================
// terrain.js — tile types + per-pixel "shader" terrain prerendering
// ============================================================================
'use strict';

const T = {
  VOID: 0, GRASS: 1, FOREST: 2, MEADOW: 3, DIRT: 4, COBBLE: 5, SAND: 6, FARM: 7,
  WATER: 8, DEEP: 9, STONE: 10, WOOD: 11, MOSS: 12, ROCK: 13, BRIDGE: 14, PLAZA: 15, CAVE: 16, ASH: 17,
  LAVA: 18, SCORCH: 19, OBSIDIAN: 20, REDROCK: 21, ARENA: 22,
};

const Terrain = (() => {
  const P = (arr) => arr.map((h) => U.hexToRgb(h));
  // palettes: [deep, dark, base, light, highlight, ...extras]
  const TDEF = [];
  const def = (id, o) => { TDEF[id] = Object.assign({ id, walk: true, prio: 3, step: 'dirt', side: 'dirt', tufts: 0, z: 0 }, o); };
  def(T.VOID, { name: 'void', walk: false, prio: -1 });
  def(T.GRASS, { name: 'grass', pal: P(['#2f7a3c', '#43993f', '#56b14a', '#72c955', '#a2e36a']), prio: 6, step: 'grass', tufts: 0.9, sh: 'grass', lip: true });
  def(T.FOREST, { name: 'forest floor', pal: P(['#174f3d', '#1f6a4c', '#2a8559', '#3fa36c', '#6cc988']), prio: 6, step: 'grass', tufts: 1.2, sh: 'grass', lip: true, seed: 3 });
  def(T.MEADOW, { name: 'meadow', pal: P(['#3a8a3a', '#4fa645', '#66bd50', '#86d35c', '#b4ea72', '#ff6fae', '#ffe066', '#ffffff', '#b98bff', '#ff8a4c']), prio: 6, step: 'grass', tufts: 1.1, sh: 'meadow', lip: true, seed: 5 });
  def(T.DIRT, { name: 'dirt', pal: P(['#6e4b30', '#8d6440', '#a97b52', '#c79868', '#dcb282']), prio: 3, step: 'dirt', sh: 'dirt' });
  def(T.COBBLE, { name: 'cobblestone', pal: P(['#3f3f52', '#5d6074', '#7f8297', '#a2a5b9', '#c8cadb', '#8b8499', '#787a8f']), prio: 4, step: 'stone', sh: 'cobble', side: 'rock' });
  def(T.SAND, { name: 'sand', pal: P(['#a8874f', '#c4a465', '#dcc283', '#ecd8a0', '#f8ecc4']), prio: 2, step: 'dirt', sh: 'sand' });
  def(T.FARM, { name: 'farmland', pal: P(['#3f2818', '#5c3b24', '#744c2e', '#8f603b', '#a8774c']), prio: 2, step: 'dirt', sh: 'farm' });
  def(T.WATER, { name: 'water', pal: P(['#16508f', '#1f6fb0', '#2a8ccc', '#4cb2e6', '#a6ecff']), walk: false, prio: 0.6, step: 'water', sh: 'water', z: -5, liquid: true });
  def(T.DEEP, { name: 'deep water', pal: P(['#0f3a78', '#16509a', '#2170b8', '#3a8ed0', '#8cd4f4']), walk: false, prio: 0.3, sh: 'water', z: -5, liquid: true });
  def(T.STONE, { name: 'stone', pal: P(['#2c2840', '#3d3854', '#504a6a', '#665f84', '#8a83a8']), prio: 4, step: 'stone', sh: 'stone', side: 'rock' });
  def(T.WOOD, { name: 'wood floor', pal: P(['#4a2b18', '#6e4426', '#8f5a32', '#a96d3e', '#c98a52']), prio: 4, step: 'wood', sh: 'wood', side: 'wood' });
  def(T.MOSS, { name: 'moss', pal: P(['#1e4a3a', '#2a6248', '#387a52', '#4f9660', '#7cc07a']), prio: 5, step: 'grass', tufts: 0.5, sh: 'grass', lip: true, seed: 9 });
  def(T.ROCK, { name: 'rock', pal: P(['#3a334c', '#544c68', '#6c6484', '#8a82a2', '#aaa3c2']), prio: 4, step: 'stone', sh: 'stone', side: 'rock', seed: 2 });
  def(T.BRIDGE, { name: 'bridge', pal: P(['#3e2616', '#5e3a20', '#86552e', '#a46c3c', '#c08850']), prio: 1, step: 'wood', sh: 'bridge', side: 'wood', z: 0 });
  def(T.PLAZA, { name: 'plaza', pal: P(['#5b5550', '#857c72', '#a59a8c', '#bdb2a2', '#d6ccbb']), prio: 4, step: 'stone', sh: 'plaza', side: 'rock' });
  def(T.CAVE, { name: 'cave floor', pal: P(['#16121f', '#221c30', '#2f2742', '#3e3556', '#5a4f7a', '#6ff0ff']), prio: 4, step: 'stone', sh: 'cave', side: 'rock' });
  def(T.ASH, { name: 'ash', pal: P(['#241c1c', '#352828', '#4a3634', '#644842', '#ff7a3a']), prio: 4, step: 'dirt', sh: 'stone', side: 'rock' });
  def(T.LAVA, { name: 'lava', pal: P(['#6a1408', '#b4300c', '#f05a14', '#ffa02a', '#fff0a0', '#2a1614', '#4a2620']), walk: false, prio: 0.5, sh: 'lava', z: -4, liquid: true, lava: true });
  def(T.SCORCH, { name: 'scorched grass', pal: P(['#2a2418', '#3e3424', '#56462c', '#706038', '#ff8a3a']), prio: 6, step: 'grass', tufts: 0.5, sh: 'scorch', lip: true });
  def(T.OBSIDIAN, { name: 'obsidian', pal: P(['#120c1a', '#1e1628', '#2c2238', '#443656', '#9a7ad0']), prio: 4, step: 'stone', sh: 'stone', side: 'rock', seed: 6 });
  def(T.REDROCK, { name: 'red rock', pal: P(['#6a2a18', '#8e3e22', '#b0582e', '#cc7a42', '#e8a466']), prio: 4, step: 'stone', sh: 'redrock', side: 'redrock' });
  def(T.ARENA, { name: 'arena sand', pal: P(['#8a6a44', '#a8845a', '#c4a070', '#dcbc8a', '#f0d8a8', '#7a2a24']), prio: 2.5, step: 'dirt', sh: 'arena', side: 'redrock' });

  const SIDES = {
    dirt: { L: P(['#4a2f1c', '#6e4a2e', '#8c6240', '#a87a52']), R: P(['#36210f', '#553621', '#6e4a2e', '#86603e']) },
    rock: { L: P(['#3a3350', '#564e6e', '#6f6890', '#8a84a8']), R: P(['#28223a', '#3d3654', '#544c6c', '#6a6488']) },
    wood: { L: P(['#3e2414', '#5e3a20', '#7a4c2a', '#94603a']), R: P(['#2c180c', '#472a16', '#5e3a20', '#744a2a']) },
    wall: { L: P(['#4d4660', '#6e6788', '#8a84a6', '#a8a2c2']), R: P(['#37314a', '#524b6a', '#6b6488', '#857ea2']) },
    redrock: { L: P(['#6a2a18', '#9a4626', '#c06434', '#dc8a4e']), R: P(['#4a1c10', '#6e3018', '#8e4422', '#aa5a30']) },
  };

  const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
  const frac = (v) => v - Math.floor(v);
  const H = U.hash2;
  const N = U.valueNoise;

  // ---------------------------------------------------------------- shaders
  // return [r,g,b] for world point (x,y) and pixel (px,py)
  function shadeTop(d, x, y, px, py) {
    const p = d.pal, s = d.seed || 0;
    switch (d.sh) {
      case 'grass': case 'meadow': {
        const n = U.fbm(x * 0.22, y * 0.22, 11 + s, 3);
        let i = n < 0.36 ? 1 : n > 0.64 ? 3 : 2;
        const n2 = N(x * 1.3, y * 1.3, 40 + s);
        if (n2 > 0.78 && i < 3) i++;
        if (H(px, py + 1, 3 + s) < 0.07) i = Math.min(4, i + 1);
        else if (H(px, py, 3 + s) < 0.07) i = Math.max(0, i - 1);
        if (d.sh === 'meadow') {
          const f = H(px, py, 77);
          if (f < 0.035) {
            const c = 5 + Math.floor(H(Math.floor(x * 3), Math.floor(y * 3), 12) * 5);
            return p[c];
          }
        }
        return p[i];
      }
      case 'lava': {
        const crust = U.fbm(x * 0.6, y * 0.6, 141, 3);
        if (crust > 0.64) return p[crust > 0.72 ? 5 : 6];
        const n = U.fbm(x * 0.45, y * 0.45, 142, 3);
        let i = n < 0.4 ? 1 : n > 0.62 ? 3 : 2;
        const v = Math.abs(U.fbm(x * 1.2, y * 1.2, 143, 2) - 0.5);
        if (v < 0.03) i = 4; else if (v < 0.06) i = Math.min(4, i + 1);
        if (crust > 0.6) i = 0;
        return p[i];
      }
      case 'redrock': {
        // layered sandstone: wavy strata bands + scattered pebbles
        const band = Math.floor((x * 0.35 + y * 0.9 + U.fbm(x * 0.15, y * 0.15, 161, 2) * 3) * 1.6);
        let i = [2, 3, 2, 1, 2, 3][((band % 6) + 6) % 6];
        const n = U.fbm(x * 0.5, y * 0.5, 162, 3);
        if (n > 0.66) i = Math.min(4, i + 1); else if (n < 0.32) i = Math.max(0, i - 1);
        const cr = Math.abs(U.fbm(x * 0.8, y * 0.8, 163, 2) - 0.5);
        if (cr < 0.015) i = 0;
        if (H(px, py, 164) < 0.03) i = Math.min(4, i + 1);
        else if (H(px, py + 1, 164) < 0.03) i = Math.max(0, i - 1);
        return p[i];
      }
      case 'arena': {
        // raked sand with old stains
        const n = U.fbm(x * 0.35, y * 0.35, 171, 3);
        let i = n < 0.4 ? 1 : n > 0.62 ? 3 : 2;
        const rake = Math.sin((x + y) * 6 + n * 3);
        if (rake > 0.9) i = Math.min(4, i + 1); else if (rake < -0.93) i = Math.max(0, i - 1);
        if (U.fbm(x * 0.6, y * 0.6, 172, 2) > 0.72 && H(px, py, 173) < 0.5) return p[5];
        if (H(px, py, 174) < 0.025) i = 0;
        return p[i];
      }
      case 'scorch': {
        const n = U.fbm(x * 0.25, y * 0.25, 151, 3);
        let i = n < 0.38 ? 1 : n > 0.62 ? 3 : 2;
        if (H(px, py + 1, 152) < 0.06) i = Math.min(3, i + 1);
        else if (H(px, py, 152) < 0.07) i = Math.max(0, i - 1);
        if (H(px, py, 153) < 0.004) i = 4;
        return p[i];
      }
      case 'dirt': {
        const n = U.fbm(x * 0.4, y * 0.4, 21, 3);
        let i = n < 0.4 ? 1 : n > 0.62 ? 3 : 2;
        if (H(px, py, 5) < 0.035) i = 0;
        else if (H(px, py + 1, 5) < 0.035) i = 4;
        else if (H(px, py, 6) < 0.05) i = Math.max(1, i - 1);
        return p[i];
      }
      case 'sand': {
        const n = U.fbm(x * 0.35, y * 0.35, 31, 3);
        let i = n < 0.42 ? 1 : n > 0.62 ? 3 : 2;
        const r = Math.sin((x * 0.8 + y * 1.6) * 3 + n * 4);
        if (r > 0.93) i = Math.min(4, i + 1);
        if (H(px, py, 8) < 0.03) i = 0;
        return p[i];
      }
      case 'farm': {
        const f = frac(y * 3 + N(x * 2, y * 2, 3) * 0.25);
        let i = f < 0.28 ? 1 : f < 0.4 ? 0 : f > 0.82 ? 3 : 2;
        if (H(px, py, 9) < 0.04) i = Math.min(4, i + 1);
        return p[i];
      }
      case 'water': {
        const n = U.fbm(x * 0.5, y * 0.5, 51, 3);
        let i = n < 0.36 ? 1 : n > 0.66 ? 3 : 2;
        const c = N(x * 2.2, y * 2.2, 52);
        if (c > 0.82) i = 3;
        if (H(px, py, 10) < 0.01) i = 4;
        return p[i];
      }
      case 'stone': case 'cave': {
        const n = U.fbm(x * 0.5, y * 0.5, 61 + s, 3);
        let i = n < 0.38 ? 1 : n > 0.64 ? 3 : 2;
        const r = Math.abs(U.fbm(x * 0.9, y * 0.9, 62, 3) - 0.5);
        if (r < 0.018) i = 0;
        else if (r < 0.03) i = Math.max(0, i - 1);
        if (H(px, py, 11) < 0.03) i = Math.min(4, i + 1);
        if (d.sh === 'cave' && H(px, py, 13) < 0.004) return p[5];
        return p[i];
      }
      case 'cobble': {
        const sx = x * 3.4, sy = y * 3.4;
        const cx = Math.floor(sx), cy = Math.floor(sy);
        let d1 = 9, d2 = 9, best = 0, bx = 0, by = 0;
        for (let oy = -1; oy <= 1; oy++) for (let ox = -1; ox <= 1; ox++) {
          const gx = cx + ox, gy = cy + oy;
          const fx = gx + 0.2 + H(gx, gy, 71) * 0.6, fy = gy + 0.2 + H(gx, gy, 72) * 0.6;
          const dd = (sx - fx) * (sx - fx) + (sy - fy) * (sy - fy);
          if (dd < d1) { d2 = d1; d1 = dd; best = H(gx, gy, 73); bx = sx - fx; by = sy - fy; } else if (dd < d2) d2 = dd;
        }
        const edge = Math.sqrt(d2) - Math.sqrt(d1);
        if (edge < 0.1) return p[0];
        if (edge < 0.18) return p[1];
        let i = best < 0.3 ? 5 : best < 0.55 ? 2 : best < 0.8 ? 6 : 3;
        if (bx + by < -0.35 && edge > 0.25) i = 3;
        if (bx + by < -0.5 && edge > 0.3) i = 4;
        return p[i];
      }
      case 'plaza': {
        const gx = Math.floor(x * 2), gy = Math.floor(y * 2);
        const fx = frac(x * 2), fy = frac(y * 2);
        if (fx < 0.06 || fy < 0.06) return p[0];
        if (fx < 0.12 || fy < 0.12) return p[1];
        const v = H(gx, gy, 81);
        let i = v < 0.3 ? 1 : v < 0.75 ? 2 : 3;
        if (fx > 0.9 || fy > 0.9) i = Math.min(4, i + 1);
        const cr = Math.abs(N(x * 5, y * 5, 82) - 0.5);
        if (cr < 0.02 && v > 0.6) i = 0;
        if (H(px, py, 83) < 0.03) i = Math.max(0, i - 1);
        return p[i];
      }
      case 'wood': {
        const row = Math.floor(y * 4);
        const fy = frac(y * 4);
        if (fy < 0.1) return p[0];
        const off = H(row, 0, 91);
        const fx = frac(x * 0.8 + off);
        if (fx < 0.03) return p[0];
        const g = N(x * 6, row * 3.1, 92);
        let i = g < 0.35 ? 1 : g > 0.7 ? 3 : 2;
        if (fy > 0.85) i = Math.max(1, i - 1);
        if (fy > 0.1 && fy < 0.2) i = Math.min(4, i + 1);
        if (fx > 0.03 && fx < 0.06 && fy > 0.4 && fy < 0.6) return p[0];
        return p[i];
      }
      case 'bridge': {
        const fx = frac(x * 5);
        if (fx < 0.12) return p[0];
        const g = N(x * 5, y * 8, 95);
        let i = g < 0.35 ? 1 : g > 0.7 ? 3 : 2;
        if (fx > 0.85) i = 1;
        if (fx > 0.12 && fx < 0.24) i = 4;
        return p[i];
      }
    }
    return p[2];
  }

  // Side face shader. face 'L' | 'R'. s = world coord along the edge, zAbs = absolute z (px), depth = px below top edge
  function shadeSide(sideKey, face, topDef, s, zAbs, depth, px, py) {
    if (topDef.lip) {
      const lip = 2 + Math.floor(H(px, 0, 19) * 3) + (H(px, 1, 20) < 0.15 ? 3 : 0);
      if (depth < lip) return topDef.pal[depth < 1 ? 2 : 1];
    }
    const pal = SIDES[sideKey][face];
    const band = Math.floor((zAbs + N(s * 3, 0, 41) * 5) / 6);
    let i = (band & 1) ? 1 : 2;
    if (H(band, Math.floor(s * 4), 42) < 0.2) i = 3;
    const n = H(px, py, 43);
    if (n < 0.05) i = 0;
    else if (n < 0.1) i = Math.min(3, i + 1);
    if (sideKey === 'wood' && ((px + (face === 'L' ? 0 : 1)) % 6 === 0)) i = 0;
    return pal[i];
  }

  // ------------------------------------------------------------- utilities
  const ABGR = (c, a = 255) => ((a << 24) | (c[2] << 16) | (c[1] << 8) | c[0]) >>> 0;

  function topZ(map, i, j) {
    const t = map.type(i, j);
    if (t === T.VOID) return -9999;
    return map.height(i, j) * LV + TDEF[t].z;
  }

  // shade a top-face pixel taking neighbor-blend fringes into account
  function topPixel(map, i, j, d, x, y, u, v, px, py) {
    let dd = d;
    if (d.prio >= 1 || d.liquid) {
      const fr = d.liquid ? 0.25 + 0.3 * N(x * 3, y * 3, 98) : 0.1 + 0.2 * N(x * 5, y * 5, 99);
      let bestP = d.prio;
      const tryN = (ni, nj, dist) => {
        if (dist >= fr) return;
        if (map.height(ni, nj) !== map.height(i, j)) return;
        const nd = TDEF[map.type(ni, nj)];
        if (!nd || !nd.sh || nd.prio <= bestP) return;
        if (d.liquid ? nd.liquid : nd.prio >= 1) { bestP = nd.prio; dd = nd; }
      };
      tryN(i - 1, j, u); tryN(i + 1, j, 1 - u); tryN(i, j - 1, v); tryN(i, j + 1, 1 - v);
    }
    return shadeTop(dd, x, y, px, py);
  }

  // Rasterize one tile (top + visible faces) into a Uint32 buffer.
  // tx,ty = top corner of the diamond in buffer coords. faceDepth{L,R} in px (0 = none)
  function rasterTile(buf, bw, bh, map, i, j, tx, ty, zTop, depthL, depthR, voidL, voidR) {
    const t = map.type(i, j);
    const d = TDEF[t];
    // faces
    const sideKey = map.sideOf ? map.sideOf(i, j) || d.side : d.side;
    const doFace = (face, depth, isVoid) => {
      if (depth <= 0) return;
      const x0 = face === 'R' ? tx : tx - 16;
      for (let px = x0; px < x0 + 16; px++) {
        if (px < 0 || px >= bw) continue;
        const cx = px + 0.5 - tx;
        const edgeY = face === 'R' ? ty + 16 - cx / 2 : ty + 16 + cx / 2;
        const s = face === 'R' ? (j + 1 - cx / 16) : (i + 1 + cx / 16);
        const yStart = Math.ceil(edgeY - 0.5);
        const yEnd = Math.ceil(edgeY + depth - 0.5);
        for (let py = yStart; py < yEnd; py++) {
          if (py < 0 || py >= bh) continue;
          const dep = py + 0.5 - edgeY;
          if (isVoid) {
            const fade = (dep - 26) / 80;
            if (fade > 0) {
              const th = (BAYER[(py & 3) * 4 + (px & 3)] + 0.5) / 16;
              if (fade > th) continue;
            }
          }
          let c = shadeSide(sideKey, face, d, s, zTop - dep, dep, px, py);
          if (isVoid && dep > 20) {
            // darken + tint toward abyss haze
            const k = Math.min(0.55, (dep - 20) / 120);
            c = [c[0] * (1 - k) + 40 * k, c[1] * (1 - k) + 30 * k, c[2] * (1 - k) + 80 * k];
            c = [c[0] | 0, c[1] | 0, c[2] | 0];
          }
          buf[py * bw + px] = ABGR(c);
        }
      }
    };
    doFace('L', depthL, voidL);
    doFace('R', depthR, voidR);
    // top diamond
    for (let py = ty; py < ty + 16; py++) {
      if (py < 0 || py >= bh) continue;
      const pyc = py + 0.5 - ty;
      for (let px = tx - 16; px < tx + 16; px++) {
        if (px < 0 || px >= bw) continue;
        const pxc = px + 0.5 - tx;
        const u = (pxc / 16 + pyc / 8) / 2, v = (pyc / 8 - pxc / 16) / 2;
        if (u <= 0 || u >= 1 || v <= 0 || v >= 1) continue;
        const c = topPixel(map, i, j, d, i + u, j + v, u, v, px, py);
        buf[py * bw + px] = ABGR(c);
      }
    }
  }

  // ------------------------------------------------------- ground prerender
  const VOID_DEPTH = 112;
  function buildGround(map) {
    const W = map.w, Hh = map.h;
    const ox = Hh * HW + 16, oy = 48;
    const bw = (W + Hh) * HW + 32, bh = (W + Hh) * HH + oy + VOID_DEPTH + 24;
    const cv = Px.canvas(bw, bh);
    const img = cv.ctx.createImageData(bw, bh);
    const buf = new Uint32Array(img.data.buffer);
    // back to front by diagonal
    for (let s = 0; s <= W + Hh - 2; s++) {
      for (let i = Math.max(0, s - Hh + 1); i <= Math.min(W - 1, s); i++) {
        const j = s - i;
        const t = map.type(i, j);
        if (t === T.VOID) continue;
        if (map.height(i, j) > 0) continue; // elevated columns are separate objects
        const z = topZ(map, i, j);
        const zr = topZ(map, i + 1, j), zl = topZ(map, i, j + 1);
        const voidR = zr < -999, voidL = zl < -999;
        const depthR = voidR ? VOID_DEPTH : Math.max(0, z - zr);
        const depthL = voidL ? VOID_DEPTH : Math.max(0, z - zl);
        const tx = ox + isoX(i, j), ty = oy + isoY(i, j, z);
        rasterTile(buf, bw, bh, map, i, j, tx, ty, z, depthL, depthR, voidL, voidR);
      }
    }
    cv.ctx.putImageData(img, 0, 0);
    return { canvas: cv, ox, oy };
  }

  // elevated column sprite for tile (i,j); anchor = screen pos of tile's top corner at z=0
  function buildColumn(map, i, j) {
    const z = topZ(map, i, j);
    const zr = topZ(map, i + 1, j), zl = topZ(map, i, j + 1);
    const voidR = zr < -999, voidL = zl < -999;
    const depthR = voidR ? z + VOID_DEPTH : Math.max(0, z - zr);
    const depthL = voidL ? z + VOID_DEPTH : Math.max(0, z - zl);
    const hgt = 16 + Math.max(depthL, depthR) + 2;
    const cw = 32, ch = hgt;
    const cv = Px.canvas(cw, ch);
    const img = cv.ctx.createImageData(cw, ch);
    const buf = new Uint32Array(img.data.buffer);
    rasterTile(buf, cw, ch, map, i, j, 16, 0, z, Math.max(depthL, 0), Math.max(depthR, 0), voidL, voidR);
    cv.ctx.putImageData(img, 0, 0);
    // anchor: tile top corner at z=0 is (16, z) inside the canvas
    return { canvas: cv, ax: 16, ay: z };
  }

  // ------------------------------------------------ animated ground effects
  // grass tufts that sway + water glints
  function buildTufts(map) {
    const tufts = [];
    const rng = new U.RNG(map.seed * 7 + 1);
    for (let j = 0; j < map.h; j++) for (let i = 0; i < map.w; i++) {
      const d = TDEF[map.type(i, j)];
      if (!d || !d.tufts || map.height(i, j) !== 0 || map.noTuft(i, j)) continue;
      const n = Math.floor(d.tufts * 1.3 + rng.next() * 1.8);
      for (let k = 0; k < n; k++) {
        const u = 0.15 + rng.next() * 0.7, v = 0.15 + rng.next() * 0.7;
        const x = i + u, y = j + v;
        const pal = d.pal;
        tufts.push({
          x, y, sx: Math.round(isoX(x, y)), sy: Math.round(isoY(x, y, 0)),
          h: 2 + Math.floor(rng.next() * 3), c1: pal[1], c2: pal[3], c3: pal[4],
          ph: rng.next() * 6.28, bend: 0,
          flower: d.sh === 'meadow' && rng.next() < 0.25 ? pal[5 + Math.floor(rng.next() * 5)] : null,
        });
      }
    }
    tufts.sort((a, b) => a.sy - b.sy);
    tufts.forEach((t) => {
      t.css1 = `rgb(${t.c1})`; t.css2 = `rgb(${t.c2})`; t.css3 = `rgb(${t.c3})`;
      if (t.flower) t.cssF = `rgb(${t.flower})`;
    });
    return tufts;
  }

  function buildWater(map) {
    const list = [];
    for (let j = 0; j < map.h; j++) for (let i = 0; i < map.w; i++) {
      const t = map.type(i, j);
      if (!TDEF[t] || !TDEF[t].liquid) continue;
      const land = (a, b) => { const tt = map.type(a, b); return tt !== T.VOID && !TDEF[tt].liquid && tt !== T.BRIDGE; };
      list.push({ i, j, sx: isoX(i, j), sy: isoY(i, j, TDEF[t].z), edges: [land(i - 1, j), land(i, j - 1), land(i + 1, j), land(i, j + 1)], deep: t === T.DEEP, lava: !!TDEF[t].lava });
    }
    return list;
  }

  // lower-bound binary search by sy
  function lb(arr, v) { let lo = 0, hi = arr.length; while (lo < hi) { const m = (lo + hi) >> 1; if (arr[m].sy < v) lo = m + 1; else hi = m; } return lo; }

  // batched by color: one path + fill per color instead of a fillStyle change per blade
  const batches = new Map();
  function addRect(css, x, y, w, h) { let b = batches.get(css); if (!b) { b = []; batches.set(css, b); } b.push(x, y, w, h); }
  function drawTufts(ctx, tufts, camX, camY, vw, vh, time, wind, pushers) {
    for (const b of batches.values()) b.length = 0;
    const x0 = camX - 8, x1 = camX + vw + 8;
    let k = lb(tufts, camY - 6);
    const yEnd = camY + vh + 6;
    const ph = time * 2.2;
    for (; k < tufts.length; k++) {
      const t = tufts[k];
      if (t.sy > yEnd) break;
      if (t.sx < x0 || t.sx > x1) continue;
      let bend = 0;
      for (let p = 0; p < pushers.length; p++) {
        const e = pushers[p];
        const dx = t.x - e.x, dy = t.y - e.y;
        if (dx * dx + dy * dy < 0.36) bend += (dx - dy) > 0 ? 2 : -2;
      }
      if (bend !== t.bend) t.bend = U.approach(t.bend, bend, 0.5);
      const sway = Math.sin(ph + t.ph + t.x * 0.6) * wind + t.bend;
      const sx = t.sx - camX, sy = t.sy - camY;
      const s6 = Math.round(sway * 0.6), s4 = Math.round(sway * 0.4);
      addRect(t.css1, sx, sy - 1, 1, 2);
      addRect(t.css2, sx + s6, sy - t.h, 1, t.h - 1);
      addRect(t.css2, sx + 1 + s4, sy - t.h + 2, 1, t.h - 2);
      if (t.flower) { addRect(t.cssF, sx + s6 + s4, sy - t.h - 1, 1, 1); addRect(t.cssF, sx + s6 + s4 + 1, sy - t.h, 1, 1); }
      else addRect(t.css3, sx + s6 + s4, sy - t.h, 1, 1);
    }
    for (const [css, b] of batches) {
      if (!b.length) continue;
      ctx.fillStyle = css;
      ctx.beginPath();
      for (let i = 0; i < b.length; i += 4) ctx.rect(b[i], b[i + 1], b[i + 2], b[i + 3]);
      ctx.fill();
    }
  }

  function drawWaterFX(ctx, water, camX, camY, vw, vh, time) {
    for (const w of water) {
      const sx = w.sx - camX, sy = w.sy - camY;
      if (sx < -20 || sx > vw + 20 || sy < -20 || sy > vh + 20) continue;
      // moving glints
      for (let k = 0; k < 2; k++) {
        const ph = U.hash2(w.i, w.j, k + 3) * 6.28;
        const a = Math.sin(time * 1.7 + ph);
        if (a < 0.55) continue;
        const u = U.hash2(w.i, w.j, k + 5) * 0.7 + 0.15, v = U.hash2(w.i, w.j, k + 7) * 0.7 + 0.15;
        const drift = ((time * 0.15 + ph) % 1) * 0.2;
        const gx = sx + (u - v + drift) * 16, gy = sy + (u + v) * 8;
        ctx.fillStyle = w.lava ? (a > 0.85 ? '#fff4c0' : '#ffb02a') : a > 0.85 ? '#ffffff' : '#a6ecff';
        ctx.fillRect(Math.round(gx), Math.round(gy), a > 0.8 ? 3 : 2, 1);
      }
      // shore foam (lava: a hot glowing rim)
      const fa = 0.55 + 0.45 * Math.sin(time * 2.4 + w.i * 0.7 + w.j * 1.3);
      ctx.fillStyle = w.lava ? `rgba(255,210,90,${0.7 * fa})` : `rgba(230,250,255,${0.55 * fa})`;
      const e = w.edges;
      const off = Math.round(Math.sin(time * 2 + w.i + w.j) * 1);
      for (let q = 0; q < 8; q++) {
        if (e[0]) ctx.fillRect(Math.round(sx - 16 + q * 2 + 1), Math.round(sy + 8 - q - 1 + off * 0 + 1), 2, 1); // -x edge: left->top
        if (e[1]) ctx.fillRect(Math.round(sx + q * 2), Math.round(sy + q + 1), 2, 1); // -y edge: top->right
      }
      if (e[2]) for (let q = 0; q < 8; q++) ctx.fillRect(Math.round(sx + 14 - q * 2 - 1 + off), Math.round(sy + 8 + q), 2, 1);
      if (e[3]) for (let q = 0; q < 8; q++) ctx.fillRect(Math.round(sx - 16 + q * 2 + 1 - off), Math.round(sy + 8 + q - 1), 2, 1);
    }
  }

  return { TDEF, buildGround, buildColumn, buildTufts, buildWater, drawTufts, drawWaterFX, topZ, VOID_DEPTH };
})();
