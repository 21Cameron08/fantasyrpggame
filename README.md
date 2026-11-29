# Embers of Aethermoor — Act I: The Dimming Flame

An isometric pixel-art fantasy action RPG that runs in the browser on desktop and on phones held in landscape.

Every piece of art, music and sound is generated in code: there are no image or audio files. The game is plain HTML5 canvas and JavaScript, with no build step and no dependencies.

## Play

- **On a computer:** open `index.html` in a browser. Double-clicking the file works.
- **On a phone:** the game has to be hosted somewhere. The easiest way is **GitHub Pages**: in the repository, go to Settings → Pages → Deploy from branch, and pick the branch and folder `/`. Open the link on your phone and turn the phone sideways. "Add to Home Screen" gives a full-screen app-like experience.
- **Local server (optional):** run `python3 -m http.server` in this folder, then open `http://localhost:8000`.

Progress auto-saves to your browser's local storage. You can also save from the ☰ menu.

## Controls

| Action | Keyboard & mouse | Touch (landscape) | Gamepad |
|---|---|---|---|
| Move | WASD / arrows | Drag on the left half | Left stick |
| Attack (tap for a combo, hold to charge a spin) | J / left click (the mouse aims) | ⚔ | A |
| Dash (invulnerable; attack mid-dash to lunge) | Space / right click | » | B |
| Talk / interact | E | The contextual button | X |
| Quick heal | 1 / H | ❤ | Y |
| Skills | Q, R, F | 🌀 ⚡ 🔥 | LB, RB, RT |
| Inventory · Quests · Hero · Map | I · L · C · M | Top buttons | Select |
| Menu | Esc | ☰ | Start |

## What's in Act I

- **Emberwick**, a village floating on an island in the clouds. It has the Hearthflame shrine, a blacksmith, a chapel on a hill, a river and bridge, farms, a market, and **The Goblin Tavern**. The tavern is run by the friendly Mossbottom goblins: Mama Grizzlewort, Bogwort the chef, Snik the waiter, Fizzwick the bard and Big Gutz the bouncer.
- **The Whisperwood**, a large forest with glowing mushrooms, ancient ruins, a pond, a rocky ridge, the Rotfang raider camp, ore veins, treasure chests and war-totems.
- **The Rotfang Den**, a crystal-lit cave that ends in a boss fight against **Chief Grubnak Rotfang**.
- **The Chapel Crypt**, an undead dungeon beneath the chapel: skeletons, wisps, blue soul-fire, and the **Restless Warden** mini-boss.
- **Nettle the witch** lives in a hut by the Whisperwood pond and sells staves and wands.
- **The Ashen Road**, a scorched volcanic badland east of Emberwick: lava rivers, falling ash, corrupted Hollow Spires, the Ashwatch scout outpost, and the sealed **Ashen Gate**, guarded by **the Ashen Herald**.
  - New enemies: Ash Imps, shield-blocking Hollowed Knights (hit them from behind or with heavy attacks), Cinder Golems, charging Scorch Beetles, burrowing Lava Worms and teleporting Ash Wraiths.
- **Main story:** 4 chapters, ending at the Ashen Gate. Future chapters appear locked in the quest tree.
- **25 side quests**, including bounty hunts (Grimtooth the Alpha, Skullcrusher Mog), Brenna's Masterwork (choose your own legendary), archery lessons, a treasure map, a haunted crypt, and a goblin dessert made of slime.
- **Quest waypoint:** a gold arrow points to your current objective, even across maps.
- **Combat:**
  - 7 weapon move-sets (blade, quick, heavy, thrust, polearm, blunt and iai), each with a 3-hit combo and its own finisher.
  - Slash trails, ground slams with shockwaves, charged spins and dash attacks.
  - Brief hit-freeze on impact, critical hits, knockback, status effects and elemental weapons.
- **Skills:** Whirlwind, Blade Rush and Hearthflame Burst, unlocked as you level up.
- **Loot:**
  - Weapons are generated from 37 types × 10 materials × 5 rarities, with prefixes, suffixes and elements (fire, frost, storm, venom, void, holy).
  - Ranged and magic: shortbows, longbows, crossbows, staves and wands. Hold attack for a piercing power shot or a magic nova.
  - 25+ hand-made legendaries with special powers: freezing hits, chain lightning, falling stars, exploding kills and more.
  - Armor comes in 6 slots × 10 styles. Equipped armor changes how your character looks.
  - There are also rings and amulets, plus hand-made legendaries.
- **Character growth:** levels, 4 attributes, an inventory with stat comparison, shops, consumables and buffs.
- **Atmosphere:**
  - A day/night cycle with dynamic lighting, lit windows, lamps, fireflies and stars.
  - Weather details: god rays, fog, falling leaves and cherry petals, chimney smoke, embers and cloud shadows.
  - Wildlife: birds that flee when you approach, chickens, cats, butterflies and jumping fish.
  - Generative music for each area, ambient sound, and a combat music layer.

## Project layout

```
index.html          page + HUD/touch/menu markup
css/style.css       pixel UI styling (responsive, phone-landscape aware)
js/util.js          math, RNG, noise, color helpers, iso projection
js/pixel.js         crisp pixel rasterizer + bitmap font
js/terrain.js       tile types + per-pixel terrain shading, water, grass
js/props.js         procedural props + building generator
js/sprites.js       characters, goblins, monsters, critters
js/icons.js         item/weapon/armor icons (also used for in-hand weapons)
js/portraits.js     dialogue portraits
js/fx.js            particles, sword trails, lighting, screen effects
js/items.js         weapon/armor generator, move-sets, loot
js/world.js         map class, collision, depth sorting, sky
js/entities.js      player, enemies + AI + boss, NPCs, pickups, combat
js/quests.js        quest definitions + quest engine
js/npcs.js          NPCs, dialogue scripts, shops
js/maps.js          Emberwick, Goblin Tavern, Whisperwood, Rotfang Den
js/input.js         keyboard, mouse, gamepad, touch joystick
js/ui.js            HUD, dialogue, inventory, quest tree, map, shop, title
js/audio.js         procedural music + sound effects (Web Audio)
js/main.js          game state, progression, save/load, loop, rendering
```

### Adding content

- **A quest:** add an entry to `Quests.DEFS` in `js/quests.js`, then give the quest-giver's `talk()` in `js/npcs.js` a branch that calls `Quests.start` / `Quests.advance`.
- **An NPC:** add them to `NPCS.N`, then place them in a map's `populate()` with `add.npc(id, x, y)`.
- **A map:** add an entry to `MAPS` with a `build(m)` function (terrain and props) and a `populate(m, add)` function (NPCs, enemy spawners, interactables). Connect it with `m.exit(...)`.
- **An enemy:** add it to `ENEMIES` in `js/entities.js`, then spawn it with `add.spawner({ type, x, y, r, count, lvl })`.
