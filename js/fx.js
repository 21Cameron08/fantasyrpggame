// ============================================================================
// fx.js — particles, sword smears, hit sparks, damage numbers, lighting,
// screen effects (shake, flash, vignette, rain, god-rays, fog)
// ============================================================================
'use strict';

const FX = (() => {
  const parts = [];
  const smears = [];
  const ghosts = [];
  const MAX = 1400;
  let shakeAmt = 0, shakeT = 0, flashA = 0, flashCol = '#ffffff';
  const cam = { x: 0, y: 0, w: 320, h: 200 };

  function P(type, x, y, z, o) {
    if (parts.length >= MAX) parts.splice(0, 50);
    const p = Object.assign({ type, x, y, z: z || 0, vx: 0, vy: 0, vz: 0, g: 0, drag: 0, life: 1, t: 0, size: 1, col: '#ffffff', glow: false, ground: false }, o);
    parts.push(p);
    return p;
  }

  // ------------------------------------------------------------ spawners
  function burst(x, y, z, n, o = {}) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * U.TAU, sp = U.rand(o.spMin || 0.8, o.sp || 3);
      P(o.type || 'pix', x, y, z, {
        vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, vz: U.rand(o.vzMin || 20, o.vz || 80), g: o.g !== undefined ? o.g : 220,
        drag: o.drag || 1.5, life: U.rand(o.lifeMin || 0.35, o.life || 0.8), size: o.size || (Math.random() < 0.3 ? 2 : 1),
        col: Array.isArray(o.col) ? U.pick(o.col) : o.col || '#ffffff', glow: !!o.glow, bounce: o.bounce,
      });
    }
  }
  function sparks(x, y, z, ang, n, cols, spread = 1.2, speed = 9) {
    for (let i = 0; i < n; i++) {
      const a = ang + U.rand(-spread, spread), sp = U.rand(speed * 0.4, speed);
      P('spark', x, y, z, { vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, vz: U.rand(-20, 60), g: 120, drag: 4, life: U.rand(0.15, 0.35), col: U.pick(cols), glow: true });
    }
  }
  function hit(x, y, z, ang, opts = {}) {
    const cols = opts.cols || ['#ffffff', '#fff4c0', '#ffd34a'];
    sparks(x, y, z, ang, opts.crit ? 16 : 9, cols, 1.0, opts.crit ? 12 : 9);
    P('flash', x, y, z, { life: 0.12, size: opts.crit ? 14 : 9, col: '#ffffff', glow: true });
    P('xslash', x, y, z, { life: opts.crit ? 0.25 : 0.18, size: opts.crit ? 18 : 12, ang: ang + U.rand(-0.4, 0.4), col: opts.crit ? '#ffe066' : '#ffffff', glow: true });
    if (opts.blood) burst(x, y, z, opts.crit ? 10 : 6, { col: opts.blood, sp: 3.5, vz: 90, life: 0.7, g: 300, bounce: true });
  }
  function dust(x, y, n = 4, col = '#d4c4a0') {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * U.TAU;
      P('puff', x + Math.cos(a) * 0.15, y + Math.sin(a) * 0.15, 1, { vx: Math.cos(a) * U.rand(0.3, 1.2), vy: Math.sin(a) * U.rand(0.3, 1.2), vz: U.rand(5, 20), g: 0, drag: 3, life: U.rand(0.35, 0.6), size: U.rand(2, 4), col });
    }
  }
  function ring(x, y, r, col, life = 0.35, thick = 2, z = 1) {
    P('ring', x, y, z, { life, size: r, col, thick, glow: true });
  }
  function text(x, y, z, str, col, opts = {}) {
    P('text', x, y, z, { vz: opts.vz || 70, g: opts.g !== undefined ? opts.g : 160, life: opts.life || 0.9, str: String(str), col, scale: opts.scale || 1, vx: U.rand(-0.4, 0.4), vy: U.rand(-0.4, 0.4), drag: 2, outline: opts.outline || '#170e22', pop: opts.pop || 0, glow: true });
  }
  function smoke(x, y, z, o = {}) {
    P('smoke', x + U.rand(-0.05, 0.05), y + U.rand(-0.05, 0.05), z, { vx: o.vx !== undefined ? o.vx : U.rand(0.05, 0.25), vy: o.vy !== undefined ? o.vy : U.rand(-0.25, -0.05), vz: o.vz || U.rand(10, 18), life: o.life || U.rand(1.8, 3), size: o.size || U.rand(2, 3), grow: o.grow || 2.2, col: o.col || '#c8c0d0', a: o.a || 0.55, g: 0, drag: 0.3 });
  }
  function ember(x, y, z, o = {}) {
    P('ember', x + U.rand(-0.15, 0.15), y + U.rand(-0.15, 0.15), z, { vx: U.rand(-0.3, 0.3), vy: U.rand(-0.3, 0.3), vz: U.rand(18, 40), g: -10, drag: 0.8, life: U.rand(0.6, 1.4), col: U.pick(o.cols || ['#ffd34a', '#ff8a2a', '#ff5a1a']), glow: true, size: Math.random() < 0.2 ? 2 : 1 });
  }
  function star(x, y, z, col = '#ffffff', life = 0.6, size = 3) {
    P('star', x, y, z, { life, col, size, glow: true, vz: 6, g: 0 });
  }
  function leaf(x, y, z, col) {
    P('leaf', x, y, z, { vx: U.rand(0.2, 0.6), vy: U.rand(-0.1, 0.3), vz: -U.rand(6, 12), g: 0, life: U.rand(3, 5), col, ph: Math.random() * 6, drag: 0 });
  }
  function firefly(x, y) {
    P('firefly', x, y, U.rand(6, 24), { life: U.rand(4, 9), ph: Math.random() * 6, col: U.pick(['#d8ff7a', '#fff07a', '#9affc8']), glow: true, g: 0, drag: 0 });
  }
  function note(x, y, z) {
    P('note', x, y, z, { vx: U.rand(-0.3, 0.3), vy: U.rand(-0.3, 0.1), vz: 16, g: 0, life: 1.6, col: U.pick(['#ffe066', '#ff8ac0', '#8ad0ff', '#b4f07a']), glow: true, ph: Math.random() * 6 });
  }
  function heart(x, y, z) { P('heart', x, y, z, { vz: 14, g: 0, life: 1.2, col: '#ff5a8a', glow: true }); }
  function zzz(x, y, z) { P('text', x, y, z, { vz: 10, g: 0, life: 1.6, str: 'Z', col: '#e0e8ff', scale: 1, vx: 0.2, vy: -0.1, drag: 0, outline: '#170e22', glow: true }); }
  function steam(x, y, z) { smoke(x, y, z, { col: '#f0f0ff', a: 0.4, size: 1.5, life: 1.4, vz: 14 }); }
  function splash(x, y) {
    burst(x, y, 0, 8, { col: ['#a6ecff', '#ffffff', '#4cb2e6'], sp: 1.5, vz: 70, life: 0.5, g: 260 });
    ring(x, y, 6, '#d0f6ff', 0.5, 1, 0);
  }
  // crack decal on ground
  function crack(x, y, size = 1) { P('crack', x, y, 0, { life: 1.6, size, ground: true, seed: Math.random() * 1000 }); }
  function scorch(x, y, size = 1) { P('scorch', x, y, 0, { life: 3, size, ground: true }); }

  // --------------------------------------------------------- sword smears
  // o: {x,y,z, a0, a1, r0, r1, dur, fade, cols:[outer,mid,core], plane:'ground'|'vertical'|'line', dir(angle for vertical/line), follow(entity)}
  function smear(o) {
    const s = Object.assign({ t: 0, dur: 0.12, fade: 0.16, r0: 0.35, r1: 1.2, z: 10, plane: 'ground', cols: ['#8ab0ff', '#d0e4ff', '#ffffff'], width: 1 }, o);
    smears.push(s);
    return s;
  }
  function ghost(spr, sx, sy, flip, col, life = 0.25, x, y, z) {
    ghosts.push({ spr, x, y, z, flip, col, life, t: 0 });
  }

  // ---------------------------------------------------------------- update
  function update(dt) {
    for (let i = parts.length - 1; i >= 0; i--) {
      const p = parts[i];
      p.t += dt;
      if (p.t >= p.life) { parts.splice(i, 1); continue; }
      if (p.type === 'firefly') {
        p.x += Math.sin(p.t * 0.9 + p.ph) * 0.25 * dt; p.y += Math.cos(p.t * 0.7 + p.ph * 2) * 0.25 * dt; p.z += Math.sin(p.t * 1.3 + p.ph) * 4 * dt;
        continue;
      }
      if (p.type === 'tumble') {
        p.x += p.vx * dt; p.y += p.vy * dt; p.vz -= p.g * dt; p.z += p.vz * dt;
        if (p.z < 0) { p.z = 0; p.vz = U.rand(25, 60); }
        continue;
      }
      if (p.type === 'leaf') { p.x += (p.vx + Math.sin(p.t * 2 + p.ph) * 0.5) * dt; p.y += p.vy * dt; p.z += p.vz * dt; if (p.z < 0) { p.z = 0; p.vz = 0; p.vx = 0; p.vy = 0; } continue; }
      if (p.drag) { const k = Math.exp(-p.drag * dt); p.vx *= k; p.vy *= k; if (p.type !== 'text') p.vz *= p.type === 'smoke' ? 1 : 1; }
      p.x += p.vx * dt; p.y += p.vy * dt;
      p.vz -= p.g * dt; p.z += p.vz * dt;
      if (p.z < 0 && p.g > 0) {
        p.z = 0;
        if (p.bounce && Math.abs(p.vz) > 30) { p.vz = -p.vz * 0.35; p.vx *= 0.5; p.vy *= 0.5; }
        else { p.vz = 0; p.vx *= 0.7; p.vy *= 0.7; }
      }
    }
    for (let i = smears.length - 1; i >= 0; i--) {
      const s = smears[i];
      s.t += dt;
      if (s.follow) { s.x = s.follow.x; s.y = s.follow.y; }
      if (s.t > s.dur + s.fade) smears.splice(i, 1);
    }
    for (let i = ghosts.length - 1; i >= 0; i--) { const g = ghosts[i]; g.t += dt; if (g.t > g.life) ghosts.splice(i, 1); }
    if (shakeT > 0) { shakeT -= dt; if (shakeT <= 0) shakeAmt = 0; }
    flashA = Math.max(0, flashA - dt * 3);
  }

  function shake(amt, dur = 0.2) {
    if (!Game.settings.shake) return;
    if (amt >= shakeAmt || shakeT <= 0) { shakeAmt = amt; shakeT = dur; }
  }
  function shakeOffset() {
    if (shakeT <= 0) return [0, 0];
    const k = shakeAmt * Math.min(1, shakeT * 6);
    return [Math.round(U.rand(-k, k)), Math.round(U.rand(-k, k))];
  }
  function flash(col = '#ffffff', a = 0.6) { flashCol = col; flashA = a; }

  // ----------------------------------------------------------------- draw
  const sx = (x, y) => isoX(x, y) - cam.x;
  const sy = (x, y, z) => isoY(x, y, z) - cam.y;

  function drawGround(ctx) {
    for (const p of parts) {
      if (!p.ground) continue;
      const X = Math.round(sx(p.x, p.y)), Y = Math.round(sy(p.x, p.y, 0));
      const a = 1 - p.t / p.life;
      if (p.type === 'crack') {
        ctx.fillStyle = `rgba(30,20,40,${0.7 * a})`;
        const rng = new U.RNG(Math.floor(p.seed));
        for (let k = 0; k < 6; k++) {
          let x = X, y = Y, ang = (k / 6) * U.TAU + rng.range(-0.3, 0.3);
          const len = (6 + rng.int(0, 8)) * p.size;
          for (let s = 0; s < len; s++) { x += Math.cos(ang); y += Math.sin(ang) * 0.5; ang += rng.range(-0.4, 0.4); ctx.fillRect(Math.round(x), Math.round(y), 1, 1); }
        }
      } else if (p.type === 'scorch') {
        ctx.fillStyle = `rgba(20,10,10,${0.45 * a})`;
        Px.ellipse(ctx, X, Y, 10 * p.size, 5 * p.size);
      }
    }
  }

  function drawParts(ctx, emissive) {
    for (const p of parts) {
      if (p.ground || !!p.glow !== emissive) continue;
      const X = Math.round(sx(p.x, p.y)), Y = Math.round(sy(p.x, p.y, p.z));
      if (X < -40 || Y < -40 || X > cam.w + 40 || Y > cam.h + 40) continue;
      const k = p.t / p.life, a = 1 - k;
      switch (p.type) {
        case 'pix':
          ctx.fillStyle = p.col; ctx.globalAlpha = k > 0.7 ? (1 - k) / 0.3 : 1;
          ctx.fillRect(X, Y, p.size, p.size); ctx.globalAlpha = 1; break;
        case 'spark': {
          const X2 = Math.round(sx(p.x - p.vx * 0.03, p.y - p.vy * 0.03)), Y2 = Math.round(sy(p.x - p.vx * 0.03, p.y - p.vy * 0.03, p.z - p.vz * 0.03));
          ctx.globalAlpha = a; Px.line(ctx, X, Y, X2, Y2, p.col); ctx.globalAlpha = 1; break;
        }
        case 'flash':
          ctx.globalAlpha = a; Px.ellipse(ctx, X, Y, p.size * a + 2, p.size * a * 0.8 + 2, p.col); ctx.globalAlpha = 1; break;
        case 'xslash': {
          const L = p.size * (k < 0.3 ? k / 0.3 : 1), w = a;
          const c = Math.cos(p.ang), s = Math.sin(p.ang);
          ctx.globalAlpha = w;
          Px.fillPoly(ctx, [[X - c * L, Y - s * L], [X + s * 1.5, Y - c * 1.5], [X + c * L, Y + s * L], [X - s * 1.5, Y + c * 1.5]], p.col);
          ctx.globalAlpha = 1; break;
        }
        case 'puff':
          ctx.globalAlpha = a * 0.7; Px.ellipse(ctx, X, Y, p.size * (0.6 + k), p.size * (0.5 + k * 0.7), p.col); ctx.globalAlpha = 1; break;
        case 'smoke': {
          const r = p.size + k * p.grow * 3;
          ctx.globalAlpha = p.a * (k < 0.15 ? k / 0.15 : a); Px.ellipse(ctx, X, Y, r, r * 0.9, p.col); ctx.globalAlpha = 1; break;
        }
        case 'ember':
          ctx.fillStyle = Math.sin(p.t * 30) > 0 ? p.col : '#fff4c0'; ctx.globalAlpha = a; ctx.fillRect(X, Y, p.size, p.size); ctx.globalAlpha = 1; break;
        case 'ring': {
          const r = p.size * (0.3 + U.easeOutCubic(k) * 1.0);
          ctx.globalAlpha = a; Px.ellipseRing(ctx, X, Y, r, r * 0.5, Math.max(1, p.thick * a + 0.5), p.col); ctx.globalAlpha = 1; break;
        }
        case 'star': {
          const s = Math.round(p.size * Math.sin(k * Math.PI));
          ctx.fillStyle = p.col; ctx.fillRect(X - s, Y, s * 2 + 1, 1); ctx.fillRect(X, Y - s, 1, s * 2 + 1); break;
        }
        case 'leaf': {
          const fl = Math.sin(p.t * 4 + p.ph) > 0;
          ctx.globalAlpha = Math.min(1, (p.life - p.t) * 2); ctx.fillStyle = p.col; ctx.fillRect(X, Y, fl ? 2 : 1, fl ? 1 : 2); ctx.globalAlpha = 1; break;
        }
        case 'firefly': {
          const pulse = 0.5 + 0.5 * Math.sin(p.t * 3 + p.ph);
          const fade = Math.min(1, p.t, p.life - p.t);
          ctx.globalAlpha = pulse * fade; ctx.fillStyle = p.col; ctx.fillRect(X, Y, 1, 1);
          ctx.globalAlpha = pulse * fade * 0.35; ctx.fillRect(X - 1, Y, 3, 1); ctx.fillRect(X, Y - 1, 1, 3); ctx.globalAlpha = 1; break;
        }
        case 'text': {
          const sc = p.scale + (p.pop && k < 0.15 ? 1 : 0);
          ctx.globalAlpha = k > 0.75 ? (1 - k) / 0.25 : 1;
          Px.text(ctx, p.str, X, Y - 3 * sc, p.col, { scale: sc, outline: p.outline, align: 'center' });
          ctx.globalAlpha = 1; break;
        }
        case 'note':
          ctx.globalAlpha = a; ctx.fillStyle = p.col; const nx = X + Math.round(Math.sin(p.t * 4 + p.ph) * 2);
          ctx.fillRect(nx, Y, 2, 2); ctx.fillRect(nx + 1, Y - 4, 1, 4); ctx.fillRect(nx + 2, Y - 4, 1, 1); ctx.globalAlpha = 1; break;
        case 'tumble': {
          const r = p.size, rot = p.t * p.vx * 2.2 + p.ph, fade = Math.min(1, p.t * 2, (p.life - p.t) * 1.5);
          ctx.globalAlpha = fade;
          for (let k = 0; k < 14; k++) {
            const a = rot + k * 2.4, rr = r * (0.45 + ((k * 37) % 10) / 18);
            const px = Math.round(X + Math.cos(a) * rr), py = Math.round(Y - r + Math.sin(a) * rr * 0.9);
            ctx.fillStyle = k % 3 ? p.col : '#6a4a24'; ctx.fillRect(px, py, 1, 1);
          }
          ctx.fillStyle = '#c49a5a'; ctx.fillRect(Math.round(X + Math.cos(rot) * r * 0.5), Math.round(Y - r + Math.sin(rot) * r * 0.4), 1, 1);
          ctx.globalAlpha = 1; break;
        }
        case 'heart':
          ctx.globalAlpha = a; ctx.fillStyle = p.col; ctx.fillRect(X - 2, Y - 1, 2, 2); ctx.fillRect(X + 1, Y - 1, 2, 2); ctx.fillRect(X - 1, Y + 1, 3, 1); ctx.fillRect(X, Y + 2, 1, 1); ctx.fillRect(X - 2, Y, 5, 1); ctx.globalAlpha = 1; break;
      }
    }
  }

  function drawSmears(ctx) {
    for (const s of smears) {
      const t = s.t;
      const p = U.clamp(t / s.dur, 0, 1);
      const head = U.easeOutCubic(p);
      const tailP = U.clamp((t - s.dur * 0.25) / (s.dur * 0.75 + s.fade), 0, 1);
      const tail = U.easeInOut(tailP);
      if (head - tail <= 0.01) continue;
      const fadeK = t > s.dur ? 1 - (t - s.dur) / s.fade : 1;
      if (s.plane === 'line') { drawLineSmear(ctx, s, tail, head, fadeK); continue; }
      const N = 18;
      const layers = [[1, s.cols[0]], [0.55, s.cols[1]], [0.22, s.cols[2]]];
      for (const [tk, col] of layers) {
        const outer = [], inner = [];
        for (let i = 0; i <= N; i++) {
          const u = i / N;
          const tt = U.lerp(tail, head, u);
          const ang = U.lerp(s.a0, s.a1, tt);
          const thick = (s.r1 - s.r0) * (0.12 + 0.88 * Math.pow(u, 1.4)) * tk * (0.4 + 0.6 * fadeK);
          const ro = s.r1, ri = s.r1 - thick;
          outer.push(proj(s, ang, ro));
          inner.push(proj(s, ang, ri));
        }
        const poly = outer.concat(inner.reverse());
        ctx.globalAlpha = Math.min(1, fadeK * 1.4);
        Px.fillPoly(ctx, poly, col);
      }
      ctx.globalAlpha = 1;
      // tip sparkle
      if (t < s.dur && s.sparkle !== false) {
        const tip = proj(s, U.lerp(s.a0, s.a1, head), s.r1);
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(Math.round(tip[0]) - 1, Math.round(tip[1]), 3, 1);
        ctx.fillRect(Math.round(tip[0]), Math.round(tip[1]) - 1, 1, 3);
      }
    }
  }
  function proj(s, ang, r) {
    if (s.plane === 'vertical') {
      const c = Math.cos(ang) * r;
      const wx = s.x + Math.cos(s.dir) * c, wy = s.y + Math.sin(s.dir) * c;
      return [isoX(wx, wy) - cam.x, isoY(wx, wy, s.z + Math.sin(ang) * r * 16) - cam.y];
    }
    const wx = s.x + Math.cos(ang) * r, wy = s.y + Math.sin(ang) * r;
    return [isoX(wx, wy) - cam.x, isoY(wx, wy, s.z) - cam.y];
  }
  function drawLineSmear(ctx, s, tail, head, fadeK) {
    // thrust: a long tapered spike along s.dir from r0 to r1
    const dx = Math.cos(s.dir), dy = Math.sin(s.dir);
    const pt = (r, off) => { const wx = s.x + dx * r - dy * off, wy = s.y + dy * r + dx * off; return [isoX(wx, wy) - cam.x, isoY(wx, wy, s.z) - cam.y]; };
    const a = U.lerp(s.r0, s.r1, tail), b = U.lerp(s.r0, s.r1, head);
    const w = (s.w || 0.16) * (0.5 + 0.5 * fadeK);
    ctx.globalAlpha = Math.min(1, fadeK * 1.4);
    const layers = [[1, s.cols[0]], [0.6, s.cols[1]], [0.25, s.cols[2]]];
    for (const [k, col] of layers) {
      Px.fillPoly(ctx, [pt(a, 0), pt(U.lerp(a, b, 0.7), w * k), pt(b, 0), pt(U.lerp(a, b, 0.7), -w * k)], col);
    }
    ctx.globalAlpha = 1;
  }

  function drawGhosts(ctx) {
    for (const g of ghosts) {
      const a = (1 - g.t / g.life) * 0.6;
      Sprites.blit(ctx, g.spr, isoX(g.x, g.y) - cam.x, isoY(g.x, g.y, g.z) - cam.y, g.flip, g.col, a);
    }
  }

  // lights contributed by particles/smears
  function collectLights(out) {
    for (const p of parts) {
      if (!p.glow) continue;
      if (p.type === 'firefly') out.push({ x: p.x, y: p.y, z: p.z, r: 10, col: p.col, a: 0.6 * (0.5 + 0.5 * Math.sin(p.t * 3 + p.ph)) });
      else if (p.type === 'ember' && Math.random() < 0.5) out.push({ x: p.x, y: p.y, z: p.z, r: 6, col: '#ff8a2a', a: 0.5 });
      else if (p.type === 'flash') out.push({ x: p.x, y: p.y, z: p.z, r: 30, col: '#ffffff', a: 0.8 * (1 - p.t / p.life) });
    }
    for (const s of smears) {
      if (s.t > s.dur + s.fade * 0.5) continue;
      out.push({ x: s.x, y: s.y, z: s.z, r: 40, col: s.cols[1], a: 0.5 });
    }
  }

  // ------------------------------------------------------------- lighting
  const lightSprites = new Map();
  function lightSprite(col) {
    let c = lightSprites.get(col);
    if (c) return c;
    c = document.createElement('canvas'); c.width = c.height = 64;
    const g = c.getContext('2d');
    const rgb = U.hexToRgb(col);
    const grd = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    grd.addColorStop(0, `rgba(${rgb[0]},${rgb[1]},${rgb[2]},1)`);
    grd.addColorStop(0.35, `rgba(${rgb[0]},${rgb[1]},${rgb[2]},0.55)`);
    grd.addColorStop(1, `rgba(${rgb[0]},${rgb[1]},${rgb[2]},0)`);
    g.fillStyle = grd; g.fillRect(0, 0, 64, 64);
    lightSprites.set(col, c);
    return c;
  }
  let lightCanvas = null;
  const LSCALE = 2;
  function renderLighting(ctx, ambient, lights, time) {
    const w = Math.ceil(cam.w / LSCALE), h = Math.ceil(cam.h / LSCALE);
    if (!lightCanvas || lightCanvas.width !== w || lightCanvas.height !== h) {
      lightCanvas = document.createElement('canvas'); lightCanvas.width = w; lightCanvas.height = h;
    }
    const l = lightCanvas.getContext('2d');
    l.globalCompositeOperation = 'source-over';
    l.fillStyle = ambient; l.fillRect(0, 0, w, h);
    l.globalCompositeOperation = 'lighter';
    for (const L of lights) {
      const X = (isoX(L.x, L.y) - cam.x) / LSCALE, Y = (isoY(L.x, L.y, L.z || 0) - cam.y) / LSCALE;
      let r = L.r / LSCALE;
      if (X < -r || Y < -r || X > w + r || Y > h + r) continue;
      let a = L.a === undefined ? 1 : L.a;
      if (L.flicker) { const f = Math.sin(time * 13 + L.x * 3) * 0.5 + Math.sin(time * 7.3 + L.y) * 0.5; a *= 1 - L.flicker * (0.5 + 0.5 * f); r *= 1 - L.flicker * 0.3 * (0.5 + 0.5 * f); }
      l.globalAlpha = U.clamp(a, 0, 1);
      l.drawImage(lightSprite(L.col), X - r, Y - r, r * 2, r * 2);
    }
    l.globalAlpha = 1;
    ctx.save();
    ctx.imageSmoothingEnabled = true;
    ctx.globalCompositeOperation = 'multiply';
    ctx.drawImage(lightCanvas, 0, 0, w * LSCALE, h * LSCALE);
    ctx.restore();
    ctx.imageSmoothingEnabled = false;
  }
  // additive bloom-ish glow for emissive lights at night
  function renderGlow(ctx, lights, strength) {
    if (strength <= 0.02) return;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (const L of lights) {
      if (!L.glow) continue;
      const X = isoX(L.x, L.y) - cam.x, Y = isoY(L.x, L.y, L.z || 0) - cam.y;
      const r = L.glowR || L.r * 0.35;
      if (X < -r || Y < -r || X > cam.w + r || Y > cam.h + r) continue;
      ctx.globalAlpha = U.clamp(strength * (L.glow || 0.3), 0, 1);
      ctx.drawImage(lightSprite(L.col), X - r, Y - r, r * 2, r * 2);
    }
    ctx.restore();
  }

  // ------------------------------------------------------- screen overlays
  let vignette = null;
  function drawVignette(ctx, strength) {
    if (!vignette || vignette.width !== cam.w || vignette.height !== cam.h) {
      vignette = document.createElement('canvas'); vignette.width = cam.w; vignette.height = cam.h;
      const g = vignette.getContext('2d');
      const grd = g.createRadialGradient(cam.w / 2, cam.h / 2, Math.min(cam.w, cam.h) * 0.35, cam.w / 2, cam.h / 2, Math.max(cam.w, cam.h) * 0.75);
      grd.addColorStop(0, 'rgba(10,5,25,0)'); grd.addColorStop(1, 'rgba(10,5,25,1)');
      g.fillStyle = grd; g.fillRect(0, 0, cam.w, cam.h);
    }
    ctx.globalAlpha = strength; ctx.drawImage(vignette, 0, 0); ctx.globalAlpha = 1;
  }
  function drawFlash(ctx) {
    if (flashA <= 0) return;
    ctx.globalAlpha = flashA; ctx.fillStyle = flashCol; ctx.fillRect(0, 0, cam.w, cam.h); ctx.globalAlpha = 1;
  }
  // rain in screen space
  const drops = [];
  function drawRain(ctx, amount, dt, time) {
    const want = Math.floor(amount * cam.w * cam.h / 900);
    while (drops.length < want) drops.push({ x: Math.random() * cam.w, y: Math.random() * cam.h, s: U.rand(180, 260), l: U.randInt(4, 7) });
    if (drops.length > want) drops.length = want;
    ctx.fillStyle = 'rgba(190,210,255,0.55)';
    for (const d of drops) {
      d.y += d.s * dt; d.x -= d.s * 0.25 * dt;
      if (d.y > cam.h) { d.y = -8; d.x = Math.random() * (cam.w + 40); if (Math.random() < 0.6) splashes.push({ x: d.x - 10, y: Math.random() * cam.h, t: 0 }); }
      if (d.x < -4) d.x = cam.w + 2;
      for (let k = 0; k < d.l; k++) ctx.fillRect(Math.round(d.x + k * 0.25), Math.round(d.y - k), 1, 1);
    }
    ctx.fillStyle = 'rgba(200,220,255,0.6)';
    for (let i = splashes.length - 1; i >= 0; i--) {
      const s = splashes[i]; s.t += dt;
      if (s.t > 0.2) { splashes.splice(i, 1); continue; }
      const r = Math.round(1 + s.t * 15);
      ctx.fillRect(Math.round(s.x - r), Math.round(s.y), 1, 1); ctx.fillRect(Math.round(s.x + r), Math.round(s.y), 1, 1); ctx.fillRect(Math.round(s.x), Math.round(s.y - r * 0.5), 1, 1);
    }
  }
  const splashes = [];
  // forest god rays (additive diagonal light shafts)
  function drawGodRays(ctx, strength, time) {
    if (strength <= 0.02) return;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 6; i++) {
      const base = ((i * 97 + Math.floor(cam.x * 0.3)) % (cam.w + 200)) - 100;
      const x = ((base - cam.x * 0.15) % (cam.w + 200) + cam.w + 200) % (cam.w + 200) - 100;
      const w = 14 + (i % 3) * 8;
      const a = strength * (0.05 + 0.04 * Math.sin(time * 0.4 + i * 1.7));
      ctx.fillStyle = `rgba(255,245,200,${a})`;
      ctx.beginPath(); ctx.moveTo(x, -10); ctx.lineTo(x + w, -10); ctx.lineTo(x + w + cam.h * 0.6, cam.h + 10); ctx.lineTo(x + cam.h * 0.6, cam.h + 10); ctx.closePath(); ctx.fill();
    }
    ctx.restore();
  }

  function clear() { parts.length = 0; smears.length = 0; ghosts.length = 0; }
  function count() { return parts.length; }

  return {
    cam, P, burst, sparks, hit, dust, ring, text, smoke, ember, star, leaf, firefly, note, heart, zzz, steam, splash, crack, scorch,
    smear, ghost, update, shake, shakeOffset, flash, drawGround, drawParts, drawSmears, drawGhosts, collectLights,
    renderLighting, renderGlow, drawVignette, drawFlash, drawRain, drawGodRays, clear, count, lightSprite,
  };
})();
