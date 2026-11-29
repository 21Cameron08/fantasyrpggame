// ============================================================================
// world.js — GameMap (build helpers, collision, spatial queries) + renderer
// ============================================================================
'use strict';

class GameMap {
  constructor(def) {
    this.def = def;
    this.id = def.id;
    this.name = def.name;
    this.w = def.w; this.h = def.h;
    this.seed = def.seed || 1;
    this.rng = new U.RNG(this.seed);
    const N = this.w * this.h;
    this.types = new Uint8Array(N).fill(def.base || T.GRASS);
    this.heights = new Float32Array(N);
    this.sides = new Array(N).fill(null);
    this.noTuftMask = new Uint8Array(N);
    this.walkOverride = new Uint8Array(N); // 1 = force block, 2 = force walk
    this.props = [];
    this.entities = [];
    this.exits = [];
    this.lights = [];
    this.decals = [];
    this.triggers = [];
    this.spawners = [];
    this.spawns = {};
    this.env = Object.assign({ sky: true, indoor: false, dark: false, music: 'village', ambience: {}, leaves: 0, fireflies: 0, petals: 0, fog: 0, rays: 0, rain: 0, wind: 1 }, def.env || {});
    def.build(this, this.rng);
    this.finalize();
  }

  // ---------------------------------------------------------- tile access
  idx(i, j) { return j * this.w + i; }
  inb(i, j) { return i >= 0 && j >= 0 && i < this.w && j < this.h; }
  type(i, j) { return this.inb(i, j) ? this.types[j * this.w + i] : T.VOID; }
  height(i, j) { return this.inb(i, j) ? this.heights[j * this.w + i] : 0; }
  sideOf(i, j) { return this.inb(i, j) ? this.sides[j * this.w + i] : null; }
  noTuft(i, j) { return this.noTuftMask[j * this.w + i] === 1; }
  setT(i, j, t, h) {
    if (!this.inb(i, j)) return;
    const k = j * this.w + i;
    if (t !== null && t !== undefined) this.types[k] = t;
    if (h !== undefined && h !== null) this.heights[k] = h;
  }

  // ---------------------------------------------------------- build helpers
  fill(t, h = 0) { this.types.fill(t); this.heights.fill(h); }
  rect(x0, y0, x1, y1, t, h) { for (let j = y0; j <= y1; j++) for (let i = x0; i <= x1; i++) this.setT(i, j, t, h); }
  circle(cx, cy, r, t, h, noise = 0) {
    for (let j = Math.floor(cy - r - 2); j <= cy + r + 2; j++) for (let i = Math.floor(cx - r - 2); i <= cx + r + 2; i++) {
      const d = Math.hypot(i + 0.5 - cx, j + 0.5 - cy) + (noise ? (U.valueNoise(i * 0.4, j * 0.4, this.seed + 3) - 0.5) * noise : 0);
      if (d <= r) this.setT(i, j, t, h);
    }
  }
  // thick wobbly path between points
  path(pts, w, t, noise = 0.8) {
    for (let k = 0; k < pts.length - 1; k++) {
      const [ax, ay] = pts[k], [bx, by] = pts[k + 1];
      const len = Math.hypot(bx - ax, by - ay);
      const steps = Math.ceil(len * 3);
      for (let s = 0; s <= steps; s++) {
        const u = s / steps;
        const x = U.lerp(ax, bx, u), y = U.lerp(ay, by, u);
        const ww = w + (U.valueNoise(x * 0.3, y * 0.3, this.seed + 7) - 0.5) * noise;
        for (let j = Math.floor(y - ww); j <= y + ww; j++) for (let i = Math.floor(x - ww); i <= x + ww; i++) {
          if (Math.hypot(i + 0.5 - x, j + 0.5 - y) <= ww * 0.72) {
            const cur = this.type(i, j);
            if (cur === T.VOID || this.height(i, j) > 0) continue;
            if (Terrain.TDEF[cur].liquid && t !== T.BRIDGE && t !== T.WATER && t !== T.DEEP) continue;
            this.setT(i, j, t);
          }
        }
      }
    }
  }
  noTuftRect(x0, y0, x1, y1) { for (let j = y0; j <= y1; j++) for (let i = x0; i <= x1; i++) if (this.inb(i, j)) this.noTuftMask[j * this.w + i] = 1; }

