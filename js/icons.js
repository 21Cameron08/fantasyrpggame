// ============================================================================
// icons.js — procedural 16x16 pixel-art item icons (weapons, armor, trinkets,
// consumables / quest items). Self-contained classic script; defines `Icons`.
//
//   Icons.get(spec)     -> HTMLCanvasElement 16x16, transparent bg (cached)
//   Icons.dataURL(spec) -> cached data URL of the same canvas
//   Icons.WEAPON_TYPES / Icons.ARMOR_STYLES / Icons.ITEM_IDS
//
// WEAPON ORIENTATION CONVENTION (the engine rotates weapon icons in-hand):
//   grip (hand position) = pixel (3,12). The weapon extends from the grip along
//   the 45deg diagonal toward the top-right corner (15,0); the pommel / butt
//   end sits toward the bottom-left (0,15). Axe / hammer / halberd / scythe
//   heads sit near the top-right end, perpendicular to the shaft. In the
//   internal (a,s) frame used below:  a = x - y + 9  (0 at the grip, grows
//   toward the tip; (15,0) is a=24)  and  s = x + y  (15 on the shaft axis,
//   smaller = upper-left side, larger = lower-right side).
// ============================================================================
'use strict';

const Icons = (() => {
  const N = 16;
  const OUTLINE = '#1a1022';

  // ------------------------------------------------------------------ color
  function parseHex(h) {
    if (typeof h !== 'string') return null;
    let s = h.trim().replace(/^#/, '');
    if (s.length === 3 || s.length === 4) s = s.slice(0, 3).split('').map((c) => c + c).join('');
    if (s.length === 8) s = s.slice(0, 6);
    if (!/^[0-9a-fA-F]{6}$/.test(s)) return null;
    const n = parseInt(s, 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }
  function toHex(r, g, b) {
    const c = (v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0');
    return '#' + c(r) + c(g) + c(b);
  }
  function col(h, fallback) {
    const p = parseHex(h);
    return p ? toHex(p[0], p[1], p[2]) : fallback;
  }
  function mix(a, b, t) {
    const p = parseHex(a) || [128, 128, 128], q = parseHex(b) || [128, 128, 128];
    return toHex(p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t, p[2] + (q[2] - p[2]) * t);
  }
  // hue-shifted shading: lights go warm, darks go toward purple
  const lighten = (h, t) => mix(h, '#fff6dc', t);
  const darken = (h, t) => mix(h, '#2a1438', t);
  const tone = (b) => ({ l: lighten(b, 0.38), b, d: darken(b, 0.38) });
  const luma = (h) => { const p = parseHex(h) || [0, 0, 0]; return (0.299 * p[0] + 0.587 * p[1] + 0.114 * p[2]) / 255; };
  // keep a color readable against the near-black outline
  function visible(h, minL) {
    let c = h;
    for (let t = 0.12; luma(c) < minL && t <= 1; t += 0.12) c = mix(h, '#d8c8e8', t);
    return c;
  }
  const tone3 = (l, b, d) => ({ l, b, d });

  // ------------------------------------------------------------------ grid
  // Each cell holds a group key (string). Group palettes map a key either to a
  // flat color string or to {l,b,d} for automatic top-left lighting.
  function Grid(w, h) {
    this.w = w; this.h = h || w;
    this.g = new Array(this.w * this.h).fill(null);
    this.raw = new Array(this.w * this.h).fill(null); // explicit colors (post-shade)
    this.noOutline = new Array(this.w * this.h).fill(false);
  }
  Grid.prototype.in = function (x, y) { return x >= 0 && y >= 0 && x < this.w && y < this.h; };
  Grid.prototype.put = function (x, y, grp) {
    x = Math.round(x); y = Math.round(y);
    if (!this.in(x, y)) return;
    const i = y * this.w + x;
    this.g[i] = grp; this.raw[i] = null;
  };
  Grid.prototype.get = function (x, y) { return this.in(x, y) ? this.g[y * this.w + x] : null; };
  Grid.prototype.clear = function (x, y) { if (this.in(x, y)) { const i = y * this.w + x; this.g[i] = null; this.raw[i] = null; } };

  // shade groups -> color array
  function shade(grid, pal) {
    const out = new Array(grid.w * grid.h).fill(null);
    for (let y = 0; y < grid.h; y++) {
      for (let x = 0; x < grid.w; x++) {
        const i = y * grid.w + x, k = grid.g[i];
        if (k == null) continue;
        let p = pal[k];
        if (p == null) p = '#ff00ff';
        if (typeof p === 'string') { out[i] = p; continue; }
        if (p.chain) { // chainmail ring texture
          const tl = grid.get(x, y - 1) !== k || grid.get(x - 1, y) !== k;
          const br = grid.get(x, y + 1) !== k || grid.get(x + 1, y) !== k;
          const ring = ((x + (y >> 1)) & 1) ^ (y & 1);
          out[i] = br ? p.d : ring ? (tl ? p.l : p.b) : p.m;
          continue;
        }
        const tl = grid.get(x, y - 1) !== k || grid.get(x - 1, y) !== k;
        const br = grid.get(x, y + 1) !== k || grid.get(x + 1, y) !== k;
        out[i] = tl ? p.l : br ? p.d : p.b;
      }
    }
    for (let i = 0; i < out.length; i++) if (grid.raw[i]) out[i] = grid.raw[i];
    return out;
  }
  function outline(grid, colors, oc) {
    const w = grid.w, h = grid.h;
    const res = colors.slice();
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const i = y * w + x;
        if (colors[i]) continue;
        const nb = (xx, yy) => xx >= 0 && yy >= 0 && xx < w && yy < h && colors[yy * w + xx] && !grid.noOutline[yy * w + xx];
        if (nb(x - 1, y) || nb(x + 1, y) || nb(x, y - 1) || nb(x, y + 1)) res[i] = oc || OUTLINE;
      }
    }
    return res;
  }
  function toCanvas(colors, w, h) {
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    const ctx = c.getContext('2d');
    const img = ctx.createImageData(w, h);
    for (let i = 0; i < w * h; i++) {
      const p = colors[i] && parseHex(colors[i]);
      if (!p) continue;
      img.data[i * 4] = p[0]; img.data[i * 4 + 1] = p[1]; img.data[i * 4 + 2] = p[2]; img.data[i * 4 + 3] = 255;
    }
    ctx.putImageData(img, 0, 0);
    return c;
  }
  // stamp an ASCII template (rows of 16 chars; 8-char rows get mirrored)
  function stamp(grid, rows, map, ox, oy) {
    ox = ox || 0; oy = oy || 0;
    for (let y = 0; y < rows.length; y++) {
      let r = rows[y];
      if (r.length <= grid.w / 2) r = r + r.split('').reverse().join('');
      for (let x = 0; x < r.length; x++) {
        const ch = r[x];
        if (ch === '.' || ch === ' ') continue;
        if (ch === '_') { grid.clear(x + ox, y + oy); continue; }
        const k = map ? (map[ch] !== undefined ? map[ch] : ch) : ch;
        if (k != null) grid.put(x + ox, y + oy, k);
      }
    }
  }
  function render(grid, pal, extras) {
    let colors = shade(grid, pal);
    if (extras && extras.pre) extras.pre(colors, grid);
    colors = outline(grid, colors, extras && extras.outline);
    if (extras && extras.post) extras.post(colors, grid);
    return toCanvas(colors, grid.w, grid.h);
  }

  // ====================================================================
  // WEAPONS  (see orientation convention at the top of the file)
  // ====================================================================
  const WEAPON_TYPES = ['sword', 'longsword', 'greatsword', 'dagger', 'katana', 'rapier', 'saber', 'axe', 'battleaxe',
    'mace', 'warhammer', 'spear', 'halberd', 'scythe', 'club', 'cleaver', 'ladle', 'staff',
    'bow', 'longbow', 'crossbow', 'wand', 'trident', 'flail', 'glaive'];

  const A = (a, s) => { const d = a - 9; return [(s + d) / 2, (s - d) / 2]; };
  function pa(g, a, s, grp) { const p = A(a, s); if (Number.isInteger(p[0]) && Number.isInteger(p[1])) g.put(p[0], p[1], grp); }
  function band(g, a0, a1, lo, hi, grp) {
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const a = x - y + 9, s = x + y;
      if (a < a0 || a > a1) continue;
      const L = typeof lo === 'function' ? lo(a) : lo, H = typeof hi === 'function' ? hi(a) : hi;
      if (s >= L && s <= H) g.put(x, y, grp);
    }
  }
  // region in (a,s) given by predicate
  function region(g, pred, grp) {
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) if (pred(x - y + 9, x + y, x, y)) g.put(x, y, grp);
  }
  function disc(g, cx, cy, r, grp) {
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) if ((x - cx) * (x - cx) + (y - cy) * (y - cy) <= r * r) g.put(x, y, grp);
  }
  const pommel = (g, c) => { pa(g, c, 15, 'hilt'); pa(g, c - 1, 14, 'hilt'); pa(g, c - 1, 16, 'hilt'); pa(g, c + 1, 14, 'hilt'); pa(g, c + 1, 16, 'hilt'); };
  const pommelCorner = (g) => { pa(g, -6, 15, 'hilt'); pa(g, -5, 14, 'hilt'); pa(g, -5, 16, 'hilt'); };
  const gemAt = (g, p, a, s) => { if (p.gem) pa(g, a, s, 'gem'); };

  function weaponPalette(p) {
    p = p || {};
    const blade = col(p.blade, '#b4bccb');
    const bladeDark = col(p.bladeDark, darken(blade, 0.42));
    const bladeLight = col(p.bladeLight, lighten(blade, 0.5));
    const hilt = visible(col(p.hilt, '#8a5a32'), 0.24);
    const grip = visible(col(p.grip, '#5a3426'), 0.17);
    const gem = p.gem ? col(p.gem, null) : null;
    const glow = p.glow ? col(p.glow, null) : null;
    return {
      blade, bladeDark, bladeLight, hilt, grip, gem, glow,
      pal: {
        blade: tone3(bladeLight, blade, bladeDark),
        edge: bladeLight,
        shine: lighten(bladeLight, 0.65),
        fuller: mix(blade, bladeDark, 0.75),
        hilt: tone3(lighten(hilt, 0.35), hilt, darken(hilt, 0.4)),
        hiltL: lighten(hilt, 0.45),
        hiltD: darken(hilt, 0.4),
        grip: tone3(lighten(grip, 0.25), grip, darken(grip, 0.4)),
        gripL: lighten(grip, 0.3),
        gripD: darken(grip, 0.35),
        gem: gem ? lighten(gem, 0.1) : '#ff00ff',
        gemL: gem ? lighten(gem, 0.6) : '#ff00ff',
        gemD: gem ? darken(gem, 0.3) : '#ff00ff',
        orbHi: '#ffffff',
        clubL: bladeLight, clubM: mix(blade, bladeLight, 0.45), clubB: blade, clubD: bladeDark,
        orb: tone3(lighten(gem || glow || '#4ec8ff', 0.55), gem || glow || '#4ec8ff', darken(gem || glow || '#4ec8ff', 0.3)),
        soup: tone3(lighten(glow || '#d8862c', 0.3), glow || '#d8862c', darken(glow || '#d8862c', 0.3)),
        carrot: '#ff8a1e', soupHi: '#fff1c0',
        tassel: tone(gem || '#d8343c'),
        wood: tone3('#b07a48', '#8a5a32', '#5a3624'),
        nail: '#e8ecf4',
        socket: tone3(lighten(bladeDark, 0.25), bladeDark, darken(bladeDark, 0.35)),
        glow: glow || '#ffffff', glowL: glow ? lighten(glow, 0.55) : '#ffffff',
      },
    };
  }

  // grip wrap with a little alternating wrap texture
  function gripWrap(g, a0, a1) {
    band(g, a0, a1, 15, 16, 'grip');
    for (let a = a0; a <= a1; a++) if (((a - a0) % 3) === 1) pa(g, a, a % 2 ? 16 : 15, 'gripD');
  }

  const WEAPONS = {
    sword(g, P) {
      pommel(g, -4); gripWrap(g, -2, 2);
      band(g, 3, 4, 11, 19, 'hilt');
      band(g, 5, 17, 14, 16, 'blade'); band(g, 18, 20, 15, 15, 'blade');
      gemAt(g, P, 4, 15); gemAt(g, P, -4, 15);
    },
    longsword(g, P) {
      pommelCorner(g); gripWrap(g, -4, 2);
      band(g, 3, 4, 10, 20, 'hilt');
      pa(g, 2, 11, 'hilt'); pa(g, 5, 20, 'hilt'); // flared quillon tips
      band(g, 5, 19, 14, 16, 'blade'); band(g, 20, 22, 15, 15, 'blade');
      for (let a = 6; a <= 16; a += 2) pa(g, a, 15, 'fuller');
      gemAt(g, P, 4, 15); gemAt(g, P, -6, 15);
    },
    greatsword(g, P) {
      pommelCorner(g); gripWrap(g, -4, 1);
      band(g, 2, 4, (a) => (a === 3 ? 9 : 10), (a) => (a === 3 ? 21 : 20), 'hilt');
      band(g, 5, 19, (a) => (a < 7 ? 14 : 13), (a) => (a < 7 ? 16 : 17), 'blade'); band(g, 20, 21, 14, 16, 'blade'); band(g, 22, 22, 15, 15, 'blade');
      for (let a = 8; a <= 18; a += 2) pa(g, a, 15, 'fuller');
      gemAt(g, P, 4, 15); gemAt(g, P, 3, 14); gemAt(g, P, 3, 16);
    },
    dagger(g, P) {
      pommel(g, -4); gripWrap(g, -2, 2);
      band(g, 3, 4, 12, 18, 'hilt');
      band(g, 5, 11, 14, 16, 'blade'); band(g, 12, 14, 15, 15, 'blade');
      gemAt(g, P, -4, 15); gemAt(g, P, 4, 15);
    },
    katana(g, P) {
      pa(g, -6, 15, 'hilt'); pa(g, -5, 14, 'hilt'); pa(g, -5, 16, 'hilt');
      band(g, -4, 3, 15, 16, 'grip');
      for (let a = -4; a <= 3; a++) if (a % 2 === 0) pa(g, a, 15, 'gripL');
      band(g, 4, 5, (a) => (a === 4 ? 12 : 13), (a) => (a === 4 ? 18 : 17), 'hilt');
      const off = (a) => -Math.round(Math.pow(Math.max(0, a - 6) / 15, 2) * 2);
      band(g, 6, 18, (a) => 14 + off(a), (a) => 16 + off(a), 'blade');
      band(g, 19, 21, (a) => 15 + off(a), (a) => 15 + off(a) + (a === 19 ? 1 : 0), 'blade');
      pa(g, 6, 15, 'hiltL');
      gemAt(g, P, 4, 15);
    },
    rapier(g, P) {
      pommel(g, -4); gripWrap(g, -2, 2);
      band(g, 3, 5, (a) => (a === 4 ? 11 : 12), (a) => (a === 4 ? 19 : 18), 'hilt'); // cup
      band(g, 4, 4, 9, 21, 'hilt'); // straight quillons
      pa(g, 4, 15, 'hiltL');
      band(g, 6, 22, 15, 16, 'blade');
      gemAt(g, P, 4, 15); gemAt(g, P, -4, 15);
    },
    saber(g, P) {
      pommel(g, -4); gripWrap(g, -2, 2);
      band(g, 3, 4, 12, 18, 'hilt');
      // D-shaped knuckle bow looping from the guard back to the pommel
      [[7, 12], [7, 13], [6, 14], [5, 15], [4, 15], [3, 15], [2, 15]].forEach((p) => g.put(p[0], p[1], 'hilt'));
      const off = (a) => -Math.round(Math.pow(Math.max(0, a - 5) / 14, 2) * 2);
      band(g, 5, 17, (a) => 14 + off(a), (a) => 16 + off(a) + (a >= 11 && a <= 16 ? 1 : 0), 'blade');
      band(g, 18, 20, (a) => 15 + off(a), (a) => 15 + off(a) + (a === 18 ? 1 : 0), 'blade');
      gemAt(g, P, 4, 15);
    },
    axe(g, P) {
      band(g, -6, 17, 15, 16, 'hilt'); gripWrap(g, -2, 2);
      const c = 12, w = [0, 1, 2, 2, 3, 4, 4];
      region(g, (a, s) => { const k = 15 - s; return k >= 1 && k <= 6 && Math.abs(a - c) <= w[k]; }, 'blade');
      pa(g, 12, 17, 'socket'); // small poll
      band(g, 11, 13, 15, 16, 'socket');
      gemAt(g, P, 12, 15);
    },
    battleaxe(g, P) {
      band(g, -6, 16, 15, 16, 'hilt'); gripWrap(g, -2, 2);
      const c = 12, w = [0, 1, 2, 3, 4, 5];
      region(g, (a, s) => { const k = 15 - s; return k >= 1 && k <= 5 && Math.abs(a - c) <= w[k]; }, 'blade');
      region(g, (a, s) => { const k = s - 16; return k >= 1 && k <= 5 && Math.abs(a - c) <= w[k]; }, 'blade');
      band(g, 17, 20, 15, 15, 'blade'); pa(g, 17, 14, 'blade'); pa(g, 17, 16, 'blade');
      band(g, 11, 13, 15, 16, 'socket');
      gemAt(g, P, 12, 15);
    },
    mace(g, P) {
      band(g, -6, 12, 15, 16, 'hilt'); gripWrap(g, -2, 2);
      band(g, 10, 11, 15, 16, 'socket');
      disc(g, 11, 4, 2.6, 'blade');
      [[11, 1], [14, 4], [8, 4], [13, 2], [9, 2], [13, 6]].forEach((p) => g.put(p[0], p[1], 'blade'));
      if (P.gem) g.put(11, 4, 'gem');
    },
    warhammer(g, P) {
      band(g, -6, 15, 15, 16, 'hilt'); gripWrap(g, -2, 2);
      // solid block head, perpendicular to the haft; flat striking face on the
      // lower-right, short beak on the upper-left
      region(g, (a, s) => (s >= 12 && s <= 21 && a >= 13 && a <= 17) || (s >= 19 && s <= 21 && a >= 12 && a <= 18) ||
        (s >= 9 && s <= 11 && a >= 14 && a <= 16) || (s === 8 && a === 15), 'blade');
      band(g, 13, 17, 21, 21, 'socket');
      pa(g, 15, 16, 'shine');
      if (P.gem) pa(g, 15, 14, 'gem');
    },
    spear(g, P) {
      band(g, -6, 15, 15, 16, 'hilt'); gripWrap(g, -2, 2);
      band(g, 13, 15, 14, 16, 'socket');
      band(g, 16, 16, 14, 16, 'blade'); band(g, 17, 18, 13, 17, 'blade'); band(g, 19, 20, 14, 16, 'blade'); band(g, 21, 22, 15, 15, 'blade');
      pa(g, 13, 18, 'tassel'); pa(g, 12, 19, 'tassel'); pa(g, 11, 18, 'tassel'); pa(g, 11, 20, 'tassel'); pa(g, 10, 19, 'tassel');
    },
    halberd(g, P) {
      band(g, -6, 18, 15, 16, 'hilt'); gripWrap(g, -2, 2);
      band(g, 19, 22, 15, 15, 'blade'); pa(g, 19, 14, 'blade'); pa(g, 19, 16, 'blade');
      const c = 13, w = [0, 2, 2, 3, 3, 4];
      region(g, (a, s) => { const k = 15 - s; return k >= 1 && k <= 5 && a <= c + 2 && a >= c - w[k]; }, 'blade');
      region(g, (a, s) => (s === 17 && a >= 13 && a <= 15) || (s === 18 && a === 14) || (s === 19 && a === 15) || (s === 20 && a === 16), 'blade');
      band(g, 13, 15, 15, 16, 'socket');
      if (P.gem) pa(g, 14, 15, 'gem');
    },
    scythe(g, P) {
      band(g, -6, 18, 15, 16, 'hilt'); gripWrap(g, -2, 2);
      band(g, 6, 7, 15, 17, 'hilt'); pa(g, 7, 18, 'hilt'); // snath hand-peg
      stamp(g, [
        '................',
        '....bbbbbbbb....',
        '..bbbbbbbbbbbs..',
        '.bbbb......ss...',
        '.bb.............',
        '.b..............',
      ], { b: 'blade', s: 'socket' });
      if (P.gem) g.put(12, 2, 'gem');
    },
    club(g, P) {
      gripWrap(g, -4, 2);
      pa(g, -5, 14, 'grip'); pa(g, -5, 16, 'grip');
      // tapered cylinder ending in a round knob; cylindrical shading by s
      for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
        const a = x - y + 9, s = x + y, ds = s - 15.5;
        const hw = 1.2 + 2.6 * Math.min(1, Math.max(0, (a - 3) / 12));
        const inBody = a >= 3 && a <= 16 && Math.abs(ds) <= hw;
        const inKnob = (a - 16) * (a - 16) + ds * ds <= 4.1 * 4.1;
        if (!inBody && !inKnob) continue;
        g.put(x, y, ds < -2 ? 'clubL' : ds < 0 ? 'clubM' : ds < 2.5 ? 'clubB' : 'clubD');
      }
      [[10, 12], [14, 18], [17, 13], [18, 17], [12, 17]].forEach((p) => { const q = A(p[0], p[1]); if (g.get(q[0], q[1])) { g.put(q[0], q[1], 'nail'); g.put(q[0], q[1] + 1, 'clubD'); } });
      if (P.gem) pa(g, 17, 15, 'gem');
    },
    cleaver(g, P) {
      gripWrap(g, -4, 3); pommel(g, -5);
      pa(g, -2, 15, 'hiltL'); pa(g, 2, 15, 'hiltL');
      band(g, 4, 4, 13, 17, 'hilt');
      band(g, 5, 17, 9, 16, 'blade');
      g.clear(...A(17, 10)); g.clear(...A(5, 10));
      band(g, 5, 16, 16, 16, 'socket');
      const h = A(15, 14); g.clear(h[0], h[1]);
      if (P.gem) pa(g, 4, 15, 'gem');
    },
    ladle(g, P) {
      band(g, -6, 9, 15, 16, 'hilt'); gripWrap(g, -2, 2);
      band(g, 10, 12, 15, 16, 'blade');
      disc(g, 11, 4, 3.2, 'blade');
      disc(g, 11, 4, 2.2, 'soup');
      g.put(10, 3, 'soupHi'); g.put(12, 5, 'carrot'); g.put(9, 4, 'carrot');
      if (P.gem) g.put(13, 3, 'gem');
    },
    staff(g, P) {
      band(g, -6, 14, 15, 16, 'hilt'); gripWrap(g, -2, 2);
      band(g, 11, 12, 15, 16, 'socket');
      stamp(g, [
        '................',
        '................',
        '...........pOO..',
        '..........pOOOO.',
        '..........pOOOO.',
        '...........OOOp.',
        '...........ppp..',
      ], { p: 'blade', O: 'orb' });
      g.put(12, 2, 'orbHi'); g.put(11, 3, 'orbHi');
    },
    // ---- ranged + extra melee (added later; same (a,s) frame conventions)
    // Bows: the stave runs along the diagonal and bulges toward the upper-left
    // (smaller s); the string is the straight line s = 15 on the lower-right.
    // The engine holds bows by the stave's middle and turns them sideways.
    bow(g, P) {
      for (let a = -3; a <= 21; a++) {
        const t = (a - 9) / 12;
        const s = 15 - Math.round(4.2 * (1 - t * t));
        pa(g, a, s, Math.abs(a - 9) <= 1 ? 'grip' : 'hilt');
        if (Math.abs(a - 9) > 1 && Math.abs(a - 9) < 10) pa(g, a, s + 1, 'hilt');
      }
      for (let a = -2; a <= 20; a++) pa(g, a, 15, 'shine');
      pa(g, -3, 15, 'blade'); pa(g, 21, 15, 'blade');
      if (P.gem) pa(g, 9, 10, 'gem');
    },
    longbow(g, P) {
      for (let a = -6; a <= 24; a++) {
        const t = (a - 9) / 15;
        const s = 15 - Math.round(3.4 * (1 - t * t));
        pa(g, a, s, Math.abs(a - 9) <= 1 ? 'grip' : 'hilt');
        if (Math.abs(a - 9) > 1 && Math.abs(a - 9) < 12) pa(g, a, s + 1, 'hilt');
      }
      for (let a = -5; a <= 23; a++) pa(g, a, 15, 'shine');
      pa(g, -6, 15, 'blade'); pa(g, 24, 15, 'blade'); pa(g, 9, 11, 'blade');
      if (P.gem) pa(g, 9, 10, 'gem');
    },
    crossbow(g, P) {
      // wooden stock along the axis, steel prod (limbs) across the front, a bolt on top
      band(g, -6, 14, 15, 16, 'hilt'); gripWrap(g, -4, 0);
      band(g, 2, 3, 15, 17, 'hilt'); // trigger guard
      region(g, (a, s) => a >= 11 && a <= 12 && s >= 8 && s <= 23, 'blade');
      region(g, (a, s) => a === 10 && (s === 8 || s === 23), 'blade');
      band(g, 13, 19, 14, 14, 'shine'); pa(g, 20, 14, 'blade'); pa(g, 21, 14, 'blade');
      band(g, 11, 12, 15, 16, 'socket');
      if (P.gem) pa(g, 5, 15, 'gem');
    },
    wand(g, P) {
      band(g, -3, 9, 15, 16, 'hilt'); gripWrap(g, -2, 2);
      band(g, 3, 3, 14, 17, 'socket');
      band(g, 10, 10, 14, 17, 'socket');
      region(g, (a, s) => (a - 12.5) * (a - 12.5) + (s - 15.5) * (s - 15.5) <= 5.2, 'orb');
      pa(g, 12, 14, 'orbHi');
    },
    trident(g, P) {
      band(g, -6, 15, 15, 16, 'hilt'); gripWrap(g, -2, 2);
      band(g, 14, 15, 11, 20, 'socket');
      band(g, 16, 22, 15, 15, 'blade'); band(g, 16, 19, 11, 11, 'blade'); band(g, 16, 19, 20, 20, 'blade');
      pa(g, 20, 11, 'blade'); pa(g, 20, 20, 'blade'); pa(g, 23, 15, 'blade');
      pa(g, 22, 14, 'shine');
      if (P.gem) pa(g, 14, 15, 'gem');
    },
    flail(g, P) {
      band(g, -6, 6, 15, 16, 'hilt'); gripWrap(g, -4, 1);
      band(g, 6, 7, 15, 16, 'socket');
      [[8, 6], [9, 5], [10, 5], [11, 4], [12, 4]].forEach((q) => g.put(q[0], q[1], 'socket'));
      disc(g, 12, 3, 2.3, 'blade');
      [[12, 0], [15, 3], [9, 3], [14, 1], [14, 5]].forEach((q) => g.put(q[0], q[1], 'blade'));
      if (P.gem) g.put(12, 3, 'gem');
    },
    glaive(g, P) {
      band(g, -6, 14, 15, 16, 'hilt'); gripWrap(g, -2, 2);
      band(g, 13, 14, 14, 17, 'socket');
      const off = (a) => -Math.round(Math.pow(Math.max(0, a - 14) / 9, 2) * 3);
      band(g, 15, 22, (a) => 13 + off(a), (a) => 16 + off(a), 'blade');
      band(g, 23, 23, (a) => 14 + off(a), (a) => 14 + off(a), 'blade');
      if (P.gem) pa(g, 14, 15, 'gem');
    },
  };

  function drawWeapon(spec) {
    const type = WEAPONS[spec.type] ? spec.type : 'sword';
    const P = weaponPalette(spec.palette);
    const g = new Grid(N);
    WEAPONS[type](g, P);
    const extras = {};
    if (P.glow) {
      extras.pre = (colors, grid) => {
        // magical rim: blade's upper-left edge pixels take the glow color
        for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
          const k = grid.get(x, y);
          if (k !== 'blade' && k !== 'orb') continue;
          const up = grid.get(x, y - 1), lf = grid.get(x - 1, y);
          if (up == null || lf == null) colors[y * N + x] = ((x + y) % 4 === 0) ? P.pal.glowL : P.pal.glow;
        }
      };
      extras.post = (colors, grid) => {
        // tint outline pixels touching the blade -> soft aura
        for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
          const i = y * N + x;
          if (grid.get(x, y) != null || colors[i] !== OUTLINE) continue;
          const near = [[1, 0], [-1, 0], [0, 1], [0, -1]].some((d) => { const k = grid.get(x + d[0], y + d[1]); return k === 'blade' || k === 'orb'; });
          if (near) colors[i] = mix(OUTLINE, P.glow, 0.55);
        }
      };
    }
    return render(g, P.pal, extras);
  }

  // ====================================================================
  // ARMOR
  // ====================================================================
  const ARMOR_SLOTS = ['head', 'chest', 'hands', 'legs', 'feet', 'shield'];
  const ARMOR_STYLES = ['cloth', 'leather', 'chain', 'plate', 'goblin', 'robe', 'ranger', 'knight', 'royal', 'bone', 'mystic'];

  // template legend (armor):
  //  m main(auto) M main  l light  d dark  D deep shadow  t trim(auto) T trim  y trim-shine  U trim-dark
  //  k outline  w white  c chainmail  b bone  x iron  e lens  E glint  f fur  F ermine spot  n strap leather
  //  P patch  g glow  r/u/q red/blue/green gem  h wood
  function armorPalette(p) {
    p = p || {};
    const main = col(p.main, '#7d8aa0');
    const dark = col(p.dark, darken(main, 0.4));
    const light = col(p.light, lighten(main, 0.4));
    const trim = col(p.trim, '#e0b040');
    return {
      m: tone3(light, main, dark), M: main, l: light, d: dark, D: darken(dark, 0.5),
      t: tone3(lighten(trim, 0.4), trim, darken(trim, 0.38)), T: trim, y: lighten(trim, 0.6), U: darken(trim, 0.38),
      k: OUTLINE, w: '#fffbe8',
      c: { chain: true, l: lighten(light, 0.25), b: light, m: main, d: dark },
      b: tone3('#fffbe6', '#e6d7b2', '#a88f6c'), B: '#a88f6c',
      x: tone3('#d6dae2', '#8c93a3', '#525868'), X: '#e8ecf4',
      e: tone3('#fff4a8', '#ffbf2e', '#c86a16'), E: '#ffffff',
      f: tone3('#ffffff', '#f2ede4', '#c4baa8'), F: '#2a2030',
      n: tone3('#ad7a4c', '#7a4a2c', '#4a2a18'),
      P: tone(mix(main, trim, 0.45)), Q: tone(mix(main, '#6a7a3a', 0.6)),
      g: lighten(trim, 0.55), G: '#ffffff',
      r: '#ff3a52', u: '#3ab4ff', q: '#3ee07a',
      h: tone3('#b8844e', '#8a5a32', '#583822'),
      s: tone3(lighten(dark, 0.15), dark, darken(dark, 0.4)),
    };
  }

  const AT = {}; // AT[slot][style] = {rows, ...}
  // ---------------------------------------------------------------- head
  AT.head = {
    cloth: [
      '................',
      '.......tt.......',
      '......tyTt......',
      '.......tt.......',
      '.....mmmmmm.....',
      '....mmmmmmmm....',
      '...mmmmmmmmmm...',
      '..mmmmmmmmmmmm..',
      '..mmmmmmmmmmmm..',
      '..mmmmmmmmmmmm..',
      '.tttttttttttttt.',
      '.tUttUttUttUttt.',
      '.tttttttttttttt.',
      '................',
      '................',
      '................',
    ],
    leather: [
      '................',
      '................',
      '......mmdm......',
      '....mmmdmmmm....',
      '...mmmmmmmmmm...',
      '..mmmmmdmmmmmm..',
      '..mmmmmmmmmmmm..',
      '..mmmmmdmmmmmm..',
      '.mmttttttttttmm.',
      '.mmDDDDDDDDDDmm.',
      '.mmDDDDDDDDDDmm.',
      '.mmmDDDDDDDDmmm.',
      '.mmm........mmm.',
      '..nn........nn..',
      '..xx........xx..',
      '................',
    ],
    chain: [
      '................',
      '................',
      '.....cccccc.....',
      '....cccccccc....',
      '...cccccccccc...',
      '..cccccccccccc..',
      '..cccnnnnnnccc..',
      '..ccnDDDDDDncc..',
      '..ccnDDDDDDncc..',
      '..ccnDDDDDDncc..',
      '..cccnDDDDnccc..',
      '.cccccnnnnccccc.',
      '.cccccccccccccc.',
      '..cccccccccccc..',
      '................',
      '................',
    ],
    plate: [
      '................',
      '................',
      '...mmmmmmmmmm...',
      '..mmmmmlmmmmmm..',
      '..mmmmmlmmmmmm..',
      '..mmmmmlmmmmmm..',
      '..ttxttttttxtt..',
      '..mkkkkkkkkkkm..',
      '..mmmmmlmmmmmm..',
      '..mmmmmlmmmmmm..',
      '..mmmmmlmkmkmm..',
      '..mmmmmlmmmmmm..',
      '..mmmmmlmkmkmm..',
      '...mmmmlmmmmm...',
      '................',
      '................',
    ],
    knight: [
      '..........tt....',
      '.........tyt....',
      '........ttU.....',
      '.......tUt......',
      '.....mmTTmm.....',
      '....mmmmmmmm....',
      '...mmmmmmmmmm...',
      '..mmmmmmmmmmmm..',
      '..mkkkkkkkkkkm..',
      '..mmmmmkkmmmmm..',
      '..mmmmmkkmmmmm..',
      '..mmmmmkkmmmmm..',
      '..tmmmmkkmmmmt..',
      '...ttt.kk.ttt...',
      '................',
      '................',
    ],
    goblin: [
      '................',
      '...x........x...',
      '...xx..bb..xx...',
      '....mmmbbmmmm...',
      '...mmmmmmmPPm...',
      '..mmmmmmmmPPmm..',
      '..mxmmmmmmmmxm..',
      '..mxxxmmmmxxxm..',
      '.nxEeexnnxEeexn.',
      '.nxeeexxxxeeexn.',
      '..xeedx..xeedx..',
      '...xxx....xxx...',
      '................',
      '................',
      '................',
      '................',
    ],
    robe: [
      '................',
      '.......mm.......',
      '.....mmmmmm.....',
      '....mmmmmmmm....',
      '...mmmmmmmmmm...',
      '..mmmmmmmmmmmm..',
      '..mmmtttttmmmm..',
      '..mmtDDDDDtmmm..',
      '.mmmtDDDDDDtmmm.',
      '.mmtDDDDDDDtmmm.',
      '.mmtDDDDDDDtmmm.',
      '.mmmtDDDDDtmmmm.',
      'mmmmmtttttmmmmmm',
      '.mmmmmmmmmmmmmm.',
      '................',
      '................',
    ],
    ranger: [
      '................',
      '...........mm...',
      '.........mmm....',
      '.......mmmmm....',
      '.....mmmmmmmm...',
      '....mmmmmmmmmm..',
      '...mmmmmmmmmmm..',
      '...mmmmDDDDmmm..',
      '..mmmmDDDDDDmmm.',
      '..mmmDDDDDDDDmm.',
      '..mmmDDDDDDDDmm.',
      '..mmmmDDDDDDmmm.',
      '.mmmmmmDDDDmmmm.',
      '.mmmmmmmttmmmmm.',
      '..mmmmmmmmmmmm..',
      '................',
    ],
    royal: [
      '................',
      '.......yy.......',
      '......tyyt......',
      '..t....tt....t..',
      '..tt.mmttmm.tt..',
      '..ttmmmttmmmtt..',
      '..tttmmttmmttt..',
      '.tttttttttttttt.',
      '.tTrTTTuuTTTrTt.',
      '.tttttttttttttt.',
      '.ffFfffffffFfff.',
      '..ffffffffffff..',
      '................',
      '................',
      '................',
      '................',
    ],
    bone: [
      '................',
      '.t............t.',
      '.tt..........tt.',
      '..tt.mmmmmm.tt..',
      '..ttmmmmmmmmtt..',
      '...tmmmmmmmmt...',
      '...mmmmmmmmmm...',
      '...mkkkmmkkkm...',
      '...mkrkmmkrkm...',
      '...mmmmkkmmmm...',
      '....mmmmmmmm....',
      '....mmkmkkmkm...',
      '.....mmmmmm.....',
      '................',
      '................',
      '................',
    ],
    mystic: [
      '...........mm...',
      '..........mm....',
      '.........mmm....',
      '........mmmm....',
      '.......mmmmm....',
      '......mmmmmm....',
      '......mmmgmmm...',
      '.....mmmgggmm...',
      '.....mmmmgmmmm..',
      '....gggggggggg..',
      '....tttttttttt..',
      '.mmmmmmmmmmmmmm.',
      '..mmmmmmmmmmmm..',
      '................',
      '................',
      '................',
    ],
  };
  // ---------------------------------------------------------------- chest
  AT.chest = {
    cloth: [
      '........', '........', '....mmmD', '..mmmmmD', '.mmmmmmD', '.mmmmmmm', '.mmmmmmm', '.mm.mmmm',
      '....mmmm', '....tttt', '....mmmm', '....mmmm', '...mmmmm', '........', '........', '........',
    ],
    leather: [
      '................',
      '................',
      '....mmmkkmmm....',
      '..nnmmmTTmmmnn..',
      '.nnnmmmkkmmmnnn.',
      '.nnnmmmTTmmmnnn.',
      '..n.mmmkkmmm.n..',
      '....mmmTTmmm....',
      '....mmmkkmmm....',
      '....nnnyTnnn....',
      '....mmmmmmmm....',
      '....mmmmmmmm....',
      '....mmm..mmm....',
      '................',
      '................',
      '................',
    ],
    chain: [
      '........', '........', '....nnnD', '..ccnnnD', '.ccccccD', '.ccccccc', '.ccccccc', '.cc.cccc',
      '....cccc', '....nnnt', '....cccc', '....cccc', '...ccccc', '........', '........', '........',
    ],
    plate: [
      '................',
      '................',
      '..mmm.tttt.mmm..',
      '.mmmmmmmmmmmmmm.',
      '.mmmmmmlmmmmmmm.',
      '.mmkmmmlmmmmkmm.',
      '..k.mmmlmmmm.k..',
      '....mmmlmmmm....',
      '....mmmlmmmm....',
      '....tttttttt....',
      '....mmmmmmmm....',
      '....kkkkkkkk....',
      '....mmmmmmmm....',
      '................',
      '................',
      '................',
    ],
    knight: [
      '................',
      '................',
      '..mmm.mmmm.mmm..',
      '.mmmmmmmmmmmmmm.',
      '.mmmmttttttmmmm.',
      '.mmkmttUUttmkmm.',
      '..k.tUUUUUUt.k..',
      '....ttUUUUtt....',
      '....tttUUttt....',
      '....tttUUttt....',
      '....nnnnyynn....',
      '....tttttttt....',
      '....tt.tt.tt....',
      '................',
      '................',
      '................',
    ],
    goblin: [
      '................',
      '................',
      '....mmm.mmmm....',
      '..bbmmmmmPPmmn..',
      '.bbbmxmmmPPmnn..',
      '.bb.mmmmmmmnnmm.',
      '....QQQmmmnnmm..',
      '....QQQmmnnmmm..',
      '....mmmxnnmmxm..',
      '....nnnnnnnnnn..',
      '....mmmmPPPmmm..',
      '....mm.mPPPm.m..',
      '....m....m......',
      '................',
      '................',
      '................',
    ],
    robe: [
      '........', '........', '....mmmt', '..mmmmmt', '.mmmmmmt', 'mmmmmmmt', 'mmm.mmmt', 'mm..mmmt',
      '....nnnn', '....mmmt', '....mmmt', '...mmmmt', '...mmmmt', '..tttttt', '........', '........',
    ],
    ranger: [
      '................',
      '................',
      '...mmmmmmmmmm...',
      '..mmmDDDDDDmmm..',
      '.mmmmmmkkmmmmmm.',
      '.mmnmmmkkmmmmmm.',
      '.mm.nmmkkmmm.mm.',
      '....mnmkkmmm....',
      '....mmnkkmmm....',
      '....nnnnnnnn....',
      '....mmmmmnmm....',
      '....mmmmmmnm....',
      '....mmm..mmm....',
      '................',
      '................',
      '................',
    ],
    royal: [
      '........', '........', '..fFfffD', '.ffffffD', 'fffFfmmD', 'mmmffmmt', 'mmm.mmmt', 'mm..mmmt',
      '....mmmt', '....tttt', '....mmmr', '....mmmt', '...mmmmt', '...ttttt', '........', '........',
    ],
    bone: [
      '................',
      '................',
      '.bb..nmmmmn..bb.',
      '.bbbbmmmmmmbbbb.',
      '.bbbbtmmmmtbbbb.',
      '..bb.mmmmmm.bb..',
      '..b.mssmmssm.b..',
      '....mmmmmmmm....',
      '....sssmmsss....',
      '....mmmmmmmm....',
      '....ssmmmmss....',
      '....mmmmmmmm....',
      '.....smmmms.....',
      '......nnnn......',
      '................',
      '................',
    ],
    mystic: [
      '........', '........', '...tm.mt', '..tmmmmt', '.mmmmmmt', 'mmmmmmmt', 'mmm.mmmt', 'mm..mgmt',
      '....mmmt', '....mmmt', '....mgmt', '...mmmmt', '...mmmgt', '..tttttt', '........', '........',
    ],
  };
  // ---------------------------------------------------------------- hands
  const GLOVE = [
    '................',
    '.....mm.........',
    '.....mm.mm......',
    '..mm.mm.mm.mm...',
    '..mm.mm.mm.mm...',
    '..mm.mm.mm.mm...',
    '..mmmmmmmmmmm...',
    '..mmmmmmmmmmm.m.',
    '..mmmmmmmmmmmmm.',
    '..mmmmmmmmmmmm..',
    '...mmmmmmmmmm...',
    '...tttttttttt...',
    '...tttttttttt...',
    '................',
    '................',
    '................',
  ];
  AT.hands = {
    cloth: GLOVE,
    leather: [
      '................',
      '................',
      '.....nn.nn......',
      '..nn.mm.mm.nn...',
      '..mm.mm.mm.mm...',
      '..mm.mm.mm.mm...',
      '..mmmmmmmmmmm...',
      '..mmmmmmmmmmm.m.',
      '..mmnnnnnnnmmmm.',
      '..mmmmmmmmmmmm..',
      '...mmmmmmmmmm...',
      '...mmmmmmmmmm...',
      '...mmmmxmmmmm...',
      '................',
      '................',
      '................',
    ],
    chain: [
      '................',
      '.....cc.........',
      '.....cc.cc......',
      '..cc.cc.cc.cc...',
      '..cc.cc.cc.cc...',
      '..cc.cc.cc.cc...',
      '..ccccccccccc...',
      '..ccccccccccc.c.',
      '..ccccccccccccc.',
      '..cccccccccccc..',
      '...cccccccccc...',
      '...nnnnnnnnnn...',
      '...nnnnnnnnnn...',
      '................',
      '................',
      '................',
    ],
    plate: [
      '................',
      '.....mm.........',
      '.....dd.mm......',
      '..mm.mm.dd.mm...',
      '..dd.mm.mm.dd...',
      '..mm.dd.dd.mm...',
      '..mmmmmmmmmmm...',
      '..ddddddddddd.m.',
      '..mmmmmmmmmmmmd.',
      '..mmmmmxmmmmmm..',
      '...kkkkkkkkkk...',
      '..mmmmmmmmmmmm..',
      '..mmmmmmmmmmmm..',
      '.mmmmmmmmmmmmmm.',
      '................',
      '................',
    ],
    knight: [
      '................',
      '.....mm.........',
      '.....dd.mm......',
      '..mm.mm.dd.mm...',
      '..dd.mm.mm.dd...',
      '..mm.dd.dd.mm...',
      '..mmmmmmmmmmm...',
      '..mmmmtttmmmm.m.',
      '..mmmmtytmmmmmd.',
      '..mmmmtttmmmmm..',
      '...kkkkkkkkkk...',
      '..tttttttttttt..',
      '.tmmmmmmmmmmmmt.',
      '.tttttttttttttt.',
      '................',
      '................',
    ],
    goblin: [
      '................',
      '..x..x..x.......',
      '..x..x..x.......',
      '..mm.mm.mm......',
      '..mm.PP.mm......',
      '..mm.PP.mm..x...',
      '..mmmmmmmmm.m...',
      '..mmmmmxmmmmm...',
      '..mmmmmmmmmmm...',
      '..PPPmmmmmmm....',
      '...PPmmmmmm.....',
      '...nnnnnnnn.....',
      '...bbbbbbbb.....',
      '................',
      '................',
      '................',
    ],
    robe: [
      '................',
      '................',
      '................',
      '.....mm.mm......',
      '..mm.mm.mm.mm...',
      '..mm.mm.mm.mm...',
      '..mmmmmmmmmmm...',
      '..nnnnnnnnnnn.m.',
      '..mmmmmmmmmmmmm.',
      '..nnnnnnnnnnnn..',
      '...mmmmmmmmmm...',
      '...nnnnnnnnnn...',
      '...mmmmmmmmmm...',
      '...tttttttttt...',
      '................',
      '................',
    ],
    ranger: [
      '................',
      '................',
      '.....nn.nn......',
      '..nn.nn.nn......',
      '..nn.nn.nn.mm...',
      '..nn.nn.nn.mm...',
      '..nnnnnnnnnmm...',
      '..nnnnnnnnnnm.m.',
      '..mmmmmmmmmmmmm.',
      '..mmmkmmmmkmmm..',
      '...mmmmmmmmmm...',
      '...mmmkmmkmmm...',
      '...mmmmmmmmmm...',
      '...tttttttttt...',
      '................',
      '................',
    ],
    royal: [
      '................',
      '.....mm.........',
      '.....mm.mm......',
      '..mm.mm.mm.mm...',
      '..mm.yr.mm.mm...',
      '..mm.mm.mm.mm...',
      '..mmmmmmmmmmm...',
      '..mmmmmmmmmmm.m.',
      '..mmmmmmmmmmmmm.',
      '..mmmmmmmmmmmm..',
      '..tttttttttttt..',
      '.ffFffffffFffff.',
      '.ffffffffffffff.',
      '................',
      '................',
      '................',
    ],
    bone: [
      '..b..b..b.......',
      '..b..b..b..b....',
      '..b..b..b..b....',
      '..bb.bb.bb.b....',
      '..mm.mm.mm.mm...',
      '..mm.mm.mm.mm...',
      '..mmmmmmmmmmm...',
      '..mmbbbbbmmmm.b.',
      '..mmmmmmmmmmmmm.',
      '..mmbbbbbmmmmm..',
      '...mmmmmmmmmm...',
      '...bbbbbbbbbb...',
      '...mmmmmmmmmm...',
      '................',
      '................',
      '................',
    ],
    mystic: [
      '................',
      '.....mm.........',
      '.....mm.mm......',
      '..mm.mm.mm.mm...',
      '..mm.mm.mm.mm...',
      '..mm.mm.mm.mm...',
      '..mmmmmmmmmmm...',
      '..mmmmmgmmmmm.m.',
      '..mmmmgGgmmmmmm.',
      '..mmmmmgmmmmmm..',
      '...mmmmmmmmmm...',
      '...gggggggggg...',
      '...tttttttttt...',
      '................',
      '................',
      '................',
    ],
  };
  // ---------------------------------------------------------------- legs
  AT.legs = {
    cloth: ['........', '........', '...ttttt', '...mmmmm', '...mmmmm', '...mmmmm', '...mmmm.', '...mmmm.', '...mmmm.', '...mmmm.', '...mmmm.', '...mmmm.', '...mmmm.', '........', '........', '........'],
    leather: ['........', '........', '...nnnyT', '...mmmmm', '...mmmmm', '...mmmmm', '...mmmm.', '...mmmm.', '...dddd.', '...dmmd.', '...mmmm.', '...mmmm.', '..mmmmm.', '........', '........', '........'],
    chain: ['........', '........', '...nnnnn', '...ccccc', '...ccccc', '...ccccc', '...cccc.', '...cccc.', '...cccc.', '...cccc.', '...cccc.', '...cccc.', '...cccc.', '........', '........', '........'],
    plate: ['........', '........', '..tttttt', '..mmmmmm', '..mmmmmd', '..kkkkkk', '...mmmm.', '...mmmm.', '..mmxmmm', '...mmmm.', '...mmmm.', '...mmmm.', '..mmmmm.', '........', '........', '........'],
    knight: ['........', '........', '..tttttt', '..mmmmmm', '..tmmmmd', '..kkkkkk', '...mmmm.', '...mmmm.', '..ttyttt', '...mmmm.', '...mmmm.', '...mmmm.', '..ttttt.', '........', '........', '........'],
    goblin: [
      '................',
      '................',
      '...nnnnnnnnnn...',
      '...mmmmmmmPPm...',
      '...mmxmmmmPPm...',
      '...mmmmmmmmmm...',
      '...QQmm..mmmm...',
      '...QQmm..mxmm...',
      '...mmmm..mmmm...',
      '...m.mm..mm.m...',
      '................',
      '................',
      '................',
      '................',
      '................',
      '................',
    ],
    robe: ['........', '........', '...nnnnn', '...mmmmt', '...mmmmt', '..mmmmmt', '..mmmmmt', '..mmmmmt', '.mmmmmmt', '.mmmmmmt', '.mmmmmmt', '.ttttttt', '........', '........', '........', '........'],
    ranger: ['........', '........', '...nnnyT', '...mmmmm', '...mmmmm', '...mmmmm', '...mmmm.', '...mmmm.', '...nmnm.', '...mnmn.', '...nmnm.', '...mnmn.', '..hhhhh.', '........', '........', '........'],
    royal: ['........', '........', '...tttyt', '...mmmmm', '...mmmmm', '...tmmmm', '...tmmm.', '...tmmm.', '...tmmm.', '...tmmm.', '...tmmm.', '...tmmm.', '..ttttt.', '........', '........', '........'],
    bone: ['........', '........', '...nnnnn', '...mmmmm', '...bbbbm', '...mmmmm', '...mmmm.', '...mmmm.', '...bbbb.', '...bkkb.', '...bbbb.', '...mmmm.', '..bmbmb.', '........', '........', '........'],
    mystic: ['........', '........', '...ttttt', '...mmmmm', '...mmgmm', '..mmmmmm', '..mmmmmm', '..mgmmmm', '.mmmmmmm', '.mmmmgmm', '.mmmmmmm', '.ggggggg', '........', '........', '........', '........'],
  };
  // ---------------------------------------------------------------- feet
  AT.feet = {
    cloth: [
      '................', '................', '................', '................', '................',
      '................',
      '....tttttt......',
      '....mmmmmm......',
      '....mmmmmmm.....',
      '...mmmmmmmmmmm..',
      '..mmmmmmmmmmmmm.',
      '..mmmmmmmmmmmmm.',
      '..dddddddddddd..',
      '................', '................', '................',
    ],
    leather: [
      '................',
      '................',
      '....tttttt......',
      '....mmmmmm......',
      '....mmmmmm......',
      '....mmmmmm......',
      '....mmmmmm......',
      '....mmmmmm......',
      '....mmmmmmm.....',
      '....mmmmmmmmmm..',
      '...mmmmmmmmmmmm.',
      '...mmmmmmmmmmmm.',
      '...ddddddddddd..',
      '................', '................', '................',
    ],
    chain: [
      '................',
      '................',
      '....nnnnnn......',
      '....cccccc......',
      '....cccccc......',
      '....cccccc......',
      '....cccccc......',
      '....cccccc......',
      '....ccccccc.....',
      '....cccccccccc..',
      '...cccccccccccc.',
      '...cccccccccccc.',
      '...nnnnnnnnnnn..',
      '................', '................', '................',
    ],
    plate: [
      '................',
      '................',
      '...mmmmmmmm.....',
      '....mmmmmm......',
      '....mmmmmm......',
      '....kkkkkk......',
      '....mmmmmm......',
      '...mmmmmmmm.....',
      '...mmxmmmmmk....',
      '...mmmmmmmmmkm..',
      '...mmmmmmmmmmmmm',
      '...mmmmmmmmmmmm.',
      '...ddddddddddd..',
      '................', '................', '................',
    ],
    knight: [
      '................',
      '................',
      '...tttttttt.....',
      '....mmmmmm......',
      '....mmmmmm......',
      '....tttttt......',
      '....mmmmmm......',
      '...mmmmmmmm.....',
      '...mmtttmmmk....',
      '...mmmmmmmmmkm..',
      '..xmmmmmmmmmmmmm',
      '.xXxmmmmmmmmmmm.',
      '..xddddddddddd..',
      '................', '................', '................',
    ],
    goblin: [
      '................',
      '................',
      '................',
      '................',
      '.....nnnnnn.....',
      '.....mmmmPP.....',
      '.....mmmmPP.....',
      '.....mmxmmm.....',
      '....mmmmmmmm....',
      '...mmmmmmmmmmm..',
      '...mmmmmmm.bb.b.',
      '...mmmmmmmmbbb..',
      '...ddddddddddd..',
      '................', '................', '................',
    ],
    robe: [
      '................', '................', '................', '................', '................',
      '................',
      '................',
      '.....n..........',
      '.....n.n........',
      '....nnnnnn......',
      '...bbnbbnbbbb...',
      '..bbbbbbbbbbbb..',
      '..nnnnnnnnnnnn..',
      '................', '................', '................',
    ],
    ranger: [
      '................',
      '...mmmmmmmm.....',
      '...mdddddmm.....',
      '....mmmmmm......',
      '....mmmmmm......',
      '....nnynnn......',
      '....mmmmmm......',
      '....mmmmmm......',
      '....mmmmmmm.....',
      '....mmmmmmmmmm..',
      '...mmmmmmmmmmmm.',
      '...mmmmmmmmmmmm.',
      '...ddddddddddd..',
      '................', '................', '................',
    ],
    royal: [
      '................',
      '................',
      '....ffffff......',
      '....fFfffF......',
      '....mmmmmm......',
      '....mmmmmm......',
      '....mmtmmm......',
      '....mmmmmm......',
      '....mmmmmmm.....',
      '....mmmmmmmmm...',
      '...mmmmmmmmmmm.t',
      '...mmmmmmmmmmmtt',
      '...tttttttttttt.',
      '................', '................', '................',
    ],
    bone: [
      '................',
      '...b......b.....',
      '...bb....bb.....',
      '....mmmmmm......',
      '....mmmmmm......',
      '....bbbbbb......',
      '....mmmmmm......',
      '....mmmmmm......',
      '....mmmmmmm.....',
      '....mmmmmmmmmm..',
      '...mmmmmmmmmmmb.',
      '...mmmmmmmmmmmbb',
      '...bdbdbdbdbdb..',
      '................', '................', '................',
    ],
    mystic: [
      '................',
      '................',
      '................',
      '................',
      '....gggggg......',
      '....mmmmmm......',
      '....mmmmmm......',
      '....mmgmmm......',
      '....mmmmmmm..t..',
      '....mmmmmmmm.t..',
      '...mmmmmmmmmmt..',
      '...mmmmmmmmmmm..',
      '...ggggggggggg..',
      '................', '................', '................',
    ],
  };

  // ---------------------------------------------------------------- shield
  function shieldMask(shape) {
    const rows = [];
    for (let y = 0; y < N; y++) {
      let r = '';
      for (let x = 0; x < N; x++) {
        let on = false;
        const fx = x + 0.5, fy = y + 0.5;
        if (shape === 'round') on = (fx - 8) * (fx - 8) + (fy - 8) * (fy - 8) <= 6.3 * 6.3;
        else if (shape === 'buckler') on = (fx - 8) * (fx - 8) + (fy - 8) * (fy - 8) <= 5.2 * 5.2;
        else if (shape === 'heater') {
          if (y >= 1 && y <= 7) on = x >= 2 && x <= 13;
          else if (y > 7 && y <= 14) { const t = (y - 7) / 7.5; const hw = 6 * Math.sqrt(Math.max(0, 1 - t * t)); on = Math.abs(fx - 8) <= hw; }
        } else if (shape === 'kite') {
          if (y >= 1 && y <= 4) { const t = (4.5 - fy) / 4; on = Math.abs(fx - 8) <= 5.5 * Math.sqrt(Math.max(0, 1 - t * t)) + 0.3; }
          else if (y > 4 && y <= 14) { const hw = 5.5 * (1 - (y - 4) / 11.0); on = Math.abs(fx - 8) <= hw + 0.4; }
        } else if (shape === 'planks') on = x >= 3 && x <= 12 && y >= 1 && y <= 14 && !(y === 1 && (x === 3 || x === 12)) && !(y === 14 && (x === 3 || x === 12 || x === 8));
        r += on ? 'm' : '.';
      }
      rows.push(r);
    }
    return rows;
  }
  const SHIELD = {
    cloth: { shape: 'round', rim: 'h', quarter: true, boss: true },
    leather: { shape: 'round', rim: 'n', studs: true, boss: true },
    chain: { shape: 'heater', rim: 'x', chevron: true },
    plate: { shape: 'heater', rim: 't', ridge: true },
    goblin: { shape: 'planks', rim: null, goblin: true },
    robe: { shape: 'buckler', rim: 't', star: true },
    ranger: { shape: 'buckler', rim: 'h', leaf: true, boss: false },
    knight: { shape: 'kite', rim: 't', cross: true },
    royal: { shape: 'heater', rim: 't', crown: true },
    bone: { shape: 'round', rim: 'b', skull: true },
    mystic: { shape: 'kite', rim: 'g', rune: true },
  };
  function drawShield(g, style) {
    const S = SHIELD[style] || SHIELD.cloth;
    const mask = shieldMask(S.shape);
    stamp(g, mask);
    // rim: pixels on the mask border
    if (S.rim) {
      const isOn = (x, y) => x >= 0 && y >= 0 && x < N && y < N && mask[y][x] === 'm';
      for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
        if (!isOn(x, y)) continue;
        if (!isOn(x - 1, y) || !isOn(x + 1, y) || !isOn(x, y - 1) || !isOn(x, y + 1)) g.put(x, y, S.rim);
      }
    }
    if (S.ridge) { for (let y = 2; y <= 13; y++) g.put(8, y, 'l'); for (let y = 2; y <= 12; y++) g.put(9, y, 'd'); }
    if (S.quarter) for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      if (g.get(x, y) === 'm' && ((x < 8) === (y < 8))) g.put(x, y, 't');
    }
    if (S.chevron) {
      for (let x = 2; x <= 13; x++) { const yy = 9 - Math.abs(x - 7.5) + 0.5; for (let k = 0; k < 2; k++) if (g.get(x, Math.floor(yy) + k)) g.put(x, Math.floor(yy) + k, 't'); }
      [[4, 2], [11, 2], [4, 12], [11, 12]].forEach((p) => g.get(p[0], p[1]) && g.put(p[0], p[1], 'X'));
    }
    if (S.star) stamp(g, ['.......t........', '......tyt.......', '....ttyyytt.....', '......tyt.......', '.......t........'].map((r) => r.slice(0, 7) + r.slice(6, 15)), null, 0, 6);
    if (S.studs) [[8, 3], [12, 8], [8, 12], [3, 8], [5, 5], [11, 5], [5, 11], [11, 11]].forEach((p) => g.put(p[0] - (p[0] > 8 ? 1 : 0), p[1] - (p[1] > 8 ? 1 : 0), 'x'));
    if (S.boss) { stamp(g, ['......xx', '.....xXx', '.....xxx', '......xx'].map((r) => r.slice(0, 8)), null, 0, 6); g.put(7, 7, 'X'); }
    if (S.emblem) stamp(g, S.emblem, null, S.eo[0], S.eo[1]);
    if (S.cross) { for (let y = 3; y <= 11; y++) { g.put(7, y, 't'); g.put(8, y, 't'); } for (let x = 4; x <= 11; x++) { g.put(x, 5, 't'); g.put(x, 6, 't'); } }
    if (S.crown) {
      stamp(g, [
        '................', '................', '................', '................',
        '....T..T..T.....', '....TT.TT.TT....', '....TTTTTTTT....', '....TrTTuTrT....', '....TTTTTTTT....',
      ].map((r) => r.slice(0, 16)));
      for (let y = 2; y <= 12; y += 10) for (let x = 4; x <= 11; x += 7) g.put(x, y, 'u');
    }
    if (S.skull) {
      stamp(g, [
        '.....bbbbbb.....',
        '....bbbbbbbb....',
        '....bkkbbkkb....',
        '....bkrbbrkb....',
        '....bbbkkbbb....',
        '.....bbbbbb.....',
        '.....bkbkbb.....',
      ], null, 0, 4);
      [[1, 8], [14, 8], [8, 1]].forEach((p) => g.put(p[0], p[1], 'b'));
      g.put(0, 8, 'b'); g.put(15, 8, 'b');
    }
    if (S.rune) {
      stamp(g, [
        '......gg........',
        '.....g..g.......',
        '....g.GG.g......',
        '....g.GG.g......',
        '.....g..g.......',
        '......gg........',
      ].map((r) => r), null, 1, 3);
      for (let y = 10; y <= 12; y++) g.put(8, y, 'g');
    }
    if (S.leaf) {
      stamp(g, ['.......t', '......tt', '.....tTt', '.....tTt', '......tt', '.......U'].map((r) => r.slice(0, 8)), null, 1, 5);
    }
    if (S.goblin) {
      for (let y = 1; y <= 14; y++) { g.put(6, y, 'd'); g.put(9, y, 'd'); }
      for (let x = 3; x <= 12; x++) { g.put(x, 4, 'n'); g.put(x, 11, 'n'); }
      [[4, 4], [11, 4], [4, 11], [11, 11], [8, 7]].forEach((p) => g.put(p[0], p[1], 'X'));
      stamp(g, ['.......bb.......', '........bb......', '.........bb.....', '..........bb....'], null, -3, 6);
      g.put(5, 7, 'P'); g.put(5, 8, 'P'); g.put(4, 8, 'P');
    }
  }

  function drawArmor(spec) {
    const slot = ARMOR_SLOTS.includes(spec.slot) ? spec.slot : 'chest';
    const style = ARMOR_STYLES.includes(spec.style) ? spec.style : 'cloth';
    const pal = armorPalette(spec.palette);
    const g = new Grid(N);
    if (slot === 'shield') drawShield(g, style);
    else stamp(g, AT[slot][style] || AT[slot].cloth);
    const extras = {};
    if (style === 'mystic' || (style === 'goblin' && slot === 'head')) {
      // tiny glint on mystic glow parts
      extras.post = (colors, grid) => {
        for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) if (grid.get(x, y) === 'G') colors[y * N + x] = '#ffffff';
      };
    }
    return render(g, pal, extras);
  }

  // ====================================================================
  // TRINKETS
  // ====================================================================
  function drawTrinket(spec) {
    const p = spec.palette || {};
    const metal = col(p.metal, '#f0c040'), gem = col(p.gem, '#e83a5a');
    const pal = {
      m: tone3(lighten(metal, 0.45), metal, darken(metal, 0.4)), M: darken(metal, 0.4), L: lighten(metal, 0.7),
      g: tone3(lighten(gem, 0.45), gem, darken(gem, 0.38)), G: lighten(gem, 0.75), w: '#ffffff', k: OUTLINE,
    };
    const g = new Grid(N);
    if (spec.slot === 'amulet') {
      stamp(g, [
        '..mm........mm..',
        '..m..........m..',
        '...m........m...',
        '...m........m...',
        '....m......m....',
        '.....m....m.....',
        '......mmmm......',
        '.......mm.......',
        '.....mmmmmm.....',
        '....mmggggmm....',
        '....mgGgggMm....',
        '....mggggggm....',
        '....mmggggmm....',
        '.....mmggmm.....',
        '.......mm.......',
        '................',
      ]);
      // chain links: alternate light/dark for a beaded look
      for (let y = 0; y < 7; y++) for (let x = 0; x < N; x++) if (g.get(x, y) === 'm' && (x + y) % 2) g.put(x, y, 'M');
    } else {
      stamp(g, [
        '................',
        '................',
        '......gggg......',
        '.....gGggg......',
        '.....gggggg.....',
        '......gggg......',
        '....mmmggmmm....',
        '...mmmmmmmmmm...',
        '..mmm......mmm..',
        '..mm........mm..',
        '..mm........mm..',
        '..mmm......mmm..',
        '...mmmmmmmmmm...',
        '....mmmmmmmm....',
        '................',
        '................',
      ].map((r, i) => (i === 4 ? '.....gggggg.....' : r)));
      g.put(4, 7, 'L');
    }
    return render(g, pal);
  }

  // ====================================================================
  // ITEMS
  // ====================================================================
  const C = {
    glass: tone3('#f4fbff', '#cfe6f2', '#8fb2c8'),
    cork: tone3('#d6a46a', '#a8743e', '#6c4424'),
    red: tone3('#ff8a8a', '#e8283c', '#8c1030'),
    blue: tone3('#8ad8ff', '#2a7cf0', '#1a3a9c'),
    green: tone3('#a8ff8a', '#3cc83c', '#1a7a3a'),
    gold: tone3('#fff6a8', '#ffc828', '#c07818'),
    wood: tone3('#c08a52', '#8a5a32', '#583822'),
    paper: tone3('#fffbec', '#f2e4c0', '#c8ae84'),
    bone: tone3('#fffbe6', '#e6d7b2', '#a88f6c'),
    iron: tone3('#d6dae2', '#8c93a3', '#525868'),
    rock: tone3('#8a7a78', '#62564f', '#3e3434'),
    leather: tone3('#b87a4a', '#8a4e2c', '#56301c'),
  };
  // each item: {rows, pal}; rows use per-item legend
  const ITEMS = {
    potion_red: () => potion(C.red),
    potion_blue: () => potion(C.blue),
    potion_green: () => potion(C.green),
    potion_big_red: () => ({
      rows: [
        '.....cccccc.....',
        '.....cccccc.....',
        '......gggg......',
        '......gggg......',
        '....gggggggg....',
        '...ggqqqqqqgg...',
        '..gqqqqqqqqqqg..',
        '.gqqqqqqqqqqqqg.',
        '.gqqLLLLLLLLqqg.',
        '.gqqLLhhLhhLqqg.',
        '.gqqLLhhhhhLqqg.',
        '.gqqLLLhhhLLqqg.',
        '.gqqLLLLhLLLqqg.',
        '..gqqqqqqqqqqg..',
        '...gggggggggg...',
        '................',
      ],
      pal: { c: C.cork, g: C.glass, q: C.red, L: tone3('#fffbe8', '#f4e8c4', '#cbb088'), h: '#e8283c', w: '#ffffff' },
      px: [[3, 7, 'w'], [3, 6, 'w'], [2, 9, 'w'], [2, 10, 'w']],
    }),
    potion_gold: () => ({
      rows: [
        '.......yy.......',
        '......cccc......',
        '......cccc......',
        '.......gg.......',
        '.......gg.......',
        '......gqqg......',
        '.....gqqqqg.....',
        '....gqqqqqqg....',
        '...gqqqqqqqqg...',
        '...gqqqqqqqqg...',
        '...gqqqqqqqqg...',
        '...gqqqqqqqqg...',
        '....gqqqqqqg....',
        '.....gggggg.....',
        '................',
        '................',
      ],
      pal: { c: tone3('#fff0a0', '#e8b830', '#9a6418'), g: C.glass, q: C.gold, y: '#fff8d0', w: '#ffffff', s: '#ffffff' },
      px: [[5, 8, 'w'], [5, 9, 'w'], [6, 7, 'w'], [8, 9, 's'], [10, 11, 's'], [7, 11, 's'], [13, 4, 's'], [2, 6, 's'], [12, 13, 's']],
      noOutline: ['s@13,4', 's@2,6', 's@12,13'],
    }),
    bread: () => ({
      rows: [
        '................',
        '................',
        '................',
        '................',
        '.....bbbbbb.....',
        '...bbbbbbbbbb...',
        '..bbbbbbbbbbbb..',
        '.bbbbbbbbbbbbbb.',
        '.bbbbbbbbbbbbbb.',
        '.bbbbbbbbbbbbbb.',
        '.bbbbbbbbbbbbbb.',
        '..BBBBBBBBBBBB..',
        '................',
        '................',
        '................',
        '................',
      ],
      pal: { b: tone3('#f6c87a', '#d8913e', '#9a5a24'), B: '#8a4e20', s: '#fbe2a8' },
      px: [[4, 6, 's'], [5, 7, 's'], [7, 5, 's'], [8, 6, 's'], [10, 5, 's'], [11, 6, 's'], [4, 7, 's'], [8, 7, 's'], [11, 7, 's']],
    }),
    stew: () => ({
      rows: [
        '................',
        '.....s...s......',
        '......s...s.....',
        '.....s...s......',
        '................',
        '.bbbbbbbbbbbbbb.',
        '.bqqoqqqgqqqoqb.',
        '.bqgqqqoqqqgqqb.',
        '..wwwwwwwwwwww..',
        '..wwwwwwwwwwww..',
        '...wwwwwwwwww...',
        '....wwwwwwww....',
        '.....WWWWWW.....',
        '................',
        '................',
        '................',
      ],
      pal: { b: tone3('#e8b080', '#b06a3a', '#7a3e1e'), q: tone3('#c8743a', '#9a4a24', '#6a2a14'), o: '#ff9a2a', g: '#5ad04a',
        w: tone3('#d8e0f0', '#9aa6c0', '#5a6480'), W: '#4a4f66', s: '#e8f0ff' },
      noOutlineGroups: ['s'],
    }),
    grog: () => ({
      rows: [
        '................',
        '...fffff........',
        '..fffffffff.....',
        '..fwffffffff....',
        '..hhhhhhhhh.....',
        '..hhhhhhhhhiii..',
        '..hhhhhhhhh...i.',
        '..tttttttttt..i.',
        '..hhhhhhhhh...i.',
        '..hhhhhhhhh..ii.',
        '..hhhhhhhhhii...',
        '..tttttttttt....',
        '..hhhhhhhhh.....',
        '...hhhhhhh......',
        '................',
        '................',
      ],
      pal: { f: tone3('#ffffff', '#f4ecd8', '#cfc0a0'), w: '#ffffff', h: C.wood, t: C.iron, i: C.wood },
    }),
    apple: () => ({
      rows: [
        '................',
        '.......s..ll....',
        '.......sllll....',
        '...rrr.s.rr.....',
        '..rrrrrsrrrrr...',
        '.rrrrrrrrrrrrr..',
        '.rrrrrrrrrrrrr..',
        '.rrrrrrrrrrrrr..',
        '.rrrrrrrrrrrrr..',
        '.rrrrrrrrrrrrr..',
        '..rrrrrrrrrrr...',
        '..rrrrrrrrrrr...',
        '...rrrr.rrrr....',
        '................',
        '................',
        '................',
      ],
      pal: { r: tone3('#ff8a7a', '#e8283c', '#8c1030'), s: '#6a4224', l: tone3('#9aff6a', '#3cc83c', '#1a7a3a'), w: '#ffffff' },
      px: [[3, 5, 'w'], [3, 6, 'w'], [4, 5, 'w']],
    }),
    cheese: () => ({
      rows: [
        '................',
        '................',
        '................',
        '..........yy....',
        '........yyyyy...',
        '......yyyyyyyy..',
        '....yyyyyyyyyy..',
        '..yyyyyyyyyyyy..',
        '.YYYYYYYYYYYYY..',
        '.ccccccccccccc..',
        '.cchcccccchccc..',
        '.ccccccchcccc...',
        '.cccchcccccc....',
        '.cccccccc.......',
        '................',
        '................',
      ],
      pal: { y: tone3('#fff6b0', '#ffe066', '#d8a830'), Y: '#fff2a0', c: tone3('#ffe066', '#f4c430', '#b88418'), h: '#b88418' },
      px: [[6, 6, 'h'], [10, 5, 'h'], [9, 7, 'h']],
    }),
    meat: () => ({
      rows: [
        '................',
        '................',
        '.....rrrrr......',
        '....rrrrrrrr....',
        '...rrrrrrrrrr...',
        '...rrrrrrrrrrr..',
        '...rrrrrrrrrrr..',
        '...rrrrrrrrrrr..',
        '....rrrrrrrrr...',
        '.....rrrrrrr....',
        '......rrrbb.....',
        '.........bbb....',
        '..........bbbb..',
        '..........bbbb..',
        '...........bb...',
        '................',
      ],
      pal: { r: tone3('#e8905a', '#b8562e', '#743018'), b: C.bone, w: '#ffd2a8' },
      px: [[5, 4, 'w'], [6, 3, 'w'], [4, 5, 'w']],
    }),
    pie: () => ({
      rows: [
        '................',
        '................',
        '................',
        '................',
        '....cccccccc....',
        '..cczcczcczccc..',
        '.cfzffzffzffzcc.',
        '.czzzzzzzzzzzzc.',
        '.cffzffzffzffzc.',
        '.czzzzzzzzzzzzc.',
        '..cczcczcczccc..',
        '..pppppppppppp..',
        '...pppppppppp...',
        '................',
        '................',
        '................',
      ],
      pal: { c: tone3('#ffd890', '#e0a050', '#9a6028'), z: tone3('#ffe2a0', '#f0b860', '#b07a3a'), f: tone3('#e05a8a', '#b02a5a', '#701838'), p: tone3('#d0d8e8', '#9aa6c0', '#5a6480') },
    }),
    glowcap: () => ({
      rows: [
        '................',
        '................',
        '.....cccccc.....',
        '...cccccccccc...',
        '..cccccccccccc..',
        '.cccccccccccccc.',
        '.cccccccccccccc.',
        '..UUUUUUUUUUUU..',
        '......ssss......',
        '......ssss......',
        '......ssss......',
        '.....ssssss.....',
        '....gsssssg.....',
        '...gggggggggg...',
        '................',
        '................',
      ],
      pal: { c: tone3('#c8ffff', '#38e0ec', '#1888b8'), U: '#1868a0', s: tone3('#f8fff4', '#d8f0e0', '#90b8b0'), g: tone3('#7ae05a', '#3a9a3a', '#1e5a2a'), d: '#e8ffff', o: '#7af8ff' },
      px: [[4, 4, 'd'], [9, 3, 'd'], [11, 5, 'd'], [6, 5, 'd'], [2, 1, 'o'], [13, 1, 'o'], [14, 9, 'o'], [1, 9, 'o']],
      noOutlineGroups: ['o'],
    }),
    iron_ore: () => ore(tone3('#d8dce8', '#9aa0b0', '#5a6070'), tone3('#c08060', '#8a5a40', '#5a3828')),
    silver_ore: () => ore(tone3('#ffffff', '#dce6f4', '#90a0c0'), tone3('#8aa0c8', '#5a6a8a', '#3a4258'), true),
    wolf_pelt: () => ({
      rows: [
        '................',
        '.....f....f.....',
        '.....ff..ff.....',
        '.....ffffff.....',
        '.ff...fSSf...ff.',
        '.fffffSSSSfffff.',
        '..ffffSSSSffff..',
        '...fffSSSSfff...',
        '...fffSSSSfff...',
        '...fffSSSSfff...',
        '..ffffSSSSffff..',
        '.fffffSSSSfffff.',
        '.ff..fSSSSf..ff.',
        '.......SS.......',
        '.......SS.......',
        '........S.......',
      ],
      pal: { f: tone3('#e6e8f2', '#a2a8bc', '#5e6480'), S: tone3('#8a90a8', '#6a7088', '#454a62'), F: '#7a8098', e: '#2a2030' },
      px: [[4, 7, 'F'], [11, 8, 'F'], [4, 10, 'F'], [11, 10, 'F'], [5, 8, 'F'], [10, 7, 'F'], [7, 4, 'e'], [8, 4, 'e']],
    }),
    slime_gel: () => ({
      rows: [
        '................',
        '................',
        '................',
        '......ssss......',
        '....ssssssss....',
        '...ssssssssss...',
        '..ssssssssssss..',
        '..ssssssssssss..',
        '.ssssssssssssss.',
        '.ssssssssssssss.',
        '.ssssssssssssss.',
        '..ssssssssssss..',
        '...s..ssss..s...',
        '................',
        '................',
        '................',
      ],
      pal: { s: tone3('#c8ff9a', '#5ad84a', '#2a8a3a'), w: '#ffffff', b: '#3aa83a', B: '#c8ff9a' },
      px: [[4, 6, 'w'], [5, 5, 'w'], [3, 7, 'w'], [4, 7, 'B'], [9, 9, 'b'], [10, 8, 'b'], [7, 10, 'b'], [11, 10, 'B'], [6, 7, 'b']],
    }),
    rotfang_tooth: () => ({
      rows: [
        '................',
        '....rr...rr.....',
        '....rrr.rrr.....',
        '.....rrrrrr.....',
        '....tttttttt....',
        '....tttttttt....',
        '....tttttttt....',
        '.....ttttttt....',
        '.....ttttttt....',
        '......tttttt....',
        '.......ttttt....',
        '........tttt....',
        '.........ttt....',
        '..........tt....',
        '...........t....',
        '................',
      ],
      pal: { r: tone3('#a8584a', '#74302a', '#4a1a1e'), t: tone3('#fffbe0', '#e8d89a', '#a8945a'), w: '#ffffff', g: '#8a9a3a', G: '#5a6a2a', k: '#5a4a2a' },
      px: [[5, 5, 'w'], [5, 6, 'w'], [6, 8, 'w'], [7, 9, 'w'], [9, 5, 'g'], [10, 6, 'g'], [10, 5, 'G'], [9, 8, 'g'], [10, 9, 'G'], [8, 6, 'k'], [8, 7, 'k'], [9, 7, 'k']],
    }),
    ember_shard: () => ({
      rows: [
        '.........y......',
        '........yoo.....',
        '........yooo....',
        '.......yoooo....',
        '.......yoOooo...',
        '......yoOOoor...',
        '......yoOOooor..',
        '.....yoOOOoorr..',
        '.....yoOOooorr..',
        '....yooOooorr...',
        '....yoooooorr...',
        '.....yoooorr....',
        '......yoorr.....',
        '.......yrr......',
        '................',
        '................',
      ],
      pal: { y: '#fff4b0', o: tone3('#ffd04a', '#ff8a1e', '#d8461a'), O: '#fff8d8', r: tone3('#ff6a2a', '#c8301a', '#8a1a20'), s: '#ffe27a', S: '#ff9a3a' },
      px: [[3, 3, 's'], [13, 2, 'S'], [2, 9, 'S'], [12, 12, 's'], [14, 7, 's']],
      noOutlineGroups: ['s', 'S'],
      outline: '#4a1418',
    }),
    ring_lost: () => ({
      rows: [
        '................',
        '................',
        '................',
        '.....mmmmmm.....',
        '...mmmmmmmmmm...',
        '..mmm......mmm..',
        '..mm........mm..',
        '..mm........mm..',
        '..mm........mm..',
        '..mmm......mmm..',
        '...mmmmmmmmmm...',
        '.....mmmmmm.....',
        '................',
        '................',
        '................',
        '................',
      ],
      pal: { m: C.gold, w: '#ffffff', s: '#fff8c0' },
      px: [[5, 4, 'w'], [3, 6, 'w'], [12, 2, 's']],
      noOutlineGroups: ['s'],
    }),
    letter: () => ({
      rows: [
        '................',
        '................',
        '................',
        '.pppppppppppppp.',
        '.pPppppppppppPp.',
        '.ppPppppppppPpp.',
        '.pppPppppppPppp.',
        '.ppppPppppPpppp.',
        '.pppppPrrPppppp.',
        '.ppppppRrrppppp.',
        '.pppppprRrppppp.',
        '.pppppppppppppp.',
        '.pppppppppppppp.',
        '................',
        '................',
        '................',
      ],
      pal: { p: tone3('#fffbec', '#f2e4c0', '#c8ae84'), P: '#b89a70', r: '#d82838', R: '#ff6a6a' },
    }),
    key: () => ({
      rows: [
        '................',
        '..........kkk...',
        '.........kk.kk..',
        '.........k...k..',
        '.........kk.kk..',
        '........kkkkk...',
        '.......kk.......',
        '......kk........',
        '.....kk.........',
        '....kk..........',
        '...kkk..........',
        '..kk.kk.........',
        '.kk..k..........',
        '..kk............',
        '................',
        '................',
      ].map((r) => r),
      pal: { k: C.gold, w: '#ffffff' },
      px: [[10, 1, 'w']],
    }),
    coin: () => ({
      rows: [
        '................',
        '................',
        '.....cccccc.....',
        '....cccccccc....',
        '...ccddddddcc...',
        '...cdCCCCCCdc...',
        '...cdCCddCCdc...',
        '...cdCCddCCdc...',
        '...cdCCddCCdc...',
        '...cdCCddCCdc...',
        '...cdCCCCCCdc...',
        '...ccCCCCCCcc...',
        '....cccccccc....',
        '.....cccccc.....',
        '................',
        '................',
      ],
      pal: { c: C.gold, C: '#ffd84a', d: '#c07818', w: '#ffffff' },
      px: [[5, 3, 'w'], [4, 4, 'w']],
    }),
    gold_pile: () => ({
      rows: [
        '................',
        '................',
        '................',
        '.......cc.......',
        '......cccc......',
        '.....cccccc.....',
        '....cccccccc....',
        '...cccccccccc...',
        '..cccccccccccc..',
        '.cccccccccccccc.',
        '.cccccccccccccc.',
        '..cccccccccccc..',
        '................',
        '................',
        '................',
        '................',
      ],
      pal: { c: C.gold, d: '#c07818', w: '#ffffff', D: '#a05a10' },
      px: [[7, 4, 'w'], [4, 8, 'w'], [10, 7, 'w'], [12, 10, 'w'], [5, 6, 'd'], [9, 5, 'd'], [3, 9, 'd'], [8, 8, 'd'], [11, 8, 'd'], [6, 10, 'd'], [13, 9, 'd'], [6, 9, 'D'], [9, 10, 'D']],
    }),
    gem_red: () => gemItem(tone3('#ff9aa8', '#e8283c', '#8c1030')),
    gem_blue: () => gemItem(tone3('#9ad8ff', '#2a7cf0', '#1a3a9c')),
    gem_green: () => gemItem(tone3('#a8ffaa', '#2ac85a', '#14703a')),
    feather: () => ({
      rows: [
        '..........ffff..',
        '.........ffffff.',
        '........fffffff.',
        '.......ffffffff.',
        '......ffffffff..',
        '.....ffffffff...',
        '....fffffffff...',
        '....ffffffff....',
        '...fffffff......',
        '...ffffff.......',
        '..fffff.........',
        '..qqf...........',
        '.qq.............',
        '.q..............',
        '................',
        '................',
      ],
      pal: { f: tone3('#ffffff', '#e8f0ff', '#9aaad0'), q: '#8a6a4a', s: '#b8c4e0' },
      px: [[13, 1, 's'], [12, 2, 's'], [11, 3, 's'], [10, 4, 's'], [9, 5, 's'], [8, 6, 's'], [7, 7, 's'], [6, 8, 's'], [5, 9, 's'], [4, 10, 's'], [3, 11, 's']],
    }),
    herb: () => ({
      rows: [
        '................',
        '.......ll.......',
        '......llll......',
        '..ll..llll..ll..',
        '.llll..ll..llll.',
        '.lllll.s..lllll.',
        '..llll.s.llll...',
        '....lls.sll.....',
        '......sss.......',
        '..ll...s...ll...',
        '.llll..s..llll..',
        '..llll.s.llll...',
        '.....l.s.l......',
        '.......s........',
        '.......s........',
        '................',
      ],
      pal: { l: tone3('#9aff7a', '#3cbc3c', '#1a7038'), s: '#2a7a2a' },
    }),
    bone: () => ({
      rows: [
        '................',
        '...........bb...',
        '..........bbbb..',
        '..........bbbbb.',
        '..........bbbb..',
        '.........bb.b...',
        '........bb......',
        '.......bb.......',
        '......bb........',
        '.....bb.........',
        '..b.bb..........',
        '.bbbb...........',
        'bbbbb...........',
        '.bbbb...........',
        '..bb............',
        '................',
      ].map((r) => '.' + r.slice(0, 15)),
      pal: { b: C.bone },
    }),
    scroll: () => ({
      rows: [
        '................',
        '................',
        '..rrrrrrrrrrrr..',
        '.rrRrrrrrrrrRrr.',
        '..pppppppppppp..',
        '..pkkkkkkkkkpp..',
        '..pppppppppppp..',
        '..pkkkkkkkpppp..',
        '..ppppppaapppp..',
        '..pkkkkkaakkpp..',
        '..pppppppppppp..',
        '..pkkkkpppppp...',
        '..rrrrrrrrrrrr..',
        '.rrRrrrrrrrrRrr.',
        '................',
        '................',
      ],
      pal: { p: tone3('#fffbec', '#f2e4c0', '#c8ae84'), r: tone3('#fff0c8', '#dcc08a', '#9a7a4a'), R: '#8a6a3a', k: '#9a8a7a', a: '#d82838' },
    }),
    book: () => ({
      rows: [
        '................',
        '................',
        '...bbbbbbbbbb...',
        '..bbbbbbbbbbbp..',
        '..btbbbbbbbtbp..',
        '..bbbbbttbbbbp..',
        '..bbbbtyytbbbp..',
        '..bbbbtyytbbbp..',
        '..bbbbbttbbbbp..',
        '..bbbbbbbbbbbp..',
        '..btbbbbbbbtbp..',
        '..bbbbbbbbbbbp..',
        '..BBBBBBBBBBpp..',
        '................',
        '................',
        '................',
      ],
      pal: { b: tone3('#c8704a', '#8a3a2a', '#5a1e1e'), B: '#4a1a1a', p: tone3('#fffbec', '#f2e4c0', '#c8ae84'), t: '#ffc828', y: '#fff6a8' },
    }),
    cat: () => ({
      rows: [
        '................',
        '..g.........g...',
        '..gg.......gg...',
        '..gpg.....gpg...',
        '..gggggggggg....',
        '.gggggggggggg...',
        '.ggEEgggggEEg...',
        '.ggEKgggggEKg...',
        '.gggggnngggggg..',
        'wwgggggnggggggww',
        '..ggggmgmggggg..',
        'ww.gggggggggg.ww',
        '....gggggggg....',
        '................',
        '................',
        '................',
      ].map((r) => r.slice(0, 15) + '.'),
      pal: { g: tone3('#d8dce8', '#9aa0b4', '#5a6078'), p: '#ffa8c0', E: '#7aff5a', K: '#1a1022', n: '#ff8aa8', m: '#4a4060', w: '#f4f4ff' },
      noOutlineGroups: ['w'],
    }),
    lute_string: () => ({
      rows: [
        '................',
        '................',
        '......hhhh......',
        '.....hhhhhh.....',
        '....ssssssss....',
        '....SSSSSSSS....',
        '....ssssssss....',
        '....SSSSSSSS....',
        '....ssssssss....',
        '....SSSSSSSS....',
        '.....hhhhhh.....',
        '......hhhh.s....',
        '............s...',
        '.............s..',
        '..............s.',
        '................',
      ],
      pal: { h: C.wood, s: '#f4ecd0', S: '#c8b888' },
      noOutlineGroups: [],
    }),
    totem_shard: () => ({
      rows: [
        '................',
        '....hhhh.h......',
        '...hhhhhhhh.....',
        '...hrrhhrrhh....',
        '...hrkhhrkhh....',
        '...hhhhhhhhh....',
        '...hhhyyhhhhh...',
        '...hhyhhyhhhh...',
        '...hhhyyhhhhh...',
        '...hhhhhhhhhh...',
        '...hhqqqqqqhh...',
        '...hhhhhhhhh....',
        '....hhhhhhhh....',
        '.....hh.hhh.....',
        '................',
        '................',
      ],
      pal: { h: tone3('#c89a60', '#946a3a', '#5a3e24'), r: '#d82838', k: OUTLINE, y: '#40c8e8', q: '#ffc828' },
    }),
    map: () => ({
      rows: [
        '................',
        '................',
        '..pppPPPPpppp...',
        '..pppPPPPppppp..',
        '..pggPPPPpppp...',
        '..pggPPPPpppp...',
        '..ppgPPPPppppp..',
        '..ppvPvPPpvpp...',
        '..pppPPvPvpxpx..',
        '..pppPPPPpppx...',
        '..pppPPPPppxpx..',
        '..pppPPPPppppp..',
        '..pppPPPPpppp...',
        '................',
        '................',
        '................',
      ],
      pal: { p: tone3('#fffbec', '#f2e4c0', '#c8ae84'), P: '#e0cc9c', g: '#6ab84a', v: '#8a6a4a', x: '#d82838' },
    }),
    crystal: () => ({
      rows: [
        '................',
        '.......c........',
        '......ccC.......',
        '......ccC.......',
        '..c...ccC.......',
        '..ccC.ccC..c....',
        '..ccC.ccC.cCC...',
        '..ccC.ccC.cCC...',
        '..ccCcccCccCC...',
        '...cCcccCccC....',
        '...ccccccccC....',
        '..rrrrrrrrrrr...',
        '.rrrrrrrrrrrrr..',
        '................',
        '................',
        '................',
      ],
      pal: { c: tone3('#f0d8ff', '#b070f0', '#6a30b0'), C: '#5a2898', r: C.rock },
    }),
    bomb: () => ({
      rows: [
        '...........s.s..',
        '............S...',
        '...........s.s..',
        '..........f.....',
        '.........f......',
        '......ccff......',
        '....bbccbbb.....',
        '...bbbbbbbbb....',
        '..bbbbbbbbbbb...',
        '..bbbbbbbbbbb...',
        '..bbbbbbbbbbb...',
        '..bbbbbbbbbbb...',
        '...bbbbbbbbb....',
        '....bbbbbbb.....',
        '................',
        '................',
      ],
      pal: { b: tone3('#6a6a8a', '#3a3a52', '#1e1e2e'), c: C.iron, f: '#d8b888', s: '#ffd84a', S: '#ffffff', w: '#b8c0e0' },
      px: [[5, 8, 'w'], [4, 9, 'w'], [5, 9, 'w']],
      noOutlineGroups: ['s', 'S'],
    }),
    skill_book: () => ({
      rows: [
        '................',
        '................',
        '...bbbbbbbbbb...',
        '..bbbbbbbbbbbp..',
        '..btttttttttbp..',
        '..btbbbggbbtbp..',
        '..btbbgGGgbtbp..',
        '..btbbgGGgbtbp..',
        '..btbbbggbbtbp..',
        '..btbbbbbbbtbp..',
        '..btttttttttbp..',
        '..bbbbbbbbbbbp..',
        '..BBBBBBBBBBpp..',
        '................',
        '................',
        '................',
      ],
      pal: { b: tone3('#8a70f0', '#4a38b0', '#2a1a6a'), B: '#1e144a', p: tone3('#fffbec', '#f2e4c0', '#c8ae84'), t: '#ffc828', g: '#7af8ff', G: '#ffffff', s: '#aaffff' },
      px: [[14, 2, 's'], [1, 5, 's'], [14, 9, 's']],
      noOutlineGroups: ['s'],
    }),
  };
  function potion(liq) {
    return {
      rows: [
        '................',
        '......cccc......',
        '......cccc......',
        '.......gg.......',
        '......gggg......',
        '....gggqqggg....',
        '...gqqqqqqqqg...',
        '..gqqqqqqqqqqg..',
        '..gqqqqqqqqqqg..',
        '..gqqqqqqqqqqg..',
        '..gqqqqqqqqqqg..',
        '...gqqqqqqqqg...',
        '....gqqqqqqg....',
        '.....gggggg.....',
        '................',
        '................',
      ],
      pal: { c: C.cork, g: C.glass, q: liq, w: '#ffffff' },
      px: [[4, 7, 'w'], [4, 8, 'w'], [5, 6, 'w']],
    };
  }
  function ore(metal, rock, shiny) {
    return {
      rows: [
        '................',
        '................',
        '................',
        '......rrrr......',
        '....rrrrrrrr....',
        '...rrmmrrrrrr...',
        '..rrrmmrrrmmrr..',
        '..rrrrrrrrmmrr..',
        '.rrrrrrmmrrrrrr.',
        '.rrmmrrmmrrrrrr.',
        '.rrmmrrrrrrmmrr.',
        '..rrrrrrrrrmmr..',
        '...rrrrrrrrrr...',
        '................',
        '................',
        '................',
      ],
      pal: { r: rock, m: metal, s: '#ffffff' },
      px: shiny ? [[5, 5, 's'], [7, 8, 's'], [11, 6, 's'], [13, 2, 's']] : [[5, 5, 's']],
      noOutlineGroups: shiny ? ['s'] : [],
    };
  }
  function gemItem(t) {
    return {
      rows: [
        '................',
        '................',
        '................',
        '....LLLLLLLL....',
        '...LwLLLLLLLL...',
        '..LLLLLLLLLLLL..',
        '..gggggggggggg..',
        '...gggggggggg...',
        '....gggggggg....',
        '.....gggggg.....',
        '......gggg......',
        '.......gg.......',
        '................',
        '................',
        '................',
        '................',
      ],
      pal: { L: tone3(lighten(t.l, 0.4), t.l, t.b), g: tone3(t.b, t.b, t.d), w: '#ffffff', d: t.d },
      px: [[5, 6, 'L'], [7, 8, 'd'], [9, 7, 'd'], [10, 9, 'd'], [6, 7, 'L']],
    };
  }
  const UNKNOWN = () => ({
    rows: [
      '................',
      '.......nn.......',
      '......nttn......',
      '.......nn.......',
      '......bbbb......',
      '....bbbbbbbb....',
      '...bbbbkkbbbb...',
      '..bbbbkbbkbbbb..',
      '..bbbbbbbkbbbb..',
      '..bbbbbbkbbbbb..',
      '..bbbbbkbbbbbb..',
      '..bbbbbbbbbbbb..',
      '...bbbbkbbbbb...',
      '....bbbbbbbb....',
      '................',
      '................',
    ],
    pal: { b: tone3('#e8c08a', '#c08a52', '#7a4e2a'), n: '#7a4a2c', t: '#d83838', k: '#3a2418' },
  });
  const ITEM_IDS = Object.keys(ITEMS);

  function drawItem(spec) {
    const def = (ITEMS[spec.id] || UNKNOWN)();
    const g = new Grid(N);
    stamp(g, def.rows);
    (def.px || []).forEach((p) => g.put(p[0], p[1], p[2]));
    if (def.noOutlineGroups) for (let i = 0; i < N * N; i++) if (def.noOutlineGroups.includes(g.g[i])) g.noOutline[i] = true;
    const pal = Object.assign({ k: OUTLINE }, def.pal, def.pal2 || {});
    return render(g, pal, { outline: def.outline });
  }

  // ====================================================================
  // public API
  // ====================================================================
  function stableKey(v) {
    if (v === null || typeof v !== 'object') return JSON.stringify(v);
    if (Array.isArray(v)) return '[' + v.map(stableKey).join(',') + ']';
    return '{' + Object.keys(v).sort().filter((k) => v[k] !== undefined).map((k) => JSON.stringify(k) + ':' + stableKey(v[k])).join(',') + '}';
  }
  const cache = new Map();
  const urlCache = new Map();
  function build(spec) {
    switch (spec && spec.kind) {
      case 'weapon': return drawWeapon(spec);
      case 'armor': return drawArmor(spec);
      case 'trinket': return drawTrinket(spec);
      case 'item': return drawItem(spec);
      default: return drawItem({ id: '?' });
    }
  }
  function get(spec) {
    let key;
    try { key = stableKey(spec || {}); } catch (e) { key = String(spec); }
    let c = cache.get(key);
    if (c) return c;
    try { c = build(spec || {}); } catch (e) {
      try { console.warn('Icons: failed to draw', spec, e); } catch (_) { /* ignore */ }
      c = drawItem({ id: '?' });
    }
    cache.set(key, c);
    return c;
  }
  function dataURL(spec) {
    const key = stableKey(spec || {});
    let u = urlCache.get(key);
    if (!u) { u = get(spec).toDataURL(); urlCache.set(key, u); }
    return u;
  }

  return {
    get, dataURL,
    WEAPON_TYPES: WEAPON_TYPES.slice(),
    ARMOR_STYLES: ARMOR_STYLES.slice(),
    ARMOR_SLOTS: ARMOR_SLOTS.slice(),
    ITEM_IDS: ITEM_IDS.slice(),
    GRIP: { x: 3, y: 12 }, // hand position on weapon icons; blade points toward (15,0)
  };
})();
