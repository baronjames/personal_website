/* The Wishlight Cards themselves, plus everything else that can turn up when Miri levels up. Numbers live here; magic.js does the waving about. */
(function () {
    'use strict';
    const WL = window.WL;
    /* n: numbers by level, 1 to 6 */
    WL.CARDS = {
        blossom: {name: 'The Blossom', short: 'Blossom', col: '#ff9ec6', deep: '#d9568c', pale: '#ffe4ef', icon: 'flower', costume: 'blossom', pal: 0, hair: '#ff9fc0', eyes: 'rose', start: true, wants: 'rain',
            kind: 'Petals swirl outwards and sting anything that sulks.', mood: 'Patient, kind, slightly vague. Has seen four hundred springs and cried at every one.',
            text: 'The first card Gran ever painted, and the only one that never tried to leave. When the diary flew open she simply stayed on her page and said “oh dear” very quietly.',
            say: ['“You’re holding the wand upside down, dear. No, no. It suits you.”', '“I count petals when I’m worried. I am on nine million and six.”', '“Your gran talked to me while she painted. Mostly about you, and you weren’t born yet.”'],
            up: ['Petals spiral out from you every couple of seconds.', 'More petals, and a little sharper.', 'The spiral reaches further.', 'Petals come more often.', 'Many more petals.', 'A storm of blossom. The Rain would love this.'],
            n: {dmg: [8, 10, 12, 15, 19, 25], many: [7, 8, 10, 11, 14, 17], reach: [2.7, 2.9, 3.4, 3.6, 3.9, 4.4], every: [1.9, 1.85, 1.8, 1.5, 1.45, 1.3]}},
        star: {name: 'The Star', short: 'Star', col: '#ffd45e', deep: '#e09a1f', pale: '#fff5cf', icon: 'bigstar', costume: 'idol', pal: 0, hair: '#ffd98a', eyes: 'amber', start: true, wants: 'moon',
            kind: 'Homing stars that burst into smaller, crosser stars.', mood: 'Loud, radiant, always first. Has never looked before leaping and sees no reason to begin.',
            text: 'She did leave, technically. She did one lap of the ceiling, waved at everybody, and came back because the others hadn’t seen her do it properly.',
            say: ['“Did you see that? Did you SEE that? I’ll do it again.”', '“People wish on me all the time. Mostly ponies. I am doing my best about the ponies.”', '“Being bright is easy. Being bright on the days you don’t feel like it, that’s the job.”'],
            up: ['A star chases the nearest Fuss and bursts.', 'Two stars at once.', 'Each burst throws more sparks.', 'Three stars at once.', 'Hotter stars, thrown faster.', 'Four stars, each a small firework. The Moon is watching.'],
            n: {dmg: [17, 19, 21, 24, 30, 37], many: [1, 2, 3, 3, 4, 5], bits: [3, 3, 5, 5, 6, 7], every: [1.5, 1.45, 1.4, 1.35, 1.15, 1.05]}},
        bell: {name: 'The Bell', short: 'Bell', col: '#ffc46b', deep: '#cf7f2f', pale: '#fff1d6', icon: 'bell', costume: 'carillon', pal: 0, hair: '#e2a860', eyes: 'cocoa', start: true, wants: 'bubble',
            kind: 'Rings of sound that push the whole crowd back.', mood: 'Punctual, proper, and hopeless at secrets, because she chimes when she’s excited.',
            text: 'The Bell was not going anywhere without a timetable. She stayed in the diary and has been ringing the quarter hours ever since, including at night, including when asked not to.',
            say: ['“It is four minutes past. I mention it only because it is.”', '“I rang once for somebody who was lost. They walked towards it all night. I’ve never told anyone I was scared too.”', '“You are never late to me. I start when you get here.”'],
            up: ['A chime rolls out and shoves everyone back.', 'A wider ring.', 'Every chime echoes once.', 'A louder, wider ring.', 'Chimes come more often.', 'Three rings, one after another. The Bubble hums along.'],
            n: {dmg: [13, 16, 18, 24, 28, 36], reach: [3.4, 4.0, 4.2, 4.9, 5.2, 5.8], rings: [1, 1, 2, 2, 2, 3], every: [3.0, 2.9, 2.8, 2.7, 2.3, 2.1]}},
        rain: {name: 'The Rain', short: 'Rain', col: '#74b9f5', deep: '#3672c4', pale: '#dcf0ff', icon: 'drop', costume: 'puddle', pal: 0, hair: '#7fb6ee', eyes: 'sky', stage: 'park', wants: 'blossom',
            kind: 'Small, devoted clouds that follow a crowd about and rain on it.', mood: 'Mischievous. Believes umbrellas are a challenge.',
            text: 'Found in Petalbrook Park, sitting on a cloud, dropping puddles on the ducks. The ducks were fine about it. The picnickers were not.',
            say: ['“You’re standing in my puddle. I made that puddle. Isn’t it good?”', '“Everybody runs inside. Nobody ever says hello first.”', '“If you ever need a cry I can cover for you. Nobody can tell, in the rain.”'],
            up: ['A little cloud rains on the nearest crowd.', 'Heavier rain.', 'Two clouds.', 'The clouds learn about lightning.', 'Three clouds.', 'A proper downpour. The Blossom looks thirsty.'],
            n: {dmg: [6, 8, 9, 11, 13, 17], many: [1, 1, 2, 2, 3, 3], reach: [1.45, 1.55, 1.6, 1.75, 1.8, 2.0], last: [3.6, 3.8, 4, 4.2, 4.4, 5], every: [4.6, 4.5, 4.4, 4.2, 4, 3.6]}},
        butterfly: {name: 'The Butterfly', short: 'Butterfly', col: '#8fa0ff', deep: '#4b4fc4', pale: '#e2e7ff', icon: 'butterfly', costume: 'monarch', pal: 0, hair: '#7f74c9', eyes: 'violet', stage: 'park', wants: 'dream',
            kind: 'Luminous butterflies that flit from one Fuss to the next.', mood: 'So shy that she arrives as four hundred butterflies, so nobody knows which one to look at.',
            text: 'It took all afternoon to seal The Butterfly, because every time somebody said something nice about her dress she dissolved.',
            say: ['“…”', '“You can look. If you like. Not for too long.”', '“I was a very plain caterpillar. I want you to know that. I was very plain, and it was all still in there.”'],
            up: ['Two butterflies seek out trouble.', 'Three butterflies.', 'Four, and quicker about it.', 'Their wings sting more.', 'Six butterflies.', 'Eight. The Dream would like to meet them.'],
            n: {dmg: [9, 11, 12, 17, 19, 24], many: [2, 3, 4, 4, 6, 8], speed: [6.5, 6.8, 7.6, 7.8, 8.2, 9]}},
        ribbon: {name: 'The Ribbon', short: 'Ribbon', col: '#ff8296', deep: '#c93758', pale: '#ffe0e5', icon: 'bow', costume: 'waltz', pal: 0, hair: '#e87fa8', eyes: 'ruby', stage: 'park', wants: 'mirror',
            kind: 'Enchanted ribbons that lash out, wrap up, and hold on.', mood: 'A prima ballerina with perfect posture and a long-standing feud with scissors.',
            text: 'She tied the whole of Petalbrook Park up in a bow and stood in the middle of it, waiting for somebody to notice that it was, in fact, a very good bow.',
            say: ['“Shoulders. Down. Better.”', '“I am not clingy. I am secure.”', '“Things come undone. That’s allowed. You just tie them again, and the second bow is always better.”'],
            up: ['A ribbon lashes out and tangles whoever it meets.', 'Longer, and tighter.', 'Two ribbons.', 'They hold on for longer.', 'Three ribbons.', 'Ribbons with ambition. The Mirror could double them.'],
            n: {dmg: [22, 27, 30, 37, 43, 56], many: [1, 1, 2, 2, 3, 4], reach: [4.6, 5.3, 5.6, 6, 6.4, 7], hold: [0.6, 0.8, 0.9, 1.3, 1.4, 1.7], every: [1.6, 1.55, 1.5, 1.4, 1.3, 1.12]}},
        mirror: {name: 'The Mirror', short: 'Mirror', col: '#b5c6e4', deep: '#6b7ea8', pale: '#f0f5ff', icon: 'gem', costume: 'rosewood', pal: 1, hair: '#f3ece6', eyes: 'silver', stage: 'school', wants: 'ribbon',
            kind: 'A reflection of you that copies every spell you cast.', mood: 'Quiet. Copies how you stand. Has never once been asked what she would like.',
            text: 'The Academy’s third-floor mirror had been showing people slightly better versions of themselves for a week before anyone complained, and then only because it wouldn’t do teachers.',
            say: ['“You’re holding the wand upside down, dear.” (She does all the voices.)', '“I know everybody’s face. I’m not certain about mine.”', '“You asked what I’d like. I’ve thought about it for eleven days. I would like a biscuit.”'],
            up: ['A reflection repeats your spells at part strength.', 'The reflection tries harder.', 'Harder still.', 'A second reflection.', 'Both of them improve.', 'You can hardly tell who’s who. The Ribbon would like to dance.'],
            n: {many: [1, 1, 1, 2, 2, 2], power: [0.35, 0.45, 0.55, 0.5, 0.6, 0.75], dmg: [14, 18, 24, 27, 34, 46]}},
        dream: {name: 'The Dream', short: 'Dream', col: '#b7a4f5', deep: '#6f58c9', pale: '#ece5ff', icon: 'zzz', costume: 'dream', pal: 0, hair: '#c3a2ec', eyes: 'violet', stage: 'school', wants: 'butterfly',
            kind: 'A drowsy patch of night where Fusses nod off.', mood: 'Asleep. Has been asleep since 1911. Got to four sheep.',
            text: 'The whole of Year Nine dozed off in double maths. This was not considered unusual until the desks began to snore.',
            say: ['“Zzz.”', '“Mm? No, you have it. I’ve another one here. Zzz.”', '“I made you a dream for tonight. It has the good bakery in it, and everybody you miss.”'],
            up: ['A field of stars settles; anything in it gets drowsy.', 'A bigger field.', 'It lasts longer, and sleep lands harder.', 'Bigger again.', 'Dreams come more often.', 'A whole night’s sleep. The Butterfly is a light sleeper.'],
            n: {dmg: [5, 6, 8, 10, 13, 17], reach: [2.3, 2.7, 2.8, 3.2, 3.4, 3.9], last: [4, 4.2, 5, 5.2, 5.5, 6.2], every: [6.4, 6.2, 6, 5.8, 4.9, 4.6]}},
        moon: {name: 'The Moon', short: 'Moon', col: '#c9cdf8', deep: '#6a68bd', pale: '#f3f3ff', icon: 'moon', costume: 'astronomer', pal: 3, hair: '#f3ece6', eyes: 'silver', stage: 'school', wants: 'star',
            kind: 'Crescents that circle you and swat things out of the air.', mood: 'Elegant, ancient, and very tired of people howling.',
            text: 'She parked herself above the Academy bell tower and would not set. It was a quarter to midnight for three days. The marching band got quite good.',
            say: ['“I pull the whole sea about twice a day. One does not like to make a fuss.”', '“I haven’t any light of my own, you know. I’m only passing it on. I used to mind.”', '“I’ll be up all night regardless. You may as well not worry alone.”'],
            up: ['Two crescents circle you.', 'Sharper crescents.', 'Three crescents.', 'A wider orbit.', 'Four crescents.', 'Five, and nothing gets through. The Star thinks she’s wonderful.'],
            n: {dmg: [11, 15, 16, 20, 23, 30], many: [2, 2, 3, 3, 4, 5], reach: [1.95, 2.0, 2.1, 2.5, 2.6, 2.8], speed: [2.7, 2.8, 2.9, 3.0, 3.1, 3.4]}},
        bubble: {name: 'The Bubble', short: 'Bubble', col: '#8fe4ea', deep: '#2f9fb8', pale: '#e0fbfb', icon: 'bubble', costume: 'pearl', pal: 0, hair: '#a9dff2', eyes: 'sea', stage: 'clouds', wants: 'bell',
            kind: 'Bubbles that scoop Fusses up, float them about, and pop.', mood: 'Giggles. Pops. Comes back. Giggles.',
            text: 'She had filled most of the Cloud Kingdom with bubbles and was starting on the rest. Asked why, she said “pop”, and then she said it again, eleven thousand times.',
            say: ['“Pop!”', '“I don’t mind popping. It’s only the ‘before’ that’s frightening. The ‘pop’ is lovely.”', '“Pop! …That one had a secret in it. It was that you’re my friend.”'],
            up: ['A bubble traps a Fuss, lifts it, and bursts.', 'Two bubbles.', 'Bigger pops.', 'Three bubbles.', 'They come quicker.', 'Four enormous bubbles. The Bell has perfect pitch for these.'],
            n: {dmg: [26, 30, 38, 44, 52, 68], many: [1, 2, 2, 3, 3, 4], reach: [1.5, 1.55, 1.9, 2.0, 2.1, 2.5], every: [2.6, 2.6, 2.5, 2.5, 2.1, 1.9]}},
        feather: {name: 'The Feather', short: 'Feather', col: '#fff0c4', deep: '#cf9f47', pale: '#fffaf0', icon: 'feather', costume: 'seraph', pal: 0, hair: '#ffd98a', eyes: 'sky', stage: 'clouds', wants: 'heart',
            kind: 'Quicker feet, and feathers that fly from your heels.', mood: 'Stern and splendid. Afraid of heights. Has told nobody.',
            text: 'The guardian of the Cloud Kingdom’s highest tower, which she had not left in some time, which she said was a matter of duty, while holding on to it with both hands.',
            say: ['“Do not look down. I mean, you may. I simply do not recommend it. I’m not looking at anything.”', '“Wings are only useful if you let go of the tower. I’m aware of that. Thank you.”', '“I jumped today. You weren’t looking. It’s all right, I shall do it again.”'],
            up: ['Move faster, and scatter feathers as you go.', 'More feathers.', 'Faster again.', 'Feathers pierce further.', 'Many more feathers.', 'Barely touching the ground. The Heart holds her hand.'],
            n: {dmg: [10, 12, 14, 18, 20, 27], many: [2, 3, 3, 4, 6, 8], speed: [0.06, 0.09, 0.14, 0.16, 0.2, 0.25], every: [1.15, 1.1, 1.05, 1, 0.9, 0.8]}},
        heart: {name: 'The Heart', short: 'Heart', col: '#ff7f9f', deep: '#cf2f5c', pale: '#ffe2ea', icon: 'heart', costume: 'heart', pal: 0, hair: '#ff9fc0', eyes: 'rose', stage: 'clouds', wants: 'feather',
            kind: 'Mends you, shields you, and softens hard feelings nearby.', mood: 'The last card Gran painted, and the only one she never gave a name to. Miri does.',
            text: 'She wasn’t angry. She’d been at the bottom of the box a long time and had started to think it was on purpose. All of this, the wishlight, the Fusses, the flying cards, was one small heart knocking.',
            say: ['“Is it all right if I just stay near you for a bit?”', '“Your gran ran out of paint. That’s all it was. She ran out of red and said ‘I’ll finish you tomorrow’.”', '“I’m finished now, I think. It wasn’t paint.”'],
            up: ['Every so often: a mend, a shield, and a soft pulse.', 'A thicker shield.', 'It comes around sooner.', 'A bigger mend.', 'The pulse reaches further.', 'Nearly unbreakable. The Feather would carry her anywhere.'],
            n: {heal: [3, 3, 4, 5, 6, 8], shield: [4, 5, 6, 7, 8, 11], reach: [2.8, 3.1, 3.4, 3.7, 4.4, 5.0], dmg: [22, 27, 34, 42, 54, 74], every: [4.4, 4.2, 3.8, 3.5, 3.2, 2.8]}}
    };
    WL.CARD_IDS = Object.keys(WL.CARDS); WL.MAX_CARD = 6; WL.CARD_SLOTS = 5; WL.TRINKET_SLOTS = 5;

    /* two full cards who like each other */
    WL.UNIONS = {
        garden: {name: 'Enchanted Garden', from: ['blossom', 'rain'], col: '#a6e08f', deep: '#4f9f5f', pale: '#effbe0', icon: 'clover', kind: 'Flowers bloom under every Fuss in sight. Some of them bloom for you.', hint: 'The Blossom has been looking at the sky a lot lately. She says it’s nothing.', text: 'It hadn’t rained on that page in forty years. The Blossom put out her hand and said “go on, then”, and it did.'},
        symphony: {name: 'Celestial Symphony', from: ['star', 'moon'], col: '#b9a5ff', deep: '#5a46b5', pale: '#f0eaff', icon: 'sun', kind: 'A small galaxy, yours, with regular showers of shooting stars.', hint: 'The Star keeps asking what the Moon is like. She asks very casually, at the top of her voice.', text: 'The Star did all her best tricks. The Moon said “again, please”. Nobody had ever said that before.'},
        festival: {name: 'Dreamwing Festival', from: ['butterfly', 'dream'], col: '#c79dff', deep: '#7a4fc9', pale: '#f4e8ff', icon: 'butterfly', kind: 'Hundreds of butterflies, asleep and flying, putting everything else to bed.', hint: 'The Butterfly is only brave in her sleep. Somebody ought to help with that.', text: 'In the dream, The Butterfly could dance in front of anyone. In the morning she found she still could.'},
        waltz: {name: 'Infinite Waltz', from: ['ribbon', 'mirror'], col: '#ffa0bd', deep: '#c4447a', pale: '#ffeaf1', icon: 'bow', kind: 'You, and you, and you, dancing with ribbons as long as the street.', hint: 'The Ribbon has never found a partner who could keep up. The Mirror always keeps up.', text: '“Follow my lead,” said The Ribbon. “I always do,” said The Mirror. “Then this time,” said The Ribbon, “I’ll follow yours.”'},
        carillon: {name: 'Crystal Carillon', from: ['bell', 'bubble'], col: '#9fe8dc', deep: '#3a9fa0', pale: '#e6fffa', icon: 'bubble', kind: 'A ring of crystal bubbles that pop in tune, one after another.', hint: 'Every bubble pops on its own note. The Bell has noticed. The Bell notices everything.', text: 'The Bell had a timetable. The Bubble ate it. It is the best concert either of them has ever given.'},
        promise: {name: 'Wings of Promise', from: ['feather', 'heart'], col: '#ffd9a8', deep: '#d97a4f', pale: '#fff5e6', icon: 'feather', kind: 'Great wings that beat, and mend, and catch you once if you fall.', hint: 'The Feather won’t say what she’s afraid of. The Heart already knows, and hasn’t mentioned it.', text: '“If I fall,” said The Feather. “Then I’ll be there,” said The Heart, who had never been anywhere before.'}
    };
    WL.unionOf = (a, b) => Object.keys(WL.UNIONS).find(k => WL.UNIONS[k].from.includes(a) && WL.UNIONS[k].from.includes(b));
    WL.unionFor = id => Object.keys(WL.UNIONS).find(k => WL.UNIONS[k].from.includes(id));

    /* small, useful, bottom of the satchel */
    WL.TRINKETS = {
        locket: {name: 'Star Locket', icon: 'bigstar', col: '#ffd76a', max: 5, kind: 'All magic is 10% stronger.', add: {might: 0.1}}, lace: {name: 'Gran’s Lace', icon: 'lace', col: '#fff0f6', max: 5, kind: 'Spells spread 9% wider.', add: {area: 0.09}}, musicbox: {name: 'Music Box', icon: 'note', col: '#ffb3d0', max: 5, kind: 'Spells come around 7% sooner.', add: {haste: 0.07}},
        slippers: {name: 'Quick Slippers', icon: 'shoe', col: '#ff9f9f', max: 5, kind: 'Run 6% faster. Twirl again sooner.', add: {speed: 0.06, twirl: 0.08}}, basket: {name: 'Picnic Basket', icon: 'berry', col: '#e8a86a', max: 5, kind: 'Gather wishdrops from 28% further away.', add: {magnet: 0.28}}, milk: {name: 'Strawberry Milk', icon: 'heart', col: '#ffb6c9', max: 5, kind: '+14 sparkle, and it slowly comes back.', add: {hp: 14, regen: 0.22}},
        clover: {name: 'Four-Leaf Clover', icon: 'clover', col: '#9fdc8f', max: 5, kind: 'Luckier drops. 4% more spells land twice as hard.', add: {luck: 0.14, crit: 0.04}, show: 'crit'}, bookmark: {name: 'Silver Bookmark', icon: 'page', col: '#c9d6f5', max: 5, kind: 'Learn 8% more from every wishdrop.', add: {growth: 0.08}}, hourglass: {name: 'Sugar Hourglass', icon: 'candy', col: '#ffd9ec', max: 5, kind: 'Lingering magic lasts 13% longer.', add: {last: 0.13}},
        bracelet: {name: 'Friendship Bracelet', icon: 'beads', col: '#c9a6ff', max: 2, rare: true, kind: 'One more petal, star, butterfly or bubble per spell.', add: {many: 1}}, parasol: {name: 'Pocket Parasol', icon: 'cloud', col: '#b4e4ff', max: 5, kind: 'Every bump hurts 1.5 less.', add: {armour: 1.5}}
    };

    /* sewn on for good, one at a time, with star candy */
    WL.CHARMS = {
        might: {name: 'Wand Charm', icon: 'bigstar', col: '#ffd76a', max: 5, cost: [60, 140, 280, 480, 800], kind: 'Magic is 5% stronger, always.', add: {might: 0.05}}, hp: {name: 'Heart Charm', icon: 'heart', col: '#ff8fae', max: 5, cost: [50, 110, 220, 380, 620], kind: '+10 sparkle to start with.', add: {hp: 10}}, haste: {name: 'Clock Charm', icon: 'clock', col: '#8fb8ff', max: 4, cost: [90, 200, 420, 760], kind: 'Spells come around 4% sooner.', add: {haste: 0.04}}, speed: {name: 'Shoe Charm', icon: 'shoe', col: '#ff9f9f', max: 3, cost: [70, 180, 380], kind: 'Run 4% faster.', add: {speed: 0.04}},
        magnet: {name: 'Basket Charm', icon: 'berry', col: '#e8a86a', max: 4, cost: [40, 90, 180, 340], kind: 'Gather from 15% further away.', add: {magnet: 0.15}}, area: {name: 'Lace Charm', icon: 'lace', col: '#ffe4f0', max: 3, cost: [90, 220, 460], kind: 'Spells spread 5% wider.', add: {area: 0.05}}, luck: {name: 'Clover Charm', icon: 'clover', col: '#9fdc8f', max: 3, cost: [80, 200, 420], kind: 'Better luck with drops and surprises.', add: {luck: 0.12}}, growth: {name: 'Book Charm', icon: 'page', col: '#c9d6f5', max: 4, cost: [70, 160, 320, 560], kind: 'Learn 4% faster.', add: {growth: 0.04}},
        regen: {name: 'Tea Charm', icon: 'drop', col: '#a9e4dc', max: 3, cost: [90, 210, 430], kind: 'Sparkle slowly comes back.', add: {regen: 0.15}}, wish: {name: 'Wishbone Charm', icon: 'twinkle', col: '#e4c9ff', max: 3, cost: [90, 210, 430], kind: 'The Grand Wish fills 10% quicker.', add: {wish: 0.1}}, shuffle: {name: 'Shuffle Charm', icon: 'swirl', col: '#ffc9e4', max: 4, cost: [60, 140, 300, 560], kind: 'One more reshuffle each adventure.', add: {shuffle: 1}}, notnow: {name: 'Not-Today Charm', icon: 'cross', col: '#d8c9e8', max: 3, cost: [80, 190, 400], kind: 'Send one choice away for the whole adventure.', add: {notnow: 1}},
        again: {name: 'Second-Try Charm', icon: 'feather', col: '#fff0c4', max: 1, cost: [900], kind: 'Once each adventure, get back up.', add: {again: 1}}
    };

    WL.DIFFS = {cosy: {name: 'Cosy', kind: 'For card collecting, dress-ups and a nice walk.', hp: 0.7, dmg: 0.45, many: 0.85, candy: 1}, sparkle: {name: 'Sparkle', kind: 'The proper story. It fusses back.', hp: 1, dmg: 1, many: 1, candy: 1.15}, starfall: {name: 'Starfall', kind: 'Everything is cross and there is more of it. Pays well.', hp: 1.45, dmg: 1.45, many: 1.25, candy: 1.7}};

    /* what the pet can learn */
    WL.PATHS = {
        guardian: {name: 'Guardian', icon: 'crown', col: '#9fc4ff', kind: 'Puts up shields, and once in a while a very brave paw.', lv: ['A 12-point shield every 16 seconds.', 'The shield is thicker.', 'It comes around sooner.', 'Mallow swats nearby shots out of the air.', 'Once per adventure, Mallow saves you from fainting.']},
        collector: {name: 'Collector', icon: 'candy', col: '#ffd76a', kind: 'Fetches wishdrops, sniffs out candy, keeps most of it.', lv: ['Fetches the furthest wishdrops.', 'Fetches quicker.', 'Finds star candy lying about.', 'Fetches in armfuls.', 'Digs up a gift, once per adventure.']},
        spellcaster: {name: 'Spellcaster', icon: 'twinkle', col: '#c9a6ff', kind: 'Has been reading your diary and learnt some things.', lv: ['Spits a small, sincere spark.', 'Two sparks.', 'Sparks burst.', 'Three sparks, faster.', 'Every sixth spark is enormous.']},
        healer: {name: 'Healer', icon: 'heart', col: '#ff9fbc', kind: 'Mends you with purring. It’s a real thing.', lv: ['Mends 3 every 8 seconds.', 'Mends more.', 'Purrs away slowness and stickiness.', 'Mends more often.', 'A big purr when you’re nearly out of sparkle.']},
        trickster: {name: 'Trickster', icon: 'swirl', col: '#ffb27f', kind: 'Pulls faces at Fusses until they chase the wrong person.', lv: ['A decoy Mallow draws a crowd.', 'The decoy pops, hard.', 'It comes around sooner.', 'Two decoys.', 'Decoys confuse the crowd for a moment.']}
    };
    WL.PATHCOST = [40, 90, 180, 320, 540];
})();
