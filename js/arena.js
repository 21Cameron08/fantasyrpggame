// ============================================================================
// arena.js — the Goblin Coliseum: cups, rounds, champions, the crowd, prizes
// ============================================================================
'use strict';

// A cheering member of the crowd, standing (or sitting) on the stands.
class Spectator extends Entity {
  constructor(x, y, look, o = {}) {
    super(x, y);
    this.look = look; this.solid = false; this.r = 0.2; this.height = 20;
    this.seated = !!o.seated; this.cheer = 0; this.ang = o.ang || 0;
    this.hLevel = o.h || 0; this.gz = this.hLevel * LV;
    this.face = Math.atan2(Arena.C.y - y, Arena.C.x - x);
  }
  get kind() { return 'spectator'; }
  update(dt) {
    this.t += dt;
    const ex = Arena.excite;
    if (this.z > 0 || this.vz) { this.vz -= 420 * dt; this.z += this.vz * dt; if (this.z <= 0) { this.z = 0; this.vz = 0; } }
    if (this.cheer > 0) this.cheer -= dt;
    if (this.z === 0 && Math.random() < dt * (0.03 + ex * ex * 2.2)) { this.vz = 30 + ex * 70; this.z = 0.01; this.cheer = 0.5 + Math.random() * 0.8; }
    else if (this.cheer <= 0 && Math.random() < dt * ex * 0.6) this.cheer = 0.6 + Math.random();
    if (Arena.wave) {
      const ph = ((Arena.waveT * 3.2 - this.ang / U.TAU * 4) % 4 + 4) % 4;
      if (ph < 0.12 && this.z === 0) { this.vz = 75; this.z = 0.01; this.cheer = 0.6; }
    }
  }
  draw(ctx, X, Y) {
    const { view, flip } = viewOf(this.face);
    const anim = this.cheer > 0 ? 'cheer' : this.seated ? 'sit' : 'idle';
    Sprites.blit(ctx, Sprites.humanoid(this.look, view, anim, Math.floor(this.t * 2 + this.id) % 2), X, Y - this.z, flip);
  }
  shadowSize() { return [5, 2]; }
}

