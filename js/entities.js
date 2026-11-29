// ============================================================================
// entities.js — Player, NPCs, enemies (AI), projectiles, pickups, critters,
// and the combat resolution that ties them together.
// ============================================================================
'use strict';

// world vector from a screen-space vector (y down)
function screenToWorld(ix, iy) {
  const wx = (ix + 2 * iy) / 2, wy = (2 * iy - ix) / 2;
  const m = Math.hypot(wx, wy);
  return m < 1e-6 ? [0, 0] : [wx / m, wy / m];
}
function viewOf(angle) {
  const c = Math.cos(angle), s = Math.sin(angle);
  return { view: c + s < -0.08 ? 'b' : 'f', flip: c - s < 0 };
}
// screen-space angle of a world direction (ground plane)
function screenAngle(a) {
  const c = Math.cos(a), s = Math.sin(a);
  return Math.atan2((c + s) * HH, (c - s) * HW);
}

class Entity {
  constructor(x, y) {
    this.id = U.uid();
    this.x = x; this.y = y; this.z = 0; this.vz = 0;
    this.kx = 0; this.ky = 0;
    this.r = 0.28; this.hLevel = 0; this.gz = 0;
    this.face = Math.PI / 4; this.t = Math.random() * 10;
    this.dead = false; this.remove = false; this.flash = 0;
    this.height = 22; this.animDist = 0; this.solid = true;
  }
  get kind() { return 'ent'; }
  sortBox() {
    const z0 = this.gz + this.z;
    return { minX: this.x - this.r, maxX: this.x + this.r, minY: this.y - this.r, maxY: this.y + this.r, minZ: z0, maxZ: z0 + this.height };
  }
  physics(dt, map) {
    // knockback
    if (this.kx || this.ky) {
      map.move(this, this.kx * dt, this.ky * dt);
      const k = Math.exp(-9 * dt);
      this.kx *= k; this.ky *= k;
      if (Math.abs(this.kx) < 0.05) this.kx = 0;
      if (Math.abs(this.ky) < 0.05) this.ky = 0;
    }
    // vertical
    if (this.z > 0 || this.vz !== 0) {
      this.vz -= 520 * dt; this.z += this.vz * dt;
      if (this.z <= 0) { this.z = 0; this.vz = 0; this.onLand && this.onLand(); }
    }
    const tgz = this.hLevel * LV;
    this.gz = U.approach(this.gz, tgz, 120 * dt);
    if (this.flash > 0) this.flash -= dt;
  }
  shadowSize() { return [7, 3]; }
}

// ============================================================ PLAYER
const SKILLS = [
  { id: 'whirlwind', name: 'Whirlwind', lvl: 2, cost: 28, cd: 5, key: 'Q', icon: '🌀', desc: 'Spin in a storm of steel, striking everything around you repeatedly.' },
  { id: 'rush', name: 'Blade Rush', lvl: 3, cost: 22, cd: 4, key: 'R', icon: '⚡', desc: 'Dash forward in a flash, slicing through every foe in your path.' },
  { id: 'burst', name: 'Hearthflame Burst', lvl: 5, cost: 40, cd: 10, key: 'F', icon: '🔥', desc: 'Leap and slam the ground, releasing a ring of sacred fire that burns enemies.' },
];

class Player extends Entity {
  constructor(x, y) {
    super(x, y);
    this.r = 0.26;
    this.state = 'free';
    this.combo = 0; this.comboT = 0; this.queued = false;
    this.atk = null; this.dashT = 0; this.dashCD = 0; this.iframes = 0;
    this.chargeT = 0; this.holdT = 0; this.skillCD = {}; this.skillT = 0; this.skill = null;
    this.stepT = 0; this.ghostT = 0; this.hurtT = 0; this.deadT = 0;
    this.lastMoveDir = [0.7, 0.7];
    this.height = 24;
  }
  get kind() { return 'player'; }
  look() {
    const eq = Game.pd.equip;
    const L = { species: 'human', skin: '#f2c49b', hair: Game.pd.hair || '#6a3a1e', hairStyle: Game.pd.hairStyle || 'short', top: '#3a6ad0', topTrim: '#ffd34a', legs: '#5a4030', boots: '#3a2418', cape: Game.pd.cape || '#c42a2a' };
    if (eq.chest) { L.top = eq.chest.look.col; L.topTrim = eq.chest.look.trim; L.plate = eq.chest.look.plate; }
    if (eq.legs) L.legs = eq.legs.look.col;
    if (eq.feet) L.boots = U.shade(eq.feet.look.col, -0.2);
    if (eq.hands) L.gloves = eq.hands.look.col;
    if (eq.head) { L.helm = eq.head.look.helm; L.helmCol = eq.head.look.col; L.helmTrim = eq.head.look.trim; }
    const key = JSON.stringify(L);
    if (this._lookKey !== key) { this._lookKey = key; this._look = L; }
    return this._look;
  }

  update(dt, map) {
    const S = Game.stats, pd = Game.pd;
    this.t += dt;
    if (this.state === 'dead') { this.deadT += dt; this.physics(dt, map); return; }
    this.iframes = Math.max(0, this.iframes - dt);
    this.dashCD = Math.max(0, this.dashCD - dt);
    for (const k in this.skillCD) this.skillCD[k] = Math.max(0, this.skillCD[k] - dt);
    this.comboT -= dt;
    if (this.comboT <= 0 && this.state !== 'attack') this.combo = 0;
    // regen
    const regen = S.regen;
    if (regen > 0 && pd.hp < S.maxHp) pd.hp = Math.min(S.maxHp, pd.hp + regen * dt);
    if (this.state !== 'dash' && this.state !== 'charge' && this.state !== 'skill') {
      this.stamDelay = (this.stamDelay || 0) - dt;
      if (this.stamDelay <= 0) pd.st = Math.min(S.maxSt, pd.st + S.stRegen * dt);
    }

    const input = Input.state;
    let mv = [0, 0], mag = 0;
    if (!Game.uiBlocking()) {
      const iv = Input.moveVec();
      mag = Math.min(1, Math.hypot(iv[0], iv[1]));
      if (mag > 0.15) { mv = screenToWorld(iv[0], iv[1]); this.lastMoveDir = mv; }
      else mag = 0;
    }
    const pressed = (a) => !Game.uiBlocking() && Input.pressed(a);

    // ---- state machine
    switch (this.state) {
      case 'free': {
        const spd = S.move * (this.slowT > 0 ? 0.6 : 1);
        if (mag > 0) {
          this.face = Math.atan2(mv[1], mv[0]);
          map.move(this, mv[0] * spd * mag * dt, mv[1] * spd * mag * dt);
          this.animDist += spd * mag * dt;
          this.stepT -= dt * mag;
          if (this.stepT <= 0) {
            this.stepT = 0.32;
            const surf = map.stepSurface(this.x, this.y);
            GameAudio.play('step', { surface: surf, vol: 0.5 });
            if (surf === 'dirt' || surf === 'grass') FX.dust(this.x - mv[0] * 0.2, this.y - mv[1] * 0.2, 1, surf === 'grass' ? '#a8d890' : '#d4b890');
            if (surf === 'water') FX.splash(this.x, this.y);
          }
          this.anim = 'walk';
        } else this.anim = 'idle';
        if (Input.held('attack') && this.holdT >= 0) {
          this.holdT += dt;
          if (this.holdT > 0.42 && pd.st > 10) { this.state = 'charge'; this.chargeT = 0; GameAudio.play('charge', { vol: 0.6 }); }
        }
        if (!Input.held('attack')) this.holdT = 0;
        if (pressed('attack')) { this.holdT = 0.0001; this.startAttack(); }
        else if (pressed('dash')) this.startDash(mag > 0 ? mv : null);
        else if (pressed('skill1')) this.useSkill('whirlwind');
        else if (pressed('skill2')) this.useSkill('rush');
        else if (pressed('skill3')) this.useSkill('burst');
        break;
      }
      case 'attack': this.updateAttack(dt, map, mv, mag); break;
      case 'dash': {
        this.dashT -= dt;
        map.move(this, this.dvx * dt, this.dvy * dt);
        this.ghostT -= dt;
        if (this.ghostT <= 0) { this.ghostT = 0.028; this.spawnGhost('#7ad8ff'); }
        if (pressed('attack')) { this.dashAttack = true; }
        if (this.dashT <= 0) {
          this.state = 'free';
          if (this.dashAttack) { this.dashAttack = false; this.startAttack({ kind: 'thrust', dur: 0.1, wind: 0.01, rec: 0.18, dmg: 1.5, lunge: 1.4, knock: 6, long: 1.2 }, true); }
        }
        this.anim = 'dash';
        break;
      }
      case 'charge': {
        this.chargeT += dt;
        pd.st = Math.max(0, pd.st - 4 * dt);
        const spd = S.move * 0.35;
        if (mag > 0) { this.face = Math.atan2(mv[1], mv[0]); map.move(this, mv[0] * spd * dt, mv[1] * spd * dt); }
        if (this.chargeT < 0.8 && Math.random() < 0.5) {
          const a = Math.random() * U.TAU;
          FX.P('spark', this.x + Math.cos(a) * 1.2, this.y + Math.sin(a) * 1.2, 14, { vx: -Math.cos(a) * 4, vy: -Math.sin(a) * 4, vz: 0, g: 0, life: 0.25, col: U.pick(Game.elemCols()), glow: true });
        }
        if (this.chargeT >= 0.8 && !this.chargeReady) { this.chargeReady = true; GameAudio.play('chargeReady'); FX.ring(this.x, this.y, 18, '#ffffff', 0.3, 2, 2); FX.flash('#ffffff', 0.15); }
        if (this.chargeReady && Math.random() < 0.3) FX.star(this.x + U.rand(-0.4, 0.4), this.y + U.rand(-0.4, 0.4), U.rand(4, 24), U.pick(Game.elemCols()), 0.4, 2);
        if (!Input.held('attack') || Game.uiBlocking()) {
          const full = this.chargeReady;
          this.chargeReady = false; this.holdT = -1;
          const cw = Game.weapon(), ccls = cw ? cw.cls : 'blade';
          if (ccls === 'bow' || ccls === 'crossbow') this.startAttack({ kind: 'shoot', proj: ccls === 'bow' ? 'arrow' : 'bolt', power: true, dur: 0.06, wind: 0.02, rec: 0.32, dmg: full ? 2.6 : 1.5, speed: 24, knock: full ? 9 : 5, pierce: full ? 6 : 2, multi: full && ccls === 'bow' ? 5 : 1, spread: 0.13, charged: full }, true);
          else if (ccls === 'magic') this.startAttack({ kind: 'nova', dur: 0.12, wind: 0.02, rec: 0.3, dmg: full ? 2.6 : 1.5, knock: full ? 10 : 6, radius: full ? 3.4 : 2.4, charged: full }, true);
          else this.startAttack({ kind: 'spin', arc: full ? 760 : 400, dir: 1, dur: full ? 0.34 : 0.2, wind: 0.02, rec: 0.25, dmg: full ? 2.4 : 1.4, lunge: 0.3, knock: full ? 9 : 5, charged: full }, true);
          pd.st = Math.max(0, pd.st - 10);
        }
        this.anim = 'atk'; this.animFrame = 0;
        break;
      }
      case 'skill': this.updateSkill(dt, map, mv, mag); break;
      case 'hurt': {
        this.hurtT -= dt;
        if (this.hurtT <= 0) this.state = 'free';
        this.anim = 'hurt';
        break;
      }
    }
    if (!Input.held('attack') && this.holdT < 0) this.holdT = 0;
    if (this.slowT > 0) this.slowT -= dt;
    this.physics(dt, map);

    // interaction / quick potion
    if (pressed('interact')) Game.interact();
    if (pressed('potion')) Game.quickPotion();
  }

  aimAngle(mv, mag) {
    let ang = this.face;
    if (Input.aimFromMouse() && !Game.isTouch) {
      const m = Input.mouseWorldDir(this);
      if (m) ang = m;
    } else if (mag > 0) ang = Math.atan2(mv[1], mv[0]);
    // soft auto-aim
    const aw = Game.weapon();
    const reach = (aw && aw.stats.range ? aw.stats.range : Game.stats.reach) + 1.8;
    let best = null, bestScore = 1e9;
    for (const e of Game.map.entities) {
      if (!(e instanceof Enemy) || e.dead) continue;
      const d = Math.hypot(e.x - this.x, e.y - this.y);
      if (d > reach) continue;
      const a = Math.atan2(e.y - this.y, e.x - this.x);
      const diff = Math.abs(U.angleDiff(ang, a));
      const lim = (mag > 0 || Input.aimFromMouse()) ? 0.9 : Math.PI;
      if (diff > lim) continue;
      const score = d + diff * 1.5;
      if (score < bestScore) { bestScore = score; best = a; }
    }
    return best !== null ? best : ang;
  }

  startAttack(override, keepCombo) {
    const w = Game.weapon();
    const cls = w ? w.cls : 'blade';
    const moves = Items.MOVES[cls];
    const m = override || moves[this.combo % moves.length];
    if (!override) this.combo++;
    const spd = Game.stats.atkSpd;
    const iv = Input.moveVec();
    const mv = Math.hypot(iv[0], iv[1]) > 0.15 ? screenToWorld(iv[0], iv[1]) : [0, 0];
    const ang = this.aimAngle(mv, mv[0] || mv[1] ? 1 : 0);
    this.face = ang;
    this.atk = { m, t: 0, wind: m.wind / spd, dur: m.dur / spd, rec: m.rec / spd, ang, hit: new Set(), smear: null, active: false, impact: false, swept: 0 };
    this.state = 'attack';
    this.queued = false;
    this.comboT = 0.75;
    if (m.kind === 'slam') { this.vz = 0; }
    if (m.kind === 'dashslash') this.iframes = Math.max(this.iframes, m.wind / spd + m.dur / spd);
  }

  updateAttack(dt, map, mv, mag) {
    const a = this.atk, m = a.m;
    const S = Game.stats;
    a.t += dt;
    const reach = S.reach * (m.long || 1);
    const tA = a.wind, tB = a.wind + a.dur, tC = a.wind + a.dur + a.rec;
    if (Input.pressed('attack') && !Game.uiBlocking()) a.queuedAt = a.t, this.queued = true;
    if (Input.pressed('dash') && a.t > tB && !Game.uiBlocking()) { this.state = 'free'; this.startDash(mag > 0 ? mv : null); return; }
    // wind-up
    if (a.t < tA) {
      this.anim = 'atk'; this.animFrame = 0;
      if (m.kind === 'slam' && a.t + dt >= tA * 0.4 && this.z === 0 && !a.jumped) { this.vz = (m.jump || 20) * 7; a.jumped = true; }
      if (m.kind === 'dashslash' && Math.random() < 0.6) FX.star(this.x + U.rand(-0.3, 0.3), this.y + U.rand(-0.3, 0.3), U.rand(4, 20), '#ffffff', 0.3, 2);
      return;
    }
    // active start
    if (!a.active) {
      a.active = true;
      const elem = Game.elemCols();
      const w = Game.weapon();
      const weight = w ? U.clamp((1.2 - w.stats.spd) * 1.4, 0, 1) : 0.3;
      if (m.kind === 'shoot') GameAudio.play('arrow', { pitch: m.power ? 0.8 : U.rand(0.95, 1.1), vol: m.power ? 1 : 0.8 });
      else if (m.kind === 'cast' || m.kind === 'nova') GameAudio.play(m.kind === 'nova' ? 'explosion' : 'fireball', { pitch: m.proj === 'orb' ? 0.8 : U.rand(1.1, 1.3), vol: 0.7 });
      else GameAudio.play(m.kind === 'slam' || weight > 0.6 ? 'swingBig' : m.kind === 'spin' ? 'spin' : 'swing', { weight, pitch: U.rand(0.92, 1.08) });
      const lunge = m.lunge || 0;
      if (lunge) { this.kx += Math.cos(a.ang) * lunge * (m.kind === 'dashslash' ? 1 : 9) * (m.kind === 'dashslash' ? 0 : 1); this.ky += Math.sin(a.ang) * lunge * (m.kind === 'dashslash' ? 0 : 9); }
      if (m.kind === 'arc' || m.kind === 'spin') {
        const arc = (m.arc * Math.PI) / 180;
        const dir = m.dir || 1;
        a.s0 = a.ang - dir * Math.min(arc, U.TAU) / 2;
        if (m.kind === 'spin') a.s0 = a.ang;
        a.s1 = a.s0 + dir * arc;
        a.smear = FX.smear({ x: this.x, y: this.y, z: this.gz + 10, a0: a.s0, a1: a.s1, r0: 0.25, r1: reach, dur: a.dur, fade: 0.16, cols: elem, follow: this });
        if (m.charged) { FX.smear({ x: this.x, y: this.y, z: this.gz + 6, a0: a.s0, a1: a.s1, r0: 0.2, r1: reach * 1.25, dur: a.dur, fade: 0.25, cols: ['#ffffff', elem[1], elem[0]], follow: this }); FX.flash(elem[1], 0.2); }
      } else if (m.kind === 'slam') {
        a.smear = FX.smear({ x: this.x, y: this.y, z: this.gz + 8, plane: 'vertical', dir: a.ang, a0: (115 * Math.PI) / 180, a1: (-25 * Math.PI) / 180, r0: 0.2, r1: reach * 0.95, dur: a.dur, fade: 0.2, cols: elem, follow: this });
      } else if (m.kind === 'thrust') {
        a.smear = FX.smear({ x: this.x, y: this.y, z: this.gz + 9, plane: 'line', dir: a.ang, r0: 0.2, r1: reach * 1.15, dur: a.dur, fade: 0.12, cols: elem, follow: this, w: 0.22 });
      } else if (m.kind === 'shoot' || m.kind === 'cast') {
        this.fireProjectiles(m, a.ang);
      } else if (m.kind === 'nova') {
        this.nova(m);
      } else if (m.kind === 'dashslash') {
        a.startX = this.x; a.startY = this.y;
        this.dvx = Math.cos(a.ang) * (m.lunge / a.dur); this.dvy = Math.sin(a.ang) * (m.lunge / a.dur);
        GameAudio.play('dash');
      }
    }
    // active window
    if (a.t < tB) {
      const p = U.clamp((a.t - tA) / a.dur, 0, 1);
      this.anim = 'atk'; this.animFrame = 1;
      if (m.kind === 'arc' || m.kind === 'spin') {
        const cur = U.lerp(a.s0, a.s1, U.easeOutCubic(p));
        a.cur = cur;
        this.hitScan((e, ea, d) => {
          if (d > reach + e.r) return false;
          if (m.kind === 'spin' && Math.abs(a.s1 - a.s0) >= U.TAU) return true;
          const dir = Math.sign(a.s1 - a.s0) || 1;
          let rel = U.angleDiff(a.s0, ea) * dir;
          if (rel < -0.35) rel += U.TAU;
          return rel <= Math.abs(cur - a.s0) + 0.35;
        }, m);
        if (m.kind === 'spin' && Math.abs(a.s1 - a.s0) > U.TAU && p > 0.5 && !a.reset) { a.reset = true; a.hit.clear(); }
      } else if (m.kind === 'thrust') {
        this.hitScan((e, ea, d) => {
          const dx = e.x - this.x, dy = e.y - this.y;
          const along = dx * Math.cos(a.ang) + dy * Math.sin(a.ang);
          const perp = Math.abs(-dx * Math.sin(a.ang) + dy * Math.cos(a.ang));
          return along > -0.2 && along < reach * 1.2 * U.easeOutCubic(Math.max(p, 0.3)) + e.r && perp < 0.45 + e.r;
        }, m);
      } else if (m.kind === 'dashslash') {
        map.move(this, this.dvx * dt, this.dvy * dt);
        this.spawnGhost('#ffffff');
        this.hitScan((e, ea, d) => d < 0.9 + e.r, m);
      } else if (m.kind === 'slam') {
        a.cur = U.lerp((115 * Math.PI) / 180, (-25 * Math.PI) / 180, U.easeOutCubic(p));
      }
      return;
    }
    // impact / end of active
    if (!a.impact) {
      a.impact = true;
      if (m.kind === 'slam') {
        const ix = this.x + Math.cos(a.ang) * reach * 0.75, iy = this.y + Math.sin(a.ang) * reach * 0.75;
        const R = m.shock || 1.6;
        this.hitScan((e, ea, d) => Math.hypot(e.x - ix, e.y - iy) < R + e.r || d < reach * 0.6, m);
        FX.ring(ix, iy, R * 16, Game.elemCols()[1], 0.4, 3);
        FX.ring(ix, iy, R * 10, '#ffffff', 0.25, 2);
        FX.crack(ix, iy, R / 1.6);
        FX.dust(ix, iy, 10, '#d8c8a8');
        FX.burst(ix, iy, 2, 14, { col: ['#a89878', '#7a6a58', '#d8c8a8'], sp: 3.5, vz: 110, life: 0.7, g: 360, bounce: true });
        FX.shake(4.5, 0.22);
        GameAudio.play('slam');
        this.z = 0; this.vz = 0;
        const qw = Game.weapon();
        if (qw && qw.proc === 'quake') {
          FX.ring(ix, iy, 46, '#d8b878', 0.5, 3); FX.crack(ix, iy, 2.2); FX.shake(7, 0.3);
          for (const e of map.entities) if (e instanceof Enemy && !e.dead && Math.hypot(e.x - ix, e.y - iy) < 2.9 + e.r) Combat.playerHits(e, { dmg: 0.8, knock: 8, kind: 'skill', stun: 0.6 }, Math.atan2(e.y - iy, e.x - ix), true);
        }
      }
      if (m.kind === 'dashslash') {
        FX.flash('#ffffff', 0.18);
        FX.shake(3, 0.15);
      }
    }
    // recovery
    this.anim = 'atk'; this.animFrame = 1;
    if (this.queued && a.t >= tB + a.rec * 0.3) {
      this.state = 'free';
      this.startAttack();
      return;
    }
    if (a.t >= tC) {
      this.state = 'free';
      this.atk = null;
    }
  }

