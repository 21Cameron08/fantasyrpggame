// ============================================================================
// util.js — math, random, color and misc helpers shared by every module
// ============================================================================
'use strict';

const U = (() => {
  const TAU = Math.PI * 2;

  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  const lerp = (a, b, t) => a + (b - a) * t;
  const invLerp = (a, b, v) => (b === a ? 0 : (v - a) / (b - a));
  const smooth = (t) => t * t * (3 - 2 * t);
  const easeOut = (t) => 1 - (1 - t) * (1 - t);
  const easeOutCubic = (t) => 1 - Math.pow(1 - t, 3);
  const easeIn = (t) => t * t;
  const easeInOut = (t) => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2);
  const easeOutBack = (t) => { const c1 = 1.70158, c3 = c1 + 1; return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2); };
  const dist = (ax, ay, bx, by) => Math.hypot(bx - ax, by - ay);
  const dist2 = (ax, ay, bx, by) => { const dx = bx - ax, dy = by - ay; return dx * dx + dy * dy; };
  const angleTo = (ax, ay, bx, by) => Math.atan2(by - ay, bx - ax);
  const angleDiff = (a, b) => { let d = (b - a) % TAU; if (d > Math.PI) d -= TAU; if (d < -Math.PI) d += TAU; return d; };
  const approach = (v, target, step) => (v < target ? Math.min(v + step, target) : Math.max(v - step, target));
  const damp = (a, b, rate, dt) => lerp(a, b, 1 - Math.exp(-rate * dt));

  // --- RNG ---------------------------------------------------------------
  function mulberry32(seed) {
    let a = seed >>> 0;
    return function () {
      a |= 0; a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function hashStr(s) {
    let h = 2166136261 >>> 0;
    for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
    return h >>> 0;
  }
  class RNG {
    constructor(seed) { this.f = mulberry32(typeof seed === 'string' ? hashStr(seed) : (seed >>> 0)); }
    next() { return this.f(); }
    range(a, b) { return a + (b - a) * this.f(); }
    int(a, b) { return a + Math.floor(this.f() * (b - a + 1)); }
    pick(arr) { return arr[Math.floor(this.f() * arr.length)]; }
    chance(p) { return this.f() < p; }
    weighted(items, wkey = 'w') {
      let tot = 0; for (const it of items) tot += it[wkey];
      let r = this.f() * tot;
      for (const it of items) { r -= it[wkey]; if (r <= 0) return it; }
      return items[items.length - 1];
    }
  }
  const rand = (a = 0, b = 1) => a + Math.random() * (b - a);
  const randInt = (a, b) => a + Math.floor(Math.random() * (b - a + 1));
  const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
  const chance = (p) => Math.random() < p;

  // integer hash noise
  function hash2(x, y, seed = 0) {
    let h = (x | 0) * 374761393 + (y | 0) * 668265263 + seed * 2147483647;
    h = (h ^ (h >>> 13)) * 1274126177;
    h = h ^ (h >>> 16);
    return ((h >>> 0) % 100000) / 100000;
  }
  function valueNoise(x, y, seed = 0) {
    const xi = Math.floor(x), yi = Math.floor(y);
    const xf = x - xi, yf = y - yi;
    const a = hash2(xi, yi, seed), b = hash2(xi + 1, yi, seed);
    const c = hash2(xi, yi + 1, seed), d = hash2(xi + 1, yi + 1, seed);
    const u = smooth(xf), v = smooth(yf);
    return lerp(lerp(a, b, u), lerp(c, d, u), v);
  }
  function fbm(x, y, seed = 0, oct = 4) {
    let amp = 0.5, f = 1, s = 0, n = 0;
    for (let i = 0; i < oct; i++) { s += amp * valueNoise(x * f, y * f, seed + i * 17); n += amp; amp *= 0.5; f *= 2; }
    return s / n;
  }

  // --- Color ---------------------------------------------------------------
  const _rgbCache = new Map();
  function hexToRgb(hex) {
    let c = _rgbCache.get(hex);
    if (c) return c;
    let h = hex.replace('#', '');
    if (h.length === 3) h = h.split('').map((ch) => ch + ch).join('');
    c = [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)];
    _rgbCache.set(hex, c);
    return c;
  }
  const toHex = (n) => clamp(Math.round(n), 0, 255).toString(16).padStart(2, '0');
  const rgbToHex = (r, g, b) => '#' + toHex(r) + toHex(g) + toHex(b);
  function mix(a, b, t) {
    const A = hexToRgb(a), B = hexToRgb(b);
    return rgbToHex(lerp(A[0], B[0], t), lerp(A[1], B[1], t), lerp(A[2], B[2], t));
  }
  // amt > 0 lightens toward white, < 0 darkens toward a cool shadow (pixel-art hue shifting)
  function shade(hex, amt) {
    if (amt >= 0) return mix(hex, '#fff6e0', amt);
    return mix(hex, '#1a1030', -amt);
  }
  function rgba(hex, a) { const c = hexToRgb(hex); return `rgba(${c[0]},${c[1]},${c[2]},${a})`; }

  // --- Misc ----------------------------------------------------------------
  function shuffle(arr, rng) {
    const r = rng ? () => rng.next() : Math.random;
    for (let i = arr.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [arr[i], arr[j]] = [arr[j], arr[i]]; }
    return arr;
  }
  let _uid = 1;
  const uid = () => _uid++;
  const fmt = (n) => Math.round(n).toLocaleString('en-US');
  const deepClone = (o) => JSON.parse(JSON.stringify(o));
  const escapeHtml = (s) => String(s).replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));

  return {
    TAU, clamp, lerp, invLerp, smooth, easeOut, easeOutCubic, easeIn, easeInOut, easeOutBack,
    dist, dist2, angleTo, angleDiff, approach, damp,
    RNG, hashStr, rand, randInt, pick, chance, hash2, valueNoise, fbm,
    hexToRgb, rgbToHex, mix, shade, rgba,
    shuffle, uid, fmt, deepClone, escapeHtml,
  };
})();

// Isometric constants: a tile is a 32x16 diamond, one height level is 16px.
const TW = 32, TH = 16, HW = 16, HH = 8, LV = 16;
// project world (tiles) to screen (pixels, before camera). z in pixels.
function isoX(x, y) { return (x - y) * HW; }
function isoY(x, y, z) { return (x + y) * HH - (z || 0); }
