// ============================================================================
// maps.js — map definitions: Emberwick, the Goblin Tavern, Whisperwood, Rotfang Den
// build(m) creates terrain + static props; populate(m) spawns living things
// ============================================================================
'use strict';

const MAPS = {};

// shared helpers
function treeRing(m, inset, kinds, density = 0.75, gaps = []) {
  for (let j = 0; j < m.h; j++) for (let i = 0; i < m.w; i++) {
    const edge = Math.min(i, j, m.w - 1 - i, m.h - 1 - j);
    if (edge >= inset) continue;
    if (gaps.some((g) => i >= g[0] && i <= g[2] && j >= g[1] && j <= g[3])) continue;
    if (m.type(i, j) === T.VOID || m.height(i, j) !== 0 || !m.walkableTile(i, j)) continue;
    if (m.rng.next() > density) continue;
    if (m.nearProp(i + 0.5, j + 0.5, 0.8)) continue;
    m.prop(m.rng.pick(kinds), i + 0.5 + m.rng.range(-0.2, 0.2), j + 0.5 + m.rng.range(-0.2, 0.2));
  }
}
// carve an irregular island edge: tiles beyond a noisy radius become void
function islandEdge(m, margin, seed) {
  for (let j = 0; j < m.h; j++) for (let i = 0; i < m.w; i++) {
    const e = Math.min(i, j, m.w - 1 - i, m.h - 1 - j);
    const n = U.valueNoise(i * 0.18, j * 0.18, seed) * margin;
    if (e < n - 0.5) m.setT(i, j, T.VOID, 0);
  }
}

// turn void tiles that touch floor into wall columns: tall behind the floor, short in front
function wallify(m, side = 'rock', tall = 2.5, short = 1) {
  const W = m.w, H = m.h;
  const floor = new Uint8Array(W * H);
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) floor[j * W + i] = m.type(i, j) !== T.VOID ? 1 : 0;
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
    if (floor[j * W + i]) continue;
    let near = false, front = false;
    for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) {
      const a = i + di, b = j + dj;
      if (a < 0 || b < 0 || a >= W || b >= H || !floor[b * W + a]) continue;
      near = true; if (di > 0 || dj > 0) front = true;
    }
    if (!near) continue;
    m.setT(i, j, T.ROCK, front ? tall : short);
    m.sides[m.idx(i, j)] = side;
  }
}