  // check enemies + breakables against a predicate (e, angleToE, dist)
  hitScan(pred, m) {
    const a = this.atk;
    const map = Game.map;
    for (const e of map.entities) {
      if (!(e instanceof Enemy) || e.dead || a.hit.has(e)) continue;
      const d = Math.hypot(e.x - this.x, e.y - this.y);
      const ea = Math.atan2(e.y - this.y, e.x - this.x);
      if (pred(e, ea, d)) { a.hit.add(e); Combat.playerHits(e, m, a.ang); }
    }
    for (const p of map.props) {
      if (a.hit.has(p)) continue;
      if (!(p.def.breakable || p.hits !== undefined || p.mine)) continue;
      const fake = { x: p.x, y: p.y, r: 0.3 };
      const d = Math.hypot(p.x - this.x, p.y - this.y);
      if (d > 3) continue;
      const ea = Math.atan2(p.y - this.y, p.x - this.x);
      if (pred(fake, ea, d)) { a.hit.add(p); Combat.hitProp(p, a.ang); }
    }
  }

  fireProjectiles(m, ang) {
    const w = Game.weapon();
    const n = m.multi || 1, spread = m.spread || 0;
    const range = ((w && w.stats.range) || 8) * (m.power ? 1.4 : 1);
    const pierce = (m.pierce || 0) + (w && w.proc === 'pierce' ? 2 : 0);
    for (let k = 0; k < n; k++) {
      const off = n > 1 ? (k - (n - 1) / 2) * spread : 0;
      const a = ang + off;
      Game.map.entities.push(new Bolt(m.proj, this.x + Math.cos(a) * 0.35, this.y + Math.sin(a) * 0.35, a, m.speed || 14, m, this, { pierce, range, power: m.power }));
    }
    const cols = Game.elemCols();
    FX.sparks(this.x + Math.cos(ang) * 0.6, this.y + Math.sin(ang) * 0.6, this.gz + 11, ang, m.power ? 14 : 6, [cols[2], cols[1]], 0.5, m.power ? 9 : 5);
    if (m.kind === 'cast') for (let k = 0; k < 6; k++) FX.star(this.x + Math.cos(ang) * 0.5 + U.rand(-0.2, 0.2), this.y + Math.sin(ang) * 0.5 + U.rand(-0.2, 0.2), this.gz + U.rand(8, 16), cols[1], 0.3, 2);
    if (m.power) { FX.flash(cols[1], 0.15); FX.shake(3, 0.15); FX.ring(this.x, this.y, 14, cols[1], 0.3, 2); }
    this.kx -= Math.cos(ang) * (m.power ? 4 : 1.2); this.ky -= Math.sin(ang) * (m.power ? 4 : 1.2);
  }
  nova(m) {
    const cols = Game.elemCols();
    const R = m.radius || 2.6;
    for (let k = 0; k < 3; k++) FX.ring(this.x, this.y, R * 16 * (0.6 + k * 0.25), [cols[2], cols[1], cols[0]][k], 0.4 + k * 0.1, 3);
    for (let k = 0; k < 36; k++) { const a = (k / 36) * U.TAU; FX.P('ember', this.x, this.y, this.gz + 8, { vx: Math.cos(a) * R * 3, vy: Math.sin(a) * R * 3, vz: U.rand(10, 50), g: 40, drag: 3, life: 0.6, col: U.pick(cols), glow: true }); }
    FX.flash(cols[1], m.charged ? 0.3 : 0.15); FX.shake(m.charged ? 6 : 3.5, 0.25);
    for (const e of Game.map.entities) if (e instanceof Enemy && !e.dead && Math.hypot(e.x - this.x, e.y - this.y) < R + e.r) Combat.playerHits(e, m, Math.atan2(e.y - this.y, e.x - this.x), true);
    for (const p of Game.map.props) if ((p.def.breakable || p.hits !== undefined) && Math.hypot(p.x - this.x, p.y - this.y) < R) Combat.hitProp(p, 0);
  }

  startDash(dir) {
    const pd = Game.pd;
    if (this.dashCD > 0) return;
    if (pd.st < 16) { GameAudio.play('denied', { vol: 0.4 }); Game.flashStamina(); return; }
    pd.st -= 16; this.stamDelay = 0.6;
    if (Arena.active) Arena.onDash();
    const d = dir || [Math.cos(this.face), Math.sin(this.face)];
    const sp = 13.5;
    this.dvx = d[0] * sp; this.dvy = d[1] * sp;
    this.face = Math.atan2(d[1], d[0]);
    this.state = 'dash'; this.dashT = 0.16; this.iframes = 0.24; this.dashCD = 0.28;
    this.dashAttack = false;
    GameAudio.play('dash');
    FX.dust(this.x, this.y, 5, '#e0d8c8');
  }

  useSkill(id) {
    const sk = SKILLS.find((s) => s.id === id);
    const pd = Game.pd;
    if (!sk) return;
    if (pd.level < sk.lvl) { Game.toast(`${sk.name} unlocks at level ${sk.lvl}`, '#ff8a8a'); GameAudio.play('denied'); return; }
    if ((this.skillCD[id] || 0) > 0) { GameAudio.play('denied', { vol: 0.4 }); return; }
    if (pd.st < sk.cost) { GameAudio.play('denied', { vol: 0.4 }); Game.flashStamina(); return; }
    pd.st -= sk.cost; this.stamDelay = 0.8;
    this.skillCD[id] = sk.cd;
    this.state = 'skill'; this.skill = id; this.skillT = 0; this.skillHit = new Map();
    const elem = Game.elemCols();
    if (id === 'whirlwind') { GameAudio.play('spin'); this.skillDur = 1.1; }
    if (id === 'rush') {
      const iv = Input.moveVec();
      const mv = Math.hypot(iv[0], iv[1]) > 0.15 ? screenToWorld(iv[0], iv[1]) : [0, 0];
      const ang = this.aimAngle(mv, mv[0] || mv[1] ? 1 : 0);
      this.face = ang; this.skillDur = 0.24; this.iframes = 0.4;
      this.dvx = Math.cos(ang) * 22; this.dvy = Math.sin(ang) * 22;
      GameAudio.play('dash'); GameAudio.play('swingBig');
      FX.smear({ x: this.x, y: this.y, z: this.gz + 9, plane: 'line', dir: ang, r0: -0.5, r1: 5.2, dur: 0.2, fade: 0.25, cols: elem, w: 0.3 });
    }
    if (id === 'burst') { this.vz = 190; this.skillDur = 0.75; GameAudio.play('charge'); }
  }
  updateSkill(dt, map, mv, mag) {
    this.skillT += dt;
    const S = Game.stats, elem = Game.elemCols();
    const id = this.skill;
    this.anim = 'atk'; this.animFrame = 1;
    if (id === 'whirlwind') {
      const spd = S.move * 0.55;
      if (mag > 0) map.move(this, mv[0] * spd * dt, mv[1] * spd * dt);
      this.face += dt * 22;
      this.spinT = (this.spinT || 0) - dt;
      if (this.spinT <= 0) {
        this.spinT = 0.2;
        FX.smear({ x: this.x, y: this.y, z: this.gz + 10, a0: this.face, a1: this.face + U.TAU * 1.05, r0: 0.3, r1: S.reach * 1.15, dur: 0.18, fade: 0.12, cols: elem, follow: this, sparkle: false });
        GameAudio.play('swing', { pitch: 1.2, vol: 0.6 });
        for (const e of map.entities) if (e instanceof Enemy && !e.dead && Math.hypot(e.x - this.x, e.y - this.y) < S.reach * 1.15 + e.r) Combat.playerHits(e, { dmg: 0.55, knock: 2.5, kind: 'skill' }, Math.atan2(e.y - this.y, e.x - this.x), true);
        for (const p of map.props) if ((p.def.breakable || p.hits !== undefined) && Math.hypot(p.x - this.x, p.y - this.y) < S.reach * 1.15) Combat.hitProp(p, 0);
      }
      if (Math.random() < 0.4) FX.dust(this.x, this.y, 1);
    } else if (id === 'rush') {
      map.move(this, this.dvx * dt, this.dvy * dt);
      this.spawnGhost(elem[1]);
      for (const e of map.entities) {
        if (!(e instanceof Enemy) || e.dead || this.skillHit.has(e)) continue;
        if (Math.hypot(e.x - this.x, e.y - this.y) < 1.1 + e.r) { this.skillHit.set(e, 1); Combat.playerHits(e, { dmg: 1.8, knock: 5, kind: 'skill' }, this.face, true); }
      }
    } else if (id === 'burst') {
      if (this.skillT > 0.32 && !this.burstDone && this.z <= 0.1) {
        this.burstDone = true;
        FX.shake(6, 0.3); FX.flash('#ffb04a', 0.3);
        GameAudio.play('explosion'); GameAudio.play('slam');
        FX.crack(this.x, this.y, 2);
        FX.scorch(this.x, this.y, 2.2);
        for (let k = 0; k < 3; k++) FX.ring(this.x, this.y, 30 + k * 18, ['#ffe066', '#ff8a2a', '#c42a1a'][k], 0.5 + k * 0.1, 3);
        for (let k = 0; k < 40; k++) { const a = (k / 40) * U.TAU; FX.P('ember', this.x + Math.cos(a) * 0.5, this.y + Math.sin(a) * 0.5, 2, { vx: Math.cos(a) * 7, vy: Math.sin(a) * 7, vz: U.rand(20, 60), g: 60, drag: 2, life: 0.7, col: U.pick(['#ffe066', '#ff8a2a', '#ff5a1a']), glow: true }); }
        for (const e of map.entities) if (e instanceof Enemy && !e.dead && Math.hypot(e.x - this.x, e.y - this.y) < 3.6 + e.r) {
          Combat.playerHits(e, { dmg: 2.6, knock: 10, kind: 'skill' }, Math.atan2(e.y - this.y, e.x - this.x), true);
          e.burn = Math.max(e.burn || 0, 4); e.burnDps = Game.stats.dmg * 0.25;
        }
      }
    }
    if (this.skillT >= this.skillDur) { this.state = 'free'; this.burstDone = false; this.skill = null; }
  }

  spawnGhost(col) {
    const { view, flip } = viewOf(this.face);
    const spr = Sprites.humanoid(this.look(), view, 'dash', 0);
    FX.ghost(spr, 0, 0, flip, col, 0.22, this.x, this.y, this.gz + this.z);
  }

  hurt(dmg, ang, knock = 4, src) {
    if (this.state === 'dead' || this.iframes > 0 || Game.cutscene) return false;
    const S = Game.stats;
    // block
    if (S.block > 0 && Math.random() < S.block * 0.6 && this.state !== 'dash') {
      dmg *= 0.25;
      FX.text(this.x, this.y, 26, 'BLOCK', '#a8d0ff');
      GameAudio.play('block');
      FX.sparks(this.x, this.y, 12, ang + Math.PI, 8, ['#ffffff', '#a8d0ff'], 0.8, 6);
    }
    const red = S.armor / (S.armor + 40);
    dmg = Math.max(1, Math.round(dmg * (1 - red)));
    Game.pd.hp -= dmg;
    this.flash = 0.15;
    this.iframes = 0.65;
    this.kx += Math.cos(ang) * knock; this.ky += Math.sin(ang) * knock;
    FX.text(this.x, this.y, 24, '-' + dmg, '#ff5a5a', { scale: 1 });
    FX.hit(this.x, this.y, 12, ang + Math.PI, { cols: ['#ff5a5a', '#ffffff'], blood: '#c42a3a' });
    FX.shake(3.5, 0.2);
    Game.hurtFlash();
    GameAudio.play('playerHurt');
    if (S.thorns && src && src.hurt) src.hurt(S.thorns, ang + Math.PI, 1, true);
    if (Arena.active) Arena.onPlayerHurt(dmg);
    if (this.state === 'charge' || this.state === 'free') { this.state = 'hurt'; this.hurtT = 0.18; this.chargeReady = false; }
    if (Game.pd.hp <= 0) { Game.pd.hp = 0; this.die(); }
    return true;
  }
  die() {
    this.state = 'dead'; this.deadT = 0;
    GameAudio.play('enemyDie', { pitch: 0.6 });
    FX.burst(this.x, this.y, 10, 20, { col: ['#c42a3a', '#ffffff', '#3a6ad0'], sp: 3, vz: 100, life: 1 });
    Game.onPlayerDeath();
  }

  draw(ctx, X, Y) {
    const L = this.look();
    let { view, flip } = viewOf(this.face);
    let anim = this.anim || 'idle', frame = 0;
    if (this.state === 'dead') anim = 'dead';
    if (anim === 'walk') frame = Math.floor(this.animDist * 2.6) % 4;
    else if (anim === 'idle') frame = Math.floor(this.t * 1.6) % 2;
    else if (anim === 'atk') frame = this.animFrame || 0;
    const spr = Sprites.humanoid(L, view, anim, frame);
    const blink = this.iframes > 0 && this.state !== 'dash' && Math.floor(this.t * 20) % 2 === 0 && this.state !== 'attack' && this.state !== 'skill';
    const Yz = Y - this.z;
    const weaponBehind = view === 'b';
    if (weaponBehind) this.drawWeapon(ctx, X, Yz, flip, view);
    let flash = this.flash > 0 ? '#ff6a6a' : null;
    if (this.state === 'charge' && this.chargeReady && Math.floor(this.t * 12) % 2 === 0) flash = '#ffffff';
    Sprites.blit(ctx, spr, X, Yz, flip, flash, blink ? 0.4 : 1);
    if (!weaponBehind) this.drawWeapon(ctx, X, Yz, flip, view);
  }
  drawWeapon(ctx, X, Y, flip, view) {
    const w = Game.weapon();
    if (!w || this.state === 'dead') return;
    const icon = Icons.get(w.icon);
    const sc = w.scale || 1;
    if (w.cls === 'bow') {
      // bows are held by the middle of the stave, turned across the aim line
      const aiming = this.state === 'attack' || this.state === 'charge' || this.state === 'skill';
      const th = aiming ? screenAngle(this.atk && this.state === 'attack' ? this.atk.ang : this.face) : (flip ? Math.PI - 0.5 : 0.5);
      const hx = Math.round(X + Math.cos(th) * 4), hy = Math.round(Y - 10 + Math.sin(th) * 2);
      ctx.save(); ctx.translate(hx, hy); ctx.rotate(th + Math.PI * 0.75); ctx.scale(sc, sc); ctx.drawImage(icon, -6, -6); ctx.restore();
      if (aiming && (this.state === 'charge' || (this.atk && this.atk.t < this.atk.wind))) {
        const pull = this.state === 'charge' ? Math.min(1, this.chargeT / 0.8) * 4 : 2;
        const c = Math.cos(th), sn = Math.sin(th);
        Px.line(ctx, hx - c * pull, hy - sn * pull, hx + c * 8, hy + sn * 8, '#d8c8a0');
        ctx.fillStyle = '#ffffff'; ctx.fillRect(Math.round(hx + c * 8), Math.round(hy + sn * 8), 1, 1);
      }
      return;
    }
    let ang, hx = X, hy = Y - 9;
    const a = this.atk;
    if (this.state === 'attack' && a) {
      const m = a.m;
      if (m.kind === 'arc' || m.kind === 'spin') {
        const wa = a.t < a.wind ? a.s0 !== undefined ? a.s0 : a.ang - 1.5 : a.cur !== undefined ? a.cur : a.ang;
        const base = a.t < a.wind ? (a.ang - (m.dir || 1) * Math.min((m.arc * Math.PI) / 180, U.TAU) / 2) : wa;
        ang = screenAngle(a.t >= a.wind + a.dur ? (a.s1 !== undefined ? a.s1 : a.ang) : base);
        hx += Math.cos(ang) * 3; hy += Math.sin(ang) * 2;
      } else if (m.kind === 'slam') {
        const phi = a.t < a.wind ? (125 * Math.PI) / 180 : a.cur !== undefined && a.t < a.wind + a.dur ? a.cur : (-25 * Math.PI) / 180;
        const hor = Math.cos(phi), ver = Math.sin(phi);
        const sx = (Math.cos(a.ang) - Math.sin(a.ang)) * HW * hor, sy = (Math.cos(a.ang) + Math.sin(a.ang)) * HH * hor - ver * 16;
        ang = Math.atan2(sy, sx);
      } else {
        ang = screenAngle(a.ang);
        const ext = a.t < a.wind ? -2 : a.t < a.wind + a.dur ? 6 : 3;
        hx += Math.cos(ang) * ext; hy += Math.sin(ang) * ext * 0.7;
      }
    } else if (this.state === 'skill' || this.state === 'charge') {
      ang = screenAngle(this.face) + (this.state === 'charge' ? -2.2 : 0);
    } else {
      // rest pose: blade down-forward, bob with walk
      ang = flip ? Math.PI - 1.1 : 1.1;
      if (view === 'b') ang = flip ? Math.PI + 0.9 : -0.9;
      hx += flip ? -5 : 5; hy += 2 + (this.anim === 'walk' ? (Math.floor(this.animDist * 2.6) % 2) : 0);
    }
    ctx.save();
    ctx.translate(Math.round(hx), Math.round(hy));
    ctx.rotate(ang + Math.PI / 4);
    ctx.scale(sc, sc);
    ctx.drawImage(icon, -3, -12);
    ctx.restore();
  }
  shadowSize() { return [7 - Math.min(4, this.z / 8), 3 - Math.min(1.5, this.z / 16)]; }
}

