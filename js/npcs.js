// ============================================================================
// npcs.js — the people (and goblins) of Emberwick: looks, portraits, dialogue
// ============================================================================
'use strict';

const NPCS = (() => {
  const Q = () => Quests;
  // DSL
  const say = (t, s) => ({ t, s });
  const me = (t) => ({ t, s: 'you' });
  const ask = (t, choices, s) => ({ t, s, choices });
  const opt = (t, n, act) => ({ t, n, act });
  const act = (fn) => ({ act: fn });
  const shop = (id) => act(() => UI.openShop(id));

  const N = {
    maren: {
      name: 'Elder Maren', title: 'Village Elder', voice: 0.8,
      look: { skin: '#e8b890', hair: '#c8c8d8', hairStyle: 'bun', top: '#6a3ab0', topTrim: '#ffd34a', legs: '#4a2a6a', boots: '#2a1a3a', cape: '#3a1a6a' },
      portrait: { species: 'human', skin: '#e8b890', hair: { style: 'bun', color: '#d0d0e0' }, eyes: '#4a6aa0', clothes: '#6a3ab0', clothesTrim: '#ffd34a', expression: 'neutral', age: 'old', accessory: 'earring', bg: '#3a2a5a' },
      barks: ['The flame feels… thinner today.', 'Mind the goblins\' stew. It bites back.', 'Emberwick has stood two hundred winters.'],
      talk() {
        if (Q().at('mq1', 0)) return [
          say("Ah — a traveler! And with a blade on your hip. Welcome to Emberwick, wanderer."),
          say("I am Maren, elder of this village. Forgive an old woman's staring. We don't get many swords through here… not since the Hollowing began."),
          ask("You look like you've walked a long road. Have you a place to sleep?", [
            opt("Not yet. Where can I stay?", [say("The Goblin Tavern, just across the square. The big one with the green roof.")]),
            opt("The Hollowing?", [say("A creeping grey sickness. It drains the color from the land, and the creatures it touches turn mean. Only our Hearthflame keeps it away."), say("But you'll want a bed before a history lesson. The Goblin Tavern, across the square.")]),
          ]),
          say("Yes, goblins. Don't make that face. The Mossbottom clan has fed this village for twenty years. Kinder souls you'll never meet."),
          say("Ask for Grizzlewort. Tell her Maren sent you. And… keep that sword sharp. I have a feeling we'll need it."),
          act(() => Q().advance('mq1')),
        ];
        if (Q().at('mq3', 0)) return [
          say("You're back — and in one piece! Grizzlewort's been singing your name across the square."),
          me("Pib saw the Rotfangs carry a glowing shard into their Den."),
          say("…So that's why. Look at the Hearthflame, wanderer. See how low it burns?"),
          say("The Ember Shard is its heart. Without it, the fire dies within days — and the Hollowing walks in behind it."),
          say("The Rotfang Den lies in the far east of the Whisperwood, beyond the old ruins. Chief Grubnak will not give it up easily."),
          say("Bring the shard home. Emberwick will not forget it."),
          act(() => Q().advance('mq3')),
        ];
        if (Q().isActive('mq3') && Q().stage('mq3') === 4) return [say("You have it! Quickly — place the shard into the Hearthflame's brazier!")];
        if (Q().at('mq4', 0)) return [
          say("Did you see it? When the shard touched the flame… I saw something. A crown, black as a moonless night, upon a figure of ash."),
          say("Grubnak was no schemer. Someone paid the Rotfangs to steal that shard. Someone who wants our fire out."),
          say("East of here lies the Ashen Gate, sealed since my grandmother's time. Whatever this is… it comes from beyond it."),
          ask("Will you stay, wanderer? Emberwick could use a hero.", [
            opt("I'll stay. Whatever's out there, I'll face it.", [say("Then rest well tonight. The road ahead is long… and the Ashen Road waits for no one.")]),
            opt("I go where the road takes me. For now, it's here.", [say("Ha! Spoken like a true wanderer. Rest, then. The Ashen Road waits.")]),
          ]),
          act(() => { Q().advance('mq4'); Game.toast('Act I complete! Act II: The Ashen Road — coming soon', '#ffd34a'); }),
        ];
        if (Q().status('mq1') === 'available') return [act(() => Q().start('mq1')), ...this.talk()];
        return [ask(Q().isDone('mq3') ? "The Hearthflame burns bright thanks to you. What is it, friend?" : "Stay safe, wanderer. Was there something you needed?", [
          opt("Tell me about Emberwick.", [say("A village of farmers, smiths and stubborn people. Built around the Hearthflame, a fire that has never gone out in two hundred years."), say("Well. Almost never.")]),
          opt("Tell me about the goblins.", [say("Twenty winters ago, the Great Frost nearly killed the Mossbottom clan. My husband, Tomas, brought them in and fed them."), say("They never left. They built the tavern and swore to repay us with the best stew in the land. They've kept that oath every single day.")]),
          opt("Goodbye.", []),
        ])];
      },
    },
    grizzlewort: {
      name: 'Mama Grizzlewort', title: 'Tavern Keeper', voice: 1.45,
      look: { species: 'goblin', skin: '#7cb342', hair: '#5a3a5a', hairStyle: 'bun', top: '#a03a5a', apron: '#f4ecd8', legs: '#5a3a2a', boots: '#3a2418', hat: 'bandana', hatCol: '#c42a5a' },
      portrait: { species: 'goblin', skin: '#7cb342', hair: { style: 'bun', color: '#5a3a5a' }, hat: 'bandana', hatColor: '#c42a5a', clothes: '#a03a5a', clothesTrim: '#f4ecd8', expression: 'happy', age: 'old', accessory: 'earring', bg: '#6a3a2a' },
      barks: ['Wipe yer boots, dearie!', 'Who wants stew? EVERYONE wants stew!', 'Snik! Table four needs grog!'],
      talk() {
        if (Q().at('mq1', 1)) return [
          say("Well hello, hello! A new face! Come in, come in, mind the cat— oh, that's Snik. SNIK, GET OFF THE BAR."),
          me("Elder Maren sent me. I need a room."),
          say("Maren's friend? Then you're family, dearie! Room's on the house tonight. Grizzlewort's rule!"),
          say("…"),
          say("Sorry, dearie. I'm a bit… scattered today. It's my nephew, Pib. Little runt went into the Whisperwood three days ago to pick glowcaps for Bogwort."),
          say("He hasn't come back. And the hunters say Rotfang raiders are in the woods. The mean ones. The ones who never left the old ways."),
          ask("You've got a sword and kind eyes. Would you… would you look for him?", [
            opt("I'll find him. I promise.", [say("Oh bless you, bless you! The north gate leads into the Whisperwood. Pib's small, green, and very loud. You can't miss him.")]),
            opt("What's in it for me?", [say("Ha! Honest, at least. Bring him back and I'll give you something precious. Family heirloom. Very heavy. Very… ladle-shaped."), say("North gate, dearie. Please hurry.")]),
          ]),
          act(() => { Q().advance('mq1'); setTimeout(() => Q().start('mq2'), 1400); }),
        ];
        if (Q().at('mq2', 3)) return [
          say("PIB! You're alive! Oh, come here you little — you're FILTHY — you smell like Rotfang!"),
          say("And you, dearie. You walked into the woods for a goblin you'd never met. Do you know how rare that is?"),
          say("Pib says the Rotfangs took something shiny from the village. Something glowing. Go tell Maren, quick."),
          say("But first — here. My ladle. Stirred forty thousand pots of stew. It's got more fight in it than most swords!"),
          act(() => { Q().advance('mq2'); setTimeout(() => Q().start('mq3'), 1500); }),
        ];
        return [ask(U.pick(["What'll it be, dearie?", 'Back again! Hungry?', 'Sit, sit! You look half-starved.']), [
          opt("Let's see the menu.", [shop('tavern')]),
          opt('I need to rest. (Sleep until morning)', [act(() => Game.sleep())]),
          opt('How did goblins end up running a tavern?', [say("The Great Frost, dearie. Twenty winters back. Our clan was starving in the snow, and Tomas — Maren's husband, rest him — took us in."), say("We swore we'd feed Emberwick forever. Turns out goblins make FANTASTIC cooks. Who knew? We knew.")]),
          opt('Goodbye.', [say('Mind the step!')]),
        ])];
      },
    },
    bogwort: {
      name: 'Bogwort', title: 'Goblin Cook', voice: 1.25,
      look: { species: 'goblin', skin: '#8ac44a', hair: '#2a2a2a', top: '#8a5a32', apron: '#f4ecd8', hat: 'chef', legs: '#4a2e18' },
      portrait: { species: 'goblin', skin: '#8ac44a', hat: 'chef', clothes: '#8a5a32', clothesTrim: '#f4ecd8', expression: 'happy', bg: '#5a3a2a', beard: 'mustache', beardColor: '#2a2a2a' },
      barks: ['Needs more glowcap.', 'Stir, stir, stir…', 'Who stole my good spoon?!'],
      talk() {
        if (Q().status('sq_stew') === 'available') return [
          say("Ah! A customer in my kitchen! You know you're not supposed to— eh, nevermind. You look strong."),
          say("Bogwort's Famous Glowcap Stew! Famous! But Pib was supposed to bring me glowcaps and Pib got himself kidnapped. Typical Pib."),
          ask("Bring me six glowcaps from the Whisperwood? Little blue mushrooms. They glow. Hence the name.", [
            opt("I'll gather some.", [say("Six! Not five. Five is a soup. Six is a STEW."), act(() => Q().start('sq_stew'))]),
            opt('Maybe later.', [say("Hmph. The stew waits for no one. Except it does. Stews are patient.")]),
          ]),
        ];
        if (Q().at('sq_stew', 1)) return [
          say("GLOWCAPS! Look at them! Plump! Blue! Glowing!"),
          say("Here — three bowls, fresh from the cauldron. Heals the body, warms the soul. Do not eat all at once. Or do. I'm a cook, not your mother."),
          act(() => Q().advance('sq_stew')),
        ];
        return [say(U.pick(["Stew's on. Always on. Since 1062.", "The secret ingredient is love. And glowcaps. Mostly glowcaps.", "You want a taste? Ask Mama Grizz, she does the selling."]))];
      },
    },
    snik: {
      name: 'Snik', title: 'Goblin Waiter', voice: 1.7,
      look: { species: 'goblin', skin: '#9ad050', hair: '#c46a2a', hairStyle: 'spiky', top: '#3a6a9a', apron: '#e8e0d0', legs: '#3a2a20' },
      portrait: { species: 'goblin', skin: '#9ad050', hair: { style: 'spiky', color: '#c46a2a' }, clothes: '#3a6a9a', expression: 'happy', age: 'young', accessory: 'freckles', bg: '#3a4a6a' },
      barks: ['Grog coming through!', 'Hot hot hot!', 'Tips appreciated!'],
      talk() { return [say(U.pick(["Snik's the name, speed's the game! Need anything? Ask Mama Grizz!", "I've carried four hundred mugs today. FOUR HUNDRED. Personal best.", "Psst. Bogwort's stew is good but the berry pie is BETTER. Don't tell him."]))]; },
    },
    fizzwick: {
      name: 'Fizzwick', title: 'Goblin Bard', voice: 1.35,
      look: { species: 'goblin', skin: '#6ab84a', hair: '#e0c040', hairStyle: 'long', top: '#7a3ac0', topTrim: '#ffd34a', legs: '#3a2a5a', hat: 'feather', hatCol: '#3a2a5a' },
      portrait: { species: 'goblin', skin: '#6ab84a', hair: { style: 'long', color: '#e0c040' }, hat: 'cap', hatColor: '#3a2a5a', clothes: '#7a3ac0', clothesTrim: '#ffd34a', expression: 'happy', accessory: 'earring', bg: '#4a2a6a' },
      barks: ['♪ Oh the Hearthflame burns so bright… ♪', '♪ Stew, stew, glorious stew! ♪', 'Requests? No? Too bad, here\'s another!'],
      talk() {
        if (Q().status('sq_strings') === 'available') return [
          say("Ah, an audience! Wait — don't go! I play much better with all my strings, I promise."),
          say("Rotfang archers jumped me on the forest road. Took my silver lute strings! Who robs a BARD? Philistines!"),
          ask("If you get them back, I'll write a song about you. A good one. With rhymes.", [
            opt("I'll get your strings back.", [say("Three strings! The archers have them. Archers. With bows. Probably using MY strings. The horror."), act(() => Q().start('sq_strings'))]),
            opt('No thanks.', [say("♪ The hero walked away… and the bard was sad all day… ♪")]),
          ]),
        ];
        if (Q().at('sq_strings', 1)) return [
          say("MY STRINGS! Oh, my beautiful silver strings!"),
          say("♪ The wanderer came from far away, and saved the bard's guitar— er, lute, I mean, it's a lute— ♪"),
          say("Still working on it. Here, have some grog. On me!"),
          act(() => Q().advance('sq_strings')),
        ];
        return [say(U.pick(["♪ In Emberwick the fire glows, where goblins cook and kindness grows… ♪", "Every tavern needs a bard. Every bard needs an audience. You're welcome.", "I'm composing an epic. Forty verses. Thirty-nine are about stew."]))];
      },
    },
    gutz: {
      name: 'Big Gutz', title: 'Tavern Bouncer', voice: 0.95,
      look: { species: 'goblin', skin: '#5a9a3a', hair: '#1a1a1a', hairStyle: 'bald', top: '#6a6a7a', plate: true, legs: '#3a2a1a', boots: '#2a1a10', paint: false },
      portrait: { species: 'goblin', skin: '#5a9a3a', hair: { style: 'bald', color: '#1a1a1a' }, clothes: '#6a6a7a', expression: 'neutral', accessory: 'scar', bg: '#3a3a4a' },
      barks: ['No fighting inside.', '…', 'Nice weather. For bouncing.'],
      talk() {
        if (Q().status('sq_totems') === 'available') return [
          say("You. Sword person. Gutz has job for you."),
          say("Gutz was Rotfang once. Long ago. Gutz left. Mama Grizz gave Gutz soup. Soup is better than raiding."),
          say("Rotfangs plant war-totems in the forest. Skull on top. Makes beasts angry. Makes goblins angry. Bad magic."),
          ask("Smash three totems. Gutz will give you good armor. Goblin-made. Very sturdy.", [
            opt("Consider them smashed.", [say("Good. Hit them hard. They are only wood. And spite."), act(() => Q().start('sq_totems'))]),
            opt('Not now.', [say("Gutz waits. Gutz is good at waiting.")]),
          ]),
        ];
        if (Q().at('sq_totems', 1)) return [say("Three totems. Smashed. Forest is calmer. Gutz can feel it."), say("Here. Goblinwork. Gutz made it himself. Do not ask about the goggles."), act(() => Q().advance('sq_totems'))];
        return [say(U.pick(["Welcome to Goblin Tavern. Wipe your feet.", "Gutz guards door. Nobody gets past Gutz. Except customers.", "Gutz likes you. You are not Rotfang."]))];
      },
    },
    pib: {
      name: 'Pib', title: 'Grizzlewort\'s Nephew', voice: 1.9,
      look: { species: 'goblin', skin: '#a0d860', hair: '#3a2a1a', hairStyle: 'spiky', top: '#d08a2a', legs: '#5a3a20', size: 0.9 },
      portrait: { species: 'goblin', skin: '#a0d860', hair: { style: 'spiky', color: '#3a2a1a' }, clothes: '#d08a2a', expression: 'happy', age: 'young', accessory: 'freckles', bg: '#4a6a3a' },
      barks: ['Did you SEE that?!', 'I was not scared. Much.', 'Glowcaps! Glowcaps everywhere!'],
      talk() {
        if (Q().at('mq2', 2) || (Game.map.id === 'whisperwood' && Q().isActive('mq2'))) return [say("Go tell Aunt Grizz! I'll be right behind you! Very fast! Goblin fast!")];
        return [say(U.pick(["You saved me! I'm gonna be a hero too someday. Like you! But shorter.", "Aunt Grizz says I'm grounded until I'm forty.", "The Rotfangs kept saying 'the shadow pays in gold'. Weird, right?"]))];
      },
    },
    brenna: {
      name: 'Brenna Ironhand', title: 'Blacksmith', voice: 0.9,
      look: { skin: '#e0a880', hair: '#d0502a', hairStyle: 'bun', top: '#6a4a3a', apron: '#4a3a3a', legs: '#3a2a2a', boots: '#2a1a14', gloves: '#5a3a2a' },
      portrait: { species: 'human', skin: '#e0a880', hair: { style: 'bun', color: '#d0502a' }, clothes: '#6a4a3a', clothesTrim: '#4a3a3a', expression: 'neutral', accessory: 'freckles', bg: '#6a2a1a' },
      barks: ['*CLANG*', 'Good steel is honest steel.', 'Hot iron waits for no one.'],
      talk() {
        if (Q().at('sq_ore', 1)) return [say("Five chunks of good iron! Now we're talking."), say("Here — I made this while waiting. Steel, folded twice, balanced for your style. Don't make me regret it."), act(() => Q().advance('sq_ore'))];
        const lines = [];
        if (Q().status('sq_ore') === 'available') return [
          say("Mind the sparks. You need something forged? I'd love to — if I had any iron left."),
          ask("The Whisperwood's full of ore veins. Hit a glinting rock with your blade and it'll crack loose. Bring me five pieces?", [
            opt("Five iron ore. Got it.", [say("I'll make it worth your while. Something sharp, something yours."), act(() => Q().start('sq_ore'))]),
            opt("Let me see your wares first.", [shop('brenna')]),
          ]),
        ];
        return [ask(U.pick(["Need something with an edge?", "Back for more steel?", "That blade of yours could use some love."]), [
          opt("Show me your wares.", [shop('brenna')]),
          opt("Any advice?", [say("Heavy weapons hit harder but swing slower. Daggers are fast but you'll need to get close."), say("Hold your attack to charge a spin. Dash through attacks — you can't be hit mid-dash. And for the love of the flame, buy potions.")]),
          opt("Goodbye.", []),
        ])];
      },
    },
    hobb: {
      name: 'Farmer Hobb', title: 'Farmer', voice: 0.85,
      look: { skin: '#d89a70', hair: '#8a6a3a', top: '#5a8a3a', legs: '#6a5a3a', hat: 'straw', beard: '#8a6a3a' },
      portrait: { species: 'human', skin: '#d89a70', hair: { style: 'short', color: '#8a6a3a' }, beard: 'full', beardColor: '#8a6a3a', hat: 'cap', hatColor: '#e0b844', clothes: '#5a8a3a', expression: 'neutral', age: 'adult', bg: '#5a7a2a' },
      barks: ['Darn slimes.', 'Rain\'s coming. Feel it in my knees.', 'Best cabbages in three villages.'],
      talk() {
        if (Q().status('sq_slimes') === 'available') return [
          say("You there! You any good with that sword? I've got a slime problem."),
          say("They ooze out of the Whisperwood at night and slurp up my cabbages. Whole! Leaves and all!"),
          ask("Put down six of the gooey beggars and I'll make it worth your while.", [
            opt("Six slimes. Easy.", [say("Ha! That's the spirit. They're slow but they bounce. Watch for when they squish down — that means they're about to jump."), act(() => Q().start('sq_slimes'))]),
            opt('Not right now.', [say("Suit yourself. Cabbages won't protect themselves.")]),
          ]),
        ];
        if (Q().at('sq_slimes', 1)) return [say("Six slimes! My cabbages thank you. Here — fresh bread from the missus."), act(() => Q().advance('sq_slimes'))];
        if (Q().status('sq_kingslime') === 'available' && Game.pd.level >= 2) return [
          say("Thing is… they keep coming. And I swear I saw a great big purple one, big as a haycart, in a glade to the west of the woods."),
          ask("A Slime King, my granddad called it. Would you…?", [
            opt("I'll take care of the king.", [say("Mind yourself. When it squishes down, it's coming down HARD."), act(() => Q().start('sq_kingslime'))]),
            opt("Maybe later.", []),
          ]),
        ];
        if (Q().at('sq_kingslime', 1)) return [say("You beat the Slime King? HA! Drinks are on me tonight. Well. On Grizzlewort. But I'll ask nicely."), say("Found this in the old barn. Too fancy for a farmer. Take it."), act(() => Q().advance('sq_kingslime'))];
        return [say(U.pick(["Cabbages are safe. For now.", "Ever tried goblin stew on fresh bread? Heaven.", "Mind the chickens."]))];
      },
    },
    ada: {
      name: 'Widow Ada', title: 'Villager', voice: 0.95,
      look: { skin: '#ecc0a0', hair: '#e0e0e8', hairStyle: 'bun', top: '#5a7ab0', apron: '#ffffff', legs: '#3a4a7a' },
      portrait: { species: 'human', skin: '#ecc0a0', hair: { style: 'bun', color: '#e0e0e8' }, clothes: '#5a7ab0', clothesTrim: '#ffffff', expression: 'sad', age: 'old', accessory: 'glasses', bg: '#3a5a7a' },
      barks: ['Oh, my poor ring…', 'Pies are cooling, dear.', 'Tomas would have liked you.'],
      talk() {
        if (Q().status('sq_ring') === 'available') return [
          say("Oh! Hello, dear. Forgive me, I've been crying. Silly old woman."),
          say("I was washing linens by the river and my wedding ring slipped right off. Fifty years on that finger. The current took it."),
          ask("The river flows into the Whisperwood pond. If you're going that way… would you look?", [
            opt("I'll find your ring.", [say("Bless you, child. Look along the pond shore. It'll catch the light."), act(() => Q().start('sq_ring'))]),
            opt('I\'m sorry, I can\'t right now.', [say("Of course, dear. Of course.")]),
          ]),
        ];
        if (Q().at('sq_ring', 1)) return [say("My ring! Oh — oh my. 'A & T, forever.' You found it."), say("Here. Two berry pies, still warm. And this old silver ring of mine. It brought me luck. Now it'll bring you some."), act(() => Q().advance('sq_ring'))];
        return [say(U.pick(["Would you like a pie, dear? Oh — I'm out. Come back tomorrow.", "My Tomas helped the goblins, you know. Best thing he ever did.", "You remind me of my grandson. He had a sword too. A wooden one."]))];
      },
    },
    tilly: {
      name: 'Tilly', title: 'Village Girl', voice: 1.6,
      look: { skin: '#f2c49b', hair: '#e0a030', hairStyle: 'long', top: '#e05a8a', legs: '#7a4a6a', size: 0.85 },
      portrait: { species: 'human', skin: '#f2c49b', hair: { style: 'braids', color: '#e0a030' }, clothes: '#e05a8a', expression: 'sad', age: 'young', accessory: 'freckles', bg: '#7a3a5a' },
      barks: ['Mittens! MITTENS!', 'Have you seen my kitty?', 'Kitty kitty kitty…'],
      talk() {
        if (Q().status('sq_cat') === 'available') return [
          say("Mister! Miss! Hero person! Have you seen Mittens? She's grey and fluffy and grumpy!"),
          say("She chased a butterfly into the forest and didn't come back and Mama says I can't go in there because of the WOLVES."),
          ask("Can you find her? Please? I'll give you my lucky charm!", [
            opt("I'll find Mittens. Promise.", [say("She likes high places and old stones! Like the ruins! Grandpa says there's ruins!"), act(() => Q().start('sq_cat'))]),
            opt('Sorry, kid.', [say("*sniff*")]),
          ]),
        ];
        if (Q().at('sq_cat', 1)) return [say("MITTENS!!! You found her! She's all muddy! Bad kitty! Good kitty!"), say("Here — my lucky charm. It works, I promise. I found a whole copper once!"), act(() => { Q().advance('sq_cat'); FX.heart(Game.player.x, Game.player.y, 30); })];
        if (Q().isDone('sq_cat')) return [say("Mittens says thank you. She said it in cat. It sounded like 'mrrp'.")];
        return [say("Mittens is still out there…")];
      },
    },
    elowen: {
      name: 'Sister Elowen', title: 'Keeper of the Chapel', voice: 1.1,
      look: { skin: '#a8704a', hair: '#2a1a1a', top: '#f4ecd8', topTrim: '#ffd34a', legs: '#e0d8c8', hat: 'veil', hatCol: '#ffffff' },
      portrait: { species: 'human', skin: '#a8704a', hat: 'veil', hatColor: '#ffffff', clothes: '#f4ecd8', clothesTrim: '#ffd34a', expression: 'happy', bg: '#5a5a8a' },
      barks: ['Peace be with you.', 'The flame remembers.', 'Rest here, if you are weary.'],
      talk() {
        if (Q().isActive('sq_letter')) return [say("A letter? From Quill? How unexpected…"), say("…oh. Oh my. He writes poetry now. Terrible poetry."), say("Thank you, child. Take these — and my blessing."), act(() => Q().advance('sq_letter'))];
        return [ask("Welcome to the chapel, child. Are you hurt?", [
          opt("Please heal me.", [act(() => { Game.pd.hp = Game.stats.maxHp; Game.pd.st = Game.stats.maxSt; Game.cure(); GameAudio.play('heal'); Game.toast('Fully healed', '#5ee86a'); for (let k = 0; k < 20; k++) FX.star(Game.player.x + U.rand(-0.6, 0.6), Game.player.y + U.rand(-0.6, 0.6), U.rand(4, 30), '#ffe066', 0.8, 2); }), say("There. The flame's warmth goes with you.")]),
          opt("Bless me, Sister.", [act(() => { Game.addBuff({ id: 'blessing', name: 'Hearth Blessing', dur: 180, regen: 1.5, hpPct: 0.1 }); GameAudio.play('heal'); }), say("May the Hearthflame guard you. (+Health and regeneration for 3 minutes)")]),
          opt("Goodbye.", []),
        ])];
      },
    },
    rowan: {
      name: 'Captain Rowan', title: 'Gate Captain', voice: 0.75,
      look: { skin: '#c88a60', hair: '#3a2a1a', top: '#8a8ab0', plate: true, legs: '#4a4a6a', boots: '#2a2a3a', helm: 'helm', helmCol: '#a8b0c8', helmTrim: '#c42a2a', cape: '#2a4a8a', beard: '#3a2a1a' },
      portrait: { species: 'human', skin: '#c88a60', hat: 'helm', hatColor: '#a8b0c8', beard: 'goatee', beardColor: '#3a2a1a', clothes: '#8a8ab0', expression: 'neutral', accessory: 'scar', bg: '#2a3a5a' },
      barks: ['North gate. Whisperwood beyond. Stay sharp.', 'Hear that? Wolves.', 'Nothing gets past me.'],
      talk() {
        if (Q().status('sq_wolves') === 'available') return [
          say("Halt— ah, you're the new sword in town. Maren vouched for you. Good."),
          say("Hear that howling at night? Wolf pack. Bold ones. They've been circling closer every week."),
          ask("Thin the pack and the village sleeps easier. Five wolves. The guard pays well.", [
            opt("I'll hunt them.", [say("They lunge — watch for the crouch, then dash aside. Good hunting."), act(() => Q().start('sq_wolves'))]),
            opt('Not today, Captain.', [say("Hmph. The wolves won't wait forever.")]),
          ]),
        ];
        if (Q().at('sq_wolves', 1)) return [say("Five wolves. Clean work. The guard thanks you — and so do I."), say("Take this armor. Better on you than gathering dust in the barracks."), act(() => Q().advance('sq_wolves'))];
        return [say(U.pick(["The Whisperwood is north of here. Slimes and wolves near the edge — worse things deeper in.", "Rotfang Den's in the far east of the forest. Don't go there unprepared.", "The gate stays open by day. By night… well, it stays open. We're short on guards."]))];
      },
    },
    quill: {
      name: 'Quill', title: 'Traveling Merchant', voice: 1.05,
      look: { skin: '#e8b890', hair: '#5a3a6a', hairStyle: 'short', top: '#2a8a8a', topTrim: '#ffd34a', legs: '#3a3a5a', hat: 'feather', hatCol: '#5a2a6a', cape: '#8a2a4a' },
      portrait: { species: 'human', skin: '#e8b890', hair: { style: 'ponytail', color: '#5a3a6a' }, hat: 'cap', hatColor: '#5a2a6a', clothes: '#2a8a8a', clothesTrim: '#ffd34a', expression: 'happy', accessory: 'monocle', bg: '#2a5a5a' },
      barks: ['Potions! Elixirs! Curiosities!', 'Everything must go! Well, some things.', 'Fine wares from far-off lands!'],
      talk() {
        if (Q().status('sq_letter') === 'available') return [
          say("Welcome, welcome! Quill's Curiosities, finest wares this side of the Ashen Gate!"),
          ask("Say, would you do me a small favor? Deliver this letter to Sister Elowen at the chapel? I'm… shy.", [
            opt("Sure, I'll deliver it.", [act(() => { Q().start('sq_letter'); Game.giveItem(Items.make('letter')); }), say("Splendid! Don't read it. Please don't read it.")]),
            opt("Just show me your wares.", [shop('quill')]),
          ]),
        ];
        return [ask("Potions, tonics, trinkets! What catches your eye?", [opt("Let's trade.", [shop('quill')]), opt("Goodbye.", [])])];
      },
    },
    villager1: {
      name: 'Mira', title: 'Villager', voice: 1.2,
      look: { skin: '#f0c8a0', hair: '#8a3a2a', hairStyle: 'long', top: '#3a9a7a', legs: '#5a4a3a' },
      portrait: { species: 'human', skin: '#f0c8a0', hair: { style: 'long', color: '#8a3a2a' }, clothes: '#3a9a7a', expression: 'happy', bg: '#3a6a5a' },
      barks: ['Lovely day!', 'Have you tried the stew?', 'The cherry trees are blooming!'],
      talk() { return [say(U.pick(["The goblins? Oh, they're dears. Bogwort taught me to make dumplings.", "Watch out for the slimes past the north gate. They're sticky.", "Some nights you can see the floating isles glow."]))]; },
    },
    villager2: {
      name: 'Old Fennick', title: 'Villager', voice: 0.7,
      look: { skin: '#d8a880', hair: '#a8a8b0', hairStyle: 'bald', top: '#8a6a4a', legs: '#4a3a2a', beard: '#d0d0d8' },
      portrait: { species: 'human', skin: '#d8a880', hair: { style: 'bald', color: '#a8a8b0' }, beard: 'long', beardColor: '#d0d0d8', clothes: '#8a6a4a', expression: 'neutral', age: 'old', bg: '#5a4a3a' },
      barks: ['Back in my day…', 'Hmph.', 'Kids these days and their swords.'],
      talk() { return [say(U.pick(["In my day the Hearthflame burned so tall you could see it from the hills.", "There's old ruins in the forest. Older than the village. Older than me, even!", "Don't trust a Rotfang. Do trust a Mossbottom. Simple rule."]))]; },
    },
  };

  function portraitOf(id) { const n = N[id]; return n ? n.portrait : null; }

  return { N, portraitOf, say, me, ask, opt, act };
})();