// ======================================================= EMBERWICK
MAPS.emberwick = {
  id: 'emberwick', name: 'Emberwick', subtitle: 'Village of the Hearthflame', w: 46, h: 46, seed: 1101, base: T.GRASS,
  env: { sky: true, music: 'village', ambience: { wind: 0.35, birds: 0.6, water: 0.15 }, petals: 1, leaves: 0.4, fireflies: 1, wind: 1 },
  build(m) {
    m.fill(T.GRASS);
    // meadow patches
    for (let j = 0; j < m.h; j++) for (let i = 0; i < m.w; i++) if (U.fbm(i * 0.12, j * 0.12, 77) > 0.6) m.setT(i, j, T.MEADOW);
    islandEdge(m, 3.2, 5);
    // ---- river (east), flowing along y
    for (let j = 0; j < m.h; j++) {
      const cx = 37 + Math.sin(j * 0.22) * 1.6;
      for (let i = Math.floor(cx - 1.6); i <= Math.ceil(cx + 1.6); i++) {
        const d = Math.abs(i + 0.5 - cx);
        if (m.type(i, j) === T.VOID) continue;
        m.setT(i, j, d < 0.9 ? T.DEEP : d < 1.7 ? T.WATER : T.SAND);
      }
      for (const off of [-2.4, 2.4]) { const i = Math.floor(cx + off); if (m.type(i, j) !== T.VOID && m.type(i, j) === T.GRASS || m.type(i, j) === T.MEADOW) m.setT(i, j, T.SAND); }
    }
    // ---- roads
    m.rect(19, 19, 26, 26, T.PLAZA);
    m.circle(22.5, 22.5, 5, T.PLAZA, 0, 1.2);
    m.path([[22.5, 18], [22.5, 0]], 1.4, T.COBBLE);               // north road to gate
    m.path([[22.5, 4], [22.5, 0]], 2.6, T.COBBLE);
    m.path([[27, 22.5], [45.5, 22.5]], 1.3, T.COBBLE);            // east road (to the Ashen Road)
    for (let j = 21; j <= 24; j++) for (let i = 34; i <= 40; i++) if (Terrain.TDEF[m.type(i, j)].liquid || m.type(i, j) === T.SAND) m.setT(i, j, T.BRIDGE);
    m.path([[18, 22.5], [6, 24]], 1.2, T.COBBLE);                 // west road
    m.path([[22.5, 27], [22.5, 40]], 1.2, T.DIRT);                // south lane
    m.path([[22.5, 34], [12, 36], [8, 38]], 0.9, T.DIRT);
    m.path([[22.5, 34], [30, 36]], 0.9, T.DIRT);
    m.path([[16, 17], [16, 20], [19, 21]], 0.8, T.DIRT);          // hall path
    m.path([[28.5, 19.5], [26, 21]], 0.8, T.DIRT);                // tavern path
    m.path([[41, 22.5], [42, 14], [41, 8]], 0.9, T.DIRT);         // farm lane (east bank)
    // ---- chapel hill (south-west) raised plateau with stairs
    for (let j = 27; j <= 34; j++) for (let i = 3; i <= 11; i++) if (m.type(i, j) !== T.VOID) m.setT(i, j, T.GRASS, 1);
    m.setT(11, 30, T.COBBLE, 1); m.setT(12, 30, T.COBBLE, 0.5); m.setT(11, 31, T.COBBLE, 1); m.setT(12, 31, T.COBBLE, 0.5);
    m.path([[12.5, 30.5], [17, 26], [19, 24]], 0.8, T.DIRT);
    m.rect(5, 30, 10, 31, T.COBBLE, 1);
    // ---- farm fields (east bank)
    m.rect(41, 9, 44, 13, T.FARM); m.rect(41, 15, 44, 19, T.FARM);
    // south garden plots
    m.rect(26, 37, 29, 39, T.FARM);

    // ---- buildings
    m.building(25, 13, { name: 'The Goblin Tavern', w: 7, d: 5, wallH: 40, roofH: 26, ridge: 'x', stories: 2, roofCol: ['#1e5a3a', '#2e8a4a', '#5ac46a'], wallCol: '#e8d8b0', beamCol: '#4a2e18', door: { side: 'L', at: 0.5, wide: true, to: 'tavern', spawn: 'door', color: '#8a4a24' }, chimney: { x: 0.18, y: 0.3 }, flowers: true, windowDensity: 0.45, seed: 7 });
    m.building(12, 13, { name: "Elder's Hall", w: 6, d: 4, wallH: 30, roofH: 22, ridge: 'x', roofCol: ['#2a3a7a', '#3a5ab0', '#6a8ae0'], wallCol: '#f0e4c8', door: { side: 'L', at: 0.5, wide: true }, chimney: { x: 0.8, y: 0.3 }, flowers: true, seed: 2 });
    m.building(29, 25, { name: 'Smithy', w: 4, d: 3, wall: 'stone', wallH: 22, roofH: 16, ridge: 'y', roofCol: ['#3a2a2a', '#5a3a3a', '#7a5a4a'], door: { side: 'R', at: 0.5 }, chimney: { x: 0.2, y: 0.2 }, seed: 3 });
    m.building(5, 27, { name: 'Chapel', w: 4, d: 3, wall: 'stone', wallH: 30, roofH: 22, ridge: 'y', roofCol: ['#5a2a3a', '#8a3a4a', '#b45a6a'], roundWindow: true, stained: true, tower: true, tallWindows: true, door: { side: 'L', at: 0.5, to: 'crypt', spawn: 'entrance' }, seed: 4 });
    m.building(31, 31, { name: "Ada's House", w: 3, d: 3, wallH: 24, roofH: 18, ridge: 'x', roofCol: ['#7a2a24', '#b0443a', '#d8684e'], door: { side: 'L', at: 0.5 }, chimney: { x: 0.7, y: 0.2 }, flowers: true, seed: 5 });
    m.building(13, 36, { name: 'Cottage', w: 4, d: 3, wallH: 24, roofH: 18, ridge: 'x', roofCol: ['#8a6a2a', '#c49a3a', '#e8c45a'], wallCol: '#f4e8d0', door: { side: 'L', at: 0.4 }, chimney: { x: 0.2, y: 0.3 }, flowers: true, seed: 6 });
    m.building(17, 5, { name: 'Guardhouse', w: 3, d: 3, wall: 'stone', wallH: 26, roofH: 14, ridge: 'x', roofCol: ['#3a3a5a', '#5a5a7a', '#7a7a9a'], door: { side: 'R', at: 0.5 }, seed: 8 });
    m.building(41, 3, { name: "Hobb's Farmhouse", w: 4, d: 3, wall: 'wood', wallH: 22, roofH: 18, ridge: 'y', roofCol: ['#7a2a24', '#a8443a', '#d0684e'], door: { side: 'L', at: 0.5 }, chimney: { x: 0.5, y: 0.2 }, seed: 9 });
    m.building(7, 17, { name: 'Cottage', w: 3, d: 3, wallH: 22, roofH: 18, ridge: 'y', roofCol: ['#3a6a4a', '#4a8a5a', '#6ab07a'], door: { side: 'R', at: 0.5 }, chimney: { x: 0.6, y: 0.6 }, flowers: true, seed: 10 });
    m.building(27, 3, { name: 'Cottage', w: 3, d: 3, wallH: 24, roofH: 18, ridge: 'x', roofCol: ['#5a3a7a', '#7a4ab0', '#a47ad8'], door: { side: 'L', at: 0.5 }, flowers: true, seed: 11 });

    // ---- the Hearthflame shrine
    m.prop('brazier', 22.5, 22.5, { id: 'hearthflame', interact: { label: 'Hearthflame', verb: 'Rekindle' } });
    m.prop('well', 25.5, 26, {});
    m.prop('board', 19.6, 19.3, { interact: { label: 'Notice Board', verb: 'Read' }, read: 'board' });
    for (const [x, y] of [[19.2, 26.2], [26.2, 19.2]]) m.prop('cherry', x, y);
    m.prop('cherry', 19, 19.0);
    m.prop('bench', 21.5, 27.4); m.prop('bench', 27.4, 21.3);
    // market
    m.prop('stall', 17.5, 25.5, { v: 0 }); m.prop('stall', 17.6, 28.2, { v: 1 });
    m.prop('crate', 15.8, 26.5); m.prop('barrel', 15.9, 27.3); m.prop('sack', 19.5, 29); m.prop('pot', 15.5, 25);
    // lamps along roads
    for (const [x, y] of [[21, 15], [24, 10], [21, 6], [24, 2.5], [28, 21], [33, 24], [41.5, 21], [18, 21], [11, 24.7], [24, 30], [21, 35], [19, 27.6], [26.5, 27.6]]) m.prop('lamp', x, y);
    // tavern surroundings
    m.prop('barrel', 24.4, 18.4); m.prop('barrel', 24.5, 17.6); m.prop('keg', 32.5, 17.5); m.prop('crate', 32.6, 16.5); m.prop('crate', 32.5, 15.6);
    m.prop('bench', 30.4, 19.6); m.prop('flowerbush', 25.2, 19.3); m.prop('flowerbush', 31.6, 19.3);
    m.prop('sign', 27.3, 19.8, { interact: { label: 'Sign', verb: 'Read' }, read: 'tavernsign' });
    // smithy
    m.prop('forge', 30.5, 29.4); m.prop('anvil', 32.4, 29.6); m.prop('barrel', 33.6, 26.5); m.prop('waterbarrel', 33.6, 27.4); m.prop('crate', 28.3, 28.6);
    // hall
    m.prop('banner', 11.6, 17.4); m.prop('banner', 18.4, 17.4); m.prop('statue', 15, 19.6); m.prop('flowerbush', 12.3, 17.6); m.prop('flowerbush', 17.7, 17.6);
    // chapel yard
    m.prop('lamp', 10.5, 31.5); m.prop('flowerbush', 4, 31.5); m.prop('cherry', 9.5, 33.5); m.prop('bench', 7.5, 33.2);
    m.prop('pillar', 3.5, 33.5, { v: 1 }); m.prop('statue', 10, 28.4);
    // Ada's yard & laundry
    m.prop('laundry', 32.5, 35.5); m.prop('flowerbush', 30.6, 34.4); m.prop('pot', 34.4, 33.5); m.prop('pot', 34.4, 32.7);
    // cottage gardens
    m.prop('fencex', 26.5, 36.6); m.prop('fencex', 27.5, 36.6); m.prop('fencex', 28.5, 36.6); m.prop('fencex', 29.5, 36.6);
    for (let i = 26; i <= 29; i++) for (let j = 37; j <= 39; j++) m.prop(j === 38 ? 'pumpkin' : 'cabbage', i + 0.5, j + 0.5);
    m.prop('hay', 11, 40); m.prop('cart', 17.5, 39.5); m.prop('barrel', 12.2, 39.6);
    // guard post
    m.prop('banner', 20.6, 3.5); m.prop('banner', 24.4, 3.5); m.prop('crate', 16.3, 8.6); m.prop('barrel', 16.4, 9.4);
    // farm (east bank)
    for (let i = 41; i <= 44; i++) for (let j = 9; j <= 13; j++) if (m.type(i, j) === T.FARM) m.prop((j % 2) ? 'wheat' : 'cabbage', i + 0.5, j + 0.5);
    for (let i = 41; i <= 44; i++) for (let j = 15; j <= 19; j++) if (m.type(i, j) === T.FARM) m.prop((i % 2) ? 'wheat' : 'pumpkin', i + 0.5, j + 0.5);
    m.prop('hay', 40, 7); m.prop('hay', 39.6, 15.2); m.prop('cart', 40.4, 25.5); m.prop('fencey', 40.4, 10); m.prop('fencey', 40.4, 11); m.prop('fencey', 40.4, 12);
    m.prop('fencey', 40.4, 16); m.prop('fencey', 40.4, 17); m.prop('fencey', 40.4, 18);
    // river reeds
    for (let j = 2; j < 44; j += 3) { const cx = 37 + Math.sin(j * 0.22) * 1.6; m.prop('reeds', cx - 1.9, j + 0.5); if (j % 2) m.prop('reeds', cx + 1.9, j + 1.2); }
    // overlook at the south cliff
    m.prop('bench', 22.5, 42.6); m.prop('lamp', 24.5, 42.4); m.prop('flowerbush', 20.3, 42.2);
    // trees: ring + scattered
    treeRing(m, 4, ['oak', 'oak', 'birch', 'autumn', 'pine', 'oak'], 0.7, [[17, 0, 28, 5], [40, 20, 45, 25]]);
    m.scatter([{ t: 'oak', w: 4 }, { t: 'birch', w: 2 }, { t: 'cherry', w: 1 }, { t: 'bush', w: 3 }, { t: 'flowerbush', w: 3 }, { t: 'berrybush', w: 1 }, { t: 'rock', w: 1.5 }, { t: 'stump', w: 0.6 }], 3, 3, 43, 43, 70, (x, y, i, j) => {
      const t = m.type(i, j);
      if (t !== T.GRASS && t !== T.MEADOW) return false;
      if (Math.hypot(x - 22.5, y - 22.5) < 8) return false;
      return true;
    });
    // spawns
    m.spawn('start', 22.5, 9.5, Math.PI * 0.6);
    m.spawn('from_forest', 22.5, 2.6, Math.PI * 0.5);
    m.spawn('door', 28.5, 19.3, Math.PI * 0.5);
    m.spawn('hearth', 22.5, 24.8, -Math.PI / 2);
    m.spawn('chapel', 7, 31.4, Math.PI * 0.5);
    m.prop('tomb', 4.6, 32.7, { v: 0 }); m.prop('tomb', 6.0, 33.7, { v: 1 }); m.prop('tomb', 8.7, 32.4, { v: 2 }); m.prop('tomb', 3.8, 29.2, { v: 3 }); m.prop('candles', 9.4, 29.6, { v: 1 });
    m.exit(18.6, -1, 26.4, 1.1, 'whisperwood', 'from_village', 'Whisperwood', T.COBBLE);
    m.exit(44.7, 20.6, 47, 24.4, 'ashen', 'from_village', 'Ashen Road', T.COBBLE);
    m.spawn('from_ashen', 43, 22.5, Math.PI * 0.9);
    m.prop('sign', 42.6, 24.3, { interact: { label: 'Signpost', verb: 'Read' }, read: 'eastsign' });
    m.prop('pillar', 18.4, 2.2, { v: 0 }); m.prop('pillar', 26.6, 2.2, { v: 1 });
    m.prop('sign', 25.2, 2.6, { interact: { label: 'Signpost', verb: 'Read' }, read: 'gatesign' });
  },
  populate(m, add) {
    add.npc('maren', 21.4, 25.4, { behavior: 'idle', face: -Math.PI * 0.75 });
    add.npc('gutz', 27.4, 19.6, { behavior: 'idle', face: Math.PI * 0.5 });
    add.npc('brenna', 31.6, 29.8, { behavior: 'work', face: 0 });
    add.npc('hobb', 42.5, 14.5, { behavior: 'wander', radius: 2.5 });
    add.npc('ada', 32.5, 34.6, { behavior: 'wander', radius: 1.5 });
    add.npc('tilly', 24.5, 28.2, { behavior: 'wander', radius: 2.5, speed: 1.8 });
    add.npc('elowen', 9.3, 31.1, { behavior: 'idle', face: Math.PI * 0.9 });
    add.npc('rowan', 21.3, 4.5, { behavior: 'idle', face: Math.PI * 0.5 });
    add.npc('quill', 17.6, 26.8, { behavior: 'idle', face: 0 });
    add.npc('villager1', 25, 32, { behavior: 'wander', radius: 4 });
    add.npc('villager2', 16, 21.5, { behavior: 'wander', radius: 2 });
    add.npc('pib', 26.4, 20.6, { behavior: 'wander', radius: 2.5, speed: 2.2, cond: () => Quests.isDone('mq2') });
    // critters
    for (let k = 0; k < 5; k++) add.critter('chicken', 42 + Math.random() * 2, 20 + Math.random() * 2);
    add.critter('chicken', 28, 38.5); add.critter('chicken', 29, 39.2);
    add.critter('cat', 30.5, 20.4, { col: '#e08a3a' });
    add.critter('cat', 14.5, 33.5, { col: '#3a3a4a' });
    for (let k = 0; k < 6; k++) add.critter('bird', 20 + Math.random() * 6, 20 + Math.random() * 6);
    for (let k = 0; k < 6; k++) add.critter('butterfly', 8 + Math.random() * 30, 8 + Math.random() * 30);
  },
  reads: {
    board: ['NOTICE BOARD', '• WANTED: Brave souls to deal with slimes. See Farmer Hobb.', '• LOST: Grey cat, answers to "Mittens". Grumpy. — Tilly', '• Wolves sighted past the north gate. — Capt. Rowan', '• Iron needed at the forge! Good pay. — Brenna', '• BOUNTIES: Grimtooth the Alpha, Skullcrusher Mog. See Capt. Rowan.', '• Strange sounds beneath the chapel at night. — Sister Elowen', '• Herbs, brews & curses removed. Ask for Nettle at the Whisperwood pond.'],
    tavernsign: ['THE GOBLIN TAVERN', '"Best stew in Aethermoor. Goblins welcome. Rotfangs NOT."'],
    eastsign: ['THE ASHEN ROAD', 'East, past the bridge: the scorched lands and the old Ashen Gate.', 'DANGER. Travelers should be Lv 5 or higher. — Capt. Veyra, Ashwatch Outpost'],
    gatesign: ['NORTH GATE', 'Follow the road through the stone gate to reach the Whisperwood.', 'Beware: wolves, slimes, and worse.'],
  },
};

