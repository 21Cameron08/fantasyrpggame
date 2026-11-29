// ============================================================================
// ui.js — DOM UI: HUD, toasts, banners, dialogue, menus (inventory, character,
// quests + quest tree, map, system), shop, title, death, intro
// ============================================================================
'use strict';

const UI = (() => {
  const $ = (s) => document.querySelector(s);
  const esc = U.escapeHtml;
  let menuTab = null, questView = 'journal', selQuest = null, sel = null, shopId = null, shopSel = null, invFilter = 'all';
  let dlg = null, readOpen = false, titleOpen = true, deathOpen = false, introOpen = false;
  const icon = (spec) => Icons.dataURL(spec);
  const rcol = (it) => Items.RARITY[it.rarity || 0].col;

  function init() {
    // top buttons
    $('#topbtns').addEventListener('click', (e) => {
      const b = e.target.closest('[data-tab]'); if (!b) return;
      GameAudio.play('uiClick');
      toggleMenu(b.dataset.tab);
    });
    $('#menu').addEventListener('click', onMenuClick);
    $('#menu').addEventListener('dblclick', onMenuDbl);
    $('#menu').addEventListener('input', onMenuInput);
    $('#shop').addEventListener('click', onShopClick);
    $('#dialogue').addEventListener('click', (e) => { const c = e.target.closest('[data-choice]'); if (c) choose(+c.dataset.choice); else advance(); });
    $('#read').addEventListener('click', () => closeRead());
    buildTitle();
    hud();
  }

  // ------------------------------------------------------------ HUD
  let hudCache = {};
  function hud() {
    const pd = Game.pd, S = Game.stats;
    if (!pd || !S) return;
    const hpK = U.clamp(pd.hp / S.maxHp, 0, 1), stK = U.clamp(pd.st / S.maxSt, 0, 1), xpK = pd.xp / Game.xpNext(pd.level);
    $('#hpfill').style.width = hpK * 100 + '%';
    $('#stfill').style.width = stK * 100 + '%';
    $('#xpfill').style.width = xpK * 100 + '%';
    const hpLag = $('#hplag');
    const cur = parseFloat(hpLag.dataset.v || '1');
    const nv = hpK < cur ? U.lerp(cur, hpK, 0.04) : hpK;
    hpLag.dataset.v = nv; hpLag.style.width = nv * 100 + '%';
    const t = `${Math.ceil(pd.hp)} / ${S.maxHp}`;
    if (hudCache.hp !== t) { $('#hptext').textContent = t; hudCache.hp = t; }
    if (hudCache.lv !== pd.level) { $('#lvl').textContent = pd.level; hudCache.lv = pd.level; }
    if (hudCache.gold !== pd.gold) { $('#gold').textContent = U.fmt(pd.gold); hudCache.gold = pd.gold; }
    $('#stbar').classList.toggle('flash', Game.stamFlash > 0);
    $('#pts').style.display = pd.statPts > 0 ? '' : 'none';
    // buffs
    const bk = pd.buffs.map((b) => b.id + Math.ceil(b.t)).join() + JSON.stringify(pd.status);
    if (hudCache.buffs !== bk) {
      hudCache.buffs = bk;
      let h = pd.buffs.map((b) => `<span class="buff" title="${esc(b.name)}">${esc(b.name)} <b>${Math.ceil(b.t)}s</b></span>`).join('');
      if (pd.status.poison > 0) h += '<span class="buff bad">Poisoned</span>';
      if (pd.status.burn > 0) h += '<span class="buff bad">Burning</span>';
      $('#buffs').innerHTML = h;
    }
    // skills
    const P = Game.player;
    for (const sk of SKILLS) {
      const els = document.querySelectorAll(`[data-skill="${sk.id}"]`);
      const locked = pd.level < sk.lvl;
      const cd = P ? (P.skillCD[sk.id] || 0) : 0;
      els.forEach((el) => {
        el.classList.toggle('locked', locked);
        el.classList.toggle('cool', cd > 0);
        el.classList.toggle('nost', !locked && pd.st < sk.cost);
        const o = el.querySelector('.cd'); if (o) o.style.height = (cd / sk.cd) * 100 + '%';
      });
    }
    // potion count
    const pc = Game.countItem('potion_red') + Game.countItem('potion_big_red');
    if (hudCache.pc !== pc) { hudCache.pc = pc; document.querySelectorAll('.potcount').forEach((e) => (e.textContent = pc)); }
    // clock
    const h = pd.time, hh = Math.floor(h), mm = Math.floor((h - hh) * 60 / 10) * 10;
    const ck = `${hh}:${String(mm).padStart(2, '0')}`;
    if (hudCache.clock !== ck) { hudCache.clock = ck; $('#clock').textContent = (h >= 6 && h < 19 ? '☀ ' : '☾ ') + ck + ' · Day ' + pd.day; }
  }
  function tracker() {
    const pd = Game.pd;
    if (!pd) return;
    const id = pd.tracked && Quests.isActive(pd.tracked) ? pd.tracked : null;
    const el = $('#tracker');
    if (!id) { el.innerHTML = ''; el.style.display = 'none'; return; }
    const d = Quests.DEFS[id];
    const objs = Quests.objectives(id);
    el.style.display = '';
    el.innerHTML = `<div class="tq ${d.type}">${d.type === 'main' ? '◆' : '◇'} ${esc(d.title)}</div>` + objs.map((o) => `<div class="to ${o.done ? 'done' : ''}">${o.done ? '✔' : '•'} ${esc(o.label)}${o.count > 1 ? ` <b>${Math.min(o.prog, o.count)}/${o.count}</b>` : ''}</div>`).join('');
  }

  // minimap
  const miniCache = {};
  const MINICOL = { 1: '#56b14a', 2: '#2a8559', 3: '#66bd50', 4: '#a97b52', 5: '#8f92a7', 6: '#dcc283', 7: '#744c2e', 8: '#2a8ccc', 9: '#1b5aa5', 10: '#504a6a', 11: '#8f5a32', 12: '#387a52', 13: '#6c6484', 14: '#a46c3c', 15: '#b5aa9c', 16: '#3f3556', 17: '#4a3634', 18: '#f05a14', 19: '#56462c', 20: '#2c2238', 21: '#b0582e', 22: '#c4a070' };
  function miniFor(m) {
    if (miniCache[m.id]) return miniCache[m.id];
    const S = 2;
    const c = Px.canvas((m.w + m.h) * S + 4, (m.w + m.h) * S / 2 + 4);
    const ctx = c.ctx;
    const ox = m.h * S + 2, oy = 2;
    for (let j = 0; j < m.h; j++) for (let i = 0; i < m.w; i++) {
      const t = m.type(i, j); if (t === T.VOID) continue;
      let col = MINICOL[t] || '#888';
      if (m.height(i, j) > 0) col = U.shade(col, m.height(i, j) > 1.5 ? -0.35 : 0.15);
      ctx.fillStyle = col;
      const x = ox + (i - j) * S, y = oy + (i + j) * S / 2;
      ctx.fillRect(x - S, y, S * 2, S);
    }
    for (const p of m.props) {
      const x = ox + (p.x - p.y) * S, y = oy + (p.x + p.y) * S / 2;
      if (p.kind === 'building') {
        ctx.fillStyle = p.opts.roofCol ? p.opts.roofCol[1] : '#b0443a';
        Px.fillPoly(ctx, [[ox + (p.x0 - p.y0) * S, oy + (p.x0 + p.y0) * S / 2], [ox + (p.x0 + p.w - p.y0) * S, oy + (p.x0 + p.w + p.y0) * S / 2], [ox + (p.x0 + p.w - p.y0 - p.d) * S, oy + (p.x0 + p.w + p.y0 + p.d) * S / 2], [ox + (p.x0 - p.y0 - p.d) * S, oy + (p.x0 + p.y0 + p.d) * S / 2]]);
      } else if (p.def.tree) { ctx.fillStyle = 'rgba(16,50,32,0.55)'; ctx.fillRect(Math.round(x) - 1, Math.round(y) - 1, 3, 2); }
    }
    miniCache[m.id] = { c, ox, oy, S };
    return miniCache[m.id];
  }
  let miniT = 0;
  function minimap() {
    const m = Game.map, P = Game.player;
    if (!m) return;
    const cv = $('#minimap'), ctx = cv.getContext('2d');
    ctx.imageSmoothingEnabled = false;
    const mm = miniFor(m);
    const W = cv.width, H = cv.height;
    ctx.fillStyle = m.env.dark ? '#08050c' : '#1a2440'; ctx.fillRect(0, 0, W, H);
    const px = mm.ox + (P.x - P.y) * mm.S, py = mm.oy + (P.x + P.y) * mm.S / 2;
    const zoom = 1.5;
    ctx.save(); ctx.translate(W / 2, H / 2); ctx.scale(zoom, zoom);
    ctx.drawImage(mm.c, -px, -py);
    const dot = (x, y, col, s = 2) => { ctx.fillStyle = col; ctx.fillRect(Math.round((mm.ox + (x - y) * mm.S) - px) - s / 2, Math.round((mm.oy + (x + y) * mm.S / 2) - py) - s / 2, s, s); };
    for (const ex of m.exits) dot((ex.x0 + ex.x1) / 2, (ex.y0 + ex.y1) / 2, '#ffffff', 3);
    for (const e of m.entities) {
      if (e instanceof Enemy && !e.dead) dot(e.x, e.y, e.T.boss ? '#ff2a2a' : '#ff5a5a', e.T.boss ? 4 : 2);
      else if (e instanceof NPC && !e.hidden) { const mk = Quests.markerFor(e.npcId); dot(e.x, e.y, mk === '!' ? '#ffd34a' : mk === '?' ? '#8ad0ff' : '#c8f0c8', mk ? 3 : 2); }
      else if (e instanceof Spot && e.active() && e.o.kind !== 'glowcap') dot(e.x, e.y, '#ff8ac0', 3);
    }
    if (Game.waypoint) { const w = Game.waypoint; const wx = (mm.ox + (w.x - w.y) * mm.S) - px, wy = (mm.oy + (w.x + w.y) * mm.S / 2) - py; const f = Math.floor(performance.now() / 300) % 2; ctx.fillStyle = '#170e22'; ctx.fillRect(Math.round(wx) - 3, Math.round(wy) - 3, 6, 6); ctx.fillStyle = f ? '#ffd34a' : '#fff4c0'; ctx.fillRect(Math.round(wx) - 2, Math.round(wy) - 2, 4, 4); }
    ctx.restore();
    // player arrow
    ctx.fillStyle = '#ffffff';
    const a = screenAngle(P.face);
    ctx.save(); ctx.translate(W / 2, H / 2); ctx.rotate(a);
    ctx.beginPath(); ctx.moveTo(5, 0); ctx.lineTo(-3, -3); ctx.lineTo(-1, 0); ctx.lineTo(-3, 3); ctx.closePath(); ctx.fill();
    ctx.restore();
  }

  function update(dt) {
    if (!Game.pd) return;
    hud();
    miniT -= dt;
    if (miniT <= 0 && Game.started) { miniT = 0.1; minimap(); }
    if (Game.started && !titleOpen) $('#hud').classList.remove('hidden');
    // toasts
    for (const t of toastList) { t.t -= dt; if (t.t <= 0 && !t.gone) { t.gone = true; t.el.classList.add('out'); setTimeout(() => t.el.remove(), 400); } }
    toastList = toastList.filter((t) => !t.gone || t.el.isConnected);
    // dialogue typing
    if (dlg && dlg.typing) {
      dlg.ct += dt * 55;
      const n = Math.floor(dlg.ct);
      if (n > dlg.shown) {
        dlg.shown = Math.min(n, dlg.text.length);
        $('#dlgtext').textContent = dlg.text.slice(0, dlg.shown);
        if (dlg.shown % 3 === 0 && dlg.text[dlg.shown - 1] !== ' ') GameAudio.play('blip', { pitch: dlg.voice * U.rand(0.92, 1.08), vol: 0.5 });
        if (dlg.shown >= dlg.text.length) finishTyping();
      }
    }
    // keyboard for dialogue / read / intro
    if (dlg) {
      if (dlg.choices && !dlg.typing) {
        for (let k = 0; k < dlg.choices.length; k++) if (keyDigit(k + 1)) { choose(k); break; }
      }
      if (dlg && (Input.pressed('interact') || Input.pressed('dash') || Input.pressed('attack'))) { if (!(dlg.choices && !dlg.typing)) advance(); }
      if (dlg && Input.pressed('pause')) endDialogue();
    } else if (readOpen) { if (Input.pressed('interact') || Input.pressed('dash') || Input.pressed('attack') || Input.pressed('pause')) closeRead(); }
    else if (introOpen) { if (Input.pressed('interact') || Input.pressed('dash') || Input.pressed('attack')) introNext(); }
    else if (titleOpen) { if (Input.pressed('interact') || Input.pressed('dash')) titleGesture(); }
    if (!dlg) digitPressed.clear();
    if (deathOpen && (Input.pressed('interact') || Input.pressed('attack'))) rise();
    // menu inventory live refresh of bars
    if (bossRef) {
      const k = Math.max(0, bossRef.hp / bossRef.maxHp);
      $('#bossfill').style.width = k * 100 + '%';
      if (bossRef.dead) bossBar(null);
    }
  }
  const digitPressed = new Set();
  window.addEventListener('keydown', (e) => { if (/^Digit[1-9]$/.test(e.code)) digitPressed.add(+e.code.slice(5)); });
  function keyDigit(n) { if (digitPressed.has(n)) { digitPressed.delete(n); return true; } return false; }

  // ------------------------------------------------------------ toasts/banners
  let toastList = [];
  function toast(msg, col = '#ffffff') {
    const el = document.createElement('div');
    el.className = 'toast'; el.style.color = col; el.textContent = msg;
    $('#toasts').appendChild(el);
    toastList.push({ el, t: 3.2 });
    while ($('#toasts').children.length > 5) $('#toasts').firstChild.remove();
  }
  function itemToast(item) {
    const el = document.createElement('div');
    el.className = 'toast item';
    el.innerHTML = `<img src="${icon(item.icon)}"><span style="color:${rcol(item)}">${esc(item.name)}${item.count > 1 ? ' ×' + item.count : ''}</span>`;
    $('#toasts').appendChild(el);
    toastList.push({ el, t: 3.2 });
    while ($('#toasts').children.length > 5) $('#toasts').firstChild.remove();
  }
  let bannerT = null;
  function banner(title, sub, col = '#ffd34a', big) {
    const el = $('#banner');
    el.innerHTML = `<div class="bt" style="color:${col}">${esc(title)}</div><div class="bs">${esc(sub || '')}</div>`;
    el.className = 'show' + (big ? ' big' : '');
    clearTimeout(bannerT);
    bannerT = setTimeout(() => { el.className = ''; }, big ? 3600 : 2800);
  }
  let locT = null;
  function location(name, sub, first) {
    const el = $('#location');
    el.innerHTML = `<div class="ln">${esc(name)}</div><div class="ls">${esc(sub || '')}</div>`;
    el.className = 'show' + (first ? ' first' : '');
    clearTimeout(locT);
    locT = setTimeout(() => (el.className = ''), first ? 3800 : 2400);
  }
  function saved() { const el = $('#savedot'); el.classList.add('on'); setTimeout(() => el.classList.remove('on'), 1200); }

  // boss bar
  let bossRef = null;
  function bossBar(e) {
    bossRef = e;
    const el = $('#bossbar');
    if (!e) { el.classList.remove('on'); return; }
    el.querySelector('.bn').textContent = e.name;
    el.classList.add('on');
  }
  function bossIntro(name, sub) { banner(name, sub, '#ff5a3a', true); }

  // interaction button (mobile)
  let lastInteract = null;
  function setInteract(it) {
    const key = it ? it.verb + it.label : null;
    if (key === lastInteract) return;
    lastInteract = key;
    const b = $('#btn-interact');
    if (!it) { b.classList.remove('on'); return; }
    b.classList.add('on');
    b.querySelector('span').textContent = it.verb;
  }

  // ------------------------------------------------------------ dialogue
  function dialogue(npc) {
    const def = NPCS.N[npc.npcId];
    if (!def) return;
    npc.talking = true;
    const nodes = def.talk.call(def);
    startDlg(npc.npcId, nodes, () => { npc.talking = false; }, npc);
  }
  function dialogueRaw(npcId, nodes, onEnd) { startDlg(npcId, nodes, onEnd); }
  function startDlg(npcId, nodes, onEnd, npc) {
    closeMenu();
    dlg = { npcId, queue: nodes.slice(), onEnd, npc, typing: false };
    $('#dialogue').classList.add('on');
    GameAudio.play('uiOpen', { vol: 0.5 });
    nextNode();
  }
  function nextNode() {
    if (!dlg) return;
    let node = dlg.queue.shift();
    while (node && node.act && !node.t) {
      node.act();
      if (!dlg) return;
      if (shopId || Game.trans) { endDialogue(); return; }
      node = dlg.queue.shift();
    }
    if (!node) { endDialogue(); return; }
    const def = NPCS.N[dlg.npcId];
    const you = node.s === 'you';
    const name = you ? Game.pd.name : def ? def.name : '???';
    const title = you ? 'Wanderer' : def ? def.title : '';
    const pspec = you ? { species: 'human', skin: '#f2c49b', hair: { style: 'short', color: Game.pd.hair || '#6a3a1e' }, eyes: '#3a5a9a', clothes: Game.player.look().top, clothesTrim: '#ffd34a', expression: 'neutral', bg: '#2a3a5a' } : def ? def.portrait : {};
    $('#dlgport').src = Portraits.dataURL(pspec);
    $('#dlgname').innerHTML = `${esc(name)} <small>${esc(title)}</small>`;
    $('#dialogue').classList.toggle('you', you);
    dlg.text = node.t; dlg.shown = 0; dlg.ct = 0; dlg.typing = true;
    dlg.voice = you ? 1 : def ? def.voice : 1;
    dlg.choices = node.choices || null;
    dlg.node = node;
    $('#dlgtext').textContent = '';
    $('#dlgchoices').innerHTML = '';
    $('#dlgmore').style.display = 'none';
  }
  function finishTyping() {
    dlg.typing = false; dlg.shown = dlg.text.length;
    $('#dlgtext').textContent = dlg.text;
    if (dlg.choices) $('#dlgchoices').innerHTML = dlg.choices.map((c, k) => `<button data-choice="${k}"><b>${k + 1}</b> ${esc(c.t)}</button>`).join('');
    else $('#dlgmore').style.display = '';
  }
  function advance() {
    if (!dlg) return;
    if (dlg.typing) { finishTyping(); return; }
    if (dlg.choices) return;
    GameAudio.play('uiClick', { vol: 0.4 });
    nextNode();
  }
  function choose(k) {
    if (!dlg || !dlg.choices || dlg.typing) return;
    const c = dlg.choices[k]; if (!c) return;
    GameAudio.play('uiClick');
    if (c.act) c.act();
    const branch = typeof c.n === 'function' ? c.n() : c.n || [];
    dlg.queue = branch.concat(dlg.queue);
    dlg.choices = null;
    nextNode();
  }
  function endDialogue() {
    if (!dlg) return;
    const d = dlg; dlg = null;
    $('#dialogue').classList.remove('on');
    if (d.onEnd) d.onEnd();
    if (d.npc) d.npc.talking = false;
    Input.clearAll();
    tracker();
  }
  function read(lines) {
    if (!lines) return;
    readOpen = true;
    $('#read').innerHTML = `<div class="rt">${esc(lines[0])}</div>` + lines.slice(1).map((l) => `<div class="rl">${esc(l)}</div>`).join('') + '<div class="rc">— tap to close —</div>';
    $('#read').classList.add('on');
    GameAudio.play('uiOpen', { vol: 0.5 });
  }
  function closeRead() { readOpen = false; $('#read').classList.remove('on'); Input.clearAll(); }

  // ------------------------------------------------------------ menus
  function openMenu(tab) {
    if (dlg || shopId) return;
    menuTab = tab; sel = null;
    $('#menu').classList.add('on');
    GameAudio.play('uiOpen');
    GameAudio.setPaused(true);
    renderMenu();
  }
  function toggleMenu(tab) {
    if (Game.title || Game.player.state === 'dead') return;
    if (menuTab === tab) closeMenu(); else if (!dlg && !shopId) openMenu(tab);
  }
  function closeMenu() {
    if (!menuTab) return;
    menuTab = null; $('#menu').classList.remove('on');
    GameAudio.play('uiClose'); GameAudio.setPaused(false);
  }
  function closeAll() { closeMenu(); closeShop(); endDialogue(); closeRead(); }
  function anyOpen() { return !!(menuTab || dlg || shopId || readOpen); }
  function blocking() { return anyOpen() || titleOpen || deathOpen || introOpen; }
  function pausesGame() { return !!menuTab || !!shopId || introOpen; }
  function refresh() { tracker(); if (menuTab) renderMenu(); if (shopId) renderShop(); hud(); }

  const TABS = [['inventory', 'Inventory', 'I'], ['character', 'Character', 'C'], ['quests', 'Quests', 'L'], ['map', 'Map', 'M'], ['system', 'System', 'Esc']];
  function renderMenu() {
    const el = $('#menu');
    let body = '';
    if (menuTab === 'inventory') body = renderInventory();
    if (menuTab === 'character') body = renderCharacter();
    if (menuTab === 'quests') body = renderQuests();
    if (menuTab === 'map') body = renderMap();
    if (menuTab === 'system') body = renderSystem();
    el.innerHTML = `<div class="panel"><div class="tabs">${TABS.map(([id, n, k]) => `<button class="tab ${menuTab === id ? 'on' : ''}" data-tabsel="${id}">${n}<i>${k}</i></button>`).join('')}<button class="close" data-close="1">✕</button></div><div class="body tab-${menuTab}">${body}</div></div>`;
    if (menuTab === 'inventory') drawDoll();
    if (menuTab === 'map') drawMapTab();
    if (menuTab === 'quests' && questView === 'tree') drawTreeLines();
  }

  // ---------------- inventory
  const SLOTS = [['head', 'Head'], ['amulet', 'Amulet'], ['weapon', 'Weapon'], ['chest', 'Chest'], ['shield', 'Shield'], ['hands', 'Hands'], ['ring1', 'Ring'], ['legs', 'Legs'], ['ring2', 'Ring'], ['feet', 'Feet']];
  function cell(it, attrs, extra = '') {
    if (!it) return `<div class="cell empty" ${attrs}>${extra}</div>`;
    return `<div class="cell r${it.rarity || 0} ${sel && sel.uid === it.uid ? 'sel' : ''}" ${attrs}><img src="${icon(it.icon)}">${it.count > 1 ? `<b class="cnt">${it.count}</b>` : ''}${it.unique ? '<i class="uq">★</i>' : ''}</div>`;
  }
  function filtered() {
    const inv = Game.pd.inv;
    return inv.map((it, i) => ({ it, i })).filter(({ it }) => invFilter === 'all' || (invFilter === 'gear' ? ['weapon', 'armor', 'trinket'].includes(it.kind) : invFilter === 'use' ? it.kind === 'consumable' : ['material', 'quest'].includes(it.kind)));
  }
  function renderInventory() {
    const pd = Game.pd;
    const eq = SLOTS.map(([s, n]) => `<div class="eslot">${cell(pd.equip[s], `data-eq="${s}"`, `<span>${n}</span>`)}</div>`).join('');
    const list = filtered();
    let grid = '';
    for (let k = 0; k < Game.INV_MAX; k++) { const e = list[k]; grid += e ? cell(e.it, `data-inv="${e.i}"`) : (invFilter === 'all' ? '<div class="cell empty"></div>' : ''); }
    const S = Game.stats;
    return `<div class="inv">
      <div class="col equip"><canvas id="doll" width="48" height="56"></canvas><div class="eqgrid">${eq}</div>
        <div class="mini-stats"><span>⚔ ${S.dmg.toFixed(1)}</span><span>🛡 ${S.armor}</span><span>❤ ${S.maxHp}</span><span>✦ ${Math.round(S.crit * 100)}%</span></div></div>
      <div class="col bag"><div class="bagbar"><div class="filters">${[['all', 'All'], ['gear', 'Gear'], ['use', 'Use'], ['mat', 'Items']].map(([f, n]) => `<button class="${invFilter === f ? 'on' : ''}" data-filter="${f}">${n}</button>`).join('')}</div><span class="gold">● ${U.fmt(pd.gold)}</span><span class="cap">${pd.inv.length}/${Game.INV_MAX}</span><button data-sort="1">Sort</button></div>
        <div class="grid">${grid}</div></div>
      <div class="col detail">${detail(sel ? findSel() : null, 'inv')}</div></div>`;
  }
  function findSel() {
    if (!sel) return null;
    const pd = Game.pd;
    for (const s in pd.equip) if (pd.equip[s] && pd.equip[s].uid === sel.uid) return pd.equip[s];
    return pd.inv.find((i) => i.uid === sel.uid) || null;
  }
  function equippedFor(it) {
    const pd = Game.pd;
    if (it.kind === 'weapon') return pd.equip.weapon;
    if (it.kind === 'armor') return pd.equip[it.slot];
    if (it.kind === 'trinket') return it.slot === 'amulet' ? pd.equip.amulet : pd.equip.ring1;
    return null;
  }
  function detail(it, mode) {
    if (!it) return `<div class="hint">${mode === 'inv' ? (Game.isTouch ? 'Tap an item to see details. Double-tap to equip or use.' : 'Click an item to see details. Double-click to equip or use.') : 'Select an item.'}</div>`;
    const R = Items.RARITY[it.rarity || 0];
    const isEq = Object.values(Game.pd.equip).some((e) => e && e.uid === it.uid);
    const cmp = !isEq && ['weapon', 'armor', 'trinket'].includes(it.kind) ? equippedFor(it) : null;
    const lines = Items.statLines(it);
    const cl = cmp ? Items.statLines(cmp) : [];
    const num = (v) => parseFloat(String(v).replace(/[^0-9.\-]/g, '')) || 0;
    const rows = lines.map(([k, v, c]) => {
      let diff = '';
      if (cmp) { const o = cl.find((x) => x[0] === k); const dv = num(v) - (o ? num(o[1]) : 0); if (Math.abs(dv) > 0.001) diff = `<em class="${dv > 0 ? 'up' : 'down'}">${dv > 0 ? '▲' : '▼'}${Math.abs(dv) < 10 ? Math.abs(dv).toFixed(dv % 1 ? 1 : 0) : Math.round(Math.abs(dv))}</em>`; }
      return `<div class="sl"><span>${esc(k)}</span><b style="${c ? 'color:' + c : ''}">${esc(v)}</b>${diff}</div>`;
    }).join('');
    const typeName = it.kind === 'weapon' ? Items.WTYPES[it.type].name + ' · ' + ({ blade: 'Blade', quick: 'Quick', heavy: 'Heavy', thrust: 'Thrust', polearm: 'Polearm', blunt: 'Blunt', iai: 'Iai', bow: 'Ranged', crossbow: 'Ranged', magic: 'Magic' }[it.cls] || '') : it.kind === 'armor' ? Items.ASLOTS[it.slot].name : it.kind === 'trinket' ? (it.slot === 'ring' ? 'Ring' : 'Amulet') : it.kind === 'consumable' ? 'Consumable' : it.kind === 'quest' ? 'Quest Item' : 'Material';
    let actions = '';
    if (mode === 'inv') {
      if (isEq) actions += `<button data-unequip="1">Unequip</button>`;
      else if (['weapon', 'armor', 'trinket'].includes(it.kind)) actions += `<button class="pri" data-equip="1">Equip</button>`;
      if (it.kind === 'consumable') actions += `<button class="pri" data-use="1">Use</button>`;
      if (!isEq && it.kind !== 'quest') actions += `<button data-drop="1">Drop</button>`;
    }
    if (mode === 'buy') actions = it.tokenPrice ? `<button class="pri" data-buy="1">Buy · ⚜ ${it.tokenPrice} tokens</button>` : `<button class="pri" data-buy="1">Buy · ● ${Items.buyValue(it)}</button>`;
    if (mode === 'sell') actions = it.kind === 'quest' ? '<div class="hint">Quest items cannot be sold</div>' : `<button class="pri" data-sell="1">Sell · ● ${Items.sellValue(it)}</button>${it.count > 1 ? `<button data-sellall="1">Sell all · ● ${Items.sellValue(it) * it.count}</button>` : ''}`;
    const procLine = it.proc && Items.PROCS[it.proc] ? `<div class="proc">✦ <b>${esc(Items.PROCS[it.proc].name)}</b> — ${esc(Items.PROCS[it.proc].desc)}</div>` : '';
    const elem = it.elem && it.elem !== 'none' ? `<div class="elem" style="color:${Items.ELEMENTS[it.elem].glow}">◈ ${Items.ELEMENTS[it.elem].name} — ${{ fire: 'burns foes over time', frost: 'slows foes', storm: 'chance to chain lightning', venom: 'poisons foes', void: 'drains life', holy: 'chance to smite for double' }[it.elem]}</div>` : '';
    return `<div class="det"><div class="dh"><div class="cell big r${it.rarity || 0}"><img src="${icon(it.icon)}"></div><div><div class="dn" style="color:${R.col}">${esc(it.name)}</div><div class="dt">${R.name} ${esc(typeName)}${it.lvl ? ' · Lv ' + it.lvl : ''}</div></div></div>
      ${rows ? `<div class="stats">${rows}</div>` : ''}${elem}${procLine}
      ${it.desc ? `<div class="desc">${esc(it.desc)}</div>` : ''}${it.flavor ? `<div class="flavor">"${esc(it.flavor)}"</div>` : ''}
      ${cmp ? `<div class="cmpnote">Compared to: <span style="color:${rcol(cmp)}">${esc(cmp.name)}</span></div>` : ''}
      <div class="val">Value ● ${Items.sellValue(it)}</div><div class="acts">${actions}</div></div>`;
  }
  function drawDoll() {
    const c = $('#doll'); if (!c) return;
    const ctx = c.getContext('2d'); ctx.imageSmoothingEnabled = false;
    ctx.clearRect(0, 0, c.width, c.height);
    const P = Game.player;
    const spr = Sprites.humanoid(P.look(), 'f', 'idle', 0);
    ctx.drawImage(spr, 24 - spr.ax, 52 - spr.ay);
    const w = Game.weapon();
    if (w) { ctx.save(); ctx.translate(29, 38); ctx.rotate(-0.9 + Math.PI / 4); ctx.scale(w.scale || 1, w.scale || 1); ctx.drawImage(Icons.get(w.icon), -3, -12); ctx.restore(); }
  }
  function onMenuDbl(e) {
    const inv = e.target.closest('[data-inv]');
    if (inv) { const it = Game.pd.inv[+inv.dataset.inv]; if (!it) return; if (it.kind === 'consumable') Game.useItem(it); else if (['weapon', 'armor', 'trinket'].includes(it.kind)) Game.equip(it); sel = null; refresh(); }
    const eq = e.target.closest('[data-eq]');
    if (eq) { Game.unequip(eq.dataset.eq); sel = null; refresh(); }
  }
  let lastTap = { k: null, t: 0 };
  function onMenuClick(e) {
    const t = e.target;
    const tabsel = t.closest('[data-tabsel]'); if (tabsel) { GameAudio.play('uiClick'); menuTab = tabsel.dataset.tabsel; sel = null; renderMenu(); return; }
    if (t.closest('[data-close]')) { closeMenu(); return; }
    // inventory
    const inv = t.closest('[data-inv]');
    if (inv) {
      const it = Game.pd.inv[+inv.dataset.inv];
      if (it) {
        const now = performance.now();
        if (Game.isTouch && lastTap.k === it.uid && now - lastTap.t < 380) { onMenuDbl(e); lastTap.k = null; return; }
        lastTap = { k: it.uid, t: now };
        sel = { uid: it.uid }; GameAudio.play('uiClick', { vol: 0.5 }); renderMenu();
      }
      return;
    }
    const eq = t.closest('[data-eq]');
    if (eq) { const it = Game.pd.equip[eq.dataset.eq]; if (it) { sel = { uid: it.uid }; GameAudio.play('uiClick', { vol: 0.5 }); renderMenu(); } return; }
    if (t.closest('[data-equip]')) { const it = findSel(); if (it) Game.equip(it); return; }
    if (t.closest('[data-unequip]')) { const it = findSel(); if (it) { const s = Object.keys(Game.pd.equip).find((k) => Game.pd.equip[k] === it); Game.unequip(s); } return; }
    if (t.closest('[data-use]')) { const it = findSel(); if (it) { Game.useItem(it); if (!Game.pd.inv.includes(it)) sel = null; renderMenu(); } return; }
    if (t.closest('[data-drop]')) { const it = findSel(); if (it) { Game.dropItem(it); sel = null; closeMenu(); } return; }
    const f = t.closest('[data-filter]'); if (f) { invFilter = f.dataset.filter; renderMenu(); return; }
    if (t.closest('[data-sort]')) { const order = { weapon: 0, armor: 1, trinket: 2, consumable: 3, material: 4, quest: 5 }; Game.pd.inv.sort((a, b) => (order[a.kind] - order[b.kind]) || (b.rarity - a.rarity) || (b.lvl || 0) - (a.lvl || 0)); GameAudio.play('uiClick'); renderMenu(); return; }
    // character
    const at = t.closest('[data-attr]'); if (at) { const pd = Game.pd; if (pd.statPts > 0) { pd.attrs[at.dataset.attr]++; pd.statPts--; Game.calcStats(); GameAudio.play('equip'); renderMenu(); hud(); } return; }
    // quests
    const qv = t.closest('[data-qview]'); if (qv) { questView = qv.dataset.qview; renderMenu(); return; }
    const qs = t.closest('[data-quest]'); if (qs) { selQuest = qs.dataset.quest; GameAudio.play('uiClick', { vol: 0.5 }); if (questView === 'tree') { questView = 'journal'; } renderMenu(); return; }
    const tr = t.closest('[data-track]'); if (tr) { Game.pd.tracked = tr.dataset.track; tracker(); renderMenu(); return; }
    // system
    const sys = t.closest('[data-sys]');
    if (sys) {
      const a = sys.dataset.sys;
      if (a === 'save') { Game.save(); toast('Game saved', '#5ee86a'); }
      if (a === 'load') { if (Game.hasSave()) { closeMenu(); Game.load(); toast('Game loaded', '#5ee86a'); } }
      if (a === 'new') { if (confirm('Start a new game? Your current progress will be overwritten.')) { closeMenu(); Game.newGame(); } }
      if (a === 'shake') { Game.settings.shake = !Game.settings.shake; Game.saveSettings(); renderMenu(); }
      if (a === 'fps') { Game.settings.fps = !Game.settings.fps; Game.saveSettings(); renderMenu(); }
      if (a === 'full') fullscreen();
      return;
    }
  }
  function onMenuInput(e) {
    const s = e.target.closest('[data-vol]');
    if (s) { Game.settings[s.dataset.vol] = +s.value / 100; Game.saveSettings(); }
  }

  // ---------------- character
  function renderCharacter() {
    const pd = Game.pd, S = Game.stats;
    const A = [['str', 'Strength', 'Increases weapon damage'], ['agi', 'Agility', 'Attack speed, crit chance, stamina'], ['vit', 'Vitality', 'Max health and regeneration'], ['spi', 'Spirit', 'Stamina and stamina regeneration']];
    const nx = Game.xpNext(pd.level);
    const kills = Object.values(pd.kills).reduce((a, b) => a + b, 0);
    const mins = Math.floor(pd.playTime / 60);
    return `<div class="char">
      <div class="col"><div class="cname">${esc(pd.name)} <small>Level ${pd.level} Wanderer</small></div>
        <div class="xpline">XP ${U.fmt(pd.xp)} / ${U.fmt(nx)}<div class="xpb"><div style="width:${(pd.xp / nx) * 100}%"></div></div></div>
        <div class="pts ${pd.statPts ? 'has' : ''}">${pd.statPts ? `★ ${pd.statPts} attribute point${pd.statPts > 1 ? 's' : ''} to spend!` : 'Gain levels to earn attribute points'}</div>
        ${A.map(([k, n, d]) => `<div class="attr"><div><b>${n}</b><small>${d}</small></div><span>${S.attrs[k]}</span>${pd.statPts ? `<button data-attr="${k}">+</button>` : ''}</div>`).join('')}
      </div>
      <div class="col"><div class="sh">Combat</div>
        ${[['Damage', S.dmg.toFixed(1)], ['Attack Speed', S.atkSpd.toFixed(2) + '×'], ['Reach', S.reach.toFixed(1)], ['Crit Chance', Math.round(S.crit * 100) + '%'], ['Crit Damage', Math.round(S.critDmg * 100) + '%'], ['Armor', S.armor + ` (−${Math.round((S.armor / (S.armor + 40)) * 100)}% dmg)`], ['Block', Math.round(S.block * 60) + '%'], ['Max Health', S.maxHp], ['Max Stamina', S.maxSt], ['Health Regen', S.regen.toFixed(1) + '/s'], ['Move Speed', S.move.toFixed(1)], ['Lifesteal', Math.round(S.lifesteal * 100) + '%']].map(([k, v]) => `<div class="sl"><span>${k}</span><b>${v}</b></div>`).join('')}
        <div class="sh">Record</div><div class="sl"><span>Foes defeated</span><b>${kills}</b></div><div class="sl"><span>Quests completed</span><b>${Object.values(pd.quests).filter((q) => q.state === 'done').length}</b></div><div class="sl"><span>Time played</span><b>${Math.floor(mins / 60)}h ${mins % 60}m</b></div><div class="sl"><span>Coliseum cups won</span><b>${Object.values(pd.arenaWins || {}).reduce((a, b) => a + b, 0)}</b></div><div class="sl"><span>Arena Tokens</span><b>⚜ ${pd.tokens || 0}</b></div>
      </div>
      <div class="col"><div class="sh">Skills</div>
        ${SKILLS.map((sk) => `<div class="skill ${pd.level >= sk.lvl ? '' : 'locked'}"><div class="si">${sk.icon}</div><div><b>${sk.name}</b> <small>${pd.level >= sk.lvl ? (Game.isTouch ? 'Unlocked' : 'Key: ' + sk.key) : 'Unlocks at Lv ' + sk.lvl}</small><p>${sk.desc}</p><small>${sk.cost} stamina · ${sk.cd}s cooldown</small></div></div>`).join('')}
        <div class="sh">Combat Moves</div>
        <div class="tip">⚔ <b>Combo</b> — attack repeatedly for a 3-hit chain. The finisher depends on your weapon type.</div>
        <div class="tip">⟳ <b>Charged Spin</b> — hold attack to charge, release to unleash.</div>
        <div class="tip">» <b>Dash</b> — invulnerable while dashing. Attack mid-dash for a lunge.</div>
      </div></div>`;
  }

  // ---------------- quests
  function questBadge(id) {
    const s = Quests.status(id);
    return { locked: '🔒', available: '!', active: '◆', done: '✔' }[s];
  }
  function renderQuests() {
    const pd = Game.pd;
    const ids = Object.keys(Quests.DEFS);
    const nav = `<div class="qnav"><button class="${questView === 'journal' ? 'on' : ''}" data-qview="journal">Journal</button><button class="${questView === 'tree' ? 'on' : ''}" data-qview="tree">Quest Tree</button></div>`;
    if (questView === 'tree') return nav + renderTree();
    const groups = [
      ['Active', ids.filter((id) => Quests.status(id) === 'active')],
      ['Available', ids.filter((id) => Quests.status(id) === 'available' && !Quests.DEFS[id].locked)],
      ['Completed', ids.filter((id) => Quests.status(id) === 'done')],
    ];
    if (!selQuest || !Quests.DEFS[selQuest]) selQuest = groups[0][1][0] || groups[1][1][0] || null;
    const list = groups.map(([g, l]) => l.length ? `<div class="qg">${g}</div>` + l.map((id) => { const d = Quests.DEFS[id]; return `<div class="qi ${d.type} ${Quests.status(id)} ${selQuest === id ? 'sel' : ''}" data-quest="${id}"><span class="qb">${questBadge(id)}</span>${esc(d.title)}${pd.tracked === id ? ' <i>tracked</i>' : ''}</div>`; }).join('') : '').join('');
    return nav + `<div class="quests"><div class="qlist">${list || '<div class="hint">No quests yet.</div>'}</div><div class="qdet">${questDetail(selQuest)}</div></div>`;
  }
  function questDetail(id) {
    if (!id) return '<div class="hint">Select a quest.</div>';
    const d = Quests.DEFS[id], s = Quests.status(id), st = Game.pd.quests[id];
    const giver = d.giver && NPCS.N[d.giver] ? NPCS.N[d.giver] : null;
    let stages = '';
    if (d.stages.length) stages = d.stages.map((stg, k) => {
      const cur = st && st.state === 'active' && st.stage === k;
      const done = (st && (st.state === 'done' || st.stage > k));
      if (!done && !cur) return '';
      const objs = cur ? Quests.objectives(id).map((o) => `<div class="qo ${o.done ? 'done' : ''}">${o.done ? '✔' : '○'} ${esc(o.label)} ${o.count > 1 ? `<b>${Math.min(o.prog, o.count)}/${o.count}</b>` : ''}</div>`).join('') : '';
      return `<div class="qs ${done ? 'done' : 'cur'}">${done ? '✔' : '▸'} ${esc(stg.text)}${objs}</div>`;
    }).join('');
    const R = d.rewards || {};
    const rew = [R.xp ? `<span>✦ ${R.xp} XP</span>` : '', R.gold ? `<span>● ${R.gold} gold</span>` : '', ...(R.items || []).map((i) => i.startsWith('@') ? `<span>🎁 ${{ '@epic_weapon': 'Epic weapon', '@rare_weapon': 'Rare forged weapon', '@rare_ring': 'Rare ring', '@lucky_charm': 'Lucky charm', '@armor': 'Rare armor', '@goblin_armor': 'Goblinwork armor' }[i]}</span>` : `<span>${Items.STATIC[i] ? esc(Items.STATIC[i].name) : Items.UNIQUES[i] ? '★ ' + esc(Items.UNIQUES[i].name) : i}</span>`)].join('');
    return `<div class="qh ${d.type}">${d.type === 'main' ? (d.chapter ? esc(d.chapter) : 'Main Story') : 'Side Quest'}</div><div class="qt">${esc(d.title)}</div>
      ${giver ? `<div class="qgv"><img src="${Portraits.dataURL(giver.portrait)}"> ${esc(giver.name)} <small>${esc(giver.title)}</small></div>` : ''}
      <div class="qd">${esc(d.desc)}</div>
      ${s === 'available' ? `<div class="qs cur">▸ Speak with ${giver ? esc(giver.name) : 'the quest giver'} to begin.${d.level > Game.pd.level ? ` <em>(Recommended Lv ${d.level})</em>` : ''}</div>` : ''}
      ${s === 'locked' ? `<div class="qs">🔒 ${d.locked ? 'This chapter has not yet been written…' : 'Complete earlier quests to unlock.'}</div>` : ''}
      ${stages}${rew ? `<div class="qr"><b>Rewards</b> ${rew}</div>` : ''}
      ${s === 'active' && Game.pd.tracked !== id ? `<button class="pri" data-track="${id}">Track Quest</button>` : ''}`;
  }
  function renderTree() {
    const ids = Object.keys(Quests.DEFS);
    const nodes = ids.map((id) => {
      const d = Quests.DEFS[id], s = Quests.status(id);
      const x = d.tree.col * 150 + 20, y = d.tree.row * 78 + 40;
      return `<div class="tn ${d.type} ${s}" style="left:${x}px;top:${y}px" data-quest="${id}" data-tid="${id}"><span class="qb">${questBadge(id)}</span><div><b>${s === 'locked' && d.locked ? '???' : esc(d.title)}</b><small>${d.type === 'main' ? 'Main' : 'Side'} · Lv ${d.level || 1}${d.type === 'side' && d.prereq && Quests.DEFS[d.prereq[0]].type === 'main' && Quests.status(id) === 'locked' ? ' · after Ch.1' : ''}</small></div></div>`;
    }).join('');
    const heads = `<div class="th" style="left:20px">Main Story</div><div class="th" style="left:170px">Farmer Hobb</div><div class="th" style="left:320px">Forge & Gate</div><div class="th" style="left:470px">Goblin Tavern</div><div class="th" style="left:620px">Villagers</div><div class="th" style="left:770px">Chapel & Wilds</div><div class="th" style="left:920px">Ashen Road</div><div class="th" style="left:1070px">Coppergulch</div><div class="th" style="left:1220px">Goblin Coliseum</div><div class="th" style="left:1370px">Greyfall</div>`;
    return `<div class="tree"><div class="tw"><svg id="treesvg"></svg>${heads}${nodes}</div></div>`;
  }
  function drawTreeLines() {
    const svg = $('#treesvg'); if (!svg) return;
    let h = '';
    for (const id in Quests.DEFS) {
      const d = Quests.DEFS[id];
      for (const p of d.prereq || []) {
        const a = Quests.DEFS[p];
        if (a.tree.col !== d.tree.col) continue;
        const x1 = a.tree.col * 150 + 20 + 65, y1 = a.tree.row * 78 + 40 + 44, x2 = d.tree.col * 150 + 20 + 65, y2 = d.tree.row * 78 + 40;
        const done = Quests.isDone(p);
        h += `<path d="M${x1},${y1} C${x1},${(y1 + y2) / 2} ${x2},${(y1 + y2) / 2} ${x2},${y2}" stroke="${done ? '#ffd34a' : '#4a3a6a'}" stroke-width="3" fill="none" stroke-dasharray="${Quests.DEFS[id].locked ? '6 5' : ''}"/>`;
      }
    }
    svg.innerHTML = h;
  }

  // ---------------- map
  const WORLD = [
    { id: 'emberwick', n: 'Emberwick', x: 0.32, y: 0.62, d: 'Village of the Hearthflame' },
    { id: 'whisperwood', n: 'Whisperwood', x: 0.42, y: 0.4, d: 'Ancient glowing forest' },
    { id: 'rotfang_den', n: 'Rotfang Den', x: 0.6, y: 0.28, d: 'Lair of the Rotfang clan' },
    { id: 'crypt', n: 'Chapel Crypt', x: 0.22, y: 0.76, d: 'Beneath the chapel of Emberwick' },
    { id: 'ashen', n: 'The Ashen Road', x: 0.72, y: 0.52, d: 'Scorched lands and the sealed Ashen Gate' },
    { id: 'coppergulch', n: 'Coppergulch', x: 0.1, y: 0.58, d: 'Canyon gold-mining town' },
    { id: 'coliseum', n: 'Goblin Coliseum', x: 0.13, y: 0.71, d: 'Underground combat tournament' },
    { id: 'greyfall', n: 'Greyfall', x: 0.8, y: 0.36, d: 'The grey land beyond the Ashen Gate' },
    { id: 'cinderhold', n: 'Cinderhold Keep', x: 0.86, y: 0.27, d: "The Grey Knight's keep" },
    { id: 'peaks', n: 'Crystal Peaks', x: 0.62, y: 0.12, d: '???', locked: true },
    { id: 'sunken', n: 'Sunken Kingdom', x: 0.15, y: 0.3, d: '???', locked: true },
    { id: 'throne', n: 'The Hollow Throne', x: 0.93, y: 0.16, d: '???', locked: true },
  ];
  function renderMap() {
    const m = Game.map;
    return `<div class="maps"><div class="mcol"><div class="sh">Aethermoor</div><canvas id="worldmap" width="320" height="200"></canvas>
      <div class="legend">${WORLD.map((w) => `<div class="${w.locked ? 'locked' : Game.pd.visited[w.id] ? 'vis' : ''}">${w.locked ? '🔒' : Game.pd.visited[w.id] ? '◆' : '◇'} <b>${esc(w.n)}</b> <small>${esc(w.d)}</small></div>`).join('')}</div></div>
      <div class="mcol"><div class="sh">${esc(m.name)}</div><canvas id="localmap"></canvas><div class="legend small"><span style="color:#fff">■ You</span> <span style="color:#ffd34a">■ Quest</span> <span style="color:#8ad0ff">■ Turn-in</span> <span style="color:#ff5a5a">■ Foe</span> <span style="color:#ddd">■ Exit</span></div></div></div>`;
  }
  function drawMapTab() {
    const wc = $('#worldmap');
    if (wc) {
      const ctx = wc.getContext('2d'); ctx.imageSmoothingEnabled = false;
      const W = wc.width, H = wc.height;
      ctx.fillStyle = '#16203a'; ctx.fillRect(0, 0, W, H);
      const rng = new U.RNG(7);
      for (let k = 0; k < 18; k++) { Px.ellipse(ctx, rng.range(0, W), rng.range(0, H), rng.range(20, 60), rng.range(10, 24), '#1e2c4c'); }
      // landmasses
      const isle = (x, y, rx, ry, col) => { Px.ellipse(ctx, x, y + 4, rx, ry, '#3a2e50'); Px.ellipse(ctx, x, y, rx, ry, col); Px.ellipse(ctx, x - rx * 0.2, y - ry * 0.25, rx * 0.6, ry * 0.5, U.shade(col, 0.15)); };
      isle(W * 0.38, H * 0.5, 80, 46, '#3a7a4a'); isle(W * 0.72, H * 0.42, 56, 34, '#6a5a6a'); isle(W * 0.15, H * 0.32, 30, 18, '#3a6a7a'); isle(W * 0.62, H * 0.13, 34, 14, '#7a8ab0'); isle(W * 0.9, H * 0.2, 24, 16, '#4a3a4a'); isle(W * 0.1, H * 0.64, 34, 26, '#b0703a'); isle(W * 0.82, H * 0.32, 30, 22, '#7a7a86');
      for (let i = 0; i < WORLD.length - 1; i++) { const a = WORLD[i], b = WORLD[i + 1]; if (i > 1) break; ctx.strokeStyle = '#e8d8a0'; ctx.setLineDash([3, 3]); ctx.beginPath(); ctx.moveTo(a.x * W, a.y * H); ctx.lineTo(b.x * W, b.y * H); ctx.stroke(); }
      ctx.setLineDash([]);
      for (const w of WORLD) {
        const x = w.x * W, y = w.y * H;
        const here = Game.map.id === w.id;
        ctx.fillStyle = w.locked ? '#5a5070' : Game.pd.visited[w.id] ? '#ffd34a' : '#c8c0e0';
        ctx.fillRect(x - 3, y - 3, 6, 6);
        if (here) { ctx.strokeStyle = '#ffffff'; ctx.strokeRect(x - 6, y - 6, 12, 12); }
        Px.text(ctx, w.locked ? '???' : w.n.toUpperCase(), x, y + 7, w.locked ? '#7a7090' : '#ffffff', { align: 'center', outline: '#101020' });
      }
    }
    const lc = $('#localmap');
    if (lc) {
      const mm = miniFor(Game.map);
      const sc = Math.max(1, Math.floor(Math.min(360 / mm.c.width, 240 / mm.c.height) * 2) / 2);
      lc.width = mm.c.width; lc.height = mm.c.height;
      lc.style.width = mm.c.width * sc + 'px'; lc.style.height = mm.c.height * sc + 'px';
      const ctx = lc.getContext('2d'); ctx.imageSmoothingEnabled = false;
      ctx.drawImage(mm.c, 0, 0);
      const m = Game.map, P = Game.player;
      const dot = (x, y, col, s = 3) => { ctx.fillStyle = col; ctx.fillRect(Math.round(mm.ox + (x - y) * mm.S) - 1, Math.round(mm.oy + (x + y) * mm.S / 2) - 1, s, s); };
      for (const ex of m.exits) dot((ex.x0 + ex.x1) / 2, (ex.y0 + ex.y1) / 2, '#dddddd', 4);
      for (const e of m.entities) {
        if (e instanceof NPC && !e.hidden) { const mk = Quests.markerFor(e.npcId); if (mk) dot(e.x, e.y, mk === '!' ? '#ffd34a' : '#8ad0ff', 4); }
        if (e instanceof Enemy && !e.dead) dot(e.x, e.y, '#ff5a5a', 2);
      }
      dot(P.x, P.y, '#ffffff', 4);
    }
  }

  // ---------------- system
  function renderSystem() {
    const s = Game.settings;
    const vol = (k, n) => `<label class="vol">${n}<input type="range" min="0" max="100" value="${Math.round(s[k] * 100)}" data-vol="${k}"></label>`;
    return `<div class="sys"><div class="col"><div class="sh">Game</div>
      <button class="pri" data-sys="save">💾 Save Game</button><button data-sys="load" ${Game.hasSave() ? '' : 'disabled'}>📂 Load Last Save</button><button data-sys="new">✦ New Game</button><button data-sys="full">⛶ Toggle Fullscreen</button>
      <div class="sh">Audio</div>${vol('master', 'Master')}${vol('music', 'Music')}${vol('sfx', 'Effects')}
      <div class="sh">Options</div><button data-sys="shake">Screen shake: <b>${s.shake ? 'ON' : 'OFF'}</b></button><button data-sys="fps">Show FPS: <b>${s.fps ? 'ON' : 'OFF'}</b></button></div>
      <div class="col"><div class="sh">Controls — Keyboard & Mouse</div>
      <div class="keys"><span><kbd>WASD</kbd> Move</span><span><kbd>J</kbd>/<kbd>LMB</kbd> Attack (hold to charge)</span><span><kbd>Space</kbd>/<kbd>RMB</kbd> Dash</span><span><kbd>E</kbd> Interact / Talk</span><span><kbd>Q</kbd> <kbd>R</kbd> <kbd>F</kbd> Skills</span><span><kbd>1</kbd>/<kbd>H</kbd> Quick heal</span><span><kbd>I</kbd> Inventory</span><span><kbd>L</kbd> Quests</span><span><kbd>C</kbd> Character</span><span><kbd>M</kbd> Map</span><span><kbd>Esc</kbd> Menu</span><span>Mouse aims your attacks</span></div>
      <div class="sh">Touch (landscape)</div><div class="keys"><span>Left side: drag to move</span><span>⚔ Attack — hold to charge</span><span>» Dash</span><span>Skills, potion and Talk buttons on the right</span></div>
      <div class="sh">Gamepad</div><div class="keys"><span>Stick: move · A: attack · B: dash · X: interact · Y: heal · LB/RB/RT: skills · Start: menu</span></div>
      <div class="credits">Embers of Aethermoor — Act I: The Dimming Flame<br>All art, music & sound generated procedurally in code.</div></div></div>`;
  }
  function fullscreen() {
    const d = document.documentElement;
    try {
      if (!document.fullscreenElement && !document.webkitFullscreenElement) {
        const req = d.requestFullscreen || d.webkitRequestFullscreen;
        if (!req) return;
        const pr = req.call(d);
        const lock = () => { try { const o = screen.orientation; if (o && o.lock) o.lock('landscape').catch(() => {}); } catch (e) { /* ignore */ } };
        if (pr && pr.then) pr.then(lock).catch(() => {}); else lock();
      } else {
        const ex = document.exitFullscreen || document.webkitExitFullscreen;
        if (ex) { const pr = ex.call(document); if (pr && pr.catch) pr.catch(() => {}); }
      }
    } catch (e) { /* fullscreen not supported (e.g. iPhone Safari) */ }
  }

  // ------------------------------------------------------------ shop
  function openShop(id) {
    shopId = id; shopSel = null;
    $('#shop').classList.add('on');
    GameAudio.play('uiOpen');
    renderShop();
  }
  function closeShop() { if (!shopId) return; shopId = null; $('#shop').classList.remove('on'); GameAudio.play('uiClose'); Input.clearAll(); }
  function renderShop() {
    const items = Shops.get(shopId);
    const pd = Game.pd;
    const sItem = shopSel ? (shopSel.side === 'buy' ? items.find((i) => i.uid === shopSel.uid) : pd.inv.find((i) => i.uid === shopSel.uid)) : null;
    $('#shop').innerHTML = `<div class="panel"><div class="tabs"><div class="shopname">${esc(Shops.names[shopId])}</div>${shopId === 'brix' ? `<span class="gold tok">⚜ ${pd.tokens || 0} tokens</span>` : ''}<span class="gold">● ${U.fmt(pd.gold)}</span><button class="close" data-shopclose="1">✕</button></div>
      <div class="body shopbody"><div class="col"><div class="sh">For Sale</div><div class="grid">${items.map((it) => cell(it, `data-buyi="${it.uid}"`).replace('class="cell', `class="cell ${shopSel && shopSel.uid === it.uid ? 'sel' : ''}`)).join('')}</div></div>
      <div class="col"><div class="sh">Your Bag <small>(tap to sell)</small></div><div class="grid">${pd.inv.map((it) => cell(it, `data-selli="${it.uid}"`).replace('class="cell', `class="cell ${shopSel && shopSel.uid === it.uid ? 'sel' : ''}`)).join('')}</div></div>
      <div class="col detail">${detail(sItem, shopSel ? shopSel.side : 'buy')}</div></div></div>`;
  }
  function onShopClick(e) {
    const t = e.target;
    if (t.closest('[data-shopclose]')) { closeShop(); return; }
    const b = t.closest('[data-buyi]'); if (b) { shopSel = { side: 'buy', uid: b.dataset.buyi }; GameAudio.play('uiClick', { vol: 0.5 }); renderShop(); return; }
    const s = t.closest('[data-selli]'); if (s) { shopSel = { side: 'sell', uid: s.dataset.selli }; GameAudio.play('uiClick', { vol: 0.5 }); renderShop(); return; }
    if (t.closest('[data-buy]')) { const it = Shops.get(shopId).find((i) => i.uid === shopSel.uid); if (it && Game.buyItem(it, shopId) && !it.infinite) shopSel = null; renderShop(); return; }
    if (t.closest('[data-sell]')) { const it = Game.pd.inv.find((i) => i.uid === shopSel.uid); if (it) { Game.sellItem(it, 1); if (!Game.pd.inv.includes(it)) shopSel = null; } renderShop(); return; }
    if (t.closest('[data-sellall]')) { const it = Game.pd.inv.find((i) => i.uid === shopSel.uid); if (it) { Game.sellItem(it, it.count); shopSel = null; } renderShop(); return; }
  }

  // ------------------------------------------------------------ title / intro / death
  function buildTitle() {
    const el = $('#title');
    el.innerHTML = `<div class="logo"><div class="l1">EMBERS</div><div class="l2">of</div><div class="l3">AETHERMOOR</div><div class="act">Act I — The Dimming Flame</div></div>
      <div class="tmenu" id="tmenu"><div class="tap">${('ontouchstart' in window) ? 'Tap' : 'Click or press Enter'} to begin</div></div>
      <div class="tfoot">Best played in landscape · Keyboard, mouse, touch & gamepad</div>`;
    el.addEventListener('click', (e) => {
      const b = e.target.closest('[data-t]');
      if (b) {
        GameAudio.play('uiClick');
        if (b.dataset.t === 'continue') { closeTitle(); Game.continueGame(); }
        if (b.dataset.t === 'new') { if (Game.hasSave() && !confirm('Start a new adventure? Your saved progress will be overwritten.')) return; closeTitle(); Game.newGame(); }
        if (b.dataset.t === 'full') fullscreen();
        return;
      }
      titleGesture();
    });
    el.addEventListener('touchstart', () => {}, { passive: true });
  }
  let gestured = false;
  function titleGesture() {
    if (gestured) return;
    gestured = true;
    GameAudio.init();
    GameAudio.setVolumes({ master: Game.settings.master, music: Game.settings.music, sfx: Game.settings.sfx });
    GameAudio.setMusic('title');
    GameAudio.setAmbience({ wind: 0.3, birds: 0.3 });
    if (Game.isTouch) fullscreen();
    $('#tmenu').innerHTML = (Game.hasSave() ? '<button class="pri" data-t="continue">Continue</button>' : '') + `<button class="${Game.hasSave() ? '' : 'pri'}" data-t="new">New Game</button><button data-t="full">Fullscreen</button>`;
    GameAudio.play('uiOpen');
  }
  function closeTitle() { titleOpen = false; $('#title').classList.add('gone'); $('#hud').classList.remove('hidden'); document.body.classList.add('playing'); }
  const INTRO = [
    'The land of Aethermoor is fading.',
    'A grey sickness called the Hollowing drains the color from the world, field by field, forest by forest.',
    'Only a few places still glow. One of them is Emberwick, a quiet village gathered around an ancient fire.',
    'You are a wanderer with a sword, a long road behind you, and no idea what waits ahead.',
  ];
  let introI = 0;
  function intro() {
    introOpen = true; introI = 0;
    $('#intro').classList.add('on');
    $('#intro').onclick = () => introNext();
    showIntro();
  }
  function showIntro() { $('#intro').innerHTML = `<div class="it">${esc(INTRO[introI])}</div><div class="ic">${introI < INTRO.length - 1 ? '▼' : 'Begin ▶'}</div>`; }
  function introNext() {
    introI++;
    GameAudio.play('uiClick', { vol: 0.5 });
    if (introI >= INTRO.length) {
      introOpen = false; $('#intro').classList.remove('on');
      Input.clearAll();
      location('Emberwick', 'Village of the Hearthflame', true);
      setTimeout(() => toast(Game.isTouch ? 'Drag on the left to move. ⚔ to attack. Look for the ! above heads.' : 'WASD to move · J/Click to attack · Space to dash · E to talk', '#ffe8a0'), 3800);
      return;
    }
    showIntro();
  }
  function death() {
    deathOpen = true;
    $('#death').innerHTML = `<div class="dt">YOU HAVE FALLEN</div><div class="ds">${Hollow.respawnPoint() ? 'The embers you lit call you back…' : 'The Hearthflame calls you back…'}</div><button class="pri" id="risebtn">Rise Again</button>`;
    $('#death').classList.add('on');
    $('#risebtn').onclick = rise;
  }
  function rise() {
    if (!deathOpen) return;
    deathOpen = false; $('#death').classList.remove('on');
    Game.respawn();
  }

  return {
    init, hud, refresh, update, toast, itemToast, banner, location, saved, bossBar, bossIntro, setInteract,
    dialogue, dialogueRaw, read, openMenu, toggleMenu, closeMenu, closeAll, anyOpen, blocking, pausesGame, openShop, intro, death,
  };
})();