// ============================================================ ENEMIES
const ENEMIES = {
  slime: { name: 'Slime', hp: 26, dmg: 7, spd: 1.8, r: 0.32, xp: 9, gold: [1, 4], aggro: 5.5, range: 2.2, ai: 'hopper', pal: ['#1f7a3a', '#4ec85a', '#b4f08a', '#e8ffb0'], loot: { slime_gel: 0.55 }, height: 12, blood: '#6ae04a', windup: 0.45, weight: 0.7 },
  slime_blue: { name: 'Frost Slime', hp: 34, dmg: 8, spd: 1.8, r: 0.32, xp: 12, gold: [2, 5], aggro: 5.5, range: 2.2, ai: 'hopper', pal: ['#1a4a9a', '#4aa8f0', '#b0e8ff', '#ffffff'], loot: { slime_gel: 0.6 }, height: 12, blood: '#6ad8ff', windup: 0.45, chill: true, weight: 0.7 },
  slime_king: { name: 'Slime King', hp: 160, dmg: 14, spd: 1.5, r: 0.6, xp: 60, gold: [20, 40], aggro: 7, range: 3, ai: 'hopper', pal: ['#6a1a8a', '#c05ae0', '#f0a8ff', '#ffffff'], loot: { slime_gel: 1, potion_red: 0.6 }, height: 22, blood: '#e08aff', windup: 0.6, big: true, weight: 0.3, elite: true, lootRoll: 0.9 },
  wolf: { name: 'Grey Wolf', hp: 40, dmg: 9, spd: 4.4, r: 0.36, xp: 14, gold: [0, 3], aggro: 7, range: 2.6, ai: 'lunger', pal: ['#3a3a4a', '#6a6a7a', '#9a9aa8', '#d8d8e0', '#ffe066'], loot: { wolf_pelt: 0.5 }, height: 16, blood: '#c42a3a', windup: 0.42, weight: 0.8 },
  wolf_dire: { name: 'Hollow Wolf', hp: 70, dmg: 13, spd: 4.8, r: 0.38, xp: 26, gold: [2, 6], aggro: 8, range: 2.8, ai: 'lunger', pal: ['#1a1024', '#3a2a4a', '#5a4a6a', '#8a7a9a', '#ff3a6a'], loot: { wolf_pelt: 0.7 }, height: 16, blood: '#a04ad0', windup: 0.38, weight: 0.6 },
  grunt: { name: 'Rotfang Raider', hp: 50, dmg: 10, spd: 2.9, r: 0.3, xp: 16, gold: [3, 9], aggro: 6.5, range: 1.5, ai: 'melee', look: { species: 'goblin', skin: '#6a9a3a', hair: '#1a1a1a', hairStyle: 'mohawk', top: '#5a3a20', legs: '#4a2e18', boots: '#2a1a10', paint: true, belt: '#8a2a1a' }, weapon: { kind: 'weapon', type: 'spear', palette: { blade: '#9aa86a', bladeDark: '#5a6a3a', bladeLight: '#cad890', hilt: '#8a5a2a', grip: '#6a4a2a' } }, loot: { rotfang_tooth: 0.6, potion_red: 0.08 }, height: 20, blood: '#c42a3a', windup: 0.38, weight: 0.8, lootRoll: 0.12 },
  brute: { name: 'Rotfang Brute', hp: 110, dmg: 16, spd: 2.3, r: 0.36, xp: 34, gold: [6, 14], aggro: 6.5, range: 1.8, ai: 'melee', look: { species: 'goblin', skin: '#5a8a2a', hair: '#3a1a1a', hairStyle: 'bald', top: '#6a6a7a', legs: '#4a2e18', boots: '#2a1a10', paint: true, plate: true, helm: 'horned', helmCol: '#5a5470' }, weapon: { kind: 'weapon', type: 'club', palette: { blade: '#7a5030', bladeDark: '#4a2e18', bladeLight: '#a06c40', hilt: '#4a2e18', grip: '#3a2414' } }, loot: { rotfang_tooth: 0.8, potion_red: 0.15 }, height: 21, blood: '#c42a3a', windup: 0.6, weight: 0.4, heavy: true, lootRoll: 0.25 },
  archer: { name: 'Rotfang Archer', hp: 36, dmg: 9, spd: 2.7, r: 0.28, xp: 16, gold: [3, 8], aggro: 8.5, range: 6.5, ai: 'ranged', look: { species: 'goblin', skin: '#7aaa42', hair: '#2a1a0a', hairStyle: 'short', top: '#3a5a2a', legs: '#4a2e18', boots: '#2a1a10', paint: true, helm: 'hood', helmCol: '#4a3a24' }, loot: { rotfang_tooth: 0.5, feather: 0.4 }, height: 20, blood: '#c42a3a', windup: 0.7, weight: 0.9, bow: true, lootRoll: 0.12 },
  shaman: { name: 'Rotfang Shaman', hp: 44, dmg: 13, spd: 2.4, r: 0.28, xp: 24, gold: [5, 12], aggro: 8, range: 6, ai: 'caster', look: { species: 'goblin', skin: '#8aa84a', hair: '#e0e0e0', hairStyle: 'long', top: '#6a2a6a', legs: '#4a2e18', boots: '#2a1a10', paint: true, hat: 'hood', hatCol: '#3a1a3a' }, weapon: { kind: 'weapon', type: 'staff', palette: { blade: '#c42aff', bladeDark: '#6a1a8a', bladeLight: '#ffb0ff', hilt: '#7a5030', grip: '#5a3a20', gem: '#ff5aff', glow: '#ff6aff' } }, loot: { rotfang_tooth: 0.5, potion_blue: 0.2 }, height: 20, blood: '#c42a3a', windup: 0.85, weight: 0.9, lootRoll: 0.2 },
  shroom: { name: 'Shroomling', hp: 30, dmg: 6, spd: 1.6, r: 0.3, xp: 11, gold: [1, 4], aggro: 5, range: 1.7, ai: 'spore', pal: ['#7a1414', '#c42a2a', '#ff6a5a'], loot: { glowcap: 0.3, herb: 0.3 }, height: 18, blood: '#ff8a6a', windup: 0.6, weight: 0.8 },
  bat: { name: 'Cave Bat', hp: 18, dmg: 6, spd: 4, r: 0.26, xp: 7, gold: [0, 2], aggro: 7, range: 1.4, ai: 'flyer', pal: ['#2a1a3a', '#4a2a5a', '#7a4a8a'], loot: {}, height: 10, blood: '#a04ad0', windup: 0.3, fly: true, weight: 1 },
  skeleton: { name: 'Hollowed Skeleton', hp: 46, dmg: 10, spd: 2.6, r: 0.28, xp: 16, gold: [2, 6], aggro: 6.5, range: 1.5, ai: 'melee', undead: true, look: { skin: '#e8e0cc', hairStyle: 'bald', top: '#d8d0bc', legs: '#c8c0a8', boots: '#a89c84', bones: true, eyes: '#6ad8ff', belt: '#5a4a3a', topTrim: null }, weapon: { kind: 'weapon', type: 'sword', palette: { blade: '#a8846c', bladeDark: '#6a4a3a', bladeLight: '#c8a890', hilt: '#5a4a3a', grip: '#4a2e18' } }, loot: { bone: 0.6 }, height: 20, blood: '#e8e0cc', windup: 0.4, weight: 0.9, lootRoll: 0.1 },
  skeleton_archer: { name: 'Skeleton Archer', hp: 34, dmg: 9, spd: 2.5, r: 0.27, xp: 15, gold: [2, 6], aggro: 8.5, range: 6.5, ai: 'ranged', undead: true, bow: true, look: { skin: '#e8e0cc', hairStyle: 'bald', top: '#d8d0bc', legs: '#c8c0a8', boots: '#a89c84', bones: true, eyes: '#6ad8ff', belt: '#5a4a3a', helm: 'hood', helmCol: '#3a3450', topTrim: null }, loot: { bone: 0.5, feather: 0.3 }, height: 20, blood: '#e8e0cc', windup: 0.7, weight: 0.95, lootRoll: 0.1 },
  wisp: { name: 'Lost Wisp', hp: 28, dmg: 9, spd: 2.2, r: 0.26, xp: 13, gold: [1, 4], aggro: 7.5, range: 6, ai: 'wisp', undead: true, fly: true, pal: ['#1a3a8a', '#4aa8f0', '#b0e8ff', '#ffffff'], loot: { crystal: 0.15 }, height: 12, blood: '#b0e8ff', windup: 0.7, weight: 1, light: { r: 46, col: '#4aa8f0', a: 0.8 } },
  warden: { name: 'The Restless Warden', hp: 560, dmg: 18, spd: 2.4, r: 0.42, xp: 240, gold: [60, 100], aggro: 8, range: 2.1, ai: 'warden', undead: true, miniboss: true, elite: true, music: true, look: { skin: '#e8e0cc', hairStyle: 'bald', top: '#5a5a7a', plate: true, legs: '#4a4a62', boots: '#3a3a4a', bones: true, eyes: '#ff5a3a', helm: 'horned', helmCol: '#4a4a62', cape: '#4a1a2a', belt: '#2a2030' }, weapon: { kind: 'weapon', type: 'greatsword', palette: { blade: '#4a3a6a', bladeDark: '#1a1030', bladeLight: '#9a7ad0', hilt: '#2a2030', grip: '#6a1a3a', glow: '#b46aff' } }, weaponScale: 1.35, loot: { bone: 1, potion_big_red: 0.6 }, height: 24, blood: '#e8e0cc', windup: 0.55, weight: 0.15, lootRoll: 0.6 },
  grimtooth: { name: 'Grimtooth the Alpha', hp: 300, dmg: 16, spd: 5.2, r: 0.42, xp: 130, gold: [40, 60], aggro: 9, range: 2.8, ai: 'lunger', elite: true, named: true, miniboss: true, pal: ['#4a4a5a', '#b8b8c8', '#e0e0ec', '#ffffff', '#ff3a3a'], loot: { wolf_pelt: 1 }, height: 18, blood: '#c42a3a', windup: 0.34, weight: 0.3, lootRoll: 0.3 },
  skullcrusher: { name: 'Skullcrusher Mog', hp: 420, dmg: 22, spd: 2.5, r: 0.4, xp: 180, gold: [50, 80], aggro: 8, range: 1.9, ai: 'melee', heavy: true, elite: true, named: true, miniboss: true, look: { species: 'goblin', skin: '#8a6a2a', hair: '#1a1a1a', hairStyle: 'mohawk', top: '#7a2a2a', plate: true, legs: '#3a2a1a', boots: '#2a1a10', paint: true, helm: 'horned', helmCol: '#3a3a4a' }, weapon: { kind: 'weapon', type: 'warhammer', palette: { blade: '#6a6a7a', bladeDark: '#3a3a4a', bladeLight: '#9a9aaa', hilt: '#4a2e18', grip: '#3a2414', glow: '#ff5a3a' } }, weaponScale: 1.3, loot: { rotfang_tooth: 1, potion_big_red: 0.5 }, height: 22, blood: '#c42a3a', windup: 0.65, weight: 0.2, lootRoll: 0.3 },
  imp: { name: 'Ash Imp', hp: 30, dmg: 10, spd: 3.2, r: 0.26, xp: 17, gold: [2, 6], aggro: 8, range: 6, ai: 'wisp', proj: 'fireball', projSpd: 5.5, fly: true, sprite: 'imp', loot: { cinder_core: 0.25 }, height: 14, blood: '#ff7a2a', windup: 0.6, weight: 1, light: { r: 40, col: '#ff7a2a', a: 0.7 } },
  hollow_knight: { name: 'Hollowed Knight', hp: 95, dmg: 15, spd: 2.4, r: 0.3, xp: 32, gold: [4, 10], aggro: 7, range: 1.6, ai: 'melee', shield: true, look: { skin: '#6a6478', hair: '#1a1a1a', hairStyle: 'bald', top: '#2e2838', plate: true, legs: '#241e2c', boots: '#16121c', helm: 'helm', helmCol: '#3a3448', helmTrim: '#c43ac4', hollow: true, cape: '#2a0e1a', belt: '#120c18' }, weapon: { kind: 'weapon', type: 'longsword', palette: { blade: '#4a3a6a', bladeDark: '#1a1030', bladeLight: '#9a7ad0', hilt: '#2a2030', grip: '#6a1a3a', glow: '#c43ac4' } }, loot: { potion_red: 0.1 }, height: 21, blood: '#c43ac4', windup: 0.5, weight: 0.5, lootRoll: 0.18 },
  cinder_golem: { name: 'Cinder Golem', hp: 230, dmg: 20, spd: 1.5, r: 0.5, xp: 58, gold: [6, 14], aggro: 6.5, range: 2.2, ai: 'warden', sprite: 'golem', noSummon: true, slamCol: '#ff7a2a', heavy: true, loot: { cinder_core: 0.7 }, height: 34, blood: '#ff7a2a', windup: 0.75, weight: 0.12, light: { r: 50, col: '#ff6a1a', a: 0.6 }, lootRoll: 0.2 },
  scorch_beetle: { name: 'Scorch Beetle', hp: 52, dmg: 13, spd: 2.2, r: 0.34, xp: 21, gold: [2, 6], aggro: 7.5, range: 6, ai: 'charger', sprite: 'beetle', loot: { cinder_core: 0.25 }, height: 12, blood: '#ff7a2a', windup: 0.6, weight: 0.5 },
  lava_worm: { name: 'Lava Worm', hp: 72, dmg: 12, spd: 3.2, r: 0.4, xp: 29, gold: [3, 8], aggro: 8, range: 5, ai: 'burrower', sprite: 'worm', loot: { cinder_core: 0.4 }, height: 26, blood: '#ff7a2a', windup: 0.5, weight: 0.08, light: { r: 40, col: '#ff6a1a', a: 0.7 } },
  ash_wraith: { name: 'Ash Wraith', hp: 56, dmg: 14, spd: 2.2, r: 0.28, xp: 27, gold: [3, 8], aggro: 8, range: 1.4, ai: 'blinker', sprite: 'wraith', undead: true, fly: true, loot: { bone: 0.3 }, height: 22, blood: '#8a8a9a', windup: 0.4, weight: 0.8 },
  herald: { name: 'The Ashen Herald', hp: 1500, dmg: 24, spd: 2.6, r: 0.7, xp: 750, gold: [220, 320], aggro: 14, range: 2.8, ai: 'herald', sprite: 'herald', boss: true, loot: {}, height: 52, blood: '#c43ac4', windup: 0.6, weight: 0.1, light: { r: 70, col: '#ff6ae0', a: 0.6 } },
  // ---- Coppergulch canyon
  scorpion: { name: 'Canyon Scorpion', hp: 58, dmg: 12, spd: 2.8, r: 0.34, xp: 22, gold: [2, 6], aggro: 7, range: 1.6, ai: 'melee', sprite: 'scorpion', venom: true, loot: { scorpion_tail: 0.5 }, height: 14, blood: '#9ae04a', windup: 0.45, weight: 0.6 },
  buzzard: { name: 'Gulch Buzzard', hp: 30, dmg: 9, spd: 4.2, r: 0.28, xp: 12, gold: [0, 3], aggro: 7.5, range: 1.4, ai: 'flyer', fly: true, pal: ['#2a1a10', '#5a3a24', '#a07048'], loot: { feather: 0.6 }, height: 12, blood: '#c42a3a', windup: 0.3, weight: 1 },
  bandit: { name: 'Claim Jumper', hp: 64, dmg: 12, spd: 3.0, r: 0.3, xp: 22, gold: [4, 11], aggro: 7, range: 1.5, ai: 'melee', look: { skin: '#c88a60', hair: '#3a2414', hairStyle: 'short', top: '#7a4a2a', legs: '#4a3a2a', boots: '#2a1a10', hat: 'cowboy', hatCol: '#5a3a24', belt: '#2a1a10', gloves: '#3a2418' }, weapon: { kind: 'weapon', type: 'scimitar', palette: { blade: '#c8c8d8', bladeDark: '#6a6a7a', bladeLight: '#ffffff', hilt: '#8a5a2a', grip: '#4a2a14' } }, loot: { potion_red: 0.12 }, height: 21, blood: '#c42a3a', windup: 0.38, weight: 0.8, lootRoll: 0.14 },
  bandit_xbow: { name: 'Claim Jumper Sharpshooter', hp: 44, dmg: 11, spd: 2.8, r: 0.28, xp: 20, gold: [4, 10], aggro: 9, range: 7, ai: 'ranged', bow: true, look: { skin: '#e0b088', hair: '#8a3a1a', hairStyle: 'long', top: '#5a4a3a', legs: '#4a3a2a', boots: '#2a1a10', hat: 'cowboy', hatCol: '#3a2a1a', belt: '#2a1a10' }, loot: { feather: 0.3 }, height: 21, blood: '#c42a3a', windup: 0.65, weight: 0.9, lootRoll: 0.12 },
  snake_eye: { name: 'Snake-Eye Sal', title: 'Claim-jumper boss', hp: 520, dmg: 18, spd: 3.4, r: 0.32, xp: 220, gold: [80, 120], aggro: 8.5, range: 5.2, ai: 'charger', chargeSpd: 13, chargeDur: 0.45, venom: true, elite: true, named: true, miniboss: true, look: { skin: '#b07a50', hair: '#1a1a1a', hairStyle: 'long', top: '#2a3a2a', topTrim: '#c4a04a', legs: '#3a2a1a', boots: '#1a120c', hat: 'cowboy', hatCol: '#1a1a1a', hatBand: '#7ae04a', cape: '#3a5a2a', gloves: '#1a120c', beard: '#1a1a1a' }, weapon: { kind: 'weapon', type: 'kukri', palette: { blade: '#9ae04a', bladeDark: '#3a6a1a', bladeLight: '#e0ffb0', hilt: '#1a1a1a', grip: '#3a5a2a', glow: '#7ae04a' } }, weaponScale: 1.2, loot: { potion_big_red: 0.6 }, height: 22, blood: '#c42a3a', windup: 0.42, weight: 0.4, lootRoll: 0.5 },
  // ---- Goblin Coliseum champions
  champ_brugg: { name: 'Brugg the Boulder', title: 'Bronze Champion', hp: 360, dmg: 17, spd: 2.4, r: 0.42, xp: 120, gold: [0, 0], aggro: 20, range: 1.9, ai: 'melee', heavy: true, champion: true, look: { species: 'goblin', skin: '#6a8a3a', hair: '#1a1a1a', hairStyle: 'bald', top: '#8a5a2a', legs: '#4a3a2a', boots: '#2a1a10', paint: true, belt: '#c49a2a', gloves: '#5a3a1a', helm: 'horned', helmCol: '#6a5a4a' }, weapon: { kind: 'weapon', type: 'club', palette: { blade: '#8a6040', bladeDark: '#4a2e18', bladeLight: '#b88a5a', hilt: '#4a2e18', grip: '#3a2414' } }, weaponScale: 1.5, scale: 2, loot: {}, height: 40, blood: '#c42a3a', windup: 0.6, weight: 0.18 },
  champ_sabine: { name: 'Sabine the Swift', title: 'Silver Champion', hp: 380, dmg: 16, spd: 3.8, r: 0.3, xp: 160, gold: [0, 0], aggro: 20, range: 5.5, ai: 'charger', chargeSpd: 14, chargeDur: 0.42, champion: true, look: { skin: '#f0c8a0', hair: '#e8e0f0', hairStyle: 'ponytail', top: '#2a4a9a', topTrim: '#e8e0f0', legs: '#1a1a3a', boots: '#2a1a2a', hat: 'feather', hatCol: '#1a2a6a', cape: '#6a1a3a', gloves: '#e8e0f0' }, weapon: { kind: 'weapon', type: 'rapier', palette: { blade: '#e8f0ff', bladeDark: '#8a9ab0', bladeLight: '#ffffff', hilt: '#c8c8d8', grip: '#2a2a6a', glow: '#a0d0ff' } }, weaponScale: 1.2, loot: {}, height: 22, blood: '#c42a3a', windup: 0.4, weight: 0.5 },
  champ_ironjaw: { name: 'Ironjaw', title: 'Gold Champion', hp: 640, dmg: 20, spd: 2.1, r: 0.44, xp: 220, gold: [0, 0], aggro: 20, range: 2.1, ai: 'warden', noSummon: true, shield: true, shieldCol: { main: '#8a7a5a', dark: '#4a3a2a', light: '#c4b48a', trim: '#ffd34a' }, slamCol: '#ffd34a', heavy: true, champion: true, look: { species: 'goblin', skin: '#5a7a3a', hair: '#1a1a1a', hairStyle: 'bald', top: '#7a7a8a', plate: true, legs: '#4a4a5a', boots: '#2a2a3a', helm: 'helm', helmCol: '#8a8a9a', helmTrim: '#ffd34a', belt: '#3a2a1a', beard: '#8a8a9a' }, weapon: { kind: 'weapon', type: 'warhammer', palette: { blade: '#8a8a9a', bladeDark: '#4a4a5a', bladeLight: '#d0d0e0', hilt: '#4a2e18', grip: '#3a2414', glow: '#ffd34a' } }, weaponScale: 1.3, scale: 2, loot: {}, height: 42, blood: '#c42a3a', windup: 0.6, weight: 0.12 },
  champ_gorgrath: { name: 'Gorgrath the Undefeated', title: 'Grand Champion', hp: 1200, dmg: 23, spd: 2.8, r: 0.7, xp: 600, gold: [0, 0], aggro: 20, range: 2.6, ai: 'boss', boss: true, champion: true, bossVariant: 'gladiator', bossWeapon: { kind: 'weapon', type: 'battleaxe', palette: { blade: '#d0d0e0', bladeDark: '#6a6a7a', bladeLight: '#ffffff', hilt: '#c49a2a', grip: '#6a1a1a', glow: '#ffd34a' } }, summonTypes: ['grunt', 'grunt', 'archer'], summonMsg: 'Gorgrath calls in his sparring partners!', enrageMsg: 'The crowd chants GOR-GRATH! He is ENRAGED!', loot: {}, height: 44, blood: '#c42a3a', windup: 0.6, weight: 0.12 },
  // ---- Greyfall (Chapter 5)
  husk: { name: 'Hollow Husk', hp: 82, dmg: 14, spd: 2.3, r: 0.3, xp: 30, gold: [3, 8], aggro: 7, range: 1.4, ai: 'melee', look: { skin: '#8a8894', hair: '#4a4852', hairStyle: 'long', top: '#5a5864', legs: '#44424c', boots: '#2e2c34', hollow: true, eyes: '#e8e8ff', belt: '#2e2c34' }, loot: { potion_red: 0.1 }, height: 20, blood: '#8a8698', windup: 0.5, weight: 0.7, lootRoll: 0.14 },
  greyhound: { name: 'Hollow Hound', hp: 64, dmg: 13, spd: 5.0, r: 0.36, xp: 28, gold: [1, 5], aggro: 8.5, range: 2.8, ai: 'lunger', pal: ['#26262e', '#4e4e5a', '#7a7a88', '#b8b8c8', '#e8e8ff'], loot: { wolf_pelt: 0.5 }, height: 16, blood: '#8a8698', windup: 0.36, weight: 0.6 },
  shade_archer: { name: 'Shade Archer', hp: 52, dmg: 13, spd: 2.7, r: 0.28, xp: 28, gold: [3, 8], aggro: 9.5, range: 7, ai: 'ranged', bow: true, look: { skin: '#6a6874', hair: '#2a2830', hairStyle: 'short', top: '#3a3844', legs: '#2e2c36', boots: '#1e1c24', helm: 'hood', helmCol: '#4a4856', hollow: true, eyes: '#e8e8ff', cape: '#2a2832' }, loot: { feather: 0.4 }, height: 21, blood: '#8a8698', windup: 0.6, weight: 0.9, lootRoll: 0.14 },
  lantern_moth: { name: 'Lanternmoth', hp: 36, dmg: 9, spd: 3.6, r: 0.28, xp: 22, gold: [1, 4], aggro: 8, range: 1.5, ai: 'flyer', fly: true, sprite: 'moth', douse: 18, loot: { moth_dust: 0.6 }, height: 12, blood: '#d8d4e0', windup: 0.35, weight: 1, light: { r: 30, col: '#e8e0c0', a: 0.5 } },
  greyknight: { name: 'Sir Morrow, the Grey Knight', title: 'Last Knight of Cinderhold', hp: 1200, dmg: 22, spd: 2.6, r: 0.5, xp: 900, gold: [250, 350], aggro: 16, range: 3, ai: 'greyknight', boss: true, scale: 2, look: { skin: '#9a98a4', hair: '#c8c8d4', hairStyle: 'long', top: '#7a7a8a', plate: true, legs: '#5a5a6a', boots: '#3a3a48', helm: 'helm', helmCol: '#8a8a9a', helmTrim: '#c8c8e0', cape: '#5a2a32', eyes: '#e8e8ff', belt: '#3a3a48', gloves: '#5a5a6a' }, weapon: { kind: 'weapon', type: 'greatsword', palette: { blade: '#c8c8d8', bladeDark: '#6a6a7a', bladeLight: '#ffffff', hilt: '#8a8a9a', grip: '#4a2a32', glow: '#c8c8e0' } }, weaponScale: 1.3, loot: {}, height: 44, blood: '#8a8698', windup: 0.5, weight: 0.1 },
  grubnak: { name: 'Chief Grubnak Rotfang', hp: 900, dmg: 20, spd: 2.7, r: 0.7, xp: 400, gold: [120, 180], aggro: 11, range: 2.6, ai: 'boss', loot: {}, height: 44, blood: '#c42a3a', windup: 0.6, weight: 0.12, boss: true },
};