// ======================================================= GOBLIN TAVERN (interior)
MAPS.tavern = {
  id: 'tavern', name: 'The Goblin Tavern', subtitle: 'Est. by the Mossbottom Clan', w: 15, h: 13, seed: 2202, base: T.WOOD,
  env: { sky: false, indoor: true, music: 'tavern', ambience: { crowd: 0.6, fire: 0.4 }, ambient: '#b09098' },
  build(m) {
    m.fill(T.WOOD);
    // back walls (north row j=0, west column i=0)
    for (let i = 0; i < m.w; i++) { m.setT(i, 0, T.WOOD, 3); m.sides[m.idx(i, 0)] = 'wood'; }
    for (let j = 0; j < m.h; j++) { m.setT(0, j, T.WOOD, 3); m.sides[m.idx(0, j)] = 'wood'; }
    m.decal((ctx, P) => {
      const [x, y] = P(7, 8.5); Props.rugDecal(ctx, x, y, 4, 3, ['#7a1a2a', '#b43a3a', '#d8a050']);
      const [x2, y2] = P(4, 9); Props.rugDecal(ctx, x2, y2, 2, 2, ['#2a3a6a', '#3a5ab0', '#e0c060']);
    });
    m.noTuftRect(0, 0, m.w - 1, m.h - 1);
    // bar
    m.prop('bar', 2.2, 3.2);
    for (let k = 0; k < 4; k++) m.prop('stool', 2.8 + k * 1.2, 4.6);
    for (let k = 0; k < 4; k++) m.prop('keg', 1.6 + k * 0.7, 1.5);
    m.prop('shelf', 5.5, 1.25, { v: 0 }); m.prop('shelf', 7.2, 1.25, { v: 1 });
    // fireplace + kitchen
    m.prop('fireplace', 10.3, 1.4);
    m.prop('cauldron', 13, 2.6);
    m.prop('barrel', 13.7, 1.6); m.prop('sack', 12.5, 1.6); m.prop('crate', 13.8, 4.2);
    m.prop('trophy', 8.6, 1.08);
    // tables
    for (const [x, y] of [[4, 7.5], [8.5, 6.5], [6.5, 10], [10.5, 9.5]]) {
      m.prop('roundtable', x, y);
      m.prop('stool', x - 1, y); m.prop('stool', x + 1, y); m.prop('stool', x, y + 1); m.prop('stool', x, y - 1);
    }
    // stage
    m.prop('barrel', 13.6, 8); m.prop('barrel', 13.6, 10.6);
    m.prop('chandelier', 5.5, 6); m.prop('chandelier', 10, 8);
    m.prop('lamp', 1.4, 11.3);
    m.prop('bed', 2, 9.6, { interact: { label: 'Bed', verb: 'Sleep' } });
    m.spawn('door', 7.5, 11.2, -Math.PI * 0.75);
    m.exit(6.6, 12.2, 8.4, 13.5, 'emberwick', 'door', 'Emberwick', T.WOOD);
    m.light(7.5, 12.5, 10, 60, '#ffd8a0', 0.6);
  },
  populate(m, add) {
    add.npc('grizzlewort', 4.2, 2.2, { behavior: 'idle', face: Math.PI * 0.5, talkRange: 2.8 });
    add.npc('bogwort', 12.4, 3.4, { behavior: 'idle', face: -0.3, talkRange: 2 });
    add.npc('fizzwick', 12.6, 9.3, { behavior: 'bard', face: Math.PI * 0.85 });
    add.npc('snik', 6, 5, { behavior: 'serve', carry: true, points: [[3, 5.4], [7.5, 5.5], [9.5, 7.6], [7.5, 9], [5.2, 8.6], [11.3, 8.3]] });
    add.npc('villager1', 3, 7.5, { behavior: 'sit', face: 0, name: 'Mira', id2: 'villager1' });
    add.npc('villager2', 9.5, 6.5, { behavior: 'sit', face: Math.PI });
    add.npc('pib', 7.5, 10.2, { behavior: 'sit', face: -Math.PI / 2, cond: () => Quests.isDone('mq2') });
    add.npc('patron_gob', 11.5, 9.5, { behavior: 'sit', face: Math.PI });
    add.critter('cat', 9.5, 3.4, { col: '#9a9aa8' });
  },
};

