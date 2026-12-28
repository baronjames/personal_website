/* The pages that are mostly reading: how to play, what's worth what, and how the thing's put together. Same handwriting as notes.js.
 * A page is a list of bits. A plain string is a paragraph; {h} is a heading, {ul} and {ol} are lists, {table, rows} is a table, {mallow} is written in the margin, and {el} is something that has to be built. */
(function () {
    'use strict';
    const WL = window.WL, K = window.WIKI, F = K.facts, {mins, pc, n1, n2, big, list, count} = F, at = s => `**${mins(s)}**`, link = (id, t) => `[[${id}|${t}]]`, place = (id, t) => link('places/' + id, t || WL.STAGES[id].name.replace(/^The /, 'the ')), G = K.guides = [], page = (id, name, icon, sum, body, o) => G.push(Object.assign({id, name, icon, sum, body}, o));
    const RUN = () => WL.CALLS[WL.CALLS.length - 1], minutes = s => count(Math.round(s / 60));

    /* ================================================================ start here */
    page('start/story', 'The story so far', 'page', 'A box, a sneeze and an open window.', () => [
        'Gran painted twenty cards, and every one of them was a person. She kept them in her diary, and she kept the diary in a cardboard box marked CHRISTMAS / FUSES / DO NOT OPEN.',
        'Miri opened it. There was a great deal of dust. She sneezed, and nine of the cards flew out of the window. Eleven stayed. They said it looked cold out.',
        'Then a small fluffy animal climbed out of the box, said “Oh, that’s torn it,” and asked if there was any toast. That was [[mallow|Mallow]].',
        {h: 'What went wrong'},
        'The cards are made of *wishlight*, and they spilt some on the way out. Wherever it landed, ordinary things woke up in a mood. Mushrooms. Teacups. Library books. They’re called [[fusses|Fusses]], and they aren’t bad, only cross.',
        'You don’t fight a Fuss. You soothe it. You soothe it quite hard, with petals.',
        {h: 'What’s being done about it'},
        'Miri goes out with one card in her hand, soothes whoever needs it, and looks for the others. Everybody who’s home helps. The ones who aren’t home are upset, so they have to be calmed down and then asked nicely, in that order.',
        `Three of them are in ${place('park')}. Three are at the ${place('school')}. Three went all the way up to the ${place('clouds')}.`,
        `There were also three gaps in the box, with slips of paper in. Gran had *lent* three more cards out, each of them only for the day, and nobody had liked to ask for them back. They’re in ${place('hush')}, ${place('lane')} and ${place('globe')}.`,
        {h: 'Who’s who'},
        {dl: [['Miri', 'Opened the box. Keeps the diary. Owns one wand and, sooner or later, a great many dresses.'], ['Mallow', 'Part kitten, part sugar glider, part bunny. Guards the cards, and the biscuit tin.'], ['Gran', 'Painted everybody. You never meet her, but you find her handwriting all over the place.'], ['The cards', `There are ${WL.CARD_IDS.length}, once everybody’s been found. That’s more than Gran painted, which is a story for another page.`], ['Mum', 'Would like her slippers back.'], ['The gnome', 'Saw everything.']]}
    ]);

    page('start/first', 'Your first adventure', 'twinkle', 'What to do, in the order you’ll need to do it.', () => [
        'You walk. The cards do the magic. That’s most of it.',
        {h: 'Have a practice first'},
        `The first time you press Adventure, Mallow offers you a dress rehearsal in ${place('garden', 'the back garden')}. It takes about two minutes, nobody can faint out there, and it pays **${WL.LESSON.pays} star candy**. You can go back to it from the top of the Adventure page whenever you like, but it only pays once.`,
        {h: 'Then go out'},
        {ol: ['**Walk about.** Your card casts by herself. You only have to be near enough to somebody.', '**Pick up what they leave.** Those blue drops are wishdrops. Pink ones are worth more, and gold ones more again. They fill the bar along the top.', '**Choose something.** Every time the bar fills you’re offered three things: a new card, a stronger card, or something handy to carry. There isn’t a wrong one. More about that in [[start/levels|Level-ups and luck]].', '**Twirl when you’re surrounded.** Nothing can touch you halfway through a twirl.', '**Press the star when it’s full.** Everybody on the screen gets a very big dose of calm.', '**Mind your hearts.** Bumps cost hearts, and a heart cookie puts some back. When they’re all gone it’s home for tea.']},
        {h: 'What you’re waiting for'},
        `At ${at(WL.CALLS[0])}, ${at(WL.CALLS[1])} and ${at(WL.CALLS[2])} somebody turns up: one of the missing cards, and she’s upset. Keep off the pink, stay fairly close, and empty the bar with her name on it. Then you can seal her and she’ll come home. The third one’s the end of the afternoon.`,
        'If you run out of sparkle first, nothing’s lost. You keep the star candy, the wishes and every card you’d already sealed.',
        {h: 'When you get home'},
        `Spend something. The bracelet of [[things/charms|charms]] is the best place to start, because charms work on every adventure from then on, whatever you’re wearing. The first link of the ${WL.CHARMS.magnet.name} is ${WL.CHARMS.magnet.cost[0]} and the first link of the ${WL.CHARMS.hp.name} is ${WL.CHARMS.hp.cost[0]}.`,
        {mallow: 'Or toast. You could spend it on toast. For me.'}
    ]);

    page('start/controls', 'Controls', 'star', 'Keys, thumbs and controllers. Whoever moved last is in charge.', () => [
        'You can swap at any time. The buttons on the screen change to match whatever you touched last.',
        {table: ['', 'Keyboard and mouse', 'Touch', 'Controller'], rows: [
            ['Walk', 'WASD or the arrow keys. Or hold the left button down and she’ll come to the pointer', 'Drag anywhere on the screen', 'Left stick or the D-pad'],
            ['Twirl', 'Space, Shift or J. Or the right button', 'The pink button with the swirl', 'A, RB or RT'],
            ['Grand Wish', 'E, Q or K', 'The star', 'X, Y, LB or LT'],
            ['Choose something', '1, 2, 3 and 4, or click it', 'Tap it', 'Stick, then A'],
            ['The map', 'M, or click the little one', 'Tap the little one', 'View'],
            ['Pause', 'Esc or P', 'The button in the corner', 'Menu'],
            ['Camera distance', 'The mouse wheel', 'In [[home/settings|Settings]]', 'In [[home/settings|Settings]]']]},
        {h: 'Aiming'},
        'You don’t have to. The cards pick for themselves, and they’re good at it. If you’d rather choose, turn off *Automatic targeting* in Settings and spells will favour wherever you point the mouse or the right stick.',
        {h: 'At home'},
        'Nearly everything in [[home/bedroom|the bedroom]] can be clicked. In front of the mirror you can turn Miri round by dragging, with Q and E, or with the right stick, and the wheel brings you closer.'
    ]);

    page('start/timeline', 'Minute by minute', 'clock', 'What happens when. Every place keeps the same hours.', () => [
        `An afternoon is ${minutes(RUN())} minutes long, wherever you spend it. Who turns up depends on the place, but the timetable doesn’t.`,
        {el: () => K.timeline()},
        {h: 'It gets busier'},
        'There are more of them as the afternoon goes on, and they’re harder to soothe. Bumps hurt a bit more, too, though not nearly as much more as you’d fear.',
        {table: ['Time', 'Fusses are', 'Bumps hurt'], rows: [0, 120, 240, 360, 480, 600].map(t => [mins(t), t ? `${F.tougher(t) < 10 ? n1(F.tougher(t)) : Math.round(F.tougher(t))} times as tough` : 'As tough as they start', t ? `${pc(F.bumps(t) - 1)} more` : 'As much as they start']), cap: 'On Sparkle. Other moods change where it starts from, not how fast it goes up.'},
        {h: 'And after that'},
        `Seal the last card and everybody’s calm. You get a photograph, and then you’re asked whether you’d like an **encore**. An encore doesn’t end. It just gets busier, with another card turning up every two minutes, until you’ve had enough or it has. It pays more a minute than the afternoon did.`
    ]);

    page('start/levels', 'Level-ups and luck', 'bigstar', 'Three things to choose from, four sorts of quality, and what luck does about it.', () => [
        'Fill the bar along the top and everything stops while you choose. Take your time. Nobody can see you.',
        {h: 'What you might be offered'},
        {ul: [`**A new card.** You can carry ${count(WL.CARD_SLOTS)} at once.`, `**A stronger card.** Cards grow to level ${WL.MAX_CARD}.`, `**A [[things|trinket]].** You can carry ${count(WL.TRINKET_SLOTS)}, and most of them grow to level 5.`, '**Two cards holding hands.** If you’ve grown two cards who like each other all the way up, they’ll ask. See [[pairs|Pairs]]. A pair only takes up one space.', 'If there’s nothing left to learn, **a treat**.']},
        `You get three to choose from, and sometimes four. The chance of a fourth is half of whatever extra luck you’ve got: with 40% more luck, it’s one time in five.`,
        `Your first level-up always has an [[cards|element]] in it, if you’ve any at home. You can ask for a favourite on the page where you pick your first card.`,
        {h: 'Quality', id: 'quality'},
        'Everything you’re offered has a quality, except a pair. A pair’s a pair.',
        {el: () => K.grades()},
        {h: 'Luck', id: 'luck'},
        'Luck nudges the odds, and it nudges harder the higher up you look. Move the slider to see.',
        {el: () => K.luck()},
        {ul: [`The [[things/clover|Four-Leaf Clover]] is ${WL.fig('luck', WL.TRINKETS.clover.add.luck)} a level, and the ${WL.CHARMS.luck.name} is ${WL.fig('luck', WL.CHARMS.luck.add.luck)} a link, for good.`, `[[cards/luck|The Luck]] starts at ${pc(WL.CARDS.luck.n.luck[0])} and gets to ${pc(WL.CARDS.luck.n.luck[5])}.`, 'Some pairs bring luck with them.', 'Presents are a touch luckier than level-ups, all by themselves.', 'Luck also helps with heart cookies, wish jars, sweets, and how much is in a present.']},
        {h: 'Second thoughts', id: 'shuffle'},
        `You can **shuffle** once in every adventure and be offered something else. Each link of the ${WL.CHARMS.shuffle.name} gives you one more. With the ${WL.CHARMS.notnow.name} you can also send one choice away, and it won’t be offered again for the rest of the adventure.`,
        {h: 'When there are only treats left', id: 'treats'},
        {table: ['', ...WL.GRADES.map(g => g.name)], rows: Object.keys(WL.TREATS).map(k => { const T = WL.TREATS[k]; return [[K.h('span.whom', K.pic('things', k, '', {icon: T.icon, col: T.tint, now: 1}), T.name)], ...T.n.map(n => k === 'candy' ? `${n} candy` : k === 'cookie' ? (n > 500 ? 'Mends everything' : `Mends ${n}`) : n > 500 ? 'Fills your star, and mends everything' : n ? `Fills your star, and mends ${n}` : 'Fills your star')]; }), cls: 'treats'},
        'Once you’re full up, every choice is one of those three. Press **Always pick this** under the one you like and you’ll just be handed it from then on, without stopping. You can turn it off from the pause menu, it stops by itself if something new turns up, and it’s off again at the start of every adventure.',
        {h: 'Getting back to it'},
        'Whenever you finish choosing, everybody near you gets a shove and nothing can touch you for the next second and a half or so. Stand somewhere rude.',
        {h: 'Wishdrops', id: 'drops'},
        `The first level takes ${F.need(1)} wishdrops’ worth and each one after that takes a bit more. Late Fusses leave better drops, so it evens out.`,
        {table: ['To get from', 'It takes'], rows: [1, 5, 10, 20, 30, 40].map(l => [`Level ${l} to ${l + 1}`, big(F.need(l))])}
    ]);

    page('start/wish', 'Twirling and the Grand Wish', 'swirl', 'The two buttons you’ve got, and when to press them.', () => [
        {h: 'Twirling'},
        'A twirl is a quick spin in whatever direction you’re walking. While it lasts nothing can touch you, so you can go straight through a crowd and out the other side.',
        {ul: ['It’s ready again after a little under three seconds.', 'It gives everybody next to you a small sting and a big shove.', 'It pulls in any wishdrops within about four metres.', '[[cards/dash|The Dash]] and the [[things/slippers|Quick Slippers]] both make it ready sooner, and The Dash makes it hurt.']},
        'It doesn’t cost anything, so use it all the time. The one exception is if a Big Sulk has [[sulks~dares|dared you not to]].',
        {h: 'The Grand Wish'},
        'The star at the bottom of the screen fills up as you soothe people and gather wishdrops. It can only take so much hope at once: about three quarters of a minute from empty to full, however busy it is. Crowned ones are worth a bit extra.',
        'When it’s full, press it.',
        {ul: ['Three waves of light go out and hit everybody they reach. Cards and Big Sulks get more than twice as much.', 'Everything that’s been thrown at you disappears.', 'It mends 15% of your sparkle.', 'Nothing can touch you for a couple of seconds.', 'It’s stronger the later it gets, and a little stronger every time.']},
        'The colours come from whatever sparkle you’re wearing, so a [[wardrobe/parts~trail|different trail]] makes a different wish.',
        `The ${WL.CHARMS.wish.name} fills it ${WL.fig('wish', WL.CHARMS.wish.add.wish)} quicker for every link, and a [[start/levels~treats|Bottled Wish]] fills it straight away.`,
        {mallow: 'If you’re saving it for something, this is that something.'}
    ]);

    page('start/ground', 'Things on the ground', 'gem', 'What they are, and who left them there.', () => [
        'Everything here is walked over, not clicked on. The first time you see one its name floats over it until you’ve picked it up.',
        {el: () => K.ground()},
        {h: 'Wish jars'}, 'A jar turns up every twenty seconds or so, a bit more often if you’re lucky, until there are four about. Walk into it.',
        {table: ['What’s in it', 'How often'], rows: [['A few star candies', '34 in 100'], ['A heart cookie', '28 in 100'], ['A burst of wishdrops', '18 in 100'], ['A wish magnet', '10 in 100'], ['A fallen star', '5 in 100'], ['A stray wish', '5 in 100']]},
        {h: 'Presents', id: 'presents'},
        'A present improves something you’re already carrying: usually one thing, sometimes three, and five if you’re lucky enough. There’s always some star candy at the bottom. If you’ve grown two cards who like each other, a present might introduce them.',
        'Crowned Fusses always leave one, and so does a lantern that gets home.',
        {h: 'Lanterns', id: 'lanterns'},
        `Three times in an afternoon, at ${list(F.plan('park').events.filter(e => e.k === 'lantern').map(e => mins(e.t)))}, somebody’s wish gets stuck in a lantern. Follow the arrow and stay inside its circle for ten seconds. You don’t have to do it all in one go. Leave it alone for more than a minute and a bit and it gives up.`,
        'You get a present, a stray wish and some star candy.',
        {h: 'Stepping stones', id: 'stones'},
        'Every place has a row of stones or keys that play a note when you stand on them. Play them in order from the lowest note to the highest, and there’s star candy and a stray wish in it.',
        'In [[places/park]] and the [[places/clouds]] there’s a bridge across the middle. Walk straight over it and carry on from the other side. You can get away with missing out the first one or the last.'
    ]);

    page('start/moods', 'Moods', 'sun', 'Cosy, Sparkle and Starfall, and what each of them changes.', () => [
        'You pick a mood on the Adventure page, or in Settings. It counts from your next adventure, and you can change it whenever you like. Nobody keeps a record.',
        {table: ['', ...Object.values(WL.DIFFS).map(d => d.name)], rows: [['What it’s for', ...Object.values(WL.DIFFS).map(d => d.kind)], ['How tough they are', ...Object.values(WL.DIFFS).map(d => pc(d.hp))], ['How much bumps hurt', ...Object.values(WL.DIFFS).map(d => pc(d.dmg))], ['How many turn up', ...Object.values(WL.DIFFS).map(d => pc(d.many))], ['Star candy you find', ...Object.values(WL.DIFFS).map(d => pc(d.candy))]]},
        'On Cosy, cards and Big Sulks also give you longer to get out of the way, and what they throw is slower.',
        `Every card, pair and present is the same in every mood. The only thing you can’t get on Cosy is the [[home/stickers|sticker]] for finishing on Starfall, and [[wardrobe/${WL.STICKERS.starfall.gives}|the costume that comes with it]] is in the shop anyway.`
    ]);

    page('start/candy', 'Star candy', 'candy', 'Where it comes from, and where it all goes.', () => {
        const P = WL.PARTS, parts = Object.keys(P).reduce((a, k) => a + Object.keys(P[k].of()).filter(id => !P[k].free.includes(id) && !(k === 'wand' && id === 'none')).length * P[k].cost, 0), dress = F.sum(F.costumes().map(F.price)), charms = F.charmTotal(), pet = Object.keys(WL.PATHS).length * F.sum(WL.PATHCOST), wear = F.sum(Object.values(WL.Pet.WEAR).map(w => w.cost || 0)), room = F.sum(Object.values(WL.DECOR).map(d => F.sum(Object.values(d.list).map(l => l[1]))));
        return [
            'Star candy is what you spend at home. You bring back everything you pick up, whether or not you got to the end.',
            {h: 'Where it comes from'},
            {table: ['', 'Star candy'], rows: [['Picked up on the way', 'Whatever you find, times the mood'], ['A runaway cupcake, or whoever’s running away round there', '3'], ['Bringing a card home for the first time', '52'], ['Sealing a card you’ve got already', '28'], ['Making up with a Big Sulk', '12 to 59'], ['A present', '8 to 16'], ['Every minute you’re out', '4'], ['Calming everybody', '60'], ['Every minute of an encore', '9'], ['[[games|A mini game]]', String(WL.PLAY.pays)], ['An egg', `1, and ${WL.EGGS.gold} for the golden one`], ['The dress rehearsal, once', String(WL.LESSON.pays)], ['[[home/stickers|A sticker]]', `${Math.min(...Object.values(WL.STICKERS).map(s => s.candy || 1e9))} to ${Math.max(...Object.values(WL.STICKERS).map(s => s.candy || 0))}`]]},
            {h: 'Where it goes'},
            {table: ['', 'For the lot'], rows: [['[[things/charms|Charms]]', big(charms)], ['[[wardrobe|Costumes]]', big(dress)], ['[[wardrobe/parts|Hats, wings, wands and the rest]]', big(parts)], ['[[mallow/paths|Teaching Mallow]]', big(pet)], ['[[mallow/hats|Things for Mallow to wear]]', big(wear)], ['[[home/bedroom|Doing up the bedroom]]', big(room)], ['**Everything there is**', `**${big(charms + dress + parts + pet + wear + room)}**`]], cap: 'A good deal of it turns up by itself. Stickers give away costumes, and a costume brings its own hat, wings and wand.'},
            'And three at a time for toast. Mallow would like that mentioned.',
            {h: 'What to buy first'},
            `Charms, because they’re always working. The Wand Charm and the Heart Charm for getting further, the Basket Charm for getting there quicker, and the Clover Charm if you’re playing the long game. The ${WL.CHARMS.again.name} is ${WL.CHARMS.again.cost[0]}, and it gets you back up once every single adventure.`
        ];
    });

    page('start/tips', 'Small pieces of advice', 'clover', 'Things that would have been useful to know.', () => [
        {h: 'When you’re new'},
        {ul: ['You can outrun anybody who isn’t charging at you. Walk in big circles and let them trail after you in a clump.', 'Don’t chase every wishdrop. A wish magnet turns up every minute or so, sooner or later, and fetches everything you’ve walked past.', 'If something’s about to land on you there’s a pink shape on the ground first. Look at the ground, not at them.', 'Take a new card over a trinket for your first few choices. Two cards cover for each other.', 'When you’re low on sparkle an arrow points to the nearest heart cookie. Follow it.']},
        {h: 'When you’ve got the hang of it'},
        {ul: ['Settle on a [[pairs|pair]] early. Two cards at level 6 become something much better than either of them, and that gives you a space back.', 'One card for crowds, one for big single people, one that keeps you safe. Then trinkets.', `Two [[cards|elements]] is the limit, and they count even after they’ve paired up. Choose the second one on purpose.`, 'Match your trinkets to your cards. Every card has a [[things/favourites|favourite]], and it makes a real difference when she gets it.', `The first crowned one arrives at ${mins(F.plan('park').events.find(e => e.k === 'crown').t)}. Be ready for it: that’s your first present.`, 'Take luck early or not at all.']},
        {h: 'When you’re showing off'},
        {ul: ['Wake a [[sulks|Big Sulk]] early. They get tougher with everybody else, and the thank you is always at least an Epic upgrade.', 'They won’t be woken when a card’s nearly due. Go straight after you’ve sealed one.', 'Save your Grand Wish for a card or a Big Sulk. It hits them more than twice as hard, and clears the air.', 'Seal a card without being bumped once and what she brings with her is Epic instead of Superior.', 'If two of your pairs seem to be looking at each other, let them.']}
    ]);

    page('start/words', 'What things are called', 'note', 'A short dictionary.', () => [{dl: K.notes.words}]);

    /* ================================================================ at home */
    page('home/bedroom', 'The bedroom', 'moon', 'Where you start, and what happens if you poke it.', () => [
        'Miri’s bedroom starts out tidy. It doesn’t last. Every card you bring home leaves a present, and everybody you calm down sends something.',
        'The window tells the real time. If it’s dark where you are, it’s dark in there.',
        {h: 'What you can press'},
        {table: ['Press', 'And you get'], rows: [['The box of cards', '[[cards|The album]]'], ['The mirror, or the dress rail', '[[wardrobe|The dressing room]]'], ['The desk', '[[home/diary|The diary]]'], ['The corkboard', '[[home/photos|Your photographs]]'], ['The little box on the bedside table', '[[things/charms|The charm bracelet]]'], ['The toy box', '[[games|The mini games]]'], ['Mallow’s basket', '[[mallow|Mallow]]'], ['The window', 'Out for an adventure'], ['The bookshelf', 'Field notes on every [[fusses|Fuss]] you’ve met'], ['The bed or the rug', 'New wallpaper, a bedspread or a rug'], ['The lamp', 'It’s a lamp'], ['Miri, or Mallow', 'You’ll see']]},
        {h: 'Visitors', id: 'plushes'},
        'Soothe sixty of any one sort of Fuss and somebody sends you a small plush one. There’s room for sixteen, so once you’ve more than that they take it in turns, a day at a time.',
        'The last [[sulks|Big Sulk]] you made up with is usually there too, having dropped in for tea.',
        {h: 'Doing it up', id: 'decorate'},
        ...Object.values(WL.DECOR).map(d => ({table: [d.name, 'Star candy'], rows: Object.values(d.list).map(l => [l[0], l[1] ? String(l[1]) : 'Yours already'])})),
        'You can see any of them in the room before you decide.'
    ]);

    page('home/photos', 'Photographs', 'camera', 'Mallow takes one at the end of every adventure.', () => [
        `Mallow takes a photograph every time you seal a card and every time an adventure ends, however it ended. There’s also a camera in the dressing room. They’re all kept in the diary, up to twenty-four, and then the oldest one goes to make room. One you’ve pinned up won’t go unless they’re all pinned up.`,
        `The corkboard holds six. It shows the newest ones until you choose for yourself: press the board, then press a photograph to put it up or take it down.`,
        'Your photographs are only kept in this browser. Nobody else can see them, and if you clear the browser’s data they go too.'
    ]);

    page('home/settings', 'Settings', 'query', 'What each of them does.', () => [
        {table: ['Setting', 'What it does'], rows: [['Music, Sounds', 'How loud. They’re separate.'], ['Mood', 'How hard it is. See [[start/moods|Moods]]. It counts from your next adventure.'], ['Automatic targeting', 'On: the cards choose who to aim at. Off: they favour wherever you point.'], ['Sparkles', 'Fewer is easier to read, and easier on an older phone.'], ['Screen shake', 'All the way down is off.'], ['Camera distance', 'Further back shows more. Closer in shows the dress.'], ['Little map', 'Off, small or big.'], ['Pointer', 'The mouse pointer has a star on it so you can find it. There’s a bigger one.'], ['Numbers', 'Show how much each spell soothes, floating up as it happens.'], ['Transformation and sealing scenes', 'The bits with the camera work. You can skip any of them, or turn them all off.'], ['Picture quality', 'Auto keeps an eye on how your computer’s doing and gives a little if it’s struggling.'], ['The wiki', 'This. Hello.']]},
        'If your computer or phone is set to reduce motion, the game starts with less shaking and fewer sparkles.'
    ]);

    /* ================================================================ under the lid */
    page('inside/how', 'How it’s made', 'gem', 'No engine, no libraries, and nothing to install.', () => [
        `The whole game is one web page and ${G.files.length} scripts, read in order. There’s no engine and nothing is built or installed: what’s in the folder is what runs.`,
        {h: 'Nothing arrives ready-made'},
        'There are no 3D models, no textures and no sound files. When you open the wardrobe, each dress is cut out and sewn in code. When the game starts, every instrument is worked out from scratch and then played. The only pictures that arrive finished are the postcards on the Adventure and Games pages and the back of the cards. The lettering comes from Google Fonts.',
        {h: 'How it’s drawn'},
        {ul: ['It’s WebGL 2, talked to directly.', 'Everything’s coloured the way old animation was: one light tone, one shade tone with some lavender in it, and a crisp line between them. Then an ink line round the outside.', 'Every person is the same puppet in different clothes, with seventeen proper joints and as many springy ones as the hair and skirts ask for.', 'Crowds are drawn all at once. Each Fuss is one small model, and the graphics card does the waddling.', 'If the picture starts to stutter it quietly gets a little softer, and sharpens up again when it can.']},
        {h: 'How it hangs together'},
        'Everything lives on one object called `WL`. The parts don’t call each other much. They say something out loud, like `WL.emit(\'union\', id)`, and whoever’s interested has already said `WL.on(\'union\', …)`.',
        'The numbers are kept away from the waving about. What a card is lives in `cards.js`; what she does on the screen lives in `magic.js` and its neighbours. That’s also why this wiki can read them.',
        {h: 'Winding the clock on'},
        'In the browser’s console, `WL.Main.skip(60)` plays the next sixty seconds straight away. It’s there for testing. It doesn’t dodge for you.'
    ]);

    page('inside/files', 'What’s in each file', 'page', 'And what each one says about itself.', () => [
        `They’re all in \`demo/wishlight-cards/js/\`, and they’re loaded in this order. Each one starts by saying what it’s for, and this is that.`,
        {table: ['File', 'In its own words'], rows: G.files.map(f => ['`' + f[0] + '.js`', f[1]])}
    ]);

    page('inside/adding', 'Adding something new', 'plus', 'Where a new card, creature, place or dress has to go.', () => [
        'Most new things are a set of numbers in one file and a drawing in another. The game finds them by their id, so use the same one everywhere.',
        {h: 'A card'},
        {ol: ['Add her to `WL.CARDS` in `cards.js`: name, three colours, an icon, a costume, her words, and six of every number, one for each level. `start: true` if she never left. `stage` if she has to be found.', 'Write her spell, with the same id, next to the others in `magic.js`, `elements.js` or `seasons.js`.', 'Give her a background (`BACK`) and a pose (`SIT`) in `art.js`, for her painting.', 'If she has to be caught, `spirits.js` needs her three lines, four moves, and her name on the list of who does what. Then add her id to the place’s `spirits`.', 'She’ll want two friends in `WL.UNIONS` and a favourite thing in `WL.KEEPSAKES`, both in `cards.js`.']},
        {h: 'A Fuss'},
        {ol: ['Describe it in `foes.js` or `strangers.js`: how tough, how quick, how it gets about, and how to build it.', 'Add its id to a place’s `foes`, and to that place’s timetable in `plan`.']},
        {h: 'A place'},
        {ol: ['It’s a file of its own, like `park.js`: a name, a sky, some weather, who lives there, a timetable and a `make()` that builds it.', 'Add its id to `WL.STAGE_IDS` and say how it’s opened in `WL.GATES`, both in `places.js`.', 'It needs a postcard in `img/`, a tune in `audio.js`, colours for its ten eggs in `eggs.js`, and four Big Sulks for the corners.']},
        {h: 'A costume'},
        {ol: ['Add it to `costumes.js` or `regalia.js`. Each has its own cut.', 'Give it a price in `WL.PRICE`, at the top of `screens.js`.']},
        {h: 'A mini game'},
        {ol: ['A file with a class that extends `WL.Game`, and an entry in `WL.GAMES` that says where it’s played.', 'Add its id to `WL.GAME_IDS` in `games.js`, and a picture called `g-` and its id in `img/`.']},
        {h: 'A sticker or a diary page'},
        'One line each in `words.js`. Stickers have a test, `ok`, and diary pages have a `when`.',
        {h: 'And the wiki'},
        'It notices by itself. New cards, Fusses, places, costumes and stickers turn up here with all the right numbers. What it can’t do is draw the picture or give any advice, so a new thing shows its icon until somebody puts a picture in `wiki/img/`, and goes without tips until somebody writes some in `wiki/js/notes.js`.'
    ]);

    page('inside/save', 'The save file', 'lock', 'What the diary remembers, and where it’s kept.', () => [
        'Everything’s kept in this browser, in local storage, under the name `wishlight.diary`. Nothing’s sent anywhere. Clearing the browser’s data clears the diary, and another browser has a diary of its own.',
        'If it can’t be read for some reason, a copy is put aside as `wishlight.diary.unreadable` before a new one is started.',
        {table: ['Kept as', 'What it is'], rows: [['`candy`, `candyAll`', 'What’s in the purse now, and everything that’s ever been in it'], ['`runs`, `wins`, `time`', 'Adventures, how many ended well, and seconds spent out'], ['`cards`, `bond`, `met`', 'Who’s home and since when, how well they know you, and who’s been seen'], ['`unions`, `keeps`, `sets`', 'Pairs, favourite things and matching trinkets, and how many times each'], ['`stages`, `best`', 'Which places are open, and the best afternoon in each'], ['`foes`, `soothed`', 'How many of each Fuss, and altogether'], ['`sulks`', 'Big Sulks you’ve made up with, the quickest time, and a star for the dare'], ['`owned`, `parts`, `look`, `colours`', 'The wardrobe, and what’s on'], ['`charms`, `pet`, `room`', 'The bracelet, Mallow and the bedroom'], ['`games`, `eggs`', 'Best scores, and which eggs you’ve kept'], ['`wishes`, `diary`, `stickers`', 'What’s been found and read'], ['`photos`, `pins`', 'Up to twenty-four photographs, and which are on the board. By far the heaviest thing in there'], ['`opts`', 'Settings'], ['`told`, `seen`', 'What Mallow has already mentioned, and what’s already been looked at']]},
        'To start again from nothing, press *Start a new diary* in Settings. It asks first.'
    ]);

    page('inside/wiki', 'About this wiki', 'bow', 'Where it gets its facts, and why some of the pages are sealed.', () => [
        'The numbers on these pages aren’t typed in. They’re read out of the game’s own files every time you open the wiki, so they can’t go out of date. The advice is typed in, so it could. The pictures were all drawn by the game.',
        {h: 'Sealed pages', id: 'sealed'},
        'Some things are nicer to find for yourself. Those are sealed: which cards make a pair, everybody’s favourite thing, and one or two other surprises. You’ll get a hint, and a button to peel it open if you’d rather know.',
        'If you’ve played in this browser, the wiki has a look in your diary and leaves out the seals on anything you’ve already found. It only looks. It never writes in it, and nothing leaves your computer.',
        {el: () => K.sealer()},
        {h: 'Keeping it up to date'},
        'The wiki lives in `demo/wishlight-cards/wiki/`. `facts.js` reads the game, `notes.js` and `guides.js` are the words, `pages.js` lays them out and `wiki.js` turns the pages. If a script in the game is added or renamed, the list at the bottom of `wiki/index.html` needs to match.'
    ]);

    /* what each file says at the top of itself */
    G.files = [
        ['core', 'What everything else stands on: numbers, vectors, matrices, easing, a few wires, and the save file.'], ['mesh', 'The sewing box. Every model in the game is cut out here: balls, tubes, ribbons, frills, puffy stars, and soft blobs that melt into each other. Nothing is loaded from anywhere.'], ['shaders', 'What the graphics card is told.'], ['gl', 'The stage hands: talks to the graphics card, draws the shadows, the paint, the ink lines and the glow, and takes the photographs.'], ['paint', 'The paint box: every texture in the game, drawn by hand (well, by code) on ordinary 2D canvases.'], ['doll', 'The dolls: Miri, and every card spirit, are the same clever puppet in different clothes.'], ['sewing', 'Pattern pieces. A costume is a list of these: bodice, skirt, sleeves, bows, boots.'], ['wardrobe', 'Hair, hats, wings, wands and every costume. A look is a handful of names; dress() turns it into a doll.'], ['costumes', 'Every outfit on the rail. Each has its own cut, not just its own colour.'], ['regalia', 'What the elements and the helpers wear. The newest things on the rail, and the heaviest, in one case.'],
        ['mallow', 'Part kitten, part sugar glider, part bunny with ideas above its station.'], ['foes', 'The Fusses. Ordinary things that got a drop of spilt wishlight on them and woke up in a mood.'], ['strangers', 'Fusses from further off. Same hinges, same bad moods, different neighbours.'], ['places', 'Set building. A place is a plan, a lot of bits stood on it, and somewhere to bump into.'], ['props', 'Furniture for the world: lamps, benches, whales.'], ['sulks', 'The Big Sulks: who they are and where they sit.'], ['corners', 'Twelve more Big Sulks.'], ['park', 'Petalbrook Park. Spring, all year, by order of the council.'], ['school', 'Fernhollow Academy, after the bell. The homework gets out at night.'], ['clouds', 'The Cloud Kingdom. Where balloons go when you let go, and socks go when you weren’t looking.'], ['lane', 'Lantern Lane. It’s the thirty-first. It has been the thirty-first for quite some time.'], ['globe', 'The Snow Globe. There’s a village in there, and everyone in it has had too much pudding.'], ['hush', 'Hushaby Wood. The trees are only pretending to be asleep, apart from one, who means it.'], ['garden', 'The back garden. If anybody falls over it’ll only be in front of the tomatoes.'],
        ['fx', 'Sparkle department. Petals, rings, ribbons and numbers, all cheap, all recycled.'], ['cards', 'The Wishlight Cards themselves, plus everything else that can turn up when Miri levels up. Numbers live here.'], ['words', 'What everybody says.'], ['spirits', 'The cards that got away, and the ones who were lent out. Each is a person having a day.'], ['magic', 'What each card does when Miri waves the wand.'], ['elements', 'The four elements, the four helpers, and what happens when one of each hold hands.'], ['pairs', 'Everybody’s other friend, and what happens when two pairs hold hands.'], ['seasons', 'The three cards Gran lent out, each of whom turned into a time of year while she was away.'], ['huffs', 'What happens if you wake a Big Sulk. You can always see it coming, and there’s always somewhere to stand.'], ['tricks', 'Whatever’s peculiar about a place: doors to knock on, a train to catch, somewhere to step into and come out of somewhere else.'], ['run', 'One afternoon’s adventure. Everything that moves, bumps, drops or levels up is looked after here.'], ['trinkets', 'The top drawer: every trinket Miri can put in her pockets, made small and photographed for the cards.'], ['art', 'Card paintings and portraits. The spirits sit for these in person.'], ['audio', 'The music room. Every instrument is worked out from scratch at the start, then played like a proper sampler.'], ['scenes', 'The bits with the camera work: sealing a card, getting changed, and the title. Every one of them can be skipped.'], ['room', 'Miri’s bedroom. It starts tidy.'],
        ['pointer', 'The mouse pointer. A plain white arrow on a pale pink path is no use to anybody.'], ['input', 'Keyboard, mouse, controller, thumbs. Whoever moved last is in charge.'], ['ui', 'Paper, glue and ribbon: the small things every page of the diary is made from.'], ['map', 'Mallow’s map: the place itself, from a very long way up, with everything worth walking to drawn on afterwards in felt tip.'], ['hud', 'Everything drawn over the top while Miri is busy.'], ['lesson', 'The dress rehearsal. Mallow explains things, and the whole garden waits politely until Mallow has finished.'], ['games', 'The playground: the part that all the small games share.'], ['seek', 'Hide and seek, out the back. Mallow is extremely good at it, apart from the ears.'], ['eggs', 'The egg hunt. Mallow hid them. Mallow has forgotten where.'], ['ducks', 'Ducks in a Row. There ought to be nine of them in that fountain, and there’s one, and she’s counted twice.'], ['tunes', 'Copycat, on the big piano behind the Academy. Mallow plays it, you play it back.'], ['sheep', 'Counting sheep. Mallow’s helping by not being tired.'], ['yawn', 'What’s the Time, Mr Yawn? It’s like the one with the wolf, only he isn’t hungry.'], ['lollies', 'Lolly Rain. It couldn’t have gone better if anybody had planned it.'], ['snowmen', 'Wonky Snowmen. Mallow does the lifting, you say when.'], ['screens', 'Every page of the diary, and the overlays that interrupt an adventure.'], ['main', 'The bit that turns the pages: loading, going out, coming home, and keeping the pictures smooth.']
    ];
})();