class Enemy extends Entity {
  constructor(type, x, y, lvl = 1, opts = {}) {
    super(x, y);
    const T = ENEMIES[type];
    this.type = type; this.T = T; this.lvl = lvl;
    const sc = 1 + (lvl - 1) * 0.18;
    this.maxHp = Math.round(T.hp * sc); this.hp = this.maxHp;
    this.dmg = T.dmg * (1 + (lvl - 1) * 0.12);
    this.r = T.r; this.height = T.height; this.fly = !!T.fly;
    this.home = { x, y };
    this.state = 'idle'; this.st = 0; this.cd = U.rand(0.5, 1.5);
    this.wander = null; this.stun = 0; this.alert = 0;
    this.spawner = opts.spawner || null;
    this.name = T.name;
    if (this.fly) this.z = T.sprite === 'wraith' ? 4 : 14;
    if (T.ai === 'burrower') this.submerged = true;
    this.phase = 0;
  }
  get kind() { return 'enemy'; }
  update(dt, map) {
    this.t += dt;
    if (this.dead) { this.deathT += dt; if (this.deathT > 0.5) this.remove = true; return; }
    const P = Game.player;
    const dx = P.x - this.x, dy = P.y - this.y, dist = Math.hypot(dx, dy);
    const toP = Math.atan2(dy, dx);
    // status effects
    if (this.burn > 0) { this.burn -= dt; this.dotT = (this.dotT || 0) - dt; if (this.dotT <= 0) { this.dotT = 0.5; this.takeDot(this.burnDps * 0.5, '#ff8a2a'); } if (Math.random() < 0.3) FX.ember(this.x, this.y, this.gz + this.z + 8); }
    if (this.poison > 0) { this.poison -= dt; this.pdotT = (this.pdotT || 0) - dt; if (this.pdotT <= 0) { this.pdotT = 0.6; this.takeDot(this.poisonDps * 0.6, '#7ae04a'); } if (Math.random() < 0.15) FX.P('pix', this.x, this.y, this.gz + 12, { vz: 15, g: 0, life: 0.6, col: '#7ae04a' }); }
    const slow = this.slow > 0 ? 0.5 : 1;
    if (this.slow > 0) this.slow -= dt;
    if (this.stun > 0) { this.stun -= dt; this.physics(dt, map); this.anim = 'hurt'; return; }
    this.cd -= dt; this.st += dt;
    if (this.alert > 0) this.alert -= dt;
    const T = this.T;
    if (T.ai === 'burrower') {
      const stt = this.state;
      this.submerged = stt === 'idle' || stt === 'chase' || stt === 'return' || (stt === 'recover' && this.st > 0.3) || (stt === 'windup' && this.st < this.windupT * 0.35);
      if (this.submerged && stt === 'chase' && Math.random() < 0.3) FX.ember(this.x, this.y, 2);
    }
    if (T.ai === 'blinker') this.z = 4 + Math.sin(this.t * 3) * 2;
    const playerAlive = P.state !== 'dead';
    // leash
    const homeD = Math.hypot(this.x - this.home.x, this.y - this.home.y);
    if (this.state !== 'idle' && this.state !== 'return' && (homeD > 16 || !playerAlive) && T.ai !== 'boss' && T.ai !== 'greyknight') { this.state = 'return'; }
    switch (this.state) {
      case 'idle': {
        this.anim = 'idle';
        if (!this.wander || this.st > this.wander.t) {
          const a = Math.random() * U.TAU, d = Math.random() * 2.5;
          this.wander = { x: this.home.x + Math.cos(a) * d, y: this.home.y + Math.sin(a) * d, t: U.rand(2, 5) };
          this.st = 0;
        }
        const wdx = this.wander.x - this.x, wdy = this.wander.y - this.y, wd = Math.hypot(wdx, wdy);
        if (wd > 0.2 && this.st < 2 && T.ai !== 'hopper') this.walk(map, wdx / wd, wdy / wd, T.spd * 0.35 * slow, dt);
        if (T.ai === 'hopper' && wd > 0.3 && this.z === 0 && this.cd <= 0) { this.hop(wdx / wd, wdy / wd, 1.6); this.cd = U.rand(1, 2); }
        if (playerAlive && dist < T.aggro && (map.los(this.x, this.y, P.x, P.y) || dist < 2.5)) this.aggro();
        break;
      }
      case 'return': {
        const hx = this.home.x - this.x, hy = this.home.y - this.y, hd = Math.hypot(hx, hy);
        if (hd < 0.5) { this.state = 'idle'; this.hp = Math.min(this.maxHp, this.hp + this.maxHp * 0.5); break; }
        if (T.ai === 'hopper') { if (this.z === 0 && this.cd <= 0) { this.hop(hx / hd, hy / hd, 2); this.cd = 0.6; } }
        else this.walk(map, hx / hd, hy / hd, T.spd * slow, dt);
        if (playerAlive && dist < T.aggro * 0.6 && homeD < 12) this.aggro();
        break;
      }
      case 'chase': this.aiChase(dt, map, P, dx, dy, dist, toP, slow); break;
      case 'windup': {
        this.anim = 'atk'; this.animFrame = 0;
        if (this.T.ai !== 'boss') this.face = U.lerp(this.face, this.face + U.angleDiff(this.face, toP), 0.2);
        if (this.st >= this.windupT) { this.state = 'attack'; this.st = 0; this.attackStart(P, toP, dist); }
        break;
      }
      case 'attack': this.attackUpdate(dt, map, P, dist, toP); break;
      case 'recover': {
        this.anim = 'idle';
        if (this.st > (this.recT || 0.5)) { this.state = 'chase'; this.st = 0; }
        break;
      }
    }
    this.physics(dt, map);
  }
  aggro() {
    if (this.state === 'chase') return;
    this.state = 'chase'; this.st = 0; this.alert = 0.8;
    if (this.T.miniboss && !this.introduced) {
      this.introduced = true;
      UI.bossBar(this); UI.banner(this.name, this.T.title || (this.T.undead ? 'Guardian of the crypt' : 'Bounty target'), '#ff8a5a');
      if (this.T.music) GameAudio.setMusic('boss');
      GameAudio.play(this.T.undead ? 'bossRoar' : 'bossRoar', { pitch: this.T.undead ? 0.7 : 1.3, vol: 0.7 });
    }
    if (this.T.boss) return;
    // pull nearby friends
    for (const e of Game.map.entities) if (e instanceof Enemy && e !== this && e.state === 'idle' && Math.hypot(e.x - this.x, e.y - this.y) < 4) e.aggro();
  }
  walk(map, nx, ny, spd, dt) {
    this.face = Math.atan2(ny, nx);
    const ox = this.x, oy = this.y;
    map.move(this, nx * spd * dt, ny * spd * dt);
    const moved = Math.hypot(this.x - ox, this.y - oy);
    this.animDist += moved;
    // simple obstacle sidestep
    if (moved < spd * dt * 0.3) { const side = (this.id % 2 ? 1 : -1); map.move(this, -ny * side * spd * dt, nx * side * spd * dt); }
    this.anim = 'walk';
  }
  hop(nx, ny, dist) {
    this.vz = 110; this.z = 0.01;
    this.kx = nx * dist * 2.3; this.ky = ny * dist * 2.3;
    this.face = Math.atan2(ny, nx);
    this.squashT = 0.15;
  }
  onLand() {
    if (this.T.ai === 'hopper') {
      this.squashT = 0.15; this.kx *= 0.3; this.ky *= 0.3;
      FX.dust(this.x, this.y, 2, this.T.pal[2]);
      if (this.attacking) {
        this.attacking = false;
        const P = Game.player;
        const R = this.T.big ? 1.6 : 0.95;
        if (Math.hypot(P.x - this.x, P.y - this.y) < R + P.r) P.hurt(this.dmg, Math.atan2(P.y - this.y, P.x - this.x), 5, this);
        if (this.T.big) { FX.ring(this.x, this.y, 26, this.T.pal[2], 0.35, 2); FX.shake(3, 0.2); GameAudio.play('slam', { vol: 0.6 }); }
        if (this.T.chill && Math.hypot(P.x - this.x, P.y - this.y) < 1.6) P.slowT = 2;
      }
    }
    if (this.T.ai === 'boss' && this.leaping) this.bossLand();
  }
  aiChase(dt, map, P, dx, dy, dist, toP, slow) {
    const T = this.T;
    this.face = toP;
    if (T.ai === 'boss') { this.bossThink(dt, map, P, dist, toP); return; }
    if (T.ai === 'hopper') {
      this.anim = 'idle';
      if (this.z === 0 && this.cd <= 0) {
        if (dist < T.range) { this.state = 'windup'; this.st = 0; this.windupT = T.windup; }
        else { this.hop(dx / dist, dy / dist, 1.8); this.cd = U.rand(0.5, 0.9); }
      }
      return;
    }
    if (T.ai === 'ranged' || T.ai === 'caster') {
      const want = T.ai === 'ranged' ? 4.5 : 4.2;
      let nx = 0, ny = 0;
      if (dist < want - 1.2) { nx = -dx / dist; ny = -dy / dist; }
      else if (dist > want + 1.5) { nx = dx / dist; ny = dy / dist; }
      else { const s = Math.sin(this.t * 0.8 + this.id) > 0 ? 1 : -1; nx = -dy / dist * s; ny = dx / dist * s; }
      this.walk(map, nx, ny, T.spd * 0.8 * slow, dt);
      this.face = toP;
      if (this.cd <= 0 && dist < T.range && map.los(this.x, this.y, P.x, P.y)) { this.state = 'windup'; this.st = 0; this.windupT = T.windup; }
      // shaman heals friends
      if (T.ai === 'caster' && this.cd <= 0 && Math.random() < 0.01) {
        const hurtFriend = Game.map.entities.find((e) => e instanceof Enemy && !e.dead && e !== this && e.hp < e.maxHp * 0.6 && Math.hypot(e.x - this.x, e.y - this.y) < 5);
        if (hurtFriend) { hurtFriend.hp = Math.min(hurtFriend.maxHp, hurtFriend.hp + hurtFriend.maxHp * 0.3); FX.text(hurtFriend.x, hurtFriend.y, 24, '+' + Math.round(hurtFriend.maxHp * 0.3), '#7ae04a'); for (let k = 0; k < 10; k++) FX.star(hurtFriend.x + U.rand(-0.4, 0.4), hurtFriend.y + U.rand(-0.4, 0.4), U.rand(4, 20), '#7ae04a', 0.6, 2); GameAudio.play('heal', { vol: 0.5 }); this.cd = 3; }
      }
      return;
    }
    if (T.ai === 'wisp') {
      const want = 4;
      let nx = 0, ny = 0;
      if (dist < want - 1) { nx = -dx / dist; ny = -dy / dist; }
      else if (dist > want + 1.5) { nx = dx / dist; ny = dy / dist; }
      else { const sgn = Math.sin(this.t * 0.6 + this.id) > 0 ? 1 : -1; nx = -dy / dist * sgn; ny = dx / dist * sgn; }
      this.walk(map, nx, ny, T.spd * slow, dt);
      this.face = toP;
      this.z = 12 + Math.sin(this.t * 3) * 3;
      if (this.cd <= 0 && dist < T.range) { this.state = 'windup'; this.st = 0; this.windupT = T.windup; }
      return;
    }
    if (T.ai === 'charger') {
      if (dist > 2.2 && (dist > T.range * 0.9 || !map.los(this.x, this.y, P.x, P.y))) this.walk(map, dx / dist, dy / dist, T.spd * slow, dt);
      else if (!T.sprite && dist < 2.6) this.walk(map, -dx / dist, -dy / dist, T.spd * 0.75 * slow, dt);
      else this.anim = 'idle';
      this.face = toP;
      if (this.cd <= 0 && dist < T.range && map.los(this.x, this.y, P.x, P.y)) { this.state = 'windup'; this.st = 0; this.windupT = T.windup; GameAudio.play('charge', { vol: 0.3, pitch: 1.6 }); }
      return;
    }
    if (T.ai === 'burrower') {
      // tunnel toward a spot a few tiles from the player
      if (dist > 3) this.walk(map, dx / dist, dy / dist, T.spd * slow, dt);
      if (dist < 3.6 && this.cd <= 0) { this.state = 'windup'; this.st = 0; this.windupT = T.windup + 0.4; GameAudio.play('slam', { vol: 0.35, pitch: 1.6 }); FX.dust(this.x, this.y, 8, '#6a4a3a'); FX.shake(2, 0.2); }
      return;
    }
    if (T.ai === 'blinker') {
      if (dist > 1.5) this.walk(map, dx / dist, dy / dist, T.spd * slow, dt);
      if (this.cd <= 0 && dist < 7) { this.state = 'windup'; this.st = 0; this.windupT = T.windup; for (let k = 0; k < 6; k++) FX.smoke(this.x, this.y, 8, { col: '#3a3440', a: 0.6, size: 2.5, life: 0.8 }); }
      return;
    }
    if (T.ai === 'herald') { this.heraldThink(dt, map, P, dist, toP, slow); return; }
    if (T.ai === 'greyknight') { this.knightThink(dt, map, P, dist, toP, slow); return; }
    if (T.ai === 'warden') {
      const hpK = this.hp / this.maxHp;
      if (!T.noSummon && !this.sum1 && hpK < 0.66) { this.sum1 = true; this.summonUndead(3); }
      if (!T.noSummon && !this.sum2 && hpK < 0.33) { this.sum2 = true; this.summonUndead(4); }
      if (dist > T.range * 0.85) this.walk(map, dx / dist, dy / dist, T.spd * (hpK < 0.33 ? 1.3 : 1) * slow, dt); else this.anim = 'idle';
      if (dist < T.range + 0.6 && this.cd <= 0) {
        this.wmove = this.wmove === 'slam' ? 'cleave' : Math.random() < 0.4 ? 'slam' : 'cleave';
        this.state = 'windup'; this.st = 0; this.windupT = this.wmove === 'slam' ? 0.8 : T.windup;
      }
      return;
    }
    if (T.ai === 'flyer') {
      const wob = Math.sin(this.t * 5 + this.id) * 1.2;
      const nx = dx / dist - dy / dist * wob * 0.5, ny = dy / dist + dx / dist * wob * 0.5;
      const m = Math.hypot(nx, ny);
      this.walk(map, nx / m, ny / m, T.spd * slow, dt);
      this.z = 12 + Math.sin(this.t * 6) * 3;
      if (dist < T.range && this.cd <= 0) { this.state = 'windup'; this.st = 0; this.windupT = T.windup; }
      return;
    }
    // melee / lunger / spore
    if (dist > T.range * 0.85) this.walk(map, dx / dist, dy / dist, T.spd * slow, dt);
    else this.anim = 'idle';
    if (dist < T.range && this.cd <= 0) { this.state = 'windup'; this.st = 0; this.windupT = T.windup; }
  }
  attackStart(P, toP, dist) {
    const T = this.T;
    this.face = toP;
    this.hitDone = false;
    if (T.ai === 'hopper') { this.attacking = true; this.vz = T.big ? 200 : 150; this.z = 0.01; const d = Math.min(dist, T.range + 0.5); this.kx = Math.cos(toP) * d * 2.4; this.ky = Math.sin(toP) * d * 2.4; this.state = 'recover'; this.recT = 0.9; this.cd = U.rand(1.2, 2); GameAudio.play('swing', { pitch: 1.5, vol: 0.4 }); return; }
    if (T.ai === 'lunger') { this.kx = Math.cos(toP) * 12; this.ky = Math.sin(toP) * 12; this.atkDur = 0.3; GameAudio.play('swing', { pitch: 1.3, vol: 0.5 }); return; }
    if (T.ai === 'flyer') { this.kx = Math.cos(toP) * 10; this.ky = Math.sin(toP) * 10; this.atkDur = 0.3; return; }
    if (T.ai === 'charger') {
      this.chargeDir = toP; this.atkDur = T.chargeDur || 0.85; this.hitDone = false;
      GameAudio.play('dash', { pitch: T.sprite ? 0.7 : 1.2 }); FX.dust(this.x, this.y, 6, '#8a6a4a');
      if (!T.sprite) FX.smear({ x: this.x, y: this.y, z: this.gz + 10, plane: 'line', dir: toP, r0: 0.1, r1: 2.2, dur: 0.14, fade: 0.2, cols: ['#3a5a8a', '#a0d0ff', '#ffffff'], follow: this, w: 0.18 });
      return;
    }
    if (T.ai === 'burrower') {
      for (let k = -1; k <= 1; k++) { const pr = new Projectile('fireball', this.x, this.y, toP + k * 0.28, 5, this.dmg, this); pr.z = 20; Game.map.entities.push(pr); }
      GameAudio.play('fireball'); FX.burst(this.x, this.y, 22, 10, { col: ['#ffe066', '#ff8a2a'], glow: true, sp: 2, vz: 60 });
      this.atkDur = 2.2; this.spat2 = false;
      return;
    }
    if (T.ai === 'blinker') {
      const bx = P.x - Math.cos(P.face) * 1.1, by = P.y - Math.sin(P.face) * 1.1;
      for (let k = 0; k < 6; k++) FX.smoke(this.x, this.y, 8, { col: '#2a2630', a: 0.6, size: 2.5, life: 0.7 });
      if (!Game.map.solidAt(bx, by) && Game.map.walkableTile(Math.floor(bx), Math.floor(by))) { this.x = bx; this.y = by; }
      else { const [nx, ny] = Game.map.findEmpty(P.x, P.y, 1.5); this.x = nx; this.y = ny; }
      for (let k = 0; k < 6; k++) FX.smoke(this.x, this.y, 8, { col: '#2a2630', a: 0.6, size: 2.5, life: 0.7 });
      GameAudio.play('teleport', { vol: 0.5 });
      this.face = Math.atan2(P.y - this.y, P.x - this.x);
      this.atkDur = 0.55; this.hitDone = false; this.struck = false;
      return;
    }
    if (T.ai === 'herald') { this.heraldAttackStart(P, toP, dist); return; }
    if (T.ai === 'greyknight') { this.knightAttackStart(P, toP, dist); return; }
    if (T.ai === 'wisp') {
      const pr = new Projectile(T.proj || 'soul', this.x, this.y, toP, T.projSpd || 4.2, this.dmg, this);
      pr.z = this.z; Game.map.entities.push(pr);
      GameAudio.play('teleport', { vol: 0.35, pitch: 1.6 });
      FX.ring(this.x, this.y, 10, '#b0e8ff', 0.3, 1, this.z);
      this.state = 'recover'; this.st = 0; this.recT = 0.7; this.cd = U.rand(1.8, 2.8);
      return;
    }
    if (T.ai === 'warden') {
      if (this.wmove === 'slam') {
        const sc = T.slamCol || '#b46aff';
        FX.ring(this.x, this.y, 40, sc, 0.45, 3); FX.ring(this.x, this.y, 24, '#ffffff', 0.3, 2); FX.crack(this.x, this.y, 1.8);
        FX.burst(this.x, this.y, 4, 16, { col: ['#8a84a8', '#5a5470', sc], sp: 3.5, vz: 110 });
        if (T.slamCol) { FX.scorch(this.x, this.y, 1.4); for (let k = 0; k < 14; k++) FX.ember(this.x, this.y, 4); }
        FX.shake(6, 0.3); GameAudio.play('slam'); GameAudio.play('explosion', { vol: 0.4, pitch: 0.7 });
        if (dist < 2.5 + P.r) P.hurt(this.dmg * 1.25, toP, 10, this);
        this.state = 'recover'; this.st = 0; this.recT = 0.9; this.cd = U.rand(1.2, 2);
      } else {
        this.atkDur = 0.3; this.hitDone = false; this.kx = Math.cos(toP) * 4; this.ky = Math.sin(toP) * 4;
        FX.smear({ x: this.x, y: this.y, z: this.gz + 10, a0: toP - 1.2, a1: toP + 1.2, r0: 0.4, r1: 2.4, dur: 0.16, fade: 0.2, cols: T.slamCol ? ['#8a1a0a', '#ff7a2a', '#ffe8a0'] : ['#3a1a6a', '#b46aff', '#f0d8ff'], follow: this });
        GameAudio.play('swingBig', { pitch: 0.75 });
        this.state = 'attack'; this.st = 0;
      }
      return;
    }
    if (T.ai === 'melee') {
      this.atkDur = T.heavy ? 0.3 : 0.2; this.kx = Math.cos(toP) * (T.heavy ? 4 : 6); this.ky = Math.sin(toP) * (T.heavy ? 4 : 6);
      const cols = ['#a04a2a', '#e0a070', '#fff0d0'];
      if (T.heavy) FX.smear({ x: this.x, y: this.y, z: this.gz + 6, plane: 'vertical', dir: toP, a0: 2, a1: -0.4, r0: 0.2, r1: 1.6, dur: 0.18, fade: 0.15, cols, follow: this });
      else FX.smear({ x: this.x, y: this.y, z: this.gz + 9, plane: 'line', dir: toP, r0: 0.1, r1: 1.7, dur: 0.12, fade: 0.1, cols, follow: this, w: 0.15 });
      GameAudio.play(T.heavy ? 'swingBig' : 'swing', { pitch: 0.9, vol: 0.6 });
      return;
    }
    if (T.ai === 'ranged') {
      const lead = 0.25;
      const tx = P.x + (P.dvx && P.state === 'dash' ? 0 : 0), ty = P.y;
      const ang = Math.atan2(ty - this.y, tx - this.x) + U.rand(-0.06, 0.06);
      Game.map.entities.push(new Projectile('arrow', this.x, this.y, ang, 9, this.dmg, this));
      GameAudio.play('arrow');
      this.state = 'recover'; this.st = 0; this.recT = 0.6; this.cd = U.rand(1.4, 2.4);
      return;
    }
    if (T.ai === 'caster') {
      const ang = Math.atan2(P.y - this.y, P.x - this.x);
      Game.map.entities.push(new Projectile('fireball', this.x, this.y, ang, 5.5, this.dmg, this));
      GameAudio.play('fireball');
      this.state = 'recover'; this.st = 0; this.recT = 0.8; this.cd = U.rand(2, 3);
      return;
    }
    if (T.ai === 'spore') {
      // spore cloud
      for (let k = 0; k < 18; k++) { const a = Math.random() * U.TAU, d = Math.random() * 1.5; FX.smoke(this.x + Math.cos(a) * d, this.y + Math.sin(a) * d, 4, { col: '#c8e070', a: 0.5, size: 2, life: 1.2, vz: 6 }); }
      FX.ring(this.x, this.y, 22, '#c8e070', 0.4, 2);
      if (dist < 1.8 + P.r) { if (P.hurt(this.dmg, toP, 3, this)) { Game.applyPoison(3); } }
      GameAudio.play('explosion', { vol: 0.3, pitch: 1.6 });
      this.state = 'recover'; this.st = 0; this.recT = 0.9; this.cd = U.rand(2, 3);
      return;
    }
    if (T.ai === 'boss') this.bossAttackStart(P, toP, dist);
  }
  attackUpdate(dt, map, P, dist, toP) {
    const T = this.T;
    if (T.ai === 'boss') { this.bossAttackUpdate(dt, map, P, dist, toP); return; }
    if (T.ai === 'herald') { this.heraldAttackUpdate(dt, map, P, dist, toP); return; }
    if (T.ai === 'greyknight') { this.knightAttackUpdate(dt, map, P, dist, toP); return; }
    if (T.ai === 'charger') {
      const sp = T.chargeSpd || 10, ox = this.x, oy = this.y;
      map.move(this, Math.cos(this.chargeDir) * sp * dt, Math.sin(this.chargeDir) * sp * dt);
      this.animDist += sp * dt; this.face = this.chargeDir; this.anim = T.sprite ? 'walk' : 'atk'; this.animFrame = 1;
      if (Math.random() < 0.7) { if (T.sprite) FX.ember(this.x, this.y, 2); else FX.dust(this.x, this.y, 1, '#d4c4a0'); }
      if (!this.hitDone && Math.hypot(P.x - this.x, P.y - this.y) < 0.75 + P.r) { if (P.hurt(this.dmg, this.chargeDir, 9, this)) { this.hitDone = true; if (T.venom) Game.applyPoison(3); } }
      const blocked = Math.hypot(this.x - ox, this.y - oy) < sp * dt * 0.3;
      if (this.st > this.atkDur || blocked) {
        if (blocked) { this.stun = 1.1; FX.shake(2.5, 0.15); GameAudio.play('hitMetal', { vol: 0.4 }); FX.text(this.x, this.y, 20, 'DAZED', '#ffe066'); }
        this.state = 'recover'; this.st = 0; this.recT = 0.7; this.cd = U.rand(1.6, 2.6);
      }
      return;
    }
    if (T.ai === 'burrower') {
      this.anim = 'atk';
      if (this.st > 1.1 && !this.spat2) { this.spat2 = true; this.attackStart(P, toP, dist); this.st = 1.11; this.atkDur = 2.2; }
      if (this.st >= this.atkDur) { this.state = 'recover'; this.st = 0; this.recT = 0.8; this.cd = U.rand(1.5, 2.5); }
      return;
    }
    if (T.ai === 'blinker') {
      this.anim = 'atk';
      if (!this.struck && this.st > 0.25) {
        this.struck = true;
        FX.smear({ x: this.x, y: this.y, z: this.gz + 12, a0: this.face - 1, a1: this.face + 1, r0: 0.3, r1: 1.7, dur: 0.1, fade: 0.15, cols: ['#2a2630', '#ff9a2a', '#fff4c0'], follow: this });
        GameAudio.play('swing', { pitch: 1.3 });
        if (dist < T.range + 0.5 + P.r) P.hurt(this.dmg, Math.atan2(P.y - this.y, P.x - this.x), 5, this);
      }
      if (this.st >= this.atkDur) { this.state = 'recover'; this.st = 0; this.recT = 0.8; this.cd = U.rand(2.5, 3.6); }
      return;
    }
    this.anim = 'atk'; this.animFrame = 1;
    if (!this.hitDone && dist < (T.ai === 'melee' || T.ai === 'warden' ? T.range + 0.3 : 0.9) + P.r) {
      const ang = Math.atan2(P.y - this.y, P.x - this.x);
      const within = T.ai === 'melee' || T.ai === 'warden' ? Math.abs(U.angleDiff(this.face, ang)) < 1.3 : true;
      if (within && P.hurt(this.dmg, ang, T.heavy ? 8 : 4, this)) { this.hitDone = true; if (T.venom) Game.applyPoison(3); if (T.douse) Hollow.add(T.douse, true); }
    }
    if (this.st >= (this.atkDur || 0.3)) { this.state = 'recover'; this.st = 0; this.recT = T.heavy ? 0.8 : 0.5; this.cd = U.rand(1.0, 1.8); }
  }