// ============================================================ SHOPS
const Shops = (() => {
  const stock = {};
  function gen(id) {
    const L = Game.pd.level;
    const items = [];
    if (id === 'brenna') {
      const rng = new U.RNG('shop' + Game.pd.day + id);
      const types = ['sword', 'longsword', 'greatsword', 'dagger', 'axe', 'mace', 'spear', 'katana', 'warhammer', 'rapier', 'halberd', 'battleaxe', 'saber', 'scythe'];
      for (let i = 0; i < 6; i++) items.push(Items.genWeapon(L, { rng: () => rng.next(), type: types[Math.floor(rng.next() * types.length)], rarity: rng.next() < 0.25 ? 2 : rng.next() < 0.6 ? 1 : 0 }));
      for (let i = 0; i < 5; i++) items.push(Items.genArmor(L, { rng: () => rng.next(), rarity: rng.next() < 0.2 ? 2 : rng.next() < 0.6 ? 1 : 0 }));
      items.push(Items.genArmor(L, { slot: 'shield', rng: () => rng.next(), rarity: 1 }));
    } else if (id === 'quill') {
      ['potion_red', 'potion_red', 'potion_big_red', 'potion_blue', 'potion_green', 'potion_gold', 'apple', 'cheese'].forEach((k) => items.push(Items.make(k, 1)));
      const rng = new U.RNG('shopq' + Game.pd.day);
      for (let i = 0; i < 3; i++) items.push(Items.genTrinket(L, { rng: () => rng.next(), rarity: rng.next() < 0.3 ? 2 : 1 }));
    } else if (id === 'tavern') {
      ['stew', 'grog', 'bread', 'meat', 'pie', 'cheese', 'apple', 'potion_red'].forEach((k) => items.push(Items.make(k, 1)));
    }
    items.forEach((it) => { it.infinite = ['consumable'].includes(it.kind); });
    stock[id] = { day: Game.pd.day, items };
  }
  function get(id) {
    if (!stock[id] || stock[id].day !== Game.pd.day) gen(id);
    return stock[id].items;
  }
  const names = { brenna: "Brenna's Forge", quill: "Quill's Curiosities", tavern: 'The Goblin Tavern' };
  return { get, names };
})();
