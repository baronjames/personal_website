/* Everything there is to buy, hire, learn, find, visit or be told off by.
 * Rules live in rules.js; this file is only content, so balancing mostly happens here. */
(function (root) {
    'use strict';
    const FL = root.FL = root.FL || {};
    const D = FL.D = {};

    D.RES = {cash: 'Cash', fuel: 'Fuel', parts: 'Parts', favour: 'Favours'};

    /* ------------------------------------------------------------------ trucks
     * a: Hustle, d: Grit, lo-hi: pressure per truck, hp: nerve, sp: hexes a turn, shots: horn blasts
     * pal: pallets, km: how far it goes in a week (100 = one tile of highway), fuel: per tile, up: weekly upkeep
     * grow: how many a dealer gets in each month, fx: special behaviour in a showdown */
    D.UNITS = {
        ute: {name: 'Ute', many: 'Utes', tier: 1, a: 4, d: 3, lo: 2, hi: 4, hp: 14, sp: 7, shots: 0, pal: 1, km: 3400, fuel: 0.01, up: 8, grow: 5, cost: {cash: 250}, fx: ['dart'], next: 'ute2', verb: 'does a lap of', text: 'Drives in, makes its point, drives back out.'},
        ute2: {name: 'V8 Ute', many: 'V8 Utes', tier: 1, a: 6, d: 4, lo: 3, hi: 5, hp: 17, sp: 8, shots: 0, pal: 1, km: 3500, fuel: 0.012, up: 11, cost: {cash: 340}, base: 'ute', fx: ['dart'], verb: 'does a loud lap of', text: 'The same ute, but you can hear it from Tuesday.'},
        van: {name: 'Courier Van', many: 'Courier Vans', tier: 2, a: 5, d: 4, lo: 3, hi: 6, hp: 20, sp: 5, shots: 10, pal: 3, km: 3250, fuel: 0.014, up: 14, grow: 4, cost: {cash: 420}, fx: [], next: 'van2', verb: 'beeps at', text: 'Beeps from a distance. Never quite makes eye contact.'},
        van2: {name: 'Express Van', many: 'Express Vans', tier: 2, a: 6, d: 5, lo: 4, hi: 6, hp: 23, sp: 6, shots: 16, pal: 3, km: 3350, fuel: 0.016, up: 18, cost: {cash: 600}, base: 'van', fx: ['twice'], verb: 'beeps twice at', text: 'Beeps twice. The second one is personal.'},
        rigid: {name: 'Rigid Truck', many: 'Rigid Trucks', tier: 3, a: 7, d: 8, lo: 5, hi: 8, hp: 36, sp: 5, shots: 0, pal: 8, km: 3000, fuel: 0.026, up: 28, grow: 3, cost: {cash: 900}, fx: ['answer2'], next: 'rigid2', verb: 'drops a tail-lift on', text: 'Answers back twice a round. The beeper is always on.'},
        rigid2: {name: 'Crane Truck', many: 'Crane Trucks', tier: 3, a: 8, d: 10, lo: 6, hi: 9, hp: 42, sp: 5, shots: 0, pal: 9, km: 3000, fuel: 0.028, up: 36, cost: {cash: 1250}, base: 'rigid', fx: ['answerAll'], verb: 'swings a crane at', text: 'Answers back every time. Has a crane, and opinions.'},
        reefer: {name: 'Reefer', many: 'Reefers', tier: 4, a: 9, d: 9, lo: 7, hi: 10, hp: 42, sp: 5, shots: 0, pal: 10, cold: 10, km: 3000, fuel: 0.034, up: 42, grow: 2, cost: {cash: 1400, parts: 1}, fx: ['chill'], next: 'reefer2', verb: 'gives the cold shoulder to', text: 'Carries refrigerated freight. Whoever it leans on slows right down.'},
        reefer2: {name: 'Deep Freeze', many: 'Deep Freezes', tier: 4, a: 11, d: 10, lo: 8, hi: 12, hp: 50, sp: 6, shots: 0, pal: 12, cold: 12, km: 3050, fuel: 0.036, up: 52, cost: {cash: 1950, parts: 2}, base: 'reefer', fx: ['chill', 'numb'], verb: 'frosts over', text: 'Slows them down and takes the fight out of them. Smells faintly of peas.'},
        semi: {name: 'Semi-trailer', many: 'Semi-trailers', tier: 5, a: 12, d: 12, lo: 14, hi: 20, hp: 90, sp: 6, shots: 0, pal: 22, km: 2800, fuel: 0.054, up: 75, grow: 2, cost: {cash: 2500, parts: 2}, fx: ['runup'], next: 'semi2', verb: 'leans on', text: 'Hits harder the longer its run-up. Turns circle of a small suburb.'},
        semi2: {name: 'Aero Semi', many: 'Aero Semis', tier: 5, a: 14, d: 13, lo: 16, hi: 22, hp: 100, sp: 7, shots: 0, pal: 24, km: 2900, fuel: 0.054, up: 90, cost: {cash: 3400, parts: 3}, base: 'semi', fx: ['runup'], verb: 'glides into', text: 'Chrome, fairings and a bed with an actual mattress.'},
        bdub: {name: 'B-double', many: 'B-doubles', tier: 6, a: 15, d: 15, lo: 26, hi: 34, hp: 150, sp: 6, shots: 0, pal: 34, km: 2700, fuel: 0.076, up: 130, grow: 1, cost: {cash: 4500, parts: 4}, fx: ['line'], next: 'bdub2', verb: 'boxes in', text: 'The back trailer gets whoever is standing behind them, too.'},
        bdub2: {name: 'B-triple', many: 'B-triples', tier: 6, a: 17, d: 17, lo: 30, hi: 38, hp: 180, sp: 6, shots: 0, pal: 46, km: 2700, fuel: 0.09, up: 165, cost: {cash: 6200, parts: 6}, base: 'bdub', fx: ['line'], verb: 'boxes in', text: 'The front arrives on a different day to the back.'},
        train: {name: 'Road Train', many: 'Road Trains', tier: 7, a: 20, d: 20, lo: 50, hi: 60, hp: 300, sp: 5, shots: 0, pal: 64, km: 2600, fuel: 0.12, up: 240, grow: 1, cost: {cash: 9000, parts: 8, favour: 1}, fx: ['steady', 'quiet'], next: 'train2', verb: 'arrives at', text: 'Can’t be stopped, slowed or answered. Three trailers and a horizon.'},
        train2: {name: 'Quad Road Train', many: 'Quad Road Trains', tier: 7, a: 24, d: 24, lo: 60, hi: 75, hp: 380, sp: 6, shots: 0, pal: 88, km: 2600, fuel: 0.144, up: 300, cost: {cash: 12500, parts: 12, favour: 2}, base: 'train', fx: ['steady', 'quiet'], verb: 'continues through', text: 'Four trailers. It has its own weather and its own council.'},

        /* things you meet on the road, some of whom will come along */
        bike: {name: 'Cyclist', many: 'Cyclists', tier: 0, wild: true, a: 3, d: 2, lo: 1, hi: 2, hp: 5, sp: 8, shots: 0, pal: 0, km: 2600, fuel: 0, up: 1, cost: {cash: 60}, fx: ['swarm'], verb: 'surrounds', text: 'Harmless alone. They are never alone.'},
        postie: {name: 'Postie Bike', many: 'Postie Bikes', tier: 1, wild: true, a: 5, d: 3, lo: 2, hi: 3, hp: 10, sp: 8, shots: 6, pal: 1, km: 3200, fuel: 0.004, up: 5, cost: {cash: 210}, fx: [], verb: 'flicks a card at', text: 'Leaves a “Sorry we missed you” card. It stings.'},
        magpie: {name: 'Magpie', many: 'Magpies', tier: 1, wild: true, a: 7, d: 1, lo: 1, hi: 3, hp: 5, sp: 10, shots: 0, pal: 0, km: 3600, fuel: 0, up: 1, cost: {cash: 120}, fx: ['quiet', 'fly'], verb: 'swoops', text: 'It’s spring somewhere.'},
        kombi: {name: 'Kombi', many: 'Kombis', tier: 2, wild: true, a: 4, d: 7, lo: 2, hi: 5, hp: 26, sp: 4, shots: 0, pal: 2, km: 2700, fuel: 0.016, up: 10, cost: {cash: 380}, fx: ['calm'], verb: 'drifts into', text: 'Can’t be hurried and can’t be upset.'},
        icecream: {name: 'Ice Cream Van', many: 'Ice Cream Vans', tier: 3, wild: true, a: 6, d: 6, lo: 3, hi: 6, hp: 25, sp: 5, shots: 6, pal: 2, cold: 2, km: 2900, fuel: 0.018, up: 16, cost: {cash: 650}, fx: ['cheer'], verb: 'plays Greensleeves at', text: 'Everyone on its side is in a better mood.'},
        nomad: {name: 'Grey Nomad', many: 'Grey Nomads', tier: 3, wild: true, a: 5, d: 10, lo: 3, hi: 6, hp: 34, sp: 3, shots: 0, pal: 1, km: 2300, fuel: 0.024, up: 14, cost: {cash: 700}, fx: ['stick'], verb: 'pulls out in front of', text: 'Nobody gets past a caravan.'},
        tow: {name: 'Tow Truck', many: 'Tow Trucks', tier: 4, wild: true, a: 9, d: 9, lo: 5, hi: 9, hp: 34, sp: 6, shots: 0, pal: 0, km: 3200, fuel: 0.024, up: 30, cost: {cash: 1000}, fx: ['stick'], verb: 'hooks up', text: 'Was here before the accident. Won’t let go.'},
        works: {name: 'Roadworks Crew', many: 'Roadworks Crews', tier: 4, wild: true, a: 7, d: 13, lo: 4, hi: 6, hp: 44, sp: 2, shots: 10, pal: 0, km: 2000, fuel: 0.01, up: 30, cost: {cash: 1100}, fx: ['slowshot'], verb: 'turns the sign to SLOW for', text: 'One working, five watching. All of them hold signs.'},
        header: {name: 'Harvester', many: 'Harvesters', tier: 5, wild: true, a: 12, d: 10, lo: 12, hi: 18, hp: 85, sp: 3, shots: 0, pal: 6, km: 2000, fuel: 0.06, up: 60, cost: {cash: 2600, parts: 1}, fx: ['wide'], verb: 'mows', text: 'Gets everyone standing next to it.'},
        haul: {name: 'Mine Haul Truck', many: 'Mine Haul Trucks', tier: 8, wild: true, a: 26, d: 26, lo: 65, hi: 85, hp: 420, sp: 4, shots: 0, pal: 90, km: 1900, fuel: 0.24, up: 400, cost: {cash: 16000, parts: 12}, fx: ['steady', 'quiet'], verb: 'does not notice', text: 'The wheels are taller than your office. It may not know you’re there.'}
    };
    Object.keys(D.UNITS).forEach(k => {
        const u = D.UNITS[k];
        u.id = k;
        // rough worth in a scrap: used by the rivals to pick fights and by everyone to price things
        u.val = Math.round(Math.sqrt(u.hp * (u.lo + u.hi) / 2 * (1 + 0.05 * u.a) * (1 + 0.04 * u.d)) * (u.shots ? 1.22 : 1) * (1 + 0.02 * (u.sp - 5)) * (0.9 + 0.035 * Math.min(7, u.tier)) * 10) / 10;
    });
    D.FX = {
        dart: ['Drive-by', 'Drives back to where it started after leaning on someone.'],
        twice: ['Double beep', 'Sounds its horn twice.'],
        answer2: ['Answers back', 'Can answer back twice each round.'],
        answerAll: ['Always answers', 'Answers back every time.'],
        chill: ['Cold shoulder', 'Slows down whoever it leans on.'],
        numb: ['Freezer burn', 'Whoever it leans on loses 3 Hustle.'],
        runup: ['Run-up', '+6% pressure for every hex travelled first.'],
        line: ['Long vehicle', 'Also hits whoever is directly behind.'],
        steady: ['Can’t be stopped', 'Smoko, slowing and towing don’t work on it.'],
        quiet: ['No comeback', 'Nobody gets to answer back.'],
        swarm: ['Bunch', '+25% pressure while there are ten or more.'],
        fly: ['Over the top', 'Ignores whatever is in the way.'],
        calm: ['Unbothered', 'Morale never moves, either way.'],
        cheer: ['Good mood', '+1 morale for its whole side.'],
        stick: ['Won’t budge', 'Trucks next to it can’t drive off.'],
        slowshot: ['SLOW sign', 'Its horn slows the target.'],
        wide: ['Wide load', 'Hits every neighbour at once.']
    };
    /* How many is that? Same idea as counting a horde, but at a servo. */
    D.CROWD = [[1, 'One'], [2, 'A couple of'], [3, 'A few'], [6, 'Several'], [11, 'A line-up of'], [21, 'Heaps of'], [41, 'A traffic jam of'], [81, 'A long weekend of'], [161, 'All of the']];

    /* ------------------------------------------------------------------ what a driver is like */
    D.PRIMS = {
        hustle: ['Hustle', 'Each point adds 5% to the pressure your convoy puts on.'],
        grit: ['Grit', 'Each point takes 2.5% off the pressure put on you.'],
        charm: ['Charm', 'Makes tricks stronger, and adds 1% to every delivery.'],
        stamina: ['Stamina', 'Ten coffees each, and 1% more distance a week.']
    };
    D.CLASSES = {
        linehauler: {name: 'Linehauler', grow: [30, 32, 10, 28], start: [1, 2, 0, 1], likes: {linehaul: 6, fuel: 4, loading: 4, bullbar: 4, cold: 3, mates: 2, lean: 3, mechanic: 2}},
        owner: {name: 'Owner-Driver', grow: [48, 24, 6, 22], start: [3, 1, 0, 0], likes: {lean: 7, bullbar: 5, linehaul: 4, dice: 3, bush: 3, horn: 3, mechanic: 2, haggle: 2}},
        courier: {name: 'Courier', grow: [28, 18, 24, 30], start: [1, 0, 1, 2], likes: {horn: 6, scout: 5, linehaul: 5, bush: 4, dice: 3, haggle: 3, podcasts: 2, caffeine: 2}},
        dispatcher: {name: 'Dispatcher', grow: [8, 14, 42, 36], start: [0, 0, 2, 2], likes: {yarns: 8, caffeine: 6, podcasts: 4, scout: 3, haggle: 3, hustleside: 3, skin: 2, network: 2}},
        mechanic: {name: 'Mechanic', grow: [20, 44, 12, 24], start: [0, 3, 0, 1], likes: {mechanic: 8, bullbar: 6, fuel: 5, loading: 3, lean: 3, cold: 3, skin: 3, bush: 2}},
        rep: {name: 'Sales Rep', grow: [12, 18, 48, 22], start: [0, 1, 3, 0], likes: {haggle: 7, network: 6, hustleside: 6, mates: 5, yarns: 3, dice: 2, podcasts: 2, cold: 2}}
    };
    D.RANKS3 = ['', 'L-plates', 'P-plates', 'Full licence'];
    D.SKILLS = {
        linehaul: {name: 'Linehaul', icon: 'road', per: [0.1, 0.2, 0.3], text: p => '+' + p + '% distance every week.'},
        bush: {name: 'Bush Bashing', icon: 'bush', per: [0.2, 0.35, 0.5], text: p => 'Dirt and open country cost ' + p + '% less to cross.'},
        loading: {name: 'Load Master', icon: 'pallet', per: [0.1, 0.2, 0.35], text: p => 'Fits ' + p + '% more pallets on.'},
        fuel: {name: 'Fuel Sense', icon: 'drop', per: [0.15, 0.3, 0.45], text: p => 'The convoy burns ' + p + '% less fuel.'},
        haggle: {name: 'Haggling', icon: 'coin', per: [0.06, 0.12, 0.2], text: p => 'Deliveries pay ' + p + '% more.'},
        lean: {name: 'Leaning', icon: 'fist', per: [0.1, 0.2, 0.3], text: p => '+' + p + '% pressure up close.'},
        horn: {name: 'Air Horn', icon: 'horn', per: [0.12, 0.25, 0.5], text: p => '+' + p + '% pressure from horns.'},
        bullbar: {name: 'Bullbar', icon: 'shield', per: [0.05, 0.1, 0.16], text: p => '−' + p + '% pressure taken.'},
        mechanic: {name: 'Mechanic', icon: 'spanner', per: [0.15, 0.3, 0.45], text: p => p + '% more of the trucks you lose come back after a win.'},
        yarns: {name: 'Yarn Spinning', icon: 'speech', per: [0.1, 0.2, 0.35], text: (p, r) => 'Tricks are ' + p + '% stronger' + (r > 1 ? ', and you can learn ' + (r > 2 ? 'any trick.' : 'second-rate and good ones.') : '.')},
        scout: {name: 'Local Knowledge', icon: 'eye', per: [1, 3, 5], flat: true, text: p => 'Sees ' + p + (p === 1 ? ' tile' : ' tiles') + ' further.'},
        hustleside: {name: 'Side Hustle', icon: 'cash', per: [120, 280, 550], flat: true, text: p => 'Brings in $' + p + ' a week. Don’t ask.'},
        mates: {name: 'Mateship', icon: 'heart', per: [1, 2, 3], flat: true, text: p => '+' + p + ' morale.'},
        dice: {name: 'Two-Up', icon: 'dice', per: [1, 2, 3], flat: true, text: p => '+' + p + ' luck.'},
        cold: {name: 'Cold Chain', icon: 'snow', per: [0.15, 0.3, 0.5], text: p => 'Refrigerated freight pays ' + p + '% more.'},
        network: {name: 'Networking', icon: 'card', per: [0.1, 0.2, 0.3], text: p => 'Buyouts cost ' + p + '% less, and people on the road are more likely to join.'},
        podcasts: {name: 'Podcasts', icon: 'ear', per: [0.1, 0.2, 0.3], text: p => '+' + p + '% experience.'},
        caffeine: {name: 'Caffeine', icon: 'mug', per: [0.25, 0.5, 1], text: p => '+' + p + '% coffee.'},
        skin: {name: 'Thick Skin', icon: 'wall', per: [0.1, 0.2, 0.3], text: p => p + '% chance to ignore a trick.'}
    };
    D.SKILL_MAX = 6;

    /* Two each. They come with the driver and don’t wash off. */
    D.TRAITS = {
        early: {name: 'Early riser', text: 'Two more tiles a week. Tells everyone.', fx: {km: 200}, says: ['Been up since three.', 'Best part of the day. You missed it.']},
        lead: {name: 'Lead foot', text: 'Four more tiles a week, and a $60 fine most weeks.', fx: {km: 400, fines: 60}, says: ['It’s a guideline.', 'The camera flashed. I smiled.']},
        grump: {name: 'Grump', text: '+2 Grit, −1 morale.', fx: {grit: 2, morale: -1}, says: ['What.', 'It’ll rain. Watch.']},
        talker: {name: 'Talker', text: '+2 Charm, two fewer tiles a week.', fx: {charm: 2, km: -200}, says: ['Long story short. Well. Long story.', 'So I said to them, I said.']},
        homebody: {name: 'Homebody', text: '+1 morale near home, −1 a long way from it.', fx: {homebody: 1}, says: ['Is it far?', 'I’ve got tomatoes in.']},
        wanderer: {name: 'Wanderer', text: '+1 morale and +2 tiles a week when a long way from home.', fx: {wanderer: 1}, says: ['Never been this way. Good.', 'Home’s where the handbrake is.']},
        tight: {name: 'Tightwad', text: 'Half wages, and 10% less fuel.', fx: {wage: -0.5, fuel: -0.1}, says: ['I’m not paying that for a sandwich.', 'Coasting. It’s free.']},
        eater: {name: 'Big eater', text: 'Wages half as much again. Trucks have 6% more nerve; there’s always a spare pie.', fx: {wage: 0.5, hp: 0.06}, says: ['We’re stopping for a pie.', 'That was the first pie.']},
        luckyodd: {name: 'Superstitious', text: '+2 luck in odd weeks, −1 in even ones.', fx: {odd: 1}, says: ['Don’t say it’s quiet.', 'Never leave on a Friday. Or a Tuesday.']},
        union: {name: 'Union rep', text: 'Depots they visit don’t strike. Truck upkeep is 10% more.', fx: {union: 1, up: 0.1}, says: ['That’s a break. I’m on a break.', 'Clause nine. Look it up.']},
        owl: {name: 'Night owl', text: 'Sees two tiles further.', fx: {vision: 2}, says: ['Roads are empty at two. Mostly.', 'Saw your lights from Dubbo.']},
        fussy: {name: 'Perfectionist', text: 'Fragile freight pays 25% more and never breaks.', fx: {fragile: 0.25}, says: ['It’s three degrees off square.', 'Who strapped this? I’ll redo it.']},
        brawler: {name: 'Leans hard', text: '+10% pressure up close, −15% with horns.', fx: {melee: 0.1, ranged: -0.15}, says: ['Is that your truck? Was it?', 'We’ll sort it out in the car park.']},
        softie: {name: 'Softie', text: 'People on the road are far more likely to join.', fx: {join: 0.35}, says: ['They looked cold.', 'We can fit one more.']},
        yarner: {name: 'Storyteller', text: '+12% experience, and any driver they meet learns something.', fx: {xp: 0.12, share: 1}, says: ['This was 1994. Different truck.', 'You had to be there. I was.']},
        lucky: {name: 'Lucky', text: '+1 luck.', fx: {luck: 1}, says: ['Green light. Another one.', 'Found twenty bucks.']},
        calm: {name: 'Unflappable', text: 'Ignores a quarter of enemy tricks.', fx: {resist: 0.25}, says: ['Fine.', 'Seen worse. Seen it twice.']},
        knows: {name: 'Knows a bloke', text: 'Trucks cost 12% less wherever they’re parked.', fx: {deal: 0.12}, says: ['I can get you one of those.', 'Don’t mention my name. Mention Trev.']}
    };

    /* spec: what this driver is known for. unit: those trucks are better, skill: that skill grows with level */
    D.DRIVERS = {
        col: {name: 'Col Hartigan', nick: 'Nullarbor Col', lvl: 15, cls: 'linehauler', spec: {unit: 'bdub'}, traits: ['wanderer', 'tight'], skills: {linehaul: 3, loading: 2, fuel: 2, bullbar: 2}, home: 'PER', rare: true,
            look: {skin: 2, face: 'long', age: 3, hair: 'short', hc: 6, beard: 'full', hat: 'akubra', hatc: 1, eyes: 'squint', top: 'flannel', topc: 1, mouth: 'flat', nose: 1.25, bg: 3},
            bio: 'Twenty years in the chair, most of them on the same road. Has crossed the Nullarbor 1,140 times and still slows down for the good bit.'},
        shaz: {name: 'Shaz Nguyen', nick: 'Reverse Beep', lvl: 1, cls: 'owner', spec: {skill: 'lean'}, traits: ['brawler', 'talker'], skills: {lean: 1, horn: 1}, home: 'MEL',
            look: {skin: 3, face: 'round', age: 0, hair: 'pony', hc: 0, hat: 'cap', hatc: 5, eyes: 'none', top: 'hivis', topc: 0, mouth: 'grin', nose: 0.9, bg: 1},
            bio: 'Can put a semi through a gap you wouldn’t walk through. Will describe it to you afterwards, with hands.'},
        merle: {name: 'Merle Abbott', nick: 'Two Sugars', lvl: 2, cls: 'dispatcher', spec: {skill: 'caffeine'}, traits: ['early', 'yarner'], skills: {yarns: 1, caffeine: 1}, home: 'ADL',
            look: {skin: 0, face: 'narrow', age: 3, hair: 'bun', hc: 5, eyes: 'specs', top: 'shirt', topc: 6, mouth: 'smile', nose: 1, bg: 4, extra: 'steam'},
            bio: 'Ran the radio room for eleven years. Knows every driver’s birthday and most of their secrets.'},
        davo: {name: 'Davo Petridis', nick: 'What Map', lvl: 1, cls: 'owner', spec: {skill: 'bush'}, traits: ['lead', 'lucky'], skills: {bush: 1, lean: 1}, home: 'ASP',
            look: {skin: 2, face: 'square', age: 1, hair: 'mullet', hc: 1, beard: 'stubble', eyes: 'sunnies', top: 'singlet', topc: 2, mouth: 'smirk', nose: 1.15, bg: 2},
            bio: 'Has never been lost. Has been in some places nobody else has a name for.'},
        priya: {name: 'Priya Raman', nick: 'Tetris', lvl: 1, cls: 'linehauler', spec: {skill: 'loading'}, traits: ['fussy', 'calm'], skills: {loading: 2}, home: 'SYD',
            look: {skin: 4, face: 'narrow', age: 0, hair: 'braid', hc: 0, hat: 'hardhat', hatc: 4, eyes: 'none', top: 'polo', topc: 5, mouth: 'smile', nose: 0.95, bg: 5},
            bio: 'Once got 23 pallets into a 22-pallet trailer. The door shut. Nobody has tried to open it.'},
        tone: {name: 'Tone Faleolo', nick: 'The Gentle One', lvl: 2, cls: 'mechanic', spec: {unit: 'rigid'}, traits: ['softie', 'eater'], skills: {bullbar: 1, mechanic: 1}, home: 'BNE',
            look: {skin: 4, face: 'square', age: 1, hair: 'curly', hc: 0, beard: 'goatee', eyes: 'none', top: 'hivis', topc: 1, mouth: 'smile', nose: 1.2, fat: 1, bg: 6},
            bio: 'Two metres tall and apologises to doors. People move their cars before being asked.'},
        waz: {name: 'Waz Whitlock', nick: 'Sunnies', lvl: 1, cls: 'courier', spec: {unit: 'van'}, traits: ['lead', 'talker'], skills: {horn: 1, scout: 1}, home: 'BNE',
            look: {skin: 1, face: 'long', age: 0, hair: 'long', hc: 4, eyes: 'sunnies', top: 'singlet', topc: 7, mouth: 'grin', nose: 1, bg: 1},
            bio: 'Has worn sunglasses since 2011. Nobody has asked what is under them and it’s too late now.'},
        ingrid: {name: 'Ingrid Halvorsen', nick: 'Black Ice', lvl: 3, cls: 'linehauler', spec: {unit: 'reefer'}, traits: ['calm', 'homebody'], skills: {cold: 2, bullbar: 1}, home: 'HBA',
            look: {skin: 0, face: 'long', age: 2, hair: 'crop', hc: 6, hat: 'beanie', hatc: 2, eyes: 'none', top: 'jacket', topc: 5, mouth: 'flat', nose: 1.05, bg: 5},
            bio: 'Drives the Tasmanian highlands in July with the window down. Finds the mainland stuffy.'},
        oldmate: {name: 'Old Mate', nick: 'Nobody’s Sure', lvl: 4, cls: 'rep', spec: {skill: 'network'}, traits: ['knows', 'wanderer'], skills: {network: 2, dice: 1}, home: 'DBO',
            look: {skin: 2, face: 'round', age: 3, hair: 'none', hc: 5, beard: 'mo', hat: 'bucket', hatc: 3, eyes: 'squint', top: 'shirt', topc: 3, mouth: 'smirk', nose: 1.3, bg: 2},
            bio: 'On the payroll at four companies. Everyone thinks someone else hired him, and by now it would be rude to ask.'},
        deb: {name: 'Deb Kowalski', nick: 'Clause Nine', lvl: 3, cls: 'rep', spec: {skill: 'mates'}, traits: ['union', 'grump'], skills: {mates: 1, haggle: 1}, home: 'MEL',
            look: {skin: 1, face: 'square', age: 2, hair: 'bob', hc: 3, eyes: 'specs', top: 'hivis', topc: 0, mouth: 'frown', nose: 1.05, bg: 0, extra: 'pencil'},
            bio: 'Has the award memorised, including the appendix. Smoko starts when Deb says it starts.'},
        kofi: {name: 'Kofi Mensah', nick: 'Night Shift', lvl: 2, cls: 'courier', spec: {skill: 'scout'}, traits: ['owl', 'calm'], skills: {scout: 1, linehaul: 1}, home: 'PER',
            look: {skin: 6, face: 'long', age: 1, hair: 'crop', hc: 0, beard: 'goatee', eyes: 'none', top: 'hoodie', topc: 5, mouth: 'smile', nose: 1.1, bg: 7, extra: 'headset'},
            bio: 'Hasn’t seen noon since spring. Knows which servos keep the good pies under the counter.'},
        trish: {name: 'Trish Delaney', nick: 'In Triplicate', lvl: 2, cls: 'dispatcher', spec: {cash: 260}, traits: ['fussy', 'tight'], skills: {hustleside: 1, yarns: 1}, home: 'CBR',
            look: {skin: 0, face: 'narrow', age: 2, hair: 'bun', hc: 2, eyes: 'specs', top: 'shirt', topc: 0, mouth: 'flat', nose: 0.95, bg: 4, extra: 'pencil'},
            bio: 'Every form, three copies. One for you, one for the file, one for when you lose yours.'},
        nugget: {name: 'Nugget Morrison', nick: 'It’s On the Birth Certificate', lvl: 1, cls: 'owner', spec: {unit: 'ute'}, traits: ['brawler', 'luckyodd'], skills: {lean: 1, dice: 1}, home: 'TSV',
            look: {skin: 2, face: 'square', age: 1, hair: 'short', hc: 3, beard: 'stubble', hat: 'cap', hatc: 0, eyes: 'none', top: 'singlet', topc: 1, mouth: 'grin', nose: 1.2, fat: 1, bg: 1, extra: 'bandaid'},
            bio: 'Built like a bollard and about as easy to move. Lucky undies are in the glovebox.'},
        yusuf: {name: 'Yusuf Demir', nick: 'Thermos', lvl: 4, cls: 'dispatcher', spec: {skill: 'yarns'}, traits: ['yarner', 'early'], skills: {yarns: 2, podcasts: 1}, home: 'MEL',
            look: {skin: 3, face: 'round', age: 2, hair: 'short', hc: 5, beard: 'mo', hat: 'beanie', hatc: 3, eyes: 'none', top: 'jacket', topc: 3, mouth: 'smile', nose: 1.3, bg: 2, extra: 'steam'},
            bio: 'The thermos has been full since 1998. There are theories.'},
        macca: {name: 'Macca McAllister', nick: 'Shortcut', lvl: 1, cls: 'courier', spec: {skill: 'bush'}, traits: ['wanderer', 'lead'], skills: {bush: 1, scout: 1}, home: 'ROK',
            look: {skin: 1, face: 'long', age: 1, hair: 'short', hc: 3, beard: 'handlebar', hat: 'cap', hatc: 2, eyes: 'none', top: 'polo', topc: 2, mouth: 'smirk', nose: 1.1, bg: 6},
            bio: 'Knows a quicker way. It isn’t, but you’ll see some country.'},
        lin: {name: 'Lin Zhao', nick: 'Quiet One', lvl: 3, cls: 'linehauler', spec: {unit: 'semi'}, traits: ['calm', 'owl'], skills: {linehaul: 1, bullbar: 1}, home: 'SYD',
            look: {skin: 2, face: 'narrow', age: 1, hair: 'bob', hc: 0, eyes: 'none', top: 'jacket', topc: 6, mouth: 'flat', nose: 0.9, bg: 7},
            bio: 'Eleven years, no accidents, four words. Two of them were “nearly there”.'},
        banjo: {name: 'Banjo Tully', nick: 'Hums', lvl: 1, cls: 'rep', spec: {skill: 'mates'}, traits: ['yarner', 'lucky'], skills: {mates: 1, podcasts: 1}, home: 'DBO',
            look: {skin: 5, face: 'long', age: 1, hair: 'curly', hc: 1, beard: 'stubble', hat: 'akubra', hatc: 3, eyes: 'none', top: 'flannel', topc: 5, mouth: 'smile', nose: 1.1, bg: 2},
            bio: 'Writes a song about every trip. The Hay Plains one is forty minutes and accurate.'},
        rosa: {name: 'Rosa Marchetti', nick: 'Full Send', lvl: 2, cls: 'owner', spec: {unit: 'semi'}, traits: ['lead', 'brawler'], skills: {lean: 1, linehaul: 1}, home: 'ADL',
            look: {skin: 2, face: 'square', age: 0, hair: 'curly', hc: 1, eyes: 'none', top: 'hivis', topc: 0, mouth: 'grin', nose: 1.05, bg: 0, extra: 'earring'},
            bio: 'Two speeds: parked, and explaining it to a police officer in Keith.'},
        gaz: {name: 'Gaz Pickering', nick: 'Nearly There', lvl: 2, cls: 'courier', spec: {skill: 'linehaul'}, traits: ['talker', 'softie'], skills: {linehaul: 1, haggle: 1}, home: 'HBA',
            look: {skin: 0, face: 'round', age: 1, hair: 'short', hc: 3, beard: 'stubble', eyes: 'none', top: 'polo', topc: 4, mouth: 'smile', nose: 1, fat: 1, bg: 5},
            bio: 'Always ten minutes away. Has been ten minutes away since 2016.'},
        tibor: {name: 'Tibor Kovacs', nick: 'Measure Twice', lvl: 4, cls: 'mechanic', spec: {skill: 'mechanic'}, traits: ['fussy', 'grump'], skills: {mechanic: 2, fuel: 1}, home: 'ADL',
            look: {skin: 1, face: 'narrow', age: 3, hair: 'none', hc: 6, beard: 'big', eyes: 'specs', top: 'jacket', topc: 2, mouth: 'frown', nose: 1.35, bg: 0},
            bio: 'Can hear a loose bolt from the next lane. Will mention it for as long as it takes.'},
        sione: {name: 'Sione Tupou', nick: 'The Wall', lvl: 3, cls: 'mechanic', spec: {skill: 'bullbar'}, traits: ['homebody', 'eater'], skills: {bullbar: 2}, home: 'SYD',
            look: {skin: 5, face: 'square', age: 1, hair: 'afro', hc: 0, eyes: 'none', top: 'hivis', topc: 1, mouth: 'flat', nose: 1.25, fat: 1, bg: 1},
            bio: 'Played prop for eleven seasons. Traffic parts out of professional respect.'},
        jac: {name: 'Jacinta O’Rourke', nick: 'Jake Brake', lvl: 2, cls: 'linehauler', spec: {skill: 'horn'}, traits: ['grump', 'lucky'], skills: {horn: 2}, home: 'CNS',
            look: {skin: 0, face: 'long', age: 1, hair: 'pony', hc: 3, hat: 'visor', hatc: 5, eyes: 'none', top: 'flannel', topc: 0, mouth: 'smirk', nose: 1, bg: 6},
            bio: 'Banned from engine braking in nine townships. There are signs. The signs have a drawing of the truck.'},
        raj: {name: 'Raj Pillai', nick: 'Podcast', lvl: 1, cls: 'dispatcher', spec: {skill: 'podcasts'}, traits: ['talker', 'yarner'], skills: {podcasts: 2}, home: 'BNE',
            look: {skin: 5, face: 'round', age: 0, hair: 'short', hc: 0, beard: 'full', eyes: 'specs', top: 'hoodie', topc: 4, mouth: 'smile', nose: 1.05, bg: 7, extra: 'headset'},
            bio: 'Has listened to 9,000 hours on the fall of Rome. Sees parallels with the Toowoomba bypass.'},
        fergus: {name: 'Fergus Muir', nick: 'Wrong Way', lvl: 1, cls: 'courier', spec: {unit: 'ute'}, traits: ['lucky', 'luckyodd'], skills: {dice: 1, bush: 1}, home: 'KGI',
            look: {skin: 0, face: 'long', age: 1, hair: 'long', hc: 3, beard: 'big', hat: 'none', eyes: 'none', top: 'flannel', topc: 3, mouth: 'open', nose: 1.15, bg: 3},
            bio: 'Set off for Kalgoorlie in 2009 and arrived, eventually, from the other side.'},
        mel: {name: 'Mel Castellano', nick: 'Swooper', lvl: 3, cls: 'dispatcher', spec: {trick: 'swoop'}, traits: ['owl', 'grump'], skills: {yarns: 1, skin: 1}, home: 'CBR',
            look: {skin: 1, face: 'narrow', age: 1, hair: 'mohawk', hc: 0, eyes: 'none', top: 'jacket', topc: 0, mouth: 'smirk', nose: 1.05, bg: 4, extra: 'earring'},
            bio: 'Fed one magpie in 2015. They remember. They come when called, and sometimes when not.'},
        huong: {name: 'Huong Tran', nick: 'Just in Time', lvl: 2, cls: 'courier', spec: {skill: 'haggle'}, traits: ['early', 'fussy'], skills: {haggle: 1, linehaul: 1}, home: 'MEL',
            look: {skin: 2, face: 'round', age: 1, hair: 'bob', hc: 1, hat: 'cap', hatc: 1, eyes: 'none', top: 'polo', topc: 1, mouth: 'smile', nose: 0.9, bg: 1},
            bio: 'Never early, never late. Clocks in the Footscray depot are set by the sound of the handbrake.'},
        stav: {name: 'Stavros Pappas', nick: 'Overtime', lvl: 3, cls: 'owner', spec: {unit: 'rigid2'}, traits: ['eater', 'tight'], skills: {lean: 1, mechanic: 1}, home: 'MEL',
            look: {skin: 3, face: 'square', age: 2, hair: 'short', hc: 0, beard: 'mo', eyes: 'none', top: 'singlet', topc: 7, mouth: 'flat', nose: 1.35, fat: 1, bg: 0},
            bio: 'Has 212 days of leave owing and no plans to discuss it.'},
        kirra: {name: 'Kirra Doyle', nick: 'Red Dust', lvl: 5, cls: 'linehauler', spec: {unit: 'train'}, traits: ['wanderer', 'calm'], skills: {linehaul: 2, bush: 1}, home: 'DRW',
            look: {skin: 5, face: 'round', age: 1, hair: 'curly', hc: 1, hat: 'akubra', hatc: 1, eyes: 'none', top: 'shirt', topc: 2, mouth: 'smile', nose: 1.05, bg: 2},
            bio: 'Three trailers, no reverse, no complaints. Parks once a week, facing out.'},
        elke: {name: 'Elke Brandt', nick: 'Exact Change', lvl: 2, cls: 'rep', spec: {skill: 'haggle'}, traits: ['tight', 'fussy'], skills: {haggle: 2}, home: 'PER',
            look: {skin: 0, face: 'square', age: 2, hair: 'crop', hc: 4, eyes: 'specs', top: 'shirt', topc: 1, mouth: 'flat', nose: 1, bg: 5},
            bio: 'Once negotiated a toll. The booth now has a photo of Elke and a note.'},
        dusty: {name: 'Dusty Barlow', nick: 'Boots', lvl: 3, cls: 'owner', spec: {skill: 'bullbar'}, traits: ['wanderer', 'lucky'], skills: {bullbar: 1, bush: 1}, home: 'ISA',
            look: {skin: 3, face: 'long', age: 2, hair: 'short', hc: 2, beard: 'handlebar', hat: 'akubra', hatc: 2, eyes: 'squint', top: 'shirt', topc: 6, mouth: 'toothpick', nose: 1.2, bg: 3},
            bio: 'Same boots since the Bicentenary. They’ve been resoled eleven times and re-booted twice.'},
        norm: {name: 'Norm Norman', nick: 'Norm', lvl: 1, cls: 'mechanic', spec: {cash: 200}, traits: ['homebody', 'early'], skills: {mechanic: 1, hustleside: 1}, home: 'TSV',
            look: {skin: 1, face: 'round', age: 2, hair: 'none', hc: 2, beard: 'none', hat: 'bucket', hatc: 5, eyes: 'none', top: 'polo', topc: 5, mouth: 'flat', nose: 1.1, bg: 1},
            bio: 'Exactly average at everything. Statisticians have visited.'},
        cheryl: {name: 'Cheryl Baxter', nick: 'Cheryl’s Here', lvl: 2, cls: 'rep', spec: {skill: 'mates'}, traits: ['talker', 'knows'], skills: {mates: 1, network: 1}, home: 'ROK',
            look: {skin: 1, face: 'round', age: 2, hair: 'curly', hc: 4, eyes: 'none', top: 'shirt', topc: 0, mouth: 'grin', nose: 1, fat: 1, bg: 6, extra: 'earring'},
            bio: 'Arrives before the truck does. You’ll know.'},
        pop: {name: 'Pop Wilkes', nick: 'Retired Twice', lvl: 8, cls: 'linehauler', spec: {skill: 'linehaul'}, traits: ['grump', 'yarner'], skills: {linehaul: 2, fuel: 2, scout: 1}, home: 'ADL', rare: true,
            look: {skin: 0, face: 'narrow', age: 3, hair: 'short', hc: 6, beard: 'stubble', hat: 'cap', hatc: 6, eyes: 'specs', top: 'flannel', topc: 3, mouth: 'frown', nose: 1.4, bg: 0},
            bio: 'Handed in the keys in 2008 and again in 2019. The garden didn’t need that much looking after.'},
        bree: {name: 'Bree Lawson', nick: 'P-Plates', lvl: 1, cls: 'courier', spec: {skill: 'podcasts'}, traits: ['lucky', 'early'], skills: {podcasts: 1, scout: 1}, home: 'SYD',
            look: {skin: 1, face: 'round', age: 0, hair: 'long', hc: 7, eyes: 'none', top: 'hoodie', topc: 1, mouth: 'smile', nose: 0.85, bg: 4},
            bio: 'Got the licence on Tuesday. Got the job on Wednesday. Got to Goulburn on Friday.'},
        /* the people in charge of the other lot */
        kev: {name: 'Big Kev', nick: 'Big Kev', boss: true, lvl: 3, cls: 'owner', spec: {skill: 'lean'}, traits: ['brawler', 'eater'], skills: {lean: 2, bullbar: 1}, home: 'BNE',
            look: {skin: 1, face: 'square', age: 2, hair: 'none', hc: 3, beard: 'full', eyes: 'sunnies', top: 'singlet', topc: 7, mouth: 'flat', nose: 1.25, fat: 1, bg: 0}, bio: 'Shakes hands once. You remember it.'},
        dave: {name: 'Oversize Dave', nick: 'Oversize', boss: true, lvl: 3, cls: 'linehauler', spec: {unit: 'semi'}, traits: ['talker', 'eater'], skills: {loading: 1, bullbar: 1, linehaul: 1}, home: 'ADL',
            look: {skin: 1, face: 'round', age: 2, hair: 'short', hc: 2, beard: 'mo', hat: 'cap', hatc: 4, eyes: 'none', top: 'hivis', topc: 1, mouth: 'grin', nose: 1.3, fat: 1, bg: 2}, bio: 'Needs both lanes. Has a certificate that says so.'},
        nan: {name: 'Nan', nick: 'Nan', boss: true, lvl: 4, cls: 'rep', spec: {skill: 'mates'}, traits: ['calm', 'early'], skills: {mates: 1, haggle: 1, yarns: 1}, home: 'SYD',
            look: {skin: 0, face: 'round', age: 3, hair: 'curly', hc: 6, eyes: 'specs', top: 'shirt', topc: 7, mouth: 'smile', nose: 1, bg: 4, extra: 'earring'}, bio: 'Has a roast on. Has your depot surrounded.'},
        unit: {name: 'Unit 4471', nick: '4471', boss: true, lvl: 3, cls: 'dispatcher', spec: {skill: 'linehaul'}, traits: ['calm', 'owl'], skills: {linehaul: 1, scout: 1, yarns: 1}, home: 'PER',
            look: {robot: true, bg: 5}, bio: 'Does not sleep, does not stop, and would like to know what a weekend is for.'},
        ibis: {name: 'The Ibis', nick: 'The Ibis', boss: true, lvl: 3, cls: 'courier', spec: {unit: 'ute'}, traits: ['lucky', 'owl'], skills: {dice: 1, scout: 1, bush: 1}, home: 'TSV',
            look: {bird: true, bg: 6}, bio: 'Started with one bin. Nobody has seen it sign anything, yet everything is signed.'}
    };

    /* ------------------------------------------------------------------ gear: hat, top, boots, mug, dash (x2), cab (x2), front */
    D.SLOTS = {hat: 'Head', top: 'Shirt', boots: 'Feet', mug: 'Cup holder', dash: 'Dashboard', cab: 'Cab', front: 'Front of truck'};
    D.GEAR = {
        bucket: {name: 'Bucket Hat', slot: 'hat', rank: 1, fx: {grit: 1}, text: 'Nobody has ever looked cool in one. That’s how it works.'},
        servocap: {name: 'Servo Cap', slot: 'hat', rank: 1, fx: {hustle: 1}, text: 'Free with 80 litres.'},
        akubra: {name: 'Broken-in Bush Hat', slot: 'hat', rank: 2, fx: {grit: 2, vision: 1}, text: 'It took three owners to get it right.'},
        hardhat: {name: 'Hard Hat With Stickers', slot: 'hat', rank: 2, fx: {grit: 3}, text: 'Mostly stickers by weight.'},
        tinfoil: {name: 'Foil-lined Beanie', slot: 'hat', rank: 3, fx: {resist: 0.3, charm: -1}, text: 'Ignores three enemy tricks in ten. Also most conversations.'},
        vest: {name: 'Hi-vis Vest, Clean', slot: 'top', rank: 1, fx: {grit: 1}, text: 'You can tell it’s day one.'},
        flanno: {name: 'Flannel of Authority', slot: 'top', rank: 2, fx: {hustle: 2, charm: 1}, text: 'Sleeves already rolled.'},
        vestold: {name: 'Hi-vis Vest, Earned', slot: 'top', rank: 3, fx: {grit: 4}, text: 'No longer visible, let alone highly.'},
        singlet: {name: 'Singlet of ’88', slot: 'top', rank: 4, fx: {hustle: 5, grit: 2}, text: 'Has been to every state and Expo.'},
        steelies: {name: 'Steel Caps', slot: 'boots', rank: 1, fx: {grit: 1}, text: 'Tested on a pallet jack, on purpose, twice.'},
        thongs: {name: 'Thongs of Speed', slot: 'boots', rank: 3, fx: {km: 600}, text: 'Six more tiles a week. Not compliant. Very quick.'},
        ugg: {name: 'Ugg Boots, Outdoor', slot: 'boots', rank: 2, fx: {km: 300, morale: 1}, text: 'There is a line. These are on it.'},
        enamel: {name: 'Enamel Mug', slot: 'mug', rank: 1, fx: {coffee: 10}, text: 'Chipped in the good place.'},
        thermos: {name: 'Bottomless Thermos', slot: 'mug', rank: 4, fx: {refill: 1, coffee: 15}, text: 'Full again every Monday. Don’t look into it. Literally.'},
        esky: {name: 'Second Esky', slot: 'mug', rank: 2, fx: {morale: 1, cold: 4}, text: 'The first esky is for the first esky’s lunch.'},
        sippy: {name: 'Reusable Cup, Smug', slot: 'mug', rank: 2, fx: {charm: 2}, text: 'Will come up in conversation.'},
        dice: {name: 'Fluffy Dice', slot: 'dash', rank: 1, fx: {luck: 1}, text: 'Always show seven, if you add them from inside.'},
        kelpie: {name: 'Bobble-head Kelpie', slot: 'dash', rank: 1, fx: {morale: 1}, text: 'Agrees with everything you say.'},
        pine: {name: 'Pine Air Freshener', slot: 'dash', rank: 1, fx: {charm: 1}, text: 'It’s not covering the smell so much as debating it.'},
        medal: {name: 'Travel Saint Medal', slot: 'dash', rank: 2, fx: {luck: 1, morale: 1}, text: 'Not sure which saint. It’s worn, and so is the saint.'},
        hula: {name: 'Dashboard Dancer', slot: 'dash', rank: 2, fx: {morale: 1, charm: 1}, text: 'Tells you about the road surface.'},
        pen: {name: 'The Good Pen', slot: 'dash', rank: 3, fx: {pay: 0.08, favourOff: 1}, text: 'Deliveries pay 8% more. Do not lend it to anyone.'},
        magpen: {name: 'Laminated Map', slot: 'dash', rank: 2, fx: {bush: 0.2, vision: 1}, text: 'Wipe clean. Mostly has been.'},
        connote: {name: 'The Golden Con Note', slot: 'dash', rank: 4, fx: {cash: 800}, text: 'Worth $800 a week to whoever is carrying it. Nobody has worked out how.'},
        uhf: {name: 'Boosted UHF', slot: 'cab', rank: 2, fx: {vision: 3}, text: 'Hears everything. Wishes it didn’t.'},
        beads: {name: 'Beaded Seat Cover', slot: 'cab', rank: 1, fx: {km: 200}, text: 'Two more tiles a week, and a pattern on your back.'},
        curtain: {name: 'Sleeper Cab Curtains', slot: 'cab', rank: 2, fx: {km: 300}, text: 'A good night’s sleep, facing the servo.'},
        cassette: {name: 'Best of the Eighties', slot: 'cab', rank: 2, fx: {morale: 2, resist: -0.1}, text: 'Stuck in the player since 1991. You know every word. So does the trailer.'},
        logbook: {name: 'Immaculate Logbook', slot: 'cab', rank: 3, fx: {xp: 0.15, charm: 1}, text: '+15% experience. Fiction, but well written.'},
        straps: {name: 'Load Straps of Binding', slot: 'cab', rank: 3, fx: {cap: 0.15}, text: '15% more pallets. That’s not going anywhere.'},
        spares: {name: 'Milk Crate of Spares', slot: 'cab', rank: 2, fx: {recover: 0.15}, text: 'Every fitting you’ll ever need, bar one.'},
        jerry: {name: 'Bottomless Jerry Can', slot: 'cab', rank: 3, fx: {fuel: -0.35}, text: 'Burn 35% less fuel. Smells like it.'},
        snorkel: {name: 'Snorkel', slot: 'front', rank: 1, fx: {floodproof: 1, grit: 1}, text: 'Drives straight through floods. Mostly bought for looks.'},
        bigbar: {name: 'Unreasonable Bullbar', slot: 'front', rank: 3, fx: {hustle: 3, grit: 1}, text: 'Visible from the Moon, by law.'},
        spotties: {name: 'Forty Spotlights', slot: 'front', rank: 2, fx: {vision: 2, hustle: 1}, text: 'Kangaroos three towns away stand up straight.'},
        airhorn: {name: 'Air Horn of Regret', slot: 'front', rank: 3, fx: {ranged: 0.2, hustle: 1}, text: '+20% pressure from horns. Yours, too, apparently.'},
        plates: {name: 'Personalised Plates: LORD', slot: 'front', rank: 4, fx: {hustle: 2, grit: 2, charm: 2, stamina: 2}, text: 'It was available. That should have been a sign.'},
        pallet: {name: 'The Golden Pallet', slot: 'cab', rank: 5, fx: {hustle: 4, grit: 4, charm: 4, stamina: 4, morale: 1}, text: 'From the load that went missing in 1978. Take it to a depot and you can build something enormous.', quest: true}
    };
    D.SETS = [{name: 'The Full Kit', parts: ['akubra', 'flanno', 'steelies', 'enamel'], fx: {hustle: 2, grit: 2, morale: 1}, text: 'Broken-in Bush Hat, Flannel of Authority, Steel Caps and an Enamel Mug: +2 Hustle, +2 Grit, +1 morale.'}];

    /* ------------------------------------------------------------------ tricks: spells, but over the radio */
    D.TRICKS = {
        horn: {name: 'Air Horn', lvl: 1, cost: 5, at: 'foe', base: 14, per: 9, kind: 'hurt', text: 'One very long blast at one enemy stack.'},
        double: {name: 'Double Shot', lvl: 1, cost: 6, at: 'mate', kind: 'fast', turns: 3, text: 'One of your stacks moves 3 hexes further for three rounds.'},
        hivis: {name: 'Hi-Vis', lvl: 1, cost: 5, at: 'mate', kind: 'shield', turns: 3, text: 'One of your stacks takes 25% less pressure for three rounds.'},
        fine: {name: 'Fine Print', lvl: 1, cost: 5, at: 'foe', kind: 'curse', turns: 3, text: 'One enemy stack only ever manages its worst for three rounds.'},
        pep: {name: 'Pep Talk', lvl: 1, cost: 6, at: 'mate', kind: 'bless', turns: 3, text: 'One of your stacks is always at its best for three rounds.'},
        pies: {name: 'Pie Run', lvl: 1, cost: 6, at: 'mate', base: 24, per: 8, kind: 'heal', text: 'Steadies a stack’s nerves and clears anything done to it.'},
        smoko: {name: 'Smoko', lvl: 2, cost: 11, at: 'foe', kind: 'sleep', turns: 2, text: 'One enemy stack goes on smoko until it’s disturbed, or for two rounds.'},
        undercut: {name: 'Undercut', lvl: 2, cost: 8, at: 'foe', kind: 'weak', turns: 3, text: 'One enemy stack loses 6 Hustle for three rounds.'},
        holes: {name: 'Potholes', lvl: 2, cost: 9, at: 'foes', kind: 'slow', turns: 2, text: 'Every enemy stack moves at half speed for two rounds.'},
        swoop: {name: 'Swooping Season', lvl: 2, cost: 13, at: 'foes', base: 12, per: 6, kind: 'swoop', text: 'Three magpies each pick somebody.'},
        banter: {name: 'UHF Banter', lvl: 2, cost: 9, at: 'mates', kind: 'morale', turns: 3, text: '+2 morale to your whole convoy for three rounds.'},
        inspector: {name: 'Parking Inspector', lvl: 3, cost: 18, at: 'foes', base: 18, per: 8, kind: 'all', text: 'Everybody on the other side gets one.'},
        wind: {name: 'Second Wind', lvl: 3, cost: 17, at: 'mate', base: 45, per: 24, kind: 'raise', text: 'Some of a stack’s trucks change their minds and come back.'},
        tow: {name: 'Tow Away', lvl: 3, cost: 19, at: 'foe', base: 40, per: 22, kind: 'hurt', text: 'Somebody parked where they shouldn’t have.'},
        /* out on the map */
        run: {name: 'Coffee Run', lvl: 1, cost: 12, map: true, kind: 'km', text: '600 km more this week. Once a week.'},
        detour: {name: 'Quick Way Home', lvl: 2, cost: 20, map: true, kind: 'home', text: 'Takes the convoy straight to your nearest depot. Uses up the rest of the week.'},
        app: {name: 'Weather App', lvl: 1, cost: 8, map: true, kind: 'reveal', text: 'Shows a wide circle of country around you.'}
    };

    /* ------------------------------------------------------------------ what a depot can have */
    D.BUILDINGS = {
        counter: {name: 'Front counter', group: 'office', cost: {}, text: 'A desk, a bell and a pot plant that isn’t well.', start: true},
        sales1: {name: 'Sales office', group: 'office', cost: {cash: 1500}, req: ['counter'], fx: {cash: 320, loyal: 1}, text: 'Two phones and a whiteboard. +$320 a week, and customers drift less.'},
        sales2: {name: 'Sales floor', group: 'office', cost: {cash: 3500, parts: 4}, req: ['sales1', 'ware1'], fx: {cash: 650, loyal: 1}, text: 'Someone has bought a gong. Another $650 a week.'},
        sales3: {name: 'Head office', group: 'office', cost: {cash: 8000, parts: 8, favour: 4}, req: ['sales2'], one: true, fx: {cash: 1300, loyal: 2}, text: 'Carpet. Another $1,300 a week. You only need one of these.'},
        crib: {name: 'Crib room', group: 'people', cost: {cash: 600}, fx: {morale: 1}, text: 'Kettle, couch, noticeboard. Hire drivers here. Anyone defending the depot gets +1 morale.'},
        shop1: {name: 'Workshop', group: 'yard', cost: {cash: 1200, parts: 5}, fx: {deal: 0.08, fit: 3}, text: 'Trucks cost 8% less here, and utes, vans and rigids can be fitted out.'},
        shop2: {name: 'Heavy workshop', group: 'yard', cost: {cash: 4000, parts: 10}, req: ['shop1'], fx: {deal: 0.08, fit: 7}, text: 'Another 8% off. Fits out anything up to a road train.'},
        lot1: {name: 'Ute lot', group: 'lot', unit: 'ute', cost: {cash: 400}, start: true, text: 'Bunting and a man named Trev. Sells utes.'},
        lot2: {name: 'Van bay', group: 'lot', unit: 'van', cost: {cash: 700}, req: ['lot1'], text: 'Sells courier vans. The indicators work on most of them.'},
        lot3: {name: 'Rigid yard', group: 'lot', unit: 'rigid', cost: {cash: 1400, parts: 3}, req: ['lot1'], text: 'Sells rigid trucks. Beeping is included.'},
        cool: {name: 'Cool store', group: 'lot', unit: 'reefer', cost: {cash: 2200, parts: 4}, req: ['lot3'], fx: {coldDocks: 1}, text: 'Refrigerated storage. Sells reefers, and brings in refrigerated freight, which pays half as much again.'},
        lot5: {name: 'Semi lot', group: 'lot', unit: 'semi', cost: {cash: 3500, parts: 6}, req: ['lot3', 'shop1'], text: 'Sells semi-trailers. Test drives go around the block, which takes a while.'},
        lot6: {name: 'B-double lot', group: 'lot', unit: 'bdub', cost: {cash: 6500, parts: 10}, req: ['lot5', 'ware1'], text: 'Sells B-doubles. Bring a permit and somewhere to turn round.'},
        lot7: {name: 'Road train assembly', group: 'lot', unit: 'train', cost: {cash: 12000, parts: 16, favour: 4}, req: ['lot6', 'shop2', 'gate1'], text: 'One end of the shed is in a different postcode.'},
        ware1: {name: 'Cross-dock', group: 'yard', cost: {cash: 1500, parts: 3}, req: ['counter'], fx: {docks: 1}, text: 'More freight turns up here each week, and in bigger loads.'},
        ware2: {name: 'Automated warehouse', group: 'yard', cost: {cash: 6000, parts: 10, favour: 2}, req: ['ware1', 'sales1'], fx: {auto: 1, docks: 1}, text: 'Each week the robots send whatever is bound for your other depots, at 60% of the price, with no driver needed.'},
        gate1: {name: 'Front gate', group: 'gate', cost: {cash: 1200, parts: 3}, fx: {guard: 2, grow: 0.25}, text: 'A boom gate and a kelpie. +2 Grit defending, the kelpie joins in, and dealers get 25% more trucks.'},
        gate2: {name: 'Fence and floodlights', group: 'gate', cost: {cash: 3000, parts: 6}, req: ['gate1'], fx: {guard: 2, grow: 0.25}, text: '+4 Grit defending, a better kelpie, and 50% more trucks a month.'},
        gate3: {name: 'Proper security', group: 'gate', cost: {cash: 6000, parts: 10}, req: ['gate2'], fx: {guard: 2, grow: 0.5}, text: '+6 Grit defending, two kelpies, and twice the trucks each month.'},
        train1: {name: 'Training room', group: 'people', cost: {cash: 1000}, fx: {school: 1}, text: 'A projector and forty chairs. Visiting drivers learn the basic tricks.'},
        train2: {name: 'Radio room', group: 'people', cost: {cash: 2500, favour: 1}, req: ['train1'], fx: {school: 2}, text: 'Teaches better tricks, to anyone with P-plates in Yarn Spinning.'},
        train3: {name: 'The back room', group: 'people', cost: {cash: 5000, favour: 3}, req: ['train2'], fx: {school: 3}, text: 'Teaches the tricks nobody wrote down. Full licence in Yarn Spinning only.'},
        bowser: {name: 'Diesel bowser', group: 'yard', cost: {cash: 900, parts: 2}, fx: {fuel: 5}, text: 'Five fuel a week, and a cheaper price at the pump.'},
        cargo: {name: 'CargoOffice', group: 'office', cost: {cash: 4000, parts: 4, favour: 2}, req: ['sales1', 'ware1'], fx: {co: 1}, text: 'Freight software. Every delivery your company makes pays 10% more, and you can see all the freight in the country.'},
        big: {name: 'The Big Pallet', group: 'big', cost: {cash: 0}, need: 'pallet', fx: {cash: 3000, grow: 1, moraleAll: 1}, text: 'Forty metres of gold-painted pallet. +$3,000 a week, twice the trucks, and +1 morale for every driver you have.'},
        special: {name: 'Local special', group: 'special', cost: {cash: 2500, parts: 3, favour: 1}, req: ['sales1'], text: ''}
    };
    D.LOTS = ['lot1', 'lot2', 'lot3', 'cool', 'lot5', 'lot6', 'lot7'];

    /* ------------------------------------------------------------------ the country */
    /* Cities have a depot you can build up. special: a one-off building only that city can have. */
    D.CITIES = {
        MEL: {name: 'Melbourne', lon: 144.96, lat: -37.7, size: 5, state: 'VIC', special: {name: 'Laneway café', text: 'Drivers who stop here leave with a full thermos and +1 morale for the week.', fx: {brew: 1}}, line: 'Four seasons in one shift.'},
        SYD: {name: 'Sydney', lon: 151.15, lat: -33.87, size: 5, state: 'NSW', special: {name: 'Toll road', text: '+$900 a week. It’s $4.50, but there are a lot of them.', fx: {cash: 900}}, line: 'Everything is twenty minutes away. In 1974.'},
        BNE: {name: 'Brisbane', lon: 152.95, lat: -27.47, size: 4, state: 'QLD', special: {name: 'River ferry dock', text: 'Two more consignments a week.', fx: {docks: 2}}, line: 'The river goes past everything twice.'},
        PER: {name: 'Perth', lon: 115.95, lat: -31.95, size: 4, state: 'WA', special: {name: 'Fly-in fly-out lounge', text: 'Drivers cost half as much to hire here, and turn up with a level extra.', fx: {fifo: 1}}, line: 'Closer to Singapore. Will mention it.'},
        ADL: {name: 'Adelaide', lon: 138.62, lat: -34.9, size: 3, state: 'SA', special: {name: 'Pie cart', text: '+2 morale for a week for any driver who stops, and $250 a week.', fx: {pie: 2, cash: 250}}, line: 'What school did your truck go to?'},
        DRW: {name: 'Darwin', lon: 130.95, lat: -12.6, size: 2, state: 'NT', special: {name: 'Export wharf', text: '+$700 a week from boats that didn’t ask questions.', fx: {cash: 700}}, line: 'Two seasons: wet, and nearly wet.'},
        HBA: {name: 'Hobart', lon: 147.25, lat: -42.8, size: 2, state: 'TAS', special: {name: 'Sandstone cold store', text: 'Refrigerated freight pays your company 15% more.', fx: {coldPay: 0.15}}, line: 'Left off the map so often it has its own map.'},
        CBR: {name: 'Canberra', lon: 149.13, lat: -35.32, size: 2, state: 'ACT', special: {name: 'Lobbyist’s table', text: 'One favour a week. Lunch is not included, but it’s implied.', fx: {favour: 1}}, line: 'Every address is on a roundabout.'},
        DBO: {name: 'Dubbo', lon: 148.6, lat: -32.25, size: 2, state: 'NSW', special: {name: 'Driver college', text: 'Every driver you have learns a little each week.', fx: {xpWeek: 45}}, line: 'Five highways and a giraffe.'},
        TSV: {name: 'Townsville', lon: 146.75, lat: -19.35, size: 2, state: 'QLD', special: {name: 'Army surplus', text: 'Trucks bought here have been serviced properly: 12% off.', fx: {deal: 0.12}}, line: 'Three hundred days of sun and one of everything else.'},
        CNS: {name: 'Cairns', lon: 145.65, lat: -16.95, size: 2, state: 'QLD', special: {name: 'Mango shed', text: '+$350 a week, and an extra refrigerated load.', fx: {cash: 350, coldDocks: 1}}, line: 'Humidity you can lean on.'},
        ROK: {name: 'Rockhampton', lon: 150.4, lat: -23.38, size: 2, state: 'QLD', special: {name: 'Bull sale', text: '+$450 a week and +1 Grit for garrisons.', fx: {cash: 450, guard: 1}}, line: 'More statues of bulls than you’d think. You’d think some.'},
        ISA: {name: 'Mount Isa', lon: 139.5, lat: -20.73, size: 2, state: 'QLD', special: {name: 'Smelter yard', text: 'Six parts a week.', fx: {parts: 6}}, line: 'City limits larger than some countries. Mostly rocks.'},
        ASP: {name: 'Alice Springs', lon: 133.88, lat: -23.75, size: 2, state: 'NT', special: {name: 'Halfway house', text: 'All your drivers go two tiles further each week.', fx: {km: 200}}, line: 'Halfway to everywhere. Exactly halfway.'},
        PHE: {name: 'Port Hedland', lon: 118.6, lat: -20.45, size: 2, state: 'WA', special: {name: 'Ore loader', text: '+$400 a week and two parts.', fx: {cash: 400, parts: 2}}, line: 'Everything here is orange, including the white things.'},
        KGI: {name: 'Kalgoorlie', lon: 121.47, lat: -30.75, size: 2, state: 'WA', special: {name: 'Gold room', text: '+$850 a week. They weigh you on the way out.', fx: {cash: 850}}, line: 'A town next to a hole. The hole is winning.'}
    };
    /* Small towns: sign them up and they do one useful thing. */
    D.TOWNS = {
        GEE: {name: 'Geelong', lon: 143.55, lat: -38.2, state: 'VIC', fx: {fuel: 7}, perk: 'Refinery: 7 fuel a week.', art: 'refinery', line: 'Not a suburb of Melbourne. Ask them. Go on.'},
        WBL: {name: 'Warrnambool', lon: 142.4, lat: -38.25, state: 'VIC', fx: {cash: 180}, perk: 'Dairy: $180 a week.', art: 'dairy', line: 'Whales in winter. Same whales.'},
        MIL: {name: 'Mildura', lon: 142.15, lat: -34.25, state: 'VIC', fx: {coldPay: 0.1}, perk: 'Citrus: refrigerated freight pays 10% more.', art: 'orchard', line: 'Oranges as far as you can peel.'},
        ALB: {name: 'Albury', lon: 146.75, lat: -36.1, state: 'NSW', fx: {km: 100}, perk: 'Halfway stop: all your drivers go a tile further.', art: 'motel', line: 'In two states at once. Has been for years.'},
        SAL: {name: 'Sale', lon: 147.1, lat: -38.05, state: 'VIC', fx: {fuel: 4}, perk: 'Gas works: 4 fuel a week.', art: 'refinery', line: 'Everything must go. It’s just the name.'},
        MGB: {name: 'Mount Gambier', lon: 140.8, lat: -37.75, state: 'SA', fx: {cap: 0.05}, perk: 'Pallet works: convoys carry 5% more.', art: 'timber', line: 'The lake turns blue in November. Nobody has admitted to it.'},
        PUG: {name: 'Port Augusta', lon: 137.85, lat: -32.35, state: 'SA', fx: {km: 100}, perk: 'Crossroads: all your drivers go a tile further.', art: 'motel', line: 'Everyone has been through it. Nobody has been to it.'},
        PLO: {name: 'Port Lincoln', lon: 135.75, lat: -34.6, state: 'SA', fx: {cash: 320}, perk: 'Tuna: $320 a week.', art: 'jetty', line: 'More millionaires than you’d guess, and more tuna.'},
        CED: {name: 'Ceduna', lon: 133.68, lat: -32.0, state: 'SA', fx: {favour: 0.5}, perk: 'Oysters: a favour every second week.', art: 'jetty', line: 'Send a dozen to the right desk and things happen.'},
        CBP: {name: 'Coober Pedy', lon: 134.75, lat: -29.01, state: 'SA', fx: {cash: 340}, perk: 'Opal field: $340 a week.', art: 'mine', line: 'Everyone’s downstairs.'},
        BHQ: {name: 'Broken Hill', lon: 141.47, lat: -31.95, state: 'NSW', fx: {cash: 360}, perk: 'Silver: $360 a week.', art: 'mine', line: 'In New South Wales, on South Australian time, out of spite.'},
        WAG: {name: 'Wagga Wagga', lon: 147.4, lat: -34.95, state: 'NSW', fx: {xpWeek: 25}, perk: 'Training college: all your drivers learn a little each week.', art: 'college', line: 'So good the con note needs two lines.'},
        NCL: {name: 'Newcastle', lon: 151.6, lat: -32.75, state: 'NSW', fx: {parts: 3}, perk: 'Steelworks: 3 parts a week.', art: 'steel', line: 'Every ship you can see is waiting. So are they.'},
        COF: {name: 'Coffs Harbour', lon: 152.95, lat: -30.25, state: 'NSW', fx: {cash: 220}, perk: 'Tourists: $220 a week.', art: 'motel', line: 'Yes, it’s real. No, you can’t eat it.'},
        TMW: {name: 'Tamworth', lon: 150.75, lat: -31.0, state: 'NSW', fx: {morale: 1}, perk: 'Country music: +1 morale for all your drivers.', art: 'pub', line: 'One week a year it’s the loudest place on Earth.'},
        BRK: {name: 'Bourke', lon: 145.94, lat: -30.1, state: 'NSW', fx: {bush: 0.12}, perk: 'Bush mechanics: off-road costs 12% less.', art: 'pub', line: 'This is the front of it.'},
        TWB: {name: 'Toowoomba', lon: 151.4, lat: -27.65, state: 'QLD', fx: {dealAll: 0.05}, perk: 'Truck dealers: trucks cost 5% less everywhere.', art: 'college', line: 'At the top of the hill your brakes are talking about.'},
        ROM: {name: 'Roma', lon: 148.8, lat: -26.55, state: 'QLD', fx: {fuel: 5}, perk: 'Gas field: 5 fuel a week.', art: 'refinery', line: 'All roads lead here. Both of them.'},
        CTL: {name: 'Charleville', lon: 146.25, lat: -26.4, state: 'QLD', fx: {rescue: 1}, perk: 'Flying doctor: a driver who loses a showdown is back at your depot the next week.', art: 'airstrip', line: 'Stars, bilbies and a very long runway.'},
        LRE: {name: 'Longreach', lon: 144.25, lat: -23.44, state: 'QLD', fx: {cash: 260}, perk: 'Cattle: $260 a week.', art: 'cattle', line: 'It’s a long reach.'},
        BDB: {name: 'Bundaberg', lon: 152.15, lat: -24.95, state: 'QLD', fx: {morale: 1}, perk: 'Ginger beer: +1 morale for all your drivers.', art: 'mill', line: 'There’s another drink. That one’s after the shift.'},
        MKY: {name: 'Mackay', lon: 149.05, lat: -21.2, state: 'QLD', fx: {coffee: 8}, perk: 'Sugar mill: every driver’s thermos holds 8 more.', art: 'mill', line: 'Two sugars. Minimum.'},
        BVI: {name: 'Birdsville', lon: 139.35, lat: -25.9, state: 'QLD', fx: {cash: 120, pub: 1}, perk: 'The pub: +2 morale for anyone who stops, and $120 a week.', art: 'pub', line: 'A pub with a town around it.'},
        WEI: {name: 'Weipa', lon: 142.1, lat: -12.75, state: 'QLD', fx: {parts: 6}, perk: 'Bauxite: 6 parts a week.', art: 'mine', line: 'The road’s open. It’s August.'},
        KTH: {name: 'Katherine', lon: 132.27, lat: -14.5, state: 'NT', fx: {floodproof: 1}, perk: 'Croc-proof tyres: floods don’t stop your trucks.', art: 'pub', line: 'Swim here. Not there. Not there either.'},
        TCK: {name: 'Tennant Creek', lon: 134.19, lat: -19.65, state: 'NT', fx: {cash: 300}, perk: 'Gold: $300 a week.', art: 'mine', line: 'The nearest traffic light is in another mood entirely.'},
        KNX: {name: 'Kununurra', lon: 128.74, lat: -15.85, state: 'WA', fx: {luck: 1}, perk: 'Diamonds: +1 luck for all your drivers.', art: 'mine', line: 'Pink ones, if you know someone.'},
        BME: {name: 'Broome', lon: 122.35, lat: -18.0, state: 'WA', fx: {cash: 420}, perk: 'Pearls: $420 a week.', art: 'jetty', line: 'The sunset has a car park.'},
        KTA: {name: 'Karratha', lon: 116.8, lat: -20.85, state: 'WA', fx: {fuel: 8}, perk: 'Gas plant: 8 fuel a week.', art: 'refinery', line: 'A house here costs the same as the ship.'},
        NEW: {name: 'Newman', lon: 119.73, lat: -23.36, state: 'WA', fx: {parts: 5}, perk: 'Iron ore: 5 parts a week.', art: 'mine', line: 'They’re moving the mountain. You can watch.'},
        CVQ: {name: 'Carnarvon', lon: 113.85, lat: -24.88, state: 'WA', fx: {dish: 1}, perk: 'The Dish: you can see every rival convoy.', art: 'dish', line: 'Helped with the Moon landing. Now helps with yours.'},
        GET: {name: 'Geraldton', lon: 114.75, lat: -28.77, state: 'WA', fx: {favour: 0.5}, perk: 'Crayfish: a favour every second week.', art: 'jetty', line: 'The trees grow sideways. So does the washing.'},
        BUN: {name: 'Bunbury', lon: 115.85, lat: -33.4, state: 'WA', fx: {parts: 3}, perk: 'Mineral sands: 3 parts a week.', art: 'steel', line: 'Dolphins, if they feel like it.'},
        ABY: {name: 'Albany', lon: 117.88, lat: -34.9, state: 'WA', fx: {upkeep: -0.06}, perk: 'Wind farm: truck upkeep is 6% less.', art: 'wind', line: 'The wind farm was not a hard sell.'},
        ESP: {name: 'Esperance', lon: 121.89, lat: -33.7, state: 'WA', fx: {cash: 240}, perk: 'Grain port: $240 a week.', art: 'silo', line: 'Whitest sand in the country. In everything you own.'},
        NSM: {name: 'Norseman', lon: 121.78, lat: -32.2, state: 'WA', fx: {fuel: 3, km: 50}, perk: 'Last servo: 3 fuel a week, and drivers go a touch further.', art: 'motel', line: 'Fill up. No, really. Fill up.'},
        EUC: {name: 'Eucla', lon: 128.88, lat: -31.6, state: 'WA', fx: {cash: 200, hustle: 1}, perk: 'Halfway across: $200 a week, and +1 Hustle for all your drivers.', art: 'motel', line: 'You’ve done the first half. That was the easy half.'},
        DPO: {name: 'Devonport', lon: 146.35, lat: -41.25, state: 'TAS', fx: {ferry: 1}, perk: 'Ferry terminal: your trucks cross Bass Strait free.', art: 'jetty', line: 'Everyone here is either arriving or cross about it.'},
        STR: {name: 'Strahan', lon: 145.4, lat: -42.1, state: 'TAS', fx: {parts: 2, cash: 120}, perk: 'Huon pine: 2 parts and $120 a week.', art: 'timber', line: 'It rained yesterday, today and in 1822.'}
    };
    /* h: highway, t: dirt track, f: ferry. Numbers are lon, lat on the way through. */
    D.ROADS = [
        ['h', 'MEL', [145.2, -36.9], 'ALB', 'WAG', [148.6, -34.75], [149.7, -34.7], 'SYD'], ['h', [148.6, -34.75], 'CBR'], ['h', 'CBR', [149.7, -34.7]],
        ['h', 'SYD', 'NCL', [152.35, -31.8], 'COF', [153.05, -28.9], 'BNE'], ['h', 'BNE', [152.55, -26.0], 'BDB', [151.0, -24.05], 'ROK', 'MKY', [148.1, -20.25], 'TSV', [145.85, -18.1], 'CNS'],
        ['h', 'WAG', [147.6, -33.8], [148.1, -33.0], 'DBO', [149.4, -31.3], [149.8, -29.5], [150.3, -28.5], 'TWB', 'BNE'], ['h', 'ADL', [139.9, -34.2], 'MIL', [143.6, -34.6], [145.6, -34.8], 'WAG'],
        ['h', 'MEL', [143.7, -37.4], [142.2, -36.65], [140.6, -36.1], [139.35, -35.3], 'ADL'], ['h', 'MEL', 'GEE', 'WBL', 'MGB', [139.95, -36.7], [139.35, -35.3]], ['h', 'MEL', 'SAL', [148.6, -37.55], [149.75, -37.0], [150.0, -36.0], [150.4, -35.1], 'SYD'],
        ['h', 'SYD', [150.1, -33.45], [149.2, -32.95], 'DBO'], ['h', 'DBO', [147.2, -31.6], [145.7, -31.6], [143.5, -31.65], 'BHQ', [139.9, -32.8], [138.8, -33.2], 'ADL'],
        ['h', 'ADL', [138.1, -33.25], 'PUG', [136.8, -31.1], 'CBP', [133.7, -27.2], 'ASP', 'TCK', [133.4, -17.2], 'KTH', 'DRW'], ['h', 'PUG', [135.9, -32.7], 'CED', [131.0, -31.25], 'EUC', [126.0, -32.0], [123.6, -32.05], 'NSM', 'KGI', [119.3, -31.3], [117.5, -31.7], 'PER'],
        ['h', 'NSM', 'ESP', [120.0, -33.65], 'ABY', [117.0, -33.5], 'PER'], ['h', 'PER', 'BUN', [116.3, -34.4], 'ABY'], ['h', 'PER', [115.5, -30.3], 'GET', [114.5, -26.7], 'CVQ', [115.1, -22.9], 'KTA', 'PHE', [120.9, -19.85], 'BME', [125.6, -18.2], [127.7, -18.2], 'KNX', [130.5, -15.7], 'KTH'],
        ['h', 'PER', [117.0, -29.6], [118.5, -26.6], 'NEW', 'PHE'], ['h', 'TCK', [136.9, -19.9], 'ISA', [141.0, -20.75], [144.2, -20.85], 'TSV'], ['h', 'ISA', [142.6, -22.3], 'LRE', [145.7, -24.6], 'CTL', 'ROM', 'TWB'], ['h', 'LRE', [147.6, -23.5], 'ROK'],
        ['h', [147.2, -31.6], 'BRK'], ['t', 'BRK', [145.7, -28.1], 'CTL'], ['h', 'NCL', 'TMW', [151.4, -29.6], 'TWB'], ['h', 'TMW', [149.4, -31.3]], ['h', 'PUG', [137.35, -33.3], 'PLO'], ['h', 'PLO', [134.9, -33.2], 'CED'], ['h', 'BHQ', 'MIL'],
        ['t', 'PUG', [138.1, -29.7], 'BVI', [141.1, -25.6], [143.6, -26.5], 'CTL'], ['t', 'BVI', [139.9, -22.9], 'ISA'], ['t', 'ASP', [129.6, -20.4], [127.7, -18.2]], ['t', 'CNS', [144.3, -15.5], [143.0, -13.9], 'WEI'], ['t', 'KGI', [122.5, -28.6], [126.6, -26.2], [131.0, -25.3], [133.4, -25.3]],
        ['t', 'KTH', [135.7, -16.1], [139.4, -17.95], [141.1, -18.1], [144.0, -18.3], 'CNS'], ['t', [141.0, -20.75], [141.1, -18.1]], ['t', 'NEW', [122.6, -23.0], [125.8, -19.4]], ['t', 'ASP', [137.0, -22.9], [139.9, -22.9]], ['t', 'CVQ', [116.5, -25.3], [118.5, -26.6]],
        ['h', 'DPO', [147.15, -41.6], [147.35, -42.1], 'HBA'], ['t', 'DPO', 'STR'], ['t', 'STR', 'HBA'], ['f', 'GEE', [144.9, -38.95], [145.7, -40.2], 'DPO']
    ];

    D.BIG = [
        {id: 'banana', name: 'The Big Banana', lon: 152.6, lat: -30.75, stat: 'charm', text: 'It’s a banana. It’s big. Nobody has ever been disappointed, or fully satisfied.'},
        {id: 'pineapple', name: 'The Big Pineapple', lon: 152.05, lat: -26.55, stat: 'stamina', text: 'You climbed it. From the top you can see another gift shop.'},
        {id: 'merino', name: 'The Big Merino', lon: 149.3, lat: -34.25, stat: 'grit', text: 'Fifteen metres of concrete sheep. It has looked down on worse trucks than yours.'},
        {id: 'prawn', name: 'The Big Prawn', lon: 152.65, lat: -28.55, stat: 'hustle', text: 'Thirty-five tonnes. It’s behind a hardware shop and seems fine about it.'},
        {id: 'lobster', name: 'The Big Lobster', lon: 140.35, lat: -36.95, stat: 'hustle', text: 'Claws up. You took a photo with your own claws up. Everyone does.'},
        {id: 'galah', name: 'The Big Galah', lon: 136.55, lat: -33.35, stat: 'charm', text: 'Halfway across Australia, according to the sign. The sign is also big.'},
        {id: 'croc', name: 'The Big Crocodile', lon: 127.95, lat: -16.4, stat: 'grit', text: 'Twenty metres of concrete crocodile. You checked. You tapped it. It’s concrete.'},
        {id: 'ram', name: 'The Big Ram', lon: 117.5, lat: -32.9, stat: 'stamina', text: 'Known locally as Bart. Anatomically very complete.'},
        {id: 'mango', name: 'The Big Mango', lon: 147.75, lat: -20.75, stat: 'stamina', text: 'Went missing once, for a day. It doesn’t talk about it.'},
        {id: 'koala', name: 'The Big Koala', lon: 142.9, lat: -37.0, stat: 'grit', text: 'It has the eyes of something that has seen the inside of a gift shop.'}
    ];

    /* ------------------------------------------------------------------ things lying about */
    D.OBJ = {
        load: {name: 'Fallen load', text: 'Finders keepers, legally speaking.'},
        chest: {name: 'Unclaimed freight', text: 'No label. Sell it, or find who it belongs to.'},
        gear: {name: 'Something shiny', text: 'It’s just sitting there.'},
        big: {name: 'Big Thing'},
        roadhouse: {name: 'Roadhouse', weekly: true, text: 'Pies, diesel, a clean-ish bathroom. Six more tiles this week.'},
        wash: {name: 'Truck wash', text: 'A clean truck is a proud truck. +1 morale until your next showdown.'},
        lookout: {name: 'Scenic lookout', text: 'You can see for miles. Most of it is more of this.'},
        oldhand: {name: 'Retired driver', text: 'On a verandah, waiting for someone to ask.'},
        college: {name: 'Heavy vehicle college', text: 'Pay for a course. The biscuits are free.'},
        garage: {name: 'Bush mechanic', text: 'No sign, no prices, three dogs. Knows exactly what’s wrong.'},
        swap: {name: 'Swap meet', text: 'Everything here fell off something.'},
        toll: {name: 'Toll gantry', text: '$180 a week to whoever runs it, and rivals pay to pass.'},
        ruin: {name: 'Abandoned depot', text: 'Someone left in a hurry. Someone else moved in.'},
        pit: {name: 'The Super Pit', text: 'The trucks in there are the size of houses. So is what they’re guarding.'},
        hitch: {name: 'Hitchhiker', text: 'Holding a sign with a town on it.'},
        board: {name: 'Truck stop noticeboard', text: 'Somebody has written down a trick.'},
        van: {name: 'Coffee van', weekly: true, text: 'Fills your thermos. Won’t be rushed.'},
        park: {name: 'Caravan park', text: 'People here would come along, for a fee.'},
        stray: {name: 'Stray truck', text: 'Keys in it. Nobody for miles.'},
        mob: {name: 'Someone in the way'}
    };
    D.PARKS = {kombi: 'Surf camp', nomad: 'Caravan park', tow: 'Wreckers', header: 'Machinery yard', postie: 'Old post office', icecream: 'Showgrounds'};

    /* ------------------------------------------------------------------ freight */
    D.GOODS = {
        beetroot: {name: 'tinned beetroot', kind: 'dry'}, chairs: {name: 'folding chairs', kind: 'dry'}, feed: {name: 'stock feed', kind: 'dry'}, timber: {name: 'timber', kind: 'dry'}, paper: {name: 'printer paper', kind: 'dry'},
        cones: {name: 'traffic cones', kind: 'dry'}, beds: {name: 'mattresses', kind: 'dry'}, bbqs: {name: 'barbecues', kind: 'dry'}, cement: {name: 'cement', kind: 'dry'}, spreads: {name: 'yeast spread', kind: 'dry'}, wool: {name: 'wool', kind: 'dry'},
        pallets: {name: 'pallets, on pallets', kind: 'dry'}, pools: {name: 'above-ground pools', kind: 'dry'}, tiles: {name: 'bathroom tiles', kind: 'fragile'}, gnomes: {name: 'garden gnomes', kind: 'fragile'}, pianos: {name: 'pianos', kind: 'fragile'},
        wine: {name: 'wine', kind: 'fragile'}, trophies: {name: 'participation trophies', kind: 'fragile'}, prawns: {name: 'prawns', kind: 'cold'}, milk: {name: 'milk', kind: 'cold'}, ices: {name: 'ice creams', kind: 'cold'}, mangoes: {name: 'mangoes', kind: 'cold'},
        pies: {name: 'frozen pies', kind: 'cold'}, flowers: {name: 'cut flowers', kind: 'cold'}, cheese: {name: 'cheese', kind: 'cold'}, mail: {name: 'express mail', kind: 'rush'}, medical: {name: 'medical supplies', kind: 'rush'}, news: {name: 'tomorrow’s papers', kind: 'rush'}
    };
    D.KINDS = {dry: {name: 'General', pay: 1}, fragile: {name: 'Fragile', pay: 1.3, note: 'loses 2% for every tile off the highway'}, cold: {name: 'Refrigerated', pay: 1.5, note: 'needs reefers'}, rush: {name: 'Urgent', pay: 1.75, note: 'half price after two weeks'}};
    D.CLIENTS = ['Murchison Bakery', 'Wagga Tile & Grout', 'the Federal Biscuit Reserve', 'Moe Mattress Barn', 'Outback Pool Supplies', 'the Bureau of Weather', 'Darwin Ice Works', 'National Stapler Co.', 'Consolidated Cardboard', 'Barry'];

    /* ------------------------------------------------------------------ companies */
    D.STYLES = {
        family: {name: 'Family business', text: '+1 morale for every driver, and wages cost a quarter less.', fx: {morale: 1, wage: -0.25}},
        cowboy: {name: 'Cowboys', text: '+2 Hustle for every driver. Depots you take by force trust you less.', fx: {hustle: 2, rough: 1}},
        heavy: {name: 'Heavy haulage', text: 'Semis and bigger cost 12% less, and have 10% more nerve.', fx: {heavy: 1}},
        auto: {name: 'Automation', text: '+10% distance. Morale never moves, up or down.', fx: {kmPct: 0.1, flat: 1}},
        scav: {name: 'Scavengers', text: '+1 luck, and $400 for every town or depot you take.', fx: {luck: 1, loot: 400}},
        paper: {name: 'Paperwork first', text: 'A favour every second week, and exclusive contracts cost one less.', fx: {favour: 0.5, favourOff: 1}},
        cold: {name: 'Cold chain', text: 'Refrigerated freight pays 20% more, and cool stores cost half.', fx: {coldPay: 0.2, coolHalf: 1}}
    };
    D.LIVERY = [
        {id: 'green', name: 'Bottle green', c: '#1f6b46', d: '#0f3a27', l: '#4fae7c'}, {id: 'blue', name: 'Hume blue', c: '#2657a3', d: '#122c58', l: '#6a9be0'}, {id: 'orange', name: 'Hi-vis orange', c: '#d9671a', d: '#7d3608', l: '#ff9d54'}, {id: 'teal', name: 'Pool teal', c: '#16808a', d: '#0a4248', l: '#53c4cc'},
        {id: 'red', name: 'Kev red', c: '#b3261e', d: '#5e100c', l: '#ef6a5f'}, {id: 'yellow', name: 'Oversize yellow', c: '#d6a514', d: '#73560a', l: '#ffd95a'}, {id: 'purple', name: 'Nan’s mauve', c: '#8a4a9e', d: '#472353', l: '#c98bdb'}, {id: 'grey', name: 'Fleet grey', c: '#7d8791', d: '#3d444b', l: '#c0cad3'}, {id: 'white', name: 'Bin white', c: '#cfc8b8', d: '#6d6757', l: '#fffaf0'}
    ];
    D.RIVALS = {
        kev: {name: 'Big Kev’s Haulage', short: 'Kev', style: 'cowboy', livery: 'red', boss: 'kev', home: 'BNE', ai: {fight: 1.35, trade: 0.8, war: 1, buy: 0.6}, about: 'Goes through things.',
            meet: ['You’re in my lane.', 'Lovely depot. Be a shame if I had it.'], take: ['That’s mine now. Ta.', 'I’ll keep the couch.'], lose: ['That’s going on the list.', 'Right. Right.'], truce: ['Fine. Eight weeks. I’ve got a knee thing.'], no: ['No.', 'Ha. No.'], war: ['Half price. All week. Forever, if I have to.']},
        dave: {name: 'Oversize Dave & Sons', short: 'Dave', style: 'heavy', livery: 'yellow', boss: 'dave', home: 'ADL', ai: {fight: 1, trade: 1, war: 0.7, buy: 1}, about: 'Slow to arrive. Hard to move.',
            meet: ['I need both lanes, mate.', 'The pilot vehicle’s gone to the wrong Adelaide.'], take: ['Bit narrow, but we’ll make it fit.', 'One of the boys can have this one.'], lose: ['It’s all right. It was too small for us.'], truce: ['Deal. I’d shake, but the mirrors.'], no: ['Can’t fit it in, sorry.'], war: ['We’re doing a special. It’s a big special.']},
        nan: {name: 'Nan’s Express', short: 'Nan', style: 'family', livery: 'purple', boss: 'nan', home: 'SYD', ai: {fight: 0.8, trade: 1.25, war: 1.3, buy: 1.2}, about: 'Kind, organised, and winning.',
            meet: ['You look thin, love.', 'Mind the step. That’s my step now.'], take: ['I’ve put a doily on it.', 'They’ll be better off with me, dear.'], lose: ['I’m not cross. I’m just disappointed.'], truce: ['Lovely. I’ll bring a slice.'], no: ['Not today, dear.'], war: ['I’m only charging what it costs, love.']},
        unit: {name: 'Unit 4471 Logistics', short: '4471', style: 'auto', livery: 'grey', boss: 'unit', home: 'PER', ai: {fight: 0.95, trade: 1, war: 1, buy: 1, money: 0.72}, about: 'Never tired. Never late. Slightly curious.',
            meet: ['Greetings. You are in the way of an efficiency.', 'I have already planned for this.'], take: ['Acquired. Tidying.', 'This depot is now 14% more depot.'], lose: ['Noted. Noted. Noted.'], truce: ['Agreed. I have set a timer.'], no: ['Declined. It was a close calculation. It was not.'], war: ['Prices adjusted. They will continue to adjust.']},
        ibis: {name: 'The Ibis Group', short: 'Ibis', style: 'scav', livery: 'white', boss: 'ibis', home: 'TSV', ai: {fight: 0.9, trade: 0.9, war: 0.8, buy: 0.8, money: 0.88}, about: 'Was here first. Will be here last.',
            meet: ['...', '(It looks at your lunch.)'], take: ['(It is standing on the counter.)', '(It has the keys.)'], lose: ['(A long, slow blink.)'], truce: ['(It bows. You think it bows.)'], no: ['(It looks away.)'], war: ['(The bins outside your depot are open.)']}
    };

    /* ------------------------------------------------------------------ the first week of every month */
    D.MONTHS = [
        {name: 'the Wombat', text: 'Everyone digs in. Depots defend with +3 Grit.', fx: {guard: 3}},
        {name: 'the Tailwind', text: 'All drivers go 10% further.', fx: {kmPct: 0.1}},
        {name: 'Roadworks', text: 'Forty zones everywhere. All drivers go 10% less far.', fx: {kmPct: -0.1}},
        {name: 'the Magpie', text: 'It’s that time of year. Convoys start showdowns on −1 morale.', fx: {morale: -1}},
        {name: 'the Long Weekend', text: 'Everyone’s in a good mood. +1 morale.', fx: {morale: 1}},
        {name: 'the Ute', text: 'Dealers get twice as many utes.', grow: 'ute'}, {name: 'the Van', text: 'Dealers get twice as many vans.', grow: 'van'}, {name: 'the Rigid', text: 'Dealers get twice as many rigids.', grow: 'rigid'}, {name: 'the Semi', text: 'Dealers get twice as many semis.', grow: 'semi'},
        {name: 'the Invoice', text: 'Everyone pays on time, for once. Depots earn 15% more.', fx: {income: 0.15}},
        {name: 'the Tax Office', text: 'Depots earn 12% less. The Tax Office thanks you for your interest.', fx: {income: -0.12}},
        {name: 'Cheap Diesel', text: 'Fuel is 40% cheaper.', fuel: 0.6},
        {name: 'the Flat White', text: 'Every thermos holds ten more.', fx: {coffee: 10}},
        {name: 'the Quiet', text: 'Nothing in particular. Enjoy it.', fx: {}}, {name: 'the Wet', text: 'It’s raining up north. Tropical roads flood more often.', wet: true, fx: {}}, {name: 'the Show', text: 'Showbags are freight. Deliveries pay 15% more.', fx: {pay: 0.15}}
    ];

    D.MONTHS.forEach(m => { m.fx = m.fx || {}; });

    /* ------------------------------------------------------------------ games to play */
    D.LEVELS = [
        {name: 'Sunday drive', you: {cash: 6000, fuel: 40, parts: 14, favour: 4}, them: 0.7, joke: 'For people who indicate in empty car parks.'},
        {name: 'Local run', you: {cash: 4000, fuel: 30, parts: 10, favour: 3}, them: 0.9, joke: 'Home by five.'},
        {name: 'Linehaul', you: {cash: 3000, fuel: 24, parts: 8, favour: 2}, them: 1.1, joke: 'A proper job.'},
        {name: 'Road train', you: {cash: 2200, fuel: 18, parts: 6, favour: 1}, them: 1.35, joke: 'Three trailers of trouble.'},
        {name: 'Nullarbor, no aircon', you: {cash: 1500, fuel: 12, parts: 4, favour: 0}, them: 1.65, joke: 'In January.'}
    ];
    D.SCENARIOS = {
        dream: {name: 'Two Trucks and a Dream', size: 'Whole country', weeks: 0, share: 50, hold: 4, start: ['MEL', 'SYD', 'BNE', 'ADL', 'PER'], home: 'MEL', rivals: ['nan', 'kev', 'dave'], level: 1, learn: true,
            text: 'You’ve got a depot, two trucks and enough cash for about three mistakes. Three other companies had the same idea first.', goal: 'Hold half the country’s freight market for four weeks, or be the last company standing.'},
        east: {name: 'East Coast Rivalry', size: 'Eastern states', weeks: 0, share: 60, hold: 4, region: 'east', start: ['MEL', 'SYD', 'BNE', 'TSV'], home: 'MEL', rivals: ['nan', 'kev'], level: 1,
            text: 'Everybody wants the Pacific Highway. Nobody wants to drive on it. A shorter game, with less room to hide.', goal: 'Hold 60% of the eastern market for four weeks.'},
        last: {name: 'One Last Run', size: 'Whole country', weeks: 52, home: 'PER', fixed: true, rivals: ['dave', 'kev', 'nan'], homes: {kev: 'MEL'}, level: 2, hero: 'col', army: [['bdub', 4], ['van', 4]], need: ['ADL', 'MEL', 'SYD'], poor: true, settled: true,
            text: 'Col Hartigan has twenty years on the clock, four B-doubles and one unfinished job. The company is broke. The money is all on the other side of the Nullarbor, and so is everyone who has it: Dave in Adelaide, Kev in Melbourne, Nan in Sydney.', goal: 'Take Adelaide, Melbourne and Sydney within a year: 52 weeks. If Col goes home for good, so does the company.'},
        north: {name: 'Top End Season', size: 'Whole country', weeks: 0, share: 40, hold: 4, home: 'DRW', fixed: true, rivals: ['ibis', 'unit', 'nan'], level: 2, wet: true, start: ['DRW'], gift: {built: ['special', 'lot3', 'sales1'], cash: 1500, parts: 6},
            text: 'Darwin, start of the wet. The roads close, the bins open, Perth has started talking to itself, and Nan has everything east of Dubbo.', goal: 'Hold 40% of the market for four weeks. Expect water.'},
        sprint: {name: 'The Financial Half-Year', size: 'Whole country', weeks: 26, start: ['MEL', 'SYD', 'BNE', 'ADL', 'PER'], home: 'ADL', rivals: ['nan', 'unit', 'kev'], level: 1, most: true,
            text: 'Twenty-six weeks. Whoever has the most of the market when the books close gets to keep it.', goal: 'Have the biggest share of the market at the end of week 26.'},
        full: {name: 'Fully Loaded', size: 'Whole country', weeks: 0, share: 101, start: ['MEL', 'DRW', 'ADL', 'KGI', 'CBR'], home: 'MEL', rivals: ['nan', 'kev', 'dave', 'unit', 'ibis'], level: 3, homes: {dave: 'ADL', ibis: 'ROK'},
            text: 'Everyone. Everywhere. All at once, with trailers.', goal: 'Be the last company standing.'}
    };
    /* what you turned out to be */
    D.TITLES = [[0, 'A shopping trolley, one wheel missing'], [60, 'A traffic cone'], [110, 'A ute with a couch on it'], [160, 'A van that smells of prawns'], [210, 'A forklift, beeping'], [270, 'A dependable rigid'], [330, 'A semi with opinions'], [400, 'A B-double'], [480, 'A road train'], [570, 'A road train with the good radio'], [670, 'The Big Banana'], [780, 'A Freight Lord']];

    D.TIPS = [
        ['Your driver', 'This is your driver and their convoy. Click a tile to plan a trip, and click it again to go. The dots show how far you’ll get this week; the numbers are the weeks after that.'],
        ['Freight', 'Freight waits at your depots and at any depot nobody owns. Load it up and take it where it says. Deliveries earn cash and experience.'],
        ['Towns', 'Small towns each do one useful thing. Drive in to sign them up. Some have a local carrier who’ll want a word first.'],
        ['Building', 'Each depot can build one thing a week. A Sales office pays for itself in five weeks. A Rigid yard keeps you from being pushed around.'],
        ['Showdowns', 'When two convoys can’t agree, they have a showdown. Nobody is hurt. Trucks lose their nerve and go home.'],
        ['The month', 'Dealers get new trucks in on the first week of each month. So do your rivals.']
    ];
})(typeof globalThis !== 'undefined' ? globalThis : window);
