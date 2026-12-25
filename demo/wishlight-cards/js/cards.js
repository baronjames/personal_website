/* The Wishlight Cards themselves, plus everything else that can turn up when Miri levels up. Numbers live here; magic.js does the waving about. */
(function () {
    'use strict';
    const WL = window.WL;
    /* n: numbers by level, 1 to 6. best: what a Legendary level adds for good, on top of being stronger. good: how she does at attack, guard and help, out of five.
     * Elements hit hardest, and two is the limit. Helpers mostly help: gives lists the numbers that are simply true while she's in your hand, and perks says so in words */
    WL.CARDS = {
        blossom: {name: 'The Blossom', short: 'Blossom', col: '#ff9ec6', deep: '#d9568c', pale: '#ffe4ef', icon: 'flower', costume: 'blossom', pal: 0, hair: '#ff9fc0', eyes: 'rose', start: true, wants: 'rain', good: [3, 1, 1],
            kind: 'Petals swirl outwards and sting anything that sulks.', mood: 'Patient, kind, slightly vague. Has seen four hundred springs and cried at every one.',
            text: 'The first card Gran ever painted, and the only one that never tried to leave. When the diary flew open she simply stayed on her page and said “oh dear” very quietly.',
            say: ['“You’re holding the wand upside down, dear. No, no. It suits you.”', '“I count petals when I’m worried. I am on nine million and six.”', '“Your gran talked to me while she painted. Mostly about you, and you weren’t born yet.”'],
            up: ['Petals spiral out from you every couple of seconds.', 'More petals, and a little sharper.', 'The spiral reaches further.', 'Petals come more often.', 'Many more petals.', 'A storm of blossom. The Rain would love this.'],
            best: {k: 'many', add: 4, say: 'four more petals'},
            n: {dmg: [8, 10, 12, 15, 19, 25], many: [7, 8, 10, 11, 14, 17], reach: [2.7, 2.9, 3.4, 3.6, 3.9, 4.4], every: [1.9, 1.85, 1.8, 1.5, 1.45, 1.3]}},
        star: {name: 'The Star', short: 'Star', col: '#ffd45e', deep: '#e09a1f', pale: '#fff5cf', icon: 'bigstar', costume: 'idol', pal: 0, hair: '#ffd98a', eyes: 'amber', start: true, wants: 'moon', good: [3, 1, 1],
            kind: 'Homing stars that burst into smaller, crosser stars.', mood: 'Loud, radiant, always first. Has never looked before leaping and sees no reason to begin.',
            text: 'She did leave, technically. She did one lap of the ceiling, waved at everybody, and came back because the others hadn’t seen her do it properly.',
            say: ['“Did you see that? Did you SEE that? I’ll do it again.”', '“People wish on me all the time. Mostly ponies. I am doing my best about the ponies.”', '“Being bright is easy. Being bright on the days you don’t feel like it, that’s the job.”'],
            up: ['A star chases the nearest Fuss and bursts.', 'Two stars at once.', 'Each burst throws more sparks.', 'Three stars at once.', 'Hotter stars, thrown faster.', 'Four stars, each a small firework. The Moon is watching.'],
            best: {k: 'many', add: 1, say: 'one more star'},
            n: {dmg: [17, 19, 21, 24, 30, 37], many: [1, 2, 3, 3, 4, 5], bits: [3, 3, 5, 5, 6, 7], every: [1.5, 1.45, 1.4, 1.35, 1.15, 1.05]}},
        bell: {name: 'The Bell', short: 'Bell', col: '#ffc46b', deep: '#cf7f2f', pale: '#fff1d6', icon: 'bell', costume: 'carillon', pal: 0, hair: '#e2a860', eyes: 'cocoa', start: true, wants: 'bubble', good: [3, 3, 1],
            kind: 'Rings of sound that push the whole crowd back.', mood: 'Punctual, proper, and hopeless at secrets, because she chimes when she’s excited.',
            text: 'The Bell was not going anywhere without a timetable. She stayed in the diary and has been ringing the quarter hours ever since, including at night, including when asked not to.',
            say: ['“It is four minutes past. I mention it only because it is.”', '“I rang once for somebody who was lost. They walked towards it all night. I’ve never told anyone I was scared too.”', '“You are never late to me. I start when you get here.”'],
            up: ['A chime rolls out and shoves everyone back.', 'A wider ring.', 'Every chime echoes once.', 'A louder, wider ring.', 'Chimes come more often.', 'Three rings, one after another. The Bubble hums along.'],
            best: {k: 'rings', add: 1, say: 'one more chime'},
            n: {dmg: [13, 16, 18, 24, 28, 36], reach: [3.4, 4.0, 4.2, 4.9, 5.2, 5.8], rings: [1, 1, 2, 2, 2, 3], every: [3.0, 2.9, 2.8, 2.7, 2.3, 2.1]}},
        rain: {name: 'The Rain', short: 'Rain', col: '#74b9f5', deep: '#3672c4', pale: '#dcf0ff', icon: 'drop', costume: 'puddle', pal: 0, hair: '#7fb6ee', eyes: 'sky', stage: 'park', wants: 'blossom', good: [4, 2, 1],
            kind: 'Small, devoted clouds that follow a crowd about and rain on it.', mood: 'Mischievous. Believes umbrellas are a challenge.',
            text: 'Found in Petalbrook Park, sitting on a cloud, dropping puddles on the ducks. The ducks were fine about it. The picnickers were not.',
            say: ['“You’re standing in my puddle. I made that puddle. Isn’t it good?”', '“Everybody runs inside. Nobody ever says hello first.”', '“If you ever need a cry I can cover for you. Nobody can tell, in the rain.”'],
            up: ['A little cloud rains on the nearest crowd.', 'Heavier rain.', 'Two clouds.', 'The clouds learn about lightning.', 'Three clouds.', 'A proper downpour. The Blossom looks thirsty.'],
            best: {k: 'many', add: 1, say: 'one more cloud'},
            n: {dmg: [6, 8, 9, 11, 13, 17], many: [1, 1, 2, 2, 3, 3], reach: [1.45, 1.55, 1.6, 1.75, 1.8, 2.0], last: [3.6, 3.8, 4, 4.2, 4.4, 5], every: [4.6, 4.5, 4.4, 4.2, 4, 3.6]}},
        butterfly: {name: 'The Butterfly', short: 'Butterfly', col: '#8fa0ff', deep: '#4b4fc4', pale: '#e2e7ff', icon: 'butterfly', costume: 'monarch', pal: 0, hair: '#7f74c9', eyes: 'violet', stage: 'park', wants: 'dream', good: [3, 1, 1],
            kind: 'Luminous butterflies that flit from one Fuss to the next.', mood: 'So shy that she arrives as four hundred butterflies, so nobody knows which one to look at.',
            text: 'It took all afternoon to seal The Butterfly, because every time somebody said something nice about her dress she dissolved.',
            say: ['“…”', '“You can look. If you like. Not for too long.”', '“I was a very plain caterpillar. I want you to know that. I was very plain, and it was all still in there.”'],
            up: ['Two butterflies seek out trouble.', 'Three butterflies.', 'Four, and quicker about it.', 'Their wings sting more.', 'Six butterflies.', 'Eight. The Dream would like to meet them.'],
            best: {k: 'many', add: 2, say: 'two more butterflies'},
            n: {dmg: [9, 11, 12, 17, 19, 24], many: [2, 3, 4, 4, 6, 8], speed: [6.5, 6.8, 7.6, 7.8, 8.2, 9]}},
        ribbon: {name: 'The Ribbon', short: 'Ribbon', col: '#ff8296', deep: '#c93758', pale: '#ffe0e5', icon: 'bow', costume: 'waltz', pal: 0, hair: '#e87fa8', eyes: 'ruby', stage: 'park', wants: 'mirror', good: [3, 2, 1],
            kind: 'Enchanted ribbons that lash out, wrap up, and hold on.', mood: 'A prima ballerina with perfect posture and a long-standing feud with scissors.',
            text: 'She tied the whole of Petalbrook Park up in a bow and stood in the middle of it, waiting for somebody to notice that it was, in fact, a very good bow.',
            say: ['“Shoulders. Down. Better.”', '“I am not clingy. I am secure.”', '“Things come undone. That’s allowed. You just tie them again, and the second bow is always better.”'],
            up: ['A ribbon lashes out and tangles whoever it meets.', 'Longer, and tighter.', 'Two ribbons.', 'They hold on for longer.', 'Three ribbons.', 'Ribbons with ambition. The Mirror could double them.'],
            best: {k: 'many', add: 1, say: 'one more ribbon'},
            n: {dmg: [22, 27, 30, 37, 43, 56], many: [1, 1, 2, 2, 3, 4], reach: [4.6, 5.3, 5.6, 6, 6.4, 7], hold: [0.6, 0.8, 0.9, 1.3, 1.4, 1.7], every: [1.6, 1.55, 1.5, 1.4, 1.3, 1.12]}},
        mirror: {name: 'The Mirror', short: 'Mirror', col: '#b5c6e4', deep: '#6b7ea8', pale: '#f0f5ff', icon: 'gem', costume: 'rosewood', pal: 1, hair: '#f3ece6', eyes: 'silver', stage: 'school', wants: 'ribbon', good: [2, 1, 4],
            kind: 'A reflection of you that copies every spell you cast.', mood: 'Quiet. Copies how you stand. Has never once been asked what she would like.',
            text: 'The Academy’s third-floor mirror had been showing people slightly better versions of themselves for a week before anyone complained, and then only because it wouldn’t do teachers.',
            say: ['“You’re holding the wand upside down, dear.” (She does all the voices.)', '“I know everybody’s face. I’m not certain about mine.”', '“You asked what I’d like. I’ve thought about it for eleven days. I would like a biscuit.”'],
            up: ['A reflection repeats your spells at part strength.', 'The reflection tries harder.', 'Harder still.', 'A second reflection.', 'Both of them improve.', 'You can hardly tell who’s who. The Ribbon would like to dance.'],
            best: {k: 'power', add: 0.15, say: 'better copies of every other spell'},
            n: {many: [1, 1, 1, 2, 2, 2], power: [0.35, 0.45, 0.55, 0.5, 0.6, 0.75], dmg: [14, 18, 24, 27, 34, 46]}},
        dream: {name: 'The Dream', short: 'Dream', col: '#b7a4f5', deep: '#6f58c9', pale: '#ece5ff', icon: 'zzz', costume: 'dream', pal: 0, hair: '#c3a2ec', eyes: 'violet', stage: 'school', wants: 'butterfly', good: [4, 4, 1],
            kind: 'A drowsy patch of night where Fusses nod off.', mood: 'Asleep. Has been asleep since 1911. Got to four sheep.',
            text: 'The whole of Year Nine dozed off in double maths. This was not considered unusual until the desks began to snore.',
            say: ['“Zzz.”', '“Mm? No, you have it. I’ve another one here. Zzz.”', '“I made you a dream for tonight. It has the good bakery in it, and everybody you miss.”'],
            up: ['A field of stars settles; anything in it gets drowsy.', 'A bigger field.', 'It lasts longer, and sleep lands harder.', 'Bigger again.', 'Dreams come more often.', 'A whole night’s sleep. The Butterfly is a light sleeper.'],
            best: {k: 'last', add: 2, say: 'dreams that last two seconds longer'},
            n: {dmg: [5, 6, 8, 10, 13, 17], reach: [2.3, 2.7, 2.8, 3.2, 3.4, 3.9], last: [4, 4.2, 5, 5.2, 5.5, 6.2], every: [6.4, 6.2, 6, 5.8, 4.9, 4.6]}},
        moon: {name: 'The Moon', short: 'Moon', col: '#c9cdf8', deep: '#6a68bd', pale: '#f3f3ff', icon: 'moon', costume: 'astronomer', pal: 3, hair: '#f3ece6', eyes: 'silver', stage: 'school', wants: 'star', good: [3, 4, 1],
            kind: 'Crescents that circle you and swat things out of the air.', mood: 'Elegant, ancient, and very tired of people howling.',
            text: 'She parked herself above the Academy bell tower and would not set. It was a quarter to midnight for three days. The marching band got quite good.',
            say: ['“I pull the whole sea about twice a day. One does not like to make a fuss.”', '“I haven’t any light of my own, you know. I’m only passing it on. I used to mind.”', '“I’ll be up all night regardless. You may as well not worry alone.”'],
            up: ['Two crescents circle you.', 'Sharper crescents.', 'Three crescents.', 'A wider orbit.', 'Four crescents.', 'Five, and nothing gets through. The Star thinks she’s wonderful.'],
            best: {k: 'many', add: 1, say: 'one more crescent'},
            n: {dmg: [11, 15, 16, 20, 23, 30], many: [2, 2, 3, 3, 4, 5], reach: [1.95, 2.0, 2.1, 2.5, 2.6, 2.8], speed: [2.7, 2.8, 2.9, 3.0, 3.1, 3.4]}},
        bubble: {name: 'The Bubble', short: 'Bubble', col: '#8fe4ea', deep: '#2f9fb8', pale: '#e0fbfb', icon: 'bubble', costume: 'pearl', pal: 0, hair: '#a9dff2', eyes: 'sea', stage: 'clouds', wants: 'bell', good: [3, 2, 1],
            kind: 'Bubbles that scoop Fusses up, float them about, and pop.', mood: 'Giggles. Pops. Comes back. Giggles.',
            text: 'She had filled most of the Cloud Kingdom with bubbles and was starting on the rest. Asked why, she said “pop”, and then she said it again, eleven thousand times.',
            say: ['“Pop!”', '“I don’t mind popping. It’s only the ‘before’ that’s frightening. The ‘pop’ is lovely.”', '“Pop! …That one had a secret in it. It was that you’re my friend.”'],
            up: ['A bubble traps a Fuss, lifts it, and bursts.', 'Two bubbles.', 'Bigger pops.', 'Three bubbles.', 'They come quicker.', 'Four enormous bubbles. The Bell has perfect pitch for these.'],
            best: {k: 'many', add: 1, say: 'one more bubble'},
            n: {dmg: [26, 30, 38, 44, 52, 68], many: [1, 2, 2, 3, 3, 4], reach: [1.5, 1.55, 1.9, 2.0, 2.1, 2.5], every: [2.6, 2.6, 2.5, 2.5, 2.1, 1.9]}},
        feather: {name: 'The Feather', short: 'Feather', col: '#fff0c4', deep: '#cf9f47', pale: '#fffaf0', icon: 'feather', costume: 'seraph', pal: 0, hair: '#ffd98a', eyes: 'sky', stage: 'clouds', wants: 'heart', good: [2, 1, 3],
            kind: 'Quicker feet, and feathers that fly from your heels.', mood: 'Stern and splendid. Afraid of heights. Has told nobody.',
            text: 'The guardian of the Cloud Kingdom’s highest tower, which she had not left in some time, which she said was a matter of duty, while holding on to it with both hands.',
            say: ['“Do not look down. I mean, you may. I simply do not recommend it. I’m not looking at anything.”', '“Wings are only useful if you let go of the tower. I’m aware of that. Thank you.”', '“I jumped today. You weren’t looking. It’s all right, I shall do it again.”'],
            up: ['Move faster, and scatter feathers as you go.', 'More feathers.', 'Faster again.', 'Feathers pierce further.', 'Many more feathers.', 'Barely touching the ground. The Heart holds her hand.'],
            best: {k: 'many', add: 3, say: 'three more feathers'},
            gives: ['speed'], perks: {speed: 'run {} faster'},
            n: {dmg: [10, 12, 14, 18, 20, 27], many: [2, 3, 3, 4, 6, 8], speed: [0.06, 0.09, 0.14, 0.16, 0.2, 0.25], every: [1.15, 1.1, 1.05, 1, 0.9, 0.8]}},
        heart: {name: 'The Heart', short: 'Heart', col: '#ff7f9f', deep: '#cf2f5c', pale: '#ffe2ea', icon: 'heart', costume: 'heart', pal: 0, hair: '#ff9fc0', eyes: 'rose', stage: 'clouds', wants: 'feather', good: [3, 4, 4],
            kind: 'Mends you, shields you, and softens hard feelings nearby.', mood: 'The last card Gran painted, and the only one she never gave a name to. Miri does.',
            text: 'She wasn’t angry. She’d been at the bottom of the box a long time and had started to think it was on purpose. All of this, the wishlight, the Fusses, the flying cards, was one small heart knocking.',
            say: ['“Is it all right if I just stay near you for a bit?”', '“Your gran ran out of paint. That’s all it was. She ran out of red and said ‘I’ll finish you tomorrow’.”', '“I’m finished now, I think. It wasn’t paint.”'],
            up: ['Every so often: a mend, a shield, and a soft pulse.', 'A thicker shield.', 'It comes around sooner.', 'A bigger mend.', 'The pulse reaches further.', 'Nearly unbreakable. The Feather would carry her anywhere.'],
            best: {k: 'heal', add: 3, say: 'a bigger mend every time'},
            n: {heal: [3, 3, 4, 5, 6, 8], shield: [4, 5, 6, 7, 8, 11], reach: [2.8, 3.1, 3.4, 3.7, 4.4, 5.0], dmg: [22, 27, 34, 42, 54, 74], every: [4.4, 4.2, 3.8, 3.5, 3.2, 2.8]}},

        /* ---- the four elements. The heavy hitters */
        flame: {name: 'The Flame', short: 'Flame', col: '#ff7a45', deep: '#c22f2c', pale: '#ffe3b5', icon: 'flame', costume: 'phoenix', pal: 0, hair: '#e8705a', eyes: 'sunset', start: true, element: 'Fire', wants: 'shield', good: [5, 1, 1],
            kind: 'Fans of fire, and everything they touch goes on glowing.', mood: 'Generous, dramatic, and always slightly too close. Apologises to curtains.',
            text: 'One of the four elements. Gran kept them in separate corners of the box, for reasons. The Flame stayed behind on the night of the sneeze, because somebody had to keep the tea warm.',
            say: ['“I’m not angry. This is just what my face does.”', '“Everybody loves me until about November.”', '“I’ve been a bonfire and I’ve been a candle. The candle’s harder. You have to hold still.”'],
            up: ['A fan of flame that leaves people glowing.', 'A hotter fan.', 'Two fans, and a glowing Fuss who pops sets off the ones nearby.', 'A longer reach.', 'Three fans, and sooner.', 'Four fans. It’s a bonfire. The Shield would like to sit near it.'],
            best: {k: 'many', add: 1, say: 'one more fan'},
            n: {dmg: [24, 28, 24, 33, 41, 60], many: [1, 1, 2, 2, 3, 4], reach: [3.7, 3.9, 4.0, 4.6, 4.8, 5.2], glow: [2.0, 2.2, 2.4, 2.6, 2.8, 3.2], every: [2.0, 1.95, 1.9, 1.8, 1.55, 1.4]}},
        tide: {name: 'The Tide', short: 'Tide', col: '#3fb8bd', deep: '#12637f', pale: '#d6f7f0', icon: 'wave', costume: 'undertow', pal: 0, hair: '#4f6cb0', eyes: 'sea', start: true, element: 'Water', wants: 'hour', good: [5, 3, 1],
            kind: 'Great waves that pick the crowd up and put it down somewhere else.', mood: 'Unhurried. Has never once been told no, and has never noticed.',
            text: 'One of the four elements. She goes out and she comes back. On the night of the sneeze, she happened to be in.',
            say: ['“I’ll be back. I’m always back. It’s the whole arrangement.”', '“People will build castles right where I’m about to be. I don’t like to say anything.”', '“I brought you a shell. It was a long way down, and it made me think of you.”'],
            up: ['A wave that takes the crowd off with it.', 'A wider wave.', 'A second wave, the other way.', 'Taller waves that roll further.', 'Three waves at once.', 'Four, one for each side. The Hour has been timing them.'],
            best: {k: 'many', add: 1, say: 'one more wave'},
            n: {dmg: [38, 45, 50, 76, 92, 142], many: [1, 1, 2, 2, 3, 4], reach: [2.0, 2.5, 2.6, 2.9, 3.1, 3.5], far: [6, 6.4, 6.8, 8.2, 8.6, 9.4], every: [2.6, 2.55, 2.5, 2.4, 2.2, 2.0]}},
        gale: {name: 'The Gale', short: 'Gale', col: '#7fd6b4', deep: '#2f8f78', pale: '#e6fbef', icon: 'wind', costume: 'aviator', pal: 0, hair: '#b4e08a', eyes: 'fern', start: true, element: 'Wind', wants: 'dash', good: [5, 2, 2],
            kind: 'Whirlwinds that wander about, gathering up whoever they meet.', mood: 'Cannot finish a sentence, a sandwich or a chapter. Adores hats.',
            text: 'One of the four elements. The window was wide open and nine of the others went straight out of it. The Gale says that was nothing to do with her. Nobody had asked.',
            say: ['“Is that your hat? It’s a lovely hat. It was a lovely hat.”', '“I came in to tell you something, and then I saw a gate.”', '“When it all goes quiet, that isn’t me leaving. That’s me listening.”'],
            up: ['A whirlwind wanders off, gathering people up.', 'It pulls from further away.', 'Two whirlwinds.', 'They fetch you any wishdrops they pass.', 'Three whirlwinds.', 'Four big ones, hardly pausing for breath. The Dash says she could outrun them.'],
            best: {k: 'many', add: 1, say: 'one more whirlwind'},
            n: {dmg: [11, 13, 14, 17, 19, 21], many: [1, 1, 2, 2, 3, 4], reach: [1.15, 1.3, 1.35, 1.55, 1.6, 1.85], last: [3.6, 3.8, 4, 4.4, 4.6, 5.2], every: [4.4, 4.3, 4.2, 4.0, 3.8, 3.5]}},
        stone: {name: 'The Stone', short: 'Stone', col: '#d9a566', deep: '#84552f', pale: '#f9ecd2', icon: 'stone', costume: 'geode', pal: 0, hair: '#7a4a3a', eyes: 'cocoa', start: true, element: 'Earth', wants: 'luck', good: [5, 2, 1],
            kind: 'Stones that come up out of the ground, once, very hard.', mood: 'Says about four words a century. They’re good ones.',
            text: 'One of the four elements. She didn’t go out of the window. She was asked about it afterwards, and is still thinking.',
            say: ['“Hm.”', '“I was a mountain. Then I was sand. Then I was a mountain. You’ll be all right.”', '“You lean on me when you’re tired. I notice. I think it’s nice.”'],
            up: ['A row of stones comes up under the crowd.', 'Bigger stones.', 'A longer row.', 'Whoever they hit sees stars for a moment.', 'Two rows at once.', 'Three rows, all the way across. The Luck keeps leaving pennies on them.'],
            best: {k: 'many', add: 2, say: 'two more stones in every row'},
            n: {dmg: [56, 64, 72, 98, 114, 172], many: [4, 4, 5, 5, 5, 7], rows: [1, 1, 1, 1, 2, 3], reach: [0.72, 0.86, 0.9, 0.98, 1.02, 1.12], hold: [0.25, 0.3, 0.35, 1.0, 1.1, 1.3], every: [1.75, 1.75, 1.75, 1.75, 1.7, 1.6]}},

        /* ---- the four helpers. Not much of a punch, but you'd miss them */
        shield: {name: 'The Shield', short: 'Shield', col: '#7d9cf2', deep: '#3a4fae', pale: '#e8eefe', icon: 'ward', costume: 'paladin', pal: 0, hair: '#ffd98a', eyes: 'sky', start: true, helper: true, wants: 'flame', good: [1, 5, 2],
            kind: 'Stops a bump dead, every so often, and throws the spare.', mood: 'Brave, square, and first through every door. Checks under beds, for you.',
            text: 'She says somebody had to stay and mind the box. She has minded it beautifully. There’s a good four inches of empty box in there, and nobody has got past her.',
            say: ['“Halt! Who goes… oh, it’s you. You may go.”', '“I have two. One’s for stopping things and one’s for throwing. I’ve only mixed them up the once.”', '“Being behind me isn’t hiding. It’s helping me with my job.”'],
            up: ['Stops one bump completely, and throws her spare.', 'She’s ready again sooner.', 'A stopped bump goes off like a gong.', 'She can stop two in a row.', 'The spare bounces off twice as many people.', 'Three in a row. The Flame feels safe here. So does everybody.'],
            best: {k: 'charges', add: 1, say: 'one more bump she can stop'}, perks: {ward: 'stops a bump every {}'},
            n: {dmg: [15, 18, 22, 28, 34, 46], charges: [1, 1, 1, 2, 2, 3], ward: [11, 9.5, 9, 8.5, 8, 7], bounces: [3, 3, 4, 4, 8, 9], reach: [2.0, 2.1, 2.8, 2.9, 3.1, 3.5], every: [1.9, 1.85, 1.8, 1.7, 1.6, 1.4]}},
        dash: {name: 'The Dash', short: 'Dash', col: '#e07ff0', deep: '#8f3fc0', pale: '#fbe8ff', icon: 'comet', costume: 'comet', pal: 0, hair: '#ff9fc0', eyes: 'violet', start: true, helper: true, wants: 'gale', good: [2, 2, 4],
            kind: 'Quicker feet, quicker twirls, and a comet that runs on ahead.', mood: 'Finishes other people’s sentences. Usually wrong, always early.',
            text: 'She did leave with the others, went right round the town, and was back on her page before the lid had stopped bouncing. She came first. She’d like it written down that she came first.',
            say: ['“Race you! I won! Race you back!”', '“I’ve read the end. It’s good. You’re in it.”', '“I only go on ahead to see if it’s all right. Then I come back and tell you.”'],
            up: ['A comet runs on ahead, straight through people.', 'Quicker still.', 'Two comets.', 'Each comet doubles back for another go.', 'Three comets.', 'Four comets, and your feet hardly touch. The Gale has finally noticed it’s a race.'],
            best: {k: 'many', add: 1, say: 'one more comet'}, gives: ['speed', 'twirl', 'spin'], perks: {speed: 'run {} faster', twirl: 'twirl {} sooner', spin: 'twirls hit {} harder'},
            n: {dmg: [16, 18, 18, 19, 21, 24], many: [1, 1, 2, 2, 3, 4], speed: [0.05, 0.08, 0.1, 0.13, 0.16, 0.2], twirl: [0.1, 0.16, 0.2, 0.25, 0.3, 0.38], spin: [10, 15, 22, 30, 40, 56], every: [2.2, 2.1, 2.05, 2.0, 1.85, 1.6]}},
        hour: {name: 'The Hour', short: 'Hour', col: '#a596b8', deep: '#514468', pale: '#f4eefa', icon: 'clock', costume: 'clockwork', pal: 0, hair: '#4a3038', eyes: 'amber', start: true, helper: true, wants: 'tide', good: [1, 2, 5],
            kind: 'Everything you do comes around sooner, under two very long hands.', mood: 'Precise, kindly, and nine minutes fast on purpose.',
            text: 'The Bell rings the quarter hours. The Hour decides when they are. They’ve never discussed it, and The Hour thinks it’s best kept that way.',
            say: ['“You have plenty of time. I checked. I’ve put some aside for you.”', '“It’s later than you think, but it’s earlier than you’re afraid of.”', '“I can’t give anybody a day back. I can stand very still in a good one, though. We could do that.”'],
            up: ['A clock hand sweeps round you.', 'A longer hand.', 'A second hand.', 'On the hour, everybody stops for a moment.', 'Longer hands, and quicker.', 'Three hands, and the hour strikes for longer. The Tide is never late for her.'],
            best: {k: 'hands', add: 1, say: 'one more hand on the clock'}, gives: ['haste'], perks: {haste: 'every spell comes round {} sooner'},
            n: {dmg: [9, 11, 13, 16, 20, 27], hands: [1, 1, 2, 2, 2, 3], reach: [2.3, 2.8, 2.9, 3.1, 3.7, 4.1], speed: [2.0, 2.1, 2.2, 2.3, 2.7, 2.9], stop: [0, 0, 0, 0.9, 1.1, 1.6], haste: [0.05, 0.07, 0.09, 0.12, 0.15, 0.2]}},
        luck: {name: 'The Luck', short: 'Luck', col: '#8fd16a', deep: '#3f8a45', pale: '#f0fbdf', icon: 'coin', costume: 'clover', pal: 0, hair: '#e2a860', eyes: 'fern', start: true, helper: true, wants: 'stone', good: [2, 1, 5],
            kind: 'Finer upgrades, kinder drops, and a coin tossed at somebody.', mood: 'Cheerful, barefoot in spirit, and has never once read the instructions.',
            text: 'She was asleep under the lid when it flew off. It missed her. So did the window. She woke up holding a biscuit. She couldn’t tell you how any of it works.',
            say: ['“Heads! It’s always heads. I painted the other side.”', '“I found this. And this. And you. It’s been a good week.”', '“It isn’t me, you know. You turn up and have a go. I only stand nearby.”'],
            up: ['Tosses a coin. Heads hits hard, tails may pay.', 'Luckier.', 'Two coins.', 'Heavier coins.', 'Three coins.', 'Four coins, and mostly heads. The Stone has kept every penny.'],
            best: {k: 'many', add: 1, say: 'one more coin'}, gives: ['luck', 'crit'], perks: {luck: '{} more luck', crit: '{} more double hits'},
            n: {dmg: [18, 19, 20, 24, 25, 27], many: [1, 1, 2, 2, 3, 4], reach: [0.8, 0.8, 0.85, 0.9, 0.95, 1.05], every: [1.9, 1.85, 1.8, 1.75, 1.6, 1.45], luck: [0.12, 0.2, 0.27, 0.35, 0.45, 0.6], crit: [0.02, 0.03, 0.04, 0.05, 0.06, 0.08]}}
    };
    WL.CARD_IDS = Object.keys(WL.CARDS); WL.MAX_CARD = 6; WL.CARD_SLOTS = 5; WL.TRINKET_SLOTS = 5; WL.MAX_ELEMENTS = 2;

    /* two full cards who like each other */
    WL.UNIONS = {
        garden: {name: 'Enchanted Garden', from: ['blossom', 'rain'], col: '#a6e08f', deep: '#4f9f5f', pale: '#effbe0', icon: 'clover', kind: 'Flowers bloom under every Fuss in sight. Some of them bloom for you.', hint: 'The Blossom has been looking at the sky a lot lately. She says it’s nothing.', text: 'It hadn’t rained on that page in forty years. The Blossom put out her hand and said “go on, then”, and it did.'},
        symphony: {name: 'Celestial Symphony', from: ['star', 'moon'], col: '#b9a5ff', deep: '#5a46b5', pale: '#f0eaff', icon: 'sun', kind: 'A small galaxy, yours, with regular showers of shooting stars.', hint: 'The Star keeps asking what the Moon is like. She asks very casually, at the top of her voice.', text: 'The Star did all her best tricks. The Moon said “again, please”. Nobody had ever said that before.'},
        festival: {name: 'Dreamwing Festival', from: ['butterfly', 'dream'], col: '#c79dff', deep: '#7a4fc9', pale: '#f4e8ff', icon: 'butterfly', kind: 'Hundreds of butterflies, asleep and flying, putting everything else to bed.', hint: 'The Butterfly is only brave in her sleep. Somebody ought to help with that.', text: 'In the dream, The Butterfly could dance in front of anyone. In the morning she found she still could.'},
        waltz: {name: 'Infinite Waltz', from: ['ribbon', 'mirror'], col: '#ffa0bd', deep: '#c4447a', pale: '#ffeaf1', icon: 'bow', kind: 'You, and you, and you, dancing with ribbons as long as the street.', hint: 'The Ribbon has never found a partner who could keep up. The Mirror always keeps up.', text: '“Follow my lead,” said The Ribbon. “I always do,” said The Mirror. “Then this time,” said The Ribbon, “I’ll follow yours.”'},
        carillon: {name: 'Crystal Carillon', from: ['bell', 'bubble'], col: '#9fe8dc', deep: '#3a9fa0', pale: '#e6fffa', icon: 'bubble', kind: 'A ring of crystal bubbles that pop in tune, one after another.', hint: 'Every bubble pops on its own note. The Bell has noticed. The Bell notices everything.', text: 'The Bell had a timetable. The Bubble ate it. It is the best concert either of them has ever given.'},
        promise: {name: 'Wings of Promise', from: ['feather', 'heart'], col: '#ffd9a8', deep: '#d97a4f', pale: '#fff5e6', icon: 'feather', kind: 'Great wings that beat, and mend, and catch you once if you fall.', hint: 'The Feather won’t say what she’s afraid of. The Heart already knows, and hasn’t mentioned it.', text: '“If I fall,” said The Feather. “Then I’ll be there,” said The Heart, who had never been anywhere before.', gives: {speed: 0.28}},
        /* an element and a helper, each time */
        hearth: {name: 'Hearth and Home', from: ['flame', 'shield'], col: '#ffb070', deep: '#c4503a', pale: '#fff1da', icon: 'home', kind: 'A warm ring nobody can sulk inside, and a door that only opens for you.', hint: 'The Flame would like somewhere safe to burn. The Shield would like something worth standing in front of.', text: '“You’ll scorch,” said The Flame. “I’m a shield,” said The Shield. “It’s what I’m for.” They’ve been sitting like that ever since. There’s toast.'},
        tides: {name: 'Time and Tide', from: ['tide', 'hour'], col: '#6fc0d0', deep: '#33507f', pale: '#e6f8fb', icon: 'glass', kind: 'Waves that go out on the minute and come back on the dot. Your other spells still hurry.', hint: 'The Tide waits for nobody. The Hour has been waiting for her regardless.', text: '“I’m told we wait for no one,” said The Hour. “I’ll wait for you,” said The Tide. Then she went out, and then she came back. It was exactly when she’d said.', gives: {haste: 0.2}},
        tailwind: {name: 'Tailwind', from: ['gale', 'dash'], col: '#a9c4f2', deep: '#5a55b8', pale: '#f0f6ff', icon: 'wind', kind: 'Whirlwinds that race round you, comets that race them, and very quick feet.', hint: 'The Dash has never lost a race. The Gale has never noticed she was in one.', text: '“You let me win,” said The Dash. “Were we racing?” said The Gale. “I thought we were only going the same way.” They still are.', gives: {speed: 0.2, twirl: 0.38, spin: 140}},
        well: {name: 'The Wishing Well', from: ['stone', 'luck'], col: '#c9c777', deep: '#5f7a3f', pale: '#fafbe4', icon: 'well', kind: 'An old stone well that gives all your coins back at once, from a height. You keep the luck.', hint: 'The Luck keeps leaving pennies on The Stone. The Stone hasn’t spent a single one.', text: '“What did you wish for?” said The Stone, who had never asked anybody anything. “I can’t say,” said The Luck. “It won’t come true. And you’d blush, and that takes you a thousand years.”', gives: {luck: 0.6, crit: 0.08}}
    };
    WL.unionOf = (a, b) => Object.keys(WL.UNIONS).find(k => WL.UNIONS[k].from.includes(a) && WL.UNIONS[k].from.includes(b));
    WL.unionFor = id => Object.keys(WL.UNIONS).find(k => WL.UNIONS[k].from.includes(id));

    /* how well a level-up turned out. odds: out of a hundred, on an ordinary day. up: how much stronger a card gets, for good. by: how many ordinary ones a trinket counts for */
    WL.GRADES = [
        {name: 'Normal', col: '#a48aa0', pale: '#fff8ee', odds: 62, up: 0, by: 1, more: '', kind: 'Exactly what it says on the card. Nothing wrong with that.'},
        {name: 'Superior', col: '#2f8fce', pale: '#eaf6ff', odds: 27, up: 0.1, by: 1.5, more: 'Half as good again', kind: 'Cards get 10% stronger on top of the level. Trinkets are half as good again.'},
        {name: 'Epic', col: '#8f4fd8', pale: '#f6edff', odds: 9, up: 0.25, by: 2, more: 'Twice as good', kind: 'Cards get 25% stronger on top. Trinkets count double.'},
        {name: 'Legendary', col: '#d9820f', pale: '#fff4d2', odds: 2, up: 0.45, by: 3, more: 'Three times as good', kind: 'Cards get 45% stronger and learn something extra: another star, another cloud, four more petals. Trinkets count triple.'}
    ];
    /* luck pulls harder the higher you go. 1 is ordinary luck */
    WL.odds = luck => { const w = WL.GRADES.map((g, i) => g.odds * Math.pow(Math.max(1, luck), i)), s = w.reduce((a, b) => a + b); return w.map(v => v / s); };
    WL.fine = luck => { const o = WL.odds(luck); return o[2] + o[3]; };
    WL.grade = luck => { const o = WL.odds(luck); let r = Math.random(), i = 3; while (i > 0 && (r -= o[i]) > 0) i--; return i; };

    /* small, useful, bottom of the satchel. {curly} numbers are filled in from add, by how good yours is */
    WL.TRINKETS = {
        locket: {name: 'Star Locket', icon: 'bigstar', col: '#ffd76a', max: 5, kind: 'All magic is {might} stronger.', add: {might: 0.1}}, lace: {name: 'Gran’s Lace', icon: 'lace', col: '#fff0f6', max: 5, kind: 'Spells spread {area} wider.', add: {area: 0.09}}, musicbox: {name: 'Music Box', icon: 'note', col: '#ffb3d0', max: 5, kind: 'Spells come around {haste} sooner.', add: {haste: 0.07}},
        slippers: {name: 'Quick Slippers', icon: 'shoe', col: '#ff9f9f', max: 5, kind: 'Run {speed} faster. Twirl again sooner.', add: {speed: 0.06, twirl: 0.08}}, basket: {name: 'Picnic Basket', icon: 'berry', col: '#e8a86a', max: 5, kind: 'Gather wishdrops from {magnet} further away.', add: {magnet: 0.28}}, milk: {name: 'Strawberry Milk', icon: 'heart', col: '#ffb6c9', max: 5, kind: '+{hp} sparkle, and it slowly comes back.', add: {hp: 14, regen: 0.22}},
        clover: {name: 'Four-Leaf Clover', icon: 'clover', col: '#9fdc8f', max: 5, kind: '{luck} more luck. {crit} more spells land twice as hard.', add: {luck: 0.14, crit: 0.04}}, bookmark: {name: 'Silver Bookmark', icon: 'page', col: '#c9d6f5', max: 5, kind: 'Learn {growth} more from every wishdrop.', add: {growth: 0.08}}, hourglass: {name: 'Sugar Hourglass', icon: 'candy', col: '#ffd9ec', max: 5, kind: 'Lingering magic lasts {last} longer.', add: {last: 0.13}},
        bracelet: {name: 'Friendship Bracelet', icon: 'beads', col: '#c9a6ff', max: 2, rare: true, kind: '+{many} petal, star, butterfly or bubble per spell.', add: {many: 1}, whole: true, plus: {might: 0.1}}, parasol: {name: 'Pocket Parasol', icon: 'cloud', col: '#b4e4ff', max: 5, kind: 'Every bump hurts {armour} less.', add: {armour: 1.5}}
    };

    const COUNTED = {hp: 1, armour: 1, many: 1, shuffle: 1, notnow: 1, again: 1};
    WL.fig = (k, v) => k === 'regen' ? `${+v.toFixed(2)} a second` : COUNTED[k] ? '' + +v.toFixed(2) : `${+(v * 100).toFixed(1)}%`;
    /* a trinket's blurb. n: ordinary ones it's worth. lv: how many times it's been picked. You can't have half a petal, so whole ones make up the difference in magic */
    WL.tell = (c, n, lv) => { const k = c.whole ? lv || 1 : n, over = c.whole ? n - k : 0; return c.kind.replace(/\{(\w+)\}/g, (_, q) => WL.fig(q, c.add[q] * k)) + (over > 0 ? ` And ${WL.fig('might', c.plus.might * over)} stronger magic.` : ''); };
    /* what a card simply gives you while you hold her, at level lv with this much shine. was: the shine she had a level ago, to say what's changed. One phrase each */
    const PERK = {ward: v => `${+v.toFixed(1)} seconds`, spin: v => String(Math.round(v))};
    WL.perk = (id, k, lv, shine) => { const v = WL.CARDS[id].n[k][lv - 1]; return k === 'ward' ? v / (1 + shine) : v * (1 + shine); };
    WL.perks = (id, lv, shine, was) => { const P = WL.CARDS[id].perks; return P ? Object.keys(P).map(k => { const f = v => PERK[k] ? PERK[k](v) : `${Math.round(v * 100)}%`; const now = f(WL.perk(id, k, lv, shine)), old = lv > 1 && was !== undefined ? f(WL.perk(id, k, lv - 1, was)) : null; return P[k].replace('{}', old && old !== now ? `${old} → ${now}` : now); }) : []; };
    /* when there's nothing left to learn */
    WL.TREATS = {candy: {n: [12, 24, 36, 84], kind: n => `${n} star candies. Crunchy.`}, cookie: {n: [40, 60, 80, 999], kind: n => n > 500 ? 'A heart cookie the size of a plate. Mends everything.' : `A heart cookie. Mends ${n} sparkle.`}, glow: {n: [0, 20, 45, 999], kind: n => 'Fills your Grand Wish right up.' + (n > 500 ? ' And mends everything.' : n ? ` And mends ${n} sparkle.` : '')}};

    /* sewn on for good, one at a time, with star candy */
    WL.CHARMS = {
        might: {name: 'Wand Charm', icon: 'bigstar', col: '#ffd76a', max: 5, cost: [60, 140, 280, 480, 800], kind: 'Magic is 5% stronger, always.', add: {might: 0.05}}, hp: {name: 'Heart Charm', icon: 'heart', col: '#ff8fae', max: 5, cost: [50, 110, 220, 380, 620], kind: '+10 sparkle to start with.', add: {hp: 10}}, haste: {name: 'Clock Charm', icon: 'clock', col: '#8fb8ff', max: 4, cost: [90, 200, 420, 760], kind: 'Spells come around 4% sooner.', add: {haste: 0.04}}, speed: {name: 'Shoe Charm', icon: 'shoe', col: '#ff9f9f', max: 3, cost: [70, 180, 380], kind: 'Run 4% faster.', add: {speed: 0.04}},
        magnet: {name: 'Basket Charm', icon: 'berry', col: '#e8a86a', max: 4, cost: [40, 90, 180, 340], kind: 'Gather from 15% further away.', add: {magnet: 0.15}}, area: {name: 'Lace Charm', icon: 'lace', col: '#ffe4f0', max: 3, cost: [90, 220, 460], kind: 'Spells spread 5% wider.', add: {area: 0.05}}, luck: {name: 'Clover Charm', icon: 'clover', col: '#9fdc8f', max: 3, cost: [80, 200, 420], kind: 'Finer upgrades, and better drops.', add: {luck: 0.12}}, growth: {name: 'Book Charm', icon: 'page', col: '#c9d6f5', max: 4, cost: [70, 160, 320, 560], kind: 'Learn 4% faster.', add: {growth: 0.04}},
        regen: {name: 'Tea Charm', icon: 'drop', col: '#a9e4dc', max: 3, cost: [90, 210, 430], kind: 'Sparkle slowly comes back.', add: {regen: 0.15}}, wish: {name: 'Wishbone Charm', icon: 'twinkle', col: '#e4c9ff', max: 3, cost: [90, 210, 430], kind: 'The Grand Wish fills 10% quicker.', add: {wish: 0.1}}, shuffle: {name: 'Shuffle Charm', icon: 'swirl', col: '#ffc9e4', max: 4, cost: [60, 140, 300, 560], kind: 'One more reshuffle each adventure.', add: {shuffle: 1}}, notnow: {name: 'Not-Today Charm', icon: 'cross', col: '#d8c9e8', max: 3, cost: [80, 190, 400], kind: 'Send one choice away for the whole adventure.', add: {notnow: 1}},
        again: {name: 'Second-Try Charm', icon: 'feather', col: '#fff0c4', max: 1, cost: [900], kind: 'Once each adventure, get back up.', add: {again: 1}}
    };

    WL.DIFFS = {cosy: {name: 'Cosy', kind: 'For card collecting, dress-ups and a nice walk.', hp: 0.7, dmg: 0.45, many: 0.85, candy: 1}, sparkle: {name: 'Sparkle', kind: 'The proper story. It fusses back.', hp: 1, dmg: 1, many: 1, candy: 1.15}, starfall: {name: 'Starfall', kind: 'Everything is cross and there is more of it. Pays well.', hp: 1.6, dmg: 1.7, many: 1.25, candy: 1.7}};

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