  // ------------------------------------------------------------ the Ashen Herald
  heraldThink(dt, map, P, dist, toP, slow) {
    const hpK = this.hp / this.maxHp;
    this.enraged = hpK < 0.35;
    if (!this.h1 && hpK < 0.66) { this.h1 = true; this.summonImps(3); }
    if (!this.h2 && hpK < 0.35) { this.h2 = true; this.summonImps(4); GameAudio.play('bossRoar'); FX.shake(8, 0.6); FX.flash('#ff6ae0', 0.3); UI.toast('The Herald burns with Hollow fire!', '#ff8ae0'); }
    const spd = this.T.spd * (this.enraged ? 1.3 : 1) * slow;
    if (dist > 2.4) this.walk(map, Math.cos(toP), Math.sin(toP), spd, dt); else this.anim = 'idle';
    this.face = toP;
    if (this.cd > 0) return;
    const r = Math.random();
    if (dist > 5 && r < 0.5) this.hmove = 'blink';
    else if (r < 0.28) this.hmove = 'wave';
    else if (r < 0.5) this.hmove = 'pillars';
    else if (this.enraged && r < 0.7) this.hmove = 'blink';
    else this.hmove = 'cleave';
    this.state = 'windup'; this.st = 0;
    this.windupT = { cleave: 0.55, wave: 0.8, pillars: 0.5, blink: 0.45 }[this.hmove] * (this.enraged ? 0.75 : 1);
    GameAudio.play(this.hmove === 'cleave' ? 'swingBig' : 'charge', { vol: 0.5, pitch: 0.8 });
  }
  heraldAttackStart(P, toP, dist) {
    this.hitDone = false; this.atkDur = 0.3;
    const col = ['#6a1a4a', '#ff6ae0', '#ffe8f8'];
    if (this.hmove === 'cleave') {
      this.combo2 = this.combo2 ? 0 : 1;
      const a0 = toP - 1.4, a1 = toP + 1.4;
      FX.smear({ x: this.x, y: this.y, z: this.gz + 20, a0: this.combo2 ? a1 : a0, a1: this.combo2 ? a0 : a1, r0: 0.5, r1: 3.1, dur: 0.16, fade: 0.2, cols: ['#8a1a0a', '#ff7a2a', '#ffe8a0'], follow: this });
      this.kx = Math.cos(toP) * 5; this.ky = Math.sin(toP) * 5;
      GameAudio.play('swingBig', { pitch: 0.65 });
    } else if (this.hmove === 'wave') {
      FX.ring(this.x, this.y, 50, '#ff7a2a', 0.5, 3); FX.ring(this.x, this.y, 30, '#ffe066', 0.3, 2); FX.shake(6, 0.3); FX.crack(this.x, this.y, 2);
      GameAudio.play('slam'); GameAudio.play('explosion', { vol: 0.5 });
      const n = this.enraged ? 12 : 8;
      for (let k = 0; k < n; k++) { const a = toP + (k / n) * U.TAU; const pr = new Projectile('fireball', this.x, this.y, a, 5.2, this.dmg * 0.7, this); pr.z = 12; Game.map.entities.push(pr); }
      if (dist < 2.6 + P.r) P.hurt(this.dmg, toP, 10, this);
      this.atkDur = 0.4;
    } else if (this.hmove === 'pillars') {
      const n = this.enraged ? 5 : 3;
      for (let k = 0; k < n; k++) {
        const ox = k === 0 ? 0 : U.rand(-2.2, 2.2), oy = k === 0 ? 0 : U.rand(-2.2, 2.2);
        Game.map.entities.push(new Hazard(P.x + ox + (P.kx || 0) * 0.1, P.y + oy, 1.1, this.dmg * 1.1, 0.95 + k * 0.12, this));
      }
      GameAudio.play('fireball', { pitch: 0.6 });
      this.atkDur = 0.5;
    } else if (this.hmove === 'blink') {
      for (let k = 0; k < 10; k++) FX.smoke(this.x, this.y, 20, { col: '#3a1a3a', a: 0.6, size: 3.5, life: 0.8 });
      const bx = P.x - Math.cos(P.face) * 1.8, by = P.y - Math.sin(P.face) * 1.8;
      if (!Game.map.solidAt(bx, by)) { this.x = bx; this.y = by; } else { const [nx, ny] = Game.map.findEmpty(P.x, P.y, 2.5); this.x = nx; this.y = ny; }
      for (let k = 0; k < 10; k++) FX.smoke(this.x, this.y, 20, { col: '#3a1a3a', a: 0.6, size: 3.5, life: 0.8 });
      GameAudio.play('teleport'); FX.flash('#ff6ae0', 0.12);
      this.hmove = 'cleave'; this.face = Math.atan2(P.y - this.y, P.x - this.x);
      this.state = 'windup'; this.st = 0; this.windupT = 0.3;
      return;
    }
  }
  heraldAttackUpdate(dt, map, P, dist, toP) {
    this.anim = 'atk'; this.animFrame = 1;
    if (this.hmove === 'cleave') {
      if (!this.hitDone && dist < 3.2 + P.r && Math.abs(U.angleDiff(this.face, Math.atan2(P.y - this.y, P.x - this.x))) < 1.6) { if (P.hurt(this.dmg, toP, 10, this)) this.hitDone = true; }
      if (this.st > this.atkDur) {
        if (this.combo2 && Math.random() < (this.enraged ? 0.85 : 0.55)) { this.st = 0; this.heraldAttackStart(P, toP, dist); return; }
        this.state = 'recover'; this.st = 0; this.recT = this.enraged ? 0.4 : 0.7; this.cd = U.rand(0.8, 1.5);
      }
      return;
    }
    if (this.st > this.atkDur) { this.state = 'recover'; this.st = 0; this.recT = 0.6; this.cd = U.rand(0.9, 1.6); }
  }
  // ------------------------------------------------------------ Sir Morrow, the Grey Knight
  knightThink(dt, map, P, dist, toP, slow) {
    const hpK = this.hp / this.maxHp;
    this.enraged = hpK < 0.5;
    if (!this.k1 && hpK < 0.5) { this.k1 = true; this.summonKnights(2); }
    const spd = this.T.spd * (this.enraged ? 1.25 : 1) * slow;
    if (dist > 2.6) this.walk(map, Math.cos(toP), Math.sin(toP), spd, dt); else this.anim = 'idle';
    this.face = toP;
    if (this.cd > 0) return;
    let mv;
    if (this.t - (this.lastTide === undefined ? -9 : this.lastTide) > (this.enraged ? 10 : 14) && Hollow.litThrone() > 0) mv = 'tide';
    else if (dist > 3.4 && dist < 9) mv = 'lunge';
    else mv = 'cleave';
    this.kmove = mv; this.lunge2 = false;
    this.state = 'windup'; this.st = 0;
    this.windupT = { cleave: 0.5, lunge: 0.6, tide: 1.0 }[mv] * (this.enraged ? 0.8 : 1);
    GameAudio.play(mv === 'tide' ? 'charge' : 'swingBig', { vol: 0.5, pitch: mv === 'tide' ? 0.6 : 0.9 });
    if (mv === 'tide') FX.text(this.x, this.y, 64, 'LET THE DARK TAKE IT', '#d8d8f0', { scale: 1, life: 1.4, vz: 20 });
  }
  knightAttackStart(P, toP, dist) {
    this.hitDone = false;
    const cols = ['#3a3a4a', '#c8c8e0', '#ffffff'];
    if (this.kmove === 'cleave') {
      this.combo2 = this.combo2 ? 0 : 1;
      FX.smear({ x: this.x, y: this.y, z: this.gz + 24, a0: this.combo2 ? toP + 1.5 : toP - 1.5, a1: this.combo2 ? toP - 1.5 : toP + 1.5, r0: 0.5, r1: 3.3, dur: 0.16, fade: 0.22, cols, follow: this });
      this.kx = Math.cos(toP) * 5; this.ky = Math.sin(toP) * 5; this.atkDur = 0.3;
      GameAudio.play('swingBig', { pitch: 0.7 });
    } else if (this.kmove === 'lunge') {
      this.chargeDir = toP; this.atkDur = 0.5;
      FX.smear({ x: this.x, y: this.y, z: this.gz + 20, plane: 'line', dir: toP, r0: 0.2, r1: 3, dur: 0.16, fade: 0.25, cols, follow: this, w: 0.3 });
      GameAudio.play('dash', { pitch: 0.7 });
    } else {
      this.lastTide = this.t;
      FX.ring(this.x, this.y, 90, '#d8d8f0', 0.8, 4); FX.ring(this.x, this.y, 56, '#5a5a6a', 0.6, 3); FX.shake(7, 0.5); FX.flash('#8a8698', 0.35);
      for (let k = 0; k < 28; k++) { const a = Math.random() * U.TAU, r = U.rand(0.5, 5); FX.smoke(this.x + Math.cos(a) * r, this.y + Math.sin(a) * r, 6, { col: '#5a5866', a: 0.6, size: 4, life: 1.6, vz: 4 }); }
      GameAudio.play('teleport', { pitch: 0.5 }); GameAudio.play('slam');
      Hollow.douseThrone();
      if (dist < 6) { P.hurt(this.dmg * 0.6, toP, 6, this); Hollow.add(35, true); }
      this.atkDur = 0.6;
    }
  }
  knightAttackUpdate(dt, map, P, dist, toP) {
    this.anim = 'atk'; this.animFrame = 1;
    if (this.kmove === 'cleave') {
      if (!this.hitDone && dist < 3.3 + P.r && Math.abs(U.angleDiff(this.face, Math.atan2(P.y - this.y, P.x - this.x))) < 1.6) { if (P.hurt(this.dmg, toP, 10, this)) this.hitDone = true; }
      if (this.st > this.atkDur) {
        if (this.combo2 && Math.random() < (this.enraged ? 0.8 : 0.5)) { this.st = 0; this.knightAttackStart(P, toP, dist); return; }
        this.state = 'recover'; this.st = 0; this.recT = this.enraged ? 0.45 : 0.75; this.cd = U.rand(0.7, 1.4);
      }
      return;
    }
    if (this.kmove === 'lunge') {
      const sp = this.enraged ? 14 : 12, ox = this.x, oy = this.y;
      map.move(this, Math.cos(this.chargeDir) * sp * dt, Math.sin(this.chargeDir) * sp * dt);
      this.face = this.chargeDir;
      if (Math.random() < 0.7) FX.dust(this.x, this.y, 1, '#8a8698');
      if (!this.hitDone && Math.hypot(P.x - this.x, P.y - this.y) < 1.3 + P.r) { if (P.hurt(this.dmg * 1.15, this.chargeDir, 12, this)) this.hitDone = true; }
      const blocked = Math.hypot(this.x - ox, this.y - oy) < sp * dt * 0.3;
      if (blocked) { this.stun = 1.1; FX.shake(5, 0.3); GameAudio.play('hitMetal'); FX.text(this.x, this.y, 50, 'STAGGERED!', '#ffe066', { scale: 1 }); this.state = 'recover'; this.st = 0; this.recT = 0.5; this.cd = U.rand(0.8, 1.4); return; }
      if (this.st > this.atkDur) {
        if (this.enraged && !this.lunge2) { this.lunge2 = true; this.st = 0; this.chargeDir = Math.atan2(P.y - this.y, P.x - this.x); FX.smear({ x: this.x, y: this.y, z: this.gz + 20, plane: 'line', dir: this.chargeDir, r0: 0.2, r1: 3, dur: 0.16, fade: 0.25, cols: ['#3a3a4a', '#c8c8e0', '#ffffff'], follow: this, w: 0.3 }); GameAudio.play('dash', { pitch: 0.8 }); return; }
        this.state = 'recover'; this.st = 0; this.recT = 0.7; this.cd = U.rand(0.8, 1.5);
      }
      return;
    }
    if (this.st > this.atkDur) { this.state = 'recover'; this.st = 0; this.recT = 0.6; this.cd = U.rand(0.8, 1.4); }
  }
  summonKnights(n) {
    GameAudio.play('bossRoar', { pitch: 0.7 }); FX.flash('#8a8698', 0.25);
    UI.toast('Sir Morrow calls the Hollow Guard!', '#c8c8e0');
    for (let i = 0; i < n; i++) {
      const [x, y] = Game.map.findEmpty(this.x, this.y, 4);
      const e = new Enemy('hollow_knight', x, y, Math.max(1, this.lvl - 1)); e.state = 'chase'; e.minion = true; Game.map.entities.push(e);
      for (let k = 0; k < 8; k++) FX.smoke(x, y, 8, { col: '#4a4856', a: 0.7, size: 3, life: 1 });
      FX.ring(x, y, 16, '#c8c8e0', 0.4, 2);
    }
  }
  summonImps(n) {
    GameAudio.play('bossRoar', { pitch: 1.2 }); UI.toast('The Herald summons ash imps!', '#ffb04a');
    for (let i = 0; i < n; i++) {
      const [x, y] = Game.map.findEmpty(this.x, this.y, 5);
      const e = new Enemy('imp', x, y, this.lvl - 1); e.state = 'chase'; Game.map.entities.push(e);
      FX.burst(x, y, 10, 14, { col: ['#ff7a2a', '#ffe066', '#3a1a1a'], glow: true, sp: 2.5, vz: 80 }); FX.ring(x, y, 14, '#ff7a2a', 0.4, 2);
    }
  }
  summonUndead(n) {
    GameAudio.play('bossRoar', { pitch: 0.6 }); FX.flash('#b46aff', 0.2);
    UI.toast(this.name + ' raises the dead!', '#d0a0ff');
    for (let i = 0; i < n; i++) {
      const [x, y] = Game.map.findEmpty(this.x, this.y, 4);
      const e = new Enemy(i % 3 === 2 ? 'skeleton_archer' : 'skeleton', x, y, Math.max(1, this.lvl - 1));
      e.state = 'chase'; Game.map.entities.push(e);
      FX.burst(x, y, 2, 14, { col: ['#e8e0cc', '#b46aff', '#5a5470'], sp: 2, vz: 80 }); FX.ring(x, y, 14, '#b46aff', 0.4, 2);
    }
  }
  light() { const L = this.T.light; return L && !this.dead ? { x: this.x, y: this.y, z: this.gz + this.z + 6, r: L.r, col: L.col, a: L.a } : null; }

