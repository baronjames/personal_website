/* Tracks, trucks, freight, rivals, sponsors, crew. Balancing mostly happens in here. */
(function (root) {
    'use strict';
    const R = root.R = root.R || {};
    const C = R.C;

    /* ------------------------------------------------------------------ surfaces */
    // grip: cornering, cap: share of top speed, rough: shakes the freight
    R.SURF = [
        {id: 'tarmac', grip: 1, cap: 1, rough: 0, loose: 0},
        {id: 'dirt', grip: 0.8, cap: 0.96, rough: 0.3, loose: 1},
        {id: 'gravel', grip: 0.74, cap: 0.93, rough: 0.42, loose: 1},
        {id: 'grass', grip: 0.62, cap: 0.55, rough: 0.8, loose: 1},
        {id: 'scrub', grip: 0.62, cap: 0.58, rough: 0.95, loose: 1},
        {id: 'sand', grip: 0.55, cap: 0.46, rough: 0.55, loose: 1},
        {id: 'mud', grip: 0.45, cap: 0.6, rough: 0.5, loose: 1},
        {id: 'water', grip: 0.55, cap: 0.5, rough: 0.6, loose: 1},
        {id: 'ice', grip: 0.36, cap: 1, rough: 0.04, loose: 0},
        {id: 'snow', grip: 0.5, cap: 0.6, rough: 0.45, loose: 1},
        {id: 'floor', grip: 0.95, cap: 1, rough: 0, loose: 0},
        {id: 'deep', grip: 0.3, cap: 0.3, rough: 1, loose: 1}
    ];
    const S = R.S = {};
    R.SURF.forEach((s, i) => { S[s.id] = i; });

    /* ------------------------------------------------------------------ tracks */
    // Points are control points of a closed curve, in world pixels. hw is half the road width.
    R.TRACKS = [
        {id: 'dandenong', name: 'Dandenong Depot Dash', place: 'Dandenong, VIC', lon: 145.2, lat: -37.98, w: 2260, h: 1640, hw: 50, laps: 3, env: 'industrial', road: 'tarmac', off: 'grass',
            blurb: 'Industrial estate. Tight corners, wet patches and a great many forklifts watching.',
            pts: [[300, 1180], [290, 700], [420, 380], [760, 280], [1010, 440], [1180, 700], [1410, 640], [1550, 360], [1840, 280], [2010, 540], [1920, 880], [1640, 1040], [1310, 1060], [1130, 1260], [820, 1350], [470, 1400]],
            patches: [[0.21, 14, 34, 'water'], [0.55, -16, 30, 'water'], [0.86, 8, 36, 'water']], start: 0.02, coffee: 3, scatter: 'sheds', cones: 26},
        {id: 'wagga', name: 'Wagga Wagga Speedway Speedway', place: 'Wagga Wagga, NSW', lon: 147.37, lat: -35.12, w: 1900, h: 1340, hw: 62, laps: 4, env: 'paddock', road: 'dirt', off: 'grass',
            blurb: 'A dirt oval so good they named it twice. Sheep have right of way, and know it.',
            pts: [[380, 700], [400, 380], [720, 260], [1040, 330], [1360, 270], [1580, 480], [1520, 860], [1220, 1010], [880, 930], [560, 1030]],
            patches: [[0.4, 20, 40, 'mud'], [0.78, -22, 34, 'mud']], start: 0.03, coffee: 3, scatter: 'farm', cones: 12, animals: {kind: 'sheep', every: 9}},
        {id: 'ocean', name: 'Great Ocean Detour', place: 'Lorne, VIC', lon: 143.98, lat: -38.54, w: 2700, h: 1560, hw: 47, laps: 3, env: 'coast', road: 'tarmac', off: 'grass',
            blurb: 'Beautiful views. Do not look at them.',
            pts: [[240, 480], [560, 270], [940, 400], [1300, 250], [1700, 360], [2080, 240], [2420, 440], [2400, 820], [2100, 980], [1840, 820], [1560, 790], [1380, 1010], [1080, 1120], [830, 960], [620, 860], [420, 1010], [230, 830]],
            water: (x, y) => y > 1180 + 70 * Math.sin(x / 230) + 26 * Math.sin(x / 71), start: 0.09, coffee: 3, scatter: 'bush', cones: 10, animals: {kind: 'roo', every: 11}},
        {id: 'coober', name: 'Coober Pedy Underground', place: 'Coober Pedy, SA', lon: 134.75, lat: -29.01, w: 2300, h: 1700, hw: 56, laps: 3, env: 'opal', road: 'dirt', off: 'scrub',
            blurb: 'Everyone lives underground. Miss a corner and so will you.',
            pts: [[320, 860], [300, 480], [620, 280], [980, 420], [1200, 740], [1460, 520], [1500, 260], [1880, 260], [2010, 620], [1780, 900], [1960, 1240], [1660, 1450], [1300, 1240], [960, 1130], [720, 1390], [400, 1250]],
            start: 0.03, coffee: 3, scatter: 'opal', cones: 8, holes: 34, dust: true},
        {id: 'nullarbor', name: 'The Nullarbor Straight', place: 'Eucla, WA', lon: 128.88, lat: -31.68, w: 5400, h: 1100, hw: 56, laps: 2, env: 'nullarbor', road: 'tarmac', off: 'scrub',
            blurb: 'There are two corners. You will have forgotten how by the time you reach them. Watch the crosswind when you’re running light.',
            pts: [[300, 540], [430, 290], [900, 240], [2000, 250], [3200, 235], [4400, 245], [4960, 300], [5110, 540], [4950, 790], [4400, 850], [3200, 860], [2300, 780], [1500, 860], [900, 850], [430, 800]],
            start: 0.12, coffee: 5, scatter: 'saltbush', cones: 4, animals: {kind: 'emu', every: 6}, wind: 1},
        {id: 'alice', name: 'Alice Springs by Night', place: 'Alice Springs, NT', lon: 133.88, lat: -23.7, w: 2400, h: 1640, hw: 54, laps: 3, env: 'centre', road: 'dirt', off: 'sand',
            blurb: 'Run at night, up a dry river. There is one street light. It’s at home.',
            pts: [[300, 1100], [420, 740], [330, 420], [660, 260], [1040, 330], [1120, 640], [1440, 760], [1700, 540], [1660, 290], [2020, 300], [2110, 660], [1960, 1000], [2060, 1290], [1720, 1400], [1360, 1180], [1000, 1080], [760, 1340], [460, 1400]],
            patches: [[0.33, 0, 46, 'sand'], [0.7, 10, 44, 'sand']], start: 0.93, coffee: 3, scatter: 'desert', cones: 8, night: true, animals: {kind: 'camel', every: 9}},
        {id: 'darwin', name: 'Darwin in the Wet', place: 'Darwin, NT', lon: 130.84, lat: -12.46, w: 2300, h: 1660, hw: 54, laps: 3, env: 'topend', road: 'gravel', off: 'grass',
            blurb: 'It is raining. It has always been raining. Some of the logs are not logs.',
            pts: [[300, 820], [360, 420], [740, 290], [1080, 460], [1060, 800], [1380, 960], [1640, 720], [1580, 380], [1940, 330], [2050, 720], [1900, 1080], [2010, 1370], [1600, 1430], [1240, 1290], [880, 1180], [620, 1420], [330, 1240]],
            patches: [[0.1, 0, 52, 'mud'], [0.27, 18, 46, 'water'], [0.47, -10, 54, 'mud'], [0.63, 0, 58, 'water'], [0.83, -14, 48, 'mud']], start: 0.02, coffee: 4, scatter: 'jungle', cones: 6, rain: true, animals: {kind: 'croc', every: 8}},
        {id: 'sydney', name: 'Sydney Harbour Toll Road', place: 'Sydney, NSW', lon: 151.21, lat: -33.86, w: 2360, h: 1700, hw: 50, laps: 3, env: 'city', road: 'tarmac', off: 'gravel',
            blurb: 'Over the bridge, back under the bridge, pay for the bridge. $4.50 each time.',
            pts: [[320, 1290], [300, 980], [320, 520], [470, 290], [860, 260], [1160, 330], [1240, 560], [1520, 640], [1760, 420], [2020, 420], [2080, 760], [2060, 1180], [1900, 1420], [1520, 1440], [1320, 1240], [1000, 1260], [780, 1440], [480, 1460]],
            water: (x, y) => y > 700 + 22 * Math.sin(x / 90) && y < 1070 + 26 * Math.sin(x / 120 + 2), rails: 'water', start: 0.2, coffee: 3, scatter: 'towers', cones: 18, toll: 0.035},
        {id: 'tassie', name: 'Tasmania (Left Off the Calendar)', place: 'Cradle Mountain, TAS', lon: 146.0, lat: -41.6, w: 2300, h: 1640, hw: 54, laps: 3, env: 'snow', road: 'ice', off: 'snow', secret: true,
            blurb: 'Nobody remembered to schedule it. It is mostly ice, and slightly offended.',
            pts: [[320, 900], [360, 480], [720, 300], [1040, 480], [1340, 340], [1700, 280], [1980, 520], [1960, 900], [1640, 1010], [1560, 1290], [1240, 1450], [960, 1300], [800, 1040], [540, 1180]],
            start: 0.03, coffee: 4, scatter: 'pines', cones: 8, animals: {kind: 'devil', every: 9}}
    ];
    /* Arenas for the side events. */
    R.ARENAS = {
        caravan: {id: 'caravan', name: 'Caravan Carnage', place: 'Bright’n’Early Holiday Park', w: 1900, h: 1300, hw: 78, env: 'holiday', road: 'tarmac', off: 'grass',
            pts: [[340, 680], [380, 360], [760, 250], [1140, 330], [1500, 280], [1620, 600], [1480, 960], [1120, 940], [860, 1050], [500, 1020]], start: 0.05, coffee: 4, scatter: 'camp', cones: 20},
        forklift: {id: 'forklift', name: 'Forklift Grand Prix', place: 'Dock 3', w: 1300, h: 920, hw: 44, laps: 4, env: 'warehouse', road: 'floor', off: 'floor', rails: 'all',
            pts: [[180, 480], [200, 210], [480, 160], [640, 330], [800, 420], [900, 200], [1110, 220], [1120, 560], [1000, 760], [740, 740], [560, 600], [400, 740], [210, 720]], start: 0.03, coffee: 3, scatter: 'racks', cones: 0},
        endurance: {id: 'endurance', name: 'Road Train Endurance', place: 'Somewhere near Nowhere', w: 2700, h: 1700, hw: 64, env: 'nullarbor', road: 'tarmac', off: 'scrub', cross: true,
            pts: [[330, 850], [380, 420], [760, 290], [1120, 520], [1450, 960], [1800, 1330], [2230, 1300], [2370, 850], [2230, 400], [1800, 330], [1450, 720], [1120, 1140], [760, 1370], [390, 1270]], start: 0.04, coffee: 6, scatter: 'saltbush', cones: 0, animals: {kind: 'roo', every: 8}},
        express: {id: 'express', name: 'Express Delivery', place: 'Lower Suburbia', w: 1900, h: 1500, hw: 30, env: 'suburb', road: 'tarmac', off: 'grass', grid: true, coffee: 0, scatter: 'houses', cones: 0}
    };

    /* ------------------------------------------------------------------ trucks */
    // power, top, grip, tough are out of 10. len and wid are pixels.
    R.TRUCKS = [
        {id: 'wombat', name: 'Wombat 160', price: 0, power: 4.4, top: 4.6, grip: 5, tough: 7, shape: 'cabover', col: C.orange, text: '1983. The passenger door is a suggestion.'},
        {id: 'kelpie', name: 'Kelpie 440', price: 14000, power: 5.6, top: 5.7, grip: 6.6, tough: 4.5, shape: 'bonnet', col: C.sky, text: 'Light, keen and will not sit still.'},
        {id: 'brolga', name: 'Brolga 560', price: 34000, power: 6.5, top: 6.4, grip: 6.2, tough: 6, shape: 'cabover', col: C.light, text: 'Does everything well. Tells everyone.'},
        {id: 'bunyip', name: 'Bunyip 620', price: 72000, power: 7.8, top: 7.4, grip: 6, tough: 6.5, shape: 'bonnet', col: C.green, text: 'Nobody has seen one parked.'},
        {id: 'drover', name: 'Drover K700', price: 125000, power: 9.4, top: 7, grip: 6.6, tough: 9, shape: 'cabover', col: C.red, text: 'Pulls anything. Has pulled a town.'},
        {id: 'taipan', name: 'Taipan RS', price: 190000, power: 9, top: 9.2, grip: 7.8, tough: 5.5, shape: 'bonnet', col: C.purple, text: 'Built for the track by people who had only heard about freight.'},
        /* the ridiculous ones */
        {id: 'trolley', name: 'V8 Shopping Trolley', price: 2, power: 9.5, top: 6, grip: 7, tough: 1.5, shape: 'trolley', col: C.light, silly: true, trait: 'pull', len: 15, wid: 9,
            unlock: 'Use 6 iced coffees in one race', needs: s => s.best.coffee >= 6, traitText: 'Pulls to the left. They all do.', text: 'Takes a $2 coin. You do not get it back.'},
        {id: 'icecream', name: 'Mr Drizzle', price: 28000, power: 5.8, top: 5.8, grip: 6.2, tough: 5, shape: 'icecream', col: C.pink, silly: true, trait: 'chime', wid: 13,
            unlock: 'Get fragile freight home at 90% or better, 3 times', needs: s => s.count.careful >= 3, traitText: 'Horn plays Greensleeves. Nearby rivals slow down and look for change.', text: 'Soft serve, hard racing.'},
        {id: 'sweeper', name: 'Council Sweeper', price: 40000, power: 6.4, top: 5.6, grip: 8.4, tough: 7.5, shape: 'sweeper', col: C.yellow, silly: true, trait: 'sweep', wid: 13,
            unlock: 'Finish on the podium at Darwin', needs: s => s.magnets.darwin, traitText: 'Mud, sand and water hardly slow it down.', text: 'Bin night waits for no one.'},
        {id: 'header', name: 'The Header', price: 66000, power: 7.6, top: 5.4, grip: 7, tough: 9, shape: 'header', col: C.green, silly: true, trait: 'mow', len: 24, wid: 22,
            unlock: 'Win at Wagga Wagga', needs: s => s.wins.wagga, traitText: 'Mows as it goes. Grass and scrub are just more road.', text: 'A combine harvester. The comb is wider than some streets.'},
        {id: 'prawn', name: 'The Big Prawn', price: 95000, power: 7.8, top: 7.6, grip: 7.6, tough: 6.5, shape: 'prawn', col: C.pink, silly: true, trait: 'prawn', len: 30, wid: 16,
            unlock: 'Win 4 championship races', needs: s => s.count.wins >= 4, traitText: 'Prawns and other cold freight never spoil. Ibises adore it.', text: 'A heritage-listed roadside attraction. The council has stopped calling.'},
        {id: 'house', name: 'Display Home', price: 140000, power: 8.6, top: 6.4, grip: 5.4, tough: 10, shape: 'house', col: C.white, silly: true, trait: 'oversize', len: 34, wid: 24,
            unlock: 'Win a contract worth $12,000 or more in one race', needs: s => s.best.freight >= 12000, traitText: 'Freight pays 50% more, because people assume you know what you’re doing.', text: '3 bed, 1 bath, 18 wheels. Open for inspection at 90 km/h.'},
        {id: 'rocket', name: 'Ute With a Rocket On It', price: 230000, power: 8.8, top: 8.6, grip: 7, tough: 4, shape: 'rocket', col: C.cyan, silly: true, trait: 'rocket',
            unlock: 'Win the National division', needs: s => s.titles >= 2, traitText: 'Boost recharges by itself. So do the grass fires.', text: 'The rocket is from Woomera. The paperwork is from nowhere.'}
    ];
    R.truck = id => R.TRUCKS.find(t => t.id === id);

    R.UPGRADES = [
        {id: 'engine', name: 'Engine', base: 1000, text: 'More pull and more top speed.'},
        {id: 'gearbox', name: 'Transmission', base: 750, text: 'Quicker changes. Matters most with a full load.'},
        {id: 'tyres', name: 'Tyres', base: 900, text: 'Faster through corners.'},
        {id: 'suspension', name: 'Suspension', base: 850, text: 'Rough ground shakes the freight less and slows you less.'},
        {id: 'bullbar', name: 'Bullbar', base: 700, text: 'Less damage to you, more to everything else.'},
        {id: 'straps', name: 'Load restraint', base: 650, text: 'Straps, corner boards and firm language.'}
    ];
    R.UP_MAX = 5;
    R.upCost = (u, lvl) => Math.round(u.base * Math.pow(1.95, lvl) / 50) * 50;

    R.TRAILERS = [
        {id: 0, name: 'Second-hand semi', pallets: 22, price: 0},
        {id: 1, name: 'Stretch semi', pallets: 26, price: 9000},
        {id: 2, name: 'B-double', pallets: 34, price: 28000}
    ];

    R.TYRES = [
        {id: 'road', name: 'Highway', text: 'Best on tarmac, hopeless on dirt.', hard: 1.07, loose: 0.86},
        {id: 'all', name: 'All-terrain', text: 'Fine everywhere.', hard: 1, loose: 1},
        {id: 'mud', name: 'Mud', text: 'Best on dirt, mud and gravel.', hard: 0.92, loose: 1.13}
    ];

    /* ------------------------------------------------------------------ freight */
    // t: tonnes per pallet, pay: dollars per pallet, frag: 0 to 10
    R.FREIGHT = [
        {id: 'pillows', name: 'Pillows', t: 0.08, pay: 34, frag: 0, col: C.white, text: 'Weighs nothing. Pays nothing. Very comfortable crash.'},
        {id: 'beetroot', name: 'Tinned beetroot', t: 0.95, pay: 74, frag: 0.6, col: C.purple, text: 'Heavy and hard to hurt. Destined for burgers.'},
        {id: 'scrap', name: 'Scrap metal', t: 1.25, pay: 92, frag: 0, col: C.grey, text: 'Cannot be damaged further. Hits like a building.'},
        {id: 'cattle', name: 'Cattle', t: 0.65, pay: 118, frag: 2.4, col: C.brown, quirk: 'slosh', quirkText: 'They all lean the same way in corners.', text: 'Forty opinions on your driving.'},
        {id: 'milk', name: 'Milk', t: 1, pay: 128, frag: 1.4, col: C.white, quirk: 'slosh', quirkText: 'Sloshes. The trailer keeps turning after you stop.', text: 'Butter if you’re rough.'},
        {id: 'loos', name: 'Portable toilets (used)', short: 'Used toilets', t: 0.45, pay: 142, frag: 3, col: C.sky, quirk: 'leak', quirkText: 'Damage leaves a slick behind you. Rivals will find it.', text: 'Drive like you have to live with it.'},
        {id: 'ice', name: 'Ice', t: 0.9, pay: 176, frag: 0.8, col: C.cyan, quirk: 'melt', quirkText: 'Melts. Loses value every second until you finish.', text: 'To Darwin, in December.'},
        {id: 'prawns', name: 'Prawns', t: 0.6, pay: 190, frag: 2, col: C.pink, quirk: 'spoil', quirkText: 'Warming up. Loses value slowly, and faster if an ibis is near.', text: 'Do not stop. Do not open the doors.'},
        {id: 'bees', name: 'Bees', t: 0.2, pay: 200, frag: 4, col: C.yellow, quirk: 'bees', quirkText: 'Hard knocks let some out. They go for the nearest rival.', text: 'Approximately 900,000 of them. One is called Trevor.'},
        {id: 'tiles', name: 'Fragile bathroom tiles', short: 'Bathroom tiles', t: 1, pay: 240, frag: 7.5, col: C.cyan, text: 'Every corner counts. Every corner.'},
        {id: 'pianos', name: 'Pianos', t: 0.7, pay: 262, frag: 6.5, col: C.black, quirk: 'notes', quirkText: 'You will hear every bump.', text: 'Baby grands. Fully grown.'},
        {id: 'cake', name: 'Wedding cakes', t: 0.15, pay: 290, frag: 10, col: C.pink, text: 'Three tiers each. The couple is following behind.'},
        {id: 'fireworks', name: 'Fireworks', t: 0.4, pay: 330, frag: 5, col: C.red, quirk: 'bang', quirkText: 'Below 50% they go off. Free boost, no freight.', text: 'For New Year. Preferably not before.'},
        {id: 'art', name: 'Modern art', t: 0.2, pay: 80, frag: 4, col: C.yellow, quirk: 'art', quirkText: 'Damage improves it. Worth up to four times as much in pieces.', text: 'The artist asked for a careless driver.'}
    ];
    R.freight = id => R.FREIGHT.find(f => f.id === id);

    /* ------------------------------------------------------------------ rivals */
    R.RIVALS = [
        {id: 'kev', name: 'Big Kev', col: C.red, skill: 0.93, style: 'ram', shape: 'cabover', truck: 'Haulage', says: ['Mind yourself.', 'I’ve got a delivery. It’s you.', 'Sorry. Didn’t see ya. Saw ya.']},
        {id: 'dave', name: 'Oversize Dave', col: C.yellow, skill: 0.9, style: 'block', shape: 'cabover', wide: true, says: ['I need both lanes.', 'Pilot vehicle’s gone the wrong way.', 'It’s not wide, it’s confident.']},
        {id: 'nan', name: 'Nan', col: C.pink, skill: 0.985, style: 'clean', shape: 'bonnet', says: ['Out of the way, love.', 'I’ve a roast on.', 'You’ve let that corner go, dear.']},
        {id: 'unit', name: 'Unit 4471', col: C.light, skill: 1, style: 'line', shape: 'pod', says: ['Overtaking. Kindly.', 'I have already finished. I am only driving there.', 'The light is lovely here.']},
        {id: 'ibis', name: 'The Ibis', col: C.white, skill: 0.95, style: 'wild', shape: 'bin', says: ['...', '(beak noise)', '...!']}
    ];

    R.DIVISIONS = [
        {name: 'Regional', pay: 1, pace: 0.86, gear: 0},
        {name: 'National', pay: 2.1, pace: 1.07, gear: 2},
        {name: 'Legends', pay: 4, pace: 1.3, gear: 4}
    ];
    R.POINTS = [10, 7, 5, 3, 2, 1];
    R.PRIZE = [4200, 2700, 1800, 1200, 800, 500];

    /* ------------------------------------------------------------------ sponsors: `ok` reads the race result */
    R.SPONSORS = [
        {id: 'bakery', name: 'Murchison Bakery', pay: 650, fame: 0, col: C.orange, goal: 'Finish in the top 4', ok: r => r.pos <= 4},
        {id: 'horn', name: 'Airhorn Monthly', pay: 500, fame: 0, col: C.yellow, goal: 'Sound the horn 12 times', ok: r => r.honks >= 12},
        {id: 'mattress', name: 'Moe Mattress Barn', pay: 900, fame: 6, col: C.white, goal: 'None. There’s a mattress on your roof', perk: 'mattress', perkText: 'Top speed −4%, knocks hurt 20% less', ok: () => true},
        {id: 'tile', name: 'Wagga Tile & Grout', pay: 1500, fame: 10, col: C.cyan, goal: 'Carry 18+ pallets home at 80% or better', ok: r => r.pallets >= 18 && r.cond >= 0.8},
        {id: 'eddie', name: 'Honest Eddie’s Panel Shop', pay: 1400, fame: 14, col: C.red, goal: 'Hit other trucks 8 times', ok: r => r.hits >= 8},
        {id: 'insure', name: 'She’ll Be Right Insurance', pay: 2000, fame: 20, col: C.green, goal: 'Finish with the truck at 85% or better', ok: r => r.truck >= 0.85},
        {id: 'coffee', name: 'Big Moo Iced Coffee', pay: 1700, fame: 26, col: C.brown, goal: 'Drink 4 iced coffees', ok: r => r.coffees >= 4},
        {id: 'biscuit', name: 'Federal Biscuit Reserve', pay: 4500, fame: 36, col: C.purple, goal: 'Win', ok: r => r.pos === 1}
    ];
    R.sponsor = id => R.SPONSORS.find(s => s.id === id);

    R.CREW = [
        {id: 'mechanic', name: 'Mechanic', wage: 260, text: 'Repairs cost 45% less. Sighs at the truck.'},
        {id: 'dispatcher', name: 'Dispatcher', wage: 340, text: 'One more freight offer each round, and freight pays 15% more.'},
        {id: 'cook', name: 'Somebody’s Nan', wage: 220, text: 'Two extra iced coffees on the seat. Sandwiches. Not that Nan.'},
        {id: 'spotter', name: 'Spotter', wage: 240, text: 'Paints the racing line on the road and calls out wildlife.'},
        {id: 'apprentice', name: 'Apprentice', wage: 40, text: 'Might fix something. Might not. Learning.'}
    ];

    /* ------------------------------------------------------------------ fridge magnets */
    R.MAGNETS = R.TRACKS.map(t => ({id: t.id, name: t.place.split(',')[0], hint: 'Podium at ' + t.name})).concat([
        {id: 'tiles34', name: '34 Pallets', hint: 'Win a race hauling 34 pallets of bathroom tiles', key: true},
        {id: 'intact', name: 'Not a Scratch', hint: 'Deliver a full fragile load at 100%'},
        {id: 'masterpiece', name: 'Masterpiece', hint: 'Deliver modern art in as many pieces as possible'},
        {id: 'bang', name: 'Happy New Year', hint: 'Set off your own fireworks'},
        {id: 'toll', name: '$4.50', hint: 'Pay the toll 10 times'},
        {id: 'caravans', name: 'Grey Nomad', hint: 'Smash 40 caravans in one go'},
        {id: 'stack', name: 'Dock 3', hint: 'Win the Forklift Grand Prix with the whole stack'},
        {id: 'snake', name: 'Longer Than Eucla', hint: 'Reach 10 trailers in Road Train Endurance'},
        {id: 'express', name: 'Signed For', hint: 'Make 12 deliveries in one Express Delivery shift'},
        {id: 'bobtail', name: 'Forgot Something', hint: 'Win a race with no freight at all'},
        {id: 'champ', name: 'The Big Trophy', hint: 'Win the Legends division'}
    ]);

    /* ------------------------------------------------------------------ headlines for The Bulk Haulier */
    R.HEADLINES = {
        win: ['LOCAL TRUCK FIRST. LOCAL TRUCK SURPRISED.', '{me} WINS AT {place}. RIVALS BLAME WIND, SUN, ROAD.', 'VICTORY AT {place}. CROWD OF FORTY GOES MILD.'],
        podium: ['{me} ON PODIUM. PODIUM HOLDS.', 'STRONG FINISH AT {place}. STRONG SMELL, TOO.'],
        mid: ['{me} FINISHES. THIS IS NOT IN DISPUTE.', 'SOLID, SAYS DRIVER OF {pos} PLACE.', 'TRUCK RACE HELD AT {place}. WEATHER ALSO OCCURRED.'],
        last: ['{me} STILL OUT THERE, SAYS WITNESS.', 'LAST PLACE TAKEN. {me} TOOK IT.'],
        smashed: ['{cargo}: A TRIBUTE.', 'WITNESSES DESCRIBE {cargo} "EVERYWHERE".', '{cargo} NOW AVAILABLE ALONG 14 KM OF ROAD.'],
        perfect: ['{cargo} ARRIVE INTACT. EXPERTS CONFUSED.', 'NOT ONE BROKEN: {cargo} SHOCK.']
    };
})(typeof globalThis !== 'undefined' ? globalThis : window);