  prop(type, x, y, extra = {}) {
    const def = Props.DEF[type];
    if (!def) { console.warn('no prop', type); return null; }
    const v = extra.v !== undefined ? extra.v : Math.floor(this.rng.next() * 100);
    const p = Object.assign({ kind: 'prop', type, x, y, v, def, id: extra.id || null }, extra);
    p.spr = Props.get(type, v);
    this.props.push(p);
    return p;
  }
  // footprint corner (x,y), size w,d
  building(x, y, opts) {
    const spr = Props.getBuilding(opts);
    const b = { kind: 'building', type: 'building', x: x + opts.w / 2, y: y + opts.d / 2, x0: x, y0: y, w: opts.w, d: opts.d, opts, spr, def: { col: { w: opts.w, d: opts.d }, box: { w: opts.w, d: opts.d } }, name: opts.name };
    this.props.push(b);
    this.noTuftRect(x, y, x + opts.w - 1, y + opts.d - 1);
    // door → optional exit
    if (opts.door && opts.door.to) {
      const dr = opts.door;
      let dx, dy;
      if (dr.side === 'L') { dx = x + dr.at * opts.w; dy = y + opts.d + 0.15; }
      else { dx = x + opts.w + 0.15; dy = y + dr.at * opts.d; }
      this.exits.push({ x0: dx - 0.45, y0: dy - 0.2, x1: dx + 0.45, y1: dy + 0.5, to: dr.to, spawn: dr.spawn, label: opts.name, door: true });
      b.doorPos = { x: dx, y: dy };
    }
    if (spr.smoke) b.smoke = { x: x + spr.smoke.x, y: y + spr.smoke.y, z: spr.smoke.z };
    // window lights at night
    b.winLights = [];
    return b;
  }
  scatter(types, x0, y0, x1, y1, count, ok) {
    let placed = 0, guard = 0;
    while (placed < count && guard++ < count * 30) {
      const x = U.lerp(x0, x1, this.rng.next()), y = U.lerp(y0, y1, this.rng.next());
      const i = Math.floor(x), j = Math.floor(y);
      if (!this.walkableTile(i, j) || this.height(i, j) !== 0) continue;
      if (ok && !ok(x, y, i, j)) continue;
      if (this.nearProp(x, y, 0.9)) continue;
      const type = Array.isArray(types) ? (typeof types[0] === 'object' ? this.rng.weighted(types).t : this.rng.pick(types)) : types;
      this.prop(type, Math.floor(x) + 0.5 + this.rng.range(-0.15, 0.15), Math.floor(y) + 0.5 + this.rng.range(-0.15, 0.15));
      placed++;
    }
  }
  nearProp(x, y, r) {
    for (const p of this.props) {
      if (p.kind === 'building') { if (x > p.x0 - r && x < p.x0 + p.w + r && y > p.y0 - r && y < p.y0 + p.d + r) return true; continue; }
      if (Math.abs(p.x - x) < r && Math.abs(p.y - y) < r) return true;
    }
    for (const e of this.exits) if (x > e.x0 - 1 && x < e.x1 + 1 && y > e.y0 - 1 && y < e.y1 + 1) return true;
    return false;
  }
  exit(x0, y0, x1, y1, to, spawn, label, fill) {
    this.exits.push({ x0, y0, x1, y1, to, spawn, label });
    // Guarantee the exit is reachable on foot: walk inward from the exit area
    // and turn any void / raised tiles into ground until we hit normal terrain.
    const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
    const dx = this.w / 2 - cx, dy = this.h / 2 - cy;
    const vertical = Math.abs(dy) >= Math.abs(dx);
    const sx = vertical ? 0 : Math.sign(dx), sy = vertical ? Math.sign(dy) : 0;
    const i0 = Math.floor(Math.max(0, x0)), i1 = Math.floor(Math.min(this.w - 0.01, x1));
    const j0 = Math.floor(Math.max(0, y0)), j1 = Math.floor(Math.min(this.h - 0.01, y1));
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      let a = i, b = j;
      for (let st = 0; st < 10 && this.inb(a, b); st++, a += sx, b += sy) {
        if (this.type(a, b) !== T.VOID && this.height(a, b) === 0 && this.walkableTile(a, b)) break;
        this.setT(a, b, fill || T.DIRT, 0);
        this.sides[this.idx(a, b)] = null;
      }
    }
  }
  spawn(name, x, y, face = 0) { this.spawns[name] = { x, y, face }; }
  light(x, y, z, r, col, a = 1, o = {}) { this.lights.push(Object.assign({ x, y, z, r, col, a }, o)); }
  decal(fn) { this.decals.push(fn); }
  trigger(o) { this.triggers.push(o); }
  spawner(o) { this.spawners.push(Object.assign({ alive: [], timer: 0, respawn: 45 }, o)); }

  // ---------------------------------------------------------- finalize
  finalize() {
    this.ground = Terrain.buildGround(this);
    // ground decals (rugs etc.) drawn into the ground canvas
    const g = this.ground;
    for (const fn of this.decals) fn(g.canvas.ctx, (x, y) => [g.ox + isoX(x, y), g.oy + isoY(x, y, 0)]);
    this.tufts = Terrain.buildTufts(this);
    this.water = Terrain.buildWater(this);
    // elevated columns
    this.columns = [];
    for (let j = 0; j < this.h; j++) for (let i = 0; i < this.w; i++) {
      if (this.height(i, j) > 0 && this.type(i, j) !== T.VOID) {
        const c = Terrain.buildColumn(this, i, j);
        const z = this.height(i, j) * LV;
        this.columns.push({ kind: 'column', i, j, x: i + 0.5, y: j + 0.5, spr: c, minX: i, maxX: i + 1, minY: j, maxY: j + 1, minZ: -1, maxZ: z, sx0: isoX(i, j) - 16, sx1: isoX(i, j) + 16, sy0: isoY(i, j, z), sy1: isoY(i + 1, j + 1, 0) + 2 });
      }
    }
    // props: sort boxes, screen bounds, colliders
    this.colGrid = new Map();
    for (const p of this.props) this.indexProp(p);
  }
  indexProp(p) {
    const box = p.def.box || { w: 0.5, d: 0.5 };
    const cx = p.x - (box.ox !== undefined ? box.ox - box.w / 2 : 0), cy = p.y - (box.oy !== undefined ? box.oy - box.d / 2 : 0);
    p.minX = cx - box.w / 2; p.maxX = cx + box.w / 2; p.minY = cy - box.d / 2; p.maxY = cy + box.d / 2;
    p.gz = this.height(Math.floor(p.x), Math.floor(p.y)) * LV;
    p.minZ = p.gz + (box.z0 || 0); p.maxZ = p.gz + (box.z0 || 0) + (box.h || 30);
    const s = p.spr;
    const X = isoX(p.x, p.y), Y = isoY(p.x, p.y, p.gz + (p.def.hang || 0) + (p.def.wall || 0));
    p.sx0 = X - s.ax; p.sy0 = Y - s.ay; p.sx1 = p.sx0 + s.canvas.width; p.sy1 = p.sy0 + s.canvas.height;
    const col = p.col === null ? null : (p.colOverride || p.def.col);
    p.collider = null;
    if (col) {
      if (col.r) p.collider = { x: p.x, y: p.y, r: col.r };
      else {
        const ccx = p.x - (col.ox !== undefined ? col.ox - col.w / 2 : 0), ccy = p.y - (col.oy !== undefined ? col.oy - col.d / 2 : 0);
        p.collider = { x0: ccx - col.w / 2, y0: ccy - col.d / 2, x1: ccx + col.w / 2, y1: ccy + col.d / 2 };
      }
      this.addCollider(p.collider, p);
    }
  }
  addCollider(c, owner) {
    c.owner = owner;
    const x0 = c.r ? c.x - c.r : c.x0, x1 = c.r ? c.x + c.r : c.x1, y0 = c.r ? c.y - c.r : c.y0, y1 = c.r ? c.y + c.r : c.y1;
    for (let j = Math.floor(y0); j <= Math.floor(y1); j++) for (let i = Math.floor(x0); i <= Math.floor(x1); i++) {
      const k = j * 4096 + i;
      let arr = this.colGrid.get(k);
      if (!arr) { arr = []; this.colGrid.set(k, arr); }
      arr.push(c);
    }
  }
  removeCollider(owner) {
    for (const arr of this.colGrid.values()) for (let i = arr.length - 1; i >= 0; i--) if (arr[i].owner === owner) arr.splice(i, 1);
    owner.collider = null;
  }
  removeProp(p) { this.removeCollider(p); const i = this.props.indexOf(p); if (i >= 0) this.props.splice(i, 1); }
  replaceProp(p, type) {
    this.removeCollider(p);
    p.type = type; p.def = Props.DEF[type]; p.spr = Props.get(type, p.v);
    this.indexProp(p);
  }

  walkableTile(i, j) {
    const t = this.type(i, j);
    const k = j * this.w + i;
    if (this.inb(i, j) && this.walkOverride[k] === 1) return false;
    if (this.inb(i, j) && this.walkOverride[k] === 2) return true;
    return t !== T.VOID && Terrain.TDEF[t].walk;
  }

  // ---------------------------------------------------------- collision
  blockedTile(i, j, e) {
    if (!this.inb(i, j)) return true;
    if (e.fly) return this.type(i, j) === T.VOID || this.height(i, j) > 1.5;
    if (!this.walkableTile(i, j)) return true;
    return Math.abs(this.height(i, j) - (e.hLevel || 0)) > 0.55;
  }
  resolve(e) {
    const r = e.r;
    // tiles
    for (let j = Math.floor(e.y - r); j <= Math.floor(e.y + r); j++) {
      for (let i = Math.floor(e.x - r); i <= Math.floor(e.x + r); i++) {
        if (!this.blockedTile(i, j, e)) continue;
        this.pushOutBox(e, i, j, i + 1, j + 1);
      }
    }
    if (e.fly && !e.collideProps) return;
    // colliders
    const cx = Math.floor(e.x), cy = Math.floor(e.y);
    for (let j = cy - 1; j <= cy + 1; j++) for (let i = cx - 1; i <= cx + 1; i++) {
      const arr = this.colGrid.get(j * 4096 + i);
      if (!arr) continue;
      for (const c of arr) {
        if (c.r) {
          const dx = e.x - c.x, dy = e.y - c.y, d = Math.hypot(dx, dy), m = r + c.r;
          if (d < m && d > 0.0001) { e.x = c.x + (dx / d) * m; e.y = c.y + (dy / d) * m; }
        } else this.pushOutBox(e, c.x0, c.y0, c.x1, c.y1);
      }
    }
  }
  pushOutBox(e, x0, y0, x1, y1) {
    const r = e.r;
    const nx = U.clamp(e.x, x0, x1), ny = U.clamp(e.y, y0, y1);
    let dx = e.x - nx, dy = e.y - ny;
    const d2 = dx * dx + dy * dy;
    if (d2 > r * r) return;
    if (d2 > 1e-8) {
      const d = Math.sqrt(d2);
      e.x = nx + (dx / d) * r; e.y = ny + (dy / d) * r;
    } else {
      // center inside: push along min penetration
      const pl = e.x - x0, pr = x1 - e.x, pt = e.y - y0, pb = y1 - e.y;
      const m = Math.min(pl, pr, pt, pb);
      if (m === pl) e.x = x0 - r; else if (m === pr) e.x = x1 + r; else if (m === pt) e.y = y0 - r; else e.y = y1 + r;
    }
  }
  move(e, dx, dy) {
    const steps = Math.max(1, Math.ceil(Math.max(Math.abs(dx), Math.abs(dy)) / 0.15));
    const sx = dx / steps, sy = dy / steps;
    for (let s = 0; s < steps; s++) {
      e.x += sx; e.y += sy;
      this.resolve(e);
    }
    // ground level follow
    const i = Math.floor(e.x), j = Math.floor(e.y);
    if (!e.fly) {
      const h = this.height(i, j);
      e.hLevel = h;
    }
  }
  // line of sight on tiles (for projectiles / aggro)
  los(ax, ay, bx, by) {
    const d = Math.hypot(bx - ax, by - ay);
    const n = Math.ceil(d * 3);
    for (let k = 1; k < n; k++) {
      const x = U.lerp(ax, bx, k / n), y = U.lerp(ay, by, k / n);
      const t = this.type(Math.floor(x), Math.floor(y));
      if (t === T.VOID || this.height(Math.floor(x), Math.floor(y)) > 0.6) return false;
    }
    return true;
  }
  solidAt(x, y) {
    const i = Math.floor(x), j = Math.floor(y);
    if (!this.inb(i, j) || this.type(i, j) === T.VOID || this.height(i, j) > 0.6) return true;
    const arr = this.colGrid.get(j * 4096 + i);
    if (arr) for (const c of arr) {
      if (c.r ? Math.hypot(x - c.x, y - c.y) < c.r : x > c.x0 && x < c.x1 && y > c.y0 && y < c.y1) return true;
    }
    return false;
  }
  groundZ(x, y) { return this.height(Math.floor(x), Math.floor(y)) * LV; }
  findEmpty(x, y, r = 3) {
    for (let k = 0; k < 40; k++) {
      const a = Math.random() * U.TAU, d = Math.random() * r;
      const nx = x + Math.cos(a) * d, ny = y + Math.sin(a) * d;
      if (this.walkableTile(Math.floor(nx), Math.floor(ny)) && this.height(Math.floor(nx), Math.floor(ny)) === 0 && !this.solidAt(nx, ny)) return [nx, ny];
    }
    return [x, y];
  }
  stepSurface(x, y) {
    const t = this.type(Math.floor(x), Math.floor(y));
    return (Terrain.TDEF[t] && Terrain.TDEF[t].step) || 'grass';
  }
}

