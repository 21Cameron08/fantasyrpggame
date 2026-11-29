// ============================================================================
// main.js — Game: state, progression, inventory, maps, interactions, loop, render
// ============================================================================
'use strict';

const SAVE_KEY = 'embers_of_aethermoor_v1';

// Interactable spot (sparkles, glowcaps, lost cats…)
class Spot extends Entity {
  constructor(id, x, y, o) {
    super(x, y);
    this.spotId = id; this.o = o; this.solid = false; this.r = 0.2; this.height = 10;
    this.label = o.label; this.verb = o.verb;
  }
  get kind() { return 'spot'; }
  active() {
    if (this.o.cond && !this.o.cond()) return false;
    const until = (Game.pd.world.spots || {})[Game.map.id + ':' + this.spotId];
    if (until && (until === -1 || until > Game.pd.playTime)) return false;
    return true;
  }
  update(dt) { this.t += dt; if (this.o.kind === 'sparkle' && this.active() && Math.random() < 0.08) FX.star(this.x + U.rand(-0.3, 0.3), this.y + U.rand(-0.3, 0.3), U.rand(2, 8), '#ffffff', 0.5, 2); }
  draw(ctx, X, Y) {
    if (!this.active()) return;
    const k = this.o.kind;
    if (k === 'glowcap') { const s = Props.get('glowshroom', this.id % 2); ctx.drawImage(s.canvas, X - s.ax, Y - s.ay); }
    else if (k === 'cat') Sprites.blit(ctx, Sprites.cat(Math.floor(this.t * 1.2) % 2, '#9a9aa8'), X, Y - 30, false);
    else if (k === 'herb') {
      ctx.fillStyle = '#2a7a3a'; ctx.fillRect(X - 3, Y - 3, 2, 3); ctx.fillRect(X + 1, Y - 4, 2, 4); ctx.fillRect(X - 1, Y - 5, 2, 5);
      ctx.fillStyle = '#5ec86a'; ctx.fillRect(X - 3, Y - 4, 1, 1); ctx.fillRect(X + 2, Y - 5, 1, 1); ctx.fillRect(X - 1, Y - 6, 1, 1);
      ctx.fillStyle = '#ffffff'; ctx.fillRect(X - 1, Y - 7, 1, 1); ctx.fillRect(X + 2, Y - 6, 1, 1); ctx.fillRect(X - 3, Y - 5, 1, 1);
      if (Math.random() < 0.02) FX.star(this.x, this.y, 8, '#ffffff', 0.4, 2);
    } else if (k === 'dig') {
      ctx.fillStyle = '#8a1a1a'; for (let i = -3; i <= 3; i++) { ctx.fillRect(X + i * 2, Y + i, 2, 1); ctx.fillRect(X - i * 2, Y + i, 2, 1); }
      ctx.fillStyle = '#e83a3a'; for (let i = -2; i <= 2; i++) { ctx.fillRect(X + i * 2, Y + i - 1, 1, 1); ctx.fillRect(X - i * 2, Y + i - 1, 1, 1); }
      if (Math.random() < 0.05) FX.star(this.x + U.rand(-0.3, 0.3), this.y + U.rand(-0.3, 0.3), 4, '#ffe066', 0.5, 2);
    } else if (k === 'banner') {
      ctx.fillStyle = '#4a2e18'; ctx.fillRect(X, Y - 20, 1, 20);
      const w = Math.round(Math.sin(this.t * 3) * 1);
      ctx.fillStyle = '#8a1a1a'; ctx.fillRect(X + 1, Y - 19 + w, 7, 9); ctx.fillStyle = '#c42a2a'; ctx.fillRect(X + 1, Y - 19 + w, 7, 2);
      ctx.fillStyle = '#f0e8d4'; ctx.fillRect(X + 3, Y - 15 + w, 3, 3); ctx.fillStyle = '#1a0e10'; ctx.fillRect(X + 3, Y - 14 + w, 1, 1); ctx.fillRect(X + 5, Y - 14 + w, 1, 1);
      if (Math.random() < 0.04) FX.star(this.x, this.y, 16, '#ffe066', 0.5, 2);
    } else if (k === 'sparkle') { const f = Math.floor(this.t * 6) % 3; ctx.fillStyle = '#ffffff'; ctx.fillRect(X - f, Y - 2, 1 + f * 2, 1); ctx.fillRect(X, Y - 2 - f, 1, 1 + f * 2); ctx.fillStyle = '#ffd34a'; ctx.fillRect(X - 1, Y, 3, 1); }
  }
  light() { if (!this.active()) return null; return this.o.kind === 'glowcap' ? { x: this.x, y: this.y, z: 4, r: 26, col: '#40e0ff', a: 0.7 } : null; }
  shadowSize() { return this.o.kind === 'cat' || this.o.kind === 'dig' ? [0, 0] : [3, 1]; }
}

