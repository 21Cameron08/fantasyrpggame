// ============================================================================
// items.js — item templates, procedural weapon/armor generator, loot tables
// ============================================================================
'use strict';

const Items = (() => {
  const RARITY = [
    { id: 0, name: 'Common', col: '#d8d4e0', w: 60, affixes: 0, mult: 1.0 },
    { id: 1, name: 'Uncommon', col: '#5ee86a', w: 27, affixes: 1, mult: 1.12 },
    { id: 2, name: 'Rare', col: '#4aa8ff', w: 10, affixes: 2, mult: 1.25 },
    { id: 3, name: 'Epic', col: '#c46aff', w: 2.6, affixes: 3, mult: 1.42 },
    { id: 4, name: 'Legendary', col: '#ffa02a', w: 0.4, affixes: 4, mult: 1.65 },
  ];

  // Element trail colors [outer, mid, core]
  const ELEMENTS = {
    none: { name: '', cols: ['#7a8ac0', '#c8d8ff', '#ffffff'], glow: null },
    fire: { name: 'Fire', cols: ['#c42a1a', '#ff8a2a', '#fff07a'], glow: '#ff7a2a', dot: 'burn' },
    frost: { name: 'Frost', cols: ['#2a5ad0', '#6ad8ff', '#ffffff'], glow: '#6ad8ff', dot: 'slow' },
    storm: { name: 'Storm', cols: ['#5a2ad0', '#b08aff', '#fff6a0'], glow: '#c0a0ff', dot: 'shock' },
    venom: { name: 'Venom', cols: ['#1a7a2a', '#6ae04a', '#e0ffa0'], glow: '#7ae04a', dot: 'poison' },
    void: { name: 'Void', cols: ['#2a0a4a', '#c43ac4', '#ffb0ff'], glow: '#d04ad0', dot: 'drain' },
    holy: { name: 'Holy', cols: ['#b4801a', '#ffe066', '#ffffff'], glow: '#ffe066', dot: 'smite' },
  };

  // Movesets — each attack in the combo chain
  // kind: arc (ground-plane swing), slam (vertical overhead + shockwave), thrust (linear), spin (360)
  const MOVES = {
    blade: [
      { kind: 'arc', arc: 210, dir: 1, dur: 0.13, wind: 0.05, rec: 0.16, dmg: 1.0, lunge: 0.35, knock: 3 },
      { kind: 'arc', arc: 210, dir: -1, dur: 0.13, wind: 0.04, rec: 0.16, dmg: 1.05, lunge: 0.35, knock: 3 },
      { kind: 'slam', arc: 150, dur: 0.16, wind: 0.12, rec: 0.28, dmg: 1.7, lunge: 0.9, knock: 6, shock: 1.6, jump: 22 },
    ],
    quick: [
      { kind: 'arc', arc: 140, dir: 1, dur: 0.08, wind: 0.02, rec: 0.1, dmg: 0.85, lunge: 0.3, knock: 1.5 },
      { kind: 'arc', arc: 140, dir: -1, dur: 0.08, wind: 0.02, rec: 0.1, dmg: 0.85, lunge: 0.3, knock: 1.5 },
      { kind: 'thrust', dur: 0.07, wind: 0.02, rec: 0.08, dmg: 0.9, lunge: 0.4, knock: 1.5 },
      { kind: 'spin', arc: 400, dir: 1, dur: 0.16, wind: 0.04, rec: 0.2, dmg: 1.5, lunge: 0.5, knock: 4 },
    ],
    heavy: [
      { kind: 'arc', arc: 250, dir: 1, dur: 0.2, wind: 0.14, rec: 0.26, dmg: 1.0, lunge: 0.45, knock: 6 },
      { kind: 'arc', arc: 250, dir: -1, dur: 0.2, wind: 0.12, rec: 0.26, dmg: 1.1, lunge: 0.45, knock: 6 },
      { kind: 'slam', arc: 170, dur: 0.2, wind: 0.22, rec: 0.38, dmg: 2.1, lunge: 0.6, knock: 9, shock: 2.4, jump: 28 },
    ],
    thrust: [
      { kind: 'thrust', dur: 0.1, wind: 0.05, rec: 0.14, dmg: 1.0, lunge: 0.4, knock: 3 },
      { kind: 'thrust', dur: 0.1, wind: 0.04, rec: 0.14, dmg: 1.0, lunge: 0.4, knock: 3 },
      { kind: 'thrust', dur: 0.14, wind: 0.1, rec: 0.26, dmg: 1.7, lunge: 1.8, knock: 7, long: 1.35 },
    ],
    polearm: [
      { kind: 'thrust', dur: 0.12, wind: 0.06, rec: 0.16, dmg: 1.0, lunge: 0.4, knock: 4 },
      { kind: 'arc', arc: 220, dir: 1, dur: 0.18, wind: 0.08, rec: 0.2, dmg: 1.1, lunge: 0.3, knock: 6 },
      { kind: 'spin', arc: 420, dir: -1, dur: 0.26, wind: 0.1, rec: 0.3, dmg: 1.5, lunge: 0.3, knock: 8 },
    ],
    blunt: [
      { kind: 'arc', arc: 170, dir: 1, dur: 0.14, wind: 0.07, rec: 0.18, dmg: 1.0, lunge: 0.35, knock: 5, stun: 0.25 },
      { kind: 'arc', arc: 170, dir: -1, dur: 0.14, wind: 0.07, rec: 0.18, dmg: 1.05, lunge: 0.35, knock: 5, stun: 0.25 },
      { kind: 'slam', arc: 160, dur: 0.17, wind: 0.16, rec: 0.32, dmg: 1.9, lunge: 0.6, knock: 8, shock: 1.9, jump: 20, stun: 0.8 },
    ],
    iai: [
      { kind: 'arc', arc: 180, dir: 1, dur: 0.09, wind: 0.03, rec: 0.12, dmg: 1.0, lunge: 0.35, knock: 2 },
      { kind: 'arc', arc: 180, dir: -1, dur: 0.09, wind: 0.03, rec: 0.12, dmg: 1.0, lunge: 0.35, knock: 2 },
      { kind: 'dashslash', dur: 0.12, wind: 0.14, rec: 0.25, dmg: 2.0, lunge: 3.2, knock: 4 },
    ],
    // ranged: 'shoot' fires arrows/bolts, 'cast' fires magic; the 3rd hit is a special volley / blast
    bow: [
      { kind: 'shoot', proj: 'arrow', dur: 0.05, wind: 0.1, rec: 0.16, dmg: 1.0, speed: 15, knock: 2 },
      { kind: 'shoot', proj: 'arrow', dur: 0.05, wind: 0.08, rec: 0.16, dmg: 1.0, speed: 15, knock: 2 },
      { kind: 'shoot', proj: 'arrow', dur: 0.06, wind: 0.14, rec: 0.3, dmg: 0.85, speed: 16, knock: 3, multi: 3, spread: 0.2 },
    ],
    crossbow: [
      { kind: 'shoot', proj: 'bolt', dur: 0.05, wind: 0.18, rec: 0.34, dmg: 1.0, speed: 19, knock: 5, pierce: 1 },
      { kind: 'shoot', proj: 'bolt', dur: 0.05, wind: 0.18, rec: 0.34, dmg: 1.0, speed: 19, knock: 5, pierce: 1 },
      { kind: 'shoot', proj: 'bolt', dur: 0.06, wind: 0.24, rec: 0.42, dmg: 0.9, speed: 19, knock: 6, pierce: 2, multi: 2, spread: 0.08 },
    ],
    magic: [
      { kind: 'cast', proj: 'magic', dur: 0.06, wind: 0.1, rec: 0.2, dmg: 1.0, speed: 10, knock: 3 },
      { kind: 'cast', proj: 'magic', dur: 0.06, wind: 0.1, rec: 0.2, dmg: 1.0, speed: 10, knock: 3 },
      { kind: 'cast', proj: 'orb', dur: 0.08, wind: 0.2, rec: 0.36, dmg: 1.8, speed: 7, knock: 7, aoe: 1.7 },
    ],
  };
  const RANGED = { bow: 1, crossbow: 1, magic: 1 };

  // special powers carried by legendary weapons
  const PROCS = {
    freeze: { name: 'Glacial', desc: '20% chance on hit to freeze a foe solid.' },
    thunder: { name: 'Thunderous', desc: 'Slams, charged attacks and crits call chain lightning.' },
    chain: { name: 'Arcing', desc: '35% chance on hit to arc lightning to a nearby foe.' },
    starfall: { name: 'Starcalled', desc: 'Critical hits call down a falling star.' },
    explode: { name: 'Volatile', desc: 'Foes you slay explode in flames.' },
    healkill: { name: 'Lifebound', desc: 'Slaying a foe restores 6% health.' },
    soul: { name: 'Soul-eating', desc: 'Slaying a foe restores stamina and health.' },
    midas: { name: 'Gilded', desc: 'Slain foes drop extra gold.' },
    quake: { name: 'Earthshaking', desc: 'Slams send out a damaging shockwave.' },
    pierce: { name: 'Piercing', desc: 'Projectiles pierce through 2 extra foes.' },
  };

  const WTYPES = {
    sword: { name: 'Sword', cls: 'blade', dmg: 10, spd: 1.0, reach: 1.25, crit: 0.05, scale: 1.0 },
    longsword: { name: 'Longsword', cls: 'blade', dmg: 13, spd: 0.92, reach: 1.4, crit: 0.05, scale: 1.12 },
    greatsword: { name: 'Greatsword', cls: 'heavy', dmg: 21, spd: 0.68, reach: 1.7, crit: 0.05, scale: 1.4 },
    dagger: { name: 'Dagger', cls: 'quick', dmg: 6, spd: 1.55, reach: 0.95, crit: 0.15, scale: 0.75 },
    katana: { name: 'Katana', cls: 'iai', dmg: 12, spd: 1.12, reach: 1.35, crit: 0.12, scale: 1.1 },
    rapier: { name: 'Rapier', cls: 'thrust', dmg: 9, spd: 1.3, reach: 1.55, crit: 0.14, scale: 1.05 },
    saber: { name: 'Saber', cls: 'blade', dmg: 11, spd: 1.1, reach: 1.25, crit: 0.08, scale: 1.0 },
    axe: { name: 'Axe', cls: 'blunt', dmg: 13, spd: 0.9, reach: 1.15, crit: 0.07, scale: 1.0 },
    battleaxe: { name: 'Battleaxe', cls: 'heavy', dmg: 23, spd: 0.62, reach: 1.6, crit: 0.07, scale: 1.35 },
    mace: { name: 'Mace', cls: 'blunt', dmg: 12, spd: 0.95, reach: 1.1, crit: 0.04, scale: 1.0 },
    warhammer: { name: 'Warhammer', cls: 'heavy', dmg: 25, spd: 0.58, reach: 1.55, crit: 0.04, scale: 1.35 },
    spear: { name: 'Spear', cls: 'thrust', dmg: 12, spd: 1.0, reach: 2.0, crit: 0.06, scale: 1.3 },
    halberd: { name: 'Halberd', cls: 'polearm', dmg: 19, spd: 0.75, reach: 2.1, crit: 0.06, scale: 1.4 },
    scythe: { name: 'Scythe', cls: 'polearm', dmg: 17, spd: 0.8, reach: 1.9, crit: 0.1, scale: 1.4 },
    club: { name: 'Club', cls: 'blunt', dmg: 8, spd: 0.95, reach: 1.05, crit: 0.03, scale: 0.95 },
    cleaver: { name: 'Cleaver', cls: 'blade', dmg: 12, spd: 1.0, reach: 1.1, crit: 0.06, scale: 0.95 },
    staff: { name: 'Staff', cls: 'magic', dmg: 10, spd: 1.0, reach: 1.3, range: 7, crit: 0.06, scale: 1.3 },
    ladle: { name: 'Ladle', cls: 'blunt', dmg: 7, spd: 1.2, reach: 1.0, crit: 0.1, scale: 0.9 },
    // ---- new weapon types
    bow: { name: 'Shortbow', cls: 'bow', dmg: 8, spd: 1.15, reach: 1.1, range: 8, crit: 0.1, scale: 1.0 },
    longbow: { name: 'Longbow', cls: 'bow', dmg: 11, spd: 0.9, reach: 1.1, range: 10, crit: 0.12, scale: 1.15 },
    crossbow: { name: 'Crossbow', cls: 'crossbow', dmg: 16, spd: 0.85, reach: 1.1, range: 10, crit: 0.08, scale: 1.0 },
    wand: { name: 'Wand', cls: 'magic', dmg: 7, spd: 1.35, reach: 1.0, range: 7, crit: 0.08, scale: 0.8 },
    trident: { name: 'Trident', cls: 'thrust', dmg: 14, spd: 0.95, reach: 2.0, crit: 0.07, scale: 1.3 },
    flail: { name: 'Flail', cls: 'heavy', dmg: 18, spd: 0.75, reach: 1.45, crit: 0.06, scale: 1.1 },
    glaive: { name: 'Glaive', cls: 'polearm', dmg: 17, spd: 0.82, reach: 2.0, crit: 0.09, scale: 1.35 },
    // ---- named variants (reuse an icon shape, different stats)
    claymore: { name: 'Claymore', icon: 'greatsword', cls: 'heavy', dmg: 23, spd: 0.64, reach: 1.75, crit: 0.06, scale: 1.45 },
    scimitar: { name: 'Scimitar', icon: 'saber', cls: 'quick', dmg: 9, spd: 1.35, reach: 1.15, crit: 0.12, scale: 1.0 },
    falchion: { name: 'Falchion', icon: 'cleaver', cls: 'blade', dmg: 14, spd: 0.95, reach: 1.2, crit: 0.07, scale: 1.05 },
    nodachi: { name: 'Nodachi', icon: 'katana', cls: 'iai', dmg: 16, spd: 0.9, reach: 1.6, crit: 0.12, scale: 1.35 },
    estoc: { name: 'Estoc', icon: 'rapier', cls: 'thrust', dmg: 12, spd: 1.15, reach: 1.7, crit: 0.16, scale: 1.15 },
    kukri: { name: 'Kukri', icon: 'dagger', cls: 'quick', dmg: 8, spd: 1.45, reach: 1.0, crit: 0.18, scale: 0.85 },
    hatchet: { name: 'Hatchet', icon: 'axe', cls: 'quick', dmg: 9, spd: 1.3, reach: 1.05, crit: 0.1, scale: 0.85 },
    maul: { name: 'Maul', icon: 'warhammer', cls: 'heavy', dmg: 28, spd: 0.52, reach: 1.5, crit: 0.04, scale: 1.45 },
    morningstar: { name: 'Morningstar', icon: 'mace', cls: 'blunt', dmg: 15, spd: 0.88, reach: 1.2, crit: 0.06, scale: 1.1 },
    pike: { name: 'Pike', icon: 'spear', cls: 'thrust', dmg: 15, spd: 0.85, reach: 2.4, crit: 0.06, scale: 1.5 },
    bardiche: { name: 'Bardiche', icon: 'halberd', cls: 'heavy', dmg: 21, spd: 0.7, reach: 1.9, crit: 0.07, scale: 1.4 },
    reaper: { name: 'Reaper', icon: 'scythe', cls: 'heavy', dmg: 22, spd: 0.68, reach: 2.0, crit: 0.12, scale: 1.5 },
  };

  const MATS = [
    { id: 'rusty', name: 'Rusty', lvl: 1, mult: 0.75, pal: { blade: '#a8846c', bladeDark: '#6a4a3a', bladeLight: '#c8a890', hilt: '#5a4a3a', grip: '#4a2e18' } },
    { id: 'iron', name: 'Iron', lvl: 1, mult: 1.0, pal: { blade: '#a8adc0', bladeDark: '#6a6e84', bladeLight: '#e0e4f0', hilt: '#6a5030', grip: '#4a2e18' } },
    { id: 'goblin', name: 'Goblin-forged', lvl: 3, mult: 1.15, pal: { blade: '#9aa86a', bladeDark: '#5a6a3a', bladeLight: '#cad890', hilt: '#8a5a2a', grip: '#c42a2a' } },
    { id: 'steel', name: 'Steel', lvl: 4, mult: 1.3, pal: { blade: '#c0c8dc', bladeDark: '#70788e', bladeLight: '#ffffff', hilt: '#3a3a52', grip: '#2a1a3a' } },
    { id: 'silver', name: 'Silver', lvl: 7, mult: 1.6, pal: { blade: '#d8e4f4', bladeDark: '#8a9ab8', bladeLight: '#ffffff', hilt: '#c4901a', grip: '#3a2a6a', gem: '#4aa8ff' } },
    { id: 'mithril', name: 'Mithril', lvl: 10, mult: 2.0, pal: { blade: '#9ae0ff', bladeDark: '#4a8ac4', bladeLight: '#e8fbff', hilt: '#d8e4f4', grip: '#2a4a8a', gem: '#6ad8ff' } },
    { id: 'obsidian', name: 'Obsidian', lvl: 13, mult: 2.5, pal: { blade: '#4a3a6a', bladeDark: '#1a1030', bladeLight: '#9a7ad0', hilt: '#2a2030', grip: '#6a1a3a', gem: '#c43ac4' } },
    { id: 'dragonbone', name: 'Dragonbone', lvl: 16, mult: 3.0, pal: { blade: '#f0e4cc', bladeDark: '#a89474', bladeLight: '#ffffff', hilt: '#8a1a1a', grip: '#4a0a0a', gem: '#ff5a2a' } },
    { id: 'celestial', name: 'Celestial', lvl: 20, mult: 3.6, pal: { blade: '#fff4c0', bladeDark: '#d0a030', bladeLight: '#ffffff', hilt: '#ffd34a', grip: '#ffffff', gem: '#6ad8ff' } },
    { id: 'voidsteel', name: 'Voidsteel', lvl: 24, mult: 4.2, pal: { blade: '#2a1a3a', bladeDark: '#0a0412', bladeLight: '#d04ad0', hilt: '#c43ac4', grip: '#0a0412', gem: '#ff6ae0' } },
  ];

  // armor styles (tiered); look: how it renders on the player
  const ASTYLES = [
    { id: 'cloth', name: 'Cloth', lvl: 1, mult: 0.7, helm: 'cap', pal: { main: '#c8b08a', dark: '#8a7050', light: '#ecdcc0', trim: '#a04a2a' } },
    { id: 'leather', name: 'Leather', lvl: 1, mult: 1.0, helm: 'hood', pal: { main: '#9a6a3a', dark: '#5a3a1a', light: '#c08a54', trim: '#d0a040' } },
    { id: 'goblin', name: 'Goblinwork', lvl: 3, mult: 1.2, helm: 'goggles', pal: { main: '#7a8a4a', dark: '#4a5a2a', light: '#a8b86a', trim: '#c42a2a' } },
    { id: 'chain', name: 'Chainmail', lvl: 4, mult: 1.45, helm: 'helm', plate: false, pal: { main: '#9aa0b8', dark: '#5a6078', light: '#d0d4e4', trim: '#6a4a2a' } },
    { id: 'ranger', name: 'Ranger', lvl: 5, mult: 1.4, helm: 'hood', pal: { main: '#3a7a4a', dark: '#1a4a2a', light: '#6aaa6a', trim: '#c4a04a' } },
    { id: 'gladiator', name: 'Gladiator', lvl: 6, mult: 1.75, helm: 'helm', plate: true, icon: 'plate', pal: { main: '#b4442a', dark: '#6a1a10', light: '#e87a5a', trim: '#ffd34a' } },
    { id: 'plate', name: 'Plate', lvl: 8, mult: 2.0, helm: 'helm', plate: true, pal: { main: '#b8c0d8', dark: '#6a7290', light: '#f0f4ff', trim: '#ffd34a' } },
    { id: 'knight', name: 'Knight', lvl: 11, mult: 2.5, helm: 'helm', plate: true, pal: { main: '#3a5ab0', dark: '#1a2a6a', light: '#8ab0ff', trim: '#ffd34a' } },
    { id: 'mystic', name: 'Mystic', lvl: 12, mult: 2.3, helm: 'wizard', pal: { main: '#6a3ab0', dark: '#3a1a6a', light: '#b48aff', trim: '#6ad8ff' } },
    { id: 'bone', name: 'Bone', lvl: 14, mult: 2.8, helm: 'horned', plate: true, pal: { main: '#e8dcc0', dark: '#a8987a', light: '#ffffff', trim: '#8a1a1a' } },
    { id: 'royal', name: 'Royal', lvl: 18, mult: 3.4, helm: 'crown', plate: true, pal: { main: '#c42a3a', dark: '#6a0a1a', light: '#ff7a8a', trim: '#ffd34a' } },
  ];
  const ASLOTS = {
    head: { name: 'Helm', names: { cloth: 'Cap', leather: 'Hood', goblin: 'Goggles', chain: 'Coif', ranger: 'Hood', plate: 'Helm', knight: 'Greathelm', mystic: 'Hat', bone: 'Skullhelm', royal: 'Crown', gladiator: 'Galea' }, armor: 3, hp: 6 },
    chest: { name: 'Armor', names: { cloth: 'Tunic', leather: 'Jerkin', goblin: 'Vest', chain: 'Hauberk', ranger: 'Coat', plate: 'Cuirass', knight: 'Plate', mystic: 'Robe', bone: 'Carapace', royal: 'Regalia', gladiator: 'Harness' }, armor: 7, hp: 12 },
    hands: { name: 'Gloves', names: { cloth: 'Wraps', leather: 'Gloves', goblin: 'Mitts', chain: 'Gauntlets', ranger: 'Bracers', plate: 'Gauntlets', knight: 'Gauntlets', mystic: 'Gloves', bone: 'Claws', royal: 'Gauntlets', gladiator: 'Cestus' }, armor: 2, hp: 3 },
    legs: { name: 'Legs', names: { cloth: 'Trousers', leather: 'Leggings', goblin: 'Breeches', chain: 'Chausses', ranger: 'Leggings', plate: 'Greaves', knight: 'Legplates', mystic: 'Skirt', bone: 'Greaves', royal: 'Legguards', gladiator: 'Greaves' }, armor: 4, hp: 8 },
    feet: { name: 'Boots', names: { cloth: 'Shoes', leather: 'Boots', goblin: 'Stompers', chain: 'Boots', ranger: 'Treads', plate: 'Sabatons', knight: 'Sabatons', mystic: 'Slippers', bone: 'Boots', royal: 'Boots', gladiator: 'Sandals' }, armor: 2, hp: 3 },
    shield: { name: 'Shield', names: { cloth: 'Buckler', leather: 'Buckler', goblin: 'Pot Lid', chain: 'Round Shield', ranger: 'Buckler', plate: 'Kite Shield', knight: 'Tower Shield', mystic: 'Ward', bone: 'Skull Shield', royal: 'Aegis', gladiator: 'Parma' }, armor: 5, hp: 0, block: 0.25 },
  };

  // affixes: stat mods scale with level
  const PREFIX = [
    { id: 'sharp', name: 'Sharp', w: 10, for: 'weapon', s: { dmgPct: [0.08, 0.2] } },
    { id: 'swift', name: 'Swift', w: 8, for: 'weapon', s: { spdPct: [0.06, 0.15] } },
    { id: 'keen', name: 'Keen', w: 8, for: 'weapon', s: { crit: [0.04, 0.1] } },
    { id: 'brutal', name: 'Brutal', w: 6, for: 'weapon', s: { critDmg: [0.25, 0.6] } },
    { id: 'vampiric', name: 'Vampiric', w: 4, for: 'weapon', s: { lifesteal: [0.03, 0.07] } },
    { id: 'heavy', name: 'Heavy', w: 5, for: 'weapon', s: { dmgPct: [0.12, 0.22], knock: [0.4, 0.8], spdPct: [-0.08, -0.04] } },
    { id: 'balanced', name: 'Balanced', w: 6, for: 'weapon', s: { dmgPct: [0.04, 0.08], spdPct: [0.04, 0.08] } },
    { id: 'sturdy', name: 'Sturdy', w: 10, for: 'armor', s: { armorPct: [0.15, 0.35] } },
    { id: 'vital', name: 'Vital', w: 8, for: 'armor', s: { hp: [8, 20] } },
    { id: 'nimble', name: 'Nimble', w: 6, for: 'armor', s: { move: [0.03, 0.07] } },
    { id: 'lucky', name: 'Lucky', w: 4, for: 'any', s: { gold: [0.1, 0.3] } },
    { id: 'ancient', name: 'Ancient', w: 3, for: 'weapon', s: { dmgPct: [0.12, 0.25], crit: [0.03, 0.06] } },
    { id: 'savage', name: 'Savage', w: 5, for: 'weapon', s: { dmgPct: [0.06, 0.14], critDmg: [0.2, 0.45] } },
    { id: 'runed', name: 'Runed', w: 5, for: 'weapon', s: { spdPct: [0.05, 0.1], crit: [0.02, 0.05] } },
    { id: 'cursed', name: 'Cursed', w: 2, for: 'weapon', s: { dmgPct: [0.3, 0.45], hp: [-20, -10] } },
    { id: 'gilded', name: 'Gilded', w: 3, for: 'any', s: { gold: [0.2, 0.4] } },
    { id: 'warded', name: 'Warded', w: 6, for: 'armor', s: { armorPct: [0.1, 0.2], hp: [5, 12] } },
    { id: 'blessed', name: 'Blessed', w: 4, for: 'any', s: { regen: [0.4, 1.2] } },
  ];
  const SUFFIX = [
    { id: 'flames', name: 'of Flames', w: 6, for: 'weapon', elem: 'fire' },
    { id: 'frost', name: 'of Frost', w: 6, for: 'weapon', elem: 'frost' },
    { id: 'storms', name: 'of Storms', w: 5, for: 'weapon', elem: 'storm' },
    { id: 'venom', name: 'of Venom', w: 5, for: 'weapon', elem: 'venom' },
    { id: 'void', name: 'of the Void', w: 2, for: 'weapon', elem: 'void' },
    { id: 'light', name: 'of Light', w: 3, for: 'weapon', elem: 'holy' },
    { id: 'might', name: 'of Might', w: 8, for: 'any', s: { str: [1, 4] } },
    { id: 'fox', name: 'of the Fox', w: 8, for: 'any', s: { agi: [1, 4] } },
    { id: 'bear', name: 'of the Bear', w: 8, for: 'any', s: { vit: [1, 4] } },
    { id: 'owl', name: 'of the Owl', w: 8, for: 'any', s: { spi: [1, 4] } },
    { id: 'thorns', name: 'of Thorns', w: 4, for: 'armor', s: { thorns: [3, 9] } },
    { id: 'hunt', name: 'of the Hunt', w: 5, for: 'any', s: { crit: [0.03, 0.06], move: [0.02, 0.05] } },
    { id: 'titan', name: 'of the Titan', w: 4, for: 'any', s: { str: [1, 3], vit: [1, 3] } },
    { id: 'haste', name: 'of Haste', w: 4, for: 'weapon', s: { spdPct: [0.08, 0.15], move: [0.02, 0.04] } },
    { id: 'leech', name: 'of the Leech', w: 3, for: 'weapon', s: { lifesteal: [0.02, 0.05] } },
  ];

  // ---------------------------------------------------------------- statics
  const STATIC = {
    potion_red: { kind: 'consumable', name: 'Health Potion', icon: { kind: 'item', id: 'potion_red' }, value: 25, stack: 20, use: { heal: 0.4 }, desc: 'Restores 40% of your health. Tastes like cherries and courage.' },
    potion_big_red: { kind: 'consumable', name: 'Greater Health Potion', icon: { kind: 'item', id: 'potion_big_red' }, value: 70, stack: 20, use: { heal: 0.8 }, rarity: 1, desc: 'Restores 80% of your health.' },
    potion_blue: { kind: 'consumable', name: 'Stamina Tonic', icon: { kind: 'item', id: 'potion_blue' }, value: 20, stack: 20, use: { stamina: 1, buff: { id: 'tonic', name: 'Tonic', dur: 30, stamRegen: 0.6 } }, desc: 'Refills stamina and boosts stamina regeneration for 30s.' },
    potion_green: { kind: 'consumable', name: 'Herbal Draught', icon: { kind: 'item', id: 'potion_green' }, value: 30, stack: 20, use: { cure: true, buff: { id: 'regen', name: 'Regeneration', dur: 20, regen: 3 } }, desc: 'Cures poison and regenerates health over 20s.' },
    potion_gold: { kind: 'consumable', name: 'Elixir of Might', icon: { kind: 'item', id: 'potion_gold' }, value: 120, stack: 10, rarity: 2, use: { buff: { id: 'might', name: 'Might', dur: 60, dmgPct: 0.3 } }, desc: '+30% damage for 60 seconds. Glows faintly.' },
    bread: { kind: 'consumable', name: 'Crusty Bread', icon: { kind: 'item', id: 'bread' }, value: 6, stack: 20, use: { heal: 0.15, eat: true }, desc: 'Fresh from the Emberwick oven.' },
    apple: { kind: 'consumable', name: 'Red Apple', icon: { kind: 'item', id: 'apple' }, value: 4, stack: 20, use: { heal: 0.1, eat: true }, desc: 'Crisp and sweet.' },
    cheese: { kind: 'consumable', name: 'Wheel of Cheese', icon: { kind: 'item', id: 'cheese' }, value: 10, stack: 20, use: { heal: 0.2, eat: true }, desc: 'Pungent. The goblins love it.' },
    meat: { kind: 'consumable', name: 'Roast Haunch', icon: { kind: 'item', id: 'meat' }, value: 14, stack: 20, use: { heal: 0.3, eat: true }, desc: 'Charred perfectly by Bogwort.' },
    pie: { kind: 'consumable', name: 'Berry Pie', icon: { kind: 'item', id: 'pie' }, value: 18, stack: 10, use: { heal: 0.35, eat: true, buff: { id: 'cozy', name: 'Cozy', dur: 60, regen: 1 } }, desc: 'Grandma Ada\'s recipe. Warm and cozy.' },
    stew: { kind: 'consumable', name: "Bogwort's Glowcap Stew", icon: { kind: 'item', id: 'stew' }, value: 40, stack: 10, rarity: 1, use: { heal: 0.5, eat: true, buff: { id: 'stew', name: 'Well Fed', dur: 120, regen: 2, hpPct: 0.1 } }, desc: 'It glows. It is delicious. Do not ask what is in it.' },
    hearth_pie: { kind: 'consumable', name: "Ada's Hearth Pie", icon: { kind: 'item', id: 'pie' }, value: 60, stack: 10, rarity: 2, use: { heal: 0.6, eat: true, buff: { id: 'hearthpie', name: 'Hearth-Warmed', dur: 240, regen: 2, hpPct: 0.15, dmgPct: 0.05 } }, desc: "Tomas's favorite. Heals, and keeps you warm for four whole minutes." },
    slime_jelly: { kind: 'consumable', name: 'Slime Jelly Surprise', icon: { kind: 'item', id: 'slime_gel' }, value: 30, stack: 10, rarity: 1, use: { heal: 0.25, eat: true, buff: { id: 'bouncy', name: 'Bouncy', dur: 90, move: 0.12, stamRegen: 0.4 } }, desc: "Bogwort's newest dessert. It wobbles. It is surprisingly good. +12% move speed." },
    grog: { kind: 'consumable', name: 'Goblin Grog', icon: { kind: 'item', id: 'grog' }, value: 12, stack: 10, use: { eat: true, buff: { id: 'grog', name: 'Grog Courage', dur: 45, spdPct: 0.15, dmgPct: 0.1 } }, desc: '+15% attack speed, +10% damage. The world may wobble.' },
    // materials
    iron_ore: { kind: 'material', name: 'Iron Ore', icon: { kind: 'item', id: 'iron_ore' }, value: 8, stack: 99, desc: 'Lumpy, reddish ore. A smith would want this.' },
    silver_ore: { kind: 'material', name: 'Silver Ore', icon: { kind: 'item', id: 'silver_ore' }, value: 22, stack: 99, desc: 'Gleaming ore, cold to the touch.' },
    wolf_pelt: { kind: 'material', name: 'Wolf Pelt', icon: { kind: 'item', id: 'wolf_pelt' }, value: 12, stack: 99, desc: 'Thick grey fur.' },
    slime_gel: { kind: 'material', name: 'Slime Gel', icon: { kind: 'item', id: 'slime_gel' }, value: 3, stack: 99, desc: 'Wobbly. Slightly warm. Ew.' },
    rotfang_tooth: { kind: 'material', name: 'Rotfang Tooth', icon: { kind: 'item', id: 'rotfang_tooth' }, value: 9, stack: 99, desc: 'Proof of a Rotfang raider defeated.' },
    glowcap: { kind: 'material', name: 'Glowcap', icon: { kind: 'item', id: 'glowcap' }, value: 6, stack: 99, desc: 'A softly glowing forest mushroom.' },
    herb: { kind: 'material', name: 'Silverleaf Herb', icon: { kind: 'item', id: 'herb' }, value: 5, stack: 99, desc: 'Used in potions.' },
    feather: { kind: 'material', name: 'Crow Feather', icon: { kind: 'item', id: 'feather' }, value: 2, stack: 99, desc: 'Black and glossy.' },
    bone: { kind: 'material', name: 'Old Bone', icon: { kind: 'item', id: 'bone' }, value: 2, stack: 99, desc: 'Hopefully an animal\'s.' },
    gem_red: { kind: 'material', name: 'Ruby', icon: { kind: 'item', id: 'gem_red' }, value: 80, stack: 99, rarity: 2, desc: 'A flawless red gem.' },
    gem_blue: { kind: 'material', name: 'Sapphire', icon: { kind: 'item', id: 'gem_blue' }, value: 80, stack: 99, rarity: 2, desc: 'A flawless blue gem.' },
    gem_green: { kind: 'material', name: 'Emerald', icon: { kind: 'item', id: 'gem_green' }, value: 80, stack: 99, rarity: 2, desc: 'A flawless green gem.' },
    crystal: { kind: 'material', name: 'Cave Crystal', icon: { kind: 'item', id: 'crystal' }, value: 15, stack: 99, rarity: 1, desc: 'Hums faintly.' },
    // quest items
    ember_shard: { kind: 'quest', name: 'Ember Shard', icon: { kind: 'item', id: 'ember_shard' }, value: 0, stack: 1, rarity: 4, desc: 'A shard of the Hearthflame\'s heart. Warm as a sunrise.' },
    ring_lost: { kind: 'quest', name: "Ada's Wedding Ring", icon: { kind: 'item', id: 'ring_lost' }, value: 0, stack: 1, rarity: 1, desc: 'A simple gold band, engraved "A & T — forever".' },
    letter: { kind: 'quest', name: 'Sealed Letter', icon: { kind: 'item', id: 'letter' }, value: 0, stack: 1, desc: 'Addressed to Sister Elowen at the chapel.' },
    cat: { kind: 'quest', name: 'Mittens', icon: { kind: 'item', id: 'cat' }, value: 0, stack: 1, rarity: 1, desc: 'A grumpy grey cat. Purrs when scratched behind the ears.' },
    lute_string: { kind: 'quest', name: 'Silver Lute String', icon: { kind: 'item', id: 'lute_string' }, value: 0, stack: 5, desc: 'Fizzwick\'s precious lute strings.' },
    cave_key: { kind: 'quest', name: 'Rotfang Den Key', icon: { kind: 'item', id: 'key' }, value: 0, stack: 1, rarity: 2, desc: 'A crude bone key, carved with a fang.' },
    cinder_core: { kind: 'material', name: 'Cinder Core', icon: { kind: 'item', id: 'gem_red' }, value: 25, stack: 99, rarity: 1, desc: 'The still-burning heart of an ash creature. Warm. Very warm.' },
    scout_tag: { kind: 'quest', name: "Scout's Tag", icon: { kind: 'item', id: 'key' }, value: 0, stack: 5, desc: 'A small iron tag stamped with an Ashwatch scout\'s name.' },
    gutz_banner: { kind: 'quest', name: "Gutz's Clan Banner", icon: { kind: 'item', id: 'scroll' }, value: 0, stack: 1, rarity: 1, desc: 'Faded red cloth, stitched by a goblin mother long ago.' },
    pib_map: { kind: 'quest', name: "Pib's Treasure Map", icon: { kind: 'item', id: 'map' }, value: 0, stack: 1, desc: 'A big red X next to the old ruins. Smells like Rotfang.' },
    // coppergulch
    gold_ore: { kind: 'material', name: 'Gold Ore', icon: { kind: 'item', id: 'iron_ore' }, value: 40, stack: 99, rarity: 1, desc: 'Rock shot through with yellow veins. Coppergulch runs on this.' },
    scorpion_tail: { kind: 'material', name: 'Scorpion Stinger', icon: { kind: 'item', id: 'rotfang_tooth' }, value: 14, stack: 99, desc: 'Still dripping. Hold it by the other end.' },
    chili: { kind: 'consumable', name: "Ma Brindle's Fire Chili", icon: { kind: 'item', id: 'stew' }, value: 30, stack: 10, rarity: 1, use: { heal: 0.45, eat: true, buff: { id: 'chili', name: 'Fire in the Belly', dur: 90, dmgPct: 0.12, regen: 1 } }, desc: 'Beans, peppers and a secret. +12% damage. Your eyes will water.' },
    cactus_juice: { kind: 'consumable', name: 'Cactus Juice', icon: { kind: 'item', id: 'potion_green' }, value: 16, stack: 20, use: { stamina: 1, cure: true, eat: true, buff: { id: 'cactus', name: 'Prickly', dur: 60, thorns: 4 } }, desc: 'Refills stamina and cures poison. Spiky aftertaste. Enemies that hit you get pricked.' },
    sarsaparilla: { kind: 'consumable', name: 'Sarsaparilla', icon: { kind: 'item', id: 'grog' }, value: 10, stack: 10, use: { heal: 0.15, eat: true, buff: { id: 'sarsa', name: 'Fizzy', dur: 45, move: 0.1 } }, desc: 'Fizzy root soda. Ma swears it cures everything except bad manners.' },
    arena_elixir: { kind: 'consumable', name: "Champion's Elixir", icon: { kind: 'item', id: 'potion_gold' }, value: 150, stack: 10, rarity: 3, use: { heal: 1, stamina: 1, buff: { id: 'champion', name: "Champion's Fury", dur: 90, dmgPct: 0.25, spdPct: 0.15, crit: 0.08 } }, desc: 'Full heal, plus +25% damage, +15% attack speed and +8% crit for 90s. Smells like victory. And sweat.' },
    claim_deed: { kind: 'quest', name: 'Stolen Claim Deed', icon: { kind: 'item', id: 'scroll' }, value: 0, stack: 1, rarity: 1, desc: "Hargan's mining claim, signed and stamped. Snake-Eye Sal kept it in her boot." },
    // greyfall
    hearth_lantern: { kind: 'quest', name: 'Hearthflame Lantern', icon: { kind: 'item', id: 'potion_gold' }, value: 0, stack: 1, rarity: 4, desc: "A brass lantern holding a living flame from Emberwick's Hearthflame. Its light holds back the Hollowing, and color returns wherever it shines." },
    grey_locket: { kind: 'quest', name: 'Grey Locket', icon: { kind: 'item', id: 'ring_lost' }, value: 0, stack: 5, desc: 'A tarnished locket from a Hollow citizen of Cinderhold. A name is scratched inside.' },
    moth_dust: { kind: 'material', name: 'Moth Dust', icon: { kind: 'item', id: 'glowcap' }, value: 18, stack: 99, desc: 'Pale, glittering scales from a Lanternmoth. Sprocket would know what to do with it.' },
    totem_shard: { kind: 'quest', name: 'Totem Shard', icon: { kind: 'item', id: 'totem_shard' }, value: 0, stack: 10, desc: 'A splinter of a Rotfang war-totem.' },
  };

  // unique legendary weapons/armor
  const UNIQUES = {
    ladle_of_grizzlewort: { type: 'ladle', name: "Grizzlewort's Ladle", lvl: 2, rarity: 3, mat: 'iron', elem: 'fire', stats: { dmgPct: 0.3, regen: 1, gold: 0.2 }, flavor: 'Stirred ten thousand stews. Bonks like a hammer.' },
    rotfang_cleaver: { type: 'cleaver', name: 'Rotfang Cleaver', lvl: 5, rarity: 4, mat: 'goblin', elem: 'venom', stats: { dmgPct: 0.45, critDmg: 0.5, lifesteal: 0.05 }, flavor: 'Chief Grubnak\'s pride. Still smells of the Den.' },
    emberbrand: { type: 'longsword', name: 'Emberbrand', lvl: 6, rarity: 4, mat: 'steel', elem: 'fire', stats: { dmgPct: 0.5, crit: 0.08, str: 3 }, flavor: 'Forged in the light of the Hearthflame.' },
    moonwhisper: { type: 'katana', name: 'Moonwhisper', lvl: 8, rarity: 4, mat: 'mithril', elem: 'frost', stats: { spdPct: 0.2, crit: 0.12, agi: 4 }, flavor: 'Its edge sings only at night.' },
    stormcaller: { type: 'halberd', name: 'Stormcaller', lvl: 10, rarity: 4, mat: 'silver', elem: 'storm', stats: { dmgPct: 0.4, knock: 0.6, spi: 4 }, flavor: 'Thunder follows wherever it points.' },
    hollowbane: { type: 'greatsword', name: 'Hollowbane', lvl: 12, rarity: 4, mat: 'celestial', elem: 'holy', stats: { dmgPct: 0.6, lifesteal: 0.04, vit: 4 }, flavor: 'Made for one purpose.' },
    whisperfang: { type: 'dagger', name: 'Whisperfang', lvl: 4, rarity: 3, mat: 'obsidian', elem: 'void', stats: { crit: 0.15, critDmg: 0.8 }, flavor: 'Quiet as a held breath.' },
    pibs_pan: { type: 'club', name: "Pib's Frying Pan", lvl: 2, rarity: 3, mat: 'iron', elem: 'none', stats: { knock: 1.0, stun: 0.5, dmgPct: 0.2 }, flavor: 'CLANG.', icon: 'mace', proc: 'midas' },
    // ---- quest rewards
    rowans_longbow: { type: 'longbow', name: "Rowan's Longbow", lvl: 4, rarity: 3, mat: 'steel', elem: 'none', stats: { dmgPct: 0.25, crit: 0.08, agi: 2 }, flavor: 'Thirty years on the north wall. Never missed a wolf.', proc: 'pierce' },
    nettles_staff: { type: 'staff', name: "Nettle's Gnarled Staff", lvl: 3, rarity: 3, mat: 'goblin', elem: 'venom', stats: { dmgPct: 0.2, spi: 3, regen: 0.8 }, flavor: 'It hums when it is hungry. It is always hungry.' },
    dawnbreaker: { type: 'morningstar', name: 'Dawnbreaker', lvl: 5, rarity: 4, mat: 'silver', elem: 'holy', stats: { dmgPct: 0.35, vit: 3, regen: 1 }, flavor: 'The chapel\'s last knight carried it into the dark. Now it carries you.', proc: 'healkill' },
    grimtooth_fang: { type: 'kukri', name: "Grimtooth's Fang", lvl: 4, rarity: 3, mat: 'iron', elem: 'frost', stats: { crit: 0.1, critDmg: 0.5, lifesteal: 0.03 }, flavor: 'Still cold from the alpha\'s jaw.', proc: 'freeze' },
    skullcrusher: { type: 'maul', name: 'Skullcrusher', lvl: 6, rarity: 3, mat: 'goblin', elem: 'none', stats: { dmgPct: 0.3, knock: 1.2, stun: 0.6 }, flavor: 'Mog named it after the only thing it is good at.', proc: 'quake' },
    // ---- world legendaries (rare drops, chests, bosses)
    starfall: { type: 'longbow', name: 'Starfall', lvl: 8, rarity: 4, mat: 'celestial', elem: 'holy', stats: { dmgPct: 0.4, crit: 0.12 }, flavor: 'Loose an arrow at night and the sky answers.', proc: 'starfall' },
    whisperwind: { type: 'bow', name: 'Whisperwind', lvl: 6, rarity: 4, mat: 'mithril', elem: 'storm', stats: { spdPct: 0.25, agi: 4 }, flavor: 'Strung with a thread of a storm.', proc: 'chain' },
    emberwand: { type: 'wand', name: 'Emberwand', lvl: 5, rarity: 4, mat: 'dragonbone', elem: 'fire', stats: { dmgPct: 0.35, spi: 3 }, flavor: 'Warm to the touch. Do not put it in your pocket.', proc: 'explode' },
    frostbite: { type: 'dagger', name: 'Frostbite', lvl: 5, rarity: 4, mat: 'mithril', elem: 'frost', stats: { spdPct: 0.2, crit: 0.1 }, flavor: 'Breath fogs around its edge, even in summer.', proc: 'freeze' },
    thunderclap: { type: 'warhammer', name: 'Thunderclap', lvl: 8, rarity: 4, mat: 'silver', elem: 'storm', stats: { dmgPct: 0.4, knock: 0.8 }, flavor: 'Every swing sounds like the end of the world.', proc: 'thunder' },
    soulreaver: { type: 'reaper', name: 'Soulreaver', lvl: 10, rarity: 4, mat: 'obsidian', elem: 'void', stats: { dmgPct: 0.45, lifesteal: 0.05 }, flavor: 'It remembers every soul it has taken.', proc: 'soul' },
    wyrmfang: { type: 'pike', name: 'Wyrmfang', lvl: 12, rarity: 4, mat: 'dragonbone', elem: 'fire', stats: { dmgPct: 0.5, crit: 0.08, str: 4 }, flavor: 'Carved from the tooth of a wyrm that burned a kingdom.', proc: 'explode' },
    goblin_scepter: { type: 'staff', name: "The Goblin King's Scepter", lvl: 7, rarity: 4, mat: 'celestial', elem: 'fire', stats: { gold: 0.5, spi: 5 }, flavor: 'Every goblin bows to it. Even Grizzlewort. Briefly.', proc: 'midas' },
    tidecaller: { type: 'trident', name: 'Tidecaller', lvl: 7, rarity: 4, mat: 'mithril', elem: 'frost', stats: { dmgPct: 0.35, knock: 0.6 }, flavor: 'Smells of a sea no one in Emberwick has seen.', proc: 'freeze' },
    stormbreaker: { type: 'crossbow', name: 'Stormbreaker', lvl: 9, rarity: 4, mat: 'steel', elem: 'storm', stats: { dmgPct: 0.4, crit: 0.06 }, flavor: 'The bolts arrive before the thunder does.', proc: 'chain' },
    moonflail: { type: 'flail', name: 'Lunar Flail', lvl: 6, rarity: 4, mat: 'silver', elem: 'holy', stats: { dmgPct: 0.35, critDmg: 0.4 }, flavor: 'Swings in slow, silver arcs, like the moon itself.', proc: 'starfall' },
    cinderfall: { type: 'claymore', name: 'Cinderfall', lvl: 8, rarity: 4, mat: 'obsidian', elem: 'fire', stats: { dmgPct: 0.45, critDmg: 0.5, str: 4 }, flavor: 'The Herald\'s blade. It still remembers its master\'s voice.', proc: 'explode' },
    boombow: { type: 'crossbow', name: "Sprocket's Boom-Bow", lvl: 6, rarity: 4, mat: 'goblin', elem: 'fire', stats: { dmgPct: 0.35, knock: 0.6 }, flavor: 'Bolts go in. Booms come out. Sprocket is not sure why either.', proc: 'explode' },
    ashwatch_bow: { type: 'longbow', name: "Veyra's Ashwatch Bow", lvl: 6, rarity: 3, mat: 'steel', elem: 'holy', stats: { crit: 0.1, agi: 3 }, flavor: 'Standard issue for the Ashwatch scouts. The string never frays.', proc: 'pierce' },
    // ---- Coppergulch & the Goblin Coliseum
    crowdpleaser: { type: 'scimitar', name: 'The Crowd-Pleaser', lvl: 5, rarity: 3, mat: 'steel', elem: 'fire', stats: { spdPct: 0.15, crit: 0.1, gold: 0.25 }, flavor: 'Every kill gets a cheer. Every cheer gets a coin.', proc: 'midas' },
    bruggs_club: { type: 'club', name: "Brugg's Boulder-Breaker", lvl: 4, rarity: 3, mat: 'goblin', elem: 'none', stats: { dmgPct: 0.35, knock: 1.4, stun: 0.6 }, flavor: 'Brugg named it after the last thing it broke. It was a boulder.', icon: 'mace', proc: 'quake' },
    sabines_whisper: { type: 'rapier', name: "Sabine's Whisper", lvl: 6, rarity: 4, mat: 'silver', elem: 'storm', stats: { spdPct: 0.25, crit: 0.12, agi: 3 }, flavor: 'She never needed more than one thrust. You might.', proc: 'chain' },
    ironjaws_verdict: { type: 'warhammer', name: "Ironjaw's Verdict", lvl: 8, rarity: 4, mat: 'steel', elem: 'holy', stats: { dmgPct: 0.4, knock: 1, vit: 4 }, flavor: 'Guilty. Always guilty.', proc: 'thunder' },
    gorgraths_grudge: { type: 'battleaxe', name: "Gorgrath's Grudge", lvl: 9, rarity: 4, mat: 'dragonbone', elem: 'fire', stats: { dmgPct: 0.5, critDmg: 0.6, str: 4 }, flavor: 'Three hundred bouts. Three hundred wins. One loss, and it was yours.', proc: 'explode' },
    champions_glory: { type: 'claymore', name: "Champion's Glory", lvl: 10, rarity: 4, mat: 'celestial', elem: 'holy', stats: { dmgPct: 0.55, crit: 0.1, str: 5, gold: 0.3 }, flavor: 'Forged from melted-down trophies. It sparkles when the crowd roars.', proc: 'starfall' },
    snakebite: { type: 'kukri', name: 'Snakebite', lvl: 6, rarity: 3, mat: 'goblin', elem: 'venom', stats: { crit: 0.14, critDmg: 0.5, agi: 2 }, flavor: "Snake-Eye Sal's favorite knife. It has a lot of notches.", proc: 'healkill' },
    // ---- Greyfall
    morrows_oath: { type: 'greatsword', name: "Morrow's Oath", lvl: 10, rarity: 4, mat: 'silver', elem: 'holy', stats: { dmgPct: 0.5, vit: 4, lifesteal: 0.03 }, flavor: 'He kept his oath for two hundred years. Now it keeps you.', proc: 'healkill' },
    hearthglaive: { type: 'glaive', name: 'Hearthglaive', lvl: 9, rarity: 4, mat: 'celestial', elem: 'fire', stats: { dmgPct: 0.4, regen: 1.2 }, flavor: 'Forged in the Hearthflame\'s second birth.', proc: 'explode' },
  };
  // uniques that can drop in the world (quest rewards are excluded)
  const DROP_UNIQUES = ['whisperfang', 'starfall', 'whisperwind', 'emberwand', 'frostbite', 'thunderclap', 'soulreaver', 'wyrmfang', 'goblin_scepter', 'tidecaller', 'stormbreaker', 'moonflail', 'hearthglaive', 'moonwhisper', 'stormcaller', 'hollowbane'];
  function rollUnique(lvl) {
    const ok = DROP_UNIQUES.filter((id) => UNIQUES[id].lvl <= lvl + 2);
    return ok.length ? makeUnique(U.pick(ok)) : null;
  }

  // ---------------------------------------------------------------- helpers
  let _uid = 1;
  const newUid = () => 'i' + Date.now().toString(36) + (_uid++);
  function rollRange(r, rng, lvl) {
    const v = r[0] + (r[1] - r[0]) * rng();
    const scale = Math.abs(r[0]) >= 1 && Number.isInteger(r[0]) ? 1 + lvl * 0.12 : 1 + lvl * 0.01;
    return Math.abs(r[0]) >= 1 && Number.isInteger(r[0]) ? Math.round(v * scale) : Math.round(v * scale * 1000) / 1000;
  }
  function addStats(dst, src) { for (const k in src) dst[k] = (dst[k] || 0) + src[k]; }

  function make(id, count = 1) {
    const t = STATIC[id];
    if (!t) { if (UNIQUES[id]) return makeUnique(id); throw new Error('Unknown item ' + id); }
    return Object.assign({ uid: newUid(), id, rarity: t.rarity || 0, count: Math.min(count, t.stack || 1), maxStack: t.stack || 1, lvl: 1 }, U.deepClone(t));
  }

  function pickMat(lvl, rng) {
    const ok = MATS.filter((m) => m.lvl <= lvl + 1 && m.lvl >= lvl - 8);
    const list = ok.length ? ok : [MATS[1]];
    // prefer higher tiers near level
    return list[Math.min(list.length - 1, Math.floor(Math.pow(rng(), 0.6) * list.length))];
  }
  function pickStyle(lvl, rng) {
    const ok = ASTYLES.filter((m) => m.lvl <= lvl + 1 && m.lvl >= lvl - 9);
    const list = ok.length ? ok : [ASTYLES[0]];
    return list[Math.min(list.length - 1, Math.floor(Math.pow(rng(), 0.6) * list.length))];
  }
  function rollRarity(rng, luck = 0, min = 0) {
    let tot = 0;
    const ws = RARITY.map((r, i) => { const w = i < min ? 0 : r.w * (i > 0 ? 1 + luck * i : 1); tot += w; return w; });
    let x = rng() * tot;
    for (let i = 0; i < ws.length; i++) { x -= ws[i]; if (x <= 0) return i; }
    return 0;
  }
  function weightedPick(list, rng) { let tot = 0; for (const a of list) tot += a.w; let x = rng() * tot; for (const a of list) { x -= a.w; if (x <= 0) return a; } return list[list.length - 1]; }

  function weaponIconPal(mat, elem) {
    const pal = Object.assign({}, mat.pal);
    if (elem && elem !== 'none') pal.glow = ELEMENTS[elem].glow;
    return pal;
  }

  // Generate a weapon
  function genWeapon(lvl, opts = {}) {
    const rng = opts.rng || Math.random;
    const typeId = opts.type || U.pick(Object.keys(WTYPES).filter((t) => t !== 'ladle'));
    const T = WTYPES[typeId];
    const mat = opts.mat ? MATS.find((m) => m.id === opts.mat) : pickMat(lvl, rng);
    const rarity = opts.rarity !== undefined ? opts.rarity : rollRarity(rng, opts.luck || 0);
    const R = RARITY[rarity];
    const ilvl = Math.max(1, lvl + Math.floor(rng() * 3) - 1);
    const stats = {
      dmg: Math.round(T.dmg * mat.mult * R.mult * (1 + ilvl * 0.07) * 10) / 10,
      spd: T.spd, reach: T.reach, crit: T.crit, critDmg: 0,
    };
    if (T.range) stats.range = T.range;
    let elem = 'none';
    const names = [];
    const affixes = [];
    const nA = R.affixes;
    const pool = (arr) => arr.filter((a) => a.for === 'weapon' || a.for === 'any');
    let prefix = null, suffix = null;
    for (let i = 0; i < nA; i++) {
      if (i % 2 === 0 && !prefix) { prefix = weightedPick(pool(PREFIX), rng); affixes.push(prefix); }
      else if (!suffix) { suffix = weightedPick(pool(SUFFIX), rng); affixes.push(suffix); }
      else { const extra = weightedPick(pool(PREFIX).filter((p) => p !== prefix), rng); affixes.push(extra); }
    }
    for (const a of affixes) {
      if (a.elem) { elem = a.elem; stats.elemDmg = Math.round(stats.dmg * (0.25 + rng() * 0.2) * 10) / 10; }
      if (a.s) for (const k in a.s) stats[k] = (stats[k] || 0) + rollRange(a.s[k], rng, ilvl);
    }
    if (prefix) names.push(prefix.name);
    names.push(mat.name, T.name);
    if (suffix) names.push(suffix.name);
    const item = {
      uid: newUid(), kind: 'weapon', slot: 'weapon', type: typeId, cls: T.cls, mat: mat.id, name: names.join(' '),
      rarity, lvl: ilvl, elem, stats, count: 1, maxStack: 1, scale: T.scale,
      icon: { kind: 'weapon', type: T.icon || typeId, palette: weaponIconPal(mat, elem) },
      value: Math.round((10 + stats.dmg * 3) * (1 + rarity * 0.8)),
    };
    // rare legendary rolls get a special power
    if (rarity >= 4 && rng() < 0.5) { item.proc = U.pick(Object.keys(PROCS).filter((k) => k !== 'pierce' || RANGED[T.cls])); item.name = PROCS[item.proc].name + ' ' + item.name; }
    return item;
  }

  function makeUnique(id) {
    const u = UNIQUES[id];
    const T = WTYPES[u.type];
    const mat = MATS.find((m) => m.id === u.mat);
    const stats = { dmg: Math.round(T.dmg * mat.mult * RARITY[u.rarity].mult * (1 + u.lvl * 0.07) * 0.95 * 10) / 10, spd: T.spd, reach: T.reach, crit: T.crit };
    if (T.range) stats.range = T.range;
    addStats(stats, u.stats);
    if (u.elem !== 'none') stats.elemDmg = Math.round(stats.dmg * 0.4 * 10) / 10;
    return {
      uid: newUid(), id, kind: 'weapon', slot: 'weapon', type: u.type, cls: T.cls, mat: mat.id, name: u.name, unique: true,
      rarity: u.rarity, lvl: u.lvl, elem: u.elem, stats, count: 1, maxStack: 1, scale: T.scale, flavor: u.flavor, proc: u.proc,
      icon: { kind: 'weapon', type: u.icon || T.icon || u.type, palette: weaponIconPal(mat, u.elem) },
      value: Math.round((40 + stats.dmg * 4) * (1 + u.rarity)),
    };
  }

  function genArmor(lvl, opts = {}) {
    const rng = opts.rng || Math.random;
    const slot = opts.slot || U.pick(['head', 'chest', 'hands', 'legs', 'feet', 'chest', 'shield']);
    const style = opts.style ? ASTYLES.find((s) => s.id === opts.style) : pickStyle(lvl, rng);
    const rarity = opts.rarity !== undefined ? opts.rarity : rollRarity(rng, opts.luck || 0);
    const R = RARITY[rarity];
    const S = ASLOTS[slot];
    const ilvl = Math.max(1, lvl + Math.floor(rng() * 3) - 1);
    const stats = { armor: Math.round(S.armor * style.mult * R.mult * (1 + ilvl * 0.08)), hp: Math.round(S.hp * style.mult * (1 + ilvl * 0.05)) };
    if (S.block) stats.block = Math.min(0.6, S.block + style.mult * 0.04);
    const affixes = [];
    let prefix = null, suffix = null;
    const pool = (arr) => arr.filter((a) => a.for === 'armor' || a.for === 'any');
    for (let i = 0; i < R.affixes; i++) {
      if (i % 2 === 0 && !prefix) { prefix = weightedPick(pool(PREFIX), rng); affixes.push(prefix); }
      else if (!suffix) { suffix = weightedPick(pool(SUFFIX), rng); affixes.push(suffix); }
      else affixes.push(weightedPick(pool(PREFIX).filter((p) => p !== prefix), rng));
    }
    for (const a of affixes) if (a.s) for (const k in a.s) stats[k] = (stats[k] || 0) + rollRange(a.s[k], rng, ilvl);
    if (stats.armorPct) { stats.armor = Math.round(stats.armor * (1 + stats.armorPct)); delete stats.armorPct; }
    const names = [];
    if (prefix) names.push(prefix.name);
    names.push(style.name, S.names[style.id] || S.name);
    if (suffix) names.push(suffix.name);
    return {
      uid: newUid(), kind: 'armor', slot, style: style.id, name: names.join(' '), rarity, lvl: ilvl, stats, count: 1, maxStack: 1,
      icon: { kind: 'armor', slot, style: style.icon || style.id, palette: style.pal },
      look: { col: style.pal.main, trim: style.pal.trim, helm: style.helm, plate: !!style.plate },
      value: Math.round((8 + stats.armor * 4 + (stats.hp || 0)) * (1 + rarity * 0.8)),
    };
  }

  function genTrinket(lvl, opts = {}) {
    const rng = opts.rng || Math.random;
    const slot = opts.slot || (rng() < 0.6 ? 'ring' : 'amulet');
    const rarity = opts.rarity !== undefined ? opts.rarity : Math.max(1, rollRarity(rng, opts.luck || 0));
    const stats = {};
    const n = Math.max(1, RARITY[rarity].affixes) + (slot === 'amulet' ? 1 : 0);
    const used = new Set();
    const metals = [['#c4901a', 'Gold'], ['#c8d0e0', 'Silver'], ['#a86a3a', 'Copper'], ['#6ad8ff', 'Mithril']];
    const gems = [['#e8303a', 'Ruby'], ['#3a8aff', 'Sapphire'], ['#3ad06a', 'Emerald'], ['#c46aff', 'Amethyst'], ['#ffe066', 'Topaz']];
    const metal = metals[Math.floor(rng() * metals.length)], gem = gems[Math.floor(rng() * gems.length)];
    const options = ['str', 'agi', 'vit', 'spi', 'hp', 'crit', 'regen', 'gold', 'lifesteal', 'move'];
    for (let i = 0; i < n; i++) {
      let k; do { k = options[Math.floor(rng() * options.length)]; } while (used.has(k) && used.size < options.length);
      used.add(k);
      const base = { str: [1, 3], agi: [1, 3], vit: [1, 3], spi: [1, 3], hp: [6, 16], crit: [0.02, 0.05], regen: [0.3, 1], gold: [0.08, 0.2], lifesteal: [0.01, 0.03], move: [0.02, 0.05] }[k];
      stats[k] = rollRange(base, rng, lvl);
    }
    return {
      uid: newUid(), kind: 'trinket', slot, name: `${gem[1]} ${slot === 'ring' ? 'Ring' : 'Amulet'}`, rarity, lvl, stats, count: 1, maxStack: 1,
      icon: { kind: 'trinket', slot, palette: { metal: metal[0], gem: gem[0] } },
      value: Math.round(30 * (1 + rarity) * (1 + lvl * 0.1)),
    };
  }

  // random loot drop
  function rollLoot(lvl, luck = 0, rng = Math.random) {
    if (rng() < 0.012 * (1 + luck * 2)) { const u = rollUnique(lvl); if (u) return u; }
    const r = rng();
    if (r < 0.48) return genWeapon(lvl, { luck, rng });
    if (r < 0.88) return genArmor(lvl, { luck, rng });
    return genTrinket(lvl, { luck, rng });
  }

  function statLines(item) {
    const s = item.stats || {};
    const L = [];
    const pct = (v) => (v >= 0 ? '+' : '') + Math.round(v * 100) + '%';
    if (item.kind === 'weapon') {
      L.push(['Damage', s.dmg.toFixed(1)]);
      L.push(['Speed', (s.spd).toFixed(2)]);
      if (s.range) L.push(['Range', s.range.toFixed(0)]); else L.push(['Reach', s.reach.toFixed(1)]);
      L.push(['Crit', Math.round((s.crit || 0) * 100) + '%']);
      if (s.elemDmg) L.push([ELEMENTS[item.elem].name + ' dmg', '+' + s.elemDmg.toFixed(1), ELEMENTS[item.elem].glow]);
    }
    if (s.armor) L.push(['Armor', '+' + s.armor]);
    if (s.block) L.push(['Block', Math.round(s.block * 100) + '%']);
    if (s.hp) L.push(['Health', '+' + s.hp]);
    if (s.dmgPct) L.push(['Damage', pct(s.dmgPct)]);
    if (s.spdPct) L.push(['Atk Speed', pct(s.spdPct)]);
    if (item.kind !== 'weapon' && s.crit) L.push(['Crit', pct(s.crit)]);
    if (s.critDmg) L.push(['Crit Dmg', pct(s.critDmg)]);
    if (s.lifesteal) L.push(['Lifesteal', pct(s.lifesteal)]);
    if (s.knock) L.push(['Knockback', pct(s.knock)]);
    if (s.stun) L.push(['Stun', '+' + s.stun + 's']);
    if (s.str) L.push(['Strength', '+' + s.str]);
    if (s.agi) L.push(['Agility', '+' + s.agi]);
    if (s.vit) L.push(['Vitality', '+' + s.vit]);
    if (s.spi) L.push(['Spirit', '+' + s.spi]);
    if (s.move) L.push(['Move Speed', pct(s.move)]);
    if (s.regen) L.push(['Regen', '+' + s.regen.toFixed(1) + '/s']);
    if (s.gold) L.push(['Gold Find', pct(s.gold)]);
    if (s.thorns) L.push(['Thorns', '+' + s.thorns]);
    return L;
  }

  function sellValue(item) { return Math.max(1, Math.floor((item.value || 1) * 0.35)); }
  function buyValue(item) { return Math.max(1, Math.ceil((item.value || 1) * 1.15)); }

  // a starter kit
  function starter() {
    const sword = genWeapon(1, { type: 'sword', mat: 'iron', rarity: 0 });
    sword.name = 'Wanderer\'s Sword';
    const tunic = genArmor(1, { slot: 'chest', style: 'cloth', rarity: 0 });
    tunic.name = 'Traveler\'s Tunic';
    tunic.look.col = '#3a6ad0'; tunic.icon.palette = Object.assign({}, tunic.icon.palette, { main: '#3a6ad0', dark: '#1a3a8a', light: '#6a9aff' });
    const boots = genArmor(1, { slot: 'feet', style: 'leather', rarity: 0 });
    return { weapon: sword, chest: tunic, feet: boots };
  }

  return { RARITY, ELEMENTS, MOVES, RANGED, PROCS, WTYPES, MATS, ASTYLES, ASLOTS, STATIC, UNIQUES, DROP_UNIQUES, make, makeUnique, rollUnique, genWeapon, genArmor, genTrinket, rollLoot, statLines, sellValue, buyValue, starter, rollRarity };
})();
