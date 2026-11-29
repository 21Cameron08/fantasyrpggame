// ============================================================================
// quests.js — quest definitions (main story + side quests) and quest engine
// ============================================================================
'use strict';

const Quests = (() => {
  // objective types: talk (label only, advanced by dialogue), kill {target, count}, collect {item, count},
  // interact {target}, enter {map}, flag {flag}
  const DEFS = {
    // ------------------------------------------------------------ MAIN STORY
    mq1: {
      type: 'main', title: 'A Warm Welcome', giver: 'maren', level: 1, chapter: 'Act I — The Dimming Flame',
      desc: 'You have arrived in Emberwick, a quiet village at the edge of the Whisperwood. The village elder wishes to speak with you.',
      stages: [
        { text: 'Speak with Elder Maren by the Hearthflame', obj: [{ type: 'talk', target: 'maren', label: 'Talk to Elder Maren' }] },
        { text: 'Find Grizzlewort at the Goblin Tavern', obj: [{ type: 'talk', target: 'grizzlewort', label: 'Talk to Grizzlewort in the Goblin Tavern' }] },
      ],
      rewards: { xp: 60, gold: 25, items: ['potion_red', 'potion_red'] },
      tree: { col: 0, row: 0 },
    },
    mq2: {
      type: 'main', title: 'Lost in the Whisperwood', giver: 'grizzlewort', level: 2, prereq: ['mq1'], chapter: 'Act I — The Dimming Flame',
      desc: "Grizzlewort's nephew Pib went into the Whisperwood to pick glowcaps and never came back. Rotfang raiders have been seen in the woods.",
      stages: [
        { text: 'Search the Whisperwood for Pib', obj: [{ type: 'enter', target: 'whisperwood', label: 'Enter the Whisperwood (north gate)' }] },
        { text: 'Find the Rotfang camp and defeat the raiders', obj: [{ type: 'kill', target: 'camp', count: 5, label: 'Defeat raiders at the Rotfang camp' }] },
        { text: 'Free Pib from his cage', obj: [{ type: 'interact', target: 'pib_cage', label: 'Open the cage' }] },
        { text: 'Return to Grizzlewort with the news', obj: [{ type: 'talk', target: 'grizzlewort', label: 'Talk to Grizzlewort' }] },
      ],
      rewards: { xp: 180, gold: 60, items: ['ladle_of_grizzlewort'] },
      tree: { col: 0, row: 1 },
    },
    mq3: {
      type: 'main', title: 'The Stolen Ember', giver: 'maren', level: 4, prereq: ['mq2'], chapter: 'Act I — The Dimming Flame',
      desc: 'The Hearthflame is dying. Pib saw the Rotfangs carry a glowing shard into their Den, deep in the Whisperwood. Without it, the Hollowing will creep into Emberwick.',
      stages: [
        { text: 'Tell Elder Maren what Pib saw', obj: [{ type: 'talk', target: 'maren', label: 'Talk to Elder Maren' }] },
        { text: 'Find the Rotfang Den in the eastern Whisperwood', obj: [{ type: 'enter', target: 'rotfang_den', label: 'Enter the Rotfang Den' }] },
        { text: 'Defeat Chief Grubnak Rotfang', obj: [{ type: 'kill', target: 'grubnak', count: 1, label: 'Defeat Chief Grubnak' }] },
        { text: 'Recover the Ember Shard', obj: [{ type: 'collect', target: 'ember_shard', count: 1, label: 'Pick up the Ember Shard' }] },
        { text: 'Return the shard to the Hearthflame', obj: [{ type: 'interact', target: 'hearthflame', label: 'Rekindle the Hearthflame in Emberwick' }] },
      ],
      rewards: { xp: 600, gold: 250, items: ['emberbrand', 'potion_big_red', 'potion_big_red'] },
      tree: { col: 0, row: 2 },
    },
    mq4: {
      type: 'main', title: 'A Crown of Shadow', giver: 'maren', level: 6, prereq: ['mq3'], chapter: 'Act I — The Dimming Flame',
      desc: 'When the shard touched the flame, Elder Maren saw a vision: a crowned shadow beyond the Ashen Gate. The Rotfangs were paid by someone — or something.',
      stages: [
        { text: 'Speak with Elder Maren about the vision', obj: [{ type: 'talk', target: 'maren', label: 'Talk to Elder Maren' }] },
        { text: 'Travel east along the Ashen Road', obj: [{ type: 'enter', target: 'ashen', label: 'Reach the Ashen Road (east of Emberwick)' }] },
        { text: 'Confront what waits at the Ashen Gate', obj: [{ type: 'kill', target: 'herald', count: 1, label: 'Defeat the guardian of the Ashen Gate' }] },
        { text: 'Return to Elder Maren with the news', obj: [{ type: 'talk', target: 'maren', label: 'Talk to Elder Maren' }] },
      ],
      rewards: { xp: 900, gold: 400, items: ['hearthglaive', 'potion_big_red', 'potion_big_red'] },
      tree: { col: 0, row: 3 },
    },
    // future (locked teasers shown in the tree)
    mq5: {
      type: 'main', title: 'Beyond the Ashen Gate', giver: 'maren', prereq: ['mq4'], level: 8,
      desc: "With the Herald gone, the seal on the Ashen Gate is failing. Maren has entrusted you with a lantern lit from the Hearthflame. Beyond the gate lies Greyfall, the colorless land where the Hollowing began, and somewhere in it, the Hollow King's last knight.",
      stages: [
        { text: 'Open the Ashen Gate with the Hearthflame Lantern', obj: [{ type: 'interact', target: 'ashgate_open', label: 'Open the Ashen Gate' }] },
        { text: "Search Greyfall for Veyra's lost vanguard", obj: [{ type: 'talk', target: 'wren', label: 'Find a survivor' }] },
        { text: 'Relight the three Ember Beacons of Greyfall', obj: [{ type: 'interact', target: 'beacon', count: 3, label: 'Beacons relit' }] },
        { text: 'Enter Cinderhold Keep', obj: [{ type: 'enter', target: 'cinderhold', label: 'Enter Cinderhold Keep' }] },
        { text: 'Face the Grey Knight in the throne room', obj: [{ type: 'kill', target: 'greyknight', label: 'Defeat Sir Morrow' }] },
        { text: 'Tell Elder Maren the truth about the Hearthflame', obj: [{ type: 'talk', target: 'maren', label: 'Talk to Elder Maren' }] },
      ],
      rewards: { xp: 1000, gold: 300, items: ['@epic_weapon', 'potion_big_red'] },
      tree: { col: 0, row: 4 },
    },
    mq6: { type: 'main', title: 'Crystal Peaks', locked: true, prereq: ['mq5'], level: 12, desc: "Sir Morrow's last words named the Crystal Peaks, where the Hearthflame's twin still burns. The Hollow King is going there next. Coming soon.", stages: [], rewards: {}, tree: { col: 0, row: 5 } },
    mq7: { type: 'main', title: 'The Hollow King', locked: true, prereq: ['mq6'], level: 16, desc: 'Coming in Act III.', stages: [], rewards: {}, tree: { col: 0, row: 6 } },

    // ------------------------------------------------------------ SIDE QUESTS
    sq_slimes: {
      type: 'side', title: 'Slime Trouble', giver: 'hobb', level: 1,
      desc: 'Farmer Hobb says slimes from the Whisperwood keep slurping up his cabbages. Thin their numbers.',
      stages: [
        { text: 'Defeat slimes in the Whisperwood', obj: [{ type: 'kill', target: 'slime', count: 6, label: 'Slimes defeated' }] },
        { text: 'Return to Farmer Hobb', obj: [{ type: 'talk', target: 'hobb', label: 'Talk to Farmer Hobb' }] },
      ],
      rewards: { xp: 70, gold: 30, items: ['bread', 'bread', 'bread'] },
      tree: { col: 1, row: 0 },
    },
    sq_kingslime: {
      type: 'side', title: 'The Slime King', giver: 'hobb', level: 3, prereq: ['sq_slimes'],
      desc: 'All the slimes come from somewhere. Hobb swears he saw an enormous purple one in a glade to the west of the Whisperwood.',
      stages: [
        { text: 'Defeat the Slime King in the western glade', obj: [{ type: 'kill', target: 'slime_king', count: 1, label: 'Defeat the Slime King' }] },
        { text: 'Return to Farmer Hobb', obj: [{ type: 'talk', target: 'hobb', label: 'Talk to Farmer Hobb' }] },
      ],
      rewards: { xp: 220, gold: 80, items: ['@epic_weapon'] },
      tree: { col: 1, row: 1 },
    },
    sq_ore: {
      type: 'side', title: 'Ore for the Forge', giver: 'brenna', level: 1,
      desc: 'Brenna the blacksmith is out of iron. Ore veins glitter among the rocks of the Whisperwood — strike them with your weapon.',
      stages: [
        { text: 'Mine Iron Ore in the Whisperwood', obj: [{ type: 'collect', target: 'iron_ore', count: 5, label: 'Iron Ore' }] },
        { text: 'Bring the ore to Brenna', obj: [{ type: 'talk', target: 'brenna', label: 'Talk to Brenna' }] },
      ],
      rewards: { xp: 110, gold: 20, items: ['@rare_weapon'], take: { iron_ore: 5 } },
      tree: { col: 2, row: 0 },
    },
    sq_stew: {
      type: 'side', title: 'Glowcap Stew', giver: 'bogwort', level: 2, prereq: ['mq1'],
      desc: 'Bogwort the goblin cook needs glowcaps for his famous stew. They glow blue in the dark corners of the Whisperwood.',
      stages: [
        { text: 'Gather glowcaps', obj: [{ type: 'collect', target: 'glowcap', count: 6, label: 'Glowcaps' }] },
        { text: 'Bring them to Bogwort', obj: [{ type: 'talk', target: 'bogwort', label: 'Talk to Bogwort' }] },
      ],
      rewards: { xp: 90, gold: 15, items: ['stew', 'stew', 'stew'], take: { glowcap: 6 } },
      tree: { col: 3, row: 0 },
    },
    sq_ring: {
      type: 'side', title: 'The Lost Ring', giver: 'ada', level: 1,
      desc: "Widow Ada dropped her wedding ring while washing linens. The river carried it toward the Whisperwood pond.",
      stages: [
        { text: 'Search the Whisperwood pond for something shiny', obj: [{ type: 'interact', target: 'ring_spot', label: 'Search the pond shore' }] },
        { text: 'Return the ring to Ada', obj: [{ type: 'talk', target: 'ada', label: 'Talk to Widow Ada' }] },
      ],
      rewards: { xp: 80, gold: 0, items: ['pie', 'pie', '@rare_ring'], take: { ring_lost: 1 } },
      tree: { col: 4, row: 0 },
    },
    sq_cat: {
      type: 'side', title: "Where's Mittens?", giver: 'tilly', level: 1,
      desc: 'Little Tilly\'s cat Mittens chased a butterfly into the Whisperwood. She\'s very worried.',
      stages: [
        { text: 'Find Mittens in the Whisperwood ruins', obj: [{ type: 'interact', target: 'mittens', label: 'Find Mittens' }] },
        { text: 'Bring Mittens home to Tilly', obj: [{ type: 'talk', target: 'tilly', label: 'Talk to Tilly' }] },
      ],
      rewards: { xp: 70, gold: 5, items: ['@lucky_charm'], take: { cat: 1 } },
      tree: { col: 4, row: 2 },
    },
    sq_wolves: {
      type: 'side', title: 'The Howling', giver: 'rowan', level: 2,
      desc: 'Captain Rowan hears howling every night. A wolf pack prowls the Whisperwood.',
      stages: [
        { text: 'Hunt wolves in the Whisperwood', obj: [{ type: 'kill', target: 'wolf', count: 5, label: 'Wolves hunted' }] },
        { text: 'Report to Captain Rowan', obj: [{ type: 'talk', target: 'rowan', label: 'Talk to Captain Rowan' }] },
      ],
      rewards: { xp: 140, gold: 60, items: ['@armor'] },
      tree: { col: 2, row: 2 },
    },
    sq_totems: {
      type: 'side', title: 'Break the Totems', giver: 'gutz', level: 3, prereq: ['mq1'],
      desc: 'Big Gutz, the tavern\'s bouncer (and a former Rotfang!), says the clan plants war-totems that rile up the forest. Smash them.',
      stages: [
        { text: 'Destroy Rotfang war-totems', obj: [{ type: 'interact', target: 'totem', count: 3, label: 'Totems destroyed' }] },
        { text: 'Tell Big Gutz', obj: [{ type: 'talk', target: 'gutz', label: 'Talk to Big Gutz' }] },
      ],
      rewards: { xp: 130, gold: 40, items: ['@goblin_armor'] },
      tree: { col: 3, row: 2 },
    },
    sq_strings: {
      type: 'side', title: 'Strings Attached', giver: 'fizzwick', level: 2, prereq: ['mq1'],
      desc: 'Fizzwick the goblin bard was robbed by Rotfang archers on the forest road. They took his silver lute strings!',
      stages: [
        { text: 'Recover lute strings from Rotfang archers', obj: [{ type: 'collect', target: 'lute_string', count: 3, label: 'Lute strings' }] },
        { text: 'Return the strings to Fizzwick', obj: [{ type: 'talk', target: 'fizzwick', label: 'Talk to Fizzwick' }] },
      ],
      rewards: { xp: 110, gold: 45, items: ['grog', 'grog'], take: { lute_string: 3 } },
      tree: { col: 3, row: 4 },
    },
    sq_letter: {
      type: 'side', title: 'Words for the Chapel', giver: 'quill', level: 1,
      desc: 'Quill the merchant has a sealed letter for Sister Elowen at the chapel on the hill.',
      stages: [
        { text: 'Deliver the letter to Sister Elowen', obj: [{ type: 'talk', target: 'elowen', label: 'Talk to Sister Elowen' }] },
      ],
      rewards: { xp: 40, gold: 15, items: ['potion_green', 'potion_red'], take: { letter: 1 } },
      tree: { col: 4, row: 4 },
    },
    // ------------------------------------------------------------ MORE SIDE QUESTS
    sq_crypt: {
      type: 'side', title: 'The Restless Dead', giver: 'elowen', level: 3, prereq: ['mq1'],
      desc: "Sister Elowen hears scratching beneath the chapel floor at night. The old crypt, resting place of Emberwick's first defenders, has awoken.",
      stages: [
        { text: 'Enter the crypt beneath the chapel', obj: [{ type: 'enter', target: 'crypt', label: 'Enter the Chapel Crypt (chapel door)' }] },
        { text: 'Lay the restless dead back to rest', obj: [{ type: 'kill', target: 'undead', count: 8, label: 'Undead laid to rest' }] },
        { text: "Defeat the Restless Warden in the deepest hall", obj: [{ type: 'kill', target: 'warden', count: 1, label: 'Defeat the Restless Warden' }] },
        { text: 'Return to Sister Elowen', obj: [{ type: 'talk', target: 'elowen', label: 'Talk to Sister Elowen' }] },
      ],
      rewards: { xp: 320, gold: 90, items: ['dawnbreaker'] },
      tree: { col: 5, row: 0 },
    },
    sq_witch: {
      type: 'side', title: 'The Witch of the Wood', giver: 'nettle', level: 2,
      desc: 'Old Nettle lives alone by the Whisperwood pond. She needs ingredients for a brew, and she pays in magic.',
      stages: [
        { text: 'Gather ingredients for Nettle', obj: [{ type: 'collect', target: 'herb', count: 5, label: 'Silverleaf Herbs' }, { type: 'collect', target: 'glowcap', count: 3, label: 'Glowcaps' }] },
        { text: 'Bring them to Nettle', obj: [{ type: 'talk', target: 'nettle', label: 'Talk to Nettle (Whisperwood pond)' }] },
      ],
      rewards: { xp: 130, gold: 20, items: ['nettles_staff', 'potion_green'], take: { herb: 5, glowcap: 3 } },
      tree: { col: 5, row: 1 },
    },
    sq_masterwork: {
      type: 'side', title: "Brenna's Masterwork", giver: 'brenna', level: 4, prereq: ['sq_ore'],
      desc: 'Brenna wants to forge the finest weapon of her life, and she wants you to wield it. She needs silver and a flawless gem.',
      stages: [
        { text: 'Gather rare materials', obj: [{ type: 'collect', target: 'silver_ore', count: 3, label: 'Silver Ore' }, { type: 'collect', target: 'gem_any', count: 1, label: 'A flawless gem (crystals, chests)' }] },
        { text: 'Bring them to Brenna', obj: [{ type: 'talk', target: 'brenna', label: 'Talk to Brenna' }] },
      ],
      rewards: { xp: 260, gold: 0, items: [], take: { silver_ore: 3 } },
      tree: { col: 2, row: 1 },
    },
    sq_archery: {
      type: 'side', title: 'Archery Lessons', giver: 'rowan', level: 2, prereq: ['sq_wolves'],
      desc: 'Captain Rowan thinks every hero should know how to shoot. He lends you a training bow.',
      stages: [
        { text: 'Defeat foes with a bow or crossbow equipped', obj: [{ type: 'kill', target: 'bowkill', count: 6, label: 'Foes felled with a bow' }] },
        { text: 'Report to Captain Rowan', obj: [{ type: 'talk', target: 'rowan', label: 'Talk to Captain Rowan' }] },
      ],
      rewards: { xp: 150, gold: 40, items: ['rowans_longbow'] },
      tree: { col: 2, row: 3 },
    },
    sq_grimtooth: {
      type: 'side', title: 'Wanted: Grimtooth', giver: 'rowan', level: 4, prereq: ['sq_wolves'],
      desc: 'The pack you thinned had a leader: Grimtooth, a white alpha with eyes like embers. He hunts in the north of the Whisperwood. 150 gold bounty.',
      stages: [
        { text: 'Hunt down Grimtooth the Alpha', obj: [{ type: 'kill', target: 'grimtooth', count: 1, label: 'Defeat Grimtooth (north Whisperwood)' }] },
        { text: 'Claim the bounty from Captain Rowan', obj: [{ type: 'talk', target: 'rowan', label: 'Talk to Captain Rowan' }] },
      ],
      rewards: { xp: 240, gold: 150, items: ['grimtooth_fang'] },
      tree: { col: 2, row: 4 },
    },
    sq_skullcrusher: {
      type: 'side', title: 'Wanted: Skullcrusher Mog', giver: 'rowan', level: 5, prereq: ['sq_grimtooth'],
      desc: 'A Rotfang brute called Skullcrusher Mog ambushes travelers on the eastern trail. 250 gold bounty.',
      stages: [
        { text: 'Defeat Skullcrusher Mog in the eastern Whisperwood', obj: [{ type: 'kill', target: 'skullcrusher', count: 1, label: 'Defeat Skullcrusher Mog (east Whisperwood)' }] },
        { text: 'Claim the bounty from Captain Rowan', obj: [{ type: 'talk', target: 'rowan', label: 'Talk to Captain Rowan' }] },
      ],
      rewards: { xp: 320, gold: 250, items: ['skullcrusher'] },
      tree: { col: 2, row: 5 },
    },
    sq_jelly: {
      type: 'side', title: 'Slime Jelly Surprise', giver: 'bogwort', level: 2, prereq: ['sq_stew'],
      desc: 'Bogwort has an idea for a dessert. It involves slime. He insists it is a good idea.',
      stages: [
        { text: 'Collect slime gel', obj: [{ type: 'collect', target: 'slime_gel', count: 5, label: 'Slime Gel' }] },
        { text: 'Bring the gel to Bogwort', obj: [{ type: 'talk', target: 'bogwort', label: 'Talk to Bogwort' }] },
      ],
      rewards: { xp: 100, gold: 20, items: ['slime_jelly', 'slime_jelly', 'slime_jelly'], take: { slime_gel: 5 } },
      tree: { col: 3, row: 1 },
    },
    sq_gutz: {
      type: 'side', title: 'Old Clan Colors', giver: 'gutz', level: 5, prereq: ['sq_totems'],
      desc: "Before he left the Rotfangs, Big Gutz hid his family's old war-banner in the Den. He wants it back, to burn it or keep it. He hasn't decided.",
      stages: [
        { text: "Find Gutz's banner in the Rotfang Den", obj: [{ type: 'interact', target: 'gutz_banner', label: 'Find the old war-banner (Rotfang Den)' }] },
        { text: 'Bring it to Big Gutz', obj: [{ type: 'talk', target: 'gutz', label: 'Talk to Big Gutz' }] },
      ],
      rewards: { xp: 200, gold: 60, items: ['@goblin_set'], take: { gutz_banner: 1 } },
      tree: { col: 3, row: 3 },
    },
    sq_audience: {
      type: 'side', title: 'An Audience for Fizzwick', giver: 'fizzwick', level: 2, prereq: ['sq_strings'],
      desc: 'With his strings back, Fizzwick wants to play his new ballad to a full house. He needs you to spread the word.',
      stages: [
        { text: 'Invite villagers to the performance', obj: [{ type: 'interact', target: 'invite_villager1', label: 'Invite Mira' }, { type: 'interact', target: 'invite_villager2', label: 'Invite Old Fennick' }, { type: 'interact', target: 'invite_hobb', label: 'Invite Farmer Hobb' }] },
        { text: 'Tell Fizzwick the good news', obj: [{ type: 'talk', target: 'fizzwick', label: 'Talk to Fizzwick' }] },
      ],
      rewards: { xp: 120, gold: 30, items: ['@bard_amulet', 'grog'] },
      tree: { col: 3, row: 5 },
    },
    sq_mittens2: {
      type: 'side', title: 'Mittens Strikes Again', giver: 'tilly', level: 3, prereq: ['sq_cat'],
      desc: 'Mittens heard mice under the chapel and slipped into the crypt. Tilly is NOT allowed down there. You are.',
      stages: [
        { text: 'Find Mittens in the Chapel Crypt', obj: [{ type: 'interact', target: 'mittens2', label: 'Find Mittens (Chapel Crypt)' }] },
        { text: 'Bring Mittens home to Tilly', obj: [{ type: 'talk', target: 'tilly', label: 'Talk to Tilly' }] },
      ],
      rewards: { xp: 110, gold: 10, items: ['pie', '@lucky_ring'], take: { cat: 1 } },
      tree: { col: 4, row: 3 },
    },
    sq_pibmap: {
      type: 'side', title: "Pib's Treasure Map", giver: 'pib', level: 3, prereq: ['mq2'],
      desc: 'Pib swiped a crumpled map from the Rotfang camp. A big red X sits beside the old ruins in the Whisperwood.',
      stages: [
        { text: 'Dig at the X near the ruins', obj: [{ type: 'interact', target: 'pib_dig', label: 'Dig at the X (Whisperwood ruins)' }] },
        { text: 'Tell Pib what you found', obj: [{ type: 'talk', target: 'pib', label: 'Talk to Pib' }] },
      ],
      rewards: { xp: 140, gold: 40, items: ['gem_red'], take: { pib_map: 1 } },
      tree: { col: 4, row: 5 },
    },
    sq_recipe: {
      type: 'side', title: 'A Taste of Home', giver: 'ada', level: 2, prereq: ['sq_ring'],
      desc: "With her ring back on her finger, Widow Ada wants to bake Tomas's favorite: Hearth Pie. Her pantry is bare.",
      stages: [
        { text: 'Gather ingredients for the pie', obj: [{ type: 'collect', target: 'apple', count: 3, label: 'Red Apples (Quill or the tavern)' }, { type: 'collect', target: 'cheese', count: 1, label: 'Wheel of Cheese' }, { type: 'collect', target: 'herb', count: 2, label: 'Silverleaf Herbs' }] },
        { text: 'Bring them to Ada', obj: [{ type: 'talk', target: 'ada', label: 'Talk to Widow Ada' }] },
      ],
      rewards: { xp: 110, gold: 0, items: ['hearth_pie', 'hearth_pie', 'hearth_pie'], take: { apple: 3, cheese: 1, herb: 2 } },
      tree: { col: 4, row: 1 },
    },
    // ------------------------------------------------------------ ASHEN ROAD
    sq_spires: {
      type: 'side', title: 'Scorched Earth', giver: 'veyra', level: 5,
      desc: 'Hollow Spires have erupted across the Ashen Road. Captain Veyra says they spread the grey corruption like roots. Break them.',
      stages: [
        { text: 'Shatter Hollow Spires on the Ashen Road', obj: [{ type: 'interact', target: 'spire', count: 3, label: 'Hollow Spires shattered' }] },
        { text: 'Report to Captain Veyra', obj: [{ type: 'talk', target: 'veyra', label: 'Talk to Captain Veyra' }] },
      ],
      rewards: { xp: 300, gold: 120, items: ['@ranger_armor'] },
      tree: { col: 6, row: 0 },
    },
    sq_patrol: {
      type: 'side', title: 'The Lost Patrol', giver: 'veyra', level: 5,
      desc: 'Three Ashwatch scouts went north and never came back. Veyra wants their tags returned, so their families can be told.',
      stages: [
        { text: 'Search for the fallen scouts', obj: [{ type: 'interact', target: 'scout_tag', count: 3, label: "Scouts' tags recovered" }] },
        { text: 'Bring the tags to Captain Veyra', obj: [{ type: 'talk', target: 'veyra', label: 'Talk to Captain Veyra' }] },
      ],
      rewards: { xp: 280, gold: 100, items: ['ashwatch_bow'], take: { scout_tag: 3 } },
      tree: { col: 6, row: 1 },
    },
    sq_cores: {
      type: 'side', title: 'Heart of the Furnace', giver: 'sprocket', level: 5,
      desc: "Sprocket, a Mossbottom goblin tinkerer, is building 'the greatest crossbow ever made'. It needs fire. Specifically, Cinder Cores from ash creatures.",
      stages: [
        { text: 'Collect Cinder Cores from ash creatures', obj: [{ type: 'collect', target: 'cinder_core', count: 5, label: 'Cinder Cores' }] },
        { text: 'Bring them to Sprocket', obj: [{ type: 'talk', target: 'sprocket', label: 'Talk to Sprocket' }] },
      ],
      rewards: { xp: 260, gold: 60, items: ['boombow'], take: { cinder_core: 5 } },
      tree: { col: 6, row: 2 },
    },
    // ------------------------------------------------------------ COPPERGULCH
    sq_claim: {
      type: 'side', title: 'Claim Jumpers', giver: 'tamsin', level: 4,
      desc: "A gang of claim jumpers led by Snake-Eye Sal has been raiding the Coppergulch diggings and stole Foreman Hargan's mining claim. Marshal Tamsin wants them run out of the canyon.",
      stages: [
        { text: 'Drive the claim jumpers out of the canyon', obj: [{ type: 'kill', target: 'bandit', count: 5, label: 'Claim jumpers' }, { type: 'kill', target: 'snake_eye', count: 1, label: 'Defeat Snake-Eye Sal' }] },
        { text: "Return the stolen deed to Foreman Hargan", obj: [{ type: 'talk', target: 'hargan', label: 'Talk to Foreman Hargan' }] },
      ],
      rewards: { xp: 320, gold: 160, items: ['snakebite'], take: { claim_deed: 1 } },
      tree: { col: 7, row: 0 },
    },
    sq_goldfever: {
      type: 'side', title: 'Gold Fever', giver: 'hargan', level: 4,
      desc: 'With his claim back, Foreman Hargan needs gold ore to pay the miners. The richest veins glitter along the canyon walls, where the scorpions nest.',
      prereq: ['sq_claim'],
      stages: [
        { text: 'Mine gold ore from the canyon veins', obj: [{ type: 'collect', target: 'gold_ore', count: 5, label: 'Gold Ore' }] },
        { text: 'Bring the ore to Foreman Hargan', obj: [{ type: 'talk', target: 'hargan', label: 'Talk to Foreman Hargan' }] },
      ],
      rewards: { xp: 220, gold: 200, items: ['@miner_ring'], take: { gold_ore: 5 } },
      tree: { col: 7, row: 1 },
    },
    sq_glimmer: {
      type: 'side', title: 'A Glimmer of Magic', giver: 'zelda', level: 4,
      desc: "Madame Zelda, Coppergulch's goblin fortune-teller, can pour magic into a blade. Her crystal ball cracked, though, and she needs fresh Cave Crystals before she can work.",
      stages: [
        { text: 'Gather Cave Crystals', obj: [{ type: 'collect', target: 'crystal', count: 3, label: 'Cave Crystals (Rotfang Den)' }] },
        { text: 'Bring them to Madame Zelda', obj: [{ type: 'talk', target: 'zelda', label: 'Talk to Madame Zelda' }] },
      ],
      rewards: { xp: 180, gold: 0, items: ['potion_gold'], take: { crystal: 3 } },
      tree: { col: 7, row: 2 },
    },
    sq_saloon: {
      type: 'side', title: 'Hot Enough for Ya?', giver: 'brindle', level: 4,
      desc: "Ma Brindle's famous Fire Chili needs a kick, and she swears by the venom sacs of canyon scorpions. 'Cooked proper, it's perfectly safe. Mostly.'",
      stages: [
        { text: 'Collect Scorpion Stingers', obj: [{ type: 'collect', target: 'scorpion_tail', count: 4, label: 'Scorpion Stingers' }] },
        { text: 'Bring them to Ma Brindle', obj: [{ type: 'talk', target: 'brindle', label: 'Talk to Ma Brindle' }] },
      ],
      rewards: { xp: 160, gold: 40, items: ['chili', 'chili', 'chili', 'cactus_juice', 'cactus_juice'], take: { scorpion_tail: 4 } },
      tree: { col: 7, row: 3 },
    },
    // ------------------------------------------------------------ GREYFALL
    sq_kindle: {
      type: 'side', title: 'Kindle the Way', giver: 'wren', level: 8,
      desc: "Corporal Wren survived Greyfall by hopping between old ember braziers, the only warmth the Hollowing can't swallow. Relight them, and the road home stays open for every scout that comes after.",
      stages: [
        { text: 'Relight ember braziers across Greyfall', obj: [{ type: 'interact', target: 'brazier', count: 6, label: 'Braziers relit' }] },
        { text: 'Report to Corporal Wren', obj: [{ type: 'talk', target: 'wren', label: 'Talk to Corporal Wren' }] },
      ],
      rewards: { xp: 320, gold: 140, items: ['@ember_amulet'] },
      tree: { col: 9, row: 0 },
    },
    sq_names: {
      type: 'side', title: 'Names of the Hollow', giver: 'pell', level: 8,
      desc: "The ghost of Pell, Cinderhold's last archivist, still haunts the ruined library. The husks that shamble through Greyfall were his neighbours. Each one carries a locket with a name inside. Bring him the names, so they can be remembered.",
      stages: [
        { text: 'Recover Grey Lockets from Hollow Husks', obj: [{ type: 'collect', target: 'grey_locket', count: 5, label: 'Grey Lockets' }] },
        { text: 'Bring them to Archivist Pell', obj: [{ type: 'talk', target: 'pell', label: 'Talk to Archivist Pell' }] },
      ],
      rewards: { xp: 340, gold: 0, items: ['@pell_ring'], take: { grey_locket: 5 } },
      tree: { col: 9, row: 1 },
    },
    sq_moths: {
      type: 'side', title: 'Moth to a Flame', giver: 'sprocket', level: 8, cond: () => Game.flag('gate_open'),
      desc: "Sprocket has heard about the Lanternmoths beyond the gate and is convinced their glittering dust can make the Hearthflame Lantern burn longer. Possibly without exploding.",
      stages: [
        { text: 'Collect Moth Dust from Lanternmoths', obj: [{ type: 'collect', target: 'moth_dust', count: 4, label: 'Moth Dust' }] },
        { text: 'Bring it to Sprocket at the Ashwatch outpost', obj: [{ type: 'talk', target: 'sprocket', label: 'Talk to Sprocket' }] },
      ],
      rewards: { xp: 280, gold: 60, items: [], take: { moth_dust: 4 } },
      tree: { col: 9, row: 2 },
    },
    // ------------------------------------------------------------ GOBLIN COLISEUM
    sq_bronze: {
      type: 'side', title: 'Fresh Blood', giver: 'gizmo', level: 3,
      desc: 'Beneath Coppergulch lies the Goblin Coliseum, where fighters battle for gold, glory and the roar of the crowd. Gizmo Goldtooth, the ringmaster, thinks you have potential. Prove it in the Bronze Cup.',
      stages: [
        { text: 'Win the Bronze Cup in the Goblin Coliseum', obj: [{ type: 'flag', target: 'arena_bronze', label: 'Win the Bronze Cup' }] },
        { text: 'Collect your laurels from Gizmo', obj: [{ type: 'talk', target: 'gizmo', label: 'Talk to Gizmo Goldtooth' }] },
      ],
      rewards: { xp: 150, gold: 0, items: ['@gladiator_piece'] },
      tree: { col: 8, row: 0 },
    },
    sq_silver: {
      type: 'side', title: 'Rising Star', giver: 'gizmo', level: 5, prereq: ['sq_bronze'],
      desc: "The crowd is starting to chant your name. Gizmo has booked you into the Silver Cup, where Sabine the Swift has never lost a bout.",
      stages: [
        { text: 'Win the Silver Cup', obj: [{ type: 'flag', target: 'arena_silver', label: 'Win the Silver Cup' }] },
        { text: 'Report to Gizmo', obj: [{ type: 'talk', target: 'gizmo', label: 'Talk to Gizmo Goldtooth' }] },
      ],
      rewards: { xp: 260, gold: 0, items: ['@gladiator_piece', '@gladiator_piece'] },
      tree: { col: 8, row: 1 },
    },
    sq_gold: {
      type: 'side', title: 'Crowd Favorite', giver: 'gizmo', level: 7, prereq: ['sq_silver'],
      desc: 'The Gold Cup is the big leagues: golems, knights and Ironjaw, the goblin who has never taken a step backwards in his life.',
      stages: [
        { text: 'Win the Gold Cup', obj: [{ type: 'flag', target: 'arena_gold', label: 'Win the Gold Cup' }] },
        { text: 'Report to Gizmo', obj: [{ type: 'talk', target: 'gizmo', label: 'Talk to Gizmo Goldtooth' }] },
      ],
      rewards: { xp: 380, gold: 0, items: ['@gladiator_set'] },
      tree: { col: 8, row: 2 },
    },
    sq_grand: {
      type: 'side', title: 'The Undefeated', giver: 'gizmo', level: 9, prereq: ['sq_gold'],
      desc: 'Three hundred bouts. Three hundred wins. Gorgrath the Undefeated has held the Grand Champion title for eleven years. Tonight, someone takes it from him.',
      stages: [
        { text: 'Win the Grand Melee and defeat Gorgrath', obj: [{ type: 'flag', target: 'arena_grand', label: 'Defeat Gorgrath the Undefeated' }] },
        { text: 'Claim your title from Gizmo', obj: [{ type: 'talk', target: 'gizmo', label: 'Talk to Gizmo Goldtooth' }] },
      ],
      rewards: { xp: 700, gold: 0, items: ['champions_glory'] },
      tree: { col: 8, row: 3 },
    },
  };
  for (const id in DEFS) DEFS[id].id = id;

  const pd = () => Game.pd;
  function st(id) { return pd().quests[id]; }
  function status(id) {
    const d = DEFS[id];
    const s = st(id);
    if (s) return s.state;
    if (d.locked) return 'locked';
    if (d.prereq && !d.prereq.every((p) => st(p) && st(p).state === 'done')) return 'locked';
    if (d.cond && !d.cond()) return 'locked';
    return 'available';
  }
  const isActive = (id) => status(id) === 'active';
  const isDone = (id) => status(id) === 'done';
  const at = (id, stage) => isActive(id) && st(id).stage === stage;
  const stage = (id) => (st(id) ? st(id).stage : -1);

  function start(id) {
    if (status(id) !== 'available') return;
    const d = DEFS[id];
    pd().quests[id] = { state: 'active', stage: 0, prog: d.stages[0].obj.map(() => 0), t: Date.now() };
    pd().tracked = id;
    GameAudio.play('questStart');
    UI.banner(d.type === 'main' ? 'Main Quest' : 'New Quest', d.title, d.type === 'main' ? '#ffd34a' : '#8ad0ff');
    refreshCollect(id);
    checkStage(id);
    UI.refresh();
    Game.save();
  }
  function advance(id) {
    const s = st(id); if (!s || s.state !== 'active') return;
    const d = DEFS[id];
    s.stage++;
    if (s.stage >= d.stages.length) { complete(id); return; }
    s.prog = d.stages[s.stage].obj.map(() => 0);
    GameAudio.play('questUpdate');
    Game.toast('Quest updated: ' + d.stages[s.stage].text, '#8ad0ff');
    refreshCollect(id);
    checkStage(id);
    UI.refresh();
    Game.save();
  }
  function complete(id) {
    const s = st(id); const d = DEFS[id];
    s.state = 'done'; s.done = Date.now();
    const R = d.rewards || {};
    if (R.take) for (const k in R.take) Game.removeItemById(k, R.take[k]);
    GameAudio.play('questComplete');
    UI.banner('Quest Complete', d.title, '#5ee86a');
    FX.flash('#ffe066', 0.25);
    const P = Game.player;
    for (let k = 0; k < 24; k++) FX.star(P.x + U.rand(-1, 1), P.y + U.rand(-1, 1), U.rand(4, 40), U.pick(['#ffe066', '#ffffff', '#5ee86a']), U.rand(0.5, 1), 3);
    setTimeout(() => {
      if (R.gold) Game.addGold(R.gold, true);
      for (const it of R.items || []) { const r = rewardItem(it); for (const x of Array.isArray(r) ? r : [r]) Game.giveItem(x, true); }
      if (R.xp) Game.addXP(R.xp);
    }, 300);
    if (pd().tracked === id) pd().tracked = nextTracked();
    UI.refresh();
    Game.save();
  }
  function rewardItem(spec) {
    const L = pd().level;
    if (spec === '@epic_weapon') return Items.genWeapon(L + 1, { rarity: 3 });
    if (spec === '@rare_weapon') { const fav = Game.weapon() ? Game.weapon().type : 'sword'; return Items.genWeapon(L + 1, { rarity: 2, type: fav === 'ladle' ? 'longsword' : fav, mat: 'steel' }); }
    if (spec === '@rare_ring') { const r = Items.genTrinket(L, { slot: 'ring', rarity: 2 }); r.name = "Ada's Silver Ring"; return r; }
    if (spec === '@lucky_charm') { const r = Items.genTrinket(L, { slot: 'amulet', rarity: 1 }); r.name = "Tilly's Lucky Charm"; r.stats.gold = (r.stats.gold || 0) + 0.15; return r; }
    if (spec === '@armor') return Items.genArmor(L + 1, { rarity: 2 });
    if (spec === '@goblin_armor') return Items.genArmor(L + 1, { rarity: 2, style: 'goblin', slot: U.pick(['head', 'chest', 'hands']) });
    if (spec === '@ranger_armor') return ['chest', 'legs'].map((sl) => { const a = Items.genArmor(L + 1, { rarity: 3, style: 'ranger', slot: sl }); a.name = 'Ashwatch ' + (sl === 'chest' ? 'Coat' : 'Leggings'); return a; });
    if (spec === '@goblin_set') return ['head', 'chest'].map((sl) => { const a = Items.genArmor(L + 1, { rarity: 3, style: 'goblin', slot: sl }); a.name = "Gutz's Clan " + (sl === 'head' ? 'Goggles' : 'Vest'); return a; });
    if (spec === '@bard_amulet') { const r = Items.genTrinket(L, { slot: 'amulet', rarity: 3 }); r.name = "Fizzwick's Lucky Pick"; r.stats.spi = (r.stats.spi || 0) + 3; r.stats.regen = (r.stats.regen || 0) + 0.8; return r; }
    if (spec === '@ember_amulet') { const r = Items.genTrinket(L + 1, { slot: 'amulet', rarity: 3 }); r.name = 'Ember of Cinderhold'; r.stats.regen = (r.stats.regen || 0) + 1.5; r.stats.vit = (r.stats.vit || 0) + 2; return r; }
    if (spec === '@pell_ring') { const r = Items.genTrinket(L + 1, { slot: 'ring', rarity: 3 }); r.name = "Pell's Remembrance"; r.stats.spi = (r.stats.spi || 0) + 3; r.stats.crit = (r.stats.crit || 0) + 0.05; return r; }
    if (spec === '@miner_ring') { const r = Items.genTrinket(L, { slot: 'ring', rarity: 3 }); r.name = "Hargan's Lucky Nugget"; r.stats.gold = (r.stats.gold || 0) + 0.2; return r; }
    if (spec === '@gladiator_piece') { const a = Items.genArmor(L + 1, { rarity: 2, style: 'gladiator', slot: U.pick(['head', 'hands', 'legs', 'feet', 'shield']) }); return a; }
    if (spec === '@gladiator_set') return ['head', 'chest', 'legs'].map((sl) => { const a = Items.genArmor(L + 1, { rarity: 3, style: 'gladiator', slot: sl }); a.name = "Champion's " + a.name.split(' ').slice(-1)[0]; return a; });
    if (spec === '@lucky_ring') { const r = Items.genTrinket(L, { slot: 'ring', rarity: 2 }); r.name = "Mittens' Bell"; r.stats.move = (r.stats.move || 0) + 0.04; r.stats.gold = (r.stats.gold || 0) + 0.1; return r; }
    return Items.make(spec);
  }
  function nextTracked() {
    const act = Object.keys(pd().quests).filter((k) => pd().quests[k].state === 'active');
    const main = act.find((k) => DEFS[k].type === 'main');
    return main || act[0] || null;
  }

  // ---------------------------------------------------------------- events
  function emit(type, data) {
    for (const id in pd().quests) {
      const s = pd().quests[id];
      if (s.state !== 'active') continue;
      const d = DEFS[id];
      const stg = d.stages[s.stage];
      if (!stg) continue;
      let changed = false;
      stg.obj.forEach((o, k) => {
        const need = o.count || 1;
        if (s.prog[k] >= need) return;
        if (o.type === 'kill' && type === 'kill') {
          if (o.target === data.type || (o.target === 'camp' && data.camp) || (o.target === 'slime' && data.type.startsWith('slime') && data.type !== 'slime_king') || (o.target === 'wolf' && data.type.startsWith('wolf')) || (o.target === 'undead' && data.undead) || (o.target === 'bowkill' && data.bow) || (o.target === 'bandit' && data.type.startsWith('bandit'))) { s.prog[k]++; changed = true; }
        } else if (o.type === 'interact' && type === 'interact' && o.target === data) { s.prog[k]++; changed = true; }
        else if (o.type === 'enter' && type === 'enter' && o.target === data) { s.prog[k] = 1; changed = true; }
        else if (o.type === 'flag' && type === 'flag' && o.target === data) { s.prog[k] = 1; changed = true; }
      });
      if (type === 'item') { if (refreshCollect(id)) changed = true; }
      if (changed) {
        const o = stg.obj.find((ob, k) => s.prog[k] > 0);
        stg.obj.forEach((ob, k) => { if (ob.count > 1 && s.prog[k] <= ob.count && ob.type !== 'collect') Game.toast(`${ob.label}: ${Math.min(s.prog[k], ob.count)}/${ob.count}`, '#c8d8ff'); });
        checkStage(id);
        UI.refresh();
      }
    }
  }
  function refreshCollect(id) {
    const s = st(id); if (!s || s.state !== 'active') return false;
    const stg = DEFS[id].stages[s.stage];
    let changed = false;
    stg.obj.forEach((o, k) => {
      if (o.type === 'flag' && Game.flag(o.target) && !s.prog[k]) { s.prog[k] = 1; changed = true; return; }
      if (o.type !== 'collect') return;
      const c = Math.min(o.count, Game.countItem(o.target));
      if (c !== s.prog[k]) { if (c > s.prog[k]) Game.toast(`${o.label}: ${c}/${o.count}`, '#c8d8ff'); s.prog[k] = c; changed = true; }
    });
    return changed;
  }
  function checkStage(id) {
    const s = st(id); if (!s || s.state !== 'active') return;
    const stg = DEFS[id].stages[s.stage];
    const done = stg.obj.every((o, k) => o.type !== 'talk' && s.prog[k] >= (o.count || 1));
    if (done) setTimeout(() => { if (st(id).stage === DEFS[id].stages.indexOf(stg)) advance(id); }, 400);
  }

  // NPC marker: '!' = has quest to give, '?' = waiting on you
  function markerFor(npc) {
    let m = null;
    for (const id in DEFS) {
      const d = DEFS[id];
      const s = status(id);
      if (s === 'active') {
        const stg = d.stages[st(id).stage];
        if (stg && stg.obj.some((o) => o.type === 'talk' && o.target === npc)) return '?';
      }
      if (s === 'available' && d.giver === npc && !d.locked && pd().level >= (d.level || 1) - 1) m = '!';
    }
    return m;
  }

  function objDone(id, target) {
    const s = st(id); if (!s || s.state !== 'active') return false;
    const stg = DEFS[id].stages[s.stage];
    const k = stg.obj.findIndex((o) => o.target === target);
    return k >= 0 && s.prog[k] >= (stg.obj[k].count || 1);
  }
  function objectives(id) {
    const s = st(id); if (!s || s.state !== 'active') return [];
    const stg = DEFS[id].stages[s.stage];
    return stg.obj.map((o, k) => ({ label: o.label, prog: s.prog[k], count: o.count || 1, type: o.type, target: o.target, done: s.prog[k] >= (o.count || 1) }));
  }

  return { DEFS, status, isActive, isDone, at, stage, start, advance, complete, emit, markerFor, objectives, objDone, refreshCollect };
})();