const Arena = (() => {
  // arena geometry, shared with MAPS.coliseum
  const C = { x: 16, y: 13 }, R = 6.5;
  const SPAWNS = [];
  for (let k = 0; k < 6; k++) { const a = -Math.PI / 2 + (k - 2.5) * 0.62; SPAWNS.push({ x: C.x + Math.cos(a) * 4.7, y: C.y + Math.sin(a) * 4.7 }); }
  SPAWNS.push({ x: C.x - 4.2, y: C.y + 1.5 }, { x: C.x + 4.2, y: C.y + 1.5 });
  const CHAMP_SPOT = { x: C.x - 2.2, y: C.y - 3.2 };

  const W = (...groups) => groups; // a wave: [[type, count], ...]
  const CUPS = {
    bronze: {
      name: 'Bronze Cup', lvl: 3, fee: 25, col: '#e0a060', flag: 'arena_bronze', odds: 2,
      prize: { gold: 150, tokens: 5, loot: 2, luck: 1, first: ['potion_gold'] },
      rounds: [
        { name: 'Slime Time', waves: [W(['slime', 3]), W(['slime', 2], ['slime_blue', 2])] },
        { name: 'The Wolf Pack', waves: [W(['wolf', 3]), W(['wolf', 2])] },
        { name: 'Rotfang Rabble', waves: [W(['grunt', 2], ['archer', 1]), W(['grunt', 2], ['shroom', 2])] },
        { name: 'Brugg the Boulder', champ: true, waves: [W(['champ_brugg', 1])] },
      ],
    },
    silver: {
      name: 'Silver Cup', lvl: 5, fee: 60, col: '#d8e4f4', flag: 'arena_silver', req: 'arena_bronze', odds: 2.5,
      prize: { gold: 320, tokens: 8, loot: 2, luck: 1.5, first: ['arena_elixir'] },
      rounds: [
        { name: 'Stingers', waves: [W(['scorpion', 3]), W(['scorpion', 2], ['buzzard', 2])] },
        { name: 'Bone Dance', waves: [W(['skeleton', 3], ['skeleton_archer', 1]), W(['wisp', 2], ['skeleton', 2])] },
        { name: 'Claim Jumpers', waves: [W(['bandit', 3], ['bandit_xbow', 1]), W(['brute', 1], ['bandit', 2])] },
        { name: 'Sabine the Swift', champ: true, waves: [W(['champ_sabine', 1])] },
      ],
    },
    gold: {
      name: 'Gold Cup', lvl: 7, fee: 120, col: '#ffd34a', flag: 'arena_gold', req: 'arena_silver', odds: 3,
      prize: { gold: 650, tokens: 12, loot: 3, luck: 2, first: ['arena_elixir', 'gem_red'] },
      rounds: [
        { name: 'Fire & Brimstone', waves: [W(['scorch_beetle', 2], ['imp', 2]), W(['lava_worm', 1], ['imp', 2])] },
        { name: 'The Hollow Guard', waves: [W(['hollow_knight', 2]), W(['hollow_knight', 1], ['ash_wraith', 2])] },
        { name: 'Rock Bottom', waves: [W(['cinder_golem', 1], ['scorpion', 2]), W(['wolf_dire', 3])] },
        { name: 'Ironjaw', champ: true, waves: [W(['champ_ironjaw', 1])] },
      ],
    },
    grand: {
      name: 'Grand Melee', lvl: 9, fee: 250, col: '#ff7a5a', flag: 'arena_grand', req: 'arena_gold', odds: 3,
      prize: { gold: 1200, tokens: 20, loot: 3, luck: 3, first: ['arena_elixir', 'arena_elixir', '@unique'] },
      rounds: [
        { name: 'Beasts of the Wild', waves: [W(['wolf_dire', 3], ['buzzard', 2]), W(['slime_king', 1], ['slime', 3])] },
        { name: 'Steel & Shadow', waves: [W(['hollow_knight', 2], ['bandit_xbow', 2]), W(['ash_wraith', 3])] },
        { name: 'Titans', waves: [W(['cinder_golem', 2]), W(['cinder_golem', 1], ['brute', 2])] },
        { name: 'The Old Champions', champ: true, waves: [W(['champ_brugg', 1], ['champ_sabine', 1])] },
        { name: 'Gorgrath the Undefeated', champ: true, final: true, waves: [W(['champ_gorgrath', 1])] },
      ],
    },
  };
  const ORDER = ['bronze', 'silver', 'gold', 'grand'];

  let S = null;           // current run
  let ambT = 0, lastAmb = -1, chantT = 0, dodgeT = 0, comboT = 0;
  const A = {
    C, R, CUPS, active: false, excite: 0.1, hype: 0, combo: 0, wave: false, waveT: 0,

    // ------------------------------------------------------------ menus
    cupList() {
      const pd = Game.pd, out = [];
      for (const id of ORDER) {
        const c = CUPS[id];
        if (c.req && !Game.flag(c.req)) continue;
        const won = Game.flag(c.flag);
        out.push({ id, label: `${c.name}${won ? ' ★' : ''} · Lv ${c.lvl} · fee ${c.fee} gold` });
      }
      return out;
    },
    tryEnter(id) {
      const c = CUPS[id], pd = Game.pd;
      if (A.active) return;
      if (c.req && !Game.flag(c.req)) { Game.toast('Win the previous cup first!', '#ff8a8a'); return; }
      if (pd.gold < c.fee) { Game.toast(`The entry fee is ${c.fee} gold`, '#ff8a8a'); GameAudio.play('denied'); return; }
      if (pd.level < c.lvl - 1) Game.toast(`Careful: the ${c.name} is meant for Lv ${c.lvl}+`, '#ffb04a');
      setTimeout(() => A.begin(id), 120);
    },
    placeBet(n) {
      const pd = Game.pd;
      if (pd.arenaBet) return;
      if (pd.gold < n) { Game.toast('Not enough gold to bet', '#ff8a8a'); GameAudio.play('denied'); return; }
      pd.gold -= n; pd.arenaBet = n;
      GameAudio.play('coin'); Game.toast(`Bet placed: ${n} gold on yourself`, '#ffd34a');
      UI.refresh();
    },

    // ------------------------------------------------------------ run
    begin(id) {
      const c = CUPS[id], pd = Game.pd, P = Game.player;
      if (A.active || Game.map.id !== 'coliseum' || pd.gold < c.fee) return;
      UI.closeAll();
      pd.gold -= c.fee;
      const first = !Game.flag(c.flag);
      S = { id, cup: c, first, lvl: first ? c.lvl : Math.max(c.lvl, pd.level - 1), round: -1, wave: 0, phase: 'intro', t: 0, waiting: 0 };
      A.active = true; A.hype = 20; A.combo = 0; A.wave = false;
      P.x = C.x; P.y = C.y + 3.6; P.face = -Math.PI * 0.75; P.kx = P.ky = 0; P.hLevel = 0; P.gz = 0;
      pd.hp = Game.stats.maxHp; pd.st = Game.stats.maxSt;
      Game.snapCamera();
      A.closeGate();
      FX.flash('#ffffff', 0.4);
      GameAudio.setMusic('boss'); GameAudio.play('fanfare'); GameAudio.play('cheer', { long: true });
      A.excite = 1;
      UI.banner(c.name.toUpperCase(), first ? 'Gizmo: "A NEW CHALLENGER ENTERS THE SAND!"' : 'Gizmo: "LOOK WHO\'S BACK FOR MORE!"', c.col, true);
      UI.refresh();
    },
    startRound(k) {
      S.round = k; S.wave = 0; S.phase = 'roundIntro'; S.t = 0;
      const r = S.cup.rounds[k];
      GameAudio.play('gong', { pitch: r.champ ? 0.8 : 1 });
      if (r.champ) {
        UI.banner(r.final ? 'FINAL ROUND' : 'CHAMPION ROUND', r.name, '#ff7a5a', true);
        A.excite = 1; GameAudio.play('cheer', { long: true });
      } else UI.banner(`ROUND ${k + 1} / ${S.cup.rounds.length}`, r.name, S.cup.col);
    },
    spawnWave() {
      const r = S.cup.rounds[S.round], wave = r.waves[S.wave], m = Game.map;
      let si = Math.floor(Math.random() * SPAWNS.length);
      for (const [type, n] of wave) {
        for (let i = 0; i < n; i++) {
          const champ = !!ENEMIES[type].champion;
          const sp = champ ? (wave.length > 1 ? SPAWNS[(si++ * 3) % SPAWNS.length] : CHAMP_SPOT) : SPAWNS[si++ % SPAWNS.length];
          const x = sp.x + U.rand(-0.3, 0.3), y = sp.y + U.rand(-0.3, 0.3);
          const e = new Enemy(type, x, y, S.lvl);
          e.arena = true; e.state = 'chase'; e.cd = U.rand(0.8, 1.6); e.home = { x: C.x, y: C.y };
          e.face = Math.atan2(Game.player.y - y, Game.player.x - x);
          m.entities.push(e);
          FX.dust(x, y, 10, '#c4a070'); FX.ring(x, y, 18, champ ? '#ffd34a' : '#ffb04a', 0.4, 2);
          FX.burst(x, y, 4, 14, { col: ['#c4a070', '#8a6a44', '#5a3a24'], sp: 2.5, vz: 90 });
          if (champ) {
            FX.flash('#ffd34a', 0.25); FX.shake(6, 0.4);
            for (let k = 0; k < 16; k++) FX.smoke(x + U.rand(-0.6, 0.6), y + U.rand(-0.6, 0.6), 6, { col: '#8a6a44', a: 0.6, size: 3.5, life: 1.2 });
            GameAudio.play('bossRoar', { pitch: type === 'champ_sabine' ? 1.6 : type === 'champ_gorgrath' ? 0.8 : 1.1, vol: 0.6 });
            if (wave.length === 1) { UI.bossIntro(e.name, e.T.title); UI.bossBar(e); } else if (!S.barSet) { S.barSet = true; UI.bossBar(e); }
          }
        }
      }
      GameAudio.play('slam', { vol: 0.5, pitch: 1.3 });
      S.waiting = 0;
    },
    aliveFoes() { return Game.map.entities.filter((e) => e instanceof Enemy && e.arena && !e.dead); },

    update(dt) {
      A.excite = Math.max(A.active ? 0.15 : 0.06, A.excite - dt * 0.22);
      dodgeT -= dt; comboT -= dt; if (comboT <= 0) A.combo = 0;
      if (A.wave) A.waveT += dt;
      // crowd audio follows the excitement
      ambT -= dt;
      if (ambT <= 0) { ambT = 0.3; const v = Math.round((0.35 + A.excite * 0.65) * 10) / 10; if (v !== lastAmb) { lastAmb = v; GameAudio.setAmbience({ crowd: v, cave: 0.25, fire: 0.3 }); } }
      // chants from the stands
      chantT -= dt;
      if (chantT <= 0) {
        chantT = U.rand(0.4, 1.6) / (0.3 + A.excite);
        const fans = Game.map.entities.filter((e) => e instanceof Spectator);
        if (fans.length) {
          const f = U.pick(fans);
          const lines = !A.active ? ['...', 'zzz', 'Who\'s next?', 'Fight! Fight!', 'Grog!'] : S && S.phase === 'defeat' ? ['BOOO', 'Aww...', 'Get up!'] : A.excite > 0.6 ? ['WOOO!', 'YEAH!', 'AGAIN!', 'OOOH!', 'GO GO GO!', 'SMASH!'] : ['Go!', 'Hit it!', 'Behind you!', 'Come on!'];
          FX.P('text', f.x, f.y, f.gz + 26, { vz: 14, g: 0, life: 1.3, str: U.pick(lines), col: A.excite > 0.6 ? '#ffe066' : '#ffffff', scale: 1, outline: '#170e22', vx: 0, vy: 0, drag: 0 });
        }
      }
      if (!A.active || !S) return;
      const P = Game.player, pd = Game.pd;
      S.t += dt;
      // keep everything inside the ring (flyers and big knockbacks)
      for (const e of Game.map.entities) {
        if (!(e instanceof Enemy) || !e.arena || e.dead) continue;
        const dx = e.x - C.x, dy = e.y - C.y, d = Math.hypot(dx, dy), max = R - 0.45;
        if (d > max) { e.x = C.x + dx / d * max; e.y = C.y + dy / d * max; }
      }
      switch (S.phase) {
        case 'intro':
          if (S.t > 2.6) A.startRound(0);
          break;
        case 'roundIntro':
          if (S.t > 0.9 && !S.c3) { S.c3 = true; FX.text(P.x, P.y, 46, '3', '#ffffff', { scale: 2, life: 0.5 }); GameAudio.play('blip'); }
          if (S.t > 1.35 && !S.c2) { S.c2 = true; FX.text(P.x, P.y, 46, '2', '#ffffff', { scale: 2, life: 0.5 }); GameAudio.play('blip'); }
          if (S.t > 1.8 && !S.c1) { S.c1 = true; FX.text(P.x, P.y, 46, '1', '#ffffff', { scale: 2, life: 0.5 }); GameAudio.play('blip'); }
          if (S.t > 2.25) {
            S.c1 = S.c2 = S.c3 = false;
            FX.text(P.x, P.y, 46, 'FIGHT!', '#ffd34a', { scale: 2, life: 0.9 }); GameAudio.play('bell', { pitch: 1.4 });
            A.excite = Math.max(A.excite, 0.7);
            A.spawnWave(); S.phase = 'fight'; S.t = 0;
          }
          break;
        case 'fight': {
          if (A.aliveFoes().length) break;
          S.waiting += dt;
          if (S.waiting < 0.9) break;
          const r = S.cup.rounds[S.round];
          if (S.wave < r.waves.length - 1) { S.wave++; A.spawnWave(); FX.text(P.x, P.y, 40, 'NEXT WAVE!', '#ffb04a', { scale: 1 }); break; }
          if (S.round >= S.cup.rounds.length - 1) { A.victory(); break; }
          // between rounds: the healers patch you up, the crowd may toss a gift
          S.phase = 'between'; S.t = 0; S.barSet = false;
          UI.bossBar(null);
          const h = Math.round(Game.stats.maxHp * 0.25);
          pd.hp = Math.min(Game.stats.maxHp, pd.hp + h); pd.st = Game.stats.maxSt;
          FX.text(P.x, P.y, 30, '+' + h, '#5ee86a', { scale: 1 });
          for (let k = 0; k < 12; k++) FX.star(P.x + U.rand(-0.5, 0.5), P.y + U.rand(-0.5, 0.5), U.rand(4, 26), '#5ee86a', 0.6, 2);
          UI.banner('ROUND CLEARED', 'The healers patch you up', '#5ee86a');
          GameAudio.play('cheer'); A.excite = Math.max(A.excite, 0.8);
          if (Math.random() < 0.35 + A.hype / 300) setTimeout(() => { if (!A.active) return; const p = Pickup.drop(P.x + U.rand(-1, 1), P.y + U.rand(-1, 1), Items.make(U.pick(['potion_red', 'potion_red', 'potion_blue', 'grog', 'meat']))); p.vz = 160; Game.toast('A fan tosses you a gift!', '#ffd0f0'); }, 900);
          break;
        }
        case 'between':
          if (S.t > 3.6) A.startRound(S.round + 1);
          break;
        case 'victory':
          if (S.t < 5.5 && Math.random() < dt * 5) A.firework();
          if (S.t < 6 && Math.random() < dt * 30) FX.P('leaf', C.x + U.rand(-8, 8), C.y + U.rand(-8, 8), U.rand(70, 110), { vx: U.rand(-0.3, 0.3), vy: U.rand(-0.3, 0.3), vz: -U.rand(10, 18), g: 0, life: U.rand(3, 5), col: U.pick(['#ff5a5a', '#ffd34a', '#5ad0ff', '#7ae04a', '#ff8ae0', '#ffffff']), ph: Math.random() * 6, drag: 0, glow: true });
          A.excite = Math.max(A.excite, 0.85);
          if (S.t > 1.6 && !S.opened) { S.opened = true; A.openGate(); }
          if (S.t > 7) { A.wave = false; A.active = false; S = null; GameAudio.setMusic(Game.map.env.music); }
          break;
        case 'defeat':
          if (S.t > 2.8) A.reviveAfterDefeat();
          break;
      }
    },
    firework() {
      const x = C.x + U.rand(-5, 5), y = C.y + U.rand(-5, 5), z = U.rand(70, 120);
      const col = U.pick([['#ff5a5a', '#ffd0a0'], ['#ffd34a', '#ffffff'], ['#5ad0ff', '#e0f8ff'], ['#7ae04a', '#e8ffb0'], ['#ff8ae0', '#ffe0f8']]);
      FX.burst(x, y, z, 34, { col, glow: true, sp: 4.5, spMin: 2, vz: 70, vzMin: -40, g: 60, drag: 1.2, life: 1.3, lifeMin: 0.7 });
      FX.P('flash', x, y, z, { size: 10, life: 0.25, col: col[1], glow: true });
      GameAudio.play('explosion', { vol: 0.25, pitch: U.rand(1.4, 2) });
    },

    // ------------------------------------------------------------ outcomes
    victory() {
      const c = S.cup, pd = Game.pd, P = Game.player, first = S.first;
      S.phase = 'victory'; S.t = 0; A.wave = true; A.waveT = 0;
      UI.bossBar(null);
      Game.slowT = 1.4; FX.flash('#ffe066', 0.5); FX.shake(5, 0.4);
      GameAudio.play('fanfare'); GameAudio.play('cheer', { long: true }); GameAudio.setMusic('tavern');
      UI.banner('CHAMPION!', `${c.name} ${first ? 'won' : 'defended'}! The crowd goes wild!`, c.col, true);
      // prizes
      const k = first ? 1 : 0.4;
      const gold = Math.round(c.prize.gold * k);
      const tokens = Math.ceil(c.prize.tokens * (first ? 1 : 0.6)) + Math.floor(A.hype / 25);
      pd.tokens = (pd.tokens || 0) + tokens;
      pd.arenaWins = pd.arenaWins || {}; pd.arenaWins[S.id] = (pd.arenaWins[S.id] || 0) + 1;
      Game.setFlag(c.flag);
      Shops.reset('brix');
      setTimeout(() => {
        Game.addGold(gold, true);
        Pickup.coins(P.x, P.y, Math.min(60, Math.round(gold / 10)));
        Game.toast(`Prize: ${gold} gold · ⚜ ${tokens} Arena Tokens${A.hype >= 25 ? ' (crowd bonus!)' : ''}`, '#ffd34a');
        const n = first ? c.prize.loot : 1;
        for (let i = 0; i < n; i++) { const it = Items.rollLoot(Math.max(S ? S.lvl : c.lvl, pd.level) + 1, c.prize.luck); const p = Pickup.drop(P.x + U.rand(-1.2, 1.2), P.y + U.rand(-1.2, 1.2), it); p.vz = 180; }
        if (first) for (const id of c.prize.first) { const it = id === '@unique' ? (Items.rollUnique(pd.level + 2) || Items.genWeapon(pd.level + 1, { rarity: 4 })) : Items.make(id); const p = Pickup.drop(P.x + U.rand(-1, 1), P.y + U.rand(-1, 1), it); p.vz = 200; }
        if (pd.arenaBet) {
          const win = Math.round(pd.arenaBet * c.odds);
          Game.addGold(win, true); Game.toast(`Snaggle pays out your bet: ${win} gold!`, '#7ae04a'); pd.arenaBet = 0;
        }
        UI.refresh(); Game.save();
      }, 900);
      Quests.emit('flag', c.flag);
      for (const e of Game.map.entities) if (e instanceof Enemy && e.arena && !e.dead) e.hurt(99999, 0, 0, true);
    },
    onPlayerDefeat() {
      if (!S || S.phase === 'defeat') return;
      S.phase = 'defeat'; S.t = 0; A.wave = false;
      Game.slowT = 1.6;
      UI.bossBar(null);
      GameAudio.play('fanfare', { sad: true }); GameAudio.play('cheer', { pitch: 0.6 });
      A.excite = 0.5;
      setTimeout(() => UI.banner('DEFEATED', 'The healers drag you from the sand…', '#ff8a8a', true), 600);
    },
    reviveAfterDefeat() {
      const pd = Game.pd, P = Game.player, m = Game.map;
      for (const e of m.entities) if (e instanceof Enemy && e.arena) e.remove = true;
      for (const e of m.entities) if (e instanceof Projectile || (typeof Hazard !== 'undefined' && e instanceof Hazard)) e.remove = true;
      Game.calcStats();
      pd.hp = Math.round(Game.stats.maxHp * 0.5); pd.st = Game.stats.maxSt; pd.status = {};
      P.state = 'free'; P.iframes = 2; P.z = 0; P.vz = 0; P.kx = P.ky = 0;
      const sp = m.spawns.lobby; P.x = sp.x; P.y = sp.y; P.face = sp.face; P.hLevel = 0; P.gz = 0;
      Game.snapCamera();
      if (pd.arenaBet) { Game.toast(`Snaggle keeps your ${pd.arenaBet} gold bet. Better luck next time!`, '#ff8a8a'); pd.arenaBet = 0; }
      A.openGate();
      A.active = false; S = null;
      GameAudio.setMusic(m.env.music);
      UI.refresh(); Game.save();
    },
    // abandon any bout (map change, load)
    reset() {
      if (A.active) { A.active = false; S = null; UI.bossBar(null); }
      A.wave = false; A.excite = 0.1; lastAmb = -1;
      const m = Game.map; if (m && m.id === 'coliseum') A.openGate();
    },

    // ------------------------------------------------------------ crowd reactions
    onHit(e, dmg, crit) {
      A.combo++; comboT = 1.4;
      A.hype = Math.min(100, A.hype + (crit ? 2.5 : 1));
      A.excite = Math.min(1, A.excite + (crit ? 0.12 : 0.04));
      if (A.combo === 8 || A.combo === 16 || A.combo === 30) {
        const P = Game.player;
        FX.text(P.x, P.y, 40, `COMBO x${A.combo}!`, '#ffd34a', { scale: 1 });
        A.hype = Math.min(100, A.hype + 6); A.excite = 1; GameAudio.play('cheer', { pitch: 1.2 });
      }
    },
    onKill(e) {
      A.hype = Math.min(100, A.hype + (e.T.champion ? 20 : 6));
      A.excite = Math.min(1, A.excite + (e.T.champion ? 1 : 0.35));
      if (e.T.champion) {
        UI.bossBar(A.aliveFoes().find((f) => f.T.champion && f !== e) || null);
        Game.slowT = Math.max(Game.slowT, 1.2); FX.flash('#ffffff', 0.4); FX.shake(7, 0.5);
        GameAudio.play('cheer', { long: true });
        FX.text(e.x, e.y, 50, e.T.title.toUpperCase() + ' DOWN!', '#ffd34a', { scale: 1 });
      } else if (Math.random() < 0.3) {
        GameAudio.play('cheer', { pitch: U.rand(0.9, 1.2) });
        Pickup.coins(e.x, e.y, U.randInt(2, 6));
      }
    },
    onPlayerHurt() {
      A.hype = Math.max(0, A.hype - 6); A.combo = 0;
      A.excite = Math.min(1, A.excite + 0.1);
    },
    onDash() {
      if (dodgeT > 0) return;
      const P = Game.player;
      const close = Game.map.entities.some((e) => e instanceof Enemy && e.arena && !e.dead && (e.state === 'windup' || e.state === 'attack') && Math.hypot(e.x - P.x, e.y - P.y) < 2.4);
      if (!close) return;
      dodgeT = 0.7;
      A.hype = Math.min(100, A.hype + 4); A.excite = Math.min(1, A.excite + 0.25);
      FX.text(P.x, P.y, 36, 'NICE DODGE!', '#8ad0ff', { scale: 1 });
    },

    // ------------------------------------------------------------ gate
    // every ring-wall tile in the two gate columns (the wall is more than one tile thick)
    gateTiles() {
      const out = [];
      for (const i of [C.x - 1, C.x]) for (let j = Math.floor(C.y + R - 1); j <= Math.floor(C.y + R + 2); j++) {
        const d = Math.hypot(i + 0.5 - C.x, j + 0.5 - C.y);
        if (d >= R && d < R + 1.3) out.push([i, j]);
      }
      return out;
    },
    closeGate() {
      const m = Game.map; if (!m || m.id !== 'coliseum') return;
      for (const [i, j] of A.gateTiles()) m.walkOverride[m.idx(i, j)] = 1;
      const g = m.props.find((p) => p.id === 'arena_gate');
      if (g && g.type !== 'portcullis') { m.replaceProp(g, 'portcullis'); GameAudio.play('slam', { pitch: 0.6, vol: 0.6 }); FX.shake(3, 0.3); FX.dust(g.x, g.y, 10, '#8a6a44'); }
      // nudge anyone standing in the gateway into the arena
      const P = Game.player; if (Math.hypot(P.x - C.x, P.y - C.y) > R - 0.5) { P.x = C.x; P.y = C.y + R - 1.2; }
    },
    openGate() {
      const m = Game.map; if (!m || m.id !== 'coliseum') return;
      for (const [i, j] of A.gateTiles()) m.walkOverride[m.idx(i, j)] = 0;
      const g = m.props.find((p) => p.id === 'arena_gate');
      if (g && g.type !== 'portcullisopen') { m.replaceProp(g, 'portcullisopen'); GameAudio.play('door', { pitch: 0.6 }); }
    },

    // ------------------------------------------------------------ HUD
    drawHUD(ctx, cam) {
      if (!A.active || !S || Game.map.id !== 'coliseum') return;
      const w = cam.w, cx = Math.round(w / 2), y0 = cam.h - 74;
      const c = S.cup;
      const title = `${c.name.toUpperCase()} - ROUND ${Math.max(1, S.round + 1)}/${c.rounds.length}`;
      Px.text(ctx, title, cx, y0, c.col, { align: 'center', outline: '#170e22' });
      // crowd meter
      const bw = 90, bx = cx - bw / 2, by = y0 + 9;
      ctx.fillStyle = '#170e22'; ctx.fillRect(bx - 1, by - 1, bw + 2, 6);
      ctx.fillStyle = '#3a2a3a'; ctx.fillRect(bx, by, bw, 4);
      const k = A.hype / 100, fw = Math.round(bw * k);
      const g = Math.sin(Game.t * 8) > 0 && A.excite > 0.7;
      ctx.fillStyle = k > 0.75 ? (g ? '#ffffff' : '#ffd34a') : k > 0.4 ? '#ff9a3a' : '#c4602a'; ctx.fillRect(bx, by, fw, 4);
      ctx.fillStyle = 'rgba(255,255,255,0.35)'; ctx.fillRect(bx, by, fw, 1);
      for (let t = 1; t < 4; t++) { ctx.fillStyle = '#170e22'; ctx.fillRect(bx + Math.round(bw * t / 4), by, 1, 4); }
      Px.text(ctx, 'CROWD', bx - 4, by - 1, '#ffe8a0', { align: 'right', outline: '#170e22' });
      Px.text(ctx, '+' + Math.floor(A.hype / 25) + ' TOKENS', bx + bw + 4, by - 1, '#ffd34a', { outline: '#170e22' });
      if (A.combo >= 3) Px.text(ctx, 'COMBO x' + A.combo, cx, by + 8, '#ffffff', { align: 'center', outline: '#170e22' });
    },

    // ------------------------------------------------------------ crowd
    LOOKS: null,
    looks() {
      if (A.LOOKS) return A.LOOKS;
      const rng = new U.RNG('crowd');
      const tops = ['#c42a2a', '#2a6ad0', '#2a9a5a', '#d0a02a', '#9a3ad0', '#e0e0e0', '#c4602a', '#3a3a4a', '#d84a8a', '#4ab0c0'];
      const out = [];
      for (let k = 0; k < 18; k++) {
        const gob = rng.next() < 0.55;
        const L = gob
          ? { species: 'goblin', skin: rng.pick(['#7cb342', '#8aa84a', '#6a9a3a', '#9ab84a', '#78b048', '#8a9a3a']), hair: rng.pick(['#1a1a1a', '#5a3a20', '#c4602a', '#e0e0e0']), hairStyle: rng.pick(['bald', 'mohawk', 'spiky', 'short', 'long']), top: rng.pick(tops), legs: '#4a3a2a' }
          : { skin: rng.pick(['#f0c8a0', '#e0b088', '#c88a60', '#a8704a', '#8a5a3a', '#f4d0b0']), hair: rng.pick(['#1a1a1a', '#5a3a20', '#c4602a', '#e0b040', '#8a3a1a', '#c8c8d8']), hairStyle: rng.pick(['short', 'long', 'bun', 'ponytail', 'spiky', 'bald']), top: rng.pick(tops), legs: rng.pick(['#3a3a5a', '#4a3a2a', '#2a2a3a']) };
        const hat = rng.next();
        if (hat < 0.18) { L.hat = 'cowboy'; L.hatCol = rng.pick(['#5a3a24', '#3a2a1a', '#8a6a4a']); }
        else if (hat < 0.3) { L.hat = 'bandana'; L.hatCol = rng.pick(tops); }
        else if (hat < 0.38) { L.hat = 'straw'; }
        else if (hat < 0.44) { L.helm = 'horned'; L.helmCol = '#6a5a4a'; }
        if (rng.next() < 0.2) L.beard = L.hair;
        out.push(L);
      }
      A.LOOKS = out;
      return out;
    },
    populate(m, add) {
      const looks = A.looks();
      const rng = new U.RNG('seats');
      for (let j = 0; j < m.h; j++) for (let i = 0; i < m.w; i++) {
        const h = m.height(i, j);
        if (m.type(i, j) !== T.WOOD || h < 2) continue;
        for (const [ox, oy] of [[0.3, 0.3], [0.75, 0.7]]) {
          if (rng.next() > 0.6) continue;
          const x = i + ox + rng.range(-0.08, 0.08), y = j + oy + rng.range(-0.08, 0.08);
          const s = new Spectator(x, y, looks[Math.floor(rng.next() * looks.length)], { h, seated: rng.next() < 0.3, ang: Math.atan2(y - C.y, x - C.x) + Math.PI });
          m.entities.push(s);
        }
      }
    },
    SPAWNS, CHAMP_SPOT,
  };
  return A;
})();