// ======================================================= WHISPERWOOD
MAPS.whisperwood = {
  id: 'whisperwood', name: 'The Whisperwood', subtitle: 'Ancient forest of glowing things', w: 66, h: 66, seed: 3303, base: T.FOREST,
  env: { sky: true, music: 'forest', ambience: { wind: 0.5, birds: 0.5, water: 0.1 }, leaves: 1.4, fireflies: 2.5, rays: 1, fog: 0.4, wind: 0.8 },
  build(m) {
    m.fill(T.FOREST);
    for (let j = 0; j < m.h; j++) for (let i = 0; i < m.w; i++) {
      const n = U.fbm(i * 0.08, j * 0.08, 31);
      if (n > 0.62) m.setT(i, j, T.MOSS); else if (n < 0.34) m.setT(i, j, T.GRASS);
    }
    islandEdge(m, 3.6, 9);
    // south meadow
    m.circle(32, 54, 8, T.MEADOW, 0, 3);
    // slime king glade (west)
    m.circle(8, 48, 5, T.MEADOW, 0, 2);
    // pond + stream
    m.circle(14, 38, 4.2, T.WATER, 0, 2); m.circle(14, 38, 2.6, T.DEEP, 0, 1);
    for (let j = 4; j < 35; j++) { const cx = 12 + Math.sin(j * 0.25) * 2; for (let i = Math.floor(cx - 0.8); i <= Math.ceil(cx + 0.8); i++) if (m.type(i, j) !== T.VOID) m.setT(i, j, Math.abs(i + 0.5 - cx) < 0.6 ? T.DEEP : T.WATER); }
    // ruins plaza (north-west)
    m.circle(18, 14, 4, T.PLAZA, 0, 2);
    // rocky ridge (center) elevated
    for (let j = 22; j <= 30; j++) for (let i = 26; i <= 34; i++) { const d = Math.hypot(i - 30, j - 26); if (d < 4.2 + U.valueNoise(i * 0.5, j * 0.5, 4) * 1.2) { m.setT(i, j, d < 2.5 ? T.MOSS : T.GRASS, d < 2.5 ? 2 : 1); m.sides[m.idx(i, j)] = 'rock'; } }
    for (let k = 0; k < 5; k++) for (const i of [29, 30]) { const j = 31 - k; m.setT(i, j, T.COBBLE, Math.min(2, 0.5 * (k + 1))); m.sides[m.idx(i, j)] = 'rock'; }
    // camp clearing (east)
    m.circle(46, 32, 6, T.DIRT, 0, 2);
    // cave clearing (north-east)
    m.circle(54, 12, 5, T.ROCK, 0, 2);
    // main path
    m.path([[33, 66], [32, 56], [28, 46], [24, 38], [22, 30], [20, 20], [18, 14]], 1.0, T.DIRT, 0.6);
    m.path([[24, 38], [36, 36], [42, 33]], 0.9, T.DIRT);
    m.path([[46, 30], [50, 22], [54, 15]], 0.9, T.DIRT);
    m.path([[28, 46], [12, 47], [8, 48]], 0.8, T.DIRT);
    m.path([[22, 30], [14, 33]], 0.7, T.DIRT);
    // bridges over the stream
    for (const j of [14, 30]) { const cx = 12 + Math.sin(j * 0.25) * 2; for (let i = Math.floor(cx - 1.5); i <= Math.ceil(cx + 1.5); i++) if (Terrain.TDEF[m.type(i, j)].liquid) m.setT(i, j, T.BRIDGE); }
    m.path([[18, 14], [8, 14]], 0.7, T.DIRT); m.path([[20, 30], [8, 30]], 0.6, T.DIRT);

    // ---- landmarks
    // ruins
    for (const [x, y, k] of [[15, 11, 'pillar'], [21, 11, 'brokenpillar'], [15, 17, 'brokenpillar'], [21.5, 17, 'pillar'], [18, 10, 'brokenpillar'], [14, 14, 'pillar']]) m.prop(k, x, y);
    m.prop('statue', 18, 14);
    m.prop('crystal', 20.5, 15.5, { mine: 'gem_blue' }); m.prop('crystalp', 16, 12.5, { mine: 'gem_red' }); m.prop('crystalpink', 13.2, 16.6, { mine: 'gem_green' });
    m.prop('goldchest', 18, 16.4, { id: 'ww_ruin_chest', chest: { tier: 2 } });
    // pond
    m.prop('reeds', 10, 35.5); m.prop('reeds', 18.4, 37); m.prop('reeds', 12, 42.4); m.prop('reeds', 17, 41.6);
    m.prop('mossrock', 10.5, 41.5); m.prop('log', 18.8, 40.3);
    // glowcap grove (center-west)
    for (const [x, y] of [[20, 26], [24, 24], [17, 28], [21, 32], [25.5, 31.5]]) m.prop('giantshroom', x, y);
    for (const [x, y] of [[18.5, 23.5], [26.5, 27], [16, 31.5]]) m.prop('glowtree', x, y);
    // camp
    m.prop('tent', 44, 28.6, { v: 0 }); m.prop('tent', 50, 31, { v: 1 }); m.prop('tent', 43.6, 35.4, { v: 1 });
    m.prop('campfire', 46.5, 32.5);
    m.prop('cage', 49.5, 35.4, { id: 'pib_cage', interact: { label: 'Cage', verb: 'Open' } });
    m.prop('totem', 41.5, 31.5, { id: 'totem_camp', hp: 3, hits: 0, totem: true });
    m.prop('bones', 48, 29.5); m.prop('barrel', 51.5, 33.5); m.prop('crate', 51.6, 34.4); m.prop('pot', 42.5, 33.6);
    for (let i = 41; i <= 52; i++) { if (i < 44 || i > 48) m.prop('palisadex', i + 0.5, 25.6, { v: i }); }
    for (let j = 27; j <= 37; j++) { if (j < 30 || j > 34) m.prop('palisadey', 53.4, j + 0.5, { v: j }); }
    m.prop('goldchest', 51.5, 28.2, { id: 'ww_camp_chest', chest: { tier: 2 } });
    // cave entrance (north-east)
    m.prop('caveentrance', 55.5, 9.2);
    m.prop('totem', 51, 13.5, { id: 'totem_cave', hp: 3, hits: 0, totem: true });
    m.prop('campfire', 52.5, 15.5); m.prop('bones', 57.5, 13); m.prop('stalagmite', 59, 11);
    // totems elsewhere
    m.prop('totem', 36, 48.5, { id: 'totem_meadow', hp: 3, hits: 0, totem: true });
    m.prop('totem', 24.5, 8.5, { id: 'totem_north', hp: 3, hits: 0, totem: true });
    // ore veins
    for (const [x, y] of [[29, 41], [38, 22], [9, 22], [44, 46], [36, 12], [58, 26], [26, 18], [40, 56], [6, 34]]) m.prop('ore', x, y, { mine: 'iron_ore' });
    m.prop('silverore', 57.5, 18, { mine: 'silver_ore' }); m.prop('silverore', 31, 23, { mine: 'silver_ore' });
    m.prop('silverore', 23.5, 21.5, { mine: 'silver_ore' }); m.prop('silverore', 44.5, 42.5, { mine: 'silver_ore' }); m.prop('silverore', 6.5, 44.5, { mine: 'silver_ore' });
    // Nettle the witch's hut by the pond
    m.building(17, 42, { name: "Nettle's Hut", w: 3, d: 2, wall: 'wood', wallH: 20, roofH: 16, ridge: 'x', roofCol: ['#2a4a2a', '#3a6a3a', '#5a8a4a'], door: { side: 'L', at: 0.5 }, chimney: { x: 0.75, y: 0.3 }, seed: 21 });
    m.circle(18.5, 45, 3.4, T.MEADOW, 0, 1.5);
    m.path([[18.5, 44.4], [19, 47]], 0.6, T.DIRT);
    m.prop('witchpot', 16.2, 45.0); m.prop('bones', 20.6, 44.7); m.prop('pot', 20.6, 42.4); m.prop('glowshroom', 15.8, 43.6);
    // chests
    m.prop('chest', 30.5, 25.5, { id: 'ww_ridge_chest', chest: { tier: 2 } });
    m.prop('teal', 28.4, 24.2); m.prop('pine', 32.6, 24.4); m.prop('brokenpillar', 31.6, 27.3); m.prop('glowshroom', 29, 26.8); m.prop('flowerbush', 27.5, 26.5);
    m.prop('chest', 6.5, 50.5, { id: 'ww_glade_chest', chest: { tier: 1 } });
    m.prop('chest', 58, 40, { id: 'ww_east_chest', chest: { tier: 1 } });
    // slime king glade decor
    m.prop('mossrock', 5, 46); m.prop('mossrock', 11.5, 51); m.prop('flowerbush', 9.5, 45);
    // breakables
    for (const [x, y] of [[33.5, 58.5], [34.2, 58.8], [22.5, 34.8], [45, 40], [56, 16.5]]) m.prop(U.pick(['barrel', 'crate', 'pot']), x, y);
    // forest: dense trees by noise
    for (let j = 0; j < m.h; j++) for (let i = 0; i < m.w; i++) {
      const t = m.type(i, j);
      if (t === T.VOID || m.height(i, j) !== 0) continue;
      if (!(t === T.FOREST || t === T.MOSS || t === T.GRASS)) continue;
      const n = U.fbm(i * 0.15, j * 0.15, 44);
      const edge = Math.min(i, j, m.w - 1 - i, m.h - 1 - j);
      const dens = edge < 5 ? 0.85 : n > 0.55 ? 0.5 : n > 0.45 ? 0.18 : 0.04;
      if (m.rng.next() > dens) continue;
      if (Math.abs(i - 32) < 3 && j > 58) continue;
      if (i >= 13 && i <= 23 && j >= 40 && j <= 49) continue; // Nettle's glade
      if (m.nearProp(i + 0.5, j + 0.5, 1.1)) continue;
      const kind = m.rng.weighted([{ t: 'teal', w: 5 }, { t: 'pine', w: 4 }, { t: 'oak', w: 2 }, { t: 'birch', w: 1 }, { t: 'autumn', w: 0.6 }, { t: 'gianttree', w: 0.35 }, { t: 'deadtree', w: 0.3 }, { t: 'glowtree', w: 0.15 }]).t;
      m.prop(kind, i + 0.5 + m.rng.range(-0.25, 0.25), j + 0.5 + m.rng.range(-0.25, 0.25));
    }
    m.scatter([{ t: 'fern', w: 5 }, { t: 'tealbush', w: 3 }, { t: 'mushroom', w: 2 }, { t: 'glowshroom', w: 2 }, { t: 'mossrock', w: 2 }, { t: 'rock', w: 1 }, { t: 'stump', w: 1 }, { t: 'log', w: 0.6 }, { t: 'berrybush', w: 0.6 }], 3, 3, 63, 63, 160);
    // spawns/exits
    m.spawn('from_village', 32.5, 62.5, -Math.PI * 0.75);
    m.spawn('from_den', 55.5, 11.8, Math.PI * 0.4);
    m.exit(30.5, 64, 35, 66.5, 'emberwick', 'from_forest', 'Emberwick', T.DIRT);
    m.exit(54.4, 10, 56.6, 10.9, 'rotfang_den', 'entrance', 'Rotfang Den', T.ROCK);
  },
  populate(m, add) {
    // enemies (spawners respawn over time)
    add.spawner({ type: 'slime', x: 32, y: 52, r: 6, count: 5, lvl: 1 });
    add.spawner({ type: 'slime', x: 22, y: 44, r: 4, count: 3, lvl: 1 });
    add.spawner({ type: 'slime_blue', x: 14, y: 46, r: 4, count: 2, lvl: 2 });
    add.spawner({ type: 'wolf', x: 30, y: 12, r: 5, count: 3, lvl: 2 });
    add.spawner({ type: 'wolf', x: 8, y: 26, r: 4, count: 2, lvl: 2 });
    add.spawner({ type: 'wolf', x: 42, y: 50, r: 4, count: 2, lvl: 2 });
    add.spawner({ type: 'shroom', x: 21, y: 28, r: 4, count: 4, lvl: 2 });
    add.spawner({ type: 'grunt', x: 46, y: 31, r: 4, count: 4, lvl: 2, camp: true, respawn: 240 });
    add.spawner({ type: 'archer', x: 47, y: 30, r: 4, count: 2, lvl: 2, camp: true, respawn: 240 });
    add.spawner({ type: 'archer', x: 36, y: 37, r: 3, count: 1, lvl: 2, respawn: 120 });
    add.spawner({ type: 'archer', x: 44, y: 18, r: 3, count: 2, lvl: 3, respawn: 120 });
    add.spawner({ type: 'grunt', x: 52, y: 16, r: 3, count: 2, lvl: 3 });
    add.spawner({ type: 'shaman', x: 54, y: 14, r: 2, count: 1, lvl: 3 });
    add.spawner({ type: 'brute', x: 50, y: 20, r: 2, count: 1, lvl: 3 });
    add.spawner({ type: 'slime_king', x: 8, y: 48, r: 1, count: 1, lvl: 3, respawn: 600, cond: () => Quests.isActive('sq_kingslime') });
    add.spawner({ type: 'grimtooth', x: 38, y: 8, r: 1, count: 1, lvl: 4, respawn: 120, cond: () => Quests.at('sq_grimtooth', 0) });
    add.spawner({ type: 'wolf', x: 37, y: 9, r: 2.5, count: 2, lvl: 3, respawn: 120, cond: () => Quests.at('sq_grimtooth', 0) });
    add.spawner({ type: 'skullcrusher', x: 58, y: 25, r: 1, count: 1, lvl: 6, respawn: 120, cond: () => Quests.at('sq_skullcrusher', 0) });
    add.spawner({ type: 'grunt', x: 57, y: 27, r: 2.5, count: 2, lvl: 4, respawn: 120, cond: () => Quests.at('sq_skullcrusher', 0) });
    add.npc('nettle', 18.5, 44.9, { behavior: 'idle', face: Math.PI * 0.5 });
    add.spot('pib_dig', 23.6, 18.8, { label: 'A red X', verb: 'Dig', kind: 'dig', cond: () => Quests.at('sq_pibmap', 0) });
    const herbs = [[25, 52], [38, 50], [12, 28], [34, 40], [42, 39], [20, 36], [46, 47], [27, 12], [10, 19], [52, 44], [30, 33]];
    herbs.forEach(([x, y], k) => add.spot('herb_' + k, x, y, { label: 'Silverleaf', verb: 'Pick', kind: 'herb', item: 'herb', respawn: 200 }));
    // pib in cage
    add.npc('pib', 49.5, 35.4, { behavior: 'idle', face: Math.PI * 0.75, cond: () => !Game.flag('pib_freed'), caged: true });
    // interactables
    add.spot('ring_spot', 17.6, 35.6, { label: 'Something shiny', verb: 'Search', kind: 'sparkle', cond: () => Quests.at('sq_ring', 0) });
    add.spot('mittens', 21.5, 17.2, { label: 'Mittens', verb: 'Pick up', kind: 'cat', cond: () => Quests.at('sq_cat', 0) });
    const caps = [[19, 25], [22.5, 27.5], [17.5, 30], [24, 33], [26, 25.5], [20.5, 22], [15.5, 26.5], [28, 29.5], [10.5, 31], [36, 30], [38, 44], [8, 40.5], [18, 20], [27, 36]];
    caps.forEach(([x, y], k) => add.spot('glowcap_' + k, x, y, { label: 'Glowcap', verb: 'Pick', kind: 'glowcap', item: 'glowcap', respawn: 180 }));
    // critters
    for (let k = 0; k < 8; k++) add.critter('butterfly', 20 + Math.random() * 25, 40 + Math.random() * 20);
    for (let k = 0; k < 4; k++) add.critter('bird', 30 + Math.random() * 4, 56 + Math.random() * 4);
  },
};

