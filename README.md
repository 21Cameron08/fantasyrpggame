# Embers of Aethermoor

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

## What's in the game

- **Emberwick**, a village floating on an island in the clouds. It has the Hearthflame shrine, a blacksmith, a chapel on a hill, a river and bridge, farms, a market, and **The Goblin Tavern**. The tavern is run by the friendly Mossbottom goblins: Mama Grizzlewort, Bogwort the chef, Snik the waiter, Fizzwick the bard and Big Gutz the bouncer.
- **The Whisperwood**, a large forest with glowing mushrooms, ancient ruins, a pond, a rocky ridge, the Rotfang raider camp, ore veins, treasure chests and war-totems.
- **The Rotfang Den**, a crystal-lit cave that ends in a boss fight against **Chief Grubnak Rotfang**.
- **The Chapel Crypt**, an undead dungeon beneath the chapel: skeletons, wisps, blue soul-fire, and the **Restless Warden** mini-boss.
- **Nettle the witch** lives in a hut by the Whisperwood pond and sells staves and wands.
- **The Ashen Road**, a scorched volcanic badland east of Emberwick: lava rivers, falling ash, corrupted Hollow Spires, the Ashwatch scout outpost, and the sealed **Ashen Gate**, guarded by **the Ashen Herald**.
  - New enemies: Ash Imps, shield-blocking Hollowed Knights (hit them from behind or with heavy attacks), Cinder Golems, charging Scorch Beetles, burrowing Lava Worms and teleporting Ash Wraiths.
- **Coppergulch**, a gold-mining town in the red canyons, down Emberwick's west road. Adobe shops, a saloon, a water tower, mine carts, cactus flats, Boot Hill and a claim jumpers' camp.
  - Shops: Copperbeard's Arms (weapons), Brannoc Armory (armor, including the new Gladiator style), the Dusty Boot Saloon (chili, cactus juice, sarsaparilla), Madame Zelda's Curios (trinkets, potions, and weapon enchanting), and Kesh's Caravan (rare gear).
  - People: Marshal Tamsin, Foreman Hargan, Ma Brindle, Madame Zelda the goblin fortune-teller, Kesh the trader, and the miners and fans of the town.
  - New enemies: Canyon Scorpions (poisonous), Gulch Buzzards, Claim Jumpers and their crossbow sharpshooters, and the bandit boss **Snake-Eye Sal**.
- **The Goblin Coliseum**, an underground combat tournament beneath Coppergulch.
  - Four cups: Bronze, Silver, Gold and the Grand Melee. Each is several rounds of waves rising out of trapdoors, ending in a champion fight.
  - Champions: Brugg the Boulder, Sabine the Swift (a lunging fencer), Ironjaw (blocks everything you swing at his front), and **Gorgrath the Undefeated**.
  - Over 100 spectators cheer, jump, shout and do the wave. Dodging at the last second and long combos raise the **Crowd** meter, which pays out bonus Arena Tokens.
  - Prizes: gold, loot, Arena Tokens and trophies. Brix trades tokens for gladiator gear, elixirs and the champions' own legendary weapons. Snaggle takes bets on your next cup.
  - Losing a fight costs no gold: the healers drag you out to the lobby.
- **Greyfall**, beyond the Ashen Gate: the drained, colorless land where the Hollowing began, and the ruins of the old city of Cinderhold.
  - The world is grey. Color only comes back near firelight: your lantern, ember braziers, campfires and the great Ember Beacons.
  - **The Hollowing:** away from light, a meter fills and then slowly drains your health. Ember braziers warm you and act as checkpoints when you fall.
  - Three **Ember Beacons** draw an ambush when you kindle them; light all three to break the seal on **Cinderhold Keep**.
  - New enemies: Hollow Husks, Hollow Hounds, Shade Archers and Lanternmoths (they douse your lantern).
  - Boss: **Sir Morrow, the Grey Knight**, who puts out the throne room's braziers. Relight them mid-fight to stay warm.
  - The Coliseum champions you've beaten turn up at the vanguard camp, and Gorgrath's roar gives you a daily buff.
- **Main story:**
  - Act I (4 chapters) ends at the Ashen Gate.
  - Act II, Chapter 5, "Beyond the Ashen Gate": open the gate with the Hearthflame Lantern, find Corporal Wren, relight the beacons, and learn the truth about where the Hearthflame came from.
  - Later chapters appear locked in the quest tree.
- **36 side quests**, including bounty hunts (Grimtooth the Alpha, Skullcrusher Mog), Brenna's Masterwork (choose your own legendary), archery lessons, a treasure map, a haunted crypt, a goblin dessert made of slime, a gold rush, a run through every Coliseum cup, and the lost names of Cinderhold.
- **Quest waypoint:** a gold arrow points to your current objective, even across maps.
- **Combat:**
  - 7 weapon move-sets (blade, quick, heavy, thrust, polearm, blunt and iai), each with a 3-hit combo and its own finisher.
  - Slash trails, ground slams with shockwaves, charged spins and dash attacks.
  - Brief hit-freeze on impact, critical hits, knockback, status effects and elemental weapons.
- **Skills:** Whirlwind, Blade Rush and Hearthflame Burst, unlocked as you level up.
- **Loot:**
  - Weapons are generated from 37 types × 10 materials × 5 rarities, with prefixes, suffixes and elements (fire, frost, storm, venom, void, holy).
  - Ranged and magic: shortbows, longbows, crossbows, staves and wands. Hold attack for a piercing power shot or a magic nova.
  - 30+ hand-made legendaries with special powers: freezing hits, chain lightning, falling stars, exploding kills and more.
  - Armor comes in 6 slots × 11 styles. Equipped armor changes how your character looks.
  - Madame Zelda can empower a weapon up to three times (+10% damage each) for gold and a gem.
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
js/arena.js         Goblin Coliseum: cups, rounds, champions, crowd, prizes
js/hollow.js        Greyfall: Hollowing meter, lantern, color drain, beacons, checkpoints
js/quests.js        quest definitions + quest engine
js/npcs.js          NPCs, dialogue scripts, shops
js/maps.js          every map: Emberwick, Goblin Tavern, Whisperwood, Rotfang Den,
                    Ashen Road, Chapel Crypt, Coppergulch, Goblin Coliseum,
                    Greyfall, Cinderhold Keep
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
- **A Coliseum cup:** add an entry to `CUPS` in `js/arena.js`. Each round is a list of waves, and each wave is a list of `[enemyType, count]` pairs.