  // ------------------------------------------------------------ boss
  bossThink(dt, map, P, dist, toP) {
    const hpK = this.hp / this.maxHp;
    this.enraged = hpK < 0.35;
    const spd = this.T.spd * (this.enraged ? 1.35 : 1);
    // summon at thresholds
    if (this.phase === 0 && hpK < 0.66) { this.phase = 1; this.summon(3); }
    if (this.phase === 1 && hpK < 0.35) { this.phase = 2; this.summon(4); GameAudio.play('bossRoar'); FX.shake(8, 0.6); FX.flash('#ff3a3a', 0.3); Game.toast(this.T.enrageMsg || 'Grubnak is ENRAGED!', '#ff5a5a'); }
    if (dist > 2.2) this.walk(map, Math.cos(toP), Math.sin(toP), spd, dt);
    else this.anim = 'idle';
    this.face = toP;
    if (this.cd <= 0) {
      const r = Math.random();
      if (dist > 5 || r < 0.3) this.bossMove = 'leap';
      else if (dist > 3.2 && r < 0.6) this.bossMove = 'charge';
      else this.bossMove = 'cleave';
      this.state = 'windup'; this.st = 0;
      this.windupT = this.bossMove === 'leap' ? 0.7 : this.bossMove === 'charge' ? 0.8 : 0.55;
      if (this.enraged) this.windupT *= 0.75;
      if (this.bossMove === 'leap') { this.leapTarget = { x: P.x, y: P.y }; }
      GameAudio.play(this.bossMove === 'cleave' ? 'swingBig' : 'bossRoar', { vol: 0.5, pitch: 1.2 });
    }
  }
  summon(n) {
    GameAudio.play('bossRoar');
    Game.toast(this.T.summonMsg || 'Grubnak calls for his raiders!', '#ffb04a');
    const types = this.T.summonTypes || ['grunt', 'grunt', 'archer'];
    for (let i = 0; i < n; i++) {
      const [x, y] = Game.map.findEmpty(this.x, this.y, this.arena ? 3 : 5);
      const e = new Enemy(types[i % types.length], x, y, this.lvl - 1);
      e.state = 'chase'; if (this.arena) { e.arena = true; e.minion = true; }
      Game.map.entities.push(e);
      FX.burst(x, y, 4, 12, { col: ['#5a4a3a', '#8a7a5a'], sp: 2, vz: 60 });
      FX.smoke(x, y, 4, { size: 4, a: 0.6 });
    }
  }
  bossAttackStart(P, toP, dist) {
    this.hitDone = false;
    if (this.bossMove === 'cleave') {
      this.atkDur = 0.22; this.combo2 = this.combo2 ? 0 : 1;
      const a0 = toP - 1.3, a1 = toP + 1.3;
      FX.smear({ x: this.x, y: this.y, z: this.gz + 18, a0: this.combo2 ? a1 : a0, a1: this.combo2 ? a0 : a1, r0: 0.5, r1: 2.9, dur: 0.16, fade: 0.2, cols: ['#8a1a1a', '#ff5a3a', '#ffd0a0'], follow: this });
      this.kx = Math.cos(toP) * 5; this.ky = Math.sin(toP) * 5;
      GameAudio.play('swingBig', { pitch: 0.7 });
    } else if (this.bossMove === 'leap') {
      this.leaping = true; this.vz = 260; this.z = 0.1;
      const lt = this.leapTarget;
      const d = Math.hypot(lt.x - this.x, lt.y - this.y);
      const flight = 2 * 260 / 520;
      this.kx = 0; this.ky = 0;
      this.leapV = { x: (lt.x - this.x) / flight, y: (lt.y - this.y) / flight };
      this.atkDur = flight + 0.2;
    } else if (this.bossMove === 'charge') {
      this.chargeDir = toP; this.atkDur = 0.9;
      GameAudio.play('bossRoar', { pitch: 1.4, vol: 0.6 });
    }
  }
  bossAttackUpdate(dt, map, P, dist, toP) {
    this.anim = 'atk'; this.animFrame = 1;
    if (this.bossMove === 'cleave') {
      if (!this.hitDone && dist < 3.0 + P.r && Math.abs(U.angleDiff(this.face, Math.atan2(P.y - this.y, P.x - this.x))) < 1.5) { if (P.hurt(this.dmg, toP, 9, this)) this.hitDone = true; }
      if (this.st > this.atkDur) {
        if (this.combo2 && Math.random() < (this.enraged ? 0.8 : 0.5)) { this.st = 0; this.bossAttackStart(P, toP, dist); return; }
        this.state = 'recover'; this.st = 0; this.recT = this.enraged ? 0.4 : 0.7; this.cd = U.rand(0.8, 1.6);
      }
    } else if (this.bossMove === 'leap') {
      if (this.leaping) { map.move(this, this.leapV.x * dt, this.leapV.y * dt); }
      if (this.st > this.atkDur) { this.state = 'recover'; this.st = 0; this.recT = 0.9; this.cd = U.rand(1, 2); }
    } else if (this.bossMove === 'charge') {
      const sp = this.enraged ? 11 : 9;
      const ox = this.x, oy = this.y;
      map.move(this, Math.cos(this.chargeDir) * sp * dt, Math.sin(this.chargeDir) * sp * dt);
      this.animDist += sp * dt; this.anim = 'walk';
      if (Math.random() < 0.6) FX.dust(this.x, this.y, 2, '#8a7a6a');
      if (!this.hitDone && dist < 1.3 + P.r) { if (P.hurt(this.dmg * 1.2, this.chargeDir, 12, this)) this.hitDone = true; }
      const blocked = Math.hypot(this.x - ox, this.y - oy) < sp * dt * 0.3;
      if (this.st > this.atkDur || blocked) {
        if (blocked) { FX.shake(6, 0.3); GameAudio.play('slam'); this.stun = 1.2; FX.text(this.x, this.y, 50, 'STUNNED!', '#ffe066', { scale: 1 }); FX.burst(this.x, this.y, 30, 14, { col: ['#a89878', '#7a6a58'], sp: 3, vz: 100 }); }
        this.state = 'recover'; this.st = 0; this.recT = 0.6; this.cd = U.rand(1, 1.8);
      }
    }
  }
  bossLand() {
    this.leaping = false;
    const P = Game.player;
    FX.shake(7, 0.35); GameAudio.play('slam'); GameAudio.play('explosion', { vol: 0.5 });
    FX.ring(this.x, this.y, 44, '#ff8a3a', 0.45, 3); FX.ring(this.x, this.y, 28, '#ffffff', 0.3, 2);
    FX.crack(this.x, this.y, 2); FX.dust(this.x, this.y, 14, '#c8b898');
    FX.burst(this.x, this.y, 2, 20, { col: ['#a89878', '#7a6a58', '#d8c8a8'], sp: 4, vz: 120, life: 0.8, g: 360, bounce: true });
    if (Math.hypot(P.x - this.x, P.y - this.y) < 2.6 + P.r) P.hurt(this.dmg * 1.3, Math.atan2(P.y - this.y, P.x - this.x), 11, this);
  }

  // ------------------------------------------------------------ damage
  hurt(dmg, ang, knock, quiet, crit) {
    if (this.dead) return;
    this.hp -= dmg;
    if (this.arena) Arena.onHit(this, dmg, crit);
    this.flash = 0.12;
    const wt = this.T.weight * 2.4;
    this.kx += Math.cos(ang) * knock * wt; this.ky += Math.sin(ang) * knock * wt;
    if (!this.T.boss && !this.T.heavy && this.state === 'windup' && knock > 2) { this.state = 'recover'; this.st = 0; this.recT = 0.35; }
    if (this.state === 'idle' || this.state === 'return') this.aggro();
    if (this.hp <= 0) this.die(ang);
  }
  takeDot(d, col) {
    if (this.dead) return;
    d = Math.max(1, Math.round(d));
    this.hp -= d; this.flash = 0.06;
    FX.text(this.x, this.y, this.height + 6, d, col, { vz: 40 });
    if (this.hp <= 0) this.die(0);
  }
  die(ang) {
    this.dead = true; this.deathT = 0;
    const T = this.T;
    const cols = T.pal ? T.pal.slice(0, 3) : [T.look ? T.look.skin : '#6a9a3a', T.look ? T.look.top : '#5a3a20', '#ffffff'];
    FX.burst(this.x, this.y, this.gz + this.z + this.height * 0.5, T.boss ? 60 : 22, { col: cols.concat(['#ffffff']), sp: T.boss ? 6 : 3.5, vz: 120, life: 1, g: 300, bounce: true });
    FX.ring(this.x, this.y, T.boss ? 40 : 14, '#ffffff', 0.3, 2);
    GameAudio.play('enemyDie', { pitch: T.boss ? 0.5 : U.rand(0.9, 1.2) });
    // rewards
    const xp = Math.round(T.xp * (1 + (this.lvl - 1) * 0.25));
    Pickup.orbs(this.x, this.y, xp);
    if (!this.arena) {
      const g = U.randInt(T.gold[0], T.gold[1]) * (1 + (this.lvl - 1) * 0.15) * (1 + (Game.stats.gold || 0));
      Pickup.coins(this.x, this.y, Math.round(g));
      for (const id in T.loot) if (Math.random() < T.loot[id]) Pickup.drop(this.x, this.y, Items.make(id));
      if (Math.random() < (T.lootRoll || 0.06)) Pickup.drop(this.x, this.y, Items.rollLoot(this.lvl, 0));
    }
    const kw = Game.weapon();
    Quests.emit('kill', { type: this.type, map: Game.map.id, camp: !!(this.spawner && this.spawner.camp), undead: !!T.undead, bow: !!(kw && (kw.cls === 'bow' || kw.cls === 'crossbow')), arena: !!this.arena });
    if (T.miniboss && !this.arena) { UI.bossBar(null); if (T.music) GameAudio.setMusic(Game.map.env.music); Game.setFlag('slain_' + this.type); if (Math.random() < 0.35) Pickup.drop(this.x, this.y, Items.rollUnique(Game.pd.level + 1) || Items.rollLoot(this.lvl + 1, 1)); }
    Game.onEnemyDeath(this);
    Game.pd.kills[this.type] = (Game.pd.kills[this.type] || 0) + 1;
    if (this.spawner) this.spawner.alive = this.spawner.alive.filter((e) => e !== this);
    if (this.arena) Arena.onKill(this);
    else if (T.boss) { if (this.type === 'herald') Game.onHeraldDefeated(this); else if (this.type === 'greyknight') Hollow.onKnightDefeated(this); else Game.onBossDefeated(this); }
  }

  draw(ctx, X, Y) {
    const T = this.T;
    let { view, flip } = viewOf(this.face);
    const Yz = Y - this.z;
    let flash = this.flash > 0 ? '#ffffff' : null;
    if (!flash && this.state === 'windup' && Math.floor(this.st * 14) % 2 === 0) flash = T.boss ? '#ff6a3a' : '#ff8a8a';
    if (!flash && this.slow > 0) flash = null;
    let alpha = this.dead ? Math.max(0, 1 - this.deathT * 2) : 1;
    if (this.dead) return;
    const anim = this.anim || 'idle';
    let frame = anim === 'walk' ? Math.floor(this.animDist * 3) % 4 : Math.floor(this.t * 2) % 2;
    if (T.sprite) {
      this.drawCustom(ctx, X, Yz, view, flip, flash, alpha, anim, frame);
    } else if (T.ai === 'hopper') {
      let sq = 0;
      if (this.z > 0.5) sq = -1; if (this.squashT > 0) { sq = 1; this.squashT -= 1 / 60; }
      if (this.state === 'windup') sq = 1;
      const blink = Math.floor(this.t * 0.7 + this.id) % 6 === 0 ? 3 : 0;
      Sprites.blit(ctx, Sprites.slime(T.pal, sq, blink, T.big), X, Yz, flip, flash, alpha);
    } else if (T.ai === 'lunger') {
      Sprites.blit(ctx, Sprites.wolf(T.pal, view, this.state === 'attack' || this.state === 'windup' ? 'atk' : anim, frame), X, Yz, flip, flash, alpha);
    } else if (T.ai === 'flyer') {
      Sprites.blit(ctx, Sprites.bat(T.pal, Math.floor(this.t * 12) % 3), X, Yz, flip, flash, alpha);
    } else if (T.ai === 'spore') {
      Sprites.blit(ctx, Sprites.shroom(T.pal, this.state === 'windup' ? 'atk' : anim, frame), X, Yz, flip, flash, alpha);
    } else if (T.ai === 'wisp') {
      const p = T.pal, t = this.t;
      const charge = this.state === 'windup' ? 1.5 : 1;
      for (let k = 5; k >= 1; k--) { ctx.globalAlpha = 0.18 * (6 - k) / 5; Px.ellipse(ctx, X - Math.cos(this.face) * k * 1.4, Yz - 6 + k * 1.6 + Math.sin(t * 6 + k) * 1, 3.2 - k * 0.4, 3 - k * 0.35, p[1]); }
      ctx.globalAlpha = 1;
      Px.ellipse(ctx, X, Yz - 7, 4.5 * charge, 5 * charge, flash || p[1]);
      Px.ellipse(ctx, X - 0.5, Yz - 8, 3 * charge, 3.4 * charge, flash || p[2]);
      Px.ellipse(ctx, X - 1, Yz - 9, 1.4, 1.6, p[3]);
      const tip = Math.round(Math.sin(t * 10) * 1.5);
      ctx.fillStyle = p[2]; ctx.fillRect(X - 1 + tip, Yz - 14, 2, 3); ctx.fillRect(X + tip, Yz - 16, 1, 2);
      ctx.fillStyle = '#0a1030'; ctx.fillRect(X - 2, Yz - 8, 1, 2); ctx.fillRect(X + 1, Yz - 8, 1, 2);
    } else if (T.ai === 'boss') {
      const a = this.state === 'windup' ? 'atk' : anim;
      const f = this.state === 'windup' ? 0 : this.state === 'attack' ? 1 : frame;
      const spr = Sprites.bigGoblin(view, a, f, this.enraged, T.bossVariant);
      if (view === 'b') this.drawBossCleaver(ctx, X, Yz, flip, a, f);
      Sprites.blit(ctx, spr, X, Yz, flip, flash, alpha);
      if (view !== 'b') this.drawBossCleaver(ctx, X, Yz, flip, a, f);
      if (this.leaping) { /* target marker drawn in ground pass */ }
    } else {
      const spr = Sprites.humanoid(T.look, view, anim === 'hurt' ? 'hurt' : anim, anim === 'atk' ? (this.animFrame || 0) : frame);
      const sc = T.scale || 1;
      let hx = X, hy = Yz;
      if (sc !== 1) { ctx.save(); ctx.translate(X, Yz); ctx.scale(sc, sc); hx = 0; hy = 0; }
      if (view === 'b') this.drawHeld(ctx, hx, hy, flip, view);
      Sprites.blit(ctx, spr, hx, hy, flip, flash, alpha);
      if (view !== 'b') this.drawHeld(ctx, hx, hy, flip, view);
      if (sc !== 1) ctx.restore();
    }
    if (this.alert > 0 && !T.boss) { const a = Math.floor(this.alert * 10) % 2; Px.text(ctx, '!', X + 1, Yz - this.height - 10 - (a ? 1 : 0), '#ffe066', { outline: '#170e22', align: 'center', scale: 1 }); }
  }
  drawCustom(ctx, X, Yz, view, flip, flash, alpha, anim, frame) {
    const T = this.T, sp = T.sprite;
    if (sp === 'imp') Sprites.blit(ctx, Sprites.imp(Math.floor(this.t * 12) % 3), X, Yz, flip, flash, alpha);
    else if (sp === 'moth') Sprites.blit(ctx, Sprites.moth(Math.floor(this.t * 14) % 3), X, Yz, flip, flash, alpha);
    else if (sp === 'scorpion') Sprites.blit(ctx, Sprites.scorpion(Math.floor(this.animDist * 5) % 2, this.state === 'attack' || (this.state === 'windup' && this.st > this.windupT * 0.5)), X, Yz, flip, flash, alpha);
    else if (sp === 'beetle') {
      const charging = this.state === 'attack' || this.state === 'windup';
      const shake = this.state === 'windup' ? Math.round(Math.sin(this.t * 60)) : 0;
      Sprites.blit(ctx, Sprites.beetle(Math.floor(this.animDist * 6 + (this.state === 'windup' ? this.t * 20 : 0)) % 2, charging), X + shake, Yz, flip, flash, alpha);
    } else if (sp === 'golem') {
      const a = this.state === 'windup' ? 'atk' : this.state === 'attack' ? 'atk' : anim === 'walk' ? 'walk' : 'idle';
      const f = this.state === 'windup' ? 0 : this.state === 'attack' ? 1 : frame;
      Sprites.blit(ctx, Sprites.golem(a, f), X, Yz, flip, flash, alpha);
    } else if (sp === 'worm') {
      let k = 0;
      if (this.state === 'windup') k = U.clamp(this.st / this.windupT, 0, 1);
      else if (this.state === 'attack') k = 1;
      else if (this.state === 'recover') k = U.clamp(1 - this.st / 0.5, 0, 1);
      if (this.stun > 0 && !this.submerged) k = 1;
      Sprites.blit(ctx, Sprites.worm(k, this.state === 'attack' && this.st < 0.4 || (this.spat2 && this.st > 1.1 && this.st < 1.5)), X, Yz, flip, flash, alpha);
    } else if (sp === 'wraith') {
      let a = alpha;
      if (this.state === 'windup') a *= 1 - 0.8 * U.clamp(this.st / this.windupT, 0, 1);
      Sprites.blit(ctx, Sprites.wraith(Math.floor(this.t * 3) % 2, this.state === 'attack'), X, Yz, flip, flash, a * 0.92);
    } else if (sp === 'herald') {
      const a = this.state === 'windup' ? 'atk' : anim;
      const f = this.state === 'windup' ? 0 : this.state === 'attack' ? 1 : frame;
      const blade = () => {
        const icon = Icons.get({ kind: 'weapon', type: 'greatsword', palette: { blade: '#2a1a3a', bladeDark: '#0a0412', bladeLight: '#ff6ae0', hilt: '#c49a2a', grip: '#4a0a1a', glow: this.enraged ? '#ffe066' : '#ff7a2a' } });
        let ang = a === 'atk' ? (f === 0 ? -2.3 : 0.5) : 1.1;
        if (this.state === 'attack' && this.hmove === 'cleave') ang = screenAngle(this.face);
        if (flip) ang = Math.PI - ang;
        ctx.save(); ctx.translate(Math.round(X + (flip ? -17 : 17)), Math.round(Yz + (a === 'atk' && f === 0 ? -56 : -26))); ctx.rotate(ang + Math.PI / 4); ctx.scale(2.4, 2.4); ctx.drawImage(icon, -3, -12); ctx.restore();
      };
      if (view === 'b') blade();
      Sprites.blit(ctx, Sprites.herald(view, a, f, this.enraged), X, Yz, flip, flash, alpha);
      if (view !== 'b') blade();
    }
  }
  drawHeld(ctx, X, Y, flip, view) {
    const T = this.T;
    if (T.shield && view !== 'b') {
      const sh = Icons.get({ kind: 'armor', slot: 'shield', style: 'knight', palette: T.shieldCol || { main: '#3a3448', dark: '#1e1a28', light: '#5a5070', trim: '#c43ac4' } });
      ctx.drawImage(sh, Math.round(X + (flip ? 0 : -14)), Math.round(Y - 19));
    }
    if (T.bow) {
      const hx = X + (flip ? -5 : 5), hy = Y - 10;
      ctx.fillStyle = '#7a5030';
      const draw = this.state === 'windup' ? Math.min(1, this.st / this.windupT) : 0;
      for (let k = -5; k <= 5; k++) ctx.fillRect(hx + (flip ? -1 : 1) * Math.round(2 - Math.abs(k) * 0.35), hy + k, 1, 1);
      ctx.fillStyle = '#e0d8c8';
      ctx.fillRect(hx - (flip ? -1 : 1) * Math.round(draw * 3), hy - 4, 1, 9);
      return;
    }
    if (!T.weapon) return;
    const icon = Icons.get(T.weapon);
    let ang;
    if (this.state === 'attack' || this.state === 'windup') ang = screenAngle(this.face) + (this.state === 'windup' ? (flip ? 0.6 : -0.6) : 0);
    else ang = flip ? Math.PI - 1.3 : 1.3;
    ctx.save();
    ctx.translate(Math.round(X + (flip ? -4 : 4)), Math.round(Y - 8));
    ctx.rotate(ang + Math.PI / 4);
    if (T.weaponScale) ctx.scale(T.weaponScale, T.weaponScale);
    ctx.drawImage(icon, -3, -12);
    ctx.restore();
  }
  drawBossCleaver(ctx, X, Y, flip, a, f) {
    const h = Sprites.bigGoblinHand(a, f);
    const icon = Icons.get(this.T.bossWeapon || { kind: 'weapon', type: 'cleaver', palette: { blade: '#8a8a9a', bladeDark: '#4a4a5a', bladeLight: '#c8c8d8', hilt: '#4a2e18', grip: '#3a2414', glow: this.enraged ? '#ff3a3a' : undefined } });
    let ang = a === 'atk' ? (f === 0 ? -2.2 : 0.6) : 1.0;
    if (this.state === 'attack' && this.bossMove === 'cleave') ang = screenAngle(this.face);
    if (flip) ang = Math.PI - ang;
    ctx.save();
    ctx.translate(Math.round(X + (flip ? -h.x : h.x)), Math.round(Y + h.y));
    ctx.rotate(ang + Math.PI / 4);
    ctx.scale(2.2, 2.2);
    ctx.drawImage(icon, -3, -12);
    ctx.restore();
  }
  shadowSize() { if (this.submerged) return [0, 0]; const s = this.T.boss ? 2.6 : this.T.scale ? this.T.scale * 0.9 : this.T.big || this.T.sprite === 'golem' ? 1.8 : 1; return [7 * s * (this.fly ? 0.6 : 1), 3 * s * (this.fly ? 0.6 : 1)]; }
}