// ======================================================= ROTFANG DEN (cave)
MAPS.rotfang_den = {
  id: 'rotfang_den', name: 'Rotfang Den', subtitle: 'Lair of Chief Grubnak', w: 44, h: 48, seed: 4404, base: T.CAVE,
  env: { sky: false, dark: true, music: 'cave', ambience: { cave: 0.8, wind: 0.1 }, ambient: '#3a3460' },
  build(m) {
    const W = m.w, H = m.h;
    // cellular automata cave
    const rng = new U.RNG(4404);
    let g = new Uint8Array(W * H);
    for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) g[j * W + i] = (i < 2 || j < 2 || i > W - 3 || j > H - 3) ? 1 : rng.next() < 0.43 ? 1 : 0;
    for (let it = 0; it < 4; it++) {
      const n = new Uint8Array(W * H);
      for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
        let c = 0;
        for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) { const a = i + di, b = j + dj; c += a < 0 || b < 0 || a >= W || b >= H ? 1 : g[b * W + a]; }
        n[j * W + i] = c >= 5 ? 1 : 0;
      }
      g = n;
    }
    const carve = (cx, cy, r) => { for (let j = Math.floor(cy - r); j <= cy + r; j++) for (let i = Math.floor(cx - r); i <= cx + r; i++) if (i > 1 && j > 1 && i < W - 2 && j < H - 2 && Math.hypot(i + 0.5 - cx, j + 0.5 - cy) <= r) g[j * W + i] = 0; };
    // guaranteed route: entrance (south) -> chambers -> boss arena (north)
    const route = [[22, 45], [21, 40], [15, 35], [12, 28], [18, 22], [28, 24], [32, 17], [24, 12], [22, 8]];
    for (let k = 0; k < route.length - 1; k++) { const [ax, ay] = route[k], [bx, by] = route[k + 1]; const n = Math.ceil(Math.hypot(bx - ax, by - ay) * 2); for (let s = 0; s <= n; s++) carve(U.lerp(ax, bx, s / n), U.lerp(ay, by, s / n), 1.6); }
    carve(22, 44, 3); carve(14, 33, 4); carve(12, 26, 3.5); carve(30, 24, 4); carve(34, 34, 3.5); carve(28, 24, 2);
    carve(22, 8, 6.5); // boss arena
    for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
      if (!g[j * W + i]) { m.setT(i, j, T.CAVE, 0); continue; }
      // boundary walls become columns, interior rock becomes void (darkness)
      let floorN = false, floorFront = false;
      for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) { const a = i + di, b = j + dj; if (a >= 0 && b >= 0 && a < W && b < H && !g[b * W + a]) { floorN = true; if (di > 0 || dj > 0) floorFront = true; } }
      if (!floorN) { m.setT(i, j, T.VOID, 0); continue; }
      m.setT(i, j, T.ROCK, floorFront ? 2.5 : 1);
      m.sides[m.idx(i, j)] = 'rock';
    }
    // arena floor
    m.circle(22, 8, 5.5, T.STONE, 0, 1);
    m.circle(22, 8, 1.4, T.ASH, 0);
    // decor
    m.prop('brazier', 22, 6.2, { id: 'den_altar' });
    for (const [x, y] of [[17.5, 6], [26.5, 6], [17.5, 11], [26.5, 11]]) m.prop('campfire', x, y);
    for (const [x, y, k] of [[13, 31, 'crystal'], [16, 36, 'crystalp'], [10, 27, 'crystal'], [33, 32, 'crystalpink'], [36, 35, 'crystal'], [31, 21, 'crystalp'], [21, 41, 'crystal'], [27, 16, 'crystalpink']]) m.prop(k, x, y, { mine: k === 'crystal' ? 'gem_blue' : k === 'crystalp' ? 'gem_red' : 'gem_green' });
    m.scatter([{ t: 'stalagmite', w: 3 }, { t: 'bones', w: 2 }, { t: 'rock', w: 2 }, { t: 'glowshroom', w: 1.5 }, { t: 'mushroom', w: 0.5 }], 2, 2, W - 2, H - 2, 50, (x, y) => Math.hypot(x - 22, y - 8) > 7 && Math.hypot(x - 22, y - 44) > 3);
    m.prop('tent', 30, 26.5, { v: 0 }); m.prop('campfire', 28.5, 23); m.prop('campfire', 14, 34);
    m.prop('totem', 12.5, 25, { id: 'totem_den', hp: 3, hits: 0, totem: true });
    m.prop('goldchest', 35, 36, { id: 'den_chest1', chest: { tier: 3 } });
    m.prop('chest', 9.5, 28.5, { id: 'den_chest2', chest: { tier: 2 } });
    m.prop('barrel', 31.5, 23.5); m.prop('crate', 32.2, 24.2); m.prop('pot', 15.6, 37.2); m.prop('pot', 16.2, 37.6);
    m.prop('ore', 18, 21, { mine: 'iron_ore' }); m.prop('silverore', 34.5, 31, { mine: 'silver_ore' });
    m.spawn('entrance', 22, 43.5, -Math.PI * 0.75);
    m.spawn('arena', 22, 13, -Math.PI * 0.75);
    m.exit(20.5, 45.2, 23.5, 47, 'whisperwood', 'from_den', 'Whisperwood', T.CAVE);
    m.trigger({ id: 'boss_arena', x0: 17, y0: 3, x1: 27, y1: 12 });
  },
  populate(m, add) {
    add.spawner({ type: 'bat', x: 20, y: 38, r: 4, count: 3, lvl: 3, respawn: 90 });
    add.spawner({ type: 'bat', x: 30, y: 22, r: 4, count: 3, lvl: 3, respawn: 90 });
    add.spawner({ type: 'grunt', x: 14, y: 32, r: 3, count: 3, lvl: 3, respawn: 180 });
    add.spawner({ type: 'archer', x: 12, y: 26, r: 2, count: 2, lvl: 3, respawn: 180 });
    add.spawner({ type: 'shaman', x: 30, y: 25, r: 2, count: 1, lvl: 4, respawn: 240 });
    add.spawner({ type: 'brute', x: 29, y: 22, r: 2, count: 1, lvl: 4, respawn: 240 });
    add.spawner({ type: 'grunt', x: 33, y: 34, r: 2, count: 2, lvl: 4, respawn: 180 });
    add.spawner({ type: 'wolf_dire', x: 24, y: 17, r: 2, count: 2, lvl: 4, respawn: 200 });
    add.spot('gutz_banner', 33.6, 34.8, { label: 'Old war-banner', verb: 'Take', kind: 'banner', cond: () => Quests.at('sq_gutz', 0) });
    for (let k = 0; k < 6; k++) add.critter('butterfly', 22 + Math.random() * 3, 30 + Math.random() * 3, { col: '#6ad8ff' });
  },
};