const Game = {
  settings: { shake: true, fps: false, master: 0.8, music: 0.55, sfx: 0.85 },
  pd: null, stats: null, map: null, player: null, isTouch: false,
  t: 0, freezeT: 0, timeScale: 1, slowT: 0, cutscene: false, started: false,
  mapCache: {}, trans: null, hurtA: 0, stamFlash: 0, boss: null,
  fpsT: 0, fpsN: 0, fps: 60,

  // ------------------------------------------------------------ setup
  init() {
    this.canvas = document.getElementById('game');
    this.ctx = this.canvas.getContext('2d');
    this.ctx.imageSmoothingEnabled = false;
    try { const s = JSON.parse(localStorage.getItem(SAVE_KEY + '_settings')); if (s) Object.assign(this.settings, s); } catch (e) { /* ignore */ }
    Input.init(this.canvas);
    this.resize();
    window.addEventListener('resize', () => this.resize());
    window.addEventListener('orientationchange', () => setTimeout(() => this.resize(), 200));
    UI.init();
    this.titleScene();
    this.last = performance.now();
    requestAnimationFrame((t) => this.loop(t));
    setInterval(() => { if (this.started && this.player && this.player.state !== 'dead' && !this.trans) this.save(); }, 60000);
  },
  resize() {
    const dpr = window.devicePixelRatio || 1;
    const vw = window.innerWidth, vh = window.innerHeight;
    const pw = vw * dpr, ph = vh * dpr;
    const scale = Math.max(1, Math.round(ph / (vh < 500 ? 300 : 330)));
    this.scale = scale;
    const w = Math.ceil(pw / scale), h = Math.ceil(ph / scale);
    this.canvas.width = w; this.canvas.height = h;
    this.canvas.style.width = (w * scale) / dpr + 'px';
    this.canvas.style.height = (h * scale) / dpr + 'px';
    this.ctx.imageSmoothingEnabled = false;
    FX.cam.w = w; FX.cam.h = h;
  },
  saveSettings() { try { localStorage.setItem(SAVE_KEY + '_settings', JSON.stringify(this.settings)); } catch (e) { /* ignore */ } GameAudio.setVolumes({ master: this.settings.master, music: this.settings.music, sfx: this.settings.sfx }); },

  // title: a slow camera drift over Emberwick behind the title menu
  titleScene() {
    this.pd = this.newPD();
    this.calcStats();
    this.player = new Player(22.5, 22.5);
    this.loadMap('emberwick', 'start', true);
    this.player.x = 26; this.player.y = 20;
    this.pd.time = 17.6;
    this.title = true;
  },

  newPD() {
    const st = Items.starter();
    return {
      v: 1, name: 'Wanderer', level: 1, xp: 0, statPts: 0, attrs: { str: 5, agi: 5, vit: 5, spi: 5 },
      hp: 999, st: 999, gold: 20, inv: [Items.make('potion_red', 3), Items.make('apple', 2)],
      equip: { weapon: st.weapon, head: null, chest: st.chest, hands: null, legs: null, feet: st.feet, shield: null, ring1: null, ring2: null, amulet: null },
      quests: {}, tracked: null, flags: {}, world: { opened: {}, spots: {} }, kills: {}, map: 'emberwick', spawn: 'start', x: null, y: null,
      time: 9, day: 1, playTime: 0, buffs: [], status: {}, visited: {}, tokens: 0, arenaBet: 0, arenaWins: {}, hollow: 0, checkpoint: null,
    };
  },
  newGame() {
    this.mapCache = {};
    this.pd = this.newPD();
    this.calcStats();
    this.pd.hp = this.stats.maxHp; this.pd.st = this.stats.maxSt;
    this.player = new Player(0, 0);
    this.title = false; this.started = true;
    FX.clear();
    this.loadMap('emberwick', 'start');
    Quests.start('mq1');
    this.cutscene = false;
    UI.intro();
    this.save();
  },
  continueGame() {
    if (!this.load()) { this.newGame(); return; }
    this.title = false; this.started = true;
  },
  hasSave() { try { return !!localStorage.getItem(SAVE_KEY); } catch (e) { return false; } },
  save() {
    if (!this.started || !this.map) return;
    const pd = this.pd;
    pd.map = this.map.id; pd.x = this.player.x; pd.y = this.player.y;
    try { localStorage.setItem(SAVE_KEY, JSON.stringify(pd)); UI.saved(); } catch (e) { console.warn('save failed', e); }
  },
  load() {
    let data = null;
    try { data = JSON.parse(localStorage.getItem(SAVE_KEY)); } catch (e) { data = null; }
    if (!data) return false;
    this.mapCache = {};
    this.pd = Object.assign(this.newPD(), data);
    this.pd.world = Object.assign({ opened: {}, spots: {} }, this.pd.world || {});
    this.calcStats();
    this.player = new Player(0, 0);
    FX.clear();
    const mapId = MAPS[this.pd.map] ? this.pd.map : 'emberwick';
    this.loadMap(mapId, null);
    if (this.pd.x !== null && this.pd.x !== undefined) { this.player.x = this.pd.x; this.player.y = this.pd.y; }
    this.player.hLevel = this.map.height(Math.floor(this.player.x), Math.floor(this.player.y));
    this.player.gz = this.player.hLevel * LV;
    this.snapCamera();
    UI.refresh();
    return true;
  },

  // ------------------------------------------------------------ stats
  weapon() { return this.pd.equip.weapon; },
  elemCols() { const w = this.weapon(); return Items.ELEMENTS[(w && w.elem) || 'none'].cols; },
  calcStats() {
    const pd = this.pd, a = Object.assign({}, pd.attrs);
    const s = { hp: 0, armor: 0, dmgPct: 0, spdPct: 0, crit: 0, critDmg: 0, lifesteal: 0, move: 0, regen: 0, gold: 0, knock: 0, thorns: 0, stun: 0, block: 0, str: 0, agi: 0, vit: 0, spi: 0, hpPct: 0, stamRegen: 0 };
    for (const k in pd.equip) {
      const it = pd.equip[k]; if (!it) continue;
      for (const key in it.stats) {
        if (k === 'weapon' && ['dmg', 'spd', 'reach', 'crit', 'elemDmg'].includes(key)) continue;
        if (key in s) s[key] += it.stats[key];
      }
    }
    for (const b of pd.buffs) for (const key in b) if (key in s && typeof b[key] === 'number') s[key] += b[key];
    a.str += s.str; a.agi += s.agi; a.vit += s.vit; a.spi += s.spi;
    const w = pd.equip.weapon;
    const S = {
      attrs: a,
      maxHp: Math.round((70 + a.vit * 10 + (pd.level - 1) * 8 + s.hp) * (1 + s.hpPct)),
      maxSt: Math.round(80 + a.agi * 3 + a.spi * 4),
      dmg: (w ? w.stats.dmg : 4) * (1 + a.str * 0.035) * (1 + s.dmgPct),
      atkSpd: (w ? w.stats.spd : 1) * (1 + a.agi * 0.012 + s.spdPct),
      reach: w ? w.stats.reach : 1.1,
      crit: Math.min(0.75, (w ? w.stats.crit : 0.05) + a.agi * 0.004 + s.crit),
      critDmg: 1.75 + s.critDmg,
      armor: s.armor, block: Math.min(0.6, s.block),
      move: 4.4 * (1 + s.move),
      regen: s.regen + a.vit * 0.04,
      stRegen: (24 + a.spi * 1.4) * (1 + s.stamRegen),
      lifesteal: s.lifesteal, knock: s.knock, thorns: s.thorns, stun: s.stun, gold: s.gold,
    };
    this.stats = S;
    if (pd.hp > S.maxHp) pd.hp = S.maxHp;
    if (pd.st > S.maxSt) pd.st = S.maxSt;
    return S;
  },
  xpNext(l) { return Math.round(60 * Math.pow(l, 1.55)); },
  addXP(n) {
    const pd = this.pd;
    pd.xp += n;
    let leveled = false;
    while (pd.xp >= this.xpNext(pd.level)) { pd.xp -= this.xpNext(pd.level); pd.level++; pd.statPts += 3; leveled = true; this.onLevelUp(); }
    if (leveled) this.calcStats();
    UI.hud();
  },
  onLevelUp() {
    const pd = this.pd, P = this.player;
    this.calcStats();
    pd.hp = this.stats.maxHp; pd.st = this.stats.maxSt;
    GameAudio.play('levelUp');
    UI.banner('LEVEL UP!', 'You reached level ' + pd.level + ' — 3 attribute points to spend', '#ffd34a', true);
    FX.flash('#fff4c0', 0.35); FX.shake(3, 0.3);
    for (let k = 0; k < 3; k++) FX.ring(P.x, P.y, 20 + k * 16, ['#ffffff', '#ffe066', '#ff9a3a'][k], 0.6 + k * 0.15, 2);
    for (let k = 0; k < 60; k++) {
      const a = Math.random() * U.TAU, r = Math.random() * 0.9;
      FX.P('ember', P.x + Math.cos(a) * r, P.y + Math.sin(a) * r, U.rand(0, 10), { vz: U.rand(40, 120), g: 0, drag: 0.5, life: U.rand(0.8, 1.6), col: U.pick(['#ffe066', '#ffffff', '#ffb04a']), glow: true, size: Math.random() < 0.3 ? 2 : 1 });
    }
    for (const sk of SKILLS) if (sk.lvl === pd.level) setTimeout(() => { UI.banner('New Skill: ' + sk.name, (this.isTouch ? 'Tap the ' + sk.icon + ' button' : 'Press ' + sk.key) + ' — ' + sk.desc, '#8ad0ff'); GameAudio.play('questUpdate'); }, 2600);
    UI.refresh();
  },
  addGold(n, show) { this.pd.gold += n; if (show) this.toast('+' + n + ' gold', '#ffd34a'); UI.hud(); },
  hitstop(t) { this.freezeT = Math.max(this.freezeT, t); },
  toast(msg, col) { UI.toast(msg, col); },
  hurtFlash() { this.hurtA = 0.5; },
  flashStamina() { this.stamFlash = 0.6; },
  uiBlocking() { return UI.blocking() || !!this.trans || this.title || this.cutscene; },
  flag(k) { return !!this.pd.flags[k]; },
  setFlag(k, v = true) { this.pd.flags[k] = v; },

  // ------------------------------------------------------------ buffs/status
  addBuff(b) {
    const pd = this.pd;
    pd.buffs = pd.buffs.filter((x) => x.id !== b.id);
    pd.buffs.push(Object.assign({ t: b.dur }, b));
    this.calcStats(); UI.hud();
    this.toast(b.name + ' (' + Math.round(b.dur) + 's)', '#8ad0ff');
  },
  applyPoison(s) { this.pd.status.poison = Math.max(this.pd.status.poison || 0, s); },
  applyBurn(s) { this.pd.status.burn = Math.max(this.pd.status.burn || 0, s); },
  cure() { this.pd.status = {}; },

  // ------------------------------------------------------------ inventory
  INV_MAX: 40,
  giveItem(item, quiet) {
    const pd = this.pd;
    if (item.maxStack > 1) {
      const ex = pd.inv.find((i) => i.id === item.id && i.count < i.maxStack);
      if (ex) { ex.count = Math.min(ex.maxStack, ex.count + item.count); this.afterItem(item, quiet); return true; }
    }
    if (pd.inv.length >= this.INV_MAX) return false;
    pd.inv.push(item);
    this.afterItem(item, quiet);
    return true;
  },
  afterItem(item, quiet) {
    const rc = Items.RARITY[item.rarity || 0].col;
    if (!quiet || true) UI.itemToast(item);
    GameAudio.play(item.rarity >= 2 ? 'itemRare' : 'pickup', { vol: 0.6 });
    Quests.emit('item', item.id);
    UI.refresh();
  },
  countItem(id) {
    if (id === 'gem_any') return this.countItem('gem_red') + this.countItem('gem_blue') + this.countItem('gem_green');
    let c = 0; for (const i of this.pd.inv) if (i.id === id) c += i.count || 1; return c;
  },
  removeItemById(id, n = 1) {
    const inv = this.pd.inv;
    for (let k = inv.length - 1; k >= 0 && n > 0; k--) {
      if (inv[k].id !== id) continue;
      const take = Math.min(n, inv[k].count || 1);
      inv[k].count -= take; n -= take;
      if (inv[k].count <= 0) inv.splice(k, 1);
    }
    Quests.emit('item', id);
    UI.refresh();
  },
  removeItem(item, n = 1) {
    const i = this.pd.inv.indexOf(item);
    if (i < 0) return;
    item.count = (item.count || 1) - n;
    if (item.count <= 0) this.pd.inv.splice(i, 1);
    Quests.emit('item', item.id);
  },
  slotFor(item) {
    if (item.kind === 'weapon') return 'weapon';
    if (item.kind === 'armor') return item.slot;
    if (item.kind === 'trinket') { if (item.slot === 'amulet') return 'amulet'; return !this.pd.equip.ring1 ? 'ring1' : !this.pd.equip.ring2 ? 'ring2' : 'ring1'; }
    return null;
  },
  equip(item) {
    const slot = this.slotFor(item);
    if (!slot) return;
    const pd = this.pd;
    const idx = pd.inv.indexOf(item);
    if (idx < 0) return;
    const old = pd.equip[slot];
    pd.inv.splice(idx, 1);
    if (old) pd.inv.splice(idx, 0, old);
    pd.equip[slot] = item;
    this.calcStats();
    GameAudio.play('equip');
    if (slot === 'weapon') { const P = this.player; FX.ring(P.x, P.y, 14, this.elemCols()[1], 0.3, 2); }
    UI.refresh();
  },
  unequip(slot) {
    const pd = this.pd, it = pd.equip[slot];
    if (!it) return;
    if (slot === 'weapon') { this.toast('You need a weapon equipped', '#ff8a8a'); return; }
    if (pd.inv.length >= this.INV_MAX) { this.toast('Inventory full!', '#ff8a8a'); return; }
    pd.equip[slot] = null; pd.inv.push(it);
    this.calcStats(); GameAudio.play('equip'); UI.refresh();
  },
  useItem(item) {
    const u = item.use; if (!u) return;
    const pd = this.pd, S = this.stats, P = this.player;
    if (u.heal) { const h = Math.round(S.maxHp * u.heal); pd.hp = Math.min(S.maxHp, pd.hp + h); FX.text(P.x, P.y, 28, '+' + h, '#5ee86a', { scale: 1 }); for (let k = 0; k < 10; k++) FX.star(P.x + U.rand(-0.4, 0.4), P.y + U.rand(-0.4, 0.4), U.rand(4, 24), '#5ee86a', 0.6, 2); }
    if (u.stamina) pd.st = S.maxSt;
    if (u.cure) this.cure();
    if (u.buff) this.addBuff(Object.assign({}, u.buff));
    GameAudio.play(u.eat ? 'eat' : 'potion');
    if (!u.eat || !u.heal) GameAudio.play('heal', { vol: 0.5 });
    this.removeItem(item, 1);
    UI.refresh();
  },
  quickPotion() {
    const pd = this.pd;
    const order = ['potion_big_red', 'potion_red', 'stew', 'pie', 'meat', 'cheese', 'bread', 'apple'];
    const need = pd.hp < this.stats.maxHp;
    for (const id of order) {
      const it = pd.inv.find((i) => i.id === id);
      if (it && need) { this.useItem(it); return; }
    }
    this.toast(need ? 'No healing items!' : 'Already at full health', '#ff8a8a');
    GameAudio.play('denied');
  },
  dropItem(item) {
    this.removeItem(item, item.count || 1);
    const P = this.player;
    const p = Pickup.drop(P.x + Math.cos(P.face) * 0.8, P.y + Math.sin(P.face) * 0.8, item);
    p.delay = 2.5;
    UI.refresh();
  },
  sellItem(item, n = 1) {
    if (item.kind === 'quest') { this.toast("You can't sell that", '#ff8a8a'); return; }
    const v = Items.sellValue(item) * n;
    this.removeItem(item, n);
    this.addGold(v);
    GameAudio.play('coin');
    UI.refresh();
  },
  buyItem(item, shopId) {
    const tok = !!item.tokenPrice;
    const price = tok ? item.tokenPrice : Items.buyValue(item);
    if ((tok ? (this.pd.tokens || 0) : this.pd.gold) < price) { this.toast(tok ? 'Not enough Arena Tokens' : 'Not enough gold', '#ff8a8a'); GameAudio.play('denied'); return false; }
    const copy = U.deepClone(item); copy.uid = 'i' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6); copy.count = 1; delete copy.infinite; delete copy.tokenPrice;
    if (!this.giveItem(copy, true)) { this.toast('Inventory full!', '#ff8a8a'); return false; }
    if (tok) { this.pd.tokens -= price; if (copy.unique) this.setFlag('bought_' + copy.id); } else this.pd.gold -= price;
    if (!item.infinite) { const list = Shops.get(shopId); const i = list.indexOf(item); if (i >= 0) list.splice(i, 1); }
    GameAudio.play('coin');
    UI.refresh();
    return true;
  },

  // Madame Zelda's enchanting: +10% weapon damage, up to three times per weapon
  empowerWeapon(cost) {
    const w = this.weapon(), pd = this.pd;
    if (!w) return;
    const gem = ['gem_red', 'gem_blue', 'gem_green'].find((g) => this.countItem(g) > 0);
    if (pd.gold < cost || !gem) { this.toast(`Zelda needs ${cost} gold and a gem (ruby, sapphire or emerald)`, '#ff8a8a'); GameAudio.play('denied'); return; }
    pd.gold -= cost; this.removeItemById(gem, 1);
    w.emp = (w.emp || 0) + 1;
    w.stats.dmg = Math.round(w.stats.dmg * 1.1 * 10) / 10;
    if (w.stats.elemDmg) w.stats.elemDmg = Math.round(w.stats.elemDmg * 1.1 * 10) / 10;
    w.name = w.name.replace(/ \+\d$/, '') + ' +' + w.emp;
    w.value = Math.round((w.value || 10) * 1.2);
    const P = this.player;
    GameAudio.play('itemRare'); GameAudio.play('levelUp', { pitch: 1.4 }); FX.flash('#b46aff', 0.3);
    for (let k = 0; k < 30; k++) FX.star(P.x + U.rand(-0.6, 0.6), P.y + U.rand(-0.6, 0.6), U.rand(4, 30), U.pick(['#b46aff', '#ffffff', '#6ad8ff']), U.rand(0.5, 1), 3);
    FX.ring(P.x, P.y, 26, '#b46aff', 0.5, 2);
    this.toast(`${w.name} hums with new power! (+10% damage)`, '#d0a0ff');
    this.calcStats(); UI.refresh(); this.save();
  },

  // ------------------------------------------------------------ maps
  getMap(id) {
    let m = this.mapCache[id];
    if (!m) {
      m = new GameMap(MAPS[id]);
      this.mapCache[id] = m;
      this.applyWorldState(m);
    }
    return m;
  },
  applyWorldState(m) {
    const opened = this.pd.world.opened;
    for (const p of m.props.slice()) {
      if (p.chest && opened[m.id + ':' + p.id]) m.replaceProp(p, p.type === 'goldchest' ? 'goldchestopen' : 'chestopen'), p.chest = null;
      if (p.totem) {
        if (opened[m.id + ':' + p.id]) { m.replaceProp(p, p.breakInto || 'totembroken'); p.hp = undefined; p.hits = undefined; p.totem = false; }
        else p.onBreak = (pp) => {
          const spire = pp.emit === 'spire';
          m.replaceProp(pp, pp.breakInto || 'totembroken'); pp.hp = undefined; pp.hits = undefined; pp.totem = false;
          opened[m.id + ':' + pp.id] = true;
          FX.burst(pp.x, pp.y, 20, 24, { col: spire ? ['#c43ac4', '#ff6ae0', '#1c1028', '#ffd0f8'] : ['#7a5030', '#c42a2a', '#f0e8d4', '#ff3a3a'], sp: 3, vz: 110, life: 1, glow: spire });
          FX.ring(pp.x, pp.y, 24, spire ? '#ff6ae0' : '#ff3a3a', 0.4, 2); FX.shake(4, 0.2);
          if (spire) FX.flash('#ff6ae0', 0.2);
          for (let k = 0; k < 12; k++) FX.smoke(pp.x, pp.y, 20, { col: spire ? '#3a1a3a' : '#5a2a3a', a: 0.6, size: 3 });
          GameAudio.play('shatter');
          this.toast(spire ? 'Hollow Spire shattered!' : 'War-totem destroyed!', spire ? '#ff8ae0' : '#ffb04a');
          Quests.emit('interact', pp.emit || 'totem');
          if (Math.random() < 0.5) Pickup.drop(pp.x, pp.y, Items.make('totem_shard'));
        };
      }
      if (p.id === 'pib_cage' && this.flag('pib_freed')) m.replaceProp(p, 'cageopen');
    }
    Hollow.applyWorldState(m);
  },
  loadMap(id, spawnName, quiet) {
    const m = this.getMap(id);
    this.map = m;
    const P = this.player;
    m.entities = [P];
    const sp = (spawnName && m.spawns[spawnName]) || m.spawns.start || m.spawns[Object.keys(m.spawns)[0]] || { x: m.w / 2, y: m.h / 2, face: 0 };
    P.x = sp.x; P.y = sp.y; P.face = sp.face || 0; P.kx = P.ky = 0; P.z = 0; P.vz = 0;
    P.hLevel = m.height(Math.floor(P.x), Math.floor(P.y)); P.gz = P.hLevel * LV;
    if (P.state !== 'dead') P.state = 'free';
    m.spawnerList = [];
    const add = {
      npc: (nid, x, y, o = {}) => {
        const base = NPCS.N[nid]; if (!base) return;
        const n = new NPC(Object.assign({ id: nid, name: base.name, look: base.look, barks: base.barks, x, y }, o));
        if (o.caged) n.caged = true;
        m.entities.push(n);
      },
      critter: (k, x, y, o) => m.entities.push(new Critter(k, x, y, o)),
      spawner: (o) => { const s = Object.assign({ alive: [], timer: 0, respawn: 60, init: true }, o); m.spawnerList.push(s); },
      spot: (sid, x, y, o) => m.entities.push(new Spot(sid, x, y, o)),
    };
    MAPS[id].populate(m, add);
    for (const s of m.spawnerList) this.runSpawner(s, 0, true);
    Arena.reset();
    Hollow.onLoad(m);
    // boss arena state
    this.boss = null;
    UI.bossBar(null);
    // environment
    GameAudio.setMusic(m.env.music);
    GameAudio.setAmbience(m.env.ambience || {});
    this.snapCamera();
    if (!quiet) {
      Quests.emit('enter', id);
      const first = !this.pd.visited[id];
      this.pd.visited[id] = true;
      UI.location(MAPS[id].name, MAPS[id].subtitle, first);
    }
  },
  runSpawner(s, dt, initial) {
    if (s.cond && !s.cond()) return;
    s.alive = s.alive.filter((e) => !e.dead && !e.remove);
    if (s.alive.length >= s.count) { s.timer = 0; return; }
    if (!initial) {
      s.timer += dt;
      const resp = s.camp && Quests.at('mq2', 1) ? 12 : s.respawn;
      if (s.timer < resp) return;
      if (Math.hypot(this.player.x - s.x, this.player.y - s.y) < 9) return;
      s.timer = 0;
    }
    const n = initial ? s.count : 1;
    for (let k = 0; k < n; k++) {
      const [x, y] = this.map.findEmpty(s.x, s.y, s.r);
      const e = new Enemy(s.type, x, y, s.lvl || 1, { spawner: s });
      s.alive.push(e);
      this.map.entities.push(e);
    }
  },
  changeMap(id, spawn, label) {
    if (this.trans) return;
    UI.closeAll();
    GameAudio.play('door', { vol: 0.6 });
    this.trans = { t: 0, phase: 'out', to: id, spawn, dur: 0.4 };
  },
  snapCamera() {
    const P = this.player, cam = FX.cam;
    cam.x = Math.round(isoX(P.x, P.y) - cam.w / 2); cam.y = Math.round(isoY(P.x, P.y, P.gz) - cam.h / 2 - 12);
    this.camFX = cam.x; this.camFY = cam.y;
  },

  // ------------------------------------------------------------ interactions
  interactables() {
    const P = this.player, m = this.map;
    const out = [];
    for (const e of m.entities) {
      if (e instanceof NPC && !e.hidden && !e.caged) out.push({ x: e.x, y: e.y, label: e.name, verb: 'Talk', ent: e, type: 'npc' });
      else if (e instanceof Spot && e.active()) out.push({ x: e.x, y: e.y, label: e.label, verb: e.verb, ent: e, type: 'spot' });
    }
    for (const p of m.props) {
      if (Math.abs(p.x - P.x) > 2.5 || Math.abs(p.y - P.y) > 2.5) continue;
      if (p.chest) out.push({ x: p.x, y: p.y, label: 'Chest', verb: 'Open', prop: p, type: 'chest' });
      else if (p.interact) {
        if (!Hollow.canInteract(p)) continue;
        if (p.id === 'hearthflame' && !(Quests.at('mq3', 4))) continue;
        if (p.id === 'pib_cage' && (this.flag('pib_freed') || !Quests.at('mq2', 2))) continue;
        out.push({ x: p.x, y: p.y, label: p.interact.label, verb: p.interact.verb, prop: p, type: 'prop' });
      }
    }
    return out;
  },
  nearestInteract() {
    const P = this.player;
    let best = null, bd = 1e9;
    for (const it of this.interactables()) {
      let d = Math.hypot(it.x - P.x, it.y - P.y);
      let range = it.type === 'npc' ? (it.ent.def.talkRange || 1.6) : 1.2;
      const c = it.prop && it.prop.collider;
      if (c) { // measure to the object's edge
        if (c.r) d = Math.max(0, d - c.r);
        else d = Math.hypot(Math.max(c.x0 - P.x, 0, P.x - c.x1), Math.max(c.y0 - P.y, 0, P.y - c.y1));
        range = 0.85;
      }
      if (d > range) continue;
      const facing = Math.abs(U.angleDiff(P.face, Math.atan2(it.y - P.y, it.x - P.x)));
      let score = d + facing * 0.25;
      if (it.type === 'npc' && Quests.markerFor(it.ent.npcId)) score -= 1.2;
      if (it.type === 'prop' && (it.prop.id === 'hearthflame' || it.prop.id === 'pib_cage' || it.prop.id === 'ashgate' || it.prop.type === 'beacon' || it.prop.type === 'deadbrazier')) score -= 1.2;
      if (score < bd) { bd = score; best = it; }
    }
    return best;
  },
  interact() {
    const it = this.nearestInteract();
    if (!it) return;
    const P = this.player;
    P.face = Math.atan2(it.y - P.y, it.x - P.x);
    if (it.type === 'npc') { UI.dialogue(it.ent); return; }
    if (it.type === 'spot') { this.useSpot(it.ent); return; }
    if (it.type === 'chest') { this.openChest(it.prop); return; }
    const p = it.prop;
    if (Hollow.interact(p)) return;
    if (p.read) { const r = MAPS[this.map.id].reads[p.read]; UI.read(typeof r === 'function' ? r() : r); return; }
    if (p.id === 'hearthflame') { this.rekindle(p); return; }
    if (p.id === 'pib_cage') { this.freePib(p); return; }
    if (p.type === 'bed') { this.sleep(); return; }
  },
  useSpot(s) {
    const key = this.map.id + ':' + s.spotId;
    const o = s.o;
    if (o.item) {
      if (!this.giveItem(Items.make(o.item))) { this.toast('Inventory full!', '#ff8a8a'); return; }
      this.pd.world.spots[key] = this.pd.playTime + (o.respawn || 99999);
      FX.burst(s.x, s.y, 4, 8, { col: ['#40e0ff', '#c0fbff'], glow: true, sp: 1.5, vz: 60 });
      return;
    }
    if (s.spotId === 'ring_spot') {
      this.pd.world.spots[key] = -1;
      this.giveItem(Items.make('ring_lost'));
      Quests.emit('interact', 'ring_spot');
      FX.splash(s.x, s.y);
      return;
    }
    if (s.spotId.startsWith('tag_')) {
      this.pd.world.spots[key] = -1;
      this.giveItem(Items.make('scout_tag'));
      Quests.emit('interact', 'scout_tag');
      FX.star(s.x, s.y, 10, '#ffe066', 0.6, 3);
      return;
    }
    if (s.spotId === 'mittens2') {
      this.pd.world.spots[key] = -1;
      this.giveItem(Items.make('cat'));
      Quests.emit('interact', 'mittens2');
      FX.heart(s.x, s.y, 30); this.toast('Mittens: "Hsss." (She has a mouse.)', '#ffd0f0');
      return;
    }
    if (s.spotId === 'gutz_banner') {
      this.pd.world.spots[key] = -1;
      this.giveItem(Items.make('gutz_banner'));
      Quests.emit('interact', 'gutz_banner');
      return;
    }
    if (s.spotId === 'pib_dig') {
      this.pd.world.spots[key] = -1;
      GameAudio.play('mine'); GameAudio.play('chestOpen');
      FX.dust(s.x, s.y, 12, '#a97b52'); FX.burst(s.x, s.y, 2, 16, { col: ['#a97b52', '#6e4b30'], sp: 2.5, vz: 90 });
      FX.flash('#ffe066', 0.2);
      setTimeout(() => {
        Pickup.coins(s.x, s.y, 120);
        Pickup.drop(s.x, s.y, Items.makeUnique('pibs_pan'));
        Pickup.drop(s.x, s.y, Items.make(U.pick(['gem_blue', 'gem_green'])));
        Pickup.drop(s.x, s.y, Items.rollLoot(this.pd.level + 1, 1));
      }, 300);
      Quests.emit('interact', 'pib_dig');
      this.toast('Buried treasure!', '#ffd34a');
      return;
    }
    if (s.spotId === 'mittens') {
      this.pd.world.spots[key] = -1;
      this.giveItem(Items.make('cat'));
      Quests.emit('interact', 'mittens');
      FX.heart(s.x, s.y, 30); FX.heart(s.x + 0.2, s.y, 36);
      this.toast('Mittens: "Mrrrp."', '#ffd0f0');
    }
  },
  openChest(p) {
    const m = this.map;
    this.pd.world.opened[m.id + ':' + p.id] = true;
    const tier = p.chest.tier || 1;
    m.replaceProp(p, p.type === 'goldchest' ? 'goldchestopen' : 'chestopen');
    p.chest = null;
    GameAudio.play('chestOpen');
    FX.flash('#ffe066', 0.15);
    for (let k = 0; k < 20; k++) FX.star(p.x + U.rand(-0.4, 0.4), p.y + U.rand(-0.3, 0.3), U.rand(6, 26), U.pick(['#ffe066', '#ffffff']), U.rand(0.4, 0.9), 2);
    FX.ring(p.x, p.y, 16, '#ffe066', 0.4, 2);
    const L = this.pd.level;
    setTimeout(() => {
      Pickup.coins(p.x, p.y, U.randInt(10, 25) * tier);
      Pickup.drop(p.x, p.y, Items.make(tier >= 2 ? 'potion_big_red' : 'potion_red'));
      if (tier >= 2 || Math.random() < 0.6) { const it = Math.random() < 0.6 ? Items.genWeapon(L, { rarity: Math.min(4, Items.rollRarity(Math.random, 0, tier)) }) : Items.genArmor(L, { rarity: Math.min(4, Items.rollRarity(Math.random, 0, tier - 1)) }); Pickup.drop(p.x, p.y, it); }
      if (tier >= 3) Pickup.drop(p.x, p.y, Items.rollLoot(L + 1, 1));
      if (Math.random() < 0.3) Pickup.drop(p.x, p.y, Items.make(U.pick(['gem_red', 'gem_blue', 'gem_green'])));
    }, 250);
    this.save();
  },
  freePib(p) {
    this.setFlag('pib_freed');
    this.map.replaceProp(p, 'cageopen');
    GameAudio.play('door'); GameAudio.play('questUpdate');
    const pib = this.map.entities.find((e) => e instanceof NPC && e.npcId === 'pib');
    if (pib) { pib.caged = false; FX.heart(pib.x, pib.y, 28); }
    Quests.emit('interact', 'pib_cage');
    UI.dialogueRaw('pib', [
      { t: "You came for me?! Nobody ever comes for Pib! Well, Aunt Grizz would. But she's scary when she runs." },
      { t: "Listen — the Rotfangs, they were bragging. They stole something glowing from the village. A piece of FIRE! Took it to their Den in the east!" },
      { t: "I'm going home! Tell Aunt Grizz I'm fine! Bye! Thank you! BYE!" },
    ], () => {
      if (pib) { pib.target = { x: 32, y: 60 }; pib.behavior = 'wander'; pib.def.speed = 4; pib.home = { x: 32, y: 62 }; setTimeout(() => { pib.remove = true; FX.smoke(pib.x, pib.y, 4, { size: 3 }); }, 2500); }
    });
  },
  rekindle(p) {
    if (this.countItem('ember_shard') < 1) { this.toast('You need the Ember Shard', '#ff8a8a'); return; }
    this.removeItemById('ember_shard', 1);
    this.setFlag('hearth_restored');
    this.cutscene = true;
    GameAudio.play('bell'); GameAudio.play('levelUp', { pitch: 0.8 });
    FX.flash('#ffb04a', 0.6); FX.shake(7, 0.8);
    this.slowT = 1.2;
    for (let k = 0; k < 5; k++) setTimeout(() => FX.ring(p.x, p.y, 30 + k * 30, ['#ffffff', '#ffe066', '#ff9a3a', '#ff5a1a', '#c42a1a'][k], 0.8, 3), k * 120);
    for (let k = 0; k < 120; k++) { const a = Math.random() * U.TAU, r = Math.random() * 1.2; FX.P('ember', p.x + Math.cos(a) * r, p.y + Math.sin(a) * r, U.rand(10, 30), { vz: U.rand(60, 200), vx: Math.cos(a) * U.rand(0, 2), vy: Math.sin(a) * U.rand(0, 2), g: 10, drag: 0.6, life: U.rand(1, 2.5), col: U.pick(['#ffe066', '#ffffff', '#ff8a2a', '#ff5a1a']), glow: true, size: Math.random() < 0.3 ? 2 : 1 }); }
    Quests.emit('interact', 'hearthflame');
    setTimeout(() => { this.cutscene = false; UI.banner('The Hearthflame Burns Bright', 'Emberwick is safe… for now.', '#ffb04a', true); }, 1500);
    setTimeout(() => Quests.start('mq4'), 5200);
  },
  sleep() {
    UI.closeAll();
    this.trans = { t: 0, phase: 'out', sleep: true, dur: 0.9 };
  },
  mineRegrow(p) { p.regrowAt = this.pd.playTime + 150; this.regrowList = this.regrowList || []; this.regrowList.push({ p, map: this.map }); },

  // ------------------------------------------------------------ events
  onPlayerDeath() {
    if (Arena.active) { Arena.onPlayerDefeat(); return; }
    this.slowT = 1.5;
    GameAudio.setCombat(false);
    setTimeout(() => UI.death(), 1800);
  },
  respawn() {
    const pd = this.pd;
    const lost = Math.floor(pd.gold * 0.1);
    pd.gold -= lost;
    this.calcStats();
    pd.hp = this.stats.maxHp; pd.st = this.stats.maxSt; pd.status = {};
    this.player.state = 'free'; this.player.iframes = 2;
    FX.clear();
    const cp = Hollow.respawnPoint();
    pd.hollow = 0;
    if (cp) {
      this.loadMap(cp.map, null, true);
      const P = this.player; P.x = cp.x; P.y = cp.y; P.hLevel = this.map.height(Math.floor(cp.x), Math.floor(cp.y)); P.gz = P.hLevel * LV; this.snapCamera();
      UI.location(MAPS[cp.map].name, 'The embers rekindle you…', false);
    } else {
      this.loadMap('emberwick', 'hearth', true);
      UI.location('Emberwick', 'The Hearthflame revives you…', false);
    }
    if (lost > 0) this.toast('You lost ' + lost + ' gold', '#ff8a8a');
    this.save();
  },
  onBossDefeated(b) {
    this.setFlag('grubnak_dead');
    this.slowT = 2.2;
    FX.flash('#ffffff', 0.7); FX.shake(9, 0.8);
    GameAudio.play('explosion'); GameAudio.setMusic('cave'); GameAudio.setCombat(false);
    UI.bossBar(null); this.boss = null;
    setTimeout(() => {
      UI.banner('VICTORY', 'Chief Grubnak Rotfang has fallen', '#ffd34a', true);
      const sh = Pickup.drop(b.x, b.y, Items.make('ember_shard')); sh.vz = 200;
      Pickup.drop(b.x, b.y, Items.makeUnique('rotfang_cleaver'));
      Pickup.drop(b.x, b.y, Items.rollLoot(this.pd.level + 1, 1.5));
      Pickup.drop(b.x, b.y, Items.make('potion_big_red'));
    }, 900);
  },
  bossTrigger() {
    if (this.flag('grubnak_dead') || this.boss) return;
    const b = new Enemy('grubnak', 22, 7.5, 4);
    this.boss = b;
    this.map.entities.push(b);
    b.state = 'chase'; b.cd = 2.5;
    GameAudio.setMusic('boss'); GameAudio.play('bossRoar');
    FX.shake(8, 0.8); FX.flash('#ff3a1a', 0.25);
    UI.bossIntro('Chief Grubnak Rotfang', 'Tyrant of the Den');
    UI.bossBar(b);
    FX.burst(22, 7.5, 10, 30, { col: ['#a89878', '#7a6a58'], sp: 4, vz: 120 });
  },
  heraldTrigger() {
    if (this.boss || this.flag('herald_dead')) return;
    if (!(Quests.isActive('mq4') && Quests.stage('mq4') >= 1)) {
      if (!this._sealNote || this.t - this._sealNote > 8) { this._sealNote = this.t; this.toast('The Ashen Gate is sealed by Hollow magic. It is silent… for now.', '#d0a0ff'); }
      return;
    }
    const b = new Enemy('herald', 16, 7.2, 7);
    this.boss = b; this.map.entities.push(b);
    b.state = 'chase'; b.cd = 2.2; b.face = Math.PI / 2;
    GameAudio.setMusic('boss'); GameAudio.play('bossRoar', { pitch: 0.7 }); GameAudio.play('teleport');
    FX.shake(9, 0.9); FX.flash('#ff6ae0', 0.35);
    for (let k = 0; k < 16; k++) FX.smoke(16 + U.rand(-1, 1), 7.2 + U.rand(-1, 1), 10, { col: '#3a1a3a', a: 0.7, size: 4, life: 1.4 });
    UI.bossIntro('The Ashen Herald', 'Voice of the Hollow King');
    UI.bossBar(b);
  },
  onHeraldDefeated(b) {
    this.setFlag('herald_dead');
    this.slowT = 2.4;
    FX.flash('#ffffff', 0.7); FX.shake(10, 0.9);
    GameAudio.play('explosion'); GameAudio.play('shatter'); GameAudio.setMusic(this.map.env.music); GameAudio.setCombat(false);
    UI.bossBar(null); this.boss = null;
    for (const e of this.map.entities) if (e instanceof Enemy && e.type === 'imp' && !e.dead) e.hurt(9999, 0, 0);
    setTimeout(() => {
      UI.banner('VICTORY', 'The Ashen Herald is unmade', '#ffd34a', true);
      Pickup.drop(b.x, b.y, Items.makeUnique('cinderfall'));
      Pickup.drop(b.x, b.y, Items.rollUnique(this.pd.level + 1) || Items.rollLoot(this.pd.level + 1, 2));
      Pickup.drop(b.x, b.y, Items.make('potion_big_red'));
      Pickup.drop(b.x, b.y, Items.make('gem_red'));
    }, 900);
  },
  onEnemyDeath(e) {
    if (e.type === 'husk' && Quests.at('sq_names', 0) && this.countItem('grey_locket') < 5 && Math.random() < 0.5) { const d = Pickup.drop(e.x, e.y, Items.make('grey_locket')); d.vz = 120; }
    if (e.type === 'snake_eye' && !e.arena && Quests.isActive('sq_claim') && this.countItem('claim_deed') < 1) { const d = Pickup.drop(e.x, e.y, Items.make('claim_deed')); d.vz = 160; this.toast('Snake-Eye dropped a folded deed!', '#ffd34a'); }
    if (e.type === 'archer' && Quests.isActive('sq_strings') && this.countItem('lute_string') < 3 && Math.random() < 0.75) Pickup.drop(e.x, e.y, Items.make('lute_string'));
  },

  // ------------------------------------------------------------ time
  hour() { return this.pd.time; },
  nightK() {
    if (this.map && (this.map.env.indoor || this.map.env.dark)) return 0;
    const h = this.pd.time;
    if (h >= 20.5 || h < 4.8) return 1;
    if (h >= 18.6) return U.smooth((h - 18.6) / 1.9);
    if (h < 6.6) return 1 - U.smooth((h - 4.8) / 1.8);
    return 0;
  },
  ambientColor() {
    const env = this.map.env;
    if (env.dark || env.indoor) return env.ambient;
    if (env.tint) { const a = U.hexToRgb(this.timeAmbient()), b = U.hexToRgb(env.tint); return U.rgbToHex(a[0] * b[0] / 255, a[1] * b[1] / 255, a[2] * b[2] / 255); }
    return this.timeAmbient();
  },
  timeAmbient() {
    const h = this.pd.time;
    const K = [[0, '#5a64a8'], [4.8, '#5a64a8'], [5.8, '#a080b0'], [6.6, '#ffc8b0'], [8, '#ffffff'], [17.4, '#ffffff'], [18.6, '#ffc890'], [19.6, '#c07a98'], [20.5, '#5a64a8'], [24, '#5a64a8']];
    for (let i = 0; i < K.length - 1; i++) if (h >= K[i][0] && h <= K[i + 1][0]) return U.mix(K[i][1], K[i + 1][1], (h - K[i][0]) / (K[i + 1][0] - K[i][0]));
    return '#ffffff';
  },

  // ------------------------------------------------------------ loop
  loop(now) {
    let dt = Math.min(0.05, (now - this.last) / 1000);
    this.last = now;
    this.fpsN++; this.fpsT += dt; if (this.fpsT >= 0.5) { this.fps = Math.round(this.fpsN / this.fpsT); this.fpsN = 0; this.fpsT = 0; }
    Input.pollGamepad();
    try {
      this.update(dt);
      this.render(dt);
    } catch (err) { console.error(err); }
    Input.endFrame();
    requestAnimationFrame((t) => this.loop(t));
  },
  update(rawDt) {
    this.t += rawDt;
    UI.update(rawDt);
    // menu hotkeys
    if (!this.title && this.started) {
      if (Input.pressed('pause')) { if (UI.anyOpen()) UI.closeAll(); else UI.openMenu('system'); }
      if (Input.pressed('inventory')) UI.toggleMenu('inventory');
      if (Input.pressed('quests')) UI.toggleMenu('quests');
      if (Input.pressed('character')) UI.toggleMenu('character');
      if (Input.pressed('map')) UI.toggleMenu('map');
    }
    // transitions
    if (this.trans) {
      const tr = this.trans;
      tr.t += rawDt;
      if (tr.phase === 'out' && tr.t >= tr.dur) {
        if (tr.sleep) {
          const pd = this.pd;
          pd.day++; pd.time = 7; pd.hp = this.stats.maxHp; pd.st = this.stats.maxSt; pd.status = {};
          this.toast('You wake feeling rested. Day ' + pd.day, '#ffe8a0');
          GameAudio.play('heal');
          this.save();
        } else { FX.clear(); this.loadMap(tr.to, tr.spawn); this.save(); }
        tr.phase = 'in'; tr.t = 0;
      } else if (tr.phase === 'in' && tr.t >= tr.dur) this.trans = null;
    }
    if (UI.pausesGame() && !this.title) return;
    // hitstop
    if (this.freezeT > 0) { this.freezeT -= rawDt; FX.update(rawDt * 0.15); return; }
    let dt = rawDt * this.timeScale;
    if (this.slowT > 0) { this.slowT -= rawDt; dt *= 0.3; }
    const pd = this.pd, m = this.map;
    // time of day
    if (!m.env.indoor && !m.env.dark || true) { pd.time += dt / 30; if (pd.time >= 24) { pd.time -= 24; if (!this.title) pd.day++; } }
    if (this.started) pd.playTime += dt;
    // buffs
    let changed = false;
    for (let i = pd.buffs.length - 1; i >= 0; i--) { pd.buffs[i].t -= dt; if (pd.buffs[i].t <= 0) { this.toast(pd.buffs[i].name + ' wore off', '#a0a0c0'); pd.buffs.splice(i, 1); changed = true; } }
    if (changed) this.calcStats();
    // status effects on player
    const P = this.player;
    if (pd.status.poison > 0 && P.state !== 'dead') { pd.status.poison -= dt; pd.hp -= this.stats.maxHp * 0.02 * dt; if (Math.random() < 0.2) FX.P('pix', P.x, P.y, 14, { vz: 15, g: 0, life: 0.6, col: '#7ae04a' }); if (pd.hp <= 1) pd.hp = 1; }
    if (pd.status.burn > 0 && P.state !== 'dead') { pd.status.burn -= dt; pd.hp -= this.stats.maxHp * 0.03 * dt; if (Math.random() < 0.4) FX.ember(P.x, P.y, 10); if (pd.hp <= 1) pd.hp = 1; }
    if (this.title) { this.titleUpdate(dt); FX.update(dt); this.ambientFX(dt); return; }
    // entities
    for (const e of m.entities) e.update(dt, m);
    if (m.id === 'coliseum') Arena.update(dt);
    Hollow.update(dt);
    this.separate(m);
    for (let i = m.entities.length - 1; i >= 0; i--) if (m.entities[i].remove) m.entities.splice(i, 1);
    // spawners
    for (const s of m.spawnerList) this.runSpawner(s, dt, false);
    // ore regrow
    if (this.regrowList) for (let i = this.regrowList.length - 1; i >= 0; i--) { const r = this.regrowList[i]; if (pd.playTime > r.p.regrowAt) { r.map.replaceProp(r.p, r.p.origType || 'ore'); r.p.mine = r.p.origMine || 'iron_ore'; r.p.hits = undefined; this.regrowList.splice(i, 1); } }
    // exits
    if (!this.trans && !this.cutscene && P.state !== 'dead') {
      for (const ex of m.exits) if (P.x > ex.x0 && P.x < ex.x1 && P.y > ex.y0 && P.y < ex.y1) { this.changeMap(ex.to, ex.spawn, ex.label); break; }
      for (const tr of m.triggers) if (P.x > tr.x0 && P.x < tr.x1 && P.y > tr.y0 && P.y < tr.y1) { if (tr.id === 'boss_arena') this.bossTrigger(); if (tr.id === 'herald_arena') this.heraldTrigger(); if (tr.id === 'throne') Hollow.knightTrigger(); }
    }
    // combat music
    const engaged = m.entities.some((e) => e instanceof Enemy && !e.dead && (e.state === 'chase' || e.state === 'windup' || e.state === 'attack') && Math.hypot(e.x - P.x, e.y - P.y) < 12);
    if (engaged !== this.engaged) { this.engaged = engaged; GameAudio.setCombat(engaged); }
    FX.update(dt);
    this.ambientFX(dt);
    this.hurtA = Math.max(0, this.hurtA - rawDt * 1.5);
    this.stamFlash = Math.max(0, this.stamFlash - rawDt);
  },
  // soft body separation so characters don't stand inside each other
  separate(m) {
    const list = m.entities.filter((e) => (e === this.player || e instanceof NPC || e instanceof Enemy) && !e.dead && !e.hidden && !e.fly && e.z < 6);
    for (let i = 0; i < list.length; i++) {
      const a = list[i];
      for (let j = i + 1; j < list.length; j++) {
        const b = list[j];
        const dx = b.x - a.x, dy = b.y - a.y, min = a.r + b.r - 0.04;
        if (Math.abs(dx) > min || Math.abs(dy) > min) continue;
        const d = Math.hypot(dx, dy);
        if (d >= min) continue;
        const nx = d > 1e-4 ? dx / d : 1, ny = d > 1e-4 ? dy / d : 0;
        const push = min - d;
        // NPCs stand their ground; enemies and the player share the push
        const aw = a instanceof NPC ? 0 : b instanceof NPC ? 1 : (a.T && a.T.boss) ? 0.1 : (b.T && b.T.boss) ? 0.9 : 0.5;
        if (aw > 0) m.move(a, -nx * push * aw, -ny * push * aw);
        if (aw < 1) m.move(b, nx * push * (1 - aw), ny * push * (1 - aw));
      }
    }
  },
  titleUpdate(dt) {
    const P = this.player;
    P.x += dt * 0.35; P.y -= dt * 0.12;
    if (P.x > 34) { P.x = 14; P.y = 26; }
    for (const e of this.map.entities) if (e !== P) e.update(dt, this.map);
  },

  // ambient particles around the camera
  ambientFX(dt) {
    const m = this.map, cam = FX.cam, env = m.env;
    const night = this.nightK();
    const inView = (x, y, z = 0, pad = 20) => { const X = isoX(x, y) - cam.x, Y = isoY(x, y, z) - cam.y; return X > -pad && Y > -pad && X < cam.w + pad && Y < cam.h + pad; };
    const vis = this._visProps || [];
    for (const p of vis) {
      const d = p.def;
      if (p.kind === 'building') {
        if (p.smoke && Math.random() < dt * 2.2) FX.smoke(p.smoke.x, p.smoke.y, p.smoke.z + p.gz, { col: night > 0.5 ? '#7a7890' : '#d8d0e0' });
        continue;
      }
      if (d.tree && Math.random() < dt * 0.05 * (env.leaves || 0.3)) FX.leaf(p.x + U.rand(-0.6, 0.6), p.y + U.rand(-0.6, 0.6), U.rand(24, 40), p.type === 'cherry' ? U.pick(['#ffb0d2', '#ffe0ee', '#e47cb0']) : p.type === 'autumn' ? U.pick(['#f4a440', '#dc7428']) : d.leaves || U.pick(['#64bd52', '#41984a', '#a0e06a']));
      if (p.type === 'cherry' && Math.random() < dt * 0.5) FX.leaf(p.x + U.rand(-0.8, 0.8), p.y + U.rand(-0.8, 0.8), U.rand(20, 36), U.pick(['#ffb0d2', '#ffe0ee', '#ffffff']));
      if (d.fire) {
        const fz = d.fire.z + p.gz;
        const big = p.id === 'hearthflame' ? (this.flag('hearth_restored') ? 2 : 0.5) : 1;
        if (Math.random() < dt * 8 * big * (d.fire.size < 0.5 ? 0.15 : 1)) FX.ember(p.x + (d.fire.ox || 0), p.y + (d.fire.oy || 0), fz + 6, d.fire.cols ? { cols: d.fire.cols.slice(1) } : undefined);
        if (Math.random() < dt * (p.type === 'brazier' || p.type === 'soulbrazier' ? 1.5 : 3) * (d.fire.size < 0.5 ? 0.08 : 1)) FX.smoke(p.x, p.y + (d.fire.oy || 0), fz + 12, { col: '#5a5068', a: 0.35, size: 2 });
      }
      if (p.type === 'forge' && Math.random() < dt * 4) FX.ember(p.x, p.y, 20);
      if (p.type === 'forge' && Math.random() < dt * 1.5) FX.smoke(p.x + 0.2, p.y - 0.3, 46, { col: '#4a4458', a: 0.5 });
      if (d.steam && Math.random() < dt * 4) FX.steam(p.x + U.rand(-0.2, 0.2), p.y, 10);
      if (d.glint && Math.random() < dt * 0.8) FX.star(p.x + U.rand(-0.35, 0.35), p.y + U.rand(-0.35, 0.35), U.rand(3, 16), '#ffffff', 0.45, 2);
      if (p.def.light && p.type.startsWith('crystal') && Math.random() < dt * 0.6) FX.P('pix', p.x + U.rand(-0.3, 0.3), p.y + U.rand(-0.3, 0.3), U.rand(4, 20), { vz: 8, g: 0, life: 1.5, col: d.light.color, glow: true });
      if (p.type === 'glowshroom' || p.type === 'giantshroom') if (Math.random() < dt * 0.4) FX.P('pix', p.x + U.rand(-0.3, 0.3), p.y + U.rand(-0.3, 0.3), U.rand(4, 30), { vz: 6, g: 0, life: 2, col: '#9ff6ff', glow: true });
    }
    // fireflies
    const ffRate = (env.fireflies || 0) * (night * 1.0 + (env.rays ? 0.15 : 0));
    if (ffRate > 0 && Math.random() < dt * ffRate * 3) {
      const x = U.rand(0, m.w), y = U.rand(0, m.h);
      const P = this.player;
      const fx = P.x + U.rand(-12, 12), fy = P.y + U.rand(-12, 12);
      const i = Math.floor(fx), j = Math.floor(fy);
      if (m.walkableTile(i, j) && inView(fx, fy)) FX.firefly(fx, fy);
    }
    // desert: tumbleweeds bouncing along with the wind, and dust swirls
    if (env.tumble && Math.random() < dt * 0.35 * env.tumble) {
      const P = this.player, x = P.x - 9 + U.rand(-2, 2), y = P.y + U.rand(-7, 7);
      if (m.walkableTile(Math.floor(x), Math.floor(y))) FX.P('tumble', x, y, 0, { vx: U.rand(1.6, 2.6), vy: U.rand(-0.6, 0.2), vz: 40, g: 300, life: U.rand(7, 10), size: U.rand(3, 4.5), col: '#a07a40', ph: Math.random() * 6 });
    }
    if (env.tumble && Math.random() < dt * 1.5) { const P = this.player; FX.P('pix', P.x + U.rand(-10, 10), P.y + U.rand(-10, 10), U.rand(2, 12), { vx: U.rand(0.8, 1.6), vy: U.rand(-0.3, 0.3), vz: U.rand(-1, 3), g: 0, life: U.rand(1.5, 3), col: U.pick(['#e8c890', '#d4a870', '#f4e0b0']) }); }
    // falling ash and rising lava embers
    if (env.ashfall && Math.random() < dt * 14 * env.ashfall) {
      const P = this.player; const x = P.x + U.rand(-10, 10), y = P.y + U.rand(-10, 10);
      if (Math.random() < 0.85) FX.P('leaf', x, y, U.rand(40, 70), { vx: U.rand(0.1, 0.5), vy: U.rand(-0.1, 0.2), vz: -U.rand(5, 9), g: 0, life: U.rand(4, 6), col: U.pick(['#8a8088', '#a8a0a4', '#6a6268', '#c8c0c4']), ph: Math.random() * 6, drag: 0 });
      else FX.P('ember', x, y, U.rand(30, 60), { vx: U.rand(0.2, 0.6), vy: U.rand(-0.2, 0.2), vz: -U.rand(4, 8), g: 0, drag: 0, life: U.rand(2, 4), col: U.pick(['#ff8a2a', '#ffc04a']), glow: true });
    }
    if (this.map.water.length && this.map.water[0].lava !== undefined && Math.random() < dt * 6) {
      const w = U.pick(this.map.water);
      if (w.lava && inView(w.i + 0.5, w.j + 0.5)) { FX.ember(w.i + U.rand(0.2, 0.8), w.j + U.rand(0.2, 0.8), 0); if (Math.random() < 0.15) FX.smoke(w.i + 0.5, w.j + 0.5, 2, { col: '#4a3a3a', a: 0.4, size: 2 }); }
    }
    // fish jumping
    if (this.map.water.length && !this.map.water[0].lava && Math.random() < dt * 0.25) {
      const w = U.pick(this.map.water);
      if (inView(w.i + 0.5, w.j + 0.5)) { FX.splash(w.i + 0.5, w.j + 0.5); FX.P('pix', w.i + 0.5, w.j + 0.5, 0, { vz: 70, g: 200, life: 0.6, col: '#8ab0d0', size: 2 }); }
    }
    // dust motes in god rays
    if (env.rays && night < 0.5 && Math.random() < dt * 4) { const P = this.player; FX.P('pix', P.x + U.rand(-8, 8), P.y + U.rand(-8, 8), U.rand(10, 50), { vx: U.rand(0.1, 0.3), vy: U.rand(-0.1, 0.1), vz: U.rand(-2, 2), g: 0, life: U.rand(2, 4), col: '#fff4c0', glow: true }); }
  },

  // ------------------------------------------------------------ WAYPOINTS
  // Where should the player go next for the tracked quest? Crosses maps by
  // pointing at the exit that leads one step closer to the objective's map.
  MAP_LINKS: { emberwick: ['whisperwood', 'tavern', 'crypt', 'ashen', 'coppergulch'], tavern: ['emberwick'], whisperwood: ['emberwick', 'rotfang_den'], rotfang_den: ['whisperwood'], crypt: ['emberwick'], ashen: ['emberwick'], coppergulch: ['emberwick', 'coliseum'], coliseum: ['coppergulch'], greyfall: ['ashen', 'cinderhold'], cinderhold: ['greyfall'] },
  NPC_HOME: { grizzlewort: 'tavern', bogwort: 'tavern', snik: 'tavern', fizzwick: 'tavern', nettle: 'whisperwood', veyra: 'ashen', sprocket: 'ashen',
    tamsin: 'coppergulch', hargan: 'coppergulch', dorn: 'coppergulch', ottilie: 'coppergulch', brindle: 'coppergulch', zelda: 'coppergulch', kesh: 'coppergulch', gizmo: 'coliseum', snaggle: 'coliseum', brix: 'coliseum', wren: 'greyfall', pell: 'greyfall' },
  TARGET_MAP: { pib_cage: 'whisperwood', ring_spot: 'whisperwood', mittens: 'whisperwood', totem: 'whisperwood', hearthflame: 'emberwick', slime: 'whisperwood', wolf: 'whisperwood', camp: 'whisperwood', slime_king: 'whisperwood', grubnak: 'rotfang_den', iron_ore: 'whisperwood', glowcap: 'whisperwood', lute_string: 'whisperwood', ember_shard: 'rotfang_den',
    undead: 'crypt', warden: 'crypt', mittens2: 'crypt', grimtooth: 'whisperwood', skullcrusher: 'whisperwood', bowkill: 'whisperwood', herb: 'whisperwood', silver_ore: 'whisperwood', gem_any: 'whisperwood', slime_gel: 'whisperwood', pib_dig: 'whisperwood', gutz_banner: 'rotfang_den',
    herald: 'ashen', spire: 'ashen', scout_tag: 'ashen', cinder_core: 'ashen',
    bandit: 'coppergulch', snake_eye: 'coppergulch', gold_ore: 'coppergulch', scorpion_tail: 'coppergulch', crystal: 'rotfang_den', ashgate_open: 'ashen', beacon: 'greyfall', brazier: 'greyfall', greyknight: 'cinderhold', grey_locket: 'greyfall', moth_dust: 'greyfall', arena_bronze: 'coliseum', arena_silver: 'coliseum', arena_gold: 'coliseum', arena_grand: 'coliseum',
    invite_villager1: 'emberwick', invite_villager2: 'emberwick', invite_hobb: 'emberwick', apple: 'emberwick', cheese: 'emberwick' },
  nextHop(from, to) {
    if (from === to) return to;
    const prev = { [from]: null }, q = [from];
    while (q.length) { const m = q.shift(); for (const n of this.MAP_LINKS[m] || []) if (!(n in prev)) { prev[n] = m; q.push(n); } }
    if (!(to in prev)) return null;
    let cur = to;
    while (prev[cur] !== from) cur = prev[cur];
    return cur;
  },
  questWaypoint() {
    const pd = this.pd, m = this.map, P = this.player;
    const id = pd.tracked && Quests.isActive(pd.tracked) ? pd.tracked : null;
    if (!id) return null;
    let o = Quests.objectives(id).find((x) => !x.done);
    if (o && o.type === 'flag' && o.target.startsWith('arena_')) o = Object.assign({}, o, { type: 'talk', target: 'gizmo' });
    if (!o || o.type === 'flag') return null;
    let tmap = null, pt = null;
    const nearest = (list) => { let b = null, bd = 1e9; for (const e of list) { const d = Math.hypot(e.x - P.x, e.y - P.y); if (d < bd) { bd = d; b = e; } } return b; };
    if (o.type === 'talk') tmap = this.NPC_HOME[o.target] || 'emberwick';
    else if (o.type === 'enter') tmap = o.target;
    else tmap = this.TARGET_MAP[o.target] || m.id;
    if (tmap === m.id) {
      const ents = m.entities;
      if (o.type === 'talk') pt = ents.find((e) => e instanceof NPC && e.npcId === o.target && !e.hidden);
      else if (o.type === 'interact') {
        if (o.target.startsWith('invite_')) pt = ents.find((e) => e instanceof NPC && e.npcId === o.target.slice(7) && !e.hidden);
        else if (o.target === 'totem' || o.target === 'spire') pt = nearest(m.props.filter((p) => p.totem && (p.emit || 'totem') === o.target));
        else if (o.target === 'beacon') pt = nearest(m.props.filter((p) => p.type === 'beacon'));
        else if (o.target === 'brazier') pt = nearest(m.props.filter((p) => p.type === 'deadbrazier' && p.id && p.id.startsWith('eb_')));
        else if (o.target === 'ashgate_open') pt = m.props.find((p) => p.id === 'ashgate') ? { x: 16, y: 5 } : null;
        else if (o.target === 'scout_tag') pt = nearest(ents.filter((e) => e instanceof Spot && e.spotId.startsWith('tag_') && e.active()));
        else pt = ents.find((e) => e instanceof Spot && e.spotId === o.target && e.active()) || m.props.find((p) => p.id === o.target);
      } else if (o.type === 'kill') {
        const match = (e) => e instanceof Enemy && !e.dead && (e.type === o.target || (o.target === 'bandit' && e.type.startsWith('bandit')) || (o.target === 'camp' && e.spawner && e.spawner.camp) || (o.target === 'slime' && e.type.startsWith('slime') && e.type !== 'slime_king') || (o.target === 'wolf' && e.type.startsWith('wolf')) || (o.target === 'undead' && e.T.undead && !e.T.miniboss) || o.target === 'bowkill');
        pt = nearest(ents.filter(match));
        if (!pt) { const sp = (m.spawnerList || []).find((sp) => sp.type === o.target || (o.target === 'bandit' && sp.type.startsWith('bandit')) || (o.target === 'camp' && sp.camp) || (o.target === 'slime' && sp.type === 'slime') || (o.target === 'wolf' && sp.type === 'wolf')); if (sp) pt = { x: sp.x, y: sp.y }; }
        if (!pt && o.target === 'grubnak') pt = { x: 22, y: 9 };
        if (!pt && o.target === 'herald') pt = { x: 16, y: 9.5 };
        if (!pt && o.target === 'greyknight') pt = { x: 16.5, y: 8 };
      } else if (o.type === 'collect') {
        if (o.target === 'iron_ore' || o.target === 'silver_ore' || o.target === 'gold_ore') pt = nearest(m.props.filter((p) => p.mine === o.target));
        else if (o.target === 'crystal') pt = nearest(m.props.filter((p) => p.mine && p.type.startsWith('crystal')));
        else if (o.target === 'scorpion_tail') pt = nearest(ents.filter((e) => e instanceof Enemy && !e.dead && e.type === 'scorpion'));
        else if (o.target === 'gem_any') pt = nearest(m.props.filter((p) => p.mine && p.mine.startsWith('gem')));
        else if (o.target === 'herb') pt = nearest(ents.filter((e) => e instanceof Spot && e.o.item === 'herb' && e.active()));
        else if (o.target === 'slime_gel') pt = nearest(ents.filter((e) => e instanceof Enemy && !e.dead && e.type.startsWith('slime')));
        else if (o.target === 'apple' || o.target === 'cheese') pt = ents.find((e) => e instanceof NPC && e.npcId === 'quill');
        else if (o.target === 'grey_locket') pt = nearest(ents.filter((e) => e instanceof Enemy && !e.dead && e.type === 'husk'));
        else if (o.target === 'moth_dust') pt = nearest(ents.filter((e) => e instanceof Enemy && !e.dead && e.type === 'lantern_moth'));
        else if (o.target === 'cinder_core') pt = nearest(ents.filter((e) => e instanceof Enemy && !e.dead && ['cinder_golem', 'imp', 'scorch_beetle', 'lava_worm'].includes(e.type)));
        else if (o.target === 'glowcap') pt = nearest(ents.filter((e) => e instanceof Spot && e.o.item === 'glowcap' && e.active()));
        else if (o.target === 'lute_string') pt = nearest(ents.filter((e) => e instanceof Enemy && !e.dead && e.type === 'archer'));
        else pt = nearest(ents.filter((e) => e instanceof Pickup && e.pk === 'item' && e.data.id === o.target)) || (o.target === 'ember_shard' ? { x: 22, y: 9 } : null);
      }
      if (!pt) return null;
      return { x: pt.x, y: pt.y, label: o.label };
    }
    const hop = this.nextHop(m.id, tmap);
    const ex = hop && m.exits.find((e) => e.to === hop);
    if (!ex) return null;
    return { x: (ex.x0 + ex.x1) / 2, y: (ex.y0 + ex.y1) / 2, label: 'To ' + (MAPS[hop] ? MAPS[hop].name : hop), exit: true };
  },
  drawWaypoint(ctx, cam, time) {
    const w = this.waypoint;
    if (!w) return;
    const P = this.player;
    if (Math.hypot(w.x - P.x, w.y - P.y) < 1.3 && !w.exit) return;
    const X = isoX(w.x, w.y) - cam.x, Y = isoY(w.x, w.y, this.map.groundZ(w.x, w.y)) - cam.y - 34;
    const m = 18;
    const bob = Math.round(Math.sin(time * 5) * 2);
    if (X > m && X < cam.w - m && Y > m + 20 && Y < cam.h - m) {
      // on screen: bouncing marker above the target
      const y = Y + bob;
      Px.fillPoly(ctx, [[X - 6, y - 1], [X + 7, y - 1], [X + 0.5, y + 7]], '#170e22');
      Px.fillPoly(ctx, [[X - 4, y], [X + 5, y], [X + 0.5, y + 5]], '#ffd34a');
      ctx.fillStyle = '#fff4c0'; ctx.fillRect(X - 2, y, 2, 1);
      return;
    }
    // off screen: arrow on the screen edge pointing toward it
    const cx = cam.w / 2, cy = cam.h / 2;
    const ang = Math.atan2(Y - cy, X - cx);
    const ex = Math.cos(ang), ey = Math.sin(ang);
    const k = Math.min((cam.w / 2 - m) / Math.abs(ex || 1e-6), (cam.h / 2 - m - 6) / Math.abs(ey || 1e-6));
    let ax = cx + ex * k, ay = cy + ey * k;
    // keep clear of the HUD panels (minimap/tracker top-right, bars top-left)
    const cr = this.canvas.getBoundingClientRect(), sx = this.canvas.width / cr.width, sy = this.canvas.height / cr.height;
    for (const sel of ['#hud-tr', '#hud-tl', '#topbtns']) {
      const el = document.querySelector(sel); if (!el) continue;
      const r = el.getBoundingClientRect(); if (!r.width) continue;
      const x0 = (r.left - cr.left) * sx - 8, x1 = (r.right - cr.left) * sx + 8, y0 = (r.top - cr.top) * sy - 8, y1 = (r.bottom - cr.top) * sy + 10;
      if (ax > x0 && ax < x1 && ay > y0 && ay < y1) { if (ey < -0.3 || ay < y1 - 4) { ay = y1 + 2; } else ax = ax > cam.w / 2 ? x0 - 2 : x1 + 2; }
    }
    const pulse = 1 + 0.15 * Math.sin(time * 6);
    const tip = [ax + ex * 8 * pulse, ay + ey * 8 * pulse], l = [ax - ey * 6 - ex * 3, ay + ex * 6 - ey * 3], r = [ax + ey * 6 - ex * 3, ay - ex * 6 - ey * 3];
    Px.fillPoly(ctx, [[tip[0] + ex * 2, tip[1] + ey * 2], [l[0] - ey * 2 - ex * 2, l[1] + ex * 2 - ey * 2], [r[0] + ey * 2 - ex * 2, r[1] - ex * 2 - ey * 2]], '#170e22');
    Px.fillPoly(ctx, [tip, l, r], '#ffd34a');
    if (w.exit) Px.text(ctx, w.label.toUpperCase(), U.clamp(ax - ex * 14, 30, cam.w - 30), U.clamp(ay - ey * 14 - 3, 10, cam.h - 12), '#ffe8a0', { align: 'center', outline: '#170e22' });
  },
  drawExits(ctx, cam, time) {
    const P = this.player;
    for (const ex of this.map.exits) {
      if (ex.door) continue;
      const cx = U.clamp(P.x, ex.x0 + 0.3, ex.x1 - 0.3), cy = U.clamp(P.y, ex.y0 + 0.3, ex.y1 - 0.3);
      const mx = (ex.x0 + ex.x1) / 2, my = (ex.y0 + ex.y1) / 2;
      const d = Math.hypot(mx - P.x, my - P.y);
      if (d > 11) continue;
      // outward direction = away from map center
      const ox = mx - this.map.w / 2, oy = my - this.map.h / 2;
      const outA = Math.abs(ox) > Math.abs(oy) ? (ox > 0 ? 0 : Math.PI) : (oy > 0 ? Math.PI / 2 : -Math.PI / 2);
      const fx = Math.cos(outA), fy = Math.sin(outA);
      // chevrons marching outward along the ground
      const a = U.clamp(1.2 - d / 10, 0.25, 1);
      for (let k = 0; k < 3; k++) {
        const t = ((time * 0.8 + k / 3) % 1);
        const wx = mx - fx * (2.6 - t * 2.2), wy = my - fy * (2.6 - t * 2.2);
        const X = isoX(wx, wy) - cam.x, Y = isoY(wx, wy, this.map.groundZ(wx, wy)) - cam.y;
        const sa = screenAngle(outA), c = Math.cos(sa), s = Math.sin(sa);
        ctx.globalAlpha = a * Math.sin(t * Math.PI);
        const P1 = [X + c * 5, Y + s * 5], P2 = [X - c * 2 - s * 6, Y - s * 2 + c * 6], P3 = [X - c * 2 + s * 6, Y - s * 2 - c * 6];
        Px.fillPoly(ctx, [P1, P2, [X, Y], P3], '#ffe8a0');
      }
      ctx.globalAlpha = 1;
      const lx = mx - fx * 2.4, ly = my - fy * 2.4;
      const LX = isoX(lx, ly) - cam.x, LY = isoY(lx, ly, this.map.groundZ(lx, ly)) - cam.y - 18 + Math.round(Math.sin(time * 3) * 1.5);
      Px.text(ctx, ex.label.toUpperCase(), LX, LY, '#ffffff', { align: 'center', outline: '#170e22', scale: d < 5 ? 2 : 1 });
    }
  },

  // ------------------------------------------------------------ RENDER
  render(dt) {
    const ctx = this.ctx, cam = FX.cam, m = this.map, P = this.player;
    if (!m) return;
    // camera
    const lead = P.state === 'free' && Input.moveVec()[0] !== 0 ? 1 : 0;
    const tx = isoX(P.x, P.y) - cam.w / 2 + Math.cos(screenAngle(P.face)) * 14 * lead;
    const ty = isoY(P.x, P.y, P.gz) - cam.h / 2 - 12 + Math.sin(screenAngle(P.face)) * 8 * lead;
    this.camFX = U.damp(this.camFX, tx, 6, dt); this.camFY = U.damp(this.camFY, ty, 6, dt);
    const [sx, sy] = FX.shakeOffset();
    cam.x = Math.round(this.camFX) + sx; cam.y = Math.round(this.camFY) + sy;
    const time = this.t;
    const night = this.nightK();
    // background
    if (m.env.sky) Render.drawSky(ctx, cam, this.pd.time, time, night, m.env.skyCols);
    else { ctx.fillStyle = m.env.dark ? '#05030a' : '#120a10'; ctx.fillRect(0, 0, cam.w, cam.h); }
    // ground
    const g = m.ground;
    const gx = cam.x + g.ox, gy = cam.y + g.oy;
    const sx0 = Math.max(0, gx), sy0 = Math.max(0, gy);
    const sw = Math.min(g.canvas.width - sx0, cam.w - (sx0 - gx)), sh = Math.min(g.canvas.height - sy0, cam.h - (sy0 - gy));
    if (sw > 0 && sh > 0) ctx.drawImage(g.canvas, sx0, sy0, sw, sh, sx0 - gx, sy0 - gy, sw, sh);
    Terrain.drawWaterFX(ctx, m.water, cam.x, cam.y, cam.w, cam.h, time);
    const pushers = m.entities.filter((e) => (e === P || e instanceof NPC || e instanceof Enemy) && Math.abs(e.x - P.x) < 14);
    Terrain.drawTufts(ctx, m.tufts, cam.x, cam.y, cam.w, cam.h, time, m.env.wind || 1, pushers);
    FX.drawGround(ctx);
    const grey = !!m.env.grey;
    if (grey) Hollow.greyPass(ctx, cam);
    // visible props
    const vis = [];
    const pad = 8;
    for (const p of m.props) {
      if (p.sx1 - cam.x < -pad || p.sx0 - cam.x > cam.w + pad || p.sy1 - cam.y < -pad || p.sy0 - cam.y > cam.h + pad) continue;
      vis.push(p);
    }
    this._visProps = vis;
    // shadows
    for (const p of vis) {
      const s = p.def.shadow; if (!s) continue;
      Render.drawShadow(ctx, isoX(p.x, p.y) - cam.x, isoY(p.x, p.y, p.gz) - cam.y + 1, s.rx, s.ry);
    }
    if (m.env.sky && night < 0.95) Render.cloudShadows(ctx, cam, time, 1 - night);
    for (const e of m.entities) {
      if (e.hidden) continue;
      const [rx, ry] = e.shadowSize();
      if (rx <= 0) continue;
      const X = isoX(e.x, e.y) - cam.x, Y = isoY(e.x, e.y, e.gz) - cam.y;
      if (X < -30 || Y < -30 || X > cam.w + 30 || Y > cam.h + 30) continue;
      Render.drawShadow(ctx, X, Y, rx, ry);
    }
    if (this.boss && this.boss.leaping) {
      const lt = this.boss.leapTarget; const X = isoX(lt.x, lt.y) - cam.x, Y = isoY(lt.x, lt.y, 0) - cam.y;
      const a = 0.4 + 0.3 * Math.sin(time * 20);
      ctx.globalAlpha = a; Px.ellipseRing(ctx, X, Y, 40, 20, 2, '#ff3a3a'); Px.ellipse(ctx, X, Y, 30, 15, 'rgba(255,40,40,0.25)'); ctx.globalAlpha = 1;
    }
    // collect + sort drawables
    const objs = [];
    for (const p of vis) objs.push(p);
    for (const c of m.columns) {
      if (c.sx1 - cam.x < -2 || c.sx0 - cam.x > cam.w + 2 || c.sy1 - cam.y < -2 || c.sy0 - cam.y > cam.h + 140) continue;
      objs.push(c);
    }
    for (const e of m.entities) {
      if (e.hidden) continue;
      const X = isoX(e.x, e.y), Y = isoY(e.x, e.y, e.gz + e.z);
      if (X - cam.x < -60 || X - cam.x > cam.w + 60 || Y - cam.y < -80 || Y - cam.y > cam.h + 40) continue;
      const b = e.sortBox();
      b.ent = e; b.sx0 = X - 20; b.sx1 = X + 20; b.sy0 = Y - e.height - 20; b.sy1 = Y + 6;
      b.minZ = e.gz; b.maxZ = e.gz + e.z + e.height;
      objs.push(b);
    }
    const sorted = Render.sortObjs(objs);
    const fires = [];
    for (const o of sorted) {
      if (o.ent) { const e = o.ent; e.draw(ctx, Math.round(isoX(e.x, e.y) - cam.x), Math.round(isoY(e.x, e.y, e.gz) - cam.y)); continue; }
      if (o.kind === 'column') { ctx.drawImage(grey ? Hollow.spriteFor(o, o.spr.canvas) : o.spr.canvas, isoX(o.i, o.j) - cam.x - o.spr.ax, isoY(o.i, o.j, 0) - cam.y - o.spr.ay); continue; }
      const p = o, s = p.spr;
      let X = Math.round(isoX(p.x, p.y) - cam.x), Y = Math.round(isoY(p.x, p.y, p.gz + (p.def.hang || 0) + (p.def.wall || 0)) - cam.y);
      if (p.def.sway) X += Math.round(Math.sin(time * 2 + p.x) * 0.6);
      ctx.drawImage(grey ? Hollow.spriteFor(p, s.canvas) : s.canvas, X - s.ax, Y - s.ay);
      if (s.front) ctx.drawImage(grey ? Hollow.spriteFor(p, s.front) : s.front, X - s.ax, Y - s.ay);
      if (p.def.special === 'laundry') this.drawLaundry(ctx, X, Y, time);
      if (p.def.special === 'banner') this.drawBanner(ctx, X, Y, time, p);
      if (p.def.fire) fires.push(p);
      if (p.totem && p.hits > 0) { ctx.fillStyle = '#ff3a3a'; ctx.fillRect(X - 6, Y - (p.emit === 'spire' ? 60 : 44), 12 * (p.hp / (p.maxHp || 3)), 2); }
    }
    // non-glow particles
    FX.drawParts(ctx, false);
    Hollow.drainPass(ctx, cam);
    // ---- lighting
    const lights = [];
    if (night > 0.02 || m.env.dark || m.env.indoor || m.env.tint) {
      for (const L of m.lights) lights.push(L);
      for (const p of vis) {
        const L = p.def.light;
        if (p.kind === 'building') { if (night > 0.1) lights.push({ x: p.x + p.w * 0.3, y: p.y + p.d * 0.6, z: 14, r: 70, col: '#ffb85a', a: 0.55 * night }); continue; }
        if (!L) continue;
        let a = L.a; if (L.night) a *= Math.max(night, m.env.indoor ? 1 : 0);
        let r = L.r;
        if (p.id === 'hearthflame') { const big = this.flag('hearth_restored'); r *= big ? 1.5 : 0.6; a *= big ? 1 : 0.6; }
        if (a > 0.02) lights.push({ x: p.x, y: p.y, z: L.z + p.gz, r, col: L.color, a, flicker: L.flicker, glow: 0.4, glowR: r * 0.3 });
      }
      for (const e of m.entities) { if (e.light) { const L = e.light(); if (L) lights.push(L); } if (e instanceof Projectile && e.pk === 'fireball') lights.push({ x: e.x, y: e.y, z: e.z, r: 40, col: '#ff8a2a', a: 0.9 }); }
      const pr = m.env.dark ? 130 : m.env.indoor ? 0 : 60 * night + (m.env.tint ? 30 : 0);
      if (pr > 0) lights.push({ x: P.x, y: P.y, z: P.gz + 14, r: pr, col: m.env.dark ? '#ffd8a0' : '#c8d0ff', a: m.env.dark ? 0.95 : 0.5 });
      const LL = Hollow.lanternLight(); if (LL) lights.push(LL);
      FX.collectLights(lights);
      FX.renderLighting(ctx, this.ambientColor(), lights, time);
    } else if (!m.env.dark && !m.env.indoor) {
      const amb = this.ambientColor();
      if (amb !== '#ffffff') { ctx.save(); ctx.globalCompositeOperation = 'multiply'; ctx.fillStyle = amb; ctx.fillRect(0, 0, cam.w, cam.h); ctx.restore(); }
    }
    // ---- emissive layer
    if (m.env.sky) Render.drawStars(ctx, cam, night * 0.9, time);
    if (night > 0.05) {
      ctx.globalAlpha = Math.min(1, night * 1.1) * (0.85 + 0.15 * Math.sin(time * 3));
      for (const p of vis) if (p.kind === 'building' && p.spr.lit) ctx.drawImage(p.spr.lit, Math.round(isoX(p.x, p.y) - cam.x - p.spr.ax), Math.round(isoY(p.x, p.y, p.gz) - cam.y - p.spr.ay));
      ctx.globalAlpha = 1;
      // lamp glows
      for (const p of vis) if (p.type === 'lamp') { const X = Math.round(isoX(p.x, p.y) - cam.x), Y = Math.round(isoY(p.x, p.y, p.gz) - cam.y); ctx.globalAlpha = night; ctx.fillStyle = '#fff4c0'; ctx.fillRect(X - 1, Y - 25, 3, 5); ctx.globalAlpha = 1; }
    }
    for (const p of fires) {
      const f = p.def.fire;
      const X = Math.round(isoX(p.x + (f.ox || 0), p.y + (f.oy || 0)) - cam.x), Y = Math.round(isoY(p.x + (f.ox || 0), p.y + (f.oy || 0), p.gz + f.z) - cam.y);
      let size = f.size;
      if (p.id === 'hearthflame') size *= this.flag('hearth_restored') ? 1.6 : 0.55 + 0.1 * Math.sin(time * 9);
      Render.drawFlame(ctx, X, Y, size, time, p.x * 7 + p.y, f.cols);
    }
    FX.renderGlow(ctx, lights, night + (m.env.dark ? 0.6 : 0) + (m.env.indoor ? 0.3 : 0));
    FX.drawGhosts(ctx);
    FX.drawSmears(ctx);
    FX.drawParts(ctx, true);
    // x-ray silhouette for the player when occluded
    if (P.state !== 'dead') {
      const { view, flip } = viewOf(P.face);
      const spr = Sprites.humanoid(P.look(), view, P.anim || 'idle', 0);
      Sprites.blit(ctx, spr, Math.round(isoX(P.x, P.y) - cam.x), Math.round(isoY(P.x, P.y, P.gz + P.z) - cam.y), flip, '#b8d8ff', 0.22);
    }
    // in-world UI
    this.drawWorldUI(ctx, cam, time);
    // overlays
    if (m.env.rays && night < 0.6) FX.drawGodRays(ctx, (1 - night) * m.env.rays, time);
    if (m.env.fog) this.drawFog(ctx, cam, time, m.env.fog);
    if (m.env.rain) FX.drawRain(ctx, m.env.rain, dt, time);
    FX.drawVignette(ctx, m.env.dark ? 0.75 : m.env.indoor ? 0.5 : 0.32 + night * 0.25);
    if (this.hurtA > 0) { ctx.save(); ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = this.hurtA; FX.drawVignette(ctx, 1); ctx.fillStyle = 'rgba(200,0,30,0.25)'; ctx.fillRect(0, 0, cam.w, cam.h); ctx.restore(); }
    if (this.pd.hp < this.stats.maxHp * 0.25 && P.state !== 'dead' && !this.title) { ctx.globalAlpha = 0.25 + 0.15 * Math.sin(time * 6); ctx.fillStyle = 'rgba(160,0,20,0.35)'; ctx.fillRect(0, 0, cam.w, 3); ctx.fillRect(0, cam.h - 3, cam.w, 3); ctx.fillRect(0, 0, 3, cam.h); ctx.fillRect(cam.w - 3, 0, 3, cam.h); ctx.globalAlpha = 1; }
    if (!this.title) { Arena.drawHUD(ctx, cam); Hollow.drawHUD(ctx, cam); }
    FX.drawFlash(ctx);
    if (this.trans) {
      const tr = this.trans;
      const k = tr.phase === 'out' ? tr.t / tr.dur : 1 - tr.t / tr.dur;
      this.drawWipe(ctx, cam, U.clamp(k, 0, 1));
    }
    if (this.settings.fps) Px.text(ctx, this.fps + ' FPS  P' + FX.count(), 4, cam.h - 8, '#ffffff', { outline: '#000000' });
  },
  drawWipe(ctx, cam, k) {
    // pixel diamond wipe
    const s = 16;
    ctx.fillStyle = '#0a0612';
    for (let y = 0; y < cam.h + s; y += s) for (let x = 0; x < cam.w + s; x += s) {
      const d = ((x / cam.w) + (y / cam.h)) / 2;
      const r = U.clamp(k * 2 - d * 0.9, 0, 1) * s * 0.75;
      if (r <= 0) continue;
      Px.fillPoly(ctx, [[x, y - r], [x + r, y], [x, y + r], [x - r, y]]);
    }
  },
  drawFog(ctx, cam, time, amt) {
    if (!this._fog) {
      const c = document.createElement('canvas'); c.width = 128; c.height = 64;
      const g = c.getContext('2d'); const grd = g.createRadialGradient(64, 32, 4, 64, 32, 62);
      grd.addColorStop(0, 'rgba(220,235,255,0.6)'); grd.addColorStop(1, 'rgba(220,235,255,0)');
      g.setTransform(1, 0, 0, 0.5, 0, 16); g.fillStyle = grd; g.fillRect(0, 0, 128, 128); this._fog = c;
    }
    ctx.globalAlpha = 0.18 * amt * (1 - this.nightK() * 0.5);
    for (let i = 0; i < 6; i++) {
      const W = cam.w + 300, H = cam.h + 200;
      const x = (((i * 211 + time * (6 + i)) - cam.x * 1.1) % W + W) % W - 150;
      const y = (((i * 157) - cam.y * 1.1) % H + H) % H - 100;
      ctx.drawImage(this._fog, Math.round(x), Math.round(y), 300, 120);
    }
    ctx.globalAlpha = 1;
  },
  drawLaundry(ctx, X, Y, t) {
    const cols = ['#e05a5a', '#5a8ae0', '#f4ecd8', '#e0c040', '#7ac05a'];
    for (let k = 0; k < 5; k++) {
      const u = (k + 0.5) / 5;
      const x = X + U.lerp(-1.2, 1.2, u) * 16, y = Y + U.lerp(-1.2, 1.2, u) * 8 - 21;
      const sway = Math.round(Math.sin(t * 3 + k) * 1.5);
      ctx.fillStyle = cols[k]; ctx.fillRect(Math.round(x) - 2 + sway, Math.round(y) + 1, 5, 6 + (k % 2) * 2);
      ctx.fillStyle = U.shade(cols[k], -0.25); ctx.fillRect(Math.round(x) + 2 + sway, Math.round(y) + 1, 1, 6 + (k % 2) * 2);
    }
  },
  drawBanner(ctx, X, Y, t, p) {
    const col = p.bcol || (p.v % 2 ? '#c42a2a' : '#2a5ab0');
    for (let k = 0; k < 9; k++) {
      const w = Math.round(Math.sin(t * 4 - k * 0.6) * 1.5);
      ctx.fillStyle = k === 0 ? U.shade(col, -0.3) : col;
      ctx.fillRect(X + 1 + k, Y - 40 + w, 1, 14 - Math.floor(k / 3));
      if (k > 1 && k < 6) { ctx.fillStyle = '#ffd34a'; ctx.fillRect(X + 1 + k, Y - 34 + w, 1, 2); }
    }
  },
  drawWorldUI(ctx, cam, time) {
    const m = this.map, P = this.player;
    // NPC markers + barks
    for (const e of m.entities) {
      if (e instanceof NPC && !e.hidden) {
        const X = Math.round(isoX(e.x, e.y) - cam.x), Y = Math.round(isoY(e.x, e.y, e.gz + e.z) - cam.y);
        const mk = e.caged ? null : Quests.markerFor(e.npcId);
        if (mk) {
          const b = Math.round(Math.sin(time * 4 + e.id) * 2);
          Px.text(ctx, mk, X + 1, Y - 36 + b, mk === '!' ? '#ffd34a' : '#8ad0ff', { scale: 2, outline: '#170e22', align: 'center' });
        }
        if (e.barkShow > 0 && e.bark && Math.hypot(e.x - P.x, e.y - P.y) < 7) this.drawBubble(ctx, X, Y - (mk ? 46 : 34), e.bark, Math.min(1, e.barkShow));
      }
      if (e instanceof Enemy && !e.dead && !e.T.boss && (e.hp < e.maxHp || e.state === 'chase')) {
        const X = Math.round(isoX(e.x, e.y) - cam.x), Y = Math.round(isoY(e.x, e.y, e.gz + e.z) - cam.y) - e.height - 8;
        const w = e.T.elite ? 24 : 14;
        ctx.fillStyle = '#170e22'; ctx.fillRect(X - w / 2 - 1, Y - 1, w + 2, 4);
        ctx.fillStyle = '#5a1a2a'; ctx.fillRect(X - w / 2, Y, w, 2);
        ctx.fillStyle = e.T.elite ? '#ff8a2a' : '#ff4a5a'; ctx.fillRect(X - w / 2, Y, Math.ceil(w * Math.max(0, e.hp / e.maxHp)), 2);
        if (e.lvl > this.pd.level + 1 || e.T.elite) Px.text(ctx, (e.T.elite ? '* ' : '') + 'LV' + e.lvl, X, Y - 7, e.lvl > this.pd.level + 1 ? '#ff6a6a' : '#ffd34a', { outline: '#170e22', align: 'center' });
        if (e.burn > 0 || e.poison > 0 || e.slow > 0) { let x = X - w / 2; if (e.burn > 0) { ctx.fillStyle = '#ff8a2a'; ctx.fillRect(x, Y + 3, 2, 2); x += 3; } if (e.poison > 0) { ctx.fillStyle = '#7ae04a'; ctx.fillRect(x, Y + 3, 2, 2); x += 3; } if (e.slow > 0) { ctx.fillStyle = '#6ad8ff'; ctx.fillRect(x, Y + 3, 2, 2); } }
      }
    }
    // exits + quest waypoint
    this.drawExits(ctx, cam, time);
    this.waypoint = this.questWaypoint();
    if (!this.uiBlocking()) this.drawWaypoint(ctx, cam, time);
    // interaction prompt
    if (!this.uiBlocking() && P.state !== 'dead') {
      const it = this.nearestInteract();
      this.curInteract = it;
      UI.setInteract(it);
      if (it) {
        const X = Math.round(isoX(it.x, it.y) - cam.x), Y = Math.round(isoY(it.x, it.y, 0) - cam.y);
        const ent = it.ent;
        const top = ent ? (ent.height || 20) + 16 : it.prop && it.prop.spr ? it.prop.spr.ay + 4 : 30;
        const str = (this.isTouch ? '' : '[E] ') + it.verb + ' ' + it.label;
        const w = Px.textWidth(str) + 8;
        const b = Math.round(Math.sin(time * 5) * 1);
        const yy = Y - Math.min(top, 60) - 6 + b;
        ctx.fillStyle = 'rgba(23,14,34,0.85)'; ctx.fillRect(X - w / 2, yy - 2, w, 9);
        ctx.fillStyle = '#ffd34a'; ctx.fillRect(X - w / 2, yy - 2, w, 1); ctx.fillRect(X - 1, yy + 7, 3, 1); ctx.fillRect(X, yy + 8, 1, 1);
        Px.text(ctx, str, X, yy, '#ffffff', { align: 'center' });
      }
    } else UI.setInteract(null);
  },
  drawBubble(ctx, X, Y, text, a) {
    const str = text.length > 34 ? text.slice(0, 33) + '…' : text;
    const w = Px.textWidth(str.toUpperCase()) + 8;
    ctx.globalAlpha = a;
    ctx.fillStyle = '#fff8e8'; ctx.fillRect(Math.round(X - w / 2), Y - 3, w, 10);
    ctx.fillStyle = '#170e22'; ctx.fillRect(Math.round(X - w / 2), Y - 4, w, 1); ctx.fillRect(Math.round(X - w / 2), Y + 7, w, 1); ctx.fillRect(Math.round(X - w / 2) - 1, Y - 3, 1, 10); ctx.fillRect(Math.round(X + w / 2), Y - 3, 1, 10);
    ctx.fillStyle = '#fff8e8'; ctx.fillRect(X - 1, Y + 7, 3, 2); ctx.fillStyle = '#170e22'; ctx.fillRect(X - 2, Y + 7, 1, 2); ctx.fillRect(X + 2, Y + 7, 1, 2); ctx.fillRect(X - 1, Y + 9, 3, 1);
    Px.text(ctx, str.toUpperCase(), X, Y - 1, '#3a2a4a', { align: 'center' });
    ctx.globalAlpha = 1;
  },
};

window.addEventListener('load', () => Game.init());
