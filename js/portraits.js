// ============================================================================
// portraits.js — procedural 32x32 pixel-art character portraits (head and
// shoulders, front view). Self-contained classic script; defines `Portraits`.
//
//   Portraits.get(spec)     -> HTMLCanvasElement 32x32, opaque (cached)
//   Portraits.dataURL(spec) -> cached data URL
//
// spec (all optional): { species:'human'|'goblin'|'beast', skin, hair:{style,color},
//   beard, beardColor, eyes, hat, hatColor, clothes, clothesTrim, accessory,
//   expression, age, bg }
// ============================================================================
'use strict';

const Portraits = (() => {
  const W = 32, OUT = '#1a1022';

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
  const col = (h, fb) => { const p = parseHex(h); return p ? toHex(p[0], p[1], p[2]) : fb; };
  function mix(a, b, t) {
    const p = parseHex(a) || [128, 128, 128], q = parseHex(b) || [128, 128, 128];
    return toHex(p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t, p[2] + (q[2] - p[2]) * t);
  }
  const lighten = (h, t) => mix(h, '#fff6dc', t);
  const darken = (h, t) => mix(h, '#2a1438', t);
  const tones = (b, l, d) => ({ l: lighten(b, l == null ? 0.3 : l), b, d: darken(b, d == null ? 0.32 : d) });
  const GREY_HAIR = '#d6d6e0';

  // ------------------------------------------------------------------ canvas
  // Base layer stores materials (auto-shaded later); overlay stores raw colors.
  function Pic() {
    this.mat = new Array(W * W).fill(null);
    this.ov = new Array(W * W).fill(null);
  }
  Pic.prototype.in = (x, y) => x >= 0 && y >= 0 && x < W && y < W;
  Pic.prototype.m = function (x, y, mat) { x = Math.round(x); y = Math.round(y); if (this.in(x, y)) { this.mat[y * W + x] = mat; this.ov[y * W + x] = null; } };
  Pic.prototype.mget = function (x, y) { return this.in(x, y) ? this.mat[y * W + x] : null; };
  Pic.prototype.o = function (x, y, c) { x = Math.round(x); y = Math.round(y); if (this.in(x, y) && c) this.ov[y * W + x] = c; };
  Pic.prototype.oget = function (x, y) { return this.in(x, y) ? this.ov[y * W + x] : null; };
  Pic.prototype.clr = function (x, y) { if (this.in(x, y)) { this.mat[y * W + x] = null; this.ov[y * W + x] = null; } };
  Pic.prototype.hl = function (y, x0, x1, mat) { for (let x = x0; x <= x1; x++) this.m(x, y, mat); };
  Pic.prototype.shl = function (y, x0, x1, mat) { this.hl(y, x0, x1, mat); this.hl(y, W - 1 - x1, W - 1 - x0, mat); };
  Pic.prototype.sm = function (x, y, mat) { this.m(x, y, mat); this.m(W - 1 - x, y, mat); };
  Pic.prototype.so = function (x, y, c) { this.o(x, y, c); this.o(W - 1 - x, y, c); };
  // fill symmetric rows given {y: x0}
  Pic.prototype.rows = function (tbl, mat, grow) {
    grow = grow || 0;
    for (const k of Object.keys(tbl)) { const y = +k, x0 = tbl[k] - grow; this.hl(y, x0, W - 1 - x0, mat); }
  };
  Pic.prototype.disc = function (cx, cy, r, mat, onlyIf) {
    for (let y = Math.floor(cy - r - 1); y <= cy + r + 1; y++) for (let x = Math.floor(cx - r - 1); x <= cx + r + 1; x++) {
      if ((x - cx) * (x - cx) + (y - cy) * (y - cy) <= r * r && (!onlyIf || onlyIf(x, y))) this.m(x, y, mat);
    }
  };

  // ------------------------------------------------------------------ head geometry
  const HUMAN = {
    x0: { 5: 12, 6: 11, 7: 10, 8: 9, 9: 9, 10: 9, 11: 9, 12: 9, 13: 9, 14: 9, 15: 9, 16: 9, 17: 9, 18: 9, 19: 10, 20: 10, 21: 11, 22: 12, 23: 13 },
    top: 5, chin: 23, hairline: 9, eyeY: 14, eyeX: 11, browY: 12, mouthY: 19, earring: [8, 17],
  };
  const GOBLIN = {
    x0: { 7: 12, 8: 10, 9: 9, 10: 8, 11: 8, 12: 8, 13: 8, 14: 8, 15: 8, 16: 8, 17: 8, 18: 8, 19: 8, 20: 9, 21: 9, 22: 10, 23: 12 },
    top: 7, chin: 23, hairline: 10, eyeY: 14, eyeX: 10, browY: 12, mouthY: 20, earring: [4, 14],
  };

  // ------------------------------------------------------------------ spec
  const SKIN = { human: '#f2b98c', goblin: '#78c04a', beast: '#8e8ea4' };
  const EYES = { human: '#3a6ad8', goblin: '#ffd028', beast: '#ffcc22' };
  const HAT_COLORS = { hood: '#5a3a86', chef: '#f6f4ee', bandana: '#d23a3a', helm: '#a8b2c4', crown: '#f8c838', circlet: '#e8cf6a',
    witch: '#3a2a5c', cap: '#8a5a32', skull: '#e8dcc0', veil: '#e6dcf0' };

  function norm(spec) {
    spec = spec || {};
    const species = ['human', 'goblin', 'beast'].includes(spec.species) ? spec.species : 'human';
    const hairIn = spec.hair || {};
    const age = ['young', 'adult', 'old'].includes(spec.age) ? spec.age : 'adult';
    let hairColor = col(hairIn.color, species === 'goblin' ? '#3a2a1e' : '#6a3a1e');
    const hairStyles = ['short', 'long', 'bald', 'bun', 'mohawk', 'braids', 'curly', 'ponytail', 'spiky'];
    const hairStyle = hairStyles.includes(hairIn.style) ? hairIn.style : (species === 'goblin' ? 'bald' : 'short');
    let beardColor = col(spec.beardColor, hairColor);
    if (age === 'old') { hairColor = mix(hairColor, GREY_HAIR, 0.7); beardColor = mix(beardColor, GREY_HAIR, 0.75); }
    const hat = ['none', 'hood', 'chef', 'bandana', 'helm', 'crown', 'circlet', 'witch', 'cap', 'skull', 'veil', 'cowboy', 'turban'].includes(spec.hat) ? spec.hat : 'none';
    return {
      species, age, hat,
      skin: col(spec.skin, SKIN[species]),
      hairStyle, hairColor,
      beard: ['none', 'full', 'goatee', 'mustache', 'long'].includes(spec.beard) ? spec.beard : 'none',
      beardColor,
      eyes: col(spec.eyes, EYES[species]),
      hatColor: col(spec.hatColor, HAT_COLORS[hat] || '#888888'),
      clothes: col(spec.clothes, species === 'goblin' ? '#7a5a3a' : '#4a6ab0'),
      clothesTrim: col(spec.clothesTrim, '#e8c050'),
      hasClothes: species !== 'beast' || !!spec.clothes,
      accessory: ['none', 'glasses', 'scar', 'earring', 'eyepatch', 'warpaint', 'freckles', 'monocle'].includes(spec.accessory) ? spec.accessory : 'none',
      expression: ['neutral', 'happy', 'angry', 'sad', 'surprised'].includes(spec.expression) ? spec.expression : 'neutral',
      bg: col(spec.bg, '#2e4a7a'),
    };
  }

  // ------------------------------------------------------------------ parts
  function drawShoulders(P, S) {
    const rows = { 25: 6, 26: 4, 27: 3, 28: 2, 29: 2, 30: 2, 31: 2 };
    P.rows(rows, 'cloth');
    P.hl(24, 10, 21, 'cloth');
    // neck V
    for (let y = 22; y <= 27; y++) {
      const hw = y <= 25 ? 3 : y === 26 ? 2 : 1;
      P.hl(y, 16 - hw, 15 + hw, 'neck');
    }
    // trim along the V-neck and a center seam
    [[12, 25], [13, 26], [14, 27], [15, 28]].forEach((p) => P.sm(p[0], p[1], 'trim'));
    P.sm(11, 24, 'trim'); P.sm(12, 24, 'cloth');
    for (let y = 29; y <= 31; y++) P.sm(15, y, 'trim');
    // arm seams
    for (let y = 28; y <= 31; y++) { P.o(7, y, darken(S.clothes, 0.45)); P.o(24, y, darken(S.clothes, 0.45)); }
  }
  function drawFurRuff(P) {
    const rows = { 23: 9, 24: 7, 25: 5, 26: 4, 27: 3, 28: 2, 29: 2, 30: 2, 31: 2 };
    P.rows(rows, 'ruff');
    // jagged tufts
    [[8, 22], [11, 22], [5, 24], [3, 26], [1, 29], [6, 23]].forEach((p) => P.sm(p[0], p[1], 'ruff'));
    for (let x = 4; x < 28; x += 3) P.o(x, 28 + (x % 2), null);
  }

  // hair: cap (dome over skull) ----------------------------------------------
  function capRows(G, yTo, extra) {
    extra = extra || 0;
    const t = {};
    t[G.top - 2] = G.x0[G.top] + 1 - extra;
    t[G.top - 1] = G.x0[G.top] - 1 - extra;
    for (let y = G.top; y <= yTo; y++) t[y] = G.x0[y] - 1 - extra;
    return t;
  }
  function hairBack(P, S, G) {
    const st = S.hairStyle;
    if (S.hat === 'hood' || S.hat === 'veil') return;
    if (st === 'long') {
      for (let y = G.top; y <= 27; y++) { const x0 = y < 9 ? G.x0[Math.min(y, 9)] - 1 : 7; P.hl(y, x0, W - 1 - x0, 'hair'); }
    } else if (st === 'curly') {
      const cs = [[10, 6, 4], [15.5, 4, 4.3], [21, 6, 4], [8, 11, 3.6], [23, 11, 3.6], [8, 16, 3], [23, 16, 3], [12, 3.5, 3], [19, 3.5, 3]];
      cs.forEach((c) => P.disc(c[0], c[1] + (G.top - 5), c[2], 'hair'));
    } else if (st === 'ponytail') {
      const tail = [[22, 7], [23, 7], [23, 8], [24, 8], [24, 9], [25, 9], [24, 10], [25, 10], [26, 10], [25, 11], [26, 11], [27, 11], [25, 12], [26, 12], [27, 12], [26, 13], [27, 13], [26, 14], [27, 14], [26, 15], [27, 15], [26, 16], [27, 16], [26, 17], [27, 17], [26, 18], [27, 19], [26, 19], [27, 20]];
      tail.forEach((p) => P.m(p[0], p[1] + (G.top - 5), 'hair'));
      P.m(24, 9 + (G.top - 5), 'trim2'); P.m(25, 10 + (G.top - 5), 'trim2');
    } else if (st === 'braids') {
      for (let y = G.top; y <= 20; y++) { const x0 = y < 9 ? G.x0[Math.min(y, 9)] - 1 : 8; P.hl(y, x0, W - 1 - x0, 'hair'); }
    }
  }
  function hairDrape(P, S, G) {
    if (S.hat === 'hood' || S.hat === 'veil') return;
    if (S.hairStyle === 'long') {
      for (let y = 18; y <= 29; y++) {
        const w = y < 27 ? 3 : y === 27 ? 2 : 1;
        P.hl(y, 7, 7 + w, 'hair'); P.hl(y, W - 8 - w, W - 8, 'hair');
      }
    } else if (S.hairStyle === 'braids') {
      for (let y = 14; y <= 28; y++) {
        const k = (y >> 1) & 1;
        P.hl(y, 7 + k, 9 + k - (y > 26 ? 1 : 0), 'hair');
        P.hl(y, W - 10 - k + (y > 26 ? 1 : 0), W - 8 - k, 'hair');
        if (y % 2 === 0) { P.o(8 + k, y, darken(S.hairColor, 0.4)); P.o(W - 9 - k, y, darken(S.hairColor, 0.4)); }
      }
      P.sm(8, 29, 'trim2'); P.sm(9, 29, 'trim2'); P.sm(8, 30, 'hair'); P.sm(9, 30, 'hair');
    }
  }
  function hairFront(P, S, G) {
    const st = S.hairStyle, H = G.hairline;
    const hidden = S.hat === 'hood' || S.hat === 'veil';
    const dy = G.top - 5;
    const hd = darken(S.hairColor, 0.38), hl = lighten(S.hairColor, 0.35);
    if (st === 'bald' || st === 'mohawk') {
      if (!hidden) {
        P.rows(capRows(G, H, -1), 'skin');
        if (st === 'bald') { P.o(12, G.top - 1, lighten(S.skin, 0.55)); P.o(13, G.top - 1, lighten(S.skin, 0.4)); P.o(11, G.top, lighten(S.skin, 0.4)); }
        if (st === 'bald' && S.age === 'old') for (let y = H; y <= H + 4; y++) { P.sm(G.x0[y] - 1, y, 'hair'); P.sm(G.x0[y], y, 'hair'); }
        if (st === 'mohawk') {
          for (let y = G.top - 1; y <= H; y++) for (let x = G.x0[Math.max(y, G.top)] ; x <= W - 1 - G.x0[Math.max(y, G.top)]; x++) {
            if (x < 14 || x > 17) if ((x + y) % 2 === 0 && y > G.top) P.o(x, y, mix(S.skin, S.hairColor, 0.35));
          }
          for (let y = 0 + dy; y <= H - 1; y++) P.hl(y, 14, 17, 'hair');
          [[13, 2], [18, 2], [13, 4], [18, 4]].forEach((p) => P.m(p[0], p[1] + dy, 'hair'));
          P.m(14, dy - 1, 'hair'); P.m(17, dy - 1, 'hair'); P.m(15, dy - 1, 'hair'); P.m(16, dy - 1, 'hair');
        }
      }
      return;
    }
    if (hidden) {
      // a little fringe peeking out
      if (S.hat === 'veil') P.hl(H + 1, 12, 19, 'hair');
      return;
    }
    // generic cap
    P.rows(capRows(G, H), 'hair');
    if (st === 'short') {
      P.hl(H + 1, G.x0[H + 1], 15, 'hair'); P.hl(H + 2, G.x0[H + 2], 12, 'hair'); P.m(G.x0[H + 3], H + 3, 'hair');
      P.hl(H + 1, 20, W - G.x0[H + 1], 'hair');
      for (let y = H + 1; y <= H + 4; y++) { P.m(G.x0[y] - 1, y, 'hair'); P.m(W - G.x0[y], y, 'hair'); }
      P.o(13, H + 1, hl); P.o(10, H, hd);
    } else if (st === 'long' || st === 'braids') {
      P.hl(H + 1, G.x0[H + 1], 13, 'hair'); P.hl(H + 1, 18, W - 1 - G.x0[H + 1], 'hair');
      P.hl(H + 2, G.x0[H + 2], 11, 'hair'); P.hl(H + 2, 20, W - 1 - G.x0[H + 2], 'hair');
      for (let y = H + 1; y <= 17; y++) { P.m(G.x0[y] - 1, y, 'hair'); P.m(W - G.x0[y], y, 'hair'); P.m(G.x0[y], y, 'hair'); P.m(W - 1 - G.x0[y], y, 'hair'); }
      P.o(15, G.top - 1, hd); P.o(16, G.top - 1, hd); P.o(15, G.top, hd); P.o(16, G.top + 1, hd);
    } else if (st === 'bun') {
      P.disc(15.5, G.top - 3.2, 2.7, 'hair');
      P.hl(G.top - 1, 14, 17, 'trim2');
      P.hl(H + 1, G.x0[H + 1], 12, 'hair'); P.hl(H + 1, 19, W - 1 - G.x0[H + 1], 'hair');
      for (let y = H + 1; y <= H + 4; y++) { P.m(G.x0[y] - 1, y, 'hair'); P.m(W - G.x0[y], y, 'hair'); }
      P.o(15, G.top, hd); P.o(16, G.top + 1, hd);
    } else if (st === 'curly') {
      for (let x = G.x0[H + 1]; x <= W - 1 - G.x0[H + 1]; x++) if (x % 3 !== 1) P.m(x, H + 1, 'hair');
      for (let y = H + 1; y <= 17; y++) { P.m(G.x0[y] - 1, y, 'hair'); P.m(W - G.x0[y], y, 'hair'); }
    } else if (st === 'ponytail') {
      for (let y = H + 1; y <= H + 3; y++) { P.m(G.x0[y] - 1, y, 'hair'); P.m(W - G.x0[y], y, 'hair'); }
      for (let x = 11; x <= 20; x += 3) P.o(x, G.top, hd);
    } else if (st === 'spiky') {
      const top = [
        '.............h....h.............',
        '........h...hh....hh...h........',
        '........hh.hhhh..hhhh.hh........',
        '.....h...hhhhhhhhhhhhhh...h.....',
        '.....hh.hhhhhhhhhhhhhhhh.hh.....',
        '......hhhhhhhhhhhhhhhhhhhh......',
      ];
      top.forEach((r, yy) => { for (let xx = 0; xx < W; xx++) if (r[xx] === 'h') P.m(xx, yy + dy, 'hair'); });
      const fr = [
        '........hhhh.hh..hh.hhhh........',
        '........hh....h..h....hh........',
        '........h..............h........',
        '........h..............h........',
      ];
      const fo = H - 9;
      fr.forEach((r, yy) => { for (let xx = 0; xx < W; xx++) if (r[xx] === 'h') P.m(xx - (S.species === 'goblin' && xx < 16 ? 1 : 0) + (S.species === 'goblin' && xx >= 16 ? 1 : 0), yy + 10 + fo, 'hair'); });
    }
  }

  // ------------------------------------------------------------------ face
  function drawHuman(P, S, G) {
    const earsHidden = ['long', 'braids', 'curly'].includes(S.hairStyle) && !['helm', 'crown', 'circlet', 'witch', 'chef'].includes(S.hat) || ['hood', 'veil', 'helm'].includes(S.hat);
    if (!earsHidden) drawEars(P, S);
    P.rows(G.x0, 'skin');
  }
  function drawEars(P, S) {
    for (let y = 13; y <= 17; y++) P.sm(8, y, 'skin');
    P.sm(7, 14, 'skin'); P.sm(7, 15, 'skin'); P.sm(7, 16, 'skin');
    P.so(8, 15, darken(S.skin, 0.3)); P.so(8, 14, darken(S.skin, 0.18));
  }
  function drawGoblin(P, S, G) {
    // big sideways pointy ears
    const ear = { 8: [1, 2], 9: [1, 4], 10: [2, 7], 11: [3, 8], 12: [4, 8], 13: [5, 8], 14: [6, 8], 15: [7, 8] };
    for (const k of Object.keys(ear)) { const y = +k; P.hl(y, ear[k][0], ear[k][1], 'skin'); P.hl(y, W - 1 - ear[k][1], W - 1 - ear[k][0], 'skin'); }
    const inner = darken(mix(S.skin, '#c84a6a', 0.3), 0.3);
    [[2, 9], [3, 10], [4, 10], [4, 11], [5, 11], [5, 12], [6, 12], [6, 13], [7, 13]].forEach((p) => P.so(p[0], p[1], inner));
    P.rows(G.x0, 'skin');
  }
  function drawBeastHead(P, S) {
    const fur = 'skin';
    // ears
    const ear = { 1: [8, 8], 2: [8, 9], 3: [7, 10], 4: [7, 11], 5: [7, 12], 6: [7, 13], 7: [7, 13] };
    for (const k of Object.keys(ear)) P.shl(+k, ear[k][0], ear[k][1], fur);
    const inner = mix(S.skin, '#e07a8a', 0.45);
    [[8, 3], [9, 3], [8, 4], [9, 4], [10, 4], [9, 5], [10, 5], [11, 5], [9, 6], [10, 6]].forEach((p) => P.so(p[0], p[1], darken(inner, 0.15)));
    const head = { 6: 12, 7: 10, 8: 9, 9: 8, 10: 8, 11: 8, 12: 8, 13: 8, 14: 8, 15: 8, 16: 7, 17: 6, 18: 6, 19: 7, 20: 8, 21: 10 };
    P.rows(head, fur);
    [[5, 17], [5, 18], [6, 20], [7, 21], [9, 22]].forEach((p) => P.sm(p[0], p[1], fur));
    const muz = { 15: 12, 16: 11, 17: 11, 18: 11, 19: 11, 20: 11, 21: 12, 22: 13, 23: 14 };
    P.rows(muz, 'muzzle');
    // forehead mask stripe
    for (let y = 6; y <= 13; y++) { P.o(15, y, darken(S.skin, 0.3)); P.o(16, y, darken(S.skin, 0.3)); }
    P.so(14, 9, darken(S.skin, 0.2)); P.so(13, 7, darken(S.skin, 0.2));
  }

  // eyes, brows, mouth -------------------------------------------------------
  function drawFeatures(P, S, G) {
    const ex = S.expression;
    const k = '#2a1a2a';
    const iris = S.eyes, irisD = darken(S.eyes, 0.55);
    const white = S.species === 'goblin' ? '#f8f0c0' : '#ffffff';
    const browC = S.hairStyle === 'bald' && S.species === 'human' && S.age !== 'old' ? darken(S.skin, 0.45) : darken(S.hairColor, 0.25);
    const ey = G.eyeY, x = G.eyeX; // left eye spans x..x+2, right eye mirrored
    const eye = (pts) => pts.forEach(([dx, dy, c]) => { P.o(x + dx, ey + dy, c); P.o(W - 1 - (x + dx), ey + dy, c); });
    const brow = (pts) => pts.forEach(([dx, dy]) => { P.o(x + dx, G.browY + dy, browC); P.o(W - 1 - (x + dx), G.browY + dy, browC); });
    if (ex === 'happy') {
      eye([[0, 1, k], [1, 0, k], [2, 1, k]]);
      brow([[0, -1], [1, -1], [2, -1]]);
    } else if (ex === 'surprised') {
      eye([[0, -1, k], [1, -1, k], [2, -1, k], [0, 0, white], [1, 0, irisD], [2, 0, white], [0, 1, white], [1, 1, iris], [2, 1, white]]);
      brow([[0, -2], [1, -2], [2, -2]]);
    } else if (ex === 'sad') {
      eye([[1, 0, k], [2, 0, k], [0, 1, k], [1, 1, iris], [2, 1, irisD]]);
      brow([[0, 0], [1, -1], [2, -1]]);
      P.o(x, ey + 2, '#9ad8ff'); P.o(x, ey + 3, '#cdefff');
    } else if (ex === 'angry') {
      eye([[0, 0, k], [1, 0, k], [2, 0, k], [0, 1, white], [1, 1, iris], [2, 1, irisD]]);
      brow([[-1, -1], [0, -1], [1, 0], [2, 1]]);
    } else {
      eye([[0, 0, k], [1, 0, k], [2, 0, k], [0, 1, white], [1, 1, iris], [2, 1, irisD]]);
      brow([[0, 0], [1, 0], [2, 0]]);
    }
    if (S.species === 'goblin') { // heavy brow ridge shadow + glint
      if (ex !== 'happy') { P.o(x + 1, ey + 1, ex === 'surprised' ? iris : iris); P.so(x - 1, ey, k); }
    }
    // nose
    const sd = darken(S.skin, 0.28), sdd = darken(S.skin, 0.45), sl = lighten(S.skin, 0.3);
    if (S.species === 'goblin') {
      const s0 = S.skin;
      [[15, 14, sl], [16, 14, s0], [15, 15, sl], [16, 15, s0], [17, 15, sd], [15, 16, s0], [16, 16, s0], [17, 16, sd],
        [14, 17, sl], [15, 17, s0], [16, 17, s0], [17, 17, sd], [18, 17, sdd],
        [14, 18, sd], [15, 18, sdd], [16, 18, sdd], [17, 18, sd], [18, 18, sdd], [15, 19, sd], [16, 19, sd], [17, 19, sdd], [14, 19, sd]].forEach((p) => P.o(p[0], p[1], p[2]));
    } else {
      P.o(16, 16, sd); P.o(16, 17, sd); P.o(15, 17, sd); P.o(17, 17, sdd);
      if (S.age === 'young') P.o(17, 17, sd);
    }
    // mouth
    const my = G.mouthY, mc = darken(mix(S.skin, '#8a2a3a', 0.5), 0.4), teeth = '#fffbea';
    if (S.species === 'goblin') {
      if (ex === 'happy') {
        P.o(10, my - 1, mc); P.o(21, my - 1, mc);
        for (let xx = 11; xx <= 20; xx++) P.o(xx, my, (xx % 2) ? teeth : '#e8e0c0');
        for (let xx = 12; xx <= 19; xx++) P.o(xx, my + 1, mc);
        P.o(13, my + 1, teeth); P.o(18, my + 1, teeth);
      } else if (ex === 'angry') {
        for (let xx = 11; xx <= 20; xx++) P.o(xx, my, mc);
        for (let xx = 12; xx <= 19; xx++) P.o(xx, my + 1, (xx % 2) ? teeth : mc);
        P.o(11, my - 1, teeth); P.o(20, my - 1, teeth);
      } else if (ex === 'sad') {
        for (let xx = 12; xx <= 19; xx++) P.o(xx, my, mc); P.o(11, my + 1, mc); P.o(20, my + 1, mc);
      } else if (ex === 'surprised') {
        for (let xx = 14; xx <= 17; xx++) { P.o(xx, my, mc); P.o(xx, my + 1, mc); } P.o(14, my, teeth); P.o(17, my, teeth);
      } else {
        for (let xx = 11; xx <= 20; xx++) P.o(xx, my, mc);
        P.o(12, my - 1, teeth); P.o(19, my - 1, teeth);
      }
    } else {
      if (ex === 'happy') {
        P.o(13, my - 1, mc); P.o(18, my - 1, mc);
        P.o(13, my, mc); for (let xx = 14; xx <= 17; xx++) P.o(xx, my, teeth); P.o(18, my, mc);
        for (let xx = 14; xx <= 17; xx++) P.o(xx, my + 1, mc);
      } else if (ex === 'angry') {
        for (let xx = 13; xx <= 18; xx++) P.o(xx, my, mc);
        for (let xx = 14; xx <= 17; xx++) P.o(xx, my, teeth);
        P.o(13, my + 1, mc); P.o(18, my + 1, mc);
      } else if (ex === 'sad') {
        P.o(13, my + 1, mc); P.o(14, my, mc); P.o(15, my, mc); P.o(16, my, mc); P.o(17, my, mc); P.o(18, my + 1, mc);
      } else if (ex === 'surprised') {
        P.o(15, my, mc); P.o(16, my, mc); P.o(15, my + 1, mc); P.o(16, my + 1, mc);
        P.o(14, my, sd); P.o(17, my, sd); P.o(14, my + 1, sd); P.o(17, my + 1, sd);
      } else {
        for (let xx = 14; xx <= 17; xx++) P.o(xx, my, mc);
        P.o(15, my + 1, sd); P.o(16, my + 1, sd);
      }
    }
    // cheeks / age
    if (S.age === 'young' || ex === 'happy') { const bl = mix(S.skin, '#ff5a6a', 0.35); P.so(x - 1, ey + 3, bl); P.so(x, ey + 3, bl); }
    if (S.age === 'old') {
      P.so(x - 2, ey, sd); P.so(x - 2, ey + 2, sd); // crow's feet
      P.so(x + 1, ey + 2, sd); P.so(x + 2, ey + 2, sd); // eye bags
      P.so(13, my - 1, sd); P.so(13, my - 2, sd); // smile lines
      if (S.hat === 'none' || S.hat === 'circlet') { P.o(14, G.hairline + 2, sd); P.o(15, G.hairline + 2, sd); P.o(16, G.hairline + 2, sd); P.o(17, G.hairline + 2, sd); }
    }
  }
  function drawBeastFeatures(P, S) {
    const ex = S.expression, k = '#1a1020';
    const E = S.eyes, ED = darken(S.eyes, 0.6), ridge = darken(S.skin, 0.45);
    // eyes (slanted, menacing)
    const eye = (pts) => pts.forEach(([x, y, c]) => { P.o(x, y, c); P.o(W - 1 - x, y, c); });
    if (ex === 'happy') eye([[10, 13, k], [11, 12, k], [12, 13, k]]);
    else if (ex === 'surprised') eye([[10, 12, E], [11, 12, E], [12, 12, E], [10, 13, E], [11, 13, ED], [12, 13, E]]);
    else eye([[10, 12, k], [11, 12, E], [12, 12, E], [11, 13, E], [12, 13, ED], [13, 13, k]]);
    if (ex === 'angry' || ex === 'neutral') eye([[10, 11, ridge], [11, 11, ridge], [12, 11, ridge], [13, 12, ridge]]);
    if (ex === 'sad') eye([[11, 11, ridge], [12, 10, ridge], [13, 10, ridge]]);
    // nose
    for (let x = 14; x <= 17; x++) { P.o(x, 16, '#201828'); P.o(x, 17, '#201828'); }
    P.o(14, 16, '#5a5068'); P.o(15, 16, '#3a3248');
    P.o(15, 18, darken(S.skin, 0.4)); P.o(16, 18, darken(S.skin, 0.4));
    // mouth
    const mc = '#3a1424', fang = '#fffbea';
    if (ex === 'angry') {
      for (let x = 12; x <= 19; x++) P.o(x, 20, mc);
      for (let x = 13; x <= 18; x++) P.o(x, 21, (x % 2) ? fang : mc);
      P.o(12, 21, fang); P.o(19, 21, fang); P.o(13, 22, fang); P.o(18, 22, fang);
    } else if (ex === 'happy') {
      for (let x = 12; x <= 19; x++) P.o(x, 20, mc);
      P.o(15, 21, '#e85a78'); P.o(16, 21, '#e85a78'); P.o(15, 22, '#e85a78'); P.o(16, 22, '#ff8aa0');
      P.o(13, 21, fang); P.o(18, 21, fang);
    } else if (ex === 'surprised') {
      for (let x = 13; x <= 18; x++) { P.o(x, 20, mc); P.o(x, 21, mc); } P.o(13, 21, fang); P.o(18, 21, fang);
    } else {
      for (let x = 12; x <= 19; x++) P.o(x, 20, mc);
      P.o(13, 21, fang); P.o(18, 21, fang);
    }
  }

  function drawBeard(P, S, G) {
    const b = S.beard;
    if (b === 'none' || S.species === 'beast') return;
    const my = G.mouthY;
    if (b === 'mustache' || b === 'goatee' || b === 'full' || b === 'long') {
      P.hl(my - 1, 12, 19, 'beard'); P.m(12, my, 'beard'); P.m(19, my, 'beard');
      if (b === 'mustache') { P.m(11, my, 'beard'); P.m(20, my, 'beard'); P.m(11, my + 1, 'beard'); P.m(20, my + 1, 'beard'); }
    }
    if (b === 'goatee') { P.hl(my + 2, 14, 17, 'beard'); P.hl(my + 3, 14, 17, 'beard'); P.hl(my + 4, 15, 16, 'beard'); P.hl(my + 5, 15, 16, 'beard'); }
    if (b === 'full' || b === 'long') {
      for (let y = 15; y <= G.chin; y++) {
        const x0 = G.x0[y];
        if (y < my - 1) { P.m(x0, y, 'beard'); P.m(W - 1 - x0, y, 'beard'); if (y > 16) { P.m(x0 + 1, y, 'beard'); P.m(W - 2 - x0, y, 'beard'); } }
        else if (y > my) P.hl(y, x0, W - 1 - x0, 'beard');
        else { P.hl(y, x0, 13, 'beard'); P.hl(y, 18, W - 1 - x0, 'beard'); }
      }
      P.hl(G.chin + 1, 12, 19, 'beard'); P.hl(G.chin + 2, 13, 18, 'beard');
      if (b === 'long') {
        const t = { 26: 11, 27: 11, 28: 12, 29: 13, 30: 14 };
        for (const k of Object.keys(t)) P.hl(+k, t[k], W - 1 - t[k], 'beard');
        P.m(15, 31, 'beard'); P.m(16, 31, 'beard');
      }
    }
  }

  // ------------------------------------------------------------------ hats
  function hatBack(P, S, G) {
    if (S.hat === 'hood') {
      const dy = G.top - 5;
      const t = { 2: 12, 3: 10, 4: 8, 5: 7, 6: 6, 7: 6, 8: 6, 9: 6, 10: 6, 11: 6, 12: 6, 13: 6, 14: 6, 15: 6, 16: 6, 17: 6, 18: 6, 19: 6, 20: 6, 21: 5, 22: 5, 23: 5, 24: 4, 25: 3, 26: 2 };
      const ext = S.species === 'goblin' ? 1 : 0;
      for (const k of Object.keys(t)) { const y = +k + (+k < 21 ? dy : 0); P.hl(y, t[k] - ext, W - 1 - t[k] + ext, 'hat'); }
    } else if (S.hat === 'veil') {
      const t = { 3: 11, 4: 9, 5: 8, 6: 7, 7: 7, 8: 7, 9: 7, 10: 6, 11: 6, 12: 6, 13: 6, 14: 6, 15: 6, 16: 6, 17: 6, 18: 5, 19: 5, 20: 5, 21: 5, 22: 4, 23: 4, 24: 3, 25: 3, 26: 2 };
      for (const k of Object.keys(t)) P.hl(+k, t[k], W - 1 - t[k], 'hat');
    }
  }
  function hatFront(P, S, G) {
    const h = S.hat, dy = G.top - 5, H = G.hairline;
    const hc = S.hatColor;
    if (h === 'none') return;
    if (h === 'hood') {
      // rim framing the face + shadowed forehead
      for (let y = G.top; y <= G.hairline; y++) P.hl(y, G.x0[y] - 1, W - G.x0[y], 'hat');
      for (let y = H + 1; y <= G.chin - 2; y++) { P.m(G.x0[y], y, 'hat'); P.m(W - 1 - G.x0[y], y, 'hat'); }
      P.hl(H + 1, G.x0[H + 1], W - 1 - G.x0[H + 1], 'hat');
      for (let x = G.x0[H + 2] + 1; x <= W - 2 - G.x0[H + 2]; x++) P.o(x, H + 2, darken(S.skin, 0.45));
      for (let x = 12; x <= 19; x++) P.o(x, G.top + 1, darken(hc, 0.25));
    } else if (h === 'veil') {
      for (let y = 9; y <= 21; y++) { P.m(G.x0[y] - 0, y, 'hat'); P.m(W - 1 - G.x0[y], y, 'hat'); }
      P.hl(9, G.x0[9], W - 1 - G.x0[9], 'hat');
      P.hl(8, 9, 22, 'trim'); P.m(15, 9, 'gem'); P.m(16, 9, 'gem');
      for (let y = 11; y <= 25; y += 3) { P.o(7, y, darken(hc, 0.3)); P.o(24, y + 1, darken(hc, 0.3)); }
    } else if (h === 'chef') {
      const puff = [[11, 4.2, 3.3], [15.5, 2.8, 3.8], [20, 4.2, 3.3]];
      puff.forEach((c) => P.disc(c[0], c[1] + dy, c[2], 'hat'));
      for (let y = 4 + dy; y <= 9 + dy; y++) P.hl(y, 9, 22, 'hat');
      P.hl(8 + dy, 9, 22, 'hat2'); P.hl(9 + dy, 9, 22, 'hat2');
      for (let y = 2 + dy; y <= 6 + dy; y++) { P.o(13, y, darken(hc, 0.18)); P.o(18, y, darken(hc, 0.18)); }
    } else if (h === 'bandana') {
      P.rows(capRows(G, H + 1), 'hat');
      for (let x = G.x0[H + 1] - 1; x <= W - G.x0[H + 1]; x++) P.m(x, H + 1, 'hat2');
      const kx = W - G.x0[H] + 1;
      [[kx, H], [kx + 1, H], [kx, H + 1], [kx + 1, H + 1], [kx + 1, H + 2], [kx + 2, H + 2], [kx + 2, H + 3], [kx + 3, H + 4], [kx, H + 2], [kx, H + 3], [kx, H + 4], [kx - 1, H + 5]].forEach((p) => P.m(p[0], p[1], 'hat'));
      for (let y = G.top - 2; y <= H; y++) for (let x = 0; x < W; x++) if (P.mget(x, y) === 'hat' && (x * 3 + y * 2) % 7 === 0) P.o(x, y, '#fff4e8');
    } else if (h === 'helm') {
      P.rows(capRows(G, H + 1, 1), 'hat');
      P.hl(H + 1, G.x0[H + 1] - 2, W + 1 - G.x0[H + 1], 'hat2');
      for (let y = H + 2; y <= H + 9; y++) { P.m(G.x0[y] - 2, y, 'hat'); P.m(G.x0[y] - 1, y, 'hat'); P.m(G.x0[y], y, 'hat'); P.m(W + 1 - G.x0[y], y, 'hat'); P.m(W - G.x0[y], y, 'hat'); P.m(W - 1 - G.x0[y], y, 'hat'); }
      for (let y = H + 2; y <= H + 7; y++) { P.m(15, y, 'hat2'); P.m(16, y, 'hat2'); }
      for (let x = G.x0[H + 1]; x <= W - 1 - G.x0[H + 1]; x += 3) P.o(x, H + 1, lighten(hc, 0.6));
      for (let y = G.top; y <= H - 1; y++) P.o(12, y, lighten(hc, 0.55));
    } else if (h === 'crown') {
      const by = G.top + 2;
      P.hl(by, 10, 21, 'hat'); P.hl(by + 1, 10, 21, 'hat');
      [[10, 3], [13, 2], [15, 3], [16, 3], [18, 2], [21, 3]].forEach(([x, hgt]) => { for (let k = 1; k <= hgt; k++) P.m(x, by - k, 'hat'); });
      P.m(11, by - 1, 'hat'); P.m(20, by - 1, 'hat'); P.m(14, by - 1, 'hat'); P.m(17, by - 1, 'hat');
      P.o(15, by, '#e8283c'); P.o(16, by, '#ff5a6a'); P.o(12, by + 1, '#3ab4ff'); P.o(19, by + 1, '#3ab4ff');
      P.o(13, by - 3, '#ffffff'); P.o(18, by - 3, '#ffffff');
    } else if (h === 'circlet') {
      P.hl(H + 1, G.x0[H + 1] - 1, W - G.x0[H + 1], 'hat');
      P.o(15, H + 1, '#3ae0ff'); P.o(16, H + 1, '#3ae0ff'); P.o(15, H + 2, '#bff6ff');
    } else if (h === 'witch') {
      const by = H - 1;
      const brim = { 0: 5, 1: 2, 2: 4 };
      for (const k of Object.keys(brim)) P.hl(by + +k, brim[k], W - 1 - brim[k], 'hat');
      const cone = [[10, 21], [10, 21], [11, 20], [11, 19], [12, 19], [12, 18], [13, 18], [14, 18], [15, 19], [17, 20], [19, 21], [21, 22]];
      for (let i = 0; i < cone.length; i++) { const y = by - 1 - i; if (y >= 0) P.hl(y, cone[i][0], cone[i][1], 'hat'); }
      P.hl(by - 1, 10, 21, 'hat2'); P.hl(by - 2, 10, 21, 'hat2');
      P.o(15, by - 1, '#ffd84a'); P.o(16, by - 1, '#ffd84a'); P.o(15, by - 2, '#ffd84a'); P.o(16, by - 2, '#ffd84a');
    } else if (h === 'cowboy') {
      const by = H;
      P.hl(by + 1, 3, 28, 'hat2'); P.hl(by, 4, 27, 'hat');
      P.m(2, by - 1, 'hat'); P.m(3, by - 1, 'hat'); P.m(28, by - 1, 'hat'); P.m(29, by - 1, 'hat'); P.m(2, by - 2, 'hat'); P.m(29, by - 2, 'hat');
      for (let i = 1; i <= 6; i++) P.hl(by - i, i === 6 ? 11 : 9, i === 6 ? 20 : 22, 'hat');
      P.hl(by - 1, 9, 22, 'hat2');
      P.o(15, by - 6, darken(hc, 0.35)); P.o(16, by - 6, darken(hc, 0.35)); P.o(15, by - 5, darken(hc, 0.2)); P.o(16, by - 5, darken(hc, 0.2));
      for (let x = 9; x <= 22; x++) P.o(x, by - 1, x % 3 ? '#c42a2a' : '#ffd34a');
      for (let y = by - 5; y <= by - 2; y++) P.o(10, y, lighten(hc, 0.3));
    } else if (h === 'turban') {
      const by = H + 1;
      for (let i = 0; i <= 7; i++) { const inset = i < 2 ? G.x0[Math.min(H, G.top + 2)] - 1 : i < 5 ? 7 + (i - 2) : 9 + (i - 5) * 2; P.hl(by - i, inset, W - 1 - inset, 'hat'); }
      for (let i = 1; i <= 6; i += 2) for (let x = 6; x < W - 6; x++) if ((x + i * 2) % 5 === 0) P.o(x, by - i, darken(hc, 0.25));
      P.o(15, by - 3, '#3ae0ff'); P.o(16, by - 3, '#3ae0ff'); P.o(15, by - 4, '#bff6ff'); P.o(16, by - 2, '#1a8ab0');
      P.o(15, by - 8, '#ffe066'); P.o(15, by - 9, '#ffe066'); P.o(16, by - 10, '#ffe066');
    } else if (h === 'cap') {
      // soft floppy cap drooping to the right, short brim over the brow
      const T = G.top, X = (y) => G.x0[Math.max(T, Math.min(H, y))];
      P.hl(T - 3, 12, 20, 'hat');
      P.hl(T - 2, 10, 23, 'hat');
      P.hl(T - 1, X(T) - 2, 24, 'hat');
      P.hl(T, X(T) - 2, 25, 'hat');
      for (let y = T + 1; y < H; y++) P.hl(y, X(y) - 1, W - X(y) + (y < T + 3 ? 2 : 0), 'hat');
      P.m(25, T + 1, 'hat'); P.m(24, T + 2, 'hat');
      P.hl(H, X(H) - 2, W - X(H), 'hat2');
      P.m(16, T - 4, 'hat2');
      for (let x = 12; x <= 22; x += 3) P.o(x, T - 1, darken(hc, 0.22));
    } else if (h === 'skull') {
      const dy = G.hairline - 9;
      const sk = { 1: 12, 2: 10, 3: 9, 4: 8, 5: 8, 6: 8, 7: 8, 8: 8, 9: 9 };
      for (const k of Object.keys(sk)) P.hl(+k + dy, sk[k], W - 1 - sk[k], 'hat');
      // horns
      [[6, 4], [5, 3], [5, 2], [4, 1], [4, 0], [6, 5], [7, 5]].forEach((p) => P.sm(p[0], p[1] + dy, 'hat2'));
      // sockets + teeth over forehead
      for (const [x, y] of [[11, 4], [12, 4], [11, 5], [12, 5], [13, 5]]) { P.o(x, y + dy, '#1a1020'); P.o(W - 1 - x, y + dy, '#1a1020'); }
      P.o(12, 5 + dy, '#ff3a3a'); P.o(19, 5 + dy, '#ff3a3a');
      P.o(15, 7 + dy, '#3a2a30'); P.o(16, 7 + dy, '#3a2a30');
      for (let x = 10; x <= 21; x++) { P.m(x, 10 + dy, 'hat'); if (x % 2 === 0) P.m(x, 11 + dy, 'hat'); }
      for (let x = 10; x <= 21; x++) P.o(x, 10 + dy, x % 2 ? '#c8b890' : '#fffbe8');
    }
  }

  function drawAccessory(P, S, G) {
    const a = S.accessory, ey = G.eyeY, x = G.eyeX;
    if (a === 'none') return;
    if (a === 'glasses') {
      const f = '#e0b850', fd = '#a07028', lens = '#d8f0ff';
      for (const side of [0, 1]) {
        const xs = side ? [W - 1 - (x + 3), W - 1 - (x - 1)] : [x - 1, x + 3];
        for (let xx = xs[0] + 1; xx < xs[1]; xx++) { P.o(xx, ey - 1, f); P.o(xx, ey + 2, fd); }
        P.o(xs[0], ey, f); P.o(xs[0], ey + 1, fd); P.o(xs[1], ey, f); P.o(xs[1], ey + 1, fd);
        if (S.expression !== 'surprised') { const lx = side ? W - 1 - x : x; P.o(lx, ey, lens); }
      }
      P.o(15, ey, f); P.o(16, ey, f);
    } else if (a === 'scar') {
      const sc = mix(S.skin, '#b8404a', 0.55), sl = lighten(S.skin, 0.4);
      [[x + 1, ey - 3], [x + 1, ey - 2], [x + 2, ey - 1], [x + 1, ey + 2], [x + 2, ey + 3], [x + 2, ey + 4]].forEach((p) => P.o(p[0], p[1], sc));
      P.o(x + 2, ey - 2, sl); P.o(x + 3, ey + 4, sl);
    } else if (a === 'earring') {
      const [ex, eyy] = G.earring;
      P.o(ex, eyy, '#ffd84a'); P.o(ex, eyy + 1, '#ffd84a'); P.o(ex, eyy + 2, '#3ae0ff');
      P.o(W - 1 - ex, eyy, '#ffd84a'); P.o(W - 1 - ex, eyy + 1, '#ffd84a');
    } else if (a === 'eyepatch') {
      const rx = W - 1 - x; // right eye columns rx-2..rx
      const pc = '#1e1420';
      for (let yy = ey - 1; yy <= ey + 2; yy++) for (let xx = rx - 3; xx <= rx + 1; xx++) if (!((yy === ey - 1 || yy === ey + 2) && (xx === rx - 3 || xx === rx + 1))) P.o(xx, yy, pc);
      P.o(rx - 2, ey, '#4a3a50');
      for (let i = 0; i < 9; i++) P.o(rx - 4 - i, ey - 2 - Math.floor(i * 0.7), pc);
      P.o(rx + 2, ey - 1, pc); P.o(rx + 3, ey - 2, pc);
    } else if (a === 'warpaint') {
      const wp = '#e0283c';
      if (S.species === 'goblin') {
        // dark war-mask band across the eyes (eyes stay visible on top of it)
        const band = '#2a2040';
        for (let yy = ey - 1; yy <= ey + 2; yy++) for (let xx = G.x0[yy] + 1; xx <= W - 2 - G.x0[yy]; xx++) {
          if (yy === ey + 2 && (xx < x || xx > W - 1 - x)) continue;
          if (xx >= 14 && xx <= 17 && yy >= ey) continue; // nose bridge
          if (!P.oget(xx, yy) || yy === ey - 1) P.o(xx, yy, band);
        }
        for (let yy = G.mouthY + 2; yy <= G.chin; yy++) { P.o(14, yy, wp); P.o(17, yy, wp); }
      } else {
        for (const side of [0, 1]) {
          const X = (v) => (side ? W - 1 - v : v);
          for (let k = 0; k < 3; k++) { P.o(X(x - 1 + k * 2), ey + 2, wp); P.o(X(x - 1 + k * 2), ey + 3, wp); P.o(X(x - 2 + k * 2), ey + 4, wp); }
        }
      }
      for (let yy = G.hairline + 1; yy <= G.browY; yy++) { P.o(15, yy, wp); P.o(16, yy, wp); }
    } else if (a === 'freckles') {
      const fc = mix(S.skin, '#a0522d', 0.55);
      [[x, ey + 3], [x + 2, ey + 3], [x + 1, ey + 4], [x - 1, ey + 4]].forEach((p) => { P.o(p[0], p[1], fc); P.o(W - 1 - p[0], p[1], fc); });
      P.o(15, ey + 2, fc);
    } else if (a === 'monocle') {
      const rx = W - 1 - x, g = '#f0c040', gd = '#b88418';
      [[rx - 2, ey - 1], [rx - 1, ey - 1], [rx, ey - 1], [rx - 3, ey], [rx + 1, ey], [rx - 3, ey + 1], [rx + 1, ey + 1], [rx - 2, ey + 2], [rx - 1, ey + 2], [rx, ey + 2]].forEach((p) => P.o(p[0], p[1], g));
      P.o(rx - 2, ey, '#ffffff');
      [[rx + 1, ey + 2], [rx + 2, ey + 3], [rx + 2, ey + 4], [rx + 3, ey + 5], [rx + 3, ey + 6], [rx + 3, ey + 7], [rx + 4, ey + 8], [rx + 4, ey + 9], [rx + 4, ey + 10]].forEach((p, i) => P.o(p[0], p[1], i % 2 ? gd : g));
    }
  }

  // ------------------------------------------------------------------ shading
  function shadeAll(P, S, G) {
    const skin = S.skin;
    const pal = {
      hair: tones(S.hairColor, 0.32, 0.38),
      beard: tones(S.beardColor, 0.3, 0.38),
      cloth: tones(S.clothes, 0.25, 0.35),
      trim: tones(S.clothesTrim, 0.35, 0.3),
      trim2: tones(S.clothesTrim, 0.35, 0.3),
      hat: tones(S.hatColor, 0.3, 0.3),
      hat2: tones(darken(S.hatColor, 0.18), 0.25, 0.3),
      gem: { l: '#bff6ff', b: '#3ae0ff', d: '#1a8ab8' },
      ruff: tones(darken(skin, 0.1), 0.25, 0.35),
      muzzle: tones(mix(skin, '#f4f0e8', 0.55), 0.3, 0.2),
      nose: { l: lighten(skin, 0.25), b: skin, d: darken(skin, 0.3) },
    };
    const sk = { l: lighten(skin, 0.22), b: skin, d: darken(skin, 0.22), dd: darken(skin, 0.4) };
    const neck = darken(skin, 0.2), neckD = darken(skin, 0.38);
    const out = new Array(W * W).fill(null);
    const M = (x, y) => P.mget(x, y);
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
      const i = y * W + x, m = P.mat[i];
      if (!m) continue;
      if (m === 'skin') {
        const up = M(x, y - 1), lf = M(x - 1, y), rt = M(x + 1, y), dn = M(x, y + 1);
        if (up && up !== 'skin' && up !== 'nose') out[i] = sk.d; // shadow under hair/hats
        else if (!rt || (rt !== 'skin' && rt !== 'nose' && x > 15)) out[i] = sk.d;
        else if (!dn || dn === 'neck') out[i] = sk.d;
        else if (!lf || (lf !== 'skin' && x < 15) || !up) out[i] = sk.l;
        else out[i] = (x >= 20 && y >= 12) ? mix(sk.b, sk.d, 0.5) : sk.b;
        continue;
      }
      if (m === 'neck') { const up = M(x, y - 1); out[i] = (up === 'skin' || up === 'beard' || x >= 17) ? neckD : neck; continue; }
      const p = pal[m];
      if (!p) { out[i] = '#ff00ff'; continue; }
      const tl = M(x, y - 1) !== m || M(x - 1, y) !== m;
      const br = M(x, y + 1) !== m || M(x + 1, y) !== m;
      out[i] = tl ? p.l : br ? p.d : p.b;
    }
    // hair texture: a few strand lines
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
      const i = y * W + x;
      if (P.mat[i] === 'hair' && out[i] === pal.hair.b) {
        const dx = x - 15.5, dy = (y - G.top - 7) * 1.1, d = Math.sqrt(dx * dx + dy * dy);
        if (S.hairStyle === 'curly') { const q = (x + 2 * y) % 4; if (q === 0) out[i] = pal.hair.l; else if (q === 2) out[i] = pal.hair.d; }
        else if (dx < -1.5 && dy < -2 && d >= 6.6 && d <= 7.8) out[i] = pal.hair.l;
        else if (y > G.top + 8 && x % 3 === 0) out[i] = pal.hair.d;
      }
      if (P.mat[i] === 'beard' && out[i] === pal.beard.b && y > G.mouthY && (x % 3 === 1)) out[i] = pal.beard.d;
      if (P.mat[i] === 'cloth' && out[i] === pal.cloth.b && x > 20) out[i] = mix(pal.cloth.b, pal.cloth.d, 0.6);
      if (P.mat[i] === 'ruff' && out[i] === pal.ruff.b && ((x + y * 2) % 5 === 0)) out[i] = pal.ruff.d;
      if (P.ov[i]) out[i] = P.ov[i];
    }
    return out;
  }

  function background(S) {
    const bayer = [[0, 8, 2, 10], [12, 4, 14, 6], [3, 11, 1, 9], [15, 7, 13, 5]];
    const c1 = lighten(S.bg, 0.1), c2 = darken(S.bg, 0.16);
    const res = new Array(W * W);
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
      const dx = (x - 15.5) / 16;
      const t = Math.min(1, Math.max(0, (y - 7) / 22 + 0.35 * dx * dx));
      res[y * W + x] = t * 16 > bayer[y & 3][x & 3] + 0.5 ? c2 : c1;
    }
    return res;
  }

  function build(spec) {
    const S = norm(spec);
    const P = new Pic();
    const G = S.species === 'goblin' ? GOBLIN : HUMAN;
    if (S.species === 'beast') {
      if (S.hasClothes) drawShoulders(P, S); else drawFurRuff(P);
      drawBeastHead(P, S);
      if (S.hat !== 'none' && S.hat !== 'hood' && S.hat !== 'veil') hatFront(P, S, Object.assign({}, HUMAN, { top: 6, hairline: 8 }));
      drawBeastFeatures(P, S);
      drawAccessory(P, S, Object.assign({}, HUMAN, { eyeY: 12, eyeX: 10, earring: [7, 7] }));
    } else {
      hatBack(P, S, G);
      hairBack(P, S, G);
      drawShoulders(P, S);
      hairDrape(P, S, G);
      if (S.species === 'goblin') drawGoblin(P, S, G); else drawHuman(P, S, G);
      hairFront(P, S, G);
      drawBeard(P, S, G);
      drawFeatures(P, S, G);
      hatFront(P, S, G);
      drawAccessory(P, S, G);
    }
    const fg = shadeAll(P, S, S.species === 'goblin' ? GOBLIN : HUMAN);
    // outline the character silhouette
    const res = background(S);
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
      const i = y * W + x;
      if (fg[i]) { res[i] = fg[i]; continue; }
      const nb = (xx, yy) => xx >= 0 && yy >= 0 && xx < W && yy < W && fg[yy * W + xx];
      if (nb(x - 1, y) || nb(x + 1, y) || nb(x, y - 1) || nb(x, y + 1)) res[i] = OUT;
    }
    const c = document.createElement('canvas');
    c.width = W; c.height = W;
    const ctx = c.getContext('2d');
    const img = ctx.createImageData(W, W);
    for (let i = 0; i < W * W; i++) {
      const p = parseHex(res[i]) || [0, 0, 0];
      img.data[i * 4] = p[0]; img.data[i * 4 + 1] = p[1]; img.data[i * 4 + 2] = p[2]; img.data[i * 4 + 3] = 255;
    }
    ctx.putImageData(img, 0, 0);
    return c;
  }

  // ------------------------------------------------------------------ API
  function stableKey(v) {
    if (v === null || typeof v !== 'object') return JSON.stringify(v);
    if (Array.isArray(v)) return '[' + v.map(stableKey).join(',') + ']';
    return '{' + Object.keys(v).sort().filter((k) => v[k] !== undefined).map((k) => JSON.stringify(k) + ':' + stableKey(v[k])).join(',') + '}';
  }
  const cache = new Map(), urls = new Map();
  function get(spec) {
    let key;
    try { key = stableKey(spec || {}); } catch (e) { key = String(spec); }
    let c = cache.get(key);
    if (c) return c;
    try { c = build(spec); } catch (e) {
      try { console.warn('Portraits: failed to draw', spec, e); } catch (_) { /* ignore */ }
      c = build({});
    }
    cache.set(key, c);
    return c;
  }
  function dataURL(spec) {
    const key = stableKey(spec || {});
    let u = urls.get(key);
    if (!u) { u = get(spec).toDataURL(); urls.set(key, u); }
    return u;
  }
  return { get, dataURL };
})();