// ======================================================= THE ASHEN ROAD
MAPS.ashen = {
  id: 'ashen', name: 'The Ashen Road', subtitle: 'Where the Hollowing began', w: 56, h: 64, seed: 6606, base: T.ASH,
  env: { sky: true, skyCols: ['#1e0a10', '#9a3a1a'], tint: '#d8aca0', music: 'title', ambience: { wind: 0.7, fire: 0.3 }, ashfall: 1.3, fog: 0.5, wind: 0.5 },
  build(m) {
    m.fill(T.ASH);
    for (let j = 0; j < m.h; j++) for (let i = 0; i < m.w; i++) {
      const n = U.fbm(i * 0.1, j * 0.1, 61);
      if (j > 36 && n > 0.56) m.setT(i, j, T.SCORCH);
      else if (j < 30 && n > 0.6) m.setT(i, j, T.OBSIDIAN);
    }
    islandEdge(m, 3, 13);
    // lava river across the middle, three lava pools
    for (let i = 0; i < m.w; i++) {
      const cy = 35 + Math.sin(i * 0.21) * 3;
      for (let j = Math.floor(cy - 1.5); j <= Math.ceil(cy + 1.5); j++) if (m.type(i, j) !== T.VOID && Math.abs(j + 0.5 - cy) < 1.4) m.setT(i, j, T.LAVA);
    }
    m.circle(8, 47, 4.5, T.LAVA, 0, 2); m.circle(47, 18, 4, T.LAVA, 0, 2); m.circle(33, 8, 2.6, T.LAVA, 0, 1);
    // a scorched mesa with stairs
    for (let j = 37; j <= 47; j++) for (let i = 39; i <= 50; i++) { const d = Math.hypot(i - 44.5, j - 42); if (d < 4.2 + U.valueNoise(i * 0.5, j * 0.5, 7) * 1.2 && m.type(i, j) !== T.LAVA && m.type(i, j) !== T.VOID) { m.setT(i, j, T.SCORCH, d < 2.4 ? 2 : 1); m.sides[m.idx(i, j)] = 'rock'; } }
    for (let k = 0; k < 4; k++) { m.setT(44, 47 - k, T.COBBLE, Math.min(2, 0.5 * (k + 1))); m.sides[m.idx(44, 47 - k)] = 'rock'; }
    // the ancient road, with a stone bridge over the lava
    m.path([[43.5, 64], [42, 54], [36, 46], [29.5, 40], [28.5, 34], [26, 27], [20, 21], [17, 15], [16, 10]], 1.1, T.COBBLE);
    for (let j = 30; j <= 40; j++) for (let i = 26; i <= 31; i++) if (m.type(i, j) === T.LAVA) m.setT(i, j, T.PLAZA);
    // gate plaza
    m.circle(16, 9.5, 6, T.PLAZA, 0, 1.2);
    m.rect(11, 1, 21, 4, T.OBSIDIAN);
    m.prop('ashgate', 16, 2.5, { id: 'ashgate' });
    for (const [x, y] of [[11.2, 7], [20.8, 7], [11.6, 12.8], [20.4, 12.8]]) m.prop('pillar', x, y, { v: 1 });
    m.prop('lavavent', 13, 10.5); m.prop('lavavent', 19, 10.5);
    // Ashwatch outpost
    m.circle(40.5, 55, 5, T.SCORCH, 0, 1);
    m.prop('tent', 37.5, 52.4, { v: 1 }); m.prop('tent', 45, 54.6, { v: 0 });
    m.prop('campfire', 40.8, 55.6); m.prop('bed', 37.6, 56.6, { interact: { label: 'Bedroll', verb: 'Rest' } });
    m.prop('anvil', 43.6, 51.4); m.prop('crate', 44.6, 51); m.prop('crate', 45.2, 51.8); m.prop('barrel', 36.2, 54.8); m.prop('banner', 39.2, 51.2, { v: 0 }); m.prop('banner', 42.6, 50.4, { v: 0 });
    for (const [x, y, ax] of [[35.5, 50.5, 'x'], [36.5, 50.5, 'x'], [46.5, 50.5, 'x'], [47.5, 50.5, 'x'], [34.6, 51.5, 'y'], [34.6, 52.5, 'y'], [34.6, 53.5, 'y'], [48.4, 51.5, 'y'], [48.4, 52.5, 'y']]) m.prop('palisade' + ax, x, y, { v: Math.floor(x * 3 + y) });
    m.prop('lamp', 38.8, 59); m.prop('lamp', 46.4, 58.2);
    // ruined watchtower + burned caravan
    for (const [x, y, k] of [[22, 43, 'brokenpillar'], [25.5, 42, 'brokenpillar'], [21.5, 46.5, 'pillar'], [26, 46.8, 'brokenpillar']]) m.prop(k, x, y);
    m.prop('burnedcart', 31.5, 49); m.prop('bones', 30, 50.4); m.prop('crate', 33.2, 48.4); m.prop('sack', 32.6, 50.4);
    m.prop('goldchest', 23.8, 44.6, { id: 'ash_chest_tower', chest: { tier: 3 } });
    m.prop('chest', 46, 41, { id: 'ash_chest_mesa', chest: { tier: 2 } });
    m.prop('goldchest', 8.5, 14, { id: 'ash_chest_north', chest: { tier: 3 } });
    // Hollow spires (quest objective, breakable)
    for (const [x, y, id] of [[10, 28, 'spire_w'], [48, 29, 'spire_e'], [31, 17, 'spire_n'], [19, 52, 'spire_s']]) m.prop('hollowspire', x, y, { id, hp: 4, hits: 0, totem: true, maxHp: 4, breakInto: 'spirebroken', emit: 'spire' });
    // vents along the lava
    for (const [x, y] of [[14, 39], [22, 37.5], [36, 38.5], [44, 33.5], [6, 33], [51, 20.5], [12, 51.5], [37, 9]]) m.prop('lavavent', x, y);
    // lava glow
    for (let j = 0; j < m.h; j++) for (let i = 0; i < m.w; i++) if (m.type(i, j) === T.LAVA && (i * 7 + j * 3) % 5 === 0) m.light(i + 0.5, j + 0.5, -2, 46, '#ff6a1a', 0.5, { flicker: 0.15 });
    // wasteland scatter
    m.scatter([{ t: 'charredtree', w: 5 }, { t: 'deadtree', w: 2 }, { t: 'obsidian', w: 3 }, { t: 'rock', w: 2 }, { t: 'bigrock', w: 1.5 }, { t: 'bones', w: 1.5 }, { t: 'stump', w: 1 }], 3, 3, 53, 61, 130, (x, y, i, j) => {
      if (Math.hypot(x - 16, y - 9.5) < 7.5) return false;
      if (Math.hypot(x - 40.5, y - 54.5) < 6) return false;
      return m.type(i, j) !== T.COBBLE && m.type(i, j) !== T.PLAZA;
    });
    m.spawn('from_village', 43.5, 60.6, -Math.PI * 0.6);
    m.spawn('outpost', 40.5, 57.5, -Math.PI * 0.7);
    m.exit(41, 62.4, 46, 65, 'emberwick', 'from_ashen', 'Emberwick', T.COBBLE);
    m.trigger({ id: 'herald_arena', x0: 10, y0: 5.5, x1: 22, y1: 14 });
  },
  populate(m, add) {
    add.spawner({ type: 'scorch_beetle', x: 27, y: 55, r: 4, count: 3, lvl: 5, respawn: 90 });
    add.spawner({ type: 'scorch_beetle', x: 15, y: 43, r: 3, count: 2, lvl: 5, respawn: 90 });
    add.spawner({ type: 'imp', x: 32, y: 44, r: 3, count: 3, lvl: 5, respawn: 90 });
    add.spawner({ type: 'imp', x: 20, y: 26, r: 3, count: 2, lvl: 6, respawn: 90 });
    add.spawner({ type: 'lava_worm', x: 17, y: 40, r: 2, count: 2, lvl: 5, respawn: 120 });
    add.spawner({ type: 'lava_worm', x: 40, y: 30, r: 2, count: 1, lvl: 6, respawn: 120 });
    add.spawner({ type: 'hollow_knight', x: 28, y: 29, r: 2, count: 2, lvl: 6, respawn: 150 });
    add.spawner({ type: 'hollow_knight', x: 21, y: 18, r: 2, count: 2, lvl: 6, respawn: 150 });
    add.spawner({ type: 'cinder_golem', x: 9, y: 39, r: 1, count: 1, lvl: 6, respawn: 180 });
    add.spawner({ type: 'cinder_golem', x: 43, y: 24, r: 1, count: 1, lvl: 6, respawn: 180 });
    add.spawner({ type: 'ash_wraith', x: 11, y: 19, r: 3, count: 2, lvl: 6, respawn: 120 });
    add.spawner({ type: 'ash_wraith', x: 33, y: 15, r: 3, count: 2, lvl: 6, respawn: 120 });
    add.npc('veyra', 39.2, 53.4, { behavior: 'idle', face: Math.PI * 0.4 });
    add.npc('sprocket', 42.6, 52, { behavior: 'work', face: 0.3 });
    add.npc('scout', 37.4, 58.2, { behavior: 'wander', radius: 1.5 });
    add.npc('scout2', 45.6, 57.2, { behavior: 'idle', face: -Math.PI * 0.7 });
    for (const [x, y, k] of [[24.6, 48.2, 0], [36.5, 22.5, 1], [8, 17.5, 2]]) add.spot('tag_' + k, x, y, { label: 'Fallen scout', verb: 'Search', kind: 'sparkle', cond: () => Quests.at('sq_patrol', 0) });
  },
};

