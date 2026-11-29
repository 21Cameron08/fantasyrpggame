// ============================================================================
// hollow.js — Chapter 5 systems: the Hollowing meter, the Hearthflame Lantern,
// the drained-color look of Greyfall, ember braziers (checkpoints), beacons,
// the opening of the Ashen Gate and the Grey Knight's throne room.
// ============================================================================
'use strict';

const Hollow = (() => {
  // ------------------------------------------------------------ grey sprites
  const greyCache = new WeakMap();
  function greyOf(src) {
    let g = greyCache.get(src);
    if (g) return g;
    const c = document.createElement('canvas'); c.width = src.width; c.height = src.height;
    const ctx = c.getContext('2d', { willReadFrequently: true });
    ctx.drawImage(src, 0, 0);
    const img = ctx.getImageData(0, 0, c.width, c.height), d = img.data;
    for (let k = 0; k < d.length; k += 4) {
      if (!d[k + 3]) continue;
      const l = d[k] * 0.3 + d[k + 1] * 0.59 + d[k + 2] * 0.11;
      d[k] = d[k] * 0.12 + l * 0.84; d[k + 1] = d[k + 1] * 0.12 + l * 0.86; d[k + 2] = d[k + 2] * 0.12 + l * 0.95;
    }
    ctx.putImageData(img, 0, 0);
    greyCache.set(src, c);
    return c;
  }

  let holes = [], safeNow = false, warnT = 0, dmgT = 0, mask = null;
  const isLight = (p) => p.type === 'beaconlit' || p.type === 'emberbrazier' || p.type === 'campfire';
  const lantern = () => Game.countItem('hearth_lantern') > 0;

  const H = {
    greyOf,
    // circles of warmth (safe) and color (incl. the lantern around the player)
    computeHoles() {
      const m = Game.map, P = Game.player, out = [];
      if (!m || !m.env.hollow) { holes = out; return out; }
      for (const p of m.props) {
        if (!isLight(p)) continue;
        let r = p.type === 'beaconlit' ? 7.5 : p.type === 'campfire' ? 3.2 : 3;
        if (p.litT !== undefined) r *= U.clamp((Game.t - p.litT) / (p.type === 'beaconlit' ? 1.6 : 0.6), 0, 1);
        out.push({ x: p.x, y: p.y, r, safe: true });
      }
      if (lantern()) { const k = (Game.pd.hollow || 0) / 100; out.push({ x: P.x, y: P.y, r: 2.5 - k * 1.5, lantern: true }); }
      holes = out;
      return out;
    },
    holes() { return holes; },
    inColor(x, y) { for (const h of holes) if (Math.hypot(h.x - x, h.y - y) < h.r * 0.72) return true; return false; },
    spriteFor(o, canvas) { return this.inColor(o.x, o.y) ? canvas : greyOf(canvas); },

    // desaturate everything drawn so far, except inside the holes (soft edged)
    greyPass(ctx, cam) {
      if (!mask || mask.width !== cam.w || mask.height !== cam.h) { mask = document.createElement('canvas'); mask.width = cam.w; mask.height = cam.h; }
      const g = mask.getContext('2d');
      g.globalCompositeOperation = 'source-over'; g.clearRect(0, 0, mask.width, mask.height);
      g.fillStyle = '#808080'; g.fillRect(0, 0, mask.width, mask.height);
      g.globalCompositeOperation = 'destination-out';
      const m = Game.map;
      for (const h of holes) {
        const R = h.r * 22.6; if (R < 2) continue;
        const X = isoX(h.x, h.y) - cam.x, Y = isoY(h.x, h.y, m.groundZ(h.x, h.y)) - cam.y;
        if (X < -R || X > mask.width + R || Y < -R || Y > mask.height + R) continue;
        g.save(); g.translate(X, Y); g.scale(1, 0.5);
        const gr = g.createRadialGradient(0, 0, R * 0.4, 0, 0, R);
        gr.addColorStop(0, 'rgba(0,0,0,1)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
        g.fillStyle = gr; g.beginPath(); g.arc(0, 0, R, 0, U.TAU); g.fill(); g.restore();
      }
      ctx.save(); ctx.globalCompositeOperation = 'saturation'; ctx.globalAlpha = 0.9; ctx.drawImage(mask, 0, 0); ctx.restore();
    },
    // when the meter runs high, the color drains out of you too
    drainPass(ctx, cam) {
      const v = Game.pd.hollow || 0;
      if (!Game.map.env.hollow || v < 55) return;
      ctx.save(); ctx.globalCompositeOperation = 'saturation'; ctx.globalAlpha = Math.min(0.85, (v - 55) / 45 * 0.85);
      ctx.fillStyle = '#808080'; ctx.fillRect(0, 0, cam.w, cam.h); ctx.restore();
    },
    lanternLight() {
      if (!Game.map.env.hollow || !lantern()) return null;
      const P = Game.player, k = (Game.pd.hollow || 0) / 100;
      return { x: P.x, y: P.y, z: P.gz + 12, r: 86 - k * 46, col: '#ffb860', a: 0.95, flicker: 0.1, glow: 0.25, glowR: 14 };
    },

    // ------------------------------------------------------------ meter
    add(n, hit) {
      const pd = Game.pd, m = Game.map;
      if (!m || !m.env.hollow) return;
      pd.hollow = U.clamp((pd.hollow || 0) + n, 0, 100);
      if (hit) { const P = Game.player; for (let k = 0; k < 8; k++) FX.smoke(P.x + U.rand(-0.3, 0.3), P.y + U.rand(-0.3, 0.3), 12, { col: '#8a8698', a: 0.5, size: 2, life: 0.8, vz: 8 }); FX.text(P.x, P.y, 34, 'DOUSED', '#c8c8e0', { scale: 1 }); }
    },
    update(dt) {
      const m = Game.map, pd = Game.pd, P = Game.player;
      H.computeHoles();
      if (!m.env.hollow) { if (pd.hollow) pd.hollow = Math.max(0, pd.hollow - dt * 40); return; }
      // beacons being kindled: wait for the ambush to be cleared
      for (const p of m.props) {
        if (!p.kindling) continue;
        p.ambush = p.ambush.filter((e) => !e.dead && !e.remove);
        if (Math.random() < dt * 12) FX.ember(p.x + U.rand(-0.3, 0.3), p.y + U.rand(-0.3, 0.3), 60, {});
        if (!p.ambush.length) {
          if (p.wave < p.waves.length - 1) { p.wave++; H.spawnAmbush(p); UI.toast('More shadows gather around the beacon!', '#c8c8e0'); }
          else H.lightBeacon(p);
        }
      }
      if (P.state === 'dead' || Game.cutscene || Game.trans) return;
      safeNow = holes.some((h) => h.safe && Math.hypot(h.x - P.x, h.y - P.y) < h.r * 0.8);
      const rate = (Game.flag('lantern2') ? 1.8 : 3) * (lantern() ? 1 : 3);
      pd.hollow = U.clamp((pd.hollow || 0) + (safeNow ? -32 : rate) * dt, 0, 100);
      warnT -= dt;
      if (pd.hollow >= 100) {
        dmgT -= dt;
        if (dmgT <= 0) {
          dmgT = 1;
          const d = Math.max(1, Math.round(Game.stats.maxHp * 0.03));
          pd.hp -= d; P.flash = 0.15;
          FX.text(P.x, P.y, 26, '-' + d, '#a8a0c8', { scale: 1 });
          for (let k = 0; k < 10; k++) FX.smoke(P.x + U.rand(-0.4, 0.4), P.y + U.rand(-0.4, 0.4), U.rand(4, 20), { col: '#5a5866', a: 0.55, size: 2.5, life: 1, vz: 10 });
          GameAudio.play('playerHurt', { vol: 0.4, pitch: 0.7 });
          if (pd.hp <= 0) { pd.hp = 0; P.die(); }
        }
        if (warnT <= 0) { warnT = 10; Game.toast('The Hollowing gnaws at you! Find firelight!', '#c8c8e0'); }
      } else if (pd.hollow > 70 && warnT <= 0) { warnT = 12; Game.toast('The cold creeps in… find a brazier or a beacon.', '#c8c8e0'); }
    },
    drawHUD(ctx, cam) {
      const m = Game.map; if (!m || !m.env.hollow) return;
      const v = Game.pd.hollow || 0, k = v / 100;
      // bottom-left corner, clear of toasts, the skill bar and the boss bar
      const bw = 90, bx = 10, by = cam.h - 14;
      ctx.fillStyle = '#170e22'; ctx.fillRect(bx - 1, by - 1, bw + 2, 6);
      ctx.fillStyle = '#2a2436'; ctx.fillRect(bx, by, bw, 4);
      const pulse = v >= 100 && Math.sin(Game.t * 10) > 0;
      ctx.fillStyle = pulse ? '#ffffff' : k > 0.75 ? '#d8d4e8' : k > 0.4 ? '#9a94b4' : '#6a6488';
      ctx.fillRect(bx, by, Math.round(bw * k), 4);
      ctx.fillStyle = 'rgba(255,255,255,0.3)'; ctx.fillRect(bx, by, Math.round(bw * k), 1);
      Px.text(ctx, 'HOLLOWING', bx, by - 9, '#c8c4dc', { outline: '#170e22' });
      if (safeNow) Px.text(ctx, '+ WARMTH', bx + 44, by - 9, '#ffd34a', { outline: '#170e22' });
      else if (k > 0.75) Px.text(ctx, 'FIND LIGHT!', bx + 44, by - 9, Math.sin(Game.t * 6) > 0 ? '#ffffff' : '#a8a0c8', { outline: '#170e22' });
    },

    // ------------------------------------------------------------ interaction
    canInteract(p) {
      if (p.type === 'emberbrazier' || p.type === 'beaconlit') return false;
      if (p.type === 'beacon' && p.kindling) return false;
      if (p.id === 'ashgate') return Quests.at('mq5', 0) && p.type === 'ashgate';
      return true;
    },
    interact(p) {
      if (p.type === 'deadbrazier') { H.kindleBrazier(p); return true; }
      if (p.type === 'beacon') { H.kindleBeacon(p); return true; }
      if (p.id === 'ashgate') { H.openAshenGate(p); return true; }
      return false;
    },
    needLantern() { Game.toast('It needs a living flame. You have nothing to light it with.', '#ff8a8a'); GameAudio.play('denied'); },
    kindleBrazier(p) {
      if (!lantern()) { H.needLantern(); return; }
      const m = Game.map, pd = Game.pd;
      m.replaceProp(p, 'emberbrazier'); p.litT = Game.t;
      FX.burst(p.x, p.y, 22, 26, { col: ['#ffe066', '#ff8a2a', '#ffffff'], glow: true, sp: 2.5, vz: 90 });
      FX.ring(p.x, p.y, 20, '#ffb04a', 0.5, 2); FX.flash('#ffb04a', 0.12);
      GameAudio.play('fireball', { pitch: 0.8 }); GameAudio.play('heal', { vol: 0.5 });
      pd.hollow = Math.max(0, (pd.hollow || 0) - 30);
      if (p.id && p.id.startsWith('eb_')) {
        pd.world.opened[m.id + ':' + p.id] = true;
        pd.checkpoint = { map: m.id, x: p.x + 0.9, y: p.y + 0.9 };
        Quests.emit('interact', 'brazier');
        Game.toast('The embers will remember you here. (Checkpoint)', '#ffd34a');
        Game.save();
      }
    },
    kindleBeacon(p) {
      if (p.kindling) return;
      if (!lantern()) { H.needLantern(); return; }
      p.kindling = true; p.wave = 0; p.ambush = [];
      GameAudio.play('charge', { pitch: 0.7 }); GameAudio.play('bossRoar', { pitch: 1.5, vol: 0.4 });
      FX.flash('#ffb04a', 0.15); FX.ring(p.x, p.y, 30, '#ffb04a', 0.5, 2);
      UI.banner('KINDLING THE BEACON', 'The Hollow rises to smother the flame!', '#ffb04a');
      H.spawnAmbush(p);
    },
    spawnAmbush(p) {
      const m = Game.map, wave = p.waves[p.wave];
      const n = wave.reduce((a, w) => a + w[1], 0);
      let k = 0;
      for (const [type, c] of wave) for (let i = 0; i < c; i++, k++) {
        const a = (k / n) * U.TAU + Math.random() * 0.5;
        const [x, y] = m.findEmpty(p.x + Math.cos(a) * 4.5, p.y + Math.sin(a) * 4.5, 1.5);
        const e = new Enemy(type, x, y, p.lvl || 8);
        e.state = 'chase'; e.alert = 0.8; e.home = { x: p.x, y: p.y };
        m.entities.push(e); p.ambush.push(e);
        for (let s = 0; s < 8; s++) FX.smoke(x + U.rand(-0.4, 0.4), y + U.rand(-0.4, 0.4), 6, { col: '#3a3844', a: 0.7, size: 3, life: 1.1 });
        FX.ring(x, y, 14, '#8a8698', 0.4, 2);
      }
      GameAudio.play('teleport', { pitch: 0.6, vol: 0.6 });
    },
    lightBeacon(p) {
      const m = Game.map, pd = Game.pd;
      m.replaceProp(p, 'beaconlit'); p.kindling = false; p.litT = Game.t;
      pd.world.opened[m.id + ':' + p.id] = true;
      FX.flash('#ffe066', 0.5); FX.shake(6, 0.5);
      for (let k = 0; k < 4; k++) setTimeout(() => FX.ring(p.x, p.y, 40 + k * 40, ['#ffffff', '#ffe066', '#ff9a3a', '#ff5a1a'][k], 0.9, 3), k * 140);
      for (let k = 0; k < 90; k++) { const a = Math.random() * U.TAU; FX.P('ember', p.x, p.y, U.rand(40, 66), { vz: U.rand(40, 160), vx: Math.cos(a) * U.rand(0, 3), vy: Math.sin(a) * U.rand(0, 3), g: 20, drag: 0.8, life: U.rand(1, 2.4), col: U.pick(['#ffe066', '#ffffff', '#ff8a2a']), glow: true, size: Math.random() < 0.3 ? 2 : 1 }); }
      GameAudio.play('bell'); GameAudio.play('levelUp', { pitch: 0.8 });
      const n = H.beaconsLit();
      UI.banner('BEACON RELIT', `${n} of 3 · color returns to Greyfall`, '#ffd34a', true);
      pd.checkpoint = { map: m.id, x: p.x + 1.3, y: p.y + 1.3 };
      pd.hollow = 0;
      Quests.emit('interact', 'beacon');
      if (n >= 3 && !Game.flag('keep_open')) setTimeout(() => H.openKeep(), 2600);
      Game.save();
    },
    beaconsLit() { return Object.keys(Game.pd.world.opened).filter((k) => k.startsWith('greyfall:beacon_')).length; },
    openKeep() {
      Game.setFlag('keep_open');
      const m = Game.map;
      if (m && m.id === 'greyfall') {
        const g = m.props.find((p) => p.id === 'keepgate');
        if (g) { H.applyKeepOpen(m, g); for (let k = 0; k < 20; k++) FX.smoke(g.x + U.rand(-2, 2), g.y + 1.5, 10, { col: '#8a8698', a: 0.6, size: 4, life: 1.6 }); FX.ring(g.x, g.y + 1.5, 60, '#b8c8ff', 0.7, 3); }
      }
      FX.shake(5, 0.6); GameAudio.play('shatter'); GameAudio.play('bossRoar', { pitch: 0.5, vol: 0.5 });
      UI.banner('THE SEAL OF CINDERHOLD BREAKS', 'The keep to the north stands open', '#b8c8ff', true);
      Game.save();
    },
    applyKeepOpen(m, g) {
      if (g.type !== 'keepgateopen') m.replaceProp(g, 'keepgateopen');
      if (!m.exits.some((e) => e.to === 'cinderhold')) m.exits.push({ x0: g.x - 1.6, y0: g.y + 1.45, x1: g.x + 1.6, y1: g.y + 2.3, to: 'cinderhold', spawn: 'entrance', label: 'Cinderhold Keep', door: true });
    },
    applyGateOpen(m, g) {
      if (g.type !== 'ashgateopen') m.replaceProp(g, 'ashgateopen');
      if (!m.exits.some((e) => e.to === 'greyfall')) m.exits.push({ x0: g.x - 1.6, y0: g.y + 1.4, x1: g.x + 1.6, y1: g.y + 2.2, to: 'greyfall', spawn: 'from_gate', label: 'Greyfall', door: true });
    },
    openAshenGate(p) {
      if (!Quests.at('mq5', 0)) return;
      if (!lantern()) { H.needLantern(); return; }
      const P = Game.player;
      Game.cutscene = true;
      GameAudio.play('charge', { pitch: 0.5 }); FX.flash('#ffb04a', 0.3);
      for (let k = 0; k < 40; k++) { const t = k / 40; FX.P('ember', U.lerp(P.x, p.x, t), U.lerp(P.y, p.y + 1.5, t), 14 + Math.sin(t * Math.PI) * 30, { vz: 10, g: 0, life: 0.8 + t, col: U.pick(['#ffe066', '#ff9a3a']), glow: true, size: 2 }); }
      setTimeout(() => {
        // the doors swing outward: step the player back out of the doorway first
        if (P.y < p.y + 3) { P.y = p.y + 3.2; P.kx = 0; P.ky = 2; }
        H.applyGateOpen(Game.map, p);
        Game.setFlag('gate_open');
        FX.shake(9, 1); FX.flash('#ffffff', 0.6); GameAudio.play('shatter'); GameAudio.play('slam'); GameAudio.play('bossRoar', { pitch: 0.45, vol: 0.6 });
        for (let k = 0; k < 30; k++) FX.smoke(p.x + U.rand(-1.5, 1.5), p.y + 1.6 + U.rand(-0.3, 0.3), U.rand(4, 30), { col: '#8a8698', a: 0.6, size: 4, life: 2 });
        UI.banner('THE ASHEN GATE OPENS', 'Greyfall lies beyond', '#d8d4e8', true);
        Quests.emit('interact', 'ashgate_open');
        Game.save();
      }, 1100);
      setTimeout(() => { Game.cutscene = false; }, 2200);
    },

    // ------------------------------------------------------------ world state / maps
    applyWorldState(m) {
      const opened = Game.pd.world.opened;
      for (const p of m.props) {
        if (p.id === 'ashgate' && Game.flag('gate_open')) H.applyGateOpen(m, p);
        if (p.id === 'keepgate' && Game.flag('keep_open')) H.applyKeepOpen(m, p);
        if (p.type === 'beacon' && opened[m.id + ':' + p.id]) m.replaceProp(p, 'beaconlit');
        if (p.type === 'deadbrazier' && p.id && p.id.startsWith('eb_') && opened[m.id + ':' + p.id]) m.replaceProp(p, 'emberbrazier');
      }
    },
    onLoad(m) {
      for (const p of m.props) if (p.kindling) { p.kindling = false; p.ambush = []; }
      if (m.id === 'greyfall' && !Game.pd.checkpoint) { const sp = m.spawns.from_gate; Game.pd.checkpoint = { map: 'greyfall', x: sp.x, y: sp.y }; }
      // the throne braziers burn again whenever you enter the keep
      if (m.id === 'cinderhold') for (const p of m.props) if (p.id && p.id.startsWith('throne_') && p.type === 'deadbrazier') m.replaceProp(p, 'emberbrazier');
    },
    respawnPoint() {
      const cp = Game.pd.checkpoint;
      return Game.map && Game.map.env.hollow && cp && MAPS[cp.map] ? cp : null;
    },

    // ------------------------------------------------------------ the Grey Knight
    litThrone() { return Game.map.props.filter((p) => p.id && p.id.startsWith('throne_') && p.type === 'emberbrazier').length; },
    douseThrone() {
      const m = Game.map;
      for (const p of m.props) {
        if (!(p.id && p.id.startsWith('throne_')) || p.type !== 'emberbrazier') continue;
        m.replaceProp(p, 'deadbrazier');
        for (let k = 0; k < 10; k++) FX.smoke(p.x, p.y, 22, { col: '#4a4856', a: 0.6, size: 2.5, life: 1.2, vz: 14 });
      }
      UI.toast('The braziers gutter out! Relight them (E) before the cold takes you.', '#c8c8e0');
    },
    knightTrigger() {
      if (Game.flag('morrow_dead') || Game.boss) return;
      const m = Game.map;
      const b = new Enemy('greyknight', 16.5, 4.6, 9);
      Game.boss = b; m.entities.push(b);
      b.state = 'chase'; b.cd = 2.4; b.face = Math.PI / 2; b.lastTide = b.t - 4;
      GameAudio.setMusic('boss'); GameAudio.play('bossRoar', { pitch: 0.6 });
      FX.shake(7, 0.8); FX.flash('#c8c8e0', 0.3);
      for (let k = 0; k < 16; k++) FX.smoke(16.5 + U.rand(-1, 1), 4.6 + U.rand(-1, 1), 10, { col: '#4a4856', a: 0.7, size: 4, life: 1.4 });
      UI.bossIntro('Sir Morrow', 'The Grey Knight of Cinderhold');
      UI.bossBar(b);
      setTimeout(() => FX.text(b.x, b.y, 80, '"ANOTHER THIEF OF FLAME..."', '#d8d8f0', { scale: 1, life: 2, vz: 10 }), 900);
    },
    onKnightDefeated(b) {
      Game.setFlag('morrow_dead');
      Game.slowT = 2.4;
      FX.flash('#ffffff', 0.7); FX.shake(9, 0.9);
      GameAudio.play('explosion'); GameAudio.play('shatter'); GameAudio.setMusic(Game.map.env.music); GameAudio.setCombat(false);
      UI.bossBar(null); Game.boss = null;
      for (const e of Game.map.entities) if (e instanceof Enemy && e.minion && !e.dead) e.hurt(9999, 0, 0);
      for (const p of Game.map.props) if (p.id && p.id.startsWith('throne_') && p.type === 'deadbrazier') { Game.map.replaceProp(p, 'emberbrazier'); p.litT = Game.t; }
      Game.pd.hollow = 0;
      setTimeout(() => {
        UI.banner('VICTORY', 'The Grey Knight kneels', '#ffd34a', true);
        Pickup.drop(b.x, b.y, Items.makeUnique('morrows_oath'));
        Pickup.drop(b.x, b.y, Items.rollUnique(Game.pd.level + 1) || Items.rollLoot(Game.pd.level + 1, 2));
        Pickup.drop(b.x, b.y, Items.make('potion_big_red'));
        Pickup.drop(b.x, b.y, Items.make('gem_blue'));
      }, 900);
      setTimeout(() => UI.dialogueRaw('morrow', [
        { t: "...Enough. My arm is tired. It has been tired for two hundred years." },
        { t: "You carry it. The Hearthflame. I would know its warmth anywhere. It was ours once, the heart of Cinderhold." },
        { t: "Your founders were its stewards. When the great frost came, they took the flame and ran south, and sealed the gate behind them. The cold took everyone they left." },
        { t: "My king, Aldric, did not die. He waited in the dark until the waiting hollowed him out. Now he is the Hollow King, and he wants his fire back." },
        { t: "There is a second flame. Its twin still burns in the Crystal Peaks. He will go there first. Get there before him." },
        { t: "...Warm. I had forgotten what warm feels like. Thank you, thief." },
      ]), 2800);
    },
  };
  return H;
})();