// ============================================================ PROJECTILES
class Projectile extends Entity {
  constructor(kind, x, y, ang, spd, dmg, owner) {
    super(x, y);
    this.pk = kind; this.ang = ang; this.spd = spd; this.dmg = dmg; this.owner = owner;
    this.z = 10; this.life = 3; this.r = 0.15; this.solid = false; this.height = 6;
    this.gz = owner ? owner.gz : 0;
  }
  get kind() { return 'proj'; }
  update(dt, map) {
    this.t += dt; this.life -= dt;
    if (this.pk === 'soul') {
      const Pl = Game.player, want = Math.atan2(Pl.y - this.y, Pl.x - this.x);
      this.ang += U.clamp(U.angleDiff(this.ang, want), -1.6 * dt, 1.6 * dt);
      if (Math.random() < 0.5) FX.P('pix', this.x, this.y, this.z, { vz: 4, g: 0, life: 0.5, col: U.pick(['#b0e8ff', '#4aa8f0']), glow: true });
    }
    this.x += Math.cos(this.ang) * this.spd * dt; this.y += Math.sin(this.ang) * this.spd * dt;
    if (this.pk === 'fireball') { if (Math.random() < 0.7) FX.ember(this.x, this.y, this.z); if (Math.random() < 0.3) FX.smoke(this.x, this.y, this.z, { size: 1.5, life: 0.6, a: 0.4, col: '#5a4a5a' }); }
    const P = Game.player;
    if (Math.hypot(P.x - this.x, P.y - this.y) < P.r + this.r + 0.1 && P.state !== 'dead') {
      if (P.hurt(this.dmg, this.ang, 4, null)) { if (this.pk === 'fireball') { Game.applyBurn(3); FX.burst(this.x, this.y, this.z, 12, { col: ['#ffe066', '#ff8a2a'], glow: true }); } }
      this.remove = true; return;
    }
    if (this.life <= 0 || map.solidAt(this.x, this.y)) {
      this.remove = true;
      if (this.pk === 'fireball') { FX.burst(this.x, this.y, this.z, 10, { col: ['#ffe066', '#ff8a2a'], glow: true, sp: 2 }); FX.scorch(this.x, this.y, 0.5); }
      else FX.burst(this.x, this.y, this.z, 4, { col: '#a07a4a', sp: 1.5, vz: 40 });
    }
  }
  draw(ctx, X, Y) {
    const Yz = Y - this.z;
    if (this.pk === 'arrow') {
      const a = screenAngle(this.ang);
      const dx = Math.cos(a), dy = Math.sin(a);
      Px.line(ctx, X - dx * 5, Yz - dy * 5, X + dx * 4, Yz + dy * 4, '#7a5030');
      ctx.fillStyle = '#e0e0f0'; ctx.fillRect(Math.round(X + dx * 4), Math.round(Yz + dy * 4), 1, 1);
      ctx.fillStyle = '#f0f0f0'; ctx.fillRect(Math.round(X - dx * 5), Math.round(Yz - dy * 5) - 1, 1, 2);
    } else if (this.pk === 'fireball') {
      const f = Math.floor(this.t * 20) % 2;
      Px.ellipse(ctx, X, Yz, 4 + f, 4, '#ff5a1a'); Px.ellipse(ctx, X - 0.5, Yz - 0.5, 3, 3, '#ffb02a'); Px.ellipse(ctx, X - 1, Yz - 1, 1.5, 1.5, '#fff4c0');
    } else if (this.pk === 'soul') {
      const f = Math.floor(this.t * 16) % 2;
      Px.ellipse(ctx, X, Yz, 3.5 + f, 3.5, '#4aa8f0'); Px.ellipse(ctx, X - 0.5, Yz - 0.5, 2.2, 2.2, '#b0e8ff'); ctx.fillStyle = '#ffffff'; ctx.fillRect(X - 1, Yz - 1, 1, 1);
    }
  }
  light() { return this.pk === 'soul' ? { x: this.x, y: this.y, z: this.z, r: 34, col: '#4aa8f0', a: 0.8 } : null; }
  shadowSize() { return [3, 1.5]; }
}

// ============================================================ PLAYER PROJECTILES
class Bolt extends Entity {
  constructor(pk, x, y, ang, spd, m, owner, o = {}) {
    super(x, y);
    this.pk = pk; this.ang = ang; this.spd = spd; this.m = m;
    this.gz = owner.gz; this.z = 11; this.r = pk === 'orb' ? 0.3 : 0.16; this.solid = false; this.height = 6;
    this.pierce = o.pierce || 0; this.maxDist = o.range || 8; this.dist = 0; this.power = !!o.power;
    this.hit = new Set(); this.cols = Game.elemCols(); this.aoe = m.aoe || 0;
  }
  get kind() { return 'proj'; }
  update(dt, map) {
    this.t += dt;
    const step = this.spd * dt;
    this.x += Math.cos(this.ang) * step; this.y += Math.sin(this.ang) * step; this.dist += step;
    const c = this.cols;
    if (this.pk === 'magic' || this.pk === 'orb') { if (Math.random() < 0.8) FX.P('pix', this.x - Math.cos(this.ang) * 0.2, this.y - Math.sin(this.ang) * 0.2, this.z + U.rand(-2, 2), { vz: U.rand(-5, 5), g: 0, life: 0.35, col: U.pick(c), glow: true, size: this.pk === 'orb' ? 2 : 1 }); }
    else if (this.power || Math.random() < 0.25) FX.P('pix', this.x, this.y, this.z, { g: 0, life: 0.25, col: this.power ? c[1] : c[2], glow: this.power });
    for (const e of map.entities) {
      if (!(e instanceof Enemy) || e.dead || e.submerged || this.hit.has(e)) continue;
      if (Math.hypot(e.x - this.x, e.y - this.y) > e.r + this.r + 0.12) continue;
      this.hit.add(e);
      if (this.aoe) { this.explode(map); return; }
      Combat.playerHits(e, this.m, this.ang, true);
      FX.sparks(this.x, this.y, this.z, this.ang + Math.PI, 5, [c[2], c[1]], 1.0, 5);
      if (--this.pierce < 0) { this.remove = true; return; }
    }
    for (const p of map.props) {
      if (!(p.def.breakable || p.hits !== undefined || p.mine) || this.hit.has(p)) continue;
      if (Math.abs(p.x - this.x) > 0.5 || Math.abs(p.y - this.y) > 0.5) continue;
      this.hit.add(p); Combat.hitProp(p, this.ang);
      if (!this.aoe) { this.remove = true; return; }
    }
    if (map.solidAt(this.x, this.y) || this.dist > this.maxDist) {
      if (this.aoe) { this.explode(map); return; }
      this.remove = true;
      FX.burst(this.x, this.y, this.z, 4, { col: this.pk === 'magic' ? c : ['#a07a4a', '#d8c8a0'], sp: 1.5, vz: 40, glow: this.pk === 'magic' });
    }
  }
  explode(map) {
    this.remove = true;
    const c = this.cols, R = this.aoe;
    FX.ring(this.x, this.y, R * 18, c[1], 0.4, 3); FX.ring(this.x, this.y, R * 10, c[2], 0.3, 2); FX.flash(c[1], 0.1); FX.shake(3.5, 0.18);
    for (let k = 0; k < 24; k++) { const a = Math.random() * U.TAU; FX.P('ember', this.x, this.y, this.z, { vx: Math.cos(a) * 5, vy: Math.sin(a) * 5, vz: U.rand(20, 80), g: 80, drag: 2.5, life: 0.6, col: U.pick(c), glow: true }); }
    GameAudio.play('explosion', { vol: 0.6 });
    for (const e of map.entities) if (e instanceof Enemy && !e.dead && Math.hypot(e.x - this.x, e.y - this.y) < R + e.r) Combat.playerHits(e, this.m, Math.atan2(e.y - this.y, e.x - this.x), true);
  }
  draw(ctx, X, Y) {
    const Yz = Y - this.z, c = this.cols;
    const a = screenAngle(this.ang), dx = Math.cos(a), dy = Math.sin(a);
    if (this.pk === 'arrow' || this.pk === 'bolt') {
      const L = this.pk === 'bolt' ? 5 : 6;
      if (this.power) { ctx.globalAlpha = 0.5; Px.line(ctx, X - dx * 14, Yz - dy * 14, X, Yz, c[1]); ctx.globalAlpha = 1; }
      Px.line(ctx, X - dx * L, Yz - dy * L, X + dx * 3, Yz + dy * 3, this.pk === 'bolt' ? '#4a3a2a' : '#8a5a32');
      if (this.pk === 'bolt') Px.line(ctx, X - dx * L, Yz - dy * L + 1, X + dx * 3, Yz + dy * 3 + 1, '#2a1a10');
      ctx.fillStyle = this.m.proj && this.power ? c[2] : '#e8ecf4'; ctx.fillRect(Math.round(X + dx * 3), Math.round(Yz + dy * 3), 2, 1);
      ctx.fillStyle = '#f4f0e8'; ctx.fillRect(Math.round(X - dx * L), Math.round(Yz - dy * L) - 1, 1, 3);
    } else if (this.pk === 'magic') {
      const f = Math.floor(this.t * 20) % 2;
      Px.ellipse(ctx, X, Yz, 2.5 + f, 2.5, c[0]); Px.ellipse(ctx, X, Yz, 1.8, 1.8, c[1]); ctx.fillStyle = c[2]; ctx.fillRect(X - 1, Yz - 1, 2, 2);
    } else if (this.pk === 'orb') {
      const pulse = 1 + 0.2 * Math.sin(this.t * 25);
      Px.ellipse(ctx, X, Yz, 5 * pulse, 5 * pulse, c[0]); Px.ellipse(ctx, X - 0.5, Yz - 0.5, 3.6 * pulse, 3.6 * pulse, c[1]); Px.ellipse(ctx, X - 1, Yz - 1, 1.8, 1.8, c[2]);
    }
  }
  light() { return this.pk === 'magic' || this.pk === 'orb' || this.power ? { x: this.x, y: this.y, z: this.z, r: this.pk === 'orb' ? 50 : 30, col: this.cols[1], a: 0.85 } : null; }
  shadowSize() { return [2, 1]; }
}

// ============================================================ HAZARDS (telegraphed flame pillars)
class Hazard extends Entity {
  constructor(x, y, r, dmg, delay, owner) {
    super(x, y); this.R = r; this.dmg = dmg; this.delay = delay; this.owner = owner; this.solid = false; this.height = 2; this.r = 0.1; this.fired = false;
  }
  get kind() { return 'hazard'; }
  update(dt) {
    this.t += dt;
    if (!this.fired && this.t >= this.delay) {
      this.fired = true;
      const P = Game.player;
      for (let k = 0; k < 26; k++) FX.P('ember', this.x + U.rand(-this.R, this.R) * 0.6, this.y + U.rand(-this.R, this.R) * 0.6, 2, { vz: U.rand(80, 190), g: 30, drag: 0.6, life: U.rand(0.5, 1), col: U.pick(['#ffe066', '#ff8a2a', '#ff6ae0', '#ffffff']), glow: true, size: Math.random() < 0.4 ? 2 : 1 });
      FX.ring(this.x, this.y, this.R * 20, '#ff6ae0', 0.4, 3); FX.scorch(this.x, this.y, this.R); FX.shake(3, 0.15);
      GameAudio.play('explosion', { vol: 0.45, pitch: 1.2 });
      if (Math.hypot(P.x - this.x, P.y - this.y) < this.R + P.r) P.hurt(this.dmg, Math.atan2(P.y - this.y, P.x - this.x), 6, null);
    }
    if (this.t > this.delay + 0.6) this.remove = true;
  }
  draw(ctx, X, Y) {
    if (this.fired) {
      const k = (this.t - this.delay) / 0.6;
      ctx.globalAlpha = 1 - k;
      Render.drawFlame(ctx, X, Y, 2.2 * (1 - k * 0.5), this.t, this.id, ['#6a1a4a', '#ff6ae0', '#ffb0f0', '#ffffff']);
      ctx.globalAlpha = 1;
      return;
    }
    const p = this.t / this.delay;
    ctx.globalAlpha = 0.35 + 0.35 * Math.sin(this.t * 25);
    Px.ellipse(ctx, X, Y, this.R * 18, this.R * 9, 'rgba(255,60,180,0.35)');
    ctx.globalAlpha = 1;
    Px.ellipseRing(ctx, X, Y, this.R * 18, this.R * 9, 1.5, '#ff6ae0');
    Px.ellipseRing(ctx, X, Y, this.R * 18 * p, this.R * 9 * p, 1, '#ffffff');
  }
  light() { return { x: this.x, y: this.y, z: 4, r: this.fired ? 70 : 30, col: '#ff6ae0', a: this.fired ? 1 : 0.5 }; }
  shadowSize() { return [0, 0]; }
}

// ============================================================ PICKUPS
class Pickup extends Entity {
  constructor(kind, x, y, data) {
    super(x, y);
    this.pk = kind; this.data = data; this.solid = false; this.r = 0.15; this.height = 8;
    const a = Math.random() * U.TAU, sp = U.rand(0.8, 2.4);
    this.vx = Math.cos(a) * sp; this.vy = Math.sin(a) * sp; this.vz = U.rand(90, 150); this.z = 1;
    this.delay = kind === 'orb' ? U.rand(0.35, 0.6) : 0.5;
    this.bounces = 0;
  }
  get kind() { return 'pickup'; }
  static coins(x, y, amount) {
    if (amount <= 0) return;
    const n = Math.min(8, Math.ceil(amount / 4));
    let left = amount;
    for (let i = 0; i < n; i++) { const v = i === n - 1 ? left : Math.ceil(amount / n); left -= v; if (v > 0) Game.map.entities.push(new Pickup('coin', x, y, v)); }
  }
  static orbs(x, y, xp) {
    const n = Math.min(10, Math.max(2, Math.ceil(xp / 6)));
    let left = xp;
    for (let i = 0; i < n; i++) { const v = i === n - 1 ? left : Math.ceil(xp / n); left -= v; if (v > 0) Game.map.entities.push(new Pickup('orb', x, y, v)); }
  }
  static drop(x, y, item) {
    const p = new Pickup('item', x, y, item);
    Game.map.entities.push(p);
    if (item.rarity >= 2) { GameAudio.play('itemRare'); }
    return p;
  }
  update(dt, map) {
    this.t += dt; this.delay -= dt;
    const P = Game.player;
    if (this.z > 0 || this.vz !== 0) {
      this.x += this.vx * dt; this.y += this.vy * dt;
      this.vz -= 520 * dt; this.z += this.vz * dt;
      if (map.solidAt(this.x, this.y)) { this.x -= this.vx * dt * 1.5; this.y -= this.vy * dt * 1.5; this.vx *= -0.5; this.vy *= -0.5; }
      if (this.z <= 0) {
        this.z = 0;
        if (this.bounces < 2 && this.vz < -40) { this.vz = -this.vz * 0.4; this.bounces++; if (this.pk === 'coin') GameAudio.play('coin', { vol: 0.15, pitch: 1.4 }); }
        else { this.vz = 0; this.vx = 0; this.vy = 0; }
      }
    }
    const d = Math.hypot(P.x - this.x, P.y - this.y);
    if (this.pk === 'orb') {
      if (this.delay <= 0) {
        const sp = 6 + this.t * 10;
        this.x += ((P.x - this.x) / (d || 1)) * Math.min(d, sp * dt); this.y += ((P.y - this.y) / (d || 1)) * Math.min(d, sp * dt);
        this.z = U.lerp(this.z, 12, 0.1);
        if (d < 0.3) { this.remove = true; Game.addXP(this.data); GameAudio.play('pickup', { vol: 0.2, pitch: 1.6 + Math.random() * 0.4 }); FX.star(P.x, P.y, 14, '#9affc8', 0.25, 2); }
      }
      return;
    }
    if (this.delay > 0 || P.state === 'dead') return;
    const magnet = this.pk === 'coin' ? 2.2 : 1.0;
    if (d < magnet) {
      const sp = 8;
      this.x += ((P.x - this.x) / (d || 1)) * Math.min(d, sp * dt); this.y += ((P.y - this.y) / (d || 1)) * Math.min(d, sp * dt);
    }
    if (d < 0.4) {
      if (this.pk === 'coin') { Game.addGold(this.data); this.remove = true; GameAudio.play('coin', { vol: 0.5 }); FX.text(P.x, P.y, 26, '+' + this.data, '#ffd34a', { vz: 50, life: 0.6 }); }
      else if (this.pk === 'item') {
        if (Game.giveItem(this.data)) { this.remove = true; }
        else { this.delay = 2; Game.toast('Inventory full!', '#ff8a8a'); }
      }
    }
  }
  draw(ctx, X, Y) {
    const Yz = Y - this.z;
    if (this.pk === 'coin') {
      const f = Math.floor(this.t * 10 + this.id) % 4;
      const w = [3, 2, 1, 2][f];
      ctx.fillStyle = '#8a5a10'; ctx.fillRect(X - w + 1, Yz - 3, w * 2, 4);
      ctx.fillStyle = '#ffd34a'; ctx.fillRect(X - w + 1, Yz - 3, w * 2 - 1, 3);
      ctx.fillStyle = '#fff4c0'; ctx.fillRect(X - w + 1, Yz - 3, 1, 1);
    } else if (this.pk === 'orb') {
      const p = 0.5 + 0.5 * Math.sin(this.t * 10 + this.id);
      ctx.fillStyle = '#4affa0'; ctx.fillRect(X - 1, Yz - 1, 3, 3);
      ctx.fillStyle = p > 0.5 ? '#ffffff' : '#c0ffe0'; ctx.fillRect(X, Yz, 1, 1);
    } else if (this.pk === 'item') {
      const it = this.data;
      const rc = Items.RARITY[it.rarity].col;
      // loot beam
      if (it.rarity >= 1 && this.z === 0) {
        const h = 20 + it.rarity * 14;
        const a = 0.25 + 0.15 * Math.sin(this.t * 4);
        ctx.globalAlpha = a; ctx.fillStyle = rc; ctx.fillRect(X - 1, Yz - h, 3, h); ctx.globalAlpha = a * 0.5; ctx.fillRect(X - 2, Yz - h * 0.6, 5, h * 0.6); ctx.globalAlpha = 1;
      }
      const bob = Math.round(Math.sin(this.t * 3) * 1.5);
      const icon = Icons.get(it.icon);
      ctx.drawImage(icon, Math.round(X - 8), Math.round(Yz - 16 + bob));
      if (Math.random() < 0.04 + it.rarity * 0.03) FX.star(this.x + U.rand(-0.3, 0.3), this.y + U.rand(-0.3, 0.3), U.rand(4, 14), rc, 0.4, 2);
    }
  }
  shadowSize() { return this.pk === 'item' ? [5, 2] : [2, 1]; }
}

// ============================================================ NPCs
class NPC extends Entity {
  constructor(def) {
    super(def.x, def.y);
    this.def = def; this.npcId = def.id; this.name = def.name;
    this.lookDef = def.look; this.r = 0.28;
    this.home = { x: def.x, y: def.y };
    this.face = def.face !== undefined ? def.face : Math.PI / 4;
    this.behavior = def.behavior || 'idle';
    this.wanderT = U.rand(1, 4); this.target = null;
    this.talking = false; this.height = 22;
    this.bark = null; this.barkT = U.rand(5, 15);
    this.hidden = false;
  }
  get kind() { return 'npc'; }
  update(dt, map) {
    this.t += dt;
    if (this.def.cond && !this.def.cond()) { this.hidden = true; return; }
    this.hidden = false;
    const P = Game.player;
    const d = Math.hypot(P.x - this.x, P.y - this.y);
    this.anim = 'idle';
    if (this.talking) { this.face = Math.atan2(P.y - this.y, P.x - this.x); this.physics(dt, map); return; }
    if (d < 2 && this.behavior !== 'work') this.face = U.lerp(this.face, this.face + U.angleDiff(this.face, Math.atan2(P.y - this.y, P.x - this.x)), 0.1);
    switch (this.behavior) {
      case 'wander': {
        this.wanderT -= dt;
        if (this.target) {
          const dx = this.target.x - this.x, dy = this.target.y - this.y, dd = Math.hypot(dx, dy);
          if (dd < 0.15 || this.wanderT < -4) { this.target = null; this.wanderT = U.rand(2, 6); }
          else { const sp = this.def.speed || 1.4; this.face = Math.atan2(dy, dx); const ox = this.x, oy = this.y; map.move(this, (dx / dd) * sp * dt, (dy / dd) * sp * dt); this.animDist += Math.hypot(this.x - ox, this.y - oy); this.anim = 'walk'; }
        } else if (this.wanderT <= 0 && d > 2.5) {
          const R = this.def.radius || 3;
          const a = Math.random() * U.TAU, r = Math.random() * R;
          this.target = { x: this.home.x + Math.cos(a) * r, y: this.home.y + Math.sin(a) * r };
          this.wanderT = 0;
        }
        break;
      }
      case 'work': {
        this.anim = 'atk';
        this.animFrame = Math.floor(this.t * 2.5) % 2;
        if (this.animFrame === 1 && !this.hammered) {
          this.hammered = true;
          const fx = this.x + Math.cos(this.face) * 0.6, fy = this.y + Math.sin(this.face) * 0.6;
          FX.sparks(fx, fy, 10, -Math.PI / 2, 6, ['#ffe066', '#ff8a2a', '#ffffff'], 2.5, 5);
          if (d < 9) GameAudio.play('hitMetal', { vol: U.clamp(0.35 - d * 0.035, 0.02, 0.3), pitch: 1.2 });
        }
        if (this.animFrame === 0) this.hammered = false;
        break;
      }
      case 'bard': {
        this.anim = 'idle';
        if (Math.random() < dt * 2) FX.note(this.x + U.rand(-0.2, 0.2), this.y, 26);
        break;
      }
      case 'sit': this.anim = 'sit'; break;
      case 'serve': {
        // walk between waypoints (tavern goblin carrying mugs)
        const pts = this.def.points;
        if (!pts) break;
        this.wp = this.wp || 0;
        const tp = pts[this.wp];
        const dx = tp[0] - this.x, dy = tp[1] - this.y, dd = Math.hypot(dx, dy);
        if (dd < 0.15) { this.pause = (this.pause || 0) + dt; if (this.pause > 2) { this.pause = 0; this.wp = (this.wp + 1) % pts.length; } }
        else { const sp = 1.6; this.face = Math.atan2(dy, dx); const ox = this.x, oy = this.y; map.move(this, (dx / dd) * sp * dt, (dy / dd) * sp * dt); this.animDist += Math.hypot(this.x - ox, this.y - oy); this.anim = 'walk'; }
        break;
      }
    }
    // ambient barks
    this.barkT -= dt;
    if (this.barkT <= 0) {
      this.barkT = U.rand(10, 22);
      if (this.def.barks && d < 7) { this.bark = U.pick(this.def.barks); this.barkShow = 3.5; }
    }
    if (this.barkShow > 0) this.barkShow -= dt;
    this.physics(dt, map);
  }
  draw(ctx, X, Y) {
    if (this.hidden) return;
    let { view, flip } = viewOf(this.face);
    let anim = this.anim || 'idle';
    let frame = anim === 'walk' ? Math.floor(this.animDist * 3) % 4 : anim === 'atk' ? this.animFrame : Math.floor(this.t * 1.4 + this.id) % 2;
    const spr = Sprites.humanoid(this.lookDef, view, anim, frame);
    if (this.def.ghost) { Sprites.blit(ctx, spr, X, Y - this.z - 3 - Math.round(Math.sin(this.t * 2) * 2), flip, null, 0.55 + 0.1 * Math.sin(this.t * 3)); if (Math.random() < 0.05) FX.P('pix', this.x + U.rand(-0.2, 0.2), this.y + U.rand(-0.2, 0.2), U.rand(4, 18), { vz: 8, g: 0, life: 1.2, col: '#c8d8ff', glow: true }); return; }
    Sprites.blit(ctx, spr, X, Y - this.z, flip);
    if (this.behavior === 'work') {
      // hammer
      const ang = this.animFrame === 0 ? (flip ? Math.PI + 1.0 : -1.0) : (flip ? Math.PI - 0.9 : 0.9);
      ctx.save(); ctx.translate(Math.round(X + (flip ? -5 : 5)), Math.round(Y - 13)); ctx.rotate(ang + Math.PI / 4);
      ctx.drawImage(Icons.get({ kind: 'weapon', type: 'warhammer', palette: Items.MATS[1].pal }), -3, -12); ctx.restore();
    }
    if (this.behavior === 'bard') {
      // lute
      ctx.fillStyle = '#a06a3a'; Px.ellipse(ctx, X + (flip ? -2 : 2), Y - 9, 3, 2.5, '#a06a3a'); ctx.fillStyle = '#5a3a20'; ctx.fillRect(X + (flip ? -8 : 4), Y - 12, 5, 1);
    }
    if (this.def.carry) { ctx.fillStyle = '#8a5a32'; ctx.fillRect(X + (flip ? -7 : 5), Y - 13, 3, 4); ctx.fillStyle = '#fff4d0'; ctx.fillRect(X + (flip ? -7 : 5), Y - 14, 3, 1); }
  }
  shadowSize() { return [7, 3]; }
}