// ======================================================= CHAPEL CRYPT
MAPS.crypt = {
  id: 'crypt', name: 'The Chapel Crypt', subtitle: 'Where the first defenders sleep', w: 30, h: 32, seed: 5505, base: T.PLAZA,
  env: { sky: false, dark: true, music: 'cave', ambience: { cave: 0.6, wind: 0.05 }, ambient: '#34345a' },
  build(m) {
    m.fill(T.VOID);
    m.rect(11, 23, 19, 29, T.PLAZA);           // entrance hall
    m.rect(14, 18, 16, 23, T.STONE);           // corridor
    m.rect(8, 11, 22, 18, T.PLAZA);            // great hall
    m.rect(2, 12, 6, 18, T.STONE); m.rect(6, 14, 8, 15, T.STONE);     // west ossuary
    m.rect(24, 12, 28, 18, T.STONE); m.rect(22, 14, 24, 15, T.STONE); // east vault
    m.rect(14, 7, 16, 11, T.STONE);            // north passage
    m.rect(8, 1, 22, 7, T.PLAZA);              // warden's hall
    wallify(m, 'wall', 2.5, 1);
    m.noTuftRect(0, 0, m.w - 1, m.h - 1);
    m.decal((ctx, P) => { const [x, y] = P(15, 4); Props.rugDecal(ctx, x, y, 3, 2, ['#2a1a3a', '#4a2a5a', '#8a6a3a']); const [x2, y2] = P(15, 14.5); Props.rugDecal(ctx, x2, y2, 2, 5, ['#2a1a3a', '#5a2a3a', '#8a6a3a']); });
    // entrance hall
    m.prop('statue', 12.2, 24); m.prop('statue', 18.2, 24);
    m.prop('coffin', 12.4, 27.4, { v: 1 }); m.prop('coffin', 18, 27.4, { v: 1 });
    for (const [x, y] of [[13.5, 25.5], [16.8, 25.5], [11.6, 29], [18.6, 29]]) m.prop('candles', x, y);
    // great hall
    for (const [x, y] of [[9.5, 12.5], [20.5, 12.5], [9.5, 17], [20.5, 17]]) m.prop('pillar', x, y, { v: 0 });
    m.prop('soulbrazier', 12.5, 12.5); m.prop('soulbrazier', 17.5, 12.5);
    m.prop('coffin', 11.5, 15.5, { v: 0 }); m.prop('coffin', 18.5, 15.5, { v: 0 });
    for (const [x, y] of [[13, 17.4], [17, 17.4], [8.6, 14.6], [21.4, 14.6]]) m.prop('candles', x, y);
    m.prop('bones', 14, 12); m.prop('bones', 16.5, 16.8);
    // west ossuary (Mittens hides here)
    m.prop('coffin', 3, 16, { v: 1 }); m.prop('bones', 4.5, 12.6); m.prop('bones', 5.5, 17.6); m.prop('candles', 2.6, 12.6);
    m.prop('chest', 5.4, 13, { id: 'crypt_chest1', chest: { tier: 2 } });
    // east vault
    m.prop('goldchest', 27, 13, { id: 'crypt_chest2', chest: { tier: 3 } });
    m.prop('crystalp', 27.2, 17.2, { mine: 'gem_red' }); m.prop('coffin', 25, 15.8, { v: 0 }); m.prop('candles', 24.6, 12.6); m.prop('candles', 27.8, 15);
    // warden's hall
    m.prop('soulbrazier', 10.5, 2.5); m.prop('soulbrazier', 19.5, 2.5);
    m.prop('statue', 15, 1.8);
    for (const [x, y] of [[9.5, 5.5], [20.5, 5.5]]) m.prop('coffin', x, y, { v: 1 });
    for (const [x, y] of [[12.5, 6.6], [17.5, 6.6], [8.6, 1.6], [21.4, 1.6]]) m.prop('candles', x, y);
    m.spawn('entrance', 15, 28.4, -Math.PI * 0.75);
    m.exit(13, 30.2, 17, 32.5, 'emberwick', 'chapel', 'Emberwick', T.PLAZA);
  },
  populate(m, add) {
    add.spawner({ type: 'skeleton', x: 15, y: 15, r: 4, count: 4, lvl: 3, respawn: 150 });
    add.spawner({ type: 'skeleton', x: 4, y: 15, r: 1.5, count: 2, lvl: 3, respawn: 150 });
    add.spawner({ type: 'skeleton_archer', x: 26, y: 15, r: 1.5, count: 2, lvl: 3, respawn: 150 });
    add.spawner({ type: 'wisp', x: 15, y: 21, r: 1.5, count: 2, lvl: 3, respawn: 120 });
    add.spawner({ type: 'wisp', x: 15, y: 9, r: 1, count: 1, lvl: 3, respawn: 120 });
    add.spawner({ type: 'skeleton_archer', x: 15, y: 26, r: 2, count: 1, lvl: 2, respawn: 150 });
    add.spawner({ type: 'warden', x: 15, y: 3.6, r: 0.5, count: 1, lvl: 4, respawn: 99999, cond: () => !Game.flag('slain_warden') });
    add.spot('mittens2', 3.4, 13.4, { label: 'Mittens', verb: 'Pick up', kind: 'cat', cond: () => Quests.at('sq_mittens2', 0) });
  },
};

// tavern patron (generic goblin)
NPCS.N.patron_gob = {
  name: 'Mossbottom Regular', title: 'Patron', voice: 1.3,
  look: { species: 'goblin', skin: '#78b048', hair: '#5a3a20', hairStyle: 'short', top: '#9a6a3a', legs: '#4a3a2a' },
  portrait: { species: 'goblin', skin: '#78b048', clothes: '#9a6a3a', expression: 'happy', bg: '#5a4a2a' },
  barks: ['*hic*', 'Another grog!', 'Best stew in the world!'],
  talk() { return [NPCS.say(U.pick(["*hic* You're the one who saved Pib? Sit! Drink! *hic*", "Mama Grizz's tavern is the best place in the whole world. I've never been anywhere else, but still.", "I used to be scared of humans. Then they tried the stew. Now we're friends."]))]; },
};