// =========================================================== RENDERER
const Render = (() => {
  // topological depth sort of objects with world AABBs
  function sortObjs(objs) {
    const n = objs.length;
    const behind = new Array(n);
    for (let i = 0; i < n; i++) behind[i] = [];
    for (let i = 0; i < n; i++) {
      const a = objs[i];
      for (let j = i + 1; j < n; j++) {
        const b = objs[j];
        if (a.sx1 <= b.sx0 || b.sx1 <= a.sx0 || a.sy1 <= b.sy0 || b.sy1 <= a.sy0) continue;
        const r = before(a, b);
        if (r > 0) behind[j].push(i); else if (r < 0) behind[i].push(j);
      }
    }
    const out = [];
    const state = new Uint8Array(n);
    const visit = (i) => {
      if (state[i] === 2) return;
      if (state[i] === 1) return; // cycle: ignore
      state[i] = 1;
      const bl = behind[i];
      for (let k = 0; k < bl.length; k++) visit(bl[k]);
      state[i] = 2;
      out.push(objs[i]);
    };
    // visit in rough depth order for stability
    const order = objs.map((o, i) => i).sort((p, q) => (objs[p].minX + objs[p].maxX + objs[p].minY + objs[p].maxY) - (objs[q].minX + objs[q].maxX + objs[q].minY + objs[q].maxY));
    for (const i of order) visit(i);
    return out;
  }
  // >0 : a drawn before b ; <0 : b before a
  function before(a, b) {
    const sepAX = b.minX - a.maxX, sepBX = a.minX - b.maxX; // positive => separated
    const sepAY = b.minY - a.maxY, sepBY = a.minY - b.maxY;
    const best = Math.max(sepAX, sepBX, sepAY, sepBY);
    if (best >= -0.001) {
      if (best === sepAX || best === sepAY) return 1;
      return -1;
    }
    if (a.maxZ <= b.minZ + 0.5) return 1;
    if (b.maxZ <= a.minZ + 0.5) return -1;
    const da = a.minX + a.maxX + a.minY + a.maxY, db = b.minX + b.maxX + b.minY + b.maxY;
    return da <= db ? 1 : -1;
  }

  // -------------------------------------------------------------- sky
  const clouds = [];
  const islands = [];
  let skyInit = false;
  function initSky() {
    skyInit = true;
    for (let i = 0; i < 9; i++) {
      const rng = new U.RNG('cloud' + i);
      const w = rng.int(50, 110), h = Math.round(w * 0.42);
      const c = Px.canvas(w + 4, h + 4);
      const ctx = c.ctx;
      const blobs = 6 + rng.int(0, 4);
      for (let k = 0; k < blobs; k++) Px.ellipse(ctx, rng.range(w * 0.2, w * 0.8) + 2, rng.range(h * 0.45, h * 0.7) + 2, rng.range(w * 0.12, w * 0.24), rng.range(h * 0.22, h * 0.38), '#c8d4f0');
      for (let k = 0; k < blobs; k++) Px.ellipse(ctx, rng.range(w * 0.2, w * 0.78) + 1, rng.range(h * 0.38, h * 0.58) + 1, rng.range(w * 0.1, w * 0.2), rng.range(h * 0.2, h * 0.32), '#ffffff');
      clouds.push({ c, x: rng.range(0, 1400), y: rng.range(-60, 340), sp: rng.range(3, 9), par: rng.range(0.15, 0.45), a: rng.range(0.55, 0.95) });
    }
    for (let i = 0; i < 5; i++) {
      const rng = new U.RNG('isle' + i);
      const w = rng.int(26, 60), h = Math.round(w * 1.1);
      const c = Px.canvas(w, h);
      const ctx = c.ctx;
      // grassy top
      Px.ellipse(ctx, w / 2, h * 0.18, w / 2 - 1, h * 0.12, '#5aa860');
      Px.ellipse(ctx, w / 2 - 1, h * 0.16, w / 2 - 4, h * 0.08, '#7cc874');
      // rocky underside cone
      Px.fillPoly(ctx, [[1, h * 0.2], [w - 1, h * 0.2], [w * 0.55, h - 1], [w * 0.45, h - 1]], '#6a6080');
      Px.fillPoly(ctx, [[w * 0.55, h * 0.2], [w - 1, h * 0.2], [w * 0.55, h - 1]], '#4e4664');
      for (let k = 0; k < 6; k++) { ctx.fillStyle = '#3a8a4a'; ctx.fillRect(rng.int(2, w - 3), Math.round(h * 0.25) + rng.int(0, 6), 1, rng.int(2, 8)); }
      // tiny tree
      if (rng.chance(0.7)) { const tx = rng.int(w * 0.3, w * 0.7); ctx.fillStyle = '#4a2e18'; ctx.fillRect(tx, h * 0.05, 2, 6); Px.ellipse(ctx, tx + 1, h * 0.04, 5, 4, '#2c7440'); }
      islands.push({ c: Px.outlined(c, '#3a3050'), x: rng.range(-200, 1400), y: rng.range(20, 260), par: rng.range(0.08, 0.2), bob: rng.range(0, 6) });
    }
  }
  function skyColors(hour) {
    const K = [
      [0, '#0a1030', '#22205a'], [4.5, '#141a44', '#3a2a6a'], [6, '#5a4a9a', '#ff9a8a'], [7.5, '#6ab0f0', '#ffe0b0'],
      [10, '#4aa0f0', '#bfe8ff'], [16, '#4aa0f0', '#bfe8ff'], [18, '#6a90e0', '#ffc890'], [19.3, '#4a3a8a', '#ff7a6a'], [20.5, '#1a1a4a', '#5a3a7a'], [24, '#0a1030', '#22205a'],
    ];
    for (let i = 0; i < K.length - 1; i++) {
      if (hour >= K[i][0] && hour <= K[i + 1][0]) {
        const t = (hour - K[i][0]) / (K[i + 1][0] - K[i][0]);
        return [U.mix(K[i][1], K[i + 1][1], t), U.mix(K[i][2], K[i + 1][2], t)];
      }
    }
    return ['#4aa0f0', '#bfe8ff'];
  }
  let skyCache = { key: '', c: null };
  function drawSky(ctx, cam, hour, time, nightK, skyCols) {
    if (!skyInit) initSky();
    let [top, bot] = skyColors(hour);
    if (skyCols) { top = U.mix(skyCols[0], top, 0.15); bot = U.mix(skyCols[1], '#1a0a14', nightK * 0.6); }
    const key = top + bot + cam.w + 'x' + cam.h;
    if (skyCache.key !== key) {
      const c = Px.canvas(cam.w, cam.h);
      const g = c.ctx.createLinearGradient(0, 0, 0, cam.h);
      g.addColorStop(0, top); g.addColorStop(1, bot);
      c.ctx.fillStyle = g; c.ctx.fillRect(0, 0, cam.w, cam.h);
      // dithered bands for a pixel feel
      skyCache = { key, c };
    }
    ctx.drawImage(skyCache.c, 0, 0);
    // distant islands
    for (const s of islands) {
      const W = cam.w + 400;
      const x = ((s.x - cam.x * s.par) % W + W) % W - 200;
      const y = s.y - cam.y * s.par * 0.5 + Math.sin(time * 0.3 + s.bob) * 3;
      ctx.globalAlpha = 0.85 - nightK * 0.3;
      ctx.drawImage(s.c, Math.round(x), Math.round(((y % (cam.h + 200)) + cam.h + 200) % (cam.h + 200) - 100));
    }
    ctx.globalAlpha = 1;
    for (const cl of clouds) {
      const W = cam.w + 300;
      const x = ((cl.x + time * cl.sp - cam.x * cl.par) % W + W) % W - 150;
      const y = ((cl.y - cam.y * cl.par * 0.6) % (cam.h + 160) + cam.h + 160) % (cam.h + 160) - 80;
      ctx.globalAlpha = cl.a * (1 - nightK * 0.6);
      ctx.drawImage(cl.c, Math.round(x), Math.round(y));
    }
    ctx.globalAlpha = 1;
  }
  // stars drawn after lighting so they shine
  const stars = [];
  function drawStars(ctx, cam, nightK, time) {
    if (nightK < 0.05) return;
    if (!stars.length) for (let i = 0; i < 140; i++) stars.push({ x: Math.random() * 2000, y: Math.random() * 1200, p: Math.random() * 6, b: Math.random() });
    for (const s of stars) {
      const x = ((s.x - cam.x * 0.05) % cam.w + cam.w) % cam.w, y = ((s.y - cam.y * 0.05) % cam.h + cam.h) % cam.h;
      const tw = 0.5 + 0.5 * Math.sin(time * 2 + s.p);
      ctx.globalAlpha = nightK * (0.3 + 0.7 * tw) * (s.b > 0.8 ? 1 : 0.6);
      ctx.fillStyle = s.b > 0.9 ? '#ffe8c0' : '#ffffff';
      ctx.fillRect(Math.round(x), Math.round(y), 1, 1);
      if (s.b > 0.95 && tw > 0.8) { ctx.fillRect(Math.round(x) - 1, Math.round(y), 3, 1); ctx.fillRect(Math.round(x), Math.round(y) - 1, 1, 3); }
    }
    ctx.globalAlpha = 1;
  }

  // ----------------------------------------------------- cloud shadows
  let shadowBlob = null;
  function cloudShadows(ctx, cam, time, strength) {
    if (strength <= 0) return;
    if (!shadowBlob) {
      shadowBlob = document.createElement('canvas'); shadowBlob.width = 160; shadowBlob.height = 80;
      const g = shadowBlob.getContext('2d');
      const grd = g.createRadialGradient(80, 40, 5, 80, 40, 78);
      grd.addColorStop(0, 'rgba(20,20,60,0.9)'); grd.addColorStop(0.6, 'rgba(20,20,60,0.5)'); grd.addColorStop(1, 'rgba(20,20,60,0)');
      g.setTransform(1, 0, 0, 0.5, 0, 20); g.fillStyle = grd; g.fillRect(0, 0, 160, 160);
    }
    ctx.globalAlpha = 0.13 * strength;
    for (let i = 0; i < 4; i++) {
      const W = cam.w + 400, H = cam.h + 300;
      const x = (((i * 337 + time * 9) - cam.x) % W + W) % W - 200;
      const y = (((i * 211 + time * 2) - cam.y) % H + H) % H - 150;
      ctx.drawImage(shadowBlob, Math.round(x), Math.round(y), 320, 160);
    }
    ctx.globalAlpha = 1;
  }

  // ---------------------------------------------------- shadow sprites
  const shCache = new Map();
  function shadowSpr(rx, ry) {
    const k = rx + 'x' + ry;
    let c = shCache.get(k);
    if (!c) { c = Px.canvas(rx * 2 + 2, ry * 2 + 2); Px.ellipse(c.ctx, rx + 1, ry + 1, rx, ry, 'rgba(24,12,40,0.32)'); shCache.set(k, c); }
    return c;
  }
  function drawShadow(ctx, X, Y, rx, ry, a = 1) {
    const c = shadowSpr(Math.max(2, Math.round(rx)), Math.max(1, Math.round(ry)));
    if (a !== 1) ctx.globalAlpha = a;
    ctx.drawImage(c, Math.round(X - c.width / 2), Math.round(Y - c.height / 2));
    if (a !== 1) ctx.globalAlpha = 1;
  }

  // ------------------------------------------------------ flames
  function drawFlame(ctx, X, Y, size, time, seed, cols) {
    const s = size;
    const f = (k) => Math.sin(time * 14 + seed + k * 2.1) * 0.5 + Math.sin(time * 23 + seed * 1.7 + k) * 0.5;
    const C = cols || ['#c42a1a', '#ff6a1a', '#ffb02a', '#fff4a0'];
    const layers = [[C[0], 1], [C[1], 0.8], [C[2], 0.58], [C[3], 0.32]];
    for (const [col, k] of layers) {
      const h = (9 + f(k) * 2) * s * k + 2;
      const w = 5 * s * k + 1;
      const sway = f(k + 3) * 1.2 * s;
      Px.fillPoly(ctx, [[X - w, Y], [X - w * 0.6 + sway * 0.4, Y - h * 0.5], [X + sway, Y - h], [X + w * 0.6 + sway * 0.4, Y - h * 0.5], [X + w, Y]], col);
    }
  }

  return { sortObjs, drawSky, drawStars, cloudShadows, drawShadow, drawFlame, skyColors };
})();