// ============================================================ CRITTERS
class Critter extends Entity {
  constructor(kind, x, y, opts = {}) {
    super(x, y);
    this.ck = kind; this.r = 0.15; this.solid = false; this.height = 8;
    this.home = { x, y }; this.col = opts.col || '#9a9aa8';
    this.state = 'idle'; this.st = U.rand(0, 3);
    if (kind === 'bird') { this.col = opts.col || U.pick(['#3a3a4a', '#8a5a3a', '#c43a3a', '#3a6ad0']); }
    if (kind === 'butterfly') { this.col = opts.col || U.pick(['#ff8ac0', '#ffe066', '#8ad0ff', '#ffffff', '#c08aff']); this.z = 10; this.fly = true; }
  }
  get kind() { return 'critter'; }
  update(dt, map) {
    this.t += dt; this.st -= dt;
    const P = Game.player;
    const d = Math.hypot(P.x - this.x, P.y - this.y);
    if (this.ck === 'bird') {
      if (this.state === 'fly') {
        this.x += this.vx * dt; this.y += this.vy * dt; this.z += 40 * dt;
        if (this.z > 120) { this.remove = true; }
        return;
      }
      if (d < 2.2 || (Game.player.state === 'attack' && d < 4)) { this.state = 'fly'; const a = Math.atan2(this.y - P.y, this.x - P.x) + U.rand(-0.5, 0.5); this.vx = Math.cos(a) * 4; this.vy = Math.sin(a) * 4; this.face = a; GameAudio.play('step', { surface: 'grass', vol: 0.3, pitch: 2 }); return; }
      if (this.st <= 0) { this.st = U.rand(0.4, 1.6); this.peck = Math.random() < 0.5; if (Math.random() < 0.3) { const a = Math.random() * U.TAU; this.tx = this.x + Math.cos(a) * 0.4; this.ty = this.y + Math.sin(a) * 0.4; this.face = a; } }
      if (this.tx !== undefined) { this.x = U.lerp(this.x, this.tx, 0.1); this.y = U.lerp(this.y, this.ty, 0.1); }
      return;
    }
    if (this.ck === 'butterfly') {
      this.x += Math.sin(this.t * 1.3 + this.id) * 0.8 * dt; this.y += Math.cos(this.t * 0.9 + this.id * 2) * 0.8 * dt;
      this.z = 8 + Math.sin(this.t * 3) * 4;
      const hx = this.home.x - this.x, hy = this.home.y - this.y;
      this.x += hx * 0.2 * dt; this.y += hy * 0.2 * dt;
      return;
    }
    // chicken / cat
    if (this.ck === 'chicken' && d < 1.6) { this.state = 'flee'; this.st = 0.8; const a = Math.atan2(this.y - P.y, this.x - P.x); this.face = a; if (!this.clucked) { this.clucked = true; FX.P('pix', this.x, this.y, 6, { vx: U.rand(-1, 1), vy: U.rand(-1, 1), vz: 40, g: 120, life: 0.8, col: '#ffffff' }); } }
    else this.clucked = false;
    if (this.state === 'flee') {
      map.move(this, Math.cos(this.face) * 3.5 * dt, Math.sin(this.face) * 3.5 * dt); this.animDist += 3.5 * dt;
      if (this.st <= 0) this.state = 'idle';
    } else if (this.state === 'walk') {
      map.move(this, Math.cos(this.face) * 0.8 * dt, Math.sin(this.face) * 0.8 * dt); this.animDist += 0.8 * dt;
      if (this.st <= 0) { this.state = 'idle'; this.st = U.rand(1, 3); }
    } else if (this.st <= 0) {
      if (Math.random() < 0.5) { this.state = 'walk'; this.st = U.rand(0.5, 1.5); const hx = this.home.x - this.x, hy = this.home.y - this.y; this.face = Math.hypot(hx, hy) > 2.5 ? Math.atan2(hy, hx) : Math.random() * U.TAU; }
      else { this.st = U.rand(1, 3); this.peck = !this.peck; }
    }
  }
  draw(ctx, X, Y) {
    const { flip } = viewOf(this.face);
    const Yz = Y - this.z;
    if (this.ck === 'chicken') Sprites.blit(ctx, Sprites.chicken(this.state === 'idle' ? (this.peck ? 2 : 0) : Math.floor(this.animDist * 6) % 2, 'f'), X, Yz, flip);
    else if (this.ck === 'cat') Sprites.blit(ctx, Sprites.cat(this.state === 'idle' ? Math.floor(this.t * 1.2) % 2 : Math.floor(this.animDist * 6) % 2, this.col), X, Yz, flip);
    else if (this.ck === 'bird') Sprites.blit(ctx, Sprites.bird(this.state === 'fly' ? Math.floor(this.t * 14) % 3 : 1, this.col), X, Yz + (this.state !== 'fly' && this.peck && Math.floor(this.t * 4) % 2 ? 1 : 0), flip);
    else if (this.ck === 'butterfly') { const f = Math.floor(this.t * 10) % 2; ctx.fillStyle = this.col; ctx.fillRect(X - (f ? 2 : 1), Yz, f ? 2 : 1, 2); ctx.fillRect(X + 1, Yz, f ? 2 : 1, 2); ctx.fillStyle = '#1a1022'; ctx.fillRect(X, Yz, 1, 2); }
  }
  shadowSize() { return this.ck === 'butterfly' ? [1, 1] : this.z > 20 ? [0, 0] : [3, 1.5]; }
}

// ============================================================ COMBAT
const Combat = {
  playerHits(e, m, ang, skill) {
    if (e.submerged) return;
    const S = Game.stats;
    const w = Game.weapon();
    let dmg = S.dmg * (m.dmg || 1) * U.rand(0.9, 1.1);
    // shield bearers block frontal hits unless you break their guard
    if (e.T.shield && !(e.stun > 0)) {
      const breaks = m.kind === 'slam' || m.charged || m.kind === 'nova' || m.power || m.kind === 'skill' || m.kind === 'dashslash';
      if (!breaks && Math.abs(U.angleDiff(e.face, ang + Math.PI)) < 1.05) {
        const d = Math.max(1, Math.round(dmg * 0.15));
        e.hp -= d; e.flash = 0.06;
        FX.sparks(e.x, e.y, 12, ang + Math.PI, 8, ['#ffffff', '#c8c0e0', '#ff6ae0'], 0.9, 7);
        FX.text(e.x, e.y, e.height + 8, 'BLOCK', '#c8c0e0'); GameAudio.play('block');
        e.kx += Math.cos(ang) * 1.5; e.ky += Math.sin(ang) * 1.5;
        Game.hitstop(0.03); e.blocks = (e.blocks || 0) + 1; if (e.blocks % 3 === 0) e.cd = 0;
        if (e.hp <= 0) e.die(ang);
        return;
      }
    }
    const crit = Math.random() < S.crit;
    if (crit) dmg *= S.critDmg;
    // element
    let elemDmg = 0;
    const elem = w ? w.elem : 'none';
    if (elem && elem !== 'none' && w.stats.elemDmg) {
      elemDmg = w.stats.elemDmg * (m.dmg || 1);
      if (elem === 'fire') { e.burn = 3; e.burnDps = elemDmg * 0.6; }
      if (elem === 'frost') { e.slow = 2.5; }
      if (elem === 'venom') { e.poison = 4; e.poisonDps = elemDmg * 0.5; }
      if (elem === 'storm' && Math.random() < 0.35) {
        const other = Game.map.entities.find((o) => o instanceof Enemy && !o.dead && o !== e && Math.hypot(o.x - e.x, o.y - e.y) < 3.5);
        if (other) { Combat.lightning(e, other); other.hurt(elemDmg * 1.5, Math.atan2(other.y - e.y, other.x - e.x), 2); FX.text(other.x, other.y, other.height + 4, Math.round(elemDmg * 1.5), '#c0a0ff'); }
      }
      if (elem === 'void') { Game.pd.hp = Math.min(S.maxHp, Game.pd.hp + elemDmg * 0.3); }
      if (elem === 'holy' && Math.random() < 0.25) { elemDmg *= 2; FX.ring(e.x, e.y, 18, '#ffe066', 0.3, 2); }
      if (elem === 'holy' && e.T.undead) elemDmg *= 2;
    }
    if (e.T.undead && elem !== 'holy' && w && w.cls === 'magic') elemDmg += S.dmg * 0.15;
    const total = Math.max(1, Math.round(dmg + elemDmg));
    const knock = (m.knock || 3) * (1 + (S.knock || 0));
    const wasDead = e.dead;
    e.hurt(total, ang, knock, false, crit);
    if (w && w.proc) Combat.proc(w.proc, e, total, m, crit, ang);
    if (e.dead && !wasDead && w && w.proc) Combat.onKill(w.proc, e);
    if (m.stun || S.stun) { if (!e.T.boss) e.stun = Math.max(e.stun, (m.stun || 0) + (S.stun || 0) * 0.3); }
    if (S.lifesteal) Game.pd.hp = Math.min(S.maxHp, Game.pd.hp + total * S.lifesteal);
    // juice
    const cols = Game.elemCols();
    FX.hit(e.x, e.y, e.gz + e.z + e.height * 0.55, ang, { crit, cols: [cols[2], cols[1], '#ffffff'], blood: e.T.blood });
    FX.text(e.x, e.y, e.height + 8, crit ? total + '!' : total, crit ? '#ffd34a' : '#ffffff', { scale: crit ? 2 : 1, pop: crit });
    if (crit) { FX.shake(3.5, 0.15); FX.flash('#ffffff', 0.08); }
    else FX.shake(skill ? 1.2 : 2, 0.1);
    Game.hitstop(crit ? 0.085 : m.kind === 'slam' ? 0.07 : skill ? 0.025 : 0.05);
    GameAudio.play('hit', { crit, pitch: U.rand(0.9, 1.1) });
    if (e.T.heavy || e.T.boss) GameAudio.play('hitMetal', { vol: 0.4 });
  },
  proc(id, e, dmg, m, crit, ang) {
    const map = Game.map;
    const near = (src, r, n) => map.entities.filter((o) => o instanceof Enemy && !o.dead && o !== src && Math.hypot(o.x - src.x, o.y - src.y) < r).sort((p, q) => Math.hypot(p.x - src.x, p.y - src.y) - Math.hypot(q.x - src.x, q.y - src.y)).slice(0, n);
    if (id === 'freeze' && !e.dead && !e.T.boss && Math.random() < 0.2) {
      e.stun = Math.max(e.stun, 1.2); e.slow = 3;
      FX.text(e.x, e.y, e.height + 14, 'FROZEN', '#a6ecff');
      FX.burst(e.x, e.y, e.height * 0.5, 12, { col: ['#ffffff', '#a6ecff', '#6ad8ff'], glow: true, sp: 2.5, vz: 60 });
      GameAudio.play('shatter', { vol: 0.4, pitch: 1.4 });
    }
    if (id === 'thunder' && (m.kind === 'slam' || m.charged || crit)) {
      for (const o of near(e, 4.5, 3)) { Combat.lightning(e, o); o.hurt(Math.round(dmg * 0.6), Math.atan2(o.y - e.y, o.x - e.x), 3); FX.text(o.x, o.y, o.height + 6, Math.round(dmg * 0.6), '#c0a0ff'); }
      FX.flash('#c0a0ff', 0.12);
    }
    if (id === 'chain' && Math.random() < 0.35) {
      const o = near(e, 4, 1)[0];
      if (o) { Combat.lightning(e, o); o.hurt(Math.round(dmg * 0.7), Math.atan2(o.y - e.y, o.x - e.x), 2); FX.text(o.x, o.y, o.height + 6, Math.round(dmg * 0.7), '#c0a0ff'); }
    }
    if (id === 'starfall' && crit) {
      const tx = e.x, ty = e.y;
      for (let k = 0; k < 14; k++) FX.P('spark', tx + U.rand(-0.2, 0.2), ty + U.rand(-0.2, 0.2), 90 - k * 6, { vx: 0, vy: 0, vz: -260, g: 0, life: 0.3, col: U.pick(['#ffffff', '#ffe066', '#fff4c0']), glow: true });
      setTimeout(() => {
        FX.ring(tx, ty, 34, '#ffe066', 0.4, 3); FX.ring(tx, ty, 20, '#ffffff', 0.3, 2); FX.flash('#fff4c0', 0.18); FX.shake(4, 0.18);
        for (let k = 0; k < 16; k++) FX.star(tx + U.rand(-0.8, 0.8), ty + U.rand(-0.8, 0.8), U.rand(2, 18), '#ffe066', 0.6, 3);
        GameAudio.play('explosion', { pitch: 1.5, vol: 0.6 });
        for (const o of map.entities) if (o instanceof Enemy && !o.dead && Math.hypot(o.x - tx, o.y - ty) < 1.8 + o.r) { const d2 = Math.round(dmg * 1.2); o.hurt(d2, Math.atan2(o.y - ty, o.x - tx), 5); FX.text(o.x, o.y, o.height + 10, d2, '#ffe066', { scale: 1 }); }
      }, 220);
    }
  },
  onKill(id, e) {
    const P = Game.player, pd = Game.pd, S = Game.stats;
    if (id === 'explode') {
      FX.ring(e.x, e.y, 30, '#ff8a2a', 0.4, 3); FX.scorch(e.x, e.y, 1.2); FX.shake(3.5, 0.18);
      for (let k = 0; k < 24; k++) { const a = Math.random() * U.TAU; FX.P('ember', e.x, e.y, 8, { vx: Math.cos(a) * 5, vy: Math.sin(a) * 5, vz: U.rand(30, 90), g: 80, drag: 2, life: 0.7, col: U.pick(['#ffe066', '#ff8a2a', '#ff5a1a']), glow: true }); }
      GameAudio.play('explosion', { vol: 0.55 });
      setTimeout(() => { for (const o of Game.map.entities) if (o instanceof Enemy && !o.dead && Math.hypot(o.x - e.x, o.y - e.y) < 1.8 + o.r) { const d = Math.round(S.dmg * 0.9); o.hurt(d, Math.atan2(o.y - e.y, o.x - e.x), 6); o.burn = 3; o.burnDps = S.dmg * 0.2; FX.text(o.x, o.y, o.height + 6, d, '#ff8a2a'); } }, 60);
    }
    if (id === 'healkill') { const h = Math.round(S.maxHp * 0.06); pd.hp = Math.min(S.maxHp, pd.hp + h); FX.text(P.x, P.y, 30, '+' + h, '#5ee86a'); FX.ring(P.x, P.y, 14, '#ffe066', 0.3, 1); }
    if (id === 'soul') {
      pd.st = Math.min(S.maxSt, pd.st + 15); pd.hp = Math.min(S.maxHp, pd.hp + S.maxHp * 0.04);
      for (let k = 0; k < 6; k++) FX.P('spark', e.x + U.rand(-0.3, 0.3), e.y + U.rand(-0.3, 0.3), 12, { vx: (P.x - e.x) * 2.5, vy: (P.y - e.y) * 2.5, vz: 10, g: 0, life: 0.4, col: '#d04ad0', glow: true });
    }
    if (id === 'midas') Pickup.coins(e.x, e.y, U.randInt(3, 9) + Game.pd.level);
  },
  lightning(a, b) {
    const n = 8;
    for (let i = 0; i <= n; i++) {
      const t = i / n;
      FX.P('spark', U.lerp(a.x, b.x, t) + U.rand(-0.15, 0.15), U.lerp(a.y, b.y, t) + U.rand(-0.15, 0.15), 12 + U.rand(-4, 4), { vx: U.rand(-1, 1), vy: U.rand(-1, 1), vz: 0, g: 0, life: 0.2, col: U.pick(['#ffffff', '#c0a0ff', '#fff6a0']), glow: true });
    }
    GameAudio.play('hitMetal', { pitch: 2, vol: 0.4 });
  },
  hitProp(p, ang) {
    const map = Game.map;
    if (p.def.breakable) {
      map.removeProp(p);
      const cols = p.type === 'pot' ? ['#a84a2e', '#d06a40', '#5a5aa0'] : ['#8f5e34', '#6c4424', '#b07a46'];
      FX.burst(p.x, p.y, 6, 14, { col: cols, sp: 3, vz: 100, life: 0.8, g: 360, bounce: true });
      FX.dust(p.x, p.y, 4);
      GameAudio.play('break');
      Game.hitstop(0.03);
      const r = Math.random();
      if (r < 0.35) Pickup.coins(p.x, p.y, U.randInt(1, 6));
      else if (r < 0.45) Pickup.drop(p.x, p.y, Items.make(U.pick(['potion_red', 'apple', 'bread'])));
      else if (r < 0.48) Pickup.drop(p.x, p.y, Items.rollLoot(Game.pd.level, 0));
      return;
    }
    if (p.mine) {
      p.hits = (p.hits || 0) + 1;
      GameAudio.play('mine');
      FX.sparks(p.x, p.y, 10, ang + Math.PI, 8, ['#ffffff', '#ffe066'], 1.2, 6);
      FX.burst(p.x, p.y, 8, 5, { col: ['#675e82', '#8a82a6'], sp: 2, vz: 80 });
      Game.hitstop(0.04);
      if (p.hits >= 3) {
        const item = Items.make(p.mine, p.mine.startsWith('gem') ? 1 : U.randInt(1, 2));
        Pickup.drop(p.x, p.y, item);
        if (p.type.startsWith('crystal')) {
          if (Math.random() < 0.6) Pickup.drop(p.x, p.y, Items.make('crystal'));
          FX.burst(p.x, p.y, 10, 26, { col: [p.def.light ? p.def.light.color : '#6ad8ff', '#ffffff'], glow: true, sp: 3.5, vz: 110, life: 0.9 });
          FX.ring(p.x, p.y, 20, '#ffffff', 0.3, 2); GameAudio.play('shatter'); FX.shake(3, 0.15);
          map.removeProp(p);
          return;
        }
        p.origType = p.origType || p.type; p.origMine = p.origMine || p.mine;
        map.replaceProp(p, 'bigrock');
        p.mine = null; p.hits = undefined;
        p.regrow = 120;
        Game.mineRegrow(p);
      }
      return;
    }
    if (p.hits !== undefined && p.hp !== undefined) {
      p.hp -= 1;
      p.hits++;
      FX.sparks(p.x, p.y, 16, ang + Math.PI, 8, ['#ffe066', '#c42a2a'], 1.2, 6);
      FX.burst(p.x, p.y, 16, 6, { col: ['#7a5030', '#5a3a20', '#c42a2a'], sp: 2.5, vz: 90 });
      GameAudio.play('break', { pitch: 0.8 });
      Game.hitstop(0.05); FX.shake(2, 0.1);
      if (p.hp <= 0 && p.onBreak) p.onBreak(p);
    }
  },
};
