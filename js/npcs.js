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
  const ENEMY_LOOK = (id) => Object.assign({}, ENEMIES[id].look);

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
          say("East of the village, past the river, runs the Ashen Road. It ends at the Ashen Gate, sealed since my grandmother's time. The vision came from beyond it."),
          ask("Captain Veyra keeps a scout post at the start of the road. Will you go, wanderer?", [
            opt("I'll walk the Ashen Road.", [say("Then go with the Hearthflame's blessing. Cross the bridge and follow the east road out of the village.")]),
            opt("What is the Ashen Gate?", [say("Old stone, older than Emberwick. The stories say it holds back the place where the Hollowing was born."), say("Whatever stands behind it has started knocking.")]),
          ]),
          act(() => Q().advance('mq4')),
        ];
        if (Q().isActive('mq4') && (Q().stage('mq4') === 1 || Q().stage('mq4') === 2)) return [say("The Ashen Road lies east, past the bridge. Be careful, wanderer. The land there remembers fire.")];
        if (Q().at('mq4', 3)) return [
          say("You're alive. Thank the flame. Tell me what you found."),
          me("Something guarded the Gate. It called itself the Herald, the voice of a Hollow King."),
          say("…The Hollow King. My grandmother sang a song about him to frighten us. I always thought it was only a song."),
          say("If the Herald was only a voice, the King is still behind that gate. And now he knows your name."),
          say("Rest, wanderer. Emberwick is safe because of you. When the Gate opens, and it will, we'll be ready."),
          act(() => { Q().advance('mq4'); setTimeout(() => UI.banner('Act I Complete', 'Act II begins: speak with Maren when you are ready', '#ffd34a', true), 1200); }),
        ];
        if (Q().status('mq5') === 'available') return [
          say("Wanderer. Come, quickly. Look at the Hearthflame. Do you see how it leans? Toward the east. Toward the gate."),
          say("Veyra's riders say the runes on the Ashen Gate are fading. With the Herald gone, the seal is failing. It will open, with or without us."),
          say("Better that we open it, on our terms. Take this."),
          me("A lantern?"),
          say("Lit from the Hearthflame itself. My mother carried one like it, and her mother before her. The keepers of the flame have always carried one. I never knew why."),
          say("Whatever waits behind that gate fears this light. Hold it to the door, and keep it burning. Come back to me, wanderer."),
          act(() => { Q().start('mq5'); Game.giveItem(Items.make('hearth_lantern')); UI.banner('Hearthflame Lantern', 'Its light holds back the Hollowing', '#ffb04a'); }),
        ];
        if (Q().at('mq5', 0)) return [say("The gate is at the end of the Ashen Road, past Veyra's outpost. Hold the lantern to the door.")];
        if (Q().isActive('mq5') && Q().stage('mq5') < 5) return [say("You came back! Is it... is it bad, beyond the gate?"), me("A grey country. Ruins. A keep to the north."), say("Then go carefully. Keep the lantern lit. The flame here leans toward you now, I swear it.")];
        if (Q().at('mq5', 5)) return [
          say("You're back, and the lantern still burns. Tell me everything."),
          me("Beyond the gate is a city: Cinderhold. The Hearthflame was theirs. Our founders took it and sealed them in the cold."),
          say("...No. The songs say the flame was a gift. That the founders carried it out of a dying land to save..."),
          say("To save themselves. Oh, flame forgive us. The Hearth-keepers. My own family."),
          me("Their king is the Hollow King. He wants his fire back. And there's a second flame, in the Crystal Peaks."),
          say("Then he will go to the Peaks first, and when he has that flame, he will come for ours. We cannot give it back. Emberwick would freeze. But we cannot keep pretending we are innocent, either."),
          say("Rest, wanderer. You've earned it. When the passes to the Crystal Peaks clear, we go, and this time we tell the truth."),
          act(() => { Q().advance('mq5'); setTimeout(() => UI.banner('Chapter 5 Complete', 'Next: the Crystal Peaks (coming soon)', '#ffd34a', true), 1600); }),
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
        if (Q().status('sq_jelly') === 'available') return [
          say("You! Stew hero! Bogwort has had… an IDEA."),
          say("Dessert. But wobbly. Made from SLIME. Do not make that face, everybody makes that face."),
          ask("Five globs of slime gel. Slimes drop it when they go splat.", [
            opt("…Fine. Five slime gels.", [say("You will thank me. Everyone will thank me. History will thank me."), act(() => Q().start('sq_jelly'))]),
            opt('Absolutely not.', [say("Coward. Delicious, wobbly coward.")]),
          ]),
        ];
        if (Q().at('sq_jelly', 1)) return [say("THE GEL! Look how it jiggles!"), say("Bogwort's Slime Jelly Surprise! The surprise is that it is good! Makes your feet bouncy. Science."), act(() => Q().advance('sq_jelly'))];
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
        if (Q().status('sq_audience') === 'available') return [
          say("Strings? Check. Ballad? Check. Audience? …Mostly Snik. Snik doesn't count. Snik is paid to be here."),
          ask("Could you invite a few villagers? Mira, Old Fennick and Farmer Hobb. Tell them Fizzwick plays TONIGHT!", [
            opt("I'll spread the word.", [say("Tell them there will be rhymes! And possibly a key change!"), act(() => Q().start('sq_audience'))]),
            opt('Maybe later.', []),
          ]),
        ];
        if (Q().at('sq_audience', 1)) return [say("All three are coming?! Even Old Fennick? He hates music! And joy!"), say("You're the best manager a bard ever had. Here — my lucky pick. Every song I've played with it has been… acceptable!"), act(() => { Q().advance('sq_audience'); for (let k = 0; k < 8; k++) FX.note(Game.player.x + U.rand(-0.5, 0.5), Game.player.y, 26); })];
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
        if (Q().status('sq_gutz') === 'available' && Game.pd.level >= 4) return [
          say("…Sword person. Gutz needs to tell you something."),
          say("When Gutz left the Rotfangs, Gutz hid his family banner in the Den. Behind the big treasure. Old red cloth. Gutz's mother sewed it."),
          ask("Gutz cannot go back. They would kill Gutz. Will you bring it?", [
            opt("I'll get your banner.", [say("Thank you. Gutz has not said thank you in a long time. It feels strange. Good strange."), act(() => Q().start('sq_gutz'))]),
            opt('Not yet.', [say("Gutz understands.")]),
          ]),
        ];
        if (Q().at('sq_gutz', 1)) return [say("…That is it. Mother's stitches. Still there."), say("Gutz will not burn it. Gutz will hang it in the tavern. Next to the boar."), say("Take this. Gutz's old clan armor. Gutz does not need it anymore. Gutz has family now."), act(() => Q().advance('sq_gutz'))];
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
        if (Q().status('sq_pibmap') === 'available') return [
          say("Psst. PSST. Hero. Look what I swiped from the Rotfang camp while I was in the cage!"),
          say("A MAP! With a big red X! Next to the old ruins in the Whisperwood! That means TREASURE. Everybody knows that."),
          ask("Aunt Grizz says I'm grounded. Will you dig it up? We split it! You get… most of it.", [
            opt("Let's find your treasure.", [act(() => { Game.giveItem(Items.make('pib_map')); Q().start('sq_pibmap'); }), say("YES! Look for the X near the stone pillars!")]),
            opt('Maybe later, Pib.', [say("Aww.")]),
          ]),
        ];
        if (Q().at('sq_pibmap', 1)) return [say("You found it?! A real treasure?! I KNEW IT!"), say("You keep the pan. It's a hero pan now. I just want this shiny red rock. For my collection. Of one rock."), act(() => Q().advance('sq_pibmap'))];
        return [say(U.pick(["You saved me! I'm gonna be a hero too someday. Like you! But shorter.", "Aunt Grizz says I'm grounded until I'm forty.", "The Rotfangs kept saying 'the shadow pays in gold'. Weird, right?"]))];
      },
    },
    brenna: {
      name: 'Brenna Ironhand', title: 'Blacksmith', voice: 0.9,
      look: { skin: '#e0a880', hair: '#d0502a', hairStyle: 'bun', top: '#6a4a3a', apron: '#4a3a3a', legs: '#3a2a2a', boots: '#2a1a14', gloves: '#5a3a2a' },
      portrait: { species: 'human', skin: '#e0a880', hair: { style: 'bun', color: '#d0502a' }, clothes: '#6a4a3a', clothesTrim: '#4a3a3a', expression: 'neutral', accessory: 'freckles', bg: '#6a2a1a' },
      barks: ['*CLANG*', 'Good steel is honest steel.', 'Hot iron waits for no one.'],
      talk() {
        if (Q().at('sq_masterwork', 1)) {
          const forge = (type, label) => opt(label, [act(() => {
            const it = Items.genWeapon(Game.pd.level + 2, { type, rarity: 4, mat: Game.pd.level >= 9 ? 'mithril' : 'silver' });
            it.proc = U.pick(['thunder', 'freeze', 'explode', 'healkill', 'chain']);
            it.name = "Brenna's Masterwork " + Items.WTYPES[type].name;
            it.flavor = 'Folded a hundred times. Signed with a tiny hammer on the hilt.';
            for (const g of ['gem_red', 'gem_blue', 'gem_green']) if (Game.countItem(g) > 0) { Game.removeItemById(g, 1); break; }
            Game.giveItem(it);
            FX.flash('#ffd34a', 0.3); GameAudio.play('hitMetal'); GameAudio.play('itemRare');
            Q().advance('sq_masterwork');
          }), say("There. The finest thing I've ever made. Don't you dare let it rust.")]);
          return [
            say("Silver… and a flawless gem. You actually found them."),
            ask("Right. My masterwork. What do you fight with? Tell me true, I'll only make this once.", [
              forge('longsword', 'A longsword.'), forge('greatsword', 'A greatsword.'), forge('katana', 'A katana.'), forge('glaive', 'A glaive.'), forge('longbow', 'A longbow.'), forge('crossbow', 'A crossbow.'), forge('staff', 'A staff.'),
            ]),
          ];
        }
        if (Q().status('sq_masterwork') === 'available' && Game.pd.level >= 3) return [
          say("You know, after all that iron you brought me, I've been thinking."),
          say("Every smith dreams of one perfect weapon. A masterwork. I want to make mine — for you."),
          ask("Bring me three chunks of silver ore and one flawless gem. Silver glints white in the Whisperwood rocks; gems grow in cave crystals.", [
            opt("Deal. Silver and a gem.", [say("Smash crystals and they'll give up their gems. Mind your fingers."), act(() => Q().start('sq_masterwork'))]),
            opt("Let me see your wares.", [shop('brenna')]),
          ]),
        ];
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
        if (Quests.at('sq_audience', 0) && !Quests.objDone('sq_audience', 'invite_hobb')) return [NPCS.me("Fizzwick is playing his new ballad at the Goblin Tavern tonight. You should come!"), NPCS.say("A show? At the tavern? The missus would love that. We'll be there, cabbages and all!"), NPCS.act(() => Quests.emit('interact', 'invite_hobb'))];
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
        if (Q().status('sq_recipe') === 'available') return [
          say("Hello again, dear! I've been feeling so much better since you brought my ring home."),
          say("I'd like to bake Tomas's favorite. Hearth Pie. But my pantry is bare as a winter branch."),
          ask("Three red apples, a wheel of cheese and two sprigs of Silverleaf from the wood. Could you?", [
            opt("I'll fetch them.", [say("Quill sells apples and cheese, and so does the tavern. Silverleaf grows in the Whisperwood."), act(() => Q().start('sq_recipe'))]),
            opt('Not right now.', [say("Whenever you like, dear.")]),
          ]),
        ];
        if (Q().at('sq_recipe', 1)) return [say("Oh, wonderful! Give me a moment…"), say("…There. Three Hearth Pies, still steaming. Tomas always said one slice could warm you for a whole winter's night."), act(() => Q().advance('sq_recipe'))];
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
        if (Q().status('sq_mittens2') === 'available' && Q().isDone('sq_cat')) return [
          say("Hero person! It happened AGAIN! Mittens heard mice under the chapel and she squeezed through a crack!"),
          ask("I'm not allowed in the crypt because of the GHOSTS. Can you get her? Please please please?", [
            opt("I'll get her back.", [say("She'll be in a corner being grumpy. That's her favorite thing."), act(() => Q().start('sq_mittens2'))]),
            opt('Sorry, kid.', [say("*sniff*")]),
          ]),
        ];
        if (Q().at('sq_mittens2', 1)) return [say("MITTENS! You smell like old bones! Gross! I love you!"), say("Here — her old collar bell. She doesn't like it anyway. It jingles when she's sneaking."), act(() => { Q().advance('sq_mittens2'); FX.heart(Game.player.x, Game.player.y, 30); })];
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
        if (Q().status('sq_crypt') === 'available' && Game.pd.level >= 2) return [
          say("Child… may I ask something of you? Something I would not ask of anyone without a sword."),
          say("Beneath this chapel lies the crypt of Emberwick's first defenders. For two hundred years they have slept in peace."),
          say("Now, at night, I hear scratching beneath the floor. Bones on stone. And a voice — the Warden, who guarded them in life, calling them to arms."),
          ask("The Hollowing has reached them, I fear. Will you go down and lay them to rest?", [
            opt("I'll put them back to sleep.", [say("The chapel door leads down. Take light in your heart, and holy steel if you have it. The dead fear the Hearthflame's blessing."), act(() => Q().start('sq_crypt'))]),
            opt('Not yet.', [say("Then I will keep praying. And keep the door barred.")]),
          ]),
        ];
        if (Q().at('sq_crypt', 3)) return [
          say("The scratching has stopped. For the first time in weeks, the chapel is… quiet."),
          say("The Warden carried this into the crypt two hundred years ago. Dawnbreaker. He would want a defender to carry it now."),
          act(() => Q().advance('sq_crypt')),
        ];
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
        if (Q().at('sq_archery', 1)) return [say("Six with the bow! You've got the eye for it."), say("Here — my old longbow. Thirty years on the north wall. Treat her well."), act(() => Q().advance('sq_archery'))];
        if (Q().at('sq_grimtooth', 1)) return [say("Grimtooth… dead? That white devil killed four of our hunting dogs."), say("Your bounty, as promised. And keep his fang. You earned it."), act(() => Q().advance('sq_grimtooth'))];
        if (Q().at('sq_skullcrusher', 1)) return [say("Mog's down? The eastern trail is open again!"), say("Two hundred and fifty gold. And his hammer — the guard doesn't want it. Too heavy for anyone sane."), act(() => Q().advance('sq_skullcrusher'))];
        if (Q().status('sq_archery') === 'available') return [
          say("You fight well up close. But a hero who can't shoot is a hero who gets shot."),
          ask("Take this training bow and drop six foes with it. Tap to loose arrows; hold to charge a piercing shot.", [
            opt("Teach me.", [act(() => { const b = Items.genWeapon(Game.pd.level, { type: 'bow', mat: 'iron', rarity: 1 }); b.name = 'Training Shortbow'; Game.giveItem(b); Q().start('sq_archery'); }), say("Equip it from your bag. Lead your target, breathe out, loose.")]),
            opt('Maybe later.', []),
          ]),
        ];
        if (Q().status('sq_grimtooth') === 'available' && Game.pd.level >= 3) return [
          say("There's a bounty, if you want real work. The wolves you killed? They had a leader."),
          ask("Grimtooth. A white alpha, big as a pony, eyes like coals. He hunts the far north of the Whisperwood. 150 gold.", [
            opt("I'll bring him down.", [say("He's fast and he lunges hard. Dash sideways when he crouches."), act(() => Q().start('sq_grimtooth'))]),
            opt('Not yet.', []),
          ]),
        ];
        if (Q().status('sq_skullcrusher') === 'available' && Game.pd.level >= 4) return [
          say("Another bounty for you. A Rotfang brute — Skullcrusher Mog — is ambushing travelers on the eastern trail."),
          ask("He hits like a falling tree. 250 gold if you put him down.", [
            opt("Consider it done.", [say("Don't trade blows with him. Hit, dash, hit again."), act(() => Q().start('sq_skullcrusher'))]),
            opt('Not today.', []),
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
    nettle: {
      name: 'Old Nettle', title: 'Witch of the Wood', voice: 0.75,
      look: { skin: '#c8d8a0', hair: '#d0d0d8', hairStyle: 'long', top: '#4a2a5a', topTrim: '#7ae04a', legs: '#2a1a3a', boots: '#1a1022', helm: 'wizard', helmCol: '#3a2a4a', helmTrim: '#7ae04a', cape: '#2a3a2a' },
      portrait: { species: 'human', skin: '#c8d8a0', hair: { style: 'long', color: '#d8d8e0' }, hat: 'witch', hatColor: '#3a2a4a', clothes: '#4a2a5a', clothesTrim: '#7ae04a', expression: 'happy', age: 'old', accessory: 'monocle', eyes: '#7ae04a', bg: '#2a4a2a' },
      barks: ['Eye of newt… no, that\'s a mushroom.', 'Hehehe.', 'The forest whispers. I whisper back.'],
      talk() {
        if (Q().status('sq_witch') === 'available') return [
          say("Hehehe. A visitor! Don't mind the cauldron, it only bites on Tuesdays."),
          say("I'm Nettle. Witch, herbalist, and the only one in this wood who isn't a slime. Mostly."),
          ask("I'm brewing something special and I'm short on ingredients. Five Silverleaf herbs and three glowcaps. Bring them, and I'll teach you real magic.", [
            opt("Herbs and glowcaps. On it.", [say("Silverleaf grows in little white-flowered tufts all over the wood. Glowcaps glow. Obviously."), act(() => Q().start('sq_witch'))]),
            opt("What do you sell?", [shop('nettle')]),
          ]),
        ];
        if (Q().at('sq_witch', 1)) return [
          say("Ooh, fresh Silverleaf! And plump glowcaps! You've got a witch's eye, dearie."),
          say("Here — my old staff. Point it, and say something rude. Hold it to gather power, and the whole forest will hear you."),
          act(() => Q().advance('sq_witch')),
        ];
        return [ask(U.pick(["Back for more magic, dearie?", "Hehehe. What'll it be?", "The cauldron says hello. Don't say hello back."]), [
          opt("Show me your wares.", [shop('nettle')]),
          opt("Tell me about magic.", [say("Staves and wands throw bolts of your weapon's element. Hold your attack to gather a nova that blasts everything around you."), say("And the dead? They hate magic. Hate it. Hehehe.")]),
          opt('Goodbye.', [say("Mind the toads.")]),
        ])];
      },
    },
    veyra: {
      name: 'Captain Veyra', title: 'Ashwatch Scout Captain', voice: 0.9,
      look: { skin: '#c88a60', hair: '#2a1a14', hairStyle: 'ponytail', top: '#3a5a3a', topTrim: '#c4a04a', legs: '#3a3024', boots: '#241a10', helm: 'hood', helmCol: '#2e4a30', cape: '#2e4a30', gloves: '#5a3a24' },
      portrait: { species: 'human', skin: '#c88a60', hair: { style: 'ponytail', color: '#2a1a14' }, hat: 'hood', hatColor: '#2e4a30', clothes: '#3a5a3a', clothesTrim: '#c4a04a', expression: 'neutral', accessory: 'scar', eyes: '#6a8a3a', bg: '#4a2a1a' },
      barks: ['Eyes open. Always.', 'The ash never stops falling.', 'Something moves near the Gate at night.'],
      talk() {
        if (Q().at('mq5', 0)) return [say("Maren sent you with the lantern? Good. The runes on the gate have been dimming every night since the Herald fell."), say("Hold that light to the door. My vanguard is saddled and ready to follow you through.")];
        if (Q().at('mq5', 1)) return [say("You opened it. I sent twelve scouts through right behind you, led by Corporal Wren. Not one has come back."), say("Find them. Please.")];
        if (Q().at('sq_spires', 1)) return [say("Three spires down. I can already see the grey retreating from the road."), say("Take this Ashwatch gear. You've earned a place among us."), act(() => Q().advance('sq_spires'))];
        if (Q().at('sq_patrol', 1)) return [say("…Bram. Isolde. Kett. I'll write to their families tonight."), say("Thank you. Take Kett's bow. He'd want it to keep shooting."), act(() => Q().advance('sq_patrol'))];
        if (Q().status('sq_spires') === 'available') return [
          say("Another sword from Emberwick? Good. We need every one."),
          say("See those black crystals jutting out of the ground? Hollow Spires. They weren't here a month ago. Wherever one grows, the land dies around it."),
          ask("Break three of them. Hit them hard and often. They don't like steel.", [
            opt("Three spires. Done.", [say("Watch for the knights. Hollowed soldiers. Their shields stop anything you swing straight at them. Get behind them, or hit them with something heavy."), act(() => Q().start('sq_spires'))]),
            opt('Not yet.', []),
          ]),
        ];
        if (Q().status('sq_patrol') === 'available') return [
          say("One more thing. Three of my scouts went north toward the Gate four days ago."),
          ask("They're dead. I know they're dead. But their families deserve their tags. Will you look?", [
            opt("I'll bring them home.", [say("Bram took the ruins road. Isolde went north-east. Kett… Kett always went where no one else would."), act(() => Q().start('sq_patrol'))]),
            opt('Not now.', []),
          ]),
        ];
        return [ask(U.pick(["Need something, wanderer?", "Report.", "Stay low. Keep moving."]), [
          opt("Any advice for the road?", [say("Beetles charge in straight lines. Step aside. Worms hide in the ground; wait for them to surface. Wraiths blink behind you, so keep turning."), say("And the golems… just don't stand where they're about to slam.")]),
          opt("Can I rest here?", [say("The bedroll by the fire is yours. Sleep with your boots on.")]),
          opt('Goodbye.', []),
        ])];
      },
    },
    sprocket: {
      name: 'Sprocket', title: 'Goblin Tinkerer', voice: 1.75,
      look: { species: 'goblin', skin: '#7cb342', hair: '#e07a2a', hairStyle: 'spiky', top: '#6a5a3a', apron: '#4a3a2a', legs: '#3a2a1a', helm: 'goggles', helmCol: '#5a4a2a', gloves: '#3a3a4a' },
      portrait: { species: 'goblin', skin: '#7cb342', hair: { style: 'spiky', color: '#e07a2a' }, hat: 'cap', hatColor: '#5a4a2a', clothes: '#6a5a3a', expression: 'happy', accessory: 'glasses', age: 'young', bg: '#5a3a1a' },
      barks: ['*BANG* …that was supposed to happen.', 'Needs more boom.', 'Mama Grizz says hi! Probably.'],
      talk() {
        if (Q().at('sq_moths', 1)) return [say("MOTH DUST! It sparkles! It's warm! It smells like... birthdays?"), say("Give me the lantern. Hold still. *fwip* *clink* *hiss*... There! Dust-coated wick. Burns slower, glows brighter. The Hollowing will take much longer to reach you now."), act(() => { Q().advance('sq_moths'); Game.setFlag('lantern2'); Game.toast('Lantern upgraded: the Hollowing builds 40% slower', '#ffd34a'); })];
        if (Q().status('sq_moths') === 'available') return [
          say("Psst. Psst! Is that Maren's lantern? The one that pushes back the grey? Can I touch it? I won't touch it."),
          ask("The scouts say there are moths past the gate, big ones, that eat light. Their dust might make your lantern burn longer. Bring me four pinches?", [
            opt("Moth dust. Got it.", [say("Hit them before they hit your lantern! They put it out!"), act(() => Q().start('sq_moths'))]),
            opt("Show me your wares.", [shop('sprocket')]),
          ]),
        ];
        if (Q().status('sq_cores') === 'available') return [
          say("Oh! A customer! Or a test subject! Either is good!"),
          say("I'm Sprocket. Mossbottom clan. Mama Grizz's cousin's nephew's… something. I build things. Mostly crossbows. Mostly they work."),
          ask("I'm making the GREATEST crossbow ever. It needs fire inside. Bring me five Cinder Cores from the ash creatures?", [
            opt("Five Cinder Cores. Sure.", [say("Golems drop the most. Imps and beetles sometimes. Worms too, if you can catch one."), act(() => Q().start('sq_cores'))]),
            opt("What are you selling?", [shop('sprocket')]),
          ]),
        ];
        if (Q().at('sq_cores', 1)) return [say("CORES! Five! Hot! Look at them glow!"), say("*clank* *clank* *whirr* …*BOOM*. Perfect. The Boom-Bow! Bolts go in, booms come out. Please aim it away from me."), act(() => Q().advance('sq_cores'))];
        return [ask(U.pick(["Need gear? I have gear!", "Careful, that one's still warm.", "Want to see something explode?"]), [
          opt("Show me your wares.", [shop('sprocket')]),
          opt('Goodbye.', [say("Bye! Mind the sparks!")]),
        ])];
      },
    },
    scout: {
      name: 'Ashwatch Scout', title: 'Scout', voice: 1.0,
      look: { skin: '#e0b088', hair: '#5a3a20', top: '#3a5a3a', legs: '#3a3024', boots: '#241a10', helm: 'hood', helmCol: '#2e4a30' },
      portrait: { species: 'human', skin: '#e0b088', hat: 'hood', hatColor: '#2e4a30', clothes: '#3a5a3a', expression: 'neutral', bg: '#3a2a1a' },
      barks: ['Quiet tonight. Too quiet.', 'I miss the green.', 'Captain says we hold. So we hold.'],
      talk() { return [NPCS.say(U.pick(["The ash gets in everything. My boots, my bread, my dreams.", "Saw a beetle charge a golem once. The golem won.", "The Gate glows at night. Pink. Like something's breathing behind it."]))]; },
    },
    scout2: {
      name: 'Ashwatch Scout', title: 'Scout', voice: 1.2,
      look: { skin: '#a8704a', hair: '#1a1a1a', hairStyle: 'bun', top: '#3a5a3a', legs: '#3a3024', boots: '#241a10', cape: '#2e4a30' },
      portrait: { species: 'human', skin: '#a8704a', hair: { style: 'bun', color: '#1a1a1a' }, clothes: '#3a5a3a', expression: 'neutral', bg: '#3a2a1a' },
      barks: ['Stay sharp.', 'Watch the lava. It watches back.'],
      talk() { return [NPCS.say(U.pick(["If you see something with a crown, run. That's an order. Well, advice.", "Sprocket's crossbows are great. When they don't explode. Usually they explode.", "Captain Veyra hasn't slept in three days."]))]; },
    },
    villager1: {
      name: 'Mira', title: 'Villager', voice: 1.2,
      look: { skin: '#f0c8a0', hair: '#8a3a2a', hairStyle: 'long', top: '#3a9a7a', legs: '#5a4a3a' },
      portrait: { species: 'human', skin: '#f0c8a0', hair: { style: 'long', color: '#8a3a2a' }, clothes: '#3a9a7a', expression: 'happy', bg: '#3a6a5a' },
      barks: ['Lovely day!', 'Have you tried the stew?', 'The cherry trees are blooming!'],
      talk() { if (Quests.at('sq_audience', 0) && !Quests.objDone('sq_audience', 'invite_villager1')) return [NPCS.me("Fizzwick is playing his new ballad at the Goblin Tavern tonight. You should come!"), NPCS.say("Fizzwick? Oh, I adore his songs! Even the one about the soup. I'll be there!"), NPCS.act(() => Quests.emit('interact', 'invite_villager1'))]; return [say(U.pick(["The goblins? Oh, they're dears. Bogwort taught me to make dumplings.", "Watch out for the slimes past the north gate. They're sticky.", "Some nights you can see the floating isles glow."]))]; },
    },
    villager2: {
      name: 'Old Fennick', title: 'Villager', voice: 0.7,
      look: { skin: '#d8a880', hair: '#a8a8b0', hairStyle: 'bald', top: '#8a6a4a', legs: '#4a3a2a', beard: '#d0d0d8' },
      portrait: { species: 'human', skin: '#d8a880', hair: { style: 'bald', color: '#a8a8b0' }, beard: 'long', beardColor: '#d0d0d8', clothes: '#8a6a4a', expression: 'neutral', age: 'old', bg: '#5a4a3a' },
      barks: ['Back in my day…', 'Hmph.', 'Kids these days and their swords.'],
      talk() { if (Quests.at('sq_audience', 0) && !Quests.objDone('sq_audience', 'invite_villager2')) return [NPCS.me("Fizzwick is playing his new ballad at the Goblin Tavern tonight. You should come!"), NPCS.say("Music? Hmph. …Will there be free grog? …Fine. I'll come. But I won't enjoy it."), NPCS.act(() => Quests.emit('interact', 'invite_villager2'))]; return [say(U.pick(["In my day the Hearthflame burned so tall you could see it from the hills.", "There's old ruins in the forest. Older than the village. Older than me, even!", "Don't trust a Rotfang. Do trust a Mossbottom. Simple rule."]))]; },
    },
    // =================================================== GREYFALL (Chapter 5)
    wren: {
      name: 'Corporal Wren', title: 'Ashwatch Vanguard', voice: 1.1,
      look: { skin: '#e0b088', hair: '#8a3a1a', hairStyle: 'ponytail', top: '#3a5a3a', topTrim: '#c4a04a', legs: '#3a3024', boots: '#241a10', helm: 'hood', helmCol: '#2e4a30', gloves: '#5a3a24', belt: '#2a1a10' },
      portrait: { species: 'human', skin: '#e0b088', hair: { style: 'ponytail', color: '#8a3a1a' }, hat: 'hood', hatColor: '#2e4a30', clothes: '#3a5a3a', clothesTrim: '#c4a04a', expression: 'surprised', accessory: 'scar', eyes: '#6a8a3a', bg: '#3a3a44' },
      barks: ['Stay near the fire.', 'Don\'t let the light go out.', 'Twelve of us came through. Twelve.'],
      talk() {
        if (Q().at('mq5', 1)) return [
          say("Light! Real, warm light! Stay back, I don't know if you're... no. No, you're real. Your lantern is real."),
          say("Corporal Wren, Ashwatch vanguard. Twelve of us came through the gate after it opened. The grey got the other eleven."),
          me("What happened to them?"),
          say("The cold here isn't weather. It's the Hollowing itself. Stay out of the light too long and it gets inside you: your color goes, then your strength, then you."),
          say("I've lived by hopping between the old ember braziers. Kindle one with your lantern and it'll keep you warm. They remember you, too. If you fall, you'll wake at the last one you lit."),
          say("There are three great Ember Beacons around the old city. When they burned, nothing Hollow could stand near them. Light them, and I think the seal on the keep to the north will break."),
          say("Be ready when you kindle one. The Hollow will come running to put it out."),
          act(() => Q().advance('mq5')),
        ];
        if (Q().at('sq_kindle', 1)) return [say("I can see them from here: little lights all across Greyfall, like a road home. The next scouts won't have to do what I did."), say("Here. My mother's amulet. It's warm, always. I think you need it more than I do."), act(() => Q().advance('sq_kindle'))];
        if (Q().status('sq_kindle') === 'available' && Q().stage('mq5') >= 2) return [
          say("Every brazier you light is one more place a scout can survive. There must be half a dozen still standing out there."),
          ask("Light them for me? For the ones who come after?", [
            opt("I'll light the way.", [say("Watch the ruins. Husks wander between them, and they don't like fire."), act(() => Q().start('sq_kindle'))]),
            opt('Not now.', []),
          ]),
        ];
        return [ask(U.pick(["Keep your lantern lit.", "Anything I can tell you?", "You're still in color. Good."]), [
          opt("How do I survive out here?", [say("Watch the Hollowing meter. Light pushes it back: braziers, campfires, the beacons. Moths will try to snuff your lantern; kill them fast."), say("When it fills, the grey starts eating at you. Don't let it fill.")]),
          opt("What is this place?", [say("Cinderhold. A city, once. Look at the stonework. It's older than Emberwick, and grander. Whoever lived here had a fire like ours.")]),
          opt('Goodbye.', [say("Walk in the light.")]),
        ])];
      },
    },
    pell: {
      name: 'Archivist Pell', title: 'Ghost of Cinderhold', voice: 0.75,
      look: { skin: '#c8d0e8', hair: '#e8ecf8', hairStyle: 'long', top: '#8a94b8', legs: '#6a7498', boots: '#4a5478', beard: '#e8ecf8', hat: 'hood', hatCol: '#7a84a8' },
      portrait: { species: 'human', skin: '#c8d0e8', hair: { style: 'long', color: '#e8ecf8' }, beard: 'long', beardColor: '#e8ecf8', hat: 'hood', hatColor: '#7a84a8', clothes: '#8a94b8', expression: 'sad', age: 'old', eyes: '#e8f0ff', bg: '#2a2e4a' },
      barks: ['...remember...', 'So many names.', 'The ink has faded.'],
      talk() {
        if (Q().at('sq_names', 1)) return [
          say("You found them. Let me see... Ilsa the baker. Doran and Tamsin, twins. Old Hobbe, who swept the steps of this very library. Little Fen."),
          say("I wrote every name in Cinderhold into my books once. The grey ate the ink. But now they are spoken again, by someone warm."),
          say("They can rest. Thank you. Take this. It belonged to my wife. She would have liked you."),
          act(() => Q().advance('sq_names')),
        ];
        if (Q().status('sq_names') === 'available') return [
          say("A visitor? With a flame? ...Forgive me. I have not seen color in two hundred years. I am Pell. I kept the archives of Cinderhold."),
          say("The grey ones you see shambling through the streets... they were my neighbours. The baker. The smith's children. They carry lockets with their names inside, as we all did."),
          ask("If you could bring me their lockets, I would speak the names aloud. A name remembered is a soul at rest.", [
            opt("I'll bring you their names.", [say("Five would be a mercy. Be gentle, if you can. They do not know what they do."), act(() => Q().start('sq_names'))]),
            opt('Not now.', [say("I have time. So much time.")]),
          ]),
        ];
        return [ask(U.pick(["Ask, and I will remember what I can.", "The library is quiet. It is always quiet now.", "Your flame... it is the old flame. I would know it anywhere."]), [
          opt("What happened to Cinderhold?", [say("A frost came. Not snow. Something hungrier. Our Hearthflame held it back, until the night the Hearth-keepers took the flame and fled south."), say("King Aldric waited for them to return with help. He is still waiting.")]),
          opt("Who were the Hearth-keepers?", [say("Stewards of the flame. Good people, I always thought. One of them was named Maren. A common name, then.")]),
          opt('Goodbye.', [say("Remember us.")]),
        ])];
      },
    },
    morrow: {
      name: 'Sir Morrow', title: 'The Grey Knight', voice: 0.55,
      look: { skin: '#9a98a4', hair: '#c8c8d4', hairStyle: 'long', top: '#7a7a8a', plate: true, legs: '#5a5a6a', boots: '#3a3a48', helm: 'helm', helmCol: '#8a8a9a', cape: '#5a2a32' },
      portrait: { species: 'human', skin: '#a8a6b2', hair: { style: 'long', color: '#d8d8e4' }, beard: 'full', beardColor: '#d8d8e4', hat: 'helm', hatColor: '#8a8a9a', clothes: '#7a7a8a', clothesTrim: '#c8c8e0', expression: 'sad', age: 'old', eyes: '#e8e8ff', accessory: 'scar', bg: '#2a2a3a' },
      barks: [],
      talk() { return [say('...')]; },
    },
    // =================================================== COPPERGULCH
    tamsin: {
      name: 'Marshal Tamsin', title: 'Coppergulch Lawkeeper', voice: 0.95,
      look: { skin: '#c88a60', hair: '#6a2a1a', hairStyle: 'ponytail', top: '#5a3a24', topTrim: '#ffd34a', legs: '#3a3024', boots: '#2a1a10', hat: 'cowboy', hatCol: '#7a5a3a', hatBand: '#3a2414', cape: '#8a5a2a', gloves: '#3a2418', belt: '#2a1a10' },
      portrait: { species: 'human', skin: '#c88a60', hair: { style: 'ponytail', color: '#6a2a1a' }, hat: 'cowboy', hatColor: '#7a5a3a', clothes: '#5a3a24', clothesTrim: '#ffd34a', expression: 'neutral', accessory: 'scar', eyes: '#5a8a4a', bg: '#7a3a1a' },
      barks: ['Keep your blade sheathed in town.', 'Quiet day. I hate quiet days.', 'Sal is out there somewhere. Watching.'],
      talk() {
        if (Q().status('sq_claim') === 'available') return [
          say("You're new. I'm Tamsin, marshal of Coppergulch. Such as it is."),
          say("We dig gold here, and the gold digs up trouble. A gang of claim jumpers has been raiding the diggings out west. Their boss calls herself Snake-Eye Sal."),
          say("Last week they hit Hargan's camp and walked off with his claim deed. Without it, any crook with a pen can file on his mine."),
          ask("I've got one deputy, and he's asleep. Want the job?", [
            opt("I'll run them out.", [say("Their camp is in the western canyon, past the cactus flats. Sal wears a black hat and fights dirty. Her knife is poisoned, so carry an antidote."), say("Bring the deed back to Hargan. He's at the mine office, north end of town."), act(() => Q().start('sq_claim'))]),
            opt('Not right now.', [say("Suit yourself. Sal won't be going anywhere.")]),
          ]),
        ];
        if (Q().isActive('sq_claim') && Q().stage('sq_claim') === 0) return [say("Claim jumpers are camped in the western canyon. Watch for the ones with crossbows up on the rocks."), say("And Sal... she'll come at you fast. Step aside when she lunges, and she'll run straight into the rocks.")];
        if (Q().at('sq_claim', 1)) return [say("Sal's done? Ha! Take that deed to Hargan before it grows legs again.")];
        return [ask(U.pick(["Marshal's office. What do you need?", "Trouble?", "Coppergulch is calm today. I don't trust it."]), [
          opt("Tell me about Coppergulch.", [say("A mining town built in a canyon full of gold. Humans dig, goblins dig, and everyone drinks at Ma Brindle's."), say("And underneath it all is the Coliseum. Half the town's money goes through that place.")]),
          opt("Tell me about the Coliseum.", [say("The goblins built it in an old mine cavern. Fights every night. Gizmo Goldtooth runs the show."), say("It's legal, mostly. Nobody dies, mostly. The healers are good. Go see for yourself. The stairs are by the plaza.")]),
          opt('Goodbye.', []),
        ])];
      },
    },
    hargan: {
      name: 'Foreman Hargan', title: 'Mine Foreman', voice: 0.7,
      look: { skin: '#d8a070', hair: '#8a5a2a', hairStyle: 'short', top: '#6a5a4a', legs: '#4a3a2a', boots: '#2a1a10', helm: 'cap', helmCol: '#e0b030', beard: '#8a5a2a', gloves: '#5a3a1a', belt: '#3a2414' },
      portrait: { species: 'human', skin: '#d8a070', hair: { style: 'short', color: '#8a5a2a' }, beard: 'full', beardColor: '#a86a2a', hat: 'cap', hatColor: '#e0b030', clothes: '#6a5a4a', expression: 'neutral', age: 'old', bg: '#5a4a2a' },
      barks: ['Gold doesn\'t dig itself.', 'Mind the carts!', 'Back in my day, we dug with our teeth.'],
      talk() {
        if (Q().at('sq_claim', 1)) return [
          me("Snake-Eye Sal won't be jumping any more claims. Here's your deed."),
          say("...My deed. My granddad's signature, right there at the bottom. I thought I'd never see it again."),
          say("You've saved this mine, friend. And the forty families who work it. Here. Sal's knife. I reckon you earned it more than she did."),
          act(() => Q().advance('sq_claim')),
        ];
        if (Q().status('sq_goldfever') === 'available' && Q().isDone('sq_claim')) return [
          say("With the claim back, I've got miners to pay and no ore to pay 'em with. The jumpers scared everyone off the good veins."),
          ask("The richest gold glitters in the canyon walls. Bring me five chunks of gold ore and I'll make it worth your while?", [
            opt("Five gold ore. On it.", [say("Hit the glittering rocks with your weapon until they crack. Watch the scorpions. They love the warm stone."), act(() => Q().start('sq_goldfever'))]),
            opt('Maybe later.', []),
          ]),
        ];
        if (Q().at('sq_goldfever', 1)) return [say("Look at that shine! Ha! The miners eat tonight."), say("Here, take this. My lucky nugget. Never found a bad vein while I wore it."), act(() => Q().advance('sq_goldfever'))];
        return [ask(U.pick(["Need something? I'm busy. Always busy.", "Watch your step. Those rails bite.", "You looking for work?"]), [
          opt("What's down the mine?", [say("Gold, rock and a lot of very angry scorpions. The main shaft collapsed last spring. We're digging around it.")]),
          opt("Where do I find gold?", [say("The glittering rocks along the canyon walls. Smack 'em till they crack. They grow back slowly. Don't ask me how.")]),
          opt('Goodbye.', []),
        ])];
      },
    },
    dorn: {
      name: 'Dorn Copperbeard', title: 'Weaponsmith', voice: 0.65,
      look: { skin: '#e0a878', hair: '#c4602a', hairStyle: 'bald', top: '#4a3a3a', apron: '#6a4424', legs: '#3a2a2a', boots: '#2a1a10', beard: '#c4602a', gloves: '#3a2418' },
      portrait: { species: 'human', skin: '#e0a878', hair: { style: 'bald', color: '#c4602a' }, beard: 'long', beardColor: '#d4702a', clothes: '#4a3a3a', clothesTrim: '#6a4424', expression: 'happy', bg: '#7a2a1a' },
      barks: ['*CLANG* *CLANG*', 'Steel sings in the heat.', 'Need an edge? I sell edges.'],
      talk() {
        return [ask(U.pick(["Copperbeard's Arms! Finest blades west of the Hearthflame.", "Back again? Good taste.", "What'll it be? Something sharp?"]), [
          opt("Show me your weapons.", [shop('dorn')]),
          opt("Why 'Copperbeard'?", [say("Because my beard is copper. I'm a smith, not a poet."), say("Fine, I'll tell you. I once dunked my whole head in molten copper on a bet. Lost the bet. Kept the beard.")]),
          opt('Goodbye.', [say('Keep it sharp!')]),
        ])];
      },
    },
    ottilie: {
      name: 'Ottilie Brannoc', title: 'Armorer', voice: 1.05,
      look: { skin: '#a8704a', hair: '#1a1a1a', hairStyle: 'bun', top: '#5a5a6a', topTrim: '#c4a04a', legs: '#3a3a4a', boots: '#2a2a3a', apron: '#7a5a3a', gloves: '#4a4a5a', plate: true },
      portrait: { species: 'human', skin: '#a8704a', hair: { style: 'bun', color: '#1a1a1a' }, clothes: '#5a5a6a', clothesTrim: '#c4a04a', expression: 'neutral', accessory: 'earring', bg: '#3a4a5a' },
      barks: ['A dent is a story. A hole is a funeral.', 'Arms up. Let me see the fit.', 'Gladiators pay double. They also come back for repairs.'],
      talk() {
        return [ask(U.pick(["Brannoc Armory. Let's keep your insides on the inside.", "Need protection? I'm the best in the canyon.", "Arena fighter? I can tell by the bruises."]), [
          opt("Show me your armor.", [shop('ottilie')]),
          opt("What's Gladiator armor?", [say("Coliseum style. Red leather, bronze plates, lots of shine for the crowd. It's tougher than it looks."), say("Win a few cups and Gizmo might give you some for free. Or buy it from me. I'd prefer that.")]),
          opt('Goodbye.', []),
        ])];
      },
    },
    brindle: {
      name: 'Ma Brindle', title: 'Saloon Keeper', voice: 0.85,
      look: { skin: '#e8b890', hair: '#c8c8d8', hairStyle: 'bun', top: '#8a2a3a', topTrim: '#f4ecd8', apron: '#f4ecd8', legs: '#4a2a3a', boots: '#2a1a1a' },
      portrait: { species: 'human', skin: '#e8b890', hair: { style: 'bun', color: '#d0d0e0' }, clothes: '#8a2a3a', clothesTrim: '#f4ecd8', expression: 'happy', age: 'old', accessory: 'earring', bg: '#7a3a2a' },
      barks: ['Chili\'s on!', 'Wipe your boots, sugar.', 'No brawling inside. Take it to the Coliseum.'],
      talk() {
        if (Q().status('sq_saloon') === 'available') return [
          say("Well aren't you a tall drink of water. Welcome to the Dusty Boot, sugar. Best chili in the canyon."),
          ask("Say, you look handy with that blade. My chili needs scorpion stingers, and my hunter ran off with a dancer from Emberwick. Bring me four?", [
            opt("Scorpion stingers. Got it.", [say("The cactus flats are crawling with 'em. Mind the tail. Bring a cactus juice. It'll cure the venom."), act(() => Q().start('sq_saloon'))]),
            opt("Just show me the menu.", [shop('saloon')]),
          ]),
        ];
        if (Q().at('sq_saloon', 1)) return [say("Ooh, they're still twitching! Perfect."), say("*sizzle* *chop* *BANG* ...there. Fire Chili, the real recipe. Have a few bowls on the house."), act(() => Q().advance('sq_saloon'))];
        return [ask(U.pick(["What'll it be, sugar?", "Pull up a stool.", "You look hungry. You always look hungry."]), [
          opt("What's on the menu?", [shop('saloon')]),
          opt("Any gossip?", [say(U.pick(["They say Gorgrath hasn't lost a fight in eleven years. They also say he cries at weddings.", "Madame Zelda read my palm once. Said I'd meet a tall stranger. Then you walked in. Spooky.", "Kesh the trader only comes through when the wind blows east. Buy something from him while he's here."]))]),
          opt('Goodbye.', [say("Come back hungry!")]),
        ])];
      },
    },
    zelda: {
      name: 'Madame Zelda', title: 'Goblin Fortune-Teller', voice: 1.35,
      look: { species: 'goblin', skin: '#7a9a5a', hair: '#1a1a1a', hairStyle: 'long', top: '#5a2a7a', topTrim: '#ffd34a', legs: '#3a1a4a', boots: '#2a1a2a', hat: 'turban', hatCol: '#8a3aa0', hatGem: '#3ae0ff', cape: '#3a1a5a' },
      portrait: { species: 'goblin', skin: '#7a9a5a', hair: { style: 'long', color: '#1a1a1a' }, hat: 'turban', hatColor: '#8a3aa0', clothes: '#5a2a7a', clothesTrim: '#ffd34a', expression: 'happy', accessory: 'earring', age: 'old', eyes: '#b46aff', bg: '#3a1a5a' },
      barks: ['The cards say... buy something.', 'Ooooh. Your aura is very... sweaty.', 'I foresee a customer!'],
      talk() {
        const pd = Game.pd;
        if (Q().status('sq_glimmer') === 'available') return [
          say("Ahhh. I knew you would come. I also knew you would trip on the doormat. You did."),
          say("I am Madame Zelda. Fortunes, curios, and enchantments. I can pour magic straight into a blade."),
          ask("...Except my crystal ball cracked when Gorgrath walked past it. Bring me three Cave Crystals, and I will empower your weapons for life.", [
            opt("Three Cave Crystals.", [say("They grow deep in the Rotfang Den, east of Emberwick's forest. Crack them with your weapon."), act(() => Q().start('sq_glimmer'))]),
            opt("Just show me your curios.", [shop('zelda')]),
          ]),
        ];
        if (Q().at('sq_glimmer', 1)) return [say("Ooooh, they sing! Listen. Hummmm."), say("*crackle* *FWOOM* My ball is whole again! Now I can empower your weapons. Bring gold, and a gem."), act(() => { Q().advance('sq_glimmer'); Game.setFlag('zelda_enchant'); })];
        const w = Game.weapon();
        const ench = Game.flag('zelda_enchant');
        const emp = w ? (w.emp || 0) : 0;
        const cost = 120 * (emp + 1);
        const opts = [opt("Show me your curios.", [shop('zelda')])];
        if (ench && w) {
          if (emp >= 3) opts.push(opt('Empower my weapon (maxed)', [say("That blade holds all the magic it can. Any more and it would sing opera.")]));
          else opts.push(opt(`Empower ${w.name} (+10% damage) · ${cost} gold + 1 gem`, [act(() => Game.empowerWeapon(cost))]));
        }
        opts.push(opt("Read my fortune.", [say(U.pick(["I see... a great champion. Standing in sand. Covered in sweat. Possibly yours.", "The cards say you will find gold. In a rock. That you hit. Very hard.", "Beware a man with a battleaxe and a broken heart.", "A crown of ash. Two moons. Wait, no, that's my lunch.", "You will pay me five gold. ...See? The cards never lie."]))]));
        opts.push(opt('Goodbye.', [say("I knew you'd say that.")]));
        return [ask(U.pick(["The spirits are restless today. Buying something will calm them.", "Welcome back. I saw you coming. Twice.", "Ah! My favorite customer. Don't tell the others."]), opts)];
      },
    },
    kesh: {
      name: 'Kesh the Trader', title: 'Caravan Merchant', voice: 0.9,
      look: { skin: '#8a5a3a', hair: '#1a1a1a', hairStyle: 'short', top: '#3a6a7a', topTrim: '#ffd34a', legs: '#4a3a2a', boots: '#2a1a10', helm: 'hood', helmCol: '#c4a070', cape: '#a86a3a', beard: '#1a1a1a' },
      portrait: { species: 'human', skin: '#8a5a3a', hair: { style: 'short', color: '#1a1a1a' }, beard: 'goatee', hat: 'hood', hatColor: '#c4a070', clothes: '#3a6a7a', clothesTrim: '#ffd34a', expression: 'happy', accessory: 'earring', bg: '#2a5a6a' },
      barks: ['Rare goods! Rarer prices!', 'From beyond the dunes!', 'Everything has a price. Even me.'],
      talk() {
        return [ask(U.pick(["Ah, a connoisseur! My caravan carries wonders from beyond the dunes.", "New stock arrived with the morning wind!", "For you, special price. Higher than usual. Because you are special."]), [
          opt("Show me your wonders.", [shop('kesh')]),
          opt("Where are you from?", [say("Everywhere! Nowhere! South, mostly. Past the Glass Dunes, where the sand is so hot it turns to mirrors.")]),
          opt('Goodbye.', [say("May the wind carry you to profit!")]),
        ])];
      },
    },
    gulch_miner: {
      name: 'Dusty Pete', title: 'Miner', voice: 0.8,
      look: { skin: '#d8a070', hair: '#3a2a1a', hairStyle: 'short', top: '#7a6a4a', legs: '#4a3a2a', boots: '#2a1a10', helm: 'cap', helmCol: '#c49a2a', beard: '#3a2a1a' },
      portrait: { species: 'human', skin: '#d8a070', hair: { style: 'short', color: '#3a2a1a' }, beard: 'mustache', hat: 'cap', hatColor: '#c49a2a', clothes: '#7a6a4a', expression: 'neutral', bg: '#6a4a2a' },
      barks: ['*cough* Dust.', 'Payday soon. Maybe.', 'I saw Ironjaw lift a minecart once. With his teeth.'],
      talk() { return [say(U.pick(["Twelve hours in the dark, and then the Coliseum all night. Best life there is.", "Bet my whole week's pay on Brugg once. Never again.", "Don't hit the glittering rocks near the carts. That's Hargan's. ...Actually, he won't notice."]))]; },
    },
    gulch_gob: {
      name: 'Knuckles', title: 'Goblin Prospector', voice: 1.5,
      look: { species: 'goblin', skin: '#8aa84a', hair: '#5a3a20', hairStyle: 'mohawk', top: '#4a5a6a', legs: '#3a2a1a', boots: '#2a1a10', helm: 'goggles', helmCol: '#5a4a2a', gloves: '#3a2a1a' },
      portrait: { species: 'goblin', skin: '#8aa84a', hair: { style: 'mohawk', color: '#5a3a20' }, clothes: '#4a5a6a', expression: 'happy', accessory: 'glasses', bg: '#4a5a3a' },
      barks: ['Shiny!', 'Dig dig dig dig.', 'Gorgrath is my hero!'],
      talk() { return [say(U.pick(["Mossbottoms? Never heard of 'em. We're Gulchgobs! We like gold and loud noises.", "Gizmo is my uncle's cousin's... boss. Everybody's boss, really.", "The crowd goes WILD when someone dodges at the last second. Try it!"]))]; },
    },
    gulch_kid: {
      name: 'Little Rook', title: 'Coliseum Fan', voice: 1.7,
      look: { skin: '#f0c8a0', hair: '#e0b040', hairStyle: 'spiky', top: '#c42a2a', legs: '#3a3a5a', boots: '#2a1a10' },
      portrait: { species: 'human', skin: '#f0c8a0', hair: { style: 'spiky', color: '#e0b040' }, clothes: '#c42a2a', expression: 'surprised', age: 'young', accessory: 'freckles', bg: '#7a2a2a' },
      barks: ['Are you a gladiator?!', 'WHOOSH! HYAH!', 'When I grow up I\'m gonna beat Gorgrath!'],
      talk() {
        if (Game.flag('arena_grand')) return [say("YOU BEAT GORGRATH! YOU'RE THE GRAND CHAMPION! Can I have your autograph? On my face? Please?")];
        if (Game.flag('arena_bronze')) return [say("I saw you fight! You were all WHOOSH and HYAH and the crowd went AAAAAH! Do it again!")];
        return [say(U.pick(["Have you been to the Coliseum? It's under the big skull arch! There's champions and fire and EVERYTHING!", "Brugg is the strongest. No, Ironjaw is. No, GORGRATH. Gorgrath beats everybody.", "My ma says I can't fight in the arena till I'm twelve. I'm nine and three-quarters."]))];
      },
    },
    // --------------------------------------------------- the Goblin Coliseum
    gizmo: {
      name: 'Gizmo Goldtooth', title: 'Ringmaster of the Coliseum', voice: 1.4,
      look: { species: 'goblin', skin: '#7cb342', hair: '#1a1a1a', hairStyle: 'short', top: '#a01a2a', topTrim: '#ffd34a', legs: '#1a1a2a', boots: '#1a1a1a', hat: 'feather', hatCol: '#1a1a2a', cape: '#6a0a1a', belt: '#ffd34a', gloves: '#f4ecd8' },
      portrait: { species: 'goblin', skin: '#7cb342', hair: { style: 'short', color: '#1a1a1a' }, hat: 'cowboy', hatColor: '#1a1a2a', clothes: '#a01a2a', clothesTrim: '#ffd34a', expression: 'happy', accessory: 'monocle', bg: '#5a0a1a' },
      barks: ['LAAADIES and GOBLINS!', 'Glory! Gold! GORE! ...light gore.', 'The crowd wants a show!'],
      talk() {
        const fin = (id, flag, line) => Q().at(id, 1) ? [say(line), act(() => Q().advance(id))] : null;
        const done = fin('sq_bronze', 'arena_bronze', "WHAT A DEBUT! Did you hear them? They were chanting your name! Well, they were chanting 'THE NEW ONE', but that's basically your name.") ||
          fin('sq_silver', 'arena_silver', "Sabine the Swift, DOWN! She's taken it well. She's sharpening her rapier and staring at a wall. Totally fine.") ||
          fin('sq_gold', 'arena_gold', "IRONJAW TOOK A STEP BACKWARDS! First time in his life! The bookies are weeping! I'm weeping! These are tears of PROFIT!") ||
          fin('sq_grand', 'arena_grand', "Ladies and goblins... the new GRAND CHAMPION OF THE GOBLIN COLISEUM! Here, the Champion's Glory. Melted down from Gorgrath's old trophies. He insisted.");
        if (done) return done;
        if (Q().status('sq_bronze') === 'available') return [
          say("WELL WELL WELL! Fresh meat! Fresh FIGHTER, I mean. Gizmo Goldtooth, ringmaster, showman, and owner of this lovely gold tooth. *ting*"),
          say("This is the Goblin Coliseum! Every night, fighters battle wave after wave of beasts and brutes. The crowd roars! The gold flows! Nobody dies! ...Mostly!"),
          say("Win a cup and you take home gold, tokens and a trophy. Lose and you wake up in the lobby with a headache and a story. Easy!"),
          ask("The Bronze Cup is perfect for a beginner. Brugg the Boulder is the champion. He's very big and very slow. Mostly slow. Want in?", [
            opt("Sign me up!", [say("THAT'S THE SPIRIT! Pay the entry fee whenever you're ready, then step through the gate. The crowd is waiting!"), act(() => Q().start('sq_bronze'))]),
            opt('Let me think about it.', [say("Think fast! Glory waits for no goblin!")]),
          ]),
        ];
        for (const q of ['sq_silver', 'sq_gold', 'sq_grand']) if (Q().status(q) === 'available' && Game.pd.level >= Q().DEFS[q].level - 2) return [say(q === 'sq_silver' ? "The crowd LOVES you! Time for the Silver Cup. Sabine the Swift is waiting. She lunges faster than you can blink, so don't blink." : q === 'sq_gold' ? "Gold Cup time! Golems! Knights! And IRONJAW, the goblin wall. He blocks everything you swing at his front. EVERYTHING." : "It's time. The Grand Melee. Five rounds, every champion, and at the end... Gorgrath the Undefeated. Eleven years. Three hundred wins. Are you ready?"), act(() => Q().start(q))];
        const cups = Arena.cupList();
        const opts = cups.map((c) => opt(c.label, [act(() => Arena.tryEnter(c.id))]));
        opts.push(opt('How does it work?', [say("Pay the fee, step into the sand, and survive every round! Beasts first, then brutes, then the CHAMPION."), say("Show off for the crowd! Dodge at the last second, string hits together, and don't get hit. The more hyped they are, the more tokens you earn."), say("Spend tokens with Brix, our quartermaster. Snaggle takes bets, if you're feeling lucky. And if you fall, the healers drag you out. No gold lost. Just pride.")]));
        opts.push(opt('Goodbye.', [say("Come back soon! The crowd misses you already!")]));
        return [ask(U.pick(["Ready to make some NOISE?", "The sand is raked! The crowd is drunk! Let's GO!", "Back for more glory?"]), opts)];
      },
    },
    snaggle: {
      name: 'Snaggle', title: 'Coliseum Bookie', voice: 1.6,
      look: { species: 'goblin', skin: '#9ab84a', hair: '#3a2a1a', hairStyle: 'short', top: '#3a6a3a', topTrim: '#ffd34a', legs: '#2a2a1a', boots: '#1a1a10', helm: 'cap', helmCol: '#2a8a4a' },
      portrait: { species: 'goblin', skin: '#9ab84a', hair: { style: 'short', color: '#3a2a1a' }, hat: 'cap', hatColor: '#2a8a4a', clothes: '#3a6a3a', clothesTrim: '#ffd34a', expression: 'happy', accessory: 'glasses', bg: '#2a4a2a' },
      barks: ['Odds! Get yer odds!', 'Smart money\'s on the champ.', 'Psst. Wanna bet?'],
      talk() {
        const pd = Game.pd;
        if (pd.arenaBet) return [say(`You've got ${pd.arenaBet} gold riding on your next cup. Win it and I pay double, or triple for the big ones. Lose it and... well, I buy a new hat.`)];
        const bet = (n) => opt(`Bet ${n} gold on myself`, [act(() => Arena.placeBet(n))]);
        return [ask(U.pick(["Snaggle's the name, odds are the game! Wanna bet on yourself?", "The smart money's on you. The rest is on the champion.", "Feeling lucky?"]), [
          bet(50), bet(150), bet(400),
          opt("How do bets work?", [say("You bet on yourself before a cup. Win the whole cup and I pay double. Win the Gold Cup or the Grand Melee and I pay TRIPLE."), say("Lose, and the gold's mine. One bet at a time. No refunds. No crying. Well, crying is allowed.")]),
          opt('No thanks.', [say("Your loss! Literally, if you lose.")]),
        ])];
      },
    },
    brix: {
      name: 'Brix', title: 'Coliseum Quartermaster', voice: 1.55,
      look: { species: 'goblin', skin: '#6a9a3a', hair: '#c4602a', hairStyle: 'spiky', top: '#6a5a3a', apron: '#4a3a2a', legs: '#3a2a1a', helm: 'goggles', helmCol: '#5a4a2a', gloves: '#3a3a4a' },
      portrait: { species: 'goblin', skin: '#6a9a3a', hair: { style: 'spiky', color: '#c4602a' }, hat: 'cap', hatColor: '#5a4a2a', clothes: '#6a5a3a', expression: 'neutral', accessory: 'glasses', bg: '#4a3a1a' },
      barks: ['Tokens only!', 'No gold. Tokens.', 'Fresh from the champions\' vault!'],
      talk() {
        return [ask(`Brix's Token Exchange. You've got ⚜ ${Game.pd.tokens || 0} tokens. Tokens only! No gold!`, [
          opt("Show me the goods.", [shop('brix')]),
          opt("How do I get tokens?", [say("Win cups. Win them stylishly. The crowd's hype turns into tokens. Bigger cups, bigger piles.")]),
          opt('Goodbye.', []),
        ])];
      },
    },
    brugg: {
      name: 'Brugg the Boulder', title: 'Former Bronze Champion', voice: 0.5,
      look: ENEMY_LOOK('champ_brugg'),
      portrait: { species: 'goblin', skin: '#6a8a3a', hair: { style: 'bald', color: '#1a1a1a' }, hat: 'helm', hatColor: '#6a5a4a', clothes: '#8a5a2a', expression: 'happy', accessory: 'warpaint', bg: '#6a3a1a' },
      barks: ['BRUGG LIKE YOU.', 'BRUGG TRAIN. SMASH ROCKS.', 'HUG?'],
      talk() { if (Game.map.id === 'greyfall') return [say(U.pick(["GIZMO SAY HERO NEED FRIENDS. BRUGG IS FRIEND. BRUGG GUARD CAMP.", "GREY THINGS COME. BRUGG SMASH GREY THINGS. EASY.", "BRUGG NOT LIKE GREY. BRUGG LIKE GREEN. GREEN IS BRUGG COLOR."]))]; return [say(U.pick(["YOU HIT BRUGG VERY HARD. BRUGG RESPECT. BRUGG ALSO HAVE HEADACHE.", "BRUGG TRAINING FOR REMATCH. BRUGG LIFT TWO ROCKS NOW. BIG ROCKS.", "BRUGG CLUB IS NAMED BOULDER-BREAKER. BRUGG SELL SPARE ONE TO BRIX. YOU BUY?"]))]; },
    },
    sabine: {
      name: 'Sabine the Swift', title: 'Former Silver Champion', voice: 1.15,
      look: ENEMY_LOOK('champ_sabine'),
      portrait: { species: 'human', skin: '#f0c8a0', hair: { style: 'ponytail', color: '#e8e0f0' }, clothes: '#2a4a9a', clothesTrim: '#e8e0f0', expression: 'angry', accessory: 'scar', eyes: '#6a8ad0', bg: '#1a2a5a' },
      barks: ['Again. From the top.', 'Footwork. It is always footwork.', 'Hmph.'],
      talk() { if (Game.map.id === 'greyfall') return [say(U.pick(["No crowd here. The footwork is the same. I will keep the camp safe. Go.", "These hounds are fast. I am faster.", "Gizmo sent us. He said the crowd needs its champion alive. Do not make him a liar."]))]; return [say(U.pick(["You won because I hit a wall. Twice. It will not happen a third time.", "I lunge, you step aside, I hit the wall. A humiliating dance. I have been practising stopping.", "...Fine. You were good. Do not make me say it again."]))]; },
    },
    ironjaw: {
      name: 'Ironjaw', title: 'Former Gold Champion', voice: 0.45,
      look: ENEMY_LOOK('champ_ironjaw'),
      portrait: { species: 'goblin', skin: '#5a7a3a', hair: { style: 'bald', color: '#1a1a1a' }, beard: 'full', beardColor: '#8a8a9a', hat: 'helm', hatColor: '#8a8a9a', clothes: '#7a7a8a', expression: 'neutral', bg: '#3a3a4a' },
      barks: ['...', 'Hm.', 'Still standing.'],
      talk() { if (Game.map.id === 'greyfall') return [say(U.pick(["...Nothing comes through this camp.", "Hm. Grey knights. Big shields. Go around them, like you did to me.", "Still standing."]))]; return [say(U.pick(["...You went around the shield. Nobody goes around the shield.", "I took a step back. My father took one step back in his whole life. He was falling off a cliff.", "Respect."]))]; },
    },
    gorgrath: {
      name: 'Gorgrath', title: 'Former Grand Champion', voice: 0.4,
      look: { species: 'goblin', skin: '#8a6a3a', hair: '#1a1a1a', hairStyle: 'bald', top: '#8a1a1a', topTrim: '#ffd34a', plate: true, legs: '#4a2a1a', boots: '#2a1a10', helm: 'helm', helmCol: '#c49a2a', helmTrim: '#e83a3a', cape: '#8a1a1a', beard: '#3a2a1a' },
      portrait: { species: 'goblin', skin: '#8a6a3a', hair: { style: 'bald', color: '#1a1a1a' }, beard: 'full', beardColor: '#3a2a1a', hat: 'helm', hatColor: '#c49a2a', clothes: '#8a1a1a', clothesTrim: '#ffd34a', expression: 'sad', accessory: 'scar', bg: '#5a1a1a' },
      barks: ['Eleven years...', 'The sand remembers.', 'Train hard, champion.'],
      talk() {
        if (Game.map.id === 'greyfall') {
          const day = Game.pd.day;
          if (Game.pd.flags.roarDay !== day) return [say("Champion. Eleven years in the sand taught me one thing: a warrior fights harder when someone roars for them."), say("So. *ROOOOAAAR*"), act(() => { Game.pd.flags.roarDay = day; Game.addBuff({ id: 'roar', name: "Gorgrath's Roar", dur: 300, dmgPct: 0.15, armor: 10 }); FX.shake(4, 0.3); GameAudio.play('bossRoar', { pitch: 0.9, vol: 0.5 }); })];
          return [say(U.pick(["Go. The crowd is waiting. Well. The grey is waiting. Same thing.", "One roar a day, champion. My throat is not what it was.", "If the Hollow King wants a fight, he will have to get past me first."]))];
        }
        return [say(U.pick(["Eleven years I held that title. I had forgotten what it feels like to lose. It feels... light. I think I needed it.", "Defend your title well, champion. One day someone will come to take it. Make them earn it.", "I am thinking of opening a bakery. Do not laugh. I make an excellent pie."]))]; },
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
      const types = ['sword', 'longsword', 'greatsword', 'dagger', 'axe', 'mace', 'spear', 'katana', 'warhammer', 'rapier', 'halberd', 'battleaxe', 'saber', 'scythe', 'trident', 'flail', 'glaive', 'claymore', 'scimitar', 'falchion', 'nodachi', 'estoc', 'kukri', 'maul', 'morningstar', 'pike', 'crossbow'];
      for (let i = 0; i < 8; i++) items.push(Items.genWeapon(L, { rng: () => rng.next(), type: types[Math.floor(rng.next() * types.length)], rarity: rng.next() < 0.25 ? 2 : rng.next() < 0.6 ? 1 : 0 }));
      for (let i = 0; i < 5; i++) items.push(Items.genArmor(L, { rng: () => rng.next(), rarity: rng.next() < 0.2 ? 2 : rng.next() < 0.6 ? 1 : 0 }));
      items.push(Items.genArmor(L, { slot: 'shield', rng: () => rng.next(), rarity: 1 }));
    } else if (id === 'quill') {
      ['potion_red', 'potion_red', 'potion_big_red', 'potion_blue', 'potion_green', 'potion_gold', 'apple', 'cheese'].forEach((k) => items.push(Items.make(k, 1)));
      const rng = new U.RNG('shopq' + Game.pd.day);
      for (let i = 0; i < 3; i++) items.push(Items.genTrinket(L, { rng: () => rng.next(), rarity: rng.next() < 0.3 ? 2 : 1 }));
      items.push(Items.genWeapon(L, { type: 'bow', rng: () => rng.next(), rarity: 1 }), Items.genWeapon(L, { type: 'longbow', rng: () => rng.next(), rarity: rng.next() < 0.3 ? 2 : 0 }));
    } else if (id === 'nettle') {
      ['potion_green', 'potion_green', 'potion_blue', 'potion_red', 'potion_gold'].forEach((k) => items.push(Items.make(k, 1)));
      const rng = new U.RNG('shopn' + Game.pd.day);
      for (let i = 0; i < 4; i++) items.push(Items.genWeapon(L, { type: i % 2 ? 'wand' : 'staff', rng: () => rng.next(), rarity: rng.next() < 0.3 ? 2 : 1 }));
    } else if (id === 'sprocket') {
      const rng = new U.RNG('shops' + Game.pd.day);
      for (let i = 0; i < 3; i++) items.push(Items.genWeapon(L, { type: U.pick(['crossbow', 'crossbow', 'flail', 'maul']), rng: () => rng.next(), rarity: rng.next() < 0.35 ? 2 : 1 }));
      for (let i = 0; i < 3; i++) items.push(Items.genArmor(L, { style: 'goblin', rng: () => rng.next(), rarity: rng.next() < 0.3 ? 2 : 1 }));
      ['potion_red', 'potion_red', 'potion_big_red', 'potion_blue'].forEach((k) => items.push(Items.make(k, 1)));
    } else if (id === 'tavern') {
      ['stew', 'grog', 'bread', 'meat', 'pie', 'cheese', 'apple', 'potion_red'].forEach((k) => items.push(Items.make(k, 1)));
    } else if (id === 'dorn') {
      const rng = new U.RNG('shopd' + Game.pd.day);
      const types = ['scimitar', 'kukri', 'battleaxe', 'saber', 'spear', 'halberd', 'trident', 'glaive', 'falchion', 'warhammer', 'rapier', 'crossbow', 'longbow', 'claymore', 'flail'];
      for (let i = 0; i < 9; i++) items.push(Items.genWeapon(L, { rng: () => rng.next(), type: types[Math.floor(rng.next() * types.length)], rarity: rng.next() < 0.3 ? 2 : rng.next() < 0.6 ? 1 : 0 }));
    } else if (id === 'ottilie') {
      const rng = new U.RNG('shopo' + Game.pd.day);
      for (let i = 0; i < 3; i++) items.push(Items.genArmor(L, { rng: () => rng.next(), style: 'gladiator', rarity: rng.next() < 0.3 ? 2 : 1 }));
      for (let i = 0; i < 6; i++) items.push(Items.genArmor(L, { rng: () => rng.next(), rarity: rng.next() < 0.25 ? 2 : rng.next() < 0.6 ? 1 : 0 }));
      items.push(Items.genArmor(L, { slot: 'shield', rng: () => rng.next(), rarity: rng.next() < 0.3 ? 2 : 1 }));
    } else if (id === 'saloon') {
      ['chili', 'cactus_juice', 'sarsaparilla', 'grog', 'meat', 'bread', 'potion_red', 'potion_red'].forEach((k) => items.push(Items.make(k, 1)));
    } else if (id === 'zelda') {
      ['potion_blue', 'potion_green', 'potion_gold', 'potion_big_red'].forEach((k) => items.push(Items.make(k, 1)));
      const rng = new U.RNG('shopz' + Game.pd.day);
      for (let i = 0; i < 4; i++) items.push(Items.genTrinket(L, { rng: () => rng.next(), rarity: rng.next() < 0.35 ? 3 : 2 }));
      items.push(Items.genWeapon(L, { type: rng.next() < 0.5 ? 'wand' : 'staff', rng: () => rng.next(), rarity: 2 }));
    } else if (id === 'kesh') {
      const rng = new U.RNG('shopk' + Game.pd.day);
      for (let i = 0; i < 3; i++) items.push(Items.genWeapon(L + 1, { rng: () => rng.next(), rarity: 3 }));
      for (let i = 0; i < 2; i++) items.push(Items.genArmor(L + 1, { rng: () => rng.next(), rarity: 3 }));
      items.push(Items.genTrinket(L + 1, { rng: () => rng.next(), rarity: 3 }));
      if (rng.next() < 0.5) { const u = Items.rollUnique(L); if (u) items.push(u); }
      items.forEach((it) => { it.value = Math.round(it.value * 1.4); });
    } else if (id === 'brix') {
      const tok = (it, n) => { it.tokenPrice = n; return it; };
      items.push(tok(Items.make('arena_elixir'), 6), tok(Items.make('potion_big_red'), 2), tok(Items.make('potion_gold'), 3));
      const rng = new U.RNG('shopb' + Game.pd.day);
      for (let i = 0; i < 3; i++) { const r = rng.next() < 0.3 ? 3 : 2; items.push(tok(Items.genArmor(L + 1, { rng: () => rng.next(), style: 'gladiator', rarity: r }), r === 3 ? 14 : 8)); }
      const F = Game.pd.flags;
      for (const [u, n, f] of [['bruggs_club', 15, 'arena_bronze'], ['crowdpleaser', 20, 'arena_bronze'], ['sabines_whisper', 30, 'arena_silver'], ['ironjaws_verdict', 40, 'arena_gold'], ['gorgraths_grudge', 60, 'arena_grand']]) if (F[f] && !F['bought_' + u]) items.push(tok(Items.makeUnique(u), n));
    }
    items.forEach((it) => { it.infinite = ['consumable'].includes(it.kind); });
    stock[id] = { day: Game.pd.day, items };
  }
  // drop a shop's cached stock (e.g. after unlocking new token rewards)
  function reset(id) { delete stock[id]; }
  function get(id) {
    if (!stock[id] || stock[id].day !== Game.pd.day) gen(id);
    return stock[id].items;
  }
  const names = { brenna: "Brenna's Forge", quill: "Quill's Curiosities", tavern: 'The Goblin Tavern', nettle: "Nettle's Hut", sprocket: "Sprocket's Workshop", dorn: "Copperbeard's Arms", ottilie: 'Brannoc Armory', saloon: 'The Dusty Boot Saloon', zelda: "Madame Zelda's Curios", kesh: "Kesh's Caravan", brix: "Brix's Token Exchange" };
  return { get, names, reset };
})();
